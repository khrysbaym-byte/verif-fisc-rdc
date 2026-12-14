import { describe, it, expect, afterEach } from 'vitest';
import { TAUX, BAREME_ANNUEL, tauxParId } from './rates';
import { TEXTES, texte, citation } from './textes';
import { appliquerConfig, reinitialiserConfig, piecesEffectives, modifTaux, tauxOrigine, chargerConfig, ETAT_CONFIG } from './config';
import { MODULE_IS } from '../engine/is';
import type { Contexte } from '../engine/controle';
import { taux, PARAM_DEFAUT } from '../state/store';

const ctx = (): Contexte => ({
  periode: '2026', dateControle: '2027-09-15', piecesFournies: new Set(),
  taux: (id) => tauxParId(id),
});
const BASE = { deposee: true, dateDepot: '2027-04-20', impotDeclare: 22_000_000, caDeclare: 1_000_000_000, resultatComptable: 100_000_000, caComptable: 1_000_000_000, soldePaye: 22_000_000, datePaiement: '2027-04-20' };
const isDu = () => MODULE_IS.calculer(BASE, ctx()).etapes.find((e) => e.libelle.startsWith('IS dû'))!.resultat;

afterEach(() => reinitialiserConfig());

describe('Configuration de l’institution', () => {
  it('un taux modifié est utilisé par les calculs, avec la valeur d’origine conservée', () => {
    expect(isDu()).toBe(30_000_000);
    const err = appliquerConfig({ taux: { 'is.taux': { valeur: 0.25, motif: 'test', le: '2027-01-02' } } });
    expect(err).toEqual([]);
    expect(tauxParId('is.taux')).toBe(0.25);
    expect(isDu()).toBe(25_000_000);
    expect(modifTaux('is.taux')?.motif).toBe('test');
    expect(tauxOrigine('is.taux')?.valeur).toBe(0.3);
    reinitialiserConfig();
    expect(tauxParId('is.taux')).toBe(0.3);
  });

  it('les Paramètres de l’agent restent prioritaires sur la configuration', () => {
    appliquerConfig({ taux: { 'is.taux': { valeur: 0.25 } } });
    expect(taux({ ...PARAM_DEFAUT, overrides: { 'is.taux': 0.28 } }, 'is.taux')).toBe(0.28);
    expect(taux(PARAM_DEFAUT, 'is.taux')).toBe(0.25);
  });

  it('les valeurs invalides sont ignorées une par une', () => {
    const err = appliquerConfig({ taux: { 'is.taux': { valeur: 3 }, 'inconnu.x': { valeur: 1 }, 'is.minimum': { du: '01/01/2026' }, 'tva.taux': { valeur: 0.08 } }, bareme: [{ de: 5, a: null, taux: 0.1 }] });
    expect(err.length).toBe(4);
    expect(tauxParId('is.taux')).toBe(0.3);
    expect(tauxParId('tva.taux')).toBe(0.08);
    expect(BAREME_ANNUEL[0].de).toBe(0);
    expect(appliquerConfig('n’importe quoi')).toEqual(['configuration illisible']);
  });

  it('barème modifié appliqué puis restauré', () => {
    const avant = BAREME_ANNUEL.map((t) => ({ ...t }));
    expect(appliquerConfig({ bareme: [{ de: 0, a: 2_000_000, taux: 0 }, { de: 2_000_000, a: null, taux: 0.2 }] })).toEqual([]);
    expect(BAREME_ANNUEL.length).toBe(2);
    reinitialiserConfig();
    expect(BAREME_ANNUEL).toEqual(avant);
  });

  it('texte modifié et nouvel article visibles par texte() et citation()', () => {
    const n = TEXTES.length;
    const err = appliquerConfig({ textes: {
      'L23053.56': { texte: 'Texte modifié (test).' },
      'LFR26032.1': { loi: 'LFR n° 26/032', art: '1', theme: 'Test', texte: 'Nouvel article (test).', page: 3 },
      'X.2': { loi: 'Sans texte', art: '2' },
    } });
    expect(err).toEqual(['nouvel article X.2 : loi, article et texte obligatoires']);
    expect(texte('L23053.56')?.texte).toBe('Texte modifié (test).');
    expect(citation('LFR26032.1')).toBe('art. 1 LFR n° 26/032');
    expect(TEXTES.length).toBe(n + 1);
    reinitialiserConfig();
    expect(TEXTES.length).toBe(n);
    expect(texte('LFR26032.1')).toBeUndefined();
    expect(texte('L23053.56')?.texte).not.toBe('Texte modifié (test).');
  });

  it('pièce désactivée absente des manquements, pièce renommée reprise', () => {
    const avant = MODULE_IS.calculer(BASE, ctx()).manquements.map((m) => m.id);
    expect(avant).toContain('piece:is.bilan');
    appliquerConfig({ pieces: { 'is.bilan': { desactivee: true }, 'is.cr': { libelle: 'Compte de résultat (modèle SYSCOHADA)' } } });
    const r = MODULE_IS.calculer(BASE, ctx());
    expect(r.manquements.map((m) => m.id)).not.toContain('piece:is.bilan');
    expect(r.manquements.find((m) => m.id === 'piece:is.cr')?.libelle).toBe('Pièce manquante : Compte de résultat (modèle SYSCOHADA)');
    expect(piecesEffectives(MODULE_IS.pieces).some((p) => p.id === 'is.bilan')).toBe(false);
  });

  it('chargement : serveur, puis copie locale hors ligne, et rien sans fichier', async () => {
    const stock = new Map<string, string>();
    (globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: (k: string) => stock.get(k) ?? null, setItem: (k: string, v: string) => void stock.set(k, v), removeItem: (k: string) => void stock.delete(k) } as Storage;
    const f = globalThis.fetch;
    try {
      globalThis.fetch = (async () => new Response(JSON.stringify({ modifieLe: '2027-01-02T10:00:00Z', taux: { 'is.taux': { valeur: 0.25 } } }), { status: 200 })) as typeof fetch;
      await chargerConfig();
      expect(ETAT_CONFIG.source).toBe('serveur');
      expect(tauxParId('is.taux')).toBe(0.25);
      reinitialiserConfig();
      globalThis.fetch = (async () => { throw new TypeError('hors ligne'); }) as typeof fetch;
      await chargerConfig();
      expect(ETAT_CONFIG.source).toBe('copie locale');
      expect(tauxParId('is.taux')).toBe(0.25);
      reinitialiserConfig();
      globalThis.fetch = (async () => new Response('', { status: 404 })) as typeof fetch;
      await chargerConfig();
      expect(ETAT_CONFIG.source).toBe('aucune');
      expect(tauxParId('is.taux')).toBe(0.3);
    } finally {
      globalThis.fetch = f;
    }
  });

  it('TAUX garde le même nombre d’éléments', () => {
    const n = TAUX.length;
    appliquerConfig({ taux: { 'is.taux': { valeur: 0.2, reference: 'LFR n° 26/032, art. 1' } } });
    expect(TAUX.length).toBe(n);
    expect(TAUX.find((t) => t.id === 'is.taux')!.sources[0].doc).toBe('LFR n° 26/032, art. 1');
  });
});
