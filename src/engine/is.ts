// Contrôle guidé IS (Loi 23/053, exercices à partir de 2026) et IBP (OL 69/009, exercices antérieurs).
import { r2 } from './num';
import { arrondi88 } from './ipr';
import { BAREME_ANNUEL } from '../knowledge/rates';
import {
  type Module, type Resultat, type Valeurs, type Contexte, type Etape, type Manquement, type ChefPropose, type Champ, type PieceRequise,
  n, s, b, ouiNon, renseigne, lignes, ln, F, P, arrondi150, controleDelais, controlePieces, verdict, manquantes, aujourdhui, fr, jourOuvrableSuivant, echeanceReportee, alerteFerie, depuisAnnee,
} from './controle';

const COLS_REINT = [
  { id: 'libelle', libelle: 'Libellé', type: 'texte' as const },
  { id: 'montant', libelle: 'Montant (FC)', type: 'montant' as const },
  { id: 'article', libelle: 'Article / motif', type: 'texte' as const },
];
const COLS_PERTES = [
  { id: 'exercice', libelle: 'Exercice déficitaire (AAAA)', type: 'nombre' as const },
  { id: 'montant', libelle: 'Perte restant à reporter (FC)', type: 'montant' as const },
];
const COLS_PERTES_IBP = [
  ...COLS_PERTES,
  { id: 'minimum', libelle: 'Impôt minimum payé pour cet exercice en perte (FC)', type: 'montant' as const },
  { id: 'nonDeclaree', libelle: 'Déclaration absente ou déposée en retard', type: 'bool' as const },
];
const COLS_PERTES_IS = [
  ...COLS_PERTES,
  { id: 'nonDeclaree', libelle: 'Déclaration non déposée malgré la mise en demeure', type: 'bool' as const },
  { id: 'etranger', libelle: 'Perte d’une entreprise exploitée hors RDC', type: 'bool' as const },
];
const M = (id: string, libelle: string, textes: string[], aide?: string): Champ => ({ id, libelle, type: 'montant', groupe: 'controle', textes, ...(aide ? { aide } : {}) });
/** Réintégrations légales v7 (Loi 23/053), chacune réintégrée en totalité. */
export const REINT_TOTALES: { id: string; libelle: string; textes: string[]; motif: string }[] = [
  { id: 'r.isComptabilise', libelle: 'IS, minimum de perception ou impôts établis d’office comptabilisés en charges', textes: ['L23053.45'], motif: 'non déductibles (art. 45)' },
  { id: 'r.impotsTardifs', libelle: 'Autres impôts, droits et taxes acquittés hors délai', textes: ['L23053.45'], motif: 'seuls les impôts acquittés dans le délai sont déductibles (art. 45)' },
  { id: 'r.amendes', libelle: 'Amendes, transactions, confiscations, pénalités et honoraires y afférents', textes: ['L23053.50'], motif: 'non déductibles (art. 50, 3°)' },
  { id: 'r.provisions', libelle: 'Provisions non admises (hors gisements miniers, crédit et microfinance, assurances certifiées)', textes: ['L23053.50'], motif: 'non déductibles (art. 50, 5°)' },
  { id: 'r.personnelles', libelle: 'Dépenses personnelles et dépenses somptuaires (chasse, pêche, plaisance, résidences d’agrément…)', textes: ['L23053.50'], motif: 'non déductibles (art. 50, 1° et 6°)' },
  { id: 'r.location', libelle: 'Charges et amortissements de biens donnés en location (hors crédit-bail agréé BCC)', textes: ['L23053.50'], motif: 'non déductibles (art. 50, 4°)' },
  { id: 'r.siegeEtranger', libelle: 'Établissement stable : frais du siège étranger et frais exposés à l’étranger', textes: ['L23053.50'], motif: 'non déductibles (art. 50, 7°)' },
  { id: 'r.etnc', libelle: 'Sommes versées à des personnes établies dans un État ou territoire non coopératif', textes: ['L23053.48'], motif: 'non déductibles (art. 48)' },
  { id: 'r.lieesSansPreuve', libelle: 'Sommes versées à des personnes liées sans preuve du service, de sa non-disponibilité en RDC ou du prix de pleine concurrence', textes: ['L23053.46'], motif: 'triple condition non remplie (art. 46)' },
  { id: 'r.privilegie', libelle: 'Sommes versées à des personnes situées dans un pays à régime fiscal privilégié sans preuve de réalité ou de pleine concurrence', textes: ['L23053.47'], motif: 'conditions non remplies (art. 47)' },
  { id: 'r.donsNonEligibles', libelle: 'Dons à des bénéficiaires non éligibles ou établis hors RDC (avant plafond de 0,5 %)', textes: ['L23053.44'], motif: 'bénéficiaires non visés par l’art. 44' },
  { id: 'r.commissionsAnonymes', libelle: 'Commissions, honoraires et rétributions sans identification des bénéficiaires', textes: ['L23053.26', 'L23053.117'], motif: 'ajoutés au bénéfice (art. 26) ; IRPP au taux le plus élevé à charge de la société (art. 117)' },
  { id: 'r.remNonDeclarees', libelle: 'Rémunérations non soumises à l’IRPP ou non déclarées aux impôts correspondants', textes: ['L23053.21', 'L23053.24'], motif: 'non déductibles (art. 21 et 24)' },
  { id: 'r.remExcessives', libelle: 'Rémunérations exagérées ou fictives d’associés dirigeants', textes: ['L23053.22'], motif: 'considérées comme bénéfices distribués (art. 22) : retenue RCM à examiner' },
  { id: 'r.fondsPropres', libelle: 'Rémunération des fonds propres, intérêts des capitaux de l’associé unique', textes: ['L23053.39'], motif: 'non déductibles (art. 39)' },
  { id: 'r.reevaluation', libelle: 'Supplément d’amortissement résultant d’une réévaluation', textes: ['L23053.133'], motif: 'neutralité de la réévaluation (art. 133)' },
  { id: 'r.subventionNonRapportee', libelle: 'Quote-part de subvention d’équipement non rapportée au résultat (art. 18)', textes: ['L23053.18'], motif: 'à rapporter au rythme des amortissements ou par fractions (art. 18)' },
  { id: 'r.ecartsConversion', libelle: 'Écarts de conversion mal traités (gain latent sur avoirs non pris en compte, perte latente sur créances ou dettes déduite)', textes: ['L23053.17'], motif: 'art. 17' },
  { id: 'r.degrevement', libelle: 'Dégrèvement d’un impôt déductible non porté en produit', textes: ['L23053.14', 'L23053.45'], motif: 'produit imposable de l’exercice où la société en est avisée (art. 14, 10° et 45)' },
  { id: 'r.interetsLiesConditions', libelle: 'Intérêts à une entité liée : principal non remboursé dans les 5 ans ou taux supérieur à la moyenne du pays du prêteur', textes: ['L23053.42'], motif: 'conditions 1° et 2° de l’art. 42 non remplies' },
];

