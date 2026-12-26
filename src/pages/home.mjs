import { escapeHtml as e } from '../lib/text.mjs';
import { comma, weekWord, howMany } from '../lib/words.mjs';
import { page, link, credit, MARKS } from './layout.mjs';
import { quoteHtml } from './leaf.mjs';
import { unsaidTitle, unsaidTable } from './others.mjs';
import { LOOK } from '../lib/questions.mjs';
import { DISTRICTS, WARDS, SIDO_LONG } from '../lib/districts.mjs';

const ORDER = ['서울특별시', '경기도', '인천광역시', '강원특별자치도', '대전광역시', '세종특별자치시', '충청북도', '충청남도', '광주광역시', '전북특별자치도', '전라남도', '대구광역시', '경상북도', '부산광역시', '울산광역시', '경상남도', '제주특별자치도'];
const shortGroup = { 충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북', 전라남도: '전남', 경상북도: '경북', 경상남도: '경남' };
const groupName = (g) => shortGroup[g] || g.replace(/(특별자치도|특별자치시|특별시|광역시|도)$/, '');

/** 첫 화면 뒤의 밤: 언덕과 등불. 그 아래 놓이는 것은 그림이 아니라 진짜 수첩 한 장이다(sheet). */
const night = `<svg class="night" viewBox="0 0 560 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path class="hill" d="M-1400 90C-1100 20 -900 110 -620 60 -380 18 -200 114 0 76 60 40 96 50 140 22 190 -10 226 28 270 12 330 -12 372 18 420 -2 470 -20 510 4 560 -12 760 -60 1000 50 1700 10V900H-1400Z"/><path class="hill2" d="M-1400 176C-1000 120 -760 202 -420 154 -240 130 -120 190 0 162 80 136 130 146 196 122 262 100 320 132 386 112 452 94 500 116 560 100 800 50 1100 150 1700 110V900H-1400Z"/></svg>`;
const lamp = '<svg class="lamp" viewBox="0 0 126 100" aria-hidden="true"><path class="cord" d="M63 0V44"/><path class="shade" d="M24 42H102L126 100H0Z"/></svg>';

/** 네이버 AI 브리핑이 AI 순위를 출처로 단 지역 수가 한 주 사이에 뛴 자리를 찾아 적는다 */
function rankLine(N) {
  const i = N.rankCite.findIndex((x, k) => k && x.cited > x.of / 2 && N.rankCite[k - 1].cited <= x.of / 10);
  if (i < 1) return '';
  const [a, b] = [N.rankCite[i - 1], N.rankCite.at(-1)];
  return `<p>네이버 AI 브리핑이 GenRank.com의 AI 추천 순위를 출처로 단 지역은 ${weekWord(a.w)} ${a.cited ? howMany(a.cited, '곳') : '0곳'}에서 ${weekWord(b.w)} ${comma(b.cited)}곳으로 늘었습니다.</p>`;
}

/** 수첩 한 장. 회색은 AI가 한 말, 빈 줄은 사람의 자리. 표시하면 내 말이 AI의 말 위로 올라간다(src/client/app.js tryit) */
const HAND = { good: '이름을 불러 드린다', hmm: '못 들었다, 한 번 더', bad: '아이 부르듯 한다' };
function sheet(ctx) {
  const x = ctx.examples[0]?.quote || ctx.goQuotes[0]; // 짧은 보기가 없는 주에는 가 보라는 말을 쓴다
  const S = ctx.nation.said;
  if (!x || !S.of) return '';
  const q = LOOK.find((l) => l.id === 'voice');
  const { n } = S.rows.find((r) => r.id === 'voice');
  return `<section class="try" id="try" data-try aria-label="수첩 한 장 해 보기">
<div class="try-list">
<div class="try-ai">${quoteHtml(x)}</div>
<div class="try-mine"><h2 class="q">${e(q.q)}</h2><p class="try-n">AI의 답 ${comma(S.of)}개 중 적은 답 ${comma(n)}개</p><p class="try-hand"></p>
<div class="marks" role="group" aria-label="한 번 표시해 보기">${[['good', '괜찮다'], ['hmm', '모르겠다'], ['bad', '걸린다']].map(([k, w]) => `<button type="button" class="mark" data-mark="${k}" data-hand="${HAND[k]}" aria-pressed="false" disabled>${MARKS[k]}<span>${w}</span></button>`).join('')}</div></div>
</div>
<p class="try-say" data-end="가서 본 내 말이 AI의 말 위로 올라갑니다. 붉은 글씨는 예로 적은 말입니다.">AI가 말하지 않은 빈 줄은 가서 채웁니다. 하나를 눌러 보세요.</p>
</section>`;
}

export function homePage(ctx) {
  const { base, regions, meta, nation: N, examples } = ctx;
  const groups = ORDER.map((g) => ({ g, rs: regions.filter((r) => r.group === g) })).filter((x) => x.rs.length);
  const list = [...groups.filter((x) => x.rs.length > 1), ...groups.filter((x) => x.rs.length === 1)].map(({ g, rs }) => {
    const whole = (r) => (r.name === g ? 0 : 1);
    return `<div class="grp${rs.length === 1 ? ' one' : ''}" data-group><h3>${e(groupName(g))}</h3><p>${rs.sort((a, b) => whole(a) - whole(b) || a.short.localeCompare(b.short, 'ko')).map((r) => `<a href="${base}/r/${r.slug}/" data-find="${e([...new Set([r.short, r.name, ...r.name.split(' '), ...r.aliases])].join('|'))}" data-in="${e(groupName(g))}" data-slug="${r.slug}" data-week="${r.weeks.at(-1) || ''}" data-new="${ctx.fresh.get(r.slug) || 0}">${e(r.short)}${r.name === g && rs.length > 1 ? ' 전체' : ''}</a>`).join('')}</p></div>`;
  }).join('');
  const turn = examples[1];
  const body = `<section class="hero">${night}<div class="hero-in">
<div class="hero-text">${lamp}<h1>내일 요양병원에<br>가 보시나요?</h1>
<p class="hero-lead">AI가 한 말을 <strong>전화로 물을 것</strong>과 <strong>가서 볼 것</strong>으로 바꾼 수첩을 만들어 드립니다.</p>
<p class="resume" data-resume hidden></p><p class="news" data-news hidden></p>
<form class="search" data-search role="search" action="#where"><label for="q">어느 지역으로 가시나요?</label><div class="q-row"><input id="q" type="search" autocomplete="off" enterkeyhint="go" placeholder="예: 분당, 달서구"><button type="submit" class="btn">열기</button></div><p class="hits" data-hits></p><p class="found-none" data-none role="status" hidden></p></form>
<p class="keep">수첩은 이 기기에 남아 이어 쓰고, 새 주의 답이 들어오면 여기서 알려 드립니다.</p></div>
${sheet(ctx)}
</div></section>
<section class="where-to" aria-labelledby="where"><div class="wrap">
<h2 id="where">지역 이름에서 고르기</h2>
<p class="flag" data-stale="${N.now || ''}" hidden></p>
${regions.length ? `<div class="regions" data-regions>${list}</div>` : `<p class="empty">지역 자료를 불러오지 못했습니다. <a href="${base}/notebook/#blank">빈 수첩</a>은 그대로 쓰실 수 있습니다.</p>`}
<script type="application/json" data-unmeasured>${JSON.stringify({ D: DISTRICTS, W: WARDS, L: SIDO_LONG, U: meta.unmeasured.map((u) => ({ group: groupName(u.group), words: [...new Set([...u.name.split(' '), ...u.aliases])] })) }).replace(/</g, '\\u003c')}</script>
${credit(link.category, '요양원 및 요양병원', weekWord(N.now, true))}
</div></section>
${N.said.of ? `<section class="told"><div class="wrap">
<h2>${e(unsaidTitle(N))}</h2>
${unsaidTable(N.said)}
<p>그래서 가서 보셔야 합니다. AI의 답 ${comma(N.go.length)}개도 직접 가 보라고 했습니다.</p>
${rankLine(N)}
${credit(link.category, '요양원 및 요양병원', `${weekWord(N.weeks[0], true)}부터 ${weekWord(N.now)}까지`)}
<p><a class="textlink" href="${base}/found/">세어 보고 알게 된 것 더 보기</a></p>
</div></section>` : ''}
${turn ? `<section class="turns"><div class="wrap">
<h2>AI가 한 말은 물음이 됩니다</h2>
<div class="turn"><div>${quoteHtml(turn.quote)}</div><div class="become">${MARKS[turn.mark]}<p>${e(turn.q)}</p></div></div>
<p><a class="textlink" href="${base}${turn.path}">${e(turn.region)}의 한 병원 수첩 보기</a></p>
</div></section>` : ''}`;
  return page({
    ...ctx, path: '/', cls: 'home', og: 'og/home.png', scripts: ['find.js', 'app.js'],
    title: '가서 보세요 | 요양병원 가 보기 전날 밤의 수첩',
    desc: `AI가 말한 요양병원을 내일 가 보신다면, 전화로 물을 것과 가서 볼 것을 수첩으로 만들어 드립니다. 전국 ${regions.length}개 지역, 출처 GenRank.com.`,
    body,
    jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: '가서 보세요', url: `${ctx.site}/`, inLanguage: 'ko' },
  });
}
