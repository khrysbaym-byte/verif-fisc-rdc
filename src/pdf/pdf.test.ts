import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { nouveauDossier, PARAM_DEFAUT, tauxAvis, AGENT_VIDE } from '../state/store';
import { calculerAvis } from '../engine/avis';
import { genererRapportPDF } from './rapport';
import { genererAvisPDF } from './avis';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
const SORTIE: string | undefined = g.process?.env?.PDF_SORTIE;

describe('Génération PDF (rapport NS 101, avis)', () => {
  it('produit un rapport et un avis non vides à partir d’un contrôle IS 2026', async () => {
    const d = { ...nouveauDossier(), nom: 'Société Test', numeroImpot: 'NIF-TEST', ville: 'Kinshasa', typeControle: 'general' as const, periodeDebut: '2026-01-01', periodeFin: '2026-12-31', impotsControles: ['IS'], notification: '2027-09-10' };
    d.controles = { 'IS|2026': { module: 'IS', periode: '2026', maj: '', valeurs: { deposee: true, dateDepot: '2027-04-20', impotDeclare: 22_000_000, caDeclare: 1_000_000_000, resultatComptable: 100_000_000, caComptable: 1_000_000_000, representation: 10_000_000, soldePaye: 22_000_000, datePaiement: '2027-04-20' } } };
    d.chefs = [{ id: 'c1', impot: 'IS', exercice: '2026', libelle: 'Insuffisance IS 2026', faits: 'f', droit: 'd', conclusion: 'c', nature: 'impot', montant: 1_200_000, procedure: 'contradictoire', recidive: false }];
    d.paramsGroupes = { 'IS|2026': { echeance: '2027-04-30' } };
    const agent = { ...AGENT_VIDE, nom: 'AGENT', prenom: 'Test', grade: 'Grade test', matricule: '000', chefBrigade: 'Chef test', brigade: 'B1', service: 'Service test' };
    const rap = await genererRapportPDF(d, PARAM_DEFAUT, agent, { conclusion: 'Conclusion de test.', dateRapport: '2027-09-12' });
    expect(rap.size).toBeGreaterThan(5000);
    const res = calculerAvis(d.chefs, d.paramsGroupes, d.notification, tauxAvis(PARAM_DEFAUT));
    expect(res.groupes[0].principal).toBe(1_200_000);
    const avis = await genererAvisPDF(d, res, 'redressement', PARAM_DEFAUT);
    expect(avis.size).toBeGreaterThan(3000);
    if (SORTIE) {
      const fs = await import(/* @vite-ignore */ 'node:' + 'fs');
      fs.writeFileSync(SORTIE + '/rapport.pdf', new Uint8Array(await rap.arrayBuffer()));
      fs.writeFileSync(SORTIE + '/avis.pdf', new Uint8Array(await avis.arrayBuffer()));
    }
  });
});
