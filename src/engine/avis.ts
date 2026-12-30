import { r2, fmt, pctCourt, arrondi150 } from './num';
import { moisRetardAssiette, interetRetard, tauxPenalite, recapitulatif, type Procedure } from './penalites';

export type Impot = 'IBP' | 'IS' | 'IM' | 'IBPPE' | 'IPR' | 'IRPP' | 'IERE' | 'TVA' | 'PNR' | 'EXPAT' | 'RCMNR'
  | 'IBP minier' | 'Profits excédentaires' | 'Impôt mobilier sur dividendes (10 %)' | 'Impôt sur prestations de non-résidents (14 %)';
export const IMPOTS: { id: Impot; libelle: string; regime: 'OL69' | 'L23053' | 'commun'; periodicite: 'annuel' | 'mensuel'; /** Régime du Code minier : proposé seulement quand le dossier en contient. */ minier?: boolean }[] = [
  { id: 'IBP', libelle: 'Impôt sur les bénéfices et profits', regime: 'OL69', periodicite: 'annuel' },
  { id: 'IS', libelle: 'Impôt sur les sociétés', regime: 'L23053', periodicite: 'annuel' },
  { id: 'IM', libelle: 'Impôt mobilier', regime: 'OL69', periodicite: 'mensuel' },
  { id: 'IBPPE', libelle: 'Impôt professionnel des non-résidents (IBPPE)', regime: 'OL69', periodicite: 'mensuel' },
  { id: 'IPR', libelle: 'Impôt professionnel sur les rémunérations', regime: 'OL69', periodicite: 'mensuel' },
  { id: 'IRPP', libelle: 'Impôt sur le revenu des personnes physiques', regime: 'L23053', periodicite: 'mensuel' },
  { id: 'IERE', libelle: 'Impôt exceptionnel sur les rémunérations des expatriés', regime: 'OL69', periodicite: 'mensuel' },
  { id: 'PNR', libelle: 'Prélèvement sur les sommes payées aux prestataires non-résidents', regime: 'L23053', periodicite: 'mensuel' },
  { id: 'EXPAT', libelle: 'Prélèvement exceptionnel sur les rémunérations des expatriés', regime: 'L23053', periodicite: 'mensuel' },
  { id: 'RCMNR', libelle: 'Prélèvement sur RCM et autres revenus passifs versés à des non-résidents', regime: 'L23053', periodicite: 'mensuel' },
  { id: 'TVA', libelle: 'Taxe sur la valeur ajoutée', regime: 'commun', periodicite: 'mensuel' },
  { id: 'IBP minier', libelle: 'Impôt sur les bénéfices et profits (Code minier, art. 247)', regime: 'commun', periodicite: 'annuel', minier: true },
  { id: 'Profits excédentaires', libelle: 'Impôt spécial sur les profits excédentaires (Code minier, art. 251 bis)', regime: 'commun', periodicite: 'annuel', minier: true },
  { id: 'Impôt mobilier sur dividendes (10 %)', libelle: 'Impôt mobilier sur dividendes (Code minier, art. 246)', regime: 'commun', periodicite: 'mensuel', minier: true },
  { id: 'Impôt sur prestations de non-résidents (14 %)', libelle: 'Impôt sur prestations de non-résidents (Code minier, art. 246 bis)', regime: 'commun', periodicite: 'mensuel', minier: true },
];

/** Impôts à proposer : régime du dossier, et impôts miniers seulement s'ils sont déjà utilisés. */
export const impotsPour = (regime: string, utilises: Iterable<string> = []) => {
  const u = new Set(utilises);
  return IMPOTS.filter((i) => (i.minier ? u.has(i.id) || [...u].some((x) => IMPOTS.find((y) => y.id === x)?.minier) : i.regime === 'commun' || i.regime === regime || u.has(i.id)));
};

export interface Chef {
  id: string;
  impot: Impot;
  exercice: string;
  libelle: string;
  faits: string;
  droit: string;
  conclusion: string;
  nature: 'base' | 'impot' | 'deduction'; // base = réintégration ; impot = supplément calculé directement ; deduction = base à déduire (IBP/IS)
  montant: number;
  procedure: Procedure;
  recidive: boolean;
  // avis rectificatif
  observation?: string;
  positionAdmin?: string;
  issue?: 'maintenu' | 'partiel' | 'abandonne';
  montantRectifie?: number;
}

