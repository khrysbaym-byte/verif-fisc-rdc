import { describe, expect, it } from 'vitest';
import type { CompteBalance } from './balance';
import { analyser } from './copilote';
import { aExpliquer, detecter, etatDe, exerciceBalance, signature } from './ecarts';
import { LETTRES } from '../knowledge/biblio/lettres';
import { BLOCS } from '../knowledge/objectifs';
import { nouveauDossier, PARAM_DEFAUT, taux, type Dossier } from '../state/store';

const T = (id: string) => taux(PARAM_DEFAUT, id);
const M = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
const c = (compte: string, sf: number, mv: [number, number] = [0, 0]): CompteBalance => ({ compte, intitule: '', siD: 0, siC: 0, mvD: mv[0], mvC: mv[1], sfD: Math.max(sf, 0), sfC: Math.max(-sf, 0) });
type V = Record<string, unknown>;
const ctl = (l: [string, string, V][]) => Object.fromEntries(l.map(([module, periode, valeurs]) => [`${module}|${periode}`, { module, periode, valeurs }])) as unknown as Dossier['controles'];
const tva = (an: string, v: V | ((i: number) => V), mois = M): [string, string, V][] => mois.map((m, i) => ['TVA', `${an}-${m}`, typeof v === 'function' ? v(i) : v]);
const sal = (an: string, brut: number, mois = M, module = 'IPR'): [string, string, V][] => mois.map((m) => [module, `${an}-${m}`, { salaries: [{ ref: '1', brut, logement: 100, transportExcedent: 50 }] }]);
const dos = (l: [string, string, V][], comptes?: CompteBalance[], x: Partial<Dossier> = {}): Dossier => ({ ...nouveauDossier(), id: 'D', nom: 'SOCIÉTÉ EXEMPLE', periodeDebut: '2025-01-01', periodeFin: '2025-12-31', controles: ctl(l), ...(comptes ? { balance: { nom: 'b', comptes, importeLe: '' } } : {}), ...x });
const de = (d: Dossier) => detecter(d, T);
const e = (d: Dossier, id: string) => de(d).ecarts.find((x) => x.id === id);
const imp = (d: Dossier, id: string) => de(d).impossibles.find((x) => x.id === id)?.motif;
const sans = (d: Dossier) => de(d).sans.map((x) => x.id);
const ibp = (ca: number, an = '2025'): [string, string, V] => [an >= '2026' ? 'IS' : 'IBP', an, { deposee: true, caDeclare: ca }];