function champsBenefice(is: boolean): Champ[] {
  const c: Champ[] = [
    { id: 'deposee', libelle: 'Déclaration souscrite', type: 'bool', groupe: 'declaration', requis: true },
    { id: 'dateDepot', libelle: 'Date de dépôt de la déclaration', type: 'date', groupe: 'declaration' },
    { id: 'apresMiseEnDemeure', libelle: 'Déposée après la mise en demeure (relance) ?', type: 'bool', groupe: 'declaration' },
    { id: 'beneficeDeclare', libelle: 'Bénéfice imposable déclaré (après pertes)', type: 'montant', groupe: 'declaration' },
    { id: 'impotDeclare', libelle: `${is ? 'IS' : 'IBP'} déclaré (y compris minimum)`, type: 'montant', groupe: 'declaration', requis: true },
    { id: 'caDeclare', libelle: 'Chiffre d’affaires déclaré (HT)', type: 'montant', groupe: 'declaration', requis: true, aide: is ? 'Base du minimum de 1 % (art. 57).' : 'Compte 70 (formulaire IBP).' },
    { id: 'soldePaye', libelle: 'Montant payé au dépôt (solde)', type: 'montant', groupe: 'declaration' },
    { id: 'datePaiement', libelle: 'Date de paiement du solde', type: 'date', groupe: 'declaration' },
    { id: 'resultatComptable', libelle: 'Résultat comptable avant impôt (compte de résultat)', type: 'montant', groupe: 'comptabilite', requis: true },
    { id: 'caComptable', libelle: 'Chiffre d’affaires HT selon la comptabilité', type: 'montant', groupe: 'comptabilite', requis: true },
    { id: 'reintegrations', libelle: 'Autres réintégrations (charges non déductibles, produits omis…)', type: 'table', groupe: 'controle', colonnes: COLS_REINT },
    { id: 'deductions', libelle: 'Déductions (produits non imposables justifiés…)', type: 'table', groupe: 'controle', colonnes: COLS_REINT },
    { id: 'pertes', libelle: 'Pertes antérieures reportables', type: 'table', groupe: 'comptabilite', colonnes: is ? COLS_PERTES_IS : COLS_PERTES_IBP },
  ];
  if (is) {
    c.push(
      { id: 'dons', libelle: 'Versements à des organismes d’utilité publique, Fonds social, sport (art. 44)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.44'] },
      { id: 'cadeaux', libelle: 'Cadeaux et objets publicitaires (art. 49, 1°)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.49'] },
      { id: 'representation', libelle: 'Frais de représentation (art. 49, 2°)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.49'] },
      { id: 'communication', libelle: 'Frais de communication hors internet (art. 49, 7°)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.49'] },
      { id: 'redevancesLiees', libelle: 'Redevances versées à des entités liées (art. 43)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.43'] },
      { id: 'interetsLies', libelle: 'Intérêts versés à des entités liées (art. 42)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.42'] },
      { id: 'resultatRetraite', libelle: 'Résultat retraité (art. 42 : résultat des activités ordinaires + intérêts, IS, provisions et amortissements déductibles)', type: 'montant', groupe: 'comptabilite' },
      ...REINT_TOTALES.map((r) => M(r.id, r.libelle, r.textes)),
      M('rdDeduite', 'R&D appliquée (projets individualisés) déduite sur l’exercice', ['L23053.49']),
      M('rdBase', 'Total des dépenses de R&D engagées à l’exercice précédent et aux trois antérieurs (base d’amortissement)', ['L23053.49'], 'Amortissement de 25 % l’an sur les 4 exercices suivant l’engagement.'),
      M('interetsAssocies', 'Intérêts des comptes courants d’associés comptabilisés', ['L23053.40']),
      M('avancesAssocies', 'Sommes mises à disposition par les associés (moyenne de l’exercice)', ['L23053.40']),
      { id: 'tauxBCC', libelle: 'Taux des avances de la BCC pendant l’exercice', type: 'taux', groupe: 'controle', textes: ['L23053.40'] },
      { id: 'conventionAssocies', libelle: 'Convention de prêt écrite et enregistrée', type: 'bool', groupe: 'controle', textes: ['L23053.40'] },
      { id: 'capitalLibere', libelle: 'Capital social entièrement libéré', type: 'bool', groupe: 'controle', textes: ['L23053.40'] },
      M('avancesDirigeants', 'Dont sommes mises à disposition par les associés dirigeants', ['L23053.40']),
      M('capitalLibereMontant', 'Capital social libéré', ['L23053.40']),
      M('dejaImposes', 'Revenus déjà imposés inclus dans le résultat (retenue libératoire subie)', ['L23053.55']),
      { id: 'changementExploitation', libelle: 'Achat d’une entreprise déficitaire, changement complet d’activité ou transformation profonde', type: 'bool', groupe: 'controle', textes: ['L23053.52'] },
      { id: 'subv.montant', libelle: 'Subvention d’équipement reçue (art. 18)', type: 'montant', groupe: 'comptabilite', textes: ['L23053.18'] },
      { id: 'subv.nature', libelle: 'Subvention affectée à une immobilisation', type: 'choix', groupe: 'comptabilite', options: [{ v: 'amort', l: 'amortissable' }, { v: 'nonAmort', l: 'non amortissable' }], textes: ['L23053.18'] },
      { id: 'subv.prixRevient', libelle: 'Prix de revient de l’immobilisation amortissable subventionnée', type: 'montant', groupe: 'comptabilite', textes: ['L23053.18'] },
      { id: 'subv.dotation', libelle: 'Amortissement de l’exercice sur cette immobilisation', type: 'montant', groupe: 'comptabilite', textes: ['L23053.18'] },
      { id: 'subv.duree', libelle: 'Durée d’inaliénabilité prévue par l’acte (années ; vide = sans clause)', type: 'nombre', groupe: 'comptabilite', textes: ['L23053.18'] },
      { id: 'subv.rapportee', libelle: 'Quote-part de subvention comprise dans le résultat comptable de l’exercice', type: 'montant', groupe: 'comptabilite', textes: ['L23053.18'] },
      { id: 'ecart.avoirsGainNonPris', libelle: 'Gain latent de conversion sur avoirs en devises non compris dans le résultat (art. 17)', type: 'montant', groupe: 'controle', textes: ['L23053.17'] },
      { id: 'ecart.creancesPerteDeduite', libelle: 'Perte latente de conversion sur créances ou dettes en devises déduite (art. 17)', type: 'montant', groupe: 'controle', textes: ['L23053.17'] },
      { id: 'ecart.creancesGainCompris', libelle: 'Gain latent de conversion sur créances ou dettes en devises compris dans le résultat (art. 17)', type: 'montant', groupe: 'controle', textes: ['L23053.17'] },
      { id: 'es.assurance', libelle: 'Non-résident : assureur percevant des primes en RDC ou y assurant des risques par un agent dépendant (hors réassurance)', type: 'bool', groupe: 'controle', textes: ['L23053.8'] },
      { id: 'nonResident', libelle: 'Société non-résidente', type: 'bool', groupe: 'controle', textes: ['L23053.7'] },
      { id: 'es.installation', libelle: 'Non-résident : installation fixe en RDC (bureau, agence, dépôt, chantier d’extraction…)', type: 'bool', groupe: 'controle', textes: ['L23053.8'] },
      { id: 'es.moisActivite', libelle: 'Non-résident : durée d’activité ou de services en RDC (mois)', type: 'nombre', groupe: 'controle', textes: ['L23053.8'] },
      { id: 'es.moisChantier', libelle: 'Non-résident : durée du chantier, du montage ou de la supervision (mois)', type: 'nombre', groupe: 'controle', textes: ['L23053.8'] },
      { id: 'es.agent', libelle: 'Non-résident : agent dépendant concluant des contrats ou gérant un stock en RDC', type: 'bool', groupe: 'controle', textes: ['L23053.8'] },
      { id: 'optionIS', libelle: 'Société de personnes ayant opté pour l’IS', type: 'bool', groupe: 'controle', textes: ['L23053.4'] },
      { id: 'optionNotifiee3mois', libelle: 'PV d’option notifié dans les trois mois du début de l’exercice', type: 'bool', groupe: 'controle', textes: ['L23053.4'] },
      { id: 'entitesLiees', libelle: 'Entreprise dépendante d’un groupe étranger (prix de transfert)', type: 'bool', groupe: 'controle', textes: ['L23052.24ter', 'L23053.53'] },
      { id: 'exemption', libelle: 'Exemption ou exonération d’IS invoquée par le contribuable', type: 'bool', groupe: 'controle', aide: 'Cas listés dans Guide › Notions essentielles IS-IRPP : État et organismes publics, coopératives agricoles, ASBL, ONG, enseignement technique, GIE, transport international sous réciprocité.' },
      { id: 'comptaInformatisee', libelle: 'Comptabilité tenue au moyen d’un système informatisé', type: 'bool', groupe: 'controle', textes: ['LFR26032.11'] },
      { id: 'impotReference', libelle: 'IS de l’exercice précédent + suppléments (base des acomptes, art. 57 bis)', type: 'montant', groupe: 'controle', textes: ['LF25060.31'] },
      { id: 'acompte1', libelle: '1er acompte versé', type: 'montant', groupe: 'declaration' },
      { id: 'dateAcompte1', libelle: 'Date du 1er acompte', type: 'date', groupe: 'declaration' },
      { id: 'acompte2', libelle: '2e acompte versé', type: 'montant', groupe: 'declaration' },
      { id: 'dateAcompte2', libelle: 'Date du 2e acompte', type: 'date', groupe: 'declaration' },
      { id: 'acompte3', libelle: '3e acompte versé', type: 'montant', groupe: 'declaration' },
      { id: 'dateAcompte3', libelle: 'Date du 3e acompte', type: 'date', groupe: 'declaration' },
    );
  } else {
    c.push({ id: 'regimeIBP', libelle: 'Régime de l’entreprise', type: 'choix', groupe: 'controle', requis: true, textes: ['PET.2', 'PET.6', 'PET.8', 'PET.9', 'PET.11'],
      aide: 'Micro-entreprise : chiffre d’affaires jusqu’à 10 millions FC. Petite entreprise : moins de 80 millions FC. Le droit commun s’applique après deux années de suite à 80 millions FC ou plus, ou sur option écrite.',
      options: [{ v: 'dc', l: 'Droit commun (80 millions FC ou plus, ou option écrite)' }, { v: 'pe-vente', l: 'Petite entreprise, vente (1 % du CA)' }, { v: 'pe-service', l: 'Petite entreprise, services (2 % du CA)' }, { v: 'micro', l: 'Micro-entreprise (forfait de 30 000 FC)' }] });
    c.push({ id: 'moisActivite', libelle: 'Activité commencée dans l’année : nombre de mois, tout mois commencé compté', type: 'nombre', groupe: 'controle', textes: ['ICR.92'], aide: 'Vide si l’activité existait déjà en janvier. Exemple : début en octobre = 3.' });
    c.push({ id: 'acomptesVerses', libelle: 'Acomptes IBP versés pendant l’exercice', type: 'montant', groupe: 'declaration' });
    c.push({ id: 'impotReference', libelle: 'IBP de l’année précédente, avec ses suppléments (base des acomptes)', type: 'montant', groupe: 'controle', textes: ['L00603.2', 'LF23056.39', 'LF24011.60'], aide: 'Droit commun seulement. Vide : les acomptes attendus ne sont pas calculés.' });
    c.push({ id: 'tailleIBP', libelle: 'Année sans chiffre d’affaires : taille de l’entreprise', type: 'choix', groupe: 'controle', textes: ['ICR.92', 'LF23056.37'], aide: 'Droit commun, entreprise en activité, chiffre d’affaires égal à 0. Vide : le forfait n’est pas ajouté au calcul.',
      options: [{ v: 'ge', l: 'Grande entreprise (2 500 000 FC)' }, { v: 'me', l: 'Moyenne entreprise (750 000 FC)' }] });
  }
  return c;
}

