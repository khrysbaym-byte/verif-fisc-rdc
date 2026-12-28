import { useState } from 'react';
import type { Ajout } from '../engine/agenda';
import { analyser, commence, ETAPES, situation, trier, type Analyse, type Cible, type Conseil, type Marques } from '../engine/copilote';
import { jourLocal } from '../engine/dates';
import { aExpliquer, detecter } from '../engine/ecarts';
import { moduleParId } from '../engine/modules';
import { fmt } from '../engine/num';
import { controlerProcedure } from '../engine/procedure';
import { aRedresser } from '../state/synthese';
import { taux, type Dossier, type Parametres } from '../state/store';
import { executer } from './dossier/Controle';

/** Contrôles commencés d'un dossier, avec leur résultat. */
export const controlesDe = (d: Dossier, params: Parametres) => Object.values(d.controles).filter((c) => commence(c.valeurs)).flatMap((c) => { const module = moduleParId(c.module); return module ? [{ module, periode: c.periode, res: executer(module, c.periode, c.valeurs, d, params) }] : []; });
export const constatsDe = (d: Dossier, params: Parametres) => controlerProcedure({ ...d, avisRecuContribuable: undefined }, { avis: taux(params, 'proc.delai.avis'), inopineMois: taux(params, 'proc.inopine.periode'), rappelAns: taux(params, 'proc.rappel'), observations: taux(params, 'proc.delai.observations') });
export function analyserDossier(d: Dossier, params: Parametres, ajouts: Ajout[] = [], jour = jourLocal()): Analyse {
  return analyser(d, controlesDe(d, params), constatsDe(d, params), jour, aRedresser(d, params), ajouts, aExpliquer(detecter(d, (id) => taux(params, id)).ecarts, d));
}
export interface Suivi { d: Dossier; a: Analyse; s: ReturnType<typeof situation> }
export const suivre = (d: Dossier, params: Parametres, ajouts: Ajout[], m: Marques): Suivi => { const a = analyserDossier(d, params, ajouts); return { d, a, s: situation(a, m) }; };
/** Ligne courte sous le nom d'un dossier. */
export const resume = ({ s }: Suivi) => `Étape ${s.etape + 1} sur 5 : ${s.conseil ? s.conseil.titre[0].toLowerCase() + s.conseil.titre.slice(1) : 'aucune action proposée'}`;

type Aller = (d: Dossier, vers: Cible) => void;
interface Actions { onAller: Aller; onMarque: (cle: string, m: 'fait' | 'masque') => void; onArticle: (base: string) => void }
const COULEUR = ['r', 'o', 'o', 'b'] as const;

export const Etoile = () => <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" /><path d="M24 9l4.2 10.8L39 24l-10.8 4.2L24 39l-4.2-10.8L9 24l10.8-4.2z" /></svg>;
function Sources({ c, onArticle }: { c: Conseil; onArticle: (b: string) => void }) {
  return <span className="cp-src">{c.bases.length ? c.bases.map((b) => <button key={b} type="button" onClick={() => onArticle(b)}>§ {b.replace(' art.', ', art.')}</button>) : <span>Source : {c.source}</span>}</span>;
}
function Boutons({ d, c, premier, onAller, onMarque }: { d: Dossier; c: Conseil; premier: boolean } & Actions) {
  return <div className="cp-b">
    <button type="button" className={'btn' + (premier ? ' primary' : '')} onClick={() => onAller(d, c.action.vers)}>{c.action.l}</button>
    {c.fait && <button type="button" className="btn" onClick={() => onMarque(c.cle, 'fait')}>✓ {c.fait}</button>}
    <button type="button" className="cp-m" onClick={() => onMarque(c.cle, 'masque')}>Masquer</button>
  </div>;
}

