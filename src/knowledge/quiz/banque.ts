// Banque complète : cas des corrigés (repris sans modification depuis entrainement.ts),
// questions rédigées, questions issues des taux et des textes, et gabarits de calcul aléatoires.
import { CAS } from '../entrainement';
import { DOCS } from '../sources';
import { questionsDepuisTaux, questionsDepuisTextes } from './depuisDonnees';
import { QUESTIONS_REDIGEES } from './redigees';
import { QUESTIONS_V8 } from './redigeesV8';
import { GABARITS } from './gabarits';
import { VALIDEE, type Formule, type Matiere, type Niveau, type Question, type Regime } from './types';

const CLASSEMENT_CAS: Record<string, { matiere: Matiere; niveau: Niveau; regime: Regime }> = {
  a1: { matiere: 'reconstitution', niveau: 3, regime: 'permanent' },
  a2: { matiere: 'tva', niveau: 3, regime: 'permanent' },
  a3: { matiere: 'im', niveau: 2, regime: 'avant2026' },
  a4: { matiere: 'comptabilite', niveau: 3, regime: 'avant2026' },
  a5: { matiere: 'ibppe', niveau: 2, regime: 'avant2026' },
  a6: { matiere: 'ipr', niveau: 4, regime: 'avant2026' },
  d1: { matiere: 'reconstitution', niveau: 4, regime: 'permanent' },
  d2: { matiere: 'im', niveau: 3, regime: 'avant2026' },
  d3: { matiere: 'assiette', niveau: 3, regime: 'permanent' },
  x1: { matiere: 'ipr', niveau: 1, regime: 'permanent' },
  x2: { matiere: 'tva', niveau: 3, regime: 'permanent' },
};