export interface ParamGroupe {
  baseDeclaree?: number; // IBP/IS
  impotPaye?: number; // IBP/IS : impôt payé au 1er degré
  chiffreAffaires?: number; // minimum d'impôt
  echeance?: string; // date limite de paiement (AAAA-MM-JJ) pour l'intérêt de retard
}

export interface TauxAvis {
  ibp: number; is: number; minimum: number; im: number; ibppe: number; tva: number; iere: number; pnr?: number; expat?: number; rcmnr?: number;
  pen: { c: number; cr: number; o: number; or: number }; interet: number; plafondInteret: number; partTresor: number;
}

export interface Groupe {
  cle: string; impot: Impot; exercice: string; chefs: Chef[];
  detail: { libelle: string; montant: number }[];
  principal: number; penalitesAssiette: number; mois: number; tauxInteret: number; interets: number;
  penalites: number; total: number; avertissements: string[];
}

function tauxImpot(impot: Impot, t: TauxAvis): number | null {
  switch (impot) {
    case 'IBP': return t.ibp;
    case 'IS': return t.is;
    case 'IM': return t.im;
    case 'IBPPE': return t.ibppe;
    case 'TVA': return t.tva;
    case 'IERE': return t.iere;
    case 'PNR': return t.pnr ?? null;
    case 'EXPAT': return t.expat ?? null;
    case 'RCMNR': return t.rcmnr ?? null;
    default: return null; // IPR/IRPP : barème progressif → saisir l'impôt directement
  }
}

/** Montant retenu pour un chef (avis rectificatif : montant rectifié si fourni). */
export function montantChef(c: Chef, rectificatif: boolean): number {
  if (!rectificatif) return c.montant;
  if (c.issue === 'abandonne') return 0;
  if (c.issue === 'partiel') return c.montantRectifie ?? c.montant;
  return c.montant;
}

