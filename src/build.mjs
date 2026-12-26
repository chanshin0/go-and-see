import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, readAll } from './lib/store.mjs';
import { countNation, countRegion, newNames } from './lib/facts.mjs';
import { findTwins, isVisitable, pathName } from './lib/places.mjs';
import { FROM_CLAIM } from './lib/questions.mjs';
import { noSpace } from './lib/text.mjs';
import { homePage } from './pages/home.mjs';
import { regionPage } from './pages/region.mjs';
import { placePage } from './pages/leaf.mjs';
import { notebookPage, foundPage, howPage, differencePage, aboutPage, notFoundPage, offlinePage } from './pages/others.mjs';
import { makeOg } from './og.mjs';
import { STYLE } from './pages/layout.mjs';
import { parseCss, pickCss, wordsOf, wordsOfScript } from './lib/style.mjs';

const t0 = Date.now();
const SITE_URL = (process.env.SITE_URL || 'http://localhost:4173/go-and-see').replace(/\/+$/, '');
const base = new URL(SITE_URL).pathname.replace(/\/$/, '');
const OUT = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.join(ROOT, 'dist');
const DATA_DIR = process.env.DATA_DIR || undefined;

const { regions, broken, meta } = readAll(DATA_DIR);
for (const b of broken) console.warn(`건너뜀: ${b.file} (${b.why})`);
if (!regions.length) console.warn('지역 자료가 하나도 없습니다. 빈 수첩만 있는 사이트를 짓습니다.');

fs.rmSync(OUT, { recursive: true, force: true });
const client = (f) => fs.readFileSync(path.join(ROOT, 'src/client', f), 'utf8');

// 꾸밈은 화면마다 쓰는 것만 HTML 안에 넣는다. 수첩은 담은 장을 나중에 끼우므로 장에 나오는 것까지 넣는다
const rules = parseCss(client('style.css'));
const LATER = new Set(['.btn', '.notice', '.toast', '.on', '.back', 'p', 'a', 'div', 'span']); // app.js가 어느 화면에나 띄우는 것
const inLeaf = new Set();
const styled = new Map();
function withStyle(p, html) {
  const words = wordsOf(html, new Set(LATER));
  if (/^r\/[^/]+\/[^/]+\//.test(p)) for (const w of words) inLeaf.add(w);
  if (p === 'notebook/index.html') { for (const w of inLeaf) words.add(w); wordsOfScript(client('app.js'), words); }
  const key = [...words].filter((w) => !w.startsWith('#')).sort().join(' ');
  if (!styled.has(key)) styled.set(key, pickCss(rules, words));
  return html.replace(STYLE, () => `\n${styled.get(key)}\n`);
}
const write = (p, text) => {
  const body = p.endsWith('.html') ? withStyle(p, text) : text;
  const f = path.join(OUT, p);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, body);
};

// 주소: 같은 지역에서 이름이 겹치면 식별값 앞 여섯 글자를 붙인다
const paths = new Map();
for (const r of regions) {
  const used = new Map();
  const twins = findTwins(r.places, [r.short]);
  for (const p of r.places) {
    if (twins[p.id]) p.twins = twins[p.id];
    if (!isVisitable(p.kind)) continue;
    const n = pathName(p.name);
    paths.set(p.id, used.has(n) ? `${n}-${p.id.slice(0, 6)}` : n);
    used.set(n, p.id);
  }
}
const nation = countNation(regions);
const common = { base, site: SITE_URL, regions, meta, nation, paths };

// 첫 화면에 옮길 말은 손으로 고르지 않고 규칙으로 뽑는다: 최근 주, 잘리지 않은 짧은 문장, 병원 이름이 없는 것
const example = (keys, mark) => {
  const c = nation.places.filter(({ p }) => p.kind === 'hospital' && paths.has(p.id)).flatMap(({ p, r }) => p.claims
    .filter((q) => keys.includes(q.k) && !q.h && !q.t && !q.col && q.x.length >= 16 && q.x.length <= 46 && /다[.]$/.test(q.x) && !/병원|요양원/.test(q.x) && !noSpace(q.x).includes(noSpace(p.name).slice(0, 3)))
    .map((q) => ({ quote: { ...q, at: r }, region: r.short, path: `/r/${r.slug}/${encodeURIComponent(paths.get(p.id))}/`, q: FROM_CLAIM[q.k].split('? ')[0].replace(/\??$/, /나요|던가요|인가요|시나요/.test(FROM_CLAIM[q.k].split('? ')[0]) ? '?' : ''), mark })));
  return c.sort((a, b) => b.quote.w.localeCompare(a.quote.w) || a.quote.x.length - b.quote.x.length || a.path.localeCompare(b.path))[0];
};
const fresh = new Map(regions.map((r) => [r.slug, newNames(r).length]));
const examples = [example(['clean', 'kind'], 'hmm'), example(['rehab'], 'good'), example(['night', 'care'], 'bad')].filter(Boolean);
const goScore = (x) => (/냄새/.test(x) ? 4 : 0) + (/태도|응대|분위기/.test(x) ? 2 : 0) + (/직접/.test(x) ? 1 : 0);
const goQuotes = [];
for (const a of nation.go.filter((x) => x.go.x).sort((x, y) => goScore(y.go.x) - goScore(x.go.x) || Number(x.go.t || 0) - Number(y.go.t || 0) || y.w.localeCompare(x.w))) {
  if (goQuotes.length < 2 && !goQuotes.some((q) => q.ai === a.ai)) goQuotes.push({ ...a.go, ai: a.ai, w: a.w, at: a.region });
}
Object.assign(common, { examples, goQuotes, fresh });

