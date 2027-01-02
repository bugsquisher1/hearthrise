#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/town-iron.mjs — THE FARM, THE HOUSE AND HAVORA UNDER THE NEW INTERFACE (?ui=iron; the owner approved their look 2026-12-22):
// src/shell/windows/farm-iron.js, house-iron.js, havora-iron.js and town-iron/*, their sheet src/styles/iron-town.css.
//
//   node tests/town-iron.mjs                 every rule, in the real page on a stub server
//   node tests/town-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                          the windows at each size, for the visual gate
//
//   TI-1  at 1366×768 and 1920×1080: each place is drawn, its signs lie inside it and over no other, the counter's foot stands in view, and the window is a whole one at
//         either size (over the action bar on a 768 px screen)
//   TI-2  the Farm: Buy Seeds opens the Shop on its seeds alone; picking a plot sends nothing; Tend sends ONE tend, of the crop picked, at the quoted gold; better soil asks first, Cancel sends nothing
//   TI-3  the House: a deed asks first with its price and materials; Cancel sends nothing, the yes sends ONE purchase of it; short of materials it can't be pressed;
//         four materials stand in view by name at 1366×768, short or ready, with an answer's line under them too
//   TI-4  Havora: a flame and a round ask with Cancel and the press by name before gold leaves; a donation asks with the amount typed, Cancel sends nothing, the yes sends that amount ONCE,
//         and an amount over the purse or the day's limit can't be sent
//   TI-10 the Tavern's owner stands over its counter with a name and one line; a press on her says the next, every line before one comes back, and sends nothing; no other tab shows her
//   TI-12 seeds only another hero in town holds: the bare field and the seed's row say whose, and Move to Storage is that hero's one deposit (reviews 2026-12-28)
//   TI-13 a material short in the House that another hero in town has enough of: Held by that hero, and Move to Storage is that hero's one deposit, after which the build opens
//   TI-11 a townsperson the art build put on the set's second page is cut from that page in the town windows (2026-12-26: the set outgrew one sheet, and
//         the Tavern's owner was about to be cut from the wrong one)
//   TI-5  what the server doesn't send (who offered, who bought a round) is left out, never made up
//   TI-7  the House's trophies: one framed for each creature a single hero has brought to Nemesis, on the wall and in its own room, never two heroes' kills added together; a trophy
//         opens that creature's page in the Bestiary; with none, or with no answer from the server, there is no room for them
//   TI-9  a room that sells nothing and holds nothing (the held Cellar) has no door, no sign and no word in a deed; one the account bought into stays; every door leads somewhere
//   TI-6  the switch off: the live windows as they were, and the new sheet, code and drawings never asked for
//   TI-8  the switch off, the shared wording: each fact is said once, a label and its value stand apart, and two facts never run together on one line
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-70 | Farm, House and Havora under the new interface - drawn and in view, gold asks first, one purchase a press
// ci-run: node tests/town-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/town-iron.mjs --mutate
// mutant-anchors: src/shell/held-by.js src/styles/iron.css src/shell/windows/farm-iron.js src/shell/windows/house-iron.js src/shell/windows/town-iron/trophies.js src/shell/windows/town-iron/strip.js src/shell/windows/hunt-log.js src/shell/windows/havora-iron.js src/shell/windows/havora/index.js src/shell/windows/house.js src/shell/windows/item-tip.js src/styles/iron-town.css
// ════════════════════════════════════════════════════════════════════════
import { FOLK } from '../src/data/world/town/folk.js';
import { t as playerText } from '../src/render/player-text.js';
import { wait, openWin, sent, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { PROPERTY_TIERS, ROOM_RUNGS, STORAGE_CHESTS } from '../src/data/homestead-tiers.js';
import { CROPS } from '../src/data/gathering.js';

const SIZES = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }];
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const plot = (i, crop, ready, o = {}) => Object.assign({ i, crop, ready, ready_in_s: ready ? 0 : 9000, waterable: false, by: 0, by_name: 'Maela' }, o);
const rung = (room, level, opens) => { const n = ROOM_RUNGS[room][level]; return { room, name: room === 'cellar' ? 'Cellar' : 'Garden', level, rungs: ROOM_RUNGS[room].length, opens, rung_name: level ? ROOM_RUNGS[room][level - 1].name : null,
  next: { offer: 'room.' + room + '.' + (level + 1), name: n.name, rung: level + 1, need: Math.max(opens, n.tier || 0), gold: n.cost.gold, items: {} } }; };
const chests = () => STORAGE_CHESTS.map((c, i) => ({ chest: c.id, name: c.name, stacks: c.stacks, tier: c.tier, built: i < 1, gold: c.cost.gold, items: {} }));
const DEED = 26000;
const account = (e) => {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(31), gold: 90000, gold_v: 9 });
  e.gold = 90000;
  e.farm_land = { cap: 5, plot_level: 3, upgrade: { level: 4, gold: 25000, farming: 25 }, plots: [plot(0, 'turnip', true), plot(1, 'carrot', false, { waterable: true }), plot(2, 'tomato', true, { regrows_left: 3 }), plot(3, 'potato', false)] };
  e.farm_tend = { harvest: [0, 2], plant: [{ i: 0, crop: 'turnip' }], water: [1], empty: [{ i: 4, why: 'unplanted' }], seeds: [{ seed: 'turnip_seed', crop: 'turnip', use: 1, bag: 1, storage: 0, buy: 0, gold: 0, price: 20 }], gold: 0,
    choices: [{ crop: 'turnip', plant: 2, water: 1, bag: 2, storage: 0, buy: 0, gold: 0, empty: [], price: 20 }, { crop: 'carrot', plant: 2, water: 1, bag: 0, storage: 0, buy: 2, gold: 120, empty: [], price: 60 }] };
  e.trade_jobs = { trades: Object.fromEntries(['mining', 'woodcutting', 'fishing', 'farming', 'cooking', 'smithing', 'woodcrafting', 'runecutting', 'artificing'].map((k) => [k, { xp: 0, level: k === 'farming' ? 26 : 1 }])), job: null };
  e.home = { tier: 1, tiers: PROPERTY_TIERS.slice(1).map((p, i) => ({ offer: 'property.' + p.id, name: p.name, tier: i + 1, need: i, owned: i < 1, gold: DEED * (i + 1) / 2, items: { oak_plank: 40 } })), rooms: [rung('garden', 1, 1)] };
  const all = chests(), next = all.find((c) => !c.built);
  e.depot = { used: 62, cap: 150, tier: 1, chests: all, next: next ? Object.assign({}, next, { can_build: next.tier <= 1 }) : null };
  e.inventory = Object.assign({}, e.inventory, { oak_plank: 45, turnip_seed: 5 });
  e.shop = { offers: ['turnip', 'carrot'].map((c, i) => ({ offer: 'seed.' + c, item: c + '_seed', kind: 'seed', price: [20, 60][i] })).concat({ offer: 'gear.bronze_sword', item: 'bronze_sword', kind: 'gear', price: 90 }), bids: {} };
  e.hearth_fire = { marks: 3, of: 5, fuel: 40000, goal: 70000, need: 1240, pm: 1190, full: false, next: { id: 'hr1', starts: new Date(Date.now() + 76 * 36e5).toISOString(), ends: new Date(Date.now() + 148 * 36e5).toISOString() }, lit: null };
};
const poor = (e) => { account(e); e.inventory.oak_plank = 39; };
const four = (e) => { account(e); e.home.tiers.find((x) => !x.owned).items = { wolf_pelt: 4, copper_ore: 25, normal_plank: 40, cooked_shrimp: 10 }; e.inventory.cooked_shrimp = 150; };

