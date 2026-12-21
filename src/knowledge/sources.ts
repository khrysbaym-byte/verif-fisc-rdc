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
  ISIRPP: { id: 'ISIRPP', titre: 'Notions essentielles IS-IRPP – Loi n° 23/053 du 30/11/2023 (DGI, www.dgi.gouv.cd, 8 p.)', nature: 'Document DGI' },
  DF2024: { id: 'DF2024', titre: 'Rapport sur les dépenses fiscales 2024 – annexé à la LF n° 25/060 (Tome I Recettes, partie V)', nature: 'Document budgétaire officiel' },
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
  CI2023: { id: 'CI2023', titre: 'Code des impôts, édition DGI à jour au 10/07/2023 – Loi n° 004/2003 portant réforme des procédures fiscales (texte coordonné)', nature: 'Texte officiel coordonné (DGI)' },
  DEPLIANT_IS: { id: 'DEPLIANT_IS', titre: 'Dépliant DGI « Impôt sur les Sociétés » (dgi.gouv.cd, 2025)', nature: 'Document DGI' },
  COM_ACPT1: { id: 'COM_ACPT1', titre: 'Communiqué DGI n° 01/033 – 1er acompte IS/IRPP 2026 (dgi.gouv.cd, juillet 2026)', nature: 'Communiqué DGI' },
  COM_ACPT2: { id: 'COM_ACPT2', titre: 'Communiqué DGI – échéance du 2e acompte IS/IRPP 2026 (dgi.gouv.cd, septembre 2026)', nature: 'Communiqué DGI' },
  GESTCPT: { id: 'GESTCPT', titre: 'Gestion des comptes des contribuables (78 p.)', nature: 'Cours ENF' },
  LF25060: { id: 'LF25060', titre: 'Loi de finances n° 25/060 du 29/12/2025 pour l’exercice 2026 – texte signé, copie certifiée conforme par le Cabinet du Président (Tome I Recettes) ; pages du texte de loi', nature: 'Texte officiel' },
  LFR26032: { id: 'LFR26032', titre: 'Loi de finances rectificative n° 26/032 du 07/08/2026 pour l’exercice 2026 – Journal officiel n° spécial du 17/08/2026 ; colonnes du JO', nature: 'Texte officiel (JO)' },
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
