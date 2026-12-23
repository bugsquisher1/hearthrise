// ============================================================================
// src/data/jewelry.js — CRAFTED JEWELRY, AS DATA: PERKS, ROLLS AND THE HALLMARK (the designer's spec, PRIORITY_BOARD
// "2026-11-04 Crafted jewelry"; Tyler 2026-11-05, "let start with your calls": two perks a piece at fixed strength, each
// combination its own item row; the Hallmark fee is the gold sink; no paid re-roll, ever, without his word; a roll moves no
// gold; plain pieces stay in the Shop; the odds are shown before the roll).
//
// A PIECE has three grades, each an item row of its own (items are stacks by id, so a grade can't live on one copy):
//   plain       the piece as it always was (slot-ladders.js), no perk
//   Fine        one perk, rolled at the bench
//   Hallmarked  two perks: rolled (rarely) at the bench, or made from a Fine piece at the Hallmark step, where the player
//               CHOOSES the second perk and pays the fee. Nothing is rolled there, nothing fails, nothing is refunded.
// Every grade keeps the plain piece's book value, so it sells to the Shop for the plain piece's bid and can't be a faucet.
//
// THE ROLL is the bench's own seeded stream (src/core/artisan.js rollJewel), drawn only on a recipe with `roll`: the
// browser never rolls, and a job without a roll draws exactly what it drew before. ONE draw picks the grade from
// the odds table (cut with the bench, 1088) at the hero's server-held level in the recipe's skill; one more picks each perk, uniformly from the perks the
// piece's slot can carry AND the engine plays (PERKS_PLAYED). So a perk the engine can't play is never rolled.
//
// THE SAMPLE (CLAUDE.md §10, no mass generation): only the pieces in JEWEL_PIECES are crafted, and only the perks in
// PERKS_PLAYED roll. A new piece is one row here (its plain row must exist); a new perk is one engine hook and one name
// in PERKS_PLAYED. Rows, recipes, the Hallmark offers, the reforges and the market ceilings are all built from these tables,
// never typed, and tools/gen-jewelry.mjs copies the server's half (hr_hallmark_offers, hr_jewel_reforge_offers,
// hr_market_ceilings) with a --check.
//
// EACH PIECE NAMES ITS OWN BENCH (Tyler 2026-11-18: ALL jewelry is Smithing, rings, earrings and necklaces; Crafting makes
// cloaks and belts; docs/design/itemization-plan.md §4): `skill` on a JEWEL_PIECES row is the bench that makes it, rolls it,
// sets its gem, Hallmarks it and reforges it. A piece whose slot has no perk the engine plays ships PLAIN: one ordinary job,
// no roll, no gem job, no graded rows. It starts rolling the build its first perk lands in PERKS_PLAYED (and then needs its
// gem job), with no other change.
//
// PURE ESM. Imports data only. Node, Deno and the browser read it verbatim.
// ============================================================================

import { SLOT_ITEMS } from './slot-ladders.js';
import { storeAsk } from './store-kit.js';
import { dec } from './lang.js';

/* ── THE PERKS. T3 numbers are the designer's measured sizes; T2 about two thirds (the spec). Permille. ──
   `what` is the player's sentence, with {pct} for the size. Each perk counts ONCE per hero, whatever it wears
   (src/core/combat.js jewelPerksOf: the largest worn, never a sum). */
