import { useRef, useState } from 'react';
import { comprendre, dureeAssistant, libelleDemande, PRETES, repondre, type Contexte, type Demande, type Reponse } from '../../engine/assistant';
import type { Acte } from '../../engine/agenda';
import type { Cible } from '../../engine/copilote';
import { jourLocal } from '../../engine/dates';
import { aExpliquer, detecter } from '../../engine/ecarts';
import { ajouterDelais, echeances, type Agenda } from '../../state/agenda';
import { taux, type Dossier, type Parametres } from '../../state/store';
import { aRedresser } from '../../state/synthese';
import { Alerte } from '../../ui/kit';
import { Etoile, type Suivi } from '../Copilote';

type Article = (base: string, demande?: Demande) => void;
interface P { d: Dossier; suivi: Suivi; agenda: Agenda; params: Parametres; depart?: Demande; onAgenda: (a: Agenda) => void; onAller: (c: Cible) => void; onArticle: Article }
const Bases = ({ l, onArticle }: { l?: string[]; onArticle: (b: string) => void }) => (l?.length ? <span className="cp-src">{l.map((b) => <button key={b} type="button" onClick={() => onArticle(b)}>§ {b.replace(' art.', ', art.')}</button>)}</span> : null);

/** Onglet « Assistant » : les questions ne sont ni envoyées ni gardées. */
export function OngletAssistant({ d, suivi, agenda, params, depart, onAgenda, onAller, onArticle }: P) {
  const [saisie, setSaisie] = useState('');
  const [tour, setTour] = useState<{ q: string; demande?: Demande; choix?: Demande[] } | null>(depart ? { q: libelleDemande(depart), demande: depart } : null);
  const haut = useRef<HTMLElement>(null);
  const montrer = (t: typeof tour) => { setTour(t); setSaisie(''); (document.activeElement as HTMLElement | null)?.blur(); window.setTimeout(() => haut.current?.scrollIntoView({ block: 'start' }), 30); };
  const poser = (x: Demande) => montrer({ q: libelleDemande(x), demande: x });
  const demander = () => { const q = saisie.trim(); if (q) montrer({ q, ...comprendre(q) }); };
  const contexte = (): Contexte => {
    const jour = jourLocal(), detection = detecter(d, (id) => taux(params, id));
    return { d, a: suivi.a, conseil: suivi.s.conseil, pret: suivi.s.pret, detection, ouverts: aExpliquer(detection.ecarts, d), ajouts: agenda.ajouts, faites: new Set(Object.keys(agenda.faites)), jour, total: aRedresser(d, params),
      echeances: echeances(agenda, [d], jour).filter((e) => e.dossier === d.id) };
  };
  const rep = tour?.demande && repondre(tour.demande, contexte());
  const champ = <form className="as-q" onSubmit={(e) => { e.preventDefault(); demander(); }}><input aria-label="Votre question" placeholder="Votre question" enterKeyHint="send" maxLength={200} value={saisie} onChange={(e) => setSaisie(e.target.value)} /><button className="btn primary" disabled={!saisie.trim()}>Demander</button></form>;
  const liste = (l: Demande[]) => <div className="as-s">{l.map((x) => <button key={libelleDemande(x)} type="button" className="btn" onClick={() => poser(x)}>{libelleDemande(x)}</button>)}</div>;
  if (!tour) return (
    <section className="cp" ref={haut} aria-label="Assistant du dossier">
      <div className="cp-h"><Etoile /><div><h2>Assistant du dossier</h2><p>Il répond avec vos saisies et les textes de l’application.</p></div></div>
      {champ}{liste(PRETES)}<p className="cp-x muted">Fonctionne sans Internet. Vos questions ne sont ni envoyées ni gardées.</p>
    </section>
  );
  return <>
    <section className="cp" ref={haut} aria-label="Réponse" aria-live="polite">
      <div className="as-v">{tour.q}</div>
      {rep && tour.demande ? <Rep key={tour.q} r={rep} d={d} onAgenda={onAgenda} onAller={onAller} onArticle={(b) => onArticle(b, tour.demande)} />
        : tour.choix ? <><h2 className="as-t">Voulez-vous dire…</h2>{liste(tour.choix)}<div className="as-s"><button type="button" className="btn" onClick={() => onArticle(tour.q)}>🔎 Chercher ces mots dans la Recherche</button></div></>
          : <><h2 className="as-t">Je ne sais pas répondre</h2><p className="cp-x">Je réponds seulement avec vos saisies et les textes de l’application. Je n’invente pas de réponse.</p>
            <div className="as-s"><button type="button" className="btn" onClick={() => onArticle(tour.q)}>🔎 Chercher ces mots dans la Recherche</button><button type="button" className="btn" onClick={() => montrer(null)}>Voir les questions possibles</button></div></>}
    </section>
    <section className="cp">{champ}{rep && <button type="button" className="cp-m" onClick={() => montrer(null)}>Voir les questions possibles</button>}</section>
  </>;
}

