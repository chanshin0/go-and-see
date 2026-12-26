import { noSpace } from './text.mjs';

/** 답이 단 링크가 어떤 곳인지 나눈다. 앞에서부터 처음 맞는 칸에 넣는다. */
export const SOURCE_KINDS = {
  rank: 'AI 추천 순위(GenRank.com)',
  public: '공공기관',
  map: '지도의 장소 안내',
  own: '그 병원 누리집으로 보이는 곳',
  blog: '블로그·카페·영상',
  press: '언론 기사',
  list: '병원을 모아 보여 주는 사이트와 그 밖',
};

const PUBLIC = /(^|\.)go\.kr$|(^|\.)(hira|nhis|longtermcare|koiha|hidoc-none)\.or\.kr$|(^|\.)hikorea\.none$/;

export function sourceKind(c, placeNames = []) {
  const d = String(c.domain || '').toLowerCase();
  if (/(^|\.)genrank\.com$/.test(d)) return 'rank';
  if (PUBLIC.test(d)) return 'public';
  if (/^(map|m\.place|pcmap\.place|place)\.(naver|kakao)\.com$|^place\.map\.kakao\.com$/.test(d)) return 'map';
  if (/^google\.com$|^maps\.google/.test(d)) return 'map';
  if (c.type === 'community' || c.type === 'social' || /blog|tistory|cafe\.|youtube|brunch/.test(d)) return 'blog';
  if (c.type === 'media' || d === 'v.daum.net') return 'press';
  const title = noSpace(c.title || '');
  // 제목이 그 병원 이름으로 시작하고 주소의 첫 화면에 가까우면 누리집으로 본다
  if (c.type !== 'directory' && placeNames.some((n) => title.startsWith(noSpace(n)))) {
    try {
      const segs = new URL(c.url).pathname.split('/').filter(Boolean);
      if (segs.length <= 1) return 'own';
    } catch { /* 주소가 깨졌으면 아래 칸으로 */ }
  }
  return 'list';
}
