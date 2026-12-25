import { describe, expect, it } from 'vitest';
import { banqueFixe, GABARITS } from './banque';
import { QUESTIONS_V8 } from './redigeesV8';
import { MATIERES, type Matiere } from './types';

const VIDES: Partial<Record<Matiere, number[]>> = {
  finances_publiques: [1, 2, 3, 4], prix_transfert: [1, 2, 3], reformes: [1, 2, 3], social: [1, 3, 4], ibp: [2, 4], recouvrement: [1, 2],
  prelevements: [1, 2], facture: [1, 2], reconstitution: [1, 2], im: [4], ibppe: [4], comptabilite: [4], contentieux: [1], assiette: [1],
};

describe('v8 – cases vides du tableau des questions', () => {
  it('au moins 4 questions dans chacune des 28 cases', () => {
    const cases = Object.entries(VIDES).flatMap(([m, ns]) => ns!.map((n) => [m, n] as const));
    expect(cases).toHaveLength(28);
    for (const [m, n] of cases) expect(QUESTIONS_V8.filter((q) => q.matiere === m && q.niveau === n).length, `${m}/${n}`).toBeGreaterThanOrEqual(4);
  });
  it('aucune case vide dans les 20 matières × 4 niveaux', () => {
    const b = banqueFixe();
    for (const m of Object.keys(MATIERES) as Matiere[]) for (const n of [1, 2, 3, 4] as const)
      expect(b.some((q) => q.matiere === m && q.niveau === n) || GABARITS.some((g) => g.matiere === m && g.niveaux.includes(n)), `${m}/${n}`).toBe(true);
  });
  it('chaque question cite un document avec sa page ou son article, et ses choix sont distincts', () => {
    for (const q of QUESTIONS_V8) {
      expect(q.fiche.source.loc || q.fiche.source.art, q.id).toBeTruthy();
      expect(new Set(q.choix).size, q.id).toBe(q.choix!.length);
      expect(q.bonne, q.id).toBeGreaterThanOrEqual(0);
    }
  });
  it('la bonne réponse n’est pas toujours à la même place', () => {
    const p = [0, 0, 0, 0];
    const q4 = QUESTIONS_V8.filter((q) => q.choix!.length === 4);
    q4.forEach((q) => p[q.bonne!]++);
    for (const x of p) expect(x / q4.length).toBeGreaterThan(0.12);
  });
});
