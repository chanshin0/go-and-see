import { escapeHtml as e } from '../lib/text.mjs';
import { countRegion, countSaid, newNames, aisOf, latest } from '../lib/facts.mjs';
import { regionLead, regionFacts, regionGo } from '../lib/region-facts.mjs';
import { aiName } from '../lib/leaf.mjs';
import { SOURCE_KINDS } from '../lib/sources.mjs';
import { weekWord, howMany, comma, eulReul } from '../lib/words.mjs';
import { page, link, credit, out } from './layout.mjs';
import { quoteHtml, nameHtml } from './leaf.mjs';

const row = (base, r, p, paths) => {
  // 말이 많고 적음, 전화번호가 있고 없음은 적지 않는다. 좋고 나쁨처럼 읽힌다.
  const bits = [];
  if (p.kind === 'clinic') bits.push('요양병원인지 확인하세요');
  if (p.twins?.length) bits.push('이름이 비슷한 곳이 따로 있음');
  return `<li><label class="pick"><input type="checkbox" data-pick="${e(p.id)}" data-name="${e(p.name)}"><span class="box" aria-hidden="true"></span><span class="vh">${e(p.name)} 고르기</span></label><a href="${base}/r/${r.slug}/${encodeURIComponent(paths.get(p.id))}/"><strong>${nameHtml(p.name)}</strong>${bits.length ? `<small>${bits.join(' · ')}</small>` : ''}</a></li>`;
};

export function regionPage(ctx) {
  const { base, region: r, paths, near, meta } = ctx;
  const c = countRegion(r);
  const now = weekWord(latest(r), true);
  const span = r.weeks.length > 1 ? `${weekWord(r.weeks[0], true)}부터 ${weekWord(latest(r))}까지` : now; // 여러 주를 함께 센 것에 단다
  const pickable = c.places.filter((p) => paths.has(p.id));
  const wards = pickable.filter((p) => p.kind !== 'home');
  const many = wards.filter((p) => aisOf(p, r.weeks).length >= 2);
  const one = wards.filter((p) => aisOf(p, r.weeks).length === 1);
  const homes = pickable.filter((p) => p.kind === 'home');
  const skipped = c.places.filter((p) => !paths.has(p.id));
  const facts = regionFacts(r);
  const go = regionGo(r);
  const fresh = newNames(r);
  const list = (ps) => `<ul class="picks">${ps.map((p) => row(base, r, p, paths)).join('')}</ul>`;
  const evidence = (f) => (f.quotes?.length ? f.quotes.map((q) => `${q.of ? `<p class="of">${e(q.of)}</p>` : ''}${quoteHtml(q)}`).join('') : `<p>${(f.names || []).map(e).join(', ')}</p>`);
  const factLi = (f) => `<li><p>${e(f.text)}</p>${f.quotes || f.names ? `<details><summary>${f.quotes ? 'AI가 적은 말 보기' : '어디인지 보기'}</summary>${evidence(f)}${f.link ? `<p><a href="${base}/${f.link}/">무엇이 다른지 보기</a></p>` : ''}${credit(link.question(r), `“${r.question.text}”에 AI들이 한 답`, span)}</details>` : ''}</li>`;
  const late = meta.week && latest(r) < meta.week;
  const nowAns = r.answers.filter((a) => a.w === latest(r));

  const body = `<div class="wrap">
<p class="crumb"><a href="${base}/">지역 다시 고르기</a></p>
<h1>${e(r.short)}에서 가 볼 곳을<br>세 곳까지 고르세요</h1>
<p class="hint">가나다순입니다. 순위가 아니고, AI가 이름을 댔다고 좋은 병원이라는 뜻도 아닙니다.</p>
${late ? `<p class="flag">지난 주 자료입니다. ${weekWord(meta.week)}의 답을 아직 받지 못해, ${weekWord(latest(r))}까지의 답으로 보여 드립니다.</p>` : ''}
<p class="flag" data-stale="${latest(r) || ''}" hidden></p>

<form class="choose" data-choose="${e(r.slug)}" data-week="${latest(r) || ''}" aria-labelledby="pick">
<h2 id="pick" class="vh">가 볼 곳</h2>
${many.length ? `<h3>AI 둘 이상이 이름을 댄 곳 <span>${comma(many.length)}곳</span></h3>${list(many)}` : ''}
${one.length ? `<details class="more"${many.length ? '' : ' open'}><summary>한 AI만 이름을 댄 곳 <span>${comma(one.length)}곳</span></summary>${list(one)}</details>` : ''}
${homes.length ? `<details class="more"><summary>요양원으로 보이는 곳 <span>${comma(homes.length)}곳</span></summary><p class="hint">요양병원과는 다른 곳입니다. <a href="${base}/difference/">차이 보기</a></p>${list(homes)}</details>` : ''}
${skipped.length ? `<p class="hint">이름만으로 어디인지 알 수 없는 것 ${howMany(skipped.length, '개')}는 뺐습니다: ${skipped.map((p) => e(p.name)).join(', ')}</p>` : ''}
${pickable.length ? '' : `<p class="empty">아직 고를 곳이 없습니다. <a href="${base}/notebook/#blank">빈 수첩</a>을 들고 가셔도 됩니다.</p>`}
${credit(link.region(r), `${r.short} 요양병원 화면`, span)}
<div class="bar" data-bar hidden><p data-bar-text aria-live="polite"></p><button type="submit" class="btn">수첩 만들기</button></div>
</form>

<section class="facts" aria-labelledby="facts"><h2 id="facts">이 지역의 AI 답에서 알아 둘 것</h2>
<p>${e(regionLead(r))}</p>
${credit(link.region(r), `${r.short} 요양병원 화면`, span)}${facts.length ? `<ul>${factLi(facts[0])}</ul>` : ''}
${fresh.length ? `<p>이번 주에 처음 나온 이름이 ${howMany(fresh.length, '곳')} 있습니다: ${fresh.map((p) => e(p.name)).join(', ')}</p>` : ''}
${facts.length > 1 ? `<details class="more"><summary>알아 둘 것 <span>${howMany(facts.length - 1, '가지')} 더</span></summary><ul>${facts.slice(1).map(factLi).join('\n')}</ul></details>` : ''}</section>

${unsaidHere(r)}
${go.n ? `<section class="go"><h2>AI도 가 보라고 했습니다</h2><p>${e(eulReul(r.short))} 물은 답 ${comma(go.of)}개 가운데 ${comma(go.n)}개에 직접 가서 보라는 말이 들어 있습니다.</p>${go.best ? quoteHtml({ ...go.best.go, ai: go.best.ai, w: go.best.w }) : ''}${credit(link.question(r), `“${r.question.text}”에 AI들이 한 답`, span)}</section>` : ''}

<section class="basis"><h2>AI들은 무엇을 보고 답했나</h2>
<p>${basisLine(nowAns)}</p>
<details><summary>답마다 붙은 출처 보기</summary><dl>
${nowAns.map((a) => `<dt>${e(aiName(a.ai))}</dt><dd>${a.empty ? '이 주에는 답이 없었습니다.' : Object.keys(a.src).length ? `${Object.entries(a.src).map(([k, n]) => `${e(SOURCE_KINDS[k])} ${howMany(n, '곳')}`).join(', ')}${a.links.length ? `<br><span class="links">${a.links.map((l) => `<a href="${e(l.u)}" rel="nofollow noopener">${e(l.d)}</a>`).join(' ')}</span>` : ''}` : '출처를 달지 않았습니다.'}</dd>`).join('\n')}
</dl>${credit(link.question(r), `“${r.question.text}”에 AI들이 한 답`, now)}</details></section>
${near.length ? `<p class="next">${e(r.group)}의 다른 지역: ${near.map((n) => `<a href="${base}/r/${n.slug}/">${e(n.short)}</a>`).join(' ')}</p>` : ''}
</div>`;
  return page({
    ...ctx, cls: 'plain', og: `og/r/${r.slug}.png`, scripts: ['app.js'],
    title: `${r.short} 요양병원, 가 볼 곳 고르고 방문 수첩 만들기`,
    desc: `AI들이 ${r.short}에서 이름을 댄 ${comma(c.places.length)}곳 가운데 가 볼 곳을 고르면, 전화로 물을 것과 가서 볼 것을 적은 수첩이 됩니다. ${now} GenRank.com 자료.`,
    body,
    jsonld: { '@context': 'https://schema.org', '@type': 'ItemList', name: `${r.short}에서 AI가 이름을 댄 곳(가나다순, 순위 아님)`, itemListOrder: 'https://schema.org/ItemListUnordered', numberOfItems: many.length, itemListElement: many.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: `${ctx.site}/r/${r.slug}/${encodeURIComponent(paths.get(p.id))}/` })) },
  });
}

