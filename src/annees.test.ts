// Une vérification par année et par contrôle. Résultats calculés à la main depuis les lois de finances publiées :
// L.F. 2020 (J.O. du 03/01/2020), 2021 (J.O. du 08/01/2021), 2022 (n° 21/029), 2023 (n° 22/071), 2024 (n° 23/056), 2025 (n° 24/011), 2026 (n° 25/060 et 26/032).
import { describe, expect, it } from 'vitest';
import { MODULES_CONTROLE, modulesPour } from './engine/modules';
import { TAUX } from './knowledge/rates';
import { TEXTES } from './knowledge/textes';
import { piecesPour, type Champ, type Contexte, type Valeurs } from './engine/controle';
import { CALCS } from './features/calcs';
import { PARAM_DEFAUT } from './state/store';

const go = (id: string, periode: string, v: Valeurs) => { const m = MODULES_CONTROLE.find((x) => x.id === id)!; return m.calculer(v, { periode, dateControle: '2026-12-15', piecesFournies: new Set(m.pieces.map((p) => p.id)), taux: (i: string) => TAUX.find((t) => t.id === i)!.valeur } as Contexte); };
const du = (id: string, p: string, v: Valeurs) => go(id, p, { deposee: true, declare: 0, impotDeclare: 0, ...v }).synthese.find((x) => / d(û|ue)( |$)/.test(x.libelle))?.montant;
const ANS = ['2020', '2021', '2022', '2023', '2024', '2025'];

describe('impôts proposés selon l’année', () => {
  const noms = (p: string) => modulesPour(p).modules.map((m) => m.id).sort();
  it.each(ANS)('%s : IBP, IBPPE, IM, IPR, titulaire minier et TVA', (a) => { expect(noms(a + '-01')).toEqual(['IBP', 'IBPPE', 'IM', 'IPR', 'MINIER', 'TVA']); expect(noms(a + '-12')).toEqual(noms(a + '-01')); });
  it('2026 : IS et IRPP remplacent les anciens impôts ; 17 contrôles en tout', () => {
    expect(noms('2026-01').filter((x) => ['IBP', 'IBPPE', 'IM', 'IPR'].includes(x))).toEqual([]); expect(noms('2026-01').length).toBe(13); expect(MODULES_CONTROLE.length).toBe(17);
  });
});

describe.each(ANS)('exercice %s', (a) => {
  it('IPR : barème, 2 % par personne, minimum, 15 % occasionnel, 10 % fin de contrat', () => {
    const s = (l: Record<string, string | number>) => du('IPR', a + '-03', { salaries: [{ ref: 'A', ...l }] });
    expect(s({ brut: 1_000_000, personnes: 5 })).toBeCloseTo(110_754, 1); // base 950 000 : (4 860 + 118 200) × 90 %
    expect(s({ brut: 50_000, personnes: 0 })).toBe(a >= '2024' ? 2_500 : 2_000);
    expect(s({ brut: 1_000_000, nature: 'occasionnel' })).toBe(150_000); expect(s({ brut: 1_000_000, nature: 'fin' })).toBe(100_000);
  });
  it('IBP : 30 %, minimum de 1 %, petite et micro-entreprise', () => {
    const b = { regimeIBP: 'dc', beneficeDeclare: 0, caComptable: 1e9, caDeclare: 1e9 };
    expect(du('IBP', a, { ...b, resultatComptable: 1e8 })).toBe(30_000_000); expect(du('IBP', a, { ...b, resultatComptable: 1e7 })).toBe(10_000_000); expect(du('IBP', a, { ...b, resultatComptable: -5e7 })).toBe(10_000_000);
    const pe = (r: string) => du('IBP', a, { regimeIBP: r, caComptable: r === 'micro' ? 5e6 : 5e7, caDeclare: r === 'micro' ? 5e6 : 5e7, resultatComptable: 1e6, beneficeDeclare: 0 });
    expect([pe('pe-vente'), pe('pe-service'), pe('micro')]).toEqual([500_000, 1_000_000, 30_000]);
  });
  it('IM : 20 %, redevance après 30 % de charges', () => { const l = (x: object) => du('IM', a + '-03', { lignes: [{ ref: 'A', montant: 1_000_000, ...x }] }); expect(l({})).toBe(200_000); expect(l({ redevance: true })).toBe(140_000); });
  it('IBPPE : 14 %, déclaration mensuelle depuis 2021', () => {
    const r = go('IBPPE', a + '-03', { deposee: true, declare: 0, lignes: [{ ref: 'A', montant: 1_000_000 }] });
    if (a === '2020') { expect(r.verdict.libelle).toBe('Période non couverte'); expect(r.chefs).toEqual([]); } else expect(r.chefs.map((c) => [c.montant, c.echeance])).toEqual([[140_000, { 2021: '2021-04-15', 2022: '2022-04-15', 2023: '2023-04-17', 2024: '2024-04-15', 2025: '2025-04-15' }[a]]]);
  });
  it('TVA : 16 % et 0 % ; 5 % et 1 % n’existaient pas ; sans déclaration, déduction perdue depuis 2025', () => {
    const t = (x: Valeurs) => go('TVA', a + '-03', { deposee: true, b9: 0, caTaxable: 1e8, g17: 1e6, deductibleJustifiee: 1e6, ...x }), solde = (x: Valeurs) => t(x).synthese[0].montant;
    expect(solde({})).toBe(15_000_000); expect(solde({ ca0: 5e8 })).toBe(15_000_000); expect(t({ ca5: 1e6 }).manquements.some((m) => m.id === 'tva.taux.tva.r5')).toBe(true); expect(t({ ca1: 1e6 }).manquements.some((m) => m.id === 'tva.taux.tva.r1')).toBe(true);
    expect(solde({ deposee: false })).toBe(a >= '2025' ? 16_000_000 : 15_000_000);
    const r8 = t({ ca8: 1e6 }); expect(r8.synthese[0].montant).toBe(15_080_000); expect(r8.manquements.some((m) => m.id === 'tva.taux.tva.r8.avant')).toBe(a < '2022'); // 8 % : créé pour 2022
    expect(r8.etapes.some((e) => /vise 17 produits, sans les billets/.test(e.libelle))).toBe(a === '2022'); expect(JSON.stringify(r8)).not.toMatch(/pas lu la liste/);
    expect(r8.etapes.find((e) => /taux réduit de 8/.test(e.libelle))!.textes).toEqual([a < '2022' ? 'TVA.35.2010' : a < '2023' ? 'TVA.35.2022' : 'TVA.35.2023']);
  });
});

