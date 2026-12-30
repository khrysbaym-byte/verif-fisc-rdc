import { chiffrer, cleBrute, dechiffrer, deriveBrute, deriveKey, lireSecours, randomBytes, b64, unb64, VERIFICATEUR, PBKDF2_ITERATIONS, type Enveloppe } from './crypto';

// Petit magasin clé/valeur sur IndexedDB. Toutes les valeurs sont chiffrées, sauf l'en-tête « meta »
// (sel, nombre d'itérations, bloc de vérification chiffré).

const DB_NAME = 'verif-fisc-rdc';
const STORE = 'kv';

// Une seule connexion, réutilisée (et fermée avant l'effacement de la base).
let CONN: Promise<IDBDatabase> | null = null;
function openDB(): Promise<IDBDatabase> {
  if (CONN) return CONN;
  CONN = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => {
      const db = r.result;
      db.onversionchange = () => { db.close(); CONN = null; };
      db.onclose = () => { CONN = null; };
      res(db);
    };
    r.onerror = () => { CONN = null; rej(r.error); };
  });
  return CONN;
}
async function fermerDB() {
  if (!CONN) return;
  try { (await CONN).close(); } catch { /* déjà fermée */ }
  CONN = null;
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDB();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

const rawGet = <T>(k: string) => tx<T | undefined>('readonly', (s) => s.get(k) as IDBRequest<T | undefined>);
const rawPut = (k: string, v: unknown) => tx('readwrite', (s) => s.put(v, k));
const rawDel = (k: string) => tx('readwrite', (s) => s.delete(k));
const rawKeys = () => tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys());

interface Meta { salt: string; iterations: number; check: Enveloppe; secours?: Secours }
/** Code de secours : `cle` = clé du coffre, chiffrée par le code de secours ; `kek` = clé tirée du code de secours, chiffrée par
 *  le coffre (pour que le même code de secours reste valable quand le code d'accès change). Le code lui-même n'est jamais gardé. */
interface Secours { salt: string; iterations: number; cle: Enveloppe; kek: Enveloppe; creeLe: string }

// ---------- Profils d'agents ----------
// Chaque agent a son propre coffre : sel, clé et espace de noms séparés. L'index « profils » (non chiffré)
// ne contient que l'identifiant et le nom affiché choisi par l'agent ; tout le reste est chiffré.
// Le coffre v1 (clés « meta » et « d:… ») devient le profil « v1 », sans déplacement de données.
export interface ProfilIndex { id: string; nom: string; creeLe: string }

// Coffre ouvert. Les écritures en file gardent ce même objet : elles aboutissent même si l'agent se déconnecte
// aussitôt, et suivent la nouvelle clé si le code change entre-temps.
interface Coffre { key: CryptoKey; profil: string }
let COFFRE: Coffre | null = null;

// Lectures et écritures l'une après l'autre : une écriture ancienne ne passe jamais après une plus récente.
let file: Promise<unknown> = Promise.resolve();
/** Attend la fin des écritures déjà demandées (avant un rechargement de la page). */
export const ecrituresFinies = (): Promise<unknown> => file;
function enFile<T>(f: () => Promise<T>): Promise<T> {
  const r = file.then(f, f);
  file = r.catch(() => undefined);
  return r;
}

const metaCle = (id: string) => (id === 'v1' ? 'meta' : 'meta:' + id);
const prefixeDe = (id: string) => (id === 'v1' ? 'd:' : 'p:' + id + ':');
function prefixe(): string {
  return prefixeDe(coffre().profil);
}

export async function listerProfils(): Promise<ProfilIndex[]> {
  const idx = (await rawGet<ProfilIndex[]>('profils')) ?? [];
  if (!idx.some((p) => p.id === 'v1') && (await rawGet<Meta>('meta'))) {
    idx.unshift({ id: 'v1', nom: 'Profil existant (version 1)', creeLe: '' });
  }
  return idx;
}

async function sauverIndex(idx: ProfilIndex[]) {
  await rawPut('profils', idx);
}

