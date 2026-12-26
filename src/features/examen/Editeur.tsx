import { useMemo, useState } from 'react';
import { controler, depuisBanque, dureeSujet, NOM_AFFICHAGE, nouvelId, nouvelleQuestion, sujetPour, type Affichage, type Examen, type QuestionExamen, type TypeQE } from '../../engine/examen';
import { intitule, MATIERES, NIVEAUX, type Matiere, type Niveau } from '../../knowledge/quiz/types';
import { filtrerFixe, tirer } from '../../knowledge/quiz/tirage';
import { norm } from '../../knowledge/recherche';
import { lireNombre } from '../../engine/num';
import { mmss } from '../../ui/Chrono';
import { Alerte, ChampNombre, Tabs } from '../../ui/kit';
import { ImportQuestions } from './ImportQuestions';
import { EcranQuestion } from './Participant';

export const TYPES: Record<TypeQE, { l: string; i: string }> = { qcm: { l: 'QCM', i: '🔘' }, vraifaux: { l: 'Vrai / Faux', i: '⚖️' }, calcul: { l: 'Calcul', i: '🧮' }, libre: { l: 'Réponse libre', i: '✍️' } };
type Vue = 'reglages' | 'questions' | 'banque' | 'apercu';

export function Editeur({ ex, onMaj, onRetour, onCommencer }: { ex: Examen; onMaj: (e: Examen) => void; onRetour: () => void; onCommencer: (essai: boolean) => void }) {
  const [vue, setVue] = useState<Vue>(ex.titre ? 'questions' : 'reglages');
  const [ouverte, setOuverte] = useState('');
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [importe, setImporte] = useState(false), [ajoutees, setAjoutees] = useState(0);
  // Toute modification d'un examen validé le repasse en brouillon.
  const maj = (c: Partial<Examen>) => { setErreurs([]); onMaj({ ...ex, etat: 'brouillon', ...c, maj: new Date().toISOString() }); };
  const majQ = (id: string, c: Partial<QuestionExamen>) => maj({ questions: ex.questions.map((q) => (q.id === id ? { ...q, ...c } : q)) });
  const ajouter = (t: TypeQE) => { const q = nouvelleQuestion(t); maj({ questions: [...ex.questions, q] }); setOuverte(q.id); };
  const deplacer = (i: number, d: number) => { const l = [...ex.questions]; const [q] = l.splice(i, 1); l.splice(i + d, 0, q); maj({ questions: l }); };
  const valider = () => { const e = controler(ex); setErreurs(e); if (!e.length) onMaj({ ...ex, etat: 'valide', maj: new Date().toISOString() }); };
  const pts = ex.questions.reduce((s, q) => s + (q.points || 0), 0), libres = ex.questions.filter((q) => q.type === 'libre').length;
  if (importe) return <ImportQuestions deja={ex.questions} onRetour={() => setImporte(false)} onAjouter={(l) => { maj({ questions: [...ex.questions, ...l] }); setAjoutees(l.length); setImporte(false); setVue('questions'); window.scrollTo(0, 0); }} />;
  return (
    <div>
      <div className="row gap between"><button className="btn small" onClick={onRetour}>← Mes examens</button><span className={'st ' + (ex.etat === 'valide' ? 'ok' : 'warn')}>{ex.etat === 'valide' ? 'Validé' : 'Brouillon, enregistré'}</span></div>
      <h2 className="h2">{ex.titre || 'Nouvel examen'}</h2>
      <div className="exam-chiffres"><div><b>{ex.nombre > 0 ? `${ex.nombre} / ${ex.questions.length}` : ex.questions.length}</b>questions</div><div><b>{pts}</b>points</div><div><b>{mmss(dureeSujet(ex))}</b>durée</div></div>
      <Tabs value={vue} onChange={setVue} tabs={[{ v: 'reglages', l: '⚙️ Réglages' }, { v: 'questions', l: `📝 Questions (${ex.questions.length})` }, { v: 'banque', l: '🏛️ Banque' }, { v: 'apercu', l: '👁️ Aperçu' }]} />

      {vue === 'reglages' && <Reglages ex={ex} maj={maj} />}
      {vue === 'questions' && <>
        <button className="ent-action fort" style={{ width: '100%', marginBottom: 12 }} onClick={() => { setAjoutees(0); setImporte(true); }}><span>📂</span><b>Importer mes questions</b><small>depuis un fichier Word, Excel, PDF ou texte</small></button>
        {ajoutees > 0 && <Alerte niveau="ok">{ajoutees} question(s) ajoutée(s).</Alerte>}
        {ex.questions.map((q, i) => (
          <div key={q.id} className="card exam-q">
            <button className="exam-q-t" aria-expanded={ouverte === q.id} onClick={() => setOuverte(ouverte === q.id ? '' : q.id)}><span className="ent-num">{i + 1}</span><span><b>{q.enonce.slice(0, 110) || 'Énoncé à écrire'}{q.enonce.length > 110 ? '…' : ''}</b><small>{TYPES[q.type].i} {TYPES[q.type].l} – {mmss(q.secondes || 0)} – {q.points} pt{q.points > 1 ? 's' : ''}{q.origine === 'banque' ? ' – banque' : ''}</small></span></button>
            {ouverte === q.id && <EditQuestion q={q} maj={(c) => majQ(q.id, c)} />}
            {ouverte === q.id && <div className="row gap wrap">
              <button className="btn small" disabled={!i} onClick={() => deplacer(i, -1)}>↑ Monter</button><button className="btn small" disabled={i === ex.questions.length - 1} onClick={() => deplacer(i, 1)}>↓ Descendre</button>
              <button className="btn small" onClick={() => { const l = [...ex.questions]; l.splice(i + 1, 0, { ...structuredClone(q), id: nouvelId() }); maj({ questions: l }); }}>⧉ Dupliquer</button>
              <button className="btn small danger" onClick={() => maj({ questions: ex.questions.filter((x) => x.id !== q.id) })}>Retirer</button></div>}
          </div>
        ))}
        <h4>Ou écrire une question</h4>
        <div className="ent-actions">{(Object.keys(TYPES) as TypeQE[]).map((t) => <button key={t} className="ent-action" onClick={() => ajouter(t)}><span>{TYPES[t].i}</span><b>{TYPES[t].l}</b><small>{t === 'libre' ? 'notée par vous' : 'correction automatique'}</small></button>)}</div>
      </>}
      {vue === 'banque' && <Banque ex={ex} onAjouter={(l) => maj({ questions: [...ex.questions, ...l] })} />}
      {vue === 'apercu' && <Apercu ex={ex} />}

      {libres > 0 && vue === 'questions' && <p className="tiny muted">{libres} réponse(s) libre(s) : la note d’une copie part quand vous les avez notées.</p>}
      {erreurs.length > 0 && <Alerte niveau="erreur"><b>À corriger avant de valider :</b><ul className="pts">{erreurs.slice(0, 12).map((e) => <li key={e}>{e}</li>)}</ul></Alerte>}
      <div className="exam-bas">
        {ex.etat !== 'valide' ? <button className="btn primary" onClick={valider}>✔ Valider mes questions</button> : <><button className="btn" onClick={() => onCommencer(true)}>🧪 Salle d’essai</button><button className="btn primary exam-go" onClick={() => onCommencer(false)}>▶ Commencer</button></>}
      </div>
      {ex.etat === 'valide' && <p className="tiny muted">« Commencer » ouvre la salle en ligne et donne le lien à partager. « Salle d’essai » la fait tourner sur cet appareil seulement, avec des participants simulés.</p>}
    </div>
  );
}

