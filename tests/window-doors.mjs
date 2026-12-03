#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/window-doors.mjs — A WINDOW THAT LOADS ON ITS FIRST OPEN OPENS WHERE ITS PRESS SAID (lane/boot-doors, SITE-10).
//
//   node tests/window-doors.mjs            the rules
//   node tests/window-doors.mjs --mutate   every planted defect must turn a NAMED rule red (stopping at the first; tests/_mutant-verdict.mjs)
//
// ci-step: in-page-44 | The Market, the Tower, a climb's end card, Training, Havora and the Clan load on their first open, on the tab their press asked for, and a lost file is asked for again
// ci-run: node tests/window-doors.mjs
// ci-run: node tools/mutant-gate.mjs node tests/window-doors.mjs --mutate
//
// mutant-anchors: src/shell/window-door.js src/shell/window-manager.js src/shell/body-loader.js src/utils/late-import.js src/shell/windows/market-door.js src/shell/windows/market/state.js src/shell/windows/climb-card-door.js src/shell/renderers.js src/shell/windows/training-door.js src/shell/windows/havora-door.js src/shell/windows/havora/index.js
//
// The real play.html on the alpha windows' harness (tests/_alpha-windows.mjs: supabase-js and the REST paths stubbed): the real
// presses, with one file of the window lost once. That the town loads none of it is tests/module-preload.mjs MP-7's and the site
// build's; here the running page says so too (it holds no file of a window nobody opened).
//   WD-MARKET  the bag's "List on the market" is the Market's first open: while market-model.js is lost it says so, then the Sell tab
//              stands on that stack, with no reload and nothing the page held fetched again; shut and opened again it is the window,
//              at once. The alert's Open Trade as a first open lands on the Trade tab, its offer drawn
//   WD-SHUT    a window shut before its code came keeps no wish: the Market opens on Browse with no stack picked, the Tower on Climb
//   WD-ASK     a Market buy that asked is unasked once the window was shut: a window behind a door holds its asks where the shell ends them
//   WD-TOWER   the Town menu's Hearth Chest is the Tower's first open: tower-stage.js lost once, then the Chest tab; the menu's Burning
//              Tower line on the open window; nothing held fetched again
//   WD-CARD    a climb's end card lost once: the summary says so and its presses stand, then the card is drawn; Open chest lands on the
//              Tower's Chest tab, its first open
//   WD-TRAIN   the Training yard's first open with training.js lost once, then the window with its Start; a run started there is the one intent; shut
//              and opened again it is the window, at once
//   WD-HAVORA  the plaque's tap (the World's own ask: Havora on Works) is the Havora window's first open: while works.js is lost it says so, then the
//              Works tab, its foot's line drawn; the Tavern's tap on the open window lands on Round. Shut while it loads, it opens again on Hearth
//   WD-CLAN    the Clan's first open with clan-intents.js lost once, then the window; Enter in its search asks the server (a window's own
//              extra events reach it through the door)
// ════════════════════════════════════════════════════════════════════════
import { clone, pageRun, openWin, reloadAndPlay, wait, plain, mutate } from './_alpha-windows.mjs';
import { pressBar } from './_bar.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './_client-harness.mjs';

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
const withTower = (e) => { inTown(e); e.tower = tower(); e.entry_gates = GATES; };

