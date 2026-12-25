// Animations complètes ou calmes : choix de l'agent, ou réglage du téléphone (« réduire les animations »).
const CLE = 'verif-fisc.animations';
let choix: 'completes' | 'calmes' | null = null;
try { const v = localStorage.getItem(CLE); if (v === 'calmes' || v === 'completes') choix = v; } catch { /* stockage refusé */ }
const syst = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const calme = () => (choix ? choix === 'calmes' : syst());
const poser = () => { if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-calme', calme()); };
export function choisirAnimations(v: 'completes' | 'calmes') {
  choix = v; try { localStorage.setItem(CLE, v); } catch { /* stockage refusé */ }
  poser(); window.dispatchEvent(new Event('verif-fisc-animations'));
}
poser();