/** « Aujourd'hui » : au-dessus de la liste des dossiers. */
export function Aujourdhui({ suivis, ...x }: { suivis: Suivi[] } & Actions) {
  const [tout, setTout] = useState(false);
  if (!suivis.length) return null;
  const l = trier(suivis.flatMap((q) => (q.s.conseil ? [{ d: q.d, conseil: q.s.conseil }] : []))), vus = tout ? l : l.slice(0, 3);
  const date = new Date(jourLocal() + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <section className="cp" aria-label="Aujourd’hui">
      <div className="cp-h"><Etoile /><div><h2>{l.length ? `Aujourd’hui, ${l.length > 1 ? `${l.length} choses` : '1 chose'} à faire` : 'Rien d’urgent aujourd’hui'}</h2><p>{date[0].toUpperCase() + date.slice(1).replace(/ 1 /, ' 1er ')}</p></div></div>
      {vus.map(({ d, conseil: c }, i) => (
        <div key={d.id} className="cp-a"><span className={'cp-n ' + COULEUR[c.urgence]}>{i + 1}</span><div>
          <em>{d.nom || '(dossier sans nom)'}</em><strong>{c.titre}</strong><p>{c.raison}</p>
          <Sources c={c} onArticle={x.onArticle} /><Boutons d={d} c={c} premier={i === 0} {...x} />
        </div></div>
      ))}
      {l.length > 3 && <button type="button" className="btn cp-t" aria-expanded={tout} onClick={() => setTout(!tout)}>{tout ? 'Voir moins' : `Voir tout (${l.length})`}</button>}
    </section>
  );
}

/** « Où en est ce dossier ? » : en haut d'un dossier ouvert. */
export function OuEnEst({ suivi, total, ouvert, setOuvert, onReafficher, ...x }: { suivi: Suivi; total: number; ouvert: boolean; setOuvert: (o: boolean) => void; onReafficher: () => void } & Actions) {
  const { d, a, s } = suivi, c = s.conseil, [tous, setTous] = useState(false);
  const pts = a.notifie || s.pret ? [] : a.points, vus = tous ? pts : pts.slice(0, 4);
  if (!ouvert) return <button type="button" className="cp-r" aria-expanded={false} onClick={() => setOuvert(true)}><Etoile /><span><strong>{resume(suivi)}</strong>{pts.length > 0 && <small>{pts.length > 1 ? `${pts.length} points restent` : '1 point reste'} avant l’avis</small>}</span><span className="btn small" aria-hidden="true">Voir</span></button>;
  return (
    <section className="cp" aria-label="Où en est ce dossier ?">
      <div className="cp-h"><Etoile /><div><h2>{s.pret ? 'Tout est prêt pour l’avis' : 'Où en est ce dossier ?'}</h2><p>Étape {s.etape + 1} sur 5</p></div><button type="button" className="cp-m" onClick={() => setOuvert(false)}>Réduire</button></div>
      <ol className="cp-e">{ETAPES.map((e, i) => <li key={e} className={i < s.etape ? 'f' : i === s.etape ? 'c' : ''} aria-current={i === s.etape ? 'step' : undefined}><i>{i < s.etape ? '✓' : i + 1}</i>{e}</li>)}</ol>
      {s.pret && <><ul className="cp-l">
        {['Identification complète', Object.keys(d.controles).length > 0 && 'Aucune pièce exigée ne manque', `${d.chefs.length > 1 ? `${d.chefs.length} redressements chiffrés et motivés` : '1 redressement chiffré et motivé'}`, 'Aucune erreur de procédure relevée'].filter(Boolean).map((t) => <li key={t as string}><i className="v">✓</i><span>{t}</span></li>)}
      </ul><div className="cp-k2"><div><b>{d.chefs.length}</b><small>redressement{d.chefs.length > 1 ? 's' : ''}</small></div><div><b>{fmt(total, 0)} FC</b><small>total, pénalités comprises</small></div></div></>}
      {c ? <>
        {!s.pret && <><h3 className="cp-k">{c.attente ? 'En attente' : 'Étape suivante'}</h3><p className="cp-g">{c.titre}</p></>}
        <p className="cp-x">{c.raison}</p><Sources c={c} onArticle={x.onArticle} /><Boutons d={d} c={c} premier {...x} />
      </> : <p className="cp-x">Aucune action proposée pour le moment. Les délais du dossier restent dans l’agenda.</p>}
      {pts.length > 0 && <><h3 className="cp-k">Avant l’avis, il reste {pts.length > 1 ? `${pts.length} points` : '1 point'}</h3>
        <ul className="cp-l">{vus.map((p) => <li key={p.id}><i className={p.grave ? 'r' : 'o'}>!</i><span>{p.texte}<small>{p.detail}</small></span><button type="button" className="btn small" onClick={() => x.onAller(d, p.bouton.vers)}>{p.bouton.l}</button></li>)}</ul>
        {pts.length > 4 && <button type="button" className="btn small cp-t" aria-expanded={tous} onClick={() => setTous(!tous)}>{tous ? 'Voir moins' : `Voir les ${pts.length} points`}</button>}</>}
      {s.masques.length > 0 && <button type="button" className="cp-m" onClick={onReafficher}>Réafficher les conseils masqués ou faits ({s.masques.length})</button>}
    </section>
  );
}
