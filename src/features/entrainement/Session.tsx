import { useEffect, useRef, useState } from 'react';
import { fmt } from '../../engine/num';
import { rotationModeles, tirer, type Filtre } from '../../knowledge/quiz/tirage';
import { GABARITS, genererCas } from '../../knowledge/quiz/gabarits';
import { banqueFixe } from '../../knowledge/quiz/banque';
import { BoutonSon, mmss } from '../../ui/Chrono';
import { jouerFanfare } from '../../ui/son';
import { EnvoiMail } from './EnvoiMail';
import { alea } from '../../knowledge/quiz/alea';
import { intitule, type Question } from '../../knowledge/quiz/types';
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
  ids?: string[]; // questions précises (question du jour, à retravailler)
}
export interface ResultatSession { config: ConfigSession; total: number; bonnes: number; points: number; dureeS: number; reponses: { q: Question; ok: boolean; reponse: string }[]; /** Série continue arrêtée : tout le choix est passé. */ epuise?: boolean }

/** Série interrompue (changement d'onglet, application fermée) : tout ce qu'il faut pour la reprendre. */
export interface EnCours { config: ConfigSession; graine: number; lot: number; questions: Question[]; i: number; numero: number; reponses: ResultatSession['reponses']; debut: number }

/** Questions désignées par leur identifiant ; un cas généré est recréé à l'identique (gabarit, niveau, graine). */
export function questionsParId(ids: string[]): Question[] {
  const fixes = new Map(banqueFixe().map((q) => [q.id, q]));
  return ids.flatMap((id) => {
    if (fixes.has(id)) return [fixes.get(id)!];
    const m = /^g:(.+):([1-4]):(\d+)$/.exec(id);
    const g = m && GABARITS.find((x) => x.id === m[1]);
    return m && g ? [genererCas(g, Number(m[2]) as 1 | 2 | 3 | 4, Number(m[3]))] : [];
  });
}

/** Dossiers complets : uniquement des cas générés à plusieurs questions (base, impôt, pénalités, répartition…), un modèle différent à chaque fois. */
export function tirerDossiers(n: number, graine: number, filtre: Filtre, dejaVues: Iterable<string> = []): Question[] {
  const r = alea(graine);
  const candidats = GABARITS.flatMap((g) => g.niveaux.map((niveau) => ({ g, niveau }))).filter(({ g, niveau }) =>
    (!filtre.matieres?.length || filtre.matieres.includes(g.matiere)) && (!filtre.niveaux?.length || filtre.niveaux.includes(niveau)) &&
    [1, 2, 3].some((k) => genererCas(g, niveau, k).etapes?.length));
  const modeles = rotationModeles(r, candidats, dejaVues, []);
  const out: Question[] = [];
  for (let i = 0; i < 400 && out.length < n && candidats.length; i++) {
    const { g, niveau } = modeles.suivant();
    const q = genererCas(g, niveau, (r() * 2 ** 32) >>> 0);
    if (q.etapes?.length) out.push(q);
  }
  return out;
}

