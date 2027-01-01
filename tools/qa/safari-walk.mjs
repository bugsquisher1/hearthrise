#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/safari-walk.mjs — THE GAME IN SAFARI'S ENGINE, ON AN IPHONE AND AN IPAD, HELD UPRIGHT AND SIDEWAYS (2026-12-24; the new phone screens 2027-01-01).
//
//   node tools/qa/safari-walk.mjs                       WebKit, every device below; exit 0 clean, 1 a fault, 2 harness
//   node tools/qa/safari-walk.mjs --engines chromium    the same walk where WebKit is not installed (a check of the walk itself)
//   node tools/qa/safari-walk.mjs --engines webkit,chromium   both: a fault Chromium does not have is marked "Safari only"
//   ... --devices "iPhone 15 landscape"   ... --out DIR (screenshots and report.json; default: the temp folder)
//
// Every other browser test runs in Chromium (tests/perf-budget.mjs also measures Firefox), so a fault only Safari has reached a
// player first. This plays the real page on the local world (tools/qa/local-world.mjs, nothing leaves the machine): the sign-up
// and sign-in screens, town, every window a settled Level 25 hero can open, a hunt that fights, leaving it, and a reload.
//   ... --sheets   with both engines: each picture beside the other engine's, on JPEG sheets in the log too (base64 between
//                  SHEET lines), for a reader with the log and no way to the artifact
//
//   SW-1 the page raises no error and asks for no file it lacks
//   SW-2 the world is drawn: its canvas holds a picture, in town and in a hunt, and the hunt's picture moves
//   SW-3 each window opens with words in it, lies inside the screen, and closes by a tap on its own close, or on the Hearth where the phone's screens are drawn
//   SW-4 the page itself never scrolls sideways
//   SW-5 the hunt starts by taps, and Leave ends it
//   SW-6 a reload keeps the player signed in and comes back to the game
//   SW-7 no list of choices is left to WebKit's own drawing (a white box, its words unreadable)
//   SW-8 no press in a window stands outside the box that holds it
//   SW-9 the action bar's icons are 32 px or more, and the Burning Tower shows 200 px of its shaft or more
//   SW-10 the fight settings stand on the screen, and nothing lies over the action bar
// WebKit here is Playwright's build on Linux: Safari's engine, not Safari. It has no notch, no address bar and no on-screen keyboard.
// Runs nightly in .github/workflows/safari-walk.yml, never on a release. WebKit: `npx playwright install --with-deps webkit`.
// mutant-anchors: none — a nightly walk of the real page, no guard of the source; --selftest plants a fault for each rule
// ════════════════════════════════════════════════════════════════════════
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, devices } from 'playwright';
import { openWorld } from './local-world.mjs';
import { launchOptions } from '../../tests/_chrome.mjs';
import { settleHero } from './settled-hero.mjs';
import { SHELL_WINDOWS } from '../../src/data/shell-windows.js';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i < 0 ? d : argv[i + 1]; };
const ENGINES = opt('--engines', 'webkit').split(',');
const DEVICES = opt('--devices', 'iPhone 15,iPhone 15 landscape,iPhone SE,iPad Pro 11 landscape,iPad Mini').split(',').map((s) => s.trim());
const OUT = resolve(opt('--out', join(tmpdir(), 'safari-walk')));
const HUNT = 'millrace_sewer';
/* no icon and no word of their own here: the return card needs an absence, and Configure action is a page of Hunt Preparation with its own Back.
   The Christmas gift is only for accounts made before 2026-12-27 06:00 UTC (3220-gift-looks-all.sql): for the walk's brand-new one it closes itself */
const NOT_ALONE = new Set(['away', 'configure-action', 'gift']);
/* no door leads here on the phone's screens: a computer's wide page, a creature's own window (the Book opens instead), and a report with no hunt behind it */
const NOT_PHONE = new Set(['all-heroes', 'monster', 'hunt-summary']);
const SELFTEST = argv.includes('--selftest');
for (const d of DEVICES) if (!devices[d]) { console.error('safari-walk: Playwright knows no device "' + d + '"'); process.exit(2); }

