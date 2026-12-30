// Contrôle guidé des retenues et prélèvements mensuels, et de la TVA.
import { r2 } from './num';
import { aideLigneTVA, calculDeclTVA } from './tva';
import { imputationMereFille } from './plusValues';
import { echeanceReportee } from './dates';
import {
  type Module, type Valeurs, type Contexte, type Etape, type Manquement, type ChefPropose, type PieceRequise, type Champ,
  n, s, b, ouiNon, renseigne, lignes, ln, F, P, arrondi150, controleDelais, controlePieces, verdict, manquantes, aujourdhui, echeanceMois, depuisAnnee,
} from './controle';

const DECL = (impot: string): Champ[] => [
  { id: 'deposee', libelle: 'Déclaration souscrite', type: 'bool', groupe: 'declaration', requis: true },
  { id: 'dateDepot', libelle: 'Date de dépôt', type: 'date', groupe: 'declaration' },
  { id: 'apresMiseEnDemeure', libelle: 'Déposée après la mise en demeure ?', type: 'bool', groupe: 'declaration' },
  { id: 'declare', libelle: `${impot} déclaré`, type: 'montant', groupe: 'declaration', requis: true },
  { id: 'paye', libelle: 'Montant payé', type: 'montant', groupe: 'declaration' },
  { id: 'datePaiement', libelle: 'Date de paiement', type: 'date', groupe: 'declaration' },
];

interface Def {
  id: string; impot: string; libelle: string; regime: 'L23053' | 'OL69'; resume: string;
  tauxId: string; textesTaux: string[]; sourcesTaux?: { doc: string; loc?: string; art?: string }[];
  textesEcheance: string[]; libelleBase: string; grossUp?: boolean; arrondi?: boolean; pieces: PieceRequise[]; libelleDroits: string;
  /** Ajout facultatif : champs supplémentaires et ajustement de l'impôt dû (ex. imputation mère-fille, art. 76). */
  /** Ligne de redevances : charges forfaitaires déduites (art. 13, 8° O.-L. 69/009). */ redevance?: string;
  /** Ligne d'information selon la période. */ info?: (periode: string) => Etape | undefined;
  extra?: { champs: Champ[]; ajuster: (v: Valeurs, ctx: Contexte, du: number, etapes: Etape[]) => number };
}

const COLS = (grossUp: boolean, redevance = false) => [
  { id: 'ref', libelle: 'Référence (bénéficiaire / facture)', type: 'texte' as const },
  { id: 'montant', libelle: 'Montant (FC)', type: 'montant' as const },
  ...(grossUp ? [{ id: 'net', libelle: 'Montant payé net (impôt pris en charge par le payeur)', type: 'bool' as const }] : []),
  ...(redevance ? [{ id: 'redevance', libelle: 'Redevance sans justificatif de charges (30 % déduits)', type: 'bool' as const }] : []),
  { id: 'exonere', libelle: 'Exonéré ou non soumis (justifié)', type: 'bool' as const },
];

