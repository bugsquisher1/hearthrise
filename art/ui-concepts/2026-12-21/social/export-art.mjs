// Writes the approved social screens' drawn pieces to assets/ui/iron/social/ (1 art px each) from this prototype's own drawing code.
//   node art/ui-concepts/2026-12-21/social/export-art.mjs
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..'), OUT = join(ROOT, 'assets/ui/iron/social');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = createServer(async (q, r) => {
  try { const p = decodeURIComponent(q.url.split('?')[0]); r.setHeader('content-type', TYPE[extname(p)] || 'application/octet-stream'); r.end(await readFile(join(ROOT, p))); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const b = await chromium.launch(process.env.HR_CHROME ? { executablePath: process.env.HR_CHROME } : {}), page = await b.newPage({ viewport: { width: 1366, height: 768 } });
await page.goto('http://localhost:' + srv.address().port + '/art/ui-concepts/2026-12-21/social/index.html#rev=0&win=party');
await page.waitForFunction(() => document.body.dataset.ready === '1');
const files = await page.evaluate(async () => {
  /* the prototype's own top-level names, reached through one indirect eval */
  const P = (0, eval)('({ hall, campLight, campPaint, flames, banner, CLOTH, ART2, parchment, wall, guideFig, rng, px, cloth })'), out = {};
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const put = (n, c) => { out[n] = c.toDataURL('image/png').split(',')[1]; };
  const strip = (w, h, n, draw) => { const c = mk(w * n, h), x = c.getContext('2d'); for (let i = 0; i < n; i++) { const f = mk(w, h); draw(f.getContext('2d'), i, f); x.drawImage(f, i * w, 0); } return c; };
  const img = async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = mk(i.naturalWidth, i.naturalHeight); c.getContext('2d').drawImage(i, 0, 0); return c; };
  put('hall', P.hall());
  put('light', P.campLight());
  put('fire', strip(40, 44, 24, (x, i) => P.campPaint(x, i)));
  put('torch', strip(16, 24, 24, (x, i) => { x.translate(8, 0); P.flames(x, 22, [[-2, 8, 2.2, 1], [2, 9, 2.2, 2.4], [0, 15, 3.3, 0]], i, .8); }));
  /* one row a cloth and a width: 1 to 4 seats across, the viewer's red first */
  const cl = [P.CLOTH.me, P.CLOTH[0], P.CLOTH[1], P.CLOTH[2]], bn = mk(392, 25 * 16), bx = bn.getContext('2d');
  cl.forEach((c, k) => [1, 2, 3, 4].forEach((n, i) => bx.drawImage(P.banner(n * 200 - 16, c), 0, (k * 4 + i) * 25)));
  put('banners', bn);
  for (const [n, k] of [['post', 'post'], ['lantern-on', 'lit'], ['lantern-off', 'dark'], ['star-on', 'star1'], ['star-off', 'star0'], ['more', 'more'], ['crown', 'crown'], ['crown-sewn', 'stitch'], ['guide-tracker', 'tracker'], ['guide-drillmaster', 'drillmaster']]) put(n, await img(P.ART2[k].src || P.ART2[k]));
  put('letter', P.parchment(130, 164, 'Wren'));
  put('note', P.parchment(118, 58, ''));
  const stick = await img(P.px(12, 22, (r) => { r(4, 6, 4, 14, '#050607'); r(5, 6, 2, 13, '#6b5632'); r(2, 5, 8, 4, '#050607'); r(3, 6, 6, 2, '#8f7445'); r(1, 14, 10, 3, '#050607'); r(2, 15, 8, 1, '#4a505a'); }));
  const cw = P.wall(120, 165, [[14, 40], [106, 40]]);
  for (const X of [8, 100]) cw.getContext('2d').drawImage(stick, X, 43);
  put('wall', cw);
  /* the clan's cloth: a tag's number modulo 12 picks its dye and division, the letters are the game's to write; the last has no tag */
  const seedOf = (tag) => [...tag].reduce((n, q) => (n * 31 + q.charCodeAt(0)) % 9973, 7), AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', tags = [];
  for (const a of AZ) for (const c of AZ) tags[seedOf(a + c) % 12] ??= a + c;
  const bare = (0, eval)('(' + P.cloth.toString().replace('g.fillText(tag,W/2,16)', '0') + ')'), cs = mk(80 * 13, 138);
  [...tags, ''].forEach((tag, i) => cs.getContext('2d').drawImage(bare(tag), i * 80, 0));
  put('cloths', cs);
  const st = P.wall(301, 111, [[22, 34], [279, 34]], 102), x = st.getContext('2d'), r = (X, Y, w, h, c) => { x.fillStyle = c; x.fillRect(X, Y, w, h); };
  for (const X of [16, 273]) x.drawImage(stick, X, 37);
  for (const [X, Y, w] of [[34, 86, 78], [190, 90, 78], [108, 78, 86]]) {
    r(X - 1, Y - 1, w + 2, 108 - Y, '#050607'); r(X, Y, w, 3, '#8a857a'); r(X, Y, w, 1, '#a8a296'); r(X, Y + 3, w, 104 - Y, '#5b5851'); r(X, Y + 3, w, 1, '#36342f'); r(X, Y + 4, 1, 102 - Y, '#6f6b62'); r(X + w - 1, Y + 4, 1, 102 - Y, '#36342f');
    const q = P.rng(X); for (let i = 0; i < 26; i++) r(X + 2 + Math.floor(q() * (w - 5)), Y + 5 + Math.floor(q() * (98 - Y)), 2, 1, q() < .5 ? '#514e48' : '#67635b');
  }
  put('steps', st);
  for (const [n, a] of [['shadow-far', 14], ['shadow-near', 12]]) { const c = mk(30, 7), g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.55)'; for (let y = -3; y <= 3; y++) { const w = Math.round(a * Math.sqrt(1 - y * y / 12)); g.fillRect(15 - w, 3 + y, w * 2, 1); } put(n, c); }
  return { out, tick: null };
});
/* the two hired guides, each idle frame as the camp lights it */
const figs = await page.evaluate(() => {
  const P = (0, eval)('({ guideFig, DRILL, sheets, get TICK() { return TICK; }, set TICK(v) { TICK = v; } })'), out = {};
  for (const [id, n] of [['tracker', P.sheets.tracker.rows['idle:s'].n], ['drillmaster', P.DRILL.length]]) {
    P.TICK = []; const c = P.guideFig(id), t = P.TICK[0], s = document.createElement('canvas'); s.width = c.width * n; s.height = c.height;
    for (let i = 0; i < n; i++) { t(i * 3); s.getContext('2d').drawImage(c, i * c.width, 0); }
    out['figure-' + id] = s.toDataURL('image/png').split(',')[1];
  }
  return out;
});
await b.close(); srv.close();
await mkdir(OUT, { recursive: true });
for (const [n, d] of Object.entries({ ...files.out, ...figs })) await writeFile(join(OUT, n + '.png'), Buffer.from(d, 'base64'));
console.log(Object.keys({ ...files.out, ...figs }).length + ' pieces');
