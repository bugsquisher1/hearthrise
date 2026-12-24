#!/usr/bin/env node
// ============================================================
// tests/supplies-catalogue.mjs — THE HUNT BAG, THE SHOP'S PER-USE SUPPLIES,
// THE ACTION BAR AND THE END CARD ARE WELL-FORMED DATA (Hunt Sessions, ruling
// HR-2026-10-14 and Tyler's 2026-10-14 supply rulings, lane D).
//
//   node tests/supplies-catalogue.mjs             the guard
//   node tests/supplies-catalogue.mjs --selftest  mutation proof (every arm bites)
//
//   S1 every packed supply row names an item that exists
//   S2 its kind is the kind the item's own data says (raw food is never one)
//   S3 it is crafted or sold: an artisan recipe or a LISTED shop offer makes it (or it is a free kit
//      rung that is never spent and never bought by a vendor, so it cannot be lost)
//   S4 no id twice; S5 every item that IS a supply is listed (completeness)
//   S6 essential: heals yes; drinks and buffs no; ammo only where an empty
//      slot hurts
//   S7 heal and buff values are the item's own, never a copy
//   S8 every buff type is sorted into COMBAT or IDLE, and only once
//   S9 HEAL_ORDER is every heal, cheapest first
//   M1 every drink is a mana item a Cooking job makes from its own crop, and past the first drink the first crop too (the bench cut: src/data/trades.js jobFaces),
//      a flavour line, and one drink never sells to the NPC for more than 5x its crop (both at vendorPriceOf: one crop is one drink)
//      plus the floor's pay for the press work one drink carries (a crop the vendor does not buy still leaves the press's work)
//   K1 heal, mana and ammo each have a shop supply paid per use
//   B1 every shop supply is not an item, names a crafted partner of its kind,
//      gives 3/4 of the partner's heal or mana (an arrow: 3/4 of its ammo bonus,
//      applied per shot by the engine), and costs more per point than the
//      partner's book value (a shot: at least BASIC_AMMO_PREMIUM x it, 1 since
//      the designer's spell-release balance, 2026-10-23)
//   B2 every crafted ARROW from tier 2 up has a shop version; a RUNE has one
//      exactly when an active ability spends its family (Tyler 10-15 "runes and
//      ammo: carried first, then the store"; the rune ladder, 2026-11-05);
//      no store row names a hunt tier (Tyler 2026-10-19: the player's slot picks
//      the store item, never the hunt)
//   B6 THE RUNE LADDER (Tyler 2026-11-05): every rune of a family a spell spends has exactly one store row, each row costs its tier's price in
//      STORE_RUNE_PRICE, and a deeper tier costs more than the one under it (Tyler 2026-12-23); NO_STORE_PARTNER lists no rune
//   B5 every packed heal, drink and ammo line has a store row behind it, or is
//      listed in supply-basics.js NO_STORE_PARTNER with its reason, never both
//      (Tyler 2026-10-23: "like anything else the arrows should then be bought
//      from the store"; Iron Arrows had none)
//   L1 ONE food-and-drink cooldown at 2 s (Tyler 2026-10-19, consumables.js
//      laneMs, the one source); the ability lanes are abilities.js's
//   B4 no GOLD offer on a counter (src/data/shops.js) sells a heal or a drink
//      for less gold per point than the shop's per-use basic of that tier
//      (master plan row 2: the Counter's seed.cooked_* sold food ~4x cheaper
//      per HP than the basic, so the per-use price meant nothing)
//   B3 a bigger shop heal or drink never costs less per point than a smaller
//   R1 the hero settings (target modes, stances, action-set limits, role
//      defaults) are frozen, and the action set is 5 presets of 20 ability slots
//   R2 the default hero eats under 50% HP and drinks under 30% mana
//      (consumables.js, ASSUMED by lane H4), own stock first, then the store
//      (SUPPLY_SOURCE mine + ON_EMPTY switch, Tyler 10-16). Lane S1 retired the
//      C2 conditional supply bar (rule subjects, presets of supply slots): hunts
//      are idle and the bar is ability ids (Tyler 10-16)
//   H1 every hunt walks 10..300 s in whole ticks; every monster tier has a walk
//   G1 every hunt has a melee, ranged and magic bag and every monster tier a
//      bag; lines are packed supplies of the right kind; no parked buffs
//   L1 falls 3 (1–6), hours 1–24 (off by default), 10 bag lines
//   C1 the end order is the ruling's, and every reason and event has copy
//      that uses only known placeholders and never says "1 times"
//
// Exit 0 clean, 1 on any violation, 2 harness error.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Supplies catalogue - hunt bag, action bar and end card data"):
//  HUNT SESSIONS DATA (ruling HR-2026-10-14, lane D): every bag supply is
//  crafted or sold, the action-bar vocabulary is the ruling's, every hunt
//  has a walk and a sensible bag, and every end reason has plain copy.
// ============================================================

import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import {
  SUPPLY_KINDS, COMBAT_BUFF_TYPES, IDLE_BUFF_TYPES, SUPPLY_ROWS, MANA_SUPPLY_ROWS, SUPPLIES, HEAL_ORDER,
  supplyKindOf, BAG_TARGET_HOURS, BAG_GUIDE_BY_HUNT, BAG_GUIDE_BY_TIER, bagGuideFor,
} from '../src/data/supplies.js';
import { BASIC_SUPPLIES, BASIC_EFFECT_SHARE, BASIC_AMMO_PREMIUM, NO_STORE_PARTNER, STORE_RUNE_PRICE, FREE_RUNGS } from '../src/data/supply-basics.js';
import { HERO_KIT } from '../src/data/start-kit.js';
import { isRune, runeTierOf } from '../src/data/runes.js';
import { FOOD_HEAL_SCALE } from '../src/data/core-model.js';
import { DRINK_ITEMS, DRINK_DESC } from '../src/data/drinks.js';
import { jobFaces, faceOf, earlyFaceOf, TRADE_LEVERS } from '../src/data/trades.js';
import { tradeCatalogue, jobRecipes, valueAt, bandStep } from '../src/core/trades.js';
import { TARGET_MODES, HUNT_STANCES, ROLE_DEFAULTS, ACTION_SET_LIMITS } from '../src/data/rule-subjects.js';
import { CONSUMABLE_RULES } from '../src/data/consumables.js';
import { ABILITY_LANES, ABILITIES } from '../src/data/abilities.js';
import {
  SUPPLY_SOURCE, ON_EMPTY, SESSION_LIMITS, END_ORDER, END_CARD_COPY, END_REASON_COPY, TIMELINE_COPY, EVENT_COPY,
} from '../src/data/hunt-sessions.js';
import { HUNTS, TRAINING_TRAVEL_S, trainingHunt } from '../src/data/hunts.js';
import { CROPS } from '../src/data/gathering.js';
import { itemSources, ITEMS, MONSTERS } from '../src/data/catalogue-coherence.js';
import { BUFFS_DEF } from '../src/core/buffs.js';
import { styleNeedsAmmo } from '../src/core/ammo.js';
import { vendorPriceOf } from '../supabase/functions/hr-accrue/catalogue.js';
import { SHOP_OFFERS } from '../src/data/shops.js';
import { isMain as isEntryModule } from './_is-main.mjs';