describe('2026', () => {
  it('IS et IRPP', () => {
    const b = { beneficeDeclare: 0, caComptable: 1e9, caDeclare: 1e9 };
    expect(du('IS', '2026', { ...b, resultatComptable: 1e8 })).toBe(30_000_000); expect(du('IS', '2026', { ...b, resultatComptable: 1e7 })).toBe(10_000_000);
    expect(du('IRPP-PE', '2026', { ca: 1e8, activite: 'service' })).toBe(2_000_000); expect(du('IRPP-PE', '2026', { ca: 1e8, activite: 'vente' })).toBe(1_000_000); expect(du('IRPP-MICRO', '2026', { ca: 1e7, change: 2_800 })).toBe(84_000);
    for (const [id, x] of [['IRPP-RCM', 200_000], ['RCMNR', 200_000], ['IRPP-PV', 200_000], ['PNR', 140_000], ['EXPAT', 250_000]] as const) expect(du(id, '2026-03', { lignes: [{ ref: 'A', montant: 1_000_000 }] }), id).toBe(x);
  });
  it('TVA : 5 % et 1 % depuis janvier, 8 % depuis le 7 août', () => {
    const f = (p: string, c: string) => go('TVA', p, { deposee: true, b9: 0, caTaxable: 0, [c]: 1e6, g17: 0, deductibleJustifiee: 0 }), hors = (p: string, c: string) => f(p, c).manquements.some((m) => m.id.startsWith('tva.taux'));
    expect([hors('2026-03', 'ca5'), hors('2026-03', 'ca1'), hors('2026-03', 'ca8'), hors('2026-07', 'ca8'), hors('2026-08', 'ca8'), hors('2026-09', 'ca8')]).toEqual([false, false, true, true, false, false]);
    expect([f('2026-03', 'ca5'), f('2026-03', 'ca1'), f('2026-09', 'ca8')].map((r) => r.synthese[0].montant)).toEqual([50_000, 10_000, 80_000]);
  });
});

