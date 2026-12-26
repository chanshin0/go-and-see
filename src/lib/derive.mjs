import crypto from 'node:crypto';
import { fragments, claimsFrom, adviceToGo, plainCol } from './claims.mjs';
import { placeKind, core } from './places.mjs';
import { sourceKind } from './sources.mjs';
import { safeUrl } from './text.mjs';
import { saidIn } from './unsaid.mjs';

/** 화면에 쓰는 AI 이름. 같은 회사의 모델 판이 바뀌어도 한 AI로 센다. */
export const AIS = {
  claude: 'Claude',
  gemini: 'Gemini',
  gpt: 'ChatGPT',
  'google-overview': '구글 AI 개요',
  'google-mode': '구글 AI 모드',
  'naver-overview': '네이버 AI 브리핑',
  'naver-tab': '네이버 AI 탭',
  copilot: '빙 코파일럿',
};
export function aiKey(modelId) {
  const m = String(modelId);
  if (m.startsWith('anthropic/')) return 'claude';
  if (m.startsWith('google/')) return 'gemini';
  if (m.startsWith('openai/')) return 'gpt';
  if (m.endsWith('google-ai-overview')) return 'google-overview';
  if (m.endsWith('google-ai-mode')) return 'google-mode';
  if (m.endsWith('naver-ai-overview')) return 'naver-overview';
  if (m.endsWith('naver-ai-mode')) return 'naver-tab';
  if (m.includes('copilot')) return 'copilot';
  return m; // 새 AI가 들어오면 식별값 그대로 보인다
}

const LINKS_PER_ANSWER = 3;
/** 확인되지 않은 전화번호는 숫자 대신 이 표로만 남긴다. 다른 AI가 같은 번호를 적었는지만 견줄 수 있다. */
const tag = (v) => crypto.createHash('sha256').update(`tel ${v}`).digest('hex').slice(0, 10);

/** API 응답 하나(한 지역, 한 주)를 화면을 짓는 데 필요한 작은 기록으로 줄인다. 원문 전체는 남기지 않는다. */
export function deriveWeek(raw) {
  const week = raw.week_start;
  const answers = [];
  const places = new Map();
  const names = (raw.entities || []).map((e) => e.name);
  const seen = new Set();
  const grades = new Map(); // 병원 → 등급 → 그렇게 적은 AI. 갈렸는지만 보고 버린다.
  for (const r of raw.responses || []) {
    const ai = aiKey(r.model_id);
    if (seen.has(ai)) continue; // 한 주에 한 AI의 답은 하나만 센다
    seen.add(ai);
    if (r.status !== 'ok' || !r.response_text) {
      answers.push({ w: week, ai, empty: 1 });
      continue;
    }
    const src = {};
    const links = [];
    const counted = new Set();
    for (const c of r.citations || []) {
      const kind = sourceKind(c, names);
      const key = `${kind} ${c.domain}`;
      if (!counted.has(key)) src[kind] = (src[kind] || 0) + 1; // 같은 사이트는 한 답에서 한 번만
      const u = safeUrl(c.url);
      if (u && !counted.has(key) && u.length < 300) links.push({ k: kind, d: c.domain, u });
      counted.add(key);
    }
    const order = ['public', 'rank', 'own', 'press', 'blog', 'list', 'map'];
    links.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
    const go = adviceToGo(r.response_text);
    let held = 0;
    for (const e of r.entities || []) {
      if (!places.has(e.id)) places.set(e.id, { id: e.id, slug: e.slug, name: e.name, kind: placeKind(e.name), named: { [week]: [] }, claims: [] });
      const n = places.get(e.id).named[week];
      if (!n.includes(ai)) n.push(ai);
    }
    for (const f of fragments(r.response_text, r.entities || [])) {
      const { claims, withheld } = claimsFrom(f);
      if (withheld) { held += 1; continue; }
      const p = places.get(f.id);
      const hira = [...new Set(f.urls.filter((u) => /(^|\.)hira\.or\.kr$/.test(new URL(u).hostname) && /ykiho=/.test(u)))];
      const official = f.solo && hira.length === 1 ? hira[0] : null; // 한 줄에 한 병원, 링크 하나일 때만
      for (const c of claims) {
        if (c.k === 'grade') {
          const g = grades.get(p.id) || grades.set(p.id, new Map()).get(p.id);
          (g.get(c.v) || g.set(c.v, new Set()).get(c.v)).add(ai);
          delete c.v;
        }
        if (c.k === 'phone') c.n = tag(c.v);
        if (p.claims.some((x) => x.ai === ai && x.k === c.k && x.v === c.v && x.n === c.n)) continue;
        p.claims.push({ w: week, ai, ...c, ...(c.x && plainCol(f.col) ? { col: f.col } : {}), ...(official ? { u: official } : {}) });
      }
    }
    const { say, near } = saidIn(r.response_text);
    answers.push({ w: week, ai, n: (r.entities || []).length, say, ...(near.length ? { near } : {}), src, links: links.slice(0, LINKS_PER_ANSWER), ...(go ? { go } : {}), ...(held ? { held } : {}) });
  }
  for (const [id, by] of grades) {
    // 한 AI가 두 등급을 적은 것은 세지 않는다. 서로 다른 AI가 다르게 적었을 때만이다.
    const sets = [...by.values()];
    if (sets.some((a, i) => sets.some((b, j) => i < j && [...a].every((x) => !b.has(x))))) places.get(id).claims.push({ w: week, k: 'gradeSplit' });
  }
  return { week, answers, places: [...places.values()] };
}

