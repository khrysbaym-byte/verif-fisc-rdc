// Règles des examens en ligne : sujet de chaque participant, correction, notes, statistiques, contrôles avant mise en ligne.
// Aucun accès réseau ni stockage ici.
import { alea, graineDe, melanger } from '../knowledge/quiz/alea';
import { parseReponse } from '../knowledge/quiz/tirage';
import { MATIERES, type Question } from '../knowledge/quiz/types';

export type TypeQE = 'qcm' | 'vraifaux' | 'calcul' | 'libre';
export interface QuestionExamen {
  id: string; type: TypeQE; enonce: string; choix?: string[]; bonne?: number; reponse?: number; tolerance?: number;
  points: number; secondes: number; correction?: string; origine: 'propre' | 'banque';
}
export type Affichage = 'immediate' | 'cloture' | 'publication';
export const NOM_AFFICHAGE: Record<Affichage, string> = {
  immediate: 'Dès que le participant a rendu sa copie', cloture: 'À la clôture de l’examen', publication: 'Quand je clique sur « Publier les notes »',
};
export interface Examen {
  id: string; titre: string; consigne: string; questions: QuestionExamen[];
  nombre: number; // questions tirées par participant ; 0 = toutes
  melange: boolean; melangeChoix: boolean; dureeS: number; // 0 = somme des temps des questions
  du: string; au: string; // ouverture et clôture (« AAAA-MM-JJTHH:MM », vide = libre)
  affichage: Affichage; corriges: boolean; retard: boolean;
  etat: 'brouillon' | 'valide' | 'en_ligne' | 'termine'; maj: string;
}
/** Question telle qu'elle part chez le participant : jamais de bonne réponse, de tolérance ni de correction. */
export interface QuestionSujet { id: string; type: TypeQE; enonce: string; choix?: string[]; points: number; secondes: number }

export const nouvelId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
export const nouvelExamen = (): Examen => ({ id: nouvelId(), titre: '', consigne: '', questions: [], nombre: 0, melange: true, melangeChoix: true, dureeS: 0, du: '', au: '', affichage: 'cloture', corriges: true, retard: true, etat: 'brouillon', maj: new Date().toISOString() });
export const nouvelleQuestion = (type: TypeQE): QuestionExamen => ({
  id: nouvelId(), type, enonce: '', points: 1, secondes: type === 'libre' ? 300 : 90, origine: 'propre',
  ...(type === 'qcm' ? { choix: ['', '', '', ''], bonne: 0 } : type === 'vraifaux' ? { choix: ['Vrai', 'Faux'], bonne: 0 } : type === 'calcul' ? { tolerance: 1 } : {}),
});

/** Question de la banque de l'application → question d'examen (les dossiers à étapes sont exclus). */
export function depuisBanque(q: Question): QuestionExamen | null {
  if (q.etapes?.length) return null;
  const ref = [q.fiche.texte, q.fiche.article && 'art. ' + q.fiche.article].filter(Boolean).join(', ');
  return {
    id: nouvelId(), type: q.type === 'cas' ? 'qcm' : q.type, enonce: [q.faits, q.probleme, q.enonce].filter(Boolean).join('\n'), choix: q.choix, bonne: q.bonne,
    reponse: q.reponse, tolerance: q.type === 'calcul' ? q.tolerance ?? 1 : undefined, points: q.niveau, secondes: 90,
    correction: `${q.correction.join(' ')} (${MATIERES[q.matiere]} – ${ref})`, origine: 'banque',
  };
}

function tirage(ex: Examen, pid: string): { q: QuestionExamen; ordre: number[] }[] {
  const r = alea(graineDe(`examen:${ex.id}:${pid}`));
  const n = ex.nombre > 0 ? Math.min(ex.nombre, ex.questions.length) : ex.questions.length;
  let qs = ex.questions;
  if (n < qs.length) { const garde = new Set(melanger(r, qs).slice(0, n)); qs = qs.filter((q) => garde.has(q)); }
  if (ex.melange) qs = melanger(r, qs);
  return qs.map((q) => {
    const ordre = (q.choix ?? []).map((_, i) => i);
    return { q, ordre: ex.melangeChoix && q.type === 'qcm' ? melanger(r, ordre) : ordre };
  });
}
/** Sujet d'un participant : toujours le même pour un même examen et un même participant. */
export const sujetPour = (ex: Examen, pid: string): QuestionSujet[] => tirage(ex, pid).map(({ q, ordre }) => ({
  id: q.id, type: q.type, enonce: q.enonce, ...(q.choix ? { choix: ordre.map((i) => q.choix![i]) } : {}), points: q.points, secondes: q.secondes,
}));

export const dureeSujet = (ex: Examen): number => {
  if (ex.dureeS) return ex.dureeS;
  const t = ex.questions.map((q) => q.secondes).sort((a, b) => b - a);
  return (ex.nombre > 0 ? t.slice(0, ex.nombre) : t).reduce((a, b) => a + b, 0); // tirage : les plus longues, pour que personne ne manque de temps
};