/* THE TOWN'S OWN READS. `told`: the server that also says who offered and who bought (hr_town_sinks_view, 1535 and 1626). */
const GIVEN = { total: 118600, goal: 250000, left: 131400, perDay: 78000 };
async function town(page, told) {
  const n0 = Date.now(), row = (by, flame, a, c) => ({ kind: 'bought', flame, item: null, by, from_ms: n0 + a * 1000, until_ms: n0 + c * 1000 }), got = [];
  const ans = (fn) => (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(fn(r.request().postDataJSON())) });
  await page.route(/hr_town_sinks_view/, ans(() => Object.assign({ ok: true, hunting: false, level: 31, now_ms: Date.now(), crier: null,
    powder: { n: 1, per_day: 5, price: 4000, seconds: 30, book_s: 300, booked_s: 0, last: 'borax', mine: null }, round: { n: 1, per_day: 3, price: 10000, seconds: 45, book_s: 180, booked_s: 0 } },
  told ? { offerings: { recent: [row('Ashby', 'cinnabar', -20, 900), row(null, 'quicklime', -4000, -3970)], queued: [row('Druid', 'borax', 900, 930)] }, rounds: [{ by: 'Rook', from_ms: n0 - 2000, until_ms: n0 + 900000 }] } : {})));
  await page.route(/hr_town_works_view/, ans(() => ({ ok: true, project: 'weighhouse', name: 'The Weighhouse Hall', total: GIVEN.total, goal: GIVEN.goal, left: GIVEN.left, stage: 2, stage_at: [0, 25000, 75000, 150000, 250000], finished: false, min_gift: 100,
    per_day: GIVEN.perDay, given_today: 0, left_today: GIVEN.perDay, max_gift: GIVEN.perDay, last_gift: 1000, gold: 1200, place: 14, plaque: [['Rook', 31200], ['Ashby', 24800]].map(([name, gold], i) => ({ place: i + 1, name, gold, mine: false })) })));
  await page.route(/hr_town_works_give/, ans((b) => { got.push(b); return { ok: true, amount: b.p_amount, total: GIVEN.total + b.p_amount, goal: GIVEN.goal, stage: 2, given_today: b.p_amount, left_today: GIVEN.perDay - b.p_amount }; }));
  await page.route(/hr_town_show\b/, ans((b) => { got.push(b); return { ok: false, error: 'busy' }; }));
  return got;
}

const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const w = (id) => '[data-hs-win="' + id + '"] ';
const KEY = { farm: 'j', house: 'e', havora: 'x' };   // the Great Hearth's key: Havora is its Tavern and Town Projects
/* open, its lazy body and sheet in, its picture painted */
const show = async (page, id) => await openWin(page, KEY[id], id) && wait(page, (q) => { const r = document.querySelector(q + '.ti'), c = r && r.querySelector('.ti-scene canvas'); return !!c && c.width > 100 && getComputedStyle(r.querySelector('.ti-scene')).position === 'relative'; }, w(id), 12000);
const act = async (page, id, a, more = '') => { await page.click(w(id) + '[data-hs-act="' + a + '"]' + more); await page.waitForTimeout(250); };
const foot = (page, id) => page.$eval(w(id) + '.ti-foot', (e) => e.innerText.replace(/\s+/g, ' '));

/* the place and its counter as a player sees them: is there a picture, are its signs inside it and clear of each other, is the foot in view */
const LOOK = (q) => {
  const root = document.querySelector(q + '.ti'), scene = root.querySelector('.ti-scene'), s = scene.getBoundingClientRect(), win = root.closest('.hs-win').getBoundingClientRect();
  const c = scene.querySelector('canvas'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set();
  for (let i = 0; i < px.length; i += 4 * 97) if (px[i + 3]) seen.add(px[i] << 16 | px[i + 1] << 8 | px[i + 2]);
  const signs = Array.from(scene.querySelectorAll('.ti-board, .ti-sign, .ti-firesign, .ti-roundsign')).filter((e) => e.getClientRects().length).map((e) => ({ is: e.innerText.replace(/\s+/g, ' ').slice(0, 24), b: e.getBoundingClientRect() }));
  const out = signs.filter(({ b }) => b.left < s.left - 1 || b.right > s.right + 1 || b.top < s.top - 1 || b.bottom > s.bottom + 1).map((x) => x.is);
  const over = signs.flatMap((x, i) => signs.slice(i + 1).filter((y) => Math.min(x.b.right, y.b.right) - Math.max(x.b.left, y.b.left) > 3 && Math.min(x.b.bottom, y.b.bottom) - Math.max(x.b.top, y.b.top) > 3).map((y) => x.is + ' / ' + y.is));
  /* a page with nothing to press has an empty foot (the gold it held is the top bar's, 2026-12-31) */
  const f = root.querySelector('.ti-foot').getBoundingClientRect(), counter = root.querySelector('.ti-counter').getBoundingClientRect(), pan = root.querySelector('.ti-pan').getBoundingClientRect();
  /* a sign's words are never cut to its box (copy-tonight QA #8: "Cottage" and "Storage" on the House's boards) */
  const cut = Array.from(scene.querySelectorAll('.ti-board > b')).filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent);
  return { colors: seen.size, signs: signs.length, out, over, cut, foot: (f.height > 20 || !root.querySelector('.ti-foot').textContent.trim()) && f.bottom <= win.bottom + 1, wide: root.querySelector('.ti-pan').scrollWidth <= root.querySelector('.ti-pan').clientWidth + 1 && counter.right <= win.right + 1, pan: Math.round(pan.height), tall: Math.round(win.height) };
};

