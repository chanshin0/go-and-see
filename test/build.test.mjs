import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, writeRegion, writeMeta, readAll } from '../src/lib/store.mjs';
import { deriveWeek, mergeWeek } from '../src/lib/derive.mjs';
import { client, refresh } from '../scripts/refresh.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gas-'));
const build = (data, out) => execFileSync('node', ['src/build.mjs'], { cwd: ROOT, env: { ...process.env, DATA_DIR: data, OUT_DIR: out, OG: 'off', SITE_URL: 'https://example.org/sub/path', GENRANK_API_KEY: 'grk_FAKE_FOR_TEST' }, encoding: 'utf8' });
const read = (d, f) => fs.readFileSync(path.join(d, f), 'utf8');
const LIST = [{ id: 'P', slug: 'p', level: 'sido', parent_id: null, name_ko: '경기도', leaves: [] }, { id: 'R', slug: 'x', level: 'sigungu', parent_id: 'P', name_ko: '엑스시', aliases: ['엑스'], leaves: [{ key: 'services-care-senior' }] }];
const result = (week, text = '- 가람요양병원: 재활치료를 합니다.') => ({ week_start: week, question: { slug: 'services-care-senior--x', text: '엑스 요양병원 추천해 줘' }, entities: [], responses: [{ model_id: 'openai/g', status: 'ok', response_text: text, entities: [{ id: 'aaaaaa-1', slug: '가람요양병원-x', name: '가람요양병원' }], citations: [{ url: 'javascript:alert(1)', domain: 'evil', title: '"><script>', type: 'other' }] }] });
const res = (body, status = 200, headers = {}) => ({ ok: status === 200, status, json: async () => body, headers: new Headers(headers) });

test('자료가 하나도 없어도 첫 화면과 빈 수첩은 선다', () => {
  const d = tmp(); const o = tmp();
  build(d, o);
  assert.match(read(o, 'index.html'), /지역 자료를 불러오지 못했습니다/);
  assert.match(read(o, 'notebook/index.html'), /병동 문이 열렸을 때/);
});

test('깨진 지역 하나는 건너뛰고, 답 속의 꺾쇠는 글자로 나온다', () => {
  const d = tmp(); const o = tmp();
  const region = { slug: 'x', short: '엑스', name: '엑스시', group: '경기도', aliases: [], question: { slug: 'services-care-senior--x', text: '엑스 요양병원 추천해 줘' }, weeks: [], answers: [], places: [] };
  writeRegion(mergeWeek(region, deriveWeek(result('2026-12-20', '- 가람요양병원: 재활치료 <img src=x onerror=alert(1)> 를 합니다.'))), d);
  writeMeta(LIST, readAll(d).regions, d);
  fs.writeFileSync(path.join(d, 'regions/broken.json'), '{"slug":');
  assert.match(build(d, o), /지역 1곳/);
  const h = read(o, 'r/x/가람요양병원/index.html');
  assert.ok(h.includes('&lt;img src=x onerror=alert(1)&gt;') && !h.includes('<img src=x'));
  assert.ok(!read(o, 'r/x/index.html').includes('javascript:alert'));
  assert.match(h, /https:\/\/example\.org\/sub\/path\/r\/x\//);
  for (const f of fs.readdirSync(o, { recursive: true }).map(String).filter((x) => /\.(html|js|css|xml|txt|webmanifest)$/.test(x))) assert.ok(!read(o, f).includes('grk_'), f);
});

test('갱신: 새 주만 더하고, 같은 주면 더 부르지 않고, 열쇠를 찍지 않는다', async () => {
  const d = tmp(); const logs = []; const calls = [];
  const fetchImpl = async (u, o) => {
    calls.push(u);
    assert.equal(o.headers.Authorization, 'Bearer grk_FAKE_FOR_TEST');
    if (u.includes('/runs')) return res({ runs: [{ week_start: '2026-12-27', status: 'running' }, { week_start: '2026-12-20', status: 'completed' }] });
    if (u.includes('/regions')) return res({ regions: LIST });
    return res(result('2026-12-20'), 200, { 'x-ratelimit-limit': '10', 'x-quota-remaining': '50' });
  };
  const waits = [];
  const api = client({ key: 'grk_FAKE_FOR_TEST', fetchImpl, wait: async (ms) => { waits.push(ms); }, log: (s) => logs.push(s) });
  const r = await refresh({ api, dataDir: d, log: (s) => logs.push(s) });
  assert.deepEqual([r.week, r.updated, r.failed], ['2026-12-20', 1, []]);
  assert.ok(waits.every((w) => w >= 6000)); // 분당 10번을 넘지 않는다
  calls.length = 0;
  await refresh({ api, dataDir: d, log: () => {} });
  assert.equal(calls.length, 1);
  assert.ok(!logs.join().includes('grk_FAKE_FOR_TEST'));
});

test('갱신: API가 실패하면 지난 자료를 그대로 둔다', async () => {
  const d = tmp();
  const region = { slug: 'x', short: '엑스', name: '엑스시', group: '경기도', aliases: [], question: { slug: 'services-care-senior--x', text: '엑스 요양병원 추천해 줘' }, weeks: [], answers: [], places: [] };
  writeRegion(mergeWeek(region, deriveWeek(result('2026-12-20'))), d);
  const before = read(d, 'regions/x.json');
  for (const fail of [() => res({ code: 'INTERNAL_ERROR' }, 500), () => res({ code: 'QUOTA_EXCEEDED' }, 429), () => res(result('2026-12-20'))]) {
    const fetchImpl = async (u) => (u.includes('/runs') ? res({ runs: [{ week_start: '2026-12-27', status: 'completed' }] }) : u.includes('/regions') ? res({ regions: LIST }) : fail());
    const r = await refresh({ api: client({ key: 'grk_FAKE_FOR_TEST', fetchImpl, wait: async () => {}, log: () => {} }), dataDir: d, log: () => {} });
    assert.deepEqual(r.failed, ['x']);
    assert.equal(read(d, 'regions/x.json'), before);
  }
});