const PIECES_IS: PieceRequise[] = [
  { id: 'is.bilan', libelle: 'Bilan', textes: ['L23052.13'], sanction: 'Absence d’annexe à la déclaration : l’art. 93 prévoit 100 000 FC par annexe (200 000 FC en récidive) pour l’impôt sur les bénéfices et profits ; application à l’IS à confirmer.' },
  { id: 'is.cr', libelle: 'Compte de résultat', textes: ['L23052.13'] },
  { id: 'is.tft', libelle: 'Tableau des flux de trésorerie', textes: ['L23052.13'] },
  { id: 'is.tvcp', libelle: 'Tableau de variation des capitaux propres', textes: ['L23052.13'] },
  { id: 'is.notes', libelle: 'Notes annexes (Acte uniforme révisé du 26/01/2017)', textes: ['L23052.13'] },
  { id: 'is.contreseing', libelle: 'Contreseing du conseil ou du comptable', textes: ['L23052.13'] },
  { id: 'is.certif', libelle: 'Certification des états financiers par un expert-comptable inscrit à l’ONEC', textes: ['L004.14', 'LF23056.28'], sanction: 'Sous peine de rejet des états financiers (art. 14). Depuis 2024 : amende de 100 000 000 FC, 200 000 000 FC en récidive (art. 93 ter).' },
  { id: 'is.ventes', libelle: 'Relevé récapitulatif des ventes à des « commerçants » ou « fabricants »', textes: ['L23052.13'] },
  { id: 'is.dons', libelle: 'Relevé des versements (montants, dates, bénéficiaires)', textes: ['L23053.44'], condition: (v) => n(v, 'dons') > 0, conditionLibelle: 'dons déduits' },
  { id: 'is.tp', libelle: 'Déclaration annuelle des prix de transfert, par voie électronique, dans le délai de la déclaration IS', textes: ['LF25060.26', 'LF25060.25'], condition: (v) => b(v, 'entitesLiees'), conditionLibelle: 'entreprise liée à des entreprises situées hors de RDC et soumise à l’obligation documentaire (CA HT ou actif brut ≥ 10 milliards FC, art. 24 bis)', sanction: 'Amende de 100 000 000 FC (art. 93 bis, modifié par l’art. 34 LF n° 25/060).' },
  { id: 'is.pvag', libelle: 'Procès-verbal de l’Assemblée générale ordinaire approuvant les états financiers (dépôt dans les dix jours)', textes: ['LF25060.19'] },
  { id: 'is.convention', libelle: 'Convention de prêt d’associé écrite et enregistrée', textes: ['L23053.40'], condition: (v) => n(v, 'interetsAssocies') > 0, conditionLibelle: 'intérêts de comptes d’associés' },
  { id: 'is.intragroupe', libelle: 'Contrats et preuves des services rendus par les entités liées', textes: ['L23053.46'], condition: (v) => b(v, 'entitesLiees'), conditionLibelle: 'entreprise liée' },
  { id: 'is.subvention', libelle: 'Acte d’octroi de la subvention d’équipement', textes: ['L23053.18'], condition: (v) => n(v, 'r.subventionNonRapportee') > 0 || n(v, 'subv.montant') > 0, conditionLibelle: 'subvention d’équipement' },
  { id: 'is.paiement', libelle: 'Formulaire de déclaration daté et signé, accompagné de l’attestation de paiement délivrée par la banque', textes: [], sources: [{ doc: 'ISIRPP', loc: 'p. 2' }, { doc: 'DEPLIANT_IS' }] },
  { id: 'is.exemption', libelle: 'Statuts et justificatif de l’exemption ou de l’exonération invoquée', textes: [], sources: [{ doc: 'ISIRPP', loc: 'p. 3-4' }], condition: (v) => b(v, 'exemption'), conditionLibelle: 'exemption ou exonération invoquée' },
  { id: 'is.fichiers', libelle: 'Copie des fichiers des écritures comptables sous forme dématérialisée (vérifications à partir du 07/08/2026)', textes: ['LFR26032.11'], condition: (v) => b(v, 'comptaInformatisee'), conditionLibelle: 'comptabilité informatisée' },
];
const PIECES_IBP: PieceRequise[] = [
  { id: 'ibp.ef', libelle: 'États financiers (bilan, compte de résultat, TFT, notes)', textes: ['L004.13'], sanction: 'Absence d’annexes : 100 000 FC par annexe, 200 000 FC en récidive (art. 93).' },
  { id: 'ibp.certif', libelle: 'Certification des états financiers (expert-comptable ONEC)', textes: ['L004.14', 'LF23056.28'], sanction: 'Sous peine de rejet des états financiers (art. 14). Depuis 2024 : amende de 100 000 000 FC, 200 000 000 FC en récidive (art. 93 ter).',
    // Certification par un expert-comptable : art. 42 LF n° 22/071, en 2023 (exercice 2022, déclaré en avril 2023). Amende : art. 28 LF n° 23/056, en 2024 (exercice 2023).
    pour: (p) => { const an = Number(p.slice(0, 4)); return an < 2022 ? null : an < 2023 ? { textes: ['L004.14'], sanction: 'Sous peine de rejet des états financiers (art. 14).' } : {}; } },
  { id: 'ibp.contreseing', libelle: 'Pièces de la déclaration certifiées exactes par le redevable et contresignées par son comptable ou son conseil (exercices 2020 et 2021)', textes: ['L004.14.2003'], pour: (p) => (Number(p.slice(0, 4)) < 2022 ? {} : null) },
];

