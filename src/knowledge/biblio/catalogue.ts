// Catalogue de la bibliothèque : ce que contient chaque document, son service, sa catégorie et l'endroit où le lire.
// Les titres et dates des textes numérisés ont été relus sur la première page du document lui-même.
// Aucun document interne ni aucun cours n'est hébergé ici : ils se lisent depuis le paquet privé ou un ajout de l'agent.
import type { IdPlein } from '../recherche';

export type Cat = 'dgi' | 'notes' | 'pieces' | 'place' | 'recouv' | 'ctx' | 'lettres' | 'decl' | 'lois' | 'cours' | 'autres' | 'services';
export type Service = 'assiette' | 'controle' | 'recouvrement' | 'contentieux' | 'tva' | 'mines' | 'interne' | 'formation';
export type ImpotBib = 'IS' | 'IRPP' | 'IBP' | 'IPR' | 'IM' | 'TVA' | 'Mines' | 'Procédures' | 'Véhicules' | 'Tous';

export interface DocBib {
  id: string; cat: Cat; titre: string; services: Service[]; impots: ImpotBib[];
  /** Rayon à l'intérieur de la catégorie. */
  rayon: string;
  an?: number; auteur?: string; ref?: string;
  /** Adresse du document sur le site officiel. */
  url?: string;
  /** Texte intégral lisible dans l'application. */
  plein?: IdPlein;
  /** Fiche correspondante dans DOCS (extraits déjà utilisés par l'application). */
  fiche?: string;
  /** Document interne ou protégé par un droit d'auteur : jamais en ligne, lu depuis le paquet privé. */
  prive?: boolean;
  /** Mois de publication (AAAA-MM), quand le titre et la référence ne donnent pas la date. */
  mois?: string;
  /** Service en ligne : ce qu'il faut avoir sous la main. */
  prep?: string[];
  /** Service en ligne : à quoi il sert. */
  role?: string;
  /** Ce qu'il faut savoir avant de s'en servir. */
  note?: string;
}

/** Rubriques, par ordre alphabétique. */
export const CATS: { v: Cat; l: string; i: string; aide: string }[] = [
  { v: 'autres', l: 'Autres documents', i: '📦', aide: 'Rapports, manuels, plans comptables' },
  { v: 'ctx', l: 'Contentieux fiscal', i: '⚖', aide: 'Réclamation, médiation, sursis, recours' },
  { v: 'pieces', l: 'Contrôle sur pièces', i: '🗂', aide: 'Le guide et la procédure étape par étape' },
  { v: 'place', l: 'Contrôle sur place', i: '🔍', aide: 'Les guides et les procédures étape par étape' },
  { v: 'cours', l: 'Cours', i: '🎓', aide: 'Intitulé, auteur et année' },
  { v: 'decl', l: 'Déclarations', i: '🧾', aide: 'Vierges, remplies en exemple, ou à remplir' },
  { v: 'dgi', l: 'Documents DGI', i: '🏛', aide: 'Dépliants, positions officielles, communiqués, rapports' },
  { v: 'lettres', l: 'Lettres et Actes de la DGI', i: '✉', aide: 'Modèles à remplir, en PDF et en Word' },
  { v: 'lois', l: 'Lois et règlements', i: '📕', aide: 'Codes, lois de finances, décrets, arrêtés' },
  { v: 'notes', l: 'Notes de service', i: '📌', aide: 'Toutes les notes publiées, et les notes internes de votre paquet' },
  { v: 'recouv', l: 'Recouvrement', i: '💰', aide: 'Étapes, délais, et actes de l’Huissier du Trésor' },
  { v: 'services', l: 'Services en ligne', i: '💻', aide: 'Déclarer, s’enregistrer, vérifier, sur les sites de la DGI' },
];
export const SERVICES: Record<Service, string> = {
  assiette: 'Assiette et gestion', controle: 'Contrôle fiscal', recouvrement: 'Recouvrement', contentieux: 'Contentieux et législation',
  tva: 'TVA et facture normalisée', mines: 'Mines', interne: 'Administration interne', formation: 'Formation',
};
export const IMPOTS_BIB: ImpotBib[] = ['IS', 'IRPP', 'IBP', 'IPR', 'IM', 'TVA', 'Mines', 'Procédures', 'Véhicules', 'Tous'];

const B = 'https://dgi.gouv.cd/wp-content/uploads/';
const D = (id: string, rayon: string, titre: string, services: Service[], impots: ImpotBib[], x: Partial<DocBib> = {}): DocBib => ({ id, cat: 'dgi', rayon, titre, services, impots, ...x });
const N = (id: string, an: number, ref: string, titre: string, services: Service[], impots: ImpotBib[], u: string, x: Partial<DocBib> = {}): DocBib => ({ id, cat: 'notes', rayon: String(an), an, ref, titre, services, impots, url: B + u, auteur: 'Direction générale des impôts', ...x });
const L = (id: string, rayon: string, an: number, titre: string, services: Service[], impots: ImpotBib[], x: Partial<DocBib> = {}): DocBib => ({ id, cat: 'lois', rayon, an, titre, services, impots, ...x });
const C = (id: string, rayon: string, titre: string, services: Service[], impots: ImpotBib[], x: Partial<DocBib> = {}): DocBib => ({ id, cat: 'cours', rayon, titre, services, impots, prive: true, ...x });
const P = (id: string, cat: Cat, rayon: string, titre: string, services: Service[], impots: ImpotBib[], x: Partial<DocBib> = {}): DocBib => ({ id, cat, rayon, titre, services, impots, prive: true, ...x });

const S = (id: string, rayon: string, titre: string, services: Service[], impots: ImpotBib[], x: Partial<DocBib>): DocBib => ({ id, cat: 'services', rayon, titre, services, impots, auteur: 'Direction générale des impôts', ...x });
const K = (id: string, mois: string, titre: string, services: Service[], impots: ImpotBib[], u: string, x: Partial<DocBib> = {}): DocBib => ({ id, cat: 'dgi', rayon: 'Communiqués ' + mois.slice(0, 4), an: Number(mois.slice(0, 4)), mois, titre, services, impots, url: B + u, ...x });

const PASSE = 'Échéance passée : garde son intérêt pour l’historique.';
const LISTE = 'Liste d’entreprises désignées au contrôle, publiée par la DGI. L’application donne le lien, sans copier les noms.';
const AVANT26 = 'Texte pris sous l’ancien régime des impôts cédulaires : à lire pour les exercices antérieurs à 2026.';
const REMPLACE_IS = 'L’IBP est remplacé par l’IS et l’IRPP à partir du 01/01/2026 (Loi n° 23/053).';

