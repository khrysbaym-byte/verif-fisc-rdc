import { useEffect, useState } from 'react';
import { actes, classer, dureeLisible, finDuDelai, jj, quand, type Echeance, type Groupe } from '../engine/agenda';
import { alerteFerie, jourLocal } from '../engine/dates';
import { ajouterDelais, echeances, marquer, supprimerDelai, type Agenda } from '../state/agenda';
import type { Dossier } from '../state/store';
import { poserTete } from '../ui/decor/tete';
import { confirmer } from '../ui/dialogue';
import { Alerte } from '../ui/kit';

export type VueAgenda = { v: 'liste' } | { v: 'detail'; id: string } | { v: 'ajout'; dossier?: string };
const GROUPES: { g: Groupe; l: string; c: string }[] = [
  { g: 'retard', l: 'En retard', c: 'r' }, { g: 'semaine', l: 'Dans les 7 jours', c: 'o' }, { g: 'ecoule', l: 'Délai minimal écoulé', c: 'b' }, { g: 'tard', l: 'Plus tard', c: 'b' },
];
const jourCourt = (d: string) => { const x = new Date(d + 'T12:00:00'); return { j: x.getDate(), m: x.toLocaleDateString('fr-FR', { month: 'short' }), a: x.getFullYear() }; };
const jourLong = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/ 1 /, ' 1er ');
const pluriel = (n: number, s: string) => `${n} ${s}`;

/** Rappel affiché au-dessus des dossiers. */
export function RappelAgenda({ agenda, dossiers, onOuvrir }: { agenda: Agenda; dossiers: Dossier[]; onOuvrir: () => void }) {
  const jour = jourLocal(), g = classer(echeances(agenda, dossiers, jour), jour, new Set(Object.keys(agenda.faites)));
  const r = g.retard.length, s = g.semaine.length, p = g.semaine[0] ?? g.tard[0], q = p && quand(p, jour);
  return (
    <button type="button" className={'ag-r ' + (r ? 'r' : s ? 'o' : 'b calme')} onClick={onOuvrir}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4M12 13v3l2 1" /></svg>
      <span><strong>{r || s ? [r && pluriel(r, 'en retard'), s && pluriel(s, 'cette semaine')].filter(Boolean).join(', ') : 'Agenda des échéances'}</strong>
        {p && <small>{s ? q![0].toUpperCase() + q!.slice(1) + (/^\d/.test(q!) ? ' restants' : '') : 'Prochaine, le ' + jj(p.date)} : {p.titre}{p.dossier ? `, ${p.sous.split(' · ')[0]}` : ''}</small>}</span>
      <span className="btn small" aria-hidden="true">Agenda</span>
    </button>
  );
}

function Ligne({ e, jour, c, onOuvrir }: { e: Echeance; jour: string; c: string; onOuvrir: () => void }) {
  const d = jourCourt(e.date);
  return (
    <button type="button" className={'ag-e ' + c} onClick={onOuvrir}>
      <span className="ag-d"><b>{d.j}</b><small>{d.m}{d.a !== Number(jour.slice(0, 4)) && <><br />{d.a}</>}</small></span>
      <span><strong>{e.titre}</strong><small>{e.sous}{e.ferie ? ' · jour annoncé férié, à vérifier' : ''}</small></span>
      <span className="ag-q">{c === 'f' ? 'fait' : quand(e, jour)}</span>
    </button>
  );
}

