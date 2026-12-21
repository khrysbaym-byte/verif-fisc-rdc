// Contrôle guidé IRPP (Loi 23/053) et IPR (OL 69/009, exercices antérieurs à 2026).
import { BAREME_ANNUEL } from '../knowledge/rates';
import { impotProgressif, liquiderSalaire } from './ipr';
import { r2 } from './num';
import {
  type Module, type Valeurs, type Contexte, type Etape, type Manquement, type ChefPropose, type PieceRequise,
  n, s, b, lignes, ln, F, P, arrondi150, controleDelais, controlePieces, verdict, manquantes, aujourdhui, echeanceMois,
} from './controle';

const DECL = (impot: string) => [
  { id: 'deposee', libelle: 'Déclaration souscrite', type: 'bool' as const, groupe: 'declaration' as const, requis: true },
  { id: 'dateDepot', libelle: 'Date de dépôt', type: 'date' as const, groupe: 'declaration' as const },
  { id: 'apresMiseEnDemeure', libelle: 'Déposée après la mise en demeure ?', type: 'bool' as const, groupe: 'declaration' as const },
  { id: 'declare', libelle: `${impot} déclaré`, type: 'montant' as const, groupe: 'declaration' as const, requis: true },
  { id: 'paye', libelle: 'Montant payé', type: 'montant' as const, groupe: 'declaration' as const },
  { id: 'datePaiement', libelle: 'Date de paiement', type: 'date' as const, groupe: 'declaration' as const },
];

export interface ResultatIRPP { R: number; impot118: number; plafonne: boolean; reduction: number; impot: number }
/**
 * IRPP annuel (art. 118 et 123 Loi 23/053) : revenu net global arrondi au millier inférieur, barème progressif,
 * plafond de 30 % du revenu imposable, réduction de 2 % par personne à charge (max. 9) non accordée sur l'impôt
 * afférent à la partie du revenu qui excède la 3e tranche.
 */
export function irppAnnuel(revenuNet: number, personnes: number, t = { plafond: 0.3, famille: 0.02, max: 9 }): ResultatIRPP {
  const R = Math.max(0, Math.floor(revenuNet / 1000) * 1000);
  const bareme = impotProgressif(R, BAREME_ANNUEL);
  const plafond = R * t.plafond;
  const plafonne = bareme > plafond;
  const impot118 = plafonne ? plafond : bareme;
  const limite3 = BAREME_ANNUEL[2].a ?? Infinity;
  const impotJusqu3 = Math.min(impot118, impotProgressif(Math.min(R, limite3), BAREME_ANNUEL));
  const nb = Math.min(Math.max(0, Math.floor(personnes)), t.max);
  const reduction = impotJusqu3 * t.famille * nb;
  return { R, impot118: r2(impot118), plafonne, reduction: r2(reduction), impot: r2(impot118 - reduction) };
}

// ---------------- IRPP retenu sur salaires (mensuel) ----------------
const COLS_SAL = [
  { id: 'ref', libelle: 'Salarié (référence, pas de nom requis)', type: 'texte' as const },
  { id: 'brut', libelle: 'Rémunération brute imposable du mois (hors logement)', type: 'montant' as const },
  { id: 'logement', libelle: 'Avantage / indemnité logement', type: 'montant' as const },
  { id: 'transportExcedent', libelle: 'Transport au-delà du tarif exonéré', type: 'montant' as const },
  { id: 'cotisations', libelle: 'Retenues déductibles (cotisations sociales, art. 71)', type: 'montant' as const },
  { id: 'personnes', libelle: 'Personnes à charge', type: 'nombre' as const },
  { id: 'retenu', libelle: 'IRPP retenu et déclaré', type: 'montant' as const },
];

