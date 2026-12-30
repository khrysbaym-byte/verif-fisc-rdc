// Résultats attendus calculés à la main depuis les articles (Code des impôts 2023, décret n° 18/041, L.F. 2024), pas depuis un cours ni depuis l'application.
import { describe, expect, it } from 'vitest';
import { MODULE_IPR } from './engine/irpp';
import { MODULE_IBP } from './engine/is';
import { MODULE_IBPPE, MODULE_IM } from './engine/prelevements';
import { MODULE_TVA } from './engine/prelevements';
import { arrondi88 } from './engine/ipr';
import { TAUX } from './knowledge/rates';
import type { Contexte, Module, Valeurs } from './engine/controle';

const tx = (id: string) => TAUX.find((t) => t.id === id)!.valeur;
const go = (m: Module, periode: string, v: Valeurs, dateControle = '2026-12-01') => m.calculer(v, { periode, dateControle, piecesFournies: new Set(m.pieces.map((p) => p.id)), taux: tx } as Contexte);
const majeurs = (r: ReturnType<typeof go>) => r.manquements.filter((m) => m.gravite === 'majeur' && !m.id.startsWith('piece')).map((m) => m.id);

describe('IPR, art. 84 à 91', () => {
  const du = (p: string, l: Record<string, string | number | boolean>) => go(MODULE_IPR, p, { salaries: [{ ref: 'A', ...l }], deposee: true, dateDepot: '', declare: 0 }).synthese[0].montant;
  // Base = brut − 5 %. Barème mensuel : 3 % jusqu'à 162 000, 15 % jusqu'à 1 800 000, 30 % jusqu'à 3 600 000, 40 % au-delà.
  it.each([
    ['normal : 1 000 000, 5 personnes', '2024-03', 1_000_000, 5, 110_754], // (4 860 + 15 % × 788 000 = 123 060) × 90 %
    ['sans charge', '2024-03', 1_000_000, 0, 123_060],
    ['9 personnes', '2024-03', 1_000_000, 9, 100_909.2], // × 82 %
    ['10 personnes : 9 comptent', '2024-03', 1_000_000, 10, 100_909.2],
    ['fin de la 1re tranche, 2022 : 4 860', '2022-05', 170_526.32, 0, 4_860],
    ['minimum 2022 : 2 000', '2022-05', 50_000, 0, 2_000],
    ['minimum 2023 : 2 000', '2023-12', 50_000, 0, 2_000],
    ['minimum 2024 : 2 500', '2024-01', 50_000, 0, 2_500],
    ['minimum après réduction, 2025', '2025-12', 90_000, 9, 2_500],
    ['au-delà de 30 % : plafond', '2025-06', 20_000_000, 0, 5_700_000], // 19 000 000 × 30 %
    ['plafond puis réduction', '2025-06', 20_000_000, 2, 5_472_000],
  ])('%s', (_, p, brut, personnes, attendu) => { expect(du(p, { brut, retenu: 0, personnes })).toBeCloseTo(attendu, 1); });
  it('arrondi à la dizaine : 5 et moins vers le bas, plus de 5 vers le haut (art. 88)', () => { expect([arrondi88(1005), arrondi88(1005.5), arrondi88(1006), arrondi88(1000)]).toEqual([1000, 1010, 1010, 1000]); });
  it('employeur en règle : rien à réclamer', () => {
    const r = go(MODULE_IPR, '2024-03', { salaries: [{ ref: 'A', brut: 1_000_000, personnes: 5, retenu: 110_754 }], deposee: true, dateDepot: '2024-04-12', declare: 110_754, paye: 110_754, datePaiement: '2024-04-12' });
    expect(r.chefs).toEqual([]); expect(majeurs(r)).toEqual([]);
  });
  it('personnes à charge non saisies et impôt inférieur : à compléter, aucun redressement', () => {
    const r = go(MODULE_IPR, '2024-03', { salaries: [{ ref: 'A', brut: 1_000_000, retenu: 110_754 }], deposee: true, dateDepot: '2024-04-12', declare: 110_754, paye: 110_754, datePaiement: '2024-04-12' });
    expect(r.chefs).toEqual([]); expect(r.verdict.code).toBe('incomplet');
  });
  it('avant 2020 : texte non lu, aucun calcul', () => { const r = go(MODULE_IPR, '2018-03', { salaries: [{ ref: 'A', brut: 1_000_000, personnes: 0 }], deposee: true }); expect(r.chefs).toEqual([]); expect(r.verdict.code).toBe('incomplet'); });
});