export const JEWEL_PERKS = Object.freeze({
  keen: Object.freeze({ name: 'Keen', pm: Object.freeze({ 2: 40, 3: 60 }), what: '{pct} more chance that a basic blow lands critical' }),
  surge: Object.freeze({ name: 'Surge', pm: Object.freeze({ 2: 67, 3: 100 }), what: '{pct} of your spells, abilities and heals land half again as hard' }),
  follow: Object.freeze({ name: 'Follow-through', pm: Object.freeze({ 2: 40, 3: 60 }), what: '{pct} of your basic blows also land on one more monster beside the target' }),
  thrift: Object.freeze({ name: 'Thrift', pm: Object.freeze({ 2: 53, 3: 80 }), what: '{pct} of your casts and shots cost nothing' }),
  deflect: Object.freeze({ name: 'Deflect', pm: Object.freeze({ 2: 27, 3: 40 }), what: '{pct} of the blows at you are turned aside' }),
  second_wind: Object.freeze({ name: 'Second Wind', pm: Object.freeze({ 2: 7, 3: 10 }), what: '{pct} of your max HP back on each kill' }),
  /* THE EARRINGS' PAIR (itemization plan §4, phase 2), sized on the real engine to the plan's budget (one perk in an ordinary hunt
     about 1% XP or 2% less damage, about three times that in the case it is built for). Measured 2026-11-18 at the Glade, Level 24, lone,
     3 seeds x 3 h, over plain Fang Studs (tools/balance-sim/itemization-table.mjs sample / built-for): Steady 15% gave +0.3 to +1.7% XP
     by way (20% gave up to +2.4%); Focus 2% gave a mage +3.2% and 6% less damage taken (its case: the mana basic) and a healer +0.4%,
     where 4% gave the mage +16% and 1% nothing, since a kill returns whole mana. T3 is half again, as Keen's is.
     STEADY RE-SIZED 15% -> 20% (lane/d-jewelry-2b, 2026-11-18: "weak in its intended case"). Measured on the real settle, Fang Studs (Steady)
     against plain Fang Studs, paired dice, 8 ways x the Glade (24) and the Sewer (18), 3 seeds x 3 h: XP gain, all ways / melee, at the
     Level and with the main skill 10 under: 15% 1.0 / 1.8 and 1.7 / 2.2; 20% 1.3 / 2.1 and 2.2 / 2.9; 25% 1.9 / 2.8 and 2.7 / 3.7; 30%
     2.1 / 3.2 and 3.2 / 4.4. The case it is built for is a melee hero under its Level (bows and casters barely miss: 0.2-0.5% at the Level
     at 15-20%), and 20% puts that case at about 3% while the all-ways hunt stays near the peers' 1% (Keen 1.0, Follow-through 1.1, Surge
     0.9, Focus 0.3 all ways / a Glade mage 3.1, same harness). No size reaches the plan's 3x over the ordinary hunt: the gain under the
     Level is 1.4 to 1.7 times the gain at it at every size measured (15 to 70%), because a miss only rises a point a skill level. */
  steady: Object.freeze({ name: 'Steady', pm: Object.freeze({ 2: 200, 3: 300 }), what: '{pct} of your basic blows that would miss land anyway' }),
  focus: Object.freeze({ name: 'Focus', pm: Object.freeze({ 2: 20, 3: 30 }), what: '{pct} of your max mana back on each kill' }),
});

/** How hard a Surge lands its cast, permille of the cast's own numbers (the spec's "1.5x"). */
export const SURGE_MULT_PM = 1500;

/** The perks the engine plays today (each has its hook: Keen combat.js critChance, Steady combat.js accuracy, Follow-through
    damage.js roll, Focus damage.js landHit's kill, Surge abilities.js fire). Only these roll; the rest wait for their hook. */
export const PERKS_PLAYED = Object.freeze(['keen', 'follow', 'surge', 'steady', 'focus']);

/** What each slot can carry, in the order a row's name lists them (itemization plan §4, the pools from tier 2; the tier 4 and 6
    perks join with their tiers). A cloak's Slip and Stride join `cape` with their hooks: until then a cloak ships plain. */
export const JEWEL_POOLS = Object.freeze({
  ring: Object.freeze(['keen', 'surge', 'follow', 'thrift']),
  necklace: Object.freeze(['deflect', 'second_wind']),
  earrings: Object.freeze(['steady', 'focus']),
});

