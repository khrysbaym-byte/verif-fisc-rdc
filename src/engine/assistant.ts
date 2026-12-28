// Assistant du dossier : comprend quelques questions et répond avec les saisies du dossier et les procédures de la bibliothèque.
// Règles pures, sur l'appareil. Une question comprise à moitié donne un choix, jamais une réponse au hasard.
import type { Dossier } from '../state/store';
import { mots, racine } from '../knowledge/recherche';
import { actes, AVIS_REDRESSEMENT, classer, dureeLisible, echeanceAjout, jj, quand, type Acte, type Ajout, type Delai, type Echeance } from './agenda';
import type { Analyse, Bouton, Conseil } from './copilote';
import { montantChef } from './avis';
import { francs, type Detection, type Ecart } from './ecarts';

export type Demande = { t: 'manque' | 'faire' | 'echeances' | 'ecarts' | 'montant' } | { t: 'delai'; de: string };
export type Compris = { demande: Demande } | { choix: Demande[] } | null;

const AMR = 'Réception de l’AMR';
const minuscule = (s: string) => s[0].toLowerCase() + s.slice(1);
export const libelleDemande = (d: Demande): string => (d.t === 'delai' ? (d.de === AMR ? 'Quel délai après l’AMR ?' : `Quel délai : ${minuscule(d.de)} ?`) : {
  manque: 'Que manque-t-il à ce dossier ?', faire: 'Que dois-je faire maintenant ?', echeances: 'Quelles sont les prochaines échéances ?',
  ecarts: 'Quels écarts restent à expliquer ?', montant: 'Combien y a-t-il à redresser ?',
}[d.t]);
export const PRETES: Demande[] = [{ t: 'manque' }, { t: 'faire' }, { t: 'echeances' }, { t: 'delai', de: AMR }, { t: 'ecarts' }, { t: 'montant' }];

