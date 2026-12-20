import type { Source } from './sources';

export interface Fiche { id: string; theme: string; titre: string; points: string[]; sources: Source[] }

// Fiches rédigées exclusivement à partir des documents fournis (citations ou résumés fidèles).
export const FICHES: Fiche[] = [
  // ------------------------------------------------------------------ RÉFORME 2026 (IS / IRPP)
  { id: 'r26.vigueur', theme: 'Réforme 2026 : IS et IRPP', titre: 'Entrée en vigueur et champ',
    points: [
      'Les Lois n° 23/052 (procédures) et n° 23/053 (IS et IRPP) du 30/11/2023 entrent en vigueur vingt-quatre mois après le 31/12/2023, soit le 01/01/2026 (art. 6 et art. 153).',
      'L’IS frappe les sociétés et autres personnes morales ; l’IRPP frappe les personnes physiques : salaires, revenus des capitaux mobiliers, plus-values, BIC, BNC, bénéfices agricoles (art. 58). Les revenus locatifs relèvent des provinces.',
      'Abrogation notamment des titres II et IV de l’O.-L. 69/009 (art. 152) : IBP, IPR et IM ne s’appliquent plus qu’aux exercices antérieurs à 2026.',
      'Les procédures de la Loi n° 004/2003 s’appliquent (art. 151).',
    ], sources: [{ doc: 'LOI23052', loc: 'p. 8', art: 'art. 6' }, { doc: 'LOI23053', loc: 'p. 26, 44', art: 'art. 58, 151 à 153' }] },
  { id: 'r26.is', theme: 'Réforme 2026 : IS et IRPP', titre: 'IS : calcul, minimum, acomptes, déclaration',
    points: [
      'Bénéfice net imposable = résultat de l’ensemble des activités, sous réserve des règles fiscales (art. 9) ; charges déductibles à quatre conditions (art. 20).',
      'Limites : intérêts d’associés au taux BCC + 2 points (art. 40) ; intérêts aux entités liées ≤ 15 % du résultat retraité (art. 42) ; redevances aux entités liées ≤ 3,5 % du CA HT (art. 43) ; dons ≤ 0,5 % du CA avec relevé joint et résultat positif (art. 44) ; cadeaux ≤ 2 ‰ du CA HT, représentation 60 %, communication 50 % (internet 100 %) (art. 49).',
      'Pertes reportables jusqu’au troisième exercice qui suit l’exercice déficitaire, sans plafond en pourcentage (art. 51).',
      'Taux : 30 % (art. 56). Minimum : 1 % du CA déclaré (art. 57). Arrondi à la centaine de FC (art. 150).',
      'Acomptes : 30 %, 30 % et 20 % de l’impôt de l’exercice précédent augmenté des suppléments, au plus tard le 25 juillet, le 25 septembre et le 25 novembre ; solde au dépôt (art. 57 bis Loi 004/2003, modifié par l’art. 31 LF n° 25/060). Jour non ouvrable : report au premier jour ouvrable suivant (art. 110 bis).',
      'Déclaration au plus tard le 30 avril N+1 (art. 12), avec bilan, compte de résultat, TFT, variation des capitaux propres, notes annexes, contreseing du conseil ou comptable, relevé des ventes aux commerçants et fabricants (art. 13) ; états financiers certifiés par un expert-comptable ONEC (art. 14).',
    ], sources: [{ doc: 'LOI23053', loc: 'p. 14 à 26' }, { doc: 'LOI23052', loc: 'p. 4 à 7' }, { doc: 'CI2023', loc: 'p. 427', art: 'art. 14' }, { doc: 'LF25060', loc: 'p. 18', art: 'art. 31' }, { doc: 'DEPLIANT_IS' }] },
  { id: 'r26.irpp', theme: 'Réforme 2026 : IS et IRPP', titre: 'IRPP : barème, retenues, régimes',
    points: [
      'Barème sur le revenu net global arrondi au millier inférieur : 3 % jusqu’à 1 944 000 FC, 15 % jusqu’à 21 600 000, 30 % jusqu’à 43 200 000, 40 % au-delà ; impôt plafonné à 30 % du revenu imposable (art. 118).',
      'Réduction de 2 % par personne à charge, maximum 9, non accordée sur l’impôt afférent à la partie du revenu au-delà de la 3e tranche (art. 123).',
      'Salaires : retenue mensuelle par l’employeur (art. 119), versée avec une déclaration au plus tard le 15 du mois suivant, même « Néant » (art. 18). Logement exonéré jusqu’à 30 % ; transport au tarif local (art. 69).',
      'Revenus des capitaux mobiliers et plus-values : retenue de 20 % (art. 120), versée au 15 du mois suivant (art. 18 bis et 18 ter).',
      'Minimum : 1 % du CA pour les BIC, BNC et bénéfices agricoles, sauf micro-entreprises (art. 122).',
      'Micro-entreprise : CA HT ≤ 25 000 000 FC (art. 107), forfait fixé par arrêté (art. 128). Petite entreprise : 25 000 001 à 300 000 000 FC (art. 109), 1 % (vente) ou 2 % (services) du CA (art. 127), payé 60 % au 31 janvier et 40 % au 30 avril (art. 57 quater). Au-delà : régime réel (art. 112).',
    ], sources: [{ doc: 'LOI23053', loc: 'p. 29 à 41' }, { doc: 'LOI23052', loc: 'p. 5 à 7' }] },
  { id: 'r26.prelev', theme: 'Réforme 2026 : IS et IRPP', titre: 'Prélèvements non-résidents et expatriés',
    points: [
      'Prestataires de services non-résidents : 14 % du montant brut des factures, retenu à la source par le bénéficiaire des services (art. 144) ; déclaration et paiement au 15 du mois qui suit le paiement des factures (art. 22 bis).',
      'Personnel expatrié : prélèvement exceptionnel de 25 % du montant brut des rémunérations (art. 148), versé dans les quinze jours du mois suivant (art. 19).',
    ], sources: [{ doc: 'LOI23053', loc: 'p. 43', art: 'art. 144 et 148' }, { doc: 'LOI23052', loc: 'p. 5', art: 'art. 19 et 22 bis' }] },
  // ------------------------------------------------------------------ TEXTES 2026 (LF 25/060, LFR 26/032)
  { id: 't26.vigueur', theme: 'Textes 2026 : LF n° 25/060 et LFR n° 26/032', titre: 'Entrée en vigueur et portée',
    points: [
      'LF n° 25/060 du 29/12/2025 pour l’exercice 2026 : en vigueur le 1er janvier 2026 (art. 88). Ses mesures fiscales modifient la Loi 004/2003, l’O.-L. 10/001 (TVA) et la Loi 23/053 (art. 16).',
      'LFR n° 26/032 du 07/08/2026 : en vigueur à la date de sa promulgation (art. 51), soit le 07/08/2026 (date de signature) ; publiée au Journal officiel n° spécial du 17/08/2026. Les dispositions de la LF n° 25/060 non modifiées restent en vigueur (art. 49).',
      'L’application retient le 07/08/2026 comme date d’effet de la LFR : une opération du 1er au 6 août 2026 reste soumise à la rédaction de la LF n° 25/060.',
    ], sources: [{ doc: 'LF25060', loc: 'p. 7, 44', art: 'art. 16 et 88' }, { doc: 'LFR26032', loc: 'col. 29', art: 'art. 49 et 51' }] },
  { id: 't26.tva', theme: 'Textes 2026 : LF n° 25/060 et LFR n° 26/032', titre: 'TVA : taux réduits, taux zéro, base',
    points: [
      'Taux normal : 16 % pour toutes les opérations imposables sauf celles soumises aux taux réduits ou au taux zéro (art. 35 O.-L. 10/001).',
      'Du 01/01 au 06/08/2026 (art. 46 LF n° 25/060) : 1 % sur 24 produits (viandes, poissons, riz, sucre, préparations de lait, lait concentré, eaux de table, sel iodé, savons de ménage, allumettes), sur les matières premières de l’industrie locale, les produits agricoles bruts et intrants de l’agro-industrie, les intrants du ciment et la construction des projets publics d’intérêt national ; 5 % sur les billets d’avion du trafic national.',
      'À partir du 07/08/2026 (art. 13 LFR n° 26/032) : 8 % sur 23 produits listés ; 5 % sur les billets d’avion nationaux et sur les intrants et la vente du ciment ; 1 % sur les acquisitions locales de matières premières (cuivre, étain, plomb, aluminium, zinc, tantale), les intrants du raffinage de l’huile de palme et les huiles raffinées locales, la construction des projets publics. Le 1 % est soumis à un contingentement fixé par arrêté (non lu).',
      'Taux 0 % : exportations et opérations assimilées (depuis le 01/01/2026).',
      'Base : à partir du 07/08/2026, elle comprend les impôts, droits et taxes, y compris les droits d’accises, sauf la TVA elle-même (art. 28 pt 5, art. 12 LFR).',
      'Non déductible : la TVA d’une facture émise par une personne introuvable à l’adresse communiquée, ou portant une adresse introuvable (art. 42 pt 4, art. 47 LF). Facture normalisée obligatoire (art. 23 Loi 004/2003, art. 24 LF).',
      'Déclaration mensuelle au plus tard le 15 du mois suivant, en double exemplaire, avec paiement, même « Néant » ; les livraisons et prestations à soi-même sont aussi déclarées (art. 60, art. 48 LF).',
    ], sources: [{ doc: 'LF25060', loc: 'p. 10, 23 à 27', art: 'art. 24, 46 à 48' }, { doc: 'LFR26032', loc: 'col. 11 à 15', art: 'art. 12 et 13' }] },
  { id: 't26.rcmnr', theme: 'Textes 2026 : LF n° 25/060 et LFR n° 26/032', titre: 'Prélèvement de 20 % sur les revenus versés aux non-résidents',
    points: [
      'Depuis le 01/01/2026 : prélèvement sur les revenus des capitaux mobiliers versés par des sociétés établies en RDC à des personnes situées à l’étranger ; base = montant brut payé ou mis à disposition ; taux 20 % ; dû au paiement et retenu à la source par la société qui paie (art. 149 bis à 149 quinquies Loi 23/053, art. 40 à 44 LF).',
      'Déclaration accompagnée du paiement au plus tard le 15 du mois qui suit le paiement ou la mise à disposition, au service gestionnaire de la société (art. 22 quater Loi 004/2003, art. 39 LF).',
      'Depuis le 07/08/2026 : le prélèvement vise aussi les « autres revenus passifs » (art. 14 à 18 LFR) : dividendes, intérêts, redevances et royalties, licences, savoir-faire, assistance technique et services techniques spécialisés, location d’équipements hors activité exercée directement en RDC, autres revenus analogues (art. 149 sexies).',
      'Celui qui n’a pas retenu, ou a retenu insuffisamment, est personnellement redevable de la retenue et des pénalités (art. 96 bis Loi 004/2003, art. 35 LF).',
      'Revenus de capitaux mobiliers imposables (art. 72 Loi 23/053, art. 19 LFR) : produits des actions et parts ; revenus des obligations, sauf les Eurobonds du Gouvernement ; créances, dépôts, cautionnements et comptes courants ; bons de caisse ; intérêts des comptes d’épargne.',
    ], sources: [{ doc: 'LF25060', loc: 'p. 20 à 23', art: 'art. 35, 39 à 44' }, { doc: 'LFR26032', loc: 'col. 15 à 18', art: 'art. 14 à 19' }] },
  { id: 't26.proc', theme: 'Textes 2026 : LF n° 25/060 et LFR n° 26/032', titre: 'Procédures, obligations et amendes',
    points: [
      'Acomptes IS/IRPP au plus tard le 25 juillet, le 25 septembre et le 25 novembre (art. 57 bis, art. 31 LF).',
      'Correction spontanée d’une déclaration souscrite à l’échéance par un contribuable de bonne foi : seuls les intérêts de retard sont appliqués, par AMR (art. 22 quater, art. 23 LF).',
      'Procès-verbal de l’AGO approuvant les états financiers certifiés : dépôt dans les dix jours (art. 13 bis, art. 19 LF). Déclaration annuelle des salaires avec fiches individuelles au plus tard le 31 mars (art. 22 ter, art. 22 LF).',
      'Prix de transfert : documentation (fichier principal et fichier local) si CA HT ou actif brut ≥ 10 milliards FC, à présenter dès la première intervention ; mise en demeure de cinq jours (art. 24 bis, art. 25 LF). Déclaration annuelle électronique dans le délai de la déclaration IS (art. 24 ter, art. 26 LF).',
      'Amendes (art. 93 bis, art. 34 LF) : 400 000 FC (déclaration tardive d’un exonéré, d’opérations exonérées ou « Néant ») ; 3 000 000 FC (déclaration IS créditrice régularisée après mise en demeure) ; 150 000 000 FC (pays par pays) ; 2 % des transactions, au moins 100 000 000 FC par exercice (documentation non produite après mise en demeure) ; 100 000 000 FC (déclaration annuelle des prix de transfert). Astreinte de 10 000 000 FC par jour (art. 92 bis, art. 33 LF).',
      'Comptabilité informatisée : tests sur le matériel et copie des fichiers des écritures comptables sous forme dématérialisée remise lors de la vérification (art. 34 Loi 004/2003, art. 11 LFR ; modalités par arrêté).',
      'La saisine de la Commission nationale de médiation fiscale suspend les délais de recours devant les cours et tribunaux (art. 108 ter, art. 37 LF).',
    ], sources: [{ doc: 'LF25060', loc: 'p. 8 à 21', art: 'art. 18 à 37' }, { doc: 'LFR26032', loc: 'col. 10-11', art: 'art. 11' }] },
  // ------------------------------------------------------------------ TYPES DE CONTRÔLE
  { id: 'ctl.formel', theme: 'Types de contrôle', titre: 'Contrôle formel',
    points: [
      'Examen rapide de la forme de la déclaration et des erreurs matérielles, sans entrer sur le fond.',
      'Acceptation de la déclaration = édition du récépissé ; invitation à corriger les erreurs matérielles ou à compléter les mentions omises ; sélection des dossiers à examiner en contrôle sur pièces.',
      'Pour les impôts indirects, il est en grande partie informatisé.',
    ], sources: [{ doc: 'NOTIONS', loc: 'diapo 6', art: 'art. 3 Loi 004/2003' }] },
  { id: 'ctl.csp', theme: 'Types de contrôle', titre: 'Contrôle sur pièces (CSP)',
    points: [
      'Contrôle du bureau visant à relever les erreurs, insuffisances, omissions ou dissimulations et à rechercher la cohérence de l’ensemble du dossier fiscal.',
      'Conséquences : classement sans suite, rectification des bases déclarées, ou sélection pour le contrôle sur place.',
      'La loi ne limite pas le nombre de CSP sur une période.',
      'Pour l’IBP, le CSP est mené par le vérificateur chargé du contrôle sur place et sert à définir le programme d’intervention (NS 101).',
    ], sources: [{ doc: 'NOTIONS', loc: 'diapo 7', art: 'art. 25 et 26 Loi 004/2003' }, { doc: 'NS101', loc: '§ 1.1.1' }] },
  { id: 'ctl.general', theme: 'Types de contrôle', titre: 'Vérification générale',
    points: [
      '« La vérification générale porte sur tous les impôts et taxes sur toute la période non prescrite. »',
      'Sauf exceptions de l’article 45, elle est unique pour une période donnée.',
      'Lorsqu’on contrôle une période supérieure à un exercice fiscal, il faut vérifier tous les impôts.',
    ], sources: [{ doc: 'NOTIONS', loc: 'diapo 10', art: 'art. 28 Loi 004/2003' }] },
  { id: 'ctl.ponctuel', theme: 'Types de contrôle', titre: 'Vérification ponctuelle',
    points: [
      'Contrôle d’un seul impôt sur une période inférieure à un exercice fiscal ; même déroulement que la vérification générale, sauf l’objet et la période.',
      'Concerne principalement les impôts indirects à période mensuelle (IPR-IERE, TVA, IM).',
      'L’IBP ne peut normalement pas faire l’objet d’un contrôle ponctuel.',
      'Peut être renouvelée plusieurs fois au 1er degré.',
      'Cas de programmation (NS 101) : reports récurrents de crédits d’impôt ou de TVA ; fournisseurs/clients non immatriculés ; déclarations TVA mensuelles de montant identique ; absence récurrente de TVA déductible ; fluctuations anormales des effectifs et masses salariales ; écarts entre expatriés/nationaux recoupés et déclarés ; avantages en nature non déclarés à l’IPR mais repris à l’état récapitulatif annuel ; niveau élevé des exonérations ; paiements élevés via licences RC et IS ; partage de l’avoir social ; partage de dividendes, parts d’associés non actifs, tantièmes ; écarts entre éléments mensuels déclarés et recoupements.',
    ], sources: [{ doc: 'NOTIONS', loc: 'diapo 9', art: 'art. 28 Loi 004/2003' }, { doc: 'NS101', loc: '§ 1.3.1' }] },
  { id: 'ctl.inopine', theme: 'Types de contrôle', titre: 'Vérification inopinée',
    points: [
      '« Lorsque les intérêts du Trésor risquent d’être compromis, l’Administration des Impôts peut procéder sans délai à une vérification inopinée. »',
      'Ce n’est pas un contrôle à part entière : c’est une option du contrôle sur place ; elle permet de déroger au délai de 8 jours.',
      'L’avis de vérification est remis en mains propres lors de la première intervention.',
      'Opérations limitées à des constatations matérielles (inventaires, relevés de prix, existence des pièces comptables obligatoires) ; procès-verbal de constat contresigné.',
      'L’ordre de vérification précise l’impôt, la nature des opérations et la période à contrôler, qui ne doit pas dépasser trois mois (NS 101).',
      'Ne peut aucunement être transformée en vérification générale ; aucun examen critique de la comptabilité ni visa sur les livres.',
      'Clôture : avis de confirmation, classement sans suite, avis de redressement ou taxation d’office (NS 101, § 1.3.2.5).',
      'Le corrigé série A précise que le contribuable conserve le droit de se faire assister d’un conseil ; il ne bénéficie pas du délai de 8 jours.',
    ], sources: [{ doc: 'NOTIONS', loc: 'diapo 11', art: 'art. 31 Loi 004/2003' }, { doc: 'NS101', loc: '§ 1.3.2' }] },
  { id: 'ctl.degres', theme: 'Types de contrôle', titre: 'Contrôle au 1er degré et contre-vérification (2nd degré)',
    points: [
      '1er degré : contrôle ordinaire (sur pièces et sur place). Un exercice déjà contrôlé ne peut plus être vérifié au 1er degré ; la vérification générale est unique au 1er degré.',
      '2nd degré (contre-vérification) : exception, uniquement dans les 2 conditions strictes de l’article 45 — agissements frauduleux révélés dans une instance sanctionnée par une décision judiciaire, ou à la suite d’une enquête destinée à établir la réalité des faits dénoncés.',
      'La contre-vérification ne se répète pas : un exercice contre-vérifié est verrouillé.',
    ], sources: [{ doc: 'NOTIONS', loc: 'diapos 12-13', art: 'art. 45 Loi 004/2003' }, { doc: 'NS0025' }] },
  // ------------------------------------------------------------------ PROCÉDURE
  { id: 'proc.ordre', theme: 'Procédure du contrôle sur place', titre: 'Ordre de vérification et avis de vérification',
    points: [
      'L’ordre de mission (vérification ou contre-vérification) est signé par l’autorité compétente ; il désigne les agents (noms, post-nom, matricule, grade), le contribuable, l’objet et la durée de la mission.',
      'Si l’ordre n’explicite pas les impôts et périodes, il concerne tous les impôts et tous les exercices non contrôlés.',
      'L’avis de vérification est adressé au moins 8 jours avant la première intervention ; il informe du droit de se faire assister d’un conseil, sous peine de nullité.',
      'Demande motivée de report : dans les 48 heures de la réception de l’avis ; report de 15 jours au maximum.',
      'L’intervention commence par une prise de contact et la visite des installations ; le contrôle s’exerce en principe au siège et pendant les heures de service.',
    ], sources: [{ doc: 'JJL' }, { doc: 'NS101', loc: '§ 1.2.1.3.1' }] },
  { id: 'proc.modules', theme: 'Procédure du contrôle sur place', titre: 'Approche modulaire et clôture de la mission',
    points: [
      'La vérification est menée suivant l’approche modulaire : objectifs classés par groupes d’opérations (ventes et créances, valeurs d’exploitation, dettes et charges, personnel, investissements, financières, trésorerie, portefeuille-titres, capitaux propres, régularisations, transactions avec sociétés apparentées à l’étranger, HAO).',
      'Recherches : contrôle arithmétique, des pièces justificatives, des existants, prix de pleine concurrence pour les transactions intra-groupe.',
      'Clôture : rapport de vérification avalisé par le Chef de brigade, accompagné du projet de notification motivé, du programme de contrôle, du rapport de CSP et des feuilles de travail normalisées.',
      'Contrôle-qualité préalable pour certains dossiers à forts enjeux (suppléments élevés, déficits récurrents non confirmés, droits courants ou CA élevés).',
    ], sources: [{ doc: 'NS101', loc: '§ 1.2.1.2.2, 1.2.1.3.2, 1.2.1.3.3, II.2' }] },
  { id: 'proc.selection', theme: 'Procédure du contrôle sur place', titre: 'Critères de sélection des dossiers (NS 101)',
    points: [
      'Incohérences avérées entre éléments déclarés et recoupements ; déclarations IBP déficitaires récurrentes non confirmées ; crédit d’impôt important ; absence de vérification sur quatre ans ; secteur à risque avec incohérences ; membres de GIE ; CA inférieur au seuil de compétence ; suppléments importants notifiés à l’exercice précédent.',
      'Les contribuables non repris sur les listes validées par le Directeur Général ne doivent pas faire l’objet de contrôle.',
    ], sources: [{ doc: 'NS101', loc: '§ 1.1.2' }] },
  { id: 'proc.contradictoire', theme: 'Procédure de redressement', titre: 'Procédure contradictoire (art. 37)',
    points: [
      'L’avis de redressement mentionne que le contribuable dispose de 20 jours pour faire connaître son acceptation ou ses observations motivées (art. 37).',
      'En cas d’observations dans les 20 jours, l’Administration est tenue d’y faire suite (réponse aux observations / avis rectificatif).',
      'Lorsque les observations ne sont pas motivées et que les suppléments sont totalement maintenus, l’Administration établit une réponse aux observations du contribuable (corrigé série A).',
      'Passé le délai, les impositions sont mises en recouvrement (annexe 1 et corrigé série D).',
    ], sources: [{ doc: 'JJL' }, { doc: 'ANX1' }, { doc: 'ANX2' }, { doc: 'SERIE_A' }] },
  { id: 'proc.office', theme: 'Procédure de redressement', titre: 'Taxation d’office (art. 41 et 42)',
    points: [
      'Cinq situations limitativement énumérées (art. 41) : 1° absence de déclaration (ou dépôt tardif) ; 2° absence de comptabilité ; 3° défaut de remise des pièces, renseignements ou réponses dans les délais ; 4° rejet d’une comptabilité irrégulière ou non probante ; 5° opposition à contrôle fiscal.',
      'Procédure en principe unilatérale : avis de taxation d’office (art. 42) ; pas de délai de l’article 37.',
      'Le redevable conserve le droit de réclamer après réception de l’avis de mise en recouvrement.',
    ], sources: [{ doc: 'JJL' }, { doc: 'SERIE_D', loc: 'motivation de la procédure (IM taxé d’office, art. 41)' }] },
  { id: 'proc.rappel', theme: 'Procédure de redressement', titre: 'Délai de reprise (droit de rappel) et prescription',
    points: [
      'Le droit de rappel a été réduit de dix à cinq ans ; la prescription (recouvrement) de trente à quinze ans.',
      'Le contrôle (sur pièces ou sur place) ne peut s’exercer que dans le délai de reprise.',
      'La prescription du recouvrement est interrompue par tout acte de poursuite (mise en demeure, commandement…) ; une nouvelle prescription court après le dernier acte interruptif.',
    ], sources: [{ doc: 'JJL' }] },
  // ------------------------------------------------------------------ PÉNALITÉS
  { id: 'pen.assiette', theme: 'Pénalités', titre: 'Pénalités d’assiette (art. 89)',
    points: [
      'Procédure contradictoire : 20 % ; 40 % en récidive. Taxation d’office : 50 % ; 100 % en récidive.',
      'Récidive : infraction déjà sanctionnée dans un délai de 2 ans pour les impôts annuels et de 6 mois pour les impôts mensuels.',
      'Formule : principal dû × (réintégrations en 1re infraction / total des réintégrations) × taux.',
    ], sources: [{ doc: 'AVIS', loc: 'diapo 20', art: 'art. 89 Loi 004/2003' }, { doc: 'ANX1', loc: 'champs 29 à 40' }] },
  { id: 'pen.interets', theme: 'Pénalités', titre: 'Intérêt de retard (art. 89) et intérêt moratoire (art. 91)',
    points: [
      'Intérêt de retard d’assiette : 2 % par mois, plafonné à 50 % ; du 1er jour du mois qui suit celui où l’impôt devait être déclaré et payé, au dernier jour du mois de notification du dernier acte de procédure.',
      'Corrigé série D : IBP 2020 (échéance avril 2021) → 1er mai 2021 au 31 août 2022 = 16 mois = 32 % ; IM et TVA → 1er février 2021 au 31 août 2022 = 19 mois = 38 %.',
      'Majoration de recouvrement (art. 91, mod. LF n° 20/020) : 2 % par mois des droits dus, du 1er jour du mois au cours duquel l’impôt aurait dû être payé jusqu’au mois du paiement effectif, tout mois commencé étant compté. Les modèles d’avis (annexes 1 et 2) impriment encore 4 % (texte antérieur).',
      'Répartition : Trésor = principal + 50 % des pénalités ; DGI (prime de contentieux) = 50 % des pénalités.',
    ], sources: [{ doc: 'CI2023', loc: 'p. 466-467', art: 'art. 89 et 91 Loi 004/2003' }, { doc: 'AVIS', loc: 'diapo 21' }, { doc: 'SERIE_D' }, { doc: 'ANX1', art: 'art. 91' }] },
  // ------------------------------------------------------------------ CONTENTIEUX
  { id: 'ctx.reclamation', theme: 'Contentieux de l’imposition', titre: 'Réclamation',
    points: [
      'Phase administrative préalable et obligatoire ; la réclamation doit être écrite et motivée, déposée auprès du Directeur ou Chef de service compétent ; un accusé de réception numéroté est délivré.',
      'Délai (art. 104, mod. LF n° 20/020) : sous peine de déchéance, trois mois à partir de la date de la déclaration ou de la réception de l’Avis de mise en recouvrement. Le « 6 mois » du cours JJL reprend un texte antérieur.',
      'La réclamation ne suspend pas l’exigibilité de l’impôt (art. 110), sauf sursis de recouvrement accordé.',
      'Si le redevable ne fournit pas les renseignements demandés pendant plus de 20 jours, sa réclamation est rejetée.',
      'Computation (art. 110 bis) : départ le 1er jour ouvrable suivant l’accusé de réception ; prorogation si le dernier jour est non ouvrable.',
      'Décision (art. 105) : notifiée dans les trois mois de la réception de la réclamation ; l’absence de décision vaut rejet.',
      'Dégrèvement : décision du Directeur Général au-delà de 500 000 000 FC ; Directeur urbain ou provincial entre 50 000 000 et 500 000 000 FC (Centres des impôts) (JJL).',
    ], sources: [{ doc: 'CI2023', loc: 'p. 473-478', art: 'art. 104, 105, 110, 110 bis Loi 004/2003' }, { doc: 'JJL' }, { doc: 'CTX' }] },
  { id: 'ctx.sursis', theme: 'Contentieux de l’imposition', titre: 'Sursis de recouvrement',
    points: [
      'Accordé à la demande du redevable lorsque la réclamation porte sur un supplément d’impôt.',
      'Fraction à verser (art. 110) : un dixième du supplément d’impôt contesté. Le « cinquième » du cours Avis de redressement reprend un texte antérieur.',
      'Ne s’applique pas aux taxations d’office, sauf réexamen (art. 109 bis) où il est de plein droit.',
      'Ne dispense pas des pénalités en cas de rejet ; les intérêts sont maintenus (Instruction du contentieux).',
    ], sources: [{ doc: 'CI2023', loc: 'p. 477', art: 'art. 110 Loi 004/2003' }, { doc: 'JJL' }, { doc: 'CTX' }] },
  { id: 'ctx.recours', theme: 'Contentieux de l’imposition', titre: 'Recours juridictionnel et réexamen',
    points: [
      'Recours devant la Cour d’appel (art. 108) dans les 6 mois de la notification de la décision, ou de l’expiration du délai de décision ; copie intégrale du dossier de réclamation ; aucun moyen nouveau.',
      'Seules les pièces produites lors de la réclamation peuvent être invoquées devant le juge.',
      'Réexamen (art. 109 bis) : en cas d’erreur sur le fondement légal, le Ministre des Finances autorise le réexamen ; l’Administration dispose de 3 mois pour notifier sa nouvelle décision.',
      'Dégrèvement d’office : erreur matérielle ou double emploi, même après expiration du délai de réclamation.',
    ], sources: [{ doc: 'JJL' }, { doc: 'CTX', art: 'art. 108, 109 bis' }] },
  // ------------------------------------------------------------------ RECOUVREMENT
  { id: 'rec.amr', theme: 'Recouvrement', titre: 'Recouvrement spontané et avis de mise en recouvrement',
    points: [
      'Impôts déclarés : payés au dépôt de la déclaration (art. 57) ; à défaut, mise en demeure de payer sous 8 jours.',
      'Suppléments établis par l’Administration : avis de mise en recouvrement (AMR) signé par le Receveur, mentionnant l’identification, la nature de l’impôt, la base, le principal, les pénalités et le délai de paiement.',
      'Paiement dans les 15 jours de la réception de l’AMR, sous peine de recouvrement forcé.',
    ], sources: [{ doc: 'JJL', loc: 'procédures de recouvrement', art: 'art. 57 et s. Loi 004/2003' }] },
  { id: 'rec.force', theme: 'Recouvrement', titre: 'Recouvrement forcé et actes de l’huissier',
    points: [
      'À défaut de paiement de l’AMR dans les 15 jours ou dans les 8 jours de la mise en demeure : poursuites.',
      'Commandement de payer dans les 8 jours ; puis avis à tiers détenteur, saisies (procès-verbal de saisie), récolement, carence, fermeture d’établissement (art. 66).',
      'Vente : au moins 8 jours après la signification du procès-verbal de saisie.',
      'Contestation des poursuites : voir cours Contentieux du recouvrement (art. 72).',
    ], sources: [{ doc: 'JJL' }, { doc: 'HUISSIER', art: 'art. 66' }, { doc: 'CTX_RECOUV', art: 'art. 72' }] },
  // ------------------------------------------------------------------ CHARGES
  { id: 'chg.43bis', theme: 'Charges et prix de transfert', titre: 'Rémunérations de services versées à une entité étrangère liée (art. 43 bis ICR)',
    points: [
      'Admises en charges à la triple condition : 1° réalité du service clairement démontrée ; 2° service ne pouvant être rendu en RDC ; 3° rémunération correspondant à la valeur réelle du service.',
      'Art. 31 bis al. 1 : pour les sociétés dépendantes (ou contrôlant) d’entreprises hors RDC, les paiements assimilables à des actes anormaux de gestion sont des transferts de bénéfices imposables à l’IBP.',
      'Art. 31 bis al. 5 : intérêts payés à l’étranger aux associés ou personnes liées déductibles seulement si le principal est remboursé dans les cinq ans et si le taux ne dépasse pas le taux moyen interbancaire international du mois de versement.',
      'Sociétés de droit étranger (art. 72 et 73 ICR) : frais du siège à l’étranger et frais sans lien avec l’établissement congolais non déductibles.',
    ], sources: [{ doc: 'SP1', loc: 'diapos 84-86' }, { doc: 'SP2', loc: 'diapo 47' }] },
  { id: 'pt.delimitation', theme: 'Charges et prix de transfert', titre: 'Prix de transfert : délimitation de la transaction (5 étapes)',
    points: [
      '1) identifier les dispositions contractuelles de la transaction ;',
      '2) réaliser une analyse fonctionnelle des parties (fonctions exercées, risques encourus, actifs corporels et incorporels utilisés) ;',
      '3) déterminer les caractéristiques du produit ou service ;',
      '4) analyser les circonstances économiques des parties et du marché ;',
      '5) étudier la stratégie générale des parties.',
      'L’analyse fonctionnelle est au cœur du processus et détermine le choix de la méthode ; une analyse SWOT (forces, faiblesses, opportunités, menaces) est recommandée.',
    ], sources: [{ doc: 'PT', loc: 'I et II' }] },
  { id: 'pt.methodes', theme: 'Charges et prix de transfert', titre: 'Prix de transfert : méthodes (OCDE)',
    points: [
      'Prix comparable sur le marché libre ; coût majoré ; prix de revente ; méthode transactionnelle de la marge nette (MTMN) ; partage des bénéfices.',
      'Le contribuable sélectionne la méthode la plus appropriée à sa situation ; les méthodes traditionnelles sont privilégiées lorsqu’elles permettent de déterminer le prix de pleine concurrence sans équivoque.',
    ], sources: [{ doc: 'PT', loc: 'III' }] },
  // ------------------------------------------------------------------ INFORMATIQUE
  { id: 'info.art34', theme: 'Comptabilité informatisée', titre: 'Vérification de comptabilité informatisée (art. 34)',
    points: [
      '« Lorsque la comptabilité est tenue au moyen des systèmes informatisés, l’Administration des Impôts est habilitée à des tests sur le matériel informatique utilisé et à vérifier notamment : le système d’exploitation comptable ; l’ensemble des informations, données et traitements qui concourent […] à la formation des résultats comptables ou fiscaux et à l’élaboration des documents rendus obligatoires par la loi ; la documentation relative aux analyses, à la programmation et à l’exécution des traitements. »',
      'La comptabilité peut être tenue au sein de l’entreprise ou sous-traitée ; locale ou délocalisée.',
      'Lecture de la balance (6 colonnes) : test de validation des sommes, test de cohérence, interprétation des écarts.',
      'Le compte 580 « virements internes » n’est utilisé qu’avec plusieurs journaux auxiliaires et est soldé après l’écriture.',
    ], sources: [{ doc: 'INFO', loc: 'diapos 10-21' }, { doc: 'AUOHC', art: 'art. 19' }] },
];

export interface CritereCSP { id: string; texte: string; source: Source }