/* The rulings' own lists, typed once here so the data can be held to them. */
/* 'vigour' LEFT the end order (designer ruling, 2026-10-14 loop check) and
   'stamina' took its place (Tyler, same day: "steal the stamina system, 1:1
   like Huntera"); `gold_out` follows the bag's own ends (Tyler, same day: a
   shop supply the purse cannot pay ends the hunt). `rule` (Tyler 2026-10-18, the
   conditional action engine): one of the hero's own stop rules held. */
/* Core rebuild (Tyler 2026-10-19): a death ends the hunt (`died`); there is no falls limit. LEAVE TOGETHER (Tyler
   2026-10-22): another member's end sends a ticked hero home, `party_member_died` after a death, else `party_member_left`. */
/* Call out (Tyler 2026-11-04): the called boss's kill, ahead of the party ends, and the room's limit (src/data/boss-calls.js). */
/* RUNE SUPPLY PER SLOT (Tyler 2026-11-08): a spell slot set to "Leave the hunt" out of its ticked runes, beside the bag's own ends. */
/* THE BURNING TOWER (Tyler 2026-11-14; the board's "2026-11-14 The Burning Tower" §2, "What ends a climb": "Every one is an END_ORDER reason
   that exists today, plus one new one for the floor's time"; "Time on a floor: Three minutes a floor, ten on a landing. Then the climb ends"):
   `floor_time`, the Tower room's limit, right after `boss_time`, the called room's. */
/* THE CELLAR ENDS ITS HUNT AT LEVEL 5 (the board's 2026-11-19 complete balance look, change 1: "the Mill Cellar ends its hunt at Level 5 and
   names the next ground", like any other end): `outgrown`, a ground's endsAtLevel reached (src/data/hunt-grounds.js). After the party ends,
   ahead of the bag's and the clock's: on the swing it lands with "Out of stamina" the card names the next ground, which is the change's point. */
/* bag_full (lane/b-bag-cap, 2026-11-29; audit pass 2 B-05, docs/design/redesign/10-premium.md section 4: a full bag can end a hunt): after gold_out */
/* A HUNT THAT LANDS BLOWS BUT NEVER KILLS ENDS ITSELF (the game designer, B-08, CONFLICTS.md 2026-11-29): `no_kills`, right after `no_fight`. */
/* A BOSS ROOM TURNS THE PARTY BACK ON CAREFUL OR STEADY (Tyler's RD-Q3 a; the designer's BR-1, 12-targets 15.2 part 2, 2026-12-02): `fell_back`, right after `died`. */
/* TRAINING LIMITS (the owner, the first-steps approval, 2026-12-22: "Retain the proposed duration, target level, and gold reserve controls. Explain
   that the first condition reached ends the session."): `gold_reserve` right after `gold_out`, `target_level` right before `hours`. */
const RULING_END_ORDER = ['died', 'fell_back', 'boss_felled', 'party_member_died', 'party_member_left', 'outgrown', 'heals_out', 'ammo_out', 'runes_out', 'gold_out', 'gold_reserve', 'bag_full', 'rule', 'stamina', 'target_level', 'hours', 'boss_time', 'floor_time', 'left', 'changed', 'no_fight', 'no_kills', 'server'];
/* vigour_low -> stamina_low (master plan row 4); `cover` = sell-to-cover (row 3). */
const RULING_EVENTS = ['entered', 'level_up', 'rare_drop', 'death', 'slot_dry', 'stamina_low', 'cover', 'ended'];
const PER_USE_KINDS = ['heal', 'mana', 'ammo'];   // buff is parked
/* `activity`: the server's name for what the character resumes after an
   automatic end ("fishing at Shrimp Spot", Tyler 2026-10-14). */
const PLACEHOLDERS = new Set(['hunt', 'item', 'skill', 'level', 'n', 'have', 'need', 'monster', 'reason', 'activity', 'name', 'ground', 'member']);
const BATCH_FAUCET_CAP = 5;                       // tests/recipe-yield-guard.mjs
/* THE PRESS'S OWN WORK, one drink's share (lane/early-prices-farm, 2026-12-05; 12-targets 25.2): the floor's pay for the work a press adds,
   floorShare x V of its kind's own work at its band's step over the set's goods, computed HERE from the lever (never the cap under test). A
   crop the vendor does not buy (the Turnip, and every pressed crop since 1138's plot cap: a plot grows it for a seed and no work hour) still
   leaves the press's work, which S-33 bounds by the work-hour; 5x a 0 g crop would refuse that floor pay, not a faucet. */
const PRESS = (() => {
  const cat = tradeCatalogue(), floorPm = Math.round(TRADE_LEVERS.store.floorShare * 1000);
  return Object.fromEntries(jobRecipes(cat).filter((r) => r.trade === 'cooking').map((r) => [r.id,
    Math.floor(Math.floor((floorPm * valueAt(cat.kinds[r.kind].ownUh, bandStep(r.band))) / 1000) / Math.max(1, r.out || 1))]));
})();
const STYLES = ['melee', 'ranged', 'magic'];

const AMMO_FAMILY = { ranged: 'ranged', magic: 'magic' };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function deepFrozen(o) {
  if (o === null || typeof o !== 'object') return true;
  if (!Object.isFrozen(o)) return false;
  return Object.values(o).every(deepFrozen);
}

function crafted(sources, id) {
  return (sources.get(id) || []).some((l) => l === 'shop' || l.startsWith('made by '));
}

