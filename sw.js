// Service worker : met en cache les fichiers de l'application uniquement (jamais de données de dossier,
// qui restent chiffrées dans IndexedDB). Liste des fichiers injectée à la compilation.
const VERSION = 'myaeg23l';
const CACHE = 'verif-fisc-' + VERSION;
const ENTREE = 'assets/index-CTvOkD12.js';
const FICHIERS = ["./","./index.html","./pdf-decodeurs/jbig2_nowasm_fallback.js","./pdf-decodeurs/openjpeg_nowasm_fallback.js","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png","./assets/index-CTvOkD12.js","./assets/avis-eGhrndhf.js","./assets/bilan-BLnWcs4e.js","./assets/browser-DO261h7L.js","./assets/browser-DvZl1AGJ.js","./assets/ci2023-DCGH0xF1.js","./assets/ci2023sommaire-DcuY5N_1.js","./assets/cm2018-De9m8VLn.js","./assets/documents-DD0itAUU.js","./assets/html2canvas-DQcKwv0h.js","./assets/index.es-DFnn1CDp.js","./assets/jspdf.plugin.autotable-MqEdPPfu.js","./assets/purify.es-BE41VYJF.js","./assets/rapport-DLKeglEx.js","./assets/resultats-BjaJZFpa.js","./assets/rm2018-CFUWLNSf.js","./assets/cooper-hewitt-latin-500-normal-Dls-bK3r.woff2","./assets/cooper-hewitt-latin-600-normal-CuVeGJaB.woff2","./assets/cooper-hewitt-latin-700-normal-DQTBGPpk.woff2","./assets/cooper-hewitt-latin-800-normal-CLrfSpT_.woff2","./assets/index-D5pL8Sz9.css"];
const DELAI_RESEAU = 3000;

// Installation : fichiers pris sur le site, sans la mémoire HTTP du navigateur. Si l'accueil reçu est encore celui
// d'une autre version (mise en ligne en cours), l'installation échoue et sera retentée : jamais de mélange.
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })));
    for (const f of ['./', './index.html']) {
      const html = await (await c.match(f)).text();
      if (!html.includes(ENTREE)) { await caches.delete(CACHE); throw new Error('Version incomplète sur le site : nouvel essai plus tard.'); }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // La version précédente est gardée une fois : une page encore ouverte dessus peut finir son travail.
    const autres = (await caches.keys()).filter((k) => k.startsWith('verif-fisc-') && k !== CACHE).sort();
    await Promise.all(autres.slice(0, -1).map((k) => caches.delete(k)));
    await self.clients.claim();
    const pages = await self.clients.matchAll({ type: 'window' });
    await Promise.all(pages.map(async (p) => {
      // Une page récente répond et choisit elle-même le bon moment. Une page d'avant la version 8.1 ne répond pas : on la recharge.
      if (!(await repond(p))) p.navigate(p.url).catch(() => undefined);
    }));
  })());
});

function repond(page) {
  return new Promise((ok) => {
    const canal = new MessageChannel();
    canal.port1.onmessage = () => ok(true);
    setTimeout(() => ok(false), 1500);
    page.postMessage({ type: 'verif-fisc-version', version: VERSION }, [canal.port2]);
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Configuration de l'institution : toujours lue sur le réseau (l'application garde sa propre copie hors ligne).
  if (new URL(req.url).pathname.endsWith('/config/config.json')) return;
  // Application Android : téléchargement direct, sans délai limite ni copie dans l'application.
  if (/\/(android\.json|[^/]+\.apk)$/.test(new URL(req.url).pathname)) return;
  e.respondWith(req.mode === 'navigate' ? accueil(req) : fichier(req));
});

/** Page : le site d'abord, pour toujours montrer la dernière version ; la copie de l'appareil si le réseau manque ou tarde. */
async function accueil(req) {
  const copie = () => caches.open(CACHE).then((c) => c.match('./index.html'));
  try {
    const r = await fetch(req.url, { cache: 'no-cache', signal: AbortSignal.timeout(DELAI_RESEAU) });
    if (r.ok && !r.redirected) return r;
    return (await copie()) || r;
  } catch {
    return (await copie()) || Response.error();
  }
}

/** Fichiers au nom unique par version : copie de cette version, puis de la précédente, puis le site. */
async function fichier(req) {
  const o = { ignoreSearch: true, ignoreVary: true };
  return (await (await caches.open(CACHE)).match(req, o)) || (await caches.match(req, o)) || lecteurPdf(req);
}

/** Lecteur PDF : lourd et rarement utile, donc pris à la première utilisation puis gardé pour le travail hors ligne. */
async function lecteurPdf(req) {
  const r = await fetch(req);
  if (r.ok && /\/assets\/pdf\.[^/]*$/.test(new URL(req.url).pathname)) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)).catch(() => undefined); }
  return r;
}
