// ============================================================
// src/data/catalogue-coherence.js — WHERE EVERY ITEM COMES FROM, WHO USES IT,
// AND WHO CONSUMES EVERY SKILL. Derived from the data modules, never a hand list.
//
// W0 (coherence audit, 2026-10-10). The audit found 40 items no player could
// obtain — catalogued ahead of engines that never landed — and a Collection Log
// that counted all of them, so 100% was impossible. They were cut. This module
// is what keeps the class closed at 10x content:
//
//   itemSources()   id -> [labels]  every door an item can enter a bag through
//   itemUses()      id -> [labels]  everything that spends, wears, eats, plants
//                                   or redeems it
//   reachableSources() id -> door   only the doors a player can walk through
//                                   (open grounds, the listed shop, crafts from
//                                   reachable inputs); UNREACHABLE tags the rest
//   obtainableItemIds()             the Collection Log's denominator
//   skillConsumers() skill -> [labels]  who uses what the skill makes (or, for a
//                                   combat skill, which engine reads its level)
//
// tests/catalogue-coherence.mjs is the standing guard: every item has a source
// AND a use, every declared effect kind is live, every skill has a consumer, and
// the Local Shop sells starter gear only. The Collection Log reads
// obtainableItemIds() so it can never again count something nobody can get.
//
// A source or use the data cannot show — a grant hard-coded in an engine — is
// declared below with the file that performs it, and the guard proves that file
// still names the id. No exemption is silent.
//
// PURE ESM. No DOM. Imports cleanly in Node, Deno and the browser.
// ============================================================

import { CUT_OF, landsAs } from './gear-cuts.js';
import { RETIRED_DROPS } from './retired-drops.js';
import { carryPartsOfGround } from './carry-parts.js';
import { ITEMS } from './items.js';
import { CROPS } from './gathering.js';
import { SKILLS_DEF } from './skills.js';
import { SHOP_OFFERS } from './shops.js';
import { SHOP_LISTED_OFFER_IDS } from './supply-basics.js';
import { START_INVENTORY, START_EQUIPMENT } from './start-kit.js';
import { PREMIUM_LOGIN_REWARD } from './premium.js';
import { SIGNATURE_DROPS } from './signatures.js';
import { HEARTHFIND_ITEMS, HEARTHFIND_TABLE } from './hearthfind.js';
import { EFFECT_KINDS } from './item-effects.js';
import { MONSTERS } from './monsters.js';
import { CACHE_DROPS } from './ground-caches.js';
import { NAMED_FUELS } from './hearth.js';
import { REMAINS } from './inner-flame.js';
import { TEMPER_KITS } from './temper.js';
import { IMBUE_RULES, imbueItemOf, imbuePartUses } from './imbue-rules.js';
/* THE TRADE DOOR (lane/k1-job-slice, 2026-11-26): a job recipe's face is made by its trade (hr_trade_job_start), its inputs spent by it */
import { jobFaces, TRADES, WORK_FITS, toolItemOf, fitItemOf } from './trades.js';
import { BENCH_GOODS } from './bench-goods.js';
import { HUNT_GROUNDS, OPEN_GROUNDS, HALL_GROUNDS, OPEN_HALL_GROUNDS, CALLED_GROUNDS } from './hunt-grounds.js';
import { DANGER_GROUNDS, GEAR_STEPS, TRAITS } from './danger.js';
import { BOSS_CALLS } from './boss-calls.js';
import { WORLD_BOSS_TROPHY, WORLD_BOSS_CLOAKS } from './world-boss.js';
import { HUNT_INDEX } from './hunts.js';
import { TRAINING_GEAR_ITEMS } from './training.js';
import { CHEST_KEYS, CATACOMB_KEYS, HEARTH_CHEST_KEYS, CINDERS, CHEST_OUTFITS } from './chests.js';
import { STEP_MATERIALS } from './gear-tiers.js';
import { TRAIT_LADDER, TRAIT_BASE_HOLDS, traitRungOf } from './slot-ladders.js';
import { basePiecesOf } from './base-drops.js';
import {
  seedIds, combatDropIds,
} from './item-authority.js';

/* THE CAPES AND JEWELRY A RARE LANDS ON (owner, 2026-12-23: they drop from monsters like other blues; slot-ladders.js TRAIT_LADDER). itemSources
   names the door for every rung; reachableSources opens it for the rung a ground's gear Level reaches in a slot the ground is home to a
   Trait of, and over every ground and slot only with the planned door (C11: the held rungs, TRAIT_BASE_HOLDS, typed). */
export const TRAIT_FIND_DOOR = 'a Rare';
/* THE SIGNATURES THAT ARE THEIR OWN BASE (Klappa's Klub, 2026-12-24): the item drops from no body, only as its Signature on its ground. Every other
   Signature wears a base some body drops, and that base has its own door. */
const OWN_BASE_SIGNATURES = Object.freeze(Object.keys(SIGNATURE_DROPS).filter((id) => SIGNATURE_DROPS[id].base === id && SIGNATURE_DROPS[id].ground));
export const SIGNATURE_DOOR = 'a Signature';
/* THE GATHERING TROPHIES' DOOR (the bench cut): what a gathering job's roll could pay, every Hearthfind trophy no HEARTHFIND_TABLE row does.
   Only the door is derived: the three trophies it may hold are typed in UNREACHABLE.jobFind, so a new trophy with no source is C11a's. */
const JOB_FIND_TROPHIES = Object.freeze(HEARTHFIND_ITEMS.filter((id) => !HEARTHFIND_TABLE.some((t) => t.item === id)));
const JOB_FIND_DOOR = "a gathering job's find";

/* The data identities this module reads, re-exported so a Node guard can mutate
   the SAME objects (a bare import without the ?v= query is a second module
   instance, and a plant there would never reach these functions). */
export { ITEMS, SKILLS_DEF, SHOP_OFFERS, SHOP_LISTED_OFFER_IDS, MONSTERS };

/* ── SOURCES AN ENGINE HARD-CODES ───────────────────────────────────────────
   id -> { label, file, needle }. The guard reads `file` and fails unless it
   still contains `needle`, so a row here cannot outlive the code it describes. */
export const CODED_SOURCES = Object.freeze({
  burnt_food:    Object.freeze({ label: 'a burnt cook', file: 'src/data/core-model.js', needle: "BURNT_ITEM = 'burnt_food'" }),
  /* the world boss's claw and cloaks: his chest pays them (1562-world-boss.sql), nothing drops them */
  ...Object.fromEntries([WORLD_BOSS_TROPHY, ...WORLD_BOSS_CLOAKS].map((r) => [r.id, Object.freeze({ label: 'the world boss reward (hr_world_boss_claim)',
    file: 'supabase/migrations/1562-world-boss.sql', needle: 'create or replace function public.hr_world_boss_claim(' })])),
  /* dungeon_scrip and hearth_token were cut whole with the old dungeons, the scrip and the bond (2026-11-20, plan L10). */
});

