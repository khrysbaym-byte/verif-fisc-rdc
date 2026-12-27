// Agenda de l'agent : délais ajoutés et échéances faites. Une seule entrée chiffrée, comprise dans la sauvegarde.
import { datesFiscales, echeanceAjout, echeancesDossier, type Ajout, type DossierAgenda, type Echeance } from '../engine/agenda';
import { ecrire, lire } from '../storage/db';

export interface Agenda { ajouts: Ajout[]; faites: Record<string, string> }
const CLE = 'agenda';
const vide = (): Agenda => ({ ajouts: [], faites: {} });
export async function lireAgenda(): Promise<Agenda> { return { ...vide(), ...(await lire<Partial<Agenda>>(CLE)) }; }

// Une modification après l'autre : deux touchers rapides ne s'effacent pas.
let suite: Promise<unknown> = Promise.resolve();
function modifier(f: (a: Agenda) => Agenda): Promise<Agenda> {
  const p = suite.then(async () => { const n = f(await lireAgenda()); await ecrire(CLE, n); return n; });
  suite = p.catch(() => undefined);
  return p;
}
export const ajouterDelais = (l: Omit<Ajout, 'id' | 'creeLe'>[]) => modifier((a) => {
  const pareil = (x: Omit<Ajout, 'id' | 'creeLe'>, y: Ajout) => x.dossier === y.dossier && x.de === y.de && x.n === y.n && x.u === y.u && x.depart === y.depart;
  const neufs = l.filter((x) => !a.ajouts.some((y) => pareil(x, y)));
  return { ...a, ajouts: [...a.ajouts, ...neufs.map((x) => ({ ...x, id: crypto.randomUUID(), creeLe: new Date().toISOString() }))] };
});
export const marquer = (id: string, fait: boolean) => modifier((a) => {
  const { [id]: _, ...reste } = a.faites;
  return { ...a, faites: fait ? { ...reste, [id]: new Date().toISOString() } : reste };
});
/** `id` : identifiant de l'échéance (« a:… »). */
export const supprimerDelai = (id: string) => modifier((a) => {
  const { [id]: _, ...faites } = a.faites;
  return { ajouts: a.ajouts.filter((x) => 'a:' + x.id !== id), faites };
});

/** Toutes les échéances du jour. Les délais d'un dossier supprimé ne s'affichent plus. */
export function echeances(a: Agenda, dossiers: DossierAgenda[], jour: string): Echeance[] {
  const noms = new Map(dossiers.map((d) => [d.id, d.nom || '(dossier sans nom)']));
  return [
    ...dossiers.flatMap((d) => echeancesDossier(d, a.ajouts)),
    ...a.ajouts.filter((x) => !x.dossier || noms.has(x.dossier)).map((x) => echeanceAjout(x, x.dossier && noms.get(x.dossier))),
    ...datesFiscales(jour, new Set(Object.keys(a.faites))),
  ];
}
