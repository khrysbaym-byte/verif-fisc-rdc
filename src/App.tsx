import { HoteDialogue } from './ui/dialogue';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Connexion } from './features/Connexion';
import { estOuvert, verrouiller } from './storage/db';
import { agentCourant, lireParametres, nomAgent, PARAM_DEFAUT, type Parametres } from './state/store';
import { Dossiers } from './features/Dossiers';
import { Calculateurs } from './features/Calculateurs';
import { Guide } from './features/Guide';
import { Entrainement } from './features/Entrainement';
import { ParametresVue } from './features/Parametres';

type Vue = 'dossiers' | 'calculs' | 'guide' | 'entrainement' | 'parametres';
const NAV: { v: Vue; l: string; i: string }[] = [
  { v: 'dossiers', l: 'Dossiers', i: '📁' },
  { v: 'calculs', l: 'Calculateurs', i: '🧮' },
  { v: 'guide', l: 'Guide', i: '📘' },
  { v: 'entrainement', l: 'Entraînement', i: '🎯' },
  { v: 'parametres', l: 'Paramètres', i: '⚙️' },
];

export default function App() {
  const [ouvert, setOuvert] = useState(estOuvert());
  const [vue, setVue] = useState<Vue>('dossiers');
  const [params, setParams] = useState<Parametres>(PARAM_DEFAUT);
  const [ongletGuide, setOngletGuide] = useState<'fiches' | 'textes'>('fiches');
  const timer = useRef<number | undefined>(undefined);

  const lock = useCallback(() => {
    verrouiller();
    setOuvert(false);
  }, []);

  useEffect(() => {
    if (ouvert) lireParametres().then(setParams);
  }, [ouvert]);

  // Verrouillage automatique après inactivité et lorsque l'application passe en arrière-plan longtemps.
  useEffect(() => {
    if (!ouvert) return;
    const delai = Math.max(1, params.verrouillageMinutes) * 60_000;
    const reset = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(lock, delai);
    };
    let cache = 0;
    const vis = () => {
      if (document.hidden) cache = Date.now();
      else if (cache && Date.now() - cache > delai) lock();
    };
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    document.addEventListener('visibilitychange', vis);
    reset();
    return () => {
      window.clearTimeout(timer.current);
      evs.forEach((e) => window.removeEventListener(e, reset));
      document.removeEventListener('visibilitychange', vis);
    };
  }, [ouvert, params.verrouillageMinutes, lock]);

  if (!ouvert) return <><Connexion onOuvert={() => setOuvert(true)} /><HoteDialogue /></>;

  return (
    <div className="app">
      <HoteDialogue />
      <header className="top">
        <div className="logo">VÉRIF-FISC <span>RDC</span></div>
        <span className="agent tiny" title="Agent connecté (identification locale)">{nomAgent() || 'Agent'}{agentCourant().grade ? ' — ' + agentCourant().grade : ''}</span>
        <button className="btn small" onClick={lock} title="Se déconnecter et verrouiller">🔒 Déconnexion</button>
      </header>
      <nav className="nav">
        {NAV.map((n) => (
          <button key={n.v} className={vue === n.v ? 'on' : ''} onClick={() => { if (n.v === 'guide') setOngletGuide('fiches'); setVue(n.v); }}>
            <span className="ni">{n.i}</span>
            <span className="nl">{n.l}</span>
          </button>
        ))}
      </nav>
      <main className="main">
        {vue === 'dossiers' && <Dossiers params={params} />}
        {vue === 'calculs' && <Calculateurs params={params} />}
        {vue === 'guide' && <Guide key={ongletGuide} ongletInitial={ongletGuide} />}
        {vue === 'entrainement' && <Entrainement onGuide={(o) => { setOngletGuide(o); setVue('guide'); }} />}
        {vue === 'parametres' && <ParametresVue params={params} onChange={setParams} onDeconnexion={lock} />}
      </main>
    </div>
  );
}
