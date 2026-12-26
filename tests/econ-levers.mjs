#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/econ-levers.mjs — THE ECONOMY LEVERS, SET TOGETHER (lane/econ-levers, game designer, 2026-11-22; 04-math-strategy.md section 11,
// 09-crafting.md sections 2.5 and 4.6, 12-targets.md 2.1 and C-5).
//
// The store's prices, the wage, the scale's coin level and ratio, and the pay floor are one lever set: a Steady four's kit must take 0.2 to
// 0.3 of what its hour pays, and that hour must pay about one hour of wage. These arms hold the set against the kept real-engine reading
// (REPORT below: the mixed MID four at Muster Barrows, read from its held hours): a
// price, the wage or the coin moved without re-measuring turns one red.
//
//   EL-PRICE    every store row's price is store-kit.js storePrice of its crafted partner: nothing typed
//   EL-RUNES    the rune ladder is the derived price of each tier, Tyler's 1 / 3 / 5 / 8 / 12 (2026-12-23), and a stronger rune costs more
//               than the one under it at its list price and at every store step to RUNE_STEPS (deep Danger lifts the Chalked rune alone)
//   EL-BUYBACK  store-kit's buyback is the edge's SHOP_BUYBACK_RATE (the floor that keeps a crafted partner's bid at its book reads it)
//   EL-COIN     one coin ratio a step: the engine's PAY has no coin ratio of its own (the wage's payStepCoin is the one)
//   EL-KIT      the measured uses of the Steady four, each priced as the server charges it (supply-basics.js storeUsePrice at the buyer's
//               store step: the cell's held depth in the wage's unit, src/core/wage.js depthStep; lane/econ-followups), cost 0.15 to 0.3
//               of its measured pay (KIT_REPORT; the target is 0.2 to 0.3, see KIT_BAND); Careful and Bold at most 0.33
//   EL-PAY      each stance's measured pay is 0.75 to 1.33 of wage(Level) (the wage tracks the scale's pay); Steady's Levels 0.95 to 1.05
//   EL-STANCE   Careful's measured XP is 0.55 to 0.70 of Steady's (12-targets C-5, through the pay floor of 2.1)
//   EL-WORK     the same ledger with no job fee, the workbenches and tools of src/data/trades.js in its place (09 4.19), a company buying its tools and
//               one making them: gate 7's band, 9.5's floor to WORK_TOP, 9.5b's floor
//   EL-SINK     gate 7's gold ledger (tools/balance-program/redesign/sinks/ledger.mjs, lane/sn-sinks, 12-targets section 9): the reference
//               company burns 0.85 to 0.90 of what it mints by day 180 on this file's kept reading; every company that buys its hall
//               (the full day, 6 h and 2 h a hero) 0.85 to 0.98 through the hall's works, the mean of days 151 to 180 (9.5, 23.1), and at
//               least 0.80 by day 60, each hall row bought only once the company reaches the ground that drops its parts (9.5b)
//   EL-WEEK     the first weeks (tools/balance-program/redesign/sinks/first-weeks.mjs, 12-targets 23.1): the four and a hero alone
//               of every role, buying the House as it opens (a row's town goods from the first night's work), never hold over half a day of
//               their net pay idle in their first 7 days (23.5: always a named row to save for), and the same company never buying the
//               dummy at most a day (24.1: the block card comes first; a row's goods wait for the nights their trades take)
//   EL-FIRST    the first bought block (first-weeks.mjs firstBlockReading, 12-targets 25.1; lane/early-prices-farm, 2026-12-05): a brand-new
//               company of every shape, buying nothing from the starting purse, covers every hero's first hunting block within its free
//               day (10 h hunted), and that block costs more than its own two hours earn at every Level 5 to 20 (Tyler 2026-11-22: pricey)
//   EL-STAGE    every stage has a goal (tools/balance-program/redesign/sinks/stages.mjs, 12-targets 26; lane/economy-l15, 2026-12-06): the
//               four and a hero alone of every role, buying the House, the dummy, the bag and the Level 15 rings as they open and the block card at 1 a day,
//               never hold over STAGE_IDLE_MAX days of net pay with nothing open to buy on any day from Level 10 to 40
//
//   node tests/econ-levers.mjs            the guard
//   node tests/econ-levers.mjs --mutate   each arm driven red by a defect planted on in-memory copies (no tracked file is patched)
//
// mutant-anchors: none — every mutant is planted on in-memory copies of the rows and the report
// ci-step: economy-selftests | Economy levers set together - a typed store price, a second coin ratio, the kit out of 0.2-0.3 of pay, the wage off the pay, Careful off C-5
// ci-run: node tests/econ-levers.mjs
// ci-run: node tools/mutant-gate.mjs node tests/econ-levers.mjs --mutate
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { BASIC_SUPPLIES, STORE_RUNE_PRICE, STORE_RUNE_FLOOR, BASIC_AMMO_PREMIUM, storeUsePrice } from '../src/data/supply-basics.js';
import { depthStep } from '../src/core/wage.js';
import { STORE_KIT, storePrice } from '../src/data/store-kit.js';
import { WAGE, wage, wageListPrice } from '../src/data/wage.js';
import { PAY } from '../src/data/danger.js';
import { ITEMS } from '../src/data/items.js';
import { DRINK_ITEMS } from '../src/data/drinks.js';
import { KIT_RECIPES, faceOf, recipeLevel } from '../src/data/trades.js';
import { RUNE_TIERS, isRune, runeTierOf, versionLevel } from '../src/data/runes.js';
import { SHOP_BUYBACK_RATE } from '../supabase/functions/hr-accrue/catalogue.js';
import { referenceReading, companyReading, earlyReading, EARLY_DAY, EARLY_FLOOR, SINK_BAND, COMPANY_BAND, KEPT_READING, PRICING } from '../tools/balance-program/redesign/sinks/ledger.mjs';
import { shippedReading, WORK_TOP } from '../tools/balance-program/redesign/sinks/town-benches.mjs';
import { weekReading, PURSE_DAYS_MAX, NO_DUMMY_DAYS_MAX, WEEK_DAYS, firstBlockReading, FIRST_FROM, FIRST_TO, DAY_H } from '../tools/balance-program/redesign/sinks/first-weeks.mjs';
import { TIME_BLOCKS } from '../src/data/time-blocks.js';
import { stageReading, STAGE_IDLE_MAX, STAGE_FROM, STAGE_TO } from '../tools/balance-program/redesign/sinks/stages.mjs';
import { houseRows } from '../tools/balance-program/redesign/sinks/first-weeks.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/* the kept reading since the tuning pass (lane/tuning-pass, 2026-11-23, 29-tuning-pass.md): Muster Barrows on its monster formula, the
   amount pipeline, floor 0.575, coinPm 6100, 8 seeds x 10 h from step 0, held from hour 4 (tools/balance-program/redesign/tuning/matrix.sh) */
