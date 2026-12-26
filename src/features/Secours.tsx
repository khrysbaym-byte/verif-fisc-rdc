import { useState } from 'react';
import { activerSecours, aSecours, profilCourant, verifierAgent } from '../storage/db';
import { nouveauSecours } from '../storage/crypto';
import { telecharger } from '../ui/dialogue';
import { Alerte, Txt } from '../ui/kit';

/** Montre un nouveau code de secours. Il n'est activé qu'une fois noté : rien ne change si l'écran est quitté avant. */
export function CodeSecours({ codeAcces, onFini, onTard }: { codeAcces: string; onFini: () => void; onTard: () => void }) {
  const [code] = useState(nouveauSecours), [note, setNote] = useState(false), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  return <div>
    <h3>Votre code de secours</h3>
    <p>Il permet de choisir un nouveau code d’accès si vous oubliez le vôtre, sans perdre vos dossiers.</p>
    <div className="exam-code-grand" aria-label="Code de secours" style={{ margin: '12px 0', textAlign: 'center' }}>{code}</div>
    <div className="ent-duo"><button type="button" className="btn" onClick={async () => { try { await navigator.clipboard.writeText(code); setMsg('Code copié. Collez-le dans un endroit sûr.'); } catch { setMsg('Copie impossible ici : notez le code.'); } }}>Copier</button>
      <button type="button" className="btn" onClick={async () => { try { if (await telecharger('code-de-secours.txt', new Blob([`VÉRIF-FISC RDC\r\nCode de secours : ${code}\r\nCréé le ${new Date().toLocaleDateString('fr-FR')}\r\n\r\nGardez ce code secret. Il permet de changer le code d’accès et d’ouvrir les dossiers.\r\n`], { type: 'text/plain;charset=utf-8' }))) setMsg('Fichier enregistré. Gardez-le ailleurs que sur cet appareil.'); } catch { setMsg('Enregistrement impossible : notez le code.'); } }}>Enregistrer</button></div>
    <input type="hidden" value={code} readOnly />{/* champ rempli : aucune mise à jour automatique pendant que le code est affiché */}
    {msg && <p className="tiny">{msg}</p>}
    <Alerte niveau="alerte">Gardez-le secret et ailleurs que sur cet appareil : toute personne qui l’a peut ouvrir vos dossiers ici. Il ne sera plus affiché.</Alerte>
    <label className="row gap" style={{ alignItems: 'center', margin: '12px 0' }}><input type="checkbox" style={{ width: 22, minHeight: 0, flex: 'none' }} checked={note} onChange={(e) => setNote(e.target.checked)} /><span>J’ai noté mon code de secours</span></label>
    {err && <Alerte niveau="erreur">{err}</Alerte>}
    <button type="button" className="btn primary" style={{ width: '100%' }} disabled={!note || busy} onClick={async () => { setBusy(true); try { if (await activerSecours(codeAcces, code)) return onFini(); setErr('Activation impossible : code d’accès incorrect.'); } catch { setErr('Activation impossible sur cet appareil.'); } setBusy(false); }}>{busy ? 'Activation…' : 'Activer et continuer'}</button>
    <button type="button" className="btn link" style={{ width: '100%' }} onClick={onTard}>Plus tard</button>
  </div>;
}

const cleRappel = () => 'verif-fisc:secours:' + profilCourant();
const jour = () => new Date().toLocaleDateString('fr-CA');
/** Proposer le code de secours à la connexion : si le profil n'en a pas, une fois par jour au plus. */
export async function secoursAProposer(): Promise<boolean> {
  if (await aSecours()) return false;
  try { return localStorage.getItem(cleRappel()) !== jour(); } catch { return true; }
}
export const reporterSecours = () => { try { localStorage.setItem(cleRappel(), jour()); } catch { /* stockage refusé */ } };

/** Réglages, carte « Sécurité ». */
export function ReglageSecours() {
  const [actif, setActif] = useState<boolean | null>(null), [code, setCode] = useState(''), [montre, setMontre] = useState(''), [msg, setMsg] = useState('');
  if (actif === null) void aSecours().then(setActif, () => setActif(false));
  return <div>
    <h4>Code de secours (code d’accès oublié)</h4>
    {montre ? <CodeSecours codeAcces={montre} onFini={() => { setMontre(''); setActif(true); setMsg('Code de secours activé. L’ancien, s’il existait, ne marche plus.'); }} onTard={() => setMontre('')} /> : <>
      <p className="tiny">{actif ? '✔ Un code de secours est activé. S’il est perdu ou vu par quelqu’un, remplacez-le.' : 'Aucun code de secours : si vous oubliez votre code d’accès, vos dossiers ne pourront pas être rouverts.'}</p>
      <div className="grid"><Txt label="Votre code d’accès, pour confirmer" type="password" value={code} onChange={setCode} /></div>
      <button className={'btn' + (actif ? '' : ' primary')} disabled={!code} onClick={async () => { if (await verifierAgent(code, true)) { setMsg(''); setMontre(code); } else setMsg('Code d’accès incorrect.'); setCode(''); }}>{actif ? 'Remplacer mon code de secours' : 'Créer mon code de secours'}</button></>}
    {msg && <p className="tiny">{msg}</p>}
  </div>;
}
