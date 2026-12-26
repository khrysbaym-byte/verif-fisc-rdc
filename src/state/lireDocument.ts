// Lecture, sur l'appareil, d'un document de questions : Word, Excel, CSV, texte ou PDF. Rien n'est envoyé, rien n'est exécuté.
import { unzipSync, zipSync, strToU8 } from 'fflate';
import { decoderTexte, parseCSV } from '../engine/balance';
import { COULEUR, depuisTableau, depuisTexte, GRAS, SOULIGNE, SURLIGNE, type Cellule, type LigneDoc, type ResultatLecture } from '../engine/importQuestions';

export const TAILLE_MAX = 10 * 1024 * 1024, DECOMPRESSE_MAX = 60 * 1024 * 1024;
export const ACCEPTE = '.docx,.xlsx,.csv,.txt,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf,text/plain,text/csv';
/** Le lecteur PDF n'est pas inclus dans les versions en un seul fichier. */
export const PDF_POSSIBLE = typeof __CIBLE__ === 'undefined' || __CIBLE__ !== 'fichier';

const refuser = (m: string): never => { throw new Error(m); };

export async function lireFichierQuestions(f: File): Promise<ResultatLecture> {
  if (!f.size) refuser('Ce fichier est vide.');
  if (f.size > TAILLE_MAX) refuser('Ce fichier dépasse 10 Mo. Retirez les images ou séparez-le en deux.');
  const u = new Uint8Array(await f.arrayBuffer()), nom = f.name.toLowerCase();
  const debut = (...o: number[]) => o.every((x, i) => u[i] === x);
  // Le contenu décide, pas seulement le nom du fichier.
  if (debut(0x25, 0x50, 0x44, 0x46)) return depuisTexte(await lignesPdf(u));
  if (debut(0xd0, 0xcf, 0x11, 0xe0)) refuser('Ancien format Word ou Excel (.doc, .xls), ou fichier protégé par un mot de passe. Ouvrez-le, puis « Enregistrer sous » en .docx ou .xlsx, sans mot de passe.');
  if (debut(0x7b, 0x5c, 0x72, 0x74, 0x66)) refuser('Format RTF non lu. Ouvrez-le dans Word, puis « Enregistrer sous » en .docx.');
  if (debut(0xff, 0xd8) || debut(0x89, 0x50, 0x4e, 0x47) || debut(0x47, 0x49, 0x46) || /^(heic|heix|mif1|avif)/.test(String.fromCharCode(...u.slice(8, 12)))) refuser('Une photo ne peut pas être lue. Utilisez un fichier Word, Excel ou texte, ou collez le texte.');
  if (debut(0x50, 0x4b)) {
    const z = decompresser(u);
    if (z['word/document.xml']) return depuisWord(z);
    if (Object.keys(z).some((k) => k.startsWith('xl/'))) return depuisExcel(f);
    refuser(nom.endsWith('.odt') || z['content.xml'] ? 'Format LibreOffice non lu. « Enregistrer sous » en .docx ou .xlsx.' : 'Ce fichier n’est ni un document Word ni un classeur Excel.');
  }
  const t = debut(0xff, 0xfe) ? new TextDecoder('utf-16le').decode(u) : debut(0xfe, 0xff) ? new TextDecoder('utf-16be').decode(u) : decoderTexte(u);
  if (/\0/.test(t.slice(0, 4000))) refuser('Format de fichier non reconnu. Utilisez Word (.docx), Excel (.xlsx), CSV, texte ou PDF.');
  return depuisColle(t, nom.endsWith('.csv'));
}

/** Texte collé ou fichier texte. Un tableau copié d'Excel ou un CSV est lu comme un tableau. */
export function depuisColle(t: string, csv = false): ResultatLecture {
  const propre = t.replace(/^\ufeff/, '');
  if (csv || /\t|;/.test(propre.split(/\r?\n/)[0] ?? '')) { const r = depuisTableau(parseCSV(propre.trimStart())); if (r) return r; }
  return depuisTexte(propre.split(/\r\n|\r|\n|\u2028/));
}

