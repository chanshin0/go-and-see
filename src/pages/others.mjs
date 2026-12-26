import { escapeHtml as e } from '../lib/text.mjs';
import { comma, weekWord, howMany } from '../lib/words.mjs';
import { REFS, CHECKED } from '../lib/official.mjs';
import { SOURCE_KINDS } from '../lib/sources.mjs';
import { aiName } from '../lib/leaf.mjs';
import { page, link, credit, out, thing, ISSUES } from './layout.mjs';
import { quoteHtml, blankLeaf } from './leaf.mjs';

export function notebookPage(ctx) {
  const { base } = ctx;
  return page({
    ...ctx, path: '/notebook/', cls: 'paper nb', og: 'og/notebook.png', scripts: ['app.js'],
    title: '내 수첩', desc: '가 볼 요양병원 세 곳까지, 전화로 물을 것과 가서 볼 것, 다녀와서 적은 것을 한자리에 모읍니다. 적은 것은 이 기기에만 남습니다.',
    body: `<div data-notebook>
<section class="cover" data-empty>${thing(base, 'empty')}<h1>아직 고른 곳이 없습니다</h1>
<p class="lead">지역을 고르고 가 볼 곳을 세 곳까지 담으면 여기에 수첩이 생깁니다. 급하시면 아래 빈 수첩을 그대로 인쇄해 들고 가셔도 됩니다.</p>
<p><a class="btn" href="${base}/">지역 고르러 가기</a></p>
<noscript><p>이 화면은 고른 곳을 기억하려고 자바스크립트를 씁니다. 꺼져 있으면 병원마다의 수첩과 빈 수첩은 그대로 읽고 인쇄하실 수 있습니다.</p></noscript></section>
<div data-filled hidden></div>
</div>
<div data-blank-wrap>${blankLeaf()}</div>`,
  });
}

/** 한 줄로: 하나도 없던 것이 있으면 그것을, 없으면 가장 적은 것을 말한다 */
export function unsaidTitle(N) {
  const [a] = N.said.rows;
  const of = `AI의 답 ${comma(N.said.of)}개 가운데 ${a.s.replace(/지$/, '지를')} 적은 답은`;
  return a.n ? `${of} ${howMany(a.n, '개')}뿐이었습니다` : `${of} 하나도 없었습니다`;
}
/** 많고 적음을 막대로 그리지 않고 수만 적는다 */
export const unsaidTable = (S) => `<table class="said-table"><caption>답 ${comma(S.of)}개 가운데 이것을 적은 답</caption><thead><tr><th scope="col">가서 볼 것</th><th scope="col">적은 답</th></tr></thead><tbody>${S.rows.map((x) => `<tr><th scope="row">${e(x.s)}</th><td>${comma(x.n)}개</td></tr>`).join('')}</tbody></table>`;
/** 센 답의 원래 화면: 지역마다 GenRank.com의 질문 화면 하나 */
export const askedList = (regions) => `<details><summary>센 답의 원래 화면 ${comma(regions.length)}곳 보기</summary><p class="asked">${regions.map((r) => out(link.question(r), e(r.question.text.replace(/ 추천해 줘$/, '')))).join(' ')}</p></details>`;

