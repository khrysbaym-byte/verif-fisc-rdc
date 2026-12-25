// Tirage aléatoire : questions de la banque fixe et cas générés par les gabarits, filtrés par
// matière, régime, niveau et type ; sans répétition jusqu'à épuisement du filtre.
import { alea, choisir, graineDe, melanger, type Alea } from './alea';
import { banqueCommune, banqueFixe, GABARITS } from './banque';
import { genererCas } from './gabarits';
import { parseNum } from '../../engine/num';
import type { Matiere, Niveau, Question, Regime, TypeQ } from './types';

export interface Filtre {
  matieres?: Matiere[];
  regimes?: Regime[];
  niveaux?: Niveau[];
  types?: TypeQ[];
  /** Inclure les cas de calcul générés aléatoirement (par défaut : oui). */
  generes?: boolean;
  /** Seulement les dossiers à plusieurs questions. */
  dossiers?: boolean;
}

const garde = <T>(liste: T[] | undefined, x: T) => !liste || !liste.length || liste.includes(x);

export function filtrerFixe(f: Filtre, banque = banqueFixe()): Question[] {
  return banque.filter((q) => garde(f.matieres, q.matiere) && garde(f.regimes, q.regime) && garde(f.niveaux, q.niveau) && garde(f.types, q.type) && (!f.dossiers || !!q.etapes?.length));
}

/** Couples (gabarit, niveau) compatibles avec le filtre. */
export function gabaritsPour(f: Filtre) {
  if (f.generes === false) return [];
  if (f.types?.length && !f.types.includes('calcul')) return [];
  const out: { g: (typeof GABARITS)[number]; niveau: Niveau }[] = [];
  for (const g of GABARITS) {
    if (!garde(f.matieres, g.matiere) || !garde(f.regimes, g.regime)) continue;
    for (const n of g.niveaux) if (garde(f.niveaux, n)) out.push({ g, niveau: n });
  }
  return out;
}

export function compter(f: Filtre) {
  const g = gabaritsPour(f);
  return { fixes: filtrerFixe(f).length, gabarits: g.length, modeles: new Set(g.map((x) => x.g.id)).size };
}

/** Marque d'un modèle de calcul dans la liste des questions vues. */
export const marqueModele = (gabarit: string) => 'm:' + gabarit;
const modeleDe = (id: string) => /^g:(.+):[1-4]:\d+$/.exec(id)?.[1];

/** Rang d'ancienneté : la liste des vues va de la plus récente à la plus ancienne ; jamais vue = passe en premier. */
function anciennete(vues: Iterable<string>) {
  const rang = new Map<string, number>();
  let i = 0;
  for (const id of vues) { if (!rang.has(id)) rang.set(id, i); i++; }
  return (id: string) => rang.get(id) ?? Infinity;
}

/**
 * Distribue les modèles de calcul à tour de rôle : tous les modèles passent avant qu'un modèle revienne,
 * les moins récemment vus d'abord. `posees` : identifiants déjà posés dans la série.
 */
export function rotationModeles<C extends { g: { id: string }; niveau: Niveau }>(r: Alea, candidats: C[], vues: Iterable<string>, posees: Iterable<string>) {
  const age = anciennete(vues);
  const usages = new Map<string, number>();
  const compte = (k: string) => usages.get(k) ?? 0;
  const noter = (g: string, n: Niveau) => { for (const k of [g, `${g}:${n}`]) usages.set(k, compte(k) + 1); };
  for (const id of posees) { const g = modeleDe(id); if (g) noter(g, Number(id.split(':').at(-2)) as Niveau); }
  return {
    /** Chaque modèle a-t-il déjà servi dans la série ? */
    complet: () => candidats.every((c) => compte(c.g.id) > 0),
    suivant(): C {
      const min = Math.min(...candidats.map((c) => compte(c.g.id)));
      let l = candidats.filter((c) => compte(c.g.id) === min);
      const vieux = Math.max(...l.map((c) => age(marqueModele(c.g.id))));
      const modele = choisir(r, [...new Set(l.filter((c) => age(marqueModele(c.g.id)) === vieux).map((c) => c.g.id))]);
      l = l.filter((c) => c.g.id === modele);
      const minN = Math.min(...l.map((c) => compte(`${modele}:${c.niveau}`)));
      const c = choisir(r, l.filter((x) => compte(`${modele}:${x.niveau}`) === minN));
      noter(modele, c.niveau);
      return c;
    },
  };
}

