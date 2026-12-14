import { describe, it, expect } from 'vitest';
import { TAUX, regimeDe, enVigueur } from '../knowledge/rates';
import { TEXTES, texte } from '../knowledge/textes';
import { arrondi150, echeanceMois, type Contexte } from './controle';
import { irppAnnuel } from './irpp';
import { MODULE_IS, MODULE_IBP } from './is';
import { MODULE_PNR, MODULE_TVA } from './prelevements';
import { MODULE_IRPP_PE } from './irpp';
import { MODULES_CONTROLE, modulesPour } from './modules';
import { interetMoratoire } from './penalites';

const ctx = (periode: string, pieces: string[] = []): Contexte => ({
  periode, dateControle: '2027-09-15', piecesFournies: new Set(pieces),
  taux: (id) => { const t = TAUX.find((x) => x.id === id); if (!t) throw new Error(id); return t.valeur; },
});

describe('Textes et régimes datés', () => {
  it('régime selon la date (Loi 23/053 au 01/01/2026, art. 153)', () => {
    expect(regimeDe('2025-12-31')).toBe('OL69');
    expect(regimeDe('2026-01-01')).toBe('L23053');
    expect(modulesPour('2025').modules.map((m) => m.id)).toContain('IBP');
    expect(modulesPour('2025').modules.map((m) => m.id)).not.toContain('IS');
    expect(modulesPour('2026-03').modules.map((m) => m.id)).toEqual(expect.arrayContaining(['IS', 'TVA', 'PNR', 'EXPAT']));
  });
  it('périodes de validité des taux', () => {
    const ibppe = TAUX.find((t) => t.id === 'ibppe.taux')!;
    expect(enVigueur(ibppe, '2025-06-30')).toBe(true);
    expect(enVigueur(ibppe, '2026-02-01')).toBe(false);
  });
  it('chaque article cité par les modules existe dans la base des textes', () => {
    const ids = new Set(TEXTES.map((t) => t.id));
    for (const m of MODULES_CONTROLE) {
      for (const id of m.textes) expect(ids.has(id), `${m.id} → ${id}`).toBe(true);
      for (const p of m.pieces) for (const id of p.textes) expect(ids.has(id), `${m.id} pièce → ${id}`).toBe(true);
    }
  });
  it('extraits officiels : art. 104 (3 mois), 110 (dixième), 91 (2 %)', () => {
    expect(texte('L004.104')!.texte).toContain('trois (3) mois');
    expect(texte('L004.110')!.texte).toContain('dixième');
    expect(texte('L004.91')!.texte).toContain('2%');
  });
  it('majoration de recouvrement art. 91 : 2 % par mois par défaut', () => {
    expect(interetMoratoire(1_000_000, 3).montant).toBe(60_000);
  });
});

describe('Arrondis et échéances', () => {
  it('art. 150 : unité puis centaine (≥ 50 FC vers le haut)', () => {
    expect(arrondi150(1_234_549.5)).toBe(1_234_600);
    expect(arrondi150(1_234_449)).toBe(1_234_400);
    expect(arrondi150(1_234_550)).toBe(1_234_600);
  });
  it('échéance mensuelle au 15 du mois suivant', () => {
    expect(echeanceMois('2026-12')).toBe('2027-01-15');
    expect(echeanceMois('2026-03')).toBe('2026-04-15');
  });
});

describe('IRPP annuel (art. 118 et 123)', () => {
  it('barème, arrondi au millier inférieur et réduction familiale', () => {
    const r = irppAnnuel(10_000_999, 2);
    expect(r.R).toBe(10_000_000);
    expect(r.impot118).toBe(1_266_720);
    expect(r.reduction).toBe(50_668.8);
  });
  it('pas de réduction sur l’impôt afférent au revenu au-delà de la 3e tranche', () => {
    const r = irppAnnuel(60_000_000, 1);
    expect(r.impot118).toBe(16_206_720);
    expect(r.reduction).toBe(189_734.4);
  });
  it('maximum de 9 personnes à charge', () => {
    expect(irppAnnuel(10_000_000, 12).reduction).toBe(irppAnnuel(10_000_000, 9).reduction);
  });
  it('plafond de 30 % du revenu imposable', () => {
    const r = irppAnnuel(1e12, 0);
    expect(r.plafonne).toBe(true);
    expect(r.impot118).toBe(0.3 * r.R);
    expect(irppAnnuel(60_000_000, 0).plafonne).toBe(false);
  });
});