/* ── USES AN ENGINE HARD-CODES ──────────────────────────────────────────────
   Same contract as CODED_SOURCES. */
export const CODED_USES = Object.freeze({
  /* a ground's sealed cache is opened in town, one of its three finds kept (1438-ground-caches.sql), or sold sealed on the Weighhouse */
  ...Object.fromEntries(Object.values(CACHE_DROPS).flat().map((d) => [d.id, Object.freeze({ label: 'opened in town (hr_cache_open)',
    file: 'supabase/migrations/1438-ground-caches.sql', needle: 'create or replace function public.hr_cache_open(' })])),
});

/* ── JUNK: the one use that is selling (the designer's rule, 09-crafting.md 4.18 call 1) ──
   HOW IT PLAYS: Junk is part of a ground's coin. It goes in one press (Sell all junk, or the hunt's end card) or by a loot rule set once,
   and nothing in the game ever asks for it. So selling is a use when, and only when:
     1. a player gets it on the way to something else: a Common or Uncommon body drop, or a burnt cook. A RARE is never Junk: its reveal
        promises something, so a Rare here is a named leader's own piece (the guard's KEEPSAKES, C18c) and any other Rare gets a job or leaves its table;
     2. its words promise no work: no "smelt", "cook" or "craft" on a thing nobody can smelt, cook or craft (tests C18a);
     3. nothing pays it out as a prize: Tamsin's picks are goods a player can use (C18b);
     4. some ground drops it. A thing on no ground has no use to rule: it leaves ITEMS (the old roster's 17 rows under UNREACHABLE.cut
        are the cut list that waits on Tyler, and none may join them).
   An explicit, named list, so a NEW dead end fails the guard instead of quietly joining it. */
export const VENDOR_TRASH = Object.freeze(['sticky_core', 'burnt_food',
  /* DEMOLITION (2026-10-14): crafted gear, its recipes and the dungeon chests
     were deleted, and these lost every consumer they had. They still drop,
     so until the new roster gives them a job they are sold, nothing more.
     Shrink this list as the roster lands. */
  'rune_frag', 'ruby', 'night_fang', 'dark_sigil',
  'spider_eye', 'brute_plate', 'dire_fang', 'alpha_fang', 'plague_ichor',
  'swarm_heart', 'warlord_badge', 'hell_ember', 'shadow_thread', 'captain_medal',
  'shadow_pelt', 'death_steel', 'hollow_sigil', 'abyssal_pearl',
  /* CORE REBUILD (2026-10-19): the Rat King's Crown Shard lost its old altar offering (Tyler's
     deletion list); "a trader pays well for it" is its whole job until the roster gives it one. */
  'crown_shard',
  /* THE IMBUEMENT SLOT (lane c-loot-loop, designer 2026-10-21; src/data/imbuements.js). One item per Thicket and
     Sewer monster, the imbuer's input once L4 builds imbuing. Until then the vendor is their only use: SHRINK these
     when the imbuement recipes land. */
  'whelp_milk_tooth', 'gray_dewclaw', 'dire_hackle', 'grayjaw_whisker', 'sump_membrane',
  'cistern_venom_gland', 'knotted_tails',
  /* Mosslight Glade's five (lane c-ground-16-31), the same promise; and Rook's Whistle, the glade's rare, a
     collector's piece like the Alpha Fang and the Crown Shard until the roster gives the rares a job. */
  'sluice_crust', 'rooks_moss_charm', 'rooks_whistle',
  /* The Cellar's and the Warrens' imbuement items (loot bands phase C, the same promise), and the two boss Trophies: collector's
     pieces until the Trophy Room wall hangs boss trophies (it hangs Bestiary mounts only today). */
  'giant_rat_hide', 'hive_wasp_stinger', 'skulkers_shiv', 'coppercaps_tallow',
  'rat_kings_crown', 'coppercaps_cauldron', 'mossbacks_claw',
  /* Wickstead's four (lane b-greenhaven-6), the same promise. */
  'loft_web', 
  /* the boar and the bear (lane b-unsourced-items): their imbuement items */
  'orchard_boar_tusk', 
  /* the Slake's four and Hask's Ford's four (lane/b-slake-and-ford), the same promise: a Material that only sells until linings are built */
  'ledger_leaf', 
  /* the Muster Barrows' four (lane/b-muster-barrows), the Pyre Field's five (lane/b-pyre-field) and Krell's Hold's five (lane/b-krells-hold-pack), the same promise */
  'urn_shard', 'hasks_coin',
  'shroud_pin', 
  'farmhands_tag', 'priests_cord', 'gatekeepers_chain',
  /* Bellstone Cut's five (the designer, 2026-12-13), the same promise */
  'pit_silt', 'brills_tally',
  /* Hobb's Fell's five (the designer, 2026-12-14), the same promise */
  'buckers_wedge', 'pitch_knot', 'camp_boar_tusk', 'hurlers_splinter', 'hobbs_salt',
  /* the Saltings' five (the designer, 2026-12-14), the same promise */
  'brine_crust', 'gull_quill', 'scald_salt', 'boilers_rake', 'ancels_ladle',
  /* the five grounds for the last art pool (the designer, 2026-12-15): the Tanyards, the Lime Kilns, Sallow Moss, the Cobalt Delvings and
     Gallowgate, five each, and the Tanyards' Oak Bark, the same promise */
  'brannocks_tallow',
  'burners_rake_tine', 'lime_shroud', 'kiln_door_hinge',
  'peat_brick', 'hag_spade_head', 'bog_oak_root', 'sallows_cotton',
  'candle_cap', 'beetle_shell', 'spore_sac', 'lamp_oil_flask', 'prop_root', 'nibbs_ore',
  'oilskin_scarf', 'ox_yoke_pin', 'crales_noose',
  /* the Charwood's five (the designer, 2026-12-15), the same promise */
  'soot_knot', 'char_oak_knot', 'smolder_coal',
  /* the Icehouse's five (the designer, 2026-12-15), the same promise */
  'sleet_ball', 'pikemans_tabard', 'coldwell_key',
  /* the Ash Gardens' five (the designer, 2026-12-15), the same promise */
  'spitter_seed', 'carrier_strap', 'marls_thorn_crown',
  /* Quickthorn Maze's five (the designer, 2026-12-23), the same promise */
  'split_rosehip', 'boxwood_horn', 'yew_plume',
  /* the Greenfire Smelter's five (the designer, 2026-12-23), the same promise */
  'furnace_hinge',
  /* the Morrow Hills' first three grounds (lane/d-morrow-grounds): Carter's Rest, the Ox Road and Wyvern Roost, five each, the same promise */
  'pewter_spoon', 'roof_slate', 'stable_bit', 'coal_tongs', 'cellar_tally',
  'wagon_pin', 'runners_tin', 'ox_shoe', 'drovers_goad', 'waybill',
  'eggshell', 'gizzard_stone', 'tail_spur', 'fire_gland', 'stolen_fleece',
  /* Unmarked Catacombs (lane/d-catacombs), the same promise, and the Vault Leech's own Common, Junk that only sells */
  'owing_tag', 'leech_jaw', 'lime_mortar', 'carters_hook', 'candle_snuffer', 'live_leech',
  /* THE BENCH CUT, RULED (09-crafting.md 4.18 call 1): the five Commons whose one use was a bench recipe are Junk by the rule above. The two
     meats are the camp pot's (09 3.2), and leave this list the day it ships (after v0.3.0). The three Rares took jobs instead (a Road
     Carnelian seals the Manor's deed, a Seam Jasper the Keep's, a Bear Claw hangs over its gate), and the four nobody could get (Raw Panther
     Meat, the Ancient Fragment, the Cracked Spellstone, the Void Core) left ITEMS. */
]);

