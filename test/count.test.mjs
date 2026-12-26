import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveWeek, mergeWeek, aiKey, settlePhones } from '../src/lib/derive.mjs';
import { countRegion, countNation, splits, uniqPlaces, phoneSplit, gradeSplit } from '../src/lib/facts.mjs';
import { placeKind, findTwins, pathName } from '../src/lib/places.mjs';
import { sourceKind } from '../src/lib/sources.mjs';
import { dutyMinimum } from '../src/lib/official.mjs';
import { eunNeun, iGa, weekWord, howMany } from '../src/lib/words.mjs';
import { readAll } from '../src/lib/store.mjs';

const ans = (model, names, text = names.join(', '), extra = {}) => ({ model_id: model, status: 'ok', response_text: text, entities: names.map((n) => ({ id: n, slug: n, name: n })), citations: [], ...extra });
const wk = (week, responses) => ({ week_start: week, entities: [], responses });
const head = { slug: 'x', short: '엑스', name: '엑스시', group: '도', aliases: [], question: { slug: 'q', text: '엑스 요양병원 추천해 줘' }, weeks: [], answers: [], places: [] };
const G = 'google/g-1'; const C = 'anthropic/c-1'; const N = 'serpapi/naver-ai-overview';

test('둘 이상과 하나를 식별값으로 센다. 이름이 비슷해도 합치지 않는다', () => {
  const r = mergeWeek(head, deriveWeek(wk('2026-12-06', [ans(G, ['가요양병원', '나요양병원']), ans(C, ['가요양병원', '의료법인다재단나요양병원'])])));
  const c = countRegion(r);
  assert.deepEqual([c.places.length, c.many.length, c.one.length], [3, 1, 2]);
});

test('같은 회사의 모델이 바뀌어도 한 AI로 센다', () => {
  assert.equal(aiKey('anthropic/claude-haiku-5.5'), aiKey('anthropic/claude-haiku-6'));
  let r = mergeWeek(head, deriveWeek(wk('2026-12-06', [ans('anthropic/old', ['가요양병원'])])));
  r = mergeWeek(r, deriveWeek(wk('2026-12-13', [ans('anthropic/new', ['가요양병원'])])));
  assert.equal(countRegion(r).many.length, 0);
});

test('네 주만 남기고, 같은 주를 다시 넣어도 두 번 세지 않는다', () => {
  let r = head;
  for (const w of ['2026-11-22', '2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20', '2026-12-20']) r = mergeWeek(r, deriveWeek(wk(w, [ans(G, [`${w.slice(-2)}요양병원`, '가요양병원'])])));
  assert.deepEqual(r.weeks, ['2026-11-29', '2026-12-06', '2026-12-13', '2026-12-20']);
  assert.equal(r.answers.length, 4);
  assert.ok(!r.places.some((p) => p.name === '22요양병원'));
});

test('주끼리 견줄 때는 두 주에 모두 답한 AI만 쓴다', () => {
  let r = mergeWeek(head, deriveWeek(wk('2026-12-13', [ans(G, ['가요양병원']), ans(C, ['나요양병원'])])));
  r = mergeWeek(r, deriveWeek(wk('2026-12-20', [ans(G, ['가요양병원']), { model_id: C, status: 'empty', entities: [], citations: [] }])));
  const c = countRegion(r);
  assert.deepEqual([c.before.length, c.stay.length], [1, 1]); // 답이 없던 AI 때문에 "사라졌다"고 하지 않는다
});

test('빈 답, 빈 주, 빈 자료에도 멈추지 않는다', () => {
  const r = mergeWeek(head, deriveWeek({ week_start: '2026-12-20', responses: [{ model_id: G, status: 'empty' }, { model_id: C, status: 'ok', response_text: '' }] }));
  assert.equal(countRegion(r).places.length, 0);
  assert.equal(countRegion(head).places.length, 0);
  assert.equal(countNation([]).all.length, 0);
});

