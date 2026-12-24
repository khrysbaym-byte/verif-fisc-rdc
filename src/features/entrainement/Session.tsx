import { useEffect, useMemo, useRef, useState } from 'react';
import { fmt } from '../../engine/num';
import { tirer, type Filtre } from '../../knowledge/quiz/tirage';
import { GABARITS, genererCas } from '../../knowledge/quiz/gabarits';
import { alea } from '../../knowledge/quiz/alea';
import type { Question } from '../../knowledge/quiz/types';
import type { Mode } from '../progression';
import { QuestionCarte, TableFormule, FicheRef, BadgesQ } from './QuestionCarte';

export interface ConfigSession {
  mode: Mode;
  titre: string;
  filtre: Filtre;
  nombre: number;
  graine?: number;
  limiteS?: number; // durée maximale (examen, chrono)
  differe?: boolean; // correction à la fin seulement
  auto?: boolean; // compte à rebours de 40 s après « Vérifier »
  continu?: boolean; // apprentissage : série sans fin (bouton Arrêter)
  joueur?: string; // duel local
}
export interface ResultatSession { config: ConfigSession; total: number; bonnes: number; points: number; dureeS: number; reponses: { q: Question; ok: boolean; reponse: string }[] }

/** Dossiers complets : uniquement des cas générés à plusieurs questions (base, impôt, pénalités, répartition…). */
export function tirerDossiers(n: number, graine: number, filtre: Filtre): Question[] {
  const r = alea(graine);
  const candidats = GABARITS.flatMap((g) => g.niveaux.map((niv) => ({ g, niv }))).filter(({ g, niv }) =>
    (!filtre.matieres?.length || filtre.matieres.includes(g.matiere)) && (!filtre.niveaux?.length || filtre.niveaux.includes(niv)));
  const out: Question[] = [];
  for (let i = 0; i < 400 && out.length < n && candidats.length; i++) {
    const { g, niv } = candidats[Math.floor(r() * candidats.length)];
    const q = genererCas(g, niv, (r() * 2 ** 32) >>> 0);
    if (q.etapes?.length) out.push(q);
  }
  return out;
}

