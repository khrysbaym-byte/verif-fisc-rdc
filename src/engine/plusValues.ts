// IRPP sur plus-values des personnes physiques : base de l'art. 84, exonérations de l'art. 83, retenue de 20 % (art. 120).
// Ajout v7 : le module « IRPP-PV » existant (retenue sur une base saisie) est conservé.
import { r2 } from './num';
import {
  type Module, type Valeurs, type Contexte, type Etape, type Manquement, type ChefPropose, type PieceRequise, type Champ,
  n, s, b, F, P, arrondi150, controlePieces, verdict, manquantes, echeanceMois, echeanceReportee, alerteFerie, fr,
} from './controle';

export interface EntreePV {
  prixCession: number; fraisCession?: number; prixAcquisition?: number; acquisInconnue?: boolean; gratuit?: boolean;
  fraisAcquisition?: number; fraisJustifies?: boolean; immobilier?: boolean; travaux?: number; travauxJustifies?: boolean;
}
export interface TauxPV { frais: number; travaux: number; forfait: number }
export interface ResultatPV { cessionNette: number; acquisition: number; frais: number; travaux: number; plusValue: number; forfaitTotal: boolean }

/** Art. 84 : plus-value = prix de cession net de frais − prix d'acquisition majoré (frais 10 %, travaux 15 % à défaut de justification ; 75 % si indéterminable). */
export function basePlusValue(e: EntreePV, t: TauxPV): ResultatPV {
  const cessionNette = r2(e.prixCession - (e.fraisCession ?? 0));
  if (e.acquisInconnue) {
    const acq = r2(e.prixCession * t.forfait);
    return { cessionNette, acquisition: acq, frais: 0, travaux: 0, plusValue: r2(Math.max(0, cessionNette - acq)), forfaitTotal: true };
  }
  const pa = e.prixAcquisition ?? 0;
  const frais = e.fraisJustifies ? (e.fraisAcquisition ?? 0) : e.gratuit ? 0 : pa * t.frais;
  const travaux = !e.immobilier ? 0 : e.travauxJustifies ? (e.travaux ?? 0) : pa * t.travaux;
  const acquisition = r2(pa + frais + travaux);
  return { cessionNette, acquisition, frais: r2(frais), travaux: r2(travaux), plusValue: r2(Math.max(0, cessionNette - acquisition)), forfaitTotal: false };
}

const CHAMPS: Champ[] = [
  { id: 'nature', libelle: 'Nature du bien cédé', type: 'choix', groupe: 'declaration', requis: true, textes: ['L23053.82', 'L23053.83'], options: [
    { v: 'immeuble', l: 'Immeuble (hors résidence principale)' }, { v: 'residence', l: 'Résidence principale (art. 83, 1°)' },
    { v: 'titres', l: 'Titres, parts ou droits' }, { v: 'meubles', l: 'Meubles meublants, appareils ménagers, voiture (art. 83, 2° a)' },
    { v: 'agricole', l: 'Terrain à usage agricole (art. 83, 2° b)' }, { v: 'sinistre', l: 'Indemnité d’assurance après sinistre sur bien personnel (art. 83, 3°)' }, { v: 'autre', l: 'Autre bien ou droit' },
  ] },
  { id: 'prixCession', libelle: 'Prix de cession ou valeur vénale', type: 'montant', groupe: 'declaration', requis: true, textes: ['L23053.84'] },
  { id: 'fraisCession', libelle: 'Frais supportés par le vendeur', type: 'montant', groupe: 'declaration', textes: ['L23053.84'] },
  { id: 'acquisInconnue', libelle: 'Prix d’acquisition impossible à déterminer', type: 'bool', groupe: 'controle', textes: ['L23053.84'] },
  { id: 'prixAcquisition', libelle: 'Prix d’acquisition (ou valeur de l’acte de donation ou de succession)', type: 'montant', groupe: 'declaration', textes: ['L23053.84'] },
  { id: 'gratuit', libelle: 'Bien acquis à titre gratuit (donation, succession)', type: 'bool', groupe: 'declaration', textes: ['L23053.84'] },
  { id: 'fraisJustifies', libelle: 'Frais d’acquisition justifiés', type: 'bool', groupe: 'controle', textes: ['L23053.84'] },
  { id: 'fraisAcquisition', libelle: 'Frais d’acquisition justifiés (montant)', type: 'montant', groupe: 'declaration', textes: ['L23053.84'] },
  { id: 'travauxJustifies', libelle: 'Travaux immobiliers justifiés', type: 'bool', groupe: 'controle', textes: ['L23053.84'] },
  { id: 'travaux', libelle: 'Travaux de construction ou d’amélioration justifiés (montant, non déduits ailleurs)', type: 'montant', groupe: 'declaration', textes: ['L23053.84'] },
  { id: 'retenueDeclaree', libelle: 'Retenue de 20 % déclarée et versée', type: 'montant', groupe: 'declaration', requis: true, textes: ['L23053.120'] },
];
const PIECES: PieceRequise[] = [
  { id: 'pv84.acte', libelle: 'Acte de cession', textes: ['L23053.84'] },
  { id: 'pv84.acquisition', libelle: 'Acte d’acquisition, de donation ou déclaration de succession', textes: ['L23053.84'], condition: (v) => !b(v, 'acquisInconnue'), conditionLibelle: 'prix d’acquisition retenu' },
  { id: 'pv84.factures', libelle: 'Factures des travaux et des frais d’acquisition', textes: ['L23053.84'], condition: (v) => b(v, 'fraisJustifies') || b(v, 'travauxJustifies'), conditionLibelle: 'frais ou travaux justifiés' },
];