describe('pièces et références de l’année contrôlée', () => {
  const pieces = (id: string, p: string) => piecesPour(MODULES_CONTROLE.find((m) => m.id === id)!.pieces, p);
  const cite = (id: string, p: string, v: Valeurs, m: string) => go(id, p, { deposee: true, declare: 0, impotDeclare: 0, ...v }).manquements.find((x) => x.id === m)?.textes;
  it('IBP : contreseing du comptable en 2020 et 2021, expert-comptable depuis l’exercice 2022, amende depuis l’exercice 2023', () => {
    const q = (p: string) => pieces('IBP', p).filter((x) => /^ibp\.(certif|contreseing)$/.test(x.id)).map((x) => [x.id, x.textes.join(), /amende/.test(x.sanction ?? '')]);
    for (const p of ['2020', '2021']) expect(q(p)).toEqual([['ibp.contreseing', 'L004.14.2003', false]]);
    expect(q('2022')).toEqual([['ibp.certif', 'L004.14', false]]);
    for (const p of ['2023', '2024', '2025']) expect(q(p)).toEqual([['ibp.certif', 'L004.14,LF23056.28', true]]);
  });
  it('paiement : art. 57 dans la rédaction en vigueur à l’échéance', () => {
    const v = { lignes: [{ ref: 'A', montant: 1_000_000 }], declare: 200_000, paye: 0, dateDepot: '' };
    for (const p of ['2020-03', '2023-03', '2025-11']) expect(cite('IM', p, v, 'paiement'), p).toContain('L004.57');
    for (const [id, p] of [['IM', '2025-12'], ['IRPP-RCM', '2026-03']]) expect(cite(id, p, v, 'paiement'), p).toContain('L23052.57');
  });
  it('TVA : factures et déductions selon l’année', () => {
    const f = (p: string) => ['tva.ventes', 'tva.achats', 'tva.export'].map((i) => pieces('TVA', p).find((x) => x.id === i)!.textes.join());
    expect(f('2021-05')).toEqual(['L004.23', 'L004.52,TVA.38.2010', 'TVA.35.2010']); expect(f('2022-05')).toEqual(['L004.23', 'L004.52,TVA.38.2010', 'TVA.35.2022']);
    expect(f('2025-12')).toEqual(['L004.23', 'L004.52,TVA.38', 'TVA.35.2023']); expect(f('2026-01')).toEqual(['L23052.23,LF25060.24', 'L004.52,LF25060.47', 'LF25060.46']);
  });
  it('IM : associés actifs, information avant 2023 seulement, sans effet sur l’impôt', () => {
    for (const a of ANS) expect(go('IM', a + '-03', { deposee: true, declare: 200_000, lignes: [{ ref: 'A', montant: 1_000_000 }] }).etapes.filter((e) => /associés non actifs/.test(e.libelle)).length, a).toBe(a < '2023' ? 1 : 0);
  });
});