function decompresser(u: Uint8Array): Record<string, Uint8Array> {
  let total = 0, trop = false;
  try {
    return unzipSync(u, { filter: (x) => { if (!/\.xml$|\.rels$/i.test(x.name)) return false; total += x.originalSize; if (total > DECOMPRESSE_MAX) trop = true; return !trop; } });
  } catch { return refuser('Ce fichier est abîmé ou incomplet : il ne s’ouvre pas.'); } finally { if (trop) refuser('Ce document est trop volumineux une fois ouvert.'); }
}

async function depuisExcel(f: File): Promise<ResultatLecture> {
  const { default: lire } = await import('read-excel-file/browser');
  let feuilles: { sheet: string; data: unknown[][] }[];
  try { feuilles = (await lire(f)) as never; } catch { return refuser('Ce classeur Excel est abîmé ou protégé : il ne s’ouvre pas.'); }
  const lues = feuilles.map((s) => depuisTableau(s.data as Cellule[][])).filter((x) => x !== null);
  if (lues.length) return { questions: lues.flatMap((x) => x.questions), nonLues: lues.flatMap((x) => x.nonLues), avertissements: lues.flatMap((x) => x.avertissements) };
  // Sans en-tête : le texte des cellules est lu comme un document.
  const r = depuisTexte(feuilles.flatMap((s) => (s.data as Cellule[][]).flatMap((l) => l.filter((c) => c !== null && c !== undefined).map((c) => String(c)))), { paragraphes: true });
  r.avertissements.push('Aucune ligne d’en-tête (Question, Choix A, Bonne réponse…) : contenu lu comme un texte. Le modèle Excel donne un meilleur résultat.');
  return r;
}

// ---------------------------------------------------------------- Word
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const enfants = (e: Element | null | undefined, n?: string): Element[] => { const o: Element[] = []; for (let c = e?.firstChild ?? null; c; c = c.nextSibling) if (c.nodeType === 1 && (!n || (c as Element).localName === n)) o.push(c as Element); return o; };
const enfant = (e: Element | null | undefined, n: string) => enfants(e, n)[0] as Element | undefined;
const val = (e: Element | null | undefined, n = 'val') => (e ? e.getAttributeNS(W, n) || e.getAttribute('w:' + n) : null);
const actif = (e: Element | undefined) => !!e && !/^(0|false|off|none)$/i.test(val(e) ?? '1');

function xml(u: Uint8Array | undefined): Document | null {
  if (!u) return null;
  const t = new TextDecoder().decode(u);
  if (/<!DOCTYPE|<!ENTITY/i.test(t.slice(0, 2000))) refuser('Ce document Word contient un élément non autorisé.');
  const d = new DOMParser().parseFromString(t, 'application/xml') as Document;
  if (!d.documentElement || d.getElementsByTagName('parsererror').length) refuser('Ce document Word est abîmé : il ne s’ouvre pas.');
  return d;
}