const pages = [];
const put = (p, html, week) => { write(`${p.slice(1)}index.html`, html); pages.push({ p, week }); };
put('/', homePage(common), nation.now);
for (const r of regions) {
  const near = regions.filter((x) => x.group === r.group && x.slug !== r.slug);
  const rp = `/r/${r.slug}/`;
  put(rp, regionPage({ ...common, region: r, near, path: rp }), r.weeks.at(-1));
  for (const p of r.places) if (paths.has(p.id)) {
    const pp = `${rp}${paths.get(p.id)}/`;
    put(pp, placePage({ ...common, region: r, place: p, path: pp }), r.weeks.at(-1));
  }
}
put('/notebook/', notebookPage(common));
if (nation.all.length) put('/found/', foundPage(common), nation.now);
if (nation.all.length) put('/how/', howPage(common), nation.now);
if (nation.all.length) put('/difference/', differencePage(common));
put('/about/', aboutPage(common));
write('404.html', notFoundPage(common));
write('offline.html', offlinePage(common));

// 글꼴: 화면에 쓰인 조각만 브라우저가 받는다(unicode-range)
const fontCss = [];
fs.mkdirSync(path.join(OUT, 'fonts'), { recursive: true });
for (const [pkg, weights] of [['ibm-plex-sans-kr', [400, 600]], ['nanum-pen-script', [400]]]) {
  const dir = path.join(ROOT, 'node_modules/@fontsource', pkg);
  for (const w of weights) {
    const css = fs.readFileSync(path.join(dir, `${w}.css`), 'utf8');
    for (const block of css.match(/@font-face\s*{[^}]*}/g) || []) {
      const file = block.match(/files\/([^)]+\.woff2)/)?.[1];
      if (!file) continue;
      fs.copyFileSync(path.join(dir, 'files', file), path.join(OUT, 'fonts', file));
      fontCss.push(block.replace(/src:[^;]*;/, `src:url(fonts/${file}) format('woff2');`).replace(/\s+/g, ' '));
    }
  }
  fs.copyFileSync(path.join(dir, 'LICENSE'), path.join(OUT, 'fonts', `${pkg}-LICENSE.txt`));
}
write('fonts.css', `${fontCss.join('\n')}\n`);
write('app.js', `${client('states.js')}\n${client('app.js')}`);
write('find.js', client('find.js'));
const version = crypto.createHash('sha256').update(client('style.css') + client('app.js') + client('states.js') + client('sw.js') + client('find.js') + nation.now + fs.readdirSync(path.join(ROOT, 'src/art')).map((f) => `${f}${fs.statSync(path.join(ROOT, 'src/art', f)).size}`).join()).digest('hex').slice(0, 10);
write('sw.js', client('sw.js').replace('__VERSION__', version).replace('__BASE__', base));
write('icon.svg', client('icon.svg'));
fs.cpSync(path.join(ROOT, 'src/art'), path.join(OUT, 'art'), { recursive: true, filter: (f) => !/\.(json|jpg)$/.test(f) });
write('site.webmanifest', JSON.stringify({ name: '가서 보세요', short_name: '가서 보세요', lang: 'ko', start_url: `${base}/notebook/`, scope: `${base}/`, display: 'standalone', background_color: '#F3ECDC', theme_color: '#F3ECDC', icons: [{ src: `${base}/icon.svg`, sizes: 'any', type: 'image/svg+xml' }, { src: `${base}/icon-512.png`, sizes: '512x512', type: 'image/png' }] }));
write('.nojekyll', '');
const abs = (p) => SITE_URL + p.split('/').map(encodeURIComponent).join('/');
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((x) => `<url><loc>${abs(x.p)}</loc>${x.week ? `<lastmod>${x.week}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

if (process.env.OG !== 'off') makeOg({ write, regions, paths, nation, countRegion });
console.log(`화면 ${pages.length + 2}장, 지역 ${regions.length}곳, ${((Date.now() - t0) / 1000).toFixed(1)}초. ${SITE_URL}/`);
