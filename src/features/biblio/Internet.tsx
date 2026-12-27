import { useEffect, useState } from 'react';
import { chercherDGI, contientNumeroImpot, DGI_INTEGREE, lienSource, SOURCES_WEB, type ResultatWeb } from '../../state/rechercheWeb';
import { Alerte } from '../../ui/kit';
import type { Vue } from './commun';

/** Recherche sur Internet, au clic seulement. `absent` : rien n'a été trouvé dans l'application. */
export function Internet({ q, absent, aller }: { q: string; absent?: boolean; aller: (v: Vue) => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [r, setR] = useState<{ resultats: ResultatWeb[]; mot?: string } | null>(null);
  const [etat, setEtat] = useState<'' | 'attente'>('');
  const [err, setErr] = useState('');
  useEffect(() => { setOuvert(false); setR(null); setErr(''); setEtat(''); }, [q]);
  if (q.trim().length < 2) return null;
  const secret = contientNumeroImpot(q);
  const lancer = async () => {
    setOuvert(true); if (!DGI_INTEGREE || secret) return;
    setErr(''); setEtat('attente');
    try { setR(await chercherDGI(q)); } catch (e) { setErr((e as Error).message); }
    setEtat('');
  };
  return (
    <section className={'bib-web' + (absent ? ' absent' : '')}>
      {absent && <h3>Pas dans l’application</h3>}
      {!ouvert ? (
        <><button type="button" className={'btn' + (absent ? ' primary' : '')} onClick={() => void lancer()}>🌐 Chercher sur Internet</button>
          <p className="tiny muted">Vos mots seront envoyés au site choisi. N’écrivez jamais le nom ou le Numéro Impôt d’un contribuable.</p></>
      ) : secret ? <Alerte niveau="erreur">Cette recherche contient un Numéro Impôt. Retirez-le : rien n’a été envoyé.</Alerte> : (
        <>
          {DGI_INTEGREE && <>
            <h3>Sur le site de la DGI <i className="off">Officiel</i></h3>
            {etat && <p role="status" className="muted">Recherche en cours…</p>}
            {err && <><Alerte niveau="alerte">{err}</Alerte><button type="button" className="btn small" onClick={() => void lancer()}>Réessayer</button></>}
            {r && !r.resultats.length && <p className="muted">Aucun résultat. Cette recherche porte surtout sur les titres des fichiers.</p>}
            {r?.mot && <p className="tiny muted">Rien pour la demande entière. Résultats pour « {r.mot} ».</p>}
            {r?.resultats.map((x) => (
              <div key={x.url} className="bib-w"><b>{x.titre}</b><small>{x.type === 'page' ? 'Page du site' : 'Document'}{x.date ? `, mis en ligne le ${x.date.split('-').reverse().join('/')}` : ''}{x.connu ? ', déjà dans l’application' : ''}</small>
                <div className="row gap wrap"><a className="btn small" href={x.url} target="_blank" rel="noopener noreferrer">{x.type === 'page' ? 'Ouvrir la page' : 'Ouvrir ou télécharger'}</a>
                  {x.connu ? <button type="button" className="btn small" onClick={() => aller({ v: 'doc', id: x.connu! })}>Voir la fiche</button> : x.type === 'document' && <button type="button" className="btn small" onClick={() => aller({ v: 'ajout', titre: x.titre })}>＋ Ranger dans mes documents</button>}</div></div>
            ))}
          </>}
          <h3>{DGI_INTEGREE ? 'Sur d’autres sites' : 'Choisissez un site'}</h3>
          <p className="tiny muted">Le bouton ouvre Google, limité au site choisi.</p>
          <div className="bib-src">{SOURCES_WEB.filter((s) => !DGI_INTEGREE || s.site !== 'dgi.gouv.cd' || !!err).map((s) => <a key={s.site} href={lienSource(q, s.site)} target="_blank" rel="noopener noreferrer"><b>{s.l}</b><small>{s.site}</small><i className={s.off ? 'off' : 'non'}>{s.off ? 'Officiel' : 'Non officiel'}</i></a>)}
            <a href={lienSource(q)} target="_blank" rel="noopener noreferrer"><b>Tout Internet</b><small>google.com</small><i className="non">À vérifier</i></a></div>
          {!DGI_INTEGREE && <button type="button" className="btn small" onClick={() => aller({ v: 'ajout' })}>＋ Ranger un document téléchargé</button>}
        </>
      )}
    </section>
  );
}