export interface LigneNote { q: QuestionExamen; reponse: string; lisible: string; attendu: string; points: number | null; ok: boolean | null }
export interface NoteCopie { lignes: LigneNote[]; points: number; total: number; sur20: number; attente: number }
/** Correction sur l'appareil de l'examinateur. `manuelles` : points donnés aux réponses libres (prioritaires partout). */
export function noter(ex: Examen, pid: string, reponses: string[], manuelles: Record<string, number> = {}): NoteCopie {
  const lignes = tirage(ex, pid).map(({ q, ordre }, i): LigneNote => {
    const r = (reponses[i] ?? '').trim();
    const man = manuelles[q.id];
    const attendu = q.choix ? q.choix[q.bonne ?? 0] : q.type === 'calcul' ? String(q.reponse) : '';
    let ok: boolean | null; let lisible = r;
    if (q.choix) { const orig = r === '' ? -1 : ordre[Number(r)] ?? -1; ok = orig === q.bonne; lisible = q.choix[orig] ?? ''; }
    else if (q.type === 'calcul') { const v = parseReponse(r); ok = Number.isFinite(v) && Math.abs(v - (q.reponse ?? NaN)) <= (q.tolerance ?? 1); }
    else ok = r === '' ? false : null;
    if (man !== undefined) return { q, reponse: r, lisible, attendu, points: Math.min(q.points, Math.max(0, man)), ok: man >= q.points };
    return { q, reponse: r, lisible, attendu, ok, points: ok === null ? null : ok ? q.points : 0 };
  });
  const total = lignes.reduce((s, l) => s + l.q.points, 0);
  const points = lignes.reduce((s, l) => s + (l.points ?? 0), 0);
  return { lignes, points, total, sur20: total ? Math.round((2000 * points) / total) / 100 : 0, attente: lignes.filter((l) => l.points === null).length };
}

export interface StatsExamen { n: number; moyenne: number; min: number; max: number; admis: number; questions: { q: QuestionExamen; posee: number; reussite: number }[] }
export function statistiques(notes: NoteCopie[]): StatsExamen {
  const v = notes.map((n) => n.sur20);
  const m = new Map<string, { q: QuestionExamen; posee: number; pts: number }>();
  for (const n of notes) for (const l of n.lignes) if (l.points !== null) {
    const x = m.get(l.q.id) ?? { q: l.q, posee: 0, pts: 0 };
    x.posee++; x.pts += l.q.points ? l.points / l.q.points : 0; m.set(l.q.id, x);
  }
  return {
    n: v.length, moyenne: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, min: v.length ? Math.min(...v) : 0, max: v.length ? Math.max(...v) : 0, admis: v.filter((x) => x >= 10).length,
    questions: [...m.values()].map((x) => ({ q: x.q, posee: x.posee, reussite: x.pts / x.posee })).sort((a, b) => a.reussite - b.reussite),
  };
}

/** Ce qui empêche la validation d'un examen (liste vide = prêt). */
export function controler(ex: Examen, maintenant = Date.now()): string[] {
  const e: string[] = [];
  if (!ex.titre.trim()) e.push('Donnez un titre à l’examen.');
  if (!ex.questions.length) e.push('Ajoutez au moins une question.');
  ex.questions.forEach((q, i) => {
    const n = `Question ${i + 1} : `;
    if (!q.enonce.trim()) e.push(n + 'écrivez l’énoncé.');
    if (q.type === 'qcm') {
      const c = (q.choix ?? []).map((x) => x.trim());
      if (c.length < 2 || c.some((x) => !x)) e.push(n + 'remplissez tous les choix (deux au moins) ou retirez ceux qui sont vides.');
      else if (new Set(c.map((x) => x.toLowerCase())).size < c.length) e.push(n + 'deux choix sont identiques.');
      if (q.bonne === undefined || q.bonne >= c.length) e.push(n + 'cochez la bonne réponse.');
    }
    if (q.type === 'vraifaux' && q.bonne !== 0 && q.bonne !== 1) e.push(n + 'cochez la bonne réponse.');
    if (q.type === 'calcul' && !Number.isFinite(q.reponse)) e.push(n + 'indiquez la réponse attendue.');
    if (!(q.points > 0)) e.push(n + 'les points doivent être supérieurs à 0.');
    if (!(q.secondes >= 10)) e.push(n + 'prévoyez au moins 10 secondes.');
  });
  if (ex.nombre > ex.questions.length) e.push(`Vous tirez ${ex.nombre} questions, mais l’examen n’en contient que ${ex.questions.length}.`);
  if (ex.dureeS && ex.dureeS < 30) e.push('La durée totale est trop courte.');
  if (ex.du && ex.au && ex.du >= ex.au) e.push('La clôture doit venir après l’ouverture.');
  if (ex.au && new Date(ex.au).getTime() <= maintenant) e.push('La date de clôture est déjà passée.');
  return e;
}
export function periode(ex: Pick<Examen, 'du' | 'au'>, t = Date.now()): 'avant' | 'ouvert' | 'apres' {
  if (ex.du && t < new Date(ex.du).getTime()) return 'avant';
  if (ex.au && t >= new Date(ex.au).getTime()) return 'apres';
  return 'ouvert';
}
