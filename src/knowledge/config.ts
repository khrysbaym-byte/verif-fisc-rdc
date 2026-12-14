/**
 * Configuration de l'institution (fichier config/config.json servi avec l'application, modifié
 * par l'espace d'administration PHP). Elle ne contient AUCUNE donnée de contribuable : seulement
 * des taux, le barème, des textes d'articles et la liste des pièces exigées.
 *
 * Ordre de priorité : Paramètres de l'agent > configuration de l'institution > valeurs du code.
 */
import { TAUX, BAREME_ANNUEL, type Taux, type Tranche, type Statut } from './rates';
import { TEXTES, reindexerTextes, type Texte } from './textes';
import type { Source } from './sources';

export interface ModifTaux {
  valeur?: number; libelle?: string; du?: string; au?: string; statut?: Statut; note?: string;
  reference?: string; motif?: string; le?: string;
}
export interface ModifTexte {
  loi?: string; art?: string; theme?: string; doc?: string; page?: number; nature?: 'extrait' | 'résumé';
  texte?: string; modifie?: string; le?: string;
}
export interface ModifPiece { libelle?: string; textes?: string[]; sanction?: string; desactivee?: boolean; le?: string }
export interface ConfigInstitution {
  version?: number; modifieLe?: string; modifiePar?: string;
  taux?: Record<string, ModifTaux>;
  bareme?: Tranche[] | null;
  textes?: Record<string, ModifTexte>;
  pieces?: Record<string, ModifPiece>;
}

export interface EtatConfig { source: 'serveur' | 'copie locale' | 'aucune'; modifieLe?: string; modifiePar?: string; erreurs: string[] }
export const ETAT_CONFIG: EtatConfig = { source: 'aucune', erreurs: [] };

// ---- valeurs d'origine (pour pouvoir réappliquer et afficher l'origine) ----
type ChampsTaux = Pick<Taux, 'valeur' | 'libelle' | 'du' | 'au' | 'statut' | 'note' | 'sources'>;
const ORIG_TAUX = new Map<string, ChampsTaux>(TAUX.map((t) => [t.id, { valeur: t.valeur, libelle: t.libelle, du: t.du, au: t.au, statut: t.statut, note: t.note, sources: [...t.sources] }]));
const ORIG_BAREME: Tranche[] = BAREME_ANNUEL.map((t) => ({ ...t }));
const ORIG_TEXTES = new Map<string, Texte>(TEXTES.map((t) => [t.id, { ...t }]));
const NB_TEXTES_ORIG = TEXTES.length;

let actuelle: ConfigInstitution = {};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATUTS: Statut[] = ['confirmé', 'à confirmer', 'écart signalé'];
const txt = (x: unknown, max = 20000) => (typeof x === 'string' && x.length <= max ? x : undefined);

/** Valeur d'origine d'un taux (telle que dans le code). */
export function tauxOrigine(id: string): ChampsTaux | undefined { return ORIG_TAUX.get(id); }
export function texteOrigine(id: string): Texte | undefined { return ORIG_TEXTES.get(id); }
export function baremeOrigine(): Tranche[] { return ORIG_BAREME.map((t) => ({ ...t })); }

/** Modification de l'administration sur un taux, un texte ou une pièce (undefined si aucune). */
export function modifTaux(id: string): ModifTaux | undefined { return actuelle.taux?.[id]; }
export function modifTexte(id: string): ModifTexte | undefined { return actuelle.textes?.[id]; }
export function baremeModifie(): boolean { return Array.isArray(actuelle.bareme) && actuelle.bareme.length > 0; }

/** Remet toutes les valeurs du code. */
export function reinitialiserConfig(): void {
  for (const t of TAUX) {
    const o = ORIG_TAUX.get(t.id);
    if (o) Object.assign(t, { ...o, sources: [...o.sources] });
    if (o && o.du === undefined) delete t.du;
    if (o && o.au === undefined) delete t.au;
    if (o && o.note === undefined) delete t.note;
  }
  BAREME_ANNUEL.splice(0, BAREME_ANNUEL.length, ...ORIG_BAREME.map((t) => ({ ...t })));
  TEXTES.splice(NB_TEXTES_ORIG);
  for (const t of TEXTES) { const o = ORIG_TEXTES.get(t.id); if (o) Object.assign(t, o); if (o && o.modifie === undefined) delete t.modifie; }
  reindexerTextes();
  actuelle = {};
}

