#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/window-doors.mjs — A WINDOW THAT LOADS ON ITS FIRST OPEN OPENS WHERE ITS PRESS SAID (lane/boot-doors, SITE-10).
//
//   node tests/window-doors.mjs            the rules
//   node tests/window-doors.mjs --mutate   every planted defect must turn a NAMED rule red (stopping at the first; tests/_mutant-verdict.mjs),
//                                          each over the blocks of the rule its name starts with (tests/_alpha-windows.mjs runs)
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-59 | The Market, the Tower, a climb's end card, the Clan, the House, Settings, Friends, Inspect, Report a problem, the Outfit and Faction tabs, the Crier's bar and Configure action load on their first open, on the tab their press asked for, and a lost file is asked for again; the items' flavour lines come once the town is up
// ci-run: node tests/window-doors.mjs
// ci-run: node tools/mutant-gate.mjs node tests/window-doors.mjs --mutate
//
// mutant-anchors: src/shell/window-door.js src/shell/window-manager.js src/shell/body-loader.js src/styles/iron.css src/utils/late-import.js src/shell/windows/market-door.js src/shell/windows/market/state.js src/shell/windows/climb-card-door.js src/shell/renderers.js src/shell/windows/training-door.js src/shell/windows/havora-door.js src/shell/windows/havora/index.js src/shell/windows/house.js src/shell/windows/settings.js src/shell/windows/settings-door.js src/shell/windows/report.js src/shell/windows/report-door.js src/shell/windows/friends.js src/shell/windows/inspect.js src/shell/windows/inspect-door.js src/shell/windows/character/index.js src/shell/windows/chat-crier-door.js src/shell/windows/configure-action-door.js src/shell/item-flavour-door.js src/shell/windows/hunt-summary-iron.js
//
// The real play.html on the alpha windows' harness (tests/_alpha-windows.mjs: supabase-js and the REST paths stubbed): the real
// presses, with one file of the window lost once. That the town loads none of it is tests/module-preload.mjs MP-7's and the site
// build's; here the running page says so too (it holds no file of a window nobody opened).
//   WD-WARM    a creature's page comes by itself once the town stands (renderers.js warmWindows), and no window opens
//   WD-MARKET  the bag's "List on the market" is the Market's first open: while market-model.js is lost it says so, then the Sell tab
//              stands on that stack, with no reload and nothing the page held fetched again; shut and opened again it is the window,
//              at once. The alert's Open Trade as a first open lands on the Trade tab, its offer drawn
//   WD-SHUT    a window shut before its code came keeps no wish: the Market opens on Browse with no stack picked, the Tower on Climb
//   WD-ASK     a Market buy that asked is unasked once the window was shut: a window behind a door holds its asks where the shell ends them
//   WD-TOWER   the Places menu's Hearth Chest is the Tower's first open: tower-stage.js lost once, then the Chest tab; the menu's Burning
//              Tower line on the open window; nothing held fetched again
//   WD-CARD    a climb's end card lost once: the summary says so and its presses stand, then the card is drawn; Open chest lands on the
//              Tower's Chest tab, its first open
//   WD-TRAIN   the Training yard's first open with training.js lost once, then the window with its Start; a run started there is the one intent; shut
//              and opened again it is the window, at once
//   WD-HAVORA  the plaque's tap (the World's own ask: Havora on Works) is the Havora window's first open: while works.js is lost it says so, then the
//              Works tab, its foot's line drawn; the Tavern's tap on the open window lands on Round. Shut while it loads, it opens again on Hearth
//   WD-CLAN    the Clan's first open with clan-intents.js lost once, then the window; Enter in its search asks the server (a window's own
//              extra events reach it through the door)
//   WD-HOUSE   the Places menu's House with house-dummy.js lost once, then the window; a Build it asked for is unasked once shut. The home's sign
//              as its first open; Escape while it loads shuts it, nothing comes back by itself, and it opens again
//   WD-SETTINGS the fight settings' Effects door as its first open with data/settings.js lost once, then the Effects page, its search live.
//              Shut while it loads, it opens again on its first category
//   WD-REPORT  Settings, Help's Report a problem (a door behind a door) with report-model.js lost once, then Send posts one report
//   WD-FRIENDS Settings' Blocked players as its first open with block-list.js lost once, then Enter in its name field asks
//   WD-INSPECT a friend's Inspect gear as its first open with inspect.js lost once, then the worn piece and its tooltip
//              WD-REPORT, WD-FRIENDS, WD-INSPECT: shut while it loads it stays shut, and opens again
//   WD-OUTFIT  the Character window's Outfit tab with outfit.js lost once, then the wardrobe, a card's press heard. Shut while the tab loads, the
//              window stays shut and opens again on the tab, drawn
//   WD-FACTION the Faction tab (its section sent) with faction.js lost once, then the side's name
//   WD-CRIER   the chat's Crier button with chat-crier.js lost once, then the bar at the server's price, its press heard, the button shuts it.
//              Shut while it loads it stays shut, and opens again
//   WD-CONFIG  an action bar slot as Configure action's first open with action-table.js lost once, then the window; shut and opened again it is
//              the window at once, on the slot's own tab (the view the last opening left is forgotten through the door)
//   WD-PARTY   the Party window with party.js lost once, then the window; the town holds none of the windows and sheets that left it (2026-12-22)
//   WD-WARM    the Inventory and Character come by themselves once the town stands (renderers.js warmWindows): no window opens, and the first open
//              shows the bag with no loading line
//   WD-EARLY   the Inventory's key pressed before its code is in: a loading line, then the bag by itself, no error, and the key shuts it
//   WD-IRON    under ?ui=iron: a first open stands at its full size while its code is held (the Shop: 600 px or more, its one line), then is the stall at once, its
//              own body with it and no second loading line; and every other window comes behind the town with none opened by itself, the Hunt
//              Report's stage too (final review 2026-12-23 B6: the first Leave Hunt opened it black on "Loading…")
//   WD-JOIN    the join prompt, which opens itself, with its own file lost once: asked for again with nothing on screen; its sheets (summary.css,
//              character.css) stand between windows.css and app.css, where play.html had them (lazy-sheet.js PLACED)
//   WD-FLAVOUR the items' flavour lines (src/shell/item-flavour-door.js): the town asks for them by itself once it is up; a card drawn while
//              they are on their way has no flavour line, and once they came the same card has its line
// ════════════════════════════════════════════════════════════════════════
import { clone, pageRun, openWin, reloadAndPlay, wait, plain, mutate } from './_alpha-windows.mjs';
import { pressBar } from './_bar.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './_client-harness.mjs';
import { pathToFileURL } from 'node:url';

/* the copper ore's flavour line, as the lines' own module says it */
const COPPER_LINE = (await import(pathToFileURL(join(ROOT, 'src/data/item-descriptions.js')).href)).ITEM_DESC.copper_ore;

const LIST = { id: 'aaaaaaaa-0000-4000-8000-000000000001', item_id: 'copper_ore', qty: 5, each: 12, from: 'Wren' };
const CLAN_ID = 'cccccccc-0000-4000-8000-000000000001';
const SID = '0a0a0a0a-0000-4000-8000-00000000c1b0';
const at = () => new Date().toISOString();
/* The `tower` section as hr_tower_section answers it (the shape tests/tower-window.mjs pins), one key row. */
const tower = (o = {}) => ({ hunt: 'the_burning_tower',
  rules: { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: 300 },
  pays: { xp_pm: 375, coin: false, drops: false, bestiary: false, death_loss_pm: 0, blessings: false, stamina: true },
  best_floor: 32, record: 32, checkpoints: [0, 10, 20, 30], run: o.run || null, last: o.last || null, party: [],
  chest: { on: true, dry: 5, opens: 12, per_call: 20, own_pm: 500, own_family: 'bow', warmth_pm: 1200, week_ends: new Date(Date.now() + 3 * 864e5).toISOString(),
    cinders: { bag: 300, storage: 100, ring: 0 }, families: [{ family: 'tower', name: 'Tower', max: 6, held_max: 30, opened: 2, held: 3 }],
    keys: [{ key: 'bronze', item: 'tower_key_bronze', name: 'Bronze Key', from: 10, family: 'tower', skill_plus: 1, held: { bag: 2, storage: 0, ring: 0 }, base_pm: 160,
      chance_ppm: 326400, stokes_default: 1, stokes: [{ n: 1, pm: 1700, cost: 150 }], inside: { tower_cinders: 50 }, ready: true, outfits: [] }] } });
const GATES = { tower: { need: 5, level: 7, ok: true, short: [] }, calls: {} };
/* the World's own ask for a window (a tap on the plaque or the Tavern: src/data/world/sink-taps.js), as the pane takes it */
const PANE = 'src/app/world-pane.js';
const EMIT = readFileSync(join(ROOT, PANE), 'utf8').replace('  let shell = null;\n', '  let shell = null;\n  window.__emit = emit;\n');
/* the `training` section as hr_training_section answers it (the shape tests/training-window.mjs pins) */
const TRAINING = { skills: ['melee', 'ranged', 'magic', 'defense'], max_hours: 12, run: null, last_stop: null,
  quotes: [['melee', 272], ['ranged', 80], ['magic', 56], ['defense', 164]].map(([skill, fee_h]) => ({ skill, level: 20, fee_h, xp_h: 8100, hours_to_next: 5 })),
  dummy: { needs: 'homestead', has_home: true, owned: [], ladder: [150000], next_price: 150000, busy: null } };