/* RETIRED DROPS: no body drops them, a bag may still hold them (src/data/retired-drops.js) */
export { RETIRED_DROPS };

/* ── AWAITING THE ROSTER — catalogued, kept, and deliberately unobtainable ───
   DEMOLITION (2026-10-14). Crafted gear, the dungeons and their chests were
   deleted; the ITEMS rows they produced stay until Tyler's new roster replaces
   the catalogue (demolition plan §4). Each id below has NO source today. The
   Collection Log's denominator (obtainableItemIds) leaves them out, so 100% is
   still reachable. SHRINK-ONLY: tests/catalogue-coherence.mjs fails a row that
   gains a source or leaves ITEMS, and an id may never be added — a new item
   with no source is a C1 failure, not a candidate for this list.
   CUT 2026-11-23 (the designer, lane/named-pieces, docs/design/redesign/28-named-pieces.md (d)): 21 of the rows named there left ITEMS,
   hr_items and this list together (the named pieces whose only mark was a stat bump). */
export const AWAITING_ROSTER = Object.freeze([
  /* (the rods, hammers, needles and knives left ITEMS with every gathering and bench tool, the bench cut 2026-11-28) */
  'chitin_belt', 'chitin_body',
  'chitin_boots', 'chitin_gloves', 'chitin_helmet', 'chitin_pants', 'choirbone',
  'dawnforged_signet',
  'demoncaller_staff', 'dragon_gem_earrings',
  'heartgarnet_maul', 'dragon_relic',
  'elderscale_heart',
  'lexarch_seal',
  'riftmaw_husk',
  'slagheart_core',
  'spellstone_ring',
  'verdite_blade', 'verdite_helm', 'verdite_platebody',
  /* tier 7's boots, gloves, legs and belts in three weights left for Carter's Rest (lane/d-morrow-grounds, UNREACHABLE.staged) */
  'verdite_platelegs', 'void_essence',
  'voidwoven_sigil',
  'warboss_standard', 'warden_seal',
  'watchknight_belt', 'watchknight_body', 'watchknight_boots',
  'watchknight_gloves', 'watchknight_helmet', 'watchknight_pants',
  'woolen_cloak', 'wyrm_gilding', 'wyrmgilt_mantle',
  /* The Hearth Token (the IAP bond) and the three boss-forged body pieces left ITEMS with the old dungeons, the
     gem rows and the bond (2026-11-20, plan L10). */
]);

/* ── OUT OF REACH — a source on paper that no player can use (designer 2026-10-22) ──
   itemSources() counts every door in the data, so a drop from a monster no open ground
   spawns (most of the old catalogue's creatures), a row in a shop table the Shop does
   not list, or a craft from such an input all read as "a source". To a player that is a
   lie. reachableSources() keeps only the doors a player can walk through: monsters on
   OPEN grounds, the LISTED shop table, the start kit, gathering, server quest rewards,
   coded grants, and the crops and crafts whose every input is itself reachable.

   Each fate names the DOOR that will source its items. A planned door (`open`) is
   PROVED by tests/catalogue-coherence.mjs C11: with every planned door open the item is
   reachable, and with every door but its own it is not. A fate with no door is never
   reachable, so a row there that becomes reachable is stale. Buckets: (a) belongs to a
   planned ground or system, (b) needed now (its source is a listing away), (c) no home in
   Early Access, listed for Tyler's keep-or-cut. */
export const UNREACHABLE_FATES = Object.freeze({
  staged:     Object.freeze({ bucket: 'a', door: 'its staged ground opens, and its keyed hall with it (the Barrow March opened 2026-11-14, and a later staged pack files its rows here)', open: Object.freeze({ grounds: Object.freeze({ ...HUNT_GROUNDS, ...HALL_GROUNDS }) }) }),
  premium:    Object.freeze({ bucket: 'a', door: 'premium sells and the daily login claim pays', open: Object.freeze({ premium: true }) }),
  traitBase:  Object.freeze({ bucket: 'a', door: 'a ground of its tier becomes home to a Trait of its slot (09-crafting.md 4.21)', open: Object.freeze({ traitHomes: true }) }),
  jobFind:    Object.freeze({ bucket: 'a', door: "a gathering job's set rolls it (the Hearthfind's job roll, after v0.3.0; hidden whole until then, 09-crafting.md 4.18 call 2)", open: Object.freeze({ jobFind: true }) }),
  workTools:  Object.freeze({ bucket: 'a', door: "the server's switch work_benches opens the tools' jobs (09-crafting.md 4.19, 1522-work-tools.sql)", open: Object.freeze({ workTools: true }) }),
  greenhaven: Object.freeze({ bucket: 'a', door: 'a Greenhaven ground not yet built puts it on one of its creatures' }),
  later:      Object.freeze({ bucket: 'c', door: 'none in Early Access, kept for a later region or cut (Tyler)' }),
  cut:        Object.freeze({ bucket: 'c', door: 'none: dead weight, listed for a cut (Tyler approves)' }),
});

/* SHRINK-ONLY. An id leaves its row the build it becomes reachable (C11 fails a stale row).
   Only `staged` may grow, and only with a ground whose opening the guard proves; every
   other fate is held under UNREACHABLE_CEILING. */