export async function coffreExiste(): Promise<boolean> {
  return (await listerProfils()).length > 0;
}

async function creerMeta(id: string, code: string): Promise<CryptoKey> {
  const salt = randomBytes(16);
  const key = await deriveKey(code, salt, PBKDF2_ITERATIONS);
  const check = await chiffrer(key, VERIFICATEUR);
  await rawPut(metaCle(id), { salt: b64(salt), iterations: PBKDF2_ITERATIONS, check } satisfies Meta);
  return key;
}

/** Crée un profil d'agent et l'ouvre. */
export async function creerProfil(nom: string, code: string): Promise<string> {
  const id = crypto.randomUUID();
  COFFRE = { key: await creerMeta(id, code), profil: id };
  const idx = await listerProfils();
  idx.push({ id, nom: nom.trim() || 'Agent', creeLe: new Date().toISOString() });
  await sauverIndex(idx);
  return id;
}

export async function ouvrirProfil(id: string, code: string): Promise<boolean> {
  const meta = await rawGet<Meta>(metaCle(id));
  if (!meta) return false;
  const key = await deriveKey(code, unb64(meta.salt), meta.iterations);
  try {
    const v = await dechiffrer<string>(key, meta.check);
    if (v !== VERIFICATEUR) return false;
  } catch {
    return false;
  }
  COFFRE = { key, profil: id };
  // Inscrit le profil v1 dans l'index lors de sa première ouverture.
  const idx = (await rawGet<ProfilIndex[]>('profils')) ?? [];
  if (id === 'v1' && !idx.some((p) => p.id === 'v1')) await sauverIndex([{ id: 'v1', nom: 'Profil existant (version 1)', creeLe: '' }, ...idx]);
  return true;
}

// ---------- Code de secours (code d'accès oublié) ----------
const metaDe = async (id: string | undefined) => (id ? rawGet<Meta>(metaCle(id)) : undefined);
export const aSecours = async (id = COFFRE?.profil): Promise<boolean> => !!(await metaDe(id))?.secours;

async function cleSiJuste(meta: Meta, brute: Uint8Array<ArrayBuffer>): Promise<CryptoKey | null> {
  const k = await cleBrute(brute);
  try { return (await dechiffrer<string>(k, meta.check)) === VERIFICATEUR ? k : null; } catch { return null; }
}
/** Active (ou remplace) le code de secours du profil ouvert. Faux si le code d'accès est incorrect. */
export async function activerSecours(codeAcces: string, codeSecours: string): Promise<boolean> {
  const c = coffre(), s = lireSecours(codeSecours);
  if (!s) return false;
  return enFile(async () => {
    const meta = await metaDe(c.profil);
    if (!meta) return false;
    const brute = await deriveBrute(codeAcces, unb64(meta.salt), meta.iterations), k = await cleSiJuste(meta, brute);
    if (!k) return false;
    const salt = randomBytes(16), kek = await deriveBrute(s, salt, PBKDF2_ITERATIONS);
    await rawPut(metaCle(c.profil), { ...meta, secours: { salt: b64(salt), iterations: PBKDF2_ITERATIONS, cle: await chiffrer(await cleBrute(kek), b64(brute)), kek: await chiffrer(k, b64(kek)), creeLe: new Date().toISOString() } } satisfies Meta);
    return true;
  });
}
/** Clé du coffre retrouvée par le code de secours. */
async function parSecours(meta: Meta, codeSecours: string): Promise<CryptoKey | null> {
  const s = lireSecours(codeSecours), x = meta.secours;
  if (!s || !x) return null;
  try { return await cleSiJuste(meta, unb64(await dechiffrer<string>(await cleBrute(await deriveBrute(s, unb64(x.salt), x.iterations)), x.cle))); } catch { return null; }
}
/** Code d'accès oublié : nouveau code, dossiers conservés, profil ouvert. Faux si le code de secours est incorrect. */
export async function reinitialiserCode(id: string, codeSecours: string, nouveau: string): Promise<boolean> {
  return enFile(async () => {
    const meta = await metaDe(id), vieille = meta && (await parSecours(meta, codeSecours));
    if (!meta || !vieille) return false;
    COFFRE = { profil: id, key: await rechiffrer(id, meta, vieille, nouveau) };
    return true;
  });
}
/** L'agent du profil ouvert est bien là : son code d'accès, ou (sauf `accesSeul`) son code de secours. */
export async function verifierAgent(code: string, accesSeul = false): Promise<boolean> {
  const meta = await metaDe(COFFRE?.profil);
  if (!meta) return false;
  return !!(await cleSiJuste(meta, await deriveBrute(code, unb64(meta.salt), meta.iterations))) || (!accesSeul && !!(await parSecours(meta, code)));
}
/** Supprime un profil sans l'ouvrir (code et code de secours perdus). Irréversible. */
export async function supprimerProfil(id: string): Promise<void> {
  await enFile(async () => {
    const p = prefixeDe(id);
    for (const k of (await rawKeys()).map(String).filter((x) => x.startsWith(p) || x.startsWith(`f:${id}:`))) await rawDel(k);
    await rawDel(metaCle(id));
    await sauverIndex((await listerProfils()).filter((x) => x.id !== id));
  });
}