function moduleRetenue(d: Def): Module {
  const mod: Module = {
    id: d.id, impot: d.impot, libelle: d.libelle, regime: d.regime, periodicite: 'mensuel', resume: d.resume,
    textes: [...d.textesTaux, ...d.textesEcheance, ...(d.regime === 'L23053' ? ['LF25060.35'] : [])],
    champs: [...DECL(d.libelleDroits), { id: 'lignes', libelle: d.libelleBase, type: 'table', groupe: 'comptabilite', requis: true, colonnes: COLS(!!d.grossUp, !!d.redevance) }, ...(d.extra?.champs ?? [])],
    pieces: d.pieces,
    calculer: (v: Valeurs, ctx: Contexte) => {
      const etapes: Etape[] = [];
      const m: Manquement[] = [];
      const chefs: ChefPropose[] = [];
      const t = ctx.taux(d.tauxId);
      let base = 0;
      for (const l of lignes(v, 'lignes')) {
        if (l.exonere === true) { etapes.push({ libelle: `${l.ref || 'Ligne'} : exonérée (justificatif à conserver)`, resultat: 0, unite: 'FC' }); continue; }
        // Part imposable : 70 % pour une redevance sans justificatif de charges, 100 % sinon.
        const part = d.redevance && l.redevance === true ? 1 - ctx.taux(d.redevance) : 1;
        const avant = d.grossUp && l.net === true ? r2(ln(l, 'montant') / (1 - t * part)) : ln(l, 'montant'), brut = r2(avant * part);
        base += brut;
        if (d.redevance) { etapes.push({ libelle: `${l.ref || 'Ligne'} : base`, formule: [l.net === true ? 'impôt pris en charge ajouté au montant (art. 21)' : 'montant brut', part < 1 ? '− 30 % de charges forfaitaires (art. 13, 8°)' : ''].filter(Boolean).join(' '), valeurs: `${F(ln(l, 'montant'))}${l.net === true ? ` → brut ${F(avant)}` : ''}${part < 1 ? ` × ${P(part)}` : ''}`, resultat: brut, unite: 'FC', textes: [...(l.net === true ? ['ICR.21'] : []), ...(part < 1 ? ['ICR.13'] : [])] }); continue; }
        etapes.push({ libelle: `${l.ref || 'Ligne'} : base`, formule: d.grossUp && l.net === true ? 'montant net ÷ (1 − taux) (impôt pris en charge par le payeur)' : 'montant brut', valeurs: d.grossUp && l.net === true ? `${F(ln(l, 'montant'))} ÷ ${P(1 - t)}` : undefined, resultat: brut, unite: 'FC', sources: d.grossUp && l.net === true ? [{ doc: 'ANX1', loc: 'base brute = net / 86 × 100' }] : undefined });
      }
      base = r2(base);
      const info = d.info?.(ctx.periode); if (info) etapes.push(info);
      const brutDu = base * t;
      const du0 = d.arrondi ? arrondi150(brutDu) : r2(brutDu);
      etapes.push({ libelle: `${d.libelleDroits} dû`, formule: `base × ${P(t)}`, valeurs: `${F(base)} × ${P(t)}`, resultat: du0, unite: 'FC', textes: d.arrondi ? [...d.textesTaux, 'L23053.150'] : d.textesTaux, sources: d.sourcesTaux });
      const du = d.extra ? d.extra.ajuster(v, ctx, du0, etapes) : du0;
      controleDelais({
        impot: d.impot, exercice: ctx.periode, echeance: echeanceMois(ctx.periode, 15), textesEcheance: d.textesEcheance, deposee: ouiNon(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
        apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: du, droitsDeclares: n(v, 'declare'), droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'),
        dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: d.libelleDroits, taux: ctx.taux, paiementSaisi: renseigne(v, 'paye'),
      });
      controlePieces(d.pieces, v, ctx, m, etapes);
      const manq = manquantes(mod.champs, v);
      return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [{ libelle: 'Base', montant: base }, { libelle: `${d.libelleDroits} dû`, montant: du }, { libelle: 'Déclaré', montant: n(v, 'declare') }, { libelle: 'Écart', montant: r2(du - n(v, 'declare')) }] };
    },
  };
  return mod;
}

const FACTURES: PieceRequise = { id: 'pnr.factures', libelle: 'Factures des prestataires non-résidents et preuves de paiement', textes: ['L004.52'] };