/** 새 주 기록을 더하고 네 주만 남긴다. */
export function mergeWeek(region, part, keep = 4) {
  const weeks = [...new Set([...(region.weeks || []), part.week])].sort().slice(-keep);
  const inWindow = (w) => weeks.includes(w);
  const answers = [...(region.answers || []).filter((a) => a.w !== part.week), ...part.answers].filter((a) => inWindow(a.w));
  const byId = new Map();
  for (const p of region.places || []) {
    const named = Object.fromEntries(Object.entries(p.named).filter(([w]) => inWindow(w) && w !== part.week));
    byId.set(p.id, { ...p, named, claims: p.claims.filter((c) => inWindow(c.w) && c.w !== part.week) });
  }
  if (inWindow(part.week)) {
    for (const p of part.places) {
      const old = byId.get(p.id);
      if (!old) byId.set(p.id, p);
      else byId.set(p.id, { ...old, ...(p.tel ? { tel: p.tel } : {}), name: p.name, slug: p.slug, kind: p.kind, named: { ...old.named, ...p.named }, claims: [...old.claims, ...p.claims] });
    }
  }
  const places = [...byId.values()].filter((p) => Object.keys(p.named).length)
    .sort((a, b) => a.name.localeCompare(b.name, 'ko') || a.id.localeCompare(b.id));
  settlePhones([{ ...region, places }]);
  answers.sort((a, b) => a.w.localeCompare(b.w) || a.ai.localeCompare(b.ai));
  return { ...region, weeks, answers, places };
}

/**
 * 전화번호를 그 병원 것으로 믿을 수 있을 때만 남긴다(place.tel).
 *  - 서로 다른 AI 둘 이상이 같은 번호를 적었고
 *  - 어느 AI도 이 병원에 다른 번호를 적지 않았고
 *  - 그 번호가 이름이 다른 병원에 붙은 적이 없을 때
 * 나머지는 숫자를 버리고 표(n)만 둔다. 여러 지역을 함께 넘기면 지역을 넘어서도 견준다.
 */
export function settlePhones(regions) {
  const owners = new Map();
  for (const r of regions) for (const p of r.places) for (const c of p.claims) if (c.k === 'phone') {
    (owners.get(c.n) || owners.set(c.n, new Set()).get(c.n)).add(core(p.name, [r.short]));
  }
  for (const r of regions) for (const p of r.places) {
    const cs = p.claims.filter((c) => c.k === 'phone');
    const known = new Map([...(p.tel ? [[tag(p.tel), p.tel]] : []), ...cs.filter((c) => c.v).map((c) => [c.n, c.v])]);
    const ns = [...new Set(cs.map((c) => c.n))];
    const sure = ns.length === 1 && owners.get(ns[0]).size === 1 && new Set(cs.map((c) => c.ai)).size >= 2;
    delete p.tel;
    if (sure && known.has(ns[0])) p.tel = known.get(ns[0]);
    for (const c of cs) { delete c.v; if (owners.get(c.n).size > 1) c.d = 1; else delete c.d; } // d: 다른 병원에도 붙은 번호
  }
  // 같은 심평원 주소가 이름이 다른 두 곳에 붙었으면 둘 다 버린다
  const ids = new Map();
  const yk = (c) => new URL(c.u).searchParams.get('ykiho');
  for (const r of regions) for (const p of r.places) for (const c of p.claims) if (c.u) (ids.get(yk(c)) || ids.set(yk(c), new Set()).get(yk(c))).add(core(p.name, [r.short]));
  for (const r of regions) for (const p of r.places) for (const c of p.claims) if (c.u && ids.get(yk(c)).size > 1) delete c.u;
  return regions;
}
