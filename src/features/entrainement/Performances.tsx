import { useState } from 'react';
import { fmt } from '../../engine/num';
import { MATIERES, NIVEAUX, type Matiere, type Niveau } from '../../knowledge/quiz/types';
import { courbe, distinctions, niveauJoueur, NIVEAUX_JOUEUR, NOM_MODE, pointsFaibles, serie, type Progression } from '../progression';

function Courbe({ p, pas }: { p: Progression; pas: 'jour' | 'semaine' | 'mois' }) {
  const c = courbe(p, pas, 8);
  const W = 340, H = 170, x0 = 34, x1 = 312, y0 = 20, y1 = 140;
  const maxP = Math.max(100, ...c.map((d) => d.points));
  const echelle = Math.ceil(maxP / 100) * 100;
  const xs = (i: number) => x0 + ((x1 - x0) * i) / Math.max(1, c.length - 1);
  const yp = (v: number) => y1 - ((y1 - y0) * v) / echelle;
  const yn = (v: number) => y1 - ((y1 - y0) * v) / 20;
  const ptsP = c.map((d, i) => `${xs(i)},${yp(d.points)}`).join(' ');
  const notes = c.map((d, i) => (d.note === null ? null : `${xs(i)},${yn(d.note)}`)).filter(Boolean).join(' ');
  const lib = (k: string) => (pas === 'mois' ? k.slice(5, 7) + '/' + k.slice(2, 4) : k.slice(8, 10) + '/' + k.slice(5, 7));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Courbe des points cumulés et de la note moyenne">
      {[0, 0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1={x0} x2={x1} y1={y1 - (y1 - y0) * f} y2={y1 - (y1 - y0) * f} stroke="var(--line)" />)}
      {[0, 0.5, 1].map((f) => <text key={f} x={2} y={y1 - (y1 - y0) * f + 3} fontSize="9" fill="var(--muted)">{fmt(echelle * f, 0)}</text>)}
      {[0, 10, 20].map((v) => <text key={v} x={x1 + 6} y={yn(v) + 3} fontSize="9" fill="var(--warn-t)">{v}</text>)}
      <text x={x1 + 2} y={12} fontSize="8" fill="var(--warn-t)">/20</text>
      {c.map((d, i) => <text key={d.periode} x={xs(i) - 10} y={H - 8} fontSize="8" fill="var(--muted)">{lib(d.periode)}</text>)}
      <polyline fill="none" stroke="var(--nuit)" strokeWidth="2.5" points={ptsP} />
      {c.map((d, i) => <circle key={i} cx={xs(i)} cy={yp(d.points)} r="3" fill="var(--nuit)" />)}
      {notes && <polyline fill="none" stroke="var(--orange)" strokeWidth="2" strokeDasharray="5 3" points={notes} />}
    </svg>
  );
}

