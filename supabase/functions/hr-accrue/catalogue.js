// ============================================================================
// supabase/functions/hr-accrue/catalogue.js — the derived catalogues, built
// ONCE, at module scope, from src/data.
//
// ── WHY THIS FILE EXISTS ────────────────────────────────────────────────────
// `computeAccrual` takes every catalogue as a NAMED INPUT (see its header: the
// exploit surface of an accrual engine is its inputs, and inputs are only
// auditable if a reviewer can see all of them in one function signature). That
// rule is right, and it has one consequence: anything derived from src/data has
// to be derived by the CALLER — and there are three callers, `index.ts` (the
// accrue verb), `set-activity.js` (the collect that a switch runs) and the world
// tick (tick-artisan.js).
//
// Callers deriving one index each is a drift generator, and this codebase has
// the receipt for exactly that shape: tests/accrual-engine.mjs' A14 guard
// exists because the auto-eat workstream added four inputs to one call site and
// not the other, so a collect would have fought with no food and died early.
//
// So the derivation lives here, once, and every caller imports the SAME OBJECT.
// A14 still forces both player paths to pass it.
//
// ⚠ NOTHING IS COPIED. Every index here is derived from src/data, the same
//   rows tools/gen-catalogues.mjs generates the SQL catalogues from. The drift
//   guard between them is `gen-catalogues --check`, wired into
//   tests/run-smoke.mjs as a preflight.
//
// PURE ESM. No DOM, no window, no timers, no Math.random, no fetch.
// ============================================================================

import { EQUIP_SLOTS, expandItemSlot, CROPS } from '../../../src/data/gathering.js';
import { indexFuelRuns } from '../../../src/core/artisan-sim.js';
import { SHOP_OFFERS, SUPPLY_PRICE_LIST } from '../../../src/data/shops.js';
import { SHOP_LISTED_OFFER_IDS } from '../../../src/data/supply-basics.js';

/** The offer ids a Shop tab lists (the Gear, Tools and Seeds rows hr_shop_view serves): the only ids shop_buy may
    sell. ONE definition (supply-basics.js), read by catalogue-coherence's sources and the bag tooltip too. */
export const SHOP_LISTED_OFFERS = SHOP_LISTED_OFFER_IDS;
import { ITEMS } from '../../../src/data/items.js';
import { catalogueGet } from './intents.js';
import { cheapestShopUnitPrice } from '../../../src/core/shop-buyback.js';
import { VENDOR_GEAR_TYPES, gearSaleRate } from '../../../src/data/loot-bands.js';
import { dialedSale, SALE_FIT_PM, LOWER_TWIN } from '../../../src/data/loot-sale.js';
import { baseOfCut } from '../../../src/data/gear-cuts.js';
import { FINE } from '../../../src/data/gear-profiles.js';
import { jobSaleBounds, jobRecipes } from '../../../src/core/trades.js';
import { plotSaleBounds } from '../../../src/core/farm.js';
import { ROOM_PERKS } from '../../../src/data/perks.js';
import { COMPANIONS } from '../../../src/data/companions.js';

/**
 * `{ [recipeId]: { skill, recipe } }`: the ONE artisan index the engine prices,
 * the activity intent accepts and the tick settles. EMPTY since the old Inner
 * Flame skill retired with its fuel runs (lane/cloud-retire-flame-skill,
 * 2026-12-05; 09-crafting.md 4.13 row 3, 4.17): no artisan activity is payable,
 * so the engine, the intent and the tick refuse every one. The machinery that
 * reads it stays until its own retirement (HANDOFFS 2026-12-05, owed).
 * `indexFuelRuns` (src/core/artisan-sim.js) still takes only a `fuel_<item>` row
 * that makes nothing, so a row could not become payable by being authored.
 *
 * NULL-PROTOTYPE (see `indexFuelRuns`): `active_id` is bounded by
 * /^[a-z0-9_]{1,64}$/ at the request layer, which matches `__proto__` and
 * `constructor`; with no prototype a lookup followed by `recipe.inputs` cannot
 * walk past a truthiness check.
 */
export const FUEL_RUNS = indexFuelRuns({});

