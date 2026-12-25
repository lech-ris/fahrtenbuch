// Die App-Dateien liegen in IndexedDB statt im Cache-Speicher: Das Fahrtenbuch auf
// derselben Adresse löscht bei jedem Update alle fremden Caches.
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'google-tabelle-skript.gs'];
const abs = f => new URL(f, self.registration.scope).href;
const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('reisekasse-shell', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('f');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function put(k, res) {
  const v = { type: res.headers.get('content-type') || '', buf: await res.arrayBuffer() }, d = await db();
  await new Promise((ok, no) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(v, k); t.oncomplete = ok; t.onerror = () => no(t.error); });
  d.close();
}
async function get(k) {
  const d = await db();
  const v = await new Promise((ok, no) => { const r = d.transaction('f').objectStore('f').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  d.close();
  return v && new Response(v.buf, { headers: { 'content-type': v.type } });
}
async function load(k) {
  const r = await fetch(k, { cache: 'no-cache' });
  if (!r.ok) throw new Error(k + ' ' + r.status);
  await put(k, r.clone());
  return r;
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(Promise.all(FILES.map(f => load(abs(f))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), k = e.request.mode === 'navigate' ? abs('./') : u.origin + u.pathname;
  if (!FILES.some(f => abs(f) === k)) return;
  // Sofort aus dem Speicher, im Hintergrund für den nächsten Start auffrischen
  const fresh = load(k);
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(get(k).catch(() => null).then(r => r || fresh));
});