/* ── WHAT EACH TIER TAKES. The gem (src/data/items.js), the tier's metal, the Hallmark step's gold and level (in the piece's own
   skill), and the market's per-row ceiling for each grade (the plain piece keeps 100x book: hr_market_items). The gold is Tyler's
   (11-05; tiers 4 to 7 ruled 11-18). `reforge`: what carrying a piece UP to this tier takes besides its gem and the fee difference
   (itemization plan §4 "Jewel reforging": the new tier's metal, gem and Hallmark level). ── */
export const JEWEL_TIERS = Object.freeze({
  2: Object.freeze({ gem: 'road_carnelian', metal: 'bronze_bar', hallmark: Object.freeze({ gold: 25000, level: 30 }), ceiling: Object.freeze({ fine: 100000, hallmarked: 300000 }) }),
  3: Object.freeze({ gem: 'seam_jasper', metal: 'steel_bar', hallmark: Object.freeze({ gold: 100000, level: 45 }), ceiling: Object.freeze({ fine: 300000, hallmarked: 1000000 }),
    reforge: Object.freeze({ bars: 6 }) }),
});

/** THE SHOP'S PRICE for a plain crafted jewel: plain jewelry stays in the Shop, so a fighter is never blocked, at the store's one
    ceiling over the piece's book (27-formula-overhaul.md K-3, lane/prices-wage-hours 2026-11-23: src/data/store-kit.js storeAsk; the old
    JEWEL_SHOP_PREMIUM 10, 3,000 g at T2 and 12,000 g at T3, is that lever now). The Shop never undercuts a crafter: a crafted plain piece
    sells to players for anything under this and still beats it (tests/catalogue-coherence.mjs C6). A cloak is not jewelry: the Shop sells
    none past the Traveler Cape. Derived, never typed. */
export const JEWEL_SHOP_PRICE = Object.freeze(Object.fromEntries(['banded_signet', 'fang_studs', 'wolfbone_torc', 'seam_jasper_band']
  .map((id) => [id, storeAsk(SLOT_ITEMS[id].v)])));
/** The slots the Shop's premium covers: jewelry (the ruling's words), never a cloak. */
export const JEWEL_SHOP_SLOTS = Object.freeze(['ring', 'necklace', 'earrings']);

/** The most Hallmark steps one ACCOUNT takes in a UTC day: a blast-radius bound on a money surface, not a pace (a gem is
    about 11 hours of hunting). hr_hallmark reads its generated copy. */
export const HALLMARK_DAY_LIMIT = 10;

/* ── THE PIECES A BENCH CRAFTS: NONE (the bench cut, lane/bench-cut-data, 2026-11-28; 09-crafting.md 4.13 and 4.17). The jewelry bench is
   gone with every bench. Its 15 perk grades (the Banded Signet's, the Fang Studs' and the Seam Jasper Band's) left ITEMS with their Hallmark
   and reforge offers, the plain pieces stay in the Shop (JEWEL_SHOP_PRICE), and the Warband Bulwark is a drop of Hask's Ford's pikemen. No
   crafted piece comes back: a jewel with a Trait drops from monsters like every other Rare (owner, 2026-12-23; slot-ladders.js TRAIT_LADDER). The
   tables below derive empty from this one; the engine and window halves that read them (the roll, the Hallmark pane) retire with their
   lanes. ── */
export const JEWEL_PIECES = Object.freeze({});

/** The skills a crafted piece's bench can be (a guard reads it: a piece names one of these). */
export const JEWEL_SKILLS = Object.freeze(['smithing', 'crafting']);

/** The bench a piece (plain or graded) is made, Hallmarked and reforged at, or null for a piece no row here crafts. */
export function jewelSkillOf(id) {
  const plain = own(JEWEL_PIECES, id) ? id : own(JEWELRY_ITEMS, id) ? JEWELRY_ITEMS[id].jewelBase : null;
  return plain && own(JEWEL_PIECES, plain) ? JEWEL_PIECES[plain].skill : null;
}

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const fmtPct = (pm) => dec(Math.round(pm) / 10) + '%';
const plainOf = (id) => (own(SLOT_ITEMS, id) ? SLOT_ITEMS[id] : null);

