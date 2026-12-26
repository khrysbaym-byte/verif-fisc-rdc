// Une vérification par erreur corrigée en 9.3.1 (relecture du Guide, des taux et du quiz face au Code des impôts).
import { describe, expect, it } from 'vitest';
import { alerteFerie, echeanceReportee, jourOuvrableSuivant } from './engine/dates';
import { controleDelais } from './engine/controle';
import { FICHES } from './knowledge/guide';
import { TAUX, enVigueur, ECARTS_RESOLUS } from './knowledge/rates';
import { MOTIVATIONS } from './knowledge/motivations';
import { questionsDepuisTaux } from './knowledge/quiz/depuisDonnees';
import * as REDIGEES from './knowledge/quiz/redigees';
import { CALCS } from './features/calcs';
import { PARAM_DEFAUT, taux } from './state/store';
import { MODULE_PV84 } from './engine/plusValues';

const fiche = (id: string) => FICHES.find((f) => f.id === id)!.points.join('\n');
const t = (id: string) => TAUX.find((x) => x.id === id)!;
const calc = (id: string, v: Record<string, unknown>) => CALCS.find((c) => c.id === id)!.calcul(v, PARAM_DEFAUT);
const LETTRES: Record<string, number> = { trois: 3, huit: 8, quinze: 15, vingt: 20, cinq: 5 };

describe('Délais : le Guide, les taux et le quiz disent la même chose', () => {
  it('recours : trois mois devant la Cour administrative d’appel (art. 108)', () => {
    expect(t('proc.recours.juridictionnel').valeur).toBe(3);
    expect(fiche('ctx.recours')).toMatch(/Cour administrative d’appel \(art\. 108.*trois mois/);
    const q = questionsDepuisTaux().find((x) => x.id === 'taux:proc.recours.juridictionnel')! as { choix: string[]; bonne: number };
    expect(q.choix[q.bonne]).toBe('3 mois');
  });
  it.each([
    ['proc.reclamation', 'ctx.reclamation', /déchéance, (\w+) mois/], ['proc.decision', 'ctx.reclamation', /notifiée dans les (\w+) mois/],
    ['proc.recours.juridictionnel', 'ctx.recours', /déchéance, (\w+) mois/], ['proc.amr.paiement', 'rec.amr', /dans les (\w+) jours de la réception/],
    ['proc.miseendemeure', 'rec.amr', /payer sous (\w+) jours/], ['proc.delai.observations', 'proc.contradictoire', /dispose de (\w+) jours/],
    ['proc.delai.avis', 'proc.ordre', /au moins (\w+) jours/], ['proc.report.max', 'proc.ordre', /report de (\w+) jours/],
    ['proc.prescription.recouv', 'proc.rappel', /art\. 73\) : (\w+) ans/],
  ])('%s = %s', (taux, f, re) => {
    const m = fiche(f).match(re);
    expect(m).not.toBeNull();
    expect(LETTRES[m![1]] ?? Number(m![1])).toBe(t(taux).valeur);
  });
  it('dégrèvement : seuils de l’art. 105 bis', () => {
    expect(fiche('ctx.reclamation')).toContain('Directeur Général au-delà de 10 000 000 000 FC');
    expect(ECARTS_RESOLUS.map((e) => e.id)).toEqual(expect.arrayContaining(['ecart.recours', 'ecart.degrevement', 'ecart.reevaluation']));
  });
});

describe('Guide et quiz', () => {
  it('droit de rappel (art. 43) et nouvelle vérification (art. 45)', () => {
    expect(fiche('proc.rappel')).toContain('exercice en cours et quatre années précédentes');
    expect(fiche('ctl.degres')).toContain('inférieure à un exercice fiscal ou s’est limité à un groupe d’opérations');
  });
  it('AMR du 10/03/2012 : la bonne réponse est « Oui, jusqu’au 10 mars 2027 »', () => {
    const q = Object.values(REDIGEES).flat().find((x: any) => x?.id?.includes('cf.prescription')) as any;
    expect(q.choix[q.bonne]).toMatch(/^Oui, jusqu’au 10 mars 2027/);
  });
  it('motivations : nouvelles rédactions ajoutées, anciennes conservées', () => {
    expect(MOTIVATIONS.map((m) => m.id)).toEqual(expect.arrayContaining(['ibp.43bis', 'ibp.43bisA', 'im.nonactifs', 'im.associes', 'ibppe.27', 'ibppe.27.5']));
  });
});

