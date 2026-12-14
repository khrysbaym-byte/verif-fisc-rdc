import { r2, type Ligne } from './num';

// Toutes les lettres reprennent exactement celles des tableaux des cours.

/** Reconstitution du CA par le compte client (Contrôle sur place 1, diapo 24). */
export function caParCompteClient(i: { a: number; b: number; D: number; f: number; g: number; j: number }): Ligne[] {
  const C = i.a - i.b;
  const E = C - i.D;
  const H = E - i.f - i.g;
  const I = i.D + H;
  const K = I - i.j;
  return [
    { code: 'a', libelle: 'Total mouvement débiteur client 411', valeur: i.a },
    { code: 'b', libelle: 'Total notes de débit', valeur: i.b },
    { code: 'C', libelle: 'Facturations de l’année TTC', valeur: r2(C), formule: 'C = a − b' },
    { code: 'D', libelle: 'Facturations non soumises à la TVA', valeur: i.D },
    { code: 'E', libelle: 'Facturations imposables TTC', valeur: r2(E), formule: 'E = C − D' },
    { code: 'f', libelle: 'TVA (16 %)', valeur: i.f },
    { code: 'g', libelle: 'Autres taxes indirectes', valeur: i.g },
    { code: 'H', libelle: 'CA net des opérations imposables', valeur: r2(H), formule: 'H = E − f − g' },
    { code: 'I', libelle: 'Chiffre d’affaires net reconstitué', valeur: r2(I), formule: 'I = D + H' },
    { code: 'j', libelle: 'Chiffre d’affaires net déclaré (compte de résultat)', valeur: i.j },
    { code: 'K', libelle: 'ÉCART', valeur: r2(K), formule: 'K = I − j' },
  ];
}

/** TVA contenue dans un montant TTC : TTC / (1 + t) × t (CSP diapo 65 : solde / 116 × 16). */
export const tvaIncluse = (ttc: number, t = 0.16) => r2((ttc / (1 + t)) * t);

/** Reconstitution du CA par la trésorerie (Contrôle sur place 1, diapo 25). */
export function caParTresorerie(i: { a: number; b: number; c: number; e: number; f: number; H: number; j: number; k: number; n: number }): Ligne[] {
  const D = i.a - i.b - i.c;
  const G = D - i.e + i.f;
  const I = G - i.H;
  const L = I - i.j - i.k;
  const M = i.H + L;
  const O = M - i.n;
  return [
    { code: 'a', libelle: 'Total mouvement débiteur banque / caisse', valeur: i.a },
    { code: 'b', libelle: 'Virements internes (compte 58/59)', valeur: i.b },
    { code: 'c', libelle: 'Autres encaissements (emprunts, cessions d’immobilisations, apports)', valeur: i.c },
    { code: 'D', libelle: 'Recettes encaissées', valeur: r2(D), formule: 'D = a − b − c' },
    { code: 'e', libelle: 'Solde initial compte client (41)', valeur: i.e },
    { code: 'f', libelle: 'Solde final compte client (41)', valeur: i.f },
    { code: 'G', libelle: 'Facturation totale de l’année TTC', valeur: r2(G), formule: 'G = D − e + f' },
    { code: 'H', libelle: 'Facturations non soumises à la TVA', valeur: i.H },
    { code: 'I', libelle: 'Facturations imposables TTC', valeur: r2(I), formule: 'I = G − H' },
    { code: 'j', libelle: 'TVA (16 %)', valeur: i.j },
    { code: 'k', libelle: 'Autres taxes indirectes', valeur: i.k },
    { code: 'L', libelle: 'CA net des opérations imposables', valeur: r2(L), formule: 'L = I − j − k' },
    { code: 'M', libelle: 'Chiffre d’affaires net reconstitué', valeur: r2(M), formule: 'M = H + L' },
    { code: 'n', libelle: 'Chiffre d’affaires net déclaré', valeur: i.n },
    { code: 'O', libelle: 'ÉCART', valeur: r2(O), formule: 'O = M − n' },
  ];
}

/** Rapprochement TVA / IBP des prestations de services (Contrôle sur pièces, diapo 64). */
export function rapprochementPrestations(i: { A: number; taux: number; D: number; E: number; F: number; G: number; I: number; J: number }): Ligne[] {
  const B = i.A * i.taux;
  const C = i.A + B;
  const H = C + i.D - i.E - i.F + i.G;
  const K = i.I + i.J;
  const L = H - K;
  return [
    { code: 'A', libelle: 'Chiffre d’affaires HT (compte de résultat, XB)', valeur: i.A },
    { code: 'B', libelle: 'TVA correspondante', valeur: r2(B), formule: 'B = A × taux' },
    { code: 'C', libelle: 'Produits rattachés à l’exercice TTC', valeur: r2(C), formule: 'C = A + B' },
    { code: 'D', libelle: 'Clients TTC – solde d’ouverture (bilan actif N-1, BI)', valeur: i.D },
    { code: 'E', libelle: 'Clients TTC – solde de clôture (bilan actif N, BI)', valeur: i.E },
    { code: 'F', libelle: 'Acomptes reçus clients TTC – ouverture (passif N-1, DI)', valeur: i.F },
    { code: 'G', libelle: 'Acomptes reçus clients TTC – clôture (passif N, DI)', valeur: i.G },
    { code: 'H', libelle: 'Encaissements théoriques reconstitués TTC', valeur: r2(H), formule: 'H = C + D − E − F + G' },
    { code: 'I', libelle: 'CA HT déclaré à la TVA (janvier à décembre)', valeur: i.I },
    { code: 'J', libelle: 'TVA correspondante déclarée', valeur: i.J },
    { code: 'K', libelle: 'Chiffre d’affaires TTC déclaré', valeur: r2(K), formule: 'K = I + J' },
    { code: 'L', libelle: 'DISCORDANCE TTC éventuelle', valeur: r2(L), formule: 'L = H − K' },
  ];
}

