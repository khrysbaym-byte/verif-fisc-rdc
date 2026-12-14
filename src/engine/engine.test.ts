import { describe, it, expect } from 'vitest';
import { calculIPR, seuilPlafond, logementExcedent, baremeMensuel, impotProgressif, netVersBrut, liquiderSalaire, transportLegal } from './ipr';
import { caParCompteClient, caParTresorerie, rapprochementPrestations, analyseDetteTVA, caEludeParStock, caParStructurePrix, coherenceStockProduits } from './ca';
import { moisRetardAssiette, moisRetardMoratoire, interetRetard, penaliteProrata, recapitulatif, estRecidive } from './penalites';
import { consequencesBenefice, imSurReintegration, imQuotePartNonActifs, ibppeLigne, imRedevances, acomptesIS } from './impots';
import { regularisationTVA, calculDeclTVA, consequencesTVA } from './tva';
import { degressif, lineaire, coefficientDegressif } from './amort';
import { cafgAdditive, cafgSoustractive } from './csp';
import { controlerBalance, parseCSV, lignesVersBalance } from './balance';

const near = (a: number, b: number, tol = 0.01) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);
const v = (lignes: { code: string; valeur: number }[], code: string) => lignes.find((l) => l.code === code)!.valeur;

describe('IPR – barème (série C, onglet BAREME IPR ; DGI IS-IRPP)', () => {
  it('barème mensuel = annuel / 12', () => {
    const b = baremeMensuel();
    expect(b[0].a).toBe(162_000);
    expect(b[1].a).toBe(1_800_000);
    expect(b[2].a).toBe(3_600_000);
  });
  it('IPR cumulé à 3 600 000 FC/mois = 790 560', () => {
    near(impotProgressif(3_600_000, baremeMensuel()), 790_560);
  });
  it('cas série C : net 4 500 000 → brut /96,5 % ; QPO 5 % ; IPR ≈ 1 122 580,73', () => {
    const brut = netVersBrut(4_500_000, 0.035);
    const base = brut - brut * 0.05;
    near(calculIPR(base).impot, 1_122_580.73, 1);
  });
  it('cas série C : net 3 000 000 → IPR ≈ 596 569,91', () => {
    const brut = 3_000_000 / 0.965;
    near(calculIPR(brut * 0.95).impot, 596_569.91, 1);
  });
  it('plafond de 30 % : seuil exact 6 494 400 (écart avec 6.945.000 du cours)', () => {
    near(seuilPlafond(), 6_494_400);
    const r = calculIPR(10_000_000);
    expect(r.plafonne).toBe(true);
    near(r.impot, 3_000_000);
    expect(calculIPR(6_000_000).plafonne).toBe(false);
  });
  it('corrigé série A – expatrié : brut 28 102 000 ; CNSS 983 570 ; IER 7 025 500 ; IPR 8 135 529', () => {
    const transportExc = 1_990_000 - transportLegal(1000);
    expect(transportExc).toBe(1_834_000);
    const r = liquiderSalaire({ brutImposable: 23_880_000, logement: 9_552_000, transportExcedent: transportExc, expatrie: true }, { qpo: 0.035, plafond: 0.3, iere: 0.25 });
    expect(r.logementImposable).toBe(2_388_000);
    expect(r.brutRetenu).toBe(28_102_000);
    expect(r.qpo).toBe(983_570);
    expect(r.baseIPR).toBe(27_118_430);
    expect(r.iere).toBe(7_025_500);
    near(r.ipr.impot, 8_135_529);
    expect(r.ipr.plafonne).toBe(true);
  });
  it('logement : 35 000 − 80 000 × 30 % = 11 000 (annexe 1)', () => {
    expect(logementExcedent(35_000, 80_000)).toBe(11_000);
  });
});

