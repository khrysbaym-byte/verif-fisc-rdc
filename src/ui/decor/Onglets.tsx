import { useEffect, useRef } from 'react';
import { BARRES, dessinerBarre, type Theme } from './dessin';
import { Icone } from './icones';
import { calme } from './reglage';

export interface Onglet<V extends string> { v: V; l: string; court: string }
/** Onglets : en bas sur téléphone (ligne lumineuse animée), à gauche sur ordinateur. */
export function Onglets<V extends 'dossiers' | 'calculs' | 'guide' | 'recherche' | 'entrainement' | 'parametres'>({ liste, vue, theme, onAller }: { liste: Onglet<V>[]; vue: V; theme: Theme; onAller: (v: V) => void }) {
  const cv = useRef<HTMLCanvasElement>(null), n = liste.findIndex((x) => x.v === vue);
  const e = useRef({ de: n, vers: n, t: -1e9, theme, touche: 0 }), redessiner = useRef<() => void>(() => undefined);
  useEffect(() => {
    const s = e.current; s.theme = theme; s.touche = performance.now();
    if (s.vers !== n) { s.de = s.vers; s.vers = n; s.t = performance.now(); }
    redessiner.current();
  }, [n, theme]);
  useEffect(() => {
    const c = cv.current!, s = e.current, t0 = performance.now(); let raf = 0, images = 0, fige = calme();
    const image = () => {
      const W = c.clientWidth, H = c.clientHeight; if (!W) return; // masquée sur ordinateur
      const q = Math.min(devicePixelRatio || 1, 3), w = Math.round(W * q), h = Math.round(H * q);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const m = performance.now(), p = fige ? 1 : Math.min(1, (m - s.t) / 850);
      dessinerBarre(c, BARRES[s.theme], { W, H, de: p >= 1 ? s.vers : s.de, vers: s.vers, p, t: fige ? 0 : (m - t0) / 1000 });
    };
    const boucle = () => { raf = requestAnimationFrame(boucle); if (document.hidden || (performance.now() - s.touche > 12_000 && images++ % 2)) return; image(); };
    redessiner.current = () => { if (fige) image(); };
    const demarrer = () => { cancelAnimationFrame(raf); fige = calme(); if (fige) image(); else boucle(); };
    const doigt = () => { s.touche = performance.now(); }, taille = new ResizeObserver(() => { if (fige) image(); }); taille.observe(c);
    addEventListener('pointerdown', doigt, { passive: true }); addEventListener('verif-fisc-animations', demarrer); demarrer();
    return () => { cancelAnimationFrame(raf); taille.disconnect(); removeEventListener('pointerdown', doigt); removeEventListener('verif-fisc-animations', demarrer); };
  }, []);
  return (
    <nav className="nav" style={{ '--n': n } as React.CSSProperties}>
      <canvas ref={cv} aria-hidden="true" /><i className="lueur" aria-hidden="true" />
      {liste.map((x) => (
        <button key={x.v} className={vue === x.v ? 'on' : ''} aria-label={x.l} aria-current={vue === x.v ? 'page' : undefined} onClick={() => onAller(x.v)}>
          <span className="ni"><Icone nom={x.v} /></span><span className="nl">{x.court}</span><span className="nc">{x.l}</span>
        </button>
      ))}
    </nav>
  );
}