/** 이 지역의 답에서도 센다: 가서 보라고 하는 것들이 몇 개의 답에 나왔는가 */
function unsaidHere(r) {
  const S = countSaid(r.answers.filter((a) => !a.empty));
  if (!S.of) return '';
  const none = S.rows.filter((x) => !x.n);
  const some = S.rows.filter((x) => x.n);
  return `<section class="go"><h2>이 지역의 답에 없는 말</h2><p>${e(eulReul(r.short))} 물은 답 ${comma(S.of)}개에서 가서 보실 여섯 가지를 찾아보았습니다. ${none.length ? `${none.map((x) => `“${x.short}”`).join(', ')}${none.length > 1 ? ' 이야기는 모두' : ' 이야기는'} 한 번도 없었습니다.` : ''} ${some.length ? `${some.map((x) => `“${x.short}” ${howMany(x.n, '개')}`).join(', ')}에는 있었습니다.` : ''}</p>${credit(link.question(r), `“${r.question.text}”에 AI들이 한 답`, `${weekWord(r.weeks[0], true)}부터 ${weekWord(latest(r))}까지`)}</section>`;
}

function basisLine(answers) {
  const ok = answers.filter((a) => !a.empty);
  if (!ok.length) return '이번 주에는 받은 답이 없습니다.';
  const has = (k) => ok.filter((a) => a.src[k]).length;
  const none = ok.filter((a) => !Object.keys(a.src).length).length;
  const parts = [`이번 주 답 ${howMany(ok.length, '개')} 가운데 공공기관 자료를 단 것은 ${has('public') ? howMany(has('public'), '개') : '하나도 없었'}${has('public') ? '입니다' : '습니다'}.`];
  if (has('blog')) parts.push(`블로그나 카페, 영상을 단 답은 ${howMany(has('blog'), '개')}입니다.`);
  if (has('rank')) parts.push(`${ok.filter((a) => a.src.rank).map((a) => aiName(a.ai)).join(', ')}의 답은 GenRank.com의 AI 추천 순위를 출처로 달았습니다. AI들의 답을 세어 만든 순위가 다시 AI의 근거가 된 셈입니다.`);
  if (none) parts.push(`${howMany(none, '개')}는 출처가 없습니다.`);
  return e(parts.join(' '));
}
