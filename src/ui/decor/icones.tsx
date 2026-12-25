// Icônes des onglets : chacune a son geste (le dossier s'ouvre, les touches s'enfoncent, la page se tourne…).
import type { ReactNode } from 'react';
const T: [number, number][] = [[8.5, 11.5], [12, 11.5], [15.5, 11.5], [8.5, 16.5], [12, 16.5], [15.5, 16.5]];
const FORMES = {
  dossiers: <><path className="t" d="M3 18.5V6A1.5 1.5 0 0 1 4.5 4.5H9l2 2.5h8A1.5 1.5 0 0 1 20.5 8.5V11" /><rect className="feu" x="6.5" y="8" width="11" height="9" rx="1" /><path className="rab" d="M3 19.5 5.3 11h17L20 19.5z" /></>,
  calculs: <><rect className="t" x="4.5" y="2.5" width="15" height="19" rx="2.5" /><path className="t" d="M8 6.8h8" />{T.map(([x, y], i) => <circle key={i} className="to" style={{ animationDelay: `${0.25 + i * 0.13}s` }} cx={x} cy={y} r="1.35" />)}</>,
  guide: <><path className="t" d="M12 6C9.5 4.3 6.5 4.2 2.8 4.8v13.4c3.7-.6 6.7-.5 9.2 1.2 2.5-1.7 5.5-1.8 9.2-1.2V4.8C17.5 4.2 14.5 4.3 12 6zM12 6v13.4" /><path className="pag" d="M12 6c2.5-1.7 5.5-1.8 9.2-1.2v13.4c-3.7-.6-6.7-.5-9.2 1.2z" /></>,
  recherche: <g className="lou"><circle className="t" cx="10.5" cy="10.5" r="6.5" /><path className="t" d="M15.3 15.3 21 21" strokeWidth="2.6" /><path className="t" d="M7.2 9.3a3.6 3.6 0 0 1 2.4-2.2" /></g>,
  entrainement: <><g className="cib"><circle className="t" cx="11" cy="13" r="8.5" /><circle className="t" cx="11" cy="13" r="4.6" /><circle className="p" cx="11" cy="13" r="1.5" /></g><g className="fle"><path className="t" d="M11 13 19.5 4.5M17 4v3h3M19.5 4.5 22 2" /></g></>,
  parametres: <><path className="t" d="M3 6h18M3 12h18M3 18h18" /><circle className="cu a" cx="8" cy="6" r="2.7" /><circle className="cu b" cx="16" cy="12" r="2.7" /><circle className="cu c" cx="10" cy="18" r="2.7" /></>,
} satisfies Record<string, ReactNode>;
export const Icone = ({ nom }: { nom: keyof typeof FORMES }) => <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">{FORMES[nom]}</svg>;
