#!/usr/bin/env node
// ============================================================
// tests/catalogue-coherence.mjs — EVERY ITEM HAS A SOURCE AND A USE, EVERY SKILL
// HAS A CONSUMER (W0.4, coherence audit 2026-10-10).
//
//   node tests/catalogue-coherence.mjs            the guard
//   node tests/catalogue-coherence.mjs --mutate   mutation proof (every arm bites)
//
// WHY. The audit found 40 catalogued items no player could ever obtain (rows
// authored ahead of engines that never landed), a Rally Seal nothing spent,
// and a Collection Log that counted all of them so 100% was impossible. They
// were cut in W0. This guard keeps the class closed as content grows 10x:
//
//   C1  every ITEMS id has at least one SOURCE (src/data/catalogue-coherence.js
//       itemSources — drops, gathering, recipes, a LISTED Shop row, quests, the
//       start kit, hearthfinds, and a short list of engine-coded grants). A shop
//       price row no Shop tab lists is NOT a source: shop_buy refuses it
//       (`not_listed`), so it opens for nobody (lane/b-orphan-sources 2026-10-22:
//       eleven items hid behind such rows);
//   C2  every ITEMS id has at least one USE (spent, worn, eaten, planted,
//       redeemed, opens something, or named vendor trash);
//   C3  every effect kind an item declares is LIVE (item-effects.js);
//   C4  every SKILLS_DEF skill has a CONSUMER — something uses what it makes,
//       or (combat) an engine reads its level;
//   C5  every engine-coded source/use/consumer row still points at code that
//       names it (a row cannot outlive the code it describes);
//   C6  the Local Shop sells STARTER gear only, the armory's plain iron weapons at their hours of wage aside (no tier >= 2 equippable for gold
//       — top-10 #2: the first upgrade a player wears is one they made), on the
//       legacy equip table AND the outfitter's rows; the one exception is a plain
//       jewelry piece at its shop price (Tyler 2026-11-05, call 5: plain pieces stay in the Shop; since K-3
//       the store's one ceiling over its book, JEWEL_SHOP_PRICE: it never sells under its book);
//   C7  the Collection Log's denominator is obtainableItemIds(), and that set is
//       the whole catalogue;
//   C8  armour climbs (2026-10-21: iron plate gave LESS max HP than bronze, its
//       hand-authored rows had no armourClass so vitals.js counted no armour):
//       C8a every armour row in an ARMOUR_SLOTS slot carries an armourClass with
//           an armour weight (core-model.js ARMOUR_WEIGHT);
//       C8b every rung of the crafted ladder (gear-tiers.js GEAR_ITEMS ids, the
//           hand-authored overrides included) keeps its line's class, and defB
//           never falls as the tier rises inside a (class, slot);
//       C8c a full set of tier t of a class gives at least the max HP, max mana
//           and defence of the tier t-1 set, at tier t's Level (vitals.js).
//       C8d a hand-authored rung keeps every field its generated rung carries
//           (the line's style fields: plate's rangeAtkB/magicAtkB penalty,
//           leather's rangeAtkB/critB) — its own values win, a dropped one fails.
//   C9  the start kit's farm plots equal the first property rung's (the Camp's 2;
//       designer 2026-10-22: the property ladder grants more, the kit never does).
//   C10 one price per property tier: src/data/shops.js property.<id> sells each tier above
//       the Camp exactly once, for gold; homestead-tiers.js states no cost of its own.
//   C11 every source is one a player can REACH (designer 2026-10-22: 140 items dropped only
//       from monsters no open ground spawns, and C1 counted that as a source):
//       C11a every item with a source has a reachable one (reachableSources: open grounds,
//           the listed shop table, kit, gathering, quests, crafts from reachable inputs),
//           or a row in UNREACHABLE naming its fate;
//       C11b no stale row: each tagged id is in ITEMS, has a source, is not AWAITING_ROSTER,
//           is listed once, and is still out of reach;
//       C11c the fate tells the truth: a planned door's items are reached with every planned
//           door open and not without their own; a no-door fate's items are never reached;
//       C11d the rows outside `staged` stay under UNREACHABLE_CEILING, which only falls.
//       C11e the tools (`workTools`, outside the ceiling too) are exactly the faces hr_flags work_benches opens.
//   C12 a house price a player can pay (Andy's report, 2026-10-31: the Keep asked for Bear Pelts for months, and C1 and
//       C7 counted the pelt as a source because monsters no ground spawns dropped it; only C11's door counts):
//       C12a every unlock-granting shop row and storage chest not held costs only items reachableSources() reaches;
//       C12b a held row (homestead-tiers.js HELD_HOME_OFFERS) exists and still costs an item with no door (shrink-only);
//       C12c held rows are the top of their ladder: no visible rung above a held one, none gated on a held home.
//       C12d A PRICE ASKS ONLY WHAT ITS OWN GATE REACHES (09-crafting 4.18 call 6: the Farmstead asked for Oak Logs and the first Kitchen for
//            iron, both a Mosslight Glade record away): a deed's goods are of its step's band or under (homestead-tiers.js `step`, one band a
//            GEAR_STEPS.tierSteps), a room's and the chests' k-th rung of that band plus k - 1, or its own gate's. A job counts at its band only
//            while an open ground opens the band (reachableSources, so C12a owns a good no open ground's record opens).
//   C13 no server function the game reaches trades in an item the catalogue does not hold (coverage bot 2026-11-07: the
//       Farmer's Deed left ITEMS with every source at the 2026-10-23 demolition, and hr_farm_upgrade_plot still took it
//       as payment while the Farm window offered it; C1-C12 read only ITEMS, so an id named only in SQL never reached them):
//       C13a every item id a reached body compares the bag against (`item_id = 'x'`, `item_id in (...)`, a `c_… constant`
//            it compares item_id with) is in ITEMS, or a SERVER_ITEM_DEBT row names its owner; the reached bodies are the
//            client's RPCs, the envelope's section views and the hr-accrue engine's calls, each with every hr_ function it
//            calls (tests/_sql-bodies.mjs, the latest body in apply order);
//       C13b no stale debt row: its id is still named by a reached body and is still no item (shrink-only). The list is
//            EMPTY since lane/c-dead-plot-deed (2026-11-07) cut the deed's server payment and count.
//   C14 nothing sells a cut capability (lane/c-dead-plot-deed, 2026-11-07: the four `plot.*` buildings and the six
//       `worker.*` hires were refused by every verb and listed by no window, and the worker_hire and plot:farm_land
//       gold ladders were sold to a hand-made unlock_buy for gold while nothing read the rung):
//       C14a no SHOP_OFFERS row sits in a cut table (plot, worker) or grants a cut unlock (plot:*, worker, worker_hire);
//       C14b no gold-ladder rung or ladder row (src/data/gold-ladders.js) names a cut unlock.
//   C15 PROTECTED: a piece Tyler ruled can never leave the game stays, under its name, with its way in (Tyler 2026-11-18:
//       "Klappa's Club needs to be 'Klappa's Klub' and it CANNOT be removed from the game"): its ITEMS row carries the ruled
//       name, its drop row is on its monster's table (the bench cut, 2026-11-28: gear drops and no bench reforges, so the Klub
//       is a Gray Wolf Pup's Signature), and a player can reach it (reachableSources). One row now, room for more: a row leaves only
//       on Tyler's word.
//   C17 NO JOB MAKES WHAT DROPS (Tyler 2026-11-18: armor, weapons and shields drop, no bench makes them): no job's good is worn gear, ammo
//       aside. The jewelry and cloak half is 09-crafting 4.13's, whose Trait craft makes a Trait piece, never an item id (the rule's other
//       half: a bench back on the artisan table). It was sewer.mjs's "a weapon recipe back on the bench", read off What next's words.
//   C18 JUNK KEEPS ITS RULE (09-crafting 4.18 call 1; VENDOR_TRASH's header): C18a its words promise no work; C18b nothing pays it out as a
//       prize (Tamsin's picks); C18c a Rare that only sells is a named leader's own piece (KEEPSAKES, shrink-only).
//   C19 THE HEARTHFINDS ARE HIDDEN WHOLE (09-crafting 4.18 call 2): while no player can find one, nothing a player reads names a trophy, its
//       title, the set, its plinth or the word (src/shell, src/session, src/data/text and the coach, the Path, help and titles).
//   C20 EVERY SOLD RUNG'S PERK HAS A LIVE READER (the review of lane/bench-cut-assembled, 2026-11-28: the Kitchen, Forge, Library and
//       Workshop sold rungs 1-5 for 40,000-900,000 gold each whose cookSpeed, noBurn, smithSpeed, runeSpeed, craftSpeed and craftSave
//       nothing read once their skills left): each key a rung of a room HELD_HOME_ROOMS does not name pays is read by a live skill's
//       action (a speed key, src/core/pacing.js speedKeyFor over SKILLS_DEF) or by the reader PERK_READERS names, live by its own test.
//   C16 A DROP NEVER TEACHES (designer 2026-11-19: a pattern is learned per hero through hr_recipe_learn; the hr-accrue "b352"
//       arms that turned any item carrying `recipe` into an instant unlock for whoever got it were cut 2026-11-18, dead since
//       the cookbook cut): C16a no ITEMS row carries `recipe` (a pattern says `teaches`); C16b no engine source the edge
//       ships (supabase/functions/hr-accrue, src/core) spells a `recipe:` key, the flag such an arm would write.
//   C21 ONE GOOD IN, A HANDFUL OUT AT MOST (lane/job-input-ratio, the game designer 2026-12-03; QA pass 13: a kit turned 1 Raw Shrimp
//       into 146 Cooked Shrimp): no job makes more goods a set than its kind's perInputCap times each town input's count (a cook, a press
//       or a refine one for one, any other make 15; an ore, log, bar or plank keeps its bulk unit; a hunted input binds a set), a one-for-one input is
//       gathered a whole try at a time, and the start kit hands out a job's input only in whole tries of it. A RUNG LANDS WHAT ITS NEIGHBOURS
//       DO (QA pass 14: Fletch Bronze Arrows made 1 arrow a set, Iron 1,500, so 143 Bronze Arrows cost 32,354 gp): no kind's set lands
//       RUNG_SPREAD times more or fewer goods than the rung beside it.
//
// THE PENDING LIST is shrink-only. It names the few gaps the audit assigned to
// OTHER W0 lanes, with the lane. An id that gains a use must be removed from it
// (a stale row fails), and no id may be added without a lane to own it.
//
// Exit 0 clean, 1 on any violation, 2 harness error.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Catalogue coherence - every item has a source and a use"):
//  CATALOGUE COHERENCE (W0.4, coherence audit 2026-10-10): every item has a
//  source AND a use, every declared effect kind is live, every skill has a
//  consumer, the Local Shop sells starter gear only, and the Collection Log
//  counts obtainableItemIds(). --mutate plants nine defects on the live data
//  objects (orphan item, dead drop, lost use, stale pending row, dormant
//  effect, idle skill, stale coded source, Iron in the shop, raw-ITEMS log)
//  and requires each CAUGHT by its own arm.
// ============================================================

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain as isEntryModule } from './_is-main.mjs';
import { strip } from './_js-strip.mjs';
import { plant as plantTree } from './hunt-core/fixtures/h1.js';
import { GEAR_ITEMS } from '../src/data/gear-tiers.js';
import { CUT_IDS, CUT_OF } from '../src/data/gear-cuts.js';
import { SIGNATURES, SIGNATURE_DROPS } from '../src/data/signatures.js';
import { ARMOUR_WEIGHT, ARMOUR_SLOTS } from '../src/data/core-model.js';
import { armourWeights, maxHpFor, maxManaFor } from '../src/core/vitals.js';
import {
  itemSources, itemUses, skillConsumers, deadEffectKinds, obtainableItemIds,
  CODED_SOURCES, CODED_USES, ENGINE_SKILL_CONSUMERS, AWAITING_ROSTER, RETIRED_DROPS,
  reachableSources, plannedDoors, UNREACHABLE, UNREACHABLE_FATES, UNREACHABLE_CEILING, VENDOR_TRASH, deepestBandOf,
  // The SAME data identities the module reads (see its re-export note).
  ITEMS, SKILLS_DEF, SHOP_OFFERS, SHOP_LISTED_OFFER_IDS, MONSTERS,
} from '../src/data/catalogue-coherence.js';

