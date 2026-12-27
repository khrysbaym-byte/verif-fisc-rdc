import { describe, expect, it } from 'vitest';
import { CATALOGUE, CATS, SERVICES } from './catalogue';
import { PROCEDURES } from './procedures';
import { CHAMPS, LETTRES, champsDe, composer } from './lettres';
import { DECLARATIONS, exempleDe, lecteur, type Declaration } from './declarations';
import { ACTES_HUISSIER, parDate, FICHES_BIB, compte, docDeBase, filtrerFiches } from './index';
import { DOCS } from '../sources';
import { chargerPlein, chercher, entreesDeBase, indexer, lireReference } from '../recherche';
import { irppAnnuel } from '../../engine/irpp';
import { calculIPR } from '../../engine/ipr';

const uniques = (l: string[]) => expect(l.filter((x, i) => l.indexOf(x) !== i)).toEqual([]);
const decl = (id: string) => DECLARATIONS.find((d) => d.id === id)!;
const calc = (d: Declaration, v = exempleDe(d)) => lecteur(d, v);

describe('Bibliothèque : catalogue', () => {
  it('identifiants, liens et rattachements', () => {
    uniques(CATALOGUE.map((d) => d.id));
    uniques(CATALOGUE.map((d) => d.url ?? '').filter(Boolean));
    for (const d of CATALOGUE) {
      expect(d.services.length, d.id).toBeGreaterThan(0); expect(d.impots.length, d.id).toBeGreaterThan(0);
      for (const s of d.services) expect(SERVICES[s], d.id).toBeTruthy();
      if (d.url) expect(d.url, d.id).toMatch(/^https:\/\/(([a-z-]+\.)*(dgi\.gouv\.cd|dgirdc\.cd)|immatriculation\.gouv\.cd|www\.ohada\.com)\//);
      if (d.fiche) expect(DOCS[d.fiche], d.id).toBeTruthy();
      expect(!!(d.url || d.plein || d.prive || d.fiche), d.id + ' : aucun accès').toBe(true);
      expect(d.titre, d.id).not.toMatch(/—|–/);
    }
  });
  it('les documents internes et les cours n’ont jamais d’adresse publique', () => { for (const d of CATALOGUE) if (d.prive || d.cat === 'cours') { expect(d.prive, d.id).toBe(true); expect(d.url, d.id).toBeUndefined(); } });
  it('les 12 rubriques sont remplies et par ordre alphabétique', () => { expect(CATS.length).toBe(12); expect(CATS.map((c) => c.l)).toEqual([...CATS.map((c) => c.l)].sort((a, b) => a.localeCompare(b, 'fr'))); for (const c of CATS) expect(compte(c.v), c.v).toBeGreaterThan(0); });
});

describe('Bibliothèque : bases légales', () => {
  it('chaque article cité ouvre un texte', async () => {
    const plein = await chargerPlein('CI2023');
    const idx = indexer([...entreesDeBase(), ...plein.entrees]);
    const bases = new Set([...PROCEDURES.flatMap((p) => p.etapes.flatMap((e) => e.bases)), ...LETTRES.flatMap((l) => l.bases), ...DECLARATIONS.flatMap((d) => d.bases)]);
    const morts: string[] = [];
    for (const b of bases) {
      const doc = docDeBase(b);
      if (doc) { if (!CATALOGUE.some((d) => d.id === doc)) morts.push(b); continue; }
      const r = lireReference(b);
      const x = chercher(b, idx, 5);
      if (!r.art || !r.loi || !x.some((y) => y.exact && r.loi!.test(y.e.loi ?? ''))) morts.push(b);
    }
    expect(morts).toEqual([]);
  });
});

describe('Bibliothèque : procédures et lettres', () => {
  it('les lettres citées existent et toutes les lettres servent', () => {
    uniques(PROCEDURES.map((p) => p.id)); uniques(LETTRES.map((l) => l.id));
    const cites = new Set(PROCEDURES.flatMap((p) => p.etapes.flatMap((e) => e.lettres ?? [])));
    expect([...cites].filter((c) => !LETTRES.some((l) => l.id === c))).toEqual([]);
    expect(LETTRES.filter((l) => !cites.has(l.id)).map((l) => l.id)).toEqual([]);
  });
  it('chaque étape a un acteur, une action et une base', () => { for (const p of PROCEDURES) for (const e of p.etapes) { expect(e.qui && e.quoi.length && e.bases.length, p.id + ' ' + e.t).toBeTruthy(); } });
  it('tous les champs des modèles sont connus, et une lettre se compose vide ou remplie', () => {
    for (const l of LETTRES) {
      for (const c of champsDe(l)) expect(CHAMPS[c], `${l.id} : {${c}}`).toBeTruthy();
      const vide = composer(l, {}), pleine = composer(l, Object.fromEntries(champsDe(l).map((c) => [c, 'X'])));
      expect(vide.corps).toContain('…'); expect(JSON.stringify([vide, pleine])).not.toMatch(/[{]\w+[}]/); expect(pleine.corps).not.toContain('…');
    }
  });
});

describe('Bibliothèque : déclarations', () => {
  it('TVA : totaux de l’exemple vérifiés à la main', () => {
    const g = calc(decl('tva'));
    expect(g('b1')).toBe(8_000_000); expect(g('b2')).toBe(3_200_000); expect(g('b7')).toBe(800_000);
    expect(g('a16')).toBe(87_000_000); expect(g('b16')).toBe(12_000_000); expect(g('d17')).toBe(480_000);
    expect(g('g22')).toBe(7_680_000); expect(g('g26')).toBe(8_180_000);
    expect(g('i32')).toBe(4_300_000); expect(g('i33')).toBe(0); expect(g('i38')).toBe(4_300_000);
  });
  it('TVA : crédit, remboursement et marchés publics', () => {
    const g = calc(decl('tva'), { a1: '1000000', a5: '1000000', f19: '500000', g23: '50', g25: '100000', i34: '50000' });
    // collectée 320 000, dont 160 000 de marchés publics ; déductible 250 000 + 100 000
    expect(g('i32')).toBe(0); expect(g('i33')).toBe(190_000); expect(g('i35')).toBe(140_000); expect(g('i36')).toBe(160_000); expect(g('i38')).toBe(160_000);
  });
  it('IS, IRPP, petite entreprise, acomptes, IBP', () => {
    const is = calc(decl('is')); expect(is('m7')).toBe(90_000_000); expect(is('m8')).toBe(27_000_000); expect(is('m9')).toBe(8_000_000); expect(is('m12')).toBe(11_000_000);
    const perte = calc(decl('is'), { m1: '800000000', m2: '-5000000' }); expect(perte('m10')).toBe(8_000_000);
    const ir = calc(decl('irppreel')); expect(ir('m5')).toBe(48_000_000); expect(ir('m10')).toBe(Math.max(irppAnnuel(48_000_000, 3).impot, 3_500_000));
    const pe = calc(decl('irpppe')); expect([pe('m5'), pe('m6'), pe('m7')]).toEqual([1_200_000, 720_000, 480_000]);
    const ac = calc(decl('acompte')); expect([ac('m4'), ac('m5'), ac('m6')]).toEqual([9_000_000, 9_000_000, 6_000_000]);
    const ib = calc(decl('ibp')); expect(ib('m3')).toBe(22_500_000); expect(ib('m5')).toBe(4_500_000);
  });
  it('salaires et retenues', () => {
    const s = calc(decl('irppsal')); expect(s('t.1.net')).toBe(1_140_000); expect(s('t.1.irpp')).toBeCloseTo(irppAnnuel(1_140_000 * 12, 2).impot / 12, 1); expect(s('t.tot.irpp')).toBeCloseTo(s('t.1.irpp') + s('t.2.irpp') + s('t.3.irpp'), 2);
    const d = calc(decl('dmu')); expect(d('ier4')).toBe(2_000_000); expect(d('ipr7')).toBe(90_000); expect(d('ipr10')).toBeCloseTo(calculIPR(1_425_000).impot * 10 + calculIPR(7_600_000).impot + 90_000, 1); expect(d('m13')).toBe(47_200); expect(d('m14')).toBe(708_000); expect(d('m15')).toBe(2_360_000);
    expect(calc(decl('rcm'))('t.tot.imp')).toBe(4_600_000); expect(calc(decl('pnr'))('t.tot.imp')).toBe(3_500_000); expect(calc(decl('expat'))('t.tot.imp')).toBe(3_750_000);
    expect(calc(decl('iprtrim'))('d3')).toBe(52_500); expect(calc(decl('tva2'))('t.1.tva')).toBe(1_600_000);
  });
  it('un modèle vierge ne contient aucun chiffre, un exemple est complet', () => {
    uniques(DECLARATIONS.map((d) => d.id));
    for (const d of DECLARATIONS) {
      const g = calc(d, {}), e = exempleDe(d);
      const cles = new Set<string>();
      for (const s of d.sections) { if ('champs' in s) for (const c of s.champs) cles.add(c.k); if ('lignes' in s) for (const l of s.lignes) for (const [c, x] of Object.entries(l.c)) { if (x === true) cles.add(c + l.n); if (typeof x === 'function') expect(g(c + l.n), d.id + c + l.n).toBeCloseTo(0); } if ('table' in s) for (const c of s.colonnes) if (!c.calc) for (let i = 1; i <= s.nb; i++) cles.add(`${s.table}.${i}.${c.k}`); }
      expect(Object.keys(e).filter((k) => !cles.has(k)), d.id).toEqual([]);
    }
  });
});

describe('Bibliothèque : recherche par titre', () => {
  it.each([['commandement', 'commandement'], ['déclaration tva', 'tva'], ['guide sur pièces', 'p-guide-csp'], ['note 101', 'p-ns101'], ['mbambu', 'c-recouv'], ['facture normalisée', 'l-2310'], ['médiation', 'mediation'], ['code minier', 'l-cm']])('%s', (q, id) => { expect(filtrerFiches(q, FICHES_BIB, 12).map((f) => f.id)).toContain(id); });
});

describe('Bibliothèque : ordre et actes de l’huissier', () => {
  it('du plus ancien au plus récent, sans date à la fin', () => {
    const l = [{ titre: 'sans' }, { titre: 'b', an: 2026, ref: 'n° 01/114/2026' }, { titre: 'a', an: 2026, ref: 'n° 01/088/2026' }, { titre: 'Arrêté du 15/04/2022', an: 2022 }, { titre: 'c', an: 2025, mois: '2025-04' }, { titre: 'd', an: 2025, mois: '2025-01' }];
    expect(l.sort(parDate).map((x) => x.titre)).toEqual(['Arrêté du 15/04/2022', 'd', 'c', 'a', 'b', 'sans']);
  });
  it('les 16 actes, dans la rubrique et dans les procédures', () => {
    expect(ACTES_HUISSIER.length).toBe(16);
    for (const id of ['sursis24', 'pvtiers', 'commandementimmo', 'cahiercharges', 'sommation']) expect(ACTES_HUISSIER.some((l) => l.id === id), id).toBe(true);
  });
  it('mentions exigées à peine de nullité', () => {
    const c = (id: string) => LETTRES.find((l) => l.id === id)!.corps;
    expect(c('commandementimmo')).toMatch(/VINGT JOURS/); expect(c('commandementimmo')).toMatch(/pouvoir spécial/);
    expect(c('cahiercharges')).toMatch(/quart de la valeur vénale/); expect(c('sommation')).toMatch(/CINQUIÈME JOUR/);
    for (const id of ['pvsaisie', 'pvconservatoire', 'pvtiers']) { expect(c(id), id).toMatch(/INDISPONIBLES/); expect(c(id), id).toMatch(/\{juridiction\}/); }
  });
  it('services en ligne : un rôle et une adresse', () => { for (const d of CATALOGUE.filter((x) => x.cat === 'services')) { expect(d.role && d.url, d.id).toBeTruthy(); } });
});
