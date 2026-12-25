// Chiffres du tableau de bord : uniquement tirés des dossiers enregistrés, avec le même calcul que l'onglet « Avis ».
import { calculerAvis } from '../engine/avis';
import { BLOCS } from '../knowledge/objectifs';
import { situer } from '../knowledge/villes';
import { tauxAvis, type Dossier, type Parametres } from './store';

const OBJECTIFS = BLOCS.flatMap((b) => (b.objectifs ? b.objectifs.map((o) => o.num) : [b.id]));
/** Total général de l'avis d'un dossier (principal, pénalités, intérêts) ; celui de l'avis rectificatif dès qu'il est daté. */
export const aRedresser = (d: Dossier, p: Parametres) => (d.chefs.length ? calculerAvis(d.chefs, d.paramsGroupes, d.notification, tauxAvis(p), !!d.rectificatifDate).recap.total.total : 0);
/** Anomalies relevées pendant le contrôle sur place, et part des objectifs traités. */
export const anomalies = (d: Dossier) => OBJECTIFS.filter((k) => d.checklist[k]?.etat === 'anomalie').length;
export const avancement = (d: Dossier) => OBJECTIFS.filter((k) => d.checklist[k]?.etat).length / OBJECTIFS.length;

export interface PointVille { ville: string; lon: number; lat: number; n: number }
export interface Evenement { date: string; quoi: 'cree' | 'modifie' | 'piece' | 'controle'; detail: string; dossier: Dossier }

export function synthese(ds: Dossier[], p: Parametres) {
  const villes = new Map<string, PointVille>();
  let nonSitues = 0;
  for (const d of ds) {
    const l = situer(d.ville);
    if (!l) { nonSitues++; continue; }
    const v = villes.get(l.ville) ?? { ville: l.ville, lon: l.lon, lat: l.lat, n: 0 };
    v.n++; villes.set(l.ville, v);
  }
  return {
    dossiers: ds.length,
    anomalies: ds.reduce((s, d) => s + anomalies(d), 0),
    redressements: ds.reduce((s, d) => s + d.chefs.length, 0),
    total: ds.reduce((s, d) => s + aRedresser(d, p), 0),
    villes: [...villes.values()].sort((a, b) => b.n - a.n || a.ville.localeCompare(b.ville, 'fr')),
    nonSitues,
  };
}

/** Dernières opérations datées, tous dossiers confondus. */
export function activite(ds: Dossier[], max = 4): Evenement[] {
  const e: Evenement[] = [];
  for (const d of ds) {
    for (const x of d.pieces) if (x.ajouteLe) e.push({ date: x.ajouteLe, quoi: 'piece', detail: x.nom, dossier: d });
    for (const c of Object.values(d.controles)) if (c.maj) e.push({ date: c.maj, quoi: 'controle', detail: [c.module, c.periode].filter(Boolean).join(' '), dossier: d });
    const neuf = Math.abs(Date.parse(d.modifieLe) - Date.parse(d.creeLe)) < 60_000;
    e.push({ date: d.modifieLe, quoi: neuf ? 'cree' : 'modifie', detail: '', dossier: d });
  }
  return e.sort((a, b) => b.date.localeCompare(a.date)).slice(0, max);
}

/** Montant court pour une tuile : 18,4 M. Le montant exact reste affiché à côté dans le dossier. */
export function court(v: number): { v: number; d: number; s: string } {
  const a = Math.abs(v);
  if (a >= 1e9) return { v: v / 1e9, d: 1, s: ' Md' };
  if (a >= 1e6) return { v: v / 1e6, d: 1, s: ' M' };
  return { v, d: 0, s: '' };
}