/* THE FREE RUNG IS A SOURCE ONLY WHILE EVERY CLAIM HOLDS (supply-basics.js FREE_RUNGS; 12-targets 23.6: the free rung is never made). A kit
   stack is a source only for a supply whose stack can never shrink, so each declared id must be an ammo the per-slot kit gives (HERO_KIT, so
   every slot's first hero holds one), that the engine spends nothing of (the row's own `ammoPerShot` is 0: a missing field is not a
   declaration), that the vendor never buys (its bid, catalogue.js vendorPriceOf, is 0) and that nothing makes or sells (free ammo ends where
   made ammo begins). Returns null for an id not declared, else what it breaks. Every other supply with no recipe and no listed shop row is
   red as before (the Air Rune, the last kit-only rung, left with the old rune ladder 2026-10-23). */
function freeRungBreaks(d, sources, id) {
  if (!d.freeRungs.includes(id)) return null;
  const it = d.items[id] || {}, why = [];
  if (supplyKindOf(it) !== 'ammo') why.push('it is no ammo');
  if (!(Number(d.heroKit[id]) > 0) || !(sources.get(id) || []).includes('start kit')) why.push('the per-slot start kit gives none');
  if (it.ammoPerShot !== 0) why.push(`a shot spends ${it.ammoPerShot}`);
  if (d.vend(d.items, id) !== 0) why.push(`the vendor bids ${d.vend(d.items, id)} g`);
  if (crafted(sources, id)) why.push('it is made or sold');
  return why;
}

/** What one point (or one shot) of a partner costs at book value. */
function partnerUnit(p, kind) {
  if (kind === 'heal') return p.v / p.heals;
  if (kind === 'mana') return p.v / p.mana;
  return p.v * p.ammoPerShot;
}

function checkPacked(d, f) {
  const sources = d.sources;
  const seen = new Set();
  const listed = Object.create(null);
  for (const [kind, id, essential] of d.rows) {
    const it = d.items[id];
    if (!it) { f('S1', `supply '${id}' is not an item in src/data/items.js`); continue; }
    if (seen.has(id)) f('S4', `supply '${id}' is listed twice`);
    seen.add(id);
    listed[id] = kind;
    if (!SUPPLY_KINDS.includes(kind)) f('S2', `supply '${id}' has unknown kind '${kind}'`);
    const real = supplyKindOf(it);
    if (real !== kind) f('S2', `supply '${id}' is listed as '${kind}' but its item data says '${real}'`);
    const free = freeRungBreaks(d, sources, id);
    if (free && free.length) f('S3', `free rung '${id}' is no source: ${free.join(', ')} (supply-basics.js FREE_RUNGS)`);
    else if (!free && !crafted(sources, id)) f('S3', `supply '${id}' has no recipe and no shop offer (sources: ${(sources.get(id) || []).join(', ') || 'none'})`);
    const want = kind === 'heal' ? true : (kind === 'buff' || kind === 'mana') ? false
      : styleNeedsAmmo(AMMO_FAMILY[it.reqSkill] || 'sword');
    if (essential !== want) f('S6', `supply '${id}' essential=${essential}, the rule says ${want}`);
  }
  for (const id of d.freeRungs) if (!seen.has(id)) f('S3', `FREE_RUNGS names '${id}', which is no packed supply`);
  for (const id of Object.keys(d.items)) {
    if (supplyKindOf(d.items[id]) && !(id in listed)) f('S5', `'${id}' is a ${supplyKindOf(d.items[id])} item with no supply row`);
  }
  if (d.checkValues) {
    for (const id of Object.keys(SUPPLIES)) {
      const s = SUPPLIES[id]; const it = d.items[id] || {};
      if (s.kind === 'heal' && s.heals !== it.heals) f('S7', `'${id}' heals ${s.heals}, the item says ${it.heals}`);
      if (s.kind === 'buff' && JSON.stringify(s.buff) !== JSON.stringify(it.buff)) f('S7', `'${id}' buff differs from the item`);
    }
  }
  const types = [...d.combatBuffs, ...IDLE_BUFF_TYPES];
  if (new Set(types).size !== types.length) f('S8', 'a buff type is in both COMBAT and IDLE');
  for (const t of Object.keys(BUFFS_DEF)) if (!types.includes(t)) f('S8', `buff type '${t}' is in neither COMBAT_BUFF_TYPES nor IDLE_BUFF_TYPES`);
  for (const t of types) if (!(t in BUFFS_DEF)) f('S8', `'${t}' is not a buff type in src/core/buffs.js`);
  const heals = d.rows.filter((r) => r[0] === 'heal').map((r) => r[1]);
  if (JSON.stringify([...HEAL_ORDER].sort()) !== JSON.stringify([...heals].sort())) f('S9', 'HEAL_ORDER is not exactly the heal rows');
  for (let i = 1; i < HEAL_ORDER.length; i++) {
    if (ITEMS[HEAL_ORDER[i]].v < ITEMS[HEAL_ORDER[i - 1]].v) f('S9', `HEAL_ORDER puts '${HEAL_ORDER[i]}' after a dearer heal`);
  }
}

function checkDrinks(d, f) {
  const crops = new Set(Object.values(CROPS).map((c) => c.prod));
  /* Every drink, staged or live (lane S2 moved all six into SUPPLY_ROWS), is held to the same rules. */
  const staged = new Set(MANA_SUPPLY_ROWS.map((r) => r[1]));
  for (const [kind, id, essential] of [...MANA_SUPPLY_ROWS, ...d.rows.filter((r) => r[0] === 'mana')]) {
    const it = d.drinks[id];
    if (!it) { f('M1', `mana row '${id}' has no drink in src/data/drinks.js`); continue; }
    if (kind !== 'mana' || supplyKindOf(it) !== 'mana' || essential !== false) f('M1', `'${id}' is not a non-essential mana supply`);
    if (staged.has(id) && own(ITEMS, id) && !d.rows.some((r) => r[1] === id)) f('M1', `'${id}' is in ITEMS but still staged: move it into SUPPLY_ROWS`);
    if (!own(DRINK_DESC, id)) f('M1', `'${id}' has no flavour line`);
    /* made by a Cooking job since the bench cut (09-crafting 4.17: src/data/trades.js jobFaces), one drink an attempt: its own crop, and past the
       first drink the first band's crop beside it (09 4.23) */
    const r = d.drinkJobs.find((x) => x.output === id);
    if (!r) { f('M1', `'${id}' has no Cooking job`); continue; }
    const ins = r.inputs;
    const early = earlyFaceOf('drink', r.band), want = [faceOf('grain', r.band), ...(early ? [early] : [])];
    if (ins.join() !== want.join() || !ins.every((c) => crops.has(c))) f('M1', `'${id}' is made from ${ins.join(' and ')}, not ${want.join(' and ')}`);
    /* what the NPC PAYS, both sides (lane/job-input-ratio): a drink's book is never its sale, the edge caps a job good at its set's share
       (vendorPriceOf), and one crop presses into one drink, so the faucet is the drink's sale against its crop's */
    const cropVendor = d.vend(ITEMS, ins[0]), drinkVendor = d.vend({ ...ITEMS, ...d.drinks }, id), work = PRESS[r.id] || 0;
    if (drinkVendor > BATCH_FAUCET_CAP * cropVendor + work) f('M1', `'${id}' sells for ${drinkVendor} g a drink from a ${cropVendor} g crop (over ${BATCH_FAUCET_CAP}x it plus the press's ${work} g of work)`);
  }
}

