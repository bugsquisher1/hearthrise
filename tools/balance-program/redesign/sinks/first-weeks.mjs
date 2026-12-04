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
// THE BAND (12-targets 23.1 and 23.5, guarded by tests/econ-levers.mjs EL-WEEK): a company that buys its House as it opens holds at most
// PURSE_DAYS_MAX days of its own net pay IDLE (no House row open to it to save for) on any day of the first WEEK_DAYS, the four and a hero
// alone of every role: there is always a named row to save for. A purse saving for an open row is not idle. READ-ONLY: prints, writes nothing.
// Exit 0 when it ran, 2 on a bad argument.
// ═════════════════════════════════════════════════════════════════════════
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from '../../../../tests/_is-main.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..', '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

const { wage, wageListPrice } = await imp('src/data/wage.js');
const { levelStep } = await imp('src/core/wage.js');
const { levelHoursOf } = await imp('src/data/core-model.js');
const { payPm } = await imp('src/core/gold-estimate.js');
const { GROUND_PAY } = await imp('src/data/ground-pay.js');
const { PROPERTY_TIERS, ROOM_RUNGS, HELD_HOME_ROOMS, STORAGE_CHESTS } = await imp('src/data/homestead-tiers.js');
const { PROPERTY_HOURS_PM, SHOP_OFFERS } = await imp('src/data/shops.js');
const { SINK_RULES } = await imp('src/data/gold-sinks.js');
const { TRAINING_RULES } = await imp('src/data/training.js');

/* the band (12-targets 23.5: half a day, so a first day with nothing open to buy, which idles a whole day of pay, is red) */
export const WEEK_DAYS = 7;
export const PURSE_DAYS_MAX = 0.5;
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
  /* a row needs the deed of every tier it asks for (a rung its room's and its own gate's, a chest its tier's) and the row before it */
  const deed = (tier) => (tier > 0 && PROPERTY_HOURS_PM[PROPERTY_TIERS[tier].id] ? ['deed ' + PROPERTY_TIERS[tier].id] : []);
  PROPERTY_TIERS.forEach((t, i) => {
    if (PROPERTY_HOURS_PM[t.id]) out.push({ what: 'deed ' + t.id, step: t.step, gold: wageListPrice(PROPERTY_HOURS_PM[t.id], t.step), goods: deedGoods(t.id), needs: deed(i - 1) });
    for (const room of t.rooms) if (!HELD_HOME_ROOMS.includes(room)) (ROOM_RUNGS[room] || []).forEach((r, n) => out.push({ what: room + ' ' + (n + 1), step: r.step, gold: r.cost.gold, goods: asks(r.cost), needs: [...deed(i), ...deed(r.tier || 0), ...(n ? [room + ' ' + n] : [])] }));
  });
  STORAGE_CHESTS.forEach((c, n) => out.push({ what: 'chest ' + c.id, step: PROPERTY_TIERS[c.tier].step, gold: c.cost.gold, goods: asks(c.cost), needs: [...deed(c.tier), ...(n ? ['chest ' + STORAGE_CHESTS[n - 1].id] : [])] }));
  const home = deed(PROPERTY_TIERS.findIndex((t) => t.id === TRAINING_RULES.houseTier));
  SINK_RULES.house_dummy.prices.forEach((g, n) => out.push({ what: 'dummy ' + (n + 1), step: TRAINING_RULES.minLevel, gold: g, goods: false, needs: [...home, ...(n ? ['dummy ' + n] : [])] }));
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
export function runWeeks(shape, days = 14, price, deedGoods) {
  const heroes = SHAPES[shape].size;
  const rows = houseRows(price, deedGoods);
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
    /* a row is OPEN when its step is reached, what it needs is held, and its town goods (if any) have had a night's work to come */
    const open = (r) => r.step <= L && r.needs.every((n) => bought.has(n)) && (!r.goods || day >= GOODS_FROM_DAY);
    for (;;) {
      const next = rows.filter((r) => !bought.has(r.what) && open(r)).sort((a, b) => a.gold - b.gold)[0];
      if (!next || purse - next.gold < reserve) break;
      purse -= next.gold; house += next.gold; bought.add(next.what);
    }
    const nextRow = rows.filter((r) => !bought.has(r.what) && open(r)).sort((a, b) => a.gold - b.gold)[0]
      || rows.filter((r) => !bought.has(r.what) && r.needs.every((n) => bought.has(n))).sort((a, b) => a.step - b.step || a.gold - b.gold)[0] || null;
    /* IDLE GOLD: a purse with a House row open to it (its step reached, what it needs held, its goods made) is saving for that row; one with none is idle */
    const saving = !!nextRow && open(nextRow);
    out.push({ day, fromL: startL, L, gross, kit: gross - net, net, house, purse, purseDays: purse / net, idleDays: saving ? 0 : purse / net,
      waitDays: saving ? nextRow.gold / net : null, bought: bought.size, of: rows.length, next: nextRow });
  }
  return out;
}

/** The band's reading: each shape's most IDLE purse (no House row open to save for) in days of its net over the first WEEK_DAYS. */
export function weekReading(price, deedGoods) {
  const o = {};
  for (const shape of Object.keys(SHAPES)) o[shape] = Math.max(...runWeeks(shape, WEEK_DAYS, price, deedGoods).map((r) => r.idleDays));
  return o;
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  const at = argv.indexOf('--days');
  const days = at >= 0 ? Number(argv[at + 1]) : 14;
  if (!Number.isInteger(days) || days < 1) { console.error('first-weeks: --days is a whole number'); process.exit(2); }
  const k = (g) => Math.round(g / 1000).toLocaleString('en-US') + 'k';
  const rows = houseRows();
  console.log(`THE FIRST WEEKS (lane/qa14-econ, qa15-econ): a company buying its House as it opens, ${DAY_H} h a hero a day, no blocks; the band: an idle purse (no House row open to save for) at most ${PURSE_DAYS_MAX} days of net pay over days 1 to ${WEEK_DAYS}`);
  console.log('  the House on sale: ' + rows.map((r) => `${r.what} L${r.step} ${k(r.gold)}`).join(', ') + `  (all ${k(rows.reduce((s, r) => s + r.gold, 0))})`);
  for (const shape of Object.keys(SHAPES)) {
    console.log(`\n${shape}:`);
    for (const r of runWeeks(shape, days)) {
      console.log(`  day ${String(r.day).padStart(2)}  L${String(r.fromL).padStart(2)}-${String(r.L).padStart(2)}  gross ${k(r.gross).padStart(6)}  supplies ${k(r.kit).padStart(5)}  House ${k(r.house).padStart(6)}  purse ${k(r.purse).padStart(6)} = ${r.purseDays.toFixed(1)} days ${r.idleDays ? "idle  " : "saving"}  rows ${r.bought}/${r.of}  next ${r.next ? r.next.what + ' L' + r.next.step + ' ' + k(r.next.gold) : 'none'}`);
    }
  }
  const w = weekReading();
  console.log('\nTHE BAND: most idle purse over days 1 to ' + WEEK_DAYS + ', days of net pay: ' + Object.entries(w).map(([s, v]) => `${s} ${v.toFixed(1)}`).join(', '));
}