describe('IBP, O.-L. n° 69/009 et n° 13/006', () => {
  const base = { deposee: true, dateDepot: '2025-01-20' };
  const du = (v: Valeurs, p = '2024') => go(MODULE_IBP, p, { ...base, ...v }).synthese.find((x) => /dû/.test(x.libelle))!.montant;
  const ca = (n: number, x: Valeurs) => ({ caComptable: n, caDeclare: n, resultatComptable: 10_000_000, impotDeclare: 0, ...x });
  it('petite entreprise : 1 % vente, 2 % services (art. 6)', () => {
    expect(du(ca(50_000_000, { regimeIBP: 'pe-vente' }))).toBe(500_000);
    expect(du(ca(50_000_000, { regimeIBP: 'pe-service' }))).toBe(1_000_000);
    expect(du(ca(10_000_010, { regimeIBP: 'pe-vente' }))).toBe(100_000.1);
    expect(du(ca(79_999_990, { regimeIBP: 'pe-vente' }))).toBe(799_999.9);
    expect(du(ca(25_000_000, { regimeIBP: 'pe-vente' }))).toBe(250_000);
  });
  it('micro-entreprise : 30 000 FC (art. 11)', () => { expect(du(ca(10_000_000, { regimeIBP: 'micro' }))).toBe(30_000); expect(du(ca(2_000_000, { regimeIBP: 'micro' }))).toBe(30_000); });
  it('petite entreprise à 10 millions exactement : c’est une micro-entreprise, pas de redressement', () => { const r = go(MODULE_IBP, '2024', { ...base, ...ca(10_000_000, { regimeIBP: 'pe-vente' }) }); expect(r.chefs).toEqual([]); expect(r.verdict.code).toBe('incomplet'); });
  it('droit commun : 30 % ou 1 % du CA (art. 83 et 92)', () => {
    expect(du(ca(80_000_000, { regimeIBP: 'dc' }))).toBe(3_000_000);
    expect(du(ca(600_000_000, { regimeIBP: 'dc' }))).toBe(6_000_000);
    expect(du(ca(600_000_000, { regimeIBP: 'dc', moisActivite: 3 }))).toBe(3_000_000); // minimum 1 500 000 < 30 %
    expect(du(ca(1_200_000_000, { regimeIBP: 'dc', moisActivite: 3 }))).toBe(3_000_000); // 12 000 000 × 3/12 = 3 000 000
    expect(du(ca(2_400_000_000, { regimeIBP: 'dc', moisActivite: 3 }))).toBe(6_000_000);
  });
  it('perte : le minimum payé l’année de perte s’impute aussi, dans la limite de 60 % (art. 42)', () => {
    const p = (l: Record<string, string | number | boolean>[]) => du(ca(100_000_000, { regimeIBP: 'dc', pertes: l }));
    expect(p([{ exercice: 2023, montant: 3_000_000 }])).toBe(2_100_000);
    expect(p([{ exercice: 2023, montant: 3_000_000, minimum: 1_000_000 }])).toBe(1_800_000);
    expect(p([{ exercice: 2023, montant: 50_000_000 }])).toBe(1_200_000); // 40 % de 10 000 000 × 30 %
    expect(p([{ exercice: 2023, montant: 3_000_000, nonDeclaree: true }])).toBe(3_000_000);
  });
  it('régime non choisi : à compléter, aucun redressement', () => { const r = go(MODULE_IBP, '2024', { ...base, ...ca(50_000_000, {}) }); expect(r.chefs).toEqual([]); expect(r.verdict.code).toBe('incomplet'); });
  it('contribuables en règle : rien à réclamer', () => {
    const pe = go(MODULE_IBP, '2024', { ...base, ...ca(50_000_000, { regimeIBP: 'pe-vente', impotDeclare: 500_000, soldePaye: 500_000, datePaiement: '2025-04-28' }) });
    expect(pe.chefs).toEqual([]); expect(majeurs(pe)).toEqual([]);
    const mi = go(MODULE_IBP, '2024', { ...ca(5_000_000, { regimeIBP: 'micro', impotDeclare: 30_000, soldePaye: 30_000, datePaiement: '2025-04-28' }), deposee: true, dateDepot: '2025-04-28' });
    expect(mi.chefs).toEqual([]); expect(majeurs(mi)).toEqual([]);
    const dc = go(MODULE_IBP, '2024', { ...ca(100_000_000, { regimeIBP: 'dc', beneficeDeclare: 10_000_000, impotDeclare: 3_000_000, soldePaye: 3_000_000, datePaiement: '2025-04-28' }), deposee: true, dateDepot: '2025-04-28' });
    expect(dc.chefs).toEqual([]); expect(majeurs(dc)).toEqual([]);
  });
});