const withYard = (e) => { inTown(e); e.training = TRAINING; e.party = null; };
const inTown = (e) => { e.hunt = null; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
/* one room-less home with a chest it can build, as the server sends it (the shape tests/house-window.mjs pins) */
const withHome = (e) => {
  inTown(e);
  e.home = { tier: 1, tiers: [{ offer: 'property.homestead', name: 'House', tier: 1, gold: 400, items: { normal_log: 30 }, need: 0, owned: true }], rooms: [] };
  e.depot = { used: 54, cap: 120, base: 100, tier: 1, chests: [{ chest: 'thicketwood_chest', name: 'Thicketwood Chest', stacks: 30, tier: 1, gold: 3000, items: { normal_log: 10 }, built: false }],
    next: { chest: 'thicketwood_chest', name: 'Thicketwood Chest', stacks: 30, tier: 1, gold: 3000, items: { normal_log: 10 }, can_build: true, why: null } };
};
const WREN = 'eeeeeeee-0000-4000-8000-000000000001';
const SOCIAL = { ok: true, online: 2, online_players: 2, friends: [{ id: WREN, name: 'Wren', slot: 0, online: true, doing: { kind: 'town' } }], incoming: [], outgoing: [], blocks: [] };
const withTower = (e) => { inTown(e); e.tower = tower(); e.entry_gates = GATES; };

/* what the page holds of the windows behind a door (any request it has made, a preload too) */
const BEHIND = /\/src\/shell\/(windows\/(market\/|tower(-chest|-catacombs)?\.js|clan\.js|training\.js|havora\/|house(-dummy)?\.js|settings\.js|report\.js|friends\.js|block-list\.js|inspect\.js|configure-(action|runes)\.js)|hearth-fire\.js|market-model\.js|report-model\.js|action-table\.js|tower-(stage|end-card)\.js)/;
const held = (page) => page.evaluate((re) => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => new RegExp(re).test(n)), BEHIND.source);
const tabOn = (page, win) => page.evaluate((w) => { const t = document.querySelector('[data-hs-win="' + w + '"] .hw-tab[aria-selected="true"]'); return t ? t.getAttribute('data-tab') : null; }, win);
const catOn = (page) => page.evaluate(() => { const t = document.querySelector('[data-hs-win="settings"] .st-tab.is-on'); return t ? t.getAttribute('data-cat') : null; });
const bodyText = async (page, win) => JSON.stringify(await page.evaluate((w) => { const b = document.querySelector('[data-hs-win="' + w + '"] .hs-win-body'); return b && b.textContent.slice(0, 120); }, win));
const shutWin = async (page, win) => {
  await page.click('[data-hs-win="' + win + '"] [data-hs-close]');
  return wait(page, (w) => !document.querySelector('[data-hs-win="' + w + '"]'), win, 2000);
};
const says = (page, win, words, ms) => wait(page, ([w, x]) => ((document.querySelector('[data-hs-win="' + w + '"] [data-hs-door]') || {}).textContent || '') === x, [win, words], ms);
/* `file` lost once; `asks` counts it, `again` the page's own modules fetched after it was lost */
async function lose(page, file) {
  const got = { asks: 0, again: [] };
  await page.route('**/' + file + '*', (r) => { got.asks++; return got.asks === 1 ? r.abort() : r.continue(); });
  page.on('request', (r) => { if (got.asks && /\/src\/(session\/account-session|shell\/shell|shell\/market-news|data\/items)\.js/.test(r.url())) got.again.push(r.url()); });
  return got;
}
/* `file` held back until `let go` */
async function hold(page, file) {
  let go = () => {};
  const gate = new Promise((ok) => { go = ok; });
  await page.route('**/' + file + '*', async (r) => { await gate; return r.continue(); });
  return go;
}
/* a factions section, its switch on, the hero on no side (2027-04-23-faction-section.sql hr_faction_section) */
const FACTIONS = { faction: null, can_join: false, joined_at: null, swap: null, swap_ready_at: null, standing: { last_ember: 0, first_flame: 0 }, today_ms: 0,
  day_cap_ms: 86400000, pieces: [], swap_need_ms: 36000000, cooldown_ms: 604800000 };
const LOST = 'Couldn\'t load this. Retrying…', LOADING = 'Loading…';
const listOnMarket = async (page, item) => {
  await page.click('.hw-pocket[data-item="' + item + '"]', { button: 'right' });
  await page.click('[data-hs-act="m-market"]');
};
const menuLine = async (page, label) => {
  await page.click('.hs-launchers [data-hs-group="town"]');
  await page.evaluate((x) => { const b = Array.from(document.querySelectorAll('.hs-launch-menu [data-hs-open], .hs-launch-menu button')).find((n) => n.textContent.trim().startsWith(x)); if (b) b.click(); }, label);
};
const sellOn = (page) => page.evaluate(() => { const p = document.querySelector('[data-hs-win="market"] .hw-mk-sell .hw-mk-sheet.is-on'); return p ? p.querySelector('.hw-mk-name').textContent : null; });

