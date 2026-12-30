import { LienAndroid } from '../ui/AppAndroid';
import { libelleVersion } from '../ui/miseAJour';
import { useEffect, useState } from 'react';
import { Entete } from '../ui/decor/Entete';
import { Filigrane } from '../ui/decor/Marque';
import { confirmer } from '../ui/dialogue';
import { CodeSecours, reporterSecours, secoursAProposer } from './Secours';
import { aSecours, creerProfil, listerProfils, ouvrirProfil, reinitialiserCode, supprimerProfil, toutEffacer, verrouiller, type ProfilIndex } from '../storage/db';
import { evaluerCode, lireSecours } from '../storage/crypto';
import { Alerte } from '../ui/kit';
import { AGENT_VIDE, lireAgent, sauverAgent, type Agent } from '../state/store';

const TETE = { titre: 'VÉRIF-FISC RDC', sous: 'Contrôle et vérification fiscale' };
const CHAMPS: { k: keyof Agent; l: string; req?: boolean }[] = [
  { k: 'nom', l: 'Nom', req: true }, { k: 'postnom', l: 'Post-nom' }, { k: 'prenom', l: 'Prénom' },
  { k: 'matricule', l: 'Matricule', req: true }, { k: 'grade', l: 'Grade', req: true }, { k: 'fonction', l: 'Fonction (vérificateur, chef de brigade…)' },
  { k: 'service', l: 'Service / Direction (DGE, DPI, CDI…)' }, { k: 'brigade', l: 'Brigade' }, { k: 'chefBrigade', l: 'Chef de brigade' },
];

/** Écran de connexion des agents DGI (identification locale, coffre chiffré par agent). */
/** Demande au navigateur de ne pas effacer les dossiers s'il manque de place. Il peut refuser : l'application marche quand même. */
export async function garderLesDonnees(): Promise<boolean> {
  try { return !!navigator.storage?.persist && ((await navigator.storage.persisted()) || (await navigator.storage.persist())); } catch { return false; }
}