export function Nombre({ l, v, onV, max = 9999, hint }: { l: string; v: number; onV: (n: number) => void; max?: number; hint?: string }) {
  const [t, setT] = useState(String(v).replace('.', ','));
  return <label className="field"><span className="lbl">{l}</span><input inputMode="decimal" value={t} onFocus={(e) => e.target.select()} onChange={(e) => { setT(e.target.value); const n = lireNombre(e.target.value); if (Number.isFinite(n) && n >= 0) onV(Math.min(max, n)); }} onBlur={() => setT(String(v).replace('.', ','))} />{hint && <span className="hint">{hint}</span>}</label>;
}
export function Temps({ l, s, onS }: { l: string; s: number; onS: (s: number) => void }) {
  const m = Math.floor(s / 60);
  return <div className="field"><span className="lbl">{l}</span><div className="row gap" style={{ alignItems: 'center' }}><input aria-label={l + ' – minutes'} inputMode="numeric" value={m} onFocus={(e) => e.target.select()} onChange={(e) => onS(Math.min(600, Number(e.target.value.replace(/\D/g, ''))) * 60 + (s % 60))} /><span className="tiny">min</span><input aria-label={l + ' – secondes'} inputMode="numeric" value={s % 60} onFocus={(e) => e.target.select()} onChange={(e) => onS(m * 60 + Math.min(59, Number(e.target.value.replace(/\D/g, ''))))} /><span className="tiny">s</span></div></div>;
}
const Coche = ({ l, v, onV }: { l: string; v: boolean; onV: (b: boolean) => void }) => <label className="row gap" style={{ alignItems: 'center', margin: '8px 0' }}><input type="checkbox" style={{ width: 'auto', minHeight: 0 }} checked={v} onChange={(e) => onV(e.target.checked)} /><span>{l}</span></label>;