import { IMBUE_RULES, imbueItemOf, imbueMade } from '../src/data/imbue-rules.js';
import { jobFaces, STREAM_FACES, IMBUE_JOBS, KIT_FACES } from '../src/data/trades.js';
import { jobRecipes, perInputCap } from '../src/core/trades.js';
import { unclassifiedGrantIds } from '../src/data/item-authority.js';
import { JEWEL_SHOP_PRICE } from '../src/data/jewelry.js';
import { SHOP_ARMORY, armoryPrice } from '../src/data/supply-basics.js';
import { START_CURRENCY, START_INVENTORY } from '../src/data/start-kit.js';
import { OPEN_GROUNDS } from '../src/data/hunt-grounds.js';
import { CROPS } from '../src/data/gathering.js';
import { PROPERTY_TIERS, ROOM_RUNGS, STORAGE_CHESTS, HELD_HOME_OFFERS, HELD_HOME_ROOMS } from '../src/data/homestead-tiers.js';
import { ROOM_PERKS } from '../src/data/perks.js';
import { supplyOn } from '../src/core/hunt/amount.js';
import { SPEED_KEYS, speedKeyFor } from '../src/core/pacing.js';
import { GEAR_STEPS } from '../src/data/danger.js';
import { ITEM_DESC } from '../src/data/item-descriptions.js';
import { tallyRows } from '../src/data/tally-materials.js';
import { HEARTHFIND_TROPHIES, HEARTHFIND_ITEMS, HEARTHFIND_SET_NAME, HEARTHFIND_SET_TITLE, HEARTHFIND_PLINTH } from '../src/data/hearthfind.js';
import { latestBodies, clientRpcNames, serverEntryNames, reachedFunctions } from './_sql-bodies.mjs';
import { GOLD_LADDER_OFFERS, GOLD_LADDER_UNLOCKS } from '../src/data/gold-ladders.js';
const TALLY_TASKS = tallyRows();

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
/* RETIRED IMBUEMENTS: nobody makes them any more, the made ones players own still go on and still work */
/* no drop lands Fine or cut since 2026-12-26 (Tyler: plain pieces stack); a hero may still wear one */
const RETIRED_GEAR = Object.keys(CUT_OF).filter((id) => CUT_OF[id].cut !== 'masterwork');   // a crafter makes those
const RETIRED_IMBUES = Object.keys(IMBUE_RULES).filter((id) => !imbueMade(id)).map(imbueItemOf);
/* the module C11 judges: the shipped one, or a planted copy of the tree's (mutate() only: the bench cut's lists are frozen at load) */
const LIVE = Object.freeze({ ITEMS, reachableSources, plannedDoors, UNREACHABLE_FATES, UNREACHABLE_CEILING });
/* C17's jobs: the shipped ones, or planted ones (mutate() only; the data is frozen). */
let JOBS_PLANT = null;
/* C21's job recipes and kit: the shipped ones, or planted ones (mutate() only; the data is frozen). */
let JOBS_RATIO_PLANT = null;
let KIT_RATIO_PLANT = null;
/* C9's start kit: the shipped one, or a planted one (mutate() only; the data is frozen). */
let KIT_PLANT = null;
/* C10's ladder: the shipped one, or a planted one (mutate() only). */
let TIERS_PLANT = null;
/* C12's held list and chests: the shipped ones, or planted ones (mutate() only). */
let HELD_PLANT = null;
let CHESTS_PLANT = null;
/* C18's Junk list, words, prizes and keepsakes, and C19's read texts: the shipped ones, or planted ones (mutate() only). */
let TRASH_PLANT = null;
let DESC_PLANT = null;
let TALLY_PLANT = null;
let KEEP_PLANT = null;
let READ_PLANT = null;
/* C20's held rooms and rung perks: the shipped ones, or planted ones (mutate() only; the data is frozen). */
let ROOMS_HELD_PLANT = null;
let PERKS_PLANT = null;
/* C20's hunt rule for a food or a drink: the engine's, or a planted one (mutate() only). */
let FOOD_RULE = supplyOn;
/* C13's reached server bodies and debt list: the repo's, or planted ones (mutate() only). */
let BODIES_PLANT = null;
let DEBT_PLANT = null;
/* C14b's gold-ladder rungs: the shipped (frozen) ones, or planted ones (mutate() only). */
let LADDER_PLANT = null;
const realRead = (rel) => readFileSync(join(ROOT, rel), 'utf8');

/* C13: item ids a server function the game reaches still compares the bag against, with no ITEMS row and so no source.
   SHRINK-ONLY like PENDING_SOURCE: a row no reached body names any more fails as stale, and no id may be added without
   a ruling and an owner. EMPTY since lane/c-dead-plot-deed (2026-11-07): its one row, the Farmer's Deed, left the server
   (2027-03-22-dead-plot-deed.sql), so C13a now holds with no exception at all. */
export const SERVER_ITEM_DEBT = Object.freeze({});
let REACHED = null;
const reached = () => REACHED || (REACHED = reachedFunctions(latestBodies(ROOT), [...clientRpcNames(ROOT), ...serverEntryNames(ROOT)]));

/** The item ids one SQL body compares player_inventory's item_id against. */
export function bodyItemIds(body) {
  const ids = new Set();
  for (const m of body.matchAll(/item_id\s*=\s*'([a-z0-9_]+)'/g)) ids.add(m[1]);
  for (const m of body.matchAll(/item_id\s+in\s*\(\s*('[a-z0-9_]+'(?:\s*,\s*'[a-z0-9_]+')*)\s*\)/g)) for (const x of m[1].matchAll(/'([a-z0-9_]+)'/g)) ids.add(x[1]);
  for (const m of body.matchAll(/\b(c_[a-z0-9_]+)\s+constant\s+text\s*:=\s*'([a-z0-9_]+)'/g)) if (new RegExp('item_id\\s*=\\s*' + m[1] + '\\b').test(body)) ids.add(m[2]);
  return ids;
}

/* C13. An item the server trades in that the catalogue does not hold has no source, whatever C1 says about ITEMS. */
export function serverItemFails({ bodies = BODIES_PLANT || reached(), debt = DEBT_PLANT || SERVER_ITEM_DEBT } = {}) {
  const out = [];
  if (bodies.size < 200) out.push(`C13 the walk reached only ${bodies.size} server functions: the extraction broke, not the server`);
  const named = new Map();
  for (const [fn, b] of bodies) for (const id of bodyItemIds(b)) { if (!named.has(id)) named.set(id, []); named.get(id).push(fn); }
  for (const [id, fns] of named) {
    if (!ITEMS[id] && !debt[id]) out.push(`C13a ${fns.join(', ')} compare(s) the bag against ${id}, which is no item in src/data/items.js: nothing can source it, so cut that path or add the row with a source`);
  }
  for (const id of Object.keys(debt)) {
    if (!named.has(id)) out.push(`C13b stale SERVER_ITEM_DEBT row ${id}: no server function the game reaches names it now, delete the row`);
    else if (ITEMS[id]) out.push(`C13b stale SERVER_ITEM_DEBT row ${id}: it is an item again, delete the row`);
  }
  return out;
}

/* C20. EVERY SOLD RUNG'S PERK HAS A LIVE READER. A room HELD_HOME_ROOMS does not name sells every rung ROOM_RUNGS lists, and the rung
   pays ROOM_PERKS[room][rung - 1]. A speed key is live while a live skill acts at it (SKILLS_DEF through speedKeyFor); any other key
   is live by its reader's own test below. A key with no row here is red: a new perk names its reader before a rung may sell it. */
export const PERK_READERS = Object.freeze({
  /* read off the engine itself: a hero with foodPm restores more by the hunt's own rule (hunt-core/amount.mjs cellar-paths plays it whole) */
  restore: { reader: 'what a food or a drink restores in a hunt (the Cellar)', live: () => FOOD_RULE({ world: { risk: 'bold' }, ground: { id: 'no_scale' } }, { foodPm: 500 }, 'hp', 100) === 150 },
  /* hr_apply lengthens the buff, and nothing in a hunt reads one (systems audit item 9, 2026-12-22): the Cellar paid this until 2026-12-27 */
  buffDuration: { reader: 'a food buff, which no hunt reads', live: () => false },
  farmPlots: { reader: 'hr_farm_plot_cap adds farm beds (the Garden)', live: () => Object.keys(CROPS).length > 0 },
  trophyMounts: { reader: 'the home wall, which hangs nothing (world-boot.js trophies: null)', live: () => false },
  noBurn: { reader: 'the cooking burn', live: (skills) => !!skills.cooking },
  craftSave: { reader: 'the crafting save roll', live: (skills) => !!skills.crafting },
});
export function soldPerkFails({ held = ROOMS_HELD_PLANT || HELD_HOME_ROOMS, perks = PERKS_PLANT || ROOM_PERKS, rungs = ROOM_RUNGS, skills = SKILLS_DEF } = {}) {
  const out = [];
  const acted = new Set(Object.keys(skills).map((k) => speedKeyFor(k)));
  for (const room of Object.keys(rungs)) {
    if (held.includes(room)) continue;
    (rungs[room] || []).forEach((_, i) => {
      for (const key of Object.keys((perks[room] || [])[i] || {})) {
        const r = PERK_READERS[key];
        if (SPEED_KEYS[key]) { if (!acted.has(key)) out.push(`C20 ${room} rung ${i + 1} is sold and pays ${key}, a speed no live skill acts at: hold the room (HELD_HOME_ROOMS)`); }
        else if (!r) out.push(`C20 ${room} rung ${i + 1} pays ${key}, and no reader is named for it (PERK_READERS)`);
        else if (!r.live(skills)) out.push(`C20 ${room} rung ${i + 1} is sold and pays ${key}, whose reader (${r.reader}) is not live: hold the room (HELD_HOME_ROOMS)`);
      }
    });
  }
  return out;
}

/* C14. The cut capabilities (lane/c-dead-plot-deed, 2026-11-07): the plot buildings, the worker hires and the crew and
   farm-land gold ladders. Every verb refused the shop rows, nothing read what any of them granted, and two ladders took
   gold for it. Nothing may sell one again, under the old table or any other. */
export const CUT_TABLES = Object.freeze(['plot', 'worker']);
export const CUT_UNLOCK = (id) => typeof id === 'string' && (id.startsWith('plot:') || id === 'worker' || id === 'worker_hire');
export function cutCapabilityFails({ offers = SHOP_OFFERS, ladder = LADDER_PLANT || GOLD_LADDER_OFFERS, ladders = GOLD_LADDER_UNLOCKS } = {}) {
  const out = [];
  for (const o of offers) {
    if (!o) continue;
    const g = (o.grant || []).find((x) => x && x.kind === 'unlock' && CUT_UNLOCK(x.id));
    if (CUT_TABLES.includes(o.table) || g) out.push(`C14a shop row ${o.id} sells a cut capability (${g ? g.id : 'table ' + o.table}): nothing reads it`);
  }
  for (const r of ladder) if (r && CUT_UNLOCK(r.unlock_id)) out.push(`C14b gold-ladder rung ${r.offer_id} sells the cut ${r.unlock_id}: nothing reads it`);
  for (const u of ladders) if (u && CUT_UNLOCK(u.unlock_id)) out.push(`C14b gold-ladder row ${u.unlock_id} is a cut ladder: nothing reads it`);
  return out;
}

/* C16. A DROP NEVER TEACHES. An item row with `recipe` was the b352 scroll shape: three hr-accrue arms (the hunt, gather and
   bench builders) turned it into a `recipe:<id>` flag for whoever got it instead of an item. They were cut 2026-11-18; a
   pattern is an item that `teaches`, read per hero through hr_recipe_learn. So the shape stays out of the data, and no engine
   source the edge ships spells the flag key it would write (comments blanked; hr_recipe_learn writes it in SQL). */
let ENGINE_PLANT = null;
function engineSources() {
  if (ENGINE_PLANT) return ENGINE_PLANT;
  const out = [];
  const walk = (rel) => {
    for (const e of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
      const r = rel + '/' + e.name;
      if (e.isDirectory()) walk(r);
      else if (/\.(m?js|ts)$/.test(e.name)) out.push({ name: r, text: realRead(r) });
    }
  };
  walk('supabase/functions/hr-accrue');
  walk('src/core');
  return out;
}
export function dropTeachFails({ items = ITEMS, sources = engineSources() } = {}) {
  const out = [];
  for (const [id, it] of Object.entries(items)) {
    if (it && typeof it === 'object' && 'recipe' in it) {
      out.push(`C16a item ${id} carries \`recipe\`, the old scroll shape: a drop is an item, and a pattern \`teaches\` (learned per hero through hr_recipe_learn)`);
    }
  }
  if (sources.length < 20) out.push(`C16b only ${sources.length} engine source(s) read: the scan is reading the wrong tree`);
  for (const s of sources) {
    if (/[`'"]recipe:/.test(strip(s.text).noC)) {
      out.push(`C16b ${s.name} spells a \`recipe:\` key: a recipe unlock is hr_recipe_learn's (per hero), never an engine grant on a drop`);
    }
  }
  return out;
}

/* C15. PROTECTED PIECES (Tyler 2026-11-18, of Klappa's Klub, the tribute to Andy, who has done much of this game's real testing:
   "Klappa's Club needs to be 'Klappa's Klub' and it CANNOT be removed from the game"). Each row: the item id, the name it must carry,
   and its way in: since Tyler made it a Signature (2026-12-24) it lands only as that Signature, on `ground`, from `monster`, often enough that
   a player meets it (`hours`, the longest a hero may expect to hunt for one). A row leaves only on Tyler's word. */