/** IBP des petites et micro-entreprises, avant 2026 (O.-L. n° 13/006) : impôt sur le chiffre d'affaires ou forfait. */
function petiteTaille(v: Valeurs, ctx: Contexte, reg: string): Resultat {
  const etapes: Etape[] = [], m: Manquement[] = [], chefs: ChefPropose[] = [];
  const ex = ctx.periode.slice(0, 4), an = Number(ex), ref = ctx.dateControle || aujourdhui();
  const CA = Math.max(n(v, 'caComptable'), n(v, 'caDeclare')), micro = reg === 'micro';
  const sMicro = ctx.taux('ibp.seuil.micro'), sPE = ctx.taux('ibp.seuil.pe');
  const naturel = CA <= sMicro ? 'micro-entreprise' : CA < sPE ? 'petite entreprise' : 'droit commun';
  etapes.push({ libelle: 'Chiffre d’affaires de l’année (le plus élevé : comptabilité ou déclaration)', resultat: CA, unite: 'FC' });
  etapes.push({ libelle: 'Régime selon le chiffre d’affaires', formule: `micro-entreprise ≤ ${F(sMicro)} < petite entreprise < ${F(sPE)} ≤ droit commun`, resultat: naturel, textes: ['PET.2'] });
  let bloque = '';
  if (!micro && CA > 0 && CA <= sMicro) bloque = `Régime à vérifier : avec ${F(CA)} de chiffre d’affaires, l’entreprise est une micro-entreprise`;
  if ((micro && CA > sMicro) || (!micro && CA >= sPE)) etapes.push({ libelle: 'Limite du régime dépassée : le changement de régime vient après deux années de suite au-dessus de la limite, ou en cas de minoration avérée. Vérifiez l’année précédente', resultat: 'à vérifier', textes: ['PET.8', ...(micro ? ['PET.13'] : []), ...(an >= 2025 ? ['LF24011.58'] : [])], alerte: true });
  if (n(v, 'caComptable') > n(v, 'caDeclare') + 0.5 && renseigne(v, 'caDeclare')) m.push({ id: 'ca', gravite: 'majeur', libelle: 'Chiffre d’affaires minoré dans la déclaration', faits: `CA comptable ${F(n(v, 'caComptable'))} ; CA déclaré ${F(n(v, 'caDeclare'))}.`, droit: 'Une minoration avérée qui a faussé la catégorie de l’entreprise entraîne le reclassement au droit commun (art. 8, al. 2 O.-L. n° 13/006).', textes: ['PET.8'], consequence: 'Écart à justifier ; vérifier si la catégorie change.' });
  let du: number;
  if (micro) {
    du = ctx.taux('ibp.micro');
    etapes.push({ libelle: 'Impôt forfaitaire annuel des micro-entreprises', resultat: du, unite: 'FC', textes: ['PET.11'] });
    etapes.push({ libelle: 'Une micro-entreprise n’est pas soumise à la vérification de comptabilité : le contrôle se limite au recensement, à l’évaluation du chiffre d’affaires et au paiement du forfait', resultat: '—', textes: ['PET.12', ...(an >= 2025 ? ['LF24011.59'] : [])] });
  } else {
    const t = ctx.taux(reg === 'pe-service' ? 'ibp.pe.service' : 'ibp.pe.vente');
    du = CA > 0 ? r2(arrondi88(CA) * t) : ctx.taux('ibp.sansca.pe');
    etapes.push(CA > 0 ? { libelle: `IBP de la petite entreprise (${reg === 'pe-service' ? 'services' : 'vente'})`, formule: `chiffre d’affaires × ${P(t)}`, valeurs: `${F(arrondi88(CA))} × ${P(t)}`, resultat: du, unite: 'FC', textes: ['PET.5', 'PET.6', 'ICR.88'] }
      : { libelle: 'Aucun chiffre d’affaires : forfait des entreprises de petite taille', resultat: du, unite: 'FC', textes: ['ICR.92'] });
    if (an >= 2025) etapes.push({ libelle: 'Transport rémunéré : depuis 2025, un taux forfaitaire fixé par arrêté remplace ce calcul (arrêté non lu)', resultat: '—', textes: ['LF24011.56'] });
  }
  const lim1 = `${an + 1}-01-31`, lim2 = `${an + 1}-04-30`, decl = n(v, 'impotDeclare'), paye = n(v, 'acomptesVerses') + n(v, 'soldePaye');
  controleDelais({
    bloque, impot: 'IBP', exercice: ex, echeance: micro ? lim2 : lim1, textesEcheance: [micro ? 'PET.11' : 'PET.7'], deposee: ouiNon(v, 'deposee'), dateDepot: s(v, 'dateDepot'), apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'),
    droitsDus: du, droitsDeclares: decl, droitsPayes: micro ? paye : decl, datePaiement: micro ? s(v, 'datePaiement') : '', dateRef: ref, etapes, manquements: m, chefs, libelleDroits: 'IBP', taux: ctx.taux, tolerance: 5, paiementSaisi: micro ? renseigne(v, 'soldePaye') : true,
  });
  if (!micro) {
    // Deux quotités : 60 % à la déclaration (31 janvier), 40 % au 30 avril (art. 7).
    const q1 = r2(decl * ctx.taux('ibp.pe.quotite1')), fin = echeanceReportee(lim2), date = s(v, 'datePaiement');
    etapes.push({ libelle: `Paiement en deux quotités : 60 % au plus tard le ${fr(echeanceReportee(lim1))}, 40 % au plus tard le ${fr(fin)}`, formule: '60 % et 40 % de l’impôt déclaré', valeurs: `${F(q1)} ; ${F(r2(decl - q1))}`, resultat: decl, unite: 'FC', textes: ['PET.7'] });
    if (b(v, 'deposee') && decl > 0 && ref > fin) {
      if (!renseigne(v, 'soldePaye')) etapes.push({ libelle: 'Montant payé non saisi : retard de paiement non vérifiable', resultat: 'à compléter', alerte: true });
      else if (paye + 0.5 < decl) m.push({ id: 'paiement', gravite: 'majeur', libelle: 'Droits déclarés non payés', faits: `Impôt déclaré ${F(decl)} ; payé ${F(paye)} ; reste ${F(r2(decl - paye))} après le ${fr(fin)}.`, droit: 'Paiement en deux quotités, 60 % et 40 % (art. 7 O.-L. n° 13/006). Le retard entraîne une majoration de 2 % par mois, tout mois commencé compté (art. 91).', textes: ['PET.7', 'L004.91'], consequence: 'Majoration de recouvrement à calculer sur chaque quotité.' });
      else if (date > fin) m.push({ id: 'paiement', gravite: 'majeur', libelle: 'Paiement tardif', faits: `Payé le ${fr(date)}, après le ${fr(fin)}.`, droit: 'Art. 7 O.-L. n° 13/006 ; majoration de 2 % par mois (art. 91).', textes: ['PET.7', 'L004.91'], consequence: 'Majoration de recouvrement à calculer sur chaque quotité.' });
    }
  }
  const champs = MODULE_IBP.champs.filter((c) => !['resultatComptable'].includes(c.id));
  const manq = [...manquantes(champs, v), ...(bloque ? [bloque] : [])];
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq, { bloque: !!bloque }), chefs, synthese: [{ libelle: 'IBP dû selon le contrôle', montant: du }, { libelle: 'IBP déclaré', montant: decl }, { libelle: 'Écart', montant: r2(du - decl) }] };
}

/**
 * Acomptes d'IBP attendus (art. 2 Loi n° 006/03), selon la rédaction en vigueur pendant l'exercice.
 * Le texte ne fixe pas de sanction propre : l'insuffisance est signalée, aucun droit n'est réclamé.
 */
function acomptesIBP(v: Valeurs, ctx: Contexte, an: number, dateRef: string, etapes: Etape[], m: Manquement[]) {
  const parts = an >= 2024 ? [0.3, 0.3, 0.2] : [0.2, 0.2, 0.2, 0.2], textes = [an >= 2025 ? 'LF24011.60' : an === 2024 ? 'LF23056.39' : an >= 2022 ? 'L00603.2' : 'LF19005.21'];
  const termes = an >= 2025 ? ['25 juillet', '25 septembre', '25 novembre'].map((x) => `au plus tard le ${x}`) : [...(an < 2024 ? ['juin'] : []), 'août', 'octobre', 'décembre'].map((x) => `avant le 1er ${x}`);
  const derniere = echeanceReportee(an >= 2025 ? `${an}-11-25` : `${an}-11-30`), ref = n(v, 'impotReference');
  if (!(ref > 0)) { etapes.push({ libelle: `Acomptes attendus en ${an} : ${parts.map((p, i) => `${P(p)} ${termes[i]}`).join(' ; ')}. Saisissez l’IBP de l’année précédente pour les calculer`, resultat: '—', textes }); return; }
  parts.forEach((p, i) => etapes.push({ libelle: `${i ? i + 1 + 'e' : '1er'} acompte : ${P(p)} de l’impôt de l’année précédente, ${termes[i]} ${an}`, formule: `${P(p)} × impôt de référence`, valeurs: `${P(p)} × ${F(ref)}`, resultat: r2(ref * p), unite: 'FC', textes }));
  const attendu = r2(ref * 0.8), verse = n(v, 'acomptesVerses');
  if (!renseigne(v, 'acomptesVerses')) etapes.push({ libelle: `Acomptes versés non saisis : ${F(attendu)} attendus en tout`, resultat: 'à compléter', textes, alerte: true });
  else if (verse + 0.5 < attendu && dateRef > derniere) m.push({
    id: 'acomptes', gravite: 'majeur', libelle: 'Acomptes d’IBP insuffisants', faits: `Attendu ${F(attendu)} en ${an} ; versé ${F(verse)}.`,
    droit: `${an >= 2024 ? 'Trois acomptes de 30 %, 30 % et 20 %' : 'Quatre acomptes de 20 %'} de l’impôt de l’année précédente, augmenté des suppléments (art. 2 Loi n° 006/03).`, textes,
    consequence: `Insuffisance de ${F(r2(attendu - verse))}. Les textes lus ne fixent pas de sanction propre au retard d’acompte : à apprécier. Aucun droit n’est réclamé à ce titre.`,
  });
}