export async function renommerProfil(nom: string): Promise<void> {
  const idx = await listerProfils();
  const p = idx.find((x) => x.id === COFFRE?.profil);
  if (p) { p.nom = nom.trim() || p.nom; await sauverIndex(idx); }
}

export function profilCourant(): string | null {
  return COFFRE?.profil ?? null;
}

/** Supprime le profil ouvert et toutes ses données (irréversible). */
export async function supprimerProfilCourant(): Promise<void> {
  const id = COFFRE?.profil;
  if (!id) return;
  for (const k of await cles()) await supprimer(k);
  for (const k of (await rawKeys()).map(String).filter((x) => x.startsWith(`f:${id}:`))) await rawDel(k);
  await rawDel(metaCle(id));
  await sauverIndex((await listerProfils()).filter((p) => p.id !== id));
  verrouiller();
}

// Compatibilité (tests v1) : coffre unique = profil v1.
export async function creerCoffre(code: string): Promise<void> {
  const id = COFFRE?.profil ?? 'v1';
  COFFRE = { key: await creerMeta(id, code), profil: id };
}
export async function ouvrirCoffre(code: string): Promise<boolean> {
  return ouvrirProfil('v1', code);
}

export function verrouiller() {
  COFFRE = null;
}

export function estOuvert() {
  return COFFRE !== null;
}

function coffre(): Coffre {
  if (!COFFRE) throw new Error('Coffre verrouillé');
  return COFFRE;
}

export async function lire<T>(k: string): Promise<T | undefined> {
  const c = coffre(), nom = prefixe() + k;
  return enFile(async () => {
    const e = await rawGet<Enveloppe>(nom);
    return e ? dechiffrer<T>(c.key, e) : undefined;
  });
}

export async function ecrire(k: string, v: unknown): Promise<void> {
  const c = coffre(), nom = prefixe() + k;
  await enFile(async () => rawPut(nom, await chiffrer(c.key, v)));
}

export async function supprimer(k: string): Promise<void> {
  const nom = prefixe() + k;
  await enFile(() => rawDel(nom));
}

export async function cles(prefixeCle = ''): Promise<string[]> {
  const p = prefixe();
  return (await rawKeys()).map(String).filter((k) => k.startsWith(p + prefixeCle)).map((k) => k.slice(p.length));
}

