import { HoteDialogue } from './ui/dialogue';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Connexion } from './features/Connexion';
import { estOuvert, verrouiller } from './storage/db';
import { agentCourant, lireParametres, nomAgent, PARAM_DEFAUT, type Parametres } from './state/store';
import { Dossiers } from './features/Dossiers';
import { Calculateurs } from './features/Calculateurs';
import { Guide } from './features/Guide';
import { Recherche } from './features/Recherche';
import { PageExamen } from './features/examen/Participant';
import { quitterSalle, poserCle, salleCourante, useSession } from './features/examen/session';
import type { Matiere } from './knowledge/quiz/types';
import { Entrainement } from './features/Entrainement';
import { appliquerMaj, majPrete, useMajPrete } from './ui/miseAJour';
import { ParametresVue } from './features/Parametres';

type Vue = 'dossiers' | 'calculs' | 'guide' | 'recherche' | 'entrainement' | 'parametres';
const NAV: { v: Vue; l: string; i: string }[] = [
  { v: 'dossiers', l: 'Dossiers', i: '📁' },
  { v: 'calculs', l: 'Calculateurs', i: '🧮' },
  { v: 'guide', l: 'Guide', i: '📘' },
  { v: 'recherche', l: 'Recherche', i: '🔎' },
  { v: 'entrainement', l: 'Entraînement', i: '🎯' },
  { v: 'parametres', l: 'Paramètres', i: '⚙️' },
];

/** Lien d'examen « #examen/CODE » : ouvert sans compte, avant la connexion de l'agent. */
const codeDuLien = () => { const m = location.hash.match(/^#examen(?:\/([A-Za-z0-9-]*))?$/); return m ? m[1] ?? '' : null; };
/** Hauteur réelle de l'en-tête (elle varie selon l'écran), pour les barres qui restent collées dessous. */
function mesurerEntete() { const h = document.querySelector('header.top'); if (h) document.documentElement.style.setProperty('--top-h', h.getBoundingClientRect().height + 'px'); }
export default function App() {
  useEffect(() => { const o = new ResizeObserver(mesurerEntete); o.observe(document.getElementById('root')!); mesurerEntete(); return () => o.disconnect(); }, []);
  const [examen, setExamen] = useState(codeDuLien);
  useEffect(() => { const f = () => setExamen(codeDuLien()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  if (examen !== null) return <PageExamen key={examen} code={examen} onQuitter={() => { history.replaceState(null, '', location.pathname + location.search); setExamen(null); }} />;
  return <Application />;
}

function Application() {
  const [ouvert, setOuvert] = useState(estOuvert());
  const [vue, setVue] = useState<Vue>('dossiers');
  const [params, setParams] = useState<Parametres>(PARAM_DEFAUT);
  const [ongletGuide, setOngletGuide] = useState<'fiches' | 'textes'>('fiches');
  const [sujet, setSujet] = useState<Matiere | undefined>();
  // Nouvelle version : appliquée seule sur l'écran de connexion (si rien n'est en cours de saisie), proposée ailleurs.
  const maj = useMajPrete(); const { salle } = useSession();
  useEffect(() => {
    if (maj && !ouvert && ![...document.querySelectorAll('input')].some((x) => x.value && x.type !== 'radio' && x.type !== 'checkbox')) appliquerMaj();
  }, [maj, ouvert]);
  const bandeau = maj && !(salle && salle.d.phase !== 'clos') && (
    <div className="maj" role="status"><span>Nouvelle version prête.{ouvert ? ' Vos dossiers sont conservés ; vous vous reconnecterez ensuite.' : ''}</span><button className="btn small" onClick={appliquerMaj}>Mettre à jour</button></div>
  );
  const timer = useRef<number | undefined>(undefined);
  // Écrans quittés, avec leur position, pour le bouton « Précédent ».
  const [passe, setPasse] = useState<{ vue: Vue; onglet: 'fiches' | 'textes'; y: number }[]>([]);
  const aller = (v: Vue, onglet: 'fiches' | 'textes' = 'fiches') => {
    if (v !== vue || (v === 'guide' && onglet !== ongletGuide)) { setPasse([...passe, { vue, onglet: ongletGuide, y: window.scrollY }].slice(-30)); window.scrollTo(0, 0); }
    setOngletGuide(onglet); setVue(v);
  };
  const precedent = () => {
    const d = passe[passe.length - 1];
    if (!d) return aller('entrainement');
    setPasse(passe.slice(0, -1)); setOngletGuide(d.onglet); setVue(d.vue);
    window.setTimeout(() => window.scrollTo(0, d.y), 60);
  };

  const lock = useCallback(() => {
    quitterSalle(); poserCle(null);
    verrouiller();
    setOuvert(false);
    if (majPrete()) appliquerMaj();
  }, []);

  useEffect(() => {
    if (ouvert) lireParametres().then(setParams);
  }, [ouvert]);

  // Verrouillage automatique après inactivité et lorsque l'application passe en arrière-plan longtemps.
  useEffect(() => {
    if (!ouvert) return;
    const delai = Math.max(1, params.verrouillageMinutes) * 60_000;
    // Pas de verrouillage automatique tant qu'un examen en direct est suivi.
    const enDirect = () => { const x = salleCourante(); return !!x && x.d.phase !== 'clos'; };
    const expirer = () => (enDirect() ? reset() : lock());
    const reset = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(expirer, delai);
    };
    let cache = 0;
    const vis = () => {
      if (document.hidden) cache = Date.now();
      else if (cache && Date.now() - cache > delai) expirer();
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

  if (!ouvert) return <>{bandeau}<Connexion onOuvert={() => setOuvert(true)} /><HoteDialogue /></>;

  return (
    <div className="app">
      <HoteDialogue />
      {bandeau}
      <header className="top">
        <div className="logo">VÉRIF-FISC <span>RDC</span></div>
        <span className="agent tiny" title="Agent connecté (identification locale)">{nomAgent() || 'Agent'}{agentCourant().grade ? ' — ' + agentCourant().grade : ''}</span>
        <button className="btn small" onClick={lock} title="Se déconnecter et verrouiller">🔒 Déconnexion</button>
      </header>
      <nav className="nav">
        {NAV.map((n) => (
          <button key={n.v} className={vue === n.v ? 'on' : ''} onClick={() => { setSujet(undefined); aller(n.v); }}>
            <span className="ni">{n.i}</span>
            <span className="nl">{n.l}</span>
          </button>
        ))}
      </nav>
      <main className="main">
        {vue === 'dossiers' && <Dossiers params={params} />}
        {vue === 'calculs' && <Calculateurs params={params} />}
        {vue === 'guide' && <Guide key={ongletGuide} ongletInitial={ongletGuide} onAccueil={() => aller('entrainement')} onPrecedent={precedent} />}
        {vue === 'recherche' && <Recherche onEntrainer={(m) => { setSujet(m); aller('entrainement'); }} />}
        {vue === 'entrainement' && <Entrainement key={sujet ?? ''} sujet={sujet} onGuide={(o) => aller('guide', o)} />}
        {vue === 'parametres' && <ParametresVue params={params} onChange={setParams} onDeconnexion={lock} />}
      </main>
    </div>
  );
}
