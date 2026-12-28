// Moteur de recherche hors ligne : il cite les textes et ne rédige aucune réponse.
// Corpus de base : articles vérifiés, fiches, taux, doctrine et documents ; textes intégraux
// (Code des impôts 2023, Code minier, Règlement minier) chargés à la demande.
import { TEXTES, type Texte } from './textes';
import { notePlein2023 } from './textes2425';
import { REMPLACES_2026 } from './textes2026';
import { FICHES } from './guide';
import { TAUX } from './rates';
import { ETAT_2027, MESURES, texteMesure } from './projet2027';
import { DOCTRINE } from './doctrine';
import { DOCS, fmtSource, type Source } from './sources';
import type { Matiere } from './quiz/types';
import { fmt } from '../engine/num';

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’']/g, ' ');

const VIDES = new Set(('le la les l un une des de du d au aux a et ou est sont ce cet cette ces se sa son ses leur leurs que qui quoi quel quelle quels quelles qu en dans sur sous par pour avec sans ne pas plus il elle ils elles on je tu nous vous y comment combien quand pourquoi faut doit doivent peut peuvent fait faire avoir etre ont si c s n m t j article articles art loi selon lors entre donc aussi tout toute tous toutes'
  + ' cela puis je dois mon ma mes dit dire savoir veux cas chaque rdc calculer calcul trouver expliquer expliquez definition signifie existe quoi').split(' '));

/** Racine courte : pluriels et finales courantes retirés. */
export function racine(m: string): string {
  if (/\d/.test(m) || m.length < 5) return m.length === 4 && /s$/.test(m) ? m.slice(0, -1) : m;
  return m.replace(/(aux|al|ale|ales)$/, 'al').replace(/(ements?|ations?|ateurs?|ables?|ibles?|ees?|es|er|e|s|x)$/, '');
}
export const mots = (s: string) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
const termes = (s: string) => mots(s).filter((m) => !VIDES.has(m) && (m.length > 1 || /\d/.test(m))).map(racine);

// Synonymes fiscaux : un mot de la question trouve aussi les autres mots du groupe.
const SYNONYMES: string[][] = [
  ['ibp', 'bénéfices et profits'], ['is', 'impôt sur les sociétés'], ['irpp', 'revenu des personnes physiques'],
  ['ipr', 'professionnel rémunérations'], ['iere', 'rémunérations expatrié'], ['tva', 'valeur ajoutée'], ['im', 'impôt mobilier'], ['rcm', 'capitaux mobiliers'],
  ['amr', 'avis mise recouvrement'], ['atd', 'tiers détenteur'], ['cnss', 'inss', 'sécurité sociale'], ['nif', 'numéro impôt'],
  ['salaire', 'salarié', 'rémunération', 'traitement', 'paie'], ['amende', 'pénalité', 'sanction', 'majoration'], ['réclamation', 'contester', 'contestation', 'recours', 'contentieux'],
  ['redressement', 'supplément', 'rappel'], ['société', 'entreprise'], ['contribuable', 'redevable', 'assujetti'], ['échéance', 'délai', 'date'], ['étranger', 'résident', 'non-résident'],
  ['don', 'libéralité'], ['dividende', 'distribué', 'mobilier'], ['loyer', 'locatif', 'location'], ['facture', 'facturation'], ['cession', 'vente', 'vendre'], ['perte', 'déficit', 'déficitaire'],
  ['marié', 'épouse', 'conjoint', 'enfant', 'personne charge', 'famille'], ['contrôle', 'vérification'], ['remboursement', 'restitution', 'crédit'], ['saisie', 'huissier', 'poursuite'], ['prescription', 'prescrit', 'reprise'], ['taux', 'pourcentage'], ['mine', 'minier', 'minière'],
];
const GROUPES = SYNONYMES.map((g) => g.map((x) => termes(x)));
// Formes d'un même mot que la racine courte ne rapproche pas : elles comptent autant que le mot lui-même.
const PROCHES: string[][] = [['déductible', 'déduire', 'déduction', 'déduit'], ['imposable', 'imposition', 'imposer'], ['déclarer', 'déclaration'], ['payer', 'paiement', 'acquitter'], ['exonérer', 'exonération', 'exempté', 'exemption'], ['répondre', 'réponse'], ['retenir', 'retenue'], ['récidive', 'récidiviste']];
const FAMILLES = PROCHES.map((g) => [...new Set(g.map((x) => termes(x)[0]))]);

