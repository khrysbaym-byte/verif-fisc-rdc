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

describe('Écarts : TVA déductible et compte 445', () => {
  const o = (compte: string, si: number, sf = 0, mv: [number, number] = [0, 0]): CompteBalance => ({ ...c(compte, sf, mv), siD: Math.max(si, 0), siC: Math.max(-si, 0) });
  const g = (l: number[]) => tva('2025', (i) => ({ deposee: true, b9: 100, g17: l[i] })), dec: [string, string, V] = ['TVA', '2024-12', { deposee: true, b9: 100, g17: 100 }];
  // Achats de 150 en janvier : crédit de 50 reporté en février, puis 60 par mois.
  const report = g([150, 110, 70, ...Array(9).fill(60)]);
  it('le crédit reporté n’est pas compté deux fois', () => {
    // Net : 150 + 60 + 60 + 9 × 60 ; crédits reportés : 50 puis 10.
    const d = dos([dec, ...report], [c('4452', 0, [810, 810])]); expect(sans(d)).toContain('tva-445');
    const x = e(dos([dec, ...report], [c('4452', 0, [700, 700])]), 'tva-445')!; expect(x.montant).toBe(110); expect(x.chef!.nature).toBe('impot'); expect(x.calcul.map((y) => y.v)).toEqual([870, 60, 700]);
  });
  it('sens inverse : à expliquer, sans redressement proposé', () => { const x = e(dos([dec, ...report], [c('445', 0, [900, 900])]), 'tva-445')!; expect(x.montant).toBe(90); expect(x.chef).toBeUndefined(); });
  it('crédit de janvier : décembre, sinon compte 4449 à l’ouverture, sinon impossible', () => {
    const l = g([90, ...Array(11).fill(60)]), b = (si: CompteBalance[]) => [c('4452', 0, [720, 720]), ...si];
    expect(sans(dos([['TVA', '2024-12', { deposee: true, b9: 100, g17: 130 }], ...l], b([])))).toContain('tva-445');
    expect(sans(dos(l, b([o('4449', 30)])))).toContain('tva-445');
    expect(e(dos(l, b([o('101', -30)])), 'tva-445')!.montant).toBe(30);
    expect(imp(dos(l, b([])), 'tva-445')).toContain('n’est pas connu'); expect(imp(dos(l, b([o('4453', 30)])), 'tva-445')).toContain('n’est pas connu');
    expect(de(dos(l, b([]))).impossibles.find((x) => x.id === 'tva-445')!.vers.periode).toBe('2024-12');
  });
  it('données manquantes ou incohérentes : impossible', () => {
    const b = [c('445', 0, [700, 0])];
    expect(imp(dos([dec, ...report], [c('701', -1)]), 'tva-445')).toContain('aucun montant débité');
    expect(imp(dos([dec, ...report.slice(0, 11)], b), 'tva-445')).toContain('il manque décembre');
    expect(imp(dos([dec, ...g([150, 20, ...Array(10).fill(60)])], b), 'tva-445')).toContain('inférieure au crédit reporté');
    expect(imp(dos([dec, ...tva('2025', (i) => (i === 1 ? { deposee: false } : { deposee: true, b9: 100, g17: 150 }))], b), 'tva-445')).toContain('février n’est pas déclaré');
  });
});

