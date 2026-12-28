import type { EtatEcarts } from '../engine/ecarts';
import { lire, ecrire, supprimer, cles } from '../storage/db';
import { TAUX } from '../knowledge/rates';
import type { Chef, ParamGroupe, TauxAvis } from '../engine/avis';
import type { CompteBalance } from '../engine/balance';
import type { Valeurs } from '../engine/controle';

/** Pièce chargée (métadonnées ; le contenu est chiffré sous la clé « piece:<id> »). */
export interface PieceMeta { id: string; nom: string; mime: string; taille: number; exigence: string; impot: string; periode: string; note: string; ajouteLe: string }
export interface ControleSauve { module: string; periode: string; valeurs: Valeurs; maj: string }
export interface Contribuable {
  typePersonne: 'morale' | 'physique'; rccm: string; idNat: string; telephone: string; email: string;
  centre: string; taille: '' | 'GE' | 'ME' | 'PE' | 'micro'; dateDebutActivite: string; representant: string;
}
export const CONTRIBUABLE_VIDE: Contribuable = { typePersonne: 'morale', rccm: '', idNat: '', telephone: '', email: '', centre: '', taille: '', dateDebutActivite: '', representant: '' };

export type EtatObjectif = 'conforme' | 'anomalie' | 'na' | '';

export interface Dossier {
  id: string;
  // Identification (annexe 1, champs 1 à 4)
  nom: string; sigle?: string; numeroImpot: string; adresse: string; ville: string;
  formeJuridique: string; regime: 'OL69' | 'L23053';
  activite?: string;
  // Mission (champs 5 à 24)
  typeControle: 'csp' | 'general' | 'ponctuel' | 'inopine' | 'contre';
  impotsControles: string[];
  periodeDebut: string; periodeFin: string;
  ordreRef: string; ordreDate: string; ordreAutorite: string;
  avisRef: string; avisDate: string; avisRecu: string;
  debutVerif: string; finVerif: string; premiereIntervention: string;
  responsable: string; responsableQualite: string; conseil: string; conseilQualite: string;
  syntheseDate: string; synthesePresents: string;
  dejaVerifieGeneral: boolean; motifArt45: string;
  // Travaux
  checklist: Record<string, { etat: EtatObjectif; note: string }>;
  chefs: Chef[];
  paramsGroupes: Record<string, ParamGroupe>;
  notification: string; // date de l'avis
  avisNumero: string;
  reponseContribuable: { ref: string; date: string };
  rectificatifDate: string;
  comptesPaiement: { tresor: string; primeCDF: string; primeUSD: string; service: string; banque: string };
  verificateur: string; grade: string;
  balance?: { nom: string; comptes: CompteBalance[]; importeLe: string; exercice?: string };
  /** Suivi des écarts : notes, redressements créés, ventes exonérées par exercice. */ ecarts?: EtatEcarts;
  /** Message de l'agent dans le bilan du dossier. */ messageChef?: string;
  cspSaisies: Record<string, Record<string, number>>;
  notes: string;
  contribuable: Contribuable;
  pieces: PieceMeta[];
  piecesPresentees: Record<string, boolean>; // pièces exigées présentées sur papier (contrôle sur place)
  controles: Record<string, ControleSauve>; // clé : module|période
  creeLe: string; modifieLe: string;
}

export function nouveauDossier(): Dossier {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(), nom: '', numeroImpot: '', adresse: '', ville: '', formeJuridique: '', regime: 'OL69',
    typeControle: 'general', impotsControles: ['IBP', 'IPR', 'IM', 'TVA'], periodeDebut: '', periodeFin: '',
    ordreRef: '', ordreDate: '', ordreAutorite: '', avisRef: '', avisDate: '', avisRecu: '',
    debutVerif: '', finVerif: '', premiereIntervention: '', responsable: '', responsableQualite: '', conseil: '', conseilQualite: '',
    syntheseDate: '', synthesePresents: '', dejaVerifieGeneral: false, motifArt45: '',
    checklist: {}, chefs: [], paramsGroupes: {}, notification: '', avisNumero: '', reponseContribuable: { ref: '', date: '' }, rectificatifDate: '',
    comptesPaiement: { tresor: '', primeCDF: '', primeUSD: '', service: '', banque: '' }, verificateur: nomAgent(), grade: AGENT.grade,
    cspSaisies: {}, notes: '', contribuable: { ...CONTRIBUABLE_VIDE }, pieces: [], piecesPresentees: {}, controles: {}, creeLe: now, modifieLe: now,
  };
}

export async function listerDossiers(): Promise<Dossier[]> {
  const ks = await cles('dossier:');
  const ds: Dossier[] = [];
  for (const k of ks) {
    const d = await lire<Dossier>(k);
    if (d) ds.push(normaliser(d));
  }
  return ds.sort((a, b) => b.modifieLe.localeCompare(a.modifieLe));
}

