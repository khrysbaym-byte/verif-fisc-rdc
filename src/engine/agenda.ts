// Agenda des échéances. Les délais viennent des procédures de la bibliothèque, avec leurs articles : aucun n'est recopié ici.
import { CATS } from '../knowledge/biblio/catalogue';
import { DECLARATIONS } from '../knowledge/biblio/declarations';
import { PROCEDURES } from '../knowledge/biblio/procedures';
import { ajouterJours, ajouterMois, alerteFerie, echeanceReportee, finDelaiJours, finDelaiMois, jourOuvrableSuivant } from './dates';

export const jj = (d: string) => d.split('-').reverse().join('/');
const REPORT = 'Loi 004/2003 art. 110 bis';

export interface Echeance {
  id: string; origine: 'fiscal' | 'dossier' | 'ajout'; date: string; titre: string; sous: string; bases: string[];
  /** Le calcul, date par date. */ calcul: { d: string; t: string }[];
  dossier?: string; ferie?: string; notes: string[];
  /** Délai minimal : l'acte devient possible après cette date, il n'y a jamais de retard. */ mini?: boolean;
}

// ------------------------------------------------------------------ Actes et délais des procédures
export interface Delai { cle: string; de: string; n: number; u: 'j' | 'm'; titre: string; mini?: boolean; bases: string[]; procedure: string; /** Coché d'office dans le formulaire. */ coche: boolean }
export interface Acte { de: string; groupe: string; delais: Delai[] }

/** Même acte sous deux noms, ou nom trop court une fois sorti de sa procédure. */
const NOM_ACTE: Record<string, string> = {
  'Réception de l’avis': 'Réception de l’avis de vérification',
  'Remise de l’avis de vérification': 'Remise de l’avis de vérification (contrôle inopiné)',
  'Réception de la demande': 'Réception de la demande d’éclaircissements',
  'Réception de la demande par le tiers': 'Réception de la demande de renseignements par le tiers',
  'Réception de l’avis par le tiers': 'Réception de l’avis à tiers détenteurs par le tiers',
  'Date de l’accord': 'Accord d’échelonnement',
  'Date de la saisie conservatoire': 'Saisie conservatoire',
};
/** Titres à lire seuls dans une liste. */
const NOM_EFFET: Record<string, string> = {
  'Réception de l’AMR|15j': 'Date limite de paiement de l’AMR',
  'Signification du commandement|8j': 'Fin du délai du commandement',
  'Signification du commandement|3m': 'Date limite de dépôt du commandement pour publication',
  'Réception de la réclamation|3m': 'Réponse à la réclamation',
  'Réception de la réclamation|30j': 'Fin du délai des moyens nouveaux',
  'Réception de la relance|5j': 'Fin du délai pour déclarer après la relance',
  'Saisine de la Commission|30j': 'Fin du délai de l’avis de la Commission',
  'Accord d’échelonnement|6m': 'Dernière échéance possible de l’échelonnement',
  'Dépôt du cahier des charges|8j': 'Date limite de la sommation du saisi',
  'Décision administrative ou judiciaire définitive|6m': 'Date limite de la nouvelle cotisation',
};
export const AVIS_REDRESSEMENT = 'Réception de l’avis de redressement';
const ohada = (d: Pick<Delai, 'bases'>) => d.bases.length > 0 && d.bases.every((b) => b.startsWith('AUVE'));

let ACTES: Acte[] | null = null;
export function actes(): Acte[] {
  if (ACTES) return ACTES;
  const m = new Map<string, Acte>();
  // La procédure propre à l'acte passe avant celles qui le citent.
  const ordre = [...PROCEDURES].sort((a, b) => Number(b.id === 'amr' || b.id === 'force') - Number(a.id === 'amr' || a.id === 'force'));
  for (const p of ordre) for (const e of p.etapes) for (const c of e.calc ?? []) {
    const de = NOM_ACTE[c.de] ?? c.de, k = `${de}|${c.n}${c.u}`;
    const a = m.get(de) ?? { de, groupe: CATS.find((x) => x.v === p.cat)!.l, delais: [] };
    m.set(de, a);
    if (!a.delais.some((d) => d.cle === k)) a.delais.push({ cle: k, de, n: c.n, u: c.u, titre: NOM_EFFET[k] ?? c.effet, mini: c.mini, bases: e.bases, procedure: p.titre, coche: true });
  }
  for (const a of m.values()) {
    // Durées selon la taille de l'entreprise, ou même décision par deux voies : c'est l'agent qui choisit.
    const auChoix = a.delais.length > 1 && (a.delais.every((d) => d.titre.startsWith('Fin du contrôle')) || a.delais.every((d) => d.titre === a.delais[0].titre));
    for (const d of a.delais) d.coche = !auChoix && !(ohada(d) && a.delais.some((x) => !ohada(x)));
  }
  const rang = (a: Acte) => CATS.findIndex((c) => c.l === a.groupe);
  return (ACTES = [...m.values()].sort((a, b) => rang(a) - rang(b) || a.de.localeCompare(b.de, 'fr')));
}

