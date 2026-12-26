// Une vérification par erreur corrigée en 9.3 (contrôle ligne à ligne des calculs et de la procédure).
import { describe, expect, it } from 'vitest';
import { controleDelais, type Contexte } from './engine/controle';
import { jourOuvrableSuivant, echeanceReportee, finDelaiJours, finDelaiMois } from './engine/dates';
import { arrondi150, pctCourt } from './engine/num';
import { MODULE_IS } from './engine/is';
import { irppAnnuel, MODULE_IRPP_REEL, MODULE_IRPP_PE } from './engine/irpp';
import { MODULE_PV84 } from './engine/plusValues';
import { MODULE_MINIER } from './engine/moduleMinier';
import { controlerProcedure, CAUSES_TAXATION_OFFICE } from './engine/procedure';
import { coefficientDegressif, COEF_2026, degressif } from './engine/amort';
import { irppForfaitPE } from './engine/impots';
import { regularisationTVA } from './engine/tva';
import { IMPOTS, impotsPour } from './engine/avis';
import { CALCS } from './features/calcs';
import { nouveauDossier, PARAM_DEFAUT, taux } from './state/store';

const ctx = (periode: string, dateControle: string): Contexte => ({ periode, dateControle, piecesFournies: new Set(), taux: (id) => taux(PARAM_DEFAUT, id) });
const delais = (o: Partial<Parameters<typeof controleDelais>[0]>) => {
  const etapes: any[] = [], manquements: any[] = [], chefs: any[] = [];
  controleDelais({ impot: 'TVA', exercice: '2026-07', echeance: '2026-08-15', textesEcheance: [], deposee: true, dateDepot: '2026-08-14', apresMiseEnDemeure: false, droitsDus: 1000, droitsDeclares: 1000,
    droitsPayes: 1000, datePaiement: '2026-08-14', dateRef: '2026-12-01', etapes, manquements, chefs, libelleDroits: 'TVA', ...o });
  return { etapes, manquements, chefs, ids: manquements.map((m) => m.id) };
};
const calc = (id: string, v: Record<string, unknown>) => CALCS.find((c) => c.id === id)!.calcul(v, PARAM_DEFAUT);
const val = (s: ReturnType<typeof calc>, debut: string) => s.resultats!.find((r) => r.l.startsWith(debut))!.v;

describe('Délais (art. 110 bis, 57, 89, 91)', () => {
  it('échéance un samedi : le dépôt du lundi est dans les délais, celui du mardi est tardif', () => {
    expect(jourOuvrableSuivant('2026-08-15')).toBe('2026-08-17');
    expect(delais({ dateDepot: '2026-08-17', datePaiement: '2026-08-17' }).ids).toEqual([]);
    expect(delais({ dateDepot: '2026-08-18', datePaiement: '2026-08-18' }).ids).toContain('depot-tardif');
  });
  it('pas de report avant la création de l’art. 110 bis (2022)', () => expect(echeanceReportee('2020-08-15')).toBe('2020-08-15'));
  it('délai de 20 jours et de 3 mois : départ le premier jour ouvrable suivant la réception', () => {
    // reçu le vendredi 6/03/2026 : départ lundi 9 ; 20e jour = samedi 28 → lundi 30
    expect(finDelaiJours('2026-03-06', 20)).toBe('2026-03-30');
    expect(finDelaiMois('2026-03-02', 3)).toBe('2026-06-02');
  });
  it('déclaration non déposée avant l’échéance : aucun manquement ni taxation d’office', () => {
    const r = delais({ deposee: false, dateDepot: '', dateRef: '2026-08-10' });
    expect(r.ids).toEqual([]); expect(r.chefs).toEqual([]);
    expect(delais({ deposee: false, dateDepot: '', dateRef: '2026-08-18' }).ids).toEqual(['non-depot']);
  });
  it('question « déclaration souscrite ? » sans réponse : pas de taxation d’office', () => {
    const r = delais({ deposee: undefined });
    expect(r.ids).toEqual([]); expect(r.chefs).toEqual([]);
  });
  it('majoration de 2 % seulement sur la part payée en retard, pas sur les acomptes', () => {
    const r = delais({ payesAvant: 800, datePaiement: '2026-09-10' });
    expect(r.manquements.find((m) => m.id === 'paiement').consequence).toContain('2 mois × 2 % × 200,00 FC = 8,00 FC');
  });
  it('part payée en retard et reste impayé : les deux sont comptés', () => {
    const c = delais({ droitsPayes: 600, datePaiement: '2026-09-10', dateRef: '2026-11-05' }).manquements.find((m) => m.id === 'paiement').consequence;
    expect(c).toContain('× 600,00 FC'); expect(c).toContain('× 400,00 FC');
  });
  it('régularisation spontanée payée au dépôt : 25 % uniquement (art. 89, al. 1)', () => {
    expect(delais({ dateDepot: '2026-09-10', datePaiement: '2026-09-10' }).ids).toEqual(['depot-tardif']);
    expect(delais({ dateDepot: '2026-09-10', datePaiement: '2026-10-20' }).ids).toEqual(['depot-tardif', 'paiement']);
  });
});

