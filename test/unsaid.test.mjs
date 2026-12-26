import test from 'node:test';
import assert from 'node:assert/strict';
import { saidIn, UNSAID } from '../src/lib/unsaid.mjs';
import { countSaid, newNames } from '../src/lib/facts.mjs';
import { deriveWeek } from '../src/lib/derive.mjs';
import { readAll } from '../src/lib/store.mjs';

test('나온 것: 그 말이 한 번이라도 있으면 센다', () => {
  for (const [id, ts] of Object.entries({
    bell: ['직접 방문해 간호사 호출 대응을 보세요.', '호출벨을 누르면 얼마 만에 오는지 보세요.', '야간 호출 대응이 호평을 받았습니다.'],
    voice: ['어르신을 어떻게 부르는지 들어 보세요.', '직원의 말투와 호칭을 살펴보세요.', '반말을 하는지 보세요.', '이름을 불러 주는지 보세요.'],
    bed: ['낮 시간 동안 환자들이 침대에만 있는지 확인하세요.', '하루 종일 침상에 누워만 있는 곳은 피하세요.', '어르신들의 활동 모습을 둘러보세요.'],
    meal: ['가능하면 식사 시간에 방문해 보세요.', '식사 시간이나 프로그램 시간에 맞춰 방문하세요.', '배식 방식을 물어보세요.', '식사 도움을 받는지 보세요.'],
    smell: ['병실 청결도, 냄새를 보세요.'],
    night: ['야간 간호 인력이 몇 명인지 물어보세요.', '24시간 의료진 상주', '당직 의사가 있는지', '간호사와 의사가 밤에도 있는지'],
  })) for (const t of ts) assert.ok(saidIn(t).say.includes(id), `${id}: ${t}`);
});

test('나오지 않은 것: 비슷한 말은 따로 세고, 낱말만 같은 것은 세지 않는다', () => {
  for (const [id, t, near] of [
    ['bell', '화장실의 호출 벨 위치를 확인해 보세요.', true], ['bell', '벨라지오요양병원', false],
    ['voice', '직원들의 태도를 살펴보세요.', true], ['voice', '의료진이 친절합니다.', true], ['voice', '친절요양병원', false], ['voice', '병원 이름으로 검색하세요.', false],
    ['bed', '재활치료와 한방치료를 합니다.', false], ['bed', '평일 낮 시간에는 쉬는 시간이 있습니다.', false],
    ['meal', '평일 점심시간은 12:30부터입니다.', false], ['meal', '점심시간에는 방문을 피하는 편이 좋아요.', false], ['meal', '식단이 좋다는 평이 있습니다.', true],
    ['night', '24시간 운영', true], ['night', '야간 응급상황 때 전원 절차', true], ['night', '주야간보호센터', false],
  ]) { const s = saidIn(t); assert.ok(!s.say.includes(id), `${id}: ${t}`); assert.equal(s.near.includes(id), near, `${id}: ${t}`); }
});

test('답 하나에 여러 번 나와도 한 개이고, 표시만 남기고 원문은 남기지 않는다', () => {
  const raw = { week_start: '2026-12-20', question: { slug: 's--x', text: '' }, responses: [
    { model_id: 'openai/g', status: 'ok', response_text: '냄새를 보세요.\n냄새가 중요합니다.\n당직 의사가 있는지 물으세요.', entities: [], citations: [] },
    { model_id: 'google/g', status: 'ok', response_text: '추천해 드립니다.', entities: [], citations: [] }] };
  const { answers } = deriveWeek(raw);
  assert.deepEqual(answers[0].say, ['smell', 'night']);
  assert.ok(!JSON.stringify(answers).includes('중요합니다'));
  const S = countSaid(answers);
  assert.equal(S.of, 2);
  assert.deepEqual(S.rows.map((r) => [r.id, r.n]).filter(([, n]) => n), [['smell', 1], ['night', 1]]);
  assert.ok(S.rows.every((r, i) => !i || S.rows[i - 1].n <= r.n));
});

test('저장한 자료의 모든 답에 표시가 있다', () => {
  const ids = UNSAID.map((x) => x.id);
  for (const r of readAll().regions) for (const a of r.answers) if (!a.empty) assert.ok(Array.isArray(a.say) && a.say.every((x) => ids.includes(x)), `${r.slug} ${a.w} ${a.ai}`);
});

test('이번 주에 처음 나온 이름만 새 이름이다', () => {
  const p = (named) => ({ named });
  const r = { weeks: ['2026-12-13', '2026-12-20'], places: [p({ '2026-12-20': ['gpt'] }), p({ '2026-12-13': ['gpt'] }), p({ '2026-12-13': ['gpt'], '2026-12-20': ['gpt'] })] };
  assert.deepEqual(newNames(r), [r.places[0]]);
  assert.deepEqual(newNames({ ...r, weeks: ['2026-12-20'] }), []); // 견줄 앞 주가 없으면 말하지 않는다
});
