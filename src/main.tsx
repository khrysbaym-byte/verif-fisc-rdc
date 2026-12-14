import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import { chargerConfig } from './knowledge/config';

// Configuration de l'institution (taux, textes, pièces) publiée à côté de l'application par
// l'espace d'administration PHP. Absente dans le fichier unique et l'application installée.
const avantRendu = __CIBLE__ === 'web' ? chargerConfig() : Promise.resolve();
avantRendu.finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

// Service worker : fonctionnement hors ligne (ressources de l'application uniquement).
// Dans un cadre isolé (aperçu en ligne), l'enregistrement est refusé : l'application fonctionne alors sans cache hors ligne.
try {
  if ('serviceWorker' in navigator && import.meta.env.PROD && __CIBLE__ !== 'native' && __CIBLE__ !== 'fichier') {
    window.addEventListener('load', () => {
      try {
        navigator.serviceWorker.register('./sw.js').catch(() => undefined);
      } catch {
        /* refusé */
      }
    });
  }
} catch {
  /* refusé */
}
