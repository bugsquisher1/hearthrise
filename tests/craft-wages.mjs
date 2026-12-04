#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/craft-wages.mjs — WHAT A HERO'S TIME PAYS AT THE SHOP, PER SKILL ROW (designer 2026-11-01, lane/c-craft-economy).
//
// The bug class: the shop paid more for a hero's hour at a bench than the game pays for an hour of anything else. A blind panel made
// 97,937 g from crafting against 15,200 g from hunting in 27 hours; measured on the real settle and sale, an Iron Bar made by one hero
// from the rock paid 27,000 g/h at Smithing 15 against about 3,000 g/h hunting at the same hours played, and a forged piece sold below its
// own metal. Hunting drives most income (balance ruling 10-25 §1); every skill still pays, and each step down the chain pays more.
//
// THE BENCH CUT (09-crafting.md 4.17; lane/bench-cut-data-guards, 2026-11-28). A hero's town hour is a job's now, so the arms read the
// jobs (src/core/trades.js jobRecipes) where their rule outlived the bench, each with a floor on its subjects, and the rest retired:
//   W-RAW, W-CHAIN   the ceiling on a town hour's wage: tests/vendor-shop-arbitrage.mjs JOB LOOP, every good's sale at most its inputs' plus
//                    floorShare of the hunted hour for its work, on the shipped books and with each book planted at 10,000,000 (M9 to M12)
//   W-FORGE          a reforge's sale over its inputs: no work row makes worn gear (tests/catalogue-coherence.mjs C17)
//   W-TAX, W-COAL    the public bench's fee and the coal nodes' rungs: gone with the bench and the nodes
//   W-RUNE's faucet  a job's runes against its blanks: the JOB LOOP's
//
//   W-STEP    refining pays more an hour than selling the raw stack: a bar, a plank (a meal pays its job's fee and is made to eat or to list)
//   W-ROOM    a cooked fish's bid sits under the store's price for the same heal, so a cook can undercut the store on the Weighhouse
//   W-USE     Bronze Arrows, Coarse Whetstones and Chalked Runes stay priced at nothing: made for your own use
//   W-BENCH   a house bench is a long goal (Tyler 2026-11-01): each bench room's first rung costs at least a week's money, rungs climb,
//             and the shop row and the ladder agree
//   W-RUNE    the rune ladder (Tyler 2026-11-05): every deeper rune has a store row and bids under its price, so a crafter can list under the
//             store
//
//   node tests/craft-wages.mjs            the shipped data
//   node tests/craft-wages.mjs --mutate   each arm driven red by a planted defect on the live objects (a frozen table through the copy it reads: LADDER)
//
// Exit: 0 green · 1 a finding or a mutant escaped · 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Craft wages - what a skill row pays at the shop"):
//  THE CRAFT WAGE (designer 2026-11-01, src/data/items.js BULK_GOODS): a hero's hour at the rock and the bench pays
//  under hunting at the hours it takes to reach, each step down the chain pays more, a forged piece sells above its
//  metal, a cook can list under the store, a house bench is a long goal. --mutate plants seventeen defects, each CAUGHT by its arm.
// ════════════════════════════════════════════════════════════════════════
import { isMain as isEntryModule } from './_is-main.mjs';
import { ITEMS } from '../src/data/items.js';
import { jobRecipes, tradeCatalogue } from '../src/core/trades.js';
import { BASIC_SUPPLIES } from '../src/data/supply-basics.js';
import { ROOM_RUNGS } from '../src/data/homestead-tiers.js';
import { SHOP_OFFERS } from '../src/data/shops.js';
import { vendorPriceOf } from '../supabase/functions/hr-accrue/catalogue.js';
import { isRune, runeTierOf } from '../src/data/runes.js';

/* The least each arm must have in front of it: an arm over nothing is red, never a pass. */
const FLOOR = Object.freeze({ 'W-STEP': 10, 'W-ROOM': 9, 'W-RUNE': 24 });
const SELF_USE = Object.freeze(['bronze_arrows', 'coarse_whetstone', 'chalked_earth_rune', 'chalked_water_rune', 'chalked_fire_rune',
  'chalked_ice_rune', 'chalked_poison_rune', 'chalked_rupture_rune']);

/* The shop's bid, as the engine prices it; --mutate may plant one item's bid in BID (empty on a plain run). A rune's book no longer
   moves its bid: the store's buy-back caps it at half the store row (catalogue.js SHOP_UNIT_PRICE), and lane/econ-levers (f4457ee4d,
   2026-11-22) took the rune rows from 1/8/12/28/44 g to wage prices, so a plant on a rune's `v` stopped biting. */
