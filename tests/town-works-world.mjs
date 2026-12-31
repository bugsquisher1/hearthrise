#!/usr/bin/env node
// ci-step: in-page-78 | The town works, played - a gift, the stages, the map
// ci-run: node tools/mutant-gate.mjs node tests/town-works-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/town-works-world.mjs — THE TOWN WORKS, PLAYED: A FRESH ACCOUNT, THE REAL RENDERER, THE REAL MAP, NO PRODUCTION.
//
//   node tests/town-works-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain, a brand-new account from the sign-in screen. Totals and purses are set in this process's in-memory
// database only, so the walk reaches each stage without 40 days of gifts; nothing here touches production. A walk, played by night (in-page-78); the rules are
// mutation-proven in CI by tests/town-works.mjs.
//
//   WW-1  every stage at 1366x768 on the real map with real lighting, drawn from the town read alone: the hero stands on the high street in front of the lot
//   WW-2  a tap on the plaque opens Havora on Works, on the server's numbers
//   WW-3  a press gives: the purse drops from the envelope, one journal row, the total rises, the plaque names the hero, the field remembers the gift after a reload
//   WW-4  a press over today's cap says why and charges nothing
//   WW-5  a gift across a stage: the map swaps for this viewer and the System tab says the town's line, once
//   WW-6  a hero walks to row 54 behind stage 4 and to row 61 in front of it (the order itself is TW-MAP's, on this map's real compose; these are the shots to read)
//   WW-7  finished: the works_done line, the building stands, a tap on it opens the Market, the plaque stays
//   WW-8  no console errors, nothing left the machine
//   WW-9  the day's line and the answer stay whole in the window's foot at 1366x768, and at both ends of the pane's scroll at 1366x600
// screen: tablet (it gives in the old Havora window; a computer's Works are tests/town-iron.mjs)
// mutant-anchors: none — a walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { pressBar, groupOf } from './_bar.mjs';
/* The Works' words come from their homes, never a pasted copy that drifts: the place line from the tab's own meWords over the server's
   numbers (src/shell/windows/havora/works.js), the finished line from the text file. */
import { meWords } from '../src/shell/windows/havora/works.js';
import { t } from '../src/render/player-text.js';
import { TOWN_WORKS } from '../src/data/town-works.js';
/* The Weighhouse a fresh world asks: no dozen accounts hunted this week, so its goal is the least (Tyler 2026-11-20, call 24-7) and each stage stands where the data writes it. */
const ST = TOWN_WORKS.weighhouse.stages.map((s) => s.at);
const GOAL = ST[ST.length - 1];
const gpOf = (n) => n.toLocaleString('en-US');
const exactly = (words) => new RegExp('^' + words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
if (shots) mkdirSync(shots, { recursive: true });
const fails = [];
const t0 = Date.now();
const step = (name, ok, got) => {
  console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + String(got).slice(0, 700)) + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  if (!ok) fails.push(name);
};