function calculerSalaires(v: Valeurs, ctx: Contexte) {
  const etapes: Etape[] = [];
  const m: Manquement[] = [];
  const chefs: ChefPropose[] = [];
  const t = { plafond: ctx.taux('ipr.plafond'), famille: ctx.taux('irpp.famille'), max: ctx.taux('irpp.famille.max') };
  etapes.push({ libelle: 'Méthode', resultat: 'Revenu net du mois × 12, barème annuel (art. 118), réduction familiale (art. 123), puis ÷ 12. Équivaut au barème ÷ 12 de l’exercice série C ; les modalités d’application de la retenue mensuelle (texte d’application) n’ont pas été lues.', textes: ['L23053.119', 'L23053.118', 'L23053.123'] });
  let total = 0, retenu = 0;
  for (const l of lignes(v, 'salaries')) {
    const brut = ln(l, 'brut');
    const logImp = Math.max(0, ln(l, 'logement') - brut * ctx.taux('ipr.logement'));
    const net = brut + logImp + ln(l, 'transportExcedent') - ln(l, 'cotisations');
    const r = irppAnnuel(net * 12, ln(l, 'personnes'), t);
    const mensuel = arrondi150(r.impot / 12);
    total += mensuel; retenu += ln(l, 'retenu');
    etapes.push({
      libelle: `${l.ref || 'Salarié'} : IRPP du mois`, formule: 'net = brut + logement au-delà de 30 % + excédent transport − retenues ; IRPP = [barème(net×12 arrondi) plafonné à 30 % − réduction] ÷ 12',
      valeurs: `net ${F(net)} (logement imposable ${F(logImp)}) ; annuel arrondi ${F(r.R)} ; impôt art. 118 ${F(r.impot118)}${r.plafonne ? ' (plafond 30 %)' : ''} ; réduction ${F(r.reduction)} ; retenu ${F(ln(l, 'retenu'))}`,
      resultat: mensuel, unite: 'FC', textes: ['L23053.69', 'L23053.70', 'L23053.118', 'L23053.123', 'L23053.150'], alerte: mensuel > ln(l, 'retenu') + 0.5,
    });
  }
  total = r2(total);
  etapes.push({ libelle: 'IRPP dû sur les salaires du mois', resultat: total, unite: 'FC' });
  const declare = n(v, 'declare') || retenu;
  controleDelais({
    impot: 'IRPP', exercice: ctx.periode, echeance: echeanceMois(ctx.periode, 15), textesEcheance: ['L23052.18'], deposee: b(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: total, droitsDeclares: declare, droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'),
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'IRPP retenu',
  });
  controlePieces(PIECES_SAL, v, ctx, m, etapes);
  const manq = manquantes(MODULE_IRPP_SAL.champs, v);
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [{ libelle: 'IRPP dû', montant: total }, { libelle: 'IRPP déclaré', montant: declare }, { libelle: 'Écart', montant: r2(total - declare) }] };
}
const PIECES_SAL: PieceRequise[] = [
  { id: 'sal.livre', libelle: 'Livre de paie / journal des salaires du mois', textes: ['L004.52'] },
  { id: 'sal.dmu', libelle: 'Déclaration mensuelle de retenue (même « Néant »)', textes: ['L23052.18'] },
];
export const MODULE_IRPP_SAL: Module = {
  id: 'IRPP-SAL', impot: 'IRPP', libelle: 'IRPP – retenue à la source sur salaires (mensuel)', regime: 'L23053', periodicite: 'mensuel',
  resume: 'Retenue mensuelle par l’employeur (art. 119) sur le revenu net (art. 70-71), barème (art. 118), réduction familiale (art. 123) ; versement et déclaration au plus tard le 15 du mois suivant (art. 18).',
  textes: ['L23053.69', 'L23053.70', 'L23053.118', 'L23053.119', 'L23053.123', 'L23052.18'],
  champs: [...DECL('IRPP retenu'), { id: 'salaries', libelle: 'Salariés du mois (une ligne par salarié)', type: 'table', groupe: 'comptabilite', requis: true, colonnes: COLS_SAL }],
  pieces: PIECES_SAL, calculer: calculerSalaires,
};