let SIG_DROPS_PLANT = null, SIGNATURES_PLANT = null;
export const PROTECTED = Object.freeze([
  Object.freeze({ id: 'klappas_club', name: 'Klappa\'s Klub', ground: 'meadowbrook_thicket', monster: 'gray_whelp', hours: 10,
    ruling: 'Tyler 2026-11-18: Klappa\'s Klub CANNOT be removed from the game' }),
]);
export function protectedFails({ items = ITEMS, signatures = SIGNATURES_PLANT || SIGNATURES, drops = SIG_DROPS_PLANT || SIGNATURE_DROPS, reach = reachableSources() } = {}) {
  const out = [];
  for (const p of PROTECTED) {
    const it = items[p.id];
    if (!it) { out.push(`C15 ${p.id} is gone from ITEMS (${p.ruling})`); continue; }
    if (it.n !== p.name) out.push(`C15 ${p.id} is named ${JSON.stringify(it.n)}, the ruling names it ${JSON.stringify(p.name)} (${p.ruling})`);
    const sig = signatures[p.id], d = drops[p.id];
    if (!sig || sig.name !== p.name) out.push(`C15 ${p.id} is no Signature named ${JSON.stringify(p.name)} (${p.ruling})`);
    if (!sig || !d || d.ground !== p.ground || d.base !== p.id || sig.home.id !== p.monster) out.push(`C15 ${p.id}: ${p.monster} no longer drops it on ${p.ground} (${p.ruling})`);
    else if (!(d.hours > 0 && d.hours <= p.hours)) out.push(`C15 ${p.id}: it takes ${d.hours} hours to find, over ${p.hours} (${p.ruling})`);
    if (!reach.has(p.id)) out.push(`C15 ${p.id}: no player can reach it (${p.ruling})`);
  }
  return out;
}

/* C17. Every work row's good: the jobs' (the last artisan rows, the hearth's fuel runs, made none and retired with the old Inner Flame
   skill, 2026-12-05). */
const WORN = { weapon: 1, armor: 1, jewelry: 1, offhand: 1 };
export function madeGearFails({ jobs = jobFaces(), items = ITEMS } = {}) {
  const out = [];
  /* THE ONE GOOD WORN GEAR A JOB HANDS BACK (owner 2026-12-25, "make it all worth crafting"): a Masterwork, and only for its own plain piece, so the piece
     still comes from a hunt and the job only betters it */
  const finishes = (j) => { const c = CUT_OF[j.output]; return !!(c && c.cut === 'masterwork' && (j.inputs || []).includes(c.base)); };
  const rows = jobs.filter((j) => !finishes(j)).map((j) => ({ id: j.id, output: j.output }));
  if (jobs.length < 100) out.push(`C17 only ${jobs.length} jobs: nothing to judge`);
  for (const r of rows) {
    const it = r.output ? items[r.output] : null;
    if (it && it.type !== 'ammo' && (WORN[it.type] || (it.slot && it.slot !== 'ammo'))) out.push(`C17 ${r.id} makes ${r.output}, worn gear: gear drops, no work row makes it (Tyler 2026-11-18)`);
  }
  return out;
}

/* C21. ONE GOOD IN, A HANDFUL OUT AT MOST (lane/job-input-ratio, the game designer 2026-12-03; QA pass 13: a kit turned 1 Raw Shrimp into
   146 Cooked Shrimp). Every job's goods a set over each town input's count a set stays at or under its kind's perInputCap (a cook, a press
   or a refine 1, any other make 15, a charge too; a counted kind, ore, log, bar or plank, keeps its bulk unit and a hunted input binds a
   set by the cover rule), the job
   that gathers a good lands what its consumer spends, and a kit hands out a job's input only in whole tries of that job. */
export const INPUT_RATIO_KIT = Object.freeze({ shrimp: 'meal_b0' });
/* the most one kind's set may land over (or under) the rung beside it: an order of magnitude. A meal's set falls about 1.8x a band as the
   food heals more (146 to 23 over nine bands); a rung ten times off its neighbour is a set counted on another basis (QA pass 14). */
export const RUNG_SPREAD = 10;
export function inputRatioFails({ jobs = JOBS_RATIO_PLANT || jobRecipes(), kit = KIT_RATIO_PLANT || START_INVENTORY, kitJobs = INPUT_RATIO_KIT } = {}) {
  const out = [];
  if (jobs.length < 100) out.push(`C21 only ${jobs.length} job recipes: nothing to judge`);
  const madeBy = new Map(jobs.filter((r) => !Object.keys(r.inputs).length).map((r) => [r.face, r]));
  const hunted = new Set(Object.values(STREAM_FACES).flat().concat(IMBUE_JOBS.flatMap((j) => Object.keys(j.inputs))));
  /* each face's kind (KIT_FACES), so a bar or a plank fed to a charge keeps its load (perInputCap's null) and fed to anything else is capped */
  const kindOfFace = new Map(Object.entries(KIT_FACES).flatMap(([k, faces]) => faces.filter(Boolean).map((f) => [f, k])));
  for (const r of jobs) {
    /* one material may come as two bands' goods (KINDS `early`, 09 4.23: Carrots and Turnips), so a material's faces are counted together: their
       goods hold the cap, and the shares of a gather's try they are add up to one try, to the rounding of each face in the smallest amount
       the job can be ordered in (src/core/trades.js smallLots) */
    const mats = new Map();
    for (const [id, n] of Object.entries(r.inputs)) {
      if (hunted.has(id)) continue;
      const k = kindOfFace.get(id) || id;
      if (!mats.has(k)) mats.set(k, []);
      mats.get(k).push([id, n]);
    }
    for (const [k, list] of mats) {
      const cap = perInputCap(r.kind, k), n = list.reduce((a, [, x]) => a + x, 0), ids = list.map(([id]) => id).join(' and ');
      if (cap != null && r.out > n * cap) out.push(`C21 ${r.id} makes ${r.out} ${r.face} from ${n} ${ids}: ${r.out / n} goods an input, over the ${cap} its kind allows (src/data/trades.js TRADE_LEVERS.perInput)`);
      const gs = list.map(([id, x]) => [madeBy.get(id), x]);
      if (cap !== 1 || !gs.every(([g]) => g)) continue;
      const lots = [r.out, ...Object.values(r.inputs)].reduce((x, y) => { while (y) [x, y] = [y, x % y]; return x; });
      const tries = gs.reduce((a, [g, x]) => a + x / g.out, 0), slack = gs.reduce((a, [g]) => a + (0.5 * lots) / g.out, 0);
      if (list.length === 1 ? tries !== 1 : Math.abs(tries - 1) > slack + 1e-9) out.push(`C21 ${gs.map(([g]) => `${g.id} lands ${g.out} ${g.face}`).join(' and ')} a try while ${r.id} spends ${list.map(([, x]) => x).join(' and ')}: one try of the gather is not one try of its cook`);
    }
  }
  /* a rung lands what its neighbours do: each kind's sets by band, each beside the band under it */
  const byKind = new Map();
  for (const r of jobs) { if (!byKind.has(r.kind)) byKind.set(r.kind, []); byKind.get(r.kind).push(r); }
  for (const list of byKind.values()) {
    list.sort((a, b) => a.band - b.band);
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      if (a.band === b.band || !(a.out > 0) || !(b.out > 0)) continue;
      const lo = a.out < b.out ? a : b, hi = lo === a ? b : a;
      if (hi.out >= lo.out * RUNG_SPREAD) out.push(`C21 ${lo.id} lands ${lo.out} ${lo.face} a set beside ${hi.id}'s ${hi.out}: ${Math.round(hi.out / lo.out)}x off its neighbour (RUNG_SPREAD ${RUNG_SPREAD})`);
    }
  }
  for (const [id, recipe] of Object.entries(kitJobs)) {
    const r = jobs.find((j) => j.id === recipe), n = r && r.inputs[id], held = Number(kit[id]) || 0;
    if (!n) out.push(`C21 the kit's ${id} names ${recipe}, which spends none`);
    else if (held % n !== 0 || held < n) out.push(`C21 the start kit holds ${held} ${id}, not whole tries of ${recipe} (${n} a try)`);
  }
  for (const id of Object.keys(kit)) if (!kitJobs[id] && jobs.some((r) => r.inputs[id] > 1 && !hunted.has(id))) out.push(`C21 the start kit holds ${id}, a job input with no try named in INPUT_RATIO_KIT`);
  return out;
}

/* Gaps the audit handed to another W0 lane. SHRINK-ONLY: see the header. */
export const PENDING_USE = Object.freeze({
  warboss_standard: 'the cut list (plan L36): the trophy wall left with the old dungeons, cut whole 2026-11-20 (L10)',
  lexarch_seal:     'the cut list (plan L36): the trophy wall left with the old dungeons, cut whole 2026-11-20 (L10)',
  voidwoven_sigil:  'the cut list (plan L36): the trophy wall left with the old dungeons, cut whole 2026-11-20 (L10)',
  dragon_relic:     'the cut list (plan L36): the trophy wall left with the old dungeons, cut whole 2026-11-20 (L10)',
  /* The designer's 11-10 Krell's Hold (ruling 6: it trades). Its use is the door of a keyed hall, a new room kind (that design's engine
     piece 5, on the pre-EA Security list); the row leaves the day that verb spends it (the Krell lane's row, carried by lane/d-packs-retune). */
  hall_key:         'Krell\'s Hold piece 5 — the keyed hall spends it on entry (systems-engineer, backend-architect)',
  /* The old roster's late materials (UNREACHABLE `later`: no source either). Their one use was the House's held top, which the designer
     re-costed to the Barrow March on 2026-11-15 (lane/d-audit-balance-2, homestead-tiers.js HELD_HOME_OFFERS now empty). Each row leaves
     when the next region gives it a use, or Tyler cuts it with its `later` row. */
  keystone:         'the next region (lane/d-next-region, designer): a use, or the cut list with UNREACHABLE later',
  ancient_rune:     'the next region (lane/d-next-region, designer): a use, or the cut list with UNREACHABLE later',
  dragon_gem:       'the next region (lane/d-next-region, designer): a use, or the cut list with UNREACHABLE later',
  /* Its one use, the Hunter's Feast, was cut with the cookbooks (designer 2026-11-18); the designer keeps the hide for the tier 7 cloak
     (itemization plan §4: the Trollhide Cape re-tiered to 7, crafted at the ladder's cloak). The row leaves when that recipe lands. */
  troll_hide:       'the tier 7 cloak recipe (itemization plan §4, ladder phase 8): the Trollhide Cape',
});
/* Items with NO source today, each with the ruling and the lane that closes it. SHRINK-ONLY like PENDING_USE: a
   row whose id gained a source or left ITEMS fails; no id may be added without a ruling and an owner. They are the
   items the hidden shop rows used to "source" (lane/b-orphan-sources, 2026-10-22, PRIORITY_BOARD backlog). */
export const PENDING_SOURCE = Object.freeze({
  apprentice_staff:  'cut: a stat copy of the Practice Staff (merge rung 1 into the practice kit), systems-engineer',
  apprentice_wand:   'cut: a stat copy of the Practice Wand (merge rung 1 into the practice kit), systems-engineer',
  apprentice_primer: 'cut: a stat copy of the Practice Spellbook (merge rung 1 into the practice kit), systems-engineer',
  stone_maul:        'cut: a stat copy of the Practice Club (merge rung 1 into the practice kit), systems-engineer',
  /* The loot bands took its one source, Old Grayjaw's equipment row (designer loot redesign 2026-10-23, lane b-loot-bands). */
  shortbow:          'cut: a stat copy of the Practice Bow (merge rung 1 into the practice kit), systems-engineer',
  /* THE CROWNS STORE'S TRAINING ITEMS (Tyler 2026-11-14: "store bought items other than crowns are non tradable"): the bound copies of the
     Arms Master's rows (src/data/training.js TRAINING_GEAR_ITEMS, bop). Their one door is hr_crown_store_buy, specified in
     2027-04-23-training-gear.sql and unbuilt until the Crowns ledger exists; each row leaves the day that verb sells it (backend-architect). */
  training_sword_12h_bound:  'Crowns store (Tyler 2026-11-14) - hr_crown_store_buy after the Crowns ledger, backend-architect',
  training_sword_24h_bound:  'Crowns store (Tyler 2026-11-14) - hr_crown_store_buy after the Crowns ledger, backend-architect',
  training_bow_12h_bound:    'Crowns store (Tyler 2026-11-14) - hr_crown_store_buy after the Crowns ledger, backend-architect',
  training_bow_24h_bound:    'Crowns store (Tyler 2026-11-14) - hr_crown_store_buy after the Crowns ledger, backend-architect',
  training_wand_12h_bound:   'Crowns store (Tyler 2026-11-14) - hr_crown_store_buy after the Crowns ledger, backend-architect',
  training_wand_24h_bound:   'Crowns store (Tyler 2026-11-14) - hr_crown_store_buy after the Crowns ledger, backend-architect',
  training_shield_12h_bound: 'Crowns store (Tyler 2026-11-14) - hr_crown_store_buy after the Crowns ledger, backend-architect',
  training_shield_24h_bound: 'Crowns store (Tyler 2026-11-14) - hr_crown_store_buy after the Crowns ledger, backend-architect',
  /* (Tier 7's caster pair, hatchets and crossbow left: Lord Krell's hall row names them since the keyed hall folded, lane/b-barrow-integrate
     2026-11-14; reachable since the March opened, lane/b-open-march.) */
  /* (The six staged uniques past Dawnsteel kept as named pieces, 28-named-pieces.md 2.7, left with lane/named-piece-drops: each one's door is a
     Rare row on its home monster, staged with its ground, src/data/catalogue-coherence.js UNREACHABLE.staged.) */
});
export const PENDING_CONSUMER = Object.freeze({
  /* (prayer's row left with the skill, 2026-10-27) */
  /* (inner_flame's row left with the skill, its XP and its fuel runs, lane/cloud-retire-flame-skill 2026-12-05: 02-architecture.md 2b,
     09-crafting.md 4.13 row 3) */
});