const duree = (n: number, u: 'j' | 'm') => `${n} ${u === 'j' ? 'jours' : 'mois'}`;
export const dureeLisible = duree;
/** Date de fin et étapes du calcul (art. 110 bis). */
export function finDuDelai(depart: string, n: number, u: 'j' | 'm', de: string): { date: string; calcul: Echeance['calcul'] } {
  const date = u === 'j' ? finDelaiJours(depart, n) : finDelaiMois(depart, n);
  const calcul = [{ d: depart, t: de }];
  if (depart < '2022-01-01') return { date, calcul: [...calcul, { d: date, t: `Fin des ${duree(n, u)}` }] };
  const debut = jourOuvrableSuivant(ajouterJours(depart, 1));
  const brute = u === 'j' ? ajouterJours(debut, n - 1) : ajouterJours(ajouterMois(debut, n), -1);
  calcul.push({ d: debut, t: 'Le délai commence le premier jour ouvrable suivant' }, { d: brute, t: `Fin des ${duree(n, u)}` });
  if (brute !== date) calcul.push({ d: date, t: 'Fin de semaine : report au premier jour ouvrable suivant' });
  return { date, calcul };
}
function avecDelai(id: string, origine: Echeance['origine'], x: Pick<Delai, 'de' | 'n' | 'u' | 'titre' | 'mini' | 'bases'>, depart: string, nom?: string, dossier?: string): Echeance {
  const { date, calcul } = finDuDelai(depart, x.n, x.u, x.de), notes: string[] = [];
  if (ohada(x)) notes.push('Délai du droit OHADA, compté ici comme un délai fiscal. Vérifiez la date exacte dans l’acte uniforme.');
  return { id, origine, date, titre: x.titre, sous: `${nom ? nom + ' · ' : ''}${x.de} le ${jj(depart)}`, bases: ohada(x) || x.bases.includes(REPORT) ? x.bases : [...x.bases, REPORT], calcul, dossier, ferie: alerteFerie(date) || undefined, notes, mini: x.mini };
}

// ------------------------------------------------------------------ Délais ajoutés par l'agent et délais des dossiers
export interface Ajout extends Pick<Delai, 'de' | 'n' | 'u' | 'titre' | 'mini' | 'bases'> { id: string; dossier?: string; depart: string; creeLe: string }
export interface DossierAgenda { id: string; nom: string; notification: string; reponseContribuable: { ref: string; date: string }; rectificatifDate: string }
export const echeanceAjout = (a: Ajout, nom?: string): Echeance => avecDelai('a:' + a.id, 'ajout', a, a.depart, nom, a.dossier);

/** Délai de réponse à l'avis de redressement, tant que le dossier n'indique ni réponse ni avis rectificatif. */
export function echeancesDossier(d: DossierAgenda, ajouts: Ajout[] = []): Echeance[] {
  if (!/^20\d\d-\d\d-\d\d$/.test(d.notification) || d.reponseContribuable.date || d.reponseContribuable.ref.trim() || d.rectificatifDate) return [];
  // L'agent a donné la vraie date de réception : elle remplace la date de notification.
  if (ajouts.some((a) => a.dossier === d.id && a.de === AVIS_REDRESSEMENT)) return [];
  const x = actes().find((a) => a.de === AVIS_REDRESSEMENT)!.delais[0];
  const e = avecDelai(`d:${d.id}:${d.notification}`, 'dossier', { ...x, de: 'Avis de redressement notifié' }, d.notification, d.nom || '(dossier sans nom)', d.id);
  return [{ ...e, notes: ['Compté depuis la date de notification du dossier. Si le contribuable a reçu l’avis un autre jour, ajoutez le délai « Réception de l’avis de redressement » avec la vraie date.', ...e.notes] }];
}

