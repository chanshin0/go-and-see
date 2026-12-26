// 지은 사이트(dist/)를 이 기기의 Chrome에서 열어 잰다. 잰 것만 docs/phone.md에 적고, 화면 여섯 장을 docs/screens.png로 남긴다.
//   npm run build && node tools/phone.mjs
// 하나라도 기준에 못 미치면 실패로 끝난다.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT, readAll } from '../src/lib/store.mjs';
import { BASE, chrome, site, wait } from './chrome.mjs';

const WIDTHS = [320, 375, 768, 1280];
const HEIGHT = { 320: 640, 375: 812, 768: 1024, 1280: 800 };
const { regions } = readAll();
const r = regions.find((x) => x.slug === 'gg-guri') || regions[0];
const [stageW, stageH] = [1140, 1400];
const frame = (i, src) => `<div class="p" style="left:${30 + (i % 3) * 365}px;top:${30 + Math.floor(i / 3) * 690}px"><iframe id="s${i}" src="${src}"></iframe></div>`;
const { net, server, origin } = await site({ pages: { '/stage6': `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#E4D9C2}.p{position:absolute;width:350px;height:660px;display:flex;justify-content:center}iframe{width:375px;height:812px;border:0;transform:scale(.8);transform-origin:50% 0;flex:none;box-shadow:0 0 0 10px #22302D;border-radius:14px}</style>${[0, 1, 2, 3, 4, 5].map((i) => frame(i, 'about:blank')).join('')}` } });
const { open } = await chrome();
const home = `${origin}${BASE}/`;

// 화면 안에서 재는 것
const MEASURE = `(() => {
  const seen = (e) => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && e.checkVisibility() && !e.closest('[hidden],.vh,.skip'); };
  const rgb = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const back = (e) => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c.a > .99) return c; const g = getComputedStyle(x).backgroundImage.match(/rgb[^)]*\\)/g); /* 수첩의 바탕은 위가 그 자리의 빛, 아래가 종이빛이다 */ if (g) return rgb(e.getBoundingClientRect().top + scrollY < 384 ? g[0] : g.at(-1)); } return { r: 255, g: 255, b: 255 }; };
  const fonts = []; const pale = [];
  const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (it.nextNode()) {
    const n = it.currentNode; const e = n.parentElement;
    if (!n.data.trim() || !seen(e) || e.closest('script,style,svg,option')) continue;
    const s = getComputedStyle(e); const px = parseFloat(s.fontSize); fonts.push(px);
    if (e.closest('.hero h1,.home .top')) continue; // 그림 위의 글은 아래 onArt가 그림의 실제 색으로 잰다
    const a = lum(rgb(s.color)); const b = lum(back(e)); const c = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (!e.closest(':disabled')) pale.push([Math.round(c * 100) / 100, n.data.trim().slice(0, 16)]);
  }
  const small = []; let inline = 0; let taps = 0;
  for (const e of document.querySelectorAll('a[href],button,input,summary,textarea')) {
    if (!seen(e) || e.disabled) continue;
    const s = getComputedStyle(e);
    if (e.tagName === 'A' && s.display === 'inline') { inline += 1; continue; }
    taps += 1; const b = e.getBoundingClientRect(); const h = Math.round(b.height * 10) / 10; const w = Math.round(b.width * 10) / 10;
    if (h < 44 || w < 24) small.push([w + 'x' + h, (e.textContent || e.placeholder || e.name || '').trim().slice(0, 16)]);
  }
  pale.sort((a, b) => a[0] - b[0]);
  return { over: document.documentElement.scrollWidth - innerWidth, font: Math.min(...fonts), pale: pale[0], small, taps, inline };
})()`;

// 그림 위에 놓인 글: 글만 감추고 화면을 찍어, 글자가 놓인 자리에서 글자색에 가장 가까운 2%의 바탕과 견준다
const ART_TEXT = '.hero h1, .home .top a';
async function onArt(p) {
  const at = await p.js(`[...document.querySelectorAll('${ART_TEXT}')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { c: getComputedStyle(e).color, t: e.textContent.trim().slice(0, 16), r: [...r.getClientRects()].map((b) => [b.left, b.top, b.width, b.height].map(Math.round)).filter((b) => b[2] > 2) }; })`);
  if (!at.length) return null;
  await p.js(`document.querySelectorAll('${ART_TEXT}').forEach((e) => { e.style.opacity = 0; })`); await wait(120);
  const png = (await p.shot()).toString('base64');
  await p.js(`document.querySelectorAll('${ART_TEXT}').forEach((e) => { e.style.opacity = ''; })`);
  return p.js(`(async () => {
    const im = new Image(); im.src = 'data:image/png;base64,${png}'; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
    return ${JSON.stringify(at)}.map((e) => { const a = lum(...e.c.match(/[\\d.]+/g).map(Number)); const all = [];
      for (const [l, t, w, h] of e.r) { const d = x.getImageData(Math.max(0, l), Math.max(0, t), w, h).data; for (let i = 0; i < d.length; i += 4) { const b = lum(d[i], d[i + 1], d[i + 2]); all.push((Math.max(a, b) + .05) / (Math.min(a, b) + .05)); } }
      all.sort((m, n) => m - n); return [Math.round(all[Math.floor(all.length * .02)] * 100) / 100, e.t]; }).sort((m, n) => m[0] - n[0])[0];
  })()`);
}