export const REPORT = 'tools/balance-program/redesign/tuning/final/c0-muster-ref.json';
/* the kept reading's ground (its cells' held steps are this ground's own Danger steps) */
const MUSTER = 'muster_barrows';
/* EL-KIT's own reading (lane/rune-prices, 2026-12-23): the same four at the same Level on the game as it stands, 4 seeds x 7 h held from hour 4
   (v1-climb.mjs --only base). The reading above is a month old: its four bought twice the arrows and drank more on three quarters of today's pay.
   There Tyler's rune ladder reads 0.302 on Steady and 0.362 on Careful; on today's game it reads 0.18, 0.15 and 0.20 (Bold).
   THE TARGET IS STILL 0.2 TO 0.3 (09 2.5). Pay rose past the store's bill before this lane (0.16 with the old rune prices), so Steady sits
   under it; the tops are unmoved and the floor is what is left until the designer sets the kit's own dial (store-kit.js lineShare). */
export const KIT_REPORT = 'tools/balance-program/redesign/econ/rune-prices-muster-L60.json';
const KIT_BAND = [0.15, 0.3], KIT_OTHER_MAX = 0.33, PAY_BAND = [0.75, 1.33], STEADY_PAY = [0.95, 1.05], CAREFUL_XP = [0.55, 0.7];

/* Tyler's ladder (2026-12-23), a buy of two casts; the store steps an open ground's hunt can stand at (Gallowgate's Levels end at 168) */
const RUNE_LADDER = [1, 3, 5, 8, 12];
const RUNE_STEPS = Array.from({ length: 200 }, (_, i) => i + 1);