describe('Écarts : chiffre d’affaires et TVA', () => {
  const mois = { deposee: true, b9: 138_400_000 / 12 };
  it('exemple validé : 45 000 000 FC', () => {
    const x = e(dos([ibp(820_000_000), ...tva('2025', mois)]), 'ca-tva')!;
    expect(x.montant).toBeCloseTo(45_000_000, 0); expect(x.part! * 100).toBeCloseTo(5.49, 1);
    expect(x.impot).toBe('IBP'); expect(x.chef!.nature).toBe('base'); expect(x.sens).toContain('TVA déclare plus');
  });
  it('sans écart, et arrondis au franc tolérés', () => {
    expect(sans(dos([ibp(865_000_000), ...tva('2025', mois)]))).toContain('ca-tva');
    expect(sans(dos([ibp(1200), ...tva('2025', { b9: 16.4 })]))).toContain('ca-tva');
    expect(e(dos([ibp(1000), ...tva('2025', { b9: 16 })]), 'ca-tva')!.montant).toBe(200);
  });
  it('sens inverse : la TVA est à vérifier', () => {
    const x = e(dos([ibp(900_000_000), ...tva('2025', mois)]), 'ca-tva')!; expect(x.impot).toBe('TVA'); expect(x.chef!.nature).toBe('impot'); expect(x.montant).toBeCloseTo(35_000_000, 0);
  });
  it('ventes exonérées et exportations : pas de faux écart', () => {
    const l = [ibp(900_000_000), ...tva('2025', { ...mois, ca0: 1_000_000 })];
    expect(e(dos(l), 'ca-tva')!.montant).toBeCloseTo(23_000_000, 0);
    expect(sans(dos(l, undefined, { ecarts: { exonere: { '2025': 23_000_000 } } }))).toContain('ca-tva');
  });
  it('taux réduits de 2026 : chaque vente à son taux', () => {
    // Par mois : 1 000 000 à 16 %, 200 000 à 5 %, 100 000 à 1 %.
    const l = tva('2026', { b9: 160_000 + 10_000 + 1_000, ca5: 200_000, ca1: 100_000 });
    expect(sans(dos([ibp(15_600_000, '2026'), ...l]))).toContain('ca-tva');
    expect(e(dos([ibp(15_000_000, '2026'), ...l]), 'ca-tva')!.titre).toBe('Chiffre d’affaires : IS et TVA');
    expect(imp(dos([ibp(1, '2026'), ...tva('2026', { b9: 1, ca5: 200_000 })]), 'ca-tva')).toContain('inférieure');
  });
  it('mois manquants : impossible, et les nomme', () => {
    const d = dos([ibp(1), ...tva('2025', mois, M.filter((m) => m !== '03' && m !== '04'))]);
    expect(imp(d, 'ca-tva')).toBe('déclarations de TVA : il manque mars et avril'); expect(de(d).impossibles[0].vers).toEqual({ onglet: 'controle', module: 'TVA', periode: '2025-03' });
    expect(imp(dos([ibp(1)]), 'ca-tva')).toContain('aucun des 12 mois'); expect(de(d).ecarts).toEqual([]);
  });
  it('mois non déclaré : compte pour zéro, ventes comprises', () => {
    const d = dos([ibp(1200), ...tva('2025', (i) => (i ? { deposee: true, b9: 16 } : { deposee: false, b9: 16, ca0: 999 }))]);
    expect(e(d, 'ca-tva')!.montant).toBe(100);
  });
  it('déclaration annuelle non souscrite ou sans chiffre d’affaires', () => {
    expect(imp(dos([['IBP', '2025', { deposee: false, caDeclare: 5 }], ...tva('2025', mois)]), 'ca-tva')).toContain('n’est pas souscrite');
    expect(imp(dos([['IBP', '2025', { deposee: true }], ...tva('2025', mois)]), 'ca-tva')).toContain('n’est pas saisi');
  });
  it('une déclaration annuelle à zéro reste comparée', () => { expect(e(dos([ibp(0), ...tva('2025', mois)]), 'ca-tva')!.part).toBeUndefined(); });
});

describe('Écarts : balance', () => {
  it('chiffre d’affaires, comptes 70', () => {
    expect(sans(dos([ibp(500)], [c('701', -300), c('706', -200)]))).toContain('ca-balance');
    expect(e(dos([ibp(400)], [c('70', -500), c('701', -500)]), 'ca-balance')!.montant).toBe(100);
    expect(imp(dos([ibp(400)], [c('521', 10)]), 'ca-balance')).toContain('compte 70 est absent');
  });
  it('salaires : 661 à 663, sans les charges sociales', () => {
    const b = [c('6611', 10_000), c('662', 2_000), c('663', 1_800), c('664', 9_999)], d = dos(sal('2025', 1000), b);
    expect(sans(d)).toContain('salaires'); // 12 × (1000 + 100 + 50)
    const x = e(dos(sal('2025', 900), b), 'salaires')!; expect(x.montant).toBe(1200); expect(x.impot).toBe('IPR'); expect(x.bases).toEqual(['Loi 004/2003 art. 26']);
    expect(imp(dos(sal('2025', 1000), [c('66', 13_800)]), 'salaires')).toContain('ne détaille pas');
    expect(imp(dos(sal('2025', 1000, M.slice(0, 11)), b), 'salaires')).toContain('il manque décembre');
    expect(e(dos(sal('2026', 900, M, 'IRPP-SAL'), b, { periodeDebut: '2026-01-01', periodeFin: '2026-12-31' }), 'salaires')!.impot).toBe('IRPP');
  });
  it('TVA : crédits de l’année, même si le compte 443 est soldé', () => {
    const b = [c('4431', 0, [1920, 1920])];
    expect(sans(dos(tva('2025', { b9: 160 }), b))).toContain('tva-443'); expect(e(dos(tva('2025', { b9: 100 }), b), 'tva-443')!.montant).toBe(720);
    expect(imp(dos(tva('2025', { b9: 160 }), [c('4431', -5)]), 'tva-443')).toContain('aucun montant crédité');
  });
  it('caisse créditrice et balance déséquilibrée, même sans exercice', () => {
    const d = dos([], [c('571', -1250), c('701', -100)], { periodeDebut: '', periodeFin: '' }), l = de(d).ecarts;
    expect(l.map((x) => [x.id, x.montant])).toEqual([['balance', 1350], ['caisse', 1250]]); expect(l.every((x) => x.anomalie)).toBe(true);
    expect(l[0].chef).toBeUndefined(); expect(de(d).impossibles).toEqual([]);
    expect(sans(dos([], [c('571', 100), c('101', -100)]))).toEqual(['caisse', 'balance']);
  });
  it('exercice : saisi, sinon déduit d’une seule année', () => {
    const d = dos([], [c('571', 1)]); expect(exerciceBalance(d)).toBe('2025');
    expect(exerciceBalance({ ...d, periodeFin: '2026-06-30' })).toBe('');
    expect(exerciceBalance({ ...d, balance: { ...d.balance!, exercice: '2024' } })).toBe('2024'); expect(exerciceBalance({ ...d, balance: { ...d.balance!, exercice: '' } })).toBe('');
  });
});