const EQUIP_TYPES = { weapon: 1, armor: 1, jewelry: 1, ammo: 1 };

export function check({ read = realRead, unreachable = UNREACHABLE } = {}) {
  const fails = [];
  const ids = Object.keys(ITEMS);
  /* The grant universe's partition, called the way its own doc says (no argument): it read a name nothing defines until 2026-11-04. */
  const limbo = unclassifiedGrantIds();
  if (limbo.length) fails.push(`item-authority: ${limbo.length} granted id(s) neither ownable nor excluded: ${limbo.slice(0, 5).join(', ')}`);
  const src = itemSources();
  const uses = itemUses();

  // C1 / C2
  /* AWAITING_ROSTER (src/data/catalogue-coherence.js): kept, sourceless until
     the new roster, exempt from C1/C2, shrink-only — a row that gained a
     source or left ITEMS is stale and fails here. */
  const awaiting = new Set(AWAITING_ROSTER);
  const staleAwait = AWAITING_ROSTER.filter((id) => !ITEMS[id] || src.has(id));
  if (staleAwait.length) fails.push(`C1 stale AWAITING_ROSTER row(s) — the id gained a source or left ITEMS, delete the row: ${staleAwait.join(', ')}`);
  /* RETIRED_DROPS, RETIRED_IMBUES and RETIRED_GEAR: kept for the bags that hold them, sourceless for good. A row with a source, or no ITEMS row, is stale. */
  const retired = new Set([...RETIRED_DROPS, ...RETIRED_IMBUES, ...RETIRED_GEAR]);
  const staleRetired = [...retired].filter((id) => !ITEMS[id] || src.has(id));
  if (staleRetired.length) fails.push(`C1 stale RETIRED_DROPS, RETIRED_IMBUES or RETIRED_GEAR row(s) — something drops or makes it again, or it left ITEMS: ${staleRetired.join(', ')}`);
  const noSource = ids.filter((id) => !src.has(id) && !awaiting.has(id) && !retired.has(id) && !PENDING_SOURCE[id]);
  const stalePendingSource = Object.keys(PENDING_SOURCE).filter((id) => !ITEMS[id] || src.has(id));
  if (stalePendingSource.length) fails.push(`C1 stale PENDING_SOURCE row(s) — the id gained a source or left ITEMS, delete the row: ${stalePendingSource.join(', ')}`);
  if (noSource.length) fails.push(`C1 ${noSource.length} item(s) with NO SOURCE (no drop, node, recipe, shop, reward or coded grant): ${noSource.join(', ')}`);
  const noUse = ids.filter((id) => !uses.has(id) && !PENDING_USE[id] && !awaiting.has(id) && !retired.has(id));
  if (noUse.length) fails.push(`C2 ${noUse.length} item(s) with NO USE (nothing spends, wears, eats, plants or redeems them): ${noUse.join(', ')}`);
  const staleUse = Object.keys(PENDING_USE).filter((id) => !ITEMS[id] || uses.has(id));
  if (staleUse.length) fails.push(`C2 stale PENDING_USE row(s) — the gap is closed, delete the row: ${staleUse.join(', ')}`);

  // C3
  const dead = deadEffectKinds();
  if (dead.length) fails.push(`C3 item(s) declare an effect no engine reads: ${dead.join(', ')}`);

  // C4
  const consumers = skillConsumers();
  const noConsumer = Object.keys(SKILLS_DEF).filter((s) => !consumers.has(s) && !PENDING_CONSUMER[s]);
  if (noConsumer.length) fails.push(`C4 skill(s) with NO CONSUMER (nothing uses what they make): ${noConsumer.join(', ')}`);
  const staleSkill = Object.keys(PENDING_CONSUMER).filter((s) => !SKILLS_DEF[s] || consumers.has(s));
  if (staleSkill.length) fails.push(`C4 stale PENDING_CONSUMER row(s) — delete the row: ${staleSkill.join(', ')}`);

  // C5 — every coded row is still true of its file.
  const coded = [
    ...Object.entries(CODED_SOURCES).map(([id, r]) => ['source', id, r]),
    ...Object.entries(CODED_USES).map(([id, r]) => ['use', id, r]),
    ...Object.entries(ENGINE_SKILL_CONSUMERS).map(([id, r]) => ['consumer', id, r]),
  ];
  for (const [kind, id, r] of coded) {
    let text = '';
    try { text = read(r.file); } catch (e) { fails.push(`C5 coded ${kind} ${id}: ${r.file} is unreadable (${e.message})`); continue; }
    if (text.indexOf(r.needle) < 0) fails.push(`C5 coded ${kind} ${id}: ${r.file} no longer contains ${JSON.stringify(r.needle)} — the row describes code that is gone`);
    if (kind !== 'consumer' && !ITEMS[id]) fails.push(`C5 coded ${kind} ${id}: not an item`);
    if (kind === 'consumer' && !SKILLS_DEF[id]) fails.push(`C5 coded consumer ${id}: not a skill`);
  }

  // C6 — the Local Shop is a starter counter.
  const loud = [];
  for (const o of SHOP_OFFERS) {
    if (!o || (o.table !== 'equip' && o.table !== 'supply')) continue;
    const gold = ((o.cost || []).find((c) => c && c.kind === 'currency' && c.id === 'gold') || {}).amount || 0;
    for (const g of o.grant || []) {
      const it = ITEMS[g.id] || {};
      /* a plain jewel at its shop price (src/data/jewelry.js JEWEL_SHOP_PRICE, the store's one ceiling over its book, K-3): the Shop
         never sells it under its book */
      if (o.table === 'supply' && Object.prototype.hasOwnProperty.call(JEWEL_SHOP_PRICE, g.id) && gold === JEWEL_SHOP_PRICE[g.id] && gold > (Number(it.v) || 0)) continue;
      /* THE ARMORY (designer 2026-12-11, lane/gold-sink; supply-basics.js SHOP_ARMORY): the plain iron weapon of a way at its hours of wage (no bench
         makes a weapon since the bench cut, so it undercuts no crafter); at any other price it is loud */
      if (o.table === 'supply' && SHOP_ARMORY.items.includes(g.id) && gold === armoryPrice(g.id)) continue;
      if (EQUIP_TYPES[it.type] && Number(it.tier) >= 2) loud.push(`${o.id} (tier ${it.tier})`);
      if (EQUIP_TYPES[it.type] && Number(it.reqLv) > 1) loud.push(`${o.id} (req ${it.reqSkill} ${it.reqLv})`);
    }
  }
  if (loud.length) fails.push(`C6 the Local Shop sells past-starter gear, undercutting Smithing/Crafting: ${loud.join(', ')}`);

  // C7 — the Collection Log counts what can be got, and that is everything.
  const ob = obtainableItemIds();
  const pendingSrc = Object.keys(PENDING_SOURCE).filter((id) => ITEMS[id] && !src.has(id)).length;
  if (ob.size + awaiting.size + pendingSrc + retired.size !== ids.length) fails.push(`C7 obtainableItemIds() has ${ob.size} of ${ids.length} items (${awaiting.size} awaiting the roster, ${pendingSrc} pending a source, ${retired.size} retired drops) — the Collection Log would be unfinishable`);
  // C8 — armour climbs.
  fails.push(...armourLadderFails());
  // C9 — the start kit's farm plots are the first property rung's (designer 2026-10-22: the kit made 4 plot rows
  // on a Camp that holds 2, so two rows the server's plant refuses sat in the Farm window; the ladder grants more).
  const kit = KIT_PLANT || START_CURRENCY;
  if (kit.farmPlots !== PROPERTY_TIERS[0].plots) fails.push(`C9 the start kit makes ${kit.farmPlots} farm plot(s), the ${PROPERTY_TIERS[0].name} holds ${PROPERTY_TIERS[0].plots}`);
  // C10 — ONE PRICE per property tier: src/data/shops.js `property.<id>` (what the server charges). The ladder states no
  // cost of its own (it drifted once: ashlar after Stonemason was cut), and every tier above the Camp is sold by one row.
  const tiers = TIERS_PLANT || PROPERTY_TIERS;
  tiers.forEach((t, i) => {
    if (Object.prototype.hasOwnProperty.call(t, 'cost')) fails.push(`C10 PROPERTY_TIERS[${i}] (${t.id}) states a price: it lives only in src/data/shops.js`);
    if (i === 0) return;
    const sold = SHOP_OFFERS.filter((o) => (o.grant || []).some((g) => g && g.kind === 'unlock' && g.id === 'property:' + t.id && g.amount === i));
    const gold = sold.length === 1 ? (sold[0].cost || []).find((c) => c.kind === 'currency' && c.id === 'gold') : null;
    if (sold.length !== 1 || sold[0].id !== 'property.' + t.id || !gold || !(gold.amount > 0)) fails.push(`C10 property tier ${i} (${t.id}) is sold by ${sold.length} shop row(s), want one priced property.${t.id}`);
  });
  // C11 — a source a player can reach.
  const far = reachFails({ src, awaiting, unreachable });
  fails.push(...far.fails);
  // C12 — a house price a player can pay.
  fails.push(...housePriceFails());
  fails.push(...priceGateFails());
  // C18 — Junk keeps its rule.
  fails.push(...junkFails());
  // C19 — the Hearthfinds are hidden whole.
  fails.push(...hearthfindHiddenFails());
  // C13 — no server function the game reaches trades in an item the catalogue does not hold.
  fails.push(...serverItemFails());
  // C14 — nothing sells a cut capability.
  fails.push(...cutCapabilityFails());
  // C20 — every sold rung's perk has a live reader.
  fails.push(...soldPerkFails());
  // C15 — a protected piece stays, under its name, with its way in.
  fails.push(...protectedFails());
  // C16 — a drop never teaches.
  fails.push(...dropTeachFails());
  // C17 — no job makes what drops.
  fails.push(...madeGearFails({ jobs: JOBS_PLANT || jobFaces() }));
  // C21 — one good in, a handful out at most; a kit hands out whole tries.
  fails.push(...inputRatioFails());
  return { fails, counts: { items: ids.length, skills: Object.keys(SKILLS_DEF).length, pendingUse: Object.keys(PENDING_USE).length, pendingConsumer: Object.keys(PENDING_CONSUMER).length, pendingSource: Object.keys(PENDING_SOURCE).length, awaiting: AWAITING_ROSTER.length, ...far.counts } };
}

/* C11. Every source a player can walk through, and every out-of-reach item tagged with the door that will
   source it, the tag proved by opening that door. */
export function reachFails({ src = itemSources(), awaiting = new Set(AWAITING_ROSTER), unreachable = UNREACHABLE, cc = LIVE } = {}) {
  const { ITEMS, reachableSources, plannedDoors, UNREACHABLE_FATES, UNREACHABLE_CEILING } = cc;
  const out = [];
  const reach = reachableSources();
  const fateOf = new Map();
  const dupes = [];
  for (const [fate, list] of Object.entries(unreachable)) {
    if (!UNREACHABLE_FATES[fate]) out.push(`C11c unknown fate ${JSON.stringify(fate)} (fates: ${Object.keys(UNREACHABLE_FATES).join(', ')})`);
    for (const id of list) { if (fateOf.has(id)) dupes.push(id); fateOf.set(id, fate); }
  }
  if (dupes.length) out.push(`C11b id(s) tagged twice: ${dupes.join(', ')}`);
  const lies = Object.keys(ITEMS).filter((id) => src.has(id) && !reach.has(id) && !awaiting.has(id) && !fateOf.has(id));
  if (lies.length) out.push(`C11a ${lies.length} item(s) whose every source is out of a player's reach (a monster no open ground spawns, a shop table the Shop does not list, a craft from such an input) — give one a reachable source or tag its fate in UNREACHABLE: ${lies.join(', ')}`);
  const stale = [...fateOf.keys()].filter((id) => !ITEMS[id] || !src.has(id) || awaiting.has(id) || reach.has(id));
  if (stale.length) out.push(`C11b stale UNREACHABLE row(s) — the id is reachable now, has no source (C1's AWAITING_ROSTER) or left ITEMS; delete the row and lower the ceiling: ${stale.join(', ')}`);
  const all = reachableSources(plannedDoors());
  const without = {};
  for (const [id, fate] of fateOf) {
    const f = UNREACHABLE_FATES[fate];
    if (!f || reach.has(id)) continue;
    if (f.open) {
      without[fate] ||= reachableSources(plannedDoors(fate));
      if (!all.has(id)) out.push(`C11c ${id} is tagged ${fate} but opening every planned door does not reach it`);
      else if (without[fate].has(id)) out.push(`C11c ${id} is tagged ${fate} but another door reaches it (${without[fate].get(id)}): tag that door`);
    } else if (all.has(id)) out.push(`C11c ${id} is tagged ${fate} (no door) but a planned door reaches it (${all.get(id)}): tag that door`);
  }
  /* Only `staged` sits outside the ceiling. The bench cut's traitBase and jobFind did too, under lists that filled themselves (every
     sourceless step ring, every unpaid trophy): both are typed now, and C11a owns a new one. */
  /* THE TOOLS (09-crafting 4.19) sit outside it as a staged ground does: built, and waiting on one switch. C11e keeps that from being a
     way round the ceiling: the row is exactly what the switch opens, no item more. */
  const held = [...fateOf.values()].filter((f) => f !== 'staged' && f !== 'workTools').length;
  const dark = new Set(jobFaces().map((j) => j.output));
  const opens = [...new Set(jobFaces({ tools: true }).map((j) => j.output))].filter((id) => !dark.has(id)).sort();
  const filed = [...fateOf].filter(([, f]) => f === 'workTools').map(([id]) => id).sort();
  if (opens.join() !== filed.join()) out.push(`C11e UNREACHABLE.workTools is ${filed.join(', ')}, not the faces the switch opens (${opens.join(', ')}): it sits outside the ceiling only for those`);
  if (held > UNREACHABLE_CEILING) out.push(`C11d ${held} out-of-reach rows outside \`staged\`, over the ceiling ${UNREACHABLE_CEILING}: the list only shrinks — source the item instead`);
  if (held < UNREACHABLE_CEILING) out.push(`C11d ${held} out-of-reach rows outside \`staged\`, under the ceiling ${UNREACHABLE_CEILING}: lower UNREACHABLE_CEILING to ${held}`);
  return { fails: out, counts: { outOfReach: fateOf.size, reachable: reach.size } };
}