export function Session({ config, dejaVues, pointsDe, onReponse, onFin, onQuitter, reprise, onSauver }: {
  reprise?: EnCours; onSauver?: (e: EnCours) => void;
  config: ConfigSession; dejaVues: string[]; pointsDe: (q: Question) => number;
  onReponse: (q: Question, ok: boolean) => void; onFin: (r: ResultatSession) => void; onQuitter: () => void;
}) {
  const [graine] = useState(() => reprise?.graine ?? config.graine ?? (Date.now() >>> 0));
  const [lot, setLot] = useState(reprise?.lot ?? 0);
  const tirerLot = (n: number, posees: string[]) => {
    if (config.ids) return questionsParId(config.ids);
    const g = (graine + n * 7919) >>> 0;
    if (config.mode === 'dossier') return tirerDossiers(config.nombre, g, config.filtre, dejaVues);
    return tirer(config.filtre, config.continu ? 20 : config.nombre, g, dejaVues, { posees, continu: config.continu, commune: config.mode === 'defi' || config.mode === 'duel' });
  };
  const [questions, setQuestions] = useState<Question[]>(() => reprise?.questions ?? tirerLot(0, []));
  const prochain = useRef<Question[] | null>(null); // lot suivant de la série continue, tiré dès la dernière réponse
  const [i, setI] = useState(Math.min(reprise?.i ?? 0, Math.max(0, questions.length - 1)));
  const [numero, setNumero] = useState(reprise?.numero ?? 1); // rang affiché en mode continu
  const [reponses, setReponses] = useState<ResultatSession['reponses']>(reprise?.reponses ?? []);
  const [silences, setSilences] = useState(0); // questions d'affilée sans aucune réponse
  const debut = useRef(reprise?.debut ?? Date.now());
  const [maintenant, setMaintenant] = useState(Date.now());
  const fini = useRef(false);
  const derniers = useRef(reponses);

  const terminer = (reps = reponses, epuise = false) => {
    if (fini.current) return;
    fini.current = true;
    // Examen interrompu (temps écoulé ou abandon) : les questions restantes comptent comme sans réponse.
    if (config.differe) reps = [...reps, ...questions.slice(reps.length).map((x) => ({ q: x, ok: false, reponse: '' }))];
    const bonnes = reps.filter((x) => x.ok).length;
    onFin({ config, total: reps.length, bonnes, points: reps.filter((x) => x.ok).reduce((t, x) => t + pointsDe(x.q), 0), dureeS: Math.round((Date.now() - debut.current) / 1000), reponses: reps, epuise });
  };

  useEffect(() => {
    if (!config.limiteS) return;
    const t = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [config.limiteS]);
  const restant = config.limiteS ? Math.max(0, config.limiteS - Math.floor((maintenant - debut.current) / 1000)) : null;
  useEffect(() => { if (restant === 0 || (reprise && reprise.i >= reprise.questions.length)) terminer(reponses, !!config.continu && restant !== 0); });

  if (!questions.length) return (
    <div className="card"><p>Aucune question ne correspond à ce choix. Élargissez les filtres.</p><button className="btn" onClick={onQuitter}>Retour</button></div>
  );
  const q = questions[i];
  const total = config.continu ? 0 : questions.length; // 0 = série continue
  const suivante = () => {
    if (config.continu) {
      setNumero((n) => n + 1);
      if (i + 1 < questions.length) setI(i + 1);
      else {
        const l = prochain.current ?? tirerLot(lot + 1, derniers.current.map((x) => x.q.id));
        prochain.current = null;
        if (l.length) { setQuestions(l); setLot(lot + 1); setI(0); } else terminer(derniers.current, true);
      }
      return;
    }
    if (i + 1 >= questions.length) terminer(derniers.current); else setI(i + 1);
  };
  let serieEnCours = 0;
  for (let k = reponses.length - 1; k >= 0 && reponses[k].ok; k--) serieEnCours++;
  return (
    <div>
      <div className="row between wrap gap" style={{ margin: '8px 0' }}>
        <h2 className="h2" style={{ margin: 0 }}>{config.titre}{config.joueur ? ` – ${config.joueur}` : ''}</h2>
        <div className="row gap">
          {restant !== null && <span className="badge ent-chrono">⏱ {mmss(restant)}</span>}
          {!config.differe && serieEnCours >= 2 && <span key={serieEnCours} className="badge q-serie">🔥 {serieEnCours} d’affilée</span>}
          {config.differe ? <span className="badge">{reponses.length} répondue(s)</span> : <span className="badge">{reponses.filter((x) => x.ok).length} / {reponses.length}</span>}
          <BoutonSon />
          <button className="btn small" onClick={() => (reponses.length ? terminer() : onQuitter())}>{config.continu ? 'Arrêter' : 'Abandonner'}</button>
        </div>
      </div>
      <QuestionCarte key={q.id + ':' + i + ':' + lot} q={q} rang={config.continu ? numero : i + 1} total={total} differe={config.differe} auto={config.auto && silences < 2}
        onRepondu={(ok, reponse) => { const r2 = [...reponses, { q, ok, reponse }]; derniers.current = r2; setReponses(r2); setSilences(reponse === '' ? silences + 1 : 0); onReponse(q, ok);
          const bout = !!config.continu && i + 1 >= questions.length;
          if (bout) {
            const l = prochain.current = tirerLot(lot + 1, r2.map((x) => x.q.id));
            // Plus rien à poser : la reprise mènera au résultat.
            onSauver?.({ config, graine, lot: lot + 1, questions: l, i: 0, numero: numero + 1, reponses: r2, debut: debut.current });
          } else onSauver?.({ config, graine, lot, questions, i: i + 1, numero: numero + 1, reponses: r2, debut: debut.current });
        }}
        onSuivante={suivante} />
    </div>
  );
}

/** Une ligne du résultat : de quoi reconnaître la question. */
export function abrege(q: Question): string {
  const t = [q.titre, intitule(q)].filter(Boolean).join(' – ');
  return t.length > 140 ? t.slice(0, 140).replace(/\s+\S*$/, '') + ' …' : t;
}

export function Bilan({ r, onRejouer, onAccueil, rejouer = 'Nouvelle série', onElargir, note: remarque }: { r: ResultatSession; onRejouer?: () => void; rejouer?: string; onElargir?: () => void; note?: string; onAccueil: () => void }) {
  const note = r.total ? (20 * r.bonnes) / r.total : 0;
  const [ouvert, setOuvert] = useState<number | null>(null);
  const parfait = r.total >= 3 && r.bonnes === r.total;
  useEffect(() => { if (parfait) jouerFanfare(); }, [parfait]);
  const examen = r.config.mode === 'examen' || r.config.mode === 'chrono';
  return (
    <div className="card">
      {parfait && <Confettis />}
      <h2 className="h2">Résultat – {r.config.titre}{r.config.joueur ? ` (${r.config.joueur})` : ''}</h2>
      <div className="row gap wrap" style={{ alignItems: 'center' }}>
        <div style={{ fontSize: '2.2rem', fontWeight: 700, color: note >= 10 ? 'var(--ok)' : 'var(--err)' }}>{fmt(note, 1)}<span className="muted" style={{ fontSize: '1rem' }}>/20</span></div>
        <div className="tiny">{r.bonnes} bonne(s) réponse(s) sur {r.total}<br />Durée : {Math.floor(r.dureeS / 60)} min {r.dureeS % 60} s<br />+{r.points} points</div>
      </div>
      {(remarque || r.epuise) && <div className="alerte info">{remarque ?? 'Vous avez fait toutes les questions de ce choix.'}</div>}
      <h3>Détail</h3>
      {r.reponses.map((x, k) => (
        <div key={k} className="ent-etape">
          <span className="ent-num" style={{ background: x.ok ? 'var(--ok)' : 'var(--err)' }}>{x.ok ? '✔' : '✘'}</span>
          <div style={{ flex: 1 }}>
            <div className="tiny">{abrege(x.q)}</div>
            <button className="btn link small" onClick={() => setOuvert(ouvert === k ? null : k)}>{ouvert === k ? 'Masquer la correction' : 'Voir la correction'}</button>
            {ouvert === k && (
              <div>
                <BadgesQ q={x.q} />
                {x.q.faits && <><p>{x.q.faits}</p><p>{x.q.probleme}</p></>}<p><b>{x.q.enonce}</b></p>
                {x.q.choix && <p>Bonne réponse : <b>{x.q.choix[x.q.bonne!]}</b>{x.reponse === '' ? <> – sans réponse</> : x.q.type !== 'calcul' && Number(x.reponse) !== x.q.bonne ? <> – votre choix : {x.q.choix[Number(x.reponse)]}</> : null}</p>}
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
      {examen && <EnvoiMail r={r} />}
      <div className="ent-duo">
        {onRejouer && <button className="btn" onClick={onRejouer}>{rejouer}</button>}
        {r.epuise && onElargir && <button className="btn" onClick={onElargir}>Élargir le choix</button>}
        <button className="btn primary" onClick={onAccueil}>Retour à l’accueil</button>
      </div>
    </div>
  );
}

/** Confettis d'un sans-faute (décoratif ; masqué si l'appareil demande moins d'animations). */
function Confettis() {
  const C = ['#e63946', '#e5a54f', '#4fa7a3', '#457b9d', '#5e4b8b', '#2a9d8f'];
  return (
    <div className="confettis" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: C[i % C.length], animationDelay: `${(i % 9) * 0.12}s`, animationDuration: `${1.8 + (i % 5) * 0.3}s` }} />)}
    </div>
  );
}
