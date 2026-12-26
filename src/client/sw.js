// 한 번 연 화면은 전파가 없어도 열리게 한다. 병원 지하나 엘리베이터에서도 수첩은 있어야 한다.
const CACHE = 'go-and-see-__VERSION__';
const KEEP = 'go-and-see-kept'; // 수첩에 담은 화면. 판이 바뀌어도 지우지 않는다.
const BASE = '__BASE__';
const SHELL = ['/', '/notebook/', '/style.css', '/app.js', '/find.js', '/icon.svg'].map((p) => BASE + p);

self.addEventListener('install', (ev) => ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (ev) => ev.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('go-and-see-') && k !== CACHE && k !== KEEP).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(`${BASE}/`)) return;
  const still = /\/fonts\//.test(url.pathname);
  ev.respondWith((async () => {
    if (still) {
      const hit = await caches.match(ev.request);
      if (hit) return hit;
    }
    try {
      const res = await fetch(ev.request);
      if (res.ok) (await caches.open(still ? KEEP : CACHE)).put(ev.request, res.clone());
      return res;
    } catch {
      return (await caches.match(ev.request, { ignoreSearch: true })) || (ev.request.mode === 'navigate' ? caches.match(`${BASE}/notebook/`) : Response.error());
    }
  })());
});

self.addEventListener('message', (ev) => {
  if (ev.data?.keep) ev.waitUntil(caches.open(KEEP).then((c) => Promise.allSettled(ev.data.keep.map((u) => c.add(u)))).then(() => ev.source?.postMessage({ kept: ev.data.keep.length })));
});
