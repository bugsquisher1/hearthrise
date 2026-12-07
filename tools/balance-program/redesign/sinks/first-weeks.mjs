#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/sinks/first-weeks.mjs — WHERE GOLD SITS IN THE FIRST TWO WEEKS (the designer, lane/qa14-econ, 2026-12-04;
//   12-targets section 23.1; QA pass 14 player B: 587,000 gold at Level 36 on day 8 alone, a four 300,000 to 400,000 a day at Levels 5 to 19,
//   and nothing to buy but 400-gold deeds).
//
//   node tools/balance-program/redesign/sinks/first-weeks.mjs [--days 14]
//
// The 180-day ledger (ledger.mjs) reads the Muster four's kept hour at every Level, which pays a Level 10 1.6 times what the bronze grounds
// pay the bar a new company is given, and buys its hall whatever the Levels. This model is the first fortnight's: each day every hero hunts
// its day on the ground the advice sends it to, and the account buys its House as it opens.
//
//   MEASURED  the hour: src/data/ground-pay.js through src/core/gold-estimate.js payPm (the given bar, Steady, from its hold), on the ground
//             that pays the shape most at its Level (the road's pick, 12-targets 22.6): Level XP over the hours table, gold before supplies and
//             net of the store's bill, each over the wage at the Level. A Level is levelHoursOf(L) / that XP share hunted hours.
//   PRICED    every House row as the server sells it: deeds (src/data/shops.js PROPERTY_HOURS_PM), the rungs of every room on sale
//             (homestead-tiers.js ROOM_RUNGS less HELD_HOME_ROOMS), the depot chests (STORAGE_CHESTS), each at its own price, and the
//             house dummy's ladder (gold-sinks.js house_dummy: gold alone, behind the Homestead, from the Level training opens)
//   ASSUMED   a row is bought once the top hero's Level reaches its step (the Level its materials' band opens: homestead-tiers.js header)
//             and the purse keeps HOUSE_RESERVE_H hours of wage a hero after it; no hunting block (the block card comes at 3 days of pay,
//             9.3), no Temper (it opens at 40), no market
//   PLAYED    (lane/qa15-econ, QA pass 15 player A: a four held 486,449 on day 1 and 1,052,364 on day 3 with nothing bought) a row that
//             asks a town good waits for the first night's work, GOODS_FROM_DAY: a company hunts its day before any hero works. The model
//             bought the whole first House on day 1 while play could buy nothing (the deed asked for ore and logs and every row sat behind it)
//
//   PLAYED    (lane/qa16-design, QA pass 16 player B: 1.51M on day 7, the 270k Farmstead held back by its goods) a row's goods wait for the
//             nights their trades take (tradesFor, goodsNights: Willow Logs need Woodcutting 21, three nights of one hero), and a company
//             that never buys the dummy is read too: the dummy was the model's whole gold-alone week, and QA never bought it
//
// THE BAND (12-targets 23.1, 23.5 and 24.1, guarded by tests/econ-levers.mjs EL-WEEK): a company that buys its House as it opens holds at most
// PURSE_DAYS_MAX days of its own net pay IDLE (no House row open to it to save for) on any day of the first WEEK_DAYS, the four and a hero
// alone of every role: there is always a named row to save for. A purse saving for an open row is not idle. The same company never buying
// the dummy holds at most NO_DUMMY_DAYS_MAX: from the day the block card is offered (time-blocks.js STANDING.offerDays of pay) bought time is
// its named goal. READ-ONLY: prints, writes nothing.
// Exit 0 when it ran, 2 on a bad argument.
// ═════════════════════════════════════════════════════════════════════════
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from '../../../../tests/_is-main.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..', '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

const { wage, wageListPrice } = await imp('src/data/wage.js');
const { levelStep, blockPriceOf } = await imp('src/core/wage.js');
const { levelHoursOf } = await imp('src/data/core-model.js');
const { START_CURRENCY } = await imp('src/data/start-kit.js');
const { payPm } = await imp('src/core/gold-estimate.js');
const { GROUND_PAY } = await imp('src/data/ground-pay.js');
const { PROPERTY_TIERS, ROOM_RUNGS, HELD_HOME_ROOMS, STORAGE_CHESTS } = await imp('src/data/homestead-tiers.js');
const { PROPERTY_HOURS_PM, SHOP_OFFERS } = await imp('src/data/shops.js');
const { SINK_RULES } = await imp('src/data/gold-sinks.js');
const { TRAINING_RULES } = await imp('src/data/training.js');
const { jobRecipes, tradeLevel } = await imp('src/core/trades.js');
const { TRADE_LEVERS } = await imp('src/data/trades.js');
const { CROPS } = await imp('src/data/gathering.js');
const { WORK_DAY } = await imp('src/data/work-day.js');
const { STANDING, TIME_BLOCKS } = await imp('src/data/time-blocks.js');