describe('Calculateurs', () => {
  it('IERE minier : 12,5 % pendant dix ans, puis 25 % (art. 244 bis) ; 10 % du cours conservé', () => {
    const iere = (exp: string) => calc('ipr.salarie', { brut: 1_000_000, exp }).resultats!.find((r) => r.l.startsWith('IERE'))!.v;
    expect([iere('exp'), iere('expmin'), iere('expmin11'), iere('expmincours')]).toEqual([250_000, 125_000, 250_000, 100_000]);
  });
  it('défaut de réévaluation : 100 000 FC par jour (2023 à 2025), ancienne amende conservée', () => {
    expect(calc('reeval', { regime: 'astreinte', jours: 12 }).resultats![0].v).toBe(1_200_000);
    expect(calc('reeval', { regime: 'ancien', val: 1_000_000, rec: 'oui' }).resultats![0].v).toBe(40_000);
    expect(enVigueur(t('reeval.astreinte'), '2024-12-31')).toBe(true);
    expect(enVigueur(t('reeval.astreinte'), '2026-12-31')).toBe(false);
    expect(enVigueur(t('reeval.amende'), '2024-12-31')).toBe(false);
  });
});

describe('Jours fériés : avertissement sans déplacer la date', () => {
  it('30/04/2023 (dimanche) → lundi 1er mai, signalé férié, 2 mai à vérifier', () => {
    expect(echeanceReportee('2023-04-30')).toBe('2023-05-01');
    expect(alerteFerie('2023-05-01')).toContain('02/05/2023');
    expect(jourOuvrableSuivant('2023-05-01')).toBe('2023-05-01');
  });
  it('deux fériés qui se suivent : 16 et 17 janvier 2023 → 18 janvier', () => {
    expect(echeanceReportee('2023-01-15')).toBe('2023-01-16');
    expect(alerteFerie('2023-01-16')).toContain('18/01/2023');
  });
  it('retenue sur plus-value d’avril 2027 : 15 mai (samedi) → 17 mai, signalé férié', () => {
    const r = MODULE_PV84.calculer({ prixCession: 1_000_000, prixAcquisition: 500_000 }, { periode: '2027-04', dateControle: '2027-06-01', piecesFournies: new Set(), taux: (id) => taux(PARAM_DEFAUT, id) });
    expect(r.etapes.some((e) => /17 mai est annoncé férié.*18\/05\/2027/.test(e.libelle))).toBe(true);
  });
  it('rien avant 2022, ni le 6 avril 2022, ni un jour ordinaire', () => expect([alerteFerie('2020-05-01'), alerteFerie('2022-04-06'), alerteFerie('2026-04-30'), alerteFerie('')]).toEqual(['', '', '', '']));
  it('le contrôle des délais affiche l’avertissement dans l’étape et le manquement', () => {
    const etapes: any[] = [], manquements: any[] = [], chefs: any[] = [];
    controleDelais({ impot: 'IBP', exercice: '2022', echeance: '2023-04-30', textesEcheance: [], deposee: true, dateDepot: '2023-05-02', apresMiseEnDemeure: false, droitsDus: 100, droitsDeclares: 100, droitsPayes: 100, datePaiement: '', dateRef: '2024-01-01', etapes, manquements, chefs, libelleDroits: 'IBP' });
    expect(etapes.some((e) => /1er mai est annoncé férié/.test(e.libelle))).toBe(true);
    expect(manquements[0].faits).toContain('à vérifier avant de relever un retard');
  });
});

describe('Fabrication iPhone', () => {
  it('aucun fichier ne diffère d’un autre par la seule majuscule (un Mac les confond)', () => {
    const noms = Object.keys(import.meta.glob('./**/*.{ts,tsx,css}')).map((f) => f.toLowerCase().replace(/\.(tsx?|css)$/, (x) => (x === '.css' ? x : '')));
    expect(noms.filter((x, i) => noms.indexOf(x) !== i)).toEqual([]);
  });
});
