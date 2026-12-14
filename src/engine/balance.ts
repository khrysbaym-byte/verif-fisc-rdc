import { parseNum, r2 } from './num';

// Balance à 6 colonnes (AUOHC art. 19 ; cours « Vérification de comptabilité informatisée », diapos 20-21) :
// solde d'ouverture débit/crédit, mouvements débit/crédit, solde de clôture débit/crédit.

export interface CompteBalance {
  compte: string;
  intitule: string;
  siD: number; siC: number;
  mvD: number; mvC: number;
  sfD: number; sfC: number;
}

export interface Anomalie { niveau: 'erreur' | 'alerte' | 'info'; message: string; source: string; compte?: string }

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/** Détecte les colonnes d'une balance d'après l'en-tête (tolérant aux libellés usuels). */
export function detecterColonnes(entete: string[]): Record<keyof CompteBalance, number> | null {
  const h = entete.map((x) => norm(String(x ?? '')));
  const find = (...keys: string[]) => h.findIndex((c) => keys.some((k) => c.includes(k)));
  const compte = find('compte', 'numero', 'ncompte', 'account');
  const intitule = find('intitule', 'libelle', 'designation', 'label');
  // colonnes numériques : on prend l'ordre usuel si les libellés sont ambigus
  const num = h.map((_, i) => i).filter((i) => i !== compte && i !== intitule);
  if (compte < 0 || num.length < 6) return null;
  const pick = (keys: string[][], fallback: number) => {
    const i = h.findIndex((c, k) => num.includes(k) && keys.every((g) => g.some((x) => c.includes(x))));
    return i >= 0 ? i : num[fallback];
  };
  return {
    compte, intitule: intitule < 0 ? compte : intitule,
    siD: pick([['ouv', 'initial', 'anterieur', 'an', 'si'], ['deb']], 0),
    siC: pick([['ouv', 'initial', 'anterieur', 'an', 'si'], ['cred']], 1),
    mvD: pick([['mouv', 'mvt', 'periode'], ['deb']], 2),
    mvC: pick([['mouv', 'mvt', 'periode'], ['cred']], 3),
    sfD: pick([['clot', 'final', 'fin', 'sf'], ['deb']], 4),
    sfC: pick([['clot', 'final', 'fin', 'sf'], ['cred']], 5),
  };
}

export function lignesVersBalance(rows: unknown[][]): { comptes: CompteBalance[]; erreurs: string[] } {
  const erreurs: string[] = [];
  let hdr = -1;
  let cols: ReturnType<typeof detecterColonnes> = null;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    cols = detecterColonnes(rows[i].map((x) => String(x ?? '')));
    if (cols) { hdr = i; break; }
  }
  if (!cols) return { comptes: [], erreurs: ['En-tête introuvable : la balance doit contenir une colonne « Compte » et 6 colonnes de montants.'] };
  const comptes: CompteBalance[] = [];
  for (const r of rows.slice(hdr + 1)) {
    const c = String(r[cols.compte] ?? '').trim();
    if (!/^\d{2,}/.test(c)) continue; // ignore totaux et lignes vides
    comptes.push({
      compte: c.replace(/\s/g, ''), intitule: String(r[cols.intitule] ?? '').trim(),
      siD: parseNum(r[cols.siD] as string), siC: parseNum(r[cols.siC] as string),
      mvD: parseNum(r[cols.mvD] as string), mvC: parseNum(r[cols.mvC] as string),
      sfD: parseNum(r[cols.sfD] as string), sfC: parseNum(r[cols.sfC] as string),
    });
  }
  if (!comptes.length) erreurs.push('Aucune ligne de compte reconnue.');
  return { comptes, erreurs };
}

/** Lecture d'un CSV (séparateur ; , ou tabulation), guillemets gérés. */
export function parseCSV(text: string): string[][] {
  const first = text.split(/\r?\n/)[0] ?? '';
  const sep = [';', '\t', ','].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const out: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); out.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}

const TOL = 0.5;