/* WHEN A ROW'S GOODS CAN BE MADE (QA pass 16 player B, 12-targets 24.1: the model opened every goods row on day 2, so Willow Logs and Steel
   Bars "came" the first night and the four always had a row to save for, while play waited days on them and the purse piled up). A good is
   made by its job's trade at the rung its band opens (trades.js rungs: band b at trade Level 1 + b x span), and by its inputs' trades the same;
   a crop by Farming at its own Level; a good no job or crop makes (pelts, gems, thread) drops in the hunt and waits for nothing. A trade climbs
   by a hero's whole town day a night (work-day.js freeMin, the full XP window). A four works its trades side by side, so a row waits for its
   slowest trade; a hero alone works them one after another, so it waits for all of them. */
const RECIPES = jobRecipes();
const NIGHT_XP = (WORK_DAY.freeMin / 60) * TRADE_LEVERS.table.xpPerHour;
const nightsTo = (lv) => { let n = 0; while (tradeLevel(n * NIGHT_XP) < lv) n++; return n; };
/** { trade: Level } a good needs, through its inputs (the band's rung, a crop's own Level); {} for a good the hunt drops. */
export function tradesFor(item, out = {}) {
  const r = RECIPES.filter((x) => x.face === item).sort((a, b) => a.band - b.band)[0];
  const crop = Object.values(CROPS).find((c) => c && (c.prod || c.id) === item);
  if (crop) out.farming = Math.max(out.farming || 1, crop.req || 1);
  if (!r) return out;
  out[r.trade] = Math.max(out[r.trade] || 1, 1 + r.band * TRADE_LEVERS.rungs.span);
  for (const k of Object.keys(r.inputs || {})) tradesFor(k, out);
  return out;
}
/** The nights of work before a row's goods can be made: `alone` one hero works its trades in turn, else side by side. */
export function goodsNights(need, alone) {
  const n = Object.values(need).map(nightsTo);
  return n.length ? (alone ? n.reduce((s, x) => s + x, 0) : Math.max(...n)) : 0;
}

/* the band (12-targets 23.5: half a day, so a first day with nothing open to buy, which idles a whole day of pay, is red) */
export const WEEK_DAYS = 7;
export const PURSE_DAYS_MAX = 0.5;
/* ...and a company that never buys the dummy (12-targets 24.1): at most a day of its net pay idle, because the block card (STANDING.offerDays of
   pay) comes before a second day piles up. QA pass 16 B held 1.51M on day 7 with the card at 3 days and never saw it */
export const NO_DUMMY_DAYS_MAX = 1.0;
/* the purse a player keeps after a House buy, hours of wage a hero (its food money) */
export const HOUSE_RESERVE_H = 2;
/* THE FIRST NIGHT'S WORK (QA pass 15 player A, 12-targets 23.5): a company hunts its day first and its heroes work in town after it
   (work-day.js: a hero hunts or works, never both), so a row that asks a town good waits for the goods that night's jobs bring: day 2 */
export const GOODS_FROM_DAY = 2;
/* the hunted day a hero (CLAUDE.md section 1: 10 h) */
export const DAY_H = 10;
/* the shapes read: the starter four, and each role alone (gold-estimate.js shapesOf) */
export const SHAPES = Object.freeze({ four: { size: 4, role: null }, melee_dps: { size: 1, role: 'melee_dps' }, ranger: { size: 1, role: 'ranger' },
  mage: { size: 1, role: 'mage' }, healer: { size: 1, role: 'healer' }, tank: { size: 1, role: 'tank' } });

const PAST_HOLD = 4000;
/** The House as the server sells it, cheapest-first within its step: { what, step, gold, goods }, `goods` true for a row that asks a town
    good besides gold. The house dummy's ladder is a House row too (gold-sinks.js house_dummy: gold alone, behind the Homestead, used from
    the Level training opens). `price` plants a defect, `deedGoods` a deed's goods (tests). */
