import { useEffect, useRef, useState } from 'react';
import { jouerSignal, reglerSon, signalPour, sonActif, SEUIL_SON } from './son';

export const DUREE_QUESTION = 90; // 1 min 30 par question (consigne de l'utilisateur)
export const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
/** Secondes restantes, calculées sur l'heure de fin : le compte reste juste après une mise en veille. */
export const restantes = (fin: number, maintenant = Date.now()) => Math.max(0, Math.ceil((fin - maintenant) / 1000));

/**
 * Compte à rebours jusqu'à l'instant `fin` (ms), avec son à partir de 10 s.
 * `actif` = false fige le compte ; `onFin` est appelé une seule fois par valeur de `fin`.
 */
export function useCompte(fin: number | null, actif: boolean, onFin: () => void, sonore = true): number {
  const [reste, setReste] = useState(() => (fin === null ? 0 : restantes(fin)));
  const rappel = useRef(onFin);
  rappel.current = onFin;
  useEffect(() => {
    if (fin === null || !actif) return;
    let dernier = -1;
    let termine = false;
    const pas = () => {
      const r = restantes(fin);
      if (r === dernier) return;
      const premier = dernier === -1;
      dernier = r;
      setReste(r);
      if (sonore && (!premier || r <= SEUIL_SON)) jouerSignal(signalPour(r));
      if (r === 0 && !termine) { termine = true; window.clearInterval(t); rappel.current(); }
    };
    const t = window.setInterval(pas, 200);
    pas();
    return () => window.clearInterval(t);
  }, [fin, actif, sonore]);
  return reste;
}

/** Anneau de temps : vert, orange sous 30 s, rouge et battant sous 10 s. */
export function Anneau({ reste, total }: { reste: number; total: number }) {
  const R = 26, C = 2 * Math.PI * R;
  const etat = reste <= SEUIL_SON ? 'rouge' : reste <= 30 ? 'orange' : 'vert';
  return (
    <div className={'anneau ' + etat} role="timer" aria-label={`${reste} secondes restantes`}>
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
        <circle cx="32" cy="32" r={R} className="fond" />
        <circle cx="32" cy="32" r={R} className="arc" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, reste / total))} />
      </svg>
      <span>{reste > 99 ? mmss(reste).replace(/^0/, '') : reste}</span>
    </div>
  );
}

export function BoutonSon() {
  const [a, setA] = useState(sonActif());
  return <button className="btn small" aria-pressed={a} title={a ? 'Couper le son' : 'Activer le son'} onClick={() => { reglerSon(!a); setA(!a); }}>{a ? '🔊' : '🔇'}</button>;
}