async function looks(open, shot, fails) {
  for (const viewport of SIZES) {
    const at = ' at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: account, shippedFonts: true });
    await town(page, true);
    for (const [id, tabs] of [['farm', [null]], ['house', ['deed', 'garden', 'works']], ['havora', ['hearth', 'round', 'works']]]) {
      if (!up || !(await show(page, id))) { fails.push('TI-1 ' + id + ' did not open' + at); continue; }
      /* what the sign on the picture says is not said again beside it, and a flag holds its words (2026-12-30) */
      const twice = id !== 'house' ? 1 : await page.evaluate((q) => [...document.querySelectorAll(q + 'small')].filter((e) => e.getClientRects().length && e.textContent === 'Current Property').length, w('house'));
      if (twice !== (id === 'house' ? 0 : 1)) fails.push('TI-1 the House says Current Property ' + twice + ' times' + at);
      const over = id !== 'havora' ? [] : await page.evaluate(() => [...document.querySelectorAll('.ti-flag > b')].filter((b) => b.getClientRects().length > 0).filter((b) => { const g = document.createRange(); g.selectNodeContents(b); const t = g.getBoundingClientRect(), f = b.parentElement.getBoundingClientRect(); return t.left < f.left + 8 || t.right > f.right - 8; }).map((b) => b.textContent));
      if (over.length) fails.push('TI-1 a flag is too narrow for ' + over.join(', ') + at);
      for (const tab of tabs) {
        if (tab) await page.click(w(id) + (id === 'house' ? '.ti-door[data-id="' + tab + '"]' : '.ti-flag[data-tab="' + tab + '"]'));
        await page.mouse.move(5, 300);
        await page.waitForTimeout(900);
        const r = await page.evaluate(LOOK, w(id)), name = id + (tab ? '-' + tab : '');
        await shot(page, 'town-iron-' + name + '-' + viewport.width);
        if (r.colors < 40 || r.out.length || r.over.length || r.cut.length || !r.foot || !r.wide || r.pan < 120 || r.tall < 640 || (id !== 'havora' && r.signs < 5)) fails.push('TI-1 ' + name + at + ' reads ' + JSON.stringify(r));
      }
      await page.keyboard.press(KEY[id]);
      await page.waitForTimeout(200);
    }
    if (errors.length) fails.push('TI-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
}

async function farmRules(open, fails) {
  const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: account });
  if (!up || !(await show(page, 'farm'))) fails.push('TI-2 CONTROL: the Farm did not open');
  else {
    const farm = () => s.calls.filter((c) => /^hr_farm_/.test(c.name));
    s.answer = { hr_farm_tend: () => ({ ok: false, error: 'busy' }), hr_farm_upgrade_plot: () => ({ ok: false, error: 'busy' }) };
    await page.click(w('farm') + '.ti-bed[data-plot="0"]');
    await page.waitForTimeout(250);
    await page.click(w('farm') + '.ti-bed[data-plot="0"]');
    await page.waitForTimeout(250);
    if (farm().length) fails.push('TI-2 picking a plot sent ' + JSON.stringify(farm()));
    await page.click(w('farm') + '.ti-bed[data-plot="4"]');
    await page.waitForTimeout(250);
    const sow = await page.$$eval(w('farm') + '.ti-line[data-crop]', (l) => l.map((e) => [e.getAttribute('data-crop'), e.innerText.replace(/\s+/g, ' ')]));
    const bad = sow.filter(([c, says]) => 'retired' in CROPS[c] || /Soil Grade 0/i.test(says));
    if (!sow.some(([c]) => c === 'turnip') || !sow.some(([c]) => c === 'pumpkin') || bad.length) fails.push('TI-2 the seeds of an empty plot read ' + JSON.stringify(bad.length ? bad : sow));
    await page.click(w('farm') + '.ti-bed[data-plot="4"]');
    await page.waitForTimeout(250);
    await act(page, 'farm', 'soil-ask');
    const q = await foot(page, 'farm');
    if (!/25,000 gp/.test(q) || farm().length) fails.push('TI-2 better soil asked ' + JSON.stringify(q) + ' and sent ' + farm().length);
    else {
      await act(page, 'farm', 'ask-no');
      if (farm().length) fails.push('TI-2 Cancel bought the soil');
      await act(page, 'farm', 'soil-ask');
      await act(page, 'farm', 'upgrade');
      await page.waitForTimeout(500);
      const b = farm();
      if (b.length !== 1 || b[0].name !== 'hr_farm_upgrade_plot' || b[0].body.p_expect_level !== 4) fails.push('TI-2 the yes sent ' + JSON.stringify(b));
    }
    await wait(page, (e) => !document.querySelector(e + '.ti.is-pending'), w('farm'), 4000);
    await act(page, 'farm', 'tendpick', '[data-crop="carrot"]');
    const n = farm().length;
    await act(page, 'farm', 'tend');
    await page.waitForTimeout(500);
    const b = farm().slice(n);
    if (b.length !== 1 || b[0].name !== 'hr_farm_tend' || b[0].body.p_crop !== 'carrot' || b[0].body.p_gold !== 120) fails.push('TI-2 Tend sent ' + JSON.stringify(b));
  }
  /* the Shop's seeds and nothing else */
  await act(page, 'farm', 'shop');
  const seeds = await wait(page, (e) => !!document.querySelector(e + '.sp-ware[data-offer]'), w('shop'), 5000) && await page.$$eval(w('shop') + '.sp-ware[data-offer]', (l) => l.map((e) => e.getAttribute('data-offer')));
  if (!seeds || seeds.join() !== 'seed.turnip,seed.carrot') fails.push('TI-2 Buy Seeds opened the Shop on ' + JSON.stringify(seeds));
  if (errors.length) fails.push('TI-2 console errors: ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
}

/* A FIELD NEVER PLANTED (playtest 2026-12-24: 8 Turnip Seeds, two bare plots and "Nothing to Tend"): the seeds held are picked, no Previous Crop stands, one press plants */
const bare = (e) => {
  account(e);
  e.farm_land = { cap: 2, plot_level: 1, upgrade: null, plots: [] };
  e.farm_tend = { harvest: [], plant: [], water: [], empty: [0, 1].map((i) => ({ i, why: 'unplanted' })), seeds: [], gold: 0,
    choices: [{ crop: 'carrot', plant: 2, water: 0, bag: 0, storage: 0, buy: 2, gold: 120, empty: [], price: 60 }, { crop: 'turnip', plant: 2, water: 0, bag: 8, storage: 0, buy: 0, gold: 0, empty: [], price: 20 }] };
};
async function firstCropRule(open, fails) {
  const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: bare });
  if (!up || !(await show(page, 'farm'))) fails.push('TI-2 CONTROL: the bare Farm did not open');
  else {
    s.answer = { hr_farm_tend: () => ({ ok: false, error: 'busy' }) };
    const picks = await page.$$eval(w('farm') + '[data-hs-act="tendpick"]', (l) => l.map((b) => b.getAttribute('data-crop') + ' ' + b.getAttribute('aria-pressed')));
    if (picks.join() !== 'carrot false,turnip true') fails.push('TI-2 a field never planted offers ' + JSON.stringify(picks));
    await act(page, 'farm', 'tend');
    await page.waitForTimeout(400);
    const sent = s.calls.filter((c) => c.name === 'hr_farm_tend').map((c) => [c.body.p_crop, c.body.p_gold].join());
    if (sent.join('|') !== 'turnip,0') fails.push('TI-2 the first Tend sent ' + JSON.stringify(sent));
  }
  if (errors.length) fails.push('TI-2 console errors on a bare field: ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
}