/* C12. reachableSources(), never itemSources(): the Bear Pelt had six "sources", on monsters no open ground spawns. */
export function housePriceFails({ held = HELD_PLANT || HELD_HOME_OFFERS, chests = CHESTS_PLANT || STORAGE_CHESTS } = {}) {
  const out = [];
  const reach = reachableSources();
  const unlockOf = (o) => (o.grant || []).find((g) => g && g.kind === 'unlock');
  const itemsOf = (o) => (o.cost || []).filter((c) => c && c.kind === 'item').map((c) => c.id);
  const dead = (ids) => ids.filter((id) => !reach.has(id));
  const rows = SHOP_OFFERS.filter(unlockOf);
  for (const o of rows) {
    if (held.includes(o.id)) continue;
    const no = dead(itemsOf(o));
    if (no.length) out.push(`C12a ${o.id} (${o.name}) costs ${no.join(', ')}, which no player can reach: source it, re-cost the row, or hold it (HELD_HOME_OFFERS)`);
  }
  for (const c of chests) {
    const no = dead(Object.keys(c.cost || {}).filter((k) => k !== 'gold'));
    if (no.length) out.push(`C12a storage chest ${c.id} costs ${no.join(', ')}, which no player can reach`);
  }
  for (const id of held) {
    const o = rows.find((r) => r.id === id);
    if (!o) { out.push(`C12b held row ${id} is no unlock offer in src/data/shops.js`); continue; }
    if (!dead(itemsOf(o)).length) out.push(`C12b stale held row ${id}: every item it costs is reachable now, so sell it (delete the row from HELD_HOME_OFFERS)`);
  }
  /* One ladder: the room's rungs, or (one rung each, chained by tier) the property tiers. */
  const ladderOf = (o) => { const u = unlockOf(o).id; return u.startsWith('property:') ? 'property' : u; };
  const ladders = {};
  for (const o of rows) (ladders[ladderOf(o)] ||= []).push(o);
  for (const [name, list] of Object.entries(ladders)) {
    const sorted = list.slice().sort((a, b) => unlockOf(a).amount - unlockOf(b).amount);
    const first = sorted.findIndex((o) => held.includes(o.id));
    if (first < 0) continue;
    const over = sorted.slice(first).filter((o) => !held.includes(o.id));
    if (over.length) out.push(`C12c ${name}: ${over.map((o) => o.id).join(', ')} sit(s) above the held ${sorted[first].id}: a rung no player can reach`);
  }
  const heldTiers = new Set(PROPERTY_TIERS.map((t, i) => (held.includes('property.' + t.id) ? i : -1)).filter((i) => i >= 0));
  for (const [room, rungs] of Object.entries(ROOM_RUNGS)) {
    rungs.forEach((r, i) => {
      const id = `room.${room}.${i + 1}`;
      if (!held.includes(id) && heldTiers.has(Number(r.tier))) out.push(`C12c ${id} is gated on a held home (tier ${r.tier}): a rung no player can reach`);
    });
  }
  return out;
}

/** id -> the shallowest band a player can get it in on the open grounds (C12d): a drop's ground's band, a job's band, band 0 for a crop, a
    listed Shop row and the kit. A good with no such door is absent. */
export function bandOfGoods() {
  const m = new Map();
  const put = (id, b) => { if (id && ITEMS[id] && !(m.get(id) <= b)) m.set(id, b); };
  for (const [gid, g] of Object.entries(OPEN_GROUNDS)) {
    const b = deepestBandOf({ [gid]: g });
    for (const p of g.pockets || []) for (const s of (p.pack || []).concat(p.spawns || [], p.adds || [])) for (const d of (MONSTERS[s.monster] || {}).drops || []) put(d.id, b);
    for (const d of g.drops || []) put(d.id, b);
  }
  for (const c of Object.values(CROPS)) put(c.prod, 0);
  for (const id of Object.keys(START_INVENTORY)) put(id, 0);
  for (const o of SHOP_OFFERS) if (o && SHOP_LISTED_OFFER_IDS.has(o.id)) for (const g of o.grant || []) if (g && g.kind === 'item') put(g.id, 0);
  const deepest = deepestBandOf(OPEN_GROUNDS);
  for (const j of jobFaces()) if (j.band <= deepest) put(j.output, j.band);
  return m;
}

/* C12d. What a price asks against what its own gate reaches (homestead-tiers.js header). */
export function priceGateFails({ chests = CHESTS_PLANT || STORAGE_CHESTS, offers = SHOP_OFFERS, rooms = ROOM_RUNGS, tiers = PROPERTY_TIERS } = {}) {
  const out = [], bands = bandOfGoods();
  const bandAt = (tier) => Math.floor(tiers[tier].step / GEAR_STEPS.tierSteps);
  let judged = 0;
  const judge = (what, ids, most) => {
    for (const id of ids) { judged++; const b = bands.get(id); if (b > most) out.push(`C12d ${what} asks for ${id}, a band ${b} good, and its own gate reaches band ${most}: re-cost it to a good the player can get there`); }
  };
  const items = (o) => (o.cost || []).filter((c) => c && c.kind === 'item').map((c) => c.id);
  tiers.forEach((t, i) => { const o = offers.find((x) => x && x.id === 'property.' + t.id); if (i && o) judge('the ' + t.name + '\'s deed', items(o), bandAt(i)); });
  for (const [room, rungs] of Object.entries(rooms)) {
    const open = tiers.findIndex((t) => t.rooms.includes(room));
    rungs.forEach((r, k) => { const o = offers.find((x) => x && x.id === `room.${room}.${k + 1}`);
      judge(`${r.name}`, o ? items(o) : [], Math.max(bandAt(open) + k, bandAt(Math.max(open, r.tier || 0)))); });
  }
  chests.forEach((c, k) => judge('the ' + c.name, Object.keys(c.cost || {}).filter((x) => x !== 'gold'), Math.max(k, bandAt(c.tier))));
  if (judged < 100) out.push(`C12d judged only ${judged} costs: the prices were not read`);
  return out;
}

/** THE RARES THAT ONLY SELL: each a named leader's own piece, kept for its story (the Rat King, Old Grayjaw, Rook, Chief Coppercap). Typed and
    SHRINK-ONLY (C18c): any other Rare has a job to do. */
export const KEEPSAKES = Object.freeze(['crown_shard', 'rat_kings_crown', 'alpha_fang', 'rooks_whistle', 'coppercaps_cauldron']);

/* C18. Junk: selling is the one use of a thing nothing asks for (VENDOR_TRASH's header). */
const PROMISE = /\b(smelt(s|ed)?|cooks?|cooked|crafters?|crafting|recipes?|smiths?|bakes?|brews?|stitch(es|ed)?|goes into|worked into|used for)\b/i;
export function junkFails({ trash = TRASH_PLANT || VENDOR_TRASH, desc = DESC_PLANT || ITEM_DESC, tasks = TALLY_PLANT || TALLY_TASKS, keep = KEEP_PLANT || KEEPSAKES } = {}) {
  const out = [], junk = new Set(trash);
  if (junk.size < 50) out.push(`C18 only ${junk.size} Junk rows: nothing to judge`);
  for (const id of junk) { const w = desc[id] || '', hit = w.match(PROMISE); if (hit) out.push(`C18a ${id} only sells, and its words promise work ("${hit[0]}"): ${w}`); }
  let picks = 0;
  for (const t of tasks) for (const m of t.materials || []) { picks++; if (junk.has(m.item)) out.push(`C18b Tamsin's ${t.id} pays ${m.item}, which only sells: pay a good the player can use`); }
  if (picks < 10) out.push(`C18b only ${picks} prizes read`);
  const rare = new Set();
  for (const m of Object.values(MONSTERS)) for (const d of (m && m.drops) || []) if (d && ['rare', 'trophy'].includes(d.band) && junk.has(d.id)) rare.add(d.id);
  for (const id of rare) if (!keep.includes(id)) out.push(`C18c ${id} is a Rare that only sells: give it a job, cut its row, or it is a named leader's own piece (KEEPSAKES, shrink-only)`);
  for (const id of keep) if (!rare.has(id)) out.push(`C18c stale KEEPSAKES row ${id}: no Rare row that only sells drops it, delete it`);
  return out;
}

/* C19. What a player reads, comments blanked: no Hearthfind word while none can be found. */
/* the Portuguese and the Polish of the data modules' own rows (an item's name, its line): read where the English row is shown and nowhere else, so the row's rule is its rule */
const OTHER_ROWS = ['src/data/text/pt-BR/data', 'src/data/text/pl-PL/data'];
function readTexts() {
  if (READ_PLANT) return READ_PLANT;
  const out = [];
  const walk = (rel) => { for (const e of readdirSync(join(ROOT, rel), { withFileTypes: true })) { const r = rel + '/' + e.name; if (OTHER_ROWS.includes(r)) continue; if (e.isDirectory()) walk(r); else if (/\.js$/.test(e.name)) out.push({ name: r, text: realRead(r) }); } };
  for (const d of ['src/shell', 'src/session', 'src/data/text']) walk(d);
  for (const f of ['src/data/hunt-tutorial.js', 'src/data/the-path.js', 'src/data/how-to-play.js', 'src/data/titles.js']) out.push({ name: f, text: realRead(f) });
  return out;
}
export function hearthfindHiddenFails({ texts = readTexts(), reach = reachableSources() } = {}) {
  if (HEARTHFIND_ITEMS.some((id) => reach.has(id))) return [];
  const out = [];
  if (texts.length < 100) out.push(`C19 only ${texts.length} files read: the scan is reading the wrong tree`);
  const words = ['hearthfind', HEARTHFIND_SET_NAME, HEARTHFIND_SET_TITLE.code, HEARTHFIND_PLINTH, ...HEARTHFIND_TROPHIES.flatMap((t) => [t.item, t.title, (ITEMS[t.item] || {}).n])].filter(Boolean).map((w) => w.toLowerCase());
  for (const f of texts) { const code = strip(f.text).noC.toLowerCase(); const hit = words.find((w) => code.includes(w)); if (hit) out.push(`C19 ${f.name} names "${hit}", and no player can find a Hearthfind: hide it until a job rolls one`); }
  return out;
}

/* C8. The ladder is the generated rung ids (GEAR_ITEMS) read through the LIVE rows,
   so a hand-authored override that drops a field the generator set is judged by the
   line it sits on. Uniques and drops off the ladder answer to C8a only: they are
   sidegrades with their own stats, not rungs. */
export function armourLadderFails(items = ITEMS) {
  const out = [];
  const armourSlot = new Set(ARMOUR_SLOTS);
  const noClass = Object.keys(items).filter((id) => {
    const it = items[id];
    return it && it.type === 'armor' && armourSlot.has(it.slot) && !ARMOUR_WEIGHT[it.armourClass];
  });
  if (noClass.length) out.push(`C8a ${noClass.length} armour row(s) with no armourClass (max HP/mana count them as no armour): ${noClass.join(', ')}`);

  const lines = {};   // class -> slot -> [{ id, tier, live }]
  for (const id of Object.keys(GEAR_ITEMS)) {
    const gen = GEAR_ITEMS[id]; const live = items[id];
    if (!gen || gen.type !== 'armor' || !armourSlot.has(gen.slot) || !live) continue;
    if (live.armourClass !== gen.armourClass) out.push(`C8b ${id}: armourClass ${JSON.stringify(live.armourClass)} but its rung is on the ${gen.armourClass} line`);
    const dropped = Object.keys(gen).filter((k) => gen[k] != null && live[k] == null);
    if (dropped.length) out.push(`C8d ${id}: drops ${dropped.join(', ')}, which its ${gen.armourClass} line rung carries`);
    ((lines[gen.armourClass] ||= {})[gen.slot] ||= []).push({ id, tier: gen.tier, live });
  }
  for (const cls of Object.keys(lines)) {
    const bySlot = lines[cls];
    for (const slot of Object.keys(bySlot)) {
      const rungs = bySlot[slot].sort((a, b) => a.tier - b.tier);
      for (let i = 1; i < rungs.length; i++) {
        const a = rungs[i - 1]; const b = rungs[i];
        if ((b.live.defB || 0) < (a.live.defB || 0)) out.push(`C8b ${cls} ${slot}: ${b.id} (tier ${b.tier}, def ${b.live.defB}) is below ${a.id} (tier ${a.tier}, def ${a.live.defB})`);
      }
    }
    const tiers = [...new Set(Object.values(bySlot).flat().map((r) => r.tier))].sort((a, b) => a - b);
    const setOf = (t) => {
      const equipment = {}; let def = 0; let lv = 1;
      for (const slot of ARMOUR_SLOTS) {
        const r = (bySlot[slot] || []).find((x) => x.tier === t);
        if (!r) continue;
        equipment[slot] = r.id; def += r.live.defB || 0; lv = Math.max(lv, Number(r.live.reqLv) || 1);
      }
      return { equipment, def, lv };
    };
    for (let i = 1; i < tiers.length; i++) {
      const lo = setOf(tiers[i - 1]); const hi = setOf(tiers[i]);
      const L = hi.lv;
      const wl = armourWeights(lo.equipment, items); const wh = armourWeights(hi.equipment, items);
      const hp = [maxHpFor(L, wl.heavy), maxHpFor(L, wh.heavy)];
      const mana = [maxManaFor(L, wl.light), maxManaFor(L, wh.light)];
      if (hp[1] < hp[0] || mana[1] < mana[0] || hi.def < lo.def) {
        out.push(`C8c ${cls} tier ${tiers[i]} set at Level ${L}: ${hp[1]} max HP / ${mana[1]} mana / ${hi.def} def, below tier ${tiers[i - 1]}'s ${hp[0]} / ${mana[0]} / ${lo.def}`);
      }
    }
  }
  return out;
}

