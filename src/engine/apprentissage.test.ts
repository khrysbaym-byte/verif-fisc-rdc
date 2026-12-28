import { describe, expect, it } from 'vitest';
import { banqueFixe } from '../knowledge/quiz/banque';
import { FICHES } from '../knowledge/guide';
import { FICHE_MATIERE, FOND, LIENS, LIENS_COMMUNS, baseDe, matieresDuModule } from '../knowledge/quiz/liens';
import { MATIERES, type Matiere } from '../knowledge/quiz/types';
import { TAUX } from '../knowledge/rates';
import { TEXTES } from '../knowledge/textes';
import { cleArt, decouper, lireReference, PLEINS } from '../knowledge/recherche';
import { enregistrerReponse, enregistrerReponseDossier, enregistrerSession, PROGRESSION_VIDE, statTravail } from '../features/progression';
import { questionsDuControle, sujetsARevoir, valable } from './apprentissage';
import type { Manquement } from './controle';
import { modulesPour } from './modules';
import CI from '../knowledge/plein/ci2023.json';
import SOM from '../knowledge/plein/ci2023sommaire.json';
import CM from '../knowledge/plein/cm2018.json';
import RM from '../knowledge/plein/rm2018.json';

const banque = new Map(banqueFixe().map((q) => [q.id, q]));
const manq = (id: string, gravite: Manquement['gravite'] = 'majeur') => ({ id, gravite, libelle: 'L ' + id, faits: '', droit: '', textes: [], consequence: '' }) as Manquement;
const vide = { vues: [], ratees: [] };
const tirer = (module: string, periode: string, ids: string[], memoire: { vues: string[]; ratees: string[] } = vide, plus = {}) =>
  questionsDuControle({ module, periode, ancien: periode < '2026', resultat: { manquements: ids.map((i) => manq(i)) }, memoire, ...plus });

describe('liens entre les contrôles et la banque', () => {
  it('ne cite que des questions et des fiches qui existent', () => {
    for (const [, ids] of [...LIENS, ...LIENS_COMMUNS]) for (const i of ids) expect(banque.has(i), i).toBe(true);
    for (const [k, ids] of Object.entries(FOND)) for (const i of ids) expect(banque.has(i), k + ' ' + i).toBe(true);
    for (const f of Object.values(FICHE_MATIERE)) expect(FICHES.some((x) => x.id === f), f).toBe(true);
  });
  it('donne trois questions valables pour chaque contrôle et chaque manquement', () => {
    const ids = ['non-depot', 'depot-tardif', 'insuffisance', 'paiement', 'piece:x', 'inconnu', 'tva.ded', 'tva.ca', 'tva.taux.r8', 'ca', 'base', 'is.v7.reint', 'is.es', 'acompte1', 'reel.acomptes', 'q1', 'regime', 'pv84.insuff', 'min.sp', 'min.dov', 'min.redev.insuff', 'min.reint', 'min.im'];
    for (const [an, mois] of [['2024', '2024-05'], ['2025', '2025-11'], ['2026', '2026-03']]) for (const m of modulesPour(an, '2026-01-01').modules) for (const l of [[], ...ids.map((i) => [i])]) {
      const p = m.periodicite === 'mensuel' ? mois : an, c = tirer(m.id, p, l);
      expect(c.questions.length, `${m.id} ${p} ${l}`).toBe(3);
      for (const q of c.questions) expect(q.regime === 'permanent' || (q.regime === 'avant2026') === (an < '2026'), `${m.id} ${q.id}`).toBe(true);
      expect(new Set(c.questions.map((q) => q.id)).size).toBe(3);
    }
  });
  it('part du point relevé, le propre avant le commun', () => {
    const c = tirer('TVA', '2026-03', ['insuffisance', 'tva.ded']);
    expect(c.questions.map((q) => q.id)).toEqual(['r8:fa.deduction', 'r8:fa.import', 'r8:fa.numero']);
    expect([c.surLePoint, c.point]).toEqual([3, 'L tva.ded']);
    expect(tirer('IPR', '2025-03', ['inconnu']).surLePoint).toBe(0);
  });
  it('ne pose pas un taux hors de sa période ou modifié', () => {
    const r8 = banque.get('taux:tva.r8')!, n = banque.get('taux:tva.taux')!;
    expect(TAUX.find((t) => t.id === 'tva.r8')!.du).toBe('2026-08-07');
    expect([valable(r8, '2026-03', false), valable(r8, '2026-08', false), valable(r8, '2025-08', true)]).toEqual([false, true, false]);
    expect([valable(n, '2026-03', false), valable(n, '2026-03', false, { 'tva.taux': 0.18 })]).toEqual([true, false]);
  });
  it('repose les manquées d’abord et varie les autres', () => {
    expect(tirer('TVA', '2026-03', ['tva.ded'], { vues: ['r8:fa.numero', 'r8:fa.deduction'], ratees: ['r8:fa.numero'] }).questions.map((q) => q.id)).toEqual(['r8:fa.numero', 'r8:fa.import', 'r8:fa.mentionindue']);
  });
  it('n’ouvre que des articles présents dans la Recherche', () => {
    const pages = { CI2023: CI, CM2018: CM, RM2018: RM } as unknown as Record<string, string[]>;
    const pleins = PLEINS.flatMap(({ id }) => decouper(id, pages[id], id === 'CI2023' ? (SOM as unknown as [number, string][]).map(([page, titre]) => ({ page, titre })) : []));
    const absents: string[] = [];
    for (const q of banque.values()) {
      const b = baseDe(q); if (!b) continue;
      const [, loi, art] = /^(.*) art\. (.*)$/.exec(b)!, n = /\d+\/\d+/.exec(loi)?.[0] ?? loi;
      if (!TEXTES.some((t) => cleArt(t.art) === cleArt(art) && (t.loi.includes(n) || (loi.startsWith('Code minier') && t.doc === 'CM2018') || (loi.startsWith('Règlement') && t.doc === 'RM2018'))) && !pleins.some((e) => cleArt(e.art ?? '') === cleArt(art) && ((e.loi ?? '').includes(n) || e.source.includes(n)))) absents.push(`${q.id} ${b}`);
    }
    expect(absents).toEqual([]);
  });
});

