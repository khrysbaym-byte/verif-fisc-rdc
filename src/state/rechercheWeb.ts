// Recherche sur Internet, seulement au clic de l'agent. Le site de la DGI répond dans l'application ;
// les autres sources s'ouvrent dans le navigateur. Rien d'autre que les mots tapés n'est envoyé.
import { CATALOGUE } from '../knowledge/biblio/catalogue';

const DGI = 'https://dgi.gouv.cd';
export interface ResultatWeb { titre: string; url: string; date?: string; type: 'document' | 'page'; /** Identifiant du catalogue, si le document y est déjà. */ connu?: string }

/** Forme d'un Numéro Impôt (A1234567B) : il ne doit jamais partir sur Internet. */
export const contientNumeroImpot = (q: string) => /(^|[^a-z0-9])[a-z][\s.-]*(\d[\s.-]*){7}[a-z](?![a-z0-9])/i.test(q);

const ENT: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', hellip: '…', ndash: '-', mdash: '-' };
/** Titre reçu du site : balises retirées, entités lues, longueur bornée. Il est affiché comme simple texte. */
export function texteSeul(t: unknown): string {
  return String(typeof t === 'string' ? t : '').replace(/<[^>]*>/g, ' ')
    .replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]+));/gi, (m, d, h, n) => { const c = d ? Number(d) : h ? parseInt(h, 16) : 0; return c ? (c < 0x110000 && c > 31 ? String.fromCodePoint(c) : ' ') : ENT[n.toLowerCase()] ?? m; })
    .replace(/[\s_]+/g, ' ').trim().slice(0, 200);
}
/** Seules les adresses https du site de la DGI sont acceptées. */
export function adresseSure(u: unknown): string | undefined {
  try { const x = new URL(String(u)); return x.protocol === 'https:' && !x.username && !x.port && (x.hostname === 'dgi.gouv.cd' || x.hostname === 'www.dgi.gouv.cd') ? x.href : undefined; } catch { return undefined; }
}
const nomDe = (u: string) => { try { return decodeURIComponent(new URL(u).pathname.split('/').pop() ?? '').toLowerCase(); } catch { return u; } };
const CONNUS = new Map(CATALOGUE.filter((d) => d.url && /\.\w{3,4}$/.test(d.url)).map((d) => [nomDe(d.url!), d.id]));
/** Un nom de fichier sans espace devient lisible : tirets retirés, marques de compression aussi. */
export const titreFichier = (t: string) => { const x = t.replace(/[-_ ]compressed(-\d+)?$/i, ''); return /-.*-/.test(x) && x.split(' ').length < 3 ? x.replace(/-+/g, ' ').trim() : x; };
export function lireReponses(medias: unknown, pages: unknown): ResultatWeb[] {
  const r: ResultatWeb[] = [];
  for (const m of Array.isArray(medias) ? medias : []) {
    const url = adresseSure(m?.source_url); if (!url || !/\.(pdf|docx?|xlsx?|pptx?)$/i.test(new URL(url).pathname)) continue;
    r.push({ titre: titreFichier(texteSeul(m?.title?.rendered)) || nomDe(url), url, date: /^\d{4}-\d\d-\d\d/.test(m?.date) ? String(m.date).slice(0, 10) : undefined, type: 'document', connu: CONNUS.get(nomDe(url)) });
  }
  for (const p of Array.isArray(pages) ? pages : []) { const url = adresseSure(p?.url), titre = texteSeul(p?.title); if (url && titre) r.push({ titre, url, type: 'page' }); }
  return [...new Map(r.map((x) => [x.url, x])).values()];
}
const VIDES = new Set(['les', 'des', 'une', 'pour', 'sur', 'dans', 'quel', 'quelle', 'quels', 'quelles', 'est', 'sont', 'comment', 'avec', 'aux', 'par']);
/** La recherche du site exige tous les mots : après un échec, on essaie les mots importants un par un. */
export const motsCles = (q: string) => [...new Set(q.toLowerCase().split(/[^\p{L}\p{N}/]+/u).filter((m) => m.length > 2 && !VIDES.has(m)))].sort((a, b) => b.length - a.length).slice(0, 3);

async function demander(chemin: string, q: string): Promise<unknown> {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15_000);
  try {
    const r = await fetch(`${DGI}/wp-json/wp/v2/${chemin}&search=${encodeURIComponent(q)}`, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error' });
    if (!r.ok) throw new Error('refus');
    return await r.json();
  } finally { clearTimeout(t); }
}
async function essai(q: string) {
  const x = await Promise.allSettled([demander('media?media_type=application&per_page=20&_fields=title,source_url,date', q), demander('search?per_page=6&_fields=title,url', q)]);
  if (x.every((y) => y.status === 'rejected')) throw new Error('Le site de la DGI ne répond pas. Vérifiez votre connexion, ou utilisez les boutons ci-dessous.');
  return lireReponses(...(x.map((y) => (y.status === 'fulfilled' ? y.value : [])) as [unknown, unknown]));
}
/** `mot` : mot réellement utilisé quand la demande entière n'a rien donné. */
export async function chercherDGI(q: string): Promise<{ resultats: ResultatWeb[]; mot?: string }> {
  const p = q.trim().slice(0, 120);
  if (contientNumeroImpot(p)) throw new Error('Cette recherche contient un Numéro Impôt : elle n’a pas été envoyée.');
  const r = await essai(p); if (r.length) return { resultats: r };
  const ms = motsCles(p);
  for (const mot of ms.length > 1 || ms[0] !== p.toLowerCase() ? ms : []) { const y = await essai(mot); if (y.length) return { resultats: y, mot }; }
  return { resultats: [] };
}
/** Dans l'aperçu claude.ai et le fichier unique, l'accès au réseau est fermé : il reste les boutons vers les sites. */
export const DGI_INTEGREE = __CIBLE__ !== 'artifact' && __CIBLE__ !== 'fichier';

export const SOURCES_WEB: { l: string; site: string; off: boolean }[] = [
  { l: 'DGI', site: 'dgi.gouv.cd', off: true },
  { l: 'Ministère des Finances', site: 'finances.gouv.cd', off: true },
  { l: 'Ministère du Budget', site: 'budget.gouv.cd', off: true },
  { l: 'Douanes (DGDA)', site: 'douane.gouv.cd', off: true },
  { l: 'Cadastre minier (CAMI)', site: 'cami.cd', off: true },
  { l: 'OHADA', site: 'ohada.com', off: true },
  { l: 'Leganet', site: 'leganet.cd', off: false },
  { l: 'Droit congolais', site: 'droitcongolais.info', off: false },
];
export const lienSource = (q: string, site?: string) => 'https://www.google.com/search?q=' + encodeURIComponent(q.trim().slice(0, 120) + (site ? ` site:${site}` : ' RDC'));
