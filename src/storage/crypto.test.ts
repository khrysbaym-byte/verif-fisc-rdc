import { describe, it, expect } from 'vitest';
import { deriveKey, chiffrer, dechiffrer, randomBytes, evaluerCode } from './crypto';

describe('Chiffrement AES-GCM / PBKDF2', () => {
  it('aller-retour avec le bon code, refus avec un mauvais code', async () => {
    const salt = randomBytes(16);
    const k1 = await deriveKey('Code2026abc', salt, 1000);
    const e = await chiffrer(k1, { secret: 'dossier' });
    expect(e.ct).not.toContain('dossier');
    expect(await dechiffrer(k1, e)).toEqual({ secret: 'dossier' });
    const k2 = await deriveKey('MauvaisCode1', salt, 1000);
    await expect(dechiffrer(k2, e)).rejects.toBeTruthy();
  });
  it('détecte une altération du chiffré', async () => {
    const k = await deriveKey('Code2026abc', randomBytes(16), 1000);
    const e = await chiffrer(k, 'x');
    const ct = e.ct.slice(0, -4) + (e.ct.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    await expect(dechiffrer(k, { ...e, ct })).rejects.toBeTruthy();
  });
  it('exigences du code', () => {
    expect(evaluerCode('court1')).not.toBeNull();
    expect(evaluerCode('seulementlettres')).not.toBeNull();
    expect(evaluerCode('Verif2026')).toBeNull();
  });
});
