import type { Source } from '../knowledge/sources';
import type { Ligne } from '../engine/num';
import { r2, fmt, pctCourt, arrondi150 } from '../engine/num';
import { irppAnnuel } from '../engine/irpp';
import * as CA from '../engine/ca';
import * as IPR from '../engine/ipr';
import * as IMP from '../engine/impots';
import * as TVA from '../engine/tva';
import * as AM from '../engine/amort';
import * as CSP from '../engine/csp';
import * as PEN from '../engine/penalites';
import * as MIN from '../engine/minier';
import { basePlusValue } from '../engine/plusValues';
import { taux, type Parametres } from '../state/store';
import { ART89, ART91 } from '../knowledge/datesTaux';

export interface Champ { k: string; l: string; pct?: boolean; date?: boolean; choix?: { v: string; l: string }[]; def?: number | string }
export interface Sortie { lignes?: Ligne[]; resultats?: { l: string; v: number; pct?: boolean; fort?: boolean }[]; alertes?: { niveau: 'erreur' | 'alerte' | 'info' | 'ok'; t: string }[]; table?: { cols: string[]; rows: (string | number)[][] } }
export interface Calc { id: string; groupe: string; titre: string; sources: Source[]; champs: (p: Parametres) => Champ[]; calcul: (v: Record<string, any>, p: Parametres) => Sortie; csp?: boolean }

const n = (v: Record<string, any>, k: string) => (typeof v[k] === 'number' ? v[k] : 0);

