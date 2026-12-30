import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { nouveauDossier, taux, type Dossier } from './store';
import { aRefaire, tauxSignales } from './fiabilite';
import { MODULE_IPR } from '../engine/irpp';

const P = (o: Record<string, number> = {}) => ({ overrides: o, dateLoi23053: '2026-01-01' }) as any;
const chef = (montant: number) => ({ id: 'x', impot: 'IPR', exercice: '2024-03', libelle: 'Insuffisance de droits déclarés (IPR)', nature: 'impot', montant, procedure: 'contradictoire', recidive: false }) as any;
const res = (personnes?: number) => MODULE_IPR.calculer({ deposee: true, declare: 0, salaries: [{ ref: 'A', brut: 1_000_000, ...(personnes === undefined ? {} : { personnes }) }] }, { periode: '2024-03', dateControle: '2026-12-01', piecesFournies: new Set(), taux: (id) => taux(P(), id) });
const c = (personnes?: number) => [{ module: { id: 'IPR', impot: 'IPR' }, periode: '2024-03', res: res(personnes) }];

describe('garde-fous', () => {
  it('ancien redressement : signalé, jamais modifié', () => {
    const d = { ...nouveauDossier(), chefs: [chef(125_310)] } as Dossier, avant = JSON.stringify(d);
    expect(aRefaire(d, c())[0]).toContain('attend une réponse');
    expect(aRefaire(d, c(5))[0].replace(/\s/g, ' ')).toContain('125 310');
    expect(JSON.stringify(d)).toBe(avant);
    const libelle = res(5).chefs[0].libelle;
    expect(aRefaire({ ...d, chefs: [{ ...chef(110_754), libelle }] } as Dossier, c(5))).toEqual([]);
    expect(aRefaire({ ...d, chefs: [{ ...chef(1), libelle: 'Chef saisi à la main' }] } as Dossier, c(5))).toEqual([]);
  });
  it('taux modifié et part du Trésor non confirmée : écrits', () => {
    const d = { ...nouveauDossier(), impotsControles: ['IBP'], chefs: [chef(1)] } as Dossier;
    expect(tauxSignales(d, P()).join()).toContain('modèles d’avis'); expect(tauxSignales(d, P()).join()).not.toContain('modifié dans');
    const x = tauxSignales(d, P({ 'pen.contradictoire': 0.9, 'tva.taux': 0.5 })).join(' ');
    expect(x).toMatch(/90 %/); expect(x).not.toMatch(/TVA – taux normal/);
    expect(tauxSignales({ ...d, chefs: [] } as Dossier, P())).toEqual([]);
  });
});
