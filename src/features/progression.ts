// Progression de l'agent dans l'Entraînement : points, niveaux, distinctions, historique.
// Enregistrée dans le coffre chiffré du profil (AES-GCM), jamais envoyée sans action de l'utilisateur.
import { ecrire, lire } from '../storage/db';
import { jourLocal } from '../engine/dates';
import { marqueModele } from '../knowledge/quiz/tirage';
import { MATIERES, type Matiere, type Niveau, type Question } from '../knowledge/quiz/types';

export interface Stat { ok: number; total: number }
export interface Session {
  date: string; // ISO
  mode: Mode;
  titre: string;
  total: number;
  bonnes: number;
  points: number;
  note20?: number;
  dureeS?: number;
}
export type Mode = 'apprentissage' | 'classique' | 'examen' | 'chrono' | 'defi' | 'duel' | 'dossier' | 'contribuable';
export const NOM_MODE: Record<Mode, string> = {
  apprentissage: 'Apprentissage', classique: 'Quiz classique', examen: 'Examen', chrono: '10 questions en 15 min',
  defi: 'Défi du jour', duel: 'Duel', dossier: 'Dossier complet', contribuable: 'Le contribuable face au fisc',
};

export interface Progression {
  v: 1;
  points: number;
  stats: Partial<Record<Matiere, Partial<Record<Niveau, Stat>>>>;
  historique: Session[];
  /** Questions déjà vues (identifiants), pour limiter les répétitions. */
  vues: string[];
  /** Jours d'activité (AAAA-MM-JJ), pour la série. */
  jours: string[];
  defis: Record<string, Stat>;
  /** Questions manquées récemment (identifiants), pour « À retravailler ». */
  ratees: string[];
  /** Réponses données depuis un dossier : à part, elles ne comptent ni dans les points, ni dans les performances, ni dans le classement. */
  travail?: Partial<Record<Matiere, Stat>>;
}

export const PROGRESSION_VIDE = (): Progression => ({ v: 1, points: 0, stats: {}, historique: [], vues: [], jours: [], defis: {}, ratees: [] });

export const NIVEAUX_JOUEUR = [
  { nom: 'Initié fiscal', min: 0, max: 100 },
  { nom: 'Praticien fiscal', min: 101, max: 300 },
  { nom: 'Fiscaliste confirmé', min: 301, max: 600 },
  { nom: 'Expert fiscal', min: 601, max: 1000 },
  { nom: 'Maître fiscal', min: 1001, max: Infinity },
];

export function niveauJoueur(points: number) {
  const i = NIVEAUX_JOUEUR.findIndex((n) => points <= n.max);
  const n = NIVEAUX_JOUEUR[i];
  const suivant = NIVEAUX_JOUEUR[i + 1];
  const avance = suivant ? Math.min(1, (points - n.min) / (n.max + 1 - n.min)) : 1;
  return { ...n, index: i, suivant, avance, manque: suivant ? suivant.min - points : 0 };
}

/** Points d'une bonne réponse : 10 × niveau de la question. */
export const pointsQuestion = (q: Pick<Question, 'niveau'>) => 10 * q.niveau;
export const BONUS_DEFI = 20;
export const BONUS_DUEL = 40;

const jour = jourLocal;

export function enregistrerReponse(p: Progression, q: Question, ok: boolean, maintenant = new Date()): Progression {
  const stats = { ...p.stats };
  const m = { ...(stats[q.matiere] ?? {}) };
  const s = m[q.niveau] ?? { ok: 0, total: 0 };
  m[q.niveau] = { ok: s.ok + (ok ? 1 : 0), total: s.total + 1 };
  stats[q.matiere] = m;
  const j = jour(maintenant);
  const vu = q.genere ? marqueModele(q.genere.gabarit) : q.id; // cas généré : on retient le modèle, pour varier les modèles
  const ratees = ok ? p.ratees.filter((x) => x !== q.id) : [q.id, ...p.ratees.filter((x) => x !== q.id)].slice(0, 200);
  return {
    ...p,
    points: p.points + (ok ? pointsQuestion(q) : 0),
    stats,
    vues: [vu, ...p.vues.filter((x) => x !== vu)].slice(0, 1500),
    jours: p.jours.includes(j) ? p.jours : [...p.jours, j].slice(-400),
    ratees,
  };
}

/** Réponse donnée depuis un dossier : ni points, ni série, ni historique. Seulement ce qui sert à choisir les prochaines questions. */
export function enregistrerReponseDossier(p: Progression, q: Question, ok: boolean): Progression {
  const { vues, ratees } = enregistrerReponse(p, q, ok);
  const s = p.travail?.[q.matiere] ?? { ok: 0, total: 0 };
  return { ...p, vues, ratees, travail: { ...p.travail, [q.matiere]: { ok: s.ok + (ok ? 1 : 0), total: s.total + 1 } } };
}
/** Quiz et dossiers réunis : pour « Vos points à revoir » seulement. */
export function statTravail(p: Progression, m: Matiere): Stat {
  const a = statMatiere(p, m), b = p.travail?.[m];
  return { ok: a.ok + (b?.ok ?? 0), total: a.total + (b?.total ?? 0) };
}

export function enregistrerSession(p: Progression, s: Session, bonus = 0): Progression {
  return { ...p, points: p.points + bonus, historique: [s, ...p.historique].slice(0, 500) };
}

