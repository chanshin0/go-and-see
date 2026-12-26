import { AIS } from './derive.mjs';
import { aisOf, latest, splits, gradeSplit, phoneSplit } from './facts.mjs';
import { FROM_CLAIM } from './questions.mjs';

const ORDER = ['kind', 'clean', 'night', 'care', 'rehab', 'dialysis', 'dementia', 'cancer', 'skin', 'meal', 'room', 'beds', 'visit', 'staff', 'hospice', 'cert', 'korean'];
const MAX = 6; // 한 장에 싣는 AI의 말. 더 많으면 가서 다 볼 수 없다.
export const aiName = (k) => AIS[k] || k;

/** 한 병원의 수첩 한 장에 들어갈 것. AI가 한 말마다 가장 최근 것 하나, 병상 수가 갈리면 갈린 것 모두. */
export function leafOf(place, region) {
  const out = [];
  for (const k of ORDER) {
    const cs = place.claims.filter((c) => c.k === k && c.x).sort((a, b) => b.w.localeCompare(a.w) || a.ai.localeCompare(b.ai));
    if (!cs.length) continue;
    const s = k === 'beds' ? splits(place, k, region.weeks) : null;
    // 갈린 값은 값마다 하나씩, 아니면 내용이 가장 긴(앞뒤가 보이는) 최근 말 하나
    const quotes = s ? s.map((x) => x.cs.sort((a, b) => b.w.localeCompare(a.w))[0])
      : [cs.filter((c) => c.w === cs[0].w).sort((a, b) => b.x.length - a.x.length)[0]];
    out.push({ k, quotes, split: Boolean(s), said: new Set(cs.map((c) => c.ai)).size, q: FROM_CLAIM[k] });
  }
  // 같은 문장에서 여러 물음이 나오면 문장은 한 번만 싣는다
  const seen = new Set();
  const items = out.slice(0, MAX).map((it) => {
    const key = it.split ? null : `${it.quotes[0].ai} ${it.quotes[0].w} ${it.quotes[0].x}`;
    const again = key !== null && seen.has(key);
    if (key) seen.add(key);
    return { ...it, again };
  });
  return {
    items: groupSame(items),
    tel: place.tel || null,
    // 등급은 숫자를 옮기지 않는다. AI가 적었다는 것과 볼 곳만 알린다.
    graded: place.claims.some((c) => c.k === 'grade'),
    gradeSplit: gradeSplit(place, region.weeks), phoneSplit: phoneSplit(place, region.weeks),
    ais: aisOf(place, region.weeks), now: place.named[latest(region)] || [],
    hira: hiraLink(place),
  };
}

/** AI가 이 병원의 출처로 단 심평원 주소. 답마다 가리키는 기관이 다르면 쓰지 않는다. */
function hiraLink(place) {
  const us = place.claims.filter((c) => c.u).map((c) => new URL(c.u));
  const ids = new Set(us.map((u) => u.searchParams.get('ykiho')));
  return ids.size === 1 ? `https://www.hira.or.kr/ra/hosp/hospInfoAjax.do?ykiho=${encodeURIComponent([...ids][0])}` : null;
}

/** 되풀이된 문장의 물음을 그 문장 바로 뒤로 모은다. */
function groupSame(items) {
  const key = (i) => `${i.quotes[0].ai} ${i.quotes[0].w} ${i.quotes[0].x}`;
  return items.filter((i) => !i.again).flatMap((i) => [i, ...(i.split ? [] : items.filter((j) => j.again && key(j) === key(i)))]);
}
