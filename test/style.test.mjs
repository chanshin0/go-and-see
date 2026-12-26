import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCss, pickCss, wordsOf, wordsOfScript } from '../src/lib/style.mjs';

const css = `/* 설명 { } */ :root{--a:1} .a,.b .c{color:red} table td{x:1} .m[aria-pressed=true] path{animation:draw 1s}
@keyframes draw{from{x:0}to{x:1}} @keyframes spin{to{x:1}} @media print{.a{y:1}.z{y:2}} .q:not(.w) .s::before{content:""} .u{background:url("data:image/svg+xml,%3Csvg/%3E")}`;

test('그 화면에 있는 것만 남기고, 여럿을 묶은 규칙은 맞는 선택자만 남긴다', () => {
  const out = pickCss(parseCss(css), wordsOf('<div class="a"><p class="q"><b class="s"></b></p></div>'));
  assert.match(out, /:root\{--a:1\}/); assert.match(out, /\.a\{color:red\}/); assert.match(out, /@media print\{\n\.a\{y:1\}\n\}/);
  assert.match(out, /\.q:not\(\.w\) \.s::before/);
  assert.doesNotMatch(out, /\.c|\.z|td|draw|spin|url/);
});

test('쓰는 움직임은 함께 남긴다', () => {
  const out = pickCss(parseCss(css), wordsOf('<i class="m"><svg><path/></svg></i>'));
  assert.match(out, /@keyframes draw/); assert.doesNotMatch(out, /spin/);
});

test('스크립트가 나중에 넣는 클래스와 태그를 읽는다', () => {
  const w = wordsOfScript("d.className = 'toast big'; x.classList.toggle('on', 1); document.createElement('section'); y = `<ol class=\"board\"><li>${a}</li></ol>`");
  for (const k of ['.toast', '.big', '.on', 'section', '.board', 'li']) assert.ok(w.has(k), k);
});
