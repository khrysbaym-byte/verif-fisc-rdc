import { describe, expect, it } from 'vitest';
import { TAUX } from './rates';
import { DATES, ECARTES, SUITES, changements, validite } from './datesTaux';
import { CALCS } from '../features/calcs';
import { PARAM_DEFAUT } from '../state/store';

const t = (id: string) => TAUX.find((x) => x.id === id)!, net = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ');

describe('dates affichées sous les taux', () => {
  it('chaque taux a une phrase ; les 47 sans date sont tous expliqués, et eux seuls', () => {
    const sans = TAUX.filter((x) => !x.du && !x.au).map((x) => x.id);
    expect(sans.length).toBe(47); expect(Object.keys(DATES).sort()).toEqual([...sans].sort());
    for (const x of TAUX) expect(validite(x)).toMatch(/^(Valable|Date non trouvée)/);
  });
  it('phrases', () => {
    expect(validite(t('ipr.minimum'))).toBe('Valable du 01/01/2024 au 31/12/2025.');
    expect(validite(t('is.taux'))).toBe('Valable depuis le 01/01/2026.');
    expect(validite(t('ibp.taux'))).toBe('Valable jusqu’au 31/12/2025. Date de début non trouvée.');
    expect(validite(t('int.moratoire'))).toMatch(/au moins depuis l’exercice 2021 \(LF n° 20\/020/);
    expect(validite(t('onem'))).toMatch(/^Date non trouvée : /);
    expect(validite(t('cnss.pf'))).toMatch(/depuis le 01\/01\/2019/);
  });
  it('les valeurs écartées portent sur des taux existants et ne changent aucune valeur', () => {
    for (const id of Object.keys(ECARTES)) expect(t(id), id).toBeTruthy();
    expect([t('ipr.qpo').valeur, t('int.moratoire').valeur, t('irpp.micro').valeur, t('proc.reclamation').valeur, t('proc.sursis').valeur, t('onem').valeur, t('inpp.1').valeur]).toEqual([0.05, 0.02, 30, 3, 0.1, 0.002, 0.03]);
  });
});

describe('taux changé depuis la période contrôlée', () => {
  it('chaque suite est continue dans le temps', () => { for (const s of SUITES) for (const a of [s.avant, ...s.apres]) expect(t(a), a).toBeTruthy(); for (const s of SUITES) for (const a of s.apres) expect(t(a).du! > t(s.avant).au!).toBe(true); });
  it('minimum d’IPR : 2 000 FC en 2023, 2 500 FC ensuite', () => {
    expect(changements(['ipr.minimum.ancien'], '2023-05').map(net)).toEqual(['Minimum d’IPR par mois : 2 000 FC pour 2023 ; 2 500 FC du 01/01/2024 au 31/12/2025.']);
    expect(changements(['ipr.minimum'], '2024-05')).toEqual([]);
  });
  it('seulement les taux utilisés, et seulement pour une période ancienne', () => {
    expect(changements([], '2023-05')).toEqual([]); expect(changements(['ibp.seuil.pe'], '2026')).toEqual([]);
    expect(changements(['ibp.seuil.pe'], '2025').map(net)).toEqual(['Petite entreprise, limite de chiffre d’affaires : 80 000 000 FC pour 2025 ; 300 000 000 FC depuis le 01/01/2026.']);
  });
});

describe('pénalités anciennes : même calcul, mention en plus', () => {
  const c = (id: string, v: Record<string, unknown>) => CALCS.find((x) => x.id === id)!.calcul(v, PARAM_DEFAUT);
  it('article 89 avant 2019', () => {
    const a = c('pen', { p: 1000, ech: '2018-12-15', notif: '2019-03-10' }), b = c('pen', { p: 1000, ech: '2019-01-15', notif: '2019-04-10' });
    expect(a.alertes!.some((x) => /ancien texte non lu/.test(x.t))).toBe(true); expect(b.alertes!.some((x) => /ancien texte non lu/.test(x.t))).toBe(false); expect(a.resultats).toEqual(b.resultats);
  });
  it('article 91 avant 2021', () => {
    const a = c('moratoire', { p: 1000, ech: '2020-12-15', pay: '2021-02-10' }), b = c('moratoire', { p: 1000, ech: '2021-01-15', pay: '2021-03-10' });
    expect(a.alertes!.length).toBe(1); expect(b.alertes ?? []).toEqual([]); expect(a.resultats).toEqual(b.resultats);
  });
});
