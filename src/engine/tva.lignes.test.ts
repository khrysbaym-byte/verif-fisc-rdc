import { describe, expect, it } from 'vitest';
import { DECLARATIONS } from '../knowledge/biblio/declarations';
import { moduleParId } from './modules';
import { aideLigneTVA, LIGNES_TVA } from './tva';

describe('TVA : numéros de ligne des imprimés', () => {
  const lignes = DECLARATIONS.find((d) => d.id === 'tva')!.sections.flatMap((s) => ('lignes' in s ? (s.lignes as { n: string; l: string }[]) : []));
  it('les lignes de 2025 portent bien ces libellés dans la fiche tirée de la note 01/215/2025', () => {
    const l = (n: string) => lignes.find((x) => x.n === n)!.l;
    expect([l(LIGNES_TVA.b9[1]), l(LIGNES_TVA.g17[1]), l(LIGNES_TVA.declare[1])]).toEqual(['Total', 'Total de la TVA déductible', 'TVA nette à verser']);
    expect(l(LIGNES_TVA.d10[1])).toContain('non-établis'); expect(l(LIGNES_TVA.h18[1])).toBe('Reversement de TVA'); expect(l(LIGNES_TVA.i24[1])).toContain('Remboursement');
    expect(l('5')).toContain('Marchés publics'); expect(l('11')).toContain('Marchés publics'); expect(l('28')).toBe('Complément de déductions'); expect(l('29')).toContain('minières');
  });
  it('chaque case du contrôle guidé montre les deux numérotations, plus aucun numéro isolé', () => {
    const c = moduleParId('TVA')!.champs.filter((x) => x.id in LIGNES_TVA); expect(c).toHaveLength(8);
    for (const x of c) { expect(x.libelle).not.toMatch(/ligne/); expect(x.aide).toContain('Imprimé de 2025'); }
    expect(aideLigneTVA('b9')).toBe('Total des opérations réalisées, colonne TVA collectée. Imprimé de 2025 : ligne 16. Avant : ligne 9 ou 10.');
  });
});
