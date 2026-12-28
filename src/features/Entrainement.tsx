// Onglet Entraînement : tableau de bord, quiz, cas générés, dossiers, examen, défi, duel, performances.
// Les 11 cas d'origine restent accessibles tels quels (tuile « Cas pratiques » → « Cas des corrigés »).
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { fmt } from '../engine/num';
import { jourLocal } from '../engine/dates';
import { MATIERES, NIVEAUX, NOM_REGIME, type Matiere, type Niveau, type Question, type Regime, type TypeQ } from '../knowledge/quiz/types';
import { compter, graineDuJour, graineDuel, questionDuJour, type Filtre } from '../knowledge/quiz/tirage';
import { banqueFixe, definirQuestionsExternes } from '../knowledge/quiz/banque';
import {
  BONUS_DEFI, BONUS_DUEL, distinctions, enregistrerDefi, enregistrerReponse, enregistrerSession, lireProgression, niveauJoueur,
  pointsQuestion, PROGRESSION_VIDE, sauverProgression, serie, totaux, type Progression,
} from './progression';
import { Session, Bilan, questionsParId, type ConfigSession, type EnCours, type ResultatSession } from './entrainement/Session';
import { preparerSon } from '../ui/son';
import { ecrire, lire, supprimer } from '../storage/db';
import { Performances } from './entrainement/Performances';
import { PointsARevoir, RevoirSujet } from './entrainement/PointsARevoir';
import { CorrigesListe } from './entrainement/Corriges';
import * as PF from './plateforme';
import { Alerte } from '../ui/kit';
import { Examens } from './examen/Examens';
import { salleCourante } from './examen/session';

type Ecran = 'accueil' | 'filtres' | 'session' | 'bilan' | 'perf' | 'defis' | 'profil' | 'corriges' | 'cas' | 'examens' | 'sujet';

const CLE_ENCOURS = 'entrainement.enCours';
const TITRE_JOUR = 'Question du jour';
const TITRE_REVOIR = 'À retravailler';

const GROUPES: { titre: string; m: Matiere[] }[] = [
  { titre: 'Impôts', m: ['is', 'irpp', 'ibp', 'ipr', 'tva', 'im', 'ibppe', 'prelevements', 'minier'] },
  { titre: 'Procédure et gestion', m: ['procedure', 'assiette', 'recouvrement', 'contentieux', 'facture'] },
  { titre: 'Autres matières', m: ['prix_transfert', 'finances_publiques', 'reformes', 'comptabilite', 'reconstitution', 'social'] },
];

function Tuile({ c, ic, t, s, onClick }: { c: string; ic: string; t: string; s: string; onClick: () => void }) {
  return <button className="ent-tuile" style={{ '--c': c } as CSSProperties} onClick={onClick}><span className="ic">{ic}</span><b>{t}</b><small>{s}</small></button>;
}

