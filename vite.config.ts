import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Identifiant (heure de compilation) partagé par la page et le service worker, et numéro affiché (package.json).
const VERSION_ID = Date.now().toString(36);
const NUMERO = JSON.parse(readFileSync('package.json', 'utf8')).version.replace(/\.0$/, '');
const FICHIER = process.env.CIBLE === 'fichier';

/** Génère sw.js avec la liste complète des fichiers produits (fonctionnement hors-ligne dès la 1re visite). */
function serviceWorker(): Plugin {
  return {
    name: 'verif-fisc-sw',
    apply: 'build',
    generateBundle(_o, bundle) {
      if (process.env.CIBLE === 'native' || FICHIER) return; // pas de service worker dans l'application installée
      const publics = ['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
      const fichiers = ['./', './index.html', ...publics.map((f) => './' + f), ...Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => './' + f)];
      const entree = Object.values(bundle).find((f) => f.type === 'chunk' && f.isEntry)!.fileName;
      const src = readFileSync('sw/sw.template.js', 'utf8').replace('__VERSION__', VERSION_ID).replace('__ENTREE__', entree).replace('__FICHIERS__', JSON.stringify(fichiers));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

/** Variante « aperçu claude.ai » : l'hôte impose déjà sa propre politique de sécurité et injecte son runtime ; on retire la CSP intégrée. */
function cibleArtifact(): Plugin {
  return {
    name: 'verif-fisc-artifact',
    transformIndexHtml(html) {
      if (process.env.CIBLE === 'artifact') return html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
      // Application native : Capacitor (Android) injecte son pont sous forme de script en ligne ; le reste de la CSP est conservé
      // (connect-src : l'application elle-même et les deux relais des examens en direct, rien d'autre).
      if (process.env.CIBLE === 'native') return html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'");
      // Fichier unique ouvert en local (file://) : scripts et styles intégrés au HTML ; aucune connexion réseau autorisée.
      if (FICHIER) return html
        .replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*"/, `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src blob: data:; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'"`)
        .replace(/\s*<link rel="manifest"[^>]*>/, '').replace(/\s*<link rel="(apple-touch-)?icon"[^>]*>/g, '');
      return html;
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker(), cibleArtifact(), ...(FICHIER ? [viteSingleFile()] : [])],
  build: { target: 'es2022', sourcemap: false, ...(FICHIER ? { copyPublicDir: false } : {}), chunkSizeWarningLimit: 1500, outDir: FICHIER ? 'dist-fichier' : process.env.CIBLE === 'artifact' ? 'dist-artifact' : process.env.CIBLE === 'native' ? 'dist-native' : 'dist' },
  define: { __CIBLE__: JSON.stringify(process.env.CIBLE || 'web'), __VERSION_ID__: JSON.stringify(VERSION_ID), __VERSION_NUMERO__: JSON.stringify(NUMERO) },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
} as any);
