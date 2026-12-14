// Outils numériques communs.
export const r2 = (x: number): number => Math.round((x + Number.EPSILON) * 100) / 100;

export function fmt(x: number | null | undefined, dec = 2): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  if (Math.abs(x) < 0.5 * 10 ** -dec) x = 0;
  return x.toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }).replace(/ /g, ' ');
}

export function pct(x: number, dec = 2): string {
  return fmt(x * 100, dec) + ' %';
}

/** Lit un nombre saisi à la française ("1 234,56") ou à l'anglaise. */
export function parseNum(s: string | number | null | undefined): number {
  if (typeof s === 'number') return s;
  if (!s) return 0;
  let t = String(s).trim().replace(/[\s  ]/g, '').replace(/FC|CDF|USD|\$/gi, '');
  if (/^\(.*\)$/.test(t)) t = '-' + t.slice(1, -1);
  if (t.includes(',') && t.includes('.')) {
    // le dernier séparateur est le séparateur décimal
    if (t.lastIndexOf(',') > t.lastIndexOf('.')) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(/,/g, '');
  } else if (t.includes(',')) t = t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

export interface Ligne { code: string; libelle: string; valeur: number; formule?: string }
