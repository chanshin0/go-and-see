// 새 주의 측정이 끝났으면 지역마다 답을 한 번씩 읽어 data/를 갱신한다.
// 쓰는 요청: /runs 1 + /regions 1 + 지역 수(지금 52). 일요일 한도(하루 100, 분당 10) 안에서 끝난다.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { deriveWeek, mergeWeek, settlePhones } from '../src/lib/derive.mjs';
import { ROOT, DATA, LEAF, readAll, regionMeta, writeRegion, writeMeta } from '../src/lib/store.mjs';

const API = process.env.GENRANK_API_BASE || 'https://www.genrank.com/api/v2'; // 바꾸는 것은 미리 돌려 볼 때뿐(tools/rehearse.mjs)

export function client({ key, fetchImpl = fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = console.log }) {
  let gap = 6600; // 분당 10번으로 시작하고, 응답 머리글이 더 허락하면 줄인다
  let left = Infinity;
  const hide = (s) => String(s).split(key).join('[가림]').replace(/grk_[A-Za-z0-9_-]+/g, '[가림]');
  return {
    left: () => left,
    async get(p) {
      for (let i = 0; i < 4; i += 1) {
        let res;
        try {
          res = await fetchImpl(API + p, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(45000) });
        } catch (e) {
          log(hide(`${p}: ${e.name}. 다시 시도합니다.`));
          await wait(5000 * (i + 1));
          continue;
        }
        const per = Number(res.headers.get('x-ratelimit-limit'));
        if (per > 0) gap = Math.ceil(60000 / per) + 300;
        const q = res.headers.get('x-quota-remaining');
        if (q !== null && q !== undefined && q !== '') left = Number(q);
        if (res.ok) { await wait(gap); return res.json(); }
        const body = await res.json().catch(() => ({}));
        if (body.code === 'QUOTA_EXCEEDED') { left = 0; throw new Error('QUOTA'); }
        if (res.status === 429 || res.status === 503) {
          const s = Math.min(Number(res.headers.get('retry-after')) || 20, 90);
          log(`${p}: ${res.status}. ${s}초 기다립니다.`);
          await wait(s * 1000);
          continue;
        }
        throw new Error(hide(`${res.status} ${body.code || ''}`));
      }
      throw new Error('여러 번 시도했지만 답이 없음');
    },
  };
}

export async function refresh({ api, dataDir = DATA, log = console.log, cacheDir }) {
  const { regions } = readAll(dataDir);
  const have = new Map(regions.map((r) => [r.slug, r]));
  const runs = await api.get('/runs?language=ko&scope=regional&weeks=3');
  const week = runs.runs.filter((r) => r.status === 'completed').map((r) => r.week_start).sort().at(-1);
  if (!week) { log('끝난 측정이 없습니다.'); return { week: null, updated: 0, failed: [] }; }
  if (regions.length && regions.every((r) => (r.weeks.at(-1) || '') >= week)) { log(`이미 ${week} 주까지 받았습니다.`); return { week, updated: 0, failed: [] }; }
  const list = (await api.get('/regions?language=ko')).regions;
  const slugs = list.filter((r) => r.leaves?.some((l) => l.key === LEAF)).map((r) => r.slug);
  const failed = [];
  let updated = 0;
  for (const slug of slugs) {
    const old = have.get(slug);
    if (old && (old.weeks.at(-1) || '') >= week) continue; // 지난번에 하다 만 곳부터 잇는다
    if (api.left() <= 1) { failed.push(slug); continue; }
    try {
      const raw = await api.get(`/questions/${LEAF}--${slug}/results?language=ko&week=${week}`);
      if (raw.week_start !== week || !Array.isArray(raw.responses)) throw new Error('다른 주의 답');
      if (cacheDir) { fs.mkdirSync(cacheDir, { recursive: true }); fs.writeFileSync(path.join(cacheDir, `r-${slug}@${week}.json`), JSON.stringify(raw)); }
      const head = regionMeta(list, slug, raw.question);
      const merged = mergeWeek({ ...head, weeks: old?.weeks || [], answers: old?.answers || [], places: old?.places || [] }, deriveWeek(raw));
      have.set(slug, merged);
      writeRegion(merged, dataDir);
      updated += 1;
    } catch (e) {
      failed.push(slug);
      log(`${slug}: ${e.message}. 지난 자료를 그대로 둡니다.`);
    }
  }
  if (updated) settlePhones([...have.values()]).forEach((r) => writeRegion(r, dataDir)); // 지역을 넘어 겹치는 번호까지 본다
  writeMeta(list, [...have.values()], dataDir);
  log(`${week} 주: ${updated}곳 갱신, ${failed.length}곳은 지난 자료.`);
  return { week, updated, failed };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const key = process.env.GENRANK_API_KEY;
  if (!key) { console.error('GENRANK_API_KEY가 없습니다. 열쇠 없이도 npm run build는 저장해 둔 자료로 됩니다.'); process.exit(1); }
  const r = await refresh({ api: client({ key }), cacheDir: path.join(ROOT, '.cache/raw') }).catch((e) => { console.error(`갱신하지 못했습니다: ${e.message}`); process.exit(1); });
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `left=${r.failed.length}\n`);
  if (r.failed.length && !r.updated) process.exit(1);
}
