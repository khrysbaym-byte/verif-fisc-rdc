// Questions construites automatiquement à partir des données déjà vérifiées de l'application :
// - les taux « confirmés » de rates.ts (valeur + source) ;
// - les articles de textes.ts / textes2026.ts (extrait officiel ou résumé vérifié + page).
// Les choix sont tirés de façon déterministe (graine = identifiant) : la banque est stable.
import { TAUX, type Taux } from '../rates';
import { TEXTES, type Texte } from '../textes';
import { TEXTES_ANCIENS } from '../textesAnciens';
import { DOCS } from '../sources';
import { alea, graineDe, melanger } from './alea';
import { VALIDEE, type Matiere, type Niveau, type Question, type Regime } from './types';

const MAT_IMPOT: Record<Taux['impot'], Matiere> = {
  IBP: 'ibp', IS: 'is', IPR: 'ipr', IRPP: 'irpp', IERE: 'ipr', IM: 'im', IBPPE: 'ibppe', TVA: 'tva',
  PENALITES: 'assiette', PROCEDURE: 'procedure', SOCIAL: 'social', AMORT: 'comptabilite', MINIER: 'minier',
  PNR: 'prelevements', EXPAT: 'prelevements', RCMNR: 'prelevements',
};

export function afficherTaux(t: Pick<Taux, 'valeur' | 'unite'>): string {
  const v = t.valeur;
  const nb = (x: number) => x.toLocaleString('fr-FR', { maximumFractionDigits: 4 });
  switch (t.unite) {
    case '%': return nb(v * 100) + ' %';
    case undefined: return nb(v);
    case 'coef': return nb(v);
    default: return nb(v) + ' ' + t.unite;
  }
}

export function regimeTaux(t: Pick<Taux, 'du' | 'au'>): Regime {
  if (t.du && t.du >= '2026-01-01') return '2026';
  if (t.au && t.au <= '2025-12-31') return 'avant2026';
  return 'permanent';
}

/** Taux de base (premier niveau) : les taux principaux d'un impôt. */
const FONDAMENTAUX = /(^|\.)(taux|normal|minimum)$/;

function niveauTaux(t: Taux): Niveau {
  if (t.unite === '%' && FONDAMENTAUX.test(t.id) && ['TVA', 'IS', 'IBP', 'IM', 'IBPPE'].includes(t.impot)) return 1;
  if (t.du || t.au || t.unite === 'coef') return 3;
  return 2;
}

function ficheDepuisSource(s: Taux['sources'][number], vigueur?: string) {
  return {
    texte: DOCS[s.doc as keyof typeof DOCS]?.titre ?? s.doc,
    article: s.art,
    version: s.loc,
    vigueur,
    source: s,
    validee: VALIDEE,
  };
}

const jj = (d: string) => d.split('-').reverse().join('/');
function vigueurDe(t: Pick<Taux, 'du' | 'au'>): string | undefined {
  if (t.du && t.au) return `du ${jj(t.du)} au ${jj(t.au)}`;
  if (t.du) return `depuis le ${jj(t.du)}`;
  if (t.au) return `jusqu'au ${jj(t.au)}`;
  return undefined;
}

/** Libellés dont le texte contient la valeur : l'énoncé du quiz est reformulé d'après la note et la source du même taux. */
const ENONCES: Record<string, string> = {
  'is.minimum': 'IS – impôt minimum, en pourcentage du CA déclaré',
  'irpp.minimum': 'IRPP – impôt minimum, en pourcentage du CA (BIC, BNC, agricole ; hors micro-entreprises)',
  'tva.r1': 'TVA – construction des projets publics d’intérêt national',
  'tva.r5': 'TVA – billets d’avion du trafic national',
  'tva.r8': 'TVA – viandes, poissons, riz et sucre de la liste des 23 produits à taux réduit',
};

export function questionsDepuisTaux(): Question[] {
  const ok = TAUX.filter((t) => (t.statut === 'confirmé' || t.id === 'irpp.micro') /* chiffre d’un document officiel de la DGI, dit dans la note */ && t.sources.length);
  const out: Question[] = [];
  for (const t of ok) {
    const bonne = afficherTaux(t);
    // distracteurs : autres valeurs de même unité, d'abord du même impôt
    const memes = ok.filter((u) => u.id !== t.id && u.unite === t.unite).map(afficherTaux);
    // les délais en mois sont presque tous de trois mois : on complète pour garder de vrais choix
    const pool = [...new Set([...memes, ...(t.unite === 'mois' ? ['1 mois', '2 mois', '6 mois', '12 mois'] : [])])].filter((x) => x !== bonne);
    if (pool.length < 2) continue;
    const r = alea(graineDe(t.id));
    const distr = melanger(r, pool).slice(0, 3);
    const choix = melanger(r, [bonne, ...distr]);
    out.push({
      id: 'taux:' + t.id,
      matiere: MAT_IMPOT[t.impot],
      regime: regimeTaux(t),
      niveau: niveauTaux(t),
      type: 'qcm',
      enonce: `${ENONCES[t.id] ?? t.libelle} : quelle est la valeur applicable${t.du || t.au ? ` (${vigueurDe(t)})` : ''} ?`,
      choix,
      bonne: choix.indexOf(bonne),
      correction: [`Valeur : ${bonne}.`, ...(t.note ? [t.note] : [])],
      fiche: ficheDepuisSource(t.sources[0], vigueurDe(t)),
      origine: 'taux',
    });
  }
  return out;
}

