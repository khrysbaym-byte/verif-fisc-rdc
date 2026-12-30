// Contrôle guidé IRPP (Loi 23/053) et IPR (OL 69/009, exercices antérieurs à 2026).
import { BAREME_ANNUEL, baremeAu, type Tranche } from '../knowledge/rates';
import { arrondi88, impotProgressif, iprMois, liquiderSalaire } from './ipr';
import { r2 } from './num';
import {
  type Module, type Valeurs, type Contexte, type Etape, type Manquement, type ChefPropose, type PieceRequise, type Colonne, type Ligne,
  n, s, b, ouiNon, renseigne, lignes, ln, F, P, arrondi150, controleDelais, controlePieces, verdict, manquantes, aujourdhui, echeanceMois, echeanceReportee, alerteFerie, fr, depuisAnnee,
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
export function irppAnnuel(revenuNet: number, personnes: number, t = { plafond: 0.3, famille: 0.02, max: 9 }, tranches: Tranche[] = BAREME_ANNUEL): ResultatIRPP {
  // r2 : un revenu calculé à 12 999 999,9999 pour cause de virgule flottante reste 13 000 000
  const R = Math.max(0, Math.floor(r2(revenuNet) / 1000) * 1000);
  const bareme = impotProgressif(R, tranches);
  const plafond = R * t.plafond;
  const plafonne = bareme > plafond;
  const impot118 = plafonne ? plafond : bareme;
  const limite3 = tranches[2].a ?? Infinity;
  const impotJusqu3 = Math.min(impot118, impotProgressif(Math.min(R, limite3), tranches));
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
  { id: 'personnes', libelle: 'Personnes à charge (0 si aucune)', type: 'nombre' as const },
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
    const r = irppAnnuel(net * 12, ln(l, 'personnes'), t, baremeAu(ctx.periode));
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
  const declare = renseigne(v, 'declare') ? n(v, 'declare') : r2(retenu); // un 0 déclaré est un 0, pas un champ vide
  const sans = sansPersonnes(v), bloque = sans.length && total > declare + 0.5 ? `Personnes à charge à saisir (${sans.slice(0, 5).join(', ')}${sans.length > 5 ? '…' : ''})` : '';
  controleDelais({
    bloque, impot: 'IRPP', exercice: ctx.periode, echeance: echeanceMois(ctx.periode, 15), textesEcheance: ['L23052.18'], deposee: ouiNon(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: total, droitsDeclares: declare, droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'),
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'IRPP retenu', taux: ctx.taux, paiementSaisi: renseigne(v, 'paye'),
  });
  controlePieces(PIECES_SAL, v, ctx, m, etapes);
  const manq = [...manquantes(MODULE_IRPP_SAL.champs, v), ...(bloque ? [bloque] : [])];
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq, { bloque: !!bloque }), chefs, synthese: [{ libelle: 'IRPP dû', montant: total }, { libelle: 'IRPP déclaré', montant: declare }, { libelle: 'Écart', montant: r2(total - declare) }] };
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
const COLS_IPR = COLS_SAL.map((c) => (c.id === 'cotisations' ? { ...c, libelle: 'Cotisation de pension retenue (vide : 5 % du brut)' }
  : c.id === 'personnes' ? { ...c, libelle: 'Personnes à charge au 1er janvier (0 si aucune)' } : c.id === 'retenu' ? { ...c, libelle: 'IPR retenu et déclaré' } : c)) as Colonne[];
COLS_IPR.push({ id: 'nature', libelle: 'Type de paiement (vide : salaire)', type: 'choix', options: [{ v: 'salaire', l: 'Salaire (barème)' }, { v: 'occasionnel', l: 'Travail occasionnel (15 %)' }, { v: 'fin', l: 'Fin de contrat ou de carrière (10 %)' }] });
/** Sommes imposées à un taux fixe, hors barème : art. 87 (occasionnel) et art. 86 (fin de contrat ou de carrière). */
const TAUX_FIXE: Record<string, { id: string; texte: string; nom: string }> = { occasionnel: { id: 'ipr.occasionnel', texte: 'ICR.87', nom: 'personnel occasionnel' }, fin: { id: 'ipr.fincontrat', texte: 'ICR.86', nom: 'indemnité de fin de contrat ou de carrière' } };
const tauxFixe = (l: Ligne) => TAUX_FIXE[String(l.nature ?? '')];
const sansPersonnes = (v: Valeurs) => lignes(v, 'salaries').filter((l) => !tauxFixe(l) && ln(l, 'brut') > 0 && typeof l.personnes !== 'number').map((l, i) => String(l.ref || `ligne ${i + 1}`));
function calculerIPR(v: Valeurs, ctx: Contexte) {
  const etapes: Etape[] = [];
  const m: Manquement[] = [];
  const chefs: ChefPropose[] = [];
  const an = ctx.periode.slice(0, 4), mois = Number(ctx.periode.slice(5, 7)), forfait = s(v, 'employeur'); // '' ou 'bareme' : droit commun
  let total = 0, retenu = 0, bloque = '';
  const tous = lignes(v, 'salaries'), ls = tous.filter((l) => !tauxFixe(l));
  for (const l of tous) retenu += ln(l, 'retenu');
  const declare = renseigne(v, 'declare') ? n(v, 'declare') : r2(retenu); // un 0 déclaré est un 0, pas un champ vide
  if (forfait === 'micro' || forfait === 'domestique') {
    const usd = ctx.taux(forfait === 'micro' ? 'ipr.micro' : 'ipr.domestique'), nb = ls.length, ch = n(v, 'change');
    const qui = forfait === 'micro' ? 'salarié de micro-entreprise' : 'salarié domestique', textes = ['ICR.84', 'AM020.1'];
    if (mois % 3 !== 0) etapes.push({ libelle: `Forfait par ${qui} payé par trimestre : rien n’est dû pour ce mois. Faites le contrôle sur mars, juin, septembre ou décembre`, resultat: 0, unite: 'FC', textes });
    else {
      total = r2((nb * usd) / 4 * ch);
      if (!(ch > 0)) bloque = 'Taux de change à saisir';
      etapes.push({ libelle: `Forfait du trimestre : ${usd} USD par an et par ${qui}`, formule: 'salariés × forfait annuel ÷ 4 × taux de change', valeurs: `${nb} × ${usd} ÷ 4 × ${ch}`, resultat: total, unite: 'FC', textes });
    }
  } else {
    const p = { qpo: ctx.taux('ipr.qpo'), plafond: ctx.taux('ipr.plafond'), iere: 0 };
    const t = { plafond: p.plafond, famille: ctx.taux('ipr.famille'), max: ctx.taux('ipr.famille.max'), minimum: ctx.taux(an >= '2024' ? 'ipr.minimum' : 'ipr.minimum.ancien') };
    etapes.push({ libelle: 'Barème de droit commun appliqué. Pour des salariés de micro-entreprise ou du personnel domestique, choisissez le type d’employeur', resultat: '—', textes: ['ICR.84'] });
    for (const l of ls) {
      const r = liquiderSalaire({ brutImposable: ln(l, 'brut'), logement: ln(l, 'logement'), transportExcedent: ln(l, 'transportExcedent'), ...(typeof l.cotisations === 'number' ? { cotisations: l.cotisations } : {}) }, p);
      const i = iprMois(r.baseIPR, ln(l, 'personnes'), t);
      total += i.impot;
      etapes.push({ libelle: `${l.ref || 'Salarié'} : IPR du mois`, formule: 'base = brut + excédent logement (30 %) + excédent transport − cotisation, arrondie à la dizaine ; IPR = barème du mois plafonné à 30 % − 2 % par personne à charge',
        valeurs: `brut retenu ${F(r.brutRetenu)} ; cotisation ${F(r.qpo)} ; base ${F(i.base)} ; barème ${F(i.impot84)}${i.plafonne ? ' (plafond 30 %)' : ''} ; ${typeof l.personnes === 'number' ? `${i.personnes} à charge, réduction ${F(i.reduction)}` : 'personnes à charge non saisies'}${i.auMinimum ? ` ; porté au minimum de ${F(t.minimum)}` : ''} ; retenu ${F(ln(l, 'retenu'))}`,
        resultat: i.impot, unite: 'FC', textes: ['ICR.84', 'ICR.88', 'ICR.89', 'ICR.50', 'CNSS.3', ...(i.auMinimum && an >= '2024' ? ['LF23056.35'] : [])], alerte: i.impot > ln(l, 'retenu') + 5 });
    }
    const sans = sansPersonnes(v);
    if (sans.length && r2(total) > declare + 0.5) bloque = `Personnes à charge à saisir (${sans.slice(0, 5).join(', ')}${sans.length > 5 ? '…' : ''})`;
  }
  for (const l of tous) {
    const fixe = tauxFixe(l);
    if (!fixe) continue;
    // Montant des sommes payées, sans déduction ni réduction familiale ; l'impôt minimum du mois suit le barème de l'art. 84.
    const t = ctx.taux(fixe.id), base = arrondi88(ln(l, 'brut') + ln(l, 'logement') + ln(l, 'transportExcedent')), x = r2(base * t);
    total += x;
    etapes.push({ libelle: `${l.ref || 'Bénéficiaire'} : IPR, ${fixe.nom}`, formule: `sommes payées, arrondies à la dizaine × ${P(t)}`, valeurs: `${F(base)} × ${P(t)} ; retenu ${F(ln(l, 'retenu'))}`, resultat: x, unite: 'FC', textes: [fixe.texte, 'ICR.88'], alerte: x > ln(l, 'retenu') + 5 });
  }
  total = r2(total);
  controleDelais({
    impot: 'IPR', exercice: ctx.periode, echeance: echeanceMois(ctx.periode, 15), textesEcheance: ['L004.17'], deposee: ouiNon(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: total, droitsDeclares: declare, droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'), bloque, tolerance: Math.max(0.5, 5 * tous.length),
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'IPR', taux: ctx.taux, paiementSaisi: renseigne(v, 'paye'),
  });
  controlePieces(PIECES_IPR(ctx.periode), v, ctx, m, etapes);
  const manq = [...manquantes(MODULE_IPR.champs, v), ...(bloque ? [bloque] : [])];
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq, { bloque: !!bloque }), chefs, synthese: [{ libelle: 'IPR dû', montant: total }, { libelle: 'IPR déclaré', montant: declare }, { libelle: 'Écart', montant: r2(total - declare) }] };
}
const PIECES_IPR = (periode: string): PieceRequise[] => [
  { id: 'ipr.livre', libelle: 'Livre de paie du mois', textes: ['L004.52'] },
  ...(periode.endsWith('-12') ? [
    { id: 'ipr.etat', libelle: 'État récapitulatif annuel des éléments imposables', textes: ['L004.18'], sanction: 'Amende de 1 000 000 FC (art. 93).' },
    { id: 'ipr.releve', libelle: 'Relevé nominatif des fiches individuelles', textes: ['L004.18'], sanction: 'Amende de 500 000 FC (art. 93).' },
    { id: 'ipr.fiches', libelle: 'Fiches individuelles des rémunérés', textes: ['L004.18'], sanction: 'Amende de 25 000 FC par fiche (art. 93).' },
  ] : []),
];
export const MODULE_IPR: Module = depuisAnnee({
  id: 'IPR', impot: 'IPR', libelle: 'IPR – impôt professionnel sur les rémunérations (avant 2026)', regime: 'OL69', periodicite: 'mensuel',
  resume: 'Base = brut + avantages imposables − cotisation de pension (CNSS 5 %) ; barème mensuel, plafond 30 %, réduction de 2 % par personne à charge, minimum de 2 000 FC par mois (2 500 FC depuis 2024) ; déclaration dans les 15 jours du mois suivant (art. 17 Loi 004/2003, texte antérieur).',
  textes: ['ICR.84', 'ICR.88', 'ICR.89', 'ICR.90', 'ICR.91', 'ICR.48', 'ICR.50', 'CNSS.3', 'AM020.1', 'L004.17', 'L004.18', 'L004.93', 'LF23056.24', 'LF23056.35', 'LF23056.36', 'LF23056.34'],
  champs: [...DECL('IPR'), { id: 'salaries', libelle: 'Salariés du mois', type: 'table', groupe: 'comptabilite', requis: true, colonnes: COLS_IPR },
    { id: 'employeur', libelle: 'Type d’employeur', type: 'choix', groupe: 'controle', textes: ['ICR.84', 'AM020.1'], options: [{ v: 'bareme', l: 'Entreprise ou organisme (barème)' }, { v: 'micro', l: 'Micro-entreprise (forfait de 36 USD par an)' }, { v: 'domestique', l: 'Particulier avec personnel domestique (forfait de 24 USD par an)' }] },
    { id: 'change', libelle: 'Taux de change USD → FC (forfaits seulement)', type: 'nombre', groupe: 'controle' }],
  pieces: PIECES_IPR(''), calculer: calculerIPR,
}, '2020', 'le barème et la réduction familiale ont été modifiés par la LF n° 19/005 du 31/12/2019 et je n’ai pas lu la version précédente.');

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
    impot: 'IRPP', exercice: String(an), echeance: `${an + 1}-01-31`, textesEcheance: ['L23052.57quater'], deposee: ouiNon(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    // paiement contrôlé par quotité ci-dessous (60 % au 31 janvier, 40 % au 30 avril)
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: impot, droitsDeclares: n(v, 'declare'), droitsPayes: n(v, 'declare'), datePaiement: '',
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'IRPP forfaitaire',
  });
  const decl = n(v, 'declare');
  const dq1 = r2(decl * ctx.taux('irpp.pe.quotite1'));
  const p1 = n(v, 'paye1'), p2 = n(v, 'paye2');
  const lim1 = echeanceReportee(`${an + 1}-01-31`), lim2 = echeanceReportee(`${an + 1}-04-30`);
  const ref = ctx.dateControle || aujourdhui();
  if (alerteFerie(lim1)) etapes.push({ libelle: '1re quotité. ' + alerteFerie(lim1), resultat: 'à vérifier', textes: ['L004.110bis'], alerte: true });
  if (alerteFerie(lim2)) etapes.push({ libelle: '2e quotité. ' + alerteFerie(lim2), resultat: 'à vérifier', textes: ['L004.110bis'], alerte: true });
  if (decl > 0 && ((ref > lim1 && renseigne(v, 'paye1') && p1 + 0.5 < dq1) || s(v, 'datePaiement1') > lim1)) m.push({ id: 'q1', gravite: 'majeur', libelle: '1re quotité (60 %) non payée ou tardive', faits: `1re quotité due ${F(dq1)} au ${fr(lim1)} ; payé ${F(p1)}${s(v, 'datePaiement1') ? ' le ' + fr(s(v, 'datePaiement1')) : ''}.`, droit: 'Art. 57 quater Loi 004/2003 ; majoration de 2 % par mois de retard, tout mois commencé compté (art. 91).', textes: ['L23052.57quater', 'L004.91'], consequence: 'Majoration de recouvrement à calculer sur le montant payé en retard.' });
  if (decl > 0 && ((ref > lim2 && renseigne(v, 'paye2') && p1 + p2 + 0.5 < decl) || s(v, 'datePaiement2') > lim2)) m.push({ id: 'q2', gravite: 'majeur', libelle: '2e quotité (40 %) non payée ou tardive', faits: `Solde dû ${F(r2(decl - dq1))} au ${fr(lim2)} ; payé ${F(p2)}${s(v, 'datePaiement2') ? ' le ' + fr(s(v, 'datePaiement2')) : ''}.`, droit: 'Art. 57 quater Loi 004/2003 ; art. 91.', textes: ['L23052.57quater', 'L004.91'], consequence: 'Majoration de 2 % par mois de retard.' });
  if (decl > 0 && ref > lim1 && !(renseigne(v, 'paye1') && renseigne(v, 'paye2')) && !(p1 >= decl)) etapes.push({ libelle: 'Quotité payée non saisie : retard de paiement non vérifiable pour cette quotité', resultat: 'à compléter', textes: ['L23052.57quater'], alerte: true });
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
    impot: 'IRPP', exercice: String(an), echeance: `${an + 1}-04-30`, textesEcheance: [], deposee: ouiNon(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: du, droitsDeclares: n(v, 'declare'), droitsPayes: n(v, 'paye'), datePaiement: s(v, 'datePaiement'),
    dateRef: ctx.dateControle || aujourdhui(), etapes, manquements: m, chefs, libelleDroits: 'Forfait IRPP', taux: ctx.taux, paiementSaisi: renseigne(v, 'paye'),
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

// ---------------- IRPP au régime réel (BIC, BNC, agricole) – v7 ----------------
const COLS_PERTES_REEL = [
  { id: 'exercice', libelle: 'Exercice déficitaire (AAAA)', type: 'nombre' as const },
  { id: 'montant', libelle: 'Excédent de dépenses restant à reporter (FC)', type: 'montant' as const },
];
const COLS_LIG = [
  { id: 'libelle', libelle: 'Libellé', type: 'texte' as const },
  { id: 'montant', libelle: 'Montant (FC)', type: 'montant' as const },
  { id: 'article', libelle: 'Article / motif', type: 'texte' as const },
];
const MR = (id: string, libelle: string, groupe: 'declaration' | 'comptabilite' | 'controle', textes: string[], requis = false) => ({ id, libelle, type: 'montant' as const, groupe, textes, ...(requis ? { requis } : {}) });
const CHAMPS_REEL = [
  { id: 'deposee', libelle: 'Déclaration souscrite', type: 'bool' as const, groupe: 'declaration' as const, requis: true },
  { id: 'dateDepot', libelle: 'Date de dépôt', type: 'date' as const, groupe: 'declaration' as const },
  { id: 'apresMiseEnDemeure', libelle: 'Déposée après la mise en demeure ?', type: 'bool' as const, groupe: 'declaration' as const },
  MR('declare', 'IRPP déclaré', 'declaration', [], true),
  MR('ca', 'Chiffre d’affaires HT de l’exercice', 'comptabilite', ['L23053.112'], true),
  { id: 'optionReel', libelle: 'Petite entreprise ayant opté par écrit pour le réel avant le 1er février', type: 'bool' as const, groupe: 'controle' as const, textes: ['L23053.110'] },
  MR('resultatComptable', 'Résultat comptable de l’exploitation (BIC, BNC ou agricole)', 'comptabilite', ['L23053.89'], true),
  { id: 'reintegrations', libelle: 'Réintégrations (mêmes règles qu’à l’IS, art. 89)', type: 'table' as const, groupe: 'controle' as const, colonnes: COLS_LIG, textes: ['L23053.89'] },
  MR('mixtes', 'Dépenses mixtes (profession et besoins personnels) non ventilées, passées en charges', 'controle', ['L23053.89']),
  MR('cotisationsPrev', 'Versements rente, pension, assurance maladie ou chômage du redevable', 'comptabilite', ['L23053.90']),
  MR('revenusAnterieurs', 'Revenus de la catégorie imposés pour l’année antérieure', 'comptabilite', ['L23053.90']),
  MR('fraisMedicaux', 'Frais médicaux du redevable et de sa famille effectivement payés et justifiés', 'comptabilite', ['L23053.90']),
  { id: 'pertes', libelle: 'Excédents de dépenses antérieurs', type: 'table' as const, groupe: 'comptabilite' as const, colonnes: COLS_PERTES_REEL, textes: ['L23053.101'] },
  MR('autresRevenus', 'Autres revenus nets imposables du contribuable (autres catégories)', 'comptabilite', ['L23053.116']),
  MR('revenuBrut', 'Revenu brut imposable (base des plafonds de 5 % et 10 %)', 'comptabilite', ['L23053.116']),
  MR('rentesAssurance', 'Rentes obligatoires et primes d’assurance-vie', 'comptabilite', ['L23053.116']),
  MR('pensionsAlimentaires', 'Pensions alimentaires versées sur décision de justice', 'comptabilite', ['L23053.116']),
  MR('retraiteVolontaire', 'Cotisations de retraite complémentaire volontaire', 'comptabilite', ['L23053.116']),
  MR('cnssDomestiques', 'Cotisations sociales des employés de maison', 'comptabilite', ['L23053.116']),
  MR('deficitFoncier', 'Déficit foncier déduit du revenu global', 'controle', ['L23053.116']),
  { id: 'personnes', libelle: 'Personnes à charge (art. 124)', type: 'nombre' as const, groupe: 'comptabilite' as const, textes: ['L23053.123'] },
  MR('retenuesSubies', 'Retenues à la source subies sur des revenus de l’art. 58', 'declaration', ['L23053.121']),
  MR('impotReference', 'IRPP de l’exercice précédent + suppléments (base des acomptes)', 'controle', ['LF25060.31']),
  MR('acomptes', 'Acomptes versés pendant l’exercice', 'declaration', ['LF25060.31']),
  MR('soldePaye', 'Solde payé avec la déclaration', 'declaration', ['L23052.57']),
  { id: 'datePaiement', libelle: 'Date de paiement du solde', type: 'date' as const, groupe: 'declaration' as const },
];
const PIECES_REEL: PieceRequise[] = [
  { id: 'reel.ef', libelle: 'États financiers de l’exploitation', textes: ['L23053.89'] },
  { id: 'reel.medical', libelle: 'Reçus et factures acquittées des frais médicaux', textes: ['L23053.90'], condition: (v) => n(v, 'fraisMedicaux') > 0, conditionLibelle: 'frais médicaux déduits' },
  { id: 'reel.option', libelle: 'Lettre d’option pour le régime réel déposée avant le 1er février', textes: ['L23053.110'], condition: (v) => b(v, 'optionReel'), conditionLibelle: 'option pour le réel' },
  { id: 'reel.pension', libelle: 'Décision de justice fixant la pension alimentaire', textes: ['L23053.116'], condition: (v) => n(v, 'pensionsAlimentaires') > 0, conditionLibelle: 'pension alimentaire déduite' },
];

function calculerReel(v: Valeurs, ctx: Contexte) {
  const etapes: Etape[] = [];
  const m: Manquement[] = [];
  const chefs: ChefPropose[] = [];
  const an = Number(ctx.periode.slice(0, 4));
  const ca = n(v, 'ca');
  if (ca > 0 && ca <= ctx.taux('seuil.pe') && !b(v, 'optionReel')) m.push({ id: 'reel.regime', gravite: 'information', libelle: 'CA dans la limite du régime des petites entreprises sans option pour le réel', faits: `CA ${F(ca)} ≤ ${F(ctx.taux('seuil.pe'))}.`, droit: 'Art. 109 à 113 : le régime réel s’applique au-delà de 300 000 000 FC ou sur option écrite avant le 1er février (valable 3 ans).', textes: ['L23053.110', 'L23053.112', 'L23053.113'], consequence: 'Vérifier le régime applicable (module « IRPP – petites entreprises ») et les deux exercices précédents.' });
  const RC = n(v, 'resultatComptable');
  etapes.push({ libelle: 'Résultat comptable de l’exploitation', resultat: RC, unite: 'FC', textes: ['L23053.89'] });
  const reint = lignes(v, 'reintegrations');
  for (const l of reint) etapes.push({ libelle: `Réintégration : ${l.libelle || '—'}${l.article ? ` (${l.article})` : ''}`, resultat: ln(l, 'montant'), unite: 'FC', textes: ['L23053.89'] });
  const totR = reint.reduce((t, l) => t + ln(l, 'montant'), 0);
  const tm = ctx.taux('irpp.mixtes');
  const mixtes = r2(n(v, 'mixtes') * (1 - tm));
  if (mixtes > 0) etapes.push({ libelle: 'Dépenses mixtes non ventilées : part personnelle réintégrée', formule: 'dépenses mixtes × (1 − 50 %)', valeurs: `${F(n(v, 'mixtes'))} × ${P(1 - tm)}`, resultat: mixtes, unite: 'FC', textes: ['L23053.89'], alerte: true });
  const plafCot = r2(n(v, 'revenusAnterieurs') * ctx.taux('irpp.bic.cotisations'));
  const cot = Math.min(n(v, 'cotisationsPrev'), plafCot);
  if (n(v, 'cotisationsPrev') > 0) etapes.push({ libelle: 'Déduction rente, pension, assurance maladie ou chômage (plafond 20 %)', formule: 'min(versements, 20 % × revenus imposés l’année antérieure)', valeurs: `min(${F(n(v, 'cotisationsPrev'))}, ${P(ctx.taux('irpp.bic.cotisations'))} × ${F(n(v, 'revenusAnterieurs'))})`, resultat: -r2(cot), unite: 'FC', textes: ['L23053.90'] });
  if (n(v, 'fraisMedicaux') > 0) etapes.push({ libelle: 'Déduction des frais médicaux justifiés', resultat: -n(v, 'fraisMedicaux'), unite: 'FC', textes: ['L23053.90'] });
  const avant = r2(RC + totR + mixtes - cot - n(v, 'fraisMedicaux'));
  etapes.push({ libelle: 'Bénéfice de la catégorie avant report', formule: 'résultat + réintégrations + part personnelle − déductions art. 90', resultat: avant, unite: 'FC' });
  let imput = 0, reste = Math.max(0, avant);
  for (const p of [...lignes(v, 'pertes')].sort((a, c) => ln(a, 'exercice') - ln(c, 'exercice'))) {
    const e = ln(p, 'exercice');
    const ok = e < an && an - e <= 3;
    const x = ok ? Math.min(reste, ln(p, 'montant')) : 0;
    etapes.push({ libelle: `Excédent de dépenses ${e || '?'} : ${ok ? 'imputable' : 'non imputable (au-delà du 3e exercice suivant)'}`, resultat: -r2(x), unite: 'FC', textes: ['L23053.101'], alerte: !ok });
    reste -= x; imput += x;
  }
  const benef = r2(avant - imput);
  etapes.push({ libelle: 'Revenu net de la catégorie', resultat: benef, unite: 'FC' });
  const brut = n(v, 'revenuBrut') || Math.max(0, benef) + n(v, 'autresRevenus');
  const ass = Math.min(n(v, 'rentesAssurance'), brut * ctx.taux('irpp.glob.assurance'));
  const ret = Math.min(n(v, 'retraiteVolontaire'), brut * ctx.taux('irpp.glob.retraite'));
  const chargesGlob = r2(ass + n(v, 'pensionsAlimentaires') + ret + n(v, 'cnssDomestiques'));
  if (n(v, 'rentesAssurance') > 0) etapes.push({ libelle: 'Rentes et assurance-vie (plafond 5 % du revenu brut)', formule: 'min(montant, 5 % × revenu brut)', valeurs: `min(${F(n(v, 'rentesAssurance'))}, ${P(ctx.taux('irpp.glob.assurance'))} × ${F(brut)})`, resultat: -r2(ass), unite: 'FC', textes: ['L23053.116'] });
  if (n(v, 'retraiteVolontaire') > 0) etapes.push({ libelle: 'Retraite complémentaire volontaire (plafond 10 % du revenu brut)', formule: 'min(montant, 10 % × revenu brut)', valeurs: `min(${F(n(v, 'retraiteVolontaire'))}, ${P(ctx.taux('irpp.glob.retraite'))} × ${F(brut)})`, resultat: -r2(ret), unite: 'FC', textes: ['L23053.116'] });
  if (n(v, 'pensionsAlimentaires') + n(v, 'cnssDomestiques') > 0) etapes.push({ libelle: 'Pensions alimentaires et cotisations des employés de maison', resultat: -r2(n(v, 'pensionsAlimentaires') + n(v, 'cnssDomestiques')), unite: 'FC', textes: ['L23053.116'] });
  if (n(v, 'deficitFoncier') > 0) etapes.push({ libelle: `Déficit foncier de ${F(n(v, 'deficitFoncier'))} : non déductible du revenu global, donc non retranché dans ce calcul`, resultat: 'non admis', textes: ['L23053.116'], alerte: true });
  const rng = r2(Math.max(0, benef + n(v, 'autresRevenus') - chargesGlob));
  etapes.push({ libelle: 'Revenu net global imposable', formule: 'revenu de la catégorie + autres revenus − charges déductibles (art. 116)', valeurs: `${F(benef)} + ${F(n(v, 'autresRevenus'))} − ${F(chargesGlob)}`, resultat: rng, unite: 'FC', textes: ['L23053.116'] });
  const r = irppAnnuel(rng, n(v, 'personnes'), { plafond: ctx.taux('ipr.plafond'), famille: ctx.taux('irpp.famille'), max: ctx.taux('irpp.famille.max') }, baremeAu(ctx.periode));
  etapes.push({ libelle: `Impôt au barème${r.plafonne ? ' (plafonné à 30 % du revenu)' : ''}`, formule: 'barème progressif (art. 118) sur le revenu arrondi au millier', valeurs: F(r.R), resultat: r.impot118, unite: 'FC', textes: ['L23053.118'] });
  if (r.reduction) etapes.push({ libelle: 'Réduction pour charges de famille (2 % par personne, 9 au plus)', resultat: -r.reduction, unite: 'FC', textes: ['L23053.123'] });
  const minimum = r2(ca * ctx.taux('irpp.minimum'));
  etapes.push({ libelle: 'Minimum de perception (1 % du CA)', formule: '1 % × CA', valeurs: `${P(ctx.taux('irpp.minimum'))} × ${F(ca)}`, resultat: minimum, unite: 'FC', textes: ['L23053.122'] });
  const du = arrondi150(Math.max(r.impot, minimum));
  etapes.push({ libelle: 'IRPP dû (le plus élevé), arrondi', formule: 'max(impôt au barème, minimum)', valeurs: `max(${F(r.impot)}, ${F(minimum)})`, resultat: du, unite: 'FC', textes: ['L23053.122', 'L23053.150'] });
  const imputations = n(v, 'retenuesSubies') + n(v, 'acomptes');
  etapes.push({ libelle: 'Solde après retenues subies et acomptes', formule: 'IRPP dû − retenues (art. 121) − acomptes (art. 57 bis)', valeurs: `${F(du)} − ${F(n(v, 'retenuesSubies'))} − ${F(n(v, 'acomptes'))}`, resultat: r2(du - imputations), unite: 'FC', textes: ['L23053.121', 'LF25060.31'] });
  const ref = n(v, 'impotReference');
  if (ref > 0) {
    const att = r2(ref * (ctx.taux('is.acompte1') + ctx.taux('is.acompte2') + ctx.taux('is.acompte3')));
    etapes.push({ libelle: 'Acomptes attendus (30 % + 30 % + 20 % de l’impôt de référence)', resultat: att, unite: 'FC', textes: ['LF25060.31'] });
    const lim3 = echeanceReportee(`${an}-11-25`);
    if (alerteFerie(lim3)) etapes.push({ libelle: 'Acomptes. ' + alerteFerie(lim3), resultat: 'à vérifier', textes: ['L004.110bis'], alerte: true });
    if ((ctx.dateControle || aujourdhui()) > lim3 && n(v, 'acomptes') + 0.5 < att) m.push({ id: 'reel.acomptes', gravite: 'majeur', libelle: 'Acomptes provisionnels insuffisants', faits: `Attendus ${F(att)} ; versés ${F(n(v, 'acomptes'))}.`, droit: 'Art. 57 bis Loi 004/2003 (modifié par l’art. 31 LF n° 25/060) : 30 %, 30 % et 20 % de l’impôt de l’exercice précédent.', textes: ['LF25060.31'], consequence: `Insuffisance de ${F(att - n(v, 'acomptes'))}.` });
  }
  if (n(v, 'deficitFoncier') > 0) m.push({ id: 'reel.foncier', gravite: 'mineur', libelle: 'Déficit foncier imputé sur le revenu global', faits: `Montant : ${F(n(v, 'deficitFoncier'))}.`, droit: 'Art. 116 : les déficits fonciers ne sont pas des charges déductibles du revenu net global.', textes: ['L23053.116'], consequence: 'Rejet de la déduction (pris en compte si le revenu déclaré l’incluait).' });
  const decl = n(v, 'declare');
  controleDelais({
    impot: 'IRPP', exercice: String(an), echeance: `${an + 1}-04-30`, textesEcheance: ['L23052.17'], deposee: ouiNon(v, 'deposee'), dateDepot: s(v, 'dateDepot'),
    apresMiseEnDemeure: b(v, 'apresMiseEnDemeure'), droitsDus: du, droitsDeclares: decl, droitsPayes: imputations + n(v, 'soldePaye'), payesAvant: imputations,
    datePaiement: s(v, 'datePaiement'), paiementSaisi: renseigne(v, 'soldePaye'), dateRef: ctx.dateControle || aujourdhui(),
    etapes, manquements: m, chefs, libelleDroits: 'IRPP au régime réel', taux: ctx.taux,
    motif: { droit: 'Bénéfice déterminé selon les règles de l’IS (art. 89), déductions des art. 90 et 116, barème (art. 118), minimum (art. 122) de la Loi n° 23/053.', textes: ['L23053.89', 'L23053.116', 'L23053.118', 'L23053.122'] },
  });
  controlePieces(PIECES_REEL, v, ctx, m, etapes);
  const manq = manquantes(CHAMPS_REEL, v);
  return { etapes, manquements: m, manquantes: manq, verdict: verdict(m, manq), chefs, synthese: [
    { libelle: 'Revenu net global', montant: rng }, { libelle: 'IRPP dû selon le contrôle', montant: du }, { libelle: 'IRPP déclaré', montant: decl }, { libelle: 'Écart', montant: r2(du - decl) },
  ] };
}

export const MODULE_IRPP_REEL: Module = {
  id: 'IRPP-REEL', impot: 'IRPP', libelle: 'IRPP – régime réel (BIC, BNC, agricole)', regime: 'L23053', periodicite: 'annuel',
  resume: 'Bénéfice selon les règles de l’IS (art. 89, dépenses mixtes à 50 %), déductions art. 90 (20 %, frais médicaux), report sur 3 exercices (art. 101), revenu global et charges (art. 116 : 5 %, 10 %), barème et plafond (art. 118), famille (art. 123), minimum 1 % du CA (art. 122), retenues (art. 121), acomptes (art. 57 bis).',
  textes: ['L23053.89', 'L23053.90', 'L23053.101', 'L23053.116', 'L23053.118', 'L23053.121', 'L23053.122', 'L23053.123', 'LF25060.31'],
  champs: CHAMPS_REEL, pieces: PIECES_REEL, calculer: calculerReel,
};
