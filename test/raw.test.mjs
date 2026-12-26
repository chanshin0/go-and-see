// 받아 둔 응답 원문이 있으면, 옮긴 말이 모두 원문에 있는지와 이름 수가 API가 센 값과 같은지 본다.
// 원문은 네 주치가 다 있을 수도(만드는 기기), 새 주 하나뿐일 수도(매주 갱신), 몇 지역만 있을 수도, 없을 수도 있다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readAll } from '../src/lib/store.mjs';
import { aiKey, deriveWeek, mergeWeek } from '../src/lib/derive.mjs';
import { cleanLine, squash } from '../src/lib/text.mjs';

/** 원문이 있는 답만 견준다. 견준 개수를 돌려준다. */
export function checkQuotes(regions, raw) {
  let n = 0;
  const text = (slug, w, ai) => {
    const r = raw.get(`${slug} ${w}`)?.responses.find((x) => aiKey(x.model_id) === ai);
    return r?.response_text && squash(r.response_text.split('\n').map((l) => cleanLine(l).text).join('\n'));
  };
  for (const r of regions) {
    const same = (t, x, who) => { assert.ok(t.includes(squash(x)), `${r.slug} ${who}: ${x}`); n += 1; };
    for (const p of r.places) {
      for (const c of p.claims) if (c.x) {
        const t = text(r.slug, c.w, c.ai);
        if (!t) continue;
        same(t, c.x, p.name);
        if (c.v) assert.ok(t.replace(/\D/g, '').includes(c.v), `${p.name}: ${c.v}`);
      }
      // 실은 전화번호는, 그 번호를 적은 답의 원문에 있어야 한다
      if (p.tel) for (const c of p.claims.filter((x) => x.k === 'phone')) {
        const t = text(r.slug, c.w, c.ai);
        if (t) { assert.ok(t.replace(/\D/g, '').includes(p.tel.replace(/\D/g, '')), `${p.name}: ${p.tel}`); n += 1; }
      }
    }
    for (const a of r.answers) if (a.go?.x) { const t = text(r.slug, a.w, a.ai); if (t) same(t, a.go.x, a.ai); }
  }
  return n;
}

/** API의 cells_4w는 그 주까지 네 주를 센 값이라 새 주 원문 하나로도 견줄 수 있다. 네 주가 이어진 지역만 본다. */
export function checkCounts(regions, raw) {
  let n = 0;
  for (const r of regions) {
    const d = raw.get(`${r.slug} ${r.weeks.at(-1)}`);
    const straight = r.weeks.length === 4 && r.weeks.every((w, i) => !i || Date.parse(w) - Date.parse(r.weeks[i - 1]) === 7 * 864e5);
    if (!d?.cells_4w || !straight) continue;
    const api = d.cells_4w.cells.reduce((s, c) => s + c.mentions, 0);
    const ours = r.places.reduce((s, p) => s + Object.values(p.named).reduce((x, a) => x + a.length, 0), 0);
    assert.equal(ours, api, r.slug);
    n += 1;
  }
  return n;
}

const dir = path.join(ROOT, '.cache/raw');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^r-.*\.json$/.test(f)) : [];
const raw = new Map();
for (const f of files) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  raw.set(`${d.question.slug.split('--')[1]} ${d.week_start}`, d);
}
const { regions } = readAll();
const lastRaw = [...raw.values()].filter((d) => regions.some((r) => r.slug === d.question.slug.split('--')[1] && r.weeks.at(-1) === d.week_start));

test('옮긴 말, 전화번호, 가 보라는 말이 모두 그 답의 원문에 있다', (t) => {
  if (!raw.size) return t.skip('원문 없음');
  t.diagnostic(`견준 것 ${checkQuotes(regions, raw)}개, 원문 ${raw.size}개`);
});

test('네 주 동안 이름이 나온 횟수가 API의 cells_4w와 같다', (t) => {
  if (!lastRaw.length) return t.skip('가장 새 주의 원문 없음');
  t.diagnostic(`견준 지역 ${checkCounts(regions, raw)}곳, 가장 새 주의 원문 ${lastRaw.length}개`);
});

// ── 원문이 어떤 꼴로 있어도 위의 검사가 서고, 틀린 것은 잡는다 ──
const W = ['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27'];
const answer = (slug, w, i) => ({ week_start: w, question: { slug: `services-care-senior--${slug}`, text: '' }, responses: [{ model_id: 'google/g', status: 'ok', citations: [], entities: [{ id: 'a', slug: 'a', name: '가람요양병원' }], response_text: '- 가람요양병원: 물리치료실이 있습니다. 전화 031-123-4567\n\n병동을 직접 둘러보세요.' }], cells_4w: { cells: [{ mentions: i + 1 }] } });
const made = ['x', 'y'].map((slug) => W.reduce((r, w, i) => mergeWeek(r, deriveWeek(answer(slug, w, i))), { slug, short: slug, weeks: [], answers: [], places: [] }));
const raws = (slugs, weeks) => new Map(slugs.flatMap((s) => weeks.map((w) => [`${s} ${w}`, answer(s, w, W.indexOf(w))])));

test('새 주 하나의 원문만 있어도 견준다', () => {
  assert.ok(checkQuotes(made, raws(['x', 'y'], [W[3]])) > 0);
  assert.equal(checkCounts(made, raws(['x', 'y'], [W[3]])), 2);
});
test('일부 지역의 원문만 있으면 있는 곳만 견준다', () => {
  assert.equal(checkCounts(made, raws(['y'], [W[3]])), 1);
  assert.ok(checkQuotes(made, raws(['y'], [W[3]])) > 0);
});
test('지난주를 건너뛴 지역은 네 주 합을 견주지 않는다', () => {
  const gap = [W[0], W[1], W[3]].reduce((r, w, i) => mergeWeek(r, deriveWeek(answer('x', w, i))), { slug: 'x', short: 'x', weeks: ['2026-11-29'], answers: [], places: [] });
  assert.equal(checkCounts([gap], raws(['x'], [W[3]])), 0);
});
test('원문에 없는 말과 어긋난 수는 잡는다', () => {
  const bad = structuredClone(made); bad[0].places[0].claims.find((c) => c.x).x = '없는 말입니다.';
  assert.throws(() => checkQuotes(bad, raws(['x'], [W[0], W[3]])));
  const off = raws(['x'], [W[3]]); off.get(`x ${W[3]}`).cells_4w.cells[0].mentions = 99;
  assert.throws(() => checkCounts(made, off));
});