/**
 * Tire au plus `nombre` questions, sans jamais répéter une question de la banque dans la série :
 * la liste est plus courte si le choix n'en contient pas assez. D'abord les questions jamais vues, puis les plus anciennes.
 * `graine` fixe = même série. `dejaVues` : identifiants, du plus récent au plus ancien.
 * `posees` : questions déjà posées dans la même série. `commune` : même tirage sur tous les appareils (défi, duel).
 * `continu` : la série s'arrête quand tout le choix est passé (sauf calculs seuls : données nouvelles à volonté).
 * Environ une question sur trois est un cas généré quand le filtre le permet.
 */
export function tirer(f: Filtre, nombre: number, graine: number = Date.now() >>> 0, dejaVues: Iterable<string> = [], opt: { posees?: string[]; commune?: boolean; continu?: boolean } = {}): Question[] {
  const r = alea(graine);
  const posees = opt.posees ?? [];
  const vues = opt.commune ? [] : [...dejaVues];
  const interdites = new Set(posees);
  const age = anciennete(vues);
  const fixes = filtrerFixe(f, opt.commune ? banqueCommune() : undefined);
  const pile = melanger(r, fixes.filter((q) => !interdites.has(q.id))).map((q) => ({ q, a: age(q.id) })).sort((x, y) => (x.a === y.a ? 0 : y.a > x.a ? 1 : -1)).map((x) => x.q);
  const gabs = gabaritsPour(f);
  const modeles = rotationModeles(r, gabs, vues, posees);
  const calculSeul = f.types?.length === 1 && f.types[0] === 'calcul';
  const sansFin = !opt.continu || calculSeul || !fixes.length;
  // Part des cas générés : 1/3 par défaut ; 1/2 pour les cas de calcul seuls (« Cas générés ») ou les niveaux Confirmé et Expert.
  const niveauxHauts = !!f.niveaux?.length && f.niveaux.every((n) => n >= 3);
  const part = f.dossiers ? 1 : calculSeul || niveauxHauts ? 0.5 : 0.34;
  const out: Question[] = [];
  while (out.length < nombre) {
    const peutGenerer = gabs.length > 0 && (sansFin || !modeles.complet());
    if (peutGenerer && (!pile.length || r() < part)) {
      const { g, niveau } = modeles.suivant();
      out.push(genererCas(g, niveau, (r() * 2 ** 32) >>> 0));
    } else if (pile.length) out.push(pile.shift()!);
    else break;
  }
  return out;
}

/** Question du jour : la même pour tous ; toute la banque passe avant qu'une question revienne. */
export function questionDuJour(date = new Date()): Question {
  const b = melanger(alea(graineDe('question du jour')), banqueCommune());
  return b[Math.floor(date.getTime() / 86_400_000) % b.length];
}

/** Graine du défi du jour : identique pour tous les utilisateurs le même jour. */
export const graineDuJour = (date = new Date()) => graineDe('defi:' + date.toISOString().slice(0, 10));
/** Graine d'un duel à partir d'un code partagé. */
export const graineDuel = (code: string) => graineDe('duel:' + code.trim().toUpperCase());

/** Contrôle d'une réponse. */
export function corriger(q: Question, reponse: string | number, etape?: number): boolean {
  if (q.type === 'qcm' || q.type === 'vraifaux' || q.type === 'cas') return Number(reponse) === q.bonne;
  const attendu = etape !== undefined && q.etapes ? q.etapes[etape].reponse : q.reponse;
  const tol = (etape !== undefined && q.etapes ? q.etapes[etape].tolerance : q.tolerance) ?? 1;
  const v = typeof reponse === 'number' ? reponse : parseReponse(reponse);
  return attendu !== undefined && Number.isFinite(v) && Math.abs(v - attendu) <= tol;
}

export function parseReponse(s: string): number {
  if (!s || !s.trim()) return NaN;
  const t = s.trim();
  // « 1.350.000 » : points comme séparateurs de milliers
  if (/^-?\d{1,3}(\.\d{3})+$/.test(t.replace(/\s/g, ''))) return Number(t.replace(/[\s.]/g, ''));
  return parseNum(t);
}
