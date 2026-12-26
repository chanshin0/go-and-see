import test from 'node:test';
import assert from 'node:assert/strict';
import { fragments, claimsFrom, gradesIn, adviceToGo, phonesIn, quotable, plainCol } from '../src/lib/claims.mjs';
import { cleanLine, squash, safeUrl, escapeHtml, excerptAround } from '../src/lib/text.mjs';

const E = [{ id: 'a', name: '가람요양병원' }, { id: 'b', name: '의료법인나루의료재단나루요양병원' }, { id: 'c', name: '친절요양병원' }];
const read = (t) => fragments(t, E).flatMap((f) => claimsFrom(f).claims.map((c) => ({ id: f.id, ...c })));

test('목록: 들여 쓴 줄은 그 병원의 말이고, 목록이 끝난 뒤의 문단은 아니다', () => {
  const c = read('- **가람요양병원**\n  * 재활치료실을 운영합니다.\n\n투석이 되는 곳이 많습니다.\n- 나루요양병원: 혈액투석을 합니다.');
  assert.deepEqual(c.map((x) => [x.id, x.k]), [['a', 'rehab'], ['b', 'dialysis']]);
});

test('제목 아래 문단은 다음 제목까지 그 병원의 말이다', () => {
  const c = read('### 1. 가람요양병원\n* **특징:** 쾌적한 시설을 갖췄습니다.\n### 고를 때 볼 점\n* 재활치료 횟수가 중심입니다.');
  assert.deepEqual(c.map((x) => [x.id, x.k, x.x]), [['a', 'clean', '쾌적한 시설을 갖췄습니다.']]);
});

test('표: 칸 이름을 함께 읽는다', () => {
  const c = read('| 병원명 | 심평원 평가 등급 | 특징 |\n|---|---|---|\n| 가람요양병원 | 2등급 | 병상 120개 |\n| 나루요양병원 | - | 24시간 간병 |');
  assert.deepEqual(c.map((x) => [x.id, x.k, x.v]), [['a', 'grade', '2'], ['a', 'beds', '120'], ['b', 'night', undefined], ['b', 'care', undefined]]);
  assert.equal(c[0].x, undefined); // 등급은 견주는 데만 쓰고 옮기지 않는다
});

test('두 병원을 한 문장에서 말하면 누구 말인지 몰라 버린다', () => {
  assert.deepEqual(read('가람요양병원과 나루요양병원은 모두 평가 1등급입니다.'), []);
});

test('목록에 없는 병원이 끼면 버린다', () => {
  assert.deepEqual(read('- 가람요양병원 옆의 다솜요양병원은 혈액투석을 합니다.'), []);
});

test('평가 등급: 인력 등급, 여부, 범위는 평가 등급이 아니다', () => {
  assert.deepEqual(gradesIn('심평원 적정성 평가는 3등급이지만, 의사 인력과 간호 인력은 각각 1등급입니다.'), ['3']);
  assert.deepEqual(gradesIn('적정성 평가 1등급 여부를 확인하세요'), []);
  assert.deepEqual(gradesIn('평가 등급(1~5등급)'), []);
  assert.deepEqual(gradesIn('평가 3개 항목에서 1등급을 받았습니다'), []);
  assert.deepEqual(gradesIn('장기요양 2등급이면 평가에 따라'), []);
});

test('이름과 다른 낱말 속의 글자를 말로 읽지 않는다', () => {
  assert.deepEqual(read('- 친절요양병원: 적정성 평가를 받았습니다.'), []); // 친절(이름), 정성(적정성)
});

test('나쁜 평은 옮기지 않고 뺀 수만 센다', () => {
  const r = claimsFrom({ text: '재활은 좋지만 간병 불만 후기가 있습니다.' });
  assert.deepEqual(r, { claims: [], withheld: true });
});

test('조언은 병원에 대한 말이 아니다', () => {
  assert.deepEqual(claimsFrom({ text: '재활치료 횟수를 전화로 물어보세요.' }).claims, []);
});

test('전화번호: 팩스, 010, 심평원 대표번호는 뺀다', () => {
  const v = (text) => claimsFrom({ text }).claims.filter((c) => c.k === 'phone').map((c) => c.v);
  assert.deepEqual(v('전화 031-123-4567, 팩스 031-123-4568'), ['031-123-4567']);
  assert.deepEqual(v('02) 555-1234'), ['02-555-1234']);
  assert.deepEqual(v('010-1234-5678'), []);
  assert.deepEqual(v('심평원 1644-2000'), []);
});

test('직접 가 보라는 말만 센다', () => {
  assert.ok(adviceToGo('* 직접 방문하여 병실 냄새를 살펴보시는 것을 권장합니다.'));
  assert.ok(adviceToGo('가능하면 병동을 직접 둘러보세요.'));
  assert.equal(adviceToGo('방문하기 편한 위치입니다. 방문 전에 전화로 문의하세요.'), null);
  assert.equal(adviceToGo('방문요양 서비스도 있습니다.'), null);
  assert.equal(adviceToGo('직접 방문하기 어렵다면 출장 상담을 문의해 보세요.'), null);
});