export function EditQuestion({ q, maj }: { q: QuestionExamen; maj: (c: Partial<QuestionExamen>) => void }) {
  const ch = q.choix ?? [];
  return (
    <div>
      <label className="field"><span className="lbl">Énoncé</span><textarea rows={3} value={q.enonce} onChange={(e) => maj({ enonce: e.target.value })} /></label>
      {q.choix && <><div className="lbl" style={{ marginTop: 8 }}>{q.type === 'qcm' ? 'Choix : cochez la bonne réponse' : 'Bonne réponse'}</div>
        {ch.map((c, i) => <div key={i} className="row gap" style={{ alignItems: 'center', margin: '6px 0' }}>
          <input type="radio" name={'b' + q.id} aria-label={`Bonne réponse : choix ${i + 1}`} style={{ width: 22, minHeight: 0, flex: 'none' }} checked={q.bonne === i} onChange={() => maj({ bonne: i })} />
          {q.type === 'qcm' ? <input aria-label={`Choix ${i + 1}`} placeholder={`Choix ${i + 1}`} value={c} onChange={(e) => maj({ choix: ch.map((x, k) => (k === i ? e.target.value : x)) })} /> : <span>{c}</span>}
          {q.type === 'qcm' && ch.length > 2 && <button className="btn small" aria-label={`Retirer le choix ${i + 1}`} onClick={() => maj({ choix: ch.filter((_, k) => k !== i), bonne: (q.bonne ?? 0) > i ? q.bonne! - 1 : q.bonne === i ? undefined : q.bonne })}>✕</button>}
        </div>)}
        {q.type === 'qcm' && ch.length < 6 && <button className="btn small" onClick={() => maj({ choix: [...ch, ''] })}>+ Choix</button>}</>}
      {q.type === 'calcul' && <div className="grid">
        <label className="field"><span className="lbl">Réponse attendue</span><ChampNombre value={q.reponse} onChange={(n) => maj({ reponse: n })} /></label>
        <Nombre l="Écart accepté (±)" v={q.tolerance ?? 1} onV={(n) => maj({ tolerance: n })} max={1e12} /></div>}
      <div className="grid"><Temps l="Temps pour répondre" s={q.secondes} onS={(s) => maj({ secondes: s })} /><Nombre l="Points" v={q.points} onV={(n) => maj({ points: n })} max={100} /></div>
      <label className="field"><span className="lbl">Explication montrée après la clôture (facultatif)</span><textarea rows={2} value={q.correction ?? ''} onChange={(e) => maj({ correction: e.target.value })} /></label>
    </div>
  );
}

