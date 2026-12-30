// v8 – questions des 28 cases vides du tableau matière × niveau (au moins 4 par case).
// Chaque article ou page cité a été relu dans le document (voir la fiche). Les choix sont écrits
// avec la bonne réponse en premier ; ils sont mélangés de façon stable à partir de l'identifiant.
import { VALIDEE, type Fiche, type Matiere, type Niveau, type Question, type Regime } from './types';

const CI = 'Code des impôts, édition DGI à jour au 10/07/2023';
const f = (texte: string, doc: string, article: string | undefined, loc: string, version?: string, vigueur?: string): Fiche =>
  ({ texte, article, version: version ?? loc, vigueur, source: { doc, loc, art: article ? 'art. ' + article : undefined }, validee: VALIDEE });
const LF = (art: string, p: number | string) => f('Loi de finances n° 25/060 du 29/12/2025 (exercice 2026)', 'LF25060', art, `p. ${p}`, `Texte signé, p. ${p}`, 'depuis le 01/01/2026');
const LF5 = (art: string, p: number | string) => f('Loi de finances n° 24/011 du 20/12/2024 (exercice 2025)', 'LF24011', art, `p. ${p}`, `Copie du texte paraphé, p. ${p}`, 'depuis le 01/01/2025');
const LF4 = (art: string, p: number | string) => f('Loi de finances n° 23/056 du 10/12/2023 (exercice 2024)', 'LF23056', art, `p. ${p}`, `PDF du ministère du Budget, p. ${p}`, 'depuis le 01/01/2024');
const LFR5 = (art: string, p: number | string) => f('Loi de finances rectificative n° 25/044 du 28/06/2025', 'LFR25044', art, `p. ${p}`, `PDF du ministère du Budget, p. ${p}`, 'depuis le 28/06/2025');
const EXPOSE = (p: string) => f('Loi de finances n° 25/060 – exposé des motifs', 'LF25060', undefined, `exposé des motifs, p. ${p}`);
const L53 = (art: string, p: number) => f('Loi n° 23/053 du 30/11/2023 (IS et IRPP)', 'LOI23053', art, `JO p. ${p}`, `JO n° spécial du 29/12/2023, p. ${p}`, 'depuis le 01/01/2026');
const L52 = (art: string, p: number) => f('Loi n° 004/2003, modifiée par la Loi n° 23/052', 'LOI23052', art, `JO p. ${p}`, `JO n° spécial du 29/12/2023, p. ${p}`, 'depuis le 01/01/2026');
const P4 = (art: string, p: number | string) => f('Loi n° 004/2003 portant réforme des procédures fiscales', 'CI2023', art, `p. ${p}`, `${CI}, p. ${p}`);
const ICR = (art: string, p: number | string) => f('O.-L. n° 69/009 (impôts cédulaires sur les revenus)', 'CI2023', art, `p. ${p}`, `${CI}, p. ${p}`, "jusqu'au 31/12/2025");
const TV = (art: string, p: number | string) => f('O.-L. n° 10/001 (TVA)', 'CI2023', art, `p. ${p}`, `${CI}, p. ${p}`);
const DEF = (art: string, p: number | string) => f('Décret n° 23/10 du 03/03/2023 (facture normalisée)', 'CI2023', art, `p. ${p}`, `${CI}, p. ${p}`);
const AU = (art: string, p: number | string) => f('Acte uniforme OHADA relatif au droit comptable et à l’information financière', 'AUOHC', art, `p. ${p}`);
const PTC = (p: number | string) => f('Cours de prix de transfert II (ENF, 2025-2026)', 'PT', undefined, `p. ${p}`);
const GCP = (p: number | string) => f('Guide du contrôle sur pièces (DGI)', 'GUIDE_CSP', undefined, `p. ${p}`);
const GSP = (p: number | string) => f('Guide du contrôle sur place (DGI)', 'GUIDE_SP', undefined, `p. ${p}`);
const DU = (art: string, p: number) => f('Arrêté interministériel n° 20 et n° 0143 du 12/05/2015 (déclaration unique)', 'CI2023', art, `p. ${p}`, `${CI}, p. ${p}`);
const DMU = f('Déclaration mensuelle unique (taux imprimés sur le formulaire)', 'FORM_DMU', undefined, 'taux imprimés');

function melange(id: string, n: number): number[] {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const t = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 13), 1540483477);
    const j = (h >>> 0) % (i + 1);
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

type Bloc = (id: string, enonce: string, choix: string[], correction: string[], fiche: Fiche, faits?: string) => Question;
/** Une case du tableau : questions à choix, bonne réponse en premier dans la source. */
const bloc = (matiere: Matiere, niveau: Niveau, regime: Regime): Bloc => (id, enonce, choix, correction, fiche, faits) => {
  const ordre = melange(id, choix.length);
  return {
    id: 'r8:' + id, matiere, niveau, regime, type: faits ? 'cas' : 'qcm', ...(faits ? { faits, probleme: enonce } : {}),
    enonce: faits ? 'Quelle réponse est exacte ?' : enonce, choix: ordre.map((i) => choix[i]), bonne: ordre.indexOf(0), correction, fiche, origine: 'redigee',
  };
};
const vf = (matiere: Matiere, niveau: Niveau, regime: Regime, id: string, enonce: string, vrai: boolean, correction: string[], fiche: Fiche): Question =>
  ({ id: 'r8:' + id, matiere, niveau, regime, type: 'vraifaux', enonce, choix: ['Vrai', 'Faux'], bonne: vrai ? 0 : 1, correction, fiche, origine: 'redigee' });

const fp1 = bloc('finances_publiques', 1, '2026'), fp2 = bloc('finances_publiques', 2, '2026'), fp3 = bloc('finances_publiques', 3, '2026'), fp4 = bloc('finances_publiques', 4, '2026');
const pt1 = bloc('prix_transfert', 1, 'permanent'), pt2 = bloc('prix_transfert', 2, 'permanent'), pt3 = bloc('prix_transfert', 3, '2026');
const rf1 = bloc('reformes', 1, '2026'), rf2 = bloc('reformes', 2, '2026'), rf3 = bloc('reformes', 3, '2026');
const so1 = bloc('social', 1, 'permanent'), so3 = bloc('social', 3, 'permanent'), so4 = bloc('social', 4, 'permanent');
const ib2 = bloc('ibp', 2, 'avant2026'), ib4 = bloc('ibp', 4, 'avant2026');
const rc1 = bloc('recouvrement', 1, 'permanent'), rc2 = bloc('recouvrement', 2, 'permanent');
const pr1 = bloc('prelevements', 1, '2026'), pr2 = bloc('prelevements', 2, '2026');
const fa1 = bloc('facture', 1, 'permanent'), fa2 = bloc('facture', 2, 'permanent');
const re1 = bloc('reconstitution', 1, 'permanent'), re2 = bloc('reconstitution', 2, 'permanent');
const im4 = bloc('im', 4, 'avant2026'), pe4 = bloc('ibppe', 4, 'avant2026'), co4 = bloc('comptabilite', 4, 'permanent');
const ct1 = bloc('contentieux', 1, 'permanent'), as1 = bloc('assiette', 1, 'permanent');
const rc3 = bloc('recouvrement', 3, 'permanent'), ct3 = bloc('contentieux', 3, 'permanent'), pc3 = bloc('procedure', 3, 'permanent'), as3 = bloc('assiette', 3, 'permanent'), tv3 = bloc('tva', 3, 'permanent');