/* ════════════════════════════════════════════════════════════════════════
   THE EQUIP CATALOGUE (b366) — the SAME two derivations
   tools/gen-catalogues.mjs makes when it generates `hr_equip_slots` and
   `hr_item_slots`, from the SAME two imports, so the intent's early answer and
   the database's authoritative one cannot disagree about which item fits which
   slot.

   ⚠ THIS IS AN EARLY ANSWER, NOT THE AUTHORITY. `hr_apply`'s equip block
     re-checks `hr_equip_slots` / `hr_item_slots` / `hr_items` / the
     reqSkill+reqLv gate / ownership under a row lock, and it is the thing a
     compromised Edge Function cannot lie to. What this buys is a NAMED refusal
     one round trip earlier — and, more importantly, a refusal that costs the
     player NO idempotency key and NO collect, because the equip verb collects
     the accrual window before it acts (hr_apply stamps `accrued_to` on an
     `equip` delta) and a shape refused here never reaches that collect.

   NULL-PROTOTYPE, and it is the `__proto__` hazard again, not hygiene: an
   equip-slot name off the wire is bounded by a character class that matches
   `constructor`, and `{}.constructor` is truthy. `catalogueGet` is the reader.
   ════════════════════════════════════════════════════════════════════════ */

/** Every equip slot a character HAS, in authored order. Frozen copy. */
export const EQUIP_SLOT_IDS = Object.freeze(EQUIP_SLOTS.slice());

const equipSlotSet = Object.create(null);
for (const s of EQUIP_SLOTS) equipSlotSet[s] = true;
/** `{ [equipSlot]: true }` — the `hr_equip_slots` allowlist, null-prototype. */
export const EQUIP_SLOT_INDEX = Object.freeze(equipSlotSet);

const itemSlotIdx = Object.create(null);
for (const id of Object.keys(ITEMS)) {
  const it = catalogueGet(ITEMS, id);
  const slots = expandItemSlot(it && it.slot);
  if (!slots.length) continue;
  const m = Object.create(null);
  for (const s of slots) m[s] = true;
  itemSlotIdx[id] = Object.freeze(m);
}
/** `{ [itemId]: { [equipSlot]: true } }` — the `hr_item_slots` pairs, exactly
    as the generator derives them (including the ring1/ring2 expansion, which is
    imported rather than restated). An item with no `slot` is ABSENT, which is
    what makes "this is not equipment" answerable without a database read. */
export const ITEM_EQUIP_SLOTS = Object.freeze(itemSlotIdx);

/* ════════════════════════════════════════════════════════════════════════
   THE ECONOMY CATALOGUE — prices, derived from src/data, never restated.

   ⚠ THE CLIENT NEVER SENDS A PRICE. It sends an OFFER ID (`equip.iron_sword`)
     or an ITEM ID (`normal_log`) and a COUNT. Everything below is what turns
     one of those names into a number, and it is derived from the SAME
     src/data/shops.js + src/data/items.js the client renders from — which is
     what makes "the server priced it" and "the shop showed that price" one
     fact rather than two that agree today.

   src/data/shops.js is itself GENERATED from the shop tables in legacy.js by
   tools/gen-shops.mjs, and `node tools/gen-shops.mjs --check` is a preflight in
   tests/run-smoke.mjs, mutation-proven by tests/shop-drift-guard.mjs (8
   mutations, each preceded by a green control). So the chain from the table a
   designer edits to the number the server charges has a guard at every hop and
   nothing in this payload is hand-typed.
   ════════════════════════════════════════════════════════════════════════ */

/* ── WHAT `shop_buy` MAY SELL, AND WHY THE PREDICATE IS AN ALLOWLIST ────────
   128 offers are authored. This verb implements exactly one shape — GOLD IN,
   ITEMS OUT — and every other offer is refused BY NAME with the reason
   attached (see OFFER_REFUSALS), never silently.

   THE ELIGIBILITY TEST IS ON THE OFFER'S SHAPE, NOT ON A HAND-LISTED SET OF
   IDS, AND THAT IS THE LOAD-BEARING PART. `SHOP_OFFERS` rows carry optional
   fields that are CONDITIONS — `reqSkill`/`reqLv` (a skill gate), `max` (a
   purchase cap), `period` (a subscription), `authority: 'platform'` (the store
   charges, not us). None of those are implemented here. A predicate written as
   "cost is gold and grants are items" would happily sell a gated offer
   UNGATED the day one is authored; a predicate written as "and the row carries
   no field this verb does not understand" refuses it instead. An offer that
   grows a condition therefore falls OUT of this catalogue by construction —
   the safe direction — and the refusal names the field.

   Excluded for the same reason, structurally rather than by name:
     · every `unlock`/`capacity` grant. Unlocks are `player_progress` rows and
       are deliberately absent from hr_apply's delta allowlist, so a delta
       proposing one is refused `unknown_delta_key`. That is 99 of the 128.
     · every `gems`/`marks`/`usd` cost. `marks` has no server column at all;
       `usd` is the platform's; gems are a real column but minting/spending
       them is a separate ruling (the Hearth Token bond and its column were cut
       2026-11-20, plan L10).
     · every non-repeatable offer. "Buy once" needs a purchase record the
       server does not keep, and a cap that is not enforced is not a cap. */