export function AgendaVue({ agenda, dossiers, vue, setVue, onAgenda, onFermer, onDossier, onArticle }: {
  agenda: Agenda; dossiers: Dossier[]; vue: VueAgenda; setVue: (v: VueAgenda) => void; onAgenda: (a: Agenda) => void; onFermer: () => void; onDossier: (d: Dossier) => void; onArticle: (base: string, vue: VueAgenda) => void;
}) {
  const jour = jourLocal(), faites = new Set(Object.keys(agenda.faites));
  const tout = echeances(agenda, dossiers, jour), total = classer(tout, jour, faites);
  const [filtre, setFiltre] = useState<'' | 'dossiers' | 'fiscal'>('');
  const [panne, setPanne] = useState(false);
  const [nr, ns, nt] = [total.retard.length, total.semaine.length, total.tard.length];
  useEffect(() => { poserTete({ titre: 'Agenda', nu: true, chiffres: [{ v: nr, l: 'en retard', rouge: true }, { v: ns, l: 'cette semaine' }, { v: nt, l: 'plus tard' }] }); }, [nr, ns, nt]);
  const aller = (v: VueAgenda) => { setPanne(false); setVue(v); window.scrollTo(0, 0); };
  const agir = async (p: Promise<Agenda>) => { try { onAgenda(await p); aller({ v: 'liste' }); } catch { setPanne(true); } };
  const erreur = panne && <Alerte niveau="erreur">L’enregistrement a échoué. Rien n’a été changé : réessayez.</Alerte>;

  if (vue.v === 'ajout') return <Ajouter dossiers={dossiers} dossier={vue.dossier} erreur={erreur} onRetour={() => aller({ v: 'liste' })} onAjouter={(l) => agir(ajouterDelais(l))} />;

  const e = vue.v === 'detail' ? tout.find((x) => x.id === vue.id) : undefined;
  if (e) {
    const d = dossiers.find((x) => x.id === e.dossier), fait = faites.has(e.id);
    const c = GROUPES.find((x) => total[x.g].includes(e))?.c ?? 'f', q = quand(e, jour);
    return (
      <div>
        <button type="button" className="btn small" onClick={() => aller({ v: 'liste' })}>← Agenda</button>
        <section className="card ag-det">
          {d && <span className="badge">{d.nom || '(dossier sans nom)'}</span>}{e.origine === 'fiscal' && <span className="badge">Date fiscale</span>}
          <h2>{e.titre}</h2>
          <div className="ag-big">{e.mini && <small>possible après le </small>}{jourLong(e.date)}</div>
          <span className={'ag-q ' + c}>{fait ? 'fait' : /^\d/.test(q) ? 'dans ' + q : q}</span>
          <h3>Le calcul</h3>
          <ul className="ag-calc">{e.calcul.map((x, i) => <li key={i}><b>{jj(x.d)}</b><span>{x.t}</span></li>)}</ul>
          {e.ferie && <Alerte niveau="alerte">{e.ferie}</Alerte>}
          {e.notes.map((n) => <Alerte key={n} niveau="info">{n}</Alerte>)}
          <h3>Base légale</h3>
          <div className="bib-bases">{e.bases.map((b) => <button key={b} type="button" onClick={() => onArticle(b, vue)}>§ {b}</button>)}</div>
          {erreur}
          <div className="ag-b">
            <button type="button" className={'btn' + (fait ? '' : ' primary')} onClick={() => agir(marquer(e.id, !fait))}>{fait ? 'Remettre dans l’agenda' : '✓ Marquer comme fait'}</button>
            {d && <button type="button" className="btn" onClick={() => onDossier(d)}>Ouvrir le dossier</button>}
            {e.origine === 'ajout' && <button type="button" className="btn" onClick={async () => { if (await confirmer(`Supprimer ce délai de l’agenda ? « ${e.titre} », ${jj(e.date)}. Le dossier n’est pas touché.`, 'Supprimer')) await agir(supprimerDelai(e.id)); }}>Supprimer ce délai</button>}
          </div>
        </section>
      </div>
    );
  }

  const g = classer(tout.filter((x) => !filtre || (x.origine === 'fiscal') === (filtre === 'fiscal')), jour, faites);
  const bloc = ({ g: k, l, c }: (typeof GROUPES)[number]) => g[k].length > 0 && (
    <section key={k} aria-label={l}><h3 className={'ag-g ' + c}><i aria-hidden="true" />{l}<span>{g[k].length}</span></h3><div className="ag-l">{g[k].map((x) => <Ligne key={x.id} e={x} jour={jour} c={c} onOuvrir={() => aller({ v: 'detail', id: x.id })} />)}</div></section>
  );
  return (
    <div>
      <button type="button" className="btn small" onClick={onFermer}>← Mes dossiers</button>
      <div className="row between wrap gap" style={{ marginTop: 12 }}><h2 className="h2">Mes échéances</h2><button type="button" className="btn primary" onClick={() => aller({ v: 'ajout' })}>+ Ajouter un délai</button></div>
      <div className="row gap wrap" style={{ marginTop: 10 }}>{([['', 'Tout'], ['dossiers', 'Mes dossiers'], ['fiscal', 'Dates fiscales']] as const).map(([v, l]) => <button key={v} type="button" className={'chip' + (filtre === v ? ' on' : '')} aria-pressed={filtre === v} onClick={() => setFiltre(v)}>{l}</button>)}</div>
      {!g.retard.length && !g.semaine.length && <Alerte niveau="ok">Rien en retard, rien dans les 7 jours.</Alerte>}
      <div className={'ag-2' + (g.retard.length + g.semaine.length + g.ecoule.length ? '' : ' seul')}><div>{GROUPES.slice(0, 3).map(bloc)}</div><div>{bloc(GROUPES[3])}</div></div>
      {filtre === 'dossiers' && !g.retard.length && !g.semaine.length && !g.tard.length && !g.ecoule.length && <Alerte niveau="info">Aucun délai pour vos dossiers. Touchez « Ajouter un délai » après chaque acte : AMR, commandement, réclamation…</Alerte>}
      {g.fait.length > 0 && <details className="ag-f"><summary>Faites ({g.fait.length})</summary><div className="ag-l">{g.fait.map((x) => <Ligne key={x.id} e={x} jour={jour} c="f" onOuvrir={() => aller({ v: 'detail', id: x.id })} />)}</div></details>}
      <p className="tiny muted">« En retard » veut dire que le délai est passé, pas que la faute vient de vous. Les fins de semaine sont reportées ; les jours fériés sont signalés, à vérifier. Les rappels s’affichent quand l’application est ouverte.</p>
    </div>
  );
}