export function foundPage(ctx) {
  const { base, regions, nation: N, paths } = ctx;
  const now = weekWord(N.now, true);
  const span = `${weekWord(N.weeks[0], true)}부터 ${weekWord(N.now)}까지`;
  const cr = credit(link.category, '요양원 및 요양병원', span);
  const p = ({ p: x, r }) => (paths.has(x.id) ? `<a href="${base}/r/${r.slug}/${encodeURIComponent(paths.get(x.id))}/">${e(x.name)}</a> <small>${e(r.short)}</small>` : `${e(x.name)} <small>${e(r.short)}</small>`);
  const { praised } = N;
  const goBy = [...new Set(N.all.map((a) => a.ai))].map((ai) => ({ ai, of: N.all.filter((a) => a.ai === ai).length, n: N.go.filter((a) => a.ai === ai).length })).sort((a, b) => b.n / b.of - a.n / a.of);
  const lastRank = N.rankCite.at(-1);
  const before = N.rankCite.find((x) => x.cited > x.of / 2);
  const quiet = N.rankCite.filter((x) => before && x.w < before.w).at(-1);
  const both = N.go.filter((a) => a.region.places.some((x) => x.claims.some((c) => c.w === a.w && c.ai === a.ai && (c.k === 'kind' || c.k === 'clean')))).length;
  const S = N.said;
  const secs = [
    { id: 'unsaid', when: S.of > 0, h: unsaidTitle(N),
      b: `<p>수첩이 가서 보시라고 적은 여섯 가지가 답에 나오는지 하나하나 찾아보았습니다. 스치듯 한 번만 적혀 있어도 나온 것으로 셌습니다.</p>${unsaidTable(S)}
<p>AI가 틀렸다는 뜻이 아닙니다. 이런 것은 가 본 사람만 압니다. 그래서 가서 보시고, 보신 것을 수첩 맨 위에 적으시도록 했습니다.</p>
<details><summary>비슷하지만 따로 센 말 보기</summary><p>${S.rows.filter((x) => x.near).map((x) => `${e(x.nearWord)} ${comma(x.near)}개`).join(', ')}. 바로 그것을 적은 답은 아니어서 위의 수에 넣지 않았습니다. <a href="${base}/how/#unsaid">센 규칙</a></p></details>` },
    { id: 'go', h: `AI의 답 ${comma(N.go.length)}개가 직접 가 보라고 했습니다`,
      b: `<p>${comma(regions.length)}개 지역에서 받은 답 ${comma(N.all.length)}개를 모두 세었습니다. 그 가운데 ${comma(N.go.length)}개에 직접 방문하거나 눈으로 보라고 권하는 문장이 있었습니다. 가장 자주 말한 것은 ${e(aiName(goBy[0].ai))}로, 답 ${comma(goBy[0].of)}개 가운데 ${comma(goBy[0].n)}개입니다.</p>${ctx.goQuotes.map(quoteHtml).join('')}
<details><summary>AI마다 몇 번인지 보기</summary><p>${goBy.map((g) => `${e(aiName(g.ai))} ${comma(g.of)}개 중 ${comma(g.n)}개`).join(', ')}. 전화로도 된다는 말, 누리집을 보라는 말, 권하는 말 없이 “방문 상담”이라고만 적은 제목은 빼고 세었습니다. <a href="${base}/how/#go">센 규칙</a></p></details>` },
    { id: 'praise', h: `직접 본 것이 아닌데 쾌적하다거나 친절하다고 적은 곳이 ${comma(praised.length)}곳입니다`,
      b: `<p>AI가 ${comma(praised.length)}곳을 두고 시설이 쾌적하다, 깨끗하다거나 직원이 친절하다고 적었습니다. 동네 공기나 경치를 말한 것은 빼고 세었습니다. ${both ? `한 답 안에서 어느 곳을 그렇게 적고는 직접 가 보라고 한 것도 ${comma(both)}개입니다.` : ''} 맞는 말일 수도 있습니다. 다만 AI가 가서 본 것은 아니어서, 수첩에서는 “가서 볼 것”이 됩니다.</p>
<details><summary>어디인지 보기</summary><ul class="cols">${praised.map((x) => `<li>${p(x)}</li>`).join('')}</ul></details>` },
    ...(before ? [{ id: 'rank', h: `네이버 AI 브리핑은 ${comma(lastRank.of)}개 지역 중 ${comma(lastRank.cited)}곳에서 AI 순위를 출처로 달았습니다`,
      b: `<p>${weekWord(lastRank.w, true)}, 네이버 AI 브리핑이 요양병원을 묻는 답에 GenRank.com 화면을 출처로 단 지역 수입니다. GenRank.com은 AI들이 어떤 이름을 댔는지 세는 곳입니다. AI의 답을 센 순위가 다시 AI의 근거가 된 것입니다.${quiet ? ` ${weekWord(quiet.w)}까지는 ${quiet.cited ? `${howMany(quiet.cited, '곳')}뿐이었는데` : '한 곳도 없었는데'} 한 주 만에 ${comma(before.cited)}곳이 되었습니다.` : ''}</p><p>그러니 AI 여럿이 같은 이름을 댔다고 해서, 저마다 따로 알아본 결과라고 볼 수는 없습니다.</p>
<table><caption>GenRank.com을 출처로 단 네이버 AI 브리핑의 답</caption><thead><tr><th scope="col">측정 주</th><th scope="col">출처로 단 지역</th><th scope="col">답이 있던 지역</th></tr></thead><tbody>${N.rankCite.map((x) => `<tr><th scope="row">${weekWord(x.w)}</th><td>${comma(x.cited)}</td><td>${comma(x.of)}</td></tr>`).join('')}</tbody></table><p class="small">${N.rankOthers ? `다른 AI의 답에서는 ${comma(N.rankOthers)}개였습니다.` : '다른 AI의 답에서는 하나도 없었습니다.'}</p>` }] : []),
    { id: 'phone', when: N.phone.length > 0, h: `전화번호조차 AI마다 다르게 적은 곳이 ${comma(N.phone.length)}곳입니다`,
      b: `<p>같은 곳의 전화번호를 AI들이 서로 다르게 적었습니다. 부서 번호이거나 옛 번호여서 둘 다 맞을 수도 있습니다. 수첩에는 서로 다른 AI 둘 이상이 똑같이 적고, 다른 번호가 나오지 않고, 다른 곳에 붙은 적도 없는 번호만 실었습니다. 지금은 ${comma(N.tel)}곳입니다. 나머지는 심평원에서 찾으시도록 했습니다.</p>${N.grade.length ? `<p>심평원의 평가 등급을 같은 주에 AI마다 다르게 적은 곳도 ${comma(N.grade.length)}곳 있었습니다. 등급은 어느 곳도 옮기지 않았습니다. ${out(REFS.eval.u, '심평원 요양병원 평가 안내 보기')}</p>` : ''}` },
    { id: 'home', h: `요양병원을 물었는데 요양원이 ${comma(N.homes.length)}곳 나왔습니다`,
      b: `<p>답 ${comma(N.all.length)}개 가운데 ${comma(N.homeAnswers.length)}개에 요양원으로 보이는 이름이 섞여 있었습니다. 이름에 요양원, 실버타운, 방문요양 같은 말이 든 곳만 세었으니 실제로는 더 많을 수 있습니다. 두 곳은 들어가는 조건과 드는 보험이 다릅니다.</p><p><a class="textlink" href="${base}/difference/">요양병원과 요양원이 어떻게 다른지 보기</a></p>` },
    { id: 'turn', h: `한 주 뒤에 다시 물으면 네 곳 중 한 곳은 이름이 사라집니다`, when: N.before && Math.round((N.before - N.stay) / N.before * 4) === 1,
      b: `<p>${weekWord(N.weeks.at(-2))}에 나온 ${comma(N.before)}곳 가운데 ${comma(N.stay)}곳만 ${weekWord(N.now)}에도 나왔습니다. 두 주 모두 답한 같은 AI들에게 같은 질문을 했을 때입니다. 지역마다 세어 더한 수입니다. 네 주를 모두 합치면 전국에서 ${comma(N.total)}곳이 나왔고, 그 가운데 ${comma(N.total - N.many)}곳은 한 AI만 말했습니다.</p>` },
  ].filter((s) => s.when !== false && s.when !== 0);
  return page({
    ...ctx, path: '/found/', cls: 'plain', og: 'og/found.png',
    title: `요양병원을 묻는 AI의 답 ${comma(N.all.length)}개를 세어 보니`,
    desc: `${comma(regions.length)}개 지역, 네 주 동안의 답을 모두 세었습니다. ${unsaidTitle(N).replace(/^AI의 답 [^ ]+ 가운데 /, '')}. ${comma(N.go.length)}개는 직접 가 보라고 했고, ${comma(praised.length)}곳은 직접 본 것이 아닌데 쾌적하거나 친절하다고 적었습니다. 출처 GenRank.com.`,
    body: `<div class="wrap read"><div class="head">${thing(base, 'stack')}<h1>요양병원을 묻는<br>AI의 답 ${comma(N.all.length)}개를<br>세어 보니</h1></div>
<p class="lead big">${comma(regions.length)}개 지역에서 요양병원을 추천해 달라고 물은 답을 네 주 동안 모두 모아 세었습니다.</p>${cr}${askedList(regions)}
${secs.map((s) => `<section id="${s.id}"><h2>${e(s.h)}</h2>${s.b}${cr}</section>`).join('\n')}
<p class="next"><a href="${base}/how/">어떻게 세었는지, 무엇이 틀릴 수 있는지 보기</a></p></div>`,
  });
}

