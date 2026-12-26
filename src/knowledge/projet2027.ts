// Projet de loi de finances 2027 (document n° 1, septembre 2026, 105 p., budget.gouv.cd). Lu article par article, montants vérifiés sur l'image.
// TANT QUE L'ÉTAT EST « projet », rien d'ici n'entre dans un calcul de dossier, un avis, un rapport ou une question.
// À la promulgation : comparer chaque article au Journal officiel, corriger, puis passer ETAT_2027 à 'loi' et reporter les taux dans rates.ts et textes2026.ts.
import type { Tranche } from './rates';

export const ETAT_2027 = 'projet' as 'projet' | 'loi';
export const VERIFIE_LE = '26/12/2026';
export const LIEN_PLF = 'https://www.budget.gouv.cd/wp-content/uploads/budget2027/plf2027/document_num_1_projet_de_loi_de_finances_2027.pdf';
export const LIEN_SENAT = 'https://www.senat.cd/au-cours-dune-pleniere-marathon-lundi-14-decembre/';

/** Art. 75 du projet : nouvel art. 118 de la Loi n° 23/053. */
export const BAREME_2027: Tranche[] = [
  { de: 0, a: 6_900_000, taux: 0.03 }, { de: 6_900_000, a: 30_109_000, taux: 0.15 }, { de: 30_109_000, a: 60_218_000, taux: 0.25 },
  { de: 60_218_000, a: 90_327_000, taux: 0.3 }, { de: 90_327_000, a: null, taux: 0.4 },
];
export const IS_NUMERIQUE = 0.03; // art. 51 et 67
export const PENALITE_PAIEMENT = 0.1; // art. 55, en plus de 2 % par mois

/** Période touchée par le futur texte (AAAA, AAAA-MM ou AAAA-MM-JJ). */
export const est2027 = (periode: string) => /^\d{4}/.test(periode) && periode.slice(0, 4) >= '2027';

export interface Mesure { id: string; groupe: string; titre: string; art: string; page: string; vise: string; avant: string; srcAvant?: string; projet: string }
const LPF = 'Loi n° 004/2003', L53 = 'Loi n° 23/053', TVA = 'O.-L. n° 10/001';
const CI = (p: number, a: string) => `Code des impôts 2023, p. ${p}, art. ${a}`;
const RIEN = 'Pas de règle propre dans les textes intégrés.';