const BID = {};
const bid = (id) => (Object.prototype.hasOwnProperty.call(BID, id) ? BID[id] : vendorPriceOf(ITEMS, id));
/* The room ladder W-BENCH reads: the shipped ROOM_RUNGS itself, swapped whole for a planted ladder by --mutate. Its rungs are frozen
   (lane prices-wage-hours), so a plant written into them threw in strict mode and a swallowed throw left it a no-op. */
const LADDER = { rungs: ROOM_RUNGS };
/* The rooms that free their skill from the public bench's tax, and the least their first rung may cost: about 17 h of hunting at the
   10-31 pace for the Kitchen, 31 h for the Forge and the Workshop (the priority board's 2026-11-01 bench table). */
const BENCH_ROOMS = Object.freeze({ kitchen: 40000, forge: 75000, workshop: 75000, library: 60000 });

export function check(only = null) {
  const fails = [];
  const seen = { 'W-STEP': 0, 'W-ROOM': 0, 'W-RUNE': 0 };
  const cat = tradeCatalogue(), jobs = jobRecipes(cat).filter((r) => !only || only(r));
  const madeBy = new Map(jobs.map((r) => [r.face, r]));
  /* what one hero's hour of the whole chain pays at the shop, gold */
  const rate = (r) => (bid(r.face) * 1e6) / cat.kinds[r.kind].workUh;
  for (const r of jobs) {
    /* refining: one gathered input, a good the job takes no fee on (bars and planks) */
    const ins = Object.keys(r.inputs), raw = ins.length === 1 ? madeBy.get(ins[0]) : null;
    if (!raw || Object.keys(raw.inputs).length || cat.kinds[r.kind].final || !['smithing', 'woodcrafting'].includes(r.trade)) continue;
    seen['W-STEP']++;
    if (rate(r) <= rate(raw)) fails.push(`W-STEP ${r.id}: refined pays ${Math.round(rate(r))} g/h, the raw stack ${Math.round(rate(raw))}: nobody would refine for the shop`);
  }
  /* W-ROOM: a cooked fish against the store row that heals no more than it does */
  const heals = BASIC_SUPPLIES.filter((b) => b.kind === 'heal').sort((a, b) => a.heals - b.heals);
  for (const r of jobs) {
    const it = ITEMS[r.face];
    if (r.trade !== 'cooking' || !(Number(it && it.heals) > 0)) continue;
    seen['W-ROOM']++;
    const store = heals.filter((b) => b.heals <= Number(it.heals)).pop();
    if (store && bid(r.face) >= store.price) fails.push(`W-ROOM ${r.face}: the shop bids ${bid(r.face)} g, the store sells ${store.n} (${store.heals} HP) at ${store.price} g: no cook can list under the store`);
  }
  /* W-RUNE: every rune a job makes above the first rung, against the store row a crafter has to beat. */
  for (const r of jobs.filter((x) => isRune(ITEMS[x.face]) && runeTierOf(ITEMS[x.face]) > 1)) {
    seen['W-RUNE']++;
    const store = BASIC_SUPPLIES.find((b) => b.partner === r.face);
    if (!store) fails.push(`W-RUNE ${r.face}: no store row, and every spendable rune has a store partner`);
    else if (bid(r.face) >= store.price) fails.push(`W-RUNE ${r.face}: the shop bids ${bid(r.face)} g and the store sells ${store.n} at ${store.price} g: no crafter can list under the store`);
  }
  for (const [arm, n] of Object.entries(seen)) if (n < FLOOR[arm]) fails.push(`${arm} judged ${n} rows, under its floor of ${FLOOR[arm]}: the arm went hollow`);
  for (const id of SELF_USE) if (bid(id) !== 0) fails.push(`W-USE ${id}: the shop bids ${bid(id)} g; it is made for your own use (the recipe says so)`);
  for (const [room, least] of Object.entries(BENCH_ROOMS)) {
    const rungs = LADDER.rungs[room];
    if (rungs[0].cost.gold < least) fails.push(`W-BENCH ${room}: the first rung costs ${rungs[0].cost.gold} g, under ${least} g`);
    rungs.forEach((r, i) => {
      if (i && r.cost.gold <= rungs[i - 1].cost.gold) fails.push(`W-BENCH ${room} rung ${i + 1} costs no more than the one below it`);
      const offer = SHOP_OFFERS.find((o) => o.id === 'room.' + room + '.' + (i + 1));
      const gold = offer && offer.cost.find((c) => c.id === 'gold');
      if (!gold || gold.amount !== r.cost.gold) fails.push(`W-BENCH ${room} rung ${i + 1}: the shop row says ${gold && gold.amount}, the ladder ${r.cost.gold}`);
    });
  }
  return fails;
}

