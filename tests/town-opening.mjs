#!/usr/bin/env node
// ci-step: in-page-63 | Town opening - never a black town behind the panels
// ci-run: node tests/town-opening.mjs
// ci-run: node tools/mutant-gate.mjs node tests/town-opening.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/town-opening.mjs — THE FIRST SIGHT OF THE GAME (2026-12-26: the painted town showed black for up to two seconds behind the first card).
//
//   TO-1  from Play until the World's first frame, the sign-in picture covers the stage, in both interfaces, and no black canvas shows through
//   TO-2  after that frame the picture is gone and the game takes the pointer
//   TO-3  a player who leaves before the first frame finds a sign-in screen that works
//   TO-4  a World that never draws a frame shows itself after a few seconds, never a picture for ever
//   TO-5  the page round the World is shown in a frame of its own, the World's first picture in the next: both in one held a hero switch 130 ms (run 51927122306)
//   TO-6  the town round the Hearth is painted while the player picks a hero: Play paints none of it again (2026-12-26: 1.1 s to the first picture, 0.45 so)
// mutant-anchors: src/world/prewarm.js src/app/boot.js src/app/opening.js src/world/render/canvas-backend.js src/world/world-boot.js
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (each page picks its interface itself)
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { leaseBrowser } from './_chrome.mjs';
import { ROOT, serve, SDK_STUB, signIn } from './_client-harness.mjs';
import { harnessFail, judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const FIXTURE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const read = (p) => readFile(join(ROOT, p), 'utf8');
/* the World's first frame waits for window.__draw (never written to the tree) */
const GATE = 'src/world/render/canvas-backend.js', gateAt = '    ready(state) {\n';
const gate = async (text) => { const s = text || await read(GATE); if (!s.includes(gateAt)) throw new Error('town-opening: the hook anchor moved'); return s.replace(gateAt, gateAt + '      if (!window.__draw) return false;\n'); };
/* TO-5: the frame the World's loop is started in, and the frame its first turn comes in (`__at`, counted by the page itself) */
const LOOP = 'src/world/world-boot.js', loopAt = [['        running = true; last = 0;\n', 'start'], ['  function frame(t) {\n', 'turn']];
const loop = async (text) => loopAt.reduce((s, [at, n]) => { if (!s.includes(at)) throw new Error('town-opening: the hook anchor moved'); return s.replace(at, at + `    (window.__at ??= {}).${n} ??= window.__frame;\n`); }, text || await read(LOOP));
/* TO-6: how many squares of ground were begun (`__laid`) */
const PAINT = 'src/world/core/ground-paint.js', paintAt = '  function* steps(x0, y0, size, out) {\n';
const counted = async () => { const s = await read(PAINT); if (!s.includes(paintAt)) throw new Error('town-opening: the hook anchor moved'); return s.replace(paintAt, paintAt + '    globalThis.__laid = (globalThis.__laid || 0) + 1;\n'); };

/* TO-2: the page that must be told of its first frame never takes its picture down by its own clock (`__longest`), so a slow machine has time to draw */
const OPENING = 'src/app/opening.js', opened = async (text) => { const s = text || await read(OPENING); if (!text && !s.includes('drawn, LONGEST_MS)')) throw new Error('town-opening: the hook anchor moved'); return s.replace('drawn, LONGEST_MS)', 'drawn, win.__longest || LONGEST_MS)'); };

const wait = (page, fn, arg, ms = 20000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

/* TO-6's hero, where the town's own answer stands it */
const AT_HEARTH = { map: 'town_common', x: 137, y: 50, gx: 137, gy: 50, dir: 's', at: [137, 50], station: 'hearth_square', stand: 0, work: false, since_ms: 0 };
async function enter(browser, base, iron, early, hunt, longest = 0) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), errors = [];
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { const w = /** @type {any} */ (window), tick = () => { w.__frame = (w.__frame || 0) + 1; requestAnimationFrame(tick); }; tick(); });
  if (longest) await page.addInitScript((ms) => { /** @type {any} */ (window).__longest = ms; }, longest);
  if (iron) await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  let version = 1;
  const envelope = () => { const e = JSON.parse(JSON.stringify(FIXTURE)); for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: hunt ? 'combat' : 'idle', active_id: hunt || null }); e.version = ++version; return e; };
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop(), body = JSON.parse(r.request().postData() || '{}');
    const say = name === 'hr_boot' ? bootAnswer(body, envelope) : name === 'hr_load' ? envelope() : name === 'hr-accrue' ? { accrued: false } : name === 'hr_town_view' ? { ok: true, map: 'town_common', now_ms: Date.now(), me: AT_HEARTH, walkers: [], total: 0 } : { ok: true };
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify(say) });
  });
  await page.goto(base + '/play.html', { waitUntil: 'load', timeout: 30000 });
  await signIn(page);
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  if (early && await early(page)) return { page, errors, up: true };
  await page.click('[data-app="play"][data-slot="0"]');
  return { page, errors, up: await wait(page, () => document.querySelector('.world-canvas') && document.querySelector('.hs-launchers')) };
}
/* what the middle of the stage shows: the picture, or the World */
const sees = (page) => page.evaluate(() => {
  const door = document.querySelector('.idoor'), stage = document.querySelector('.world-stage'), canvas = document.querySelector('.world-canvas');
  const picture = door ? getComputedStyle(door).opacity === '1' && !!door.querySelector('canvas') : /url\(/.test(getComputedStyle(stage).backgroundImage) && Number(getComputedStyle(canvas).opacity) < 0.5;
  const over = document.elementFromPoint(640, 300);
  return { picture, door: !!door, open: !document.querySelector('.is-opening'), taps: !!over && !over.closest('.idoor'), world: !canvas.classList.contains('is-zoom-cut') };
});

async function checks(overrides) {
  const fails = [], files = Object.assign({}, overrides, { [GATE]: await gate((overrides || {})[GATE]), [LOOP]: await loop((overrides || {})[LOOP]), [OPENING]: await opened((overrides || {})[OPENING]), [PAINT]: await counted() });
  const { server, port } = await serve(files), base = 'http://127.0.0.1:' + port, browser = await leaseBrowser(chromium);
  const one = async (iron) => {
    const ui = iron ? 'new interface' : 'old interface', { page, errors, up } = await enter(browser, base, iron, null, null, 120000);
    if (!up) { fails.push('TO-1 the town did not mount (' + ui + '): ' + errors.join('; ')); return; }
    if (!iron) await wait(page, () => /url\(/.test(getComputedStyle(document.querySelector('.world-stage')).backgroundImage), null, 3000);
    const before = await sees(page), at = await page.evaluate(() => /** @type {any} */ (window).__at);
    if (!at || !(at.turn - at.start >= 2)) fails.push('TO-5 the World draws in the same frame the page round it is shown in (' + ui + '): ' + JSON.stringify(at));
    if (!before.picture) fails.push('TO-1 no picture stands over the town that is not drawn yet (' + ui + '): ' + JSON.stringify(before));
    await page.evaluate(() => { /** @type {any} */ (window).__draw = true; });
    const gone = await wait(page, () => !document.querySelector('.is-opening') && !document.querySelector('.idoor') && !document.querySelector('.world-canvas').classList.contains('is-zoom-cut'), null, 15000), after = await sees(page);
    if (!gone || after.door || !after.world || !after.taps) fails.push('TO-2 the picture stays over a drawn town (' + ui + '): ' + JSON.stringify(after));
    if (errors.length) fails.push('TO-2 the page threw: ' + errors.join('; '));
    await page.context().close();
  };
  const leaves = async () => {
    const { page, up } = await enter(browser, base, true);
    if (!up) { fails.push('TO-3 the town did not mount'); return; }
    await page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-app', 'sign-in'); document.querySelector('.app').appendChild(b); b.click(); });
    await wait(page, () => document.querySelector('[data-id-screen="sign-in"] form'));
    await page.waitForTimeout(100);
    const s = await page.evaluate(() => { const d = document.querySelector('.idoor'), i = document.querySelector('[data-id-screen="sign-in"] input[name=email]'); return { up: !!i, works: !!d && !(/** @type {HTMLElement} */ (d).inert) && !d.classList.contains('is-behind'), opening: !!document.querySelector('.is-opening') }; });
    if (!s.up || !s.works || s.opening) fails.push('TO-3 leaving before the first frame leaves a sign-in screen nobody can use: ' + JSON.stringify(s));
    await page.context().close();
  };
  const never = async () => {
    const { page, up } = await enter(browser, base, true);
    if (!up) { fails.push('TO-4 the town did not mount'); return; }
    if (!(await wait(page, () => !document.querySelector('.is-opening') && !document.querySelector('.idoor'), null, 20000))) fails.push('TO-4 a World with no frame keeps the sign-in picture up for good');
    await page.context().close();
  };
  const settle = async (p, now) => { let laid = 0; for (let i = 0, was = -1, same = 0; i < 80; i++) { laid = await now(p); same = laid && laid === was ? same + 1 : 0; if (same > 5) break; was = laid; await p.waitForTimeout(500); } return laid; };
  /* a hero out hunting: its ground is one finished picture, whose sheet is fetched before Play, and none of the town is painted, where nobody stands */
  const afield = async () => {
    const { page } = await enter(browser, base, true, async (p) => {
      /* asked of the network, never the page's own list of files, which stops at 250 */
      const got = await p.waitForEvent('requestfinished', { predicate: (r) => /\/atlas-stead-floor\.png/.test(r.url()), timeout: 20000 }).then(() => true, () => false);
      const laid = await p.evaluate(() => /** @type {any} */ (window).__laid || 0);
      if (!got || laid) fails.push('TO-6 with a hero hunting at Wickstead ' + (got ? '' : 'its ground\'s sheet was not fetched before Play, and ') + laid + ' squares of the town were painted for nobody');
      return true;
    }, 'wickstead');
    await page.context().close();
  };
  const ahead = async () => {
    let laid = 0;
    const now = (page) => page.evaluate(() => /** @type {any} */ (window).__laid || 0);
    const { page, up } = await enter(browser, base, true, async (p) => { laid = await settle(p, now); });
    if (!up) { fails.push('TO-6 the town did not mount'); return; }
    await page.evaluate(() => { /** @type {any} */ (window).__draw = true; });
    await wait(page, () => !document.querySelector('.is-opening'), null, 20000);
    const after = await now(page) - laid;
    if (!laid || after) fails.push('TO-6 ' + laid + ' squares of the town were painted before Play and ' + after + ' after it, before its first picture');
    await page.context().close();
  };
  try { await ahead(); await afield(); await one(true); await one(false); await leaves(); await never(); } catch (e) { fails.push(harnessFail('a page step threw', e)); } finally { await browser.close(); server.close(); }
  return fails;
}

const MUTANTS = [
  ['the game opens with nothing over it (TO-1)', 'src/app/boot.js', 'opening = G.openGame(win, root, clear);', 'opening = G.openGame(win, root, clear); opening.over();'],
  ['today\'s stage is black behind its panels (TO-1)', 'src/world/render/canvas-backend.js', "if (lent) canvas.classList.add('is-zoom-cut');", ''],
  ['the first frame is never told (TO-2)', 'src/world/world-boot.js', 'if (frames++ === 0 && typeof opts.onFirst === \'function\') opts.onFirst();', 'frames++;'],
  ['a player who leaves gets a dead sign-in screen (TO-3)', 'src/app/boot.js', 'opening?.over();', ''],
  ['a World with no frame hides for good (TO-4)', 'src/app/opening.js', '  timer = win.setTimeout(drawn, LONGEST_MS);\n', ''],
  ['the town waits for Play to be painted (TO-6)', 'src/world/prewarm.js', '  for (const [x, y] of squares)', '  for (const [x, y] of [])'],
  ['a hunting hero\'s ground waits for Play (TO-6)', 'src/world/prewarm.js', 'hunts.add(st.active_id); continue;', 'continue;'],
  ['a hunting hero\'s ground is never fetched ahead (TO-6)', 'src/world/prewarm.js', '      await sheetsOf(run, o, await sceneSetsSliced(', '      if (run.taken) await sheetsOf(run, o, await sceneSetsSliced('],
  ['the World\'s first turn comes in the frame that shows its page (TO-5)', 'src/world/world-boot.js', 'win.requestAnimationFrame(frames ? frame : () => { raf = win.requestAnimationFrame(frame); });', 'win.requestAnimationFrame(frame);'],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await checks();
    if (fails.length) { for (const f of fails) console.error('  ✗ ' + f); console.error('town-opening: ' + fails.length + ' rule(s) RED'); return 1; }
    console.log('town-opening: the sign-in picture stands until the town is drawn, then goes');
    return 0;
  }
  const MINE = scopedMutants('tests/town-opening.mjs', MUTANTS);
  if (!MINE.length) return 0;
  const clean = await cleanControl(() => checks(null), { samePlain: true });
  console.log(clean.line);
  if (clean.code) return clean.code;
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MINE) {
    const text = await read(file);
    if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    console.log(report(name, await judge(() => checks({ [file]: text.replace(from, to) })), counts));
  }
  console.log('town-opening --mutate: ' + counts.caught + ' caught, ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS');
  return exitOf(counts);
}
process.exit(await main());
