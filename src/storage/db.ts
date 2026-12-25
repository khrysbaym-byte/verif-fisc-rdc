import { chiffrer, dechiffrer, deriveKey, randomBytes, b64, unb64, VERIFICATEUR, PBKDF2_ITERATIONS, type Enveloppe } from './crypto';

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

interface Meta { salt: string; iterations: number; check: Enveloppe }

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
  const key = await deriveKey(code, salt);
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

/** Change le code d'accès : tout est re-chiffré en mémoire, puis écrit en une seule transaction (tout ou rien). */
export async function changerCode(ancien: string, nouveau: string): Promise<boolean> {
  if (!COFFRE) return false;
  const c = COFFRE;
  return enFile(async () => {
    const meta = await rawGet<Meta>(metaCle(c.profil));
    if (!meta) return false;
    const vieille = await deriveKey(ancien, unb64(meta.salt), meta.iterations);
    try { if ((await dechiffrer<string>(vieille, meta.check)) !== VERIFICATEUR) return false; } catch { return false; }
    const salt = randomBytes(16);
    const neuve = await deriveKey(nouveau, salt);
    const ecrits: [string, unknown][] = [[metaCle(c.profil), { salt: b64(salt), iterations: PBKDF2_ITERATIONS, check: await chiffrer(neuve, VERIFICATEUR) } satisfies Meta]];
    const p = prefixeDe(c.profil);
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
    c.key = neuve;
    return true;
  });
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
  const key = await deriveKey(motDePasse, salt);
  const data = await chiffrer(key, contenu);
  const fichier = { format: 'vfisc', version: 1, salt: b64(salt), iterations: PBKDF2_ITERATIONS, data };
  return new Blob([JSON.stringify(fichier)], { type: 'application/octet-stream' });
}

export async function importerSauvegarde(texte: string, motDePasse: string): Promise<number> {
  const f = JSON.parse(texte);
  if (f.format !== 'vfisc') throw new Error('Fichier non reconnu.');
  const key = await deriveKey(motDePasse, unb64(f.salt), f.iterations);
  let contenu: Record<string, unknown>;
  try {
    contenu = await dechiffrer(key, f.data);
  } catch {
    throw new Error('Mot de passe de sauvegarde incorrect ou fichier altéré.');
  }
  let n = 0;
  for (const [k, v] of Object.entries(contenu)) {
    await ecrire(k, v);
    n++;
  }
  return n;
}
