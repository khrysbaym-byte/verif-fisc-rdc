// Import / export Excel de la fiche contribuable et des données de déclaration (traitement local, sans réseau).
import type { Dossier, Contribuable } from './store';
import { CONTRIBUABLE_VIDE } from './store';
import type { Module, Valeurs, Ligne } from '../engine/controle';
import { moduleParId, MODULES_CONTROLE } from '../engine/modules';
import { lireNombre } from '../engine/num';

type Cell = string | number | boolean | Date | null;

export const CHAMPS_CONTRIBUABLE: { id: string; libelle: string }[] = [
  { id: 'nom', libelle: 'Dénomination / nom complet' }, { id: 'sigle', libelle: 'Sigle' }, { id: 'numeroImpot', libelle: 'NIF (numéro impôt)' },
  { id: 'formeJuridique', libelle: 'Forme juridique' }, { id: 'adresse', libelle: 'Adresse du siège' }, { id: 'ville', libelle: 'Ville et province' },
  { id: 'activite', libelle: 'Activité / secteur' },
  { id: 'c.typePersonne', libelle: 'Personne morale ou physique (morale / physique)' }, { id: 'c.rccm', libelle: 'RCCM' }, { id: 'c.idNat', libelle: 'Identification nationale' },
  { id: 'c.telephone', libelle: 'Téléphone' }, { id: 'c.email', libelle: 'E-mail' }, { id: 'c.centre', libelle: 'Service gestionnaire (DGE, DPI, CDI…)' },
  { id: 'c.taille', libelle: 'Catégorie (GE / ME / PE / micro)' }, { id: 'c.dateDebutActivite', libelle: 'Début d’activité (AAAA-MM-JJ)' }, { id: 'c.representant', libelle: 'Représentant légal' },
];

const nomFeuille = (m: string, t: string) => ('T_' + m + '_' + t).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 31);

function valeurCellule(type: string, v: unknown): Cell {
  if (v === undefined || v === '') return null;
  if (type === 'bool') return v === true ? 'oui' : 'non';
  return v as Cell;
}

/** Construit les feuilles : Contribuable, Declarations (une ligne par champ) et une feuille par tableau. */
export function feuilles(d: Dossier, modules: { module: Module; periode: string; valeurs: Valeurs }[]) {
  const contrib: Cell[][] = [['Champ', 'Libellé', 'Valeur']];
  for (const c of CHAMPS_CONTRIBUABLE) {
    const v = c.id.startsWith('c.') ? (d.contribuable as unknown as Record<string, string>)[c.id.slice(2)] : (d as unknown as Record<string, string>)[c.id];
    contrib.push([c.id, c.libelle, v ?? '']);
  }
  const decl: Cell[][] = [['Module', 'Période', 'Champ', 'Libellé', 'Type', 'Valeur']];
  const tables: { sheet: string; data: Cell[][] }[] = [];
  for (const { module: m, periode, valeurs } of modules) {
    for (const c of m.champs) {
      if (c.type === 'table') {
        const cols = c.colonnes ?? [];
        const sheet = nomFeuille(m.id, c.id);
        let t = tables.find((x) => x.sheet === sheet);
        if (!t) {
          t = { sheet, data: [['Période', ...cols.map((x) => x.id)], ['# ' + m.libelle + ' — ' + c.libelle, ...cols.map((x) => x.libelle + (x.type === 'bool' ? ' (oui/non)' : x.type === 'choix' ? ` (${(x.options ?? []).map((o) => o.v).join(' / ')})` : ''))]] };
          tables.push(t);
        }
        for (const l of (valeurs[c.id] as Ligne[] | undefined) ?? []) t.data.push([periode, ...cols.map((x) => valeurCellule(x.type, l[x.id]))]);
        continue;
      }
      decl.push([m.id, periode, c.id, c.libelle + (c.requis ? ' *' : ''), c.type === 'bool' ? 'oui/non' : c.type === 'choix' ? (c.options ?? []).map((o) => o.v).join(' / ') : c.type, valeurCellule(c.type, valeurs[c.id])]);
    }
  }
  return [{ sheet: 'Contribuable', data: contrib }, { sheet: 'Declarations', data: decl }, ...tables];
}