// ------------------------------------------------------------------ Comprendre
const D = {
  redressement: AVIS_REDRESSEMENT, observations: 'Réception des observations', verification: 'Réception de l’avis de vérification', inopine: 'Remise de l’avis de vérification (contrôle inopiné)',
  intervention: 'Première intervention', eclaircissements: 'Réception de la demande d’éclaircissements', renseignements: 'Réception de la demande de renseignements par le tiers', pieces: 'Réception de la demande de pièces',
  relance: 'Réception de la relance', commandement: 'Signification du commandement', publication: 'Publication du commandement', demeure: 'Réception de la mise en demeure', atd: 'Réception de l’avis à tiers détenteurs par le tiers',
  pv: 'Signification du procès-verbal de saisie', conservatoire: 'Saisie conservatoire', echelonnement: 'Accord d’échelonnement', prescription: 'Dépôt de la déclaration, émission de l’AMR ou dernier acte interruptif',
  privilege: 'Dépôt de la déclaration ou émission de l’AMR', reclamation: 'Réception de la réclamation', reclamer: 'Déclaration ou réception de l’AMR', recours: 'Notification de la décision, ou fin des 3 mois sans réponse',
  poursuite: 'Notification de la décision, ou fin des 72 heures', tribunal: 'Saisine du Tribunal', commission: 'Saisine de la Commission', reexamen: 'Réception de la lettre autorisant le réexamen',
  charges: 'Dépôt du cahier des charges', cotisation: 'Décision administrative ou judiciaire définitive', credit: 'Prise en recettes du paiement',
} as const;
/** Première règle vérifiée : ses actes. Plusieurs actes : l'agent choisit. */
const ACTES: [RegExp, (keyof typeof D | typeof AMR)[]][] = [
  [/cahier des charges/, ['charges', 'publication']], [/publi\w+ du commandement/, ['publication', 'commandement']], [/commandement/, ['commandement']],
  [/prescri/, ['prescription']], [/privilege/, ['privilege']], [/reexamen|erreur de droit/, ['reexamen']],
  [/\bamr\b|mise en recouvrement/, [AMR]], [/tiers detenteur|\batd\b/, ['atd']], [/mise en demeure/, ['demeure']],
  [/conservatoire/, ['conservatoire']], [/proces verbal de saisie|pv de saisie/, ['pv']], [/saisie/, ['pv', 'conservatoire']], [/echelonn|etalement/, ['echelonnement']],
  [/repon\w* aux observations|observations du contribuable/, ['observations']], [/observations?/, ['redressement', 'observations']], [/inopine/, ['inopine']],
  [/redressement/, ['redressement']], [/avis de verification/, ['verification']], [/premiere intervention|duree (du|d un) controle|fin du controle|controle ponctuel|controle sur place/, ['intervention']], [/verification/, ['verification', 'intervention']],
  [/eclaircissement/, ['eclaircissements']], [/renseignements?.*tiers|tiers.*renseignements?/, ['renseignements']], [/renseignement/, ['eclaircissements', 'renseignements']], [/demande de pieces|produire les pieces/, ['pieces', 'eclaircissements']],
  [/relance/, ['relance']], [/mediation|commission/, ['commission']], [/cour d appel|cour administrative|cassation/, ['recours']], [/tribunal/, ['poursuite', 'tribunal']], [/recours/, ['recours', 'poursuite']],
  [/(repon\w*|decision|statuer).*reclam|reclam\w* (recue|deposee)|reception de la reclam/, ['reclamation']], [/(faire|deposer|introduire|pour) (une |la |sa )?reclam|contester (l |un )?(impot|imposition)/, ['reclamer']], [/reclam/, ['reclamation', 'reclamer']],
  [/degrevement|prise en recettes/, ['credit']], [/nouvelle cotisation|decision administrative ou judiciaire/, ['cotisation']],
];
const DELAI = /\bdelais?\b|combien de (temps|jours|mois)|date limite|temps (pour|apres|avant)|\bduree\b|jusqu a quand|quand (expire|finit|se termine)|\bexpire/;
const DOSSIER: [RegExp, Demande['t'] & ('manque' | 'faire' | 'echeances' | 'ecarts' | 'montant')][] = [
  [/\becarts?\b|differences? (a|avec|entre)|incoheren/, 'ecarts'],
  [/combien.*(redress|doit|payer|reclam|penalit)|montant|(somme|total).*(redress|du\b|avis|penalit)|total (general|a payer)/, 'montant'],
  [/manqu|incomplet|completer|pas complet|(que |il )reste.*(avant|avis|dossier)|reste a (saisir|fournir)/, 'manque'],
  [/echeance|agenda|calendrier|dates? limites?|prochain\w* (delai|date)|delais? (du|de ce|de mon) dossier|en retard/, 'echeances'],
  [/(dois je|faut il|quoi|a|que) faire|prochaine (etape|action)|etape suivante|par quoi commencer|en est (ce|le|mon) dossier|ou en (suis|est)|et maintenant/, 'faire'],
];
/** Mots attendus dans ces questions. Un autre mot veut dire que la question porte peut-être sur autre chose. */
const CONNUS = new Set(mots(`le la les l un une des de du d au aux a et ou est sont ce cet cette ces se s sa son ses leur leurs que qui quoi quel quelle quels quelles qu en dans sur sous par pour avec sans ne n pas plus il elle ils elles on je j tu nous vous y t c
  moi mon ma mes notre votre dois doit doivent faut peut peux puis veux voudrais savoir dis dire donne donner montre montrer bonjour merci svp plait combien quand comment jusque jusqu apres avant depuis entre encore maintenant aujourd hui reste restent rester reception recu recue recevoir notification notifie notifier signification signifie remise depot
  dossier contribuable redevable societe entreprise agent administration dgi fisc impot impots receveur huissier tiers verificateur petite moyenne grande delai temps jours jour mois duree date dates limite limites expire expirer finit termine fin quand compter prochain prochaine suivant suivante etape action echeance agenda calendrier retard
  payer paiement repondre reponse faire fait agir commencer finir manque manquer manquant incomplet complet completer saisir fournir piece pieces document documents donnee information informations avis lettre acte demande demander ecart difference incoherence expliquer explication anomalie montant somme total general redresser redressement du dus penalites comprises
  amr mise recouvrement commandement publication cahier charges prescription privilege reexamen erreur droit tiers detenteur detenteurs atd demeure saisie conservatoire proces verbal pv vente echelonnement etalement observations inopine controle place ponctuel premiere intervention verification eclaircissement renseignement produire relance mediation commission cour appel administrative cassation tribunal recours
  decision statuer reclamation reclamer deposer deposee introduire contester imposition degrevement prise recettes nouvelle cotisation judiciaire definitive emission dernier interruptif accord saisine lettre autorisant heures ouvrir voir liste tout toutes tous legal legaux`));