/* ── WHAT THE PAGE SAYS ─────────────────────────────────────────────── */
/** The world's canvas: how many colours a 48 x 48 read of it holds (a blank one holds one), and a hash of that read. */
const readWorld = (page) => page.evaluate(() => {
  const from = [...document.querySelectorAll('.world-stage canvas')].filter((c) => c.width > 1).sort((a, b) => b.width * b.height - a.width * a.height)[0];
  if (!from) return { colours: 0, hash: 0 };
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d');
  g.drawImage(from, 0, 0, 48, 48);
  const d = g.getImageData(0, 0, 48, 48).data, seen = new Set();
  let hash = 0;
  for (let i = 0; i < d.length; i += 4) { const v = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; seen.add(v); hash = (hash * 31 + v) | 0; }
  return { colours: seen.size, hash };
});
const sideways = (page) => page.evaluate(() => {
  const e = document.scrollingElement || document.documentElement;
  return e.scrollWidth - e.clientWidth;
});
const readWindow = (page, id) => page.evaluate((id) => {
  const w = document.querySelector('[data-hs-win="' + id + '"]');
  if (!w) return null;
  const r = w.getBoundingClientRect();
  const close = [...w.querySelectorAll('[data-hs-close]'), ...document.querySelectorAll('.ph-hearth')].find((b) => b.offsetParent);
  return { words: (w.innerText || '').split(/\s+/).filter((s) => /\p{L}{2,}/u.test(s)).length,
    left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom),
    screen: [innerWidth, innerHeight], close: !!close };
}, id);

const readDrawn = (page, id, webkit) => page.evaluate(([id, webkit]) => {
  const w = document.querySelector('[data-hs-win="' + id + '"]'), seen = (e) => e.offsetParent && e.getBoundingClientRect().width > 0;
  if (!w) return { lists: 0, spilled: [], small: [] };
  const lists = webkit ? [...w.querySelectorAll('select')].filter((s) => seen(s) && getComputedStyle(s).appearance !== 'none').length : 0;
  const spilled = [...w.querySelectorAll('button')].filter(seen).map((b) => {
    const cs = getComputedStyle(b), bare = cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.backgroundImage === 'none' && !parseFloat(cs.borderLeftWidth), pad = (e) => (bare ? parseFloat(e) || 0 : 0), q = b.getBoundingClientRect();
    const r = { left: q.left + pad(cs.paddingLeft), right: q.right - pad(cs.paddingRight) }, box = b.parentElement.getBoundingClientRect(),   /* a press with no frame is its words: its room for a finger may hang out */
      scrolls = b.parentElement.scrollWidth > b.parentElement.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(b.parentElement).overflowX);
    return { words: (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 40), px: scrolls || !box.width || getComputedStyle(b).position === 'absolute' ? 0 : Math.round(Math.max(box.left - r.left, r.right - box.right)) };
  }).filter((s) => s.px > 4);
  const of = (sel, low) => [...document.querySelectorAll(sel)].filter(seen).map((e) => [sel, Math.round(Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)), low]);
  const small = of('.hb-slot .hh-icon:not(.is-glyph)', 32).concat(id === 'tower' ? of('.tt-climb-stage', 200) : []).filter(([, px, low]) => px < low);
  return { lists, spilled, small };
}, [id, webkit]);

/** The action bar's own presses that run off the screen, and the slots another widget lies on. */
const readBar = (page) => page.evaluate(() => {
  const r = (e) => e.getBoundingClientRect(), name = (e) => (e.innerText || e.getAttribute('aria-label') || e.className).trim().slice(0, 30);
  const off = [...document.querySelectorAll('.hb-plaque > .hb-pl-row button')].filter((e) => e.offsetParent && (r(e).right > innerWidth + 1 || r(e).left < -1)).map(name);
  const bar = document.querySelector('.hb-bar'), top = bar && bar.offsetParent ? r(bar).top : Infinity;
  const over = [...document.querySelectorAll('[data-hs-widget="online"], [data-hs-widget="chat-peek"]')].filter((e) => e.offsetWidth && r(e).bottom > top && r(e).right > r(bar).left).map((e) => e.getAttribute('data-hs-widget'));
  return { off, over };
});

