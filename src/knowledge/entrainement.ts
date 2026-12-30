import type { Source } from './sources';

// Cas d'entraînement repris des exercices corrigés fournis (ENF). L'utilisateur saisit sa réponse,
// l'application compare avec la réponse du corrigé (tolérance ±1 FC) et affiche la correction.

export interface Cas {
  id: string;
  titre: string;
  enonce: string;
  question: string;
  reponse: number;
  correction: string[];
  source: Source;
}

export const CAS: Cas[] = [
  { id: 'a1', titre: 'Rapprochement CA TVA / IBP – prestataire de services',
    enonce: 'CA HT au compte de résultat : 4 000 000. Clients : ouverture 3 800 000, clôture 3 400 000. Acomptes reçus : ouverture 970 000, clôture 2 500 000. CA HT déclaré à la TVA sur 12 mois : 4 500 000 (TVA 16 %).',
    question: 'Discordance TTC (L = H − K) ?', reponse: 1_350_000,
    correction: ['C = 4 000 000 × 1,16 = 4 640 000', 'H = C + D − E − F + G = 4 640 000 + 3 800 000 − 3 400 000 − 970 000 + 2 500 000 = 6 570 000', 'K = 4 500 000 + 720 000 = 5 220 000', 'L = 6 570 000 − 5 220 000 = 1 350 000'],
    source: { doc: 'SERIE_A', loc: 'question 1' } },
  { id: 'a2', titre: 'Analyse de la dette TVA',
    enonce: 'TVA nette due de décembre : 650 500. Compte clients à la clôture : 3 987 500. Dette TVA comptabilisée (note 18) : 650 000.',
    question: 'Discordance (E = C − D) ?', reponse: 550_500,
    correction: ['B = 3 987 500 / 116 × 16 = 550 000', 'C = 650 500 + 550 000 = 1 200 500', 'E = 1 200 500 − 650 000 = 550 500'],
    source: { doc: 'SERIE_A', loc: 'question 2' } },
  { id: 'a3', titre: 'Distribution de dividendes (rapprochement des fonds propres)',
    enonce: 'Fonds propres 2019 : capital 100 000, réserves 20 000, report à nouveau −15 000, résultat 50 000 (total 155 000). 2020 : capital 100 000, réserves 20 000, report à nouveau 5 000 (hors résultat 2020).',
    question: 'Montant distribué imposable à l’IM ?', reponse: 30_000,
    correction: ['Fonds propres 2020 hors résultat de l’exercice : 125 000', 'Évolution : 155 000 − 125 000 = 30 000 distribués (associés non actifs → IM)'],
    source: { doc: 'SERIE_A' } },
  { id: 'a4', titre: 'Amortissement dégressif',
    enonce: 'Machine neuve de 10 000 mise en service le 9 juillet 2012, durée 5 ans, amortissement dégressif.',
    question: 'Annuité de 2014 ?', reponse: 1_875,
    correction: ['Taux dégressif = 20 % × 2,5 = 50 %', '2012 : 10 000 × 50 % × 6/12 = 2 500', '2013 : 7 500 × 50 % = 3 750', '2014 : 3 750 × 50 % = 1 875'],
    source: { doc: 'SERIE_A' } },
  { id: 'a5', titre: 'IBPPE sur prestation d’un non-résident',
    enonce: 'Transfert de 116 000 (net) à une entreprise non établie en RDC pour des services rendus en RDC.',
    question: 'IBPPE (14 %) dû ?', reponse: 18_883.72,
    correction: ['Base brute = 116 000 / 86 × 100 = 134 883,72', 'IBPPE = 134 883,72 × 14 % = 18 883,72', 'Le corrigé indique aussi la TVA des prestataires étrangers : 116 000 × 16 % = 18 560'],
    source: { doc: 'SERIE_A' } },
  { id: 'a6', titre: 'IPR et IER d’un expatrié',
    enonce: 'Salaire de base 19 900 000 FC ; prime 3 980 000 ; indemnité kilométrique 1 990 000 ; logement 9 552 000. Course de taxi : 1 000 FC ; QPO 3,5 %.',
    question: 'IPR dû (plafonné à 30 %) ?', reponse: 8_135_529,
    correction: ['Rémunération C = 23 880 000 ; logement légal 30 % = 7 164 000 → extra-légal 2 388 000', 'Transport légal = 1 000 × 26 × 6 = 156 000 → extra-légal 1 834 000', 'Brut imposable J = 28 102 000 ; CNSS K = 983 570 ; net imposable L = 27 118 430', 'IER = J × 25 % = 7 025 500 ; IPR = L × 30 % = 8 135 529', 'Attention : le corrigé suit le taux du cours (3,5 %). Le décret n° 18/041 fixe la part du salarié à 5 % depuis 2019 : pour un vrai dossier, K = 1 405 100, L = 26 696 900 et IPR = 8 009 070 (avant réduction pour personnes à charge).'],
    source: { doc: 'SERIE_A' } },
  { id: 'd1', titre: 'Reconstitution du CA par la structure de prix',
    enonce: 'Achats de matières (SYDONIA) 5 863 159 229 ; stock matières initial 135 684 740,95, final 1 032 621 499,70 ; ratio prix de revient / matière 532,61 % ; produits finis initial 58 462 725,70, final 1 749 864 045,20 ; ratio prix de vente / prix de revient 122,01 % ; CA déclaré 15 230 505 539.',
    question: 'CA éludé ?', reponse: 14_978_189_719.36,
    correction: ['D = A + B − C = 4 966 222 470,25', 'F = D × 532,61 % = 26 450 597 498,80', 'J = F + G − H = 24 759 196 179,30', 'K = J × 122,01 % = 30 208 695 258,36', 'CA éludé = 30 208 695 258,36 − 15 230 505 539 = 14 978 189 719,36'],
    source: { doc: 'SERIE_D' } },
  { id: 'd2', titre: 'Impôt mobilier sur CA éludé (art. 15 bis)',
    enonce: 'CA éludé : 14 978 189 719,36 ; IBP 30 % ; IM 20 %.',
    question: 'Impôt mobilier ?', reponse: 2_096_946_560.71,
    correction: ['Base = CA éludé net d’IBP = 14 978 189 719,36 × 70 % = 10 484 732 803,55', 'IM = 10 484 732 803,55 × 20 % = 2 096 946 560,71'],
    source: { doc: 'SERIE_D' } },
  { id: 'd3', titre: 'Intérêt de retard',
    enonce: 'IM 2020 éludé : 2 096 946 560,71 ; échéance janvier 2021 ; notification le 25 août 2022 ; 2 % par mois.',
    question: 'Intérêt de retard ?', reponse: 796_839_693.07,
    correction: ['Du 1er février 2021 au 31 août 2022 = 19 mois', '19 × 2 % = 38 %', '2 096 946 560,71 × 38 % = 796 839 693,07'],
    source: { doc: 'SERIE_D' } },
  { id: 'x1', titre: 'Indemnité de logement extra-légale',
    enonce: 'Indemnité de logement : 35 000 ; traitement brut : 80 000.',
    question: 'Montant à intégrer à la base IPR ?', reponse: 11_000,
    correction: ['Plafond = 80 000 × 30 % = 24 000', '35 000 − 24 000 = 11 000'], source: { doc: 'ANX1', loc: 'point V' } },
  { id: 'x2', titre: 'Régularisation de TVA sur cession d’immobilisation',
    enonce: 'Groupe électrogène acquis le 2 janvier N-1 (TVA déduite 16 000), cédé le 6 juin N.',
    question: 'TVA à régulariser ?', reponse: 9_600,
    correction: ['Années écoulées (année ou fraction) : 2 ; restant à courir : 3', '16 000 × 3/5 = 9 600'], source: { doc: 'ANX1', loc: 'point X', art: 'art. 50 OL 10/001' } },
];