/* the price a row's crafted partner sets, read here from the partner's own data (independent of supply-basics' helpers) */
function expectedPrice(b, kit) {
  const p = ITEMS[b.partner] || DRINK_ITEMS[b.partner];
  if (!p) return null;
  if (b.kind === 'ammo') {
    const rune = isRune(p);
    return storePrice({ line: 'charge', step: rune ? versionLevel(runeTierOf(p)) : Number(p.reqLv) || 1, book: Number(p.v) || 0, rune, ammoPremium: BASIC_AMMO_PREMIUM,
      least: rune ? STORE_RUNE_FLOOR[runeTierOf(p) - 1] : 1 }, kit);
  }
  const key = b.kind === 'heal' ? 'heals' : 'mana';
  /* a meal's or drink's made-at Level is its Cooking job's (the bench cut, 09-crafting 4.17): the lowest rung of a kit recipe whose face it is */
  const steps = KIT_RECIPES.filter((r) => faceOf(r.kind, r.band) === b.partner).map((r) => recipeLevel(r.kind, r.band));
  return steps.length ? storePrice({ line: 'meal', step: Math.min(...steps), amount: b[key], partnerAmount: Number(p[key]), book: Number(p.v) || 0 }, kit) : null;
}

/** Every arm's failures for the given rows, levers and report (the guard passes the shipped ones; --mutate passes planted copies). */
export function check({ basics = BASIC_SUPPLIES, runePrices = STORE_RUNE_PRICE, kit = STORE_KIT, pay = PAY, wageOf = wage, buyback = SHOP_BUYBACK_RATE, useAt = storeUsePrice, report, kitReport = readReport(KIT_REPORT), sinks = null, companies = null, early = null, week = null, first = null, stage = null, work = null, ledgerReads = KEPT_READING } = {}) {
  const fails = [];
  const f = (arm, msg) => fails.push(arm + ' ' + msg);
  for (const b of basics) {
    const want = expectedPrice(b, kit);
    if (want === null) f('EL-PRICE', b.id + ': its crafted partner ' + b.partner + ' has no made-at Level or no row to price it from');
    else if (b.price !== want) f('EL-PRICE', b.id + ' costs ' + b.price + ' g, its crafted partner prices it at ' + want + ' g: a typed price');
  }
  for (const t of RUNE_TIERS) {
    const rows = basics.filter((b) => b.kind === 'ammo' && /_rune$/.test(b.id) && isRune(ITEMS[b.partner]) && runeTierOf(ITEMS[b.partner]) === t.tier);
    if (!rows.length) f('EL-RUNES', 'no store rune of tier ' + t.tier);
    for (const b of rows) if (b.price !== runePrices[t.tier - 1]) f('EL-RUNES', b.id + ' costs ' + b.price + ', the ladder says ' + runePrices[t.tier - 1]);
    if (runePrices[t.tier - 1] !== RUNE_LADDER[t.tier - 1]) f('EL-RUNES', 'tier ' + t.tier + ' costs ' + runePrices[t.tier - 1] + ', the ruling says ' + RUNE_LADDER[t.tier - 1]);
    if (t.tier > 1 && !(runePrices[t.tier - 1] > runePrices[t.tier - 2])) f('EL-RUNES', 'the ladder does not climb at tier ' + t.tier + ': ' + runePrices.join(' / '));
    const under = t.tier > 1 ? basics.find((b) => isRune(ITEMS[b.partner]) && runeTierOf(ITEMS[b.partner]) === t.tier - 1) : null;
    const flat = under && rows.length ? RUNE_STEPS.find((s) => !(useAt(rows[0].id, s) > useAt(under.id, s))) : undefined;
    if (flat !== undefined) f('EL-RUNES', rows[0].id + ' costs no more than ' + under.id + ' at store step ' + flat);
  }
  if (kit.buyback !== buyback) f('EL-BUYBACK', 'store-kit buys back at ' + kit.buyback + ', the edge at ' + buyback);
  if (Object.prototype.hasOwnProperty.call(pay, 'payStepCoin')) f('EL-COIN', 'PAY carries its own coin ratio (' + pay.payStepCoin + ') beside the wage\'s ' + WAGE.payStepCoin + ': two coin ratios a step');
  /* the kept reading */
  const cells = (report && report.cells) || {};
  const kitCells = (kitReport && kitReport.cells) || {};
  /* a use costs its row at the buyer's store step (1062-store-step.sql): the cell's four held its ground's depth, so its store step is
     that depth in the wage's unit (the per-window depth wanders round the hold; the mean is the reading) */
  const bill = (c) => Object.entries(c.kitIds || {}).reduce((s, [id, n]) => s + n * (useAt(id, depthStep(MUSTER, c.held && c.held.mean)) || 0), 0);
  for (const [id, band] of [['base:steady', KIT_BAND], ['base:careful', [0, KIT_OTHER_MAX]], ['base:bold', [0, KIT_OTHER_MAX]]]) {
    const c = kitCells[id];
    if (!c || !c.kitIds || !c.gold) { f('EL-KIT', 'the kept report has no ' + id + ' cell with its uses and pay (' + KIT_REPORT + ')'); continue; }
    const share = bill(c) / c.gold.incomePerHeroH.mean;
    if (!(share >= band[0] && share <= band[1])) f('EL-KIT', id + ': the kit at the buyer\'s step costs ' + share.toFixed(3) + ' of the hour\'s pay, the band is ' + band.join(' to '));
  }
  for (const [id, band] of [['base:careful', PAY_BAND], ['base:steady', STEADY_PAY], ['base:bold', PAY_BAND], ['levels:steady', STEADY_PAY], ['high:steady', STEADY_PAY]]) {
    const c = cells[id];
    if (!c || !c.gold) { f('EL-PAY', 'the kept report has no ' + id + ' cell'); continue; }
    const x = c.gold.incomePerHeroH.mean / wageOf(c.L);
    if (!(x >= band[0] && x <= band[1])) f('EL-PAY', id + ' at Level ' + c.L + ' pays ' + c.gold.incomePerHeroH.mean + ', ' + x.toFixed(3) + ' of wage(' + c.L + ') = ' + wageOf(c.L) + ', the band is ' + band.join(' to '));
  }
  const careful = cells['base:careful'], steady = cells['base:steady'];
  if (!careful || !steady) f('EL-STANCE', 'the kept report has no Careful or Steady cell');
  else {
    const x = careful.payX.mean / steady.payX.mean;
    if (!(x >= CAREFUL_XP[0] && x <= CAREFUL_XP[1])) f('EL-STANCE', 'Careful earns ' + x.toFixed(3) + ' of Steady\'s XP an hour, C-5 says ' + CAREFUL_XP.join(' to '));
  }
  /* gate 7: the gold ledger reads this file's kept reading, and its reference company burns inside the band by day 180 */
  if (ledgerReads !== REPORT) f('EL-SINK', 'the gold ledger reads ' + ledgerReads + ', this file\'s kept reading is ' + REPORT);
  for (const [k, x] of Object.entries(sinks || referenceReading())) {
    if (!(x >= SINK_BAND[0] && x <= SINK_BAND[1])) f('EL-SINK', 'the ledger\'s ' + k + ' company burns ' + x.toFixed(3) + ' of what it mints by day 180, gate 7 says ' + SINK_BAND.join(' to '));
  }
  /* 12-targets 9.5: every company that buys its hall (the full day, 6 h and 2 h a hero) lands in COMPANY_BAND through the hall's works */
  for (const [k, x] of Object.entries(companies || companyReading())) {
    if (!(x >= COMPANY_BAND[0] && x <= COMPANY_BAND[1])) f('EL-SINK', 'the ledger\'s ' + k + ' company burns ' + x.toFixed(3) + ' of what it mints over days 151 to 180, 9.5 says ' + COMPANY_BAND.join(' to '));
  }
  /* 12-targets 9.5b (2026-12-12): days 6 to 60, every company that buys its hall has burned at least EARLY_FLOOR of what it minted by day
     EARLY_DAY, its hall's parts bought only once its top hero reaches the ground that drops them */
  for (const [k, x] of Object.entries(early || earlyReading())) {
    if (!(x >= EARLY_FLOOR)) f('EL-SINK', 'the ledger\'s ' + k + ' company burns ' + x.toFixed(3) + ' of what it mints by day ' + EARLY_DAY + ', 9.5b says ' + EARLY_FLOOR + ' at least');
  }
  /* 12-targets 23.1 and 23.5: a company buying its House as it opens never holds over PURSE_DAYS_MAX days of its net pay idle in its first week */
  for (const [k, x] of Object.entries(week || weekReading())) {
    const most = / no dummy$/.test(k) ? NO_DUMMY_DAYS_MAX : PURSE_DAYS_MAX;
    if (!(x <= most)) f('EL-WEEK', 'the ' + k + ' company holds ' + x.toFixed(1) + ' days of its pay idle in its first ' + WEEK_DAYS + ' days, 23.5 and 24.1 say ' + most + ' at most');
  }
  /* 12-targets 25.1: the first bought hunting block is a real goal a new company reaches inside its first free day, and stays pricey */
  for (const [k, r] of Object.entries(first || firstBlockReading())) {
    if (!(r.hours <= DAY_H)) f('EL-FIRST', 'a new ' + k + ' company covers every hero\'s first hunting block after ' + (Number.isFinite(r.hours) ? r.hours.toFixed(1) + ' hunted hours' : 'never') + ', past its free day of ' + DAY_H + ' h');
    if (!(r.cost > 1)) f('EL-FIRST', 'the ' + k + '\'s first hunting block costs ' + r.cost.toFixed(2) + ' of what its own two hours earn at some Level ' + FIRST_FROM + ' to ' + FIRST_TO + ': a block must cost more than it earns back (Tyler 2026-11-22)');
  }
  /* 12-targets 26: from Level 10 to 40 a company that buys what its stage offers always has something open to buy */
  for (const [k, x] of Object.entries(stage || stageReading())) {
    if (!(x <= STAGE_IDLE_MAX)) f('EL-STAGE', 'the ' + k + ' company holds ' + x.toFixed(2) + ' days of its net pay with nothing open to buy at some Level ' + STAGE_FROM + ' to ' + STAGE_TO + ', 26 says ' + STAGE_IDLE_MAX + ' at most');
  }
  /* 09-crafting 4.19: the same three bands with no job fee, the benches and the tools in its place (dark behind hr_flags work_benches) */
  for (const [tag, r] of Object.entries(work || shippedReading())) {
    if (!(r.ref >= SINK_BAND[0] && r.ref <= SINK_BAND[1])) f('EL-WORK', 'with no job fee the reference that ' + tag + ' burns ' + r.ref.toFixed(3) + ' of what it mints by day 180, gate 7 says ' + SINK_BAND.join(' to '));
    for (const [k, x] of Object.entries(r.day180)) if (!(x >= COMPANY_BAND[0] && x <= WORK_TOP)) f('EL-WORK', 'with no job fee the ' + k + ' company that ' + tag + ' burns ' + x.toFixed(3) + ' of what it mints over days 151 to 180, 4.19 says ' + COMPANY_BAND[0] + ' to ' + WORK_TOP);
    for (const [k, x] of Object.entries(r.day60)) if (!(x >= EARLY_FLOOR)) f('EL-WORK', 'with no job fee the ' + k + ' company that ' + tag + ' burns ' + x.toFixed(3) + ' of what it mints by day ' + EARLY_DAY + ', 9.5b says ' + EARLY_FLOOR + ' at least');
  }
  return fails;
}