function Reglages({ ex, maj }: { ex: Examen; maj: (c: Partial<Examen>) => void }) {
  const auto = dureeSujet({ ...ex, dureeS: 0 });
  const [memeS, setMemeS] = useState(90), [memeP, setMemeP] = useState(1);
  return (
    <>
      <div className="card">
        <label className="field"><span className="lbl">Titre de l’examen</span><input value={ex.titre} placeholder="Ex. : TVA, session de janvier" onChange={(e) => maj({ titre: e.target.value })} /></label>
        <label className="field"><span className="lbl">Consignes aux participants</span><textarea rows={3} value={ex.consigne} onChange={(e) => maj({ consigne: e.target.value })} /></label>
      </div>
      <div className="card"><h3>Temps</h3>
        <Coche l={`Durée totale = somme des temps des questions (${mmss(auto)})`} v={!ex.dureeS} onV={(b) => maj({ dureeS: b ? 0 : Math.max(60, auto) })} />
        {ex.dureeS > 0 && <Temps l="Durée totale" s={ex.dureeS} onS={(s) => maj({ dureeS: Math.max(1, s) })} />}
        <div className="grid">
          <label className="field"><span className="lbl">Ouverture (facultatif)</span><input type="datetime-local" value={ex.du} onChange={(e) => maj({ du: e.target.value })} /></label>
          <label className="field"><span className="lbl">Clôture automatique (facultatif)</span><input type="datetime-local" value={ex.au} onChange={(e) => maj({ au: e.target.value })} /></label>
        </div>
        <Coche l="Accepter les retardataires (ils ont le temps qui reste)" v={ex.retard} onV={(b) => maj({ retard: b })} />
      </div>
      <div className="card"><h3>Questions</h3>
        <Nombre l="Questions posées à chaque participant" v={ex.nombre} onV={(n) => maj({ nombre: Math.round(n) })} max={500} hint={`0 = les ${ex.questions.length} questions. Sinon, chacun reçoit son propre tirage au hasard.`} />
        <Coche l="Mélanger l’ordre des questions" v={ex.melange} onV={(b) => maj({ melange: b })} />
        <Coche l="Mélanger l’ordre des choix" v={ex.melangeChoix} onV={(b) => maj({ melangeChoix: b })} />
        {ex.questions.length > 1 && <details><summary>Donner le même temps et les mêmes points à toutes les questions</summary><div className="grid"><Temps l="Temps par question" s={memeS} onS={setMemeS} /><Nombre l="Points par question" v={memeP} onV={setMemeP} max={100} /></div><button className="btn" onClick={() => maj({ questions: ex.questions.map((q) => ({ ...q, secondes: memeS, points: memeP })) })}>Appliquer aux {ex.questions.length} questions</button></details>}
      </div>
      <div className="card"><h3>Notes</h3>
        <div className="lbl">Quand les participants voient-ils leur note ?</div>
        {(Object.keys(NOM_AFFICHAGE) as Affichage[]).map((a) => <label key={a} className="row gap" style={{ alignItems: 'center', margin: '8px 0' }}><input type="radio" name="aff" style={{ width: 'auto', minHeight: 0 }} checked={ex.affichage === a} onChange={() => maj({ affichage: a })} /><span>{NOM_AFFICHAGE[a]}</span></label>)}
        <Coche l="Montrer aussi le corrigé, une fois l’examen clos" v={ex.corriges} onV={(b) => maj({ corriges: b })} />
      </div>
    </>
  );
}