describe('IS et IRPP', () => {
  const is = { deposee: true, dateDepot: '2027-04-20', impotDeclare: 0, caDeclare: 0, resultatComptable: 0, caComptable: 0 };
  it('acompte non encore exigible : pas de manquement', () => {
    const v = { ...is, impotReference: 1_000_000, acompte1: 300_000 };
    const ids = (d: string) => MODULE_IS.calculer(v, ctx('2026', d)).manquements.filter((m) => m.id.startsWith('acompte')).length;
    expect(ids('2026-08-01')).toBe(0);
    expect(ids('2026-10-01')).toBe(1);
    expect(ids('2026-12-20')).toBe(2);
  });
  it('résultat retraité négatif : plafond des intérêts à 0, jamais une réintégration supérieure aux intérêts', () => {
    const r = MODULE_IS.calculer({ ...is, interetsLies: 100, resultatRetraite: -1000 }, ctx('2026', '2027-06-01'));
    expect(r.etapes.find((e) => /[Ii]nt[ée]r[êe]ts/.test(e.libelle) && e.resultat === 100)).toBeTruthy();
  });
  it('arrondi au millier inférieur sans perte par virgule flottante', () => {
    expect(irppAnnuel(1_083_333.33 * 12 + 0.04, 0).R).toBe(13_000_000);
    expect(irppAnnuel(12_999_999.999999998, 0).R).toBe(13_000_000);
  });
  const reel = { resultatComptable: 40_000_000, ca: 500_000_000 };
  it('IRPP réel : dépôt et paiement tardifs contrôlés, taxation d’office si non déposé après le 30 avril', () => {
    const t = MODULE_IRPP_REEL.calculer({ ...reel, deposee: true, dateDepot: '2027-06-10', declare: 5_000_000 }, ctx('2026', '2027-07-01'));
    expect(t.manquements.map((m) => m.id)).toContain('depot-tardif');
    const o = MODULE_IRPP_REEL.calculer({ ...reel, deposee: false }, ctx('2026', '2027-07-01'));
    expect(o.verdict.code).toBe('taxation_office'); expect(o.chefs[0].procedure).toBe('office'); expect(o.chefs[0].echeance).toBe('2027-04-30');
    expect(MODULE_IRPP_REEL.calculer({ ...reel, deposee: false }, ctx('2026', '2027-02-01')).verdict.code).not.toBe('taxation_office');
  });
  it('petite entreprise : quotité du 31 janvier (dimanche) payée le lundi 1er février acceptée', () => {
    const r = MODULE_IRPP_PE.calculer({ deposee: true, declare: 2_000_000, paye1: 1_200_000, datePaiement1: '2027-02-01', paye2: 800_000, datePaiement2: '2027-04-29', ca: 100_000_000, activite: 'service' }, ctx('2026', '2027-06-01'));
    expect(r.manquements.filter((m) => m.id === 'q1')).toEqual([]);
  });
  it('forfait PE et retenue sur plus-value arrondis (art. 150)', () => {
    expect(arrondi150(1250)).toBe(1300); expect(arrondi150(1249.4)).toBe(1200);
    expect(irppForfaitPE(12_345_678, 'vente').impot).toBe(123_500);
    expect(MODULE_PV84.calculer({ nature: 'titres', prixCession: 1000, prixAcquisition: 500, retenueDeclaree: 0 }, ctx('2026-03', '2026-06-01')).chefs[0].echeance).toBe('2026-04-15');
  });
});