const RACINES = new Set([...CONNUS].map(racine));
const LONGS = [...CONNUS].filter((m) => m.length >= 6);

/** Une seule lettre en trop, en moins ou différente. */
function proche(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
}
const connu = (m: string) => CONNUS.has(m) || RACINES.has(racine(m));

export function comprendre(question: string): Compris {
  // Fautes d'une lettre corrigées seulement vers un mot attendu et unique.
  const l = mots(question).map((m) => { if (connu(m) || m.length < 6) return m; const c = LONGS.filter((x) => proche(m, x)); return c.length === 1 ? c[0] : m; });
  if (!l.length) return null;
  const q = l.join(' '), sur = l.every(connu);
  const rendre = (x: Demande[]): Compris => (x.length === 1 && sur ? { demande: x[0] } : { choix: x });
  // Nom complet d'un acte de l'agenda : il passe avant les mots isolés.
  const nomme = actes().filter((a) => ` ${q} `.includes(` ${mots(a.de).join(' ')} `)).sort((a, b) => b.de.length - a.de.length)[0];
  const acte = nomme ? [{ t: 'delai', de: nomme.de } satisfies Demande] : ACTES.find(([r]) => r.test(q))?.[1].map((k): Demande => ({ t: 'delai', de: k === AMR ? AMR : D[k as keyof typeof D] }));
  const dossier = DOSSIER.find(([r]) => r.test(q))?.[1];
  if (acte && DELAI.test(q)) return rendre(acte);
  if (dossier) return rendre([{ t: dossier }]);
  if (acte) return { choix: acte };
  if (DELAI.test(q) && sur) return { choix: [{ t: 'echeances' }, ...[AMR, D.redressement, D.commandement, D.reclamation].map((de): Demande => ({ t: 'delai', de }))] };
  return null;
}

// ------------------------------------------------------------------ Répondre
export interface Contexte { d: Dossier; a: Analyse; conseil?: Conseil; pret: boolean; detection: Detection; ouverts: Ecart[]; echeances: Echeance[]; faites: ReadonlySet<string>; ajouts: Ajout[]; total: number; jour: string }
export interface LigneReponse { t: string; d?: string; bases?: string[]; bouton?: Bouton }
export interface Reponse {
  titre: string; texte?: string; lignes: LigneReponse[]; notes: string[]; bases: string[];
  /** D'où vient la réponse, quand ce n'est pas un article. */ source?: string;
  boutons: Bouton[]; /** Acte dont la date peut être ajoutée à l'agenda. */ acte?: Acte;
}
const SAISIES = 'vos saisies dans ce dossier';
/** Article précis d'un délai quand l'étape de la procédure en cite plusieurs. Vérifié dans le Code des impôts 2023. */
export const PRECIS: Record<string, string[]> = { [`${AMR}|15j`]: ['Loi 004/2003 art. 60'], [`${AMR}|3m`]: ['Loi 004/2003 art. 104'] };
const estDate = (x?: string) => /^20\d\d-\d\d-\d\d$/.test(x ?? '');
export const dureeAssistant = (x: Pick<Delai, 'n' | 'u' | 'mini'>) => dureeLisible(x.n, x.u) + (x.u === 'm' && x.n >= 24 && x.n % 12 === 0 ? ` (${x.n / 12} ans)` : '') + (x.mini ? ' au moins' : '');

