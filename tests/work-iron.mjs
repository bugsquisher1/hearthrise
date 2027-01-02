#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/work-iron.mjs — THE WORK SCREEN UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Work prototype, 2026-12-22 19:58Z):
// src/shell/windows/work-iron/*, its sheet src/styles/iron-work.css, the order and bench reads in src/session/job-quotes.js.
//
//   node tests/work-iron.mjs                 every rule, in the real page on a stub server
//   node tests/work-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                          the window at each size, for the visual gate
//
//   WK-1  at 1366×768 and 1920×1080: the nine trades hang on the rack with their Levels, the picked job's conversion (named by its goods), its order
//         and its Start stand in view, times closed up ("3h 39m"), only Max lit when the order is the max, the window over the bar only by the shell's
//         own rise (an L board in town), and the console is clean
//   WK-2  THE ORDER IS BY AMOUNT: a preset asks the server for that amount and no other (hr_trade_order_quote, a whole lot at most the max); Max asks
//         nothing and shows the row's max; a typed amount asks once the typing rests; Start sends ONE hr_trade_order_start of exactly the server's order
//         (its amount and its gold), never a count of tries; the running job draws no ingredient short, and Stop asks before it sends anything
//   WK-3  a job the server refuses short shows Owned and Missing on the ingredient and its press opens the job that makes it; its Start is off and
//         says why; an order the server quotes open is never drawn short
//   WK-4  THE WORKSTATIONS: owned tiers lit, the next tier at the server's price, Buy asks first, Cancel sends nothing, the yes sends ONE hr_bench_buy_shown of
//         that tier at the shown price; while the benches are dark no tier has a price or a press; a recipe whose Level is reached names the workstation it waits for
//   WK-5  the switch off: the live window as it was, and the new sheet and drawings never asked for
//   WK-6  a server without orders: the board orders by the whole quote, marks the amount "~" (about), and Start sends today's hr_trade_job_start with the quoted count
//   WK-7  TRAIN AFTER THIS JOB (1687-job-then-train.sql): the switch reads the server's job_then; a press sends ONE hr_job_then_set of the skill the hero's role fights with,
//         a skill press that skill, a press while on null (off); on again it asks the skill last picked; the running job's Then row names it; below
//         the training Level it is not drawn; a server without the section draws no switch
//   WK-8  WHILE THE HERO ON SCREEN TRAINS, at 1366×768: the order stands whole over the action bar as in town, under the training's own bar, inside the World
//         (town review T109: the window ended above the bar and the order was cut in half); the jobs list shows nearly three rows (T117: one and a half)
//   WK-9  IN PORTUGUESE AND POLISH the workstations' pictures are drawn and no value of the board is cut
//   WK-12 at 1366x641, in town, in a hunt and while the hero trains (review T162): three jobs (two outside town) and Start in view, the jobs reached by a scroll to their end.
//         A hunt opens on the jobs the server quotes open, each in view; a job pressed opens its order, After the
//         Hunt comes back, All Jobs opens the trades; at 1366x768 in a hunt the order stands as ever
//   WK-13 the job a trade opens on is in sight, however far down its list (Fable review 2026-12-23: 3 of 9 jobs at 1366x768)
//   WK-10 a browser on half the screen (955x936) and a small one (1024x768), in Polish: no word of the board, its amounts, the crew or the workstations cut or on another, the last line one line (review T134)
//   WK-14 WHILE THE HERO IS AT ANOTHER JOB the order names it, its time left and Stop Current Job in Start's place; no two parts of the row lie on each other; Stop asks, its yes
//         sends ONE hr_trade_job_end and the order stays on the board with Start on; a finished job offers Collect in its place (Tyler 2026-12-23)
//   WK-16 another hero in town holds the missing material: the short line says who and how many, and Move to Storage deposits that hero's stack
//         once; with it in Storage the job can start (today's Work screen has the same press)
//   WK-15 THE NEXT HERO KEEPS THE JOB ON THE BOARD: Mining's order picked for one hero stands when a free hero is pressed, so its Start sends that job for the second; a hero at a job
//         shows its own (four-hero review 2026-12-24: two miners were eight presses)
//   WK-20 WHOLE LOTS (Carrot Juice in 12s, 09-crafting 4.23): 100 typed asks for 96, and the box says 96 at once, also after Enter with the focus still in it
//   WK-28 a workstation's tier short of a material another hero in town has enough of: Held by that hero, and Move to Storage is that hero's one deposit, after which the yes opens
//   WK-17 A LINK TO A JOB OPENS IT ("Made with Woodcrafting 31" in the Ammo window, 2026-12-24): its trade and its row picked, one far over the hero's Level too, and
//         another trade pressed after it stays; the same after Work was closed on Party Supplies
//   WK-18 PARTY SUPPLIES (economy audit 2026-12-24): what the party used an hour, a store drink counted as the crafted one it stands in for; what is owned (bag and Storage),
//         how long it lasts, what a hunting day still needs; what is short and can be made first. Set Order asks the server for that amount, held to its max, sends no Start,
//         and Start then sends the server's order; a drink of two crops is held by the one that runs out (09-crafting 4.23); a job the server refuses offers View Job and says why; stocked rows have no press; the empty panel says so. Whole in three languages and on half a screen
//   WK-19 THE ORDER SAYS BEFORE START that Storage is short of slots for the goods and materials, which holds Start off with the reason only when the server must refuse
//         it (kinds kept for Market listings may cover it, and `depot` says how many, not which). Whole in three languages at 1366x768 and on half a screen
//   WK-29 NO DAILY LIMIT (Tyler 2027-01-01: "Remove it"): a hero whose whole day went to work reads Available with Start on, and no Work Time, reset or Buy is drawn, even from a server
//         that still sends the old day and its price; a job over a day long opens on a day of it, with Max one press away
//   WK-20 FOOD OPENS ON ABOUT TWO HUNTING DAYS of the party's own use (played through 2026-12-24: 20,878 shrimp, enough for 1006 hours), its order the server's; Max is one press
//         away and stays; the next visit to the job, and the next hero put on it, keeps the player's Max; a job that is no food opens on its max, and one the server will not price for two days opens on its max
//   WK-22 WORK TAKES THE ROOM AT ITS SIDES (Tyler 2026-12-26: "take up more room so you don't have to scroll as much"): nine jobs in view at 1920 and 2560x911 and four at 1366x768, the
//         order whole with no scroll, four materials named in full, no part on another, in a hunt and in town, in English, Portuguese and Polish; in a hunt above the action bar
//   WK-21 EVERY ITEM WORK NAMES HAS ITS CARD (a player, 2026-12-25: "Why can't I hover over these to see what they do"): a job in the list, a material, the finished item, the next
//         unlock, the trade's tool and a Party Supplies row show the item's card under the mouse, gone when it leaves; the keyboard opens it on a material; an imbuement
//         says what it does, over the hero's Level too, with the Level it asks; on touch a tap on a material shows it and the next tap elsewhere puts it away
//   WK-26 THE MASTERWORK JOBS ARE CLOSED (2026-12-27): Smithing and Woodcrafting draw none on the desk or a phone, even from a server that sends one; WK-23 opens them for itself
//   WK-23 A MASTERWORK (2026-12-25): its job stands on the board under its own name, takes the plain piece and the bars, makes one, its amount and time in sight, and Start sends its own order
//   WK-27 THE WORK QUEUE (3621-work-queue.sql): while the hero works, Add to Queue stands beside Stop Current Job and one press lines up the order on the board; the job is
//         listed with its amount, its x takes that one off, a full queue takes no more; a job that could not start is named with why; nothing cut or on another in
//         Portuguese and Polish on a small screen; a server without the section draws none of it
//   WK-24 A MASTERWORK AGAINST WHAT IS WORN (Tyler 2026-12-27: "know when it's worth to increase base items"): over Start, each hero who can wear it reads what it
//         wears now, what the swap changes and the verdict of every other window, with Compare; a worn Rare it beats once its Traits are carried over says so;
//         nobody gaining, or able to wear it, is said too; the rows stand in view on a laptop and in a narrow window in Polish and Portuguese
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-75 | Work under the new interface - the rack, one order by amount a press, benches ask first
// ci-run: node tests/work-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/work-iron.mjs --mutate
// mutant-anchors: src/shell/windows/work-iron/benches.js src/shell/window-fit.js src/shell/windows/work-iron/body.js src/shell/windows/work-iron/order.js src/shell/windows/work-iron/who-gains.js src/shell/made-better.js src/shell/windows/work-iron/after.js src/shell/windows/work-iron/supplies.js src/shell/windows/work-iron/tips.js src/shell/windows/item-tip.js src/shell/windows/work.js src/session/job-quotes.js src/styles/iron-work.css
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { reopened } from './_masterwork-open.mjs';
import { wait, openWin, pushEnvelope, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { withServerLevel } from './_server-level.mjs';
import { inHunt } from './_social-scenes.mjs';
import { tradeJobsFixture, quotesAnswer } from './_client-harness.mjs';
import { NARROW, WORDS_AT } from './_narrow.mjs';
import { whole } from '../src/render/format.js';
import { charXpForLevel } from '../src/core/xp.js';
import { jobRecipes, tradeXpTable, tradeLevel, xpPm } from '../src/core/trades.js';

const W = '[data-hs-win="skills-trade"] ';
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const HOUR = 3600000;

/* THE SERVER'S WORK, as the Work economy lane answers it: each row's `order` (amount, lot, max, made, needs, work) beside its old quote; the
   company's real use an hour; the workstations with the Kitchen at Rustic and Sturdy for sale */
function order(amount, made, lot, max, needs, at, secsEach, gold = 0) {
  return { ok: true, lot, max, amount, count: amount, made, needs, level: 1, ends_at: new Date(Date.parse(at) + amount * secsEach * 1000).toISOString(), work: { tools: 0, made: 0, tool_gold: 0, gold } };
}
/* Cooking sits 1,000 XP under Level 13, so the 438-shrimp job's ~13,140 XP must raise it: the board's Then row says to which Level */
const COOK_XP = tradeXpTable()[12] - 1000, THEN = 'Level 12 to ' + tradeLevel(COOK_XP + 13140);
const WORK = { tool: { life_ms: 12 * HOUR, price: 4850 }, trades: { cooking: { tier: 1, pace: 1000, worn_ms: 3 * HOUR, tools: 0, tool_gold: 0 }, smithing: { tier: 1, pace: 1000, worn_ms: 13 * HOUR, life_ms: 15 * HOUR, tools: 0, tool_gold: 0 }, fishing: { tier: 1, pace: 1000, worn_ms: 15 * HOUR, life_ms: 15 * HOUR, tools: 1, made: 1, tool_gold: 0, stock: 1 } },
  benches: [{ trade: 'cooking', tier: 1, top: 5, pace_pm: 1000, level: 12, next: { tier: 2, opens: 21, price: 150000, pace_pm: 1050, open: false, goods: { iron_bar: 45, silk_thread: 120 } } },
    { trade: 'smithing', tier: 1, top: 5, pace_pm: 1000, level: 24, next: { tier: 2, opens: 21, price: 150000, pace_pm: 1050, open: true, goods: { iron_bar: 60, oak_plank: 30, wolf_pelt: 150 } }, later: [{ tier: 3, opens: 41, price: 530000, pace_pm: 1100, goods: { steel_bar: 110 } }] },
    { trade: 'woodcrafting', tier: 1, top: 4, pace_pm: 1000, level: 1, next: { tier: 2, opens: 21, price: 150000, pace_pm: 1050, open: false } },
    { trade: 'runecutting', tier: 1, top: 3, pace_pm: 1000, level: 1, next: { tier: 2, opens: 21, price: 150000, pace_pm: 1050, open: false } }] };
function account(e, { orders = true, lit = true } = {}) {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(31), gold: 400000, gold_v: 1 });
  e.hero_slots = [0, 1];
  e.inventory = { shrimp: 438, copper_ore: 14 };
  e.bank = {};
  const tj = tradeJobsFixture(e.now, { cooking: 12, smithing: 24, fishing: 5 });
  tj.trades.cooking.xp = COOK_XP;
  const at = e.now, short = { ok: false, error: 'short_inputs', item_id: 'copper_ore', lot: 1, max: 0 };
  tj.recipes = [
    { id: 'meal_b0', name: 'Cook Shrimp', trade: 'cooking', kind: 'meal', band: 0, face: 'cooked_shrimp', r_level: 1, inputs: { shrimp: 1 },
      quote: { ok: true, count: 3, fee: 0, made: 438, ends_at: new Date(Date.parse(at) + 4 * HOUR).toISOString() }, order: order(438, 438, 1, 438, { shrimp: 438 }, at, 30) },
    { id: 'meal_b1', name: 'Press Turnip Juice', trade: 'cooking', kind: 'meal', band: 1, face: 'turnip_juice', r_level: 11, inputs: { shrimp: 1, turnip: 1 },   // shrimp held, turnips not: the short line names the turnip (T115)
      quote: { ok: false, error: 'short_inputs', item_id: 'turnip' }, order: Object.assign({}, short, { item_id: 'turnip' }),
      each: { lot: 1, ms: 60000, xp: 60, level: 12, needs: { shrimp: 1, turnip: 1 }, short: { turnip: 1 } } },
    { id: 'meal_b2', name: 'Bake Bread', trade: 'cooking', kind: 'meal', band: 2, face: 'bread', r_level: 21, inputs: { wheat: 1 },
      quote: { ok: false, error: 'rung_locked', level: 12, need: 21 }, order: { ok: false, error: 'rung_locked', level: 12, need: 21, lot: 1, max: 0 } },
    { id: 'bar_b0', name: 'Smelt Bronze Bars', trade: 'smithing', kind: 'bar', band: 0, face: 'bronze_bar', r_level: 1, inputs: { copper_ore: 2 },
      quote: { ok: true, count: 7, fee: 0, ends_at: new Date(Date.parse(at) + 28 * 60000).toISOString() }, order: order(7, 7, 1, 7, { copper_ore: 14 }, at, 240) },
    { id: 'ore_b0', name: 'Mine Copper Ore', trade: 'mining', kind: 'ore', band: 0, face: 'copper_ore', r_level: 1, inputs: {},
      quote: { ok: true, count: 96, fee: 0, ends_at: new Date(Date.parse(at) + 8 * HOUR).toISOString() }, order: order(96, 96, 1, 96, {}, at, 300) },
    { id: 'farm_b0', name: 'Grow Turnips', trade: 'farming', kind: 'raw', band: 0, face: 'turnip', r_level: 1, inputs: {},
      quote: { ok: true, count: 96, fee: 0, ends_at: new Date(Date.parse(at) + 8 * HOUR).toISOString() }, order: order(96, 96, 1, 96, {}, at, 300) },
    { id: 'fish_b0', name: 'Catch Shrimp', trade: 'fishing', kind: 'raw', band: 0, face: 'shrimp', r_level: 1, inputs: {},
      quote: { ok: true, count: 96, fee: 0, ends_at: new Date(Date.parse(at) + 8 * HOUR).toISOString() }, order: Object.assign(order(96, 96, 1, 96, {}, at, 300), { work: { tools: 1, made: 1, tool_gold: 0, gold: 0 } }) },
  ];
  if (!orders) for (const r of tj.recipes) delete r.order;
  tj.use = { per_hour: { cooked_shrimp: 106 } };
  if (lit) tj.work = WORK;
  e.trade_jobs = tj;
}
/* a window about 1000 wide, the narrow layout's (from 1280 up the window takes the room at its sides since 2026-12-26: WK-22): what a laptop's board reads there */
const SLIM = { width: 1040, height: 720 };
const openWork = async (page) => await openWin(page, 'g', 'skills-trade') && wait(page, (q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).display === 'grid'; }, W + '.wk-rack', 8000)
  && wait(page, (q) => !!document.querySelector(q), W + '.wk-start', 8000);

/* the screen as a player sees it: the rack's Levels, the board's facts, the Start */
const LOOK = (w) => {
  const root = document.querySelector(w + '.wk');
  if (!root) return null;
  const win = root.closest('.hs-win').getBoundingClientRect(), bar = document.querySelector('.hb-bar'), start = root.querySelector('.wk-start');
  const inWin = (e) => { const b = e.getBoundingClientRect(); return b.height > 4 && b.bottom <= win.bottom + 1 && b.top >= win.top - 1; };
  const fact = (k) => { const r = root.querySelector('[data-f="' + k + '"]'); return r && !r.hidden ? r.lastElementChild.textContent : null; };
  return { tools: Array.from(root.querySelectorAll('.wk-tool')).map((b) => b.querySelector('.wk-lv').textContent), picked: root.getAttribute('data-trade'), job: root.querySelector('.wk-board').getAttribute('data-id'),
    out: root.querySelector('.wk-out-n').textContent, name: root.querySelector('.wk-name').textContent, amount: root.querySelector('.wk-num').value, takes: fact('takes'), xp: fact('xp'), tool: fact('tool'), cost: fact('cost'),
    worth: fact('worth'), lit: Array.from(root.querySelectorAll('.wk-presets > button')).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent).join(),
    feeds: fact('feeds'), supply: root.querySelector('.wk-supply').hidden ? null : root.querySelector('.wk-supply-w').textContent, start: !!start && inWin(start) && !start.disabled, convSeen: inWin(root.querySelector('.wk-station')),
    links: Array.from(root.querySelectorAll('.wk-foot > *')).filter((e) => e.getClientRects().length && inWin(e)).map((e) => e.textContent).join(), over: !!bar && win.bottom > bar.getBoundingClientRect().top + 1 && !root.closest('.hs-win').hasAttribute('data-hs-over'),
    small: Array.from(root.querySelectorAll('*')).filter((e) => e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 12 && e.children.length === 0).map((e) => e.className + ':' + e.textContent.trim().slice(0, 20)) };
};
const asked = (s, name) => s.calls.filter((c) => c.name === name).map((c) => c.body);
const click = async (page, sel, ms = 250) => { await page.click(W + sel); await page.waitForTimeout(ms); };

/* the hero on screen trains at the Yard, 45 minutes in */
function trains(e) {
  account(e); const from = new Date(Date.now() - 2700000).toISOString();
  e.hunt = { session_id: '5b3f9a52-0c1d-4a7e-9d0a-1f2e3d4c5b6a', hunt_id: 'training_yard_melee', ended: false, session: { id: '5b3f9a52-0c1d-4a7e-9d0a-1f2e3d4c5b6a', hunt: 'training_yard_melee', phase: 'hunting', preset: 0, entered_at: from, tally: { xp: { melee: 900 } } } };
  e.training = Object.assign({ skills: ['melee', 'ranged', 'magic', 'defense'], quotes: [] }, e.training, { run: { skill: 'melee', where: 'yard', since: from, fee_h: 1700, paid: 1700 }, last_stop: null });
}

/* a Smith who can finish one Steel Sword (WK-23) */
const masterworkJob = (e) => {
  account(e); e.inventory = { steel_sword: 1, steel_bar: 63 };
  const tj = e.trade_jobs, r = jobRecipes().find((x) => x.id === 'finish_steel_sword_b2');
  tj.recipes.push({ id: r.id, name: r.name, trade: r.trade, kind: r.kind, band: r.band, face: r.face, r_level: r.R, inputs: r.inputs,
    quote: { ok: true, count: 1, fee: 0, made: 1, ends_at: new Date(Date.parse(e.now) + HOUR).toISOString() }, order: order(1, 1, 1, 1, r.inputs, e.now, 3240) });
};

/* A MASTERWORK BEFORE A REAL PARTY (WK-24; tools/real-parties P7, Levels 42 to 45): a hammer hero in an Iron Platebody, a tank, two mages. The tank wears a Rare
   Steel Platebody with a Trait at rank I and three ranks of Tempering seated a tier under Steel's Masterwork */
