import { useMemo, useState } from 'react';
import type { Cible } from '../../engine/copilote';
import type { Chef } from '../../engine/avis';
import { jourLocal } from '../../engine/dates';
import { detecter, etatDe, exerciceBalance, francs, signature, type Ecart, type Suivi } from '../../engine/ecarts';
import { fmt } from '../../engine/num';
import { taux, type Dossier, type Parametres } from '../../state/store';
import { Num } from '../../ui/kit';
import { Etoile } from '../Copilote';

type P = { d: Dossier; maj: (p: Partial<Dossier> | ((x: Dossier) => Partial<Dossier>)) => void; params: Parametres; onAller: (v: Cible) => void; onArticle: (base: string) => void };
const jj = (d: string) => d.split('-').reverse().join('/');
const pour = (e: Ecart) => (e.anomalie ? 'anomalie' : e.part !== undefined ? fmt(e.part * 100, 1) + ' %' : '');

export function OngletEcarts({ d, maj, params, onAller, onArticle }: P) {
  const x = useMemo(() => detecter(d, (id) => taux(params, id)), [d, params]);
  const [choisi, setChoisi] = useState<string | null>(null);
  const ouverts = x.ecarts.filter((e) => etatDe(e, d).etat === 'ouvert'), traites = x.ecarts.filter((e) => etatDe(e, d).etat !== 'ouvert');
  const vu = x.ecarts.find((e) => e.cle === choisi), affiche = vu ?? ouverts[0] ?? traites[0];
  const annees = [...new Set([...x.ecarts, ...x.sans, ...x.impossibles].map((e) => e.exercice).filter(Boolean))].sort();
  const faites = x.sans.length + x.ecarts.length;
  const exo = annees.filter((a) => [...x.ecarts, ...x.sans].some((e) => e.id === 'ca-tva' && e.exercice === a));
  const choisir = (c: string | null) => { setChoisi(c); window.setTimeout(() => { const e = document.querySelector('.an-2'); if (e && e.getBoundingClientRect().top < 0) window.scrollTo(0, Math.max(0, e.getBoundingClientRect().top + window.scrollY - 90)); }, 30); };
  const ligne = (e: Ecart, fait?: string) => (
    <li key={e.cle}><button type="button" className={`an-e ${fait ? 'v' : e.anomalie ? 'r' : 'o'}${affiche?.cle === e.cle ? ' on' : ''}`} aria-pressed={affiche?.cle === e.cle} onClick={() => choisir(e.cle)}>
      <strong>{e.titre}</strong><b>{francs(e.montant)} FC</b><small>{fait ?? e.sens}{annees.length > 1 && e.exercice ? ` · ${e.exercice}` : ''}</small><small>{pour(e)}</small>
    </button></li>
  );
  return (
    <div className={'an-2' + (vu ? ' vu' : '')}>
      <section className="cp an an-liste" aria-label="Écarts du dossier">
        <div className="cp-h"><Etoile /><div><h2>{ouverts.length ? `${ouverts.length > 1 ? `${ouverts.length} points` : '1 point'} à expliquer` : faites ? 'Aucun écart à expliquer' : 'Aucune comparaison possible'}</h2>
          <p>{[annees.length === 1 ? `Exercice ${annees[0]}` : annees.length ? `Exercices ${annees.join(', ')}` : '', `${faites} comparaison${faites > 1 ? 's' : ''} faite${faites > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}</p></div></div>
        {ouverts.length > 0 && <ul className="an-l">{ouverts.map((e) => ligne(e))}</ul>}
        {traites.length > 0 && <><h3>Déjà traités</h3><ul className="an-l">{traites.map((e) => ligne(e, etatDe(e, d).etat === 'explique' ? '✓ Expliqué' : '✓ Redressement créé'))}</ul></>}
        {x.sans.length > 0 && <p className="an-ok"><b>✓ Sans écart :</b> {x.sans.map((s) => s.titre + (annees.length > 1 && s.exercice ? ` (${s.exercice})` : '')).join(' ; ')}.</p>}
        {x.impossibles.length > 0 && <><h3>Comparaisons impossibles pour le moment</h3><ul className="cp-l">{x.impossibles.map((i) => (
          <li key={i.id + i.exercice}><i className="b">?</i><span>{i.titre}<small>Exercice {i.exercice} : {i.motif}.</small></span><button type="button" className="btn small" aria-label={`Compléter : ${i.titre}`} onClick={() => onAller(i.vers)}>Compléter</button></li>
        ))}</ul></>}
        {d.balance && !exerciceBalance(d) && <p className="an-ok">La balance n’a pas d’exercice : indiquez-le pour la comparer aux déclarations. <button type="button" className="btn small" onClick={() => onAller({ onglet: 'balance' })}>Indiquer l’exercice</button></p>}
        {!d.balance && <p className="an-ok">Sans balance, seul le chiffre d’affaires des déclarations est comparé. <button type="button" className="btn small" onClick={() => onAller({ onglet: 'balance' })}>Importer une balance</button></p>}
        {!annees.length && <p className="an-ok">Saisissez dans le contrôle guidé la déclaration annuelle IBP ou IS et les 12 mois de TVA. <button type="button" className="btn small" onClick={() => onAller({ onglet: 'controle' })}>Ouvrir le contrôle guidé</button></p>}
        {exo.map((a) => <div key={a} className="an-x"><Num label={`Ventes exonérées de TVA, ${a} (FC)`} value={d.ecarts?.exonere?.[a]} onChange={(v) => maj((y) => { const exonere = { ...y.ecarts?.exonere }; if (v === undefined) delete exonere[a]; else exonere[a] = v; return { ecarts: { ...y.ecarts, exonere } }; })} hint="Elles s’ajoutent aux ventes déclarées à la TVA. N’y mettez pas les exportations ni les ventes à taux réduit déjà saisies." /></div>)}
        <p className="an-ok">Un écart n’est pas une fraude. Il se vérifie avec le contribuable.</p>
      </section>
      {affiche && <Detail key={affiche.cle} e={affiche} d={d} maj={maj} onRetour={() => choisir(null)} onAller={onAller} onArticle={onArticle} />}
    </div>
  );
}

function Detail({ e, d, maj, onRetour, onAller, onArticle }: Omit<P, 'params'> & { e: Ecart; onRetour: () => void }) {
  const [note, setNote] = useState<string | null>(null);
  const s = etatDe(e, d), max = Math.max(...e.cotes.map((c) => Math.abs(c.v)), 1);
  const suivre = (x: Omit<Suivi, 'sig' | 'date'> | null, chefs?: (l: Chef[]) => Chef[]) => maj((y) => {
    const suivi = { ...y.ecarts?.suivi };
    if (x) suivi[e.cle] = { ...x, sig: signature(e), date: jourLocal() }; else delete suivi[e.cle];
    return { ecarts: { ...y.ecarts, suivi }, ...(chefs ? { chefs: chefs(y.chefs) } : {}) };
  });
  const redresser = () => {
    const id = crypto.randomUUID();
    suivre({ etat: 'redresse', chef: id }, (l) => [...l, { id, impot: e.impot as Chef['impot'], exercice: e.exercice, libelle: e.chef!.libelle, faits: e.faits, droit: '', conclusion: '', nature: e.chef!.nature, montant: 0, procedure: 'contradictoire', recidive: false }]);
    onAller({ onglet: 'chefs', chef: id });
  };
  const ancienne = s.etat === 'ouvert' ? s.ancienne : undefined;
  return (
    <section className="cp an an-detail" aria-label="Détail de l’écart">
      <button type="button" className="btn small an-r" onClick={onRetour}>← Écarts</button>
      {e.exercice && <span className="badge">Exercice {e.exercice}</span>}
      <h2 className="an-t">{e.titre}</h2>
      <p className={'an-gros' + (e.anomalie ? ' an-rouge' : '')}>{francs(e.montant)} FC<small>{e.phrase}</small></p>
      {ancienne && <p className="an-note">Les chiffres ont changé depuis le {jj(ancienne.date)}.{ancienne.note ? ` Votre note était : « ${ancienne.note} »` : ' Un redressement avait été créé : vérifiez-le.'}</p>}
      {s.etat === 'explique' && <p className="an-note">✓ Expliqué le {jj(s.suivi.date)} : « {s.suivi.note} »</p>}
      {s.etat === 'redresse' && <p className="an-note">✓ Redressement créé le {jj(s.suivi.date)}. Complétez le droit, la conclusion et le montant.</p>}
      {e.cotes.length > 0 && <div className="an-b">{e.cotes.map((c, i) => <section key={c.l} className={i ? '' : 'p'}><div><span>{c.l}</span><b>{francs(c.v)}</b></div><i style={{ width: `${Math.max(0, c.v / max) * 100}%` }} /></section>)}</div>}
      <h3>Le calcul</h3>
      <ul className="an-c">{e.calcul.map((c) => <li key={c.l}><span>{c.l}</span><b>{francs(c.v)}</b></li>)}<li><span>{e.id === 'caisse' ? 'À expliquer' : 'Écart'}</span><b>{francs(e.montant)} FC</b></li></ul>
      <h3>Pistes à vérifier d’abord</h3>
      <ul className="pts">{e.pistes.map((p) => <li key={p}>{p}</li>)}</ul>
      {e.note && <p className="an-ok">{e.note}</p>}
      <span className="cp-src"><span>Source de la comparaison : {e.source}</span>{e.bases.map((b) => <button key={b} type="button" onClick={() => onArticle(b)}>§ {b.replace(' art.', ', art.')}</button>)}</span>
      {note !== null ? <div className="an-f">
        <label className="field"><span>Explication retenue</span><textarea rows={3} autoFocus value={note} onChange={(x) => setNote(x.target.value)} placeholder="Ex. : vente d’un véhicule en mars, facture vue" /></label>
        <div className="cp-b"><button type="button" className="btn primary" disabled={note.trim().length < 3} onClick={() => { suivre({ etat: 'explique', note: note.trim() }); setNote(null); }}>Enregistrer l’explication</button><button type="button" className="cp-m" onClick={() => setNote(null)}>Annuler</button></div>
      </div> : s.etat === 'ouvert' ? <div className="cp-b">
        <button type="button" className="btn primary" onClick={() => onAller({ lettre: 'eclaircissements', pieces: e.pieces, champs: { impot: e.impot, periode: e.exercice ? `l’exercice ${e.exercice}` : '', faits: e.faits } })}>Demander une explication</button>
        <button type="button" className="btn" onClick={() => setNote(ancienne?.note ?? '')}>✓ Écart expliqué</button>
        {e.chef && <button type="button" className="btn" onClick={redresser}>Créer un redressement</button>}
      </div> : <div className="cp-b">
        {s.etat === 'redresse' && <button type="button" className="btn primary" onClick={() => onAller({ onglet: 'chefs', chef: s.suivi.chef })}>Voir le redressement</button>}
        {s.etat === 'explique' && <><button type="button" className="btn" onClick={() => setNote(s.suivi.note ?? '')}>Modifier l’explication</button><button type="button" className="btn" onClick={() => suivre(null)}>Rouvrir l’écart</button></>}
      </div>}
      {s.etat === 'ouvert' && note === null && e.chef && <p className="an-ok">Un écart n’est pas encore un impôt dû : pour un redressement, vous compléterez le droit, la conclusion et le montant{['TVA', 'IPR', 'IRPP'].includes(e.impot) ? ', mois par mois' : ''}.</p>}
    </section>
  );
}
