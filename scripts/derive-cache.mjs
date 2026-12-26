// 받아 둔 응답(.cache/raw)으로 weeks/를 처음부터 다시 만든다. API를 부르지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { deriveWeek, mergeWeek, settlePhones } from '../src/lib/derive.mjs';
import { ROOT, regionMeta, writeRegion, writeMeta } from '../src/lib/store.mjs';

const dir = process.argv[2] || path.join(ROOT, '.cache/raw');
const list = JSON.parse(fs.readFileSync(path.join(dir, 'regions.json'), 'utf8')).regions;
const files = fs.readdirSync(dir).filter((f) => /^r-.+\.json$/.test(f));
const by = {};
for (const f of files) {
  const slug = f.replace(/^r-/, '').replace(/(@.*)?\.json$/, '');
  (by[slug] ??= []).push(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
}
const metas = [];
for (const [slug, raws] of Object.entries(by)) {
  raws.sort((a, b) => a.week_start.localeCompare(b.week_start));
  let region = regionMeta(list, slug, raws.at(-1).question);
  for (const raw of raws) region = mergeWeek(region, deriveWeek(raw));
  metas.push(region);
}
settlePhones(metas);
metas.forEach((r) => writeRegion(r));
writeMeta(list, metas);
console.log(`지역 ${metas.length}곳, 응답 ${files.length}개에서 weeks/를 만들었습니다.`);