export function houseRows(price = (r) => r.gold, deedGoods = (id) => (SHOP_OFFERS.find((o) => o.id === 'property.' + id) || { cost: [] }).cost.some((c) => c.kind === 'item')) {
  const out = [];
  const asks = (cost) => Object.keys(cost).some((k) => k !== 'gold');
  /* the trades a row's goods need (tradesFor), merged; a deed planted with goods it does not ask (tests) asks the old ore and logs */
  const needOf = (ids) => ids.reduce((o, id) => tradesFor(id, o), {});
  const deedNeed = (id) => {
    const items = (SHOP_OFFERS.find((o) => o.id === 'property.' + id) || { cost: [] }).cost.filter((c) => c.kind === 'item').map((c) => c.id);
    return deedGoods(id) ? needOf(items.length ? items : ['copper_ore', 'normal_log']) : {};
  };
  /* a row needs the deed of every tier it asks for (a rung its room's and its own gate's, a chest its tier's) and the row before it */
  const deed = (tier) => (tier > 0 && PROPERTY_HOURS_PM[PROPERTY_TIERS[tier].id] ? ['deed ' + PROPERTY_TIERS[tier].id] : []);
  PROPERTY_TIERS.forEach((t, i) => {
    if (PROPERTY_HOURS_PM[t.id]) out.push({ what: 'deed ' + t.id, step: t.step, gold: wageListPrice(PROPERTY_HOURS_PM[t.id], t.step), goods: deedGoods(t.id), need: deedNeed(t.id), needs: deed(i - 1) });
    for (const room of t.rooms) if (!HELD_HOME_ROOMS.includes(room)) (ROOM_RUNGS[room] || []).forEach((r, n) => out.push({ what: room + ' ' + (n + 1), step: r.step, gold: r.cost.gold, goods: asks(r.cost), need: needOf(Object.keys(r.cost).filter((k) => k !== 'gold')), needs: [...deed(i), ...deed(r.tier || 0), ...(n ? [room + ' ' + n] : [])] }));
  });
  STORAGE_CHESTS.forEach((c, n) => out.push({ what: 'chest ' + c.id, step: PROPERTY_TIERS[c.tier].step, gold: c.cost.gold, goods: asks(c.cost), need: needOf(Object.keys(c.cost).filter((k) => k !== 'gold')), needs: [...deed(c.tier), ...(n ? ['chest ' + STORAGE_CHESTS[n - 1].id] : [])] }));
  const home = deed(PROPERTY_TIERS.findIndex((t) => t.id === TRAINING_RULES.houseTier));
  SINK_RULES.house_dummy.prices.forEach((g, n) => out.push({ what: 'dummy ' + (n + 1), step: TRAINING_RULES.minLevel, gold: g, goods: false, need: {}, needs: [...home, ...(n ? ['dummy ' + n] : [])] }));
  return out.map((r) => ({ ...r, gold: price(r) }));
}

/** The best hour `shape` has at Level L: the open ground that pays it most (half XP, half net, from its hold), its xp/gold/net permille. */
export function hourOf(shape, L) {
  const s = SHAPES[shape];
  let best = null;
  for (const g of Object.keys(GROUND_PAY)) {
    const p = payPm(g, { level: L, size: s.size, role: s.role, own: 0, open: PAST_HOLD });
    if (!p) continue;
    const score = p.xp + p.net;
    if (!best || score > best.score) best = { ground: g, score, ...p };
  }
  return best;
}

