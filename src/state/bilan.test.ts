import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { AVIS_REDRESSEMENT } from '../engine/agenda';
import { suivre } from '../features/Copilote';
import { bilanDossierPDF, bilanMoisPDF } from '../pdf/bilan';
import { creerProfil, ouvrirProfil, toutEffacer, verrouiller } from '../storage/db';
import type { Agenda } from './agenda';
import { bilanDossier, bilanMois, dossiersDuMois, garderBilans, lireBilans, moisLisible, moisVoisin } from './bilan';
import { nouveauDossier, PARAM_DEFAUT, type Dossier } from './store';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SORTIE: string | undefined = (globalThis as any).process?.env?.PDF_SORTIE;
const J = '2026-12-28', VIDE: Agenda = { ajouts: [], faites: {} };
const chef = (x: object = {}) => ({ id: 'c' + Math.random(), impot: 'TVA', exercice: '2026-11', libelle: 'TVA non déclarée', faits: 'f', droit: 'd', conclusion: 'c', nature: 'impot', montant: 1000, procedure: 'contradictoire', recidive: false, ...x }) as Dossier['chefs'][number];
const dos = (x: Partial<Dossier> = {}): Dossier => ({ ...nouveauDossier(), id: 'A', nom: 'SOCIÉTÉ EXEMPLE A', numeroImpot: 'A0000000X', typeControle: 'csp', periodeDebut: '2025-01-01', periodeFin: '2025-12-31', creeLe: '2026-11-02T09:00:00.000Z', ...x });
const bil = (d: Dossier, a: Agenda = VIDE) => bilanDossier(suivre(d, PARAM_DEFAUT, a.ajouts, {}), PARAM_DEFAUT, a, J);
const NOTIF = { notification: '2026-12-14', chefs: [chef()] };

describe('Bilan d’un dossier', () => {
  it('dossier neuf : rien d’inventé', () => {
    const b = bil(dos({ nom: '', numeroImpot: '' }));
    expect(b).toMatchObject({ nom: '(dossier sans nom)', total: 0, totalNotifie: 0, notifie: '', groupes: [], ecarts: [], pieces: [], echeances: [], procedure: [] });
  });
  it('total égal au détail ; proposé puis notifié', () => {
    const p = bil(dos({ chefs: [chef(), chef({ impot: 'IM', exercice: '2025', montant: 5000 })] }));
    expect(p.notifie).toBe(''); expect(p.groupes).toHaveLength(2); expect(p.total).toBeCloseTo(p.groupes.reduce((s, g) => s + g.total, 0), 2);
    for (const g of p.groupes) expect(g.total).toBeCloseTo(g.principal + g.penalites, 2);
    const n = bil(dos(NOTIF)); expect(n.notifie).toBe('2026-12-14'); expect(n.echeances.length).toBeGreaterThan(0); expect(n.procedure).toContain('Avis de redressement notifié le 14/12/2026.');
  });
  it('avis rectificatif : le total baisse, le montant notifié au départ reste', () => {
    const b = bil(dos({ notification: '2026-11-10', rectificatifDate: '2026-12-20', chefs: [chef({ issue: 'abandonne' }), chef({ impot: 'IM', exercice: '2025', montant: 5000 })] }));
    expect(b.total).toBeLessThan(b.totalNotifie); expect(b.total).toBeGreaterThan(0);
  });
  it('échéances : faites retirées, passées signalées, sans doublon', () => {
    const ajout = { id: 'x', dossier: 'A', de: AVIS_REDRESSEMENT, n: 20, u: 'j' as const, titre: 'Fin du délai', bases: [], depart: '2026-11-02', creeLe: '' };
    const b = bil(dos(NOTIF), { ajouts: [ajout], faites: {} }); expect(b.echeances.some((e) => e.passee && e.quoi === 'Fin du délai')).toBe(true);
    expect(bil(dos(NOTIF), { ajouts: [ajout], faites: { 'a:x': '' } }).echeances.some((e) => e.quoi === 'Fin du délai')).toBe(false);
    expect(new Set(b.echeances.map((e) => e.date)).size).toBe(b.echeances.length);
    expect(bil(dos(NOTIF), { ajouts: [{ ...ajout, dossier: 'B' }], faites: {} }).echeances.some((e) => e.quoi === 'Fin du délai')).toBe(false);
  });
  it('redressement incomplet signalé', () => { expect(bil(dos({ chefs: [chef({ droit: ' ' }), chef()] })).incomplets).toBe(1); });
});

