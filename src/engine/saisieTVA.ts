// Saisie assistée de la déclaration de TVA : ordre des cases et vérification du calcul imprimé. L'agent lit et tape ; rien n'est deviné.
import { r2 } from './num';
import { aideLigneTVA, calculDeclTVA } from './tva';

export type CaseTVA = 'b9' | 'g17' | 'declare' | 'd10' | 'h18' | 'h20' | 'b5' | 'i24';
export type SaisieTVA = Partial<Record<CaseTVA, number>>;
export const NOMS: Record<CaseTVA, string> = {
  b9: 'TVA collectée', g17: 'TVA déductible', declare: 'TVA à verser', d10: 'TVA due sur prestataires non établis', h18: 'Régularisations à reverser',
  h20: 'Régularisations en faveur', b5: 'TVA sur marchés publics à financement extérieur', i24: 'Crédit demandé en remboursement',
};
export const PRINCIPALES: CaseTVA[] = ['b9', 'g17', 'declare'];
export const AUTRES: CaseTVA[] = ['d10', 'h18', 'h20', 'b5', 'i24'];
export const CASES: CaseTVA[] = [...PRINCIPALES, ...AUTRES];
export const aideCase = (k: CaseTVA) => aideLigneTVA(k);

/** Terme du calcul et son signe, dans l'ordre d'affichage. */
const TERMES: [CaseTVA, 1 | -1][] = [['b9', 1], ['d10', 1], ['h18', 1], ['g17', -1], ['h20', -1], ['b5', -1]];
export interface Verification {
  /** vide : aucun montant ; juste, credit : le calcul tombe juste ; ecart : à revoir. */ etat: 'vide' | 'juste' | 'credit' | 'ecart';
  calcul: { k: CaseTVA; signe: 1 | -1; v: number }[]; solde: number;
  /** TVA à verser recalculée, et différence avec la case déclarée. */ attendu: number; ecart: number; credit: number;
  /** Remboursement demandé supérieur au crédit du mois. */ tropDemande: boolean;
}
/** Même calcul que le contrôle guidé. Une case laissée vide compte pour zéro. Seul l'arrondi au franc est toléré. */
export function verifierTVA(s: SaisieTVA): Verification {
  const n = (k: CaseTVA) => s[k] ?? 0;
  const c = calculDeclTVA({ b9: n('b9'), d10: n('d10'), h18: n('h18'), g17: n('g17'), h20: n('h20'), b5: n('b5'), i24: n('i24') });
  const ecart = r2(Math.abs(n('declare') - c.aVerser));
  return {
    etat: CASES.every((k) => s[k] === undefined) ? 'vide' : ecart > 1 ? 'ecart' : c.i23 > 0 ? 'credit' : 'juste',
    calcul: TERMES.filter(([k]) => k === 'b9' || k === 'g17' || n(k) !== 0).map(([k, signe]) => ({ k, signe, v: n(k) })),
    solde: c.solde, attendu: c.aVerser, ecart, credit: c.i23, tropDemande: n('i24') > c.i23 + 1,
  };
}

/** Montants déjà dans le dossier que l'enregistrement changerait ou viderait. */
export function remplacements(avant: Record<string, unknown>, s: SaisieTVA): { k: CaseTVA; avant: number; apres?: number }[] {
  return CASES.flatMap((k) => { const a = avant[k]; return typeof a === 'number' && a !== s[k] ? [{ k, avant: a, apres: s[k] }] : []; });
}