/** Analyse de la dette TVA au 31/12 (Contrôle sur pièces, diapo 65). */
export function analyseDetteTVA(i: { A: number; soldeClients: number; D: number; taux?: number }): Ligne[] {
  const B = tvaIncluse(i.soldeClients, i.taux ?? 0.16);
  const C = i.A + B;
  const E = C - i.D;
  return [
    { code: 'A', libelle: 'TVA nette due au titre de décembre N', valeur: i.A },
    { code: 'B', libelle: 'TVA comprise dans les soldes débiteurs clients à la clôture', valeur: B, formule: 'B = solde clients / 116 × 16' },
    { code: 'C', libelle: 'Dette théorique TVA reconstituée', valeur: r2(C), formule: 'C = A + B' },
    { code: 'D', libelle: 'Dette TVA comptabilisée (note 18)', valeur: i.D },
    { code: 'E', libelle: 'DISCORDANCE éventuelle', valeur: r2(E), formule: 'E = C − D' },
  ];
}

/** Stock vendu éludé → marge brute et CA éludés (Contrôle sur place 1, diapos 52-53 ; annexe 1 : 5 000 × 22 % = 1 100 ; 6 100). */
export function caEludeParStock(stockEludeVendu: number, tauxMarge: number) {
  const marge = r2(stockEludeVendu * tauxMarge);
  const ca = r2(stockEludeVendu + marge);
  return {
    margeEludee: marge,
    caElude: ca,
    traitement: {
      IBP: { base: marge, motif: 'Marge brute éludée' },
      IM: { base: marge, motif: 'Marge brute éludée (selon diapo 52 ; l’annexe 1 retient la quote-part des associés non actifs sur le CA éludé)' },
      TVA: { base: ca, motif: 'Chiffre d’affaires éludé' },
    },
  };
}

/** Taux de marge brute = (ventes − coût d'achat des marchandises vendues) / coût d'achat. */
export function tauxMargeBrute(ventes: number, coutAchatVendu: number): number {
  return coutAchatVendu === 0 ? 0 : (ventes - coutAchatVendu) / coutAchatVendu;
}

/**
 * Reconstitution du CA par la structure de prix à partir des achats de matières (corrigé série D) :
 * D = A + B − C ; F = D × E ; J = F + G − H ; K = J × I.
 */
export function caParStructurePrix(i: { A: number; B: number; C: number; E: number; G: number; H: number; I: number; caDeclare: number }): Ligne[] {
  const D = i.A + i.B - i.C;
  const F = D * i.E;
  const J = F + i.G - i.H;
  const K = J * i.I;
  return [
    { code: 'A', libelle: 'Achats de matières (ex. importations SYDONIA)', valeur: i.A },
    { code: 'B', libelle: 'Stock initial matières', valeur: i.B },
    { code: 'C', libelle: 'Stock final matières', valeur: i.C },
    { code: 'D', libelle: 'Coût d’achat des matières utilisées', valeur: r2(D), formule: 'D = A + B − C' },
    { code: 'E', libelle: 'Ratio prix de revient / matière première', valeur: i.E },
    { code: 'F', libelle: 'Prix de revient des produits fabriqués', valeur: r2(F), formule: 'F = D × E' },
    { code: 'G', libelle: 'Stock initial produits finis', valeur: i.G },
    { code: 'H', libelle: 'Stock final produits finis', valeur: i.H },
    { code: 'J', libelle: 'Prix de revient des produits vendus', valeur: r2(J), formule: 'J = F + G − H' },
    { code: 'I', libelle: 'Ratio prix de vente HT / prix de revient', valeur: i.I },
    { code: 'K', libelle: 'Chiffre d’affaires reconstitué', valeur: r2(K), formule: 'K = J × I' },
    { code: 'decl', libelle: 'Chiffre d’affaires déclaré', valeur: i.caDeclare },
    { code: 'elude', libelle: 'CHIFFRE D’AFFAIRES ÉLUDÉ', valeur: r2(K - i.caDeclare), formule: 'K − déclaré' },
  ];
}

/** Test de cohérence du stock de produits finis (Contrôle sur place 1, diapo 56) : D = A + B − C ; écart = D − E. */
export function coherenceStockProduits(i: { A: number; B: number; C: number; E: number }): Ligne[] {
  const D = i.A + i.B - i.C;
  return [
    { code: 'A', libelle: 'Stock final (bilan N-1)', valeur: i.A },
    { code: 'B', libelle: 'Variation positive des stocks (crédit 73)', valeur: i.B },
    { code: 'C', libelle: 'Variation négative des stocks (débit 73)', valeur: i.C },
    { code: 'D', libelle: 'Stock final recalculé', valeur: r2(D), formule: 'D = A + B − C' },
    { code: 'E', libelle: 'Stock final suivant bilan N', valeur: i.E },
    { code: 'F', libelle: 'ÉCART', valeur: r2(D - i.E), formule: 'F = D − E (le support imprime « F = D − F »)' },
  ];
}

/** Équation de stock : SI + Entrées − Sorties = SF théorique ; écart = SF théorique − SF déclaré. */
export function equationStock(i: { SI: number; entrees: number; sorties: number; SF: number }) {
  const theorique = i.SI + i.entrees - i.sorties;
  return { theorique: r2(theorique), ecart: r2(theorique - i.SF) };
}

/** Rapprochement simple CA IBP = CA TVA pour les livraisons de biens (CSP diapo 62). */
export function rapprochementLivraisons(caIBP: number, caTVA: number) {
  return { ecart: r2(caIBP - caTVA) };
}
