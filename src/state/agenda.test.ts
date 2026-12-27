import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { actes, AVIS_REDRESSEMENT, classer, datesFiscales, echeancesDossier, finDuDelai, quand, REGLES, type Echeance } from '../engine/agenda';
import { finDelaiJours, finDelaiMois } from '../engine/dates';
import { docDeBase } from '../knowledge/biblio';
import { DECLARATIONS } from '../knowledge/biblio/declarations';
import { PROCEDURES } from '../knowledge/biblio/procedures';
import { chercher, entreesDeBase, indexer } from '../knowledge/recherche';
import { creerProfil, exporterSauvegarde, importerSauvegarde, ouvrirProfil, toutEffacer, verrouiller } from '../storage/db';
import { ajouterDelais, echeances, lireAgenda, marquer, supprimerDelai } from './agenda';

const acte = (de: string) => actes().find((a) => a.de === de)!;
const delai = (de: string, n: number) => acte(de).delais.find((d) => d.n === n)!;
const dossier = (x: object = {}) => ({ id: 'x', nom: 'EXEMPLE', notification: '2026-12-01', reponseContribuable: { ref: '', date: '' }, rectificatifDate: '', ...x });
const J = '2026-12-28';
const ajout = (de: string, n: number, depart: string, dos?: string) => { const { cle: _c, coche: _o, procedure: _p, ...d } = delai(de, n); return { ...d, depart, dossier: dos }; };

describe('Agenda : délais', () => {
  it('exemples validés', () => {
    expect(finDuDelai('2026-12-17', 15, 'j', 'x').date).toBe('2027-01-01');
    expect(finDuDelai('2026-12-17', 3, 'm', 'x').date).toBe('2027-03-17');
    expect(finDuDelai('2026-12-21', 8, 'j', 'x').date).toBe('2026-12-29');
    expect(finDuDelai('2026-12-17', 15, 'j', 'AMR').calcul.map((c) => c.d)).toEqual(['2026-12-17', '2026-12-18', '2027-01-01']);
  });
  it('le détail du calcul arrive toujours à la date du moteur', () => {
    for (let i = 0; i < 800; i++) {
      const d = new Date(Date.UTC(2023, 10, 20 + i)).toISOString().slice(0, 10);
      for (const [n, u] of [[8, 'j'], [15, 'j'], [20, 'j'], [1, 'm'], [3, 'm'], [180, 'm']] as const) {
        const f = finDuDelai(d, n, u, 'x'); expect(f.date).toBe(u === 'j' ? finDelaiJours(d, n) : finDelaiMois(d, n));
        expect(f.calcul.at(-1)!.d).toBe(f.date); expect([0, 6]).not.toContain(new Date(f.date).getUTCDay());
      }
    }
  });
  it('fins de mois et année bissextile', () => {
    expect(finDuDelai('2027-11-29', 3, 'm', 'x').date).toBe('2028-02-28'); // du 30/11 au 29/02, veille = 28/02
    expect(finDuDelai('2028-02-28', 1, 'm', 'x').date).toBe('2028-03-28');
  });
  it('chaque délai des procédures se retrouve, une seule fois par acte, avec ses articles', () => {
    const l = actes().flatMap((a) => a.delais);
    for (const c of PROCEDURES.flatMap((p) => p.etapes.flatMap((e) => e.calc ?? []))) expect(l.some((d) => d.n === c.n && d.u === c.u && !!d.mini === !!c.mini)).toBe(true);
    expect(new Set(l.map((d) => d.cle)).size).toBe(l.length);
    for (const d of l) expect(d.bases.length, d.cle).toBeGreaterThan(0);
  });
  it('cases cochées d’office', () => {
    const c = (de: string) => acte(de).delais.filter((d) => d.coche).map((d) => `${d.n}${d.u}`);
    expect(c('Réception de l’AMR').sort()).toEqual(['15j', '3m']); expect(c('Signification du commandement')).toEqual(['8j']);
    expect(c('Première intervention')).toEqual([]); expect(c('Réception de la lettre autorisant le réexamen')).toEqual([]); expect(c('Réception de la réclamation').length).toBe(2);
    expect(delai('Réception de l’AMR', 15).bases).toContain('Loi 004/2003 art. 60');
  });
});

describe('Agenda : dossiers', () => {
  it('20 jours après l’avis, jusqu’à la réponse', () => {
    const [e] = echeancesDossier(dossier()); expect(e.date).toBe('2026-12-21'); expect(e.bases).toContain('Loi 004/2003 art. 37');
    for (const x of [{ notification: '' }, { reponseContribuable: { ref: '', date: '2026-12-10' } }, { reponseContribuable: { ref: 'L/1', date: '' } }, { rectificatifDate: '2026-12-20' }]) expect(echeancesDossier(dossier(x))).toEqual([]);
  });
});