describe('Contrôle guidé IS 2026', () => {
  const base = {
    deposee: true, dateDepot: '2027-04-20', impotDeclare: 22_000_000, caDeclare: 1_000_000_000, beneficeDeclare: 73_333_333,
    resultatComptable: 100_000_000, caComptable: 1_000_000_000, dons: 6_000_000, representation: 10_000_000,
    pertes: [{ exercice: 2022, montant: 50_000_000 }, { exercice: 2024, montant: 20_000_000 }],
    impotReference: 20_000_000, acompte1: 6_000_000, acompte2: 6_000_000, acompte3: 4_000_000, soldePaye: 6_000_000, datePaiement: '2027-04-20',
  };
  it('réintégrations légales, pertes (3 exercices), IS 30 %, acomptes, insuffisance', () => {
    const r = MODULE_IS.calculer(base, ctx('2026'));
    const et = (l: string) => r.etapes.find((e) => e.libelle.startsWith(l))!.resultat;
    expect(et('Dons : excédent')).toBe(1_000_000);
    expect(et('Frais de représentation')).toBe(4_000_000);
    expect(et('Résultat fiscal avant')).toBe(105_000_000);
    expect(et('Perte 2022')).toBe(-0);
    expect(et('Perte 2024')).toBe(-20_000_000);
    expect(et('Bénéfice net imposable')).toBe(85_000_000);
    expect(et('IS dû')).toBe(25_500_000);
    expect(et('Solde à payer')).toBe(9_500_000);
    expect(r.manquements.map((m) => m.id)).toEqual(expect.arrayContaining(['insuffisance', 'base']));
    expect(r.verdict.code).toBe('redressement');
    expect(r.chefs[0].montant).toBe(3_500_000);
  });
  it('minimum de 1 % du CA déclaré lorsque le résultat est déficitaire', () => {
    const r = MODULE_IS.calculer({ ...base, resultatComptable: -5_000_000, dons: 0, representation: 0, pertes: [], impotDeclare: 10_000_000 }, ctx('2026'));
    expect(r.etapes.find((e) => e.libelle.startsWith('IS dû'))!.resultat).toBe(10_000_000);
  });
  it('dons entièrement réintégrés si le résultat avant déduction n’est pas positif (art. 44)', () => {
    const r = MODULE_IS.calculer({ ...base, resultatComptable: -8_000_000, dons: 6_000_000 }, ctx('2026'));
    expect(r.etapes.find((e) => e.libelle.startsWith('Dons : réintégration totale'))!.resultat).toBe(6_000_000);
  });
  it('défaut de déclaration → taxation d’office', () => {
    const r = MODULE_IS.calculer({ ...base, deposee: false }, ctx('2026'));
    expect(r.verdict.code).toBe('taxation_office');
  });
  it('pièces de l’art. 13 manquantes signalées', () => {
    const r = MODULE_IS.calculer(base, ctx('2026'));
    expect(r.manquements.some((m) => m.id === 'piece:is.tft')).toBe(true);
  });
  it('IBP (avant 2026) : pertes plafonnées à 60 %', () => {
    const r = MODULE_IBP.calculer({ deposee: true, impotDeclare: 0, caDeclare: 0, resultatComptable: 100, caComptable: 0, pertes: [{ exercice: 2018, montant: 1000 }] }, ctx('2024'));
    expect(r.etapes.find((e) => e.libelle.startsWith('Imputation des pertes'))!.resultat).toBe(-60);
  });
});

describe('Retenues, PE, TVA', () => {
  it('prélèvement non-résidents : base brute (net ÷ 0,86) × 14 %, arrondi', () => {
    const r = MODULE_PNR.calculer({ deposee: true, dateDepot: '2026-06-10', declare: 140_000, paye: 140_000, datePaiement: '2026-06-10', lignes: [{ ref: 'F1', montant: 860_000, net: true }] }, ctx('2026-05'));
    expect(r.etapes.find((e) => e.libelle.startsWith('Prélèvement non-résidents dû'))!.resultat).toBe(140_000);
    expect(r.manquements.filter((m) => m.gravite === 'majeur')).toEqual([]);
  });
  it('IRPP petite entreprise : 2 % du CA pour les services, quotités 60/40', () => {
    const r = MODULE_IRPP_PE.calculer({ deposee: true, declare: 2_000_000, paye1: 1_200_000, datePaiement1: '2027-01-30', paye2: 800_000, datePaiement2: '2027-04-29', ca: 100_000_000, activite: 'service' }, ctx('2026'));
    expect(r.etapes.find((e) => e.libelle === 'IRPP forfaitaire')!.resultat).toBe(2_000_000);
    expect(r.manquements.filter((m) => m.gravite === 'majeur')).toEqual([]);
  });
  it('TVA : collectée minorée et déduction non justifiée', () => {
    const r = MODULE_TVA.calculer({ deposee: true, dateDepot: '2026-04-10', b9: 1_200_000, g17: 500_000, caTaxable: 10_000_000, deductibleJustifiee: 400_000, paye: 700_000, datePaiement: '2026-04-10' }, ctx('2026-03'));
    expect(r.synthese.find((x) => x.libelle === 'Écart')!.montant).toBe(500_000);
    expect(r.manquements.map((m) => m.id)).toEqual(expect.arrayContaining(['tva.ca', 'tva.ded', 'insuffisance']));
  });
});

describe('Paiement avant échéance', () => {
  it('ne relève pas de manquement de paiement tant que l’échéance n’est pas atteinte', async () => {
    const { controleDelais } = await import('./controle');
    const etapes: never[] = [], m: { id: string }[] = [], chefs: never[] = [];
    controleDelais({ impot: 'IS', exercice: '2026', echeance: '2027-04-30', textesEcheance: [], deposee: true, dateDepot: '2027-03-01', apresMiseEnDemeure: false, droitsDus: 100, droitsDeclares: 100, droitsPayes: 0, datePaiement: '', dateRef: '2027-03-15', etapes, manquements: m as never, chefs, libelleDroits: 'IS' } as never);
    expect(m.some((x) => x.id === 'paiement')).toBe(false);
    const m2: { id: string }[] = [];
    controleDelais({ impot: 'IS', exercice: '2026', echeance: '2027-04-30', textesEcheance: [], deposee: true, dateDepot: '2027-03-01', apresMiseEnDemeure: false, droitsDus: 100, droitsDeclares: 100, droitsPayes: 0, datePaiement: '', dateRef: '2027-06-15', etapes: [], manquements: m2 as never, chefs: [], libelleDroits: 'IS' } as never);
    expect(m2.some((x) => x.id === 'paiement')).toBe(true);
  });
});
