import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Itérations réduites pour la vitesse des tests (le code de production utilise 310 000).
vi.mock('./crypto', async (orig) => {
  const m = await orig<typeof import('./crypto')>();
  return { ...m, PBKDF2_ITERATIONS: 1000, deriveKey: (p: string, s: Uint8Array<ArrayBuffer>, it = 1000) => m.deriveKey(p, s, Math.min(it, 1000)) };
});

import * as db from './db';

beforeEach(async () => { await db.toutEffacer(); });

describe('Profils d’agents (coffres séparés)', () => {
  it('migration : le coffre v1 devient un profil sans perte', async () => {
    await db.creerCoffre('Ancien2025x');
    await db.ecrire('dossier:a', { nom: 'Dossier v1' });
    db.verrouiller();
    const l = await db.listerProfils();
    expect(l.map((p) => p.id)).toEqual(['v1']);
    expect(await db.ouvrirProfil('v1', 'Ancien2025x')).toBe(true);
    expect(await db.lire('dossier:a')).toEqual({ nom: 'Dossier v1' });
  });

  it('isolement : un agent ne voit pas les dossiers d’un autre', async () => {
    const a = await db.creerProfil('Agent A', 'CodeAgentA1');
    await db.ecrire('dossier:x', { nom: 'X' });
    db.verrouiller();
    const b = await db.creerProfil('Agent B', 'CodeAgentB1');
    expect(await db.cles('dossier:')).toEqual([]);
    expect(await db.lire('dossier:x')).toBeUndefined();
    db.verrouiller();
    expect(await db.ouvrirProfil(a, 'CodeAgentB1')).toBe(false);
    expect(await db.ouvrirProfil(b, 'CodeAgentA1')).toBe(false);
    expect(await db.ouvrirProfil(a, 'CodeAgentA1')).toBe(true);
    expect(await db.cles('dossier:')).toEqual(['dossier:x']);
    expect((await db.listerProfils()).length).toBe(2);
  });

  it('changement de code et suppression du profil', async () => {
    const a = await db.creerProfil('Agent A', 'CodeAgentA1');
    await db.ecrire('k', 1);
    expect(await db.changerCode('CodeAgentA1', 'Nouveau2026')).toBe(true);
    db.verrouiller();
    expect(await db.ouvrirProfil(a, 'CodeAgentA1')).toBe(false);
    expect(await db.ouvrirProfil(a, 'Nouveau2026')).toBe(true);
    expect(await db.lire('k')).toBe(1);
    await db.supprimerProfilCourant();
    expect(await db.listerProfils()).toEqual([]);
  });

  it('les données sont chiffrées au repos', async () => {
    await db.creerProfil('Agent A', 'CodeAgentA1');
    await db.ecrire('dossier:y', { nif: 'NIF-TEST-SECRET' });
    const brut = await new Promise<unknown[]>((res) => {
      const r = indexedDB.open('verif-fisc-rdc', 1);
      r.onsuccess = () => { const q = r.result.transaction('kv').objectStore('kv').getAll(); q.onsuccess = () => { res(q.result); r.result.close(); }; };
    });
    expect(JSON.stringify(brut)).not.toContain('NIF-TEST-SECRET');
  });
});
