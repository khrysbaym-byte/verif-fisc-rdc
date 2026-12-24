import { describe, expect, it } from 'vitest';
import { GABARITS, genererCas } from './gabarits';
import { tirer } from './tirage';
import type { Niveau, Question } from './types';

const G = (id: string) => GABARITS.find((g) => g.id === id)!;
const lv = (q: Question | { formule?: Question['formule'] }, l: string) => q.formule!.lettres.find((x) => x.lettre === l)!.valeur;
const S = Array.from({ length: 120 }, (_, i) => (i + 1) * 104_729);

describe('Gabarits v7 : recalcul indépendant écrit à la main (±1)', () => {
  it('IS N2 : RF = RC + amendes + IS comptabilisé (art. 45, 50)', () => {
    for (const s of S) { const q = genererCas(G('is.reint2026'), 2, s); expect(Math.abs(q.reponse! - (lv(q, 'RC') + lv(q, 'Am') + lv(q, 'ISc')))).toBeLessThanOrEqual(1); }
  });
  it('IS N3 comptes d’associés : R = I − min(I, A × (BCC + 2 pts)) ou I sans convention / capital non libéré (art. 40)', () => {
    for (const s of S) {
      const q = genererCas(G('is.associes'), 3, s);
      const ok = /enregistrée\W+oui\W+capital entièrement libéré\W+oui/.test(q.enonce);
      const I = lv(q, 'I'), A = lv(q, 'A'), t = lv(q, 'BCC');
      const attendu = ok ? I - Math.min(I, A * (t + 0.02)) : I;
      expect(Math.abs(q.reponse! - attendu), q.enonce).toBeLessThanOrEqual(1);
    }
  });
  it('IRPP réel N2 : B = RC + 50 % Mx − min(Cot, 20 % Ra) (art. 89, 90)', () => {
    for (const s of S) { const q = genererCas(G('irpp.reel'), 2, s); expect(Math.abs(q.reponse! - (lv(q, 'RC') + lv(q, 'Mx') * 0.5 - Math.min(lv(q, 'Cot'), lv(q, 'Ra') * 0.2)))).toBeLessThanOrEqual(1); }
  });
  it('Plus-value N2 : PV = PC − PA × 1,25 (art. 84, 3° et 4°)', () => {
    for (const s of S) { const q = genererCas(G('irpp.pv84'), 2, s); expect(Math.abs(q.reponse! - Math.max(0, lv(q, 'PC') - lv(q, 'PA') * 1.25))).toBeLessThanOrEqual(1); }
  });
  it('Mère-fille : sans condition remplie, S = D × 20 % ; sinon S = R − min(R, IF) (art. 76)', () => {
    for (const s of S) for (const n of [2, 3] as Niveau[]) {
      const q = genererCas(G('rcm.merefille'), n, s);
      const R = lv(q, 'D') * 0.2, IF = lv(q, 'IF');
      const ok = lv(q, '25 %') <= Number(/Participation dans la filiale\W+([\d,]+)\W*%/.exec(q.enonce)![1].replace(',', '.')) / 100 && !/étranger|cédés/.test(q.enonce);
      expect(Math.abs(q.reponse! - (ok ? R - Math.min(R, IF) : R)), q.enonce).toBeLessThanOrEqual(1);
    }
  });
  it('Minier N3 : Réint = excédents des plafonds 257 (0,5 % CA), 258 (0,5 % CA − sûreté), 252 (50 %)', () => {
    for (const s of S) {
      const q = genererCas(G('min.controle'), 3, s);
      const ca = lv(q, 'CA');
      const attendu = Math.max(0, lv(q, 'Pg') - ca * 0.005) + Math.max(0, lv(q, 'Pr') - Math.max(0, ca * 0.005 - lv(q, 'S'))) + Math.max(0, lv(q, 'RD') - lv(q, 'RDt') * 0.5);
      expect(Math.abs(q.reponse! - attendu), q.enonce).toBeLessThanOrEqual(2);
    }
  });
  it('TVA N4 : R = T1 × (5 − n1)/5 + T2 × (20 − n2)/20 (art. 50 loi TVA)', () => {
    for (const s of S) {
      const q = genererCas(G('tva.regul'), 4, s);
      const att = lv(q, 'T1') * Math.max(0, 5 - lv(q, 'n1')) / 5 + lv(q, 'T2') * Math.max(0, 20 - lv(q, 'n2')) / 20;
      expect(Math.abs(q.reponse! - att)).toBeLessThanOrEqual(1);
    }
  });
  it('Dossiers Expert : le total et les étapes se tiennent (pénalité, minier, IS)', () => {
    for (const s of S) {
      const p = genererCas(G('penalite'), 4, s);
      expect(Math.abs(p.etapes![3].reponse - (p.etapes![0].reponse + p.etapes![1].reponse + p.etapes![2].reponse))).toBeLessThanOrEqual(1);
      const m = genererCas(G('min.controle'), 4, s);
      expect(Math.abs(m.etapes![2].reponse - m.etapes![1].reponse * 0.3)).toBeLessThanOrEqual(1);
      expect(m.etapes![4].reponse % 1000).toBe(0);
      const i = genererCas(G('is.reint2026'), 4, s);
      const decl = Number(/IS déclaré\W+([\d\s\u00a0\u202f]+)\./.exec(i.enonce)![1].replace(/[\s\u00a0\u202f]/g, ''));
      expect(Math.abs(i.etapes![2].reponse - (i.etapes![1].reponse - decl))).toBeLessThanOrEqual(1);
    }
  });
});

