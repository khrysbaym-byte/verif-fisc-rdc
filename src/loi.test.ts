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

// 10.7.2 : cas écrits avant le code, d'après les articles 86, 87 et 92 de l'O.-L. n° 69/009 et l'article 2 de la Loi n° 006/03 (trois rédactions).
describe('IBP, année sans chiffre d’affaires au droit commun (art. 92, par. 2)', () => {
  const go0 = (v: Valeurs, p = '2024') => go(MODULE_IBP, p, { deposee: true, dateDepot: `${Number(p) + 1}-04-10`, regimeIBP: 'dc', caDeclare: 0, caComptable: 0, resultatComptable: -5_000_000, impotDeclare: 0, soldePaye: 0, ...v });
  const du = (v: Valeurs, p?: string) => go0(v, p).synthese.find((x) => /dû/.test(x.libelle))!.montant;
  it('grande entreprise 2 500 000 FC, moyenne 750 000 FC', () => {
    expect(du({ tailleIBP: 'ge' })).toBe(2_500_000); expect(du({ tailleIBP: 'me' })).toBe(750_000); expect(du({ tailleIBP: 'ge' }, '2021')).toBe(2_500_000);
    expect(go0({ tailleIBP: 'me' }).chefs.map((c) => c.montant)).toEqual([750_000]);
  });
  it('taille non choisie : comme avant, montants cités et rien de réclamé', () => {
    const r = go0({}); expect(r.chefs).toEqual([]); expect(r.synthese[0].montant).toBe(0);
    expect(r.etapes.some((e) => /Aucun chiffre d’affaires/.test(e.libelle) && e.alerte && /2 500 000/.test((e.valeurs ?? '').replace(/\s/g, ' ')))).toBe(true);
  });
  it('bénéfice sans chiffre d’affaires : le plus élevé des deux', () => { expect(du({ tailleIBP: 'ge', resultatComptable: 20_000_000 })).toBe(6_000_000); expect(du({ tailleIBP: 'ge', resultatComptable: 1_000_000 })).toBe(2_500_000); });
  // Code 2023 : « l'impôt minimum n'est dû que pour un douzième par mois » suit le forfait, au par. 2. LF n° 23/056, art. 37 : cette phrase passe au par. 1 (minimum de 1 %) et quitte le forfait.
  it.each([['2022', 625_000], ['2023', 625_000], ['2024', 2_500_000], ['2025', 2_500_000]])('activité commencée en octobre %s', (p, attendu) => {
    const v = { tailleIBP: 'ge', moisActivite: 3 }; expect(du(v, p)).toBe(attendu); expect(go0(v, p).etapes.some((e) => /douzième/.test(e.libelle) && e.alerte)).toBe(p < '2024');
  });
  it('minimum de 1 % : le douzième vaut toutes les années', () => { for (const p of ['2022', '2023', '2024', '2025']) expect(du({ caDeclare: 1_200_000_000, caComptable: 1_200_000_000, moisActivite: 3 }, p)).toBe(3_000_000); });
  it('entreprise en règle : rien à réclamer', () => { const r = go0({ tailleIBP: 'ge', impotDeclare: 2_500_000, soldePaye: 2_500_000, datePaiement: '2025-04-10' }); expect(r.chefs).toEqual([]); expect(majeurs(r)).toEqual([]); });
  it('avec un chiffre d’affaires, ou chiffre d’affaires non saisi, la taille ne change rien', () => {
    expect(du({ tailleIBP: 'ge', caDeclare: 90_000_000, caComptable: 90_000_000 })).toBe(900_000);
    expect(du({ tailleIBP: 'ge', caDeclare: undefined, caComptable: undefined })).toBe(0);
  });
});

