import fs from 'node:fs';
import { escapeHtml as e } from '../lib/text.mjs';

const SIZE = JSON.parse(fs.readFileSync(new URL('../art/size.json', import.meta.url), 'utf8'));

/** 짓기(src/build.mjs)가 이 자리에 그 화면에서 쓰는 꾸밈을 넣는다 */
export const STYLE = '/*STYLE*/';
export const SITE = '가서 보세요';
export const ISSUES = 'https://github.com/chanshin0/go-and-see/issues';
const GENRANK = 'https://www.genrank.com/ko-kr';
export const link = {
  region: (r) => `${GENRANK}/c/services-care-senior/r/${r.slug}`,
  question: (r) => `${GENRANK}/q/${r.question.slug}`,
  place: (p) => `${GENRANK}/e/${encodeURI(p.slug)}`,
  category: `${GENRANK}/c/services-care-senior`,
};

export const out = (href, html, cls = '') =>
  `<a href="${e(href)}" rel="noopener"${cls ? ` class="${cls}"` : ''}>${html}</a>`;

/** 자료를 보이는 자리마다 붙는 한 줄: 출처, 원래 화면, 측정 주 */
export const credit = (href, what, week) =>
  `<p class="credit">출처: GenRank.com, ${out(href, e(what))} <span class="wk">${e(week)}</span></p>`;

/** 오려 낸 물건 그림 한 점. 뜻은 옆의 글에 다 있으므로 읽어 주는 말은 비워 둔다(art/README.md) */
export const thing = (base, name, now = true) => {
  const [w, h] = SIZE[name];
  return `<picture class="thing"><source type="image/avif" srcset="${base}/art/${name}.avif"><img src="${base}/art/${name}.webp" width="${w}" height="${h}" alt="" decoding="async"${now ? '' : ' loading="lazy"'}></picture>`;
};
export const artSize = (name) => SIZE[name];
/** 색연필 결. 표시를 종이에 그은 것처럼 거칠게 한다 */
const WAX = '<svg class="defs" aria-hidden="true"><filter id="wax" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence baseFrequency=".75" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".55 .8" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -7 5"/><feComposite in="d" operator="in"/></filter></svg>';

/** 색연필 자국. 이 서비스에서 붉은색은 사람이 표시한 자리에만 쓴다. */
export const MARKS = {
  good: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M21 5.5C11 5 5 12 5.4 21 5.8 30 13 35 21 34.6 30 34 35.300 27.500 34.700 19 34 10.500 27 5 17.500 6.800"/></svg>',
  hmm: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20.500 5.500C16 14 10 24 5 33.500 15 32.600 25 33 35.300 32.800 31 23.500 25.500 14 19.600 6.800"/></svg>',
  bad: '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 7.500C15 15 25 25.500 33.600 33.400M33 6.500C25 15 15 25 6.500 34"/></svg>',
};

export function page({ base, site, path, title, desc, og, body, cls = '', scripts = [], jsonld, noNav }) {
  const url = site + path.split('/').map(encodeURIComponent).join('/');
  const image = `${site}/${og || 'og/home.png'}`.replace(/([^:])\/\//g, '$1/');
  const full = path === '/' ? title : `${title} | ${SITE}`;
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(full)}</title>
<meta name="description" content="${e(desc)}">
<link rel="canonical" href="${e(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE}">
<meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${e(full)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${e(url)}">
<meta property="og:image" content="${e(encodeURI(image))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${cls.includes('home') ? '#23292A' : '#F3ECDC'}">
<link rel="icon" href="${base}/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}/icon-180.png">
<link rel="manifest" href="${base}/site.webmanifest">
<style>${STYLE}</style>
<link rel="stylesheet" href="${base}/fonts.css" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="${base}/fonts.css"></noscript>
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body class="${cls}" data-base="${base}">
${/class="(marks|become)/.test(body) || cls.includes('nb') ? WAX : ''}
<a class="skip" href="#main">본문으로 건너뛰기</a>
${noNav ? '' : `<header class="top"><a class="brand" href="${base}/"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M21 5.5C11 5 5 12 5.4 21 5.8 30 13 35 21 34.6 30 34 35.300 27.500 34.700 19 34 10.500 27 5 17.500 6.800"/></svg>${SITE}</a>
<nav aria-label="주 메뉴"><a href="${base}/notebook/" data-notebook-link>내 수첩</a><a href="${base}/found/">세어 보니</a></nav></header>`}
<main id="main">
${body.replace(/”(?=(에|라고|이라고|라는|이라는)[^가-힣]|(에|라고|이라고|라는|이라는) )/g, '”&#8288;')}
</main>
<footer class="foot">
<p>출처: GenRank.com. AI가 이름을 댄 것은 그 병원이 좋다는 뜻이 아닙니다. 이 수첩은 어느 병원도 추천하지 않으며, 의학적 조언이 아닙니다.</p>
<p class="foot-links"><a href="${base}/how/">어떻게 세었나</a><a href="${base}/difference/">요양병원과 요양원</a><a href="${base}/found/">AI의 답을 세어 보니</a><a href="${base}/about/">만든 사람</a>${out(ISSUES, '고칠 것, 빼 달라는 말씀')}</p>
</footer>
${scripts.map((s) => `<script src="${base}/${s}" defer></script>`).join('\n')}
</body>
</html>
`;
}
