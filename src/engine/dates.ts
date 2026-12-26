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

/** Samedi ou dimanche → lundi suivant. Les jours fériés ne sont pas connus de l'application. */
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
