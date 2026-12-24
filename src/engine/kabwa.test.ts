import { describe, expect, it } from 'vitest';
import { MODULE_IS } from './is';
import { MODULE_IRPP_REEL } from './irpp';
import { MODULE_PV84, basePlusValue, imputationMereFille } from './plusValues';
import { tauxParId } from '../knowledge/rates';
import { texte } from '../knowledge/textes';
import type { Contexte, Module } from './controle';

const ctx = (periode = '2026'): Contexte => ({ periode, taux: (id) => tauxParId(id), piecesFournies: new Set(), dateControle: '2026-12-24' });
const et = (r: ReturnType<Module['calculer']>, debut: string) => r.etapes.find((e) => e.libelle.startsWith(debut));
const T = { frais: 0.1, travaux: 0.15, forfait: 0.75 };

describe('KABWA IS – exemples concordant avec la Loi n° 23/053', () => {
  it('minimum : CA 1 000 000, bénéfice 20 000 → 10 000 (module IS p. 88 ; art. 56-57)', () => {
    const r = MODULE_IS.calculer({ deposee: true, resultatComptable: 20_000, caComptable: 1_000_000, caDeclare: 1_000_000, impotDeclare: 10_000 }, ctx());
    expect(et(r, 'IS dû')!.resultat).toBe(10_000);
  });
  it('déficit 2024 de 90 000 : 30 000 en 2025, 50 000 en 2026, 10 000 en 2027 (p. 76 ; art. 51)', () => {
    const r26 = MODULE_IS.calculer({ resultatComptable: 50_000, caComptable: 1, pertes: [{ exercice: 2024, montant: 60_000 }] }, ctx('2026'));
    expect(et(r26, 'Perte 2024')!.resultat).toBe(-50_000);
    const r27 = MODULE_IS.calculer({ resultatComptable: 40_000, caComptable: 1, pertes: [{ exercice: 2024, montant: 10_000 }] }, ctx('2027'));
    expect(et(r27, 'Perte 2024')!.resultat).toBe(-10_000);
    const r28 = MODULE_IS.calculer({ resultatComptable: 40_000, caComptable: 1, pertes: [{ exercice: 2024, montant: 10_000 }] }, ctx('2028'));
    expect(et(r28, 'Perte 2024')!.resultat).toBe(-0);
  });
  it('pertes exclues : exercice non déclaré, entreprise hors RDC, changement d’activité (art. 51-52)', () => {
    const r = MODULE_IS.calculer({ resultatComptable: 100_000, caComptable: 1, pertes: [{ exercice: 2025, montant: 20_000, nonDeclaree: true }, { exercice: 2024, montant: 30_000, etranger: true }] }, ctx());
    expect(et(r, 'Bénéfice net imposable')!.resultat).toBe(100_000);
    const r2 = MODULE_IS.calculer({ resultatComptable: 100_000, caComptable: 1, changementExploitation: true, pertes: [{ exercice: 2025, montant: 20_000 }] }, ctx());
    expect(et(r2, 'Bénéfice net imposable')!.resultat).toBe(100_000);
  });
  it('réintégrations totales motivées : amendes (art. 50), ETNC (art. 48), IS en charge (art. 45)', () => {
    const r = MODULE_IS.calculer({ resultatComptable: 1_000_000, caComptable: 10_000_000, 'r.amendes': 50_000, 'r.etnc': 200_000, 'r.isComptabilise': 300_000 }, ctx());
    expect(et(r, 'Résultat fiscal avant')!.resultat).toBe(1_550_000);
    const m = r.manquements.find((x) => x.id === 'is.v7.reint')!;
    expect(m.textes).toEqual(expect.arrayContaining(['L23053.50', 'L23053.48', 'L23053.45']));
  });
  it('R&D : 25 % l’an (art. 49, 6°) ; revenus déjà imposés déduits (art. 55)', () => {
    const r = MODULE_IS.calculer({ resultatComptable: 1_000_000, caComptable: 1, rdDeduite: 400_000, rdBase: 400_000, dejaImposes: 100_000 }, ctx());
    expect(et(r, 'R&D')!.resultat).toBe(300_000);
    expect(et(r, 'Résultat fiscal avant')!.resultat).toBe(1_200_000);
  });
  it('intérêts d’associés : excédent sur BCC + 2 points ; totalité sans convention (art. 40)', () => {
    const base = { resultatComptable: 0, caComptable: 1, interetsAssocies: 300_000, avancesAssocies: 1_000_000, tauxBCC: 0.2, capitalLibere: true };
    const r = MODULE_IS.calculer({ ...base, conventionAssocies: true }, ctx());
    expect(et(r, 'Intérêts des comptes d’associés')!.resultat).toBeCloseTo(80_000, 2); // 300 000 − 1 000 000 × 22 %
    const r2 = MODULE_IS.calculer({ ...base, conventionAssocies: false }, ctx());
    expect(et(r2, 'Intérêts des comptes d’associés')!.resultat).toBe(300_000);
  });
  it('établissement stable : chantier de 7 mois > 6 mois (art. 8, 4°)', () => {
    const r = MODULE_IS.calculer({ nonResident: true, 'es.moisChantier': 7, deposee: false, resultatComptable: 0, caComptable: 1 }, ctx());
    expect(r.manquements.some((x) => x.id === 'is.es')).toBe(true);
    const r2 = MODULE_IS.calculer({ nonResident: true, 'es.moisChantier': 6, deposee: false, resultatComptable: 0, caComptable: 1 }, ctx());
    expect(r2.manquements.some((x) => x.id === 'is.es')).toBe(false);
  });
  it('non-régression : sans les nouveaux champs, le calcul IS est inchangé', () => {
    const r = MODULE_IS.calculer({ resultatComptable: 1_000_000, caComptable: 10_000_000, cadeaux: 50_000 }, ctx());
    expect(et(r, 'Résultat fiscal avant')!.resultat).toBe(1_030_000);
    expect(r.manquements.find((x) => x.id === 'is.v7.reint')).toBeUndefined();
  });
});

