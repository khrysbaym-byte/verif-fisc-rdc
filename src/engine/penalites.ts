import { r2 } from './num';

/** Date ISO (AAAA-MM-JJ) → [année, mois 1-12]. */
function ym(d: string): [number, number] {
  const [y, m] = d.split('-').map(Number);
  return [y, m];
}

/**
 * Intérêt de retard d'assiette (art. 89 Loi 004/2003, cours Avis de redressement diapo 21) :
 * du 1er jour du mois qui suit celui où l'impôt devait être payé, au dernier jour du mois
 * de notification ; chaque mois compté en entier.
 * Vérifié sur le corrigé série D : échéance janvier 2021, notification août 2022 → 19 mois.
 */
export function moisRetardAssiette(echeance: string, notification: string): number {
  const [y1, m1] = ym(echeance);
  const [y2, m2] = ym(notification);
  // point de départ = mois suivant l'échéance ; point d'arrivée = mois de notification (inclus)
  const n = (y2 - y1) * 12 + (m2 - m1);
  return Math.max(0, n);
}

/** Majoration de recouvrement (art. 91 Loi 004/2003, mod. LF n° 20/020 : 2 %/mois) : du 1er jour du mois de l'échéance au mois du paiement, tout mois commencé compté. */
export function moisRetardMoratoire(echeance: string, paiement: string): number {
  const [y1, m1] = ym(echeance);
  const [y2, m2] = ym(paiement);
  return Math.max(0, (y2 - y1) * 12 + (m2 - m1) + 1);
}

export function interetRetard(principal: number, mois: number, tauxMensuel = 0.02, plafond = 0.5) {
  const taux = Math.min(mois * tauxMensuel, plafond);
  return { mois, taux, montant: r2(principal * taux), plafonne: mois * tauxMensuel > plafond };
}

export function interetMoratoire(principal: number, mois: number, tauxMensuel = 0.02) {
  const taux = mois * tauxMensuel;
  return { mois, taux, montant: r2(principal * taux) };
}

export type Procedure = 'contradictoire' | 'office';

export function tauxPenalite(proc: Procedure, recidive: boolean, t = { c: 0.2, cr: 0.4, o: 0.5, or: 1 }): number {
  if (proc === 'contradictoire') return recidive ? t.cr : t.c;
  return recidive ? t.or : t.o;
}

/**
 * Pénalité d'assiette au prorata des réintégrations (cours Avis de redressement, diapo 20) :
 * principal × (réintégrations en 1re infraction / total réintégrations) × taux,
 * et la même chose pour la quote-part en récidive.
 */
export function penaliteProrata(principal: number, reintegrationsPremiere: number, reintegrationsRecidive: number, proc: Procedure, t?: { c: number; cr: number; o: number; or: number }) {
  const total = reintegrationsPremiere + reintegrationsRecidive;
  if (total === 0) return { premiere: 0, recidive: 0, total: 0 };
  const p1 = principal * (reintegrationsPremiere / total) * tauxPenalite(proc, false, t);
  const p2 = principal * (reintegrationsRecidive / total) * tauxPenalite(proc, true, t);
  return { premiere: r2(p1), recidive: r2(p2), total: r2(p1 + p2) };
}

/** Délai de récidive (art. 89, annexe 1) : 2 ans pour les impôts annuels, 6 mois pour les impôts mensuels. */
export function estRecidive(datePrecedenteSanction: string | null, dateNouvelle: string, periodicite: 'annuel' | 'mensuel'): boolean {
  if (!datePrecedenteSanction) return false;
  const d1 = new Date(datePrecedenteSanction);
  const lim = new Date(d1);
  if (periodicite === 'annuel') lim.setFullYear(lim.getFullYear() + 2);
  else lim.setMonth(lim.getMonth() + 6);
  const d2 = new Date(dateNouvelle);
  return d2 >= d1 && d2 <= lim;
}

export interface LigneRecap { impot: string; principal: number; penalites: number }

/** Tableau récapitulatif : Trésor = principal + 50 % des pénalités ; DGI = 50 % des pénalités. */
export function recapitulatif(lignes: LigneRecap[], partTresor = 0.5) {
  const rows = lignes.map((l) => {
    const tresor = l.principal + l.penalites * partTresor;
    const dgi = l.penalites * (1 - partTresor);
    return { ...l, tresor: r2(tresor), dgi: r2(dgi), total: r2(l.principal + l.penalites) };
  });
  const sum = (k: 'principal' | 'penalites' | 'tresor' | 'dgi' | 'total') => r2(rows.reduce((s, x) => s + x[k], 0));
  return { rows, total: { principal: sum('principal'), penalites: sum('penalites'), tresor: sum('tresor'), dgi: sum('dgi'), total: sum('total') } };
}