/** A ResizeObserver loop names no file, so each observer keeps where it was made and the log names those that ran in the looping frame. */
function nameTheLoop() {
  const Real = window.ResizeObserver, at = [];
  window.ResizeObserver = class extends Real {
    constructor(run) {
      const made = (new Error().stack || '').split('\n').map((l) => (/src\/[^?\s)]+(\?[^:]*)?:\d+/.exec(l) || [''])[0].replace(/\?[^:]*/, '')).filter(Boolean)[0] || '?';
      super((list, ro) => { at.push([performance.now(), made + ' on ' + [...new Set(list.map((e) => e.target.className || e.target.tagName))].join(', ')]); if (at.length > 40) at.shift(); run(list, ro); });
    }
  };
  window.addEventListener('error', (e) => {
    if (/ResizeObserver loop/.test(e.message)) console.log('RO-LOOP ' + [...new Set(at.filter(([t]) => performance.now() - t < 60).map(([, s]) => s))].join(' | '));
  });
}

/* ── THE RULES, pure ────────────────────────────────────────────────── */
/** Playwright refuses what leaves the machine (telemetry, push), and the browser logs each refusal: the harness's own noise. */
const NOISE = /ERR_FAILED|ERR_BLOCKED|due to access control checks|Blocked by|cancelled|Load cannot follow|sentry|posthog/i;
export const pageFaults = (errors, missed) => [...new Set(errors.filter((e) => !NOISE.test(e)))].map((e) => 'SW-1 page error: ' + e.slice(0, 300))
  .concat([...new Set(missed)].map((f) => 'SW-1 a file the page asked for is missing: ' + f));
export const worldFaults = (where, a) => (a.colours >= 12 ? [] : [`SW-2 the world is not drawn in ${where} (${a.colours} colours)`]);
export const windowFaults = (id, w) => {
  if (!w) return [`SW-3 ${id} did not open`];
  const out = [];
  if (w.words < 1) out.push(`SW-3 ${id} opened with no words in it`);
  if (w.left < -1 || w.top < -1 || w.right > w.screen[0] + 1 || w.bottom > w.screen[1] + 1) {
    out.push(`SW-3 ${id} runs off the screen (${w.left},${w.top} to ${w.right},${w.bottom} on ${w.screen.join('x')})`);
  }
  if (!w.close) out.push(`SW-3 ${id} shows no close`);
  return out;
};
/** `lists`: the choices the browser still draws its own way; `spilled`: the presses that stand outside the box that holds them;
 * `small`: the pieces drawn under their least size, as [selector, px, least]. */
export const drawnFaults = (id, d) => (d.lists ? [`SW-7 ${id}: ${d.lists} list(s) of choices left to Safari's own white box`] : [])
  .concat(d.spilled.map((s) => `SW-8 ${id}: "${s.words}" stands ${s.px} px outside its box`))
  .concat(d.small.slice(0, 1).map(([sel, px, low]) => `SW-9 ${id}: ${sel} is ${px} px, under its ${low}`));
export const barFaults = (b) => (b.off.length ? [`SW-10 off the screen's edge on the action bar: ${b.off.join(', ')}`] : [])
  .concat(b.over.length ? [`SW-10 over the action bar: ${b.over.join(', ')}`] : []);
export const panFaults = (where, px) => (px > 1 ? [`SW-4 the page scrolls ${px} px sideways ${where}`] : []);

