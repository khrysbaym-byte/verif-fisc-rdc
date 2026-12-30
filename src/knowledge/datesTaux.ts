// Dates et valeurs écartées, pour l'affichage seulement : aucun calcul et aucune alerte ne lit ce fichier.
// Les dates viennent des mentions « modifié par » du Code des impôts 2023, du décret n° 18/041, du Code et du Règlement miniers.
import { TAUX, type Taux } from './rates';
import { fmt, pctCourt } from '../engine/num';

const FIN_OL69 = '31/12/2025 (art. 152 Loi n° 23/053)';
const LF05 = 'l’exercice 2020 (LF n° 19/005 du 31/12/2019)', LF18 = 'l’exercice 2019 (LF n° 18/025 du 13/12/2018)', LF20 = 'l’exercice 2021 (LF n° 20/020 du 28/12/2020)', LF22 = 'l’exercice 2023 (LF n° 22/071 du 28/12/2022)';
const OL13 = 'le 23/02/2013 (O.-L. n° 13/005)', LF17 = 'le 23/06/2017 (LF n° 17/005)', L004 = 'la Loi n° 004/2003 du 13/03/2003, article sans modification citée dans le Code 2023', OL69 = 'l’O.-L. n° 69/009, article sans modification citée dans le Code 2023', OL10 = 'l’O.-L. n° 10/001 du 20/08/2010, article sans modification citée dans le Code 2023';
const CNSS = { exact: 'depuis le 01/01/2019 (décret n° 18/041 du 24/11/2018)' };

/** Taux sans date dans rates.ts. `moins` : le texte lu porte cette valeur au moins depuis cette loi. `non` : aucune date trouvée, et pourquoi. */
export const DATES: Record<string, { moins?: string; exact?: string; fin?: string; non?: string }> = {
  'ipr.plafond': { moins: LF05 }, 'ipr.occasionnel': { moins: OL69, fin: FIN_OL69 }, 'ipr.fincontrat': { moins: OL69, fin: FIN_OL69 },
  'ipr.logement': { moins: LF22 }, 'ipr.transport.courses': { moins: LF22 },
  'ipr.jours.transport': { non: 'valeur d’un corrigé de cours' }, 'iere.minier': { non: 'valeur d’un cours, absente du Code minier de 2018' },
  onem: { non: 'valeur imprimée sur un formulaire de 2015' }, 'inpp.1': { non: 'valeur imprimée sur un formulaire de 2015' }, 'inpp.2': { non: 'valeur imprimée sur un formulaire de 2015' }, 'inpp.3': { non: 'valeur imprimée sur un formulaire de 2015' }, 'inpp.4': { non: 'valeur imprimée sur un formulaire de 2015' },
  'cnss.pension': CNSS, 'cnss.pf': CNSS, 'cnss.rp': CNSS,
  'im.base.ca': { exact: 'depuis ' + LF22, fin: FIN_OL69 }, 'im.redevance.charges': { moins: LF22, fin: FIN_OL69 },
  'tva.taux': { moins: LF22 }, 'tva.reg.meuble': { moins: OL10 }, 'tva.reg.immeuble': { moins: OL10 },
  'pen.contradictoire': { moins: LF18 }, 'pen.contradictoire.recidive': { moins: LF18 }, 'pen.office': { moins: LF18 }, 'pen.office.recidive': { moins: LF18 }, 'int.retard': { moins: LF18 }, 'int.retard.plafond': { moins: LF18 }, 'int.moratoire': { moins: LF20 },
  'pen.part.tresor': { non: 'valeur des modèles d’avis' }, 'amort.exc.taux': { moins: OL69 }, 'amort.exc.export': { moins: OL69 }, incorporation: { non: 'valeur d’un cours, article absent du Code 2023' },
  'min.dov.penalite': { moins: 'le 08/06/2018 (décret n° 18/024, Règlement minier)' }, 'min.prov.ca': { moins: 'le 09/03/2018 (Loi n° 18/001, Code minier)' },
  'proc.delai.avis': { moins: L004 }, 'proc.delai.observations': { moins: LF22 }, 'proc.inopine.periode': { non: 'valeur d’une instruction interne' }, 'proc.rappel': { moins: LF22 }, 'proc.prescription.recouv': { moins: LF17 },
  'proc.reclamation': { moins: LF20 }, 'proc.decision': { moins: LF20 }, 'proc.amr.paiement': { moins: L004 }, 'proc.miseendemeure': { moins: LF17 }, 'proc.report.demande': { moins: L004 }, 'proc.report.max': { moins: L004 },
  'proc.renseignements': { moins: OL13 }, 'proc.recours.juridictionnel': { moins: LF20 }, 'proc.sursis': { moins: LF20 },
};

const j = (iso: string) => iso.split('-').reverse().join('/');

/** Phrase affichée sous chaque taux, dans Paramètres. */
export function validite(t: Taux): string {
  if (t.du && t.au) return `Valable du ${j(t.du)} au ${j(t.au)}.`;
  if (t.du) return `Valable depuis le ${j(t.du)}.`;
  if (t.au) return `Valable jusqu’au ${j(t.au)}. Date de début non trouvée.`;
  const d = DATES[t.id], fin = d?.fin ? `, jusqu’au ${d.fin}` : '';
  if (d?.exact) return `Valable ${d.exact}${fin}.`;
  if (d?.moins) return `Valable au moins depuis ${d.moins}${fin}. Date de début exacte non trouvée.`;
  return `Date non trouvée${d?.non ? ` : ${d.non}` : ''}.`;
}