/** Date de l'acte dans ce dossier : l'agenda d'abord, puis les dates saisies. */
function departDe(de: string, { d, ajouts }: Contexte): { date: string; note?: string } | undefined {
  const a = ajouts.filter((x) => x.dossier === d.id && x.de === de).map((x) => x.depart).sort().at(-1);
  if (a) return { date: a };
  if (de === AVIS_REDRESSEMENT && estDate(d.notification)) return { date: d.notification, note: 'Compté depuis la date de notification du dossier. Si le contribuable a reçu l’avis un autre jour, ajoutez la vraie date.' };
  if (de === D.observations && estDate(d.reponseContribuable?.date)) return { date: d.reponseContribuable.date, note: 'Compté depuis la date de la lettre du contribuable. Si vous l’avez reçue un autre jour, ajoutez la vraie date.' };
  if (de === D.verification && estDate(d.avisRecu)) return { date: d.avisRecu };
  return undefined;
}

function delai(de: string, c: Contexte): Reponse {
  const acte = actes().find((a) => a.de === de)!, dep = departDe(de, c), notes = new Set<string>();
  const lignes = acte.delais.map((x): LigneReponse => {
    const e = dep && echeanceAjout({ ...x, id: '', creeLe: '', depart: dep.date });
    if (e?.ferie) notes.add(e.ferie + '.');
    if (x.bases.every((b) => b.startsWith('AUVE'))) notes.add('Les délais qui citent l’AUVE viennent du droit OHADA. Vérifiez la date exacte dans l’acte uniforme.');
    return { t: `${dureeAssistant(x)} : ${minuscule(x.titre)}`, d: e ? `${x.mini ? 'Possible après le' : 'Dans ce dossier : jusqu’au'} ${jj(e.date)}` : undefined, bases: PRECIS[x.cle] ?? x.bases };
  });
  if (acte.delais.some((x) => !x.coche)) notes.add('Un seul de ces délais peut s’appliquer : cela dépend de la situation indiquée sur chaque ligne.');
  if (dep?.note) notes.add(dep.note);
  if (de === AVIS_REDRESSEMENT && c.d.chefs.length && c.d.chefs.every((x) => x.procedure === 'office')) notes.add('Attention : ce dossier est en taxation d’office, qui ne donne pas ce délai (art. 42).');
  return {
    titre: acte.delais.length === 1 ? dureeAssistant(acte.delais[0]) : `${acte.delais.length} délais`, lignes, bases: [], boutons: [], acte,
    texte: `Point de départ : ${minuscule(de)}${dep ? `, le ${jj(dep.date)}` : ''}.`,
    notes: [...(dep ? [] : ['Cette date n’est pas dans le dossier. Ajoutez-la pour obtenir les dates exactes.']), ...notes],
  };
}