describe('IBP, acomptes provisionnels d’avant 2026 (art. 2 Loi n° 006/03)', () => {
  const g = (p: string, v: Valeurs, ref?: string) => go(MODULE_IBP, p, { deposee: true, dateDepot: `${Number(p) + 1}-04-10`, regimeIBP: 'dc', caDeclare: 1_000_000_000, caComptable: 1_000_000_000, resultatComptable: 400_000_000, beneficeDeclare: 400_000_000, impotDeclare: 120_000_000, soldePaye: 40_000_000, datePaiement: `${Number(p) + 1}-04-10`, impotReference: 100_000_000, acomptesVerses: 80_000_000, ...v }, ref);
  const att = (p: string) => g(p, {}).etapes.filter((e) => /^\d(er|e) acompte/.test(e.libelle)).map((e) => [e.resultat, /avant le 1er \S+|au plus tard le \d+ \S+/.exec(e.libelle)?.[0]]);
  it('2022 et 2023 : quatre fois 20 %, avant le 1er juin, août, octobre et décembre', () => {
    const x = [[20e6, 'avant le 1er juin'], [20e6, 'avant le 1er août'], [20e6, 'avant le 1er octobre'], [20e6, 'avant le 1er décembre']];
    expect(att('2022')).toEqual(x); expect(att('2023')).toEqual(x);
  });
  it('2024 : 30, 30 et 20 %, avant le 1er août, octobre et décembre (LF n° 23/056, art. 39)', () => { expect(att('2024')).toEqual([[30e6, 'avant le 1er août'], [30e6, 'avant le 1er octobre'], [20e6, 'avant le 1er décembre']]); });
  it('2025 : 30, 30 et 20 %, au 25 juillet, septembre et novembre (LF n° 24/011, art. 60)', () => { expect(att('2025')).toEqual([[30e6, 'au plus tard le 25 juillet'], [30e6, 'au plus tard le 25 septembre'], [20e6, 'au plus tard le 25 novembre']]); });
  it('2020 et 2021 : quatre fois 20 % aussi (L.F. n° 19/005, art. 21), même insuffisance signalée sans droits', () => {
    for (const p of ['2020', '2021']) {
      expect(att(p)).toEqual([[20e6, 'avant le 1er juin'], [20e6, 'avant le 1er août'], [20e6, 'avant le 1er octobre'], [20e6, 'avant le 1er décembre']]);
      const r = g(p, { acomptesVerses: 0, soldePaye: 120_000_000 }), a = r.manquements.find((m) => m.id === 'acomptes')!;
      expect(r.chefs).toEqual([]); expect(a.textes).toEqual(['LF19005.21']); expect(a.consequence.replace(/\s/g, ' ')).toMatch(/80 000 000/);
    }
  });
  it('80 % versés : entreprise en règle', () => { for (const p of ['2020', '2021', '2022', '2023', '2024', '2025']) { const r = g(p, {}); expect(r.chefs).toEqual([]); expect(majeurs(r)).toEqual([]); } });
  it('50 millions versés sur 80 : insuffisance signalée, sans droits réclamés', () => { const r = g('2024', { acomptesVerses: 50_000_000, soldePaye: 70_000_000 }); expect(r.chefs).toEqual([]); expect(r.manquements.find((m) => m.id === 'acomptes')?.consequence.replace(/\s/g, ' ')).toMatch(/30 000 000/); });
  it('impôt de l’année précédente ou acomptes non saisis : aucun manquement', () => {
    for (const v of [{ impotReference: undefined }, { acomptesVerses: undefined, soldePaye: 120_000_000 }] as Valeurs[]) expect(g('2024', v).manquements.filter((m) => m.id.startsWith('acompte'))).toEqual([]);
  });
  it('dernière date non dépassée : aucun manquement', () => { expect(g('2025', { acomptesVerses: 0, soldePaye: undefined }, '2025-11-20').manquements.filter((m) => m.id.startsWith('acompte'))).toEqual([]); });
});

describe('IPR, personnel occasionnel (art. 87) et fin de contrat (art. 86)', () => {
  const r = (p: string, salaries: Record<string, string | number | boolean>[], v: Valeurs = {}) => go(MODULE_IPR, p, { salaries, deposee: true, dateDepot: '', declare: 0, ...v });
  const du = (...a: Parameters<typeof r>) => r(...a).synthese[0].montant;
  it('occasionnel 15 %, fin de contrat 10 %, sur les sommes payées', () => {
    expect(du('2022-05', [{ ref: 'O', brut: 1_000_000, nature: 'occasionnel' }])).toBe(150_000);
    expect(du('2024-05', [{ ref: 'F', brut: 1_000_000, nature: 'fin' }])).toBe(100_000);
    expect(du('2024-05', [{ ref: 'O', brut: 5_000, nature: 'occasionnel' }])).toBe(750); // pas de minimum mensuel : il suit le barème de l'art. 84
  });
  it('avec des salariés : chacun sa règle', () => { expect(du('2024-03', [{ ref: 'A', brut: 1_000_000, personnes: 5 }, { ref: 'O', brut: 1_000_000, nature: 'occasionnel' }, { ref: 'F', brut: 2_000_000, nature: 'fin' }])).toBeCloseTo(110_754 + 150_000 + 200_000, 1); });
  it('pas de question sur les personnes à charge', () => { const x = r('2024-03', [{ ref: 'O', brut: 1_000_000, nature: 'occasionnel' }]); expect(x.chefs.map((c) => c.montant)).toEqual([150_000]); expect(x.manquantes.some((m) => /charge/.test(m))).toBe(false); });
  it('employeur en règle : rien à réclamer', () => { const x = r('2024-03', [{ ref: 'O', brut: 1_000_000, nature: 'occasionnel', retenu: 150_000 }], { dateDepot: '2024-04-12', declare: 150_000, paye: 150_000, datePaiement: '2024-04-12' }); expect(x.chefs).toEqual([]); expect(majeurs(x)).toEqual([]); });
  it('« salaire » choisi ou rien : même calcul', () => { expect(du('2024-03', [{ ref: 'A', brut: 1_000_000, personnes: 5, nature: 'salaire' }])).toBe(du('2024-03', [{ ref: 'A', brut: 1_000_000, personnes: 5 }])); });
  it('micro-entreprise : le forfait compte les salariés, pas l’occasionnel', () => {
    const l: Record<string, string | number | boolean>[] = [{ ref: 'A' }, { ref: 'B' }, { ref: 'C' }, { ref: 'O', brut: 100_000, nature: 'occasionnel' }];
    expect(du('2024-03', l, { employeur: 'micro', change: 2_800 })).toBe(3 * 9 * 2_800 + 15_000); expect(du('2024-04', l, { employeur: 'micro', change: 2_800 })).toBe(15_000);
  });
});
