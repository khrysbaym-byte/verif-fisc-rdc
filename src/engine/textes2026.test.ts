import { describe, it, expect } from 'vitest';
import { TAUX, enVigueur, ECARTS, ECARTS_RESOLUS } from '../knowledge/rates';
import { TEXTES, texte, citation } from '../knowledge/textes';
import { DOCS } from '../knowledge/sources';
import { jourOuvrableSuivant, type Contexte } from './controle';
import { MODULE_IS } from './is';
import { MODULE_RCMNR, MODULE_TVA } from './prelevements';
import { modulesPour } from './modules';

const ctx = (periode: string): Contexte => ({
  periode, dateControle: '2027-09-15', piecesFournies: new Set(),
  taux: (id) => { const t = TAUX.find((x) => x.id === id); if (!t) throw new Error(id); return t.valeur; },
});
const tx = (id: string) => TAUX.find((t) => t.id === id)!;

describe('LF n° 25/060 et LFR n° 26/032 : textes et taux', () => {
  it('documents et articles présents, avec page', () => {
    expect(DOCS.LF25060).toBeDefined();
    expect(DOCS.LFR26032).toBeDefined();
    for (const id of ['LF25060.88', 'LF25060.31', 'LF25060.46', 'LF25060.40-44', 'LFR26032.13', 'LFR26032.18', 'LFR26032.19', 'LFR26032.51', 'LFR26032.11']) {
      const t = texte(id);
      expect(t, id).toBeDefined();
      expect(t!.page, id).toBeGreaterThan(0);
    }
    expect(citation('LF25060.31')).toBe('art. 31 LF n° 25/060');
    expect(new Set(TEXTES.map((t) => t.id)).size).toBe(TEXTES.length);
  });
  it('les articles remplacés portent la mention du remplacement', () => {
    expect(texte('L23052.57bis')!.modifie).toContain('art. 31 LF n° 25/060');
    expect(texte('L004.34')!.modifie).toContain('LFR n° 26/032');
  });
  it('taux de TVA datés : 1 % et 5 % au 01/01/2026, 8 % au 07/08/2026', () => {
    expect(tx('tva.r1').valeur).toBe(0.01);
    expect(tx('tva.r5').valeur).toBe(0.05);
    expect(tx('tva.r8').valeur).toBe(0.08);
    expect(enVigueur(tx('tva.r8'), '2026-08-06')).toBe(false);
    expect(enVigueur(tx('tva.r8'), '2026-08-07')).toBe(true);
    expect(enVigueur(tx('tva.r1'), '2025-12-31')).toBe(false);
  });
  it('prélèvement non-résidents 20 % à partir du 01/01/2026', () => {
    expect(tx('rcmnr.taux').valeur).toBe(0.2);
    expect(enVigueur(tx('rcmnr.taux'), '2025-12-31')).toBe(false);
    expect(modulesPour('2026-09').modules.map((m) => m.id)).toContain('RCMNR');
    expect(modulesPour('2025-09').modules.map((m) => m.id)).not.toContain('RCMNR');
  });
  it('écart des acomptes résolu ; écarts nouveaux signalés', () => {
    expect(ECARTS.find((e) => e.id === 'ecart.acomptes')).toBeUndefined();
    expect(ECARTS_RESOLUS.find((e) => e.id === 'ecart.acomptes')).toBeDefined();
    expect(ECARTS.map((e) => e.id)).toEqual(expect.arrayContaining(['ecart.accises.vehicules', 'ecart.tva.eaux', 'ecart.passifs.pnr']));
  });
});

describe('Acomptes IS (art. 57 bis modifié par l’art. 31 LF n° 25/060)', () => {
  it('jour non ouvrable : report au premier jour ouvrable (art. 110 bis)', () => {
    expect(jourOuvrableSuivant('2026-07-25')).toBe('2026-07-27'); // samedi → lundi
    expect(jourOuvrableSuivant('2026-09-25')).toBe('2026-09-25'); // vendredi
    expect(jourOuvrableSuivant('2026-11-25')).toBe('2026-11-25'); // mercredi
  });
  const base = {
    deposee: true, dateDepot: '2027-04-20', resultatComptable: 0, chiffreAffaires: 100_000_000,
    impotReference: 10_000_000, acompte1: 3_000_000, acompte2: 3_000_000, acompte3: 2_000_000,
  };
  it('acompte versé le lundi 27/07/2026 : dans le délai', () => {
    const r = MODULE_IS.calculer({ ...base, dateAcompte1: '2026-07-27', dateAcompte2: '2026-09-25', dateAcompte3: '2026-11-25' }, ctx('2026'));
    expect(r.manquements.filter((m) => m.id.startsWith('acompte-date'))).toHaveLength(0);
    expect(r.etapes.some((e) => e.libelle.includes('au plus tard le 25 juillet 2026') && e.libelle.includes('27/07/2026'))).toBe(true);
  });
  it('acompte versé le 30/07/2026 : tardif (l’ancienne date « avant le 1er août » ne s’applique plus)', () => {
    const r = MODULE_IS.calculer({ ...base, dateAcompte1: '2026-07-30', dateAcompte2: '2026-09-26', dateAcompte3: '2026-11-25' }, ctx('2026'));
    const ids = r.manquements.map((m) => m.id);
    expect(ids).toContain('acompte-date1');
    expect(ids).toContain('acompte-date2');
    expect(ids).not.toContain('acompte-date3');
  });
});