function calculer(is: boolean) {
  return (v: Valeurs, ctx: Contexte) => {
    const etapes: Etape[] = [];
    const m: Manquement[] = [];
    const chefs: ChefPropose[] = [];
    const ex = ctx.periode.slice(0, 4);
    const an = Number(ex);
    const imp = is ? 'IS' : 'IBP';
    const taux = ctx.taux(is ? 'is.taux' : 'ibp.taux');
    const tauxMin = ctx.taux(is ? 'is.minimum' : 'ibp.minimum');
    const reg = is ? 'dc' : s(v, 'regimeIBP');
    if (!is && reg && reg !== 'dc') return petiteTaille(v, ctx, reg);
    const RC = n(v, 'resultatComptable');
    const CA = n(v, 'caComptable') || n(v, 'caDeclare');

    etapes.push({ libelle: 'Résultat comptable avant impôt', resultat: RC, unite: 'FC', textes: is ? ['L23053.9'] : [] });
    // Réintégrations légales (IS)
    let reintLegales = 0;
    let dedLegales = 0;
    if (is) {
      const rq = (lib: string, montant: number, formule: string, valeurs: string, textes: string[]) => {
        const x = r2(Math.max(0, montant));
        etapes.push({ libelle: lib, formule, valeurs, resultat: x, unite: 'FC', textes, alerte: x > 0 });
        reintLegales += x;
        return x;
      };
      const avantDons = RC + n(v, 'dons');
      if (n(v, 'dons') > 0) {
        if (avantDons <= 0) rq('Dons : réintégration totale (résultat avant déduction non positif)', n(v, 'dons'), 'dons × 100 %', F(n(v, 'dons')), ['L23053.44']);
        else rq('Dons : excédent sur 0,5 % du CA', n(v, 'dons') - CA * ctx.taux('is.dons'), 'dons − 0,5 % × CA', `${F(n(v, 'dons'))} − ${P(ctx.taux('is.dons'))} × ${F(CA)}`, ['L23053.44']);
      }
      if (n(v, 'cadeaux') > 0) rq('Cadeaux et objets publicitaires : excédent sur 2 ‰ du CA HT', n(v, 'cadeaux') - CA * ctx.taux('is.cadeaux'), 'cadeaux − 2 ‰ × CA HT', `${F(n(v, 'cadeaux'))} − ${P(ctx.taux('is.cadeaux'))} × ${F(CA)}`, ['L23053.49']);
      if (n(v, 'representation') > 0) rq('Frais de représentation : part non déductible (40 %)', n(v, 'representation') * (1 - ctx.taux('is.representation')), 'frais × (1 − 60 %)', `${F(n(v, 'representation'))} × ${P(1 - ctx.taux('is.representation'))}`, ['L23053.49']);
      if (n(v, 'communication') > 0) rq('Frais de communication (hors internet) : part non déductible (50 %)', n(v, 'communication') * (1 - ctx.taux('is.communication')), 'frais × (1 − 50 %)', `${F(n(v, 'communication'))} × ${P(1 - ctx.taux('is.communication'))}`, ['L23053.49']);
      if (n(v, 'redevancesLiees') > 0) rq('Redevances à des entités liées : excédent sur 3,5 % du CA HT', n(v, 'redevancesLiees') - CA * ctx.taux('is.redevances'), 'redevances − 3,5 % × CA HT', `${F(n(v, 'redevancesLiees'))} − ${P(ctx.taux('is.redevances'))} × ${F(CA)}`, ['L23053.43']);
      if (n(v, 'interetsLies') > 0) {
        if (!renseigne(v, 'resultatRetraite')) etapes.push({ libelle: 'Intérêts versés à des entités liées : résultat retraité non saisi, plafond de 15 % non vérifiable', resultat: '—', textes: ['L23053.42'], alerte: true });
        else rq('Intérêts à des entités liées : excédent sur 15 % du résultat retraité', n(v, 'interetsLies') - Math.max(0, n(v, 'resultatRetraite')) * ctx.taux('is.int.liees'), 'intérêts − 15 % × résultat retraité (0 s’il est négatif)', `${F(n(v, 'interetsLies'))} − ${P(ctx.taux('is.int.liees'))} × ${F(Math.max(0, n(v, 'resultatRetraite')))}`, ['L23053.42']);
      }
      // v7 : réintégrations totales (Loi 23/053), chacune motivée
      const v7: { l: string; x: number; t: string[]; motif: string }[] = [];
      for (const r of REINT_TOTALES) {
        const x = n(v, r.id);
        if (x > 0) { rq('Réintégration : ' + r.libelle, x, 'montant × 100 %', F(x), r.textes); v7.push({ l: r.libelle, x, t: r.textes, motif: r.motif }); }
      }
      // R&D (art. 49, 6°) : 25 % l'an
      if (n(v, 'rdDeduite') > 0) {
        const adm = n(v, 'rdBase') * ctx.taux('is.rd.annuite');
        const x = rq('R&D : déduction au-delà de l’annuité de 25 %', n(v, 'rdDeduite') - adm, 'R&D déduite − 25 % × dépenses des 4 exercices précédents', `${F(n(v, 'rdDeduite'))} − ${P(ctx.taux('is.rd.annuite'))} × ${F(n(v, 'rdBase'))}`, ['L23053.49']);
        if (x > 0) v7.push({ l: 'R&D déduite au-delà de 25 % l’an', x, t: ['L23053.49'], motif: 'amortie sur les quatre exercices suivant l’engagement, à raison de 25 % l’an (art. 49, 6°)' });
      }
      // Comptes courants d'associés (art. 40)
      const ia = n(v, 'interetsAssocies');
      if (ia > 0) {
        let x = 0; let detail = '';
        if (!b(v, 'conventionAssocies') || !b(v, 'capitalLibere')) { x = ia; detail = 'convention écrite enregistrée ou libération totale du capital manquante'; }
        else {
          const tx = n(v, 'tauxBCC');
          const adm0 = tx > 0 ? n(v, 'avancesAssocies') * (tx + ctx.taux('is.int.associes')) : ia;
          let adm = Math.min(ia, adm0);
          const dir = n(v, 'avancesDirigeants'), cap = n(v, 'capitalLibereMontant');
          if (dir > 0 && cap > 0 && dir > cap && n(v, 'avancesAssocies') > 0) {
            // Art. 40, al. 2 (lecture littérale) : sommes des dirigeants > capital libéré → leurs intérêts ne sont pas déductibles
            adm -= adm * Math.min(1, dir / n(v, 'avancesAssocies'));
            detail = `sommes des associés dirigeants (${F(dir)}) supérieures au capital libéré (${F(cap)}) : intérêts afférents non déductibles ; `;
          }
          x = ia - adm;
          detail += tx > 0 ? `taux plafond : BCC ${P(tx)} + 2 points` : 'taux BCC non saisi : plafond non vérifiable';
        }
        const r = rq('Intérêts des comptes d’associés non déductibles', x, 'intérêts − intérêts admis', `${F(ia)} − ${F(ia - x)}`, ['L23053.40']);
        if (r > 0) v7.push({ l: 'Intérêts des comptes d’associés', x: r, t: ['L23053.40'], motif: detail });
      }
      // Subventions d'équipement (art. 18) : quote-part à rapporter à l'exercice
      if (n(v, 'subv.montant') > 0) {
        const S = n(v, 'subv.montant');
        const amort = s(v, 'subv.nature') !== 'nonAmort';
        const duree = n(v, 'subv.duree') > 0 ? n(v, 'subv.duree') : ctx.taux('is.subvention.duree');
        const q = r2(amort ? (n(v, 'subv.prixRevient') > 0 ? S * Math.min(1, n(v, 'subv.dotation') / n(v, 'subv.prixRevient')) : 0) : S / duree);
        etapes.push({ libelle: `Subvention d’équipement : quote-part à rapporter (${amort ? 'au rythme des amortissements' : n(v, 'subv.duree') > 0 ? `par fractions égales sur ${duree} ans d’inaliénabilité` : 'un dixième par an, faute de clause'})`, formule: amort ? 'subvention × amortissement de l’exercice / prix de revient' : `subvention ÷ ${duree}`, valeurs: amort ? `${F(S)} × ${F(n(v, 'subv.dotation'))} / ${F(n(v, 'subv.prixRevient'))}` : `${F(S)} ÷ ${duree}`, resultat: q, unite: 'FC', textes: ['L23053.18'] });
        const ecartS = r2(q - n(v, 'subv.rapportee'));
        if (n(v, 'r.subventionNonRapportee') > 0) etapes.push({ libelle: 'Subvention : montant saisi aussi en réintégration directe – calcul affiché pour contrôle, non ajouté une seconde fois', resultat: '—', textes: ['L23053.18'], alerte: true });
        else if (ecartS > 0.5) {
          const x = rq('Réintégration : quote-part de subvention d’équipement non rapportée (art. 18)', ecartS, 'quote-part due − quote-part rapportée', `${F(q)} − ${F(n(v, 'subv.rapportee'))}`, ['L23053.18']);
          v7.push({ l: 'Quote-part de subvention d’équipement non rapportée', x, t: ['L23053.18'], motif: amort ? 'rapportée à concurrence des amortissements pratiqués (art. 18, al. 1)' : 'rapportée par fractions égales sur la durée d’inaliénabilité ou, à défaut de clause, un dixième par an (art. 18, al. 2)' });
        } else if (ecartS < -0.5) { etapes.push({ libelle: 'Subvention : quote-part rapportée supérieure à la quote-part due (déduction)', resultat: -r2(-ecartS), unite: 'FC', textes: ['L23053.18'] }); dedLegales += r2(-ecartS); }
      }
      // Écarts de conversion (art. 17)
      const gA = n(v, 'ecart.avoirsGainNonPris'), pC = n(v, 'ecart.creancesPerteDeduite'), gC = n(v, 'ecart.creancesGainCompris');
      if (gA + pC + gC > 0) {
        if (n(v, 'r.ecartsConversion') > 0) etapes.push({ libelle: 'Écarts de conversion : montant saisi aussi en réintégration directe – calcul détaillé non ajouté une seconde fois', resultat: '—', textes: ['L23053.17'], alerte: true });
        else {
          if (gA > 0) { const x = rq('Réintégration : gain de conversion latent sur avoirs en devises (pris en compte, art. 17 al. 2)', gA, 'gain latent × 100 %', F(gA), ['L23053.17']); v7.push({ l: 'Gain de conversion sur avoirs en devises', x, t: ['L23053.17'], motif: 'les écarts sur avoirs en devises entrent dans le résultat de l’exercice (art. 17, al. 2)' }); }
          if (pC > 0) { const x = rq('Réintégration : perte de conversion latente sur créances ou dettes (non déductible avant dénouement, art. 17 al. 3)', pC, 'perte latente × 100 %', F(pC), ['L23053.17']); v7.push({ l: 'Perte latente sur créances ou dettes en devises', x, t: ['L23053.17'], motif: 'prise en compte à l’exercice du dénouement (art. 17, al. 3)' }); }
          if (gC > 0) { etapes.push({ libelle: 'Déduction : gain de conversion latent sur créances ou dettes (imposé au dénouement, art. 17 al. 3)', resultat: -gC, unite: 'FC', textes: ['L23053.17'] }); dedLegales += gC; }
        }
      }
      if (v7.length) m.push({ id: 'is.v7.reint', gravite: 'majeur', libelle: 'Charges non déductibles ou produits omis (Loi n° 23/053)',
        faits: v7.map((x) => `${x.l} : ${F(x.x)}`).join(' ; ') + '.',
        droit: v7.map((x) => `${x.l} – ${x.motif}`).join(' ; ') + '.', textes: [...new Set(v7.flatMap((x) => x.t))],
        consequence: `Réintégration de ${F(v7.reduce((t, x) => t + x.x, 0))} dans la base (voir les étapes).` });
      const tMax = Math.max(...BAREME_ANNUEL.map((x) => x.taux));
      if (n(v, 'r.commissionsAnonymes') > 0) m.push({ id: 'is.v7.occultes', gravite: 'majeur', libelle: 'Rémunérations occultes : IRPP à charge de la société',
        faits: `Sommes versées sans révéler l’identité des bénéficiaires : ${F(n(v, 'r.commissionsAnonymes'))}.`,
        droit: `Art. 117 : la société est assujettie à l’IRPP sur ces sommes au taux le plus élevé du barème (${P(tMax)}), sans préjudice de l’imposition des bénéficiaires identifiés.`,
        textes: ['L23053.117', 'L23053.118'], consequence: `IRPP indicatif : ${F(r2(n(v, 'r.commissionsAnonymes') * tMax))} (à établir dans le module IRPP).` });
      if (n(v, 'r.remExcessives') > 0) m.push({ id: 'is.v7.distribution', gravite: 'mineur', libelle: 'Rémunérations d’associés requalifiées en distribution',
        faits: `Montant requalifié : ${F(n(v, 'r.remExcessives'))}.`, droit: 'Art. 22 : bénéfices distribués et traités comme tels ; retenue de 20 % sur les revenus des capitaux mobiliers (art. 120).',
        textes: ['L23053.22', 'L23053.120'], consequence: `Retenue RCM indicative : ${F(r2(n(v, 'r.remExcessives') * ctx.taux('irpp.rcm')))} (module IRPP – RCM).` });
    }
    const autres = lignes(v, 'reintegrations').reduce((t, l) => t + ln(l, 'montant'), 0);
    const ded = lignes(v, 'deductions').reduce((t, l) => t + ln(l, 'montant'), 0);
    for (const l of lignes(v, 'reintegrations')) etapes.push({ libelle: `Réintégration : ${l.libelle || '—'}${l.article ? ` (${l.article})` : ''}`, resultat: ln(l, 'montant'), unite: 'FC', textes: is ? ['L23053.20'] : [] });
    if (is && n(v, 'dejaImposes') > 0) etapes.push({ libelle: 'Déduction : revenus déjà imposés (art. 55)', resultat: -n(v, 'dejaImposes'), unite: 'FC', textes: ['L23053.55'] });
    for (const l of lignes(v, 'deductions')) etapes.push({ libelle: `Déduction : ${l.libelle || '—'}${l.article ? ` (${l.article})` : ''}`, resultat: -ln(l, 'montant'), unite: 'FC' });
    const avantPertes = r2(RC + reintLegales + autres - ded - dedLegales - (is ? n(v, 'dejaImposes') : 0));
    etapes.push({ libelle: 'Résultat fiscal avant imputation des pertes', formule: 'résultat comptable + réintégrations − déductions', valeurs: `${F(RC)} + ${F(reintLegales + autres)} − ${F(ded + dedLegales + (is ? n(v, 'dejaImposes') : 0))}`, resultat: avantPertes, unite: 'FC' });

    // Pertes
    let imputation = 0;
    const pertes = lignes(v, 'pertes');
    if (avantPertes > 0 && pertes.length) {
      if (is) {
        const duree = ctx.taux('is.pertes.duree');
        let reste = avantPertes;
        const chg = b(v, 'changementExploitation');
        for (const p of [...pertes].sort((a, c) => ln(a, 'exercice') - ln(c, 'exercice'))) {
          const e = ln(p, 'exercice');
          const delai = e < an && an - e <= duree;
          const nd = p.nonDeclaree === true, et = p.etranger === true;
          const ok = delai && !nd && !et && !chg;
          const x = ok ? Math.min(reste, ln(p, 'montant')) : 0;
          const motif = !delai ? `non imputable (au-delà du ${duree}e exercice suivant)` : nd ? 'non imputable (exercice non déclaré après mise en demeure, art. 51)' : et ? 'non imputable (perte d’une entreprise exploitée hors RDC, art. 51)' : chg ? 'non imputable (changement d’exploitant ou d’activité, art. 52)' : 'imputable';
          etapes.push({ libelle: `Perte ${e || '?'} : ${motif}`, resultat: -r2(x), unite: 'FC', textes: chg && delai ? ['L23053.51', 'L23053.52'] : ['L23053.51'], alerte: !ok });
          reste -= x; imputation += x;
        }
      } else {
        const refusees = pertes.filter((p) => p.nonDeclaree === true);
        for (const p of refusees) etapes.push({ libelle: `Perte ${ln(p, 'exercice') || '?'} : non déductible (déclaration absente ou tardive, art. 42, par. 3)`, resultat: 0, unite: 'FC', textes: ['ICR.42'], alerte: true });
        const total = pertes.filter((p) => p.nonDeclaree !== true).reduce((t, p) => t + ln(p, 'montant') + ln(p, 'minimum'), 0);
        const plafond = ctx.taux('ibp.pertes');
        imputation = Math.min(total, avantPertes * plafond);
        etapes.push({ libelle: 'Imputation des pertes (plafond en % du bénéfice fiscal)', formule: 'min(pertes + impôt minimum payé en perte, bénéfice × 60 %)', valeurs: `min(${F(total)}, ${F(avantPertes)} × ${P(plafond)})`, resultat: -r2(imputation), unite: 'FC', textes: ['ICR.42'], sources: [{ doc: 'SP2', loc: 'chap. 11' }] });
      }
    }
    const bni = is ? r2(Math.max(0, avantPertes - imputation)) : arrondi88(avantPertes - imputation);
    etapes.push({ libelle: 'Bénéfice net imposable' + (is ? '' : ', arrondi à la dizaine'), formule: 'max(0, résultat fiscal − pertes imputées)', resultat: bni, unite: 'FC', textes: is ? [] : ['ICR.88'] });
    const impTaux = bni * taux;
    etapes.push({ libelle: `${imp} au taux de ${P(taux)}`, formule: 'bénéfice net imposable × taux', valeurs: `${F(bni)} × ${P(taux)}`, resultat: r2(impTaux), unite: 'FC', textes: is ? ['L23053.56'] : ['ICR.83'], sources: is ? [] : [{ doc: 'FORM_IBP' }] });
    const caMin = n(v, 'caDeclare') || CA;
    const nbMois = !is && n(v, 'moisActivite') > 0 && n(v, 'moisActivite') < 12 ? Math.ceil(n(v, 'moisActivite')) : 12;
    const minimum = (caMin * tauxMin * nbMois) / 12;
    etapes.push({ libelle: 'Impôt minimum', formule: `${P(tauxMin)} × chiffre d’affaires déclaré${nbMois < 12 ? ' × mois d’activité ÷ 12' : ''}`, valeurs: `${P(tauxMin)} × ${F(caMin)}${nbMois < 12 ? ` × ${nbMois} ÷ 12` : ''}`, resultat: r2(minimum), unite: 'FC', textes: is ? ['L23053.57'] : ['ICR.92'], sources: is ? [] : [{ doc: 'FORM_IBP' }] });
    let du = Math.max(impTaux, minimum);
    if (is) {
      const arr = arrondi150(du);
      etapes.push({ libelle: `${imp} dû (le plus élevé), arrondi (art. 150)`, formule: 'max(impôt au taux, minimum) arrondi à la centaine', valeurs: `max(${F(impTaux)}, ${F(minimum)})`, resultat: arr, unite: 'FC', textes: ['L23053.150'] });
      du = arr;
    } else {
      du = r2(du);
      etapes.push({ libelle: `${imp} dû (le plus élevé)`, resultat: du, unite: 'FC' });
    }

    // Année sans chiffre d'affaires (art. 92, par. 2) : forfait selon la taille, seulement si l'agent l'a choisie.
    const sansCA = !is && caMin === 0 && (renseigne(v, 'caDeclare') || renseigne(v, 'caComptable')), taille = s(v, 'tailleIBP');
    const forfaitSansCA = sansCA && (taille === 'ge' || taille === 'me');
    let motifForfait = '';
    if (forfaitSansCA) {
      // Douzièmes : écrits après le forfait dans le Code 2023 ; la LF n° 23/056 (art. 37) les place au par. 1, pour le seul minimum de 1 %.
      const entier = ctx.taux('ibp.sansca.' + taille), mois = an < 2024 ? nbMois : 12, f = r2((entier * mois) / 12);
      etapes.push({ libelle: `Aucun chiffre d’affaires : impôt forfaitaire d’une ${taille === 'ge' ? 'grande' : 'moyenne'} entreprise en activité`, ...(mois < 12 ? { formule: 'forfait × mois d’activité ÷ 12', valeurs: `${F(entier)} × ${mois} ÷ 12` } : {}), resultat: f, unite: 'FC', textes: an >= 2024 ? ['LF23056.37'] : ['ICR.92'] });
      if (mois < 12) etapes.push({ libelle: 'Le douzième par mois est écrit pour « l’impôt minimum », dans le même paragraphe que ce forfait. Il est appliqué ici en faveur du contribuable', resultat: 'à vérifier', textes: ['ICR.92'], alerte: true });
      if (f > du) { du = f; motifForfait = 'Une entreprise en activité sans chiffre d’affaires dans l’année doit un impôt forfaitaire selon sa taille (art. 92, par. 2 O.-L. n° 69/009).'; }
      etapes.push({ libelle: 'IBP dû (le plus élevé : impôt au taux ou forfait)', resultat: du, unite: 'FC' });
    }

    if (sansCA && !forfaitSansCA && du === 0)
      etapes.push({ libelle: 'Aucun chiffre d’affaires dans l’année : impôt forfaitaire dû par une entreprise en activité, selon sa taille (non ajouté au calcul)', formule: 'grande ; moyenne ; petite taille', valeurs: ['ge', 'me', 'pe'].map((x) => F(ctx.taux('ibp.sansca.' + x))).join(' ; '), resultat: 'à vérifier', textes: ['LF23056.37'], alerte: true });

    const seuilPE = is ? 0 : ctx.taux('ibp.seuil.pe');
    const bloque = !is && !reg && du > n(v, 'impotDeclare') + 0.5 ? 'Régime de l’entreprise à choisir (droit commun, petite entreprise ou micro-entreprise)' : '';
    if (!is && reg === 'dc' && CA > 0 && CA < seuilPE) etapes.push({ libelle: `Chiffre d’affaires inférieur à ${F(seuilPE)} : le droit commun suppose une option écrite avant le 1er février de l’année ou un passage antérieur à ce régime. Vérifiez la preuve au dossier`, resultat: 'à vérifier', textes: ['PET.2', 'PET.8', 'PET.9'], alerte: true });

    const dateRef = ctx.dateControle || aujourdhui();
    // Acomptes (IS)
    let acomptes = 0;
    if (is) {
      const ref = n(v, 'impotReference');
      // Art. 57 bis modifié par l'art. 31 LF n° 25/060 : au plus tard le 25/07, 25/09 et 25/11 ;
      // jour non ouvrable (samedi, dimanche) : report au premier jour ouvrable suivant (art. 110 bis).
      // Les jours fériés sont signalés, sans déplacer la date.
      const legales = [`${an}-07-25`, `${an}-09-25`, `${an}-11-25`];
      const limites = legales.map(jourOuvrableSuivant);
      const noms = ['25 juillet', '25 septembre', '25 novembre'];
      const t3 = [ctx.taux('is.acompte1'), ctx.taux('is.acompte2'), ctx.taux('is.acompte3')];
      for (let i = 0; i < 3; i++) {
        const ferie = alerteFerie(limites[i]);
        if (ferie) etapes.push({ libelle: `${['1er', '2e', '3e'][i]} acompte. ${ferie}`, resultat: 'à vérifier', textes: ['L004.110bis'], alerte: true });
        const verse = n(v, 'acompte' + (i + 1));
        const date = s(v, 'dateAcompte' + (i + 1));
        acomptes += verse;
        const attendu = r2(ref * t3[i]);
        const report = limites[i] !== legales[i] ? ` (jour non ouvrable : reporté au ${fr(limites[i])}, art. 110 bis)` : '';
        etapes.push({ libelle: `${['1er', '2e', '3e'][i]} acompte : ${P(t3[i])} de l’impôt de référence, au plus tard le ${noms[i]} ${an}${report}`, formule: `${P(t3[i])} × impôt de référence`, valeurs: `${P(t3[i])} × ${F(ref)}`, resultat: attendu, unite: 'FC', textes: ['LF25060.31', ...(report ? ['L004.110bis'] : [])] });
        if (ref > 0 && verse + 0.5 < attendu && dateRef <= limites[i]) etapes.push({ libelle: `${['1er', '2e', '3e'][i]} acompte : reste à verser avant le ${fr(limites[i])}`, resultat: r2(attendu - verse), unite: 'FC', textes: ['LF25060.31'] });
        else if (ref > 0 && verse + 0.5 < attendu) m.push({ id: 'acompte' + (i + 1), gravite: 'majeur', libelle: `${['1er', '2e', '3e'][i]} acompte insuffisant ou non versé`, faits: `Attendu ${F(attendu)} au ${fr(limites[i])} ; versé ${F(verse)}${renseigne(v, 'acompte' + (i + 1)) ? '' : ' (montant non saisi)'}.`, droit: 'Les acomptes provisionnels représentent 30 %, 30 % et 20 % de l’impôt de l’exercice précédent augmenté des suppléments (art. 57 bis Loi 004/2003, modifié par l’art. 31 LF n° 25/060).', textes: ['LF25060.31'], consequence: `Insuffisance de ${F(attendu - verse)}. La sanction applicable au retard d’acompte n’est pas fixée par les textes lus (l’art. 91 vise les impôts déclarés ou mis en recouvrement) : à apprécier.` });
        if (verse > 0 && date && date > limites[i]) m.push({ id: 'acompte-date' + (i + 1), gravite: 'mineur', libelle: `${['1er', '2e', '3e'][i]} acompte versé tardivement`, faits: `Versé le ${fr(date)} ; date limite : ${fr(limites[i])}.`, droit: 'Acompte à verser au plus tard le ' + noms[i] + ' (art. 57 bis Loi 004/2003, modifié par l’art. 31 LF n° 25/060).', textes: ['LF25060.31', ...(report ? ['L004.110bis'] : [])], consequence: 'Retard à mentionner au rapport.' });
      }
    } else {
      acomptes = n(v, 'acomptesVerses');
      acomptesIBP(v, ctx, an, dateRef, etapes, m);
    }
    const solde = r2(du - acomptes);
    etapes.push({ libelle: 'Solde à payer au dépôt de la déclaration', formule: 'impôt dû − acomptes versés', valeurs: `${F(du)} − ${F(acomptes)}`, resultat: solde, unite: 'FC', textes: is ? ['LF25060.31'] : [] });

    const echeance = `${an + 1}-04-30`;
    controleDelais({
      bloque, impot: imp, exercice: ex, echeance, textesEcheance: is ? ['L23052.12'] : ['L004.12'], deposee: ouiNon(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
      apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: du, droitsDeclares: n(v, 'impotDeclare'),
      droitsPayes: acomptes + n(v, 'soldePaye'), datePaiement: s(v, 'datePaiement'), dateRef, etapes, manquements: m, chefs, libelleDroits: imp,
      payesAvant: acomptes, paiementSaisi: renseigne(v, 'soldePaye'), taux: ctx.taux,
      ...(motifForfait ? { motif: { droit: motifForfait, textes: ['ICR.92', ...(an >= 2024 ? ['LF23056.37'] : [])] } } : {}),
    });
    if (n(v, 'caDeclare') && n(v, 'caComptable') && n(v, 'caComptable') > n(v, 'caDeclare') + 0.5) {
      m.push({ id: 'ca', gravite: 'majeur', libelle: 'Chiffre d’affaires minoré dans la déclaration', faits: `CA comptable ${F(n(v, 'caComptable'))} ; CA déclaré ${F(n(v, 'caDeclare'))}.`, droit: is ? 'Le bénéfice imposable comprend le résultat de l’ensemble des activités (art. 9) ; le minimum se calcule sur le CA (art. 57).' : 'Le minimum se calcule sur le CA (compte 70).', textes: is ? ['L23053.9', 'L23053.57'] : [], consequence: 'Écart à justifier ; il alimente la base reconstituée.' });
    }
    if (b(v, 'deposee') && !bloque && n(v, 'beneficeDeclare') + (is ? 0.5 : 5) < bni) {
      m.push({ id: 'base', gravite: 'majeur', libelle: 'Bénéfice imposable minoré', faits: `Bénéfice déclaré ${F(n(v, 'beneficeDeclare'))} ; bénéfice net imposable reconstitué ${F(bni)}.`, droit: 'Réintégrations et limites de déduction exposées dans les étapes.', textes: is ? ['L23053.20', 'L23053.56'] : [], consequence: `Base éludée : ${F(bni - n(v, 'beneficeDeclare'))}.` });
    }
    if (is && b(v, 'nonResident')) {
      const mo = n(v, 'es.moisActivite'), mc = n(v, 'es.moisChantier');
      const motifs: string[] = [];
      if (b(v, 'es.installation')) motifs.push('installation matérielle en RDC (art. 8, 1°)');
      if (mo >= ctx.taux('is.es.mois')) motifs.push(`activité ou services pendant ${mo} mois (≥ 3 mois, art. 8, 2° et 3°)`);
      if (mc > ctx.taux('is.chantier.mois')) motifs.push(`chantier ou supervision de ${mc} mois (> 6 mois, art. 8, 4°)`);
      if (b(v, 'es.agent')) motifs.push('agent dépendant (art. 8, al. 2)');
      if (b(v, 'es.assurance')) motifs.push('société d’assurance percevant des primes ou assurant des risques en RDC par un agent dépendant, hors réassurance (art. 8, al. 3)');
      etapes.push({ libelle: `Établissement stable : ${motifs.length ? 'caractérisé' : 'non caractérisé par les éléments saisis'}`, resultat: motifs.length ? 'oui' : 'non', textes: ['L23053.7', 'L23053.8'], alerte: motifs.length > 0 });
      if (motifs.length && !b(v, 'deposee')) m.push({ id: 'is.es', gravite: 'majeur', libelle: 'Société non-résidente disposant d’un établissement stable non déclaré à l’IS',
        faits: motifs.join(' ; ') + '.', droit: 'Art. 7 et 8 : les bénéfices de l’établissement stable sont passibles de l’IS en RDC.', textes: ['L23053.7', 'L23053.8'], consequence: 'Assujettissement à l’IS et taxation des bénéfices de l’établissement stable.' });
    }
    if (is && b(v, 'optionIS') && !b(v, 'optionNotifiee3mois')) m.push({ id: 'is.option', gravite: 'mineur', libelle: 'Option pour l’IS non notifiée dans les trois mois',
      faits: 'Procès-verbal d’option non notifié au service compétent dans les trois mois du début de l’exercice.', droit: 'Art. 4 : l’option n’est valable que si le PV d’assemblée est notifié dans les trois mois du début de l’exercice fiscal.', textes: ['L23053.4'], consequence: 'Option inopposable pour l’exercice : régime de l’IRPP des associés à examiner.' });
    controlePieces(is ? PIECES_IS : PIECES_IBP, v, ctx, m, etapes);
    const manq = manquantes(MODS[is ? 'IS' : 'IBP'].champs, v);
    return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq, { bloque: !!bloque }), chefs, synthese: [
      { libelle: `${imp} dû selon le contrôle`, montant: du }, { libelle: `${imp} déclaré`, montant: n(v, 'impotDeclare') }, { libelle: 'Écart', montant: r2(du - n(v, 'impotDeclare')) },
    ] };
  };
}