test('값이 갈렸다는 것은 서로 다른 AI가 다르게 적었을 때뿐이다', () => {
  const p = (cs) => ({ claims: cs.map(([ai, v]) => ({ k: 'phone', v, ai, w: 'w' })) });
  assert.equal(splits(p([['gpt', '1'], ['gpt', '2']]), 'phone', ['w']), null);
  assert.equal(splits(p([['gpt', '1'], ['claude', '1']]), 'phone', ['w']), null);
  assert.equal(splits(p([['gpt', '1'], ['claude', '2']]), 'phone', ['w']).length, 2);
});

test('겹치는 지역의 같은 병원은 전국에서 한 번만 센다', () => {
  const rows = [['부산', '가요양병원'], ['부산', '가 요양병원 (해운대구)'], ['대구', '가요양병원']].map(([group, name]) => ({ r: { group }, p: { name } }));
  assert.equal(uniqPlaces(rows).length, 2);
});

test('이름으로 종류를 나눈다', () => {
  for (const [n, k] of [['가람요양병원', 'hospital'], ['경기도립노인전문 평택병원', 'hospital'], ['행복요양원', 'home'], ['사랑실버빌', 'home'], ['리앤리의원 암요양센터', 'clinic'], ['새봄재활병원', 'clinic'], ['네이버 예약', 'unknown'], ['건강보험심사평가원 병원평가정보', 'unknown']]) assert.equal(placeKind(n), k, n);
});

test('비슷한 이름은 알리기만 한다', () => {
  const t = findTwins([{ id: '1', name: '늘봄요양병원' }, { id: '2', name: '의료법인다솔의료재단늘봄요양병원' }, { id: '3', name: '아산늘봄요양병원' }, { id: '4', name: '새봄요양병원' }], ['아산']);
  assert.deepEqual(Object.keys(t).sort(), ['1', '2', '3']);
  assert.equal(pathName('사랑요양병원 (부산 금정구)'), '사랑요양병원-부산-금정구');
});

test('출처의 갈래', () => {
  const k = (domain, type, title = '', url = `https://${domain}/`) => sourceKind({ domain, type, title, url }, ['가람요양병원']);
  assert.deepEqual([k('genrank.com'), k('hira.or.kr', 'public'), k('m.place.naver.com', 'directory'), k('blog.naver.com', 'portal'), k('v.daum.net', 'portal'), k('garam.co.kr', 'other', '가람요양병원'), k('list.kr', 'directory', '가람요양병원')], ['rank', 'public', 'map', 'blog', 'press', 'own', 'list']);
  assert.equal(k('goodhospital.or.kr', 'public'), 'list'); // or.kr이라고 모두 공공기관은 아니다
});

test('밤 당직의 아래 선(의료법 시행규칙 제39조의18)', () => {
  assert.deepEqual([80, 81, 160, 161, 300, 301].map((n) => { const d = dutyMinimum(n); return [d.nurses, d.doctors]; }), [[1, 1], [2, 1], [2, 1], [3, 1], [4, 1], [4, 2]]);
  assert.equal(dutyMinimum(0), null);
});

test('조사와 날짜', () => {
  assert.deepEqual([eunNeun('Claude'), iGa('GPT'), iGa('네이버 AI 브리핑'), weekWord('2026-12-20', true), howMany(3, '곳'), howMany(12, '곳')], ['Claude는', 'GPT가', '네이버 AI 브리핑이', '2026년 12월 20일 주', '세 곳', '12곳']);
});

// 손으로 센 값. 서비스 코드를 쓰지 않고 원자료만으로 따로 세어 맞춰 보았다(2026-12-26).
const HAND = { asan: [26, 13, 8, 10, 9], 'gg-guri': [26, 14, 5, 5, 5], 'seoul-seocho': [26, 9, 7, 6, 6] };
test('세 지역의 손으로 센 값', (t) => {
  const { regions } = readAll();
  for (const [slug, want] of Object.entries(HAND)) {
    const r = regions.find((x) => x.slug === slug);
    if (r?.weeks.at(-1) !== '2026-12-20') { t.skip('자료가 다음 주로 넘어감'); return; }
    const c = countRegion(r);
    assert.deepEqual([c.answers.length, c.places.length, c.many.length, c.before.length, c.stay.length], want, slug);
  }
});