function Banque({ ex, onAjouter }: { ex: Examen; onAjouter: (l: QuestionExamen[]) => void }) {
  const [m, setM] = useState<Matiere | ''>(''), [n, setN] = useState<Niveau | 0>(0), [mot, setMot] = useState(''), [nb, setNb] = useState(10), [max, setMax] = useState(20), [msg, setMsg] = useState('');
  const f = useMemo(() => ({ matieres: m ? [m] : undefined, niveaux: n ? [n] : undefined }), [m, n]);
  const pris = useMemo(() => new Set(ex.questions.map((q) => q.enonce)), [ex.questions]);
  const liste = useMemo(() => filtrerFixe(f).filter((q) => !q.etapes?.length && norm([q.titre, q.faits, q.probleme, q.enonce].join(' ')).includes(norm(mot.trim()))), [f, mot]);
  const hasard = () => {
    const vus = new Set(pris), l: QuestionExamen[] = [];
    for (const q of tirer(f, nb * 6)) { const x = depuisBanque(q); if (x && !vus.has(x.enonce) && l.length < nb) { vus.add(x.enonce); l.push(x); } }
    onAjouter(l); setMsg(l.length ? `${l.length} question(s) ajoutée(s).` : 'Aucune nouvelle question pour ce choix.');
  };
  return (
    <div>
      <div className="grid">
        <label className="field"><span className="lbl">Matière</span><select value={m} onChange={(e) => setM(e.target.value as Matiere)}><option value="">Toutes</option>{(Object.keys(MATIERES) as Matiere[]).map((k) => <option key={k} value={k}>{MATIERES[k]}</option>)}</select></label>
        <label className="field"><span className="lbl">Niveau</span><select value={n} onChange={(e) => setN(Number(e.target.value) as Niveau)}><option value={0}>Tous</option>{NIVEAUX.map((x) => <option key={x.n} value={x.n}>{x.l}</option>)}</select></label>
        <Nombre l="Nombre au hasard" v={nb} onV={(x) => setNb(Math.max(1, Math.round(x)))} max={100} />
      </div>
      <button className="btn primary" onClick={hasard}>🎲 Ajouter {nb} question(s) au hasard</button>
      {msg && <Alerte niveau="ok">{msg}</Alerte>}
      <input className="search" style={{ marginTop: 12 }} placeholder="Chercher dans la banque" value={mot} onChange={(e) => setMot(e.target.value)} />
      <p className="tiny muted">{liste.length} question(s) vérifiée(s), avec leur article. Temps et points restent modifiables.</p>
      {liste.slice(0, max).map((q) => { const x = depuisBanque(q)!; const deja = pris.has(x.enonce); return (
        <div key={q.id} className="bib-d" style={{ cursor: 'default' }}><span style={{ flex: 1 }}><b>{intitule(q)}</b><small>{MATIERES[q.matiere]}, {NIVEAUX[q.niveau - 1].l}. {q.fiche.texte}{q.fiche.article ? `, art. ${q.fiche.article}` : ''}</small></span><button className="btn small" disabled={deja} onClick={() => onAjouter([x])}>{deja ? '✔' : '+ Ajouter'}</button></div>); })}
      {liste.length > max && <button className="btn" onClick={() => setMax(max + 30)}>Voir plus</button>}
    </div>
  );
}

function Apercu({ ex }: { ex: Examen }) {
  const [graine, setGraine] = useState(1), [i, setI] = useState(0), [v, setV] = useState('');
  const s = useMemo(() => sujetPour(ex, 'apercu' + graine), [ex, graine]);
  if (!s.length) return <Alerte niveau="info">Ajoutez des questions pour voir l’aperçu.</Alerte>;
  const k = Math.min(i, s.length - 1);
  return <div><Alerte niveau="info">Voici ce que voit un participant. <button className="btn link small" style={{ minHeight: 0, padding: 0 }} onClick={() => { setGraine(graine + 1); setI(0); setV(''); }}>Voir un autre participant</button></Alerte>
    <EcranQuestion key={graine + ':' + k} q={s[k]} rang={k + 1} total={s.length} reste={s[k].secondes} valeur={v} onValeur={setV} onValider={() => { setV(''); setI(k + 1 >= s.length ? 0 : k + 1); }} /></div>;
}
