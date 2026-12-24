// Gabarits v7 : cas de calcul aléatoires branchés sur les moteurs ajoutés en v7 (réintégrations IS de la Loi 23/053,
// IRPP au régime réel, plus-values art. 84, mère-fille art. 76, contrôle minier). Les données changent à chaque tirage ;
// la réponse attendue est TOUJOURS produite par le moteur de l'application. Difficulté croissante :
// N1 une formule et montants ronds ; N2 2-3 étapes avec plafond ; N3 montants non ronds, données parasites, règle datée ;
// N4 dossier enchaîné (base → impôt → écart → droits) avec pièges légaux.
import { fmt, r2 } from '../../engine/num';
import { TAUX } from '../rates';
import { MODULE_IS } from '../../engine/is';
import { MODULE_IRPP_REEL } from '../../engine/irpp';
import { MODULE_PV84, basePlusValue, imputationMereFille } from '../../engine/plusValues';
import { MODULE_MINIER } from '../../engine/moduleMinier';
import { penaliteDOV, CATEGORIES_REDEVANCE } from '../../engine/minier';
import type { Contexte, Resultat } from '../../engine/controle';
import { choisir, entier, type Alea } from './alea';
import { VALIDEE, type Fiche, type Formule, type Lettre, type Niveau } from './types';
import type { Gabarit } from './gabarits';

function tx(id: string): number {
  const t = TAUX.find((x) => x.id === id);
  if (!t) throw new Error('Taux inconnu : ' + id);
  return t.valeur;
}
const F = (x: number) => fmt(x, Number.isInteger(x) ? 0 : 2);
const P = (x: number) => fmt(x * 100, 2).replace(/,00$/, '') + ' %';
function montant(r: Alea, niveau: Niveau, min: number, max: number): number {
  const pas = niveau === 1 ? 100_000 : niveau === 2 ? 1_000 : 1;
  return entier(r, Math.ceil(min / pas) * pas, Math.max(Math.ceil(min / pas) * pas, Math.floor(max / pas) * pas), pas);
}
const L = (lettre: string, designation: string, valeur: number, base: string, calcul?: string): Lettre => ({ lettre, designation, valeur, base, calcul });
const fiche = (texte: string, source: Fiche['source'], article?: string, version?: string): Fiche => ({ texte, article, version, source, validee: VALIDEE });
const ctx = (periode: string): Contexte => ({ periode, dateControle: '2027-09-15', piecesFournies: new Set(), taux: tx });
const val = (res: Resultat, debut: string): number => Number(res.etapes.find((e) => e.libelle.startsWith(debut))?.resultat ?? 0) || 0;
const lignesCorr = (res: Resultat, filtre: (l: string) => boolean = () => true) =>
  res.etapes.filter((e) => typeof e.resultat === 'number' && filtre(e.libelle)).map((e) => `${e.libelle}${e.valeurs ? ' : ' + e.valeurs : ''} = ${F(Number(e.resultat) || 0)}`);
const FI_LOI = (art: string, loc: string) => fiche('Loi n° 23/053 relative à l’IS et à l’IRPP', { doc: 'LOI23053', loc, art }, art.replace(/^art\. /, ''), 'JO n° spécial du 29/12/2023');