/** Autre valeur rencontrée dans un document, et pourquoi elle n'est pas appliquée. */
export const ECARTES: Record<string, string> = {
  'ipr.qpo': 'Autre valeur : 3,5 % (cours « Contrôle sur place 1 », corrigé série A). Écartée : le décret n° 18/041 fixe 5 % depuis le 01/01/2019, et un cours ne remplace pas un décret.',
  'int.moratoire': 'Autre valeur : 4 % (modèles d’avis, annexes 1 et 2). Écartée : ces modèles sont antérieurs à la LF n° 20/020 du 28/12/2020 ; l’article 91 dit 2 %.',
  'iere.minier': 'Valeur du cours, écartée du contrôle guidé : l’article 244 bis du Code minier donne 12,5 % pendant les dix premières années du projet, puis 25 %.',
  'irpp.micro': 'Autre valeur : 50 000 FC (module IRPP, p. 27). Écartée : le document de la DGI et le même module (p. 78) donnent 30 USD. Je n’ai pas lu l’arrêté.',
  'proc.reclamation': 'Autre valeur : 6 mois (cours sur les procédures). Écartée : l’article 104 dit trois mois depuis la LF n° 20/020 du 28/12/2020.',
  'proc.sursis': 'Autre valeur : un cinquième (cours « Avis de redressement »). Écartée : l’article 110 dit un dixième.',
  onem: 'Autre valeur : 0,5 % depuis août 2025, selon l’Agence congolaise de presse. Non appliquée : je n’ai pas lu l’arrêté. À vérifier avant usage.',
  ...Object.fromEntries(['inpp.1', 'inpp.2', 'inpp.3', 'inpp.4'].map((x) => [x, 'Autre valeur : hausse annoncée pour 2026 par des éditeurs de paie. Non appliquée : je n’ai pas lu le texte. À vérifier avant usage.'])),
};

/** Valeurs successives d'une même règle : l'ancienne, puis celles qui l'ont remplacée. */
export const SUITES: { nom: string; avant: string; apres: string[] }[] = [
  { nom: 'Minimum d’IPR par mois', avant: 'ipr.minimum.ancien', apres: ['ipr.minimum'] },
  { nom: 'Cotisation CNSS du salarié', avant: 'ipr.qpo.ancien', apres: ['ipr.qpo'] },
  { nom: 'Impôt mobilier, base forfaitaire des actions ou parts', avant: 'im.actions.ancien', apres: ['im.actions'] },
  { nom: 'Impôt mobilier, base forfaitaire des parts d’associés', avant: 'im.parts.ancien', apres: ['im.parts'] },
  { nom: 'Micro-entreprise, chiffre d’affaires maximal', avant: 'ibp.seuil.micro', apres: ['seuil.micro'] },
  { nom: 'Petite entreprise, limite de chiffre d’affaires', avant: 'ibp.seuil.pe', apres: ['seuil.pe'] },
  { nom: 'Forfait annuel d’une micro-entreprise', avant: 'ibp.micro', apres: ['irpp.micro'] },
  { nom: 'Taux réduit de TVA', avant: 'tva.r8.avant', apres: ['tva.r1', 'tva.r5', 'tva.r8'] },
];

const valeur = (t: Taux) => (t.unite === '%' ? pctCourt(t.valeur) : fmt(t.valeur, 0) + (t.unite ? ' ' + t.unite : ''));

/** Taux utilisés dans un contrôle et remplacés depuis. Information seulement : le calcul garde le taux de la période contrôlée. */
export function changements(utilises: Iterable<string>, periode: string): string[] {
  const u = new Set(utilises), par = (id: string) => TAUX.find((t) => t.id === id)!;
  return SUITES.filter((s) => u.has(s.avant) && periode.slice(0, 7) <= par(s.avant).au!.slice(0, periode.length)).map((s) => {
    const suite = s.apres.map(par).map((t) => `${valeur(t)} ${t.au ? `du ${j(t.du!)} au ${j(t.au)}` : `depuis le ${j(t.du!)}`}${t.statut === 'confirmé' ? '' : ' (à confirmer)'}`);
    return `${s.nom} : ${valeur(par(s.avant))} pour ${periode.slice(0, 4)} ; ${suite.join(' ; ')}.`;
  });
}

/** Pénalités anciennes : le Code 2023 ne donne pas la rédaction précédente des articles 89 et 91. */
export const ART89 = 'Avant 2019, ancien texte non lu : l’article 89 a été modifié par la LF n° 18/025 du 13/12/2018. Le calcul applique les taux du texte actuel, à vérifier avant de conclure.';
export const ART91 = 'Avant 2021, ancien texte non lu : l’article 91 a été modifié par la LF n° 20/020 du 28/12/2020. Le calcul applique 2 % par mois, à vérifier avant de conclure.';
export const ART91_AVIS = 'Avant 2021, ancien texte non lu : l’article 91 (retard de paiement) a été modifié par la LF n° 20/020 du 28/12/2020. Si vous réclamez aussi cette majoration, vérifiez son taux.';