export function Entrainement({ onGuide, sujet, examens }: { onGuide?: (o: 'fiches' | 'textes') => void; sujet?: Matiere; examens?: boolean } = {}) {
  const [p, setP] = useState<Progression>(PROGRESSION_VIDE());
  const pRef = useRef(p);
  pRef.current = p;
  const [charge, setCharge] = useState(false);
  const [ecran, setEcran] = useState<Ecran>(sujet ? 'filtres' : examens || salleCourante() ? 'examens' : 'accueil');
  const [config, setConfig] = useState<ConfigSession | null>(null);
  const [resultat, setResultat] = useState<ResultatSession | null>(null);
  const [nSession, setNSession] = useState(0);
  const [enCours, setEnCours] = useState<EnCours | null>(null);
  const [reprise, setReprise] = useState<EnCours | undefined>();
  const [compte, setCompte] = useState<PF.CompteEnLigne | null>(null);
  const [filtre, setFiltre] = useState<Filtre>(sujet ? { matieres: [sujet] } : {});
  const [modeFiltre, setModeFiltre] = useState<'apprentissage' | 'classique' | 'examen' | 'chrono'>('apprentissage');
  const [aRelire, setARelire] = useState<Matiere>('tva');
  const [duel, setDuel] = useState<{ code: string; joueurs: string[]; scores: ResultatSession[] } | null>(null);

  useEffect(() => preparerSon(), []);
  useEffect(() => {
    // Rien n'est jouable avant que la progression soit relue : sinon elle serait écrasée ou incomplète.
    Promise.all([lireProgression(), lire<EnCours>(CLE_ENCOURS).catch(() => undefined)]).then(([x, e]) => { pRef.current = x; setP(x); setEnCours(e ?? null); setCharge(true); });
    PF.lireCompte().then((c) => {
      setCompte(c);
      if (c) PF.questionsPubliees(c).then(definirQuestionsExternes).catch(() => undefined);
    });
  }, []);

  // Nouvel écran ou nouvelle série : on repart du haut de la page.
  useEffect(() => { window.scrollTo(0, 0); }, [ecran, nSession]);

  const maj = (np: Progression) => { setP(np); pRef.current = np; void sauverProgression(np); };
  // Série interrompue : gardée dans le coffre chiffré pour le bouton « Reprendre » (duels exclus : deux joueurs se succèdent).
  const garder = (e: EnCours) => { if (e.config.mode === 'duel') return; setEnCours(e); void ecrire(CLE_ENCOURS, e).catch(() => undefined); };
  const oublier = () => { setEnCours(null); void supprimer(CLE_ENCOURS).catch(() => undefined); };
  const reprendre = (e: EnCours) => { setReprise(e); setConfig(e.config); setNSession((n) => n + 1); setEcran('session'); };
  const lancer = (c: ConfigSession) => { setReprise(undefined); if (c.mode !== 'duel') oublier(); setConfig(c); setNSession((n) => n + 1); setEcran('session'); };
  /** Une question isolée, d'abord parmi celles jamais vues. */
  const autreQuestion = () => lancer({ mode: 'classique', titre: 'Une autre question', filtre: {}, nombre: 1 });
  /** Questions manquées encore disponibles, les plus anciennes d'abord : on les passe toutes à tour de rôle. */
  const aRevoirIds = (x: Progression) => questionsParId(x.ratees).map((q) => q.id).reverse();
  const revoir = () => lancer({ mode: 'classique', titre: TITRE_REVOIR, filtre: {}, nombre: 10, auto: true, ids: aRevoirIds(pRef.current).slice(0, 10) });

  const fin = (r: ResultatSession) => {
    if (r.config.mode !== 'duel') oublier();
    const c = r.config;
    const note20 = r.total ? (20 * r.bonnes) / r.total : 0;
    let bonus = 0;
    let np = pRef.current;
    if (c.mode === 'defi') {
      const jour = jourLocal();
      if (!np.defis[jour]) { bonus = r.bonnes === r.total ? BONUS_DEFI : 0; np = enregistrerDefi(np, jour, { ok: r.bonnes, total: r.total }); }
    }
    np = enregistrerSession(np, { date: new Date().toISOString(), mode: c.mode, titre: c.titre + (c.joueur ? ` – ${c.joueur}` : ''), total: r.total, bonnes: r.bonnes, points: r.points + bonus, note20, dureeS: r.dureeS }, bonus);
    maj(np);
    if (compte) PF.synchroniser(compte, np).catch(() => undefined);
    if (c.mode === 'duel' && duel) {
      const scores = [...duel.scores, r];
      setDuel({ ...duel, scores });
      if (compte && duel.joueurs.length === 1) PF.duelScore(compte, duel.code, r.bonnes, r.total, r.dureeS).catch(() => undefined);
      if (scores.length < duel.joueurs.length) {
        lancer({ ...c, joueur: duel.joueurs[scores.length] });
        return;
      }
    }
    setResultat({ ...r, points: r.points + bonus });
    setEcran('bilan');
  };

  const nj = niveauJoueur(p.points);
  const tot = totaux(p);
  const jour = jourLocal();
  const lancerJour = () => {
    if (jourFaite) return autreQuestion();
    // Déjà répondue mais pas terminée : on la termine, on ne la repose pas.
    if (enCours?.config.titre === TITRE_JOUR && jourLocal(new Date(enCours.debut)) === jour) return reprendre(enCours);
    lancer({ mode: 'classique', titre: TITRE_JOUR, filtre: {}, nombre: 1, ids: [questionDuJour().id] });
  };
  const jourFaite = p.historique.some((s) => s.titre === TITRE_JOUR && jourLocal(new Date(s.date)) === jour);
  const aRevoir = useMemo(() => questionsParId(p.ratees).length, [p.ratees]);

  /** Que proposer après le résultat : jamais la même question en boucle. */
  const suite = (r: ResultatSession): { onRejouer?: () => void; rejouer?: string; note?: string } => {
    const { mode, titre } = r.config;
    if (mode === 'defi' || mode === 'duel') return {};
    if (titre === TITRE_JOUR) return { onRejouer: autreQuestion, rejouer: 'Une autre question', note: 'Question du jour faite. La prochaine arrive demain.' };
    if (r.config.ids) {
      const n = aRevoirIds(pRef.current).length;
      return n ? { onRejouer: revoir, rejouer: `Continuer (${n})`, note: `Encore ${n} question(s) à retravailler.` } : { note: 'Plus aucune question à retravailler.' };
    }
    return { onRejouer: () => lancer({ ...r.config, graine: undefined }), rejouer: r.config.nombre === 1 ? 'Une autre question' : r.epuise ? 'Recommencer' : undefined };
  };

  if (!charge) return <p className="muted" role="status">Chargement…</p>;
  if (ecran === 'session' && config) return (
    <Session key={nSession} config={config} dejaVues={p.vues} pointsDe={pointsQuestion}
      onReponse={(q: Question, ok: boolean) => maj(enregistrerReponse(pRef.current, q, ok))}
      reprise={reprise} onSauver={garder}
      onFin={fin} onQuitter={() => { oublier(); setEcran('accueil'); }} />
  );
  if (ecran === 'bilan' && resultat) return (
    <div>
      {config?.mode === 'duel' && duel && duel.scores.length > 1 && <DuelResultat duel={duel} />}
      <Bilan r={resultat} onAccueil={() => { setDuel(null); setEcran('accueil'); }} {...suite(resultat)}
        onElargir={() => { setFiltre(resultat.config.filtre); setEcran('filtres'); }} />
    </div>
  );

  const retour = <button className="btn small" onClick={() => setEcran('accueil')}>← Accueil</button>;

  if (ecran === 'perf') return (<div>{retour}<h2 className="h2">Mes performances</h2><Performances p={p} onTravailler={(m, n) => { setFiltre({ matieres: [m], niveaux: [n] }); setModeFiltre('apprentissage'); setEcran('filtres'); }} /></div>);
  if (ecran === 'sujet') return (<div>{retour}<RevoirSujet m={aRelire} p={p} onQuestions={() => lancer({ mode: 'classique', titre: `À revoir : ${MATIERES[aRelire]}`, filtre: { matieres: [aRelire] }, nombre: 5 })} /></div>);
  if (ecran === 'corriges') return (<div>{retour}<button className="btn small" onClick={() => setEcran('cas')}>← Cas pratiques</button><CorrigesListe /></div>);
  if (ecran === 'profil') return (<div>{retour}<Profil p={p} compte={compte} setCompte={(c) => { setCompte(c); void PF.sauverCompte(c); }} /></div>);
  if (ecran === 'defis') return (
    <div>{retour}<Defis p={p} compte={compte} jour={jour}
      onDefi={() => lancer({ mode: 'defi', titre: `Défi du jour (${jour.split('-').reverse().join('/')})`, filtre: {}, nombre: 5, graine: graineDuJour(), auto: true })}
      onDuel={(code, joueurs) => { setDuel({ code, joueurs, scores: [] }); lancer({ mode: 'duel', titre: `Duel ${code}`, filtre: {}, nombre: 10, graine: graineDuel(code), auto: false, joueur: joueurs[0] }); }} />
    </div>
  );
  if (ecran === 'cas') return (
    <div>{retour}
      <h2 className="h2">Cas pratiques</h2>
      <div className="ent-grille">
        <Tuile c="var(--violet)" ic="🎲" t="Cas générés" s="Nouvelles données à chaque tirage, réponses calculées par l’application" onClick={() => { setFiltre({ types: ['calcul'] }); setModeFiltre('apprentissage'); setEcran('filtres'); }} />
        <Tuile c="var(--nuit)" ic="🗂️" t="Dossiers complets" s="Plusieurs questions enchaînées : base, impôt, intérêts, redressement" onClick={() => lancer({ mode: 'dossier', titre: 'Dossiers complets', filtre: {}, nombre: 3, auto: true })} />
        <Tuile c="var(--canard)" ic="⚖️" t="Le contribuable face au fisc" s="Faits, problème juridique, solution et article" onClick={() => lancer({ mode: 'contribuable', titre: 'Le contribuable face au fisc', filtre: { types: ['cas'], generes: false }, nombre: 5, auto: true })} />
        <Tuile c="var(--acier)" ic="📒" t="Cas des corrigés" s="Les 11 cas d’origine (séries A et D, exercices)" onClick={() => setEcran('corriges')} />
      </div>
    </div>
  );
  if (ecran === 'examens') return <Examens onRetour={() => { setEcran('accueil'); window.scrollTo(0, 0); }} />;
  if (ecran === 'filtres') return (<div>{retour}<Filtres filtre={filtre} setFiltre={setFiltre} mode={modeFiltre} setMode={setModeFiltre} onLancer={(c) => lancer(c)} /></div>);

  // ---------- Accueil (tableau de bord, tuiles) ----------
  return (
    <div>
      <div className="ent-xp">
        <div className="tiny" style={{ opacity: 0.8 }}>Tableau de bord</div>
        <div className="row between wrap" style={{ alignItems: 'baseline' }}>
          <div><span className="val">{fmt(p.points, 0)}</span> points</div>
          <div className="tiny">{nj.nom}</div>
        </div>
        <div className="ent-prog"><i style={{ width: `${nj.avance * 100}%` }} /></div>
        <div className="tiny" style={{ marginTop: 4, opacity: 0.85 }}>{nj.suivant ? `${nj.manque} points avant « ${nj.suivant.nom} »` : 'Niveau maximal atteint'}</div>
      </div>
      <div className="ent-actions">
        {enCours && <button className="ent-action fort" onClick={() => reprendre(enCours)}><span>▶️</span><b>Reprendre</b><small>{enCours.config.titre}, question {enCours.config.continu ? enCours.numero : Math.min(enCours.i + 1, enCours.questions.length)}</small></button>}
        <button className="ent-action" onClick={lancerJour}><span>💡</span><b>{jourFaite ? 'Une autre question' : 'Question du jour'}</b><small>{jourFaite ? 'question du jour faite, revenez demain' : 'une question, 1 min 30'}</small></button>
        <button className="ent-action" disabled={!aRevoir} onClick={revoir}><span>🔁</span><b>À retravailler</b><small>{aRevoir ? `${aRevoir} question(s) manquée(s)` : 'rien à revoir'}</small></button>
      </div>
      <div className="ent-kpis">
        <div className="ent-kpi"><b>{tot.total ? fmt((100 * tot.ok) / tot.total, 0) + ' %' : '–'}</b><small>réussite</small></div>
        <div className="ent-kpi"><b>{serie(p)} j</b><small>série</small></div>
        <div className="ent-kpi"><b>{distinctions(p).filter((d) => d.obtenue).length}</b><small>distinctions</small></div>
      </div>
      <PointsARevoir p={p} onOuvrir={(m) => { setARelire(m); setEcran('sujet'); }} />
      <div className="ent-grille">
        <Tuile c="var(--nuit)" ic="📘" t="Cours et notions" s="Réviser les fiches du Guide" onClick={() => onGuide?.('fiches')} />
        <Tuile c="var(--canard)" ic="❓" t="Quiz fiscaux" s="Tester ses connaissances, de Débutant à Expert" onClick={() => { setFiltre({}); setModeFiltre('apprentissage'); setEcran('filtres'); }} />
        <Tuile c="var(--violet)" ic="🧮" t="Cas pratiques" s="Calculs générés, dossiers complets, contribuable face au fisc" onClick={() => setEcran('cas')} />
        <Tuile c="var(--brun)" ic="🌍" t="Fiscalité internationale" s="Prix de transfert, non-résidents, IBPPE (règles RDC)" onClick={() => { setFiltre({ matieres: ['prix_transfert', 'ibppe', 'prelevements'] }); setModeFiltre('apprentissage'); setEcran('filtres'); }} />
        <Tuile c="var(--acier)" ic="📜" t="Textes juridiques" s="Consulter les articles et références" onClick={() => onGuide?.('textes')} />
        <Tuile c="var(--olive)" ic="📈" t="Mes performances" s="Suivre sa progression" onClick={() => setEcran('perf')} />
        <Tuile c="#6b4e2e" ic="⛏️" t="Fiscalité minière" s="Code et Règlement minier 2018, redevance, superprofits" onClick={() => { setFiltre({ matieres: ['minier'] }); setModeFiltre('apprentissage'); setEcran('filtres'); }} />
        <Tuile c="#7a3b52" ic="📝" t="Examen" s="20 questions chronométrées, note sur 20" onClick={() => { setFiltre({}); setModeFiltre('examen'); setEcran('filtres'); }} />
      </div>
      <button className="ent-bandeau exam-bandeau" onClick={() => setEcran('examens')}>
        <b>🎓 Examens en ligne</b>
        <small>Examinateur : préparez votre examen et suivez-le en direct. Participant : entrez votre code.</small>
      </button>
      <button className="ent-bandeau" onClick={() => setEcran('defis')}>
        <b>🏆 Classement et défis</b>
        <small>Défi du jour {p.defis[jour] ? `fait (${p.defis[jour].ok}/${p.defis[jour].total})` : 'disponible'} · duel · classement{compte ? '' : ' (en ligne si un serveur est configuré)'}</small>
      </button>
      <button className="ent-bandeau" onClick={() => setEcran('profil')}>
        <b>👤 Profil professionnel</b>
        <small>{compte ? `Compte en ligne : ${compte.pseudo} (${compte.offre})` : 'Mode local : progression enregistrée dans votre coffre chiffré'} · distinctions · sauvegarde</small>
      </button>
      <p className="tiny muted" style={{ marginTop: 10 }}>{banqueFixe().length} questions vérifiées, plus des cas de calcul générés à volonté. Chaque question cite son texte, son article et sa page.</p>
    </div>
  );
}