describe('Bilan du mois', () => {
  it('mois : libellé, passage d’année, dossiers créés après exclus', () => {
    expect(moisLisible('2026-12')).toBe('décembre 2026'); expect(moisVoisin('2026-12', 1)).toBe('2027-01'); expect(moisVoisin('2026-01', -1)).toBe('2025-12');
    expect(dossiersDuMois([{ d: dos() }], '2026-10')).toHaveLength(0); expect(dossiersDuMois([{ d: dos() }], '2026-11')).toHaveLength(1);
  });
  it('seuls les avis du mois comptent comme notifiés ; le total prend tout', () => {
    const l = [bil(dos(NOTIF)), bil(dos({ id: 'B', nom: 'B', notification: '2026-11-30', chefs: [chef()] })), bil(dos({ id: 'C', nom: 'C', chefs: [chef()] }))], b = bilanMois(l, '2026-12');
    expect(b.notifies).toBe(1); expect(b.montantNotifie).toBe(l[0].total); expect(b.total).toBeCloseTo(l.reduce((s, x) => s + x.total, 0), 2);
    expect(b.echeances.map((e) => e.date)).toEqual(b.echeances.map((e) => e.date).sort());
    expect(bilanMois([], '2026-12')).toMatchObject({ notifies: 0, total: 0, signaler: [] });
  });
});

describe('Bilan : saisies gardées', () => {
  let id = ''; beforeEach(async () => { await toutEffacer(); id = await creerProfil('Agent Exemple', 'Test1234abc'); });
  it('par mois, même si la session se ferme aussitôt', async () => {
    const p = garderBilans({ '2026-11': { message: 'a' }, '2026-12': { message: 'b', exclus: ['A'] } }); verrouiller(); await p; await ouvrirProfil(id, 'Test1234abc');
    expect(await lireBilans()).toEqual({ '2026-11': { message: 'a' }, '2026-12': { message: 'b', exclus: ['A'] } });
  });
});

describe('Bilan : PDF', () => {
  const o = { agent: 'Agent Exemple', message: 'Réponse attendue avant la fin du mois.', jour: J }, tout = { etape: true, redressements: true, ecarts: true, reste: true };
  const pages = async (b: Blob) => (await b.text()).match(/\/Type \/Page\b(?!s)/g)!.length;
  const garder = async (n: string, b: Blob) => { if (SORTIE) { const fs = await import(/* @vite-ignore */ 'node:' + 'fs'); fs.writeFileSync(`${SORTIE}/${n}.pdf`, new Uint8Array(await b.arrayBuffer())); } };
  const c = (compte: string, sf: number) => ({ compte, intitule: '', siD: 0, siC: 0, mvD: 0, mvC: 0, sfD: Math.max(sf, 0), sfC: Math.max(-sf, 0) });
  const plein = dos({ ...NOTIF, avisRecu: '2026-11-04', chefs: [chef({ montant: 4_000_000 }), chef({ impot: 'IBP', exercice: '2025', libelle: 'Charges personnelles des associés, non déductibles', nature: 'base', montant: 9_000_000 })], balance: { nom: 'b', importeLe: '', exercice: '2025', comptes: [c('571', -1_250_000), c('101', -500_000)] } as Dossier['balance'] });
  it('dossier complet : une page ; sections décochées absentes', async () => {
    const b = bil(plein); expect(b.ecarts.length).toBeGreaterThan(0);
    const f = bilanDossierPDF(b, { ...o, sections: tout }); await garder('dossier', f); expect(await pages(f)).toBe(1);
    const seul = bilanDossierPDF(b, { ...o, message: '', sections: { ...tout, redressements: false, ecarts: false, reste: false } }); await garder('dossier-court', seul); expect(await pages(seul)).toBe(1);
  });
  it('mois : 2 dossiers sur une page, 60 dossiers sur plusieurs', async () => {
    const l = [bil(plein), bil(dos({ id: 'B', nom: 'SOCIÉTÉ EXEMPLE B', notification: '2026-11-30', chefs: [chef()] }))];
    const f = bilanMoisPDF(bilanMois(l, '2026-12'), o); await garder('mois', f); expect(await pages(f)).toBe(1);
    const g = bilanMoisPDF(bilanMois(Array.from({ length: 60 }, (_, i) => ({ ...l[i % 2], nom: `SOCIÉTÉ EXEMPLE AU NOM PARTICULIÈREMENT LONG N° ${i + 1}` })), '2026-12'), o); await garder('mois-60', g); expect(await pages(g)).toBeGreaterThan(2);
  });
});