export type Genre = 'article' | 'plein' | 'fiche' | 'taux' | 'doctrine' | 'document' | 'projet';
export interface Entree {
  id: string; genre: Genre; titre: string; texte: string; doc: string; page?: number;
  loi?: string; art?: string; source: string; nature?: string; note?: string; matiere?: Matiere;
}

export const cleArt = (a: string) => norm(a).replace(/\b1er\b/, '1').replace(/[^a-z0-9]/g, '');

const LOIS: { re: RegExp; m: RegExp }[] = [
  { re: /\bdecret (?:n ?° ?|n ?o? ?)?23\/10\b/, m: /D[ée]cret n° 23\/10\b/ },
  { re: /23[\s/-]*053|\bis\b.*irpp/, m: /23\/053/ }, { re: /23[\s/-]*052/, m: /23\/052/ }, { re: /0*0?4[\s/-]*(20)?03|procedures? fiscales?/, m: /004\/2003/ },
  { re: /plf ?2027|(projet de )?(loi de finances|lf) 2027|reforme 2027/, m: /Projet LF 2027/ },
  { re: /23[\s/-]*056|loi de finances 2024|lf 2024/, m: /23\/056/ }, { re: /24[\s/-]*011|loi de finances 2025|lf 2025/, m: /24\/011/ }, { re: /25[\s/-]*044/, m: /25\/044/ },
  { re: /25[\s/-]*060|loi de finances 2026|lf 2026/, m: /25\/060/ }, { re: /26[\s/-]*032|rectificative/, m: /26\/032/ },
  { re: /10[\s/-]*001/, m: /10\/001/ }, { re: /69[\s/-]*0*09/, m: /69\/009/ }, { re: /69[\s/-]*0*07/, m: /69-007/ },
  { re: /code minier|007[\s/-]*2002/, m: /Code minier/ }, { re: /reglement minier|038[\s/-]*2003/, m: /Règlement minier/ },
];
export interface Reference { art?: string; loi?: RegExp }
/** « art. 43 bis », « Loi 23/053 art. 76 », « 57 bis » → numéro d'article et texte visé. */
export function lireReference(q: string): Reference {
  const n = norm(q).replace(/[.,;:?!]/g, ' ').replace(/\s+/g, ' ').trim();
  const loi = LOIS.find((l) => l.re.test(n))?.m;
  const suf = '(?: ?(?:bis|ter|quater|quarto|quinquies|sexies|septies|octies|nonies|decies)\\b)?(?: [a-d]\\b)?';
  const m = n.match(new RegExp(`\\b(?:articles?|art) ?(\\d{1,3}(?:er)?${suf})`)) ?? n.match(new RegExp(`^(\\d{1,3}(?:er)?${suf})$`));
  return { art: m ? cleArt(m[1]) : undefined, loi };
}

const MATIERES_MOTS: [RegExp, Matiere][] = [
  [/minier|redevance miniere|superficie/, 'minier'], [/prix de transfert|pleine concurrence|entreprises? liees?/, 'prix_transfert'], [/facture/, 'facture'],
  [/non[- ]residents?|expatri|149|prestataires?/, 'prelevements'], [/valeur ajoutee|\btva\b/, 'tva'], [/capitaux mobiliers|impot mobilier|dividende/, 'im'],
  [/recouvrement|saisie|poursuite|quitus|acompte|tiers detenteur/, 'recouvrement'], [/reclamation|recours|contentieux|mediation|sursis|degrevement/, 'contentieux'],
  [/amende|majoration|penalite|astreinte|interet de retard/, 'assiette'], [/reevaluation|amortissement|comptab/, 'comptabilite'], [/irpp|personnes physiques|bareme|plus-values?/, 'irpp'],
  [/salair|remuneration/, 'ipr'], [/\bis\b|societes|deficit|deductib/, 'is'], [/benefices et profits|\bibp\b/, 'ibp'], [/finances publiques|budget/, 'finances_publiques'],
  [/controle|verification|declaration|avis|redressement|prescription/, 'procedure'],
];
export function matiereDe(t: string): Matiere | undefined { const n = norm(t); return MATIERES_MOTS.find(([r]) => r.test(n))?.[1]; }