function Filtres({ filtre, setFiltre, mode, setMode, onLancer }: {
  filtre: Filtre; setFiltre: (f: Filtre) => void; mode: 'apprentissage' | 'classique' | 'examen' | 'chrono'; setMode: (m: 'apprentissage' | 'classique' | 'examen' | 'chrono') => void; onLancer: (c: ConfigSession) => void;
}) {
  const bascule = <T,>(l: T[] | undefined, x: T) => (l?.includes(x) ? l.filter((y) => y !== x) : [...(l ?? []), x]);
  const n = compter(filtre);
  const vide = !n.fixes && !n.gabarits;
  const actif = !!(filtre.niveaux?.length || filtre.matieres?.length || filtre.regimes?.length || filtre.types?.length || filtre.generes === false);
  // Choix trop étroit : quel choix enlever, seul, pour retrouver des questions ?
  const sorties = vide ? ([
    ['le niveau', { ...filtre, niveaux: [] }], ['les matières', { ...filtre, matieres: [] }], ['le régime', { ...filtre, regimes: [] }], ['le type', { ...filtre, types: [] }],
    ['remettre les calculs générés', { ...filtre, generes: true }],
  ] as [string, Filtre][]).map(([l, f]) => ({ l, f, c: compter(f) })).filter((x) => x.c.fixes || x.c.modeles) : [];
  const MODES = [
    { v: 'apprentissage' as const, l: 'Apprentissage', d: '1 min 30 par question ; correction après chaque réponse ; question suivante après 40 s (bouton « Rester »). Série sans fin.' },
    { v: 'classique' as const, l: 'Quiz classique', d: '10 questions, 1 min 30 chacune, correction après chaque réponse.' },
    { v: 'examen' as const, l: 'Examen', d: '20 questions en 30 minutes, 1 min 30 chacune ; correction et note sur 20 à la fin.' },
    { v: 'chrono' as const, l: '10 questions en 15 min', d: '1 min 30 par question au plus ; correction à la fin.' },
  ];
  const lancer = () => {
    const titre = filtre.matieres?.length === 1 ? MATIERES[filtre.matieres[0]] : 'Quiz fiscal';
    const base = { filtre, titre };
    if (mode === 'apprentissage') onLancer({ ...base, mode, nombre: 20, auto: true, continu: true });
    if (mode === 'classique') onLancer({ ...base, mode, nombre: 10, auto: true });
    if (mode === 'examen') onLancer({ ...base, mode, titre: 'Examen – ' + titre, nombre: 20, limiteS: 30 * 60, differe: true });
    if (mode === 'chrono') onLancer({ ...base, mode, titre: '10 questions en 15 min', nombre: 10, limiteS: 15 * 60, differe: true });
  };
  return (
    <div className="card">
      <h3>Choisir les questions</h3>
      <h4>Niveau</h4>
      <div className="ent-niv">{NIVEAUX.map((nv) => <button key={nv.n} className={filtre.niveaux?.includes(nv.n) ? 'on' : ''} style={{ background: nv.c, opacity: !filtre.niveaux?.length || filtre.niveaux.includes(nv.n) ? 1 : 0.45 }} onClick={() => setFiltre({ ...filtre, niveaux: bascule<Niveau>(filtre.niveaux, nv.n) })}>{nv.l}</button>)}</div>
      {GROUPES.map((g) => (
        <div key={g.titre}><h4>{g.titre}</h4>{g.m.map((m) => <button key={m} className={'puce' + (filtre.matieres?.includes(m) ? ' on' : '')} onClick={() => setFiltre({ ...filtre, matieres: bascule(filtre.matieres, m) })}>{MATIERES[m]}</button>)}</div>
      ))}
      <h4>Régime</h4>
      {(['permanent', 'avant2026', '2026'] as Regime[]).map((r) => <button key={r} className={'puce' + (filtre.regimes?.includes(r) ? ' on' : '')} onClick={() => setFiltre({ ...filtre, regimes: bascule(filtre.regimes, r) })}>{NOM_REGIME[r]}</button>)}
      <h4>Type</h4>
      {([['qcm', 'QCM'], ['vraifaux', 'Vrai / Faux'], ['calcul', 'Calculs'], ['cas', 'Cas juridiques']] as [TypeQ, string][]).map(([t, l]) => {
        const c = compter({ ...filtre, types: [t] });
        const on = !!filtre.types?.includes(t);
        return <button key={t} className={'puce' + (on ? ' on' : '')} aria-pressed={on} disabled={!on && !c.fixes && !c.modeles} onClick={() => setFiltre({ ...filtre, types: bascule(filtre.types, t) })}>{l} <small>{c.fixes}{c.modeles ? ` + ${c.modeles} modèle${c.modeles > 1 ? 's' : ''}` : ''}</small></button>;
      })}
      <label className="row gap" style={{ marginTop: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={filtre.generes !== false} onChange={(e) => setFiltre({ ...filtre, generes: e.target.checked })} /> <span className="tiny">Inclure des cas de calcul générés (données nouvelles à chaque tirage)</span></label>
      {vide ? (
        <div className="alerte erreur" role="status">
          <b>Aucune question ne réunit tous ces choix.</b> {sorties.length ? 'Enlevez un choix :' : 'Enlevez plusieurs choix.'}
          <div>{sorties.map((s) => <button key={s.l} className="puce" onClick={() => setFiltre(s.f)}>{s.l}</button>)}</div>
        </div>
      ) : <p className="tiny muted">Rien de coché = tout. Disponibles : {n.fixes} question{n.fixes > 1 ? 's' : ''} vérifiée{n.fixes > 1 ? 's' : ''}{n.modeles ? ` et ${n.modeles} modèle${n.modeles > 1 ? 's' : ''} de calcul (données nouvelles à chaque fois)` : ''}.{!n.modeles && n.fixes < 20 ? ' La série s’arrête quand elles sont toutes passées.' : ''}</p>}
      {actif && <button className="btn small" onClick={() => setFiltre({})}>Tout effacer</button>}
      <h4>Mode</h4>
      {MODES.map((m) => (
        <label key={m.v} className="ent-etape" style={{ cursor: 'pointer' }}>
          <input type="radio" style={{ width: 'auto' }} checked={mode === m.v} onChange={() => setMode(m.v)} />
          <div><b>{m.l}</b><div className="tiny muted">{m.d}</div></div>
        </label>
      ))}
      <button className="btn primary" style={{ width: '100%', marginTop: 10 }} disabled={vide} onClick={lancer}>{vide ? 'Aucune question pour ce choix' : 'Commencer'}</button>
    </div>
  );
}

function DuelResultat({ duel }: { duel: { joueurs: string[]; scores: ResultatSession[] } }) {
  const tri = duel.scores.map((s, i) => ({ j: duel.joueurs[i], s })).sort((a, b) => b.s.bonnes - a.s.bonnes || a.s.dureeS - b.s.dureeS);
  return (
    <div className="card">
      <h3>Résultat du duel</h3>
      <table className="ent-tab"><thead><tr><th>Joueur</th><th>Bonnes</th><th>Durée</th></tr></thead>
        <tbody>{tri.map((x, k) => <tr key={k}><td>{k === 0 ? '🏆 ' : ''}{x.j}</td><td>{x.s.bonnes}/{x.s.total}</td><td>{Math.floor(x.s.dureeS / 60)} min {x.s.dureeS % 60} s</td></tr>)}</tbody></table>
      <p className="tiny muted">Départage : nombre de bonnes réponses, puis durée.</p>
    </div>
  );
}

function Defis({ p, compte, jour, onDefi, onDuel }: { p: Progression; compte: PF.CompteEnLigne | null; jour: string; onDefi: () => void; onDuel: (code: string, joueurs: string[]) => void }) {
  const [code, setCode] = useState(() => Math.random().toString(36).slice(2, 7).toUpperCase());
  const [j1, setJ1] = useState('Joueur 1');
  const [j2, setJ2] = useState('Joueur 2');
  const [periode, setPeriode] = useState<'semaine' | 'mois' | 'tout'>('semaine');
  const [lignes, setLignes] = useState<PF.LigneClassement[] | null>(null);
  const [scoresDuel, setScoresDuel] = useState<{ pseudo: string; bonnes: number; total: number; dureeS: number }[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!compte) return;
    PF.classement(compte, periode).then(setLignes).catch((e) => setErr(String(e.message ?? e)));
  }, [compte, periode]);
  const fait = p.defis[jour];
  return (
    <div>
      <div className="card">
        <h3>🎯 Défi du jour</h3>
        <p className="tiny">5 questions, identiques pour tous les utilisateurs aujourd’hui. Bonus de {BONUS_DEFI} points pour un sans-faute (une fois par jour).</p>
        {fait ? <Alerte niveau="ok">Défi fait aujourd’hui : {fait.ok}/{fait.total}. Revenez demain.</Alerte> : <button className="btn primary" onClick={onDefi}>Relever le défi</button>}
      </div>
      <div className="card">
        <h3>⚔️ Duel</h3>
        <p className="tiny">Mêmes 10 questions pour chaque joueur, grâce au code. Sur le même appareil, les joueurs jouent l’un après l’autre. À distance, chacun saisit le même code{compte ? ' et le score est envoyé à la plateforme' : ''}. Bonus de {BONUS_DUEL} points au gagnant en ligne.</p>
        <label className="tiny">Code du duel<input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></label>
        <div className="ent-duo">
          <label className="tiny" style={{ flex: 1 }}>Joueur 1<input value={j1} onChange={(e) => setJ1(e.target.value)} /></label>
          <label className="tiny" style={{ flex: 1 }}>Joueur 2 (même appareil)<input value={j2} onChange={(e) => setJ2(e.target.value)} placeholder="vide = à distance" /></label>
        </div>
        <div className="ent-duo">
          <button className="btn primary" disabled={!code.trim()} onClick={() => onDuel(code.trim(), [j1 || 'Joueur 1', ...(j2.trim() ? [j2.trim()] : [])])}>Lancer le duel</button>
          {compte && <button className="btn" onClick={() => PF.duelEtat(compte, code).then(setScoresDuel).catch((e) => setErr(String(e.message ?? e)))}>Voir les scores en ligne</button>}
        </div>
        {scoresDuel && (scoresDuel.length ? <table className="ent-tab"><tbody>{scoresDuel.map((s, k) => <tr key={k}><td>{s.pseudo}</td><td>{s.bonnes}/{s.total}</td><td>{s.dureeS} s</td></tr>)}</tbody></table> : <p className="tiny">Aucun score enregistré pour ce code.</p>)}
      </div>
      <div className="card">
        <h3>🏆 Classement</h3>
        {!compte ? <p className="tiny">Le classement entre utilisateurs nécessite un compte sur la plateforme en ligne (Profil professionnel). Hors ligne, votre progression reste dans votre coffre chiffré.</p> : (
          <>
            {(['semaine', 'mois', 'tout'] as const).map((x) => <button key={x} className={'puce' + (periode === x ? ' on' : '')} onClick={() => setPeriode(x)}>{x === 'tout' ? 'Depuis le début' : x === 'mois' ? 'Ce mois' : 'Cette semaine'}</button>)}
            {lignes && <table className="ent-tab"><thead><tr><th>#</th><th>Pseudonyme</th><th>Points</th></tr></thead><tbody>{lignes.map((l) => <tr key={l.rang} style={{ background: l.moi ? 'var(--ok-p)' : undefined }}><td>{l.rang}</td><td>{l.pseudo}{l.moi ? ' (vous)' : ''}</td><td>{fmt(l.points, 0)}</td></tr>)}</tbody></table>}
          </>
        )}
        {err && <Alerte niveau="erreur">{err}</Alerte>}
      </div>
    </div>
  );
}

function Profil({ p, compte, setCompte }: { p: Progression; compte: PF.CompteEnLigne | null; setCompte: (c: PF.CompteEnLigne | null) => void }) {
  const [url, setUrl] = useState(compte?.url ?? '');
  const [pseudo, setPseudo] = useState('');
  const [mdp, setMdp] = useState('');
  const [msg, setMsg] = useState<{ n: 'ok' | 'erreur' | 'info'; t: string } | null>(null);
  const [occupe, setOccupe] = useState(false);
  const act = async (f: () => Promise<void>) => { setOccupe(true); setMsg(null); try { await f(); } catch (e) { setMsg({ n: 'erreur', t: e instanceof Error ? e.message : String(e) }); } setOccupe(false); };
  const exporter = () => {
    const blob = new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'progression-entrainement.json'; a.click();
    URL.revokeObjectURL(a.href);
  };
  const d = distinctions(p);
  return (
    <div>
      <div className="card">
        <h3>👤 Profil professionnel</h3>
        <p className="tiny">{fmt(p.points, 0)} points – {niveauJoueur(p.points).nom}</p>
        <div className="ent-grille" style={{ gridTemplateColumns: 'repeat(3, 1fr)', textAlign: 'center', fontSize: '.76rem' }}>
          {d.map((x) => <div key={x.id} style={{ opacity: x.obtenue ? 1 : 0.45 }}>{x.icone}<br /><b>{x.nom}</b></div>)}
        </div>
        <div className="ent-duo"><button className="btn" onClick={exporter}>Exporter ma progression</button></div>
        <p className="tiny muted">La progression est enregistrée dans le coffre chiffré de votre profil sur cet appareil.</p>
      </div>
      <div className="card">
        <h3>🌐 Compte en ligne (facultatif)</h3>
        <p className="tiny">Pour le classement, les duels à distance et un compte commun téléphone + ordinateur, il faut la plateforme installée sur un hébergement PHP (dossier « plateforme » du paquet PHP). Sont transmis : pseudonyme, points et résultats de quiz. <b>Aucune donnée de contribuable n’est jamais envoyée.</b></p>
        {compte ? (
          <>
            <Alerte niveau="ok">Connecté : <b>{compte.pseudo}</b> – offre {compte.offre}{compte.expire ? ` (jusqu’au ${compte.expire})` : ''} – {compte.url}</Alerte>
            <div className="ent-duo">
              <button className="btn" disabled={occupe} onClick={() => act(async () => { const r = await PF.synchroniser(compte, p); setMsg({ n: 'ok', t: `Synchronisé : ${r.points} points sur la plateforme.` }); })}>Synchroniser</button>
              <button className="btn" disabled={occupe} onClick={() => act(async () => { const m = await PF.moi(compte); setCompte({ ...compte, offre: m.offre, expire: m.expire }); setMsg({ n: 'info', t: `Offre : ${m.offre}${m.expire ? ', jusqu’au ' + m.expire : ''}.` }); })}>Vérifier mon offre</button>
              <button className="btn danger" onClick={() => { setCompte(null); setMsg({ n: 'info', t: 'Déconnecté de la plateforme.' }); }}>Se déconnecter</button>
            </div>
          </>
        ) : (
          <>
            <label className="tiny">Adresse de la plateforme<input placeholder="https://votre-serveur/plateforme" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
            <label className="tiny">Pseudonyme<input value={pseudo} onChange={(e) => setPseudo(e.target.value)} autoComplete="username" /></label>
            <label className="tiny">Mot de passe (10 caractères au moins)<input type="password" value={mdp} onChange={(e) => setMdp(e.target.value)} autoComplete="current-password" /></label>
            <p className="tiny muted">Mot de passe oublié ? L’administrateur de la plateforme peut vous en donner un nouveau.</p>
            <div className="ent-duo">
              <button className="btn primary" disabled={occupe || !url || !pseudo || !mdp} onClick={() => act(async () => { const c = await PF.connecter(url, pseudo, mdp); setCompte(c); setMdp(''); setMsg({ n: 'ok', t: 'Connecté.' }); })}>Se connecter</button>
              <button className="btn" disabled={occupe || !url || !pseudo || mdp.length < 10} onClick={() => act(async () => { const c = await PF.inscrire(url, pseudo, mdp); setCompte(c); setMdp(''); setMsg({ n: 'ok', t: 'Compte créé (offre gratuite).' }); })}>Créer un compte</button>
            </div>
          </>
        )}
        {msg && <Alerte niveau={msg.n}>{msg.t}</Alerte>}
      </div>
    </div>
  );
}
