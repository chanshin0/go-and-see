// 지은 사이트(dist/)를 이 기기의 Chrome에서 열어 잰다. 잰 것만 docs/phone.md에 적고, 화면 여섯 장을 docs/screens.png로 남긴다.
//   npm run build && node tools/phone.mjs
// 하나라도 기준에 못 미치면 실패로 끝난다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readAll } from '../src/lib/store.mjs';
import { BASE, chrome, site, wait } from './chrome.mjs';

const WIDTHS = [320, 375, 768, 1280];
const HEIGHT = { 320: 640, 375: 812, 768: 1024, 1280: 800 };
const { regions } = readAll();
const r = regions.find((x) => x.slug === 'gg-guri') || regions[0];
const [stageW, stageH] = [1140, 1400];
const frame = (i, src) => `<div class="p" style="left:${30 + (i % 3) * 365}px;top:${30 + Math.floor(i / 3) * 690}px"><iframe id="s${i}" src="${src}"></iframe></div>`;
const { net, server, origin } = await site({ pages: { '/stage6': `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#E9EDE1}.p{position:absolute;width:350px;height:660px;display:flex;justify-content:center}iframe{width:375px;height:812px;border:0;transform:scale(.8);transform-origin:50% 0;flex:none;box-shadow:0 0 0 12px #1E2A28;border-radius:14px}</style>${[0, 1, 2, 3, 4, 5].map((i) => frame(i, 'about:blank')).join('')}` } });
const { open } = await chrome();
const home = `${origin}${BASE}/`;

// 화면 안에서 재는 것
const MEASURE = `(() => {
  const seen = (e) => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && !e.closest('[hidden],.vh,.skip'); };
  const rgb = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const back = (e) => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c.a > .99) return c; const g = getComputedStyle(x).backgroundImage.match(/rgb[^)]*\\)/g); /* 첫 화면의 바탕은 위가 밤빛, 아래가 종이색이다 */ if (g) return rgb(e.getBoundingClientRect().top + scrollY < 384 ? g[0] : g.at(-1)); } return { r: 255, g: 255, b: 255 }; };
  const fonts = []; const pale = [];
  const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (it.nextNode()) {
    const n = it.currentNode; const e = n.parentElement;
    if (!n.data.trim() || !seen(e) || e.closest('script,style,svg,option')) continue;
    const s = getComputedStyle(e); const px = parseFloat(s.fontSize); fonts.push(px);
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
const place = await p.js(`JSON.parse(localStorage['go-and-see:v1']).picks[0].path`);
const VIEWS = [['첫 화면', () => p.go(home)], ['고르기', () => p.go(`${home}r/${r.slug}/`)], ['수첩: 전화', () => tab(p, 'tonight')], ['수첩: 가서', () => tab(p, 'visit')], ['수첩: 견주기', () => tab(p, 'sum')], ['병원 한 곳', () => p.go(`${home}${place.slice(1)}`)], ['세어 보니', () => p.go(`${home}found/`)], ['어떻게 세었나', () => p.go(`${home}how/`)]];
for (const w of WIDTHS) {
  await p.size(w, HEIGHT[w]);
  for (const [name, to] of VIEWS) {
    await to(); await wait(250);
    const m = await p.js(MEASURE);
    rows.push({ w, name, ...m });
    if (m.over > 0) fails.push(`${w} ${name}: 가로로 ${m.over}px 넘침`);
    if (m.font < 14) fails.push(`${w} ${name}: 글자 ${m.font}px`);
    if (m.pale[0] < 4.5) fails.push(`${w} ${name}: 대비 ${m.pale[0]} "${m.pale[1]}"`);
    for (const s of m.small) fails.push(`${w} ${name}: 누르는 자리 ${s[0]} "${s[1]}"`);
  }
}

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
live.push(['첫 화면을 보는 중에 기기의 인터넷이 끊김', '바로', await notice()]);
await p.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
// 가기 전, 가는 날, 다녀온 뒤, 새 주
for (const [when, n, wrote] of [['가기 전', 1, true], ['가는 날', 0, true], ['다녀온 뒤, 아직 안 적음', -1, false], ['다녀온 뒤, 적음', -1, true]]) {
  await p.js(`(() => { const s = JSON.parse(localStorage['go-and-see:v1']); s.picks.forEach((x) => { x.date = '${day(n)}'; }); ${wrote ? '' : 's.bak = [s.marks, s.text]; s.marks = {}; s.text = {};'} ${wrote ? 'if (s.bak) { [s.marks, s.text] = s.bak; delete s.bak; }' : ''} localStorage['go-and-see:v1'] = JSON.stringify(s); })()`);
  await p.go(home);
  live.push([`${when} 첫 화면을 엶`, '바로', (await p.js(`document.querySelector('[data-resume]').textContent`)).replace(/[가-힣]+(요양)?병원/, '○○병원')]);
}
await p.js(`(() => { const s = JSON.parse(localStorage['go-and-see:v1']); s.seen = { '${r.slug}': { w: '${r.weeks.at(-2) || '2000-01-02'}' } }; localStorage['go-and-see:v1'] = JSON.stringify(s); })()`);
await p.go(home);
live.push(['지난번에 본 지역에 새 주의 답이 들어온 뒤 첫 화면을 엶', '바로', await p.js(`document.querySelector('[data-news]').textContent`)]);

const tight = (f) => (rows.every((x) => x[f] === rows[0][f]) ? rows[0][f] : null);
const md = `# 폰과 큰 화면에서 잰 것

