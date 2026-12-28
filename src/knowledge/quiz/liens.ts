import { TEXTES } from '../textes';
import type { Matiere, Question } from './types';

// Ce qu'un contrôle relève → questions de la banque sur ce point. Seulement des identifiants existants :
// un test échoue si l'un d'eux disparaît. Aucune question n'est écrite ici.

const t = (...x: string[]) => x.map((i) => 'taux:' + i), r = (...x: string[]) => x.map((i) => 'r8:' + i), m = (...x: string[]) => x.map((i) => 'r:min.' + i);
const CA = r('re.circularisation', 're.coherence', 're.encaissement', 're.cadissimule', 're.ecartpositif', 're.stock', 're.marge', 're.matieres');
const PAIEMENT = [...r('as.recouvrement', 'as.mois', 'rc.depot', 'rc.demeure'), ...t('int.moratoire', 'proc.miseendemeure')];
const LIMITES_IS = t('is.representation', 'is.cadeaux', 'is.dons', 'is.communication', 'is.redevances', 'is.int.associes', 'is.int.liees');
const ACOMPTES = t('is.acompte1', 'is.acompte2', 'is.acompte3');

/** Points propres à un impôt : `module:manquement`. Ils passent avant les points communs. */
export const LIENS: [RegExp, string[]][] = [
  [/^TVA:tva\.ded$/, r('fa.deduction', 'fa.import', 'fa.numero', 'fa.mentionindue', 'tv.deduction')],
  [/^TVA:tva\.ca$/, [...r('fa.sanction', 'fa.def'), 'cas:a1', ...CA]],
  [/^TVA:tva\.taux\./, t('tva.taux', 'tva.r8', 'tva.r5', 'tva.r1', 'tva.r0')],
  [/^IBP:ca$/, CA], [/^IS:ca$/, CA],
  [/^IBP:base$/, r('ib.conditions', 'ib.representation', 'ib.communication', 'ib.dons', 'ib.amendes', 'ib.commission')],
  [/^IS:(base|is\.v7\.reint)$/, LIMITES_IS],
  [/^IS:is\.v7\.distribution$/, t('irpp.rcm', 'irpp.mere.part')],
  [/^IS:is\.es$/, t('is.es.mois', 'is.chantier.mois')],
  [/:(acompte|reel\.acomptes)/, [...ACOMPTES, ...r('as.recouvrement', 'as.mois')]],
  [/^IRPP-(PE|MICRO|REEL):(regime|micro|reel\.regime)$/, t('seuil.micro', 'seuil.pe', 'irpp.pe.vente', 'irpp.pe.service', 'irpp.micro')],
  [/^IRPP-PE:q[12]$/, [...t('irpp.pe.quotite1'), ...PAIEMENT]],
  [/:pv84\.insuff$/, t('irpp.pv', 'irpp.pv.frais', 'irpp.pv.travaux', 'irpp.pv.forfait')],
  [/:min\.redev/, m('redev.fait', 'redev.cobalt', 'redev.cuivre', 'redev.or', 'redev.pierres', 'redev.fer', 'redev.construction')],
  [/:min\.dov$/, [...m('dov'), ...t('min.dov.penalite')]],
  [/:min\.sp$/, m('sp.taux', 'sp.seuil', 'sp.deficits', 'sp.etude')],
  [/:min\.dotcom$/, m('dotcom')],
  [/:min\.reint$/, m('prov.gisement', 'prov.rehab', 'amort', 'deficit', 'deficit.ordre', 'rd', 'redev.deduct')],
  [/:min\.superficie$/, t('min.sup.pe1', 'min.sup.pe2', 'min.sup.pe3', 'min.sup.pe4', 'min.sup.pr1', 'min.sup.pr2', 'min.sup.pr3', 'min.sup.pr4')],
  [/:min\.droits\.entree$/, [...m('douane.entree'), ...t('min.de.avant', 'min.de.exploit', 'min.de.carburant', 'min.de.conso')]],
  [/:min\.cession\.droits$/, t('min.cession.droits')],
  [/:min\.articulation$/, m('exclusif', 'stab')],
  [/:min\.im$/, t('min.im.dividendes')], [/:min\.(pnr|ipps)$/, [...m('ipps'), ...t('min.pnr')]], [/:min\.iere$/, m('iere')],
];