export const MODULE_IS: Module = {
  id: 'IS', impot: 'IS', libelle: 'Impôt sur les sociétés (IS)', regime: 'L23053', periodicite: 'annuel',
  resume: 'Bénéfice net imposable (art. 9 à 55) × 30 % (art. 56), minimum 1 % du CA déclaré (art. 57), acomptes 30/30/20 % et solde (art. 57 bis), déclaration au 30 avril (art. 12).',
  textes: ['L23053.9', 'L23053.20', 'L23053.51', 'L23053.56', 'L23053.57', 'LF25060.18', 'L23052.13', 'LF25060.19', 'LF25060.31'],
  champs: champsBenefice(true), pieces: PIECES_IS, calculer: calculer(true),
};
export const MODULE_IBP: Module = depuisAnnee({
  id: 'IBP', impot: 'IBP', libelle: 'Impôt sur les bénéfices et profits (IBP, exercices avant 2026)', regime: 'OL69', periodicite: 'annuel',
  resume: 'Droit commun : bénéfice imposable × 30 %, minimum 1 % du CA déclaré, pertes et minimum payé en perte imputés dans la limite de 60 % du bénéfice ; déclaration au 30 avril (art. 12 Loi 004/2003, avant 2026). Petite entreprise : 1 % ou 2 % du CA, déclaration au 31 janvier. Micro-entreprise : forfait de 30 000 FC au 30 avril.',
  textes: ['ICR.83', 'ICR.92', 'ICR.42', 'ICR.88', 'PET.2', 'PET.6', 'PET.7', 'PET.8', 'PET.9', 'PET.11', 'PET.12', 'L004.12', 'L004.13', 'L004.14'],
  champs: champsBenefice(false), pieces: PIECES_IBP, calculer: calculer(false),
}, '2020', 'les textes lus (Code des impôts 2023) ne permettent pas de confirmer les règles d’avant 2020.');
const MODS = { IS: MODULE_IS, IBP: MODULE_IBP };