// ---------------- IPR (OL 69/009, avant 2026) ----------------
const COLS_IPR = COLS_SAL.filter((c) => c.id !== 'cotisations' && c.id !== 'personnes');
function calculerIPR(v: Valeurs, ctx: Contexte) {
  const etapes: Etape[] = [];
  const m: Manquement[] = [];
  const chefs: ChefPropose[] = [];
  const p = { qpo: ctx.taux('ipr.qpo'), plafond: ctx.taux('ipr.plafond'), iere: ctx.taux('iere.taux') };
  let total = 0, retenu = 0;
  for (const l of lignes(v, 'salaries')) {
    const r = liquiderSalaire({ brutImposable: ln(l, 'brut'), logement: ln(l, 'logement'), transportExcedent: ln(l, 'transportExcedent') }, p);
    total += r.ipr.impot; retenu += ln(l, 'retenu');
    etapes.push({ libelle: `${l.ref || 'Salarié'} : IPR du mois`, formule: 'base = brut + excédent logement (30 %) + excédent transport − QPO ; IPR = barème mensuel plafonné à 30 %', valeurs: `brut retenu ${F(r.brutRetenu)} ; QPO ${F(r.qpo)} ; base ${F(r.baseIPR)} ; retenu ${F(ln(l, 'retenu'))}`, resultat: r.ipr.impot, unite: 'FC', sources: [{ doc: 'SP1', loc: 'chap. 3' }, { doc: 'SERIE_C', loc: 'onglet BAREME IPR' }], alerte: r.ipr.impot > ln(l, 'retenu') + 0.5 });
  }
  total = r2(total);
  const declare = n(v, 'declare') || retenu;
  controleDelais({
    impot: 'IPR', exercice: ctx.periode, echeance: echeanceMois(ctx.periode, 15), textesEcheance: ['L004.17'], deposee: b(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: total, droitsDeclares: declare, droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'),
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'IPR',
  });
  controlePieces(PIECES_IPR(ctx.periode), v, ctx, m, etapes);
  const manq = manquantes(MODULE_IPR.champs, v);
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [{ libelle: 'IPR dû', montant: total }, { libelle: 'IPR déclaré', montant: declare }, { libelle: 'Écart', montant: r2(total - declare) }] };
}
const PIECES_IPR = (periode: string): PieceRequise[] => [
  { id: 'ipr.livre', libelle: 'Livre de paie du mois', textes: ['L004.52'] },
  ...(periode.endsWith('-12') ? [
    { id: 'ipr.etat', libelle: 'État récapitulatif annuel des éléments imposables', textes: ['L004.18'], sanction: 'Amende de 1 000 000 FC (art. 93).' },
    { id: 'ipr.releve', libelle: 'Relevé nominatif des fiches individuelles', textes: ['L004.18'], sanction: 'Amende de 500 000 FC (art. 93).' },
    { id: 'ipr.fiches', libelle: 'Fiches individuelles des rémunérés', textes: ['L004.18'], sanction: 'Amende de 25 000 FC par fiche (art. 93).' },
  ] : []),
];
export const MODULE_IPR: Module = {
  id: 'IPR', impot: 'IPR', libelle: 'IPR – impôt professionnel sur les rémunérations (avant 2026)', regime: 'OL69', periodicite: 'mensuel',
  resume: 'Base = brut + avantages imposables − QPO CNSS ; barème mensuel, plafond 30 % ; déclaration dans les 15 jours du mois suivant (art. 17 Loi 004/2003, texte antérieur).',
  textes: ['L004.17', 'L004.18', 'L004.93'],
  champs: [...DECL('IPR'), { id: 'salaries', libelle: 'Salariés du mois', type: 'table', groupe: 'comptabilite', requis: true, colonnes: COLS_IPR }],
  pieces: PIECES_IPR(''), calculer: calculerIPR,
};

