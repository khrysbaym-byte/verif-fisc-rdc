import { r2 } from './num';

// Fiscalité minière – Code minier (Loi n° 007/2002 modifiée par la Loi n° 18/001 du 09/03/2018,
// textes coordonnés, JO n° spécial du 3 mai 2018) et Règlement minier (JO n° spécial du 12 juin 2018).

/** Catégories de l'art. 241 (taux de la redevance minière). */
export const CATEGORIES_REDEVANCE = [
  { id: 'construction', lettre: 'a', libelle: 'Matériaux de construction d’usage courant', taux: 0 },
  { id: 'industriels', lettre: 'b', libelle: 'Minéraux industriels, hydrocarbures solides et autres substances non citées', taux: 0.01 },
  { id: 'fer', lettre: 'c', libelle: 'Fer et métaux ferreux', taux: 0.01 },
  { id: 'nonferreux', lettre: 'd', libelle: 'Métaux non ferreux et/ou de base', taux: 0.035 },
  { id: 'precieux', lettre: 'e', libelle: 'Métaux précieux', taux: 0.035 },
  { id: 'pierres', lettre: 'f', libelle: 'Pierres précieuses et de couleur', taux: 0.06 },
  { id: 'strategiques', lettre: 'g', libelle: 'Substances stratégiques (décret n° 18/042 : cobalt, germanium, coltan)', taux: 0.1 },
] as const;
export type CategorieRedevance = (typeof CATEGORIES_REDEVANCE)[number]['id'];

/** Redevance = valeur commerciale brute × taux de la catégorie (art. 240-241). */
export function redevanceMiniere(vcb: number, categorie: CategorieRedevance, tauxSaisi?: number) {
  const c = CATEGORIES_REDEVANCE.find((x) => x.id === categorie)!;
  const taux = tauxSaisi ?? c.taux;
  return { categorie: c, taux, montant: r2(Math.max(0, vcb) * taux) };
}

/** Deux clés de répartition affichées sans trancher : loi (art. 242) et décret n° 23/32 (art. 526 RM). */
export const REPARTITION_LOI = [
  { beneficiaire: 'Pouvoir central', part: 0.5 },
  { beneficiaire: 'Province du projet', part: 0.25 },
  { beneficiaire: 'Entité territoriale décentralisée', part: 0.15 },
  { beneficiaire: 'Fonds minier pour les générations futures (FOMIN)', part: 0.1 },
];
export const REPARTITION_DECRET_23_32 = [
  { beneficiaire: 'Pouvoir central', part: 0.44 },
  { beneficiaire: 'Province du projet', part: 0.23 },
  { beneficiaire: 'Entité territoriale décentralisée', part: 0.14 },
  { beneficiaire: 'FONAREV (réparation des victimes)', part: 0.11 },
  { beneficiaire: 'Fonds minier pour les générations futures (FOMIN)', part: 0.08 },
];
export function repartitionRedevance(montant: number) {
  const f = (cle: { beneficiaire: string; part: number }[]) => cle.map((x) => ({ ...x, montant: r2(montant * x.part) }));
  return { loi: f(REPARTITION_LOI), decret: f(REPARTITION_DECRET_23_32) };
}

/**
 * Impôt spécial sur les profits excédentaires (art. 251 bis CM ; RM art. 530 bis) :
 * applicable si le prix moyen effectif dépasse de plus de 25 % celui de l'étude de faisabilité ;
 * assiette = EBE de l'exercice − EBE de l'étude pour cette année × 1,25 ; taux 50 % ;
 * par produit ; R&D non déductible ; déficits antérieurs non imputables.
 */
export function superprofits(i: { ebeExercice: number; ebeEtude: number; prixMoyen: number; prixEtude: number }, t = { seuil: 0.25, taux: 0.5 }) {
  const ecartPrix = i.prixEtude > 0 ? i.prixMoyen / i.prixEtude - 1 : 0;
  const applicable = ecartPrix > t.seuil;
  const assiette = applicable ? r2(Math.max(0, i.ebeExercice - i.ebeEtude * (1 + t.seuil))) : 0;
  return { ecartPrix, applicable, assiette, impot: r2(assiette * t.taux) };
}

/**
 * Plafonds des provisions et dotations minières (rédaction de 2018) :
 * - reconstitution de gisement : 0,5 % du CA (art. 257) ;
 * - réhabilitation du site : 0,5 % du CA, moins la provision / sûreté environnementale (art. 258 al. 4 ; RM art. 410) ;
 * - dotation communautaire : au moins 0,3 % du CA (art. 258 bis).
 */
export function plafondsMiniers(i: { ca: number; sureteEnvironnementale?: number }, t = { gisement: 0.005, rehab: 0.005, communautaire: 0.003 }) {
  const brutRehab = r2(i.ca * t.rehab);
  return {
    gisement: r2(i.ca * t.gisement),
    rehabBrut: brutRehab,
    rehab: r2(Math.max(0, brutRehab - (i.sureteEnvironnementale ?? 0))),
    communautaireMin: r2(i.ca * t.communautaire),
  };
}

/** Déclaration d'origine et de vente déposée en retard (RM art. 523) : 1 000 USD par jour de retard. */
export function penaliteDOV(joursRetard: number, parJour = 1000) {
  return r2(Math.max(0, Math.floor(joursRetard)) * parJour);
}
