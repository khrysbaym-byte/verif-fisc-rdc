// Salle ouverte par l'examinateur : elle vit en dehors des écrans, pour continuer quand il change d'onglet.
import { useEffect, useSyncExternalStore } from 'react';
import { cles, ecrire, lire } from '../../storage/db';
import type { Examen } from '../../engine/examen';
import { empreinte, nettoyer, type Examinateur } from './identite';
import { ClientParticipant, SalleExaminateur, type SalleSauvee } from './salle';
import { BusMemoire, DoubleRelais } from './transport';

let salle: SalleExaminateur | null = null;
let bus: BusMemoire | null = null;
let bots: { p: ClientParticipant; t: number }[] = [];
let prive: JsonWebKey | null = null;
const suivis = new Set<() => void>();
let v = 0;
const change = () => { v++; suivis.forEach((f) => f()); };
export const salleCourante = () => salle;
export const clePrivee = () => prive;
export const poserCle = (k: JsonWebKey | null) => { prive = k; change(); };
export function useSession() { useSyncExternalStore((f) => { suivis.add(f); return () => { suivis.delete(f); }; }, () => v); return { salle, prive, essai: !!bus }; }
const rien = () => () => undefined;
export function useObs(o: { abonner: (f: () => void) => () => void; instantane: () => number } | null) { useSyncExternalStore(o?.abonner ?? rien, o?.instantane ?? (() => 0)); }

const CLE_SALLE = 'examen.salle.';
const minuteurs = new Map<string, number>();
export function sauverSalle(d: SalleSauvee) {
  if (d.essai) return;
  window.clearTimeout(minuteurs.get(d.id));
  minuteurs.set(d.id, window.setTimeout(() => void ecrire(CLE_SALLE + d.id, d).catch(() => undefined), 400));
}
export async function lireSalles(): Promise<SalleSauvee[]> {
  const ks = await cles(CLE_SALLE);
  const l = await Promise.all(ks.map((k) => lire<SalleSauvee>(k)));
  return l.filter((x): x is SalleSauvee => !!x).sort((a, b) => b.ouverteLe.localeCompare(a.ouverteLe));
}
export const cleSalle = (id: string) => CLE_SALLE + id;

export async function ouvrirSalle(ex: Examen, qui: Examinateur, k: JsonWebKey, essai: boolean) {
  quitterSalle();
  bus = essai ? new BusMemoire() : null;
  salle = await SalleExaminateur.ouvrir(ex, qui, k, bus ? bus.client() : new DoubleRelais(), sauverSalle, essai);
  change();
}
export async function rouvrirSalle(d: SalleSauvee, qui: Examinateur, k: JsonWebKey) {
  if ((await empreinte(qui.pub)) !== nettoyer(d.code).slice(12)) throw new Error('Cette salle a été ouverte avec votre ancienne clé d’examinateur : elle ne peut plus être rouverte. Ses résultats restent consultables.');
  quitterSalle(); salle = await SalleExaminateur.reprendre(d, qui, k, new DoubleRelais(), sauverSalle); change(); }
export function quitterSalle(effacer = false) {
  bots.forEach((b) => { clearInterval(b.t); b.p.fermer(); }); bots = [];
  salle?.fermer(effacer); salle = null; bus = null; change();
}
const NOMS = ['Participant d’essai A', 'Participant d’essai B', 'Participant d’essai C', 'Participant d’essai D', 'Participant d’essai E', 'Participant d’essai F'];
/** Salle d'essai : participants simulés, qui répondent au hasard sur le même appareil. */
export async function ajouterBots(n = 3) {
  if (!bus || !salle) return;
  const s = salle;
  for (let i = 0; i < n && bots.length < NOMS.length; i++) {
    const m = new Map<string, string>(), rang = bots.length;
    const p = await ClientParticipant.ouvrir(s.d.code, bus.client(), { lire: (k) => m.get(k) ?? null, ecrire: (k, x) => void m.set(k, x), effacer: (k) => void m.delete(k) }, []);
    let agir = 0;
    const t = window.setInterval(() => {
      if (!p.c && p.etat) { void p.rejoindre(NOMS[rang], `ESSAI-${rang + 1}`); return; }
      const q = p.question;
      if (!q || p.etat?.phase !== 'cours' || p.c!.rendue || p.avantDebut) return;
      if (!agir) agir = Date.now() + 2500 + Math.random() * 7000;
      if (Date.now() < agir) return;
      agir = 0;
      p.repondre(q.choix ? String(Math.floor(Math.random() * q.choix.length)) : q.type === 'calcul' ? String(Math.round(Math.random() * 1000) * 1000) : 'Réponse d’essai');
      p.valider();
    }, 400);
    bots.push({ p, t });
  }
}

/** Écran maintenu allumé pendant une épreuve (si l'appareil le permet). */
export function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif) return;
    let v: { release(): Promise<void> } | null = null, fini = false;
    const demander = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((x) => { if (fini) void x.release(); else v = x; }).catch(() => undefined); };
    demander(); document.addEventListener('visibilitychange', demander);
    return () => { fini = true; document.removeEventListener('visibilitychange', demander); void v?.release().catch(() => undefined); };
  }, [actif]);
}
