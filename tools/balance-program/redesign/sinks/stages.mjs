#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/sinks/stages.mjs — WHAT GOLD BUYS AT EACH STAGE, LEVEL 1 TO 40 (game designer, lane/economy-l15, 2026-12-06;
//   12-targets section 26; a newcomer audit and a 160-hour playtest: "gold stops mattering on day one: 506k gold at Level 15, and the
//   shop's most expensive item is 1,500").
//
//   node tools/balance-program/redesign/sinks/stages.mjs [--to 40] [--days [--all]] [--inventory]
//
// first-weeks.mjs reads the House a company buys in its first week. This model walks the same company, the same measured hour, to Level
// `--to` and adds every other gold use it meets on the way, so a stage with nothing to save for shows as gold that piles up. --days prints
// each policy day by day (--all: every role alone too); --inventory prints every sink a player meets from Level 1 to 40 at the server's price.
//
//   MEASURED  the hour: first-weeks.mjs hourOf (src/data/ground-pay.js through src/core/gold-estimate.js payPm: the given bar, Steady,
//             from its hold, on the ground that pays the shape most at its Level), gross, the store's bill and net, each over the wage
//   PRICED    every sink a policy buys at the server's own rule on the shipped rows: the House (first-weeks.mjs houseRows: deeds, Garden and
//             Cellar rungs, depot chests, the house dummy), the farm's plot tiers (src/core/farm.js), the bag's ten rungs and the Key Ring a hero (gold-ladders.js), the Level 15 rings and earrings (shops.js), the Workstations' tiers (trades.js WORK_BENCHES), bought hunting blocks
//             (src/core/wage.js blockPriceOf), Temper rank 1 on a whole kit (src/core/temper-steps.js rankQuote, the gold fee). --inventory
//             adds what no policy buys (the glow, training, plots, looks, the 45+ gear fees) from their own rows
//   ASSUMED   how a company spends (POLICIES below, each printed): a row is bought the day it is open and the purse keeps its reserve
//             after it, cheapest first; a goods row waits for the nights its trades take (first-weeks.mjs goodsNights); bought blocks
//             start the morning after the block card is offered (time-blocks.js STANDING.offerDays of pay) and the server's sweep never
//             takes the purse under STANDING.reserveHours of the hero's wage (1071-work-blocks.sql); Temper rank 1 is bought the day a hero
//             reaches TEMPER_STEPS.rankEvery
//
// THE BAND (12-targets 26, held by tests/econ-levers.mjs EL-STAGE): every shape, buying what its stage offers and taking the block card at
// [Up to 1 a day], holds at most STAGE_IDLE_MAX days of its net pay with no goal open to it (no House row, rung, Workstation, plot tier, ring or Temper rank it can buy,
// the block card's daily blocks bought) on every day from Level STAGE_FROM to STAGE_TO. READ-ONLY: prints, writes nothing. Exit 0 when it
// ran, 2 on a bad argument.
// ═════════════════════════════════════════════════════════════════════════
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from '../../../../tests/_is-main.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..', '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

const { wage } = await imp('src/data/wage.js');
const { levelStep, blockPriceOf, houseBlockPrice } = await imp('src/core/wage.js');
const { levelHoursOf } = await imp('src/data/core-model.js');
const { STANDING, TIME_BLOCKS } = await imp('src/data/time-blocks.js');
const { TEMPER_STEPS } = await imp('src/data/temper.js');
const { GEAR_STEPS } = await imp('src/data/gear-steps.js');
const { rankQuote } = await imp('src/core/temper-steps.js');
const { DANGER_GROUNDS } = await imp('src/data/danger.js');
const { OPEN_HUNTS } = await imp('src/data/hunts.js');
const { MONSTERS } = await imp('src/data/monsters.js');
const { bankRungPrice, BANK_RUNGS, KEY_RING_GOLD } = await imp('src/data/gold-ladders.js');
const { PLOT_TIER_PRICES } = await imp('src/core/farm.js');
const { SHOP_OFFERS } = await imp('src/data/shops.js');
const { PROPERTY_TIERS } = await imp('src/data/homestead-tiers.js');
const { JOURNEYMAN, JOURNEYMAN_PIECES, JOURNEYMAN_ITEMS } = await imp('src/data/journeyman-pieces.js');
const { MASTER, MASTER_PIECES, MASTER_ITEMS } = await imp('src/data/master-pieces.js');
const { SLOT_EXPANSION } = await imp('src/data/gathering.js');
const FW = await imp('tools/balance-program/redesign/sinks/first-weeks.mjs');
const { WORK_BENCHES } = await imp('src/data/trades.js');
const { WORK_BENCH_GOODS } = await imp('src/data/bench-goods.js');
const { wageListPrice } = await imp('src/data/wage.js');
const { hourOf, houseRows, tradesFor, goodsNights, SHAPES, DAY_H, HOUSE_RESERVE_H, GOODS_FROM_DAY } = FW;