export function enregistrerDefi(p: Progression, date: string, st: Stat): Progression {
  return { ...p, defis: { ...p.defis, [date]: st } };
}

/** Série : nombre de jours consécutifs d'activité jusqu'à aujourd'hui (ou hier). */
export function serie(p: Progression, aujourdhui = new Date()): number {
  const set = new Set(p.jours);
  const d = new Date(aujourdhui);
  if (!set.has(jour(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(jour(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function totaux(p: Progression): Stat {
  let ok = 0, total = 0;
  for (const m of Object.values(p.stats)) for (const s of Object.values(m ?? {})) { ok += s!.ok; total += s!.total; }
  return { ok, total };
}

export function statMatiere(p: Progression, m: Matiere): Stat {
  let ok = 0, total = 0;
  for (const s of Object.values(p.stats[m] ?? {})) { ok += s!.ok; total += s!.total; }
  return { ok, total };
}

/** Points faibles : matière × niveau tentés au moins 3 fois avec moins de 60 % de réussite. */
export function pointsFaibles(p: Progression) {
  const out: { matiere: Matiere; niveau: Niveau; taux: number; total: number }[] = [];
  for (const [m, parNiv] of Object.entries(p.stats) as [Matiere, Partial<Record<Niveau, Stat>>][]) {
    for (const [n, s] of Object.entries(parNiv)) {
      if (s && s.total >= 3 && s.ok / s.total < 0.6) out.push({ matiere: m, niveau: Number(n) as Niveau, taux: s.ok / s.total, total: s.total });
    }
  }
  return out.sort((a, b) => a.taux - b.taux);
}

/** Distinctions pédagogiques internes (pas des titres officiels) : ≥ 20 réponses et ≥ 80 % dans la matière. */
export const DISTINCTIONS: { id: string; nom: string; icone: string; matieres: Matiere[] }[] = [
  { id: 'tva', nom: 'Spécialiste TVA', icone: '🏅', matieres: ['tva'] },
  { id: 'proc', nom: 'Expert en procédure', icone: '📜', matieres: ['procedure', 'contentieux', 'recouvrement'] },
  { id: 'min', nom: 'Fiscalité minière', icone: '⛏️', matieres: ['minier'] },
  { id: 'int', nom: 'Fiscalité internationale', icone: '🌍', matieres: ['prix_transfert', 'ibppe', 'prelevements'] },
  { id: 'cas', nom: 'Champion des cas pratiques', icone: '🧮', matieres: ['reconstitution', 'assiette', 'comptabilite'] },
  { id: 'rdc', nom: 'Fiscalité congolaise (IS, IRPP, IPR)', icone: '🇨🇩', matieres: ['is', 'irpp', 'ipr', 'ibp', 'im'] },
];
export function distinctions(p: Progression) {
  return DISTINCTIONS.map((d) => {
    let ok = 0, total = 0;
    for (const m of d.matieres) { const s = statMatiere(p, m); ok += s.ok; total += s.total; }
    const avance = Math.min(1, (total / 20) * 0.5 + (total ? (ok / total) / 0.8 : 0) * 0.5);
    return { ...d, ok, total, obtenue: total >= 20 && ok / total >= 0.8, avance };
  });
}

/** Points cumulés par période pour la courbe de progression. */
export function courbe(p: Progression, pas: 'jour' | 'semaine' | 'mois', nb = 8, maintenant = new Date()) {
  const cle = (d: Date) => {
    if (pas === 'jour') return jour(d);
    if (pas === 'mois') return jour(d).slice(0, 7);
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return jour(x);
  };
  const periodes: string[] = [];
  const d = new Date(maintenant);
  for (let i = 0; i < nb * 40 && periodes.length < nb; i++) {
    const k = cle(d);
    if (!periodes.includes(k)) periodes.unshift(k);
    d.setDate(d.getDate() - 1);
  }
  const sessions = [...p.historique].reverse();
  const totalAvant = sessions.filter((s) => cle(new Date(s.date)) < periodes[0]).reduce((t, s) => t + s.points, 0);
  let cumul = totalAvant;
  return periodes.map((k) => {
    const ss = sessions.filter((s) => cle(new Date(s.date)) === k);
    cumul += ss.reduce((t, s) => t + s.points, 0);
    const notes = ss.filter((s) => s.total > 0).map((s) => s.note20 ?? (20 * s.bonnes) / s.total);
    return { periode: k, points: cumul, note: notes.length ? notes.reduce((a, b) => a + b, 0) / notes.length : null };
  });
}

const CLE = 'entrainement.progression';
// L'ordre des lectures et écritures est garanti par le coffre (storage/db.ts).
export async function lireProgression(): Promise<Progression> {
  try { return (await lire<Progression>(CLE)) ?? PROGRESSION_VIDE(); } catch { return PROGRESSION_VIDE(); }
}
export async function sauverProgression(p: Progression): Promise<void> {
  try { await ecrire(CLE, p); } catch { /* coffre verrouillé : rien n'est écrit */ }
}

// Questions proposées après un contrôle : choix de l'agent, dans son coffre.
const CLE_QUESTIONS = 'apprentissage.questions';
export async function questionsProposees(): Promise<boolean> { try { return (await lire<boolean>(CLE_QUESTIONS)) !== false; } catch { return false; } }
export async function proposerQuestions(oui: boolean): Promise<void> { await ecrire(CLE_QUESTIONS, oui); }

export const nomMatiere = (m: Matiere) => MATIERES[m];
