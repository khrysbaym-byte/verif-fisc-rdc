import { useState } from 'react';
import type { QuestionExamen } from '../../engine/examen';
import { estPrete, type QuestionLue, type ResultatLecture } from '../../engine/importQuestions';
import { norm } from '../../knowledge/recherche';
import { ACCEPTE, depuisColle, lireFichierQuestions, modeleExcel, modeleWord, PDF_POSSIBLE } from '../../state/lireDocument';
import { mmss } from '../../ui/Chrono';
import { confirmer, telecharger } from '../../ui/dialogue';
import { Alerte, ChoixFichier } from '../../ui/kit';
import { EditQuestion, Nombre, Temps, TYPES } from './Editeur';

interface Ligne extends QuestionLue { garde: boolean; touche: boolean }
const cle = (q: QuestionExamen) => norm(q.enonce).replace(/[^a-z0-9]+/g, ' ').trim() + '|' + (q.choix ?? []).map((c) => norm(c).trim()).join('|');

/** Questions prises dans un document de l'examinateur : choix du fichier, vérification, puis ajout. */
export function ImportQuestions({ deja, onAjouter, onRetour }: { deja: QuestionExamen[]; onAjouter: (l: QuestionExamen[]) => void; onRetour: () => void }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [colle, setColle] = useState('');
  const [lu, setLu] = useState<(Omit<ResultatLecture, 'questions'> & { nom: string }) | null>(null), [liste, setListe] = useState<Ligne[]>([]);
  const [ouverte, setOuverte] = useState(''), [aFaire, setAFaire] = useState(false), [s, setS] = useState(90), [pts, setPts] = useState(1);

  const recevoir = (r: ResultatLecture, nom: string) => {
    if (!r.questions.length) { setErr('Aucune question trouvée. Numérotez vos questions (1., 2., 3.) et vos choix (A., B., C.), ou partez d’un modèle.'); return; }
    const pris = new Set(deja.map(cle));
    setListe(r.questions.map((x) => { const doublon = x.doublon || pris.has(cle(x.q)); return { ...x, doublon, garde: !doublon, touche: false }; }));
    setLu({ nom, nonLues: r.nonLues, avertissements: r.avertissements }); setOuverte(''); setAFaire(false); window.scrollTo(0, 0);
  };
  const lire = async (f: () => ResultatLecture | Promise<ResultatLecture>, nom: string) => {
    setErr(''); setBusy(true);
    try { recevoir(await f(), nom); } catch (e) { setErr((e as Error).message || 'Lecture impossible.'); }
    setBusy(false);
  };
  const maj = (id: string, c: Partial<QuestionExamen>) => setListe((l) => l.map((x) => (x.q.id === id ? { ...x, touche: true, q: { ...x.q, ...c } } : x)));

  if (!lu) return (
    <div>
      <button className="btn small" onClick={onRetour}>← Retour aux questions</button>
      <h3 className="h2">Importer mes questions</h3>
      {err && <Alerte niveau="erreur">{err}</Alerte>}
      <div className="card">
        <label className="btn primary" style={{ width: '100%' }}>{busy ? 'Lecture du document…' : '📂 Choisir mon fichier'}<ChoixFichier accept={ACCEPTE} onFichiers={([f]) => void lire(() => lireFichierQuestions(f), f.name)} /></label>
        <p className="tiny muted" style={{ marginBottom: 0 }}>Word (.docx), Excel (.xlsx), CSV, texte{PDF_POSSIBLE ? ' ou PDF' : ''}. Le document est lu sur cet appareil : il n’est envoyé nulle part.</p>
      </div>
      <details className="card"><summary>Coller du texte</summary>
        <textarea rows={7} aria-label="Texte à lire" placeholder={'1. Votre question ?\nA. Premier choix\nB. Deuxième choix\nRéponse : A'} value={colle} onChange={(e) => setColle(e.target.value)} />
        <button className="btn" disabled={!colle.trim() || busy} onClick={() => void lire(() => depuisColle(colle), 'Texte collé')}>Lire ce texte</button></details>
      <div className="card"><h3>Modèles à remplir</h3><div className="ent-duo">
        <button className="btn" onClick={() => void telecharger('modele-questions.docx', modeleWord()).catch(() => setErr('Enregistrement impossible.'))}>⬇ Modèle Word</button>
        <button className="btn" onClick={async () => { try { await telecharger('modele-questions.xlsx', await modeleExcel()); } catch { setErr('Enregistrement impossible.'); } }}>⬇ Modèle Excel</button></div></div>
      <details className="card"><summary>Comment écrire mes questions</summary><ul className="pts">
        <li>Question : « 1. », « 1) » ou « Question 1 : ».</li><li>Choix : « A. », « a) », ou une puce. Huit au plus.</li>
        <li>Bonne réponse : « Réponse : B », un astérisque (*), le seul choix en gras ou surligné dans Word, ou un corrigé à la fin (« 1-B, 2-C »).</li>
        <li>Calcul : « Réponse : 160 000 ». Vrai ou faux : « Réponse : Vrai ».</li><li>Facultatif : « Points : 2 », « Temps : 1 min 30 », « Explication : … ».</li></ul></details>
    </div>
  );

  const gardees = liste.filter((x) => x.garde), incomplet = (x: Ligne) => !estPrete(x.q), nb = liste.filter(incomplet).length;
  const visibles = aFaire ? liste.filter((x) => incomplet(x) || x.q.id === ouverte) : liste;
  const restent = gardees.filter(incomplet).length;
  return (
    <div>
      <button className="btn small" onClick={async () => { if (await confirmer('Abandonner cette lecture ? Rien ne sera ajouté à l’examen.', 'Abandonner')) { setLu(null); setListe([]); } }}>← Autre fichier</button>
      <h3 className="h2">Vérifiez avant d’ajouter</h3><p className="tiny muted" style={{ overflowWrap: 'anywhere' }}>{lu.nom}</p>
      <div className="exam-chiffres"><div><b>{liste.length}</b>trouvées</div><div><b>{liste.length - nb}</b>prêtes</div><div><b>{nb}</b>à compléter</div></div>
      {nb > 0 && <Alerte niveau="alerte">Le document ne donne pas de réponse sûre pour {nb} question(s). L’application ne la devine pas : complétez-les ici ou plus tard. <button className="btn link small" style={{ minHeight: 0, padding: 0 }} onClick={() => setAFaire(!aFaire)}>{aFaire ? 'Tout voir' : 'Voir seulement celles-là'}</button></Alerte>}
      {lu.avertissements.map((a) => <Alerte key={a} niveau="alerte">{a}</Alerte>)}
      {lu.nonLues.length > 0 && <details className="card"><summary>{lu.nonLues.length} ligne(s) laissée(s) de côté</summary><p className="tiny muted">Titres, consignes ou lignes non comprises. Si une question s’y trouve, ajoutez-la à la main.</p><ul className="pts tiny">{lu.nonLues.slice(0, 200).map((l, i) => <li key={i} style={{ overflowWrap: 'anywhere' }}>{l}</li>)}</ul></details>}
      <details className="card"><summary>Donner le même temps et les mêmes points</summary><div className="grid"><Temps l="Temps par question" s={s} onS={setS} /><Nombre l="Points par question" v={pts} onV={setPts} max={100} /></div>
        <button className="btn" onClick={() => setListe(liste.map((x) => ({ ...x, q: { ...x.q, secondes: x.tempsLu ? x.q.secondes : s, points: x.pointsLus ? x.q.points : pts } })))}>Appliquer</button><p className="tiny muted">Les temps et points écrits dans le document sont gardés.</p></details>
      {visibles.map((x) => { const n = liste.indexOf(x) + 1, inc = incomplet(x), q = x.q; return (
        <div key={q.id + (x.garde ? '' : 'n')} className="card exam-q" style={x.garde ? undefined : { opacity: 0.6 }}>
          <div className="row gap" style={{ alignItems: 'center' }}><input type="checkbox" aria-label={`Garder la question ${n}`} style={{ width: 22, minHeight: 0, flex: 'none' }} checked={x.garde} onChange={(e) => setListe(liste.map((y) => (y === x ? { ...y, garde: e.target.checked } : y)))} />
            <button className="exam-q-t" aria-expanded={ouverte === q.id} onClick={() => setOuverte(ouverte === q.id ? '' : q.id)}><span className="ent-num">{n}</span><span style={{ minWidth: 0 }}><b style={{ overflowWrap: 'anywhere' }}>{q.enonce.slice(0, 160) || 'Énoncé à écrire'}{q.enonce.length > 160 ? '…' : ''}</b>
              <small>{TYPES[q.type].i} {TYPES[q.type].l} – {mmss(q.secondes)} – {q.points} pt{q.points > 1 ? 's' : ''}</small>
              {!inc && <small>{q.choix ? '✔ ' + q.choix[q.bonne!] : q.type === 'calcul' ? '✔ ' + q.reponse!.toLocaleString('fr-FR', { maximumFractionDigits: 6 }) : 'Notée par vous'}</small>}</span></button></div>
          <div className="row gap wrap">{inc && <span className="puce o">À compléter</span>}{x.doublon && <span className="puce o">Déjà présente</span>}</div>
          {((inc && !x.touche ? x.manque : []).concat(x.touche ? [] : x.avis)).map((m) => <p key={m} className="tiny" style={{ margin: '4px 0' }}>⚠️ {m}</p>)}
          {ouverte === q.id && <EditQuestion q={q} maj={(c) => maj(q.id, c)} />}
        </div>); })}
      <div className="exam-bas"><button className="btn primary" disabled={!gardees.length} onClick={() => onAjouter(gardees.map((x) => x.q))}>✔ Ajouter {gardees.length > 1 ? `les ${gardees.length} questions` : 'la question'}</button></div>
      {restent > 0 && <p className="tiny muted">{restent} question(s) à compléter seront ajoutées telles quelles : l’examen ne pourra pas être validé avant.</p>}
    </div>
  );
}