export const MESURES: Mesure[] = [
  { id: 'bareme', groupe: 'IRPP et salaires', titre: 'Barème de l’IRPP', art: '75', page: '41-42', vise: `${L53}, art. 118`,
    avant: '3 % jusqu’à 1 944 000 FC ; 15 % jusqu’à 21 600 000 ; 30 % jusqu’à 43 200 000 ; 40 % au-delà. Plafond : 30 % du revenu imposable.', srcAvant: `${L53}, art. 118, JO p. 39`,
    projet: '3 % jusqu’à 6 900 000 FC ; 15 % jusqu’à 30 109 000 ; 25 % jusqu’à 60 218 000 ; 30 % jusqu’à 90 327 000 ; 40 % au-delà. Plafond : 30 % du revenu imposable.' },
  { id: 'pensions', groupe: 'IRPP et salaires', titre: 'Pensions et sommes de fin de contrat', art: '76', page: '42', vise: `${L53}, art. 119 bis (nouveau)`,
    avant: 'Pas d’article 119 bis dans la Loi n° 23/053. Le taux de 10 % sur les indemnités de fin de contrat figure dans l’application pour l’ancien IPR.',
    projet: 'IRPP fixé à 10 % sur les pensions de toute nature et sur les sommes payées par suite de cessation de travail ou de rupture de contrat d’emploi ou de louage de service.' },
  { id: 'occultes', groupe: 'IRPP et salaires', titre: 'Sommes versées à des personnes dont l’identité n’est pas révélée', art: '61, 73 et 74', page: '34 et 41', vise: `${LPF}, art. 94 ter (nouveau) ; ${L53}, art. 117 (supprimé)`,
    avant: 'Rémunérations occultes taxées à l’IRPP au taux de la tranche la plus élevée.', srcAvant: `${L53}, art. 117, JO p. 39`,
    projet: 'Amende égale à 100 % des sommes versées. Les bénéficiaires restent imposables s’ils sont identifiés. L’art. 117 est supprimé.' },
  { id: 'imputation', groupe: 'IRPP et salaires', titre: 'Imputation des retenues et acomptes', art: '77', page: '42', vise: `${L53}, art. 121, al. 1er`,
    avant: 'Les retenues à la source sont imputées sur l’impôt.', srcAvant: `${L53}, art. 121, JO p. 40`,
    projet: 'L’impôt du barème est diminué des retenues à la source et, le cas échéant, des acomptes provisionnels versés au cours de l’exercice.' },

  { id: 'minimum', groupe: 'Impôt sur les sociétés', titre: 'Impôt minimum', art: '71', page: '40-41', vise: `${L53}, art. 57`,
    avant: '1 % du chiffre d’affaires déclaré.', srcAvant: `${L53}, art. 57, JO p. 26`,
    projet: '1 % des « produits encaissables » : produits enregistrés dans les comptes 70, 71, 72 et 77 du SYSCOHADA.' },
  { id: 'bourse', groupe: 'Impôt sur les sociétés', titre: 'Sociétés cotées en bourse', art: '88', page: '46-47', vise: `${L53}, art. 56 bis (nouveau)`,
    avant: 'Taux unique de 30 % du bénéfice net imposable.', srcAvant: `${L53}, art. 56, JO p. 26`,
    projet: '25 % pour les sociétés cotées à la bourse établie ou agréée en RDC, si cinq conditions sont réunies : cotation pendant tout l’exercice, transparence, états financiers certifiés et publiés, aucune sanction grave ni redressement pour évasion fiscale sur trois exercices. Sinon, retour au taux de droit commun.' },
  { id: 'produits', groupe: 'Impôt sur les sociétés', titre: 'Produits imposables et non imposables', art: '68 à 70', page: '37 à 40', vise: `${L53}, art. 14, 14 bis et 14 ter`,
    avant: 'Liste plus courte des produits imposables.', srcAvant: `${L53}, art. 14, JO p. 15`,
    projet: 'Liste détaillée en 12 points. Un produit non comptabilisé reste imposable si l’Administration en établit l’existence, l’acquisition ou le montant. L’art. 14 ter liste ce qui n’est pas imposable en soi : apports, primes d’émission, emprunts, sommes encaissées pour des tiers, écarts de conversion latents, reprises de provisions non déduites.' },
  { id: 'commandite', groupe: 'Impôt sur les sociétés', titre: 'Commandite simple', art: '63', page: '35', vise: `${L53}, art. 3, al. 4 (nouveau)`, avant: RIEN,
    projet: 'À défaut d’option, l’IS s’applique à la part de bénéfices correspondant aux droits des commanditaires.' },
  { id: 'acomptes', groupe: 'Impôt sur les sociétés', titre: 'Base des acomptes provisionnels', art: '48 et 49', page: '28-29', vise: `${LPF}, art. 57, al. 2 et 57 bis, al. 1er`,
    avant: 'Impôt déclaré de l’exercice précédent, augmenté des suppléments, ou impôt reconstitué d’office.', srcAvant: 'LF n° 25/060, art. 31, p. 18',
    projet: 'Même base pour l’IS. Pour l’IRPP, seule compte la fraction de l’impôt qui correspond aux bénéfices professionnels (BIC, BNC, agricoles) dans le revenu net global.' },

  { id: 'num.es', groupe: 'Services numériques de l’étranger', titre: 'Services numériques étrangers : qui est imposable', art: '64 à 66', page: '35-36', vise: `${L53}, art. 8 bis, 8 ter et 8 quater (nouveaux)`,
    avant: 'Établissement stable lié à une installation, à une activité ou à des services exercés en RDC pendant une durée minimale.', srcAvant: `${L53}, art. 8, JO p. 13`,
    projet: 'Établissement stable reconnu sans présence physique si, sur un exercice, les services numériques facturés en RDC dépassent 90 000 USD, ou si les utilisateurs, clients ou comptes en RDC dépassent 1 000. Sont visés : streaming, jeux, abonnements, publicité en ligne, places de marché, informatique en nuage, logiciels en ligne.' },
  { id: 'num.taux', groupe: 'Services numériques de l’étranger', titre: 'Services numériques étrangers : impôt et paiement', art: '39, 51 et 67', page: '25, 30 et 36-37', vise: `${LPF}, art. 12 bis et 57 quater ; ${L53}, art. 9 ter (nouveaux)`, avant: RIEN,
    projet: '3 % du chiffre d’affaires hors taxes réalisé en RDC, libératoire de l’IS. Déclaration mensuelle en ligne ; paiement au plus tard le 15 du mois suivant.' },

  { id: 'paiement', groupe: 'Pénalités et amendes', titre: 'Paiement tardif', art: '55', page: '31', vise: `${LPF}, art. 91`,
    avant: 'Majoration de 2 % par mois de retard.', srcAvant: CI(467, '91'),
    projet: 'Pénalité de 10 % du montant dû, plus des intérêts de 2 % par mois de retard. Tout mois commencé compte en entier.' },
  { id: 'renseignements', groupe: 'Pénalités et amendes', titre: 'Refus de répondre à une demande de renseignements', art: '56', page: '31', vise: `${LPF}, art. 92, al. 1er`,
    avant: 'Astreinte par jour : 250 000 FC (grandes entreprises), 150 000 FC (moyennes), 100 000 FC (petite taille).', srcAvant: 'LF n° 24/011, art. 45, p. 29',
    projet: 'Astreinte par jour : 1 000 000 FC (grandes entreprises), 500 000 FC (moyennes), 150 000 FC (petite taille).' },
  { id: 'annexes', groupe: 'Pénalités et amendes', titre: 'Annexes et fiches individuelles manquantes', art: '57', page: '31-32', vise: `${LPF}, art. 93`,
    avant: '100 000 FC par annexe ; 200 000 FC en cas de récidive.', srcAvant: CI(467, '93'),
    projet: 'Absence d’annexes : 50 % de l’impôt déclaré. Fiche individuelle absente : 150 000 FC par fiche.' },
  { id: 'defaut', groupe: 'Pénalités et amendes', titre: 'Déclaration non souscrite dans le délai', art: '58', page: '32', vise: `${LPF}, art. 93 bis, al. 1er`,
    avant: '400 000 FC (contribuable exonéré, opérations exonérées, « Néant ») ; 3 000 000 FC (déclaration IS créditrice régularisée après mise en demeure).', srcAvant: 'LF n° 25/060, art. 34, p. 19',
    projet: 'Exonéré ou « Néant » : 4 000 000 FC (grandes), 2 000 000 FC (moyennes), 400 000 FC (petites). Déclaration créditrice IS ou IRPP après mise en demeure : 3 000 000 FC. TVA : 20 % de la TVA fictive sur les opérations exonérées, non imposables et exportations.' },
  { id: 'sanscalcul', groupe: 'Pénalités et amendes', titre: 'Déclaration ne servant pas au calcul de l’impôt', art: '59', page: '33', vise: `${LPF}, art. 94`,
    avant: '5 000 000 FC (grandes entreprises) ; 2 500 000 FC (moyennes et ASBL) ; 250 000 FC (petite taille).', srcAvant: 'LF n° 23/056, art. 29, p. 22',
    projet: '5 000 000 FC (grandes), 2 500 000 FC (moyennes et ASBL), 250 000 FC (petites), 30 000 FC (micro). À défaut de dépôt ensuite, astreinte par jour : 1 000 000, 500 000 ou 150 000 FC.' },
  { id: 'inexacts', groupe: 'Pénalités et amendes', titre: 'Renseignements inexacts (adresse, déductions, fiches, clients, fournisseurs)', art: '60', page: '33-34', vise: `${LPF}, art. 94 bis (nouveau)`, avant: RIEN,
    projet: '200 000 000 FC (grandes), 50 000 000 FC (moyennes et ASBL), 1 000 000 FC (petites).' },
  { id: 'immat', groupe: 'Pénalités et amendes', titre: 'Activité sans Numéro Impôt', art: '62', page: '34-35', vise: `${LPF}, art. 98, al. 1er`,
    avant: 'Fermeture provisoire et amende : 1 000 000 FC (personnes morales), 100 000 FC (commerce ou profession libérale), 50 000 FC (revenus locatifs).', srcAvant: CI(470, '98'),
    projet: 'Fermeture provisoire et amende : 2 500 000 000 FC (grandes), 25 000 000 FC (moyennes), 1 000 000 FC (petites et professions libérales), 500 000 FC (revenus locatifs).' },
  { id: 'exonerees', groupe: 'Pénalités et amendes', titre: 'Redressement sur opérations exonérées ou exportations (TVA)', art: '54', page: '30-31', vise: `${LPF}, art. 89 bis (nouveau)`, avant: RIEN,
    projet: 'La majoration est calculée sur les droits qui auraient été dus si les opérations avaient été imposables.' },

  { id: 'fact.defaut', groupe: 'TVA et facture normalisée', titre: 'Facture normalisée non délivrée', art: '82', page: '43-44', vise: `${TVA}, art. 74 quater`,
    avant: '5 fois la TVA non facturée, au moins 10 000 000 FC par facture. Récidive : 10 fois, au moins 50 000 000 FC.', srcAvant: CI(246, '74 sexies'),
    projet: '10 fois la TVA, au moins par facture : 500 000 000 FC (grandes), 250 000 000 FC (moyennes), 50 000 000 FC (petites). Assujetti non redevable : 5 fois le montant de la facture, avec les mêmes minimums.' },
  { id: 'fact.dispositif', groupe: 'TVA et facture normalisée', titre: 'Dispositif électronique fiscal non utilisé', art: '81', page: '43', vise: `${TVA}, art. 74 quater`,
    avant: '10 000 000 FC.', srcAvant: CI(246, '74 quater'),
    projet: '500 000 000 FC (grandes), 250 000 000 FC (moyennes), 50 000 000 FC (petites). Attention : les art. 81 et 82 du projet réécrivent tous deux l’art. 74 quater ; la loi définitive devra trancher.' },
  { id: 'fact.recidive', groupe: 'TVA et facture normalisée', titre: 'Récidive et présomption de fraude', art: '83', page: '44-45', vise: `${TVA}, art. 74 sexies`,
    avant: 'Récidive : amende de 10 fois et fermeture possible de 3 mois.', srcAvant: CI(246, '74 sexies'),
    projet: 'Amende doublée, avec fermeture administrative jusqu’à 3 mois. Ne pas délivrer de facture normalisée fait présumer l’intention frauduleuse.' },
  { id: 'fact.autres', groupe: 'TVA et facture normalisée', titre: 'Factures falsifiées, logiciels, autres manquements', art: '84 à 87', page: '45-46', vise: `${TVA}, art. 74 septies à 74 decies`,
    avant: 'Facture falsifiée ou système modifié : 10 000 000 FC par facture.', srcAvant: CI(247, '74 octies'),
    projet: 'Facture falsifiée : 50 000 000 FC par facture. Logiciel non homologué : 100 000 000 FC, puis 200 000 000 FC en récidive. Autre manquement : 50 000 000 FC.' },
  { id: 'tva.retenue', groupe: 'TVA et facture normalisée', titre: 'TVA retenue à la source', art: '79 et 80', page: '43', vise: `${TVA}, art. 39, al. 2 et 74 ter, al. 2 et 3`,
    avant: 'Défaut de retenue : amende égale au montant de la retenue.', srcAvant: CI(246, '74 ter'),
    projet: 'Retenue par une entreprise minière : déductible seulement si elle est reversée au Trésor. Retenue non reversée : amende du double, plus la taxe due.' },
  { id: 'facture', groupe: 'TVA et facture normalisée', titre: 'Obligation de facturer', art: '41', page: '26', vise: `${LPF}, art. 23`,
    avant: 'Facture normalisée ou document en tenant lieu, papier ou électronique, pour l’IS, l’IRPP professionnel et la TVA.', srcAvant: 'LF n° 25/060, art. 24, p. 10',
    projet: 'Facture normalisée ou document en tenant lieu, papier ou électronique, pour l’IS, l’IRPP professionnel et la TVA.' },
  { id: 'reassurance', groupe: 'TVA et facture normalisée', titre: 'Commissions des réassureurs étrangers', art: '78', page: '42', vise: `${TVA}, art. 22, al. 3 (nouveau)`, avant: RIEN,
    projet: 'Réputées perçues en RDC si elles se rattachent à la réassurance de biens situés en RDC.' },

  { id: 'reprise', groupe: 'Contrôle et procédure', titre: 'Délai de contrôle en cas de fraude ou d’adresse introuvable', art: '45', page: '27-28', vise: `${LPF}, art. 43 bis (nouveau)`,
    avant: 'Exercice en cours et quatre années précédentes ; deux ans après la révélation d’une fraude par une décision judiciaire ou un organisme public.', srcAvant: 'LF n° 24/011, art. 38, p. 25',
    projet: 'Cinq ans de plus à compter de l’expiration du délai de l’art. 43, en cas de fraude dénoncée ou constatée, ou de contribuable introuvable.' },
  { id: 'interruption', groupe: 'Contrôle et procédure', titre: 'Interruption du délai', art: '44', page: '27', vise: `${LPF}, art. 43, al. 4`,
    avant: 'Interrompu par la notification de redressement, une reconnaissance de l’impôt ou un procès-verbal d’infraction.', srcAvant: 'LF n° 24/011, art. 38, p. 25',
    projet: 'Mêmes causes. Précision : le délai écoulé est effacé et un nouveau délai de même durée commence.' },
  { id: 'rectif', groupe: 'Contrôle et procédure', titre: 'Correction spontanée d’une déclaration', art: '40', page: '25-26', vise: `${LPF}, art. 22 quater`,
    avant: 'Seuls les intérêts de retard sont dus.', srcAvant: 'LF n° 25/060, art. 23, p. 10',
    projet: 'Le contribuable saisit le service compétent et soumet une déclaration rectificative. Seuls les intérêts de retard sont dus.' },
  { id: 'blocage', groupe: 'Contrôle et procédure', titre: 'Blocage des comptes bancaires', art: '46', page: '28', vise: `${LPF}, art. 46 ter (nouveau)`, avant: RIEN,
    projet: 'Possible pour un contribuable introuvable ou non immatriculé, par le Receveur des impôts sur demande du Directeur, jusqu’à la régularisation.' },
  { id: 'soustraitance', groupe: 'Contrôle et procédure', titre: 'Paiement des sous-traitants', art: '42', page: '26-27', vise: `${LPF}, art. 24`, avant: 'L’art. 24 porte sur la conservation des factures.', srcAvant: CI(430, '24'),
    projet: 'Paiement de compte bancaire à compte bancaire, auprès d’établissements agréés en RDC. La conservation des factures passe à l’art. 23.' },
  { id: 'doctrine', groupe: 'Contrôle et procédure', titre: 'Interprétation admise par l’Administration', art: '43', page: '27', vise: `${LPF}, art. 39, al. 2`,
    avant: 'Pas de redressement si le contribuable a suivi l’interprétation que l’Administration avait fait connaître.', srcAvant: CI(441, '39'),
    projet: 'Vaut aussi expressément pour une réponse du Directeur Général des Impôts à la requête d’un contribuable et pour la doctrine administrative.' },
  { id: 'poursuites', groupe: 'Contrôle et procédure', titre: 'Recouvrement : Receveur et saisies', art: '52 et 53', page: '30', vise: `${LPF}, art. 63, al. 1er et 66 bis (nouveau)`, avant: RIEN,
    projet: 'Précise qui est « Receveur des Impôts ». Pas d’avis à tiers détenteur ni de saisie administrative sur les emprunts publics de l’État et les titres émis en bourse.' },

  { id: 'immatriculation', groupe: 'Déclarations d’identification', titre: 'Numéro Impôt', art: '15 à 18', page: '14 à 16', vise: `${LPF}, art. 1er à 1 quater`,
    avant: 'Demande dans les quinze jours du début des activités, sur papier ou en ligne, avec plan de localisation. Attribution d’office possible.', srcAvant: 'LF n° 25/060, art. 17, p. 7',
    projet: 'Même délai de quinze jours, avec plan de localisation. Immatriculation en ligne possible, y compris en lot par l’employeur. Numéro exigé pour les marchés publics, l’enregistrement d’immeubles, les véhicules, les licences et les candidatures électives.' },
  { id: 'modifications', groupe: 'Déclarations d’identification', titre: 'Changements à déclarer', art: '20 à 38', page: '16 à 25', vise: `${LPF}, art. 2, 2 bis et 2 ter A à 2 ter Q`,
    avant: 'Déclaration prévue à l’article 2.', srcAvant: CI(468, '94'),
    projet: 'Déclaration dans les quinze jours pour chaque événement : identité, adresse, établissements, activité, forme juridique, fusion, dirigeants, capital, associés et bénéficiaire effectif, location-gérance, cession, suspension, reprise, cessation, dissolution, liquidation.' },
];
export const GROUPES_2027 = [...new Set(MESURES.map((m) => m.groupe))];
export const texteMesure = (m: Mesure) => `Projet, pas encore en vigueur : ${m.projet}\nDernier texte intégré : ${m.avant}`;