/* what the bodies on the open grounds and open halls drop on their own rows (the step tiers' staged list reads it) */
const OPEN_BODY_DROPS = new Set(Object.values({ ...OPEN_GROUNDS, ...OPEN_HALL_GROUNDS }).flatMap((g) => (g.pockets || [])
  .flatMap((pk) => (pk.pack || []).concat(pk.spawns || [], pk.adds || [])).flatMap((sp) => ((MONSTERS[sp.monster] || {}).drops || []).map((d) => d.id))));
/* every good made ONLY by a job of a band no open ground opens: no open body, crop, listed Shop row or kit has it, and no job of an open band */
function stagedJobGoods() {
  const deepest = deepestBandOf(OPEN_GROUNDS), jobs = jobFaces();
  const other = new Set([...OPEN_BODY_DROPS, ...Object.values(CROPS).filter((c) => !('retired' in c)).map((c) => c.prod), ...Object.keys(START_INVENTORY), ...jobs.filter((j) => j.band <= deepest).map((j) => j.output),
    ...SHOP_OFFERS.filter((o) => o && SHOP_LISTED_OFFER_IDS.has(o.id)).flatMap((o) => (o.grant || []).map((g) => g && g.id)),
    ...Object.keys(CODED_SOURCES)]);
  return [...new Set(jobs.filter((j) => j.band > deepest).map((j) => j.output).filter((id) => ITEMS[id] && !other.has(id)))];
}
export const UNREACHABLE = Object.freeze({
  /* THE BARROW MARCH OPENED (lane/b-open-march, 2026-11-14): the five packs shipped (tools/pack.mjs ship), so every row the five staged packs
     held (lane/d-packs-retune 2026-11-12, lane/b-barrow-integrate 2026-11-14: the tier 4-7 sets, weapons, imbuement items, Grave Dust, Razor Claw,
     Wraith Veil, the Hall Key and Lord Krell's prize) is reachable and left this list. Only a ground whose opening C11 proves may add rows here. */
  staged: Object.freeze([
    /* THE TWO SECOND CHOICES (the designer, 2026-12-23): Quickthorn Maze beside the Glade, the Greenfire Smelter beside the Warrens, and their named pieces */
    /* THE MORROW HILLS' FIRST THREE STAGED PACKS (lane/d-morrow-grounds, 2026-11-14). Carter's Rest: tier 7's boots, gloves, legs and belts in
       three weights (they were AWAITING_ROSTER rows), Troll Hide and five imbuement items. The Ox Road: the eight tier-7 weapons again (Krell's
       prize above) and five imbuement items. Wyvern Roost: Dragon Bones and Dragon Scale (they were `later`) and five imbuement items. */
    /* (tier 7's boots, gloves, legs and belts left this list with lane/gear-phase-b: Dawnsteel is the Ox Road's base, derived below) */
    'troll_hide', 'dragon_bones', 'dragon_scale',
    'pewter_spoon', 'roof_slate', 'stable_bit', 'coal_tongs', 'cellar_tally',
    'wagon_pin', 'runners_tin', 'ox_shoe', 'drovers_goad', 'waybill',
    'eggshell', 'gizzard_stone', 'tail_spur', 'fire_gland', 'stolen_fleece',
    /* UNMARKED CATACOMBS, staged (lane/d-catacombs, 2026-11-15): five imbuement items and the Vault Leech's Live Leech */
    'owing_tag', 'leech_jaw', 'lime_mortar', 'carters_hook', 'candle_snuffer', 'live_leech',
    /* HOBB'S FELL, staged until its art lands (the designer, 2026-12-14): five imbuement items and Hobb's Crosscut (the Warlord's
       Necklace stays `later`: no body drops a jewel, tests/jewelry-sources.mjs JS1, lane/v0312-grounds-design) */
    /* THE SALTINGS, staged until its art lands (the designer, 2026-12-14): five imbuement items and Ancel's Censer */
    'brine_crust', 'gull_quill', 'scald_salt', 'boilers_rake', 'ancels_ladle', 'ancels_censer',
    /* THE NAMED PIECES PAST DAWNSTEEL (28-named-pieces.md 2.7, lane/named-piece-drops): each a Rare row on its home's body, staged with it.
       Wyvern Roost: the Crag Wyvern's Burnt Crag Leg Plates. The Catacomb wings: the Bone Wall's Limewashed Plate, the Shrouded Pauper's
       Shroud and Watchman's Sword, Keeper Dunn's Leg Plates and Mallet */
    'burnt_crag_leg_plates', 'limewashed_plate', 'paupers_shroud', 'watchmans_sword', 'keepers_leg_plates', 'dunns_mallet',
    /* A TIER WHOSE HOMES ARE ALL STAGED (lane/gear-phase-b; gear-tiers.js STEP_MATERIALS): every piece of it no open ground's body drops (a
       home's base row) waits for a home to open. DERIVED, so a piece leaves the list the build its home opens or an open ground starts
       dropping it; a named piece of the tier (a chest's twin, a lucky find) has its own door. Its ring, earrings, necklace and cloak are
       the two lists below's */
    ...STEP_MATERIALS.filter((m) => !m.homes.some((g) => Object.prototype.hasOwnProperty.call(OPEN_GROUNDS, g)))
      .flatMap((m) => basePiecesOf(m))
      .filter((id) => ITEMS[id] && !OPEN_BODY_DROPS.has(id))
      /* and each one's cuts (gear-cuts.js: a cut lands where its base drops, so it waits with it) */
      .flatMap((id) => landsAs(id).filter((x) => ITEMS[x])),
    /* THE CAPES AND JEWELRY OF THE TRAITS THAT WAIT (owner, 2026-12-23; slot-ladders.js TRAIT_LADDER): Hobb's Fell's necklace, Carter's Rest's
       ring, the Ox Road's earrings, Wyvern Roost's ring and cape, the Catacomb wings' necklace and earrings */
    'ember_ring', 'dawn_earrings', 'cobalt_ring', 
    /* A BAND WHOSE GROUNDS ARE ALL STAGED (09-crafting.md 4.18 call 6): what only its jobs make waits for its ground's record. DERIVED like
       the pieces above, from the jobs' own bands: a good leaves the build its band's ground opens, or an open ground drops it */
    ...stagedJobGoods(),
  ]),
  /* THE RUNGS NO TRAIT LANDS ON YET (09-crafting.md 4.21): a cape or jewel of a tier whose grounds are home to no Trait of its slot. The typed,
     ruled list is slot-ladders.js TRAIT_BASE_HOLDS, inside the ceiling: a new tier's piece joins only the ladder, so it is C11a's until it
     has a source or a ruling */
  traitBase: Object.freeze(Object.keys(TRAIT_BASE_HOLDS)),
  /* THE GATHERING TROPHIES (the bench cut: their node rows left with the nodes; src/data/hearthfind.js). TYPED, inside the ceiling */
  jobFind: Object.freeze(['worldroot_seed', 'deepvein_lodestar', 'tidecallers_pearl']),
  /* THE TOOLS AND THEIR HAFT (09 4.19). TYPED: held until work_benches is lit, then this row goes */
  workTools: Object.freeze(['tool_haft', 'pickaxe', 'woodcutters_axe', 'fishing_rod', 'hoe', 'kitchen_knife', 'smithing_hammer', 'handsaw', 'stone_chisel', 'graver',
    'buckled_grip', 'copper_gauge', 'marking_brush']),
  premium: Object.freeze(['oak_practice_blade']),
  /* Tier 1-3 gear and Greenhaven-fit materials (roads, greenwood, farm edge, ruins) for the region's next
     grounds. Gloves, belts and the caster's cloth line have NO reachable piece today. */
  greenhaven: Object.freeze([
    'rat_stick',
    'tusker_charm', 'packlord_band',
    'mirewort_drops',
  ]),
  /* Tier 4+ ladder rungs, the old roster's uniques, and the dragon, undead, demon, troll and void materials
     with the late recipes they feed (Cooking 25 panther and 70+, the company flame's Remains, Crafting 60 keystones). */
  later: Object.freeze([
    'lazlos_maul',
    'void_censer', 'barrowking_mantle', 'jarls_rimetorc', 'chitinweave_cloak',
    /* lucky finds that took the cut pieces' rows (lane/named-pieces 2026-11-23): Elder Cinder's Dawnlit Mantle, Draconia's Dawnbound Amulet */
    'dawnlit_mantle', 'dawnbound_amulet',
    'keystone',
    'vamp_dust', 'demon_shard', 'lich_soul', 'ancient_rune',
    'dragon_gem', 'void_chitin', 'ancient_claw',
    'emberheart',
  ]),
  /* Vendor trash of creatures with no home in the plan: no recipe, room or quest reads them. */
  cut: Object.freeze([
    'rune_frag', 'ruby', 'night_fang', 'dark_sigil', 'spider_eye', 'brute_plate', 'dire_fang', 'plague_ichor',
    'swarm_heart', 'warlord_badge', 'hell_ember', 'shadow_thread', 'captain_medal', 'shadow_pelt', 'death_steel',
    'hollow_sigil', 'abyssal_pearl',
    /* A copy of the Practice Sword, stat for stat (designer 2026-10-22: the rung-1 copies of the practice kit are cut). */
    'bronze_sword',
  ]),
});
/* Every row outside `staged`. It only falls: lower it in the commit that sources or cuts an item. */
/* 172 -> 140 (lane/c-style-gear's merge, 2026-10-22): the seed counter and the outfitter landed (the `farming` and
   `shop_gear` fates closed, 33 rows; Bronze Sword left the unlisted counter for `cut`). 140 -> 134: the style
   ladder makes six greenhaven rows (Oak Wand, Oakboard Spellbook, Iron Warhammer, Apprentice and Adept Slippers,
   Adept Robe Top); the Longbow left `staged` (made at Crafting 15 too). 134 -> 133 (lane b-loot-bands): Old Grayjaw's
   Rare row sources the Studded Leather Coif. 133 -> 132: the Sewer's kobolds drop the Iron Boots; 132 -> 131: Rook hides the Boarhide Coif; 131 -> 129: the Warrens drop the Steel and Scholar boots.  129 -> 125: the Warrens' willow Rares. */