const world = await openWorld({ tickMs: false });
step('world up: chain replayed and opened, engine loaded', true);
let code = 0;
try {
  const sql = async (q, a) => (await world.db.query(q, a)).rows;
  const p = await world.play({ account: 'marlowworks', viewport: { width: 1366, height: 768 }, shots });
  await p.createHero('Marlow');
  const page = p.page;
  /* a failed call, by name, for the console line that only says its status */
  const failed = [];
  page.on('response', async (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url().replace(/^.*\/rpc\//, '') + ' ' + (await r.text().catch(() => '')).slice(0, 200)); });
  /* THE WORLD'S OWN HANDLE, for this walk only and with nothing shipped: the file is rewritten as it's served to this one browser, so a tap lands where the World says a tile is. */
  await page.evaluate(async () => { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map((r) => r.unregister())); });
  await page.route('**/src/world/world-boot.js*', async (route) => {
    const res = await route.fetch();
    const body = (await res.text()).replace(/return \{\s*sync,/, 'return window.__worldForTest = {\n    walkTo: (to) => { if (walk) walk.goTo(to, performance.now()); },\n    sync,');
    await route.fulfill({ response: res, body });
  });
  const uid = (await sql("select user_id from public.character_names where name = 'Marlow'"))[0].user_id;
  const purse = async () => Number((await sql('select gold from public.account_wallet where user_id = $1', [uid]))[0].gold);
  const textOf = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent : null; }, sel);
  const waitText = (sel, re, ms = 30000) => page.waitForFunction(([s, r]) => { const e = document.querySelector(s); return !!e && new RegExp(r).test(e.textContent || ''); }, [sel, re.source], { timeout: ms }).then(() => true, () => false);
  const closeWindow = async (id) => { const b = await page.$(`[data-hs-win="${id}"] [data-hs-close]`); if (b) await b.click(); };
  const setTotal = (n) => (n > 0 ? sql("insert into public.town_works_totals (project_id, total) values ('weighhouse', $1) on conflict (project_id) do update set total = excluded.total", [n])
    : sql("delete from public.town_works_totals where project_id = 'weighhouse'"));
  const WIN = '[data-hs-win="havora"]';
  /* every gift asks first (works.js giftAsks): the press, then its Confirm */
  const giveTyped = async () => { for (let i = 0; i < 2; i++) { await page.click(WIN + ' [data-hs-act="works-typed"]'); await page.waitForTimeout(400); } };
  /* the coach's card is not what this walk is looking at */
  const coachAway = async () => { const b = page.locator('button:has-text("Got it")').first(); if (await b.count()) await b.click().catch(() => {}); await page.waitForTimeout(250); };
  const goTile = async (x, y) => {
    await page.evaluate((to) => window.__worldForTest.walkTo(to), [x, y]);
    return page.waitForFunction(([a, b]) => { const c = window.__worldForTest.stats().walk.cell; return c && c[0] === a && c[1] === b; }, [x, y], { timeout: 60000 }).then(() => true, () => false);
  };
  /* a real tap on tile (x, y), as the player's finger lands, through the World's own screen mapping */
  const tapTile = async (x, y) => {
    const pt = await page.evaluate(([tx, ty]) => (window.__worldForTest ? window.__worldForTest.screenOf(tx, ty) : null), [x, y]);
    if (!pt) throw new Error('no world probe for a tap');
    await page.mouse.click(pt.x, pt.y);
  };
  /* where the World draws things this frame */
  const walkOf = () => page.evaluate(() => (window.__worldForTest ? window.__worldForTest.stats().walk : null));
  /* until the World draws this art on the lot (the next town read carries it) */
  const worksArt = (art, ms = 30000) => page.waitForFunction((a) => {
    const s = window.__worldForTest && window.__worldForTest.stats();
    return !!s && !!s.walk && (a === null ? s.walk.works === null : !!s.walk.works && s.walk.works.havora_weighhouse_staked === a);
  }, art, { timeout: ms }).then(() => true, () => false);

  await sql('update public.account_wallet set gold = 2000000 where user_id = $1', [uid]);
  await sql('update public.player_state set level_xp = public.hr_char_xp_for_level(17) where user_id = $1', [uid]);
  await p.reload();
  await page.waitForSelector('.hs-launchers [data-hs-group="' + groupOf('havora') + '"]', { timeout: 30000 });

  // ── WW-1 ── every stage, from the town read alone. The hero is set down on the high street, in front of the plaque (plan 103, 54 = map 127, 54).
  const stageArt = [[ST[0], null, 'staked'], [ST[1], 'havora_weighhouse_footings', 'footings'], [ST[2], 'havora_weighhouse_framed', 'framed'], [ST[3], 'havora_weighhouse_walled', 'walled'], [GOAL, 'havora_weighhouse_finished', 'finished']];
  const here = await walkOf();
  step('WW-1 the World reports its frame', !!here, JSON.stringify(here));
  const canWalk = !!here;
  if (canWalk) {
    await coachAway();
    /* on the high street, east of the lot: the whole building stands in frame between the top bar and the action bar */
    const there = await goTile(126, 57);
    step('WW-1 the hero walks to the high street beside the lot', there, JSON.stringify((await walkOf() || {}).cell));
  }
  for (const [t, art, name] of stageArt) {
    await setTotal(t);
    const drawn = await worksArt(art);
    step(`WW-1 ${name} draws from the town read (${t} gp)`, drawn, JSON.stringify((await walkOf() || {}).works));
    await coachAway();
    await page.waitForTimeout(400);
    const stubbed = await page.evaluate(() => window.__worldForTest.stats().stubbed);
    step(`WW-1 ${name} draws no stub: its sheet has arrived`, !stubbed.some((id) => /weighhouse/.test(id)), JSON.stringify(stubbed));
    await p.shot('stage-' + name);
  }
  /* the same finished building at the player's other zoom, for its size against the town */
  await page.click('[data-zoom="-1"]').catch(() => {});
  await page.waitForTimeout(800);
  await p.shot('stage-finished-zoom-1x');
  await page.click('[data-zoom="1"]').catch(() => {});
  await page.waitForTimeout(500);
  await setTotal(ST[1] - 1000);
  await worksArt(null);

  // ── WW-2 ──
  const plaqueOpens = await (async () => {
    await goTile(128, 55);
    await tapTile(127, 53);
    return waitText(WIN + ' .hv-works-stage', new RegExp('Staked out: ' + gpOf(ST[1] - 1000) + ' of ' + gpOf(GOAL) + ' gp'));
  })();
  step('WW-2 a tap on the plaque opens Works on the server\'s numbers', plaqueOpens, await textOf(WIN));
  await page.waitForTimeout(500);
  await p.shot('works-window');

  // ── WW-3 ──
  const before = await purse();
  await page.click(WIN + ' [data-amount="1000"]');
  await page.waitForTimeout(400);
  await page.click(WIN + ' [data-amount="1000"]');   // a gift asks first, then goes
  const gave = await waitText(WIN + ' .hh-intent-msg', /^1,000 gp donated\./);
  const footings = await worksArt('havora_weighhouse_footings');
  step('WW-3 a press gives 1,000 gp', gave && (await purse()) === before - 1000, JSON.stringify({ msg: await textOf(WIN + ' .hh-intent-msg'), purse: await purse(), before }));
  step('WW-5 a gift across a stage swaps the map for this viewer', footings, JSON.stringify((await walkOf() || {}).works));
  const shown = await waitText(WIN + ' .hv-gold', /1,999,000 gp/);
  step('WW-3 the purse drops from the envelope', shown, await textOf(WIN + ' .hv-gold'));
  const ledger = await sql("select intent, slot from public.player_ledger where user_id = $1 and kind = 'shop' order by at", [uid]);
  step('WW-3 one journal row, kind shop', ledger.length === 1 && ledger[0].intent === 'town_works:weighhouse:1000', JSON.stringify(ledger));
  const onPlaque = await waitText(WIN + ' .hv-works-plaque', /Marlow.*1,000 gp/);
  const placed = await waitText(WIN + ' .hv-works-me', exactly(meWords({ gold: 1000, place: 1 })));
  step('WW-3 the plaque names the hero, the window its place', onPlaque && placed, JSON.stringify({ plaque: await textOf(WIN + ' .hv-works-plaque'), me: await textOf(WIN + ' .hv-works-me') }));
  await page.waitForTimeout(300);
  await p.shot('works-gave');
  await page.fill(WIN + ' .hv-works-amount', '700');
  await giveTyped();
  await waitText(WIN + ' .hh-intent-msg', /^700 gp donated\./);
  await p.reload();
  await page.waitForSelector('.hs-launchers [data-hs-group="' + groupOf('havora') + '"]', { timeout: 30000 });
  await pressBar(page, 'havora');
  await page.click(WIN + ' [data-tab="works"]');
  await waitText(WIN + ' .hv-works-stage', /Footings/);
  const remembered = await page.waitForFunction((s) => { const e = document.querySelector(s); return !!e && e.value === '700'; }, WIN + ' .hv-works-amount', { timeout: 15000 }).then(() => true, () => false);
  step('WW-3 after a reload the field opens on the last gift', remembered, await page.evaluate((s) => document.querySelector(s).value, WIN + ' .hv-works-amount'));

  // ── WW-4 ──
  const purse4 = await purse();
  const room = Number(((await textOf(WIN + ' .hv-count[data-of="works"]')).match(/[\d,]+/) || ['0'])[0].replace(/,/g, ''));   // the server's room today, as the window says it
  await page.fill(WIN + ' .hv-works-amount', String(room + 700));
  await giveTyped();
  const overWords = await waitText(WIN + ' .hh-intent-msg', new RegExp('Remaining Daily Limit: ' + gpOf(room) + ' gp'));
  step('WW-4 over today\'s cap says why and charges nothing', overWords && (await purse()) === purse4, JSON.stringify({ msg: await textOf(WIN + ' .hh-intent-msg'), purse: await purse(), was: purse4 }));
  /* on screen, not just in the page: at this size the window ends under the buttons */
  const onScreen = await page.evaluate(([w, m]) => { const a = document.querySelector(w).getBoundingClientRect(), b = document.querySelector(m).getBoundingClientRect(); return b.height > 0 && b.top >= a.top && b.bottom <= a.bottom; }, [WIN, WIN + ' .hh-intent-msg']);
  step('WW-4 the answer is on screen, inside the window', onScreen, 'it is clipped');
  await page.waitForTimeout(300);
  await p.shot('works-over');
  /* ── WW-9 ── the foot, measured at both ends of the pane's scroll */
  const footWhole = () => page.evaluate(([w, day, said]) => {
    const win = document.querySelector(w), box = win.getBoundingClientRect();
    const whole = (s) => { const e = win.querySelector(s); if (!e || !e.textContent) return false; const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= box.top && r.bottom <= box.bottom && e.scrollWidth <= e.clientWidth + 1; };
    return { day: whole(day), said: whole(said) };
  }, [WIN, WIN + ' .hv-count[data-of="works"]', WIN + ' .hh-intent-msg']);
  const scrollTo = (end) => page.evaluate(([s, e]) => { let n = document.querySelector(s); while (n && !(n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; if (!n) return null; n.scrollTop = e ? n.scrollHeight : 0; return { top: n.scrollTop, max: n.scrollHeight - n.clientHeight }; }, [WIN + ' .hv-works-plaque', end]);
  /* At 1366x768 the Works pane fits its window today (no scroll), so the foot is read whole there; then the window is made
     short enough that the pane must scroll (1366x600, still the desktop class), and the foot is read at both ends of it. */
  const fits = await footWhole();
  step('WW-9 the day\'s line and the answer are whole at 1366x768', fits.day && fits.said, JSON.stringify(fits));
  await page.setViewportSize({ width: 1366, height: 600 });
  await page.waitForTimeout(600);
  const atTop = await scrollTo(false);
  await page.waitForTimeout(200);
  const topWhole = await footWhole();
  await p.shot('works-scroll-top');
  const atEnd = await scrollTo(true);
  await page.waitForTimeout(200);
  const endWhole = await footWhole();
  await p.shot('works-scroll-end');
  step('WW-9 the pane scrolls at 1366x600', !!atEnd && atEnd.max > 0 && atEnd.top > 0 && !!atTop && atTop.top === 0, JSON.stringify({ atTop, atEnd }));
  step('WW-9 the day\'s line and the answer are whole at the top of the scroll', topWhole.day && topWhole.said, JSON.stringify(topWhole));
  step('WW-9 the day\'s line and the answer are whole at the end of the scroll', endWhole.day && endWhole.said, JSON.stringify(endWhole));
  await scrollTo(false);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(600);
  const maxWords = await waitText(WIN + ' .hv-works-max', new RegExp('Donate Remaining Limit: ' + gpOf(room) + ' gp'));
  step('WW-4 the last button names what\'s left today', maxWords, await textOf(WIN + ' .hv-works-max'));

  // ── WW-5 ──
  await closeWindow('havora');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-hs-win="chat"] .hc-field', { timeout: 15000 });
  await page.click('[data-hs-win="chat"] [data-tab="system"]');
  const heard = await page.waitForFunction(() => Array.from(document.querySelectorAll('[data-hs-win="chat"] .hc-line.is-system')).filter((l) => /The Weighhouse(?: Hall)? has its footings\./.test(l.textContent)).length === 1, null, { timeout: 15000 }).then(() => true, () => false);
  step('WW-5 the System tab says the town\'s line, once, naming no hero', heard, await textOf('[data-hs-win="chat"]'));
  await page.waitForTimeout(300);
  await p.shot('system-line');
  await closeWindow('chat');

  // ── WW-6 ── a hero on rows 53-54 stands behind stage 4; a hero south of the lot in front of it
  await setTotal(GOAL);
  await worksArt('havora_weighhouse_finished');
  await coachAway();
  await goTile(122, 54);
  await page.waitForTimeout(600);
  const north = await walkOf();
  step('WW-6 a hero reaches row 54, behind stage 4', north && north.cell[1] === 54, JSON.stringify(north && north.cell));
  await p.shot('hero-behind-finished');
  await coachAway();
  await goTile(122, 61);
  await page.waitForTimeout(600);
  const south = await walkOf();
  step('WW-6 a hero reaches row 61, in front of stage 4', south && south.cell[1] === 61, JSON.stringify(south && south.cell));
  await p.shot('hero-front-finished');

  // ── WW-7 ──
  const purse7 = await purse();
  await tapTile(122, 58);
  const market = await page.waitForSelector('[data-hs-win="market"]', { timeout: 15000 }).then(() => true, () => false);
  step('WW-7 a tap on the finished Weighhouse opens the Market', market, await textOf('body').then((t) => String(t).slice(0, 200)));
  await page.waitForTimeout(500);
  await p.shot('finished-market');
  await closeWindow('market');
  await pressBar(page, 'havora');
  await page.click(WIN + ' [data-tab="works"]');
  const doneWords = await waitText(WIN + ' .hv-works-next', exactly(t('town.finished_nothing_else_to_build', { name: TOWN_WORKS.weighhouse.name })));
  const stays = await waitText(WIN + ' .hv-works-plaque', /Marlow/);
  step('WW-7 the window says it\'s finished, the plaque stays', doneWords && stays, await textOf(WIN));
  await page.waitForTimeout(300);
  const doneLead = await waitText(WIN + ' .hv-works-lead', /Havora raised the Weighhouse/);
  step('WW-7 the first words know it stands', doneLead, await textOf(WIN + ' .hv-works-lead'));
  await p.shot('works-finished');
  /* the plaque, scrolled to */
  await page.evaluate((s) => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'end' }); }, WIN + ' .hv-works-plaque');
  await page.waitForTimeout(300);
  await p.shot('works-plaque');
  const gaveLate = await page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden; }, WIN + ' .hv-works-give');
  step('WW-7 nothing more can be given', !gaveLate && (await purse()) === purse7, JSON.stringify({ gaveLate, purse: await purse(), was: purse7 }));

  // ── WW-8 ──
  /* the Market is off on this chain (2027-02-14-market-off.sql): its window opens, says so, and its read's 409 is the browser's console line for that one answer */
  const known = failed.filter((f) => /market_closed/.test(f)).length;
  const left = p.errors.filter((e) => !/status of 409/.test(e)).concat(p.errors.filter((e) => /status of 409/.test(e)).slice(known));
  step('WW-8 no console errors', left.length === 0, left.slice(0, 5).join(' | ') + ' || ' + failed.join(' | '));
  step('WW-8 nothing left the machine', p.offsite.length === 0 && world.offsite.length === 0, [...p.offsite, ...world.offsite].slice(0, 5).join(' | '));
} catch (e) {
  console.error('town-works-world: HARNESS ' + (e && e.stack || e));
  code = 2;
} finally {
  await world.close();
}
if (code) process.exit(code);
console.log(fails.length ? `\ntown-works-world: RED (${fails.length})` : '\ntown-works-world: green');
process.exit(fails.length ? 1 : 0);
