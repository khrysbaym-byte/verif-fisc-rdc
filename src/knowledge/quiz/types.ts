import type { Source } from '../sources';

// Banque d'entraînement : chaque question porte sa fiche de référence (texte, article, source).
// Aucune question n'est inventée : elles proviennent des taux et textes déjà sourcés de l'application,
// des questions rédigées à partir des documents fournis (article relu), ou de gabarits de calcul
// dont la réponse est produite par les moteurs de l'application.

export type Niveau = 1 | 2 | 3 | 4;
export const NIVEAUX: { n: Niveau; l: string; c: string }[] = [
  { n: 1, l: 'Débutant', c: '#6c9a8b' },
  { n: 2, l: 'Intermédiaire', c: '#457b9d' },
  { n: 3, l: 'Confirmé', c: '#1d3557' },
  { n: 4, l: 'Expert', c: '#7a3b52' },
];
export const nomNiveau = (n: Niveau) => NIVEAUX[n - 1].l;

export type Regime = 'avant2026' | '2026' | 'permanent';
export const NOM_REGIME: Record<Regime, string> = { avant2026: 'Avant 2026', '2026': 'Régime 2026', permanent: 'Permanent' };

export const MATIERES = {
  procedure: 'Procédure fiscale',
  is: 'IS (Loi 23/053)',
  irpp: 'IRPP',
  ibp: 'IBP (avant 2026)',
  ipr: 'IPR / IERE',
  tva: 'TVA',
  im: 'IM / RCM',
  ibppe: 'IBPPE / non-résidents',
  prelevements: 'Prélèvements et retenues',
  minier: 'Fiscalité minière',
  recouvrement: 'Recouvrement',
  contentieux: 'Contentieux',
  assiette: 'Assiette et pénalités',
  prix_transfert: 'Prix de transfert',
  finances_publiques: 'Finances publiques (LF 2026)',
  reformes: 'Réformes 2026',
  facture: 'Facture normalisée',
  comptabilite: 'Comptabilité et amortissements',
  reconstitution: 'Reconstitution du CA',
  social: 'Charges sociales',
} as const;
export type Matiere = keyof typeof MATIERES;

export interface Fiche {
  texte: string; // ex. « Loi n° 004/2003 »
  article?: string;
  vigueur?: string;
  version?: string;
  source: Source;
  validee: string; // date de dernière vérification (AAAA-MM-JJ)
}

export interface Lettre {
  lettre: string;
  designation: string; // élément de l'énoncé
  valeur: number;
  base: string; // base légale ou source de la donnée / de la règle
  calcul?: string; // formule si la lettre est calculée
}

export interface Formule { expression: string; lettres: Lettre[] }

export type TypeQ = 'qcm' | 'vraifaux' | 'calcul' | 'cas';

export interface Etape { question: string; reponse: number; tolerance?: number; formule?: Formule; correction: string[] }

export interface Question {
  id: string;
  matiere: Matiere;
  regime: Regime;
  niveau: Niveau;
  type: TypeQ;
  titre?: string;
  enonce: string;
  /** QCM / vrai-faux : choix et index de la bonne réponse. */
  choix?: string[];
  bonne?: number;
  /** Calcul : réponse numérique (une étape) ; `etapes` pour un dossier à plusieurs questions. */
  reponse?: number;
  tolerance?: number;
  etapes?: Etape[];
  formule?: Formule;
  correction: string[];
  fiche: Fiche;
  /** « Le contribuable face au fisc » : faits / problème juridique. */
  faits?: string;
  probleme?: string;
  /** Cas généré aléatoirement à partir d'un gabarit (données fictives). */
  genere?: { gabarit: string; graine: number };
  origine: 'taux' | 'texte' | 'redigee' | 'corrige' | 'gabarit';
}

/** Ce qui distingue une question dans une liste : pour un cas juridique, son problème (l'énoncé peut être générique). */
export const intitule = (q: Question) => q.probleme || q.enonce;

export const VALIDEE = '2026-12-24';
