// Catalogue des documents fournis par l'utilisateur. Chaque règle de l'application
// renvoie à l'un de ces documents (clé) avec la page / diapositive / l'article.
export interface DocRef {
  id: string;
  titre: string;
  nature: string;
}

export const DOCS: Record<string, DocRef> = {
  NOTIONS: { id: 'NOTIONS', titre: 'Notions de contrôle fiscal (pptx)', nature: 'Cours ENF' },
  CSP: { id: 'CSP', titre: 'Contrôle sur pièces (pptx)', nature: 'Cours ENF' },
  SP1: { id: 'SP1', titre: 'Contrôle sur place 1 – chap. 1 à 5 (pptx)', nature: 'Cours ENF' },
  SP2: { id: 'SP2', titre: 'Contrôle sur place 2 – chap. 6 à 11 (pptx)', nature: 'Cours ENF' },
  AVIS: { id: 'AVIS', titre: 'Avis de redressement – chap. 12 (pptx)', nature: 'Cours ENF' },
  ANX1: { id: 'ANX1', titre: 'Annexe 1 – Avis de redressement type (PDF)', nature: 'Modèle DGI' },
  ANX2: { id: 'ANX2', titre: 'Annexe 2 – Avis rectificatif type (PDF)', nature: 'Modèle DGI' },
  AUOHC: { id: 'AUOHC', titre: 'Acte uniforme OHADA relatif au droit comptable et à l’information financière', nature: 'Texte OHADA' },
  PT: { id: 'PT', titre: 'Cours Prix de transfert II (PDF)', nature: 'Cours ENF' },
  GUIDE_SP: { id: 'GUIDE_SP', titre: 'Guide du contrôle sur place (éd. 114 p.)', nature: 'Guide DGI' },
  GUIDE_SP85: { id: 'GUIDE_SP85', titre: 'Guide du contrôle sur place (éd. 85 p.)', nature: 'Guide DGI' },
  GUIDE_CSP: { id: 'GUIDE_CSP', titre: 'Guide du contrôle sur pièces (52 p.)', nature: 'Guide DGI' },
  CTX: { id: 'CTX', titre: 'Instruction du contentieux (105 p.)', nature: 'Cours / instruction' },
  RECOUV: { id: 'RECOUV', titre: 'Cours de recouvrement (Prof. Mbambu, 176 p.)', nature: 'Cours ENF' },
  CTX_RECOUV: { id: 'CTX_RECOUV', titre: 'Contentieux du recouvrement (Mbambu, 23 p.)', nature: 'Cours ENF' },
  HUISSIER: { id: 'HUISSIER', titre: 'Actes établis par l’huissier du Trésor (16 p.)', nature: 'Cours ENF' },
  NS101: { id: 'NS101', titre: 'Note de service n° 101 du 20/05/2016 – organisation des opérations de vérification', nature: 'Note de service DGI' },
  NS0025: { id: 'NS0025', titre: 'Note de service n° 0025 – missions de contre-vérification', nature: 'Note de service DGI' },
  NS093: { id: 'NS093', titre: 'Note de service NS-093 du 03/08/2020 – orientation du contrôle fiscal', nature: 'Note de service DGI' },
  JJL: { id: 'JJL', titre: 'Procédures fiscales (Prof. JJL, 49 p.)', nature: 'Cours ENF' },
  KABWA_IS: { id: 'KABWA_IS', titre: 'Module de formation DGI – Impôt sur les sociétés (Loi n° 23/053), 100 p.', nature: 'Support de formation (le Journal officiel prévaut)' },
  KABWA_IRPP: { id: 'KABWA_IRPP', titre: 'Module de formation DGI – Impôt sur le revenu des personnes physiques (Loi n° 23/053), 89 p.', nature: 'Support de formation (le Journal officiel prévaut)' },
  ISIRPP: { id: 'ISIRPP', titre: 'Notions essentielles IS-IRPP – Loi n° 23/053 du 30/11/2023 (DGI, www.dgi.gouv.cd, 8 p.)', nature: 'Document DGI' },
  DF2024: { id: 'DF2024', titre: 'Rapport sur les dépenses fiscales 2024 – annexé à la LF n° 25/060 (Tome I Recettes, partie V)', nature: 'Document budgétaire officiel' },
  PLF2027: { id: 'PLF2027', titre: 'Projet de loi de finances 2027, document n° 1 (ministère du Budget, septembre 2026, 105 p.)', nature: 'Projet de loi, pas encore en vigueur : jamais utilisé dans les calculs de dossier' },
  SENAT23: { id: 'SENAT23', titre: 'Loi relative à l’IS et à l’IRPP – version adoptée par le Sénat (novembre 2023, 65 p.) : sert uniquement à comparer avec le JO', nature: 'Texte parlementaire (non promulgué)' },
  SERIE_A: { id: 'SERIE_A', titre: 'Corrigé exercices série A (Ewango)', nature: 'Exercice corrigé ENF' },
  SERIE_C: { id: 'SERIE_C', titre: 'Résolution exercice série C – IPR (ENF 2023), onglet BAREME IPR', nature: 'Exercice corrigé ENF' },
  SERIE_D: { id: 'SERIE_D', titre: 'Corrigé série D (avis de redressement complet)', nature: 'Exercice corrigé ENF' },
  FORM_IBP: { id: 'FORM_IBP', titre: 'Formulaire de déclaration IBP (modèle imprimé DGI)', nature: 'Formulaire DGI' },
  FORM_TVA: { id: 'FORM_TVA', titre: 'Formulaire de déclaration mensuelle TVA (modèle DGI)', nature: 'Formulaire DGI' },
  FORM_DMU: { id: 'FORM_DMU', titre: 'Déclaration mensuelle unique IPR/IERE/ONEM/INPP/CNSS (modèle)', nature: 'Formulaire' },
  INFO: { id: 'INFO', titre: 'Vérification de comptabilité informatisée (ENF, 74 diapositives)', nature: 'Cours ENF' },
  DG: { id: 'DG', titre: 'Lettres / prises de position du Directeur Général des Impôts', nature: 'Doctrine administrative' },
  TFT: { id: 'TFT', titre: 'Résolution – Tableau de flux de trésorerie (xlsx)', nature: 'Exercice corrigé ENF' },
  SYCEBNL: { id: 'SYCEBNL', titre: 'Formation SYCEBNL (ENF 2026)', nature: 'Cours ENF' },
  LOI23052: { id: 'LOI23052', titre: 'Loi n° 23/052 du 30/11/2023 modifiant la Loi n° 004/2003 (procédures fiscales) – Journal officiel n° spécial du 29/12/2023', nature: 'Texte officiel (JO)' },
  LOI23053: { id: 'LOI23053', titre: 'Loi n° 23/053 du 30/11/2023 relative à l’IS et à l’IRPP – Journal officiel n° spécial du 29/12/2023 (PDF publié par la DGI)', nature: 'Texte officiel (JO)' },
  L0042003: { id: 'L0042003', titre: 'Loi n° 004/2003 du 13/03/2003 portant réforme des procédures fiscales, texte d’origine (droitcongolais.info, 35 p.) ; pages du PDF', nature: 'Texte officiel (copie d’un tiers)' },
  CI2007: { id: 'CI2007', titre: 'Code des impôts de 2007, règles d’avant les lois récentes (copie diffusée par icnl.org, 246 p.) ; pages du PDF', nature: 'Texte officiel coordonné (copie d’un tiers)' },
  OL10001: { id: 'OL10001', titre: 'Ordonnance-loi n° 10/001 du 20/08/2010 instituant la TVA, texte d’origine – Journal officiel n° spécial du 27/12/2010 (leganet.be) ; pages du PDF', nature: 'Texte officiel (JO)' },
  LF19005: { id: 'LF19005', titre: 'Loi de finances n° 19/005 du 31/12/2019 pour l’exercice 2020 – Journal officiel n° spécial du 03/01/2020 (leganet.be) ; pages du PDF', nature: 'Texte officiel (JO)' },
  LF21029: { id: 'LF21029', titre: 'Loi de finances n° 21/029 du 31/12/2021 pour l’exercice 2022 (copie numérisée, faolex.fao.org) ; pages du PDF', nature: 'Texte officiel (copie d’un tiers)' },
  LF22071: { id: 'LF22071', titre: 'Loi de finances n° 22/071 du 28/12/2022 pour l’exercice 2023 – volume Recettes publié par le ministère du Budget (budget.gouv.cd) ; pages du PDF', nature: 'Texte officiel' },
  CI2023: { id: 'CI2023', titre: 'Code des impôts, édition DGI à jour au 10/07/2023 – Loi n° 004/2003 portant réforme des procédures fiscales (texte coordonné)', nature: 'Texte officiel coordonné (DGI)' },
  DEC18041: { id: 'DEC18041', titre: 'Décret n° 18/041 du 24/11/2018 fixant les taux de cotisations dues à la CNSS (texte diffusé par droitcongolais.info)', nature: 'Texte officiel (copie d’un tiers)' },
  DEPLIANT_IS: { id: 'DEPLIANT_IS', titre: 'Dépliant DGI « Impôt sur les Sociétés » (dgi.gouv.cd, 2025)', nature: 'Document DGI' },
  COM_ACPT1: { id: 'COM_ACPT1', titre: 'Communiqué DGI n° 01/033 – 1er acompte IS/IRPP 2026 (dgi.gouv.cd, juillet 2026)', nature: 'Communiqué DGI' },
  COM_ACPT2: { id: 'COM_ACPT2', titre: 'Communiqué DGI – échéance du 2e acompte IS/IRPP 2026 (dgi.gouv.cd, septembre 2026)', nature: 'Communiqué DGI' },
  GESTCPT: { id: 'GESTCPT', titre: 'Gestion des comptes des contribuables (78 p.)', nature: 'Cours ENF' },
  LF23056: { id: 'LF23056', titre: 'Loi de finances n° 23/056 du 10/12/2023 pour l’exercice 2024 – volume Recettes publié par le ministère du Budget (budget.gouv.cd) ; pages du PDF', nature: 'Texte officiel' },
  LF24011: { id: 'LF24011', titre: 'Loi de finances n° 24/011 du 20/12/2024 pour l’exercice 2025 – copie numérisée paraphée, diffusée par calamu-editions.com ; pages imprimées du texte', nature: 'Texte officiel (copie d’un tiers)' },
  LFR25044: { id: 'LFR25044', titre: 'Loi de finances rectificative n° 25/044 du 28/06/2025 – volume Recettes publié par le ministère du Budget (budget.gouv.cd) ; pages du PDF', nature: 'Texte officiel' },
  LF25060: { id: 'LF25060', titre: 'Loi de finances n° 25/060 du 29/12/2025 pour l’exercice 2026 – texte signé, copie certifiée conforme par le Cabinet du Président (Tome I Recettes) ; pages du texte de loi', nature: 'Texte officiel' },
  LFR26032: { id: 'LFR26032', titre: 'Loi de finances rectificative n° 26/032 du 07/08/2026 pour l’exercice 2026 – Journal officiel n° spécial du 17/08/2026 ; colonnes du JO', nature: 'Texte officiel (JO)' },
  // ---- Fiscalité minière (documents fournis par l'utilisateur, lots 4 et 8) ----
  CM2018: { id: 'CM2018', titre: 'Code minier – Loi n° 007/2002 du 11/07/2002 modifiée et complétée par la Loi n° 18/001 du 09/03/2018 (textes coordonnés, JO n° spécial du 3 mai 2018)', nature: 'Texte officiel (JO)' },
  RM2018: { id: 'RM2018', titre: 'Règlement minier – Décret n° 038/2003 du 26/03/2003 modifié et complété par le Décret n° 18/024 du 08/06/2018 (JO n° spécial du 12 juin 2018)', nature: 'Texte officiel (JO)' },
  D23032: { id: 'D23032', titre: 'Décret n° 23/32 du 26/08/2023 modifiant l’art. 526 du Règlement minier (recouvrement et répartition de la redevance minière)', nature: 'Texte officiel' },
  D18042: { id: 'D18042', titre: 'Décret n° 18/042 du 24/11/2018 portant déclaration du cobalt, du germanium et de la colombo-tantalite (coltan) comme substances minérales stratégiques', nature: 'Texte officiel' },
  MANUEL2014: { id: 'MANUEL2014', titre: 'Manuel des procédures de traçabilité et de commercialisation des produits miniers (Mines – Finances, 2014)', nature: 'Manuel administratif' },
  CDOUANES: { id: 'CDOUANES', titre: 'Code des douanes – Ordonnance-loi n° 10/002 du 20/08/2010 (JO n° spécial du 26/12/2010)', nature: 'Texte légal (douanes) : cité pour la procédure ; les taux préférentiels miniers appliqués sont ceux de l’art. 232 du Code minier' },
  OL23007: { id: 'OL23007', titre: 'Ordonnance-loi n° 23/007 du 03/03/2023 modifiant la Loi n° 11/009 (protection de l’environnement)', nature: 'Texte légal (environnement) : taxes environnementales fixées par arrêtés, hors compétence DGI ; aucun taux repris' },
  ITIE_MODEL2026: { id: 'ITIE_MODEL2026', titre: 'ITIE RDC – Modélisation fiscale du secteur minier (février 2026) : risques de contrôle', nature: 'Rapport (méthode de contrôle, pas un texte de loi)' },
};

export interface Source {
  doc: keyof typeof DOCS | string;
  loc?: string; // diapo, page, onglet
  art?: string; // article de loi cité par le document
}

export function fmtSource(s: Source): string {
  const d = DOCS[s.doc as string];
  const parts = [d ? d.titre : s.doc];
  if (s.loc) parts.push(s.loc);
  if (s.art) parts.push(s.art);
  return parts.join(' — ');
}