/** L'année fixe le minimum d'IPR (2 000 FC, puis 2 500 FC en 2024) et les courses exonérées par jour. */
const ANNEES_IPR = [{ v: '2024', l: '2024, 2025 (6 courses)' }, { v: '2023', l: '2023 (6 courses)' }, { v: '2022', l: '2020-2022 (4 courses)' }];
/** Impôts supprimés le 01/01/2026 (art. 152 Loi n° 23/053). */
const avant26 = (suite: string) => ({ niveau: 'info' as const, t: `Impôt d’avant 2026. Depuis le 01/01/2026, utilisez dans le dossier le contrôle ${suite}.` });
const MINI_IPR = [{ v: '2024', l: '2 500 FC (2024 et 2025)' }, { v: '2023', l: '2 000 FC (2020 à 2023)' }];
export const CALCS: Calc[] = [
  // ---------------------------------------------------------------- CHIFFRE D'AFFAIRES
  { id: 'ca.client', groupe: 'Chiffre d’affaires', titre: 'Reconstitution du CA par le compte client', csp: true,
    sources: [{ doc: 'SP1', loc: 'diapo 24' }],
    champs: () => [
      { k: 'a', l: 'a – Total mouvement débiteur client 411' }, { k: 'b', l: 'b – Total notes de débit' }, { k: 'D', l: 'D – Facturations non soumises à la TVA' },
      { k: 'f', l: 'f – TVA (16 %)' }, { k: 'g', l: 'g – Autres taxes indirectes' }, { k: 'j', l: 'j – CA net déclaré (compte de résultat)' }],
    calcul: (v) => {
      const lignes = CA.caParCompteClient({ a: n(v, 'a'), b: n(v, 'b'), D: n(v, 'D'), f: n(v, 'f'), g: n(v, 'g'), j: n(v, 'j') });
      const K = lignes.at(-1)!.valeur;
      return { lignes, alertes: [K > 0 ? { niveau: 'alerte', t: `Écart positif de ${K.toLocaleString('fr-FR')} : CA éludé potentiel. Traitement : IBP (CA éludé si dissimulation asymétrique, marge si symétrique) ; IM (CA éludé net d’IBP) ; TVA (CA éludé) — SP1 diapo 26.` } : { niveau: 'ok', t: 'Pas d’écart positif.' }] };
    } },
  { id: 'ca.tresor', groupe: 'Chiffre d’affaires', titre: 'Reconstitution du CA par la trésorerie', csp: true,
    sources: [{ doc: 'SP1', loc: 'diapo 25' }],
    champs: () => [
      { k: 'a', l: 'a – Total mouvement débiteur banque / caisse' }, { k: 'b', l: 'b – Virements internes' }, { k: 'c', l: 'c – Autres encaissements (emprunts, cessions, apports)' },
      { k: 'e', l: 'e – Solde initial clients (41)' }, { k: 'f', l: 'f – Solde final clients (41)' }, { k: 'H', l: 'H – Facturations non soumises à la TVA' },
      { k: 'j', l: 'j – TVA (16 %)' }, { k: 'k', l: 'k – Autres taxes indirectes' }, { k: 'n', l: 'n – CA net déclaré' }],
    calcul: (v) => {
      const lignes = CA.caParTresorerie({ a: n(v, 'a'), b: n(v, 'b'), c: n(v, 'c'), e: n(v, 'e'), f: n(v, 'f'), H: n(v, 'H'), j: n(v, 'j'), k: n(v, 'k'), n: n(v, 'n') });
      const O = lignes.at(-1)!.valeur;
      return { lignes, alertes: O > 0 ? [{ niveau: 'alerte', t: `Écart positif de ${O.toLocaleString('fr-FR')} : recettes non déclarées potentielles.` }] : [] };
    } },
  { id: 'ca.stock', groupe: 'Chiffre d’affaires', titre: 'CA éludé à partir du stock vendu éludé (taux de marge)',
    sources: [{ doc: 'SP1', loc: 'diapos 52-53' }, { doc: 'ANX1', loc: 'II (5 000 × 22 % = 1 100 ; 6 100)' }],
    champs: () => [{ k: 'stock', l: 'Stock vendu éludé (achats non comptabilisés)' }, { k: 'marge', l: 'Taux de marge brute recalculé', pct: true }],
    calcul: (v) => {
      const r = CA.caEludeParStock(n(v, 'stock'), n(v, 'marge'));
      return { resultats: [{ l: 'Marge brute éludée → réintégration IBP', v: r.margeEludee, fort: true }, { l: 'Chiffre d’affaires éludé → base TVA', v: r.caElude, fort: true }],
        alertes: [{ niveau: 'info', t: 'IM : la diapo 52 retient la marge brute éludée ; l’annexe 1 applique la quote-part des associés non actifs au CA éludé (6 100 × 55 %) ; le corrigé série D applique l’art. 15 bis (CA éludé × 70 %). Choisir selon les faits et motiver.' }] };
    } },
  { id: 'ca.structure', groupe: 'Chiffre d’affaires', titre: 'CA reconstitué par la structure de prix (achats de matières)',
    sources: [{ doc: 'SERIE_D', loc: 'résolution IBP' }],
    champs: () => [
      { k: 'A', l: 'A – Achats de matières (ex. SYDONIA)' }, { k: 'B', l: 'B – Stock initial matières' }, { k: 'C', l: 'C – Stock final matières' },
      { k: 'E', l: 'E – Ratio prix de revient / matière', pct: true }, { k: 'G', l: 'G – Stock initial produits finis' }, { k: 'H', l: 'H – Stock final produits finis' },
      { k: 'I', l: 'I – Ratio prix de vente HT / prix de revient', pct: true }, { k: 'decl', l: 'CA déclaré' }],
    calcul: (v) => ({ lignes: CA.caParStructurePrix({ A: n(v, 'A'), B: n(v, 'B'), C: n(v, 'C'), E: n(v, 'E'), G: n(v, 'G'), H: n(v, 'H'), I: n(v, 'I'), caDeclare: n(v, 'decl') }) }) },
  { id: 'stock.coherence', groupe: 'Stocks', titre: 'Test de cohérence du stock de produits (compte 73)', csp: true,
    sources: [{ doc: 'SP1', loc: 'diapo 56' }],
    champs: () => [{ k: 'A', l: 'A – Stock final N-1 (bilan)' }, { k: 'B', l: 'B – Variation positive (crédit 73)' }, { k: 'C', l: 'C – Variation négative (débit 73)' }, { k: 'E', l: 'E – Stock final N (bilan)' }],
    calcul: (v) => ({ lignes: CA.coherenceStockProduits({ A: n(v, 'A'), B: n(v, 'B'), C: n(v, 'C'), E: n(v, 'E') }) }) },
  { id: 'stock.equation', groupe: 'Stocks', titre: 'Équation de stock',
    sources: [{ doc: 'SP1', loc: 'diapos 48-51' }, { doc: 'GUIDE_SP', loc: 'objectif 03.04' }],
    champs: () => [{ k: 'SI', l: 'Stock initial' }, { k: 'E', l: 'Entrées (achats y compris recoupements)' }, { k: 'S', l: 'Sorties (coût des ventes)' }, { k: 'SF', l: 'Stock final inventorié / déclaré' }],
    calcul: (v) => {
      const r = CA.equationStock({ SI: n(v, 'SI'), entrees: n(v, 'E'), sorties: n(v, 'S'), SF: n(v, 'SF') });
      return { resultats: [{ l: 'Stock final théorique (SI + E − S)', v: r.theorique }, { l: 'Écart (théorique − déclaré) = stock vendu éludé potentiel', v: r.ecart, fort: true }] };
    } },
  // ---------------------------------------------------------------- TVA
  { id: 'tva.prestations', groupe: 'TVA', titre: 'Rapprochement CA IBP / CA TVA – prestations de services', csp: true,
    sources: [{ doc: 'CSP', loc: 'diapos 63-64' }, { doc: 'SERIE_A', loc: 'question 1' }],
    champs: (p) => [
      { k: 'A', l: 'A – CA HT (compte de résultat XB)' }, { k: 't', l: 'Taux de TVA', pct: true, def: taux(p, 'tva.taux') }, { k: 'D', l: 'D – Clients TTC ouverture (actif N-1, BI)' },
      { k: 'E', l: 'E – Clients TTC clôture (actif N, BI)' }, { k: 'F', l: 'F – Acomptes reçus ouverture (passif N-1, DI)' }, { k: 'G', l: 'G – Acomptes reçus clôture (passif N, DI)' },
      { k: 'I', l: 'I – CA HT déclaré à la TVA (12 mois)' }, { k: 'J', l: 'J – TVA déclarée correspondante' }],
    calcul: (v, p) => {
      const lignes = CA.rapprochementPrestations({ A: n(v, 'A'), taux: v.t ?? taux(p, 'tva.taux'), D: n(v, 'D'), E: n(v, 'E'), F: n(v, 'F'), G: n(v, 'G'), I: n(v, 'I'), J: n(v, 'J') });
      const L = lignes.at(-1)!.valeur;
      return { lignes, alertes: L !== 0 ? [{ niveau: 'alerte', t: `Discordance TTC de ${L.toLocaleString('fr-FR')} à analyser lors du contrôle sur place. TVA correspondante : ${CA.tvaIncluse(L).toLocaleString('fr-FR')}.` }] : [] };
    } },
  { id: 'tva.livraisons', groupe: 'TVA', titre: 'Rapprochement CA IBP / CA TVA – livraisons de biens', csp: true,
    sources: [{ doc: 'CSP', loc: 'diapo 62' }],
    champs: () => [{ k: 'ibp', l: 'CA comptabilisé (compte de résultat XB)' }, { k: 'tva', l: 'CA déclaré à la TVA (dépouillement)' }],
    calcul: (v) => ({ resultats: [{ l: 'Écart (doit être nul : même fait générateur)', v: CA.rapprochementLivraisons(n(v, 'ibp'), n(v, 'tva')).ecart, fort: true }] }) },
  { id: 'tva.dette', groupe: 'TVA', titre: 'Analyse de la dette TVA au 31 décembre', csp: true,
    sources: [{ doc: 'CSP', loc: 'diapo 65' }, { doc: 'SERIE_A', loc: 'question 2' }],
    champs: () => [{ k: 'A', l: 'A – TVA nette due de décembre N' }, { k: 'cli', l: 'Solde débiteur clients à la clôture (TTC)' }, { k: 'D', l: 'D – Dette TVA comptabilisée (note 18)' }],
    calcul: (v) => ({ lignes: CA.analyseDetteTVA({ A: n(v, 'A'), soldeClients: n(v, 'cli'), D: n(v, 'D') }) }) },
  { id: 'tva.decl', groupe: 'TVA', titre: 'Déclaration mensuelle de TVA – calcul de la TVA à verser',
    sources: [{ doc: 'FORM_TVA' }],
    champs: () => [
      { k: 'b9', l: 'b9 – TVA collectée totale' }, { k: 'd10', l: 'd10 – TVA prestataires non établis' }, { k: 'h18', l: 'h18 – Régularisations à reverser' },
      { k: 'g17', l: 'g17 – TVA déductible (après prorata)' }, { k: 'h20', l: 'h20 – Régularisations en faveur' }, { k: 'b5', l: 'b5 – TVA sur marchés publics à financement extérieur' }, { k: 'i24', l: 'i24 – Crédit imputé / demandé' }],
    calcul: (v) => {
      const r = TVA.calculDeclTVA({ b5: n(v, 'b5'), b9: n(v, 'b9'), d10: n(v, 'd10'), g17: n(v, 'g17'), h18: n(v, 'h18'), h20: n(v, 'h20'), i24: n(v, 'i24') });
      return { resultats: [{ l: 'Solde (b9 + d10 + h18 − g17 − h20 − b5)', v: r.solde }, { l: 'TVA à verser', v: r.aVerser, fort: true }, { l: 'Crédit (i23)', v: r.i23 }, { l: 'Crédit reportable (i23 − i24)', v: r.creditReportable }],
        alertes: [{ niveau: 'info', t: 'Échéance : le 15 du mois suivant (formulaire DGI).' }, { niveau: 'info', t: 'Les numéros b9, d10, etc. sont ceux du plus ancien imprimé. ' + (['b9', 'd10', 'h18', 'g17', 'h20', 'b5', 'i24'] as const).map((k) => `${k} : ${TVA.aideLigneTVA(k)}`).join(' ') }] };
    } },
  { id: 'tva.regul', groupe: 'TVA', titre: 'Régularisation de TVA sur immobilisations (art. 50)',
    sources: [{ doc: 'ANX1', loc: 'point X', art: 'art. 50 OL 10/001' }, { doc: 'SP2' }],
    champs: () => [{ k: 'tva', l: 'TVA déduite à l’acquisition' }, { k: 'nature', l: 'Nature du bien', choix: [{ v: 'meuble', l: 'Bien meuble (5 ans)' }, { v: 'immeuble', l: 'Immeuble (20 ans)' }], def: 'meuble' }, { k: 'acq', l: 'Date d’acquisition', date: true }, { k: 'evt', l: 'Date de cession / changement', date: true }],
    calcul: (v) => {
      if (!v.acq || !v.evt) return { alertes: [{ niveau: 'info', t: 'Saisir les deux dates.' }] };
      if (v.evt < v.acq) return { alertes: [{ niveau: 'erreur', t: 'La cession ou le changement est antérieur à l’acquisition : dates à corriger.' }] };
      const r = TVA.regularisationTVA(n(v, 'tva'), v.nature ?? 'meuble', v.acq, v.evt);
      return { resultats: [{ l: 'Années (ou fractions) écoulées', v: r.ecoulees }, { l: 'Années restant à courir', v: r.restantes }, { l: `TVA à régulariser = TVA × ${r.restantes}/${r.delai}`, v: r.montant, fort: true }] };
    } },
  { id: 'tva.prorata', groupe: 'TVA', titre: 'Prorata de déduction',
    sources: [{ doc: 'SERIE_A', loc: 'cas prorata (arrondi à l’unité supérieure)' }],
    champs: () => [{ k: 'imp', l: 'CA ouvrant droit à déduction (imposable)' }, { k: 'tot', l: 'CA total' }, { k: 'tvaSup', l: 'TVA supportée' }],
    calcul: (v) => {
      if (n(v, 'imp') > n(v, 'tot')) return { alertes: [{ niveau: 'erreur', t: 'Le CA ouvrant droit à déduction dépasse le CA total : montants à corriger (un prorata ne peut pas dépasser 100 %).' }] };
      const p = TVA.prorataDeduction(n(v, 'imp'), n(v, 'tot'));
      const arr = Math.ceil(p * 100 - 1e-9) / 100;
      return { resultats: [{ l: 'Prorata exact', v: p, pct: true }, { l: 'Prorata arrondi à l’unité supérieure (corrigé série A)', v: arr, pct: true }, { l: 'TVA déductible (prorata arrondi)', v: r2(n(v, 'tvaSup') * arr), fort: true }] };
    } },
  // ---------------------------------------------------------------- IPR
  { id: 'ipr.bareme', groupe: 'IPR / IRPP / IERE', titre: 'IPR / IRPP au barème progressif (plafond 30 %)',
    sources: [{ doc: 'SERIE_C', loc: 'onglet BAREME IPR' }, { doc: 'ISIRPP' }, { doc: 'SP1', loc: 'chap. 3' }],
    champs: () => [{ k: 'base', l: 'Base imposable' }, { k: 'per', l: 'Période', choix: [{ v: 'mensuel', l: 'Mensuelle' }, { v: 'annuel', l: 'Annuelle' }], def: 'mensuel' },
      { k: 'reg', l: 'Régime', choix: [{ v: 'ipr', l: 'IPR (revenus jusqu’à 2025)' }, { v: 'irpp', l: 'IRPP (revenus depuis 2026)' }], def: 'ipr' }, { k: 'pers', l: 'Personnes à charge (9 au plus)' }, { k: 'an', l: 'Minimum mensuel de l’IPR', choix: MINI_IPR, def: '2024' }],
    calcul: (v, p) => {
      if (v.reg === 'irpp') {
        const k = (v.per ?? 'mensuel') === 'mensuel' ? 12 : 1;
        const a = irppAnnuel(n(v, 'base') * k, n(v, 'pers'), { plafond: taux(p, 'ipr.plafond'), famille: taux(p, 'irpp.famille'), max: taux(p, 'irpp.famille.max') });
        return { resultats: [{ l: 'Revenu annuel imposable (arrondi au millier inférieur, art. 118)', v: a.R }, { l: 'Impôt annuel au barème' + (a.plafonne ? ' (plafonné à 30 %)' : ''), v: a.impot118 }, { l: 'Réduction pour personnes à charge (annuelle)', v: a.reduction }, { l: k === 12 ? 'Impôt dû pour le mois (annuel ÷ 12, arrondi art. 150)' : 'Impôt dû pour l’année (arrondi art. 150)', v: arrondi150(a.impot / k), fort: true }],
          alertes: [{ niveau: 'info', t: 'Réduction de 2 % par personne à charge sur l’impôt des trois premières tranches seulement (Loi n° 23/053).' }] };
      }
      const k = v.per === 'annuel' ? 12 : 1, r = IPR.calculIPR(IPR.arrondi88(n(v, 'base')), v.per ?? 'mensuel', taux(p, 'ipr.plafond'));
      const nb = Math.min(Math.max(0, Math.floor(n(v, 'pers'))), taux(p, 'ipr.famille.max')), red = r2(r.impot * taux(p, 'ipr.famille') * nb);
      const mini = r.base > 0 ? taux(p, v.an === '2023' ? 'ipr.minimum.ancien' : 'ipr.minimum') * k : 0, du = Math.max(r2(r.impot - red), mini);
      return { resultats: [{ l: 'Impôt au barème', v: r.impotBareme }, { l: 'Plafond 30 % de la base', v: r.plafond }, { l: `Réduction pour ${nb} personne(s) à charge (2 % chacune, art. 89)`, v: red }, { l: 'Impôt dû' + (du === mini && mini > 0 ? ' (minimum, art. 84, par. 4)' : ''), v: du, fort: true }, { l: 'Taux effectif', v: r.base > 0 ? du / r.base : 0, pct: true }],
        alertes: [{ niveau: 'info', t: `Seuil mensuel du plafond (calcul exact) : ${fmt(IPR.seuilPlafond(taux(p, 'ipr.plafond')))} FC. Le cours imprime 6.945.000 FC (écart signalé).` }] };
    } },
  { id: 'ipr.salarie', groupe: 'IPR / IRPP / IERE', titre: 'Liquidation d’une rémunération (logement, transport, QPO, IERE)',
    sources: [{ doc: 'SP1', loc: 'chap. 3' }, { doc: 'ANX1', loc: 'point V' }, { doc: 'SERIE_A', loc: 'cas expatrié' }, { doc: 'CI2023', loc: 'p. 99 et 179', art: 'art. 48 O.-L. 69/009 ; art. 6 O.-L. 69/007' }, { doc: 'CI2007', loc: 'p. 81 du PDF', art: 'art. 48, 3° (quatre courses avant 2023)' }, { doc: 'CM2018', loc: 'JO 3/05/2018, p. 139', art: 'art. 244 bis' }],
    champs: () => [
      { k: 'brut', l: 'Salaires, primes et avantages imposables (hors logement/transport)' }, { k: 'log', l: 'Indemnité de logement versée' },
      { k: 'trans', l: 'Indemnité de transport versée' }, { k: 'tarif', l: 'Tarif d’une course (taxi cadres / bus autres)' }, { k: 'soins', l: 'Soins médicaux exagérés (part imposable)' },
      { k: 'exp', l: 'Statut', choix: [{ v: 'nat', l: 'National' }, { v: 'exp', l: 'Expatrié' }, { v: 'expmin', l: 'Expatrié – code minier, 10 premières années du projet' }, { v: 'expmin11', l: 'Expatrié – code minier, après 10 ans' }, { v: 'expmincours', l: 'Expatrié – code minier, valeur du cours (10 %)' }], def: 'nat' }, { k: 'smig', l: 'SMIG du pays d’origine (expatrié, base minimale)' }, { k: 'pers', l: 'Personnes à charge au 1er janvier (9 au plus)' }, { k: 'an', l: 'Année du salaire', choix: ANNEES_IPR, def: '2024' }],
    calcul: (v, p) => {
      const trLegal = IPR.transportLegal(n(v, 'tarif'), taux(p, 'ipr.jours.transport'), v.an === '2022' ? IPR.COURSES_AVANT_2023 : taux(p, 'ipr.transport.courses'));
      const trExc = Math.max(0, n(v, 'trans') - trLegal);
      const exp = String(v.exp ?? '').startsWith('exp');
      const r = IPR.liquiderSalaire({ brutImposable: n(v, 'brut'), logement: n(v, 'log'), transportExcedent: trExc, soinsExcedent: n(v, 'soins'), expatrie: exp, smigPaysOrigine: n(v, 'smig') || undefined },
        { qpo: taux(p, 'ipr.qpo'), plafond: taux(p, 'ipr.plafond'), iere: v.exp === 'expmin' ? taux(p, 'iere.taux') / 2 : v.exp === 'expmincours' ? taux(p, 'iere.minier') : taux(p, 'iere.taux') });
      const m = IPR.iprMois(r.baseIPR, n(v, 'pers'), { plafond: taux(p, 'ipr.plafond'), famille: taux(p, 'ipr.famille'), max: taux(p, 'ipr.famille.max'), minimum: taux(p, v.an === '2023' || v.an === '2022' ? 'ipr.minimum.ancien' : 'ipr.minimum') });
      return { resultats: [
        { l: 'Logement extra-légal (au-delà de 30 % du brut)', v: r.logementImposable }, { l: 'Transport légal (tarif × jours × courses)', v: trLegal }, { l: 'Transport extra-légal', v: r2(trExc) },
        { l: 'Rémunération brute imposable', v: r.brutRetenu }, { l: `Cotisation CNSS (QPO, ${pctCourt(taux(p, 'ipr.qpo'))})`, v: r.qpo }, { l: 'Base IPR (arrondie à la dizaine)', v: m.base },
        { l: 'IPR au barème' + (r.ipr.plafonne ? ' (plafonné à 30 %)' : ''), v: m.impot84 }, { l: `Réduction pour ${m.personnes} personne(s) à charge (art. 89)`, v: m.reduction }, { l: 'IPR dû' + (m.auMinimum ? ' (minimum)' : ''), v: m.impot, fort: true }, ...(exp ? [{ l: 'IERE (sur le brut)', v: r.iere, fort: true }] : [])], alertes: [avant26('« IRPP – retenue à la source sur salaires »')] };
    } },
  { id: 'ipr.dmu', groupe: 'IPR / IRPP / IERE', titre: 'Charges assises sur la masse salariale (DMU)',
    sources: [{ doc: 'FORM_DMU' }],
    champs: (p) => [{ k: 'masse', l: 'Masse salariale' }, { k: 'inpp', l: 'Taux INPP applicable (selon formulaire)', pct: true, def: taux(p, 'inpp.1') }],
    calcul: (v, p) => {
      const c = IPR.chargesDMU(n(v, 'masse'), { onem: taux(p, 'onem'), inpp: v.inpp ?? taux(p, 'inpp.1'), cnssPension: taux(p, 'cnss.pension'), cnssPF: taux(p, 'cnss.pf'), cnssRP: taux(p, 'cnss.rp') });
      return { resultats: [{ l: 'ONEM', v: c.onem }, { l: 'INPP', v: c.inpp }, { l: 'CNSS pensions', v: c.cnssPension }, { l: 'CNSS prestations familiales', v: c.cnssPF }, { l: 'CNSS risques professionnels', v: c.cnssRP }], alertes: [{ niveau: 'alerte', t: 'ONEM et INPP : taux du formulaire de 2015. La presse annonce 0,5 % pour l’ONEM depuis août 2025, et une hausse de l’INPP est annoncée pour 2026. Je n’ai pas lu ces arrêtés : vérifiez le taux du mois.' }] };
    } },
  // ---------------------------------------------------------------- IM / IBPPE
  { id: 'im.reint', groupe: 'IM / IBPPE', titre: 'Impôt mobilier sur réintégrations (art. 15 bis)',
    sources: [{ doc: 'SERIE_D' }],
    champs: (p) => [{ k: 'm', l: 'Réintégration (ex. CA éludé)' }, { k: 'ibp', l: 'Taux IBP à déduire', pct: true, def: taux(p, 'ibp.taux') }],
    calcul: (v, p) => {
      const r = IMP.imSurReintegration(n(v, 'm'), v.ibp ?? taux(p, 'ibp.taux'), taux(p, 'im.taux'));
      return { resultats: [{ l: 'Base IM (nette d’IBP)', v: r.base }, { l: 'Impôt mobilier', v: r.impot, fort: true }], alertes: [avant26('« IRPP – retenue sur revenus des capitaux mobiliers »')] };
    } },
  { id: 'im.nonactifs', groupe: 'IM / IBPPE', titre: 'IM – quote-part des associés non actifs',
    sources: [{ doc: 'ANX1', loc: 'point III', art: 'art. 13 § 2 et 15 OL 69/009' }],
    champs: () => [{ k: 'm', l: 'Montant (ex. CA éludé)' }, { k: 'q', l: 'Part des associés non actifs', pct: true }],
    calcul: (v, p) => {
      const r = IMP.imQuotePartNonActifs(n(v, 'm'), n(v, 'q'), taux(p, 'im.taux'));
      return { resultats: [{ l: 'Base IM', v: r.base }, { l: 'Impôt mobilier', v: r.impot, fort: true }], alertes: [avant26('« IRPP – retenue sur revenus des capitaux mobiliers »')] };
    } },
  { id: 'im.redev', groupe: 'IM / IBPPE', titre: 'IM sur redevances (30 % de charges forfaitaires)',
    sources: [{ doc: 'SP2' }, { doc: 'SP1', loc: 'chap. 5' }],
    champs: () => [{ k: 'm', l: 'Redevances brutes' }],
    calcul: (v, p) => {
      const r = IMP.imRedevances(n(v, 'm'), taux(p, 'im.redevance.charges'), taux(p, 'im.taux'));
      return { resultats: [{ l: 'Base nette (70 %)', v: r.base }, { l: 'Impôt mobilier', v: r.impot, fort: true }], alertes: [avant26('« IRPP – retenue sur revenus des capitaux mobiliers »')] };
    } },
  { id: 'im.etrangere', groupe: 'IM / IBPPE', titre: 'IM forfaitaire des sociétés de droit étranger',
    sources: [{ doc: 'SP2', loc: 'diapo 77' }],
    champs: () => [{ k: 'm', l: 'Revenus réalisés et imposés (IBP et impôt sur les revenus locatifs)' }, { k: 'type', l: 'Nature', choix: IMP.BASES_IM_ETRANGERES.map((b) => ({ v: b.id, l: `${b.libelle} – ${b.taux * 100} % (${b.art})` })), def: 'actions' }],
    calcul: (v, p) => {
      const b = IMP.BASES_IM_ETRANGERES.find((x) => x.id === (v.type ?? 'actions'))!;
      const r = IMP.imForfaitaireEtrangere(n(v, 'm'), b.taux, taux(p, 'im.taux'));
      return { resultats: [{ l: 'Base forfaitaire', v: r.base }, { l: 'Impôt mobilier', v: r.impot, fort: true }], alertes: [avant26('« IRPP – retenue sur revenus des capitaux mobiliers »')] };
    } },
  { id: 'im.prime', groupe: 'IM / IBPPE', titre: 'Prime de remboursement des obligations',
    sources: [{ doc: 'CSP', loc: 'diapo 60' }],
    champs: () => [{ k: 'nb', l: 'Nombre d’obligations remboursées' }, { k: 'nbTot', l: 'Nombre d’obligations portant intérêt' }, { k: 'nom', l: 'Valeur nominale' }, { k: 'em', l: 'Prix d’émission' }, { k: 'ti', l: 'Taux d’intérêt annuel', pct: true }],
    calcul: (v, p) => {
      const prime = IMP.primeRemboursement(n(v, 'nb'), n(v, 'nom'), n(v, 'em'), 0).prime;
      const interets = IMP.primeRemboursement(n(v, 'nbTot'), n(v, 'nom'), n(v, 'em'), n(v, 'ti')).interets;
      return { resultats: [{ l: 'Prime de remboursement (imposable à l’IM)', v: prime }, { l: 'Intérêts obligataires (6711)', v: interets }, { l: 'IM sur prime + intérêts', v: r2((prime + interets) * taux(p, 'im.taux')), fort: true }],
        alertes: [avant26('« IRPP – retenue sur revenus des capitaux mobiliers »'), { niveau: 'info', t: 'Exemple du cours : 1 000 obligations remboursées sur 10 000, nominal 100, émission 80, 6 % → prime 20 000 en sus de 60 000 d’intérêts.' }] };
    } },
  { id: 'ibppe', groupe: 'IM / IBPPE', titre: 'IBPPE – prestataires non-résidents (net / 86 × 100)',
    sources: [{ doc: 'ANX1', loc: 'point IV', art: 'art. 27 OL 69/009' }, { doc: 'DG', loc: 'lettre 0023/2022 (14 %)' }],
    champs: () => [{ k: 'net', l: 'Prestation effectivement payée (net)' }, { k: 'decl', l: 'Base déjà déclarée' }],
    calcul: (v, p) => {
      const r = IMP.ibppeLigne(n(v, 'net'), n(v, 'decl'), taux(p, 'ibppe.taux'));
      return { resultats: [{ l: 'Base brute', v: r.brut }, { l: 'Écart non déclaré', v: r.ecart, fort: true }, { l: 'IBPPE sur l’écart', v: r.impot, fort: true }], alertes: [avant26('« Prélèvement sur les sommes payées aux prestataires non-résidents »')] };
    } },
  // ---------------------------------------------------------------- IBP / IS
  { id: 'ibp.base', groupe: 'IBP / IS', titre: 'Base reconstituée et impôt (minimum 1 % du CA, pertes 60 %)',
    sources: [{ doc: 'FORM_IBP' }, { doc: 'ISIRPP' }, { doc: 'ANX1', loc: 'B.I' }, { doc: 'SP2', art: 'art. 42 ICR' }],
    champs: () => [{ k: 'A', l: 'Base déclarée (A)' }, { k: 'B', l: 'Réintégrations (B)' }, { k: 'C', l: 'Déductions (C)' }, { k: 'pertes', l: 'Pertes reportables' }, { k: 'ca', l: 'Chiffre d’affaires (compte 70)' }, { k: 'paye', l: 'Impôt payé au 1er degré' }, { k: 'mois', l: 'Mois d’activité, si commencée dans l’année (IBP)' },
      { k: 'reg', l: 'Régime', choix: [{ v: 'ibp', l: 'IBP (exercices jusqu’à 2025)' }, { v: 'is', l: 'IS (exercices depuis 2026)' }], def: 'ibp' }],
    calcul: (v, p) => {
      if (v.reg === 'is') {
        const q = IMP.consequencesBenefice({ baseDeclaree: n(v, 'A'), reintegrations: [{ libelle: '', montant: n(v, 'B') }], deductions: [{ libelle: '', montant: n(v, 'C') }], taux: taux(p, 'is.taux'), chiffreAffaires: n(v, 'ca'), tauxMinimum: taux(p, 'is.minimum'), impotPaye: n(v, 'paye'), pertesReportables: n(v, 'pertes'), plafondPertes: 1 });
        const du = arrondi150(q.impotDu);
        return { resultats: [{ l: 'Pertes imputées (sans plafond en %)', v: q.imputationPertes }, { l: 'Bénéfice net imposable (D)', v: q.D }, { l: `IS au taux de ${pctCourt(taux(p, 'is.taux'))}`, v: q.impotTaux }, { l: `Minimum (${pctCourt(taux(p, 'is.minimum'))} du CA)`, v: q.minimum }, { l: 'IS dû, arrondi art. 150' + (q.minimumApplique ? ' (minimum)' : ''), v: du, fort: true }, { l: 'Supplément', v: r2(du - n(v, 'paye')), fort: true }],
          alertes: [{ niveau: 'info', t: 'Loi n° 23/053 : ne saisir que les pertes des trois exercices précédents (art. 51) ; aucun plafond en pourcentage, contrairement aux 60 % de l’IBP.' }] };
      }
      const nm = n(v, 'mois') > 0 && n(v, 'mois') < 12 ? Math.ceil(n(v, 'mois')) : 12, ca = n(v, 'ca'), petite = ca > 0 && ca < taux(p, 'ibp.seuil.pe');
      const r = IMP.consequencesBenefice({ baseDeclaree: n(v, 'A'), reintegrations: [{ libelle: '', montant: n(v, 'B') }], deductions: [{ libelle: '', montant: n(v, 'C') }], taux: taux(p, 'ibp.taux'), chiffreAffaires: ca, tauxMinimum: (taux(p, 'ibp.minimum') * nm) / 12, impotPaye: n(v, 'paye'), pertesReportables: n(v, 'pertes'), plafondPertes: taux(p, 'ibp.pertes') });
      return { resultats: [{ l: 'Pertes imputées (≤ 60 %)', v: r.imputationPertes }, { l: 'Base reconstituée (D)', v: r.D }, { l: 'Impôt au taux', v: r.impotTaux }, { l: `Minimum (1 % CA${nm < 12 ? `, ${nm}/12` : ''})`, v: r.minimum }, { l: 'Impôt dû' + (r.minimumApplique ? ' (minimum)' : ''), v: r.impotDu, fort: true }, { l: 'Supplément', v: r.supplement, fort: true }],
        alertes: petite ? [{ niveau: 'alerte', t: `Chiffre d’affaires inférieur à ${fmt(taux(p, 'ibp.seuil.pe'))} FC : sauf option écrite, c’est une petite ou une micro-entreprise. Utilisez le calcul « IBP des petites entreprises (avant 2026) ».` }] : [{ niveau: 'info', t: 'Ajoutez aux pertes l’impôt minimum payé les années de perte (art. 42, par. 1).' }] };
    } },
  { id: 'is.acomptes', groupe: 'IBP / IS', titre: 'Acomptes IS / IRPP (Loi 23/053)',
    sources: [{ doc: 'ISIRPP' }],
    champs: () => [{ k: 'ref', l: 'Impôt de référence' }],
    calcul: (v, p) => ({ table: { cols: ['Échéance', 'Montant'], rows: IMP.acomptesIS(n(v, 'ref'), [taux(p, 'is.acompte1'), taux(p, 'is.acompte2'), taux(p, 'is.acompte3')]).map((a) => [a.echeance, a.montant]) }, alertes: [{ niveau: 'info', t: 'Solde et déclaration au 30 avril N+1.' }] }) },
  { id: 'ibp.pe', groupe: 'IBP / IS', titre: 'IBP des petites entreprises (avant 2026)',
    sources: [{ doc: 'CI2023', loc: 'p. 171 à 174', art: 'art. 2 à 12 O.-L. 13/006' }],
    champs: () => [{ k: 'ca', l: 'Chiffre d’affaires annuel' }, { k: 'act', l: 'Activité principale', choix: [{ v: 'vente', l: 'Vente (1 %)' }, { v: 'service', l: 'Prestations de services (2 %)' }], def: 'vente' }],
    calcul: (v, p) => {
      const ca = n(v, 'ca'), micro = ca <= taux(p, 'ibp.seuil.micro');
      if (ca >= taux(p, 'ibp.seuil.pe')) return { resultats: [], alertes: [{ niveau: 'alerte', t: `À partir de ${fmt(taux(p, 'ibp.seuil.pe'))} FC pendant deux années de suite, le droit commun s’applique : utilisez « Base reconstituée et impôt ».` }] };
      if (micro) return { resultats: [{ l: 'Forfait annuel de la micro-entreprise (au plus tard le 30 avril)', v: taux(p, 'ibp.micro'), fort: true }], alertes: [{ niveau: 'info', t: 'Pas de vérification de comptabilité pour une micro-entreprise (art. 12).' }] };
      const du = r2(IPR.arrondi88(ca) * taux(p, v.act === 'service' ? 'ibp.pe.service' : 'ibp.pe.vente')), q1 = r2(du * taux(p, 'ibp.pe.quotite1'));
      return { resultats: [{ l: 'Impôt', v: du, fort: true }, { l: '1re quotité, 60 % (au plus tard le 31 janvier)', v: q1 }, { l: '2e quotité, 40 % (au plus tard le 30 avril)', v: r2(du - q1) }] };
    } },
  { id: 'irpp.pe', groupe: 'IBP / IS', titre: 'IRPP des petites entreprises (régime forfaitaire)',
    sources: [{ doc: 'ISIRPP' }],
    champs: () => [{ k: 'ca', l: 'Chiffre d’affaires annuel' }, { k: 'act', l: 'Activité', choix: [{ v: 'vente', l: 'Vente (1 %)' }, { v: 'service', l: 'Prestations de services (2 %)' }], def: 'vente' }],
    calcul: (v, p) => {
      const r = IMP.irppForfaitPE(n(v, 'ca'), v.act ?? 'vente', { vente: taux(p, 'irpp.pe.vente'), service: taux(p, 'irpp.pe.service') });
      const ca = n(v, 'ca'), max = taux(p, 'seuil.pe'), micro = taux(p, 'seuil.micro');
      const al: Sortie['alertes'] = [];
      if (ca > max) al.push({ niveau: 'alerte', t: `CA supérieur à ${fmt(max)} FC : ce n’est plus une petite entreprise, le régime réel s’applique.` });
      else if (ca > 0 && ca <= micro) al.push({ niveau: 'alerte', t: `CA jusqu’à ${fmt(micro)} FC : micro-entreprise, impôt forfaitaire propre à ce régime et non ce calcul.` });
      return { alertes: al, resultats: [{ l: 'Impôt', v: r.impot, fort: true }, { l: '1re quotité (60 %)', v: r.quotite1 }, { l: '2e quotité (40 %)', v: r.quotite2 }] };
    } },
  // ---------------------------------------------------------------- AMORTISSEMENTS
  { id: 'amort', groupe: 'Amortissements et provisions', titre: 'Plan d’amortissement fiscal',
    sources: [{ doc: 'SP2', loc: 'diapos 18-23', art: 'O.-L. 89-015 ; art. 43 ter ICR' }, { doc: 'SERIE_A' }],
    champs: () => [{ k: 'val', l: 'Valeur d’origine' }, { k: 'duree', l: 'Durée (années)' }, { k: 'mois', l: 'Mois de mise en service (1 à 12)', def: 1 },
      { k: 'meth', l: 'Méthode', choix: [{ v: 'lin', l: 'Linéaire' }, { v: 'deg', l: 'Dégressif' }, { v: 'exc', l: 'Exceptionnel (60 % la 1re année)' }], def: 'lin' }, { k: 'export', l: 'Part du CA à l’exportation (exceptionnel)', pct: true },
      { k: 'reg', l: 'Régime', choix: [{ v: 'avant', l: 'Jusqu’à 2025 (O.-L. 89-015)' }, { v: 'loi', l: 'Depuis 2026 (Loi n° 23/053)' }], def: 'avant' }],
    calcul: (v, p) => {
      const val = n(v, 'val'); const d = n(v, 'duree'); const m = Math.min(12, Math.max(1, n(v, 'mois') || 1));
      if (!val || !d) return { alertes: [{ niveau: 'info', t: 'Saisir la valeur et la durée.' }] };
      const al: Sortie['alertes'] = [];
      const loi = v.reg === 'loi';
      const coefs = loi ? { c1: taux(p, 'amort.degr.c1'), c2: taux(p, 'amort.degr.c2'), c3: taux(p, 'amort.degr.c3') } : AM.COEF_AVANT_2026;
      let tab;
      try {
        if (v.meth === 'deg' || v.meth === 'exc') {
          tab = AM.degressif(val, d, v.meth === 'exc', m, taux(p, 'amort.exc.taux'), coefs, loi ? 'art. 35 Loi 23/053' : 'art. 43 ter I');
          al.push({ niveau: 'info', t: `Coefficient ${fmt(AM.coefficientDegressif(d, coefs) ?? 0, 2).replace(/,?0+$/, '')} → taux dégressif ${pctCourt((1 / d) * (AM.coefficientDegressif(d, coefs) ?? 0))}. Réservé aux biens neufs de 4 à 20 ans, hors incorporels (${loi ? 'art. 31 à 35 Loi n° 23/053' : 'art. 43 ter F'}), sur option, régime réel.` });
          if (v.meth === 'exc') {
            if ((v.export ?? 0) < taux(p, 'amort.exc.export')) al.push({ niveau: 'erreur', t: 'Condition non remplie : CA à l’exportation < 20 % — amortissement exceptionnel non admis (entreprises industrielles fabriquant des produits ouvrés ou semi-ouvrés).' });
          }
        } else tab = AM.lineaire(val, d, m);
      } catch (e) {
        return { alertes: [{ niveau: 'erreur', t: (e as Error).message }] };
      }
      return { table: { cols: ['Année', 'Taux', 'Dotation', 'Cumul', 'VNC', 'Note'], rows: tab.map((a) => [a.annee, pctCourt(a.taux), a.dotation, a.cumul, a.vnc, a.note ?? '']) }, alertes: al };
    } },
  { id: 'reeval', groupe: 'Amortissements et provisions', titre: 'Défaut de réévaluation (astreinte ou ancienne amende)',
    sources: [{ doc: 'CI2023', loc: 'p. 159', art: 'art. 20 O.-L. 89-017 (mod. LF n° 22/071)' }, { doc: 'SP2', loc: 'chap. 6', art: 'art. 20 O.-L. 89-017' }],
    champs: () => [{ k: 'regime', l: 'Texte applicable', choix: [{ v: 'astreinte', l: 'Exercices 2023 à 2025 : astreinte par jour' }, { v: 'ancien', l: 'Avant 2023 : amende du cours (à confirmer)' }], def: 'astreinte' }, { k: 'jours', l: 'Jours écoulés jusqu’à la régularisation (astreinte)' }, { k: 'val', l: 'Valeur des immobilisations non réévaluées (ancienne amende)' }, { k: 'rec', l: 'Infraction (ancienne amende)', choix: [{ v: 'non', l: 'Première infraction (2 %)' }, { v: 'oui', l: 'Récidive (4 %)' }], def: 'non' }],
    calcul: (v, p) => v.regime !== 'ancien' ? {
      resultats: [{ l: 'Astreinte : jours × ' + fmt(taux(p, 'reeval.astreinte'), 0) + ' FC', v: r2(Math.max(0, n(v, 'jours')) * taux(p, 'reeval.astreinte')), fort: true }],
      alertes: [{ niveau: 'info', t: 'O.-L. 89-017 abrogée à partir de 2026 (art. 152 Loi n° 23/053).' }],
    } : ({ resultats: [{ l: 'Amende', v: AM.amendeReevaluation(n(v, 'val'), v.rec === 'oui', { normal: taux(p, 'reeval.amende'), recidive: taux(p, 'reeval.amende.recidive') }), fort: true }] }) },
  { id: 'minier', groupe: 'Amortissements et provisions', titre: 'Provisions minières (art. 257, 258 et 258 bis Code minier)',
    sources: [{ doc: 'SP2', loc: 'diapos 72-73' }, { doc: 'CM2018', loc: 'JO 3/05/2018, p. 145-146', art: 'art. 257, 258, 258 bis' }, { doc: 'RM2018', art: 'art. 410' }],
    champs: () => [
      { k: 'exo', l: 'Exercice', choix: [{ v: '2018', l: 'Clos depuis le 9/03/2018 (Loi 18/001 : gisement 0,5 % du CA)' }, { v: '2002', l: 'Antérieur (rédaction 2002 : gisement 5 % du bénéfice)' }], def: '2018' },
      { k: 'ben', l: 'Bénéfice imposable de l’exercice (rédaction 2002 seulement)' }, { k: 'ca', l: 'Chiffre d’affaires' },
      { k: 'g', l: 'Dotation provision reconstitution des gisements' }, { k: 'r', l: 'Dotation provision réhabilitation du site' },
      { k: 'sur', l: 'Provision ou sûreté financière environnementale déjà constituée (art. 258 al. 4)' }, { k: 'com', l: 'Dotation développement communautaire (art. 258 bis)' }],
    calcul: (v, p) => {
      if (v.exo === '2002') {
        const r = AM.provisionsMinieres({ beneficeImposable: n(v, 'ben'), ca: n(v, 'ca'), dotationGisement: n(v, 'g'), dotationRehabilitation: n(v, 'r') }, { gisement: taux(p, 'min.prov.benef'), rehab: taux(p, 'min.prov.ca') });
        return { resultats: [{ l: 'Plafond gisement (5 % bénéfice)', v: r.plafondGisement }, { l: 'Excédent à réintégrer', v: r.excedentGisement, fort: true }, { l: 'Plafond réhabilitation (0,5 % CA)', v: r.plafondRehabilitation }, { l: 'Excédent à réintégrer', v: r.excedentRehabilitation, fort: true }],
          alertes: [{ niveau: 'info', t: 'Gisement : emploi sous 3 ans, sinon réintégration au 4e exercice. Réhabilitation : emploi sous 10 ans, sinon réintégration au 11e exercice.' }] };
      }
      const ca = n(v, 'ca');
      const tg = taux(p, 'min.prov.gisement.ca'), tr = taux(p, 'min.prov.ca'), tc = taux(p, 'min.prov.communautaire');
      const pg = r2(ca * tg), prb = r2(ca * tr), pr = r2(Math.max(0, prb - n(v, 'sur'))), mc = r2(ca * tc);
      const al: { niveau: 'info' | 'alerte' | 'erreur' | 'ok'; t: string }[] = [{ niveau: 'info', t: 'Art. 257 : emploi en recherches sur le territoire national sous 3 ans, sinon réintégration au 4e exercice. Art. 258 : emploi sous 10 ans, sinon réintégration au 11e exercice.' }];
      if (n(v, 'com') > 0 && n(v, 'com') < mc) al.push({ niveau: 'alerte', t: `Dotation communautaire inférieure au minimum de ${pctCourt(tc)} du CA (art. 258 bis) : obligation du cahier des charges à vérifier.` });
      return { resultats: [
        { l: `Plafond gisement (${pctCourt(tg)} du CA, art. 257)`, v: pg }, { l: 'Excédent à réintégrer', v: r2(Math.max(0, n(v, 'g') - pg)), fort: true },
        { l: `Plafond réhabilitation brut (${pctCourt(tr)} du CA)`, v: prb }, { l: 'Plafond après déduction de la sûreté (art. 258 al. 4)', v: pr },
        { l: 'Excédent à réintégrer', v: r2(Math.max(0, n(v, 'r') - pr)), fort: true },
        { l: `Dotation communautaire minimale (${pctCourt(tc)} du CA)`, v: mc },
      ], alertes: al };
    } },
  { id: 'minier.redevance', groupe: 'Fiscalité minière', titre: 'Redevance minière et répartition (art. 240-242 ; décret 23/32)',
    sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 137-138', art: 'art. 240 à 242' }, { doc: 'D23032', art: 'art. 526 RM' }],
    champs: () => [{ k: 'vcb', l: 'Valeur commerciale brute du produit marchand' }, { k: 'cat', l: 'Catégorie (art. 241)', choix: MIN.CATEGORIES_REDEVANCE.map((c) => ({ v: c.id, l: `${c.lettre}. ${c.libelle} – ${pctCourt(c.taux)}` })), def: 'nonferreux' }, { k: 'decl', l: 'Redevance déclarée / payée' }],
    calcul: (v) => {
      const r = MIN.redevanceMiniere(n(v, 'vcb'), String(v.cat) as MIN.CategorieRedevance);
      const rep = MIN.repartitionRedevance(r.montant);
      const ecart = r2(r.montant - n(v, 'decl'));
      return { resultats: [{ l: `Redevance due (${pctCourt(r.taux)})`, v: r.montant, fort: true }, { l: 'Écart dû − déclaré', v: ecart, fort: true }],
        table: { cols: ['Bénéficiaire', 'Art. 242 CM (loi)', 'Décret 23/32'], rows: [0, 1, 2, 3, 4].map((i) => [rep.decret[i]?.beneficiaire ?? '', rep.loi[i]?.montant ?? '—', rep.decret[i]?.montant ?? '—']) },
        alertes: [{ niveau: 'info', t: 'Répartition : l’art. 242 du Code minier (loi) et le décret n° 23/32 divergent ; les deux sont affichés, la hiérarchie des normes est à apprécier par le service. Redevance déductible de l’IBP (art. 255).' }, ...(ecart > 0.5 ? [{ niveau: 'alerte' as const, t: 'Redevance insuffisante : recoupement avec les notes de débit et de perception et la déclaration d’origine et de vente (RM art. 523).' }] : [])] };
    } },
  { id: 'minier.superprofits', groupe: 'Fiscalité minière', titre: 'Impôt spécial sur les profits excédentaires (art. 251 bis ; RM 530 bis)',
    sources: [{ doc: 'CM2018', loc: 'JO 3/05/2018, p. 141', art: 'art. 251 bis' }, { doc: 'RM2018', loc: 'JO 12/06/2018, p. 297', art: 'art. 530 bis' }],
    champs: () => [{ k: 'pe', l: 'Prix de vente moyen de l’étude de faisabilité' }, { k: 'pm', l: 'Prix de vente moyen effectif de l’exercice' }, { k: 'ebee', l: 'EBE prévu par l’étude pour l’exercice' }, { k: 'ebex', l: 'EBE effectif de l’exercice' }, { k: 'decl', l: 'Impôt spécial déclaré' }],
    calcul: (v, p) => {
      const r = MIN.superprofits({ ebeExercice: n(v, 'ebex'), ebeEtude: n(v, 'ebee'), prixMoyen: n(v, 'pm'), prixEtude: n(v, 'pe') }, { seuil: taux(p, 'min.sp.seuil'), taux: taux(p, 'min.sp.taux') });
      return { resultats: [{ l: 'Hausse des prix par rapport à l’étude', v: r.ecartPrix, pct: true }, { l: 'Assiette (EBE − EBE étude × 1,25)', v: r.assiette }, { l: 'Impôt spécial (50 %)', v: r.impot, fort: true }, { l: 'Écart dû − déclaré', v: r2(r.impot - n(v, 'decl')), fort: true }],
        alertes: [{ niveau: r.applicable ? 'alerte' : 'info', t: r.applicable ? 'Hausse supérieure à 25 % : impôt applicable, par produit ; ni R&D ni déficits antérieurs (RM art. 530 bis) ; le revenu soumis n’est pas imposable à l’IBP.' : 'Hausse inférieure ou égale à 25 % : impôt spécial non applicable.' }] };
    } },
  { id: 'irpp.pv84', groupe: 'IPR / IRPP / IERE', titre: 'Plus-value d’un particulier : base (art. 84) et retenue de 20 %',
    sources: [{ doc: 'LOI23053', loc: 'p. 33', art: 'art. 83-84' }, { doc: 'LOI23053', loc: 'p. 40', art: 'art. 120' }, { doc: 'KABWA_IRPP', loc: 'p. 23-24' }],
    champs: () => [{ k: 'pc', l: 'Prix de cession' }, { k: 'fc', l: 'Frais du vendeur' }, { k: 'pa', l: 'Prix d’acquisition (0 si indéterminable)' }, { k: 'fa', l: 'Frais d’acquisition justifiés (vide = forfait 10 %)' },
      { k: 'nat', l: 'Nature', choix: [{ v: 'immeuble', l: 'Immeuble' }, { v: 'autre', l: 'Autre bien ou droit' }, { v: 'gratuit', l: 'Bien reçu à titre gratuit (autre qu’un immeuble)' }, { v: 'immgratuit', l: 'Immeuble reçu à titre gratuit' }], def: 'immeuble' }, { k: 'tr', l: 'Travaux justifiés (vide = forfait 15 %, immeuble)' }],
    calcul: (v, p) => {
      const t = { frais: taux(p, 'irpp.pv.frais'), travaux: taux(p, 'irpp.pv.travaux'), forfait: taux(p, 'irpp.pv.forfait') };
      const vide = (k: string) => v[k] === undefined || v[k] === '';
      const r = basePlusValue({ prixCession: n(v, 'pc'), fraisCession: n(v, 'fc'), prixAcquisition: n(v, 'pa'), acquisInconnue: !n(v, 'pa'), gratuit: v.nat === 'gratuit' || v.nat === 'immgratuit',
        fraisJustifies: !vide('fa'), fraisAcquisition: n(v, 'fa'), immobilier: v.nat === 'immeuble' || v.nat === 'immgratuit', travauxJustifies: !vide('tr'), travaux: n(v, 'tr') }, t);
      const retenue = arrondi150(r.plusValue * taux(p, 'irpp.pv'));
      return { resultats: [{ l: 'Prix de cession net', v: r.cessionNette }, { l: 'Frais d’acquisition retenus', v: r.frais }, { l: 'Travaux retenus', v: r.travaux }, { l: 'Prix d’acquisition majoré', v: r.acquisition }, { l: 'Plus-value imposable', v: r.plusValue, fort: true }, { l: 'Retenue de 20 % (arrondie, art. 150)', v: retenue, fort: true }],
        alertes: [{ niveau: 'info', t: r.forfaitTotal ? 'Prix d’acquisition indéterminable : 75 % de la valeur de cession (art. 84, 5°).' : 'Exonérations à vérifier avant tout calcul : résidence principale, meubles, voiture, terrain agricole, indemnité d’assurance (art. 83).' }, ...(r.forfaitTotal ? [] : [{ niveau: 'alerte' as const, t: 'L’art. 84 parle d’un prix d’acquisition « en monnaie constante ». Je n’ai pas trouvé la méthode de réévaluation : elle n’est pas appliquée ici.' }])] };
    } },
  // ---------------------------------------------------------------- ANALYSE FINANCIÈRE
  { id: 'cafg', groupe: 'Analyse des états financiers', titre: 'CAFG – méthodes additive et soustractive', csp: true,
    sources: [{ doc: 'CSP', loc: 'diapo 41' }],
    champs: () => [
      { k: 'ebe', l: 'EBE (134)' }, { k: 'c781', l: '781 Transferts de charges' }, { k: 'c77', l: '77 Revenus financiers' }, { k: 'c787', l: '787' }, { k: 'c84', l: '84 Produits HAO' }, { k: 'c88', l: '88 Subventions d’équilibre' },
      { k: 'c67', l: '67 Frais financiers' }, { k: 'c83', l: '83 Charges HAO' }, { k: 'c87', l: '87 Participation' }, { k: 'c89', l: '89 Impôts sur le résultat' },
      { k: 'rn', l: 'Résultat net (13)' }, { k: 'c82', l: '82 Produits de cessions' }, { k: 'c81', l: '81 Valeurs comptables des cessions' }, { k: 'c68', l: '68 Dotations amortissements' }, { k: 'c69', l: '69 Dotations provisions' }, { k: 'c79', l: '79 Reprises' }],
    calcul: (v) => {
      const a = CSP.cafgAdditive({ ebe: n(v, 'ebe'), c781: n(v, 'c781'), c77: n(v, 'c77'), c787: n(v, 'c787'), c84: n(v, 'c84'), c88: n(v, 'c88'), c67: n(v, 'c67'), c83: n(v, 'c83'), c87: n(v, 'c87'), c89: n(v, 'c89') });
      const s = CSP.cafgSoustractive({ resultatNet: n(v, 'rn'), c82: n(v, 'c82'), c81: n(v, 'c81'), c68: n(v, 'c68'), c69: n(v, 'c69'), c79: n(v, 'c79') });
      return { resultats: [{ l: 'CAFG additive', v: a, fort: true }, { l: 'CAFG soustractive', v: s, fort: true }, { l: 'Écart entre les deux méthodes', v: r2(a - s) }] };
    } },
  { id: 'ratios', groupe: 'Analyse des états financiers', titre: 'Ratios du compte de résultat (stocks vendus, matières, marge)', csp: true,
    sources: [{ doc: 'CSP', loc: 'diapos 49-50' }],
    champs: () => [{ k: 'TA', l: 'TA – Ventes de marchandises' }, { k: 'RA', l: 'RA – Achats de marchandises' }, { k: 'RB', l: 'RB – Variation de stocks de marchandises (±)' }, { k: 'RC', l: 'RC – Achats de matières' }, { k: 'RD', l: 'RD – Variation de stocks de matières (±)' }, { k: 'prod', l: 'Productions (TB + TC + TD ± TE + TF)' }],
    calcul: (v) => ({ resultats: [
      { l: 'Évolution des stocks vendus = (RA ± RB) / TA', v: CSP.ratioStocksVendus(n(v, 'RA'), n(v, 'RB'), n(v, 'TA')), pct: true },
      { l: 'Taux de marge brute sur ventes = (TA − (RA ± RB)) / TA', v: CSP.tauxMargeCommerciale(n(v, 'TA'), n(v, 'RA'), n(v, 'RB')), pct: true, fort: true },
      { l: 'Taux de marge sur coût d’achat = (TA − coût) / coût', v: CA.tauxMargeBrute(n(v, 'TA'), n(v, 'RA') + n(v, 'RB')), pct: true },
      { l: 'Matières consommées = (RC ± RD) / productions', v: CSP.ratioMatieresConsommees(n(v, 'RC'), n(v, 'RD'), n(v, 'prod')), pct: true }],
      alertes: [{ niveau: 'info', t: 'Comparer à la moyenne du secteur, au taux officiel et aux exercices N-1, N-2 ; une forte fluctuation est une situation atypique (diapo 49). Marge négative : régulariser la TVA déduite.' }] }) },
  { id: 'dividendes', groupe: 'Analyse des états financiers', titre: 'Rapprochement des capitaux propres (distribution)', csp: true,
    sources: [{ doc: 'CSP', loc: 'diapo 59' }, { doc: 'SERIE_A' }],
    champs: () => [{ k: 'fpN1', l: 'Fonds propres N-1 (y compris résultat N-1)' }, { k: 'fpN', l: 'Fonds propres N hors résultat N' }, { k: 'apports', l: 'Apports / augmentations de capital de l’exercice' }],
    calcul: (v, p) => {
      const d = r2(n(v, 'fpN1') + n(v, 'apports') - n(v, 'fpN'));
      return { resultats: [{ l: 'Montant distribué (diminution inexpliquée)', v: d, fort: true }, { l: 'IM correspondant (20 %)', v: r2(Math.max(0, d) * taux(p, 'im.taux')) }],
        alertes: [{ niveau: 'info', t: 'Vérifier les PV d’assemblée générale, notes 31 et 48, la nature de la société et le statut des associés.' }] };
    } },
  // ---------------------------------------------------------------- PÉNALITÉS
  { id: 'pen', groupe: 'Pénalités et intérêts', titre: 'Pénalités d’assiette et intérêt de retard',
    sources: [{ doc: 'AVIS', loc: 'diapos 20-21', art: 'art. 89 Loi 004/2003' }, { doc: 'SERIE_D' }],
    champs: () => [{ k: 'p', l: 'Principal (supplément d’impôt)' }, { k: 'r1', l: 'Réintégrations en 1re infraction' }, { k: 'r2', l: 'Réintégrations en récidive' },
      { k: 'proc', l: 'Procédure', choix: [{ v: 'contradictoire', l: 'Contradictoire (20 % / 40 %)' }, { v: 'office', l: 'Taxation d’office (50 % / 100 %)' }], def: 'contradictoire' },
      { k: 'ech', l: 'Date limite de paiement de l’impôt', date: true }, { k: 'notif', l: 'Date de notification', date: true }],
    calcul: (v, p) => {
      const pr = PEN.penaliteProrata(n(v, 'p'), n(v, 'r1') || (n(v, 'r2') ? 0 : 1), n(v, 'r2'), v.proc ?? 'contradictoire', { c: taux(p, 'pen.contradictoire'), cr: taux(p, 'pen.contradictoire.recidive'), o: taux(p, 'pen.office'), or: taux(p, 'pen.office.recidive') });
      const mois = v.ech && v.notif ? PEN.moisRetardAssiette(v.ech, v.notif) : 0;
      const it = PEN.interetRetard(n(v, 'p'), mois, taux(p, 'int.retard'), taux(p, 'int.retard.plafond'));
      const tot = r2(pr.total + it.montant);
      return { resultats: [{ l: 'Pénalité (1re infraction)', v: pr.premiere }, { l: 'Pénalité (récidive)', v: pr.recidive }, { l: 'Nombre de mois de retard', v: mois }, { l: `Intérêt de retard (${pctCourt(it.taux)}${it.plafonne ? ', plafonné' : ''})`, v: it.montant },
        { l: 'Total pénalités', v: tot, fort: true }, { l: 'Part Trésor (principal + 50 %)', v: r2(n(v, 'p') + tot * taux(p, 'pen.part.tresor')) }, { l: 'Part DGI (50 %)', v: r2(tot * (1 - taux(p, 'pen.part.tresor'))) }],
        alertes: [{ niveau: 'info', t: 'Mois comptés du 1er jour du mois suivant l’échéance au dernier jour du mois de notification (corrigé série D).' }, ...(v.ech && v.ech < '2019' ? [{ niveau: 'alerte' as const, t: ART89 }] : [])] };
    } },
  { id: 'moratoire', groupe: 'Pénalités et intérêts', titre: 'Intérêt moratoire de recouvrement (art. 91)',
    sources: [{ doc: 'ANX1', art: 'art. 91' }, { doc: 'ANX2' }],
    champs: () => [{ k: 'p', l: 'Montant dû' }, { k: 'ech', l: 'Date où l’impôt aurait dû être payé', date: true }, { k: 'pay', l: 'Date du paiement effectif', date: true }],
    calcul: (v, p) => {
      const mois = v.ech && v.pay ? PEN.moisRetardMoratoire(v.ech, v.pay) : 0;
      const r = PEN.interetMoratoire(n(v, 'p'), mois, taux(p, 'int.moratoire'));
      return { resultats: [{ l: 'Mois (tout mois commencé compté)', v: mois }, { l: `Intérêt moratoire (${pctCourt(r.taux)})`, v: r.montant, fort: true }], ...(v.ech && v.ech < '2021' ? { alertes: [{ niveau: 'alerte' as const, t: ART91 }] } : {}) };
    } },
];