async function houseRules(open, fails) {
  {
    const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: account });
    if (!up || !(await show(page, 'house'))) fails.push('TI-3 CONTROL: the House did not open');
    else {
      const buys = () => s.calls.filter((c) => /property\./.test(JSON.stringify(c.body)));
      await page.click(w('house') + '.ti-door[data-id="deed"]');
      await page.waitForTimeout(250);
      await act(page, 'house', 'house-ask');
      const q = await foot(page, 'house');
      if (!/26,000 gp/.test(q) || !/64,000 gp/.test(q) || buys().length) fails.push('TI-3 the deed asked ' + JSON.stringify(q) + ' and sent ' + buys().length);
      else {
        await act(page, 'house', 'house-no');
        if (buys().length) fails.push('TI-3 Cancel bought the deed');
        await act(page, 'house', 'house-ask');
        await act(page, 'house', 'house-yes');
        await page.waitForTimeout(500);
        const b = buys();
        if (b.length !== 1 || !new RegExp('property\\.' + PROPERTY_TIERS[2].id).test(JSON.stringify(b[0].body)) || !/26000/.test(JSON.stringify(b[0].body))) fails.push('TI-3 the yes sent ' + JSON.stringify(b));
      }
    }
    if (errors.length) fails.push('TI-3 console errors: ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
  const { ctx, page, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: poor });
  if (!up || !(await show(page, 'house'))) fails.push('TI-3 CONTROL: the short House did not open');
  else {
    await page.click(w('house') + '.ti-door[data-id="deed"]');
    await page.waitForTimeout(250);
    if (!(await page.$(w('house') + '.ti-foot [data-hs-act="house-ask"]:disabled'))) fails.push('TI-3 one plank short, the deed can still be pressed');
  }
  await ctx.close();
  const m = await open({ viewport: SIZES[0], before: iron, shippedFonts: true, mutateEnv: four });
  if (!m.up || !(await show(m.page, 'house'))) fails.push('TI-3 CONTROL: the House with four materials did not open');
  else {
    const seen = () => m.page.evaluate((e) => { const pan = document.querySelector(e + '.ti-pan').getBoundingClientRect(); return [...document.querySelectorAll(e + '.ti-mat')].filter((x) => x.getBoundingClientRect().bottom <= pan.bottom + 1).map((x) => x.querySelector('b').textContent).sort().join(); }, w('house'));
    const all = 'Cooked Shrimp,Copper Ore,Normal Plank,Wolf Pelt', bare = await seen();
    await m.page.evaluate((e) => { document.querySelector(e + '.ti-said').textContent = 'Unlocked: Garden, Hall Works, Training Dummy.'; }, w('house'));
    await m.page.waitForTimeout(100);
    const said = await seen();
    /* where a creature's material drops reads whole on its line: the place, never cut off behind the names of who drops it */
    const from = await m.page.evaluate((e) => [...document.querySelectorAll(e + '.ti-mat small > *')].map((x) => [x.textContent, x.scrollWidth <= x.clientWidth + 1]), w('house'));
    if (!from.some(([x]) => /^Dropped at [A-Z]/.test(x)) || from.some(([, fits]) => !fits)) fails.push('TI-3 a material\'s source reads ' + JSON.stringify(from));
    /* ...and who drops it reads whole in the tip, inside the tip's one plate (town review T41) */
    await m.page.hover(w('house') + '.ti-mat[data-mat="wolf_pelt"] b');
    await m.page.waitForTimeout(150);
    const tip = await m.page.evaluate(() => { const h = document.querySelector('.hw-tip.is-on'), r = h && h.getBoundingClientRect(), rows = h ? [...h.querySelectorAll('.ik-row')] : [];
      return h && { says: h.textContent, plates: [h, h.firstElementChild].filter((x) => getComputedStyle(x).borderImageSource !== 'none').length, out: rows.filter((x) => { const g = document.createRange(); g.selectNodeContents(x); return g.getBoundingClientRect().right > r.right; }).length }; });
    if (!tip || !/Briarcoat Wolf/.test(tip.says) || tip.out || tip.plates !== 1) fails.push('TI-3 the Wolf Pelt\'s tip: ' + JSON.stringify(tip));
    await m.page.mouse.move(5, 5);
    /* the longest source there is ("Only a harder hunt at … summons the …") keeps to one line too */
    const tall = await m.page.evaluate((e) => { const x = document.querySelector(e + '.ti-mat small > *'), was = x.textContent, h0 = x.parentElement.clientHeight; x.textContent = was + ' ' + was + ' ' + was; const h = x.parentElement.clientHeight; x.textContent = was; return [h0, h]; }, w('house'));
    if (tall[0] !== tall[1]) fails.push('TI-3 a long source makes its line ' + tall[1] + ' px tall, not ' + tall[0]);
    if (bare !== all || said !== all) fails.push('TI-3 the four materials in view read ' + JSON.stringify([bare, said]));
  }
  await m.ctx.close();
}

/* A ROOM THAT SELLS NOTHING HAS NO DOOR (Tyler 2026-12-26, a Manor: the Cellar read "Not Built", +0% and nothing to press). The server leaves a held
   room out of `home` (1007-home-view-held-rooms.sql) unless the account bought into it; every door that stands leads to more than one bare line. */
const manor = (rooms) => (e) => { account(e); e.home.tier = 3; for (const x of e.home.tiers) x.owned = x.tier <= 3; e.home.rooms = [rung('garden', 1, 1), ...rooms]; };
const served = (edit) => (e) => { edit(e); e.training = { skills: ['melee', 'ranged', 'magic', 'defense'], quotes: [], dummy: { needs: null, has_home: true, owned: [], ladder: [100000], next_price: 100000, busy: null } };
  e.hall_works = { owned: 0, count: 10, open: true, missing: 0, level: 31, per_day: 1, bought_today: 0, available: true, why: null, next: { work: 0, price: 50000 }, last: null, rule: false }; };