export const QUESTIONS_V8: Question[] = [
  // ==================== FINANCES PUBLIQUES ====================
  fp1('fp.contenu', 'De quoi se compose le Budget du Pouvoir central pour 2026 ?',
    ['Du Budget général, des Budgets annexes et des Comptes spéciaux', 'Du Budget général seulement', 'Du Budget général et des budgets des Provinces', 'Des recettes fiscales et des emprunts'],
    ['Art. 6 : le Budget est constitué du Budget général, des Budgets annexes et des Comptes spéciaux.'], LF('6', 3)),
  fp1('fp.total', 'À quel montant arrondi le Budget 2026 du Pouvoir central est-il présenté en équilibre ?',
    ['54 335,8 milliards de FC', '50 691,8 milliards de FC', '48 969,3 milliards de FC', '34 578,9 milliards de FC'],
    ['Art. 6 : 54 335 751 192 461 FC en recettes et en dépenses.', '50 691,8 milliards est le niveau de la LFR 2025 ; 48 969,3 milliards est le seul Budget général.'], LF('6', 3)),
  vf('finances_publiques', 1, '2026', 'fp.equilibre', 'Le Budget 2026 du Pouvoir central est présenté en équilibre, en recettes et en dépenses.', true, ['Art. 6 : « Il est présenté en équilibre, en recettes et en dépenses ».'], LF('6', 3)),
  fp1('fp.exoneration', 'Qui peut accorder une exonération d’impôt non prévue, selon la Loi de finances 2026 ?',
    ['Seule une Loi', 'Le Directeur Général des Impôts', 'Le Receveur des Impôts', 'Le Gouverneur de province'],
    ['Art. 4 : il ne peut être établi d’exemption ou d’allégement fiscal qu’en vertu de la Loi.'], LF('4', 2)),
  fp1('fp.vigueur', 'À quelle date la Loi de finances n° 25/060 est-elle entrée en vigueur ?',
    ['Le 1er janvier 2026', 'Le 29 décembre 2025', 'Le 30 avril 2026', 'Le 7 août 2026'], ['Art. 88 : entrée en vigueur le 1er janvier 2026 ; elle a été promulguée le 29 décembre 2025.'], LF('88', 44)),

  fp2('fp.interne', 'Quelle part du Budget général 2026 vient des recettes internes ?', ['70,6 %', '29,4 %', '50 %', '86,6 %'],
    ['Exposé des motifs : 34 578,9 milliards de recettes internes (70,6 %) et 14 390,3 milliards de recettes extérieures (29,4 %).'], EXPOSE('iii')),
  fp2('fp.regie', 'Quelle est la première source de recettes courantes en 2026 ?', ['Les recettes des impôts : 19 033,6 milliards de FC', 'Les douanes et accises : 19 033,6 milliards de FC', 'Les recettes non fiscales : 7 522,0 milliards de FC', 'Les emprunts intérieurs : 6 469,4 milliards de FC'],
    ['Impôts : 19 033,6 ; douanes et accises : 7 522,0 ; non fiscales : 6 469,4 milliards de FC.'], EXPOSE('iv et v')),
  fp2('fp.provinces', 'Quelle est la part des recettes à caractère national allouée aux Provinces en 2026 ?', ['7 694,5 milliards de FC', '744,6 milliards de FC', '4 404,2 milliards de FC', '962,3 milliards de FC'],
    ['Art. 8 : 7 694 540 952 980 FC. Les 744,6 milliards sont ceux de la Caisse nationale de péréquation (art. 9).'], LF('8', 3)),
  fp2('fp.change', 'Quel taux de change moyen sert de base au budget 2026 ?', ['2 467,0 FC/USD', '2 634,1 FC/USD', '2 850,0 FC/USD', '2 000,0 FC/USD'],
    ['Exposé des motifs : 2 467,0 FC/USD en moyenne ; 2 634,1 FC/USD en fin de période.'], EXPOSE('iii')),
  vf('finances_publiques', 2, '2026', 'fp.compensation', 'Un échéancier de paiement permet de compenser une recette de l’État avec une dépense.', false, ['Art. 3 : la compensation des recettes, y compris au moyen d’échéanciers de paiement, est strictement prohibée.'], LF('3', '1-2')),

  fp3('fp.contraction', 'Que signifie la règle de non-contraction de l’art. 3 ?', ['Le montant intégral des produits est enregistré, sans déduire les dépenses des recettes', 'Le budget ne peut pas être réduit en cours d’année', 'Les recettes sont enregistrées après déduction des frais de perception', 'Une dépense ne peut pas dépasser celle de l’année précédente'],
    ['Art. 3, qui renvoie à l’art. 7 de la Loi relative aux finances publiques : ni contraction entre recettes et dépenses, ni entre dettes et créances.'], LF('3', 1)),
  fp3('fp.deconcentration', 'Combien de ministères sectoriels ouvrent en 2026 la déconcentration de l’ordonnancement ?', ['Neuf', 'Cinq', 'Tous', 'Trois'],
    ['Art. 5 : neuf ministères, dont Finances, Santé publique, Éducation, Agriculture et Défense nationale.'], LF('5', 2)),
  fp3('fp.perequation', 'À quoi servent les 744,6 milliards de FC de la Caisse nationale de péréquation ?', ['À financer des investissements publics pour corriger les déséquilibres entre Provinces et entre entités décentralisées', 'À payer les salaires des agents provinciaux', 'À rembourser la dette extérieure', 'À rembourser les crédits de TVA'],
    ['Art. 9 : financement de projets d’investissements publics, solidarité nationale et correction du déséquilibre de développement.'], LF('9', 4)),
  fp3('fp.fis', 'Quelle est la nature du FIS-RDC créé par la Loi de finances 2026 ?', ['Un compte d’affectation spéciale', 'Un budget annexe', 'Une société publique', 'Un impôt nouveau'],
    ['Art. 52 : compte d’affectation spéciale « Fonds d’Investissement Stratégique de la RDC », en application de l’art. 60 de la Loi n° 11/011.'], LF('52', 28)),

  fp4('fp.partimpots', 'Les recettes internes 2026 sont de 34 578,9 milliards de FC, dont 19 033,6 milliards d’impôts. Quelle part les impôts représentent-ils ?', ['Environ 55,0 %', 'Environ 38,9 %', 'Environ 57,6 %', 'Environ 35,0 %'],
    ['19 033,6 ÷ 34 578,9 = 55,04 %.', '57,6 % serait la part dans les seules recettes courantes (33 025,0) ; 38,9 % la part dans le Budget général (48 969,3).'], EXPOSE('iii et iv')),
  fp4('fp.dette', 'La dette en capital est de 2 060,0 milliards de FC et les frais financiers de 907,8 milliards. Quelle part du Budget général (48 969,3) absorbent-ils ensemble ?', ['Environ 6,1 %', 'Environ 4,2 %', 'Environ 1,9 %', 'Environ 8,6 %'],
    ['(2 060,0 + 907,8) ÷ 48 969,3 = 2 967,8 ÷ 48 969,3 = 6,06 %.', '4,2 % est la part du seul capital et 1,9 % celle des seuls frais financiers.'], EXPOSE('vi')),
  fp4('fp.tva', 'La TVA intérieure est prévue à 5 822,1 milliards de FC et la TVA à l’importation à 2 385,6 milliards. Quel est le total de TVA attendu en 2026 ?', ['8 207,7 milliards de FC', '5 822,1 milliards de FC', '3 436,5 milliards de FC', '8 594,4 milliards de FC'],
    ['5 822,1 (recettes des impôts) + 2 385,6 (recettes de douanes et accises) = 8 207,7 milliards de FC.'], EXPOSE('iv')),
  fp4('fp.invest', 'Équipements : 10 804,2 milliards de FC ; constructions : 5 208,3 milliards. Quelle part du Budget général (48 969,3) va à ces investissements ?', ['Environ 32,7 %', 'Environ 22,1 %', 'Environ 10,6 %', 'Environ 28,7 %'],
    ['(10 804,2 + 5 208,3) ÷ 48 969,3 = 16 012,5 ÷ 48 969,3 = 32,7 %.', '28,7 % est la part des dépenses de personnel.'], EXPOSE('vi et vii')),

  // ==================== PRIX DE TRANSFERT ====================
  pt1('pt.pleine', 'Que suppose le principe de pleine concurrence ?', ['Comparer la transaction avec celles d’entreprises indépendantes', 'Vendre toujours au prix le plus bas', 'Fixer le même prix dans tous les pays', 'Appliquer le prix décidé par la société mère'],
    ['Cours, p. 12 : ce principe suppose une comparaison avec des transactions entre tiers indépendants.'], PTC(12)),
  pt1('pt.methodes', 'Combien de méthodes de prix de transfert l’OCDE prévoit-elle selon le cours ?', ['Cinq', 'Trois', 'Deux', 'Sept'],
    ['Prix comparable sur le marché libre, coût majoré, prix de revente, marge nette (MTMN) et partage des bénéfices.'], PTC('11-12')),
  pt1('pt.far', 'Quels éléments l’analyse fonctionnelle recense-t-elle ?', ['Les fonctions, les risques et les actifs', 'Les impôts, les taxes et les droits', 'Les salaires, les loyers et les intérêts', 'Les clients, les banques et les fournisseurs'],
    ['Cours, p. 4 : fonctions exercées, risques encourus, actifs corporels et incorporels utilisés.'], PTC(4)),
  vf('prix_transfert', 1, 'permanent', 'pt.liees', 'Les règles de prix de transfert visent les transactions entre parties liées.', true, ['Cours, p. 2 : il s’agit de déterminer un prix de pleine concurrence pour une transaction entre parties liées.'], PTC(2)),

  pt2('pt.revente', 'Un distributeur revend pour 1 000 des biens achetés à une société liée. La marge brute de pleine concurrence est de 60 %. Quel est le prix d’achat de pleine concurrence ?', ['400', '600', '625', '1 600'],
    ['Méthode du prix de revente : 1 000 − (1 000 × 60 %) = 400.'], PTC(14)),
  pt2('pt.cout', 'Un fabricant sans autre rôle a des coûts de production de 150. La marge de pleine concurrence est de 10 %. Quel est le prix de vente intragroupe ?', ['165', '135', '160', '166,67'],
    ['Méthode du coût majoré : 150 × (1 + 10 %) = 165.', '166,67 serait une marge calculée sur le prix de vente, et non sur le coût.'], PTC(15)),
  pt2('pt.interne', 'Une société vend le même produit à sa filiale et à un client indépendant. Comment appelle-t-on le prix fait au client indépendant ?', ['Un comparable interne', 'Un comparable externe', 'Un prix de revente', 'Une clé de répartition'],
    ['Cours, p. 13 : on parle de comparables internes pour les transactions identiques faites par l’entreprise ou son groupe avec des entreprises indépendantes.'], PTC(13)),
  pt2('pt.etapes', 'Quelle étape ne fait pas partie des cinq étapes de délimitation de la transaction ?', ['Calculer les pénalités de retard', 'Identifier les dispositions contractuelles', 'Réaliser l’analyse fonctionnelle', 'Analyser les circonstances économiques'],
    ['Les cinq étapes : contrat, analyse fonctionnelle, caractéristiques du produit ou service, circonstances économiques, stratégie des parties.'], PTC(2)),

  pt3('pt.seuil', 'À partir de quel chiffre d’affaires annuel hors taxes, ou actif brut, la documentation des prix de transfert est-elle exigée ?', ['10 milliards de FC', '1 milliard de FC', '300 millions de FC', '850 millions de USD'],
    ['Art. 24 bis de la Loi n° 004/2003 : seuil de 10 000 000 000 FC, apprécié aussi chez l’entreprise qui détient ou est détenue majoritairement.', '850 millions de USD est le seuil de la déclaration pays par pays.'], LF('25 (art. 24 bis Loi 004/2003)', 11)),
  pt3('pt.demeure', 'La documentation manque à la première intervention sur place. Quel délai la mise en demeure donne-t-elle ?', ['Cinq jours', 'Vingt jours', 'Quinze jours', 'Huit jours'],
    ['Art. 24 bis : cinq jours depuis la LF 2026. Le Code des impôts de 2023 donnait vingt jours.'], LF('25 (art. 24 bis Loi 004/2003)', '11-12')),
  pt3('pt.cbc', 'Dans quel délai la déclaration pays par pays est-elle déposée ?', ['Douze mois après la clôture de l’exercice', 'Le 30 avril suivant', 'Deux mois après la déclaration IS', 'Quinze jours après la demande'],
    ['Art. 24 quinquies : douze mois, par voie électronique, pour un CA consolidé d’au moins l’équivalent de 850 millions de USD.'], LF('27 (art. 24 quinquies Loi 004/2003)', 13)),
  pt3('pt.entrepreneur', 'Après rémunération des autres entités du groupe, à qui revient le profit résiduel ?', ['À l’entrepreneur, qui assume les risques principaux et détient les actifs stratégiques', 'Au distributeur simple', 'Au sous-traitant', 'À parts égales à toutes les entités'],
    ['Cours, p. 11 : l’entrepreneur conserve le profit résiduel, ou subit la perte résiduelle.'], PTC(11)),
  pt3('pt.astreinte', 'Pendant un contrôle, l’entreprise ne répond pas à la demande d’informations de l’art. 29 bis. Que risque-t-elle ?', ['Une astreinte de 10 000 000 FC par jour', 'Une amende unique de 100 000 FC', 'Une majoration de 25 %', 'Aucune sanction avant l’avis de redressement'],
    ['Art. 92 bis : 10 000 000 FC par jour jusqu’à la communication des informations.'], LF('33 (art. 92 bis Loi 004/2003)', 19)),

  // ==================== RÉFORMES 2026 ====================
  rf1('rf.date', 'Depuis quand l’IS et l’IRPP de la Loi n° 23/053 s’appliquent-ils ?', ['Le 1er janvier 2026', 'Le 30 novembre 2023', 'Le 1er janvier 2024', 'Le 1er janvier 2025'],
    ['Art. 153 : entrée en vigueur vingt-quatre mois après le 31 décembre de l’année de promulgation (2023).'], L53('153', 44)),
  rf1('rf.remplace', 'Quel impôt remplace l’impôt sur les bénéfices et profits (IBP) pour les sociétés ?', ['L’impôt sur les sociétés (IS)', 'L’impôt mobilier', 'La TVA', 'L’impôt réel'],
    ['La Loi n° 23/053 institue l’IS et abroge notamment le titre IV de l’O.-L. n° 69/009 (art. 152).'], L53('3 et 152', 12)),
  rf1('rf.taux', 'Quel est le taux de l’IS ?', ['30 %', '35 %', '40 %', '25 %'], ['Art. 56 : 30 % du bénéfice net imposable.'], L53('56', 26)),
  rf1('rf.echeance', 'À quelle date au plus tard la déclaration de l’IS est-elle déposée ?', ['Le 30 avril de l’année suivante', 'Le 31 mars', 'Le 31 janvier', 'Le 30 juin'],
    ['Art. 12 de la Loi n° 004/2003, repris par l’art. 18 de la LF n° 25/060.'], LF('18 (art. 12 Loi 004/2003)', 8)),

  rf2('rf.acomptes', 'Quelles sont les dates limites des trois acomptes en 2026 ?', ['25 juillet, 25 septembre et 25 novembre', '1er août, 1er octobre et 1er décembre', '30 avril, 31 juillet et 31 octobre', '15 mars, 15 juin et 15 septembre'],
    ['Art. 57 bis modifié par la LF n° 25/060. La Loi n° 23/052 disait « avant » le 1er août, le 1er octobre et le 1er décembre.'], LF('31 (art. 57 bis Loi 004/2003)', 18)),
  rf2('rf.numero', 'Dans quel délai après le début de ses activités un redevable demande-t-il son Numéro Impôt ?', ['Quinze jours', 'Trente jours', 'Trois mois', 'Huit jours'],
    ['Art. 1er modifié : quinze jours, sur papier ou en ligne, avec un plan de localisation. L’Administration peut aussi l’attribuer d’office.'], LF('17 (art. 1er Loi 004/2003)', 7)),
  rf2('rf.pv', 'Dans quel délai la société dépose-t-elle le procès-verbal de l’assemblée qui approuve les états financiers ?', ['Dix jours après l’assemblée', 'Trente jours après l’assemblée', 'Avec la déclaration IS', 'Trois mois après la clôture'],
    ['Art. 13 bis : dans les dix jours de la tenue de l’assemblée générale ordinaire.'], LF('19 (art. 13 bis Loi 004/2003)', 8)),
  rf2('rf.fournisseurs', 'Quelle liste les redevables de l’IS et de l’IRPP remettent-ils au plus tard le 31 mars ?', ['La liste de leurs fournisseurs', 'La liste de leurs clients étrangers', 'La liste de leurs immobilisations', 'La liste de leurs comptes bancaires'],
    ['Art. 47 ter : identité et adresse, numéro impôt, montant hors taxes, TVA et total payé pour chaque fournisseur.'], LF('30 (art. 47 ter Loi 004/2003)', '17-18')),

  rf3('rf.correction', 'Un contribuable de bonne foi corrige lui-même une déclaration souscrite à l’échéance. Que paie-t-il en plus de l’impôt ?', ['Seulement les intérêts de retard', 'Une majoration de 20 %', 'Une majoration de 25 %', 'Rien'],
    ['Art. 22 quater : seuls les intérêts de retard sont appliqués, par avis de mise en recouvrement.'], LF('23 (art. 22 quater Loi 004/2003)', 10)),
  rf3('rf.retenue', 'Une société paie un non-résident sans retenir l’impôt. Qui doit le montant non retenu ?', ['La société, personnellement, avec les pénalités', 'Le non-résident seul', 'La banque qui a exécuté le virement', 'Personne : la retenue est perdue'],
    ['Art. 96 bis : la personne tenue de retenir est personnellement redevable de la retenue non effectuée et des pénalités.'], LF('35 (art. 96 bis Loi 004/2003)', 20)),
  rf3('rf.quitus', 'Un contribuable a une dette d’impôt mais bénéficie d’un échelonnement régulier. Peut-il obtenir le quitus fiscal ?', ['Oui, il est considéré comme en règle de paiement', 'Non, toute dette bloque le quitus', 'Oui, s’il paie la moitié de la dette', 'Seulement après trois ans'],
    ['Art. 82 bis : les débiteurs qui bénéficient d’un échelonnement (art. 74) ou d’un sursis de recouvrement (art. 110) sont en règle.'], LF('32 (art. 82 bis Loi 004/2003)', '18-19')),
  rf3('rf.mediation', 'Quel est l’effet de la saisine de la Commission Nationale de Médiation Fiscale ?', ['Elle suspend les délais de recours devant les cours et tribunaux', 'Elle annule l’avis de mise en recouvrement', 'Elle vaut dégrèvement après trois mois', 'Elle fait perdre le droit d’aller devant le juge'],
    ['Art. 108 ter : la saisine est suspensive des délais de recours.'], LF('37 (art. 108 ter Loi 004/2003)', 21)),
  rf3('rf.acomptecalc', 'L’IS de l’exercice précédent est de 100 000 000 FC, plus un supplément de 20 000 000 FC établi par l’Administration et contesté. Quel est le montant du premier acompte ?', ['36 000 000 FC', '30 000 000 FC', '24 000 000 FC', '40 000 000 FC'],
    ['Base : impôt déclaré + suppléments, contestés ou non = 120 000 000 FC.', 'Premier acompte : 30 % × 120 000 000 = 36 000 000 FC.'], LF('31 (art. 57 bis Loi 004/2003)', 18)),

  // ==================== CHARGES SOCIALES ====================
  so1('so.organismes', 'Quels organismes la déclaration unique réunit-elle avec l’Administration des impôts ?', ['La CNSS, l’INPP et l’ONEM', 'La DGDA, la DGRAD et la BCC', 'La CNSS et la DGDA seulement', 'L’INS et l’IRES'],
    ['Art. 2 : formulaire élaboré par l’Administration des impôts, la CNSS, l’INPP et l’ONEM.'], DU('2', 513)),
  so1('so.delai', 'Dans quel délai la déclaration unique est-elle déposée ?', ['Dans les quinze jours qui suivent le mois de paiement des rémunérations', 'Dans les dix jours', 'À la fin de chaque trimestre', 'Le 31 mars de l’année suivante'],
    ['Art. 3 : dans les quinze jours qui suivent le mois au cours duquel les rémunérations ont été versées.'], DU('3', 513)),
  so1('so.compte66', 'Dans quel compte enregistre-t-on les charges de personnel ?', ['66', '60', '44', '70'], ['Guide, p. 25 : compte 66 Charges de personnel, dont 664 Charges sociales.'], GSP(25)),
  so1('so.compte43', 'Quel compte enregistre les cotisations dues aux organismes sociaux ?', ['43 Organismes sociaux', '42 Personnel', '44 État et collectivités publiques', '66 Charges de personnel'],
    ['Guide, p. 31 : le compte 43 enregistre les cotisations ouvrières et patronales dues aux organismes sociaux.'], GSP(31)),

  so3('so.cnss18', 'La base des cotisations du mois est de 40 000 000 FC. Quel est le total CNSS (pensions 10 %, prestations familiales 6,5 %, risques professionnels 1,5 %) ?', ['7 200 000 FC', '4 000 000 FC', '6 600 000 FC', '1 400 000 FC'],
    ['10 % + 6,5 % + 1,5 % = 18 % ; 40 000 000 × 18 % = 7 200 000 FC.'], DMU),
  so3('so.patronale', 'Comment passe-t-on la quote-part patronale des cotisations sociales ?', ['Débit 664, crédit 43', 'Débit 422, crédit 43', 'Débit 43, crédit 664', 'Débit 664, crédit 422'],
    ['Guide, p. 31 : la part patronale est une charge (664). La part ouvrière est retenue sur le salaire dû (débit 422).'], GSP(31)),
  so3('so.deductible', 'Dans l’exemple du guide, le traitement brut est de 2 000 000 FC et la quote-part ouvrière de 3,5 % est versée. Quelle est la base après déduction de cette cotisation ?', ['1 930 000 FC', '2 000 000 FC', '2 070 000 FC', '1 640 000 FC'],
    ['2 000 000 × 3,5 % = 70 000 FC ; 2 000 000 − 70 000 = 1 930 000 FC.', 'Le guide cite le taux de 3,5 % pour la quote-part ouvrière déductible.', 'Le cours dit 3,5 %. La loi dit autre chose : 5 % depuis le 1er janvier 2019 (décret n° 18/041, art. 3 et 10). Pour un vrai dossier : 100 000 FC, soit une base de 1 900 000 FC.'], GSP(26)),
  so3('so.recoupement', 'Avec quelles déclarations le vérificateur compare-t-il le nombre d’expatriés déclarés par l’entreprise ?', ['Celles de la Direction Générale de Migration et de l’ONEM', 'Celles de la Banque Centrale du Congo', 'Celles de l’INS', 'Celles du greffe du tribunal'],
    ['Guide, p. 28 : comparaison avec les déclarations de la DGM et de l’ONEM.'], GSP(28)),

  so4('so.reconstit', 'La quote-part ouvrière CNSS payée dans le mois est de 700 000 FC (3,5 %). L’entreprise a déclaré une base brute de 15 000 000 FC pour l’impôt sur les rémunérations. Quel écart de base apparaît ?', ['5 000 000 FC', '20 000 000 FC', '700 000 FC', '2 450 000 FC'],
    ['Base reconstituée : 700 000 ÷ 3,5 % = 20 000 000 FC.', 'Écart : 20 000 000 − 15 000 000 = 5 000 000 FC, à faire expliquer par l’entreprise.', 'La reconstitution à partir de la cotisation payée est décrite au guide de contrôle sur place, éd. 85 p., p. 43.', 'Le cours dit 3,5 %. La loi dit autre chose : 5 % depuis le 1er janvier 2019 (décret n° 18/041, art. 3 et 10). Pour un vrai dossier, divisez par 5 %.'], f('Guide du contrôle sur place (DGI, éd. 85 p.)', 'GUIDE_SP85', undefined, 'p. 43')),
  so4('so.total', 'Base du mois : 50 000 000 FC. Total à verser pour la CNSS (18 % toutes branches), l’INPP (taux de 2 % donné pour cette entreprise) et l’ONEM (0,2 %) ?', ['10 100 000 FC', '9 000 000 FC', '10 000 000 FC', '9 100 000 FC'],
    ['18 % + 2 % + 0,2 % = 20,2 % ; 50 000 000 × 20,2 % = 10 100 000 FC.', 'Le taux INPP imprimé sur la déclaration varie de 1 % à 3 % selon l’effectif.', 'Les taux sont ceux du formulaire. La presse annonce 0,5 % pour l’ONEM depuis août 2025 ; je n’ai pas lu l’arrêté.'], DMU),
  so4('so.ouvrierecharge', 'Une entreprise retient 350 000 FC de quote-part ouvrière et doit 1 200 000 FC de quote-part patronale. Quel montant passe en charges sociales (compte 664) ?', ['1 200 000 FC', '1 550 000 FC', '350 000 FC', '850 000 FC'],
    ['Seule la part patronale va au débit du 664. La part ouvrière est débitée au 422 ; le compte 43 reçoit au crédit 1 550 000 FC.', 'Passer 1 550 000 FC en 664 en plus du salaire brut compterait deux fois la part ouvrière.'], GSP(31)),
  so4('so.irpp', 'Depuis 2026, à quelle condition une cotisation sociale obligatoire réduit-elle le revenu salarial imposable ?', ['Elle doit être réellement versée et justifiée', 'Elle doit être provisionnée en fin d’année', 'Elle est déductible même impayée', 'Elle doit être approuvée par le Receveur'],
    ['Loi n° 23/053, art. 70 et 71. Le module DGI (p. 50) précise : versements réels, à titre définitif, prouvés par des documents.'], f('Module de formation DGI – IRPP (Loi n° 23/053)', 'KABWA_IRPP', '71', 'p. 49-50', undefined, 'depuis le 01/01/2026')),

  // ==================== IBP (AVANT 2026) ====================
  ib2('ib.representation', 'Quelle part des frais de représentation n’est pas déductible de l’IBP ?', ['60 %', '40 %', '50 %', '100 %'], ['Art. 46, 7° : ne sont pas déductibles 60 % des frais de représentation et 50 % des frais de communication.'], ICR('46, 7°', '95-96')),
  ib2('ib.amendes', 'Une entreprise a payé une pénalité fiscale de 3 000 000 FC. Comment la traite-t-on à l’IBP ?', ['Elle est réintégrée en totalité', 'Elle est déductible en totalité', 'Elle est déductible pour moitié', 'Elle est amortie sur trois ans'], ['Art. 46, 3° : les amendes, confiscations et pénalités de toute nature ne sont pas déductibles.'], ICR('46, 3°', 95)),
  ib2('ib.commission', 'Une commission est payée sans indiquer le nom du bénéficiaire. Quelle est la conséquence à l’IBP ?', ['La somme est ajoutée aux bénéfices de celui qui l’a payée', 'Elle reste déductible sur simple reçu', 'Elle est déductible à 50 %', 'Elle est imposée seulement chez le bénéficiaire'], ['Art. 43, 5° : il faut le nom exact, le domicile, la date et la somme. À défaut, elle est ajoutée aux bénéfices.'], ICR('43, 5°', 85)),
  ib2('ib.conditions', 'Quelle condition générale une dépense remplit-elle pour être déduite à l’IBP ?', ['Être faite pendant la période imposable pour acquérir ou conserver le revenu', 'Être payée en espèces', 'Être inférieure à celle de l’année précédente', 'Être autorisée par la DGI'], ['Art. 29 : dépenses professionnelles faites pendant la période imposable, en vue d’acquérir ou de conserver les revenus, et non dans le seul but d’économiser l’impôt.'], ICR('29', 77)),
  ib2('ib.taux', 'Quel est le taux de droit commun de l’IBP avant 2026 ?', ['30 %', '35 %', '14 %', '20 %'], ['Art. 83 : 30 % des bénéfices et profits. Le taux de 14 % vise les prestataires non établis en RDC.'], ICR('83', 117)),

  ib4('ib.pertes', 'Bénéfice fiscal : 100 000 000 FC. Pertes antérieures régulièrement déclarées : 90 000 000 FC. Quel IBP est dû ?', ['12 000 000 FC', '3 000 000 FC', '30 000 000 FC', '18 000 000 FC'],
    ['Art. 42, par. 1 : l’imputation ne dépasse pas 60 % du bénéfice fiscal, soit 60 000 000 FC.', 'Base : 40 000 000 FC ; IBP : 40 000 000 × 30 % = 12 000 000 FC. Restent 30 000 000 FC de pertes.'], ICR('42 et 83', '83 et 117')),
  ib4('ib.communication', 'Frais de communication : 40 000 000 FC, dont 10 000 000 FC d’internet à usage exclusivement professionnel. Combien réintégrer ?', ['15 000 000 FC', '20 000 000 FC', '24 000 000 FC', '5 000 000 FC'],
    ['L’internet professionnel est déductible à 100 %.', 'Réintégration : 50 % × (40 000 000 − 10 000 000) = 15 000 000 FC.'], ICR('46, 7°', 96)),
  ib4('ib.dons', 'CA : 2 000 000 000 FC. Dons justifiés à des œuvres admises : 18 000 000 FC. Combien réintégrer ?', ['8 000 000 FC', '18 000 000 FC', '10 000 000 FC', '0 FC'],
    ['Limite : 0,5 % × 2 000 000 000 = 10 000 000 FC.', 'Réintégration : 18 000 000 − 10 000 000 = 8 000 000 FC.'], ICR('46, 8°', 96)),
  ib4('ib.perteabsente', 'Une société n’a pas déposé sa déclaration de l’année déficitaire. Peut-elle déduire cette perte plus tard ?', ['Non, l’absence ou la remise tardive de la déclaration l’exclut', 'Oui, dans la limite de 60 %', 'Oui, si la comptabilité est régulière', 'Oui, après paiement d’une amende'],
    ['Art. 42, par. 3 : l’absence ou le retard de déclaration exclut toute déduction postérieure de la perte.'], ICR('42, par. 3', 83)),
  ib4('ib.associes', 'Capital libéré : 50 000 000 FC. Des associés dirigeants laissent 80 000 000 FC à la société. Que dit l’art. 43 bis D sur les intérêts ?', ['La déduction suppose que les sommes laissées ne dépassent pas le capital libéré', 'Les intérêts sont toujours déductibles', 'Les intérêts ne sont jamais déductibles', 'Le plafond est de deux fois le capital'],
    ['Art. 43 bis D : pour l’ensemble de ces associés, les sommes ne doivent pas dépasser le capital social libéré. Ici, elles le dépassent de 30 000 000 FC.'], ICR('43 bis D', 88)),

  // ==================== RECOUVREMENT ====================
  rc1('rc.depot', 'Quand paie-t-on l’impôt que l’on déclare soi-même ?', ['Au moment du dépôt de la déclaration', 'Après réception d’un avis de mise en recouvrement', 'Trente jours après le dépôt', 'À la fin de l’année'], ['Art. 57 : les impôts établis dans les déclarations sont payés au moment de leur dépôt.'], P4('57', 453)),
  rc1('rc.amr', 'Par quel acte l’Administration recouvre-t-elle un supplément d’impôt ?', ['L’avis de mise en recouvrement', 'L’avis de vérification', 'La quittance', 'Le quitus fiscal'], ['Art. 58 : les suppléments établis par l’Administration sont recouvrés par un avis de mise en recouvrement.'], P4('58', 453)),
  rc1('rc.quinze', 'De quel délai le redevable dispose-t-il pour payer après avoir reçu l’avis de mise en recouvrement ?', ['15 jours', '8 jours', '30 jours', '3 mois'], ['Art. 60 : 15 jours à compter de la réception.'], P4('60', 454)),
  rc1('rc.quittance', 'Quel document prouve la prise en compte du paiement ?', ['La quittance établie par l’Administration', 'La copie de la déclaration', 'Le bordereau rempli par le contribuable', 'La facture normalisée'], ['Art. 62 : tout paiement conforme donne lieu à une quittance.'], P4('62', 454)),
  vf('recouvrement', 1, 'permanent', 'rc.signature', 'L’avis de mise en recouvrement est signé par le vérificateur.', false, ['Art. 59 : il est signé par le Receveur Principal ou le Receveur Adjoint des Impôts.'], P4('59', 453)),

  rc2('rc.demeure', 'Une déclaration est déposée sans paiement. Quel délai la mise en demeure donne-t-elle pour payer ?', ['Huit jours', 'Quinze jours', 'Vingt jours', 'Soixante-douze heures'], ['Art. 64 : huit jours.'], P4('64', 455)),
  rc2('rc.tiers', 'Une banque reçoit un avis à tiers détenteur. Dans quel délai informe-t-elle le Receveur de ce qu’elle détient ?', ['72 heures au plus', '8 jours', '15 jours', '1 mois'], ['Art. 67 : 72 heures pour informer ; 8 jours pour satisfaire à la demande, sinon la banque est poursuivie comme débiteur direct.'], P4('67', 456)),
  rc2('rc.vente', 'Quel délai minimal sépare la signification du procès-verbal de saisie et la vente des meubles ?', ['Huit jours', 'Trois jours', 'Quinze jours', 'Deux mois'], ['Art. 69 : huit jours au moins après la signification du procès-verbal de saisie.'], P4('69', 457)),
  rc2('rc.conservatoire', 'Dans quel délai la saisie conservatoire est-elle convertie en saisie-vente ?', ['Deux mois', 'Huit jours', 'Un mois', 'Un an'], ['Art. 71 : la décision du Receveur intervient dans les deux mois de la saisie conservatoire.'], P4('71', 458)),
  rc2('rc.prescription', 'Après combien de temps le recouvrement de l’impôt est-il prescrit, sans acte interruptif ?', ['Quinze ans', 'Cinq ans', 'Dix ans', 'Trente ans'], ['Art. 73 : quinze ans à compter de la déclaration ou de l’émission de l’avis de mise en recouvrement.'], P4('73', 459)),

  // ==================== PRÉLÈVEMENTS ====================
  pr1('pr.prestataire', 'Une société de Kinshasa paie un consultant non établi en RDC. Qui retient le prélèvement de 14 % ?', ['La société qui reçoit les services', 'Le consultant', 'La banque', 'La DGI au moment du virement'], ['Art. 144 : il est retenu à la source par le bénéficiaire des services.'], L53('144', 43)),
  pr1('pr.base', 'Sur quel montant calcule-t-on le prélèvement des prestataires non-résidents ?', ['Le montant brut des factures', 'Le bénéfice du prestataire', 'Le montant après déduction des frais', 'La moitié de la facture'], ['Art. 144 : montant brut des factures.'], L53('144', 43)),
  pr1('pr.expat', 'Quel est le taux du prélèvement exceptionnel sur les rémunérations du personnel expatrié ?', ['25 %', '14 %', '20 %', '30 %'], ['Art. 148 : 25 % du montant brut des rémunérations.'], L53('148', 43)),
  pr1('pr.rcm', 'Une société établie en RDC verse un dividende à un actionnaire situé à l’étranger. Quel taux de prélèvement s’applique ?', ['20 % du brut', '14 % du brut', '25 % du brut', '30 % du net'], ['Art. 149 quater de la Loi n° 23/053 : 20 % du montant brut des revenus versés.'], LF('43 (art. 149 quater Loi 23/053)', 22)),

  pr2('pr.calcul14', 'Facture d’assistance technique d’un non-résident : 50 000 000 FC brut. Quel est le montant à retenir et le net à payer ?', ['7 000 000 FC et 43 000 000 FC', '7 000 000 FC et 50 000 000 FC', '10 000 000 FC et 40 000 000 FC', '12 500 000 FC et 37 500 000 FC'], ['50 000 000 × 14 % = 7 000 000 FC, retenus à la source ; net : 43 000 000 FC.'], L53('144', 43)),
  pr2('pr.echeance', 'Une facture de prestataire non-résident est payée le 10 mai. Quand déclarer et payer le prélèvement au plus tard ?', ['Le 15 juin', 'Le 31 mai', 'Le 25 mai', 'Le 30 avril suivant'], ['Art. 22 bis : au plus tard le 15 du mois qui suit celui du paiement des factures.'], L52('22 bis', 5)),
  pr2('pr.expatcalc', 'Un expatrié reçoit 30 000 000 FC brut dans le mois. Quel prélèvement exceptionnel est dû ?', ['7 500 000 FC', '4 200 000 FC', '6 000 000 FC', '9 000 000 FC'], ['30 000 000 × 25 % = 7 500 000 FC.'], L53('148', 43)),
  pr2('pr.moment', 'À quel moment le prélèvement sur les revenus versés aux non-résidents est-il dû ?', ['Au paiement ou à la mise à disposition des revenus', 'À la clôture de l’exercice', 'À la signature du contrat', 'Au dépôt de la déclaration IS'], ['Art. 149 quinquies : au moment du paiement ou de la mise à disposition, par retenue à la source.'], LF('44 (art. 149 quinquies Loi 23/053)', 23)),
  vf('prelevements', 2, '2026', 'pr.neant', 'Un employeur d’expatriés qui n’a rien versé dans le mois dépose quand même une déclaration « Néant ».', true, ['Art. 19 : la déclaration porte la mention « Néant » si aucune rémunération n’est versée.'], L52('19', 5)),

  // ==================== FACTURE NORMALISÉE ====================
  fa1('fa.def', 'Par quel moyen une facture normalisée est-elle émise ?', ['Un dispositif électronique fiscal', 'Un carnet à souches ordinaire', 'Une lettre recommandée', 'Un bordereau de banque'], ['Art. 3, 3° : elle est transmise par un dispositif électronique fiscal et porte des éléments de sécurité.'], DEF('3', '355-356')),
  fa1('fa.numero', 'Quel identifiant fiscal figure sur la facture pour le vendeur et pour le client ?', ['Leur numéro impôt', 'Leur numéro de passeport', 'Leur numéro de compte bancaire', 'Leur numéro de téléphone'], ['Art. 26, a et b : nom, adresse exacte et numéro impôt du vendeur et du client.'], DEF('26', 361)),
  fa1('fa.deduction', 'Sur quel document la TVA doit-elle figurer pour être déduite dans le cas général ?', ['Une facture normalisée ou un document en tenant lieu', 'Un reçu manuscrit', 'Un devis', 'Un relevé bancaire'], ['Art. 25, 1° : facture normalisée ou document en tenant lieu délivré par un assujetti.'], DEF('25', 361)),
  vf('facture', 1, 'permanent', 'fa.qr', 'La facture normalisée porte un code d’authentification et un code QR.', true, ['Art. 26, l : code d’authentification de la transaction et code QR.'], DEF('26', 362)),

  fa2('fa.euf', 'Une petite entreprise n’a aucun logiciel de facturation. Quel outil dématérialisé lui est destiné ?', ['L’e-UF', 'L’e-MCF', 'Le SFE', 'Le MCF physique'], ['Art. 9 : l’e-UF est destiné aux entreprises qui n’ont pas de système de facturation. L’e-MCF est pour celles qui ont un système homologué (art. 10).'], DEF('9', '357-358')),
  fa2('fa.import', 'Pour une importation, sur quel document figure la TVA déductible ?', ['La déclaration de mise à la consommation', 'La facture du fournisseur étranger', 'La lettre de voiture', 'Le bon de commande'], ['Art. 25, 2° : déclaration de mise à la consommation délivrée par la douane.'], DEF('25', 361)),
  fa2('fa.sanction', 'La TVA non facturée est de 3 000 000 FC, sur une seule facture non délivrée. Quelle amende s’applique la première fois ?', ['15 000 000 FC', '10 000 000 FC', '3 000 000 FC', '30 000 000 FC'], ['Art. 74 sexies : cinq fois la TVA non facturée, avec un minimum de 10 000 000 FC par facture.', '5 × 3 000 000 = 15 000 000 FC, au-dessus du minimum.'], TV('74 sexies', '246-247')),
  fa2('fa.mentionindue', 'Un non-assujetti écrit la TVA sur sa facture. Quelle est la conséquence ?', ['Il doit reverser cette TVA du seul fait de sa mention', 'Aucune, car il n’est pas assujetti', 'Le client la déduit et rien n’est dû', 'La facture devient une quittance'], ['Art. 59 : toute personne qui mentionne la TVA en est redevable du seul fait de sa mention.'], TV('59', 239)),
  fa2('fa.omission', 'Une société (personne morale) omet deux mentions obligatoires sur une facture. Quelle amende s’applique ?', ['1 500 000 FC', '750 000 FC', '500 000 FC', '250 000 FC'], ['Art. 97 bis : 750 000 FC par omission pour une personne morale ; 2 × 750 000 = 1 500 000 FC.'], P4('97 bis', 469)),

  // ==================== RECONSTITUTION ====================
  re1('re.matieres', 'Comment calcule-t-on les matières consommées ?', ['Stock initial + achats − stock final', 'Stock initial − achats + stock final', 'Achats + stock final − stock initial', 'Achats − stock initial − stock final'], ['Guide, p. 43 : D = A + B − C (stock initial, achats, stock final).'], GCP(43)),
  re1('re.stock', 'Stock initial 200, achats 900, stock final 100. Quel est le prix d’achat des marchandises vendues ?', ['1 000', '800', '1 100', '1 200'], ['Équation de stock : 200 + 900 − 100 = 1 000.'], GCP(43)),
  re1('re.coherence', 'À quoi sert la reconstitution de la production à partir des matières consommées ?', ['À recalculer le niveau réel des ventes', 'À fixer le salaire du personnel', 'À calculer l’amortissement', 'À établir le quitus fiscal'], ['Guide, p. 4 : cette reconstitution, qui recalcule le niveau réel des ventes, est un test de cohérence.'], GSP(4)),
  re1('re.circularisation', 'Que fait le vérificateur quand il « circularise » ?', ['Il demande aux tiers (clients, fournisseurs, banques) de confirmer les opérations', 'Il visite tous les magasins', 'Il recopie le grand livre', 'Il ferme provisoirement l’entreprise'], ['Guide, p. 4 : validation par confirmation extérieure auprès des tiers.'], GSP(4)),

  re2('re.marge', 'Coût d’achat des marchandises vendues : 80 000 000 FC. Marge brute : 20 000 000 FC. Quel est le taux de marge brute selon le guide ?', ['25 %', '20 %', '80 %', '400 %'], ['Taux = marge brute ÷ coût d’achat des marchandises vendues × 100 = 20 ÷ 80 = 25 %.', '20 % serait la marge rapportée aux ventes.'], GCP(31)),
  re2('re.cadissimule', 'Achats dissimulés découverts : 40 000 000 FC, entièrement vendus. Taux de marge brute : 25 % du coût d’achat. Quel chiffre d’affaires est éludé ?', ['50 000 000 FC', '40 000 000 FC', '10 000 000 FC', '53 333 333 FC'], ['40 000 000 × (1 + 25 %) = 50 000 000 FC.', 'Le guide utilise le taux de marge brute pour reconstituer le CA éludé en cas de dissimulation d’achats.'], GCP(31)),
  re2('re.ecartpositif', 'Le prix d’achat reconstitué dépasse le prix déclaré (écart positif). Qu’est-ce que cela signifie ?', ['Le prix d’achat des marchandises vendues a été minoré, donc des recettes aussi', 'Des charges fictives ont été passées', 'Le stock final est nul', 'L’entreprise a droit à un remboursement'], ['Guide, p. 43 : l’écart positif signale une minoration, avec la minoration des recettes correspondantes. L’écart négatif peut révéler une charge fictive (p. 44).'], GCP('43-44')),
  re2('re.encaissement', 'Prestataire de services : produits TTC 1 160, clients 300 à l’ouverture et 200 à la clôture, pas d’acomptes. Quels encaissements théoriques TTC ?', ['1 260', '1 060', '1 160', '1 660'], ['H = C + D − E − F + G = 1 160 + 300 − 200 = 1 260.'], GCP(39)),

  // ==================== IMPÔT MOBILIER (AVANT 2026) ====================
  im4('im.etrangere', 'Exercice 2023. Une société par actions étrangère a une succursale en RDC. Revenus imposés à l’impôt professionnel : 500 000 000 FC, sans revenus locatifs. Quel impôt mobilier est dû ?', ['40 000 000 FC', '100 000 000 FC', '50 000 000 FC', '200 000 000 FC'], ['Art. 14 : base forfaitaire de 40 % des revenus imposés = 200 000 000 FC.', 'Art. 26 : 200 000 000 × 20 % = 40 000 000 FC.', 'Depuis le 01/01/2025, l’art. 26 LF n° 24/011 porte cette base à 50 % : l’impôt serait de 50 000 000 FC.'], ICR('14 et 26', '71 et 75')),
  im4('im.dissimule', 'Avant 2026, des recettes dissimulées de 100 000 000 FC sont réintégrées. L’IBP est de 30 %. Quel impôt mobilier s’ajoute ?', ['14 000 000 FC', '20 000 000 FC', '30 000 000 FC', '6 000 000 FC'], ['Art. 15 bis : base = réintégrations nettes de l’impôt sur les bénéfices = 100 000 000 − 30 000 000 = 70 000 000 FC.', '70 000 000 × 20 % = 14 000 000 FC.'], ICR('15 bis', '71-72')),
  im4('im.redevance', 'Redevances brutes : 80 000 000 FC, sans preuve des frais du bénéficiaire. Quel impôt mobilier ?', ['11 200 000 FC', '16 000 000 FC', '4 800 000 FC', '24 000 000 FC'], ['Art. 13, 8° : sans éléments probants, les frais sont fixés à 30 % du brut. Base : 56 000 000 FC.', '56 000 000 × 20 % = 11 200 000 FC.'], ICR('13, 8° et 26', '70 et 75')),
  im4('im.charge', 'Une société verse 80 000 000 FC de dividendes nets et prend l’impôt mobilier à sa charge. Quel impôt est dû ?', ['20 000 000 FC', '16 000 000 FC', '19 200 000 FC', '24 000 000 FC'], ['Art. 21 : l’impôt pris en charge par le débiteur est ajouté aux revenus.', 'Base : 80 000 000 ÷ (1 − 20 %) = 100 000 000 FC ; impôt : 20 000 000 FC.'], ICR('21 et 26', '73 et 75')),
  im4('im.liquidation', 'Liquidation : 900 000 000 FC répartis entre les associés ; capital réellement libéré restant à rembourser : 400 000 000 FC. Quel impôt mobilier ?', ['100 000 000 FC', '180 000 000 FC', '80 000 000 FC', '150 000 000 FC'], ['Art. 17 : base = sommes réparties − capital libéré = 500 000 000 FC ; × 20 % = 100 000 000 FC.'], ICR('17 et 26', '72 et 75')),

  // ==================== IBPPE / NON-RÉSIDENTS (AVANT 2026) ====================
  pe4('pe.brut', 'Un prestataire non établi en RDC facture 200 000 000 FC et déclare 60 000 000 FC de frais. Quel impôt retient-on avant 2026 ?', ['28 000 000 FC', '19 600 000 FC', '42 000 000 FC', '60 000 000 FC'], ['Art. 29, dernier alinéa : ces revenus sont imposables sur leur montant brut.', 'Art. 83 : 200 000 000 × 14 % = 28 000 000 FC.'], ICR('29 et 83', '77 et 117')),
  pe4('pe.etablissement', 'Une société étrangère sans installation exerce en RDC, sous sa propre raison sociale, une activité professionnelle pendant sept mois. Comment l’impose-t-on avant 2026 ?', ['Comme ayant un établissement, sur ses bénéfices réalisés en RDC', 'À 14 % du brut seulement', 'Elle n’est pas imposable', 'À 20 % des dividendes seulement'], ['Art. 69 : activité directe d’au moins six mois = établissement permanent ou fixe.', 'Art. 68 : elle est imposable sur les bénéfices de cet établissement.'], ICR('68 et 69', 112)),
  pe4('pe.siege', 'La succursale congolaise d’une société étrangère déduit une quote-part des frais généraux du siège situé à l’étranger. Est-ce admis avant 2026 ?', ['Non, ces frais ne sont pas admis en déduction', 'Oui, sans limite', 'Oui, dans la limite de 14 %', 'Oui, si la facture est en francs congolais'], ['Art. 72 : les frais généraux et d’administration du siège situé à l’étranger ne sont pas déductibles.'], ICR('72', 114)),
  pe4('pe.reassurance', 'Un assureur congolais paie des primes de réassurance à une société non-résidente. Quelle est la position du Directeur Général ?', ['L’impôt de 14 % est dû ; l’exonération du Code des assurances ne vise que la TVA', 'Tout est exonéré par le Code des assurances', 'Seule la TVA de 16 % est due', 'L’impôt est dû au taux de 30 %'], ['Lettre n° 0023/2022 : l’art. 508 du Code des assurances n’exonère que la TVA.'], f('Lettre du Directeur Général des Impôts n° 0023/2022', 'DG', undefined, 'n° 0023/2022', undefined, "jusqu'au 31/12/2025")),
  pe4('pe.agent', 'Un agent non indépendant signe habituellement en RDC des contrats au nom d’une société étrangère. Quelle est la conséquence ?', ['La société a un établissement permanent en RDC', 'Seul l’agent est imposable', 'Aucune, faute de bureau', 'La société paie seulement la TVA'], ['Art. 69 bis, a : le pouvoir de conclure des contrats, exercé habituellement, crée un établissement permanent ou fixe.'], ICR('69 bis', 113)),

  // ==================== COMPTABILITÉ ====================
  co4('co.residuelle', 'Machine : coût d’entrée 120 000 000 FC, valeur résiduelle prévisionnelle 20 000 000 FC, durée d’utilité 5 ans, mode linéaire. Quelle est l’annuité comptable ?', ['20 000 000 FC', '24 000 000 FC', '28 000 000 FC', '25 000 000 FC'], ['Art. 45 : montant amortissable = coût d’entrée − valeur résiduelle = 100 000 000 FC ; ÷ 5 = 20 000 000 FC.'], AU('45', 34)),
  co4('co.cout', 'Immobilisation : prix 50 000 000, remise 5 000 000, escompte de règlement 1 000 000, transport 2 000 000, installation 3 000 000 FC, plus une TVA récupérable de 7 000 000 FC. Quel est le coût d’acquisition ?', ['49 000 000 FC', '50 000 000 FC', '56 000 000 FC', '44 000 000 FC'],
    ['Art. 37 : prix net de remise et d’escompte, hors taxe récupérable, plus frais accessoires et installation.', '50 − 5 − 1 + 2 + 3 = 49 millions de FC.'], AU('37', 29)),
  co4('co.depreciation', 'Valeur nette comptable d’un matériel : 30 000 000 FC. Valeur actuelle : 22 000 000 FC. L’exercice est déficitaire. Que fait-on ?', ['Une dépréciation de 8 000 000 FC, obligatoire même sans bénéfice', 'Rien, car l’exercice est déficitaire', 'Une provision au passif de 22 000 000 FC', 'Une réévaluation de 8 000 000 FC'], ['Art. 46 : l’actif est déprécié si la valeur nette comptable dépasse la valeur actuelle, même en l’absence de bénéfice.'], AU('46', 36)),
  co4('co.plusvalue', 'À l’inventaire, un terrain acquis 60 000 000 FC vaut 90 000 000 FC, hors réévaluation. Quelle valeur garde-t-on au bilan ?', ['60 000 000 FC', '90 000 000 FC', '75 000 000 FC', '30 000 000 FC'], ['Art. 43 : si la valeur d’inventaire est supérieure à la valeur d’entrée, celle-ci est maintenue, sauf cas prévus par la législation.'], AU('43', 33)),
  co4('co.correction', 'Une erreur de l’exercice en cours est découverte en comptabilité. Comment la corrige-t-on ?', ['Par inscription en négatif de l’élément erroné, puis l’écriture exacte', 'En effaçant l’écriture', 'En modifiant le montant dans le journal', 'En attendant l’exercice suivant'], ['Art. 20 : la correction se fait exclusivement par inscription en négatif, puis l’enregistrement exact est passé.'], AU('20', 21)),

  // ==================== CONTENTIEUX ====================
  ct1('ct.def', 'Qu’est-ce que le contentieux fiscal ?', ['L’ensemble des litiges entre un contribuable et l’administration fiscale', 'La liste des impôts dus par une entreprise', 'Le paiement de l’impôt en retard', 'Le contrôle des stocks'], ['Cours, p. 5 : litiges relatifs à l’impôt, à sa liquidation, sa notification, son recouvrement ou aux sanctions.'], f('Instruction du contentieux (cours)', 'CTX', undefined, 'p. 5')),
  ct1('ct.prealable', 'Avant d’aller devant le juge de l’impôt, que doit faire le contribuable ?', ['Introduire une réclamation écrite auprès de l’Administration', 'Payer la totalité de l’impôt', 'Porter plainte au parquet', 'Demander un quitus fiscal'], ['Art. 104 : la réclamation écrite précède toute saisine du juge, sans justifier du paiement de l’impôt.'], P4('104', 473)),
  ct1('ct.delai', 'De combien de temps dispose-t-on pour réclamer contre une imposition ?', ['Trois mois', 'Vingt jours', 'Un mois', 'Deux ans'], ['Art. 104 : trois mois à partir de la déclaration ou de la réception de l’avis de mise en recouvrement.'], P4('104', 473)),
  ct1('ct.juge', 'Devant quelle juridiction conteste-t-on une décision de rejet sur l’imposition ?', ['La Cour administrative d’appel', 'Le Tribunal de commerce', 'Le Tribunal de paix', 'La Cour des comptes'], ['Art. 108 : recours devant la Cour administrative d’appel, dans les trois mois.'], P4('108', 476)),
  vf('contentieux', 1, 'permanent', 'ct.motivee', 'Une réclamation sans aucun motif est recevable.', false, ['Art. 104 : pour être recevable, la réclamation doit être motivée.'], P4('104', 473)),

  // ==================== ASSIETTE ET PÉNALITÉS ====================
  as1('as.recouvrement', 'Un impôt déclaré est payé en retard. Quelle majoration de recouvrement s’applique ?', ['2 % par mois de retard', '20 % une seule fois', '10 % par mois', '50 % une seule fois'], ['Art. 91 : 2 % des droits dus par mois de retard, tout mois commencé comptant en entier.'], P4('91', 467)),
  as1('as.redressement', 'À la suite d’un redressement, quelle majoration s’applique la première fois ?', ['20 % de l’impôt éludé', '50 % de l’impôt éludé', '2 % de l’impôt éludé', '100 % de l’impôt éludé'], ['Art. 89 : 20 %, portés à 40 % en cas de récidive.'], P4('89', 466)),
  as1('as.amende', 'Que sanctionnent les amendes administratives ?', ['Le non-respect des formalités comptables et fiscales', 'Seulement le retard de paiement', 'Seulement la fraude pénale', 'Le refus de payer un salaire'], ['Loi n° 004/2003, Code des impôts p. 465 : elles répriment le non-respect des formalités et le mauvais comportement du contribuable ou du tiers.'], P4('84 et s.', 465)),
  as1('as.mois', 'L’impôt devait être payé en mars. Il est payé le 3 mai. Combien de mois compte-t-on pour la majoration de recouvrement ?', ['3 mois', '2 mois', '1 mois', '4 mois'], ['Art. 91 : du premier jour du mois où l’impôt devait être payé jusqu’au mois du paiement, tout mois commencé comptant : mars, avril, mai.'], P4('91', 467)),

  // ==================== LOIS DE FINANCES 2024 ET 2025 ====================
  rc3('rc.poursuites', 'Une société conteste devant le Receveur un acte de poursuites reçu en 2026. En combien de temps se prononce-t-il après son accusé de réception ?', ['72 heures', '8 jours', '20 jours', '3 mois'], ['Art. 72, al. 3 (mod. art. 43 LF n° 24/011) : accusé de réception dans les 48 heures, décision dans les 72 heures.', 'Avant 2024, le délai était de huit jours.'], LF5('43 (art. 72 Loi 004/2003)', 27)),
  rc3('rc.tribunal', 'Le Receveur rejette la contestation des poursuites en 2026. Quel délai pour saisir le Tribunal administratif ?', ['15 jours, sous peine de forclusion', '1 mois, sous peine de forclusion', '3 mois', '72 heures'], ['Art. 72, al. 4 (mod. art. 43 LF n° 24/011) : quinze jours à partir de la décision, ou de la fin du délai de 72 heures.'], LF5('43 (art. 72 Loi 004/2003)', 28)),
  ct3('ct.degrevement', 'En 2026, une grande entreprise a droit à un dégrèvement de 15 000 000 000 FC. Qui décide ?', ['Le Directeur des Grandes Entreprises', 'Le Directeur Général des Impôts', 'Le Ministre des Finances', 'Le Receveur des Impôts'], ['Art. 105 bis (mod. art. 50 LF n° 24/011) : le Directeur Général décide au-delà de 20 000 000 000 FC.', 'Avant 2025, le seuil était de 10 000 000 000 FC.'], LF5('50 (art. 105 bis Loi 004/2003)', 31)),
  ct3('ct.moyens', 'Jusqu’à quand un contribuable peut-il ajouter des moyens nouveaux à sa réclamation déposée en 2026 ?', ['30 jours à compter de la réception de la réclamation', 'Jusqu’à la décision de l’Administration', '3 mois à compter de l’avis de mise en recouvrement', 'Il ne peut rien ajouter'], ['Art. 105, al. 2 (mod. art. 49 LF n° 24/011) : trente jours au maximum, par écrit.'], LF5('49 (art. 105 Loi 004/2003)', 30)),
  ct3('ct.mediation', 'À quel moment peut-on saisir la Commission nationale de médiation fiscale ?', ['Après l’examen de la réclamation et avant le recours devant le juge', 'Avant toute réclamation', 'Après le jugement', 'Pendant la vérification sur place'], ['Art. 108 bis : elle intervient à l’issue de l’examen de la réclamation et seulement avant le recours juridictionnel.'], LFR5('9 (art. 108 bis Loi 004/2003)', 12)),
  pc3('pc.pv', 'En 2026, le vérificateur rejette la comptabilité et établit une taxation d’office. Que doit-il faire avant ?', ['Constater le rejet sur procès-verbal, sous peine de nullité', 'Obtenir l’accord du Receveur', 'Attendre la réponse à un avis de redressement', 'Fermer provisoirement l’établissement'], ['Art. 41 (mod. art. 37 LF n° 24/011) : le rejet de comptabilité et l’opposition au contrôle sont d’abord constatés sur procès-verbal. Le refus de contresigner y est mentionné.'], LF5('37 (art. 41 Loi 004/2003)', '24-25')),
  as3('as.sanscalcul', 'En 2026, une grande entreprise ne dépose pas une déclaration ne servant pas au calcul de l’impôt. Quelle amende ?', ['5 000 000 FC', '500 000 FC', '2 500 000 FC', '250 000 FC'], ['Art. 94 (mod. art. 29 LF n° 23/056) : 5 000 000 FC (grandes), 2 500 000 FC (moyennes et ASBL), 250 000 FC (petite taille).'], LF4('29 (art. 94 Loi 004/2003)', 22)),
  as3('as.renseignements', 'Une moyenne entreprise refuse de répondre à une demande de renseignements hors contrôle. Quelle astreinte par jour en 2026 ?', ['150 000 FC', '100 000 FC', '250 000 FC', '25 000 FC'], ['Art. 92 (mod. art. 45 LF n° 24/011) : 250 000 FC (grandes), 150 000 FC (moyennes), 100 000 FC (petite taille).'], LF5('45 (art. 92 Loi 004/2003)', 29)),
  tv3('tv.deduction', 'Un assujetti ne dépose pas sa déclaration de TVA de mars 2026 et il est taxé d’office. TVA collectée : 32 000 000 FC ; TVA sur achats justifiée : 20 000 000 FC. Quelle TVA est due, hors pénalités ?', ['32 000 000 FC', '12 000 000 FC', '20 000 000 FC', '52 000 000 FC'], ['Art. 69 ter O.-L. n° 10/001 (art. 55 LF n° 24/011) : la taxation d’office fait perdre le droit à déduction de la période.'], LF5('55 (art. 69 ter O.-L. 10/001)', 33)),
];