/* the stages the band reads (the brief: Level 10 to 40, the first two weeks of a four and the first month alone) */
export const STAGE_FROM = 10, STAGE_TO = 40;
/* the most net pay a company may hold with no goal open to it, in days (a day of pay idle is a day the player has nothing to want) */
export const STAGE_IDLE_MAX = 1.0;

/* the item Level a hero of Level L wears: the base tier of the deepest open ground it may enter (ledger.mjs gearOf, its gear's home) */
const OPEN = Object.values(DANGER_GROUNDS).filter((g) => g.entryLevel <= 110);
const gearOf = (L) => Math.max(1, ...OPEN.filter((g) => g.entryLevel <= L).map((g) => g.gearLevel || 1));
const SLOTS = Object.keys(GEAR_STEPS.slotPm);
/** Temper rank `rank` on a whole kit at item Level iL: the gold fee (the kits are the company's own Smithing). */
export const temperRankGold = (rank, iL) => SLOTS.reduce((s, slot) => s + ((rankQuote(slot, rank, iL) || {}).fee || 0), 0);

/** The bag's rungs and the Key Ring as per-hero rows (capacity), open from Level 1. */
export function heroRows() {
  const out = [];
  for (let k = 0; k < BANK_RUNGS; k++) out.push({ what: 'bag ' + (k + 1), gold: bankRungPrice(k), needs: k ? ['bag ' + k] : [] });
  out.push({ what: 'key ring', gold: KEY_RING_GOLD, needs: [] });
  return out;
}

/** The Level 15 and Level 30 steps a hero wears (12-targets 36): one row a slot it fills (two rings, one pair of earrings), at the Shop's own price, open from
    its Level. A slot takes one of several pieces at one price, so the row names the slot; a piece the Shop doesn't sell is no goal. */
export function jewelryRows(offers = SHOP_OFFERS) {
  return [[JOURNEYMAN, JOURNEYMAN_PIECES, JOURNEYMAN_ITEMS], [MASTER, MASTER_PIECES, MASTER_ITEMS]].flatMap((step) => jewelryStep(offers, ...step));
}
function jewelryStep(offers, step, pieces, items) {
  const slots = {};
  for (const id of pieces) {
    const o = offers.find((x) => x.id === 'supply.' + id);
    if (!o) continue;
    const gold = o.cost.find((c) => c.id === 'gold').amount;
    for (const slot of SLOT_EXPANSION[items[id].slot] || [items[id].slot]) slots[slot] = Math.min(slots[slot] ?? gold, gold);
  }
  return Object.entries(slots).map(([slot, gold]) => ({ what: 'jewelry ' + step.level + ' ' + slot, step: step.level, gold, needs: [] }));
}

/** The Level a House row can first be bought at. The server gates a deed or a rung by the row before it and its goods, never by a hero's Level
    (the purchase RPC, 2027-01-10-house-from-storage.sql), so a row's `step` only prices it. What a Level does gate is the goods no trade makes: each opens with the first open ground
    that drops it. A row that asks none waits for its trades' nights alone; a gold-alone row keeps its step (the dummy trains from there). */
