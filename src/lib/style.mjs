// 화면마다 쓰는 꾸밈만 골라 그 HTML 안에 넣는다. 첫 화면이 스타일 파일을 기다리지 않고 바로 그려진다.
// 고르는 규칙: 선택자에 나오는 클래스, id, 태그가 모두 그 화면에 있으면 남긴다. 값과 규칙의 정본은 src/client/style.css 하나다.
// 빠뜨린 것이 없는지는 tools/phone.mjs가 실제 화면에서 다시 본다.

/** css를 { head, body(문자열) | rules } 목록으로 읽는다 */
export function parseCss(css) {
  const s = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  let i = 0;
  while (i < s.length) {
    const a = s.indexOf('{', i);
    if (a < 0) break;
    const head = s.slice(i, a).trim();
    let d = 1; let j = a + 1;
    for (; j < s.length && d; j += 1) { if (s[j] === '{') d += 1; else if (s[j] === '}') d -= 1; }
    const body = s.slice(a + 1, j - 1);
    out.push(/^@(media|supports)/.test(head) ? { head, rules: parseCss(body) } : { head, body: body.trim() });
    i = j;
  }
  return out;
}

/** 화면에 나오는 태그, 클래스, id */
export function wordsOf(html, into = new Set()) {
  const h = html.replace(/<script[\s\S]*?<\/script>/g, '');
  for (const m of h.matchAll(/<([a-z][a-z0-9]*)/g)) into.add(m[1]);
  for (const m of h.matchAll(/\sclass="([^"]*)"/g)) for (const c of m[1].split(/\s+/)) if (c) into.add(`.${c}`);
  for (const m of h.matchAll(/\sid="([^"]*)"/g)) into.add(`#${m[1]}`);
  return into;
}

/** 브라우저에서 도는 코드가 나중에 넣는 태그와 클래스 */
export function wordsOfScript(js, into = new Set()) {
  wordsOf(js, into);
  for (const m of js.matchAll(/className(?: =|:) '([^']+)'|classList\.\w+\('([^']+)'/g)) for (const c of (m[1] || m[2]).split(/\s+/)) into.add(`.${c}`);
  for (const m of js.matchAll(/createElement\('(\w+)'\)/g)) into.add(m[1]);
  return into;
}

const used = (sel, words) => {
  const s = sel.replace(/:not\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '').replace(/::?[\w-]+(\([^)]*\))?/g, '');
  const names = s.match(/[.#]?[a-zA-Z][\w-]*/g) || [];
  return names.every((n) => n === 'html' || n === 'body' || words.has(n));
};

/** words에 있는 것만 남긴 css. 한 규칙에 한 줄이라 HTML에서 읽을 수 있다. */
export function pickCss(rules, words) {
  const walk = (rs) => rs.flatMap((r) => {
    if (r.rules) { const inner = walk(r.rules); return inner.length ? [`${r.head}{\n${inner.join('\n')}\n}`] : []; }
    if (/^@page/.test(r.head)) return words.has('.leaf') ? [`${r.head}{${r.body}}`] : [];
    if (r.head.startsWith('@')) return [`${r.head}{${r.body}}`];
    const keep = r.head.split(/,(?![^(]*\))/).map((x) => x.trim()).filter((x) => used(x, words));
    return keep.length ? [`${keep.join(',')}{${r.body.replace(/\s*\n\s*/g, '')}}`] : [];
  });
  let lines = walk(rules);
  const text = lines.join('\n');
  lines = lines.filter((l) => { const k = l.match(/^@keyframes ([\w-]+)/); return !k || new RegExp(`animation:${k[1]}\\b`).test(text); });
  return lines.join('\n');
}