export function Session({ config, dejaVues, pointsDe, onReponse, onFin, onQuitter }: {
  config: ConfigSession; dejaVues: Set<string>; pointsDe: (q: Question) => number;
  onReponse: (q: Question, ok: boolean) => void; onFin: (r: ResultatSession) => void; onQuitter: () => void;
}) {
  const [graine] = useState(() => config.graine ?? (Date.now() >>> 0));
  const [lot, setLot] = useState(0);
  const questions = useMemo(() => {
    const g = (graine + lot * 7919) >>> 0;
    return config.mode === 'dossier' ? tirerDossiers(config.nombre, g, config.filtre) : tirer(config.filtre, config.continu ? 20 : config.nombre, g, dejaVues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graine, lot]);
  const [i, setI] = useState(0);
  const [numero, setNumero] = useState(1); // rang affiché en mode continu
  const [reponses, setReponses] = useState<ResultatSession['reponses']>([]);
  const debut = useRef(Date.now());
  const [maintenant, setMaintenant] = useState(Date.now());
  const fini = useRef(false);

  const terminer = (reps = reponses) => {
    if (fini.current) return;
    fini.current = true;
    const bonnes = reps.filter((x) => x.ok).length;
    onFin({ config, total: reps.length, bonnes, points: reps.filter((x) => x.ok).reduce((t, x) => t + pointsDe(x.q), 0), dureeS: Math.round((Date.now() - debut.current) / 1000), reponses: reps });
  };

  useEffect(() => {
    if (!config.limiteS) return;
    const t = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [config.limiteS]);
  const restant = config.limiteS ? Math.max(0, config.limiteS - Math.floor((maintenant - debut.current) / 1000)) : null;
  useEffect(() => { if (restant === 0) terminer(); });

  if (!questions.length) return (
    <div className="card"><p>Aucune question ne correspond à ce choix. Élargissez les filtres.</p><button className="btn" onClick={onQuitter}>Retour</button></div>
  );
  const q = questions[i];
  const total = config.continu ? 0 : questions.length; // 0 = série continue
  const suivante = () => {
    if (config.continu) {
      setNumero((n) => n + 1);
      if (i + 1 >= questions.length) { setLot((x) => x + 1); setI(0); } else setI(i + 1);
      return;
    }
    if (i + 1 >= questions.length) terminer(); else setI(i + 1);
  };
  return (
    <div>
      <div className="row between wrap gap" style={{ margin: '8px 0' }}>
        <h2 className="h2" style={{ margin: 0 }}>{config.titre}{config.joueur ? ` – ${config.joueur}` : ''}</h2>
        <div className="row gap">
          {restant !== null && <span className="badge ent-chrono">⏱ {String(Math.floor(restant / 60)).padStart(2, '0')}:{String(restant % 60).padStart(2, '0')}</span>}
          <span className="badge">{reponses.filter((x) => x.ok).length} / {reponses.length}</span>
          <button className="btn small" onClick={() => (reponses.length ? terminer() : onQuitter())}>{config.continu ? 'Arrêter' : 'Abandonner'}</button>
        </div>
      </div>
      <QuestionCarte key={q.id + ':' + i + ':' + lot} q={q} rang={config.continu ? numero : i + 1} total={total} differe={config.differe} auto={config.auto}
        onRepondu={(ok, reponse) => { const r2 = [...reponses, { q, ok, reponse }]; setReponses(r2); onReponse(q, ok); }}
        onSuivante={suivante} />
    </div>
  );
}

export function Bilan({ r, onRejouer, onAccueil }: { r: ResultatSession; onRejouer?: () => void; onAccueil: () => void }) {
  const note = r.total ? (20 * r.bonnes) / r.total : 0;
  const [ouvert, setOuvert] = useState<number | null>(null);
  return (
    <div className="card">
      <h2 className="h2">Résultat – {r.config.titre}{r.config.joueur ? ` (${r.config.joueur})` : ''}</h2>
      <div className="row gap wrap" style={{ alignItems: 'center' }}>
        <div style={{ fontSize: '2.2rem', fontWeight: 700, color: note >= 10 ? 'var(--ok)' : 'var(--err)' }}>{fmt(note, 1)}<span className="muted" style={{ fontSize: '1rem' }}>/20</span></div>
        <div className="tiny">{r.bonnes} bonne(s) réponse(s) sur {r.total}<br />Durée : {Math.floor(r.dureeS / 60)} min {r.dureeS % 60} s<br />+{r.points} points</div>
      </div>
      <h3>Détail</h3>
      {r.reponses.map((x, k) => (
        <div key={k} className="ent-etape">
          <span className="ent-num" style={{ background: x.ok ? 'var(--ok)' : 'var(--err)' }}>{x.ok ? '✔' : '✘'}</span>
          <div style={{ flex: 1 }}>
            <div className="tiny">{x.q.titre ?? x.q.enonce.slice(0, 110)}{!x.q.titre && x.q.enonce.length > 110 ? '…' : ''}</div>
            <button className="btn link small" onClick={() => setOuvert(ouvert === k ? null : k)}>{ouvert === k ? 'Masquer la correction' : 'Voir la correction'}</button>
            {ouvert === k && (
              <div>
                <BadgesQ q={x.q} />
                <p><b>{x.q.enonce}</b></p>
                {x.q.choix && <p>Bonne réponse : <b>{x.q.choix[x.q.bonne!]}</b>{x.q.type !== 'calcul' && x.reponse !== '' && Number(x.reponse) !== x.q.bonne ? <> – votre choix : {x.q.choix[Number(x.reponse)]}</> : null}</p>}
                {x.q.reponse !== undefined && <p>Réponse attendue : <b className="mono">{fmt(x.q.reponse, 2)}</b> – votre réponse : {x.reponse || '—'}</p>}
                {x.q.etapes?.map((e, j) => <div key={j}><b>Étape {j + 1} :</b> {e.question} → <span className="mono">{fmt(e.reponse, 2)}</span>{e.formule && <TableFormule f={e.formule} />}<ol className="pts">{e.correction.map((c, z) => <li key={z}>{c}</li>)}</ol></div>)}
                {x.q.formule && <TableFormule f={x.q.formule} />}
                <ol className="pts">{x.q.correction.map((c, z) => <li key={z}>{c}</li>)}</ol>
                <FicheRef q={x.q} />
              </div>
            )}
          </div>
        </div>
      ))}
      <div className="ent-duo">
        {onRejouer && <button className="btn" onClick={onRejouer}>Nouvelle série</button>}
        <button className="btn primary" onClick={onAccueil}>Retour à l’accueil</button>
      </div>
    </div>
  );
}