function matiereTexte(x: Texte): Matiere {
  const th = x.theme;
  // Lois de finances 2024 et 2025 : la matière est l'impôt modifié (« bis » ne doit pas être lu « IS »).
  if (['LF23056', 'LF24011', 'LFR25044'].includes(x.doc)) {
    const m = ([[/^Impôt mobilier/, 'im'], [/^IPR/, 'ipr'], [/^IERE/, 'ipr'], [/^IBP – échéances/, 'recouvrement'], [/^(IBP|Petites|Micro|États financiers des petites)/, 'ibp'], [/prix de transfert/, 'prix_transfert'], [/^Facture/, 'facture'], [/TVA/, 'tva'],
      [/recouvrement/, 'recouvrement'], [/réclamation|contentieux|médiation/i, 'contentieux'], [/^(Amende|Astreinte|Opposition)/, 'assiette']] as [RegExp, Matiere][]).find(([r]) => r.test(th));
    return m ? m[1] : 'procedure';
  }
  if (/prix de transfert/i.test(th)) return 'prix_transfert';
  if (/facture/i.test(th)) return 'facture';
  if (/TVA/.test(th) || x.loi.includes('10/001')) return 'tva';
  if (/recouvrement|Paiement|Prescription|Sursis|acomptes?/i.test(th)) return 'recouvrement';
  if (/Réclamation|Décision sur réclamation|médiation|contentieux/i.test(th)) return 'contentieux';
  if (/Pénalit|amende|astreinte|Faux renseignements|Opposition/i.test(th)) return 'assiette';
  if (/IRPP|Petite|Micro|salaires|Salaires|Personnes à charge|famille|Plus-values|RCM|Immunités|Quotités|BNC/i.test(th)) return 'irpp';
  if (/IS\b|d’IS|déficitaire|Libéralités|charges|Intérêts|Redevances|liées|Réévaluation|Impôts et taxes|Rémunérations|Exercice fiscal|mère-fille/i.test(th)) return 'is';
  if (/prélèvement|Prélèvement|expatriés|non-résidents/i.test(th)) return 'prelevements';
  if (/IPR|IERE|IBPPE|IBP|mobilier/.test(th)) return 'procedure';
  if (['LF23056', 'LF24011', 'LFR25044', 'LF25060', 'LFR26032'].includes(x.doc)) return 'reformes';
  return 'procedure';
}

function regimeTexte(x: Texte): Regime {
  if (x.doc === 'LF25060' || x.doc === 'LFR26032' || x.loi.includes('23/053') || x.loi.includes('23/052')) return '2026';
  if (/antérieur/.test(x.theme)) return 'avant2026';
  return 'permanent';
}

/** Coupe l'extrait à ~260 caractères sur une fin de mot et masque les renvois à l'article lui-même. */
function extrait(x: Texte): string {
  let t = x.texte.replace(new RegExp(`(article|art\\.)\\s*${x.art.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), '$1 …');
  if (t.length > 260) t = t.slice(0, 260).replace(/\s+\S*$/, '') + ' …';
  return t;
}

/** Textes ajoutés en 10.7.2 (acomptes d'IBP, rédactions anciennes) : hors du quiz, pour que les 601 questions fixes et leurs choix restent les mêmes. */
const HORS_QUIZ = new Set(['LF23056.39', 'L00603.2', ...TEXTES_ANCIENS.map((t) => t.id)]);
export function questionsDepuisTextes(): Question[] {
  const textes = TEXTES.filter((x) => !HORS_QUIZ.has(x.id));
  const out: Question[] = [];
  const parLoi = new Map<string, Texte[]>();
  for (const x of textes) parLoi.set(x.loi, [...(parLoi.get(x.loi) ?? []), x]);
  for (const x of textes) {
    const memes = (parLoi.get(x.loi) ?? []).filter((y) => y.art !== x.art).map((y) => y.art);
    const pool = [...new Set(memes)];
    if (pool.length < 3) continue;
    const r = alea(graineDe('texte:' + x.id));
    const bonne = `Art. ${x.art}`;
    const choix = melanger(r, [bonne, ...melanger(r, pool).slice(0, 3).map((a) => `Art. ${a}`)]);
    out.push({
      id: 'texte:' + x.id,
      matiere: matiereTexte(x),
      regime: regimeTexte(x),
      niveau: x.nature === 'extrait' ? 3 : 4,
      type: 'qcm',
      titre: x.theme.replace(/\s*\([^)]*\bart\.[^)]*\)/g, ''), // le numéro d'article ne doit pas souffler la réponse
      enonce: `${x.loi} – quel article dispose : « ${extrait(x)} » ?`,
      choix,
      bonne: choix.indexOf(bonne),
      correction: [`${x.loi}, art. ${x.art} (${x.theme}).`, ...(x.modifie ? [`Note : ${x.modifie}.`] : [])],
      fiche: {
        texte: x.loi, article: x.art,
        version: `${DOCS[x.doc as keyof typeof DOCS]?.titre ?? x.doc}, p. ${x.page} (${x.nature})`,
        source: { doc: x.doc, loc: `p. ${x.page}`, art: `art. ${x.art}` },
        validee: VALIDEE,
      },
      origine: 'texte',
    });
  }
  return out;
}