export const MODULE_PNR = moduleRetenue({
  id: 'PNR', impot: 'PNR', libelle: 'Prélèvement sur les sommes payées aux prestataires non-résidents (14 %)', regime: 'L23053',
  resume: '14 % du montant brut des factures de prestataires non établis en RDC, retenu à la source (art. 144) ; déclaration et paiement au plus tard le 15 du mois qui suit le paiement des factures (art. 22 bis).',
  tauxId: 'pnr.taux', textesTaux: ['L23053.144'], textesEcheance: ['L23052.22bis'], libelleBase: 'Factures payées dans le mois', grossUp: true, arrondi: true, pieces: [FACTURES], libelleDroits: 'Prélèvement non-résidents',
});
export const MODULE_EXPAT = moduleRetenue({
  id: 'EXPAT', impot: 'EXPAT', libelle: 'Prélèvement exceptionnel sur rémunérations des expatriés (25 %)', regime: 'L23053',
  resume: '25 % du montant brut des rémunérations du personnel expatrié (art. 148) ; versement et déclaration dans les 15 jours qui suivent le mois de versement (art. 19).',
  tauxId: 'expat.taux', textesTaux: ['L23053.148'], textesEcheance: ['L23052.19'], libelleBase: 'Rémunérations brutes versées aux expatriés', arrondi: true,
  pieces: [{ id: 'expat.paie', libelle: 'Livre de paie (personnel expatrié)', textes: ['L004.52'] }], libelleDroits: 'Prélèvement expatriés',
});
export const MODULE_RCM = moduleRetenue({
  id: 'IRPP-RCM', impot: 'IRPP', libelle: 'IRPP – retenue sur revenus des capitaux mobiliers (20 %)', regime: 'L23053',
  resume: 'Retenue de 20 % sur les revenus des capitaux mobiliers (art. 120 ; revenus imposables : art. 72 modifié par l’art. 19 LFR n° 26/032), versée au plus tard le 15 du mois qui suit leur versement ou mise à disposition (art. 18 bis). Revenus versés à des non-résidents : module « Prélèvement sur RCM et autres revenus passifs versés à des non-résidents ».',
  tauxId: 'irpp.rcm', textesTaux: ['L23053.120', 'LFR26032.19'], textesEcheance: ['L23052.18bis'], libelleBase: 'Revenus distribués ou mis à disposition dans le mois (montant brut)', arrondi: true,
  pieces: [{ id: 'rcm.pv', libelle: 'Procès-verbal de l’assemblée décidant la distribution', textes: ['L004.52'] },
    { id: 'rcm.filiales', libelle: 'Preuves de l’impôt supporté par les filiales et du registre des titres nominatifs (art. 76)', textes: ['L23053.76'], condition: (v) => n(v, 'mf.impotFiliales') > 0, conditionLibelle: 'imputation mère-fille demandée' }],
  libelleDroits: 'Retenue RCM',
  extra: {
    champs: [
      { id: 'mf.impotFiliales', libelle: 'Mère-fille : impôt supporté par les produits des participations encaissés au cours du même exercice (art. 76)', type: 'montant', groupe: 'controle', textes: ['L23053.76'] },
      { id: 'mf.part', libelle: 'Mère-fille : part du capital de la filiale détenue', type: 'taux', groupe: 'controle', textes: ['L23053.76'] },
      { id: 'mf.siegesRDC', libelle: 'Mère-fille : sièges sociaux de la mère et de la filiale en RDC', type: 'bool', groupe: 'controle', textes: ['L23053.76'] },
      { id: 'mf.memeExercice', libelle: 'Mère-fille : sommes distribuées correspondant aux produits encaissés au cours du même exercice', type: 'bool', groupe: 'controle', textes: ['L23053.76'] },
      { id: 'mf.impotEquivalent', libelle: 'Mère-fille : impôt de la filiale égal à celui qu’elle aurait supporté dans l’État de la mère', type: 'bool', groupe: 'controle', textes: ['L23053.76'] },
      { id: 'mf.nominatifs2ans', libelle: 'Mère-fille : titres restés nominatifs au nom de la mère (ou engagement de conservation de deux ans)', type: 'bool', groupe: 'controle', textes: ['L23053.76'] },
    ],
    ajuster: (v, ctx, du, etapes) => {
      const ifi = n(v, 'mf.impotFiliales');
      if (!(ifi > 0)) return du;
      const seuil = ctx.taux('irpp.mere.part');
      const r = imputationMereFille({ retenueDue: du, impotFiliales: ifi, part: n(v, 'mf.part'), siegesRDC: b(v, 'mf.siegesRDC'), nominatifs2ans: b(v, 'mf.nominatifs2ans'), memeExercice: b(v, 'mf.memeExercice'), impotEquivalent: b(v, 'mf.impotEquivalent') }, seuil);
      const manque = [n(v, 'mf.part') < seuil && `participation ${P(n(v, 'mf.part'))} < ${P(seuil)}`, !b(v, 'mf.siegesRDC') && 'sièges hors RDC', !b(v, 'mf.memeExercice') && 'produits non encaissés au cours du même exercice', !b(v, 'mf.impotEquivalent') && 'impôt de la filiale non équivalent', !b(v, 'mf.nominatifs2ans') && 'titres non nominatifs ou engagement de 2 ans non tenu'].filter(Boolean) as string[];
      etapes.push({ libelle: `Régime mère-fille (art. 76) : ${r.ok ? 'conditions remplies' : 'non applicable – ' + manque.join(' ; ')}`, formule: r.ok ? 'retenue − min(retenue, impôt supporté par les filiales)' : undefined, valeurs: r.ok ? `${F(du)} − min(${F(du)}, ${F(ifi)})` : undefined, resultat: r.solde, unite: 'FC', textes: ['L23053.76'], alerte: !r.ok });
      return r.solde;
    },
  },
});
export const MODULE_RCMNR = moduleRetenue({
  id: 'RCMNR', impot: 'RCMNR', libelle: 'Prélèvement sur RCM et autres revenus passifs versés à des non-résidents (20 %)', regime: 'L23053',
  resume: '20 % du montant brut des revenus de capitaux mobiliers payés ou mis à disposition par une société établie en RDC à des personnes situées à l’étranger (art. 149 bis à 149 quinquies Loi 23/053, LF n° 25/060, depuis le 01/01/2026). Depuis le 07/08/2026, aussi les autres revenus passifs définis à l’art. 149 sexies (redevances, licences, savoir-faire, assistance technique, location d’équipements…). Retenu à la source au paiement ; déclaration et paiement au plus tard le 15 du mois qui suit (art. 22 quater Loi 004/2003, art. 39 LF n° 25/060).',
  tauxId: 'rcmnr.taux', textesTaux: ['LF25060.40-44', 'LFR26032.14-17', 'LFR26032.18'], textesEcheance: ['LF25060.39'], libelleBase: 'Revenus versés ou mis à disposition de non-résidents dans le mois (montant brut)', arrondi: true,
  pieces: [
    { id: 'rcmnr.pv', libelle: 'Décision de distribution, contrats de prêt, de licence ou d’assistance et preuves de paiement', textes: ['L004.52'] },
  ], libelleDroits: 'Prélèvement RCM non-résidents',
});
export const MODULE_PV = moduleRetenue({
  id: 'IRPP-PV', impot: 'IRPP', libelle: 'IRPP – retenue sur plus-values des personnes physiques (20 %)', regime: 'L23053',
  resume: 'Retenue de 20 % (art. 120) versée par le débiteur dans les quinze jours qui suivent le mois de réalisation (art. 18 ter).',
  tauxId: 'irpp.pv', textesTaux: ['L23053.120', 'L23053.84'], textesEcheance: ['L23052.18ter'], libelleBase: 'Plus-values réalisées dans le mois', arrondi: true,
  pieces: [{ id: 'pv.actes', libelle: 'Actes de cession et justificatifs du prix d’acquisition', textes: ['L23053.84'] }], libelleDroits: 'Retenue plus-values',
});
export const MODULE_IBPPE = depuisAnnee(moduleRetenue({
  id: 'IBPPE', impot: 'IBPPE', libelle: 'IBPPE – prestataires non-résidents (14 %, avant 2026)', regime: 'OL69',
  resume: '14 % du brut ; base brute = net ÷ 86 × 100 lorsque l’impôt est supporté par le payeur (annexe 1) ; déclaration au 15 du mois suivant le paiement (art. 22 bis, texte antérieur).',
  tauxId: 'ibppe.taux', textesTaux: ['ICR.83'], sourcesTaux: [{ doc: 'DG', loc: 'lettre n° 0023/2022' }, { doc: 'ANX1' }], textesEcheance: ['L004.22bis'], libelleBase: 'Factures payées dans le mois', grossUp: true,
  pieces: [FACTURES], libelleDroits: 'IBPPE',
}), '2021', 'la déclaration mensuelle au 15 du mois (art. 22 bis) a été créée par la LF n° 20/020 du 28/12/2020 et je n’ai pas lu les règles précédentes.');
export const MODULE_IM = depuisAnnee(moduleRetenue({
  id: 'IM', impot: 'IM', libelle: 'Impôt mobilier (20 %, avant 2026)', regime: 'OL69',
  resume: '20 % des revenus mobiliers payés ou mis à disposition (redevances : après 30 % de charges forfaitaires, à défaut de justificatifs) ; intérêts versés à une société établie en RDC : non soumis (art. 22) ; déclaration dans les 15 jours qui suivent le mois (art. 19 Loi 004/2003).',
  tauxId: 'im.taux', textesTaux: ['ICR.26', 'ICR.13', 'ICR.21', 'ICR.22'], grossUp: true, redevance: 'im.redevance.charges', sourcesTaux: [{ doc: 'SERIE_D', art: 'art. 26 OL 69/009' }], textesEcheance: ['L004.19'], libelleBase: 'Revenus mobiliers payés ou mis à disposition dans le mois',
  info: (p) => (p < '2023' ? { libelle: 'Associés d’une société autre que par actions : avant 2023, le texte lu ne taxe que les parts des associés non actifs, ceux qui ne gèrent pas l’entreprise au quotidien. Les associés actifs s’ajoutent en 2023 (art. 60 L.F. n° 22/071). La L.F. n° 17/005 de 2017 n’a pas été lue', resultat: 'à vérifier', textes: ['ICR.13.2007'] } : undefined),
  pieces: [{ id: 'im.pv', libelle: 'Procès-verbal d’affectation du résultat', textes: ['L004.52'] }], libelleDroits: 'IM',
}), '2020', 'les textes lus (Code des impôts 2023) ne permettent pas de confirmer les règles d’avant 2020.');