function checkBasics(d, f) {
  const kinds = new Set();
  for (const b of d.basics) {
    kinds.add(b.kind);
    if (own(d.items, b.id) || own(d.drinks, b.id)) f('B1', `shop supply '${b.id}' collides with an item id`);
    const p = d.items[b.partner] || d.drinks[b.partner];
    if (!p || supplyKindOf(p) !== b.kind) { f('B1', `'${b.id}' partner '${b.partner}' is not a crafted ${b.kind} item`); continue; }
    if (!(Number.isInteger(b.price) && b.price > 0)) f('B1', `'${b.id}' price ${b.price} is not a whole number of gold`);
    if (b.kind === 'heal' || b.kind === 'mana') {
      const key = b.kind === 'heal' ? 'heals' : 'mana';
      /* Heals and mana: three quarters at the pre-x12 grain (FOOD_HEAL_SCALE), so the core rebuild's x12 kept
         every basic's ratio (drinks moved x12 with the food: designer 2026-10-21). */
      const S = FOOD_HEAL_SCALE;
      if (b[key] !== S * Math.floor((p[key] / S) * BASIC_EFFECT_SHARE) || !(b[key] < p[key])) f('B1', `'${b.id}' gives ${b[key]}, not ${BASIC_EFFECT_SHARE} of '${b.partner}' (${p[key]})`);
      if (!(b.price / b[key] > partnerUnit(p, b.kind))) f('B1', `'${b.id}' costs ${(b.price / b[key]).toFixed(1)} g a point, not more than '${b.partner}' at ${partnerUnit(p, b.kind).toFixed(1)}`);
    } else {
      const abilityRune = p.reqSkill === 'magic' && d.runesSpent.has(b.partner);
      /* A shot the store sells stands behind an arrow a shot SPENDS (the free rung never runs out). */
      if (!abilityRune && p.reqSkill !== 'ranged') f('B1', `'${b.id}' partner '${b.partner}' is not a spent arrow or a rune an ability spends`);
      /* a rune an ability spends is SPENT too (the bench cut took the only other check, w0e R1 over every made rune) */
      if (!(Number(p.ammoPerShot) > 0)) f('B1', `'${b.id}' partner '${b.partner}' is free to spend (${p.ammoPerShot} a shot): one would last forever`);
      if (b.price < BASIC_AMMO_PREMIUM * partnerUnit(p, 'ammo')) f('B1', `'${b.id}' costs ${b.price} g a shot, under ${BASIC_AMMO_PREMIUM}x '${b.partner}'`);
    }
  }
  for (const k of PER_USE_KINDS) if (!kinds.has(k)) f('K1', `no shop ${k} is sold per use: a player without the skill cannot supply one`);

  const partnered = new Set(d.basics.map((b) => b.partner));
  for (const [kind, id] of d.rows) {
    const it = d.items[id] || {};
    if (kind === 'ammo' && it.reqSkill === 'ranged' && it.tier >= 2 && !partnered.has(id)) f('B2', `crafted arrow '${id}' (tier ${it.tier}) has no shop version`);
    if (kind === 'ammo' && it.reqSkill === 'magic' && partnered.has(id) && !d.runesSpent.has(id)) f('B2', `rune '${id}' has a shop version, but no active ability spends it`);
    if (kind === 'ammo' && it.reqSkill === 'magic' && d.runesSpent.has(id) && !partnered.has(id)) f('B2', `rune '${id}' is spent by an ability and has no shop version: the ability cannot cast once the carried runes are gone`);
  }
  for (const b of d.basics) if ('tiers' in b || 'tier' in b) f('B2', `store row '${b.id}' names a hunt tier: the slot picks the store item, never the hunt`);
  /* B5 EVERY SUPPLY A HUNT SPENDS HAS A STORE FALLBACK (Tyler 2026-10-23: food, drink, a slot-named spell rune,
     arrows), or is listed with its reason (supply-basics.js NO_STORE_PARTNER) — and a listed line has none. */
  for (const [kind, id] of d.rows) {
    if (!['heal', 'mana', 'ammo'].includes(kind)) continue;
    const why = Object.prototype.hasOwnProperty.call(d.noPartner, id) ? d.noPartner[id] : null;
    if (!partnered.has(id) && !(typeof why === 'string' && why.length > 20)) f('B5', `${kind} '${id}' has no store row to fall back on and no reason listed (NO_STORE_PARTNER)`);
    if (partnered.has(id) && why !== null) f('B5', `'${id}' is listed as needing no store row, yet one stands behind it`);
  }
  for (const id of Object.keys(d.noPartner)) if (!d.rows.some((r) => r[1] === id)) f('B5', `NO_STORE_PARTNER lists '${id}', which is no packed supply`);
  /* B6 THE RUNE LADDER: one row a rune, at its tier's price, and the ladder climbs. */
  for (const id of d.runesSpent) {
    const rows = d.basics.filter((b) => b.partner === id);
    if (rows.length !== 1) f('B6', `rune '${id}' has ${rows.length} store rows, not one`);
    else if (rows[0].price !== d.runePrices[runeTierOf(d.items[id]) - 1]) f('B6', `'${rows[0].id}' costs ${rows[0].price} g a cast, the ladder's tier ${runeTierOf(d.items[id])} says ${d.runePrices[runeTierOf(d.items[id]) - 1]}`);
    if (own(d.noPartner, id)) f('B6', `NO_STORE_PARTNER lists the rune '${id}'`);
  }
  for (let i = 1; i < d.runePrices.length; i++) if (!(d.runePrices[i] > d.runePrices[i - 1])) f('B6', `the ladder does not climb at tier ${i + 1}: ${d.runePrices.join(' / ')}`);
  for (const k of ['heal', 'mana']) {
    const key = k === 'heal' ? 'heals' : 'mana';
    const ladder = d.basics.filter((b) => b.kind === k).sort((a, b) => a[key] - b[key]);
    for (let i = 1; i < ladder.length; i++) {
      if (ladder[i].price / ladder[i][key] < ladder[i - 1].price / ladder[i - 1][key]) f('B3', `${ladder[i].n} costs less per point than ${ladder[i - 1].n}, so the smaller one is never fired`);
    }
  }
  /* B4: every gold offer that hands over something a hunt can eat or drink,
     priced per point against the per-use basic of the item's own tier (the
     basic's own row when it is the partner). Gold only: a gem or item cost is
     no NPC price. */
  for (const o of d.offers) {
    const gold = (o.cost || []).filter((c) => c.kind === 'currency' && c.id === 'gold').reduce((a, c) => a + c.amount, 0);
    if (!(gold > 0) || (o.cost || []).length !== 1) continue;
    for (const g of (o.grant || [])) {
      const it = g.kind === 'item' && d.items[g.id];
      if (!it) continue;
      for (const [kind, key] of [['heal', 'heals'], ['mana', 'mana']]) {
        const pts = Number(it[key]) || 0;
        if (!(pts > 0)) continue;
        /* Its own store row, else the store's cheapest per point of that kind (the floor a counter must not undercut). */
        const per = (b) => b.price / b[key];
        const basic = d.basics.find((b) => b.kind === kind && b.partner === g.id)
          || d.basics.filter((b) => b.kind === kind).sort((a, b) => per(a) - per(b))[0];
        if (!basic) { f('B4', `${o.id} sells ${g.id} (${kind}) and no shop ${kind} prices its tier`); continue; }
        const offerPer = gold / (g.amount * pts);
        const basicPer = basic.price / basic[key];
        if (offerPer < basicPer) f('B4', `${o.id} sells ${g.id} at ${offerPer.toFixed(2)} g a point, under the shop's ${basic.id} at ${basicPer.toFixed(2)}`);
      }
    }
  }
}

