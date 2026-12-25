// Saisies pas encore enregistrées : chaque écran déclare comment les enregistrer tout de suite.
// Appelé avant la déconnexion, le verrouillage, une mise à jour, et quand l'application passe en arrière-plan.
import { ecrituresFinies } from '../storage/db';

type Vider = () => Promise<unknown> | void;
const ecrans = new Set<Vider>();
export function declarerSaisie(f: Vider): () => void {
  ecrans.add(f);
  return () => { ecrans.delete(f); };
}
/** L'écriture chiffrée est mise en file aussitôt (avec la clé du moment) ; attendre la promesse n'est utile qu'avant un rechargement. */
export async function enregistrerSaisies(): Promise<void> {
  await Promise.allSettled([...ecrans].map((f) => f()));
  await ecrituresFinies();
}