function mutate() {
  const results = [];
  const run = (name, arm, plant) => {
    const undo = plant();
    try { results.push([name, check().some((f) => f.startsWith(arm))]); } finally { undo(); }
  };
  const control = check();
  if (control.length) { console.error('MUTATE CONTROL: the tree is not clean:\n  ' + control.join('\n  ')); process.exit(2); }
  const setField = (id, k, v) => { const had = Object.prototype.hasOwnProperty.call(ITEMS[id], k); const was = ITEMS[id][k]; ITEMS[id][k] = v; return () => { if (had) ITEMS[id][k] = was; else delete ITEMS[id][k]; }; };
  /* an arm with nothing in front of it is red, each on its own floor */
  for (const [arm, gone] of [['W-STEP', (r) => r.trade !== 'smithing'], ['W-ROOM', (r) => r.trade !== 'cooking'], ['W-RUNE', (r) => r.trade !== 'runecutting']]) {
    results.push([arm + ' judges nothing (its trade left the jobs)', check(gone).some((f) => f.startsWith(arm + ' judged '))]);
  }
  run('an Oak Plank that pays less than the log time it takes', 'W-STEP shaft_b1', () => setField('oak_plank', 'v', 5));
  run('an Iron Bar that pays less than the ore time it takes', 'W-STEP bar_b1', () => setField('iron_bar', 'v', 5));
  /* a bid planted where the check reads it (BID): a rune's book is under the store's buy-back cap, and a meal's under its Cook set's share
     (lane/qa7-work: a set lands an hour of meals, catalogue.js jobCapped), so `v` no longer moves either */
  const price = (id, g) => () => { BID[id] = g; return () => { delete BID[id]; }; };
  run('Cooked Pikeperch bid over the Salted Trout the store sells', 'W-ROOM cooked_pikeperch', price('cooked_pikeperch', 500));
  run('the shop bids a Graven Rune at its store price (no room to list under it)', 'W-RUNE graven_ice_rune: the shop bids', price('graven_ice_rune', BASIC_SUPPLIES.find((b) => b.partner === 'graven_ice_rune').price));
  run('Bronze Arrows priced', 'W-USE', () => setField('bronze_arrows', 'v', 1));
  /* a Chalked Rune set lands 1,500 runes (lane/kit-sizes), so the job cap floors any book to a 0 g share and a `v` plant is a no-op: its bid is planted */
  run('Chalked Runes priced', 'W-USE', price('chalked_earth_rune', 1));
  /* a planted ladder: the shipped one with one rung's gold moved, swapped in whole (never written into the frozen rows); each is judged by its own rule */
  const rung = (room, i, gold) => {
    LADDER.rungs = { ...ROOM_RUNGS, [room]: ROOM_RUNGS[room].map((r, j) => (j === i ? { ...r, cost: { ...r.cost, gold } } : r)) };
    return () => { LADDER.rungs = ROOM_RUNGS; };
  };
  run('the Forge back at 800 g', 'W-BENCH forge: the first rung costs', () => rung('forge', 0, 800));
  run('a Kitchen rung cheaper than the one below it', 'W-BENCH kitchen rung 3 costs no more', () => rung('kitchen', 2, 50000));
  run('a Workshop rung the shop sells at another price', 'W-BENCH workshop rung 2: the shop row says', () => rung('workshop', 1, 120000));
  let bad = 0;
  for (const [name, hit] of results) { console.log(`  ${hit ? 'CAUGHT ' : 'MISSED '} ${name}`); if (!hit) bad++; }
  const after = check();
  if (after.length) { console.error('MUTATE: a plant leaked:\n  ' + after.join('\n  ')); process.exit(2); }
  console.log(`craft-wages --mutate: ${results.length} mutants, ${bad} missed`);
  process.exit(bad ? 1 : 0);
}

if (isEntryModule(import.meta.url)) {
  try {
    if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) mutate();
    const fails = check();
    if (fails.length) { console.error('craft-wages: RED'); fails.forEach((f) => console.error('  ✗ ' + f)); process.exit(1); }
    console.log(`craft-wages: OK — a bar and a plank pay more than their raw stack, a cooked fish and a rune leave room under the store, and a house room is a long goal`);
  } catch (e) { console.error('craft-wages: HARNESS ERROR — ' + (e && e.stack || e)); process.exit(2); }
}
