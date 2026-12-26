import { BAREME_2027, ETAT_2027, est2027 } from './projet2027';
import type { Source } from './sources';

export type Statut = 'confirmé' | 'à confirmer' | 'écart signalé';

export interface Taux {
  id: string;
  libelle: string;
  valeur: number; // en fraction (0.3 = 30 %) sauf indication
  unite?: '%' | 'mois' | 'jours' | 'FC' | 'USD' | 'ans' | 'coef' | 'exercices' | 'personnes';
  impot: 'IBP' | 'IS' | 'IPR' | 'IRPP' | 'IERE' | 'IM' | 'IBPPE' | 'TVA' | 'PENALITES' | 'PROCEDURE' | 'SOCIAL' | 'AMORT' | 'MINIER' | 'PNR' | 'EXPAT' | 'RCMNR';
  /** Période de validité (AAAA-MM-JJ). Absent = sans limite connue. */
  du?: string; au?: string;
  statut: Statut;
  sources: Source[];
  note?: string;
}

// Toutes les valeurs ci-dessous proviennent exclusivement des documents fournis.
// L'utilisateur peut les modifier dans Paramètres (la valeur d'origine reste affichée).
export const TAUX: Taux[] = [
  // ---- IBP (régime OL 69/009) ----
  { id: 'ibp.taux', au: '2025-12-31', libelle: 'IBP – taux sur bénéfice imposable', valeur: 0.3, unite: '%', impot: 'IBP', statut: 'confirmé',
    sources: [{ doc: 'FORM_IBP', loc: 'cadre calcul de l’impôt (droit commun et régime minier)' }] },
  { id: 'ibp.minimum', au: '2025-12-31', libelle: 'IBP – impôt minimum (1/100 du chiffre d’affaires, compte 70)', valeur: 0.01, unite: '%', impot: 'IBP', statut: 'confirmé',
    sources: [{ doc: 'FORM_IBP', loc: 'cadre impôt minimum' }] },
  // ---- IS (Loi 23/053) ----
  { id: 'is.taux', libelle: 'IS – taux sur bénéfice net imposable', valeur: 0.3, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 26', art: 'art. 56' }, { doc: 'ISIRPP', loc: 'p. 3' }] },
  { id: 'is.minimum', libelle: 'IS – minimum (1 % du CA déclaré)', valeur: 0.01, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 26', art: 'art. 57' }, { doc: 'ISIRPP', loc: 'p. 3' }] },
  { id: 'is.acompte1', libelle: 'IS/IRPP réel – 1er acompte provisionnel (% de l’impôt de l’exercice précédent)', valeur: 0.3, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 18', art: 'art. 31 (art. 57 bis Loi 004/2003)' }, { doc: 'ISIRPP', loc: 'p. 3, 6' }, { doc: 'LOI23052', loc: 'p. 7', art: 'art. 57 bis Loi 004/2003' }, { doc: 'DEPLIANT_IS' }], note: 'Au plus tard le 25 juillet (art. 57 bis modifié par l’art. 31 LF n° 25/060, en vigueur le 01/01/2026). Jour non ouvrable : report au premier jour ouvrable suivant (art. 110 bis).' },
  { id: 'is.acompte2', libelle: 'IS/IRPP réel – 2e acompte provisionnel', valeur: 0.3, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 18', art: 'art. 31 (art. 57 bis Loi 004/2003)' }, { doc: 'ISIRPP', loc: 'p. 3, 6' }, { doc: 'LOI23052', loc: 'p. 7', art: 'art. 57 bis Loi 004/2003' }, { doc: 'DEPLIANT_IS' }], note: 'Au plus tard le 25 septembre (art. 57 bis modifié par l’art. 31 LF n° 25/060).' },
  { id: 'is.acompte3', libelle: 'IS/IRPP réel – 3e acompte provisionnel', valeur: 0.2, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 18', art: 'art. 31 (art. 57 bis Loi 004/2003)' }, { doc: 'ISIRPP', loc: 'p. 3, 6' }, { doc: 'LOI23052', loc: 'p. 7', art: 'art. 57 bis Loi 004/2003' }, { doc: 'DEPLIANT_IS' }], note: 'Au plus tard le 25 novembre (art. 57 bis modifié par l’art. 31 LF n° 25/060).' },
  { id: 'irpp.rcm', libelle: 'IRPP – retenue à la source sur revenus de capitaux mobiliers', valeur: 0.2, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 40', art: 'art. 120' }, { doc: 'ISIRPP', loc: 'p. 6' }], note: 'RCM imposables : liste de l’art. 72 modifié par l’art. 19 LFR n° 26/032 (Eurobond du Gouvernement exclus). RCM versés à des non-résidents : prélèvement distinct (rcmnr.taux).' },
  { id: 'irpp.pv', libelle: 'IRPP – retenue à la source sur plus-values', valeur: 0.2, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 40', art: 'art. 120' }, { doc: 'ISIRPP', loc: 'p. 6' }] },
  { id: 'irpp.pe.vente', libelle: 'IRPP – PE régime forfaitaire, activités de vente (% CA)', valeur: 0.01, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 41', art: 'art. 127' }, { doc: 'ISIRPP', loc: 'p. 6' }], note: '2 quotités : 60 % au 31 janvier, 40 % au 30 avril (art. 57 quater Loi 004/2003).' },
  { id: 'irpp.pe.service', libelle: 'IRPP – PE régime forfaitaire, prestations de services (% CA)', valeur: 0.02, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 41', art: 'art. 127' }, { doc: 'ISIRPP', loc: 'p. 6' }], note: '2 quotités : 60 % au 31 janvier, 40 % au 30 avril (art. 57 quater Loi 004/2003).' },
  { id: 'irpp.micro', libelle: 'IRPP – micro-entreprise : forfait (équivalent en FC)', valeur: 30, unite: 'USD', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'ISIRPP', loc: 'p. 6' }, { doc: 'LOI23053', loc: 'p. 41', art: 'art. 128 (montant fixé par arrêté)' }], note: 'Payable au 30 avril. L’arrêté qui fixe le montant n’a pas été lu ; le chiffre vient du document DGI.' },
  // ---- IPR / IRPP barème ----
  { id: 'ipr.plafond', libelle: 'IPR/IRPP – plafond de l’impôt (% de la base imposable)', valeur: 0.3, unite: '%', impot: 'IPR', statut: 'confirmé',
    sources: [{ doc: 'SERIE_C', loc: 'onglet BAREME IPR' }, { doc: 'LOI23053', loc: 'p. 39', art: 'art. 118' }] },
  { id: 'ipr.occasionnel', libelle: 'IPR – personnel occasionnel (taux proportionnel)', valeur: 0.15, unite: '%', impot: 'IPR', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }, { doc: 'SP1' }] },
  { id: 'ipr.fincontrat', libelle: 'IPR – indemnités de fin de contrat / de carrière', valeur: 0.1, unite: '%', impot: 'IPR', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }, { doc: 'SP1' }] },
  { id: 'ipr.qpo', libelle: 'Cotisation ouvrière CNSS (quote-part ouvrière) déductible de la base IPR', valeur: 0.035, unite: '%', impot: 'IPR', statut: 'écart signalé', sources: [{ doc: 'SP1', loc: 'chap. 3 – charges de personnel' }, { doc: 'SERIE_A' }], note: 'La résolution série C (ENF 2023) utilise 5 %. Voir écarts.' },
  { id: 'ipr.jours.transport', libelle: 'Transport exonéré – nombre de jours retenus par mois', valeur: 26, impot: 'IPR', statut: 'à confirmer', sources: [{ doc: 'SERIE_A', loc: 'cas expatrié : 1 000 × 26 × 6' }], note: 'Valeur du corrigé. Non confirmé par un texte officiel lu : à vérifier. La loi ne fixe que le maximum de six courses par jour (art. 48, 3°).' },
  { id: 'ipr.logement', libelle: 'Avantage logement exonéré – plafond (% du brut)', valeur: 0.3, unite: '%', impot: 'IPR', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 99', art: 'art. 48, 3° O.-L. 69/009' }, { doc: 'SP1', loc: 'chap. 3 (exemple 35 000 − 80 000 × 30 % = 11 000)' }] },
  { id: 'ipr.transport.courses', libelle: 'Frais de transport exonérés – nombre de courses/jour (taxi cadres, bus autres)', valeur: 6, impot: 'IPR', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 99', art: 'art. 48, 3° O.-L. 69/009' }, { doc: 'SP1', loc: 'chap. 3' }] },
  // ---- IERE ----
  { id: 'iere.taux', au: '2025-12-31', libelle: 'IERE – impôt exceptionnel sur rémunérations des expatriés (sur le brut)', valeur: 0.25, unite: '%', impot: 'IERE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 179', art: 'art. 6 O.-L. 69/007' }, { doc: 'SP1', loc: 'chap. 3' }] },
  { id: 'iere.minier', libelle: 'IERE – régime du code minier (valeur du cours)', valeur: 0.1, unite: '%', impot: 'IERE', statut: 'écart signalé', sources: [{ doc: 'SP1', loc: 'chap. 3' }], note: 'Art. 244 bis du Code minier : moitié du taux de droit commun pendant les dix premières années du projet (12,5 %), puis droit commun (25 %). C’est ce qu’appliquent le calculateur et le contrôle minier.' },
  // ---- Charges sociales imprimées sur la DMU ----
  { id: 'onem', libelle: 'ONEM', valeur: 0.002, unite: '%', impot: 'SOCIAL', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }] },
  { id: 'inpp.1', libelle: 'INPP – tranche 1 (selon effectif, imprimé sur la DMU)', valeur: 0.03, unite: '%', impot: 'SOCIAL', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }], note: 'Le formulaire imprime 3 % / 3 % / 2 % / 1 % ; la correspondance exacte avec les effectifs doit être lue sur le formulaire.' },
  { id: 'inpp.2', libelle: 'INPP – tranche 2', valeur: 0.03, unite: '%', impot: 'SOCIAL', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }] },
  { id: 'inpp.3', libelle: 'INPP – tranche 3', valeur: 0.02, unite: '%', impot: 'SOCIAL', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }] },
  { id: 'inpp.4', libelle: 'INPP – tranche 4', valeur: 0.01, unite: '%', impot: 'SOCIAL', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }] },
  { id: 'cnss.pension', libelle: 'CNSS – branche pensions', valeur: 0.1, unite: '%', impot: 'SOCIAL', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }] },
  { id: 'cnss.pf', libelle: 'CNSS – prestations familiales', valeur: 0.065, unite: '%', impot: 'SOCIAL', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }] },
  { id: 'cnss.rp', libelle: 'CNSS – risques professionnels', valeur: 0.015, unite: '%', impot: 'SOCIAL', statut: 'confirmé', sources: [{ doc: 'FORM_DMU' }] },
  // ---- IM ----
  { id: 'im.taux', au: '2025-12-31', libelle: 'Impôt mobilier', valeur: 0.2, unite: '%', impot: 'IM', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 75', art: 'art. 26 O.-L. 69/009' }, { doc: 'SERIE_D', art: 'art. 26 OL 69/009' }] },
  { id: 'im.base.ca', libelle: 'IM – base sur CA éludé (CA éludé net d’IBP)', valeur: 0.7, unite: '%', impot: 'IM', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 71', art: 'art. 15 bis O.-L. 69/009 (créé par la LF n° 22/071)' }, { doc: 'SERIE_D', art: 'art. 15 bis' }] },
  { id: 'im.redevance.charges', libelle: 'IM – redevances : charges forfaitaires déduites', valeur: 0.3, unite: '%', impot: 'IM', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 70', art: 'art. 13, 8° O.-L. 69/009' }, { doc: 'SP2' }] },
  // ---- IBPPE ----
  { id: 'ibppe.taux', au: '2025-12-31', libelle: 'IBPPE – impôt sur les rémunérations des prestataires non-résidents', valeur: 0.14, unite: '%', impot: 'IBPPE', statut: 'confirmé',
    sources: [{ doc: 'CI2023', loc: 'p. 117', art: 'art. 84 O.-L. 69/009' }, { doc: 'DG', loc: 'lettre n° 0023/2022' }, { doc: 'ANX1', loc: 'base brute = net / 86 × 100' }] },
  // ---- TVA ----
  { id: 'tva.taux', libelle: 'TVA – taux général (taux normal)', valeur: 0.16, unite: '%', impot: 'TVA', statut: 'confirmé', sources: [{ doc: 'FORM_TVA' }, { doc: 'CSP', loc: 'dette TVA = solde/116×16' }, { doc: 'LF25060', loc: 'p. 23', art: 'art. 46 (art. 35 O.-L. 10/001)' }, { doc: 'LFR26032', loc: 'col. 11', art: 'art. 13' }] },
  { id: 'tva.r1', libelle: 'TVA – taux réduit de 1 %', valeur: 0.01, unite: '%', impot: 'TVA', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 23 à 26', art: 'art. 46' }, { doc: 'LFR26032', loc: 'col. 14-15', art: 'art. 13' }],
    note: 'Du 01/01 au 06/08/2026 (LF 25/060) : 24 produits alimentaires et de consommation, matières premières de l’industrie locale, produits agricoles bruts et intrants agro-industriels, intrants du ciment, construction des projets publics d’intérêt national. À partir du 07/08/2026 (LFR 26/032) : matières premières locales (dont tantale), intrants du raffinage de l’huile de palme et huiles raffinées locales, construction des projets publics ; subordonné à un contingentement (arrêté).' },
  { id: 'tva.r5', libelle: 'TVA – taux réduit de 5 %', valeur: 0.05, unite: '%', impot: 'TVA', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 26', art: 'art. 46' }, { doc: 'LFR26032', loc: 'col. 15', art: 'art. 13' }],
    note: 'Billets d’avion du trafic national (depuis le 01/01/2026) ; à partir du 07/08/2026, aussi les intrants de fabrication locale du ciment et sa vente (1 % auparavant).' },
  { id: 'tva.r8', libelle: 'TVA – taux réduit de 8 %', valeur: 0.08, unite: '%', impot: 'TVA', statut: 'confirmé', du: '2026-08-07', sources: [{ doc: 'LFR26032', loc: 'col. 11 à 13', art: 'art. 13' }],
    note: 'Acquisitions et ventes de 23 produits (viandes, poissons, riz, sucre, préparations de lait, lait concentré, eaux de table, sel iodé, savons de ménage, allumettes), soumis à 1 % du 01/01 au 06/08/2026.' },
  { id: 'tva.r0', libelle: 'TVA – taux zéro (exportations et opérations assimilées)', valeur: 0, unite: '%', impot: 'TVA', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 26', art: 'art. 46' }, { doc: 'LFR26032', loc: 'col. 15', art: 'art. 13' }] },
  { id: 'tva.reg.meuble', libelle: 'Régularisation TVA immobilisations – biens meubles (dénominateur, années)', valeur: 5, unite: 'ans', impot: 'TVA', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 234', art: 'art. 50 O.-L. 10/001' }, { doc: 'SP2', art: 'art. 50 loi TVA' }] },
  { id: 'tva.reg.immeuble', libelle: 'Régularisation TVA immobilisations – immeubles (dénominateur, années)', valeur: 20, unite: 'ans', impot: 'TVA', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 234', art: 'art. 50 O.-L. 10/001' }, { doc: 'SP2', art: 'art. 50 loi TVA' }] },
  // ---- Pénalités / intérêts ----
  { id: 'pen.contradictoire', libelle: 'Pénalité d’assiette – procédure contradictoire (1re infraction)', valeur: 0.2, unite: '%', impot: 'PENALITES', statut: 'confirmé', sources: [{ doc: 'AVIS', loc: 'chap. 12', art: 'art. 89 Loi 004/2003' }, { doc: 'CI2023', loc: 'p. 466', art: 'art. 89' }] },
  { id: 'pen.contradictoire.recidive', libelle: 'Pénalité – procédure contradictoire (récidive)', valeur: 0.4, unite: '%', impot: 'PENALITES', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 466', art: 'art. 89 Loi 004/2003' }, { doc: 'AVIS', art: 'art. 89' }] },
  { id: 'pen.office', libelle: 'Pénalité – taxation d’office (1re infraction)', valeur: 0.5, unite: '%', impot: 'PENALITES', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 466', art: 'art. 89' }, { doc: 'AVIS', art: 'art. 89' }, { doc: 'SERIE_D', loc: 'majoration 50 %' }] },
  { id: 'pen.office.recidive', libelle: 'Pénalité – taxation d’office (récidive)', valeur: 1, unite: '%', impot: 'PENALITES', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 466', art: 'art. 89' }, { doc: 'AVIS', art: 'art. 89' }] },
  { id: 'int.retard', libelle: 'Intérêt de retard d’assiette (par mois)', valeur: 0.02, unite: '%', impot: 'PENALITES', statut: 'confirmé',
    sources: [{ doc: 'CI2023', loc: 'p. 466', art: 'art. 89 Loi 004/2003' }, { doc: 'AVIS', loc: 'diapo 21', art: 'art. 89' }, { doc: 'SERIE_D', loc: '19 mois × 2 % = 38 %' }],
    note: 'La diapo 21 du cours mentionne aussi « 4 % » : ce taux correspond à l’intérêt moratoire de recouvrement (art. 91), voir int.moratoire.' },
  { id: 'int.retard.plafond', libelle: 'Intérêt de retard d’assiette – plafond', valeur: 0.5, unite: '%', impot: 'PENALITES', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 466', art: 'art. 89' }, { doc: 'AVIS', art: 'art. 89' }] },
  { id: 'int.moratoire', libelle: 'Majoration de recouvrement pour retard de paiement (par mois)', valeur: 0.02, unite: '%', impot: 'PENALITES', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 467', art: 'art. 91 Loi 004/2003 (mod. LF n° 20/020)' }], note: 'Les modèles d’avis (annexes 1 et 2) impriment 4 % : texte antérieur à la LF n° 20/020. Tout mois commencé compte en entier.' },
  { id: 'pen.part.tresor', libelle: 'Répartition des pénalités – part Trésor', valeur: 0.5, unite: '%', impot: 'PENALITES', statut: 'à confirmer', sources: [{ doc: 'AVIS', loc: 'tableau récapitulatif' }, { doc: 'ANX1' }], note: 'Non confirmé par un texte officiel lu : à vérifier.' },
  // ---- Amortissements / réévaluation ----
  { id: 'amort.exc.taux', libelle: 'Amortissement exceptionnel – 1re année', valeur: 0.6, unite: '%', impot: 'AMORT', statut: 'confirmé', sources: [{ doc: 'SP2', loc: 'chap. 6' }, { doc: 'LOI23053', loc: 'p. 21', art: 'art. 36 à 38' }], note: 'Condition : CA à l’exportation ≥ 20 % du CA HT.' },
  { id: 'amort.exc.export', libelle: 'Amortissement exceptionnel – part minimale du CA à l’export', valeur: 0.2, unite: '%', impot: 'AMORT', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 92', art: 'art. 43 ter J O.-L. 69/009' }, { doc: 'SP2', loc: 'chap. 6' }] },
  { id: 'reeval.amende', au: '2022-12-31', libelle: 'Amende pour défaut de réévaluation (ancien texte)', valeur: 0.02, unite: '%', impot: 'AMORT', statut: 'à confirmer', sources: [{ doc: 'SP2', loc: 'chap. 6', art: 'art. 20 O.-L. 89-017' }], note: '% de la valeur des immobilisations non réévaluées. Texte du cours, remplacé par la LF n° 22/071 : voir reeval.astreinte.' },
  { id: 'reeval.astreinte', du: '2023-01-01', au: '2025-12-31', libelle: 'Défaut de réévaluation – astreinte fiscale par jour, jusqu’à la régularisation', valeur: 100000, unite: 'FC', impot: 'AMORT', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 159', art: 'art. 20 O.-L. 89-017 (mod. LF n° 22/071 du 28/12/2022)' }], note: 'Opérations de réévaluation non faites et déclaration spéciale non déposée. O.-L. 89-017 abrogée à partir de 2026 (art. 152 Loi n° 23/053).' },
  { id: 'reeval.amende.recidive', au: '2022-12-31', libelle: 'Amende pour défaut de réévaluation – récidive (ancien texte)', valeur: 0.04, unite: '%', impot: 'AMORT', statut: 'à confirmer', sources: [{ doc: 'SP2', loc: 'chap. 6' }] },
  { id: 'incorporation', libelle: 'Taxe spéciale d’incorporation de la plus-value de réévaluation au capital', valeur: 0.01, unite: '%', impot: 'AMORT', statut: 'à confirmer', sources: [{ doc: 'SP2', loc: 'chap. 6 réévaluation', art: 'art. 9 bis O.-L. 89-017 (AM n° 017/CAB/MIN/FIN/98)' }], note: 'Due sur la plus-value constatée avant le 1er janvier 1998 ; charge déductible ; entreprises publiques et exonérées exemptées. L’art. 9 bis ne figure pas dans le Code des impôts à jour au 10/07/2023 : à vérifier avant usage.' },
  { id: 'ibp.pertes', au: '2025-12-31', libelle: 'Imputation des pertes reportées – plafond (% du bénéfice fiscal avant imputation)', valeur: 0.6, unite: '%', impot: 'IBP', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 83', art: 'art. 42 O.-L. 69/009' }, { doc: 'SP2', loc: 'chap. 11', art: 'art. 42, 1° ICR modifié par la Loi de finances n° 15/021' }], note: 'Plus de limite dans le temps (ancien régime : 5 exercices).' },
  // ---- Loi 23/053 (en vigueur au 01/01/2026) : règles complémentaires lues dans le Journal officiel ----
  { id: 'is.pertes.duree', libelle: 'IS – report déficitaire : jusqu’au 3e exercice suivant l’exercice déficitaire (sans plafond en %)', valeur: 3, unite: 'exercices', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 24', art: 'art. 51' }] },
  { id: 'is.int.liees', libelle: 'IS – intérêts versés aux entreprises liées : plafond (% du résultat retraité)', valeur: 0.15, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 22', art: 'art. 42' }], note: 'Remboursement du principal dans les 5 ans ; taux ≤ taux moyen du pays du prêteur.' },
  { id: 'is.int.associes', libelle: 'IS – intérêts des comptes d’associés : majoration du taux BCC (points)', valeur: 0.02, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 21', art: 'art. 40' }], note: 'Convention écrite enregistrée ; capital entièrement libéré.' },
  { id: 'is.redevances', libelle: 'IS – redevances aux entreprises liées : plafond (% du CA HT)', valeur: 0.035, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 22', art: 'art. 43' }] },
  { id: 'is.dons', libelle: 'IS – libéralités et dons : plafond (% du CA)', valeur: 0.005, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 22', art: 'art. 44' }], note: 'Relevé joint à la déclaration ; résultat bénéficiaire.' },
  { id: 'is.cadeaux', libelle: 'IS – cadeaux et objets publicitaires : plafond (% du CA HT)', valeur: 0.002, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 23', art: 'art. 49, 1°' }] },
  { id: 'is.representation', libelle: 'IS – frais de représentation : part déductible', valeur: 0.6, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 23', art: 'art. 49, 2°' }] },
  { id: 'is.communication', libelle: 'IS – frais de communication : part déductible (internet professionnel : 100 %)', valeur: 0.5, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 24', art: 'art. 49, 7°' }] },
  { id: 'amort.degr.c1', libelle: 'Amortissement dégressif – coefficient (durée 3 à 4 ans)', valeur: 1.5, unite: 'coef', impot: 'AMORT', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 20', art: 'art. 31 à 35' }], note: 'Exclus : durée < 4 ans ou > 20 ans, incorporels.' },
  { id: 'amort.degr.c2', libelle: 'Amortissement dégressif – coefficient (durée 5 à 6 ans)', valeur: 2, unite: 'coef', impot: 'AMORT', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 20', art: 'art. 31 à 35' }] },
  { id: 'amort.degr.c3', libelle: 'Amortissement dégressif – coefficient (durée > 6 ans)', valeur: 2.5, unite: 'coef', impot: 'AMORT', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 20', art: 'art. 31 à 35' }] },
  { id: 'irpp.minimum', libelle: 'IRPP – minimum (1 % du CA ; BIC, BNC, agricole ; hors micro-entreprises)', valeur: 0.01, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 40', art: 'art. 122' }] },
  { id: 'irpp.famille', libelle: 'IRPP – réduction par personne à charge', valeur: 0.02, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 40', art: 'art. 123' }], note: 'Pas de réduction sur l’impôt de la partie du revenu au-delà de la 3e tranche.' },
  { id: 'irpp.famille.max', libelle: 'IRPP – nombre maximal de personnes à charge', valeur: 9, unite: 'personnes', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 40', art: 'art. 123' }] },
  { id: 'irpp.pe.quotite1', libelle: 'IRPP petites entreprises – 1re quotité (au 31 janvier)', valeur: 0.6, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23052', loc: 'p. 7', art: 'art. 57 quater Loi 004/2003' }] },
  { id: 'seuil.micro', libelle: 'Micro-entreprise : CA annuel HT maximal', valeur: 25_000_000, unite: 'FC', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 38', art: 'art. 107' }] },
  { id: 'seuil.pe', libelle: 'Petite entreprise : CA annuel HT maximal (au-delà : régime réel)', valeur: 300_000_000, unite: 'FC', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 38', art: 'art. 109 et 112 (vérifié sur l’image)' }] },
  { id: 'pnr.taux', libelle: 'Prélèvement sur les sommes payées aux prestataires de services non-résidents (brut des factures)', valeur: 0.14, unite: '%', impot: 'PNR', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 43', art: 'art. 144' }], note: 'Remplace l’IBPPE à partir de 2026. Déclaration et paiement au 15 du mois suivant le paiement (art. 22 bis Loi 004/2003).' },
  { id: 'rcmnr.taux', libelle: 'Prélèvement sur RCM (et, depuis le 07/08/2026, autres revenus passifs) versés à des non-résidents (brut)', valeur: 0.2, unite: '%', impot: 'RCMNR', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 22-23', art: 'art. 43 et 44 (art. 149 quater et quinquies Loi 23/053)' }, { doc: 'LFR26032', loc: 'col. 16-17', art: 'art. 17' }], note: 'Retenu à la source par la société établie en RDC qui paie (art. 149 quinquies) ; déclaration et paiement au plus tard le 15 du mois qui suit (art. 22 quater Loi 004/2003, art. 39 LF n° 25/060).' },
  { id: 'expat.taux', libelle: 'Prélèvement exceptionnel sur rémunérations du personnel expatrié (brut)', valeur: 0.25, unite: '%', impot: 'EXPAT', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 43', art: 'art. 148' }], note: 'Remplace l’IERE à partir de 2026. Versement dans les 15 jours du mois suivant (art. 19 Loi 004/2003).' },
  { id: 'reeval.libre', libelle: 'Réévaluation libre – prélèvement libératoire sur l’écart', valeur: 0.2, unite: '%', impot: 'AMORT', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 41-42', art: 'art. 129 à 138' }] },
  { id: 'reeval.legale', libelle: 'Réévaluation légale – prélèvement libératoire sur l’écart', valeur: 0.05, unite: '%', impot: 'AMORT', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 41-42', art: 'art. 129 à 138' }] },
  // ---- Minier ----
  { id: 'min.prov.benef', libelle: 'Provision pour reconstitution des gisements – plafond (% du bénéfice imposable), emploi sous 3 ans', valeur: 0.05, unite: '%', impot: 'MINIER', statut: 'confirmé', au: '2018-03-08', sources: [{ doc: 'SP2', loc: 'diapo 72', art: 'art. 257 Code minier (Loi 007/2002)' }], note: 'Non employée : réintégrée au 4e exercice suivant. Rédaction de 2002 ; depuis la Loi n° 18/001 (9/03/2018), voir min.prov.gisement.ca.' },
  { id: 'min.prov.gisement.ca', libelle: 'Provision pour reconstitution de gisement – plafond (% du CA de l’exercice), emploi sous 3 ans', valeur: 0.005, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 145', art: 'art. 257 (modifié par l’art. 9 Loi 18/001)' }], note: 'Non utilisée en recherches sur le territoire national dans les 3 ans : réintégrée au 4e exercice suivant.' },
  { id: 'min.prov.communautaire', libelle: 'Dotation pour développement communautaire – minimum (% du CA de l’exercice)', valeur: 0.003, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 146', art: 'art. 258 bis' }] },
  { id: 'min.ibp', libelle: 'IBP du titulaire minier', valeur: 0.3, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 140', art: 'art. 247' }] },
  { id: 'min.im.dividendes', libelle: 'Impôt mobilier sur dividendes versés par le titulaire minier', valeur: 0.1, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 140', art: 'art. 246 c' }] },
  { id: 'min.pnr', libelle: 'Impôt sur les prestations de services de non-résidents (titulaire minier)', valeur: 0.14, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 140', art: 'art. 246 bis' }] },
  { id: 'min.sp.seuil', libelle: 'Profits excédentaires – seuil de hausse des cours par rapport à l’étude de faisabilité', valeur: 0.25, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 141', art: 'art. 251 bis' }, { doc: 'RM2018', loc: 'JO 12/06/2018, p. 297', art: 'art. 530 bis' }] },
  { id: 'min.sp.taux', libelle: 'Impôt spécial sur les profits excédentaires', valeur: 0.5, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 141', art: 'art. 251 bis' }] },
  { id: 'min.sup.pr1', libelle: 'Taxe de superficie – Permis de recherches, 1re année (USD/ha)', valeur: 0.2, unite: 'USD', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 136', art: 'art. 238' }] },
  { id: 'min.sup.pr2', libelle: 'Taxe de superficie – Permis de recherches, 2e année (USD/ha)', valeur: 0.3, unite: 'USD', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 136', art: 'art. 238' }] },
  { id: 'min.sup.pr3', libelle: 'Taxe de superficie – Permis de recherches, 3e année (USD/ha)', valeur: 0.35, unite: 'USD', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 136', art: 'art. 238' }] },
  { id: 'min.sup.pr4', libelle: 'Taxe de superficie – Permis de recherches, années suivantes (USD/ha)', valeur: 0.4, unite: 'USD', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 136', art: 'art. 238' }] },
  { id: 'min.sup.pe1', libelle: 'Taxe de superficie – droit d’exploitation, 1re année (USD/ha)', valeur: 0.4, unite: 'USD', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 136', art: 'art. 238' }] },
  { id: 'min.sup.pe2', libelle: 'Taxe de superficie – droit d’exploitation, 2e année (USD/ha)', valeur: 0.6, unite: 'USD', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 136', art: 'art. 238' }] },
  { id: 'min.sup.pe3', libelle: 'Taxe de superficie – droit d’exploitation, 3e année (USD/ha)', valeur: 0.7, unite: 'USD', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 136', art: 'art. 238' }] },
  { id: 'min.sup.pe4', libelle: 'Taxe de superficie – droit d’exploitation, années suivantes (USD/ha)', valeur: 0.8, unite: 'USD', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 136', art: 'art. 238' }] },
  { id: 'min.de.avant', libelle: 'Droit d’entrée – biens d’équipement miniers avant l’exploitation effective', valeur: 0.02, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 133', art: 'art. 232' }] },
  { id: 'min.de.exploit', libelle: 'Droit d’entrée – biens miniers, de l’exploitation à la fin de la 3e année de production', valeur: 0.05, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 133', art: 'art. 232' }] },
  { id: 'min.de.conso', libelle: 'Droit d’entrée – biens intermédiaires et consommables', valeur: 0.1, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 133', art: 'art. 232' }] },
  { id: 'min.de.carburant', libelle: 'Droit d’entrée – carburants et lubrifiants miniers', valeur: 0.05, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-03-09', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 134', art: 'art. 232' }] },
  { id: 'min.cession.droits', libelle: 'Droits proportionnels sur cession d’actions ou parts sociales d’un titulaire minier (valeur nominale)', valeur: 0.01, unite: '%', impot: 'MINIER', statut: 'confirmé', du: '2018-06-08', sources: [{ doc: 'RM2018', loc: 'JO 12/06/2018, p. 293', art: 'art. 527 bis' }] },
  { id: 'min.dov.penalite', libelle: 'Retard de la déclaration d’origine et de vente – pénalité par jour (USD)', valeur: 1000, unite: 'USD', impot: 'MINIER', statut: 'confirmé', sources: [{ doc: 'RM2018', loc: 'JO 12/06/2018, p. 290', art: 'art. 523' }] },
  { id: 'min.prov.ca', libelle: 'Provision pour réhabilitation du site – plafond (% du CA), emploi sous 10 ans', valeur: 0.005, unite: '%', impot: 'MINIER', statut: 'confirmé', sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 146', art: 'art. 258' }, { doc: 'SP2', loc: 'diapo 73', art: 'art. 258 Code minier (Loi 007/2002)' }], note: 'Solde non utilisé : réintégré au 11e exercice suivant.' },
  // ---- Loi n° 23/053 : compléments v7 (relus au JO du 29/12/2023) ----
  { id: 'is.rd.annuite', libelle: 'IS – R&D appliquée : amortissement annuel sur les 4 exercices suivant l’engagement', valeur: 0.25, unite: '%', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 23', art: 'art. 49, 6°' }] },
  { id: 'is.subvention.duree', libelle: 'IS – subvention d’équipement sur bien non amortissable sans clause d’inaliénabilité : réintégrée par dixièmes', valeur: 10, unite: 'ans', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 17', art: 'art. 18' }], note: 'Soit 1/10 de la subvention par an.' },
  { id: 'is.es.mois', libelle: 'IS – établissement stable : durée minimale d’activité ou de services en RDC', valeur: 3, unite: 'mois', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 13', art: 'art. 8, 2° et 3°' }] },
  { id: 'is.chantier.mois', libelle: 'IS – établissement stable : chantier, montage ou supervision d’une durée supérieure à', valeur: 6, unite: 'mois', impot: 'IS', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 13', art: 'art. 8, 4°' }] },
  { id: 'irpp.mixtes', libelle: 'IRPP réel – dépenses mixtes non ventilées : part retenue en charge', valeur: 0.5, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 34', art: 'art. 89' }] },
  { id: 'irpp.bic.cotisations', libelle: 'IRPP réel – rente, pension, assurance maladie ou chômage : plafond (% des revenus de la catégorie imposés l’année antérieure)', valeur: 0.2, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 34', art: 'art. 90, 1°' }] },
  { id: 'irpp.glob.assurance', libelle: 'IRPP – rentes obligatoires et primes d’assurance-vie : plafond (% du revenu brut imposable)', valeur: 0.05, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 39', art: 'art. 116, 1°' }] },
  { id: 'irpp.glob.retraite', libelle: 'IRPP – retraite complémentaire volontaire : plafond (% du revenu brut imposable)', valeur: 0.1, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 39', art: 'art. 116, 3°' }] },
  { id: 'irpp.pv.frais', libelle: 'IRPP plus-values – frais d’acquisition non justifiés : forfait (% du prix d’acquisition)', valeur: 0.1, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 33', art: 'art. 84, 3°' }], note: 'Forfait exclu pour les biens acquis à titre gratuit.' },
  { id: 'irpp.pv.travaux', libelle: 'IRPP plus-values – travaux immobiliers non justifiés : forfait (% du prix d’acquisition)', valeur: 0.15, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 33', art: 'art. 84, 4°' }], note: 'Ou à dire d’expert, au choix du contribuable.' },
  { id: 'irpp.pv.forfait', libelle: 'IRPP plus-values – prix d’acquisition indéterminable : % de la valeur de cession', valeur: 0.75, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 33', art: 'art. 84, 5°' }] },
  { id: 'irpp.mere.part', libelle: 'IRPP sur RCM – régime mère-fille : participation minimale dans la filiale', valeur: 0.25, unite: '%', impot: 'IRPP', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LOI23053', loc: 'p. 31', art: 'art. 76' }], note: 'Sièges en RDC ; titres nominatifs conservés deux ans.' },
  // ---- Amendes et seuils de la LF n° 25/060 (art. 93 bis et 92 bis Loi 004/2003) ----
  { id: 'amende.neant', libelle: 'Amende – déclaration tardive d’un contribuable exonéré, d’opérations exonérées ou « Néant »', valeur: 400_000, unite: 'FC', impot: 'PENALITES', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 19', art: 'art. 34 (art. 93 bis Loi 004/2003)' }] },
  { id: 'amende.is.crediteur', libelle: 'Amende – déclaration IS créditrice régularisée après mise en demeure', valeur: 3_000_000, unite: 'FC', impot: 'PENALITES', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 19', art: 'art. 34 (art. 93 bis)' }] },
  { id: 'amende.pt.declaration', libelle: 'Amende – déclaration annuelle des prix de transfert non souscrite, incomplète ou inexacte', valeur: 100_000_000, unite: 'FC', impot: 'PENALITES', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 20', art: 'art. 34 (art. 93 bis)' }] },
  { id: 'amende.pt.cbc', libelle: 'Amende – déclaration pays par pays non souscrite, incomplète ou inexacte', valeur: 150_000_000, unite: 'FC', impot: 'PENALITES', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 20', art: 'art. 34 (art. 93 bis)' }] },
  { id: 'amende.pt.documentation', libelle: 'Amende – documentation des prix de transfert non produite après mise en demeure (% des transactions ; minimum 100 000 000 FC par exercice)', valeur: 0.02, unite: '%', impot: 'PENALITES', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 20', art: 'art. 34 (art. 93 bis)' }] },
  { id: 'astreinte.pt', libelle: 'Astreinte – défaut de réponse à la demande d’informations de l’art. 29 bis (par jour)', valeur: 10_000_000, unite: 'FC', impot: 'PENALITES', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 19', art: 'art. 33 (art. 92 bis)' }] },
  { id: 'seuil.pt', libelle: 'Documentation des prix de transfert : seuil de CA HT ou d’actif brut', valeur: 10_000_000_000, unite: 'FC', impot: 'PROCEDURE', statut: 'confirmé', du: '2026-01-01', sources: [{ doc: 'LF25060', loc: 'p. 11', art: 'art. 25 (art. 24 bis)' }] },
  // ---- Procédure ----
  { id: 'proc.delai.avis', libelle: 'Délai minimal entre avis de vérification et début du contrôle', valeur: 8, unite: 'jours', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 437', art: 'art. 30 Loi 004/2003' }, { doc: 'NOTIONS' }, { doc: 'NS101' }] },
  { id: 'proc.delai.observations', libelle: 'Délai de réponse du contribuable à l’avis de redressement', valeur: 20, unite: 'jours', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 440', art: 'art. 37 Loi 004/2003' }, { doc: 'AVIS' }, { doc: 'ANX1' }], note: 'Le défaut de réponse vaut acceptation (art. 37).' },
  { id: 'proc.inopine.periode', libelle: 'Contrôle inopiné – période contrôlée maximale', valeur: 3, unite: 'mois', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'NS101' }], note: 'Instruction interne (NS 101) : l’art. 31 Loi 004/2003 ne fixe pas de période.' },
  { id: 'proc.rappel', libelle: 'Droit de reprise (délai de rappel)', valeur: 5, unite: 'exercices', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 443', art: 'art. 43 Loi 004/2003' }, { doc: 'JJL' }], note: 'Exercice en cours et quatre années précédentes (art. 43) ; exceptions : crédit de TVA, régularisation de déficits.' },
  { id: 'proc.prescription.recouv', libelle: 'Prescription de l’action en recouvrement', valeur: 15, unite: 'ans', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 459', art: 'art. 73 Loi 004/2003' }, { doc: 'JJL' }], note: 'À compter du dépôt de la déclaration ou de l’émission de l’AMR ; délai interruptible.' },
  { id: 'proc.reclamation', libelle: 'Délai de réclamation (à compter de la déclaration ou de la réception de l’AMR), sous peine de déchéance', valeur: 3, unite: 'mois', impot: 'PROCEDURE', statut: 'confirmé',
    sources: [{ doc: 'CI2023', loc: 'p. 473', art: 'art. 104 Loi 004/2003 (mod. LF n° 20/020)' }, { doc: 'CTX', art: 'art. 104, 110 bis' }],
    note: 'Écart résolu par le texte officiel : le cours JJL (6 mois) reprend un texte antérieur.' },
  { id: 'proc.decision', libelle: 'Délai de l’administration pour statuer sur la réclamation (silence = rejet)', valeur: 3, unite: 'mois', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 473', art: 'art. 105 Loi 004/2003' }, { doc: 'CTX', art: 'art. 105' }],
    note: 'Écart résolu par le texte officiel (le cours JJL indiquait 6 mois).' },
  { id: 'proc.amr.paiement', libelle: 'Paiement après réception de l’avis de mise en recouvrement (AMR)', valeur: 15, unite: 'jours', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 454', art: 'art. 60 Loi 004/2003' }, { doc: 'JJL', loc: 'procédures de recouvrement' }] },
  { id: 'proc.miseendemeure', libelle: 'Mise en demeure (déclaration sans paiement) – délai de paiement', valeur: 8, unite: 'jours', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 455', art: 'art. 64 Loi 004/2003' }, { doc: 'JJL', art: 'art. 57 et s. Loi 004/2003' }] },
  { id: 'proc.report.demande', libelle: 'Demande motivée de report de la 1re intervention (après réception de l’avis)', valeur: 2, unite: 'jours', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 437', art: 'art. 30' }, { doc: 'NS101', loc: '§ 1.2.1.3.1 (48 heures)' }] },
  { id: 'proc.report.max', libelle: 'Report maximal de la 1re intervention', valeur: 15, unite: 'jours', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 437', art: 'art. 30' }, { doc: 'NS101' }, { doc: 'JJL' }] },
  { id: 'proc.renseignements', libelle: 'Délai de réponse aux demandes de renseignements / justifications', valeur: 20, unite: 'jours', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 447', art: 'art. 52 Loi 004/2003' }, { doc: 'JJL' }] },
  { id: 'proc.recours.juridictionnel', libelle: 'Recours devant la Cour administrative d’appel (rejet de la réclamation), sous peine de déchéance', valeur: 3, unite: 'mois', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 476', art: 'art. 108 Loi 004/2003 (mod. LF n° 20/020)' }, { doc: 'CTX', art: 'art. 108' }], note: 'À partir de la notification de la décision ou, en l’absence de décision, de l’expiration du délai de l’art. 105. Écart résolu : les cours (6 mois) reprennent un texte antérieur.' },
  { id: 'proc.sursis', libelle: 'Sursis de recouvrement : fraction du supplément contesté à verser', valeur: 0.1, unite: '%', impot: 'PROCEDURE', statut: 'confirmé', sources: [{ doc: 'CI2023', loc: 'p. 477', art: 'art. 110 Loi 004/2003 (mod. LF n° 20/020)' }, { doc: 'JJL' }],
    note: 'Un dixième. Pas de sursis en cas de taxation d’office. Écart résolu (le cours Avis de redressement indiquait un cinquième).' },
];

// Barème progressif IPR (OL 69/009) = barème IRPP (Loi 23/053).
export interface Tranche { de: number; a: number | null; taux: number }
export const BAREME_ANNUEL: Tranche[] = [
  { de: 0, a: 1_944_000, taux: 0.03 },
  { de: 1_944_000, a: 21_600_000, taux: 0.15 },
  { de: 21_600_000, a: 43_200_000, taux: 0.3 },
  { de: 43_200_000, a: null, taux: 0.4 },
];
/** Barème de l'IRPP pour une période (AAAA…) : celui de 2026 tant que la loi de finances 2027 n'est pas vérifiée. */
export const baremeAu = (periode: string): Tranche[] => (ETAT_2027 === 'loi' && est2027(periode) ? BAREME_2027 : BAREME_ANNUEL);
export const BAREME_SOURCES: Source[] = [
  { doc: 'SERIE_C', loc: 'onglet BAREME IPR' },
  { doc: 'LOI23053', loc: 'p. 39', art: 'art. 118 (montants vérifiés sur l’image)' },
];

export interface Ecart { id: string; titre: string; detail: string; sources: Source[] }
export const ECARTS: Ecart[] = [
  { id: 'ecart.kabwa.micro', titre: 'Forfait des micro-entreprises : 50 000 CDF (module IRPP) ou 30 USD',
    detail: 'Le module IRPP (p. 27) indique un forfait de 50 000 CDF par an ; le même module (p. 78) et le document DGI « Notions essentielles » renvoient à l’arrêté ministériel de février 2025 (30 USD). L’arrêté n’a pas été fourni : l’application garde 30 USD.',
    sources: [{ doc: 'KABWA_IRPP', loc: 'p. 27 et 78' }, { doc: 'ISIRPP', loc: 'p. 6' }] },
  { id: 'ecart.kabwa.pe18', titre: 'Exemple du module IRPP : CA de 18 000 000 CDF au forfait des petites entreprises',
    detail: 'L’exemple (p. 27) impose 1 % d’un CA de 18 000 000 CDF au régime des petites entreprises ; selon l’art. 107 de la Loi n° 23/053, un CA inférieur ou égal à 25 000 000 FC relève des micro-entreprises. L’application applique l’art. 107.',
    sources: [{ doc: 'KABWA_IRPP', loc: 'p. 27' }, { doc: 'LOI23053', loc: 'p. 38', art: 'art. 107' }] },
  { id: 'ecart.kabwa.art90', titre: 'Plafond de 20 % de l’art. 90 : revenu de l’année ou de l’année antérieure',
    detail: 'L’exemple du module IRPP (p. 27) calcule le plafond de 20 % sur le bénéfice de l’année. L’art. 90 de la loi le calcule sur les revenus de la catégorie imposés pour l’année antérieure. L’application applique la loi.',
    sources: [{ doc: 'KABWA_IRPP', loc: 'p. 27' }, { doc: 'LOI23053', loc: 'p. 34', art: 'art. 90' }] },
  { id: 'ecart.pression30', titre: 'Seuil de pression fiscale de 30 % (IPR)',
    detail: 'Le cours indique que le plafond de 30 % s’applique « à partir de 6.945.000 FC/mois ». Avec le barème (IPR cumulé de 790 560 FC à 3 600 000 FC, puis 40 %), le calcul exact donne 6 494 400 FC : 790 560 + 40 % × (x − 3 600 000) = 30 % × x. Il s’agit probablement d’une inversion de chiffres. L’application calcule le plafond, elle ne retient pas le seuil imprimé.',
    sources: [{ doc: 'SERIE_C', loc: 'onglet BAREME IPR' }] },
  { id: 'ecart.qpo', titre: 'Quote-part ouvrière CNSS : 3,5 % ou 5 %',
    detail: 'Cours Contrôle sur place 1 (chap. 3) et corrigé série A : 3,5 % du traitement brut. Résolution série C (ENF 2023) : 5 % (après une majoration du net par 96,5 %). L’application utilise 3,5 % par défaut, modifiable dans Paramètres. Je ne peux pas confirmer le taux en vigueur : le texte CNSS n’a pas été fourni.',
    sources: [{ doc: 'SP1' }, { doc: 'SERIE_A' }, { doc: 'SERIE_C' }] },
  { id: 'ecart.moratoire', titre: 'Majoration de recouvrement : 2 % (loi) ou 4 % (modèles d’avis)',
    detail: 'Les annexes 1 et 2 (modèles d’avis) impriment 4 % par mois (art. 91). Le texte coordonné officiel (Code des impôts DGI, à jour au 10/07/2023) donne 2 % par mois, depuis la LF n° 20/020 du 28/12/2020. L’application applique 2 %.',
    sources: [{ doc: 'CI2023', loc: 'p. 467', art: 'art. 91' }, { doc: 'ANX1' }, { doc: 'ANX2' }] },
  { id: 'ecart.textes2026', titre: 'Textes 2026 : ce qui reste non lu',
    detail: 'La LF n° 25/060 (texte signé, articles fiscaux 16 à 50 et 88) et la LFR n° 26/032 (JO du 17/08/2026, texte intégral et annexe XVIII) ont été lues. Restent non lus : les mesures de la LF n° 24/011 et de la LFR n° 25/044 déclarées applicables (art. 16 LF 25/060), les arrêtés d’application (contingentement du taux de 1 %, liste des intrants de l’huile de palme, intérêts et pénalités d’accises, modalités de remise des fichiers comptables) et les annexes de la LF n° 25/060. Je ne peux pas confirmer leur contenu.',
    sources: [{ doc: 'LF25060', loc: 'p. 7', art: 'art. 16' }, { doc: 'LFR26032', loc: 'col. 10, 15', art: 'art. 9, 11, 13' }] },
  { id: 'ecart.accises.vehicules', titre: 'Accises sur véhicules : 15 %/20 %/15 % (art. 8) ou 10 % (annexe XVIII)',
    detail: 'L’art. 8 de la LFR n° 26/032 fixe les droits d’accises à 15 % (87.02), 20 % (87.03) et 15 % (87.04). L’annexe XVIII de la même Loi (colonne « Loi de finances rectificative 2026 ») imprime 10 % pour ces trois positions. L’application ne calcule pas les accises ; l’écart est signalé pour information.',
    sources: [{ doc: 'LFR26032', loc: 'col. 9', art: 'art. 8' }, { doc: 'LFR26032', loc: 'p. 121-122', art: 'annexe XVIII' }] },
  { id: 'ecart.tva.eaux', titre: 'TVA 8 % : position tarifaire des eaux de table',
    detail: 'Le tableau de l’art. 13 LFR n° 26/032 (n° 21) imprime « 25.01.00.10 – Autres eaux conditionnées pour la table », alors que la LF n° 25/060 (n° 21) et l’annexe XVIII imprime 2201.90.10 pour ces eaux (la position 25.01 vise le sel). Probable erreur d’impression : je ne peux pas le confirmer.',
    sources: [{ doc: 'LFR26032', loc: 'col. 13', art: 'art. 13' }, { doc: 'LF25060', loc: 'p. 25', art: 'art. 46' }] },
  { id: 'ecart.22quater', titre: 'Deux articles 22 quater (Loi 004/2003)',
    detail: 'L’art. 23 de la LF n° 25/060 ajoute un art. 22 quater (correction spontanée) ; l’art. 39 de la même Loi insère un art. « 22 quarter » (déclaration du prélèvement RCM non-résidents). L’application cite chaque disposition avec l’article de la LF n° 25/060 qui la crée.',
    sources: [{ doc: 'LF25060', loc: 'p. 10, 21', art: 'art. 23 et 39' }] },
  { id: 'ecart.passifs.pnr', titre: 'Assistance technique : prélèvement de 14 % (art. 144) ou de 20 % (art. 149 sexies)',
    detail: 'Depuis le 07/08/2026, l’art. 149 sexies range parmi les revenus passifs taxés à 20 % les rémunérations d’assistance technique et de services techniques spécialisés versées à des non-résidents. L’art. 144 de la Loi 23/053 taxe à 14 % les sommes payées aux prestataires de services non-résidents. Les textes lus ne précisent pas comment ces deux prélèvements s’articulent : je ne peux pas le confirmer. L’agent choisit le module selon la nature de la rémunération, et la motive.',
    sources: [{ doc: 'LFR26032', loc: 'col. 17-18', art: 'art. 18' }, { doc: 'LOI23053', loc: 'p. 43', art: 'art. 144' }] },
  { id: 'ecart.iere.minier', titre: 'Impôt exceptionnel sur les rémunérations des expatriés (mines) : 10 % ou moitié du droit commun',
    detail: 'Le support de cours « Contrôle sur place 1 » indique 10 % pour le régime minier. L’art. 244 bis du Code minier (JO du 3/05/2018, p. 139) fixe la moitié du taux de droit commun pendant les dix premières années du projet, puis le taux de droit commun. Avec un taux de droit commun de 25 %, cela donne 12,5 %. Le contrôle minier et le calculateur IPR/IERE appliquent l’art. 244 bis ; la valeur de 10 % reste proposée comme « valeur du cours ».',
    sources: [{ doc: 'SP1', loc: 'chap. 3' }, { doc: 'CM2018', loc: 'JO 3/05/2018, p. 139', art: 'art. 244 bis' }] },
];

/** Écarts résolus par la lecture du texte officiel (conservés pour la traçabilité). */
export const ECARTS_RESOLUS: Ecart[] = [
  { id: 'ecart.recours', titre: 'Recours devant le juge : 3 mois, Cour administrative d’appel',
    detail: 'Art. 108 Loi 004/2003 (mod. LF n° 20/020) : trois mois, sous peine de déchéance, devant la Cour administrative d’appel. Les cours (6 mois, Cour d’appel) reprennent un texte antérieur.',
    sources: [{ doc: 'CI2023', loc: 'p. 476', art: 'art. 108' }, { doc: 'CTX' }, { doc: 'JJL' }] },
  { id: 'ecart.degrevement', titre: 'Dégrèvement : seuils de 100 millions et 10 milliards de FC',
    detail: 'Art. 105 bis Loi 004/2003 (mod. LF n° 21/029) : Directeur Général au-delà de 10 000 000 000 FC, Chef de Centre en dessous de 100 000 000 FC. Les seuils de 50 et 500 millions du cours JJL reprennent un texte antérieur.',
    sources: [{ doc: 'CI2023', loc: 'p. 474-475', art: 'art. 105 bis' }, { doc: 'JJL' }] },
  { id: 'ecart.reevaluation', titre: 'Défaut de réévaluation : astreinte de 100 000 FC par jour',
    detail: 'Art. 20 O.-L. 89-017 (mod. LF n° 22/071 du 28/12/2022) : astreinte de 100 000 FC par jour jusqu’à la régularisation. L’amende de 2 % (4 % en récidive) du cours reprend un texte antérieur.',
    sources: [{ doc: 'CI2023', loc: 'p. 159', art: 'art. 20 O.-L. 89-017' }, { doc: 'SP2', loc: 'chap. 6' }] },
  { id: 'ecart.senat', titre: 'Loi IS/IRPP : version du Sénat et texte du Journal officiel concordent',
    detail: 'Comparaison de la version adoptée par le Sénat (novembre 2023) avec le texte publié au JO du 29/12/2023, sur les valeurs utilisées par l’application : taux IS 30 % et minimum 1 % (art. 56-57) ; intérêts des associés BCC + 2 points (art. 40) ; 15 % du résultat retraité (art. 42) ; 3,5 % (art. 43) ; 0,5 % (art. 44) ; 2 ‰, 60 %, 50 %/100 %, R&D 25 % l’an (art. 49) ; pertes jusqu’au 3e exercice (art. 51) ; seuils de 25 000 000 et 300 000 000 FC (art. 107, 109) ; barème et plafond de 30 % (art. 118) ; 20 % (art. 120) ; 1 % (art. 122) ; 2 % par personne à charge (art. 123) ; 1 % et 2 % (art. 127) ; 14 % (art. 144) ; 25 % (art. 148) ; arrondi (art. 150) ; entrée en vigueur 24 mois après le 31 décembre de l’année de promulgation (art. 153). Aucune différence relevée. Le texte du JO reste la seule référence appliquée.',
    sources: [{ doc: 'SENAT23', loc: 'p. 25 à 64' }, { doc: 'LOI23053' }] },
  { id: 'ecart.acomptes', titre: 'Échéances des acomptes IS/IRPP : 25 juillet, 25 septembre, 25 novembre',
    detail: 'L’art. 31 de la LF n° 25/060 (en vigueur le 01/01/2026) modifie l’art. 57 bis : acomptes versés au plus tard le 25 juillet, le 25 septembre et le 25 novembre. Les communiqués DGI de 2026 sont donc conformes à la loi. La rédaction de la Loi 23/052 (« avant le 1er août, 1er octobre, 1er décembre ») ne s’applique plus. Si l’échéance tombe un jour non ouvrable, elle est reportée au premier jour ouvrable suivant (art. 110 bis) : le 25/07/2026 étant un samedi, l’échéance est le lundi 27/07/2026, comme l’indique le communiqué.',
    sources: [{ doc: 'LF25060', loc: 'p. 18', art: 'art. 31' }, { doc: 'ISIRPP', loc: 'p. 3, 6' }, { doc: 'CI2023', loc: 'p. 478', art: 'art. 110 bis' }, { doc: 'COM_ACPT1' }, { doc: 'COM_ACPT2' }] },
  { id: 'ecart.reclamation', titre: 'Délai de réclamation : 3 mois',
    detail: 'Art. 104 Loi 004/2003 (mod. LF n° 20/020) : trois mois à partir de la date de la déclaration ou de la réception de l’AMR, sous peine de déchéance. Le cours JJL (6 mois) reprend un texte antérieur.',
    sources: [{ doc: 'CI2023', loc: 'p. 473', art: 'art. 104' }, { doc: 'CTX' }, { doc: 'JJL' }] },
  { id: 'ecart.decision', titre: 'Délai de décision sur réclamation : 3 mois',
    detail: 'Art. 105 : décision notifiée dans les trois mois de la réception de la réclamation ; le silence vaut rejet.',
    sources: [{ doc: 'CI2023', loc: 'p. 473', art: 'art. 105' }] },
  { id: 'ecart.sursis', titre: 'Sursis de recouvrement : un dixième',
    detail: 'Art. 110 : versement d’un montant égal au dixième du supplément contesté ; pas de sursis en cas de taxation d’office.',
    sources: [{ doc: 'CI2023', loc: 'p. 477', art: 'art. 110' }] },
  { id: 'ecart.loi23053', titre: 'Entrée en vigueur des Lois 23/052 et 23/053 : 1er janvier 2026',
    detail: 'Art. 6 (Loi 23/052) et art. 153 (Loi 23/053) : entrée en vigueur vingt-quatre mois après le 31 décembre de l’année de promulgation (30/11/2023), soit le 01/01/2026. Réglage par défaut dans Paramètres.',
    sources: [{ doc: 'LOI23052', loc: 'p. 8', art: 'art. 6' }, { doc: 'LOI23053', loc: 'p. 44', art: 'art. 153' }] },
  { id: 'ecart.interets', titre: 'Intérêts 2 % (assiette, art. 89) et 2 % (recouvrement, art. 91)',
    detail: 'Art. 89 : intérêt de retard de 2 % par mois plafonné à 50 % (redressement, taxation d’office). Art. 91 : majoration de 2 % par mois pour retard de paiement. Le « 4 % » des cours renvoie à l’ancien art. 91.',
    sources: [{ doc: 'CI2023', loc: 'p. 466-467', art: 'art. 89 et 91' }, { doc: 'AVIS', loc: 'diapo 21' }] },
];

export const DATE_LOI_23053 = '2026-01-01';

/** Le taux est-il applicable à la date (AAAA-MM-JJ) ? */
export function enVigueur(t: Taux, date: string): boolean {
  if (!date) return true;
  return (!t.du || date >= t.du) && (!t.au || date <= t.au);
}

/** Régime d'imposition des revenus applicable à un exercice (date de fin). */
export function regimeDe(date: string, dateLoi = DATE_LOI_23053): 'OL69' | 'L23053' {
  return date && date >= (dateLoi || DATE_LOI_23053) ? 'L23053' : 'OL69';
}

export function tauxParId(id: string, overrides?: Record<string, number>): number {
  if (overrides && id in overrides) return overrides[id];
  const t = TAUX.find((x) => x.id === id);
  if (!t) throw new Error('Taux inconnu : ' + id);
  return t.valeur;
}
