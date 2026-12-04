#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/vendor-one-price.mjs — ONE NPC SALE PRICE: WHAT THE SELL TAB PAYS IS WHAT DISPATCH, THE SHOP'S BIDS AND SELL-TO-COVER PAY
//   (the pre-EA Security review 2026-12-04, Part A, F1; lane/sec-fix-a).
//
//   node tests/vendor-one-price.mjs            the rules
//   node tests/vendor-one-price.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: db-replay-17 | One NPC sale price - vendor_sell's price in the edge's own modules equals the replayed vendor and cover tables, item by item
// ci-run: node tests/vendor-one-price.mjs
// ci-run: node tools/mutant-gate.mjs node tests/vendor-one-price.mjs --mutate
//
// mutant-anchors: src/data/loot-sale.js supabase/functions/hr-accrue/catalogue.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// THE FINDING. Two runtimes price one sale. The edge's vendor_sell and vendor_sell_many pay catalogue.js vendorPriceOf over src/data
// as the deploy packs it: every ground pack, shipped or staged. The SQL doors (hr_loot_dispatch, hr_shop_view's bids, sell-to-cover,
// the analyzer) pay hr_hunt_vendor_value and hr_hunt_cover_items, which tools/gen-hunt-sessions.mjs renders in the WHOLE VIEW
// (tools/pack/whole.mjs: the base and the shipped packs) and a pack's ship file moves. `gen-hunt-sessions --check` compares the SQL with
// the whole view only, so it was green while 17 items had two prices (Grave Dust 13 at Dispatch, 19 at the Sell tab; a tier-6 Tally
// prize 109 against 76): the staged packs' grounds and the Catacomb wings (read at x1, not their pack's 0.7) set the edge's income dial.
// The fix: a staged ground prices no live sale (src/data/loot-sale.js reads the open grounds), and a cut ground reads its source's dial.
//
// RULES (the replayed chain on PGlite, booted once; the edge's modules imported from `base`, the repository or a planted temp copy)
//   VP-1  ONE PRICE: for every item the server catalogue knows (hr_items), the edge's vendorPriceOf equals hr_hunt_vendor_value's unit
//         (0 when the table has no row: the vendor buys nothing the SQL doors would not), every vendor row names a known item, and every
//         hr_hunt_cover_items unit (sell-to-cover; no row today, held to the same price the day one lands) equals it too
//   VP-3  A PACK'S LOOT AT ITS PACK'S DIAL, ON EVERY GROUND (staged ones measured as if open, so the day they ship is right): a ground
//         that places only one pack's monsters (its own rooms, its keyed hall, a ground cut from its rooms) reads that pack's income dial
//   VP-0  CONTROL: the tables hold hundreds of rows, a dialed drop is among them, and some staged ground exists to be left out
//
// WHAT IT CANNOT PROVE: the deployed edge's bytes (tests/edge-bundle.mjs pins the bundle's hash; the Coordinator checks the live
// payload_sha256 at deploy). A pack shipped between whole files is covered: its own file's moved rows are in the replay.
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';
import { bootReplay } from './schema-replay.mjs';

/* The chain's tables, read once for every run of the rules (they are the SQL doors' truth; no mutant plants in a migration). */
let TABLES = null;
async function tables() {
  if (TABLES) return TABLES;
  const { db } = await bootReplay({});
  const q = async (s) => (await db.query(s)).rows;
  TABLES = {
    items: (await q('select item_id from public.hr_items order by item_id')).map((r) => r.item_id),
    vendor: new Map((await q('select item_id, unit::text as unit from public.hr_hunt_vendor_value')).map((r) => [r.item_id, Number(r.unit)])),
    cover: (await q('select item_id, unit::text as unit from public.hr_hunt_cover_items order by item_id')).map((r) => ({ id: r.item_id, unit: Number(r.unit) })),
  };
  await db.close?.();
  return TABLES;
}