const P7 = JSON.parse(await readFile(new URL('../tools/real-parties/parties.json', import.meta.url), 'utf8')).find((p) => p.id === 'P7');
const RARE = 'cccccccc-0000-4000-8000-000000000001', NAMES = { 0: 'Oswin', 1: 'Maren', 2: 'Tilda', 3: 'Corvin' };
const MADE_READS = { steel_platebody: 'Oswin Iron Platebody Recommended Compare Defense +25 Critical Chance +3% / Maren Steel Platebody Downgrade Compare Defense −3 Item Level −3 −1 Trait Upgrade with Move Trait',
  steel_sword: 'Oswin Steel Warhammer Compare Attack +8 Strength −11 Offhand Empty Weapon Type Change / Maren Fine Steel Sword Recommended Compare Strength +2 Attack +3', steel_warhammer: 'Oswin Steel Warhammer Recommended Compare Attack +3 Strength +7' };
const finish = (e, ids) => { for (const id of ids) { const r = jobRecipes().find((x) => x.id === 'finish_' + id + '_b2'); e.trade_jobs.recipes.push({ id: r.id, name: r.name, trade: r.trade, kind: r.kind, band: r.band, face: r.face, r_level: r.R, inputs: r.inputs,
  quote: { ok: true, count: 1, fee: 0, made: 1, ends_at: new Date(Date.parse(e.now) + HOUR).toISOString() }, order: order(1, 1, 1, 1, r.inputs, e.now, 3240) }); } };
