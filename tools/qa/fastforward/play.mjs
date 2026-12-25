#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/fastforward/play.mjs — ONE PLAYER HELD OPEN, PRESSED A LINE AT A TIME: the play session before a release (docs/QUALITY_CHECKLIST.md §4).
//
//   node tools/qa/fastforward/ready.mjs --port 8787 --level 42 &       the world (READY)
//   node tools/qa/fastforward/play.mjs 8787 8900 1440x900 &            the player ("player ready"); then where the pictures go, the account, and `new` to stop at a new account's first screen
//   printf 'press Start Hunt\nwatch 30\nshot hunt\n' | curl -s --data-binary @- http://127.0.0.1:8900/
//
// One verb a line: press <words> | css, rcss, hcss <selector> | click, rclick, hover <x y> | key | type | scroll <x y d> | wait <s> | watch <minutes hunted
// with the page open> | away <minutes with it closed> | reload | size <1920x1080> | eval <js> | shot <name>. The answer says what words are new on the screen since the last line,
// and any page error. `press` takes the first match: with "(1 of 2)" in the answer, look at a picture and use click.
// mutant-anchors: none — a manual QA tool, no guard
// ════════════════════════════════════════════════════════════════════════
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { session } from './player.mjs';
const port = +(process.argv[2] || 8787), me = +(process.argv[3] || 8900), [w, h] = (process.argv[4] || '1440x900').split('x').map(Number), dir = process.argv[5] || join(tmpdir(), 'hearthrise-play', 'shots');
mkdirSync(dir, { recursive: true });
const s = await session({ port, account: process.argv[6] || 'ready', profile: join(tmpdir(), 'hearthrise-play', 'profile-' + me), viewport: { width: w, height: h } });
const { page } = s;
await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
let ahead = 0;
await page.context().exposeFunction('__ahead', () => ahead);
function clock(ms) {
  const c = globalThis.__c || (globalThis.__c = { ms: 0, on: false }); c.ms = Math.max(ms, c.ms); if (c.on) return; c.on = true;
  const D = Date, wall = Date.now; D.now = () => wall.call(D) + c.ms;
  globalThis.Date = new Proxy(D, { construct: (t, a, nt) => Reflect.construct(t, a.length ? a : [D.now()], nt), apply: () => new D(D.now()).toString() });
  const rp = performance.now.bind(performance), raf = requestAnimationFrame.bind(globalThis), set = setTimeout.bind(globalThis), clr = clearTimeout.bind(globalThis), T = new Map(); let ids = 1e6;
  performance.now = () => rp() + c.ms; globalThis.requestAnimationFrame = (f) => raf(() => f(performance.now()));
  const arm = (id, x) => { x.n = set(() => run(id, x), Math.max(0, x.due - performance.now())); };
  const run = (id, x) => { if (T.get(id) !== x) return; clr(x.n); if (x.every === null) T.delete(id); else { x.due = performance.now() + x.every; arm(id, x); } x.fn(...x.args); };
  const add = (fn, ms, args, ev) => { const id = ++ids, wt = Math.max(0, +ms || 0), x = { fn, args, every: ev ? Math.max(4, wt) : null, due: performance.now() + wt }; T.set(id, x); arm(id, x); return id; };
  const drop = (id) => { const x = T.get(id); if (x) { clr(x.n); T.delete(id); } else clr(id); };
  globalThis.setTimeout = (f, m, ...a) => typeof f === 'function' ? add(f, m, a, false) : set(f, m); globalThis.setInterval = (f, m, ...a) => add(f, m, a, true);
  globalThis.clearTimeout = drop; globalThis.clearInterval = drop;
  globalThis.__due = () => { const now = performance.now(); for (const [id, x] of [...T].sort((a, b) => a[1].due - b[1].due)) { if (T.get(id) !== x) continue; if (x.due <= now) { try { run(id, x); } catch (e) { console.error(e); } } else { clr(x.n); arm(id, x); } } };
}
const sleep = (m) => new Promise((r) => setTimeout(r, m));
const addClock = async () => { await page.addInitScript(clock, ahead); };
await addClock();
let seen = new Set(), n = 0;
const lines = async () => (await page.evaluate(() => document.body.innerText).catch(() => '')).split('\n').map((l) => l.trim()).filter((l) => /\p{L}{2}/u.test(l));
const fresh = async () => { const out = []; for (const l of await lines()) { const k = l.replace(/[\d.,:]+/g, '#'); if (!seen.has(k)) { seen.add(k); out.push(l); } } return out; };
const ctl = 'button, a, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="checkbox"], summary, label, li[data-hs-act], [data-hs-act]';
const find = async (words, scope) => {
  const root = scope ? page.locator(scope) : page;
  for (const f of [() => root.locator(ctl).filter({ has: page.getByText(words, { exact: true }) }), () => root.getByRole('button', { name: words, exact: true }), () => root.locator(`[aria-label="${words}"]`), () => root.locator(ctl).filter({ hasText: words }), () => root.getByText(words)]) { const l = f().locator('visible=true'); if (await l.count()) return l; }
  return null;
};
const V = {
  async press(a) { const [w, sc] = a.split('@@'); const l = await find(w.trim(), sc && sc.trim()); if (!l) return 'NOT FOUND "' + w + '"'; const c = await l.count(); await l.first().click(); await sleep(900); return 'pressed ' + w + (c > 1 ? ' (1 of ' + c + ')' : ''); },
  async css(a) { await page.locator(a).locator('visible=true').first().click(); await sleep(900); return 'clicked ' + a; },
  async rcss(a) { await page.locator(a).locator('visible=true').first().click({ button: 'right' }); await sleep(700); return 'rclicked ' + a; },
  async hcss(a) { await page.locator(a).locator('visible=true').first().hover(); await sleep(900); return 'hover ' + a; },
  async click(a) { await page.mouse.click(...a.split(' ').map(Number)); await sleep(900); return 'click ' + a; },
  async rclick(a) { await page.mouse.click(...a.split(' ').map(Number), { button: 'right' }); await sleep(700); return 'rclick ' + a; },
  async hover(a) { await page.mouse.move(...a.split(' ').map(Number), { steps: 5 }); await sleep(900); return 'hover ' + a; },
  async key(a) { await page.keyboard.press(a); await sleep(900); return 'key ' + a; },
  async type(a) { await page.keyboard.type(a); await sleep(400); return 'typed'; },
  async scroll(a) { const [x, y, d] = a.split(' ').map(Number); await page.mouse.move(x, y); await page.mouse.wheel(0, d); await sleep(500); return 'scrolled'; },
  async wait(a) { await sleep(+a * 1000); return 'waited'; },
  async watch(a) { for (let i = 0; i < +a; i++) { ahead += 60000; await page.evaluate(clock, ahead); await s.door('days', { n: 1 / 1440 }); await page.evaluate(() => globalThis.__due()); await sleep(350); } await sleep(1500); await addClock(); return 'watched ' + a; },
  async away(a) { await page.goto('about:blank'); for (let left = +a; left > 0; left -= 120) { const m = Math.min(120, left); await s.door('days', { n: m / 1440 }); ahead += m * 60000; } await addClock(); await page.goto(s.base + '/play.html'); await page.waitForSelector('.hs-launchers, [data-id-hero], [data-app="play"]', { timeout: 40000 }); await s.enter(); await sleep(5000); seen = new Set(); return 'away ' + a; },
  async reload() { await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.hs-launchers, [data-id-hero], [data-app="play"]', { timeout: 40000 }); await s.enter(); await sleep(4000); return 'reloaded'; },
  async eval(a) { return JSON.stringify(await page.evaluate(a)); },
  async size(a) { const [width, height] = a.split('x').map(Number); await page.setViewportSize({ width, height }); await sleep(1200); return 'size ' + a; },
  async forget() { seen = new Set(); return ''; },
  async shot(a) { const f = `${dir}/${a || String(++n).padStart(3, '0')}.png`; await page.screenshot({ path: f }); return 'SHOT ' + f; },
};
await s.ensureSignedIn(); if (process.argv[7] !== 'new') await s.enter(); await sleep(4000);
page.setDefaultTimeout(8000);   // a press that finds nothing answers soon; the first sign-in on a busy machine may take longer
let q = Promise.resolve();
createServer((req, res) => { let b = ''; req.on('data', (c) => b += c); req.on('end', () => { q = q.then(async () => {
  const out = [];
  for (const line of b.split('\n').map((l) => l.trim()).filter(Boolean)) { const i = line.indexOf(' '), v = i < 0 ? line : line.slice(0, i), a = i < 0 ? '' : line.slice(i + 1); try { out.push(V[v] ? await V[v](a) : 'no verb ' + v); } catch (e) { out.push('FAILED ' + line + ': ' + String(e.message).split('\n')[0]); } const f = v === 'shot' ? [] : await fresh(); if (f.length) out.push('   + ' + f.slice(0, 60).join(' | ').slice(0, 3500)); }
  const er = s.errors.splice(0); if (er.length) out.push('ERRORS ' + er.slice(0, 5).join(' || ').slice(0, 600));
  res.end(out.join('\n') + '\n'); }); }); }).listen(me, '127.0.0.1', () => console.log('player ready'));