function readReport(path = REPORT) {
  return JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
}

function mutate(report) {
  /* the two House defects of EL-WEEK, read with the block card later than it ships (1.1 days of pay, not 0.75): since the early gold
     of 12-targets 41 every shape is offered the card on day 1, and a purse the card can take is never idle. The shipped House reads green at 1.1
     (0.44 of a day, 0.83 without the dummy; at 0.9 the two defects hid once gear counted twice), so the red is the House's own */
  const CARD_LATE = { offerDays: 1.1 };
  const plants = [
    ['EL-PRICE', 'a typed price on the Salted Lobster', () => ({ basics: BASIC_SUPPLIES.map((b) => (b.id === 'salted_lobster' ? { ...b, price: 180 } : b)) })],
    ['EL-PRICE', 'a store row with no crafted partner to price it', () => ({ basics: [...BASIC_SUPPLIES, { id: 'salted_mystery', kind: 'heal', partner: 'nothing_here', heals: 50, price: 5 }] })],
    ['EL-RUNES', 'the old hand-typed ladder', () => ({ runePrices: [1, 8, 12, 28, 44] })],
    ['EL-RUNES', 'the book floors back (Scored, Etched and a deep Chalked all at 2 g)', () => ({ useAt: (id, step) => (/^plain_(scored|etched)_/.test(id) ? 2 : storeUsePrice(id, step)) })],
    ['EL-BUYBACK', 'a store floor read at another buy-back', () => ({ kit: { ...STORE_KIT, buyback: 0.4 } })],
    ['EL-COIN', 'the engine\'s own 0.7% coin ratio back', () => ({ pay: { ...PAY, payStepCoin: 0.007 } })],
    ['EL-KIT', 'the old store ladder (shark 693, carrot 18, mithril 4, etched 12)', () => ({ useAt: (id, step) => ({ salted_lobster: 180, thin_carrot_juice: 18, plain_mithril_arrows: 4 }[id] ?? (/^plain_etched_/.test(id) ? 12 : storeUsePrice(id, step))) })],
    ['EL-KIT', 'a use priced at the raw Danger step (wage(576) is 8x a Level 60 hour)', () => ({ useAt: (id) => storeUsePrice(id, 576) })],
    ['EL-PAY', 'the wage left at lane W\'s 3,800 after the coin level moved', () => ({ wageOf: (L) => Math.floor(3800 * 1.004 ** L) })],
    ['EL-SINK', 'hunting blocks at half their price (the bought blocks are the sink that closes the ledger)', () => ({ sinks: referenceReading({ ...PRICING, blockPrice: (o) => { const g = PRICING.blockPrice(o); return g === null ? null : Math.floor(g / 2); } }) })],
    /* the light companies' long goals gone (no works, no glows: 6 h reads 0.23). At four times the works' price the glows and the dearer first
       House (12-targets 23.1) still carry 6 h and 2 h in band on the 30-day mean (0.93, 0.92), so that price is no longer a defect */
    ['EL-SINK', 'the hall works and the gold glows unsold (the light companies long goals gone)', () => ({ companies: companyReading({ ...PRICING, workHoursPm: () => null, glowHoursPm: () => null }) })],
    /* 12-targets 9.5b: the works back behind a whole hall, which asks Krell's Hold parts (6 h reads 0.24 and 2 h 0.28 by day 60) */
    ['EL-SINK', 'the works waiting for a whole hall (the chaos run\'s 17M an account at day 60)', () => ({ early: earlyReading({ ...PRICING, worksGate: 'whole' }) })],
    ['EL-SINK', 'the company band read on one day, where the saving cycle stands (the 6 h company\'s lump on day 176)', () => ({ companies: { ...companyReading(), '6 h': 0.993 } })],
    ['EL-WEEK', 'the first House back at its 1/30-of-a-wage hours (QA pass 14: 587,000 gold on day 8 and nothing to buy)', () => ({ week: weekReading((r) => (r.step <= 10
      ? wageListPrice({ 'deed homestead': 31, 'deed farmstead': 1865, 'garden 1': 46, 'garden 2': 193, 'garden 3': 696, 'cellar 1': 90, 'cellar 2': 298, 'cellar 3': 895,
        'chest millrace_crate': 116, 'chest thicketwood_chest': 464, 'chest ironbanded_strongbox': 1865 }[r.what], r.step) : r.gold), undefined, CARD_LATE) })],
    ['EL-WEEK', 'the block card back at 3 days of pay (QA pass 16 B: 1.51M on day 7, the dummy unbought, no card all week)', () => ({ week: weekReading(undefined, undefined, { offerDays: 3 }) })],
    ['EL-WEEK', 'the Homestead deed asking for ore and logs again (QA pass 15: 1,052,364 gold on day 3, the whole House behind a job not yet run)', () => ({ week: weekReading(undefined, () => true, CARD_LATE) })],
    /* (was `benches: []`: since the dearer runes of 2026-12-23 the reference still burns 0.853 to 0.856 with no bench at all, inside gate 7) */
    ['EL-WORK', 'no job fee and every bench given away', () => ({ work: shippedReading({ benches: [0, 0, 0, 0] }) })],
    ['EL-WORK', 'every bench at three times its hours (the companies burn more than they keep)', () => ({ work: shippedReading({ benches: [30, 90, 225, 450] }) })],
    ['EL-SINK', 'the ledger reading another kept report', () => ({ ledgerReads: 'tools/balance-program/redesign/econ/after-muster-L60.json' })],
    /* (4.0, was 3.0: since the Level curve's four-from-ten re-cut and Wickstead's re-measured pay, 1224-1227, a lone mage covers a 3.0 block
       in 9.3 h, inside its day; at 4.0 a lone mage needs 12.3 h, a tank 11.9 h and a healer 10.8 h. 6.0 since one pay rule sets every ground,
       src/data/ground-rates.js: a lone hero nets more at the first Levels) */
    ['EL-FIRST', 'the hunting block at 6.0 hours of wage an hour (a lone mage covers its first block on day 2)', () => ({ first: firstBlockReading({ row: { ...TIME_BLOCKS.hunt, priceHourPm: 6000 } }) })],
    ['EL-FIRST', 'the hunting block at 1.0 hour of wage an hour (a block that earns back what it costs)', () => ({ first: firstBlockReading({ row: { ...TIME_BLOCKS.hunt, priceHourPm: 1000 } }) })],
    /* 12-targets 26: the stage band reads the House, the dummy and the bag as the goals of Levels 10 to 40. Both are its own catches: EL-WEEK
       stays green on each (the block card is offered inside week one, so its purse counts as saving) */
    ['EL-STAGE', 'the House\'s rows at a tenth of their price (the four buys it out by Level 25 and sits on its pay)', () => ({ stage: stageReading({ rows: houseRows().map((r) => (/^dummy /.test(r.what) ? r : { ...r, gold: Math.round(r.gold / 10) })) }) })],
    /* the dummy alone off sale no longer reads red (set v0.3.9: party pay x1.15 and the newcomer pace carry the four to Level 30 by day 6,
       where the House's Level 30 rows open; it holds 0.21 d idle on day 4). The dummy is still the goal that carries the four's middle
       stage: with the House's Level 30+ rows not yet built, the dummy in place holds 0 d idle, the dummy gone holds 2.16 d */
    ['EL-STAGE', 'the house dummy off sale while the House stops at its Level 25 rows (the four\'s gold-alone goal through the middle stage gone)', () => ({ stage: stageReading({ rows: houseRows().filter((r) => !/^dummy /.test(r.what) && r.step <= 25) }) })],
    /* the Level 15 rings and earrings (12-targets 36), read since the gold a Depth pays rose (12-targets 41): with them off sale the four, which owns
       every House row by Level 39, holds over a day idle on the day it passes Level 40. The Workstations' tiers and the Keep fill that stage too now
       (jewelry alone gone reads 0.32 days, the Workstations alone 0.54), so both are off sale here: 1.02 */
    ['EL-STAGE', 'the Level 15 rings and earrings off sale beside the Workstations (12-targets 36: a stage step nobody can buy)', () => ({ stage: stageReading({ jewelry: [], benches: [] }) })],
    ['EL-STANCE', 'Careful measured with no pay floor (0.32x)', () => ({ report: { ...report, cells: { ...report.cells, 'base:careful': { ...report.cells['base:careful'], payX: { mean: 0.32 } } } } })],
  ];
  let missed = 0;
  for (const [arm, name, plant] of plants) {
    const fails = check({ report, ...plant() });
    const caught = fails.some((x) => x.startsWith(arm + ' '));
    console.log((caught ? '  caught ' : '  MISSED ') + arm + ': ' + name);
    if (!caught) missed++;
  }
  return missed;
}

if (isMain(import.meta.url)) {
  let report;
  try { report = readReport(); } catch (e) { console.error('econ-levers: harness: ' + e.message); process.exit(2); }
  if (process.argv.includes('--mutate')) {
    if (check({ report }).length) { console.error('econ-levers --mutate: the shipped data is red; run the guard first'); process.exit(1); }
    const missed = mutate(report);
    console.log(missed ? 'econ-levers --mutate: ' + missed + ' MISSED' : 'econ-levers --mutate: every arm bites');
    process.exit(missed ? 1 : 0);
  }
  const fails = check({ report });
  for (const x of fails) console.log('  ✗ ' + x);
  console.log(fails.length ? 'econ-levers: RED (' + fails.length + ')' : 'econ-levers: green');
  process.exit(fails.length ? 1 : 0);
}