describe('Écarts : résultat, stocks et amortissements', () => {
  const s = (compte: string, si: number, sf: number): CompteBalance => ({ ...c(compte, sf), siD: Math.max(si, 0), siC: Math.max(-si, 0) });
  const rc = (v: number, an = '2025'): [string, string, V] => [an >= '2026' ? 'IS' : 'IBP', an, { deposee: true, caDeclare: 1000, resultatComptable: v }];
  const gest = [c('701', -1000), c('601', 600), c('821', -50), c('81', 20), c('891', 90)];
  it('résultat avant impôt, sans le compte 89', () => {
    expect(sans(dos([rc(430)], gest))).toContain('resultat');
    const x = e(dos([rc(300)], gest), 'resultat')!; expect(x.montant).toBe(130); expect(x.impot).toBe('IBP'); expect(x.chef!.nature).toBe('base'); expect(x.calcul.map((y) => y.v)).toEqual([1000, 600, 30, 430, 300]);
    const y = e(dos([rc(500)], gest), 'resultat')!; expect(y.montant).toBe(70); expect(y.chef).toBeUndefined();
    expect(e(dos([rc(-500)], [c('701', -100), c('601', 700)]), 'resultat')!.montant).toBe(100);
    const z = e(dos([rc(300, '2026')], gest, { periodeDebut: '2026-01-01', periodeFin: '2026-12-31' }), 'resultat')!; expect([z.titre, z.impot]).toEqual(['Résultat : balance et IS', 'IS']);
  });
  it('résultat : impossible si la balance est soldée ou le résultat non saisi', () => {
    expect(imp(dos([rc(430)], [c('131', -340)]), 'resultat')).toContain('déjà soldés'); expect(imp(dos([ibp(1000)], gest), 'resultat')).toContain('n’est pas saisi');
  });
  it('stocks achetés et produits : bilan et résultat', () => {
    const g6 = [c('701', -1000), c('601', 600)];
    expect(sans(dos([], [...g6, s('311', 100, 160), s('361', 50, 20), c('6031', -60), c('736', 30), s('391', -5, -40)]))).toContain('stocks');
    const x = e(dos([], [...g6, s('311', 100, 160), c('6031', -10)]), 'stocks')!; expect(x.montant).toBe(50); expect(x.chef!.nature).toBe('base'); expect(x.part).toBeUndefined();
    const y = e(dos([], [...g6, s('311', 100, 110), c('6031', -60)]), 'stocks')!; expect(y.montant).toBe(50); expect(y.chef).toBeUndefined();
    expect(e(dos([], [...g6, s('311', 100, 160)]), 'stocks')!.montant).toBe(60);
  });
  it('stocks : rien à comparer sans stock, impossible sans ouverture, sans 603 ou balance soldée', () => {
    const a = de(dos([], [c('701', -1000), c('601', 600)])); expect(JSON.stringify(a)).not.toMatch(/stocks|amortissements/);
    expect(imp(dos([], [c('601', 600), c('311', 160), c('6031', -60)]), 'stocks')).toContain('soldes d’ouverture');
    expect(sans(dos([], [c('601', 600), c('311', 160), c('6031', -160)]))).toContain('stocks');
    expect(imp(dos([], [c('60', 600), s('31', 100, 160)]), 'stocks')).toContain('ne détaille pas le compte 603');
    expect(imp(dos([], [s('31', 100, 160), c('131', -5)]), 'stocks')).toContain('déjà soldés');
  });
  it('amortissements : dotations et crédits du compte 28', () => {
    const g7 = c('701', -1000);
    // Vente d'un bien : 40 débités au compte 28, sans écart.
    expect(sans(dos([], [g7, c('6813', 80), c('852', 10), c('2844', -200, [40, 90])]))).toContain('amortissements');
    const x = e(dos([], [g7, c('6813', 80), c('2844', -200, [0, 50])]), 'amortissements')!; expect(x.montant).toBe(30); expect(x.chef!.nature).toBe('base');
    const y = e(dos([], [g7, c('6813', 80), c('2844', -200, [0, 100])]), 'amortissements')!; expect(y.montant).toBe(20); expect(y.chef).toBeUndefined();
    expect(sans(dos([], [g7, c('6811', 25), c('6813', 80), c('687', 5), c('2844', -80, [0, 80])]))).toContain('amortissements');
    expect(e(dos([], [g7, c('6813', 80), c('521', 5, [5, 0])]), 'amortissements')!.montant).toBe(80);
  });
  it('amortissements : impossible sans mouvements, sans détail ou balance soldée', () => {
    expect(imp(dos([], [c('701', -9), c('6813', 80), c('2844', -200)]), 'amortissements')).toContain('mouvements');
    expect(imp(dos([], [c('701', -9), c('681', 80), c('2', 50, [5, 5])]), 'amortissements')).toContain('compte 28');
    expect(imp(dos([], [c('131', -9), c('2844', -80, [0, 80])]), 'amortissements')).toContain('déjà soldés');
  });
  it('un dossier déjà suivi garde ses notes', () => {
    const l = [ibp(400)], b = [c('701', -500), c('601', 100)], d = dos(l, b), x = e(d, 'ca-balance')!; expect(x.cle).toBe('ca-balance|2025');
    const k = { ...d, ecarts: { suivi: { [x.cle]: { etat: 'explique' as const, sig: signature(x), note: 'vu', date: '2026-12-28' } } } }; expect(etatDe(e(k, 'ca-balance')!, k).etat).toBe('explique');
  });
  it('sources citées dans les objectifs, jamais le mot fraude', () => {
    expect(JSON.stringify(BLOCS)).toContain('"03.04"');
    expect(JSON.stringify(de(dos([rc(300)], [...gest, s('311', 100, 160), c('6813', 80), c('28', -9, [0, 9])])))).not.toMatch(/fraud/i);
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