export function Performances({ p, onTravailler }: { p: Progression; onTravailler: (m: Matiere, n: Niveau) => void }) {
  const [pas, setPas] = useState<'jour' | 'semaine' | 'mois'>('semaine');
  const nj = niveauJoueur(p.points);
  const matieres = (Object.keys(p.stats) as Matiere[]).sort((a, b) => MATIERES[a].localeCompare(MATIERES[b]));
  const faibles = pointsFaibles(p).slice(0, 6);
  const d = distinctions(p);
  return (
    <div>
      <div className="card">
        <h3>Progression des scores</h3>
        {(['jour', 'semaine', 'mois'] as const).map((x) => <button key={x} className={'puce' + (pas === x ? ' on' : '')} onClick={() => setPas(x)}>{x[0].toUpperCase() + x.slice(1)}</button>)}
        <Courbe p={p} pas={pas} />
        <div className="tiny"><span style={{ color: 'var(--nuit)' }}>━</span> points cumulés &nbsp; <span style={{ color: 'var(--orange)' }}>┅</span> note moyenne (échelle /20, à droite)</div>
        <div className="ent-prog clair" style={{ marginTop: 8 }}><i style={{ width: `${nj.avance * 100}%` }} /></div>
        <div className="tiny">{p.points} points – {nj.nom}{nj.suivant ? ` : il en manque ${nj.manque} pour « ${nj.suivant.nom} »` : ' (niveau maximal)'}</div>
      </div>

      <div className="card">
        <h3>Réussite par matière et par niveau</h3>
        {matieres.length === 0 ? <p className="muted">Aucune réponse enregistrée pour l’instant.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table className="ent-tab" style={{ textAlign: 'center' }}>
              <thead><tr><th style={{ textAlign: 'left' }}>Matière</th>{NIVEAUX.map((n) => <th key={n.n}>{n.l.slice(0, 5)}.</th>)}</tr></thead>
              <tbody>{matieres.map((m) => (
                <tr key={m}><td style={{ textAlign: 'left' }}>{MATIERES[m]}</td>{NIVEAUX.map((n) => {
                  const s = p.stats[m]?.[n.n];
                  if (!s || !s.total) return <td key={n.n}>–</td>;
                  const t = s.ok / s.total;
                  return <td key={n.n} style={{ background: t < 0.5 ? 'var(--err-p)' : t < 0.7 ? 'var(--warn-p)' : undefined }}>{fmt(t * 100, 0)} %<div className="tiny muted">{s.ok}/{s.total}</div></td>;
                })}</tr>
              ))}</tbody>
            </table>
            <p className="tiny muted">– = pas encore tenté</p>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Carte de mes connaissances</h3>
        <p className="tiny muted">Chaque case est une matière à un niveau donné. Touchez une case pour vous y entraîner.</p>
        <div className="carte-c" role="grid">
          <span />{NIVEAUX.map((n) => <b key={n.n} className="tiny">{n.l.slice(0, 5)}.</b>)}
          {(Object.keys(MATIERES) as Matiere[]).map((m) => [
            <span key={m} className="tiny m">{MATIERES[m]}</span>,
            ...NIVEAUX.map((n) => {
              const s = p.stats[m]?.[n.n];
              const t = s?.total ? s.ok / s.total : null;
              return <button key={m + n.n} className={t === null ? '' : t < 0.5 ? 'bas' : t < 0.8 ? 'moyen' : 'haut'} title={`${MATIERES[m]}, ${n.l} : ${t === null ? 'pas encore tenté' : `${s!.ok} sur ${s!.total}`}`} onClick={() => onTravailler(m, n.n)}>{t === null ? '·' : fmt(t * 100, 0)}</button>;
            }),
          ])}
        </div>
        <p className="tiny muted">Pourcentage de bonnes réponses : <span className="carte-l bas" /> moins de 50 · <span className="carte-l moyen" /> 50 à 79 · <span className="carte-l haut" /> 80 et plus · <b>·</b> pas encore tenté</p>
      </div>

      <div className="card">
        <h3>Historique</h3>
        {p.historique.length === 0 ? <p className="muted">Aucune série terminée.</p> : (
          <table className="ent-tab"><thead><tr><th>Date</th><th>Activité</th><th>Résultat</th><th>Points</th></tr></thead>
            <tbody>{p.historique.slice(0, 15).map((s, k) => (
              <tr key={k}><td>{new Date(s.date).toLocaleDateString('fr-FR')}</td><td>{NOM_MODE[s.mode]}<div className="tiny muted">{s.titre}</div></td><td>{s.note20 !== undefined ? `${fmt(s.note20, 1)}/20` : `${s.bonnes}/${s.total}`}</td><td>+{s.points}</td></tr>
            ))}</tbody></table>
        )}
        <p className="tiny">🔥 Série : <b>{serie(p)} jour(s)</b> d’affilée</p>
      </div>

      <div className="card" style={{ borderColor: faibles.length ? 'var(--err-l)' : undefined }}>
        <h3>À retravailler</h3>
        {faibles.length === 0 ? <p className="muted tiny">Aucun point faible détecté (au moins 3 réponses avec moins de 60 % de réussite).</p> : faibles.map((f) => (
          <div key={f.matiere + f.niveau} className="ent-etape">
            <span className="ent-num" style={{ background: f.taux < 0.4 ? 'var(--err)' : 'var(--warn)' }}>!</span>
            <div style={{ flex: 1 }}><b>{MATIERES[f.matiere]}, {NIVEAUX[f.niveau - 1].l.toLowerCase()}</b> ({fmt(f.taux * 100, 0)} % sur {f.total})</div>
            <button className="btn small" onClick={() => onTravailler(f.matiere, f.niveau)}>S’entraîner</button>
          </div>
        ))}
      </div>

      <div className="card">
        <h3>Niveaux</h3>
        <table className="ent-tab"><tbody>{NIVEAUX_JOUEUR.map((n, k) => (
          <tr key={n.nom} style={{ background: k === nj.index ? 'var(--ok-p)' : undefined }}><td>{k === nj.index ? <b>{n.nom} (actuel)</b> : n.nom}</td><td>{n.max === Infinity ? `plus de ${fmt(n.min - 1, 0)}` : `${fmt(n.min, 0)} à ${fmt(n.max, 0)}`}{p.points > n.max ? ' ✔' : ''}</td></tr>
        ))}</tbody></table>
        <h3>Distinctions</h3>
        <div className="ent-grille" style={{ gridTemplateColumns: 'repeat(3, 1fr)', textAlign: 'center', fontSize: '.76rem' }}>
          {d.map((x) => <div key={x.id} style={{ opacity: x.obtenue ? 1 : 0.45 }}>{x.icone}<br /><b>{x.nom}</b><br /><span className="muted">{x.obtenue ? 'obtenue' : `${fmt(x.avance * 100, 0)} %`}</span></div>)}
        </div>
        <p className="tiny muted">Récompenses pédagogiques internes (au moins 20 réponses et 80 % de réussite) : ce ne sont pas des titres professionnels officiels.</p>
      </div>
    </div>
  );
}