function checkRules(d, f) {
  /* L1: the ONE food-and-drink cooldown (Tyler 2026-10-19: 2 s; consumables.js is its one source). */
  if (d.consumable.laneMs !== 2000) f('L1', `the food-and-drink cooldown is ${d.consumable.laneMs} ms, not Tyler's 2 s`);
  if (!(ABILITY_LANES.offense > 0 && ABILITY_LANES.heal > 0)) f('L1', 'the ability lanes are not abilities.js offense + heal');
  for (const [name, o] of Object.entries({ TARGET_MODES: d.targets, HUNT_STANCES, ROLE_DEFAULTS, ACTION_SET_LIMITS, CONSUMABLE_RULES: d.consumable })) {
    if (!deepFrozen(o)) f('R1', `${name} is not frozen all the way down`);
  }
  /* 20 slots: Huntera's bar, two rows of ten (Tyler 2026-10-14); the bar holds ability ids. */
  if (ACTION_SET_LIMITS.presets !== 5 || ACTION_SET_LIMITS.slots !== 20) f('R1', 'action-set limits are not 5 presets of 20 slots');
  /* R2: the default hero. */
  if (d.consumable.foodBelowPct !== 60 || d.consumable.drinkBelowPct !== 30) f('R2', `the default hero eats under ${d.consumable.foodBelowPct}% and drinks under ${d.consumable.drinkBelowPct}%, not 60% / 30%`);
  if (d.supply.default !== 'mine' || d.onEmpty.default !== 'switch') f('R2', `the default supply is ${d.supply.default} + ${d.onEmpty.default}, not own stock first then the store`);
}

function checkHuntsAndGuides(d, f) {
  for (const h of d.hunts) {
    /* Tyler 2026-10-19: no walk until the town has destinations to walk through. */
    if (h.travelS !== 0) f('H1', `hunt '${h.id}' travelS ${h.travelS} is not 0 (no walk time until town destinations exist)`);
  }
  /* Tyler 2026-10-19: the first party ground is "The Sewer" (its id stays millrace_sewer). */
  const sewer = d.hunts.find((h) => h.id === 'millrace_sewer');
  if (!sewer || sewer.name !== 'The Sewer') f('H1', `the sewer ground is named ${sewer && sewer.name}, not "The Sewer"`);
  const tiers = [...new Set(Object.values(MONSTERS).map((m) => m.tier).filter(Boolean))];
  for (const t of tiers) {
    const s = TRAINING_TRAVEL_S[t];
    if (s !== 0) f('H1', `monster tier ${t}'s training walk is ${s}, not 0`);
    if (trainingHunt('x', { tier: t }).travelS !== s) f('H1', `trainingHunt ignores TRAINING_TRAVEL_S for tier ${t}`);
  }
  const staged = new Set(MANA_SUPPLY_ROWS.map((r) => r[1]));
  const lineOk = (line, kind, where) => {
    if (!line) { f('G1', `${where}: no ${kind} line`); return; }
    const ok = kind === 'mana' ? staged.has(line.id) || (SUPPLIES[line.id] || {}).kind === 'mana' : (SUPPLIES[line.id] || {}).kind === kind;
    if (!ok) f('G1', `${where}: '${line.id}' is not a packed ${kind} supply`);
    const free = kind === 'ammo' && !(Number(ITEMS[line.id] && ITEMS[line.id].ammoPerShot) > 0);
    if (!Number.isInteger(line.qty) || line.qty < (free ? 0 : 1) || line.qty > 100000) f('G1', `${where}: qty ${line.qty} is not a whole bag line`);
  };
  const styleOk = (bag, style, where) => {
    if (!bag) { f('G1', `${where}: no ${style} bag`); return; }
    for (const k of Object.keys(bag)) if (!['heal', 'mana', 'ammo'].includes(k)) f('G1', `${where} ${style}: suggests a '${k}' line (buffs are parked)`);
    lineOk(bag.heal, 'heal', `${where} ${style}`);
    if (style !== 'melee') lineOk(bag.ammo, 'ammo', `${where} ${style}`);
    if (style === 'magic') lineOk(bag.mana, 'mana', `${where} ${style}`);
  };
  for (const h of d.hunts) {
    const g = d.guides[h.id];
    if (!g || !tiers.includes(g.tier)) { f('G1', `hunt '${h.id}' has no bag guide with a monster tier`); continue; }
    for (const s of STYLES) styleOk(g[s], s, `hunt '${h.id}'`);
  }
  for (const id of Object.keys(d.guides)) if (!d.hunts.some((h) => h.id === id)) f('G1', `bag guide for unknown hunt '${id}'`);
  for (const t of tiers) styleOk((BAG_GUIDE_BY_TIER[t] || {}).melee, 'melee', `tier ${t}`);
  if (bagGuideFor('mill_cellar', 6) !== BAG_GUIDE_BY_HUNT.mill_cellar || bagGuideFor('panther', 5) !== BAG_GUIDE_BY_TIER[5]) f('G1', 'bagGuideFor does not prefer the hunt row, then the tier');
  if (!(BAG_TARGET_HOURS >= 2 && BAG_TARGET_HOURS <= 6)) f('G1', `BAG_TARGET_HOURS ${BAG_TARGET_HOURS} is outside the ruling's 2–6 h`);
}