/* what the page holds of the windows behind a door (any request it has made, a preload too) */
const BEHIND = /\/src\/shell\/(windows\/(market\/|tower(-chest|-catacombs)?\.js|clan\.js|training\.js|havora\/)|hearth-fire\.js|market-model\.js|tower-(stage|end-card)\.js)/;
const held = (page) => page.evaluate((re) => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => new RegExp(re).test(n)), BEHIND.source);
const tabOn = (page, win) => page.evaluate((w) => { const t = document.querySelector('[data-hs-win="' + w + '"] .hw-tab[aria-selected="true"]'); return t ? t.getAttribute('data-tab') : null; }, win);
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
const LOST = 'Not loaded, trying again', LOADING = 'Loading…';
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
  return pageRun(Object.assign({ [PANE]: EMIT }, overrides), shots, opts, null, async ({ fails, open, shot }) => {
    { // WD-MARKET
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
    { // WD-MARKET: the alert's Open Trade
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
    { // WD-SHUT: the Market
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
    { // WD-ASK: the market's answers ride the envelope (the stub's every answer is the envelope)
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
    { // WD-TOWER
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
    { // WD-CARD: the climb runs, the hero reloads after it ended, the card's file is lost once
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
        if (JSON.stringify(press) !== '[false,false,"Open chest"]') fails.push('WD-CARD with its card lost, Open chest is ' + JSON.stringify(press));
        if (!(await wait(page, () => document.querySelector('[data-hs-win="hunt-summary"] .hsum-climb .te-rows .tt-row'), null, 12000))) fails.push('WD-CARD the card never came after it was lost once (' + lost.asks + ' asks)');
        await page.evaluate(() => document.querySelector('[data-hs-win="hunt-summary"] [data-hs-act="tower"]').click());
        if (!(await wait(page, () => document.querySelector('[data-hs-win="tower"] [data-pane="chest"].is-on'), null, 6000))) fails.push('WD-CARD Open chest as the Tower\'s first open lands on ' + JSON.stringify(await tabOn(page, 'tower')));
      }
      await ctx.close();
    }
    { // WD-TRAIN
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
    { // WD-HAVORA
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
    { // WD-HAVORA: shut while it loads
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
    { // WD-CLAN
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
  });
}

const MUTANTS = [
  ['WD-MARKET the door takes the tab its window was opened on', 'src/shell/window-door.js', '      door.load(() => ctx.refresh(id));', '      ctx.wm.takeTab(id); door.load(() => ctx.refresh(id));'],
  ['WD-MARKET the bag\'s stack is dropped on the way in', 'src/shell/windows/market/state.js', "  if (stack && want === 'sell') sellStack(sc, stack.id, stack.source);\n", ''],
  ['WD-MARKET the window is wrapped', 'src/shell/window-door.js', 'if (waits) el.innerHTML = win()(ctx);', "if (waits) el.innerHTML = '<div>' + win()(ctx) + '</div>';"],
  ['WD-MARKET a lost child is never asked for again', 'src/utils/late-import.js', '(m) => bring(new URL(m[2], url).href, seen)', '() => null'],
  ['WD-MARKET a failed fetch still reads Loading', 'src/shell/body-loader.js', "t(failed ? 'controls.load_failed' : loading)", 't(loading)'],
  ['WD-SHUT a tab asked for outlives its window', 'src/shell/window-manager.js', '    if (!opening) tabWanted.delete(id);', '    void opening;'],
  ['WD-SHUT the stack asked for outlives its tab', 'src/shell/windows/market/state.js', "if (stack && want === 'sell')", 'if (stack)'],
  ['WD-ASK the Market holds its asks under another window\'s name', 'src/shell/windows/market/state.js', "holdAsks('market', {", "holdAsks('weighhouse', {"],
  ['WD-TOWER the door draws no window once its code came', 'src/shell/window-door.js', '    win().patch(el, ctx);\n', ''],
  ['WD-CARD the card is never asked for', 'src/shell/windows/climb-card-door.js', '    card.load(again);\n', ''],
  ['WD-TRAIN the yard loads with the town', 'src/shell/renderers.js', "import { renderTraining } from './windows/training-door.js';", "import { renderTraining } from './windows/training.js';"],
  ['WD-TRAIN the yard\'s door fetches a file that is not there', 'src/shell/windows/training-door.js', "new URL('./training.js'", "new URL('./train.js'"],
  ['WD-HAVORA the window forgets the tab it was opened on', 'src/shell/windows/havora/index.js', "  if (want && TABS.some((t) => t.id === want)) { sc.tab = want; sc.msg = ''; }\n", ''],
  ['WD-HAVORA Havora\'s door fetches a file that is not there', 'src/shell/windows/havora-door.js', "new URL('./havora/index.js'", "new URL('./havora/window.js'"],
  ['WD-CLAN a window\'s own events never reach it', 'src/shell/window-door.js', 'return (w && w.events) || []; }', 'return w ? [] : []; }'],
];
/* a close forgets the tab twice (as it starts to slide out, and as it is dropped): the planted defect is in both */
const COMPANION = { 'WD-SHUT a tab asked for outlives its window': ['src/shell/window-manager.js', '    tabWanted.delete(id);\n    if (rows.get(id).startsOpen)', '    if (rows.get(id).startsOpen)'] };

const G = { guard: 'tests/window-doors.mjs', green: 'the Market, the Tower, a climb\'s end card, Training, Havora and the Clan load on their first open, where their press said, and a lost file is asked for again',
  pure: null, checks, mutants: MUTANTS, companion: COMPANION, judges: {} };
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
