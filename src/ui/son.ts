// Sons courts fabriqués par le navigateur (Web Audio) : aucun fichier audio, fonctionnement hors ligne.
// Les navigateurs n'autorisent le son qu'après un geste de l'utilisateur : `preparerSon()` pose cet écouteur.

const CLE = 'verif-fisc.son';
let ctx: AudioContext | null = null;

export function sonActif(): boolean {
  try { return localStorage.getItem(CLE) !== 'non'; } catch { return true; }
}
export function reglerSon(actif: boolean) {
  try { localStorage.setItem(CLE, actif ? 'oui' : 'non'); } catch { /* stockage refusé : réglage valable pour la session seulement */ }
  if (actif) debloquer();
}

function debloquer() {
  if (!sonActif()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  } catch { ctx = null; }
}
/** À appeler dans un effet : débloque le son au premier geste ; retourne la fonction de nettoyage. */
export function preparerSon(): () => void {
  window.addEventListener('pointerdown', debloquer, { passive: true });
  window.addEventListener('keydown', debloquer);
  return () => { window.removeEventListener('pointerdown', debloquer); window.removeEventListener('keydown', debloquer); };
}

function note(freq: number, debut: number, duree: number, volume: number, forme: OscillatorType = 'sine') {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + debut;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = forme;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + duree + 0.02);
}

export const SEUIL_SON = 10; // secondes restantes (consigne de l'utilisateur)
export type Signal = 'tic' | 'aigu' | 'fin';
/** Signal à émettre pour un nombre de secondes restantes (null = silence). */
export function signalPour(restant: number): Signal | null {
  if (restant <= 0) return 'fin';
  if (restant <= 3) return 'aigu';
  return restant <= SEUIL_SON ? 'tic' : null;
}
export function jouerSignal(s: Signal | null) {
  if (!s || !sonActif()) return;
  if (s === 'tic') note(880, 0, 0.09, 0.22);
  if (s === 'aigu') { note(1320, 0, 0.11, 0.3); note(1320, 0.16, 0.09, 0.2); }
  if (s === 'fin') { note(440, 0, 0.22, 0.3, 'triangle'); note(294, 0.2, 0.4, 0.3, 'triangle'); }
}
export function jouerResultat(ok: boolean) {
  if (!sonActif()) return;
  if (ok) { note(659, 0, 0.12, 0.2); note(988, 0.1, 0.2, 0.2); } else { note(262, 0, 0.16, 0.18, 'triangle'); note(208, 0.13, 0.24, 0.18, 'triangle'); }
}
export function jouerFanfare() {
  if (!sonActif()) return;
  [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, 0.25, 0.2));
}
