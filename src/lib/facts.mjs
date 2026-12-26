import { isVisitable } from './places.mjs';
import { noSpace } from './text.mjs';
import { UNSAID } from './unsaid.mjs';

export const latest = (r) => r.weeks.at(-1);
export const aisOf = (p, weeks) => [...new Set(weeks.flatMap((w) => p.named[w] || []))];

/** 지역 하나를 센다. 이름이 비슷해도 GenRank 식별값이 다르면 다른 곳으로 센다. */
export function countRegion(r) {
  const places = r.places.filter((p) => aisOf(p, r.weeks).length);
  const many = places.filter((p) => aisOf(p, r.weeks).length >= 2);
  const now = latest(r);
  const prev = r.weeks.at(-2);
  const okNow = r.answers.filter((a) => a.w === now && !a.empty);
  // 두 주를 견줄 때는 두 주에 모두 답한 AI만 쓴다
  const both = prev ? okNow.map((a) => a.ai).filter((ai) => r.answers.some((a) => a.w === prev && a.ai === ai && !a.empty)) : [];
  const namedBy = (w) => places.filter((p) => (p.named[w] || []).some((ai) => both.includes(ai)));
  const before = prev ? namedBy(prev) : [];
  const stay = before.filter((p) => (p.named[now] || []).some((ai) => both.includes(ai)));
  return {
    places, many, one: places.filter((p) => aisOf(p, r.weeks).length === 1),
    ais: [...new Set(r.answers.filter((a) => !a.empty).map((a) => a.ai))],
    answers: r.answers.filter((a) => !a.empty),
    okNow, before, stay, now, prev,
    homes: places.filter((p) => p.kind === 'home'),
    visitable: places.filter((p) => isVisitable(p.kind)),
  };
}

/** 서로 다른 AI가 이 병원의 전화번호를 다르게 적었는가. 번호는 남기지 않아 견준 결과만 안다. 다른 병원에도 붙은 번호는 뺀다. */
export const phoneSplit = (p, weeks) => Boolean(splits({ claims: p.claims.filter((c) => c.k === 'phone' && !c.d).map((c) => ({ ...c, v: c.n })) }, 'phone', weeks));
/** 같은 주에 서로 다른 AI가 이 병원의 평가 등급을 다르게 적었는가 */
export const gradeSplit = (p, weeks) => p.claims.some((c) => c.k === 'gradeSplit' && weeks.includes(c.w));

/** 같은 병원을 두고 값이 갈린 말. AI가 서로 다를 때만 센다(한 AI가 두 번호를 적은 것은 세지 않는다). */
export function splits(place, key, weeks) {
  const by = new Map();
  for (const c of place.claims) if (c.k === key && c.v && weeks.includes(c.w)) {
    if (!by.has(c.v)) by.set(c.v, []);
    by.get(c.v).push(c);
  }
  if (by.size < 2) return null;
  const aisPer = [...by.values()].map((cs) => new Set(cs.map((c) => c.ai)));
  const distinct = aisPer.some((a, i) => aisPer.some((b, j) => i < j && [...a].every((x) => !b.has(x))));
  return distinct ? [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([v, cs]) => ({ v, cs })) : null;
}

/**
 * 부산과 해운대처럼 겹치는 지역에서 같은 병원이 두 번 나온다. 전국을 셀 때는
 * 같은 시·도 안에서 이름이 같으면(띄어쓰기와 괄호를 뺀 이름) 한 곳으로 센다.
 */
export function uniqPlaces(rows) {
  const seen = new Set();
  return rows.filter(({ p, r }) => {
    const k = `${r.group} ${noSpace(p.name).replace(/\([^)]*\)/g, '')}`;
    return seen.has(k) ? false : seen.add(k);
  });
}

/** 우리가 가서 보라고 하는 여섯 가지가 답에 나온 수. 적게 나온 것부터. */
export function countSaid(answers) {
  const of = answers.filter((a) => a.say);
  return { of: of.length, rows: UNSAID.map((t) => ({ ...t, n: of.filter((a) => a.say.includes(t.id)).length, near: of.filter((a) => a.near?.includes(t.id)).length })).sort((a, b) => a.n - b.n) };
}

/** 이번 주에 처음 나온 이름. 앞의 주들에는 한 번도 없던 곳이다. */
export const newNames = (r) => (r.weeks.length < 2 ? [] : r.places.filter((p) => p.named[latest(r)]?.length && Object.keys(p.named).length === 1));

export function countNation(regions) {
  const all = regions.flatMap((r) => r.answers.filter((a) => !a.empty).map((a) => ({ ...a, region: r })));
  const weeks = [...new Set(regions.flatMap((r) => r.weeks))].sort();
  const now = weeks.at(-1);
  const rankCite = weeks.map((w) => {
    const of = all.filter((a) => a.w === w && a.ai === 'naver-overview');
    return { w, cited: of.filter((a) => a.src.rank).length, of: of.length, rows: of.filter((a) => a.src.rank) };
  });
  const rankOthers = all.filter((a) => a.src.rank && a.ai !== 'naver-overview').length;
  const go = all.filter((a) => a.go);
  const places = regions.flatMap((r) => countRegion(r).places.map((p) => ({ p, r })));
  const split = (f) => uniqPlaces(places.filter(({ p, r }) => f(p, r.weeks)));
  const c = regions.map(countRegion);
  return {
    weeks, now, all, go, said: countSaid(all), rankCite, rankOthers, places,
    total: uniqPlaces(places).length,
    many: uniqPlaces(places.filter(({ p, r }) => aisOf(p, r.weeks).length >= 2)).length,
    homes: uniqPlaces(places.filter(({ p }) => p.kind === 'home')),
    praised: uniqPlaces(places.filter(({ p }) => isVisitable(p.kind) && p.claims.some((c) => c.k === 'kind' || c.k === 'clean'))),
    homeAnswers: all.filter((a) => a.region.places.some((p) => p.kind === 'home' && (p.named[a.w] || []).includes(a.ai))),
    tel: uniqPlaces(places.filter(({ p }) => p.tel)).length,
    grade: split(gradeSplit), phone: split(phoneSplit),
    before: c.reduce((s, x) => s + x.before.length, 0), stay: c.reduce((s, x) => s + x.stay.length, 0),
    publicCited: all.filter((a) => a.src.public).length,
    held: all.reduce((s, a) => s + (a.held || 0), 0),
  };
}