describe('Agenda : dates fiscales', () => {
  it('28/12/2026 : prochaines dates', () => {
    const l = datesFiscales(J), d = (t: string) => l.find((e) => e.titre.startsWith(t))?.date;
    expect(d('TVA de décembre')).toBe('2027-01-15'); expect(d('IRPP sur les salaires de décembre')).toBe('2027-01-15');
    expect(d('Petites entreprises : 1er')).toBe('2027-02-01'); expect(d('Relevé trimestriel, 4e trimestre 2026')).toBe('2027-01-11');
    expect(d('Listes des clients et des fournisseurs 2026')).toBe('2027-03-31'); expect(d('IS et IRPP au régime réel 2026')).toBe('2027-04-30');
    expect(d('1er acompte')).toBe('2027-07-26'); expect(l.length).toBe(REGLES.length); // 25/07/2027 : dimanche
  });
  it('jamais passées ; report gardé jusqu’au lundi ; suivante si faite', () => {
    for (let i = 0; i < 800; i++) { const j = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), l = datesFiscales(j); expect(l.length).toBe(REGLES.length); for (const e of l) expect(e.date >= j).toBe(true); }
    expect(datesFiscales('2026-08-17').find((e) => e.id.startsWith('f:tva'))!.titre).toBe('TVA de juillet'); // 15/08/2026 : samedi
    const tva = datesFiscales(J, new Set(['f:tva:2027-01-15'])).filter((e) => e.id.startsWith('f:tva')); expect(tva.map((e) => e.titre)).toEqual(['TVA de décembre', 'TVA de janvier']);
    expect(datesFiscales('2026-05-02').find((e) => e.id.startsWith('f:tva'))!.titre).toBe('TVA d’avril');
  });
  it('mêmes dates que les fiches de déclaration', () => {
    const NOMS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    for (const r of REGLES) for (const f of r.fiches) {
      const t = DECLARATIONS.find((d) => d.id === f)!.echeance, ds = r.dates(2027).map((x) => x.d);
      if (/^Le 15 du mois suivant$/.test(t)) expect(ds.every((d) => d.endsWith('-15')) && ds.length === 12, f).toBe(true);
      else if (/10 jours/.test(t)) expect(ds).toEqual(['2027-01-10', '2027-04-10', '2027-07-10', '2027-10-10']);
      else expect(ds, f).toEqual([...t.matchAll(/(\d\d) (janvier|mars|avril|juillet|septembre|novembre)/g)].map((m) => `2027-${String(NOMS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1]}`));
    }
  });
  it('chaque base légale mène à un texte', () => {
    const ix = indexer(entreesDeBase()), manque: string[] = [];
    for (const b of new Set([...datesFiscales(J), ...actes().flatMap((a) => a.delais)].flatMap((e) => e.bases))) if (!docDeBase(b) && !chercher(b, ix, 1).length) manque.push(b);
    // Articles inchangés, lus dans le texte intégral du Code des impôts 2023.
    expect(manque.filter((b) => !/^Loi 004\/2003 art\./.test(b))).toEqual([]);
  });
});

describe('Agenda : classement', () => {
  const e = (date: string, mini?: boolean): Echeance => ({ id: date + (mini ? 'm' : ''), origine: 'ajout', date, titre: 't', sous: '', bases: [], calcul: [], notes: [], mini });
  it('limites des groupes', () => {
    const g = classer(['2026-12-27', '2026-12-28', '2027-01-04', '2027-01-05'].map((d) => e(d)), J);
    expect([g.retard, g.semaine, g.tard].map((l) => l.map((x) => x.date))).toEqual([['2026-12-27'], ['2026-12-28', '2027-01-04'], ['2027-01-05']]);
    const m = classer([e('2026-12-01', true)], J); expect(m.retard).toEqual([]); expect(m.ecoule.length).toBe(1);
    expect(classer([e('2026-12-01')], J, new Set(['2026-12-01'])).fait.length).toBe(1);
    expect(['2026-12-21', '2026-12-28', '2026-12-29', '2027-01-01'].map((d) => quand(e(d), J))).toEqual(['depuis 7 jours', 'aujourd’hui', 'demain', '4 jours']);
  });
});

describe('Agenda : enregistrement', () => {
  beforeEach(async () => { await toutEffacer(); });
  it('ajouter, marquer, rétablir, supprimer, rouvrir, sauvegarder', async () => {
    const p = await creerProfil('A', '123456'); expect(await lireAgenda()).toEqual({ ajouts: [], faites: {} });
    await Promise.all([ajouterDelais([ajout('Réception de l’AMR', 15, '2026-12-17', 'x'), ajout('Réception de l’AMR', 3, '2026-12-17', 'x')]), ajouterDelais([ajout('Signification du commandement', 8, '2026-12-21')])]);
    let a = await ajouterDelais([ajout('Réception de l’AMR', 15, '2026-12-17', 'x')]); expect(a.ajouts.length).toBe(3); // pas de doublon
    const l = echeances(a, [dossier()], J), id = l.find((e) => e.date === '2027-01-01')!.id; expect(l.filter((e) => e.origine === 'ajout').length).toBe(3);
    a = await marquer(id, true); expect(classer(echeances(a, [dossier()], J), J, new Set(Object.keys(a.faites))).fait.map((e) => e.id)).toEqual([id]);
    verrouiller(); await ouvrirProfil(p, '123456'); expect(await lireAgenda()).toEqual(a);
    const s = await (await exporterSauvegarde('motdepasse')).text(); expect(s).not.toContain('AMR');
    await toutEffacer(); await creerProfil('B', '999999'); await importerSauvegarde(s, 'motdepasse'); expect(await lireAgenda()).toEqual(a);
    a = await marquer(id, false); expect(a.faites).toEqual({}); a = await supprimerDelai(id); expect(a.ajouts.length).toBe(2);
    expect(echeances(a, [], J).filter((e) => e.origine === 'ajout').length).toBe(1); // dossier supprimé : ses délais disparaissent
  });
  it('la vraie date de réception remplace la date de notification', async () => {
    await creerProfil('A', '123456'); const a = await ajouterDelais([ajout(AVIS_REDRESSEMENT, 20, '2026-12-04', 'x')]);
    expect(echeances(a, [dossier()], J).filter((e) => e.origine !== 'fiscal').map((e) => e.date)).toEqual([finDelaiJours('2026-12-04', 20)]);
  });
});
