import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync } from 'node:fs';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Identifiant (heure de compilation) partagé par la page et le service worker, et numéro affiché (package.json).
const VERSION_ID = Date.now().toString(36);
const NUMERO = JSON.parse(readFileSync('package.json', 'utf8')).version.replace(/\.0$/, '');
const FICHIER = process.env.CIBLE === 'fichier';

/** « public » : emblème de VÉRIF-FISC. « projet » : logos officiels du dossier prive/ (jamais publié sans autorisation écrite). */
const MARQUE = process.env.MARQUE === 'projet' ? 'projet' : 'public';
const PRIVES = ['logo-blanc', 'logo-noir', 'dgi-blanc', 'dgi-couleur'];
const donnees = (n: string) => `data:image/png;base64,${readFileSync(`prive/${n}.png`, 'base64')}`;
function marque(): Plugin {
  return {
    name: 'verif-fisc-marque',
    resolveId: (id) => (id === 'virtual:marque' ? '\0marque' : null),
    load(id) {
      if (id !== '\0marque') return null;
      const v = MARQUE === 'projet' ? { logoSombre: donnees('logo-blanc'), logoClair: donnees('logo-noir'), filSombre: donnees('dgi-blanc'), filClair: donnees('dgi-couleur') } : null;
      return `export const OFFICIEL = ${JSON.stringify(v)};`;
    },
    // Garde-fou : une version publique ne peut pas contenir un logo officiel.
    generateBundle(_o, bundle) {
      if (MARQUE === 'projet') return;
      const traces = PRIVES.filter((n) => existsSync(`prive/${n}.png`)).map((n) => readFileSync(`prive/${n}.png`));
      for (const f of Object.values(bundle)) {
        const c = f.type === 'chunk' ? Buffer.from(f.code) : Buffer.from(f.source);
        if (traces.some((t) => c.includes(t.toString('base64').slice(200, 400)) || c.includes(t.subarray(100, 300)))) this.error(`Logo officiel trouvé dans ${f.fileName} : version publique refusée.`);
      }
    },
  };
}

/** Génère sw.js avec la liste complète des fichiers produits (fonctionnement hors-ligne dès la 1re visite). */
function serviceWorker(): Plugin {
  return {
    name: 'verif-fisc-sw',
    apply: 'build',
    generateBundle(_o, bundle) {
      if (process.env.CIBLE === 'native' || FICHIER) return; // pas de service worker dans l'application installée
      const publics = ['pdf-decodeurs/jbig2_nowasm_fallback.js', 'pdf-decodeurs/openjpeg_nowasm_fallback.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
      const fichiers = ['./', './index.html', ...publics.map((f) => './' + f), ...Object.keys(bundle).filter((f) => f !== 'index.html' && !/\/pdf\.[^/]*$/.test(f)).map((f) => './' + f)];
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
      // (connect-src : l'application elle-même, le site de la DGI pour la recherche au clic, et les deux relais des examens en direct, rien d'autre).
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
  plugins: [react(), marque(), serviceWorker(), cibleArtifact(), ...(FICHIER ? [viteSingleFile()] : [])],
  build: { target: 'es2022', sourcemap: false, ...(FICHIER ? { copyPublicDir: false } : {}), chunkSizeWarningLimit: 1500, outDir: MARQUE === 'projet' ? 'dist-projet' : FICHIER ? 'dist-fichier' : process.env.CIBLE === 'artifact' ? 'dist-artifact' : process.env.CIBLE === 'native' ? 'dist-native' : 'dist' },
  define: { __CIBLE__: JSON.stringify(process.env.CIBLE || 'web'), __VERSION_ID__: JSON.stringify(VERSION_ID), __VERSION_NUMERO__: JSON.stringify(NUMERO) },
  test: { environment: 'node', include: ['src/**/*.test.ts'], testTimeout: 30_000 },
} as any);
