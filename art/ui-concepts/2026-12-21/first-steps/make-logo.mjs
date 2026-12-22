// node make-logo.mjs <served url of index.html>   <folder> writes the name and its banner without the scene, whole-pixel sizes, clear background.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const [, , url, out] = process.argv, { chromium } = createRequire('/')('playwright');
mkdirSync(out, { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto(url + '#still=1&rev=0'); await p.waitForFunction('window.READY');
const pics = await p.evaluate(() => {
  const big = (c, k) => { const o = document.createElement('canvas'); o.width = c.width * k; o.height = c.height * k; const x = o.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, o.width, o.height); return o; };
  const lock = (size) => { const n = document.createElement('canvas'), [w, h, mid] = wordmark(n, size, 1), f = cloth(3), c = document.createElement('canvas'); c.width = w; c.height = Math.max(f.height, h + 12); const x = c.getContext('2d'); x.drawImage(f, Math.round(mid) - 30, 0); x.drawImage(n, 0, 10); return c; };
  const mark = (size) => { const n = document.createElement('canvas'), [w] = wordmark(n, size, 1, 'H'), f = cloth(3), c = document.createElement('canvas'); c.width = c.height = 88; const x = c.getContext('2d'); x.fillStyle = '#14151b'; x.fillRect(0, 0, 88, 88); x.drawImage(f, 14, 0); x.drawImage(n, 44 - Math.round(w / 2), 11); return c; };
  const name = (size) => { const n = document.createElement('canvas'); wordmark(n, size, 1); return n; };
  const L = lock(38), M = mark(38), N = name(38), S = name(27);
  return Object.fromEntries(Object.entries({ 'logo-banner-x4': big(L, 4), 'logo-banner-x8': big(L, 8), 'logo-name-x4': big(N, 4), 'logo-name-small-x1': S, 'emblem-528': big(M, 6) }).map(([k, c]) => [k, c.toDataURL()]));
});
for (const [k, u] of Object.entries(pics)) writeFileSync(`${out}/${k}.png`, Buffer.from(u.split(',')[1], 'base64'));
await b.close();
