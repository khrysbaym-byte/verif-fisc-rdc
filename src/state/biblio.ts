// Documents ajoutés par l'agent et paquets de documents. Tout reste chiffré sur l'appareil : rien n'est envoyé.
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { CATALOGUE, CATS, IMPOTS_BIB, SERVICES, type Cat, type DocBib, type ImpotBib, type Service } from '../knowledge/biblio/catalogue';
import { cles, ecrire, ecrireFichier, fichiersPresents, lire, lireFichier, supprimer, supprimerFichier } from '../storage/db';

export type Genre = 'pdf' | 'image' | 'docx' | 'pptx' | 'xlsx' | 'texte';
/** Fiche d'un fichier rangé sur l'appareil. `id` = celui du catalogue si le fichier complète un document déjà listé. */
export interface MonDoc extends Pick<DocBib, 'titre' | 'cat' | 'services' | 'impots' | 'rayon' | 'an' | 'auteur' | 'ref' | 'note'> {
  id: string; nom: string; genre: Genre; taille: number; ajouteLe: string; cle: string; n: number; origine: 'agent' | 'paquet';
}
export type Infos = Pick<MonDoc, 'titre' | 'cat' | 'services' | 'impots' | 'rayon' | 'an' | 'auteur' | 'ref' | 'note'>;
export const TAILLE_MAX_DOC = 40 * 1024 * 1024, TAILLE_MAX_PAQUET = 250 * 1024 * 1024;
export const ACCEPTE_DOC = '.pdf,.jpg,.jpeg,.png,.docx,.pptx,.xlsx,.txt';
export const MIME: Record<Genre, string> = {
  pdf: 'application/pdf', image: 'image/jpeg', texte: 'text/plain;charset=utf-8',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const TAILLE = (n: number) => (n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' Ko' : (n / 1048576).toFixed(1).replace('.', ',') + ' Mo');
export const tailleLisible = TAILLE;

/** Le contenu décide du type, pas le nom du fichier. Une page web, un programme ou une archive sont refusés. */
export function genreDe(u: Uint8Array, nom: string): Genre {
  const debut = (...o: number[]) => o.every((x, i) => u[i] === x);
  if (debut(0x25, 0x50, 0x44, 0x46)) return 'pdf';
  if (debut(0xff, 0xd8, 0xff) || debut(0x89, 0x50, 0x4e, 0x47)) return 'image';
  if (debut(0xd0, 0xcf, 0x11, 0xe0)) throw new Error('Ancien format Word, Excel ou PowerPoint, ou fichier protégé. Enregistrez-le d’abord en .docx, .xlsx, .pptx ou PDF.');
  if (debut(0x50, 0x4b)) {
    const noms: string[] = [];
    try { unzipSync(u, { filter: (f) => { noms.push(f.name); return false; } }); } catch { throw new Error('Ce fichier est abîmé : il ne s’ouvre pas.'); }
    if (noms.some((x) => /vbaProject/i.test(x))) throw new Error('Ce fichier contient des macros. Enregistrez-le sans macros, ou en PDF.');
    if (noms.includes('word/document.xml')) return 'docx';
    if (noms.some((x) => x.startsWith('ppt/'))) return 'pptx';
    if (noms.some((x) => x.startsWith('xl/'))) return 'xlsx';
    throw new Error('Cette archive n’est pas un document Word, Excel ou PowerPoint.');
  }
  const t = strFromU8(u.subarray(0, 4000));
  if (/\.(txt|csv)$/i.test(nom) && !/\0/.test(t) && !/^\s*(<!doctype|<html|<svg|<\?xml|<script)/i.test(t)) return 'texte';
  throw new Error('Format non accepté. Utilisez un PDF, une photo (JPG ou PNG), ou un fichier Word, Excel, PowerPoint ou texte.');
}
const mime = (d: Pick<MonDoc, 'genre' | 'nom'>) => (d.genre === 'image' && /\.png$/i.test(d.nom) ? 'image/png' : MIME[d.genre]);
const nomPropre = (s: string) => s.replace(/^.*[\\/]/, '').replace(/[^\p{L}\p{N} ._()°-]/gu, '_').slice(-120) || 'document';

export async function listerMesDocs(): Promise<(MonDoc & { absent: boolean })[]> {
  const [ks, la] = await Promise.all([cles('bib:'), fichiersPresents()]);
  const l = await Promise.all(ks.map((k) => lire<MonDoc>(k).catch(() => undefined)));
  return l.filter((d): d is MonDoc => !!d).map((d) => ({ ...d, absent: !la.has(d.id) })).sort((a, b) => b.ajouteLe.localeCompare(a.ajouteLe));
}
async function ranger(id: string, nom: string, u: Uint8Array<ArrayBuffer>, i: Infos, origine: MonDoc['origine']): Promise<MonDoc> {
  if (!u.length) throw new Error('Ce fichier est vide.');
  if (u.length > TAILLE_MAX_DOC) throw new Error(`Ce fichier dépasse ${TAILLE_MAX_DOC / 1048576} Mo.`);
  const genre = genreDe(u, nom);
  let f: { cle: string; n: number };
  try { f = await ecrireFichier(id, u); } catch (e) { throw (e as DOMException)?.name === 'QuotaExceededError' ? new Error('Il n’y a plus assez de place sur cet appareil pour ce document.') : e; }
  const d: MonDoc = { ...i, id, nom: nomPropre(nom), genre, taille: u.length, ajouteLe: new Date().toISOString(), origine, ...f };
  await ecrire('bib:' + id, d);
  return d;
}
export async function ajouterDoc(f: File, i: Infos, id = 'm-' + crypto.randomUUID()): Promise<MonDoc> {
  if (f.size > TAILLE_MAX_DOC) throw new Error(`Ce fichier dépasse ${TAILLE_MAX_DOC / 1048576} Mo.`);
  return ranger(id, f.name, new Uint8Array(await f.arrayBuffer()), i, 'agent');
}
export async function modifierDoc(d: MonDoc, i: Infos): Promise<void> { await ecrire('bib:' + d.id, { ...((await lire<MonDoc>('bib:' + d.id)) ?? d), ...i }); }
export async function supprimerDoc(id: string): Promise<void> { await supprimer('bib:' + id); await supprimerFichier(id); }
export const octetsDe = (d: MonDoc) => lireFichier(d.id, d.cle, d.n);
export async function fichierDe(d: MonDoc): Promise<Blob | null> { const u = await octetsDe(d); return u && new Blob([u], { type: mime(d) }); }

// ---------------------------------------------------------------- Paquets
interface Element extends Partial<Infos> { fichier: string; doc?: string }
interface Manifeste { format: string; version: number; titre: string; docs: Element[] }
const texte = (x: unknown, max = 300) => (typeof x === 'string' && x.trim() ? x.trim().slice(0, max) : undefined);
/** Une fiche lue dans un paquet est contrôlée champ par champ : le paquet peut venir d'ailleurs. */
export function infosSures(e: Element): Infos {
  const c = e.doc ? CATALOGUE.find((d) => d.id === e.doc) : undefined;
  if (c) return infosDuCatalogue(c);
  const an = Number(e.an);
  return {
    titre: texte(e.titre) ?? nomPropre(e.fichier), cat: CATS.some((x) => x.v === e.cat) ? (e.cat as Cat) : 'autres',
    services: (Array.isArray(e.services) ? e.services : []).filter((s): s is Service => typeof s === 'string' && Object.hasOwn(SERVICES, s)), impots: (Array.isArray(e.impots) ? e.impots : []).filter((s): s is ImpotBib => IMPOTS_BIB.includes(s)),
    rayon: texte(e.rayon, 80) ?? 'Documents ajoutés', ...(an > 1900 && an < 2200 ? { an } : {}), auteur: texte(e.auteur, 120), ref: texte(e.ref, 120), note: texte(e.note, 600),
  };
}
export const infosDuCatalogue = (c: DocBib): Infos => ({ titre: c.titre, cat: c.cat, services: c.services, impots: c.impots, rayon: c.rayon, an: c.an, auteur: c.auteur, ref: c.ref, note: c.note });

export interface Bilan { titre: string; ajoutes: number; erreurs: string[] }
/** Importe un paquet, un document après l'autre pour ménager la mémoire du téléphone. */
export async function importerPaquet(f: File, avance: (fait: number, total: number) => void = () => undefined): Promise<Bilan> {
  if (f.size > TAILLE_MAX_PAQUET) throw new Error('Ce paquet est trop volumineux (250 Mo au plus).');
  const u = new Uint8Array(await f.arrayBuffer());
  let m: Manifeste;
  try { m = JSON.parse(strFromU8(unzipSync(u, { filter: (x) => x.name === 'manifest.json' && x.originalSize < 2_000_000 })['manifest.json'])); } catch { throw new Error('Ce fichier n’est pas un paquet de documents VÉRIF-FISC.'); }
  if (m?.format !== 'vfisc-paquet' || m.version !== 1 || !Array.isArray(m.docs)) throw new Error('Ce fichier n’est pas un paquet de documents VÉRIF-FISC.');
  const b: Bilan = { titre: texte(m.titre, 120) ?? 'Paquet', ajoutes: 0, erreurs: [] }, total = Math.min(m.docs.length, 500);
  for (let i = 0; i < total; i++) {
    const e = m.docs[i];
    avance(i, total);
    try {
      if (typeof e?.fichier !== 'string' || !e.fichier) throw new Error('Entrée illisible.');
      const o = unzipSync(u, { filter: (x) => { if (x.name !== e.fichier) return false; if (x.originalSize > TAILLE_MAX_DOC) throw new Error('Document trop volumineux.'); return true; } })[e.fichier];
      if (!o) throw new Error('Fichier absent du paquet.');
      const connu = e.doc && CATALOGUE.some((d) => d.id === e.doc);
      await ranger(connu ? e.doc! : 'k-' + (await empreinte(o)), e.fichier, o as Uint8Array<ArrayBuffer>, infosSures(e), 'paquet');
      b.ajoutes++;
    } catch (x) { b.erreurs.push(`${nomPropre(String(e?.fichier ?? 'document'))} : ${(x as Error).message}`); }
  }
  avance(total, total);
  return b;
}
/** Même fichier importé deux fois : il remplace le premier au lieu de créer un double. */
async function empreinte(u: Uint8Array): Promise<string> { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', u as Uint8Array<ArrayBuffer>))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join(''); }

/** Regroupe des documents dans un paquet à transmettre à un collègue. */
export async function exporterPaquet(titre: string, docs: MonDoc[]): Promise<Blob> {
  const z: Record<string, [Uint8Array, { level: 0 }]> = {}, l: Element[] = [];
  let total = 0;
  for (const d of docs) {
    const u = await octetsDe(d);
    if (!u) continue;
    total += u.length;
    if (total > TAILLE_MAX_PAQUET - 5_000_000) throw new Error('Ces documents dépassent 245 Mo ensemble. Choisissez-en moins.');
    const fichier = `${String(l.length + 1).padStart(3, '0')}-${d.nom}`;
    z[fichier] = [u, { level: 0 }];
    l.push({ fichier, ...(CATALOGUE.some((c) => c.id === d.id) ? { doc: d.id } : {}), titre: d.titre, cat: d.cat, services: d.services, impots: d.impots, rayon: d.rayon, an: d.an, auteur: d.auteur, ref: d.ref, note: d.note });
  }
  if (!l.length) throw new Error('Aucun de ces documents n’est sur cet appareil.');
  z['manifest.json'] = [strToU8(JSON.stringify({ format: 'vfisc-paquet', version: 1, titre, docs: l } satisfies Manifeste)), { level: 0 }];
  return new Blob([zipSync(z) as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}

// ---------------------------------------------------------------- Texte des fichiers Word et PowerPoint
const balises = (x: string) => x.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '’').replace(/&amp;/g, '&');
export function texteBureau(u: Uint8Array, genre: Genre): string[] {
  let total = 0;
  const z = unzipSync(u, { filter: (x) => { if (!(genre === 'docx' ? x.name === 'word/document.xml' : /^ppt\/slides\/slide\d+\.xml$/.test(x.name))) return false; total += x.originalSize; return total < 60 * 1024 * 1024; } });
  const paras = (s: string, p: string) => s.split(new RegExp(`</${p}:p>`)).map((x) => balises(x.replace(new RegExp(`<${p}:(tab|br)[^>]*/>`, 'g'), ' ')).trim()).filter(Boolean);
  if (genre === 'docx') return z['word/document.xml'] ? [paras(strFromU8(z['word/document.xml']), 'w').join('\n')] : [];
  const n = (s: string) => Number(s.match(/(\d+)\.xml$/)![1]);
  return Object.keys(z).sort((a, b) => n(a) - n(b)).map((k) => paras(strFromU8(z[k]), 'a').join('\n'));
}
