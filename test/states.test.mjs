// 비었을 때, 느릴 때, 끊겼을 때. 문구와 시간은 states.js를, 끊긴 뒤 무엇이 열리는지는 sw.js를 그대로 돌려 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import '../src/client/states.js';
import { ROOT } from '../src/lib/store.mjs';

const { SAY, SLOW, watch } = globalThis.STATES;
const at = (s) => Date.parse(`${s}T09:00Z`);

test('문구가 저마다 다르다', () => {
  const all = [SAY.slow(0), SAY.slow(2), SAY.offline(0), SAY.offline(2), SAY.back(), SAY.making(), SAY.notMade(1, true), SAY.notMade(1, false), SAY.noSave(), SAY.stale('2026-11-29', at('2026-12-27')), SAY.many(3),
    SAY.find({ hits: [], why: '' }, 'ㅁㄴ', ''), SAY.find({ hits: [1], why: 'near', of: '거제', group: '경남' }, '거제', '김해'), SAY.find({ hits: [1], why: 'up', of: '동남구' }, '동남구', '천안')];
  assert.ok(all.every(Boolean));
  assert.equal(new Set(all).size, all.length);
});

test('3초가 넘어야 느리다고 말하고, 끝나면 거둔다', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const log = [];
  const stop = watch(null, () => log.push('느림'), () => log.push('거둠'));
  t.mock.timers.tick(SLOW - 1); assert.deepEqual(log, []);
  t.mock.timers.tick(1); assert.deepEqual(log, ['느림']);
  stop(); assert.deepEqual(log, ['느림', '거둠']);
  const quick = watch(null, () => log.push('또'), () => log.push('또'));
  quick(); t.mock.timers.tick(SLOW * 2); assert.equal(log.length, 2);
});

test('갱신이 멈춘 것은 두 주가 넘어야 말한다', () => {
  assert.equal(SAY.stale('2026-12-20', at('2026-12-28')), '');
  assert.match(SAY.stale('2026-12-20', at('2027-01-06')), /12월 20일 주/);
  assert.equal(SAY.stale('', at('2027-01-06')), '');
});

test('담아 둔 수첩: 가기 전, 가는 날, 다녀온 뒤의 말과 여는 자리가 다르다', () => {
  const p = [{ name: '가람요양병원', date: '2026-12-28' }, { name: '나루요양병원', date: '2026-12-28' }];
  const r = ['2026-12-27', '2026-12-28', '2026-12-29'].map((d) => SAY.resume(p, d, false));
  assert.deepEqual(r.map((x) => x.part), ['tonight', 'visit', 'after']);
  assert.equal(new Set(r.map((x) => x.say)).size, 3);
  assert.equal(SAY.resume(p, '2026-12-29', true).part, 'sum');
  assert.equal(SAY.resume([], '2026-12-29', false), null);
});

test('새 주의 답이 들어온 지역만 알린다', () => {
  assert.equal(SAY.news({ w: '2026-12-20' }, { week: '2026-12-20', name: '구리', names: 2 }), '');
  assert.match(SAY.news({ w: '2026-12-20' }, { week: '2026-12-27', name: '구리', names: 2 }), /구리에 12월 27일 주.*2곳/);
  assert.doesNotMatch(SAY.news({ w: '2026-12-20' }, { week: '2026-12-27', name: '구리', names: 0 }), /이름/);
});

/** sw.js를 가짜 저장소와 가짜 인터넷으로 돌린다 */
function worker(net) {
  const stores = new Map(); const on = {};
  const key = (r) => new URL(typeof r === 'string' ? r : r.url, 'https://e.org').pathname;
  const store = (n) => stores.get(n) || stores.set(n, new Map()).get(n);
  const cache = (n) => ({ match: async (r) => store(n).get(key(r)), put: async (r, v) => { store(n).set(key(r), v); }, addAll: async (us) => { for (const u of us) store(n).set(key(u), `담김 ${key(u)}`); }, add: async (u) => { store(n).set(key(u), `담김 ${key(u)}`); } });
  const caches = { open: async (n) => cache(n), keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n), match: async (r) => { for (const n of stores.keys()) { const v = store(n).get(key(r)); if (v) return v; } } };
  const self = { addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {}, clients: { claim() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src/client/sw.js'), 'utf8').replace('__BASE__', '/s').replace('__VERSION__', 'v1'), { self, caches, location: { origin: 'https://e.org' }, URL, Response: { error: () => '오류' }, fetch: (r) => net(key(r)), setTimeout: (f, ms) => setTimeout(f, ms / 100), Promise, Error, console });
  const fire = async (k, ev) => { const jobs = []; let out; on[k]({ ...ev, waitUntil: (p) => jobs.push(p), respondWith: (p) => { out = p; } }); const r = await out; await Promise.allSettled(jobs); return r; };
  return { install: () => fire('install', {}), open: (p) => fire('fetch', { request: { url: `https://e.org${p}`, method: 'GET', mode: 'navigate' } }), keep: (us) => fire('message', { data: { keep: us } }) };
}
const page = (s) => ({ ok: true, text: s, clone() { return this; } });

test('끊기면: 담아 둔 수첩과 열어 본 화면은 열리고, 처음 보는 화면은 받아 두지 않았다고 말한다', async () => {
  let up = true;
  const w = worker(async (p) => { if (!up) throw new Error('끊김'); return page(p); });
  await w.install(); await w.open('/s/r/x/'); await w.keep(['/s/r/y/가람/']);
  up = false;
  assert.equal(await w.open('/s/notebook/'), '담김 /s/notebook/');
  assert.equal((await w.open('/s/r/x/')).text, '/s/r/x/');
  assert.equal(await w.open(`/s/r/y/${encodeURIComponent('가람')}/`).then(Boolean), true);
  assert.equal(await w.open('/s/r/new/'), '담김 /s/offline.html');
});

test('느리면: 수첩은 기다리지 않고, 열어 본 화면은 잠시 기다렸다 받아 둔 것을 보인다', async () => {
  let slow = false;
  const w = worker((p) => (slow ? new Promise((ok) => { setTimeout(() => ok(page(`새 ${p}`)), 200); }) : Promise.resolve(page(p))));
  await w.install(); await w.open('/s/r/x/');
  slow = true;
  assert.equal(await w.open('/s/notebook/'), '담김 /s/notebook/');
  assert.equal((await w.open('/s/r/x/')).text, '/s/r/x/');
});