/** Points communs à tous les impôts, du plus grave au plus courant. */
export const LIENS_COMMUNS: [RegExp, string[]][] = [
  [/:non-depot$/, [...t('pen.office', 'pen.office.recidive'), 'r:cf.relance']],
  [/:insuffisance$/, [...r('as.redressement'), ...t('pen.contradictoire', 'pen.contradictoire.recidive', 'int.retard', 'int.retard.plafond', 'proc.delai.observations')]],
  [/:(paiement|depot-tardif|q[12])$/, PAIEMENT],
  [/:piece:/, [...r('as.renseignements'), ...t('proc.renseignements', 'astreinte.rens.ge', 'astreinte.rens.me', 'astreinte.rens.pe')]],
];

/** Impôt d'un contrôle : matières du quiz, la principale d'abord. */
export const MATIERES_MODULE: Record<string, Matiere[]> = {
  TVA: ['tva', 'facture'], IBP: ['ibp'], IPR: ['ipr'], IM: ['im'], IBPPE: ['ibppe'], MINIER: ['minier'], IS: ['is'], IRPP: ['irpp'], PNR: ['prelevements'], RCMNR: ['prelevements'], EXPAT: ['prelevements'],
};
export const matieresDuModule = (id: string): Matiere[] => MATIERES_MODULE[id] ?? MATIERES_MODULE[id.split('-')[0]] ?? [];

/** Contrôles qui partagent une matière avec d'autres : questions de ce contrôle seulement. */
export const FOND: Record<string, string[]> = {
  PNR: [...r('pr.base', 'pr.prestataire', 'pr.calcul14', 'pr.echeance'), ...t('pnr.taux')],
  RCMNR: [...r('pr.rcm', 'pr.moment'), ...t('rcmnr.taux')],
  EXPAT: [...r('pr.expat', 'pr.expatcalc', 'pr.neant'), ...t('expat.taux')],
  'IRPP-SAL': [...t('irpp.famille', 'irpp.glob.retraite', 'irpp.glob.assurance', 'ipr.occasionnel'), ...r('so.irpp')],
  'IRPP-PE': t('irpp.pe.vente', 'irpp.pe.service', 'irpp.pe.quotite1', 'seuil.pe'),
  'IRPP-MICRO': t('irpp.micro', 'seuil.micro', 'seuil.pe'),
  'IRPP-RCM': [...t('irpp.rcm', 'irpp.mere.part')],
  'IRPP-PV': t('irpp.pv', 'irpp.pv.frais', 'irpp.pv.travaux', 'irpp.pv.forfait'),
  'IRPP-PV84': t('irpp.pv', 'irpp.pv.frais', 'irpp.pv.travaux', 'irpp.pv.forfait'),
  'IRPP-REEL': t('irpp.minimum', 'irpp.mixtes', 'irpp.bic.cotisations', 'is.acompte1', 'is.acompte2', 'is.acompte3', 'seuil.pe'),
};

/** Fiche du Guide à relire pour une matière, quand il y en a une qui la résume. */
export const FICHE_MATIERE: Partial<Record<Matiere, string>> = {
  tva: 't26.tva', is: 'r26.is', irpp: 'r26.irpp', prelevements: 'r26.prelev', procedure: 'proc.contradictoire', assiette: 'pen.assiette', recouvrement: 'rec.amr', contentieux: 'ctx.reclamation',
  prix_transfert: 'pt.delimitation', reformes: 'r26.vigueur', finances_publiques: 't26.vigueur',
};

/** Article de la fiche d'une question, écrit comme la Recherche l'attend ; undefined quand la source n'est pas un article. */
export function baseDe(q: Question): string | undefined {
  const art = q.fiche.article?.replace(/^art\. /, '').match(/^\d+(?:er)?(?: (?:bis|ter|quater|quinquies|sexies|septies|octies)\b)?(?: [A-D]\b)?/)?.[0];
  if (!art) return undefined;
  const x = q.fiche.texte;
  if (/^Code minier/.test(x)) return `Code minier art. ${art}`;
  if (/^Règlement minier/.test(x)) return `Règlement minier art. ${art}`;
  if (/^Décret n° 23\/10 /.test(x)) return `Décret 23/10 art. ${art}`;
  const n = /^(Loi|O\.-L\.)[^\d]*(\d+\/\d+)/.exec(x);
  // Les trois textes de base sont lisibles en entier ; pour les autres lois, seulement les articles présents dans le Guide.
  return n && (/^(004\/2003|10\/001|69\/009)$/.test(n[2]) || TEXTES.some((t) => t.art === art && t.loi.includes(n[2]))) ? `${n[1]} ${n[2]} art. ${art}` : undefined;
}
