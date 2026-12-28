// Conseils du copilote déjà traités ou masqués par l'agent. Une seule entrée chiffrée, comprise dans la sauvegarde.
import type { Marques } from '../engine/copilote';
import { ecrire, lire } from '../storage/db';

const CLE = 'copilote';
export async function lireMarques(): Promise<Marques> { return { ...(await lire<Marques>(CLE)) }; }
// Une modification après l'autre : deux touchers rapides ne s'effacent pas.
let suite: Promise<unknown> = Promise.resolve();
function modifier(f: (m: Marques) => Marques): Promise<Marques> {
  const p = suite.then(async () => { const n = f(await lireMarques()); await ecrire(CLE, n); return n; });
  suite = p.catch(() => undefined);
  return p;
}
export const marquerConseil = (cle: string, m: 'fait' | 'masque') => modifier((x) => ({ ...x, [cle]: m }));
/** Réaffiche tous les conseils d'un dossier (ou l'oublie quand il est supprimé). */
export const reafficher = (dossier: string) => modifier((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !k.startsWith(dossier + '|'))));