describe('IM, IBPPE et TVA avant 2026', () => {
  const im = (l: Record<string, string | number | boolean>) => go(MODULE_IM, '2024-05', { lignes: [{ ref: 'A', ...l }], deposee: true }).synthese.find((x) => / d[uû]/.test(x.libelle))!.montant;
  it('IM : 20 %, redevances nettes de 30 %, impôt pris en charge ajouté (art. 13, 21 et 26)', () => {
    expect(im({ montant: 1_000_000 })).toBe(200_000);
    expect(im({ montant: 1_000_000, redevance: true })).toBe(140_000);
    expect(im({ montant: 1_000_000, net: true })).toBe(250_000);
    expect(im({ montant: 860_000, net: true, redevance: true })).toBe(140_000); // brut 1 000 000
    expect(im({ montant: 1_000_000, exonere: true })).toBe(0);
  });
  it('IBPPE : 14 % (art. 83)', () => { expect(go(MODULE_IBPPE, '2024-05', { lignes: [{ ref: 'A', montant: 1_000_000 }], deposee: true }).synthese.find((x) => / d[uû]/.test(x.libelle))!.montant).toBe(140_000); });
  it('TVA : 8 % et 0 % admis en 2024 (art. 35), 5 % et 1 % signalés', () => {
    const t = (v: Valeurs, p = '2024-05') => go(MODULE_TVA, p, { deposee: true, ...v }).manquements.filter((m) => m.id.startsWith('tva.taux')).length;
    expect(t({ ca8: 1_000_000 })).toBe(0); expect(t({ ca0: 1_000_000 })).toBe(0); expect(t({ ca5: 1_000_000 })).toBe(1); expect(t({ ca1: 1_000_000 })).toBe(1);
    expect(t({ ca8: 1_000_000 }, '2026-03')).toBe(1); expect(t({ ca8: 1_000_000 }, '2026-09')).toBe(0);
  });
});

it('« confirmé » exige une loi, un décret ou un arrêté parmi les sources', () => {
  const LOIS = ['CI2023', 'LOI23053', 'LOI23052', 'LF25060', 'LFR26032', 'LF24011', 'LF23056', 'CM2018', 'RM2018', 'DEC18041'];
  expect(TAUX.filter((t) => t.statut === 'confirmé' && !t.sources.some((s) => LOIS.includes(s.doc as string))).map((t) => t.id)).toEqual([]);
});
