// Mise à jour de l'application web : le service worker annonce une nouvelle version, la page choisit le bon moment.
import { useSyncExternalStore } from 'react';
import { enregistrerSaisies } from '../state/attente';

export const VERSION = { id: __VERSION_ID__, numero: __VERSION_NUMERO__, date: __VERSION_ID__ ? new Date(parseInt(__VERSION_ID__, 36)).toLocaleDateString('fr-FR') : '' };
export const libelleVersion = () => `Version ${VERSION.numero} du ${VERSION.date}`;

let prete = false;
const suivis = new Set<() => void>();
export const majPrete = () => prete;
export const useMajPrete = () => useSyncExternalStore((f) => { suivis.add(f); return () => { suivis.delete(f); }; }, majPrete);
export const appliquerMaj = () => void enregistrerSaisies().then(() => location.reload());

/** Enregistre le service worker et cherche une nouvelle version à l'ouverture, puis à chaque retour dans l'application. */
export function surveillerVersion() {
  const sw = navigator.serviceWorker;
  sw.addEventListener('message', (e) => {
    if (e.data?.type !== 'verif-fisc-version') return;
    e.ports[0]?.postMessage('recu');
    if (e.data.version !== VERSION.id && !prete) { prete = true; suivis.forEach((f) => f()); }
  });
  sw.startMessages();
  const lancer = () => sw.register('./sw.js', { updateViaCache: 'none' }).then((r) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => undefined); });
    setInterval(() => r.update().catch(() => undefined), 3_600_000); // application laissée ouverte toute la journée
  }).catch(() => undefined);
  if (document.readyState === 'complete') void lancer(); else window.addEventListener('load', () => void lancer());
}
