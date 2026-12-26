import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DATA = path.join(ROOT, 'data');
export const LEAF = 'services-care-senior';

/** 지역의 이름표. 짧은 이름은 GenRank 질문 문장에서 그대로 가져온다("분당 요양병원 추천해 줘" → "분당"). */
export function regionMeta(list, slug, question) {
  const r = list.find((x) => x.slug === slug);
  const parent = r?.parent_id ? list.find((x) => x.id === r.parent_id) : null;
  return {
    slug, id: r?.id, short: question.text.replace(/\s*요양병원.*$/, ''), name: r?.name_ko || slug,
    group: parent?.name_ko || r?.name_ko || '', aliases: r?.aliases || [],
    question: { slug: question.slug, text: question.text },
    weeks: [], answers: [], places: [],
  };
}

export function writeRegion(region, dir = DATA) {
  fs.mkdirSync(path.join(dir, 'regions'), { recursive: true });
  // 한 줄에 한 곳: 주마다 바뀐 곳을 git에서 알아볼 수 있다
  const { places, answers, ...head } = region;
  const lines = (a) => (a.length ? `[\n${a.map((x) => JSON.stringify(x)).join(',\n')}\n]` : '[]');
  fs.writeFileSync(path.join(dir, 'regions', `${region.slug}.json`),
    `${JSON.stringify(head).slice(0, -1)},\n"answers":${lines(answers)},\n"places":${lines(places)}}\n`);
}

export function writeMeta(list, regions, dir = DATA) {
  const have = new Set(regions.map((r) => r.slug));
  const parents = new Set(list.map((r) => r.parent_id).filter(Boolean));
  const unmeasured = list.filter((r) => !have.has(r.slug) && !(r.level === 'sido' && parents.has(r.id)))
    .map((r) => ({ slug: r.slug, name: r.name_ko, group: list.find((x) => x.id === r.parent_id)?.name_ko || '', aliases: r.aliases || [] }));
  const week = regions.map((r) => r.weeks.at(-1)).filter(Boolean).sort().at(-1) || null;
  fs.writeFileSync(path.join(dir, 'meta.json'), `${JSON.stringify({ week, regions: regions.length, unmeasured }, null, 1)}\n`);
}

/** data/를 읽는다. 깨진 지역은 건너뛰고 이름을 남긴다 — 한 곳 때문에 사이트가 멈추지 않는다. */
export function readAll(dir = DATA) {
  const regions = [];
  const broken = [];
  const rd = path.join(dir, 'regions');
  for (const f of fs.existsSync(rd) ? fs.readdirSync(rd).sort() : []) {
    if (!f.endsWith('.json')) continue;
    try {
      const r = JSON.parse(fs.readFileSync(path.join(rd, f), 'utf8'));
      if (!r.slug || !Array.isArray(r.places) || !Array.isArray(r.answers) || !Array.isArray(r.weeks)) throw new Error('모양이 다름');
      regions.push(r);
    } catch (e) {
      broken.push({ file: f, why: e.message });
    }
  }
  let meta = { week: null, unmeasured: [] };
  try { meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8')); } catch { /* 없으면 빈 값 */ }
  return { regions, broken, meta };
}