\`npm run build && npm run phone\`이 지은 사이트를 Chrome에서 열어 재고 이 파일을 씁니다(\`tools/phone.mjs\`). 손으로 고치지 않습니다. 실제 휴대폰이 아니라 창의 폭을 바꿔 잰 것입니다. 잰 날: ${day(0)}

기준: 가로 넘침 0, 가장 작은 글자 14px 이상, 글자와 바탕의 대비 4.5 이상, 누르는 자리 높이 44px 이상. 문장 속 링크는 누르는 자리에 넣지 않고 따로 셉니다.

| 폭 | 화면 | 가로 넘침 | 가장 작은 글자 | 가장 낮은 대비 | 44px보다 낮은 누르는 자리 | 문장 속 링크 |
|---|---|---|---|---|---|---|
${rows.map((x) => `| ${x.w} | ${x.name} | ${Math.max(0, x.over)}px | ${Math.round(x.font * 10) / 10}px | ${x.pale[0]} | ${x.taps}개 중 ${x.small.length}개 | ${x.inline}개 |`).join('\n')}

## 느릴 때, 끊겼을 때, 다시 왔을 때

폭 375에서 서버를 늦추거나 끊고 화면에 나온 말을 그대로 옮겼습니다.

| 한 일 | 언제 | 화면에 나온 말 |
|---|---|---|
${live.map((x) => `| ${x.join(' | ')} |`).join('\n')}
`;
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs/phone.md'), md);

// 화면 여섯 장. 병원 이름과 전화번호는 흐리게, 적은 말은 보여 주려고 꾸민 것이다
const s = await open(`${origin}/stage6`, { width: stageW, height: stageH });
await p.js(`(() => { const s = JSON.parse(localStorage['go-and-see:v1']); s.picks.forEach((x) => { x.date = '${day(1)}'; }); s.seen = {}; localStorage['go-and-see:v1'] = JSON.stringify(s); })()`); // 같은 브라우저라 수첩을 함께 본다
const F = (i) => `document.getElementById('s${i}')`;
const put = async (i, src, then = '') => { await s.js(`new Promise((ok) => { ${F(i)}.onload = ok; ${F(i)}.src = '${src}'; })`); await wait(700); if (then) { await s.js(`(() => { const w = ${F(i)}.contentWindow; const d = w.document; ${then} })()`); await wait(900); } };
await s.js(`localStorage['x'] = 1`);
await put(0, `${BASE}/`, 'd.querySelector("[data-resume]").hidden = true;');
await put(1, `${BASE}/?2`, 'd.querySelector("[data-try] [data-mark=good]").click(); w.scrollTo(0, d.querySelector("#try").getBoundingClientRect().top + w.scrollY - 30);');
await put(2, `${BASE}/r/${r.slug}/`);
await put(3, `${BASE}/notebook/`, 'd.querySelector("#tab-visit").click(); w.scrollTo(0, 0);');
await put(4, `${BASE}/notebook/?2`, 'd.querySelector("#tab-sum").click(); w.scrollTo(0, 0);');
await put(5, `${BASE}/found/`, 'w.scrollTo(0, d.querySelector("#unsaid").getBoundingClientRect().top + w.scrollY - 30);');
fs.writeFileSync(path.join(ROOT, 'docs/screens.png'), await s.shot());
console.log(live.map((x) => x.join(' | ')).join('\n'));
if (fails.length) { console.error(`기준에 못 미치는 것 ${fails.length}건\n${[...new Set(fails)].slice(0, 60).join('\n')}`); process.exit(1); }
console.log('모두 기준 안');
process.exit(0);