export async function exporterExcel(d: Dossier, modules: { module: Module; periode: string; valeurs: Valeurs }[]): Promise<Blob> {
  const { default: write } = await import('write-excel-file/browser');
  const sheets = feuilles(d, modules).map((f) => ({ sheet: f.sheet, data: f.data.map((r) => r.map((value) => (value === null ? null : { value }))) }));
  return write(sheets as never).toBlob();
}

const ILLISIBLE: Record<string, string> = { date: 'date illisible', bool: 'répondre par oui ou non, lu' };

/** Date AAAA-MM-JJ : date Excel, numéro de jour Excel, « 05/04/2027 », « 5-4-2027 », « 2027-04-05 ». undefined si elle n'existe pas. */
function lireDate(x: unknown): string | undefined {
  if (x instanceof Date) return Number.isNaN(x.getTime()) ? undefined : x.toISOString().slice(0, 10);
  if (typeof x === 'number') return x >= 20000 && x < 80000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(x) * 86_400_000).toISOString().slice(0, 10) : undefined;
  const t = String(x).trim();
  const a = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/), b = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const iso = a ? `${a[3]}-${a[2].padStart(2, '0')}-${a[1].padStart(2, '0')}` : b ? b[0] : '';
  const d = new Date(iso + 'T00:00:00Z');
  return iso && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : undefined;
}

/** NaN : valeur illisible, à signaler. */
function versValeur(type: string, x: unknown): number | string | boolean | undefined {
  if (x === null || x === undefined || x === '') return undefined;
  if (type === 'montant' || type === 'nombre') return lireNombre(x as string | number); // NaN : illisible
  if (type === 'taux') { const n = lireNombre(x as string | number, 'taux'); return typeof x === 'string' && x.trim().endsWith('%') ? n / 100 : n; }
  if (type === 'bool') {
    const t = String(x).trim();
    return /^(oui|o|vrai|true|1|x)$/i.test(t) ? true : /^(non|n|faux|false|0)$/i.test(t) ? false : NaN;
  }
  if (type === 'date') return lireDate(x) ?? NaN;
  return String(x);
}

/** Excel transforme souvent « 2026-03 » en date : on retrouve AAAA-MM. */
const periodeLue = (x: unknown) => (x instanceof Date ? x.toISOString().slice(0, 7) : String(x ?? '').trim());

export interface ResultatImport {
  contribuable: Partial<Dossier>; controles: Record<string, { module: string; periode: string; valeurs: Valeurs }>; erreurs: string[]; lus: number;
}