function selftest() {
  const good = { words: 9, left: 0, top: 0, right: 700, bottom: 343, screen: [734, 343], close: true };
  const cases = [
    ['SW-1', pageFaults(['TypeError: x is not a function'], []), pageFaults(['net::ERR_FAILED'], [])],
    ['SW-1', pageFaults([], ['/src/gone.js']), pageFaults([], [])],
    ['SW-2', worldFaults('town', { colours: 1 }), worldFaults('town', { colours: 300 })],
    ['SW-3', windowFaults('shop', null), windowFaults('shop', good)],
    ['SW-3', windowFaults('shop', { ...good, words: 0 }), []],
    ['SW-3', windowFaults('shop', { ...good, bottom: 400 }), []],
    ['SW-3', windowFaults('shop', { ...good, close: false }), []],
    ['SW-4', panFaults('in town', 14), panFaults('in town', 0)],
    ['SW-7', drawnFaults('shop', { lists: 2, spilled: [], small: [] }), drawnFaults('shop', { lists: 0, spilled: [], small: [] })],
    ['SW-8', drawnFaults('talents', { lists: 0, spilled: [{ words: 'Allocate Manually', px: 36 }], small: [] }), []],
    ['SW-10', barFaults({ off: ['Defensive'], over: [] }), barFaults({ off: [], over: [] })],
    ['SW-10', barFaults({ off: [], over: ['online'] }), []],
    ['SW-9', drawnFaults('tower', { lists: 0, spilled: [], small: [['.tt-climb-stage', 140, 220]] }), []],
  ];
  const bad = cases.filter(([id, red, green]) => !(red.length && red.every((r) => r.startsWith(id)) && !green.length));
  console.log(bad.length ? 'safari-walk --selftest: RED ' + JSON.stringify(bad) : `safari-walk --selftest: ${cases.length} planted faults read, the clean ones pass`);
  process.exit(bad.length ? 1 : 0);
}
if (SELFTEST) selftest();

/* ── THE WALK ───────────────────────────────────────────────────────── */
const world = await openWorld({ tickMs: false });
const sql = async (q, a) => (await world.db.query(q, a)).rows;
const press = (page, sel) => page.locator(sel).locator('visible=true').first().tap({ timeout: 8000 });
let settled = false;

