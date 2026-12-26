import { escapeHtml as e } from '../lib/text.mjs';
import { leafOf, aiName } from '../lib/leaf.mjs';
import { TONIGHT, NIGHT_NOTE, MORNING, LOOK, AFTER, CLAIM_LABEL } from '../lib/questions.mjs';
import { REFS } from '../lib/official.mjs';
import { weekWord, howMany, iGa } from '../lib/words.mjs';
import { latest } from '../lib/facts.mjs';
import { page, link, credit, out, thing, MARKS, SITE } from './layout.mjs';

const CALL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.500h4l1.800 4.800-2.400 1.700c1.200 2.500 3 4.300 5.600 5.600l1.700-2.400 4.800 1.800v4c0 1-.7 1.600-1.700 1.500C10.600 19.800 4.200 13.400 3.500 5.200 3.400 4.200 4 3.500 5 3.500z"/></svg>';

const MARK_WORD = { good: '괜찮다', hmm: '모르겠다', bad: '걸린다' };

const refLine = (key) => {
  if (!key) return '';
  const r = REFS[key];
  return `<details class="ref"><summary>알고 물으면 좋은 것</summary><p>${e(r.say)} ${out(r.u, e(r.t))}</p></details>`;
};
const marks = (id, label) => `<div class="marks" role="group" aria-label="${e(label)}" data-marks="${id}">${Object.entries(MARK_WORD)
  .map(([k, w]) => `<button type="button" class="mark" data-mark="${k}" aria-pressed="false">${MARKS[k]}<span>${w}</span></button>`).join('')}</div>`;
const note = (id, label, ph) => `<label class="note"><span class="vh">${e(label)} 적기</span><textarea rows="1" data-note="${id}" placeholder="${e(ph)}"></textarea></label>`;

/** 옮긴 말. q.at(지역)을 주면 그 지역의 GenRank.com 질문 화면과 측정 주를 바로 아래에 단다. */
export function quoteHtml(q) {
  const text = `${q.h ? '… ' : ''}${e(q.x)}${q.t ? ' …' : ''}`;
  return `<blockquote class="ai">${q.col ? `<span class="col">${e(q.col)}</span> ` : ''}<q>${text}</q> <cite>${e(aiName(q.ai))}, ${weekWord(q.w)}</cite></blockquote>${q.at ? credit(link.question(q.at), `“${q.at.question.text}”에 AI들이 한 답`, weekWord(q.w, true)) : ''}`;
}

function item({ id, s, q, why, ref, quotes = [], split, calc, timer, noMarks, ph = '본 대로 적기', label, more = '' }) {
  return `<li class="item${quotes.length ? ' has-said' : ''}" data-item="${id}" data-short="${e(s || label || '')}">
${quotes.length ? `<div class="said">${split ? `<p class="split">AI마다 다르게 적었습니다.</p>` : ''}${quotes.map(quoteHtml).join('')}</div>` : ''}
<p class="q">${lines(q)}</p>
${why ? `<p class="why">${e(why)}</p>` : ''}
${calc ? `<div class="calc"><label>입원하신 분 <input type="number" inputmode="numeric" min="1" max="2000" data-calc> 명</label> <output data-calc-out>수를 넣으면 법이 정한 밤 당직 인원의 아래 선이 나옵니다.</output></div>` : ''}
${timer ? `<button type="button" class="timer" data-timer>벨이 울렸어요, 재기 시작</button>` : ''}
${noMarks ? '' : marks(id, label || q.replace(/<[^>]+>/g, ''))}
${note(id, label || q.replace(/<[^>]+>/g, ''), ph)}
${more}${refLine(ref)}
</li>`;
}

/** 물음이 두 문장이면 둘째 문장부터 새 줄에 놓고, "몇 시", "한 달"이 두 줄로 갈라지지 않게 한다 */
const lines = (q) => q.replace(/(^|[ ,])(몇|한|두) (?=[가-힣])/g, '$1$2&nbsp;').replace(/ 수 (?=있)/g, '&nbsp;수 ').split(/(?<=\?) /).map((s, i, all) => (all.length > 1 ? `<span class="s">${s}</span>` : s)).join(' ');

/** 긴 법인 이름은 재단 뒤에서 줄을 바꾼다 */
export const nameHtml = (n) => e(n).replace(/재단(?=[가-힣])/g, '재단<wbr>');

