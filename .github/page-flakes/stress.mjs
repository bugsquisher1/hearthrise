// node stress.mjs <root> <minutes> [trace dir] — a COLD browser each time, boss-call-window's open() as written, up to the row's click.
// Says, for every row click over 1.5 s, who was alive meanwhile: Node's loop, the page's timers, the page's frames, a worker.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = process.argv[2], MINUTES = Number(process.argv[3] || 5), TRACE = process.argv[4] || null;
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { chromium } = createRequire(join(ROOT, 'tests/x.mjs'))('playwright');
const { serve, SDK_STUB } = await imp('tests/_client-harness.mjs');
const { launchOptions } = await imp('tests/_chrome.mjs');
const { pinFonts } = await imp('tests/_test-fonts.mjs');
const BASE_ENV = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const QUOTE = { call: 'rat_king', available: true, why: null, who: null, price: 50, fight_fee: 50, fee_pm: 1000, event: null, fight_stamina_ms: 120000, max_fights: 40, limit_ms: 600000,
  stamina_ms: 28800000, covers: 12, heroes: 1, seats: 1, alone: true, drops: [{ item: 'rat_tail', ppm: 1000000, band: 'common' }],
  danger: { boss_level: 25, under: 0, lowest: 31, tank: true, healer: true, no_food: 0 },
  totals: { fee: Array.from({ length: 40 }, (_, i) => (i + 1) * 50 + 7), stamina_ms: Array.from({ length: 40 }, (_, i) => (i + 1) * 120000 + 30000) } };
let nodeGaps = [], lastBeat = Date.now();
setInterval(() => { const t = Date.now(); if (t - lastBeat > 300) nodeGaps.push([lastBeat, t - lastBeat]); lastBeat = t; }, 25);
const end = Date.now() + MINUTES * 60000;
const took = [];
let n = 0, slow = 0;
if (TRACE) mkdirSync(TRACE, { recursive: true });
while (Date.now() < end) {
  n++;
  const { server, port } = await serve({});
  const browser = await chromium.launch(launchOptions({ headless: true }));
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  if (TRACE) await browser.startTracing(page, { categories: ['toplevel', 'cc', 'viz', 'gpu', 'blink', 'v8.execute', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'benchmark', 'loading'] });
  await page.addInitScript(() => {
    if (window !== top) return;
    const P = window.__p = { raf: [], timer: [], worker: [], long: [], rects: [] };
    const beat = (list, over) => { let last = Date.now(); return () => { const t = Date.now(); if (t - last > over) list.push([last, t - last]); last = t; }; };
    const r = beat(P.raf, 250), t = beat(P.timer, 250);
    const frame = () => { r(); const el = document.querySelector('.hw-hunt[data-hunt="millrace_sewer"]'); if (el) { const b = el.getBoundingClientRect(); const k = b.left.toFixed(1) + ',' + b.top.toFixed(1); const L = P.rects; if (!L.length || L[L.length - 1][1] !== k) L.push([Date.now(), k]); } requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
    setInterval(t, 20);
    new PerformanceObserver((l) => { for (const e of l.getEntries()) P.long.push([Math.round(performance.timeOrigin + e.startTime), Math.round(e.duration), Math.round(performance.timeOrigin + e.renderStart), Math.round(e.blockingDuration), (e.scripts || []).map((s) => (s.sourceURL || '').split('/').pop().split('?')[0] + ':' + s.sourceFunctionName + ' ' + Math.round(s.duration))]); }).observe({ type: 'long-animation-frame', buffered: true });
  });
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  let v = 1;
  const env = Object.assign(clone(BASE_ENV), { hunt: null, party: null, hunt_track: null, hunt_events: null, hunt_analyzer: null });
  env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null });
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    if (name === 'hr_load' || name === 'hr-accrue') return json(Object.assign(clone(env), { version: ++v, ok: true }));
    if (name === 'hr_boss_call_view') return json({ ok: true, quote: QUOTE });
    return json({ ok: true });
  });
  nodeGaps = [];
  await page.goto('http://127.0.0.1:' + port + '/play.html', { waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await page.waitForFunction(() => document.querySelector('[data-app="play"][data-slot="0"]'));
  const tp = Date.now();
  await page.click('[data-app="play"][data-slot="0"]');
  await page.waitForFunction(() => document.querySelector('.hs-launchers'));
  await page.click('[data-hs-open="hunts"]');
  const c0 = Date.now();
  let err = '';
  try { await page.click('.hw-hunt[data-hunt="millrace_sewer"]', { timeout: 45000 }); } catch (e) { err = e.message.split('\n').slice(0, 14).join(' / '); }
  const ms = Date.now() - c0;
  took.push(ms);
  if (ms > 1500 || err) {
    slow++;
    const p = await Promise.race([page.evaluate(() => window.__p), new Promise((ok) => setTimeout(() => ok(null), 10000))]);
    const rel = (l) => (l || []).filter(([t]) => t > tp - 500).map(([t, ...x]) => [t - c0, ...x]);
    console.log(`SLOW #${n}: row click ${ms} ms ${err}\n  play at ${tp - c0}; node gaps ${JSON.stringify(rel(nodeGaps))}`);
    if (p) console.log(`  raf ${JSON.stringify(rel(p.raf))}\n  timer ${JSON.stringify(rel(p.timer))}\n  loaf ${JSON.stringify((p.long || []).filter(([t]) => t > tp - 500).map(([t, d, rs, b, s]) => [t - c0, d, rs - c0, b, s]))}\n  rects ${JSON.stringify(rel(p.rects))}`);
    else console.log('  the page did not answer for 10 s');
    if (TRACE) { const buf = await browser.stopTracing(); writeFileSync(join(TRACE, `trace-${n}-${ms}.json`), buf); }
  } else if (TRACE) await browser.stopTracing();
  await browser.close();
  server.closeAllConnections?.();
  server.close();
}
took.sort((a, b) => a - b);
console.log(`${n} opens, ${slow} slow; row click median ${took[took.length >> 1]} ms, p95 ${took[Math.floor(took.length * 0.95)]} ms, max ${took[took.length - 1]} ms`);
process.exit(0);
