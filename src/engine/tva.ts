import { r2 } from './num';
import { ajouterMois } from './dates';

/**
 * Régularisation de la TVA déduite sur immobilisations (art. 50 OL 10/001 ; annexe 1) :
 * TVA à régulariser = TVA déduite × années restant à courir / délai (5 meubles, 20 immeubles).
 * Les années écoulées comptent chaque année ou fraction d'année depuis l'acquisition.
 */
export function regularisationTVA(tvaDeduite: number, nature: 'meuble' | 'immeuble', dateAcquisition: string, dateEvenement: string) {
  const delai = nature === 'meuble' ? 5 : 20;
  if (dateEvenement < dateAcquisition) throw new Error('Dates à vérifier : la cession ou le changement est antérieur à l’acquisition.');
  // fraction d'année commencée = 1 année
  let ecoulees = 0;
  while (ajouterMois(dateAcquisition, ecoulees * 12) < dateEvenement) ecoulees++;
  const restantes = Math.max(0, delai - ecoulees);
  return { delai, ecoulees, restantes, montant: r2((tvaDeduite * restantes) / delai) };
}

/**
 * Trois imprimés de TVA portent trois numérotations : [deux imprimés d'avant 2025, imprimé de la note de service n° 01/215/2025].
 * Les cases gardent les noms du premier imprimé (b9, g17…) ; l'écran indique le libellé imprimé et la ligne sur chacun.
 */
export const LIGNES_TVA = {
  declare: ['22 ou 23', '32'], b9: ['9 ou 10', '16'], b5: ['5', '5 et 11'], d10: ['10 ou 11', '17'], g17: ['17 ou 18', '26'],
  h18: ['18 ou 19', '27'], h20: ['19 et 20, ou 20 et 21', '28 et 29'], i24: ['24 ou 25', '34'],
} as const;
const IMPRIME: Record<keyof typeof LIGNES_TVA, string> = {
  declare: 'TVA nette à verser', b9: 'Total des opérations réalisées, colonne TVA collectée', b5: 'Opérations de ces marchés, colonne TVA collectée', d10: 'Prestations reçues de non-établis, colonne TVA',
  g17: 'Montant total de la TVA déductible, report de crédit compris', h18: 'Reversement de TVA', h20: 'Complément de déductions, plus TVA retenue par les entreprises minières', i24: 'Remboursement de crédit demandé',
};
/** « Total…. Imprimé de 2025 : ligne 16. Avant : ligne 9 ou 10. » */
export const aideLigneTVA = (k: keyof typeof LIGNES_TVA) => {
  const [avant, neuf] = LIGNES_TVA[k], l = (x: string) => (/ et /.test(x) ? 'lignes ' : 'ligne ') + x;
  return `${IMPRIME[k]}. Imprimé de 2025 : ${l(neuf)}. Avant : ${l(avant)}.`;
};

/** Lignes du formulaire de déclaration mensuelle TVA (premier imprimé DGI). */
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
