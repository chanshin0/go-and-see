// 장면 속 수첩과 종이에 입힐 그림을 뽑는다(빈 줄 판과 붉은 글씨가 적힌 판).
//   node art/paper/pages.mjs   → art/paper/out/*.png (저장소에는 넣지 않는다)
//   node art/paper/pages.mjs '{"voice":"눈을 맞췄다","smell":"","as":"2"}'   → 수첩의 붉은 글씨만 바꿔 left2.png, right2.png로
import fs from 'node:fs';
import path from 'node:path';
import { chrome, site, BASE } from '../../tools/chrome.mjs';
import { ROOT } from '../../src/lib/store.mjs';

const own = process.argv[2] ? JSON.parse(process.argv[2]) : null;
const say = { voice: '이름을 불러 드린다', smell: '된장국 냄새가 났다', ...own };
const out = path.join(ROOT, 'art/paper/out');
fs.mkdirSync(out, { recursive: true });
const font = (f) => `data:font/ttf;base64,${fs.readFileSync(path.join(ROOT, 'assets/og-fonts', `${f}.ttf`)).toString('base64')}`;
const O = 'M21 5.5C11 5 5 12 5.4 21 5.8 30 13 35 21 34.6 30 34 35.3 27.5 34.7 19 34 10.5 27 5 17.5 6.8';
const T = 'M20.5 5.5C16 14 10 24 5 33.5 15 32.600 25 33 35.300 32.800 31 23.500 25.500 14 19.600 6.800';
const X = 'M7 7.500C15 15 25 25.500 33.600 33.400M33 6.500C25 15 15 25 6.500 34';
const V = 'M8 21c4 3 6 6 8 10C20 20 26 12 35 6';
const m = (d, red) => `<svg viewBox="0 0 40 40" class="${red ? 'red' : ''}"><path d="${d}"/></svg>`;
const css = `@font-face{font-family:P;src:url(${font('PlexKR-600-korean')})}@font-face{font-family:P2;src:url(${font('PlexKR-600-latin')})}@font-face{font-family:N;src:url(${font('NanumPen-korean')})}
*{box-sizing:border-box;margin:0}body{width:1500px;height:2100px;background:#F6F1E2;color:#2A3634;font-family:P2,P;position:relative;overflow:hidden;word-break:keep-all}
.rule{position:absolute;left:0;right:0;border-top:3px solid #C9CFC0}.mg{position:absolute;top:0;bottom:0;border-left:4px solid #DDA99C}
.b{position:absolute}.q{font-size:88px;line-height:1.3;font-weight:600;letter-spacing:-.03em}.h{font-family:N;color:#A8210F;font-size:210px;line-height:1;white-space:nowrap;-webkit-text-stroke:5px #A8210F}
.ai{font-size:66px;line-height:1.5;color:#7B8782}.k{font-size:52px;color:#7B8782}.line{position:absolute;border-top:5px solid #8D9A92}
svg{width:150px;height:150px;fill:none;stroke:#A4AFA7;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;overflow:visible}svg.red{stroke:#A8210F;stroke-width:4.4}.ms{display:flex;gap:90px}`;
const right = (w) => `<i class="mg" style="left:150px"></i>
<div class="b q" style="left:220px;top:170px;width:1180px">직원이 어르신을<br>뭐라고 부르나요?</div>
<i class="line" style="left:220px;width:1160px;top:690px"></i>${w ? `<div class="b h" style="left:240px;top:488px;transform:rotate(-1.5deg)">${say.voice}</div>` : ''}
<div class="b ms" style="left:240px;top:760px">${m(O, w && say.voice)}${m(T)}${m(X)}</div>
<div class="b q" style="left:220px;top:1110px;width:1180px">문이 열렸을 때<br>어떤 냄새가 났나요?</div>
<i class="line" style="left:220px;width:1160px;top:1630px"></i>${w ? `<div class="b h" style="left:240px;top:1430px;transform:rotate(-1deg)">${say.smell}</div>` : ''}
<div class="b ms" style="left:240px;top:1700px">${m(O, w && say.smell)}${m(T)}${m(X)}</div>`;
const left = (w) => `<i class="mg" style="left:1350px"></i>
<div class="b k" style="left:120px;top:180px">AI가 한 말</div>
<div class="b ai" style="left:120px;top:280px;width:1130px">“쾌적한 환경과 전문 인력을 갖추고 있습니다.”</div>
<div class="b ai" style="left:120px;top:560px;width:1130px">“물리치료와 양한방 협진을 강조합니다.”</div>
<i class="line" style="left:120px;width:1130px;top:800px;border-color:#C9CFC0"></i>
<div class="b q" style="left:120px;top:900px;width:1130px">가서 볼 것</div>
${['냄새', '부르는 말', '밥때', '호출벨', '침대 밖'].map((t, i) => `<div class="b q" style="left:300px;top:${1080 + i * 178}px;font-weight:400;font-size:80px">${t}</div><div class="b" style="left:130px;top:${1062 + i * 178}px"><svg viewBox="0 0 40 40" style="width:120px;height:120px"><rect x="4" y="4" width="32" height="32" rx="4"/>${w && i < 2 ? `<path d="${V}" style="stroke:#A8210F;stroke-width:5"/>` : ''}</svg></div>`).join('')}`;
// 낱장(1500x2100)과 작은 것들
const lines = (y, n, w = 1260, c = '#D5D3C4') => Array.from({ length: n }, (_, i) => `<div class="b" style="left:120px;top:${y + i * 74}px;height:26px;border-radius:13px;background:${c};width:${w * (i % n === n - 1 ? 0.55 : 0.9 + ((i * 37) % 10) / 100)}px"></div>`).join('');
const slip = (d, h) => `<div class="b q" style="left:120px;top:150px">부르는 말</div><div class="b" style="left:120px;top:360px"><svg class="red" viewBox="0 0 40 40" style="width:560px;height:560px;stroke-width:3.6"><path d="${d}"/></svg></div><i class="line" style="left:120px;width:1260px;top:1370px"></i><div class="b h" style="left:120px;top:1080px;font-size:300px">${h}</div><div class="b q" style="left:120px;top:1470px">밥때</div><i class="line" style="left:120px;width:1260px;top:1880px"></i>`;
const answer = `<div class="b k" style="left:120px;top:150px;font-size:70px">AI의 답</div>${lines(300, 7)}${lines(900, 5)}<div class="b q" style="left:120px;top:1370px">뭐라고 부르나요?</div><i class="line" style="left:120px;width:1260px;top:1760px;border-width:8px"></i>`;
const pass = `<style>body{height:1000px}</style><div class="b" style="left:0;right:0;top:0;height:300px;background:#28423F"></div><div class="b q" style="left:0;right:0;text-align:center;top:420px;font-size:290px;line-height:1">방문증</div><i class="line" style="left:250px;width:1000px;top:850px"></i>`;
const call = `<style>body{height:3200px;background:#101A1B;color:#F4ECD8}</style><div class="b q" style="left:0;right:0;text-align:center;top:560px;font-size:240px">상담실</div><div class="b q" style="left:0;right:0;text-align:center;top:940px;font-size:140px;font-weight:400;color:#B9C2BA">00:42</div><div class="b" style="left:500px;top:2200px;width:500px;height:500px;border-radius:50%;background:#F2C66B"></div>`;
const word = (t, u) => `<div class="b q" style="left:0;right:0;text-align:center;top:560px;font-size:300px">${t}</div><i class="line" style="left:300px;width:900px;top:1060px"></i><div class="b q" style="left:0;right:0;text-align:center;top:1180px;font-size:170px;font-weight:400;color:#5C6A65">${u}</div>`;
const SIZE = { pass: 1000, call: 3200 };
const pages = { slip1: slip(O, '이름을 부른다'), slip2: slip(T, '못 들었다'), slip3: slip(X, '반말을 한다'), answer, pass, call, pair1: word('요양병원', '의료기관'), pair2: word('요양원', '돌보는 시설'), right0: right(0), right1: right(1), left0: left(0), left1: left(1) };
if (own) for (const k of Object.keys(pages)) delete pages[k];
if (own) Object.assign(pages, { [`right${own.as || 'x'}`]: right(1), [`left${own.as || 'x'}`]: left(1) });
const { origin } = await site({ pages: Object.fromEntries(Object.entries(pages).map(([k, v]) => [`/stage-${k}`, `<!doctype html><meta charset="utf-8"><style>${css}</style>${v}`])) });
const { open } = await chrome({ hide: false });
for (const k of Object.keys(pages)) {
  const p = await open(`${origin}/stage-${k}`, { width: 1500, height: SIZE[k] || 2100 });
  await p.js('document.fonts.ready.then(() => 1)');
  fs.writeFileSync(path.join(out, `${k}.png`), await p.shot());
}
process.exit(0);
