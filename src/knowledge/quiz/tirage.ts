// Tirage aléatoire : questions de la banque fixe et cas générés par les gabarits, filtrés par
// matière, régime, niveau et type ; sans répétition jusqu'à épuisement du filtre.
import { alea, graineDe, melanger, entier } from './alea';
import { banqueFixe, GABARITS } from './banque';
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

export function filtrerFixe(f: Filtre): Question[] {
  return banqueFixe().filter((q) => garde(f.matieres, q.matiere) && garde(f.regimes, q.regime) && garde(f.niveaux, q.niveau) && garde(f.types, q.type) && (!f.dossiers || !!q.etapes?.length));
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
  return { fixes: filtrerFixe(f).length, gabarits: gabaritsPour(f).length };
}

/**
 * Tire `nombre` questions. `graine` fixe = même série (défi du jour, duel).
 * `dejaVues` : identifiants à éviter tant que d'autres questions restent disponibles.
 * Environ une question sur trois est un cas généré quand le filtre le permet.
 */
export function tirer(f: Filtre, nombre: number, graine: number = Date.now() >>> 0, dejaVues: Set<string> = new Set()): Question[] {
  const r = alea(graine);
  const fixes = filtrerFixe(f);
  const gabs = gabaritsPour(f);
  const neuves = fixes.filter((q) => !dejaVues.has(q.id));
  let pile = melanger(r, neuves.length ? neuves : fixes);
  const out: Question[] = [];
  // Part des cas générés : 1/3 par défaut ; 1/2 pour les cas de calcul seuls (« Cas générés ») ou les niveaux Confirmé et Expert.
  const calculSeul = f.types?.length === 1 && f.types[0] === 'calcul';
  const niveauxHauts = !!f.niveaux?.length && f.niveaux.every((n) => n >= 3);
  const part = f.dossiers ? 1 : calculSeul || niveauxHauts ? 0.5 : 0.34;
  for (let i = 0; i < nombre; i++) {
    const veutGenere = gabs.length > 0 && (pile.length === 0 || r() < part);
    if (veutGenere) {
      const { g, niveau } = gabs[entier(r, 0, gabs.length - 1)];
      out.push(genererCas(g, niveau, (r() * 2 ** 32) >>> 0));
    } else if (pile.length) {
      out.push(pile.shift()!);
    } else if (fixes.length) {
      pile = melanger(r, fixes);
      out.push(pile.shift()!);
    }
  }
  return out;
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
