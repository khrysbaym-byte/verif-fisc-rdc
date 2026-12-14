import { useState } from 'react';
import { CALCS } from './calcs';
import { CalcView } from './CalcView';
import { nouveauDossier, type Dossier, type Parametres } from '../state/store';
import { OngletControle } from './dossier/Controle';

export function Calculateurs({ params }: { params: Parametres }) {
  const groupes = [...new Set(CALCS.map((c) => c.groupe))];
  const [id, setId] = useState(CALCS[0].id);
  const [vals, setVals] = useState<Record<string, Record<string, any>>>({});
  const calc = CALCS.find((c) => c.id === id)!;
  const [guide, setGuide] = useState(true);
  const [brouillon, setBrouillon] = useState<Dossier>(() => nouveauDossier());
  return (
    <>
    <div className="row gap wrap">
      <button className={'btn' + (guide ? ' primary' : '')} onClick={() => setGuide(true)}>Calcul guidé par impôt (étape par étape)</button>
      <button className={'btn' + (!guide ? ' primary' : '')} onClick={() => setGuide(false)}>Calculateurs spécialisés</button>
    </div>
    {guide ? (
      <div>
        <p className="muted tiny">Calcul hors dossier, non enregistré. Pour conserver les saisies, créer les chefs de redressement et produire le rapport, utilisez l’onglet « Contrôle guidé » d’un dossier.</p>
        <OngletControle d={brouillon} maj={(p) => setBrouillon((x) => ({ ...x, ...(typeof p === 'function' ? p(x) : p) }))} params={params} horsDossier />
      </div>
    ) : (
    <div className="split">
      <aside className="side">
        <label className="field only-mobile">
          <span className="lbl">Calculateur</span>
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {groupes.map((g) => (
              <optgroup key={g} label={g}>
                {CALCS.filter((c) => c.groupe === g).map((c) => <option key={c.id} value={c.id}>{c.titre}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="only-desktop">
          {groupes.map((g) => (
            <div key={g} className="side-g">
              <div className="side-t">{g}</div>
              {CALCS.filter((c) => c.groupe === g).map((c) => (
                <button key={c.id} className={'side-i' + (c.id === id ? ' on' : '')} onClick={() => setId(c.id)}>{c.titre}</button>
              ))}
            </div>
          ))}
        </div>
      </aside>
      <div className="content">
        <p className="muted tiny">Calculs indicatifs hors dossier (non enregistrés). Pour conserver les saisies, utilisez l’onglet « Contrôle sur pièces » d’un dossier.</p>
        <CalcView key={id} calc={calc} params={params} valeurs={vals[id] ?? {}} onChange={(v) => setVals({ ...vals, [id]: v })} />
      </div>
    </div>
    )}
    </>
  );
}
