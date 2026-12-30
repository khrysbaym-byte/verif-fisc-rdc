// Chiffrement local : AES-GCM 256 bits, clé dérivée du code d'accès par PBKDF2-SHA256.
// Aucune donnée ne quitte l'appareil.

/** Nouveaux codes d'accès, de secours et mots de passe de sauvegarde. Le nombre utilisé est enregistré à côté du sel : les anciens dossiers s'ouvrent avec le leur. */
export const PBKDF2_ITERATIONS = 600_000;
/** Valeur par défaut, à ne pas changer : les examens (codes de salle, coffre de l'examinateur) ne l'enregistrent pas et ne s'ouvriraient plus. */
const ITERATIONS_PAR_DEFAUT = 310_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

export function randomBytes(n: number): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(new ArrayBuffer(n));
  crypto.getRandomValues(b);
  return b;
}

export function b64(buf: ArrayBuffer | Uint8Array): string {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
}

export function unb64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const u = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

export async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations = ITERATIONS_PAR_DEFAUT): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Mêmes 256 bits que `deriveKey`, sous une forme qui peut être mise sous clé (code de secours). */
export async function deriveBrute(passphrase: string, salt: Uint8Array<ArrayBuffer>, iterations = ITERATIONS_PAR_DEFAUT): Promise<Uint8Array<ArrayBuffer>> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, 256));
}
export const cleBrute = (u: Uint8Array<ArrayBuffer>) => crypto.subtle.importKey('raw', u, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

// Code de secours : 20 signes tirés au hasard parmi 32 (100 bits), sans I, O, 0 ni 1.
const SIGNES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const nouveauSecours = () => Array.from(randomBytes(20), (x) => SIGNES[x & 31]).join('').match(/.{4}/g)!.join('-');
/** Code tel qu'il a été tapé → 20 signes, ou `null` s'il est incomplet. */
export function lireSecours(s: string): string | null { const t = s.toUpperCase().replace(/[^A-Z0-9]/g, ''); return t.length === 20 && [...t].every((x) => SIGNES.includes(x)) ? t : null; }

export interface Enveloppe { v: 1; iv: string; ct: string }

export async function chiffrer(key: CryptoKey, data: unknown): Promise<Enveloppe> {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(data)));
  return { v: 1, iv: b64(iv), ct: b64(ct) };
}

export async function dechiffrer<T = unknown>(key: CryptoKey, e: Enveloppe): Promise<T> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(e.iv) }, key, unb64(e.ct));
  return JSON.parse(dec.decode(pt)) as T;
}

/** Bloc de contrôle permettant de vérifier un code d'accès sans stocker le code. */
export const VERIFICATEUR = 'verif-fisc-rdc:ok';

/** Exigences minimales du code d'accès. */
export function evaluerCode(code: string): string | null {
  if (code.length < 8) return 'Le code doit comporter au moins 8 caractères.';
  if (!/[0-9]/.test(code) || !/[A-Za-zÀ-ÿ]/.test(code)) return 'Le code doit contenir des lettres et des chiffres.';
  return null;
}
