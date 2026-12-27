import { useMemo, useState } from 'react';
import { SERVICES } from '../../knowledge/biblio/catalogue';
import { DECLARATIONS, exempleDe, lecteur, ligneRemplie, type Section, type Valeurs } from '../../knowledge/biblio/declarations';
import { chiffre } from '../../ui/chiffre';
import { confirmer } from '../../ui/dialogue';
import { Alerte } from '../../ui/kit';
import { Bases, nomFichier, Telecharger, useBrouillon, type Nav } from './commun';
import { Modes } from './Lettre';

type Mode = 'vierge' | 'exemple' | 'remplir';
type Tableau = Extract<Section, { table: string }>;
export function DeclarationVue({ id, nav }: { id: string; nav: Nav }) {
  const d = DECLARATIONS.find((x) => x.id === id)!;
  const [mode, setMode] = useState<Mode>('exemple');
  const [saisie, setSaisie, vider] = useBrouillon('biblio.decl:' + id);
  const v: Valeurs = mode === 'vierge' ? {} : mode === 'exemple' ? exempleDe(d) : saisie;
  const g = useMemo(() => lecteur(d, v), [d, mode, saisie]); // eslint-disable-line react-hooks/exhaustive-deps
  const mettre = (k: string, x: string) => setSaisie({ ...saisie, [k]: x });
  const champ = (k: string, l: string, num: boolean) => (mode === 'remplir' ? <input aria-label={l} inputMode={num ? 'decimal' : undefined} value={v[k] ?? ''} onChange={(e) => mettre(k, e.target.value)} /> : <span className="val">{num && v[k] ? chiffre(g(k)) : v[k] ?? ''}</span>);
  const auto = (k: string) => <span className="val auto">{mode === 'vierge' ? '' : chiffre(g(k))}</span>;
  const montrer = (s: Tableau) => { const max = Math.max(0, ...Array.from({ length: s.nb }, (_, i) => (ligneRemplie(s, i + 1, v) ? i + 1 : 0))); return mode === 'exemple' ? max : mode === 'vierge' ? 4 : Math.min(s.nb, max + 2); };
  const nom = 'Declaration-' + nomFichier(d.court) + (mode === 'remplir' ? '' : '-' + mode);
  return (
    <div>
      <h2 className="bib-h">{d.titre}</h2>
      <dl className="bib-dl"><dt>Quand</dt><dd>{d.periode}. {d.echeance}.</dd><dt>Pour</dt><dd>{d.vigueur}</dd>{d.code && <><dt>Code DGI</dt><dd>{d.code}</dd></>}<dt>Service</dt><dd>{d.services.map((s) => SERVICES[s]).join(', ')}</dd><dt>Source</dt><dd>{d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer">{d.source}</a> : d.source}</dd></dl>
      {d.nature === 'preparation' && <Alerte niveau="alerte">Feuille de préparation : le formulaire officiel de la DGI prévaut.</Alerte>}
      <Modes mode={mode} choisir={setMode} />
      <Telecharger choix={[{ l: 'PDF', nom: nom + '.pdf', premier: true, faire: async () => (await import('../../pdf/documents')).declarationPDF(d, v, mode) }, { l: 'Excel', nom: nom + '.xlsx', faire: async () => (await import('../../pdf/documents')).declarationExcel(d, v, mode) }]} />
      {mode === 'exemple' && <p className="tiny muted">Exemple fictif. Les cases colorées sont calculées.</p>}
      {mode === 'remplir' && <p className="tiny muted">Les cases colorées se calculent seules. Votre saisie reste sur cet appareil. <button type="button" className="btn link small" onClick={async () => { if (await confirmer('Effacer toute votre saisie dans cette déclaration ?', 'Effacer')) vider(); }}>Tout effacer</button></p>}
      {d.sections.map((s) => (
        <section key={s.t} className="decl-s">
          <h3>{s.t}</h3>
          {'texte' in s && s.texte.map((t) => <p key={t} className="tiny muted">{t}</p>)}
          {'champs' in s && <div className="decl-c">{s.champs.map((c) => <label key={c.k}><span>{c.l}</span>{champ(c.k, c.l, !!c.num)}</label>)}</div>}
          {'lignes' in s && <div className="decl-t">{s.lignes.map((l) => (
            <div key={l.n} className={'decl-l' + (l.fort ? ' fort' : '')}><div className="t"><i>{l.n}</i>{l.l}</div><div className="c">{s.cols.filter((c) => l.c[c.k] !== undefined).map((c) => { const x = l.c[c.k], k = c.k + l.n; return <label key={k}>{s.cols.length > 1 && <small>{c.l}</small>}{typeof x === 'string' ? <span className="val">{x}</span> : x === true ? champ(k, `${l.l}, ${c.l}`, true) : auto(k)}</label>; })}</div></div>))}</div>}
          {'table' in s && <div className="decl-t">
            {Array.from({ length: montrer(s) }, (_, i) => i + 1).map((i) => <div key={i} className="decl-l"><div className="t"><i>{i}</i></div><div className="c">{s.colonnes.map((c) => { const k = `${s.table}.${i}.${c.k}`; return <label key={k}><small>{c.l}</small>{c.calc ? (ligneRemplie(s, i, v) ? auto(k) : <span className="val auto" />) : champ(k, `Ligne ${i}, ${c.l}`, !!c.num)}</label>; })}</div></div>)}
            {s.colonnes.some((c) => c.total) && <div className="decl-l fort"><div className="t">Total</div><div className="c">{s.colonnes.filter((c) => c.total).map((c) => <label key={c.k}><small>{c.l}</small>{auto(`${s.table}.tot.${c.k}`)}</label>)}</div></div>}
          </div>}
        </section>
      ))}
      <h3 className="h2">À savoir</h3>
      <ul className="bib-conseils">{d.conseils.map((c) => <li key={c}>{c}</li>)}</ul>
      <Bases bases={d.bases} nav={nav} />
    </div>
  );
}
