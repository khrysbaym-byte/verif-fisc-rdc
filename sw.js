// Service worker : met en cache les fichiers de l'application uniquement (jamais de données de dossier,
// qui restent chiffrées dans IndexedDB). Liste des fichiers injectée à la compilation.
const CACHE = 'verif-fisc-mxmn492h';
const FICHIERS = ["./","./index.html","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png","./assets/index-CG_JoHIW.js","./assets/avis-kqK98S_9.js","./assets/browser-B8NNqwb9.js","./assets/browser-BGl5vGKj.js","./assets/browser-obfSKRL8.js","./assets/html2canvas-CzwuhDYB.js","./assets/index.es-CXJynqew.js","./assets/jspdf.plugin.autotable-c_vFLiya.js","./assets/purify.es-BE41VYJF.js","./assets/rapport-BSqAmoDn.js","./assets/index-C8WRf6_o.css"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Configuration de l'institution : toujours lue sur le réseau (l'application garde sa propre copie hors ligne).
  if (new URL(req.url).pathname.endsWith('/config/config.json')) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()));
    })
  );
});