const realParty = (e) => {
  account(e); e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  e.inventory = { steel_platebody: 1, steel_sword: 1, steel_warhammer: 1, steel_bar: 90 }; finish(e, ['steel_platebody', 'steel_sword', 'steel_warhammer']);
  e.pieces = { pieces: [{ id: RARE, base: 'steel_platebody', slot: 'body', rarity: 'rare', traits: [{ id: 'last_file', rank: 1 }], il: 40, worn: { slot: 1, equip_slot: 'body' }, escrow: null, sell: 18886 }], sell_left: 20, give_left: 3 };
};
const realHero = (e, slot) => {
  const m = P7.read.members[slot].state;
  e.equipment = { ...m.equipment }; e.state.level_xp = m.state.level_xp;
  for (const [k, v] of Object.entries(m.skills)) e.skills[k] = { ...e.skills[k], xp: v.xp };
  withServerLevel(e);
  if (slot === 1) { e.equipment.body = 'steel_platebody'; e.temper_steps = { body: { rank: 3, cap: 5, seated: true, seated_tier: 3, item_level: 52, next_at: 100, quote: null } }; }
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open: openPage, shot, runs }) => {
    /* every hero here keeps materials in the bag: put away on arrival (the game's own default), a newer record came in at a moment no case had chosen */
    const open = (o) => openPage({ ...o, residue: { autoStore: { on: false, at: 1 }, ...(o.residue || {}) } });
    if (runs('WK-1', 'WK-2', 'WK-3')) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, s, up } = await open({ viewport, before: iron, mutateEnv: account });
      s.answer = {
        hr_trade_order_quote: (b) => ({ ok: true, at: s.env.now, recipe: b.p_recipe, order: order(b.p_amount, b.p_amount, 1, 438, { shrimp: b.p_amount }, s.env.now, b.p_amount === 7 ? 3.7 : 30) }),
        hr_trade_order_start: (b) => { s.env.trade_jobs.job = { id: 'j1', recipe: b.p_recipe, name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', count: b.p_amount, amount: b.p_amount, fee: 0, started_at: s.env.now, ends_at: new Date(Date.parse(s.env.now) + b.p_amount * 30000).toISOString(), due: false, landed: { tries: 0, made: 0 } }; return Object.assign({ ok: true }, s.next()); },
      };
      if (!up || !(await openWork(page))) { fails.push('WK-1 the Work window did not open' + at); await ctx.close(); continue; }
      await page.waitForTimeout(400);
      const r = await page.evaluate(LOOK, W);
      await shot(page, 'work-iron-' + viewport.width);
      if (!r || r.tools.join() !== '1,1,5,1,12,24,1,1,1' || r.picked !== 'cooking' || r.job !== 'meal_b0') fails.push('WK-1 the rack or the pick' + at + ' reads ' + JSON.stringify(r));
      else if (!r.start || !r.convSeen || r.over || r.amount !== '438' || r.out !== '438 Cooked Shrimp' || r.name !== 'Cooked Shrimp' || r.takes !== '3h 39m' || !new RegExp('^13,1\\d\\d Cooking ' + THEN + '$').test(r.xp) || r.cost !== null
        || r.lit !== 'Max' || r.feeds !== '4h 8m of hunting' || r.supply !== null || r.tool !== null || !/^Workstations,Party Supplies/.test(r.links)) fails.push('WK-1 the board' + at + ' reads ' + JSON.stringify(r));
      if (r && r.small.length) fails.push('WK-1 text under 12 px' + at + ': ' + r.small.slice(0, 3).join(' | '));
      if (errors.length) fails.push('WK-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      if (runs('WK-2') && r && r.job === 'meal_b0') {
        /* the same amount asked again is the hero's record moving on under it (WK-20), so a run of one amount is one ask */
        const orders = () => asked(s, 'hr_trade_order_quote').filter((x, k, all) => !k || x.p_amount !== all[k - 1].p_amount || x.p_recipe !== all[k - 1].p_recipe);
        /* a preset: one order quote for exactly that amount; the board then shows it */
        await click(page, '[data-hs-act="wamt"][data-n="100"]', 400);
        await wait(page, (q) => !!document.querySelector(q + '[data-hs-act="wamt"][data-n="100"][aria-pressed="true"]'), W, 4000);   // read once the order is in
        const q1 = orders();
        const a1 = await page.$eval(W + '.wk-num', (e) => e.value);
        const lit1 = await page.$$eval(W + '.wk-presets > button[aria-pressed="true"]', (b) => b.map((x) => x.textContent).join());
        if (q1.length !== 1 || q1[0].p_amount !== 100 || q1[0].p_recipe !== 'meal_b0' || a1 !== '100' || lit1 !== '100') fails.push('WK-2 the 100 preset' + at + ' asked ' + JSON.stringify(q1) + ' and shows ' + a1 + ', lit ' + lit1);
        /* Max: nothing asked, the row's max back */
        await click(page, '[data-hs-act="wamt"][data-n="max"]', 300);
        if (orders().length !== 1 || (await page.$eval(W + '.wk-num', (e) => e.value)) !== '438') fails.push('WK-2 Max asked the server or did not show the max' + at);
        /* typed: 600 is more than the max, the server brings it down; the ask goes once the typing rests */
        await page.fill(W + '.wk-num', '250');
        const quoted = async (n) => { for (let i = 0; i < 60 && orders().length < n; i++) await page.waitForTimeout(100); await page.waitForTimeout(400); };   // the typing's rest runs long on a busy machine
        await quoted(2);
        const q2 = orders();
        if (q2.length !== 2 || q2[1].p_amount !== 250) fails.push('WK-2 the typed amount' + at + ' asked ' + JSON.stringify(q2.slice(1)));
        await shot(page, 'work-iron-typed-' + viewport.width);
        /* a small order's XP is the server's, rounded DOWN (src/core/trades.js jobBound; town review: 10 shrimp promised 4 and gave 3): 7 at 3.7 s is 25.9 s */
        await page.fill(W + '.wk-num', '7'); await quoted(3);
        const smallXp = await page.$eval(W + '[data-f="xp"] > b', (b) => b.textContent), wantXp = Math.floor((25900 * xpPm(12, 1)) / 1000000);
        if (!smallXp.startsWith(wantXp + ' Cooking')) fails.push('WK-2 a 25.9 s order' + at + ' promises ' + JSON.stringify(smallXp) + ', the server pays ' + wantXp);
        await page.fill(W + '.wk-num', '250'); await quoted(4);
        /* Start: ONE order start of the server's order, amount and gold, no count of tries */
        await click(page, '.wk-start', 500);
        const st = asked(s, 'hr_trade_order_start'), old = asked(s, 'hr_trade_job_start');
        if (st.length !== 1 || st[0].p_amount !== 250 || st[0].p_gold !== 0 || st[0].p_recipe !== 'meal_b0' || old.length) fails.push('WK-2 Start sent ' + JSON.stringify({ st, old }) + at);
        await wait(page, (w) => !!document.querySelector(w + '.wk-run:not([hidden])'), W, 4000);
        const run = await page.$eval(W + '.wk-board', (b) => ({ left: b.querySelector('[data-f="left"] > b').textContent, sofar: b.querySelector('[data-f="sofar"] > b').textContent, end: b.querySelector('.wk-end').textContent, start: !b.querySelector('.wk-order').hidden,
          short: b.querySelectorAll('.wk-in.is-short').length, taken: b.querySelector('.wk-in > small').textContent }));
        await shot(page, 'work-iron-running-' + viewport.width);
        if (!/^2h [45]m$/.test(run.left) || run.sofar !== '0 of 250 Cooked Shrimp' || run.end !== 'Stop Job' || run.start || run.short || run.taken !== 'Consumed') fails.push('WK-2 the running job' + at + ' reads ' + JSON.stringify(run));
        /* Stop asks first: the press sends no Work call (the town's own reads may land meanwhile), Cancel takes the ask away */
        const workCalls = () => s.calls.filter((c) => /trade|job|bench/.test(c.name)), before = workCalls().length;
        await click(page, '.wk-end', 300);
        const ask = await page.$eval(W + '.wk-run-ask', (e) => e.textContent);
        if (workCalls().length !== before || !/^Stop making Cooked Shrimp\?/.test(ask)) fails.push('WK-2 Stop' + at + ' sent ' + JSON.stringify(workCalls().slice(before).map((c) => c.name)) + ' and asked ' + JSON.stringify(ask));
        await click(page, '[data-hs-act="confirm-no"]', 300);
        if (workCalls().length !== before || (await page.$eval(W + '.wk-run-ask', (e) => e.textContent))) fails.push('WK-2 Cancel on Stop' + at + ' did not take the ask away');
        /* FINISHED, not yet collected (town review T46: "Made So Far 0 of 100", Working, no XP): Made the whole amount, Sent To Storage, its Skill XP */
        s.env.trade_jobs.job = Object.assign({}, s.env.trade_jobs.job, { due: true, landed: { tries: 0, made: 0 } }); await pushEnvelope(page, s); await page.waitForTimeout(400);
        const fin = await page.$eval(W + '.wk-board', (b) => { const f = (k) => { const r = b.querySelector('[data-f="' + k + '"]'); return r.hidden ? null : r.firstElementChild.textContent + '=' + r.lastElementChild.textContent; };
          return { sofar: f('sofar'), sent: f('sent'), gain: f('gain'), end: b.querySelector('.wk-end').textContent, out: b.querySelector('.wk-out-n').textContent }; });
        const line = await page.$eval(W + '.wk-job[data-id="meal_b0"] .wk-job-line, ' + W + '[data-id="meal_b0"] .wk-job-line', (e) => e.textContent).catch(() => null);
        if (fin.sofar !== 'Made=250 Cooked Shrimp' || fin.sent !== 'Sent To=Storage' || !/^Skill XP=[\d,]+ Cooking$/.test(fin.gain || '') || fin.end !== 'Collect' || fin.out !== '250 Cooked Shrimp' || line !== 'Finished') fails.push('WK-2 the finished job' + at + ' reads ' + JSON.stringify({ fin, line }));
      }
      if (runs('WK-3') && viewport.width === 1920) {
        /* the running job of WK-2 ends on the server first: the board is an order board again */
        s.env.trade_jobs.job = null; await pushEnvelope(page, s); await page.waitForTimeout(400);
        await click(page, '[data-hs-act="wtrade"][data-trade="smithing"]', 300);
        await page.fill(W + '.wk-num', '7');
        await page.waitForTimeout(200);
        await click(page, '[data-hs-act="wjob"][data-id="bar_b0"]', 300);
        /* Bronze Bars: 7 is all the ore allows; the board says so with no short block; Turnip Juice lacks every turnip */
        await click(page, '[data-hs-act="wtrade"][data-trade="cooking"]', 300);
        await click(page, '[data-hs-act="wjob"][data-id="meal_b1"]', 400);
        const sh = await page.$eval(W + '.wk-board', (b) => ({ short: Array.from(b.querySelectorAll('.wk-in.is-short')).map((e) => e.textContent).join(), start: b.querySelector('.wk-start').disabled, why: b.querySelector('.wk-start').getAttribute('data-off-why'), name: b.querySelector('.wk-name').textContent }));
        await shot(page, 'work-iron-short-' + viewport.width);
        if (!/Owned 0/.test(sh.short) || !/Missing/.test(sh.short) || !sh.start || !sh.why || sh.name !== 'Turnip Juice') fails.push('WK-3 the short job' + at + ' reads ' + JSON.stringify(sh));
        /* T115: the red line names the material the hero lacks, not the recipe's first one (the shrimp is held) */
        const line = await page.$eval(W + '.wk-supply', (e) => e.firstElementChild.textContent);
        if (!/Turnip/.test(line) || /Shrimp/.test(line)) fails.push('WK-3 the short line' + at + ' reads ' + JSON.stringify(line));
        /* ...and still says what 100 of it would take and give (1686 each: a minute a lot), so the player sees why to go and get turnips */
        const pv = await page.evaluate(LOOK, W);
        if (pv.takes !== '1h 40m' || !/^[\d,]+ Cooking/.test(pv.xp || '') || pv.out !== '100 Turnip Juice' || !/Missing 100/.test(sh.short)) fails.push('WK-3 the short job\'s preview' + at + ' reads ' + JSON.stringify({ takes: pv.takes, xp: pv.xp, out: pv.out, short: sh.short }));
        /* ...and its amount answers the presets before the turnips are in (play review, 2026-12-28: Might I stood at 100 of each, 53h) */
        await click(page, '.wk-presets > [data-n="20"]', 200);
        const few = await page.evaluate(LOOK, W), box = await page.$eval(W + '.wk-num', (e) => e.value);
        if (few.out !== '20 Turnip Juice' || few.takes !== '20m' || box !== '20') fails.push('WK-3 20 pressed on a short job' + at + ' reads ' + JSON.stringify([few.out, few.takes, box]));
        /* an order the server quotes open is never drawn short, whatever the bag holds (the coordinator's 12-23 list: Max showed a false Missing) */
        await click(page, '[data-hs-act="wjob"][data-id="meal_b0"]', 300);
        const open = await page.$$eval(W + '.wk-board .wk-in.is-short', (e) => e.length);
        if (open) fails.push('WK-3 an open order' + at + ' is drawn short');
        /* the press to the job that makes what is short: Turnip Juice to Grow Turnips */
        await click(page, '[data-hs-act="wjob"][data-id="meal_b1"]', 300);
        const go = await page.$(W + '[data-hs-act="wgoto"][data-id="farm_b0"]');
        if (go) { await go.click(); await page.waitForTimeout(300); }
        const went = await page.$eval(W + '.wk', (e) => e.getAttribute('data-trade') + '/' + e.querySelector('.wk-board').getAttribute('data-id'));
        if (!go || went !== 'farming/farm_b0') fails.push('WK-3 Go Farming' + at + ': ' + (go ? 'went to ' + went : 'no press'));
        await click(page, '[data-hs-act="wtrade"][data-trade="fishing"]', 300);
        await click(page, '[data-hs-act="wjob"][data-id="fish_b0"]', 300);
        /* the rod the start takes comes from Storage (work.made 1 of tools 1), so no gold is named */
        const rod = await page.$eval(W + '.wk-board [data-f="tool"] > b', (b) => b.textContent);
        if (rod !== 'Fishing Rod taken from Storage at start') fails.push('WK-3 the stored tool' + at + ' reads ' + JSON.stringify(rod));
      }
      await ctx.close();
    }
    if (runs('WK-12')) for (const [where, env] of [['in town', account], ['in a hunt', inHunt(account)], ['while the hero trains', trains]]) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 641 }, before: iron, shippedFonts: true, mutateEnv: env }), at = ' at 1366x641 ' + where, hunt = where === 'in a hunt';
      if (!up || !(await openWork(page))) fails.push('WK-12 the Work window did not open' + at);
      else {
        await page.waitForTimeout(400);
        if (hunt) {
          const ready = await page.evaluate((w) => {
            const q = (s) => document.querySelector(w + s), seen = (e, v) => { const b = e.getBoundingClientRect(); return b.height > 8 && b.top >= v.top - 1 && b.bottom <= v.bottom + 1; }, v = q('.wk-ready').getBoundingClientRect(), win = q('.wk').getBoundingClientRect(), jobs = [...document.querySelectorAll(w + '.wk-ready .wk-job')];
            return { jobs: jobs.length, whole: jobs.filter((e) => seen(e, v)).length, ids: jobs.map((e) => e.getAttribute('data-id')), rack: !!q('.wk-rack').getClientRects().length, links: [...document.querySelectorAll(w + '.wk-foot > *')].filter((e) => e.getClientRects().length && seen(e, win)).length };
          }, W);
          await shot(page, 'work-iron-laptop-after');
          if (!ready.jobs || ready.whole < Math.min(6, ready.jobs) || ready.ids.some((id) => id === 'meal_b1' || id === 'meal_b2') || ready.rack || ready.links < 3) fails.push('WK-12 the jobs for after the hunt read ' + JSON.stringify(ready));
          const id = await page.$eval(W + '.wk-ready .wk-job', (e) => e.getAttribute('data-id'));
          await click(page, '.wk-ready .wk-job', 300);
          const went = await page.$eval(W + '.wk', (e) => [e.classList.contains('is-after'), e.querySelector('.wk-board').getAttribute('data-id')].join());
          await click(page, '[data-hs-act="wafter"]', 300);
          const back = await page.$eval(W + '.wk', (e) => e.classList.contains('is-after'));
          await click(page, '[data-hs-act="wafter"]', 300);
          if (went !== 'false,' + id || !back) fails.push('WK-12 a job for after the hunt goes to ' + went + ', and back ' + back);
        }
        const r = await page.evaluate((w) => {
          const q = (s) => document.querySelector(w + s), left = q('.wk-left'), v = left.getBoundingClientRect(), s = q('.wk-start').getBoundingClientRect(), b = q('.wk-board').getBoundingClientRect(), jobs = [...document.querySelectorAll(w + '.wk-jobs .wk-job')];
          const whole = jobs.filter((e) => { const x = e.getBoundingClientRect(); return x.top >= v.top - 1 && x.bottom <= v.bottom + 1 && e.contains(document.elementFromPoint(x.left + 20, x.bottom - 6)); }).length;
          left.scrollTop = 9999;
          const last = [...left.children].filter((e) => e.getClientRects().length).pop().getBoundingClientRect();
          return { whole, jobs: jobs.length, end: getComputedStyle(left).overflowY === 'auto' && last.bottom <= left.getBoundingClientRect().bottom + 1, start: s.height > 20 && s.top >= b.top - 1 && s.bottom <= b.bottom + 1 };
        }, W);
        await shot(page, 'work-iron-laptop-' + where.split(' ').pop());
        if (r.whole < Math.min(where === 'in town' ? 3 : 2, r.jobs) || !r.end || !r.start) fails.push('WK-12 Work' + at + ' reads ' + JSON.stringify(r));
        if (hunt) {
          await page.click(W + '[data-hs-act="wafter"]');
          await page.setViewportSize({ width: 1366, height: 768 });
          await page.waitForTimeout(1500);
          if (!(await page.$eval(W + '.wk', (e) => !e.classList.contains('is-after') && e.querySelector('.wk-board').getClientRects().length > 0 && !e.querySelector('.wk-after-go').getClientRects().length))) fails.push('WK-12 at 1366x768 in a hunt the order is gone');
          await page.setViewportSize({ width: SLIM.width, height: 720 }); await page.waitForTimeout(500);   // the narrow board: the wide one's four are WK-22's
          /* four materials in the squeezed board (played 2026-12-25: an imbuement's first material and what it makes were cut) */
          const four = await page.evaluate((w) => {
            const ins = document.querySelector(w + '.wk-ins'), box = document.querySelector(w + '.wk-board').getBoundingClientRect();
            while (ins.children.length < 4) ins.append(ins.lastElementChild.cloneNode(true));
            const parts = [...ins.children, document.querySelector(w + '.wk-out')].map((e) => e.getBoundingClientRect());
            return { n: ins.children.length, left: Math.round(parts[0].left - box.left), right: Math.round(box.right - parts[parts.length - 1].right) };
          }, W);
          if (four.left < 0 || four.right < 0) fails.push('WK-12 four materials are cut on the board ' + JSON.stringify(four));
        }
      }
      await ctx.close();
    }
    /* WK-30 THE TOOL BILL IS READ BEFORE START (outside read of 4110, 2027-01-02: after a 48 h job the next start buys three tools for 20,184 gp at once) */
    if (runs('WK-30')) {
      const { ctx, page, up, s, errors } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { account(e);
        const j = e.trade_jobs.recipes.find((x) => x.id === 'meal_b0'); for (const q of [j.quote, j.order]) if (q) q.work = { tools: 3, made: 0, tool_gold: 20184, gold: 20184 };
      } });
      if (!up || !(await openWork(page))) fails.push('WK-30 the Work window did not open');
      else {
        s.answer = { hr_trade_job_quotes: () => { const e = s.next(0); return { ok: true, version: e.version, at: e.now, recipes: e.trade_jobs.recipes, last: null, work: WORK }; } };
        await click(page, '[data-hs-act="wtrade"][data-trade="cooking"]', 300);
        await click(page, '[data-hs-act="wjob"][data-id="meal_b0"]', 500);
        const bill = await page.evaluate((q) => { const at = (f) => { const e = document.querySelector(q + '.wk-order [data-f="' + f + '"]'); return e && e.getClientRects().length ? e.textContent.replace(/\s+/g, ' ').trim() : null; }; return { tool: at('tool'), cost: at('cost') }; }, W);
        if (!/3 .+ replaced at start for 20,184 gp/.test(bill.tool || '') || !/20,184 gp/.test(bill.cost || '')) fails.push('WK-30 a start that buys three tools reads ' + JSON.stringify(bill));
        await shot(page, 'work-iron-tool-bill');
      }
      if (errors.length) fails.push('WK-30 console: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    /* WK-31 NO TOOL ANYWHERE (4113-tools-off.sql; Tyler 2027-01-01): the server sends no tool, and the window names none: a gathering job, a making job, the workstations */
    if (runs('WK-31')) {
      const OFF = { ...WORK, tool: null, fits: [], trades: Object.fromEntries(Object.entries(WORK.trades).map(([k, v]) => [k, { tier: v.tier, pace: v.pace, worn_ms: 0, life_ms: null, tools: 0, made: 0, tool_gold: 0, stock: 0 }])) };
      const { ctx, page, up, s, errors } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => { account(e); for (const x of e.trade_jobs.recipes) for (const k of [x.quote, x.order]) if (k && k.work) k.work = { tools: 0, made: 0, tool_gold: 0, gold: 0 }; } });
      s.answer = { hr_trade_job_quotes: () => { const e = s.next(0); return { ok: true, version: e.version, at: e.now, recipes: e.trade_jobs.recipes, last: null, work: OFF }; } };
      if (!up || !(await openWork(page))) fails.push('WK-31 the Work window did not open');
      else {
        const look = () => page.evaluate((q) => { const win = document.querySelector(q), seen = (e) => !!e && e.getClientRects().length > 0;
          const says = [...win.querySelectorAll('*')].filter((e) => seen(e) && !e.children.length).map((e) => e.textContent + ' ' + (e.getAttribute('title') || '')).filter((x) => /\btools?\b|pickaxe|fishing rod|kitchen knife|\bwears?\b|\bworn\b/i.test(x));
          return { says, tool: seen(win.querySelector('.is-tool')), station: seen(win.querySelector('.wk-station')), out: seen(win.querySelector('.wk-out')), start: seen(win.querySelector('.wk-start')) }; }, W.trim());
        for (const [trade, job] of [['cooking', 'meal_b0'], ['fishing', null]]) {
          await click(page, '[data-hs-act="wtrade"][data-trade="' + trade + '"]', 500);
          if (job) await click(page, '[data-hs-act="wjob"][data-id="' + job + '"]', 500);
          const r = await look();
          if (r.says.length || r.tool || !r.station || !r.out || !r.start) fails.push('WK-31 ' + trade + ' reads ' + JSON.stringify(r));
          await shot(page, 'work-iron-no-tools-' + trade);
        }
        await click(page, '.wk-foot [data-hs-act="wtiers"]', 500);
        const b = await look(), rows = await page.$$eval(W + '.wk-bench', (l) => l.filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-trade')));
        if (b.says.length || rows.join() !== 'cooking,smithing,woodcrafting,runecutting') fails.push('WK-31 the workstations read ' + JSON.stringify([b.says, rows]));
        await shot(page, 'work-iron-no-tools-stations');
      }
      if (errors.length) fails.push('WK-31 console: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-16')) {
      let moved = false;
      const { ctx, page, up, s } = await open({ viewport: { width: 1366, height: 768 }, before: iron, residue: { autoStore: { on: false, at: 1 } }, shippedFonts: true, mutateEnv: (e) => { account(e); e.skill_inputs = { from: ['bag', 'storage'] }; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); }, names: { 0: 'Aldric', 1: 'Berta' }, each: (e, slot) => {
        if (slot === 1 && !moved) e.inventory = { turnip: 240 };
        if (!moved) return;
        e.bank = { turnip: 240 };
        const j = e.trade_jobs.recipes.find((x) => x.id === 'meal_b1'), one = e.trade_jobs.recipes.find((x) => x.id === 'meal_b0');
        j.quote = Object.assign({}, one.quote, { count: 1, made: 240 }); j.order = Object.assign({}, one.order, { amount: 240, max: 240, needs: { shrimp: 240, turnip: 240 } }); delete j.each;
      }, residue: { autoStore: { on: false, at: 1 } } });   // a player who keeps materials in the bag: otherwise Berta put them away by now
      if (!up || !(await openWork(page))) fails.push('WK-16 the Work window did not open');
      else {
        s.answer = { hr_bank_move_many: () => { moved = true; return { ok: true, count: 1 }; }, hr_trade_job_quotes: () => { const e = s.next(0); return { ok: true, version: e.version, at: e.now, recipes: e.trade_jobs.recipes, last: null, work: WORK }; } };
        await click(page, '[data-hs-act="wtrade"][data-trade="cooking"]', 300);
        await click(page, '[data-hs-act="wjob"][data-id="meal_b1"]', 400);
        const read = () => page.$eval(W + '.wk-board', (b) => ({ line: b.querySelector('.wk-supply').hidden ? '' : b.querySelector('.wk-supply-w').textContent, press: [...b.querySelectorAll('.wk-go button')].map((e) => e.textContent).join(), start: !b.querySelector('.wk-start').disabled }));
        const was = await read(), row = await page.$eval(W + '[data-hs-act="wjob"][data-id="meal_b1"] .wk-job-line', (e) => e.textContent);
        if (row !== 'Held by Berta') fails.push('WK-16 the job\'s row reads "' + row + '" with its Turnips in Berta\'s bag');
        await shot(page, 'work-iron-held');
        if (!/Turnip.*Berta: 240$/.test(was.line) || was.press !== 'Move to Storage' || was.start) fails.push('WK-16 with 240 Turnips in Berta\'s bag the board reads ' + JSON.stringify(was));
        else {
          await click(page, '[data-hs-act="tjob-fetch"]', 100);
          const ok = await wait(page, (q) => { const b = document.querySelector(q); return !!b && !b.disabled; }, W + '.wk-start', 6000), sent = asked(s, 'hr_bank_move_many'), now = await read();
          if (sent.length !== 1 || sent[0].p_slot !== 1 || JSON.stringify(sent[0].p_items) !== '[{"item":"turnip","dir":"deposit"}]') fails.push('WK-16 the press sent ' + JSON.stringify(sent) + ', want Berta\'s Turnips to Storage, once');
          if (!ok || now.press || /Berta/.test(now.line)) fails.push('WK-16 with the Turnips in Storage the board reads ' + JSON.stringify(now));
        }
      }
      await ctx.close();
    }
    if (runs('WK-28')) {
      let moved = false;
      const { ctx, page, up, s } = await open({ viewport: { width: 1366, height: 768 }, before: iron, residue: { autoStore: { on: false, at: 1 } }, shippedFonts: true, mutateEnv: (e) => { account(e, { lit: true }); e.skill_inputs = { from: ['bag', 'storage'] }; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); }, names: { 0: 'Aldric', 1: 'Berta' }, each: (e, slot) => {
        e.inventory = slot === 1 ? (moved ? {} : { wolf_pelt: 40 }) : { wolf_pelt: 20 };
        e.bank = { iron_bar: 60, oak_plank: 45, wolf_pelt: moved ? 140 : 100 };
      }, residue: { autoStore: { on: false, at: 1 } } });
      if (!up || !(await openWork(page))) fails.push('WK-28 the Work window did not open');
      else {
        s.answer = { hr_bank_move_many: () => { moved = true; return { ok: true, count: 1 }; } };
        await click(page, '[data-hs-act="wtiers"]', 400);
        await click(page, '[data-hs-act="wtier"][data-trade="smithing"]', 300);
        const read = () => page.$eval(W + '.wk-tiers-ask', (e) => ({ held: [...e.querySelectorAll('.ik-row, .wk-held button')].map((x) => x.innerText.replace(/\s+/g, ' ')).join(' ').trim(), yes: !(e.querySelector('[data-hs-act="confirm-yes"]') || { disabled: true }).disabled }));
        const was = await read();
        await shot(page, 'work-iron-tier-held');
        if (!/^Held by Berta Wolf Pelt ×40 Move to Storage$/i.test(was.held) || was.yes) fails.push('WK-28 with 40 Wolf Pelts in Berta\'s bag the question reads ' + JSON.stringify(was));
        else {
          await click(page, '[data-hs-act="held-fetch"]', 100);
          const ok = await wait(page, (q) => { const b = document.querySelector(q); return !!b && !b.disabled; }, W + '.wk-tiers-ask [data-hs-act="confirm-yes"]', 6000), sent = asked(s, 'hr_bank_move_many'), now = await read();
          if (sent.length !== 1 || sent[0].p_slot !== 1 || JSON.stringify(sent[0].p_items) !== '[{"item":"wolf_pelt","dir":"deposit"}]') fails.push('WK-28 the press sent ' + JSON.stringify(sent) + ', want Berta\'s pelts to Storage, once');
          if (!ok || now.held) fails.push('WK-28 with the pelts in Storage the question reads ' + JSON.stringify(now));
        }
      }
      await ctx.close();
    }
    if (runs('WK-17')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, oneHero: true, mutateEnv: (e) => {
        account(e);
        const far = [1, 11, 21, 31].map((need, i) => ({ id: 'bolt_b' + i, name: 'Bolts ' + need, trade: 'woodcrafting', kind: 'bolt', band: i, face: ['bronze_bolts', 'iron_bolts', 'steel_bolts', 'mithril_bolts'][i], r_level: need, inputs: {}, quote: { ok: false, error: 'rung_locked', level: 1, need }, order: { ok: false, error: 'rung_locked', level: 1, need, lot: 1, max: 0 } }));
        e.trade_jobs.recipes.push(...far);
        e.skills.ranged = { xp: 9e5, level: 45, frac: 0 };
        e.equipment = { ...e.equipment, weapon: 'oak_crossbow' };
        e.hunt_settings.role = 'ranger';
      } });
      if (!up || !(await wait(page, () => !!document.querySelector('.hi-row .hi-sup'), null, 9000))) fails.push('WK-17 no action bar');
      else {
        await page.click('.hi-sup[data-kind="ammo"]'); await page.click('.is-equip .is-get [data-hs-goto]');
        const read = async () => { await page.waitForTimeout(900); return page.evaluate((w) => [(document.querySelector(w + '.wk') || document.body).getAttribute('data-trade'), ...[...document.querySelectorAll(w + '.wk-job[aria-selected="true"]')].map((e) => e.getAttribute('data-id'))].join(), W); };
        await wait(page, (q) => !!document.querySelector(q), W + '.wk-job', 8000);
        const on = await read();
        await shot(page, 'work-iron-link');
        if (on !== 'woodcrafting,bolt_b3') fails.push('WK-17 "Made with Woodcrafting 31" opens Work on ' + on);
        else { await click(page, '[data-hs-act="wtrade"][data-trade="cooking"]', 300); const off = await read(); if (off !== 'cooking,meal_b0') fails.push('WK-17 Cooking pressed after the link reads ' + off);
          /* the same link after Work was closed on Party Supplies: the job it names is on the board, the panel gone */
          await click(page, '[data-hs-act="wkit"]', 400);
          const over = await page.evaluate((w) => document.querySelector(w + '.wk').classList.contains('is-tiers'), W);
          await page.click('[data-hs-close="skills-trade"]'); await page.waitForTimeout(400);
          await page.click('.hi-sup[data-kind="ammo"]'); await page.click('.is-equip .is-get [data-hs-goto]');
          const again = await read(), left = await page.evaluate((w) => document.querySelector(w + '.wk').classList.contains('is-tiers'), W);
          if (!over || again !== 'woodcrafting,bolt_b3' || left) fails.push('WK-17 the link over Party Supplies reads ' + JSON.stringify([over, again, left])); }
      }
      await ctx.close();
    }
    /* a phone's Work sheet hides what a job uses, but never a job that takes a piece of gear (2026-12-27) */
    if (runs('WK-23')) for (const viewport of [{ width: 844, height: 390 }, { width: 667, height: 375 }]) {
      const at = ' on a phone at ' + viewport.width + 'x' + viewport.height;
      const { ctx, page, errors, s, up } = await open({ viewport, touch: true, shippedFonts: true, before: reopened(), mutateEnv: masterworkJob });
      if (!up || !(await openWin(page, 'g', 'skills-trade')) || !(await wait(page, (q) => !!document.querySelector(q), W + '[data-hs-act="tjob-cat"]', 8000))) { fails.push('WK-23 the Work sheet did not open' + at); await ctx.close(); continue; }
      await page.locator(W + '[data-hs-act="tjob-cat"]', { hasText: 'Smithing' }).tap(); await page.waitForTimeout(400);
      await page.locator(W + '[data-hs-act="tjob-pick"]', { hasText: 'Masterwork' }).tap(); await page.waitForTimeout(400);
      const r = await page.evaluate((w) => { const see = (q) => { const e = document.querySelector(w + q), b = e && e.getBoundingClientRect(), o = b && b.height > 4 ? document.elementFromPoint(b.x + 8, b.y + b.height / 2) : null; return o && (o === e || e.contains(o)) ? e.textContent.trim() : null; };
        return [see('.hw-job-inputs'), see('.hw-work-go')]; }, W);
      await shot(page, 'work-phone-masterwork-' + viewport.width);
      if (!/21 Steel Bars and 1 Steel Sword/.test(r[0] || '') || r[1] !== 'Start') fails.push('WK-23 the pieces it takes and Start in sight' + at + ': ' + JSON.stringify(r));
      await page.locator(W + '.hw-work-go').tap(); await page.waitForTimeout(500);
      const sent = asked(s, 'hr_trade_job_start');
      if (sent.length !== 1 || sent[0].p_recipe !== 'finish_steel_sword_b2' || sent[0].p_count !== 1) fails.push('WK-23 Start sent ' + JSON.stringify(sent) + at);
      if (errors.length) fails.push('WK-23 console' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-24')) for (const [viewport, lang] of [[{ width: 1366, height: 768 }], [NARROW[1], 'pl-PL'], [{ width: 1040, height: 655 }, 'pt-BR']]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height + (lang ? ' ' + lang : '');
      const { ctx, page, errors, up } = await open({ viewport, shippedFonts: true, names: NAMES, each: realHero, mutateEnv: realParty, before: async (pg) => { await reopened(iron)(pg); if (lang) await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } });
      if (!up || !(await openWork(page))) { fails.push('WK-24 the Work window did not open' + at + ' ' + errors.slice(0, 3).join(' | ')); await shot(page, 'work-made-shut'); await ctx.close(); continue; }
      await click(page, '[data-hs-act="wtrade"][data-trade="smithing"]', 300);
      for (const id of ['steel_platebody', 'steel_sword', 'steel_warhammer']) {
        await click(page, '.wk-job[data-id="finish_' + id + '_b2"]', 400);
        const r = await page.evaluate((w) => { const b = document.querySelector(w + '.wk-board'), f = b.querySelector('.wk-fits'), s = b.querySelector('.wk-start').getBoundingClientRect(), v = b.getBoundingClientRect(), l = [...f.querySelectorAll('li')].pop();
          return { rows: [...f.querySelectorAll('li')].map((e) => e.innerText.replace(/\s+/g, ' ')), none: (f.querySelector('.wk-fits-none') || {}).textContent || '', scroll: b.scrollHeight - b.clientHeight, room: Math.round(s.top - l.getBoundingClientRect().bottom), start: s.bottom <= v.bottom + 1, presets: b.querySelector('.wk-presets').getClientRects().length }; }, W);
        await shot(page, 'work-made-' + id + '-' + viewport.width + (lang || ''));
        if (r.rows.length !== (id === 'steel_warhammer' ? 1 : 2) || r.none || !r.start || r.presets || r.room < 4) fails.push('WK-24 ' + id + at + ' reads ' + JSON.stringify(r));
        if (!lang && r.rows.join(' / ') !== MADE_READS[id]) fails.push('WK-24 ' + id + ' reads ' + r.rows.join(' / '));
      }
      if (!lang) {
        await click(page, '.wk-fits [data-hs-act="pair"]', 500);
        const pair = await page.evaluate(() => [...document.querySelectorAll('.pv-over .pv-head b')].map((e) => e.textContent).join());
        if (pair !== 'Steel Warhammer,Masterwork Steel Warhammer') fails.push('WK-24 Compare opens ' + JSON.stringify(pair));
        await shot(page, 'work-made-pair');
      }
      if (errors.length) fails.push('WK-24 console' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    /* the same party in better armor: nobody gains, said before Start; ranks bought on a lower tier wait for a re-seat, and the row says so; four mages can't wear it */
    if (runs('WK-24')) for (const [what, wear, want] of [['better armor', (e, slot) => { e.equipment.body = slot < 2 ? 'mithril_platebody' : e.equipment.body; }, ['No Upgrades', 2, false]],
      ['Tempering a tier lower', (e, slot) => { if (slot === 1) e.temper_steps.body.seated_tier = 1; }, ['', 2, true]], ['mages', (e) => { e.equipment = { ...P7.read.members[2].state.equipment }; }, ['No Eligible Heroes', 0, false]]]) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, names: NAMES, each: (e, slot) => { realHero(e, slot); wear(e, slot); }, mutateEnv: realParty, before: reopened(iron) });
      if (!up || !(await openWork(page))) { fails.push('WK-24 the Work window did not open for ' + what); await ctx.close(); continue; }
      await click(page, '[data-hs-act="wtrade"][data-trade="smithing"]', 300);
      await click(page, '.wk-job[data-id="finish_steel_platebody_b2"]', 400);
      const r = await page.evaluate((w) => { const f = document.querySelector(w + '.wk-fits'); return [(f.querySelector('.wk-fits-none') || {}).textContent || '', f.querySelectorAll('li').length, /Temper\w* 3 \/ 5, inactive/.test(f.innerText)]; }, W);
      await shot(page, 'work-made-' + what.replace(/ /g, '-').toLowerCase());
      if (r.join() !== want.join()) fails.push('WK-24 ' + what + ' reads ' + JSON.stringify(r) + ', want ' + JSON.stringify(want));
      await ctx.close();
    }
    if (runs('WK-20')) {
      const { ctx, page, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: (e) => { account(e); const r = e.trade_jobs.recipes[0]; r.order = order(432, 432, 12, 432, { shrimp: 432 }, e.now, 30); } });
      s.answer = { hr_trade_order_quote: (b) => ({ ok: true, at: s.env.now, recipe: b.p_recipe, order: order(b.p_amount, b.p_amount, 12, 432, { shrimp: b.p_amount }, s.env.now, 30) }) };
      if (!up || !(await openWork(page))) fails.push('WK-20 the Work window did not open');
      else {
        await page.waitForTimeout(400);
        await page.fill(W + '.wk-num', '100');
        await page.press(W + '.wk-num', 'Enter');
        await page.waitForTimeout(900);
        const sent = asked(s, 'hr_trade_order_quote').map((b) => b.p_amount), box = await page.$eval(W + '.wk-num', (e) => [e.value, e.ownerDocument.activeElement === e].join());
        if (!sent.length || sent.some((n) => n !== 96) || box !== '96,true') fails.push('WK-20 100 typed on lots of 12 asked ' + JSON.stringify(sent) + ' and the box reads ' + box);
      }
      await ctx.close();
    }
    if (runs('WK-13')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, shippedFonts: true, mutateEnv: (e) => {
        account(e);
        const r = e.trade_jobs.recipes, shut = r.find((x) => x.id === 'meal_b1');
        e.trade_jobs.recipes = Array.from({ length: 14 }, (_, i) => ({ ...shut, id: 'meal_s' + i, r_level: 1, quote: null })).concat(r);
      } });
      if (!up || !(await openWork(page))) fails.push('WK-13 the Work window did not open');
      else {
        const seen = async () => { await page.waitForTimeout(400); return page.evaluate((w) => { const l = document.querySelector(w + '.wk-jobs'), e = l.querySelector('.wk-job[aria-selected="true"]'), x = e && e.getBoundingClientRect(), hit = (y) => e.contains(document.elementFromPoint(x.left + 20, y)); return { id: e && e.getAttribute('data-id'), long: l.scrollHeight > l.clientHeight + 40, seen: !!e && hit(x.top + 6) && hit(x.bottom - 6) }; }, W); };
        const first = await seen();
        if (first.id !== 'meal_b0' || !first.long || !first.seen) fails.push('WK-13 the job a trade opens on, fifteenth of its list, reads ' + JSON.stringify(first));
        await page.evaluate((w) => { const l = document.querySelector(w + '.wk-jobs'); l.scrollTop = 0; }, W);
        await click(page, '.wk-job[data-id="meal_s0"]', 100);
        const top = await seen();
        if (top.id !== 'meal_s0' || !top.seen) fails.push('WK-13 a job pressed at the top reads ' + JSON.stringify(top));
      }
      await ctx.close();
    }
    /* the server is asked for a day's worth of a job three days long, the old day and its price still in its answer */
    if (runs('WK-29')) {
      const MAX = 864, { ctx, page, s, up, errors } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: (e) => {
        account(e); e.trade_jobs.job = null; e.work_day = { cap_ms: 10 * HOUR, today_ms: 10 * HOUR, left_ms: 0, premium: false };
        e.time_blocks = { work: { at: e.now, available: true, block_ms: 2 * HOUR, price: 1300, bought: 0, per_day: 4 } };
        e.trade_jobs.recipes.find((r) => r.id === 'ore_b0').order = order(MAX, MAX, 1, MAX, {}, e.now, 300);
      } });
      s.answer = { hr_trade_order_quote: (b) => ({ ok: true, at: s.env.now, recipe: b.p_recipe, order: order(b.p_amount, b.p_amount, 1, MAX, {}, s.env.now, 300) }) };
      if (!up || !(await openWork(page))) fails.push('WK-29 the Work window did not open');
      else {
        await click(page, '.wk-tool[data-trade="mining"]', 900);
        const said = await page.$eval(W + '.wk-cw-job', (e) => e.textContent), words = await page.$eval(W.trim(), (e) => e.innerText), r = await page.evaluate(LOOK, W);
        if (said !== 'Available') fails.push('WK-29 a hero who worked its whole day reads ' + JSON.stringify(said));
        if (/Work Time|Resets|Buy |1,300/i.test(words)) fails.push('WK-29 the window still shows a daily limit: ' + JSON.stringify(words.match(/.*(Work Time|Resets|Buy |1,300).*/i)[0]));
        if (!r.start || r.amount !== '288' || r.takes !== '24h') fails.push('WK-29 a three-day job opens on ' + JSON.stringify([r.amount, r.takes, r.start]));
        await click(page, '[data-hs-act="wamt"][data-n="max"]', 400);
        await click(page, '.wk-start', 500);
        const st = asked(s, 'hr_trade_order_start').map((x) => x.p_amount).join();
        if (st !== String(MAX)) fails.push('WK-29 Max and Start sent ' + JSON.stringify(st) + ', not the whole three days');
      }
      if (errors.length) fails.push('WK-29 console: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-4')) for (const lit of [true, false]) {
      const { ctx, page, s, up, errors } = await open({ viewport: lit ? { width: 1366, height: 768 } : { width: 1920, height: 1080 }, before: iron, mutateEnv: (e) => {
        account(e, { lit });
        /* a recipe whose Level is reached and whose workstation is not: Smithing 24 on the Rustic Forge */
        if (lit) e.trade_jobs.recipes.push({ id: 'bar_b2', name: 'Smelt Steel Bars', trade: 'smithing', kind: 'bar', band: 2, face: 'steel_bar', r_level: 21, inputs: { iron_ore: 2 }, quote: { ok: false, error: 'bench_locked', trade: 'smithing', tier: 1, need: 2, price: 150000 } });
        Object.assign(e, { skill_inputs: { from: ['bag', 'storage'] }, bank: { iron_bar: 60, oak_plank: 45, wolf_pelt: 100 } });
        e.inventory.wolf_pelt = 20;
      } });
      if (!up || !(await openWork(page))) { fails.push('WK-4 the Work window did not open'); await ctx.close(); continue; }
      s.answer = { hr_bench_buy_shown: (b) => { s.env.state.gold -= b.p_price; s.env.state.gold_v += 1; s.env.trade_jobs.work = JSON.parse(JSON.stringify(WORK)); s.env.trade_jobs.work.benches[1].tier = 2; s.env.trade_jobs.work.tool.wears_from = 15; s.env.trade_jobs.work.benches[1].next = { tier: 3, opens: 41, price: 530000, pace_pm: 1100, open: true, goods: { steel_bar: 110 }, recipes: 4, usable: 0, band: 4 }; delete s.env.trade_jobs.work.benches[1].later; return Object.assign({ ok: true, charged: { gold: b.p_price } }, s.next()); } };
      await click(page, '[data-hs-act="wtiers"]', 400);
      const tiers = await page.$$eval(W + '.wk-bench[data-trade]', (rows) => rows.map((r) => r.getAttribute('data-trade') + ':' + Array.from(r.querySelectorAll('.wk-tc')).map((c) => (c.classList.contains('is-own') ? '*' : '') + (c.querySelector('button') ? '!' : '') + c.querySelector('.wk-tc-state').textContent).join(',')));
      await shot(page, 'work-iron-tiers-' + (lit ? 'lit' : 'dark'));
      if (lit) {
        if (tiers.join('|') !== 'cooking:*Owned,!Cooking 21 150,000 gp,Cooking 41,Cooking 61,Cooking 81|smithing:*Owned,!150,000 gp,Smithing 41 530,000 gp,Smithing 61,Smithing 81|woodcrafting:*Owned,Woodcrafting 21 150,000 gp,Woodcrafting 41,Woodcrafting 61|runecutting:*Owned,Runecutting 21 150,000 gp,Runecutting 41') fails.push('WK-4 the tiers read ' + tiers.join('|'));
        await click(page, '[data-hs-act="wtier"][data-trade="smithing"]', 300);
        /* its materials: Required, Owned over the bag and Storage, Missing; one short holds the yes and says which, the next envelope frees it */
        const table = () => page.$eval(W + '.wk-tiers-ask', (e) => { const y = e.querySelector('[data-hs-act="confirm-yes"]'); return Array.from(e.querySelectorAll('tr')).slice(1).map((x) => Array.from(x.children).map((c) => c.textContent).join('|')).join(' / ') + ' ' + (!y ? 'no question' : y.disabled ? y.getAttribute('data-off-why') : 'on'); });
        const short = await table();
        if (short !== 'Gold|150,000|400,000|0 / Iron Bars|60|60|0 / Oak Planks|30|45|0 / Wolf Pelts|150|120|30 Needs 150 Wolf Pelts, have 120') fails.push('WK-4 a tier 30 Wolf Pelts short reads ' + short);
        await shot(page, 'work-iron-tier-short');
        s.env.bank.wolf_pelt = 130;
        await pushEnvelope(page, s);
        const full = await table();
        if (full !== 'Gold|150,000|400,000|0 / Iron Bars|60|60|0 / Oak Planks|30|45|0 / Wolf Pelts|150|150|0 on') fails.push('WK-4 a tier with every material reads ' + full);
        /* the next tier under its Level: its materials can be read, its yes is off */
        await click(page, '[data-hs-act="wtier"][data-trade="cooking"]', 300);
        const low = await table();
        if (low !== 'Gold|150,000|400,000|0 / Iron Bars|45|60|0 / Silk Thread|120|0|120 Requires Cooking Level 21') fails.push('WK-4 a tier under its Level reads ' + low);
        await click(page, '[data-hs-act="wtier"][data-trade="smithing"]', 300);
        const ask = await page.$eval(W + '.wk-tiers-ask .hw-confirm-q', (e) => e.textContent);
        if (ask !== 'Upgrade to the Sturdy Forge for 150,000 gp and these materials?' || asked(s, 'hr_bench_buy_shown').length) fails.push('WK-4 Buy asked ' + JSON.stringify(ask) + ' and sent ' + asked(s, 'hr_bench_buy_shown').length);
        await shot(page, 'work-iron-tier-ask');
        await click(page, '[data-hs-act="confirm-no"]', 300);
        if (asked(s, 'hr_bench_buy_shown').length) fails.push('WK-4 Cancel bought it');
        await click(page, '[data-hs-act="wtier"][data-trade="smithing"]', 300);
        await click(page, '[data-hs-act="confirm-yes"]', 300);
        await wait(page, (w) => /bought/.test(document.querySelector(w + '.wk-said').textContent), W, 4000);
        /* the cards are drawn from the envelope that follows the answer's line */
        await wait(page, (w) => document.querySelectorAll(w + '.wk-bench[data-trade="smithing"] .wk-tc.is-own').length === 2, W, 4000);
        const b = asked(s, 'hr_bench_buy_shown'), after = await page.$$eval(W + '.wk-bench[data-trade="smithing"] .wk-tc', (cs) => cs.map((c) => (c.classList.contains('is-own') ? '*' : '') + c.querySelector('.wk-tc-state').textContent).join(','));
        if (b.length !== 1 || b[0].p_trade !== 'smithing' || b[0].p_tier !== 2 || b[0].p_price !== 150000 || !b[0].p_goods || !Object.keys(b[0].p_goods).length) fails.push('WK-4 the yes sent ' + JSON.stringify(b));
        if (after !== '*Owned,*Owned,530,000 gp,Smithing 61,Smithing 81') fails.push('WK-4 after the purchase the Forge reads ' + after);
        /* a tier whose recipes wait for a hunting ground says so on its card, and its question names the ground (1800-tools-wear-from.sql) */
        const now = await page.$$eval(W + '.wk-tc-now', (es) => es.map((e) => e.textContent + (e.scrollWidth > e.clientWidth + 1 ? ' cut' : '')).join('|'));
        await click(page, '[data-hs-act="wtier"][data-trade="smithing"]', 300);
        const why = await page.$eval(W + '.wk-tiers-ask', (e) => { const p = e.querySelector('.wk-now'); return p ? p.textContent : 'nothing'; });
        if (now !== 'Recipes usable now: 0 of 4' || why !== 'Recipes usable now: 0 of 4 · Hunt The Pyre Field first') fails.push('WK-4 a tier with no recipe usable yet reads ' + JSON.stringify([now, why]));
        await shot(page, 'work-iron-tier-usable');
        /* a new company's tools have no wear to count down */
        await click(page, '[data-hs-act="confirm-no"]', 200);
        await click(page, '[data-hs-act="wtiers-close"]', 200);
        await click(page, '.wk-tool[data-trade="smithing"]', 500);
        const gate = await page.$eval(W + '.wk-prog-next', (e) => e.innerText.replace(/\s+/g, ' ').trim());
        if (gate !== 'Next Unlock Steel Bars Requires Sturdy Forge') fails.push('WK-4 a recipe that waits for its workstation reads ' + JSON.stringify(gate));
        await click(page, '.wk-tool[data-trade="fishing"]', 500);
        const safe = await page.$eval(W + '.wk-in.is-tool small', (e) => e.textContent);
        if (safe !== 'Unbreakable until hero Level 15') fails.push('WK-4 a new company\'s rod reads ' + JSON.stringify(safe));
        /* what happens from that Level on, on hover of the board's tool; an order says nothing of a tool no start takes */
        const tips = await page.$eval(W + '.wk-in.is-tool [title]', (e) => e.title).catch(() => null), made = 'From hero Level 15, this tool breaks after 15h of work. The next job then takes a new one from Storage or buys one for about 4,850 gp.';   // the rod in hand is a crafted one
        if (tips !== made) fails.push('WK-4 a new company\'s rod says on hover ' + JSON.stringify(tips));
        await click(page, '.wk-tool[data-trade="cooking"]', 500);
        const tool = await page.$eval(W + '.wk-order [data-f="tool"]', (e) => (e.hidden ? null : e.textContent));
        if (tool !== null) fails.push('WK-4 a new company\'s order has a Tool row: ' + JSON.stringify(tool));
        await shot(page, 'work-iron-tool-new');
        await shot(page, 'work-iron-tier-bought');
      } else if (tiers.some((t) => /!|gp/.test(t)) || tiers.length !== 4) fails.push('WK-4 dark benches offer a tier: ' + tiers.join('|'));
      if (errors.length) fails.push('WK-4 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-5')) {
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, mutateEnv: account });
      if (!up || !(await openWin(page, 'g', 'skills-trade'))) fails.push('WK-5 the live Work window did not open');
      else {
        await page.waitForTimeout(500);
        const live = await page.evaluate((w) => ({ iron: !!document.querySelector(w + '.wk-rack'), jobs: !!document.querySelector(w + '.hw-jobs'),
          asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /iron-work|work-iron|assets\/ui\/iron\/work/.test(u)) }), W);
        if (live.iron || !live.jobs || live.asked.length) fails.push('WK-5 the switch off drew ' + JSON.stringify(live));
      }
      await ctx.close();
    }
    if (runs('WK-15')) {
      const { ctx, page, s, up } = await open({ viewport: { width: 1920, height: 1080 }, before: iron, mutateEnv: (e) => { account(e); e.hero_slots = [0, 1, 2]; e.account = { ...e.account, max_concurrent: 4 }; },
        each: (e, slot) => { e.trade_jobs = JSON.parse(JSON.stringify(e.trade_jobs)); if (slot === 2) e.trade_jobs.job = { id: 'j2', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', count: 200, amount: 200, fee: 0, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 2 * HOUR).toISOString(), due: false, landed: { tries: 0, made: 0 } }; } });
      const crew = (n) => W + '[data-hs-act="whero"][data-slot="' + n + '"]';
      if (!up || !(await openWork(page)) || !(await wait(page, (q) => !!document.querySelector(q), crew(2), 8000))) fails.push('WK-15 the Work window did not open on three heroes');
      else {
        const board = () => page.evaluate((w) => [document.querySelector(w + '.wk-tool[aria-selected="true"]').dataset.trade, document.querySelector(w + '.wk-job[aria-selected="true"]').dataset.id].join(), W);
        await click(page, '[data-hs-act="wtrade"][data-trade="smithing"]');
        await click(page, '[data-hs-act="wjob"][data-id="bar_b0"]');
        await page.click(crew(1)); await page.waitForTimeout(400);
        const next = await board();
        await click(page, '.wk-start', 500);
        const st = asked(s, 'hr_trade_order_start');
        await page.click(crew(2)); await page.waitForTimeout(400);
        const busy = await board();
        if (next !== 'smithing,bar_b0' || st.length !== 1 || st[0].p_slot !== 1 || st[0].p_recipe !== 'bar_b0' || busy !== 'cooking,meal_b0') fails.push('WK-15 the job for the next hero reads ' + JSON.stringify([next, st, busy]));
      }
      await ctx.close();
    }
    if (runs('WK-14')) for (const [viewport, lang] of [[{ width: 1366, height: 768 }], [{ width: 1920, height: 1080 }], [{ width: 1024, height: 768 }, 'pl-PL']]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height + (lang ? ' ' + lang : ''), job = (e, due) => { e.trade_jobs.job = { id: 'j1', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', count: 200, amount: 200, fee: 0, started_at: e.now, ends_at: new Date(Date.parse(e.now) + (due ? 0 : 69 * 60000)).toISOString(), due, landed: { tries: 0, made: 0 } }; };
      const { ctx, page, s, up, errors } = await open({ viewport, before: async (pg) => { await iron(pg); if (lang) await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, shippedFonts: true, mutateEnv: (e) => { account(e); e.job_then = { train: 'melee', last: null }; job(e, false); } });
      s.answer = { hr_trade_job_end: () => { s.env.trade_jobs.job = null; return Object.assign({ ok: true }, s.next()); } };
      if (!up || !(await openWork(page))) { fails.push('WK-14 the Work window did not open' + at); await ctx.close(); continue; }
      await click(page, '[data-hs-act="wtrade"][data-trade="mining"]', 500);
      const row = () => page.$eval(W + '.wk-board', (b) => {
        const q = (x) => b.querySelector(x), v = b.getBoundingClientRect(), shown = (e) => !!e && e.getClientRects().length > 0;
        const parts = [...b.querySelectorAll('.wk-busy > *, .wk-busy-end, .wk-chk, .wk-train-skills > button, .wk-train-note, .wk-why, .wk-start')].filter((e) => shown(e) && e.textContent.trim()), hit = [];
        for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const x = parts[i].getBoundingClientRect(), y = parts[j].getBoundingClientRect(); if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) hit.push(parts[i].textContent + ' / ' + parts[j].textContent); }
        return { job: b.getAttribute('data-id'), busy: shown(q('.wk-busy')) ? [...q('.wk-busy').children, q('.wk-busy-end')].map((e) => e.textContent).join('|') : null, why: shown(q('.wk-why')) ? q('.wk-why').textContent : null, start: shown(q('.wk-start')) && !q('.wk-start').disabled, hit,
          out: parts.filter((e) => { const x = e.getBoundingClientRect(); return x.right > v.right + 1 || x.bottom > v.bottom + 1 || x.left < v.left - 1; }).map((e) => e.textContent), worth: (() => { const e = q('.wk-order [data-f="worth"]').getBoundingClientRect(), d = q('.wk-do').getBoundingClientRect(); return e.bottom - d.top; })(), scroll: b.scrollHeight - b.clientHeight, ask: shown(q('.wk-busy-ask')) ? q('.wk-busy-ask').textContent : null };
      });
      const r = await row();
      await shot(page, 'work-iron-busy-' + viewport.width);
      if (r.job !== 'ore_b0' || !r.busy || r.why !== null || r.start || r.hit.length || r.out.length || (!lang && !/^At Work\|Cooked Shrimp\|1h [89]m left\|Stop Current Job$/.test(r.busy))) fails.push('WK-14 the order beside a running job' + at + ' reads ' + JSON.stringify(r));
      await click(page, '.wk-busy-end', 300).catch(() => {});
      const ends = () => asked(s, 'hr_trade_job_end'), a = await row();
      await shot(page, 'work-iron-busy-ask-' + viewport.width);
      if (ends().length || !a.ask || (!lang && !/^Stop making Cooked Shrimp\?/.test(a.ask))) fails.push('WK-14 Stop Current Job' + at + ' sent ' + ends().length + ' and asked ' + JSON.stringify(a.ask));
      await click(page, '.wk-busy-ask [data-hs-act="confirm-yes"]', 700).catch(() => {});
      const after = await row();
      if (ends().length !== 1 || ends()[0].p_early !== true || after.job !== 'ore_b0' || after.busy !== null || after.ask !== null || !after.start) fails.push('WK-14 the yes' + at + ' sent ' + JSON.stringify(ends()) + ' and left ' + JSON.stringify(after));
      /* A FINISHED JOB IS COLLECTED BY ITSELF (town-poll.js settleDoneJob, 2026-12-25): no Collect to find, the goods land and the order is free */
      job(s.env, true); await pushEnvelope(page, s); await page.waitForTimeout(700);
      const due = await row();
      if (ends().length !== 2 || ends()[1].p_early !== false || due.busy !== null || !due.start) fails.push('WK-14 a finished job' + at + ' sent ' + JSON.stringify(ends()) + ' and reads ' + JSON.stringify(due));
      if (errors.length) fails.push('WK-14 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-27')) for (const [viewport, lang] of [[{ width: 1366, height: 768 }], [{ width: 1024, height: 768 }, 'pl-PL'], [{ width: 955, height: 936 }, 'pt-BR'], [{ width: 1024, height: 600 }, 'pl-PL']]) {   // the last: the queue's line stands under the fold
      const at = ' at ' + viewport.width + 'x' + viewport.height + (lang ? ' ' + lang : ''), busy = (e) => { account(e); e.job_then = { train: null, last: null }; e.job_queue = { max: 3, jobs: [], last: null };
        e.trade_jobs.job = { id: 'j1', recipe: 'ore_b0', name: 'Mine Copper Ore', face: 'copper_ore', trade: 'mining', count: 200, amount: 200, fee: 0, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 69 * 60000).toISOString(), due: false, landed: { tries: 0, made: 0 } }; };
      const { ctx, page, s, up, errors } = await open({ viewport, before: async (pg) => { await iron(pg); if (lang) await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, shippedFonts: true, mutateEnv: busy });
      let n = 0;
      s.answer = { hr_job_queue_add: (b) => { s.env.job_queue.jobs.push({ id: 'q' + (++n), recipe: b.p_recipe, amount: b.p_amount }); return Object.assign({ ok: true }, s.next()); },
        hr_job_queue_drop: (b) => { s.env.job_queue.jobs = s.env.job_queue.jobs.filter((j) => j.id !== b.p_id); return Object.assign({ ok: true }, s.next()); } };
      if (!up || !(await openWork(page))) { fails.push('WK-27 the Work window did not open' + at); await ctx.close(); continue; }
      await click(page, '[data-hs-act="wtrade"][data-trade="cooking"]', 500);
      const read = () => page.$eval(W + '.wk-board', (b) => {
        const q = (x) => b.querySelector(x), shown = (e) => !!e && e.getClientRects().length > 0, v = b.getBoundingClientRect(), hit = [];
        const parts = [...b.querySelectorAll('.wk-busy > *, .wk-busy-end, .wk-q-add, .wk-q-l, .wk-q-jobs > li, .wk-q-off, .wk-chk')].filter((e) => shown(e) && e.textContent.trim());
        for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const x = parts[i].getBoundingClientRect(), y = parts[j].getBoundingClientRect(); if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) hit.push(parts[i].textContent + ' / ' + parts[j].textContent); }
        return { add: shown(q('.wk-q-add')) ? (q('.wk-q-add').disabled ? 'off' : 'on') : null, line: shown(q('.wk-q')) ? q('.wk-q-l').textContent : null, jobs: [...b.querySelectorAll('.wk-q-jobs > li > b')].map((e) => e.textContent).join(', '), lost: shown(q('.wk-q-off')) ? q('.wk-q-off').textContent : '', hit,
          out: parts.filter((e) => { const x = e.getBoundingClientRect(); return x.right > v.right + 1 || x.left < v.left - 1; }).map((e) => e.textContent), seen: [...b.querySelectorAll('.wk-q-jobs > li')].filter((e) => { const x = e.getBoundingClientRect(); return x.top >= v.top - 1 && x.bottom <= v.bottom + 1; }).length, amount: Number(q('.wk-num').value.replace(/\D/g, '')) };
      });
      const none = await read();
      if (none.add !== 'on' || none.line !== null) fails.push('WK-27 a hero at work with an empty queue' + at + ' reads ' + JSON.stringify(none));
      await click(page, '.wk-q-add', 600);
      const sent = asked(s, 'hr_job_queue_add'), one = await read();
      if (sent.length !== 1 || sent[0].p_recipe !== 'meal_b0' || sent[0].p_amount !== none.amount || asked(s, 'hr_trade_order_start').length) fails.push('WK-27 Add to Queue' + at + ' sent ' + JSON.stringify(sent) + ' for ' + none.amount);
      if (!one.jobs || (!lang && (one.line !== 'Work Queue 1/3' || one.jobs !== none.amount + ' Cooked Shrimp'))) fails.push('WK-27 the lined-up job' + at + ' reads ' + JSON.stringify(one));
      await click(page, '.wk-q-add', 600); await click(page, '.wk-q-add', 600);
      const full = await read();
      await shot(page, 'work-iron-queue-' + viewport.width);
      if (full.add !== 'off' || full.jobs.split(', ').length !== 3 || full.seen !== 3 || full.hit.length || full.out.length) fails.push('WK-27 a full queue' + at + ' reads ' + JSON.stringify(full));
      await click(page, '.wk-q-jobs > li:nth-child(2) .wk-q-x', 600);
      const off = asked(s, 'hr_job_queue_drop'), two = await read();
      if (off.length !== 1 || off[0].p_id !== 'q2' || two.jobs.split(', ').length !== 2 || two.add !== 'on') fails.push('WK-27 the second job\'s x' + at + ' sent ' + JSON.stringify(off) + ' and left ' + JSON.stringify(two));
      s.env.job_queue = { max: 3, jobs: [], last: { state: 'waited', why: 'none', at: s.env.now, skipped: [{ recipe: 'meal_b0', amount: 300, why: 'short_inputs' }] } };
      await pushEnvelope(page, s); await page.waitForTimeout(500);
      const lost = await read();
      await shot(page, 'work-iron-queue-missed-' + viewport.width);
      if (!lost.lost || lost.hit.length || lost.out.length || (!lang && !/^300 Cooked Shrimp not started: Missing Materials$/.test(lost.lost))) fails.push('WK-27 a job that could not start' + at + ' reads ' + JSON.stringify(lost));
      /* a job the server lists no more (a Pickaxe queued before tools were switched off, 2027-01-02): said too, by its name */
      s.env.job_queue = { max: 3, jobs: [], last: { state: 'waited', why: 'none', at: s.env.now, skipped: [{ recipe: 'tool_pick_b1', amount: 5, why: 'gone' }] } };
      await pushEnvelope(page, s); await page.waitForTimeout(500);
      const gone = await read();
      if (!gone.lost || gone.hit.length || gone.out.length || (!lang && !/^5 Pickaxes? not started: No longer available$/.test(gone.lost))) fails.push('WK-27 a queued job the server lists no more' + at + ' reads ' + JSON.stringify(gone));
      delete s.env.job_queue; await pushEnvelope(page, s); await page.waitForTimeout(500);
      const old = await read();
      if (old.add !== null || old.line !== null) fails.push('WK-27 a server without the queue' + at + ' reads ' + JSON.stringify(old));
      if (errors.length) fails.push('WK-27 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-7')) {
      const jt = (e, level) => { account(e); e.state.level_xp = charXpForLevel(level); e.job_then = { train: null, last: null }; e.role = { id: 'healer', weapon: 'apprentice_wand' }; };   // a healer's first pick is Magic (town review)
      const { ctx, page, s, up, errors } = await open({ viewport: { width: 1920, height: 1080 }, before: iron, mutateEnv: (e) => jt(e, 31) });
      s.answer = {
        hr_job_then_set: (b) => { s.env.job_then = { train: b.p_skill, last: null }; return Object.assign({ ok: true, skill: b.p_skill }, s.next()); },
        hr_trade_order_start: (b) => { s.env.trade_jobs.job = { id: 'j1', recipe: b.p_recipe, name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', count: b.p_amount, amount: b.p_amount, fee: 0, started_at: s.env.now, ends_at: new Date(Date.parse(s.env.now) + b.p_amount * 30000).toISOString(), due: false, landed: { tries: 0, made: 0 } }; return Object.assign({ ok: true }, s.next()); },
      };
      const sw = () => page.$eval(W + '.wk-train', (b) => ({ shown: !b.hidden && b.getBoundingClientRect().height > 4, on: b.querySelector('.wk-chk').getAttribute('aria-checked'), label: b.querySelector('.wk-chk').textContent,
        skills: b.querySelector('.wk-train-skills').hidden ? null : Array.from(b.querySelectorAll('.wk-train-skills button')).map((x) => (x.getAttribute('aria-pressed') === 'true' ? '*' : '') + x.textContent).join(','),
        note: b.querySelector('.wk-train-note').hidden ? '' : b.querySelector('.wk-train-note').textContent }));
      const sent = () => asked(s, 'hr_job_then_set').map((b) => b.p_skill);
      if (!up || !(await openWork(page))) fails.push('WK-7 the Work window did not open'); else {
        await page.waitForTimeout(300);
        const off = await sw();
        if (!off.shown || off.on !== 'false' || off.skills !== null || off.label !== 'Train After This Job' || off.note) fails.push('WK-7 the switch off reads ' + JSON.stringify(off));
        await page.hover(W + '.wk-chk'); await page.waitForTimeout(300);
        const tip = await page.evaluate(() => { const e = document.querySelector('.ik-tip'); return e ? e.textContent : ''; });
        if (!/None/.test(tip) || !/After the job/.test(tip)) fails.push('WK-7 the tip reads ' + JSON.stringify(tip));
        await click(page, '.wk-chk', 500);
        const on = await sw();
        if (sent().join() !== 'magic' || on.on !== 'true' || on.skills !== 'Melee,Ranged,*Magic,Defense') fails.push('WK-7 the first press sent ' + JSON.stringify(sent()) + ' and reads ' + JSON.stringify(on));
        await click(page, '.wk-train-skills [data-skill="ranged"]', 500);
        await click(page, '.wk-chk', 500);
        const back = await sw();
        if (sent().join() !== 'magic,ranged,' || back.on !== 'false' || back.skills !== null) fails.push('WK-7 a skill then off sent ' + JSON.stringify(sent()) + ' and reads ' + JSON.stringify(back));
        await click(page, '.wk-chk', 500);
        if (sent()[3] !== 'ranged') fails.push('WK-7 on again sent ' + JSON.stringify(sent()));
        await shot(page, 'work-iron-train-on');
        await click(page, '.wk-start', 500);
        await wait(page, (w) => !!document.querySelector(w + '.wk-run:not([hidden])'), W, 4000);
        const then = await page.$eval(W + '.wk-run [data-f="after"]', (r) => (r.hidden ? null : r.lastElementChild.textContent));
        if (then !== 'Trains Ranged') fails.push('WK-7 the running job\'s Then reads ' + JSON.stringify(then));
        await shot(page, 'work-iron-train-running');
      }
      if (errors.length) fails.push('WK-7 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
      const low = await open({ viewport: { width: 1920, height: 1080 }, before: iron, mutateEnv: (e) => jt(e, 5) });
      if (!low.up || !(await openWork(low.page))) fails.push('WK-7 the Work window did not open at Level 5'); else {
        await low.page.waitForTimeout(300);
        if (await low.page.$eval(W + '.wk-train', (b) => b.getClientRects().length > 0)) fails.push('WK-7 at Level 5 the switch is drawn with nothing to choose');
      }
      await low.ctx.close();
      const old = await open({ viewport: { width: 1920, height: 1080 }, before: iron, mutateEnv: account });
      if (!old.up || !(await openWork(old.page))) fails.push('WK-7 the Work window did not open without the section'); else {
        await old.page.waitForTimeout(300);
        if (!(await old.page.$eval(W + '.wk-train', (b) => b.hidden))) fails.push('WK-7 a server without job_then draws the switch');
      }
      await old.ctx.close();
    }
    if (runs('WK-8')) for (const viewport of [{ width: 1366, height: 768 }, { width: SLIM.width, height: 800 }]) {
      const { ctx, page, s, up, errors } = await open({ viewport, before: iron, shippedFonts: true, mutateEnv: trains });
      if (!up || !(await openWork(page))) fails.push('WK-8 the Work window did not open'); else {
        await page.waitForTimeout(500);
        const r = await page.evaluate((w) => { const box = (q) => { const e = document.querySelector(q); return e ? e.getBoundingClientRect() : null; }, win = box(w.trim()), strip = box('.ht-bar.is-iron'), board = document.querySelector(w + '.wk-board');
          return { foot: Math.round(win.bottom), top: Math.round(win.top), strip: strip && strip.height ? Math.round(strip.bottom) : null, board: board.clientHeight, more: board.scrollHeight - board.clientHeight, rows: +(document.querySelector(w + '.wk-jobs').clientHeight / document.querySelector(w + '.wk-jobs > li').offsetHeight).toFixed(1), wide: document.querySelector(w + '.wk').closest('.hs-win-body').clientWidth > 910, amount: document.querySelector(w + '.wk-amt-l').offsetWidth > 0 }; }, W);   // amount: the row's word, which only half a screen drops
        await shot(page, 'work-iron-while-training-' + viewport.width);
        if (r.strip === null || r.top < r.strip || r.foot > viewport.height || r.board < 260 || r.more > 2 || r.rows < 2.7 || !r.wide || (viewport.width === SLIM.width && !r.amount)) fails.push('WK-8 while the hero trains at ' + viewport.width + ' the window stands ' + JSON.stringify(r));
        /* the reason over Start has the press that ends it, as the Tower's door has (Tyler, 2026-12-27) */
        const free = () => page.$eval(W + '.wk-why', (e) => [e.querySelector('span').innerText, e.querySelector('.wk-free').getClientRects().length ? e.querySelector('.wk-free').innerText : ''].join('|')), said = await free(), asked = s.calls.length;
        if (said !== 'Not available while training|Stop Training') fails.push('WK-8 over Start at ' + viewport.width + ' it reads ' + said);
        await page.click(W + '.wk-free', { timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300);
        if (!s.calls.slice(asked).some((c) => c.name === 'hr_hunt_leave')) fails.push('WK-8 Stop Training asks the server for nothing');
      }
      if (errors.length) fails.push('WK-8 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-9')) for (const [code, viewport] of [['pt-BR', { width: 1366, height: 768 }], ['pl-PL', { width: 1366, height: 768 }], ['pt-BR', { width: 1240, height: 768 }], ['pt-BR', SLIM], ['pl-PL', SLIM]]) {
      const { ctx, page, up } = await open({ viewport, shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript((c) => localStorage.setItem('hr.lang', c + '@1'), code); }, mutateEnv: (e) => { account(e); e.name = 'Bartholomew Ashgrove'; } });
      const say = (what) => fails.push('WK-9 in ' + code + ' at ' + viewport.width + ' ' + what);
      if (!up || !(await openWork(page))) say('the Work window did not open'); else {
        await page.waitForTimeout(300);
        const at = await page.evaluate((w) => { const root = document.querySelector(w + '.wk'), pic = (e) => (/work\/([^"')]+)/.exec(getComputedStyle(e).backgroundImage) || [])[1];
          return { trade: root.querySelector('.wk-tool[aria-selected="true"] ').innerText, station: pic(root.querySelector('.wk-station')), cut: Array.from(root.querySelectorAll('.wk-order .wk-facts .ik-row, .wk-facts .ik-row')).filter((e) => e.offsetParent).map((e) => e.lastElementChild).filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) }; }, W);
        if (/Cooking/.test(at.trade)) say('the window is still in English');
        if (at.station !== 'kitchen-1.png') say('the workstation\'s picture is ' + at.station);
        if (at.cut.length) say('a value is cut: ' + at.cut.join(' | '));
        if (!(await page.$eval(W + '.wk-st-name', (e) => e.offsetWidth))) say('the board is squeezed as on half a screen: no workstation named');
        /* T146: the foot's presses whole inside the window, and the XP row's Level whole */
        const foot = await page.evaluate((w) => { const root = document.querySelector(w + '.wk'), win = root.getBoundingClientRect(), x = root.querySelector('.wk-facts [data-f="xp"] > b');
          return { out: [...root.querySelectorAll('.wk-foot > *')].some((e) => e.getClientRects().length && (e.getBoundingClientRect().right > win.right + 1 || e.scrollWidth > e.clientWidth + 1)), xp: !!x && x.scrollWidth > x.clientWidth + 1 }; }, W);
        if (foot.out) say('a press in the foot runs past the window');
        if (foot.xp) say('the Level under XP is cut');
        const crew = await page.evaluate((w) => { const c = document.querySelector(w + '.wk-cw'), n = c.querySelector('.wk-cw-name'), l = c.querySelector('.wk-cw-left'), one = n.offsetHeight, tall = c.offsetHeight; l.textContent = '9h 57m';
          const r = { name: n.textContent, one, grew: c.offsetHeight - tall, cut: Math.max(n.scrollWidth - n.clientWidth, l.getBoundingClientRect().right - c.getBoundingClientRect().right) }; l.textContent = ''; return r; }, W);
        if (crew.name !== 'Bartholomew Ashgrove' || crew.one > 22 || crew.grew || crew.cut > 1) say('the crew card names ' + JSON.stringify(crew));
        /* a job that brings a Level says from which to which, whole */
        const rise = await page.evaluate((w) => { const f = [...document.querySelectorAll(w + '.wk-facts')].find((e) => e.offsetParent), b = [...f.querySelectorAll('.ik-row')].filter((e) => e.offsetParent).slice(0, 2).map((e) => e.lastElementChild), was = b.map((e) => e.innerHTML);
          b[0].textContent = 'N\u00f3\u017c Kuchenny, 11 h 57 min pracy do zu\u017cycia'; b[1].textContent = '1 213 140 Obr\u00f3bka drewna Z Poziomu 112 na 117';
          const cut = Math.max(...b.map((e) => Math.round(Math.max(e.scrollWidth - e.clientWidth, e.getBoundingClientRect().right - f.getBoundingClientRect().right)))); b.forEach((e, k) => { e.innerHTML = was[k]; }); return cut; }, W);
        if (rise > 1) say('a Level gain is cut by ' + rise + ' px');
        await shot(page, 'work-iron-' + code + '-' + viewport.width);
        await click(page, '[data-hs-act="wtiers"]', 500);
        const tiers = await page.$$eval(W + '.wk-tc-art', (l) => l.map((e) => (/work\/([^"')]+)/.exec(getComputedStyle(e).backgroundImage) || [])[1]));
        if (!tiers.includes('forge-1.png') || !tiers.includes('library-1.png') || !tiers.includes('workshop-1.png')) say('the workstations\' pictures are ' + tiers.join());
      }
      await ctx.close();
    }
    if (runs('WK-10')) {
      const { ctx, page, up } = await open({ viewport: NARROW[0], shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript(() => localStorage.setItem('hr.lang', 'pl-PL@1')); }, mutateEnv: (e) => { account(e); e.name = 'Bartholomew Ashgrove'; } });
      if (!up || !(await openWork(page))) fails.push('WK-10 the Work window did not open'); else for (const size of [...NARROW, { width: 1024, height: 720 }, { width: 1024, height: 660 }]) {
        await page.setViewportSize(size); await page.waitForTimeout(500);
        const foot = await page.$eval(W + '.wk-foot', (e) => e.getBoundingClientRect().height);
        if (foot > 50) fails.push('WK-10 the last line at ' + size.width + ' is ' + Math.round(foot) + ' px tall, not one line: it takes the job\'s room');
        for (const what of ['board', 'workstations']) {
          const bad = await page.evaluate(WORDS_AT, W);
          if (bad.length) fails.push('WK-10 the ' + what + ' at ' + size.width + ': ' + bad.slice(0, 4).join(' | '));
          await shot(page, 'narrow-work-' + what + '-' + size.width);
          await page.click(W + (what === 'board' ? '.wk-foot [data-hs-act="wtiers"]' : '[data-hs-act="wtiers-close"]')); await page.waitForTimeout(500);
        }
      }
      await ctx.close();
    }
    if (runs('WK-18')) {
      const SIZES = [[{ width: 1366, height: 768 }], [{ width: 1920, height: 1080 }], [NARROW[0], 'pl-PL'], [NARROW[1], 'pt-BR'], [{ width: 1366, height: 641 }]];
      const party = (e) => {
        account(e);
        e.inventory = { shrimp: 438, copper_ore: 14, cooked_shrimp: 40, turnip: 9000 };
        e.bank = { cooked_shrimp: 60, steel_arrows: 9000 };
        e.skill_inputs = { from: ['inventory', 'storage'] };
        const at = e.now, kit = (id, name, trade, kind, band, face, more) => ({ id, name, trade, kind, band, face, r_level: 1, inputs: { turnip: 1 }, ...more });
        e.trade_jobs.recipes = e.trade_jobs.recipes.filter((x) => x.id !== 'meal_b1').concat([
          kit('drink_b0', 'Press Turnip Juice', 'cooking', 'drink', 0, 'turnip_juice', { quote: { ok: true, count: 20, fee: 0, made: 5000, ends_at: at }, order: order(5000, 5000, 1, 5000, { turnip: 5000 }, at, 2) }),
          kit('arrow_b2', 'Fletch Steel Arrows', 'woodcrafting', 'arrow', 2, 'steel_arrows', { quote: { ok: true, count: 5, fee: 0, ends_at: at }, order: order(500, 500, 1, 500, { turnip: 5 }, at, 2) }),
          /* fails one try in four, and the longest job, not the 9,000 turnips, holds it to 800 */
          kit('drink_b1', 'Press Carrot Juice', 'cooking', 'drink', 1, 'carrot_juice', { quote: { ok: true, count: 4, fee: 0, ends_at: at }, order: order(800, 600, 1, 800, { turnip: 800 }, at, 30) }),
          /* a locked rune under the next unlock, with an open job in its trade: View Job must open it, never the open one */
          kit('rune_earth_b0', 'Cut Chalked Earth Runes', 'runecutting', 'rune', 0, 'chalked_earth_rune', { quote: { ok: true, count: 5, fee: 0, ends_at: at }, order: order(15000, 15000, 1, 15000, { turnip: 5 }, at, 2) }),
          /* the Shop's Scored Ice Rune, whose own job is locked: a Chalked one of the company's lands more, so its use is counted there, and a rune leads a dearer drink */
          kit('rune_ice_b0', 'Cut Chalked Ice Runes', 'runecutting', 'rune', 0, 'chalked_ice_rune', { quote: { ok: true, count: 5, fee: 0, ends_at: at }, order: order(15000, 15000, 1, 15000, { turnip: 5 }, at, 2) }),
          kit('rune_ice_b1', 'Cut Scored Ice Runes', 'runecutting', 'rune', 1, 'scored_ice_rune', { r_level: 11, quote: { ok: false, error: 'rung_locked', level: 1, need: 11 }, order: { ok: false, error: 'rung_locked', level: 1, need: 11, lot: 1, max: 0 } }),
          kit('rune_fire_b1', 'Cut Scored Fire Runes', 'runecutting', 'rune', 1, 'scored_fire_rune', { r_level: 21, quote: { ok: false, error: 'rung_locked', level: 1, need: 21 }, order: { ok: false, error: 'rung_locked', level: 1, need: 21, lot: 1, max: 0 } })]);
        /* turnip drinks: 200 bought at the store and 10 crafted; shrimp cooked; arrows stocked for the day; a rune whose job is locked; a good no job makes */
        e.trade_jobs.use = { per_hour: { thin_turnip_juice: 200, turnip_juice: 10, cooked_shrimp: 106, carrot_juice: 45, steel_arrows: 300, chalked_earth_rune: 4000, plain_scored_fire_rune: 55.5, plain_scored_ice_rune: 90, healing_moss: 9 } };
      };
      const READ = (w) => { const p = document.querySelector(w + '.wk-kit'); return { open: !p.hidden, none: p.querySelector('.wk-kit-none').hidden ? null : p.querySelector('.wk-kit-none').textContent, note: p.querySelector('.wk-kit-note').textContent,
        rows: Array.from(p.querySelectorAll('.wk-kit-list > li')).map((li) => { const b = li.querySelector('button'); return [li.getAttribute('data-id'), ...['rate', 'owned', 'lasts', 'need'].map((c) => li.querySelector('[data-c="' + c + '"]').textContent), b.hidden ? '' : b.textContent, li.querySelector('.wk-job-line').textContent].join('|'); }) }; };
      const WANT = ['rune_earth_b0|4,000|0|Out of Stock|40,000|Set Order|Runecutting', 'rune_ice_b0|90|0|Out of Stock|900|Set Order|Replaces Scored Ice Rune', 'drink_b0|210|0|Out of Stock|2,100|Set Order|Cooking', 'drink_b1|45|0|Out of Stock|450|Set Order|Cooking', 'meal_b0|106|100|57m|960|Set Order|Materials for 438', 'rune_fire_b1|56|0|Out of Stock|555|View Job|Requires Runecutting 21, now 1', 'arrow_b2|300|9,000|30h|Stocked||Woodcrafting'];
      for (const [viewport, lang] of SIZES) {
        const at = ' at ' + viewport.width + 'x' + viewport.height + (lang ? ' ' + lang : ''), { ctx, page, s, up, errors } = await open({ viewport, shippedFonts: true, before: async (pg) => { await iron(pg); if (lang) await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: party });
        s.answer = { hr_trade_order_quote: (b) => ({ ok: true, at: s.env.now, recipe: b.p_recipe, order: order(b.p_amount, b.p_amount, 1, 5000, { turnip: b.p_amount }, s.env.now, 2, 25) }) };
        if (!up || !(await openWork(page))) { fails.push('WK-18 the Work window did not open' + at); await ctx.close(); continue; }
        await click(page, '.wk-kit-go:visible', 400);
        const r = await page.evaluate(READ, W);
        await shot(page, 'work-iron-supplies-' + viewport.width + 'x' + viewport.height + (lang ? '-' + lang : ''));
        const bad = await page.evaluate(WORDS_AT, W);
        if (bad.length) fails.push('WK-18 the panel' + at + ': ' + bad.slice(0, 4).join(' | '));
        if (r.rows.length !== 7 || !r.open || r.none !== null || (!lang && (r.rows.join(' ') !== WANT.join(' ') || r.note !== 'Supplies for 10h of hunting, based on the last 7 days.'))) fails.push('WK-18 the panel' + at + ' reads ' + JSON.stringify(r));
        await click(page, '.wk-kit-list [data-id="drink_b0"] button', 500);
        await wait(page, (w) => { const e = document.querySelector(w + '.wk-order [data-f="xp"]'); return !!e && e.getClientRects().length > 0; }, W, 4000);   // the server's order is in, also when the record moved under it
        const b = await page.evaluate(LOOK, W), sent = asked(s, 'hr_trade_order_quote');
        await shot(page, 'work-iron-supplies-order-' + viewport.width + 'x' + viewport.height + (lang ? '-' + lang : ''));
        if (b.job !== 'drink_b0' || b.amount.replace(/\D/g, '') !== '2100' || !sent.length || sent.some((q) => q.p_recipe !== 'drink_b0' || q.p_amount !== 2100) || asked(s, 'hr_trade_order_start').length || (!lang && b.feeds !== '10h of hunting')) fails.push('WK-18 Set Order' + at + ' reads ' + JSON.stringify([b, sent]));
        /* a newer record comes in (materials put away): the amount asked stands, priced again */
        if (viewport.width === 1366 && viewport.height === 768) {
          await pushEnvelope(page, s); await page.waitForTimeout(900);
          const k = await page.evaluate(LOOK, W);
          if (k.job !== 'drink_b0' || k.amount.replace(/\D/g, '') !== '2100' || asked(s, 'hr_trade_order_quote').some((q) => q.p_amount !== 2100)) fails.push('WK-18 after a newer record the amount asked reads ' + JSON.stringify([k.amount, asked(s, 'hr_trade_order_quote')]));
        }
        if (!lang && viewport.width === 1920) {
          await click(page, '.wk-start', 400);
          const st = asked(s, 'hr_trade_order_start');
          if (st.length !== 1 || st[0].p_amount !== 2100 || st[0].p_gold !== 25 || st[0].p_recipe !== 'drink_b0') fails.push('WK-18 Start sent ' + JSON.stringify(st));
          await click(page, '.wk-kit-go:visible', 300); await click(page, '.wk-kit-list [data-id="meal_b0"] button', 400);
          const m = await page.evaluate(LOOK, W);
          if (m.job !== 'meal_b0' || m.amount !== '438' || !/^Only enough ingredients for 438/.test(m.supply || '')) fails.push('WK-18 a day the materials cannot make reads ' + JSON.stringify(m));
          await click(page, '.wk-kit-go:visible', 300); await click(page, '.wk-kit-list [data-id="drink_b1"] button', 400);
          const y = asked(s, 'hr_trade_order_quote').pop();
          if (!y || y.p_recipe !== 'drink_b1' || y.p_amount !== 600) fails.push('WK-18 a job that fails one in four is asked for ' + JSON.stringify(y) + ', not 600 for 450');
          const quotes = () => asked(s, 'hr_trade_order_quote').map((q) => q.p_recipe).join(), before = quotes();
          await click(page, '.wk-kit-go:visible', 300); await click(page, '.wk-kit-list [data-id="rune_fire_b1"] button', 400);
          if ((await page.evaluate(LOOK, W)).job !== 'rune_fire_b1' || quotes() !== before) fails.push('WK-18 View Job asked the server for a job it refuses, or opened another trade (' + before + ' then ' + quotes() + ')');
        }
        if (errors.length) fails.push('WK-18 console' + at + ': ' + errors.slice(0, 2).join(' | '));
        await ctx.close();
      }
      /* a drink of two crops (09-crafting 4.23), 84 for 63 Carrots and 35 Turnips in lots of 12, as the server quotes it: 503 Turnips hold it to 100 lots with 5,000 Carrots over, so
         the line says Materials; Set Order asks whole lots of what the day needs; and the board names the crop it lacks, never the one owned in plenty */
      for (const [turnips, line, press] of [[503, 'Materials for 1,200', 'Set Order'], [5000, 'Cooking', 'Set Order'], [4, 'Missing Materials', 'View Job']]) {
        const two = (n) => order(n, n, 12, Math.floor(Math.min(5000 / 9, turnips / 5)) * 12, { carrot: (n / 12) * 9, turnip: (n / 12) * 5 }, 0, 52), max = two(12).max;
        const { ctx, page, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: (e) => {
          account(e);
          e.inventory = {}; e.bank = { carrot: 5000, turnip: turnips }; e.skill_inputs = { from: ['inventory', 'storage'] };
          const shut = { ok: false, error: 'short_inputs', lot: 12, needs: { carrot: 9, turnip: 5 } };
          e.trade_jobs.recipes = e.trade_jobs.recipes.concat([{ id: 'drink_b1', name: 'Press Carrot Juice', trade: 'cooking', kind: 'drink', band: 1, face: 'carrot_juice', r_level: 1, inputs: { carrot: 63, turnip: 35 },
            quote: max ? { ok: true, count: Math.floor(max / 84), fee: 0, made: max, ends_at: e.now } : shut, order: max ? Object.assign(two(max), { ends_at: e.now }) : shut, ...(max ? {} : { each: { lot: 12, ms: 34210, xp: 34, level: 26, needs: shut.needs, short: { turnip: 1 } } }) }]);
          e.trade_jobs.use = { per_hour: { carrot_juice: 156 } };
        } });
        s.answer = { hr_trade_order_quote: (b) => ({ ok: true, at: s.env.now, recipe: b.p_recipe, order: Object.assign(two(b.p_amount), { ends_at: s.env.now }) }) };
        if (!up || !(await openWork(page))) { fails.push('WK-18 the Work window did not open for two crops'); await ctx.close(); continue; }
        await click(page, '.wk-kit-go:visible', 300);
        const r = await page.evaluate(READ, W), want = 'drink_b1|156|0|Out of Stock|1,560|' + press + '|' + line;
        if (r.rows.join(' ') !== want) fails.push('WK-18 two crops, ' + turnips + ' Turnips, read ' + JSON.stringify(r.rows) + ', not ' + want);
        await click(page, '.wk-kit-list [data-id="drink_b1"] button', 500);
        const b = await page.evaluate((w) => [...document.querySelectorAll(w + '.wk-in, ' + w + '.wk-out-n, ' + w + '.wk-supply-w')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()).join('|'), W), q = asked(s, 'hr_trade_order_quote').map((x) => x.p_amount).join();
        const board = { 503: '900 Carrots Owned 5,000|500 Turnips Owned 503|1,200 Carrot Juice|', 5000: '1,170 Carrots Owned 5,000|650 Turnips Owned 5,000|1,560 Carrot Juice|', 4: '72 Carrots Owned 5,000|40 Turnips Owned 4 Missing 36|96 Carrot Juice|Not enough Turnips' }[turnips];
        if (!b.startsWith(board) || q !== (turnips === 5000 ? '1560' : '')) fails.push('WK-18 two crops, ' + turnips + ' Turnips, the board reads ' + b + ', asked ' + q);
        await ctx.close();
      }
      const { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: (e) => { account(e); e.trade_jobs.use = { hours: 0, per_hour: {} }; } });
      if (!up || !(await openWork(page))) fails.push('WK-18 the Work window did not open for a new company'); else {
        await click(page, '.wk-kit-go:visible', 300);
        const r = await page.evaluate(READ, W);
        if (r.rows.length || r.none !== 'No supplies used in the last 7 days.') fails.push('WK-18 a new company reads ' + JSON.stringify(r));
        await click(page, '[data-hs-act="wkit-close"]', 200);
        if ((await page.evaluate(READ, W)).open) fails.push('WK-18 Back to Jobs leaves the panel open');
      }
      await ctx.close();
    }
    if (runs('WK-19')) for (const [viewport, lang] of [[{ width: 1366, height: 768 }], [{ width: 1366, height: 768 }, 'pt-BR'], [NARROW[0], 'pl-PL'], [NARROW[1], 'pl-PL'], [{ width: 1366, height: 641 }]]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height + (lang ? ' ' + lang : '');
      const { ctx, page, s, up, errors } = await open({ viewport, shippedFonts: true, before: async (pg) => { await iron(pg); if (lang) await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: (e) => {
        account(e);
        e.bank = { shrimp: 10, copper_ore: 5 };
        e.depot = { used: 2, reserved: 1, cap: 3 };
      } });
      if (!up || !(await openWork(page))) { fails.push('WK-19 the Work window did not open' + at); await ctx.close(); continue; }
      await page.waitForTimeout(300);
      const facts = () => page.$eval(W + '.wk-board', (b) => { const y = b.querySelector('.wk-why'); return { start: !b.querySelector('.wk-start').disabled, why: y.hidden ? null : y.textContent }; });
      const r = await facts(), bad = await page.evaluate(WORDS_AT, W);
      await shot(page, 'work-iron-warnings-' + viewport.width + 'x' + viewport.height + (lang ? '-' + lang : ''));
      if (bad.length) fails.push('WK-19 the order' + at + ': ' + bad.slice(0, 4).join(' | '));
      /* one new kind, no slot free, one kept for a listing: it may be the cooked shrimp's, so Start stays on */
      if (!r.why || !r.start || (!lang && r.why !== 'Storage Slots: 1 needed, 0 free')) fails.push('WK-19 the order' + at + ' reads ' + JSON.stringify(r));
      if (!lang && viewport.height === 768) {
        s.env.depot = { used: 3, reserved: 0, cap: 3 }; await pushEnvelope(page, s);
        await page.waitForTimeout(400);
        const full = await facts();
        await shot(page, 'work-iron-warnings-full');
        if (full.start || full.why !== 'Storage Slots: 1 needed, 0 free') fails.push('WK-19 a Storage the server must refuse reads ' + JSON.stringify(full));
        s.env.depot = { used: 3, reserved: 0, cap: 4 }; await pushEnvelope(page, s);
        await page.waitForTimeout(400);
        const room = await facts();
        if (!room.start || room.why !== null) fails.push('WK-19 a Storage with room reads ' + JSON.stringify(room));
      }
      if (errors.length) fails.push('WK-19 console' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-23')) for (const viewport of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }, { width: SLIM.width, height: 768 }]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height;
      const { ctx, page, errors, s, up } = await open({ viewport, shippedFonts: true, before: reopened(iron), mutateEnv: masterworkJob });
      s.answer = { hr_trade_order_start: (b) => ({ ok: true, at: s.env.now, echo: b.p_recipe }) };
      if (!up || !(await openWork(page))) { fails.push('WK-23 the Work window did not open' + at); await ctx.close(); continue; }
      await click(page, '.wk-tool[data-trade="smithing"]', 300);
      /* an ordinary job first: its four amounts stand beside the typed one (a job made one at a time shows none), and the plus button stays on the board */
      const plus = await page.evaluate((w) => { const box = (q) => document.querySelector(w + q).getBoundingClientRect(); return [document.querySelector(w + '.wk-presets > button').getClientRects().length, Math.round(box('.wk-amt').right - box('.wk-typed > button:last-child').right)]; }, W);
      if (!plus[0] || plus[1] < 0) fails.push('WK-23 the amounts of an ordinary job and its plus button on the board' + at + ': ' + plus.join(' and '));
      await click(page, '[data-id="finish_steel_sword_b2"]', 400);
      await page.mouse.move(4, 400); await page.waitForTimeout(300);   // no item card over the board
      const r = await page.evaluate(LOOK, W), ins = await page.$$eval(W + '.wk-ins > *', (l) => l.map((e) => e.textContent.trim().replace(/\s+/g, ' ')));
      await shot(page, 'work-iron-masterwork-' + viewport.width);
      if (!r || r.job !== 'finish_steel_sword_b2' || r.out !== '1 Masterwork Steel Sword' || !r.start || r.amount !== '1') fails.push('WK-23 the board' + at + ' reads ' + JSON.stringify(r));
      if (!/(?<!Masterwork )Steel Sword/.test(ins.join('|')) || !/21 .*Steel Bar/.test(ins.join('|'))) fails.push('WK-23 it takes ' + JSON.stringify(ins) + at);
      /* the amounts and the time stand on the board, over the foot: two long names once wrapped it a row taller and pushed them out (1366x768) */
      const amt = await page.evaluate((w) => { const n = document.querySelector(w + '.wk-num'), d = document.querySelector(w + '[data-f="takes"]'), b = n.getBoundingClientRect(), c = d.getBoundingClientRect(), o = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2), p = document.elementFromPoint(c.x + 8, c.y + c.height / 2); return [n === o || n.contains(o), !!p && d.contains(p)]; }, W);
      if (amt.join() !== 'true,true') fails.push('WK-23 the amount and the time in sight' + at + ': ' + amt.join());
      /* the forge's name never runs into the goods beside it, and the plus button stands whole inside the board (both seen at 1920x1080) */
      const fit = await page.evaluate((w) => { const box = (q) => document.querySelector(w + q).getBoundingClientRect(), wide = (q) => { const g = document.createRange(); g.selectNodeContents(document.querySelector(w + q)); return g.getBoundingClientRect(); };
        return [Math.round(box('.wk-out').left - wide('.wk-st-name').right), Math.round(box('.wk-amt').right - box('.wk-typed > button:last-child').right)]; }, W);
      if (fit[0] < 0 || fit[1] < 0) fails.push('WK-23 the forge\'s name clears the goods and the plus button the edge' + at + ' by ' + fit.join(' and ') + ' px');
      await click(page, '.wk-start', 400);
      const sent = asked(s, 'hr_trade_order_start');
      if (sent.length !== 1 || sent[0].p_recipe !== 'finish_steel_sword_b2' || sent[0].p_amount !== 1) fails.push('WK-23 Start sent ' + JSON.stringify(sent) + at);
      if (errors.length) fails.push('WK-23 console' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    /* ...and one that can't start yet reads what the pieces in hand make, or one, never a hundred (played 2026-12-27: "100 Masterwork Steel Swords, 83h"); a locked piece is the only reason said */
    if (runs('WK-23')) for (const [what, held, error, out, why, red] of [['three swords, the hero hunting', { steel_sword: 3, steel_bar: 500 }, 'busy', '3 Masterwork Steel Swords', null, false],
      ['a locked sword and few bars', { steel_sword: 1, steel_bar: 4 }, 'item_locked', '1 Masterwork Steel Sword', 'Item locked', false], ['a sword and few bars', { steel_sword: 1, steel_bar: 4 }, 'short_inputs', '1 Masterwork Steel Sword', null, true]]) {
      const shut = { ok: false, error }, { ctx, page, up } = await open({ viewport: { width: 1366, height: 768 }, before: reopened(iron), shippedFonts: true, mutateEnv: (e) => {
        masterworkJob(e); e.inventory = held;
        const r = e.trade_jobs.recipes.at(-1); Object.assign(r, { quote: shut, order: shut, each: { lot: 1, ms: HOUR, xp: 3240, level: 24, needs: r.inputs, short: {} } }); } });
      if (!up || !(await openWork(page))) { fails.push('WK-23 the Work window did not open with ' + what); await ctx.close(); continue; }
      await click(page, '.wk-tool[data-trade="smithing"]', 300);
      await click(page, '[data-id="finish_steel_sword_b2"]', 400);
      const r = await page.evaluate(LOOK, W), line = await page.$eval(W + '.wk-supply', (e) => (e.hidden ? '' : e.firstElementChild.textContent)), said = await page.$eval(W + '.wk-why', (e) => e.textContent);
      if (!r || r.out !== out || (why !== null && said !== why) || red !== /Not enough Steel Bars/.test(line)) fails.push('WK-23 with ' + what + ' the board reads ' + JSON.stringify({ out: r && r.out, said, line }));
      await ctx.close();
    }
    /* ...and while they are closed no list draws one, whatever the server's answer holds (owner 2026-12-27: "Let's hold off on switching it on") */
    if (runs('WK-26')) for (const [viewport, before] of [[{ width: 1366, height: 768 }, iron], [{ width: 844, height: 390 }, undefined]]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height, phone = !before;
      const { ctx, page, up } = await open({ viewport, touch: phone, before, shippedFonts: true, mutateEnv: (e) => {
        masterworkJob(e); e.inventory.willow_staff = 1;
        for (const r of jobRecipes().filter((x) => x.id === 'finish_willow_staff_b2' || x.id === 'shaft_b0')) e.trade_jobs.recipes.push({ id: r.id, name: r.name, trade: r.trade, kind: r.kind, band: r.band, face: r.face, r_level: r.R, inputs: r.inputs, quote: { ok: false, error: 'short_inputs' } });
      } });
      if (!up || !(phone ? await openWin(page, 'g', 'skills-trade') && await wait(page, (q) => !!document.querySelector(q), W + '[data-hs-act="tjob-cat"]', 8000) : await openWork(page))) { fails.push('WK-26 the Work window did not open' + at); await ctx.close(); continue; }
      for (const trade of ['Smithing', 'Woodcrafting']) {
        if (phone) { await page.locator(W + '[data-hs-act="tjob-cat"]', { hasText: trade === 'Smithing' ? trade : 'Crafting' }).tap(); await page.waitForTimeout(400); } else await click(page, '.wk-tool[data-trade="' + trade.toLowerCase() + '"]', 400);
        const said = await page.$eval(W.trim(), (e) => e.textContent);
        if (/Masterwork (Steel|Willow)/.test(said) || !new RegExp(trade === 'Smithing' ? 'Bars' : 'Planks').test(said)) fails.push('WK-26 ' + trade + at + ' reads ' + said.slice(0, 300));
      }
      await ctx.close();
    }
    if (runs('WK-20')) for (const priced of [true, false]) {
      const at = priced ? '' : ' (unpriced)', MAX = 20878;
      const { ctx, page, s, up, errors } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: (e) => {
        account(e);
        e.inventory = { shrimp: MAX, copper_ore: 14 };
        e.trade_jobs.recipes[0].order = order(MAX, MAX, 1, MAX, { shrimp: MAX }, e.now, 1.7);
      } });
      s.answer = { hr_trade_order_quote: (b) => (priced ? { ok: true, at: s.env.now, recipe: b.p_recipe, order: order(b.p_amount, b.p_amount, 1, MAX, { shrimp: b.p_amount }, s.env.now, 1.7) } : { ok: false, error: 'rate_limited' }) };
      if (!up || !(await openWork(page))) { fails.push('WK-20 the Work window did not open' + at); await ctx.close(); continue; }
      const amount = () => page.$eval(W + '.wk-num', (e) => e.value), sent = () => [...new Set(asked(s, 'hr_trade_order_quote').map((q) => q.p_amount))].join();   // asked again when the hero's record moves on
      const wants = priced ? '2,120' : whole(MAX);   // 106 an hour, two days of 10 hours
      if (!(await wait(page, (q) => { const e = document.querySelector(q + '.wk-num'); return !!e && e.value === '2,120'; }, W, 4000)) && priced) fails.push('WK-20 Cook Shrimp opens on ' + (await amount()));
      await wait(page, (q) => { const b = document.querySelector(q + '.wk-start'); return !!b && !b.hidden && !b.disabled; }, W, 4000);   // the server's answer for that amount
      await page.waitForTimeout(500);
      await wait(page, ([q, v]) => { const e = document.querySelector(q + '.wk-num'); return !!e && e.value === v; }, [W, wants], 4000);   // a hero's record that moves here has the amount asked once more: read it settled
      const r = await page.evaluate(LOOK, W);
      await shot(page, 'work-iron-two-days' + (priced ? '' : '-unpriced'));
      if ((await amount()) !== wants || sent() !== '2120' || !r || !r.start || (priced && r.feeds !== '20h of hunting')) fails.push('WK-20 the food' + at + ' reads ' + JSON.stringify({ n: await amount(), sent: sent(), start: r && r.start, feeds: r && r.feeds }));
      /* the XP still to come is hollow: painted as gold, a bar at "0 / 314 XP" read as a full one (seen 2027-01-02) */
      const gain = await page.$eval(W + '.wk-gain', (e) => getComputedStyle(e).backgroundImage);
      if (!/^repeating/.test(gain)) fails.push('WK-20 the XP an order will give is drawn as XP earned' + at + ': ' + gain);
      if (priced) {
        await click(page, '[data-hs-act="wamt"][data-n="max"]', 500);
        if ((await amount()) !== whole(MAX) || sent() !== '2120') fails.push('WK-20 Max shows ' + (await amount()) + ' and asked ' + sent());
        await click(page, '.wk-tool[data-trade="smithing"]', 400);
        const bars = await amount();
        await click(page, '.wk-tool[data-trade="cooking"]', 600);
        if (bars !== '7' || (await amount()) !== whole(MAX) || sent() !== '2120') fails.push('WK-20 bars open on ' + bars + ', the food after Max on ' + (await amount()) + ', asked ' + sent());
        /* the hero's record moves on while the food stands there (a hunt settles): the board opens the row afresh for each version, and Max must still stand */
        await pushEnvelope(page, s); await page.waitForTimeout(700);
        if ((await amount()) !== whole(MAX) || sent() !== '2120') fails.push('WK-20 Max after the record moved on reads ' + (await amount()) + ', asked ' + sent());
        /* an amount the player chose stands too: asked again at the new version, never swapped for two days of food */
        await click(page, '[data-hs-act="wamt"][data-n="100"]', 500);
        await pushEnvelope(page, s); await page.waitForTimeout(700);
        if ((await amount()) !== '100' || !/100$/.test(sent())) fails.push('WK-20 100 after the record moved on reads ' + (await amount()) + ', asked ' + sent());
        await click(page, '[data-hs-act="wamt-step"][data-d="1"]', 500);
        const more = await amount();
        await pushEnvelope(page, s); await page.waitForTimeout(700);
        if (more === '100' || (await amount()) !== more) fails.push('WK-20 More to ' + more + ' after the record moved on reads ' + (await amount()));
      }
      if (errors.length) fails.push('WK-20 console' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    /* WK-20 MAX GOES WITH THE PLAYER TO THE NEXT HERO (a player's report, 2026-12-28: every hero put on Cooking, ~40,000 raw fish left in the morning). The first
       hero can make few, the next many: Max pressed on the first is Max on the next, never two days of food */
    if (runs('WK-20')) {
      const FEW = 1500, MAX = 20878, most = (slot) => (slot === 1 ? MAX : FEW);
      const { ctx, page, s, up } = await open({ viewport: { width: 1366, height: 768 }, before: iron, mutateEnv: (e) => { account(e); e.hero_slots = [0, 1, 2]; e.account = { ...e.account, max_concurrent: 4 }; e.inventory = { shrimp: 40000, copper_ore: 14 }; } });
      s.answer = {
        hr_trade_job_quotes: (b) => { const tj = JSON.parse(JSON.stringify(s.env.trade_jobs)), n = most(b.p_slot); tj.recipes[0].order = order(n, n, 1, n, { shrimp: n }, s.env.now, 1.7); return quotesAnswer(tj, s.env.now, s.version); },
        hr_trade_order_quote: (b) => ({ ok: true, at: s.env.now, recipe: b.p_recipe, order: order(b.p_amount, b.p_amount, 1, most(b.p_slot), { shrimp: b.p_amount }, s.env.now, 1.7) }) };
      const next = W + '[data-hs-act="whero"][data-slot="1"]', amount = () => page.$eval(W + '.wk-num', (e) => e.value);
      if (!up || !(await openWork(page)) || !(await wait(page, (q) => !!document.querySelector(q), next, 8000))) fails.push('WK-20 the Work window did not open on two heroes');
      else {
        await click(page, '[data-hs-act="wtrade"][data-trade="cooking"]', 400);
        await click(page, '[data-hs-act="wamt"][data-n="max"]', 400);
        const first = await amount();
        await page.click(next); await page.waitForTimeout(900);
        const second = await amount();
        await click(page, '.wk-start', 500);
        const st = asked(s, 'hr_trade_order_start').map((x) => [x.p_slot, x.p_amount].join());
        if (first !== whole(FEW) || second !== whole(MAX) || st.join('|') !== '1,' + MAX) fails.push('WK-20 Max on one hero, then the next, reads ' + JSON.stringify({ first, second, st }));
      }
      await ctx.close();
    }
    /* WK-22 the owner's screens over a hunt with both rows of the action bar open, an imbuement of four materials on the board, nine jobs in the list */
    if (runs('WK-22')) for (const [viewport, lang, where] of [[{ width: 1920, height: 911 }], [{ width: 2560, height: 911 }, 'pl-PL'], [{ width: 1920, height: 911 }, 'pt-BR'], [{ width: 1366, height: 768 }, 'pl-PL'], [{ width: 1920, height: 911 }, 'pl-PL', 'in town'], [{ width: 1366, height: 768 }, null, 'in town'], [{ width: 1366, height: 641 }, null, 'in town'], [{ width: 1280, height: 593 }, null, 'in town']]) {
      const at = ' at ' + viewport.width + 'x' + viewport.height + (lang ? ' ' + lang : '') + ' ' + (where || 'in a hunt'), wide = viewport.width >= 1920, low = viewport.height < 700;
      const nine = (e) => {
        account(e);
        const needs = { bones: 68, foremans_lash: 34, glowing_copper_fleck: 255, magic_essence: 170 }, each = { bones: 4, foremans_lash: 2, glowing_copper_fleck: 15, magic_essence: 10 };
        e.inventory = { bones: 15691, foremans_lash: 120, glowing_copper_fleck: 900, magic_essence: 4000 };
        e.job_then = { train: 'melee', last: null };
        e.trade_jobs.recipes = ['elemental_slayer_1', 'fire_ward_1', 'full_belly_1', 'human_slayer_1', 'iron_ward_1', 'life_leech_1', 'might_1', 'thrift_1', 'undead_slayer_1'].map((k) => ({ id: k, name: k, trade: 'artificing', kind: 'imbue', band: 0, face: 'imbue_' + k, r_level: 1, inputs: each,
          quote: { ok: true, count: 17, fee: 0, made: 17, ends_at: new Date(Date.parse(e.now) + 6 * HOUR).toISOString() }, order: order(17, 17, 1, 17, needs, e.now, 1200) }));
      };
      const { ctx, page, up, errors } = await open({ viewport, shippedFonts: true, residue: { hudFolds: { 'hb.second': true } }, before: async (pg) => { await iron(pg); if (lang) await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); }, mutateEnv: where ? nine : inHunt(nine) });
      if (!up || !(await openWork(page))) { fails.push('WK-22 the Work window did not open' + at); await ctx.close(); continue; }
      await page.waitForTimeout(700);
      const r = await page.evaluate((w) => {
        const q = (s) => document.querySelector(w + s), box = (e) => e.getBoundingClientRect(), board = q('.wk-board'), b = box(board), left = box(q('.wk-left')), list = box(q('.wk-jobs'));
        const parts = [...board.querySelectorAll('.wk-in, .wk-in > *, .wk-out, .wk-out > *, .wk-station, .wk-amt button, .wk-num, .wk-facts .ik-row, .wk-train > *, .wk-why, .wk-start')].filter((e) => e.getClientRects().length);
        const out = parts.filter((e) => { const x = box(e); return x.left < b.left - 1 || x.right > b.right + 1 || x.top < b.top - 1 || x.bottom > b.bottom + 1; }).map((e) => e.className + ':' + e.textContent.slice(0, 16));
        const blocks = [...board.querySelectorAll('.wk-conv, .wk-amt, .wk-supply, .wk-facts, .wk-train, .wk-why, .wk-start')].filter((e) => e.getClientRects().length), laps = [];
        blocks.forEach((x, i) => { for (const y of blocks.slice(i + 1)) { const m = box(x), n = box(y); if (Math.min(m.right, n.right) - Math.max(m.left, n.left) > 1 && Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 1) laps.push(x.className + ' x ' + y.className); } });
        const bar = document.querySelector('.hi-bar'), win = box(q('.wk').closest('.hs-win'));
        return { jobs: [...document.querySelectorAll(w + '.wk-jobs .wk-job')].filter((e) => { const x = box(e); return x.top >= Math.max(left.top, list.top) - 1 && x.bottom <= Math.min(left.bottom, list.bottom) + 1; }).length, scroll: board.scrollHeight - board.clientHeight, out, laps, counts: [...board.querySelectorAll('.wk-in')].filter((e) => /\d/.test(e.innerText) && e.querySelector('small').getClientRects().length).length, clear: !!bar && win.bottom <= box(bar).top };
      }, W);
      await shot(page, 'work-iron-wide-' + viewport.width + (lang ? '-' + lang : '') + (where ? '-town' : ''));
      if (r.jobs < (wide ? 9 : low ? 1 : 4) || r.counts !== 4 || r.scroll > 1 || r.out.length || r.laps.length || (!where && !r.clear)) fails.push('WK-22 Work' + at + ' reads ' + JSON.stringify(r));
      if (errors.length) fails.push('WK-22 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-21')) for (const touch of [false, true]) {
      const at = touch ? ' on touch' : '';
      const { ctx, page, up, errors } = await open({ viewport: { width: 1366, height: 768 }, touch, before: iron, shippedFonts: true, mutateEnv: (e) => {
        account(e);
        e.trade_jobs.recipes.push(...[1, 2].map((n) => ({ id: 'human_slayer_t' + n, name: 'Human Slayer', trade: 'artificing', kind: 'imbue', band: n, face: 'imbue_human_slayer_' + n, r_level: n === 1 ? 1 : 40, inputs: { bones: 24, magic_essence: 60 },
          quote: n === 1 ? { ok: false, error: 'short_inputs', item_id: 'bones' } : { ok: false, error: 'rung_locked', level: 1, need: 40 } })));
      } });
      if (!up || !(await openWork(page))) { fails.push('WK-21 the Work window did not open' + at); await ctx.close(); continue; }
      const card = () => page.evaluate(() => { const e = document.querySelector('.hw-tip.is-on'); return e && e.getClientRects().length ? e.textContent : ''; });
      const over = async (sel) => { if (touch) await page.tap(W + sel); else await page.hover(W + sel); await page.waitForTimeout(200); return card(); };
      const want = async (sel, ...words) => { const r = await over(sel), lack = words.filter((x) => !r.includes(x)); if (lack.length) fails.push('WK-21 ' + sel + at + ' lacks ' + lack.join(', ') + ' in ' + JSON.stringify(r)); };
      await click(page, '[data-hs-act="wtrade"][data-trade="artificing"]', 400);
      const does = 'more damage to Humans.';
      if (touch) {
        await want('.wk-in[data-item="bones"] .ik-sock', 'Bones', 'Runecutting');
        await shot(page, 'work-iron-card-touch');
        if (await over('.wk-name')) fails.push('WK-21 a tap elsewhere leaves the card up');
        await want('.wk-out .ik-sock', 'Human Slayer I', does);
      } else {
        await want('.wk-job[data-id="human_slayer_t1"]', 'Human Slayer I', does);
        await shot(page, 'work-iron-card-job');
        await want('.wk-in[data-item="magic_essence"]', 'Magic Essence');
        await want('.wk-out', 'Human Slayer I', does);
        await shot(page, 'work-iron-card-made');
        /* the hero is Level 31: the next one asks 40 and still says what it does */
        await want('.wk-prog-next b', 'Human Slayer II', does, 'Requires Level 40, now 31');
        if (await over('.wk-name')) fails.push('WK-21 the card stays when the mouse has left the item');
        await page.keyboard.press('Tab');
        await page.focus(W + '.wk-in[data-item="bones"]');
        await page.waitForTimeout(200);
        if (!(await card()).includes('Bones')) fails.push('WK-21 the keyboard on a material opens ' + JSON.stringify(await card()));
        await click(page, '[data-hs-act="wtrade"][data-trade="mining"]', 400);
        await want('.wk-in.is-tool .ik-sock', 'Pickaxe');
        await click(page, '.wk-foot [data-hs-act="wkit"]', 400);
        await want('.wk-kit-list .wk-kit-row', 'Cooked Shrimp', 'health');
      }
      if (errors.length) fails.push('WK-21 console' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('WK-6')) {
      const { ctx, page, s, up } = await open({ viewport: { width: 1920, height: 1080 }, before: iron, mutateEnv: (e) => account(e, { orders: false }) });
      if (!up || !(await openWork(page))) fails.push('WK-6 the Work window did not open'); else {
        await page.waitForTimeout(300);
        const r = await page.evaluate(LOOK, W);
        if (!r || r.out !== '~438 Cooked Shrimp' || r.amount !== '438' || !r.start) fails.push('WK-6 the quote path reads ' + JSON.stringify(r));
        await click(page, '.wk-start', 500);
        const st = asked(s, 'hr_trade_job_start');
        if (st.length !== 1 || st[0].p_count !== 3 || st[0].p_fee !== 0 || asked(s, 'hr_trade_order_start').length) fails.push('WK-6 Start sent ' + JSON.stringify(st));
      }
      await ctx.close();
    }
  });
}

const L = ':root[data-ui="iron"] ';
const MUTANTS = [
    ['WK-28 a mate\'s pelts are not offered', 'src/shell/windows/work-iron/benches.js', '(next.open ? heldByHtml(', '(false ? heldByHtml('],
    ['WK-28 the press does nothing', 'src/shell/windows/work-iron/benches.js', "if (action === 'held-fetch') {", "if (action === 'held-nothing') {"],
  ['WK-27 a full queue takes another job', 'src/shell/windows/work-iron/queue.js', "prop(add, 'disabled', full || ", "prop(add, 'disabled', "],
  ['WK-27 on a short window the job just added stays under the fold', 'src/shell/windows/work-iron/queue.js', 'if (jobs.length > had) board', 'if (false) board'],
  ['WK-27 the x takes the first job off', 'src/shell/windows/work-iron/queue.js', "attr(x, 'data-id', j.id)", "attr(x, 'data-id', jobs[0].id)"],
  ['WK-27 a job that could not start says nothing', 'src/shell/windows/work-iron/queue.js', "!jobs.length && !lost.length", "!jobs.length"],
  ['WK-27 a queued job the server lists no more goes unsaid', 'src/shell/windows/work-iron/queue.js', " || openJobs().find((j) => j.id === id)", ""],
  ['WK-27 Add to Queue stays on a server without it', 'src/shell/windows/work-iron/queue.js', "prop(add, 'hidden', !q || ", "prop(add, 'hidden', "],
  ['WK-7 below the training Level the switch is drawn', 'src/shell/windows/work-iron/order.js', "locked = !!lv && lv.level < TRAINING_RULES.minLevel", 'locked = false'],
  ['WK-29 a whole day worked shuts the job', 'src/shell/windows/work-iron/order.js', "!f.ok || f.asking || !!why", "!f.ok || (cs.read('work_day') || {}).left_ms === 0 || f.asking || !!why"],
  ['WK-20 the box keeps the amount typed', 'src/shell/windows/work-iron/order.js', 'if (now.max > 0) el.value = whole(now.amount);', ''],
  ['WK-17 a job\'s link opens Work on whatever stood there', 'src/shell/windows/work-iron/body.js', 'view.trade = found.trade; view.pick = found.id;', ''],
    ['WK-12 a small laptop\'s hunt opens on an order nobody can start', 'src/shell/windows/work-iron/after.js', "!!root.closest('.is-squat')", 'false'],
    ['WK-12 four materials run over the board', 'src/styles/iron-work.css', 'grid-template-columns: repeat(2, auto); gap: calc(2 * var(--m-ap)) calc(8 * var(--m-ap)); }', 'grid-template-columns: repeat(4, 140px); gap: calc(2 * var(--m-ap)) calc(8 * var(--m-ap)); }'],
    ['WK-12 every laptop\'s hunt loses the order', 'src/shell/windows/work-iron/after.js', "!!root.closest('.is-squat')", 'true'],
    ['WK-12 jobs the hero cannot start are listed', 'src/shell/job-words.js', '!!r.quote && (r.quote.ok ||', '!!r.quote && (true ||'],
    ['WK-12 the workstation is cut with no way down to it', 'src/styles/iron-work.css', 'min-height: 0; min-width: 0; overflow: hidden auto; }', 'min-height: 0; min-width: 0; overflow: hidden; }'],
    ['WK-13 a picked job stays under the list\'s foot', 'src/shell/windows/work-iron/body.js', "b.scrollIntoView({ block: 'nearest' });", ''],
    ['WK-12 the jobs keep one row of a small laptop', 'src/styles/iron-work.css', '.wk-jobs { flex: none; overflow: visible; }', '.wk-jobs { flex: none; height: 52px; overflow: hidden; }'],
  ['WK-9 a laptop\'s board is squeezed as on half a screen', 'src/styles/iron-work.css', '@container wk-board (max-height: 340px) {', '@container wk-board (max-height: 400px) {'],
  ['WK-22 a low laptop hides the amounts', 'src/styles/iron-work.css', '@container wk-board (max-height: 240px)', '@container wk-board (max-height: 3px)'],
  ['WK-22 the window is as narrow as it was', 'src/data/shell-windows.js', "id: 'skills-trade', size: 'l', label", "id: 'skills-trade', size: 'l', ironWidth: 1000, label"],
  ['WK-22 the jobs keep one column', 'src/styles/iron-work.css', '.wk-jobs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));', '.wk-jobs { display: grid; grid-template-columns: minmax(0, 1fr);'],
  ['WK-22 four materials run over the wide board', 'src/styles/iron-work.css', '.wk-out) { min-width: 0; width: 88px; }', '.wk-out) { min-width: 130px; }'],
  ['WK-22 the conversion lies on what the order makes', 'src/styles/iron-work.css', '.wk-conv { grid-row: 2 / 8;', '.wk-conv { grid-area: 2 / 2 / 8 / 3;'],
  ['WK-8 a hero in training is told and left there', 'src/shell/windows/work-iron/order.js', "prop(free, 'hidden', !yard || going);", "prop(free, 'hidden', true);"],
  ['WK-8 a laptop gets the half screen\'s board', 'src/styles/iron-work.css', '@container work (max-width: 910px)', '@container work (max-width: 960px)'],
  ['WK-10 Start stands on the job\'s facts at 1024', 'src/styles/iron-work.css', '@container wk-board (max-height: 340px) {', '@container wk-board (max-height: 240px) {'],
  ['WK-10 the amounts keep their word on half a screen', 'src/styles/iron-work.css', '@container work (max-width: 910px) {\n  :root[data-ui="iron"] .wk-amt-l { display: none; }\n', '@container work (max-width: 910px) {\n'],
  ['WK-9 a hero name of twenty letters is cut on its card', 'src/shell/windows/work-iron/body.js', "cls(el, 'is-long', name.length > NAME_FITS);", ''],
  ['WK-9 a long Level gain is cut', 'src/styles/iron-work.css', '.wk-facts .ik-row[data-f="xp"] > b { white-space: normal; text-align: right; }', '.wk-facts .ik-row[data-f="xp"] > b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }'],
    ['WK-9 a workstation\'s picture goes by its name on screen', 'src/shell/windows/work-iron/benches.js', "PICTURE[trade] + '-'", "WORK_BENCHES.trades[trade].toLowerCase() + '-'"],
    ['WK-8 a training holds a window off the bar as a fight does', 'src/shell/window-fit.js', '(!hunt || hunt.calm || cap < HUNT_ROOM_PX)', '!hunt'],
    ['WK-8 a window that starts lower runs off the screen', 'src/shell/window-fit.js', 'hunt && (over || cap === null) ? layer.clientHeight - gap - at.top : null', 'null'],
    ['WK-1 the rack loses a trade\'s Level', 'src/shell/windows/work-iron/body.js', "text(b.querySelector('.wk-lv'), tr ? whole(tr.level) : '');", "text(b.querySelector('.wk-lv'), '');"],
    ['WK-1 every preset lights when the amounts clamp alike', 'src/shell/windows/work-iron/order.js', "at === f.amount && full && !(isMax && same)", "at === f.amount"],
    ['WK-2 a finished job reads what it has made so far', 'src/shell/windows/work-iron/order.js', "t(job.due ? 'bench.made' : 'bench.made_so_far')", "t('bench.made_so_far')"],
    ['WK-2 Stop ends the job without asking', 'src/shell/windows/work-iron/order.js', "if (action === 'tjob-stop') { view.ask = { kind: 'stop' }; sc.msg = ''; repaint(); return true; }", "if (action === 'tjob-stop') { view.ask = { kind: 'stop' }; return actBoard(ctx, body, st, view, 'confirm-yes', ev, el, repaint); }"],
    ['WK-2 a running job is drawn short from the bag', 'src/shell/windows/work-iron/order.js', "running ? 'taken' : shortNow ? 'short' : 'held'", "running ? 'short' : shortNow ? 'short' : 'held'"],
    ['WK-2 a preset sends tries, not the amount', 'src/shell/windows/work-iron/order.js', "return pickAmount(ctx.account, cs, r.id, n, repaint);", "return pickAmount(ctx.account, cs, r.id, Math.ceil(n / Math.max(1, f.lot)) * 7, repaint);"],
    ['WK-20 a chosen amount goes back to the opening one', 'src/shell/windows/work-iron/order.js', "lotAmount(o.whole, own > 0 ? own : first", "lotAmount(o.whole, first"],
    ['WK-31 a gathering job draws a tool the server has not', 'src/shell/windows/work-iron/order.js', "if (!item || (w && !w.tool)) return '';", "if (!item) return '';"],
    ['WK-31 the workstations keep a row of tools', 'src/shell/windows/work-iron/benches.js', "'hidden', !!w && !w.tool);", "'hidden', false);"],
    ['WK-30 the tools a start buys are not said', 'src/shell/windows/work-iron/order.js', "set('tool', f.ok ? toolWords(r, f) : '',", "set('tool', '',"],
    ['WK-20 the XP to come is drawn as earned', 'src/styles/iron-work.css', '.wk-prog .wk-prog-bar > i.wk-gain {', '.wk-gain {'],
    ['WK-20 food opens on the most the ingredients make', 'src/shell/windows/work-iron/order.js', "sup && r.trade === 'cooking' ?", "sup && r.trade === 'none' ?"],
    ['WK-20 Max goes back to two days on the next visit', 'src/shell/windows/work-iron/order.js', "if (view.asked && view.asked.id === r.id && (view.asked.max || view.asked.n >= o.whole.max)) return;", ""],
    ['WK-20 Max on one hero is a number on the next', 'src/shell/windows/work-iron/order.js', "(view.asked.max || view.asked.n >= o.whole.max)", "(view.asked.n >= o.whole.max)"],
    ['WK-20 an amount the server will not price holds Start off', 'src/shell/windows/work-iron/order.js', "if (g.picked && g.amount === n && !g.order) pickAmount(", "if (false) pickAmount("],
    ['WK-2 Start sends a count of tries', 'src/shell/windows/work-iron/order.js', "startTradeOrder(ctx.account, cs, r.id, f.order.amount, f.order.work ? f.order.work.gold : 0)", "startTradeJob(ctx.account, cs, r.id, f.order.count, 0)"],
    ['WK-3 the short line names the first input', 'src/shell/windows/work-iron/order.js', "itemNameFor(lack || Object.keys(r.inputs || {})[0]", "itemNameFor(Object.keys(r.inputs || {})[0]"],
    ['WK-16 a stack another hero holds is not offered', 'src/shell/windows/work-iron/order.js', "const holder = lack ? holderAmong(", "const holder = false ? holderAmong("],
    ['WK-16 the job\'s row says only Missing Materials', 'src/shell/windows/work-iron/body.js', 'if (h && !opensNow(r)) return', 'if (false) return'],
    ['WK-16 the press does nothing', 'src/shell/windows/work-iron/order.js', "if (action === 'tjob-fetch') { fetchHeld(ctx, cs, sc, el, repaint); return true; }", "if (action === 'tjob-fetch') return true;"],
    ['WK-16 this hero deposits what the other holds', 'src/shell/windows/work-jobs.js', "moveStorageMany(ctx.account, from, [item], 'deposit')", "moveStorageMany(ctx.account, cs, [item], 'deposit')"],
    ['WK-3 a short job hides its time', 'src/shell/windows/work-iron/order.js', ": pv ? leftSpan(pv.ms) : f.asking", ": f.asking"],
    ['WK-3 a short job previews one lot, not the amount', 'src/shell/windows/work-iron/order.js', "Math.ceil(ea.needs[id] * pv.times)", "ea.needs[id]"],
    ['WK-3 a short job loses the press to its maker', 'src/shell/windows/work-iron/order.js', "maker = shortNow ? makerOf(st, r, need) : null", "maker = null"],
    ['WK-4 nothing says what wear does', 'src/shell/windows/work-bench.js', "if (!tool || !tool.lifeMs || tool.price === null) return null;", "return null;"],
    ['WK-4 Buy sends without asking', 'src/shell/windows/work-iron/benches.js', "view.ask = { kind: 'tier', trade, tier, price };\n    sc.msg = '';\n    repaint();\n    return true;", "view.ask = { kind: 'tier', trade, tier, price }; return actTiers(ctx, st, view, 'confirm-yes', el, repaint);"],
    /* a dark bench has no price to show: while hr_flags work_benches is off the server sends no work view, so benchOf has no next tier at all */
    ['WK-4 a recipe past its workstation names the Level already reached', 'src/shell/windows/work-iron/body.js', "['band_locked', 'bench_locked'].includes(lead.quote.error)", "lead.quote.error === 'band_locked'"],
    ['WK-4 a tier hides what it opens today', 'src/shell/windows/work-iron/benches.js', "const now = usableWords(next);\n  const state", "const now = null;\n  const state"],
    ['WK-4 a new company reads hours of wear', 'src/shell/windows/work-iron/order.js', 'const safe = w && w.tool ? w.tool.wearsFrom : null;', 'const safe = null;'],
    ['WK-4 a material short leaves the yes on', 'src/shell/windows/work-iron/benches.js', "return lack ? t(", "return false ? t("],
    ['WK-4 a tier\'s materials are not drawn', 'src/shell/windows/work-iron/benches.js', "(goods.length ? '<table", "(false ? '<table"],
    ['WK-4 only the next tier has a price', 'src/session/job-quotes.js', '.filter((x) => x.tier !== null && x.price !== null)', '.slice(0, 0)'],
    ['WK-4 a dark bench sells its next tier', 'src/shell/windows/work-iron/benches.js', "next: b ? b.next : null, later: b ? b.later : [], lit: !!w", "later: [], next: b ? b.next : { tier: 2, opens: 21, open: true, price: 150000, pacePm: 1100 }, lit: true"],
    ['WK-5 the live window draws the rack', 'src/shell/windows/work.js', "if (ctx && ctx.doc && uiIron(ctx.doc)) return", "if (ctx && ctx.doc) return"],
    ['WK-7 a press while on sends the skill again', 'src/shell/windows/work-iron/order.js', "skill = jt.train ? null : (view.trainSkill || roleSkill(cs));", "skill = view.trainSkill || roleSkill(cs);"],
    ['WK-2 a small order\'s XP rounds up', 'src/shell/windows/work-iron/order.js', "const xp = Math.floor((len * pm) / 1000000);", "const xp = Math.round((len * pm) / 1000000);"],
    ['WK-7 a healer starts on Melee', 'src/shell/windows/work-iron/order.js', "skill = jt.train ? null : (view.trainSkill || roleSkill(cs));", "skill = jt.train ? null : (view.trainSkill || TRAINING_SKILLS[0]);"],
    ['WK-7 the running job forgets what comes after', 'src/shell/windows/work-iron/order.js', "jt.train ? t('bench.then_train', { skill: skillWord(jt.train) }) : t('bench.then_rest')", "t('bench.then_rest')"],
    ['WK-15 the next hero loses the job on the board', 'src/shell/windows/work-iron/body.js', "if (!next || openJobOf(next))", "if (true)"],
    ['WK-14 the order has no way to stop the job that holds it', 'src/shell/windows/work-iron/order.js', "prop(row, 'hidden', !job || asking);", "prop(row, 'hidden', true);"],
    ['WK-14 a stop leaves the order for the stopped job', 'src/shell/windows/work-iron/order.js', "view.trade = r.trade; view.pick = r.id;", "view.trade = 'cooking'; view.pick = 'meal_b0';"],
    ['WK-19 a full Storage is found out by the refusal', 'src/shell/windows/work-iron/order.js', "(slots && slots.sure ?", "(false ?"],
    ['WK-19 a kind kept for a listing shuts the job', 'src/session/job-quotes.js', "need - Math.min(need, d.reserved) > free", "need > free"],
    ['WK-26 a closed job the server sends is drawn', 'src/session/job-quotes.js', ' || isShutKind(r.kind)) continue;', ') continue;'],
    ['WK-23 a Masterwork that can\'t start opens on a hundred', 'src/shell/windows/work-iron/order.js', "(KINDS[r.kind] || {}).sure || r.kind === 'imbuement' ? canFinish(r, held) : 100", '100'],
    ['WK-24 nobody is told it is no upgrade', 'src/shell/windows/work-iron/who-gains.js', "? '' : 'work.made_none'", "? '' : ''"],
    ['WK-24 the Traits a carry would keep go unsaid', 'src/shell/made-better.js', 'return gains(row) ? row : null;', 'return null;'],
    ['WK-24 idle Tempering goes unsaid', 'src/shell/made-better.js', 'idle: kept ? null :', 'idle: 1 ? null :'],
    ['WK-24 the rows lie under Start in a narrow window', 'src/styles/iron-work.css', '.wk-fits > ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));', '.wk-fits > ul { display: grid; grid-template-columns: minmax(0, 1fr);'],
    ['WK-23 a locked sword blames the bars', 'src/shell/windows/work-iron/order.js', '!f.asking && !lockedIn && (((', '!f.asking && ((('],
    ['WK-23 a phone hides the sword a Masterwork takes', 'src/styles/work.css', '.hw-job:not(.takes-gear) .hw-job-inputs { display: none; }', '.hw-job .hw-job-inputs { display: none; }'],
    ['WK-23 the plus button hangs over the edge', 'src/styles/iron-work.css', '.wk-typed > button { width: 30px; min-width: 0; }', '.wk-typed > button { width: 72px; min-width: 0; }'],
    ['WK-18 a newer record puts the board back on its own amount', 'src/shell/windows/work-iron/order.js', "lotAmount(o.whole, own > 0 ? own : first", "lotAmount(o.whole, first"],
    ['WK-18 a drink leads the runes', 'src/shell/windows/work-iron/supplies.js', "Number(isRune(b.r)) - Number(isRune(a.r)) || ", ""],
    ['WK-18 a Shop rune out of reach is left to the Shop', 'src/shell/windows/work-iron/supplies.js', "if (!(n > 0) || open(r)) continue;", "continue;"],
    ['WK-18 a store drink is not the party\'s drink', 'src/shell/windows/work-iron/supplies.js', "(STORE.has(face) ? use[STORE.get(face).id] || 0 : 0)", "0"],
    ['WK-17 a link opens under Party Supplies', 'src/shell/windows/work-iron/body.js', "view.tiers = false; view.kit = false; }\n  if (found || !find)", "view.tiers = false; }\n  if (found || !find)"],
    ['WK-18 View Job opens the trade\'s open job', 'src/shell/windows/work-iron/body.js', " || r.id === view.pick || (job", " || (job"],
    ['WK-18 a spare crop reads as work time running out', 'src/shell/windows/work-iron/supplies.js', "((r.order && r.order.ok && r.order.lot) || perTryOf(r.id))", "1"],
    ['WK-18 only the first crop counts', 'src/shell/windows/work-iron/supplies.js', "return Math.min(...Object.entries(needs)", "return Math.min(...Object.entries(needs).slice(0, 1)"],
    ['WK-18 a job that fails leaves the day short', 'src/shell/windows/work-iron/order.js', "Math.ceil(n / y / Math.max", "Math.ceil(n / Math.max"],
    ['WK-18 what is owned is asked for again', 'src/shell/windows/work-iron/supplies.js', "Math.ceil(per * hours) - owned)", "Math.ceil(per * hours))"],
    ['WK-18 Set Order opens the job at its max', 'src/shell/windows/work-iron/body.js', "pickFor(ctx, st, view, r, Number(el.getAttribute('data-n')), repaint);", ""],
    ['WK-21 nothing in Work opens a card', 'src/shell/windows/work-iron/body.js', "  watchTips(root, cs);\n", ""],
    ['WK-21 a material has no card', 'src/shell/windows/work-iron/tips.js', "' data-wk-item=\"' + id + '\" tabindex=\"0\"'", "''"],
    ['WK-21 an imbuement over the hero\'s Level says only the Level', 'src/shell/windows/item-tip.js', 'const eff = imbueEffect(imb);', "const eff = (imbueNeed(imb, opt.level) || {}).short ? '' : imbueEffect(imb);"],
    ['WK-1 the sheet drops the board', 'src/styles/iron-work.css', L + '.wk-board { display: flex;', L + '.wk-board { display: none !important;'],
];

async function main() {
  const g = { guard: 'tests/work-iron.mjs', green: 'the rack, the picked job\'s conversion, order and Start in view at both sizes; one order by amount a press, exactly the server\'s; a short job says what it lacks; benches ask first; the switch off is the live window; Train after this job stores the hero\'s skill and the running job names it',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