const OFFER_FIELDS_UNDERSTOOD = Object.freeze(['id', 'table', 'name', 'cost', 'grant', 'repeatable']);

const MAX_GRANT_PER_UNIT = 10000;

const isPosInt = (n) => Number.isSafeInteger(n) && n > 0;

/** Why this offer is not `shop_buy`-able, or null if it is. Pure, and it names
    the FIELD or the LINE that disqualified it — a refusal a player can read.

    EXPORTED so tests/gold-intents.mjs can drive it with SYNTHETIC offers. That
    is not test-only convenience: no authored offer today is
    gold-for-an-item-with-a-skill-gate, so the field allowlist below has nothing
    live to reject and would be decoration by C4's standard — unobservable, and
    therefore free to rot until the day it matters, which is the day somebody
    authors exactly that row. Driving it directly is what keeps it a rule. */
export function offerIneligibility(o) {
  if (!o || typeof o !== 'object') return 'not_an_offer';
  for (const k of Object.keys(o)) {
    if (!OFFER_FIELDS_UNDERSTOOD.includes(k)) return `unimplemented_field:${k}`;
  }
  if (!Array.isArray(o.cost) || o.cost.length !== 1) return 'multi_line_cost';
  const c = o.cost[0];
  if (!c || c.kind !== 'currency' || c.id !== 'gold') {
    return `unpayable_cost:${c ? `${c.kind}:${c.id}` : 'none'}`;
  }
  /* A ZERO-GOLD OFFER IS AN INFINITE ITEM FAUCET. `theme.default` is priced at
     0 and grants an unlock; nothing today is 0-gold-for-an-item, and the day
     one is authored it must be a deliberate decision somewhere other than
     here. */
  if (!isPosInt(c.amount)) return 'non_positive_price';
  if (!Array.isArray(o.grant) || o.grant.length === 0) return 'no_grant';
  for (const g of o.grant) {
    if (!g || g.kind !== 'item') return `ungrantable:${g ? g.kind : 'none'}`;
    /* hasOwnProperty, never truthiness — `ITEMS['constructor']` is the Object
       constructor and a truthiness guard admits it. See catalogueGet. */
    if (catalogueGet(ITEMS, g.id) === undefined) return `unknown_item:${g.id}`;
    if (!isPosInt(g.amount) || g.amount > MAX_GRANT_PER_UNIT) return `bad_grant_amount:${g.id}`;
  }
  /* LAST, and the order is the reason a player reads. "We cannot grant that" and
     "we cannot take that currency" are facts about the OFFER; "buy once" is a
     fact about BOOKKEEPING WE DO NOT KEEP, and reporting it in preference to
     the other two would tell somebody their gem-priced cosmetic is a one-off
     purchase rather than that we cannot charge gems at all. */
  if (o.repeatable !== true) return 'not_repeatable';
  return null;
}

/** Why `shop_buy` may not sell this offer, or null. ONLY WHAT A SHOP TAB LISTS IS SOLD (lane/b-gold-sinks,
    2026-10-22): a price no window shows is still a price a forged intent can hit, so an eligible-shaped offer
    that is not one of the Shop's listed rows (supply-basics.js kind tool, gear or seed: what hr_shop_view puts on the
    Gear, Tools and Seeds lists) is refused `not_listed`. EXPORTED so tests/gold-intents.mjs drives it with a synthetic
    hidden offer (none is authored, so the rule would otherwise be unobservable). */
