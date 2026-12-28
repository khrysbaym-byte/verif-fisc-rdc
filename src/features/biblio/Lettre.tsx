import { useEffect, useRef, useState } from 'react';
import { CHAMPS, champsDe, composer, LETTRES } from '../../knowledge/biblio/lettres';
import { SERVICES } from '../../knowledge/biblio/catalogue';
import { ajouterJours, jourLocal } from '../../engine/dates';
import { agentCourant, listerDossiers, nomAgent, type Dossier } from '../../state/store';
import { confirmer } from '../../ui/dialogue';
import { Alerte } from '../../ui/kit';
import { Bases, nomFichier, Telecharger, useBrouillon, type Nav } from './commun';

type Mode = 'vierge' | 'exemple' | 'remplir';
/** Une lettre d'exemple est datée après les actes qu'elle cite, et avant les rendez-vous qu'elle fixe. */
export function exemple(cs: string[]): Record<string, string> {
  const FUTUR = ['debut', 'datevente', 'nouvelledate'], passe = cs.filter((c) => c !== 'date' && CHAMPS[c].t === 'date' && !FUTUR.includes(c)).map((c) => CHAMPS[c].ex).sort().pop();
  const date = ajouterJours(passe ?? '2027-05-01', 9);
  return Object.fromEntries(cs.map((c) => [c, c === 'date' ? date : FUTUR.includes(c) ? ajouterJours(date, 15) : CHAMPS[c].ex]));
}
/** Ce que le dossier sait déjà. Les champs déjà remplis par l'agent ne changent pas. */
function duDossier(d: Dossier): Record<string, string> {
  return { nom: d.nom, nif: d.numeroImpot, adresse: [d.adresse, d.ville].filter(Boolean).join(', '), service: d.contribuable.centre ?? '', ordre: d.ordreRef, ordredate: d.ordreDate, periode: d.periodeDebut && d.periodeFin ? `du ${d.periodeDebut.split('-').reverse().join('/')} au ${d.periodeFin.split('-').reverse().join('/')}` : '', impot: d.impotsControles?.join(', ') ?? '' };
}
export function LettreVue({ id, nav, dossier, pieces, champs }: { id: string; nav: Nav; dossier?: string; pieces?: string[]; /** Champs écrits par l'écran qui demande la lettre. */ champs?: Record<string, string> }) {
  const l = LETTRES.find((x) => x.id === id)!, cs = champsDe(l);
  const [mode, setMode] = useState<Mode>('vierge');
  const [v, setV, vider, pret] = useBrouillon('biblio.lettre:' + id);
  const [autre, setAutre] = useState<Dossier | null>(null);
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  useEffect(() => { listerDossiers().then(setDossiers).catch(() => undefined); }, []);
  const vals = mode === 'vierge' ? {} : mode === 'exemple' ? exemple(cs) : v;
  const f = composer(l, vals);
  const commencer = () => { setMode('remplir'); if (!Object.keys(v).length) setV({ date: jourLocal(), ...(l.emetteur !== 'contribuable' ? { [cs.includes('agent') ? 'agent' : 'signataire']: agentCourant() ? nomAgent() : '' } : {}) }); };
  /** Lettre neuve, aux informations du dossier demandé. */
  const depuis = (d: Dossier) => {
    const s = { ...duDossier(d), ...(pieces?.length ? { pieces: pieces.map((p) => '- ' + p).join('\n') } : {}), ...champs, date: jourLocal(), ...(l.emetteur !== 'contribuable' ? { [cs.includes('agent') ? 'agent' : 'signataire']: agentCourant() ? nomAgent() : '' } : {}) } as Record<string, string>;
    setV(Object.fromEntries(cs.filter((c) => s[c]).map((c) => [c, s[c]]))); setAutre(null); setMode('remplir');
  };
  // Une saisie déjà commencée n'est jamais remplacée sans l'accord de l'agent.
  const demande = useRef(dossier);
  useEffect(() => {
    const d = pret && demande.current ? dossiers.find((x) => x.id === demande.current) : undefined;
    if (!d) return;
    demande.current = undefined;
    if (Object.entries(v).some(([c, x]) => !['date', 'agent', 'signataire'].includes(c) && x.trim())) { setAutre(d); setMode('remplir'); } else depuis(d);
  });
  const nom = 'Lettre-' + nomFichier(l.titre) + (mode === 'vierge' ? '-vierge' : mode === 'exemple' ? '-exemple' : '');
  return (
    <div>
      <h2 className="bib-h">{l.titre}</h2>
      <p className="muted">{l.quand}</p>
      <div className="row gap wrap">{l.services.map((s) => <span key={s} className="badge">{SERVICES[s]}</span>)}<span className="badge">{l.emetteur === 'contribuable' ? 'Écrite par le contribuable' : l.emetteur === 'acte' ? 'Acte ou procès-verbal' : 'Écrite par la DGI'}</span></div>
      <Modes mode={mode} choisir={(m) => (m === 'remplir' ? commencer() : setMode(m))} />
      {autre && <Alerte niveau="alerte">Cette lettre contient déjà une saisie{v.nom ? ` (${v.nom})` : ''}. Vérifiez-la, ou repartez du dossier {autre.nom || 'sans nom'}. <button type="button" className="btn small" onClick={() => depuis(autre)}>Remplacer par ce dossier</button></Alerte>}
      {mode === 'remplir' && (
        <div className="card">
          {dossiers.length > 0 && <label className="field"><span>Reprendre les informations d’un dossier</span><select value="" onChange={(e) => { const d = dossiers.find((x) => x.id === e.target.value); if (!d) return; const s = duDossier(d); setV({ ...v, ...Object.fromEntries(cs.filter((c) => s[c] && !(v[c] ?? '').trim()).map((c) => [c, s[c]])) }); }}><option value="">Choisir un dossier</option>{dossiers.map((d) => <option key={d.id} value={d.id}>{d.nom || 'Dossier sans nom'}</option>)}</select></label>}
          <div className="grid">{cs.map((c) => { const k = CHAMPS[c], x = { value: v[c] ?? '', placeholder: k.t === 'date' ? undefined : 'Ex. : ' + k.ex, onChange: (e: { target: { value: string } }) => setV({ ...v, [c]: e.target.value }) }; return <label key={c} className={'field' + (k.t === 'long' ? ' large' : '')}><span>{k.l}</span>{k.t === 'long' ? <textarea rows={4} {...x} /> : <input type={k.t === 'date' ? 'date' : 'text'} {...x} />}</label>; })}</div>
          <button type="button" className="btn small" onClick={async () => { if (await confirmer('Effacer tout ce que vous avez saisi dans cette lettre ?', 'Effacer')) { vider(); setMode('vierge'); } }}>Effacer ma saisie</button>
        </div>
      )}
      <Telecharger choix={[{ l: 'PDF', nom: nom + '.pdf', premier: true, faire: async () => (await import('../../pdf/documents')).lettrePDF(f) }, { l: 'Word', nom: nom + '.docx', faire: async () => (await import('../../pdf/documents')).lettreWord(f) }]} />
      <div className="lettre-f" aria-label="Aperçu de la lettre">
        <div className="f-haut"><div className={f.emetteur === 'contribuable' ? '' : 'b'}>{f.gauche.map((x, i) => <div key={i}>{x}</div>)}</div><div>{f.droite.map((x, i) => <div key={i}>{x}</div>)}</div></div>
        {f.dest.length > 0 && <div className="f-dest">À {f.dest.map((x, i) => <div key={i} style={{ display: i ? 'block' : 'inline' }}>{x}</div>)}</div>}
        {f.emetteur === 'acte' ? <h4>{f.titre}</h4> : <p><b>Objet : {f.objet}</b></p>}
        <div className="f-corps">{f.corps}</div>
        <div className="f-sign"><b>{f.signataire}</b><div>{f.nomSignataire}</div></div>
      </div>
      {l.note && <Alerte niveau="alerte">{l.note}</Alerte>}
      <Bases bases={l.bases} nav={nav} />
      <p className="tiny muted">Modèle rédigé d’après la loi. Si votre service utilise un imprimé officiel, c’est lui qui prévaut.</p>
    </div>
  );
}
export function Modes({ mode, choisir }: { mode: Mode; choisir: (m: Mode) => void }) {
  return <div className="bib-modes" role="group" aria-label="Version">{([['vierge', 'Vierge'], ['exemple', 'Exemple rempli'], ['remplir', 'À remplir']] as const).map(([m, t]) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => choisir(m)}>{t}</button>)}</div>;
}
