// AI 답 원문을 다루는 가장 아래층. 여기서는 글자를 지우기만 하고 보태지 않는다.
// 그래야 화면에 옮긴 문장이 모두 원문 안에 있다고 시험할 수 있다(test/claims.test.mjs).

export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** http(s) 주소만 통과시킨다. 답 속 링크는 남이 쓴 글이라 그대로 믿지 않는다. */
export function safeUrl(u) {
  try {
    const url = new URL(u);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password) return null;
    url.searchParams.delete('utm_source');
    return url.href;
  } catch {
    return null;
  }
}

/** 한 줄에서 마크다운 표시·각주 번호·링크 주소를 걷어 낸다. 링크 주소는 따로 돌려준다. */
export function cleanLine(raw) {
  const urls = [];
  const text = String(raw)
    .replace(/\(?\[([^\]]*)\]\((https?:\/\/[^\s)]+(?:\([^)]*\)[^\s)]*)?)\)\)?/g, (all, label, u) => {
      const ok = safeUrl(u);
      if (ok) urls.push(ok);
      return all.startsWith('(') ? '' : label;
    })
    .replace(/\[\d[\d.,\s]*\]/g, '')
    .replace(/_[A-Za-z0-9_-]{10,}_\d+/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\*\*|__|`/g, '')
    .replace(/\\([^\w\s가-힣])/g, '$1')
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ +([.,])(?=\s|$)/g, '$1')
    .trimEnd();
  return { text, urls };
}

/** 글자만 남긴 꼴. 띄어쓰기·표시가 달라도 같은 말인지 견줄 때 쓴다. */
export const squash = (s) => String(s).normalize('NFC').replace(/[\s*_`|()[\]·,.:~\\-]/g, '');

export const noSpace = (s) => String(s).normalize('NFC').replace(/\s+/g, '');

/** 원문에서 [start, end) 둘레를 max 글자까지 잘라 낸다. 낱말 가운데를 자르지 않는다. */
export function excerptAround(text, start, end, max = 78) {
  const t = text.trim().replace(/^(\S+ )?(특징|서비스|케어|연락처|위치|전화|문의|안내)\s*[:：]\s*/, '');
  const shift = text.indexOf(t);
  start = Math.max(0, start - shift);
  end = Math.max(start, end - shift);
  if (t.length <= max) return { x: t, head: false, tail: false };
  let a = Math.max(0, Math.min(start - 24, t.length - max));
  if (a > 0) {
    const sp = t.indexOf(' ', a);
    if (sp !== -1 && sp < start) a = sp + 1;
  }
  let b = Math.min(t.length, Math.max(a + max, end));
  if (b < t.length) {
    const sp = t.lastIndexOf(' ', b);
    if (sp >= end) b = sp;
  }
  return { x: t.slice(a, b).trim(), head: a > 0, tail: b < t.length };
}