const HOW = [['data', '자료'], ['names', '이름'], ['words', '옮긴 말'], ['unsaid', 'AI가 말하지 않은 것'], ['go', '가 보라는 말']];

export function howPage(ctx) {
  const { base, regions, nation: N } = ctx;
  return page({
    ...ctx, path: '/how/', cls: 'plain', og: 'og/how.png',
    title: '어떻게 세었나', desc: 'GenRank.com이 매주 모으는 AI의 답 원문에서 이름, 말, 출처를 어떻게 세고 무엇을 뺐는지, 그리고 이 자료로 알 수 없는 것을 적었습니다.',
    body: `<div class="wrap read"><div class="head">${thing(base, 'stack')}<h1>어떻게 세었나</h1></div>
<p class="toc">${HOW.map(([id, w]) => `<a href="#${id}">${w}</a>`).join(' ')}</p>
<h2 id="data">자료</h2><p>GenRank.com은 매주 일요일, 여러 AI에 같은 질문을 하고 답 원문과 출처를 모읍니다. 저희는 그 가운데 “○○ 요양병원 추천해 줘”라는 질문 ${comma(regions.length)}개 지역의 답을 API로 읽었습니다. 지금 화면은 ${weekWord(N.weeks[0], true)}부터 ${weekWord(N.now)}까지 받은 답 ${comma(N.all.length)}개로 만들었습니다. 새 주의 측정이 끝나면 다시 읽어 갱신합니다.</p>
${credit(link.category, '요양원 및 요양병원', `${weekWord(N.weeks[0], true)}부터 ${weekWord(N.now)}까지`)}${askedList(regions)}
<h2 id="names">이름을 센 방법</h2><ul>
<li>GenRank.com이 답마다 붙인 식별값으로 셉니다. 이름이 비슷해도 식별값이 다르면 다른 곳으로 셉니다. 그래서 이름이 바뀌었거나 지점 이름이 붙은 같은 병원이 둘로 세였을 수 있습니다. 그런 곳에는 “이름이 비슷한 곳이 따로 있음”이라고 적었습니다.</li>
<li>전국을 셀 때는, 부산과 해운대처럼 겹치는 지역에서 같은 병원을 두 번 세지 않도록 같은 시·도의 같은 이름을 한 곳으로 셌습니다.</li>
<li>같은 회사의 모델 판이 바뀌어도 한 AI로 셉니다.</li>
<li>구글 AI 모드와 빙 코파일럿은 ${weekWord(N.weeks[0])}에만 답이 있습니다. 주끼리 견줄 때는 두 주에 모두 답한 AI만 썼습니다.</li>
<li>요양병원인지 요양원인지는 이름만 보고 나눴습니다. 실제 종류는 심평원에서 확인하셔야 합니다.</li></ul>
<h2 id="words">AI의 말을 옮긴 방법</h2><ul>
<li>답 원문에 있는 글자만 짧게 옮깁니다. 줄이거나 바꿔 쓰지 않았고, 앞뒤를 잘랐으면 말줄임표를 붙였습니다.</li>
<li>어느 병원 이야기인지 확실하지 않은 문장은 버렸습니다. 그래서 놓친 말이 있습니다.</li>
<li>나쁜 평, 소문, 이용자 후기와 별점이 든 문장은 옮기지 않았습니다. 네 주 동안 ${comma(N.held)}개입니다. 확인할 길이 없고, 그 병원에 억울한 일이 될 수 있기 때문입니다.</li>
<li>순위, 지수, 평가 등급, 최고나 우수 같은 치켜세우는 말, 되지 않는다거나 없다는 단정이 든 문장도 옮기지 않았습니다. 묻는 사람에게 건네는 조언과 되묻는 말도 뺐습니다.</li>
<li>평가 등급은 숫자를 옮기지 않고, AI가 등급을 적었다는 것만 알립니다. 지금 등급은 심평원에서 보셔야 합니다.</li>
<li>전화번호는 한 줄에 번호가 하나뿐일 때만 읽고, 서로 다른 AI 둘 이상이 똑같이 적었고, 다른 번호가 나오지 않았고, 이름이 다른 곳에 붙은 적이 없을 때만 싣습니다. 010 번호는 개인 것일 수 있어 뺐습니다.</li></ul>
<h2 id="unsaid">“AI가 말하지 않은 것”을 센 규칙</h2><p>답 ${comma(N.said.of)}개의 원문을 한 줄씩 읽어, 아래의 말이 한 번이라도 나오면 그 답을 한 개로 셉니다. 적게 나왔다고 말하려는 것이라, 애매하면 나온 쪽에 넣었습니다.</p><ul>
<li>어르신을 뭐라고 부르는지: 호칭, 말투, 반말, 존댓말, 이름을 부른다, 눈을 맞춘다. 직원의 태도나 친절만 적은 답은 따로 셉니다.</li>
<li>호출벨이 울린 뒤 얼마 만에 오는지: 호출이나 벨에 대응, 응답, 시간, 속도가 이어지는 말. 벨이 어디 있는지만 적은 답은 따로 셉니다.</li>
<li>낮에 침대 밖에 나와 계신지: 침대에만 있다, 누워만 있다, 낮 시간의 활동, 어르신들의 활동 모습</li>
<li>밥때에 어떻게 드시는지: 식사 시간에 맞춰 가 보라는 말, 식사를 돕는 일, 배식. 식단이나 맛만 적은 답은 따로 셉니다.</li>
<li>병동의 냄새: 냄새, 악취</li>
<li>밤에 누가 계시는지: 당직, 그리고 야간이나 24시간에 의사, 간호, 간병, 근무, 상주가 이어지는 말. 밤의 응급 대응이나 24시간 운영만 적은 답은 따로 셉니다.</li></ul>
<p>걸린 문장과, 넓게 찾았을 때만 걸리는 문장을 늘어놓고 사람의 말뜻으로 다시 읽으며 규칙을 고쳤습니다. “○○ 요양병원 추천해 줘”라고 물은 답에 적혀 있지 않다는 뜻이지, 따로 물으면 AI가 답하지 못한다는 뜻은 아닙니다. 요양원 이야기나 고르는 법을 적은 줄도 함께 셌습니다.</p>
<h2 id="go">“직접 가 보라”를 센 규칙</h2><p>답 하나에 아래를 모두 갖춘 문장이 하나라도 있으면 한 개로 셉니다. 한 답에 여러 번 나와도 한 개입니다.</p><ul>
<li>가거나 눈으로 보는 말이 있다: 직접 방문, 둘러보기, 눈으로 확인, 현장 방문</li>
<li>권하는 말이 있다: ~하세요, 권합니다, 좋습니다, 중요합니다</li>
<li>방문하거나 전화하라는 말, 누리집을 방문하라는 말, 가족이 다니기 편한 위치를 고르라는 말, 방문요양 이야기가 아니다</li></ul>
<p>걸린 문장과 빠진 문장을 늘어놓고 읽으며 규칙을 고쳤습니다. 제목만 적은 “직접 방문 상담” 같은 말은 세지 않아, 실제보다 조금 적게 나옵니다.</p>
<h2 id="praise">“쾌적하다, 친절하다”를 센 규칙</h2><p>수첩에 옮길 수 있는 문장 가운데 시설이 쾌적하거나 깨끗하다는 말, 사람이 친절하거나 세심하다는 말이 든 곳을 셉니다. 자연환경이나 동네를 두고 한 말, 순위와 추천이 섞인 문장은 빼서 실제보다 적게 나옵니다.</p>
<h2>출처를 나눈 방법</h2><p>답에 달린 링크의 주소로 나눴습니다. 갈래는 ${Object.values(SOURCE_KINDS).map(e).join(', ')}입니다. 한 답이 같은 사이트를 여러 번 달아도 한 번으로 셉니다.</p>
<h2>이 자료로 알 수 없는 것</h2><ul>
<li>어느 병원이 좋은지. AI가 자주 말한 것과 돌봄이 좋은 것은 다른 이야기입니다.</li>
<li>AI가 한 말이 사실인지. 저희는 확인하지 않았고, 그래서 확인할 물음으로 바꿔 드립니다.</li>
<li>같은 질문을 지금 AI에게 했을 때의 답. 답은 물을 때마다 달라집니다.</li></ul>
<h2>수첩의 물음에 쓴 공식 자료</h2><p>${CHECKED}에 모두 열어 확인했습니다. 법과 기준은 바뀔 수 있으니 중요한 결정 앞에서는 원문을 다시 보세요.</p>
<dl class="refs">${Object.values(REFS).map((r) => `<dt>${out(r.u, e(r.t))}</dt><dd>${e(r.say)}</dd>`).join('')}</dl>
<h2>적은 것은 어디로 가나</h2><p>아무 데도 가지 않습니다. 고른 곳, 표시, 적은 말은 이 기기의 브라우저 안에만 있습니다. 방문 기록을 모으는 도구도 쓰지 않습니다. 브라우저의 사이트 자료를 지우면 함께 지워지니, 남겨 두실 것은 인쇄하거나 보내 두세요.</p>
<h2 id="fix">고칠 것이나 빼 달라는 말씀은 여기로</h2><p>틀린 말이 실렸거나 내용을 빼고 싶은 병원은 ${out(ISSUES, 'GitHub의 문의 자리')}에 적어 주세요. 병원 이름과 화면 주소만 적으시면 됩니다. 누구나 볼 수 있는 자리이니 전화번호나 환자 이야기는 적지 말아 주세요.</p>
<p class="next"><a href="${base}/found/">세어 보고 알게 된 것</a></p></div>`,
  });
}

