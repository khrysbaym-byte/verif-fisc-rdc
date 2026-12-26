import { describe, expect, it } from 'vitest';
import { BAREME_2027, ETAT_2027, est2027, MESURES } from './knowledge/projet2027';
import { BAREME_ANNUEL, baremeAu, TAUX } from './knowledge/rates';
import { TEXTES } from './knowledge/textes';
import { calculIPR, impotProgressif } from './engine/ipr';
import { irppAnnuel } from './engine/irpp';
import { MODULE_IRPP_SAL as m } from './engine/irpp';
import { chercher, entreesDeBase, indexer } from './knowledge/recherche';
import { PARAM_DEFAUT, taux } from './state/store';

const T = { plafond: 0.3, famille: 0.02, max: 9 };
describe('Projet de loi de finances 2027', () => {
  it('barème : cumul exact à la limite de chaque tranche (calculé à la main)', () => {
    const v: [number, number][] = [[0, 0], [6_900_000, 207_000], [6_901_000, 207_150], [30_109_000, 3_688_350], [60_218_000, 11_215_600], [90_327_000, 20_248_300], [100_000_000, 24_117_500]];
    for (const [r, i] of v) expect(impotProgressif(r, BAREME_2027)).toBeCloseTo(i, 2);
  });
  it('plafond de 30 % à partir de 158 825 000 FC ; mensuel = annuel ÷ 12', () => {
    expect(irppAnnuel(158_825_000, 0, T, BAREME_2027)).toMatchObject({ plafonne: false, impot: 47_647_500 });
    expect(irppAnnuel(200_000_000, 0, T, BAREME_2027)).toMatchObject({ plafonne: true, impot: 60_000_000 });
    expect(calculIPR(1_000_000, 'mensuel', 0.3, BAREME_2027).impot).toBeCloseTo(calculIPR(12_000_000, 'annuel', 0.3, BAREME_2027).impot / 12, 1);
  });
  it('réduction familiale : 2 % par personne, sans l’impôt au-delà de la 3e tranche', () => {
    expect(irppAnnuel(90_327_000, 5, T, BAREME_2027).reduction).toBeCloseTo(1_121_560, 2);
    expect(irppAnnuel(12_000_000, 0, T).impot).toBeCloseTo(58_320 + 10_056_000 * 0.15, 2); // règles 2026 inchangées
  });
  it('tant que c’est un projet, une période 2027 est calculée comme 2026, module des salaires compris', () => {
    expect(ETAT_2027).toBe('projet');
    for (const p of ['2025', '2026-12', '2027', '2027-03']) expect(baremeAu(p)).toBe(BAREME_ANNUEL);
    expect([est2027('2026-12'), est2027('2027'), est2027('2027-01-31'), est2027('')]).toEqual([false, true, true, false]);
    const v = { salaries: [{ ref: 'A', brut: 5_000_000, personnes: 2, retenu: 0 }] } as never;
    const c = (periode: string) => m.calculer(v, { periode, taux: (id) => taux(PARAM_DEFAUT, id), piecesFournies: new Set(), dateControle: `${+periode.slice(0, 4) + 1}-01-15` }).etapes.filter((e) => typeof e.resultat === 'number').map((e) => e.resultat);
    expect(c('2027-03')).toEqual(c('2026-03')); expect(c('2027-03').some((x) => typeof x === 'number' && x > 0)).toBe(true);
  });
  it('aucune mesure du projet parmi les taux et textes en vigueur ; chaque mesure est sourcée', () => {
    expect(JSON.stringify([TAUX, TEXTES])).not.toMatch(/PLF2027|Projet LF 2027/);
    expect(new Set(MESURES.map((m) => m.id)).size).toBe(MESURES.length);
    for (const m of MESURES) { expect(m.art && m.page && m.vise && m.avant && m.projet).toBeTruthy(); }
  });
  it('recherche : le droit en vigueur passe avant le projet, qui reste trouvable et étiqueté', () => {
    const i = indexer(entreesDeBase());
    for (const q of ['barème IRPP', 'quel est le taux de l’impôt sur les sociétés ?', 'amende facture normalisée', 'majoration paiement tardif']) expect([q, chercher(q, i)[0].e.genre]).not.toEqual([q, 'projet']);
    const r = chercher('loi de finances 2027 services numériques', i); expect(r[0].e.genre).toBe('projet'); expect(r[0].e.texte).toMatch(/pas encore en vigueur/);
  });
});