export function offerRefusal(o) {
  return offerIneligibility(o) || (o && SHOP_LISTED_OFFERS.has(o.id) ? null : 'not_listed');
}

const goldOffers = Object.create(null);
const offerRefusals = Object.create(null);
const offerIds = [];
for (const o of SHOP_OFFERS) {
  const id = o && o.id;
  if (typeof id !== 'string') continue;
  offerIds.push(id);
  const why = offerRefusal(o);
  if (why) { offerRefusals[id] = why; continue; }
  goldOffers[id] = Object.freeze({
    id,
    table: o.table,
    name: o.name,
    /** The whole price of ONE unit, in gold. There is no other number. */
    gold: o.cost[0].amount,
    grant: Object.freeze(o.grant.map((g) => Object.freeze({ id: g.id, amount: g.amount }))),
  });
}
/* THE SHOP SELLS NO SUPPLIES (Tyler 2026-10-20): a food, drink or ammo offer is refused BY NAME, never
   sold. Those come from the action bar at the store price per use (hr_hunt_basic_supplies). */
for (const o of SUPPLY_PRICE_LIST) {
  if (o && typeof o.id === 'string' && !(o.id in goldOffers)) offerRefusals[o.id] = 'supplies_not_sold';
}

/**
 * Every offer this build can sell for gold: `{ [offerId]: {id, gold, grant} }`.
 *
 * NULL-PROTOTYPE. The offer id shape is bounded but permissive enough to spell
 * `constructor`, and on a plain object that lookup returns a function whose
 * `.gold` is `undefined` — a FREE purchase. There is no prototype here to
 * inherit from, and every reader goes through `catalogueGet` as well.
 */
export const GOLD_OFFERS = Object.freeze(goldOffers);

/** `{ [offerId]: reason }` for every AUTHORED offer this verb cannot sell.
    The distinction against `unknown_offer` is the whole point: a player told
    "unknown offer" about the Hearth Hall subscription files a bug against the
    wrong system. Null-prototype, same reason as above. */
export const OFFER_REFUSALS = Object.freeze(offerRefusals);

/** Every authored offer id, eligible or not. Used only by the guards. */
export const ALL_OFFER_IDS = Object.freeze(offerIds);

/* ── WHAT THE VENDOR BIDS ───────────────────────────────────────────────────
   `vendor.sell` is one of the six DERIVED_PRICES in src/data/shops.js — a
   FORMULA rather than a row, so it is deliberately absent from SHOP_OFFERS and
   the catalogue's own header says so: "DERIVABLE TODAY — needs `raw` added and
   the rate as a constant. This is the cheapest of the six to close."

   It is closed here rather than in SQL because both inputs are already
   vendored: `ITEMS[id].v` (book value) and `ITEMS[id].raw` (is it unprocessed
   material), the latter DERIVED in items.js from every tree/rock/spot/crop
   `prod` plus an explicit monster-drop list. Restating either in PL/pgSQL
   would be the second copy this whole program exists to prevent.

   ⚠ THIS CONSTANT IS THE ONE NUMBER IN THIS FILE THAT IS NOT IMPORTED, because
     the authority for it is `VENDOR_RAW_RATE` in src/legacy.js — a classic
     script that ESM and Deno cannot import, which is exactly why
     src/data/shops.js exists as a generated second copy in the first place.
     tests/gold-intents.mjs reads BOTH the rate and the formula out of
     legacy.js's `vendorPrice()` and fails the build if either moves, so the
     second statement is guarded rather than trusted — the same bargain
     shops.js struck, mutation-proven the same way.

   Why 20%: gathering throughput is roughly flat (~300 items/h at every tier)
   while `v` climbs 2.77x per material tier, so a maxed miner vendoring
   Dawnstone out-earned an entire renown rank every 32 minutes WHILE ASLEEP.
   The rate puts gathering back to being the material faucet and the player
   market back to being the best price for raws. It is a BALANCE number and it
   belongs to the Game Designer; it is mirrored here, never chosen here. */
export const VENDOR_RAW_RATE = 0.20;