function Rep({ r, d, onAgenda, onAller, onArticle }: { r: Reponse; d: Dossier; onAgenda: (a: Agenda) => void; onAller: (c: Cible) => void; onArticle: (b: string) => void }) {
  return <>
    <h2 className="as-t">{r.titre}</h2>
    {r.texte && <p className="cp-x">{r.texte}</p>}
    {r.lignes.length > 0 && <ul className="as-r">{r.lignes.map((l, i) => <li key={i}><div>{l.t}{l.d && <small>{l.d}</small>}<Bases l={l.bases} onArticle={onArticle} /></div>{l.bouton && <button type="button" className="btn small" onClick={() => onAller(l.bouton!.vers)}>{l.bouton.l}</button>}</li>)}</ul>}
    <Bases l={r.bases} onArticle={onArticle} />
    {r.notes.map((n) => <p key={n} className="cp-x muted">{n}</p>)}
    {r.source && <p className="cp-src"><span>Source : {r.source}</span></p>}
    {r.boutons.length > 0 && <div className="cp-b">{r.boutons.map((b, i) => <button key={b.l} type="button" className={'btn' + (i ? '' : ' primary')} onClick={() => onAller(b.vers)}>{b.l}</button>)}</div>}
    {r.acte && <Dater key={r.acte.de} acte={r.acte} d={d} onAgenda={onAgenda} />}
  </>;
}

/** Date de l'acte, ajoutée à l'agenda du dossier : les dates exactes s'affichent aussitôt. */
function Dater({ acte, d, onAgenda }: { acte: Acte; d: Dossier; onAgenda: (a: Agenda) => void }) {
  const [date, setDate] = useState(''), [coches, setCoches] = useState(acte.delais.filter((x) => x.coche).map((x) => x.cle)), [etat, setEtat] = useState<'' | 'envoi' | 'ok' | 'panne'>('');
  const choisis = acte.delais.filter((x) => acte.delais.length === 1 || coches.includes(x.cle)), ok = /^20\d\d-\d\d-\d\d$/.test(date);
  const ajouter = async () => {
    setEtat('envoi');
    try { onAgenda(await ajouterDelais(choisis.map((x) => ({ de: x.de, n: x.n, u: x.u, titre: x.titre, mini: x.mini, bases: x.bases, depart: date, dossier: d.id })))); setEtat('ok'); setDate(''); } catch { setEtat('panne'); }
  };
  return <div className="as-d">
    <label className="ag-lab"><span>{acte.de}, le</span><input type="date" min="2000-01-01" value={date} onChange={(e) => { setDate(e.target.value); setEtat(''); }} /></label>
    {ok && acte.delais.length > 1 && acte.delais.map((x) => <label key={x.cle} className="row gap as-k"><input type="checkbox" checked={coches.includes(x.cle)} onChange={(e) => setCoches(e.target.checked ? [...coches, x.cle] : coches.filter((k) => k !== x.cle))} /><span>{dureeAssistant(x)} : {x.titre}</span></label>)}
    {etat === 'ok' && <Alerte niveau="ok">Ajouté à l’agenda du dossier.</Alerte>}{etat === 'panne' && <Alerte niveau="erreur">L’enregistrement a échoué. Réessayez.</Alerte>}
    <button type="button" className="btn primary" disabled={!ok || !choisis.length || etat === 'envoi'} onClick={() => void ajouter()}>Ajouter à l’agenda</button>
  </div>;
}