// ---------------- TVA mensuelle ----------------
/** Articles 35 (taux) et 38 (facture exigée) de l'O.-L. n° 10/001, dans la rédaction de la période, avant 2026. */
const tva35 = (p: string) => (p < '2022' ? 'TVA.35.2010' : p < '2023' ? 'TVA.35.2022' : 'TVA.35.2023');
const tva38 = (p: string) => (p < '2023' ? 'TVA.38.2010' : 'TVA.38');
const PIECES_TVA: PieceRequise[] = [
  { id: 'tva.ventes', libelle: 'Factures de vente du mois (factures normalisées à partir du 01/01/2026)', textes: ['L23052.23', 'LF25060.24'], pour: (p) => (p < '2026' ? { textes: ['L004.23'] } : {}) },
  { id: 'tva.achats', libelle: 'Factures d’achat justifiant la TVA déduite (fournisseurs identifiables à leur adresse)', textes: ['L004.52', 'LF25060.47'], pour: (p) => (p < '2026' ? { textes: ['L004.52', tva38(p)] } : {}) },
  { id: 'tva.export', libelle: 'Justificatifs des exportations (taux 0 %)', textes: ['LF25060.46'], pour: (p) => (p < '2026' ? { textes: [tva35(p)] } : {}), condition: (v) => n(v, 'ca0') > 0, conditionLibelle: 'exportations déclarées' },
];
const CHAMPS_TVA: Champ[] = [
  ...DECL('TVA à verser').map((c) => (c.id === 'declare' ? { ...c, requis: false, aide: aideLigneTVA('declare') + ' Laissé vide : calculé à partir des lignes déclarées.' } : c)),
  { id: 'b9', libelle: 'TVA collectée déclarée', type: 'montant', groupe: 'declaration', requis: true, aide: aideLigneTVA('b9') },
  { id: 'b5', libelle: 'TVA sur marchés publics à financement extérieur', type: 'montant', groupe: 'declaration', aide: aideLigneTVA('b5') },
  { id: 'd10', libelle: 'TVA due sur prestataires non établis', type: 'montant', groupe: 'declaration', aide: aideLigneTVA('d10') },
  { id: 'g17', libelle: 'TVA déductible déclarée', type: 'montant', groupe: 'declaration', requis: true, aide: aideLigneTVA('g17') },
  { id: 'h18', libelle: 'Régularisations à reverser', type: 'montant', groupe: 'declaration', aide: aideLigneTVA('h18') },
  { id: 'h20', libelle: 'Régularisations en faveur', type: 'montant', groupe: 'declaration', aide: aideLigneTVA('h20') },
  { id: 'i24', libelle: 'Crédit demandé en remboursement / imputé', type: 'montant', groupe: 'declaration', aide: aideLigneTVA('i24') },
  { id: 'caTaxable', libelle: 'Chiffre d’affaires taxable HT du mois au taux normal de 16 % (comptabilité)', type: 'montant', groupe: 'comptabilite', requis: true, aide: 'À partir du 07/08/2026, la base comprend les impôts, droits et taxes, y compris les droits d’accises, hors TVA (art. 28 pt 5, art. 12 LFR n° 26/032).' },
  { id: 'ca8', libelle: 'CA HT au taux réduit de 8 % (produits listés : jusqu’en 2025, puis depuis le 07/08/2026)', type: 'montant', groupe: 'comptabilite', textes: ['TVA.35.2023', 'LFR26032.13'] },
  { id: 'ca5', libelle: 'CA HT au taux réduit de 5 % (billets d’avion nationaux ; ciment depuis le 07/08/2026)', type: 'montant', groupe: 'comptabilite', textes: ['LF25060.46', 'LFR26032.13'] },
  { id: 'ca1', libelle: 'CA HT au taux réduit de 1 % (opérations listées par l’art. 35 en vigueur)', type: 'montant', groupe: 'comptabilite', textes: ['LF25060.46', 'LFR26032.13'] },
  { id: 'ca0', libelle: 'Exportations et opérations assimilées (taux 0 %)', type: 'montant', groupe: 'comptabilite', textes: ['LF25060.46', 'LFR26032.13'] },
  { id: 'deductibleJustifiee', libelle: 'TVA déductible justifiée par des factures (contrôle)', type: 'montant', groupe: 'controle', requis: true },
  { id: 'deductionsIndues', libelle: 'dont déductions refusées (détail en observations)', type: 'montant', groupe: 'controle' },
];
function calculerTVA(v: Valeurs, ctx: Contexte) {
  const etapes: Etape[] = [];
  const m: Manquement[] = [];
  const chefs: ChefPropose[] = [];
  const t = ctx.taux('tva.taux');
  const decl = calculDeclTVA({ b5: n(v, 'b5'), b9: n(v, 'b9'), d10: n(v, 'd10'), g17: n(v, 'g17'), h18: n(v, 'h18'), h20: n(v, 'h20'), i24: n(v, 'i24') });
  etapes.push({ libelle: 'TVA à verser selon la déclaration', formule: 'b9 + d10 + h18 − g17 − h20 − b5', valeurs: `${F(n(v, 'b9'))} + ${F(n(v, 'd10'))} + ${F(n(v, 'h18'))} − ${F(n(v, 'g17'))} − ${F(n(v, 'h20'))} − ${F(n(v, 'b5'))}`, resultat: decl.solde, unite: 'FC', sources: [{ doc: 'FORM_TVA', loc: 'lignes 22 à 28' }] });
  // Taux réduits (art. 35 O.-L. 10/001) : LF n° 25/060 à partir du 01/01/2026, LFR n° 26/032 à partir du 07/08/2026.
  const debut = /^\d{4}-\d{2}$/.test(ctx.periode) ? ctx.periode + '-01' : '';
  const fin = debut ? echeanceMois(ctx.periode, 1) : '';
  const enVigueurPeriode = (du: string) => !debut || fin > du; // en vigueur au moins un jour de la période
  let collectee = r2(n(v, 'caTaxable') * t);
  etapes.push({ libelle: 'TVA collectée au taux normal', formule: `CA HT au taux normal × ${P(t)}`, valeurs: `${F(n(v, 'caTaxable'))} × ${P(t)}`, resultat: collectee, unite: 'FC', sources: [{ doc: 'FORM_TVA' }, { doc: 'CSP' }], textes: debut >= '2026-01-01' ? ['LF25060.46'] : [] });
  // Avant 2026 : 8 % depuis 2022 seulement (17 produits en 2022 ; liste de 2023 et billets d'avion ensuite) et 0 % (exportations).
  const avant26 = !!debut && debut < '2026-01-01';
  const reduits: { champ: string; id: string; du: string; textes: string[] }[] = [
    avant26 ? { champ: 'ca8', id: 'tva.r8.avant', du: '2022-01-01', textes: [tva35(debut)] } : { champ: 'ca8', id: 'tva.r8', du: '2026-08-07', textes: ['LFR26032.13', 'LFR26032.51'] },
    { champ: 'ca5', id: 'tva.r5', du: '2026-01-01', textes: ['LF25060.46', 'LFR26032.13'] },
    { champ: 'ca1', id: 'tva.r1', du: '2026-01-01', textes: ['LF25060.46', 'LFR26032.13'] },
  ];
  for (const r of reduits) {
    const base = n(v, r.champ);
    if (!base) continue;
    const tr = ctx.taux(r.id);
    const tva = r2(base * tr);
    const horsVigueur = !enVigueurPeriode(r.du);
    collectee = r2(collectee + tva);
    etapes.push({ libelle: `TVA collectée au taux réduit de ${P(tr)}` + (horsVigueur ? ` — taux non en vigueur pendant la période (à partir du ${r.du.split('-').reverse().join('/')}) : base à revoir` : ''), formule: `base × ${P(tr)}`, valeurs: `${F(base)} × ${P(tr)}`, resultat: tva, unite: 'FC', textes: r.textes, alerte: horsVigueur });
    if (r.champ === 'ca8' && debut.startsWith('2022')) etapes.push({ libelle: 'En 2022, le taux de 8 % vise 17 produits, sans les billets d’avion : vérifiez que les ventes déclarées sont dans la liste', resultat: 'à vérifier', textes: r.textes });
    if (horsVigueur) m.push({ id: 'tva.taux.' + r.id, gravite: 'majeur', libelle: `Taux réduit de ${P(tr)} appliqué hors de sa période d’application`, faits: `Base déclarée au taux de ${P(tr)} : ${F(base)} pour la période ${ctx.periode}.`, droit: `L’art. 35 de l’O.-L. n° 10/001 ne prévoit ce taux qu’à partir du ${r.du.split('-').reverse().join('/')}.`, textes: r.textes, consequence: `Base à soumettre au taux applicable à la date des opérations (taux normal : ${P(t)}, sauf autre taux réduit justifié).` });
  }
  if (n(v, 'ca0')) etapes.push({ libelle: 'Exportations et opérations assimilées (taux 0 %)', formule: 'base × 0 %', valeurs: `${F(n(v, 'ca0'))} × 0 %`, resultat: 0, unite: 'FC', textes: avant26 ? [tva35(debut)] : ['LF25060.46', 'LFR26032.13'] });
  etapes.push({ libelle: 'TVA collectée reconstituée (total)', resultat: collectee, unite: 'FC', alerte: collectee > n(v, 'b9') + 0.5 });
  // Art. 69 ter (art. 55 LF n° 24/011) : la taxation d'office pour déclaration non déposée fait perdre le droit à déduction de la période.
  const sansDeduction = debut >= '2025-01-01' && ouiNon(v, 'deposee') === false && (ctx.dateControle || aujourdhui()) > echeanceReportee(echeanceMois(ctx.periode, 15));
  const deductible = sansDeduction ? 0 : Math.min(n(v, 'g17'), n(v, 'deductibleJustifiee'));
  if (sansDeduction) etapes.push({ libelle: 'Déclaration non déposée : la taxation d’office fait perdre le droit à déduction de la période (art. 69 ter)', valeurs: `TVA justifiée non admise : ${F(n(v, 'deductibleJustifiee'))}`, resultat: 0, unite: 'FC', textes: ['LF24011.55'], alerte: true });
  else etapes.push({ libelle: 'TVA déductible admise', formule: 'min(déclarée, justifiée)', valeurs: `min(${F(n(v, 'g17'))}, ${F(n(v, 'deductibleJustifiee'))})`, resultat: r2(deductible), unite: 'FC', alerte: deductible + 0.5 < n(v, 'g17') });
  const solde = r2(collectee + n(v, 'd10') + n(v, 'h18') - deductible - n(v, 'h20') - n(v, 'b5'));
  etapes.push({ libelle: 'Solde reconstitué (à verser si positif)', formule: 'collectée + d10 + h18 − déductible admise − h20 − b5', resultat: solde, unite: 'FC' });
  const du = Math.max(0, solde), declare = v.declare !== undefined && v.declare !== '' ? n(v, 'declare') : decl.aVerser;
  // Écart mesuré sur le solde (un crédit déclaré indûment est aussi une insuffisance).
  if (b(v, 'deposee') && decl.solde < 0 && solde - decl.solde > 0.5) etapes.push({ libelle: solde <= 0 ? 'Crédit de TVA déclaré réduit par le contrôle : la réduction du crédit est notifiée, sans TVA à verser pour ce mois' : 'Crédit de TVA déclaré supprimé par le contrôle : la réduction du crédit s’ajoute à la TVA à verser', formule: 'solde reconstitué − solde déclaré', valeurs: `${F(solde)} − (${F(decl.solde)})`, resultat: r2(solde - decl.solde), unite: 'FC', alerte: true });
  const dus = r2(declare + (solde - decl.solde));
  controleDelais({
    impot: 'TVA', exercice: ctx.periode, echeance: echeanceMois(ctx.periode, 15), textesEcheance: debut >= '2026-01-01' ? ['LF25060.48'] : ['TVA.60'], deposee: ouiNon(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: b(v, 'deposee') ? dus : du, droitsDeclares: declare, droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'),
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'TVA', taux: ctx.taux, paiementSaisi: renseigne(v, 'paye'),
  });
  if (collectee > n(v, 'b9') + 0.5) m.push({ id: 'tva.ca', gravite: 'majeur', libelle: 'TVA collectée minorée', faits: `Collectée reconstituée ${F(collectee)} ; déclarée ${F(n(v, 'b9'))}.`, droit: 'Rapprochement du chiffre d’affaires comptable et des bases déclarées (contrôle sur pièces).' + (debut >= '2026-01-01' ? ' Taux applicables : art. 35 O.-L. n° 10/001 (LF n° 25/060, LFR n° 26/032).' : ''), textes: debut >= '2026-01-01' ? ['LF25060.46', 'LFR26032.13'] : [], consequence: `TVA éludée : ${F(collectee - n(v, 'b9'))}` + (n(v, 'ca8') || n(v, 'ca5') || n(v, 'ca1') ? '.' : ` (base correspondante au taux normal : ${F((collectee - n(v, 'b9')) / t)}).`) });
  if (!sansDeduction && deductible + 0.5 < n(v, 'g17')) m.push({ id: 'tva.ded', gravite: 'majeur', libelle: 'TVA déduite non justifiée', faits: `Déduite ${F(n(v, 'g17'))} ; justifiée ${F(n(v, 'deductibleJustifiee'))}.`, droit: (debut && debut < '2026-01-01' ? 'Le droit à déduction suppose une facture ou un document en tenant lieu, délivré par un assujetti et portant son numéro impôt (art. 38 O.-L. n° 10/001 ; art. 23 Loi 004/2003).' : 'Le droit à déduction suppose une facture régulière (art. 23 Loi 004/2003 ; conditions de l’O.-L. n° 10/001, articles non intégrés).') + (debut >= '2026-01-01' ? ' N’est pas déductible la TVA d’une facture émise par une personne introuvable à l’adresse communiquée ou portant une adresse introuvable (art. 42 pt 4, art. 47 LF n° 25/060).' : ''), textes: debut >= '2026-01-01' ? ['LF25060.24', 'LF25060.47'] : debut ? [tva38(debut), 'L004.23'] : ['L23052.23'], consequence: `Déduction à rejeter : ${F(n(v, 'g17') - deductible)}.` });
  controlePieces(PIECES_TVA, v, ctx, m, etapes);
  const manq = manquantes(MODULE_TVA.champs, v);
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [{ libelle: 'Solde reconstitué', montant: solde }, { libelle: 'Solde déclaré', montant: decl.solde }, { libelle: 'Écart', montant: r2(solde - decl.solde) }] };
}
export const MODULE_TVA: Module = {
  id: 'TVA', impot: 'TVA', libelle: 'TVA – déclaration mensuelle', regime: 'commun', periodicite: 'mensuel',
  resume: 'Taux normal 16 % ; avant 2026, 8 % sur des produits listés et les billets d’avion nationaux, 0 % à l’exportation ; depuis 2026, taux réduits et taux zéro (art. 35 O.-L. 10/001) : 1 % et 5 % (LF n° 25/060, à partir du 01/01/2026), puis 8 %, 5 % et 1 % (LFR n° 26/032, à partir du 07/08/2026), 0 % à l’exportation. TVA collectée − TVA déductible justifiée ± régularisations ; déclaration et paiement au plus tard le 15 du mois suivant, même « Néant » (art. 60).',
  textes: ['TVA.60', 'TVA.35.2023', 'LF25060.48', 'LF25060.46', 'LFR26032.13', 'LFR26032.12', 'LF25060.47', 'L23052.23', 'LF25060.24', 'LF24011.52', 'LF24011.53', 'LF24011.54', 'LF24011.55'], champs: CHAMPS_TVA, pieces: PIECES_TVA, calculer: calculerTVA,
};
