// Articles du Code minier (textes coordonnés, JO n° spécial du 3 mai 2018) et du Règlement minier
// (JO n° spécial du 12 juin 2018) cités par le contrôle minier et ses calculs.
// Résumés fidèles relus dans le texte du JO fourni par l'utilisateur ; « page » = page imprimée du JO.
// Fichier maintenu à la main (non généré).
import type { Texte } from './textes';

const CMl = 'Code minier (Loi 007/2002 mod. Loi 18/001)';
const RMl = 'Règlement minier (Décret 038/2003 mod. Décret 18/024)';
const cm = (art: string, page: number, theme: string, texte: string, nature: Texte['nature'] = 'résumé'): Texte =>
  ({ id: 'CM.' + art.replace(/\s+/g, ''), loi: CMl, art, theme, doc: 'CM2018', page, nature, texte });
const rm = (art: string, page: number, theme: string, texte: string, nature: Texte['nature'] = 'résumé'): Texte =>
  ({ id: 'RM.' + art.replace(/\s+/g, ''), loi: RMl, art, theme, doc: 'RM2018', page, nature, texte });

export const TEXTES_MINIER: Texte[] = [
  cm('220', 127, 'Régime fiscal minier', 'Le régime fiscal, douanier et des taxes applicable aux activités minières est exclusif et exhaustif : il est défini au titre IX du Code minier.'),
  cm('224', 130, 'Régime fiscal minier', 'Sans préjudice des dispositions du Code minier, la procédure fiscale et douanière applicable aux titulaires est celle du droit commun.'),
  cm('240', 137, 'Redevance minière', 'La redevance minière est calculée et due au moment de la sortie du produit marchand du site de l’extraction ou des installations de traitement pour expédition ; assiette : la valeur commerciale brute.'),
  cm('241', 137, 'Redevance minière', 'Taux : a. 0 % matériaux de construction d’usage courant ; b. 1 % minéraux industriels, hydrocarbures solides et autres substances non citées ; c. 1 % fer et métaux ferreux ; d. 3,5 % métaux non ferreux et/ou de base ; e. 3,5 % métaux précieux ; f. 6 % pierres précieuses et de couleur ; g. 10 % substances stratégiques. Le Règlement minier précise la classification.', 'extrait'),
  cm('242', 138, 'Redevance minière', 'Répartition : 50 % acquis au Pouvoir central ; 25 % à la province du projet ; 15 % à l’entité territoriale décentralisée ; 10 % au Fonds minier pour les générations futures. (Le décret n° 23/32 du 26/08/2023, art. 526 RM, retient 44/23/14/11/8 : écart signalé sans trancher.)'),
  cm('244 bis', 139, 'Impôts sur les revenus (mines)', 'Impôt exceptionnel sur les rémunérations du personnel expatrié : moitié du taux de droit commun pendant les dix premières années du projet, puis droit commun ; déductible de l’IBP.'),
  cm('246', 139, 'Impôts sur les revenus (mines)', 'Impôt mobilier de droit commun, sauf : intérêts des emprunts en devises contractés à l’étranger, exonérés (pour les affiliés : seulement si taux et conditions sont de pleine concurrence) ; dividendes et autres distributions versés aux actionnaires, imposés au taux de 10 %.'),
  cm('246 bis', 140, 'Impôts sur les revenus (mines)', 'Le titulaire est redevable de l’impôt sur les prestations de services rendues par des personnes non établies en RDC au taux de 14 %.'),
  cm('247', 140, 'IBP minier', 'Le titulaire est redevable de l’impôt sur les bénéfices et profits au taux de 30 %.'),
  cm('249', 140, 'IBP minier', 'Les règles applicables en matière d’amortissement sont celles de l’amortissement linéaire.', 'extrait'),
  cm('250', 141, 'IBP minier', 'Les amortissements effectués en période déficitaire sont réputés différés ; ils peuvent être cumulés et reportés sans limitation dans le temps jusqu’à concurrence du revenu imposable.'),
  cm('251', 141, 'IBP minier', 'Les pertes professionnelles d’un exercice peuvent être déduites des bénéfices des exercices suivants jusqu’au cinquième qui suit l’exercice déficitaire, selon les modalités d’imputation du droit commun.'),
  cm('251 bis', 141, 'Profits excédentaires', 'Profits excédentaires : bénéfices réalisés lorsque les cours connaissent un accroissement exceptionnel, supérieur à 25 % par rapport à l’étude de faisabilité bancable ; déterminés à partir de l’excédent brut d’exploitation ; impôt spécial de 50 % ; le revenu qui y est soumis n’est pas imposable à l’IBP.'),
  cm('252', 141, 'IBP minier', 'Les dépenses de recherches et de développement (hors immobilisations) sont actualisées au jour de l’octroi du permis d’exploitation et amorties pendant les deux exercices suivants à raison de 50 % l’an.'),
  cm('255', 143, 'IBP minier', 'La redevance minière versée par le titulaire d’un droit minier d’exploitation (et par l’entité de traitement) est déductible de la base imposable à l’IBP.'),
  cm('257', 145, 'Provisions minières', 'Provision pour reconstitution de gisement, en franchise d’IBP : maximum 0,5 % du chiffre d’affaires de l’exercice ; utilisée en recherches sur le territoire national dans les trois ans de la clôture ; à défaut, réintégrée au bénéfice imposable du quatrième exercice suivant.'),
  cm('258', 146, 'Provisions minières', 'Provision pour réhabilitation du site, en franchise d’IBP : maximum 0,5 % du chiffre d’affaires de l’exercice ; le montant d’une provision ou des obligations financières environnementales est déduit de ce maximum ; utilisation dans les dix ans ; solde non utilisé réintégré au onzième exercice suivant.'),
  cm('258 bis', 146, 'Provisions minières', 'Dotation pour contribution aux projets de développement communautaire : au moins 0,3 % du chiffre d’affaires de l’exercice, en franchise d’IBP, mise à la disposition des communautés locales avant la fin de l’exercice suivant.'),
  cm('276', 157, 'Régime fiscal minier', 'Garantie de stabilité du régime fiscal, douanier et de change pendant cinq ans à compter : a. de l’entrée en vigueur du Code pour les droits d’exploitation valides existant à cette date ; b. de l’octroi du droit d’exploitation acquis ensuite en vertu d’un permis de recherches valide existant à cette date.'),
  rm('410', 234, 'Provisions minières', 'Toute personne effectuant des opérations de recherches ou d’exploitation constitue une sûreté financière de réhabilitation de l’environnement (art. 204 al. 4 CM), selon la directive de l’annexe II, après approbation du Plan environnemental et social.'),
  rm('523', 290, 'Redevance minière', 'Deux jours avant la sortie du produit marchand, l’opérateur établit en quatre exemplaires la déclaration d’origine et de vente des produits marchands ; le non-respect de ce délai entraîne une pénalité de 1 000 USD par jour de retard.'),
  rm('530', 296, 'IBP minier', 'Ordre des déductions : 1) amortissement de l’exercice ; 2) déficits ordinaires antérieurs, en commençant par le plus ancien, dans la limite de cinq exercices ; 3) déficits provenant d’amortissements réputés différés, sans limitation de durée ; pas d’échelonnement.'),
  rm('530 bis', 297, 'Profits excédentaires', 'Assiette : EBE de l’exercice diminué de l’EBE de l’étude de faisabilité majoré de 25 %, si le prix de vente moyen effectif excède de plus de 25 % celui de l’étude ; R&D non déductibles, imputation des déficits antérieurs interdite ; copie de l’étude de faisabilité déposée auprès de l’Administration des impôts avant l’entrée en production.'),
];