const OWNED = { room: 'cellar', name: 'Cellar', level: 2, rungs: 5, opens: 3, rung_name: 'Shelves', next: null, held: true };
async function heldRoomRule(open, shot, fails) {
  for (const [kind, edit, doors] of [['a House', account, 'deed,store,dummy,garden,works'], ['a Manor', manor([]), 'deed,store,dummy,garden,works'], ['a Cellar bought into', manor([OWNED]), 'deed,store,dummy,cellar,garden,works']]) {
    const { ctx, page, errors, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: served(edit), shippedFonts: true });
    if (!up || !(await show(page, 'house'))) fails.push('TI-9 CONTROL: the House did not open (' + kind + ')');
    else {
      const got = await page.$$eval(w('house') + '.ti-door', (l) => l.filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-id'))), has = got.includes('cellar');
      if (got.join() !== doors) fails.push('TI-9 ' + kind + ' has the doors ' + got.join());
      if (!!(await page.$(w('house') + '.ti-room[data-id="cellar"]')) !== has) fails.push('TI-9 ' + kind + ' has a Cellar sign without its door, or the door without its sign');
      for (const k of got) {
        await page.click(w('house') + '.ti-door[data-id="' + k + '"]');
        await page.waitForTimeout(250);
        const [rows, acts, says] = await page.evaluate((e) => [document.querySelectorAll(e + '.ti-pan > *').length, document.querySelectorAll(e + '.ti-counter :is(.ti-pan, .ti-foot) button').length, document.querySelector(e + '.ti-pan').innerText.replace(/\s+/g, ' ')], w('house'));
        if (rows < 2 && !acts) fails.push('TI-9 ' + kind + ', ' + k + ' says only ' + JSON.stringify(says));
        if (k === 'deed' && !has && /Cellar/.test(says)) fails.push('TI-9 ' + kind + ' is sold a Cellar: ' + says);
      }
      /* a room's card lies over none of the rooms beside it (week audit, 2026-12-27) */
      await page.setViewportSize({ width: 1120, height: 768 });   // no room for the card beside the window
      await page.waitForTimeout(300);
      await page.hover(w('house') + '.ti-door[data-id="works"]');   // the last: a card at its side lay on those before it
      await page.waitForTimeout(250);
      const over = await page.evaluate((e) => { const c = document.querySelector('.hw-tip.is-on'), r = c && c.getBoundingClientRect(); return !r ? 'no card' : [...document.querySelectorAll(e + '.ti-door')].filter((d) => { const b = d.getBoundingClientRect(); return b.width && Math.min(b.right, r.right) - Math.max(b.left, r.left) > 1 && Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 1; }).map((d) => d.getAttribute('data-id')).join(); }, w('house'));
      if (over) fails.push('TI-9 ' + kind + ', the card of a hovered room: ' + over);
      await page.setViewportSize(SIZES[0]);
      await page.waitForTimeout(300);
      if (kind === 'a Manor') { await page.click(w('house') + '.ti-door[data-id="garden"]'); await page.mouse.move(5, 300); await page.waitForTimeout(600); await shot(page, 'town-iron-house-manor'); }
    }
    if (errors.length) fails.push('TI-9 console errors (' + kind + '): ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
}

async function havoraRules(open, fails, runs) {
  const { ctx, page, errors, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: account }), got = await town(page, true);
  const settled = () => wait(page, (e) => !document.querySelector(e + '.ti.is-pending'), w('havora'), 4000);
  if (!up || !(await show(page, 'havora'))) fails.push('TI-4 CONTROL: Havora did not open');
  else {
    for (const [tab, a, price] of [['hearth', 'powder', 4000], ['round', 'round', 10000]]) {
      await page.click(w('havora') + '.ti-flag[data-tab="' + tab + '"]');
      await wait(page, (e) => !!document.querySelector(e), w('havora') + '.ti-foot [data-hs-act="' + a + '"]:not([disabled])', 5000);
      const n = got.length;
      await act(page, 'havora', a);
      const q = await foot(page, 'havora');
      if (got.length !== n || !q.includes(price.toLocaleString('en-US') + ' gp?')) { fails.push('TI-4 the first press on ' + a + ' asked ' + JSON.stringify(q) + ' and sent ' + (got.length - n)); continue; }
      const yes = await page.$$eval(w('havora') + '.ti-ask button', (l) => l.map((e) => e.textContent.trim()).join());
      if (yes !== (a === 'round' ? 'Cancel,Buy a Round' : 'Cancel,Kindle')) fails.push('TI-4 the question on ' + a + ' offers ' + yes);
      await page.waitForTimeout(500);
      await act(page, 'havora', 'pay-no');
      if (got.length !== n || await page.$(w('havora') + '.ti-ask')) fails.push('TI-4 Cancel on ' + a + ' sent ' + JSON.stringify(got.slice(n)) + ' or kept the question');
      await act(page, 'havora', a);
      await page.waitForTimeout(500);
      await act(page, 'havora', a);
      await page.waitForTimeout(500);
      const b = got.slice(n);
      if (b.length !== 1 || b[0].p_price !== price) fails.push('TI-4 the yes on ' + a + ' sent ' + JSON.stringify(b));
      await settled();
    }
    const field = w('havora') + '.ti-give input', type = async (v) => { await page.fill(field, v); await page.waitForTimeout(250); };
    await page.click(w('havora') + '.ti-flag[data-tab="works"]');
    await page.waitForSelector(field, { timeout: 5000 });
    const n = got.length;
    for (const v of ['90001', '78001', '99', '']) { await type(v); if (!(await page.$(w('havora') + '.ti-give [data-hs-act="works-typed"]:disabled'))) fails.push('TI-4 a donation of ' + JSON.stringify(v) + ' can be pressed'); }
    await type('2500');
    await act(page, 'havora', 'works-typed');
    const q = await foot(page, 'havora');
    if (got.length !== n || !/Donate 2,500 gp to the Weighhouse Hall\?/.test(q) || !/87,500 gp/.test(q)) fails.push('TI-4 a donation asked ' + JSON.stringify(q) + ' and sent ' + (got.length - n));
    else {
      await act(page, 'havora', 'works-no');
      if (got.length !== n) fails.push('TI-4 Cancel donated');
      await act(page, 'havora', 'works-typed');
      await page.waitForTimeout(500);
      await act(page, 'havora', 'works-typed');
      await page.waitForTimeout(500);
      const b = got.slice(n);
      if (b.length !== 1 || b[0].p_amount !== 2500) fails.push('TI-4 the yes sent ' + JSON.stringify(b));
    }
  }
  if (errors.length) fails.push('TI-4 console errors: ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
  if (!runs('TI-5')) return;
  for (const told of [true, false]) {
    const o = await open({ viewport: SIZES[1], before: iron, mutateEnv: account });
    await town(o.page, told);
    if (!o.up || !(await show(o.page, 'havora'))) fails.push('TI-5 CONTROL: Havora did not open');
    else {
      const said = {};
      for (const tab of ['hearth', 'round']) {
        await o.page.click(w('havora') + '.ti-flag[data-tab="' + tab + '"]');
        await o.page.waitForTimeout(700);
        said[tab] = await o.page.$eval(w('havora') + '.ti', (e) => e.innerText.replace(/\s+/g, ' '));
      }
      const has = [/Recent Offerings/i.test(said.hearth) && /Ashby/.test(said.hearth), /Recent Rounds/i.test(said.round) && /Rook/.test(said.round)];
      if (told ? has.includes(false) : /Recent (Offerings|Rounds)|Ashby|Rook/i.test(said.hearth + said.round)) fails.push('TI-5 with ' + (told ? 'both lists sent' : 'neither list sent') + ' Havora reads ' + JSON.stringify(said));
    }
    await o.ctx.close();
  }
}

async function ownerRule(open, fails) {
  const { ctx, page, errors, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: account }), got = await town(page, true), at = w('havora') + '.ti-owner';
  if (!up || !(await show(page, 'havora'))) fails.push('TI-10 CONTROL: Havora did not open');
  else {
    await page.click(w('havora') + '.ti-flag[data-tab="works"]'); await page.waitForTimeout(400);   // Havora opens on its Tavern (2027-01-01)
    if (await page.$(at)) fails.push('TI-10 the owner of the Tavern stands over Town Projects');
    await page.click(w('havora') + '.ti-flag[data-tab="round"]');
    await wait(page, (e) => !!document.querySelector(e), at, 5000);
    const n = got.length, heard = [], lines = FOLK.town_common.find((f) => f.id === 'tavern_keeper').says.map((id) => playerText(id));
    for (let i = 0; i < lines.length; i++) { heard.push(await page.$eval(at + ' .ti-owner-say', (e) => e.textContent)); await page.click(at); await page.waitForTimeout(150); }
    const name = await page.$eval(at + ' b', (e) => e.textContent), back = await page.$eval(at + ' .ti-owner-say', (e) => e.textContent);
    /* TI-11: her art as the window cuts it, against the same frames cut here from the page of the set she is packed on */
    const off = await page.evaluate(async () => {
      const src = (f) => performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes(f)), { folk } = await import(src('/town-iron/strip.js')), { loadAtlasPages } = await import(src('/world/atlas.js'));
      const { manifest, images } = await loadAtlasPages({ doc: document, version: new URL(src('/world/atlas.js')).searchParams.get('v') }, 'townsfolk'), wrong = [];
      for (const [id, row] of Object.entries(manifest.sprites)) {
        const [w, h] = row.frame, [sx, sy] = row.anims.idle.dirs.s[0], c = document.createElement('canvas'), got = folk(id).image.getContext('2d').getImageData(0, 0, w, h).data;
        c.width = w; c.height = h; c.getContext('2d').drawImage(images[(row.page || 1) - 1], sx, sy, w, h, 0, 0, w, h);
        const want = c.getContext('2d').getImageData(0, 0, w, h).data;
        if (!want.some(Boolean) || want.some((v, i) => v !== got[i])) wrong.push(id);
      }
      return images.length < 2 ? ['CONTROL: the townsfolk fit one page'] : wrong;
    });
    if (off.length) fails.push('TI-11 drawn from the wrong page of the townsfolk: ' + off.join(', '));
    if (heard.slice().sort().join('|') !== lines.slice().sort().join('|') || back !== heard[0] || name !== playerText('people.tavern_keeper') || got.length !== n) fails.push('TI-10 the owner ' + name + ' says ' + JSON.stringify(heard.concat(back)) + ' and sent ' + (got.length - n));
  }
  if (errors.length) fails.push('TI-10 console errors: ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
}

async function switchOff(open, fails) {
  const { ctx, page, up } = await open({ viewport: SIZES[0], mutateEnv: account });
  await town(page, true);
  for (const [id, live] of [['farm', '.hw-farm'], ['house', '.hw-house'], ['havora', '.hw-havora']]) {
    if (!up || !(await openWin(page, KEY[id], id)) || !(await wait(page, (q) => { const e = document.querySelector(q); return !!e && e.innerText.length > 40; }, w(id) + live, 8000))) fails.push('TI-6 the live ' + id + ' did not open');
    await page.waitForTimeout(400);
    await page.keyboard.press(KEY[id]);
  }
  const r = await page.evaluate(() => ({ ti: document.querySelectorAll('.ti, .is-iron').length, asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /iron-town|town-iron|(farm|house|havora)-iron|assets\/ui\/iron\/town|text\/late\/estate/.test(u)) }));
  if (r.ti || r.asked.length) fails.push('TI-6 with the switch off the windows are not the live ones: ' + JSON.stringify(r));
  await ctx.close();
}

