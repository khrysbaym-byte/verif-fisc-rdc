// Client de la plateforme d'entraînement en ligne (php/plateforme). Facultatif : rien n'est envoyé
// tant que l'utilisateur n'a pas saisi l'adresse de son serveur et ouvert un compte.
// Seuls le pseudonyme, les points et les résultats de quiz sont transmis : AUCUNE donnée de contribuable.
import { ecrire, lire, supprimer } from '../storage/db';
import { MATIERES, NIVEAUX, type Question } from '../knowledge/quiz/types';
import type { Progression } from './progression';

export interface CompteEnLigne { url: string; jeton: string; pseudo: string; offre: string; expire?: string | null }
const CLE = 'plateforme.compte';

export async function lireCompte(): Promise<CompteEnLigne | null> {
  try { return (await lire<CompteEnLigne>(CLE)) ?? null; } catch { return null; }
}
export async function sauverCompte(c: CompteEnLigne | null) {
  if (c) await ecrire(CLE, c); else await supprimer(CLE);
}

export function normaliserUrl(u: string): string {
  const t = u.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(t)) throw new Error('Adresse invalide : elle doit commencer par https:// (ou http:// en réseau local).');
  return t;
}

async function appel<T>(url: string, action: string, corps?: unknown, jeton?: string, params: Record<string, string> = {}): Promise<T> {
  const q = new URLSearchParams({ a: action, ...params }).toString();
  const r = await fetch(`${url}/api.php?${q}`, {
    method: corps === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(jeton ? { Authorization: 'Bearer ' + jeton } : {}) },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  let j: { ok?: boolean; erreur?: string } & Record<string, unknown>;
  try { j = await r.json(); } catch { throw new Error(`Réponse illisible du serveur (HTTP ${r.status}).`); }
  if (!r.ok || j.ok === false) throw new Error(j.erreur || `Erreur HTTP ${r.status}`);
  return j as T;
}

export async function inscrire(url: string, pseudo: string, motdepasse: string): Promise<CompteEnLigne> {
  const u = normaliserUrl(url);
  const j = await appel<{ jeton: string; pseudo: string; offre: string; expire?: string }>(u, 'inscription', { pseudo, motdepasse });
  return { url: u, jeton: j.jeton, pseudo: j.pseudo, offre: j.offre, expire: j.expire };
}
export async function connecter(url: string, pseudo: string, motdepasse: string): Promise<CompteEnLigne> {
  const u = normaliserUrl(url);
  const j = await appel<{ jeton: string; pseudo: string; offre: string; expire?: string }>(u, 'connexion', { pseudo, motdepasse });
  return { url: u, jeton: j.jeton, pseudo: j.pseudo, offre: j.offre, expire: j.expire };
}
export async function moi(c: CompteEnLigne) {
  return appel<{ pseudo: string; offre: string; expire?: string | null; points: number }>(c.url, 'moi', undefined, c.jeton);
}

/** Synchronise les points et l'historique (sessions), jamais les réponses détaillées. */
export async function synchroniser(c: CompteEnLigne, p: Progression) {
  const sessions = p.historique.slice(0, 200).map((s) => ({ date: s.date, mode: s.mode, total: s.total, bonnes: s.bonnes, points: s.points, note20: s.note20 ?? null }));
  return appel<{ ok: true; points: number }>(c.url, 'sync', { points: p.points, sessions }, c.jeton);
}

export interface LigneClassement { rang: number; pseudo: string; points: number; moi?: boolean }
export async function classement(c: CompteEnLigne, periode: 'semaine' | 'mois' | 'tout') {
  return (await appel<{ lignes: LigneClassement[] }>(c.url, 'classement', undefined, c.jeton, { periode })).lignes;
}

export async function duelScore(c: CompteEnLigne, code: string, bonnes: number, total: number, dureeS: number) {
  return appel<{ ok: true }>(c.url, 'duel_score', { code, bonnes, total, dureeS }, c.jeton);
}
export async function duelEtat(c: CompteEnLigne, code: string) {
  return (await appel<{ scores: { pseudo: string; bonnes: number; total: number; dureeS: number }[] }>(c.url, 'duel_etat', undefined, c.jeton, { code })).scores;
}

/**
 * Questions publiées par l'administrateur (circuit proposer → valider → publier, source obligatoire).
 * Chaque question reçue est revérifiée ici : sans fiche source, elle est ignorée.
 */
export async function questionsPubliees(c: CompteEnLigne): Promise<Question[]> {
  const j = await appel<{ questions: unknown[] }>(c.url, 'questions', undefined, c.jeton);
  const out: Question[] = [];
  for (const x of j.questions ?? []) {
    const q = x as Partial<Question> & { source_texte?: string };
    if (!q || typeof q.enonce !== 'string' || !q.fiche || !q.fiche.source?.doc || !q.fiche.texte) continue;
    if (!q.matiere || !(q.matiere in MATIERES) || !NIVEAUX.some((n) => n.n === q.niveau)) continue;
    if ((q.type === 'qcm' || q.type === 'vraifaux' || q.type === 'cas') && (!Array.isArray(q.choix) || typeof q.bonne !== 'number' || q.bonne < 0 || q.bonne >= q.choix.length)) continue;
    if (q.type === 'calcul' && typeof q.reponse !== 'number') continue;
    out.push({ correction: [], regime: 'permanent', ...q, id: 'p:' + String(q.id), origine: 'redigee' } as Question);
  }
  return out;
}
