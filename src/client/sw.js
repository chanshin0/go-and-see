// 한 번 연 화면은 전파가 없어도 열리게 한다. 병원 지하나 엘리베이터에서도 수첩은 있어야 한다.
const CACHE = 'go-and-see-__VERSION__';
const KEEP = 'go-and-see-kept'; // 수첩에 담은 화면. 판이 바뀌어도 지우지 않는다.
const BASE = '__BASE__';
const SHELL = ['/', '/notebook/', '/offline.html', '/style.css', '/app.js', '/find.js', '/icon.svg'].map((p) => BASE + p);
// 받아 둔 것이 있으면 이만큼만 기다리고 그것을 쓴다(밀리초). 모양과 움직임을 맡은 파일은 짧게 기다려 수첩이 늦지 않게 한다
const WAIT = 4000;
const WAIT_PART = 800;

self.addEventListener('install', (ev) => ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (ev) => ev.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('go-and-see-') && k !== CACHE && k !== KEEP).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', (ev) => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(`${BASE}/`)) return;
  const font = /\/fonts\//.test(url.pathname);
  const notebook = url.pathname === `${BASE}/notebook/`;
  const load = (async () => {
    const res = await fetch(ev.request);
    const copy = res.ok ? res.clone() : null;
    return { res, saved: copy && caches.open(font ? KEEP : CACHE).then((c) => c.put(ev.request, copy)) };
  })();
  ev.respondWith((async () => {
    // 지금 판에서 먼저 찾고, 없으면 담아 둔 것에서 찾는다
    const have = await (await caches.open(CACHE)).match(ev.request, { ignoreSearch: true }) || await (await caches.open(KEEP)).match(ev.request, { ignoreSearch: true });
    if (have && (font || notebook)) return have; // 수첩은 기다리지 않는다. 새 판은 뒤에서 받아 둔다
    try {
      if (!have) return (await load).res;
      return await Promise.race([load.then((x) => x.res), new Promise((_, no) => { setTimeout(() => no(new Error('느림')), /\.(js|css)$/.test(url.pathname) ? WAIT_PART : WAIT); })]);
    } catch {
      return have || (ev.request.mode === 'navigate' ? caches.match(`${BASE}/offline.html`) : Response.error());
    }
  })());
  ev.waitUntil(load.then((x) => x.saved).catch(() => {}));
});

self.addEventListener('message', (ev) => {
  if (ev.data?.keep) ev.waitUntil(caches.open(KEEP).then((c) => Promise.allSettled(ev.data.keep.map((u) => c.add(u)))).then(() => ev.source?.postMessage({ kept: ev.data.keep.length })));
});