it('retrouve un article du décret sur la facture normalisée', () => {
  const r = lireReference('Décret 23/10 art. 25');
  expect(r.art).toBe('25'); expect(r.loi!.test('Décret n° 23/10 du 03 mars 2023')).toBe(true); expect(r.loi!.test('Décret n° 23/105')).toBe(false);
  expect(lireReference('Loi 23/053 art. 25').loi!.test('Décret n° 23/10 du 03 mars 2023')).toBe(false);
});

describe('réponses données dans un dossier', () => {
  const q = banque.get('r8:fa.deduction')!;
  const depart = enregistrerSession(enregistrerReponse(PROGRESSION_VIDE(), banque.get('r8:fa.def')!, true), { date: '2026-12-28T08:00:00Z', mode: 'classique', titre: 'x', total: 1, bonnes: 1, points: 10 });
  it('ne changent ni les points, ni les performances, ni ce qui part au classement', () => {
    const p = enregistrerReponseDossier(enregistrerReponseDossier(depart, q, true), q, false);
    for (const k of ['points', 'historique', 'stats', 'jours', 'defis'] as const) expect(p[k]).toEqual(depart[k]);
    expect(p.travail).toEqual({ facture: { ok: 1, total: 2 } });
    expect(p.ratees).toEqual([q.id]);
    expect(statTravail(p, 'facture')).toEqual({ ok: 2, total: 3 });
  });
});

describe('points à revoir', () => {
  const s = (o: Partial<Record<Matiere, [number, number]>>, d: string[][] = []) => sujetsARevoir((m) => ({ ok: o[m]?.[0] ?? 0, total: o[m]?.[1] ?? 0 }), Object.keys(MATIERES) as Matiere[], d).map((x) => x.matiere);
  it('ne dit rien sans réponse ni dossier, ni quand tout va bien', () => { expect(s({})).toEqual([]); expect(s({ is: [9, 10], irpp: [1, 2] })).toEqual([]); });
  it('met les faiblesses utiles aux dossiers d’abord, puis les impôts jamais travaillés', () => {
    expect(s({ minier: [0, 5], facture: [2, 6], procedure: [5, 10] }, [['TVA', 'IPR'], ['TVA']])).toEqual(['facture', 'procedure', 'minier']);
    expect(s({ facture: [2, 6], tva: [4, 4] }, [['TVA', 'IPR'], ['IRPP-SAL']])).toEqual(['facture', 'irpp', 'ipr']);
  });
  it('relie chaque contrôle à une matière', () => { for (const an of ['2025', '2026']) for (const m of modulesPour(an, '2026-01-01').modules) expect(matieresDuModule(m.id).length, m.id).toBeGreaterThan(0); });
});