function verifierBareme(b: unknown): Tranche[] | string {
  if (!Array.isArray(b) || b.length < 1) return 'barème vide';
  const r: Tranche[] = [];
  for (let i = 0; i < b.length; i++) {
    const t = b[i] as Tranche;
    if (!t || typeof t.de !== 'number' || !(t.a === null || typeof t.a === 'number') || typeof t.taux !== 'number') return `tranche ${i + 1} incomplète`;
    if (t.taux < 0 || t.taux > 1) return `tranche ${i + 1} : taux hors de 0 à 100 %`;
    if (i === 0 && t.de !== 0) return 'la 1re tranche doit commencer à 0';
    if (i > 0 && t.de !== r[i - 1].a) return `tranche ${i + 1} : ne suit pas la tranche précédente`;
    if (t.a !== null && t.a <= t.de) return `tranche ${i + 1} : borne supérieure invalide`;
    if (i < b.length - 1 && t.a === null) return `tranche ${i + 1} : seule la dernière tranche peut être illimitée`;
    r.push({ de: t.de, a: t.a, taux: t.taux });
  }
  if (r[r.length - 1].a !== null) return 'la dernière tranche doit être illimitée (« au-delà »)';
  return r;
}

/**
 * Applique une configuration (repart toujours des valeurs du code).
 * Les éléments invalides sont ignorés un par un ; la liste des erreurs est renvoyée.
 */
export function appliquerConfig(brut: unknown): string[] {
  reinitialiserConfig();
  const erreurs: string[] = [];
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return ['configuration illisible'];
  const cfg = brut as ConfigInstitution;
  const retenue: ConfigInstitution = { version: cfg.version, modifieLe: txt(cfg.modifieLe, 40), modifiePar: txt(cfg.modifiePar, 200), taux: {}, textes: {}, pieces: {} };

  for (const [id, m] of Object.entries(cfg.taux ?? {})) {
    const t = TAUX.find((x) => x.id === id);
    if (!t || !m || typeof m !== 'object') { erreurs.push(`taux inconnu : ${id}`); continue; }
    if (m.valeur !== undefined && (typeof m.valeur !== 'number' || !Number.isFinite(m.valeur) || m.valeur < 0 || (t.unite === '%' && m.valeur > 1))) { erreurs.push(`taux ${id} : valeur invalide`); continue; }
    if ((m.du && !DATE.test(m.du)) || (m.au && !DATE.test(m.au))) { erreurs.push(`taux ${id} : date invalide (AAAA-MM-JJ)`); continue; }
    if (m.statut && !STATUTS.includes(m.statut)) { erreurs.push(`taux ${id} : statut invalide`); continue; }
    if (m.valeur !== undefined) t.valeur = m.valeur;
    if (txt(m.libelle, 500)) t.libelle = m.libelle!;
    if (m.du !== undefined) { if (m.du) t.du = m.du; else delete t.du; }
    if (m.au !== undefined) { if (m.au) t.au = m.au; else delete t.au; }
    if (m.statut) t.statut = m.statut;
    if (m.note !== undefined && txt(m.note, 2000) !== undefined) t.note = m.note;
    const ref = txt(m.reference, 500);
    if (ref) t.sources = [{ doc: ref } as Source, ...t.sources];
    retenue.taux![id] = m;
  }

  if (cfg.bareme) {
    const b = verifierBareme(cfg.bareme);
    if (typeof b === 'string') erreurs.push('barème ignoré : ' + b);
    else { BAREME_ANNUEL.splice(0, BAREME_ANNUEL.length, ...b); retenue.bareme = b; }
  }

  for (const [id, m] of Object.entries(cfg.textes ?? {})) {
    if (!m || typeof m !== 'object' || !/^[\w.-]{1,40}$/.test(id)) { erreurs.push(`texte invalide : ${id}`); continue; }
    if (m.nature && m.nature !== 'extrait' && m.nature !== 'résumé') { erreurs.push(`texte ${id} : nature invalide`); continue; }
    if (m.page !== undefined && (typeof m.page !== 'number' || m.page < 0)) { erreurs.push(`texte ${id} : page invalide`); continue; }
    const champs = { loi: txt(m.loi, 200), art: txt(m.art, 60), theme: txt(m.theme, 300), doc: txt(m.doc, 300), texte: txt(m.texte), modifie: txt(m.modifie, 500) };
    const ex = TEXTES.find((x) => x.id === id);
    if (ex) {
      for (const [k, v] of Object.entries(champs)) if (v !== undefined) (ex as unknown as Record<string, unknown>)[k] = v;
      if (m.page !== undefined) ex.page = m.page;
      if (m.nature) ex.nature = m.nature;
    } else {
      if (!champs.loi || !champs.art || !champs.texte) { erreurs.push(`nouvel article ${id} : loi, article et texte obligatoires`); continue; }
      TEXTES.push({ id, loi: champs.loi, art: champs.art, theme: champs.theme ?? '', doc: champs.doc ?? champs.loi, page: m.page ?? 0, nature: m.nature ?? 'résumé', texte: champs.texte, ...(champs.modifie ? { modifie: champs.modifie } : {}) });
    }
    retenue.textes![id] = m;
  }
  reindexerTextes();

  for (const [id, m] of Object.entries(cfg.pieces ?? {})) {
    if (!m || typeof m !== 'object') { erreurs.push(`pièce invalide : ${id}`); continue; }
    if (m.textes !== undefined && (!Array.isArray(m.textes) || m.textes.some((x) => typeof x !== 'string'))) { erreurs.push(`pièce ${id} : articles invalides`); continue; }
    retenue.pieces![id] = { libelle: txt(m.libelle, 500), textes: m.textes, sanction: txt(m.sanction, 2000), desactivee: m.desactivee === true, le: txt(m.le, 40) };
  }

  actuelle = retenue;
  return erreurs;
}