// ── 전화번호와 등급 ──
const tel = (rows, start = head) => rows.reduce((r, [w, ...as]) => mergeWeek(r, deriveWeek(wk(w, as.map(([m, name, text]) => ans(m, [name], `- ${name}: ${text}`))))), start);
test('전화번호는 서로 다른 AI 둘이 같게 적고, 다른 번호도 다른 주인도 없을 때만 남는다', () => {
  const at = (r, n) => r.places.find((p) => p.name === n);
  const A = '가람요양병원'; const B = '나루요양병원'; const C1 = '032-111-1111'; const C2 = '032-222-2222';
  assert.equal(at(tel([['2026-12-20', [G, A, C1], [C, A, C1]]]), A).tel, C1);
  assert.equal(at(tel([['2026-12-13', [G, A, C1]], ['2026-12-20', [C, A, C1]]]), A).tel, C1); // 주가 달라도
  const one = tel([['2026-12-20', [G, A, C1]]]);
  assert.equal(at(one, A).tel, undefined); // 한 AI뿐
  assert.ok(!JSON.stringify(one).includes('111-1111')); // 자료에도 숫자를 남기지 않는다
  const two = tel([['2026-12-20', [G, A, C1], [C, A, C1], [N, A, C2]]]);
  assert.equal(at(two, A).tel, undefined);
  assert.ok(phoneSplit(at(two, A), two.weeks));
  const other = tel([['2026-12-20', [G, A, C1], [C, A, C1], [N, B, C1]]]);
  assert.equal(at(other, A).tel, undefined); // 다른 병원에도 붙은 번호
  assert.ok(!phoneSplit(at(other, A), other.weeks));
  const away = settlePhones([tel([['2026-12-20', [G, A, C1], [C, A, C1]]]), { ...tel([['2026-12-20', [G, B, C1]]]), slug: 'y' }]);
  assert.equal(at(away[0], A).tel, undefined); // 지역을 넘어서도
});
test('등급은 숫자를 남기지 않고, 같은 주에 AI끼리 달랐는지만 남긴다', () => {
  const r = tel([['2026-12-20', [G, '가람요양병원', '심평원 평가 1등급'], [C, '가람요양병원', '심평원 평가 2등급']]]);
  assert.ok(gradeSplit(r.places[0], r.weeks));
  assert.ok(!/등급/.test(JSON.stringify(r)));
});

// 자료 전체를 훑는다: 옮기면 안 되는 것이 하나라도 있으면 멈춘다
test('weeks/에 순위, 지수, 등급, 치켜세우는 말이 없다', () => {
  for (const r of readAll().regions) {
    for (const p of r.places) for (const c of p.claims) {
      assert.ok(!('v' in c) || c.k === 'beds', `${p.name} ${c.k}`);
      if (c.x) assert.ok(!/순위|지수|등급|medieus|genrank|최고|최우수|우수한|검증|신뢰|불가|\d+위(?![가-힣])|드릴게|주시면|\d{3,4}-\d{4}/i.test(`${c.x} ${c.col || ''}`), `${r.slug} ${p.name}: ${c.x}`);
    }
    for (const a of r.answers) if (a.go?.x) assert.ok(!/순위|지수|등급|medieus|genrank/i.test(a.go.x), a.go.x);
  }
});
test('실은 전화번호는 어느 두 곳에도 겹치지 않는다', () => {
  const seen = new Map();
  for (const r of readAll().regions) for (const p of r.places) if (p.tel) {
    const n = findTwins([{ id: 'a', name: p.name }, { id: 'b', name: seen.get(p.tel)?.name || '-' }], [r.short, seen.get(p.tel)?.short || '-']);
    assert.ok(!seen.has(p.tel) || n.a, `${p.tel}: ${p.name}, ${seen.get(p.tel)?.name}`);
    seen.set(p.tel, { name: p.name, short: r.short });
  }
});