describe('Reconstitution du chiffre d’affaires', () => {
  it('compte client : formules C, E, H, I, K', () => {
    const l = caParCompteClient({ a: 1160, b: 0, D: 0, f: 160, g: 0, j: 900 });
    expect(v(l, 'H')).toBe(1000);
    expect(v(l, 'K')).toBe(100);
  });
  it('trésorerie : D, G, I, L, M, O', () => {
    const l = caParTresorerie({ a: 2000, b: 300, c: 540, e: 100, f: 100, H: 0, j: 160, k: 0, n: 950 });
    expect(v(l, 'D')).toBe(1160);
    expect(v(l, 'L')).toBe(1000);
    expect(v(l, 'O')).toBe(50);
  });
  it('série A corrigé : discordance TVA/IBP prestations = 1 350 000', () => {
    const l = rapprochementPrestations({ A: 4_000_000, taux: 0.16, D: 3_800_000, E: 3_400_000, F: 970_000, G: 2_500_000, I: 4_500_000, J: 720_000 });
    expect(v(l, 'H')).toBe(6_570_000);
    expect(v(l, 'L')).toBe(1_350_000);
  });
  it('corrigé série A – dette TVA : écart 550 500', () => {
    const l = analyseDetteTVA({ A: 650_500, soldeClients: 3_987_500, D: 650_000 });
    expect(v(l, 'B')).toBe(550_000);
    expect(v(l, 'E')).toBe(550_500);
  });
  it('dette TVA : B = solde client / 116 × 16', () => {
    const l = analyseDetteTVA({ A: 0, soldeClients: 116_000, D: 10_000 });
    expect(v(l, 'B')).toBe(16_000);
    expect(v(l, 'E')).toBe(6_000);
  });
  it('annexe 1 : stock éludé 5 000 × 22 % → marge 1 100, CA éludé 6 100', () => {
    const r = caEludeParStock(5_000, 0.22);
    expect(r.margeEludee).toBe(1_100);
    expect(r.caElude).toBe(6_100);
  });
  it('corrigé série D : CA reconstitué 30 208 695 258,36 ; éludé 14 978 189 719,36', () => {
    const l = caParStructurePrix({ A: 5_863_159_229, B: 135_684_740.95, C: 1_032_621_499.7, E: 5.3261, G: 58_462_725.7, H: 1_749_864_045.2, I: 1.2201, caDeclare: 15_230_505_539 });
    near(v(l, 'D'), 4_966_222_470.25);
    near(v(l, 'J'), 24_759_196_179.3, 1);
    near(v(l, 'K'), 30_208_695_258.36, 1);
    near(v(l, 'elude'), 14_978_189_719.36, 1);
  });
  it('cohérence stock produits finis', () => {
    expect(v(coherenceStockProduits({ A: 100, B: 50, C: 30, E: 100 }), 'F')).toBe(20);
  });
});

