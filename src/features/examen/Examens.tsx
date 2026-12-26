import { useEffect, useState } from 'react';
import { controler, nouvelExamen, nouvelId, type Examen } from '../../engine/examen';
import { evaluerCode } from '../../storage/crypto';
import { ecrire, lire, supprimer, verifierAgent } from '../../storage/db';
import { nomAgent, agentCourant } from '../../state/store';
import { confirmer } from '../../ui/dialogue';
import { Alerte, Txt } from '../../ui/kit';
import { mailValide } from '../entrainement/envoi';
import { ADMINS_EXAMENS, codeDemande, deverrouiller, inscrire, lireAccord, verifierAccord, type Examinateur, type Verdict } from './identite';
import type { SalleSauvee } from './salle';
import { cleSalle, clePrivee, lireSalles, ouvrirSalle, poserCle, rouvrirSalle, sauverSalle, useSession } from './session';
import { RESEAU_POSSIBLE } from './transport';
import { Editeur } from './Editeur';
import { Resultats } from './Resultats';
import { SalleVue } from './SalleVue';

export function Examens({ onRetour }: { onRetour: () => void }) {
  const session = useSession();
  const [qui, setQui] = useState<Examinateur | null | undefined>(undefined);
  const [liste, setListe] = useState<Examen[]>([]);
  const [salles, setSalles] = useState<SalleSauvee[]>([]);
  const [edite, setEdite] = useState('');
  const [voir, setVoir] = useState<SalleSauvee | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const charger = () => { lire<Examinateur>('examen.examinateur').then((x) => setQui(x ?? null)).catch(() => setQui(null)); lire<Examen[]>('examen.liste').then((x) => setListe(x ?? [])).catch(() => undefined); lireSalles().then(setSalles).catch(() => undefined); };
  useEffect(charger, []);
  useEffect(() => { if (qui) void verifierAccord(qui.autorisation, qui.pub).then(setVerdict); }, [qui]);
  const majListe = (l: Examen[]) => { setListe(l); void ecrire('examen.liste', l).catch(() => setErr('Enregistrement impossible.')); };
  const majQui = (e: Examinateur) => { setQui(e); void ecrire('examen.examinateur', e); };
  const autorise = !ADMINS_EXAMENS.length || !!verdict?.ok;

  if (qui === undefined) return null;
  if (session.salle) return <SalleVue s={session.salle} essai={session.essai} onRetour={() => { setEdite(''); window.setTimeout(charger, 500); window.scrollTo(0, 0); }} />;
  const retour = <button className="btn small" onClick={onRetour}>← Accueil</button>;
  const rejoindre = <button className="ent-action fort" onClick={() => { location.hash = '#examen/'; }}><span>🎓</span><b>Passer un examen</b><small>avec le code de l’examinateur</small></button>;
  if (!qui) return <div>{retour}<h2 className="h2">Examens en ligne</h2><div className="ent-actions">{rejoindre}</div><Inscription onFait={(e, k) => { majQui(e); garderCopie(e, k); poserCle(k); }} /></div>;
  if (!session.prive) return <div>{retour}<h2 className="h2">Examens en ligne</h2><div className="ent-actions">{rejoindre}</div><Ouverture qui={qui} onQui={majQui} /></div>;

  const commencer = async (ex: Examen, essai: boolean) => {
    setErr('');
    const e = controler(ex);
    if (e.length) return setErr(e[0]);
    if (!essai && !RESEAU_POSSIBLE) return setErr('Ce fichier n’a pas d’accès au réseau. Utilisez la salle d’essai ici, et le site ou l’application installée pour un examen en direct.');
    if (!essai && !autorise) return setErr('Il manque l’accord de l’administrateur : envoyez-lui votre code de demande (page « Mes examens »).');
    setBusy(true);
    try { await ouvrirSalle(ex, qui, clePrivee()!, essai); window.scrollTo(0, 0); } catch (x) { setErr('Ouverture impossible : ' + (x as Error).message); }
    setBusy(false);
  };
  const ex = liste.find((x) => x.id === edite);
  if (ex) return <div><Editeur key={ex.id} ex={ex} onMaj={(n) => majListe(liste.map((x) => (x.id === n.id ? n : x)))} onRetour={() => { setEdite(''); setErr(''); }} onCommencer={(essai) => void commencer(ex, essai)} />{busy && <Alerte niveau="info">Ouverture de la salle…</Alerte>}{err && <Alerte niveau="erreur">{err}</Alerte>}</div>;
  if (voir) return <div><button className="btn small" onClick={() => setVoir(null)}>← Mes examens</button><h2 className="h2">{voir.examen.titre}</h2>
    <Resultats d={voir} noter={(pid, qid, pts) => { const d = structuredClone(voir), p = d.participants[pid]; if (pts === undefined) delete p.manuelles[qid]; else p.manuelles[qid] = pts; setVoir(d); setSalles(salles.map((x) => (x.id === d.id ? d : x))); sauverSalle(d); }} />
    <div className="card"><p className="tiny">Des copies ou des notes doivent encore circuler ? Rouvrez la salle en ligne.</p><div className="ent-duo"><button className="btn" disabled={!RESEAU_POSSIBLE} onClick={() => { const d = voir; setVoir(null); void rouvrirSalle(d, qui, clePrivee()!).catch((x) => setErr((x as Error).message)); }}>Rouvrir la salle</button><button className="btn danger" onClick={async () => { if (await confirmer('Supprimer ces résultats de cet appareil ? Cette action est définitive.', 'Supprimer')) { await supprimer(cleSalle(voir.id)); setVoir(null); charger(); } }}>Supprimer</button></div></div></div>;
  const creer = () => { const n = nouvelExamen(); majListe([n, ...liste]); setEdite(n.id); };
  return (
    <div>{retour}
      <div className="exam-tete"><h2>Espace examinateur</h2><div>{qui.nom}{qui.fonction ? `, ${qui.fonction}` : ''}</div>
        <span className={'puce ' + (verdict?.ok ? 'v' : 'o')}>{verdict?.ok ? `✔ Accepté jusqu’au ${new Date(verdict.au).toLocaleDateString('fr-FR')}` : ADMINS_EXAMENS.length ? 'En attente de l’accord' : 'Version d’essai : accord non exigé'}</span></div>
      {ADMINS_EXAMENS.length > 0 && !verdict?.ok && <Accord qui={qui} verdict={verdict} onAccord={majQui} />}
      {err && <Alerte niveau="erreur">{err}</Alerte>}
      <div className="ent-actions"><button className="ent-action" onClick={creer}><span>➕</span><b>Nouvel examen</b><small>vos questions et celles de la banque</small></button>{rejoindre}</div>
      <h2 className="h2">Mes examens</h2>
      {!liste.length && <p className="muted">Aucun examen pour l’instant.</p>}
      {liste.map((x) => <div key={x.id} className="card exam-q"><button className="exam-q-t" onClick={() => setEdite(x.id)}><span style={{ fontSize: '1.3rem' }}>📝</span><span style={{ flex: 1 }}><b>{x.titre || 'Sans titre'}</b><small>{x.questions.length} question(s) – {x.etat === 'valide' ? 'validé' : 'brouillon'} – {new Date(x.maj).toLocaleDateString('fr-FR')}</small></span></button>
        <div className="row gap wrap">{x.etat === 'valide' && <button className="btn small primary" disabled={busy} onClick={() => void commencer(x, false)}>▶ Commencer</button>}<button className="btn small" onClick={() => majListe([{ ...structuredClone(x), id: nouvelId(), titre: x.titre + ' (copie)', etat: 'brouillon', maj: new Date().toISOString() }, ...liste])}>⧉ Copier</button><button className="btn small danger" onClick={async () => { if (await confirmer(`Supprimer « ${x.titre || 'Sans titre'} » ? Les résultats déjà obtenus sont gardés.`, 'Supprimer')) majListe(liste.filter((y) => y.id !== x.id)); }}>Supprimer</button></div></div>)}
      {salles.length > 0 && <><h2 className="h2">Sessions et résultats</h2>{salles.map((s) => <button key={s.id} className="bib-d" onClick={() => { setVoir(s); window.scrollTo(0, 0); }}><span>📊</span><span><b>{s.examen.titre}</b><small>{new Date(s.ouverteLe).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })} – {Object.keys(s.participants).length} participant(s) – {s.phase === 'clos' ? 'clos' : 'non clos : rouvrez la salle'}</small></span></button>)}</>}
      {ADMINS_EXAMENS.length > 0 && verdict?.ok && <details className="card"><summary>Renouveler mon accord</summary><Accord qui={qui} verdict={null} onAccord={majQui} /></details>}
    </div>
  );
}