// HTML 안에 골라 넣은 꾸밈에서 빠진 것이 없는가: 정본(style.css)의 선택자 가운데 이 화면에 맞는 요소가 있는데 HTML에는 없는 것
const MISSING = `(() => {
  const full = new CSSStyleSheet(); full.replaceSync(${JSON.stringify(fs.readFileSync(path.join(ROOT, 'src/client/style.css'), 'utf8'))});
  const flat = (rs, at = '') => [...rs].flatMap((x) => (x.selectorText ? x.selectorText.split(/,(?![^(]*\\))/).map((s) => at + '|' + s.trim()) : x.media ? flat(x.cssRules, x.media.mediaText) : []));
  const own = [...document.styleSheets].filter((x) => !x.href).flatMap((x) => flat(x.cssRules)); const have = new Set(own);
  return flat(full.cssRules).filter((k) => { if (have.has(k)) return false; const s = k.slice(k.indexOf('|') + 1).replace(/::[\\w-]+/g, '').replace(/:(hover|focus-visible|focus|checked|disabled|empty|placeholder-shown)/g, ''); return document.querySelector(s.trim() || '*'); });
})()`;
const missing = new Set();
const look = async () => { for (const k of await p.js(MISSING)) missing.add(`${await p.js('decodeURI(location.pathname)')}: 꾸밈이 HTML에 없음 ${k}`); };