test('원문에 없는 글자를 만들지 않는다', () => {
  const raw = '**가람요양병원**은 [재활치료실](https://example.com/a)을 운영하고 24시간 간호를 합니다.[1, 2] ([hira.or.kr](https://www.hira.or.kr/x?utm_source=openai))';
  for (const f of fragments(raw, E)) for (const c of claimsFrom(f).claims) assert.ok(squash(raw.replace(/\(https?:[^)]*\)/g, '')).includes(squash(c.x)), c.x);
  assert.deepEqual(cleanLine(raw).urls, ['https://example.com/a', 'https://www.hira.or.kr/x']);
});

test('자른 곳은 표시한다', () => {
  const t = `${'가나다 '.repeat(20)}재활치료 ${'라마바 '.repeat(20)}`;
  const i = t.indexOf('재활');
  const r = excerptAround(t, i, i + 4);
  assert.ok(r.head && r.tail && r.x.includes('재활치료') && r.x.length <= 90 && t.includes(r.x));
});

test('답 속의 글과 주소를 믿지 않는다', () => {
  assert.equal(escapeHtml('<img src=x onerror="a()">\'&'), '&lt;img src=x onerror=&quot;a()&quot;&gt;&#39;&amp;');
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('https://a:b@example.com'), null);
  assert.equal(safeUrl('말이 안 되는 주소'), null);
});

const E2 = [{ id: 'a', name: '서부노인전문병원' }, { id: 'b', name: '새봄요양병원' }];
const phones = (t) => fragments(t, E2).flatMap((f) => claimsFrom(f).claims.filter((c) => c.k === 'phone').map((c) => [f.id, c.v]));
test('전화번호: 한 줄에 번호가 둘이면 누구 것인지 몰라 버린다', () => {
  assert.deepEqual(phones('서부노인전문병원(와룡로, 053-111-7575) 또는 해솔노인전문병원(053-222-1212)을 먼저 문의해 보세요.'), []);
  assert.deepEqual(phones('- 동구 쪽: 새봄요양병원 — 가오동, 042-111-2200 / 시립제2노인전문병원 — 하소동, 042-222-9633'), []);
  assert.deepEqual(phones('- 새봄요양병원: 042-111-2200 … 042-222-9633.'), []);
  assert.deepEqual(phones('- 새봄요양병원: 042-111-2200'), [['b', '042-111-2200']]);
  assert.deepEqual(phonesIn('02-1833-1234'), ['1833-1234']);
});

test('묻는 사람에게 하는 말, 순위, 등급, 치켜세움, 되지 않는다는 단정은 옮기지 않는다', () => {
  for (const t of ['재활이 필요한지 알려주시면 더 좁혀 드릴게요.', '투석이 되는 곳만 추려 드릴 수 있습니다.', '재활치료를 원하시면 이곳이 맞습니다.', 'GenRank 순위에서 재활로 자주 나옵니다.', 'MEDIEUS 지수 82.1점, 재활 중심', '재활치료 1위 병원입니다.',
    '평가 1등급이며 재활치료를 합니다.', '최고 수준의 재활치료를 합니다.', '최우수 재활 병원입니다.', '재활 능력이 검증되었습니다.', '재활치료의 신뢰도가 높습니다.', '재활실은 있으나 주차 불가능', '투석실이 없습니다.', '재활치료 후기가 많습니다.',
    '재활이 중요하면 — 새봄요양병원', '재활 중심: 새봄요양병원']) {
    assert.deepEqual(claimsFrom({ text: t }).claims.filter((c) => c.x), [], t);
  }
  assert.ok(quotable('재활치료실과 인공신장실을 운영합니다.'));
  assert.equal(plainCol('평가 등급'), '');
  assert.equal(plainCol('주요 특징'), '주요 특징');
});

test('쾌적하다는 말: 자연환경이나 동네 이야기는 세지 않는다', () => {
  const k = (text) => claimsFrom({ text }).claims.map((c) => c.k);
  assert.ok(k('쾌적한 시설을 갖추고 있습니다.').includes('clean'));
  assert.ok(!k('쾌적한 자연환경 속에 자리하고 있습니다.').includes('clean'));
  assert.ok(!k('공원이 가까워 주변 환경이 쾌적합니다.').includes('clean'));
});

test('직접 가 보라: 전화로도 된다는 말, 누리집, 다니기 편한 위치는 세지 않는다', () => {
  for (const t of ['직접 방문하거나 전화로 문의하세요.', '심평원 홈페이지에서 등급을 직접 조회해 보세요.', '보호자가 자주 방문하기 좋은 위치인지 살펴보세요.', '방문 전 해당 병원에 직접 확인하는 것이 좋습니다.', '직접 방문 상담', '직접 상담해 비교하는 것이 안전합니다.']) assert.equal(adviceToGo(t), null, t);
  for (const t of ['두세 곳을 직접 방문해 병실과 식사를 비교해 보세요.', '병실 분위기를 눈으로 확인하는 것이 좋습니다.', '가능하면 병실과 간병 환경도 직접 보시는 게 좋습니다.']) assert.ok(adviceToGo(t), t);
  assert.deepEqual(adviceToGo('새봄요양병원과 비교 방문해 보세요.'), { hide: 1 }); // 세되 옮기지 않는다
});