export function differencePage(ctx) {
  const { base, nation: N } = ctx;
  return page({
    ...ctx, path: '/difference/', cls: 'plain', og: 'og/difference.png',
    title: '요양병원과 요양원은 어떻게 다른가', desc: '요양병원은 의료기관이고 요양원은 노인복지시설입니다. 들어가는 조건, 드는 보험, 의료인이 늘 있는지를 공식 안내에서 옮겼습니다.',
    body: `<div class="wrap read"><div class="head">${thing(base, 'pair')}<h1>요양병원과 요양원은<br>어떻게 다른가</h1></div>
<p class="lead big">이 사이트의 자료는 AI에게 <strong>요양병원</strong>을 물은 답입니다. 그런데 답에는 요양원도 자주 섞여 나옵니다.</p>
<table class="vs"><caption>${out(REFS.differ.u, e(REFS.differ.t))}에서 옮김</caption><thead><tr><td></td><th scope="col">요양병원</th><th scope="col">요양원</th></tr></thead><tbody>
<tr><th scope="row">무엇인가</th><td>치료를 위한 의료기관</td><td>돌봄과 일상생활을 돕는 시설</td></tr>
<tr><th scope="row">들어가려면</th><td>의사와 상의한 뒤 입원</td><td>장기요양등급 필요</td></tr>
<tr><th scope="row">의료인</th><td>늘 있음</td><td>늘 있지는 않음</td></tr>
<tr><th scope="row">보험</th><td>국민건강보험</td><td>노인장기요양보험</td></tr></tbody></table>
<h2>요양병원의 돈</h2><p>${e(REFS.faq.say)} ${out(REFS.faq.u, e(REFS.faq.t))}</p>
<h2>찾아볼 곳</h2><ul><li>요양병원: ${out(REFS.find.u, e(REFS.find.t))}</li><li>요양원: ${out(REFS.ltc.u, e(REFS.ltc.t))}</li></ul>
<p>AI의 답 ${comma(N.all.length)}개 가운데 ${comma(N.homeAnswers.length)}개에 요양원으로 보이는 이름이 섞여 있었습니다.</p>${credit(link.category, '요양원 및 요양병원', `${weekWord(N.weeks[0], true)}부터 ${weekWord(N.now)}까지`)}
<p class="next"><a href="${base}/">지역 고르러 가기</a></p></div>`,
  });
}

