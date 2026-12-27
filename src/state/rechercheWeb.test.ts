import { afterEach, describe, expect, it, vi } from 'vitest';
import { adresseSure, chercherDGI, contientNumeroImpot, lienSource, lireReponses, motsCles, texteSeul, titreFichier } from './rechercheWeb';

const rep = (x: unknown, ok = true) => ({ ok, json: async () => x }) as Response;
afterEach(() => vi.unstubAllGlobals());
describe('Recherche sur Internet', () => {
  it('un Numéro Impôt ne part jamais', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    for (const q of ['A1234567B', 'quitus a 1234567 b', 'NIF : A-1234567-B']) { expect(contientNumeroImpot(q), q).toBe(true); await expect(chercherDGI(q)).rejects.toThrow(/Numéro Impôt/); }
    expect(f).not.toHaveBeenCalled();
    for (const q of ['loi 004/2003', 'note 01/0042/2014', 'arrêté 076 du 13/01/2012', 'TVA 2026']) expect(contientNumeroImpot(q), q).toBe(false);
  });
  it('réponse piégée : adresses étrangères et code refusés', () => {
    for (const u of ['javascript:alert(1)', 'http://dgi.gouv.cd/a.pdf', 'https://dgi.gouv.cd.evil.com/a.pdf', 'https://evil.com/a.pdf', 'https://x@dgi.gouv.cd/a.pdf', 'https://dgi.gouv.cd:8443/a.pdf', '', null]) expect(adresseSure(u), String(u)).toBeUndefined();
    expect(lireReponses([{ source_url: 'https://evil.com/a.pdf', title: { rendered: 'x' } }, { source_url: 'https://dgi.gouv.cd/a.exe', title: { rendered: 'x' } }, null, 3], { code: 'erreur' })).toEqual([]);
    expect(texteSeul('<img src=x onerror=alert(1)>Loi d&#8217;finances &amp; TVA_2026')).toBe('Loi d’finances & TVA 2026'); expect(texteSeul({})).toBe('');
  });
  it('document déjà au catalogue reconnu', () => expect(lireReponses([{ source_url: 'https://dgi.gouv.cd/wp-content/uploads/2026/12/TVA-AU-31-JUILLET-2026.pdf', title: { rendered: 'TVA' }, date: '2026-12-01T15:49:23' }], [])).toMatchObject([{ connu: 's-tva', date: '2026-12-01', type: 'document' }]));
  it('sans résultat : essai mot par mot ; site muet : message clair', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string) => rep(u.includes('/media?') && u.endsWith('search=finances') ? [{ source_url: 'https://dgi.gouv.cd/lf.pdf', title: { rendered: 'LF' } }] : [])));
    expect(motsCles('la loi de finances')).toEqual(['finances', 'loi']);
    expect(await chercherDGI('loi de finances')).toMatchObject({ mot: 'finances', resultats: [{ titre: 'LF' }] });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('réseau'); }));
    await expect(chercherDGI('tva')).rejects.toThrow(/ne répond pas/);
  });
  it('une seule des deux réponses suffit', async () => { vi.stubGlobal('fetch', vi.fn(async (u: string) => (u.includes('/media?') ? rep(null, false) : rep([{ title: 'TVA', url: 'https://dgi.gouv.cd/tva/' }])))); expect((await chercherDGI('tva')).resultats).toHaveLength(1); });
  it('nom de fichier lisible', () => { expect(titreFichier('Arrete-034-Facture-Normalisee-DEF-compressed-1')).toBe('Arrete 034 Facture Normalisee DEF'); expect(titreFichier('Projet LF 2027 - texte')).toBe('Projet LF 2027 - texte'); });
  it('lien vers une source', () => expect(lienSource('loi & TVA', 'leganet.cd')).toBe('https://www.google.com/search?q=loi%20%26%20TVA%20site%3Aleganet.cd'));
});