/* what a window's facts look like: rows whose label touches the value, values off the right edge, a line break in the text that the sheet swallows, a fact said twice */
const FACTS = (q) => {
  const root = document.querySelector(q), seen = (e) => e.getClientRects().length > 0, out = [];
  const box = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const rows = Array.from(root.querySelectorAll('.hw-row')).filter(seen).map((e) => ({ e, k: box(e.firstElementChild), v: box(e.lastElementChild), r: e.getBoundingClientRect() }));
  for (const { e, k, v, r } of rows) if (v.left - k.right < 8 || Math.abs(r.right - v.right) > 4) out.push('"' + e.textContent + '" is not a label and a value at the right');
  for (const e of Array.from(root.querySelectorAll('small, p')).filter((x) => seen(x) && x.textContent.trim().includes('\n') && !/^pre/.test(getComputedStyle(x).whiteSpace))) out.push('two facts on one line: "' + e.textContent.trim().replace(/\n/g, ' ') + '"');
  const says = root.innerText.split('Fireworks over Hearth Square').length - 1;
  if (says > 1) out.push('the round says what it does ' + says + ' times');
  return { out, rows: rows.length };
};
async function liveFacts(open, fails) {
  const { ctx, page, up } = await open({ viewport: SIZES[0], mutateEnv: account });
  await town(page, true);
  for (const [id, tab] of [['farm', null], ['house', null], ['havora', 'hearth'], ['havora', 'round']]) {
    const there = up && (tab === 'round' || await openWin(page, KEY[id], id)) && await wait(page, (q) => { const e = document.querySelector(q); return !!e && e.innerText.length > 40; }, w(id) + '.hw-' + id, 8000);
    if (!there) { fails.push('TI-8 the live ' + id + ' did not open'); continue; }
    if (tab) await page.click(w(id) + '[data-tab="' + tab + '"]');
    await page.waitForTimeout(400);
    const got = await page.evaluate(FACTS, w(id) + '.hw-' + id);
    if (got.out.length || (id !== 'house' && !got.rows)) fails.push('TI-8 the live ' + id + (tab ? ', ' + tab : '') + ': ' + (got.out.join(' · ') || 'no facts in it'));
    if (tab !== 'hearth') await page.keyboard.press(KEY[id]);
  }
  await ctx.close();
}

/* reviews 2026-12-28: 0 seeds and "Nothing to Tend" for one hero, 8 seeds in another's bag */
async function mateSeedsRule(open, shot, fails) {
  let moved = false;
  const { ctx, page, s, up } = await open({ viewport: SIZES[0], before: iron, names: { 0: 'Aldric', 1: 'Berta' }, mutateEnv: (e) => { e.account = Object.assign({}, e.account, { max_concurrent: 4 }); }, each: (e, slot) => {
    account(e);
    e.skill_inputs = { from: ['bag', 'storage'] }; e.farm_land.plots = []; e.farm_tend = { harvest: [], plant: [], water: [], empty: [], seeds: [], gold: 0, choices: [] };
    e.inventory = slot === 1 && !moved ? { turnip_seed: 8 } : {};
    e.bank = moved ? { turnip_seed: 8 } : {};
  }, residue: { autoStore: { on: false, at: 1 } } });   // a player who keeps materials in the bag: otherwise Berta puts the seeds away herself
  if (!up || !(await show(page, 'farm'))) fails.push('TI-12 CONTROL: the Farm did not open');
  else {
    s.answer = { hr_bank_move_many: () => { moved = true; return { ok: true, count: 1 }; } };
    const pan = () => page.$eval(w('farm') + '.ti-pan', (e) => e.innerText.replace(/\s+/g, ' ')), was = await pan();
    await shot(page, 'town-iron-farm-mate');
    if (!/Turnip Seed Held by Berta Move to Storage/i.test(was)) fails.push('TI-12 with 8 seeds in Berta\'s bag the field reads ' + JSON.stringify(was));
    await page.click(w('farm') + '.ti-bed[data-plot="0"]');
    await page.waitForTimeout(250);
    const line = () => page.$eval(w('farm') + '.ti-line[data-crop="turnip"]', (e) => e.innerText.replace(/\s+/g, ' ')), row = await line();
    if (!/Held by Berta Move to Storage/i.test(row)) fails.push('TI-12 the seed\'s row reads ' + JSON.stringify(row));
    else {
      await page.click(w('farm') + '.ti-line[data-crop="turnip"] [data-hs-act="seedfetch"]');
      await wait(page, (q) => /Seeds Owned: 8/i.test(document.querySelector(q).innerText), w('farm') + '.ti-line[data-crop="turnip"]', 6000);
      const sent = s.calls.filter((c) => c.name === 'hr_bank_move_many').map((c) => c.body || c.args || c), now = await line();
      if (sent.length !== 1 || sent[0].p_slot !== 1) fails.push('TI-12 the press sent ' + JSON.stringify(sent) + ', want Berta\'s seeds to Storage, once');
      if (!/Seeds Owned: 8\s*Plant/i.test(now)) fails.push('TI-12 with the seeds in Storage the row reads ' + JSON.stringify(now));
    }
  }
  await ctx.close();
}
/* Pat's report 2026-12-30, the class of it: a build one plank short said "Berta carries 1" and gave no way to use it */
async function mateGoodsRule(open, shot, fails) {
  let moved = false;
  const { ctx, page, s, up } = await open({ viewport: SIZES[0], before: iron, shippedFonts: true, names: { 0: 'Aldric', 1: 'Berta' }, mutateEnv: (e) => { e.account = Object.assign({}, e.account, { max_concurrent: 4 }); }, each: (e, slot) => {
    poor(e);
    if (slot === 1) e.inventory = moved ? {} : { oak_plank: 3 };
    e.bank = Object.assign({}, e.bank, { oak_plank: moved ? 3 : 0 });
  } , residue: { autoStore: { on: false, at: 1 } } });
  if (!up || !(await show(page, 'house'))) fails.push('TI-13 CONTROL: the House did not open');
  else {
    s.answer = { hr_bank_move_many: () => { moved = true; return { ok: true, count: 1 }; } };
    await page.click(w('house') + '.ti-door[data-id="deed"]');
    await page.waitForTimeout(250);
    const was = await foot(page, 'house');
    await shot(page, 'town-iron-house-mate');
    /* a new tab opens one hero alone (played 2026-12-30: nothing was offered until the mate had been opened by hand): short, the rest are opened, once; not short, none */
    const asked = await page.evaluate(async () => {
      const { holderAmong } = await import('/src/shell/held-by.js'), got = [], ctx = { character: { slot: 0 }, peers: () => [], account: { notOpen: () => [{ slot: 1 }], open: async (n) => { got.push(n); return { ok: false }; } }, refresh() {} };
      holderAmong(ctx, ctx.character, [{ item: 'oak_plank', lack: 0 }], 'house'); const none = got.length;
      holderAmong(ctx, ctx.character, [{ item: 'oak_plank', lack: 1 }], 'house'); holderAmong(ctx, ctx.character, [{ item: 'oak_plank', lack: 1 }], 'house');
      return none + '|' + got.join();
    });
    if (asked !== '0|1') fails.push('TI-13 the closed heroes asked for read ' + asked + ', want none with nothing short, then hero 1 once');
    if (!/Held by Berta Oak Plank ×3 Move to Storage/i.test(was)) fails.push('TI-13 with 3 Oak Planks in Berta\'s bag the foot reads ' + JSON.stringify(was));
    else {
      await act(page, 'house', 'held-fetch');
      const ok = await wait(page, (q) => { const b = document.querySelector(q); return !!b && !b.disabled; }, w('house') + '.ti-foot [data-hs-act="house-ask"]', 6000), sent = s.calls.filter((c) => c.name === 'hr_bank_move_many').map((c) => c.body), now = await foot(page, 'house');
      if (sent.length !== 1 || sent[0].p_slot !== 1 || JSON.stringify(sent[0].p_items) !== '[{"item":"oak_plank","dir":"deposit"}]') fails.push('TI-13 the press sent ' + JSON.stringify(sent) + ', want Berta\'s planks to Storage, once');
      if (!ok || /Berta/.test(now)) fails.push('TI-13 with the planks in Storage the foot reads ' + JSON.stringify(now));
    }
  }
  await ctx.close();
}
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('TI-1')) await looks(open, shot, fails);
    if (runs('TI-2')) { await farmRules(open, fails); await firstCropRule(open, fails); }
    if (runs('TI-12')) await mateSeedsRule(open, shot, fails);
    if (runs('TI-13')) await mateGoodsRule(open, shot, fails);
    if (runs('TI-3')) await houseRules(open, fails);
    if (runs('TI-9')) await heldRoomRule(open, shot, fails);
    if (runs('TI-4', 'TI-5')) await havoraRules(open, fails, runs);
    if (runs('TI-10') || runs('TI-11')) await ownerRule(open, fails);
    if (runs('TI-6')) await switchOff(open, fails);
    if (runs('TI-8')) await liveFacts(open, fails);
    if (runs('TI-7')) await trophyRules(open, shot, fails);
  });
}