export function aboutPage(ctx) {
  return page({
    ...ctx, path: '/about/', cls: 'plain', og: 'og/about.png',
    title: '만든 사람', desc: '깊은 산속 명상치유센터에서 AI 일을 하는 사람이 만들었습니다. 찾아보는 일은 AI가 하고, 사람은 가서 서로를 보기를 바랍니다.',
    body: `<div class="wrap read"><div class="head">${thing(ctx.base, 'tea')}<h1>만든 사람</h1></div>
<p class="lead big">저는 깊은 산속에 있는 명상치유센터에서 AI 일을 합니다. 찾아보는 일은 AI가 맡고, 사람은 가서 서로를 볼 수 있어야 한다고 믿습니다.</p>
<p>그래서 이 수첩은 어디가 좋은지 답하지 않습니다. AI들이 한 말을 모아 물음으로 바꾸고, 보는 일과 정하는 일은 가시는 분께 돌려 드립니다.</p>
<h2>함께 쓴 것</h2><ul><li>자료: ${out('https://www.genrank.com/ko-kr', 'GenRank.com')}의 API</li>
<li>만드는 도구: Claude Code. 코드, 화면 글의 초안, 그림을 뽑는 장면 코드, 시험을 만드는 데 썼습니다. 화면이 열릴 때 AI를 부르지는 않습니다.</li>
<li>글꼴: IBM Plex Sans KR, 나눔손글씨 펜. 둘 다 SIL 오픈 폰트 라이선스입니다.</li></ul>
<p>협찬이나 광고는 없습니다.</p></div>`,
  });
}

