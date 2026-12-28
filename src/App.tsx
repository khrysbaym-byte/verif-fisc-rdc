import { HoteDialogue } from './ui/dialogue';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Connexion } from './features/Connexion';
import { enregistrerSaisies } from './state/attente';
import { estOuvert, verrouiller } from './storage/db';
import { agentCourant, lireParametres, nomAgent, PARAM_DEFAUT, type Parametres } from './state/store';
import { Dossiers, type Depart, type LettreDemandee } from './features/Dossiers';
import { Calculateurs } from './features/Calculateurs';
import { Guide } from './features/Guide';
import { Recherche } from './features/Recherche';
import { PageExamen } from './features/examen/Participant';
import { quitterSalle, poserCle, salleCourante, useSession } from './features/examen/session';
import type { Matiere } from './knowledge/quiz/types';
import { Entrainement } from './features/Entrainement';
import { Nouveautes } from './ui/Nouveautes';
import { appliquerMaj, majPrete, useMajPrete } from './ui/miseAJour';
import { ParametresVue } from './features/Parametres';
import { Entete } from './ui/decor/Entete';
import { Filigrane } from './ui/decor/Marque';
import { Onglets } from './ui/decor/Onglets';
import { useTete, type Tete } from './ui/decor/tete';
import type { Theme } from './ui/decor/dessin';
import { useTheme } from './ui/decor/theme';

type Vue = 'dossiers' | 'calculs' | 'guide' | 'recherche' | 'entrainement' | 'parametres';
const NAV: { v: Vue; l: string; court: string; theme: Theme; tete: Tete }[] = [
  { v: 'dossiers', l: 'Dossiers', court: 'Dossiers', theme: 'tableau', tete: { titre: 'Mes dossiers', grand: true } },
  { v: 'calculs', l: 'Calculateurs', court: 'Calculs', theme: 'jour', tete: { titre: 'Calculateurs', sous: 'Impôts, pénalités et intérêts' } },
  { v: 'guide', l: 'Guide', court: 'Guide', theme: 'jour', tete: { titre: 'Guide', sous: 'Fiches et textes officiels' } },
  { v: 'recherche', l: 'Recherche', court: 'Recherche', theme: 'jour', tete: { titre: 'Recherche', sous: 'Documents, modèles et textes' } },
  { v: 'entrainement', l: 'Entraînement', court: 'Quiz', theme: 'jour', tete: { titre: 'Entraînement', sous: 'Quiz, cas pratiques, examens' } },
  { v: 'parametres', l: 'Paramètres', court: 'Réglages', theme: 'nuit', tete: { titre: 'Paramètres', sous: 'Profil, sécurité et sauvegarde' } },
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
  const [versExamens, setVersExamens] = useState(false);
  // Article ou lettre ouverts depuis l'agenda ou un dossier, puis retour au même endroit.
  const [deAgenda, setDeAgenda] = useState<{ base?: string; lettre?: LettreDemandee; de: Depart } | null>(null);
  // Nouvelle version : appliquée seule sur l'écran de connexion (si rien n'est en cours de saisie), proposée ailleurs.
  const maj = useMajPrete(); const { salle } = useSession();
  useEffect(() => {
    if (maj && !ouvert && ![...document.querySelectorAll('input')].some((x) => x.value && x.type !== 'radio' && x.type !== 'checkbox')) appliquerMaj();
  }, [maj, ouvert]);
  const bandeau = maj && !(salle && salle.d.phase !== 'clos') && (
    <div className="maj" role="status"><span>Nouvelle version prête.{ouvert ? ' Vos dossiers sont conservés ; vous vous reconnecterez ensuite.' : ''}</span><button className="btn small" onClick={appliquerMaj}>Mettre à jour</button></div>
  );
  const nav = NAV.find((n) => n.v === vue)!, posee = useTete();
  useTheme(ouvert ? nav.theme : 'tableau');
  const timer = useRef<number | undefined>(undefined);
  // Écrans quittés, avec leur position, pour le bouton « Précédent ».
  const [passe, setPasse] = useState<{ vue: Vue; onglet: 'fiches' | 'textes'; y: number }[]>([]);
  const aller = (v: Vue, onglet: 'fiches' | 'textes' = 'fiches') => {
    if (v !== vue || (v === 'guide' && onglet !== ongletGuide)) { setPasse([...passe, { vue, onglet: ongletGuide, y: window.scrollY }].slice(-30)); window.scrollTo(0, 0); }
    setVersExamens(false); setDeAgenda(null); setOngletGuide(onglet); setVue(v);
  };
  const ouvrirExamens = () => { setSujet(undefined); aller('entrainement'); setVersExamens(true); };
  const precedent = () => {
    const d = passe[passe.length - 1];
    if (!d) return aller('entrainement');
    setPasse(passe.slice(0, -1)); setOngletGuide(d.onglet); setVue(d.vue);
    window.setTimeout(() => window.scrollTo(0, d.y), 60);
  };

  const lock = useCallback(() => {
    void enregistrerSaisies(); // écritures mises en file avec la clé encore ouverte
    quitterSalle(); poserCle(null);
    verrouiller();
    setDeAgenda(null); setOuvert(false);
    if (majPrete()) appliquerMaj();
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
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
      if (document.hidden) { cache = Date.now(); void enregistrerSaisies(); }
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
      <Entete theme={nav.theme} tete={(vue === 'dossiers' && posee) || nav.tete}
        droite={<button className="btn small" onClick={lock} title="Se déconnecter et verrouiller">🔒 Déconnexion</button>}
        sousLigne={<p className="agent" title="Agent connecté (identification locale)">{nomAgent() || 'Agent'}{agentCourant().grade ? ' — ' + agentCourant().grade : ''}</p>} />
      <Onglets liste={NAV} vue={vue} theme={nav.theme} onAller={(v) => { setSujet(undefined); aller(v); }} />
      <div className="feuille">
      <Filigrane theme={nav.theme} />
      <main className="main" key={vue}>
        {vue === 'dossiers' && <Dossiers params={params} depart={deAgenda?.de} onArticle={(base, de) => { aller('recherche'); setDeAgenda({ base, de }); }} onLettre={(lettre, de) => { aller('recherche'); setDeAgenda({ lettre, de }); }} annonce={<Nouveautes onReglages={() => { aller('parametres'); window.setTimeout(() => { const e = document.getElementById('nouveautes') as HTMLDetailsElement | null; if (e) { e.open = true; e.scrollIntoView({ block: 'start' }); } }, 150); }} />} />}
        {vue === 'calculs' && <Calculateurs params={params} />}
        {vue === 'guide' && <Guide key={ongletGuide} ongletInitial={ongletGuide} onAccueil={() => aller('entrainement')} onPrecedent={precedent} />}
        {vue === 'recherche' && <Recherche base={deAgenda?.base} lettre={deAgenda?.lettre} retour={!deAgenda ? undefined : 'vue' in deAgenda.de ? 'Revenir à l’agenda' : deAgenda.de.dossier ? 'Revenir au dossier' : 'Revenir aux dossiers'} onRetour={deAgenda ? () => { const { de } = deAgenda; aller('dossiers'); setDeAgenda({ de }); } : undefined} onEntrainer={(m) => { setSujet(m); aller('entrainement'); }} />}
        {vue === 'entrainement' && <Entrainement key={sujet ?? ''} sujet={sujet} examens={versExamens} onGuide={(o) => aller('guide', o)} />}
        {vue === 'parametres' && <ParametresVue params={params} onChange={setParams} onDeconnexion={lock} onExamens={ouvrirExamens} />}
      </main>
      </div>
    </div>
  );
}