describe('KABWA IRPP – plus-values (art. 84) et régime réel', () => {
  it('120 M − (70 M + 5 M + 10 M) = 35 M (module IRPP p. 24)', () => {
    const r = basePlusValue({ prixCession: 120_000_000, prixAcquisition: 70_000_000, fraisJustifies: true, fraisAcquisition: 5_000_000, immobilier: true, travauxJustifies: true, travaux: 10_000_000 }, T);
    expect(r.plusValue).toBe(35_000_000);
  });
  it('prix indéterminable : 75 % de 120 M = 90 M, plus-value 30 M ; forfaits 10 % et 15 %', () => {
    expect(basePlusValue({ prixCession: 120_000_000, acquisInconnue: true }, T).plusValue).toBe(30_000_000);
    expect(basePlusValue({ prixCession: 120_000_000, prixAcquisition: 70_000_000, immobilier: true }, T).plusValue).toBe(120_000_000 - 70_000_000 * 1.25);
    expect(basePlusValue({ prixCession: 100, prixAcquisition: 50, gratuit: true }, T).frais).toBe(0);
  });
  it('module PV : retenue 20 % et exonération de la résidence principale (art. 83)', () => {
    const r = MODULE_PV84.calculer({ nature: 'immeuble', prixCession: 120_000_000, prixAcquisition: 70_000_000, fraisJustifies: true, fraisAcquisition: 5_000_000, travauxJustifies: true, travaux: 10_000_000, retenueDeclaree: 0 }, ctx());
    expect(r.manquements.find((m) => m.id === 'pv84.insuff')!.montantDroits).toBe(7_000_000);
    const e = MODULE_PV84.calculer({ nature: 'residence', prixCession: 120_000_000, retenueDeclaree: 0 }, ctx());
    expect(e.manquements.find((m) => m.id === 'pv84.insuff')).toBeUndefined();
  });
  it('art. 90 : cotisations 3 M sous le plafond de 20 % ; plafond appliqué sur les revenus de l’année antérieure', () => {
    const r = MODULE_IRPP_REEL.calculer({ resultatComptable: 25_000_000, ca: 400_000_000, cotisationsPrev: 3_000_000, revenusAnterieurs: 25_000_000, fraisMedicaux: 1_200_000 }, ctx());
    expect(et(r, 'Déduction rente')!.resultat).toBe(-3_000_000);
    expect(et(r, 'Bénéfice de la catégorie')!.resultat).toBe(20_800_000);
    const r2 = MODULE_IRPP_REEL.calculer({ resultatComptable: 25_000_000, ca: 400_000_000, cotisationsPrev: 6_000_000, revenusAnterieurs: 25_000_000 }, ctx());
    expect(et(r2, 'Déduction rente')!.resultat).toBe(-5_000_000);
  });
  it('revenu global : plafonds de 5 % et 10 % du revenu brut ; dépenses mixtes à 50 % ; minimum 1 %', () => {
    const r = MODULE_IRPP_REEL.calculer({ resultatComptable: 40_000_000, ca: 500_000_000, mixtes: 2_000_000, revenuBrut: 50_000_000, rentesAssurance: 4_000_000, retraiteVolontaire: 7_000_000, declare: 0, deposee: true }, ctx());
    expect(et(r, 'Dépenses mixtes')!.resultat).toBe(1_000_000);
    expect(et(r, 'Rentes et assurance-vie')!.resultat).toBe(-2_500_000);
    expect(et(r, 'Retraite complémentaire')!.resultat).toBe(-5_000_000);
    expect(et(r, 'Revenu net global')!.resultat).toBe(33_500_000);
    // barème : 1 944 000 × 3 % + 19 656 000 × 15 % + 11 900 000 × 30 % = 6 576 720 > minimum 5 000 000 ; arrondi (art. 150)
    expect(et(r, 'IRPP dû')!.resultat).toBe(6_576_700);
    const rm = MODULE_IRPP_REEL.calculer({ resultatComptable: 1_000_000, ca: 500_000_000 }, ctx());
    expect(et(rm, 'IRPP dû')!.resultat).toBe(5_000_000);
  });
  it('mère-fille (art. 76) : imputation si ≥ 25 % et conditions réunies', () => {
    expect(imputationMereFille({ retenueDue: 1_000, impotFiliales: 400, part: 0.3, siegesRDC: true, nominatifs2ans: true, memeExercice: true }, 0.25).solde).toBe(600);
    expect(imputationMereFille({ retenueDue: 1_000, impotFiliales: 400, part: 0.2, siegesRDC: true, nominatifs2ans: true, memeExercice: true }, 0.25).imputation).toBe(0);
  });
  it('tous les articles cités par les nouveaux champs existent', () => {
    for (const mod of [MODULE_IS, MODULE_IRPP_REEL, MODULE_PV84]) {
      for (const id of [...mod.textes, ...mod.champs.flatMap((c) => c.textes ?? []), ...mod.pieces.flatMap((p) => p.textes)]) expect(texte(id), `${mod.id} ${id}`).toBeTruthy();
    }
  });
});
