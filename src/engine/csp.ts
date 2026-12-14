import { r2 } from './num';

// Contrôle sur pièces : analyses des états financiers (diapos 40-57).

/** CAFG – méthode additive : EBE (134) + (781 + 77 + 787 + 84 + 88) − (67 + 83 + 87 + 89). */
export function cafgAdditive(c: { ebe: number; c781: number; c77: number; c787: number; c84: number; c88: number; c67: number; c83: number; c87: number; c89: number }) {
  return r2(c.ebe + (c.c781 + c.c77 + c.c787 + c.c84 + c.c88) - (c.c67 + c.c83 + c.c87 + c.c89));
}

/** CAFG – méthode soustractive : résultat net (13) − 82 + 81 + dotations (68, 69) − reprises (79). */
export function cafgSoustractive(c: { resultatNet: number; c82: number; c81: number; c68: number; c69: number; c79: number }) {
  return r2(c.resultatNet - c.c82 + c.c81 + c.c68 + c.c69 - c.c79);
}

/** Ratio d'évolution des stocks vendus = (RA ± RB) / TA (diapo 50). */
export function ratioStocksVendus(RA: number, RB: number, TA: number) {
  return TA === 0 ? 0 : (RA + RB) / TA;
}

/** Ratio des matières consommées = (RC ± RD) / (TB + TC + TD ± TE + TF). */
export function ratioMatieresConsommees(RC: number, RD: number, production: number) {
  return production === 0 ? 0 : (RC + RD) / production;
}

/** Taux de marge brute sur marchandises = (TA − (RA ± RB)) / TA. */
export function tauxMargeCommerciale(TA: number, RA: number, RB: number) {
  return TA === 0 ? 0 : (TA - (RA + RB)) / TA;
}

/** Analyse d'un poste de charges : % d'évolution / N-2, % du total des charges, % du CA (diapo 55). */
export function analysePoste(valeurs: [number, number, number], totalCharges: [number, number, number], ca: [number, number, number]) {
  const ref = valeurs[0];
  return valeurs.map((v, k) => ({
    valeur: v,
    evolution: ref === 0 ? null : (v - ref) / ref,
    partCharges: totalCharges[k] === 0 ? null : v / totalCharges[k],
    partCA: ca[k] === 0 ? null : v / ca[k],
  }));
}

/** Variation atypique : seuil paramétrable (le cours parle de « variations sensibles » sans chiffrer). */
export function variationAtypique(n1: number, n: number, seuil: number) {
  if (n1 === 0) return n !== 0;
  return Math.abs((n - n1) / n1) >= seuil;
}

/** Fonds de roulement et BFR (diapo 45). */
export function fondsRoulement(c: { ressourcesStables: number; actifImmobilise: number; actifCirculant: number; passifCirculant: number; tresActif: number; tresPassif: number }) {
  const FR = c.ressourcesStables - c.actifImmobilise;
  const BFR = c.actifCirculant - c.passifCirculant;
  return { FR: r2(FR), BFR: r2(BFR), TN: r2(FR - BFR), TNcontrole: r2(c.tresActif - c.tresPassif) };
}

/** Rapprochement des capitaux propres N-1 → N (affectation du résultat, dividendes, CSP diapo 59). */
export function distributionDividendes(resultatN1: number, reportANouveau: number, reserves: number) {
  return r2(resultatN1 - reportANouveau - reserves);
}
