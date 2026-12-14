import { describe, it, expect } from 'vitest';
import { controlerProcedure, type DonneesProcedure } from './procedure';

const D: DonneesProcedure = { typeControle: 'general', impotsControles: ['IBP', 'IPR', 'IM', 'TVA'], periodeDebut: '2022-01-01', periodeFin: '2023-12-31', ordreDate: '2025-01-05', avisDate: '2025-01-06', avisRecu: '2025-01-07', premiereIntervention: '2025-01-20', dejaVerifieGeneral: false, motifArt45: '', notification: '' };
const del = { avis: 8, inopineMois: 3, rappelAns: 5, observations: 20 };
const erreurs = (d: Partial<DonneesProcedure>) => controlerProcedure({ ...D, ...d }, del).filter((c) => c.niveau === 'erreur').map((c) => c.texte);

describe('Contrôles de procédure', () => {
  it('cas conforme', () => expect(erreurs({})).toEqual([]));
  it('délai de 8 jours non respecté', () => expect(erreurs({ premiereIntervention: '2025-01-10' }).length).toBe(1));
  it('pas de délai pour l’inopiné, mais période ≤ 3 mois', () => {
    expect(erreurs({ typeControle: 'inopine', impotsControles: ['TVA'], premiereIntervention: '2025-01-07', periodeDebut: '2024-10-01', periodeFin: '2024-12-31' })).toEqual([]);
    expect(erreurs({ typeControle: 'inopine', impotsControles: ['TVA'], periodeDebut: '2024-01-01', periodeFin: '2024-12-31' }).length).toBe(1);
  });
  it('ponctuel : pas d’IBP, un seul impôt, moins d’un exercice', () => {
    expect(erreurs({ typeControle: 'ponctuel', impotsControles: ['IBP'], periodeDebut: '2024-01-01', periodeFin: '2024-06-30' }).length).toBe(1);
    expect(erreurs({ typeControle: 'ponctuel', impotsControles: ['TVA'], periodeDebut: '2024-01-01', periodeFin: '2024-06-30' })).toEqual([]);
  });
  it('vérification générale unique ; contre-vérification exige l’art. 45', () => {
    expect(erreurs({ dejaVerifieGeneral: true }).length).toBe(1);
    expect(erreurs({ typeControle: 'contre' }).length).toBe(1);
    expect(erreurs({ typeControle: 'contre', motifArt45: 'Décision judiciaire n° …' })).toEqual([]);
  });
});
