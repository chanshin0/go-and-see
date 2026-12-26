// 시연 영상을 만든다. 지은 사이트(dist/)를 이 기기에서 열고, 실제 브라우저 화면을 그대로 녹화한다.
//   npm run build && node tools/demo.mjs            → shots/demo.mp4 (1920x1080, 소리 없음, 자막은 화면에 새김)
// 필요한 것: Chrome, ffmpeg, pdftoppm(poppler). Chrome이 다른 곳에 있으면 CHROME=... 로 알려 준다.
// 병원 이름과 전화번호는 녹화할 때 흐리게 한다. 적는 말과 재는 시간은 보여 주려고 꾸민 것이고, 화면에 그렇게 적는다.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, readAll } from '../src/lib/store.mjs';
import { countNation } from '../src/lib/facts.mjs';
import { escapeHtml as e } from '../src/lib/text.mjs';
import { unsaidTitle } from '../src/pages/others.mjs';
import { BASE, chrome, site, wait } from './chrome.mjs';

const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/demo.mp4'));
const { open, tmp } = await chrome();

// ── 무대: 가운데에 휴대폰, 왼쪽에 자막 ──
const PW = 375; const PH = 700; const Z = 1.4;
const stage = `<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="${BASE}/fonts.css"><style>${fs.readFileSync(path.join(ROOT, 'src/client/style.css'), 'utf8')}
html,body{margin:0;height:100%;overflow:hidden}body{width:1920px;height:1080px;position:relative;background:#E9EDE1;background-image:repeating-linear-gradient(#0000 0 71px,#D5DED3 71px 72px)}
#line{position:absolute;left:92px;top:0;bottom:0;border-left:3px solid #E2B7AD}
#cap{position:absolute;left:128px;top:300px;width:490px;transition:opacity .3s}
#cap h1{font-size:50px;line-height:1.32;letter-spacing:-.03em;margin:0}#cap p{font-size:29px;line-height:1.6;color:#3F4D4A;margin:26px 0 0}
#phone{box-sizing:content-box;position:absolute;left:${(1920 - PW * Z) / 2 - 14}px;top:16px;width:${PW * Z}px;height:${PH * Z + 34}px;border:14px solid #1E2A28;border-radius:44px;background:#1E2A28;overflow:hidden}
#bar{height:34px;color:#F8EFDC;font-size:20px;line-height:30px;padding:0 24px;display:flex;justify-content:space-between}
#f{border:0;width:${PW}px;height:${PH}px;transform:scale(${Z});transform-origin:0 0;background:#F3ECDC;display:block}
#side{position:absolute;right:96px;top:330px;width:440px;font-size:27px;line-height:1.6;color:#3F4D4A;transition:opacity .3s}#side b{display:block;font-family:"Nanum Pen Script";font-weight:400;font-size:52px;line-height:1.25;color:#A8210F}
#dot{position:absolute;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:#A8210F55;border:3px solid #A8210F;opacity:0;transition:left .45s ease,top .45s ease,opacity .2s,transform .16s;z-index:9;pointer-events:none}
#paper{position:absolute;inset:0;background:#E9EDE1;opacity:0;pointer-events:none;transition:opacity .4s;z-index:5}#paper img{position:absolute;top:100px;height:880px;background:#fff;box-shadow:0 10px 40px #0003}
#paper img:first-child{left:634px}#paper img:last-child{left:1278px}#paper.on~#phone{opacity:0}
#cap,#line{z-index:6}
/* 화면이 멎으면 Chrome이 마지막 장면을 보내지 않는다. 바탕색 점 하나를 깜박여 계속 받는다 */
#tick{position:absolute;right:0;bottom:0;width:2px;height:2px;z-index:11;animation:tick .1s steps(2) infinite}@keyframes tick{from{background:#1A2C2F}to{background:#23292A}}
#end{position:absolute;inset:0;background:#23292A;color:#F8EFDC;opacity:0;transition:opacity .6s;z-index:10;padding:120px 220px;pointer-events:none;box-sizing:border-box}#end h1{font-size:84px;margin:0 0 14px}#end .u{font-size:38px;color:#F5D680;margin:0 0 50px}#end p{font-size:31px;line-height:1.6;margin:14px 0;color:#D5DED6}#end strong{color:#fff}
</style><body class="paper"><div id="tick"></div><div id="line"></div><div id="cap"></div><div id="side"></div><div id="paper"></div>
<div id="phone"><div id="bar"><span>오후 9:40</span><span id="net">LTE</span></div><iframe id="f" src="${BASE}/"></iframe></div><div id="dot"></div><div id="end"></div></body></html>`;

