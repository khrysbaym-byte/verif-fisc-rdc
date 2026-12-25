import { libelleVersion } from '../ui/miseAJour';
import { useEffect, useState } from 'react';
import { Entete } from '../ui/decor/Entete';
import { Filigrane } from '../ui/decor/Marque';
import { confirmer } from '../ui/dialogue';
import { creerProfil, listerProfils, ouvrirProfil, toutEffacer, type ProfilIndex } from '../storage/db';
import { evaluerCode } from '../storage/crypto';
import { Alerte } from '../ui/kit';
import { AGENT_VIDE, lireAgent, sauverAgent, type Agent } from '../state/store';

const TETE = { titre: 'VÉRIF-FISC RDC', sous: 'Contrôle et vérification fiscale' };
const CHAMPS: { k: keyof Agent; l: string; req?: boolean }[] = [
  { k: 'nom', l: 'Nom', req: true }, { k: 'postnom', l: 'Post-nom' }, { k: 'prenom', l: 'Prénom' },
  { k: 'matricule', l: 'Matricule', req: true }, { k: 'grade', l: 'Grade', req: true }, { k: 'fonction', l: 'Fonction (vérificateur, chef de brigade…)' },
  { k: 'service', l: 'Service / Direction (DGE, DPI, CDI…)' }, { k: 'brigade', l: 'Brigade' }, { k: 'chefBrigade', l: 'Chef de brigade' },
];

/** Écran de connexion des agents DGI (identification locale, coffre chiffré par agent). */
export function Connexion({ onOuvert }: { onOuvert: () => void }) {
  const [profils, setProfils] = useState<ProfilIndex[] | null>(null);
  const [mode, setMode] = useState<'connexion' | 'nouveau'>('connexion');
  const [choix, setChoix] = useState('');
  const [code, setCode] = useState('');
  const [code2, setCode2] = useState('');
  const [agent, setAgent] = useState<Agent>(AGENT_VIDE);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [essais, setEssais] = useState(0);

  useEffect(() => {
    listerProfils()
      .then((l) => { setProfils(l); setChoix(l[0]?.id ?? ''); if (!l.length) setMode('nouveau'); })
      .catch(() => setErr('Stockage local indisponible sur ce navigateur (mode privé ?).'));
  }, []);

  async function seConnecter(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (!choix) return setErr('Choisissez votre profil.');
    setBusy(true);
    const ok = await ouvrirProfil(choix, code);
    if (ok) { await lireAgent(); setBusy(false); return onOuvert(); }
    setEssais(essais + 1);
    setErr('Code incorrect.');
    await new Promise((r) => setTimeout(r, Math.min(8000, 500 * 2 ** essais)));
    setBusy(false);
  }

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const manque = CHAMPS.filter((c) => c.req && !agent[c.k].trim()).map((c) => c.l);
    if (manque.length) return setErr('Champs obligatoires : ' + manque.join(', ') + '.');
    const m = evaluerCode(code);
    if (m) return setErr(m);
    if (code !== code2) return setErr('Les deux codes ne correspondent pas.');
    setBusy(true);
    await creerProfil(`${agent.nom} ${agent.prenom}`.trim() + ` (${agent.matricule})`, code);
    await sauverAgent(agent);
    setBusy(false);
    onOuvert();
  }

  async function reinit() {
    if (!(await confirmer('Effacer TOUS les profils et TOUTES les données de cette application sur cet appareil ? Action irréversible : sans sauvegarde .vfisc, les dossiers seront perdus.', 'Tout effacer'))) return;
    await toutEffacer();
    setProfils([]);
    setMode('nouveau');
    setCode('');
  }

  if (profils === null) return <div className="lock"><p>{err || 'Chargement…'}</p></div>;
  return (
    <div className="lock">
      <Entete theme="tableau" tete={TETE} accueil />
      <form className="lock-card" onSubmit={mode === 'connexion' ? seConnecter : creer}>
        <Filigrane theme="tableau" />
        <p className="muted">Espace agent DGI — contrôle et vérification IS, IRPP, TVA, prélèvements (et IBP, IPR, IM pour les exercices antérieurs à 2026)</p>
        <Alerte niveau="info">
          Identification <b>locale</b> : ce profil protège vos dossiers sur cet appareil. Il ne vous connecte pas aux systèmes de la DGI,
          qui ne publient pas d’accès pour les agents. Vos dossiers ne quittent pas cet appareil.
        </Alerte>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" className={mode === 'connexion' ? 'on' : ''} disabled={!profils.length} onClick={() => { setMode('connexion'); setErr(''); }}>Se connecter</button>
          <button type="button" role="tab" className={mode === 'nouveau' ? 'on' : ''} onClick={() => { setMode('nouveau'); setErr(''); }}>Nouvel agent</button>
        </div>
        {mode === 'connexion' ? (
          <>
            <label className="field">
              <span className="lbl">Agent</span>
              <select value={choix} onChange={(e) => setChoix(e.target.value)}>
                {profils.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="lbl">Code d’accès</span>
              <input type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
            </label>
          </>
        ) : (
          <>
            <div className="grid">
              {CHAMPS.map((c) => (
                <label className="field" key={c.k}>
                  <span className="lbl">{c.l}{c.req ? ' *' : ''}</span>
                  <input value={agent[c.k]} onChange={(e) => setAgent({ ...agent, [c.k]: e.target.value })} />
                </label>
              ))}
            </div>
            <label className="field">
              <span className="lbl">Code d’accès (8 caractères minimum, lettres et chiffres)</span>
              <input type="password" autoComplete="new-password" value={code} onChange={(e) => setCode(e.target.value)} />
            </label>
            <label className="field">
              <span className="lbl">Confirmer le code</span>
              <input type="password" autoComplete="new-password" value={code2} onChange={(e) => setCode2(e.target.value)} />
            </label>
            <p className="tiny muted">Le code chiffre vos données (AES-256). <b>Il ne peut pas être récupéré.</b> Vos nom, grade et matricule signent les avis, rapports et feuilles de travail.</p>
          </>
        )}
        {err && <Alerte niveau="erreur">{err}</Alerte>}
        <button className="btn primary" disabled={busy}>{busy ? 'Calcul de la clé…' : mode === 'connexion' ? 'Se connecter' : 'Créer mon profil chiffré'}</button>
        {profils.length > 0 && <button type="button" className="btn link" onClick={reinit}>Réinitialiser l’application (tous les profils)</button>}
        <button type="button" className="btn link" onClick={() => { location.hash = '#examen/'; }}>🎓 Passer un examen avec un code (sans compte)</button>
        <p className="tiny muted version">{libelleVersion()}</p>
      </form>
    </div>
  );
}
