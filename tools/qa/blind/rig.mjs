// One blind player's world: the real game from SITE (a repo snapshot), driven over HTTP by ./play.
import { createServer } from 'node:http';
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [,, SITE, DIR, PORT] = process.argv;
mkdirSync(DIR + '/shots', { recursive: true });
const { openWorld } = await import(pathToFileURL(SITE + '/tools/qa/local-world.mjs').href);
const world = await openWorld({ port: Number(PORT) + 1, tickMs: 5000, liveCalendar: false, dayTurns: true });
const { chromium } = await import(pathToFileURL(SITE + '/node_modules/playwright/index.mjs').href);
const t0 = Date.now(); let gameMin = 0, page = null, ctx = null, n = 0, errors = [];
const log = (o) => appendFileSync(DIR + '/log.jsonl', JSON.stringify({ real: Math.round((Date.now() - t0) / 1000), game: clock(), ...o }) + '\n');
let skipped = 0; const played = () => (Date.now() - t0) / 60000;
const clock = () => { const m = Math.round(played() + skipped); return 'day ' + (Math.floor(m / 1440) + 1) + ', ' + String(Math.floor((m % 1440) / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') + ' since start'; };
const p = await world.play({ account: 'newplayer', viewport: process.env.PHONE ? { width: 844, height: 390 } : { width: 1440, height: 810 } });
page = p.page; page.setDefaultTimeout(8000); ctx = page.context();
const wire = (pg) => { pg.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); log({ error: m.text().slice(0, 300) }); } }); pg.on('pageerror', (e) => log({ error: 'pageerror ' + e.message })); };
wire(page); world.url += '?ui=iron';
/* what a person can read and press on the screen now, with where it is (nothing hidden, no ids, no markup) */
const seen = () => page.evaluate(() => {
  const out = [], W = innerWidth, H = innerHeight;
  const top = (e, x, y) => { const h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h) || h.contains(e)); };
  const press = 'button,a,input,select,textarea,[role=button],[role=tab],[data-hs-act],[data-hs-open],[tabindex="0"],summary,label';
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let nd; const rows = [];
  while ((nd = words.nextNode())) {
    const s = nd.textContent.replace(/\s+/g, ' ').trim(); if (!s) continue; const el = nd.parentElement; if (!el || ['SCRIPT', 'STYLE', 'OPTION'].includes(el.tagName)) continue;
    const r = document.createRange(); r.selectNodeContents(nd); const b = r.getBoundingClientRect(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
    if (b.width < 2 || b.height < 2 || x < 0 || y < 0 || x > W || y > H) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || Number(cs.opacity) < .1 || (cs.pointerEvents !== 'none' && !top(el, x, y))) continue;
    rows.push({ y: Math.round(y), x: Math.round(x), s, b: el.closest(press) ? 1 : 0, off: !!(el.closest('button') || {}).disabled });
  }
  for (const e of document.querySelectorAll('input,select,textarea')) { const b = e.getBoundingClientRect(); const x = b.x + b.width / 2, y = b.y + b.height / 2; if (b.width < 4 || !top(e, x, y)) continue; rows.push({ y: Math.round(y), x: Math.round(x), s: (e.tagName === 'SELECT' ? 'dropdown: ' + (e.selectedOptions[0] || {}).textContent + ' {' + [...e.options].map((o) => o.textContent.trim()).join(' | ') + '}' : e.type === 'checkbox' ? 'checkbox ' + (e.checked ? 'on' : 'off') : 'box: ' + (e.value || e.placeholder || '')), b: 1 }); }
  rows.sort((a, c) => a.y - c.y || a.x - c.x); return rows.map((r) => `${r.b ? (r.off ? '[greyed] ' : '[press] ') : ''}${r.s}  @${r.x},${r.y}`);
});
const shot = async (tag = '') => { const f = DIR + '/shots/' + String(++n).padStart(4, '0') + (tag ? '-' + tag : '') + '.png'; await page.screenshot({ path: f, timeout: 20000 }); return f; };
const look = async () => { await page.waitForTimeout(700); const f = await shot(); const t = await seen(); log({ look: f, text: t.join('\n').slice(0, 5000) }); return `Time: ${clock()}\nPicture: ${f}\nWords you can see (press = clickable, @x,y = where):\n${t.join('\n')}`; };
const cmds = {
  look: async () => look(),
  click: async (a) => { const x = Number(a.x), y = Number(a.y); await page.mouse.move(x, y); await page.waitForTimeout(120); await page.mouse.click(x, y, { button: a.right ? 'right' : 'left' }); return look(); },
  hover: async (a) => { await page.mouse.move(Number(a.x), Number(a.y)); await page.waitForTimeout(900); return look(); },
  drag: async (a) => { await page.mouse.move(Number(a.x), Number(a.y)); await page.mouse.down(); await page.mouse.move(Number(a.x2), Number(a.y2), { steps: 12 }); await page.mouse.up(); return look(); },
  type: async (a) => { await page.keyboard.press('Control+A'); await page.keyboard.type(String(a.text)); return look(); },
  key: async (a) => { await page.keyboard.press(String(a.key)); return look(); },
  scroll: async (a) => { await page.mouse.move(Number(a.x), Number(a.y)); await page.mouse.wheel(0, Number(a.dy)); return look(); },
  choose: async (a) => { const h = await page.evaluateHandle(([x, y]) => document.elementFromPoint(x, y).closest('select') || document.elementFromPoint(x, y), [Number(a.x), Number(a.y)]); await h.asElement().selectOption({ label: String(a.text) }); return look(); },
  /* watching: real seconds */
  watch: async (a) => { const s = Math.min(90, Number(a.seconds) || 10); const pics = []; for (let i = 0; i < 2; i++) { await page.waitForTimeout(s * 500); pics.push(await shot('watch')); } const l = await look(); return 'While you watched: ' + pics.join(' ') + '\n' + l; },
  /* the page stays open and minutes pass */
  wait: async (a) => { const m = Math.min(240, Math.max(1, Number(a.minutes))); await world.wait(m); skipped += m; await page.waitForTimeout(3500); return look(); },
  /* the player closes the game and comes back later */
  leave: async (a) => { const h = Math.min(24, Math.max(0.1, Number(a.hours))); await shot('before-leaving'); await page.goto('about:blank'); for (let left = h * 60; left > 0.5; left -= 240) { const m = Math.min(240, left); await world.wait(m, { away: true }); skipped += m; } if (world.turnDay) await world.turnDay(); await page.goto(world.url, { waitUntil: 'load' }); await page.waitForTimeout(5000); return `You closed the game and came back ${h} hours later.\n` + await look(); },
  reload: async () => { await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(4000); return look(); },
  eval: async (a) => JSON.stringify(await page.evaluate(a.js), null, 1),   // dev only, never a blind player's
  state: async (a) => JSON.stringify((await world.db.query(a.q)).rows, null, 1),
};
let chain = Promise.resolve();
createServer((req, res) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { chain = chain.then(async () => {
  const a = JSON.parse(b || '{}'); if (a.cmd !== 'state') log({ cmd: a.cmd, ...a });
  try { const r = await cmds[a.cmd](a); res.end(String(r)); } catch (e) { log({ failed: a.cmd, why: String(e.message).slice(0, 300) }); res.end('That did not work: ' + String(e.message).split('\n')[0]); }
}); }); }).listen(Number(PORT), '127.0.0.1');
await page.goto(world.url, { waitUntil: 'load' }); await page.waitForTimeout(2500); await shot('start');
writeFileSync(DIR + '/ready', String(Date.now())); console.log('ready');