export function Connexion({ onOuvert: ouvert }: { onOuvert: () => void }) {
  const onOuvert = () => { void garderLesDonnees(); ouvert(); };
  const [profils, setProfils] = useState<ProfilIndex[] | null>(null);
  const [mode, setMode] = useState<'connexion' | 'nouveau' | 'oubli' | 'secours'>('connexion');
  const [choix, setChoix] = useState('');
  const [code, setCode] = useState('');
  const [code2, setCode2] = useState('');
  const [agent, setAgent] = useState<Agent>(AGENT_VIDE);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [essais, setEssais] = useState(0);
  const [secours, setSecours] = useState(''), [possible, setPossible] = useState<boolean | null>(null);
  useEffect(() => { if (mode === 'oubli' && choix) { setPossible(null); aSecours(choix).then(setPossible).catch(() => setPossible(false)); } }, [mode, choix]);
  // Écran du code de secours quitté sans répondre (veille, onglet fermé) : le coffre ne reste pas ouvert.
  useEffect(() => { if (mode !== 'secours') return; const t = window.setTimeout(() => { verrouiller(); setMode('connexion'); setCode(''); setCode2(''); }, 10 * 60_000); return () => window.clearTimeout(t); }, [mode]);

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
    if (ok) { await lireAgent(); setBusy(false); if (await secoursAProposer()) return setMode('secours'); return onOuvert(); }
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
    setMode('secours');
  }

  async function reprendre(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (!lireSecours(secours)) return setErr('Le code de secours compte 20 lettres et chiffres. Il ne contient ni I, ni O, ni 0, ni 1.');
    const m = evaluerCode(code);
    if (m) return setErr(m);
    if (code !== code2) return setErr('Les deux codes ne correspondent pas.');
    setBusy(true);
    let ok = false;
    try { ok = await reinitialiserCode(choix, secours, code); } catch { setBusy(false); return setErr('Changement interrompu : rien n’a été modifié.'); }
    if (ok) { await lireAgent(); setBusy(false); return onOuvert(); }
    setEssais(essais + 1);
    setErr('Code de secours incorrect pour cet agent.');
    await new Promise((r) => setTimeout(r, Math.min(8000, 500 * 2 ** essais)));
    setBusy(false);
  }
  async function supprimerCeProfil() {
    const p = profils?.find((x) => x.id === choix);
    if (!p || !(await confirmer(`Supprimer le profil « ${p.nom} » et TOUS ses dossiers sur cet appareil ? Action irréversible. Les autres profils sont conservés.`, 'Supprimer ce profil'))) return;
    await supprimerProfil(choix);
    const l = await listerProfils();
    setProfils(l); setChoix(l[0]?.id ?? ''); setErr(''); setMode(l.length ? 'connexion' : 'nouveau');
  }

  async function reinit() {
    if (!(await confirmer('Effacer TOUS les profils et TOUTES les données de cette application sur cet appareil ? Action irréversible : sans sauvegarde .vfisc, les dossiers seront perdus.', 'Tout effacer'))) return;
    await toutEffacer();
    setProfils([]);
    setMode('nouveau');
    setCode('');
  }

  if (profils === null) return <div className="lock"><p>{err || 'Chargement…'}</p></div>;
  const aller = (m: 'connexion' | 'nouveau' | 'oubli') => { setMode(m); setErr(''); setCode(''); setCode2(''); setSecours(''); };
  const choixAgent = <label className="field"><span className="lbl">Agent</span><select value={choix} onChange={(e) => setChoix(e.target.value)}>{profils.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select></label>;
  if (mode === 'secours') return <div className="lock"><Entete theme="tableau" tete={TETE} accueil /><div className="lock-card"><Filigrane theme="tableau" /><CodeSecours codeAcces={code} onFini={onOuvert} onTard={() => { reporterSecours(); onOuvert(); }} /></div></div>;
  if (mode === 'oubli') return (
    <div className="lock">
      <Entete theme="tableau" tete={TETE} accueil />
      <form className="lock-card" onSubmit={reprendre}>
        <Filigrane theme="tableau" />
        <button type="button" className="btn small" style={{ justifySelf: 'start' }} onClick={() => aller('connexion')}>← Se connecter</button>
        <h3>Code d’accès oublié</h3>
        {choixAgent}
        {possible && <>
          <p>Tapez votre code de secours, puis choisissez un nouveau code d’accès. Vos dossiers sont conservés.</p>
          <label className="field"><span className="lbl">Code de secours</span><input autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" value={secours} onChange={(e) => setSecours(e.target.value)} /></label>
          <label className="field"><span className="lbl">Nouveau code d’accès (8 caractères minimum, lettres et chiffres)</span><input type="password" autoComplete="new-password" value={code} onChange={(e) => setCode(e.target.value)} /></label>
          <label className="field"><span className="lbl">Confirmer le nouveau code</span><input type="password" autoComplete="new-password" value={code2} onChange={(e) => setCode2(e.target.value)} /></label>
          {err && <Alerte niveau="erreur">{err}</Alerte>}
          <button className="btn primary" disabled={busy}>{busy ? 'Changement en cours…' : 'Changer mon code et entrer'}</button></>}
        {possible === false && <Alerte niveau="alerte">Aucun code de secours n’a été créé pour ce profil. Son code d’accès ne peut pas être remplacé : il est la clé de vos dossiers, et personne d’autre ne la possède.</Alerte>}
        <details open={possible === false}><summary>{possible ? 'J’ai aussi perdu mon code de secours' : 'Que faire ?'}</summary><ul className="pts"><li>Essayez encore vos codes habituels, en vérifiant les majuscules.</li><li>Si vous avez une sauvegarde .vfisc et son mot de passe : créez un nouveau profil, puis importez-la dans les Réglages.</li><li>Sinon, supprimez ce profil et recommencez. Ses dossiers seront perdus.</li></ul><div className="row gap wrap"><button type="button" className="btn" onClick={() => aller('nouveau')}>Créer un nouveau profil</button><button type="button" className="btn danger" onClick={supprimerCeProfil}>Supprimer ce profil</button></div></details>
      </form>
    </div>
  );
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
            {choixAgent}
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
            <p className="tiny muted">Le code chiffre vos données (AES-256). <b>L’application vous donnera ensuite un code de secours, à garder en cas d’oubli.</b> Vos nom, grade et matricule signent les avis, rapports et feuilles de travail.</p>
          </>
        )}
        {err && <Alerte niveau="erreur">{err}</Alerte>}
        <button className="btn primary" disabled={busy}>{busy ? 'Calcul de la clé…' : mode === 'connexion' ? 'Se connecter' : 'Créer mon profil chiffré'}</button>
        {mode === 'connexion' && <button type="button" className="btn link" onClick={() => aller('oubli')}>Code d’accès oublié ?</button>}
        {profils.length > 0 && <button type="button" className="btn link" onClick={reinit}>Réinitialiser l’application (tous les profils)</button>}
        <button type="button" className="btn link" onClick={() => { location.hash = '#examen/'; }}>🎓 Passer un examen avec un code (sans compte)</button>
        <LienAndroid />
        <p className="tiny muted version">{libelleVersion()}</p>
      </form>
    </div>
  );
}
