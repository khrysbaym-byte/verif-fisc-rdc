import { useEffect, useRef, useState } from 'react';
import { docDeBase } from '../../knowledge/biblio';
import type { Cat } from '../../knowledge/biblio/catalogue';
import { ecrire, lire, supprimer } from '../../storage/db';
import { telecharger } from '../../ui/dialogue';

/** Un écran de la bibliothèque. Les écrans s'empilent : « retour » rend celui d'avant. */
export type Vue = { v: 'accueil' } | { v: 'cat'; cat: Cat } | { v: 'doc' | 'procedure' | 'declaration' | 'lire'; id: string } | { v: 'lettre'; id: string; /** Dossier dont la lettre reprend les informations. */ dossier?: string; pieces?: string[]; champs?: Record<string, string> } | { v: 'ajout'; pour?: string; modifier?: string; cat?: Cat; titre?: string };
export interface Nav { aller: (v: Vue) => void; article: (base: string) => void }

export function Bases({ bases, nav }: { bases: string[]; nav: Nav }) {
  return <div className="bib-bases" aria-label="Base légale">{bases.map((b) => { const d = docDeBase(b); return <button key={b} type="button" onClick={() => (d ? nav.aller({ v: 'doc', id: d }) : nav.article(b))}>§ {b}</button>; })}</div>;
}
/** Saisie gardée, chiffrée, d'une visite à l'autre. */
export function useBrouillon(cle: string): [Record<string, string>, (v: Record<string, string>) => void, () => void, boolean] {
  const [v, setV] = useState<Record<string, string>>({});
  const [pret, setPret] = useState(false);
  const attente = useRef<{ t: number; v: Record<string, string> } | null>(null);
  const garder = () => { const a = attente.current; if (!a) return; window.clearTimeout(a.t); attente.current = null; void ecrire(cle, a.v).catch(() => undefined); };
  useEffect(() => { let vivant = true; lire<Record<string, string>>(cle).then((x) => { if (vivant && x) setV(x); }).catch(() => undefined).finally(() => vivant && setPret(true)); return () => { vivant = false; garder(); }; }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps
  const changer = (n: Record<string, string>) => { setV(n); if (attente.current) window.clearTimeout(attente.current.t); attente.current = { v: n, t: window.setTimeout(garder, 500) }; };
  const vider = () => { if (attente.current) { window.clearTimeout(attente.current.t); attente.current = null; } setV({}); void supprimer(cle).catch(() => undefined); };
  return [v, changer, vider, pret];
}
export const nomFichier = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
/** Boutons de téléchargement : le fichier se fabrique au moment du clic. */
export function Telecharger({ choix }: { choix: { l: string; nom: string; faire: () => Promise<Blob> | Blob; premier?: boolean }[] }) {
  const [etat, setEtat] = useState('');
  return (
    <div className="row gap wrap bib-act">
      {choix.map((c) => <button key={c.l} type="button" className={'btn' + (c.premier ? ' primary' : '')} disabled={etat === c.l} onClick={async () => { setEtat(c.l); try { await telecharger(c.nom, await c.faire()); setEtat(''); } catch { setEtat('erreur'); } }}>⬇ {c.l}</button>)}
      {etat === 'erreur' && <span className="tiny" role="alert">Le fichier n’a pas pu être créé.</span>}
    </div>
  );
}
