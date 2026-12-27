import { useState } from 'react';
import { PROCEDURES } from '../../knowledge/biblio/procedures';
import { LETTRES } from '../../knowledge/biblio/lettres';
import { SERVICES } from '../../knowledge/biblio/catalogue';
import { alerteFerie, finDelaiJours, finDelaiMois } from '../../engine/dates';
import { Alerte } from '../../ui/kit';
import { Bases, nomFichier, Telecharger, type Nav } from './commun';

const jj = (d: string) => d.split('-').reverse().join('/');
export function ProcedureVue({ id, nav }: { id: string; nav: Nav }) {
  const p = PROCEDURES.find((x) => x.id === id)!;
  // Une même date de départ (réception de l'AMR…) sert à toutes les étapes qui en partent.
  const [dates, setDates] = useState<Record<string, string>>({});
  const effets = (i: number) => (p.etapes[i].calc ?? []).filter((c) => dates[c.de]).map((c) => {
    const f = c.u === 'j' ? finDelaiJours(dates[c.de], c.n) : finDelaiMois(dates[c.de], c.n);
    return { l: c.effet, f, a: alerteFerie(f) };
  });
  return (
    <div>
      <h2 className="bib-h">{p.titre}</h2>
      <p className="muted">{p.quand}</p>
      <div className="row gap wrap">{p.services.map((s) => <span key={s} className="badge">{SERVICES[s]}</span>)}<span className="badge">{p.etapes.length} étapes</span></div>
      <Telecharger choix={[{ l: 'Télécharger en PDF', nom: `Procedure-${nomFichier(p.titre)}.pdf`, premier: true, faire: async () => (await import('../../pdf/documents')).procedurePDF(p, Object.fromEntries(p.etapes.map((_, i) => [i, effets(i).map((x) => `${x.l} : ${jj(x.f)}`).join('\n')]))) }]} />
      <ol className="bib-etapes">
        {p.etapes.map((e, i) => (
          <li key={i}>
            <h3>{e.t}</h3>
            <div className="tiny muted">👤 {e.qui}</div>
            <ul>{e.quoi.map((q) => <li key={q}>{q}</li>)}</ul>
            {e.delai && <div className="bib-delai">⏱ {e.delai}</div>}
            {[...new Set((e.calc ?? []).map((c) => c.de))].map((de) => <label key={de} className="bib-date"><span>{de}</span><input type="date" value={dates[de] ?? ''} onChange={(x) => setDates({ ...dates, [de]: x.target.value })} /></label>)}
            {effets(i).map((x) => <div key={x.l} className="bib-effet" role="status"><b>{jj(x.f)}</b> {x.l}{x.a && <Alerte niveau="alerte">{x.a}</Alerte>}</div>)}
            {e.attention && <Alerte niveau="alerte">{e.attention}</Alerte>}
            {!!e.lettres?.length && <div className="row gap wrap">{e.lettres.map((l) => <button key={l} type="button" className="btn small" onClick={() => nav.aller({ v: 'lettre', id: l })}>✉ {LETTRES.find((x) => x.id === l)!.titre}</button>)}</div>}
            <Bases bases={e.bases} nav={nav} />
          </li>
        ))}
      </ol>
      {p.note && <Alerte niveau="info">{p.note}</Alerte>}
      <p className="tiny muted">Les dates suivent l’article 110 bis de la Loi n° 004/2003. Touchez une base légale pour lire le texte.</p>
    </div>
  );
}
