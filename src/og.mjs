import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { ROOT } from './lib/store.mjs';
import { escapeHtml as e } from './lib/text.mjs';
import { comma, weekWord } from './lib/words.mjs';
import { unsaidTitle } from './pages/others.mjs';

const F = ['PlexKR-600-korean', 'PlexKR-600-latin', 'NanumPen-korean', 'NanumPen-latin'].map((f) => path.join(ROOT, 'assets/og-fonts', `${f}.ttf`));
const PLEX = 'IBM Plex Sans KR SemiBold, IBM Plex Sans KR, IBM Plex Sans KR SmBld';
const O = 'M21 5.5C11 5 5 12 5.4 21 5.8 30 13 35 21 34.6 30 34 35.3 27.5 34.7 19 34 10.500 27 5 17.500 6.800';
const T = 'M20.500 5.500C16 14 10 24 5 33.500 15 32.600 25 33 35.300 32.800 31 23.500 25.500 14 19.600 6.800';

/** 한 줄에 들어갈 만큼씩 나눈다(한글 한 글자를 너비 1로 친다) */
export function wrap(text, max) {
  const w = (s) => [...s].reduce((n, c) => n + (/[ -~]/.test(c) ? 0.55 : 1), 0);
  const lines = [''];
  for (const word of text.split(' ')) {
    const t = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (w(t) <= max) lines[lines.length - 1] = t;
    else if (w(word) <= max) lines.push(word);
    else { let cur = lines.at(-1) ? `${lines.at(-1)} ` : ''; for (const c of word) { if (w(cur + c) > max) { lines[lines.length - 1] = cur.trimEnd(); lines.push(''); cur = ''; } cur += c; lines[lines.length - 1] = cur; } }
  }
  return lines.filter(Boolean);
}

export function card({ kicker, title, hand, foot }) {
  const size = title.length > 26 ? 58 : 72;
  const lines = wrap(title, size === 58 ? 17 : 14).slice(0, 3);
  const top = 190 + (3 - lines.length) * 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#F3F5EC"/>
${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M0 ${130 + i * 84}H1200" stroke="#D3DCD3" stroke-width="2"/>`).join('')}
<path d="M92 0V630" stroke="#E2B7AD" stroke-width="3"/>
<text x="130" y="96" font-family="${PLEX}" font-weight="600" font-size="34" fill="#55625F">${e(kicker)}</text>
${lines.map((l, i) => `<text x="130" y="${top + i * size * 1.28}" font-family="${PLEX}" font-weight="600" font-size="${size}" fill="#1E2A28">${e(l)}</text>`).join('')}
<text x="130" y="488" font-family="Nanum Pen, Nanum Pen Script" font-size="66" fill="#B93A26">${e(hand)}</text>
<g fill="none" stroke="#B93A26" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path transform="translate(960 372) scale(3.9)" d="${O}"/><path transform="translate(1072 262) scale(2)" d="${T}" opacity=".75"/></g>
<text x="130" y="580" font-family="${PLEX}" font-weight="600" font-size="28" fill="#55625F">${e(foot)}</text>
</svg>`;
}

const png = (svg, width = 1200) => new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { fontFiles: F, loadSystemFonts: false, defaultFontFamily: 'IBM Plex Sans KR' } }).render().asPng();

export function makeOg({ write, regions, paths, nation, countRegion }) {
  const src = nation.now ? `출처: GenRank.com, ${weekWord(nation.now, true)}` : '출처: GenRank.com';
  // 같은 그림은 다시 그리지 않는다
  const cache = path.join(ROOT, '.cache/og');
  fs.mkdirSync(cache, { recursive: true });
  const save = (p, o) => {
    const svg = card(o);
    const f = path.join(cache, `${crypto.createHash('sha256').update(svg).digest('hex').slice(0, 24)}.png`);
    if (!fs.existsSync(f)) fs.writeFileSync(f, png(svg));
    write(`og/${p}.png`, fs.readFileSync(f));
  };
  save('home', { kicker: '가서 보세요', title: '내일 요양병원에 가 보시나요?', hand: '물을 것, 볼 것 적어 드려요', foot: src });
  save('notebook', { kicker: '가서 보세요', title: '내 수첩', hand: '본 대로 적어 두세요', foot: '적은 것은 이 기기에만 남습니다' });
  save('difference', { kicker: '가서 보세요', title: '요양병원과 요양원은 어떻게 다른가', hand: '가기 전에 이것부터', foot: '출처: 법제처 찾기쉬운 생활법령정보' });
  save('how', { kicker: '가서 보세요', title: '어떻게 세었나', hand: '한 번만 나와도 셌습니다', foot: src });
  save('about', { kicker: '가서 보세요', title: '왜 만들었나', hand: '사람은 가서 봅니다', foot: src });
  if (nation.all.length) save('found', { kicker: '세어 보니', title: unsaidTitle(nation), hand: '그래서 가서 봅니다', foot: src });
  for (const r of regions) {
    const c = countRegion(r);
    save(`r/${r.slug}`, { kicker: `${r.short}에서 가 볼 곳 고르기`, title: `AI들이 이름을 댄 곳 ${comma(c.places.length)}곳`, hand: '세 곳까지 골라 수첩으로', foot: `출처: GenRank.com, ${weekWord(c.now, true)}` });
    for (const p of r.places) if (paths.has(p.id)) save(`p/${p.id}`, { kicker: `${r.short}, 가 보기 전 수첩`, title: p.name, hand: '냄새, 말투, 밥때, 벨 소리', foot: `출처: GenRank.com, ${weekWord(c.now, true)}` });
  }
  const icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#F3F5EC"/><path d="M12 20h40M12 32h40M12 44h40" stroke="#C4D0C8" stroke-width="2"/><path d="M33 13C20 12 11 22 11.500 34 12 46 22 53 33 52.500 45 51.500 53 43 52 31 51 19 41 12 29 14.500" fill="none" stroke="#B93A26" stroke-width="5" stroke-linecap="round"/></svg>';
  write('icon-180.png', png(icon, 180));
  write('icon-512.png', png(icon, 512));
}