/* 125 -> 115 (lane b-greenhaven-6): Wickstead's ten move to `staged` (C11 proves its opening sources them). */
/* 115 -> 105 (lane b-unsourced-items): the tier-1 gloves and sashes are made (style-gear.js), the tier-3 ones are Warrens Rares. */
/* 105 -> 101: the Brook Bear's meat and claw (and the two dishes they cook). */
/* 101 -> 100 (lane c-house-pelts): the Brook Bear drops the Bear Pelt the Keep and the Trophy Room ask for. */
/* 100 -> 64 (lane/d-packs-retune, 2026-11-12): the five Barrow March packs stage every tier-4, tier-5 and tier-6 rung that was `later`
   (33 rows: boots, gauntlets, belts, gloves, the bows, staves, wands and spellbooks, the Runewood codex), Grave Dust, Razor Claw and
   Wraith Veil; they move to `staged`, which only a ground's proven opening may hold. */
/* 55 -> 51 (lane/named-pieces, 2026-11-23): nine named pieces cut from `later` and `cut`, and four sourceless pieces took four of their lucky rows (55 -> 51; the Chitinweave Cloak stays, a cape rung) (28-named-pieces.md). */
/* 64 -> 61 (lane/d-morrow-grounds, 2026-11-14): Carter's Rest stages Troll Hide, Wyvern Roost Dragon Bones and Dragon Scale. */
/* 51 -> 49 (lane/bench-cut-data, 2026-11-28): the Cooked Panther Meat and the Void Banquet left ITEMS with the bench.
   49 -> 68 (lane/bench-cut-data-guards, 2026-11-28): the sixteen Trait bases (`traitBase`, ruled in 09-crafting.md 4.13 to 4.16; `staged` until the cut) and the three
   gathering trophies (`jobFind`, the nodes' until the cut) are counted here. The cut had both outside the ceiling
   under lists that filled themselves, so a new unsourced trophy or ring passed. Not a precedent: the list only shrinks from 68.
   68 -> 64 (lane/bench-cut-rulings, 2026-11-28): the Ancient Fragment, the Cracked Spellstone, the Void Core and Raw Panther Meat left ITEMS. */
/* 64 -> 54 (owner, 2026-12-23: capes and jewelry drop from monsters): the Spidersilk Choker, the Spidersilk Cape and the Ruby Signet are Rares of
   open grounds; seven rungs moved to `staged` with the grounds whose Traits land on them.
   54 -> 53 (feat/traits-eight, 2026-12-24): the Lime Kilns are home to a necklace Trait (row 100), so its rung drops there.
   53 -> 50 (the designer, 2026-12-24): the Rubyfire Studs, the Archmage's Cloak and the Dawnsteel Ring are Rares of the Pyre Field, the Tanyards
   and Sallow Moss (Traits 101, 105, 109). */
export const UNREACHABLE_CEILING = 50;

/** THE DEEPEST BAND THESE GROUNDS OPEN: a job at band b needs a depth record on a ground of band b or deeper (hr_trade_band_open,
    1073-k1-job-slice.sql), and band 0 is open to all. The bench cut left every band 5 to 8 good reading "made by a job" with no open ground
    to open it, so the Castle and six fifth rungs asked for goods nobody could make (09-crafting.md 4.18 call 6). */
