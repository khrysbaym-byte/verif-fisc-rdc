import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { CARTES, dessinerCarte, doux, type Theme } from './dessin';
import { Marque } from './Marque';
import { calme } from './reglage';
import type { Chiffre, Tete } from './tete';

const texte = (v: number, d = 0) => v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
/** Nombre qui monte jusqu'à sa valeur. */
function Compteur({ c }: { c: Chiffre }) {
  const r = useRef<HTMLElement>(null);
  useEffect(() => {
    const fin = texte(c.v, c.d) + (c.s ?? ''), e = r.current!; e.textContent = fin;
    if (calme() || !c.v) return;
    const t0 = performance.now(); let raf = 0;
    const f = () => { const u = Math.min(1, (performance.now() - t0) / 900); e.textContent = u < 1 ? texte(c.v * (1 - (1 - u) ** 3), c.d) + (c.s ?? '') : fin; if (u < 1) raf = requestAnimationFrame(f); };
    f(); return () => { cancelAnimationFrame(raf); e.textContent = fin; };
  }, [c.v, c.d, c.s]);
  return <b ref={r} />;
}

/** En-tête de toutes les pages : barre (logo, actions), titre et carte vivante du pays. La barre seule reste visible quand on descend. */
export function Entete({ theme, tete, droite, sousLigne, accueil }: { theme: Theme; tete: Tete; droite?: ReactNode; sousLigne?: ReactNode; accueil?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null), vieux = useRef<HTMLCanvasElement>(null), hero = useRef<HTMLDivElement>(null), txt = useRef<HTMLDivElement>(null);
  const centre = !!(accueil || tete.grand);
  const etat = useRef({ theme, centre, villes: tete.villes ?? [], cote: centre ? 0 : 1, de: centre ? 0 : 1, tc: -1e9, t0: 0, penche: 0, vise: 0, touche: 0, nu: !!tete.nu });
  const [descendu, setDescendu] = useState(false);
  const redessiner = useRef<() => void>(() => undefined);

  // Changement de thème : l'ancien décor s'efface en fondu par-dessus le nouveau.
  useEffect(() => {
    const e = etat.current, a = cv.current!, v = vieux.current!;
    if (e.theme !== theme && !calme() && a.width) { v.width = a.width; v.height = a.height; v.style.height = a.style.height; v.getContext('2d')?.drawImage(a, 0, 0); v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 550, easing: 'ease-out', fill: 'forwards' }); }
    e.theme = theme;
    if (e.centre !== centre) { e.centre = centre; e.de = e.cote; e.tc = performance.now(); }
    e.villes = tete.villes ?? []; e.nu = !!tete.nu; e.touche = performance.now();
    redessiner.current();
  }, [theme, centre, tete]);

  useEffect(() => {
    const e = etat.current, c = cv.current!; e.t0 = e.touche = performance.now(); let raf = 0, images = 0, fige = calme();
    const image = () => {
      const h = hero.current, t = txt.current; if (!h || !t) return;
      const o = c.parentElement!.getBoundingClientRect(), W = c.getBoundingClientRect().width, note = h.querySelector('.hero-n')?.getBoundingClientRect(), bas = h.getBoundingClientRect().bottom - o.top; if (!W) return;
      const H = Math.max(bas + 60, 300), q = Math.min(devicePixelRatio || 1, 2), w = Math.round(W * q), hh = Math.ceil(H / 40) * 40;
      if (c.width !== w || c.height < hh * q || c.height > (hh + 200) * q) { c.width = w; c.height = Math.round(hh * q); c.style.height = hh + 'px'; }
      const n = performance.now(), u = fige ? 1 : Math.min(1, (n - e.tc) / 800);
      e.cote = e.de + ((e.centre ? 0 : 1) - e.de) * doux(u); e.penche += (e.vise - e.penche) * 0.06;
      dessinerCarte(c, CARTES[e.theme], { W, H: c.height / q, haut: t.getBoundingClientRect().bottom - o.top + 6, bas: note ? note.top - o.top - 10 : bas + 4, cote: e.cote, nu: e.nu, t: fige ? 6.2 : (n - e.t0) / 1000 + 0.6, penche: e.penche, villes: e.villes, va: fige ? 1 : Math.max(0, Math.min(1, ((n - Math.max(e.tc, e.t0)) / 1000 - 0.8) * 1.4)) });
    };
    // Le dessin s'arrête quand l'en-tête n'est plus visible ou que la page est cachée ; il ralentit après 12 s sans toucher l'écran.
    const boucle = () => {
      raf = requestAnimationFrame(boucle);
      if (document.hidden || (hero.current && hero.current.getBoundingClientRect().bottom < 60)) return;
      if (performance.now() - e.touche > 12_000 && images++ % 2) return;
      image();
    };
    redessiner.current = () => { if (fige) requestAnimationFrame(image); };
    const demarrer = () => { cancelAnimationFrame(raf); fige = calme(); if (fige) image(); else boucle(); };
    const doigt = (ev: PointerEvent) => { e.touche = performance.now(); if (!fige) e.vise = (ev.clientX / innerWidth - 0.5) * 1.6; };
    const defile = () => setDescendu(scrollY > 12);
    const taille = new ResizeObserver(() => { if (fige) image(); }); taille.observe(c.parentElement!); taille.observe(hero.current!);
    addEventListener('pointerdown', doigt, { passive: true }); addEventListener('scroll', defile, { passive: true }); addEventListener('verif-fisc-animations', demarrer);
    void document.fonts?.ready.then(() => redessiner.current());
    demarrer(); defile();
    return () => { cancelAnimationFrame(raf); taille.disconnect(); removeEventListener('pointerdown', doigt); removeEventListener('scroll', defile); removeEventListener('verif-fisc-animations', demarrer); };
  }, []);

  return (
    <>
      <canvas ref={cv} className="decor" aria-hidden="true" /><canvas ref={vieux} className="decor vieux" aria-hidden="true" />
      <header className={'top' + (descendu ? ' descendu' : '') + (accueil ? ' seul' : '')}><Marque theme={theme} /><span className="top-titre" aria-hidden="true">{tete.titre}</span><div className="top-d">{droite}</div></header>
      <div ref={hero} className={'hero' + (accueil ? ' accueil' : tete.grand ? ' grand' : tete.nu ? ' nu' : '')}>
        <div ref={txt} className="hero-t">
          <h1 key={tete.titre}>{tete.titre.split(' ').map((m, i) => <Fragment key={i}>{i > 0 && ' '}<span className="mot"><i style={{ animationDelay: `${0.1 + i * 0.08}s` }}>{m}</i></span></Fragment>)}</h1>
          {tete.sous && <p className="hero-s">{tete.sous}</p>}
          {sousLigne}
          {tete.chiffres && <div className="hero-c">{tete.chiffres.map((c) => <div key={c.l} className={c.rouge && c.v ? 'rouge' : ''}><Compteur c={c} /><small>{c.l}</small></div>)}</div>}
        </div>
        {tete.villes && <p className="hors-ecran">Dossiers par ville : {tete.villes.map((v) => `${v.ville} ${v.n}`).join(', ') || 'aucune ville située'}.</p>}
        {tete.note && <p className="hero-n">{tete.note}</p>}
      </div>
    </>
  );
}