describe('Corrigé série D – conséquences financières complètes', () => {
  const elude = 14_978_189_719.36;
  it('IBP 30 % : base 15 378 444 719,36 ; impôt 4 613 533 415,81 ; supplément 4 461 228 360,42', () => {
    const r = consequencesBenefice({ baseDeclaree: 400_255_000, reintegrations: [{ libelle: 'CA éludé', montant: elude }], deductions: [], taux: 0.3, impotPaye: 152_305_055.39 });
    near(r.D, 15_378_444_719.36);
    near(r.impotDu, 4_613_533_415.81);
    near(r.supplement, 4_461_228_360.42);
  });
  it('IM : base 70 % = 10 484 732 803,55 ; IM 20 % = 2 096 946 560,71', () => {
    const r = imSurReintegration(elude);
    near(r.base, 10_484_732_803.55);
    near(r.impot, 2_096_946_560.71);
  });
  it('TVA due = 2 396 510 355,10', () => {
    near(consequencesTVA({ baseReconstituee: 30_208_695_258.36, baseDeclaree: 15_230_505_539 }).due, 2_396_510_355.1);
  });
  it('intérêts : IBP mai 2021→août 2022 = 16 mois (32 %) ; IM/TVA fév. 2021→août 2022 = 19 mois (38 %)', () => {
    expect(moisRetardAssiette('2021-04-30', '2022-08-25')).toBe(16);
    expect(moisRetardAssiette('2021-01-15', '2022-08-25')).toBe(19);
    near(interetRetard(4_461_228_360.42, 16).montant, 1_427_593_075.33);
    near(interetRetard(2_096_946_560.71, 19).montant, 796_839_693.07);
    near(interetRetard(2_396_510_355.1, 19).montant, 910_673_934.94);
  });
  it('plafond de 50 % des intérêts', () => {
    const r = interetRetard(100, 40);
    expect(r.taux).toBe(0.5);
    expect(r.plafonne).toBe(true);
  });
  it('majorations et récapitulatif (total 14 509 813 003,03)', () => {
    const ibpMaj = penaliteProrata(4_461_228_360.42, 1, 0, 'contradictoire').total;
    near(ibpMaj, 892_245_672.08);
    const imMaj = penaliteProrata(2_096_946_560.71, 1, 0, 'office').total;
    near(imMaj, 1_048_473_280.36);
    const tvaMaj = penaliteProrata(2_396_510_355.1, 1, 0, 'contradictoire').total;
    near(tvaMaj, 479_302_071.02);
    const rec = recapitulatif([
      { impot: 'IBP', principal: 4_461_228_360.42, penalites: ibpMaj + 1_427_593_075.33 },
      { impot: 'IM', principal: 2_096_946_560.71, penalites: imMaj + 796_839_693.07 },
      { impot: 'TVA', principal: 2_396_510_355.1, penalites: tvaMaj + 910_673_934.94 },
    ]);
    near(rec.total.total, 14_509_813_003.03, 0.05);
    near(rec.total.tresor, 11_732_249_139.63, 0.05);
    near(rec.total.dgi, 2_777_563_863.4, 0.05);
  });
});

describe('Pénalités', () => {
  it('prorata 1re infraction / récidive (diapo 20)', () => {
    const r = penaliteProrata(1000, 600, 400, 'contradictoire');
    expect(r.premiere).toBe(120);
    expect(r.recidive).toBe(160);
  });
  it('récidive : 2 ans (annuel), 6 mois (mensuel)', () => {
    expect(estRecidive('2023-01-10', '2024-12-01', 'annuel')).toBe(true);
    expect(estRecidive('2023-01-10', '2025-03-01', 'annuel')).toBe(false);
    expect(estRecidive('2024-01-10', '2024-08-01', 'mensuel')).toBe(false);
  });
  it('intérêt moratoire art. 91 : mois de l’échéance compté', () => {
    expect(moisRetardMoratoire('2024-01-15', '2024-03-02')).toBe(3);
  });
});

describe('IM, IBPPE, IS', () => {
  it('annexe 1 : 6 100 × 55 % = 3 355', () => {
    expect(imQuotePartNonActifs(6_100, 0.55).base).toBe(3_355);
  });
  it('corrigé série A – IBPPE 14 % sur 116 000 net = 18 883,72', () => {
    expect(ibppeLigne(116_000, 0).impot).toBe(18_883.72);
  });
  it('redevances : 20 % sur 70 %', () => {
    expect(imRedevances(1000).impot).toBe(140);
  });
  it('annexe 1 IBPPE : 15 000→17 441,86 ; 10 000→11 627,91 ; 5 000→5 813,95 ; total écarts 11 883,72', () => {
    const l = [ibppeLigne(15_000, 10_000), ibppeLigne(10_000, 10_000), ibppeLigne(5_000, 3_000)];
    expect(l[0].brut).toBe(17_441.86);
    expect(l[1].brut).toBe(11_627.91);
    expect(l[2].brut).toBe(5_813.95);
    near(l.reduce((s, x) => s + x.ecart, 0), 11_883.72);
  });
  it('IS : minimum 1 % du CA en cas de perte', () => {
    const r = consequencesBenefice({ baseDeclaree: -500, reintegrations: [], deductions: [], taux: 0.3, chiffreAffaires: 100_000, tauxMinimum: 0.01, impotPaye: 0 });
    expect(r.impotDu).toBe(1_000);
    expect(r.minimumApplique).toBe(true);
  });
  it('acomptes 30/30/20', () => {
    expect(acomptesIS(1000).map((a) => a.montant)).toEqual([300, 300, 200]);
  });
  it('imputation des pertes plafonnée à 60 %', () => {
    const r = consequencesBenefice({ baseDeclaree: 1000, reintegrations: [], deductions: [], taux: 0.3, impotPaye: 0, pertesReportables: 5000 });
    expect(r.imputationPertes).toBe(600);
    expect(r.D).toBe(400);
  });
});