export async function checks(overrides, shots, opts = {}) {
  return pageRun(Object.assign({ [PANE]: EMIT }, overrides), shots, opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('WD-MARKET')) { // WD-MARKET
      const { ctx, page, up, errors } = await open({ mutateEnv: inTown });
      if (!up) fails.push('HARNESS WD-MARKET the screen did not mount');
      else {
        const had = await held(page);
        if (had.length) fails.push('WD-MARKET the town holds ' + had.length + ' file(s) of a window nobody opened: ' + had.slice(0, 3).join(' '));
        const lost = await lose(page, 'src/shell/market-model.js');
        await openWin(page, 'b', 'inventory');
        await listOnMarket(page, 'steel_sword');
        if (!(await says(page, 'market', LOST, 4000))) fails.push('WD-MARKET a lost file reads ' + JSON.stringify(await page.evaluate(() => (document.querySelector('[data-hs-win="market"] .hs-win-body') || {}).textContent)));
        const came = await wait(page, () => document.querySelector('[data-hs-win="market"] .hw-mk'), null, 12000);
        if (!came) fails.push('WD-MARKET the Market never came after market-model.js was lost once (' + lost.asks + ' asks)');
        else {
          await wait(page, () => document.querySelector('[data-hs-win="market"] .hw-mk-sell .hw-mk-sheet.is-on'), null, 2000);
          const got = [await tabOn(page, 'market'), await sellOn(page)];
          if (JSON.stringify(got) !== '["sell","Steel Sword"]') fails.push('WD-MARKET "List on the market" as the first open lands on ' + JSON.stringify(got) + ', want the Sell tab on Steel Sword');
          const laid = await page.evaluate(() => document.querySelector('[data-hs-win="market"] .hs-win-body > .hw-mk') !== null);
          if (!laid) fails.push('WD-MARKET the Market is not its body\'s own child (market.css lays it out there)');
          await shot(page, 'market-first-open');
          /* shut and opened again: the window at once, on the tab it was left on, no door in between */
          await openWin(page, 'm', 'market');
          const second = await page.evaluate(() => [!!document.querySelector('[data-hs-win="market"] .hw-mk'), !!document.querySelector('[data-hs-win="market"] [data-hs-door]')]);
          if (JSON.stringify(second) !== '[true,false]' || await tabOn(page, 'market') !== 'sell') fails.push('WD-MARKET opened again it shows ' + JSON.stringify([second, await tabOn(page, 'market')]));
        }
        if (lost.again.length) fails.push('WD-MARKET modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/market-model|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-MARKET console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-WARM')) { // WD-WARM: a creature's page comes by itself behind the town, after it and never beside it
      const asked = [];
      const { ctx, page, up } = await open({ mutateEnv: inTown, before: (p) => { p.on('requestfinished', (r) => { if (/windows\/monster\.js/.test(r.url())) asked.push(r.url()); }); } });
      if (!up) fails.push('HARNESS WD-WARM the screen did not mount');
      else {
        for (const t0 = Date.now(); !asked.length && Date.now() - t0 < 9000;) await page.waitForTimeout(100);
        if (!asked.length) fails.push('WD-WARM a creature\'s page did not come behind the town');
        if (await page.evaluate(() => !!document.querySelector('[data-hs-win="monster"]'))) fails.push('WD-WARM its window opened by itself');
      }
      await ctx.close();
    }
    if (runs('WD-MARKET')) { // WD-MARKET: the alert's Open Trade
      const { ctx, page, up } = await open({ mutateEnv: inTown });
      await page.route('**/rpc/hr_offer_view*', (r) => r.fulfill({ contentType: 'application/json',
        body: JSON.stringify({ ok: true, for_you: [Object.assign({ expires_at: new Date(Date.now() + 864e5).toISOString() }, LIST)], for_you_total: 1, yours: [], locked: false }) }));
      if (!up || !(await reloadAndPlay(page)) || !(await wait(page, () => Array.from(document.querySelectorAll('.hw-alert-do')).some((b) => b.textContent === 'Open Trade'), null, 8000))) fails.push('HARNESS WD-MARKET the offer\'s alert did not come');
      else {
        await page.evaluate(() => Array.from(document.querySelectorAll('.hw-alert-do')).find((b) => b.textContent === 'Open Trade').click());
        const there = await wait(page, () => /Wren/.test((document.querySelector('[data-hs-win="market"] .hw-pane.is-on[data-pane="offers"]') || {}).textContent || ''), null, 8000);
        if (!there) fails.push('WD-MARKET Open Trade as the first open lands on ' + JSON.stringify(await tabOn(page, 'market')));
      }
      await ctx.close();
    }
    if (runs('WD-SHUT')) { // WD-SHUT: the Market
      const { ctx, page, up } = await open({ mutateEnv: withTower });
      if (!up) fails.push('HARNESS WD-SHUT the screen did not mount');
      else {
        const go = await hold(page, 'src/shell/windows/market/index.js');
        await openWin(page, 'b', 'inventory');
        await listOnMarket(page, 'steel_sword');
        if (!(await says(page, 'market', LOADING, 3000))) fails.push('WD-SHUT a Market still loading reads ' + JSON.stringify(await page.evaluate(() => (document.querySelector('[data-hs-win="market"] .hs-win-body') || {}).textContent)));
        await page.click('[data-hs-win="market"] [data-hs-close]');
        await wait(page, () => !document.querySelector('[data-hs-win="market"]'), null, 2000);
        go();
        await openWin(page, 'm', 'market');
        await wait(page, () => document.querySelector('[data-hs-win="market"] .hw-mk'), null, 6000);
        const got = [await tabOn(page, 'market'), await sellOn(page)];
        if (JSON.stringify(got) !== '["browse",null]') fails.push('WD-SHUT a Market shut while it loaded opens again on ' + JSON.stringify(got) + ', want Browse');
        /* the stack it was asked on is gone too: the Sell tab, pressed, has none */
        await page.click('[data-hs-win="market"] .hw-tab[data-tab="sell"]');
        await page.waitForTimeout(400);
        if (await sellOn(page) !== null) fails.push('WD-SHUT the Sell tab holds a stack asked for before the Market was shut: ' + await sellOn(page));
        /* the Tower */
        const goT = await hold(page, 'src/shell/windows/tower.js');
        await menuLine(page, 'Hearth Chest');
        if (!(await says(page, 'tower', LOADING, 3000))) fails.push('WD-SHUT a Tower still loading has no line');
        await page.click('[data-hs-win="tower"] [data-hs-close]');
        await wait(page, () => !document.querySelector('[data-hs-win="tower"]'), null, 2000);
        goT();
        await menuLine(page, 'Burning Tower');
        await wait(page, () => document.querySelector('[data-hs-win="tower"] .tt-pane.is-on'), null, 6000);
        if (await tabOn(page, 'tower') !== 'climb') fails.push('WD-SHUT a Tower shut while it loaded opens again on ' + JSON.stringify(await tabOn(page, 'tower')) + ', want Climb');
      }
      await ctx.close();
    }
    if (runs('WD-ASK')) { // WD-ASK: the market's answers ride the envelope (the stub's every answer is the envelope)
      const item = { item_id: 'copper_ore', listable: true, floor: 1, ceiling: 100, lowest: 12, for_sale: 5, last_each: null, last_at: null };
      const { ctx, page, up } = await open({ mutateEnv: (e) => { inTown(e); Object.assign(e, { rules: { enabled: true, fee_bp: 100, fee_min: 1, cut_bp: 300, ttl_h: 168, max_listings: 20, max_lists_per_day: 40 },
        items: [item], item, asks: [{ each: 12, qty: 5, listings: [{ id: LIST.id, qty: 5, mine: false }] }], listings: [], history: [] }); } });
      const BUY = '[data-hs-win="market"] [data-hs-act="mk-buy"]';
      const words = () => page.evaluate((q) => { const b = document.querySelector(q); return b ? b.textContent : null; }, BUY);
      const ready = () => wait(page, (q) => { const b = document.querySelector(q); return b && !b.disabled && b.getClientRects().length > 0; }, BUY, 8000);
      if (!up || !(await openWin(page, 'm', 'market')) || !(await ready())) fails.push('HARNESS WD-ASK the Market shows no Buy: ' + JSON.stringify(await words()));
      else {
        const first = await words();
        await page.click(BUY);
        await page.waitForTimeout(300);
        const asked = await words();
        if (asked === first) fails.push('HARNESS WD-ASK a Buy did not ask: ' + JSON.stringify(first));
        await page.click('[data-hs-win="market"] [data-hs-close]');
        await wait(page, () => !document.querySelector('[data-hs-win="market"]'), null, 2000);
        await openWin(page, 'm', 'market');
        await ready();
        const again = await words();
        if (again !== first) fails.push('WD-ASK a Buy asked for, shut and opened again reads ' + JSON.stringify(again) + ', want ' + JSON.stringify(first));
      }
      await ctx.close();
    }
    if (runs('WD-TOWER')) { // WD-TOWER
      const { ctx, page, up, errors } = await open({ mutateEnv: withTower });
      if (!up) fails.push('HARNESS WD-TOWER the screen did not mount');
      else {
        const lost = await lose(page, 'src/shell/tower-stage.js');
        await menuLine(page, 'Hearth Chest');
        if (!(await says(page, 'tower', LOST, 4000))) fails.push('WD-TOWER a lost file reads ' + JSON.stringify(await page.evaluate(() => (document.querySelector('[data-hs-win="tower"] .hs-win-body') || {}).textContent)));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="tower"] .tt-pane.is-on'), null, 12000))) fails.push('WD-TOWER the Tower never came after tower-stage.js was lost once (' + lost.asks + ' asks)');
        else {
          if (await tabOn(page, 'tower') !== 'chest') fails.push('WD-TOWER the Hearth Chest as the first open lands on ' + JSON.stringify(await tabOn(page, 'tower')));
          await shot(page, 'tower-first-open');
          await page.click('[data-hs-win="tower"] .hw-tab[data-tab="climb"]');
          if (!(await wait(page, () => document.querySelector('[data-hs-win="tower"] [data-pane="climb"].is-on .tt-land'), null, 3000))) fails.push('WD-TOWER the Climb tab drew no tower');
        }
        if (lost.again.length) fails.push('WD-TOWER modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/tower-stage|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-TOWER console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-CARD')) { // WD-CARD: the climb runs, the hero reloads after it ended, the card's file is lost once
      const running = (e) => { e.hunt = Object.assign({}, e.hunt, { hunt_id: 'the_burning_tower' }); e.tower = tower({ run: { session: SID, start: 21, top: 29, floors: 9, floor: 30 } }); e.entry_gates = GATES; };
      const { ctx, page, s, up } = await open({ mutateEnv: running });
      const bar = up && await wait(page, () => document.querySelector('.ht-tower:not([hidden])'));
      if (!bar) fails.push('HARNESS WD-CARD the climb\'s bar did not show');
      else {
        const was = s.env.hunt;
        s.env.hunt = Object.assign({}, clone(was), { ended: true, session_id: SID, session: Object.assign({}, was.session || {}, { end_reason: 'died', ended_at: at() }) });
        s.env.tower = tower({ last: { session: SID, start: 21, top: 32, floors: 12, end_reason: 'died', ended_at: at(), keys: [{ landing: 30, key: 'bronze' }], withheld: 0, best_before: 27, board: null } });
        const lost = await lose(page, 'src/shell/tower-end-card.js');
        await reloadAndPlay(page);
        await openWin(page, 'l', 'hunt-summary');
        const said = await wait(page, (x) => { const c = document.querySelector('[data-hs-win="hunt-summary"] .hsum-climb'); return c && !c.hidden && c.textContent === x; }, LOST, 4000);
        if (!said) fails.push('WD-CARD a lost card reads ' + JSON.stringify(await page.evaluate(() => { const c = document.querySelector('[data-hs-win="hunt-summary"] .hsum-climb'); return c && [c.hidden, c.textContent]; })));
        const press = await page.evaluate(() => { const b = document.querySelector('[data-hs-win="hunt-summary"] [data-hs-act="tower"]'); return b ? [b.hidden, b.disabled, b.textContent] : null; });
        if (JSON.stringify(press) !== '[false,false,"Open Chest"]') fails.push('WD-CARD with its card lost, Open Chest is ' + JSON.stringify(press));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="hunt-summary"] .hsum-climb .te-rows .tt-row'), null, 12000))) fails.push('WD-CARD the card never came after it was lost once (' + lost.asks + ' asks)');
        await page.evaluate(() => document.querySelector('[data-hs-win="hunt-summary"] [data-hs-act="tower"]').click());
        if (!(await wait(page, () => document.querySelector('[data-hs-win="tower"] [data-pane="chest"].is-on'), null, 6000))) fails.push('WD-CARD Open Chest as the Tower\'s first open lands on ' + JSON.stringify(await tabOn(page, 'tower')));
      }
      await ctx.close();
    }
    if (runs('WD-TRAIN')) { // WD-TRAIN
      const { ctx, page, s, up } = await open({ mutateEnv: withYard });
      if (!up) fails.push('HARNESS WD-TRAIN the screen did not mount');
      else {
        const had = (await held(page)).filter((n) => /training|havora|hearth-fire/.test(n));
        if (had.length) fails.push('WD-TRAIN the town holds ' + had.join(' ') + ' of a window nobody opened');
        const lost = await lose(page, 'src/shell/windows/training.js');
        await pressBar(page, 'training');
        if (!(await says(page, 'training', LOST, 4000))) fails.push('WD-TRAIN a lost file reads ' + JSON.stringify(await page.evaluate(() => (document.querySelector('[data-hs-win="training"] .hs-win-body') || {}).textContent)));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="training"] .tw-train'), null, 12000))) fails.push('WD-TRAIN the yard never came after training.js was lost once (' + lost.asks + ' asks)');
        else {
          const laid = await page.evaluate(() => document.querySelector('[data-hs-win="training"] .hs-win-body > .tw-train') !== null);
          if (!laid) fails.push('WD-TRAIN the yard is not its body\'s own child');
          await page.click('[data-hs-win="training"] [data-hs-act="train-start"]');
          const t0 = Date.now(), starts = () => s.calls.filter((c) => c.name === 'hr_training_start');
          while (Date.now() - t0 < 3000 && !starts().length) await page.waitForTimeout(100);
          if (starts().length !== 1 || starts()[0].body.p_skill !== 'melee') fails.push('WD-TRAIN Start on the first open sent ' + JSON.stringify(starts().map((c) => c.body)));
          await page.click('[data-hs-win="training"] [data-hs-close]');
          await wait(page, () => !document.querySelector('[data-hs-win="training"]'), null, 2000);
          await pressBar(page, 'training');
          const second = await page.evaluate(() => [!!document.querySelector('[data-hs-win="training"] .tw-train'), !!document.querySelector('[data-hs-win="training"] [data-hs-door]')]);
          if (JSON.stringify(second) !== '[true,false]') fails.push('WD-TRAIN opened again it shows ' + JSON.stringify(second));
        }
        if (lost.again.length) fails.push('WD-TRAIN modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
      }
      await ctx.close();
    }
    if (runs('WD-HAVORA')) { // WD-HAVORA
      const { ctx, page, up, errors } = await open({ mutateEnv: inTown });
      const tap = (tab) => page.evaluate((x) => window.__emit('keeper', { window: 'havora', tab: x }), tab);
      if (!up || !(await wait(page, () => typeof window.__emit === 'function'))) fails.push('HARNESS WD-HAVORA the World did not mount');
      else {
        const lost = await lose(page, 'src/shell/windows/havora/works.js');
        await tap('works');
        if (!(await says(page, 'havora', LOST, 4000))) fails.push('WD-HAVORA a lost file reads ' + JSON.stringify(await page.evaluate(() => (document.querySelector('[data-hs-win="havora"] .hs-win-body') || {}).textContent)));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="havora"] .hw-havora'), null, 12000))) fails.push('WD-HAVORA Havora never came after works.js was lost once (' + lost.asks + ' asks)');
        else {
          const got = [await tabOn(page, 'havora'), await page.evaluate(() => !!document.querySelector('[data-hs-win="havora"] [data-pane="works"].is-on'))];
          if (JSON.stringify(got) !== '["works",true]') fails.push('WD-HAVORA the plaque\'s tap as the first open lands on ' + JSON.stringify(got) + ', want the Works tab');
          await tap('round');
          await wait(page, () => document.querySelector('[data-hs-win="havora"] [data-pane="round"].is-on'), null, 2000);
          if (await tabOn(page, 'havora') !== 'round') fails.push('WD-HAVORA the Tavern\'s tap on the open window lands on ' + JSON.stringify(await tabOn(page, 'havora')));
        }
        if (lost.again.length) fails.push('WD-HAVORA modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/works\.js|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-HAVORA console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-HAVORA')) { // WD-HAVORA: shut while it loads
      const { ctx, page, up } = await open({ mutateEnv: inTown });
      if (!up || !(await wait(page, () => typeof window.__emit === 'function'))) fails.push('HARNESS WD-HAVORA the World did not mount');
      else {
        const go = await hold(page, 'src/shell/windows/havora/index.js');
        await page.evaluate(() => window.__emit('keeper', { window: 'havora', tab: 'works' }));
        if (!(await says(page, 'havora', LOADING, 3000))) fails.push('WD-HAVORA a Havora still loading has no line');
        await page.click('[data-hs-win="havora"] [data-hs-close]');
        await wait(page, () => !document.querySelector('[data-hs-win="havora"]'), null, 2000);
        go();
        await openWin(page, 'x', 'havora');
        await wait(page, () => document.querySelector('[data-hs-win="havora"] .hw-havora'), null, 6000);
        if (await tabOn(page, 'havora') !== 'hearth') fails.push('WD-HAVORA shut while it loaded it opens again on ' + JSON.stringify(await tabOn(page, 'havora')) + ', want Hearth');
      }
      await ctx.close();
    }
    if (runs('WD-CLAN')) { // WD-CLAN
      const asks = [];
      const { ctx, page, up } = await open({ mutateEnv: inTown });
      await page.route('**/rpc/hr_clan_*', (r) => {
        const n = r.request().url().split('?')[0].split('/').pop();
        asks.push([n, JSON.parse(r.request().postData() || '{}')]);
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify(n === 'hr_clan_roster' ? { ok: true, clan: null, role: null, me: CLAN_ID, members: [], invited: [], invites: [], price: 5000 } : { ok: true, clans: [] }) });
      });
      if (!up) fails.push('HARNESS WD-CLAN the screen did not mount');
      else {
        const lost = await lose(page, 'src/session/clan-intents.js');
        await pressBar(page, 'clan');
        if (!(await says(page, 'clan', LOST, 4000))) fails.push('WD-CLAN a lost file reads ' + JSON.stringify(await page.evaluate(() => (document.querySelector('[data-hs-win="clan"] .hs-win-body') || {}).textContent)));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="clan"] .hcl-none.is-on'), null, 12000))) fails.push('WD-CLAN the Clan never came after clan-intents.js was lost once (' + lost.asks + ' asks)');
        else {
          await page.fill('[data-hs-win="clan"] .hcl-q', 'oak');
          await page.press('[data-hs-win="clan"] .hcl-q', 'Enter');
          const t0 = Date.now();
          while (Date.now() - t0 < 2500 && !asks.some(([, b]) => JSON.stringify(b).includes('oak'))) await page.waitForTimeout(100);
          if (!asks.some(([, b]) => JSON.stringify(b).includes('oak'))) fails.push('WD-CLAN Enter in the search asked ' + JSON.stringify(asks.slice(-2)));
        }
        if (lost.again.length) fails.push('WD-CLAN modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
      }
      await ctx.close();
    }
    if (runs('WD-HOUSE')) { // WD-HOUSE: the Places menu's line is the House's first open
      const { ctx, page, up, errors } = await open({ mutateEnv: withHome });
      if (!up) fails.push('HARNESS WD-HOUSE the screen did not mount');
      else {
        const had = (await held(page)).filter((n) => /house|settings|report|friends|block-list|inspect/.test(n));
        if (had.length) fails.push('WD-HOUSE the town holds ' + had.slice(0, 3).join(' ') + ' of a window nobody opened');
        const lost = await lose(page, 'src/shell/windows/house-dummy.js');
        await pressBar(page, 'house');
        if (!(await says(page, 'house', LOST, 4000))) fails.push('WD-HOUSE a lost file reads ' + await bodyText(page, 'house'));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="house"] .hs-win-body > .hw-house'), null, 12000))) fails.push('WD-HOUSE the House never came after house-dummy.js was lost once (' + lost.asks + ' asks)');
        else {
          const ASKED = '[data-hs-win="house"] .hw-confirm.is-on';
          await page.click('[data-hs-win="house"] .hw-chests [data-hs-act="house-ask"].is-on');
          if (!(await wait(page, (q) => document.querySelector(q), ASKED, 2000))) fails.push('HARNESS WD-HOUSE Build did not ask');
          await shutWin(page, 'house');
          await pressBar(page, 'house');
          const second = await page.evaluate((q) => [!!document.querySelector('[data-hs-win="house"] .hw-house'), !!document.querySelector('[data-hs-win="house"] [data-hs-door]'), !!document.querySelector(q)], ASKED);
          if (JSON.stringify(second) !== '[true,false,false]') fails.push('WD-HOUSE shut on a Build it asked for and opened again it shows [window, door, the ask] ' + JSON.stringify(second));
        }
        if (lost.again.length) fails.push('WD-HOUSE modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/house-dummy|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-HOUSE console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-HOUSE')) { // WD-HOUSE: the World's tap on the home's sign as the first open; Escape while it loads shuts it for good
      const { ctx, page, up } = await open({ mutateEnv: withHome });
      if (!up || !(await wait(page, () => typeof window.__emit === 'function'))) fails.push('HARNESS WD-HOUSE the World did not mount');
      else {
        const go = await hold(page, 'src/shell/windows/house.js');
        await page.evaluate(() => window.__emit('house', { room: 'cellar' }));
        if (!(await says(page, 'house', LOADING, 3000))) fails.push('WD-HOUSE a House still loading reads ' + await bodyText(page, 'house'));
        await page.keyboard.press('Escape');
        await wait(page, () => !document.querySelector('[data-hs-win="house"]'), null, 2000);
        go();
        await page.waitForTimeout(1200);
        const back = await page.evaluate(() => !!document.querySelector('[data-hs-win="house"], [data-hs-win="settings"]'));
        if (back) fails.push('WD-HOUSE Escape while it loaded left a window open');
        await page.evaluate(() => window.__emit('house', { room: 'cellar' }));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="house"] .hw-house'), null, 6000))) fails.push('WD-HOUSE shut while it loaded it never opens again');
      }
      await ctx.close();
    }
    if (runs('WD-SETTINGS')) { // WD-SETTINGS: the fight settings' Effects door is Settings' first open, in a hunt
      const { ctx, page, up, errors } = await open();
      const DOOR = '[data-hs-widget="action-bar"] .hb-effects';
      if (!up || !(await wait(page, (q) => document.querySelector(q), DOOR))) fails.push('HARNESS WD-SETTINGS the bar holds no Effects door');
      else {
        const lost = await lose(page, 'src/data/settings.js');
        const effects = () => page.evaluate((q) => document.querySelector(q).click(), DOOR);
        await effects();
        if (!(await says(page, 'settings', LOST, 4000))) fails.push('WD-SETTINGS a lost file reads ' + await bodyText(page, 'settings'));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="settings"] .hs-win-body > .st'), null, 12000))) fails.push('WD-SETTINGS Settings never came after data/settings.js was lost once (' + lost.asks + ' asks)');
        else {
          if (await catOn(page) !== 'effects') fails.push('WD-SETTINGS the Effects door as the first open lands on ' + JSON.stringify(await catOn(page)));
          await page.fill('[data-hs-win="settings"] .st-search', 'zzzz');
          if (!(await wait(page, () => { const n = document.querySelector('[data-hs-win="settings"] .st-none'); return n && !n.hidden; }, null, 2000))) fails.push('WD-SETTINGS its search hears no typing');
          await shutWin(page, 'settings');
          await pressBar(page, 'settings');
          const second = await page.evaluate(() => [!!document.querySelector('[data-hs-win="settings"] .st'), !!document.querySelector('[data-hs-win="settings"] [data-hs-door]')]);
          if (JSON.stringify(second) !== '[true,false]') fails.push('WD-SETTINGS opened again it shows ' + JSON.stringify(second));
        }
        if (lost.again.length) fails.push('WD-SETTINGS modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/data\/settings|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-SETTINGS console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-SETTINGS')) { // WD-SETTINGS: shut while it loads, on the category it was asked for
      const { ctx, page, up } = await open();
      const DOOR = '[data-hs-widget="action-bar"] .hb-effects';
      if (!up || !(await wait(page, (q) => document.querySelector(q), DOOR))) fails.push('HARNESS WD-SETTINGS the bar holds no Effects door');
      else {
        const go = await hold(page, 'src/shell/windows/settings.js');
        await page.evaluate((q) => document.querySelector(q).click(), DOOR);
        if (!(await says(page, 'settings', LOADING, 3000))) fails.push('WD-SETTINGS Settings still loading reads ' + await bodyText(page, 'settings'));
        await shutWin(page, 'settings');
        go();
        await pressBar(page, 'settings');
        await wait(page, () => document.querySelector('[data-hs-win="settings"] .st'), null, 6000);
        const on = await catOn(page);
        if (!on || on === 'effects') fails.push('WD-SETTINGS shut while it loaded it opens again on ' + JSON.stringify(on) + ', want its first category');
      }
      await ctx.close();
    }
    if (runs('WD-REPORT')) { // WD-REPORT: Settings, Help's press is its first open, one door behind another
      const { ctx, page, s, up, errors } = await open({ mutateEnv: inTown });
      if (!up) fails.push('HARNESS WD-REPORT the screen did not mount');
      else {
        const lost = await lose(page, 'src/shell/report-model.js');
        await pressBar(page, 'settings');
        await wait(page, () => document.querySelector('[data-hs-win="settings"] .st-tab[data-cat="help"]'), null, 6000);
        await page.click('[data-hs-win="settings"] .st-tab[data-cat="help"]');
        await page.click('[data-hs-win="settings"] [data-hs-act="run"][data-sid="help.report"]');
        if (!(await says(page, 'report', LOST, 4000))) fails.push('WD-REPORT a lost file reads ' + await bodyText(page, 'report'));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="report"] .hs-win-body > .rp'), null, 12000))) fails.push('WD-REPORT the window never came after report-model.js was lost once (' + lost.asks + ' asks)');
        else {
          await page.fill('[data-hs-win="report"] .rp-text', 'The door stuck.');
          const on = await wait(page, () => !document.querySelector('[data-hs-win="report"] [data-hs-act="send"]').disabled, null, 2000);
          if (!on) fails.push('WD-REPORT Send stays off with words in the box');
          else {
            await page.click('[data-hs-win="report"] [data-hs-act="send"]');
            const t0 = Date.now(), posts = () => s.calls.filter((c) => c.name === 'bug-report-bridge');
            while (Date.now() - t0 < 4000 && !posts().length) await page.waitForTimeout(100);
            if (posts().length !== 1 || posts()[0].body.summary !== 'The door stuck.') fails.push('WD-REPORT Send on the first open posted ' + JSON.stringify(posts().map((c) => c.body.summary)));
          }
        }
        if (lost.again.length) fails.push('WD-REPORT modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/report-model|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-REPORT console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-REPORT')) { // WD-REPORT: shut while it loads
      const { ctx, page, up } = await open({ mutateEnv: inTown });
      if (!up) fails.push('HARNESS WD-REPORT the screen did not mount');
      else {
        const go = await hold(page, 'src/shell/windows/report.js');
        await pressBar(page, 'report');
        if (!(await says(page, 'report', LOADING, 3000))) fails.push('WD-REPORT a window still loading reads ' + await bodyText(page, 'report'));
        await shutWin(page, 'report');
        go();
        await page.waitForTimeout(800);
        if (await page.$('[data-hs-win="report"]')) fails.push('WD-REPORT shut while it loaded it came back by itself');
        await pressBar(page, 'report');
        if (!(await wait(page, () => document.querySelector('[data-hs-win="report"] .rp'), null, 6000))) fails.push('WD-REPORT shut while it loaded it never opens again');
      }
      await ctx.close();
    }
    if (runs('WD-FRIENDS', 'WD-INSPECT')) { // WD-FRIENDS, WD-INSPECT: Settings' Blocked players is Friends' first open; a friend's Inspect gear is Inspect's
      const asks = [];
      const { ctx, page, up, errors } = await open({ mutateEnv: inTown });
      await page.route('**/rpc/hr_social_*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(SOCIAL) }));
      await page.route('**/rpc/hr_friend_request*', (r) => { asks.push(JSON.parse(r.request().postData() || '{}')); return r.fulfill({ contentType: 'application/json', body: '{"ok":true,"state":"requested"}' }); });
      await page.route('**/rpc/hr_inspect*', (r) => r.fulfill({ contentType: 'application/json',
        body: JSON.stringify({ ok: true, id: WREN, name: 'Wren', slot: 0, level: 34, weapon: 'sword', role: null, gear: [{ slot: 'weapon', item: 'steel_sword' }] }) }));
      if (!up) fails.push('HARNESS WD-FRIENDS the screen did not mount');
      else {
        const lost = await lose(page, 'src/shell/windows/block-list.js');
        await pressBar(page, 'settings');
        await wait(page, () => document.querySelector('[data-hs-win="settings"] [data-sid="social.blocked"]'), null, 6000);
        await page.evaluate(() => document.querySelector('[data-hs-win="settings"] [data-sid="social.blocked"]').click());
        if (!(await says(page, 'friends', LOST, 4000))) fails.push('WD-FRIENDS a lost file reads ' + await bodyText(page, 'friends'));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="friends"] .hs-win-body > .hf-friends .hs-blocks'), null, 12000))) fails.push('WD-FRIENDS Friends never came after block-list.js was lost once (' + lost.asks + ' asks)');
        else {
          await page.fill('[data-hs-win="friends"] .hf-name', 'Ashby');
          await page.press('[data-hs-win="friends"] .hf-name', 'Enter');
          const t0 = Date.now();
          while (Date.now() - t0 < 2500 && !asks.length) await page.waitForTimeout(100);
          if (asks.length !== 1 || !JSON.stringify(asks[0]).includes('Ashby')) fails.push('WD-FRIENDS Enter in the name field asked ' + JSON.stringify(asks));
        }
        if (lost.again.length) fails.push('WD-FRIENDS modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const ROW = '[data-hs-win="friends"] .is-friends .hf-who';
        if (!(await wait(page, (q) => document.querySelector(q), ROW, 6000))) fails.push('HARNESS WD-INSPECT no friend is listed');
        else {
          const gone = await lose(page, 'src/shell/windows/inspect.js');
          await page.click(ROW, { button: 'right' });
          await page.click('.hw-menu.is-on .hw-mi >> text=Inspect');
          if (!(await says(page, 'inspect', LOST, 4000))) fails.push('WD-INSPECT a lost file reads ' + await bodyText(page, 'inspect'));
          if (!(await wait(page, () => document.querySelector('[data-hs-win="inspect"] .hs-win-body > .hi-inspect .hi-item[data-item="steel_sword"]'), null, 12000))) fails.push('WD-INSPECT the worn sword never came after inspect.js was lost once (' + gone.asks + ' asks)');
          else {
            await page.hover('[data-hs-win="inspect"] .hi-item');
            if (!(await wait(page, () => /Steel Sword/.test((document.querySelector('.hw-tip.is-on') || {}).textContent || ''), null, 2000))) fails.push('WD-INSPECT a worn piece shows no tooltip');
          }
        }
        const bad = errors.filter((e) => !/block-list|inspect\.js|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-FRIENDS console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-FRIENDS', 'WD-INSPECT')) { // WD-FRIENDS, WD-INSPECT: shut while they load
      const { ctx, page, up } = await open({ mutateEnv: inTown });
      if (!up) fails.push('HARNESS WD-FRIENDS the screen did not mount');
      else {
        for (const [rule, id, key, root] of [['WD-FRIENDS', 'friends', 'n', '.hf-friends'], ['WD-INSPECT', 'inspect', 'i', '.hi-inspect']]) {
          const go = await hold(page, 'src/shell/windows/' + id + '.js');
          await openWin(page, key, id);
          if (!(await says(page, id, LOADING, 3000))) fails.push(rule + ' a window still loading reads ' + await bodyText(page, id));
          await shutWin(page, id);
          go();
          await page.waitForTimeout(800);
          if (await page.$('[data-hs-win="' + id + '"]')) fails.push(rule + ' shut while it loaded it came back by itself');
          await openWin(page, key, id);
          if (!(await wait(page, ([w, r]) => document.querySelector('[data-hs-win="' + w + '"] ' + r), [id, root], 6000))) fails.push(rule + ' shut while it loaded it never opens again');
        }
      }
      await ctx.close();
    }
    if (runs('WD-OUTFIT', 'WD-FACTION')) { // WD-OUTFIT, WD-FACTION: a tab of the Character window that loads the first time it is shown
      const { ctx, page, up, errors } = await open({ mutateEnv: (e) => { inTown(e); e.factions = FACTIONS; } });
      if (!up || !(await openWin(page, 'c', 'character'))) fails.push('HARNESS WD-OUTFIT the Character window did not open');
      else {
        const pane = (id) => '[data-hs-win="character"] .hw-cs-pane[data-pane="' + id + '"]';
        const paneSays = (id, words, ms) => wait(page, ([q, x]) => ((document.querySelector(q + ' > [data-hs-door]') || {}).textContent || '') === x, [pane(id), words], ms);
        if (await page.evaluate((q) => !!document.querySelector(q + ' .hw-of-preview'), pane('outfit'))) fails.push('WD-OUTFIT the Outfit tab is drawn before it was shown');
        const lost = await lose(page, 'src/shell/windows/character/outfit.js');
        await page.click('[data-hs-win="character"] .hw-tab[data-tab="outfit"]');
        if (!(await paneSays('outfit', LOST, 4000))) fails.push('WD-OUTFIT a lost file reads ' + JSON.stringify(await page.evaluate((q) => (document.querySelector(q) || {}).textContent, pane('outfit'))));
        if (!(await wait(page, (q) => document.querySelector(q + ' > .hw-of .hw-of-preview, ' + q + ' .hw-of-preview'), pane('outfit'), 12000))) fails.push('WD-OUTFIT the Outfit tab never came after outfit.js was lost once (' + lost.asks + ' asks)');
        else {
          const card = '[data-hs-win="character"] .hw-of-card:not([aria-pressed="true"])';
          const pick = await page.evaluate((q) => { const b = document.querySelector(q); if (!b) return null; b.click(); return b.getAttribute('data-outfit'); }, card);
          if (!pick || !(await wait(page, (id) => { const b = document.querySelector('[data-hs-win="character"] .hw-of-card[data-outfit="' + id + '"]'); return b && b.getAttribute('aria-pressed') === 'true'; }, pick, 2000))) fails.push('WD-OUTFIT a press on the loaded tab is not heard (' + JSON.stringify(pick) + ')');
        }
        const gone = await lose(page, 'src/shell/windows/character/faction.js');
        await page.click('[data-hs-win="character"] .hw-tab[data-tab="faction"]');
        if (!(await paneSays('faction', LOST, 4000))) fails.push('WD-FACTION a lost file reads ' + JSON.stringify(await page.evaluate((q) => (document.querySelector(q) || {}).textContent, pane('faction'))));
        if (!(await wait(page, (q) => document.querySelector(q + ' .hw-fx-who'), pane('faction'), 12000))) fails.push('WD-FACTION the Faction tab never came after faction.js was lost once (' + gone.asks + ' asks)');
        if (lost.again.length) fails.push('WD-OUTFIT modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/outfit\.js|faction\.js|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-OUTFIT console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-OUTFIT')) { // WD-OUTFIT: the window shut while its tab loads opens again on that tab, drawn
      const { ctx, page, up } = await open({ mutateEnv: inTown });
      if (!up || !(await openWin(page, 'c', 'character'))) fails.push('HARNESS WD-OUTFIT the Character window did not open');
      else {
        const go = await hold(page, 'src/shell/windows/character/outfit.js');
        await page.click('[data-hs-win="character"] .hw-tab[data-tab="outfit"]');
        if (!(await wait(page, (x) => ((document.querySelector('[data-hs-win="character"] [data-pane="outfit"] > [data-hs-door]') || {}).textContent || '') === x, LOADING, 3000))) fails.push('WD-OUTFIT a tab still loading has no line');
        await shutWin(page, 'character');
        go();
        await page.waitForTimeout(800);
        if (await page.$('[data-hs-win="character"]')) fails.push('WD-OUTFIT shut while its tab loaded the window came back by itself');
        await openWin(page, 'c', 'character');
        if (!(await wait(page, () => document.querySelector('[data-hs-win="character"] [data-pane="outfit"] .hw-of-preview'), null, 6000))) fails.push('WD-OUTFIT shut while its tab loaded it opens again on ' + JSON.stringify(await tabOn(page, 'character')) + ' with no wardrobe');
      }
      await ctx.close();
    }
    if (runs('WD-CRIER')) { // WD-CRIER: the Crier's bar loads on its button's first press; lost once it says so; shut while it loads it stays shut
      const { ctx, page, up, errors } = await open({ mutateEnv: inTown });
      const BTN = '[data-hs-win="chat"] .hc-crier-open', BAR = '[data-hs-win="chat"] .hc-crier';
      if (!up || !(await wait(page, () => document.querySelector('[data-hs-win="chat"] [data-tab="global"]'), null, 6000))) fails.push('HARNESS WD-CRIER the chat has no Global tab');
      else {
        await page.route('**/rpc/hr_town_sinks_view*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, hunting: false, level: 12,
          powder: { n: 0, per_day: 5, price: 2000, seconds: 30, book_s: 300, booked_s: 0, last: null }, round: { n: 0, per_day: 3, price: 5000, seconds: 45, book_s: 180, booked_s: 0, last: null },
          crier: { n: 0, per_day: 5, price: 1000, min_level: 1, max_letters: 120, gap_s: 30, wait_s: 0, on: true, last_line: null } }) }));
        await page.click('[data-hs-win="chat"] [data-tab="global"]');
        const lost = await lose(page, 'src/shell/windows/chat-crier.js');
        await page.click(BTN);
        if (!(await wait(page, ([q, x]) => { const b = document.querySelector(q); return !!b && b.classList.contains('is-on') && ((b.querySelector(':scope > [data-hs-door]') || {}).textContent || '') === x; }, [BAR, LOST], 4000))) fails.push('WD-CRIER a lost file reads ' + JSON.stringify(await page.evaluate((q) => (document.querySelector(q) || {}).textContent, BAR)));
        if (!(await wait(page, (q) => /Cry it: 1,000 gp/.test((document.querySelector(q + ' .hc-cry') || {}).textContent || ''), BAR, 12000))) fails.push('WD-CRIER the bar never came, with the price the server read, after chat-crier.js was lost once (' + lost.asks + ' asks)');
        else {
          await page.click('[data-hs-win="chat"] .hc-cry');
          if (!(await wait(page, (q) => ((document.querySelector(q + ' .hc-crier-msg') || {}).textContent || '') !== '', BAR, 2000))) fails.push('WD-CRIER a press in the loaded bar is not heard');
          await page.click(BTN);
          if (await page.evaluate((q) => document.querySelector(q).classList.contains('is-on'), BAR)) fails.push('WD-CRIER its button does not shut the loaded bar');
        }
        if (lost.again.length) fails.push('WD-CRIER modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/chat-crier|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-CRIER console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-CRIER')) { // WD-CRIER: shut while it loads
      const { ctx, page, up } = await open({ mutateEnv: inTown });
      const BTN = '[data-hs-win="chat"] .hc-crier-open', BAR = '[data-hs-win="chat"] .hc-crier';
      if (!up || !(await wait(page, () => document.querySelector('[data-hs-win="chat"] [data-tab="global"]'), null, 6000))) fails.push('HARNESS WD-CRIER the chat has no Global tab');
      else {
        await page.click('[data-hs-win="chat"] [data-tab="global"]');
        const go = await hold(page, 'src/shell/windows/chat-crier.js');
        await page.click(BTN);
        if (!(await wait(page, ([q, x]) => ((document.querySelector(q + ' > [data-hs-door]') || {}).textContent || '') === x, [BAR, LOADING], 3000))) fails.push('WD-CRIER a bar still loading has no line');
        await page.click(BTN);
        go();
        await page.waitForTimeout(800);
        const shut = await page.evaluate(([b, q]) => [document.querySelector(q).classList.contains('is-on'), document.querySelector(b).getAttribute('aria-expanded')], [BTN, BAR]);
        if (JSON.stringify(shut) !== '[false,"false"]') fails.push('WD-CRIER shut while it loaded it reads ' + JSON.stringify(shut) + ', want shut');
        await page.click(BTN);
        if (!(await wait(page, (q) => document.querySelector(q + '.is-on .hc-cry'), BAR, 6000))) fails.push('WD-CRIER shut while it loaded it never opens again');
      }
      await ctx.close();
    }
    if (runs('WD-CONFIG')) { // WD-CONFIG
      const { ctx, page, up, errors } = await open({ mutateEnv: inTown });
      const CA = '[data-hs-win="configure-action"]';
      const tabOf = () => page.evaluate((q) => { const t = document.querySelector(q + ' .ca-tab[aria-selected="true"]'); return t ? t.getAttribute('data-tab') : null; }, CA);
      if (!up || !(await wait(page, () => document.querySelector('.hb-slot[data-slot="5"]'), null, 6000))) fails.push('HARNESS WD-CONFIG the action bar did not mount');
      else {
        const had = (await held(page)).filter((n) => /configure-(action|runes)\.js|action-table\.js/.test(n));
        if (had.length) fails.push('WD-CONFIG the town holds ' + had.join(' ') + ' of a window nobody opened');
        const lost = await lose(page, 'src/shell/action-table.js');
        await page.click('.hb-slot[data-slot="5"]');
        if (!(await says(page, 'configure-action', LOST, 4000))) fails.push('WD-CONFIG a lost file reads ' + await bodyText(page, 'configure-action'));
        if (!(await wait(page, (q) => document.querySelector(q + ' .ca-tab'), CA, 12000))) fails.push('WD-CONFIG Configure action never came after action-table.js was lost once (' + lost.asks + ' asks)');
        else {
          /* a slot opened afresh opens on its own tab: the view the window kept is forgotten through the door (resetConfigureView) */
          await page.click(CA + ' .ca-tab[data-tab="ammo"]');
          await wait(page, (q) => document.querySelector(q + ' .ca-tab[data-tab="ammo"][aria-selected="true"]'), CA, 3000);
          await shutWin(page, 'configure-action');
          await page.click('.hb-slot[data-slot="5"]');
          const second = await page.evaluate((q) => [!!document.querySelector(q + ' .ca-tab'), !!document.querySelector(q + ' [data-hs-door]')], CA);
          if (JSON.stringify(second) !== '[true,false]') fails.push('WD-CONFIG opened again it shows ' + JSON.stringify(second));
          if ((await tabOf()) === 'ammo') fails.push('WD-CONFIG a slot opened again keeps the tab the last opening left (the window\'s view was not forgotten)');
        }
        if (lost.again.length) fails.push('WD-CONFIG modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/action-table|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-CONFIG console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-PARTY')) { // WD-PARTY: a window that was part of the town until 2026-12-22
      const asked = [];
      const { ctx, page, up, errors } = await open({ mutateEnv: inTown, before: (p) => { p.on('request', (r) => asked.push(r.url())); } });
      if (!up) fails.push('HARNESS WD-PARTY the screen did not mount');
      else {
        const had = asked.filter((n) => /\/src\/(shell\/windows\/(party|monster|away|faction-join|play-cap)\.js|styles\/(tower|market|summary)\.css)/.test(n));
        if (!asked.some((n) => /\/src\/shell\/shell\.js/.test(n))) fails.push('HARNESS WD-PARTY the requests were not heard');
        if (had.length) fails.push('WD-PARTY the town holds ' + had.length + ' file(s) of a window nobody opened: ' + had.slice(0, 3).join(' '));
        const lost = await lose(page, 'src/shell/windows/party.js');
        await page.keyboard.press('y');
        if (!(await says(page, 'hunt-party', LOST, 4000))) fails.push('WD-PARTY a lost file reads ' + await bodyText(page, 'hunt-party'));
        if (!(await wait(page, () => { const b = document.querySelector('[data-hs-win="hunt-party"] .hs-win-body'); return b && b.children.length && !b.querySelector('[data-hs-door]'); }, null, 12000))) fails.push('WD-PARTY the Party window never came after party.js was lost once (' + lost.asks + ' asks)');
        if (lost.again.length) fails.push('WD-PARTY modules the page held were fetched again: ' + lost.again.slice(0, 3).join(' '));
        const bad = errors.filter((e) => !/party\.js|ERR_FAILED|Failed to fetch/.test(e));
        if (bad.length) fails.push('WD-PARTY console errors: ' + bad.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
    if (runs('WD-WARM')) { // WD-WARM: the Inventory and Character come by themselves behind the town
      const want = ['windows/inventory/index.js', 'windows/character/index.js', 'styles/character.css'], came = new Set(), out = new Set(); let quiet = Date.now();   // out: files asked for and not here yet
      const { ctx, page, up } = await open({ mutateEnv: inTown, before: (p) => {
        const end = (r) => { out.delete(r); quiet = Date.now(); };
        p.on('request', (r) => { if (/\.(js|css)(\?|$)/.test(r.url())) out.add(r); }); p.on('requestfailed', end);
        p.on('requestfinished', (r) => { end(r); for (const f of want) if (r.url().includes(f)) came.add(f); });
      } });
      if (!up) fails.push('HARNESS WD-WARM the screen did not mount');
      else {
        for (const t0 = Date.now(); came.size < want.length && Date.now() - t0 < 9000;) await page.waitForTimeout(100);
        if (came.size < want.length) fails.push('WD-WARM behind the town came only ' + JSON.stringify([...came]));
        /* a window stands once the files it asks for are here too: on a busy machine they follow it by more than half a second */
        for (const t0 = Date.now(); (out.size || Date.now() - quiet < 500) && Date.now() - t0 < 15000;) await page.waitForTimeout(100);
        if (await page.evaluate(() => !!document.querySelector('[data-hs-win="inventory"], [data-hs-win="character"]'))) fails.push('WD-WARM a window opened by itself');
        const said = await page.evaluate(() => { let line = false; const o = new MutationObserver(() => { if (document.querySelector('[data-hs-win="inventory"] [data-hs-door]')) line = true; }); o.observe(document.body, { childList: true, subtree: true });
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', code: 'KeyB', bubbles: true })); return new Promise((ok) => setTimeout(() => ok([line, !!document.querySelector('[data-hs-win="inventory"] .hw-pocket')]), 400)); });
        if (JSON.stringify(said) !== '[false,true]') fails.push('WD-WARM its first open after that shows [a loading line, the bag] ' + JSON.stringify(said));
      }
      await ctx.close();
    }
    if (runs('WD-EARLY')) { // WD-EARLY: the Inventory's key pressed before its code is in
      let go = () => {}; const gate = new Promise((ok) => { go = () => ok(null); });
      const { ctx, page, up, errors } = await open({ mutateEnv: inTown, before: (p) => p.route('**/src/shell/windows/inventory/index.js*', async (r) => { await gate; return r.continue(); }) });
      if (!up) fails.push('HARNESS WD-EARLY the screen did not mount');
      else {
        await page.keyboard.press('b');
        if (!(await says(page, 'inventory', LOADING, 3000))) fails.push('WD-EARLY the bag asked for early reads ' + await bodyText(page, 'inventory'));
        go();
        if (!(await wait(page, () => document.querySelector('[data-hs-win="inventory"] .hw-pocket') && !document.querySelector('[data-hs-win="inventory"] [data-hs-door]'), null, 9000))) fails.push('WD-EARLY the bag never came: ' + await bodyText(page, 'inventory'));
        if (errors.length) fails.push('WD-EARLY console errors: ' + errors.slice(0, 2).join(' | '));
        await page.keyboard.press('b');
        if (!(await wait(page, () => !document.querySelector('[data-hs-win="inventory"]'), null, 2000))) fails.push('WD-EARLY the bag does not shut after it');
      }
      await ctx.close();
    }
    if (runs('WD-IRON')) { // WD-IRON: the new interface's windows, one wait each and fetched behind the town
      const want = ['windows/shop-iron.js', 'windows/party-iron.js', 'windows/house-iron.js', 'windows/farm-body.js', 'windows/talents/iron.js', 'windows/tower.js', 'windows/tally.js', 'windows/report-stage.js'], came = new Set();
      let go = () => {}; const gate = new Promise((ok) => { go = ok; });
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, mutateEnv: inTown, before: async (p) => {
        await p.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
        await p.route('**/windows/shop.js*', async (r) => { await gate; return r.continue(); });
        p.on('requestfinished', (r) => { for (const f of want) if (r.url().includes(f)) came.add(f); }); } });
      if (!up) fails.push('HARNESS WD-IRON the screen did not mount');
      else {
        await page.evaluate(() => {
          const seen = globalThis.__seen = [], look = () => {
            const w = document.querySelector('[data-hs-win="shop"]'), b = w && w.querySelector(':scope > .hs-win-body');
            if (b && getComputedStyle(w).visibility === 'visible') { const k = [b.querySelector(':scope > [data-hs-door]') ? 'line' : /Loading/.test(b.innerText) ? 'line again' : b.innerText.trim() ? 'stall' : 'empty', w.offsetHeight >= 600 ? 'whole' : w.offsetHeight].join(' '); if (seen.at(-1) !== k) seen.push(k); }
            requestAnimationFrame(look); }; look(); });
        await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'v', code: 'KeyV', bubbles: true })));
        await page.waitForTimeout(900); go();
        await page.waitForFunction(() => globalThis.__seen.length > 1, null, { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(600);
        const seen = await page.evaluate(() => globalThis.__seen);
        if (seen.join() !== 'line whole,stall whole') fails.push('WD-IRON the Shop\'s first open went through ' + JSON.stringify(seen));
        for (const t0 = Date.now(); came.size < want.length && Date.now() - t0 < 25000;) await page.waitForTimeout(100);
        if (came.size < want.length) fails.push('WD-IRON behind the town came only ' + JSON.stringify([...came]));
        const own = await page.evaluate(() => [...document.querySelectorAll('.hs-win')].map((w) => w.dataset.hsWin).filter((id) => !['shop', 'chat'].includes(id)));
        if (own.length) fails.push('WD-IRON opened by itself: ' + own.join());
      }
      await ctx.close();
    }
    if (runs('WD-NAME')) { // WD-NAME: the Hunt Report bears its own name while its code loads ("Hunt summary", then "Hunt Report": the 50-party audit, 2026-12-26)
      let go = () => {}; const gate = new Promise((ok) => { go = ok; });
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, mutateEnv: inTown, before: async (p) => {
        await p.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
        await p.route('**/windows/hunt-summary.js*', async (r) => { await gate; return r.continue(); }); } });
      if (!up) fails.push('HARNESS WD-NAME the screen did not mount');
      else {
        const name = () => page.evaluate(() => { const w = document.querySelector('[data-hs-win="hunt-summary"]'); return w && w.querySelector('.hs-win-name').textContent + (w.querySelector('[data-hs-door]') ? ' (loading)' : ''); });
        await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', code: 'KeyL', bubbles: true })));
        await page.waitForTimeout(700);
        const first = await name(); go();
        await page.waitForFunction(() => !document.querySelector('[data-hs-win="hunt-summary"] [data-hs-door]'), null, { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(300);
        const said = [first, await name()].join();
        if (said !== 'Hunt Report (loading),Hunt Report') fails.push('WD-NAME the report\'s title reads ' + said);
      }
      await ctx.close();
    }
    if (runs('WD-JOIN')) { // WD-JOIN: a window that opens itself, its code lost once
      let asks = 0;
      const { ctx, page, up } = await open({ mutateEnv: (e) => { inTown(e); e.factions = Object.assign({}, FACTIONS, { can_join: true }); },
        before: (p) => p.route('**/src/shell/windows/faction-join.js*', (r) => (++asks === 1 ? r.abort() : r.continue())) });
      if (!up) fails.push('HARNESS WD-JOIN the screen did not mount');
      else {
        if (!(await wait(page, () => document.querySelectorAll('[data-hs-win="faction-join"] [data-hs-act="fx-join"]').length === 2, null, 15000))) fails.push('WD-JOIN the prompt never opened after its file was lost once (' + asks + ' asks)');
        const order = await page.evaluate(() => Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map((l) => /([a-z-]+)\.css/.exec(l.href)[1]).join(' '));
        if (!/ windows summary character app\b/.test(order)) fails.push('WD-JOIN its sheets stand at ' + order + ', want summary and character between windows and app');
        /* opened by hand first, so the open card is the one that asks: its follow is told all the same, and takes over */
        const told = await page.evaluate(async () => {
          const { windowDoor } = await import('/src/shell/window-door.js'), said = [], el = document.createElement('div');
          const win = Object.assign(() => 'drawn', { patch: () => {}, follow: () => { said.push('follow'); return () => {}; } });
          const door = windowDoor('t', new URL('/src/shell/drag-types.js', location.href).href, () => win), refresh = (id) => said.push('refresh ' + id);
          el.innerHTML = door({}); door.patch(el, { refresh }); door.followWhen(() => () => {}, () => true)({}, refresh);
          await new Promise((ok) => setTimeout(ok, 1500));
          return said.join();
        });
        if (told !== 'follow,refresh t') fails.push('WD-JOIN a window opened before its follow asked hears ' + JSON.stringify(told) + ', want its follow, then its paint');
      }
      await ctx.close();
    }
    if (runs('WD-FLAVOUR')) { // WD-FLAVOUR
      let go = () => {}, asks = 0;
      const { ctx, page, up, errors } = await open({ mutateEnv: inTown, before: async (p) => {
        p.on('request', (r) => { if (/\/src\/data\/item-descriptions\.js/.test(r.url())) asks++; });
        go = await hold(p, 'src/data/item-descriptions.js');
      } });
      const POCKET = '[data-hs-win="inventory"] .hw-pocket[data-item="copper_ore"]';
      const flavour = () => page.evaluate(() => { const t = document.querySelector('.hw-tip.is-on'); return t ? ((t.querySelector('.hw-tip-flavour') || {}).textContent || '') : null; });
      const hover = async () => { await page.mouse.move(2, 2); await page.waitForTimeout(150); await page.hover(POCKET); await page.waitForTimeout(150); };
      if (!up) fails.push('HARNESS WD-FLAVOUR the screen did not mount');
      else {
        /* the town asks for the lines by itself once it is up, before any card wants one */
        for (const t0 = Date.now(); !asks && Date.now() - t0 < 9000;) await page.waitForTimeout(100);
        if (!asks) fails.push('WD-FLAVOUR the town never asked for the flavour lines once it was up');
        if (!(await openWin(page, 'b', 'inventory'))) fails.push('HARNESS WD-FLAVOUR the Inventory did not open');
        else {
          await hover();
          const before = await flavour();
          if (before === null) fails.push('HARNESS WD-FLAVOUR the copper ore\'s card did not show');
          else if (before !== '') fails.push('WD-FLAVOUR a card drawn before the lines came reads a flavour line: ' + JSON.stringify(before));
          const came = page.waitForResponse(/\/src\/data\/item-descriptions\.js/, { timeout: 9000 }).then(() => true, () => false);
          go();
          await came;
          await page.waitForTimeout(300);
          await hover();
          const after = await flavour();
          if (after !== COPPER_LINE) fails.push('WD-FLAVOUR once the lines came the same card reads ' + JSON.stringify(after) + ', want ' + JSON.stringify(COPPER_LINE));
        }
        if (errors.length) fails.push('WD-FLAVOUR console errors: ' + errors.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['WD-MARKET the door takes the tab its window was opened on', 'src/shell/window-door.js', '      load(ctx.refresh);', '      ctx.wm.takeTab(id); load(ctx.refresh);'],
  ['WD-WARM nothing comes behind the town', 'src/shell/renderers.js', 'for (const w of WARM) w.warm(refresh);', ''],
  ['WD-MARKET the bag\'s stack is dropped on the way in', 'src/shell/windows/market/state.js', "  if (stack && want === 'sell') sellStack(sc, stack.id, stack.source);\n", ''],
  ['WD-MARKET the window is wrapped', 'src/shell/window-door.js', 'if (waits) el.innerHTML = win()(ctx);', "if (waits) el.innerHTML = '<div>' + win()(ctx) + '</div>';"],
  ['WD-MARKET a lost child is never asked for again', 'src/utils/late-import.js', '(m) => bring(new URL(m[2], url).href, seen)', '() => null'],
  ['WD-MARKET a failed fetch still reads Loading', 'src/shell/body-loader.js', "t(failed ? 'controls.load_failed' : loading)", 't(loading)'],
  ['WD-SHUT a tab asked for outlives its window', 'src/shell/window-manager.js', '    if (!opening) tabWanted.delete(id);', '    if (!opening) void 0;'],
  ['WD-SHUT the stack asked for outlives its tab', 'src/shell/windows/market/state.js', "if (stack && want === 'sell')", 'if (stack)'],
  ['WD-ASK the Market holds its asks under another window\'s name', 'src/shell/windows/market/state.js', "holdAsks('market', {", "holdAsks('weighhouse', {"],
  ['WD-TOWER the door draws no window once its code came', 'src/shell/window-door.js', '    win().patch(el, ctx);\n', ''],
  ['WD-CARD the card is never asked for', 'src/shell/windows/climb-card-door.js', '    card.load(again);\n', ''],
  ['WD-TRAIN the yard loads with the town', 'src/shell/renderers.js', "import { renderTraining } from './windows/training-door.js';", "import { renderTraining } from './windows/training.js';"],
  ['WD-TRAIN the yard\'s door fetches a file that is not there', 'src/shell/windows/training-door.js', "new URL('./training.js'", "new URL('./train.js'"],
  ['WD-HAVORA the window forgets the tab it was opened on', 'src/shell/windows/havora/index.js', "  if (want && TABS.some((tt) => tt.id === want)) { sc.tab = want; sc.msg = ''; }\n", ''],
  ['WD-HAVORA Havora\'s door fetches a file that is not there', 'src/shell/windows/havora-door.js', "new URL('./havora/index.js'", "new URL('./havora/window.js'"],
  ['WD-HOUSE the House loads with the town', 'src/shell/renderers.js', "import { renderHouse } from './windows/house-door.js';", "import { renderHouse } from './windows/house.js';"],
  ['WD-HOUSE the House holds its asks under another window\'s name', 'src/shell/windows/house.js', "holdAsks('house', {", "holdAsks('home', {"],
  ['WD-HOUSE a window shut while it loads comes back', 'src/shell/window-door.js', '      load(ctx.refresh);', '      load((w) => ctx.wm.open(w));'],
  ['WD-SETTINGS the Effects door\'s page is forgotten', 'src/shell/windows/settings.js', 'if (want && SETTING_CATEGORIES.some((c) => c.id === want))', 'if (false)'],
  ['WD-SETTINGS Settings\' door fetches a file that is not there', 'src/shell/windows/settings-door.js', "new URL('./settings.js'", "new URL('./setting.js'"],
  ['WD-REPORT its door fetches a file that is not there', 'src/shell/windows/report-door.js', "new URL('./report.js'", "new URL('./reports.js'"],
  /* a press reaches the window through its door (a typed word re-paints Send on any envelope too, so the input event is no witness) */
  ['WD-REPORT Send on the first open is never heard', 'src/shell/windows/report.js', "  } else if (action === 'send' && ev.type === 'click') {\n    send(ctx, root);", "  } else if (action === 'send' && ev.type === 'click') {\n    void root;"],
  ['WD-FRIENDS the block list loads with the town', 'src/shell/renderers.js', "import { renderFriends } from './windows/friends-door.js';", "import { renderFriends } from './windows/friends.js';"],
  ['WD-FRIENDS the window hears no key', 'src/shell/windows/friends.js', "renderFriends.events = Object.freeze(['keydown', 'change', 'mouseover', 'mouseout']);", "renderFriends.events = Object.freeze(['change', 'mouseover', 'mouseout']);"],
  ['WD-INSPECT its door fetches a file that is not there', 'src/shell/windows/inspect-door.js', "new URL('./inspect.js'", "new URL('./inspects.js'"],
  ['WD-INSPECT a worn piece is never heard', 'src/shell/windows/inspect.js', "renderInspect.events = Object.freeze(['mouseover', 'mouseout']);", 'renderInspect.events = Object.freeze([]);'],
  ['WD-CLAN a window\'s own events never reach it', 'src/shell/window-door.js', 'return (w && w.events) || []; }', 'return w ? [] : []; }'],
  ['WD-OUTFIT a lost tab is never asked for again', 'src/shell/window-door.js', '      if (!door.body) { text(waits, door.words()); door.load(again); return null; }', '      if (!door.body) { text(waits, door.words()); return null; }'],
  ['WD-OUTFIT a loaded tab keeps its loading line', 'src/shell/window-door.js', '      if (waits) place.innerHTML = draw(door.body);', '      void waits;'],
  ['WD-OUTFIT a press on the loaded tab is not heard', 'src/shell/windows/character/index.js', "if (sc.tab === 'outfit' && outfit && (outfit.actMount(", "if (sc.tab === 'outfit' && false && (outfit.actMount("],
  ['WD-FACTION its door fetches a file that is not there', 'src/shell/windows/character/index.js', "new URL('./faction.js'", "new URL('./factions.js'"],
  ['WD-CRIER its door fetches a file that is not there', 'src/shell/windows/chat-crier-door.js', "new URL('./chat-crier.js'", "new URL('./crier.js'"],
  ['WD-CRIER its button never shuts the bar', 'src/shell/windows/chat-crier-door.js', '  if (OPEN.has(body)) OPEN.delete(body); else OPEN.add(body);', '  OPEN.add(body);'],
  ['WD-CONFIG Configure action loads with the town', 'src/shell/renderers.js', "import { renderConfigureAction } from './windows/configure-action-door.js';", "import { renderConfigureAction } from './windows/configure-action.js';"],
  ['WD-CONFIG its door fetches a file that is not there', 'src/shell/windows/configure-action-door.js', "new URL('./configure-action.js'", "new URL('./configure-actions.js'"],
  ['WD-CONFIG a slot opened again keeps its last view', 'src/shell/windows/configure-action-door.js', 'if (body) body.resetConfigureView(cs);', 'void cs;'],
  ['WD-PARTY Party loads with the town', 'src/shell/renderers.js', "import { renderTraining } from './windows/training-door.js';", "import { renderTraining } from './windows/training-door.js';\nimport './windows/party.js';"],
  ['WD-WARM nothing comes behind the town', 'src/shell/renderers.js', 'for (const w of WARM) w.warm(refresh);', 'void refresh;'],
  ['WD-EARLY a window pressed for early says nothing', 'src/shell/window-door.js', 'win()(ctx) : lineHtml(door.words());', "win()(ctx) : '';"],
  ['WD-NAME the report is named by its row while it loads', 'src/shell/window-door.js', ': named ? named(ctx) : null', ': null'],
  ['WD-IRON the rest wait for their press', 'src/shell/renderers.js', 'if (uiIron(host.document)) next();', 'void next;'],
  ['WD-IRON a first open waits twice', 'src/shell/body-loader.js', 'await Promise.all(bodies.slice(before).map((b) => b.load()));', 'bodies.slice(before);'],
  ['WD-IRON the Hunt Report\'s stage waits for the first report', 'src/shell/windows/hunt-summary-iron.js', ", 'report'), true);", ", 'report'));"],
  ['WD-IRON a window on its way is a small box', 'src/styles/iron.css', ' { height: 840px; }', ' { height: auto; }'],
  ['WD-JOIN a lost prompt is never asked for again', 'src/shell/window-door.js', 'again = setTimeout(heard, RETRY_MS); return;', 'return;'],
  ['WD-JOIN an open card\'s follow never takes over', 'src/shell/window-door.js', 'for (const f of mounts) f(); refresh(id);', 'refresh(id);'],
  ['WD-JOIN a placed sheet is linked last', 'src/shell/lazy-sheet.js', 'doc.head.insertBefore(link, placeOf(doc, name));', 'doc.head.appendChild(link);'],
  ['WD-FLAVOUR the lines wait for a card', 'src/shell/item-flavour-door.js', 'if (page) {', 'if (false) {'],
  ['WD-FLAVOUR the drawn card is kept after the lines came', 'src/shell/item-flavour-door.js', "    if (doc) for (const el of doc.querySelectorAll('.hw-tip')) el.removeAttribute('data-for');\n", ''],
  ['WD-FLAVOUR its door fetches a file that is not there', 'src/shell/item-flavour-door.js', "new URL('../data/item-descriptions.js'", "new URL('../data/item-description.js'"],
];
/* a close forgets the tab twice (as it starts to slide out, and as it is dropped): the planted defect is in both */
const COMPANION = { 'WD-SHUT a tab asked for outlives its window': ['src/shell/window-manager.js', 'caretWanted, tabWanted, cameAlong]) m.delete(id);', 'caretWanted, cameAlong]) m.delete(id);'] };

const G = { guard: 'tests/window-doors.mjs', green: 'the Market, the Tower, a climb\'s end card, Training, Havora, the Clan, the House, Settings, Report a problem, Friends, Inspect, the Outfit and Faction tabs, the Crier\'s bar and Configure action load on their first open, where their press said, and a lost file is asked for again; the items\' flavour lines come once the town is up',
  pure: null, checks, mutants: MUTANTS, companion: COMPANION, judges: {} };
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
