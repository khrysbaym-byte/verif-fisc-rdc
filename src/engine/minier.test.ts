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

describe('Contrôle minier – compléments (art. 232, 238, 244 bis, 250-256 CM ; RM 527 bis, 529 bis, 530)', () => {
  const v = {
    devise: 'USD', deposee: true, ca: 0,
    benefAvantPertes: 1_000_000, pertesImputees: 1_200_000,
    pertesMin: [{ annee: 2018, ordinaire: 300_000, differe: 200_000 }, { annee: 2023, ordinaire: 400_000, differe: 100_000 }, { annee: 2021, ordinaire: 500_000, differe: 0 }],
    interetsEtranger: 100_000, empruntProjet: true, tauxEmprunt: 0.08, tauxMoyenPays: 0.06,
    servicesAffilies: 50_000, 's256.qualite': true, 's256.nonLocal': true, 's256.valeur': false,
    cessionTitrePrix: 1_000_000, cessionTitreAffilie: true, cessionTitrePC: 1_500_000, titreAcquisTiers: true, cessionTitreCout: 400_000, cessionTitrePVD: 600_000,
    remExpat: 1_000_000, anneeProjet: 3, impotExpatVerse: 100_000,
    actionsPrix: 2_000_000, actionsValeurReelle: 2_500_000, actionsVNC: 1_000_000, actionsQuotite: 0.4, actionsNominal: 100_000, actionsDroitsPayes: 0,
    superficieHa: 10_000, typeTitre: 'PE', anneeTitre: 5, taxeSuperficiePayee: 6_000,
    importsEquipement: 1_000_000, phaseImport: 'trois', droitsEntreePayes: 20_000,
  };
  const c = { ...ctx('2025'), piecesFournies: new Set([...ctx().piecesFournies, 'min.emprunts', 'min.services', 'min.cession']) };
  const r = MODULE_MINIER.calculer(v, c);
  const et = (l: RegExp) => r.etapes.find((e) => l.test(e.libelle));
  const reint = r.etapes.filter((e) => e.libelle.startsWith('Réintégration : '));
  it('RM 530 : 500 000 (2021) + 400 000 (2023) puis 100 000 d’amortissements différés = 1 000 000 ; 2018 périmé ; excédent 200 000', () => {
    expect(et(/^Imputation : 1\)/)!.resultat).toBe(1_000_000);
    expect(et(/plus de 5 exercices/)!.resultat).toBe(300_000);
    expect(reint.find((e) => /Pertes imputées/.test(e.libelle))!.resultat).toBe(200_000);
    expect(et(/pertes encore imputables/)!.resultat).toBe(200_000);
  });
  it('RM 530 : reprise d’activités → amortissements différés non reportables (900 000 admis, 300 000 réintégrés)', () => {
    const r2 = MODULE_MINIER.calculer({ ...v, repriseActivites: true }, c);
    expect(r2.etapes.find((e) => e.libelle.startsWith('Réintégration : Pertes'))!.resultat).toBe(300_000);
  });
  it('art. 254 : taux 8 % > moyenne 6 % → 100 000 réintégrés (part de l’excédent seul : 25 000, pour information)', () => {
    expect(reint.find((e) => /art\. 254/.test(e.libelle))!.resultat).toBe(100_000);
    expect(et(/excédent de taux/)!.resultat).toBe(25_000);
  });
  it('art. 256 : condition c) non remplie → 50 000 réintégrés', () => {
    expect(reint.find((e) => /art\. 256/.test(e.libelle))!.resultat).toBe(50_000);
  });
  it('art. 253 : max(1 000 000 ; 1 500 000) − 400 000 = 1 100 000 ; déclaré 600 000 → 500 000', () => {
    expect(et(/Plus-value de cession du titre/)!.resultat).toBe(1_100_000);
    expect(reint.find((e) => /titre minier non comprise/.test(e.libelle))!.resultat).toBe(500_000);
  });
  it('IBP indicatif : (200 000 + 100 000 + 50 000 + 500 000) × 30 % = 255 000', () => {
    expect(r.manquements.find((m) => m.id === 'min.reint')!.montantDroits).toBe(255_000);
  });
  it('art. 244 bis : 25 % ÷ 2 = 12,5 % ; 125 000 dus − 100 000 versés = 25 000', () => {
    expect(r.manquements.find((m) => m.id === 'min.expat')!.montantDroits).toBe(25_000);
    const r11 = MODULE_MINIER.calculer({ ...v, anneeProjet: 11 }, c);
    expect(r11.manquements.find((m) => m.id === 'min.expat')!.montantDroits).toBe(150_000);
  });
  it('art. 253 bis / RM 529 bis : (2 500 000 − 1 000 000) × 40 % = 600 000 ; droits RM 527 bis 1 % × 100 000 = 1 000', () => {
    expect(et(/cession d’actions ou de parts sociales du titulaire/)!.resultat).toBe(600_000);
    expect(et(/Droits proportionnels/)!.resultat).toBe(1_000);
    expect(r.manquements.find((m) => m.id === 'min.pv.actions')!.gravite).toBe('information');
  });
  it('art. 238 : 10 000 ha × 0,8 USD = 8 000 (4e année et suivantes) ; art. 232 : 5 % × 1 000 000 = 50 000', () => {
    expect(et(/Taxe de superficie/)!.resultat).toBe(8_000);
    expect(r.manquements.find((m) => m.id === 'min.superficie')).toBeTruthy();
    expect(et(/Droits d’entrée préférentiels/)!.resultat).toBe(50_000);
    const r6 = MODULE_MINIER.calculer({ ...v, anneeTitre: 6 }, c);
    expect(r6.etapes.find((e) => /Droits d’entrée/.test(e.libelle))!.resultat).toBe('droit commun');
  });
  it('option pour le droit commun des pertes : pas de réintégration au titre de RM 530', () => {
    const r2 = MODULE_MINIER.calculer({ ...v, optionDroitCommunPertes: true }, c);
    expect(r2.etapes.some((e) => e.libelle.startsWith('Réintégration : Pertes'))).toBe(false);
  });
  it('tous les nouveaux articles cités existent', () => {
    const ids = new Set([...MODULE_MINIER.textes, ...MODULE_MINIER.champs.flatMap((x) => x.textes ?? []), ...r.manquements.flatMap((m) => m.textes), ...r.etapes.flatMap((e) => e.textes ?? [])]);
    for (const id of ids) expect(texte(id), id).toBeTruthy();
  });
});