/** Textes récents qui modifient un article plus ancien : « l’art. 57 bis de la Loi 004/2003 a changé ». */
export function evolution(loi: string, art: string): Texte[] {
  const c = cleArt(art), base = loi.match(/004\/2003|10\/001|23\/053|69\/009/)?.[0];
  if (!base) return [];
  return TEXTES.filter((t) => {
    if (t.loi.includes(base)) return false;
    if (base === '004/2003' && /23\/052/.test(t.loi)) return cleArt(t.art) === c && t.art !== '6';
    const m = t.theme.match(/\(art\. ([^)]*?)\s*(?:Loi|O\.-L\.) ([\d/]+)(?:, texte antérieur[^)]*)?\)/);
    return !!m && m[2] === base && m[1].split(/, (?!\d+°)| et /).some((x) => cleArt(x.replace(/ (al|pt)\.? ?\d+|, \d+°/, '')) === c);
  });
}

export function entreesDeBase(): Entree[] {
  const e: Entree[] = [];
  for (const t of TEXTES) e.push({ id: 'T:' + t.id, genre: 'article', titre: `Art. ${t.art} – ${t.theme}`, texte: t.texte, doc: t.doc, page: t.page, loi: t.loi, art: t.art, nature: t.nature,
    source: fmtSource({ doc: t.doc, loc: 'p. ' + t.page }), note: REMPLACES_2026[t.id], matiere: matiereDe(t.theme + ' ' + t.loi) });
  for (const f of FICHES) e.push({ id: 'F:' + f.id, genre: 'fiche', titre: f.titre, texte: f.points.join('\n'), doc: String(f.sources[0]?.doc ?? ''), source: f.sources.map((s: Source) => fmtSource(s)).join(' ; '), matiere: matiereDe(f.titre + ' ' + f.theme) });
  for (const t of TAUX) {
    const v = t.unite === '%' ? fmt(t.valeur * 100, (t.valeur * 1000) % 10 ? 2 : 0) + ' %' : fmt(t.valeur, 0) + ' ' + (t.unite ?? '');
    const quand = t.du && t.au ? `du ${jj(t.du)} au ${jj(t.au)}` : t.du ? `depuis le ${jj(t.du)}` : t.au ? `jusqu’au ${jj(t.au)}` : '';
    e.push({ id: 'X:' + t.id, genre: 'taux', titre: t.libelle, texte: `${v}${quand ? ' (' + quand + ')' : ''}${t.note ? '. ' + t.note : ''}`, doc: String(t.sources[0]?.doc ?? ''), source: t.sources.map((s) => fmtSource(s)).join(' ; '), nature: t.statut, matiere: matiereDe(t.libelle) });
  }
  for (const d of DOCTRINE) e.push({ id: 'D:' + d.ref, genre: 'doctrine', titre: `${d.ref} – ${d.objet}`, texte: d.solution + '\nTextes visés : ' + d.textes.join(' ; '), doc: 'DG', source: 'Lettre du Directeur Général des Impôts, ' + d.ref, matiere: matiereDe(d.impots.join(' ') + ' ' + d.objet) });
  if (ETAT_2027 === 'projet') for (const m of MESURES) e.push({ id: 'J:' + m.id, genre: 'projet', titre: `Projet 2027 – ${m.titre}`, texte: texteMesure(m), doc: 'PLF2027', loi: 'Projet LF 2027', source: `Projet de loi de finances 2027 (pas en vigueur), art. ${m.art}, p. ${m.page} ; vise ${m.vise}`, matiere: matiereDe(m.titre) });
  for (const d of Object.values(DOCS)) e.push({ id: 'B:' + d.id, genre: 'document', titre: d.titre, texte: d.nature, doc: d.id, source: d.nature });
  return e;
}
const jj = (d: string) => d.split('-').reverse().join('/');