// ---------------- IRPP : petites entreprises (forfait) et micro-entreprises ----------------
function calculerPE(v: Valeurs, ctx: Contexte) {
  const etapes: Etape[] = [];
  const m: Manquement[] = [];
  const chefs: ChefPropose[] = [];
  const an = Number(ctx.periode.slice(0, 4));
  const ca = n(v, 'ca');
  const micro = ctx.taux('seuil.micro'), pe = ctx.taux('seuil.pe');
  etapes.push({ libelle: 'Chiffre d’affaires HT de l’année', resultat: ca, unite: 'FC' });
  etapes.push({ libelle: 'Régime selon le CA', formule: `micro ≤ ${F(micro)} < petite entreprise ≤ ${F(pe)} < réel`, resultat: ca <= micro ? 'Micro-entreprise' : ca <= pe ? 'Petite entreprise' : 'Régime réel', textes: ['L23053.107', 'L23053.109', 'L23053.112'] });
  if (ca > pe) m.push({ id: 'regime', gravite: 'majeur', libelle: 'Chiffre d’affaires supérieur au seuil des petites entreprises', faits: `CA ${F(ca)} > ${F(pe)}.`, droit: 'Au-delà de 300 000 000 FC, le régime réel s’applique (art. 112).', textes: ['L23053.112', 'L23053.113'], consequence: 'Le bénéfice relève du régime réel : contrôle à reprendre au régime réel (BIC) avec acomptes.' });
  if (ca <= micro && ca > 0) m.push({ id: 'micro', gravite: 'information', libelle: 'CA dans la limite des micro-entreprises', faits: `CA ${F(ca)} ≤ ${F(micro)}.`, droit: 'Art. 107 ; passage au régime inférieur après 2 années consécutives sous le seuil (art. 113).', textes: ['L23053.107', 'L23053.113'], consequence: 'Vérifier les deux années précédentes.' });
  const tx = s(v, 'activite') === 'service' ? ctx.taux('irpp.pe.service') : ctx.taux('irpp.pe.vente');
  const impot = arrondi150(ca * tx);
  etapes.push({ libelle: 'IRPP forfaitaire', formule: `CA × ${P(tx)} (${s(v, 'activite') === 'service' ? 'prestations de services' : 'vente'})`, valeurs: `${F(ca)} × ${P(tx)}`, resultat: impot, unite: 'FC', textes: ['L23053.127', 'L23053.150'] });
  const q1 = r2(impot * ctx.taux('irpp.pe.quotite1'));
  etapes.push({ libelle: '1re quotité (60 %) au plus tard le 31 janvier, avec la déclaration', resultat: q1, unite: 'FC', textes: ['L23052.57quater'] });
  etapes.push({ libelle: '2e quotité (40 %) au plus tard le 30 avril', resultat: r2(impot - q1), unite: 'FC', textes: ['L23052.57quater'] });
  controleDelais({
    impot: 'IRPP', exercice: String(an), echeance: `${an + 1}-01-31`, textesEcheance: ['L23052.57quater'], deposee: b(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    // paiement contrôlé par quotité ci-dessous (60 % au 31 janvier, 40 % au 30 avril)
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: impot, droitsDeclares: n(v, 'declare'), droitsPayes: n(v, 'declare'), datePaiement: '',
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'IRPP forfaitaire',
  });
  const decl = n(v, 'declare');
  const dq1 = r2(decl * ctx.taux('irpp.pe.quotite1'));
  const p1 = n(v, 'paye1'), p2 = n(v, 'paye2');
  const ref = ctx.dateControle || aujourdhui();
  if (decl > 0 && (p1 + 0.5 < dq1 || (s(v, 'datePaiement1') && s(v, 'datePaiement1') > `${an + 1}-01-31`))) m.push({ id: 'q1', gravite: 'majeur', libelle: '1re quotité (60 %) non payée ou tardive', faits: `1re quotité due ${F(dq1)} au 31/01/${an + 1} ; payé ${F(p1)}${s(v, 'datePaiement1') ? ' le ' + s(v, 'datePaiement1') : ''}.`, droit: 'Art. 57 quater Loi 004/2003 ; majoration de 2 % par mois de retard, tout mois commencé compté (art. 91).', textes: ['L23052.57quater', 'L004.91'], consequence: 'Majoration de recouvrement à calculer sur le montant payé en retard.' });
  if (decl > 0 && ref > `${an + 1}-04-30` && (p1 + p2 + 0.5 < decl || (s(v, 'datePaiement2') && s(v, 'datePaiement2') > `${an + 1}-04-30`))) m.push({ id: 'q2', gravite: 'majeur', libelle: '2e quotité (40 %) non payée ou tardive', faits: `Solde dû ${F(decl - dq1)} au 30/04/${an + 1} ; payé ${F(p2)}${s(v, 'datePaiement2') ? ' le ' + s(v, 'datePaiement2') : ''}.`, droit: 'Art. 57 quater Loi 004/2003 ; art. 91.', textes: ['L23052.57quater', 'L004.91'], consequence: 'Majoration de 2 % par mois de retard.' });
  const manq = manquantes(MODULE_IRPP_PE.champs, v);
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [{ libelle: 'IRPP forfaitaire dû', montant: impot }, { libelle: 'Déclaré', montant: n(v, 'declare') }] };
}
export const MODULE_IRPP_PE: Module = {
  id: 'IRPP-PE', impot: 'IRPP', libelle: 'IRPP – petite entreprise (forfait 1 % / 2 % du CA)', regime: 'L23053', periodicite: 'annuel',
  resume: 'CA HT de 25 000 001 à 300 000 000 FC (art. 109) ; 1 % (vente) ou 2 % (services) selon l’activité principale (art. 127) ; 60 % au 31 janvier, 40 % au 30 avril (art. 57 quater).',
  textes: ['L23053.107', 'L23053.109', 'L23053.127', 'L23052.57quater'],
  champs: [
    ...DECL('IRPP').filter((c) => c.id !== 'paye' && c.id !== 'datePaiement'),
    { id: 'paye1', libelle: '1re quotité payée', type: 'montant', groupe: 'declaration' },
    { id: 'datePaiement1', libelle: 'Date de paiement de la 1re quotité', type: 'date', groupe: 'declaration' },
    { id: 'paye2', libelle: '2e quotité payée', type: 'montant', groupe: 'declaration' },
    { id: 'datePaiement2', libelle: 'Date de paiement de la 2e quotité', type: 'date', groupe: 'declaration' },
    { id: 'ca', libelle: 'Chiffre d’affaires HT de l’année (cumul vente + services si les deux activités sont exercées)', type: 'montant', groupe: 'comptabilite', requis: true, aide: 'Activités concomitantes : 1 % ou 2 % du cumul des chiffres d’affaires selon l’activité principale (Notions essentielles IS-IRPP, DGI, p. 6).' },
    { id: 'activite', libelle: 'Activité principale', type: 'choix', groupe: 'comptabilite', requis: true, options: [{ v: 'vente', l: 'Vente (1 %)' }, { v: 'service', l: 'Prestations de services (2 %)' }] },
  ],
  pieces: [], calculer: calculerPE,
};

