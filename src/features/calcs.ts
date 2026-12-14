import type { Source } from '../knowledge/sources';
import type { Ligne } from '../engine/num';
import { r2 } from '../engine/num';
import * as CA from '../engine/ca';
import * as IPR from '../engine/ipr';
import * as IMP from '../engine/impots';
import * as TVA from '../engine/tva';
import * as AM from '../engine/amort';
import * as CSP from '../engine/csp';
import * as PEN from '../engine/penalites';
import { taux, type Parametres } from '../state/store';

export interface Champ { k: string; l: string; pct?: boolean; date?: boolean; choix?: { v: string; l: string }[]; def?: number | string }
export interface Sortie { lignes?: Ligne[]; resultats?: { l: string; v: number; pct?: boolean; fort?: boolean }[]; alertes?: { niveau: 'erreur' | 'alerte' | 'info' | 'ok'; t: string }[]; table?: { cols: string[]; rows: (string | number)[][] } }
export interface Calc { id: string; groupe: string; titre: string; sources: Source[]; champs: (p: Parametres) => Champ[]; calcul: (v: Record<string, any>, p: Parametres) => Sortie; csp?: boolean }

const n = (v: Record<string, any>, k: string) => (typeof v[k] === 'number' ? v[k] : 0);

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
  { id: 'tva.decl', groupe: 'TVA', titre: 'Déclaration mensuelle de TVA – calcul des lignes 22 à 28',
    sources: [{ doc: 'FORM_TVA' }],
    champs: () => [
      { k: 'b9', l: 'b9 – TVA collectée totale' }, { k: 'd10', l: 'd10 – TVA prestataires non établis' }, { k: 'h18', l: 'h18 – Régularisations à reverser' },
      { k: 'g17', l: 'g17 – TVA déductible (après prorata)' }, { k: 'h20', l: 'h20 – Régularisations en faveur' }, { k: 'b5', l: 'b5 – TVA retenue / imputée à la source' }, { k: 'i24', l: 'i24 – Crédit imputé / demandé' }],
    calcul: (v) => {
      const r = TVA.calculDeclTVA({ b5: n(v, 'b5'), b9: n(v, 'b9'), d10: n(v, 'd10'), g17: n(v, 'g17'), h18: n(v, 'h18'), h20: n(v, 'h20'), i24: n(v, 'i24') });
      return { resultats: [{ l: 'Solde (b9 + d10 + h18 − g17 − h20 − b5)', v: r.solde }, { l: 'TVA à verser', v: r.aVerser, fort: true }, { l: 'Crédit (i23)', v: r.i23 }, { l: 'Crédit reportable (i23 − i24)', v: r.creditReportable }],
        alertes: [{ niveau: 'info', t: 'Échéance : le 15 du mois suivant (formulaire DGI).' }] };
    } },
  { id: 'tva.regul', groupe: 'TVA', titre: 'Régularisation de TVA sur immobilisations (art. 50)',
    sources: [{ doc: 'ANX1', loc: 'point X', art: 'art. 50 OL 10/001' }, { doc: 'SP2' }],
    champs: () => [{ k: 'tva', l: 'TVA déduite à l’acquisition' }, { k: 'nature', l: 'Nature du bien', choix: [{ v: 'meuble', l: 'Bien meuble (5 ans)' }, { v: 'immeuble', l: 'Immeuble (20 ans)' }], def: 'meuble' }, { k: 'acq', l: 'Date d’acquisition', date: true }, { k: 'evt', l: 'Date de cession / changement', date: true }],
    calcul: (v) => {
      if (!v.acq || !v.evt) return { alertes: [{ niveau: 'info', t: 'Saisir les deux dates.' }] };
      const r = TVA.regularisationTVA(n(v, 'tva'), v.nature ?? 'meuble', v.acq, v.evt);
      return { resultats: [{ l: 'Années (ou fractions) écoulées', v: r.ecoulees }, { l: 'Années restant à courir', v: r.restantes }, { l: `TVA à régulariser = TVA × ${r.restantes}/${r.delai}`, v: r.montant, fort: true }] };
    } },
  { id: 'tva.prorata', groupe: 'TVA', titre: 'Prorata de déduction',
    sources: [{ doc: 'SERIE_A', loc: 'cas prorata (arrondi à l’unité supérieure)' }],
    champs: () => [{ k: 'imp', l: 'CA ouvrant droit à déduction (imposable)' }, { k: 'tot', l: 'CA total' }, { k: 'tvaSup', l: 'TVA supportée' }],
    calcul: (v) => {
      const p = TVA.prorataDeduction(n(v, 'imp'), n(v, 'tot'));
      const arr = Math.ceil(p * 100 - 1e-9) / 100;
      return { resultats: [{ l: 'Prorata exact', v: p, pct: true }, { l: 'Prorata arrondi à l’unité supérieure (corrigé série A)', v: arr, pct: true }, { l: 'TVA déductible (prorata arrondi)', v: r2(n(v, 'tvaSup') * arr), fort: true }] };
    } },
  // ---------------------------------------------------------------- IPR
  { id: 'ipr.bareme', groupe: 'IPR / IRPP / IERE', titre: 'IPR / IRPP au barème progressif (plafond 30 %)',
    sources: [{ doc: 'SERIE_C', loc: 'onglet BAREME IPR' }, { doc: 'ISIRPP' }, { doc: 'SP1', loc: 'chap. 3' }],
    champs: () => [{ k: 'base', l: 'Base imposable' }, { k: 'per', l: 'Période', choix: [{ v: 'mensuel', l: 'Mensuelle' }, { v: 'annuel', l: 'Annuelle' }], def: 'mensuel' }],
    calcul: (v, p) => {
      const r = IPR.calculIPR(n(v, 'base'), v.per ?? 'mensuel', taux(p, 'ipr.plafond'));
      return { resultats: [{ l: 'Impôt au barème', v: r.impotBareme }, { l: 'Plafond 30 % de la base', v: r.plafond }, { l: 'Impôt dû', v: r.impot, fort: true }, { l: 'Taux effectif', v: r.tauxEffectif, pct: true }],
        alertes: [{ niveau: 'info', t: `Seuil mensuel du plafond (calcul exact) : ${IPR.seuilPlafond(taux(p, 'ipr.plafond')).toLocaleString('fr-FR')} FC. Le cours imprime 6.945.000 FC (écart signalé).` }] };
    } },
  { id: 'ipr.salarie', groupe: 'IPR / IRPP / IERE', titre: 'Liquidation d’une rémunération (logement, transport, QPO, IERE)',
    sources: [{ doc: 'SP1', loc: 'chap. 3' }, { doc: 'ANX1', loc: 'point V' }, { doc: 'SERIE_A', loc: 'cas expatrié' }],
    champs: () => [
      { k: 'brut', l: 'Salaires, primes et avantages imposables (hors logement/transport)' }, { k: 'log', l: 'Indemnité de logement versée' },
      { k: 'trans', l: 'Indemnité de transport versée' }, { k: 'tarif', l: 'Tarif d’une course (taxi cadres / bus autres)' }, { k: 'soins', l: 'Soins médicaux exagérés (part imposable)' },
      { k: 'exp', l: 'Statut', choix: [{ v: 'nat', l: 'National' }, { v: 'exp', l: 'Expatrié' }, { v: 'expmin', l: 'Expatrié – code minier' }], def: 'nat' }, { k: 'smig', l: 'SMIG du pays d’origine (expatrié, base minimale)' }],
    calcul: (v, p) => {
      const trLegal = IPR.transportLegal(n(v, 'tarif'), taux(p, 'ipr.jours.transport'), taux(p, 'ipr.transport.courses'));
      const trExc = Math.max(0, n(v, 'trans') - trLegal);
      const exp = v.exp === 'exp' || v.exp === 'expmin';
      const r = IPR.liquiderSalaire({ brutImposable: n(v, 'brut'), logement: n(v, 'log'), transportExcedent: trExc, soinsExcedent: n(v, 'soins'), expatrie: exp, smigPaysOrigine: n(v, 'smig') || undefined },
        { qpo: taux(p, 'ipr.qpo'), plafond: taux(p, 'ipr.plafond'), iere: v.exp === 'expmin' ? taux(p, 'iere.minier') : taux(p, 'iere.taux') });
      return { resultats: [
        { l: 'Logement extra-légal (au-delà de 30 % du brut)', v: r.logementImposable }, { l: 'Transport légal (tarif × jours × courses)', v: trLegal }, { l: 'Transport extra-légal', v: r2(trExc) },
        { l: 'Rémunération brute imposable', v: r.brutRetenu }, { l: 'Cotisation CNSS (QPO)', v: r.qpo }, { l: 'Base IPR', v: r.baseIPR },
        { l: 'IPR dû' + (r.ipr.plafonne ? ' (plafonné à 30 %)' : ''), v: r.ipr.impot, fort: true }, ...(exp ? [{ l: 'IERE (sur le brut)', v: r.iere, fort: true }] : [])] };
    } },
  { id: 'ipr.dmu', groupe: 'IPR / IRPP / IERE', titre: 'Charges assises sur la masse salariale (DMU)',
    sources: [{ doc: 'FORM_DMU' }],
    champs: (p) => [{ k: 'masse', l: 'Masse salariale' }, { k: 'inpp', l: 'Taux INPP applicable (selon formulaire)', pct: true, def: taux(p, 'inpp.1') }],
    calcul: (v, p) => {
      const c = IPR.chargesDMU(n(v, 'masse'), { onem: taux(p, 'onem'), inpp: v.inpp ?? taux(p, 'inpp.1'), cnssPension: taux(p, 'cnss.pension'), cnssPF: taux(p, 'cnss.pf'), cnssRP: taux(p, 'cnss.rp') });
      return { resultats: [{ l: 'ONEM', v: c.onem }, { l: 'INPP', v: c.inpp }, { l: 'CNSS pensions', v: c.cnssPension }, { l: 'CNSS prestations familiales', v: c.cnssPF }, { l: 'CNSS risques professionnels', v: c.cnssRP }] };
    } },
  // ---------------------------------------------------------------- IM / IBPPE
  { id: 'im.reint', groupe: 'IM / IBPPE', titre: 'Impôt mobilier sur réintégrations (art. 15 bis)',
    sources: [{ doc: 'SERIE_D' }],
    champs: (p) => [{ k: 'm', l: 'Réintégration (ex. CA éludé)' }, { k: 'ibp', l: 'Taux IBP à déduire', pct: true, def: taux(p, 'ibp.taux') }],
    calcul: (v, p) => {
      const r = IMP.imSurReintegration(n(v, 'm'), v.ibp ?? taux(p, 'ibp.taux'), taux(p, 'im.taux'));
      return { resultats: [{ l: 'Base IM (nette d’IBP)', v: r.base }, { l: 'Impôt mobilier', v: r.impot, fort: true }] };
    } },
  { id: 'im.nonactifs', groupe: 'IM / IBPPE', titre: 'IM – quote-part des associés non actifs',
    sources: [{ doc: 'ANX1', loc: 'point III', art: 'art. 13 § 2 et 15 OL 69/009' }],
    champs: () => [{ k: 'm', l: 'Montant (ex. CA éludé)' }, { k: 'q', l: 'Part des associés non actifs', pct: true }],
    calcul: (v, p) => {
      const r = IMP.imQuotePartNonActifs(n(v, 'm'), n(v, 'q'), taux(p, 'im.taux'));
      return { resultats: [{ l: 'Base IM', v: r.base }, { l: 'Impôt mobilier', v: r.impot, fort: true }] };
    } },
  { id: 'im.redev', groupe: 'IM / IBPPE', titre: 'IM sur redevances (30 % de charges forfaitaires)',
    sources: [{ doc: 'SP2' }, { doc: 'SP1', loc: 'chap. 5' }],
    champs: () => [{ k: 'm', l: 'Redevances brutes' }],
    calcul: (v, p) => {
      const r = IMP.imRedevances(n(v, 'm'), taux(p, 'im.redevance.charges'), taux(p, 'im.taux'));
      return { resultats: [{ l: 'Base nette (70 %)', v: r.base }, { l: 'Impôt mobilier', v: r.impot, fort: true }] };
    } },
  { id: 'im.etrangere', groupe: 'IM / IBPPE', titre: 'IM forfaitaire des sociétés de droit étranger',
    sources: [{ doc: 'SP2', loc: 'diapo 77' }],
    champs: () => [{ k: 'm', l: 'Revenus réalisés et imposés (IBP et impôt sur les revenus locatifs)' }, { k: 'type', l: 'Nature', choix: IMP.BASES_IM_ETRANGERES.map((b) => ({ v: b.id, l: `${b.libelle} – ${b.taux * 100} % (${b.art})` })), def: 'actions' }],
    calcul: (v, p) => {
      const b = IMP.BASES_IM_ETRANGERES.find((x) => x.id === (v.type ?? 'actions'))!;
      const r = IMP.imForfaitaireEtrangere(n(v, 'm'), b.taux, taux(p, 'im.taux'));
      return { resultats: [{ l: 'Base forfaitaire', v: r.base }, { l: 'Impôt mobilier', v: r.impot, fort: true }] };
    } },
  { id: 'im.prime', groupe: 'IM / IBPPE', titre: 'Prime de remboursement des obligations',
    sources: [{ doc: 'CSP', loc: 'diapo 60' }],
    champs: () => [{ k: 'nb', l: 'Nombre d’obligations remboursées' }, { k: 'nbTot', l: 'Nombre d’obligations portant intérêt' }, { k: 'nom', l: 'Valeur nominale' }, { k: 'em', l: 'Prix d’émission' }, { k: 'ti', l: 'Taux d’intérêt annuel', pct: true }],
    calcul: (v, p) => {
      const prime = IMP.primeRemboursement(n(v, 'nb'), n(v, 'nom'), n(v, 'em'), 0).prime;
      const interets = IMP.primeRemboursement(n(v, 'nbTot'), n(v, 'nom'), n(v, 'em'), n(v, 'ti')).interets;
      return { resultats: [{ l: 'Prime de remboursement (imposable à l’IM)', v: prime }, { l: 'Intérêts obligataires (6711)', v: interets }, { l: 'IM sur prime + intérêts', v: r2((prime + interets) * taux(p, 'im.taux')), fort: true }],
        alertes: [{ niveau: 'info', t: 'Exemple du cours : 1 000 obligations remboursées sur 10 000, nominal 100, émission 80, 6 % → prime 20 000 en sus de 60 000 d’intérêts.' }] };
    } },
  { id: 'ibppe', groupe: 'IM / IBPPE', titre: 'IBPPE – prestataires non-résidents (net / 86 × 100)',
    sources: [{ doc: 'ANX1', loc: 'point IV', art: 'art. 27 OL 69/009' }, { doc: 'DG', loc: 'lettre 0023/2022 (14 %)' }],
    champs: () => [{ k: 'net', l: 'Prestation effectivement payée (net)' }, { k: 'decl', l: 'Base déjà déclarée' }],
    calcul: (v, p) => {
      const r = IMP.ibppeLigne(n(v, 'net'), n(v, 'decl'), taux(p, 'ibppe.taux'));
      return { resultats: [{ l: 'Base brute', v: r.brut }, { l: 'Écart non déclaré', v: r.ecart, fort: true }, { l: 'IBPPE sur l’écart', v: r.impot, fort: true }] };
    } },
  // ---------------------------------------------------------------- IBP / IS
  { id: 'ibp.base', groupe: 'IBP / IS', titre: 'Base reconstituée et impôt (minimum 1 % du CA, pertes 60 %)',
    sources: [{ doc: 'FORM_IBP' }, { doc: 'ISIRPP' }, { doc: 'ANX1', loc: 'B.I' }, { doc: 'SP2', art: 'art. 42 ICR' }],
    champs: () => [{ k: 'A', l: 'Base déclarée (A)' }, { k: 'B', l: 'Réintégrations (B)' }, { k: 'C', l: 'Déductions (C)' }, { k: 'pertes', l: 'Pertes reportables' }, { k: 'ca', l: 'Chiffre d’affaires (compte 70)' }, { k: 'paye', l: 'Impôt payé au 1er degré' }],
    calcul: (v, p) => {
      const r = IMP.consequencesBenefice({ baseDeclaree: n(v, 'A'), reintegrations: [{ libelle: '', montant: n(v, 'B') }], deductions: [{ libelle: '', montant: n(v, 'C') }], taux: taux(p, 'ibp.taux'), chiffreAffaires: n(v, 'ca'), tauxMinimum: taux(p, 'ibp.minimum'), impotPaye: n(v, 'paye'), pertesReportables: n(v, 'pertes'), plafondPertes: taux(p, 'ibp.pertes') });
      return { resultats: [{ l: 'Pertes imputées (≤ 60 %)', v: r.imputationPertes }, { l: 'Base reconstituée (D)', v: r.D }, { l: 'Impôt au taux', v: r.impotTaux }, { l: 'Minimum (1 % CA)', v: r.minimum }, { l: 'Impôt dû' + (r.minimumApplique ? ' (minimum)' : ''), v: r.impotDu, fort: true }, { l: 'Supplément', v: r.supplement, fort: true }] };
    } },
  { id: 'is.acomptes', groupe: 'IBP / IS', titre: 'Acomptes IS / IRPP (Loi 23/053)',
    sources: [{ doc: 'ISIRPP' }],
    champs: () => [{ k: 'ref', l: 'Impôt de référence' }],
    calcul: (v, p) => ({ table: { cols: ['Échéance', 'Montant'], rows: IMP.acomptesIS(n(v, 'ref'), [taux(p, 'is.acompte1'), taux(p, 'is.acompte2'), taux(p, 'is.acompte3')]).map((a) => [a.echeance, a.montant]) }, alertes: [{ niveau: 'info', t: 'Solde et déclaration au 30 avril N+1.' }] }) },
  { id: 'irpp.pe', groupe: 'IBP / IS', titre: 'IRPP des petites entreprises (régime forfaitaire)',
    sources: [{ doc: 'ISIRPP' }],
    champs: () => [{ k: 'ca', l: 'Chiffre d’affaires annuel' }, { k: 'act', l: 'Activité', choix: [{ v: 'vente', l: 'Vente (1 %)' }, { v: 'service', l: 'Prestations de services (2 %)' }], def: 'vente' }],
    calcul: (v, p) => {
      const r = IMP.irppForfaitPE(n(v, 'ca'), v.act ?? 'vente', { vente: taux(p, 'irpp.pe.vente'), service: taux(p, 'irpp.pe.service') });
      return { resultats: [{ l: 'Impôt', v: r.impot, fort: true }, { l: '1re quotité (60 %)', v: r.quotite1 }, { l: '2e quotité (40 %)', v: r.quotite2 }] };
    } },
  // ---------------------------------------------------------------- AMORTISSEMENTS
  { id: 'amort', groupe: 'Amortissements et provisions', titre: 'Plan d’amortissement fiscal',
    sources: [{ doc: 'SP2', loc: 'diapos 18-23', art: 'O.-L. 89-015 ; art. 43 ter ICR' }, { doc: 'SERIE_A' }],
    champs: () => [{ k: 'val', l: 'Valeur d’origine' }, { k: 'duree', l: 'Durée (années)' }, { k: 'mois', l: 'Mois de mise en service (1 à 12)', def: 1 },
      { k: 'meth', l: 'Méthode', choix: [{ v: 'lin', l: 'Linéaire' }, { v: 'deg', l: 'Dégressif' }, { v: 'exc', l: 'Exceptionnel (60 % la 1re année)' }], def: 'lin' }, { k: 'export', l: 'Part du CA à l’exportation (exceptionnel)', pct: true }],
    calcul: (v, p) => {
      const val = n(v, 'val'); const d = n(v, 'duree'); const m = Math.min(12, Math.max(1, n(v, 'mois') || 1));
      if (!val || !d) return { alertes: [{ niveau: 'info', t: 'Saisir la valeur et la durée.' }] };
      const al: Sortie['alertes'] = [];
      let tab;
      try {
        if (v.meth === 'deg' || v.meth === 'exc') {
          tab = AM.degressif(val, d, v.meth === 'exc', m, taux(p, 'amort.exc.taux'));
          al.push({ niveau: 'info', t: `Coefficient ${AM.coefficientDegressif(d)} → taux dégressif ${((1 / d) * (AM.coefficientDegressif(d) ?? 0) * 100).toFixed(2)} %. Réservé aux biens neufs de 4 à 20 ans, hors incorporels (art. 43 ter F), sur option, régime réel.` });
          if (v.meth === 'exc') {
            if ((v.export ?? 0) < taux(p, 'amort.exc.export')) al.push({ niveau: 'erreur', t: 'Condition non remplie : CA à l’exportation < 20 % — amortissement exceptionnel non admis (entreprises industrielles fabriquant des produits ouvrés ou semi-ouvrés).' });
          }
        } else tab = AM.lineaire(val, d, m);
      } catch (e) {
        return { alertes: [{ niveau: 'erreur', t: (e as Error).message }] };
      }
      return { table: { cols: ['Année', 'Taux', 'Dotation', 'Cumul', 'VNC', 'Note'], rows: tab.map((a) => [a.annee, (a.taux * 100).toFixed(2) + ' %', a.dotation, a.cumul, a.vnc, a.note ?? '']) }, alertes: al };
    } },
  { id: 'reeval', groupe: 'Amortissements et provisions', titre: 'Amende pour défaut de réévaluation',
    sources: [{ doc: 'SP2', loc: 'chap. 6', art: 'art. 20 O.-L. 89-017' }],
    champs: () => [{ k: 'val', l: 'Valeur des immobilisations non réévaluées' }, { k: 'rec', l: 'Infraction', choix: [{ v: 'non', l: 'Première infraction (2 %)' }, { v: 'oui', l: 'Récidive (4 %)' }], def: 'non' }],
    calcul: (v, p) => ({ resultats: [{ l: 'Amende', v: AM.amendeReevaluation(n(v, 'val'), v.rec === 'oui', { normal: taux(p, 'reeval.amende'), recidive: taux(p, 'reeval.amende.recidive') }), fort: true }] }) },
  { id: 'minier', groupe: 'Amortissements et provisions', titre: 'Provisions minières (art. 257 et 258 Code minier)',
    sources: [{ doc: 'SP2', loc: 'diapos 72-73' }],
    champs: () => [{ k: 'ben', l: 'Bénéfice imposable de l’exercice' }, { k: 'ca', l: 'Chiffre d’affaires' }, { k: 'g', l: 'Dotation provision reconstitution des gisements' }, { k: 'r', l: 'Dotation provision réhabilitation du site' }],
    calcul: (v, p) => {
      const r = AM.provisionsMinieres({ beneficeImposable: n(v, 'ben'), ca: n(v, 'ca'), dotationGisement: n(v, 'g'), dotationRehabilitation: n(v, 'r') }, { gisement: taux(p, 'min.prov.benef'), rehab: taux(p, 'min.prov.ca') });
      return { resultats: [{ l: 'Plafond gisement (5 % bénéfice)', v: r.plafondGisement }, { l: 'Excédent à réintégrer', v: r.excedentGisement, fort: true }, { l: 'Plafond réhabilitation (0,5 % CA)', v: r.plafondRehabilitation }, { l: 'Excédent à réintégrer', v: r.excedentRehabilitation, fort: true }],
        alertes: [{ niveau: 'info', t: 'Gisement : emploi sous 3 ans, sinon réintégration au 4e exercice. Réhabilitation : emploi sous 10 ans, sinon réintégration au 11e exercice.' }] };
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
      return { resultats: [{ l: 'Pénalité (1re infraction)', v: pr.premiere }, { l: 'Pénalité (récidive)', v: pr.recidive }, { l: 'Nombre de mois de retard', v: mois }, { l: `Intérêt de retard (${(it.taux * 100).toFixed(0)} %${it.plafonne ? ', plafonné' : ''})`, v: it.montant },
        { l: 'Total pénalités', v: tot, fort: true }, { l: 'Part Trésor (principal + 50 %)', v: r2(n(v, 'p') + tot * taux(p, 'pen.part.tresor')) }, { l: 'Part DGI (50 %)', v: r2(tot * (1 - taux(p, 'pen.part.tresor'))) }],
        alertes: [{ niveau: 'info', t: 'Mois comptés du 1er jour du mois suivant l’échéance au dernier jour du mois de notification (corrigé série D).' }] };
    } },
  { id: 'moratoire', groupe: 'Pénalités et intérêts', titre: 'Intérêt moratoire de recouvrement (art. 91)',
    sources: [{ doc: 'ANX1', art: 'art. 91' }, { doc: 'ANX2' }],
    champs: () => [{ k: 'p', l: 'Montant dû' }, { k: 'ech', l: 'Date où l’impôt aurait dû être payé', date: true }, { k: 'pay', l: 'Date du paiement effectif', date: true }],
    calcul: (v, p) => {
      const mois = v.ech && v.pay ? PEN.moisRetardMoratoire(v.ech, v.pay) : 0;
      const r = PEN.interetMoratoire(n(v, 'p'), mois, taux(p, 'int.moratoire'));
      return { resultats: [{ l: 'Mois (tout mois commencé compté)', v: mois }, { l: `Intérêt moratoire (${(r.taux * 100).toFixed(0)} %)`, v: r.montant, fort: true }] };
    } },
];
