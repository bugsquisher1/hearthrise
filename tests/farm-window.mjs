#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/farm-window.mjs — THE FARM WINDOW'S RULES, IN A REAL CHROMIUM (lane b-farm-window).
//
//   node tests/farm-window.mjs            the rules
//   node tests/farm-window.mjs --mutate   every planted defect must turn a NAMED rule RED (stopping at the first); a throw, a plant
//                                         that does not parse or a line with no FW id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//
// mutant-anchors: src/shell/body-loader.js src/utils/late-import.js src/shell/windows/farm.js src/shell/windows/farm-body.js src/shell/windows/farm-tend.js src/session/farm-sections.js src/session/farm-intents.js src/shell/goto.js src/shell/shell.js src/styles/windows.css
//
// play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs);
// the character is tests/fixtures/alpha-envelope.json plus a `farm_land` section
// (2026-11-26-farm-window.sql): room for 3 plots, plot 0 growing and waterable,
// plot 1 ready, plot 2 empty; 8 turnip seeds in the bag; Farming 1.
//   FW-1  Farm opens from its key (J) with zero console errors and draws exactly
//         the server's `cap` plots, each saying what grows in it
//   FW-2  PLANT: pressing the empty plot opens the seed picker; turnip says the
//         seeds held, carrot its Farming level; Plant sends exactly ONE
//         hr_farm_plant (slot, plot 2, turnip) and every control is off until
//         the server answers; the tier line offers no Farmer's Deed (no player
//         can get one, coverage bot 2026-11-07)
//   FW-3  HARVEST ON THE SERVER'S WORD: only the ready plot shows Harvest (the
//         growing one does not, however its clock reads); Harvest sends ONE
//         hr_farm_harvest_replant for plot 1 and the line words the answer
//   FW-4  WATER: the waterable plot's Water sends ONE hr_farm_water for plot 0
//   FW-5  REFUSAL IN PLAIN WORDS: a refused plant (plot_cap) reads "no room", and the line leaves when its time is up
//   FW-6  FAIL SAFE: with no farm_land section no plot is drawn and the window
//         says the field loads from the server
//   FW-7  ONE FIELD FOR EVERY HERO (2026-12-14-shared-farm.sql): the window says the
//         land is shared, each plot names the hero who planted it, an EXTRA plot
//         (past the cap) is drawn after the field saying it goes once harvested,
//         and its Harvest sends ONE plain hr_farm_harvest (never a replant) as the
//         hero on screen
//   FW-8  A CROP THAT REGROWS (report #66: "Harvest only" on a tomato grew it back): a
//         growing tomato says how often it grows back (the server's regrows_left); a ready
//         one offers "Harvest (grows back N more times)" (ONE hr_farm_harvest) and "Harvest
//         and clear plot" (ONE hr_farm_harvest_clear); on its last harvest Harvest and replant
//         / Harvest and clear (it withers), never "Harvest only"
//   FW-9  SOW WITHOUT SCROLLING (Discord 0.2.95: "Scrolling up and down to select new plantable
//         seeds over and over is tedious"), at 922×423: pressing an empty plot brings the picker
//         on screen; the crops you can plant list first; after a plant the picker stays drawn,
//         moves to the server's next empty plot and the window keeps its scroll; "Plant
//         N empty plots" sends ONE hr_farm_plant per empty plot in order, every control off
//         meanwhile, and stops at the first refusal saying so
//   FW-10 TAKE ME THERE (Tyler 2026-11-08: "there should be a direct line to click from here and get
//         to the shop"): a crop with no seed that the Shop sells reads "No seeds. The Shop sells them
//         for 10 gp." with that sentence a link; pressed on a phone sheet (922×423), the Shop opens on
//         Buy in its place with the seed's row in view and ringed; on the desktop Enter on the focused
//         link does the same, and never opens Chat
//   FW-11 TEND THE FIELD (build plan L09; 1017-tend-the-field.sql): the server's `farm_tend` bill is drawn as plain lines
//         (harvest, plant again, the seed it buys with its gold, water, the empty plot and why) and the press reads its
//         gold; ONE hr_farm_tend carries exactly that bill's crop and gold, every control off until the server answers,
//         and the line words the answer; "Plant with: Turnip" shows the server's bill for that crop and the press sends
//         it; each seed row says what its crop makes; with nothing to do the press is off and the bill says so
//   FW-14 THE FIELD'S ONE PRESS IS IN VIEW (QoL audit 2026-12-18: cut at the fold at 1366x657, three screens down on a phone): as Farm opens
//         at 1366x657 and 844x390, Tend the field is whole inside the window and on top; and a growing plot's Water says what it does
//   FW-12 THE DOOR (src/shell/windows/farm.js, src/shell/body-loader.js, lane/set-reds-1202c): the Farm's code is fetched on the first
//         opening, never before; a fetch that fails reads "Not loaded, trying again", and the next ask builds the field with no reload
//   FW-13 A LOST CHILD (src/utils/late-import.js, QA pass 10): core/farm.js, which the Farm imports, fails once; the window builds the
//         field with no reload, and no module the page already held (its modulepreload set) is fetched again, from the page's first request
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, serve, SDK_STUB } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { CROPS } from '../src/data/gathering.js';
import { ANSWER_STANDS_MS } from '../src/shell/intent-words.js';
import { judgePlanted, report, exitOf, cleanControl, stopAtFirstRed, FIRST_RED } from './_mutant-verdict.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const BASE_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
/* WHAT THE SERVER SENDS SINCE THE BENCH CUT (1079-one-town-work-cut.sql): no hero holds an old trade's skill, and every farm gate reads the
   COMPANY's Farming, `trade_jobs.trades.farming` (hr_trade_level_of). A window reading the hero's `skills.farming` stands at Level 1 here. */
for (const k of ['mining', 'woodcutting', 'fishing', 'farming', 'cooking', 'crafting', 'smithing', 'runecrafting']) delete BASE_ENV.skills[k];
const tradesAt = (farming) => ({ trades: Object.fromEntries(['mining', 'woodcutting', 'fishing', 'farming', 'cooking', 'smithing', 'woodcrafting', 'runecutting', 'artificing']
  .map((k) => [k, { xp: 0, level: k === 'farming' ? farming : 1 }])), job: null });
BASE_ENV.trade_jobs = tradesAt(1);
const FARM = {
  farm_land: { cap: 3, plot_level: 1, upgrade: { level: 2, gold: 500, farming: 5 },
    plots: [{ i: 0, crop: 'turnip', ready: false, ready_in_s: 5400, waterable: true, regrows_left: null, by: 0, by_name: 'Alda', extra: false },
      { i: 1, crop: 'turnip', ready: true, ready_in_s: 0, waterable: false, regrows_left: null, by: 1, by_name: 'Bren', extra: false }] },
  inventory: Object.assign(clone(BASE_ENV.inventory), { turnip_seed: 8 }),
};
/* The shared field: room for 2, plot 0 growing (Bren planted it), plot 1 empty, and an
   EXTRA plot 3 past the cap, ready (Alda planted it). */