// ---------------------------------------------------------------- textes intégraux
export type IdPlein = 'CI2023' | 'CM2018' | 'RM2018';
export interface Plein { id: IdPlein; titre: string; court: string; pages: string[]; sommaire: { page: number; titre: string }[]; entrees: Entree[] }
export const PLEINS: { id: IdPlein; court: string }[] = [
  { id: 'CI2023', court: 'Code des impôts' }, { id: 'CM2018', court: 'Code minier' }, { id: 'RM2018', court: 'Règlement minier' },
];
const RE_ART = /^Articles? (\d{1,3}(?:er)?(?: ?(?:bis|ter|quater|quarto|quinquies|sexies|septies|octies|nonies|decies|undecies|duodecies))?(?: ?[-–]? ?[A-D](?= ?:))?)\s*(?::|$|\.)\s*(.*)$/;

/** Découpe un texte en articles ; un article à cheval sur deux pages garde la page où il commence. */
export function decouper(id: IdPlein, pages: string[], sommaire: { page: number; titre: string }[]): Entree[] {
  const court = PLEINS.find((p) => p.id === id)!.court;
  const out: Entree[] = [];
  let cur: Entree | null = null;
  let iS = -1;
  const fin = Math.min(pages.length, id === 'CI2023' ? 674 : pages.length);
  for (let p = 0; p < fin; p++) {
    if (id === 'CI2023') while (iS + 1 < sommaire.length && sommaire[iS + 1].page <= p + 1) { iS++; cur = null; }
    const loi = id === 'CI2023' ? sommaire[iS]?.titre.replace(/^(Sous-partie [IVX]+ ?:|[A-Ed]\.|[IVX]+\.)\s*/, '').replace(/^Dispositions de l.(?=[Oo]rd)/, '') ?? court : court;
    for (const l of pages[p].split('\n')) {
      const m = l.match(RE_ART);
      if (m) {
        const titre = m[2] && m[2].length < 160 && id !== 'CI2023' ? m[2].replace(/\s*\((modifi|insér|créé|abrog|complét)[^]*$/, '') : '';
        cur = { id: `P:${id}:${p + 1}:${out.length}`, genre: 'plein', titre: `Art. ${m[1]}${titre ? ' – ' + titre : ''}`, texte: titre || !m[2] ? '' : m[2], doc: id, page: p + 1, loi, art: m[1], source: `${court}, p. ${p + 1}`, matiere: matiereDe(loi + ' ' + titre) };
        if (id === 'CI2023') { const n = notePlein2023(p + 1, m[1]); if (n) cur.note = n; }
        out.push(cur);
      } else if (/^(TITRE|CHAPITRE|LIVRE|Section|SECTION|ANNEXE) ?[IVX0-9]/.test(l)) cur = null;
      else if (cur) cur.texte += (cur.texte ? '\n' : '') + l;
      else if (l.length > 80) out.push({ id: `P:${id}:${p + 1}:${out.length}`, genre: 'plein', titre: `Page ${p + 1}`, texte: l, doc: id, page: p + 1, loi, source: `${court}, p. ${p + 1}` });
    }
  }
  return out;
}

function sommaireAuto(pages: string[]): { page: number; titre: string }[] {
  const s: { page: number; titre: string }[] = [];
  pages.forEach((t, p) => {
    const ls = t.split('\n');
    ls.forEach((l, i) => {
      if (/^(LIVRE|TITRE|CHAPITRE|ANNEXE) ?[IVX0-9]/.test(l) && l.length < 200 && !/\.{4}/.test(l)) {
        const suite = /[a-zA-Z]{4,}/.test(l.replace(/^(LIVRE|TITRE|CHAPITRE|ANNEXE)\S*/, '').replace(/PREMIER|DEUXIEME/i, '')) ? '' : ls[i + 1] ?? '';
        s.push({ page: p + 1, titre: (l + ' ' + (/^Article/.test(suite) ? '' : suite)).replace(/\s*\((modifi|insér|créé|complét)[^]*$/, '').trim().slice(0, 180) });
      }
    });
  });
  return s;
}

const CHARGES = new Map<IdPlein, Promise<Plein>>();
export function chargerPlein(id: IdPlein): Promise<Plein> {
  let c = CHARGES.get(id);
  if (!c) {
    c = (async () => {
      const pages = (id === 'CI2023' ? (await import('./plein/ci2023.json')).default : id === 'CM2018' ? (await import('./plein/cm2018.json')).default : (await import('./plein/rm2018.json')).default) as string[];
      const sommaire = id === 'CI2023' ? ((await import('./plein/ci2023sommaire.json')).default as [number, string][]).map(([page, titre]) => ({ page, titre })) : sommaireAuto(pages);
      return { id, titre: DOCS[id].titre, court: PLEINS.find((p) => p.id === id)!.court, pages, sommaire, entrees: decouper(id, pages, sommaire) };
    })();
    c.catch(() => CHARGES.delete(id));
    CHARGES.set(id, c);
  }
  return c;
}

// ---------------------------------------------------------------- index et classement
interface Doc { e: Entree; t: Map<string, number>; h: Set<string>; n: number }
export interface Index { docs: Doc[]; df: Map<string, number>; moy: number }
export function indexer(entrees: Entree[]): Index {
  const df = new Map<string, number>();
  let tot = 0;
  const docs = entrees.map((e) => {
    const t = new Map<string, number>();
    const h = new Set(termes(e.titre + ' ' + (e.genre === 'plein' ? '' : e.loi ?? '')));
    const tx = termes(e.texte);
    for (const m of tx) t.set(m, (t.get(m) ?? 0) + 1);
    for (const m of h) t.set(m, (t.get(m) ?? 0) + 1);
    for (const m of t.keys()) df.set(m, (df.get(m) ?? 0) + 1);
    tot += tx.length;
    return { e, t, h, n: tx.length };
  });
  return { docs, df, moy: tot / Math.max(1, docs.length) };
}

export interface Resultat { e: Entree; score: number; couverture: number; exact?: boolean }
const POIDS: Record<Genre, number> = { article: 1.25, fiche: 1.2, taux: 1.1, doctrine: 1, plein: 0.9, document: 0.55, projet: 0.5 };

interface Terme { r: string; formes: string[]; syn: string[][] }
export function analyser(q: string): Terme[] {
  const ts = [...new Set(termes(q))];
  return ts.map((r) => {
    const fam = FAMILLES.find((g) => g.includes(r)) ?? [r];
    const syn: string[][] = [];
    for (const g of GROUPES) if (g.some((x) => x.length === 1 && x[0] === r)) for (const x of g) if (!(x.length === 1 && x[0] === r)) syn.push(x);
    return { r, formes: [...new Set([r, ...fam])], syn };
  });
}

export function chercher(q: string, index: Index, limite = 30, seuil = 0.5): Resultat[] {
  const ref = lireReference(q);
  // Sans mot utile, il ne reste que la référence (« art. 43 bis »).
  const brut = ref.art || ref.loi ? q.replace(/\b(articles?|art\.?|loi|ordonnance|n[°o])\b|\d+[/\d\s]*(bis|ter|quater|quinquies|sexies)?|\bcode (minier|des imp[oô]ts)\b|r[eè]glement minier|\bo\.?-?l\.?\b/gi, ' ') : q;
  const ts = analyser(brut);
  const N = index.docs.length;
  const idf = (m: string) => { const d = index.df.get(m) ?? 0; return d ? Math.log(1 + (N - d + 0.5) / (d + 0.5)) : 0; };
  const connus = ts.filter((t) => t.formes.some((f) => index.df.has(f)) || t.syn.some((s) => s.every((x) => index.df.has(x))));
  const poidsTotal = ts.reduce((s, t) => s + poidsTerme(t), 0);
  function poidsTerme(t: Terme) { const m = Math.max(...t.formes.map(idf), ...t.syn.map((x) => Math.min(...x.map(idf)))); return m || Math.log(1 + 2 * N); } // mot inconnu du corpus : poids plein, sinon une question hors sujet passerait
  const res: Resultat[] = [];
  for (const d of index.docs) {
    const memeArt = !!ref.art && !!d.e.art && cleArt(d.e.art).split(/a(?=\d)/).includes(ref.art);
    const memeLoi = !ref.loi || ref.loi.test(d.e.loi ?? '') || ref.loi.test(d.e.titre);
    if (ref.art && !memeArt) continue;
    if (ref.loi && !memeLoi) continue;
    let s = 0, couv = 0;
    for (const t of connus) {
      let v = 0;
      for (const f of t.formes) v = Math.max(v, note(d, f, idf(f), index.moy) * (f === t.r ? 1 : 0.9));
      let c = v > 0 ? 1 : 0;
      for (const syn of t.syn) if (syn.every((x) => d.t.has(x))) { const w = syn.reduce((a, x) => a + note(d, x, idf(x), index.moy), 0) / syn.length * 0.7; if (w > v) v = w; c = Math.max(c, 0.8); }
      s += v; couv += c * poidsTerme(t);
    }
    const couverture = ts.length ? couv / poidsTotal : 1;
    if (ref.art || (ref.loi && !ts.length)) {
      const principal = d.e.genre === 'plein' && /004\/2003|10\/001|69\/009|Code minier|Règlement/.test(d.e.loi ?? '') ? 1 : 0;
      const recent = /23\/053|25\/060|26\/032|23\/052/.test(d.e.loi ?? '') ? 3 : 0;
      res.push({ e: d.e, score: 100 + recent + principal + s + (d.e.genre === 'article' ? 2 : 0), couverture, exact: memeArt });
    } else if (s > 0 && couverture >= seuil) {
      const note2 = d.e.note ? 0.7 : 1; // article remplacé : après le texte en vigueur
      res.push({ e: d.e, score: s * (0.4 + couverture * couverture) * POIDS[d.e.genre] * note2, couverture });
    }
  }
  res.sort((a, b) => b.score - a.score);
  // Projet de loi : toujours après le droit en vigueur, sauf si la question porte sur lui.
  const projets = res.filter((r) => r.e.genre === 'projet');
  if (!projets.length || ref.loi) return res.slice(0, limite);
  const p = projets.slice(0, 5), droit = res.filter((r) => r.e.genre !== 'projet');
  return [...droit.slice(0, Math.max(1, limite - p.length)), ...p].slice(0, limite);
}
function note(d: Doc, m: string, idf: number, moy: number): number {
  const f = d.t.get(m);
  if (!f) return 0;
  return idf * ((f * 2.2) / (f + 1.2 * (0.35 + 0.65 * (d.n / moy)))) + (d.h.has(m) ? idf * 1.1 : 0);
}

/** Quand aucun texte ne couvre la question : textes proches, seulement si elle contient un terme fiscal connu. À annoncer comme tels. */
export function chercherProches(q: string, index: Index, limite = 6): Resultat[] {
  return analyser(q).some((t) => t.syn.length) ? chercher(q, index, limite, 0.25) : [];
}

/** Nombre de lettres à changer, ajouter, ôter ou intervertir pour passer d'un mot à l'autre (arrêt au-delà de max). */
function ecart(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let pp: number[] = [], p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
    }
    pp = p; p = c;
  }
  return p[b.length];
}