/** 전파가 끊긴 채 받아 두지 않은 화면을 열었을 때. src/client/sw.js가 보인다. */
export function offlinePage(ctx) {
  return page({ ...ctx, path: '/offline.html', cls: 'plain', scripts: ['app.js'], title: '아직 받아 두지 않은 화면입니다', desc: '인터넷이 끊겨 이 화면을 열지 못했습니다. 담아 둔 수첩과 빈 수첩은 전파가 없어도 열립니다.',
    body: `<div class="wrap read"><div class="head">${thing(ctx.base, 'offline')}<h1>아직 받아 두지 않은<br>화면입니다</h1></div><p class="lead">인터넷이 끊겨 이 화면은 열지 못했습니다. 한 번 열어 본 화면과 담아 둔 수첩은 전파가 없어도 열립니다.</p><p class="acts"><a class="btn" href="${ctx.base}/notebook/">수첩 열기</a> <a class="btn line" href="">다시 열어 보기</a></p></div>` });
}

export function notFoundPage(ctx) {
  return page({ ...ctx, path: '/404.html', cls: 'plain', title: '찾는 곳이 없습니다', desc: '주소가 바뀌었거나 지난 네 주 동안 AI의 답에 나오지 않은 곳입니다.',
    body: `<div class="wrap read"><div class="head">${thing(ctx.base, 'off')}<h1>찾는 곳이 없습니다</h1></div><p class="lead">주소가 바뀌었거나, 지난 네 주 동안 AI의 답에 나오지 않은 곳입니다. 수첩에 이미 담아 두신 곳이라면 적은 것은 그대로 있습니다.</p><p class="acts"><a class="btn" href="${ctx.base}/notebook/">내 수첩 열기</a> <a class="btn line" href="${ctx.base}/">지역 고르기</a></p></div>` });
}