function Inscription({ onFait }: { onFait: (e: Examinateur, k: JsonWebKey) => void }) {
  const [nom, setNom] = useState(nomAgent()), [f, setF] = useState(agentCourant().fonction), [mail, setMail] = useState(''), [m1, setM1] = useState(''), [m2, setM2] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  return <form className="card" onSubmit={async (ev) => {
    ev.preventDefault();
    const e = nom.trim().length < 3 ? 'Écrivez votre nom complet.' : !mailValide(mail) ? 'Adresse mail invalide.' : evaluerCode(m1)?.replace('Le code', 'Le mot de passe') ?? (m1 !== m2 ? 'Les deux mots de passe sont différents.' : '');
    setErr(e); if (e) return; setBusy(true);
    const x = await inscrire({ nom: nom.trim(), fonction: f.trim(), mail: mail.trim() }, m1); onFait(x, (await deverrouiller(x, m1))!);
  }}>
    <h3>Devenir examinateur</h3><p className="tiny muted">Créez vos examens, mettez-les en ligne et suivez vos participants en direct. Votre nom et votre mail seront visibles de vos participants.</p>
    <Txt label="Nom complet" value={nom} onChange={setNom} /><Txt label="Fonction" value={f} onChange={setF} /><Txt label="Adresse mail" type="email" value={mail} onChange={setMail} />
    <Txt label="Mot de passe d’examinateur" type="password" value={m1} onChange={setM1} hint="8 caractères au moins, lettres et chiffres. En cas d’oubli, votre code d’accès d’agent permet d’en choisir un autre." /><Txt label="Répéter le mot de passe" type="password" value={m2} onChange={setM2} />
    {err && <Alerte niveau="erreur">{err}</Alerte>}<button className="btn primary" style={{ width: '100%', marginTop: 10 }} disabled={busy}>{busy ? 'Inscription…' : 'M’inscrire'}</button></form>;
}
/** Copie de la clé de l'examinateur dans le coffre chiffré de l'agent : elle sert si le mot de passe d'examinateur est oublié. */
const COPIE = 'examen.secours';
const garderCopie = (e: Examinateur, k: JsonWebKey) => void ecrire(COPIE, { pub: e.pub, prive: k }).catch(() => undefined);