/** A grade's row id: the plain id, then its perks in the slot's own order (keen, then follow). */
export function jewelId(plain, perks) {
  const pool = JEWEL_POOLS[(plainOf(plain) || {}).slot] || [];
  return [plain].concat([...perks].sort((a, b) => pool.indexOf(a) - pool.indexOf(b))).join('_');
}

/** The perks a piece can roll: its slot's pool that the engine plays, in pool order. */
export function perksFor(plain) {
  const it = plainOf(plain);
  const pool = it ? JEWEL_POOLS[it.slot] || [] : [];
  return pool.filter((p) => PERKS_PLAYED.includes(p));
}

/** A perk's size on a piece of `tier`, permille (0 for a tier the table has no number for). */
export const perkPm = (perk, tier) => (JEWEL_PERKS[perk] && JEWEL_PERKS[perk].pm[tier]) || 0;

/** The player's sentence for a perk at a size: "4% more chance that a basic blow lands critical". */
export const perkWords = (perk, pm) => (JEWEL_PERKS[perk] ? JEWEL_PERKS[perk].what.replace('{pct}', fmtPct(pm)) : '');

const pairsOf = (list) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b]));

/* The rows of one piece: each Fine (one perk) and each Hallmarked (two) the engine plays. */
function rowsOfPiece(plain) {
  const base = plainOf(plain);
  if (!base) throw new Error('jewelry.js: ' + plain + ' has no plain row in slot-ladders.js');
  const perks = perksFor(plain);
  const out = {};
  const put = (set, grade) => {
    const id = jewelId(plain, set);
    const names = set.map((p) => JEWEL_PERKS[p].name);
    out[id] = Object.assign({}, base, {
      n: (grade === 'hallmarked' ? 'Hallmarked ' : '') + base.n + ' (' + names.join(', ') + ')',
      rarity: grade === 'hallmarked' ? 'epic' : 'rare',
      jewelGrade: grade, jewelBase: plain,
      jewelPerks: Object.freeze(Object.fromEntries(set.map((p) => [p, perkPm(p, base.tier)]))),
    });
  };
  for (const p of perks) put([p], 'fine');
  for (const pair of pairsOf(perks)) put(pair, 'hallmarked');
  return out;
}

/** Every Fine and Hallmarked row, by id (src/data/items.js spreads them after the plain pieces). The rows are plain objects,
    like every ITEMS row: items.js marks rows after the spread. */
export const JEWELRY_ITEMS = Object.freeze(Object.assign({}, ...Object.keys(JEWEL_PIECES).map(rowsOfPiece)));

/** The rows of one grade of one piece, by id, in name order. */
export function gradeRows(plain, grade) {
  return Object.keys(JEWELRY_ITEMS).filter((id) => JEWELRY_ITEMS[id].jewelBase === plain && JEWELRY_ITEMS[id].jewelGrade === grade);
}

/* ── THE HALLMARK STEP: one row per (Fine piece, second perk). The server's copy is hr_hallmark_offers. ── */
export const HALLMARK_OFFERS = Object.freeze(Object.keys(JEWEL_PIECES).flatMap((plain) => {
  const tier = plainOf(plain).tier, t = JEWEL_TIERS[tier];
  return gradeRows(plain, 'fine').flatMap((from) => {
    const first = Object.keys(JEWELRY_ITEMS[from].jewelPerks)[0];
    return perksFor(plain).filter((p) => p !== first).map((second) => Object.freeze({
      from, to: jewelId(plain, [first, second]), perk: second, gem: t.gem, gold: t.hallmark.gold, skill: JEWEL_PIECES[plain].skill, level: t.hallmark.level, tier,
    }));
  });
}));