export const MODULE_PV84: Module = {
  id: 'IRPP-PV84', impot: 'IRPP', libelle: 'IRPP – plus-value d’un particulier : base (art. 84) et retenue de 20 %', regime: 'L23053', periodicite: 'mensuel',
  resume: 'Exonérations (art. 83) ; plus-value = prix de cession net − prix d’acquisition majoré des frais (justifiés ou 10 %) et, en immobilier, des travaux (justifiés ou 15 %) ; prix indéterminable : 75 % de la valeur de cession (art. 84) ; retenue de 20 % (art. 120).',
  textes: ['L23053.82', 'L23053.83', 'L23053.84', 'L23053.120'],
  champs: CHAMPS, pieces: PIECES,
  calculer: (v: Valeurs, ctx: Contexte) => {
    const etapes: Etape[] = [];
    const m: Manquement[] = [];
    const chefs: ChefPropose[] = [];
    const nat = s(v, 'nature');
    const exo = ['residence', 'meubles', 'agricole', 'sinistre'].includes(nat);
    const t = { frais: ctx.taux('irpp.pv.frais'), travaux: ctx.taux('irpp.pv.travaux'), forfait: ctx.taux('irpp.pv.forfait') };
    let du = 0;
    if (exo) etapes.push({ libelle: 'Plus-value exonérée (art. 83) : vérifier les conditions (durée d’occupation de la résidence principale, bien personnel…)', resultat: 0, unite: 'FC', textes: ['L23053.83'] });
    else {
      const r = basePlusValue({ prixCession: n(v, 'prixCession'), fraisCession: n(v, 'fraisCession'), prixAcquisition: n(v, 'prixAcquisition'), acquisInconnue: b(v, 'acquisInconnue'), gratuit: b(v, 'gratuit'),
        fraisAcquisition: n(v, 'fraisAcquisition'), fraisJustifies: b(v, 'fraisJustifies'), immobilier: nat === 'immeuble', travaux: n(v, 'travaux'), travauxJustifies: b(v, 'travauxJustifies') }, t);
      etapes.push({ libelle: 'Prix de cession net de frais', formule: 'prix de cession − frais du vendeur', valeurs: `${F(n(v, 'prixCession'))} − ${F(n(v, 'fraisCession'))}`, resultat: r.cessionNette, unite: 'FC', textes: ['L23053.84'] });
      if (r.forfaitTotal) etapes.push({ libelle: 'Prix d’acquisition forfaitaire (75 % de la valeur de cession)', formule: 'prix de cession × 75 %', valeurs: `${F(n(v, 'prixCession'))} × ${P(t.forfait)}`, resultat: r.acquisition, unite: 'FC', textes: ['L23053.84'] });
      else {
        etapes.push({ libelle: b(v, 'fraisJustifies') ? 'Frais d’acquisition justifiés' : b(v, 'gratuit') ? 'Frais d’acquisition : pas de forfait pour un bien acquis à titre gratuit' : 'Frais d’acquisition forfaitaires (10 %)', resultat: r.frais, unite: 'FC', textes: ['L23053.84'] });
        if (nat === 'immeuble') etapes.push({ libelle: b(v, 'travauxJustifies') ? 'Travaux justifiés' : 'Travaux forfaitaires (15 % ; ou à dire d’expert au choix du contribuable)', resultat: r.travaux, unite: 'FC', textes: ['L23053.84'] });
        etapes.push({ libelle: 'Prix d’acquisition majoré', formule: 'prix d’acquisition + frais + travaux', valeurs: `${F(n(v, 'prixAcquisition'))} + ${F(r.frais)} + ${F(r.travaux)}`, resultat: r.acquisition, unite: 'FC', textes: ['L23053.84'] });
      }
      if (!r.forfaitTotal) etapes.push({ libelle: 'L’art. 84 parle d’un prix d’acquisition « en monnaie constante ». Je n’ai pas trouvé de texte qui fixe la méthode : le prix saisi n’est pas réévalué, et la plus-value peut être trop élevée pour un achat ancien', resultat: 'à vérifier', textes: ['L23053.84'], alerte: true });
      etapes.push({ libelle: 'Plus-value imposable', formule: 'cession nette − acquisition majorée', resultat: r.plusValue, unite: 'FC', textes: ['L23053.84'] });
      const tx = ctx.taux('irpp.pv');
      du = arrondi150(r.plusValue * tx);
      etapes.push({ libelle: 'Retenue de 20 % due', formule: 'plus-value × 20 %', valeurs: `${F(r.plusValue)} × ${P(tx)}`, resultat: du, unite: 'FC', textes: ['L23053.120', 'L23053.150'] });
    }
    const ferie = alerteFerie(echeanceReportee(echeanceMois(ctx.periode, 15)));
    if (ferie) etapes.push({ libelle: ferie, resultat: 'à vérifier', textes: ['L004.110bis'], alerte: true });
    const ec = r2(du - n(v, 'retenueDeclaree'));
    if (ec > 0.5) {
      m.push({ id: 'pv84.insuff', gravite: 'majeur', libelle: 'Retenue sur plus-value insuffisante', faits: `Due ${F(du)} au plus tard le ${fr(echeanceReportee(echeanceMois(ctx.periode, 15)))} ; déclarée ${F(n(v, 'retenueDeclaree'))}.`, droit: 'Base de l’art. 84 et taux de 20 % (art. 120) ; versement dans les quinze jours suivant le mois de réalisation (art. 18 ter Loi 004/2003).', textes: ['L23053.84', 'L23053.120', 'L23052.18ter'], consequence: `Droits éludés : ${F(ec)}.`, montantDroits: ec, procedure: 'contradictoire' });
      chefs.push({ impot: 'IRPP', exercice: ctx.periode, libelle: `Retenue IRPP sur plus-value ${ctx.periode}`, faits: `Retenue due ${F(du)} ; déclarée ${F(n(v, 'retenueDeclaree'))}.`, droit: 'Art. 84 et 120 Loi n° 23/053.', conclusion: `Supplément de ${F(ec)}.`, montant: ec, procedure: 'contradictoire', echeance: echeanceReportee(echeanceMois(ctx.periode, 15)) });
    }
    controlePieces(PIECES, v, ctx, m, etapes);
    const manq = manquantes(CHAMPS, v);
    return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [{ libelle: 'Retenue due', montant: du }, { libelle: 'Écart', montant: ec }] };
  },
};

/** Art. 76 : imputation de l'impôt supporté par les produits de participations (≥ 25 %, sièges en RDC, titres nominatifs 2 ans) sur la retenue de la société mère. */
export function imputationMereFille(e: { retenueDue: number; impotFiliales: number; part: number; siegesRDC: boolean; nominatifs2ans: boolean; memeExercice: boolean; impotEquivalent?: boolean }, seuil: number) {
  const ok = e.part >= seuil && e.siegesRDC && e.nominatifs2ans && e.memeExercice && e.impotEquivalent !== false;
  const imput = ok ? Math.min(e.retenueDue, e.impotFiliales) : 0;
  return { ok, imputation: r2(imput), solde: r2(e.retenueDue - imput) };
}
