// THE DOOR'S PICTURES, BAKED FOR THE GAME: what scene.js draws by hand (the square with its notice board, the banner's 24 frames of wind, the
// night smoke, the chimney's puffs, the forged name at three strengths of firelight), written once as PNGs under assets/ui/iron/door/, so the
// game ships pictures and not the brush. Run from the repo root: node art/ui-concepts/2026-12-21/first-steps/bake-door.mjs
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname, normalize } from 'node:path';

const { chromium } = createRequire('/')('playwright');
const ROOT = process.cwd(), OUT = join(ROOT, 'assets/ui/iron/door');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => {
  try { const p = normalize(decodeURIComponent(q.url.split('?')[0])); r.setHeader('content-type', TYPES[extname(p)] || 'text/plain'); r.end(readFileSync(join(ROOT, p))); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const at = 'http://127.0.0.1:' + srv.address().port + '/art/ui-concepts/2026-12-21/first-steps/index.html#screen=signin&still=1&rev=0';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
await page.goto(at);
await page.waitForFunction('window.READY');
const got = await page.evaluate(() => {
  const url = (c) => c.toDataURL('image/png'), sheet = (list, w, h) => { const c = el('canvas'); c.width = w * list.length; c.height = h; const x = c.getContext('2d'); list.forEach((f, i) => x.drawImage(f, i * w, 0)); return c; };
  SC.breeze(el('canvas').getContext('2d'), 0);
  const cloths = Array.from({ length: FLAG.N }, (_, n) => cloth(n)), puffs = SC.puffs, big = Math.max(...puffs.map((p) => p.width));
  const smoke = el('canvas'); smoke.width = 80 * 16; smoke.height = 122; smoke.getContext('2d').drawImage(SC.smoke, 0, 0);
  const marks = SC.names, w = marks[0].width, h = marks[0].height;
  return { files: { square: url(SC.src.canvas), smoke: url(smoke), banner: url(sheet(cloths, FLAG.W + 14, FLAG.H + 8)), puffs: url(sheet(puffs, big, big)), name: url(sheet(marks, w, h)) },
    facts: { banner: [FLAG.W + 14, FLAG.H + 8], puff: [big, puffs.map((p) => p.width)], mark: ST.mark } };
});
mkdirSync(OUT, { recursive: true });
for (const [n, u] of Object.entries(got.files)) writeFileSync(join(OUT, n + '.png'), Buffer.from(u.split(',')[1], 'base64'));
console.log(JSON.stringify(got.facts));
await browser.close(); srv.close();
