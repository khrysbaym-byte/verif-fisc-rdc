import { useEffect, useState } from 'react';
import { ecrire, lire } from '../../storage/db';
import { confirmer } from '../../ui/dialogue';
import { Alerte, Pli } from '../../ui/kit';
import { accorder, ADMINS_EXAMENS, lireDemande, nouvellePaire, type Demande, type Paire } from './identite';

interface Accepte { nom: string; fonction: string; mail: string; le: string; code: string }
/** Paramètres : administrateur des examens (clé gardée dans le coffre de l'agent) et accord donné aux examinateurs. */
export function AdminExamens() {
  const [cle, setCle] = useState<Paire | null>(null), [t, setT] = useState(''), [d, setD] = useState<Demande | null>(null), [ok, setOk] = useState<Accepte[]>([]), [msg, setMsg] = useState('');
  useEffect(() => { lire<Paire>('examen.admin').then((x) => setCle(x ?? null)).catch(() => undefined); lire<Accepte[]>('examen.acceptes').then((x) => setOk(x ?? [])).catch(() => undefined); }, []);
  const copier = async (x: string) => { try { await navigator.clipboard.writeText(x); setMsg('Copié.'); } catch { setMsg('Sélectionnez le texte et copiez-le.'); } };
  const inscrit = !!cle && ADMINS_EXAMENS.includes(cle.pub);
  return <Pli icone="🎓" titre="Administrateur des examens" resume="Accepter les examinateurs">
    {!cle ? <><p className="tiny">L’administrateur accepte les examinateurs. Cette action crée une clé secrète, gardée chiffrée dans votre profil, et un code public à inscrire dans l’application.</p>
      <button className="btn" onClick={async () => { if (!(await confirmer('Créer la clé d’administrateur des examens sur cet appareil ? Faites ensuite une sauvegarde chiffrée : sans elle, la clé est perdue avec l’appareil.', 'Créer', false))) return; const k = await nouvellePaire(); await ecrire('examen.admin', k); setCle(k); }}>Devenir administrateur des examens</button></>
      : <>
        <Alerte niveau={inscrit ? 'ok' : 'alerte'}>{inscrit ? 'Vous êtes l’administrateur des examens.' : 'Votre code public n’est pas encore inscrit dans l’application. Transmettez-le au développeur.'}</Alerte>
        <label className="field"><span className="lbl">Votre code public (à transmettre, sans danger)</span><textarea readOnly rows={2} value={cle.pub} onFocus={(e) => e.target.select()} /></label><button className="btn small" onClick={() => void copier(cle.pub)}>Copier</button>
        <h4>Accepter un examinateur</h4>
        <textarea rows={3} aria-label="Code de demande reçu" placeholder="Collez le code de demande (VFD…)" value={t} onChange={(e) => { setT(e.target.value); setD(lireDemande(e.target.value)); }} />
        {t && !d && <Alerte niveau="erreur">Code de demande illisible.</Alerte>}
        {d && <div className="envoi"><b>{d.nom}</b><div>{d.fonction}</div><div>{d.mail}</div><p className="tiny">Vérifiez que cette demande vient bien de cette personne. L’accord dure un an.</p>
          <button className="btn primary" onClick={async () => { const code = await accorder(d, cle); const l = [{ nom: d.nom, fonction: d.fonction, mail: d.mail, le: new Date().toISOString(), code }, ...ok]; setOk(l); await ecrire('examen.acceptes', l); setT(''); setD(null); await copier(code); setMsg('Accord créé et copié : envoyez-le à l’examinateur.'); }}>Accepter</button></div>}
        {ok.length > 0 && <><h4>Examinateurs acceptés</h4>{ok.map((x) => <div key={x.code} className="row between gap" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}><span><b>{x.nom}</b><div className="tiny muted">{x.fonction} – {new Date(x.le).toLocaleDateString('fr-FR')}</div></span><button className="btn small" onClick={() => void copier(x.code)}>Copier l’accord</button></div>)}</>}
      </>}
    {msg && <p className="tiny">{msg}</p>}
  </Pli>;
}