/** One account of `shape` over `days` days: a row a day. */
export function runWeeks(shape, days = 14, price, deedGoods, firstNight = false, { skip = null, offerDays = STANDING.offerDays } = {}) {
  const heroes = SHAPES[shape].size;
  let offered = false;
  /* the day each row's goods can first be in hand: the first night's work, and the nights its trades take (firstNight: every good on day 2, the old model) */
  const rows = houseRows(price, deedGoods).filter((r) => !skip || !skip.test(r.what)).map((r) => ({ ...r, goodsDay: GOODS_FROM_DAY + (firstNight ? 0 : goodsNights(r.need, heroes === 1)) }));
  const bought = new Set();
  let L = 1, into = 0, purse = 0;
  const out = [];
  for (let day = 1; day <= days; day++) {
    let gross = 0, net = 0, left = DAY_H;
    const startL = L;
    while (left > 1e-9) {
      const h = hourOf(shape, L);
      const w = wage(levelStep(L));
      const per = h ? levelHoursOf(L) / Math.max(0.05, h.xp / 1000) : levelHoursOf(L);
      const take = Math.min(left, per - into);
      gross += heroes * take * w * (h ? h.gold : 1000) / 1000;
      net += heroes * take * w * (h ? h.net : 800) / 1000;
      into += take; left -= take;
      if (into >= per - 1e-9) { into = 0; L++; }
    }
    purse += net;
    let house = 0;
    const reserve = HOUSE_RESERVE_H * heroes * wage(levelStep(L));
    /* a row is OPEN when its step is reached, what it needs is held, and its town goods (if any) have had the nights of work they take */
    const open = (r) => r.step <= L && r.needs.every((n) => bought.has(n)) && (!r.goods || day >= r.goodsDay);
    for (;;) {
      const next = rows.filter((r) => !bought.has(r.what) && open(r)).sort((a, b) => a.gold - b.gold)[0];
      if (!next || purse - next.gold < reserve) break;
      purse -= next.gold; house += next.gold; bought.add(next.what);
    }
    const nextRow = rows.filter((r) => !bought.has(r.what) && open(r)).sort((a, b) => a.gold - b.gold)[0]
      || rows.filter((r) => !bought.has(r.what) && r.needs.every((n) => bought.has(n))).sort((a, b) => a.step - b.step || a.gold - b.gold)[0] || null;
    /* THE BLOCK CARD (9.3, time-blocks.js STANDING.offerDays; hr_time_offer_of): offered once the purse holds offerDays x the free hunting day x
       the wage at each hero's Level. From then bought hunting time is a named goal the purse can always go to */
    offered = offered || purse >= offerDays * DAY_H * heroes * wage(levelStep(L));
    /* IDLE GOLD: a purse with a House row open to it (its step reached, what it needs held, its goods made) is saving for that row, and one the
       block card has been offered to has bought time to spend on; one with neither is idle */
    const saving = (!!nextRow && open(nextRow)) || offered;
    out.push({ day, fromL: startL, L, gross, kit: gross - net, net, house, purse, purseDays: purse / net, idleDays: saving ? 0 : purse / net,
      offered, waitDays: saving && nextRow ? nextRow.gold / net : null, bought: bought.size, of: rows.length, next: nextRow });
  }
  return out;
}

/* THE PLAYER WHO NEVER BUYS THE DUMMY (QA pass 16 player B, 12-targets 24.1: 1.51M on day 7, the dummy's 1.4M ladder unbought and the
   block card, at 3 days of pay, never offered in the week): the band holds for a company that skips it too, its purse's only gold-alone goal
   then the bought time the card offers */
export const SKIPS = Object.freeze({ '': null, ' no dummy': /^dummy /, });

/** The band's reading: each shape's most IDLE purse (no House row open to save for, no block card offered) in days of its net over the first
    WEEK_DAYS, buying every row and skipping the dummy. `opts` plants a defect (tests: { offerDays }). */
export function weekReading(price, deedGoods, opts = {}) {
  const o = {};
  for (const shape of Object.keys(SHAPES)) for (const [tag, skip] of Object.entries(SKIPS)) {
    o[shape + tag] = Math.max(...runWeeks(shape, WEEK_DAYS, price, deedGoods, false, { skip, ...opts }).map((r) => r.idleDays));
  }
  return o;
}

/* THE FIRST BOUGHT BLOCK (lane/early-prices-farm, the designer, 2026-12-05; 12-targets 25.1, guarded by tests/econ-levers.mjs EL-FIRST).
   "A Level 1 hero's first block is 51,724 gold, 16 times the starting purse" is true and is the wrong yardstick: a new hero has its whole free
   day (DAY_H) before a block can add anything, and the block is priced at the Level it has reached when it wants one. So the band reads a
   brand-new company that buys nothing: from the account's starting purse, the hours it hunts until its purse covers the day's first hunting
   block for EVERY hero at the Level it stands at (`hours`: at most DAY_H, so the first block is reached inside the first free day), and the
   first block over the two hours it adds earn back at every Level FIRST_FROM to FIRST_TO (`cost`: over 1, so it stays "pretty pricey",
   Tyler 2026-11-22, even for the best-paid shape). Pay is the measured hour hourOf reads (ground-pay.js, the given bar, from its hold). */
