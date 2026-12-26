import { useState } from 'react';
import { NOM_AFFICHAGE } from '../../engine/examen';
import { mmss } from '../../ui/Chrono';
import { confirmer } from '../../ui/dialogue';
import { Alerte, Tabs } from '../../ui/kit';
import { lienExamen } from './identite';
import type { SalleExaminateur } from './salle';
import { ajouterBots, quitterSalle, useEcranAllume, useObs } from './session';
import { Resultats } from './Resultats';

const PHASES = { salle: 'Salle ouverte', cours: 'Épreuve en cours', pause: 'En pause', clos: 'Examen clos' } as const;

/** Salle en direct, côté examinateur. */
export function SalleVue({ s, essai, onRetour }: { s: SalleExaminateur; essai: boolean; onRetour: () => void }) {
  useObs(s);
  const [vue, setVue] = useState<'direct' | 'notes'>('direct');
  const [msg, setMsg] = useState(''), [info, setInfo] = useState(''), [secours, setSecours] = useState('');
  const d = s.d, ps = s.actifs(), lien = lienExamen(d.code), nb = d.examen.nombre > 0 ? Math.min(d.examen.nombre, d.examen.questions.length) : d.examen.questions.length;
  useEcranAllume(d.phase !== 'clos');
  const dire = (t: string) => { setInfo(t); window.setTimeout(() => setInfo(''), 3500); };
  const copier = async (t: string, quoi: string) => { try { await navigator.clipboard.writeText(t); dire(quoi + ' copié.'); } catch { dire('Copie refusée par le navigateur : sélectionnez le texte à la main.'); } };
  const inviter = async () => { const t = `Examen « ${d.examen.titre} ». Ouvrez ce lien : ${lien}\nCode : ${d.code}`; if (navigator.share) { try { await navigator.share({ title: d.examen.titre, text: t }); } catch { /* annulé */ } } else void copier(t, 'Invitation'); };
  const rendues = ps.filter((p) => p.copie?.rendue).length, aNoter = ps.filter((p) => p.copie?.rendue && s.noteDe(p).attente > 0).length;
  const fermer = async () => {
    if (d.phase !== 'clos' && !(await confirmer('L’examen n’est pas clos. Quitter le suivi ? Les participants continuent, leurs copies vous attendront. Vous pourrez rouvrir la salle.', 'Quitter', false))) return;
    quitterSalle(false); onRetour();
  };
  return (
    <div>
      <div className={'exam-tete ' + d.phase}>
        <div className="row between gap"><span className="exam-direct">{d.phase === 'clos' ? '■' : <i />} {essai ? 'SALLE D’ESSAI' : 'EN DIRECT'} – {PHASES[d.phase]}</span>{(d.phase === 'cours' || d.phase === 'pause') && <b className="exam-temps">{mmss(s.resteS)}</b>}</div>
        <h2>{d.examen.titre}</h2>
        <div className="exam-chiffres"><div><b>{ps.filter((p) => s.enLigne(p)).length}</b>en ligne</div><div><b>{ps.length}</b>inscrits</div><div><b>{rendues}</b>copies rendues</div></div>
      </div>
      {!essai && s.reseau !== 'connecte' && <Alerte niveau="alerte">{s.reseau === 'connexion' ? 'Connexion aux relais…' : 'Réseau coupé. L’épreuve continue chez les participants ; leurs copies arriveront au retour du réseau.'}</Alerte>}
      {info && <Alerte niveau="ok">{info}</Alerte>}

      {!essai && d.phase !== 'clos' && <div className="card exam-invite">
        <h3>Inviter les participants</h3>
        <div className="exam-code-grand">{d.code}</div>
        <div className="tiny exam-lien">{lien}</div>
        <div className="ent-duo"><button className="btn primary" onClick={() => void inviter()}>📤 Partager</button><button className="btn" onClick={() => void copier(lien, 'Lien')}>Copier le lien</button></div>
      </div>}
      {essai && d.phase === 'salle' && <Alerte niveau="info">Tout se passe sur cet appareil. <button className="btn small" onClick={() => void ajouterBots(3)}>+ 3 participants d’essai</button></Alerte>}

      <div className="exam-cmd">
        {d.phase === 'salle' && <button className="btn primary exam-go" disabled={!ps.length} onClick={() => void s.lancer()}>▶ Lancer l’épreuve pour tous</button>}
        {d.phase === 'cours' && <button className="btn" onClick={() => void s.pause()}>⏸ Pause</button>}
        {d.phase === 'pause' && <button className="btn primary" onClick={() => void s.reprise()}>▶ Reprendre</button>}
        {(d.phase === 'cours' || d.phase === 'pause') && <>{[1, 5, 10].map((m) => <button key={m} className="btn" onClick={() => { void s.ajouter(m); dire(`+${m} min pour tous.`); }}>+{m} min</button>)}</>}
        {d.phase !== 'clos' && <button className="btn danger" onClick={async () => { if (await confirmer(d.phase === 'salle' ? 'Annuler et clore cet examen ?' : 'Clore l’examen ? Les copies sont ramassées tout de suite.', 'Clore')) { await s.clore(); setVue('notes'); } }}>■ Clore</button>}
      </div>

      <Tabs value={vue} onChange={setVue} tabs={[{ v: 'direct', l: '👥 Participants' }, { v: 'notes', l: `📊 Notes${aNoter ? ` (${aNoter} à noter)` : ''}` }]} />
      {vue === 'direct' && <>
        {!ps.length && <div className="card exam-centre"><div className="exam-attente"><i /><i /><i /></div><p>{d.phase === 'salle' ? 'En attente des premiers participants…' : 'Aucun participant.'}</p></div>}
        {ps.map((p) => {
          const on = s.enLigne(p), fini = p.copie?.rendue;
          return <div key={p.pid} className="exam-part">
            <span className={'pastille ' + (on ? 'on' : 'off')} title={on ? 'En ligne' : 'Hors ligne'} />
            <div style={{ flex: 1, minWidth: 0 }}><b>{p.nom}</b> <span className="tiny muted">{p.matricule}</span>
              {d.phase !== 'salle' && <div className="ent-prog clair"><i style={{ width: `${fini ? 100 : (100 * p.i) / nb}%`, background: fini ? 'var(--ok)' : 'var(--pri2)' }} /></div>}
              <div className="tiny muted">{fini ? `Copie rendue${p.copie!.tardive ? ', reçue après la clôture' : ''}` : d.phase === 'salle' ? (on ? 'Prêt' : 'A quitté la salle') : p.aSujet ? `Question ${Math.min(p.i + 1, nb)} sur ${nb}` : 'Sujet en cours d’envoi'}{!on && !fini && d.phase !== 'salle' ? ', hors ligne' : ''}</div></div>
            {p.sorties > 0 && <span className="puce o" title="A quitté l’écran de l’examen">👁 {p.sorties} sortie{p.sorties > 1 ? 's' : ''}{p.horsS ? `, ${p.horsS} s` : ''}</span>}
            {d.phase !== 'clos' && <button className="btn small" aria-label={`Retirer ${p.nom}`} onClick={async () => { if (await confirmer(`Retirer ${p.nom} de l’examen ?`, 'Retirer')) void s.exclure(p.pid); }}>✕</button>}
          </div>;
        })}
        {d.phase !== 'clos' && <form className="card row gap" onSubmit={(e) => { e.preventDefault(); if (!msg.trim()) return; void s.message(msg); setMsg(''); dire('Message envoyé à tous.'); }}><input aria-label="Message à tous" placeholder="Message à tous" value={msg} onChange={(e) => setMsg(e.target.value)} /><button className="btn primary">Envoyer</button></form>}
      </>}
      {vue === 'notes' && <Resultats d={d} noter={(a, b, c) => s.noterLibre(a, b, c)} />}

      {d.phase === 'clos' && !essai && <>
        {d.examen.affichage === 'publication' && (d.publie ? <Alerte niveau="ok">Notes publiées. Elles partent à chaque participant en ligne.</Alerte> : <button className="btn primary" style={{ width: '100%' }} onClick={() => void s.publier()}>📢 Publier les notes</button>)}
        <p className="tiny muted">Affichage des notes : {NOM_AFFICHAGE[d.examen.affichage].toLowerCase()}. Gardez la salle ouverte tant que des copies ou des notes doivent encore circuler.</p>
      </>}
      {!essai && <details className="card"><summary>Importer une copie de secours</summary><p className="tiny">Collez le code (VFC…) reçu par mail ou messagerie.</p><textarea rows={3} aria-label="Code de la copie" value={secours} onChange={(e) => setSecours(e.target.value)} /><button className="btn" onClick={async () => { const ok = await s.importerCopie(secours); dire(ok ? 'Copie importée.' : 'Code refusé : illisible, déjà importé ou d’un autre examen.'); if (ok) setSecours(''); }}>Importer</button></details>}
      <div className="row gap wrap" style={{ marginTop: 12 }}>
        <button className="btn" onClick={() => void fermer()}>← Quitter la salle</button>
        {d.phase === 'clos' && !essai && <button className="btn" onClick={async () => { if (await confirmer('Fermer définitivement la salle en ligne ? Les participants ne pourront plus y recevoir leur note. Vos résultats restent dans « Mes examens ».', 'Fermer la salle')) { quitterSalle(true); onRetour(); } }}>Fermer la salle en ligne</button>}
      </div>
    </div>
  );
}