/** Lit des feuilles (format produit par exporterExcel) ; les lignes commençant par « # » sont ignorées. */
export function lireFeuilles(sheets: { sheet: string; data: unknown[][] }[], existants: Dossier['controles'], fiche: Contribuable = CONTRIBUABLE_VIDE): ResultatImport {
  const res: ResultatImport = { contribuable: {}, controles: {}, erreurs: [], lus: 0 };
  const ctl = (mod: string, per: string) => {
    const k = mod + '|' + per;
    res.controles[k] ??= { module: mod, periode: per, valeurs: { ...(existants[k]?.valeurs ?? {}) } };
    return res.controles[k];
  };
  const c = sheets.find((s) => s.sheet === 'Contribuable');
  if (c) {
    const contrib: Partial<Contribuable> = {};
    for (const r of c.data.slice(1)) {
      const id = String(r[0] ?? ''), v = r[2];
      if (!CHAMPS_CONTRIBUABLE.some((x) => x.id === id) || v === null || v === undefined || v === '') continue;
      const choix = id === 'c.typePersonne' ? ['morale', 'physique'] : id === 'c.taille' ? ['GE', 'ME', 'PE', 'micro'] : undefined;
      const lu = id === 'c.dateDebutActivite' ? lireDate(v) : choix ? choix.find((o) => o.toLowerCase() === String(v).trim().toLowerCase()) : String(v);
      if (lu === undefined) { res.erreurs.push(`${CHAMPS_CONTRIBUABLE.find((x) => x.id === id)!.libelle} : ${choix ? 'choix inconnu' : 'date illisible'} « ${String(v)} »`); continue; }
      if (id.startsWith('c.')) (contrib as Record<string, string>)[id.slice(2)] = lu;
      else (res.contribuable as Record<string, string>)[id] = lu;
      res.lus++;
    }
    if (Object.keys(contrib).length) res.contribuable.contribuable = { ...fiche, ...contrib } as Contribuable;
  }
  const dsh = sheets.find((s) => s.sheet === 'Declarations');
  for (const r of dsh?.data.slice(1) ?? []) {
    const [mod, per, champ, , , val] = r as unknown[];
    if (String(mod ?? '').startsWith('#')) continue;
    const m = moduleParId(String(mod ?? ''));
    if (!m) { if (mod) res.erreurs.push(`Module inconnu : ${String(mod)}`); continue; }
    const ch = m.champs.find((x) => x.id === champ);
    if (!ch) { res.erreurs.push(`${m.id} : champ inconnu ${String(champ)}`); continue; }
    const p = periodeLue(per);
    if (!/^\d{4}(-\d{2})?$/.test(p)) { res.erreurs.push(`${m.id}.${ch.id} : période invalide « ${p} » (AAAA ou AAAA-MM)`); continue; }
    const v = versValeur(ch.type, val);
    if (v === undefined) continue;
    if (Number.isNaN(v)) { res.erreurs.push(`${ch.libelle} (${p}) : ${ILLISIBLE[ch.type] ?? 'nombre illisible'} « ${String(val)} »`); continue; }
    if (ch.type === 'choix' && !ch.options?.some((o) => o.v === v)) { res.erreurs.push(`${ch.libelle} (${p}) : choix inconnu « ${String(val)} »`); continue; }
    ctl(m.id, p).valeurs[ch.id] = v;
    res.lus++;
  }
  for (const s of sheets.filter((x) => x.sheet.startsWith('T_'))) {
    const entete = (s.data[0] ?? []).map((x) => String(x ?? ''));
    const m = MODULES_PAR_FEUILLE(s.sheet);
    if (!m) { res.erreurs.push(`Feuille non reconnue : ${s.sheet}`); continue; }
    const ch = m.module.champs.find((x) => x.id === m.table)!;
    const vus = new Set<string>();
    for (const r of s.data.slice(1)) {
      if (String(r[0] ?? '').startsWith('#') || r.every((x) => x === null || x === '')) continue;
      const p = periodeLue(r[0]);
      if (!/^\d{4}(-\d{2})?$/.test(p)) { res.erreurs.push(`${s.sheet} : période invalide « ${p} »`); continue; }
      const l: Ligne = {};
      entete.slice(1).forEach((id, i) => {
        const col = ch.colonnes?.find((x) => x.id === id);
        if (!col) return;
        const v = versValeur(col.type, r[i + 1]);
        if (Number.isNaN(v)) res.erreurs.push(`${col.libelle} (${p}) : ${ILLISIBLE[col.type] ?? 'nombre illisible'} « ${String(r[i + 1])} »`);
        else if (v !== undefined && col.type === 'choix' && !col.options?.some((o) => o.v === v)) res.erreurs.push(`${col.libelle} (${p}) : choix inconnu « ${String(v)} »`);
        else if (v !== undefined) l[id] = v;
      });
      const t = ctl(m.module.id, p);
      const k = m.module.id + '|' + p;
      if (!vus.has(k)) { t.valeurs[ch.id] = []; vus.add(k); } // les lignes importées remplacent le tableau
      (t.valeurs[ch.id] as Ligne[]).push(l);
      res.lus++;
    }
  }
  return res;
}

function MODULES_PAR_FEUILLE(nom: string): { module: Module; table: string } | null {
  for (const m of MODULES_CONTROLE) for (const c of m.champs) if (c.type === 'table' && nomFeuille(m.id, c.id) === nom) return { module: m, table: c.id };
  return null;
}

export async function importerExcel(f: File, existants: Dossier['controles'], fiche?: Contribuable): Promise<ResultatImport> {
  const { default: lire } = await import('read-excel-file/browser');
  const sheets = await lire(f);
  return lireFeuilles(sheets.map((s) => ({ sheet: s.sheet, data: s.data as unknown[][] })), existants, fiche);
}
