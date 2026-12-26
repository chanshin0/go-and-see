import { escapeHtml as e } from '../lib/text.mjs';
import { comma, weekWord, howMany } from '../lib/words.mjs';
import { page, link, credit, MARKS } from './layout.mjs';
import { quoteHtml } from './leaf.mjs';
import { unsaidTitle, unsaidTable, askedList } from './others.mjs';
import { LOOK } from '../lib/questions.mjs';
import { DISTRICTS, WARDS, SIDO_LONG } from '../lib/districts.mjs';

const ORDER = ['서울특별시', '경기도', '인천광역시', '강원특별자치도', '대전광역시', '세종특별자치시', '충청북도', '충청남도', '광주광역시', '전북특별자치도', '전라남도', '대구광역시', '경상북도', '부산광역시', '울산광역시', '경상남도', '제주특별자치도'];
const shortGroup = { 충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북', 전라남도: '전남', 경상북도: '경북', 경상남도: '경남' };
const groupName = (g) => shortGroup[g] || g.replace(/(특별자치도|특별자치시|특별시|광역시|도)$/, '');

/** 첫 화면 그림: 인쇄된 줄(AI)과 색연필 자국(사람). 이 서비스가 하는 일 그대로다. */
const art = `<svg class="art" viewBox="0 0 560 400" preserveAspectRatio="xMidYMax slice" role="img" aria-label="등불 아래 펼쳐 둔 수첩. 왼쪽에는 회색으로 인쇄된 줄이, 오른쪽에는 붉은 색연필로 친 동그라미와 세모가 있다.">
<defs><radialGradient id="lamp" gradientUnits="userSpaceOnUse" cx="431" cy="118" r="350"><stop offset="0" stop-color="#F5D680" stop-opacity=".55"/><stop offset=".55" stop-color="#F5D680" stop-opacity=".12"/><stop offset="1" stop-color="#F5D680" stop-opacity="0"/></radialGradient></defs>
<path class="hill" d="M-1400 190C-1100 120 -900 210 -620 160 -380 118 -200 214 0 176 60 140 96 150 140 122 190 90 226 128 270 112 330 88 372 118 420 98 470 80 510 104 560 88 760 40 1000 150 1700 110V400H-1400Z"/>
<path class="hill2" d="M-1400 236C-1000 180 -760 262 -420 214 -240 190 -120 250 0 222 80 196 130 206 196 182 262 160 320 192 386 172 452 154 500 176 560 160 800 110 1100 210 1700 170V400H-1400Z"/>
<circle class="moon" cx="96" cy="62" r="17"/>
<rect x="81" y="-232" width="700" height="700" fill="url(#lamp)"/>
<path class="desk" d="M-1400 330H1700V460H-1400Z"/>
<g class="lampshade"><path d="M392 38 470 38 494 96H368Z"/><path class="stem" d="M431 96V318M398 322H464"/></g>
<g class="book"><path class="cover" d="M60 178C130 160 200 164 262 184 324 164 394 160 464 178V356C394 340 324 344 262 362 200 344 130 340 60 356Z"/>
<path class="leafL" d="M70 172C136 156 202 160 260 180V350C202 332 136 328 70 344Z"/><path class="leafR" d="M454 172C388 156 322 160 264 180V350C322 332 388 328 454 344Z"/>
<g class="print"><path d="M92 196C130 188 176 188 238 203M92 214C130 206 170 206 222 218M92 232C130 224 176 224 238 239M92 268C130 260 176 260 238 275M92 286C130 278 160 278 206 288M92 304C130 296 176 296 238 311"/></g>
<g class="rule"><path d="M286 214C340 200 390 198 436 205M286 252C340 238 390 236 436 243M286 290C340 276 390 274 436 281M286 326C340 312 390 310 436 317"/></g>
<g class="red"><path d="M307 184C296 182 289 190 290 199 291 208 299 212 307 210 315 208 318 200 316 193 314 187 306 184 300 187"/><path d="M304 222 290 247C299 245 307 246 319 245 314 237 309 229 303 223"/><path d="M307 262C296 260 289 268 290 277 291 286 299 290 307 288 315 286 318 278 316 271 314 265 306 262 300 265"/><path d="M291 300 317 324M316 299 292 325"/>
<path class="hand" d="M334 204c6-6 9-6 10 0s6 4 10-2 8-5 9 1 8 3 14-3 10-3 12 1 10 1 18-4M334 242c5-5 10-6 12 0s7 3 11-3 9-4 11 1 9 2 16-3M334 280c6-6 9-6 10 0s6 4 10-2 8-5 9 1 8 3 14-3 10-3 12 1M334 316c5-5 10-6 12 0s7 3 11-3 9-4 11 1 9 2 16-3 9-3 14 0"/></g>
</g>
<path class="pencil" d="M478 344 520 300 528 307 487 352 474 356Z"/>
</svg>`;

/** 네이버 AI 브리핑이 AI 순위를 출처로 단 지역 수가 한 주 사이에 뛴 자리를 찾아 적는다 */
function rankLine(N) {
  const i = N.rankCite.findIndex((x, k) => k && x.cited > x.of / 2 && N.rankCite[k - 1].cited <= x.of / 10);
  if (i < 1) return '';
  const [a, b] = [N.rankCite[i - 1], N.rankCite.at(-1)];
  return `<p>AI의 답을 센 순위가 다시 AI의 근거가 되기도 합니다. 네이버 AI 브리핑이 GenRank.com의 AI 추천 순위를 출처로 단 지역은 ${weekWord(a.w)} ${a.cited ? howMany(a.cited, '곳') : '0곳'}에서 ${weekWord(b.w)} ${comma(b.cited)}곳으로 늘었습니다.</p>`;
}

/** 한 번 해 보기. 회색은 AI가 한 말, 빈 줄은 사람의 자리. 표시하면 내 말이 AI의 말 위로 올라간다(src/client/app.js tryit) */
const HAND = { good: '이름을 불러 드린다', hmm: '못 들었다, 한 번 더', bad: '아이 부르듯 한다' };
function tryHtml(ctx) {
  const x = ctx.examples[0];
  if (!x) return '';
  const q = LOOK.find((l) => l.id === 'voice');
  const { n } = ctx.nation.said.rows.find((r) => r.id === 'voice');
  return `<section class="try" data-try aria-labelledby="try"><div class="wrap">
<h2 id="try">빈 줄은 가서 채웁니다</h2>
<div class="try-list">
<div class="try-ai">${quoteHtml(x.quote)}</div>
<div class="try-mine"><p class="q">${e(q.q)}</p><p class="try-hand" aria-live="polite"></p>
<div class="marks" role="group" aria-label="한 번 표시해 보기">${[['good', '괜찮다'], ['hmm', '모르겠다'], ['bad', '걸린다']].map(([k, w]) => `<button type="button" class="mark" data-mark="${k}" data-hand="${HAND[k]}" aria-pressed="false" disabled>${MARKS[k]}<span>${w}</span></button>`).join('')}</div></div>
</div>
<p class="hint">AI의 답 ${comma(ctx.nation.said.of)}개 가운데 이것을 적은 답은 ${n ? howMany(n, '개') : '없습니다'}${n ? '입니다' : ''}. 하나를 눌러 보세요.</p>
<p class="try-end" hidden>내가 본 것이 AI의 말 위로 올라갔습니다. 붉은 글씨는 예로 적은 말입니다. 수첩에서는 본 대로 직접 적으시면 됩니다.</p>
</div></section>`;
}

export function homePage(ctx) {
  const { base, regions, meta, nation: N, examples } = ctx;
  const groups = ORDER.map((g) => ({ g, rs: regions.filter((r) => r.group === g) })).filter((x) => x.rs.length);
  const list = groups.map(({ g, rs }) => {
    const whole = (r) => (r.name === g ? 0 : 1);
    return `<div class="grp" data-group><h3>${e(groupName(g))}</h3><p>${rs.sort((a, b) => whole(a) - whole(b) || a.short.localeCompare(b.short, 'ko')).map((r) => `<a href="${base}/r/${r.slug}/" data-find="${e([...new Set([r.short, r.name, ...r.name.split(' '), ...r.aliases])].join('|'))}" data-in="${e(groupName(g))}" data-slug="${r.slug}" data-week="${r.weeks.at(-1) || ''}" data-new="${ctx.fresh.get(r.slug) || 0}">${e(r.short)}${r.name === g && rs.length > 1 ? ' 전체' : ''}</a>`).join('')}</p></div>`;
  }).join('');
  const body = `<section class="hero"><div class="hero-in">
<div class="hero-text"><h1>내일 요양병원에<br>가 보시나요?</h1>
<p>AI가 그 지역 요양병원을 두고 한 말을 모아, <strong>전화로 물을 것</strong>과 <strong>가서 볼 것</strong>을 적은 수첩으로 바꿔 드립니다.</p>
${N.said.of ? `<p class="unsaid">${e(unsaidTitle(N))}.${examples.length ? ' <a href="#try">빈 줄 채워 보기</a>' : ''}</p>` : ''}
<p class="resume" data-resume hidden></p><p class="news" data-news hidden></p></div>
${art}
</div></section>
<section class="where-to" aria-labelledby="where"><div class="wrap">
<h2 id="where">어느 지역으로 가시나요?</h2>
<form class="search" data-search role="search" hidden><label for="q">지역이나 동네 이름</label><div class="q-row"><input id="q" type="search" autocomplete="off" enterkeyhint="go" placeholder="예: 분당, 대구 달서구"><button type="submit" class="btn">열기</button></div><p class="found-none" data-none role="status" hidden></p></form>
<p class="flag" data-stale="${N.now || ''}" hidden></p>
${regions.length ? `<div class="regions" data-regions>${list}</div>` : `<p class="empty">지역 자료를 불러오지 못했습니다. <a href="${base}/notebook/#blank">빈 수첩</a>은 그대로 쓰실 수 있습니다.</p>`}
<script type="application/json" data-unmeasured>${JSON.stringify({ D: DISTRICTS, W: WARDS, L: SIDO_LONG, U: meta.unmeasured.map((u) => ({ group: groupName(u.group), words: [...new Set([...u.name.split(' '), ...u.aliases])] })) }).replace(/</g, '\\u003c')}</script>
${credit(link.category, '요양원 및 요양병원 화면', weekWord(N.now, true))}
</div></section>
${N.said.of ? `${tryHtml(ctx)}
<section class="told"><div class="wrap">
<h2>${e(unsaidTitle(N))}</h2>
<p>수첩이 가서 보시라고 적은 여섯 가지를, 전국 ${comma(regions.length)}개 지역에서 네 주 동안 받은 답에서 모두 찾아보았습니다.</p>
${unsaidTable(N.said)}
<p>그래서 이것은 가서 보셔야 합니다. AI의 답 ${comma(N.go.length)}개도 직접 가 보라고 했습니다.</p>
${ctx.goQuotes.slice(0, 1).map((q) => quoteHtml(q)).join('')}
${rankLine(N)}
<p><a class="textlink" href="${base}/found/">세어 보고 알게 된 것 더 보기</a></p>
${credit(link.category, '요양원 및 요양병원 화면', `${weekWord(N.weeks[0], true)}부터 ${weekWord(N.now)}까지`)}${askedList(regions)}
</div></section>` : ''}
${examples.length ? `<section class="turns"><div class="wrap">
<h2>AI의 말은 물음으로 바뀝니다</h2>
<ol>${(examples.length > 1 ? examples.slice(1) : examples).map((x) => `<li><div>${quoteHtml(x.quote)}<p class="from"><a href="${base}${x.path}">${e(x.region)}의 한 병원 수첩 보기</a></p></div><div class="become">${MARKS[x.mark]}<p>${e(x.q)}</p></div></li>`).join('')}</ol>
<p class="after">적은 것은 이 기기에만 남습니다.</p>
</div></section>` : ''}`;
  return page({
    ...ctx, path: '/', cls: 'home', og: 'og/home.png', scripts: ['find.js', 'app.js'],
    title: '가서 보세요 | 요양병원 가 보기 전날 밤의 수첩',
    desc: `AI가 말한 요양병원을 내일 가 보신다면, 전화로 물을 것과 가서 볼 것을 수첩으로 만들어 드립니다. 전국 ${regions.length}개 지역, 출처 GenRank.com.`,
    body,
    jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: '가서 보세요', url: `${ctx.site}/`, inLanguage: 'ko' },
  });
}