/* ── THE MUTATION PROOF ──────────────────────────────────────────────────────
   Every arm is driven red by a planted defect on the LIVE data objects (the
   same identities the module reads), then the plant is removed. A control run
   first proves the tree is clean, so a red mutant measures the plant alone. */
async function mutate() {
  const results = [];
  const run = (name, arm, plant) => {
    let undo;
    try {
      undo = plant();
      const opts = {};
      if (undo && undo.read) opts.read = undo.read;
      if (undo && undo.unreachable) opts.unreachable = undo.unreachable;
      const r = check(opts);
      const hit = r.fails.some((f) => f.startsWith(arm));
      results.push([name, hit]);
    } finally { if (undo && undo.restore) undo.restore(); }
  };
  const control = check();
  if (control.fails.length) { console.error('MUTATE CONTROL: the tree is not clean:\n  ' + control.fails.join('\n  ')); process.exit(2); }

  run('the start kit makes more plots than the Camp holds', 'C9', () => {
    KIT_PLANT = Object.assign({}, START_CURRENCY, { farmPlots: PROPERTY_TIERS[0].plots + 2 });
    return { restore: () => { KIT_PLANT = null; } };
  });
  run('a property tier states its own price again', 'C10', () => {
    TIERS_PLANT = PROPERTY_TIERS.map((t, i) => (i === 2 ? Object.assign({}, t, { cost: { gold: 1 } }) : t));
    return { restore: () => { TIERS_PLANT = null; } };
  });
  run('a bought property tier loses its shop row', 'C10', () => {
    const at = SHOP_OFFERS.findIndex((o) => o.id === 'property.manor');
    const [row] = SHOP_OFFERS.splice(at, 1);
    return { restore: () => { SHOP_OFFERS.splice(at, 0, row); } };
  });
  run('a retired drop back on a body', 'C1', () => {
    const row = { id: 'rat_tail', ch: 0.5, band: 'common' };
    MONSTERS.drain_rat.drops.push(row);
    return { restore: () => { MONSTERS.drain_rat.drops.pop(); } };
  });
  run('an item with no source', 'C1', () => {
    ITEMS.__mut_orphan = { n: 'Orphan', v: 1, type: 'weapon', slot: 'weapon' };
    return { restore: () => { delete ITEMS.__mut_orphan; } };
  });
  /* THE 2026-10-22 LIE: an item whose only door is a shop price row no Shop tab lists (shop_buy refuses it
     not_listed). Counted as a source, it hid eleven unobtainable items; it must read as NO source. */
  run('an item whose only source is a hidden (unlisted) shop row', 'C1', () => {
    ITEMS.__mut_hidden = { n: 'Hidden Ware', v: 1, type: 'weapon', slot: 'weapon' };
    SHOP_OFFERS.push({ id: 'equip.__mut_hidden', table: 'equip', cost: [{ kind: 'currency', id: 'gold', amount: 10 }],
      grant: [{ kind: 'item', id: '__mut_hidden', amount: 1 }], repeatable: true });
    return { restore: () => { SHOP_OFFERS.pop(); delete ITEMS.__mut_hidden; } };
  });
  run('a listed seed row loses its listing (the seed counter closes)', 'C1', () => {
    const was = [...SHOP_LISTED_OFFER_IDS].filter((id) => id.endsWith('_seed') && id !== 'supply.turnip_seed');
    for (const id of was) SHOP_LISTED_OFFER_IDS.delete(id);
    return { restore: () => { for (const id of was) SHOP_LISTED_OFFER_IDS.add(id); } };
  });
  run('a stale PENDING_SOURCE row (the cut item gains a source)', 'C1', () => {
    MONSTERS.slime.drops.push({ id: 'stone_maul', ch: 0.001 });
    return { restore: () => { MONSTERS.slime.drops.pop(); } };
  });
  run('a dropped item with no use', 'C2', () => {
    ITEMS.__mut_drop = { n: 'Dead Drop', v: 1 };
    MONSTERS.slime.drops.push({ id: '__mut_drop', ch: 0.1 });
    return { restore: () => { MONSTERS.slime.drops.pop(); delete ITEMS.__mut_drop; } };
  });
  /* (re-aimed by the bench cut: Fluxsalt's one use was a bench recipe, and both left; the Potato is eaten and nothing else spends it) */
  run('an item loses its only use', 'C2', () => {
    /* (the Roast Wolf, eaten and nothing else: the Potato retired in 1609, a retired item is exempt from C2 and the plant bit nothing) */
    const was = ITEMS.roast_wolf; ITEMS.roast_wolf = { ...was, heals: 0 };
    return { restore: () => { ITEMS.roast_wolf = was; } };
  });
  run('a stale AWAITING_ROSTER row (the id left ITEMS)', 'C1', () => {
    const id = AWAITING_ROSTER[0]; const was = ITEMS[id];
    delete ITEMS[id];
    return { restore: () => { ITEMS[id] = was; } };
  });
  run('a stale PENDING_USE row', 'C2', () => {
    const it = ITEMS.warboss_standard; const was = it.heals;
    it.heals = 1;
    return { restore: () => { if (was === undefined) delete it.heals; else it.heals = was; } };
  });
  run('an item declares a dormant effect', 'C3', () => {
    const it = ITEMS.bronze_sword; const was = it.effects;
    it.effects = ['queue_slot'];
    return { restore: () => { if (was === undefined) delete it.effects; else it.effects = was; } };
  });
  run('a skill nothing consumes', 'C4', () => {
    SKILLS_DEF.__mut_skill = { name: 'Idle Hands', cat: 'artisan' };
    return { restore: () => { delete SKILLS_DEF.__mut_skill; } };
  });
  /* The burnt cook's own row names the file and needle (BURNT_ITEM moved from src/core/artisan.js to
     src/data/core-model.js on 2026-11-19 and a plant on the old path cut nothing), so the code goes from there. */
  run('a coded source whose code is gone', 'C5', () => {
    const { file, needle } = CODED_SOURCES.burnt_food;
    return { read: (rel) => (rel === file ? realRead(rel).split(needle).join('BURNT = 0') : realRead(rel)) };
  });
  run('the shop sells Iron again', 'C6', () => {
    SHOP_OFFERS.push({ id: 'equip.iron_platebody', table: 'equip', cost: [{ kind: 'currency', id: 'gold', amount: 800 }],
      grant: [{ kind: 'item', id: 'iron_platebody', amount: 1 }], repeatable: true });
    return { restore: () => { SHOP_OFFERS.pop(); } };
  });
  run('the armory sells the Iron Sword at its book price', 'C6', () => {
    SHOP_OFFERS.push({ id: 'supply.iron_sword', table: 'supply', cost: [{ kind: 'currency', id: 'gold', amount: 300 }],
      grant: [{ kind: 'item', id: 'iron_sword', amount: 1 }], repeatable: true });
    return { restore: () => { SHOP_OFFERS.pop(); } };
  });
  run('the outfitter sells Iron plate', 'C6', () => {
    SHOP_OFFERS.push({ id: 'supply.iron_platebody', table: 'supply', cost: [{ kind: 'currency', id: 'gold', amount: 80000 }],
      grant: [{ kind: 'item', id: 'iron_platebody', amount: 1 }], repeatable: true });
    return { restore: () => { SHOP_OFFERS.pop(); } };
  });
  run('the Shop sells the crafted ring at its book price, undercutting the crafter', 'C6', () => {
    const o = SHOP_OFFERS.find((x) => x && x.id === 'supply.banded_signet');
    const c = o.cost[0], was = c.amount;
    c.amount = ITEMS.banded_signet.v;
    return { restore: () => { c.amount = was; } };
  });
  run('an item nobody can obtain', 'C7', () => {
    ITEMS.__c7_probe = { name: 'Probe', type: 'material' };
    return { restore: () => { delete ITEMS.__c7_probe; } };
  });

  run('iron plate loses its armourClass (the 2026-10-21 bug)', 'C8a', () => {
    const it = ITEMS.iron_platebody; const was = it.armourClass;
    delete it.armourClass;
    return { restore: () => { it.armourClass = was; } };
  });
  run('a ladder rung changes line', 'C8b', () => {
    const it = ITEMS.steel_helm; const was = it.armourClass;
    it.armourClass = 'leather';
    return { restore: () => { it.armourClass = was; } };
  });
  run('a higher tier gives less defence', 'C8b', () => {
    /* under the rung below, read from it: a fixed 5 stopped biting once bronze plate rose to 5 (2026-11-23) */
    const it = ITEMS.iron_platebody; const was = it.defB;
    it.defB = (ITEMS.bronze_platebody.defB || 0) - 1;
    return { restore: () => { it.defB = was; } };
  });
  run('iron plate drops the plate line magic penalty', 'C8d', () => {
    const it = ITEMS.iron_platebody; const was = it.magicAtkB;
    delete it.magicAtkB;
    return { restore: () => { it.magicAtkB = was; } };
  });
  run('a tier of the plate line is missing a slot (its set gives less max HP)', 'C8c', () => {
    const was = ITEMS.iron_helm;
    delete ITEMS.iron_helm;
    return { restore: () => { ITEMS.iron_helm = was; } };
  });

  /* C11 — the out-of-reach class (designer 2026-10-22). */
  const farFind = (id) => {
    ITEMS[id] = { n: 'Far Find', v: 1, type: 'weapon', slot: 'weapon' };
    MONSTERS.dragon.drops.push({ id, ch: 0.1 });
    return () => { MONSTERS.dragon.drops.pop(); delete ITEMS[id]; };
  };
  run('an item whose only source is a monster no open ground spawns', 'C11a', () => ({ restore: farFind('__mut_far') }));
  /* planted on the rat, which the open grounds spawn; no ground has spawned the slime since the Cellar and the Sewer were redrawn (2026-12-25) */
  run('an out-of-reach item gains a reachable source (a stale row)', 'C11b', () => {
    MONSTERS.rat.drops.push({ id: UNREACHABLE.cut[0], ch: 0.01 });
    return { restore: () => { MONSTERS.rat.drops.pop(); } };
  });
  run('a tagged item leaves ITEMS', 'C11b', () => {
    const id = UNREACHABLE.later[0]; const was = ITEMS[id];
    delete ITEMS[id];
    return { restore: () => { ITEMS[id] = was; } };
  });
  const retag = (id, from, to) => ({ ...UNREACHABLE, [from]: UNREACHABLE[from].filter((x) => x !== id), [to]: [...UNREACHABLE[to], id] });
  /* dragon_bones went to `staged` with the Wyvern Roost pack (lane/d-morrow-grounds), so the planted lie is a dragon material still `later` */
  run('a dragon material tagged as the staged ground\'s', 'C11c', () => ({ unreachable: retag('dragon_gem', 'later', 'staged') }));
  /* Since the glade opened (v0.2.31) its essence is reachable: filed as a cut, it is a stale row (C11b). */
  run('the open glade\'s essence tagged as a cut', 'C11b', () => ({ unreachable: retag('magic_essence', 'staged', 'cut') }));
  run('the list grows: a new out-of-reach item tagged instead of sourced', 'C11d', () => {
    const restore = farFind('__mut_far2');
    return { unreachable: { ...UNREACHABLE, cut: [...UNREACHABLE.cut, '__mut_far2'] }, restore };
  });
  run('an out-of-reach item filed with the tools, outside the ceiling', 'C11e', () => ({ unreachable: retag('dragon_gem', 'later', 'workTools') }));
  run('a tool filed as a cut', 'C11e', () => ({ unreachable: retag('graver', 'workTools', 'cut') }));
  /* the bench cut's two held lists (traitBase, jobFind) are typed, inside the ceiling, and hold only what their own door opens */
  run('a row moved under the held capes and jewelry, which their door does not open', 'C11c', () => ({ unreachable: retag('dragon_gem', 'later', 'traitBase') }));
  run('a row moved under the job find\'s hold, which its door does not open', 'C11c', () => ({ unreachable: retag('dragon_gem', 'later', 'jobFind') }));
  run('a trophy dropped from the job find\'s hold', 'C11a', () => ({ unreachable: { ...UNREACHABLE, jobFind: UNREACHABLE.jobFind.slice(1) } }));
  run('a cape or jewel no Trait lands on dropped from its hold', 'C11a', () => ({ unreachable: { ...UNREACHABLE, traitBase: UNREACHABLE.traitBase.slice(1) } }));
  run('a held cape or jewel a monster drops now', 'C11b', () => { MONSTERS.rat.drops.push({ id: UNREACHABLE.traitBase[0], ch: 0.01 }); return { restore: () => { MONSTERS.rat.drops.pop(); } }; });
  /* A NEW UNSOURCED ITEM NEVER FILES ITSELF: each is planted in a copy of the data, so the lists are built from it as a new row's would be.
     The arm and the item's own id must both be in the finding (a planted tree that cannot load throws, and fails the run). */
  const planted = async (name, arm, names, edits) => {
    const p = plantTree(edits);
    try {
      const cc = await import(pathToFileURL(join(p.root, 'src/data/catalogue-coherence.js')).href);
      const f = reachFails({ src: cc.itemSources(), awaiting: new Set(cc.AWAITING_ROSTER), unreachable: cc.UNREACHABLE, cc }).fails;
      results.push([name, f.some((x) => x.startsWith(arm) && x.includes(names))]);
    } finally { p.done(); }
  };
  const TROPHY = ["  Object.freeze({ item: 'tidecallers_pearl', title: 'tidesworn',    titleName: 'Tidesworn' }),\n", "  tidecallers_pearl: {n:"];
  const newTrophy = [['src/data/hearthfind.js', TROPHY[0], TROPHY[0] + "  Object.freeze({ item: '__mut_trophy', title: 'mut', titleName: 'Mut' }),\n"],
    ['src/data/items.js', TROPHY[1], "  __mut_trophy:{n:'Mut',v:0,bop:true,hearthfind:true},\n" + TROPHY[1]]];
  const jobFindRow = "jobFind: Object.freeze(['worldroot_seed', 'deepvein_lodestar', 'tidecallers_pearl'";
  await planted('a new Hearthfind trophy no table row pays', 'C11a', '__mut_trophy', newTrophy);
  await planted('a new trophy added to the job find\'s hold instead of sourced', 'C11d', 'over the ceiling', [...newTrophy, ['src/data/catalogue-coherence.js', jobFindRow, jobFindRow + ", '__mut_trophy'"]]);
  await planted('a new trophy with the hold filling itself again (the cut\'s list)', 'C11d', 'over the ceiling', [...newTrophy, ['src/data/catalogue-coherence.js', jobFindRow + '])', 'jobFind: Object.freeze([...JOB_FIND_TROPHIES])']]);
  /* a fifth piece a step tier: every tier's brooch joins a Trait's ladder, and no ground lands one */
  const JEWEL = "  Object.freeze({ key: 'cloak', label: 'Cloak', line: 'cloth', slot: 'cape', type: 'armor', icon: '🦸', vmul: 240 }),\n";
  const brooch = ['src/data/slot-ladders.js', JEWEL, "  Object.freeze({ key: 'brooch', label: 'Brooch', line: 'metal', slot: 'necklace', type: 'jewelry', icon: '📿', vmul: 200 }),\n" + JEWEL];
  const HOLD = "export const TRAIT_BASE_HOLDS = Object.freeze({\n";
  const RUNG = ['src/data/slot-ladders.js', "'warlords_torc', ...stepRungs('necklace')]", "'warlords_torc', ...stepRungs('necklace'), ...stepRungs('brooch')]"];
  const DERIVED = 'traitBase: Object.freeze(Object.keys(TRAIT_BASE_HOLDS))';
  await planted('a new step piece its ladder names, no ground lands and nothing holds', 'C11a', 'ember_brooch', [brooch, RUNG]);
  await planted('a new step piece added to the Trait hold instead of sourced', 'C11d', 'over the ceiling', [brooch, RUNG, ['src/data/slot-ladders.js', HOLD, HOLD + "  ember_brooch: '4.21',\n"]]);
  await planted('a new step piece with the Trait hold filling itself again (the cut\'s list)', 'C11d', 'over the ceiling', [brooch, RUNG, ['src/data/catalogue-coherence.js', DERIVED, 'traitBase: Object.freeze([...new Set([...Object.keys(TRAIT_BASE_HOLDS), ...Object.values(TRAIT_LADDER).flat().filter((id) => /_brooch$/.test(id))])])']]);

  /* C12 — a house price a player can pay (Andy's report, 2026-10-31). */
  run('the Brook Bear loses its pelt (the wall Andy hit: the Keep asks for what nothing drops)', 'C12a', () => {
    const was = MONSTERS.brook_bear.drops;
    MONSTERS.brook_bear.drops = was.filter((d) => d.id !== 'bear_pelt');
    return { restore: () => { MONSTERS.brook_bear.drops = was; } };
  });
  const offerOf = (id) => SHOP_OFFERS.find((o) => o.id === id);
  run('a visible rung re-costed to an item only unspawned monsters drop', 'C12a', () => {
    const o = offerOf('room.trophy.2'); const was = o.cost;
    o.cost = [was[0], { kind: 'item', id: 'troll_hide', amount: 3 }];
    return { restore: () => { o.cost = was; } };
  });
  /* (lane/d-audit-balance-2: nothing is held since the March re-costed the Castle and the fifth rungs, so the planted rows carry the dead item) */
  run('the Castle sold again with a dragon scale', 'C12a', () => {
    const o = offerOf('property.castle'); const was = o.cost;
    o.cost = [...was, { kind: 'item', id: 'dragon_scale', amount: 4 }];
    return { restore: () => { o.cost = was; } };
  });
  run('a storage chest asks for a dragon scale', 'C12a', () => {
    CHESTS_PLANT = STORAGE_CHESTS.map((c, i) => (i === 1 ? { ...c, cost: { ...c.cost, dragon_scale: 1 } } : c));
    return { restore: () => { CHESTS_PLANT = null; } };
  });
  run('a row held though every item it costs is reachable', 'C12b', () => {
    HELD_PLANT = [...HELD_HOME_OFFERS, 'room.garden.4'];
    return { restore: () => { HELD_PLANT = null; } };
  });
  run('a held row no shop row prices', 'C12b', () => {
    HELD_PLANT = [...HELD_HOME_OFFERS, 'room.nowhere.1'];
    return { restore: () => { HELD_PLANT = null; } };
  });
  run('a held rung with a visible rung above it', 'C12c', () => {
    const o = offerOf('room.kitchen.3'); const was = o.cost;
    o.cost = [was[0], { kind: 'item', id: 'keystone', amount: 1 }];
    HELD_PLANT = [...HELD_HOME_OFFERS, 'room.kitchen.3'];
    return { restore: () => { o.cost = was; HELD_PLANT = null; } };
  });
  run('a visible rung gated on the held Castle', 'C12c', () => {
    const o = offerOf('property.castle'); const was = o.cost;
    o.cost = [...was, { kind: 'item', id: 'dragon_scale', amount: 4 }];
    HELD_PLANT = [...HELD_HOME_OFFERS, 'property.castle'];
    return { restore: () => { o.cost = was; HELD_PLANT = null; } };
  });
  /* C12d — a price asks only what its own gate reaches (the bench cut's walk-through: 09-crafting 4.18 call 6) */
  const cost = (id, item) => () => { const o = offerOf(id), was = o.cost; o.cost = [...was, { kind: 'item', id: item, amount: 1 }]; return { restore: () => { o.cost = was; } }; };
  run('the Farmstead asks for Oak Logs again (band 1 at a band 0 gate)', 'C12d the Farmstead\'s deed asks for oak_log', cost('property.farmstead', 'oak_log'));
  run('the first Kitchen asks for Iron Bars again', 'C12d Kitchen — Hearthstone asks for iron_bar', cost('room.kitchen.1', 'iron_bar'));
  run('a room\'s second rung asks two bands past its gate', 'C12d Kitchen — Iron Stove asks for willow_plank', cost('room.kitchen.2', 'willow_plank'));
  run('a chest asks past its gate', 'C12d the Millrace Crate asks for oak_plank', () => { CHESTS_PLANT = STORAGE_CHESTS.map((c, i) => (i ? c : { ...c, cost: { ...c.cost, oak_plank: 1 } })); return { restore: () => { CHESTS_PLANT = null; } }; });
  run('the Castle asks for a good only a staged ground drops (Carter\'s Rest)', 'C12a property.castle', cost('property.castle', 'troll_hide'));
  run('the fifth Kitchen asks for a good only a staged ground drops', 'C12a room.kitchen.5', cost('room.kitchen.5', 'troll_hide'));
  /* v0.3.20 opened a ground of every band, so the two band plants shut bands 5 to 8 again: the rule must hold the day a band is added ahead of its ground */
  const SHUT = ['src/data/catalogue-coherence.js', '.map((g) => Math.floor(DANGER_GROUNDS[g].gearLevel / GEAR_STEPS.tierSteps)));', '.map((g) => Math.min(4, Math.floor(DANGER_GROUNDS[g].gearLevel / GEAR_STEPS.tierSteps))));'];
  await planted('a job reads as open with no ground that opens its band', 'C11b', 'runewood_plank', [['src/data/catalogue-coherence.js', 'j.output && j.band <= deepest && !m.has', 'j.output && !m.has'], SHUT]);
  await planted('a band\'s job goods leave the staged list', 'C11a', 'cobalt_bar', [['src/data/catalogue-coherence.js', '    ...stagedJobGoods(),\n', ''], SHUT]);
  /* C18 — Junk's rule, each clause */
  run('a Junk drop\'s words promise a smelter again', 'C18a nibbs_ore', () => { DESC_PLANT = { ...ITEM_DESC, nibbs_ore: 'A lump of blue cobalt ore, smelted into bars for fine jewelry' }; return { restore: () => { DESC_PLANT = null; } }; });
  run('a burnt meal says cook it, and nothing cooks it', 'C18a burnt_food', () => { DESC_PLANT = { ...ITEM_DESC, burnt_food: 'It\'s burned black. Cook it again over the fire' }; return { restore: () => { DESC_PLANT = null; } }; });
  run('Tamsin pays Giant Rat Hide, which only sells', 'C18b Tamsin\'s cellar_giant_rats pays giant_rat_hide', () => { TALLY_PLANT = TALLY_TASKS.map((x, i) => (i ? x : { ...x, materials: [{ item: 'giant_rat_hide', qty: 4 }] })); return { restore: () => { TALLY_PLANT = null; } }; });
  run('the Bear Claw is Junk again (a Rare with no job)', 'C18c bear_claw', () => { TRASH_PLANT = [...VENDOR_TRASH, 'bear_claw']; return { restore: () => { TRASH_PLANT = null; } }; });
  run('a keepsake no table drops', 'C18c stale KEEPSAKES row bear_claw', () => { KEEP_PLANT = [...KEEPSAKES, 'bear_claw']; return { restore: () => { KEEP_PLANT = null; } }; });
  run('the Junk list is empty (the rule judges nothing)', 'C18 only 0', () => { TRASH_PLANT = []; return { restore: () => { TRASH_PLANT = null; } }; });
  /* C19 — hidden whole */
  const reads = (name, text) => () => { const real = readTexts(); READ_PLANT = [...real, { name, text }]; return { restore: () => { READ_PLANT = null; } }; };
  run('a window lists the Worldroot Seed', 'C19 src/shell/planted.js', reads('src/shell/planted.js', "export const x = 'Worldroot Seed';"));
  run('the coach names the Wonderkeeper title', 'C19 src/data/planted.js', reads('src/data/planted.js', "export const x = 'Win the wonderkeeper title';"));
  run('the scan reads nothing', 'C19 only 0', () => { READ_PLANT = []; return { restore: () => { READ_PLANT = null; } }; });
  /* C13 — the item a server function trades in (coverage bot 2026-11-07, the Farmer's Deed). */
  const bodiesWith = (edit) => { const m = new Map(reached()); edit(m); BODIES_PLANT = m; return { restore: () => { BODIES_PLANT = null; } }; };
  run('a plant takes a seed the catalogue lost (an item id only SQL names)', 'C13a', () => bodiesWith((m) => {
    const b = m.get('hr_farm_plant');
    if (!b) throw new Error('hr_farm_plant is not reached: the C13 plant has no anchor');
    m.set('hr_farm_plant', b + "\n  perform 1 from public.player_inventory where item_id = 'ghost_seed';");
  }));
  run('the Farmer\'s Deed payment comes back to the plot tier (a c_ constant the bag is compared with)', 'C13a', () => bodiesWith((m) => {
    const b = m.get('hr_farm_upgrade_plot');
    if (!b) throw new Error('hr_farm_upgrade_plot is not reached: the C13 deed plant has no anchor');
    m.set('hr_farm_upgrade_plot', "declare c_deed constant text := 'farm_deed';\n" + b
      + '\n  perform 1 from public.player_inventory where item_id = c_deed;');
  }));
  run('a debt row is added that no server function names', 'C13b', () => {
    DEBT_PLANT = Object.freeze({ farm_deed: 'planted' });
    return { restore: () => { DEBT_PLANT = null; } };
  });
  run('the walk loses every server function', 'C13 the walk', () => bodiesWith((m) => m.clear()));
  /* C14 — the cut capabilities stay cut (lane/c-dead-plot-deed, 2026-11-07). */
  run('the Tool Shed comes back to the shop', 'C14a', () => {
    SHOP_OFFERS.push({ id: 'plot.toolshed', table: 'plot', name: 'Tool Shed',
      cost: [{ kind: 'currency', id: 'gold', amount: 800 }, { kind: 'item', id: 'normal_log', amount: 40 }],
      grant: [{ kind: 'unlock', id: 'plot:toolshed', amount: 1 }], repeatable: true, max: 1 });
    return { restore: () => { SHOP_OFFERS.pop(); } };
  });
  run('a room row grants a plot building', 'C14a', () => {
    const o = offerOf('room.kitchen.1'); const was = o.grant;
    o.grant = [{ kind: 'unlock', id: 'plot:scarecrow', amount: 1 }];
    return { restore: () => { o.grant = was; } };
  });
  run('a worker hire comes back to the shop', 'C14a', () => {
    SHOP_OFFERS.push({ id: 'worker.1', table: 'worker', name: 'Hire worker #1',
      cost: [{ kind: 'currency', id: 'gold', amount: 500 }], grant: [{ kind: 'unlock', id: 'worker', amount: 1 }] });
    return { restore: () => { SHOP_OFFERS.pop(); } };
  });
  run('the crew ladder sells a rung again', 'C14b', () => {
    LADDER_PLANT = [...GOLD_LADDER_OFFERS, { offer_id: 'worker_hire.1', table_name: 'worker', unlock_id: 'worker_hire', value: 1, gold: 500 }];
    return { restore: () => { LADDER_PLANT = null; } };
  });
  run('the farm-land ladder sells a rung again', 'C14b', () => {
    LADDER_PLANT = [...GOLD_LADDER_OFFERS, { offer_id: 'farm_land.1', table_name: 'plot', unlock_id: 'plot:farm_land', value: 1, gold: 100 }];
    return { restore: () => { LADDER_PLANT = null; } };
  });

  /* C20 — a sold rung pays only what something live reads (the bench cut review, 2026-11-28). */
  run('the Kitchen sells its rungs again', 'C20', () => {
    ROOMS_HELD_PLANT = HELD_HOME_ROOMS.filter((r) => r !== 'kitchen');
    return { restore: () => { ROOMS_HELD_PLANT = null; } };
  });
  run('the Cellar pays longer food effects again (no hunt reads a food buff)', 'C20', () => {
    PERKS_PLANT = { ...ROOM_PERKS, cellar: ROOM_PERKS.cellar.map((r, i) => ({ buffDuration: 0.2 * (i + 1) })) };
    return { restore: () => { PERKS_PLANT = null; } };
  });
  run('the hunt stops reading the Cellar', 'C20', () => {
    FOOD_RULE = (inst, u, stat, n) => n;
    return { restore: () => { FOOD_RULE = supplyOn; } };
  });
  run('a sold Garden rung pays a bench speed', 'C20', () => {
    PERKS_PLANT = { ...ROOM_PERKS, garden: ROOM_PERKS.garden.map((r, i) => (i ? r : { ...r, smithSpeed: 0.02 })) };
    return { restore: () => { PERKS_PLANT = null; } };
  });
  run('a sold Garden rung pays a key no reader is named for', 'C20', () => {
    PERKS_PLANT = { ...ROOM_PERKS, garden: ROOM_PERKS.garden.map((r, i) => (i ? r : { ...r, hearthGlow: 1 })) };
    return { restore: () => { PERKS_PLANT = null; } };
  });
  run('the Trophy Room sells its rungs again (its wall hangs nothing)', 'C20', () => {
    ROOMS_HELD_PLANT = HELD_HOME_ROOMS.filter((r) => r !== 'trophy');
    return { restore: () => { ROOMS_HELD_PLANT = null; } };
  });

  /* C15: each way Klappa's Klub could leave (Tyler 2026-11-18: it CANNOT be removed from the game) */
  run('Klappa\'s Klub: the row is gone', 'C15', () => {
    const was = ITEMS.klappas_club; delete ITEMS.klappas_club;
    return { restore: () => { ITEMS.klappas_club = was; } };
  });
  run('Klappa\'s Klub: renamed back to Klappa\'s Club', 'C15', () => {
    const was = ITEMS.klappas_club; ITEMS.klappas_club = { ...was, n: 'Klappa\'s Club' };
    return { restore: () => { ITEMS.klappas_club = was; } };
  });
  /* (re-aimed 2026-12-24: it is a Signature now, so the catch is its Signature row and its drop) */
  const sigDrops = (row) => () => { const { klappas_club: was, ...rest } = SIGNATURE_DROPS; SIG_DROPS_PLANT = row ? { ...rest, klappas_club: { ...was, ...row } } : rest; return { restore: () => { SIG_DROPS_PLANT = null; } }; };
  run('Klappa\'s Klub: its Signature drop is cut', 'C15', sigDrops(null));
  run('Klappa\'s Klub: it drops on a ground its monster is not on', 'C15', sigDrops({ ground: 'krells_hold' }));
  run('Klappa\'s Klub: its drop never lands', 'C15', sigDrops({ hours: Infinity }));
  run('Klappa\'s Klub: as rare as any other Signature', 'C15', sigDrops({ hours: 45 }));
  run('Klappa\'s Klub: it is no Signature any more', 'C15', () => { const { klappas_club: _was, ...rest } = SIGNATURES; SIGNATURES_PLANT = rest; return { restore: () => { SIGNATURES_PLANT = null; } }; });

  /* C17 — no job makes what drops. The sewer's two bench mutants (a weapon forged at a bench) are planted on the jobs. */
  const job = (output) => () => { JOBS_PLANT = jobFaces().concat({ id: '__mut_job', trade: 'smithing', output, inputs: [] }); return { restore: () => { JOBS_PLANT = null; } }; };
  run('a job forges the Iron Sword', 'C17 __mut_job makes iron_sword', job('iron_sword'));
  run('a job forges a shield', 'C17 __mut_job makes steelgrate', job('steelgrate'));
  run('a job stitches a cloak', 'C17 __mut_job makes graypelt_cloak', job('graypelt_cloak'));
  run('a job sets a plain ring', 'C17 __mut_job makes banded_signet', job('banded_signet'));
  run('a job makes a Masterwork from bars alone', 'C17 __mut_job makes steel_sword_masterwork', job('steel_sword_masterwork'));
  run('a job makes a Fine piece', 'C17 __mut_job makes steel_sword_fine', job('steel_sword_fine'));
  run('no job at all (the rule judges nothing)', 'C17 only 0', () => { JOBS_PLANT = []; return { restore: () => { JOBS_PLANT = null; } }; });

  /* C21 — one good in, a handful out at most (QA pass 13's "1 Raw Shrimp into 146", replanted three ways). */
  const recipe = (id, patch) => () => {
    const real = jobRecipes();
    if (!real.some((r) => r.id === id)) throw new Error('C21 plant: no job recipe ' + id);
    JOBS_RATIO_PLANT = real.map((r) => (r.id === id ? { ...r, ...patch(r) } : r));
    return { restore: () => { JOBS_RATIO_PLANT = null; } };
  };
  run('Cook Shrimp spends 1 Raw Shrimp for 146 again (QA pass 13)', 'C21 meal_b0 makes 146', recipe('meal_b0', () => ({ inputs: { shrimp: 1 } })));
  run('a smith turns 3 Iron Bars into 60 Temper Salts (20 an input, over 15)', 'C21 temper_kit_b1 makes 60', recipe('temper_kit_b1', () => ({ out: 60 })));
  run('a refine turns one ore into two bars', 'C21 bar_b1 makes 2', recipe('bar_b1', () => ({ out: 2 })));
  run('a rune batch binds 1,500 runes from 2 Blank Runes again', 'C21 rune_fire_b0 makes 1500', recipe('rune_fire_b0', (r) => ({ inputs: { ...r.inputs, rune_blank: 2 } })));
  run('Carrot Juice drops its Carrots to 62 and takes no Turnips (09 4.23)', 'C21 drink_b1 makes 84 carrot_juice from 62 carrot', recipe('drink_b1', () => ({ inputs: { carrot: 62 } })));
  run('Carrot Juice takes its Turnips on top of a whole batch of Carrots', 'C21 grain_b1 lands 83 carrot and grain_b0 lands 146 turnip a try while drink_b1 spends 83 and 37', recipe('drink_b1', () => ({ inputs: { carrot: 83, turnip: 37 } })));
  run('Emberfruit Cordial takes a tenth of the Turnips it owes', 'C21 grain_b5 lands 22 emberfruit and grain_b0 lands 146 turnip a try while drink_b5 spends 17 and 4', recipe('drink_b5', () => ({ out: 21, inputs: { emberfruit: 17, turnip: 4 } })));
  run('Catch Shrimp lands one shrimp a try again', 'C21 fish_b0 lands 1', recipe('fish_b0', () => ({ out: 1 })));
  run('Fletch Iron Arrows lands one arrow a set again (QA pass 14; band 0 has no arrow job since QA pass 15)', 'C21 arrow_b1 lands 1 iron_arrows a set', recipe('arrow_b1', () => ({ out: 1 })));
  run('Forge Iron Arrowheads lands one head a bar again (QA pass 14)', 'C21 arrowhead_b1 lands 1 iron_arrowheads a set', recipe('arrowhead_b1', () => ({ out: 1 })));
  run('a deep meal set lands twenty times its neighbours', 'C21 meal_b4 lands 47', recipe('meal_b5', (r) => ({ out: r.out * 20 })));
  run('the kit holds ten raw shrimp again', 'C21 the start kit holds 10 shrimp', () => {
    KIT_RATIO_PLANT = { ...START_INVENTORY, shrimp: 10 };
    return { restore: () => { KIT_RATIO_PLANT = null; } };
  });
  run('no job recipe at all (the rule judges nothing)', 'C21 only 0', () => { JOBS_RATIO_PLANT = []; return { restore: () => { JOBS_RATIO_PLANT = null; } }; });

  /* C16 — a drop never teaches (the hr-accrue b352 arms, cut 2026-11-18). */
  run('a pattern authored as a b352 scroll (`recipe` on its row)', 'C16a', () => {
    const was = ITEMS.klappas_club; ITEMS.klappas_club = { ...was, recipe: true };
    return { restore: () => { ITEMS.klappas_club = was; } };
  });
  run('the hunt settle\'s drop-unlock arm comes back', 'C16b', () => {
    const real = engineSources();
    const at = real.findIndex((s) => s.name.endsWith('hr-accrue/accrue-hunt.js'));
    if (at < 0) throw new Error('C16 plant: accrue-hunt.js (the hunt settle builder) is not among the engine sources');
    const arm = "\n    if (items[id] && items[id].recipe) { recipeOps.push({ kind: 'flag', key: `recipe:${id}`, period: '', add: 1 }); continue; }\n";
    ENGINE_PLANT = real.map((s, i) => (i === at ? { ...s, text: s.text.replace('const n = Math.floor(s.itemDelta[id]);', arm + '    const n = Math.floor(s.itemDelta[id]);') } : s));
    if (ENGINE_PLANT[at].text === real[at].text) throw new Error('C16 plant: the hunt builder\'s anchor moved');
    return { restore: () => { ENGINE_PLANT = null; } };
  });
  run('the scan reads no engine source', 'C16b only', () => {
    ENGINE_PLANT = [];
    return { restore: () => { ENGINE_PLANT = null; } };
  });

  let bad = 0;
  for (const [name, hit] of results) {
    console.log(`  ${hit ? 'CAUGHT ' : 'MISSED '} ${name}`);
    if (!hit) bad++;
  }
  // The plants are gone: the tree is clean again.
  const after = check();
  if (after.fails.length) { console.error('MUTATE: a plant leaked into the tree:\n  ' + after.fails.join('\n  ')); process.exit(2); }
  console.log(`catalogue-coherence --mutate: ${results.length} mutants, ${bad} missed`);
  process.exit(bad ? 1 : 0);
}

const isMain = isEntryModule(import.meta.url);
if (isMain) {
  try {
    if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) await mutate();
    const { fails, counts } = check();
    if (fails.length) {
      console.error('catalogue-coherence: RED');
      fails.forEach((f) => console.error('  ✗ ' + f));
      process.exit(1);
    }
    console.log(`catalogue-coherence: OK — ${counts.items} items each with a source and a use (${counts.awaiting} held, sourceless, for the roster), `
      + `${counts.skills} skills each with a consumer, the shop sells starter gear only, `
      + `the Collection Log counts the obtainable catalogue, armour climbs inside its class, ${PROTECTED.length} protected piece(s) stay, `
      + `${counts.reachable} items reachable and ${counts.outOfReach} out of reach each tagged with the door that will source it (pending: ${counts.pendingUse} item uses, `
      + `${counts.pendingConsumer} skill consumer, ${counts.pendingSource} item sources, each with its ruling and owner)`);
  } catch (e) {
    console.error('catalogue-coherence: HARNESS ERROR — ' + (e && e.stack || e));
    process.exit(2);
  }
}