const FORMULES_CAS: Record<string, Formule> = {
  a1: { expression: 'C = A × 1,16 ; H = C + D − E − F + G ; K = I + J ; L = H − K', lettres: [
    { lettre: 'A', designation: 'CA HT (compte de résultat, ligne TD)', valeur: 4_000_000, base: 'Énoncé' },
    { lettre: 'C', designation: 'CA TTC', valeur: 4_640_000, base: 'O.-L. 10/001 art. 35 : taux normal 16 % (CI 2023, p. 225)', calcul: 'A × 1,16' },
    { lettre: 'D', designation: 'Clients TTC – ouverture (bilan N-1, BI)', valeur: 3_800_000, base: 'O.-L. 10/001 art. 25 : exigibilité à l’encaissement (CI 2023, p. 219)' },
    { lettre: 'E', designation: 'Clients TTC – clôture (bilan N, BI)', valeur: 3_400_000, base: 'idem' },
    { lettre: 'F', designation: 'Acomptes reçus – ouverture (passif N-1, DI)', valeur: 970_000, base: 'idem' },
    { lettre: 'G', designation: 'Acomptes reçus – clôture (passif N, DI)', valeur: 2_500_000, base: 'idem' },
    { lettre: 'H', designation: 'Encaissements théoriques TTC', valeur: 6_570_000, base: 'Corrigé série A, q. 1', calcul: 'C + D − E − F + G' },
    { lettre: 'I', designation: 'CA HT déclaré à la TVA', valeur: 4_500_000, base: 'Déclarations TVA' },
    { lettre: 'J', designation: 'TVA correspondante', valeur: 720_000, base: 'I × 16 %' },
    { lettre: 'K', designation: 'CA TTC déclaré', valeur: 5_220_000, base: 'Corrigé', calcul: 'I + J' },
    { lettre: 'L', designation: 'Discordance TTC', valeur: 1_350_000, base: 'Corrigé', calcul: 'H − K' },
  ] },
  a2: { expression: 'B = S / 116 × 16 ; C = A + B ; E = C − D', lettres: [
    { lettre: 'A', designation: 'TVA nette due de décembre', valeur: 650_500, base: 'Déclaration TVA de décembre' },
    { lettre: 'S', designation: 'Clients TTC à la clôture', valeur: 3_987_500, base: 'Bilan actif ; O.-L. 10/001 art. 25 : exigibilité à l’encaissement (CI 2023, p. 219)' },
    { lettre: 'B', designation: 'TVA incluse dans les créances clients', valeur: 550_000, base: 'Taux 16 % (art. 35, CI 2023 p. 225)', calcul: 'S / 116 × 16' },
    { lettre: 'C', designation: 'Dette théorique TVA', valeur: 1_200_500, base: 'Corrigé série A, q. 2', calcul: 'A + B' },
    { lettre: 'D', designation: 'Dette TVA comptabilisée (note 18)', valeur: 650_000, base: 'États financiers' },
    { lettre: 'E', designation: 'Discordance', valeur: 550_500, base: 'Corrigé', calcul: 'C − D' },
  ] },
  a3: { expression: 'X = FP(N-1, résultat compris) − FP(N, hors résultat de N)', lettres: [
    { lettre: 'FP1', designation: 'Fonds propres 2019, résultat compris', valeur: 155_000, base: 'Bilan 2019 (énoncé)', calcul: '100 000 + 20 000 − 15 000 + 50 000' },
    { lettre: 'FP2', designation: 'Fonds propres 2020 hors résultat 2020', valeur: 125_000, base: 'Bilan 2020 (énoncé)', calcul: '100 000 + 20 000 + 5 000' },
    { lettre: 'X', designation: 'Bénéfice distribué soumis à l’IM', valeur: 30_000, base: 'Corrigé série A (revenus distribués, impôt mobilier)', calcul: 'FP1 − FP2' },
  ] },
  a4: { expression: 't = 1/n × c ; année 1 : V × t × mois/12 ; ensuite VNC × t', lettres: [
    { lettre: 'V', designation: 'Valeur d’origine', valeur: 10_000, base: 'Énoncé' },
    { lettre: 'n', designation: 'Durée', valeur: 5, base: 'Énoncé' },
    { lettre: 'c', designation: 'Coefficient dégressif (5-6 ans)', valeur: 2.5, base: 'Contrôle sur place 2, diapo 22' },
    { lettre: 't', designation: 'Taux dégressif', valeur: 0.5, base: 'Calcul', calcul: '20 % × 2,5' },
    { lettre: 'a14', designation: 'Annuité 2014', valeur: 1_875, base: 'Corrigé série A', calcul: '(10 000 − 2 500 − 3 750) × 50 %' },
  ] },
  a5: { expression: 'B = N / 86 × 100 ; I = B × 14 %', lettres: [
    { lettre: 'N', designation: 'Montant net transféré', valeur: 116_000, base: 'Énoncé' },
    { lettre: 'B', designation: 'Base brute', valeur: 134_883.72, base: 'Annexe 1 : net / 86 × 100', calcul: 'N / 86 × 100' },
    { lettre: 'I', designation: 'IBPPE', valeur: 18_883.72, base: 'Taux 14 % (corrigé série A)', calcul: 'B × 14 %' },
  ] },
  a6: { expression: 'J = C + logement extra-légal + transport extra-légal ; L = J − K ; IPR = L × 30 % (plafond)', lettres: [
    { lettre: 'C', designation: 'Rémunération (salaire de base + prime)', valeur: 23_880_000, base: 'Énoncé', calcul: '19 900 000 + 3 980 000' },
    { lettre: 'Lg', designation: 'Logement extra-légal', valeur: 2_388_000, base: 'Plafond de 30 % (Annexe 1 point V ; Contrôle sur place 1)', calcul: '9 552 000 − 30 % × C' },
    { lettre: 'Tr', designation: 'Transport extra-légal', valeur: 1_834_000, base: 'Transport légal = 1 000 × 26 × 6 = 156 000 (corrigé série A)', calcul: '1 990 000 − 156 000' },
    { lettre: 'J', designation: 'Brut imposable', valeur: 28_102_000, base: 'Corrigé série A', calcul: 'C + Lg + Tr' },
    { lettre: 'K', designation: 'CNSS (QPO 3,5 %)', valeur: 983_570, base: 'Énoncé (le cours dit 3,5 % ; le décret n° 18/041 dit 5 % depuis 2019)', calcul: 'J × 3,5 %' },
    { lettre: 'L', designation: 'Net imposable', valeur: 27_118_430, base: 'Corrigé', calcul: 'J − K' },
    { lettre: 'IPR', designation: 'IPR plafonné à 30 %', valeur: 8_135_529, base: 'Plafond de 30 % (corrigé série A)', calcul: 'L × 30 %' },
  ] },
  d1: { expression: 'D = A + B − C ; F = D × E ; J = F + G − H ; K = J × I ; CA éludé = K − CA déclaré', lettres: [
    { lettre: 'A', designation: 'Achats de matières (SYDONIA)', valeur: 5_863_159_229, base: 'Déclarations en douane (énoncé)' },
    { lettre: 'B', designation: 'Stock matières initial', valeur: 135_684_740.95, base: 'Bilan' },
    { lettre: 'C', designation: 'Stock matières final', valeur: 1_032_621_499.70, base: 'Bilan' },
    { lettre: 'D', designation: 'Matières consommées', valeur: 4_966_222_470.25, base: 'Corrigé série D', calcul: 'A + B − C' },
    { lettre: 'E', designation: 'Ratio prix de revient / matière', valeur: 5.3261, base: 'Structure de prix (énoncé)' },
    { lettre: 'F', designation: 'Coût de production', valeur: 26_450_597_498.80, base: 'Corrigé', calcul: 'D × E' },
    { lettre: 'G', designation: 'Produits finis – stock initial', valeur: 58_462_725.70, base: 'Bilan' },
    { lettre: 'H', designation: 'Produits finis – stock final', valeur: 1_749_864_045.20, base: 'Bilan' },
    { lettre: 'J', designation: 'Coût de revient des produits vendus', valeur: 24_759_196_179.30, base: 'Corrigé', calcul: 'F + G − H' },
    { lettre: 'I', designation: 'Ratio prix de vente / prix de revient', valeur: 1.2201, base: 'Structure de prix (énoncé)' },
    { lettre: 'K', designation: 'CA reconstitué', valeur: 30_208_695_258.36, base: 'Corrigé', calcul: 'J × I' },
    { lettre: 'É', designation: 'CA éludé', valeur: 14_978_189_719.36, base: 'Corrigé série D', calcul: 'K − 15 230 505 539' },
  ] },
  d2: { expression: 'IM = CA éludé × (1 − 30 %) × 20 %', lettres: [
    { lettre: 'É', designation: 'CA éludé', valeur: 14_978_189_719.36, base: 'Corrigé série D' },
    { lettre: '30 %', designation: 'IBP', valeur: 0.3, base: 'Formulaire IBP' },
    { lettre: 'B', designation: 'Base de l’IM (CA éludé net d’IBP)', valeur: 10_484_732_803.55, base: 'Art. 15 bis (corrigé série D)', calcul: 'É × 70 %' },
    { lettre: 'IM', designation: 'Impôt mobilier', valeur: 2_096_946_560.71, base: 'Taux 20 %', calcul: 'B × 20 %' },
  ] },
  d3: { expression: 'I = P × n × 2 % (plafond 50 %)', lettres: [
    { lettre: 'P', designation: 'IM éludé', valeur: 2_096_946_560.71, base: 'Énoncé' },
    { lettre: 'n', designation: 'Mois du 1er février 2021 au 31 août 2022', valeur: 19, base: 'Art. 89 Loi 004/2003 (CI 2023, p. 466) ; corrigé série D' },
    { lettre: 'I', designation: 'Intérêt de retard', valeur: 796_839_693.07, base: 'Calcul', calcul: 'P × 19 × 2 %' },
  ] },
  x2: { expression: 'R = T × (5 − n) / 5', lettres: [
    { lettre: 'T', designation: 'TVA initialement déduite', valeur: 16_000, base: 'Énoncé' },
    { lettre: 'n', designation: 'Années écoulées (année ou fraction)', valeur: 2, base: 'Annexe 1, point X ; art. 50 O.-L. 10/001' },
    { lettre: 'R', designation: 'TVA à régulariser', valeur: 9_600, base: 'Calcul', calcul: '16 000 × 3 / 5' },
  ] },
  x1: { expression: 'X = L − B × 30 %', lettres: [
    { lettre: 'L', designation: 'Indemnité de logement', valeur: 35_000, base: 'Énoncé' },
    { lettre: 'B', designation: 'Traitement brut', valeur: 80_000, base: 'Énoncé' },
    { lettre: 'X', designation: 'Part extra-légale imposable', valeur: 11_000, base: 'Annexe 1, point V : plafond de 30 %', calcul: 'L − B × 30 %' },
  ] },
};

