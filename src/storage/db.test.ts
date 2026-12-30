import 'fake-indexeddb/auto';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Itérations réduites pour la vitesse des tests (le code de production utilise 600 000).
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

describe('Code de secours (code d’accès oublié)', () => {
  const S = 'ABCD-EFGH-JKLM-NPQR-STUV';
  it('nouveau code sans perte ; l’ancien ne marche plus ; le code de secours reste valable après chaque changement', async () => {
    const a = await db.creerProfil('Agent A', 'CodeAgentA1');
    await db.ecrire('dossier:x', { nom: 'X' });
    expect(await db.aSecours(a)).toBe(false);
    expect(await db.activerSecours('MauvaisCode1', S)).toBe(false);
    expect(await db.activerSecours('CodeAgentA1', S)).toBe(true);
    expect(await db.changerCode('CodeAgentA1', 'Second2026')).toBe(true);
    db.verrouiller();
    expect(await db.reinitialiserCode(a, 'ABCD-EFGH-JKLM-NPQR-STUW', 'Troisieme2026')).toBe(false);
    expect(db.estOuvert()).toBe(false);
    expect(await db.ouvrirProfil(a, 'Second2026')).toBe(true);
    db.verrouiller();
    for (const c of ['Troisieme2026', 'Quatrieme2026']) {
      expect(await db.reinitialiserCode(a, ' abcdefghjklmnpqrstuv ', c)).toBe(true);
      expect(await db.lire('dossier:x')).toEqual({ nom: 'X' });
      db.verrouiller();
      expect(await db.ouvrirProfil(a, 'Second2026')).toBe(false);
      expect(await db.ouvrirProfil(a, c)).toBe(true);
      expect(await db.lire('dossier:x')).toEqual({ nom: 'X' });
      db.verrouiller();
    }
  });
  it('un code remplacé ne marche plus ; il n’ouvre pas le profil d’un autre agent', async () => {
    const a = await db.creerProfil('Agent A', 'CodeAgentA1'); await db.activerSecours('CodeAgentA1', S);
    const N = 'WXYZ-2345-6789-ABCD-EFGH'; await db.activerSecours('CodeAgentA1', N);
    expect(await db.verifierAgent('CodeAgentA1')).toBe(true); expect(await db.verifierAgent(N)).toBe(true); expect(await db.verifierAgent(N, true)).toBe(false); expect(await db.verifierAgent(S)).toBe(false);
    db.verrouiller();
    const b = await db.creerProfil('Agent B', 'CodeAgentB1'); db.verrouiller();
    expect(await db.reinitialiserCode(a, S, 'Nouveau2026')).toBe(false); expect(await db.reinitialiserCode(b, N, 'Nouveau2026')).toBe(false);
  });
  it('sauvegarde : mot de passe ou code de secours ; sans code de secours, message clair', async () => {
    await db.creerProfil('Agent A', 'CodeAgentA1'); await db.ecrire('k', 7);
    const sans = await (await db.exporterSauvegarde('Sauve2026')).text();
    await db.activerSecours('CodeAgentA1', S);
    const t = await (await db.exporterSauvegarde('Sauve2026')).text(); expect(t).not.toContain('ABCD'); db.verrouiller();
    await db.creerProfil('Agent B', 'CodeAgentB1');
    await expect(db.importerSauvegarde(t, 'Faux2026xx')).rejects.toThrow(/incorrect/); await expect(db.importerSauvegarde(sans, S)).rejects.toThrow(/sans code de secours/);
    expect(await db.importerSauvegarde(t, S)).toBe(1); expect(await db.lire('k')).toBe(7); expect(await db.importerSauvegarde(sans, 'Sauve2026')).toBe(1);
    expect(await db.aSecours()).toBe(false); // le code de secours d'un autre profil n'est pas importé
  });
  it('supprimer un profil oublié sans toucher aux autres', async () => {
    const a = await db.creerProfil('Agent A', 'CodeAgentA1'); await db.ecrire('k', 1); db.verrouiller();
    const b = await db.creerProfil('Agent B', 'CodeAgentB1'); await db.ecrire('k', 2); db.verrouiller();
    await db.supprimerProfil(a);
    expect((await db.listerProfils()).map((p) => p.id)).toEqual([b]); expect(await db.ouvrirProfil(a, 'CodeAgentA1')).toBe(false); expect(await db.ouvrirProfil(b, 'CodeAgentB1')).toBe(true); expect(await db.lire('k')).toBe(2);
  });

  it('sauvegarde coupée ou abîmée : message en français, rien n’est modifié', async () => {
    await db.creerProfil('Agent', 'CodeAgent11'); await db.ecrire('k', 7);
    const t = await (await db.exporterSauvegarde('Sauve2026')).text(), o = JSON.parse(t);
    for (const x of ['', '{', t.slice(0, t.length / 2), 'null', '[]', JSON.stringify({ ...o, data: undefined }), JSON.stringify({ ...o, salt: 'é!' }), JSON.stringify({ ...o, iterations: 'x' })]) await expect(db.importerSauvegarde(x, 'Sauve2026'), x.slice(0, 30)).rejects.toThrow(/abîmé ou incomplet|non reconnu/);
    await expect(db.importerSauvegarde(JSON.stringify({ ...o, data: { ...o.data, ct: o.data.ct.slice(0, -8) } }), 'Sauve2026')).rejects.toThrow(/altéré/);
    expect(await db.lire('k')).toBe(7); expect(await db.importerSauvegarde(t, 'Sauve2026')).toBeGreaterThan(0);
  });
});
