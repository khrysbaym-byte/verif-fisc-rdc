import { Entete } from '../../ui/decor/Entete';
import { Filigrane } from '../../ui/decor/Marque';
import { useTheme } from '../../ui/decor/theme';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fmt } from '../../engine/num';
import type { QuestionSujet } from '../../engine/examen';
import { Anneau, BoutonSon, mmss } from '../../ui/Chrono';
import { jouerFanfare, jouerSignal, preparerSon, signalPour, SEUIL_SON } from '../../ui/son';
import { confirmer, HoteDialogue } from '../../ui/dialogue';
import { Alerte } from '../../ui/kit';
import { BlocEnvoi } from '../entrainement/EnvoiMail';
import { partagerFichier } from '../entrainement/envoi';
import { codeValide, grouper, nettoyer } from './identite';
import { ClientParticipant, type NoteRecue } from './salle';
import { useEcranAllume, useObs } from './session';
import { DoubleRelais, RESEAU_POSSIBLE } from './transport';

const LETTRES = 'ABCDEFGHIJ';

/** Question telle que la voit un participant ; sert aussi à l'aperçu de l'examinateur. */
export function EcranQuestion({ q, rang, total, reste, valeur, onValeur, onValider, fige, entete }: { q: QuestionSujet; rang: number; total: number; reste: number; valeur: string; onValeur: (v: string) => void; onValider: () => void; fige?: boolean; entete?: ReactNode }) {
  return (
    <div className="card q-carte" key={q.id}>
      <div className="row between gap">
        <div><b>Question {rang} sur {total}</b><div className="tiny muted">{fmt(q.points, q.points % 1 ? 1 : 0)} point{q.points > 1 ? 's' : ''}</div>{entete}</div>
        <Anneau reste={reste} total={q.secondes} />
      </div>
      <div className="ent-prog clair" style={{ margin: '4px 0 10px' }}><i style={{ width: `${(100 * rang) / total}%`, background: 'var(--pri2)' }} /></div>
      <p className="pre-l"><b>{q.enonce}</b></p>
      {q.choix ? q.choix.map((c, i) => (
        <button key={i} className={'ent-choix' + (valeur === String(i) ? ' sel' : '')} aria-pressed={valeur === String(i)} disabled={fige} onClick={() => onValeur(String(i))}><span className="l">{q.type === 'vraifaux' ? c[0] : LETTRES[i]}</span>{c}</button>
      )) : q.type === 'calcul'
        ? <input aria-label="Votre réponse" inputMode="decimal" placeholder="Votre réponse (un nombre)" value={valeur} disabled={fige} onChange={(e) => onValeur(e.target.value)} />
        : <textarea aria-label="Votre réponse" rows={6} placeholder="Votre réponse" value={valeur} disabled={fige} onChange={(e) => onValeur(e.target.value)} />}
      <button className="btn primary" style={{ width: '100%', marginTop: 10 }} disabled={fige || !valeur.trim()} onClick={onValider}>{rang >= total ? 'Valider et rendre ma copie' : 'Valider et continuer'}</button>
      {!valeur.trim() && !fige && <button className="btn link small" onClick={onValider}>{rang >= total ? 'Rendre sans répondre' : 'Passer sans répondre'}</button>}
      <p className="tiny muted">Pas de retour en arrière. À zéro, votre dernière réponse est gardée et la question suivante s’affiche.</p>
    </div>
  );
}

export function DetailNote({ n }: { n: NoteRecue }) {
  if (!n.lignes) return <p className="tiny muted">Le corrigé n’est montré qu’après la clôture, si l’examinateur l’a prévu.</p>;
  return <>{n.lignes.map((l, i) => (
    <div key={i} className="rech-carte" style={{ '--g': l.points >= l.sur ? 'var(--ok)' : l.points ? '#d98a1f' : 'var(--err)' } as React.CSSProperties}>
      <div className="rech-genre">Question {i + 1} : {fmt(l.points, l.points % 1 ? 1 : 0)} / {fmt(l.sur, l.sur % 1 ? 1 : 0)}</div>
      <p className="pre-l"><b>{l.enonce}</b></p>
      <p>Votre réponse : {l.reponse || 'aucune'}</p>
      {l.attendu && l.points < l.sur && <p>Réponse attendue : <b>{l.attendu}</b></p>}
      {l.correction && <p className="tiny">{l.correction}</p>}
    </div>
  ))}</>;
}