function checkLimitsAndCopy(d, f) {
  const L = d.limits;
  /* No falls limit (Tyler 2026-10-19): the first death ends the hunt, so no knockout count is a setting. */
  if ('falls' in L) f('L1', 'a falls limit survives: one death ends a hunt, there is nothing to count');
  if (L.hours.min !== 1 || L.hours.max !== 24 || L.hours.default !== null) f('L1', 'hours is not 1–24, off by default');
  if (L.bagLines !== 10) f('L1', 'a bag is not 10 lines');

  if (JSON.stringify(d.endOrder) !== JSON.stringify(RULING_END_ORDER)) f('C1', `end order ${d.endOrder.join(',')} is not the ruling's`);
  for (const r of RULING_END_ORDER) if (!d.endCopy[r]) f('C1', `end reason '${r}' has no copy`);
  for (const e of RULING_EVENTS) if (!EVENT_COPY[e]) f('C1', `timeline event '${e}' has no copy`);
  const copyTables = { END_REASON_COPY: d.endCopy, EVENT_COPY, END_CARD_COPY, TIMELINE_COPY };
  for (const [tname, table] of Object.entries(copyTables)) {
    for (const [key, entry] of Object.entries(table)) {
      const forms = typeof entry === 'string' ? [['text', entry]] : Object.entries(entry || {});
      if (typeof entry !== 'string' && !entry.one) f('C1', `${tname}.${key} has no 'one' form`);
      for (const [form, text] of forms) {
        for (const m of text.matchAll(/\{([a-z]+)\}/g)) if (!PLACEHOLDERS.has(m[1])) f('C1', `${tname}.${key}.${form} uses unknown placeholder {${m[1]}}`);
        if (/\(s\)|\b1 times\b|\{n\} time\b/.test(text)) f('C1', `${tname}.${key}.${form} has a plural slip: "${text}"`);
        if (form === 'other' && !text.includes('{n}')) f('C1', `${tname}.${key}.other never says the count`);
        if (form === 'one' && text.includes('{n}')) f('C1', `${tname}.${key}.one prints a count that can only be 1`);
      }
    }
  }
}

export function check(d) {
  const fails = [];
  const f = (code, msg) => fails.push(`${code} ${msg}`);
  checkPacked(d, f);
  checkDrinks(d, f);
  checkBasics(d, f);
  checkRules(d, f);
  checkHuntsAndGuides(d, f);
  checkLimitsAndCopy(d, f);
  return fails;
}

const REAL = () => ({
  rows: SUPPLY_ROWS, items: ITEMS, drinks: DRINK_ITEMS, drinkJobs: jobFaces().filter((j) => j.trade === 'cooking'), basics: BASIC_SUPPLIES, vend: vendorPriceOf,
  combatBuffs: COMBAT_BUFF_TYPES, targets: TARGET_MODES, consumable: CONSUMABLE_RULES, supply: SUPPLY_SOURCE, onEmpty: ON_EMPTY,
  hunts: HUNTS, guides: BAG_GUIDE_BY_HUNT,
  /* every rune of a family an active spell spends (a slot may name any tier of it): the ability row keys the Chalked one */
  runesSpent: new Set(Object.keys(ITEMS).filter((id) => isRune(ITEMS[id]) && runeTierOf(ITEMS[id])
    && Object.values(ABILITIES).some((a) => a.active && a.rune && ITEMS[a.rune].family === ITEMS[id].family))),
  runePrices: STORE_RUNE_PRICE,
  limits: SESSION_LIMITS, endOrder: END_ORDER, endCopy: END_REASON_COPY, checkValues: true, offers: SHOP_OFFERS,
  noPartner: NO_STORE_PARTNER,
  /* S3's sources (catalogue-coherence.js itemSources) and the free rung's declaration and its kit (supply-basics.js FREE_RUNGS, HERO_KIT) */
  sources: itemSources(), freeRungs: FREE_RUNGS, heroKit: HERO_KIT,
});

const withBasic = (d, id, patch) => { d.basics = d.basics.map((b) => (b.id === id ? { ...b, ...patch } : b)); };