const SHARED = {
  farm_land: { cap: 2, plot_level: 1, upgrade: null,
    plots: [{ i: 0, crop: 'turnip', ready: false, ready_in_s: 600, waterable: false, regrows_left: null, by: 1, by_name: 'Bren', extra: false },
      { i: 3, crop: 'turnip', ready: true, ready_in_s: 0, waterable: false, regrows_left: null, by: 0, by_name: 'Alda', extra: true }] },
};
const EXTRA_HARVEST = { ok: true, plot: 3, crop: 'turnip', produce: 'turnip', qty: 2, xp: 672, regrew: false, withered: false, extra: true, planted_by: 0, stored: { turnip: 2 } };
const HARVEST = { ok: true, plot: 1, crop: 'turnip', produce: 'turnip', qty: 3, xp: 1008, regrew: false, withered: false,
  replant: { ok: true, bought: 0, plot: 1, crop: 'turnip' } };
/* Report #66: tomatoes REGROW. Room for 3: plot 0 growing (the server says 4 more regrows), plot 1
   ready (3 more), plot 2 ready on its LAST harvest (0 more: it withers, so its no-replant press clears the plot). */
const REGROW = {
  farm_land: { cap: 3, plot_level: 4, upgrade: null,
    plots: [{ i: 0, crop: 'tomato', ready: false, ready_in_s: 3600, waterable: false, regrows_left: 4, by: 0, by_name: 'Alda', extra: false },
      { i: 1, crop: 'tomato', ready: true, ready_in_s: 0, waterable: false, regrows_left: 3, by: 0, by_name: 'Alda', extra: false },
      { i: 2, crop: 'tomato', ready: true, ready_in_s: 0, waterable: false, regrows_left: 0, by: 0, by_name: 'Alda', extra: false }] },
};
/* the carrot's own Farming (gathering.js CROPS, a lever: 10 -> 11 in the bench cut), so a retune keeps each arm's point */
const CARROT_REQ = CROPS.carrot.req;
/* FW-9: room for 4 at tier 2, Farming at the carrot's, plot 1 growing; 2 carrot seeds and no turnip seed, so the third plant is refused. */
const SOW = {
  farm_land: { cap: 4, plot_level: 2, upgrade: null,
    plots: [{ i: 1, crop: 'turnip', ready: false, ready_in_s: 7200, waterable: false, regrows_left: null, by: 0, by_name: 'Alda', extra: false }] },
  trade_jobs: tradesAt(CARROT_REQ),
  inventory: Object.assign(clone(BASE_ENV.inventory), { carrot_seed: 2, turnip_seed: 0 }),
};
/* The stub server's plant: a seed from the bag into the plot, or the server's refusal when none is left. */
function sowOn(body, s) {
  const inv = s.env.inventory;
  if (!(inv.carrot_seed > 0)) return { ok: false, error: 'insufficient_seed' };
  inv.carrot_seed -= 1;
  s.env.farm_land.plots.push({ i: body.p_plot_idx, crop: body.p_crop, ready: false, ready_in_s: 21600, waterable: true, regrows_left: null, by: 0, by_name: 'Alda', extra: false });
  return { ok: true, plot: body.p_plot_idx, crop: body.p_crop };
}
/* FW-10: Farming at the carrot's on tier-2 land, two empty plots, no carrot seed, and the Shop's seed counter (its server offers). The live Shop
   sells gear over the seeds, so the fixture's does too: with no gear the Buy tab is short enough (since its lists lost their standing lines,
   2026-12-21) that the seed row stood in view without the link's reveal, and the 'seed row out of view' mutant went uncaught. */
const SHOP_GEAR = ['bronze', 'iron'].flatMap((m, i) => ['helm', 'platebody', 'platelegs', 'boots', 'gauntlets', 'belt'].map((p, j) => ({ offer: 'supply.' + m + '_' + p, item: m + '_' + p, kind: 'gear', price: 20 + 40 * i + j })));
const SEEDLESS = {
  farm_land: { cap: 2, plot_level: 2, upgrade: null, plots: [] },
  trade_jobs: tradesAt(CARROT_REQ),
  inventory: Object.assign(clone(BASE_ENV.inventory), { turnip_seed: 4 }),
  shop: Object.assign(clone(BASE_ENV.shop), { offers: BASE_ENV.shop.offers.concat(SHOP_GEAR, [
    { offer: 'supply.turnip_seed', item: 'turnip_seed', kind: 'seed', price: 5 }, { offer: 'supply.carrot_seed', item: 'carrot_seed', kind: 'seed', price: 10 }]) }),
};
const CLEAR = { ok: true, plot: 1, crop: 'tomato', produce: 'tomato', qty: 3, xp: 4410, regrew: false, withered: false, extra: false, cleared: true, regrows_left: null };
/* FW-11 TEND THE FIELD (1017-tend-the-field.sql): room for 3, plot 0 ready, plot 1 growing, plot 2 empty, no seed in the bag; the
   server's bill buys one seed for 5 gp, and its compact bill for Turnip in every plot it plants buys two for 10 gp. */
const TEND = {
  farm_land: { cap: 3, plot_level: 1, upgrade: null,
    plots: [{ i: 0, crop: 'turnip', ready: true, ready_in_s: 0, waterable: false, regrows_left: null, by: 0, by_name: 'Alda', extra: false },
      { i: 1, crop: 'turnip', ready: false, ready_in_s: 5400, waterable: true, regrows_left: null, by: 0, by_name: 'Alda', extra: false }] },
  farm_tend: { harvest: [0], plant: [{ i: 0, crop: 'turnip' }], water: [0, 1], empty: [{ i: 2, crop: null, why: 'unplanted' }],
    seeds: [{ seed: 'turnip_seed', crop: 'turnip', use: 1, bag: 0, storage: 0, buy: 1, price: 5, gold: 5 }], gold: 5,
    choices: [{ crop: 'turnip', plant: 2, water: 3, bag: 0, storage: 0, buy: 2, gold: 10, price: 5, empty: [], why: null }] },
};
const TENDED = { ok: true, crop: null, harvested: [{ i: 0, crop: 'turnip', produce: 'turnip', qty: 3, xp: 1008, regrew: false, withered: false, extra: false, stored: { turnip: 3 } }],
  planted: [{ i: 0, crop: 'turnip' }], watered: [0, 1], bought: [{ seed: 'turnip_seed', qty: 1, gold: 5 }], gold: 5, xp: 1260,
  empty: [{ i: 2, crop: null, why: 'unplanted' }], failed: [] };
const RPCS = ['hr_farm_plant', 'hr_farm_water', 'hr_farm_harvest', 'hr_farm_harvest_replant', 'hr_farm_harvest_clear', 'hr_farm_upgrade_plot', 'hr_farm_tend'];
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => Object.assign(clone(s.env), { version: ++s.version, ok: true }))({ p_slot: slot })));
    if (name === 'hr_load' || name === 'hr-accrue') return json(Object.assign(clone(s.env), { version: ++s.version, ok: true }));
    if (RPCS.includes(name)) {
      await new Promise((ok) => setTimeout(ok, 400));
      if (typeof s.answers[name] === 'function') return json(s.answers[name](body, s));
      return json(s.answers[name] || (name === 'hr_farm_harvest_replant' ? HARVEST : { ok: true }));
    }
    return json({ ok: true });
  });
}

async function signInAndPlay(page, base) {
  /* DOMContentLoaded with a long boot (alpha-windows' BOOTED): the `load` event also waits for every image, and on a
     loaded box the 6 s default timed out before the page drew anything a rule reads. */
  await page.goto(base + '/play.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hs-launchers'));
}

