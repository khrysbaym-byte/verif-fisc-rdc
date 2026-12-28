import { describe, expect, it } from 'vitest';
import { remplacements, verifierTVA } from './saisieTVA';
// Montants inventés.
describe('saisie assistée de la TVA', () => {
  it('déclaration juste, fausse, avec autres lignes', () => {
    expect(verifierTVA({ b9: 11_533_400, g17: 4_218_960, declare: 7_314_440 })).toMatchObject({ etat: 'juste', attendu: 7_314_440, ecart: 0 });
    expect(verifierTVA({ b9: 11_533_400, g17: 4_213_960, declare: 7_314_440 })).toMatchObject({ etat: 'ecart', attendu: 7_319_440, ecart: 5_000 });
    expect(verifierTVA({ b9: 1000, d10: 300, h18: 50, g17: 400, h20: 20, b5: 30, declare: 900 })).toMatchObject({ etat: 'juste', solde: 900 });
    expect(verifierTVA({ b9: 1000, g17: 400, declare: 900 }).etat).toBe('ecart');
  });
  it('crédit : rien à verser, et remboursement trop grand signalé', () => {
    expect(verifierTVA({ b9: 100, g17: 400 })).toMatchObject({ etat: 'credit', credit: 300, tropDemande: false });
    expect(verifierTVA({ b9: 100, g17: 400, i24: 350 }).tropDemande).toBe(true);
    expect(verifierTVA({ b9: 100, g17: 400, declare: 300 }).etat).toBe('ecart');
  });
  it('cases vides et arrondi au franc', () => {
    expect(verifierTVA({}).etat).toBe('vide');
    expect(verifierTVA({ b9: 100 }).etat).toBe('ecart');
    expect(verifierTVA({ b9: 100.6, declare: 100 }).etat).toBe('juste');
    expect(verifierTVA({ b9: 102, declare: 100 }).etat).toBe('ecart');
  });
  it('n’annonce que les montants qui changent', () => {
    expect(remplacements({ b9: 100, g17: 5, d10: 7, x: 3 }, { b9: 100, g17: 6 })).toEqual([{ k: 'g17', avant: 5, apres: 6 }, { k: 'd10', avant: 7, apres: undefined }]);
    expect(remplacements({}, { b9: 1 })).toEqual([]);
  });
});