export function deepestBandOf(grounds) {
  return Math.max(0, ...Object.keys(grounds).filter((g) => Object.prototype.hasOwnProperty.call(DANGER_GROUNDS, g))
    .map((g) => Math.floor(DANGER_GROUNDS[g].gearLevel / GEAR_STEPS.tierSteps)));
}

/**
 * id -> the first reachable door (a label). `opts` opens planned doors for C11's proof:
 * { grounds: every ground including staged ones, premium: true, traitHomes: true, jobFind: true, workTools: true }. The Shop is its LISTED rows (SHOP_LISTED_OFFER_IDS).
 * @param {{ grounds?: Record<string, any>, premium?: boolean, traitHomes?: boolean, jobFind?: boolean, workTools?: boolean }} [opts]
 */
export function reachableSources(opts = {}) {
  /* (an open pack's keyed hall pays like its ground: boss-halls.js) */
  const grounds = opts.grounds || { ...OPEN_GROUNDS, ...OPEN_HALL_GROUNDS };
  const m = new Map();
  const put = (id, label) => { if (!id || !ITEMS[id] || m.has(id)) return false; m.set(id, label); return true; };
  const met = new Set();
  for (const g of Object.values(grounds)) {
    for (const p of g.pockets || []) for (const s of (p.pack || []).concat(p.spawns || [], p.adds || [])) met.add(s.monster);
    for (const s of (HUNT_INDEX[g.hunt] || {}).spawns || []) met.add(s.monster);
  }
  /* A CALLED ROOM is a door from its open ground's Call out (src/data/boss-calls.js): its boss's win drops his table and his call-only piece (Tyler 2026-11-14). */
  for (const c of Object.values(BOSS_CALLS)) if (grounds[c.from] && CALLED_GROUNDS[c.hunt]) met.add(c.monster);
  for (const id of met) for (const d of (MONSTERS[id] && MONSTERS[id].drops) || []) put(d.id, 'drops from ' + id);
  /* a ground's own drop rows (every kill there rolls them: the Catacomb wings' named armor, a step tier's base on its homes, base-drops.js) */
  for (const g of Object.values(grounds)) for (const d of g.drops || []) put(d.id, 'drops on ' + g.id);
  for (const id of OWN_BASE_SIGNATURES) if (grounds[SIGNATURE_DROPS[id].ground]) put(id, SIGNATURE_DOOR + ' on ' + SIGNATURE_DROPS[id].ground);
  for (const o of SHOP_OFFERS) if (o && SHOP_LISTED_OFFER_IDS.has(o.id)) for (const g of o.grant || []) if (g && g.kind === 'item') put(g.id, 'shop ' + o.id);
  for (const id of Object.keys(START_INVENTORY)) put(id, 'start kit');
  for (const id of Object.values(START_EQUIPMENT)) put(id, 'start kit');
  /* the Arms Master sells the gold rows of the training items (hr_training_gear_buy); the bound rows are the Crowns store's */
  for (const g of TRAINING_GEAR_ITEMS) if (!g.bound) put(g.id, 'the Arms Master');
  /* the Burning Tower: a landing's Keeper mints its key (2027-04-27-tower-chest.sql hr_tower_key_mint), the Hearth Chest pays the Cinders */
  for (const k of CHEST_KEYS) put(k.item, 'a Burning Tower landing');
  /* the Unmarked Catacombs' descent: a wing's vault door mints its key (hr_tower_key_mint on the wing's run), the chest pays its armor */
  for (const k of CATACOMB_KEYS) put(k.item, 'a Catacomb vault door');
  for (const k of CATACOMB_KEYS) for (const id of Object.values(k.armor)) put(id, 'the Hearth Chest');
  put(CINDERS, 'the Hearth Chest');
  /* the tower weapons: a key's weapon roll at the Hearth Chest (2027-04-27-tower-chest.sql hr_chest_open, hr_chest_weapons) */
  for (const k of CHEST_KEYS) for (const id of Object.values(k.weapons)) put(id, 'the Hearth Chest');
  /* a super-rare outfit's bundle: a key's outfit roll at the Hearth Chest (hr_chest_open reads hr_chest_outfits) */
  for (const o of CHEST_OUTFITS) put(o.item, 'the Hearth Chest');
  for (const id of Object.keys(CODED_SOURCES)) put(id, CODED_SOURCES[id].label);
  if (opts.premium && PREMIUM_LOGIN_REWARD.item) put(PREMIUM_LOGIN_REWARD.item, 'premium login reward');
  for (const t of HEARTHFIND_TABLE) if (met.has(t.id)) put(t.item, 'hearthfind at ' + t.id);
  if (opts.jobFind) for (const id of JOB_FIND_TROPHIES) put(id, JOB_FIND_DOOR);
  /* a cape or a jewel: the rung a Rare found on a ground lands on, in each slot the ground is home to a Trait of (a Trait that moves lives
     where it moves to once that ground is open); a held rung (C11: UNREACHABLE.traitBase) only with the planned door, as if its slot had one */
  for (const g of Object.keys(grounds)) for (const slot of DANGER_GROUNDS[g] && DANGER_GROUNDS[g].maxRank >= 1 ? Object.keys(TRAIT_LADDER) : []) {
    const home = Object.values(TRAITS).some((t) => t.slot === slot && (t.movesTo && grounds[t.movesTo] ? t.movesTo : t.source) === g);
    const rung = traitRungOf(slot, DANGER_GROUNDS[g].gearLevel, ITEMS);
    if (home || (opts.traitHomes && rung in TRAIT_BASE_HOLDS)) put(rung, TRAIT_FIND_DOOR + ' on ' + g);
  }
  /* A CUT LANDS WHERE ITS BASE DROPS (src/data/gear-cuts.js cutOfDrop: the drop's own die picks the shape) */
  for (const [id, c] of Object.entries(CUT_OF)) if (m.has(c.base)) put(id, 'a cut of ' + c.base + ' (' + m.get(c.base) + ')');
  const deepest = deepestBandOf(grounds);
  for (let grew = true; grew;) {
    grew = false;
    for (const k of Object.keys(CROPS)) if (m.has(CROPS[k].seed)) grew = put(CROPS[k].prod, 'harvested') || grew;
    /* a job recipe (src/data/trades.js jobFaces; hr_trade_job_start): its face is made by its trade once every input and its band's ground are. The
       hearth's fuel runs (recipes.js, the one artisan row left) make no item */
    for (const j of jobFaces({ tools: !!opts.workTools })) {
      if (j.output && j.band <= deepest && !m.has(j.output) && j.inputs.every((id) => id && m.has(id))) grew = put(j.output, 'made by ' + j.trade) || grew;
    }
  }
  return m;
}