/* ── JEWEL REFORGING (itemization plan §4; Tyler 2026-11-18: keep Hallmark fees per piece and ADD reforging up a tier): a
   Hallmarked piece becomes the Hallmarked piece of the tier above it (its row's `next`), KEEPING BOTH PERKS at the new tier's
   size. It takes the new tier's metal, its gem, its Hallmark level in the new piece's skill, and the FEE DIFFERENCE (the new
   tier's Hallmark fee less the old's: what the piece already paid stays paid). Nothing rolls, nothing fails. The server's copy is
   hr_jewel_reforge_offers. A swap of one perk for the new tier's pool and a Fine piece's reforge are the next jewelry lane's. ── */
export const REFORGE_OFFERS = Object.freeze(Object.keys(JEWEL_PIECES).flatMap((plain) => {
  const next = JEWEL_PIECES[plain].next;
  if (!next) return [];
  const a = plainOf(plain), b = plainOf(next);
  if (!b || !own(JEWEL_PIECES, next) || b.slot !== a.slot || b.tier !== a.tier + 1) throw new Error('jewelry.js: ' + plain + "'s next " + next + ' is not a crafted ' + a.slot + ' of tier ' + (a.tier + 1));
  const from = JEWEL_TIERS[a.tier], to = JEWEL_TIERS[b.tier];
  if (!to || !to.reforge || !to.metal) throw new Error('jewelry.js: tier ' + b.tier + ' has no reforge row');
  return gradeRows(plain, 'hallmarked').flatMap((id) => {
    const perks = Object.keys(JEWELRY_ITEMS[id].jewelPerks);
    if (!perks.every((p) => perksFor(next).includes(p))) return [];
    return [Object.freeze({ from: id, to: jewelId(next, perks), metal: to.metal, bars: to.reforge.bars, gem: to.gem,
      gold: to.hallmark.gold - from.hallmark.gold, skill: JEWEL_PIECES[next].skill, level: to.hallmark.level, tier: b.tier })];
  });
}));

/** The benches with a Hallmark step or a reforge to offer (the Work window shows its jeweler section on these only): a bench whose
    pieces all ship plain has none. */
export const JEWEL_STEP_BENCHES = Object.freeze(JEWEL_SKILLS.filter((s) => HALLMARK_OFFERS.some((o) => o.skill === s) || REFORGE_OFFERS.some((o) => o.skill === s)));

/**
 * WHAT A GRADED PIECE COST IN FIXED GOLD, the Weighhouse's Suggested for it (designer 2026-11-05: "Suggested 260" invited a crafter to sell a
 * 25,000 g piece for 260): a Fine piece, its plain piece's Shop price; a Hallmarked one, that plus its tier's Hallmark fee and its gem's book.
 * Catalogue numbers only, so no account can steer it. `items` is the ITEMS table (passed in: items.js imports this file). Null for any other row.
 */
export function jewelSuggestedAsk(id, items) {
  const it = items && items[id];
  if (!it || !it.jewelGrade || !Number.isSafeInteger(JEWEL_SHOP_PRICE[it.jewelBase])) return null;
  const shop = JEWEL_SHOP_PRICE[it.jewelBase];
  if (it.jewelGrade !== 'hallmarked') return shop;
  const t = JEWEL_TIERS[it.tier], gem = t && items[t.gem];
  return t && gem ? shop + t.hallmark.gold + Math.floor(Number(gem.v) || 0) : null;
}

/** The market's per-row ceiling for each graded row (hr_market_ceilings): the tier's number for its grade. */
export const JEWEL_CEILINGS = Object.freeze(Object.fromEntries(Object.keys(JEWELRY_ITEMS).map((id) => {
  const it = JEWELRY_ITEMS[id];
  return [id, JEWEL_TIERS[it.tier].ceiling[it.jewelGrade]];
})));
