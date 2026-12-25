import { OFFICIEL } from 'virtual:marque';
import type { Theme } from './dessin';

const ETOILE = 'M24 2.5l2 4.3 4.7.6-3.5 3.2.9 4.7L24 13l-4.1 2.3.9-4.7-3.5-3.2 4.7-.6z';
const Balance = () => <><g fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M24 17v24M15 44h18M8 21h32M8 21L3 33h10zM40 21l-5 12h10z" /></g><path fill="currentColor" d="M2.5 33h11a5.5 5.5 0 0 1-11 0zM34.5 33h11a5.5 5.5 0 0 1-11 0z" /></>;

/** Logo de l'en-tête : emblème de VÉRIF-FISC (version publique) ou logo officiel (version « Projet »). */
export function Marque({ theme }: { theme: Theme }) {
  if (OFFICIEL) return <><span className="marque"><img src={theme === 'jour' ? OFFICIEL.logoClair : OFFICIEL.logoSombre} alt="Ministère des Finances, République démocratique du Congo" /></span><span className="projet">Projet</span></>;
  return <span className="marque"><svg viewBox="0 0 48 48" aria-hidden="true"><path className="etoile" d={ETOILE} /><Balance /></svg><i className="trait" aria-hidden="true" /><span className="logo">VÉRIF-FISC <span>RDC</span></span></span>;
}

/** Filigrane fixe, derrière le contenu de la page. */
export function Filigrane({ theme }: { theme: Theme }) {
  return <div className="fil-zone" aria-hidden="true">{OFFICIEL
    ? <img key={theme} className="fil" src={theme === 'jour' ? OFFICIEL.filClair : OFFICIEL.filSombre} alt="" />
    : <svg key={theme} className="fil" viewBox="0 0 80 80"><circle cx="40" cy="40" r="38.5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="40" cy="40" r="34" fill="none" stroke="currentColor" strokeWidth=".9" /><g transform="translate(16 15)"><path fill="currentColor" d={ETOILE} /><Balance /></g></svg>}</div>;
}
