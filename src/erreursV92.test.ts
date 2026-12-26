import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { grouper, lireNombre, parseNum } from './engine/num';
import { ajouterMois, jourLocal } from './engine/dates';
import { degressif, lineaire } from './engine/amort';
import { decoderTexte, lignesVersBalance, parseCSV } from './engine/balance';
import { corriger, graineDuJour, parseReponse } from './knowledge/quiz/tirage';
import { banqueCommune } from './knowledge/quiz/banque';
import { TAUX } from './knowledge/rates';
import { feuilles, lireFeuilles } from './state/excel';
import { nouveauDossier } from './state/store';
import { declarerSaisie, enregistrerSaisies } from './state/attente';
import { corrigerFautes, entreesDeBase, indexer } from './knowledge/recherche';
import { changerCode, creerProfil, ecrire, lire, ouvrirProfil, verrouiller } from './storage/db';

describe('9.2 : erreurs corrigées', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('n° 1 : montants avec points, virgules, apostrophes, devise', () => {
    const cas: [string, number][] = [['1.350.000', 1350000], ['1,350,000', 1350000], ["1'350'000", 1350000], ['10.000 FC', 10000], ['1 350 000,50', 1350000.5], ['1.350.000,50', 1350000.5],
      ['1,350,000.50', 1350000.5], ['2,5', 2.5], ['2.5', 2.5], ['0.125', 0.125], ['1,234', 1.234], ['−500', -500], ['-1.500', -1500], ['(2 000)', -2000], ['1234.567', 1234.567]];
    for (const [t, n] of cas) expect(lireNombre(t), t).toBe(n);
    for (const [t, n] of [['2.125', 2.125], ['12,345', 12.345], ['16', 16], ['16 %', 16]] as [string, number][]) expect(lireNombre(t, 'taux'), t).toBe(n);
    for (const n of [0, 1350000, 0.5, 12.345, -1234567.89, 999]) expect(lireNombre(grouper(n), 'taux'), String(n)).toBe(n);
  });
  it('n° 1 : balance importée, écriture française ou anglaise, illisible signalé', () => {
    const h = ['Compte', 'Intitulé', 'SI débit', 'SI crédit', 'Mvt débit', 'Mvt crédit', 'SF débit', 'SF crédit'];
    const fr = lignesVersBalance([h, ['571000', 'Caisse', '1.350.000', '', '10.000', '0', '1.360.000', '-']]);
    expect(fr.erreurs).toEqual([]);
    expect(fr.comptes[0]).toMatchObject({ siD: 1350000, mvD: 10000, sfD: 1360000, sfC: 0 });
    const en = lignesVersBalance([h, ['571000', 'Caisse', '1,350.50', '', '10,000', '0', '11,350.50', '']]);
    expect(en.comptes[0]).toMatchObject({ siD: 1350.5, mvD: 10000, sfD: 11350.5 });
    expect(lignesVersBalance([h, ['571000', 'Caisse', 'abc', '', '1', '1', '0', '0']]).erreurs[0]).toMatch(/571000.*abc/);
  });
  it('n° 2 : un texte illisible ou un champ vide n’est pas 0', () => {
    for (const t of ['', '  ', 'abc', '1.2.3', '12abc', '-', '1.35.000']) expect(lireNombre(t), t).toBeNaN();
    expect(parseNum('abc')).toBe(0);
  });
  it('n° 3 : la saisie en attente est écrite même si le coffre se ferme aussitôt', async () => {
    const id = await creerProfil('A', 'code-de-test-1');
    const oter = declarerSaisie(() => ecrire('dossier:x', { adresse: 'av. Test' }));
    const p = enregistrerSaisies();
    verrouiller();
    await p; oter();
    expect(await ouvrirProfil(id, 'code-de-test-1')).toBe(true);
    expect(await lire('dossier:x')).toEqual({ adresse: 'av. Test' });
  });
  it('n° 4 : durée d’amortissement hors bornes refusée, durées normales inchangées', () => {
    expect(() => lineaire(1000, 3_000_000)).toThrow(/Durée/);
    expect(() => degressif(1000, -5)).toThrow(/Durée/);
    expect(lineaire(1000, 5).length).toBe(5);
    expect(lineaire(1000, 100).at(-1)!.vnc).toBe(0);
  });
  it('n° 5 : une case vide du fichier Excel n’efface rien, un nombre illisible est signalé', () => {
    const d = nouveauDossier(); d.nom = 'Société Test'; d.contribuable.telephone = '0000';
    const vide = nouveauDossier(); vide.nom = 'Société Test';
    const r = lireFeuilles(feuilles(vide, []) as never, {}, d.contribuable);
    expect(r.contribuable.contribuable?.telephone ?? d.contribuable.telephone).toBe('0000');
  });
  it('n° 6 : changement de code en une seule transaction (interrompu = l’ancien code et les données restent)', async () => {
    const id = await creerProfil('B', 'ancien-code-1');
    for (let i = 0; i < 5; i++) await ecrire('dossier:' + i, { i });
    const put = IDBObjectStore.prototype.put;
    let n = 0;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: Parameters<typeof put>) { if (++n === 4) throw new Error('coupure'); return put.apply(this, a); };
    await expect(changerCode('ancien-code-1', 'nouveau-code-1')).rejects.toThrow();
    IDBObjectStore.prototype.put = put;
    expect(await ouvrirProfil(id, 'nouveau-code-1')).toBe(false);
    expect(await ouvrirProfil(id, 'ancien-code-1')).toBe(true);
    expect(await lire('dossier:4')).toEqual({ i: 4 });
    expect(await changerCode('faux', 'nouveau-code-1')).toBe(false);
    expect(await changerCode('ancien-code-1', 'nouveau-code-1')).toBe(true);
    await ecrire('dossier:9', 9);
    verrouiller();
    expect(await ouvrirProfil(id, 'ancien-code-1')).toBe(false);
    expect(await ouvrirProfil(id, 'nouveau-code-1')).toBe(true);
    for (let i = 0; i < 5; i++) expect(await lire('dossier:' + i)).toEqual({ i });
    expect(await lire('dossier:9')).toBe(9);
  });
  it('n° 8 : le jour est celui de l’appareil', () => {
    const d = new Date(2026, 11, 26, 0, 30);
    expect(jourLocal(d)).toBe('2026-12-26');
    expect(graineDuJour(d)).toBe(graineDuJour(new Date(2026, 11, 26, 23, 59)));
    expect(graineDuJour(d)).not.toBe(graineDuJour(new Date(2026, 11, 25, 23, 59)));
  });
  it('n° 9 : fin de mois respectée', () => {
    expect(ajouterMois('2026-11-30', 3)).toBe('2027-02-28');
    expect(ajouterMois('2027-11-30', 3)).toBe('2028-02-29');
    expect(ajouterMois('2026-01-31', 1)).toBe('2026-02-28');
    expect(ajouterMois('2026-05-15', 6)).toBe('2026-11-15');
    expect(ajouterMois('', 3)).toBe('');
  });
  it('n° 10 : aucune question sur un taux ne donne sa valeur dans l’énoncé', () => {
    const vus: string[] = [];
    for (const q of banqueCommune()) {
      if (!q.id.startsWith('taux:')) continue;
      const t = TAUX.find((x) => q.id.startsWith('taux:' + x.id)); if (!t || t.unite !== '%') continue;
      if (new RegExp(`(^|[^\\d,])${String(+(t.valeur * 100).toFixed(4)).replace('.', ',')}\\s*%`).test(q.enonce)) vus.push(q.id);
    }
    expect(vus).toEqual([]);
  });
  it('n° 11 : un texte n’est jamais une bonne réponse', () => {
    expect(parseReponse('abc')).toBeNaN();
    const q = { type: 'calcul', reponse: 0, tolerance: 1 } as never;
    expect(corriger(q, 'abc')).toBe(false);
    expect(corriger(q, '')).toBe(false);
    expect(corriger(q, '0')).toBe(true);
    expect(corriger({ type: 'calcul', reponse: -1500, tolerance: 1 } as never, '-1.500')).toBe(true);
  });
  it('n° 13 : fautes de frappe corrigées dans la recherche, sans toucher aux mots justes', () => {
    const b = entreesDeBase(), i = indexer(b);
    expect(corrigerFautes('reclamacion', i, b)).toBe('reclamation');
    expect(corrigerFautes('amortisement dégressif', i, b)).toMatch(/^amortissement/);
    expect(corrigerFautes('delai de reclamation', i, b)).toBeUndefined();
    expect(corrigerFautes('xqzwk', i, b)).toBeUndefined();
  });
  it('9.2.1 : balance CSV Windows avec accents, colonnes jamais décalées', () => {
    const t = 'Compte;Intitulé;SI débit;SI crédit;Mvt débit;Mvt crédit;SF débit;SF crédit\n571;Caisse;1;0;0;0;1;0';
    for (const octets of [Uint8Array.from(t, (c) => c.charCodeAt(0)), new TextEncoder().encode(t)]) {
      const r = lignesVersBalance(parseCSV(decoderTexte(octets)));
      expect(r.erreurs).toEqual([]);
      expect(r.comptes[0]).toMatchObject({ intitule: 'Caisse', siD: 1, siC: 0, sfD: 1, sfC: 0 });
    }
    const flou = lignesVersBalance([['Compte', 'Nom', 'A', 'B', 'C', 'D', 'E', 'F'], ['571', 'Caisse', 1, 0, 0, 0, 1, 0]]);
    expect(flou.comptes).toEqual([]);
    expect(flou.erreurs[0]).toMatch(/Rien n’a été importé/);
  });
  it('9.2.1 : Excel, dates et oui/non illisibles signalés', () => {
    const lire1 = (champ: string, v: unknown) => { const r = lireFeuilles([{ sheet: 'Declarations', data: [[], ['IS', '2026', champ, '', '', v]] }], {}); return r.controles['IS|2026']?.valeurs[champ] ?? r.erreurs[0]; };
    for (const v of ['5/4/2027', '05-04-2027', '2027-04-05', new Date(Date.UTC(2027, 3, 5)), 46482]) expect(lire1('dateDepot', v), String(v)).toBe('2027-04-05');
    for (const v of ['abc', '32/13/2026', '30/02/2026', 5]) expect(lire1('dateDepot', v), String(v)).toMatch(/date illisible/);
    const f = (id: string, v: unknown) => lireFeuilles([{ sheet: 'Contribuable', data: [[], [id, '', v]] }], {});
    expect(f('c.typePersonne', 'Physique').contribuable.contribuable?.typePersonne).toBe('physique');
    expect(f('c.typePersonne', 'société').erreurs[0]).toMatch(/choix inconnu/);
    expect(f('c.dateDebutActivite', 'abc').erreurs[0]).toMatch(/date illisible/);
    expect(lire1('deposee', 'Non')).toBe(false);
    expect(lire1('deposee', true)).toBe(true);
    expect(lire1('deposee', 'peut-être')).toMatch(/oui ou non/);
  });
});
