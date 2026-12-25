// Moteur commun du contrôle guidé : définitions des données requises, étapes de calcul motivées,
// manquements, verdict. Chaque règle renvoie à un article (src/knowledge/textes.ts) ou à un document source.
import { fmtSource, type Source } from '../knowledge/sources';
import { piecesEffectives } from '../knowledge/config';
import { citation } from '../knowledge/textes';
import { r2, fmt } from './num';
import { jourLocal } from './dates';
import { moisRetardAssiette, moisRetardMoratoire, interetRetard } from './penalites';

export type TypeChamp = 'montant' | 'nombre' | 'taux' | 'date' | 'texte' | 'bool' | 'choix' | 'table';
export type GroupeChamp = 'declaration' | 'comptabilite' | 'controle';
export interface Colonne { id: string; libelle: string; type: 'montant' | 'nombre' | 'texte' | 'bool' }
export interface Champ {
  id: string; libelle: string; type: TypeChamp; groupe: GroupeChamp;
  requis?: boolean; aide?: string; options?: { v: string; l: string }[]; colonnes?: Colonne[];
  textes?: string[]; // ids de textes officiels
}
export type Ligne = Record<string, number | string | boolean>;
export type Valeurs = Record<string, number | string | boolean | Ligne[] | undefined>;

export interface PieceRequise {
  id: string; libelle: string; textes: string[]; sources?: Source[];
  condition?: (v: Valeurs) => boolean; // pièce exigée seulement si la condition est vraie
  conditionLibelle?: string;
  sanction?: string; // texte de la sanction quand elle est prévue par un article lu
}

export interface Etape {
  libelle: string; formule?: string; valeurs?: string; resultat: number | string;
  unite?: 'FC' | '%' | 'mois' | '' ; textes?: string[]; sources?: Source[]; alerte?: boolean;
}
export type Gravite = 'majeur' | 'mineur' | 'information';
export interface Manquement {
  id: string; gravite: Gravite; libelle: string; faits: string; droit: string; textes: string[];
  consequence: string; montantDroits?: number; procedure?: 'contradictoire' | 'office';
}
export type CodeVerdict = 'conforme' | 'redressement' | 'taxation_office' | 'incomplet';
export interface Verdict { code: CodeVerdict; libelle: string; motivation: string; textes: string[] }
export interface ChefPropose {
  impot: string; exercice: string; libelle: string; faits: string; droit: string; conclusion: string;
  montant: number; procedure: 'contradictoire' | 'office'; echeance?: string;
}
export interface Resultat {
  etapes: Etape[]; manquements: Manquement[]; manquantes: string[]; verdict: Verdict; chefs: ChefPropose[];
  synthese: { libelle: string; montant: number }[];
}

export interface Contexte {
  periode: string; // AAAA (annuel) ou AAAA-MM (mensuel)
  taux: (id: string) => number;
  piecesFournies: Set<string>;
  dateControle?: string; // date de référence pour les retards (par défaut : aujourd'hui)
}

export interface Module {
  id: string; impot: string; libelle: string; regime: 'L23053' | 'OL69' | 'commun';
  periodicite: 'annuel' | 'mensuel'; resume: string; textes: string[];
  champs: Champ[]; pieces: PieceRequise[];
  calculer: (v: Valeurs, ctx: Contexte) => Resultat;
}

// ---------------- Outils ----------------
export const n = (v: Valeurs, k: string): number => {
  const x = v[k];
  return typeof x === 'number' && Number.isFinite(x) ? x : 0;
};
export const s = (v: Valeurs, k: string): string => (typeof v[k] === 'string' ? (v[k] as string) : '');
export const b = (v: Valeurs, k: string): boolean => v[k] === true;
export const lignes = (v: Valeurs, k: string): Ligne[] => (Array.isArray(v[k]) ? (v[k] as Ligne[]) : []);
export const ln = (l: Ligne, k: string): number => (typeof l[k] === 'number' ? (l[k] as number) : 0);
export const renseigne = (v: Valeurs, k: string): boolean => v[k] !== undefined && v[k] !== '' && !(Array.isArray(v[k]) && !(v[k] as Ligne[]).length);
export const F = (x: number) => fmt(x, 2) + ' FC';
export const P = (x: number) => fmt(x * 100, 2) + ' %';