export const GABARITS_V7: Gabarit[] = [
  // ---------------------------------------------------------------- IS 2026 : réintégrations légales
  {
    id: 'is.reint2026', titre: 'IS 2026 : réintégrations légales et bénéfice imposable', matiere: 'is', regime: '2026', niveaux: [2, 3, 4],
    generer: (r, niveau) => {
      const CA = montant(r, niveau, 400_000_000, 15_000_000_000);
      // N4 : un tirage sur trois place le résultat très bas → le minimum de 1 % l'emporte (piège)
      const piegeMin = niveau === 4 && r() < 0.34;
      const RC = piegeMin ? montant(r, niveau, CA * 0.001, CA * 0.008) : montant(r, niveau, CA * 0.02, CA * 0.12);
      const v: Record<string, unknown> = { deposee: true, caDeclare: CA, caComptable: CA, resultatComptable: RC };
      const don: string[] = [`CA HT ${F(CA)}`, `résultat comptable avant impôt ${F(RC)}`];
      const lettres: Lettre[] = [L('RC', 'Résultat comptable avant impôt', RC, 'Art. 9 Loi 23/053')];
      const amendes = montant(r, niveau, 1_000_000, CA * 0.005); v['r.amendes'] = amendes;
      don.push(`amendes et pénalités fiscales passées en charges ${F(amendes)}`); lettres.push(L('Am', 'Amendes et pénalités (non déductibles)', amendes, 'Art. 50, 3° Loi 23/053 (JO p. 24)'));
      const isCh = montant(r, niveau, 1_000_000, CA * 0.004); v['r.isComptabilise'] = isCh;
      don.push(`IS de l’exercice précédent comptabilisé en charges ${F(isCh)}`); lettres.push(L('ISc', 'IS comptabilisé en charges (non déductible)', isCh, 'Art. 45 Loi 23/053 (JO p. 22)'));
      if (niveau >= 3) {
        const etnc = montant(r, niveau, 1_000_000, CA * 0.01); v['r.etnc'] = etnc;
        don.push(`honoraires versés à une société établie dans un État non coopératif ${F(etnc)}`); lettres.push(L('ETNC', 'Sommes versées à un ETNC (non déductibles)', etnc, 'Art. 48 Loi 23/053 (JO p. 23)'));
        const cad = montant(r, niveau, 1_000_000, CA * 0.005); v.cadeaux = cad;
        don.push(`cadeaux et objets publicitaires ${F(cad)}`); lettres.push(L('Cad', 'Cadeaux : déductibles dans la limite de 2 ‰ du CA HT', cad, 'Art. 49, 1° (JO p. 23)'));
        const rep = montant(r, niveau, 1_000_000, CA * 0.006); v.representation = rep;
        don.push(`frais de représentation ${F(rep)}`); lettres.push(L('Rep', 'Représentation : déductible à 60 %', rep, 'Art. 49, 2° (JO p. 23)'));
        const rdBase = montant(r, niveau, 10_000_000, CA * 0.02);
        const rdDed = montant(r, niveau, rdBase * 0.3, rdBase); v.rdBase = rdBase; v.rdDeduite = rdDed;
        don.push(`dépenses de R&D des quatre exercices précédents ${F(rdBase)}, dont ${F(rdDed)} déduits en 2026`); lettres.push(L('R&D', 'R&D : amortie à 25 % l’an sur 4 exercices', rdDed, 'Art. 49, 6° (JO p. 23)'));
        // données parasites (sans incidence)
        don.push(`capital social ${F(montant(r, niveau, 10_000_000, 2_000_000_000))} (sans incidence)`);
        don.push(`dotation aux amortissements linéaires régulière ${F(montant(r, niveau, 1_000_000, CA * 0.03))} (sans incidence)`);
      }
      if (niveau === 4) {
        const p1 = montant(r, 4, 1_000_000, CA * 0.02), p2 = montant(r, 4, 1_000_000, CA * 0.02);
        v.pertes = [{ exercice: 2022, montant: p1 }, { exercice: 2025, montant: p2 }];
        don.push(`pertes reportées : ${F(p1)} (2022) et ${F(p2)} (2025)`);
        lettres.push(L('Pertes', 'Pertes imputables jusqu’au 3e exercice suivant', p2, 'Art. 51 : la perte 2022 n’est plus imputable en 2026'));
      }
      const decl = montant(r, niveau, CA * 0.002, CA * 0.012); v.impotDeclare = decl;
      const res = MODULE_IS.calculer(v as never, ctx('2026'));
      const avant = val(res, 'Résultat fiscal avant');
      const bni = val(res, 'Bénéfice net imposable');
      const isDu = val(res, 'IS dû');
      const fi = FI_LOI('art. 45, 48, 49, 50, 51, 56, 57', 'p. 22-26');
      const corr = lignesCorr(res, (l) => !/acompte|Solde/i.test(l));
      if (niveau === 2) {
        const f: Formule = { expression: 'RF = RC + Am + ISc', lettres: [...lettres, L('RF', 'Résultat fiscal', avant, 'Calcul (moteur IS)', 'RC + Am + ISc')] };
        return { titre: 'Réintégrations IS (art. 45 et 50)', enonce: `Exercice 2026. ${don.join(' ; ')}. Résultat fiscal après réintégrations ?`, reponse: avant, formule: f, correction: corr.filter((c) => /Résultat|Réintégration/.test(c)), fiche: fi };
      }
      const fBni: Formule = { expression: 'BNI = RC + réintégrations totales + excédents des plafonds − pertes imputables', lettres: [...lettres, L('BNI', 'Bénéfice net imposable', bni, 'Calcul (moteur IS)')] };
      if (niveau === 3) return { titre: 'Bénéfice imposable IS 2026 (réintégrations)', enonce: `Exercice 2026. ${don.join(' ; ')}. Bénéfice net imposable ?`, reponse: bni, formule: fBni, correction: corr, fiche: fi };
      const fIs: Formule = { expression: 'IS = max(BNI × 30 %, CA × 1 %), arrondi', lettres: [L('BNI', 'Étape 1', bni, 'Étape 1'), L('30 %', 'Taux', tx('is.taux'), 'Art. 56'), L('CA', 'CA HT', CA, 'Énoncé'), L('1 %', 'Minimum', tx('is.minimum'), 'Art. 57'), L('IS', 'IS dû', isDu, 'Art. 150 : arrondi', 'max(BNI × 30 %, CA × 1 %)')] };
      const ecart = r2(isDu - decl);
      return { titre: 'Dossier IS 2026 : réintégrations, IS et redressement', enonce: `Exercice 2026. ${don.join(' ; ')}. IS déclaré : ${F(decl)}.`, etapes: [
        { question: 'Bénéfice net imposable ?', reponse: bni, formule: fBni, correction: corr.filter((c) => !/^IS|minimum/i.test(c)) },
        { question: 'IS dû (le plus élevé de l’impôt au taux et du minimum, arrondi) ?', reponse: isDu, formule: fIs, correction: [...corr.filter((c) => /^IS|minimum/i.test(c)), ...(piegeMin ? ['Piège : le minimum de 1 % du CA dépasse l’impôt au taux.'] : [])] },
        { question: 'Supplément d’IS (dû − déclaré) ?', reponse: ecart, formule: { expression: 'S = IS dû − IS déclaré', lettres: [L('IS', 'IS dû (étape 2)', isDu, 'Étape 2'), L('D', 'IS déclaré', decl, 'Énoncé'), L('S', 'Supplément', ecart, 'Loi 004/2003 art. 36-37 (rectification)', 'IS − D')] }, correction: [`S = ${F(isDu)} − ${F(decl)} = ${F(ecart)}`] },
      ], correction: [], fiche: fi };
    },
  },
  // ---------------------------------------------------------------- IS : report déficitaire (art. 51-52)
  {
    id: 'is.pertes', titre: 'IS : pertes imputables (art. 51-52)', matiere: 'is', regime: '2026', niveaux: [3, 4],
    generer: (r, niveau) => {
      const CA = montant(r, niveau, 300_000_000, 8_000_000_000);
      const RC = montant(r, niveau, CA * 0.03, CA * 0.15);
      const ans = niveau === 4 ? [2022, 2023, 2024, 2025] : [2022, 2023, 2025];
      const pertes = ans.map((e) => ({ exercice: e, montant: montant(r, niveau, RC * 0.05, RC * 0.5), nonDeclaree: false, etranger: false }));
      const i = entier(r, 1, pertes.length - 1);
      if (r() < 0.5) pertes[i].nonDeclaree = true; else pertes[i].etranger = true;
      const chg = niveau === 4 && r() < 0.3;
      const v = { resultatComptable: RC, caComptable: CA, caDeclare: CA, pertes, changementExploitation: chg };
      const res = MODULE_IS.calculer(v as never, ctx('2026'));
      const bni = val(res, 'Bénéfice net imposable');
      const isDu = val(res, 'IS dû');
      const desc = pertes.map((p) => `${F(p.montant)} (${p.exercice}${p.nonDeclaree ? ', déclaration non déposée malgré la mise en demeure' : ''}${p.etranger ? ', perte d’une succursale exploitée hors RDC' : ''})`).join(' ; ');
      const enonce = `Exercice 2026. CA HT ${F(CA)} ; résultat fiscal avant pertes ${F(RC)} (aucune réintégration). Pertes reportées : ${desc}.${chg ? ' En 2025, la société a changé complètement d’activité.' : ''}`;
      const lettres = [L('RF', 'Résultat fiscal avant pertes', RC, 'Énoncé'), L('3', 'Report jusqu’au 3e exercice suivant', 3, 'Art. 51 al. 1 (JO p. 24)'), L('ND', 'Exercice non déclaré après mise en demeure : perte exclue', 0, 'Art. 51 al. 3'), L('Étr', 'Perte d’une entreprise hors RDC : exclue', 0, 'Art. 51 al. 4'), L('Chg', 'Changement d’activité : aucun report', chg ? 1 : 0, 'Art. 52, 1° (JO p. 25)'), L('BNI', 'Bénéfice net imposable', bni, 'Calcul (moteur IS)', 'RF − pertes imputables')];
      const f: Formule = { expression: 'BNI = RF − pertes imputables (ordre chronologique, conditions des art. 51-52)', lettres };
      const corr = lignesCorr(res, (l) => /^Perte|Bénéfice net/.test(l));
      const fi = FI_LOI('art. 51 et 52', 'p. 24-25');
      if (niveau === 3) return { titre: 'Pertes imputables', enonce: enonce + ' Bénéfice net imposable ?', reponse: bni, formule: f, correction: corr, fiche: fi };
      return { titre: 'Dossier pertes et IS', enonce, etapes: [
        { question: 'Bénéfice net imposable ?', reponse: bni, formule: f, correction: corr },
        { question: 'IS dû (arrondi) ?', reponse: isDu, formule: { expression: 'IS = max(BNI × 30 %, CA × 1 %)', lettres: [L('BNI', 'Étape 1', bni, 'Étape 1'), L('CA', 'CA HT', CA, 'Énoncé'), L('IS', 'IS dû', isDu, 'Art. 56, 57, 150', 'max(BNI × 30 %, CA × 1 %)')] }, correction: lignesCorr(res, (l) => /^IS|minimum/i.test(l)) },
      ], correction: [], fiche: fi };
    },
  },
  // ---------------------------------------------------------------- IS : comptes courants d'associés (art. 40)
  {
    id: 'is.associes', titre: 'IS : intérêts des comptes courants d’associés (art. 40)', matiere: 'is', regime: '2026', niveaux: [3, 4],
    generer: (r, niveau) => {
      const avances = montant(r, niveau, 50_000_000, 3_000_000_000);
      const tBCC = choisir(r, [0.15, 0.2, 0.25]);
      const tPaye = r2(tBCC + choisir(r, [-0.01, 0.02, 0.04, 0.06]));
      const ia = r2(avances * tPaye);
      const conv = niveau === 3 ? r() < 0.8 : r() < 0.85;
      const capLib = r() < 0.85;
      const v: Record<string, unknown> = { resultatComptable: 0, caComptable: 1, interetsAssocies: ia, avancesAssocies: avances, tauxBCC: tBCC, conventionAssocies: conv, capitalLibere: capLib };
      let txtDir = '';
      if (niveau === 4) {
        const cap = montant(r, 4, avances * 0.2, avances * 1.2);
        const dir = montant(r, 4, avances * 0.3, avances);
        v.capitalLibereMontant = cap; v.avancesDirigeants = dir;
        txtDir = ` Dont avances des associés dirigeants : ${F(dir)} ; capital social libéré : ${F(cap)}.`;
      }
      const res = MODULE_IS.calculer(v as never, ctx('2026'));
      const x = val(res, 'Intérêts des comptes d’associés');
      const enonce = `Exercice 2026. Avances des associés (moyenne) : ${F(avances)}, rémunérées à ${P(tPaye)} ; intérêts comptabilisés : ${F(ia)}. Taux des avances de la BCC : ${P(tBCC)}. Convention écrite et enregistrée : ${conv ? 'oui' : 'non'} ; capital entièrement libéré : ${capLib ? 'oui' : 'non'}.${txtDir} Intérêts à réintégrer ?`;
      return { titre: 'Comptes courants d’associés', enonce, reponse: x,
        formule: { expression: 'si convention et capital libéré : admis = min(I, A × (BCC + 2 pts)) [moins la part des dirigeants si leurs avances > capital libéré] ; sinon admis = 0 ; R = I − admis', lettres: [L('A', 'Avances des associés', avances, 'Énoncé'), L('I', 'Intérêts comptabilisés', ia, 'Énoncé'), L('BCC', 'Taux des avances BCC', tBCC, 'Art. 40 al. 1 (JO p. 21)'), L('2 pts', 'Majoration', tx('is.int.associes'), 'Art. 40 al. 1 : BCC + 2 points'), ...(niveau === 4 ? [L('Dir', 'Avances des dirigeants > capital libéré : intérêts afférents non déductibles', Number(v.avancesDirigeants), 'Art. 40 al. 2 (lecture littérale)')] : []), L('R', 'Intérêts à réintégrer', x, 'Calcul (moteur IS)', 'I − admis')] },
        correction: lignesCorr(res, (l) => /associés/.test(l)).concat(res.manquements.filter((m) => m.id === 'is.v7.reint').map((m) => m.droit)), fiche: FI_LOI('art. 40', 'p. 21') };
    },
  },
  // ---------------------------------------------------------------- IRPP au régime réel
  {
    id: 'irpp.reel', titre: 'IRPP au régime réel : bénéfice, revenu global et impôt', matiere: 'irpp', regime: '2026', niveaux: [2, 3, 4],
    generer: (r, niveau) => {
      const CA = montant(r, niveau, 320_000_000, 2_000_000_000);
      const piegeMin = niveau === 4 && r() < 0.34;
      const RC = piegeMin ? montant(r, niveau, 2_000_000, CA * 0.01) : montant(r, niveau, 10_000_000, 120_000_000);
      const mixtes = montant(r, niveau, 1_000_000, 12_000_000);
      const revAnt = montant(r, niveau, 10_000_000, 100_000_000);
      const cot = montant(r, niveau, 1_000_000, revAnt * 0.35);
      const v: Record<string, unknown> = { deposee: true, ca: CA, resultatComptable: RC, mixtes, cotisationsPrev: cot, revenusAnterieurs: revAnt };
      const don = [`CA HT ${F(CA)}`, `résultat comptable de l’exploitation ${F(RC)}`, `dépenses mixtes non ventilées passées en charges ${F(mixtes)}`, `versements pour pension et assurance maladie ${F(cot)}`, `revenus de la catégorie imposés en 2025 ${F(revAnt)}`];
      const lettres: Lettre[] = [L('RC', 'Résultat comptable', RC, 'Art. 89 : règles de l’IS'), L('Mx', 'Dépenses mixtes non ventilées : 50 % retenus', mixtes, 'Art. 89 al. 4 (JO p. 34)'), L('Cot', 'Pension, maladie : plafond 20 % des revenus imposés l’année antérieure', cot, 'Art. 90, 1° (JO p. 34)'), L('Ra', 'Revenus imposés l’année antérieure', revAnt, 'Art. 90, 1°')];
      if (niveau >= 3) {
        const autres = montant(r, niveau, 0, 40_000_000); v.autresRevenus = autres;
        const ass = montant(r, niveau, 500_000, 10_000_000); v.rentesAssurance = ass;
        const ret = montant(r, niveau, 500_000, 15_000_000); v.retraiteVolontaire = ret;
        const pen = montant(r, niveau, 0, 6_000_000); v.pensionsAlimentaires = pen;
        don.push(`autres revenus nets ${F(autres)}`, `primes d’assurance-vie ${F(ass)}`, `retraite complémentaire volontaire ${F(ret)}`, `pension alimentaire fixée par jugement ${F(pen)}`, `déficit foncier d’un immeuble loué ${F(montant(r, niveau, 1_000_000, 9_000_000))} (à apprécier)`);
        lettres.push(L('Ass', 'Assurance-vie : plafond 5 % du revenu brut', ass, 'Art. 116, 1° (JO p. 39)'), L('Ret', 'Retraite volontaire : plafond 10 % du revenu brut', ret, 'Art. 116, 3°'), L('Pen', 'Pension alimentaire sur décision de justice', pen, 'Art. 116, 2°'), L('DF', 'Déficit foncier : non déductible du revenu global', 0, 'Art. 116 in fine'));
      }
      let pers = 0;
      if (niveau === 4) {
        pers = entier(r, 0, 11); v.personnes = pers;
        const ref = montant(r, 4, 1_000_000, 30_000_000), ac = montant(r, 4, 0, ref * 0.8), retS = montant(r, 4, 0, 3_000_000);
        v.impotReference = ref; v.acomptes = ac; v.retenuesSubies = retS;
        don.push(`${pers} personnes à charge`, `IRPP 2025 (base des acomptes) ${F(ref)}`, `acomptes versés ${F(ac)}`, `retenues à la source subies ${F(retS)}`);
      }
      const res = MODULE_IRPP_REEL.calculer(v as never, ctx('2026'));
      const benef = val(res, 'Bénéfice de la catégorie');
      const rng = val(res, 'Revenu net global');
      const du = val(res, 'IRPP dû');
      const solde = val(res, 'Solde après');
      const fi = FI_LOI('art. 89, 90, 116, 118, 122, 123', 'p. 34-40');
      if (niveau === 2) return { titre: 'Bénéfice au régime réel (IRPP)', enonce: `Entrepreneur individuel au régime réel, exercice 2026. ${don.join(' ; ')}. Bénéfice de la catégorie ?`, reponse: benef,
        formule: { expression: 'B = RC + Mx × 50 % − min(Cot, Ra × 20 %)', lettres: [...lettres, L('B', 'Bénéfice de la catégorie', benef, 'Calcul (moteur IRPP réel)')] }, correction: lignesCorr(res, (l) => /mixtes|rente|Bénéfice de la/.test(l)), fiche: fi };
      const fR: Formule = { expression: 'RNG = B + autres revenus − min(Ass, 5 % RB) − min(Ret, 10 % RB) − Pen ; B = RC + Mx × 50 % − min(Cot, 20 % Ra)', lettres: [...lettres, L('RNG', 'Revenu net global', rng, 'Calcul (moteur IRPP réel)')] };
      if (niveau === 3) return { titre: 'Revenu net global (IRPP réel)', enonce: `Entrepreneur individuel au régime réel, exercice 2026. ${don.join(' ; ')}. Revenu brut imposable : bénéfice + autres revenus. Revenu net global imposable ?`, reponse: rng, formule: fR, correction: lignesCorr(res, (l) => !/IRPP|Impôt|Minimum|Solde|Réduction|Acompte/.test(l)), fiche: fi };
      return { titre: 'Dossier IRPP au régime réel', enonce: `Entrepreneur individuel au régime réel, exercice 2026. ${don.join(' ; ')}. Revenu brut imposable : bénéfice + autres revenus.`, etapes: [
        { question: 'Revenu net global imposable ?', reponse: rng, formule: fR, correction: lignesCorr(res, (l) => !/IRPP|Impôt|Minimum|Solde|Réduction|Acompte/.test(l)) },
        { question: 'IRPP dû (barème, plafond 30 %, famille ≤ 9, minimum 1 % du CA, arrondi) ?', reponse: du, formule: { expression: 'I = max(barème(RNG) plafonné − réduction famille, 1 % × CA), arrondi', lettres: [L('RNG', 'Étape 1', rng, 'Étape 1'), L('nb', 'Personnes retenues (9 au plus)', Math.min(pers, 9), 'Art. 123'), L('CA', 'CA HT', CA, 'Art. 122 : minimum 1 %'), L('I', 'IRPP dû', du, 'Art. 118, 122, 123, 150')] }, correction: [...lignesCorr(res, (l) => /Impôt|Réduction|Minimum|IRPP dû/.test(l)), ...(piegeMin ? ['Piège : le minimum de 1 % du CA dépasse l’impôt au barème.'] : []), ...(pers > 9 ? ['Piège : 9 personnes à charge au plus (art. 123).'] : [])] },
        { question: 'Solde à payer après retenues subies et acomptes ?', reponse: solde, formule: { expression: 'S = I − retenues (art. 121) − acomptes', lettres: [L('I', 'IRPP dû (étape 2)', du, 'Étape 2'), L('Rt', 'Retenues subies', Number(v.retenuesSubies), 'Art. 121 (JO p. 40)'), L('Ac', 'Acomptes versés', Number(v.acomptes), 'Art. 57 bis Loi 004/2003 (LF 25/060 art. 31)'), L('S', 'Solde', solde, 'Calcul', 'I − Rt − Ac')] }, correction: lignesCorr(res, (l) => /^Solde/.test(l)) },
      ], correction: [], fiche: fi };
    },
  },
  // ---------------------------------------------------------------- Plus-value d'un particulier (art. 83-84)
  {
    id: 'irpp.pv84', titre: 'Plus-value d’un particulier (art. 84) et retenue de 20 %', matiere: 'irpp', regime: '2026', niveaux: [1, 2, 3, 4],
    generer: (r, niveau) => {
      const T = { frais: tx('irpp.pv.frais'), travaux: tx('irpp.pv.travaux'), forfait: tx('irpp.pv.forfait') };
      const fi = FI_LOI('art. 83, 84 et 120', 'p. 33 et 40');
      const pa = montant(r, niveau, 10_000_000, 400_000_000);
      const pc = montant(r, niveau, pa * 1.1, pa * 2.5);
      if (niveau === 1) {
        const fa = montant(r, 1, 100_000, pa * 0.08);
        const res = basePlusValue({ prixCession: pc, prixAcquisition: pa, fraisJustifies: true, fraisAcquisition: fa }, T);
        return { titre: 'Plus-value sur cession de parts', enonce: `Un particulier cède des parts sociales pour ${F(pc)} FC. Il les avait acquises ${F(pa)} FC et justifie ${F(fa)} FC de frais d’acquisition. Plus-value imposable ?`, reponse: res.plusValue,
          formule: { expression: 'PV = PC − (PA + Fa)', lettres: [L('PC', 'Prix de cession', pc, 'Art. 84, 1°'), L('PA', 'Prix d’acquisition', pa, 'Art. 84, 1°'), L('Fa', 'Frais d’acquisition justifiés', fa, 'Art. 84, 3°'), L('PV', 'Plus-value', res.plusValue, 'Calcul', 'PC − (PA + Fa)')] }, correction: [`PV = ${F(pc)} − (${F(pa)} + ${F(fa)}) = ${F(res.plusValue)}`], fiche: fi };
      }
      if (niveau === 2) {
        const res = basePlusValue({ prixCession: pc, prixAcquisition: pa, immobilier: true }, T);
        return { titre: 'Plus-value immobilière : forfaits', enonce: `Un particulier vend un immeuble de rapport ${F(pc)} FC, acheté ${F(pa)} FC. Il ne justifie ni ses frais d’acquisition ni ses travaux d’amélioration. Plus-value imposable ?`, reponse: res.plusValue,
          formule: { expression: 'PV = PC − PA × (1 + 10 % + 15 %)', lettres: [L('PC', 'Prix de cession', pc, 'Art. 84, 1°'), L('PA', 'Prix d’acquisition', pa, 'Art. 84, 1°'), L('10 %', 'Forfait frais d’acquisition', T.frais, 'Art. 84, 3°'), L('15 %', 'Forfait travaux', T.travaux, 'Art. 84, 4°'), L('PV', 'Plus-value', res.plusValue, 'Calcul')] }, correction: [`Frais : ${F(res.frais)} ; travaux : ${F(res.travaux)}`, `PV = ${F(pc)} − ${F(res.acquisition)} = ${F(res.plusValue)}`], fiche: fi };
      }
      if (niveau === 3) {
        const cas = choisir(r, ['inconnu', 'gratuit'] as const);
        const fc = montant(r, 3, 100_000, pc * 0.04);
        const tr = montant(r, 3, 0, pa * 0.3);
        const res = cas === 'inconnu'
          ? basePlusValue({ prixCession: pc, fraisCession: fc, acquisInconnue: true }, T)
          : basePlusValue({ prixCession: pc, fraisCession: fc, prixAcquisition: pa, gratuit: true, immobilier: true, travauxJustifies: true, travaux: tr }, T);
        const enonce = cas === 'inconnu'
          ? `Un particulier vend un terrain à bâtir ${F(pc)} FC (frais de vente : ${F(fc)} FC). Aucun acte ne permet de connaître le prix d’acquisition. Il avait payé l’an dernier ${F(montant(r, 3, 100_000, 3_000_000))} FC de taxe foncière (sans incidence). Plus-value imposable ?`
          : `Un particulier vend ${F(pc)} FC (frais de vente : ${F(fc)} FC) une maison reçue par succession, évaluée ${F(pa)} FC dans la déclaration de succession. Travaux d’agrandissement justifiés : ${F(tr)} FC. Aucun frais d’acquisition justifié. Plus-value imposable ?`;
        return { titre: 'Plus-value : cas particuliers de l’art. 84', enonce, reponse: res.plusValue,
          formule: cas === 'inconnu'
            ? { expression: 'PV = (PC − Fc) − PC × 75 %', lettres: [L('PC', 'Prix de cession', pc, 'Art. 84, 1°'), L('Fc', 'Frais du vendeur', fc, 'Art. 84, 2°'), L('75 %', 'Prix d’acquisition indéterminable', T.forfait, 'Art. 84, 5°'), L('PV', 'Plus-value', res.plusValue, 'Calcul')] }
            : { expression: 'PV = (PC − Fc) − (PA + Tr) [pas de forfait de 10 % pour un bien acquis à titre gratuit]', lettres: [L('PC', 'Prix de cession', pc, 'Art. 84, 1°'), L('Fc', 'Frais du vendeur', fc, 'Art. 84, 2°'), L('PA', 'Valeur de la déclaration de succession', pa, 'Art. 84, 3° (forfait exclu)'), L('Tr', 'Travaux justifiés', tr, 'Art. 84, 4°'), L('PV', 'Plus-value', res.plusValue, 'Calcul')] },
          correction: [`Cession nette = ${F(res.cessionNette)}`, `Acquisition retenue = ${F(res.acquisition)}`, `PV = ${F(res.plusValue)}`], fiche: fi };
      }
      // N4 : dossier ; un tirage sur quatre est une résidence principale exonérée (piège)
      const exo = r() < 0.25;
      const fc = montant(r, 4, 100_000, pc * 0.04);
      const fa = montant(r, 4, 100_000, pa * 0.12);
      const justif = r() < 0.5;
      const dec = montant(r, 4, 0, (pc - pa) * 0.15);
      const v = { nature: exo ? 'residence' : 'immeuble', prixCession: pc, fraisCession: fc, prixAcquisition: pa, fraisJustifies: justif, fraisAcquisition: fa, travauxJustifies: false, retenueDeclaree: dec };
      const res = MODULE_PV84.calculer(v as never, ctx('2026'));
      const pv = exo ? 0 : val(res, 'Plus-value imposable');
      const du = exo ? 0 : val(res, 'Retenue de 20 %');
      const ec = r2(du - dec);
      const enonce = `Cession par un particulier d’un immeuble ${exo ? 'qu’il occupe comme résidence habituelle depuis son acquisition il y a sept ans' : 'donné en location'} : prix ${F(pc)} FC, frais de vente ${F(fc)} FC ; acquis ${F(pa)} FC ; frais d’acquisition ${justif ? `justifiés : ${F(fa)} FC` : 'non justifiés'} ; travaux non justifiés. Retenue déclarée par l’acquéreur : ${F(dec)} FC.`;
      return { titre: 'Dossier plus-value immobilière', enonce, etapes: [
        { question: 'Plus-value imposable ?', reponse: pv, formule: { expression: exo ? 'Résidence principale : exonérée (art. 83, 1°)' : 'PV = (PC − Fc) − (PA + frais [justifiés ou 10 %] + travaux 15 %)', lettres: [L('PC', 'Prix de cession', pc, 'Art. 84, 1°'), L('Fc', 'Frais du vendeur', fc, 'Art. 84, 2°'), L('PA', 'Prix d’acquisition', pa, 'Art. 84, 1°'), L('Exo', 'Exonération de la résidence principale', exo ? 1 : 0, 'Art. 83, 1° (JO p. 33)'), L('PV', 'Plus-value', pv, 'Calcul (moteur plus-values)')] }, correction: exo ? ['Piège : résidence principale occupée plus de cinq ans, plus-value exonérée (art. 83, 1°).'] : lignesCorr(res, (l) => !/Retenue/.test(l)) },
        { question: 'Retenue de 20 % due (arrondie) ?', reponse: du, formule: { expression: 'R = PV × 20 %, arrondi', lettres: [L('PV', 'Étape 1', pv, 'Étape 1'), L('20 %', 'Taux', tx('irpp.pv'), 'Art. 120 (JO p. 40)'), L('R', 'Retenue due', du, 'Art. 150 : arrondi', 'PV × 20 %')] }, correction: [`R = ${F(pv)} × 20 % = ${F(du)}`] },
        { question: 'Supplément de retenue (due − déclarée ; négatif si excédent) ?', reponse: ec, formule: { expression: 'S = R − D', lettres: [L('R', 'Retenue due (étape 2)', du, 'Étape 2'), L('D', 'Retenue déclarée', dec, 'Énoncé'), L('S', 'Supplément', ec, 'Art. 18 ter Loi 004/2003', 'R − D')] }, correction: [`S = ${F(du)} − ${F(dec)} = ${F(ec)}`] },
      ], correction: [], fiche: fi };
    },
  },
  // ---------------------------------------------------------------- RCM : régime mère-fille (art. 76)
  {
    id: 'rcm.merefille', titre: 'Retenue RCM : imputation mère-fille (art. 76)', matiere: 'im', regime: '2026', niveaux: [2, 3],
    generer: (r, niveau) => {
      const div = montant(r, niveau, 10_000_000, 2_000_000_000);
      const due = r2(div * tx('irpp.rcm'));
      const impF = montant(r, niveau, due * 0.1, due * 1.3);
      const part = niveau === 2 ? choisir(r, [0.3, 0.4, 0.51, 0.75]) : choisir(r, [0.1, 0.2, 0.25, 0.3, 0.6]);
      const sieges = niveau === 2 ? true : r() < 0.8;
      const nomin = niveau === 2 ? true : r() < 0.8;
      const res = imputationMereFille({ retenueDue: due, impotFiliales: impF, part, siegesRDC: sieges, nominatifs2ans: nomin, memeExercice: true }, tx('irpp.mere.part'));
      const enonce = `Une SA distribue ${F(div)} FC de dividendes en 2026. Au cours du même exercice, elle a encaissé des dividendes d’une filiale qui ont supporté ${F(impF)} FC d’IRPP. Participation dans la filiale : ${P(part)}.${niveau === 3 ? ` Filiale ${sieges ? 'ayant son siège en RDC' : 'ayant son siège à l’étranger'} ; titres ${nomin ? 'nominatifs, conservés plus de deux ans' : 'cédés huit mois après leur acquisition'}. Capital de la mère : ${F(montant(r, 3, 1e7, 1e10))} FC (sans incidence).` : ' Sièges en RDC ; titres nominatifs conservés plus de deux ans.'} Retenue RCM restant à verser ?`;
      return { titre: 'Régime mère-fille', enonce, reponse: res.solde,
        formule: { expression: 'R = D × 20 % ; si conditions de l’art. 76 réunies : S = R − min(R, IF) ; sinon S = R', lettres: [L('D', 'Dividendes distribués', div, 'Énoncé'), L('20 %', 'Taux RCM', tx('irpp.rcm'), 'Art. 120 (JO p. 40)'), L('IF', 'Impôt supporté par les produits de la filiale', impF, 'Art. 76'), L('25 %', 'Participation minimale', tx('irpp.mere.part'), 'Art. 76 (JO p. 31)'), L('S', 'Retenue restant à verser', res.solde, 'Calcul', res.ok ? 'R − min(R, IF)' : 'R (conditions non réunies)')] },
        correction: [`R = ${F(div)} × 20 % = ${F(due)}`, res.ok ? `Conditions réunies : imputation de ${F(res.imputation)} ; S = ${F(res.solde)}` : `Conditions non réunies (${part < 0.25 ? 'participation < 25 %' : !sieges ? 'siège hors RDC' : 'titres non conservés deux ans'}) : S = ${F(res.solde)}`], fiche: FI_LOI('art. 76 et 120', 'p. 31 et 40') };
    },
  },
  // ---------------------------------------------------------------- Mines : dossier de contrôle (moteur MODULE_MINIER)
  {
    id: 'min.controle', titre: 'Contrôle d’un titulaire minier : redevance, réintégrations, retenues', matiere: 'minier', regime: 'permanent', niveaux: [3, 4],
    generer: (r, niveau) => {
      const an = String(entier(r, 2019, 2025));
      const cats = CATEGORIES_REDEVANCE.filter((c) => c.taux > 0);
      const choisies = niveau === 4 ? [choisir(r, cats.filter((c) => c.id !== 'strategiques')), cats.find((c) => c.id === 'strategiques')!] : [choisir(r, cats)];
      const v: Record<string, unknown> = { devise: 'USD', deposee: true };
      const don: string[] = [];
      let caTot = 0;
      for (const c of choisies) { const x = montant(r, niveau, 5_000_000, 900_000_000); v['vcb.' + c.id] = x; caTot += x; don.push(`VCB ${c.libelle.toLowerCase()} ${F(x)}`); }
      const ca = montant(r, niveau, caTot, caTot * 1.1); v.ca = ca;
      const dg = montant(r, niveau, ca * 0.002, ca * 0.009); v.dotGisement = dg;
      const dr = montant(r, niveau, ca * 0.002, ca * 0.008); v.dotRehab = dr;
      const su = montant(r, niveau, 0, ca * 0.004); v.surete = su;
      const rdT = montant(r, niveau, 1_000_000, ca * 0.01); const rdD = montant(r, niveau, rdT * 0.3, rdT); v.rdTotal = rdT; v.rdDeduit = rdD;
      don.push(`CA ${F(ca)}`, `dotation provision pour reconstitution de gisement ${F(dg)}`, `dotation provision pour réhabilitation ${F(dr)}`, `sûreté financière environnementale ${F(su)}`, `R&D à amortir ${F(rdT)}, dont ${F(rdD)} déduits`);
      if (niveau === 3) don.push(`dotation communautaire ${F(montant(r, 3, ca * 0.003, ca * 0.006))} (sans incidence sur la base)`);
      let div = 0, imR = 0, jours = 0;
      if (niveau === 4) {
        div = montant(r, 4, 1_000_000, ca * 0.05); imR = montant(r, 4, 0, div * 0.1); jours = entier(r, 0, 9);
        const deg = montant(r, 4, 0, ca * 0.01);
        Object.assign(v, { dividendes: div, imRetenu: imR, joursDOV: jours, excedentDegressif: deg });
        don.push(`dividendes versés ${F(div)}, impôt mobilier retenu ${F(imR)}`, `supplément d’amortissement dégressif ${F(deg)}`, `retard cumulé des déclarations d’origine et de vente : ${jours} jour(s)`);
      }
      const res = MODULE_MINIER.calculer(v as never, ctx(an));
      const redev = val(res, 'Redevance minière due');
      const totR = Number(res.synthese.find((s) => s.libelle === 'Réintégrations IBP')?.montant ?? 0);
      const ibp = val(res, 'IBP supplémentaire');
      const fi = fiche('Code minier (Loi n° 007/2002 modifiée par la Loi n° 18/001) ; Règlement minier', { doc: 'CM2018', loc: 'JO 3/05/2018, p. 137-146', art: 'art. 241, 246, 249, 252, 257, 258' }, '241 à 258', 'JO n° spécial du 3 mai 2018');
      const lettresR: Lettre[] = [
        L('CA', 'Chiffre d’affaires', ca, 'Énoncé'),
        L('Pg', 'Provision gisement : plafond 0,5 % du CA (exercices depuis le 9/03/2018)', dg, 'Art. 257 CM (JO p. 145)'),
        L('Pr', 'Provision réhabilitation : plafond 0,5 % du CA − sûreté', dr, 'Art. 258 al. 2 et 4 ; RM art. 410'),
        L('S', 'Sûreté environnementale', su, 'RM art. 410 (JO p. 234)'),
        L('RDt', 'R&D à amortir', rdT, 'Art. 252 CM (JO p. 141)'),
        L('RD', 'R&D : 50 % l’an sur deux exercices', rdD, 'Art. 252 CM (JO p. 141)'),
        ...(niveau === 4 ? [L('Dg', 'Supplément non linéaire : réintégré', Number(v.excedentDegressif), 'Art. 249 CM : amortissement linéaire')] : []),
        L('Réint', 'Total à réintégrer', totR, 'Calcul (moteur de contrôle minier)'),
      ];
      const corrR = lignesCorr(res, (l) => /Plafond|R&D|Réintégration/.test(l));
      if (niveau === 3) return { titre: 'Réintégrations IBP d’un titulaire minier', enonce: `Exercice ${an}, montants en USD. ${don.join(' ; ')}. Total des réintégrations au titre du Code minier ?`, reponse: totR,
        formule: { expression: 'Réint = max(0, Pg − 0,5 % CA) + max(0, Pr − (0,5 % CA − S)) + max(0, RD déduite − 50 % RD)', lettres: lettresR }, correction: corrR, fiche: fi };
      const imDu = r2(div * tx('min.im.dividendes'));
      const imSup = r2(Math.max(0, imDu - imR));
      const pen = penaliteDOV(jours, tx('min.dov.penalite'));
      const lettresRed = choisies.map((c) => L(c.lettre, `Taux – ${c.libelle}`, c.taux, `Art. 241 ${c.lettre} CM (JO p. 137)`));
      return { titre: 'Dossier de contrôle minier', enonce: `Exercice ${an}, montants en USD. ${don.join(' ; ')}.`, etapes: [
        { question: 'Redevance minière due ?', reponse: redev, formule: { expression: 'R = Σ VCB × taux de la catégorie', lettres: [...lettresRed, L('R', 'Redevance', redev, 'Art. 240-241 CM', 'Σ VCB × taux')] }, correction: lignesCorr(res, (l) => /^Redevance/.test(l)) },
        { question: 'Total des réintégrations IBP ?', reponse: totR, formule: { expression: 'Réint = excédents des plafonds 257, 258, 252 + supplément non linéaire (249)', lettres: lettresR }, correction: corrR },
        { question: 'IBP supplémentaire indicatif (30 %) ?', reponse: ibp, formule: { expression: 'IBP = Réint × 30 %', lettres: [L('Réint', 'Étape 2', totR, 'Étape 2'), L('30 %', 'Taux IBP minier', tx('min.ibp'), 'Art. 247 CM (JO p. 140)'), L('IBP', 'IBP supplémentaire', ibp, 'Calcul', 'Réint × 30 %')] }, correction: lignesCorr(res, (l) => /^IBP/.test(l)) },
        { question: 'Insuffisance d’impôt mobilier sur dividendes (10 %) ?', reponse: imSup, formule: { expression: 'S = max(0, Div × 10 % − IM retenu)', lettres: [L('Div', 'Dividendes versés', div, 'Énoncé'), L('10 %', 'Taux propre au régime minier', tx('min.im.dividendes'), 'Art. 246 CM (JO p. 139)'), L('IMr', 'IM retenu', imR, 'Énoncé'), L('S', 'Insuffisance', imSup, 'Calcul')] }, correction: [`${F(div)} × 10 % = ${F(imDu)} ; insuffisance = ${F(imSup)}`] },
        { question: 'Pénalité de retard des déclarations d’origine et de vente (USD) ?', reponse: pen, formule: { expression: 'Pén = jours × 1 000 USD', lettres: [L('j', 'Jours de retard', jours, 'Énoncé'), L('1 000', 'Pénalité par jour', tx('min.dov.penalite'), 'RM art. 523 (JO p. 290)'), L('Pén', 'Pénalité', pen, 'Calcul', 'j × 1 000')] }, correction: [`${jours} × 1 000 = ${F(pen)} USD${jours === 0 ? ' (aucun retard)' : ''}`] },
      ], correction: [], fiche: fi };
    },
  },
];

