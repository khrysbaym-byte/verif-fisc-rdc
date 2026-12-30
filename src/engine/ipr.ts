import { BAREME_ANNUEL, type Tranche } from '../knowledge/rates';
import { r2 } from './num';

/** Barème mensuel = barème annuel / 12 (onglet BAREME IPR, exercice série C). */
export function baremeMensuel(annuel: Tranche[] = BAREME_ANNUEL): Tranche[] {
  return annuel.map((t) => ({ de: t.de / 12, a: t.a === null ? null : t.a / 12, taux: t.taux }));
}

/** Impôt progressif brut (avant plafond) sur une base. */
export function impotProgressif(base: number, bareme: Tranche[]): number {
  let impot = 0;
  for (const t of bareme) {
    if (base <= t.de) break;
    const haut = t.a === null ? base : Math.min(base, t.a);
    impot += (haut - t.de) * t.taux;
  }
  return impot;
}

export interface ResultatIPR {
  base: number;
  impotBareme: number;
  plafond: number;
  impot: number;
  plafonne: boolean;
  tauxEffectif: number;
}

/** IPR (ou IRPP) au barème progressif, plafonné à 30 % de la base imposable. */
export function calculIPR(base: number, periode: 'mensuel' | 'annuel' = 'mensuel', tauxPlafond = 0.3, annuel: Tranche[] = BAREME_ANNUEL): ResultatIPR {
  const bareme = periode === 'mensuel' ? baremeMensuel(annuel) : annuel;
  const impotBareme = impotProgressif(Math.max(0, base), bareme);
  const plafond = Math.max(0, base) * tauxPlafond;
  const plafonne = impotBareme > plafond;
  const impot = plafonne ? plafond : impotBareme;
  return { base, impotBareme: r2(impotBareme), plafond: r2(plafond), impot: r2(impot), plafonne, tauxEffectif: base > 0 ? impot / base : 0 };
}

/** Seuil mensuel à partir duquel le plafond de 30 % s'applique (calcul exact, voir écart signalé). */
export function seuilPlafond(tauxPlafond = 0.3, annuel: Tranche[] = BAREME_ANNUEL): number {
  // On cherche x tel que impotProgressif(x) = tauxPlafond * x, dans la dernière tranche.
  const b = baremeMensuel(annuel);
  const der = b[b.length - 1];
  const cumul = impotProgressif(der.de, b);
  // cumul + t*(x - de) = p*x  =>  x = (t*de - cumul) / (t - p)
  return r2((der.taux * der.de - cumul) / (der.taux - tauxPlafond));
}

/** Avantage logement : la part excédant 30 % du traitement brut est imposable (annexe 1 : 35 000 − 80 000 × 30 % = 11 000). */
export function logementExcedent(indemniteLogement: number, traitementBrut: number, taux = 0.3): number {
  return r2(Math.max(0, indemniteLogement - traitementBrut * taux));
}

export interface LigneSalaire {
  brutImposable: number; // salaires, primes, avantages imposables (hors exonérés)
  logement?: number; // indemnité de logement versée
  transportExcedent?: number; // part du transport au-delà de 6 courses
  soinsExcedent?: number; // soins médicaux exagérés
  expatrie?: boolean;
  smigPaysOrigine?: number; // base minimale des expatriés
  cotisations?: number; // retenues de pension réellement versées (art. 50) ; vide : taux CNSS × brut
}

/** Art. 88 O.-L. 69/009 : revenu arrondi à la dizaine (5 FC et moins : inférieure ; plus de 5 FC : supérieure). */
export function arrondi88(x: number): number {
  return Math.max(0, Math.ceil((r2(x) - 5) / 10) * 10);
}

export interface ResultatIPRMois { base: number; impot84: number; plafonne: boolean; personnes: number; reduction: number; impot: number; auMinimum: boolean }
/**
 * IPR du mois d'un rémunéré, avant 2026 (O.-L. 69/009) : base arrondie (art. 88), barème et plafond de 30 % (art. 84),
 * réduction de 2 % par personne à charge, 9 au plus (art. 89), puis impôt minimum du mois (art. 84, par. 4).
 */
export function iprMois(base: number, personnes: number, t: { plafond: number; famille: number; max: number; minimum: number }): ResultatIPRMois {
  const b = arrondi88(base), i = calculIPR(b, 'mensuel', t.plafond);
  const nb = Math.min(Math.max(0, Math.floor(personnes)), t.max);
  const reduction = r2(i.impot * t.famille * nb), apres = r2(i.impot - reduction);
  const auMinimum = b > 0 && apres < t.minimum;
  return { base: b, impot84: i.impot, plafonne: i.plafonne, personnes: nb, reduction, impot: auMinimum ? t.minimum : apres, auMinimum };
}

export interface ResultatSalaire {
  brutRetenu: number;
  logementImposable: number;
  qpo: number;
  baseIPR: number;
  ipr: ResultatIPR;
  iere: number;
}

/**
 * Liquidation mensuelle d'un salarié :
 * base IPR = brut imposable + excédent logement + excédents transport/soins − QPO CNSS.
 * IERE = taux × brut (pour les expatriés), cours Contrôle sur place 1, chap. 3.
 */
export function liquiderSalaire(l: LigneSalaire, p: { qpo: number; plafond: number; iere: number }): ResultatSalaire {
  const logementImposable = l.logement ? logementExcedent(l.logement, l.brutImposable) : 0;
  let brut = l.brutImposable + logementImposable + (l.transportExcedent ?? 0) + (l.soinsExcedent ?? 0);
  if (l.expatrie && l.smigPaysOrigine && brut < l.smigPaysOrigine) brut = l.smigPaysOrigine;
  // QPO calculée sur la rémunération brute imposable retenue (méthode du corrigé série A ; taux : décret n° 18/041).
  const qpo = l.cotisations !== undefined ? r2(l.cotisations) : r2(brut * p.qpo);
  const baseIPR = r2(brut - qpo);
  const ipr = calculIPR(baseIPR, 'mensuel', p.plafond);
  const iere = l.expatrie ? r2(brut * p.iere) : 0;
  return { brutRetenu: r2(brut), logementImposable, qpo, baseIPR, ipr, iere };
}

/** Courses exonérées par jour avant 2023 : quatre (art. 48, 3° O.-L. 69/009, Code des impôts 2007, p. 81 du PDF) ; six depuis l'art. 66 LF n° 22/071. */
export const COURSES_AVANT_2023 = 4;

/** Transport exonéré : tarif d'une course × 26 jours × 6 courses (corrigé série A : 1 000 × 26 × 6 = 156 000). */
export function transportLegal(tarifCourse: number, jours = 26, courses = 6): number {
  return r2(tarifCourse * jours * courses);
}

/** Rémunération nette → brute (méthode de l'exercice série C : net / (1 − taux QPO)). */
export function netVersBrut(net: number, tauxRetenue: number): number {
  return r2(net / (1 - tauxRetenue));
}

/** Charges assises sur la masse salariale, aux taux imprimés sur la déclaration mensuelle unique. */
export function chargesDMU(masse: number, t: { onem: number; inpp: number; cnssPension: number; cnssPF: number; cnssRP: number }) {
  return {
    onem: r2(masse * t.onem),
    inpp: r2(masse * t.inpp),
    cnssPension: r2(masse * t.cnssPension),
    cnssPF: r2(masse * t.cnssPF),
    cnssRP: r2(masse * t.cnssRP),
  };
}