/**
 * Pièces exigées après application de la configuration : libellé, articles et sanction modifiés,
 * pièces désactivées retirées. À utiliser partout où la liste des pièces est lue.
 */
export function piecesEffectives<P extends { id: string; libelle: string; textes: string[]; sanction?: string }>(pieces: P[]): P[] {
  const mods = actuelle.pieces ?? {};
  const r: P[] = [];
  for (const p of pieces) {
    const m = mods[p.id];
    if (!m) { r.push(p); continue; }
    if (m.desactivee) continue;
    r.push({ ...p, ...(m.libelle ? { libelle: m.libelle } : {}), ...(m.textes ? { textes: m.textes } : {}), ...(m.sanction !== undefined ? { sanction: m.sanction || undefined } : {}) });
  }
  return r;
}

const CLE_LOCALE = 'verif-fisc:config';

/**
 * Charge config/config.json (à côté de l'application). Hors ligne : dernière copie connue.
 * Sans fichier : valeurs du code. N'échoue jamais.
 */
export async function chargerConfig(url = './config/config.json'): Promise<void> {
  let brut: unknown = null;
  try {
    const r = await fetch(url, { cache: 'no-store' });
    if (r.ok) {
      const t = await r.text();
      brut = JSON.parse(t);
      try { localStorage.setItem(CLE_LOCALE, t); } catch { /* stockage indisponible */ }
      ETAT_CONFIG.source = 'serveur';
    } else if (r.status === 404) {
      try { localStorage.removeItem(CLE_LOCALE); } catch { /* */ }
    } else throw new Error('HTTP ' + r.status);
  } catch {
    try {
      const t = localStorage.getItem(CLE_LOCALE);
      if (t) { brut = JSON.parse(t); ETAT_CONFIG.source = 'copie locale'; }
    } catch { /* copie illisible */ }
  }
  if (!brut || (typeof brut === 'object' && !Object.keys(brut as object).length)) { ETAT_CONFIG.source = 'aucune'; return; }
  ETAT_CONFIG.erreurs = appliquerConfig(brut);
  ETAT_CONFIG.modifieLe = actuelle.modifieLe;
  ETAT_CONFIG.modifiePar = actuelle.modifiePar;
}