/** Art. 150 Loi 23/053 : arrondi à l'unité, puis à la centaine de FC (tranche ≥ 50 FC → centaine supérieure). */
export function arrondi150(x: number): number {
  const u = Math.round(x);
  return Math.sign(u) * Math.round(Math.abs(u) / 100) * 100;
}

/** Échéance mensuelle : jour J du mois qui suit la période AAAA-MM. */
export function echeanceMois(periode: string, jour = 15): string {
  const [y, m] = periode.split('-').map(Number);
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-${String(jour).padStart(2, '0')}`;
}
export const aujourdhui = () => jourLocal();
/** AAAA-MM-JJ → JJ/MM/AAAA. */
export const fr = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : d);
/** Art. 110 bis Loi 004/2003 : un dernier jour non ouvrable (samedi, dimanche) est reporté au premier jour ouvrable suivant.
 *  Les jours fériés ne sont pas connus de l'application. */
export function jourOuvrableSuivant(d: string): string {
  const x = new Date(d + 'T12:00:00Z');
  while (x.getUTCDay() === 0 || x.getUTCDay() === 6) x.setUTCDate(x.getUTCDate() + 1);
  return x.toISOString().slice(0, 10);
}

export const SOURCES_TEXTES = (ids: string[]) => ids.map(citation).join(' ; ');

/**
 * Contrôle commun des délais de déclaration et de paiement, et de l'insuffisance de droits.
 * Retourne les étapes et manquements correspondants.
 */
export function controleDelais(o: {
  impot: string; exercice: string; echeance: string; textesEcheance: string[];
  deposee: boolean; dateDepot: string; apresMiseEnDemeure: boolean;
  droitsDus: number; droitsDeclares: number; droitsPayes: number; datePaiement: string; dateRef: string;
  etapes: Etape[]; manquements: Manquement[]; chefs: ChefPropose[]; libelleDroits: string; office?: boolean;
}) {
  const { etapes, manquements } = o;
  etapes.push({ libelle: 'Date limite de déclaration et de paiement', resultat: o.echeance, textes: o.textesEcheance });
  if (!o.deposee) {
    manquements.push({
      id: 'non-depot', gravite: 'majeur', libelle: 'Défaut de déclaration',
      faits: `Aucune déclaration ${o.impot} n’a été souscrite pour ${o.exercice} (échéance ${o.echeance}).`,
      droit: 'Sauf récidive, le redevable défaillant reçoit une lettre de relance valant mise en demeure (5 jours pour régulariser, art. 5). L’absence de déclaration entraîne la taxation d’office (art. 41), notifiée par un avis de taxation d’office (art. 42), avec une majoration de 50 % (100 % en récidive) et un intérêt de 2 % par mois plafonné à 50 % (art. 89).',
      textes: ['L004.5', 'L004.41', 'L004.42', 'L004.89'],
      consequence: o.droitsDus > 0 ? `Droits reconstitués d’office : ${F(o.droitsDus)}.` : 'Droits à reconstituer d’office à partir des éléments en possession de l’administration.',
      montantDroits: o.droitsDus, procedure: 'office',
    });
  } else if (o.dateDepot && o.dateDepot > o.echeance) {
    const maj = r2(o.droitsDeclares * 0.25);
    manquements.push({
      id: 'depot-tardif', gravite: 'majeur', libelle: 'Déclaration souscrite hors délai',
      faits: `Déclaration déposée le ${o.dateDepot} pour une échéance au ${o.echeance}.`,
      droit: o.apresMiseEnDemeure
        ? 'Déclaration déposée après la mise en demeure : la régularisation spontanée (art. 89, al. 1) n’est plus ouverte ; les cas de taxation d’office sont énumérés à l’art. 41.'
        : 'Régularisation avant mise en demeure et dans le délai de l’art. 5 : majoration de 25 % du montant de l’impôt déclaré (art. 89, al. 1).',
      textes: o.apresMiseEnDemeure ? ['L004.5', 'L004.41', 'L004.89', 'L004.93bis'] : ['L004.5', 'L004.89'],
      consequence: o.apresMiseEnDemeure ? 'Procédure de taxation d’office (art. 41) ; amendes de l’art. 93 bis selon le cas.' : `Majoration de 25 % : ${F(maj)}.`,
      procedure: o.apresMiseEnDemeure ? 'office' : undefined,
    });
  }
  const ecart = r2(o.droitsDus - o.droitsDeclares);
  etapes.push({ libelle: `${o.libelleDroits} : dû selon le contrôle − déclaré`, formule: 'écart = dû − déclaré', valeurs: `${F(o.droitsDus)} − ${F(o.droitsDeclares)}`, resultat: ecart, unite: 'FC', alerte: ecart > 0.5 });
  if (o.deposee && ecart > 0.5) {
    const proc = o.office ? 'office' : 'contradictoire';
    manquements.push({
      id: 'insuffisance', gravite: 'majeur', libelle: `Insuffisance de droits déclarés (${o.libelleDroits})`,
      faits: `Montant dû selon le contrôle : ${F(o.droitsDus)} ; montant déclaré : ${F(o.droitsDeclares)} ; insuffisance : ${F(ecart)}.`,
      droit: proc === 'contradictoire'
        ? 'Les insuffisances sont notifiées par un avis de redressement motivé (art. 36), le contribuable dispose de 20 jours pour répondre (art. 37) ; majoration de 20 % (40 % en récidive) et intérêt de retard de 2 % par mois plafonné à 50 % (art. 89).'
        : 'Taxation d’office (art. 41-42) ; majoration de 50 % (100 % en récidive) et intérêt de 2 % par mois plafonné à 50 % (art. 89).',
      textes: proc === 'contradictoire' ? ['L004.36', 'L004.37', 'L004.89'] : ['L004.41', 'L004.42', 'L004.89'],
      consequence: `Droits éludés : ${F(ecart)}.`, montantDroits: ecart, procedure: proc,
    });
    o.chefs.push({
      impot: o.impot, exercice: o.exercice, libelle: `Insuffisance de droits déclarés (${o.libelleDroits}) ${o.exercice}`,
      faits: `Le contrôle établit les droits (${o.libelleDroits}) dus à ${F(o.droitsDus)} contre ${F(o.droitsDeclares)} déclarés.`,
      droit: SOURCES_TEXTES(proc === 'contradictoire' ? ['L004.36', 'L004.37', 'L004.89'] : ['L004.41', 'L004.89']),
      conclusion: `Supplément de ${F(ecart)} à mettre à charge du contribuable.`, montant: ecart, procedure: proc, echeance: o.echeance,
    });
  } else if (!o.deposee && o.droitsDus > 0) {
    o.chefs.push({
      impot: o.impot, exercice: o.exercice, libelle: `Taxation d’office ${o.impot} ${o.exercice} (défaut de déclaration)`,
      faits: `Absence de déclaration ; droits reconstitués : ${F(o.droitsDus)}.`, droit: SOURCES_TEXTES(['L004.41', 'L004.42', 'L004.89']),
      conclusion: `Imposition d’office de ${F(o.droitsDus)}.`, montant: r2(o.droitsDus), procedure: 'office', echeance: o.echeance,
    });
  }
  // Paiement
  const impaye = r2(Math.min(o.droitsDeclares, Math.max(0, o.droitsDeclares - o.droitsPayes)));
  if (o.deposee && o.droitsDeclares > 0) {
    const paiementTardif = o.datePaiement && o.datePaiement > o.echeance;
    if (impaye > 0.5 && !paiementTardif && o.dateRef <= o.echeance) {
      // l'échéance n'est pas encore atteinte à la date de référence : simple information
      etapes.push({ libelle: `Reste à payer avant l’échéance du ${o.echeance}`, resultat: impaye, unite: 'FC', textes: ['L23052.57'] });
    } else if (impaye > 0.5 || paiementTardif) {
      const fin = impaye > 0.5 ? o.dateRef : o.datePaiement;
      const mois = moisRetardMoratoire(o.echeance, fin);
      const base = impaye > 0.5 ? impaye : o.droitsDeclares;
      const maj = r2(base * 0.02 * mois);
      manquements.push({
        id: 'paiement', gravite: 'majeur', libelle: impaye > 0.5 ? 'Droits déclarés non payés' : 'Paiement tardif',
        faits: impaye > 0.5 ? `Reste impayé sur les droits déclarés : ${F(impaye)}.` : `Paiement le ${o.datePaiement} pour une échéance au ${o.echeance}.`,
        droit: 'Les droits déclarés sont payés au dépôt (art. 57). Le retard de paiement entraîne une majoration de 2 % par mois, tout mois commencé compté (art. 91).',
        textes: ['L23052.57', 'L004.91'],
        consequence: `${mois} mois × 2 % × ${F(base)} = ${F(maj)} (au ${fin}).`,
      });
    }
  }
  return ecart;
}

/** Intérêt de retard indicatif (art. 89) pour la synthèse. */
export function interetIndicatif(principal: number, echeance: string, dateRef: string) {
  const mois = moisRetardAssiette(echeance, dateRef);
  return interetRetard(Math.max(0, principal), mois);
}

/** Vérifie les pièces exigées et ajoute les manquements correspondants. */
export function controlePieces(pieces: PieceRequise[], v: Valeurs, ctx: Contexte, manquements: Manquement[], etapes: Etape[]) {
  const exigees = piecesEffectives(pieces).filter((p) => !p.condition || p.condition(v));
  const manquantes = exigees.filter((p) => !ctx.piecesFournies.has(p.id));
  etapes.push({ libelle: 'Pièces exigées fournies', resultat: `${exigees.length - manquantes.length} / ${exigees.length}`, alerte: manquantes.length > 0 });
  for (const p of manquantes) {
    manquements.push({
      id: 'piece:' + p.id, gravite: p.sanction ? 'majeur' : 'mineur', libelle: `Pièce manquante : ${p.libelle}`,
      faits: `La pièce « ${p.libelle} » n’a pas été produite${p.conditionLibelle ? ` (${p.conditionLibelle})` : ''}.`,
      droit: `Pièce exigée par ${[SOURCES_TEXTES(p.textes), ...(p.sources ?? []).map(fmtSource)].filter(Boolean).join(' ; ') || 'les documents de la DGI'}.`,
      textes: p.textes, consequence: p.sanction ? p.sanction : 'Demande de production (art. 52 : 20 jours) ; à défaut, éléments à apprécier dans le contrôle.',
    });
  }
}

/** Verdict motivé à partir des manquements et des données manquantes. */
export function verdict(m: Manquement[], manquantes: string[], opts: { office?: boolean } = {}): Verdict {
  if (opts.office || m.some((x) => x.procedure === 'office')) {
    return { code: 'taxation_office', libelle: 'Taxation d’office', motivation: 'Un cas de taxation d’office est constaté (absence de déclaration, de comptabilité, de pièces ou de réponse, comptabilité irrégulière ou opposition au contrôle). Les bases sont notifiées par un avis de taxation d’office ; la charge de la preuve incombe au redevable.', textes: ['L004.41', 'L004.42', 'L004.89'] };
  }
  if (m.some((x) => x.gravite === 'majeur')) {
    return { code: 'redressement', libelle: 'Redressement contradictoire', motivation: 'Des insuffisances, inexactitudes ou omissions sont constatées : elles sont notifiées par un avis de redressement chiffré et motivé ; le contribuable dispose de vingt jours pour confirmer ou présenter ses observations ; la charge de la preuve incombe à l’administration.', textes: ['L004.36', 'L004.37', 'L004.89'] };
  }
  if (manquantes.length) {
    return { code: 'incomplet', libelle: 'Contrôle incomplet', motivation: `Données requises non renseignées : ${manquantes.join(', ')}. Elles peuvent être demandées au contribuable (art. 52 : vingt jours).`, textes: ['L004.52'] };
  }
  return { code: 'conforme', libelle: m.length ? 'Conforme (observations mineures)' : 'Conforme', motivation: 'Aucune insuffisance n’est constatée sur les éléments contrôlés. Le résultat du contrôle est notifié au contribuable même en cas de non-lieu (art. 37).', textes: ['L004.37'] };
}

export function manquantes(champs: Champ[], v: Valeurs): string[] {
  return champs.filter((c) => c.requis && !renseigne(v, c.id)).map((c) => c.libelle);
}