/** The door options with every planned fate's door open, optionally all but one. @param {string} [except] */
export function plannedDoors(except) {
  /** @type {{ grounds?: Record<string, any>, premium?: boolean, traitHomes?: boolean, jobFind?: boolean, workTools?: boolean }} */
  const out = {};
  for (const [fate, f] of /** @type {[string, any][]} */ (Object.entries(UNREACHABLE_FATES))) {
    if (!f.open || fate === except) continue;
    if (f.open.grounds) out.grounds = f.open.grounds;
    if (f.open.premium) out.premium = true;
    if (f.open.traitHomes) out.traitHomes = true;
    if (f.open.jobFind) out.jobFind = true;
    if (f.open.workTools) out.workTools = true;
  }
  return out;
}


const EQUIP_TYPES = Object.freeze({ weapon: 1, armor: 1, jewelry: 1, ammo: 1 });

function push(map, id, label) {
  if (!id) return;
  if (!map.has(id)) map.set(id, []);
  const list = map.get(id);
  if (list.indexOf(label) < 0) list.push(label);
}
function addSet(map, ids, label) { for (const id of ids) push(map, id, label); }

/** Every input id one recipe row spends (the three historical row shapes). */
export function recipeInputs(r) {
  const out = {};
  if (!r) return out;
  if (r.inputs) Object.keys(r.inputs).forEach((k) => { out[k] = r.inputs[k]; });
  if (r.input) out[r.input] = (out[r.input] || 0) + (r.inputQty || 1);
  if (r.secondary) Object.keys(r.secondary).forEach((k) => { out[k] = (out[k] || 0) + r.secondary[k]; });
  return out;
}

/** id -> [source labels]. */
export function itemSources() {
  const m = new Map();
  addSet(m, new Set(Object.values(CROPS).filter((c) => !('retired' in c)).map((c) => c.prod)), 'harvested');
  addSet(m, combatDropIds(), 'monster drop');
  addSet(m, OWN_BASE_SIGNATURES, SIGNATURE_DOOR);
  /* (no bench row makes anything: the Great Hearth's fuel runs, the last artisan rows, retired with the old Inner Flame skill, 2026-12-05) */
  /* the capes and jewelry a Rare lands on (slot-ladders.js TRAIT_LADDER): a door on paper for the rungs no ground reaches (UNREACHABLE.traitBase) */
  addSet(m, Object.values(TRAIT_LADDER).flat(), TRAIT_FIND_DOOR);
  /* a job recipe's face (src/data/trades.js jobFaces): made by its trade (hr_trade_job_start, the job slice) */
  for (const j of jobFaces({ tools: true })) push(m, j.output, 'made by ' + j.trade);   // a tool's too: a door on paper while UNREACHABLE.workTools holds it
  /* ONLY A LISTED SHOP ROW IS A SOURCE (lane/b-orphan-sources, 2026-10-22). shop_buy sells only the ids a Shop tab
     lists (catalogue.js offerRefusal: `not_listed`); the other SHOP_OFFERS rows are the vendor's price list, a door
     nobody can open. Counting them hid eleven items no player could ever obtain (the farming seeds, the apprentice
     staff, wand and primer, the stone maul, and the fox companion, cut 2026-10-22). */
  for (const o of SHOP_OFFERS) {
    if (!o || !SHOP_LISTED_OFFER_IDS.has(o.id)) continue;
    for (const g of o.grant || []) if (g && g.kind === 'item' && g.id) push(m, g.id, 'shop');
  }
  addSet(m, Object.keys(START_INVENTORY), 'start kit');
  addSet(m, Object.values(START_EQUIPMENT).filter(Boolean), 'start kit');
  addSet(m, HEARTHFIND_ITEMS, 'hearthfind');
  /* The premium daily login claim (hr_login_claim pays this row, generated from premium.js). */
  if (PREMIUM_LOGIN_REWARD.item) push(m, PREMIUM_LOGIN_REWARD.item, 'premium login reward');
  /* The training items' gold rows: the Arms Master (src/data/training.js; hr_training_gear_buy, 2027-04-23-training-gear.sql). The bound
     rows' door is the Crowns store, which waits on the Crowns ledger (tests/catalogue-coherence.mjs PENDING_SOURCE). */
  for (const g of TRAINING_GEAR_ITEMS) if (!g.bound) push(m, g.id, 'the Arms Master');
  /* The Burning Tower (src/data/chests.js; 2027-04-27-tower-chest.sql): a landing mints its key, the Hearth Chest pays the Cinders. */
  for (const k of CHEST_KEYS) push(m, k.item, 'a Burning Tower landing');
  /* The Unmarked Catacombs' descent: a wing's vault door mints its key, the chest pays its armor (hr_chest_open reads hr_chest_armor). */
  for (const k of CATACOMB_KEYS) push(m, k.item, 'a Catacomb vault door');
  for (const k of CATACOMB_KEYS) for (const id of Object.values(k.armor)) push(m, id, 'the Hearth Chest');
  push(m, CINDERS, 'the Hearth Chest');
  /* The tower weapons (src/data/tower-weapons.js): a key's weapon roll at the Hearth Chest (hr_chest_open reads hr_chest_weapons). */
  for (const k of CHEST_KEYS) for (const id of Object.values(k.weapons)) push(m, id, 'the Hearth Chest');
  /* A super-rare outfit's bundle (src/data/chests.js CHEST_OUTFITS): a key's outfit roll at the Hearth Chest (hr_chest_open). */
  for (const o of CHEST_OUTFITS) push(m, o.item, 'the Hearth Chest');
  for (const id of Object.keys(CODED_SOURCES)) push(m, id, CODED_SOURCES[id].label);
  /* a cut's doors are its base's (src/data/gear-cuts.js: a plain piece's drop lands in one of its shapes) */
  for (const [id, c] of Object.entries(CUT_OF)) for (const label of m.get(c.base) || []) push(m, id, 'a cut: ' + label);
  return m;
}

