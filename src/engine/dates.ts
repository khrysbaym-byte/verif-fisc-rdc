// Dates de l'application : le jour est celui de l'appareil (Kinshasa, Lubumbashi…), pas celui de Greenwich.
const p2 = (n: number) => String(n).padStart(2, '0');

/** Jour local AAAA-MM-JJ. */
export const jourLocal = (d: Date = new Date()): string => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

const lireISO = (d: string) => new Date(d.slice(0, 10) + 'T00:00:00Z');
const iso = (d: Date) => (Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10));

export function ajouterJours(d: string, n: number): string {
  const x = lireISO(d);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
}

/**
 * Jours fériés légaux, d'après la liste de l'ordonnance n° 23/042 du 30/03/2023 rapportée par l'ACP (3/04/2023).
 * Le texte de l'ordonnance n'a pas pu être lu : ces jours déclenchent un avertissement, sans déplacer la date.
 */
const FERIES: Record<string, string> = {
  '01-01': '1er janvier', '01-04': '4 janvier', '01-16': '16 janvier', '01-17': '17 janvier', '04-06': '6 avril',
  '05-01': '1er mai', '05-17': '17 mai', '06-30': '30 juin', '08-01': '1er août', '12-25': '25 décembre',
};
/** Le 6 avril n'est férié que depuis 2023 ; pas de report avant 2022. */
const nomFerie = (d: string): string => (d < REPORT_DEPUIS || (d.slice(5, 10) === '04-06' && d < '2023') ? '' : FERIES[d.slice(5, 10)] ?? '');
/** Avertissement si la date limite tombe un jour férié ; chaîne vide sinon. */
export function alerteFerie(d: string): string {
  const nom = nomFerie(d);
  if (!nom) return '';
  // Deux fériés peuvent se suivre (16 et 17 janvier) : on cherche le premier jour ni férié ni de fin de semaine.
  let suivant = jourOuvrableSuivant(ajouterJours(d, 1));
  while (nomFerie(suivant)) suivant = jourOuvrableSuivant(ajouterJours(suivant, 1));
  return `Le ${nom} est annoncé férié (liste rapportée par l’ACP, texte non lu). S’il est chômé, la date limite passe au premier jour ouvrable suivant, le ${suivant.split('-').reverse().join('/')} (art. 110 bis) : à vérifier avant de relever un retard`;
}

/** Samedi ou dimanche → lundi suivant. Les jours fériés sont signalés par alerteFerie, sans déplacer la date. */
export function jourOuvrableSuivant(d: string): string {
  const x = lireISO(d);
  if (Number.isNaN(x.getTime())) return d;
  while (x.getUTCDay() === 0 || x.getUTCDay() === 6) x.setUTCDate(x.getUTCDate() + 1);
  return iso(x);
}

/** L'art. 110 bis Loi 004/2003 a été créé par la LF n° 21/029 du 31/12/2021 : pas de report pour les échéances antérieures à 2022. */
const REPORT_DEPUIS = '2022-01-01';
export const echeanceReportee = (d: string): string => (d < REPORT_DEPUIS ? d : jourOuvrableSuivant(d));

/** Délai en jours (art. 110 bis) : il court du premier jour ouvrable qui suit la réception ; un dernier jour non ouvrable est reporté. */
export function finDelaiJours(reception: string, n: number): string {
  if (reception < REPORT_DEPUIS) return ajouterJours(reception, n);
  return jourOuvrableSuivant(ajouterJours(jourOuvrableSuivant(ajouterJours(reception, 1)), n - 1));
}
/** Délai en mois (art. 110 bis), même règle. */
export function finDelaiMois(reception: string, n: number): string {
  if (reception < REPORT_DEPUIS) return ajouterMois(reception, n);
  return jourOuvrableSuivant(ajouterJours(ajouterMois(jourOuvrableSuivant(ajouterJours(reception, 1)), n), -1));
}

/** Ajoute des mois de date à date ; si le jour n'existe pas dans le mois d'arrivée, son dernier jour (30/11 + 3 mois = 28 ou 29/02). */
export function ajouterMois(d: string, n: number): string {
  const x = lireISO(d), jour = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + n);
  x.setUTCDate(Math.min(jour, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate()));
  return iso(x);
}
