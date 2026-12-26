// 지은 사이트 전체를 살핀다: 끊긴 링크, 제목·설명·그림·주소의 빠짐과 겹침, 출처 표시, 열쇠가 새어 나갔는지.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../src/lib/store.mjs';

const dir = path.resolve(process.env.OUT_DIR || path.join(ROOT, 'dist'));
const SITE = (process.env.SITE_URL || 'http://localhost:4173/go-and-see').replace(/\/+$/, '');
const base = new URL(SITE).pathname.replace(/\/$/, '');
const bad = [];
const files = fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(dir, f)).isFile());
const nfc = new Set(files.map((f) => f.normalize('NFC')));
const exists = (p) => { const f = p.replace(/^\//, '').normalize('NFC'); return nfc.has(f) || nfc.has(`${f.replace(/\/$/, '')}/index.html`.replace(/^\//, '')); };
const un = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const titles = new Map();
const descs = new Map();
const canon = new Set();
const ids = new Map();
let links = 0;
let outs = new Set();
for (const f of files.filter((x) => x.endsWith('.html'))) {
  const h = fs.readFileSync(path.join(dir, f), 'utf8');
  const one = (re, what) => { const m = [...h.matchAll(re)]; if (m.length !== 1 || !m[0][1].trim()) bad.push(`${f}: ${what} ${m.length}개`); return un(m[0]?.[1] || ''); };
  const t = one(/<title>([^<]*)<\/title>/g, 'title');
  const d = one(/<meta name="description" content="([^"]*)"/g, 'description');
  const c = one(/<link rel="canonical" href="([^"]*)"/g, 'canonical');
  const og = one(/<meta property="og:image" content="([^"]*)"/g, 'og:image');
  if ((h.match(/<h1[ >]/g) || []).length !== 1) bad.push(`${f}: h1이 하나가 아님`);
  for (const [m, v, w] of [[titles, t, '제목'], [descs, d, '설명']]) { if (m.has(v)) bad.push(`${f}: ${w}이 ${m.get(v)}와 같음: ${v}`); m.set(v, f); }
  canon.add(decodeURIComponent(c));
  if (!og.startsWith(`${SITE}/og/`) || (process.env.OG !== 'off' && !exists(decodeURIComponent(og.slice(SITE.length))))) bad.push(`${f}: 그림 없음 ${og}`);
  if (!/출처: GenRank\.com/.test(h)) bad.push(`${f}: 출처 없음`);
  if (!/<style>\s*[^<]*--paper:/.test(h) || h.includes('/*STYLE*/')) bad.push(`${f}: 꾸밈이 들어 있지 않음`);
  if (/noindex/i.test(h)) bad.push(`${f}: noindex`);
  if (/^(r|found|how)\//.test(f) || f === 'index.html') {
    if (!/href="https:\/\/www\.genrank\.com\/ko-kr\/(c|e|q)\//.test(h)) bad.push(`${f}: GenRank 화면 링크 없음`);
    if (!/20\d\d년 \d+월 \d+일 주/.test(h)) bad.push(`${f}: 측정 주 없음`);
  }
  const idset = [...h.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  if (new Set(idset).size !== idset.length) bad.push(`${f}: id가 겹침`);
  ids.set(f, new Set(idset));
  for (const m of h.matchAll(/(?:href|src|srcset)="([^"]+)"/g)) {
    const u = un(m[1]);
    if (/^https?:/.test(u)) { if (!u.startsWith(SITE)) { outs.add(u); if (/[<>"\s]/.test(u)) bad.push(`${f}: 이상한 주소 ${u}`); } continue; }
    if (/^(tel:|#)/.test(u)) continue;
    if (/^(javascript|data):/i.test(u)) { bad.push(`${f}: 막아야 할 주소 ${u}`); continue; }
    links += 1;
    const p = decodeURIComponent(u.split('#')[0]);
    if (!p.startsWith(`${base}/`) || !exists(p.slice(base.length) || '/')) if (p !== `${base}/`) bad.push(`${f}: 끊긴 링크 ${u}`);
  }
}
const map = [...fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)/g)].map((m) => decodeURIComponent(m[1]));
for (const u of map) if (!canon.has(u)) bad.push(`sitemap에만 있음: ${u}`);
for (const u of canon) if (!map.includes(u) && !/(404|offline)\.html$/.test(u)) bad.push(`sitemap에 없음: ${u}`);
if (/Disallow: \/\S*/.test(fs.readFileSync(path.join(dir, 'robots.txt'), 'utf8'))) bad.push('robots가 막음');
const key = process.env.GENRANK_API_KEY;
for (const f of files.filter((x) => !/\.(png|avif|webp|woff2)$/.test(x))) {
  const s = fs.readFileSync(path.join(dir, f), 'utf8');
  if (/grk_[A-Za-z0-9]/.test(s) || (key && s.includes(key))) bad.push(`${f}: API 열쇠가 들어 있음`);
}
console.log(`html ${titles.size}장, 안쪽 링크 ${links}개, 바깥 주소 ${outs.size}개, sitemap ${map.length}개`);
if (bad.length) { console.error(`문제 ${bad.length}건\n${bad.slice(0, 40).join('\n')}`); process.exit(1); }
console.log('문제 없음');