export const QUESTIONS_CORRIGES: Question[] = CAS.map((c) => {
  const k = CLASSEMENT_CAS[c.id] ?? { matiere: 'assiette' as Matiere, niveau: 3 as Niveau, regime: 'permanent' as Regime };
  return {
    id: 'cas:' + c.id, ...k, type: 'calcul', titre: c.titre, enonce: `${c.enonce} ${c.question}`, reponse: c.reponse, tolerance: 1,
    formule: FORMULES_CAS[c.id], correction: c.correction,
    fiche: { texte: DOCS[c.source.doc as keyof typeof DOCS]?.titre ?? c.source.doc, article: c.source.art, version: c.source.loc, source: c.source, validee: VALIDEE },
    origine: 'corrige',
  };
});

let CACHE: Question[] | null = null;
let EXTERNES: Question[] = [];
/** Banque fixe (hors gabarits, qui sont générés à la demande). */
export function banqueFixe(): Question[] {
  if (!CACHE) CACHE = [...QUESTIONS_CORRIGES, ...QUESTIONS_REDIGEES, ...QUESTIONS_V8, ...questionsDepuisTaux(), ...questionsDepuisTextes(), ...EXTERNES];
  return CACHE;
}
/** Questions publiées sur la plateforme en ligne (validées par l'administrateur, source obligatoire). */
export function definirQuestionsExternes(q: Question[]) {
  const ids = new Set([...QUESTIONS_CORRIGES, ...QUESTIONS_REDIGEES, ...QUESTIONS_V8].map((x) => x.id));
  EXTERNES = q.filter((x) => !ids.has(x.id));
  CACHE = null;
}

/** Banque identique sur tous les appareils (sans les questions d'une plateforme) : défi, duel, question du jour. */
export function banqueCommune(): Question[] {
  if (!EXTERNES.length) return banqueFixe();
  const ext = new Set(EXTERNES.map((q) => q.id));
  return banqueFixe().filter((q) => !ext.has(q.id));
}

export { GABARITS };
