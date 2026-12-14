import { r2 } from './num';

/**
 * Régularisation de la TVA déduite sur immobilisations (art. 50 OL 10/001 ; annexe 1) :
 * TVA à régulariser = TVA déduite × années restant à courir / délai (5 meubles, 20 immeubles).
 * Les années écoulées comptent chaque année ou fraction d'année depuis l'acquisition.
 */
export function regularisationTVA(tvaDeduite: number, nature: 'meuble' | 'immeuble', dateAcquisition: string, dateEvenement: string) {
  const delai = nature === 'meuble' ? 5 : 20;
  const a = new Date(dateAcquisition);
  const e = new Date(dateEvenement);
  let ecoulees = e.getFullYear() - a.getFullYear();
  const anniv = new Date(a);
  anniv.setFullYear(a.getFullYear() + ecoulees);
  if (anniv > e) ecoulees -= 1;
  // fraction d'année commencée = 1 année
  const exact = new Date(a);
  exact.setFullYear(a.getFullYear() + ecoulees);
  if (exact < e) ecoulees += 1;
  ecoulees = Math.max(0, ecoulees);
  const restantes = Math.max(0, delai - ecoulees);
  return { delai, ecoulees, restantes, montant: r2((tvaDeduite * restantes) / delai) };
}

/** Lignes du formulaire de déclaration mensuelle TVA (modèle DGI). */
export interface DeclTVA {
  b5: number; // TVA déjà retenue / imputée à la source (ligne 5)
  b9: number; // TVA collectée totale (ligne 9)
  d10: number; // TVA due sur prestataires non établis (ligne 10)
  g17: number; // TVA déductible totale après prorata (ligne 17)
  h18: number; // régularisations à reverser (ligne 18)
  h20: number; // régularisations en faveur (ligne 20)
  i24: number; // crédit demandé en remboursement / imputé (ligne 24)
}

/** Calcul (lignes 22-28) : TVA à verser = b9 + d10 + h18 − g17 − h20 − b5 ; crédit reportable = i23 − i24. */
export function calculDeclTVA(d: DeclTVA) {
  const solde = d.b9 + d.d10 + d.h18 - d.g17 - d.h20 - d.b5;
  const aVerser = solde > 0 ? solde : 0;
  const i23 = solde < 0 ? -solde : 0;
  const creditReportable = Math.max(0, i23 - d.i24);
  return { solde: r2(solde), aVerser: r2(aVerser), i23: r2(i23), creditReportable: r2(creditReportable) };
}

/** Conséquences TVA (corrigé série D) : TVA due = base éludée × taux + déductions indues + régularisations − crédit imputé. */
export function consequencesTVA(i: { baseReconstituee: number; baseDeclaree: number; baseRegularisee?: number; taux?: number; deductionsIndues?: number; regularisations?: number; creditImpute?: number }) {
  const eludee = i.baseReconstituee - i.baseDeclaree - (i.baseRegularisee ?? 0);
  const collectee = eludee * (i.taux ?? 0.16);
  const due = collectee + (i.deductionsIndues ?? 0) + (i.regularisations ?? 0) - (i.creditImpute ?? 0);
  return { eludee: r2(eludee), collectee: r2(collectee), due: r2(due) };
}

/** Prorata de déduction = opérations ouvrant droit / total des opérations. */
export function prorataDeduction(ouvrantDroit: number, total: number) {
  return total === 0 ? 0 : ouvrantDroit / total;
}