/* ── THE SHOP BUY-BACK CAP (game-designer ruling, b565) ─────────────────────
   The NPC vendor buys back anything the NPC shop also sells for AT MOST HALF
   the cheapest shop unit price:

       bid = min(book bid, max(1, floor(SHOP_BUYBACK_RATE × cheapest unit)))

   Before this, `steel_platebody` was sold for 1,500 and bought back for 1,500,
   and every seed packet round-tripped at par — a buy→sell loop with zero loss
   is a laundering channel and a price floor nobody chose. The cap is applied
   HERE, once, as a formula over the catalogue; `v` and `hr_items.value` are
   untouched, so market listings, chest payouts and the Hunt Analyzer keep
   reading book value. Mirrored in src/screens/shop-counter.js vendorPrice()
   and pinned equal by tests/gold-intents.mjs G1; the strict margin (vendor ≤
   0.5 × shop unit) is tests/vendor-shop-arbitrage.mjs. A BALANCE number — the
   Game Designer's, mirrored here, never chosen here. */
export const SHOP_BUYBACK_RATE = 0.5;

/** `{ [itemId]: cheapest gold per unit }` over every single-item gold offer, plus the supply price
    list the Shop no longer sells (Tyler 2026-10-20: no supplies in the Shop). Retiring those offers
    is not a balance change: the vendor's bid for crafted food, drink and ammo stays where it was. */
export const SHOP_UNIT_PRICE = cheapestShopUnitPrice([...SHOP_OFFERS, ...SUPPLY_PRICE_LIST]);

/* ── A JOB GOOD SELLS FOR NO MORE THAN ITS INPUTS AND ITS WORK (lane/job-goods-vendor, 2026-11-27) ──
   A good a town job makes (src/data/trades.js, every band, every recipe a later batch adds) still carries its bench-era book `v`, and
   a book can stand far over its inputs: a Dawnsteel Bar books 1,050 against Dawnstone Ore's 95. So the sale of a job good is capped at
   what its inputs sell for plus the floor's pay for the work its job adds (src/core/trades.js jobSaleBounds, workBid: floorShare x V of
   that work), the inputs priced by this same function. The cap only ever LOWERS a sale: raising a good to its store bid would lift a
   dropped Coal from 2 to 105 and the start kit's Bronze Arrows from nothing to 362 each, and the budgeted store floor (09 4.6, 5.5) is
   its own build.
   Computed once, on the first priced sale (a trades catalogue that fails validation fails every sale, not the boot).
   A recipe cycle prices the repeated input at 0, so a loop can only lower a sale. */
let JOB_SALE = null;
const jobSale = () => JOB_SALE || (JOB_SALE = jobSaleBounds());

/** `sale` (the book-derived bid of `id`) capped by every job recipe that makes `id`; `path` holds the goods above it in the chain. */
function jobCapped(items, id, sale, path) {
  const rows = sale > 0 ? catalogueGet(jobSale(), id) : undefined;
  if (!rows) return sale;
  const below = new Set(path).add(id);
  let cap = sale;
  for (const r of rows) {
    let bound = r.workBid;
    for (const [input, n] of r.inputs) bound += n * (below.has(input) ? 0 : saleOf(items, input, below));
    /* ONE SET LANDS `out` GOODS (a meal-line set is an hour of uses, src/core/trades.js setGoods): they share its inputs and work, so one
       good sells for at most its share, in whole gold (QA pass 7 item 5: 146 Cooked Shrimp a set at 2 gp each would have paid 292 gp for
       a 113 gp fee and one shrimp) */
    cap = Math.min(cap, Math.floor(bound / Math.max(1, r.out || 1)));
  }
  return cap;
}

/* ── A PLOT'S CROP SELLS FOR NO MORE THAN ITS SEED (the pre-EA Security review, part B, B-3; lane/early-prices-farm, the designer, 2026-12-05;
   12-targets 25.2) ── A plot grows goods from a seed and no work hour, so a crop priced at its Pull job's work (jobCapped) was an NPC-gold
   faucet outside S-33's work-hour bound: 17 watered Carrot plots sold about 1,800 gold an hour. The plot's twin of the job cap: one crop sells
   for at most floor(the seed's shop price / the most goods one seed grows) (src/core/farm.js plotSaleBounds: a vine's every harvest, the roll's
   top, the most the perk stack adds, a try's set), so the best roll on the best-perked plot sells for at most its seed. A pressed crop (a try
   is 22 to 146 goods) sells for nothing and feeds the presses; Wheat, Potato and Moonbloom keep a bid under their seed. A press prices its crop
   inputs through the same cap (saleOf), so a seed's harvest pressed and sold pays its press's floor work and no more. Computed once. */