interface Niveau { fmt: string; debut: number }
export function lignesWord(z: Record<string, Uint8Array>): { lignes: LigneDoc[]; tableaux: ResultatLecture[] } {
  const doc = xml(z['word/document.xml'])!, num = xml(z['word/numbering.xml']), sty = xml(z['word/styles.xml']);
  const abs = new Map<string, Map<number, Niveau>>(), listes = new Map<string, { a: string; n: Map<number, Niveau> }>();
  const niveau = (l: Element): [number, Niveau] => [Number(val(l, 'ilvl')), { fmt: val(enfant(l, 'numFmt')) ?? 'decimal', debut: Number(val(enfant(l, 'start')) ?? 1) }];
  for (const a of enfants(num?.documentElement, 'abstractNum')) abs.set(val(a, 'abstractNumId')!, new Map(enfants(a, 'lvl').map(niveau)));
  for (const n of enfants(num?.documentElement, 'num')) {
    const a = val(enfant(n, 'abstractNumId'))!, m = new Map(abs.get(a) ?? []);
    for (const o of enfants(n, 'lvlOverride')) { const i = Number(val(o, 'ilvl')), l = enfant(o, 'lvl'), d = enfant(o, 'startOverride'); if (l) m.set(i, niveau(l)[1]); if (d && m.has(i)) m.set(i, { ...m.get(i)!, debut: Number(val(d)) }); }
    listes.set(val(n, 'numId')!, { a, n: m });
  }
  const styles = new Map(enfants(sty?.documentElement, 'style').map((s) => [val(s, 'styleId')!, s]));
  const numStyle = (id: string | null, prof = 0): Element | undefined => { const s = id ? styles.get(id) : undefined; if (!s || prof > 10) return undefined; return enfant(enfant(s, 'pPr'), 'numPr') ?? numStyle(val(enfant(s, 'basedOn')), prof + 1); };
  // Un compteur par liste ; une nouvelle liste (autre numId) repart de son début quand Word l'indique.
  const compteurs = new Map<string, number[]>();
  const prefixe = (p: Element): string => {
    const pr = enfant(p, 'pPr'), np = enfant(pr, 'numPr') ?? numStyle(val(enfant(pr, 'pStyle')));
    const id = val(enfant(np, 'numId')), niv = Number(val(enfant(np, 'ilvl')) ?? 0), li = id && id !== '0' ? listes.get(id) : undefined;
    if (!li || !id) return '';
    const n = li.n.get(niv) ?? { fmt: 'decimal', debut: 1 };
    if (n.fmt === 'none') return '';
    if (n.fmt === 'bullet') return '- ';
    const c = compteurs.get(id) ?? []; compteurs.set(id, c);
    c[niv] = c[niv] === undefined ? n.debut : c[niv] + 1; c.length = niv + 1;
    const k = c[niv], lettre = String.fromCharCode(64 + Math.min(26, k)) + '. ';
    if (/Letter$/.test(n.fmt)) return lettre;
    if (/Roman$/.test(n.fmt)) return niv ? lettre : romain(k) + '. ';
    return niv ? lettre : k + '. ';
  };
  const paragraphe = (p: Element): LigneDoc[] => {
    const l: LigneDoc[] = [{ t: '', m: [] }];
    const mettre = (t: string, m: number) => { const x = l[l.length - 1]; x.t += t; for (let i = 0; i < t.length; i++) x.m!.push(m); };
    const run = (r: Element) => {
      const pr = enfant(r, 'rPr'), rs = enfant(styles.get(val(enfant(pr, 'rStyle')) ?? ''), 'rPr');
      if (actif(enfant(pr, 'vanish'))) return;
      const g = (n: string) => enfant(pr, n) ?? enfant(rs, n);
      const coul = (val(g('color')) ?? 'auto').toUpperCase(), fond = (val(g('shd'), 'fill') ?? 'auto').toUpperCase();
      const m = (actif(g('b')) ? GRAS : 0) | (g('u') && actif(g('u')) ? SOULIGNE : 0) | ((g('highlight') && actif(g('highlight'))) || !/^(AUTO|FFFFFF)$/.test(fond) ? SURLIGNE : 0) | (!/^(AUTO|000000)$/.test(coul) ? COULEUR : 0);
      for (const c of enfants(r)) {
        if (c.localName === 't') mettre(c.textContent ?? '', m);
        else if (c.localName === 'tab') mettre('\t', m);
        else if (c.localName === 'noBreakHyphen') mettre('-', m);
        else if (c.localName === 'br' || c.localName === 'cr') l.push({ t: '', m: [] });
        else if (c.localName === 'sym') { const k = parseInt(val(c, 'char') ?? '', 16) & 0xff, w = /wingdings/i.test(val(c, 'font') ?? ''); mettre(w && [0xfc, 0xfe].includes(k) ? '✔' : w && [0xa8, 0x6f, 0x71].includes(k) ? '☐' : '•', m); }
      }
    };
    const parcourir = (e: Element) => { for (const c of enfants(e)) {
      if (c.localName === 'r') run(c);
      else if (c.localName === 'sdt') { const s = enfant(c, 'sdtContent'); if (s) parcourir(s); }
      else if (/^(hyperlink|ins|smartTag|fldSimple|customXml|moveTo|dir|bdo)$/.test(c.localName)) parcourir(c);
    } }; // les textes supprimés en suivi des modifications (w:del, w:moveFrom) sont ignorés
    parcourir(p);
    const x = l[0].t.trim() ? prefixe(p) : '';
    if (x) { l[0].t = x + l[0].t.trimStart(); l[0].m = [...Array(x.length).fill(0), ...l[0].m!.slice(-(l[0].t.length - x.length))]; }
    return l;
  };
  const lignes: LigneDoc[] = [], tableaux: ResultatLecture[] = [];
  const cellule = (tc: Element): LigneDoc[] => enfants(tc).flatMap((c) => (c.localName === 'p' ? paragraphe(c) : c.localName === 'tbl' ? table(c) : c.localName === 'sdt' ? cellule(enfant(c, 'sdtContent')!) : []));
  const table = (tb: Element): LigneDoc[] => {
    const rs = enfants(tb, 'tr').map((r) => enfants(r, 'tc').map(cellule));
    const t = depuisTableau(rs.map((r) => r.map((c) => c.map((l) => l.t).join('\n').trim() || null)));
    if (t) { tableaux.push(t); return []; }
    return rs.flatMap((r) => {
      const pl = r.map((c) => c.filter((l) => l.t.trim())).filter((c) => c.length), t0 = pl[0]?.[0]?.t.trim() ?? '';
      if (pl.length >= 2 && pl[0].length === 1 && /^(?:\d{1,3}|[A-Ha-h])[.)]?$/.test(t0)) { // « 1 | énoncé » ou « A | 16 % »
        const p = t0.replace(/[.)]$/, '') + '. ', [un, ...suite] = pl.slice(1).flat();
        return [{ t: p + un.t.trimStart(), m: [...Array(p.length).fill(0), ...un.m!.slice(un.t.length - un.t.trimStart().length)] }, ...suite];
      }
      return pl.flat();
    });
  };
  const corps = (e: Element | undefined): void => { for (const c of enfants(e)) {
    if (c.localName === 'p') lignes.push(...paragraphe(c));
    else if (c.localName === 'tbl') lignes.push(...table(c));
    else if (c.localName === 'sdt') corps(enfant(c, 'sdtContent'));
  } };
  corps(enfant(doc.documentElement, 'body'));
  return { lignes, tableaux };
}
const romain = (n: number) => { let r = ''; for (const [v, s] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as const) while (n >= v) { r += s; n -= v; } return r; };