describe('TVA : taux réduits et taux zéro', () => {
  const decl = { deposee: true, dateDepot: '2026-10-10', paye: 0, datePaiement: '2026-10-10', g17: 0, deductibleJustifiee: 0 };
  it('septembre 2026 : 16 % + 8 % + 5 % + 1 %, exportations à 0 %', () => {
    // 10 000 000 × 16 % + 2 000 000 × 8 % + 1 000 000 × 5 % + 3 000 000 × 1 % = 1 600 000 + 160 000 + 50 000 + 30 000
    const r = MODULE_TVA.calculer({ ...decl, b9: 1_840_000, caTaxable: 10_000_000, ca8: 2_000_000, ca5: 1_000_000, ca1: 3_000_000, ca0: 5_000_000, paye: 1_840_000 }, ctx('2026-09'));
    const total = r.etapes.find((e) => e.libelle === 'TVA collectée reconstituée (total)')!;
    expect(total.resultat).toBe(1_840_000);
    expect(r.manquements.map((m) => m.id)).not.toContain('tva.ca');
    expect(r.manquements.filter((m) => m.id.startsWith('tva.taux'))).toHaveLength(0);
  });
  it('8 % en mars 2026 : taux non en vigueur signalé', () => {
    const r = MODULE_TVA.calculer({ ...decl, dateDepot: '2026-04-10', b9: 160_000, caTaxable: 0, ca8: 2_000_000, paye: 160_000 }, ctx('2026-03'));
    expect(r.manquements.map((m) => m.id)).toContain('tva.taux.tva.r8');
  });
  it('août 2026 : 1 % (jusqu’au 06/08) et 8 % (depuis le 07/08) admis', () => {
    const r = MODULE_TVA.calculer({ ...decl, dateDepot: '2026-09-10', b9: 170_000, caTaxable: 0, ca8: 2_000_000, ca1: 1_000_000, paye: 170_000 }, ctx('2026-08'));
    expect(r.manquements.filter((m) => m.id.startsWith('tva.taux'))).toHaveLength(0);
  });
  it('2026 : échéance citée selon l’art. 60 modifié par la LF n° 25/060', () => {
    expect(MODULE_TVA.textes).toContain('LF25060.48');
  });
});

describe('Prélèvement de 20 % sur RCM et revenus passifs des non-résidents', () => {
  it('base brute × 20 %, arrondi (art. 150), insuffisance relevée', () => {
    const r = MODULE_RCMNR.calculer({
      deposee: true, dateDepot: '2026-10-14', declare: 100_000, paye: 100_000, datePaiement: '2026-10-14',
      lignes: [{ ref: 'Dividendes', montant: 1_000_000 }, { ref: 'Redevance de licence', montant: 250_333 }],
    }, ctx('2026-09'));
    const du = r.synthese!.find((x) => x.libelle.endsWith('dû'))!.montant;
    expect(du).toBe(250_100); // 1 250 333 × 20 % = 250 066,6 → 250 067 → 250 100
    expect(r.manquements.length).toBeGreaterThan(0);
    expect(MODULE_RCMNR.textes).toEqual(expect.arrayContaining(['LF25060.39', 'LFR26032.18', 'LF25060.35']));
  });
});

describe('v6 : Notions essentielles IS-IRPP, version du Sénat, pièces', () => {
  it('fiches DGI présentes, sourcées avec la page', async () => {
    const { FICHES } = await import('../knowledge/guide');
    const ne = FICHES.filter((f) => f.id.startsWith('ne.'));
    expect(ne.length).toBeGreaterThanOrEqual(4);
    for (const f of ne) expect(f.sources.every((s) => !!s.loc), f.id).toBe(true);
    expect(FICHES.find((f) => f.id === 'ne.irpp')!.points.join(' ')).toContain('cumul des chiffres d’affaires');
  });
  it('comparaison Sénat / JO consignée', () => {
    expect(ECARTS_RESOLUS.find((e) => e.id === 'ecart.senat')).toBeDefined();
    expect(DOCS.SENAT23).toBeDefined();
  });
  it('TVA : liste de pièces affichable, justificatif d’exportation si taux 0 %', () => {
    expect(MODULE_TVA.pieces.map((p) => p.id)).toEqual(['tva.ventes', 'tva.achats', 'tva.export']);
    const sans = MODULE_TVA.calculer({ deposee: true, dateDepot: '2026-10-10', b9: 0, g17: 0, caTaxable: 0, deductibleJustifiee: 0 }, ctx('2026-09'));
    const avec = MODULE_TVA.calculer({ deposee: true, dateDepot: '2026-10-10', b9: 0, g17: 0, caTaxable: 0, ca0: 1_000_000, deductibleJustifiee: 0 }, ctx('2026-09'));
    expect(sans.manquements.map((m) => m.id)).not.toContain('piece:tva.export');
    expect(avec.manquements.map((m) => m.id)).toContain('piece:tva.export');
  });
  it('IS : justificatif d’exemption et fichiers comptables exigés selon la situation', () => {
    const ids = MODULE_IS.pieces.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['is.exemption', 'is.fichiers']));
    const r = MODULE_IS.calculer({ deposee: true, dateDepot: '2027-04-20', exemption: true, comptaInformatisee: true }, ctx('2026'));
    const m = r.manquements.map((x) => x.id);
    expect(m).toEqual(expect.arrayContaining(['piece:is.exemption', 'piece:is.fichiers']));
  });
});
