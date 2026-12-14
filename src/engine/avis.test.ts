import { describe, it, expect } from 'vitest';
import { calculerAvis, type Chef, type TauxAvis } from './avis';

const T: TauxAvis = { ibp: 0.3, is: 0.3, minimum: 0.01, im: 0.2, ibppe: 0.14, tva: 0.16, iere: 0.25, pen: { c: 0.2, cr: 0.4, o: 0.5, or: 1 }, interet: 0.02, plafondInteret: 0.5, partTresor: 0.5 };
const base = { faits: '', droit: '', conclusion: '', recidive: false } as const;
const near = (a: number, b: number, tol = 0.05) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);

describe('Avis de redressement – reproduction du corrigé série D', () => {
  const chefs: Chef[] = [
    { ...base, id: '1', impot: 'IBP', exercice: '2020', libelle: 'CA éludé', nature: 'base', montant: 14_978_189_719.36, procedure: 'contradictoire' },
    { ...base, id: '2', impot: 'IM', exercice: '2020', libelle: 'CA éludé net d’IBP (70 %)', nature: 'base', montant: 10_484_732_803.55, procedure: 'office' },
    { ...base, id: '3', impot: 'TVA', exercice: '2020', libelle: 'CA éludé', nature: 'base', montant: 14_978_189_719.36, procedure: 'contradictoire' },
  ];
  const params = {
    'IBP|2020': { baseDeclaree: 400_255_000, impotPaye: 152_305_055.39, echeance: '2021-04-30' },
    'IM|2020': { echeance: '2021-01-15' },
    'TVA|2020': { echeance: '2021-01-15' },
  };
  const r = calculerAvis(chefs, params, '2022-08-25', T);
  it('principaux', () => {
    const g = Object.fromEntries(r.groupes.map((x) => [x.impot, x]));
    near(g.IBP.principal, 4_461_228_360.42);
    near(g.IM.principal, 2_096_946_560.71);
    near(g.TVA.principal, 2_396_510_355.1);
    expect(g.IBP.mois).toBe(16);
    expect(g.IM.mois).toBe(19);
    near(g.IBP.total, 6_781_067_107.84);
    near(g.IM.total, 3_942_259_534.14);
    near(g.TVA.total, 3_786_486_361.05);
  });
  it('récapitulatif', () => {
    near(r.recap.total.total, 14_509_813_003.03);
    near(r.recap.total.tresor, 11_732_249_139.63);
    near(r.recap.total.dgi, 2_777_563_863.4);
  });
  it('avis rectificatif : chef abandonné', () => {
    const c2 = chefs.map((c) => (c.impot === 'TVA' ? { ...c, issue: 'abandonne' as const } : c));
    const rr = calculerAvis(c2, params, '2022-08-25', T, true);
    expect(rr.groupes.find((g) => g.impot === 'TVA')!.principal).toBe(0);
  });
});