describe('aucune référence hors de son époque', () => {
  // Années d'application de chaque texte. [première, dernière] exercice ; la rédaction suivante prend le relais.
  const BORNES: [RegExp, number, number][] = [
    [/^(L23052|L23053|LF25060|LFR26032)\b/, 2026, 9999], [/^LF24011\b/, 2025, 9999], [/^LF23056\.39$/, 2024, 2024], [/^LF23056\b/, 2024, 9999], [/^LF19005\b/, 2020, 2021], [/^L00603\.2$/, 2022, 2023],
    [/^L004\.14$/, 2023, 9999], [/^L004\.14\.2003$/, 0, 2021], [/^L004\.(23|57)$/, 0, 2025], [/^TVA\.35\.2010$/, 0, 2021], [/^TVA\.35\.2022$/, 2022, 2022], [/^TVA\.35\.2023$/, 2023, 2025], [/^TVA\.38\.2010$/, 0, 2022], [/^TVA\.38$/, 2023, 2025], [/^ICR\.13\.2007$/, 0, 2022], [/^L004\.110bis$/, 2022, 9999],
  ];
  // Règles du dépôt ou du paiement : une échéance tombe l'année qui suit l'exercice.
  const DEPOT = /^(L23052\.57|L004\.110bis|L004\.14|LF23056\.28)$/;
  // Article 35 cité pour dire à partir de quand un taux réduit existe.
  const explique = (ou: string, id: string) => /taux non en vigueur|^tva\.taux\./.test(ou) && /^(LF25060\.46|LFR26032\.(13|51))$/.test(id);
  // Même article, règle affichée dans une rédaction postérieure à certaines années : liste connue, à ne pas allonger sans l'examiner.
  const REDACTION = ['ICR.13', 'L004.13', 'L004.37', 'L004.42', 'L004.91', 'PET.7'];
  let g = 11; const rnd = () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; };
  const valeurs = (ch: Champ[]): Valeurs => Object.fromEntries(ch.filter(() => rnd() > 0.2).map((c) => [c.id, c.type === 'table' ? [0, 1].map(() => valeurs((c.colonnes ?? []) as Champ[])) : c.options ? c.options[Math.floor(rnd() * c.options.length)].v : c.type === 'bool' ? rnd() < 0.5 : c.type === 'date' ? `20${20 + Math.floor(rnd() * 7)}-0${1 + Math.floor(rnd() * 9)}-15` : c.type === 'texte' ? 'X' : Math.floor(rnd() * (rnd() < 0.3 ? 12 : 1e8))])) as Valeurs;
  it('17 contrôles, de 2020 à 2026 : chaque article cité était en vigueur', () => {
    const fautes = new Set<string>(), plusRecents = new Set<string>(); let vus = 0; const par = new Map(TEXTES.map((t) => [t.id, t])), faits = new Set<string>();
    for (const a of [...ANS, '2026']) for (const m of modulesPour(a + '-09').modules) for (let k = 0; k < 60; k++) {
      const an = Number(a), p = m.periodicite === 'mensuel' ? `${a}-${String(1 + (k % 12)).padStart(2, '0')}` : a, r = m.calculer(valeurs(m.champs), { periode: p, dateControle: '2026-12-15', piecesFournies: new Set(), taux: (i: string) => TAUX.find((t) => t.id === i)!.valeur } as Contexte);
      faits.add(m.id);
      for (const [ou, ids] of [...r.etapes.map((e) => [e.libelle, e.textes ?? []] as const), ...r.manquements.map((x) => [x.id, x.textes ?? []] as const)]) for (const id of ids) {
        vus++; const t = par.get(id); if (!t) { fautes.add(`${id} : texte absent`); continue; }
        const b = BORNES.find(([x]) => x.test(id)), marge = DEPOT.test(id) ? 1 : 0;
        if (b && (an + marge < b[1] || an > b[2]) && !explique(ou, id)) fautes.add(`${m.id} ${p} : ${id} (${ou.slice(0, 60)})`);
        const n = Math.max(0, ...[...(t.modifie ?? '').matchAll(/n° ?(19\/005|20\/020|21\/029|22\/071)/g)].map((x) => ({ '19/005': 2020, '20/020': 2021, '21/029': 2022, '22/071': 2023 })[x[1]]!));
        if (!b && an < n) plusRecents.add(id);
      }
    }
    expect([...fautes]).toEqual([]); expect([...plusRecents].sort()).toEqual(REDACTION); expect(faits.size).toBe(17); expect(vus).toBeGreaterThan(10_000);
  }, 60_000);
});

describe('calculateurs d’avant 2026', () => {
  const c = (id: string) => CALCS.find((x) => x.id === id)!, p = PARAM_DEFAUT;
  it('liquidation d’une rémunération : 4 courses avant 2023, 6 ensuite ; minimum de l’année', () => {
    const f = (an: string, brut: number) => c('ipr.salarie').calcul({ brut, log: 0, trans: 300_000, tarif: 1_000, soins: 0, exp: 'nat', smig: 0, pers: 0, an }, p).resultats!;
    const v = (an: string, brut: number, l: RegExp) => f(an, brut).find((x) => l.test(x.l))!.v;
    // Transport versé 300 000 ; exonéré : 1 000 × 26 × 4 = 104 000 avant 2023, 1 000 × 26 × 6 = 156 000 ensuite.
    expect(['2022', '2023', '2024'].map((a) => [v(a, 1_000_000, /^Transport légal/), v(a, 1_000_000, /^Transport extra-légal/), v(a, 1_000_000, /^Rémunération brute/)])).toEqual([[104_000, 196_000, 1_196_000], [156_000, 144_000, 1_144_000], [156_000, 144_000, 1_144_000]]);
    const m = (an: string) => c('ipr.salarie').calcul({ brut: 50_000, trans: 0, tarif: 1_000, exp: 'nat', an }, p).resultats!.find((x) => /^IPR dû/.test(x.l))!.v;
    expect(['2022', '2023', '2024'].map(m)).toEqual([2_000, 2_000, 2_500]);
  });
  it('phrase « Impôt d’avant 2026 » sur les 7 calculs, et sur eux seuls', () => {
    const src = CALCS.filter((x) => { try { const v = Object.fromEntries(x.champs(p).map((k) => [k.k, k.choix ? k.choix[0].v : 1_000])); return (x.calcul(v, p).alertes ?? []).some((a) => /^Impôt d’avant 2026\./.test(a.t)); } catch { return false; } }).map((x) => x.id).sort();
    expect(src).toEqual(['ibppe', 'im.etrangere', 'im.nonactifs', 'im.prime', 'im.redev', 'im.reint', 'ipr.salarie']);
  });
});
