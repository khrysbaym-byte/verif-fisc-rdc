import { r2 } from './num';

// Contrôle sur place 2, diapos 18 à 23 (O.-L. 89-015 ; art. 43 ter ICR).

export interface Annuite { annee: number; base: number; taux: number; dotation: number; cumul: number; vnc: number; note?: string }

/** Garde de saisie (limite de l'application, pas une règle fiscale) : une faute de frappe ne doit pas produire un plan sans fin. */
function verifierSaisie(valeur: number, duree: number) {
  if (!(duree > 0 && duree <= 100)) throw new Error('Durée à vérifier : saisissez un nombre d’années entre 1 et 100.');
  if (!(valeur > 0)) throw new Error('Valeur d’origine à vérifier : saisissez un montant positif.');
}

/** Linéaire : point de départ le 1er jour du mois de mise en service ; cumul plafonné au prix de revient. */
export function lineaire(valeur: number, duree: number, moisMiseEnService = 1): Annuite[] {
  verifierSaisie(valeur, duree);
  const taux = 1 / duree;
  const out: Annuite[] = [];
  let cumul = 0;
  let annee = 1;
  const prorata1 = (12 - moisMiseEnService + 1) / 12;
  while (cumul < valeur - 0.005 && annee <= duree + 1) {
    let dot = valeur * taux * (annee === 1 ? prorata1 : 1);
    dot = Math.min(dot, valeur - cumul);
    cumul += dot;
    out.push({ annee, base: valeur, taux, dotation: r2(dot), cumul: r2(cumul), vnc: r2(valeur - cumul) });
    annee++;
  }
  return out;
}

/** Coefficients dégressifs pour les durées de 4 ans, 5-6 ans et plus de 6 ans. */
export interface CoefDegressif { c1: number; c2: number; c3: number }
/** Jusqu'au 31/12/2025 : art. 43 ter G ICR (O.-L. 89-015). */
export const COEF_AVANT_2026: CoefDegressif = { c1: 2, c2: 2.5, c3: 3 };
/** Depuis le 01/01/2026 : art. 33 Loi n° 23/053. */
export const COEF_2026: CoefDegressif = { c1: 1.5, c2: 2, c3: 2.5 };

/** Coefficient dégressif avant 2026 : 4 ans → 2 ; 5-6 ans → 2,5 ; > 6 ans → 3 (diapo 22). Durée hors 4-20 ans : non éligible. */
export function coefficientDegressif(duree: number, c: CoefDegressif = COEF_AVANT_2026): number | null {
  if (duree < 4 || duree > 20) return null;
  if (duree < 5) return c.c1;
  if (duree <= 6) return c.c2;
  return c.c3;
}

/**
 * Dégressif (art. 43 ter D à I) et exceptionnel (art. 43 ter J à M).
 * - Dégressif : 1re annuité au prorata des mois à compter du mois de mise en service
 *   (corrigé série A : mise en service le 9 juillet → 10 000 × 50 % × 6/12 = 2 500).
 * - Exceptionnel : 1re annuité = 60 % de la valeur, sans tenir compte de la date de mise en service.
 * - Bascule (art. 43 ter I) : dès que l'annuité dégressive < VNC / années restant à courir
 *   (comptées en fraction d'année), on retient cette dernière ; jamais plus que la VNC.
 */
export function degressif(valeur: number, duree: number, exceptionnel = false, moisMiseEnService = 1, tauxExceptionnel = 0.6, coefs: CoefDegressif = COEF_AVANT_2026, artBascule = 'art. 43 ter I'): Annuite[] {
  verifierSaisie(valeur, duree);
  const coef = coefficientDegressif(duree, coefs);
  if (coef === null) throw new Error('Amortissement dégressif réservé aux biens neufs d’une durée de 4 à 20 ans (diapo 20).');
  const tauxDeg = (1 / duree) * coef;
  const out: Annuite[] = [];
  let vnc = valeur;
  let cumul = 0;
  let moisUtilises = 0;
  const totalMois = duree * 12;
  for (let annee = 1; vnc > 0.005 && annee <= duree + 1; annee++) {
    const restantes = (totalMois - moisUtilises) / 12;
    let taux = tauxDeg;
    let dot: number;
    let note: string | undefined;
    if (annee === 1) {
      if (exceptionnel) {
        taux = tauxExceptionnel;
        dot = valeur * taux;
        moisUtilises += 12 - moisMiseEnService + 1;
      } else {
        const m = 12 - moisMiseEnService + 1;
        dot = valeur * taux * (m / 12);
        moisUtilises += m;
        if (m < 12) note = `Prorata ${m}/12 (mise en service au mois ${moisMiseEnService})`;
      }
    } else {
      dot = vnc * taux;
      const lin = restantes > 0 ? vnc / restantes : vnc;
      if (dot < lin) {
        dot = lin;
        note = `Bascule : VNC / années restant à courir (${artBascule})`;
      }
      moisUtilises += 12;
    }
    dot = Math.min(dot, vnc);
    cumul += dot;
    vnc -= dot;
    out.push({ annee, base: valeur, taux, dotation: r2(dot), cumul: r2(cumul), vnc: r2(Math.max(0, vnc)), note });
  }
  return out;
}

/** Excédent d'amortissement à réintégrer = dotation comptabilisée − dotation admise. */
export function excedentAmortissement(comptabilise: number, admis: number) {
  return r2(Math.max(0, comptabilise - admis));
}

/** Amende pour défaut de réévaluation : 2 % (4 % en récidive) de la valeur des immobilisations non réévaluées. */
export function amendeReevaluation(valeurNonReevaluee: number, recidive: boolean, t = { normal: 0.02, recidive: 0.04 }) {
  return r2(valeurNonReevaluee * (recidive ? t.recidive : t.normal));
}

/** Provisions minières (art. 257 et 258 Code minier). */
export function provisionsMinieres(i: { beneficeImposable: number; ca: number; dotationGisement: number; dotationRehabilitation: number }, t = { gisement: 0.05, rehab: 0.005 }) {
  const maxG = r2(Math.max(0, i.beneficeImposable) * t.gisement);
  const maxR = r2(i.ca * t.rehab);
  return {
    plafondGisement: maxG, excedentGisement: r2(Math.max(0, i.dotationGisement - maxG)),
    plafondRehabilitation: maxR, excedentRehabilitation: r2(Math.max(0, i.dotationRehabilitation - maxR)),
  };
}