/** id -> [use labels]. */
export function itemUses() {
  const m = new Map();
  for (const o of SHOP_OFFERS) {
    for (const c of (o && o.cost) || []) if (c && c.kind === 'item') push(m, c.id, 'pays for ' + o.id);
  }
  /* Temper on steps (src/core/temper-steps.js): a band's Temper kit pays for a rank on a piece of that band (21 section 2.2) */
  for (const id of TEMPER_KITS) if (id) push(m, id, 'pays for a Temper rank');
  /* an imbuement's part (src/data/imbue-rules.js): Artificing makes the imbuement from it (21 section 3.2) */
  for (const [id, made] of imbuePartUses()) push(m, id, 'makes ' + made.join(', ') + ' at the Artificing bench');
  /* a Trait carried to new gear costs parts of its home ground (src/data/carry-parts.js; hr_carry_parts) */
  for (const g of new Set(Object.values(TRAITS).map((r) => r.source))) for (const id of carryPartsOfGround(g)) push(m, id, 'pays to carry a Trait over');
  /* a job recipe's inputs (src/data/trades.js jobFaces): spent by its trade's job; a made imbuement goes onto a worn piece (hr_imbue_apply) */
  for (const j of jobFaces({ tools: true })) for (const id of j.inputs) push(m, id, j.trade + ' job input');
  /* a trade's tool (09-crafting 4.19): a start of that trade takes a made one when the last is worn out (1522-work-tools.sql) */
  for (const t of Object.keys(TRADES)) push(m, toolItemOf(t), 'worn out by ' + t);
  /* a fitting goes on a trade's tool and wears with the work (09-crafting 4.22, 1693-tool-fittings.sql) */
  for (const f of Object.keys(WORK_FITS)) push(m, fitItemOf(f), 'fitted to a trade tool');
  /* a workstation's tier takes goods besides gold (src/data/bench-goods.js; hr_bench_buy, 1676-bench-goods.sql) */
  for (const id of BENCH_GOODS) push(m, id, 'pays for a workstation tier');
  for (const id of Object.keys(IMBUE_RULES)) push(m, imbueItemOf(id), 'imbued onto a worn piece');
  addSet(m, seedIds(), 'planted');
  addSet(m, HEARTHFIND_ITEMS, 'a Hearthfind set piece');
  for (const id of VENDOR_TRASH) push(m, id, 'vendor trash');
  for (const id of Object.keys(ITEMS)) {
    const it = ITEMS[id] || {};
    if (EQUIP_TYPES[it.type] || it.slot) push(m, id, 'worn');
    if (Number(it.heals) > 0 || it.buff) push(m, id, 'eaten');
    if (Number(it.mana) > 0) push(m, id, 'drunk for mana on a hunt');
  }
  for (const id of Object.keys(CODED_USES)) push(m, id, CODED_USES[id].label);
  /* a training item is opened into its hero's training hours for its skill (hr_training_gear_open; the settle opens the next by itself) */
  for (const g of TRAINING_GEAR_ITEMS) push(m, g.id, 'opened into training hours');
  /* a Tower key is used at the Hearth Chest (hr_chest_open); the Cinders stoke it */
  for (const k of HEARTH_CHEST_KEYS) push(m, k.item, 'used at the Hearth Chest');
  push(m, CINDERS, 'stokes the Hearth Chest');
  /* an outfit's bundle is used once: its hero owns the outfit for good (hr_outfit_bundle_use, 2027-04-30-sweeps-coat.sql) */
  for (const o of CHEST_OUTFITS) push(m, o.item, 'used: the hero owns the outfit');
  /* Remains burn on the company flame (src/data/inner-flame.js REMAINS; the ones a scale ground drops are FLAME_FUEL, the server's
     hr_flame_fuel: the stoke rule in the settle, hr_flame_burn by hand; 21-flame-temper-imbue-loot.md section 1) */
  for (const id of REMAINS) push(m, id, 'burnt on the company flame (Remains)');
  /* a named fuel is burnt alone in the Great Hearth (src/data/hearth.js; hr_hearth_burn, 2027-01-31-inner-flame.sql) */
  for (const id of Object.keys(NAMED_FUELS)) push(m, id, 'burnt in the Great Hearth (a named fuel)');
  return m;
}

/** The Collection Log's denominator: every catalogued item a player can get. */
export function obtainableItemIds() {
  const src = itemSources();
  return new Set(Object.keys(ITEMS).filter((id) => src.has(id)));
}

/* ── SKILLS WHOSE CONSUMER IS AN ENGINE, NOT AN ITEM ────────────────────────
   A combat skill makes no item; its "consumer" is the engine that reads its
   level. Declared with the file that reads it, proven by the guard. */
export const ENGINE_SKILL_CONSUMERS = Object.freeze({
  melee:        Object.freeze({ label: 'melee hit chance and max hit (combat engine)', file: 'src/core/combat.js', needle: 'melee' }),
  /* the hero's Defense as the monster's to-hit reads it: the unit's def (src/core/member.js heroSnapshot; combat.js's twin, monsterCombatRolls, left with lane/retire-dawnsteel-lines) */
  defense:      Object.freeze({ label: 'damage taken (combat engine)', file: 'src/core/member.js', needle: 'levelsOf(state.skills).defense' }),
  ranged:       Object.freeze({ label: 'ranged accuracy and damage (combat engine)', file: 'src/core/combat.js', needle: 'ranged' }),
  magic:        Object.freeze({ label: 'magic accuracy and damage (combat engine)', file: 'src/core/combat.js', needle: 'magic' }),
  /* (Inner Flame left the list with its skill row and fuel runs: lane/cloud-retire-flame-skill 2026-12-05. The flame is the company's,
     src/data/inner-flame.js, and no hero's skill) */
});

/** skill -> [consumer labels]: who uses what the skill makes. */
export function skillConsumers() {
  const m = new Map();
  /* A skill that makes an item (a source labelled 'made by <skill>') is consumed by that item's uses, other than feeding the skill
     itself. None does today: the gathering and bench skills left SKILLS_DEF with the cut (a trade's consumers are its jobs' goods,
     tests/kit-recipes.mjs KR-SOURCE), and the last bench rows, the Hearth's fuel runs, left with the old Inner Flame skill. */
  const sources = itemSources(), uses = itemUses();
  for (const [id, labels] of sources) {
    for (const skill of Object.keys(SKILLS_DEF)) {
      if (!labels.includes('made by ' + skill)) continue;
      const u = (uses.get(id) || []).filter((l) => l.indexOf(skill + ' ') !== 0);
      if (u.length) push(m, skill, id + ' -> ' + u[0]);
    }
  }
  for (const s of Object.keys(ENGINE_SKILL_CONSUMERS)) push(m, s, ENGINE_SKILL_CONSUMERS[s].label);
  return m;
}

/** Every effect kind an item names that no engine reads. */
export function deadEffectKinds() {
  const out = [];
  for (const id of Object.keys(ITEMS)) {
    for (const k of (ITEMS[id] && ITEMS[id].effects) || []) {
      if (!(EFFECT_KINDS[k] && EFFECT_KINDS[k].live)) out.push(id + ':' + k);
    }
  }
  return out;
}
