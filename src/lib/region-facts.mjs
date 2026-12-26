import { isVisitable } from './places.mjs';
import { countRegion, gradeSplit, phoneSplit, latest } from './facts.mjs';
import { comma, weekWord, howMany, iGa } from './words.mjs';
import { aiName } from './leaf.mjs';

const uniq = (a) => [...new Set(a)];

/** 위의 수에는 들어 있지만 고르기 목록에서는 따로 두거나 뺀 이름 */
function apart(c) {
  const out = c.places.length - c.visitable.length;
  const parts = [c.homes.length ? `요양원으로 보이는 ${comma(c.homes.length)}곳` : '', out ? `이름만으로 알 수 없어 뺀 ${comma(out)}개` : ''].filter(Boolean);
  return parts.length ? ` 여기에는 고르기에서 따로 둔 이름도 들어 있습니다: ${parts.join(', ')}.` : '';
}

/** 지역 화면 맨 위 한 문장. 모든 수는 원자료에서 센다. */
export function regionLead(r) {
  const c = countRegion(r);
  if (!c.places.length) return `${r.short}에서 AI들이 이름을 댄 곳이 아직 없습니다.`;
  return `지난 ${howMany(r.weeks.length, '주')} 동안 AI ${howMany(c.ais.length, '곳').replace(' 곳', '')}에 “${r.question.text}”라고 물었더니 모두 ${comma(c.places.length)}곳의 이름이 나왔습니다. 둘 이상이 말한 곳은 ${comma(c.many.length)}곳이고, 나머지 ${comma(c.one.length)}곳은 한 AI만 말했습니다.${apart(c)}`;
}

/** 순위 화면에는 나오지 않는, 이 지역에서 참인 것. 드문 것부터 최대 넷. */
export function regionFacts(r, max = 4) {
  const c = countRegion(r);
  const facts = [];
  for (const p of c.places) {
    if (gradeSplit(p, r.weeks)) facts.push({ id: 'grade', text: `${p.name}의 평가 등급을 같은 주에 AI마다 다르게 적었습니다. 평가한 해가 달라서일 수 있습니다. 지금 등급은 심평원에서 보세요.` });
    if (phoneSplit(p, r.weeks)) facts.push({ id: 'phone', text: `${p.name}의 전화번호를 AI마다 다르게 적었습니다. 부서 번호여서 둘 다 맞을 수도 있지만, 어느 쪽인지 알 수 없어 싣지 않았습니다.` });
  }
  const praised = c.places.filter((p) => isVisitable(p.kind)).map((p) => ({ p, q: p.claims.filter((x) => x.k === 'kind' || x.k === 'clean') })).filter((x) => x.q.length);
  if (praised.length) facts.push({ id: 'praise', text: `직접 본 것이 아닌데, AI가 ${praised.length === 1 ? '한 곳을' : `${howMany(praised.length, '곳')}을`} 두고 쾌적하다거나 친절하다고 적었습니다. 맞는 말일 수도 있습니다. 가 보면 알 수 있습니다.`, quotes: praised.map((x) => ({ ...x.q.at(-1), of: x.p.name })).slice(0, 6) });
  if (c.homes.length) facts.push({ id: 'home', text: `요양병원을 물었는데 요양원으로 보이는 이름이 ${howMany(c.homes.length, '곳')} 섞여 나왔습니다. 들어가는 조건도, 드는 보험도 다릅니다.`, names: c.homes.map((p) => p.name), link: 'difference' });
  if (c.prev && c.before.length >= 4) {
    const gone = c.before.filter((p) => !c.stay.includes(p));
    if (gone.length) facts.push({ id: 'turn', text: `${weekWord(c.prev)}에 나온 ${comma(c.before.length)}곳 가운데 ${howMany(gone.length, '곳')}은 바로 다음 주 답에서 사라졌습니다. 같은 질문을 같은 AI에게 했는데도 그렇습니다.`, names: gone.map((p) => p.name) });
  }
  // 같은 갈래가 여럿이면 하나씩 먼저 보인다
  const first = [];
  const rest = [];
  const used = new Set();
  for (const f of facts) (used.has(f.id) ? rest : (used.add(f.id), first)).push(f);
  // 주마다 달라지는 것은 어느 지역에나 있으니 늘 넣는다
  const turn = first.find((f) => f.id === 'turn');
  const others = [...first.filter((f) => f !== turn), ...rest].slice(0, turn ? max - 1 : max);
  return turn ? [...others, turn] : others;
}

export function regionGo(r) {
  const of = r.answers.filter((a) => !a.empty);
  const go = of.filter((a) => a.go);
  const best = go.filter((a) => a.go.x).sort((a, b) => score(b.go.x) - score(a.go.x) || b.w.localeCompare(a.w))[0];
  return { of: of.length, n: go.length, best, ais: uniq(go.map((a) => aiName(a.ai))) };
}
const score = (x) => (/냄새/.test(x) ? 4 : 0) + (/직원|응대|태도|분위기/.test(x) ? 2 : 0) + (/직접/.test(x) ? 1 : 0) + (/식사|식단|청결/.test(x) ? 1 : 0);
export { iGa, latest };
