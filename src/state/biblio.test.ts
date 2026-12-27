import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { strToU8, unzipSync, strFromU8, zipSync } from 'fflate';
import { changerCode, cles, creerProfil, exporterSauvegarde, fichiersPresents, importerSauvegarde, ouvrirProfil, supprimerProfil, supprimerProfilCourant, toutEffacer } from '../storage/db';
import { ajouterDoc, exporterPaquet, fichierDe, genreDe, importerPaquet, listerMesDocs, modifierDoc, octetsDe, supprimerDoc, texteBureau, type Infos } from './biblio';
import { lettreWord } from '../pdf/documents';
import { composer, LETTRES } from '../knowledge/biblio/lettres';

const pdf = (n: number, x = 7) => { const u = new Uint8Array(n).map((_, i) => (i * x) % 251); u.set(strToU8('%PDF-1.7')); return u; };
const f = (u: Uint8Array, nom: string) => new File([u as Uint8Array<ArrayBuffer>], nom);
const I: Infos = { titre: 'Mon cours', cat: 'cours', services: ['formation'], impots: ['TVA'], rayon: 'Documents ajoutés', an: 2024 };
beforeEach(async () => { await toutEffacer(); });

describe('Documents ajoutés', () => {
  it('un gros fichier fait l’aller-retour, en morceaux chiffrés', async () => {
    await creerProfil('A', '123456');
    const u = pdf(9_500_000), d = await ajouterDoc(f(u, 'C:\\dossier\\cours<x>.pdf'), I);
    expect(d.n).toBe(3); expect(d.nom).toBe('cours_x_.pdf'); expect(d.genre).toBe('pdf');
    const lu = await octetsDe(d); expect(lu!.length).toBe(u.length); expect(lu!.every((x, i) => x === u[i])).toBe(true);
    expect((await fichierDe(d))!.type).toBe('application/pdf');
    await modifierDoc(d, { ...I, titre: 'Autre titre' }); const [m] = await listerMesDocs(); expect(m.titre).toBe('Autre titre'); expect(m.absent).toBe(false); expect(await octetsDe(m)).not.toBeNull();
    await supprimerDoc(d.id); expect(await listerMesDocs()).toEqual([]); expect((await fichiersPresents()).size).toBe(0);
  });
  it('lisible après un changement de code ; invisible pour un autre agent ; effacé avec le profil', async () => {
    const a = await creerProfil('A', '123456'), d = await ajouterDoc(f(pdf(1000), 'a.pdf'), I);
    expect(await changerCode('123456', '654321')).toBe(true);
    expect(await ouvrirProfil(a, '654321')).toBe(true); expect((await octetsDe((await listerMesDocs())[0]))!.length).toBe(1000);
    const b = await creerProfil('B', '111111'); expect(await listerMesDocs()).toEqual([]); expect(await octetsDe(d)).toBeNull();
    await ajouterDoc(f(pdf(500), 'b.pdf'), I);
    await supprimerProfil(a); expect((await fichiersPresents()).size).toBe(1); // le fichier de B reste
    await supprimerProfilCourant(); await creerProfil('C', '222222'); void b;
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('verif-fisc-rdc', 1); o.onsuccess = () => r(o.result); });
    const ks = await new Promise<IDBValidKey[]>((r) => { const q = db.transaction('kv').objectStore('kv').getAllKeys(); q.onsuccess = () => r(q.result); }); db.close();
    expect(ks.filter((k) => String(k).startsWith('f:'))).toEqual([]);
  });
  it('sauvegarde : la fiche revient, le fichier est annoncé absent', async () => {
    await creerProfil('A', '123456'); await ajouterDoc(f(pdf(5_000_000), 'a.pdf'), I);
    const s = await (await exporterSauvegarde('motdepasse')).text(); expect(s.length).toBeLessThan(100_000);
    await toutEffacer(); await creerProfil('Z', '999999'); await importerSauvegarde(s, 'motdepasse');
    const [d] = await listerMesDocs(); expect(d.titre).toBe('Mon cours'); expect(d.absent).toBe(true); expect(await octetsDe(d)).toBeNull();
  });
  it('refuse les fichiers dangereux ou illisibles', async () => {
    await creerProfil('A', '123456');
    for (const [u, n] of [[strToU8('<!doctype html><script>'), 'x.txt'], [strToU8('MZ\0\0'), 'x.pdf'], [new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]), 'x.doc'], [zipSync({ 'a.exe': new Uint8Array(3) }), 'x.docx'], [zipSync({ 'word/document.xml': strToU8('<a/>'), 'word/vbaProject.bin': new Uint8Array(3) }), 'm.docx'], [new Uint8Array(0), 'vide.pdf']] as [Uint8Array, string][]) await expect(ajouterDoc(f(u, n), I), n).rejects.toThrow();
    expect(await cles('bib:')).toEqual([]); expect((await fichiersPresents()).size).toBe(0);
    expect(genreDe(strToU8('Bonjour'), 'x.txt')).toBe('texte'); expect(genreDe(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 'p')).toBe('image');
  });
  it('paquet : export, import, réimport sans double, entrées piégées', async () => {
    await creerProfil('A', '123456');
    const a = await ajouterDoc(f(pdf(3000), 'note.pdf'), I), b = await ajouterDoc(f(pdf(4000, 3), 'ns101.pdf'), I, 'p-ns101');
    const z = await exporterPaquet('Test', [a, b]);
    await toutEffacer(); await creerProfil('B', '123456');
    const r = await importerPaquet(new File([z], 'p.zip')); expect(r).toEqual({ titre: 'Test', ajoutes: 2, erreurs: [] });
    await importerPaquet(new File([z], 'p.zip')); const l = await listerMesDocs(); expect(l.length).toBe(2);
    const n = l.find((x) => x.id === 'p-ns101')!; expect(n.titre).toContain('Organisation et suivi'); expect((await octetsDe(n))!.length).toBe(4000);
    const piege = zipSync({ 'a.pdf': pdf(100), 'b.html': strToU8('<html>'), 'manifest.json': strToU8(JSON.stringify({ format: 'vfisc-paquet', version: 1, titre: { x: 1 }, docs: [{ fichier: 'a.pdf', titre: 5, cat: '__proto__', services: ['x', 'toString', 'mines'], impots: 'TVA', an: 'abc' }, { fichier: 'b.html' }, { fichier: 'absent.pdf' }, null] })) });
    const p = await importerPaquet(f(piege, 'p.zip')); expect(p.ajoutes).toBe(1); expect(p.erreurs.length).toBe(3);
    const x = (await listerMesDocs()).find((y) => y.nom === 'a.pdf')!; expect(x.cat).toBe('autres'); expect(x.services).toEqual(['mines']); expect(x.impots).toEqual([]); expect(x.an).toBeUndefined();
    await expect(importerPaquet(f(strToU8('rien'), 'p.zip'))).rejects.toThrow('n’est pas un paquet');
  });
  it('lettre Word : document valide, accents et caractères spéciaux gardés', async () => {
    const l = LETTRES[0], w = lettreWord(composer(l, { nom: 'A & B <SARL>', signataire: 'É' })), u = new Uint8Array(await w.arrayBuffer());
    expect(genreDe(u, 'l.docx')).toBe('docx'); expect(strFromU8(unzipSync(u)['word/document.xml'])).toContain('A &amp; B &lt;SARL&gt;'); expect(texteBureau(u, 'docx')[0]).toContain('A & B <SARL>');
  });
});