function calculerMicro(v: Valeurs, ctx: Contexte) {
  const etapes: Etape[] = [];
  const m: Manquement[] = [];
  const chefs: ChefPropose[] = [];
  const an = Number(ctx.periode.slice(0, 4));
  const ca = n(v, 'ca');
  if (ca > ctx.taux('seuil.micro')) m.push({ id: 'regime', gravite: 'majeur', libelle: 'CA supérieur au seuil des micro-entreprises', faits: `CA ${F(ca)} > ${F(ctx.taux('seuil.micro'))}.`, droit: 'Art. 107 et 109.', textes: ['L23053.107', 'L23053.109'], consequence: 'Le contribuable relève au moins du régime des petites entreprises.' });
  const usd = ctx.taux('irpp.micro');
  const du = r2(usd * n(v, 'change'));
  etapes.push({ libelle: 'Forfait micro-entreprise (équivalent en FC)', formule: 'forfait USD × taux de change', valeurs: `${usd} USD × ${n(v, 'change')}`, resultat: du, unite: 'FC', textes: ['L23053.128'], sources: [{ doc: 'ISIRPP' }] });
  controleDelais({
    impot: 'IRPP', exercice: String(an), echeance: `${an + 1}-04-30`, textesEcheance: [], deposee: b(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: du, droitsDeclares: n(v, 'declare'), droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'),
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'Forfait IRPP',
  });
  const manq = manquantes(MODULE_IRPP_MICRO.champs, v);
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [{ libelle: 'Forfait dû', montant: du }] };
}
export const MODULE_IRPP_MICRO: Module = {
  id: 'IRPP-MICRO', impot: 'IRPP', libelle: 'IRPP – micro-entreprise (forfait)', regime: 'L23053', periodicite: 'annuel',
  resume: 'CA HT ≤ 25 000 000 FC (art. 107) ; forfait fixé par arrêté (art. 128) : 30 USD selon le document DGI, payable au 30 avril.',
  textes: ['L23053.107', 'L23053.128'],
  champs: [
    ...DECL('Forfait'),
    { id: 'ca', libelle: 'Chiffre d’affaires HT de l’année', type: 'montant', groupe: 'comptabilite', requis: true },
    { id: 'change', libelle: 'Taux de change USD → FC retenu', type: 'nombre', groupe: 'controle', requis: true, aide: 'Taux officiel à la date d’exigibilité (à saisir).' },
  ],
  pieces: [], calculer: calculerMicro,
};
