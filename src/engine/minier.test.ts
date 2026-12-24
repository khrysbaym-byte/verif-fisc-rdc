import { describe, expect, it } from 'vitest';
import { MODULE_MINIER } from './moduleMinier';
import { tauxParId, TAUX, enVigueur } from '../knowledge/rates';
import { texte } from '../knowledge/textes';
import type { Contexte } from './controle';

const ctx = (periode = '2025'): Contexte => ({ periode, taux: (id) => tauxParId(id), piecesFournies: new Set(['min.etude', 'min.redevance', 'min.dov', 'min.surete', 'min.recherche', 'min.affilies']), dateControle: '2026-12-24' });

describe('Contrôle minier (exemple construit sur les articles)', () => {
  // CA 200 000 000 ; VCB cuivre 150 000 000 (3,5 %) et cobalt 50 000 000 (10 %)
  const v = {
    devise: 'USD', deposee: true, 'vcb.nonferreux': 150_000_000, 'vcb.strategiques': 50_000_000, redevancePayee: 10_250_000, redevanceDeduite: 10_500_000,
    ca: 200_000_000, prixEtude: 100, prixMoyen: 132, ebeEtude: 5_000_000, ebeExercice: 9_000_000, spDeclare: 0,
    dotGisement: 1_200_000, dotRehab: 1_000_000, surete: 400_000, dotCom: 600_000, rdTotal: 2_000_000, rdDeduit: 2_000_000,
    dividendes: 10_000_000, imRetenu: 500_000, prestNR: 1_000_000, retenueNR: 140_000, joursDOV: 3,
  };
  const r = MODULE_MINIER.calculer(v, ctx());
  const et = (l: string) => r.etapes.find((e) => e.libelle.startsWith(l));
  it('redevance : 150 M × 3,5 % + 50 M × 10 % = 10 250 000 (art. 241 d et g)', () => {
    expect(et('Redevance minière due')!.resultat).toBe(10_250_000);
    expect(r.manquements.find((m) => m.id === 'min.redev.insuff')).toBeUndefined();
  });
  it('superprofits : hausse 32 % > 25 % ; (9 M − 6,25 M) × 50 % = 1 375 000', () => {
    expect(et('Impôt spécial')!.resultat).toBe(1_375_000);
    expect(r.manquements.find((m) => m.id === 'min.sp')!.montantDroits).toBe(1_375_000);
  });
  it('réintégrations : redevance (250 000), gisement (200 000), réhabilitation (400 000), R&D (1 000 000) → IBP 30 %', () => {
    const m = r.manquements.find((x) => x.id === 'min.reint')!;
    expect(m.montantDroits).toBe(Math.round((250_000 + 200_000 + 400_000 + 1_000_000) * 0.3));
  });
  it('retenues : IM 10 % (1 000 000 − 500 000) ; non-résidents 14 % conforme', () => {
    expect(r.manquements.find((x) => x.id === 'min.im')!.montantDroits).toBe(500_000);
    expect(r.manquements.find((x) => x.id === 'min.pnr')).toBeUndefined();
  });
  it('DOV en retard : 3 jours × 1 000 USD (RM 523), information', () => {
    expect(r.manquements.find((x) => x.id === 'min.dov')!.consequence).toMatch(/3\s?000 USD/);
    expect(r.verdict.code).toBe('redressement');
  });
  it('stabilité expirée en 2025 pour un droit existant au 9/03/2018', () => {
    const r2 = MODULE_MINIER.calculer({ ...v, titreAnterieur: true }, ctx('2025'));
    expect(r2.etapes.some((e) => /expirée le 09\/03\/2023/.test(e.libelle))).toBe(true);
    const r3 = MODULE_MINIER.calculer({ ...v, titreAnterieur: true }, ctx('2021'));
    expect(r3.etapes.some((e) => /en cours/.test(e.libelle))).toBe(true);
  });
  it('tous les articles cités existent dans les textes', () => {
    const ids = new Set([...MODULE_MINIER.textes, ...MODULE_MINIER.champs.flatMap((c) => c.textes ?? []), ...r.manquements.flatMap((m) => m.textes)]);
    for (const id of ids) expect(texte(id), id).toBeTruthy();
  });
  it('taux de la provision pour reconstitution de gisement choisi selon la date (art. 257 de 2002 / 2018)', () => {
    const anc = TAUX.find((t) => t.id === 'min.prov.benef')!, nouv = TAUX.find((t) => t.id === 'min.prov.gisement.ca')!;
    expect(enVigueur(anc, '2017-12-31')).toBe(true);
    expect(enVigueur(nouv, '2017-12-31')).toBe(false);
    expect(enVigueur(nouv, '2019-12-31')).toBe(true);
    expect(nouv.valeur).toBe(0.005);
  });
});