const today = new Date(); const day = (n) => { const d = new Date(+today + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function makeNotebook(p) {
  await p.go(`${home}r/${r.slug}/`);
  await p.js('[1,2].forEach((i) => document.querySelectorAll("[data-pick]")[i].click()); document.querySelector("[data-bar] button").click()');
  await p.until('document.querySelector("[data-filled] [data-leaf]")', '수첩'); await wait(700);
  await p.js(`(() => { const s = JSON.parse(localStorage['go-and-see:v1']); const [a, b] = s.picks.map((x) => x.id); s.marks[a] = { 'l-smell': 'good', 'l-voice': 'good' }; s.text[a] = { 'l-smell': '된장국 냄새가 났다', 'l-bell': '5초 만에 왔다' }; s.marks[b] = { 'l-smell': 'hmm', 'l-voice': 'good' }; s.text[b] = { 'l-voice': '이름을 부르고 눈을 맞췄다', 'l-bell': '2분 10초 만에 왔다' }; localStorage['go-and-see:v1'] = JSON.stringify(s); })()`);
}
const tab = (p, k) => p.js(`sessionStorage.setItem('part', '${k}')`).then(() => p.go(`${home}notebook/`));

const rows = []; const fails = [];
const p = await open(home, { width: 375, height: 812 });
await makeNotebook(p);
const saved = await p.js(`localStorage['go-and-see:v1']`);
const place = await p.js(`JSON.parse(localStorage['go-and-see:v1']).picks[0].path`);
const VIEWS = [['첫 화면', () => p.go(home)], ['고르기', () => p.go(`${home}r/${r.slug}/`)], ['수첩: 전화', () => tab(p, 'tonight')], ['수첩: 가서', () => tab(p, 'visit')], ['수첩: 견주기', () => tab(p, 'sum')], ['병원 한 곳', () => p.go(`${home}${place.slice(1)}`)], ['세어 보니', () => p.go(`${home}found/`)], ['어떻게 세었나', () => p.go(`${home}how/`)]];
for (const w of WIDTHS) {
  await p.size(w, HEIGHT[w]);
  for (const [name, to] of VIEWS) {
    await to(); await wait(250);
    const m = await p.js(MEASURE);
    // 접어 둔 칸은 보이지 않으므로 빼고 잰 뒤, 모두 펼쳐 글의 대비와 누르는 자리를 한 번 더 잰다
    const folds = "[...document.querySelectorAll('details')].filter((d) => !d.open)"; await p.js(`window.__f = ${folds}; __f.forEach((d) => { d.open = true; }); 1`); await wait(150);
    const u = await p.js(MEASURE); await p.js("__f.forEach((d) => { d.open = false; }); 1"); await wait(150);
    if (u.pale[0] < m.pale[0]) m.pale = u.pale; if (u.over > m.over) m.over = u.over; if (u.small.length > m.small.length) m.small = u.small; m.font = Math.min(m.font, u.font); m.taps = u.taps; m.inline = u.inline;
    const o = name === '첫 화면' ? await onArt(p) : null; if (o && o[0] < m.pale[0]) m.pale = o; await look();
    rows.push({ w, name, ...m });
    if (m.over > 0) fails.push(`${w} ${name}: 가로로 ${m.over}px 넘침`);
    if (m.font < 14) fails.push(`${w} ${name}: 글자 ${m.font}px`);
    if (m.pale[0] < 4.5) fails.push(`${w} ${name}: 대비 ${m.pale[0]} "${m.pale[1]}"`);
    for (const s of m.small) fails.push(`${w} ${name}: 누르는 자리 ${s[0]} "${s[1]}"`);
  }
}

for (const x of ['about/', 'difference/', '404.html', 'offline.html']) { await p.go(home + x); await look(); }

// 밀지 않고 바로 쓸 수 있는가: 지역 칸과 "열기"가 첫 화면 안에 온전히 있고, 그 자리를 누르면 그것이 눌리는가
const q0 = await open(home, { width: 375, height: 812 });
const fold = [];
for (const [w, h] of [[320, 568], [320, 640], [375, 667], [375, 812]]) {
  await q0.size(w, h); await q0.js('localStorage.clear()'); await q0.go(home);
  const f = await q0.js(`(() => { const at = (e) => { const b = e.getBoundingClientRect(); const x = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return [Math.round(b.top), Math.round(b.bottom), b.top >= 0 && b.bottom <= innerHeight && e.contains(x)]; }; return { q: at(document.querySelector('#q')), b: at(document.querySelector('[data-search] button')), sheet: Math.round(document.querySelector('#try').getBoundingClientRect().bottom) }; })()`);
  fold.push({ w, h, ...f });
  if (!f.q[2] || !f.b[2]) fails.push(`${w}x${h}: 지역 칸이나 "열기"가 첫 화면에 온전히 보이지 않음`);
}
await q0.send('Page.close').catch(() => {}); await p.send('Page.bringToFront');
await p.js(`localStorage['go-and-see:v1'] = ${JSON.stringify(saved)}`);
const size = (f) => { const b = fs.readFileSync(path.join(ROOT, 'dist', f)); const css = b.toString().match(/<style>([\s\S]*?)<\/style>/)[1]; return [f, b.length, Buffer.byteLength(css), zlib.gzipSync(b).length]; };
const kb = (n) => `${(n / 1024).toFixed(1)}KB`;

// 느림과 끊김을 실제로 일으켜 화면에 나온 말을 적는다
await p.size(375, 812); await p.go(home); await wait(1500);
const notice = () => p.js(`document.querySelector('.notice p')?.textContent || ''`);
const live = [];
net.delay = 9000;
// 화면을 옮기는 동안 Chrome은 밖에서 묻는 말에 답하지 않는다. 화면이 스스로 적어 두게 하고 옮긴 뒤에 읽는다
await p.js(`(() => { delete localStorage.seenNotice; new MutationObserver(() => { const n = document.querySelector('.notice p'); if (n && !localStorage.seenNotice) localStorage.seenNotice = JSON.stringify([Date.now() - window.t0, n.textContent]); }).observe(document.body, { childList: true }); setTimeout(() => { window.t0 = Date.now(); document.querySelector('[data-slug]:not([data-slug="${r.slug}"])').click(); }, 0); })()`);
await wait(500); await p.until(`location.pathname.includes('/r/') && localStorage.seenNotice`, '느리다는 안내');
const [ms, said] = JSON.parse(await p.js('localStorage.seenNotice'));
live.push(['서버가 9초 늦게 대답할 때 지역을 누름', `${(ms / 1000).toFixed(1)}초 뒤`, said]);
const t1 = Date.now();
await p.send('Page.navigate', { url: `${home}notebook/` }); await p.until(`location.pathname.endsWith('/notebook/') && document.querySelector('[data-filled] [data-leaf]')`, '느릴 때 수첩');
live.push(['그대로 느린데 담아 둔 수첩을 엶', `${((Date.now() - t1) / 1000).toFixed(1)}초 뒤`, '수첩이 열림']);
net.delay = 0; net.on = false; server.closeAllConnections();
const other = regions.find((x) => x.slug !== r.slug && x.slug !== regions[0].slug).slug;
await p.send('Page.navigate', { url: `${home}r/${other}/` }); await p.until(`document.querySelector('h1')?.textContent.includes('받아 두지 않은')`, '끊긴 화면');
live.push(['서버가 끊긴 채 처음 보는 지역을 엶', '바로', await p.js(`document.querySelector('h1').innerText.replace(/\\s+/g, ' ') + '. ' + document.querySelector('.lead').textContent`)]);
await p.send('Page.navigate', { url: `${home}notebook/` }); await p.until(`location.pathname.endsWith('/notebook/') && document.querySelector('[data-filled] [data-leaf]')`, '끊긴 채 수첩');
live.push(['서버가 끊긴 채 담아 둔 수첩을 엶', '바로', '수첩이 열림']);
net.on = true; await p.go(home);
await p.send('Network.enable'); await p.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await p.until(`document.querySelector('.notice')`, '끊겼다는 안내');
await look();
live.push(['첫 화면을 보는 중에 기기의 인터넷이 끊김', '바로', await notice()]);
await p.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
// 가기 전, 가는 날, 다녀온 뒤, 새 주
for (const [when, n, wrote] of [['가기 전', 1, true], ['가는 날', 0, true], ['다녀온 뒤, 아직 안 적음', -1, false], ['다녀온 뒤, 적음', -1, true]]) {
  await p.js(`(() => { const s = JSON.parse(localStorage['go-and-see:v1']); s.picks.forEach((x) => { x.date = '${day(n)}'; }); ${wrote ? '' : 's.bak = [s.marks, s.text]; s.marks = {}; s.text = {};'} ${wrote ? 'if (s.bak) { [s.marks, s.text] = s.bak; delete s.bak; }' : ''} localStorage['go-and-see:v1'] = JSON.stringify(s); })()`);
  await p.go(home);
  await look(); await wait(500);
  const o = await onArt(p); if (o[0] < 4.5) fails.push(`${when} 첫 화면의 그림 위 글: 대비 ${o[0]} "${o[1]}"`);
  // 가장 작은 화면에서는 메뉴가 등갓에 닿는다
  await p.size(320, 568); await wait(300); const narrow = await onArt(p); console.log(`${when} 첫 화면, 폭 320, 그림 위 글의 가장 낮은 대비 ${narrow[0]} "${narrow[1]}"`);
  if (narrow[0] < 4.5) fails.push(`${when} 첫 화면(폭 320)의 그림 위 글: 대비 ${narrow[0]} "${narrow[1]}"`);
  await p.size(375, HEIGHT[375]);
  live.push([`${when} 첫 화면을 엶`, '바로', (await p.js(`document.querySelector('[data-resume]').textContent`)).replace(/[가-힣]+(요양)?병원/, '○○병원')]);
}
await p.js(`(() => { const s = JSON.parse(localStorage['go-and-see:v1']); s.seen = { '${r.slug}': { w: '${r.weeks.at(-2) || '2000-01-02'}' } }; localStorage['go-and-see:v1'] = JSON.stringify(s); })()`);
await p.go(home);
live.push(['지난번에 본 지역에 새 주의 답이 들어온 뒤 첫 화면을 엶', '바로', await p.js(`document.querySelector('[data-news]').textContent`)]);

fails.push(...missing);
const md = `# 폰과 큰 화면에서 잰 것

\`npm run build && npm run phone\`이 지은 사이트를 Chrome에서 열어 재고 이 파일을 씁니다(\`tools/phone.mjs\`). 손으로 고치지 않습니다. 실제 휴대폰이 아니라 창의 폭을 바꿔 잰 것입니다. 잰 날: ${day(0)}

기준: 가로 넘침 0, 가장 작은 글자 14px 이상, 글자와 바탕의 대비 4.5 이상, 누르는 자리 높이 44px 이상. 문장 속 링크는 누르는 자리에 넣지 않고 따로 셉니다. 그림 위에 놓인 글은 글만 감추고 찍은 화면에서, 글자가 놓인 자리의 실제 색으로 대비를 잽니다.

| 폭 | 화면 | 가로 넘침 | 가장 작은 글자 | 가장 낮은 대비 | 44px보다 낮은 누르는 자리 | 문장 속 링크 |
|---|---|---|---|---|---|---|
${rows.map((x) => `| ${x.w} | ${x.name} | ${Math.max(0, x.over)}px | ${Math.round(x.font * 10) / 10}px | ${x.pale[0]} | ${x.taps}개 중 ${x.small.length}개 | ${x.inline}개 |`).join('\n')}

## 밀지 않고 바로 쓰기

처음 온 분이 첫 화면을 열었을 때입니다. 숫자는 화면 맨 위에서 잰 자리(px)입니다.

| 화면 크기 | 지역 칸 | "열기" | 온전히 보이고 눌리나 | 수첩 한 장의 아래 끝 |
|---|---|---|---|---|
${fold.map((x) => `| ${x.w}x${x.h} | ${x.q[0]}~${x.q[1]} | ${x.b[0]}~${x.b[1]} | ${x.q[2] && x.b[2] ? '예' : '아니오'} | ${x.sheet} |`).join('\n')}

## HTML의 크기

그 화면에서 쓰는 꾸밈을 HTML 안에 넣어, 스타일 파일을 기다리지 않고 그립니다(\`src/lib/style.mjs\`). 위의 여덟 화면을 네 폭에서 열고 나머지 네 화면도 열어, 정본에 있는데 HTML에 빠진 꾸밈이 ${missing.size}개인 것을 확인했습니다.

| 화면 | HTML | 그 가운데 꾸밈 | 줄여 보낼 때(gzip) |
|---|---|---|---|
${['index.html', `r/${r.slug}/index.html`, `${place.slice(1)}index.html`, 'notebook/index.html', 'found/index.html', 'how/index.html'].map((f, i) => { const [, a, b, c] = size(decodeURIComponent(f)); return `| ${['첫 화면', '고르기', '병원 한 곳', '내 수첩', '세어 보니', '어떻게 세었나'][i]} | ${kb(a)} | ${kb(b)} | ${kb(c)} |`; }).join('\n')}

## 느릴 때, 끊겼을 때, 다시 왔을 때

폭 375에서 서버를 늦추거나 끊고 화면에 나온 말을 그대로 옮겼습니다.

| 한 일 | 언제 | 화면에 나온 말 |
|---|---|---|
${live.map((x) => `| ${x.join(' | ')} |`).join('\n')}
`;
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs/phone.md'), md);

// 화면 여섯 장. 병원 이름과 전화번호는 흐리게, 적은 말은 보여 주려고 꾸민 것이다
const s = await open(`${origin}/stage6`, { width: stageW, height: stageH, scale: 1.5 });
await p.js(`(() => { const s = JSON.parse(localStorage['go-and-see:v1']); s.picks.forEach((x) => { x.date = '${day(1)}'; }); s.seen = {}; localStorage['go-and-see:v1'] = JSON.stringify(s); })()`); // 같은 브라우저라 수첩을 함께 본다
const F = (i) => `document.getElementById('s${i}')`;
const put = async (i, src, then = '') => { await s.js(`new Promise((ok) => { ${F(i)}.onload = ok; ${F(i)}.src = '${src}'; })`); await wait(700); if (then) { await s.js(`(() => { const w = ${F(i)}.contentWindow; const d = w.document; ${then} })()`); await wait(900); } };
await s.js(`localStorage['x'] = 1`);
await put(0, `${BASE}/`, 'd.querySelector("[data-resume]").hidden = true; d.querySelector(".hero").classList.remove("back");');
await put(1, `${BASE}/?2`, 'd.querySelector("[data-try] [data-mark=good]").click(); w.scrollTo(0, d.querySelector("#try").getBoundingClientRect().top + w.scrollY - 24);');
await put(2, `${BASE}/r/${r.slug}/`);
await put(3, `${BASE}/notebook/`, 'd.querySelector("#tab-visit").click(); w.scrollTo(0, 0);');
await put(4, `${BASE}/notebook/?2`, 'd.querySelector("#tab-sum").click(); w.scrollTo(0, 0);');
await put(5, `${BASE}/found/`, 'w.scrollTo(0, d.querySelector("#unsaid").getBoundingClientRect().top + w.scrollY - 30);');
fs.writeFileSync(path.join(ROOT, 'docs/screens.png'), await s.shot());
console.log(live.map((x) => x.join(' | ')).join('\n'));
if (fails.length) { console.error(`기준에 못 미치는 것 ${fails.length}건\n${[...new Set(fails)].slice(0, 60).join('\n')}`); process.exit(1); }
console.log('모두 기준 안');
process.exit(0);