/* two heroes who fought the same Gray Wolves have 24,000 between them and neither has the 20,000; the Rat King, a boss, takes a tenth, and hangs by the Level 10 his page shows, under a Level 19 */
const KILLED = { ok: true, kills: { 0: { gray_wolf: 12000, glade_poacher: 20000, slime: 19999 }, 1: { gray_wolf: 12000, rat_king: 2000 } }, found: {} };
const WALL = (q) => { const c = document.querySelector(q + '.ti-canvas canvas'); return Array.from(c.getContext('2d').getImageData(139, 0, 30, c.height).data).join(); };
async function trophyRules(open, shot, fails) {
  const walls = await Promise.all([['held', KILLED], ['new', { ok: true, kills: { 0: { rat: 14 } }, found: {} }], ['unsaid', null]].map(async ([kind, log]) => {
    const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: account }), door = w('house') + '.ti-door[data-id="trophies"]';
    let wall = '';
    if (log) s.answer = Object.assign({}, s.answer, { hr_hunt_log: () => log });
    if (!up || !(await show(page, 'house'))) fails.push('TI-7 CONTROL: the House did not open (' + kind + ')');
    else if (kind !== 'held') {
      await page.waitForTimeout(900);
      if (await page.isVisible(door)) fails.push('TI-7 a room for trophies with none held (' + kind + ')');
      wall = await page.evaluate(WALL, w('house'));
    } else if (!(await wait(page, (q) => { const d = document.querySelector(q); return !!d && !d.hidden && !!d.querySelector('canvas'); }, door, 9000))) fails.push('TI-7 two trophies held, and no room for them');
    else {
      await page.click(door);
      await wait(page, (q) => document.querySelectorAll(q + '.ti-trophy canvas').length > 1, w('house'), 6000);
      await page.waitForTimeout(400);
      wall = await page.evaluate(WALL, w('house'));
      const names = await page.$$eval(w('house') + '.ti-trophies > span', (all) => all.map((e) => e.getAttribute('data-id') + (e.querySelector('canvas') ? '' : ' undrawn') + (e.innerText.trim() ? '' : ' unnamed')));
      await shot(page, 'town-iron-trophies');
      if (names.join() !== 'glade_poacher,rat_king') fails.push('TI-7 the trophies read ' + names.join());
      await page.hover(w('house') + '.ti-trophies [data-id="rat_king"] .ti-trophy');
      const tip = await wait(page, () => { const e = document.querySelector('.hw-tip.is-on'); return !!e && /Rat King/.test(e.textContent); }, null, 4000) ? await page.evaluate(() => document.querySelector('.hw-tip.is-on').innerText.replace(/\s+/g, ' ')) : '';
      if (!/Hero \S+ Kills 2,000/i.test(tip)) fails.push('TI-7 a trophy names no hero: ' + tip);
      await page.click(w('house') + '.ti-trophies [data-id="rat_king"] .ti-trophy');
      if (!(await wait(page, () => { const n = document.querySelector('[data-hs-win="wiki"] .bk-leaf'); return !!n && /Rat King/.test(n.textContent); }, null, 9000))) fails.push('TI-7 a trophy did not open its page in the Bestiary');
    }
    if (errors.length) fails.push('TI-7 console errors (' + kind + '): ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
    return wall;
  }));
  if (walls[0] === walls[1]) fails.push('TI-7 the House wall is bare with two trophies held');
  if (walls[1] !== walls[2]) fails.push('TI-7 CONTROL: two bare walls differ');
}
const MUTANTS = [
  ['TI-1 the House names its property twice', 'src/shell/windows/house-iron.js', "k === 'deed' && seen !== st.home.tier ? t('estate.preview') : ''); prop(a, 'hidden', k !== 'deed' || seen === st.home.tier);", "k === 'deed' ? t('estate.property_now') : ''); prop(a, 'hidden', k !== 'deed');"],
  ['TI-1 Town Projects runs over its flag', 'src/styles/iron-town.css', 'line-height: 1.05; white-space: normal; }', 'line-height: 1.05; }'],
  ['TI-13 a hero not opened yet is never read', 'src/shell/held-by.js', 'if (short.some((s) => s.lack > 0)) openRest(ctx, win);', ''],
  ['TI-13 a mate\'s planks are not offered', 'src/shell/windows/house-iron.js', "if (mate) return heldByHtml(mate, sc.pending, 'ti-acts');", ''],
  ['TI-13 the press does nothing', 'src/shell/windows/house-iron.js', "if (action === 'held-fetch') { fetchHeldBy(ctx, cs, sc, el, repaint); return true; }", ''],
  ['TI-13 this hero deposits what the mate holds', 'src/shell/held-by.js', "moveStorageMany(ctx.account, from, [item], 'deposit')", "moveStorageMany(ctx.account, cs, [item], 'deposit')"],
  ['TI-12 a mate\'s seeds are not told', 'src/shell/windows/farm-iron.js', 'const mate = r.why || r.held ?', 'const mate = true ?'],
  ['TI-12 this hero deposits what the mate holds', 'src/shell/windows/farm-body.js', "moveStorageMany(ctx.account, from, [item], 'deposit')", "moveStorageMany(ctx.account, cs, [item], 'deposit')"],
  ['TI-12 an idle field says nothing of a mate\'s seeds', 'src/shell/windows/farm-iron.js', 'if (bare) pan +=', 'if (false) pan +='],
  ['TI-10 a press on the owner says nothing new', 'src/shell/windows/havora-iron.js', "if (action === 'owner') { said = (said + 1) % KEEPER_SAYS.length;", "if (action === 'owner') {"],
  ['TI-11 a townsperson on page 2 is cut from page 1', 'src/shell/windows/town-iron/strip.js', 'art.images[(row.page || 1) - 1]', 'art.images[0]'],
  ['TI-10 the owner stands over every tab', 'src/shell/windows/havora-iron.js', "!== tab, tab === 'round');", '!== tab, true);'],
  ['TI-2 a retired crop stands locked for good', 'src/shell/windows/farm-iron.js', "Object.keys(CROPS).filter((id) => !('retired' in CROPS[id]))", 'Object.keys(CROPS)'],
  ['TI-1 the Farm stops above the action bar', 'src/data/shell-windows.js', "id: 'farm', size: 'l', ironWidth: 1240,", "id: 'farm', size: 'm', ironWidth: 1100,"],
  ['TI-1 the counter\'s foot hangs under the window', 'src/styles/iron-town.css', '.ti-foot { flex: none;', '.ti-foot { flex: none; position: relative; top: 90px;'],
  ['TI-2 a field never planted picks nothing', 'src/shell/windows/farm-iron.js', 'if (!sc.tendCrop) sc.tendCrop = (firstCrop(', 'if (false) sc.tendCrop = (firstCrop('],
  ['TI-2 Tend forgets the crop picked', 'src/shell/windows/farm-iron.js', "sc.tendCrop = el.getAttribute('data-crop') || null;", 'sc.tendCrop = null;'],
  ['TI-3 a deed can be pressed a plank short', 'src/shell/windows/house-iron.js', "{ act: 'house-ask', primary: can, off: !can,", "{ act: 'house-ask', primary: can, off: false,"],
  ['TI-3 a long source runs out of its tip', 'src/styles/iron.css', '> :last-child { min-width: 0; white-space: normal; text-align: right; }', '> :last-child { text-align: right; }'],
  ['TI-3 a tip stands in two frames', 'src/styles/iron.css', '.hw-tip:has(> .ik-tip) { width: max-content; padding: 0; border: 0;', '.hw-tip:has(> .ik-tip) { width: max-content;'],
  ['TI-3 the place a pelt drops at is cut off', 'src/shell/windows/house-iron.js', "ground ? t('estate.mat_drops', { place: ground }) : place", 'place'],
  ['TI-2 Buy Seeds opens every shelf', 'src/shell/windows/farm-iron.js', "{ tab: 'buy:seed' }", "{ tab: 'buy' }"],
  ['TI-3 an answer pushes the last material out', 'src/styles/iron-town.css', '.ti-said:not(:empty) + .ik-row { display: none; }', '.ti-said:not(:empty) + .ik-row { display: grid; }'],
  ['TI-3 where a material comes from takes three lines', 'src/styles/iron-town.css', 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n:root[data-ui="iron"] .ti-line.ti-skill', 'white-space: normal; }\n:root[data-ui="iron"] .ti-line.ti-skill'],
  ['TI-4 a round is bought on one press', 'src/shell/windows/havora/index.js', "if (paysFirst(sc, cs, 'round', price))", 'if (false)'],
  ['TI-4 the question turns the same button into the yes', 'src/shell/windows/havora-iron.js', 'if (!off && askStands(sc, what + price))', 'if (false)'],
  ['TI-4 a donation over the day\'s limit can be pressed', 'src/shell/windows/havora-iron.js', "prop(go, 'disabled', ws.pending || !n || poor || over || small);", "prop(go, 'disabled', ws.pending || !n || poor || small);"],
  ['TI-5 a list of rounds nobody sent', 'src/shell/windows/havora-iron.js', "+ (s && s.rounds ? IK.sec(t('estate.recent_rounds'))", "+ (s && !s.rounds ? IK.sec(t('estate.recent_rounds')) : s && s.rounds ? IK.sec(t('estate.recent_rounds'))"],
  ['TI-9 a held Cellar has a door again', 'src/shell/windows/house-iron.js', "(k === 'cellar' ? !!st.cellar : ", '('],
  ['TI-7 two heroes\' kills are added together', 'src/shell/windows/hunt-log.js', 'if (n > (best.has(id) ? best.get(id).kills : 0)) best.set(id, { slot, by, kills: n });', 'best.set(id, { slot, by, kills: n + (best.has(id) ? best.get(id).kills : 0) });'],
  ['TI-9 a room\'s card lies on the rooms beside it', 'src/shell/windows/item-tip.js', '(label || inRow) && !touch', 'label && !touch'],
  ['TI-7 a trophy says kills and no hero', 'src/shell/windows/house-iron.js', "[t('estate.hero'), o.by], ", ''],
  ['TI-7 every creature killed is a trophy', 'src/shell/windows/town-iron/trophies.js', 'masteryRank(id, o.kills) >= MASTERY.length', 'masteryRank(id, o.kills) >= 0'],
  ['TI-7 a trophy hangs by a Level no page shows', 'src/shell/windows/town-iron/trophies.js', 'level: shownLevelOf(MONSTERS[id])', 'level: MONSTERS[id].level'],
  ['TI-7 nothing hangs on the wall', 'src/shell/windows/town-iron/house-scene.js', 'if (o.trophy) hangTrophy(r, x, g, o.trophy);', ''],
  ['TI-8 a label stands against its value', 'src/styles/windows.css', '.hw-row { display: flex; justify-content: space-between;', '.hw-row {'],
  ['TI-8 a line\'s two facts run together', 'src/styles/windows.css', '.hw-estate .hw-line-name small, .hw-house .hs-note { white-space: pre-line; }', '.hw-estate .hw-line-name small { white-space: normal; }'],
  ['TI-8 the round says it twice', 'src/shell/windows/havora/index.js', "+ '<dl class=\"hcl-facts hv-bonus\"", "+ '<p>' + t('town.fireworks_over_hearth_square_for_s', { seconds: 45 }) + '</p><dl class=\"hcl-facts hv-bonus\""],
  ['TI-6 the new Havora is drawn for everyone', 'src/shell/windows/havora/index.js', 'if (ctx && uiIron(ctx.doc)) return', 'if (true) return'],
];

async function main() {
  const g = { guard: 'tests/town-iron.mjs', green: 'the Farm, the House and Havora are drawn and in view at both sizes; gold asks first and leaves once; what the server doesn\'t send is left out; the switch off is the live windows',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