// ---------- Gros fichiers de la bibliothèque ----------
// Chaque fichier a sa propre clé, tirée au hasard et gardée dans le coffre avec sa fiche : changer le code d'accès ne
// demande pas de rechiffrer les fichiers. Ils ne font pas partie des sauvegardes .vfisc, trop lourdes pour un téléphone.
const MORCEAU = 4 * 1024 * 1024;
const cleFichier = (id: string, n: number | string) => `f:${coffre().profil}:${id}:${n}`;
const marque = (id: string, n: number) => new TextEncoder().encode(`${id}:${n}`);
/** Chiffre et range un fichier par morceaux. Rend sa clé et son nombre de morceaux, à garder dans le coffre. */
export async function ecrireFichier(id: string, u: Uint8Array<ArrayBuffer>): Promise<{ cle: string; n: number }> {
  await supprimerFichier(id);
  const brute = randomBytes(32), k = await cleBrute(brute), n = Math.max(1, Math.ceil(u.length / MORCEAU));
  try {
    for (let i = 0; i < n; i++) {
      const iv = randomBytes(12), nom = cleFichier(id, i);
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: marque(id, i) }, k, u.subarray(i * MORCEAU, (i + 1) * MORCEAU));
      await rawPut(nom, { iv, ct });
    }
  } catch (e) { await supprimerFichier(id).catch(() => undefined); throw e; }
  return { cle: b64(brute), n };
}
/** Fichier déchiffré, ou `null` s'il n'est pas (ou plus) sur cet appareil. */
export async function lireFichier(id: string, cle: string, n: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const k = await cleBrute(unb64(cle)), ms: Uint8Array[] = [];
  for (let i = 0; i < n; i++) {
    const m = await rawGet<{ iv: Uint8Array<ArrayBuffer>; ct: ArrayBuffer }>(cleFichier(id, i));
    if (!m) return null;
    try { ms.push(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: m.iv, additionalData: marque(id, i) }, k, m.ct))); } catch { return null; }
  }
  const u = new Uint8Array(new ArrayBuffer(ms.reduce((s, m) => s + m.length, 0)));
  let o = 0;
  for (const m of ms) { u.set(m, o); o += m.length; }
  return u;
}
export async function supprimerFichier(id: string): Promise<void> {
  const p = cleFichier(id, '');
  for (const k of (await rawKeys()).map(String).filter((x) => x.startsWith(p))) await rawDel(k);
}
/** Identifiants des fichiers réellement présents sur l'appareil pour ce profil. */
export async function fichiersPresents(): Promise<Set<string>> {
  const p = `f:${coffre().profil}:`;
  return new Set((await rawKeys()).map(String).filter((x) => x.startsWith(p)).map((x) => x.slice(p.length, x.lastIndexOf(':'))));
}

/** Change le code d'accès : tout est re-chiffré en mémoire, puis écrit en une seule transaction (tout ou rien). */
export async function changerCode(ancien: string, nouveau: string): Promise<boolean> {
  if (!COFFRE) return false;
  const c = COFFRE;
  return enFile(async () => {
    const meta = await rawGet<Meta>(metaCle(c.profil));
    if (!meta) return false;
    const vieille = await deriveKey(ancien, unb64(meta.salt), meta.iterations);
    try { if ((await dechiffrer<string>(vieille, meta.check)) !== VERIFICATEUR) return false; } catch { return false; }
    c.key = await rechiffrer(c.profil, meta, vieille, nouveau);
    return true;
  });
}
/** Tout un profil passe de sa clé actuelle à celle d'un nouveau code, en une seule transaction. Rend la nouvelle clé. */
async function rechiffrer(id: string, meta: Meta, vieille: CryptoKey, nouveau: string): Promise<CryptoKey> {
    const salt = randomBytes(16);
    const brute = await deriveBrute(nouveau, salt, PBKDF2_ITERATIONS), neuve = await cleBrute(brute);
    let secours = meta.secours;
    if (secours) { const kek = await dechiffrer<string>(vieille, secours.kek); secours = { ...secours, cle: await chiffrer(await cleBrute(unb64(kek)), b64(brute)), kek: await chiffrer(neuve, kek) }; }
    const ecrits: [string, unknown][] = [[metaCle(id), { salt: b64(salt), iterations: PBKDF2_ITERATIONS, check: await chiffrer(neuve, VERIFICATEUR), ...(secours ? { secours } : {}) } satisfies Meta]];
    const p = prefixeDe(id);
    for (const k of (await rawKeys()).map(String).filter((x) => x.startsWith(p))) {
      const e = await rawGet<Enveloppe>(k);
      if (e) ecrits.push([k, await chiffrer(neuve, await dechiffrer(vieille, e))]);
    }
    const db = await openDB();
    await new Promise<void>((res, rej) => {
      const t = db.transaction(STORE, 'readwrite');
      t.oncomplete = () => res();
      t.onerror = t.onabort = () => rej(t.error ?? new Error('Écriture interrompue : l’ancien code reste valable.'));
      try { for (const [k, v] of ecrits) t.objectStore(STORE).put(v, k); } catch (e) { t.abort(); rej(e); }
    });
    return neuve;
}

