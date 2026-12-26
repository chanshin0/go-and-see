// 이 기기의 Chrome을 띄워 말을 건다(CDP). 바깥 꾸러미를 쓰지 않는다. demo.mjs와 phone.mjs가 함께 쓴다.
// Chrome이 다른 곳에 있으면 CHROME=... 로 알려 준다.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ROOT } from '../src/lib/store.mjs';

export const BASE = '/go-and-see';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.avif': 'image/avif', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

/** dist/를 보여 주는 서버. net.on을 끄면 대답하지 않고, net.delay만큼 늦게 대답한다. */
export async function site({ pages = {}, tmp } = {}) {
  const net = { on: true, delay: 0 };
  const server = http.createServer(async (req, res) => {
    if (!net.on) { req.socket.destroy(); return; }
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (net.delay && !p.endsWith('.woff2')) await wait(net.delay);
    if (pages[p]) { res.writeHead(200, { 'content-type': TYPES['.html'] }); res.end(pages[p]); return; }
    let f = p.startsWith('/paper/') && tmp ? path.join(tmp, path.basename(p)) : path.join(ROOT, 'dist', p.slice(BASE.length));
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { res.writeHead(404, { 'content-type': TYPES['.html'] }); res.end(fs.readFileSync(path.join(ROOT, 'dist/404.html'))); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  return { net, server, origin: `http://localhost:${server.address().port}` };
}

/** 이름 가리기: 그려지기 전에 병원 이름과 전화번호를 흐린 칸으로 싼다 */
export const HIDE = `(() => {
  if (location.pathname.startsWith('/stage')) return;
  const RE = /[가-힣A-Za-z0-9]{2,}(?:요양병원|한방병원|재활병원|요양원|병원|의원)|(?:0\\d{1,2}|1\\d{3})-\\d{3,4}(?:-\\d{4})?/g;
  const PLAIN = /^(요양병원|노인요양병원|노인전문병원|대학병원|종합병원|상급종합병원|요양원)$/;
  const css = document.createElement('style'); css.textContent = '.hide-name,.place-tabs button{filter:blur(.36em);user-select:none}';
  const wrap = (root) => {
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const todo = [];
    while (it.nextNode()) { const n = it.currentNode; const p = n.parentElement; if (p && !p.closest('script,style,textarea,.hide-name,.foot') && n.data.match(RE)) todo.push(n); }
    for (const n of todo) {
      const frag = document.createDocumentFragment(); let at = 0; let any = false;
      for (const m of n.data.matchAll(RE)) { if (PLAIN.test(m[0])) continue; any = true; frag.append(n.data.slice(at, m.index)); const s = document.createElement('span'); s.className = 'hide-name'; s.textContent = m[0]; frag.append(s); at = m.index + m[0].length; }
      if (any) { frag.append(n.data.slice(at)); n.replaceWith(frag); }
    }
  };
  new MutationObserver((ms) => { if (!css.isConnected && document.head) document.head.append(css); for (const m of ms) for (const x of m.addedNodes) wrap(x.nodeType === 3 ? x.parentNode || document.body : x); }).observe(document, { childList: true, subtree: true });
})()`;

export async function chrome({ hide = true } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'demo-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${path.join(tmp, 'profile')}`, '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1920,1080', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  process.on('exit', () => { proc.kill('SIGKILL'); fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }); // 중간에 멈춰도 남기지 않는다
  const wsUrl = await new Promise((ok, no) => { let s = ''; proc.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('Chrome이 열리지 않음')), 20000).unref(); });
  const { port } = new URL(wsUrl);
  async function open(url, { width = 1920, height = 1080, scale = 1 } = {}) {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent('about:blank')}`, { method: 'PUT' })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = r; });
    let id = 0; const calls = new Map(); const on = {};
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { const c = calls.get(d.id); calls.delete(d.id); if (d.error) c.no(new Error(d.error.message)); else c.ok(d.result); } else on[d.method]?.(d.params); };
    const send = (method, params = {}) => new Promise((ok, no) => { id += 1; calls.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
    const js = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(`${r.exceptionDetails.exception?.description} ← ${expression.slice(0, 120)}`); return r.result.value; };
    const until = async (cond, what) => { for (let i = 0; i < 120; i += 1) { if (await js(`Boolean(${cond})`).catch(() => false)) return; await wait(100); } throw new Error(`기다렸지만 나오지 않음: ${what || cond}`); };
    const go = async (u) => { await send('Page.navigate', { url: u }); await until('document.readyState === "complete"', u); await wait(350); };
    const shot = async (clip) => Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {}) })).data, 'base64');
    const size = (w = width, h = height) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await send('Page.enable'); await send('Runtime.enable');
    if (hide) await send('Page.addScriptToEvaluateOnNewDocument', { source: HIDE });
    await size();
    if (url) await go(url);
    return { send, js, on, until, go, shot, size };
  }
  return { open, tmp };
}