const TETE = { titre: 'Examen', sous: 'VÉRIF-FISC RDC, épreuve en direct' };
export function PageExamen({ code: codeInitial, onQuitter }: { code: string; onQuitter: () => void }) {
  useTheme('jour');
  const [code, setCode] = useState(nettoyer(codeInitial));
  const [p, setP] = useState<ClientParticipant | null>(null);
  const [err, setErr] = useState('');
  const [saisie, setSaisie] = useState(grouper(nettoyer(codeInitial)));
  useEffect(() => preparerSon(), []);
  useEffect(() => {
    if (!codeValide(code) || !RESEAU_POSSIBLE) return;
    let fini = false, cl: ClientParticipant | null = null;
    ClientParticipant.ouvrir(code, new DoubleRelais()).then((x) => { cl = x; if (fini) x.fermer(); else setP(x); }).catch((e) => setErr((e as Error).message));
    return () => { fini = true; cl?.fermer(); setP(null); };
  }, [code]);
  const cadre = (c: ReactNode) => (
    <div className="exam-page"><HoteDialogue />
      <Entete theme="jour" tete={TETE} droite={<><span className="badge">Examen</span><BoutonSon /></>} />
      <div className="feuille"><Filigrane theme="jour" /><main className="main">{c}</main></div>
    </div>
  );
  if (!RESEAU_POSSIBLE) return cadre(<><Alerte niveau="alerte">Cette version de l’application n’a pas d’accès au réseau. Ouvrez le lien de l’examen sur le site ou dans l’application installée.</Alerte><button className="btn" onClick={onQuitter}>← Retour</button></>);
  if (!codeValide(code)) return cadre(
    <form className="card" onSubmit={(e) => { e.preventDefault(); if (!codeValide(saisie)) return setErr('Code incomplet ou erroné : il compte 16 lettres ou chiffres.'); setErr(''); history.replaceState(null, '', '#examen/' + nettoyer(saisie)); setCode(nettoyer(saisie)); }}>
      <h2 className="h2" style={{ marginTop: 0 }}>Rejoindre un examen</h2>
      <label className="field"><span className="lbl">Code donné par l’examinateur</span><input className="exam-code" autoCapitalize="characters" autoCorrect="off" placeholder="XXXX-XXXX-XXXX-XXXX" value={saisie} onChange={(e) => setSaisie(grouper(nettoyer(e.target.value).slice(0, 16)))} /></label>
      {err && <Alerte niveau="erreur">{err}</Alerte>}
      <div className="ent-duo"><button type="button" className="btn" onClick={onQuitter}>← Retour</button><button className="btn primary">Entrer</button></div>
    </form>);
  if (!p) return cadre(err ? <Alerte niveau="erreur">{err}</Alerte> : <div className="card exam-centre"><div className="exam-roue" /><p>Ouverture de l’examen…</p></div>);
  return cadre(<Epreuve p={p} onQuitter={onQuitter} />);
}

function Reseau({ p }: { p: ClientParticipant }) {
  if (p.reseau !== 'connecte') return <div className="exam-reseau off">● Réseau coupé. Continuez : vos réponses sont gardées sur ce téléphone et partiront au retour du réseau.</div>;
  if (p.c && !p.enDirect && p.etat?.phase !== 'clos') return <div className="exam-reseau mi">● En ligne. En attente de l’examinateur.</div>;
  return <div className="exam-reseau on">● En ligne</div>;
}

