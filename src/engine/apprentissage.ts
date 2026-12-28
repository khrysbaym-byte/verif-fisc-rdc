import { modifTaux } from '../knowledge/config';
import { TAUX } from '../knowledge/rates';
import { banqueFixe } from '../knowledge/quiz/banque';
import { FOND, LIENS, LIENS_COMMUNS, matieresDuModule } from '../knowledge/quiz/liens';
import type { Matiere, Question } from '../knowledge/quiz/types';
import type { Gravite, Resultat } from './controle';

// Apprentissage lié au travail : choix des questions après un contrôle, et sujets à revoir. Règles pures.

export interface Memoire { vues: string[]; ratees: string[] }
export interface Choix { questions: Question[]; /** Combien portent sur ce que le contrôle a relevé. */ surLePoint: number; /** Point relevé qui a donné la première question. */ point?: string }

/** Contrôle terminé : rien à compléter et un verdict rendu. */
export const complet = (r: Resultat) => !r.manquantes.length && r.verdict.code !== 'incomplet';

const RANG: Record<Gravite, number> = { majeur: 0, mineur: 1, information: 2 };

/** Une question vaut pour la période contrôlée si son régime et, pour un taux, ses dates la couvrent. */
export function valable(q: Question, periode: string, ancien: boolean, modifies: Record<string, number> = {}): boolean {
  if (q.regime !== 'permanent' && (q.regime === 'avant2026') !== ancien) return false;
  if (!q.id.startsWith('taux:')) return true;
  const id = q.id.slice(5), t = TAUX.find((x) => x.id === id);
  if (!t || modifies[id] !== undefined || modifTaux(id)) return false; // valeur changée par l'utilisateur ou l'administration : la réponse ne vaudrait plus
  const debut = periode.length === 7 ? periode + '-01' : periode.slice(0, 4) + '-01-01', fin = periode.length === 7 ? periode + '-31' : periode.slice(0, 4) + '-12-31';
  return (!t.du || t.du <= fin) && (!t.au || t.au >= debut);
}

export function questionsDuControle(o: { module: string; periode: string; ancien: boolean; resultat: Pick<Resultat, 'manquements'>; memoire: Memoire; modifies?: Record<string, number>; sauf?: string[]; nombre?: number }): Choix {
  const banque = new Map(banqueFixe().map((q) => [q.id, q])), sauf = new Set(o.sauf);
  const bonnes = (ids: string[]) => ids.flatMap((i) => { const q = banque.get(i); return q && !q.etapes?.length && !sauf.has(i) && valable(q, o.periode, o.ancien, o.modifies) ? [q] : []; });
  const point = new Map<string, string>();
  const tries = [...o.resultat.manquements].sort((a, b) => RANG[a.gravite] - RANG[b.gravite]);
  for (const table of [LIENS, LIENS_COMMUNS]) for (const [re, ids] of table) for (const x of tries) if (re.test(`${o.module}:${x.id}`)) for (const i of ids) if (!point.has(i)) point.set(i, x.libelle);
  const matieres = matieresDuModule(o.module);
  const fond = [...(FOND[o.module] ?? []), ...(FOND[o.module] ? [] : [...banque.values()].filter((q) => matieres.includes(q.matiere) && !q.id.startsWith('texte:')).sort((a, b) => a.niveau - b.niveau).map((q) => q.id))];
  // Peu de questions pour ce contrôle : on complète avec les articles de sa matière principale.
  const reserve = [...banque.values()].filter((q) => q.matiere === matieres[0] && !FOND[o.module]?.includes(q.id) && !/^(PNR|RCMNR|EXPAT)$/.test(o.module)).sort((a, b) => Number(a.id.startsWith('texte:')) - Number(b.id.startsWith('texte:')) || a.niveau - b.niveau).map((q) => q.id);
  const { vues, ratees } = o.memoire;
  const manquee = (q: Question) => ratees.includes(q.id), neuve = (q: Question) => !vues.includes(q.id);
  const age = (q: Question) => -vues.indexOf(q.id); // la plus anciennement vue d'abord
  const lies = bonnes([...point.keys()]), autres = bonnes([...fond, ...reserve]);
  const file = [
    ...lies.filter(manquee), ...lies.filter((q) => !manquee(q) && neuve(q)), ...autres.filter(manquee), ...autres.filter((q) => !manquee(q) && neuve(q)),
    ...lies.filter((q) => !manquee(q) && !neuve(q)).sort((a, b) => age(a) - age(b)), ...autres.filter((q) => !manquee(q) && !neuve(q)).sort((a, b) => age(a) - age(b)),
  ];
  const questions = [...new Set(file)].slice(0, o.nombre ?? 3);
  const sur = questions.filter((q) => point.has(q.id));
  return { questions, surLePoint: sur.length, point: sur.length ? point.get(sur[0].id) : undefined };
}

// ---------------------------------------------------------------- points à revoir
export interface Sujet { matiere: Matiere; ok: number; total: number; dossiers: number; /** Matière utile à tout contrôle (procédure, pénalités…). */ commun: boolean }
const COMMUNES: Matiere[] = ['procedure', 'assiette', 'recouvrement', 'contentieux'];
/** Mêmes seuils que « Points faibles » des performances : au moins 3 réponses et moins de 60 % de réussite. */
const faible = (s: Sujet) => s.total >= 3 && s.ok / s.total < 0.6;

/** Trois sujets au plus : les faiblesses constatées, celles des dossiers d'abord, puis les impôts des dossiers peu ou pas travaillés. */
export function sujetsARevoir(stat: (m: Matiere) => { ok: number; total: number }, matieres: Matiere[], modulesParDossier: string[][]): Sujet[] {
  const par = modulesParDossier.map((l) => new Set(l.flatMap(matieresDuModule)));
  const principales = new Set(modulesParDossier.flat().map((x) => matieresDuModule(x)[0]));
  const s = matieres.map((matiere): Sujet => ({ matiere, ...stat(matiere), dossiers: par.filter((x) => x.has(matiere)).length, commun: COMMUNES.includes(matiere) }));
  const taux = (x: Sujet) => x.ok / x.total;
  const utile = (x: Sujet) => (x.dossiers || x.commun ? 0 : 1);
  const f = s.filter(faible).sort((a, b) => utile(a) - utile(b) || taux(a) - taux(b));
  const n = s.filter((x) => !faible(x) && x.total < 3 && principales.has(x.matiere)).sort((a, b) => b.dossiers - a.dossiers || a.total - b.total);
  return [...f, ...n].slice(0, 3);
}