/** Tests de validation des sommes et de cohérence de la balance. */
export function controlerBalance(comptes: CompteBalance[]): { anomalies: Anomalie[]; totaux: Record<string, number> } {
  const a: Anomalie[] = [];
  const t = { siD: 0, siC: 0, mvD: 0, mvC: 0, sfD: 0, sfC: 0 };
  // On ne totalise que les comptes de plus bas niveau (ceux qui ne sont pas préfixe d'un autre).
  const feuilles = comptes.filter((c) => !comptes.some((o) => o !== c && o.compte.length > c.compte.length && o.compte.startsWith(c.compte)));
  for (const c of feuilles) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += c[k];
  const src = 'Balance à 6 colonnes – AUOHC art. 19 ; cours Vérification de comptabilité informatisée (test de validation des sommes)';
  if (Math.abs(t.siD - t.siC) > TOL) a.push({ niveau: 'erreur', message: `Soldes d’ouverture déséquilibrés : débit ${r2(t.siD)} ≠ crédit ${r2(t.siC)}`, source: src });
  if (Math.abs(t.mvD - t.mvC) > TOL) a.push({ niveau: 'erreur', message: `Mouvements déséquilibrés : débit ${r2(t.mvD)} ≠ crédit ${r2(t.mvC)}`, source: src });
  if (Math.abs(t.sfD - t.sfC) > TOL) a.push({ niveau: 'erreur', message: `Soldes de clôture déséquilibrés : débit ${r2(t.sfD)} ≠ crédit ${r2(t.sfC)}`, source: src });
  for (const c of feuilles) {
    const calc = c.siD - c.siC + c.mvD - c.mvC;
    const sf = c.sfD - c.sfC;
    if (Math.abs(calc - sf) > TOL)
      a.push({ niveau: 'erreur', compte: c.compte, message: `Compte ${c.compte} : solde ouverture + mouvements (${r2(calc)}) ≠ solde de clôture (${r2(sf)})`, source: 'Test de cohérence – cours Vérification de comptabilité informatisée' });
    if (c.compte.startsWith('57') && (c.sfC > TOL || c.siC > TOL))
      a.push({ niveau: 'alerte', compte: c.compte, message: `Compte caisse ${c.compte} créditeur : « en aucun cas, le solde du compte caisse est créditeur »`, source: 'Guide du contrôle sur place, objectif 08.10' });
    if (c.compte.startsWith('58') && Math.abs(c.sfD - c.sfC) > TOL)
      a.push({ niveau: 'alerte', compte: c.compte, message: `Compte ${c.compte} (virements internes) non soldé à la clôture`, source: 'Cours Vérification de comptabilité informatisée – le compte 580 est soldé après l’écriture' });
  }
  return { anomalies: a, totaux: Object.fromEntries(Object.entries(t).map(([k, v]) => [k, r2(v)])) };
}

/** Solde net (débit − crédit) de clôture des comptes commençant par un préfixe. */
export function soldePrefixe(comptes: CompteBalance[], prefixes: string[], cote: 'sf' | 'mv' = 'sf'): number {
  const feuilles = comptes.filter((c) => !comptes.some((o) => o !== c && o.compte.length > c.compte.length && o.compte.startsWith(c.compte)));
  let s = 0;
  for (const c of feuilles) if (prefixes.some((p) => c.compte.startsWith(p))) s += cote === 'sf' ? c.sfD - c.sfC : c.mvD - c.mvC;
  return r2(s);
}

/** Agrégats utiles aux rapprochements (comptes SYSCOHADA). */
export function agregats(comptes: CompteBalance[]) {
  return {
    chiffreAffaires: -soldePrefixe(comptes, ['70']),
    ventesMarchandises: -soldePrefixe(comptes, ['701']),
    achatsMarchandises: soldePrefixe(comptes, ['601']),
    variationStockMarchandises: soldePrefixe(comptes, ['6031']),
    chargesPersonnel: soldePrefixe(comptes, ['66']),
    clients: soldePrefixe(comptes, ['41']),
    tvaFacturee: -soldePrefixe(comptes, ['443']),
    tvaRecuperable: soldePrefixe(comptes, ['445']),
    caisse: soldePrefixe(comptes, ['57']),
    banques: soldePrefixe(comptes, ['52']),
    mouvementsDebitTresorerie: soldePrefixe(comptes.map((c) => ({ ...c, mvC: 0 })), ['52', '57'], 'mv'),
    mouvementsDebitClients: soldePrefixe(comptes.map((c) => ({ ...c, mvC: 0 })), ['411'], 'mv'),
    resultat: -soldePrefixe(comptes, ['13']),
  };
}