/** Efface toutes les données locales (irréversible). */
export async function toutEffacer(): Promise<void> {
  COFFRE = null;
  await file;
  await fermerDB();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
    r.onblocked = () => res();
  });
}

// ---------- Sauvegarde chiffrée (.vfisc) ----------
// Format : JSON { format, version, salt, iterations, data: Enveloppe } — chiffré avec un mot de passe propre à la sauvegarde.

export async function exporterSauvegarde(motDePasse: string): Promise<Blob> {
  const contenu: Record<string, unknown> = {};
  for (const k of await cles()) contenu[k] = await lire(k);
  const salt = randomBytes(16);
  const brute = await deriveBrute(motDePasse, salt, PBKDF2_ITERATIONS);
  const data = await chiffrer(await cleBrute(brute), contenu);
  // Le code de secours du profil ouvre aussi la sauvegarde, si son mot de passe est oublié.
  const c = coffre(), s = (await metaDe(c.profil))?.secours;
  const secours = s && { salt: s.salt, iterations: s.iterations, cle: await chiffrer(await cleBrute(unb64(await dechiffrer<string>(c.key, s.kek))), b64(brute)) };
  const fichier = { format: 'vfisc', version: 1, salt: b64(salt), iterations: PBKDF2_ITERATIONS, data, ...(secours ? { secours } : {}) };
  return new Blob([JSON.stringify(fichier)], { type: 'application/octet-stream' });
}

export async function importerSauvegarde(texte: string, motDePasse: string): Promise<number> {
  // Fichier coupé pendant un envoi, ou modifié : même message partout, en français.
  const abime = () => new Error('Ce fichier est abîmé ou incomplet. Rien n’a été modifié sur cet appareil. Reprenez la sauvegarde d’origine.');
  let f;
  try { f = JSON.parse(texte); } catch { throw abime(); }
  if (f?.format !== 'vfisc') throw new Error('Fichier non reconnu.');
  if (typeof f.salt !== 'string' || !Number.isInteger(f.iterations) || f.iterations < 1 || f.iterations > 10_000_000 || typeof f.data?.iv !== 'string' || typeof f.data?.ct !== 'string') throw abime();
  let sel;
  try { sel = unb64(f.salt); } catch { throw abime(); }
  const key = await deriveKey(motDePasse, sel, f.iterations);
  let contenu: Record<string, unknown>;
  try {
    contenu = await dechiffrer(key, f.data);
  } catch {
    const s = lireSecours(motDePasse);
    if (s && !f.secours) throw new Error('Cette sauvegarde a été faite sans code de secours : seul son mot de passe peut l’ouvrir.');
    try {
      if (!s) throw 0;
      const brute = await dechiffrer<string>(await cleBrute(await deriveBrute(s, unb64(f.secours.salt), f.secours.iterations)), f.secours.cle);
      contenu = await dechiffrer(await cleBrute(unb64(brute)), f.data);
    } catch { throw new Error('Mot de passe de sauvegarde incorrect ou fichier altéré.'); }
  }
  let n = 0;
  for (const [k, v] of Object.entries(contenu)) {
    await ecrire(k, v);
    n++;
  }
  return n;
}
