// Outils numériques communs.
export const r2 = (x: number): number => Math.round((x + Number.EPSILON) * 100) / 100;

/** Un seul formateur par nombre de décimales : en créer un à chaque appel est lent. */
const FORMATS = new Map<number, Intl.NumberFormat>();
const format = (dec: number) => { let f = FORMATS.get(dec); if (!f) FORMATS.set(dec, f = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec })); return f; };
export function fmt(x: number | null | undefined, dec = 2): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  if (Math.abs(x) < 0.5 * 10 ** -dec) x = 0;
  return format(dec).format(x).replace(/ /g, ' ');
}

export function pct(x: number, dec = 2): string {
  return fmt(x * 100, dec) + ' %';
}

/** Taux court à la française : « 2 % », « 3,5 % », « 33,33 % ». */
export const pctCourt = (x: number): string => fmt(x * 100, 2).replace(/,00$/, '').replace(/(,\d)0$/, '$1') + ' %';

/** Art. 150 Loi 23/053 : arrondi à l'unité, puis à la centaine de FC (tranche ≥ 50 FC → centaine supérieure). */
export function arrondi150(x: number): number {
  const u = Math.round(r2(x));
  return Math.sign(u) * Math.round(Math.abs(u) / 100) * 100;
}

/**
 * Lit un nombre saisi à la française (« 1 234,56 », « 1.350.000 »), à l'anglaise (« 1,350,000.50 »),
 * avec apostrophes, devise, « % », parenthèses comptables ou signe « − ». NaN si le texte est vide ou illisible.
 * Un point suivi de trois chiffres sépare les milliers (« 10.000 » = dix mille), sauf écriture anglaise (fichier importé) ou taux
 * (« 2.125 % » et « 2,125 % » restent des décimales).
 */
export function lireNombre(s: string | number | null | undefined, ecriture?: 'anglaise' | 'taux'): number {
  if (typeof s === 'number') return s;
  if (s === null || s === undefined) return NaN;
  let t = String(s).trim().replace(/[\s'’ʼ`´]/g, '').replace(/[−–—]/g, '-').replace(/FC|CDF|USD|\$/gi, '').replace(/%$/, '');
  if (/^\(.*\)$/.test(t)) t = '-' + t.slice(1, -1);
  const signe = /^[+-]/.exec(t)?.[0] ?? '';
  t = t.slice(signe.length);
  if (t.includes(',') && t.includes('.')) {
    // le dernier séparateur est le séparateur décimal
    if (t.lastIndexOf(',') > t.lastIndexOf('.')) t = t.replace(/\./g, '').replace(',', '.');
    else t = t.replace(/,/g, '');
  } else if (/^\d{1,3}(\.\d{3}){2,}$/.test(t) || (!ecriture && /^[1-9]\d{0,2}\.\d{3}$/.test(t))) t = t.replace(/\./g, '');
  else if (/^\d{1,3}(,\d{3}){2,}$/.test(t) || (ecriture === 'anglaise' && /^[1-9]\d{0,2},\d{3}$/.test(t))) t = t.replace(/,/g, '');
  else t = t.replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return NaN;
  return Number(t) * (signe === '-' ? -1 : 1);
}

/** Comme `lireNombre`, mais 0 quand il n'y a rien de lisible. */
export function parseNum(s: string | number | null | undefined, ecriture?: 'anglaise' | 'taux'): number {
  const n = lireNombre(s, ecriture);
  return Number.isFinite(n) ? n : 0;
}

/** Nombre tel qu'affiché dans un champ : « 1 350 000,5 ». */
export function grouper(x: number): string {
  const t = String(x);
  if (!Number.isFinite(x) || t.includes('e')) return t;
  const [e, d] = t.split('.');
  return e.replace(/\B(?=(\d{3})+$)/g, '\u202f') + (d ? ',' + d : '');
}

export interface Ligne { code: string; libelle: string; valeur: number; formule?: string }