function Epreuve({ p, onQuitter }: { p: ClientParticipant; onQuitter: () => void }) {
  useObs(p);
  const [nom, setNom] = useState(''), [mat, setMat] = useState(''), [vuMsg, setVuMsg] = useState(0), [copie, setCopie] = useState(''), [err, setErr] = useState('');
  const e = p.etat, c = p.c, reste = p.resteQ, avant = p.avantDebut;
  const enCours = !!c?.sujet && e?.phase === 'cours' && !c.rendue && avant === 0;
  useEcranAllume(!!c && !c.rendue);
  // Son dès 10 s, et décompte du départ commun.
  const dernier = useRef('');
  useEffect(() => {
    const cle = enCours ? `q${c!.i}:${reste}` : avant && c?.sujet ? 'd' + avant : '';
    if (!cle || cle === dernier.current) return;
    dernier.current = cle;
    if (enCours && reste <= SEUIL_SON) jouerSignal(signalPour(reste)); else if (!enCours && avant <= 3) jouerSignal('tic');
  }, [enCours, reste, avant, c]);
  const noteV = c?.note?.v; useEffect(() => { if (noteV && c!.note!.sur20 >= 10) jouerFanfare(); }, [noteV]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = () => p.visibilite(document.hidden);
    const g = (x: BeforeUnloadEvent) => { if (p.c?.sujet && !p.c.rendue) x.preventDefault(); };
    document.addEventListener('visibilitychange', f); window.addEventListener('beforeunload', g);
    return () => { document.removeEventListener('visibilitychange', f); window.removeEventListener('beforeunload', g); };
  }, [p]);

  const quitter = async () => { if (c?.sujet && !c.rendue && !(await confirmer('Quitter l’épreuve ? Le temps continue de courir. Vous pourrez revenir avec le même lien.', 'Quitter'))) return; onQuitter(); };
  if (p.refus) return <><Alerte niveau="erreur">{p.refus}</Alerte><button className="btn" onClick={onQuitter}>← Quitter</button></>;
  if (!e) return <><Reseau p={p} /><div className="card exam-centre"><div className="exam-roue" /><p>Recherche de l’examen…</p><p className="tiny muted">Rien après une minute ? Vérifiez le code et demandez à l’examinateur si l’examen est en ligne.</p></div><button className="btn" onClick={onQuitter}>← Quitter</button></>;

  const x = e.examen;
  const identite = (
    <div className="exam-tete">
      <h2>{x.titre}</h2>
      <div>{e.examinateur.nom}{e.examinateur.fonction ? `, ${e.examinateur.fonction}` : ''} {p.verifie ? <span className="puce v">✔ Examinateur vérifié</span> : <span className="puce o">Examinateur non vérifié (version d’essai)</span>}</div>
      <div className="tiny">{x.nb} question{x.nb > 1 ? 's' : ''}, {mmss(x.dureeS)} au total</div>
    </div>
  );
  const message = !c?.note && e.msg && e.msg.id !== vuMsg && <div className="exam-msg"><b>📣 Message de l’examinateur</b><p>{e.msg.t}</p><button className="btn small" onClick={() => setVuMsg(e.msg!.id)}>J’ai lu</button></div>;

  if (!c) return <>{identite}
    {x.consigne && <div className="card"><h3>Consignes</h3><p className="pre-l">{x.consigne}</p></div>}
    {e.phase === 'clos' ? <Alerte niveau="alerte">Cet examen est terminé.</Alerte> : (
      <form className="card" onSubmit={(ev) => { ev.preventDefault(); if (nom.trim().length < 3) return setErr('Écrivez votre nom complet.'); if (!mat.trim()) return setErr('Écrivez votre matricule.'); preparerSon(); void p.rejoindre(nom, mat); }}>
        <h3>Vous êtes…</h3>
        <label className="field"><span className="lbl">Nom complet</span><input autoComplete="name" value={nom} onChange={(ev) => setNom(ev.target.value)} /></label>
        <label className="field"><span className="lbl">Matricule</span><input value={mat} onChange={(ev) => setMat(ev.target.value)} /></label>
        {err && <Alerte niveau="erreur">{err}</Alerte>}
        <button className="btn primary" style={{ width: '100%', marginTop: 10 }}>Entrer dans la salle</button>
        <p className="tiny muted">Votre nom est visible dans la salle. Vos réponses ne sont lisibles que par l’examinateur. Pendant l’épreuve, il voit si vous quittez l’écran.</p>
      </form>)}
    <button className="btn link" onClick={onQuitter}>← Quitter</button></>;

  if (!c.rendue && (!c.sujet || e.phase === 'salle')) return <>{identite}<Reseau p={p} />{message}
    <div className="card exam-centre"><div className="exam-attente"><i /><i /><i /></div><h3>{e.phase === 'salle' ? 'Salle d’attente' : e.phase === 'clos' ? 'Examen terminé' : 'Votre sujet arrive…'}</h3>
      <p>{e.phase === 'salle' ? 'L’épreuve commence pour tous en même temps, quand l’examinateur la lance.' : e.phase === 'clos' ? 'L’examinateur a clos l’examen.' : 'Restez sur cette page.'}</p>
      <h4>Dans la salle ({e.presents.length})</h4><div>{e.presents.map((n, i) => <span key={i} className={'puce' + (n === c.nom ? ' on' : '')}>{n}</span>)}</div></div>
    {x.consigne && <div className="card"><h3>Consignes</h3><p className="pre-l">{x.consigne}</p></div>}
    <button className="btn link" onClick={quitter}>← Quitter</button></>;

  if (!c.rendue && avant > 0 && e.phase === 'cours') return <>{identite}<div className="card exam-centre"><p>L’épreuve commence dans</p><div className="exam-decompte" key={avant}>{avant}</div></div></>;

  if (!c.rendue && e.phase === 'pause') return <>{identite}<Reseau p={p} />{message}<div className="card exam-centre"><div className="exam-decompte">⏸</div><h3>Épreuve en pause</h3><p>Le temps est arrêté pour tout le monde. Il vous reste {mmss(reste)} sur cette question.</p></div></>;

  if (!c.rendue && p.question && enCours) return <>
    <div className="exam-barre"><b>{x.titre}</b><span className="ent-chrono">⏳ {mmss(p.resteTotal)}</span></div>
    <Reseau p={p} />{message}
    <EcranQuestion q={p.question} rang={c.i + 1} total={c.sujet!.length} reste={Math.min(reste, p.resteTotal)} valeur={c.reponses[c.i] ?? ''} onValeur={(v) => p.repondre(v)} onValider={() => p.valider()} />
  </>;

  const recu = c.recuN >= c.n, n = c.note;
  const secours = async (fichier: boolean) => {
    const t = await p.codeCopie();
    if (fichier) await partagerFichier('copie-examen.txt', new Blob([t], { type: 'text/plain' }));
    else try { await navigator.clipboard.writeText(t); setCopie('Code copié : collez-le dans un message à l’examinateur.'); } catch { setCopie('Copie refusée par le navigateur : utilisez « Partager ».'); }
  };
  const infos: [string, string][] = [['Examen', x.titre], ['Examinateur', e.examinateur.nom], ['Candidat', c.nom], ['Matricule', c.matricule], ...(n ? [['Note', `${fmt(n.sur20, 2)} / 20`], ['Points', `${fmt(n.points, 1)} sur ${fmt(n.total, 1)}`]] as [string, string][] : [])];
  return <>{identite}<Reseau p={p} />{message}
    <div className="card exam-centre">
      {n ? <><p>Votre note</p><div className="exam-note" style={{ color: n.sur20 >= 10 ? 'var(--ok)' : 'var(--err)' }}>{fmt(n.sur20, 2)}<small> / 20</small></div><p>{fmt(n.points, n.points % 1 ? 1 : 0)} points sur {fmt(n.total, n.total % 1 ? 1 : 0)}</p></>
        : <><div className="exam-decompte">{recu ? '✔' : '⇪'}</div><h3>{!c.rendue ? 'Examen clos' : recu ? 'Copie reçue par l’examinateur' : 'Envoi de votre copie…'}</h3>
          <p>{!recu ? 'Gardez cette page ouverte. Votre copie part dès que l’examinateur est en ligne.' : x.affichage === 'immediate' ? 'Votre note s’affichera ici dès que la correction est terminée.' : x.affichage === 'cloture' ? 'Votre note s’affichera ici à la clôture.' : 'Votre note s’affichera ici quand l’examinateur la publiera.'}</p></>}
    </div>
    {!recu && <div className="card"><h3>Envoi de secours</h3><p className="tiny">Si la copie ne part pas, envoyez ce code à l’examinateur ({e.examinateur.mail || 'par mail ou messagerie'}). Lui seul peut le lire.</p><div className="ent-duo"><button className="btn" onClick={() => void secours(false)}>Copier le code</button><button className="btn" onClick={() => void secours(true)}>Partager</button></div>{copie && <p className="tiny">{copie}</p>}</div>}
    {n && <BlocEnvoi adresse={e.examinateur.mail} fichier="resultat-examen.pdf" objet={`Résultat – ${x.titre} – ${c.nom}`} lignes={infos.map(([a, b]) => `${a} : ${b}`)} releve={{ titre: x.titre, infos, tableaux: n.lignes ? [{ titre: 'Détail', entetes: ['N°', 'Question', 'Votre réponse', 'Points'], lignes: n.lignes.map((l, i) => [String(i + 1), l.enonce.slice(0, 200), l.reponse.slice(0, 200) || 'aucune', `${fmt(l.points, 1)} / ${fmt(l.sur, 1)}`]) }] : [] }} />}
    {n && <DetailNote n={n} />}
    <button className="btn" onClick={quitter}>← Quitter</button></>;
}
