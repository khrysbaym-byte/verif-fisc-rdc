import { useState } from 'react';
import { noter, statistiques } from '../../engine/examen';
import { fmt, lireNombre } from '../../engine/num';
import { telecharger } from '../../ui/dialogue';
import { Alerte } from '../../ui/kit';
import type { Releve } from '../../pdf/resultats';
import { BlocEnvoi } from '../entrainement/EnvoiMail';
import type { SalleSauvee } from './salle';

const n1 = (x: number) => fmt(x, x % 1 ? 2 : 0);
/** Notes, statistiques, correction des réponses libres et relevés. Recalculé sur l'appareil de l'examinateur. */
export function Resultats({ d, noter: donner }: { d: SalleSauvee; noter: (pid: string, qid: string, points: number | undefined) => void }) {
  const [ouvert, setOuvert] = useState('');
  const [err, setErr] = useState('');
  const l = Object.values(d.participants).filter((p) => !p.exclu).map((p) => ({ p, n: noter(d.examen, p.pid, p.copie?.reponses ?? [], p.manuelles) })).sort((a, b) => b.n.sur20 - a.n.sur20);
  const rendues = l.filter((x) => x.p.copie), definitives = rendues.filter((x) => !x.n.attente), st = statistiques(definitives.map((x) => x.n)), stQ = statistiques(rendues.map((x) => x.n)).questions;
  if (!l.length) return <Alerte niveau="info">Pas encore de copie.</Alerte>;
  const etat = (x: (typeof l)[number]) => (!x.p.copie ? 'Pas de copie' : x.n.attente ? `Provisoire : ${x.n.attente} réponse(s) à noter` : x.p.copie.rendue ? 'Définitive' : 'Copie en cours');
  const lignes = l.map((x, i) => [String(i + 1), x.p.nom, x.p.matricule, x.p.copie ? n1(x.n.sur20) : '-', x.p.copie ? `${n1(x.n.points)} / ${n1(x.n.total)}` : '-', String(x.p.sorties), etat(x)]);
  const infos: [string, string][] = [['Date', new Date(d.ouverteLe).toLocaleString('fr-FR')], ['Participants', String(l.length)], ['Copies reçues', String(rendues.length)], ['Moyenne', definitives.length ? `${fmt(st.moyenne, 2)} / 20` : 'non établie'], ['Note la plus haute / la plus basse', definitives.length ? `${n1(st.max)} / ${n1(st.min)}` : '-'], ['Notes de 10 ou plus', `${st.admis} sur ${definitives.length}`]];
  const releve: Releve = { titre: 'Résultats : ' + d.examen.titre, infos, tableaux: [
    { titre: 'Notes', entetes: ['Rang', 'Nom', 'Matricule', 'Note / 20', 'Points', 'Sorties', 'État'], lignes },
    { titre: 'Questions, de la moins réussie à la mieux réussie', entetes: ['Question', 'Posée', 'Réussite'], lignes: stQ.map((q) => [q.q.enonce.slice(0, 220), String(q.posee), `${Math.round(q.reussite * 100)} %`]) }], note: 'Relevé établi sur l’appareil de l’examinateur.' };
  const fichier = async (type: 'pdf' | 'xlsx') => {
    setErr('');
    try {
      if (type === 'pdf') { const { relevePDF } = await import('../../pdf/resultats'); await telecharger('resultats-examen.pdf', relevePDF(releve)); return; }
      const { default: write } = await import('write-excel-file/browser');
      const f = (t: (string | number | null)[][]) => t.map((r) => r.map((value) => (value === null ? null : { value })));
      const blob = await write([
        { sheet: 'Notes', data: f([['Rang', 'Nom', 'Matricule', 'Note sur 20', 'Points', 'Total', 'Sorties d’écran', 'Secondes hors écran', 'État'], ...l.map((x, i) => [i + 1, x.p.nom, x.p.matricule, x.p.copie ? x.n.sur20 : null, x.p.copie ? x.n.points : null, x.n.total, x.p.sorties, x.p.horsS, etat(x)])]) },
        { sheet: 'Détail', data: f([['Nom', 'Matricule', 'Question', 'Réponse', 'Réponse attendue', 'Points', 'Sur', 'Temps (s)'], ...rendues.flatMap((x) => x.n.lignes.map((y, i) => [x.p.nom, x.p.matricule, y.q.enonce, y.lisible || 'aucune', y.attendu || null, y.points, y.q.points, x.p.copie!.temps[i] ?? null]))]) },
        { sheet: 'Questions', data: f([['Question', 'Posée', 'Réussite (%)'], ...stQ.map((q) => [q.q.enonce, q.posee, Math.round(q.reussite * 100)])]) },
      ] as never).toBlob();
      await telecharger('resultats-examen.xlsx', blob);
    } catch (e) { setErr('Fichier non créé : ' + (e as Error).message); }
  };
  return (
    <div>
      <div className="exam-chiffres clair"><div><b>{definitives.length ? fmt(st.moyenne, 2) : '–'}</b>moyenne / 20</div><div><b>{definitives.length ? n1(st.max) : '–'}</b>meilleure note</div><div><b>{st.admis}/{definitives.length}</b>à 10 ou plus</div></div>
      {l.map((x, i) => (
        <div key={x.p.pid} className="card exam-q">
          <button className="exam-q-t" aria-expanded={ouvert === x.p.pid} onClick={() => setOuvert(ouvert === x.p.pid ? '' : x.p.pid)}>
            <span className="ent-num">{i + 1}</span><span style={{ flex: 1 }}><b>{x.p.nom}</b><small>{x.p.matricule} – {etat(x)}</small></span>
            <b className="exam-n20" style={{ color: !x.p.copie ? 'var(--muted)' : x.n.sur20 >= 10 ? 'var(--ok)' : 'var(--err)' }}>{x.p.copie ? n1(x.n.sur20) : '–'}</b>
          </button>
          {ouvert === x.p.pid && x.p.copie && x.n.lignes.map((y, k) => (
            <div key={y.q.id} className="exam-rep">
              <div className="tiny muted">Question {k + 1}{x.p.copie!.temps[k] ? `, ${x.p.copie!.temps[k]} s` : ''}</div>
              <p className="pre-l"><b>{y.q.enonce}</b></p><p className="pre-l">{y.ok === true ? '✔ ' : y.ok === false ? '✘ ' : '✍️ '}{y.lisible || 'Sans réponse'}</p>
              {y.attendu && !y.ok && <p className="tiny">Attendu : <b>{y.attendu}</b></p>}
              <label className="row gap" style={{ alignItems: 'center' }}><span className="tiny">Points</span><input aria-label={`Points de ${x.p.nom}, question ${k + 1}`} inputMode="decimal" style={{ width: 80 }} key={String(x.p.manuelles[y.q.id])} defaultValue={y.points ?? ''} placeholder="à noter" onBlur={(e) => { const t = e.target.value.trim(); if (t === String(y.points ?? '')) return; const v = lireNombre(t); donner(x.p.pid, y.q.id, t && Number.isFinite(v) ? Math.min(y.q.points, Math.max(0, v)) : undefined); }} /><span className="tiny">sur {y.q.points}</span></label>
            </div>))}
        </div>))}
      {stQ.length > 0 && <div className="card"><h3>Questions les plus ratées</h3>{stQ.slice(0, 5).map((q) => <div key={q.q.id} style={{ margin: '10px 0' }}><div className="tiny">{q.q.enonce.slice(0, 140)}</div><div className="row gap" style={{ alignItems: 'center' }}><div className="ent-prog clair" style={{ flex: 1 }}><i style={{ width: `${Math.round(q.reussite * 100)}%`, background: q.reussite < 0.5 ? 'var(--err)' : 'var(--ok)' }} /></div><b className="tiny">{Math.round(q.reussite * 100)} %</b></div></div>)}</div>}
      <div className="ent-duo"><button className="btn" onClick={() => void fichier('xlsx')}>⬇ Excel</button><button className="btn" onClick={() => void fichier('pdf')}>⬇ PDF</button></div>
      {err && <Alerte niveau="erreur">{err}</Alerte>}
      <BlocEnvoi titre="Envoyer le relevé par mail" destinataire="Adresse mail du destinataire" objet={`Résultats – ${d.examen.titre}`} fichier="resultats-examen.pdf" releve={releve} lignes={[...infos.map(([a, b]) => `${a} : ${b}`), '', ...lignes.map((x) => `${x[0]}. ${x[1]} (${x[2]}) : ${x[3]} / 20`)]} />
    </div>
  );
}