export function openLevelOf(row, offers = SHOP_OFFERS) {
  const offer = /^deed /.test(row.what) && offers.find((o) => o.id === 'property.' + row.what.slice(5));
  if (!offer) return row.step;
  const items = offer.cost.filter((c) => c.kind === 'item').map((c) => c.id);
  if (!items.length) return row.step;
  const from = items.filter((id) => !Object.keys(tradesFor(id, {})).length).map((id) => Math.min(Infinity, ...OPEN_HUNTS
    .filter((h) => h.spawns.some((s) => (MONSTERS[s.monster].drops || []).some((d) => d.id === id))).map((h) => h.band[0])));
  return Math.min(row.step, Math.max(1, ...from));
}

/** The farm's land (src/core/farm.js PLOT_TIER_PRICES): the account's one plot tier, raised rung by rung for gold alone (hr_farm_upgrade_plot, every
    bed at once) as Farming reaches each rung's Level, so a rung waits for Farming's nights. */
export function plotRows() {
  return Object.entries(PLOT_TIER_PRICES).map(([tier, p]) => ({ what: 'plots ' + tier, step: 1, gold: p.gold, goods: true, need: { farming: p.farming },
    needs: tier > 2 ? ['plots ' + (tier - 1)] : [] }));
}

/** The Workstations (trades.js WORK_BENCHES, on sale since 2370): a company's tiers past the first, at the server's price. A tier is sold once its
    trade stands at the Level it opens recipes from, and takes its goods (bench-goods.js), so it waits for both trades' nights, never a hero's Level. */
export function benchRows() {
  const out = [];
  for (const [trade, name] of Object.entries(WORK_BENCHES.trades)) {
    WORK_BENCH_GOODS[trade].forEach((goods, k) => {
      const need = { [trade]: 1 + (k + 1) * WORK_BENCHES.levelSpan };
      for (const id of Object.keys(goods)) tradesFor(id, need);
      out.push({ what: 'bench ' + name + ' ' + (k + 2), step: 1, gold: wageListPrice(WORK_BENCHES.hours[k + 1] * 1000, 2 * WORK_BENCHES.levelSpan * (k + 1)), needs: k ? ['bench ' + name + ' ' + (k + 1)] : [], goods: true, need });
    });
  }
  return out;
}

/** The Shop's dearest row (tools, gear and seeds: the tabs a player opens first). */
export function shopTop() {
  return Math.max(...SHOP_OFFERS.filter((o) => o.table === 'supply' || o.table === 'equip').map((o) => (o.cost.find((c) => c.id === 'gold') || { amount: 0 }).amount));
}

/* HOW A COMPANY SPENDS (ASSUMED, printed with each run):
     house   buys every House row (deeds, Garden and Cellar rungs, the depot chests) the day it opens
     dummy   buys the house dummy's rungs (a row of the House, gold alone, from Level 10)
     bag     buys each hero's ten bag rungs and the Key Ring
     jewelry buys each hero the Level 15 and Level 30 rings and earrings (jewelryRows)
     bench   buys the Workstations' tiers (benchRows)
     plots   raises the farm's plot tier (plotRows; counted with the House)
     blocks  the block card's answer: 0 Not now, 1 or 2 a day (from the morning after the card is offered)
     temper  buys Temper rank 1 on every slot the day a hero reaches rankEvery */
export const POLICIES = Object.freeze({
  'takes every goal, 1 block a day': { house: true, dummy: true, bag: true, jewelry: true, bench: true, plots: true, blocks: 1, temper: true },
  'takes every goal, 2 blocks a day': { house: true, dummy: true, bag: true, jewelry: true, bench: true, plots: true, blocks: 2, temper: true },
  'the House and the dummy, Not now': { house: true, dummy: true, bag: true, jewelry: true, blocks: 0, temper: true },
  'the House, no dummy, 1 block a day': { house: true, dummy: false, bag: true, jewelry: true, blocks: 1, temper: true },
  'gold alone (runs no town job), 1 block a day': { house: true, goldOnly: true, dummy: true, bag: true, jewelry: true, blocks: 1, temper: true },
  'buys nothing (the audit\'s run)': { house: false, dummy: false, bag: false, jewelry: false, blocks: 0, temper: false },
});