/** Fautes de frappe : remplace un mot absent des textes par le mot le plus proche qui y figure. undefined si rien à corriger. À annoncer à l'utilisateur. */
export function corrigerFautes(q: string, index: Index, entrees: Entree[]): string | undefined {
  let change = false;
  let freq: Map<string, number> | undefined;
  const r = norm(q).replace(/[a-z]{5,}/g, (m) => {
    if (VIDES.has(m) || analyser(m).some((t) => t.syn.length || t.formes.some((f) => index.df.has(f)))) return m;
    if (!freq) { freq = new Map(); for (const e of entrees) for (const x of mots(e.titre + ' ' + e.texte)) if (x.length >= 4) freq.set(x, (freq.get(x) ?? 0) + 1); }
    const max = m.length >= 8 ? 2 : 1;
    let best = '', d0 = max + 1, f0 = 0;
    for (const [x, f] of freq) { const d = ecart(m, x, max); if (d < d0 || (d === d0 && d <= max && f > f0)) { best = x; d0 = d; f0 = f; } }
    if (!best) return m;
    change = true;
    return best;
  });
  return change ? r : undefined;
}

/** Meilleur passage d'un texte pour la question, sans rien réécrire. */
export function passage(e: Entree, q: string, max = 420): string {
  const cibles = racinesCiblees(q);
  const ph = e.texte.split(/(?<=[.;:!?])\s+|\n/).filter(Boolean);
  if (e.texte.length <= max) return e.texte;
  let best = 0, bs = -1;
  ph.forEach((p, i) => { const r = new Set(mots(p).map(racine)); let s = 0; cibles.forEach((c) => { if (r.has(c)) s++; }); if (s > bs) { bs = s; best = i; } });
  let a = best, b = best, n = ph[best].length;
  while (n < max) {
    if (b + 1 < ph.length && n + ph[b + 1].length <= max + 60) n += ph[++b].length;
    else if (a > 0 && n + ph[a - 1].length <= max + 60) n += ph[--a].length;
    else break;
  }
  const t = ph.slice(a, b + 1).join(' ');
  return (a > 0 ? '… ' : '') + (t.length > max * 1.8 ? t.slice(0, max * 1.8) + ' …' : t) + (b < ph.length - 1 ? ' …' : '');
}
function racinesCiblees(q: string): Set<string> {
  const s = new Set<string>();
  for (const t of analyser(q)) { t.formes.forEach((f) => s.add(f)); t.syn.forEach((x) => x.length === 1 && s.add(x[0])); }
  return s;
}
/** Découpe un texte en morceaux, avec les mots de la question marqués pour le surlignage. */
export function surligner(texte: string, q: string): { t: string; m: boolean }[] {
  const c = racinesCiblees(q);
  if (!c.size) return [{ t: texte, m: false }];
  const out: { t: string; m: boolean }[] = [];
  for (const p of texte.split(/([\p{L}\p{N}]+)/u)) {
    const m = /[\p{L}\p{N}]/u.test(p) && c.has(racine(norm(p)));
    if (out.length && out[out.length - 1].m === m) out[out.length - 1].t += p; else out.push({ t: p, m });
  }
  return out;
}

/** Suggestions pendant la frappe : titres qui contiennent tous les mots tapés. */
export function suggerer(q: string, entrees: Entree[], n = 6): Entree[] {
  const ms = mots(q);
  if (!ms.length || q.trim().length < 2) return [];
  const vus = new Set<string>();
  return entrees.map((e) => ({ e, t: mots(e.titre) }))
    .filter(({ t }) => ms.every((m) => t.some((x) => x.startsWith(m))))
    .sort((a, b) => a.t.length - b.t.length)
    .filter(({ e }) => !vus.has(e.titre) && vus.add(e.titre)).slice(0, n).map(({ e }) => e);
}

export function citer(e: Entree): string {
  const loi = e.loi && e.genre !== 'document' ? `${e.loi}, ` : '';
  const corps = e.nature === 'résumé' ? `(résumé) ${e.texte}` : `« ${e.texte} »`;
  return `${loi}${e.titre}\n${corps}\nSource : ${e.source}${e.note ? '\nAttention : ' + e.note : ''}`;
}
