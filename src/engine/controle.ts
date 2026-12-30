// Moteur commun du contrôle guidé : définitions des données requises, étapes de calcul motivées,
// manquements, verdict. Chaque règle renvoie à un article (src/knowledge/textes.ts) ou à un document source.
import { fmtSource, type Source } from '../knowledge/sources';
import { piecesEffectives } from '../knowledge/config';
import { citation } from '../knowledge/textes';
import { r2, fmt, pctCourt } from './num';
import { jourLocal, echeanceReportee, alerteFerie } from './dates';
import { moisRetardAssiette, moisRetardMoratoire, interetRetard } from './penalites';

export type TypeChamp = 'montant' | 'nombre' | 'taux' | 'date' | 'texte' | 'bool' | 'choix' | 'table';
export type GroupeChamp = 'declaration' | 'comptabilite' | 'controle';
export interface Colonne { id: string; libelle: string; type: 'montant' | 'nombre' | 'texte' | 'bool' | 'choix'; options?: { v: string; l: string }[] }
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
  /** Pièce dont l'article dépend de la période : ce qui change, ou null si la pièce n'est pas exigée cette année-là. */
  pour?: (periode: string) => { textes?: string[]; sanction?: string } | null;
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
export type CodeVerdict = 'conforme' | 'redressement' | 'taxation_office' | 'incomplet' | 'penalites';
export interface Verdict { code: CodeVerdict; libelle: string; motivation: string; textes: string[] }
export interface ChefPropose {
  impot: string; exercice: string; libelle: string; faits: string; droit: string; conclusion: string;
  montant: number; procedure: 'contradictoire' | 'office'; echeance?: string;
  /** Montant en devise sans taux de change saisi : ne peut pas entrer dans l'avis, établi en FC. */
  aConvertir?: string;
}
export interface Resultat {
  etapes: Etape[]; manquements: Manquement[]; manquantes: string[]; verdict: Verdict; chefs: ChefPropose[];
  synthese: { libelle: string; montant: number; /** Absente : francs congolais. */ unite?: string }[];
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
/** Oui, non, ou sans réponse (undefined) : une question sans réponse n'est pas un « non ». */
export const ouiNon = (v: Valeurs, k: string): boolean | undefined => (typeof v[k] === 'boolean' ? (v[k] as boolean) : undefined);
export const lignes = (v: Valeurs, k: string): Ligne[] => (Array.isArray(v[k]) ? (v[k] as Ligne[]) : []);
export const ln = (l: Ligne, k: string): number => (typeof l[k] === 'number' ? (l[k] as number) : 0);
export const renseigne = (v: Valeurs, k: string): boolean => v[k] !== undefined && v[k] !== '' && !(Array.isArray(v[k]) && !(v[k] as Ligne[]).length);
export const F = (x: number) => fmt(x, 2) + ' FC';
export const P = (x: number) => fmt(x * 100, 2) + ' %';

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
export { arrondi150 } from './num';
export { jourOuvrableSuivant, echeanceReportee, alerteFerie } from './dates';

export const SOURCES_TEXTES = (ids: string[]) => ids.map(citation).join(' ; ');

/**
 * Contrôle commun des délais de déclaration et de paiement, et de l'insuffisance de droits.
 * Retourne l'écart et complète les étapes, manquements et chefs correspondants.
 * L'échéance qui tombe un samedi ou un dimanche est reportée au premier jour ouvrable (art. 110 bis).
 */
export function controleDelais(o: {
  impot: string; exercice: string; echeance: string; textesEcheance: string[];
  /** undefined : l'agent n'a pas encore répondu ; aucun manquement n'est alors relevé. */
  deposee: boolean | undefined; dateDepot: string; apresMiseEnDemeure: boolean;
  droitsDus: number; droitsDeclares: number; droitsPayes: number; datePaiement: string; dateRef: string;
  etapes: Etape[]; manquements: Manquement[]; chefs: ChefPropose[]; libelleDroits: string; office?: boolean;
  /** Part de droitsPayes versée avant la déclaration (acomptes, retenues subies) : jamais en retard. */
  payesAvant?: number;
  /** false : montant payé laissé vide → retard non vérifiable (un 0 saisi vaut « rien payé »). */
  paiementSaisi?: boolean;
  /** Motifs de droit propres à l'impôt, placés avant la procédure. */
  motif?: { droit: string; textes: string[] };
  taux?: (id: string) => number;
  /** Donnée manquante qui change l'impôt : aucun montant n'est réclamé tant qu'elle n'est pas saisie. */
  bloque?: string;
  /** Écart toléré (arrondis), en FC. */
  tolerance?: number;
}) {
  const { etapes, manquements } = o;
  const lim = echeanceReportee(o.echeance);
  const reporte = lim !== o.echeance;
  const tMaj = o.taux ? o.taux('int.moratoire') : 0.02;
  etapes.push({ libelle: 'Date limite de déclaration et de paiement' + (reporte ? ` : le ${fr(o.echeance)} n’est pas ouvrable, report au premier jour ouvrable suivant (sauf échéance avancée par un communiqué de la DGI)` : ''), resultat: lim, textes: [...o.textesEcheance, ...(reporte ? ['L004.110bis'] : [])] });
  const ferie = alerteFerie(lim);
  if (ferie) etapes.push({ libelle: ferie, resultat: 'à vérifier', textes: ['L004.110bis'], alerte: true });
  const depotTardif = !!o.deposee && !!o.dateDepot && o.dateDepot > lim;
  const avantTerme = o.deposee === false && o.dateRef <= lim;
  if (o.deposee === undefined) {
    etapes.push({ libelle: 'Déclaration souscrite : réponse non saisie, dépôt et droits non contrôlés', resultat: 'à compléter', alerte: true });
  } else if (avantTerme) {
    etapes.push({ libelle: `Déclaration non encore souscrite : la date limite du ${fr(lim)} n’est pas dépassée`, resultat: 'aucun manquement', textes: o.textesEcheance });
  } else if (!o.deposee) {
    manquements.push({
      id: 'non-depot', gravite: 'majeur', libelle: 'Défaut de déclaration',
      faits: `Aucune déclaration ${o.impot} n’a été souscrite pour ${o.exercice} (échéance ${fr(lim)}).${ferie ? ' ' + ferie + '.' : ''}`,
      droit: 'Sauf récidive, le redevable défaillant reçoit une lettre de relance valant mise en demeure (5 jours pour régulariser, art. 5). L’absence de déclaration entraîne la taxation d’office (art. 41), notifiée par un avis de taxation d’office (art. 42), avec une majoration de 50 % (100 % en récidive) et un intérêt de 2 % par mois plafonné à 50 % (art. 89).',
      textes: ['L004.5', 'L004.41', 'L004.42', 'L004.89'],
      consequence: o.droitsDus > 0 && !o.bloque ? `Droits reconstitués d’office : ${F(o.droitsDus)}.` : 'Droits à reconstituer d’office à partir des éléments en possession de l’administration.',
      ...(o.bloque ? {} : { montantDroits: o.droitsDus }), procedure: 'office',
    });
  } else if (depotTardif) {
    const maj = r2(o.droitsDeclares * 0.25);
    manquements.push({
      id: 'depot-tardif', gravite: 'majeur', libelle: 'Déclaration souscrite hors délai',
      faits: `Déclaration déposée le ${fr(o.dateDepot)} pour une échéance au ${fr(lim)}.${ferie ? ' ' + ferie + '.' : ''}`,
      droit: o.apresMiseEnDemeure
        ? 'Déclaration déposée après la mise en demeure : la régularisation spontanée (art. 89, al. 1) n’est plus ouverte ; les cas de taxation d’office sont énumérés à l’art. 41.'
        : 'Régularisation avant mise en demeure et dans le délai de l’art. 5 : uniquement une majoration de 25 % du montant de l’impôt déclaré (art. 89, al. 1).',
      textes: o.apresMiseEnDemeure ? ['L004.5', 'L004.41', 'L004.89', 'L004.93bis'] : ['L004.5', 'L004.89'],
      consequence: o.apresMiseEnDemeure ? 'Procédure de taxation d’office (art. 41) ; amendes de l’art. 93 bis selon le cas.' : `Majoration de 25 % : ${F(maj)}.`,
      procedure: o.apresMiseEnDemeure ? 'office' : undefined,
    });
  }
  const ecart = r2(o.droitsDus - o.droitsDeclares), tol = o.tolerance ?? 0.5;
  if (o.bloque) etapes.push({ libelle: `${o.bloque} : aucun redressement n’est proposé avant cette réponse`, resultat: 'à compléter', alerte: true });
  etapes.push({ libelle: `${o.libelleDroits} : dû selon le contrôle − déclaré`, formule: 'écart = dû − déclaré', valeurs: `${F(o.droitsDus)} − ${F(o.droitsDeclares)}`, resultat: ecart, unite: 'FC', alerte: ecart > tol && !avantTerme });
  if (o.deposee && ecart > tol && !o.bloque) {
    const proc = o.office ? 'office' : 'contradictoire';
    const textesProc = proc === 'contradictoire' ? ['L004.36', 'L004.37', 'L004.89'] : ['L004.41', 'L004.42', 'L004.89'];
    manquements.push({
      id: 'insuffisance', gravite: 'majeur', libelle: `Insuffisance de droits déclarés (${o.libelleDroits})`,
      faits: `Montant dû selon le contrôle : ${F(o.droitsDus)} ; montant déclaré : ${F(o.droitsDeclares)} ; insuffisance : ${F(ecart)}.`,
      droit: (o.motif ? o.motif.droit + ' ' : '') + (proc === 'contradictoire'
        ? 'Les insuffisances sont notifiées par un avis de redressement motivé (art. 36), le contribuable dispose de 20 jours pour répondre (art. 37) ; majoration de 20 % (40 % en récidive) et intérêt de retard de 2 % par mois plafonné à 50 % (art. 89).'
        : 'Taxation d’office (art. 41-42) ; majoration de 50 % (100 % en récidive) et intérêt de 2 % par mois plafonné à 50 % (art. 89).'),
      textes: [...(o.motif?.textes ?? []), ...textesProc],
      consequence: `Droits éludés : ${F(ecart)}.`, montantDroits: ecart, procedure: proc,
    });
    o.chefs.push({
      impot: o.impot, exercice: o.exercice, libelle: `Insuffisance de droits déclarés (${o.libelleDroits}) ${o.exercice}`,
      faits: `Le contrôle établit les droits (${o.libelleDroits}) dus à ${F(o.droitsDus)} contre ${F(o.droitsDeclares)} déclarés.`,
      droit: SOURCES_TEXTES([...(o.motif?.textes ?? []), ...(proc === 'contradictoire' ? textesProc : ['L004.41', 'L004.89'])]),
      conclusion: `Supplément de ${F(ecart)} à mettre à charge du contribuable.`, montant: ecart, procedure: proc, echeance: lim,
    });
  } else if (o.deposee === false && !avantTerme && o.droitsDus > 0 && !o.bloque) {
    o.chefs.push({
      impot: o.impot, exercice: o.exercice, libelle: `Taxation d’office ${o.impot} ${o.exercice} (défaut de déclaration)`,
      faits: `Absence de déclaration ; droits reconstitués : ${F(o.droitsDus)}.`, droit: SOURCES_TEXTES([...(o.motif?.textes ?? []), 'L004.41', 'L004.42', 'L004.89']),
      conclusion: `Imposition d’office de ${F(o.droitsDus)}.`, montant: r2(o.droitsDus), procedure: 'office', echeance: lim,
    });
  }
  // Paiement : la majoration de l'art. 91 porte sur ce qui a été payé en retard ou reste impayé, pas sur les acomptes versés à temps.
  if (o.deposee && o.droitsDeclares > 0) {
    const payes = Math.min(o.droitsDeclares, Math.max(0, o.droitsPayes));
    const reste = r2(o.droitsDeclares - payes);
    const paiementTardif = !!o.datePaiement && o.datePaiement > lim;
    const artPaiement = lim < '2026-01-01' ? 'L004.57' : 'L23052.57'; // art. 57 dans sa rédaction en vigueur à l'échéance
    let tard = paiementTardif ? r2(Math.max(0, payes - Math.max(0, o.payesAvant ?? 0))) : 0;
    if (reste > 0.5 && o.paiementSaisi === false) {
      etapes.push({ libelle: 'Montant payé non saisi : retard de paiement non vérifiable', resultat: 'à compléter', textes: [artPaiement], alerte: true });
    } else {
      const impaye = reste > 0.5 && o.dateRef > lim ? reste : 0;
      // L'échéance n'est pas encore atteinte à la date de référence : simple information.
      if (reste > 0.5 && !impaye) etapes.push({ libelle: `Reste à payer avant l’échéance du ${fr(lim)}`, resultat: reste, unite: 'FC', textes: [artPaiement] });
      if (tard > 0.5 && depotTardif && !o.apresMiseEnDemeure && o.datePaiement <= o.dateDepot) {
        etapes.push({ libelle: 'Paiement au dépôt d’une déclaration régularisée avant mise en demeure : « uniquement » la majoration de 25 % (art. 89, al. 1), sans majoration de recouvrement en plus', resultat: tard, unite: 'FC', textes: ['L004.89', 'L004.91'] });
        tard = 0;
      }
      const parts: string[] = [];
      const faits: string[] = [];
      let total = 0;
      const compter = (base: number, fin: string) => {
        const mois = moisRetardMoratoire(lim, fin);
        const x = r2(base * tMaj * mois);
        total += x;
        parts.push(`${mois} mois × ${pctCourt(tMaj)} × ${F(base)} = ${F(x)} (au ${fr(fin)})`);
      };
      if (tard > 0.5) { faits.push(`${F(tard)} payés le ${fr(o.datePaiement)} pour une échéance au ${fr(lim)}`); compter(tard, o.datePaiement); }
      if (impaye) { faits.push(`Reste impayé sur les droits déclarés : ${F(impaye)}`); compter(impaye, o.dateRef); }
      if (parts.length) manquements.push({
        id: 'paiement', gravite: 'majeur', libelle: impaye ? (tard > 0.5 ? 'Droits déclarés payés en retard et en partie impayés' : 'Droits déclarés non payés') : 'Paiement tardif',
        faits: faits.join(' ; ') + '.',
        droit: 'Les droits déclarés sont payés au dépôt (art. 57). Le retard de paiement entraîne une majoration de 2 % par mois, tout mois commencé compté (art. 91).',
        textes: [artPaiement, 'L004.91'],
        consequence: parts.join(' ; ') + (parts.length > 1 ? ` ; total ${F(r2(total))}` : '') + '.',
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

/** Pièces exigées pour la période contrôlée, avec l'article en vigueur, puis la configuration du service. */
export function piecesPour(pieces: PieceRequise[], periode: string): PieceRequise[] {
  return piecesEffectives(pieces.flatMap((p) => { const x = p.pour ? p.pour(periode) : {}; return x ? [{ ...p, ...x }] : []; }));
}

/** Vérifie les pièces exigées et ajoute les manquements correspondants. */
export function controlePieces(pieces: PieceRequise[], v: Valeurs, ctx: Contexte, manquements: Manquement[], etapes: Etape[]) {
  const exigees = piecesPour(pieces, ctx.periode).filter((p) => !p.condition || p.condition(v));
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

/** Manquements qui n'appellent qu'une majoration de retard, sans droits éludés. */
const SANS_DROITS = /^(depot-tardif|paiement|acompte|q[12]$|reel\.acomptes)/;

/** Verdict motivé à partir des manquements et des données manquantes. */
export function verdict(m: Manquement[], manquantes: string[], opts: { office?: boolean; bloque?: boolean } = {}): Verdict {
  if (opts.office || m.some((x) => x.procedure === 'office')) {
    return { code: 'taxation_office', libelle: 'Taxation d’office', motivation: 'Un cas de taxation d’office est constaté (absence de déclaration, de comptabilité, de pièces ou de réponse, comptabilité irrégulière ou opposition au contrôle). Les bases sont notifiées par un avis de taxation d’office ; la charge de la preuve incombe au redevable.', textes: ['L004.41', 'L004.42', 'L004.89'] };
  }
  if (opts.bloque) return { code: 'incomplet', libelle: 'Contrôle incomplet', motivation: `À compléter avant de conclure : ${manquantes.join(', ')}. Cette réponse change l’impôt dû : aucun redressement n’est proposé.`, textes: ['L004.52'] };
  const majeurs = m.filter((x) => x.gravite === 'majeur' && !x.id.startsWith('piece:'));
  if (majeurs.some((x) => !SANS_DROITS.test(x.id))) {
    return { code: 'redressement', libelle: 'Redressement contradictoire', motivation: 'Des insuffisances, inexactitudes ou omissions sont constatées : elles sont notifiées par un avis de redressement chiffré et motivé ; le contribuable dispose de vingt jours pour confirmer ou présenter ses observations ; la charge de la preuve incombe à l’administration.', textes: ['L004.36', 'L004.37', 'L004.89'] };
  }
  if (majeurs.length) {
    return { code: 'penalites', libelle: 'Retard sans insuffisance de droits', motivation: 'Les droits déclarés ne sont pas contestés sur les éléments saisis. Seuls les retards de déclaration ou de paiement sont relevés : majoration de 25 % pour la déclaration régularisée avant mise en demeure (art. 89, al. 1) et majoration de recouvrement de 2 % par mois (art. 91). Il n’y a pas de redressement à notifier pour ces seuls motifs.', textes: ['L004.89', 'L004.91'] };
  }
  if (manquantes.length) {
    return { code: 'incomplet', libelle: 'Contrôle incomplet', motivation: `Données requises non renseignées : ${manquantes.join(', ')}. Elles peuvent être demandées au contribuable (art. 52 : vingt jours).`, textes: ['L004.52'] };
  }
  if (m.some((x) => x.gravite === 'majeur')) {
    return { code: 'incomplet', libelle: 'Pièces exigées à produire', motivation: 'Aucune insuffisance de droits n’est constatée, mais des pièces exigées par les textes n’ont pas été présentées. Elles sont demandées au contribuable (art. 52 : vingt jours) avant de conclure.', textes: ['L004.52'] };
  }
  return { code: 'conforme', libelle: m.length ? 'Conforme (observations mineures)' : 'Conforme', motivation: 'Aucune insuffisance n’est constatée sur les éléments contrôlés. Le résultat du contrôle est notifié au contribuable même en cas de non-lieu (art. 37).', textes: ['L004.37'] };
}

/** Années dont les textes n'ont pas été lus : le module le dit et ne calcule rien. */
export function depuisAnnee(mod: Module, annee: string, motif: string): Module {
  const calcul = mod.calculer;
  mod.calculer = (v, ctx) => {
    if (ctx.periode.slice(0, 4) >= annee) return calcul(v, ctx);
    const manque = `règles d’avant ${annee} non lues`;
    return { etapes: [{ libelle: `Période antérieure à ${annee} : ${motif} Aucun calcul n’est fait pour cette période.`, resultat: 'non calculé', alerte: true }], manquements: [], manquantes: [manque], chefs: [], synthese: [],
      verdict: { code: 'incomplet', libelle: 'Période non couverte', motivation: `L’application ne connaît pas les règles d’avant ${annee} pour cet impôt : ${motif} Consultez le texte de l’époque.`, textes: [] } };
  };
  return mod;
}

export function manquantes(champs: Champ[], v: Valeurs): string[] {
  return champs.filter((c) => c.requis && !renseigne(v, c.id)).map((c) => c.libelle);
}