/** One account of `shape` under `policy` until its heroes pass Level `to`: a row a day. `prices` plants a defect (tests). */
export function runStages(shape, policy, { to = STAGE_TO, maxDays = 60, rows = houseRows(), jewelry = jewelryRows(), benches = benchRows(), plots = plotRows(), offerDays = STANDING.offerDays, blockRow = TIME_BLOCKS.hunt, rankEvery = TEMPER_STEPS.rankEvery } = {}) {
  const heroes = SHAPES[shape].size;
  const house = [...rows.filter((r) => (policy.house || /^dummy /.test(r.what)) && (policy.dummy || !/^dummy /.test(r.what)) && (policy.house || policy.dummy) && !(policy.goldOnly && r.goods)), ...(policy.bench ? benches : []), ...(policy.plots ? plots : [])]
    .map((r) => ({ ...r, step: openLevelOf(r), goodsDay: GOODS_FROM_DAY + goodsNights(r.need, heroes === 1) }));
  const hero = [...(policy.bag ? heroRows() : []), ...(policy.jewelry ? jewelry : [])];
  const bought = new Set();
  const heroBought = new Set();
  /* what the house held takes off a hunting block (homestead-tiers.js blockOffPm, 12-targets 37) */
  const blockAt = (level, n) => houseBlockPrice(blockPriceOf(blockRow, level, n), Math.max(0, ...PROPERTY_TIERS.filter((t) => bought.has('deed ' + t.id)).map((t) => t.blockOffPm)));
  let L = 1, into = 0, purse = 0, offeredOn = null, ranks = 0;
  const out = [];
  for (let day = 1; day <= maxDays && L <= to; day++) {
    const startL = L;
    const spent = { house: 0, dummy: 0, bag: 0, jewelry: 0, bench: 0, blocks: 0, temper: 0 };
    /* the morning: the plan's block rule buys this day's blocks a hero while the purse keeps the sweep's reserve (from the day after the card) */
    let blocks = 0;
    if (policy.blocks && offeredOn !== null && day > offeredOn) {
      for (let n = 1; n <= policy.blocks; n++) {
        const g = blockAt(L, n);
        const reserve = STANDING.reserveHours * wage(levelStep(L));
        for (let h = 0; h < heroes; h++) { if (g !== null && purse - g >= reserve) { purse -= g; spent.blocks += g; blocks++; } }
      }
    }
    /* the day's hunt: DAY_H a hero plus the bought blocks' hours */
    let gross = 0, net = 0, left = DAY_H * heroes + blocks * (blockRow.blockMin / 60);
    while (left > 1e-9) {
      const h = hourOf(shape, L);
      const w = wage(levelStep(L));
      const per = h ? levelHoursOf(L) / Math.max(0.05, h.xp / 1000) : levelHoursOf(L);
      /* `left` is hero-hours: the four's heroes climb together, so a Level takes per x heroes of them */
      const take = Math.min(left, (per - into) * heroes);
      gross += take * w * (h ? h.gold : 1000) / 1000;
      net += take * w * (h ? h.net : 800) / 1000;
      into += take / heroes; left -= take;
      if (into >= per - 1e-9) { into = 0; L++; }
    }
    purse += net;
    /* the evening: Temper rank 1 the day a hero reaches it */
    if (policy.temper && ranks < Math.min(TEMPER_STEPS.ranks, Math.floor(L / rankEvery))) {
      while (ranks < Math.min(TEMPER_STEPS.ranks, Math.floor(L / rankEvery))) { ranks++; const g = heroes * temperRankGold(ranks, gearOf(L)); purse -= g; spent.temper += g; }
    }
    /* the House and the bag: cheapest open row first, the purse keeping HOUSE_RESERVE_H hours a hero */
    const reserve = HOUSE_RESERVE_H * heroes * wage(levelStep(L));
    const open = (r) => r.step <= L && r.needs.every((n) => bought.has(n)) && (!r.goods || day >= r.goodsDay);
    const heroOpen = (r) => (r.step || 1) <= L && r.needs.every((n) => heroBought.has(n));
    for (;;) {
      const cands = [
        ...house.filter((r) => !bought.has(r.what) && open(r)).map((r) => ({ r, g: r.gold, k: /^dummy /.test(r.what) ? 'dummy' : /^bench /.test(r.what) ? 'bench' : 'house' })),
        ...hero.filter((r) => !heroBought.has(r.what) && heroOpen(r)).map((r) => ({ r, g: r.gold * heroes, k: /^jewelry /.test(r.what) ? 'jewelry' : 'bag' })),
      ].sort((a, b) => a.g - b.g);
      const next = cands[0];
      if (!next || purse - next.g < reserve) break;
      purse -= next.g; spent[next.k] += next.g;
      (next.k === 'bag' || next.k === 'jewelry' ? heroBought : bought).add(next.r.what);
    }
    /* what is still open to save for tonight: House rows open now, the bag, and tomorrow's blocks once the card has come */
    const openLeft = house.filter((r) => !bought.has(r.what) && open(r)).reduce((s, r) => s + r.gold, 0)
      + hero.filter((r) => !heroBought.has(r.what) && (r.step || 1) <= L).reduce((s, r) => s + r.gold * heroes, 0);
    /* THE BLOCK CARD (time-blocks.js STANDING.offerDays; hr_time_offer_of): offered once the purse holds offerDays of the company's day of pay */
    if (offeredOn === null && purse >= offerDays * DAY_H * heroes * wage(levelStep(L))) offeredOn = day;
    const blockGoal = policy.blocks && offeredOn !== null ? heroes * [1, 2].slice(0, policy.blocks).reduce((s, n) => s + blockAt(L, n), 0) : 0;
    const spend = Object.values(spent).reduce((s, x) => s + x, 0);
    out.push({ day, fromL: startL, L, blocks, gross, kit: gross - net, net, spent, spend, purse, purseDays: purse / net,
      openLeft, idleDays: Math.max(0, purse - openLeft - blockGoal) / net, offered: offeredOn !== null && day >= offeredOn });
  }
  return out;
}