async function checks(overrides, { stopAtFirst = false } = {}) {
  const fails = [];
  if (stopAtFirst) stopAtFirstRed(fails);   // a mutant needs ONE red rule (tests/_mutant-verdict.mjs)
  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const W = '[data-hs-win="farm"] ';
  const open = async (sections, answers, viewport, before, early) => {
    const ctx = await browser.newContext({ viewport: viewport || { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const s = { env: Object.assign(clone(BASE_ENV), sections), version: 1, calls: [], answers: answers || {} };
    await stub(page, s);
    if (before) await before(page);
    const up = await signInAndPlay(page, 'http://127.0.0.1:' + port);
    if (early && early()) fails.push('FW-12 the Farm\'s code was asked for before its window opened');
    await page.keyboard.press('j');
    const opened = up && await wait(page, () => document.querySelector('[data-hs-win="farm"] .hw-farm'), null, 4000);
    return { ctx, page, errors, s, opened };
  };
  const sent = (s, n) => s.calls.filter((c) => c.name === n);
  const press = async (page, sel, rule) => { try { await page.click(sel, { timeout: 1500 }); return true; } catch { fails.push(rule + ' could not press ' + sel); return false; } };
  const txt = (page, sel) => page.evaluate((q) => { const e = document.querySelector(q); return e ? e.textContent : null; }, sel);
  const idle = (page) => wait(page, () => !document.querySelector('[data-hs-win="farm"] .hw-farm.is-pending'), null, 4000);
  const shown = (page, sel) => page.evaluate((q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, sel);
  try {
    {
      const { ctx, page, errors, s, opened } = await open(clone(FARM));
      if (!opened) fails.push('FW-1 the Farm window did not open from J');
      else {
        if (errors.length) fails.push('FW-1 console errors: ' + errors.join(' | ').slice(0, 300));
        const plots = await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="farm"] .hw-plot')].map((li) => li.querySelector('.hw-plot-say').textContent));
        if (plots.length !== 3 || !/^Turnip1h 30m left$/.test(plots[0]) || plots[1] !== 'TurnipReady' || plots[2] !== 'Empty') fails.push('FW-1 the field reads ' + JSON.stringify(plots));
        /* THE PLOT'S WORDS STAND CENTRED UNDER IT, as its press does (v0.2.141 gate: "Empty" at the left edge over a centred Plant): the words' own
           extent, not their box (a box can stretch the plot's width and still hold its words at the left) */
        const off = await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="farm"] .hw-plot')].map((li) => {
          const p = li.getBoundingClientRect(), range = document.createRange();
          range.selectNodeContents(li.querySelector('.hw-plot-say span'));
          const s = range.getBoundingClientRect();
          return Math.round(Math.abs((s.left + s.right) / 2 - (p.left + p.right) / 2));
        }));
        if (off.some((d) => d > 2)) fails.push('FW-1 a plot\'s words stand off its centre (px): ' + JSON.stringify(off));
        /* playtest loop 9: a fourth plot on a row of its own, and the window ended over it */
        const cols = await page.evaluate(() => getComputedStyle(document.querySelector('[data-hs-win="farm"] .hw-field')).gridTemplateColumns.split(' ').length);
        if (cols < 4) fails.push('FW-1 the field holds ' + cols + ' plots a row, want 4');
        // FW-3 (before anything changes): Harvest only on the server's ready plot
        if (await shown(page, W + '.hw-plot[data-plot="0"] .hw-harvest')) fails.push('FW-3 the growing plot shows Harvest');
        if (!(await shown(page, W + '.hw-plot[data-plot="1"] .hw-harvest'))) fails.push('FW-3 the ready plot shows no Harvest');
        /* Tyler 10-25: each label says what its verb does: Harvest and replant = hr_farm_harvest_replant (pressed below),
           Harvest only = hr_farm_harvest (the leave verb) */
        const labels = await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="farm"] .hw-plot[data-plot="1"] button.hh-tool')].map((b) => [b.getAttribute('data-hs-act'), b.textContent]));
        if (JSON.stringify(labels) !== JSON.stringify([['harvest', 'Harvest and replant'], ['leave', 'Harvest only']])) fails.push('FW-3 the ready plot\'s buttons read ' + JSON.stringify(labels));
        // FW-2
        await press(page, W + '.hw-plot[data-plot="2"] .hw-soil', 'FW-2');
        await wait(page, () => document.querySelector('[data-hs-win="farm"] .hw-sow.is-on'), null, 2000);
        const turnip = await txt(page, W + '.hw-seeds li[data-crop="turnip"] small');
        const carrot = await txt(page, W + '.hw-seeds li[data-crop="carrot"] small');
        if (!/8 seeds in bag/.test(turnip || '') || !new RegExp('Needs Farming ' + CARROT_REQ + '\\b').test(carrot || '')) fails.push('FW-2 the picker reads turnip ' + JSON.stringify(turnip) + ', carrot ' + JSON.stringify(carrot));
        if (!(await page.evaluate(() => document.querySelector('[data-hs-win="farm"] .hw-seeds li[data-crop="carrot"] button').disabled))) fails.push('FW-2 carrot can be planted at Farming 1');
        /* the tier line agrees with the picker (playtest 2026-10-29 #12): the soil needs Farming 5, the carrot itself its own (CARROT_REQ) */
        const tier = await txt(page, W + '.hw-tier');
        if (!new RegExp('^Soil Tier 1 ?Crops Turnip ?Next Tier Adds Carrot \\(Farming ' + CARROT_REQ + '\\).* ?Requires Farming 5$').test(tier || '')) fails.push('FW-2 the tier line reads ' + JSON.stringify(tier) + ' beside "Needs Farming ' + CARROT_REQ + '"');
        /* the tier is priced in gold only: the Farmer's Deed left the catalogue with its sources (2026-10-23) and its server
           payment with lane/c-dead-plot-deed (2026-11-07), so the line never offers one */
        if (/Deed/.test(tier || '')) fails.push('FW-2 the tier line offers a Farmer\'s Deed, which no player can get: ' + JSON.stringify(tier));
        await press(page, W + '.hw-seeds li[data-crop="turnip"] button', 'FW-2');
        await page.waitForTimeout(60);
        if (!(await page.evaluate(() => document.querySelector('[data-hs-win="farm"] [data-hs-act="water"]').disabled))) fails.push('FW-2 a control stayed on while the plant was in flight');
        await idle(page);
        const pl = sent(s, 'hr_farm_plant');
        if (pl.length !== 1 || pl[0].body.p_plot_idx !== 2 || pl[0].body.p_crop !== 'turnip' || pl[0].body.p_slot !== 0) fails.push('FW-2 Plant sent ' + JSON.stringify(pl.map((c) => c.body)));
        // FW-3
        await press(page, W + '.hw-plot[data-plot="1"] .hw-harvest', 'FW-3');
        await idle(page);
        const hv = sent(s, 'hr_farm_harvest_replant');
        if (hv.length !== 1 || hv[0].body.p_plot_idx !== 1 || sent(s, 'hr_farm_harvest').length) fails.push('FW-3 Harvest sent ' + JSON.stringify(s.calls.filter((c) => /harvest/.test(c.name))));
        const line = await txt(page, W + '.hh-intent-msg');
        if (!/Harvested 3 Turnips/.test(line || '') || !/Replanted/.test(line || '') || /Storage/.test(line || '')) fails.push('FW-3 the line reads ' + JSON.stringify(line));
        // FW-4
        await press(page, W + '.hw-plot[data-plot="0"] [data-hs-act="water"]', 'FW-4');
        await idle(page);
        const wt = sent(s, 'hr_farm_water');
        if (wt.length !== 1 || wt[0].body.p_plot_idx !== 0) fails.push('FW-4 Water sent ' + JSON.stringify(wt.map((c) => c.body)));
      }
      await ctx.close();
    }
    { // FW-5
      const { ctx, page, opened } = await open(clone(FARM), { hr_farm_plant: { ok: false, error: 'plot_cap', cap: 2 } });
      if (!opened) fails.push('FW-5 the window did not open');
      else {
        await press(page, W + '.hw-plot[data-plot="2"] .hw-soil', 'FW-5');
        /* the time an answer stands, shortened: every other timer of the page keeps its own */
        await page.evaluate((ms) => { const real = window.setTimeout; window.setTimeout = (fn, n, ...a) => real(fn, n === ms ? 1500 : n, ...a); }, ANSWER_STANDS_MS);
        await press(page, W + '.hw-seeds li[data-crop="turnip"] button', 'FW-5');
        await idle(page);
        const line = await txt(page, W + '.hh-intent-msg');
        if (!/No room/.test(line || '')) fails.push('FW-5 a refused plant reads ' + JSON.stringify(line));
        const left = await page.waitForFunction((q) => !document.querySelector(q).textContent, W + '.hh-intent-msg', { timeout: 6000 }).then(() => true, () => false);
        if (!left) fails.push('FW-5 the refusal still stands after its time: ' + JSON.stringify(await txt(page, W + '.hh-intent-msg')));
      }
      await ctx.close();
    }
    { // FW-7
      const { ctx, page, errors, s, opened } = await open(clone(SHARED), { hr_farm_harvest: EXTRA_HARVEST });
      if (!opened) fails.push('FW-7 the window did not open');
      else {
        if (errors.length) fails.push('FW-7 console errors: ' + errors.join(' | ').slice(0, 300));
        /* in Details, a press away (Tyler 2026-12-19) */
        if (await page.isVisible(W + '.hw-farm-shared')) fails.push('FW-7 the Farm opens with Details open');
        if (await page.isVisible(W + '.hs-more > summary')) await page.click(W + '.hs-more > summary');
        if (!(await shown(page, W + '.hw-farm-shared')) || !/^Shared by All Heroes: Plots and Farming Level$/.test((await txt(page, W + '.hw-farm-shared')) || '')) fails.push('FW-7 the window does not say the land is shared: ' + JSON.stringify(await txt(page, W + '.hw-farm-shared')));
        const drawn = await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="farm"] .hw-plot')].map((li) => li.getAttribute('data-plot')));
        if (drawn.join() !== '0,1,3') fails.push('FW-7 the field draws plots ' + JSON.stringify(drawn) + ', want 0,1 and the extra 3');
        const by0 = await txt(page, W + '.hw-plot[data-plot="0"] .hw-plot-by');
        if (by0 !== 'Planted by Bren') fails.push('FW-7 plot 0 says ' + JSON.stringify(by0) + ', want "Planted by Bren"');
        const by3 = await txt(page, W + '.hw-plot[data-plot="3"] .hw-plot-by');
        if (!/^Planted by Alda\. This extra plot goes away after you harvest it\.$/.test(by3 || '') || !(await page.evaluate(() => document.querySelector('[data-hs-win="farm"] .hw-plot[data-plot="3"]').classList.contains('is-extra')))) fails.push('FW-7 the extra plot says ' + JSON.stringify(by3));
        if (!/^Plots: \d \/ 2 Extra Plots: 1 \(single harvest\)$/.test((await txt(page, W + '.hw-farm-land')) || '')) fails.push('FW-7 the land line reads ' + JSON.stringify(await txt(page, W + '.hw-farm-land')));
        const lone = await txt(page, W + '.hw-plot[data-plot="3"] .hw-harvest');
        if (lone !== 'Harvest') fails.push('FW-7 the extra plot\'s one button reads ' + JSON.stringify(lone) + ', want "Harvest" (it never replants)');
        await press(page, W + '.hw-plot[data-plot="3"] .hw-harvest', 'FW-7');
        await idle(page);
        const hv = s.calls.filter((c) => /harvest/.test(c.name));
        if (hv.length !== 1 || hv[0].name !== 'hr_farm_harvest' || hv[0].body.p_plot_idx !== 3 || hv[0].body.p_slot !== 0) fails.push('FW-7 the extra plot\'s Harvest sent ' + JSON.stringify(hv));
        const line = await txt(page, W + '.hh-intent-msg');
        if (!/Harvested 2 Turnips/.test(line || '') || !/Sent to Storage\. Extra plot gone\.$/.test(line || '')) fails.push('FW-7 the line reads ' + JSON.stringify(line));
      }
      await ctx.close();
    }
    { // FW-8 (report #66)
      const { ctx, page, errors, s, opened } = await open(clone(REGROW), { hr_farm_harvest_clear: CLEAR,
        hr_farm_harvest: { ok: true, plot: 1, crop: 'tomato', produce: 'tomato', qty: 2, xp: 2940, regrew: true, withered: false, extra: false, regrows_left: 2 } });
      if (!opened) fails.push('FW-8 the window did not open');
      else {
        if (errors.length) fails.push('FW-8 console errors: ' + errors.join(' | ').slice(0, 300));
        const by0 = await txt(page, W + '.hw-plot[data-plot="0"] .hw-plot-by');
        if (by0 !== 'Planted by Alda. Regrows 4 more times.') fails.push('FW-8 the growing tomato says ' + JSON.stringify(by0));
        const labels = (i) => page.evaluate((n) => [...document.querySelectorAll('[data-hs-win="farm"] .hw-plot[data-plot="' + n + '"] button.hh-tool')].map((b) => [b.getAttribute('data-hs-act'), b.textContent]), i);
        const l1 = await labels(1);
        if (JSON.stringify(l1) !== JSON.stringify([['leave', 'Harvest (grows back 3 more times)'], ['clear', 'Harvest and clear']])) fails.push('FW-8 the ready tomato\'s buttons read ' + JSON.stringify(l1));
        const l2 = await labels(2);
        const by2 = await txt(page, W + '.hw-plot[data-plot="2"] .hw-plot-by');
        if (JSON.stringify(l2) !== JSON.stringify([['harvest', 'Harvest and replant'], ['leave', 'Harvest and clear']]) || !/Last harvest \(withers after\)\.$/.test(by2 || '')) fails.push('FW-8 the last-harvest tomato reads ' + JSON.stringify([l2, by2]));
        await press(page, W + '.hw-plot[data-plot="1"] [data-hs-act="clear"]', 'FW-8');
        await idle(page);
        const cl = s.calls.filter((c) => /harvest/.test(c.name));
        if (cl.length !== 1 || cl[0].name !== 'hr_farm_harvest_clear' || cl[0].body.p_plot_idx !== 1 || cl[0].body.p_slot !== 0) fails.push('FW-8 Harvest and clear sent ' + JSON.stringify(cl));
        const line = await txt(page, W + '.hh-intent-msg');
        if (!/Harvested 3 Tomato/.test(line || '') || !/Plot cleared\.$/.test(line || '')) fails.push('FW-8 the line reads ' + JSON.stringify(line));
        await press(page, W + '.hw-plot[data-plot="1"] [data-hs-act="leave"]', 'FW-8');
        await idle(page);
        const hv = s.calls.filter((c) => /harvest/.test(c.name)).slice(1);
        if (hv.length !== 1 || hv[0].name !== 'hr_farm_harvest' || hv[0].body.p_plot_idx !== 1) fails.push('FW-8 Harvest (grows back) sent ' + JSON.stringify(hv));
        const line2 = await txt(page, W + '.hh-intent-msg');
        if (!/^Harvested 2 Tomatoes, .*\. It grows back, and 2 more times after that\.$/.test(line2 || '')) fails.push('FW-8 the regrow line reads ' + JSON.stringify(line2));
      }
      await ctx.close();
    }
    { // FW-9 (Discord 0.2.95)
      const { ctx, page, errors, s, opened } = await open(clone(SOW), { hr_farm_plant: sowOn }, { width: 922, height: 423 });
      if (!opened) fails.push('FW-9 the window did not open');
      else {
        if (errors.length) fails.push('FW-9 console errors: ' + errors.join(' | ').slice(0, 300));
        /* the window's scroll box, how far it is scrolled, and whether a part of it is on screen */
        const view = (sel) => page.evaluate((q) => {
          let e = document.querySelector('[data-hs-win="farm"] .hw-farm');
          while (e && !(e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement;
          const t = document.querySelector(q), r = t && t.getBoundingClientRect(), b = e ? e.getBoundingClientRect() : { top: 0, bottom: innerHeight };
          return { top: e ? Math.round(e.scrollTop) : 0, seen: !!r && r.height > 0 && r.top >= b.top - 1 && r.top < b.bottom - 20 };
        }, sel);
        await press(page, W + '.hw-plot[data-plot="0"] .hw-soil', 'FW-9');
        if (!(await view(W + '.hw-sow.is-on .hw-sow-head')).seen) fails.push('FW-9 pressing an empty plot leaves the picker off screen');
        const order = await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="farm"] .hw-seeds li')].map((li) => li.getAttribute('data-crop')));
        if (order[0] !== 'carrot' || !/No seeds/.test((await txt(page, W + '.hw-seeds li[data-crop="turnip"] small')) || '')) fails.push('FW-9 the picker lists ' + JSON.stringify(order.slice(0, 3)) + ', want the plantable carrot first and turnip saying No seeds');
        const sow = W + '.hw-seeds li[data-crop="carrot"] [data-hs-act="sow"]';
        await page.evaluate((q) => {
          document.querySelector(q).scrollIntoView({ block: 'nearest' });
          window.__sowGone = 0;
          const el = document.querySelector('[data-hs-win="farm"] .hw-sow');
          new MutationObserver(() => { if (!el.classList.contains('is-on')) window.__sowGone++; }).observe(el, { attributes: true, attributeFilter: ['class'] });
        }, sow);
        const top0 = (await view(sow)).top;
        await press(page, sow, 'FW-9');
        await idle(page);
        const head = await txt(page, W + '.hw-sow.is-on .hw-sow-head');
        const top1 = (await view(sow)).top;
        const gone = await page.evaluate(() => window.__sowGone);
        if (head !== 'Plot 3' || gone || top1 !== top0) fails.push('FW-9 after a plant the picker reads ' + JSON.stringify(head) + ' (want "Plot 3"), hid ' + gone + ' time(s), scroll ' + top0 + ' -> ' + top1);
        const all = W + '.hw-seeds li[data-crop="carrot"] [data-hs-act="sowall"]';
        const label = await txt(page, all);
        if (label !== 'Plant 2 empty plots' || !(await shown(page, all))) fails.push('FW-9 the sweep reads ' + JSON.stringify(label));
        await press(page, all, 'FW-9');
        await page.waitForTimeout(60);
        if (!(await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="farm"] .hw-seeds button')].every((b) => b.disabled)))) fails.push('FW-9 a seed control stayed on while the sweep was in flight');
        await idle(page);
        const pl = sent(s, 'hr_farm_plant').map((c) => c.body.p_plot_idx + ':' + c.body.p_crop);
        if (pl.join() !== '0:carrot,2:carrot,3:carrot') fails.push('FW-9 the plants sent ' + JSON.stringify(pl) + ', want plot 0, then 2 and 3 in order, then stop');
        const line = await txt(page, W + '.hh-intent-msg');
        if (!/^Planted Carrot in 1 plot\. Stopped at plot 4: No seed/.test(line || '')) fails.push('FW-9 the sweep\'s line reads ' + JSON.stringify(line));
      }
      await ctx.close();
    }
    for (const [viewport, how] of [[{ width: 922, height: 423 }, 'press'], [{ width: 1440, height: 900 }, 'enter']]) { // FW-10
      const { ctx, page, errors, opened } = await open(clone(SEEDLESS), null, viewport);
      if (!opened) { fails.push('FW-10 the Farm did not open at ' + viewport.width + 'x' + viewport.height); await ctx.close(); continue; }
      await press(page, W + '.hw-plot[data-plot="0"] .hw-soil', 'FW-10');
      await wait(page, () => document.querySelector('[data-hs-win="farm"] .hw-sow.is-on'), null, 2000);
      const said = await txt(page, W + '.hw-seeds li[data-crop="carrot"] small');
      const link = W + '.hw-seeds li[data-crop="carrot"] small .hs-goto';
      /* the dot before the link is the line's own (format.js sepHtml), never a word left at a line's end when the link wraps (qa-mid-1211 b) */
      const dot = await page.evaluate((q) => { const a = document.querySelector(q), d = a && a.previousElementSibling; return !!d && d.classList.contains('hh-sep'); }, link);
      if (!/^Grows in 6h\. No seeds · Shop: 10 gp$/.test(said || '') || !dot || (await txt(page, link)) !== 'Shop: 10 gp')
        fails.push('FW-10 the carrot row reads ' + JSON.stringify(said) + ' with the link ' + JSON.stringify(await txt(page, link)) + (dot ? '' : ', its dot a word'));
      else if (!(await page.evaluate(() => document.querySelector('[data-hs-win="farm"] .hw-seeds li[data-crop="carrot"] [data-hs-act="sow"]').disabled)))
        fails.push('FW-10 a crop with no seed can be planted');
      else {
        /* Chat opens at its home on desktop (lane/a-chat-opens, CW-12), so "Enter opened Chat" is a Chat that was shut and is open
           after, or the caret Chat's key takes into an open Chat (wantsCaret): what the shell's Chat key does, either way */
        const chatWas = await page.evaluate(() => !!document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'));
        if (how === 'press') await press(page, link, 'FW-10');
        else { await page.focus(link); await page.keyboard.press('Enter'); }
        const landed = await wait(page, () => {
          const row = document.querySelector('[data-hs-win="shop"] [data-hs-find="carrot_seed"]');
          if (!row || !row.classList.contains('is-found') || !document.querySelector('[data-hs-win="shop"] .hw-tab[data-tab="buy"][aria-selected="true"]')) return false;
          let box = row.parentElement;
          while (box && !box.hasAttribute('data-hs-win') && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
          const r = row.getBoundingClientRect(), b = box.getBoundingClientRect();
          return r.height > 0 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
        }, null, 4000);
        const where = await page.evaluate(() => ({ open: [...document.querySelectorAll('[data-hs-win]')].map((w) => w.getAttribute('data-hs-win')),
          caret: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('[data-hs-win="chat"]')) }));
        if (!landed) fails.push('FW-10 ' + how + ' on the link at ' + viewport.width + 'x' + viewport.height + ' left the carrot seed\'s Buy row out of view or unringed; open: ' + where.open.join(','));
        if (how === 'press' && where.open.includes('farm')) fails.push('FW-10 the phone kept the Farm sheet under the Shop: ' + where.open.join(','));
        if (how === 'enter' && ((!chatWas && where.open.includes('chat')) || where.caret)) fails.push('FW-10 Enter on the link was Chat\'s key (' + (where.caret ? 'the caret went to Chat' : 'Chat opened') + ')');
      }
      if (errors.length) fails.push('FW-10 console errors: ' + errors.join(' | ').slice(0, 300));
      await ctx.close();
    }
    { // FW-11
      const { ctx, page, errors, s, opened } = await open(clone(TEND), { hr_farm_tend: TENDED });
      if (!opened) fails.push('FW-11 the Farm did not open with a tend bill');
      else {
        const bill = () => page.evaluate(() => [...document.querySelectorAll('[data-hs-win="farm"] .hw-tend-bill li')].map((li) => li.textContent.trim()));
        const goSel = W + '[data-hs-act="tend"]';
        const want = ['Harvest 1 plot', 'Replant 1 plot', 'Seeds Bought 1 Turnip Seed', 'Seed Cost 5 gp', 'Water 2 plots', 'Plot 3 Empty'];
        if (!(await shown(page, W + '.hw-tend')) || JSON.stringify(await bill()) !== JSON.stringify(want)) fails.push('FW-11 the bill reads ' + JSON.stringify(await bill()));
        if ((await txt(page, goSel)) !== 'Tend Field — 5 gp') fails.push('FW-11 the press reads ' + JSON.stringify(await txt(page, goSel)));
        if (await press(page, goSel, 'FW-11')) {
          const off = await wait(page, () => !!document.querySelector('[data-hs-win="farm"] .hw-farm.is-pending')
            && document.querySelector('[data-hs-win="farm"] [data-hs-act="tend"]').disabled
            && document.querySelector('[data-hs-win="farm"] [data-hs-act="tendcrop"]').disabled, null, 2000);
          if (!off) fails.push('FW-11 the controls stay on while the press is in flight');
          await idle(page);
          const t1 = sent(s, 'hr_farm_tend');
          if (t1.length !== 1 || t1[0].body.p_slot !== 0 || t1[0].body.p_crop !== null || t1[0].body.p_gold !== 5 || typeof t1[0].body.p_idem !== 'string')
            fails.push('FW-11 the press sent ' + JSON.stringify(t1.map((c) => c.body)));
          const line = await txt(page, W + '.hh-intent-msg');
          if (line !== 'Harvested 3 Turnips. Sent to Storage: 3 Turnips. Planted 1 plot. Watered 2 plots. +1,260 Farming XP. Bought 1 Turnip Seed for 5 gp.') fails.push('FW-11 the line reads ' + JSON.stringify(line));
        }
        /* Plant with: Turnip in every plot it plants, the server's compact bill for it, then one press carrying that crop and that gold */
        await page.selectOption(W + '[data-hs-act="tendcrop"]', 'turnip');
        const picked = await wait(page, () => [...document.querySelectorAll('[data-hs-win="farm"] .hw-tend-bill li')].some((li) => li.textContent.trim() === 'Plant Turnip 2 plots'), null, 2000);
        if (!picked || !(await bill()).includes('Seeds Bought 2 Turnip Seeds') || !(await bill()).includes('Seed Cost 10 gp') || (await txt(page, goSel)) !== 'Tend Field — 10 gp')
          fails.push('FW-11 the bill for Turnip reads ' + JSON.stringify(await bill()) + ' / ' + JSON.stringify(await txt(page, goSel)));
        else if (await press(page, goSel, 'FW-11')) {
          await idle(page);
          const t2 = sent(s, 'hr_farm_tend');
          if (t2.length !== 2 || t2[1].body.p_crop !== 'turnip' || t2[1].body.p_gold !== 10) fails.push('FW-11 the picked press sent ' + JSON.stringify(t2.map((c) => c.body)));
        }
        /* each seed row says what its crop makes, from the data (the Turnip's mana drink) */
        if (await press(page, W + '.hw-plot[data-plot="2"] .hw-soil', 'FW-11')) {
          await wait(page, () => document.querySelector('[data-hs-win="farm"] .hw-sow.is-on'), null, 2000);
          const makes = await txt(page, W + '.hw-seeds li[data-crop="turnip"] .hw-seed-makes');
          if (makes !== 'Makes Turnip Juice (+96 mana)') fails.push('FW-11 the turnip row says it makes ' + JSON.stringify(makes));
        }
        if (errors.length) fails.push('FW-11 console errors: ' + errors.join(' | ').slice(0, 300));
      }
      await ctx.close();
    }
    for (const viewport of [{ width: 1366, height: 657 }, { width: 844, height: 390 }]) { // FW-14
      const { ctx, page, opened } = await open(clone(TEND), {}, viewport);
      const at = viewport.width + 'x' + viewport.height;
      if (!opened || !(await shown(page, W + '.hw-tend'))) fails.push('FW-14 the Farm did not open with a tend bill at ' + at);
      else {
        await page.waitForTimeout(500);
        const seen = await page.evaluate(() => {
          const b = document.querySelector('[data-hs-win="farm"] [data-hs-act="tend"]'), q = b.getBoundingClientRect(), w = b.closest('.hs-win-body').getBoundingClientRect();
          const hit = [q.top + 2, q.bottom - 2].every((y) => { const e = document.elementFromPoint(q.left + q.width / 2, y); return !!e && b.contains(e); });
          return { press: [Math.round(q.top), Math.round(q.bottom)], body: [Math.round(w.top), Math.round(w.bottom)], whole: q.height > 0 && q.top >= w.top && q.bottom <= Math.min(w.bottom, innerHeight), hit };
        });
        if (!seen.whole || !seen.hit) fails.push('FW-14 at ' + at + ' Tend the field opens out of view: ' + JSON.stringify(seen));
        if (!(await shown(page, W + '.hw-water-does')) || (await txt(page, W + '.hw-water-does')) !== 'Watering: 2× Growth Speed for 2h') fails.push('FW-14 Water does not say what it does: ' + JSON.stringify(await txt(page, W + '.hw-water-does')));
      }
      await ctx.close();
    }
    { // FW-11b: nothing to do, so the press is off and the bill says so
      const quiet = clone(TEND);
      Object.assign(quiet.farm_tend, { harvest: [], plant: [], water: [], seeds: [], gold: 0, empty: [], choices: [] });
      const { ctx, page, opened } = await open(quiet);
      if (!opened) fails.push('FW-11 the Farm did not open with an empty bill');
      else {
        const go = await page.evaluate(() => { const b = document.querySelector('[data-hs-win="farm"] [data-hs-act="tend"]'); return b ? [b.textContent, b.disabled] : null; });
        const lines = await page.evaluate(() => [...document.querySelectorAll('[data-hs-win="farm"] .hw-tend-bill li')].map((li) => li.textContent.trim()));
        if (JSON.stringify(go) !== JSON.stringify(['Tend Field', true]) || JSON.stringify(lines) !== JSON.stringify(['None'])
          || await shown(page, W + '.hw-tend-pick')) fails.push('FW-11 with nothing to do the press reads ' + JSON.stringify(go) + ' and the bill ' + JSON.stringify(lines));
      }
      await ctx.close();
    }
    { // FW-12
      const asked = [];
      const { ctx, page } = await open(clone(FARM), {}, null, async (p) => {
        await p.route('**/farm-body.js*', (r) => { asked.push(r.request().url()); return asked.length === 1 ? r.abort() : r.continue(); });
      }, () => asked.length);
      const said = await wait(page, () => /^Couldn.t load this\. Retrying…$/.test((document.querySelector('[data-hs-win="farm"] [data-farm-door]') || {}).textContent || ''), null, 4000);
      if (!said) fails.push('FW-12 a failed fetch reads ' + JSON.stringify(await txt(page, W + '[data-farm-door]')));
      if (!(await wait(page, () => document.querySelectorAll('[data-hs-win="farm"] .hw-plot').length === 3, null, 9000))) fails.push('FW-12 the Farm never came after a failed fetch (' + asked.length + ' asks)');
      /* the failed ask, the file itself, and (this server says no-store, so nothing is cached) the import's own read of it */
      if (asked.length !== 3) fails.push('FW-12 the Farm was asked for ' + asked.length + ' times, want the failed ask, the file and its import');
      await ctx.close();
    }
    { // FW-13
      /* "Held" is the page's own modulepreload set, and every fetch() of one counts from the page's first request, not from core/farm.js's
         first ask: late-import.js's graph walk is parallel, and any late import on the page (the live engine's, at boot or beside the Farm)
         shares one `have` with the Farm's, so a held file such as data/items.js can be re-fetched before core/farm.js is asked for or by
         another late import that finished first, after which the Farm's walk skips it (GitHub run 47475933443 escaped the old window,
         lane/farm-flake 2026-12-04). Whichever late import is first walks with `have` holding only the preloads, so a broken `have`
         fetches a held file before the Farm is built, every run. */
      const child = [], fetched = [];
      const { ctx, page } = await open(clone(FARM), {}, null, async (p) => {
        await p.route('**/src/core/farm.js*', (r) => { child.push(r.request().url()); return child.length === 1 ? r.abort() : r.continue(); });
        p.on('request', (r) => { if (r.resourceType() === 'fetch' && /\.js(\?|$)/.test(r.url())) fetched.push(r.url()); });
      }, () => child.length);
      if (!(await wait(page, () => document.querySelectorAll('[data-hs-win="farm"] .hw-plot').length === 3, null, 12000))) fails.push('FW-13 the Farm never came after core/farm.js was lost once (' + child.length + ' asks): ' + JSON.stringify(await txt(page, W + '[data-farm-door]')));
      if (!child.length) fails.push('FW-13 core/farm.js was not asked for with the Farm (the rule reads nothing)');
      const held = new Set(await page.evaluate(() => [...document.querySelectorAll('link[rel="modulepreload"]')].map((l) => /** @type {HTMLLinkElement} */ (l).href)));
      if (!held.size) fails.push('FW-13 the page holds no modulepreload links (the rule reads nothing)');
      if (!fetched.some((u) => /\/src\/core\/farm\.js/.test(u))) fails.push('FW-13 core/farm.js was never fetched by the late import (the rule reads nothing): ' + fetched.length + ' fetches');
      const again = fetched.filter((u) => held.has(u));
      if (again.length) fails.push('FW-13 modules the page held were asked for again: ' + again.slice(0, 6).join(' ') + (again.length > 6 ? ' (+' + (again.length - 6) + ')' : ''));
      await ctx.close();
    }
    { // FW-6
      const { ctx, page, opened } = await open({});
      if (!opened) fails.push('FW-6 the window did not open without the section');
      else {
        if (await page.evaluate(() => document.querySelectorAll('[data-hs-win="farm"] .hw-plot').length) !== 0) fails.push('FW-6 plots were invented');
        if (!(await shown(page, W + '.hw-farm-wait'))) fails.push('FW-6 the window does not say the field is loading');
      }
      await ctx.close();
    }
  } catch (e) { if (e !== FIRST_RED) throw e; } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

const MUTANTS = [
  ['Tend the field stands under the plots again (2026-12-18)', 'src/shell/windows/farm-body.js', "    + tendHtml()\n", '', [['src/shell/windows/farm-body.js', "    + '<section class=\"hw-sow\">", "    + tendHtml() + '<section class=\"hw-sow\">"]]],
  ['Harvest opens on the client clock, not the server', 'src/shell/windows/farm-body.js', "cls(harvest, 'is-on', !!p && p.ready);", "cls(harvest, 'is-on', !!p);"],
  ['Harvest leaves the plot empty', 'src/shell/windows/farm-body.js', "harvestPlot(ctx.account, cs, plot, action === 'harvest')", "harvestPlot(ctx.account, cs, plot, false)"],
  ['the Farm reads the hero\'s old Farming skill (1079 deletes it)', 'src/shell/windows/farm-body.js', "    farming: tradeLevelOf(cs, 'farming'),", "    farming: cs.read('skills').farming ? cs.read('skills').farming.level : 1,"],
  ['the picker ignores the Farming level', 'src/shell/windows/farm-body.js', "st.farming < c.req ? t('farm.why_farming', { level: c.req })", "false ? t('farm.why_farming', { level: c.req })"],
  ['the reader invents room', 'src/session/farm-sections.js', 'cap: Math.min(cap, MAX_PLOTS)', 'cap: Math.max(cap, 4)'],
  ['the reader invents a field', 'src/session/farm-sections.js', "  const raw = read(cs, 'farm_land');\n", "  const raw = read(cs, 'farm_land') || { cap: 2, plot_level: 1, plots: [] };\n"],
  ['plant names another plot', 'src/session/farm-intents.js', 'p_plot_idx: plot, p_crop: crop', 'p_plot_idx: plot + 1, p_crop: crop'],
  ['a plot\'s words stand at its left edge (v0.2.141 gate)', 'src/styles/windows.css', '.hw-plot-say { display: flex; flex-direction: column; align-items: center; text-align: center;', '.hw-plot-say { display: flex; flex-direction: column;'],
  ['a Farm refusal never leaves', 'src/shell/windows/farm-body.js', 'repaint(); answerAges(sc, repaint); }', 'repaint(); }'],
  ['a refusal reads as a generic line', 'src/data/text/farm.js', "  refused_plot_cap: 'No room for another plot',\n", ''],
  ['the window never says the land is shared', 'src/shell/windows/farm-body.js', "    + moreHtml('<p class=\"hs-note hw-farm-shared\">' + esc(t('farm.shared')) + '</p>')\n", ''],
  ['a plot never says who planted it', 'src/shell/windows/farm-body.js', "text(li.querySelector('.hw-plot-by'), !p ? '' :", "text(li.querySelector('.hw-plot-by'), true ? '' :"],
  ['an extra plot is not drawn', 'src/shell/windows/farm-body.js', '(_, i) => i).concat(extras);', '(_, i) => i);'],
  ['an extra plot is replanted', 'src/shell/windows/farm-body.js', "attr(harvest, 'data-hs-act', extra || vine ? 'leave' : 'harvest');", "attr(harvest, 'data-hs-act', vine ? 'leave' : 'harvest');"],
  ['the replant button reads plain Harvest (Tyler 10-25)', 'src/shell/windows/farm-body.js', "text(harvest, extra ? t('farm.harvest') : vine ?", "text(harvest, true ? t('farm.harvest') : vine ?"],
  ['the no-replant button reads Leave it empty (Tyler 10-25)', 'src/shell/windows/farm-body.js', "(regrow ? t('farm.harvest_clear') : t('farm.harvest_only'))", "(regrow ? t('farm.harvest_clear') : 'Leave it empty')"],
  ['the extra plot\'s button says replant (Tyler 10-25)', 'src/shell/windows/farm-body.js', "text(harvest, extra ? t('farm.harvest') : vine ?", "text(harvest, false ? t('farm.harvest') : vine ?"],
  /* Report #66: a regrowing crop (tomato) said "Harvest only" and grew back. */
  ['a regrowing crop offers Harvest only (#66)', 'src/shell/windows/farm-body.js', "const vine = regrow && more !== 0;", "const vine = false;"],
  ['a tomato on its last harvest offers Harvest only (#66)', 'src/shell/windows/farm-body.js', "(regrow ? t('farm.harvest_clear') : t('farm.harvest_only'))", "t('farm.harvest_only')"],
  ['a regrowing plot never says it grows back (#66)', 'src/shell/windows/farm-body.js', "    (!regrow ? '' :", "    (true ? '' :"],
  ['clear sends the plain harvest (#66)', 'src/session/farm-intents.js', "rpc('hr_farm_harvest_clear', {", "rpc('hr_farm_harvest', {"],
  ['the regrow count is not the server\'s (#66)', 'src/session/farm-sections.js', 'regrowsLeft: count(p.regrows_left)', 'regrowsLeft: 4'],
  ['the reader drops the planter', 'src/session/farm-sections.js', 'byName: nameOf(p.by_name)', 'byName: null'],
  /* Discord 0.2.95: "Scrolling up and down to select new plantable seeds over and over is tedious". */
  ['the picker closes after a plant (0.2.95)', 'src/shell/windows/farm-body.js', "sc.pick = nextEmpty(cs, ctx, at); return t('farm.planted_in'", "sc.pick = null; return t('farm.planted_in'"],
  ['the picker lists crops in catalogue order (0.2.95)', 'src/shell/windows/farm-body.js', '}).sort((a, b) => Number(!!a.why) - Number(!!b.why));', '});'],
  ['the picker hides while a plant is in flight (0.2.95)', 'src/shell/windows/farm-body.js', '(st.sc.pending || !st.land.plots.has(st.sc.pick))', '!st.land.plots.has(st.sc.pick)'],
  ['the picker is left off screen (0.2.95)', 'src/shell/windows/farm-body.js', "if (sow && typeof sow.scrollIntoView === 'function')", 'if (false)'],
  /* Tyler 2026-11-08: "there should be a direct line to click from here and get to the shop" */
  ['the no-seed row has no link to the Shop (11-08)', 'src/shell/windows/farm-body.js', '.concat(r.buy ? [SEP_PART, r.buy] : []));', '.concat([]));'],
  ['the no-seed row\'s dot is a word that can end a line (qa-mid-1211 b)', 'src/shell/windows/farm-body.js', '.concat(r.buy ? [SEP_PART, r.buy] : []));', ".concat(r.buy ? [' · ', r.buy] : []));"],
  ['the link opens the Shop with the seed row out of view (11-08)', 'src/shell/goto.js', '    revealInWindow(row);\n', ''],
  ['the link opens the Shop without asking for the row (11-08)', 'src/shell/shell.js', '    seekRow(wm, id, body);', '    void seekRow;'],
  /* Two layers keep Enter on the link: goto.js ownsKey in the shell, and the window manager's pressesControl (a focused button, audit
     2026-11-13). The link is a button, so either alone holds it: the mutant takes both (its fifth element: further [file, from, to]). */
  ['Enter on a link opens Chat (11-08)', 'src/shell/shell.js', 'if ((!ownsKey(e) || handHeld(e.target)) && focus.key(e, () => wm.handleKey(e)))', 'if (focus.key(e, () => wm.handleKey(e)))',
    [['src/shell/key-map.js', "  if (tag === 'button' || tag === 'summary') return true;", "  if (tag === 'summary') return true;"]]],
  ['Plant in all runs past a refusal (0.2.95)', 'src/shell/windows/farm-body.js', 'if (!r.ok) return n ? { ok: true, n, at, stop: r } : r;', 'if (!r.ok) continue;'],
  /* Tend the field (build plan L09): the server's bill on screen, then ONE press at that bill's gold. */
  ['a failed Farm fetch is never asked again', 'src/shell/body-loader.js', 'asking = false; failed = true;', 'failed = true;'],
  ['the import is asked for before its files have come (QA pass 10)', 'src/utils/late-import.js', '      await bring(url, seen);\n', ''],
  ['a child is not among the files fetched first', 'src/utils/late-import.js', '(m) => bring(new URL(m[2], url).href, seen)', '() => null'],
  ['the files the page has are fetched again', 'src/utils/late-import.js', 'have.add(l.href);', 'void l;'],
  ['a failed Farm fetch still reads Loading', 'src/shell/body-loader.js', "t(failed ? 'controls.load_failed' : loading)", 't(loading)'],
  ['the Farm is fetched before its window opens', 'src/shell/windows/farm.js', "const hostOf = (el) =>", "door.load(() => {});\nconst hostOf = (el) =>"],
  ['the tend press sends a price made on the client', 'src/shell/windows/farm-tend.js', 'gold: b.gold } : null;', 'gold: 0 } : null;'],
  ['the picked crop is not sent', 'src/shell/windows/farm-tend.js', '{ crop: b.pick ? b.pick.crop : null,', '{ crop: null,'],
  ['the bill hides the seeds it buys', 'src/shell/windows/farm-tend.js', 'for (const l of all.seeds) out.push(', 'for (const l of []) out.push('],
  ['the tend press stays on with nothing to do', 'src/shell/windows/farm-tend.js', "prop(go, 'disabled', !b.work || sc.pending);", "prop(go, 'disabled', sc.pending);"],
  ['a seed row never says what its crop makes', 'src/shell/windows/farm-body.js', "text(li.querySelector('.hw-seed-makes'), cropMakes(r.id));", ''],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'farm-window: ' + fails.length + ' rule(s) RED'
      : 'farm-window: opens on J; the server\'s plots; plant from own seeds; harvest-and-replant only when the server says ready; water; refusals in plain words; fails safe; one field for every hero (who planted each plot, an extra plot harvested once); a regrowing crop says it grows back and can be harvested and cleared; the picker comes on screen, lists the plantable crops first, stays on the next empty plot and plants them all in order');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(() => checks(null));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (FW-n); a plant that does not parse, a step that throws, or a line with no rule id is
     HARNESS, never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: this loop scored ANY fail line). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to, more] of MUTANTS) {
    const plant = {};
    let missing = '';
    for (const [f, a, b] of [[file, from, to]].concat(more || [])) {
      const text = plant[f] || (await readFile(join(ROOT, f), 'utf8')).replace(/\r\n/g, '\n');
      if (!text.includes(a)) { missing = f; break; }
      plant[f] = text.replace(a, b);
    }
    if (missing) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + missing); counts.harness++; continue; }
    console.log(report(name, await judgePlanted(plant, () => checks(plant, { stopAtFirst: true })), counts));
  }
  console.log(exitOf(counts) ? 'farm-window --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'farm-window --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
