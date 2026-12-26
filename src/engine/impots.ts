import { r2, arrondi150 } from './num';

export interface Ajustement { libelle: string; montant: number; premiereInfraction?: boolean }

/**
 * Conséquences financières IBP / IS (annexe 1, partie B ; corrigé série D) :
 * D = A + B − C ; impôt = max(taux × D, minimum × CA) ; supplément = impôt − impôt payé au 1er degré.
 */
export function consequencesBenefice(i: {
  baseDeclaree: number; reintegrations: Ajustement[]; deductions: Ajustement[]; taux: number;
  chiffreAffaires?: number; tauxMinimum?: number; impotPaye: number; pertesReportables?: number; plafondPertes?: number;
}) {
  const B = i.reintegrations.reduce((s, x) => s + x.montant, 0);
  const C = i.deductions.reduce((s, x) => s + x.montant, 0);
  let D = i.baseDeclaree + B - C;
  let imputationPertes = 0;
  if (i.pertesReportables && D > 0) {
    imputationPertes = Math.min(i.pertesReportables, D * (i.plafondPertes ?? 0.6));
    D -= imputationPertes;
  }
  const impotTaux = Math.max(0, D) * i.taux;
  const minimum = i.chiffreAffaires && i.tauxMinimum ? i.chiffreAffaires * i.tauxMinimum : 0;
  const impotDu = Math.max(impotTaux, minimum);
  const supplement = impotDu - i.impotPaye;
  return {
    A: i.baseDeclaree, B: r2(B), C: r2(C), imputationPertes: r2(imputationPertes), D: r2(D),
    impotTaux: r2(impotTaux), minimum: r2(minimum), minimumApplique: minimum > impotTaux,
    impotDu: r2(impotDu), supplement: r2(supplement),
  };
}

/** Acomptes IS/IRPP (Loi 23/053) : 30 % / 30 % / 20 % de l'impôt de référence. */
export function acomptesIS(impotReference: number, t = [0.3, 0.3, 0.2]) {
  return [
    { echeance: '25 juillet', montant: r2(impotReference * t[0]) },
    { echeance: '25 septembre', montant: r2(impotReference * t[1]) },
    { echeance: '25 novembre', montant: r2(impotReference * t[2]) },
  ];
}

/** IM sur CA éludé (art. 15 bis) : base = réintégrations nettes d'IBP, soit CA éludé × (1 − taux IBP) (corrigé série D). */
export function imSurReintegration(reintegration: number, tauxIBP = 0.3, tauxIM = 0.2) {
  const base = r2(reintegration * (1 - tauxIBP));
  return { base, impot: r2(base * tauxIM) };
}

/** IM : quote-part des associés non actifs (annexe 1 : 6 100 × 55 % = 3 355). */
export function imQuotePartNonActifs(montant: number, partNonActifs: number, tauxIM = 0.2) {
  const base = r2(montant * partNonActifs);
  return { base, impot: r2(base * tauxIM) };
}

/** IM sur redevances : 20 % sur le net après 30 % de charges forfaitaires. */
export function imRedevances(brut: number, charges = 0.3, tauxIM = 0.2) {
  const base = r2(brut * (1 - charges));
  return { base, impot: r2(base * tauxIM) };
}

/** IM forfaitaire des sociétés de droit étranger (Contrôle sur place 2, diapo 77). */
export const BASES_IM_ETRANGERES = [
  { id: 'actions', libelle: 'Revenus d’actions ou parts quelconques', taux: 0.5, art: 'art. 14, al. 3 ICR' },
  { id: 'nonactifs', libelle: 'Parts des associés non actifs (sociétés autres que par actions)', taux: 0.6, art: 'art. 15, al. 2 ICR' },
  { id: 'tantiemes', libelle: 'Tantièmes (sociétés par actions)', taux: 0.1, art: 'art. 16 ICR' },
];
export function imForfaitaireEtrangere(revenusImposes: number, baseForfait: number, tauxIM = 0.2) {
  const base = r2(revenusImposes * baseForfait);
  return { base, impot: r2(base * tauxIM) };
}

/** Prime de remboursement des obligations (CSP diapo 60) : (nominal − prix d'émission) × nombre remboursé, imposable à l'IM en plus des intérêts. */
export function primeRemboursement(nbRembourse: number, nominal: number, prixEmission: number, tauxInteret: number) {
  return { prime: r2(nbRembourse * (nominal - prixEmission)), interets: r2(nbRembourse * nominal * tauxInteret) };
}

/** Impôt pris en charge par le débiteur : réintégré dans la base (art. 21) → base brute = net / (1 − t). */
export function grossUp(net: number, taux: number) {
  return r2(net / (1 - taux));
}

/** IBPPE : base brute = net / 86 × 100 (annexe 1), écart = brut − déclaré. */
export function ibppeLigne(netPaye: number, declare: number, taux = 0.14) {
  const brut = r2((netPaye / ((1 - taux) * 100)) * 100);
  return { brut, ecart: r2(brut - declare), impot: r2((brut - declare) * taux) };
}

/** IRPP des petites entreprises au régime forfaitaire : 1 % (vente) ou 2 % (services), payable 60 % / 40 %. */
export function irppForfaitPE(ca: number, activite: 'vente' | 'service', t = { vente: 0.01, service: 0.02 }) {
  const impot = arrondi150(ca * (activite === 'vente' ? t.vente : t.service)); // art. 150 Loi 23/053
  const quotite1 = r2(impot * 0.6);
  return { impot, quotite1, quotite2: r2(impot - quotite1) };
}
