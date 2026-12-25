import { describe, expect, it } from 'vitest';
import { CARTE } from '../ui/decor/carte';
import { CHEFS_LIEUX, LIEUX, SUGGESTIONS, situer } from '../knowledge/villes';
import { calculerAvis } from '../engine/avis';
import { nouveauDossier, PARAM_DEFAUT, tauxAvis, type Dossier } from './store';
import { activite, court, synthese } from './synthese';

const dedans = (x: number, y: number, r: number[][]) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };
const distance = (x: number, y: number, r: number[][]) => Math.min(...r.map((p) => Math.hypot(p[0] - x, p[1] - y)));

describe('villes', () => {
  it('26 provinces, les mêmes que sur la carte', () => {
    expect(new Set(CHEFS_LIEUX.map((c) => c.province)).size).toBe(26);
    expect([...CHEFS_LIEUX.map((c) => c.province)].sort()).toEqual(CARTE.map((c) => c[0]).sort());
  });
  it('chaque ville tombe dans sa province (ou à sa limite, tracé simplifié)', () => {
    for (const l of LIEUX) { const r = CARTE.find((c) => c[0] === l.province)![1]; expect(dedans(l.lon, l.lat, r) || distance(l.lon, l.lat, r) < 0.6, l.ville).toBe(true); }
  });
  it('reconnaît une ville, une province, et ne devine pas', () => {
    expect(situer('Lubumbashi, Haut-Katanga')?.ville).toBe('Lubumbashi');
    expect(situer('KINSHASA / Gombe')?.ville).toBe('Kinshasa');
    expect(situer('mbuji mayi')?.ville).toBe('Mbuji-Mayi');
    expect(situer('Kasaï Central')?.ville).toBe('Kananga');
    expect(situer('Nord Ubangi')?.ville).toBe('Gbadolite');
    expect(situer('')).toBeNull(); expect(situer('Paris')).toBeNull(); expect(situer('Bomassa')).toBeNull();
    expect(situer('Goma et Bukavu')).toBeNull(); expect(situer('Goma, Haut-Katanga')).toBeNull();
    for (const s of SUGGESTIONS) expect(situer(s), s).not.toBeNull();
  });
});

describe('tableau de bord', () => {
  const d = (x: Partial<Dossier>): Dossier => ({ ...nouveauDossier(), ...x });
  it('aucun dossier : tout à zéro', () => expect(synthese([], PARAM_DEFAUT)).toMatchObject({ dossiers: 0, anomalies: 0, total: 0, villes: [], nonSitues: 0 }));
  it('compte les dossiers par ville et reprend le total de l’onglet Avis', () => {
    const chefs: Dossier['chefs'] = [{ id: 'x', impot: 'IBP', exercice: '2024', libelle: 'essai', faits: '', droit: '', conclusion: '', nature: 'base', montant: 10_000_000, procedure: 'contradictoire', recidive: false }];
    const a = d({ ville: 'Goma', chefs });
    const s = synthese([a, d({ ville: 'Goma, Nord-Kivu' }), d({ ville: 'ici' })], PARAM_DEFAUT);
    expect(s.dossiers).toBe(3); expect(s.nonSitues).toBe(1); expect(s.villes).toEqual([expect.objectContaining({ ville: 'Goma', n: 2 })]);
expect(s.redressements).toBe(1); expect(s.total).toBeGreaterThan(0);
    expect(s.total).toBe(calculerAvis(chefs, a.paramsGroupes, a.notification, tauxAvis(PARAM_DEFAUT)).recap.total.total);
  });
  it('activité : la plus récente d’abord', () => {
    const e = activite([d({ creeLe: '2026-01-01T00:00:00Z', modifieLe: '2026-01-01T00:00:00Z' }), d({ creeLe: '2026-01-01T00:00:00Z', modifieLe: '2026-02-01T00:00:00Z' })]);
    expect(e.map((x) => x.quoi)).toEqual(['modifie', 'cree']);
  });
  it('montants courts', () => { expect(court(18_400_000)).toEqual({ v: 18.4, d: 1, s: ' M' }); expect(court(950)).toEqual({ v: 950, d: 0, s: '' }); });
});
