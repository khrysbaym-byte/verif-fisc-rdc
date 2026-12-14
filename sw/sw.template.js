// Service worker : met en cache les fichiers de l'application uniquement (jamais de données de dossier,
// qui restent chiffrées dans IndexedDB). Liste des fichiers injectée à la compilation.
const CACHE = 'verif-fisc-__VERSION__';
const FICHIERS = __FICHIERS__;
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