function Oubli({ qui, onQui, onRetour }: { qui: Examinateur; onQui: (e: Examinateur) => void; onRetour: () => void }) {
  const [copie, setCopie] = useState<JsonWebKey | null | undefined>(undefined), [agent, setAgent] = useState(''), [m1, setM1] = useState(''), [m2, setM2] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { lire<{ pub: string; prive: JsonWebKey }>(COPIE).then((x) => setCopie(x?.pub === qui.pub ? x.prive : null)).catch(() => setCopie(null)); }, [qui.pub]);
  if (copie === undefined) return null;
  return <form className="card" onSubmit={async (ev) => {
    ev.preventDefault();
    const e = evaluerCode(m1)?.replace('Le code', 'Le mot de passe') ?? (m1 !== m2 ? 'Les deux mots de passe sont différents.' : '');
    setErr(e); if (e) return; setBusy(true);
    try {
      if (!(await verifierAgent(agent))) { await new Promise((r) => setTimeout(r, 1500)); setErr('Code d’agent incorrect.'); setBusy(false); return; }
      const n = await inscrire({ nom: qui.nom, fonction: qui.fonction, mail: qui.mail }, m1, copie ? { pub: qui.pub, prive: copie } : undefined);
      const x = copie ? { ...qui, sel: n.sel, coffre: n.coffre } : n, k = (await deverrouiller(x, m1))!;
      onQui(x); garderCopie(x, k); poserCle(k);
    } catch { setErr('Changement impossible sur cet appareil.'); setBusy(false); }
  }}>
    <button type="button" className="btn small" onClick={onRetour}>← Retour</button><h3>Mot de passe d’examinateur oublié</h3><p>{qui.nom}</p>
    {copie ? <p>Confirmez que c’est bien vous, puis choisissez un nouveau mot de passe. Vos examens, vos résultats et votre accord sont conservés.</p>
      : <Alerte niveau="alerte">Votre clé d’examinateur date d’avant cette fonction et ne peut pas être retrouvée. Une nouvelle clé sera créée. Vos examens et résultats sont conservés, mais une salle non close ne pourra pas être rouverte{ADMINS_EXAMENS.length ? ', et l’accord de l’administrateur sera à redemander' : ''}.</Alerte>}
    <Txt label="Votre code d’accès d’agent, ou votre code de secours" type="password" value={agent} onChange={setAgent} /><Txt label="Nouveau mot de passe d’examinateur" type="password" value={m1} onChange={setM1} hint="8 caractères au moins, lettres et chiffres." /><Txt label="Répéter le nouveau mot de passe" type="password" value={m2} onChange={setM2} />
    {err && <Alerte niveau="erreur">{err}</Alerte>}<button className="btn primary" style={{ width: '100%', marginTop: 10 }} disabled={busy || !agent}>{busy ? 'Changement en cours…' : 'Changer mon mot de passe'}</button></form>;
}
function Ouverture({ qui, onQui }: { qui: Examinateur; onQui: (e: Examinateur) => void }) {
  const [oubli, setOubli] = useState(false);
  const [m, setM] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  if (oubli) return <Oubli qui={qui} onQui={onQui} onRetour={() => setOubli(false)} />;
  return <form className="card" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const k = await deverrouiller(qui, m); setBusy(false); if (k) { garderCopie(qui, k); poserCle(k); } else setErr('Mot de passe incorrect.'); }}>
    <h3>Espace examinateur</h3><p>{qui.nom}</p><Txt label="Mot de passe d’examinateur" type="password" value={m} onChange={setM} />{err && <Alerte niveau="erreur">{err}</Alerte>}<button className="btn primary" style={{ width: '100%', marginTop: 10 }} disabled={busy}>Ouvrir</button><button type="button" className="btn link" style={{ width: '100%' }} onClick={() => setOubli(true)}>Mot de passe oublié ?</button></form>;
}
function Accord({ qui, verdict, onAccord }: { qui: Examinateur; verdict: Verdict | null; onAccord: (e: Examinateur) => void }) {
  const [t, setT] = useState(''), [msg, setMsg] = useState(verdict && !verdict.ok && qui.autorisation ? verdict.motif : ''), code = codeDemande(qui);
  return <div className="card"><h3>Accord de l’administrateur</h3><p>1. Envoyez-lui votre code de demande.</p><textarea readOnly rows={3} aria-label="Code de demande" value={code} onFocus={(e) => e.target.select()} /><button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(code); setMsg('Code de demande copié.'); } catch { setMsg('Sélectionnez le code et copiez-le.'); } }}>Copier le code</button>
    <p>2. Collez ici le code d’accord qu’il vous renvoie.</p><textarea rows={3} aria-label="Code d’accord" value={t} onChange={(e) => setT(e.target.value)} /><button className="btn primary" onClick={async () => { const a = lireAccord(t); const v = a && (await verifierAccord(a, qui.pub)); if (a && v?.ok) onAccord({ ...qui, autorisation: a }); else setMsg(v && !v.ok ? v.motif : 'Code d’accord illisible.'); }}>Enregistrer l’accord</button>{msg && <Alerte niveau="info">{msg}</Alerte>}</div>;
}