function Ajouter({ dossiers, dossier, erreur, onRetour, onAjouter }: { dossiers: Dossier[]; dossier?: string; erreur: React.ReactNode; onRetour: () => void; onAjouter: (l: Parameters<typeof ajouterDelais>[0]) => Promise<void> }) {
  const liste = actes(), groupes = [...new Set(liste.map((a) => a.groupe))];
  const [dos, setDos] = useState(dossier ?? '');
  const [de, setDe] = useState('');
  const [depart, setDepart] = useState('');
  const [coches, setCoches] = useState<string[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const a = liste.find((x) => x.de === de), ok = /^20\d\d-\d\d-\d\d$/.test(depart);
  const choisis = a?.delais.filter((d) => a.delais.length === 1 || coches.includes(d.cle)) ?? [];
  return (
    <div>
      <button type="button" className="btn small" onClick={onRetour}>← Agenda</button>
      <section className="card ag-det">
        <h2>Ajouter un délai</h2>
        <label className="ag-lab"><span>Dossier</span><select value={dos} onChange={(e) => setDos(e.target.value)}><option value="">Sans dossier</option>{dossiers.map((d) => <option key={d.id} value={d.id}>{d.nom || '(dossier sans nom)'}</option>)}</select></label>
        <label className="ag-lab"><span>Que s’est-il passé ?</span><select value={de} onChange={(e) => { setDe(e.target.value); setCoches(liste.find((x) => x.de === e.target.value)?.delais.filter((d) => d.coche).map((d) => d.cle) ?? []); }}><option value="">Choisir un acte…</option>{groupes.map((g) => <optgroup key={g} label={g}>{liste.filter((x) => x.groupe === g).map((x) => <option key={x.de}>{x.de}</option>)}</optgroup>)}</select></label>
        <label className="ag-lab"><span>À quelle date ?</span><input type="date" value={depart} min="2000-01-01" onChange={(e) => setDepart(e.target.value)} /></label>
        {a && ok && <>
          <h3>L’application calcule</h3>
          {a.delais.length > 1 && <p className="tiny muted">Cochez les délais qui s’appliquent.</p>}
          {a.delais.map((d) => {
            const f = finDuDelai(depart, d.n, d.u, d.de).date, corps = <><b>{jj(f)}</b><span>{d.titre}<small className="muted">{dureeLisible(d.n, d.u)}{d.mini ? ' au moins' : ''}{a.delais.length > 1 ? ` · ${d.procedure}` : ''}{alerteFerie(f) ? ' · jour annoncé férié, à vérifier' : ''}</small></span></>;
            return a.delais.length > 1 ? <label key={d.cle} className="ag-res choix"><input type="checkbox" checked={coches.includes(d.cle)} onChange={(e) => setCoches(e.target.checked ? [...coches, d.cle] : coches.filter((x) => x !== d.cle))} />{corps}</label> : <div key={d.cle} className="ag-res">{corps}</div>;
          })}
        </>}
        {erreur}
        <div className="ag-b"><button type="button" className="btn primary" disabled={!ok || !choisis.length || envoi} onClick={async () => { setEnvoi(true); await onAjouter(choisis.map((d) => ({ de: d.de, n: d.n, u: d.u, titre: d.titre, mini: d.mini, bases: d.bases, depart, dossier: dos || undefined }))); setEnvoi(false); }}>{choisis.length > 1 ? `Ajouter les ${choisis.length} échéances` : 'Ajouter l’échéance'}</button></div>
      </section>
    </div>
  );
}
