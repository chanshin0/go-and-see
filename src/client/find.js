// 지역 찾기. 브라우저와 시험이 함께 쓴다(화면을 모른다).
// links: [{ words: ['천안', '천안시', '불당동'], group: '충남', name }], table: { D, W, L, U }
// 돌려주는 것: { hits: [순번], why: '' | 'up' | 'near', of: '찾은 말', group, unmeasured }
function findRegions(query, links, table) {
  const tail = /(특별자치시|특별자치도|특별시|광역시|시|군|구|도|읍|면|동)$/;
  const stem = (w) => { const s = w.replace(tail, ''); return s.length >= 2 ? s : w; };
  const sido = (w) => table.L[w] || (table.D[w] ? w : table.D[stem(w)] ? stem(w) : null);
  const list = (s) => s.split(' ');
  let q = String(query || '').normalize('NFC').trim();
  if (!q) return { hits: links.map((_, i) => i), why: '' };
  // "대구달서구"처럼 붙여 쓴 말은 시·도나 시 이름 뒤에서 나눈다
  if (!/\s/.test(q)) {
    const heads = [...Object.keys(table.L), ...Object.keys(table.D).flatMap((d) => [`${d}광역시`, `${d}특별시`, d]), ...Object.keys(table.W).flatMap((c) => [`${c}시`, c])].sort((a, b) => b.length - a.length);
    const h = heads.find((x) => q.startsWith(x) && q.length - x.length >= 2 && !tail.test(q.slice(x.length, x.length + 1)));
    if (h && !links.some((l) => l.words.includes(q))) q = `${h} ${q.slice(h.length)}`;
  }
  const words = q.split(/[\s,]+/).filter((w) => w && !/^(요양병원|병원|요양원|근처|추천)$/.test(w));
  if (!words.length) return { hits: [], why: '' };
  const has = (l, w) => l.group === sido(w) || l.words.some((x) => x.startsWith(w) || (w.length >= 2 && (x.includes(w) || stem(x) === stem(w))));
  const all = links.flatMap((l, i) => (words.every((w) => has(l, w)) ? [i] : []));
  if (all.length) {
    // 시·도 이름만 적었으면 그 시·도 전체, 아니면 맞는 곳만
    return { hits: all, why: '' };
  }
  const last = words.at(-1);
  // 이 이름을 GenRank.com이 아직 재지 않았는가
  const un = table.U.find((u) => words.every((w) => u.group === sido(w) || u.words.some((x) => x.startsWith(w) || stem(x) === stem(w))));
  // 큰 시 안의 구면 그 시로 올라간다
  const cityOf = Object.keys(table.W).find((c) => list(table.W[c]).includes(stem(last)) && (words.length === 1 || words.some((w) => stem(w) === c) || words.some((w) => sido(w))));
  const upTo = [...words.slice(0, -1).reverse(), ...(cityOf ? [cityOf] : [])].filter((w) => !sido(w) || links.some((l) => l.words[0] === stem(w)));
  for (const w of [...(cityOf ? [cityOf] : []), ...upTo]) {
    const up = links.flatMap((l, i) => (l.words.some((x) => stem(x) === stem(w)) ? [i] : []));
    if (up.length) return { hits: up, why: 'up', of: last, unmeasured: Boolean(un) };
  }
  const group = words.map(sido).find(Boolean) || un?.group || Object.keys(table.D).find((d) => list(table.D[d]).includes(stem(last)));
  const near = links.flatMap((l, i) => (l.group === group ? [i] : []));
  if (near.length) return { hits: near, why: 'near', of: last, group, unmeasured: Boolean(un) };
  return { hits: [], why: '', of: last };
}
if (typeof globalThis !== 'undefined') globalThis.findRegions = findRegions;