function selftest() {
  const PLANT = '__supplies_plant_stew';
  const mutants = [
    ['S3', 'a supply with no source recipe or shop', (d) => {
      ITEMS[PLANT] = { n: 'Planted Stew', v: 1, heals: 5, foodClass: 'healing' };
      d.rows = [...d.rows, ['heal', PLANT, true]];
    }],
    /* THE FREE RUNG (supply-basics.js FREE_RUNGS): the declaration is what makes a kit stack a source, and each of its claims bites */
    ['S3', 'the free rung undeclared (a kit-only stack is no source by itself)', (d) => { d.freeRungs = []; }],
    ['S3', 'the free rung spent a shot again (its stack would run out)', (d) => { d.items = { ...d.items, bronze_arrows: { ...d.items.bronze_arrows, ammoPerShot: 1 } }; }],
    ['S3', 'the free rung with its ammoPerShot field gone (a missing field is no declaration)', (d) => { const { ammoPerShot: _gone, ...rest } = d.items.bronze_arrows; d.items = { ...d.items, bronze_arrows: rest }; }],
    ['S3', 'the free rung out of the per-slot kit', (d) => { const { bronze_arrows: _gone, ...rest } = d.heroKit; d.heroKit = rest; }],
    ['S3', 'a vendor that buys the free rung (a hero could sell its only stack)', (d) => { const real = d.vend; d.vend = (items, id) => (id === 'bronze_arrows' ? 1 : real(items, id)); }],
    ['S3', 'the free rung made again (Fletch Bronze Arrows back)', (d) => { d.sources = new Map(d.sources); d.sources.set('bronze_arrows', [...(d.sources.get('bronze_arrows') || []), 'made by woodcrafting']); }],
    ['S3', 'a heal declared a free rung (a meal is eaten)', (d) => {
      ITEMS[PLANT] = { n: 'Planted Stew', v: 0, heals: 5, foodClass: 'healing', ammoPerShot: 0 };
      d.rows = [...d.rows, ['heal', PLANT, true]]; d.freeRungs = [...d.freeRungs, PLANT]; d.heroKit = { ...d.heroKit, [PLANT]: 5 };
      d.sources = new Map(d.sources); d.sources.set(PLANT, ['start kit']);
    }],
    ['S3', 'a free rung that is no packed supply', (d) => { d.freeRungs = [...d.freeRungs, 'iron_bar']; }],
    ['S1', 'an unknown item id', (d) => { d.rows = [...d.rows, ['heal', 'not_an_item', true]]; }],
    ['K1', 'a kind with no shop supply paid per use', (d) => { d.basics = d.basics.filter((b) => b.kind !== 'mana'); }],
    ['B1', 'a shop heal cheaper per point than the cooked one', (d) => { withBasic(d, 'salted_shark', { price: 1 }); }],
    ['B1', 'a shop heal as big as the cooked one', (d) => { withBasic(d, 'salted_trout', { heals: 14 }); }],
    ['B1', 'a shop supply that is also an item', (d) => { withBasic(d, 'salted_shrimp', { id: 'cooked_trout' }); }],
    /* a store shot one gold under BASIC_AMMO_PREMIUM x its partner's book, read off the data (a fixed 3 g went hollow when lane/econ-levers set the
       premium to 0.5, a floor of 2 g) */
    ['B1', 'a shop arrow under the crafted arrow book value per shot', (d) => { withBasic(d, 'plain_mithril_arrows', { price: Math.ceil(BASIC_AMMO_PREMIUM * partnerUnit(ITEMS.mithril_arrows, 'ammo')) - 1 }); }],
    ['B2', 'a crafted arrow with no shop version', (d) => { d.basics = d.basics.filter((b) => b.id !== 'plain_dawnpoint_arrows'); }],
    ['B5', 'Iron Arrows with no store row again (live 10-23: the Ranger hunted on with no basic)', (d) => { d.basics = d.basics.filter((b) => b.id !== 'plain_iron_arrows'); }],
    ['B5', 'a food listed as needing no store row while one stands behind it', (d) => { d.noPartner = { ...d.noPartner, cooked_trout: 'a stale reason that is long enough' }; }],
    ['B5', 'a reason for a line that is no supply', (d) => { d.noPartner = { ...d.noPartner, not_a_supply: 'a reason for an item nobody packs' }; }],
    ['B1', 'a store row behind the free rung', (d) => { d.basics = d.basics.concat([{ id: 'plain_bronze_arrows', kind: 'ammo', n: 'Plain Bronze Arrows', partner: 'bronze_arrows', price: 2 }]); }],
    ['B2', 'a shop rune no ability spends', (d) => { d.runesSpent = new Set([...d.runesSpent].filter((id) => !id.endsWith('_fire_rune'))); }],
    ['B2', 'a deeper rune with no store row', (d) => { d.basics = d.basics.filter((b) => b.id !== 'plain_graven_water_rune'); }],
    ['B6', 'a deeper store rune off the ladder price', (d) => { withBasic(d, 'plain_etched_poison_rune', { price: 11 }); }],
    ['B6', 'a second store row behind one rune', (d) => { d.basics = d.basics.concat([{ id: 'plain_scored_fire_rune_b', kind: 'ammo', n: 'Plain Scored Fire Rune', partner: 'scored_fire_rune', price: 8 }]); }],
    ['B6', 'a ladder that falls', (d) => { d.runePrices = [1, 8, 10, 6, 24]; d.basics = d.basics.map((b) => (/^plain_carved_/.test(b.id) ? { ...b, price: 6 } : b)); }],
    ['B6', 'a rune listed as needing no store row beside its row', (d) => { d.noPartner = { ...d.noPartner, scored_ice_rune: 'a stale reason that is long enough' }; }],
    ['B2', 'Flame Strike\'s rune with no store row (live 10-21: Flame Strike unusable)', (d) => { d.basics = d.basics.filter((b) => b.id !== 'plain_fire_rune'); }],
    ['B2', 'a store food served by hunt tier again', (d) => { withBasic(d, 'salted_shrimp', { tiers: [1] }); }],
    /* five for a gold under the Salted Shrimp's price a point, read off the data (a fixed 50 g went hollow when the store was priced in wage hours) */
    ['B4', 'the Counter sells Cooked Shrimp again (seed.cooked_shrimp, five a point cheaper than the Salted Shrimp)', (d) => {
      const s = d.basics.find((b) => b.id === 'salted_shrimp');
      const gold = Math.max(1, Math.floor((s.price / s.heals) * 5 * ITEMS.cooked_shrimp.heals) - 1);
      d.offers = [...d.offers, { id: 'seed.cooked_shrimp', table: 'seed',
        cost: [{ kind: 'currency', id: 'gold', amount: gold }], grant: [{ kind: 'item', id: 'cooked_shrimp', amount: 5 }] }];
    }],
    ['B3', 'a big shop heal cheaper per point than a small one (Lobster 3.3 g vs Trout 4.0 g)', (d) => { withBasic(d, 'salted_lobster', { price: 60 }); }],
    ['M1', 'a drink that sells for over 5x its crop (the job cap stops holding it)', (d) => { const real = d.vend; d.vend = (items, id) => (id === 'turnip_juice' ? 100 : real(items, id)); }],
    ['M1', 'a drink past the first made from its own crop alone (09 4.23)', (d) => { d.drinkJobs = d.drinkJobs.map((r) => (r.output === 'tomato_juice' ? { ...r, inputs: ['tomato'] } : r)); }],
    ['M1', 'a drink no Cooking job makes', (d) => { d.drinkJobs = d.drinkJobs.filter((r) => r.output !== 'pumpkin_cider'); }],
    ['M1', 'a drink from a crop the vendor does not buy paid three times its press\'s work (the work share swallows the faucet)', (d) => {
      const real = d.vend; d.vend = (items, id) => (id === 'carrot_juice' ? 3 * Math.max(1, PRESS.drink_b1 || 0) : real(items, id)); }],
    ['L1', 'the food cooldown back at 1 s', (d) => { d.consumable = Object.freeze({ ...CONSUMABLE_RULES, laneMs: 1000 }); }],
    ...['earth', 'water', 'fire', 'ice', 'poison', 'rupture'].map((family, i) => ['B1', `a free ${family} rune behind its store row`, (d) => {
      const id = ['chalked', 'scored', 'etched', 'carved', 'graven'][i % 5] + '_' + family + '_rune';
      d.items = { ...d.items, [id]: { ...d.items[id], ammoPerShot: 0 } };
    }]),
    ['R1', 'a target-mode table left unfrozen', (d) => { d.targets = { ...TARGET_MODES }; }],
    ['R2', 'the default hero eats only under 30%', (d) => { d.consumable = Object.freeze({ ...CONSUMABLE_RULES, foodBelowPct: 30 }); }],
    ['R2', 'a hunt stops for lack of stock by default', (d) => { d.onEmpty = { ...ON_EMPTY, default: 'end' }; }],
    ['S2', 'raw food listed as a heal', (d) => { d.rows = [...d.rows, ['heal', 'trout', true]]; }],
    ['S5', 'a supply item left off the list', (d) => { d.rows = d.rows.filter((r) => r[1] !== 'cooked_trout'); }],
    ['S6', 'whetstones made essential', (d) => { d.rows = d.rows.map((r) => (r[1] === 'iron_whetstone' ? ['ammo', r[1], true] : r)); }],
    ['S8', 'a buff type sorted nowhere', (d) => { d.combatBuffs = COMBAT_BUFF_TYPES.filter((t) => t !== 'damage'); }],
    ['H1', 'a walk that is not a whole tick', (d) => { d.hunts = d.hunts.map((h, i) => (i ? h : { ...h, travelS: 15 })); }],
    ['H1', 'the sewer keeps its old name', (d) => { d.hunts = d.hunts.map((h) => (h.id === 'millrace_sewer' ? { ...h, name: 'Millrace Sewer' } : h)); }],
    ['H1', 'a walk back before the town has destinations', (d) => { d.hunts = d.hunts.map((h, i) => (i ? h : { ...h, travelS: 30 })); }],
    ['G1', 'a suggested bag with a parked feast', (d) => {
      const g = d.guides.mill_cellar; d.guides = { ...d.guides, mill_cellar: { ...g, melee: { ...g.melee, buff: { id: 'vegetable_stew', qty: 4 } } } };
    }],
    ['G1', 'a mage bag with no drinks', (d) => {
      const g = d.guides.ridge_camp; d.guides = { ...d.guides, ridge_camp: { ...g, magic: { heal: g.magic.heal, ammo: g.magic.ammo } } };
    }],
    ['L1', 'a falls limit is back', (d) => { d.limits = { ...SESSION_LIMITS, falls: { min: 1, max: 6, default: 4 } }; }],
    ['C1', 'the end order shuffled', (d) => { d.endOrder = ['party_member_died', 'died', ...END_ORDER.slice(2)]; }],
    ['C1', 'Vigour ends a hunt again', (d) => { d.endOrder = END_ORDER.map((r) => (r === 'stamina' ? 'vigour' : r)); }],
    ['C1', 'stamina never ends a hunt', (d) => { d.endOrder = END_ORDER.filter((r) => r !== 'stamina'); }],
    ['C1', 'the floor\'s time never ends a climb', (d) => { d.endOrder = END_ORDER.filter((r) => r !== 'floor_time'); }],
    ['C1', 'the floor\'s time ends a climb with no words', (d) => { const { floor_time: _gone, ...rest } = END_REASON_COPY; d.endCopy = rest; }],
    ['C1', 'an outgrown ground never ends a hunt', (d) => { d.endOrder = END_ORDER.filter((r) => r !== 'outgrown'); }],
    ['C1', 'outgrown behind stamina (the card says Out of stamina, not the next ground)', (d) => { d.endOrder = END_ORDER.filter((r) => r !== 'outgrown').flatMap((r) => (r === 'stamina' ? ['stamina', 'outgrown'] : [r])); }],
    ['C1', 'an outgrown ground ends a hunt with no words', (d) => { const { outgrown: _gone, ...rest } = END_REASON_COPY; d.endCopy = rest; }],
    ['C1', 'a "(s)" plural hack in end copy', (d) => { d.endCopy = { ...END_REASON_COPY, died: { one: 'You died {n} time(s).' } }; }],
  ];
  let missed = 0;
  for (const [code, name, plant] of mutants) {
    const d = REAL();
    try {
      plant(d);
      const fails = check(d);
      const hit = fails.some((x) => x.startsWith(code + ' '));
      console.log(`  ${hit ? 'RED (good)' : 'MISSED    '} ${code} ${name}${hit ? '' : ' — fails: ' + fails.join(' | ')}`);
      if (!hit) missed++;
    } finally {
      delete ITEMS[PLANT];
    }
  }
  const after = check(REAL());
  if (after.length) { console.error('SELFTEST: a plant leaked:\n  ' + after.join('\n  ')); process.exit(2); }
  console.log(`supplies-catalogue --selftest: ${mutants.length} mutants, ${missed} missed`);
  process.exit(missed ? 1 : 0);
}

const isMain = isEntryModule(import.meta.url);
if (isMain) {
  try {
    if (process.argv.includes('--selftest') || process.argv.includes('--mutate')) selftest();
    const fails = check(REAL());
    if (fails.length) {
      console.error('supplies-catalogue: RED');
      fails.forEach((x) => console.error('  ✗ ' + x));
      process.exit(1);
    }
    const n = (k) => SUPPLY_ROWS.filter((r) => r[0] === k).length;
    console.log(`supplies-catalogue: OK — ${SUPPLY_ROWS.length} packed supplies (${n('heal')} heal, ${n('ammo')} ammo, ${n('buff')} parked buff) `
      + `+ ${MANA_SUPPLY_ROWS.length} staged drinks; ${BASIC_SUPPLIES.length} shop supplies paid per use; ${Object.keys(TARGET_MODES).length} target modes; `
      + `default preset valid; ${HUNTS.length} hunts with walks and melee/ranged/magic bags; `
      + `${END_ORDER.length} end reasons and ${RULING_EVENTS.length} timeline events with copy`);
  } catch (e) {
    console.error('supplies-catalogue: HARNESS ERROR — ' + (e && e.stack || e));
    process.exit(2);
  }
}