export function leafHtml({ base, region, place, path, paths }) {
  const L = leafOf(place, region);
  const now = weekWord(latest(region), true);
  const span = region.weeks.length > 1 ? `${weekWord(region.weeks[0], true)}부터 ${weekWord(latest(region))}까지` : now; // 옮긴 말은 여러 주의 것이다
  const home = place.kind === 'home';
  const clinic = place.kind === 'clinic';
  const mapQ = encodeURIComponent(`${region.short} ${place.name.replace(/\s*\(.*\)/, '')}`);
  const plainName = place.name.replace(/\s*\(.*\)/, '');

  const claims = L.items.map((it) => item({
    id: `ai-${it.k}`, quotes: it.again ? [] : it.quotes, split: it.split, q: e(it.q),
    label: CLAIM_LABEL[it.k],
  }));

  return `<article class="leaf" data-leaf data-id="${e(place.id)}" data-region="${e(region.slug)}" data-region-name="${e(region.short)}" data-name="${e(place.name)}" data-path="${e(path)}" data-week="${latest(region)}" data-map="${mapQ}" data-ask="${e(link.question(region))}" data-asked="${e(region.question.text)}">
<header class="leaf-head">
<h1>${nameHtml(place.name)}</h1>
<p class="visit-when" data-when></p>
${place.twins?.length ? `<details class="twin"><summary>이름이 비슷한 곳이 따로 있습니다</summary><p>${place.twins.map((id) => region.places.find((x) => x.id === id)).filter(Boolean).map((x) => (paths?.has(x.id) ? `<a href="${base}/r/${region.slug}/${encodeURIComponent(paths.get(x.id))}/">${nameHtml(x.name)}</a>` : e(x.name))).join(', ')}. 같은 곳일 수 있지만 GenRank.com이 다른 곳으로 적어 두어 합치지 않았습니다.</p></details>` : ''}
${home ? `<p class="flag">이름을 보면 요양병원이 아니라 요양원 쪽입니다. 들어가는 조건과 드는 보험이 다르니 ${`<a href="${base}/difference/">요양병원과 요양원의 차이</a>`}를 먼저 보세요.</p>` : ''}
${clinic ? `<p class="flag">이름만으로는 요양병원인지 알 수 없습니다. ${out(REFS.find.u, '심평원 병원 찾기')}에서 종류를 확인하세요.</p>` : ''}
<p class="named">지난 ${region.weeks.length > 1 ? `${['', '', '두', '세', '네'][region.weeks.length] || region.weeks.length} 주` : '한 주'} 동안 ${e(iGa(L.ais.map(aiName).join(', ')))} 이름을 댔습니다.</p>
${credit(link.place(place), `${place.name} 화면`, span)}
<div class="acts">
<button type="button" class="btn add" data-add hidden>내 수첩에 넣기</button>
${out(`https://map.naver.com/p/search/${mapQ}`, '네이버 지도', 'btn line')}
${out(`https://map.kakao.com/link/search/${mapQ}`, '카카오맵', 'btn line')}
<button type="button" class="btn line" data-print hidden>인쇄</button>
</div>
</header>

<section class="part" data-part="tonight" aria-labelledby="t-${place.id}">
<h2 id="t-${place.id}">오늘 밤 전화는 이것만</h2>
${L.tel ? `<p class="phones"><a class="tel" href="tel:${e(L.tel)}">${CALL}${e(L.tel)}</a> <span>AI 둘 이상이 똑같이 적은 번호입니다. 병원에서 확인한 번호는 아니니, 걸면 병원 이름부터 확인하세요.</span></p>`
    : `<p class="phones"><a class="btn line" href="${e(L.hira || REFS.find.u)}" rel="noopener">심평원에서 전화번호 찾기</a> <button type="button" class="copy" data-copy="${e(plainName)}" hidden>이름 복사</button><span>${L.phoneSplit ? 'AI마다 전화번호를 다르게 적어' : '맞는 번호라고 볼 만한 것이 없어'} 싣지 않았습니다.</span><span class="write-tel">전화번호 <i></i></span></p>`}
<ol class="items">
${TONIGHT.map((t) => item({ ...t, id: `t-${t.id}`, q: e(t.q), noMarks: true, ph: '들은 대로 적기' })).join('\n')}
</ol>
<p class="night-note">${e(NIGHT_NOTE)}</p>
<h3>상담실이 문을 열면 물을 것</h3>
<ol class="items">
${MORNING.map((t) => item({ ...t, id: `t-${t.id}`, q: e(t.q), noMarks: true, ph: '들은 대로 적기' })).join('\n')}
</ol>
<div class="official"><p><strong>전화하지 않고 볼 수 있는 공식 자료</strong></p><ul>
${L.graded ? `<li>${L.gradeSplit ? 'AI들이 이곳의 평가 등급을 서로 다르게 적었습니다.' : 'AI가 평가 등급을 적었습니다.'} 지금 등급은 ${out(L.hira || REFS.find.u, '심평원에서 보세요')}. <span>병원 화면에서 “평가정보”를 누르면 됩니다.</span></li>` : ''}
${L.hira ? `<li>${out(L.hira, '건강보험심사평가원의 병원 정보')} <span>AI가 이곳의 출처로 단 주소입니다. 열리면 병원 이름이 맞는지 먼저 보세요.</span></li>` : ''}
<li>${out(REFS.find.u, '건강보험심사평가원 병원 찾기')} <button type="button" class="copy" data-copy="${e(plainName)}" hidden>이름 복사</button></li>
${home ? `<li>${out(REFS.ltc.u, '노인장기요양보험 장기요양기관 찾기')}</li>` : ''}
</ul></div>
</section>

<section class="part" data-part="visit" aria-labelledby="v-${place.id}">
<h2 id="v-${place.id}">가서, 직접 볼 것<span class="print-name">${e(place.name)}</span></h2>
<p class="lead">AI가 대신 볼 수 없는 일곱 가지입니다. 본&nbsp;대로 표시하세요.</p>
<ol class="items">
${LOOK.map((t) => item({ ...t, id: `l-${t.id}`, q: e(t.q) })).join('\n')}
</ol>
${claims.length ? `<h3>AI가 한 말, 맞는지 볼 것</h3>
<p class="lead">회색 글씨는 AI의 답에서 그대로 옮긴 말입니다. 사실인지 저희가 확인한 것이 아니고, 병원이 한 말도 아닙니다.</p>
<ol class="items claims">${claims.join('\n')}</ol>
${credit(link.question(region), `“${region.question.text}”에 AI들이 한 답`, span)}`
    : `<p class="none">이곳을 두고 옮길 만한 AI의 말은 없습니다. 좋다거나 나쁘다는 뜻이 아닙니다. 위의 일곱 가지를 보시면 됩니다.</p>
${credit(link.question(region), `“${region.question.text}”에 AI들이 한 답`, span)}`}
<ol class="items own">
${item({ id: 'own', s: '따로 본 것', q: '우리 부모님이라서 따로 볼 것', noMarks: true, ph: '예: 창가 자리, 텔레비전 소리, 드시는 약' })}
</ol>
</section>

<section class="part" data-part="after" aria-labelledby="a-${place.id}">
<h2 id="a-${place.id}">다녀와서, 잊기 전에</h2>
<ol class="items">
${AFTER.map((t) => item({ id: `a-${t.id}`, s: t.s, q: e(t.q), noMarks: !t.marks, ph: '떠오르는 대로 한 줄' })).join('\n')}
</ol>
</section>
</article>`;
}

/** 고른 곳이 없어도 쓸 수 있는 빈 장. 자료가 없거나 재지 않은 지역에서도 이것은 남는다. */
export function blankLeaf() {
  const id = 'blank';
  return `<article class="leaf blank" id="blank" data-leaf data-id="blank" data-name="빈 수첩">
<header class="leaf-head"><h2 class="h1">가 볼 곳 <span class="fill"></span></h2>
<p class="named">어느 병원이든 똑같이 물을 것과 볼 것만 적은 장입니다.</p>
<div class="acts"><button type="button" class="btn line" data-print hidden>이 장 인쇄</button></div></header>
<section class="part" data-part="tonight"><h3 class="h2">오늘 밤 전화는 이것만</h3><ol class="items">${TONIGHT.map((t) => item({ ...t, id: `t-${t.id}`, q: e(t.q), noMarks: true, ph: '들은 대로 적기' })).join('')}</ol><p class="night-note">${e(NIGHT_NOTE)}</p>
<h4 class="h3">상담실이 문을 열면 물을 것</h4><ol class="items">${MORNING.map((t) => item({ ...t, id: `t-${t.id}`, q: e(t.q), noMarks: true, ph: '들은 대로 적기' })).join('')}</ol></section>
<section class="part" data-part="visit"><h3 class="h2">가서, 직접 볼 것</h3><ol class="items">${LOOK.map((t) => item({ ...t, id: `l-${t.id}`, q: e(t.q) })).join('')}</ol></section>
<section class="part" data-part="after"><h3 class="h2">다녀와서, 잊기 전에</h3><ol class="items">${AFTER.map((t) => item({ id: `a-${t.id}`, s: t.s, q: e(t.q), noMarks: !t.marks, ph: '떠오르는 대로 한 줄' })).join('')}</ol></section>
</article>`;
}

export function placePage(ctx) {
  const { region, place } = ctx;
  const L = leafOf(place, region);
  const what = L.items.map((i) => i.k).slice(0, 4).map((k) => CLAIM_LABEL[k]);
  const n = place.name;
  return page({
    ...ctx, title: `${n}(${region.short}) 가 보기 전 수첩`,
    desc: `${region.short}의 ${n}에 가기 전에 전화로 물을 것 ${TONIGHT.length + MORNING.length}가지와 가서 볼 것 ${LOOK.length + L.items.length}가지.${what.length ? ` AI가 적은 ${what.join(', ')} 이야기도 맞는지 확인하도록 적었습니다.` : ''} ${weekWord(latest(region), true)} GenRank.com 자료.`.slice(0, 155),
    og: `og/p/${place.id}.png`, cls: 'paper', scripts: ['app.js'],
    body: `<div class="shelf">${thing(ctx.base, 'visit')}<p class="crumb"><a href="${ctx.base}/r/${region.slug}/">${e(region.short)}의 다른 곳</a></p></div>
${leafHtml(ctx)}
<p class="next"><a href="${ctx.base}/r/${region.slug}/">${e(region.short)}의 다른 곳 보기</a></p>`,
    jsonld: { '@context': 'https://schema.org', '@type': 'WebPage', name: `${n} 가 보기 전 수첩`, isPartOf: { '@type': 'WebSite', name: SITE }, inLanguage: 'ko', isBasedOn: link.question(region) },
  });
}