export function calculerAvis(chefs: Chef[], params: Record<string, ParamGroupe>, dateNotification: string, t: TauxAvis, rectificatif = false) {
  const groupes = new Map<string, Chef[]>();
  for (const c of chefs) {
    const k = c.impot + '|' + c.exercice;
    groupes.set(k, [...(groupes.get(k) ?? []), c]);
  }
  const res: Groupe[] = [];
  for (const [cle, cs] of groupes) {
    const { impot, exercice } = cs[0];
    const p = params[cle] ?? {};
    const taux = tauxImpot(impot, t);
    const detail: { libelle: string; montant: number }[] = [];
    const avert: string[] = [];
    let principal = 0;
    // poids de chaque chef dans le principal (pour le prorata des pénalités)
    const poids: { chef: Chef; part: number }[] = [];
    const seulementDirects = cs.every((c) => c.nature === 'impot');
    if ((impot === 'IBP' || impot === 'IS') && seulementDirects) {
      // Suppléments calculés par le contrôle guidé : l'impôt est saisi directement.
      for (const c of cs) {
        const m = montantChef(c, rectificatif);
        principal += m;
        detail.push({ libelle: c.libelle, montant: r2(m) });
      }
      const tot = principal || 1;
      for (const c of cs) poids.push({ chef: c, part: montantChef(c, rectificatif) / tot });
    } else if (impot === 'IBP' || impot === 'IS') {
      const reint = cs.filter((c) => c.nature === 'base').reduce((s, c) => s + montantChef(c, rectificatif), 0);
      const ded = cs.filter((c) => c.nature === 'deduction').reduce((s, c) => s + montantChef(c, rectificatif), 0);
      const direct = cs.filter((c) => c.nature === 'impot').reduce((s, c) => s + montantChef(c, rectificatif), 0);
      const A = p.baseDeclaree ?? 0;
      const D = A + reint - ded;
      const impotTaux = Math.max(0, D) * (taux ?? 0);
      const minimum = p.chiffreAffaires ? p.chiffreAffaires * t.minimum : 0;
      // Art. 150 Loi 23/053 : l'IS dû est arrondi à la centaine de FC
      const du = impot === 'IS' ? arrondi150(Math.max(impotTaux, minimum)) : Math.max(impotTaux, minimum);
      principal = du - (p.impotPaye ?? 0) + direct;
      detail.push(
        { libelle: 'Base imposable déclarée (A)', montant: A },
        { libelle: 'Total des réintégrations (B)', montant: r2(reint) },
        { libelle: 'Total des déductions (C)', montant: r2(ded) },
        { libelle: 'Base imposable reconstituée (D = A + B − C)', montant: r2(D) },
        { libelle: `${impot} dû ${pctCourt(taux ?? 0)}` + (minimum > impotTaux ? ` (minimum ${pctCourt(t.minimum)} du CA appliqué)` : ''), montant: r2(du) },
        { libelle: 'Impôt payé au 1er degré', montant: -(p.impotPaye ?? 0) },
      );
      if (direct) detail.push({ libelle: 'Suppléments saisis directement', montant: r2(direct) });
      if (p.baseDeclaree === undefined && (reint || ded)) avert.push('Base imposable déclarée non saisie (0 retenu).');
      if (p.impotPaye === undefined) avert.push('Impôt payé au 1er degré non saisi (0 retenu) : le supplément comprend alors tout l’impôt dû.');
      if (!p.chiffreAffaires) avert.push('Chiffre d’affaires non saisi : le minimum d’impôt n’est pas contrôlé.');
      if (impot === 'IBP' && (reint || ded) && (p.chiffreAffaires ?? 0) < 80_000_000) avert.push('Avant 2026, une entreprise de moins de 80 millions FC de chiffre d’affaires est une petite ou une micro-entreprise, sauf option écrite : l’impôt est alors de 1 % ou 2 % du chiffre d’affaires (ou 30 000 FC), et non de 30 % du bénéfice. Vérifiez le régime avant de signer.');
      if (direct && (reint || ded)) avert.push('Des suppléments calculés par le contrôle guidé s’ajoutent à des bases saisies : vérifier que la même base n’est pas comptée deux fois.');
      const totalPoids = reint + direct || 1;
      for (const c of cs) if (c.nature !== 'deduction') poids.push({ chef: c, part: montantChef(c, rectificatif) / totalPoids });
    } else {
      let totalBase = 0;
      for (const c of cs) {
        const m = montantChef(c, rectificatif);
        let imp: number;
        if (c.nature === 'impot' || taux === null) {
          imp = m;
          if (c.nature !== 'impot' && taux === null) avert.push(`${impot} : barème progressif — le montant du chef « ${c.libelle} » est retenu comme impôt (utiliser le calculateur IPR).`);
        } else if (c.nature === 'deduction') {
          imp = -m * taux;
        } else {
          imp = m * taux;
          totalBase += m;
        }
        principal += imp;
        detail.push({ libelle: `${c.libelle}${c.nature === 'base' && taux !== null ? ` (base ${fmt(m)} × ${pctCourt(taux)})` : ''}`, montant: r2(imp) });
      }
      if (totalBase) detail.unshift({ libelle: 'Base imposable éludée', montant: r2(totalBase) });
      const tot = principal || 1;
      for (const c of cs) {
        const m = montantChef(c, rectificatif);
        const imp = c.nature === 'impot' || taux === null ? m : c.nature === 'deduction' ? -m * taux : m * taux;
        poids.push({ chef: c, part: imp / tot });
      }
    }
    principal = r2(principal);
    if (principal < 0) avert.push('Le résultat est négatif : aucun supplément n’est dû pour ce groupe, un trop-perçu est à examiner. Il ne se compense pas de lui-même avec les autres impôts.');
    // Pénalités d'assiette : principal × (part du chef) × taux (procédure, récidive) — généralisation du prorata (diapo 20)
    let penAss = 0;
    for (const { chef, part } of poids) penAss += principal * part * tauxPenalite(chef.procedure, chef.recidive, t.pen);
    penAss = r2(Math.max(0, penAss));
    let mois = 0;
    if (p.echeance && dateNotification) mois = moisRetardAssiette(p.echeance, dateNotification);
    else avert.push('Échéance ou date de notification manquante : intérêts de retard non calculés.');
    const it = interetRetard(Math.max(0, principal), mois, t.interet, t.plafondInteret);
    const penalites = r2(penAss + it.montant);
    res.push({ cle, impot, exercice, chefs: cs, detail, principal, penalitesAssiette: penAss, mois, tauxInteret: it.taux, interets: it.montant, penalites, total: r2(principal + penalites), avertissements: avert });
  }
  res.sort((a, b) => a.exercice.localeCompare(b.exercice) || IMPOTS.findIndex((i) => i.id === a.impot) - IMPOTS.findIndex((i) => i.id === b.impot));
  const recap = recapitulatif(res.map((g) => ({ impot: `${g.impot} ${g.exercice}`, principal: g.principal, penalites: g.penalites })), t.partTresor);
  return { groupes: res, recap };
}