describe('Difficulté croissante par niveau', () => {
  it('plus d’étapes au niveau Expert, données parasites dès le niveau Confirmé', () => {
    for (const id of ['is.reint2026', 'irpp.reel', 'irpp.pv84', 'min.controle', 'penalite', 'min.provision', 'is.pertes']) {
      const g = G(id);
      const nv = [...g.niveaux].sort();
      const haut = genererCas(g, nv[nv.length - 1], 11), bas = genererCas(g, nv[0], 11);
      expect((haut.etapes?.length ?? 1), id).toBeGreaterThan(bas.etapes?.length ?? 1);
    }
    for (const id of ['is.reint2026', 'min.controle', 'rcm.merefille', 'penalite']) expect(genererCas(G(id), 3, 5).enonce, id).toMatch(/sans incidence/);
  });
  it('pièges légaux présents sur un échantillon Expert (minimum 1 %, résidence principale, perte 2022)', () => {
    const corr = (q: Question) => (q.etapes ?? []).flatMap((e) => e.correction).join(' ');
    expect(S.some((s) => /minimum de 1 %/.test(corr(genererCas(G('is.reint2026'), 4, s))))).toBe(true);
    expect(S.some((s) => /résidence principale/.test(corr(genererCas(G('irpp.pv84'), 4, s))))).toBe(true);
    expect(S.some((s) => /Perte 2022 : non imputable/.test(corr(genererCas(G('is.reint2026'), 4, s))))).toBe(true);
  });
  it('chaque famille v7 couvre les niveaux annoncés et toutes les matières visées', () => {
    expect(G('irpp.pv84').niveaux).toEqual([1, 2, 3, 4]);
    expect(GABARITS.length).toBeGreaterThanOrEqual(22);
    expect(new Set(GABARITS.flatMap((g) => g.niveaux))).toEqual(new Set([1, 2, 3, 4]));
  });
});

describe('Tirage', () => {
  it('« Cas générés » et niveaux Confirmé/Expert : environ la moitié de cas générés ; reproductible', () => {
    const qs = tirer({ niveaux: [3, 4] }, 400, 2026);
    const part = qs.filter((q) => q.origine === 'gabarit').length / qs.length;
    expect(part).toBeGreaterThan(0.4);
    expect(tirer({ niveaux: [3, 4] }, 20, 7).map((q) => q.id)).toEqual(tirer({ niveaux: [3, 4] }, 20, 7).map((q) => q.id));
  });
});
