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

/** Ajoute des mois de date à date ; si le jour n'existe pas dans le mois d'arrivée, son dernier jour (30/11 + 3 mois = 28 ou 29/02). */
export function ajouterMois(d: string, n: number): string {
  const x = lireISO(d), jour = x.getUTCDate();
  x.setUTCDate(1);
  x.setUTCMonth(x.getUTCMonth() + n);
  x.setUTCDate(Math.min(jour, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate()));
  return iso(x);
}