export function depuisWord(z: Record<string, Uint8Array>): ResultatLecture {
  const { lignes, tableaux } = lignesWord(z), r = depuisTexte(lignes, { paragraphes: true });
  return { questions: [...tableaux.flatMap((t) => t.questions), ...r.questions], nonLues: [...tableaux.flatMap((t) => t.nonLues), ...r.nonLues], avertissements: [...tableaux.flatMap((t) => t.avertissements), ...r.avertissements] };
}

// ---------------------------------------------------------------- PDF
async function lignesPdf(u: Uint8Array): Promise<string[]> {
  if (__CIBLE__ === 'fichier') return refuser('Cette version ne lit pas les PDF. Utilisez un fichier Word ou Excel, ou collez le texte.');
  let pdf: typeof import('pdfjs-dist/legacy/build/pdf.min.mjs');
  try {
    // Le lecteur tourne dans la page (pas de fichier de travail séparé à servir) ; il n'est chargé qu'ici.
    (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs');
    pdf = await import('pdfjs-dist/legacy/build/pdf.min.mjs');
  } catch { return refuser('Le lecteur PDF n’a pas pu être chargé. Vérifiez votre connexion, ou utilisez un fichier Word.'); }
  let d;
  try { d = await pdf.getDocument({ data: u, useSystemFonts: false, disableFontFace: true, verbosity: 0, stopAtErrors: false }).promise; } catch (e) {
    return refuser((e as Error).name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe.' : 'Ce PDF est abîmé ou illisible.');
  }
  if (d.numPages > 100) refuser('Ce PDF compte plus de 100 pages. Gardez seulement les pages de questions.');
  const out: string[] = [];
  for (let n = 1; n <= d.numPages; n++) {
    const c = await (await d.getPage(n)).getTextContent();
    let ligne = '', y: number | null = null, finX = 0, h = 10;
    const poser = () => { out.push(ligne.trim()); ligne = ''; };
    for (const it of c.items) {
      if (!('str' in it) || (!it.str && !it.hasEOL)) continue;
      const [, , , , x, yy] = it.transform as number[], ht = it.height || h;
      if (it.str) {
        if (y !== null && Math.abs(yy - y) > ht * 0.6) { if (ligne.trim()) poser(); if (Math.abs(yy - y) > ht * 2.1) out.push(''); } else if (ligne && x - finX > ht * 1.2) ligne += '   '; else if (ligne && x - finX > ht * 0.15 && !/\s$/.test(ligne)) ligne += ' ';
        ligne += it.str; y = yy; finX = x + it.width; h = ht;
      }
    }
    if (ligne.trim()) poser();
  }
  await d.loadingTask.destroy();
  if (out.join('').replace(/\s/g, '').length < 10) refuser('Ce PDF ne contient que des images (document scanné ou photographié) : son texte ne peut pas être lu. Utilisez le fichier Word d’origine, ou collez le texte.');
  return out;
}

// ---------------------------------------------------------------- modèles à remplir
const MODELE_XLSX: Cellule[][] = [
  ['Type', 'Question', 'Choix A', 'Choix B', 'Choix C', 'Choix D', 'Bonne réponse', 'Points', 'Temps (secondes)', 'Explication'],
  ['QCM', 'Exemple : quelle est la capitale de la RDC ?', 'Lubumbashi', 'Kinshasa', 'Goma', 'Matadi', 'B', 1, 60, 'Remplacez ces quatre exemples par vos questions.'],
  ['Vrai/Faux', 'Exemple : une heure compte 60 minutes.', null, null, null, null, 'Vrai', 1, 45, null],
  ['Calcul', 'Exemple : combien font 250 × 4 ?', null, null, null, null, 1000, 2, 90, null],
  ['Libre', 'Exemple : décrivez votre fonction en deux phrases.', null, null, null, null, null, 3, 300, null],
];
export async function modeleExcel(): Promise<Blob> {
  const { default: write } = await import('write-excel-file/browser');
  const data = MODELE_XLSX.map((r, i) => r.map((value) => (value === null ? null : { value, wrap: true, ...(i ? {} : { fontWeight: 'bold', backgroundColor: '#DCE9F7' }) })));
  return write([{ sheet: 'Questions', data, columns: [12, 48, 18, 18, 18, 18, 16, 8, 16, 40].map((width) => ({ width })) }] as never).toBlob();
}
export const MODELE_TEXTE = [
  '1. Exemple : quelle est la capitale de la RDC ?', 'A. Lubumbashi', 'B. Kinshasa', 'C. Goma', 'D. Matadi', 'Réponse : B', 'Points : 1', 'Temps : 60 s', 'Explication : Remplacez ces quatre exemples par vos questions.', '',
  '2. Exemple : une heure compte 60 minutes. (Vrai / Faux)', 'Réponse : Vrai', 'Points : 1', 'Temps : 45 s', '',
  '3. Exemple : combien font 250 × 4 ?', 'Réponse : 1000', 'Points : 2', 'Temps : 1 min 30', '',
  '4. Exemple : décrivez votre fonction en deux phrases.', 'Points : 3', 'Temps : 5 min',
];
export function modeleWord(): Blob {
  const p = (t: string) => `<w:p><w:r>${/^\d/.test(t) ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</w:t></w:r></w:p>`;
  const T = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', O = 'http://schemas.openxmlformats.org';
  const z = zipSync({
    '[Content_Types].xml': strToU8(`${T}<Types xmlns="${O}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
    '_rels/.rels': strToU8(`${T}<Relationships xmlns="${O}/package/2006/relationships"><Relationship Id="rId1" Type="${O}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    'word/document.xml': strToU8(`${T}<w:document xmlns:w="${W}"><w:body>${MODELE_TEXTE.map(p).join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`),
  });
  return new Blob([z as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