const { net, server, origin: ORIGIN } = await site({ pages: { '/stage': stage }, tmp });
const p = await open(`${ORIGIN}/stage`);
const size = () => p.size();
await wait(2500);

// 휴대폰 안에서 찾고, 누르고, 적는다
const D = 'document.getElementById("f").contentDocument';
const LEAF = `[...${D}.querySelectorAll("[data-filled] [data-leaf]")].find((x) => !x.hidden)`;
const el = (sel, leaf) => `(${leaf ? LEAF : D})?.querySelector(${JSON.stringify(sel)})`;
const { until } = p;
const cap = async (h, t = '', side = '') => { await p.js(`cap.style.opacity=side.style.opacity=0`); await wait(280); await p.js(`cap.innerHTML=${JSON.stringify(`<h1>${h}</h1>${t ? `<p>${t}</p>` : ''}`)};side.innerHTML=${JSON.stringify(side)};cap.style.opacity=side.style.opacity=1`); };
const scrollTo = async (target, off = 130, ms = 1100) => p.js(`new Promise((ok) => { const w = f.contentWindow; const e = ${target}; const a = w.scrollY; const b = Math.max(0, e.getBoundingClientRect().top + a - ${off}); const t0 = performance.now(); const go = (t) => { const k = Math.min(1, (t - t0) / ${ms}); w.scrollTo(0, a + (b - a) * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)); if (k < 1) requestAnimationFrame(go); else ok(); }; requestAnimationFrame(go); })`);
const tap = async (target, { hold = 260 } = {}) => {
  const at = await p.js(`(() => { const e = ${target}; const r = e.getBoundingClientRect(); const o = f.getBoundingClientRect(); return [o.left + (r.left + r.width / 2) * ${Z}, o.top + (r.top + r.height / 2) * ${Z}]; })()`);
  await p.js(`dot.style.left='${at[0]}px';dot.style.top='${at[1]}px';dot.style.opacity=1`); await wait(520);
  await p.js(`dot.style.transform='scale(.72)'`);
  for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
  await wait(hold); await p.js(`dot.style.transform='';dot.style.opacity=0`);
};
const type = async (text, ms = 90) => { for (const c of text) { await p.send('Input.insertText', { text: c }); await wait(ms); } };

// ── 녹화 ──
const frames = []; let cut = 0; // 영상에서 뺄 시간(초)
p.on['Page.screencastFrame'] = ({ data, sessionId }) => { const f = path.join(tmp, `f${String(frames.length).padStart(5, '0')}.jpg`); fs.writeFileSync(f, Buffer.from(data, 'base64')); frames.push({ f, t: Date.now() / 1000 - cut }); p.send('Page.screencastFrameAck', { sessionId }); };
const ACT = '<b>연출입니다</b>적는 말과 재는 시간은 보여 드리려고 꾸민 것입니다. 병원 이름은 가렸습니다.';
await p.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: 1920, maxHeight: 1080 });