export function repondre(x: Demande, c: Contexte): Reponse {
  const { a, conseil } = c, suite = conseil ? [conseil.action] : [], pl = (n: number, s: string) => `${n} ${s}${n > 1 ? 's' : ''}`;
  if (x.t === 'delai') return delai(x.de, c);
  if (x.t === 'manque') {
    if (a.notifie) return { titre: 'L’avis est déjà notifié', texte: conseil ? `Étape suivante : ${minuscule(conseil.titre)}. ${conseil.raison}` : 'Les points à compléter avant l’avis ne s’appliquent plus.', lignes: [], notes: [], bases: conseil?.bases ?? [], source: SAISIES, boutons: suite };
    if (!a.points.length) return { titre: 'Aucun manque relevé', texte: conseil ? `Étape suivante : ${minuscule(conseil.titre)}.` : undefined, lignes: [], notes: ['L’application ne voit que ce qui est saisi : relisez le dossier avant l’avis.'], bases: [], source: SAISIES, boutons: suite };
    return { titre: `${pl(a.points.length, 'point')} avant l’avis`, lignes: a.points.map((p) => ({ t: p.texte, d: p.detail, bouton: p.bouton })), notes: [], bases: [], source: SAISIES, boutons: [] };
  }
  if (x.t === 'faire') return conseil
    ? { titre: conseil.titre, texte: conseil.raison, lignes: [], notes: [], bases: conseil.bases, source: conseil.bases.length ? undefined : conseil.source, boutons: suite }
    : { titre: 'Aucune action proposée', texte: 'Les délais du dossier restent dans l’agenda.', lignes: [], notes: [], bases: [], source: SAISIES, boutons: [] };
  if (x.t === 'echeances') {
    const g = classer(c.echeances, c.jour, c.faites), l = [...g.retard, ...g.semaine, ...g.tard, ...g.ecoule];
    return { titre: l.length ? pl(l.length, 'échéance') : 'Aucune échéance pour ce dossier', lignes: l.map((e) => ({ t: `${e.mini ? 'Après le ' : ''}${jj(e.date)} : ${minuscule(e.titre)}`, d: `${g.retard.includes(e) ? 'En retard ' : ''}${quand(e, c.jour)}`, bases: e.bases })),
      notes: l.length ? [] : ['Demandez par exemple « Quel délai après l’AMR ? » : vous pourrez y saisir la date de l’acte.'], bases: [], source: 'l’agenda de ce dossier', boutons: [] };
  }
  if (x.t === 'ecarts') {
    const n = c.ouverts.length, imp = c.detection.impossibles.length, compare = c.detection.ecarts.length + c.detection.sans.length;
    return { titre: n ? `${pl(n, 'écart')} à expliquer` : compare ? 'Aucun écart à expliquer' : 'Aucune comparaison possible', lignes: c.ouverts.map((e) => ({ t: `${e.titre} : ${francs(e.montant)} FC`, d: e.exercice ? `Exercice ${e.exercice}` : undefined, bases: e.bases })),
      notes: [...(imp ? [`${pl(imp, 'comparaison')} impossible${imp > 1 ? 's' : ''}, faute de données. L’onglet Écarts dit lesquelles.`] : []), ...(n ? ['Un écart n’est pas une fraude : demandez d’abord une explication.'] : [])], bases: [], source: SAISIES, boutons: [{ l: 'Ouvrir les écarts', vers: { onglet: 'ecarts' } }] };
  }
  const n = c.d.chefs.length, rect = !!c.d.rectificatifDate, vides = c.d.chefs.filter((k) => !k.montant).length;
  const part = (k: Dossier['chefs'][number]) => `${francs(montantChef(k, rect))} FC ${k.nature === 'impot' ? 'd’impôt, avant pénalités' : k.nature === 'deduction' ? 'à déduire de la base' : 'à ajouter à la base'}`;
  return { titre: n ? `${francs(c.total)} FC` : 'Aucun redressement saisi', texte: n ? `Total de ${pl(n, 'redressement')}, pénalités et intérêts compris.` : undefined, lignes: c.d.chefs.map((k) => ({ t: `${k.impot} ${k.exercice} : ${k.libelle}`, d: k.montant ? part(k) : 'À chiffrer' })),
    notes: vides ? [`${pl(vides, 'redressement')} sans montant : le total est incomplet.`] : [], bases: [], source: 'le calcul de l’onglet Avis', boutons: [n ? { l: 'Ouvrir l’avis', vers: { onglet: 'avis' } } : { l: 'Ouvrir le contrôle guidé', vers: { onglet: 'controle' } }] };
}
