// Contrôle guidé des retenues et prélèvements mensuels, et de la TVA.
import { r2 } from './num';
import { calculDeclTVA } from './tva';
import {
  type Module, type Valeurs, type Contexte, type Etape, type Manquement, type ChefPropose, type PieceRequise, type Champ,
  n, s, b, lignes, ln, F, P, arrondi150, controleDelais, controlePieces, verdict, manquantes, aujourdhui, echeanceMois,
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
}

const COLS = (grossUp: boolean) => [
  { id: 'ref', libelle: 'Référence (bénéficiaire / facture)', type: 'texte' as const },
  { id: 'montant', libelle: 'Montant (FC)', type: 'montant' as const },
  ...(grossUp ? [{ id: 'net', libelle: 'Montant payé net (impôt pris en charge par le payeur)', type: 'bool' as const }] : []),
  { id: 'exonere', libelle: 'Exonéré (justifié)', type: 'bool' as const },
];

function moduleRetenue(d: Def): Module {
  const mod: Module = {
    id: d.id, impot: d.impot, libelle: d.libelle, regime: d.regime, periodicite: 'mensuel', resume: d.resume,
    textes: [...d.textesTaux, ...d.textesEcheance],
    champs: [...DECL(d.libelleDroits), { id: 'lignes', libelle: d.libelleBase, type: 'table', groupe: 'comptabilite', requis: true, colonnes: COLS(!!d.grossUp) }],
    pieces: d.pieces,
    calculer: (v: Valeurs, ctx: Contexte) => {
      const etapes: Etape[] = [];
      const m: Manquement[] = [];
      const chefs: ChefPropose[] = [];
      const t = ctx.taux(d.tauxId);
      let base = 0;
      for (const l of lignes(v, 'lignes')) {
        if (l.exonere === true) { etapes.push({ libelle: `${l.ref || 'Ligne'} : exonérée (justificatif à conserver)`, resultat: 0, unite: 'FC' }); continue; }
        const brut = d.grossUp && l.net === true ? r2(ln(l, 'montant') / (1 - t)) : ln(l, 'montant');
        base += brut;
        etapes.push({ libelle: `${l.ref || 'Ligne'} : base`, formule: d.grossUp && l.net === true ? 'montant net ÷ (1 − taux) (impôt pris en charge par le payeur)' : 'montant brut', valeurs: d.grossUp && l.net === true ? `${F(ln(l, 'montant'))} ÷ ${P(1 - t)}` : undefined, resultat: brut, unite: 'FC', sources: d.grossUp && l.net === true ? [{ doc: 'ANX1', loc: 'base brute = net / 86 × 100' }] : undefined });
      }
      base = r2(base);
      const brutDu = base * t;
      const du = d.arrondi ? arrondi150(brutDu) : r2(brutDu);
      etapes.push({ libelle: `${d.libelleDroits} dû`, formule: `base × ${P(t)}`, valeurs: `${F(base)} × ${P(t)}`, resultat: du, unite: 'FC', textes: d.arrondi ? [...d.textesTaux, 'L23053.150'] : d.textesTaux, sources: d.sourcesTaux });
      controleDelais({
        impot: d.impot, exercice: ctx.periode, echeance: echeanceMois(ctx.periode, 15), textesEcheance: d.textesEcheance, deposee: b(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
        apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: du, droitsDeclares: n(v, 'declare'), droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'),
        dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: d.libelleDroits,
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
  resume: 'Retenue de 20 % sur les revenus des capitaux mobiliers (art. 120), versée au plus tard le 15 du mois qui suit leur versement ou mise à disposition (art. 18 bis).',
  tauxId: 'irpp.rcm', textesTaux: ['L23053.120'], textesEcheance: ['L23052.18bis'], libelleBase: 'Revenus distribués ou mis à disposition dans le mois (montant brut)', arrondi: true,
  pieces: [{ id: 'rcm.pv', libelle: 'Procès-verbal de l’assemblée décidant la distribution', textes: ['L004.52'] }], libelleDroits: 'Retenue RCM',
});
export const MODULE_PV = moduleRetenue({
  id: 'IRPP-PV', impot: 'IRPP', libelle: 'IRPP – retenue sur plus-values des personnes physiques (20 %)', regime: 'L23053',
  resume: 'Retenue de 20 % (art. 120) versée par le débiteur dans les quinze jours qui suivent le mois de réalisation (art. 18 ter).',
  tauxId: 'irpp.pv', textesTaux: ['L23053.120', 'L23053.84'], textesEcheance: ['L23052.18ter'], libelleBase: 'Plus-values réalisées dans le mois', arrondi: true,
  pieces: [{ id: 'pv.actes', libelle: 'Actes de cession et justificatifs du prix d’acquisition', textes: ['L23053.84'] }], libelleDroits: 'Retenue plus-values',
});
export const MODULE_IBPPE = moduleRetenue({
  id: 'IBPPE', impot: 'IBPPE', libelle: 'IBPPE – prestataires non-résidents (14 %, avant 2026)', regime: 'OL69',
  resume: '14 % du brut ; base brute = net ÷ 86 × 100 lorsque l’impôt est supporté par le payeur (annexe 1) ; déclaration au 15 du mois suivant le paiement (art. 22 bis, texte antérieur).',
  tauxId: 'ibppe.taux', textesTaux: [], sourcesTaux: [{ doc: 'DG', loc: 'lettre n° 0023/2022' }, { doc: 'ANX1' }], textesEcheance: ['L004.22bis'], libelleBase: 'Factures payées dans le mois', grossUp: true,
  pieces: [FACTURES], libelleDroits: 'IBPPE',
});
export const MODULE_IM = moduleRetenue({
  id: 'IM', impot: 'IM', libelle: 'Impôt mobilier (20 %, avant 2026)', regime: 'OL69',
  resume: '20 % des revenus mobiliers payés ou mis à disposition ; déclaration dans les 15 jours qui suivent le mois (art. 19 Loi 004/2003).',
  tauxId: 'im.taux', textesTaux: [], sourcesTaux: [{ doc: 'SERIE_D', art: 'art. 26 OL 69/009' }], textesEcheance: ['L004.19'], libelleBase: 'Revenus mobiliers payés ou mis à disposition dans le mois',
  pieces: [{ id: 'im.pv', libelle: 'Procès-verbal d’affectation du résultat', textes: ['L004.52'] }], libelleDroits: 'IM',
});

// ---------------- TVA mensuelle ----------------
const CHAMPS_TVA: Champ[] = [
  ...DECL('TVA à verser (ligne 22)').map((c) => (c.id === 'declare' ? { ...c, requis: false, aide: 'Laissé vide : calculé à partir des lignes déclarées.' } : c)),
  { id: 'b9', libelle: 'TVA collectée déclarée (ligne 9)', type: 'montant', groupe: 'declaration', requis: true },
  { id: 'b5', libelle: 'TVA retenue / imputée à la source (ligne 5)', type: 'montant', groupe: 'declaration' },
  { id: 'd10', libelle: 'TVA due sur prestataires non établis (ligne 10)', type: 'montant', groupe: 'declaration' },
  { id: 'g17', libelle: 'TVA déductible déclarée (ligne 17)', type: 'montant', groupe: 'declaration', requis: true },
  { id: 'h18', libelle: 'Régularisations à reverser (ligne 18)', type: 'montant', groupe: 'declaration' },
  { id: 'h20', libelle: 'Régularisations en faveur (ligne 20)', type: 'montant', groupe: 'declaration' },
  { id: 'i24', libelle: 'Crédit demandé en remboursement / imputé (ligne 24)', type: 'montant', groupe: 'declaration' },
  { id: 'caTaxable', libelle: 'Chiffre d’affaires taxable HT du mois (comptabilité)', type: 'montant', groupe: 'comptabilite', requis: true },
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
  const collectee = r2(n(v, 'caTaxable') * t);
  etapes.push({ libelle: 'TVA collectée reconstituée', formule: `CA taxable HT × ${P(t)}`, valeurs: `${F(n(v, 'caTaxable'))} × ${P(t)}`, resultat: collectee, unite: 'FC', sources: [{ doc: 'FORM_TVA' }, { doc: 'CSP' }], alerte: collectee > n(v, 'b9') + 0.5 });
  const deductible = Math.min(n(v, 'g17'), n(v, 'deductibleJustifiee'));
  etapes.push({ libelle: 'TVA déductible admise', formule: 'min(déclarée, justifiée)', valeurs: `min(${F(n(v, 'g17'))}, ${F(n(v, 'deductibleJustifiee'))})`, resultat: r2(deductible), unite: 'FC', alerte: deductible + 0.5 < n(v, 'g17') });
  const solde = r2(collectee + n(v, 'd10') + n(v, 'h18') - deductible - n(v, 'h20') - n(v, 'b5'));
  etapes.push({ libelle: 'Solde reconstitué (à verser si positif)', formule: 'collectée + d10 + h18 − déductible admise − h20 − b5', resultat: solde, unite: 'FC' });
  const du = Math.max(0, solde), declare = v.declare !== undefined && v.declare !== '' ? n(v, 'declare') : decl.aVerser;
  // Écart mesuré sur le solde (un crédit déclaré indûment est aussi une insuffisance).
  const dus = r2(declare + (solde - decl.solde));
  controleDelais({
    impot: 'TVA', exercice: ctx.periode, echeance: echeanceMois(ctx.periode, 15), textesEcheance: ['TVA.60'], deposee: b(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: b(v, 'deposee') ? dus : du, droitsDeclares: declare, droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'),
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'TVA',
  });
  if (collectee > n(v, 'b9') + 0.5) m.push({ id: 'tva.ca', gravite: 'majeur', libelle: 'TVA collectée minorée', faits: `Collectée reconstituée ${F(collectee)} ; déclarée ${F(n(v, 'b9'))}.`, droit: 'Rapprochement du chiffre d’affaires comptable et des bases déclarées (contrôle sur pièces).', textes: [], consequence: `Base éludée : ${F((collectee - n(v, 'b9')) / t)}.` });
  if (deductible + 0.5 < n(v, 'g17')) m.push({ id: 'tva.ded', gravite: 'majeur', libelle: 'TVA déduite non justifiée', faits: `Déduite ${F(n(v, 'g17'))} ; justifiée ${F(n(v, 'deductibleJustifiee'))}.`, droit: 'Le droit à déduction suppose une facture régulière (art. 23 Loi 004/2003 ; conditions de l’O.-L. n° 10/001, articles non intégrés).', textes: ['L23052.23'], consequence: `Déduction à rejeter : ${F(n(v, 'g17') - deductible)}.` });
  controlePieces([
    { id: 'tva.ventes', libelle: 'Factures de vente du mois', textes: ['L23052.23'] },
    { id: 'tva.achats', libelle: 'Factures d’achat justifiant la TVA déduite', textes: ['L004.52'] },
  ], v, ctx, m, etapes);
  const manq = manquantes(MODULE_TVA.champs, v);
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [{ libelle: 'Solde reconstitué', montant: solde }, { libelle: 'Solde déclaré', montant: decl.solde }, { libelle: 'Écart', montant: r2(solde - decl.solde) }] };
}
export const MODULE_TVA: Module = {
  id: 'TVA', impot: 'TVA', libelle: 'TVA – déclaration mensuelle', regime: 'commun', periodicite: 'mensuel',
  resume: 'Taux général 16 % ; TVA collectée − TVA déductible justifiée ± régularisations ; déclaration et paiement au plus tard le 15 du mois suivant, même « Néant » (art. 60 O.-L. 10/001). Taux réduits de la LFR 26/032 non intégrés (texte non lu).',
  textes: ['TVA.60', 'L23052.23'], champs: CHAMPS_TVA, pieces: [], calculer: calculerTVA,
};