export const CATALOGUE: DocBib[] = [
  // ---------------------------------------------------------------- Documents DGI
  D('d-notions', 'Dépliants et notions', 'Notions essentielles : IS et IRPP (Loi n° 23/053)', ['assiette', 'controle'], ['IS', 'IRPP'], { an: 2025, auteur: 'Direction générale des impôts', url: B + '2025/09/notion-essentiels-is-irpp.pdf', fiche: 'ISIRPP' }),
  D('d-is', 'Dépliants et notions', 'Dépliant : impôt sur les sociétés (IS)', ['assiette'], ['IS'], { an: 2025, auteur: 'Direction générale des impôts', url: B + '2025/10/DEPLIANT-IS-BON.pdf', fiche: 'DEPLIANT_IS' }),
  D('d-irpp', 'Dépliants et notions', 'Dépliant : impôt sur le revenu des personnes physiques (IRPP)', ['assiette'], ['IRPP'], { an: 2025, auteur: 'Direction générale des impôts', url: B + '2025/10/DEPLIANT-IRPP-BON.pdf' }),
  D('d-tva', 'Dépliants et notions', 'Dépliant : taxe sur la valeur ajoutée (TVA)', ['assiette', 'tva'], ['TVA'], { an: 2025, auteur: 'Direction générale des impôts', url: B + '2025/10/TVA-CORRIGE.pdf', note: 'Les taux réduits de 5 %, 8 % et 1 % ont été ajoutés en 2026 (LF n° 25/060 et LFR n° 26/032).' }),
  D('d-ipr', 'Dépliants et notions', 'Dépliant : impôt professionnel sur les rémunérations (IPR et IERE)', ['assiette'], ['IPR'], { an: 2025, auteur: 'Direction générale des impôts', url: B + '2025/10/IPR.pdf', note: 'Pour les salaires versés avant 2026. Depuis le 01/01/2026 : retenue IRPP (Loi n° 23/053).' }),
  D('d-ibp', 'Dépliants et notions', 'Dépliant : impôt sur les bénéfices et profits (IBP)', ['assiette'], ['IBP'], { an: 2025, auteur: 'Direction générale des impôts', url: B + '2025/10/IBP-CORRIGE.pdf', note: REMPLACE_IS }),
  D('d-im', 'Dépliants et notions', 'Dépliant : impôt mobilier (IM)', ['assiette'], ['IM'], { an: 2025, auteur: 'Direction générale des impôts', url: B + '2025/10/IM-CORRIGE.pdf', note: 'Pour les revenus antérieurs à 2026. Depuis : IRPP sur les capitaux mobiliers (Loi n° 23/053).' }),
  D('d-positions', 'Positions officielles', 'Positions formelles de l’Administration des impôts', ['contentieux', 'controle'], ['IS', 'IRPP', 'TVA'], { an: 2026, auteur: 'Direction générale des impôts', url: B + '2026/08/posadm.pdf', note: 'Réponses sur les frais de communication, les indemnités de fin de carrière, les soins médicaux, le report des déficits et le promoteur immobilier. Garantie du contribuable de bonne foi : art. 39 Loi n° 004/2003.' }),
  D('d-facno', 'Facture normalisée', 'Facture normalisée : extraits des dispositions légales', ['tva'], ['TVA'], { an: 2025, url: B + '2025/10/Extraits-des-dispositions-legales.pdf' }),
  D('d-facno-sfe', 'Facture normalisée', 'Liste des systèmes de facturation homologués et des dispositifs agréés au 22/10/2026', ['tva'], ['TVA'], { an: 2026, url: B + '2026/11/LISTE-DES-SFE-HOMOLOGUES-ET-DEFS-AGREE-AU-22-OCTOBRE-2026.pdf' }),
  D('d-facno-com', 'Facture normalisée', 'Communiqué n° 05 : modalités pratiques de l’obligation d’exiger et de délivrer une facture normalisée', ['tva'], ['TVA'], { an: 2025, url: B + '2025/12/COMMUNIQUE-OFFICIEL-05-MODALITES-PRATIQUES-RELATIVES-A-LEFFECTIVITE-DE-LOBLIGATION-DEXIGENCE-ET-DE-.pdf' }),
  D('d-c058', 'Communiqués 2026', 'Communiqué n° 01/058 : Fonds de solidarité de santé intégré au guichet unique des rémunérations', ['assiette'], ['IRPP'], { an: 2026, mois: '2026-12', ref: '03/12/2026', url: B + '2026/12/Communique-Fonds-de-solidarite-de-sante.pdf', note: 'Pour l’échéance de décembre 2026, seuls la DGE et le CDI de Kinshasa sont concernés. Le taux de la cotisation n’y figure pas.' }),
  D('d-c048', 'Communiqués 2026', 'Communiqué n° 01/048 : déclarations du mois d’octobre 2026 et codes des formulaires', ['assiette'], ['IRPP', 'TVA'], { an: 2026, mois: '2026-11', ref: '06/11/2026', url: B + '2026/11/Eche-15-nov.pdf', note: 'Donne les codes des retenues : IRPPDR1 (salaires), IRPPDR3 (capitaux mobiliers), IRPPDR4 (plus-values), DPE1 (expatriés), PS1 (prestataires non-résidents), DPCM1 (revenus versés à des non-résidents).' }),
  D('d-c047', 'Communiqués 2026', 'Communiqué n° 01/047 : entreprises non-résidentes fournissant des services', ['assiette', 'tva'], ['TVA'], { an: 2026, mois: '2026-11', url: B + '2026/11/CamScanner-09-11-2026-13.38.pdf' }),
  D('d-c043', 'Communiqués 2026', 'Communiqué n° 01/043 : rappel aux contribuables assujettis à la TVA', ['tva'], ['TVA'], { an: 2026, mois: '2026-10', url: B + '2026/10/Com-TVA.pdf' }),
  D('d-c041', 'Communiqués 2026', 'Communiqué n° 01/041 : deuxième acompte provisionnel IS et IRPP', ['assiette', 'recouvrement'], ['IS', 'IRPP'], { an: 2026, mois: '2026-09', url: B + '2026/09/Com-ech-15-septembre.pdf', fiche: 'COM_ACPT2' }),
  D('d-c033', 'Communiqués 2026', 'Communiqué n° 01/033 : dépôt des bordereaux du premier acompte', ['assiette', 'recouvrement'], ['IS', 'IRPP'], { an: 2026, mois: '2026-07', url: B + '2026/07/COMMUNIQUE-N01-033-DGI-DG-DESCOM-Div-Com.pdf', fiche: 'COM_ACPT1' }),
  D('d-c035', 'Communiqués 2026', 'Communiqué n° 01/035 : alerte sur un message frauduleux diffusé sur les réseaux sociaux', ['interne'], ['Tous'], { an: 2026, mois: '2026-07', url: B + '2026/07/communique035.pdf' }),
  // Communiqués relus un par un sur le document publié. Les messages de vœux et de félicitations sont laissés de côté.
  K('k-202306-47', '2023-06', 'Déclaration récapitulative annuelle de l’IPR : échéance reportée au 29/06/2023', ['assiette'], ['IPR'], '2025/10/COMMUNIQUE-DECL-RECAP.pdf'),
  K('k-202309-56', '2023-09', 'Recouvrement forcé des AMR et déclarations impayés', ['recouvrement'], ['Tous'], '2025/10/com-044-IS.pdf'),
  K('k-202312-45', '2023-12', 'Échéance du 15/12/2023 : déclarations de novembre 2023', ['assiette'], ['IPR', 'TVA'], '2025/10/COM-0641.pdf', { note: PASSE }),
  K('k-202405-51', '2024-05', 'Communiqué n° 01/020 : faux portail de recrutement de la DGI', ['interne'], ['Tous'], '2025/10/COMMUNIQUE-N-020-DU-14-MAI-2024_0001.pdf'),
  K('k-202409-46', '2024-09', 'Communiqué n° 01/039 : deuxième acompte provisionnel IBP, échéance du 30/09/2024', ['assiette', 'recouvrement'], ['IBP'], '2025/10/com.officiel-039.pdf', { note: PASSE }),
  K('k-202409-52', '2024-09', 'Communiqué n° 01/041 : campagne d’acquisition des nouvelles cartes roses', ['assiette'], ['Véhicules'], '2025/10/COMMUNIQUE-OFFICIEL-041-DU-19-SEPT-2024-CAMPAGNE-DACQUISITION-DES-CARTES-ROSES_0001.pdf'),
  K('k-202410-44', '2024-10', 'Communiqué n° 01/042 : six annexes sectorielles à la déclaration de TVA', ['tva', 'assiette'], ['TVA'], '2025/10/COMMUNIQUE-OFFICIEL-N-042.pdf'),
  K('k-202411-48', '2024-11', 'Certification des états financiers joints à la déclaration IBP', ['assiette', 'controle'], ['IBP'], '2025/10/20241115143437.pdf'),
  K('k-202412-54', '2024-12', 'Échéance du 15/12/2024 : déclarations de novembre 2024', ['assiette'], ['IPR', 'TVA'], '2025/10/COMMUNIQUE-OFFICIEL-1.pdf', { note: PASSE }),
  K('k-202501-43', '2025-01', 'Communiqué n° 01/003 : formation des agents à la facture normalisée', ['formation', 'tva'], ['TVA'], '2025/10/COMMUNIQUE-OFFICIEL-N-003-1.pdf'),
  K('k-202501-50', '2025-01', 'Communiqué n° 01/006 : nouveaux cas où le quitus fiscal est exigé', ['recouvrement'], ['Procédures'], '2025/10/com-officiel-006-1.pdf', { note: 'Annonce que le quitus ne sera exigé qu’après un arrêté d’application. Voir la procédure « Quitus fiscal » pour la règle en vigueur.' }),
  K('k-202502-35', '2025-02', 'Communiqué n° 01/009 : échéance du 15/02/2025, déclarations de janvier 2025', ['assiette'], ['IPR', 'TVA'], '2025/10/COMMUNIQUE-OFFICIEL-009-DU-13-FEVRIER-2025-RELATIF-A-LECHEANCE-IPR-TVA-ET-IERE-DU-15-FEVRIER-2025.pdf', { note: PASSE }),
  K('k-202503-41', '2025-03', 'Communiqué n° 01/012 : déclaration récapitulative annuelle de l’IPR des employés', ['assiette'], ['IPR'], '2025/10/COM-DGI-012.pdf'),
  K('k-202503-42', '2025-03', 'Communiqué n° 01/011 : échéance du 15/03/2025, déclarations de février 2025', ['assiette'], ['IPR', 'TVA'], '2025/10/com-off-011.pdf', { note: PASSE }),
  K('k-202503-34', '2025-03', 'Liste annuelle des clients : première échéance, 31/03/2025', ['assiette', 'controle'], ['Tous'], '2025/10/Communique-officiel-31-mars-2025.pdf'),
  K('k-202504-39', '2025-04', 'Communiqué n° 01/018 : échéance annuelle de l’IBP, de l’IM et de l’impôt sur les profits excédentaires', ['assiette', 'mines'], ['IBP', 'IM', 'Mines'], '2025/10/Communique-officiel-018.pdf', { note: PASSE }),
  K('k-202504-40', '2025-04', 'Échéance du 15/04/2025 : déclarations de mars 2025', ['assiette'], ['IPR', 'TVA'], '2025/10/20250402165405.pdf', { note: PASSE }),
  K('k-202504-38', '2025-04', 'Communiqué n° 01/021 : panne de la télédéclaration du 15/04/2025', ['assiette'], ['IPR', 'TVA'], '2025/10/COMMUNIQUE-OFFICIEL-N-021-DU-16-AVRIL-2025-RELATIF-A-LA-TELEDECLARATION_0001.pdf'),
  K('k-202504-49', '2025-04', 'Communiqué n° 01/023 : adresses électroniques pour transmettre les déclarations', ['assiette'], ['IBP', 'IM', 'Mines'], '2025/10/COMMUNIQUE-OFFICIEL-023-DU-25-AVRIL-2025-ADRESSES-MAIL-DE-TRANSMISSION-DE-DECLARATION-ET-PREUVES_0001.pdf'),
  K('k-202504-37', '2025-04', 'Déclaration IBP des contribuables introuvables ou sans activité', ['assiette'], ['IBP'], '2025/10/CamScanner-30-04-2025-19.06.pdf'),
  K('k-202505-36', '2025-05', 'Mise à disposition de la note d’information sur les dispositifs électroniques fiscaux', ['tva'], ['TVA'], '2025/10/COMMUNIQUE-OFFICIEL-RELATIF-A-LA-MISE-A-DISPOSITION-DE-LA-NOTE-DINFORMATION_0001.pdf'),
  K('k-202506-33', '2025-06', 'Échéance du 15/06/2025 : déclarations de mai 2025', ['assiette'], ['IPR', 'TVA'], '2025/10/20250610113942.pdf', { note: PASSE }),
  K('k-202506-32', '2025-06', 'Communiqué n° 01/034 : lancement de l’homologation des systèmes de facturation', ['tva'], ['TVA'], '2025/10/20250616162447.pdf'),
  K('k-202507-30', '2025-07', 'Communiqué n° 01/036 : premier acompte provisionnel IBP, échéance du 25/07/2025', ['assiette', 'recouvrement'], ['IBP'], '2025/10/Communique-036.pdf', { note: PASSE }),
  K('k-202507-29', '2025-07', 'Communiqué n° 01/039 : généralisation de la facture normalisée au 01/08/2025', ['tva'], ['TVA'], '2025/10/COMMUNIQUE-OFFICIEL-N-01-039.pdf', { note: 'L’obligation effective a ensuite été fixée au 01/12/2025 (communiqué n° 01/050).' }),
  K('k-202508-27', '2025-08', 'Communiqué n° 01/040 : rappel sur l’homologation des systèmes de facturation', ['tva'], ['TVA'], '2025/10/COMMUNIQUE-OFFICIEL-N-01-040.pdf'),
  K('k-202508-28', '2025-08', 'Communiqué n° 01/041 : échéance du 15/08/2025, déclarations de juillet 2025', ['assiette'], ['IPR', 'TVA'], '2025/10/COMMUNIQUE-OFFICIEL-N°-01-41-DGI-DG-DESCOM-Div.Com-NC-2025-portant-echeance-du-15-AOUT.pdf', { note: PASSE }),
  K('k-202509-26', '2025-09', 'Échéance du 15/09/2025 : déclarations de août 2025', ['assiette'], ['IPR', 'TVA'], '2025/10/ECHEANCE-DU-15-SEPTEMBRE.pdf', { note: PASSE }),
  K('k-202509-25', '2025-09', 'Deuxième acompte provisionnel IBP, échéance du 25/09/2025', ['assiette', 'recouvrement'], ['IBP'], '2025/10/ECHEANCE-DU-25-SEPTEMBRE.pdf', { note: PASSE }),
  K('k-202510-24', '2025-10', 'Communiqué n° 01/050 : facture normalisée obligatoire au 01/12/2025', ['tva'], ['TVA'], '2025/10/COMMUNIQUE-OFFICIEL-N-01-050-DGI-DG-FACNO-TVA-2025.pdf'),
  K('k-202510-23', '2025-10', 'Communiqué n° 01/051 : échéance du 15/10/2025, déclarations de septembre 2025', ['assiette'], ['IPR', 'TVA'], '2025/10/DG-Communique-Officiel-N°01-051-Echeance-du-15-Ocotobre-2025.pdf', { note: PASSE }),
  K('k-202511-22', '2025-11', 'Échéance du 15/11/2025 : déclarations d’octobre 2025', ['assiette'], ['IPR', 'TVA'], '2025/11/Communiqué-officiel-échéance-du-17-novem.pdf', { note: PASSE }),
  K('k-202511-20', '2025-11', 'Troisième acompte provisionnel IBP, échéance du 25/11/2025', ['assiette', 'recouvrement'], ['IBP'], '2025/11/Comm-eche.pdf', { note: PASSE }),
  K('k-202511-21', '2025-11', 'Communiqué n° 01/057 : inscription à la plateforme e-DEF et webinaire sur la facture normalisée', ['tva'], ['TVA'], '2025/11/COMMUNIQUE-OFFICIELN°-01057DGIDGFACNO-TVAEMK2025.pdf'),
  K('k-202512-19', '2025-12', 'Communiqué n° 01/060 : échéance du 15/12/2025, déclarations de novembre 2025', ['assiette'], ['IPR', 'TVA'], '2025/12/COMMUNIQUE-OFFICIEL-060.pdf', { note: PASSE }),
  K('k-202512-18', '2025-12', 'Communiqué n° 01/061 : le Numéro Impôt est gratuit', ['assiette'], ['Procédures'], '2025/12/COMMUNIQUÉ-OFFICIEL-N°01_061.pdf'),
  K('k-202512-15', '2025-12', 'Quitus fiscal : moratoire prolongé jusqu’au 15/01/2026', ['recouvrement'], ['Procédures'], '2026/01/Dossier-DG-Commu.pdf', { note: 'Dernière prolongation annoncée par la DGI.' }),
  K('k-202601-16', '2026-01', 'Communiqué n° 01/001 : nouvelle plaque sécurisée des véhicules', ['assiette'], ['Véhicules'], '2026/01/COMMUNIQUE-OFFICIEL-N°001.pdf'),
  K('k-202601-14', '2026-01', 'Échéance du 15/01/2026 : déclarations de décembre 2025', ['assiette'], ['IPR', 'TVA'], '2026/01/ACE-Scanner_2026_01_095.pdf', { note: PASSE }),
  K('k-202601-13', '2026-01', 'Communiqué n° 01/005 : première quotité de 60 % de l’IBP des petites entreprises', ['assiette'], ['IBP'], '2026/01/COMMUNIQUE-OFFICIEL-N°005-DG.pdf', { note: PASSE }),
  K('k-202602-12', '2026-02', 'Échéance du 15/02/2026 : déclarations de janvier 2026', ['assiette'], ['IRPP', 'TVA'], '2026/02/Communiqué-du-15-février-2026.pdf', { note: PASSE }),
  K('k-202602-11', '2026-02', 'Facture normalisée : groupes de taxation adaptés aux taux de 5 % et 1 %', ['tva'], ['TVA'], '2026/02/FACNO-TVA.pdf'),
  K('k-202603-10', '2026-03', 'Échéance du 15/03/2026 : déclarations de février 2026', ['assiette'], ['IRPP', 'TVA'], '2026/03/COMMUNIQUÉ-ÉCHÉANCE-DU-MOIS-DE-MARS-2026.pdf', { note: PASSE }),
  K('k-202603-09', '2026-03', 'Communiqué n° 01/015 : listes des clients et des fournisseurs, échéance du 31/03/2026', ['assiette', 'controle'], ['Tous'], '2026/03/Commu-015-déclaration.pdf', { note: 'Les montants à indiquer sont les totaux des mouvements de l’année, et non les soldes de clôture.' }),
  K('k-202604-06', '2026-04', 'Échéance du 30/04/2026 : IBP, IM et impôt sur les profits excédentaires, revenus de 2025', ['assiette', 'mines'], ['IBP', 'IM', 'Mines'], '2026/04/Communiqué-officiel-échéance-du-30-avril.pdf', { note: PASSE }),
  K('k-202604-07', '2026-04', 'Systèmes de facturation homologués : liste du printemps 2026', ['tva'], ['TVA'], '2026/04/Comm1.pdf', { note: 'Remplacée par la liste au 22/10/2026.' }),
  K('k-202605-05', '2026-05', 'Communiqué n° 01/022 : échéance du 15/05/2026, déclarations d’avril 2026', ['assiette'], ['IRPP', 'TVA'], '2026/05/COMMUNIQUE-022-IRPP-TVA.pdf', { note: PASSE }),
  K('k-202607-04', '2026-07', 'Communiqué n° 01/034 : échéance du 15/07/2026, déclarations de juin 2026', ['assiette'], ['IRPP', 'TVA'], '2026/07/Communique-officiel-n01-034-DGI-DG-DESCO.pdf', { note: PASSE }),
  K('k-202608-03', '2026-08', 'Communiqué n° 01/038 : échéance du 15/08/2026, déclarations de juillet 2026', ['assiette'], ['IRPP', 'TVA'], '2026/08/Communique-officiel-n01-038-de-lecheanc.pdf', { note: PASSE }),
  K('k-202609-02', '2026-09', 'Échéance du 15/09/2026 : déclarations de août 2026', ['assiette'], ['IRPP', 'TVA'], '2026/09/CamScanner-02-09-2026-17.21.pdf', { note: PASSE }),
  K('k-202610-01', '2026-10', 'Échéance du 15/10/2026 : déclarations de septembre 2026', ['assiette'], ['IRPP', 'TVA'], '2026/10/Echeance-du-15-octobre-2026.pdf', { note: PASSE }),
  D('d-rap11', 'Rapports annuels', 'Rapport annuel de la DGI 2011', ['interne'], ['Tous'], { an: 2011, url: B + '2025/10/RAPPORT-DGI-2011.pdf' }),
  D('d-rap12', 'Rapports annuels', 'Rapport annuel de la DGI 2012', ['interne'], ['Tous'], { an: 2012, url: B + '2025/10/RAPPORT-ANNUEL-2012-DGI-FIN.pdf' }),
  D('d-rap13', 'Rapports annuels', 'Rapport annuel de la DGI 2013', ['interne'], ['Tous'], { an: 2013, url: B + '2025/10/RAPPORT-ANNUEL-2013-FIN.pdf' }),
  D('d-rap14', 'Rapports annuels', 'Rapport annuel de la DGI 2014', ['interne'], ['Tous'], { an: 2014, url: B + '2025/10/DGI_RAPPORT-ANNUEL-2014.pdf' }),
  D('d-rap15', 'Rapports annuels', 'Rapport annuel de la DGI 2015', ['interne'], ['Tous'], { an: 2015, url: B + '2025/10/DGI_RAPPORT-ANNUEL-2015.pdf' }),
  D('d-rap16', 'Rapports annuels', 'Rapport annuel de la DGI 2016', ['interne'], ['Tous'], { an: 2016, url: B + '2025/10/DGI_RAPPORT-ANNUEL-2016.pdf' }),
  D('d-rap17', 'Rapports annuels', 'Rapport annuel de la DGI 2017', ['interne'], ['Tous'], { an: 2017, url: B + '2025/10/DGI_RAPPORT-ANNUEL-2017_compressed.pdf' }),
  D('d-rap18', 'Rapports annuels', 'Rapport annuel de la DGI 2018', ['interne'], ['Tous'], { an: 2018, url: B + '2025/10/DGI_RAPPORT-ANNUEL-2018_compressed.pdf' }),
  D('d-rap19', 'Rapports annuels', 'Rapport annuel de la DGI 2019', ['interne'], ['Tous'], { an: 2019, url: B + '2025/09/DGI-RAPPORT-ANNUEL-2019.pdf' }),
  D('d-rap24', 'Rapports annuels', 'Rapport annuel de la DGI 2024', ['interne'], ['Tous'], { an: 2024, url: B + '2026/08/RAPPORT-2024.pdf' }),
  D('d-rap23', 'Rapports annuels', 'Rapport annuel de la DGI 2023', ['interne'], ['Tous'], { an: 2023, url: B + '2025/10/VERSION-FINALE-DU-RAPPORT-ANNUEL-2023-doc.pdf' }),
  D('d-rap22', 'Rapports annuels', 'Rapport annuel de la DGI 2022', ['interne'], ['Tous'], { an: 2022, url: B + '2025/10/DGI-RAPPORT-ANNUEL-2022_compressed-1-1.pdf' }),
  D('d-rap21', 'Rapports annuels', 'Rapport annuel de la DGI 2021', ['interne'], ['Tous'], { an: 2021, url: B + '2025/09/DGI-RAPPORT-ANNUEL-2021.pdf' }),
  D('d-rap20', 'Rapports annuels', 'Rapport annuel de la DGI 2020', ['interne'], ['Tous'], { an: 2020, url: B + '2025/09/RAPPORT-ANNUEL-DGI-2020.pdf' }),
  D('d-rap', 'Rapports annuels', 'Page des rapports annuels de la DGI', ['interne'], ['Tous'], { url: 'https://dgi.gouv.cd/rapports-annuels-dactivites/' }),

  // ---------------------------------------------------------------- Services en ligne (adresses et champs demandés relevés sur chaque page le 27/12/2026)
  S('s-impots', 'Déclarer', 'i-Impôts : télédéclaration', ['assiette'], ['Tous'], { role: 'Déposer ses déclarations en ligne avec leurs annexes.', url: 'https://i-impots.dgirdc.cd/', prep: ['Le Numéro Impôt', 'L’adresse électronique du compte', 'Le mot de passe', 'Les annexes demandées, au format Excel de la DGI'] }),
  S('s-iemploye', 'Déclarer', 'i-Impôts employé : déclaration récapitulative annuelle des employés', ['assiette'], ['IPR', 'IRPP'], { role: 'L’employé déclare une fois par an les rémunérations reçues.', url: 'https://app.dgirdc.cd/impot-employe/', prep: ['Un compte, à créer sur la page', 'Les fiches de paie établies par l’employeur'] }),
  S('s-desec', 'Déclarer', 'Déclarations sécurisées', ['assiette'], ['Tous'], { role: 'Portail de la DGI pour les déclarations sécurisées.', url: 'https://desec.dgi.gouv.cd/' }),
  S('s-drr', 'Déclarer', 'DRR : dépôt des fiches de comptes bancaires (banques)', ['assiette', 'controle'], ['Tous'], { role: 'Les banques y déposent les fiches des comptes de leurs clients.', url: 'https://app.dgirdc.cd/drr-depot/', prep: ['Le Numéro Impôt', 'L’adresse électronique du compte', 'Le mot de passe', 'Le modèle de fiche des comptes bancaires, à télécharger sur la page'] }),
  S('s-nif', 'S’enregistrer', 'e-NIF : demander ou rechercher un Numéro Impôt', ['assiette'], ['Tous'], { role: 'Obtenir un Numéro Impôt, ou vérifier s’il existe.', url: 'https://e-nif.dgirdc.cd/', prep: ['Une adresse électronique valide : le code d’accès y est envoyé'], note: 'La demande de Numéro Impôt est gratuite (communiqué DGI n° 01/061 de 2025).' }),
  S('s-inif', 'S’enregistrer', 'I-NIF employé : Numéro Impôt des employés, demandé par l’employeur', ['assiette'], ['IPR', 'IRPP'], { role: 'L’employeur demande le Numéro Impôt de ses employés.', url: 'https://app.dgirdc.cd/nif-employe/', prep: ['Le Numéro Impôt', 'L’adresse électronique du compte', 'Le mot de passe', 'Le modèle de fiche des employés, à télécharger sur la page'] }),
  S('s-immat', 'S’enregistrer', 'Immatriculation des véhicules', ['assiette'], ['Véhicules'], { auteur: undefined, role: 'Demander une plaque, voir les tarifs, suivre son dossier, vérifier un Numéro Impôt ou un châssis.', url: 'https://immatriculation.gouv.cd/', prep: ['Le Numéro Impôt du propriétaire', 'Pour suivre un dossier : son numéro de référence'] }),
  S('s-quitus', 'Consulter et vérifier', 'Relevés des quitus fiscaux en cours de validité', ['recouvrement'], ['Procédures'], { role: 'Voir si un quitus fiscal est encore valable.', url: 'https://quitus.dgi.gouv.cd/' }),
  S('s-qr', 'Consulter et vérifier', 'Vérifier l’authenticité d’un document (code QR ou numéro)', ['controle', 'recouvrement'], ['Tous'], { role: 'Savoir si un document émis par la DGI est authentique.', url: 'https://dgi.gouv.cd/verifier-un-document-authentification-qr-n/', prep: ['Le document, avec son code QR ou son numéro unique'] }),
  S('s-tva', 'Consulter et vérifier', 'Liste des assujettis à la TVA au 31/07/2026', ['tva', 'controle'], ['TVA'], { role: 'Voir si une entreprise est assujettie à la TVA.', url: 'https://dgi.gouv.cd/wp-content/uploads/2026/12/TVA-AU-31-JUILLET-2026.pdf', note: '1 554 pages : utilisez la recherche de votre lecteur PDF avec le Numéro Impôt. L’application donne le lien, sans copier les noms.' }),
  S('s-ech', 'Consulter et vérifier', 'Calendrier fiscal : prochaine échéance', ['assiette'], ['Tous'], { role: 'Voir la prochaine date de déclaration.', url: 'https://dgi.gouv.cd/prochaine-echeance-fiscale/' }),
  S('s-stat', 'Consulter et vérifier', 'Statistiques des recettes fiscales de 2015 à 2025', ['interne'], ['Tous'], { role: 'Consulter les recettes publiées par la DGI.', url: 'https://statistiques.dgi.gouv.cd/' }),
  S('x-01', 'Annexes à joindre aux déclarations', 'Annexe TVA : banques et établissements de crédit', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleActivitesEtablissementsCredit.xls' }),
  S('x-02', 'Annexes à joindre aux déclarations', 'Annexe TVA : assurance et réassurance', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleActivitesAssuranceReassurance.xls' }),
  S('x-03', 'Annexes à joindre aux déclarations', 'Annexe TVA : hébergement et restauration', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleActivitesHebergementRestauration.xls' }),
  S('x-04', 'Annexes à joindre aux déclarations', 'Annexe TVA : activités immobilières', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleActiviteImmobilieres.xls' }),
  S('x-05', 'Annexes à joindre aux déclarations', 'Annexe TVA : supermarchés et alimentation', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleActiviteSupermarcheAlimentation.xls' }),
  S('x-06', 'Annexes à joindre aux déclarations', 'Annexe TVA : télécommunications', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleActivitesTelecommunications.xls' }),
  S('x-07', 'Annexes à joindre aux déclarations', 'Annexe TVA : autres activités', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleAutresActivites.xls' }),
  S('x-08', 'Annexes à joindre aux déclarations', 'Annexe TVA : opérations exonérées', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleExoneration.xlsx' }),
  S('x-09', 'Annexes à joindre aux déclarations', 'Annexe EDD (sigle repris du portail, non expliqué)', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleEDD.xlsx' }),
  S('x-10', 'Annexes à joindre aux déclarations', 'Annexe TVA retenue à la source', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleTvaRetenueSource.xlsx' }),
  S('x-11', 'Annexes à joindre aux déclarations', 'Annexe TVA retenue par le Trésor public', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleTVARetTP.xlsx' }),
  S('x-12', 'Annexes à joindre aux déclarations', 'Annexe TVA pour le compte de tiers (entreprise publique)', ['assiette', 'tva'], ['TVA'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleTvaTiers.xlsx' }),
  S('x-13', 'Annexes à joindre aux déclarations', 'Annexe Liste des clients', ['assiette'], ['Tous'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleDLC.xlsx' }),
  S('x-14', 'Annexes à joindre aux déclarations', 'Annexe Liste des fournisseurs', ['assiette'], ['Tous'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleDLF.xlsx' }),
  S('x-15', 'Annexes à joindre aux déclarations', 'Annexe Sommes versées aux tiers', ['assiette'], ['Tous'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleDSVT.xlsx' }),
  S('x-16', 'Annexes à joindre aux déclarations', 'Annexe IBP des non-résidents', ['assiette'], ['IBP'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleIBPHORS.xlsx' }),
  S('x-17', 'Annexes à joindre aux déclarations', 'Annexe Liste des bénéficiaires, IBP', ['assiette'], ['IBP'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleListebeneficiaireIBP_.xls' }),
  S('x-18', 'Annexes à joindre aux déclarations', 'Annexe DPS1 : prélèvement sur les non-résidents', ['assiette'], ['Tous'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleDPS1.xlsx' }),
  S('x-19', 'Annexes à joindre aux déclarations', 'Annexe IRPPDR111 : annexe de la retenue IRPP', ['assiette'], ['IRPP'], { role: 'Modèle Excel à remplir, puis à joindre sur i-Impôts.', url: 'https://i-impots.dgirdc.cd/public/js/annexes/ModeleIRPPDR111.xls' }),
  S('x-20', 'Annexes à joindre aux déclarations', 'Formulaire de souscription à la télédéclaration', ['assiette'], ['Tous'], { role: 'Formulaire PDF à remplir et à déposer à la DGI.', url: 'https://i-impots.dgirdc.cd/public/js/modeles/formulaire_souscription.pdf' }),
  S('x-21', 'Annexes à joindre aux déclarations', 'Demande de changement d’administrateur du compte i-Impôts', ['assiette'], ['Tous'], { role: 'Formulaire PDF à remplir et à déposer à la DGI.', url: 'https://i-impots.dgirdc.cd/public/js/modeles/formulaire_changement_admin.pdf' }),
  S('s-com', 'Pages de la DGI', 'Tous les communiqués officiels', ['assiette'], ['Tous'], { role: 'Lire les derniers avis de la DGI.', url: 'https://dgi.gouv.cd/communiques-officiels/' }),
  S('s-notes', 'Pages de la DGI', 'Page des notes de service de la DGI', ['interne'], ['Tous'], { role: 'Lire les notes publiées par la DGI.', url: 'https://dgi.gouv.cd/notes-de-service/' }),
  // ---------------------------------------------------------------- Notes de service publiées
  N('n26-088', 2026, 'n° 01/088/2026', 'Entreprises à contrôler, Direction des grandes entreprises', ['controle'], ['Tous'], '2026/08/4392.pdf', { note: LISTE }),
  N('n26-107', 2026, 'n° 01/107/2026', 'Entreprises à contrôler, siège modélisé du Kasaï oriental', ['controle'], ['Tous'], '2026/08/5444.pdf', { note: LISTE }),
  N('n26-108', 2026, 'n° 01/108/2026', 'Entreprises à contrôler, CDI de Goma', ['controle'], ['Tous'], '2026/08/5445-ok.pdf', { note: LISTE }),
  N('n26-114', 2026, 'n° 01/114/2026', 'Entreprises à contrôler, siège modélisé du Maniema', ['controle'], ['Tous'], '2026/08/5670-ok.pdf', { note: LISTE }),
  N('n26-124', 2026, 'n° 01/124/2026', 'Entreprises à contrôler, CDI de Kisangani', ['controle'], ['Tous'], '2026/08/6060.pdf', { note: LISTE }),
  N('n26-125', 2026, 'n° 01/125/2026', 'Entreprises à contrôler, première liste additionnelle, Direction des grandes entreprises', ['controle'], ['Tous'], '2026/08/6059-ok.pdf', { note: LISTE }),
  N('n26-126', 2026, 'n° 01/126/2026', 'Entreprises à contrôler, CDI de Lubumbashi', ['controle'], ['Tous'], '2026/08/6058-ok.pdf', { note: LISTE }),
  N('n26-137', 2026, 'n° 01/137/2026', 'Entreprises à contrôler, siège modélisé du Bandundu (15 entreprises)', ['controle'], ['Tous'], '2026/08/6228-ok.pdf', { note: LISTE }),
  N('n26-138', 2026, 'n° 01/138/2026', 'Entreprises à contrôler, première liste additionnelle, siège modélisé de l’Équateur', ['controle'], ['Tous'], '2026/08/6139-ok.pdf', { note: LISTE }),
  N('n26-139', 2026, 'n° 01/139/2026', 'Entreprises à contrôler, siège modélisé du Sud-Kivu', ['controle'], ['Tous'], '2026/08/6140-ok.pdf', { note: LISTE }),
  N('n26-150', 2026, 'n° 01/150/2026', 'Entreprises à contrôler, première liste additionnelle, CDI de Kisangani', ['controle'], ['Tous'], '2026/08/6753-ok.pdf', { note: LISTE }),
  N('n25-215', 2025, 'n° 01/215/2025', 'Formulaire modifié de la déclaration de TVA (ligne 31 ajoutée)', ['tva', 'assiette'], ['TVA'], '2025/10/Note-de-Service-N°-01-215-DGI-DG-CR-GM-2025.pdf', { note: 'Le formulaire est reproduit dans « Déclarations », vierge et rempli.' }),
  N('n25-233', 2025, 'n° 01/233/2025', 'Contribuables à retirer du répertoire d’un centre des impôts', ['assiette'], ['Tous'], '2025/10/01-10-2025-0953-Microsoft-Lens.pdf', { note: 'Liste nominative publiée par la DGI : lien seulement.' }),
  N('n25-def', 2025, 'Note d’information', 'Commercialisation des dispositifs électroniques fiscaux physiques', ['tva'], ['TVA'], '2025/10/20250428134017_compressed.pdf'),
  N('n24-255', 2024, 'n° 01/255/2024', 'Modèle de demande de préqualification du fournisseur de dispositifs électroniques fiscaux', ['tva'], ['TVA'], '2025/10/DIFFUSION-DU-MODELE.pdf'),
  N('n24-254', 2024, 'n° 01/254/2024', 'Spécifications techniques des systèmes de facturation d’entreprise', ['tva'], ['TVA'], '2025/10/20241003131156.pdf'),
  N('n24-240', 2024, 'n° 01/240/2024', 'Annexe IX de la déclaration de TVA : chiffre d’affaires par province et par point de vente', ['tva', 'assiette'], ['TVA'], '2025/10/NOTE-DE-SERVICE-N°01-240-3.pdf'),
  N('n24-163', 2024, 'n° 01/163/2024', 'Nouveau formulaire IBP des grandes et moyennes entreprises', ['assiette'], ['IBP'], '2025/10/DGI-1.pdf', { note: REMPLACE_IS }),
  N('n24-036', 2024, 'n° 01/036/2024', 'Procédure informatisée d’immatriculation des véhicules', ['assiette', 'interne'], ['Véhicules'], '2025/10/NOTE-DE-SERVICE-N°-01-036-du-26-fevvrier-2024-instruction-mise-en-place-procedure-informatisee-pour-limmatriculation-des-vehicules-en-RDC-1.pdf'),
  N('n23-248', 2023, 'n° 01/0248/2023', 'Délai de 30 jours pour répondre aux observations du contribuable (art. 38)', ['controle', 'contentieux'], ['Procédures'], '2025/10/note-de-service248-1.pdf', { note: 'Le dépassement du délai ne vaut pas abandon du redressement ; la position est notifiée par lettre.' }),
  N('n23-239', 2023, 'n° 01/0239/2023', 'Formulaire de déclaration de TVA (version 2023)', ['tva', 'assiette'], ['TVA'], '2025/10/20231122132834-Copie-3.pdf', { note: 'Remplacé par le formulaire de la note n° 01/215/2025.' }),
  N('n22-081', 2022, 'n° 01/081/2022', 'Formulaire de déclaration des stocks de ciment gris produit localement', ['assiette', 'tva'], ['TVA'], '2025/10/note-081_0-1-1.pdf'),
  N('n22-069', 2022, 'n° 01/069/2022', 'Diffusion de l’arrêté n° 015 du 15/04/2022 (TVA prise en charge par le Trésor)', ['tva'], ['TVA'], '2025/10/note069.pdf'),
  N('n22-068', 2022, 'n° 01/068/2022', 'Diffusion de l’arrêté n° 013 du 15/04/2022 (suspension de TVA)', ['tva'], ['TVA'], '2025/10/note68.pdf'),
  N('n22-067', 2022, 'n° 01/067/2022', 'Diffusion de l’arrêté n° 014 du 15/04/2022 (suspension de TVA)', ['tva'], ['TVA'], '2025/10/note067.pdf'),
  N('n22-062', 2022, 'n° 01/062/2022', 'Bordereau de versement d’acompte provisionnel', ['assiette', 'recouvrement'], ['IBP'], '2025/10/20220412133854.pdf', { note: 'Le bordereau imprime 20 % pour le 2e acompte. La loi en vigueur prévoit 30 %, 30 % et 20 % (art. 31 LF n° 25/060).' }),
  N('n22-009', 2022, 'n° 01/009/2022', 'Mesures fiscales de la loi de finances n° 21/029', ['contentieux', 'assiette'], ['Tous'], '2025/10/NOTE-SERV-009.pdf'),
  N('n22-008', 2022, 'n° 01/008/2022', 'Séminaire des directeurs des impôts, février 2022', ['interne'], ['Tous'], '2025/10/NOTE-SERV-008.pdf'),
  N('n21-215', 2021, 'n° 01/215/2021', 'Formulaire de TVA modifié, avec les annexes I et II', ['tva', 'assiette'], ['TVA'], '2025/10/note-tva.pdf', { note: 'Le formulaire principal a été remplacé en 2025. Les annexes I et II sont reproduites dans « Déclarations ».' }),
  N('n21-027', 2021, 'n° 01/027/2021', 'Diffusion du décret n° 20/019 du 21/08/2020 sur le mode de paiement des dettes envers l’État', ['recouvrement', 'interne'], ['Procédures'], '2025/10/notes-027.pdf'),
  N('n19-139', 2019, 'n° 01/139/2019', 'Gestion du Numéro Impôt', ['assiette'], ['Procédures'], '2025/10/note-139-2019-.pdf', { note: 'Le site de la DGI présente ce fichier sous le titre de la note n° 027/2021 : le contenu est bien la note de 2019.' }),
  N('n19-058', 2019, 'n° 01/0058/2019', 'Mesures fiscales de la loi de finances n° 18/025', ['contentieux', 'assiette'], ['Tous'], '2025/10/NOTE-0058-2019.pdf'),
  N('n19-045', 2019, 'n° 01/0045/2019', 'Diffusion de quatre fiches de procédures', ['interne', 'assiette'], ['Procédures'], '2025/10/note-045-2019.pdf'),
  N('n19-041', 2019, 'n° 01/0041/2019', 'Déclaration de l’impôt spécial sur les profits excédentaires', ['mines'], ['Mines'], '2025/10/note-0041-2019.pdf', { note: 'Le fichier publié contient la note, sans le formulaire.' }),
  N('n18-194', 2018, 'n° 194/2018', 'Fiche de suivi du solde débiteur', ['recouvrement'], ['Tous'], '2025/10/NOTE-194-2018.pdf'),
  N('n17-169', 2017, 'n° 01/0169/2017', 'IPR forfaitaire du personnel domestique et des salariés de micro-entreprises', ['assiette'], ['IPR'], '2025/10/note169.pdf', { note: AVANT26 }),
  N('n14-042', 2014, 'n° 01/0042/2014', 'Ancien formulaire de déclaration IBP', ['assiette'], ['IBP'], '2025/10/Note-de-serv0042_0.pdf', { note: 'Remplacé en 2024, puis par l’IS en 2026.' }),
  N('n14-026', 2014, 'n° 01/0026/2014', 'Réévaluation des immobilisations de l’exercice 2013', ['assiette', 'controle'], ['IBP'], '2025/10/26-note-serv-1.pdf'),
  N('n14-070', 2014, 'n° 01/0070/2014', 'Avantages fiscaux d’un contrat d’assistance technique (transports)', ['contentieux'], ['Tous'], '2025/10/NOTE-0070.pdf'),
  N('n13-205', 2013, 'n° 01/0205/2013', 'Diffusion de la note circulaire n° 003 : paiement des obligations en francs congolais', ['recouvrement', 'mines'], ['Mines'], '2025/10/Note_de_service_01_0205-1-1.pdf'),
  N('n13-058', 2013, 'n° 01/0058/2013', 'Bordereau d’acompte des petites entreprises', ['assiette', 'recouvrement'], ['IBP'], '2025/10/note-de-serv-0058-1-1.pdf', { note: 'Depuis 2026, les petites entreprises paient l’IRPP en deux quotités (Loi n° 23/053).' }),
  N('n13-071', 2013, 'n° 01/0071/2013', 'Prix de vente du guide fiscal et comptable de la TVA', ['interne'], ['TVA'], '2025/10/Note_de_service_01_0071-1-1.pdf'),
  N('n12-063', 2012, 'n° 01/0063/2012', 'Charte des vertus de l’agent des impôts', ['interne'], ['Tous'], '2026/08/Note-de-service-diffusion-de-la-charte-d.pdf'),
  N('n12-081', 2012, 'n° 01/0081/2012', 'Contribuables du CDI de Kinshasa à contrôler sur place', ['controle'], ['Tous'], '2025/10/note-de-service-0081.pdf', { note: LISTE }),
  N('n12-092', 2012, 'n° 01/0092/2012', 'Critères de classement pour le remboursement des crédits de TVA', ['tva', 'contentieux'], ['TVA'], '2025/10/note-de-service0092.pdf'),
  N('n12-165', 2012, 'n° 01/0165/2012', 'Diffusion de l’arrêté n° 103 du 08/10/2012 (remboursement des crédits de TVA)', ['tva'], ['TVA'], '2025/10/Note_de_service_01_0165.pdf'),
  P('p-ns101', 'notes', '2016', 'Organisation et suivi des opérations de vérification des déclarations fiscales', ['controle'], ['Procédures'], { an: 2016, ref: 'n° 01/101 du 20/05/2016', auteur: 'Direction générale des impôts', fiche: 'NS101' }),
  P('p-ns093', 'notes', '2020', 'Orientation du contrôle fiscal', ['controle'], ['Procédures'], { an: 2020, ref: 'n° 093 du 03/08/2020', auteur: 'Direction générale des impôts', fiche: 'NS093' }),
  P('p-ns0025', 'notes', 'Date à compléter', 'Organisation des missions de contre-vérification', ['controle'], ['Procédures'], { ref: 'n° 0025', auteur: 'Direction générale des impôts', fiche: 'NS0025' }),

  // ---------------------------------------------------------------- Guides de contrôle
  P('p-guide-csp', 'pieces', 'Guide', 'Guide de contrôle sur pièces (52 pages)', ['controle', 'assiette'], ['Tous'], { auteur: 'Direction générale des impôts', fiche: 'GUIDE_CSP' }),
  P('p-guide-sp', 'place', 'Guide', 'Guide de contrôle sur place (114 pages)', ['controle'], ['Tous'], { auteur: 'Direction générale des impôts', fiche: 'GUIDE_SP' }),
  P('p-guide-sp85', 'place', 'Guide', 'Guide de contrôle sur place (85 pages)', ['controle'], ['Tous'], { auteur: 'Direction générale des impôts', fiche: 'GUIDE_SP85' }),
  P('p-anx1', 'place', 'Modèles d’avis', 'Annexe 1 : avis de redressement type', ['controle'], ['Tous'], { auteur: 'École nationale des finances', fiche: 'ANX1' }),
  P('p-anx2', 'place', 'Modèles d’avis', 'Annexe 2 : avis rectificatif type', ['controle'], ['Tous'], { auteur: 'École nationale des finances', fiche: 'ANX2' }),
  P('p-huissier', 'recouv', 'Supports', 'Les différents actes établis par l’huissier du Trésor (16 pages)', ['recouvrement'], ['Procédures'], { fiche: 'HUISSIER' }),
  P('p-ictx', 'ctx', 'Supports', 'Instruction du contentieux (105 pages)', ['contentieux'], ['Procédures'], { an: 2026, ref: 'Année académique 2025-2026', auteur: 'École nationale des finances', fiche: 'CTX', note: 'Certains délais de ce support ont changé : la procédure de l’application suit la loi modifiée.' }),

  // ---------------------------------------------------------------- Lois et règlements
  L('l-ci2023', 'Codes et lois de base', 2023, 'Code des impôts, à jour au 10/07/2023 (texte intégral)', ['assiette', 'controle', 'recouvrement', 'contentieux'], ['Tous'], { auteur: 'Direction générale des impôts', plein: 'CI2023', fiche: 'CI2023', url: B + '2025/10/CODE-DES-IMPOTS-2023.pdf', note: 'Des règles ont changé depuis : Lois n° 23/052 et 23/053, puis lois de finances 2024, 2025 et 2026.' }),
  L('l-23053', 'Codes et lois de base', 2023, 'Loi n° 23/053 du 30/11/2023 : impôt sur les sociétés et impôt sur le revenu des personnes physiques', ['assiette', 'controle'], ['IS', 'IRPP'], { ref: 'JO n° spécial du 29/12/2023', url: B + '2025/09/loi-is-et-Irpp.pdf', fiche: 'LOI23053', note: 'En vigueur depuis le 01/01/2026.' }),
  L('l-23052', 'Codes et lois de base', 2023, 'Loi n° 23/052 du 30/11/2023 modifiant la Loi n° 004/2003 (procédures fiscales)', ['controle', 'contentieux', 'recouvrement'], ['Procédures'], { ref: 'JO n° spécial du 29/12/2023', fiche: 'LOI23052' }),
  L('l-lf24', 'Lois de finances', 2024, 'Loi de finances n° 23/056 du 10/12/2023, exercice 2024', ['assiette', 'contentieux'], ['Tous'], { fiche: 'LF23056' }),
  L('l-lf25', 'Lois de finances', 2025, 'Loi de finances n° 24/011 du 20/12/2024, exercice 2025', ['assiette', 'contentieux'], ['Tous'], { fiche: 'LF24011', note: 'Lue sur une copie paraphée diffusée par un tiers : la copie signée officielle reste à trouver.' }),
  L('l-lfr25', 'Lois de finances', 2025, 'Loi de finances rectificative n° 25/044 du 28/06/2025', ['contentieux'], ['Tous'], { fiche: 'LFR25044' }),
  L('l-lf26', 'Lois de finances', 2026, 'Loi de finances n° 25/060 du 29/12/2025, exercice 2026 (tome I, recettes)', ['assiette', 'contentieux'], ['Tous'], { fiche: 'LF25060', prive: true }),
  L('l-lfr26', 'Lois de finances', 2026, 'Loi de finances rectificative n° 26/032 du 07/08/2026', ['assiette', 'tva'], ['Tous'], { fiche: 'LFR26032', ref: 'JO n° spécial du 17/08/2026', prive: true }),
  L('l-med', 'Procédures et contentieux', 2025, 'Arrêté n° 059/CAB/MIN/FINANCES/2025 du 25/08/2025 : Commission nationale de médiation fiscale', ['contentieux'], ['Procédures'], { url: B + '2026/08/ARRETE-MEDIATION.pdf' }),
  L('l-005', 'Procédures et contentieux', 2012, 'Ordonnance-loi n° 005/2012 du 21/09/2012 modifiant la Loi n° 004/2003', ['contentieux', 'recouvrement'], ['Procédures'], { url: B + '2025/10/O.L-REFORMES-S.pdf' }),
  L('l-006', 'Procédures et contentieux', 2012, 'Ordonnance-loi n° 006/2012 du 21/09/2012 abrogeant des dispositions de la Loi n° 006/03 (acomptes)', ['assiette', 'recouvrement'], ['IBP'], { url: B + '2025/10/ord-loi-006.pdf' }),
  L('l-018', 'Procédures et contentieux', 2020, 'Arrêté n° 018/2020 : mesures d’application du décret n° 20/19 sur le Numéro Impôt', ['assiette'], ['Procédures'], { url: B + '2025/10/arrete-018-1.pdf' }),
  L('l-001', 'TVA et facture normalisée', 2012, 'Ordonnance-loi n° 001/2012 du 21/09/2012 modifiant l’ordonnance-loi n° 10/001 (TVA)', ['tva'], ['TVA'], { url: B + '2025/10/ord-loi-001.pdf' }),
  L('l-1142', 'TVA et facture normalisée', 2011, 'Décret n° 011/42 du 22/11/2011 : mesures d’exécution de la loi sur la TVA', ['tva'], ['TVA'], { url: B + '2025/10/decret1.pdf' }),
  L('l-2310', 'TVA et facture normalisée', 2023, 'Décret n° 23/10 du 03/03/2023 : facture normalisée et dispositifs électroniques fiscaux', ['tva'], ['TVA'], { url: B + '2025/10/Decret-N°23-010-du-03-mars-2023-reglementation-de-la-facture-normalisee.pdf' }),
  L('l-f032', 'TVA et facture normalisée', 2023, 'Arrêté n° 032/CAB/MIN/FINANCES/2023 du 23/10/2023 : comité de suivi de la facture normalisée', ['tva'], ['TVA'], { url: B + '2025/10/Arrete-032-Facture-Normalisee-DEF_compressed.pdf', note: 'Un nouvel arrêté sur le même comité a été pris en 2024 (n° 035).' }),
  L('l-f033', 'TVA et facture normalisée', 2023, 'Arrêté n° 033/CAB/MIN/FINANCES/2023 du 23/10/2023 : utilisation des dispositifs et délivrance de la facture normalisée', ['tva', 'controle'], ['TVA'], { url: B + '2025/10/Arrete-033-Facture-Normalisee-DEF-compressed.pdf' }),
  L('l-f034', 'TVA et facture normalisée', 2023, 'Arrêté n° 034/CAB/MIN/FINANCES/2023 du 23/10/2023 : commercialisation des dispositifs électroniques fiscaux', ['tva'], ['TVA'], { url: B + '2025/10/Arrete-034-Facture-Normalisee-DEF-compressed-1.pdf', note: 'Modifié par l’arrêté n° 016 du 27/02/2025.' }),
  L('l-f035', 'TVA et facture normalisée', 2024, 'Arrêté n° 035/CAB/MIN-FINANCES/2024 : comité de suivi de la facture normalisée', ['tva'], ['TVA'], { url: B + '2025/10/Arrete-Ministeriel-N°035-CAB-MIN-FINANCES-2024-Portant-creation-organisation-et-fonct.pdf' }),
  L('l-f016', 'TVA et facture normalisée', 2025, 'Arrêté n° 016/CAB/MIN-FINANCES/2025 du 27/02/2025 modifiant l’arrêté n° 034', ['tva'], ['TVA'], { url: B + '2025/10/Arrete-Ministeriel-N°016-CAB-MIN-FINANCES-2025-du-27-Fev-2025-Modifiant-lArrete-Mini.pdf' }),
  L('l-circ5', 'TVA et facture normalisée', 2024, 'Circulaire n° 005/CAB/MIN/FINANCES/2024 du 30/12/2024 : obligation d’exiger et de délivrer une facture normalisée', ['tva'], ['TVA'], { url: B + '2025/10/CIRCULAIRE-MINISTERIELLE-N°005-CAB-MIN-FINANCES-2024-DU-30-DEC-2024-RELATIVE-A-LOBLIGATI.pdf' }),
  L('l-circ4', 'TVA et facture normalisée', 2024, 'Circulaire n° 004/CAB/MIN/FINANCES/2024 du 30/12/2024 : facture d’avoir normalisée', ['tva'], ['TVA'], { url: B + '2025/10/CIRCULAIRE-MINISTERIELLE-N°004-CAB-MIN-FINANCES-2024-DU-30-DEC-2024-RELATIVE-AUX-CONDITIO.pdf' }),
  L('l-018-16', 'Remboursement de TVA', 2016, 'Arrêté n° 018 du 18/03/2016 : modalités complémentaires de remboursement des crédits de TVA', ['tva', 'contentieux'], ['TVA'], { url: B + '2025/10/Arret-Min018.pdf' }),
  L('l-113-13', 'Remboursement de TVA', 2013, 'Arrêté n° 113 de février 2013 : modalités complémentaires de remboursement des crédits de TVA', ['tva', 'contentieux'], ['TVA'], { url: B + '2025/10/Arrete_-113.pdf', note: 'Le site de la DGI indique « 2023 » ; le numéro de l’arrêté est de 2013.' }),
  L('l-103-12', 'Remboursement de TVA', 2012, 'Arrêté n° 103 du 08/10/2012 : modalités complémentaires de remboursement des crédits de TVA', ['tva', 'contentieux'], ['TVA'], { url: B + '2025/10/Arrete_113.pdf' }),
  L('l-083-12', 'Remboursement de TVA', 2012, 'Arrêté n° 083 du 06/03/2012 : délégation pour décider des demandes de remboursement de TVA', ['tva', 'contentieux'], ['TVA'], { url: B + '2025/10/Arrete_min_083-2012.pdf' }),
  L('l-015-22', 'Exonérations et suspensions de TVA', 2022, 'Arrêté n° 015 du 15/04/2022 : constatation et liquidation de la TVA', ['tva'], ['TVA'], { url: B + '2025/10/arrete015.pdf' }),
  L('l-014-22', 'Exonérations et suspensions de TVA', 2022, 'Arrêté n° 014 du 15/04/2022 : suspension de la perception de la TVA sur des produits', ['tva'], ['TVA'], { url: B + '2025/10/arrete014.pdf', note: 'Suspension prise pour six mois.' }),
  L('l-013-22', 'Exonérations et suspensions de TVA', 2022, 'Arrêté n° 013 du 15/04/2022 : suspension de la TVA à l’importation et à la vente', ['tva'], ['TVA'], { url: B + '2025/10/arrete013.pdf' }),
  L('l-082-12', 'Exonérations et suspensions de TVA', 2012, 'Arrêté n° 082 du 02/03/2012 : exonération de TVA des missions diplomatiques et consulaires', ['tva'], ['TVA'], { url: B + '2025/10/ArreteMin082.pdf' }),
  L('l-076-12', 'Exonérations et suspensions de TVA', 2012, 'Arrêté n° 076/2012 : marchés publics à financement extérieur', ['tva'], ['TVA'], { url: B + '2025/10/Arrete_Ministeriel_076_2012_0.pdf' }),
  L('l-101-12', 'Exonérations et suspensions de TVA', 2012, 'Arrêté n° 101 du 26/09/2012 : suspension de la TVA sur des produits de première nécessité', ['tva'], ['TVA'], { url: B + '2025/10/Arrete_num_101.pdf' }),
  L('l-092-12', 'Exonérations et suspensions de TVA', 2012, 'Arrêté n° 092 du 29/06/2012 modifiant l’arrêté n° 071/2011 (suspension de TVA)', ['tva'], ['TVA'], { url: B + '2025/10/Arrete_092.pdf' }),
  L('l-12049', 'Exonérations et suspensions de TVA', 2012, 'Décret n° 12/049 du 20/12/2012 : suspension de la TVA sur le blé, la farine de blé et le pain', ['tva'], ['TVA'], { url: B + '2025/10/decret_12049.pdf', note: 'Suspension prise pour douze mois.' }),
  L('l-12048', 'Exonérations et suspensions de TVA', 2012, 'Décret n° 12/048 du 20/12/2012 : allègement pour les véhicules de transport en commun', ['tva'], ['TVA'], { url: B + '2025/10/decret_12048.pdf' }),
  L('l-12047', 'Exonérations et suspensions de TVA', 2012, 'Décret du 20/12/2012 : suspension des droits de douane et de la TVA sur la farine de maïs', ['tva'], ['TVA'], { url: B + '2025/10/decret12047.pdf', note: 'Suspension prise pour douze mois. Le numéro n’est pas lisible avec certitude (12/044 sur la page, 12047 dans le nom du fichier).' }),
  L('l-004', 'Bénéfices, revenus et petites entreprises', 2012, 'Ordonnance-loi n° 004/2012 du 21/09/2012 modifiant l’ordonnance-loi n° 69/009 (impôts cédulaires)', ['assiette'], ['IBP', 'IPR', 'IM'], { url: B + '2025/10/ord-loi-004.pdf', note: AVANT26 }),
  L('l-003', 'Bénéfices, revenus et petites entreprises', 2012, 'Ordonnance-loi n° 003/2012 du 21/09/2012 : régime fiscal des entreprises de petite taille', ['assiette'], ['IBP'], { url: B + '2025/10/ord-loi-003.pdf', note: AVANT26 }),
  L('l-002', 'Bénéfices, revenus et petites entreprises', 2012, 'Ordonnance-loi n° 002/2012 du 21/09/2012 modifiant l’ordonnance-loi n° 90-046 (petit commerce)', ['assiette'], ['IBP'], { url: B + '2025/10/ord-loi-002.pdf' }),
  L('l-015-17', 'Bénéfices, revenus et petites entreprises', 2017, 'Arrêté n° 015 du 12/08/2017 : IPR forfaitaire du personnel domestique et des micro-entreprises', ['assiette'], ['IPR'], { url: B + '2025/10/numerisation0254.pdf', note: AVANT26 }),
  L('l-117-13', 'Bénéfices, revenus et petites entreprises', 2013, 'Arrêté n° 117 du 14/03/2013 : échéances de l’IBP des petites et micro-entreprises, à titre exceptionnel', ['assiette', 'recouvrement'], ['IBP'], { url: B + '2025/10/Arrete_min117.pdf', note: AVANT26 }),
  L('l-002-17', 'Véhicules', 2017, 'Arrêté n° 002 du 18/01/2017 : majoration de la taxe d’immatriculation des véhicules', ['assiette'], ['Véhicules'], { url: B + '2025/10/arret-min-1.pdf' }),
  L('l-auve', 'Comptabilité et droit des affaires', 2023, 'Acte uniforme OHADA du 17/10/2023 : recouvrement et voies d’exécution', ['recouvrement', 'contentieux'], ['Procédures'], { auteur: 'OHADA', ref: 'J.O. OHADA du 15/11/2023', url: 'https://www.ohada.com/uploads/actualite/7010/J.O._special_AUVE_15.11.2023.pdf', note: 'Remplace l’acte de 1998 pour les mesures engagées depuis février 2024. Le support de cours sur les actes de l’huissier cite encore l’acte de 1998.' }),
  L('l-007-18', 'Réévaluation des immobilisations', 2018, 'Arrêté n° 007 du 26/02/2018 : coefficients de réévaluation, bilans clos au 31/12/2017', ['assiette', 'controle'], ['IBP'], { url: B + '2025/10/numerisation0301.pdf' }),
  L('l-003-17', 'Réévaluation des immobilisations', 2017, 'Arrêté n° 003 du 03/03/2017 : coefficients de réévaluation, bilans clos au 31/12/2016', ['assiette', 'controle'], ['IBP'], { url: B + '2025/10/numerisation0334.pdf' }),
  L('l-114-13', 'Réévaluation des immobilisations', 2013, 'Arrêté n° 114 du 20/02/2013 : coefficients de réévaluation', ['assiette', 'controle'], ['IBP'], { url: B + '2025/10/numerisation0114.pdf' }),
  L('l-cm', 'Mines', 2018, 'Code minier, textes coordonnés 2018 (texte intégral)', ['mines', 'controle'], ['Mines'], { ref: 'JO n° spécial du 03/05/2018', plein: 'CM2018', fiche: 'CM2018' }),
  L('l-rm', 'Mines', 2018, 'Règlement minier, textes coordonnés 2018 (texte intégral)', ['mines', 'controle'], ['Mines'], { ref: 'JO n° spécial du 12/06/2018', plein: 'RM2018', fiche: 'RM2018' }),
  L('l-cm02', 'Mines', 2002, 'Loi n° 007/2002 du 11/07/2002 portant Code minier (texte d’origine)', ['mines'], ['Mines'], { url: B + '2025/10/Code-Minier.pdf', note: 'Texte d’origine, modifié en 2018 : préférez les textes coordonnés.' }),
  L('l-2332', 'Mines', 2023, 'Décret n° 23/32 du 26/08/2023 : recouvrement et répartition de la redevance minière', ['mines', 'recouvrement'], ['Mines'], { fiche: 'D23032', prive: true }),
  L('l-18042', 'Mines', 2018, 'Décret n° 18/042 du 24/11/2018 : substances minérales stratégiques', ['mines'], ['Mines'], { fiche: 'D18042', prive: true }),
  L('l-sup18', 'Mines', 2018, 'Arrêté du 27/02/2018 : recouvrement des droits superficiaires', ['mines', 'recouvrement'], ['Mines'], { prive: true }),
  L('l-dia23', 'Mines', 2023, 'Arrêté interministériel n° 00081 (Mines) et 006 (Finances) du 14/03/2023 : exploitation artisanale, droits et taxes des comptoirs', ['mines'], ['Mines'], { prive: true }),
  L('l-env16', 'Mines', 2016, 'Arrêté interministériel n° 059 (Environnement) et n° 094 (Finances) du 22/07/2016 : taux des droits, taxes et redevances de l’Environnement', ['mines'], ['Mines'], { prive: true }),
  L('l-tax17', 'Mines', 2017, 'Arrêté interministériel de 2017 (Environnement et Finances) : taxes d’installation des établissements classés de catégorie Ia', ['mines'], ['Mines'], { prive: true }),
  L('l-ohada', 'Comptabilité et droit des affaires', 2017, 'Acte uniforme OHADA relatif au droit comptable et à l’information financière', ['controle', 'assiette'], ['Tous'], { auteur: 'OHADA', fiche: 'AUOHC', prive: true }),
  L('l-auohc00', 'Comptabilité et droit des affaires', 2000, 'Acte uniforme OHADA de 2000 sur les comptabilités des entreprises', ['controle'], ['Tous'], { auteur: 'OHADA', prive: true, note: 'Remplacé par l’acte uniforme de 2017.' }),
  L('l-prov', 'Provinces, investissements et autres', 2013, 'Ordonnance-loi n° 13/001 du 23/02/2013 : nomenclature des impôts des provinces et des entités décentralisées', ['assiette', 'contentieux'], ['Tous'], { url: B + '2025/10/dgrad-code.pdf' }),
  L('l-inv', 'Provinces, investissements et autres', 2002, 'Loi n° 004/2002 du 21/02/2002 portant Code des investissements', ['contentieux'], ['Tous'], { url: B + '2025/10/Code-des-investissements.pdf' }),
  L('l-for', 'Provinces, investissements et autres', 2002, 'Loi n° 011/2002 du 29/08/2002 portant Code forestier', ['contentieux'], ['Tous'], { url: B + '2025/10/Code-forestier.pdf', note: 'Le site de la DGI écrit « n° 001/2002 » ; le texte porte le n° 011/2002.' }),
  L('l-veh', 'Provinces, investissements et autres', 2017, 'Arrêté n° 002 de janvier 2017 : taxe d’immatriculation des véhicules', ['assiette'], ['Véhicules'], { url: B + '2025/10/arret-min.pdf' }),
  L('l-dou', 'Provinces, investissements et autres', 2010, 'Ordonnance-loi n° 10/002 du 20/08/2010 portant Code des douanes', ['contentieux', 'mines'], ['Tous'], { fiche: 'CDOUANES', prive: true }),
  L('l-doudg', 'Provinces, investissements et autres', 2011, 'Décision DG/DGDA n° 296 du 11/08/2011 : mesures d’application du Code des douanes', ['contentieux'], ['Tous'], { prive: true }),
  L('l-env', 'Provinces, investissements et autres', 2023, 'Ordonnance-loi n° 23/007 du 03/03/2023 : protection de l’environnement', ['mines'], ['Tous'], { fiche: 'OL23007', prive: true }),

  // ---------------------------------------------------------------- Cours
  C('c-notions', 'Techniques de vérification', 'Techniques de vérification 1 : notions de contrôle fiscal', ['controle', 'formation'], ['Procédures'], { an: 2026, auteur: 'École nationale des finances', fiche: 'NOTIONS' }),
  C('c-csp', 'Techniques de vérification', 'Techniques de vérification 2 : contrôle sur pièces', ['controle', 'formation'], ['Tous'], { an: 2026, auteur: 'École nationale des finances', fiche: 'CSP' }),
  C('c-sp1', 'Techniques de vérification', 'Techniques de vérification 3 : contrôle sur place, chapitres 1 à 5', ['controle', 'formation'], ['Tous'], { an: 2026, auteur: 'École nationale des finances', fiche: 'SP1' }),
  C('c-sp2', 'Techniques de vérification', 'Techniques de vérification 4 : contrôle sur place, chapitres 6 à 11', ['controle', 'formation'], ['Tous'], { an: 2026, auteur: 'École nationale des finances', fiche: 'SP2' }),
  C('c-avis', 'Techniques de vérification', 'Techniques de vérification 5 : avis de redressement', ['controle', 'formation'], ['Tous'], { an: 2026, auteur: 'École nationale des finances', fiche: 'AVIS' }),
  C('c-info', 'Techniques de vérification', 'Vérification de comptabilité informatisée', ['controle', 'formation'], ['Tous'], { auteur: 'École nationale des finances', fiche: 'INFO' }),
  C('c-is', 'Impôts sur les revenus', 'Module de formation : impôt sur les sociétés', ['assiette', 'formation'], ['IS'], { auteur: 'Kabwa, pour la DGI', fiche: 'KABWA_IS' }),
  C('c-irpp', 'Impôts sur les revenus', 'Module de formation : impôt sur le revenu des personnes physiques', ['assiette', 'formation'], ['IRPP'], { auteur: 'Kabwa, pour la DGI', fiche: 'KABWA_IRPP' }),
  C('c-pt2', 'Impôts sur les revenus', 'Prix de transfert II', ['controle', 'formation'], ['IS'], { an: 2026, auteur: 'Robert Umba di Ndangi', fiche: 'PT' }),
  C('c-pt1', 'Impôts sur les revenus', 'Prix de transfert (2020-2021)', ['controle', 'formation'], ['IBP'], { an: 2021 }),
  C('c-recouv', 'Procédures, recouvrement et contentieux', 'Cours de recouvrement', ['recouvrement', 'formation'], ['Procédures'], { auteur: 'Prof. Mbambu', fiche: 'RECOUV' }),
  C('c-ctxrec', 'Procédures, recouvrement et contentieux', 'Contentieux du recouvrement', ['recouvrement', 'contentieux', 'formation'], ['Procédures'], { an: 2021, auteur: 'Roger Mbambu Munoki', fiche: 'CTX_RECOUV', note: 'Délais modifiés depuis (art. 43 LF n° 24/011) : voir la procédure de l’application.' }),
  C('c-proc', 'Procédures, recouvrement et contentieux', 'Procédures fiscales', ['controle', 'contentieux', 'formation'], ['Procédures'], { an: 2025, ref: 'Année 2024-2025', auteur: 'Prof. Jean-Jacques Lubemba Kashama', fiche: 'JJL' }),
  C('c-comptes', 'Procédures, recouvrement et contentieux', 'Gestion des comptes des contribuables', ['assiette', 'formation'], ['Tous'], { an: 2024, auteur: 'Yves Madi Lubuese', fiche: 'GESTCPT' }),
  C('c-sycebnl', 'Comptabilité et analyse', 'Comptabilité des entités à but non lucratif (SYCEBNL)', ['controle', 'formation'], ['Tous'], { an: 2026, auteur: 'Yvon Zebo Monkolo', fiche: 'SYCEBNL' }),
  C('c-analyse', 'Comptabilité et analyse', 'Plan d’analyse financière', ['controle', 'formation'], ['Tous']),
  C('c-assur', 'Comptabilité et analyse', 'Plan comptable des assurances : chapitre 2 et exercices', ['controle', 'formation'], ['Tous']),

  // ---------------------------------------------------------------- Autres documents
  P('a-manuel', 'autres', 'Mines', 'Manuel des procédures de traçabilité des produits miniers, 2e édition', ['mines'], ['Mines'], { an: 2014, auteur: 'Ministères des Mines et des Finances', fiche: 'MANUEL2014' }),
  P('a-nrgi', 'autres', 'Mines', 'La fiscalité du nouveau code minier de la RDC', ['mines'], ['Mines'], { an: 2018, auteur: 'Thomas Lassourd (NRGI)', note: 'Analyse d’un organisme privé : ce n’est pas un texte de loi.' }),
  P('a-itie26', 'autres', 'Mines', 'Modélisation fiscale de projets miniers', ['mines', 'controle'], ['Mines'], { an: 2026, auteur: 'ITIE-RDC', fiche: 'ITIE_MODEL2026' }),
  P('a-itie23', 'autres', 'Mines', 'Rapport ITIE-RDC 2023', ['mines'], ['Mines'], { an: 2025, auteur: 'ITIE-RDC' }),
  P('a-syscohada', 'autres', 'Comptabilité', 'SYSCOHADA révisé : texte final (1 204 pages)', ['controle'], ['Tous'], { an: 2017, auteur: 'OHADA' }),
  P('a-senat', 'autres', 'Travaux parlementaires', 'Loi IS et IRPP : version adoptée par le Sénat en novembre 2023', ['contentieux'], ['IS', 'IRPP'], { an: 2023, fiche: 'SENAT23', note: 'Version parlementaire : seul le Journal officiel fait foi.' }),
];
