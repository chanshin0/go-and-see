// 지은 사이트를 GitHub Pages처럼 하위 경로에서 보여 준다. 개발용.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../src/lib/store.mjs';

const dir = path.resolve(process.env.OUT_DIR || path.join(ROOT, 'dist'));
const base = new URL(process.env.SITE_URL || 'http://localhost:4173/go-and-see').pathname.replace(/\/$/, '');
const port = Number(process.env.PORT || 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.avif': 'image/avif', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/' || p === base) { res.writeHead(302, { location: `${base}/` }); return res.end(); }
  let f = path.join(dir, p.slice(base.length));
  if (!p.startsWith(`${base}/`) || !f.startsWith(dir)) f = '';
  if (f && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  const ok = f && fs.existsSync(f);
  if (!ok) f = path.join(dir, '404.html');
  res.writeHead(ok ? 200 : 404, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log(`http://localhost:${port}${base}/`));