// 1 첫 화면
await cap('AI가 추천한 요양병원,<br>내일 가 보시나요?', '가 보기 전날 밤에 여는 수첩, “가서 보세요”입니다.');
await p.js('f.contentWindow.location.reload()'); await wait(5200);
// 1-2 한 번 해 보기: 내 말이 AI의 말 위로 올라간다
await cap('AI가 말하지 않은 것을<br>사람이 가서 채웁니다', '표시하면 내 말이 AI의 말 위로 올라갑니다.', '<b>연출입니다</b>붉은 글씨는 예로 적은 말입니다.');
await scrollTo(el('#try'), 90, 1200); await wait(700); await tap(el('[data-try] [data-mark="hmm"]')); await wait(3600);
// 2 고르기
await cap('지역을 찾고<br>가 볼 곳을 고릅니다', '순위 없이 가나다순입니다.', '<b>병원 이름은 가렸습니다</b>영상에서만 흐리게 했습니다.');
await scrollTo(el('#q'), 260, 900); await tap(el('#q')); await type('구리시', 160); await wait(700);
await tap(el('.hits a'));
await until(el('[data-pick]'), '지역 화면'); await wait(900);
const pick = (i) => `${D}.querySelectorAll(".pick")[${i}]`;
await tap(pick(1)); await wait(300); await tap(pick(2)); await wait(700);
await tap(el('[data-bar] button')); await until(LEAF, '수첩'); await wait(1300);
// 3 AI의 말 → 물음
await cap('AI가 한 말이<br>직접 확인할 물음으로<br>바뀝니다', '회색 글씨는 AI의 답에서 그대로 옮긴 말, 굵은 글씨는 가서 볼 물음입니다.');
await tap(el('#tab-visit')); await wait(300); await scrollTo(el('.claims', true), 190, 1500); await wait(3000);
await scrollTo(`${LEAF}.querySelectorAll(".claims .item")[1]`, 150, 1100); await wait(2400);
// 4 밤 당직
await cap('밤에는 몇 분이<br>계셔야 할까요?', '입원하신 분의 수를 넣으면 의료법 시행규칙이 정한 당직 인원의 아래 선이 나옵니다.', '<b>밤 전화는 짧게</b>밤에는 두 가지만 묻고, 나머지는 상담실이 문을 연 뒤에 묻도록 나눴습니다.');
await p.js('f.contentWindow.scrollTo(0,0)'); await tap(el('#tab-tonight')); await wait(1700);
await scrollTo(el('[data-item="t-duty"]', true), 170, 1300); await tap(el('[data-calc]', true)); await type('180', 260); await wait(4200);
// 5 가서
await cap('가서 본 대로<br>표시하고 적습니다', '호출벨이 울리면 누가 올 때까지 시간을 잽니다.', ACT);
await p.js('f.contentWindow.scrollTo(0,0)'); await tap(el('#tab-visit')); await wait(500);
await tap(el('[data-item="l-smell"] [data-mark="good"]', true)); await wait(400);
await tap(el('[data-item="l-smell"] textarea', true)); await type('된장국 냄새가 났다', 95); await wait(400);
await scrollTo(el('[data-item="l-bell"]', true), 170, 1200); await tap(el('[data-timer]', true)); await wait(4300);
await tap(el('[data-timer]', true)); await wait(1500);
// 둘째 곳은 미리 적어 둔 것으로 채운다(연출)
await p.js(`(() => { const s = JSON.parse(localStorage['go-and-see:v1']); const b = s.picks[1].id; s.marks[b] = { ...s.marks[b], 'l-smell': 'hmm', 'l-voice': 'good' }; s.text[b] = { ...s.text[b], 'l-voice': '이름을 부르고 눈을 맞췄다', 'l-bell': '2분 10초 만에 왔다', 'a-scene': '창가에서 볕을 쬐던 할머니' }; localStorage['go-and-see:v1'] = JSON.stringify(s); })()`);
// 6 인쇄
const paused = Date.now(); await p.send('Page.stopScreencast');
const q = await open(`${ORIGIN}${BASE}/notebook/`); await wait(1500);
const pdf = await q.send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true });
fs.writeFileSync(path.join(tmp, 'p.pdf'), Buffer.from(pdf.data, 'base64'));
execFileSync('pdftoppm', ['-r', '110', '-png', '-f', '1', '-l', '2', path.join(tmp, 'p.pdf'), path.join(tmp, 'pp')]);
await q.send('Page.close').catch(() => {}); await p.send('Page.bringToFront'); await size(); await wait(600); // 녹화하는 탭이 뒤에 있으면 그리기가 멎는다
const sheets = fs.readdirSync(tmp).filter((f) => /^pp-.*png$/.test(f)).sort();
cut += (Date.now() - paused) / 1000; await p.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: 1920, maxHeight: 1080 });
await cap('종이가 편하면<br>인쇄해서', '병원 한 곳에 A4 두 쪽입니다.');
await p.js(`paper.innerHTML=${JSON.stringify(sheets.map((s) => `<img src="/paper/${s}">`).join(''))}`); await wait(300);
await p.js(`paper.style.opacity=1;phone.style.transition='opacity .4s';phone.style.opacity=0`); await wait(5200);
await p.js(`paper.style.opacity=0;phone.style.opacity=1`);
// 7 비행기 모드
await cap('전파가 없어도<br>열립니다', '담아 둔 수첩은 비행기 모드에서도 그대로입니다.', '<b>비행기 모드</b>서버를 끊고 화면을 새로 연 모습입니다.');
net.on = false; server.closeAllConnections(); await p.js(`net.textContent='비행기 모드'`); await wait(900);
await p.js('f.contentWindow.location.reload()'); await wait(500); await until(`${D}.readyState === "complete" && ${LEAF}`, '오프라인 수첩'); await wait(3600);
// 8 견주기
await cap('다녀와서<br>나란히 견줍니다', '내가 본 것이 맨 위에, AI가 한 말은 맨 아래에 놓입니다.', ACT);
await tap(el('#tab-sum')); await wait(1600); await scrollTo(el('.cmp'), 120, 1500); await wait(2600); await scrollTo(el('.below'), 330, 1500); await wait(2000);
// 9 세어 보니
net.on = true; await p.js(`net.textContent='LTE'`);
await p.js(`f.src='${BASE}/found/'`); await until(el('#unsaid'), '세어 보니');

