import { describe, it, expect } from 'vitest';
import { feuilles, lireFeuilles } from './excel';
import { nouveauDossier } from './store';
import { MODULE_IS } from '../engine/is';
import { MODULE_IRPP_SAL } from '../engine/irpp';

describe('Excel : aller-retour fiche contribuable et déclarations', () => {
  it('exporte puis relit les mêmes valeurs (champs, booléens, dates, tableaux)', () => {
    const d = { ...nouveauDossier(), nom: 'Société Test', numeroImpot: 'NIF-TEST' };
    d.contribuable.rccm = 'RCCM-TEST';
    const sheets = feuilles(d, [
      { module: MODULE_IS, periode: '2026', valeurs: { deposee: true, dateDepot: '2027-04-20', impotDeclare: 1000, pertes: [{ exercice: 2024, montant: 50 }] } },
      { module: MODULE_IRPP_SAL, periode: '2026-03', valeurs: { salaries: [{ ref: 'S1', brut: 100, personnes: 2 }] } },
    ]);
    const r = lireFeuilles(sheets.map((s) => ({ sheet: s.sheet, data: s.data as unknown[][] })), {});
    expect(r.erreurs).toEqual([]);
    expect(r.contribuable.nom).toBe('Société Test');
    expect(r.contribuable.contribuable?.rccm).toBe('RCCM-TEST');
    expect(r.controles['IS|2026'].valeurs).toMatchObject({ deposee: true, dateDepot: '2027-04-20', impotDeclare: 1000, pertes: [{ exercice: 2024, montant: 50 }] });
    expect(r.controles['IRPP-SAL|2026-03'].valeurs.salaries).toEqual([{ ref: 'S1', brut: 100, personnes: 2 }]);
  });
  it('accepte les saisies françaises (montants « 1 234,50 », dates JJ/MM/AAAA, oui/non)', () => {
    const r = lireFeuilles([{ sheet: 'Declarations', data: [['Module', 'Période', 'Champ', 'Libellé', 'Type', 'Valeur'], ['IS', '2026', 'impotDeclare', '', '', '1 234,50'], ['IS', '2026', 'dateDepot', '', '', '20/04/2027'], ['IS', '2026', 'deposee', '', '', 'Oui'], ['IS', '26', 'deposee', '', '', 'oui']] }], {});
    expect(r.controles['IS|2026'].valeurs).toEqual({ impotDeclare: 1234.5, dateDepot: '2027-04-20', deposee: true });
    expect(r.erreurs.length).toBe(1);
  });
});