/** Complète un dossier d'une version antérieure avec les champs ajoutés depuis. */
export function normaliser(d: Partial<Dossier>): Dossier {
  const n = nouveauDossier();
  return { ...n, ...d, contribuable: { ...CONTRIBUABLE_VIDE, ...(d.contribuable ?? {}) } } as Dossier;
}

export async function sauverDossier(d: Dossier): Promise<void> {
  await ecrire('dossier:' + d.id, { ...d, modifieLe: new Date().toISOString() });
}

export async function supprimerDossier(id: string): Promise<void> {
  const d = await lire<Dossier>('dossier:' + id);
  for (const p of d?.pieces ?? []) await supprimer('piece:' + p.id);
  await supprimer('dossier:' + id);
}

// ---------------- Pièces (contenu chiffré dans le coffre de l'agent) ----------------
export const TAILLE_MAX_PIECE = 15 * 1024 * 1024;
function versB64(buf: ArrayBuffer): string {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}
export async function sauverPiece(f: File, meta: Omit<PieceMeta, 'id' | 'nom' | 'mime' | 'taille' | 'ajouteLe'>): Promise<PieceMeta> {
  if (f.size > TAILLE_MAX_PIECE) throw new Error(`${f.name} : fichier trop volumineux (maximum 15 Mo).`);
  const id = crypto.randomUUID();
  await ecrire('piece:' + id, { b64: versB64(await f.arrayBuffer()) });
  return { id, nom: f.name, mime: f.type || 'application/octet-stream', taille: f.size, ajouteLe: new Date().toISOString(), ...meta };
}
export async function lirePiece(p: PieceMeta): Promise<Blob | null> {
  const c = await lire<{ b64: string }>('piece:' + p.id);
  if (!c) return null;
  const bin = atob(c.b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: p.mime });
}
export async function supprimerPiece(id: string): Promise<void> {
  await supprimer('piece:' + id);
}

// ---------------- Paramètres ----------------
export interface Parametres {
  overrides: Record<string, number>;
  verrouillageMinutes: number;
  dateLoi23053: string; // 2026-01-01 : art. 6 Loi 23/052 et art. 153 Loi 23/053
  seuilVariation: number;
}

export const PARAM_DEFAUT: Parametres = { overrides: {}, verrouillageMinutes: 5, dateLoi23053: '2026-01-01', seuilVariation: 0.2 };

export async function lireParametres(): Promise<Parametres> {
  const p = { ...PARAM_DEFAUT, ...((await lire<Parametres>('parametres')) ?? {}) };
  if (!p.dateLoi23053) p.dateLoi23053 = PARAM_DEFAUT.dateLoi23053;
  return p;
}

export async function sauverParametres(p: Parametres): Promise<void> {
  await ecrire('parametres', p);
}

export function taux(p: Parametres, id: string): number {
  if (id in p.overrides) return p.overrides[id];
  const t = TAUX.find((x) => x.id === id);
  if (!t) throw new Error('Taux inconnu ' + id);
  return t.valeur;
}

export function tauxAvis(p: Parametres): TauxAvis {
  return {
    ibp: taux(p, 'ibp.taux'), is: taux(p, 'is.taux'), minimum: taux(p, 'ibp.minimum'), im: taux(p, 'im.taux'), ibppe: taux(p, 'ibppe.taux'),
    tva: taux(p, 'tva.taux'), iere: taux(p, 'iere.taux'), pnr: taux(p, 'pnr.taux'), expat: taux(p, 'expat.taux'), rcmnr: taux(p, 'rcmnr.taux'),
    pen: { c: taux(p, 'pen.contradictoire'), cr: taux(p, 'pen.contradictoire.recidive'), o: taux(p, 'pen.office'), or: taux(p, 'pen.office.recidive') },
    interet: taux(p, 'int.retard'), plafondInteret: taux(p, 'int.retard.plafond'), partTresor: taux(p, 'pen.part.tresor'),
  };
}

// ---------------- Agent DGI (profil, chiffré dans son coffre) ----------------
// Identification LOCALE uniquement : aucune authentification auprès des systèmes de la DGI n'est possible
// (la DGI ne publie pas d'interface pour ses agents ; ses portails i-impots et e-NIF visent les contribuables).
export interface Agent {
  nom: string; postnom: string; prenom: string; matricule: string; grade: string; fonction: string;
  service: string; // DGE, DPI, CDI…
  brigade: string; chefBrigade: string;
}
export const AGENT_VIDE: Agent = { nom: '', postnom: '', prenom: '', matricule: '', grade: '', fonction: '', service: '', brigade: '', chefBrigade: '' };

let AGENT: Agent = AGENT_VIDE;
export function agentCourant(): Agent { return AGENT; }
export function nomAgent(a: Agent = AGENT): string {
  return [a.nom, a.postnom, a.prenom].filter(Boolean).join(' ');
}
export async function lireAgent(): Promise<Agent> {
  AGENT = { ...AGENT_VIDE, ...((await lire<Agent>('agent')) ?? {}) };
  return AGENT;
}
export async function sauverAgent(a: Agent): Promise<void> {
  AGENT = a;
  await ecrire('agent', a);
}