describe('TVA', () => {
  it('annexe 1 : régularisation 16 000 × 3/5 = 9 600 (acquis 02/01/N-1, cédé 06/06/N)', () => {
    const r = regularisationTVA(16_000, 'meuble', '2023-01-02', '2024-06-06');
    expect(r.ecoulees).toBe(2);
    expect(r.montant).toBe(9_600);
  });
  it('déclaration : b9 + d10 + h18 − g17 − h20 − b5', () => {
    expect(calculDeclTVA({ b5: 0, b9: 1600, d10: 100, g17: 800, h18: 50, h20: 0, i24: 0 }).aVerser).toBe(950);
    expect(calculDeclTVA({ b5: 0, b9: 100, d10: 0, g17: 300, h18: 0, h20: 0, i24: 50 }).creditReportable).toBe(150);
  });
});

describe('Amortissements (Contrôle sur place 2)', () => {
  it('coefficients : 4 ans→2 ; 5-6→2,5 ; >6→3', () => {
    expect(coefficientDegressif(4)).toBe(2);
    expect(coefficientDegressif(5)).toBe(2.5);
    expect(coefficientDegressif(8)).toBe(3);
    expect(coefficientDegressif(3)).toBeNull();
  });
  it('corrigé série A – dégressif 10 000, 5 ans, mise en service juillet : 2 500 ; 3 750 ; 1 875 ; 937,5 ; 625 ; 312,5', () => {
    const t = degressif(10_000, 5, false, 7);
    expect(t.map((x) => x.dotation)).toEqual([2_500, 3_750, 1_875, 937.5, 625, 312.5]);
  });
  it('exceptionnel 10 000 sur 5 ans : 60 % puis 50 % (20 % × 2,5) sur VNC', () => {
    const t = degressif(10_000, 5, true);
    expect(t[0].dotation).toBe(6_000);
    expect(t[1].dotation).toBe(2_000);
    near(t[t.length - 1].vnc, 0);
  });
  it('linéaire avec prorata au 1er du mois de mise en service', () => {
    const t = lineaire(1200, 4, 7);
    expect(t[0].dotation).toBe(150);
    near(t.reduce((s, x) => s + x.dotation, 0), 1200);
  });
});

describe('CAFG', () => {
  it('soustractive', () => {
    expect(cafgSoustractive({ resultatNet: 100, c82: 30, c81: 10, c68: 50, c69: 5, c79: 15 })).toBe(120);
  });
  it('additive', () => {
    expect(cafgAdditive({ ebe: 200, c781: 0, c77: 10, c787: 0, c84: 5, c88: 0, c67: 20, c83: 0, c87: 0, c89: 30 })).toBe(165);
  });
});

describe('Balance', () => {
  const csv = 'Compte;Intitulé;SI Débit;SI Crédit;Mvt Débit;Mvt Crédit;SF Débit;SF Crédit\n' +
    '101;Capital;0;1000;0;0;0;1000\n521;Banque;1000;0;500;200;1300;0\n571;Caisse;0;0;100;150;0;50\n701;Ventes;0;0;0;400;0;400\n580;Virements internes;0;0;150;0;150;0\n';
  it('lit le CSV et détecte caisse créditrice et 580 non soldé', () => {
    const { comptes } = lignesVersBalance(parseCSV(csv));
    expect(comptes.length).toBe(5);
    const { anomalies } = controlerBalance(comptes);
    expect(anomalies.some((a) => a.compte === '571')).toBe(true);
    expect(anomalies.some((a) => a.compte === '580')).toBe(true);
    expect(anomalies.some((a) => a.message.startsWith('Mouvements déséquilibrés'))).toBe(false);
  });
});