describe('Écarts : suivi', () => {
  const l = [ibp(1000), ...tva('2025', { b9: 16 })], d = dos(l), x = e(d, 'ca-tva')!;
  const note = { etat: 'explique' as const, sig: signature(x), note: 'vu', date: '2026-12-28' };
  it('expliqué, puis rouvert si les chiffres changent', () => {
    const k = { ...d, ecarts: { suivi: { [x.cle]: note } } }; expect(aExpliquer(de(k).ecarts, k)).toEqual([]);
    const n = { ...k, controles: ctl([ibp(1100), ...tva('2025', { b9: 16 })]) }; expect(etatDe(e(n, 'ca-tva')!, n)).toEqual({ etat: 'ouvert', ancienne: note });
  });
  it('redressement créé, puis supprimé', () => {
    const s = { ...note, etat: 'redresse' as const, chef: 'c1' }, k = { ...d, ecarts: { suivi: { [x.cle]: s } } };
    expect(etatDe(x, { ...k, chefs: [{ id: 'c1' }] as never }).etat).toBe('redresse'); expect(etatDe(x, k).etat).toBe('ouvert');
  });
  it('ancien dossier et dossier neuf : rien à signaler', () => {
    const n = de(nouveauDossier()); expect(n).toEqual({ ecarts: [], sans: [], impossibles: [] });
    const { ecarts: _, ...vieux } = d; expect(de(vieux as Dossier).ecarts.length).toBe(1);
  });
  it('copilote : conseil à l’étape Contrôler, sans bloquer la suite', () => {
    const a = analyser(d, [], [], '2026-12-28', 0, [], [x]), q = a.conseils.find((y) => y.regle === 'ecarts')!;
    expect(q.titre).toBe('Expliquer 1 écart'); expect(q.etape).toBe(1); expect(q.bloque).toBeUndefined(); expect(q.action.vers).toEqual({ onglet: 'ecarts' });
    expect(analyser(d, [], [], '2026-12-28', 0).conseils.some((y) => y.regle === 'ecarts')).toBe(false);
  });
  it('sources citées et lettre existantes ; jamais le mot fraude dans un écart', () => {
    const tous = JSON.stringify(BLOCS); for (const o of ['02.01', '02.17', '04.01', '08.10']) expect(tous).toContain(`"${o}"`);
    const t = LETTRES.find((y) => y.id === 'eclaircissements')!; expect(JSON.stringify(t)).toContain('{faits}');
    expect(JSON.stringify(x)).not.toMatch(/fraud/i);
  });
});