async function walk(engine, name) {
  const slug = (engine + '-' + name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const shots = join(OUT, slug), faults = [], windows = {}, note = (list) => faults.push(...list), from = world.asked.missed.length;
  const t0 = Date.now(), say = (s) => console.log(`  ${slug} ${Math.round((Date.now() - t0) / 1000)} s: ${s}`);
  /** One step of the walk: a throw is that rule's fault and a picture, and the walk goes on. */
  const step = async (rule, what, run) => {
    try { await run(); say(what); } catch (e) {
      note([`${rule} ${what}: ${String(e.message || e).split('\n')[0]}`]);
      await p.shot('failed-' + what.replace(/[^a-z]+/gi, '-').slice(0, 30)).catch(() => {});
    }
  };
  const p = await world.play({ account: 'settled', engine, device: devices[name], shots });
  const page = p.page;
  page.setDefaultTimeout(30000);
  await page.addInitScript(nameTheLoop);
  const ready = async () => {
    const play = await page.$('[data-app="play"][data-slot="0"]');
    if (play) await press(page, '[data-app="play"][data-slot="0"]');
    await page.waitForSelector('.hs-launchers, .ph-base');
    /* Safari's engine is slower in: the town stands under the way in until its first picture is drawn (2027-01-01: "Entering" was read as an undrawn world). One never drawn is SW-2's to say */
    for (let i = 0; i < 40 && (await readWorld(page)).colours < 12; i++) await page.waitForTimeout(500);
    await page.waitForTimeout(2500);
  };
  if (!settled) { await settleHero(p, sql); settled = true; await p.reload(); }
  await p.shot('signed-in');
  await ready();
  const phone = await page.evaluate(() => document.documentElement.hasAttribute('data-phone'));
  await p.shot('town');
  say('signed in, in town');
  note(worldFaults('town', await readWorld(page)));
  note(panFaults('in town', await sideways(page)));
  note(barFaults(await readBar(page)));

  page.on('console', (m) => { if (m.text().startsWith('RO-LOOP')) { say(m.text()); note(['SW-1 a layout loop: ' + m.text().slice(8, 260)]); } });
  let heard = p.errors.length;
  for (const w of SHELL_WINDOWS.filter((x) => !NOT_ALONE.has(x.id) && !(phone && NOT_PHONE.has(x.id)))) {
    const asked = await page.evaluate((id) => {
      document.querySelectorAll('[data-hs-close], .ph-hearth').forEach((b) => { if (b.offsetParent) b.click(); });
      const b = document.createElement('button');
      b.setAttribute('data-hs-open', id);
      document.querySelector('.ph-menu, .hs-launchers').appendChild(b);
      b.click();
      b.remove();
    }, w.id).then(() => true);
    const up = asked && await page.waitForSelector('[data-hs-win="' + w.id + '"]', { timeout: 2500 }).then(() => true, () => false);
    if (!up) { windows[w.id] = null; continue; }   // not this hero's to open: held against the other engines and the floor below
    await page.waitForFunction((id) => { const e = document.querySelector('[data-hs-win="' + id + '"]'); return !!e && e.getAnimations().every((x) => x.playState !== 'running' || x.effect.getTiming().iterations === Infinity); }, w.id, { timeout: 5000 }).catch(() => {});   // at rest, its slide done; one that never rests is read where it stands
    await page.waitForTimeout(600);
    const seen = await readWindow(page, w.id);
    windows[w.id] = seen;
    note(windowFaults(w.id, seen));
    note(drawnFaults(w.id, await readDrawn(page, w.id, engine === 'webkit')));
    note(panFaults('with ' + w.id + ' open', await sideways(page)));
    if (p.errors.length > heard) say('page error with ' + w.id + ' open: ' + p.errors.slice(heard).join(' | ').slice(0, 300));
    heard = p.errors.length;
    await p.shot('window-' + w.id);
    await step('SW-3', w.id + ' closes by a tap', async () => {
      const own = page.locator('[data-hs-win="' + w.id + '"] [data-hs-close]').locator('visible=true');
      if (await own.count()) await own.first().tap({ timeout: 8000 }); else await press(page, '.ph-hearth');
      await page.waitForSelector('[data-hs-win="' + w.id + '"]', { state: 'detached', timeout: 5000 });
    });
  }
  const opened = Object.values(windows).filter(Boolean).length;
  if (opened < 30) note([`SW-3 only ${opened} windows opened`]);

  await step('SW-5', 'a hunt starts', async () => {
    await press(page, phone ? '.ph-strip [data-win="hunts"]' : '[data-hs-open="hunts"]');
    await page.waitForSelector('[data-hs-win="hunts"] .is-iron, [data-hs-win="hunts"] .hw-hunt'); await page.waitForTimeout(500);
    /* a phone opens on a ground's own page: its Back leads to the list */
    if (phone && !await page.locator('.hw-hunt[data-hunt="' + HUNT + '"]').locator('visible=true').count()) await press(page, '[data-hs-win="hunts"] [data-hs-act="back"], [data-hs-win="hunts"] [data-hs-back]');
    await press(page, '.hw-hunt[data-hunt="' + HUNT + '"]');
    await press(page, '[data-hs-win="hunts"] [data-hs-act="enter"]');
    await page.waitForSelector(phone ? '.ph-strip[data-doing="hunt"] [data-ph="leave"]' : '[data-hs-act="leave"]:not([hidden])');
    await page.waitForTimeout(4000);
    const a = await readWorld(page);
    note(worldFaults('a hunt', a));
    await page.waitForTimeout(3000);
    const b = await readWorld(page);
    if (a.hash === b.hash) note(['SW-2 the hunt stands still for 3 s']);
    await p.shot('hunt');
    note(panFaults('in a hunt', await sideways(page)));
    await world.skip(3);
    await page.waitForTimeout(3000);
    await p.shot('hunt-after-3-min');
  });
  await step('SW-6', 'a reload keeps the player signed in', async () => {
    await p.reload();
    if (await page.$('form[data-auth="sign-in"]')) throw new Error('the sign-in screen came back');
    await ready();
    await p.shot('reloaded');
  });
  await step('SW-5', 'the hunt is left', async () => {
    const leave = '[data-hs-widget="hunt-topbar"] [data-hs-act="leave"]';
    if (phone) { await press(page, '.ph-strip [data-ph="leave"]'); await page.waitForTimeout(900); await press(page, '.ph-strip [data-ph="go"]'); }   // a double tap is one answer
    else for (let ask = 0; ask < 2; ask++) await press(page, leave);   // the first press asks, the second leaves
    for (let i = 0; i < 12 && (await sql('select 1 from public.hunt_sessions where ended_at is null')).length; i++) {
      await page.waitForTimeout(2500);
      await world.tick();
    }
    if ((await sql('select 1 from public.hunt_sessions where ended_at is null')).length) throw new Error('the server still holds the hunt after 30 s');
    await p.shot('left');
  });
  note(pageFaults(p.errors, world.asked.missed.slice(from)));
  await p.close();
  return { engine, device: name, seconds: Math.round((Date.now() - t0) / 1000), faults, windows, errors: p.errors };
}

/** Pairs of pictures, the first engine's on the left, eight a sheet, drawn by the headless Chromium. */
async function sheets() {
  const browser = await chromium.launch(launchOptions({ headless: true })), page = await browser.newPage();
  const slugOf = (engine, name) => (engine + '-' + name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  for (const name of DEVICES) {
    const [a, b] = ENGINES.map((e) => join(OUT, slugOf(e, name)));
    const files = (existsSync(a) ? readdirSync(a) : []).filter((f) => existsSync(join(b, f))).sort();
    for (let i = 0; i < files.length; i += 8) {
      const pairs = files.slice(i, i + 8).map((f) => [f, ...[a, b].map((d) => 'data:image/png;base64,' + readFileSync(join(d, f)).toString('base64'))]);
      const jpeg = await page.evaluate(async (pairs) => {
        const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
        const W = 640, all = await Promise.all(pairs.map(async ([f, x, y]) => [f, await load(x), await load(y)]));
        const H = Math.round(all[0][1].height * W / all[0][1].width) + 16;
        const c = document.createElement('canvas');
        c.width = W * 2; c.height = H * all.length;
        const g = c.getContext('2d');
        g.font = '12px sans-serif';
        all.forEach(([f, x, y], k) => { g.fillStyle = '#fff'; g.fillText(f, 4, k * H + 12); g.drawImage(x, 0, k * H + 16, W, H - 16); g.drawImage(y, W, k * H + 16, W, H - 16); });
        return c.toDataURL('image/jpeg', 0.72).split(',')[1];
      }, pairs);
      const id = slugOf('sheet', name) + '-' + (i / 8 + 1);
      writeFileSync(join(OUT, id + '.jpg'), Buffer.from(jpeg, 'base64'));
      console.log('SHEET ' + id + '\n' + jpeg.match(/.{1,6000}/g).join('\n') + '\nSHEET END');
    }
  }
  await browser.close();
}

mkdirSync(OUT, { recursive: true });
const runs = [];
let broke = false;
for (const name of DEVICES) for (const engine of ENGINES) {
  try { runs.push(await walk(engine, name)); } catch (e) {
    broke = true;
    runs.push({ engine, device: name, seconds: 0, faults: ['HARNESS ' + (e.stack || e.message)], windows: {}, errors: [] });
  }
}
await world.close();
if (argv.includes('--sheets') && ENGINES.length > 1) await sheets();
/* A window one engine opens and another does not is a fault of the one that did not */
for (const r of runs) for (const o of runs) if (o.device === r.device && o.engine !== r.engine) {
  for (const id of Object.keys(o.windows)) if (o.windows[id] && r.windows[id] === null) r.faults.push(`SW-3 ${id} opens in ${o.engine}, not here`);
}
const inOther = (r, f) => runs.some((o) => o.device === r.device && o.engine !== r.engine && o.faults.includes(f));
writeFileSync(join(OUT, 'report.json'), JSON.stringify(runs, null, 1));
console.log('===== SAFARI WALK =====');
for (const r of runs) {
  console.log(`${r.engine} · ${r.device} · ${r.seconds} s · ${Object.values(r.windows).filter(Boolean).length} windows · ${r.faults.length} fault(s)`);
  for (const f of r.faults) console.log('  ✗ ' + f + (ENGINES.length > 1 && r.engine === 'webkit' && !inOther(r, f) ? '   [Safari only]' : ''));
}
process.exit(broke ? 2 : runs.some((r) => r.faults.length) ? 1 : 0);
