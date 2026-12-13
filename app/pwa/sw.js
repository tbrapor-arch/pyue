// Offline support for the installed app. The page itself: network first (new lessons arrive as soon as you are
// online), the copy in the cache when offline. Recordings, icons and fonts: cache first, kept once played or loaded.
// 粵字's side file: cache first, under its content hash.
const VERSION = '__BUILD__';
// own names: the Taigi app (tsehtu) on the same site uses tshehtu-*, and each app deletes its own old caches by prefix
const SHELL = 'pyue-shell-' + VERSION, MEDIA = 'pyue-media-1';
const PRECACHE = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

// Check only the beginning of the response. A competing Pages build may serve
// the repository README as HTTP 200. Never let it replace an installed app.
async function isReader(response) {
  if (response.status !== 200 || !response.body) return false;
  const reader = response.clone().body.getReader();
  const decoder = new TextDecoder();
  let head = '';
  try {
    while (head.length < 8192) {
      const { value, done } = await reader.read();
      if (done) break;
      head += decoder.decode(value.subarray(0, 8192), { stream: true });
      if (head.includes('<link rel="manifest" href="manifest.webmanifest">')) return true;
      if (head.includes('</head>')) break;
    }
    return false;
  } finally { reader.cancel().catch(() => {}); }
}

async function readerNavigation(req, shell, event) {
  const cache = await caches.open(shell);
  try {
    const response = await fetch(req);
    if (!await isReader(response)) return (await cache.match('./')) || response;
    const copy = response.clone();
    event.waitUntil(cache.put("./", copy).catch(() => {}));
    return response;
  } catch (error) {
    const hit = await cache.match('./');
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const response = await fetch('./', {cache: 'reload'});
    if (!await isReader(response)) throw new Error('Reader unavailable');
    const cache = await caches.open(SHELL);
    await cache.addAll(PRECACHE.filter(path => path !== './'));
    await cache.put('./', response);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('pyue-shell-') && k !== SHELL) || (k.startsWith('pyue-media-') && k !== MEDIA)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    const root = new URL('./', self.registration.scope).pathname;
    const app = url.origin === location.origin && (url.pathname === root || url.pathname === root + 'index.html');
    if (app) e.respondWith(readerNavigation(req, SHELL, e));
    else e.respondWith(fetch(req).catch(() => caches.match(req).then(hit => hit || caches.match('./'))));
    return;
  }
  // 粵字's side file (yuezi-more.json?v=content hash), fetched by the page the first time 粵字 is opened: kept with
  // the page's own version, so it works offline from then on; a new build names a new file
  if (url.origin === location.origin && /\/yuezi-more\.json$/.test(url.pathname)) {
    e.respondWith(caches.open(SHELL).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.hostname === 'api.github.com') return;   // private exam files: the page caches those itself
  const media = /\/audio\/.*\.mp3$/.test(url.pathname) || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || /\.png$/.test(url.pathname);
  if (media) {
    e.respondWith(caches.open(MEDIA).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }))));
  }
});
