import { describe, expect, it } from 'vitest';
import { TAUX } from './knowledge/rates';
import { texte } from './knowledge/textes';
import { TEXTES_2425, REMPLACES_2425, notePlein2023 } from './knowledge/textes2425';
import { DOCS } from './knowledge/sources';
import { MODULE_IPR } from './engine/irpp';
import { MODULE_TVA } from './engine/prelevements';
import { chargerPlein, evolution } from './knowledge/recherche';
import { MESURES } from './knowledge/projet2027';
import type { Contexte } from './engine/controle';

const tx = (id: string) => TAUX.find((t) => t.id === id)!.valeur;
const ctx = (periode: string): Contexte => ({ periode, dateControle: '2026-12-01', piecesFournies: new Set(), taux: tx });

describe('Lois de finances 2024 et 2025', () => {
  it('sources et identifiants complets', () => {
    expect(new Set(TEXTES_2425.map((t) => t.id)).size).toBe(TEXTES_2425.length);
    for (const t of TEXTES_2425) { expect(DOCS[t.doc as keyof typeof DOCS]).toBeTruthy(); expect(texte(t.id)).toBeTruthy(); }
    for (const id of Object.keys(REMPLACES_2425)) expect(texte(id)?.modifie).toContain(REMPLACES_2425[id]);
  });
  it('montants du texte signé', () => {
    expect([tx('astreinte.rens.ge'), tx('astreinte.rens.me'), tx('astreinte.rens.pe')]).toEqual([250_000, 150_000, 100_000]);
    expect([tx('amende.sanscalcul.ge'), tx('amende.sanscalcul.me'), tx('amende.sanscalcul.pe')]).toEqual([5_000_000, 2_500_000, 250_000]);
    expect([tx('degrevement.dg'), tx('degrevement.centre')]).toEqual([20_000_000_000, 200_000_000]);
    expect(MESURES.find((m) => m.id === 'renseignements')!.avant).toContain('250 000 FC');
  });
  it('IPR : minimum de 2 500 FC en 2024 et 2025 seulement', () => {
    const du = (p: string, brut: number) => MODULE_IPR.calculer({ salaries: [{ ref: 'A', brut, retenu: 0 }], deposee: true, declare: 0 }, ctx(p)).synthese[0].montant;
    expect(du('2024-03', 50_000)).toBe(2_500);
    expect(du('2025-12', 50_000)).toBe(2_500);
    expect(du('2023-03', 50_000)).toBeLessThan(2_500);
    expect(du('2024-03', 0)).toBe(0);
    expect(du('2024-03', 1_000_000)).toBe(du('2023-03', 1_000_000));
  });
  it('TVA : perte de la déduction si la déclaration n’est pas déposée (depuis 2025)', () => {
    const v = { caTaxable: 200_000_000, g17: 20_000_000, deductibleJustifiee: 20_000_000 };
    const solde = (p: string, deposee: boolean | undefined) => MODULE_TVA.calculer({ ...v, ...(deposee === undefined ? {} : { deposee }) }, ctx(p)).synthese[0].montant;
    expect(solde('2026-03', false)).toBe(32_000_000);
    expect(solde('2026-03', true)).toBe(12_000_000);
    expect(solde('2024-03', false)).toBe(12_000_000);
    expect(solde('2026-11', false)).toBe(12_000_000); // échéance non dépassée
    expect(solde('2026-03', undefined)).toBe(12_000_000);
  });
  it('texte intégral 2023 : articles modifiés signalés, et seulement dans la bonne loi', async () => {
    const e = (await chargerPlein('CI2023')).entrees;
    const n = (p1: number, p2: number, art: string) => e.find((x) => x.art === art && x.page! >= p1 && x.page! <= p2)?.note;
    expect(n(421, 480, '72')).toContain('24/011');
    expect(n(421, 480, '105 bis')).toContain('art. 50');
    expect(n(421, 480, '94')).toContain('23/056');
    expect(n(199, 250, '69')).toContain('24/011');
    expect(n(421, 480, '69')).toBeUndefined();
    expect(notePlein2023(300, '72')).toBeUndefined();
    for (const [loi, art, id] of [['Loi n° 004/2003', '72', 'LF24011.43'], ['O.-L. n° 69/009', '14', 'LF24011.26'], ['O.-L. n° 10/001', '69', 'LF24011.54'], ['Loi n° 004/2003', '109 bis', 'LFR25044.9']])
      expect(evolution(loi, art).map((t) => t.id)).toContain(id);
    expect(e.filter((x) => x.note).length).toBeGreaterThanOrEqual(35);
  });
});