/** The band's reading: each shape's most idle purse (days of net with no goal open) on the days it stands at Levels STAGE_FROM to STAGE_TO,
    taking every goal and the block card at 1 a day. `opts` plants a defect (tests). */
export function stageReading(opts = {}) {
  const o = {};
  for (const shape of Object.keys(SHAPES)) {
    const run = runStages(shape, POLICIES['takes every goal, 1 block a day'], opts);
    o[shape] = Math.max(0, ...run.filter((r) => r.L >= STAGE_FROM && r.fromL <= STAGE_TO).map((r) => r.idleDays));
  }
  return o;
}

/* the stages the ruling names (12-targets 26): a day belongs to the stage its first Level stands in */
export const STAGES = Object.freeze([[1, 9], [10, 24], [25, 40]]);
/** Per stage: the days, net minted, what was spent and on what, the purse at the stage's end in days of net, the most idle day. */
export function stageTable(shape, policy, opts = {}) {
  const run = runStages(shape, policy, opts);
  return STAGES.map(([lo, hi]) => {
    const days = run.filter((r) => r.fromL >= lo && r.fromL <= hi);
    const sum = (f) => days.reduce((s, r) => s + f(r), 0);
    const last = days[days.length - 1];
    return { lo, hi, days: days.length, gross: sum((r) => r.gross), kit: sum((r) => r.kit), net: sum((r) => r.net),
      house: sum((r) => r.spent.house), dummy: sum((r) => r.spent.dummy), bag: sum((r) => r.spent.bag), jewelry: sum((r) => r.spent.jewelry), bench: sum((r) => r.spent.bench), blocks: sum((r) => r.spent.blocks),
      temper: sum((r) => r.spent.temper), purseDays: last ? last.purseDays : 0, purse: last ? last.purse : 0, idle: Math.max(0, ...days.map((r) => r.idleDays)) };
  });
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf('--to');
  const to = at >= 0 ? Number(argv[at + 1]) : STAGE_TO;
  if (!Number.isInteger(to) || to < 2) { console.error('stages: --to is a whole Level'); process.exit(2); }
  const k = (g) => (g >= 1e6 ? (g / 1e6).toFixed(2) + 'M' : Math.round(g / 1000).toLocaleString('en-US') + 'k');
  console.log(`WHAT GOLD BUYS, LEVEL 1 TO ${to} (lane/economy-l15): ${DAY_H} h a hero a day on the road's ground, the measured hour (ground-pay.js)`);
  console.log(`  the Shop's dearest row ${shopTop().toLocaleString('en-US')} g (tools, gear, seeds)`);
  /* THE HOUR: what a hero-hour earns and the store's bill takes, at the Levels the stages pass (MEASURED, ground-pay.js) */
  console.log('\nTHE HOUR (a hero-hour on the road\'s ground: gross / the store kit / net, gold):');
  for (const shape of Object.keys(SHAPES)) {
    console.log('  ' + shape.padEnd(9) + [1, 5, 10, 15, 20, 25, 30, 35, 40].map((L) => {
      const h = hourOf(shape, L), w = wage(levelStep(L));
      return `L${L} ${Math.round(w * h.gold / 1000).toLocaleString('en-US')}/${Math.round(w * (h.gold - h.net) / 1000).toLocaleString('en-US')}/${Math.round(w * h.net / 1000).toLocaleString('en-US')}`;
    }).join('  '));
  }
  /* THE STAGES: earned and spent, the purse at each stage's end */
  console.log('\nTHE STAGES (net minted, spent by sink, the purse at the stage\'s end in days of net, the most idle day):');
  for (const [name, p] of Object.entries(POLICIES)) {
    for (const shape of ['four', 'melee_dps', 'mage']) {
      console.log(`  ${(shape + ', ' + name).padEnd(56)} ` + stageTable(shape, p, { to }).map((s) => `L${s.lo}-${s.hi}: ${s.days} d net ${k(s.net)} spent ${k(s.house + s.dummy + s.bag + s.jewelry + s.bench + s.blocks + s.temper)}`
        + ` (House ${k(s.house)} dummy ${k(s.dummy)} bag ${k(s.bag)} jewelry ${k(s.jewelry)} Workstations ${k(s.bench)} blocks ${k(s.blocks)} Temper ${k(s.temper)}) purse ${s.purseDays.toFixed(1)} d idle ${s.idle.toFixed(1)}`).join(' | '));
    }
  }
  if (argv.includes('--days')) for (const [name, p] of Object.entries(POLICIES)) {
    for (const shape of Object.keys(SHAPES)) {
      if (!argv.includes('--all') && shape !== 'four' && shape !== 'mage' && shape !== 'melee_dps') continue;
      console.log(`\n${shape}, ${name}:`);
      for (const r of runStages(shape, p, { to })) {
        const s = r.spent;
        console.log(`  day ${String(r.day).padStart(2)} L${String(r.fromL).padStart(2)}-${String(r.L).padStart(2)}  gross ${k(r.gross).padStart(6)}  kit ${k(r.kit).padStart(5)}  net ${k(r.net).padStart(6)}`
          + `  spent ${k(r.spend).padStart(6)} (House ${k(s.house)}, dummy ${k(s.dummy)}, bag ${k(s.bag)}, jewelry ${k(s.jewelry)}, Workstations ${k(s.bench)}, blocks ${r.blocks}=${k(s.blocks)}, Temper ${k(s.temper)})`
          + `  purse ${k(r.purse).padStart(6)} = ${r.purseDays.toFixed(1)} d  open ${k(r.openLeft)}  idle ${r.idleDays.toFixed(2)} d${r.offered ? '  card' : ''}`);
      }
    }
  }
  /* EVERY SINK A PLAYER MEETS, LEVEL 1 TO 40 (12-targets 26.2): what no policy buys too, each from its own row at the server's price */
  if (argv.includes('--inventory')) {
    const { wagePrice } = await imp('src/data/wage.js');
    const { blessingPrice, resetPrice } = await imp('src/core/wage.js');
    const { BLESSING } = await imp('src/data/blessings.js');
    const { WEAPON_GLOW } = await imp('src/data/hall-works.js');
    const { SINK_RULES } = await imp('src/data/gold-sinks.js');
    const { TRAINING_GEAR, TRAINING_RULES, trainingFee } = await imp('src/data/training.js');
    const { PLOT_TIER_PRICES } = await imp('src/core/farm.js');
    const { applyFee } = await imp('src/core/imbue.js');
    const { carryFee } = await imp('src/core/carry-over.js');
    const g = (x) => Math.round(x).toLocaleString('en-US');
    const at = (f) => [10, 15, 25, 40].map((L) => `L${L} ${f(L)}`).join(', ');
    const SLOTS_ = Object.keys(GEAR_STEPS.slotPm);
    const kits = SLOTS_.reduce((s, slot) => s + ((rankQuote(slot, 1, 40) || {}).kits || 0), 0);
    console.log('\nEVERY SINK, LEVEL 1 TO 40 (the server\'s price):');
    for (const [what, price] of [
      ['the wage', at((L) => g(wage(levelStep(L))))],
      ['the Shop\'s Buy tab', `8 to ${g(shopTop())}`],
      ['bag rungs, each hero', heroRows().filter((r) => /^bag /.test(r.what)).map((r) => g(r.gold)).join(' / ') + `, ${g(heroRows().filter((r) => /^bag /.test(r.what)).reduce((s, r) => s + r.gold, 0))} for all`],
      ['Key Ring, each hero', g(KEY_RING_GOLD)],
      ['Level 15 and 30 rings and earrings, each hero', jewelryRows().map((r) => g(r.gold)).join(' / ')],
      ['the House (deeds, rungs, chests, the dummy)', houseRows().map((r) => `${r.what} L${r.step} ${g(r.gold)}${r.goods ? '+goods' : ''}`).join(', ')],
      ['hunting block 1 and 2, each hero', at((L) => g(blockPriceOf(TIME_BLOCKS.hunt, L, 1)) + ' / ' + g(blockPriceOf(TIME_BLOCKS.hunt, L, 2)))],
      ['town work blocks 1 to 4', at((L) => [1, 2, 3, 4].map((n) => g(blockPriceOf(TIME_BLOCKS.work, L, n))).join(' / '))],
      ['Talent reset, the first paid', at((L) => g(resetPrice(L, 0)))],
      [`Blessing (free under ${BLESSING.freeUntilLevel})`, at((L) => g(blessingPrice(L)))],
      ['weapon glow, each hero', WEAPON_GLOW.gold.map((w) => w.name + ' ' + at((L) => g(wagePrice(w.hoursPm, L)))).join('; ')],
      [`training yard, an hour (from ${TRAINING_RULES.minLevel})`, [10, 20, 30].map((s) => `skill ${s} ${g(trainingFee(s))}`).join(', ')],
      ['training items (12 h, 24 h)', Object.values(TRAINING_GEAR.gold).map(g).join(' / ')],
      ['farm plot tiers, a plot', Object.values(PLOT_TIER_PRICES).map((p) => `Farming ${p.farming} ${g(p.gold)}`).join(', ')],
      ['looks: powder, round, crier', ['powder', 'round', 'crier'].map((id) => id + ' ' + SINK_RULES[id].prices.map(g).join('/')).join('; ')],
      [`Temper rank 1, a whole kit (from ${TEMPER_STEPS.rankEvery})`, `${g(temperRankGold(1, 40))} gold and ${kits} kits a hero at item Level 40`],
      ['imbuement fee (from 45)', `band 45 ${g(applyFee(45))}`],
      ['carry-over, a rank II Trait (from 45)', `onto item Level 40 ${g(carryFee(GEAR_STEPS.traitSteps[1], 40))}`],
    ]) console.log(`  ${what}: ${price}`);
  }
  const w = stageReading({ to });
  console.log(`\nTHE BAND (EL-STAGE): most idle purse, Levels ${STAGE_FROM}-${STAGE_TO}, taking every goal and 1 block a day, days of net (at most ${STAGE_IDLE_MAX}): `
    + Object.entries(w).map(([s, v]) => `${s} ${v.toFixed(2)}`).join(', '));
}
