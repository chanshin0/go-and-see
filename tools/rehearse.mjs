// 매주 돌아가는 일을 이 기기에서 처음부터 끝까지 미리 돌려 본다. 바깥으로 아무것도 보내지 않는다.
//  1) 저장소를 임시 자리에 복사한다(원문 .cache는 없다. GitHub의 새 기기와 같다)
//  2) 가짜 GenRank API를 띄우고, 다음 주 답을 지금 자료에서 지어 돌려준다
//  3) .github/workflows/site.yml에 적힌 명령을 그 차례 그대로 돌린다
// 쓰기: npm run rehearse
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { ROOT, readAll } from '../src/lib/store.mjs';

const KEY = 'grk_FAKE_FOR_REHEARSAL';
const MODEL = { claude: 'anthropic/x', gemini: 'google/x', gpt: 'openai/x', 'google-overview': 'serpapi/google-ai-overview', 'naver-overview': 'serpapi/naver-ai-overview', 'naver-tab': 'serpapi/naver-ai-mode', copilot: 'serpapi/bing-copilot', 'google-mode': 'serpapi/google-ai-mode' };
const { regions } = readAll();
const last = regions.map((r) => r.weeks.at(-1)).sort().at(-1);
const next = new Date(Date.parse(`${last}T00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);

/** 워크플로 파일에서 단계를 차례대로 읽는다(이 파일의 꼴만 안다) */
function steps(job) {
  const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/site.yml'), 'utf8');
  const body = yml.split(new RegExp(`^  ${job}:$`, 'm'))[1].split(/^  [a-z]+:$/m)[0];
  return [...body.matchAll(/^ +(?:- )?run: (?:\|\n((?: {10}.*\n|\n)+)|(.+))/gm)].map((m) => (m[1] ? m[1].replace(/^ {10}/gm, '') : m[2]));
}

function answer(slug) {
  const r = regions.find((x) => x.slug === slug);
  const of = r.weeks.at(-1);
  const responses = r.answers.filter((a) => a.w === of && !a.empty).map((a) => {
    const ps = r.places.filter((p) => (p.named[of] || []).includes(a.ai));
    return { model_id: MODEL[a.ai], status: 'ok', citations: [],
      response_text: `${ps.map((p) => `- ${p.name}: 물리치료실에서 재활치료를 합니다. 심평원 평가 1등급입니다.`).join('\n')}\n\n가능하면 병동을 직접 둘러보세요.`,
      entities: ps.map((p) => ({ id: p.id, slug: p.slug, name: p.name })) };
  });
  const weeks = [...new Set([...r.weeks, next])].slice(-4);
  const old = r.places.reduce((s, p) => s + weeks.filter((w) => w !== next).reduce((n, w) => n + (p.named[w] || []).length, 0), 0);
  return { week_start: next, question: r.question, entities: [], responses, cells_4w: { cells: [{ mentions: old + responses.reduce((n, x) => n + x.entities.length, 0) }] } };
}

function api(mode) {
  let asked = 0;
  const server = http.createServer((req, res) => {
    const send = (code, body, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', 'x-ratelimit-limit': '60000', ...h }); res.end(JSON.stringify(body)); };
    if (req.headers.authorization !== `Bearer ${KEY}`) return send(401, { code: 'UNAUTHORIZED' });
    if (mode === 'down') return send(500, { code: 'INTERNAL_ERROR' });
    if (req.url.includes('/runs')) return send(200, { runs: [{ week_start: next, status: 'completed' }] });
    if (req.url.includes('/regions')) return send(200, { regions: regions.flatMap((r) => [{ id: `g-${r.group}`, slug: `g-${r.slug}`, level: 'sido', parent_id: null, name_ko: r.group, aliases: [], leaves: [] }, { id: r.id || r.slug, slug: r.slug, level: 'sigungu', parent_id: `g-${r.group}`, name_ko: r.name, aliases: r.aliases, leaves: [{ key: 'services-care-senior' }] }]) });
    asked += 1;
    if (mode === 'part' && asked > 20) return send(429, { code: 'QUOTA_EXCEEDED' }, { 'x-quota-remaining': '0' });
    return send(200, answer(decodeURIComponent(req.url).match(/--([a-z-]+)\/results/)[1]));
  });
  return new Promise((ok) => { server.listen(0, '127.0.0.1', () => ok(server)); });
}

/** 비동기로 돌린다. 가짜 API가 이 프로그램 안에 있어 멈춰 기다리면 대답을 못 한다. */
const sh = (cmd, cwd, env) => new Promise((ok) => {
  const p = spawn('bash', ['-eo', 'pipefail', '-c', cmd], { cwd, env: { ...process.env, ...env } });
  let out = '';
  p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => ok({ code, out }));
});

async function rehearse(name, { mode, key = KEY, raw, want }) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'rehearse-'));
  const work = path.join(base, 'work');
  const remote = path.join(base, 'remote.git');
  const git = (...a) => execFileSync('git', a, { cwd: work, encoding: 'utf8' });
  for (const f of execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean).map((x) => (x.startsWith('"') ? JSON.parse(x) : x))) {
    if (!fs.existsSync(path.join(ROOT, f))) continue;
    fs.mkdirSync(path.dirname(path.join(work, f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), path.join(work, f));
  }
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(work, 'node_modules'));
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
  git('init', '-q', '-b', 'main'); git('config', 'user.name', 'r'); git('config', 'user.email', 'r@example.org');
  git('add', '-A'); git('commit', '-qm', '시작'); git('remote', 'add', 'origin', remote); git('push', '-q', 'origin', 'main');
  // 그사이 main이 바뀐 상황: 다른 곳에서 README를 먼저 올린다
  const other = path.join(base, 'other');
  execFileSync('git', ['clone', '-q', remote, other]);
  fs.appendFileSync(path.join(other, 'README.md'), '\n');
  execFileSync('git', ['-c', 'user.name=o', '-c', 'user.email=o@example.org', 'commit', '-qam', '다른 사람이 먼저'], { cwd: other });
  execFileSync('git', ['push', '-q', 'origin', 'main'], { cwd: other });
  if (raw) fs.mkdirSync(path.join(work, '.cache/raw'), { recursive: true });

  const server = await api(mode);
  const env = { GENRANK_API_BASE: `http://127.0.0.1:${server.address().port}`, GITHUB_OUTPUT: path.join(base, 'output'), OG: 'off', SITE_URL: 'https://example.org/go-and-see', GENRANK_API_KEY: '' };
  const log = [];
  const run = async (job) => {
    for (const cmd of steps(job)) {
      if (cmd.startsWith('npm ci')) continue; // 꾸러미는 이미 깔려 있다
      const r = await sh(cmd, work, cmd.includes('npm run refresh') ? { ...env, GENRANK_API_KEY: key } : env);
      log.push(r.out);
      if (r.code) { log.push(`멈춤: ${cmd.split('\n')[0]}`); return `실패(${cmd.split('\n').find((l) => l.includes('npm run')) || cmd.split('\n')[0]})`.replace(/\s+/g, ' '); }
    }
    return '성공';
  };
  const refresh = await run('refresh');
  git('reset', '-q', '--hard'); git('fetch', '-q', 'origin'); git('checkout', '-q', 'origin/main'); // 짓기는 새 기기에서 main을 다시 받는다
  // 공유 그림을 그리지 않으므로 아이콘 두 장만 자리를 채운다
  const icons = 'touch dist/icon-180.png dist/icon-512.png';
  let build = '성공';
  for (const cmd of steps('build')) {
    if (cmd.startsWith('npm ci')) continue;
    const r = await sh(cmd.replace('&& npm run check', `&& ${icons} && npm run check`), work, env);
    log.push(r.out);
    if (r.code) { build = `실패(${cmd})`; break; }
  }
  server.close();
  const now = readAll(path.join(work, 'weeks')).regions;
  const got = { refresh, build, fresh: now.filter((r) => r.weeks.at(-1) === next).length, of: now.length, commits: Number(git('rev-list', '--count', 'HEAD')), left: fs.existsSync(env.GITHUB_OUTPUT) ? fs.readFileSync(env.GITHUB_OUTPUT, 'utf8').trim() : '' };
  const leak = log.join('').includes(KEY);
  const ok = !leak && Object.entries(want).every(([k, v]) => (v instanceof RegExp ? v.test(got[k]) : got[k] === v));
  console.log(`${ok ? '맞음' : '틀림'}  ${name}\n      읽기 ${got.refresh}, 짓기 ${got.build}, 새 주 지역 ${got.fresh}/${got.of}, 커밋 ${got.commits}개${got.left ? `, ${got.left}` : ''}${leak ? ', 열쇠가 기록에 나옴' : ''}`);
  if (!ok) console.log(log.join('\n').slice(-3000));
  fs.rmSync(base, { recursive: true, force: true });
  return ok;
}

const N = regions.length;
const all = [
  await rehearse('새 주를 모두 받음. 원문은 새 주 하나뿐, 그사이 main도 바뀜', { mode: 'ok', want: { refresh: '성공', build: '성공', fresh: N, commits: 3, left: 'left=0' } }),
  await rehearse('한도에 걸려 스무 지역만 받음', { mode: 'part', want: { refresh: '성공', build: '성공', fresh: 20, commits: 3, left: `left=${N - 20}` } }),
  await rehearse('API가 멈춤. 지난 자료로 짓는다', { mode: 'down', want: { refresh: /실패/, build: '성공', fresh: 0, commits: 2 } }),
  await rehearse('열쇠가 아직 없음. 저장된 자료로 짓는다', { mode: 'ok', key: '', want: { refresh: '성공', build: '성공', fresh: 0, commits: 2, left: '' } }),
];
if (all.some((x) => !x)) process.exit(1);