// ------------------------------------------------------------------ Dates fiscales
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const deMois = (m: number) => (/^[ao]/.test(MOIS[m]) ? 'd’' : 'de ') + MOIS[m];
const iso = (a: number, m: number, j: number) => `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`;
const bases = (...ids: string[]) => [...new Set(ids.flatMap((i) => DECLARATIONS.find((d) => d.id === i)!.bases))];
interface Regle { id: string; /** Fiches de déclaration qui donnent la date. */ fiches: string[]; bases: string[]; sous: string; dates: (an: number) => { d: string; t: string }[] }
const mensuel = (titre: string) => (an: number) => MOIS.map((_, i) => ({ d: iso(an, i + 1, 15), t: `${titre} ${deMois((i + 11) % 12)}` }));
export const REGLES: Regle[] = [
  { id: 'tva', fiches: ['tva'], bases: bases('tva'), sous: 'déclaration et paiement', dates: mensuel('TVA') },
  { id: 'salaires', fiches: ['irppsal'], bases: ['Loi 23/053 art. 119', 'Loi 23/052 art. 18'], sous: 'déclaration et versement, même « Néant »', dates: mensuel('IRPP sur les salaires') },
  { id: 'retenues', fiches: ['rcm', 'pv', 'pnr', 'rcmnr', 'expat'], bases: ['Loi 23/052 art. 18 bis', 'Loi 23/052 art. 18 ter', 'Loi 23/052 art. 19', 'Loi 23/052 art. 22 bis', 'LF 25/060 art. 39'], sous: 'capitaux mobiliers, plus-values, non-résidents, expatriés', dates: mensuel('Retenues et prélèvements') },
  { id: 'tiers', fiches: ['tiers'], bases: bases('tiers'), sous: 'sommes versées à des tiers, organismes publics et associations', dates: (a) => [1, 4, 7, 10].map((m, i) => ({ d: iso(a, m, 10), t: `Relevé trimestriel, ${['4e', '1er', '2e', '3e'][i]} trimestre ${i ? a : a - 1}` })) },
  { id: 'pe', fiches: ['irpppe'], bases: ['Loi 23/053 art. 127', 'Loi 23/052 art. 57 quater'], sous: 'IRPP forfaitaire', dates: (a) => [{ d: iso(a, 1, 31), t: 'Petites entreprises : 1er versement (60 %)' }, { d: iso(a, 4, 30), t: 'Petites entreprises : 2e versement (40 %)' }] },
  { id: 'listes', fiches: ['clients', 'fournisseurs'], bases: bases('clients', 'fournisseurs'), sous: 'année précédente', dates: (a) => [{ d: iso(a, 3, 31), t: `Listes des clients et des fournisseurs ${a - 1}` }] },
  { id: 'salan', fiches: [], bases: ['LF 25/060 art. 22'], sous: 'employeurs', dates: (a) => [{ d: iso(a, 3, 31), t: `Déclaration annuelle des salaires ${a - 1}` }] },
  { id: 'annuel', fiches: ['is', 'irppreel'], bases: ['Loi 004/2003 art. 12', 'LF 25/060 art. 31'], sous: 'déclaration et solde', dates: (a) => [{ d: iso(a, 4, 30), t: `IS et IRPP au régime réel ${a - 1}` }] },
  { id: 'micro', fiches: ['irppmicro'], bases: bases('irppmicro'), sous: 'forfait', dates: (a) => [{ d: iso(a, 4, 30), t: 'Micro-entreprises' }] },
  { id: 'acompte', fiches: ['acompte'], bases: bases('acompte'), sous: 'IS et IRPP au régime réel', dates: (a) => [7, 9, 11].map((m, i) => ({ d: iso(a, m, 25), t: `${['1er', '2e', '3e'][i]} acompte provisionnel (${[30, 30, 20][i]} %)` })) },
];
/** Prochaine date de chaque obligation. Si elle est déjà marquée « faite », la suivante est donnée aussi. */
export function datesFiscales(jour: string, faites: ReadonlySet<string> = new Set()): Echeance[] {
  const an = Number(jour.slice(0, 4));
  return REGLES.flatMap((r) => {
    const l: Echeance[] = [];
    for (const x of [an, an + 1, an + 2].flatMap(r.dates)) {
      const date = echeanceReportee(x.d); if (date < jour) continue;
      const id = `f:${r.id}:${x.d}`;
      l.push({ id, origine: 'fiscal', date, titre: x.t, sous: `Date fiscale · ${r.sous}`, bases: date === x.d ? r.bases : [...r.bases, REPORT], calcul: [{ d: x.d, t: 'Date fixée par la loi' }, ...(date === x.d ? [] : [{ d: date, t: 'Fin de semaine : report au premier jour ouvrable suivant' }])], ferie: alerteFerie(date) || undefined, notes: [] });
      if (!faites.has(id)) break;
    }
    return l;
  });
}

// ------------------------------------------------------------------ Classement
export const joursEntre = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000);
export type Groupe = 'retard' | 'semaine' | 'tard' | 'ecoule' | 'fait';
export function groupeDe(e: Echeance, jour: string, faites: ReadonlySet<string>): Groupe {
  if (faites.has(e.id)) return 'fait';
  const n = joursEntre(jour, e.date);
  return n < 0 ? (e.mini ? 'ecoule' : 'retard') : n <= 7 ? 'semaine' : 'tard';
}
export function classer(l: Echeance[], jour: string, faites: ReadonlySet<string> = new Set()): Record<Groupe, Echeance[]> {
  const g: Record<Groupe, Echeance[]> = { retard: [], semaine: [], tard: [], ecoule: [], fait: [] };
  for (const e of [...l].sort((a, b) => a.date.localeCompare(b.date) || a.titre.localeCompare(b.titre, 'fr'))) g[groupeDe(e, jour, faites)].push(e);
  return g;
}
/** « demain », « 4 jours », « depuis 7 jours »… */
export function quand(e: Echeance, jour: string): string {
  const n = joursEntre(jour, e.date), long = (k: number) => (k < 90 ? `${k} jour${k > 1 ? 's' : ''}` : k < 730 ? `${Math.round(k / 30.4)} mois` : `${Math.floor(k / 365.25)} ans`);
  if (n < 0) return e.mini ? 'possible' : `depuis ${long(-n)}`;
  return n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : long(n);
}