let PLOT_SALE = null;
const plotSale = () => {
  if (PLOT_SALE) return PLOT_SALE;
  const sets = Object.create(null);
  for (const r of jobRecipes()) if (r.trade === 'farming') sets[r.face] = Math.max(sets[r.face] || 1, r.out || 1);
  return (PLOT_SALE = plotSaleBounds({ crops: CROPS, perTryOf: (face) => sets[face] || 1, gardenRungs: ROOM_PERKS.garden, companions: COMPANIONS }));
};
/** `sale` capped by the seed that grows `id` (a crop's produce); every other id passes. */
function plotCapped(id, sale) {
  const b = sale > 0 ? catalogueGet(plotSale(), id) : undefined;
  if (!b) return sale;
  return Math.min(sale, Math.floor((catalogueGet(SHOP_UNIT_PRICE, b.seed) || 0) / b.goods));
}
/** One good's sale: its book's bid, capped by every job that makes it and, for a crop, by the seed that grows it; `path` as jobCapped's. */
function saleOf(items, id, path) {
  /* A CUT SELLS AS ITS BASE (src/data/gear-cuts.js): the same piece in another shape, never another price */
  const base = baseOfCut(id);
  if (base !== id && catalogueGet(items, id) && catalogueGet(items, base)) {
    const one = saleOf(items, base, path);
    /* a Fine piece sells for FINE.salePm of it: only a hunt lands one, no shop or job sells or makes it, so no buy-back or job cap meets it; a
       Masterwork is a Fine piece a crafter finished, and sells for what that piece did, so its job makes no gold */
    return catalogueGet(items, id).fine === true || catalogueGet(items, id).masterwork === true ? Math.floor((one * FINE.salePm) / 1000) : one;
  }
  return plotCapped(id, jobCapped(items, id, bookSaleOf(items, id), path));
}

/**
 * What the NPC vendor pays for ONE `id`. 0 means "the vendor does not buy it",
 * which is a refusal, not a free sale.
 *
 * @param items  the item catalogue, passed in rather than closed over — the
 *               exploit surface of a pricing function is its inputs, and an
 *               input a reviewer can see in the signature is an input they can
 *               audit. Same rule computeAccrual follows.
 */
export function vendorPriceOf(items, id) {
  return saleOf(items, id, null);
}

/** The bid from the item's own row (book, raw rate, gear rate, income dial, sale ladder, shop buy-back), before the job cap. */
function bookSaleOf(items, id) {
  const it = catalogueGet(items, id);
  if (!it || typeof it !== 'object') return 0;
  const book = Number(it.v) || 0;
  if (!(book > 0)) return 0;
  /* WORN GEAR sells at its tier's share of book value (src/data/loot-bands.js gearSaleRate, Tyler 2026-10-23), floored at 1. */
  const v = VENDOR_GEAR_TYPES.includes(it.type) ? Math.max(1, Math.floor(book * gearSaleRate(it))) : book;
  /* Floored at 1: a raw worth anything at all is still worth something, and a
     0g bid reads as "this item is broken" rather than "this is cheap". */
  /* A GROUND'S INCOME DIAL (src/data/loot-sale.js): the sale of a drop of a dialed ground, at the highest dial of the grounds that drop it, and
     never under the piece a tier below it in its line where the DIAL put it there (LOWER_TWIN: the sale ladder holds under the dial; a piece
     whose own book already sells under its twin is a data error the sale ladder must still see, so it is not floored). */
  const whole = it.raw ? Math.max(1, Math.floor(v * VENDOR_RAW_RATE)) : v;
  const dialed = dialedSale(whole, id);
  const twin = catalogueGet(SALE_FIT_PM, id) && catalogueGet(LOWER_TWIN, id);
  const twinBid = twin ? vendorPriceOf(items, twin) : 0;
  const bid = twin && whole >= twinBid ? Math.max(dialed, twinBid) : dialed;
  const unit = catalogueGet(SHOP_UNIT_PRICE, id);
  return unit > 0 ? Math.min(bid, Math.max(1, Math.floor(SHOP_BUYBACK_RATE * unit))) : bid;
}