describe('Procédure', () => {
  const d = (p: object) => controlerProcedure({ ...nouveauDossier(), ...p } as any, { observations: 20, rappelAns: 5, inopineMois: 3, ...((PARAM_DEFAUT as any).delais ?? {}) } as any).map((x) => x.texte).join('\n');
  it('droit de reprise compté en exercices : exercice en cours et quatre précédents', () => {
    expect(d({ periodeDebut: '2022-01-01', periodeFin: '2025-12-31', ordreDate: '2026-11-15' })).not.toMatch(/Droit de reprise/);
    expect(d({ periodeDebut: '2021-01-01', periodeFin: '2025-12-31', ordreDate: '2026-02-01' })).toMatch(/depuis 2022/);
  });
  it('fin de période antérieure au début signalée', () => expect(d({ periodeDebut: '2025-01-01', periodeFin: '2024-12-31' })).toMatch(/antérieure à son début/));
  it('l’art. 41 ne vise que l’absence de déclaration', () => expect(CAUSES_TAXATION_OFFICE.join()).not.toMatch(/tardif/));
});

describe('Amortissements, TVA, mines, avis', () => {
  it('coefficients dégressifs de la Loi 23/053 et anciens coefficients', () => {
    expect([4, 5, 10].map((x) => coefficientDegressif(x, COEF_2026))).toEqual([1.5, 2, 2.5]);
    expect([4, 5, 10].map((x) => coefficientDegressif(x))).toEqual([2, 2.5, 3]);
    const p = degressif(1000, 5, false, 1, 0.6, COEF_2026, 'art. 35');
    expect(p[0].dotation).toBe(400); expect(p.reduce((t, a) => t + a.dotation, 0)).toBeCloseTo(1000, 2);
  });
  it('régularisation de TVA : cession avant l’acquisition refusée, date anniversaire comptée juste', () => {
    expect(() => regularisationTVA(100, 'meuble', '2026-05-01', '2025-05-01')).toThrow();
    expect(regularisationTVA(100, 'meuble', '2024-05-01', '2026-05-01').ecoulees).toBe(2);
    expect(regularisationTVA(100, 'meuble', '2024-05-01', '2026-05-02').ecoulees).toBe(3);
  });
  it('mines : supplément en USD converti en FC, sinon non porté dans l’avis', () => {
    const v = { devise: 'USD', deposee: true, dividendes: 1000, imRetenu: 0 };
    const sans = MODULE_MINIER.calculer(v, ctx('2025', '2026-06-01')).chefs.find((c) => c.impot.startsWith('Impôt mobilier'))!;
    expect(sans.aConvertir).toBe('USD');
    const avec = MODULE_MINIER.calculer({ ...v, change: 2300 }, ctx('2025', '2026-06-01')).chefs.find((c) => c.impot.startsWith('Impôt mobilier'))!;
    expect(avec.montant).toBe(230_000); expect(avec.aConvertir).toBeUndefined();
    expect(IMPOTS.some((i) => i.id === avec.impot)).toBe(true);
  });
  it('les impôts miniers ne sont proposés que si le dossier en contient', () => {
    expect(impotsPour('OL69').some((i) => i.minier)).toBe(false);
    expect(impotsPour('OL69', ['IBP minier']).some((i) => i.minier)).toBe(true);
  });
  it('pourcentages écrits à la française', () => expect([0.02, 0.035, 1 / 3, 0.3].map(pctCourt)).toEqual(['2 %', '3,5 %', '33,33 %', '30 %']));
});

describe('Calculateurs', () => {
  it('IBP : pertes à 60 % ; IS : sans plafond', () => {
    const v = { A: 1000, pertes: 900, ca: 0, paye: 0 };
    expect(val(calc('ibp.base', v), 'Pertes')).toBe(600);
    expect(val(calc('ibp.base', { ...v, reg: 'is' }), 'Pertes')).toBe(900);
  });
  it('IRPP mensuel avec personnes à charge', () => {
    const a = irppAnnuel(12_000_000, 2);
    expect(val(calc('ipr.bareme', { base: 1_000_000, per: 'mensuel', reg: 'irpp', pers: 2 }), 'Impôt dû')).toBe(arrondi150(a.impot / 12));
  });
  it('prorata supérieur à 100 % refusé ; amortissement 2026', () => {
    expect(calc('tva.prorata', { imp: 200, tot: 100 }).alertes![0].niveau).toBe('erreur');
    expect(calc('amort', { val: 1000, duree: 5, meth: 'deg', reg: 'loi' }).table!.rows[0][2]).toBe(400);
  });
  it('immeuble reçu à titre gratuit : travaux 15 %, pas de 10 % de frais', () => {
    const r = calc('irpp.pv84', { pc: 1000, pa: 500, nat: 'immgratuit' });
    expect(val(r, 'Frais')).toBe(0); expect(val(r, 'Travaux')).toBe(75);
  });
});