const { regions } = readAll(); const N = countNation(regions);
await cap(e(unsaidTitle(N)), `${regions.length}개 지역에서 네 주 동안 받은 답을 모두 세었습니다. 센 규칙은 “어떻게 세었나”에 있습니다.`);
await wait(1500); await scrollTo(el('#unsaid'), 40, 1300); await wait(4200); await scrollTo(el('#rank'), 60, 1700); await wait(2600);
// 10 끝
await p.js(`end.innerHTML=${JSON.stringify(`<h1>가서 보세요</h1><p class="u">https://chanshin0.github.io/go-and-see/</p>
<p><strong>출처: GenRank.com</strong> API로 매주 “○○ 요양병원 추천해 줘”에 여러 AI가 한 답의 원문과 출처, 지역, 측정 주를 읽습니다.</p>
<p><strong>어느 병원도 추천하지 않습니다.</strong> 순위와 점수를 보이지 않습니다. 의학적 조언이 아닙니다.</p>
<p><strong>만드는 데 쓴 AI 도구:</strong> Claude Code. 코드, 화면 글의 초안, 그림, 이 영상을 만들었습니다. 서비스가 도는 동안에는 AI를 부르지 않습니다.</p>
<p>찾아보는 일은 AI가, 보고 정하는 일은 사람이.</p>`)};end.style.opacity=1`);
await wait(8600);
await p.send('Page.stopScreencast');

// ── 잇기: 화면이 바뀐 때만 찍히므로, 다음 장까지의 시간을 그대로 준다 ──
const end = Date.now() / 1000 - cut;
const list = frames.map((x, i) => `file '${x.f}'\nduration ${Math.max(0.001, (frames[i + 1]?.t ?? Math.max(end, x.t + 0.5)) - x.t).toFixed(4)}`).join('\n');
fs.writeFileSync(path.join(tmp, 'list.txt'), `${list}\nfile '${frames.at(-1).f}'\n`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-movflags', '+faststart', OUT]);
server.close(); server.closeAllConnections();
console.log(`${OUT}: ${(end - frames[0].t).toFixed(1)}초, 찍은 장면 ${frames.length}장`);
process.exit(0);
