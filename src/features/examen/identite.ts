// Identités des examens : examinateur (signature), administrateur (accord), code de salle.
import { b64, unb64, chiffrer, deriveKey, dechiffrer, randomBytes, type Enveloppe } from '../../storage/crypto';

/** Clés publiques des administrateurs autorisés à accepter les examinateurs. Vide = version d'essai : examens signalés « non vérifiés ». */
export const ADMINS_EXAMENS: string[] = [];

const enc = new TextEncoder();
const EC = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
export const url = (u: Uint8Array | ArrayBuffer) => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deurl = (s: string) => unb64(s.replace(/-/g, '+').replace(/_/g, '/'));
const ecrireJ = (o: unknown) => url(enc.encode(JSON.stringify(o)));
const lireJ = <T,>(s: string): T => JSON.parse(new TextDecoder().decode(deurl(s))) as T;

export interface Paire { pub: string; prive: JsonWebKey }
export async function nouvellePaire(type: 'ECDSA' | 'ECDH' = 'ECDSA'): Promise<Paire> {
  const k = (await crypto.subtle.generateKey({ name: type, namedCurve: 'P-256' }, true, type === 'ECDSA' ? ['sign', 'verify'] : ['deriveKey'])) as CryptoKeyPair;
  return { pub: url(await crypto.subtle.exportKey('raw', k.publicKey)), prive: await crypto.subtle.exportKey('jwk', k.privateKey) };
}
export async function signer(prive: JsonWebKey, texte: string): Promise<string> {
  const k = await crypto.subtle.importKey('jwk', prive, EC, false, ['sign']);
  return url(await crypto.subtle.sign(SIG, k, enc.encode(texte)));
}
export async function verifier(pub: string, texte: string, sig: string): Promise<boolean> {
  try {
    const k = await crypto.subtle.importKey('raw', deurl(pub), EC, false, ['verify']);
    return await crypto.subtle.verify(SIG, k, deurl(sig), enc.encode(texte));
  } catch { return false; }
}
/** Clé commune à deux appareils (examinateur et un participant) : les autres participants ne peuvent pas lire. */
export async function cleCommune(prive: JsonWebKey, pub: string): Promise<CryptoKey> {
  const a = await crypto.subtle.importKey('jwk', prive, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
  const b = await crypto.subtle.importKey('raw', deurl(pub), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  return crypto.subtle.deriveKey({ name: 'ECDH', public: b }, a, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans I, O, 0, 1
const enLettres = (u: Uint8Array, n: number) => Array.from(u.slice(0, n), (x) => ALPHA[x & 31]).join('');
export async function empreinte(pub: string, n = 4): Promise<string> {
  return enLettres(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(pub))), n);
}
export const pidDe = async (pub: string) => (await empreinte('participant:' + pub, 16));

/** Code de salle : 12 lettres secrètes + 4 lettres d'empreinte de l'examinateur. Il donne la salle et la clé ; il n'est jamais envoyé au relais. */
export async function nouveauCode(pub: string): Promise<string> { return grouper(enLettres(randomBytes(12), 12) + (await empreinte(pub))); }
export const grouper = (c: string) => (c.match(/.{1,4}/g) ?? []).join('-');
export const nettoyer = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
export function codeValide(c: string): boolean { const n = nettoyer(c); return n.length === 16 && [...n].every((x) => ALPHA.includes(x)); }
export async function ouvrirCode(code: string): Promise<{ salle: string; cle: CryptoKey; empreinte: string }> {
  const n = nettoyer(code);
  if (!codeValide(n)) throw new Error('Code incomplet : il compte 16 lettres ou chiffres.');
  const s = n.slice(0, 12), sel = new Uint8Array(enc.encode('verif-fisc:examen:v1'));
  const cle = await deriveKey('cle:' + s, sel);
  const base = await crypto.subtle.importKey('raw', enc.encode('salle:' + s), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: 310_000 }, base, 128);
  return { salle: url(bits), cle, empreinte: n.slice(12) };
}
export const SITE = 'https://khrysbaym-byte.github.io/verif-fisc-rdc/';
export const lienExamen = (code: string) => (__CIBLE__ === 'web' ? location.origin + location.pathname : SITE) + '#examen/' + nettoyer(code);

// ---------------------------------------------------------------- examinateur et accord de l'administrateur
export interface Personne { nom: string; fonction: string; mail: string }
export interface Demande extends Personne { pub: string }
export interface Autorisation { corps: string; sig: string; admin: string }
interface CorpsAccord extends Demande { du: string; au: string }
export interface Examinateur extends Personne { pub: string; sel: string; coffre: Enveloppe; autorisation?: Autorisation; creeLe: string }

export async function inscrire(p: Personne, motDePasse: string, paire?: Paire): Promise<Examinateur> {
  const k = paire ?? (await nouvellePaire()), sel = randomBytes(16);
  return { ...p, pub: k.pub, sel: b64(sel), coffre: await chiffrer(await deriveKey(motDePasse, sel), k.prive), creeLe: new Date().toISOString() };
}
export async function deverrouiller(e: Examinateur, motDePasse: string): Promise<JsonWebKey | null> {
  try { return await dechiffrer<JsonWebKey>(await deriveKey(motDePasse, unb64(e.sel)), e.coffre); } catch { return null; }
}
export const codeDemande = (e: Examinateur) => 'VFD.' + ecrireJ({ nom: e.nom, fonction: e.fonction, mail: e.mail, pub: e.pub } satisfies Demande);
export function lireDemande(code: string): Demande | null {
  try { const d = lireJ<Demande>(code.trim().replace(/\s/g, '').replace(/^VFD\./, '')); return d.nom && d.pub ? d : null; } catch { return null; }
}
export async function accorder(d: Demande, admin: Paire, jours = 365, maintenant = Date.now()): Promise<string> {
  const corps = JSON.stringify({ nom: d.nom, fonction: d.fonction, mail: d.mail, pub: d.pub, du: new Date(maintenant).toISOString(), au: new Date(maintenant + jours * 864e5).toISOString() } satisfies CorpsAccord);
  return 'VFA.' + ecrireJ({ corps, sig: await signer(admin.prive, 'accord:' + corps), admin: admin.pub } satisfies Autorisation);
}
export function lireAccord(code: string): Autorisation | null {
  try { const a = lireJ<Autorisation>(code.trim().replace(/\s/g, '').replace(/^VFA\./, '')); return a.corps && a.sig ? a : null; } catch { return null; }
}
export type Verdict = { ok: true; nom: string; fonction: string; au: string } | { ok: false; motif: string };
export async function verifierAccord(a: Autorisation | undefined, pub: string, admins = ADMINS_EXAMENS, t = Date.now()): Promise<Verdict> {
  if (!a) return { ok: false, motif: 'Cet examinateur n’a pas l’accord de l’administrateur.' };
  if (!admins.includes(a.admin) || !(await verifier(a.admin, 'accord:' + a.corps, a.sig))) return { ok: false, motif: 'L’accord de cet examinateur n’est pas authentique.' };
  const c = JSON.parse(a.corps) as CorpsAccord;
  if (c.pub !== pub) return { ok: false, motif: 'Cet accord appartient à un autre examinateur.' };
  if (t > new Date(c.au).getTime()) return { ok: false, motif: `L’accord de cet examinateur a expiré le ${new Date(c.au).toLocaleDateString('fr-FR')}.` };
  return { ok: true, nom: c.nom, fonction: c.fonction, au: c.au };
}
