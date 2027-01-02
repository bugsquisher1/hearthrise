#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// ci-step: in-page-63 | A tab left open across a release, played - it updates itself, and never over a hunt or a window
// ci-run: node tests/new-version-world.mjs
//
// tests/new-version-world.mjs — THE REAL PAGE, LEFT OPEN WHILE A NEW VERSION GOES LIVE (src/app/new-version.js).
//
//   node tests/new-version-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness
//
// tests/new-version-banner.mjs holds the rules on a fake page. It passed while no real tab had ever updated on its return (Tyler 2026-12-25): Chat
// always stands open and the bar's Gold Reserve is always filled in, and the rule took both for something half done. So here the page is the game's.
//   NW-1 back after ten minutes, Chat open: it reloads itself, once, and the hero is still open
//   NW-2 an open window or a half-written message: the banner, no reload
//   NW-3 left on screen ten minutes: in town it reloads itself, with a hunt on screen it shows the banner
//   NW-4 back after ten minutes away from a hunt: it reloads itself and the same hunt is on screen
// mutant-anchors: none — the rule's mutants are planted by tests/new-version-banner.mjs
// ════════════════════════════════════════════════════════════════════════
import { openWorld } from '../tools/qa/local-world.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : undefined;
const fails = [];
const step = (name, ok, got) => { console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ' :: ' + JSON.stringify(got))); if (!ok) fails.push(name); };
const AWAY = 11 * 60 * 1000;

const world = await openWorld({ tickMs: false });
let code = 0;
try {
  const a = await world.play({ account: 'lodger', viewport: { width: 1920, height: 1080 }, shots });
  const { page } = a;
  await a.createHero('Marlow');
  await page.goto(page.url().replace(/[?#].*$/, '') + '?ui=iron');
  /* the site serves `release` from now on; each release is a new one, for a tab reloads itself once for each */
  let release = 0, loads = 0, last = 0;
  await page.route(/build-info\.js\?n=/, (r) => (release ? r.fulfill({ status: 200, contentType: 'text/javascript', body: "  version:   '99.0." + release + "'," }) : r.continue()));
  page.on('load', () => { loads++; });
  /* Chat starts small in town (owner 2027-01-01): opened by its key, as a player opens it */
  const CHAT = '.hs-win[data-hs-win="chat"]';
  const chatUp = async () => { if (await page.locator(CHAT).count() || await page.locator('#panel-world[data-scene="hunt"]').count()) return; await page.keyboard.press('Enter'); await page.waitForSelector(CHAT, { timeout: 15000 }); await page.evaluate(() => document.activeElement && document.activeElement.blur()); };
  const ready = async () => { await page.waitForSelector('.hs-launchers', { timeout: 60000 }); await page.waitForSelector('#panel-world[data-scene]', { timeout: 30000 }); await page.waitForTimeout(1500); await a.shutFirstScreen(); await chatUp(); };
  const banner = () => page.locator('.new-version:not(.site-notice)').count();
  /* one press, then time passes: hidden and shown again, or on screen the whole while (the next check is then asked by the focus) */
  const pass = (hidden) => page.evaluate(([ms, away]) => {
    const real = Date.now.bind(Date), see = (v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); };
    window.dispatchEvent(new Event('pointerdown'));
    if (away) see('hidden');
    Date.now = () => real() + ms;
    if (away) see('visible'); else window.dispatchEvent(new Event('focus'));
  }, [AWAY, hidden]);
  const after = async (hidden) => {
    const was = loads;
    release = ++last;
    await pass(hidden).catch(() => null);   // the page may be gone before it answers
    for (let i = 0; i < 40 && loads === was && !(await banner().catch(() => 0)); i++) await page.waitForTimeout(100);
    await page.waitForTimeout(300);
    const did = loads > was ? 'reload' : (await banner()) ? 'banner' : 'nothing';
    if (did === 'reload') await ready();
    return did;
  };
  /* a fresh page of the running version, so one arm's clock and banner never reach the next */
  const again = async () => { release = 0; await page.reload(); await ready(); };
  await ready();

  let did = await after(true);
  step('NW-1 back after ten minutes it reloads itself, Chat open', did === 'reload' && await page.locator('.hs-launchers').isVisible(), did);
  step('NW-1 ...once: still handed the old page, it shows the banner', loads === 1 && await banner() === 1, [loads, await banner()]);
  await a.shot('banner');

  await again();
  await page.keyboard.press('b');
  await page.waitForSelector('.hs-win[data-hs-win="inventory"]');
  did = await after(true);
  step('NW-2 with a window open it shows the banner', did === 'banner', did);
  await again();
  await page.locator('.hs-win[data-hs-win="chat"]').locator('input[type="text"], input:not([type]), textarea').first().fill('selling 40 iron');
  did = await after(true);
  step('NW-2 ...and with a message half written', did === 'banner', did);

  await again();
  did = await after(false);
  step('NW-3 left on screen in town it reloads itself', did === 'reload', did);
  await again();
  await a.enterHunt('mill_cellar');
  await page.waitForSelector('#panel-world[data-scene="hunt"]', { timeout: 30000 });
  await page.waitForTimeout(1500);
  did = await after(false);
  step('NW-3 ...and never with a hunt on screen', did === 'banner', did);
  await a.shot('hunt-banner');

  await again();
  await page.waitForSelector('#panel-world[data-scene="hunt"]', { timeout: 30000 });
  const hunts = async () => JSON.stringify((await world.db.query('select id from public.hunt_sessions where ended_at is null order by id')).rows), was = await hunts();
  did = await after(true);
  await page.waitForSelector('#panel-world[data-scene="hunt"]', { timeout: 30000 });
  step('NW-4 back from a while away it reloads itself and the same hunt is on screen', did === 'reload' && was !== '[]' && await hunts() === was, [did, was, await hunts()]);
  step('NW-5 no console errors', a.errors.length === 0, a.errors);
} catch (e) {
  console.error('new-version-world: harness', e && e.stack || e);
  code = 2;
} finally {
  await world.close();
}
if (!code) code = fails.length ? 1 : 0;
console.log('new-version-world: ' + (code === 0 ? 'green' : code === 1 ? 'RED (' + fails.length + ')' : 'HARNESS'));
process.exit(code);