export const FIRST_FROM = 5, FIRST_TO = 20;
/** `{ shape: { hours, L, cost } }` for `row` (a TIME_BLOCKS row, the hunting block by default): Infinity when the purse never covers it. */
export function firstBlockReading({ row = TIME_BLOCKS.hunt } = {}) {
  const o = {};
  for (const shape of Object.keys(SHAPES)) {
    const heroes = SHAPES[shape].size;
    let purse = START_CURRENCY.gold, t = 0, hours = Infinity, at = null;
    /* Level by Level: the hour is one rate inside a Level, so the purse crosses a Level's price at one instant, or not inside it */
    for (let L = 1; L <= 4 * FIRST_TO && hours === Infinity; L++) {
      const h = hourOf(shape, L), w = wage(levelStep(L));
      const per = h ? levelHoursOf(L) / Math.max(0.05, h.xp / 1000) : levelHoursOf(L);
      const rate = heroes * w * (h ? h.net : 800) / 1000, want = heroes * blockPriceOf(row, L, 1);
      if (purse >= want) { hours = t; at = L; break; }
      if (rate > 0 && purse + rate * per >= want) { hours = t + (want - purse) / rate; at = L; break; }
      purse += rate * per; t += per;
    }
    let cost = Infinity;
    for (let L = FIRST_FROM; L <= FIRST_TO; L++) {
      const h = hourOf(shape, L);
      if (h && h.net > 0) cost = Math.min(cost, blockPriceOf(row, L, 1) / ((row.blockMin / 60) * wage(levelStep(L)) * h.net / 1000));
    }
    o[shape] = { hours, L: at, cost };
  }
  return o;
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf('--days');
  const days = at >= 0 ? Number(argv[at + 1]) : 14;
  if (!Number.isInteger(days) || days < 1) { console.error('first-weeks: --days is a whole number'); process.exit(2); }
  const k = (g) => Math.round(g / 1000).toLocaleString('en-US') + 'k';
  const rows = houseRows();
  console.log(`THE FIRST WEEKS (lane/qa14-econ, qa15-econ, qa16-design): a company buying its House as its goods come, ${DAY_H} h a hero a day, no blocks bought; the band: an idle purse (no House row open to save for, no block card offered) at most ${PURSE_DAYS_MAX} days of net pay over days 1 to ${WEEK_DAYS}, ${NO_DUMMY_DAYS_MAX} never buying the dummy`);
  console.log('  the House on sale: ' + rows.map((r) => `${r.what} L${r.step} ${k(r.gold)}`).join(', ') + `  (all ${k(rows.reduce((s, r) => s + r.gold, 0))})`);
  for (const shape of Object.keys(SHAPES)) {
    console.log(`\n${shape}:`);
    for (const r of runWeeks(shape, days)) {
      console.log(`  day ${String(r.day).padStart(2)}  L${String(r.fromL).padStart(2)}-${String(r.L).padStart(2)}  gross ${k(r.gross).padStart(6)}  supplies ${k(r.kit).padStart(5)}  House ${k(r.house).padStart(6)}  purse ${k(r.purse).padStart(6)} = ${r.purseDays.toFixed(1)} days ${r.idleDays ? "idle  " : "saving"}  rows ${r.bought}/${r.of}  next ${r.next ? r.next.what + ' L' + r.next.step + ' ' + k(r.next.gold) : 'none'}`);
    }
  }
  console.log('\nfour, never buying the dummy:');
  for (const r of runWeeks('four', days, undefined, undefined, false, { skip: SKIPS[' no dummy'] })) {
    console.log(`  day ${String(r.day).padStart(2)}  L${String(r.fromL).padStart(2)}-${String(r.L).padStart(2)}  net ${k(r.net).padStart(6)}  House ${k(r.house).padStart(6)}  purse ${k(r.purse).padStart(6)} = ${r.purseDays.toFixed(1)} days ${r.idleDays ? 'idle  ' : r.offered ? 'blocks' : 'saving'}  next ${r.next ? r.next.what + ' ' + k(r.next.gold) : 'none'}`);
  }
  const w = weekReading();
  console.log('\nTHE BAND: most idle purse over days 1 to ' + WEEK_DAYS + ', days of net pay: ' + Object.entries(w).map(([s, v]) => `${s} ${v.toFixed(1)}`).join(', '));
  const fb = firstBlockReading();
  console.log(`THE FIRST BLOCK (EL-FIRST): hours hunted until the purse covers every hero's first hunting block (at most ${DAY_H}), and the least first block over the two hours it adds earn at Levels ${FIRST_FROM}-${FIRST_TO} (over 1): `
    + Object.entries(fb).map(([s, v]) => `${s} ${v.hours.toFixed(1)} h at L${v.L}, x${v.cost.toFixed(2)}`).join(', '));
}