/* mutant-rules-start */
async function pure(base) {
  const fails = [];
  const imp = (f) => import(pathToFileURL(join(base, f)).href);
  const CAT = await imp('supabase/functions/hr-accrue/catalogue.js');
  const { ITEMS } = await imp('src/data/items.js');
  const LS = await imp('src/data/loot-sale.js');
  const { HUNT_GROUNDS, HALL_GROUNDS, OPEN_GROUNDS } = await imp('src/data/hunt-grounds.js');
  const { GROUND_PACKS } = await imp('src/data/grounds/index.js');
  const T = await tables();
  const edge = (id) => CAT.vendorPriceOf(ITEMS, id) || 0;

  // VP-0 CONTROL
  const staged = Object.keys(HUNT_GROUNDS).filter((g) => !Object.prototype.hasOwnProperty.call(OPEN_GROUNDS, g));
  if (T.items.length < 300 || T.vendor.size < 300 || !T.items.some((id) => Object.prototype.hasOwnProperty.call(LS.SALE_FIT_PM, id) && T.vendor.has(id)) || !staged.length) {
    fails.push(`VP-0 CONTROL: ${T.items.length} items, ${T.vendor.size} vendor rows, ${staged.length} staged grounds: nothing to compare (or no staged ground to leave out)`);
    return fails;
  }

  // VP-1 ONE PRICE
  const known = new Set(T.items);
  const two = [];
  for (const id of T.items) {
    const sql = T.vendor.has(id) ? T.vendor.get(id) : 0;
    if (edge(id) !== sql) two.push(`${id}: Dispatch/Shop ${sql}, Sell tab ${edge(id)}`);
  }
  for (const id of T.vendor.keys()) if (!known.has(id)) two.push(`${id}: a vendor row for an item hr_items does not know`);
  for (const c of T.cover) if (edge(c.id) !== c.unit) two.push(`${c.id}: sell-to-cover ${c.unit}, Sell tab ${edge(c.id)}`);
  if (two.length) fails.push(`VP-1 ${two.length} prices differ between the SQL doors and the Sell tab (${T.items.length} items): ${two.slice(0, 8).join('; ')}`);

  // VP-3 A PACK'S LOOT AT ITS PACK'S DIAL
  const placed = (g) => (g.pockets || []).flatMap((p) => [...(p.pack || []), ...(p.spawns || []), ...(p.adds || [])].map((s) => s.monster));
  const owner = new Map();
  for (const p of GROUND_PACKS) for (const id of [...Object.keys(p.monsters || {}), ...Object.keys((p.hall && p.hall.monsters) || {})]) owner.set(id, p);
  const off = [];
  let judged = 0;
  for (const [gid, g] of Object.entries({ ...HUNT_GROUNDS, ...HALL_GROUNDS })) {
    const ms = [...new Set(placed(g))];
    const packs = new Set(ms.map((m) => owner.get(m)));
    const [p] = packs;
    if (!ms.length || packs.size !== 1 || !p || !p.gpFit) continue;
    judged++;
    const want = Math.round(1000 * p.gpFit.k), got = LS.dialPmOf(gid, g);
    if (got !== want) off.push(`${gid} (${p.id}'s monsters) sells their loot at ${got} permille, its pack's dial is ${want}`);
  }
  if (!judged) fails.push('VP-3 CONTROL: no ground places one pack\'s monsters alone: the rule reads nothing');
  else if (off.length) fails.push(`VP-3 ${off.length} ground(s) sell a pack's loot off its pack's income dial: ${off.join('; ')}`);
  return fails;
}

const MUTANTS = [
  ['a staged ground prices a live sale again (VP-1)', 'src/data/loot-sale.js',
    "import { OPEN_GROUNDS, OPEN_HALL_GROUNDS } from './hunt-grounds.js';",
    "import { HUNT_GROUNDS as OPEN_GROUNDS, HALL_GROUNDS as OPEN_HALL_GROUNDS } from './hunt-grounds.js';"],
  ['the Catacomb wings sell at x1, not their pack\'s dial (VP-3)', 'src/data/loot-sale.js', 'GROUND_GP_FIT[g.hall || g.rosterGround || gid]', 'GROUND_GP_FIT[g.hall || gid]'],
  ['the edge sells loot without the income dial (VP-1)', 'supabase/functions/hr-accrue/catalogue.js', 'const dialed = dialedSale(whole, id);', 'const dialed = whole;'],
  ['the edge caps no sale at half the shop\'s price (VP-1)', 'supabase/functions/hr-accrue/catalogue.js',
    'return unit > 0 ? Math.min(bid, Math.max(1, Math.floor(SHOP_BUYBACK_RATE * unit))) : bid;', 'return bid;'],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/vendor-one-price.mjs', pure, mutants: MUTANTS, copy: ['supabase/functions'],
  green: 'one NPC sale price: the Sell tab pays what Dispatch, the Shop\'s bids and sell-to-cover pay on every item, and a pack\'s loot sells at its pack\'s dial on every ground' })
  .then((code) => process.exit(code));
