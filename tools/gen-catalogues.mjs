#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-catalogues.mjs — the ONLY authoring path for Postgres catalogues
//
// WHY THIS EXISTS
//   Game data is authored exactly once, in src/data/*.js. JS consumers (the
//   browser and the Deno Edge Functions) import those files literally — zero
//   duplication. Postgres cannot import ESM, but it MUST know a handful of
//   facts to enforce rules the database is the only place to enforce:
//     • which item ids exist at all      → hr_apply refuses unknown ids
//     • which are `bop` (untradeable)    → market_list allowlist
//     • which equip slot an item fits    → hr_apply refuses illegal equips
//     • the reqSkill/reqLv of gear       → hr_apply re-checks the requirement
//     • which activity ids are real      → hr_apply refuses a fake activity
//   Those facts are GENERATED here, never hand-typed. hr_castle_items
//   (2026-08-08-clan-seat.sql:154) is the counter-example: hand-seeded "from
//   items.js" by comment only, with no guard. This codebase has already been
//   burned once by a data double-copy (src/main.js unifyObject header).
//
// USAGE
//   node tools/gen-catalogues.mjs            → (re)write the generated SQL
//   node tools/gen-catalogues.mjs --check    → exit 1 if the committed file
//                                              differs from a fresh generation
//
//   `--check` is a PREFLIGHT in tests/run-sql-tests.mjs and tests/run-smoke.mjs.
//   Drift fails the build. That is the whole point.
// ════════════════════════════════════════════════════════════════════════

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { basename, dirname } from 'node:path';
import { wholeViewOrRerun } from './pack/whole.mjs';
import { HELD, PENDING, OWN_BASES_SQL } from './lib/cut-places.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
/* DEMOLITION REGEN (2026-10-14): the catalogue is emitted into a NEW, LAST-registered
   file. 2026-08-11-catalogue.generated.sql stays as the replay chain's root, frozen at
   what production first applied; this file is a full delete+insert replace of the
   same tables, so applying it supersedes it. */
/* SEWER CONTENT (lane S1 merge, 2026-10-18): 2026-10-23-demolition-catalogue.generated.sql is
   APPLIED history; the six Sewer monsters, crown_shard / iron_bolts and their activities land in
   this forward file, the same full delete+insert replace. */
/* THE DRINKS (lane S2, 2026-10-18): 2026-10-24-sewer-catalogue.generated.sql is APPLIED history;
   the six mana drinks (hr_items) and their Cooking recipes (hr_activities) land in this forward
   file, the same full delete+insert replace. */
/* THE CORE REBUILD (2026-10-19, docs/design/CORE_MODEL.md): 2026-10-25-drinks-catalogue.generated.sql is
   APPLIED history; the skill list (Melee replaces Attack and Strength; no Hitpoints), the armour weight
   max HP and mana read (hr_items.armour_weight), the start kit's derived HP, the Level-scale monster XP and
   the food heals x12 land in this forward file, the same full delete+insert replace. */
/* THE PRACTICE KIT (lane b-hero-creation, 2026-10-20): 2026-10-27-core-catalogue.generated.sql is APPLIED
   history; the nine practice_* items and the start kit that grants them (every starter weapon set) land in
   this forward file, the same full delete+insert replace. */
/* THE IMBUEMENT SLOT (lane c-loot-loop, 2026-10-21): 2026-11-09-armour-class-catalogue.generated.sql is
   APPLIED history (sixteen armour rows gained their armour_weight; its self-check asserts no armour-slot
   armour row is weightless). The eleven imbuement items (src/data/imbuements.js) land in this forward file,
   which applies AFTER it and carries those weights: the same full delete+insert replace. */
/* MOSSLIGHT GLADE (lane c-ground-16-31, 2026-10-21): the glade's five imbuement items and Rook's Whistle (hr_items),
   and its five monsters' activities. THE v0.2.28 INTEGRATION collapsed the never-applied 11-08 and 11-12 files into
   ONE forward file after the APPLIED 11-09, carrying its armour weights: the same full delete+insert replace. */
/* THE START KIT'S PLOTS (v0.2.30 integration, designer 2026-10-22): 2026-11-18 is the v0.2.29 chain (history once
   applied); the kit's farm_plots 4 -> 2, the Camp's cap (homestead-tiers.js PROPERTY_TIERS[0].plots; catalogue-
   coherence C9), lands in this forward file: the same full delete+insert replace. */
/* COAL AT ANY LEVEL (lane c-work-fixes, 2026-10-22): 2026-11-09-armour-class-catalogue.generated.sql is APPLIED
   history; hr_activities.coal_rock opens at Mining 1 (Tyler 2026-10-14: first tiers, coal included, at any
   level). Same full delete+insert replace. */
/* THE STYLE LADDER (lane c-style-gear, designer 2026-10-22): 2026-11-23 is the v0.2.30 chain (history once applied);
   Iron Hatchets and the Oak Crossbow (hr_items), the fifteen made rungs' recipes (hr_activities artisan rows), the
   club ladder two-handed and three ladder values land in this forward file, after 2026-11-29: the same full replace. */
/* v0.2.31 integration: ONE forward file per generator after the newest APPLIED (2026-11-20): the kit's plots, coal at any level and the style ladder in one file. */
/* THE RUNE FAMILIES x TIERS (lane b-spell-content, Tyler 2026-10-23): 2026-11-22-loot-catalogue.generated.sql is APPLIED
   history; the family x tier runes (hr_items), their bind recipes (hr_activities) and the start kit without its Air Runes
   (hr_start_inventory) land in the spell release's forward file (below): the same full delete+insert replace. */
/* THE LOOT BANDS (lane b-loot-bands, Tyler 2026-10-23): 2026-11-22 is APPLIED history. No gear binds ("Nah no bound gear
   in this game"): the practice kit, the premium Oak Practice Blade, the dungeon signature weapons and the boss-forge
   bodies turn tradeable (hr_items.tradeable; the Hearthfind trophies stay bound), and Grayjaw's Ruff joins hr_items.
   ONE forward file, the same full delete+insert replace, applied before 2026-12-20-hunt-sessions-catalogue (APPLIED with
   v0.2.37: history now, never regenerated). */
/* THE SHIELDS (lane b-spell-roles, Tyler 2026-10-23): the five shields (hr_items, hr_item_slots: shield), their three
   Smithing recipes (hr_activities artisan rows) and every bow two-handed (hr_items.two_handed: a bow carries no shield).
   THE SPELL RELEASE (v0.2.39 integration): ONE forward file ON TOP of the APPLIED 2026-12-20-loot-catalogue, carrying the
   rune families and the shields (the staged 12-22 and 12-24 files collapsed into it, never applied): the same full replace,
   FIRST of the release's files (2027-01-13-rune-ladder-cut.sql and the hunt-sessions catalogue read its items). */
/* GEAR BY LEVEL (lane b-gear-by-level, Tyler 2026-10-24: "I think all gear should just be hero level"; "Supplies/runes
   stick to skill level"): 2027-01-13-items-catalogue.generated.sql is APPLIED history (v0.2.42), never regenerated.
   Every equipment row's hr_items.req_skill turns 'level' (gear-tiers.js LEVEL_REQ) at its tier's Level; ammo, runes,
   food and drink keep their skill. ONE forward file, the same full delete+insert replace, applied AFTER
   2027-01-14-gear-by-level.sql (hr_apply reads 'level' as the hero's Level only once that file has landed). */
/* THE REGROW LIMIT (lane a-regrow-harvest, 2026-10-26): 2027-01-14-items-catalogue.generated.sql is APPLIED history.
   Every full replace since 2026-08-22 re-inserted hr_crops WITHOUT regrow_limit, so tomato and emberfruit ended at 0
   (= no limit) on the chain and live, against src/core/farm.js REGROW_LIMITS. The hr_crops rows now carry it (this
   generator refuses a regrowing crop without a finite limit) and the emitted self-check asserts the landed limits and
   plays one vine to its wither. ONE forward file, the same full delete+insert replace. */
/* INNER FLAME (lane b-inner-flame, Tyler 2026-10-25: the Great Hearth replaces Prayer): 2027-01-27-items-catalogue.generated.sql
   is APPLIED history. The skill row prayer -> inner_flame (hr_skills), the bench's rows bury_* -> fuel_<item> with the family
   fuels' rungs (hr_activities), and the eight fuels (hr_items) land in ONE forward file, the same full delete+insert replace,
   applied before 2027-01-31-inner-flame.sql (which renames the players' rows onto it). */
/* THE FIRST-HOUR RUNG (lane b-first-hour, designer 2026-10-28): 2027-01-31-items-catalogue.generated.sql is APPLIED history.
   The Graypelt Cloak (hr_items, hr_item_slots: cape) and its Crafting recipe stitch_graypelt_cloak (hr_activities) land in
   ONE forward file, the same full delete+insert replace. */
/* WICKSTEAD (lane b-greenhaven-6, designer 2026-10-28): 2027-02-05-first-hour-items-catalogue.generated.sql is APPLIED history.
   The staged farm ground's four imbuement items (hr_items) land in ONE forward file, the same full delete+insert replace. */
/* THE UNSOURCED ITEMS (lane b-unsourced-items, designer 2026-10-28): 2027-02-06-wickstead-items-catalogue is APPLIED history; the four
   made tier-1 gloves and sashes (hr_activities artisan rows) land in ONE forward file, the same full delete+insert replace. */
/* THE CRAFT WAGE (lane/c-craft-economy, designer 2026-11-01): 2027-02-08-unsourced-items-catalogue is APPLIED history; the gathered and
   refined goods' book values (hr_items.value, read by the market's ceiling) land in ONE forward file, the same full delete+insert replace. */
/* KLAPPA'S CLUB (lane/c-klappa-club, designer 2026-11-03): 2027-02-21-rulings-items-catalogue is APPLIED history; the club's hr_items row, its Smithing recipe in hr_activities, ONE forward file, the same full delete+insert replace. */
/* THE GLADE'S RUNG (lane/c-pre-wipe, designer 2026-11-04): 2027-02-23-klappa-items-catalogue is APPLIED history; the Houndskin Cloak's Level and its Crafting recipe in hr_activities, ONE forward file, the same full delete+insert replace. */
/* TEMPERING'S MATERIAL (lane/c-temper-craft, designer 2026-11-05): 2027-02-25-houndskin-items-catalogue is APPLIED history; the salts' hr_items rows and their Smithing recipes in hr_activities land in ONE forward file, the same full delete+insert replace. */
/* THE RUNE LADDER (lane/c-rune-ladder, Tyler 2026-11-05): 2027-02-28-temper-craft-items-catalogue is the file before this one and this one carries it; the deeper runes' book values (hr_items.value, read by the market's ceiling) land in ONE forward file, the same full delete+insert replace. */
/* CRAFTED JEWELRY (lane/c-jewelry-sample, Tyler 2026-11-05): 2027-03-08-rune-ladder-items-catalogue is APPLIED history; the Banded Signet's Fine and Hallmarked rows, the Road Carnelian (hr_items) and the two rolled Crafting jobs (hr_activities) land in ONE forward file, the same full delete+insert replace. */
/* ONE FORMULA FOR EVERY HUNT (lane/b-ground-formula, Tyler 2026-11-07): 2027-03-14-jewelry-items-catalogue is APPLIED history; the open grounds' monsters' max HP (hr_activities combat rows) land in ONE forward file, the same full delete+insert replace. */
/* TIER 4'S MADE RUNGS (lane/b-phase0-tier4, designer 2026-11-08): 2027-03-20-ground-formula-items-catalogue is APPLIED history; the Mithril Hatchets' and Maple Crossbow's hr_items rows and their Smithing and Crafting recipes in hr_activities land in ONE forward file, the same full delete+insert replace. */
/* PLAIN GEAR NAMES (lane/c-plain-gear-names, Tyler 2026-11-11): 2027-03-27-phase0-tier4-items-catalogue is APPLIED history; hr_items.name takes the plain names (23 rows: Coif -> Hood, Vambraces -> Bracers, Torc -> Necklace, Greaves -> Leg Plates, Hackle -> Neck Fur, Whelp -> Pup) in ONE forward file, the same full delete+insert replace, ids unchanged. The emitted self-check pins every landed name to the source by digest. */
/* SMALL CALLS (lane/d-small-calls, designer 2026-11-11): 2027-04-11-plain-gear-names-items-catalogue is APPLIED history; Cook Wolf Meat opens at Cooking 1 (hr_activities artisan:cook_wolf_meat req_lv 5 -> 1) and the Frost Jarl's necklace reads Jarl's Collar (hr_items jarls_rimetorc name) in ONE forward file, the same full delete+insert replace, ids unchanged. The emitted self-check pins both rows from the source, beside the names digest. */
/* THE BROOK BEAR, A HEAVY (lane/d-solo-fifteen, designer 2026-11-12, Tyler's open question 3; the Meadowbrook's bruiser reads as a slow heavy): 2027-04-12-small-calls-items-catalogue
   is APPLIED history; the bear's max HP (hr_activities combat:brook_bear, 69 -> 51, the formula's heavy row: src/data/balance-sheet.js roster and monsters.js) lands in
   ONE forward file, the same full delete+insert replace. */
/* THE BARROW DATA AND TIER 7'S NAMES (lane/d-barrow-data, designer 2026-11-13; lane/b-barrow-integrate 2026-11-14): 2027-04-14-brook-bear-heavy-items-catalogue
   is APPLIED history. Eight new weapons (hr_items, hr_item_slots: Rune, Emberforged and Dawnsteel Hatchets, Yew, Runewood and Duskwood Crossbows, the
   Duskwood Wand and Codex), and tier 7 leather and cloth RENAMED, ids and names (Tyler 2026-11-14: Dawnhide and Duskweave, voidhide_ -> dawnhide_, voidweave_ ->
   duskweave_; the designer's 11-10 Slakehide and Shroudweave never applied; twelve rows of each table; no hero can hold one, no ground or recipe a player reaches gives it), in ONE forward file, the same full
   delete+insert replace. Staged, never applied before this rename joined it. */
/* THE TRAINING ITEMS (lane/c-training-gear, Tyler 2026-11-14; src/data/training.js TRAINING_GEAR): 2027-04-17-barrow-data-items-catalogue is
   APPLIED history. Sixteen new hr_items rows: a Training Sword, Bow, Wand and Shield in 12 and 24 hours, each the Arms Master's tradable
   row (book value its price / 100) and the Crowns store's bound copy (`_bound`, tradeable false, value 0: every trade surface refuses it),
   in ONE forward file, the same full delete+insert replace. No other row moves. */
/* THE TRAINING ITEMS' SIZES (lane/c-training-gear-arm, the Coordinator 2026-11-16: the 12 h and 24 h items read alike in the bag, Storage
   and the market): 2027-04-23-training-gear-items-catalogue is APPLIED history. hr_items.name of the sixteen training rows takes its size,
   "Training Sword (12 h)" (src/data/training.js trainingGearName), in ONE forward file, the same full delete+insert replace, ids, values
   and tradeability unchanged. The emitted self-check pins every landed name to the source by digest. */
/* BOSS CALL DROPS (lane/d-boss-call-drops, designer 2026-11-14; Tyler 2026-11-14: a called boss's win drops his table plus one call-only piece):
   2027-04-23-training-gear-items-catalogue is the file before this one and this one carries it whole; the two call-only pieces (hr_items, hr_item_slots: the Kingstooth, a weapon, and the
   Cauldron Lid, a shield; src/data/boss-calls.js CALL_ITEMS) land in ONE forward file, the same full delete+insert replace. No hero holds one until
   lane C's call-drops migration lets a felled window carry them. */
/* ...AND KRELL'S HOLD AS RE-SHIPPED (lane/c-krell-uniques: 2027-04-25-pack-krells_hold-2, Krell's two unique pieces). The applied training-gear whole files fold the
   pack as its first file shipped it; the re-ship applies BEFORE this file (tests/schema-apply-order.json), so this file folds it as re-shipped
   (tools/pack/whole.mjs). The 2027-04-26-krell-reship pair lane/d-audit-f22 staged for that alone was collapsed into this one when the lanes met
   (one generator vouches for one file). */
/* ONE FORWARD FILE FOR v0.2.135 (set/v0.2.135, 2026-11-17; the Coordinator 2026-11-16: regenerate ONCE on the assembled set and drop the per-lane
   files): the three notes above met on one set, so 2027-04-30-training-gear-names-items-catalogue and 2027-04-23-boss-call-drops-items-catalogue
   (both STAGED, never applied) are collapsed into this one file, which carries the training names, the two call-only pieces and Krell's re-shipped
   pack. ORDER: after 2027-04-25-pack-krells_hold-2.generated.sql; before the v0.2.135 hunt-sessions file and 2027-04-30-training-gear-arm.sql. */
/* THE BURNING TOWER'S CHEST (lane/c-tower-chest, Tyler 2026-11-14; src/data/chests.js): 2027-04-23-training-gear-items-catalogue is the file
   before this one (STAGED with lane/c-training-gear) and this one carries it. Five new hr_items rows, the four Tower keys and the Tower Cinders
   (bound, value 0: every trade surface refuses them), and the Cinders' Inner Flame rung (hr_activities artisan:fuel_tower_cinders, src/data/
   hearth.js HEARTH_FUELS), in ONE forward file, the same full delete+insert replace. No other row moves. */
/* THE BURNING TOWER'S CHEST ON THE v0.2.135 SET (lane/c-tower-all, backend-architect, 2026-11-17; the Coordinator: one generator, ONE forward file regenerated
   on the assembled branch): 2027-05-01-v0135-items-catalogue is the file before this one and this one carries it whole. It collapses
   2027-04-27-tower-chest-items-catalogue (STAGED, never applied, now deleted): the four Tower keys and the Tower Cinders (bound, value 0), the
   Cinders' Inner Flame rung (hr_activities artisan:fuel_tower_cinders), the Hearth Chest's 28 weapons and the Key Warden's bundle
   (sweeps_coat_bundle, tradeable, book value 20,000). ORDER: the FIRST Tower file, after every v0.2.135 file; before the Tower's hunt-sessions
   file (its weapons and the bundle's bid read these rows). */
/* DROP HOMES (lane/d-drop-homes, designer 2026-11-18; Tyler 2026-11-18, answering the itemization audit: armor, weapons and shields drop, a bench
   makes none, and a smith only reforges a named shield): 2027-05-02-tower-items-catalogue (applied with v0.2.135) is the file before this one and this
   one carries it whole. The 24 armor, weapon and plain-shield recipes leave hr_activities (artisan rows: the tier-2 weapons, the tier-1 and tier-2 cloth,
   the first gloves and sashes, the tier-4 hatchets and crossbow, the Ironbound, Coppercap and Mithril-Faced shields); Klappa's Club and the Steelgrate
   stay. One hr_items row is renamed (klappas_club: Klappa's Klub, Tyler 2026-11-18), its id unchanged. ORDER: after everything applied with v0.2.138; before the drop-homes bench-inputs, bench-tax and hunt-sessions files. */
/* THE UNMARKED CATACOMBS' DESCENT (lane/c-catacombs, backend-architect, 2026-11-18; Tyler 2026-11-16): 2027-05-06-drop-homes-items-catalogue (applied with
   v0.2.139) is the file before this one and this one carries it whole. Twenty new hr_items rows: the eight Catacomb keys (Waterlogged and Bone, by
   metal; bound, value 0: every trade surface refuses them, src/data/chests.js CATACOMB_KEYS) and the twelve Catacomb armor pieces that ship now
   (Bronze and Silver, src/data/catacomb-armor.js CATACOMB_ARMOR_SHIPPED: tradeable, each its twin's book value), plus the Hearth Cinders' line. No
   other row moves. ORDER: the FIRST descent file, after 2027-05-07-open-halls-words-live-events-catalogue.generated.sql; before the descent's
   hunt-sessions file (the armor's bids read these rows) and its chest catalogue (every key and piece is checked against hr_items). */
/* THE JEWELRY SAMPLE (lane/d-jewelry-sample, systems-engineer 2026-11-18; itemization plan phase 2; Tyler 2026-11-18: all jewelry is Smithing): it carries
   2027-05-06-drop-homes-items-catalogue (APPLIED with v0.2.139) whole. hr_items gains the Seam Jasper, the Seam Jasper Band and its six grades and the Fang
   Studs' three grades; the Warband Bulwark is re-cut to the cape ladder (worn from 30). hr_activities: the Banded Signet's two jobs move to Smithing, and the
   Seam Jasper Band's two, the Fang Studs' two, the Wolfbone Necklace's (Smithing) and the Warband Bulwark's (Crafting) are new. ORDER: after the four
   drop-homes files and everything applied with v0.2.139 (2027-05-07-open-halls-words-live-events-catalogue last); before this lane's bench-inputs, bench-tax, hunt-sessions, alpha and jewelry files. */
/* THE JEWELRY SAMPLE, ON THE CATACOMBS (set/v0.2.140): 2027-05-08-catacombs-items-catalogue (STAGED on the set, applied first) is the file before this one and
   this one carries it whole, the descent's keys and armor included; the sample's rows below are the only difference. */
/* THE CATACOMBS' GOLD AND PLATINUM ARMOR (lane/d-catacomb-gold-platinum, systems-engineer 2026-11-18): 2027-05-09-jewelry-sample-items-catalogue
   (applied with v0.2.140) is the file before this one and this one carries it whole. Twelve new hr_items rows: the Gold and Platinum Catacomb
   pieces (src/data/catacomb-armor.js CATACOMB_ARMOR_NOW: all four metals; tradeable, each its twin's book value). No other row moves. ORDER:
   after everything applied with v0.2.140; before this lane's hunt-sessions file (the pieces' bids), its chest catalogue (every piece is
   checked against hr_items) and its tally file. */
/* THE JEWEL GUARANTEES (lane/d-jewelry-2b, rescued from lane/c-crafted-jewelry, 2026-11-18; Tyler 2026-11-14 "with some items that can guarantee some
   things"): 2027-05-12-catacomb-gold-platinum-items-catalogue (STAGED on set/v0.2.141, applied first) is the file before this one and this one carries it whole, the Gold and Platinum Catacomb armor included. hr_activities
   gains the three guarantee jobs on the Banded Signet's Smithing bench (a Crown Shard, the Rat King's Crown, both), dark behind jewel_guarantees
   (hr-accrue set_activity asks the switch); no hr_items row moves. ORDER: after the four 05-12 files and 2027-05-15-analyzer-cover-coins; before this lane's bench-inputs file
   and 2027-05-16-jewel-guarantees.sql. It replaces lane/c-crafted-jewelry's 2027-04-24 files, which were never merged or applied. */
/* THE COOKBOOK CUT (lane/d-kingsgrate-rivets, 2026-11-18; the designer: patterns teach worn recipes, per hero): 2027-05-16-jewel-guarantees-items-catalogue (STAGED,
   applied first) is the file before this one and this one carries it whole. hr_items loses the three cookbook scrolls and their three feasts
   (Hunter's Feast, Dragon Stew, Lich Soul Soup); hr_activities loses their three Cooking recipes; hr_feast_foods follows. ORDER: after the three
   2027-05-16 files; before this lane's bench-inputs, bench-tax, hunt-sessions and unlocks files. */
/* MONSTERS A LITTLE HARDER (lane/d-harder-monsters, 2026-11-19; Tyler: "raise HP and damage done by all monsters in the game slightly"): 2027-05-22-cookbook-cut-items-catalogue
   (STAGED, applied first) is the file before this one and this one carries it whole. Only hr_activities moves: each combat activity's max_hp is its monster's
   row, x1.1 on the formula's HP line (src/data/balance-sheet.js STAT_FORMULA). ORDER: after every 2027-05-22 file. */
/* THE APPROVED CUTS (lane/c-approved-cuts, backend-architect 2026-11-20; Tyler's rulings 22-10, 24-5, 27-7, build plan L10):
   2027-06-05-harder-monsters-items-catalogue (APPLIED) is the file before this one and this one carries it whole. hr_items loses the
   Hearth Token (the bond) and the three boss-forged body pieces (src/data/boss-forge.js, cut with the old dungeons); hr_item_slots
   loses the three pieces' body rows; hr_start_kit is upserted without hearth_tokens (1032-approved-cuts.sql drops that column) and
   the grant-source check no longer reads the dropped hr_dungeon_loot / hr_qm_offers. ORDER: after 1032-approved-cuts.sql (the
   column and the two tables are gone first) and after 1028-spell-rule-hunt-sessions-catalogue (the Shop's bids on the four leave there, as in 1012 and 1021). */
/* THE NAMED PIECES CUT (lane/named-pieces, game designer 2026-11-23; docs/design/redesign/28-named-pieces.md): 1033-approved-cuts-items-catalogue
   (STAGED) is the file before this one and this one carries it whole. hr_items loses the 29 cut named pieces (sourceless, or dropped only on
   grounds that never opened; no player can hold one) and two rows are renamed (Spidersilk Cape, Banishing Censer); hr_item_slots loses their
   slot rows. ORDER: after 1033 and every staged file that reads hr_items. */
/* THE BENCH CUT (lane/bench-cut-assembled, 2026-11-29; 09-crafting.md 4.17): 1065-named-pieces-items-catalogue (STAGED, frozen at the
   server half's bytes) is the file before this one and this one carries it whole. hr_items loses the cut's gathered goods, cooked foods,
   feasts and trade tools (no row added), hr_activities the cut trades' rows, hr_skills the cut skills. Its grant-source check reads the kill
   bounds, which lose the cut's drops only at 1069-gear-phase-b-hunt-sessions-catalogue, and 1069 needs 1065's pieces first: so the cut is a
   forward file AFTER 1069, never 1065 re-rendered. ORDER: after 1069, 1079 and 1082 (hr_item_buffs without the cut foods). */
/* THE OLD INNER FLAME SKILL RETIRES (lane/cloud-retire-flame-skill, 2026-12-05; 09-crafting.md 4.13 row 3, 4.17): 1085 is APPLIED
   history and this file carries it whole. hr_skills loses `inner_flame`, hr_activities the Great Hearth's `fuel_*` runs (the last artisan
   rows). ORDER: after 1162-retire-flame-skill.sql, which deletes every player_skills row of the skill and idles every pointer on a run. */
/* THE CUT'S PENDING GOODS (lane/cut-sweep-pending, backend-architect, 2026-12-09; 13-security-list.md S-92): 1164 is APPLIED history and
   this file carries it whole. No catalogue row moves. A cut item's good also waits where 1085's seven places do not look (a carry and a
   piece on their way into a hunt, a held tally task's frozen material, an open town job's goods and inputs, the key ring, a Trait piece's
   base); the pending-goods block (pendingGoodsBlock, from tools/lib/cut-places.mjs) clears each, journalled, before the held-goods block,
   and its §4 and the post-replace verify prove none is left. ORDER: after every applied file; nothing reads it. */
/* THE RAT KING'S SLIVER (lane/ff-round3, systems-engineer, 2026-12-11; fast-forward playtest round 3, pass H P3): 1196 is APPLIED history and
   this file carries it whole. One row moves: hr_items.crown_shard is named "Grate-Iron Sliver" (a "Crown Shard" would read as a piece of the
   paid Crowns, 10-premium.md); its id, value and every other row stay. ORDER: after every applied file; nothing reads a name. */
/* WICKSTEAD FROM TEN (claude/project-thread-2wizpg, one kind of hunt, 2026-12-12): 1204 is APPLIED history and this file carries it whole.
   Wickstead's five monster rows move, re-written for its Level 10 floor. ORDER: after every applied file. */
/* GEAR CUTS (thread "Add real sell-or-use loot choices", 2026-12-13; docs/design/redesign/30-gear-cuts.md): 1223 is APPLIED history and this
   file carries it whole. 436 rows are added, each plain piece's cuts (src/data/gear-cuts.js: Reinforced and Fitted armor, True and Heavy
   weapons), its base's item Level, price and slot with two numbers traded; no row moves. ORDER: before the edge that lands them.
   S-110 (security GO-WITH-CHANGES): the new table hr_item_cuts (cut id -> base id, server-only) lets the settle bound a base and its cuts
   as one family (the forward file after the five gear-cuts files restates the bounds that read it). */
/* NO DOGS AS ENEMIES (lane/v0312-grounds-design, 2026-12-15; the owner: wolves are fine, no domestic dogs): 1244 is APPLIED history and
   this file carries it whole. Two live names move, ids kept: the Pyre Field's lurcher shows as Ash Wolf and its kennel_tag as Brass Tag.
   ORDER: after every applied file; nothing reads a name. */
/* 1370-banded-weapons (lane/playtest-loop, 2026-12-20; src/data/banded-weapons.js): 1260 is APPLIED history and this forward file carries it
   whole. Seven rows are added, the banded weapons between Iron and Steel; no row moves. ORDER: first of the five banded files. */
/* 1393-banded-armor-items-catalogue (lane/playtest-loop, 2026-12-20; src/data/banded-armor.js): 1370 is staged before it and this forward file carries it
   whole. The eighteen banded armor pieces are added; no row moves. */
/* 1400-hunt-drops (lane/hunt-drops, 2026-12-20; src/data/gear-cuts.js): 1370 is the file before this one and this one carries it whole. Every
   plain piece with cuts gains a Fine row (3 item Levels up, 1.5 times its base's price), and the cuts' numbers move with GEAR_CUTS. */
/* 1430-junk-cut-items-catalogue (lane/hunt-drops-2) and 1435-ground-caches-items-catalogue (lane/hunt-drops-3, 2026-12-20): the meats and early
   imbuements, then the 20 ground caches, each carrying the file before it whole. */
/* 1458-practice-sell-items-catalogue (lane/practice-sell-1gp, 2026-12-20; Tyler: "allow players to sell the practice items for 1 gp each"; was 1390, renumbered on lane/v0336): 1435 is staged
   before it and this forward file carries it whole. Eleven rows move, value 0 -> 1: the practice kit's nine, the Practice Wraps and the Oak
   Practice Blade. ORDER: after 1435 and 1457; before 1461 (the bids). EDGE: before the engine. */
/* 1520-work-tools-items-catalogue (09-crafting 4.19, 2026-12-22): 1458 is APPLIED history and this forward file carries it whole. Ten rows are
   added, the nine trade tools and their haft; no row moves. No player can hold one until hr_flags work_benches is lit. ORDER: before 1521. */
/* 1592-journeyman-items-catalogue (claude/project-thread-bgsjq3, 2026-12-22; src/data/journeyman-pieces.js): 1520 is STAGED before it and this forward file carries it
   whole. Five rows are added, the Level 15 rings and earrings; no row moves. ORDER: first of the four journeyman files. */
/* THE EARLY GROUND LEVELS (owner 2026-12-22): 1592-journeyman-items-catalogue.generated.sql is history; the item catalogue whole: the Barn Spider's and Orchard Boar's kill XP, whose Levels rise with Wickstead's. */
/* 1665-two-handed-items-catalogue (claude/project-thread-zgagy4, 2026-12-23): 1632 is STAGED before it and this forward file carries it whole.
   Four rows move, two_handed false -> true: Lazlo's Maul, the Heartgarnet Maul, the Rat Stick and the Banishing Censer. ORDER: after every
   earlier items catalogue. EDGE: with the engine, whose item rows carry the same four (either first: no hero owns one). */
/* 1690-tool-fittings-items-catalogue (09-crafting 4.22, 2026-12-23): 1665 is STAGED before it and this forward file carries it whole. Three rows are
   added, the fittings of a trade's tool; no row moves. No player can hold one until hr_flags work_benches is lit. ORDER: before 1691 and 1692. */
/* 2550-cape-name-items-catalogue (claude/project-thread-phue9h, 2026-12-24): 1950 is APPLIED history and this forward file carries it whole. One row
   moves, its name only: hr_items.warband_bulwark reads Warband Cloak (it is a cape, and a bulwark is a shield). ORDER: after every applied file. */
/* 2621-crossbow-two-hands-items-catalogue (claude/project-thread-b3aj5x, 2026-12-23): 1950-crossbow-bolts-items-catalogue and 2550-cape-name-items-catalogue are before it and this forward file carries both whole. The
   crossbows' two_handed turns true and the new weapons' items are added. ORDER: after 2620-crossbow-shield-off, which takes a worn shield off beside one. EDGE: with the engine. */
/* 2750-imbuements-items-catalogue (feat/imbuements-first-nine, 2026-12-24; owner 2026-12-24, the first nine imbuements): 2621 is staged before it and this forward file carries it
   whole. The 25 made imbuements are added; the ten retired stay, at their value. ORDER: before 2751 to 2755. */
/* 2780-clan-boss-items-catalogue (owner 2026-12-24, src/data/clan-boss.js): 2750 is STAGED before it and this forward file carries it whole. The Clan Boss's
   two rows join hr_activities and no other row moves: he ships after the weapons do, so 2750 stays without him. */
/* 2930-banded-kinds-items-catalogue (claude/project-thread-pff25g, 2026-12-25; src/data/banded-weapons.js): 2808 is staged before it and this forward file carries it
   whole. The Banded Scythe, Javelin and Grimoire are added; no row moves. ORDER: before 2931 to 2934. EDGE: after the engine that plays them. */
/* 3120-first-adventure-items-catalogue (The First Adventure, 2026-12-25): 2930 is history by then and this forward file carries it whole. */
/* 3311-masterwork-items-catalogue (2026-12-27): 3120 is history and this forward file carries it whole, with the five Masterwork pieces. */
/* 3362-master-items-catalogue (claude/project-thread-jirztm, 2026-12-27; src/data/master-pieces.js): 3311 is staged before it and this forward file carries it whole. Five rows are
   added, the Level 30 rings and earrings; no row moves. ORDER: first of the four, 3362 to 3365. EDGE: before the engine. */
/* 3560-spirit-blades-items-catalogue (claude/project-thread-19prx3, 2026-12-27; src/data/spirit-blades.js): 3362-master-items-catalogue is staged before it and this forward file carries it whole,
   with Spirit Blades and the sword used alone archived. */
/* SINCE 2026-12-31 THE WHOLE LIST IS supabase/current/lists/items.sql and no migration carries it whole: after this generator ran, node tools/changed-rows.mjs --new <slug> items
   writes the migration of the rows that changed. The files named above are history. (The name is read from supabase/migrations.) */
const OUT_NAME = '../current/lists/items.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
/* THE SECOND GENERATED FILE (2026-09-13). hr_item_buffs is emitted as its own
   migration rather than into OUT above, and that is a deliberate operational
   call: OUT is the FOURTH file in tests/schema-apply-order.json and is already
   APPLIED to production, so folding a new table into it would make every future
   catalogue regeneration a re-apply of the chain's root. A new table arriving in
   a new, LAST-registered file is additive for an operator and for the replay.
   Both files are covered by the same `--check`. */
const OUT_ITEM_BUFFS = join(ROOT, 'supabase', 'migrations',
  /* THE COOKBOOK CUT (lane/d-kingsgrate-rivets, 2026-11-18): 2026-09-13 is APPLIED history; the three cut feasts' buff rows leave, ONE forward file, the same wholesale replace. */
  /* THE BENCH CUT (lane/bench-cut-assembled, 2026-11-29; 09 4.17): 2027-05-22 is APPLIED history; the cut's cooked foods, pies and feasts' buff rows
     leave, ONE forward file, the same wholesale replace, BEFORE their items leave hr_items (1085, OUT) so no buff row ever names a missing item. */
  /* 3310: 1082 is APPLIED history; the two gather_speed rows leave (no town job reads a meal, 2026-12-25), ONE forward file, the same wholesale replace. */
  /* 3327: 3310 is history too; the seven cooked fish lose their long buff (a crafted meal's own effect replaced it), ONE forward file, the same wholesale replace. */
  '3577-fish-buffs-item-buffs-catalogue.generated.sql');
/* THE THIRD GENERATED FILE (2026-09-13, buffs step 3). hr_room_perks is the
   ROOM RUNG -> PERK payload, the same table src/data/perks.js holds for the two
   JS runtimes, so hr_apply can price the Cellar's buffDuration under the
   character lock without a second hand-typed copy of a balance ladder. Same
   operational reason as OUT_ITEM_BUFFS for being its own LAST-registered file
   rather than folded into OUT (which is already applied and is the chain's
   fourth file). Covered by the same `--check`. */
/* DEMOLITION REGEN (2026-10-14, Master Design Reference §9): the room-perk
   catalogue is re-emitted into a NEW, LAST-registered file; the 2026-09-13 file
   stays in the chain. */
/* ROOM PURPOSE REGEN (2026-10-22 game-designer ruling): the Library's runeSpeed,
   the Garden's farmPlots and the Trophy Room's trophyMounts; again a NEW,
   LAST-registered file, the applied 2026-10-23 one stays in the chain. */
/* INNER FLAME (lane b-inner-flame, 2026-10-27): 2026-11-30 is APPLIED history; the Shrine's key prayerSpeed -> flameSpeed. */
const OUT_ROOM_PERKS = join(ROOT, 'supabase', 'migrations',
  '2027-01-31-room-perks-catalogue.generated.sql');

const imp = (rel) => import(pathToFileURL(join(ROOT, rel)).href);

// ── 1. Read the single source of truth ───────────────────────────────────
const { ITEMS } = await imp('src/data/items.js');
const { SKILLS_DEF } = await imp('src/data/skills.js');
const { CROPS, EQUIP_SLOTS } = await imp('src/data/gathering.js');
const { ARMOUR_SLOTS } = await imp('src/data/core-model.js');
// b338 — what a brand new character owns. See src/data/start-kit.js for why
// this is data rather than a literal inside hr_create_character().
const { START_CURRENCY, START_SKILL_XP, START_INVENTORY, START_EQUIPMENT }
  = await imp('src/data/start-kit.js');

// ── 2. Derive the rows ───────────────────────────────────────────────────
// The `slot` an item authors ('ring') is not always an equip slot the player
// has ('ring1'/'ring2'). Expansion happens in JS, next to the data — never as a
// special case inside PL/pgSQL, which is how the two copies would start to
// disagree. b366 MOVED the table itself into src/data/gathering.js beside
// EQUIP_SLOTS, because the equip intent became a SECOND consumer of it and a
// generator-private copy would have been re-typed into the Edge Function.

/* The three F2 tables are derived in tools/catalogue-rows.mjs so that
   tests/catalogue-literal-drift.mjs can import the SAME derivation instead of
   re-typing it. This file is a script (importing it WRITES the migrations), so
   the derivation had to move out for a guard to reuse it. Pure move: --check
   is the byte-for-byte proof. */
const { deriveCatalogueRows } = await import('./catalogue-rows.mjs');
const { itemIds, items, itemSlots, activities } = await deriveCatalogueRows();

/* THE CUTS' BASES (S-110, security GO-WITH-CHANGES 2026-12-13; 30-gear-cuts.md): hr_item_cuts, one row a cut of a piece hr_items holds
   (src/data/gear-cuts.js CUT_OF), so the settle bounds a drop row's base AND its cuts as ONE family at the base's per-kill count
   (hr_hunt_kill_bounds names base ids only). A cut whose base or own row is not in the catalogue fails generation, not the apply. */
const { CUT_OF } = await imp('src/data/gear-cuts.js');
const itemCuts = Object.keys(CUT_OF).filter((id) => itemIds.includes(id))
  .sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)).map((id) => ({ cut_id: id, base_id: CUT_OF[id].base }));
for (const r of itemCuts) if (!itemIds.includes(r.base_id)) throw new Error(`item-cuts: cut ${r.cut_id} lands in hr_items but its base ${r.base_id} does not`);
if (!itemCuts.length) throw new Error('item-cuts: no cut of src/data/gear-cuts.js lands in hr_items: hr_item_cuts would be seeded EMPTY');
const ITEM_CUTS_MD5 = createHash('md5').update(itemCuts.map((r) => r.cut_id + '=' + r.base_id).join('\n')).digest('hex');

/* The landed names' digest (the self-check's), in the same order Postgres reads them: item_id under the C collation. */
/* The kept list of 1085's held-goods block, pinned to the hr_items this file lands (ids sorted as collate "C", comma-joined). */
const KEEP_MD5 = createHash('md5').update([...items].map((r) => r.item_id).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)).join(',')).digest('hex');
const ITEM_NAMES_MD5 = createHash('md5').update([...items].sort((x, y) => (x.item_id < y.item_id ? -1 : x.item_id > y.item_id ? 1 : 0)).map((r) => r.item_id + '=' + r.name).join('\n')).digest('hex');

/* The two-handed weapons this file lands, the self-check's (handsVerify), sorted as collate "C". */
const TWO_HANDED = [...items].filter((r) => r.two_handed).map((r) => r.item_id).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
if (!TWO_HANDED.length) throw new Error('two-handed: no weapon of the catalogue is two-handed: hr_apply would let a shield on beside a bow');
const TWO_HANDED_MD5 = createHash('md5').update(TWO_HANDED.join(',')).digest('hex');

const equipSlots = EQUIP_SLOTS.map((s, i) => ({ equip_slot: s, ord: i }));

/* GEAR IS WORN BY LEVEL (Tyler 2026-10-24, gear-tiers.js LEVEL_REQ). FAIL GENERATION, not the migration: an equipment
   row (any slot but the ammo slot) naming a skill or nothing, a supply naming the Level, or a Level gate with no level.
   The emitted self-check re-asserts the first two on the rows that land. */
const { LEVEL_REQ } = await imp('src/data/gear-tiers.js');
{
  const gearDie = (msg) => { console.error(`gear-by-level: ${msg}`); process.exit(1); };
  const worn = new Set(itemSlots.filter((p) => p.equip_slot !== 'ammo').map((p) => p.item_id));
  for (const r of items) {
    if (worn.has(r.item_id) && r.req_skill !== LEVEL_REQ) gearDie(`${r.item_id} is worn in an equip slot but names ${JSON.stringify(r.req_skill)}, not the hero's Level`);
    if (!worn.has(r.item_id) && r.req_skill === LEVEL_REQ) gearDie(`${r.item_id} is no equipment but names the hero's Level (a supply keeps its skill)`);
    if (r.req_skill === LEVEL_REQ && !(Number.isInteger(r.req_lv) && r.req_lv >= 1)) gearDie(`${r.item_id} names the hero's Level with req_lv ${r.req_lv}`);
  }
}

const skills = Object.keys(SKILLS_DEF).sort().map((id) => ({
  skill_id: id, name: String(SKILLS_DEF[id].name ?? id), cat: String(SKILLS_DEF[id].cat ?? ''),
}));

/* THE FINITE-PERENNIAL LIMIT (src/core/farm.js REGROW_LIMITS, the one source). FAIL GENERATION, not the migration: a
   regrowing crop needs a whole limit > 0 (0 is the server's "no limit"), a crop that does not regrow carries none. */
const { REGROW_LIMITS } = await imp('src/core/farm.js');
const regrowLimitOf = (id) => {
  const lim = REGROW_LIMITS[id];
  if (CROPS[id].regrows === true) {
    if (!Number.isInteger(lim) || lim <= 0) { console.error(`regrow-limit: regrowing crop ${id} has no finite REGROW_LIMITS entry (got ${lim})`); process.exit(1); }
    return lim;
  }
  if (lim !== undefined) { console.error(`regrow-limit: crop ${id} does not regrow but carries a REGROW_LIMITS entry`); process.exit(1); }
  return 0;
};

const crops = Object.keys(CROPS).sort().map((id) => ({
  crop_id: id,
  seed_item: CROPS[id].seed ?? null,
  prod_item: CROPS[id].prod ?? null,
  base_hours: Number(CROPS[id].hours ?? 0),
  req_lv: Math.trunc(CROPS[id].req ?? 1),
  // Server-farming (2026-08-20): the HARVEST is server-authored, so the yield
  // band, the per-unit XP and the regrow flag must be catalogue truth, not a
  // client number. yield is `[min,max]` in CROPS; a malformed entry collapses
  // to a fixed 1 rather than minting an unbounded band.
  yield_min: Math.max(1, Math.trunc((Array.isArray(CROPS[id].yield) ? CROPS[id].yield[0] : 1) || 1)),
  yield_max: Math.max(
    Math.max(1, Math.trunc((Array.isArray(CROPS[id].yield) ? CROPS[id].yield[0] : 1) || 1)),
    Math.trunc((Array.isArray(CROPS[id].yield) ? CROPS[id].yield[1] : 1) || 1),
  ),
  xp: Math.max(0, Math.trunc(CROPS[id].xp ?? 0)),
  regrows: CROPS[id].regrows === true,
  regrow_limit: regrowLimitOf(id),
}));

// Activities: every id `player_state.active_id` may legally hold, with the
// skill gate the server re-checks. Combat "activities" are monsters.

// ── 2b. THE STARTING KIT (b338) ──────────────────────────────────────────
// hr_create_character() used to carry the starting state as literals in
// PL/pgSQL, and it had DRIFTED: 0 gold and an empty bag against a client that
// starts with 500 gold, a Bronze Sword and eleven items. A server that mints a
// character its own rules would never produce is a content bug with no
// client-side symptom. So the kit becomes catalogue rows like everything else,
// and the checks below are the reason this is worth doing rather than a
// second literal in a second language: a typo'd item id, an illegal equip
// slot, or a starting hp that is not a Level-1 character's full health FAILS GENERATION.
const { maxHpFor } = await imp('src/core/vitals.js');

const die = (msg) => { console.error(`start-kit: ${msg}`); process.exit(1); };

const startInventory = Object.keys(START_INVENTORY).sort().map((id) => {
  if (!ITEMS[id]) die(`START_INVENTORY names "${id}", which is not in src/data/items.js`);
  const qty = START_INVENTORY[id];
  if (!Number.isInteger(qty) || qty <= 0) die(`START_INVENTORY.${id} must be a positive integer`);
  return { item_id: id, qty };
});

const legalSlots = new Map();
for (const p of itemSlots) {
  if (!legalSlots.has(p.item_id)) legalSlots.set(p.item_id, new Set());
  legalSlots.get(p.item_id).add(p.equip_slot);
}
const startEquipment = Object.keys(START_EQUIPMENT).sort().map((slot) => {
  const id = START_EQUIPMENT[slot];
  if (!equipSlots.some((e) => e.equip_slot === slot)) die(`START_EQUIPMENT names slot "${slot}", which is not in EQUIP_SLOTS`);
  if (!ITEMS[id]) die(`START_EQUIPMENT.${slot} names "${id}", which is not in src/data/items.js`);
  // The pair, not just the two halves. Equipping a shield into `weapon` is the
  // failure this catches, and hr_apply's own slot check would never see it
  // because the row was written by the bootstrap, not proposed as a delta.
  if (!(legalSlots.get(id) || new Set()).has(slot)) {
    die(`START_EQUIPMENT puts "${id}" in "${slot}", but items.js does not allow that slot for it`);
  }
  return { equip_slot: slot, item_id: id };
});

const startSkillXp = Object.keys(START_SKILL_XP).sort().map((id) => {
  if (!SKILLS_DEF[id]) die(`START_SKILL_XP names "${id}", which is not in src/data/skills.js`);
  const xp = START_SKILL_XP[id];
  if (!Number.isInteger(xp) || xp < 0) die(`START_SKILL_XP.${id} must be a non-negative integer`);
  return { skill_id: id, xp };
});

// THE IDENTITY THAT MATTERS MOST, asserted rather than commented: a new
// character is Level 1 with no armour, so its starting HP is exactly that
// character's max HP (src/core/vitals.js maxHpFor(1, 0)); max HP itself is
// never stored (CORE_MODEL.md §3), so there is no second number to drift.
{
  if (START_CURRENCY.hp !== maxHpFor(1, 0)) {
    die(`START_CURRENCY.hp is ${START_CURRENCY.hp} but a Level-1 character's max HP is ${maxHpFor(1, 0)}`);
  }
  if (Object.keys(START_SKILL_XP).some((k) => SKILLS_DEF[k] && SKILLS_DEF[k].cat === 'combat' && START_SKILL_XP[k] > 0)) {
    die('START_SKILL_XP gives a combat skill a head start: every combat skill starts at level 1');
  }
  for (const k of ['gold', 'gems', 'hp', 'bankCap', 'farmPlots']) {
    if (!Number.isInteger(START_CURRENCY[k]) || START_CURRENCY[k] < 0) {
      die(`START_CURRENCY.${k} must be a non-negative integer`);
    }
  }
  // The Hearth Token bond and its hr_start_kit column were cut whole (2026-11-20, plan L10): no kit names it.
  if ('hearthTokens' in START_CURRENCY) die('START_CURRENCY.hearthTokens is back: the Hearth Token bond was cut (plan L10)');
}

/* THE UNCAPPED SKILL CURVES are not this file's (lane/skills-time-parity, 2026-11-23): tools/gen-skill-curve.mjs writes hr_skill_curve's
   rows (the combat skills on the Level clock) and hr_flame_skill_curve's (Inner Flame), with the two functions that read them, so one
   generator owns every skill curve. This file keeps hr_skill_curve's table and grants (below) and writes none of its rows. */

/* THE FEAST HEAL VALUES (public.hr_feast_foods, 2026-08-27-clan-economy-sinks.sql): every cooked or
   prepared food's heals (foodClass healing|buff, heals > 0 — tests/clan-feast-catalogue-drift.mjs's own
   rule), upserted, because the core rebuild moved every food heal x12 (CORE_NUMBERS Q3). */
const feastFoods = Object.entries(ITEMS)
  .filter(([, d]) => d && (d.foodClass === 'healing' || d.foodClass === 'buff') && Number(d.heals) > 0)
  .map(([id, d]) => ({ item_id: id, heals: Number(d.heals) }))
  .sort((a, b) => (a.item_id < b.item_id ? -1 : 1));

const startKit = {
  gold: START_CURRENCY.gold, gems: START_CURRENCY.gems,
  hp: START_CURRENCY.hp,
  bank_cap: START_CURRENCY.bankCap, farm_plots: START_CURRENCY.farmPlots,
};

// ── 2c. THE RUNE → ELEMENT CATALOGUE (ELEMENTS/ENCHANTING v1) ─────────────
// hr_runes is what hr_apply's enchant block resolves a rune id to an ELEMENT
// against, under the character lock — never the element the Edge Function
// proposed. It is DERIVED here, from the SAME src/data/items.js the client
// renders from, for exactly the reason every other catalogue is: a hand-typed
// rune→element table in PL/pgSQL would be the data double-copy this repo has
// already been burned by (src/main.js unifyObject header). A rune is any item
// with `tag:'rune'`; its `element` is one of ember/frost/poison.
//
// ⚠ A RUNE WITH NO VALID ELEMENT FAILS GENERATION, rather than being silently
//   dropped. A dropped rune would be an item the shop and bag show but that
//   hr_apply answers `unknown_item` for — un-enchantable while looking present,
//   which is the b341 UI-says-one-thing-engine-does-another failure class. An
//   unauthored element that disables a control is worse than an absent control.
/* The one vocabulary (src/data/elements.js), never a generator-private copy. */
const { ELEMENTS: RUNE_ELEMENTS } = await imp('src/data/elements.js');
const runes = itemIds
  .filter((id) => (ITEMS[id] || {}).tag === 'rune')
  .map((id) => {
    const el = ITEMS[id].element;
    if (!RUNE_ELEMENTS.includes(el)) {
      die(`rune "${id}" has element ${JSON.stringify(el)} — every tag:'rune' item must carry `
        + `an element from src/data/elements.js (${RUNE_ELEMENTS.join('|')}), or hr_apply cannot resolve it`);
    }
    return { rune_id: id, element: el };
  });

// ── 2d. THE ITEM → BUFF CATALOGUE (consumable buffs, step 1) ──────────────
// hr_item_buffs is what hr_apply's `buff_apply` block resolves an ITEM ID to a
// (type, magnitude, duration) against — under the character lock, from the
// server's own row, NEVER from the delta. The client sends `{buff_apply:{item}}`
// and nothing else; there is no representation in which it can name a type, a
// magnitude, a duration or an expiry, which is the whole point of the table.
//
// DERIVED, for the reason every other catalogue here is: a hand-typed
// item→buff table in PL/pgSQL would be the data double-copy this repo has been
// burned by (src/main.js unifyObject header), and it would drift the first time
// a designer retunes a Feast. `hr_castle_items` is the counter-example that is
// still in the tree: hand-seeded "from items.js" by comment only, no guard.
//
// THE VOCABULARY IS src/core/buffs.js BUFFS_DEF — the same registry `applyBuff`
// rejects an unknown type against and the same one `buffBonuses` pays from. A
// buff whose type the ENGINE cannot pay FAILS GENERATION rather than being
// dropped: a dropped row is a food the bag shows, the tooltip promises an
// effect for, and hr_apply answers `bad_buff_item` to — the b341
// UI-says-one-thing-engine-does-another class, which is worse than no food.
const { BUFFS_DEF } = await imp('src/core/buffs.js');
// The server's hard ceiling on a buff's expiry, mirrored from hr_apply's
// c_buff_max_ms (2026-09-13-consumable-buffs.sql). A food whose duration
// EXCEEDS it could never be delivered in full — the clamp would silently eat
// the tail — so it fails generation instead of shipping a lie in a tooltip.
const BUFF_MAX_MS = 3600000;
const itemBuffs = itemIds
  .filter((id) => (ITEMS[id] || {}).buff)
  .map((id) => {
    const b = ITEMS[id].buff || {};
    if (!Object.prototype.hasOwnProperty.call(BUFFS_DEF, b.type)) {
      die(`item "${id}" carries buff type ${JSON.stringify(b.type)}, which src/core/buffs.js BUFFS_DEF `
        + 'does not know — the engine would pay it NOTHING while the tooltip promised an effect');
    }
    if (!Number.isFinite(b.magnitude) || b.magnitude <= 0) {
      die(`item "${id}" has buff magnitude ${JSON.stringify(b.magnitude)} — a buff must be a positive number`);
    }
    if (!Number.isInteger(b.durationMs) || b.durationMs <= 0) {
      die(`item "${id}" has buff durationMs ${JSON.stringify(b.durationMs)} — must be a positive integer of ms`);
    }
    if (b.durationMs > BUFF_MAX_MS) {
      die(`item "${id}" has buff durationMs ${b.durationMs}, above the server's ${BUFF_MAX_MS} ms expiry cap `
        + '— the clamp would silently discard the tail, so the tooltip would promise time the server refuses '
        + `to hold. Author it at or below ${BUFF_MAX_MS} ms, or raise c_buff_max_ms in the migration first.`);
    }
    return { item_id: id, type: b.type, magnitude: b.magnitude, duration_ms: b.durationMs };
  });
/* HOW MANY FOODS CARRY A LONG BUFF, declared: none since 2026-12-27 (a crafted meal's effect is its supply perk now), so an empty list is
   a decision here and never a reader that stopped finding rows. A food given a `buff` changes this number in the same commit. */
const BUFF_FOODS = 0;
if (itemBuffs.length !== BUFF_FOODS) {
  die(`${itemBuffs.length} items in src/data/items.js carry a \`buff\` and BUFF_FOODS declares ${BUFF_FOODS} — a buff food was added or `
    + 'lost. If that is meant, change BUFF_FOODS with it.');
}
const BUFF_TYPES = [...new Set(itemBuffs.map((r) => r.type))].sort();

// ── 3. Hash — the DB-side half of the drift guard ────────────────────────
// The same digest is asserted by tests/sql/server-authority.test.sql against
// hr_catalogue_meta, so a database that was loaded from an older generation is
// detectable without diffing 400 rows by hand.
const canonical = JSON.stringify({ items, itemSlots, equipSlots, skills, crops, activities,
  startKit, startSkillXp, startInventory, startEquipment, runes });
const DIGEST = createHash('sha256').update(canonical).digest('hex');

// ── 4. Emit ──────────────────────────────────────────────────────────────
const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const b = (v) => (v ? 'true' : 'false');
const n = (v) => (v === null || v === undefined ? 'null' : String(v));

const valuesBlock = (rows, fn) => rows.map(fn).join(',\n');

const sql = `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — SERVER CATALOGUES  (GENERATED — DO NOT EDIT BY HAND)
--
--   Generated by tools/gen-catalogues.mjs from src/data/*.js.
--   Any hand edit is reverted by the next generation and FAILS
--   \`node tools/gen-catalogues.mjs --check\`, which is a preflight in
--   tests/run-sql-tests.mjs. Edit src/data/*.js and regenerate.
--
--   catalogue digest: ${DIGEST}
--   rows: ${items.length} items (${items.filter((r) => !r.tradeable).length} untradeable) ·
--         ${itemSlots.length} item-slot pairs · ${equipSlots.length} equip slots ·
--         ${skills.length} skills · ${crops.length} crops · ${activities.length} activities ·
--         ${runes.length} runes · ${itemCuts.length} cuts (hr_item_cuts)
--
-- APPLY ORDER: 2026-08-11-player-state.sql → THIS FILE → 2026-08-11-apply-engine.sql
--              → 2026-08-11-market-v2.sql
--   The two files after this one FAIL CLOSED if hr_items is absent: an unknown
--   item check that silently no-ops is worse than no check, because it reads as
--   a control in review. (Security review S3.)
--
-- SAFE TO RE-RUN. Catalogue rows are replaced wholesale, in one transaction.
-- ════════════════════════════════════════════════════════════════════════

do $$
begin
  if to_regclass('public.player_state') is null then
    raise exception 'run 2026-08-11-player-state.sql first';
  end if;
end $$;

create table if not exists public.hr_items (
  item_id   text primary key,
  name      text    not null,
  tradeable boolean not null,
  kind      text,
  value     bigint  not null default 0,
  req_skill text,
  req_lv    int,
  heals     int
);
-- Additive, because hr_items already exists on every database that has run an
-- earlier revision of this file, where "create table if not exists" would skip
-- a widened column list in silence. NOT NULL with a default so no row can carry
-- an unknown answer to "may auto-eat spend this?".
alter table public.hr_items
  add column if not exists auto_eatable boolean not null default false;
-- THE ARMOUR WEIGHT (CORE_MODEL.md §3): heavy / medium / light, from the row's
-- armourClass (src/data/core-model.js ARMOUR_WEIGHT); hr_vitals_of counts the worn
-- armour slots of each weight. NULL = not armour.
alter table public.hr_items
  add column if not exists armour_weight text check (armour_weight in ('heavy', 'medium', 'light'));
-- TWO-HANDED (Tyler 2026-10-19): a staff fills both hands; hr_apply refuses an off-hand beside it.
alter table public.hr_items
  add column if not exists two_handed boolean not null default false;
create index if not exists hr_items_tradeable_idx on public.hr_items (tradeable);

create table if not exists public.hr_item_slots (
  item_id    text not null,
  equip_slot text not null,
  primary key (item_id, equip_slot)
);

create table if not exists public.hr_equip_slots (
  equip_slot text primary key,
  ord        int  not null
);

create table if not exists public.hr_skills (
  skill_id text primary key,
  name     text not null,
  cat      text not null
);

create table if not exists public.hr_crops (
  crop_id    text primary key,
  seed_item  text,
  prod_item  text,
  base_hours numeric not null,
  req_lv     int     not null,
  yield_min  int     not null default 1,
  yield_max  int     not null default 1,
  xp         int     not null default 0,
  regrows    boolean not null default false,
  regrow_limit int   not null default 0
);
-- Existing databases (created by a pre-2026-08-20 generator) get the columns
-- from 2026-08-20-server-farming.sql; the ALTERs there and these column defs
-- must agree. A fresh replay lands the full shape here.
alter table public.hr_crops add column if not exists yield_min int     not null default 1;
alter table public.hr_crops add column if not exists yield_max int     not null default 1;
alter table public.hr_crops add column if not exists xp        int     not null default 0;
alter table public.hr_crops add column if not exists regrows   boolean not null default false;
alter table public.hr_crops add column if not exists regrow_limit int  not null default 0;

create table if not exists public.hr_activities (
  kind        text not null check (kind in ('gather','artisan','combat')),
  activity_id text not null,
  req_skill   text,
  req_lv      int,
  primary key (kind, activity_id)
);
-- Additive, for the same reason hr_items.auto_eatable is: hr_activities already
-- exists on every database that ran an earlier revision of this file, where
-- "create table if not exists" would skip a widened column list IN SILENCE.
-- NULLABLE, because only a combat row has one — and the self-check below
-- asserts the count, so a re-apply against an older database cannot leave every
-- combat row on a null ceiling and quietly make hr_apply's fight clamp vacuous.
alter table public.hr_activities
  add column if not exists max_hp int;
-- THE MONSTER'S LEVEL (2026-10-27 core rebuild, CORE_MODEL.md §4): a combat row's
-- level (src/data/monsters.js monsterLevelOf), which Defense XP per blow scales
-- with and the settle's Defense bound reads. NULL on every non-combat row.
alter table public.hr_activities
  add column if not exists level int check (level is null or level > 0);
-- is_boss — additive, same self-configuring shape as max_hp/auto_eatable: a
-- database that created hr_activities before this column existed must not leave
-- every combat row FALSE (which would silently zero the renown bossKill term
-- for everyone). NOT NULL default false, and the self-check below asserts the
-- combat boss COUNT so a re-apply against an older DB is caught.
alter table public.hr_activities
  add column if not exists is_boss boolean not null default false;
do $$
begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.hr_activities'::regclass
                    and conname = 'hr_activities_max_hp_positive') then
    alter table public.hr_activities
      add constraint hr_activities_max_hp_positive
      check (max_hp is null or max_hp > 0);
  end if;
end $$;

-- ── THE STARTING KIT (b338) ──────────────────────────────────────────────
-- What hr_create_character() gives a brand new character. Catalogue rows, not
-- literals in PL/pgSQL, so the starting kit is a data edit plus a regenerate
-- and the client's own fresh-character values are the single source.
create table if not exists public.hr_start_kit (
  only_row      boolean primary key default true check (only_row),
  gold          bigint not null check (gold >= 0),
  gems          bigint not null check (gems >= 0),
  hp            int    not null check (hp >= 0),
  bank_cap      int    not null check (bank_cap between 1 and 100000),
  farm_plots    int    not null check (farm_plots between 0 and 64)
);

-- ── THE UNCAPPED SKILL CURVE (CORE_MODEL.md §2): its rows are tools/gen-skill-curve.mjs's (1069) ─────────
create table if not exists public.hr_skill_curve (
  level int    primary key check (level >= 1),
  xp    bigint not null check (xp >= 0)
);

create table if not exists public.hr_start_skill_xp (
  skill_id text primary key,
  xp       bigint not null check (xp >= 0)
);

create table if not exists public.hr_start_inventory (
  item_id text primary key,
  qty     bigint not null check (qty > 0)
);

create table if not exists public.hr_start_equipment (
  equip_slot text primary key,
  item_id    text not null
);

-- ── THE RUNE CATALOGUE (ELEMENTS/ENCHANTING v1) ──────────────────────────
-- rune_id → element, resolved by hr_apply's enchant block under the character
-- lock. The CHECK pins the element vocabulary in the database itself, so a
-- generation that somehow emitted a fourth element is refused at apply time
-- rather than stored.
create table if not exists public.hr_runes (
  rune_id text primary key,
  element text not null check (element in ('ember','frost','poison'))
);

-- ── THE CUTS' BASES (S-110; src/data/gear-cuts.js CUT_OF) ────────────────────
-- cut id -> its base piece, so the settle's item bound sums a drop row's base and its cuts as ONE family at the base's per-kill count
-- (hr_hunt_apply_member (4c), hr_boss_call_pays, hr_boss_prize_take). Server-only: no client role reads or writes it (RLS on, no policy).
create table if not exists public.hr_item_cuts (
  cut_id  text primary key,
  base_id text not null check (base_id <> cut_id)
);

create table if not exists public.hr_catalogue_meta (
  only_row     boolean primary key default true check (only_row),
  digest       text not null,
  generated_at timestamptz not null default now()
);
${pendingGoodsBlock()}${heldGoodsBlock()}
-- ── Replace the contents. Wholesale, so a DELETED item really disappears —
--    an upsert-only generator leaves ghosts behind, and a ghost item id is a
--    hole in exactly the allowlist this table exists to be.
delete from public.hr_item_slots;
delete from public.hr_items;
delete from public.hr_equip_slots;
delete from public.hr_skills;
delete from public.hr_crops;
delete from public.hr_activities;
delete from public.hr_start_skill_xp;
delete from public.hr_start_inventory;
delete from public.hr_start_equipment;
delete from public.hr_runes;
-- THE FEAST TABLE TOO (lane/c-cookbook-cut-guards, 2026-11-18): it was upserted only, so the cookbook cut's three feasts
-- stayed priced for the clan feast after hr_items lost them (tests/clan-feast-catalogue-drift.mjs). Replaced like the rest.
delete from public.hr_feast_foods;
delete from public.hr_item_cuts;

insert into public.hr_items (item_id, name, tradeable, kind, value, req_skill, req_lv, heals, auto_eatable, armour_weight, two_handed) values
${valuesBlock(items, (r) => `  (${q(r.item_id)},${q(r.name)},${b(r.tradeable)},${q(r.kind)},${n(r.value)},${q(r.req_skill)},${n(r.req_lv)},${n(r.heals)},${b(r.auto_eatable)},${q(r.armour_weight)},${b(r.two_handed)})`)};

insert into public.hr_item_slots (item_id, equip_slot) values
${valuesBlock(itemSlots, (r) => `  (${q(r.item_id)},${q(r.equip_slot)})`)};

insert into public.hr_equip_slots (equip_slot, ord) values
${valuesBlock(equipSlots, (r) => `  (${q(r.equip_slot)},${n(r.ord)})`)};

insert into public.hr_skills (skill_id, name, cat) values
${valuesBlock(skills, (r) => `  (${q(r.skill_id)},${q(r.name)},${q(r.cat)})`)};

insert into public.hr_crops (crop_id, seed_item, prod_item, base_hours, req_lv, yield_min, yield_max, xp, regrows, regrow_limit) values
${valuesBlock(crops, (r) => `  (${q(r.crop_id)},${q(r.seed_item)},${q(r.prod_item)},${n(r.base_hours)},${n(r.req_lv)},${n(r.yield_min)},${n(r.yield_max)},${n(r.xp)},${b(r.regrows)},${n(r.regrow_limit)})`)};

insert into public.hr_activities (kind, activity_id, req_skill, req_lv, max_hp, is_boss, level) values
${valuesBlock(activities, (r) => `  (${q(r.kind)},${q(r.activity_id)},${q(r.req_skill)},${n(r.req_lv)},${n(r.max_hp)},${b(r.is_boss)},${n(r.level)})`)};

-- The starting kit. hr_start_kit is a ONE-ROW table (only_row), so it is an
-- upsert rather than a delete+insert: hr_create_character() reads it, and a
-- momentary gap where the row does not exist would be a window in which a new
-- character could be created with no kit at all.
insert into public.hr_start_kit (only_row, gold, gems, hp, bank_cap, farm_plots)
  values (true, ${n(startKit.gold)}, ${n(startKit.gems)},
          ${n(startKit.hp)}, ${n(startKit.bank_cap)}, ${n(startKit.farm_plots)})
  on conflict (only_row) do update set
    gold = excluded.gold, gems = excluded.gems,
    hp = excluded.hp, bank_cap = excluded.bank_cap,
    farm_plots = excluded.farm_plots;

${startSkillXp.length ? `insert into public.hr_start_skill_xp (skill_id, xp) values
${valuesBlock(startSkillXp, (r) => `  (${q(r.skill_id)},${n(r.xp)})`)};` : '-- (every skill starts at 0 XP: hr_start_skill_xp is empty)'}

insert into public.hr_start_inventory (item_id, qty) values
${valuesBlock(startInventory, (r) => `  (${q(r.item_id)},${n(r.qty)})`)};

insert into public.hr_start_equipment (equip_slot, item_id) values
${valuesBlock(startEquipment, (r) => `  (${q(r.equip_slot)},${q(r.item_id)})`)};

${runes.length ? `insert into public.hr_runes (rune_id, element) values
${valuesBlock(runes, (r) => `  (${q(r.rune_id)},${q(r.element)})`)};` : '-- (no tag:\'rune\' items authored yet — hr_runes seeded empty)'}

-- The cuts' bases (S-110): one row a cut, its base's id.
insert into public.hr_item_cuts (cut_id, base_id) values
${valuesBlock(itemCuts, (r) => `  (${q(r.cut_id)},${q(r.base_id)})`)};

-- The feast heal values (the clan feast's table), from the same items.js heals.
insert into public.hr_feast_foods (item_id, heals) values
${valuesBlock(feastFoods, (r) => `  (${q(r.item_id)},${n(r.heals)})`)};

insert into public.hr_catalogue_meta (only_row, digest, generated_at)
  values (true, ${q(DIGEST)}, now())
  on conflict (only_row) do update set digest = excluded.digest, generated_at = excluded.generated_at;

-- ── RLS + grants. Catalogues are world-readable (the client renders from the
--    same data anyway) and writable by NOBODY but the migration owner.
--    S6/S7: revoke BEFORE grant, and revoke the privileges Supabase's default
--    ACL hands to anon/authenticated/service_role on every new table —
--    including TRUNCATE, which the previous revision missed (S14).
do $$
declare t text;
begin
  foreach t in array array['hr_items','hr_item_slots','hr_equip_slots','hr_skills',
                           'hr_crops','hr_activities','hr_catalogue_meta',
                           'hr_start_kit','hr_start_skill_xp','hr_start_inventory',
                           'hr_start_equipment','hr_runes','hr_skill_curve'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select on public.%I to anon, authenticated, service_role', t);
    execute format('drop policy if exists %I on public.%I', t || ' readable', t);
    execute format('create policy %I on public.%I for select using (true)', t || ' readable', t);
  end loop;
end $$;
-- hr_item_cuts is the settle's alone (S-110): RLS on, every privilege revoked from every client role, no policy, no grant.
alter table public.hr_item_cuts enable row level security;
revoke all on public.hr_item_cuts from public, anon, authenticated, service_role;

-- ── Self-verification ────────────────────────────────────────────────────
do $$
declare v_bad int; v_n int;
begin
  select count(*) into v_n from public.hr_items;
  if v_n <> ${items.length} then raise exception 'hr_items has % rows, generator emitted ${items.length}', v_n; end if;
  -- THE NAMES (2026-11-11): every landed display name is the source's, byte for byte (ids unchanged, the count above).
  -- A rename that reaches the client but not hr_items, or an old name a re-apply leaves behind, fails here.
  if (select md5(string_agg(item_id || '=' || name, chr(10) order by item_id collate "C")) from public.hr_items) <> '${ITEM_NAMES_MD5}' then
    raise exception 'hr_items names differ from src/data (expected digest ${ITEM_NAMES_MD5})';
  end if;
  -- SMALL CALLS (2026-11-11): the row this file exists for, pinned to the source row's value (never hand-typed). The Cook Wolf Meat
  -- bench row's pin left with the bench (lane/bench-cut-server, 09 4.17): a pin on a bench row would die when the data lane cuts it.
  if (select name from public.hr_items where item_id = 'jarls_rimetorc') is distinct from ${q(items.find((r) => r.item_id === 'jarls_rimetorc').name)} then
    raise exception 'hr_items jarls_rimetorc name is not the source''s (${items.find((r) => r.item_id === 'jarls_rimetorc').name.replace(/'/g, "''")})';
  end if;
  select count(*) into v_n from public.hr_items where not tradeable;
  if v_n <> ${items.filter((r) => !r.tradeable).length} then
    raise exception 'untradeable count is %, generator emitted ${items.filter((r) => !r.tradeable).length}', v_n;
  end if;
  select count(*) into v_n from public.hr_activities;
  if v_n <> ${activities.length} then raise exception 'hr_activities has % rows, expected ${activities.length}', v_n; end if;

  -- MONSTER HP. The count is asserted for the same reason auto_eatable's is: a
  -- re-apply against a database that created hr_activities before the column
  -- existed must not leave the combat rows on a null ceiling. A null ceiling
  -- does not fail — it makes hr_apply's carried-fight clamp ADMIT ANYTHING,
  -- which is the "assertion that asserts nothing" family in SQL form.
  select count(*) into v_n from public.hr_activities where kind = 'combat' and max_hp is not null;
  if v_n <> ${activities.filter((r) => r.kind === 'combat').length} then
    raise exception 'combat activities with a max_hp: %, generator emitted ${activities.filter((r) => r.kind === 'combat').length} — '
      'hr_apply''s carried-fight clamp would be vacuous for the rest', v_n;
  end if;
  -- ...and the converse, so a non-combat row can never acquire a fight ceiling
  -- that would let a carried fight name a tree.
  select count(*) into v_bad from public.hr_activities where kind <> 'combat' and max_hp is not null;
  if v_bad > 0 then raise exception '% non-combat activities carry a max_hp', v_bad; end if;

  -- BOSS FLAG. Asserted the same way as max_hp/auto_eatable: a re-apply against
  -- a database that created hr_activities before is_boss existed must not leave
  -- every combat row FALSE, which would silently zero the renown bossKill term.
  select count(*) into v_n from public.hr_activities where kind = 'combat' and is_boss;
  if v_n <> ${activities.filter((r) => r.kind === 'combat' && r.is_boss).length} then
    raise exception 'combat activities flagged is_boss: %, generator emitted ${activities.filter((r) => r.kind === 'combat' && r.is_boss).length} — '
      'the renown bossKill term would be mis-scored', v_n;
  end if;
  -- ...and no non-combat row may be a boss (a gather node flagged boss would
  -- mint renown from ev:kill_monster keys that never collide with it anyway,
  -- but the invariant is asserted so the column stays meaningful).
  select count(*) into v_bad from public.hr_activities where kind <> 'combat' and is_boss;
  if v_bad > 0 then raise exception '% non-combat activities are flagged is_boss', v_bad; end if;

  -- AUTO-EATABLE. The count is asserted, so a re-apply against a database that
  -- created hr_items before the column existed cannot leave every row on the
  -- FALSE default and quietly make every food ineligible.
  select count(*) into v_n from public.hr_items where auto_eatable;
  if v_n <> ${items.filter((r) => r.auto_eatable).length} then
    raise exception 'auto_eatable count is %, generator emitted ${items.filter((r) => r.auto_eatable).length}', v_n;
  end if;
  -- ...and the rule itself, restated as a constraint on the data rather than
  -- as a comment: nothing without a heal may ever be auto-eaten. (The converse
  -- is deliberately NOT asserted — a foodClass:buff Feast heals and must
  -- still be ineligible, which is the whole reason this is a generated column
  -- and not "heals > 0".)
  select count(*) into v_bad from public.hr_items
   where auto_eatable and coalesce(heals, 0) <= 0;
  if v_bad > 0 then raise exception '% auto-eatable items heal nothing', v_bad; end if;

  -- THE FEAST TABLE lands whole: the count the generator emitted, and every row an hr_items food with the same heal,
  -- so an item a catalogue cut cannot stay on the clan feast's price list.
  select count(*) into v_n from public.hr_feast_foods;
  if v_n <> ${feastFoods.length} then raise exception 'hr_feast_foods has % rows, generator emitted ${feastFoods.length}', v_n; end if;
  select count(*) into v_bad from public.hr_feast_foods f
   where not exists (select 1 from public.hr_items i where i.item_id = f.item_id and i.heals = f.heals);
  if v_bad > 0 then raise exception '% hr_feast_foods row(s) are not an hr_items food with that heal', v_bad; end if;

  -- Every item-slot pair must name a real equip slot, or hr_apply's slot check
  -- would accept an equip into a slot the player does not have.
  select count(*) into v_bad from public.hr_item_slots s
   where not exists (select 1 from public.hr_equip_slots e where e.equip_slot = s.equip_slot);
  if v_bad > 0 then raise exception '% item-slot pairs name an unknown equip slot', v_bad; end if;

  -- Every requirement names a real skill, or the hero's Level (${q(LEVEL_REQ)}).
  select count(*) into v_bad from public.hr_items
   where req_skill is not null and req_skill <> ${q(LEVEL_REQ)}
     and not exists (select 1 from public.hr_skills k where k.skill_id = req_skill);
  if v_bad > 0 then raise exception '% items require an unknown skill', v_bad; end if;

  -- GEAR IS WORN BY LEVEL (Tyler 2026-10-24: "I think all gear should just be hero level"; "Supplies/runes stick to
  -- skill level"). Every row that fits an equip slot other than the ammo slot names the hero's Level, and no other row
  -- does: hr_apply's equip gate (hr_item_requirement_unmet, 2027-01-14-gear-by-level.sql) reads ${q(LEVEL_REQ)} as
  -- player_state.level_xp, so a skill here would gate a caster's armor on Defense again.
  select count(*) into v_bad from public.hr_items i
   where exists (select 1 from public.hr_item_slots s where s.item_id = i.item_id and s.equip_slot <> 'ammo')
     and i.req_skill is distinct from ${q(LEVEL_REQ)};
  if v_bad > 0 then raise exception '% equipment row(s) are not worn by the hero''s Level', v_bad; end if;
  select count(*) into v_bad from public.hr_items i
   where i.req_skill = ${q(LEVEL_REQ)}
     and not exists (select 1 from public.hr_item_slots s where s.item_id = i.item_id and s.equip_slot <> 'ammo');
  if v_bad > 0 then raise exception '% non-equipment row(s) name the hero''s Level (a supply keeps its skill)', v_bad; end if;
  select count(*) into v_n from public.hr_items where req_skill = ${q(LEVEL_REQ)};
  if v_n <> ${items.filter((r) => r.req_skill === LEVEL_REQ).length} then
    raise exception 'hr_items holds % Level-gated rows, the generator emitted ${items.filter((r) => r.req_skill === LEVEL_REQ).length}', v_n;
  end if;

  -- No client write policy may exist on a catalogue table.
  select count(*) into v_bad from pg_policies
   where schemaname = 'public'
     and tablename in ('hr_items','hr_item_slots','hr_equip_slots','hr_skills',
                       'hr_crops','hr_activities','hr_catalogue_meta',
                       'hr_start_kit','hr_start_skill_xp','hr_start_inventory',
                       'hr_start_equipment','hr_runes','hr_skill_curve')
     and cmd in ('INSERT','UPDATE','DELETE','ALL');
  if v_bad > 0 then raise exception '% write policies on catalogue tables', v_bad; end if;

  -- ... and no client role may hold a write privilege on one either.
  select count(*) into v_bad from information_schema.role_table_grants
   where table_schema = 'public'
     and table_name in ('hr_items','hr_item_slots','hr_equip_slots','hr_skills',
                        'hr_crops','hr_activities','hr_catalogue_meta',
                        'hr_start_kit','hr_start_skill_xp','hr_start_inventory',
                        'hr_start_equipment','hr_runes','hr_skill_curve')
     and grantee in ('anon','authenticated','service_role','PUBLIC')
     and privilege_type <> 'SELECT';
  if v_bad > 0 then raise exception '% client write grants on catalogue tables', v_bad; end if;

  -- ── THE STARTING KIT (b338) ────────────────────────────────────────────
  -- The generator already validated all of this in JS. It is re-asserted here
  -- against the DATABASE because the two checks do not share an input: the JS
  -- check reads src/data, this one reads the rows that actually landed, and a
  -- kit that validated at generation time but did not INSERT is exactly the
  -- always-null-probe failure this repo has been bitten by nine times.
  if (select count(*) from public.hr_start_kit) <> 1 then
    raise exception 'hr_start_kit must hold exactly one row, has %',
      (select count(*) from public.hr_start_kit);
  end if;

  select count(*) into v_bad from public.hr_start_inventory s
   where not exists (select 1 from public.hr_items i where i.item_id = s.item_id);
  if v_bad > 0 then raise exception '% starting inventory items are not in hr_items', v_bad; end if;

  select count(*) into v_bad from public.hr_start_equipment e
   where not exists (select 1 from public.hr_equip_slots q where q.equip_slot = e.equip_slot)
      or not exists (select 1 from public.hr_item_slots p
                      where p.item_id = e.item_id and p.equip_slot = e.equip_slot);
  if v_bad > 0 then raise exception '% starting equipment rows name an illegal item/slot pair', v_bad; end if;

  select count(*) into v_bad from public.hr_start_skill_xp s
   where not exists (select 1 from public.hr_skills k where k.skill_id = s.skill_id);
  if v_bad > 0 then raise exception '% starting skill grants name an unknown skill', v_bad; end if;

  -- The starting HP is a Level-1, unarmoured character's full health (the
  -- generator asserts it against src/core/vitals.js); max HP itself is never
  -- stored (CORE_MODEL.md §3), so there is no second number to agree with.
  if (select hp from public.hr_start_kit) <> ${n(startKit.hp)} then
    raise exception 'hr_start_kit.hp is %, the generator emitted ${n(startKit.hp)}', (select hp from public.hr_start_kit);
  end if;

  -- The Hearth Token bond was cut whole (2026-11-20, plan L10): the kit carries no column for it.
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_start_kit'
              and column_name = 'hearth_tokens') then
    raise exception 'hr_start_kit carries hearth_tokens again - the bond was cut (plan L10)';
  end if;

  -- RUNES. Count asserted like every other catalogue, so a re-apply that
  -- created hr_runes before it was seeded cannot leave the enchant block
  -- answering unknown_item for every real rune. Every row's element is pinned
  -- by the table CHECK, so no separate vocabulary assertion is needed here.
  select count(*) into v_n from public.hr_runes;
  if v_n <> ${runes.length} then raise exception 'hr_runes has % rows, generator emitted ${runes.length}', v_n; end if;

  -- NO GRANT SOURCE NAMES A DELETED ITEM (Security R2, 2026-10-15). A hunt
  -- kill bound's drop naming an id hr_items no longer holds fails with
  -- unknown_item; it is refused here instead. (The quest rewards and the login
  -- cycle were cut with the old-client rewards, 2026-10-22; the dungeon loot and
  -- the Quartermaster with the old dungeons and the scrip, 2026-11-20, plan L10.) hr_hunt_vendor_value is NOT read here: the
  -- hunt-sessions catalogue refills it AFTER this file (it needs this file's new
  -- items first) and its own §4 asserts every vendor value names an hr_items row,
  -- so an item this file deletes (the Fox Companion, 2026-10-22) leaves the
  -- vendor table in that same pair. hr_unlock_offers is refilled AFTER this file
  -- and asserts the same of its own rows in its own §4 (tools/gen-unlock-offers.mjs).
  select count(*) into v_bad from (
    select k as id from public.hr_hunt_kill_bounds b, jsonb_object_keys(coalesce(b.drops, '{}'::jsonb)) k
  ) src where not exists (select 1 from public.hr_items i where i.item_id = src.id);
  if v_bad > 0 then raise exception '% grant-source row(s) name an item missing from hr_items', v_bad; end if;

  -- EVERY ARMOUR PIECE HAS A WEIGHT (2026-10-21). hr_vitals_of counts worn armour by
  -- armour_weight, so an armour row in an armour slot with none counts as bare skin
  -- (iron plate gave less max HP than bronze). tests/catalogue-coherence.mjs C8 is
  -- the source-side guard; this is the landed-rows half.
  select count(*) into v_bad from public.hr_items i
   where i.kind = 'armor' and i.armour_weight is null
     and exists (select 1 from public.hr_item_slots p
                  where p.item_id = i.item_id and p.equip_slot in (${ARMOUR_SLOTS.map(q).join(', ')}));
  if v_bad > 0 then raise exception '% armour row(s) in an armour slot carry no armour_weight', v_bad; end if;

  -- THE FINITE-PERENNIAL LIMIT (2026-10-26): every regrowing crop carries src/core/farm.js REGROW_LIMITS, never 0
  -- (the server's "no limit": the full replaces before this one dropped it and tomatoes regrew forever).
  select count(*) into v_bad from public.hr_crops where regrows and regrow_limit <= 0;
  if v_bad > 0 then raise exception '% regrowing crop(s) carry no finite regrow_limit', v_bad; end if;
  select count(*) into v_bad from public.hr_crops c
    full join (values ${crops.map((r) => `(${q(r.crop_id)}, ${n(r.regrow_limit)})`).join(', ')}) v(crop_id, lim) using (crop_id)
   where c.regrow_limit is distinct from v.lim;
  if v_bad > 0 then raise exception '% crop(s) land a regrow_limit the generator did not emit', v_bad; end if;

  -- THE CUTS' BASES (S-110): exactly the generator's rows, every cut and every base an hr_items row, no base itself a cut, and no
  -- client role can read or write the table.
  if (select md5(string_agg(cut_id || '=' || base_id, chr(10) order by cut_id collate "C")) from public.hr_item_cuts) is distinct from '${ITEM_CUTS_MD5}'
     or (select count(*) from public.hr_item_cuts) <> ${itemCuts.length} then
    raise exception 'hr_item_cuts differs from src/data/gear-cuts.js (expected ${itemCuts.length} rows, digest ${ITEM_CUTS_MD5})'; end if;
  select count(*) into v_bad from public.hr_item_cuts c
   where not exists (select 1 from public.hr_items i where i.item_id = c.cut_id)
      or not exists (select 1 from public.hr_items i where i.item_id = c.base_id)
      or exists (select 1 from public.hr_item_cuts x where x.cut_id = c.base_id);
  if v_bad > 0 then raise exception '% hr_item_cuts row(s) name a missing item or a cut as a base', v_bad; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) r(role)
              where has_table_privilege(r.role, 'public.hr_item_cuts', 'select,insert,update,delete,truncate,references,trigger'))
     or exists (select 1 from pg_class c, aclexplode(c.relacl) a where c.oid = 'public.hr_item_cuts'::regclass and a.grantee = 0) then
    raise exception 'a client role holds a privilege on hr_item_cuts (S-110: the settle''s table alone)'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.hr_item_cuts'::regclass) then
    raise exception 'hr_item_cuts has row level security off'; end if;

  raise notice 'CATALOGUES OK — % items, % activities, % runes, digest ${DIGEST}',
    (select count(*) from public.hr_items), (select count(*) from public.hr_activities),
    (select count(*) from public.hr_runes);
end $$;

-- ── NOTHING STRANDED, VERIFIED (§4 of THE CUT'S HELD GOODS above; 1032-approved-cuts.sql's rule) ──
-- The list that block kept is the catalogue this file landed (one generator renders both; the digest pins them together), and no row of
-- the seven places a good is held names an item hr_items no longer has: the held goods left before the catalogue rows did.
do $$
declare v_t text; v_n bigint; v_ids text;
begin
  if (select md5(string_agg(i.item_id, ',' order by i.item_id collate "C")) from public.hr_items i) <> ${q(KEEP_MD5)} then
    raise exception 'VERIFY: hr_items is not the list the held-goods block kept (expected digest ${KEEP_MD5})'; end if;
  foreach v_t in array array['player_inventory', 'account_bank', 'player_equipment', 'hunt_bag', 'company_stock', 'market_listings', 'clan_stores'] loop
    if to_regclass('public.' || v_t) is not null then
      execute format('select count(*), string_agg(distinct h.item_id, '', '') from public.%I h
                       where h.item_id is not null and not exists (select 1 from public.hr_items i where i.item_id = h.item_id)', v_t)
         into v_n, v_ids;
      if v_n <> 0 then raise exception 'VERIFY: % row(s) of public.% still hold an item this catalogue removes (%)', v_n, v_t, left(v_ids, 300); end if;
    end if;
  end loop;
end $$;
${pendingStrandedVerify()}${handsVerify()}${witherProbe()}`;

/* THE CUT'S HELD GOODS LEAVE, EACH ROW JOURNALLED (Tyler 2026-11-29, "Delete, journalled"). Emitted BEFORE the replace: every held row
   whose item the catalogue this file lands does not carry is deleted, one `admin` player_ledger row per deleted row. The kept list is
   this generator's own `items` (never a second copy of the data: the post-replace VERIFY pins it to hr_items by KEEP_MD5). Each place's
   delete is bound to one owner (a loop variable), the shape tests/selfcheck-no-global-dml.mjs reads as scoped work. */
function heldGoodsBlock() {
  const ids = [...items].map((r) => r.item_id).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  const lines = [];
  for (let i = 0; i < ids.length; i += 10) lines.push('    ' + ids.slice(i, i + 10).map(q).join(', '));
  const led = (cols, vals) => `    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, ${cols}meta)
    select ${vals}`;
  return `
-- ── THE CUT'S HELD GOODS LEAVE, EACH ROW JOURNALLED (Tyler 2026-11-29, "Delete, journalled"; 09-crafting.md 4.12) ──────────
-- This file's replace is what removes an item from hr_items, so a held good of one leaves HERE, in this file's own transaction and before
-- the catalogue rows go: every row of the seven places a good is held whose item the catalogue below does not land is deleted, and each
-- deleted row is ONE \`admin\` player_ledger row (intent bench_cut_removed: the item, the units as a negative qty, the place in meta.source).
-- WORN GEAR leaves as an unequip does: player_equipment's own triggers run (the setup follows the hero, a hero in town stands at the new
-- max HP, a hunt keeps the engine's HP until its end comes home whole, a party reads the new weapon). A HUNT BAG line leaves with its
-- session id on the ledger row: a settle reads the bag fresh (hr_hunt_member_read), a use of a line that is gone is refused not_in_bag,
-- an essential line that is gone cannot read as "out" (the engine and hr_hunt_settle_session both need a line), and the hunt's end
-- returns only what is left, so nothing is minted back. A MARKET LISTING's escrow leaves with it (its fee was the post's); a CLAN STORE
-- row is journalled to the clan's founder. Every touched account's heroes move a version, so a proposal read before this file is stale.
-- A retry finds nothing held and writes nothing. The §4 at the end proves both: nothing held, and one ledger row per row that left.
do $$
declare
  c_keep constant text[] := array[
${lines.join(',\n')}
  ];
  c_why  constant text := 'Tyler 2026-11-29: the bench cut removes every held good of a cut item, each journalled';
  c_tabs constant text[] := array['player_inventory', 'account_bank', 'player_equipment', 'hunt_bag', 'company_stock', 'market_listings', 'clan_stores'];
  v_t text; v_n bigint; v_held jsonb := '{}'; v_led0 jsonb := '{}'; v_all bigint := 0; v_users uuid[] := '{}'; v_owner uuid; r record;
begin
  if cardinality(c_keep) <> ${ids.length}
     or (select md5(string_agg(x, ',' order by x collate "C")) from unnest(c_keep) x) <> ${q(KEEP_MD5)} then
    raise exception 'PRECONDITION: the held-goods block''s kept list is not the catalogue this file lands (${ids.length} ids, digest ${KEEP_MD5})'; end if;
  -- what is held now, by place, and what this transaction has journalled under the name already (a retry in one transaction)
  foreach v_t in array c_tabs loop
    if to_regclass('public.' || v_t) is not null then
      execute format('select count(*) from public.%I h where h.item_id <> all ($1)', v_t) into v_n using c_keep;
      v_held := v_held || jsonb_build_object(v_t, v_n); v_all := v_all + v_n;
      select count(*) into v_n from public.player_ledger l
       where l.at = now() and l.kind = 'admin' and l.intent = 'bench_cut_removed' and l.meta->>'source' = v_t;
      v_led0 := v_led0 || jsonb_build_object(v_t, v_n);
    end if;
  end loop;

  -- (1) THE BAG
  for r in select distinct h.user_id from public.player_inventory h where h.item_id <> all (c_keep) loop
    with gone as (delete from public.player_inventory h where h.user_id = r.user_id and h.item_id <> all (c_keep)
                  returning h.user_id, h.slot, h.item_id, h.qty)
${led('', `g.user_id, g.slot, 'admin', 'bench_cut_removed', g.item_id, -g.qty,
           jsonb_build_object('source', 'player_inventory', 'units', g.qty, 'why', c_why)
      from gone g order by g.slot, g.item_id;`)}
    v_users := v_users || r.user_id;
  end loop;
  -- (2) STORAGE (the account's: journalled to its first hero)
  for r in select distinct h.user_id from public.account_bank h where h.item_id <> all (c_keep) loop
    with gone as (delete from public.account_bank h where h.user_id = r.user_id and h.item_id <> all (c_keep)
                  returning h.user_id, h.item_id, h.qty)
${led('', `g.user_id, coalesce((select min(s.slot) from public.player_state s where s.user_id = g.user_id), 0), 'admin', 'bench_cut_removed',
           g.item_id, -g.qty, jsonb_build_object('source', 'account_bank', 'units', g.qty, 'why', c_why)
      from gone g order by g.item_id;`)}
    v_users := v_users || r.user_id;
  end loop;
  -- (3) WORN (an unequip: the table's triggers keep the setup, HP and party right)
  for r in select distinct h.user_id from public.player_equipment h where h.item_id <> all (c_keep) loop
    with gone as (delete from public.player_equipment h where h.user_id = r.user_id and h.item_id <> all (c_keep)
                  returning h.user_id, h.slot, h.equip_slot, h.item_id)
${led('', `g.user_id, g.slot, 'admin', 'bench_cut_removed', g.item_id, -1,
           jsonb_build_object('source', 'player_equipment', 'units', 1, 'equip_slot', g.equip_slot, 'why', c_why)
      from gone g order by g.slot, g.equip_slot;`)}
    v_users := v_users || r.user_id;
  end loop;
  -- (4) HUNT BAGS, open or ended (what is left is what is held; an ended line's 0 is journalled as the row that left)
  for r in select distinct h.user_id from public.hunt_bag h where h.item_id <> all (c_keep) loop
    with gone as (delete from public.hunt_bag h where h.user_id = r.user_id and h.item_id <> all (c_keep)
                  returning h.session_id, h.user_id, h.slot, h.item_id, h.qty_loaded, h.qty_left, h.essential)
${led('session_id, ', `g.user_id, g.slot, 'admin', 'bench_cut_removed', g.item_id, -g.qty_left, g.session_id,
           jsonb_build_object('source', 'hunt_bag', 'units', g.qty_left, 'loaded', g.qty_loaded, 'essential', g.essential,
                              'open', exists (select 1 from public.hunt_sessions s where s.id = g.session_id and s.ended_at is null), 'why', c_why)
      from gone g order by g.session_id, g.item_id;`)}
    v_users := v_users || r.user_id;
  end loop;
  -- (5) A COMPANY'S STOCK (where the table stands)
  if to_regclass('public.company_stock') is not null then
    -- static, like every place (plpgsql plans a statement at its first run, so a branch never taken never names a missing table)
    for r in select distinct h.user_id from public.company_stock h where h.item_id <> all (c_keep) loop
      with gone as (delete from public.company_stock h where h.user_id = r.user_id and h.item_id <> all (c_keep)
                    returning h.user_id, h.item_id, h.quality, h.qty)
${led('', `g.user_id, coalesce((select min(s.slot) from public.player_state s where s.user_id = g.user_id), 0), 'admin', 'bench_cut_removed',
           g.item_id, -g.qty, jsonb_build_object('source', 'company_stock', 'units', g.qty, 'quality', g.quality, 'why', c_why)
      from gone g order by g.item_id, g.quality;`)}
      v_users := v_users || r.user_id;
    end loop;
  end if;
  -- (6) MARKET LISTINGS (the escrow leaves with the listing)
  for r in select distinct h.user_id from public.market_listings h where h.item_id <> all (c_keep) loop
    with gone as (delete from public.market_listings h where h.user_id = r.user_id and h.item_id <> all (c_keep)
                  returning h.id, h.user_id, h.slot, h.source, h.item_id, h.qty, h.qty_listed, h.ask_each, h.fee)
${led('', `g.user_id, g.slot, 'admin', 'bench_cut_removed', g.item_id, -g.qty,
           jsonb_build_object('source', 'market_listings', 'units', g.qty, 'listing', g.id, 'from', g.source, 'listed', g.qty_listed,
                              'ask_each', g.ask_each, 'fee', g.fee, 'why', c_why)
      from gone g order by g.id;`)}
    v_users := v_users || r.user_id;
  end loop;
  -- (7) CLAN STORES (journalled to the clan's founder; a clan with none is refused, never journalled to nobody)
  for r in select distinct h.clan_id from public.clan_stores h where h.item_id <> all (c_keep) loop
    select c.created_by into v_owner from public.clans c where c.id = r.clan_id;
    if v_owner is null then raise exception 'PRECONDITION: clan % holds a cut item and has no founder to journal it to', r.clan_id; end if;
    with gone as (delete from public.clan_stores h where h.clan_id = r.clan_id and h.item_id <> all (c_keep)
                  returning h.clan_id, h.item_id, h.qty)
${led('', `v_owner, coalesce((select min(s.slot) from public.player_state s where s.user_id = v_owner), 0), 'admin', 'bench_cut_removed',
           g.item_id, -g.qty, jsonb_build_object('source', 'clan_stores', 'units', g.qty, 'clan', g.clan_id, 'why', c_why)
      from gone g order by g.item_id;`)}
  end loop;

  -- every touched account's heroes move a version: a proposal read before this file is stale
  update public.player_state s set version = s.version + 1, updated_at = now() where s.user_id = any (v_users);

  -- §4: nothing of an item the catalogue below does not land is held anywhere, and each place journalled exactly the rows that left it
  foreach v_t in array c_tabs loop
    if to_regclass('public.' || v_t) is not null then
      execute format('select count(*) from public.%I h where h.item_id <> all ($1)', v_t) into v_n using c_keep;
      if v_n <> 0 then raise exception 'VERIFY: % row(s) of public.% still hold a cut item after the removal', v_n, v_t; end if;
      select count(*) into v_n from public.player_ledger l
       where l.at = now() and l.kind = 'admin' and l.intent = 'bench_cut_removed' and l.meta->>'source' = v_t;
      if v_n - (v_led0->>v_t)::bigint <> (v_held->>v_t)::bigint then
        raise exception 'VERIFY: public.% lost % held row(s) of a cut item and journalled %', v_t, v_held->>v_t, v_n - (v_led0->>v_t)::bigint; end if;
    end if;
  end loop;
  raise notice 'bench cut: % held row(s) of a cut item removed, each journalled (%)', v_all, v_held;
end $$;
`;
}

/* THE CUT'S PENDING GOODS LEAVE TOO (lane/cut-sweep-pending, 2026-12-09; tools/lib/cut-places.mjs, 13-security-list.md S-92). Emitted
   BEFORE the held-goods block: a town job stopped here credits its goods to Storage and the company's stock, and the held-goods block's
   census, which runs after, removes any of a cut item, journalled there. Each place's statement is bound to one owner (a loop variable),
   the shape tests/selfcheck-no-global-dml.mjs reads as scoped work. tests/cut-sweep.mjs executes this text and its mutants. */
function pendingWhere(indent) { return PENDING.map((p) => `${indent}${q(p.table)}, ${q(p.pred)}`).join(',\n'); }
function cutPlacesDie(msg) { console.error(`cut-places: ${msg}`); process.exit(1); }
function pendingGoodsBlock() {
  const ids = [...items].map((r) => r.item_id).sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
  const lines = [];
  for (let i = 0; i < ids.length; i += 10) lines.push('    ' + ids.slice(i, i + 10).map(q).join(', '));
  const sql = `
-- ── THE CUT'S PENDING GOODS LEAVE TOO, EACH JOURNALLED (lane/cut-sweep-pending, 2026-12-09; Tyler 2026-11-29, "Delete, journalled") ──
-- A good of a cut item also WAITS where the held-goods block below does not look, and each of these places delivers it later with no
-- catalogue read: a carry and a piece on their way into a hunt land in its bag and worn set, or come home at its end
-- (hr_hunt_carry_land); a held tally task's material, frozen at the take, is paid into the bag at the claim (hr_tally_held_pick); an
-- open town job's goods and its unattempted sets' inputs land in Storage and the company's stock at its settle (hr_trade_job_close,
-- frozen at the start). The key ring and a Trait piece's base are held places the seven below do not name. Each place is
-- tools/lib/cut-places.mjs's, in this order, in this file's transaction and before the held-goods census:
--   (P1) A TOWN JOB naming a cut item, its goods or an input, STOPS NOW through its own settle, as the hero's Stop would (the goods
--        made so far, every unattempted set's inputs and their fee back, its XP), under the hero's lock; ONE ledger row says why. What
--        that settle puts in Storage or the company's stock of a cut item leaves in the held-goods block, journalled there.
--   (P2) A CARRY ON ITS WAY (hunt_bag_pending) and (P3) A PIECE ON ITS WAY (hunt_equip_pending) are deleted under the hero's lock (a
--        press and a settle take it). The session rides in meta, never session_id (a settle's bounds count a session's rows, 1175's
--        rule); its carry_at becomes the earliest line still on its way (null when none is) and its version moves, so a settle
--        proposed before this file is stale.
--   (P4) THE KEY RING's row of a cut key is deleted.
--   (P5) A HELD TALLY TASK keeps its count, its target and its gold; its material frozen at the take is cleared when it names a cut
--        item, so the claim pays the task's pick as the catalogue reads it then (hr_tally_held_pick). The terms trigger refuses every
--        writer that moves a term (1131, Security E-3), so this one statement runs with it disabled, inside this transaction.
--   (P6) A TRAIT PIECE whose base is cut is deleted, worn or free, as a sale deletes one (hr_piece_sell); a worn one's base leaves the
--        worn set in the held-goods block (an unequip, with its triggers). A Hearth Mold is a piece row whose base was never an item: it stays.
-- Each is ONE \`admin\` player_ledger row (intent bench_cut_removed, the place in meta.source); every touched account's heroes move a
-- version. A retry finds nothing and writes nothing. A MONSTER: no pending row pays out on one. A held tally task names its monster
-- through hr_tally_tasks, whose foreign key refuses removing a task a hero holds (tools/gen-tally-tasks.mjs, by design), so a done
-- task of a cut monster is never dropped unpaid. tests/cut-sweep.mjs holds every player table's item, monster and task columns to
-- tools/lib/cut-places.mjs. The §4 at the end proves nothing waits and each place journalled exactly the rows it cleared.
do $$
declare
  c_keep  constant text[] := array[
${lines.join(',\n')}
  ];
  c_why   constant text := 'a catalogue cut clears every pending good of a cut item, each journalled (Tyler 2026-11-29, Delete, journalled)';
  c_where constant jsonb := jsonb_build_object(
${pendingWhere('    ')}
  );
  v_t text; v_w text; v_n bigint; v_cut jsonb := '{}'; v_led jsonb := '{}'; v_users uuid[] := '{}'; v_sids uuid[] := '{}';
  v_job jsonb; r record;
begin
  if cardinality(c_keep) <> ${ids.length}
     or (select md5(string_agg(x, ',' order by x collate "C")) from unnest(c_keep) x) <> ${q(KEEP_MD5)} then
    raise exception 'PRECONDITION: the pending-goods block''s kept list is not the catalogue this file lands (${ids.length} ids, digest ${KEEP_MD5})'; end if;
  -- what waits now, by place, and what this transaction has journalled under the name already (a retry in one transaction)
  for v_t, v_w in select e.key, e.value from jsonb_each_text(c_where) e loop
    if to_regclass('public.' || v_t) is null then
      raise exception 'PRECONDITION: public.% is missing (every pending place stands at the chain end since 1175)', v_t; end if;
    execute format('select count(*) from public.%I h where %s', v_t, v_w) into v_n using c_keep;
    v_cut := v_cut || jsonb_build_object(v_t, v_n);
    select count(*) into v_n from public.player_ledger l
     where l.at = now() and l.kind = 'admin' and l.intent = 'bench_cut_removed' and l.meta->>'source' = v_t;
    v_led := v_led || jsonb_build_object(v_t, v_n);
  end loop;

  -- (P1) trade_jobs: A TOWN JOB STOPS through its own settle (the hero's lock first, as every settle runs)
  for r in select j.user_id, j.slot, j.id, j.recipe, j.face, j.inputs from public.trade_jobs j
            where j.settled_at is null and (j.face <> all (c_keep) or exists (select 1 from jsonb_object_keys(j.inputs) k where k <> all (c_keep)))
            order by j.user_id, j.slot loop
    perform public.hr_hunt_lock(r.user_id, r.slot);
    v_job := public.hr_trade_job_close(r.user_id, r.slot, now(), true);
    if coalesce(v_job->>'ok', '') <> 'true' then
      raise exception 'PRECONDITION: the town job % (%) names a cut item and its own settle refused the stop: %', r.id, r.recipe, v_job; end if;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta)
    values (r.user_id, r.slot, 'admin', 'bench_cut_removed', r.face,
            jsonb_build_object('source', 'trade_jobs', 'job', r.id, 'recipe', r.recipe, 'stopped', true,
                               'cut', (select jsonb_agg(c.x order by c.x) from (select r.face as x union select k from jsonb_object_keys(r.inputs) k) c
                                        where c.x <> all (c_keep)),
                               'result', v_job - 'ok', 'why', c_why));
    v_users := v_users || r.user_id;
  end loop;
  -- (P2) hunt_bag_pending: A CARRY ON ITS WAY is deleted, under the hero's lock (a press and a settle take it: carry_at below is theirs)
  for r in select distinct p.user_id, p.slot from public.hunt_bag_pending p where p.item_id <> all (c_keep) order by 1, 2 loop
    perform public.hr_hunt_lock(r.user_id, r.slot);
    v_sids := v_sids || array(select distinct p.session_id from public.hunt_bag_pending p
                               where p.user_id = r.user_id and p.slot = r.slot and p.item_id <> all (c_keep));
    with d as (delete from public.hunt_bag_pending p where p.user_id = r.user_id and p.slot = r.slot and p.item_id <> all (c_keep)
               returning p.id, p.session_id, p.user_id, p.slot, p.item_id, p.qty, p.lands_at)
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
    select d.user_id, d.slot, 'admin', 'bench_cut_removed', d.item_id, -d.qty,
           jsonb_build_object('source', 'hunt_bag_pending', 'units', d.qty, 'session', d.session_id, 'lands_at', d.lands_at, 'why', c_why)
      from d order by d.id;
    v_users := v_users || r.user_id;
  end loop;
  -- (P3) hunt_equip_pending: A PIECE ON ITS WAY is deleted (a take-off, item null, names no item and stays)
  for r in select distinct e.user_id, e.slot from public.hunt_equip_pending e where e.item_id <> all (c_keep) order by 1, 2 loop
    perform public.hr_hunt_lock(r.user_id, r.slot);
    v_sids := v_sids || array(select distinct e.session_id from public.hunt_equip_pending e
                               where e.user_id = r.user_id and e.slot = r.slot and e.item_id <> all (c_keep));
    with d as (delete from public.hunt_equip_pending e where e.user_id = r.user_id and e.slot = r.slot and e.item_id <> all (c_keep)
               returning e.id, e.session_id, e.user_id, e.slot, e.equip_slot, e.item_id, e.lands_at)
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
    select d.user_id, d.slot, 'admin', 'bench_cut_removed', d.item_id, -1,
           jsonb_build_object('source', 'hunt_equip_pending', 'units', 1, 'equip_slot', d.equip_slot, 'session', d.session_id,
                              'lands_at', d.lands_at, 'why', c_why)
      from d order by d.id;
    v_users := v_users || r.user_id;
  end loop;
  -- the sessions a line or a piece left (their heroes' locks held): carry_at is the earliest still on its way (1175's rule), and the
  -- version moves as a press's does
  update public.hunt_sessions s
     set carry_at = (select min(x.at) from (select min(p.lands_at) as at from public.hunt_bag_pending p where p.session_id = s.id
                                            union all select min(e.lands_at) from public.hunt_equip_pending e where e.session_id = s.id) x),
         version = s.version + 1
   where s.id = any (v_sids) and s.ended_at is null;
  -- (P4) player_key_ring: A CUT KEY is deleted
  for r in select distinct k.user_id from public.player_key_ring k where k.item_id <> all (c_keep) loop
    with d as (delete from public.player_key_ring k where k.user_id = r.user_id and k.item_id <> all (c_keep)
               returning k.user_id, k.slot, k.item_id, k.qty)
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
    select d.user_id, d.slot, 'admin', 'bench_cut_removed', d.item_id, -d.qty,
           jsonb_build_object('source', 'player_key_ring', 'units', d.qty, 'why', c_why)
      from d order by d.slot, d.item_id;
    v_users := v_users || r.user_id;
  end loop;
  -- (P5) hero_tally_tasks: A HELD TASK'S FROZEN MATERIAL is cleared; its count, target and gold stay
  if (v_cut->>'hero_tally_tasks')::bigint > 0 then
    alter table public.hero_tally_tasks disable trigger hr_tally_task_terms;
    for r in select distinct t.user_id from public.hero_tally_tasks t where t.reward_item <> all (c_keep) loop
      with w as (select t.user_id, t.slot, t.place, t.task_id, t.reward_item, t.reward_qty, t.kills, t.target, t.done_at
                   from public.hero_tally_tasks t where t.user_id = r.user_id and t.reward_item <> all (c_keep)),
           d as (update public.hero_tally_tasks t set reward_item = null, reward_qty = null
                   from w where t.user_id = r.user_id and t.slot = w.slot and t.place = w.place
                 returning w.user_id, w.slot, w.place, w.task_id, w.reward_item, w.reward_qty, w.kills, w.target, w.done_at)
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
      select d.user_id, d.slot, 'admin', 'bench_cut_removed', d.reward_item, -d.reward_qty,
             jsonb_build_object('source', 'hero_tally_tasks', 'units', d.reward_qty, 'task', d.task_id, 'place', d.place,
                                'kills', d.kills, 'target', d.target, 'done', d.done_at is not null, 'why', c_why)
        from d order by d.slot, d.place;
      v_users := v_users || r.user_id;
    end loop;
    alter table public.hero_tally_tasks enable trigger hr_tally_task_terms;
  end if;
  -- (P6) trait_pieces: A PIECE OF A CUT BASE is deleted, worn or free
  --      (a Hearth Mold's base is its own, no hr_items row, so no list cuts it)
  for r in select distinct t.user_id from public.trait_pieces t where t.base <> all (c_keep) and t.base <> all (${OWN_BASES_SQL}) loop
    with d as (delete from public.trait_pieces t where t.user_id = r.user_id and t.base <> all (c_keep) and t.base <> all (${OWN_BASES_SQL})
               returning t.id, t.user_id, t.found_slot, t.worn_slot, t.worn_equip_slot, t.base, t.rarity, t.traits, t.signature, t.hunt_id)
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
    select d.user_id, coalesce(d.worn_slot, d.found_slot), 'admin', 'bench_cut_removed', d.base, -1,
           jsonb_build_object('source', 'trait_pieces', 'units', 1, 'piece', d.id, 'rarity', d.rarity, 'traits', d.traits,
                              'signature', d.signature, 'hunt', d.hunt_id, 'worn', d.worn_equip_slot, 'why', c_why)
      from d order by d.id;
    v_users := v_users || r.user_id;
  end loop;

  -- the touched accounts' heroes move a version: a proposal read before this file is stale
  update public.player_state s set version = s.version + 1, updated_at = now() where s.user_id = any (v_users);

  -- §4: no place still names a cut item, and each journalled exactly the rows it cleared (a job: the one it stopped)
  for v_t, v_w in select e.key, e.value from jsonb_each_text(c_where) e loop
    execute format('select count(*) from public.%I h where %s', v_t, v_w) into v_n using c_keep;
    if v_n <> 0 then raise exception 'VERIFY: % pending row(s) of public.% still name a cut item after the sweep', v_n, v_t; end if;
    select count(*) into v_n from public.player_ledger l
     where l.at = now() and l.kind = 'admin' and l.intent = 'bench_cut_removed' and l.meta->>'source' = v_t;
    if v_n - (v_led->>v_t)::bigint <> (v_cut->>v_t)::bigint then
      raise exception 'VERIFY: public.% had % pending row(s) of a cut item and journalled %', v_t, v_cut->>v_t, v_n - (v_led->>v_t)::bigint; end if;
  end loop;
  raise notice 'pending cut: a cut item''s pending rows cleared, each journalled (%)', v_cut;
end $$;
`;
  /* FAIL GENERATION, not the apply: every place tools/lib/cut-places.mjs names has its step here, and the held block's seven are its */
  for (const p of PENDING) {
    if (!sql.includes(`  -- (${p.step}) ${p.table}: `) || !sql.includes(`'source', '${p.table}'`)) cutPlacesDie(`the pending block has no step (${p.step}) for ${p.table}`);
  }
  if (!heldGoodsBlock().includes(`c_tabs constant text[] := array[${HELD.map(q).join(', ')}];`)) cutPlacesDie('the held-goods block\'s seven places are not tools/lib/cut-places.mjs HELD');
  return sql;
}

/* NOTHING PENDING STRANDED, VERIFIED: after the replace, no pending place names an item hr_items no longer has (the same predicates). */
function pendingStrandedVerify() {
  return `
-- ── NOTHING PENDING STRANDED, VERIFIED (§4 of THE CUT'S PENDING GOODS above; tools/lib/cut-places.mjs) ──
-- No pending place names an item hr_items no longer has: a carry or a piece on its way, a key on the ring, a held task's frozen
-- material, an open town job's goods or inputs, a Trait piece's base. Each predicate is the block's own, read against hr_items.
do $$
declare v_t text; v_w text; v_n bigint; v_ids text[];
begin
  select array_agg(i.item_id) into v_ids from public.hr_items i;
  if (select md5(string_agg(x, ',' order by x collate "C")) from unnest(v_ids) x) <> ${q(KEEP_MD5)} then
    raise exception 'VERIFY: hr_items is not the list the pending-goods block kept (expected digest ${KEEP_MD5})'; end if;
  for v_t, v_w in select e.key, e.value from jsonb_each_text(jsonb_build_object(
${pendingWhere('      ')}
    )) e loop
    execute format('select count(*) from public.%I h where %s', v_t, v_w) into v_n using v_ids;
    if v_n <> 0 then raise exception 'VERIFY: % pending row(s) of public.% name an item this catalogue removes', v_n, v_t; end if;
  end loop;
end $$;
`;
}

/* THE HANDS (2026-12-23): a weapon that turns two-handed under a hero already wearing a shield would refuse that hero's next change of gear
   (hr_apply reads the worn pair after its own ops). None is worn, so the file stops instead of leaving a pair: a person unequips it first. */
function handsVerify() {
  return `
-- ── TWO HANDS, VERIFIED (§4): the ${TWO_HANDED.length} two-handed weapons of the source and no other, and no hero wears one beside an off-hand ──
do $$
declare v_n bigint; v_ids text;
begin
  if (select md5(string_agg(i.item_id, ',' order by i.item_id collate "C")) from public.hr_items i where i.two_handed) is distinct from ${q(TWO_HANDED_MD5)} then
    raise exception 'VERIFY: hr_items.two_handed is not the source''s list (expected digest ${TWO_HANDED_MD5})'; end if;
  if to_regclass('public.player_equipment') is not null then
    select count(*), string_agg(distinct w.item_id, ', ') into v_n, v_ids
      from public.player_equipment w join public.hr_items i on i.item_id = w.item_id and i.two_handed
     where w.equip_slot = 'weapon' and exists (select 1 from public.player_equipment o
                                                where o.user_id = w.user_id and o.slot = w.slot and o.equip_slot = 'shield');
    if v_n <> 0 then raise exception 'VERIFY: % hero(es) wear a two-handed weapon beside an off-hand (%)', v_n, left(v_ids, 300); end if;
  end if;
end $$;
`;
}

/* ONE VINE PLAYED TO ITS WITHER (2026-10-26, CLAUDE.md §4): the regrowing crop with the smallest limit is harvested
   through the real hr_farm_harvest as a probe player: it grows back `limit` times, withers on harvest limit+1 and the
   plot is empty. Every probe row is rolled back. */
function witherProbe() {
  /* the smallest limit, then the least XP (the probe hero's day budget must not refuse a harvest) */
  const vine = crops.filter((r) => r.regrows)
    .sort((a, b2) => a.regrow_limit - b2.regrow_limit || a.xp * a.yield_max - b2.xp * b2.yield_max || (a.crop_id < b2.crop_id ? -1 : 1))[0];
  if (!vine) return '';
  return `
-- ── A regrowing plot withers after regrow_limit + 1 harvests (executed, rolled back) ──
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-00000127c001';
  v jsonb; i int;
begin
  if to_regprocedure('public.hr_farm_harvest(integer,integer,uuid)') is null or to_regclass('public.account_farm_plots') is null then
    raise exception 'the wither probe needs hr_farm_harvest and account_farm_plots (2026-12-14-shared-farm.sql)'; end if;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'catalogue wither probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'wither probe: hr_create_character(0) refused: %', v; end if;
    insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by)
      values (v_u, 0, ${q(vine.crop_id)}, now() - interval '2000 hours', '{}', 0, 0);
    for i in 1 .. ${vine.regrow_limit + 1} loop
      update public.account_farm_plots set planted_at = now() - interval '2000 hours' where user_id = v_u and plot_idx = 0;
      v := public.hr_farm_harvest(0, 0, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'wither probe: harvest % of ${vine.crop_id} answered %', i, v; end if;
      if (i <= ${vine.regrow_limit}) <> ((v->>'regrew') = 'true') or (i > ${vine.regrow_limit}) <> ((v->>'withered') = 'true') then
        raise exception 'wither probe: harvest % of ${vine.regrow_limit + 1} answered % (it must regrow ${vine.regrow_limit} times, then wither)', i, v; end if;
    end loop;
    if exists (select 1 from public.account_farm_plots where user_id = v_u) then
      raise exception 'wither probe: the plot is not empty after the wither'; end if;
    raise exception using errcode = 'HR8A7', message = 'wither probe complete - rolling back';
  exception when sqlstate 'HR8A7' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.account_farm_plots where user_id = v_u)
     or exists (select 1 from public.player_ledger where user_id = v_u) then
    raise exception 'wither probe LEAKED a probe row'; end if;
  raise notice 'wither probe: ${vine.crop_id} regrows ${vine.regrow_limit} times, then withers and clears the plot';
end $$;
`;
}

// ── 4b. Emit the ITEM → BUFF catalogue (its own migration file) ───────────
const BUFF_DIGEST = createHash('sha256').update(JSON.stringify(itemBuffs)).digest('hex');
const sqlItemBuffs = `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — hr_item_buffs, THE ITEM → BUFF CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-catalogues.mjs from src/data/items.js + the
--   src/core/buffs.js BUFFS_DEF vocabulary. Any hand edit is reverted by the
--   next generation and FAILS \`node tools/gen-catalogues.mjs --check\`, which is
--   a preflight in tests/run-sql-tests.mjs and tests/run-smoke.mjs.
--
--   catalogue digest: ${BUFF_DIGEST}
--   rows: ${itemBuffs.length} buff foods across ${BUFF_TYPES.length} types (${BUFF_TYPES.join(', ') || 'none'})
--
-- WHAT THIS IS FOR. hr_apply's \`buff_apply\` delta key carries ONE field — the
-- ITEM ID — and resolves the effect HERE, under the character lock, from the
-- server's own row. Nothing about a buff is representable in the delta: not the
-- type, not the magnitude, not the duration, and above all not the expiry, which
-- is stamped from now() + duration_ms. A client that names an item with no row
-- is refused \`bad_buff_item\`.
--
-- WHY A TABLE AND NOT A LITERAL. The same reason as every other catalogue in
-- this schema: a hand-typed item→buff list in PL/pgSQL is the data double-copy
-- this repo has already been burned by, and the first balance change would make
-- the tooltip and the engine disagree with nobody able to see it.
--
-- APPLY ORDER: 2026-08-11-catalogue.generated.sql (hr_items) → THIS FILE →
--              2026-09-13-consumable-buffs.sql (which FAILS CLOSED without it).
--
-- SAFE TO RE-RUN. Rows are replaced wholesale in one statement pair, so a
-- DELETED buff food really disappears — an upsert-only generator leaves a ghost
-- row behind, and a ghost is a hole in the allowlist this table exists to be.
-- ════════════════════════════════════════════════════════════════════════

do $$
begin
  if to_regclass('public.hr_items') is null then
    raise exception 'hr_items is missing — apply 2026-08-11-catalogue.generated.sql first';
  end if;
end $$;

create table if not exists public.hr_item_buffs (
  item_id     text primary key,
  type        text    not null,
  -- numeric, not int: a magnitude is a PERCENT for most types and a FLAT count
  -- for farm_yield/defense (src/core/buffs.js BUFFS_DEF isFlat), and a designer
  -- authoring 2.5% must not be silently truncated to 2 by the catalogue.
  magnitude   numeric not null check (magnitude > 0),
  duration_ms bigint  not null check (duration_ms > 0)
);

-- Wholesale replace. One transaction with the insert below it.
delete from public.hr_item_buffs;

${itemBuffs.length ? `insert into public.hr_item_buffs (item_id, type, magnitude, duration_ms) values
${valuesBlock(itemBuffs, (r) => `  (${q(r.item_id)},${q(r.type)},${n(r.magnitude)},${n(r.duration_ms)})`)};` : '-- no food carries a long buff (tools/gen-catalogues.mjs BUFF_FOODS): the list is empty on purpose'}

-- ── RLS + grants. World-readable (the client renders the same data out of
--    src/data/items.js anyway), writable by NOBODY but the migration owner.
--    Revoke BEFORE grant, and revoke what Supabase's default ACL hands
--    anon/authenticated/service_role on a new table — TRUNCATE included.
do $$
begin
  alter table public.hr_item_buffs enable row level security;
  revoke all on public.hr_item_buffs from public, anon, authenticated, service_role;
  grant select on public.hr_item_buffs to anon, authenticated, service_role;
  drop policy if exists "hr_item_buffs readable" on public.hr_item_buffs;
  create policy "hr_item_buffs readable" on public.hr_item_buffs for select using (true);
end $$;

-- ── Self-verification ────────────────────────────────────────────────────
do $$
declare v_n int; v_bad int;
begin
  select count(*) into v_n from public.hr_item_buffs;
  if v_n <> ${itemBuffs.length} then
    raise exception 'hr_item_buffs has % rows, generator emitted ${itemBuffs.length}', v_n;
  end if;

  -- CATALOGUE PARITY. Every buff food must be a real item, or hr_apply would
  -- hold a buff for an id the bag can never contain and the eat path could never
  -- reach — a control that reads as present in review and fires for nobody.
  select count(*) into v_bad from public.hr_item_buffs b
   where not exists (select 1 from public.hr_items i where i.item_id = b.item_id);
  if v_bad > 0 then raise exception '% buff foods are not in hr_items', v_bad; end if;

  -- THE VOCABULARY, asserted against the rows that actually landed. The
  -- generator already refused an unknown type in JS; this is the DATABASE's own
  -- check, and the two do not share an input (JS reads src/core/buffs.js, this
  -- reads the table), which is the only way a row that validated at generation
  -- time but did not INSERT is caught.
  select count(*) into v_bad from public.hr_item_buffs
   where type <> all (array[${BUFF_TYPES.map((t) => q(t)).join(',')}]::text[]);
  if v_bad > 0 then
    raise exception '% buff rows carry a type the engine cannot pay', v_bad;
  end if;

  -- NO ROW MAY EXCEED THE SERVER'S EXPIRY CAP. hr_apply clamps \`until\` to
  -- now() + ${BUFF_MAX_MS} ms; a longer duration could never be delivered in full and would
  -- make the tooltip a promise the server refuses to hold.
  select count(*) into v_bad from public.hr_item_buffs where duration_ms > ${BUFF_MAX_MS};
  if v_bad > 0 then
    raise exception '% buff foods last longer than the server''s ${BUFF_MAX_MS} ms expiry cap', v_bad;
  end if;

  -- No client write policy, and no client write grant.
  select count(*) into v_bad from pg_policies
   where schemaname = 'public' and tablename = 'hr_item_buffs'
     and cmd in ('INSERT','UPDATE','DELETE','ALL');
  if v_bad > 0 then raise exception '% write policies on hr_item_buffs', v_bad; end if;
  select count(*) into v_bad from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'hr_item_buffs'
     and grantee in ('anon','authenticated','service_role','PUBLIC')
     and privilege_type <> 'SELECT';
  if v_bad > 0 then raise exception '% client write grants on hr_item_buffs', v_bad; end if;

  raise notice 'hr_item_buffs OK — % rows, digest ${BUFF_DIGEST}', v_n;
end $$;
`;

// ── 4c. Emit the ROOM RUNG → PERK catalogue (its own migration file) ──────
// src/data/perks.js is ITSELF generated (tools/gen-perks.mjs, from the ROOMS
// table in src/legacy.js, `--check`ed in the smoke preflight), so this is the
// THIRD link of one chain and not a second authoring site: legacy.js ROOMS →
// perks.js ROOM_PERKS → hr_room_perks. A designer still changes exactly one
// number in exactly one place, and two guards fail if any link goes stale.
const { ROOM_PERKS, ROOM_PERK_KEYS } = await imp('src/data/perks.js');
/* The server's fuse on how far a perk stack may stretch a buff, mirrored from
   hr_apply's c_buff_scale_max (2026-09-13-buff-cellar-scale.sql): scale =
   1 + bonus, capped at 2×. A rung that SOLD more duration than the server will
   ever pay is a tooltip lie, so it fails generation rather than shipping. */
const BUFF_SCALE_MAX_BONUS = 1;
const roomPerkKeys = new Set(ROOM_PERK_KEYS);
const roomPerks = [];
for (const room of Object.keys(ROOM_PERKS).sort()) {
  const rungs = ROOM_PERKS[room];
  if (!Array.isArray(rungs) || rungs.length === 0) {
    die(`room "${room}" has no rungs in src/data/perks.js — an empty ladder reads as "this room pays `
      + 'nothing" to every server-side consumer');
  }
  rungs.forEach((rung, i) => {
    for (const [k, v] of Object.entries(rung)) {
      if (!roomPerkKeys.has(k)) {
        die(`room "${room}" rung ${i + 1} carries perk key ${JSON.stringify(k)}, which is not in `
          + 'ROOM_PERK_KEYS — the generated file and its own vocabulary disagree');
      }
      if (!Number.isFinite(v)) {
        die(`room "${room}" rung ${i + 1} key "${k}" is ${JSON.stringify(v)} — a perk magnitude must be `
          + 'a finite number');
      }
    }
    // Canonical key order, so the emitted jsonb is byte-stable across runs.
    const canonicalRung = {};
    for (const k of Object.keys(rung).sort()) canonicalRung[k] = rung[k];
    roomPerks.push({ room_id: room, level: i + 1, perks: canonicalRung });
  });
}
// THE ONE KEY POSTGRES ACTUALLY READS TODAY, checked as such. The table carries
// every room because a filtered copy is the shape that goes stale in silence,
// but buffDuration is the only key hr_apply prices, so it is the only one whose
// absence or excess is fatal here.
const cellarRungs = roomPerks.filter((r) => r.room_id === 'cellar');
if (cellarRungs.length === 0) {
  die('no `cellar` room in src/data/perks.js — hr_apply would price every buff at scale 1.0 while the '
    + 'shop sold five rungs of "Food buffs last longer". A catalogue that is silently empty is the '
    + 'always-null probe this repo has been bitten by nine times.');
}
let prevBuffDuration = -Infinity;
for (const r of cellarRungs) {
  const bd = r.perks.buffDuration;
  if (!Number.isFinite(bd) || bd <= 0) {
    die(`cellar rung ${r.level} has buffDuration ${JSON.stringify(bd)} — every Cellar rung must sell a `
      + 'positive amount of duration, or a player pays gold for a rung the server prices at nothing');
  }
  if (bd > BUFF_SCALE_MAX_BONUS) {
    die(`cellar rung ${r.level} sells buffDuration ${bd}, above the server's ${BUFF_SCALE_MAX_BONUS} `
      + 'cap — hr_apply would clamp it and the shop line would promise minutes the server refuses to '
      + `hold. Author it at or below ${BUFF_SCALE_MAX_BONUS}, or raise c_buff_scale_max first.`);
  }
  if (bd < prevBuffDuration) {
    die(`cellar rung ${r.level} sells LESS duration (${bd}) than the rung below it (${prevBuffDuration}) `
      + '— a rung payload REPLACES the one below it, so upgrading would take the bonus away');
  }
  prevBuffDuration = bd;
}
const ROOM_PERK_DIGEST = createHash('sha256').update(JSON.stringify(roomPerks)).digest('hex');
const ROOM_IDS = [...new Set(roomPerks.map((r) => r.room_id))];
const sqlRoomPerks = `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — hr_room_perks, THE ROOM RUNG → PERK CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-catalogues.mjs from src/data/perks.js (hand-authored
--   since the old client was deleted, 2026-10-17). Any hand edit here is
--   reverted by the next generation and
--   FAILS \`node tools/gen-catalogues.mjs --check\`, a preflight in
--   tests/run-sql-tests.mjs and tests/run-smoke.mjs.
--
--   catalogue digest: ${ROOM_PERK_DIGEST}
--   rows: ${roomPerks.length} rung payloads across ${ROOM_IDS.length} rooms (${ROOM_IDS.join(', ')})
--
-- WHAT THIS IS FOR. hr_farm_plot_cap reads the GARDEN's \`farmPlots\` (the extra
-- farm beds every character of the account may plant; 2026-12-01-garden-beds.sql).
-- hr_apply prices the CELLAR's \`buffDuration\` when it stamps a
-- buff segment's \`until\` (2026-09-13-buff-cellar-scale.sql): the scale is read
-- HERE, under the character lock, from the server's own row — never from the
-- delta, which has no key for it and is refused \`bad_buff_shape\` if it invents
-- one. The other rooms are carried because a FILTERED copy of a balance table is
-- the shape that goes stale in silence; the JS engines still read
-- src/data/perks.js directly, and both sides therefore move together.
--
-- A RUNG PAYLOAD REPLACES THE RUNG BELOW IT (getBonus reads \`levels[lv-1]\`,
-- never a sum), so each row restates every key it keeps. Read it that way.
--
-- APPLY ORDER: anywhere after supabase/schema.sql; BEFORE
--              2026-09-13-buff-cellar-scale.sql, which FAILS CLOSED without it.
--
-- SAFE TO RE-RUN. Rows are replaced wholesale in one statement pair, so a
-- DELETED room really disappears — an upsert-only generator leaves a ghost row
-- behind, and a ghost rung is a bonus nobody can see being paid.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.hr_room_perks (
  room_id text  not null,
  level   int   not null check (level >= 1),
  -- The rung's whole payload, verbatim. jsonb rather than a key/value row per
  -- perk: the payload IS the unit of replacement in the game's own model, and
  -- splitting it here would let a reader reassemble a rung that never existed.
  perks   jsonb not null check (jsonb_typeof(perks) = 'object'),
  primary key (room_id, level)
);

-- Wholesale replace. One transaction with the insert below it.
delete from public.hr_room_perks;

insert into public.hr_room_perks (room_id, level, perks) values
${valuesBlock(roomPerks, (r) => `  ('${r.room_id}',${r.level},'${JSON.stringify(r.perks).replace(/'/g, "''")}'::jsonb)`)};

-- ── RLS + grants. World-readable (the client renders the same ladder out of
--    src/data/perks.js anyway), writable by NOBODY but the migration owner.
--    Revoke BEFORE grant, and revoke what Supabase's default ACL hands
--    anon/authenticated/service_role on a new table — TRUNCATE included.
do $$
begin
  alter table public.hr_room_perks enable row level security;
  revoke all on public.hr_room_perks from public, anon, authenticated, service_role;
  grant select on public.hr_room_perks to anon, authenticated, service_role;
  drop policy if exists "hr_room_perks readable" on public.hr_room_perks;
  create policy "hr_room_perks readable" on public.hr_room_perks for select using (true);
end $$;

-- ── Self-verification ────────────────────────────────────────────────────
do $$
declare v_n int; v_bad int; v_top numeric;
begin
  select count(*) into v_n from public.hr_room_perks;
  if v_n <> ${roomPerks.length} then
    raise exception 'hr_room_perks has % rows, generator emitted ${roomPerks.length}', v_n;
  end if;

  -- THE LADDER IS CONTIGUOUS FROM 1. hr_apply clamps a stored rung to what
  -- exists here; a hole would make an owned rung read as the rung below it.
  select count(*) into v_bad from (
    select room_id, count(*) as n, min(level) as lo, max(level) as hi
      from public.hr_room_perks group by room_id) t
   where t.lo <> 1 or t.hi <> t.n;
  if v_bad > 0 then raise exception '% rooms have a non-contiguous rung ladder', v_bad; end if;

  -- THE CELLAR, the one room a SQL body prices. Its absence is not a smaller
  -- bonus, it is a perk the player bought and the server never pays.
  select count(*) into v_bad from public.hr_room_perks
   where room_id = 'cellar' and (perks->>'buffDuration') is null;
  if v_bad > 0 then
    raise exception '% cellar rungs carry no buffDuration — the shop sells duration the server '
                    'would price at nothing', v_bad;
  end if;
  select max((perks->>'buffDuration')::numeric) into v_top
    from public.hr_room_perks where room_id = 'cellar';
  if v_top is null then raise exception 'no cellar rungs in hr_room_perks'; end if;
  if v_top > ${BUFF_SCALE_MAX_BONUS} then
    raise exception 'the top cellar rung sells % duration, above the server cap of ${BUFF_SCALE_MAX_BONUS} '
                    '— hr_apply would clamp it and the shop line would be a lie', v_top;
  end if;

  -- THE GARDEN, the second room a SQL body reads (hr_farm_plot_cap): every rung
  -- sells a whole, positive number of beds, never fewer than the rung below.
  select count(*) into v_bad from public.hr_room_perks g
   where g.room_id = 'garden'
     and (jsonb_typeof(g.perks->'farmPlots') is distinct from 'number'
          or (g.perks->>'farmPlots')::numeric <> floor((g.perks->>'farmPlots')::numeric)
          or (g.perks->>'farmPlots')::numeric < 1
          or (g.perks->>'farmPlots')::numeric < coalesce((select (b.perks->>'farmPlots')::numeric
               from public.hr_room_perks b where b.room_id = 'garden' and b.level = g.level - 1), 0));
  if v_bad > 0 then raise exception '% garden rungs sell no whole, rising number of farm beds', v_bad; end if;

  -- A HOME NEVER GRANTS XP OR A RESOURCE ADVANTAGE (Master Design Reference §9,
  -- 2026-10-14; Security C3): no rung may carry an XP, yield or Rested key.
  select count(*) into v_bad from public.hr_room_perks
   where perks ?| array['allXP','combatXP','farmYield','restedXp','rested','restedCap']
      or exists (select 1 from jsonb_object_keys(perks) k where k like 'yield\\_%');
  if v_bad > 0 then
    raise exception '% room rung(s) grant XP, yield or Rested — a home never does (§9)', v_bad;
  end if;

  -- No client write policy, and no client write grant.
  select count(*) into v_bad from pg_policies
   where schemaname = 'public' and tablename = 'hr_room_perks'
     and cmd in ('INSERT','UPDATE','DELETE','ALL');
  if v_bad > 0 then raise exception '% write policies on hr_room_perks', v_bad; end if;
  select count(*) into v_bad from information_schema.role_table_grants
   where table_schema = 'public' and table_name = 'hr_room_perks'
     and grantee in ('anon','authenticated','service_role','PUBLIC')
     and privilege_type <> 'SELECT';
  if v_bad > 0 then raise exception '% client write grants on hr_room_perks', v_bad; end if;

  raise notice 'hr_room_perks OK — % rows, digest ${ROOM_PERK_DIGEST}', v_n;
end $$;
`;

/* THE FOURTH GENERATED FILE RETIRED (lane/bench-cut-server, 2026-11-28; 09-crafting.md 4.17): hr_bench_inputs(), what one action of
   each bench consumed, left the server with the bench (1079-one-town-work-cut.sql drops it). The one artisan run the cut keeps, the
   Great Hearth's fuel run, burns the one item its id names (hr_hearth_fuel_of, a rule, not a catalogue), so no recipe list is embedded
   in any function body and a ground pack's recipes move no frame (tools/pack/ship.mjs: the four staged packs shipped only with a world
   move of this file). Its last file, 2027-05-22-cookbook-cut-bench-inputs.generated.sql, stays APPLIED history; nothing renders it. */

/* THE FIFTH GENERATED FILE (lane c-town-defaults, 2026-10-25): WHAT A HERO'S UNSET BAR OPTIONS ARE. Out of a hunt (and
   before a hunt's first settle) hr_hunt_settings_view read target, stance, distance and chase as null: the catalogue has
   no default for them (hr_hunt_set_options), because the ENGINE picks them at spawn from the hero's role and its party
   (src/core/hunt-spawn.js heroSetup over src/core/hunt/roles.js defaultSettings). Tyler 2026-10-25: the whole bar is
   configurable in town, so the server must show that pick. Derived HERE by calling the engine's own defaultSettings, per
   role, for the only three party situations it distinguishes (alone; a party with a Melee seat; a party without one),
   and every party composition up to one past PARTY.maxSize is replayed through it: if the engine ever reads more than
   those two facts, this generator dies instead of letting the server and the engine disagree. A function, not a table. */
const { defaultSettings } = await imp('src/core/hunt/roles.js');
const { HUNT_ROLES: ROLE_ROWS } = await imp('src/data/hunt-roles.js');
const { PARTY } = await imp('src/data/party.js');
const OUT_ROLE_DEFAULTS = join(ROOT, 'supabase', 'migrations', '2628-javelin-role-defaults.generated.sql');
const ROLE_IDS = Object.keys(ROLE_ROWS).sort();
const optsOf = (d) => ({ chase: d.chase, distance: d.dist, stance: d.stance, target_mode: d.tmode });
/* THE SERVER'S RULE (hr_hunt_role_default, 2027-01-25-town-defaults.sql), stated once more here so it can be proved. */
/* A FRONT: a melee seat, or one that leads without being one (the Off-Tank). The row's `melee` flag says it, the key the server's rule reads. */
const frontOf = (r) => ROLE_ROWS[r].melee === true || ROLE_ROWS[r].leads === true;
const variantOf = (party) => (party.length <= 1 ? 'solo' : party.some(frontOf) ? 'party' : 'party_nomelee');
const roleDefaults = {};
for (const role of ROLE_IDS) {
  const row = { melee: frontOf(role), solo: optsOf(defaultSettings(role, [role])) };
  const melee = ROLE_IDS.find(frontOf);
  const other = ROLE_IDS.find((r) => !frontOf(r));
  if (!melee || !other) die('role defaults: the roles need a Melee and a non-Melee one');
  row.party = optsOf(defaultSettings(role, [role, melee]));
  if (!row.melee) row.party_nomelee = optsOf(defaultSettings(role, [role, other]));
  roleDefaults[role] = row;
}
{
  /* every multiset of the other seats, 0 .. PARTY.maxSize of them (one past the cap: "maybe 5 later") */
  const seats = (n, from) => (n === 0 ? [[]] : ROLE_IDS.slice(from).flatMap((r, i) => seats(n - 1, from + i).map((s) => [r, ...s])));
  for (const role of ROLE_IDS) {
    for (let n = 0; n <= PARTY.maxSize; n++) {
      for (const others of seats(n, 0)) {
        const party = [role, ...others];
        const want = JSON.stringify(optsOf(defaultSettings(role, party)));
        const got = JSON.stringify(roleDefaults[role][variantOf(party)]);
        if (want !== got) die(`role defaults: defaultSettings(${role}, [${party}]) = ${want}, the server's ${variantOf(party)} row says ${got}: `
          + 'the engine reads more than "alone / a Melee seat"; change hr_hunt_role_default with it');
      }
    }
  }
}
const roleDefaultsJson = JSON.stringify(Object.fromEntries(ROLE_IDS.map((r) => [r, roleDefaults[r]])));
const ROLE_DEFAULTS_DIGEST = createHash('sha256').update(roleDefaultsJson).digest('hex');
const sqlRoleDefaults = `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — hr_hunt_role_defaults(), A HERO'S BAR OPTIONS IT NEVER SET  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-catalogues.mjs by calling the engine's own defaultSettings
--   (src/core/hunt/roles.js, read by src/core/hunt-spawn.js heroSetup) for every role of
--   src/data/hunt-roles.js. Any hand edit here is reverted by the next generation and FAILS
--   \`node tools/gen-catalogues.mjs --check\`, a preflight in tests/run-sql-tests.mjs and
--   tests/run-smoke.mjs. The generator also replays every party up to ${PARTY.maxSize + 1} heroes
--   through the engine and dies if the three situations below stop covering it.
--
--   catalogue digest: ${ROLE_DEFAULTS_DIGEST}
--   roles: ${ROLE_IDS.length} (${ROLE_IDS.join(', ')})
--
-- WHAT THIS IS FOR. hr_hunt_settings_view (2027-01-25-town-defaults.sql): target_mode,
-- stance, distance and chase the hero never set read the value the engine would play,
-- in town and before a hunt's first settle: { role: { melee, solo, party, party_nomelee? } }
-- (solo = alone; party = a party with a Melee seat; party_nomelee = one without), read
-- through hr_hunt_role_default. Server-only.
--
-- THE STYLES (the decision audit, 2026-12-22): the tank Defensive, everyone else Offensive (src/data/rule-subjects.js
-- ROLE_DEFAULTS). THE DISTANCES (Tyler 2026-12-23): healer 3, Mage 4, were 5 and 6. Restates
-- 1621-party-styles-role-defaults.generated.sql, which stays as applied.
--
-- APPLY ORDER: the sequence in this file's name, with the hr-accrue that plays the same defaults. SAFE TO RE-RUN.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_hunt_role_defaults()
returns jsonb language sql immutable parallel safe set search_path = public, pg_catalog as $$
  select '${roleDefaultsJson.replace(/'/g, "''")}'::jsonb
$$;

-- ── Grants: the server's alone (revoke before nothing is granted) ─────────
do $$
begin
  revoke all on function public.hr_hunt_role_defaults() from public, anon, authenticated, service_role;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    revoke all on function public.hr_hunt_role_defaults() from hr_engine;
  end if;
  if exists (select 1 from pg_roles where rolname = 'hr_tick') then
    revoke all on function public.hr_hunt_role_defaults() from hr_tick;
  end if;
end $$;

-- ── Self-verification ────────────────────────────────────────────────────
do $$
declare v_n int; v_bad text;
begin
  select count(*) into v_n from jsonb_object_keys(public.hr_hunt_role_defaults());
  if v_n <> ${ROLE_IDS.length} then
    raise exception 'hr_hunt_role_defaults() holds % roles, the generator emitted ${ROLE_IDS.length}', v_n;
  end if;
  -- Every situation names a real target mode, a stance of the option catalogue, a distance inside its limits, a boolean chase.
  select string_agg(r.key || '.' || v.key, ', ') into v_bad
    from jsonb_each(public.hr_hunt_role_defaults()) r, jsonb_each(r.value) v
   where v.key <> 'melee'
     and (not exists (select 1 from public.hr_hunt_target_modes t where t.mode = v.value->>'target_mode')
          or not exists (select 1 from public.hr_hunt_set_options o where o.opt = 'stance' and o.vals @> array[v.value->>'stance'])
          or jsonb_typeof(v.value->'distance') <> 'number'
          or (v.value->>'distance')::int not between public.hr_hunt_limit('distance_min') and public.hr_hunt_limit('distance_max')
          or jsonb_typeof(v.value->'chase') <> 'boolean');
  if v_bad is not null then raise exception 'hr_hunt_role_defaults() has bad situations: %', v_bad; end if;
  if has_function_privilege('anon', 'public.hr_hunt_role_defaults()', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_role_defaults()', 'execute') then
    raise exception 'hr_hunt_role_defaults() is executable by a client role';
  end if;
  raise notice 'hr_hunt_role_defaults OK — % roles, digest ${ROLE_DEFAULTS_DIGEST}', v_n;
end $$;
`;

/* THE SIXTH GENERATED FILE (lane c-carry-in, 2026-11-02): WHICH RUNES A SPELL CAN CAST. hr_hunt_settings_view's `usable` must
   strike a rune spell exactly when the engine would not cast it (src/core/hunt/abilities.js runeFor): a rune of the spell's
   FAMILY, any tier, whose version the hero's level in the spell's skill has unlocked. The family, the tiers' levels and the
   discipline's skill are the data's and no catalogue carries them, so they are derived HERE from the same calls the
   engine makes (isRune / runeTierOf, versionLevel, abilitySkill). A function, not a table. */
const { ABILITIES: RUNE_ABILITIES, abilitySkill } = await imp('src/data/abilities.js');
const { isRune, runeTierOf, versionLevel } = await imp('src/data/runes.js');
const { BASIC_SUPPLIES: RUNE_STORE } = await imp('src/data/supply-basics.js');
/* THE RUNE LADDER (lane/c-rune-ladder, Tyler 2026-11-05): 2027-02-21-rune-spells is APPLIED history; a spell gains `store`, the store rows its slot may name, in a forward file.
   UNDERTOW (lane/b-one-difficulty, Tyler 2026-11-09: the Healer's strike when it hunts alone): 2027-03-08-rune-ladder-rune-spells is APPLIED history; the
   eleventh rune spell lands in this forward file, the same create or replace.
   AREA SPELLS (lane/b-area-set, Tyler 2026-11-08: "our heros some more aoe spells", and the Healer's long-cooldown party heal): 2027-03-24-undertow-rune-spells is the
   file before this one and this one carries it (Undertow and every spell before it, unchanged); Hoarfrost on the Ice family and Spring Tide on the Water family land in
   this forward file, the same create or replace.
   THE TANK'S RUNE SPELLS (lane/b-tank-runes, Tyler 2026-11-19: "tanks should have rune spells that are tank spells"): 2027-04-15-area-spells-rune-spells
   is APPLIED history and this forward file carries it (every spell before, unchanged); Frost Slam on the Ice family and Shelter on the Earth family,
   both the shield's (their versions read Melee), land in it, the same create or replace.
   THE HAMMER'S RUNE STRIKE (lane/c-spell-rule, Tyler 2026-11-21, call 32-5): 2027-05-25-tank-runes-rune-spells (STAGED on set/v0.2.142, applied first) is the file
   before this one and this one carries it (every spell before, unchanged); Quarry Blow on the Earth family, the club's (its versions read Melee), lands in
   it, the same create or replace.
   WAVE 3'S ANSWERS (lane/moves-wave-3, 2026-11-23; docs/design/redesign/23-spell-audit.md section 4): 1029-spell-rule-rune-spells (STAGED) stays as written,
   applied before 1058-hunting-blocks-hunt-sessions-catalogue (whose hr_hunt_abilities moves: its self-check compares the two at its own place), so the
   forward file is a NEW one after 1058: Quarry Blow leaves, Stagger joins on the Earth family (the club's, its rework) and Gash on the Rupture family
   (the axes'), both reading Melee; every other spell unchanged, the same create or replace.
   UNDERTOW CUT (lane/undertow-road, 2026-12-05; 23-spell-audit.md section 4, the alone rule): 1069-wave3-moves-rune-spells is APPLIED history; the
   forward file comes after 1148-undertow-cut-hunt-sessions-catalogue (whose hr_hunt_abilities loses Undertow: its self-check compares the two at its
   own place): Undertow leaves the Water family; every other spell unchanged, the same create or replace.
   EACH WEAPON'S OWN (claude/project-thread-b3aj5x, 2026-12-23; owner: "no weapons share skills anymore"): 1149-undertow-cut-rune-spells is APPLIED history; the
   forward file comes after 1931-weapon-abilities-hunt-sessions-catalogue (its self-check compares the two at its own place): Kindled Edge (the sword's) and
   Firepot (the crossbow's) join the Fire family, Clear Spring (the staff's) the Water family; every other spell unchanged, the same create or replace.
   THE LATE ABILITIES (claude/project-thread-b3aj5x, 2026-12-23; owner's batch two): 1932-weapon-abilities-rune-spells is STAGED before it; the forward file
   comes after 2622-late-abilities-hunt-sessions-catalogue (its self-check compares the two at its own place): Ember Dart and Ember Bed join the Fire family,
   Rime Volley, Hailfall and Rimed Edge the Ice family, Butcher's Cut the Rupture family; every other spell unchanged, the same create or replace.
   THE SCYTHE'S AND THE JAVELIN'S RUNES (claude/project-thread-nqbf04, 2026-12-27; Tyler's yes): 2623-late-abilities-rune-spells is APPLIED history; the forward file comes
   after 3430-rune-moves-hunt-sessions-catalogue (its self-check compares the two at its own place): Full Circle and Harvest Ring (reading Melee), Impale and
   Barbed Spear (reading Ranged) join the Rupture family; every other spell unchanged, the same create or replace.
   SPIRIT BLADES (claude/project-thread-19prx3, 2026-12-27): 3431 is staged before it; the blades' rune spells join, and a sword alone's leave with it. */
const OUT_RUNE_SPELLS = join(ROOT, 'supabase', 'migrations', '3573-spirit-blades-rune-spells.generated.sql');
const runeSpells = {};
for (const id of Object.keys(RUNE_ABILITIES).sort()) {
  const row = RUNE_ABILITIES[id];
  if (!row.rune) continue;
  if (!isRune(ITEMS[row.rune])) die(`rune spells: ${id} names "${row.rune}", which is no rune of src/data/items.js`);
  const fam = ITEMS[row.rune].family;
  const runes = {};
  for (const item of Object.keys(ITEMS).sort()) {
    /* the version's gate in the spell's own skill (runes.js versionLevel: core-model.js SUPPLY_GATES, the engine's rule) */
    if (isRune(ITEMS[item]) && ITEMS[item].family === fam && runeTierOf(ITEMS[item])) runes[item] = versionLevel(runeTierOf(ITEMS[item]), abilitySkill(row));
  }
  if (!Object.keys(runes).length) die(`rune spells: ${id}'s family ${fam} has no rune of a tier`);
  /* What the slot may name, by the same rule as conditions.js storeFits: a store row whose partner is a rune of this family. */
  const store = {};
  for (const b of [...RUNE_STORE].sort((x, y) => (x.id < y.id ? -1 : 1))) if (Object.prototype.hasOwnProperty.call(runes, b.partner)) store[b.id] = runes[b.partner];
  if (!Object.values(store).includes(1)) die(`rune spells: ${id}'s family ${fam} has no store rune a hero can cast from level 1`);
  runeSpells[id] = { skill: abilitySkill(row), runes, store };
}
const runeSpellsJson = JSON.stringify(runeSpells);
const RUNE_SPELLS_DIGEST = createHash('sha256').update(runeSpellsJson).digest('hex');
const RUNE_SPELL_IDS = Object.keys(runeSpells);
const sqlRuneSpells = `-- ══════════════════════════════════════════════════════
-- Hearthrise — hr_hunt_rune_spells(), WHICH RUNES A SPELL CAN CAST  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-catalogues.mjs through the calls the engine's runeFor makes
--   (src/data/runes.js isRune, runeTierOf, versionLevel; src/data/abilities.js abilitySkill).
--   Any hand edit here is reverted by the next generation and FAILS
--   \`node tools/gen-catalogues.mjs --check\`, a preflight in tests/run-sql-tests.mjs and
--   tests/run-smoke.mjs.
--
--   catalogue digest: ${RUNE_SPELLS_DIGEST}
--   rune spells: ${RUNE_SPELL_IDS.length} (${RUNE_SPELL_IDS.join(', ')})
--
-- WHAT THIS IS FOR. hr_hunt_rune_state (2027-02-21-hunt-carry-in.sql) and hr_hunt_rune_store_state + hr_hunt_slot_check
-- (2027-03-08-rune-ladder-slots.sql), which hr_hunt_settings_view's \`usable\` reads: { ability: { skill,
-- runes: { item: the level in that skill its version needs }, store: { store row: the level its version needs } } }.
-- Server-only. New in this file (claude/project-thread-nqbf04, 2026-12-27; Tyler's yes): the Chain Scythe's Full Circle and Harvest Ring (reading
-- Melee) and the Javelin's Impale and Barbed Spear (reading Ranged) join the Rupture family. Carried from 2623-late-abilities-rune-spells.generated.sql (APPLIED): every other spell's runes and store rows.
--
-- APPLY ORDER: after 3430-rune-moves-hunt-sessions-catalogue.generated.sql (this file's self-check compares hr_hunt_abilities with
--              it) and the hr-accrue deploy, before 3432-rune-moves-bar.sql and the client. SAFE TO RE-RUN (create or replace).
-- ══════════════════════════════════════════════════════════════

create or replace function public.hr_hunt_rune_spells()
returns jsonb language sql immutable parallel safe set search_path = public, pg_catalog as $$
  select '${runeSpellsJson.replace(/'/g, "''")}'::jsonb
$$;

-- ── Grants: the server's alone (revoke before nothing is granted) ─────────
do $$
begin
  revoke all on function public.hr_hunt_rune_spells() from public, anon, authenticated, service_role;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    revoke all on function public.hr_hunt_rune_spells() from hr_engine;
  end if;
  if exists (select 1 from pg_roles where rolname = 'hr_tick') then
    revoke all on function public.hr_hunt_rune_spells() from hr_tick;
  end if;
end $$;

-- ── Self-verification ────────────────────────────────────────────────────
do $$
declare v_n int; v_bad text;
begin
  select count(*) into v_n from jsonb_object_keys(public.hr_hunt_rune_spells());
  if v_n <> ${RUNE_SPELL_IDS.length} then
    raise exception 'hr_hunt_rune_spells() holds % spells, the generator emitted ${RUNE_SPELL_IDS.length}', v_n;
  end if;
  -- The server's own catalogue agrees: exactly the rune rows of hr_hunt_abilities, and every rune a real hunt supply.
  select string_agg(a.ability_id, ', ') into v_bad from public.hr_hunt_abilities a
   where (a.rune is not null) <> (public.hr_hunt_rune_spells() ? a.ability_id)
      or (a.rune is not null and not (public.hr_hunt_rune_spells()->a.ability_id->'runes' ? a.rune));
  if v_bad is not null then raise exception 'hr_hunt_rune_spells() disagrees with hr_hunt_abilities: %', v_bad; end if;
  select string_agg(r.key, ', ') into v_bad
    from jsonb_each(public.hr_hunt_rune_spells()) s, jsonb_each(s.value->'runes') r
   where not exists (select 1 from public.hr_hunt_supplies p where p.item_id = r.key);
  if v_bad is not null then raise exception 'hr_hunt_rune_spells() names runes no hunt can carry: %', v_bad; end if;
  -- THE RUNE LADDER: every store row a spell may name is on sale behind a rune of its family, and every rune of the family has one.
  select string_agg(r.key, ', ') into v_bad
    from jsonb_each(public.hr_hunt_rune_spells()) s, jsonb_each(s.value->'store') r
   where not exists (select 1 from public.hr_hunt_basic_supplies q where q.basic_id = r.key and q.partner in (select jsonb_object_keys(s.value->'runes')));
  if v_bad is not null then raise exception 'hr_hunt_rune_spells() names store rows the store does not sell for that family: %', v_bad; end if;
  select string_agg(r.key, ', ') into v_bad
    from jsonb_each(public.hr_hunt_rune_spells()) s, jsonb_each(s.value->'runes') r
   where not exists (select 1 from public.hr_hunt_basic_supplies q where q.partner = r.key and s.value->'store' ? q.basic_id);
  if v_bad is not null then raise exception 'a rune a spell can cast has no store row: %', v_bad; end if;
  if has_function_privilege('anon', 'public.hr_hunt_rune_spells()', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_rune_spells()', 'execute') then
    raise exception 'hr_hunt_rune_spells() is executable by a client role';
  end if;
  raise notice 'hr_hunt_rune_spells OK — % spells, digest ${RUNE_SPELLS_DIGEST}', v_n;
end $$;
`;

/* THE SEVENTH GENERATED FILE (lane/c-first-hour FB-5, 2026-11-21; CE-10, chapter 08 section 2.1): THE KIT, ONCE AN ACCOUNT AND ONCE A
   SLOT, AND THE PICK. hr_start_kit_lines says which kit each starting item belongs to (src/data/start-kit.js ACCOUNT_KIT, HERO_KIT,
   STARTER_SETS) and, for a practice weapon, the set it belongs to, the slot it is worn in when that set is picked, and whether it is
   worn (the set's first item that fits each slot). hr_create_character__as (1038-start-kits.sql) builds a hero from these rows.
   hr_start_inventory and hr_start_equipment stay what they were (the whole kit a no-pick first hero holds, read by the sell and
   market rules as "a kit item"); the generator proves the two views agree. */
const { ACCOUNT_KIT, HERO_KIT, STARTER_SETS, DEFAULT_SET } = await imp('src/data/start-kit.js');
const OUT_KIT_LINES = join(ROOT, 'supabase', 'migrations', '3562-spirit-blades-kit-lines.generated.sql');
const kitLines = [];
for (const [kit, rows] of [['account', ACCOUNT_KIT], ['hero', HERO_KIT]]) {
  for (const id of Object.keys(rows).sort()) {
    if (!ITEMS[id]) die(`${kit.toUpperCase()}_KIT names "${id}", which is not in src/data/items.js`);
    if (!Number.isInteger(rows[id]) || rows[id] <= 0) die(`${kit.toUpperCase()}_KIT.${id} must be a positive integer`);
    kitLines.push({ item_id: id, kit, qty: rows[id], set_id: null, equip_slot: null, worn: false, default_set: false, loads: null, sets: null });
  }
}
if (!STARTER_SETS[DEFAULT_SET]) die(`DEFAULT_SET "${DEFAULT_SET}" is no STARTER_SETS row`);
/* (the default set first: a piece it shares is its own line) */
for (const set of [DEFAULT_SET, ...Object.keys(STARTER_SETS).sort().filter((s) => s !== DEFAULT_SET)]) {
  if (!/^[a-z][a-z0-9_]{0,31}$/.test(set)) die(`STARTER_SETS row "${set}" is no set id`);
  const taken = new Set();
  for (const id of STARTER_SETS[set]) {
    if (!ITEMS[id]) die(`STARTER_SETS.${set} names "${id}", which is not in src/data/items.js`);
    /* A SHARED PIECE (the Practice Shield, the tank's and the Off-Tank's): every hero owns one of each practice item, so a second set that wears it
       is written on its one line (`sets`), never as a second line. */
    const first = kitLines.find((l) => l.item_id === id);
    if (first) {
      if (first.kit !== 'practice' || !first.worn || taken.has(first.equip_slot)) die(`"${id}" is in two kit rows: a starting item belongs to one, or is worn by both sets`);
      first.sets = [...(first.sets || []), set];
      taken.add(first.equip_slot);
      continue;
    }
    const slots = [...(legalSlots.get(id) || [])];
    if (slots.length !== 1) die(`STARTER_SETS.${set} names "${id}", which fits ${slots.length} equip slots: a practice item fits one`);
    const worn = !taken.has(slots[0]);
    taken.add(slots[0]);
    kitLines.push({ item_id: id, kit: 'practice', qty: 1, set_id: set, equip_slot: slots[0], worn, default_set: set === DEFAULT_SET, loads: null, sets: null });
  }
  if (!taken.has('weapon')) die(`STARTER_SETS.${set} puts nothing in hand: every way to fight has a weapon`);
}
/** The practice lines a hero who picked `set` wears: its own, and the ones it shares. */
const wornOf = (set) => kitLines.filter((l) => l.kit === 'practice' && l.worn && (l.set_id === set || (l.sets || []).includes(set)));
{
  /* THE KIT CARRIES ONLY WHAT ITS WEAPON SPENDS (QA pass 13, lane/qa13-orphans: a Club hero's kit held 50 Bronze Arrows). A hero kit
     line that is ammo goes only to the sets whose worn weapon spends it: its reqSkill is the combat skill of the role that weapon plays
     (hunt-roles.js roleForWeapon, ROLE_SKILL below: arrows to the bow, whetstones to the sword, axes and club, a rune to a
     caster). Written as `sets` on the hero line (null: every set, as food is); hr_create_character__as (1097-start-body.sql) pays a hero
     kit line only to a set it names. An ammo line no set spends is a kit item nobody uses, and fails here. The account kit (a seed, a
     raw fish) is no weapon's and goes to the first hero whatever it fights with.
     THE FREE RUNG GOES TO EVERY HERO (the review, 2026-12-24): each is given the Practice Bow and Crossbow, and nothing sells, makes or drops their free
     ammo, so a hero who first picked a sword and tried the bow stood in its hunt and never shot. */
  const { wornRoleKey, roleForWeapon, shotArmOf } = await imp('src/data/hunt-roles.js');
  const ROLE_SKILL = { tank: 'melee', melee_dps: 'melee', ranger: 'ranged', skirmisher: 'ranged', mage: 'magic', healer: 'magic' };   // as tests/_role-wear.mjs, which start-kits.mjs holds the kit to
  const skillOf = {}, throws = new Set();   // `throws`: a javelin's set, Ranged with nothing to load
  for (const set of Object.keys(STARTER_SETS)) {
    const gear = Object.fromEntries(wornOf(set).map((l) => [l.equip_slot, l.item_id]));
    const role = roleForWeapon(wornRoleKey(gear, ITEMS));
    if (!ROLE_SKILL[role]) die(`STARTER_SETS.${set} plays the role "${role}", which ROLE_SKILL gives no combat skill`);
    skillOf[set] = ROLE_SKILL[role];
    if (ROLE_SKILL[role] === 'ranged' && !shotArmOf(ITEMS[gear.weapon])) throws.add(set);
  }
  const { FREE_RUNGS } = await imp('src/data/supply-basics.js');
  for (const l of kitLines.filter((x) => x.kit === 'hero' && !FREE_RUNGS.includes(x.item_id) && (legalSlots.get(x.item_id) || new Set()).has('ammo'))) {
    l.sets = Object.keys(STARTER_SETS).sort().filter((set) => ITEMS[l.item_id].reqSkill === skillOf[set] && !throws.has(set));
    if (!l.sets.length) die(`HERO_KIT.${l.item_id} is ammo no starter set's weapon spends (${ITEMS[l.item_id].reqSkill}): a kit carries only what its weapon spends`);
  }
}
/** Does a hero who picked `set` get kit line `l` (account and practice lines are judged elsewhere). */
const kitFor = (l, set) => l.kit !== 'hero' || !l.sets || l.sets.includes(set);
{
  /* THE SHOT A SET LOADS (lane/recruits-ammo-talents, 2026-11-23; the first-hour walk: a bow recruit fought its whole first party hunt
     with "none loaded (no attacks)", its 50 Bronze Arrows in the bag). A bow never goes on empty (src/shell/bag-model.js equipOps, the
     Equip press): a set whose worn weapon shoots (src/data/hunt-roles.js shootsItem, for the role its worn weapon and shield play)
     loads one of the kits' shots, the highest requirement a new hero meets (every skill at level 1: START_SKILL_XP holds none), as
     bag-model.js shotToLoad picks one. Written on the set's worn weapon line as `loads`; hr_create_character__as (1038-start-kits.sql)
     moves one unit of it from the bag to the ammo slot when the bag holds it. */
  if (Object.keys(START_SKILL_XP).length) die('START_SKILL_XP is no longer empty: the shot a set loads must read the new hero\'s skill levels');
  const { wornRoleKey, roleForWeapon, shootsItem, shotArmOf } = await imp('src/data/hunt-roles.js');
  for (const set of Object.keys(STARTER_SETS).sort()) {
    const lines = wornOf(set);
    const gear = Object.fromEntries(lines.map((l) => [l.equip_slot, l.item_id]));
    const role = roleForWeapon(wornRoleKey(gear, ITEMS)), arm = shotArmOf(ITEMS[gear.weapon]);
    /* only a shot this set's kit is paid (kitFor): the account's, and the hero lines that name it */
    const shots = [...new Set(kitLines.filter((l) => (l.kit === 'account' || l.kit === 'hero') && kitFor(l, set)).map((l) => l.item_id))].sort();
    let best = null;
    for (const id of shots) {
      const need = Number(ITEMS[id].reqLv) || 1;
      if (shootsItem(role, ITEMS[id], arm) && need <= 1 && (!best || need > best.need)) best = { id, need };
    }
    if (best) {
      if (!(legalSlots.get(best.id) || new Set()).has('ammo')) die(`STARTER_SETS.${set} would load "${best.id}", which is not worn in the ammo slot`);
      lines.find((l) => l.equip_slot === 'weapon').loads = best.id;
    }
  }
}
{
  /* THE TWO VIEWS AGREE: a no-pick first hero (both kits, DEFAULT_SET worn, the other sets in the bag) is exactly START_INVENTORY and
     START_EQUIPMENT, which hr_start_inventory and hr_start_equipment carry for the sell and market rules, less the hero kit's ammo its
     weapon does not spend (kitFor): START_INVENTORY stays every kit item, so a kit item is one whichever set was paid it. */
  const worn = Object.fromEntries(kitLines.filter((l) => l.default_set && l.worn).map((l) => [l.equip_slot, l.item_id]));
  if (JSON.stringify(Object.keys(worn).sort().map((k) => [k, worn[k]])) !== JSON.stringify(Object.keys(START_EQUIPMENT).sort().map((k) => [k, START_EQUIPMENT[k]]))) {
    die(`START_EQUIPMENT is not what DEFAULT_SET "${DEFAULT_SET}" wears (${JSON.stringify(worn)})`);
  }
  const bag = {};
  for (const l of kitLines) if (!(l.default_set && l.worn) && kitFor(l, DEFAULT_SET)) bag[l.item_id] = (bag[l.item_id] || 0) + l.qty;
  const unpaid = new Set(kitLines.filter((l) => !kitFor(l, DEFAULT_SET)).map((l) => l.item_id));
  const want = Object.keys(START_INVENTORY).filter((k) => !unpaid.has(k)).sort().map((k) => [k, START_INVENTORY[k]]);
  if (JSON.stringify(Object.keys(bag).sort().map((k) => [k, bag[k]])) !== JSON.stringify(want)) {
    die('START_INVENTORY is not both kits plus the practice items a no-pick hero does not wear');
  }
}
const KIT_LINES_DIGEST = createHash('sha256').update(JSON.stringify(kitLines)).digest('hex');
const SET_IDS = Object.keys(STARTER_SETS).sort();
/* THE BODY A NEW HERO WEARS (lane/nk1-fallback-wounds, 2026-11-30; the designer's NK-1, 12-targets.md section 10): hr_start_body, one row a
   set (src/data/start-kit.js START_BODY), worn by the first hero made in a slot, with the hero kit (1097-start-body.sql). Every row is
   proved: a known item that fits the body slot alone, a slot none of its set's practice items fills, and the tier 1 rung of the body ladder
   of the armor weight its set's worn weapon plays (hunt-roles.js WEIGHT_FOR_ROLE, core-model.js ARMOUR_WEIGHT, gear-tiers.js GEAR_LADDERS). */
const { START_BODY } = await imp('src/data/start-kit.js');
const bodyLines = [];
{
  const { wornRoleKey, roleForWeapon, suitedWeight } = await imp('src/data/hunt-roles.js');
  const { ARMOUR_WEIGHT } = await imp('src/data/core-model.js');
  const { GEAR_LADDERS } = await imp('src/data/gear-tiers.js');
  for (const set of Object.keys(START_BODY)) if (!STARTER_SETS[set]) die(`START_BODY names "${set}", which is no STARTER_SETS row`);
  for (const set of SET_IDS) {
    const id = START_BODY[set];
    if (!id) die(`START_BODY gives the set "${set}" no body piece: every new hero wears one (NK-1)`);
    if (!ITEMS[id]) die(`START_BODY.${set} names "${id}", which is not in src/data/items.js`);
    const slots = [...(legalSlots.get(id) || [])];
    if (slots.length !== 1 || slots[0] !== 'body') die(`START_BODY.${set} names "${id}", which is no body piece (it fits ${slots.join(', ') || 'nothing'})`);
    const worn = wornOf(set);
    if (worn.some((l) => l.equip_slot === 'body')) die(`START_BODY.${set}: the set already wears a practice item in the body slot`);
    const eq = Object.fromEntries(worn.map((l) => [l.equip_slot, l.item_id]));
    const weight = suitedWeight(roleForWeapon(wornRoleKey(eq, ITEMS)), ITEMS[eq.weapon]);
    const ladder = GEAR_LADDERS.find((l) => l.key.endsWith(':body') && ARMOUR_WEIGHT[l.key.split(':')[0]] === weight);
    if (!ladder || ladder.ids[0] !== id) die(`START_BODY.${set} names "${id}", not the first ${weight} body piece (${ladder ? ladder.ids[0] : 'no ladder'})`);
    bodyLines.push({ set_id: set, item_id: id, equip_slot: 'body' });
  }
}
const START_BODY_DIGEST = createHash('sha256').update(JSON.stringify(bodyLines)).digest('hex');
const sqlKitLines = `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — hr_start_kit_lines, THE KIT ONCE AN ACCOUNT, ONCE A SLOT, AND THE PICK  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-catalogues.mjs from src/data/start-kit.js (ACCOUNT_KIT, HERO_KIT, STARTER_SETS, DEFAULT_SET) and
--   src/data/items.js (each practice item's one equip slot). Any hand edit here is reverted by the next generation and FAILS
--   \`node tools/gen-catalogues.mjs --check\`, a preflight in tests/run-sql-tests.mjs and tests/run-smoke.mjs.
--
--   catalogue digest: ${KIT_LINES_DIGEST}
--   ${kitLines.length} lines · sets: ${SET_IDS.join(', ')} · default set: ${DEFAULT_SET} · loads: ${kitLines.filter((l) => l.loads).map((l) => l.set_id + ' ' + l.loads).join(', ') || 'none'}
--   hero kit by set, and a practice piece another set wears too: ${kitLines.filter((l) => l.sets).map((l) => l.item_id + ' ' + l.sets.join('/')).join(', ') || 'none'}
--   hr_start_body digest: ${START_BODY_DIGEST} · ${bodyLines.map((l) => l.set_id + ' ' + l.item_id).join(', ')}
--
-- WHAT THIS IS FOR (lane/c-first-hour FB-5, CE-10). hr_create_character__as (1038-start-kits.sql) reads it:
--   kit 'account'   once an account (account_kits 'account'), into its first hero's bag
--   kit 'hero'      once a slot (account_kits 'hero:<slot>'), into that slot's first hero's bag; a line with \`sets\` only to a hero who
--                   picked one of them (a whetstone only to the sets whose weapon it hones; the free arrows and bolts to every hero, which holds the practice bow and crossbow)
--   kit 'practice'  to every hero: the picked set's worn rows in their equip slot, every other practice row in the bag; a line with
--                   \`sets\` is worn by those sets too (the Practice Shield: the tank's, and the javelin's)
-- A pick is a set_id of these rows; default_set marks the set a hero made with no pick wears. Server-only: no client grant.
-- \`loads\` (lane/recruits-ammo-talents, 2026-11-23), on a set's worn weapon line: the kit shot that weapon looses (hunt-roles.js
--   shootsItem, the highest requirement a new hero meets). hr_create_character__as moves ONE of it from the bag to the ammo slot, as an
--   Equip of the weapon does (src/shell/bag-model.js equipOps), so no server-made bow goes on empty.
-- hr_start_body (lane/nk1-fallback-wounds, 2026-11-30; the designer's NK-1): the body piece each set wears, from src/data/start-kit.js
--   START_BODY. hr_create_character__as (1097-start-body.sql) wears it on the first hero made in a slot, with the hero kit (it sells, so
--   it is paid once a slot, never to a remade hero). No kit item for the sell and market rules: hr_start_inventory and
--   hr_start_equipment never hold it.
-- ORDER: after 1036-four-starter-slots.sql; BEFORE 1038-start-kits.sql, whose §0 refuses without it. SAFE TO RE-RUN (a full replace).
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.hr_start_kit_lines (
  item_id     text    not null,
  kit         text    not null check (kit in ('account', 'hero', 'practice')),
  qty         bigint  not null check (qty > 0),
  set_id      text    check ((kit = 'practice') = (set_id is not null)),
  equip_slot  text    check ((kit = 'practice') = (equip_slot is not null)),
  worn        boolean not null default false check (kit = 'practice' or not worn),
  default_set boolean not null default false check (kit = 'practice' or not default_set),
  primary key (kit, item_id)
);
alter table public.hr_start_kit_lines add column if not exists loads text;
alter table public.hr_start_kit_lines drop constraint if exists hr_start_kit_lines_loads_ck;
alter table public.hr_start_kit_lines add constraint hr_start_kit_lines_loads_ck
  check (loads is null or (kit = 'practice' and worn and equip_slot = 'weapon'));
alter table public.hr_start_kit_lines add column if not exists sets text[];
alter table public.hr_start_kit_lines drop constraint if exists hr_start_kit_lines_sets_ck;
alter table public.hr_start_kit_lines add constraint hr_start_kit_lines_sets_ck
  check (sets is null or (cardinality(sets) > 0 and (kit = 'hero' or (kit = 'practice' and worn and not set_id = any(sets)))));
alter table public.hr_start_kit_lines enable row level security;
comment on table public.hr_start_kit_lines is '1037-first-hour-kit-lines.generated.sql: the starting kit by part (account once, hero once a slot, practice weapons to every hero with the picked set worn, and the kit shot a set''s worn weapon loads), generated from src/data/start-kit.js. Read by hr_create_character__as. Server-only.';

delete from public.hr_start_kit_lines;
insert into public.hr_start_kit_lines (item_id, kit, qty, set_id, equip_slot, worn, default_set, loads, sets) values
${valuesBlock(kitLines, (r) => `  (${q(r.item_id)},${q(r.kit)},${n(r.qty)},${q(r.set_id)},${q(r.equip_slot)},${b(r.worn)},${b(r.default_set)},${q(r.loads)},${r.sets ? 'array[' + r.sets.map(q).join(',') + ']::text[]' : 'null'})`)};

create table if not exists public.hr_start_body (
  set_id     text not null primary key check (set_id ~ '^[a-z][a-z0-9_]{0,31}$'),
  item_id    text not null,
  equip_slot text not null check (equip_slot = 'body')
);
alter table public.hr_start_body enable row level security;
comment on table public.hr_start_body is '1037-first-hour-kit-lines.generated.sql: the body piece each starter set wears, generated from src/data/start-kit.js START_BODY (the designer''s NK-1). Worn by hr_create_character__as on the first hero made in a slot, with the hero kit. Server-only.';

delete from public.hr_start_body;
insert into public.hr_start_body (set_id, item_id, equip_slot) values
${valuesBlock(bodyLines, (r) => `  (${q(r.set_id)},${q(r.item_id)},${q(r.equip_slot)})`)};

-- ── Grants: the server's alone (revoke before nothing is granted) ─────────
revoke all on public.hr_start_kit_lines from public, anon, authenticated;
revoke all on public.hr_start_body from public, anon, authenticated;

-- ── Self-verification ────────────────────────────────────────────────────
do $$
declare v_bad text;
begin
  if (select count(*) from public.hr_start_kit_lines) <> ${kitLines.length} then
    raise exception 'hr_start_kit_lines holds % lines, the generator emitted ${kitLines.length}', (select count(*) from public.hr_start_kit_lines);
  end if;
  select string_agg(l.item_id, ', ') into v_bad from public.hr_start_kit_lines l
   where not exists (select 1 from public.hr_items i where i.item_id = l.item_id)
      or (l.kit = 'practice' and not exists (select 1 from public.hr_item_slots s where s.item_id = l.item_id and s.equip_slot = l.equip_slot));
  if v_bad is not null then raise exception 'hr_start_kit_lines names an unknown item or an illegal slot: %', v_bad; end if;
  -- every set wears one weapon, no set wears two items in one slot, and exactly one set is the default
  select string_agg(x.set_id, ', ') into v_bad from (
    select set_id from public.hr_start_kit_lines where kit = 'practice' group by set_id
    having count(*) filter (where worn and equip_slot = 'weapon') <> 1
        or count(*) filter (where worn) <> count(distinct equip_slot) filter (where worn)) x;
  if v_bad is not null then raise exception 'hr_start_kit_lines: a set wears no weapon or two items in one slot: %', v_bad; end if;
  if (select count(distinct set_id) from public.hr_start_kit_lines where default_set) <> 1 then
    raise exception 'hr_start_kit_lines: not exactly one default set';
  end if;
  -- a shot a set loads is worn in the ammo slot and is a kit line the hero's bag is paid (one unit moves from it)
  select string_agg(l.set_id || ':' || l.loads, ', ') into v_bad from public.hr_start_kit_lines l
   where l.loads is not null
     and (not exists (select 1 from public.hr_item_slots s where s.item_id = l.loads and s.equip_slot = 'ammo')
          or not exists (select 1 from public.hr_start_kit_lines k where k.item_id = l.loads and k.kit in ('account', 'hero')
                          and (k.sets is null or l.set_id = any(k.sets))));
  if v_bad is not null then raise exception 'hr_start_kit_lines: a set loads a shot that is no kit ammo: %', v_bad; end if;
  if (select count(*) from public.hr_start_kit_lines where loads is not null) <> ${kitLines.filter((l) => l.loads).length} then
    raise exception 'hr_start_kit_lines: % sets load a shot, the generator emitted ${kitLines.filter((l) => l.loads).length}', (select count(*) from public.hr_start_kit_lines where loads is not null);
  end if;
  -- no set wears two items in one slot, a shared piece counted
  select string_agg(x.s || ':' || x.equip_slot, ', ') into v_bad from (
    select s.s, l.equip_slot from public.hr_start_kit_lines l cross join lateral unnest(array[l.set_id] || coalesce(l.sets, '{}'::text[])) s(s)
     where l.kit = 'practice' and l.worn group by 1, 2 having count(*) > 1) x;
  if v_bad is not null then raise exception 'hr_start_kit_lines: a set wears two items in one slot: %', v_bad; end if;
  -- a line's sets are practice sets, and the lines that name sets are the generator's
  select string_agg(l.item_id || ':' || x.s, ', ') into v_bad from public.hr_start_kit_lines l cross join lateral unnest(l.sets) x(s)
   where not exists (select 1 from public.hr_start_kit_lines p where p.kit = 'practice' and p.set_id = x.s);
  if v_bad is not null then raise exception 'hr_start_kit_lines: a line names a set that is no practice set: %', v_bad; end if;
  if (select count(*) from public.hr_start_kit_lines where sets is not null) <> ${kitLines.filter((l) => l.sets).length} then
    raise exception 'hr_start_kit_lines: % lines name sets, the generator emitted ${kitLines.filter((l) => l.sets).length}', (select count(*) from public.hr_start_kit_lines where sets is not null);
  end if;
  if has_table_privilege('anon', 'public.hr_start_kit_lines', 'select') or has_table_privilege('authenticated', 'public.hr_start_kit_lines', 'select,insert,update,delete') then
    raise exception 'hr_start_kit_lines is readable or writable by a client role';
  end if;
  -- the body each set wears: one row a practice set, a known item legal in that slot, a slot the set's practice items leave free
  if (select count(*) from public.hr_start_body) <> ${bodyLines.length}
     or exists (select 1 from (select distinct set_id from public.hr_start_kit_lines where kit = 'practice') s
                 where not exists (select 1 from public.hr_start_body b where b.set_id = s.set_id)) then
    raise exception 'hr_start_body holds % rows, the generator emitted ${bodyLines.length}, or a set wears no body', (select count(*) from public.hr_start_body);
  end if;
  select string_agg(b.set_id || ':' || b.item_id, ', ') into v_bad from public.hr_start_body b
   where not exists (select 1 from public.hr_item_slots s where s.item_id = b.item_id and s.equip_slot = b.equip_slot)
      or exists (select 1 from public.hr_start_kit_lines l where l.kit = 'practice' and l.set_id = b.set_id and l.worn and l.equip_slot = b.equip_slot);
  if v_bad is not null then raise exception 'hr_start_body: an unknown item, an illegal slot or a slot the set already fills: %', v_bad; end if;
  if has_table_privilege('anon', 'public.hr_start_body', 'select') or has_table_privilege('authenticated', 'public.hr_start_body', 'select,insert,update,delete') then
    raise exception 'hr_start_body is readable or writable by a client role';
  end if;
  raise notice 'hr_start_kit_lines OK — ${kitLines.length} lines, digest ${KIT_LINES_DIGEST}; hr_start_body OK — ${bodyLines.length} rows, digest ${START_BODY_DIGEST}';
end $$;
`;

/* THE EIGHTH GENERATED FILE (lane/c-recruits, 2026-11-22; Tyler RD-Q6 a): THE RECRUITS. One hero first, then `count` more in one
   press once it reaches `atLevel` (src/data/recruits.js). hr_recruit_rules holds the numbers, hr_recruit_jobs the STARTER_SETS ids in the
   order the company needs them, hr_recruit_names the given and family names the server names an unnamed recruit from.
   hr_recruit_company (1053-recruits.sql) reads all three. */
const { RECRUITS, RECRUIT_GIVEN, RECRUIT_FAMILY, validateRecruits } = await imp('src/data/recruits.js');
const { HERO_SLOTS } = await imp('src/data/shops.js');
const OUT_RECRUITS = join(ROOT, 'supabase', 'migrations', '3230-party-start-recruits-catalogue.generated.sql');
{
  const bad = validateRecruits(RECRUITS, Object.keys(STARTER_SETS), HERO_SLOTS.count);
  if (bad.length) { console.error('recruits: ' + bad.join('; ')); process.exit(1); }
}
const recruitJobs = RECRUITS.jobs.map((set, i) => ({ rank: i + 1, set_id: set }));
const recruitNames = [...RECRUIT_GIVEN.map((name) => ({ name, part: 'given' })), ...RECRUIT_FAMILY.map((name) => ({ name, part: 'family' }))];
const RECRUITS_DIGEST = createHash('sha256').update(JSON.stringify({ rules: { at: RECRUITS.atLevel, under: RECRUITS.levelsUnder, max: RECRUITS.maxLevel, count: RECRUITS.count },
  jobs: recruitJobs, names: recruitNames })).digest('hex');
const sqlRecruits = `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — hr_recruit_rules, hr_recruit_jobs, hr_recruit_names: THE RECRUITS  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-catalogues.mjs from src/data/recruits.js (RECRUITS, RECRUIT_GIVEN, RECRUIT_FAMILY). Any hand edit here is
--   reverted by the next generation and FAILS \`node tools/gen-catalogues.mjs --check\`, a preflight in tests/run-sql-tests.mjs and
--   tests/run-smoke.mjs.
--
--   catalogue digest: ${RECRUITS_DIGEST}
--   at Level ${RECRUITS.atLevel} · ${RECRUITS.levelsUnder} under · at most Level ${RECRUITS.maxLevel} · ${RECRUITS.count} recruits · jobs: ${RECRUITS.jobs.join(', ')}
--   ${RECRUIT_GIVEN.length} given names · ${RECRUIT_FAMILY.length} family names
--
-- WHAT THIS IS FOR (lane/c-recruits, Tyler RD-Q6 a 2026-11-22). hr_recruit_company (1053-recruits.sql) reads it: once the account's one hero
-- reaches at_level, ONE press makes recruit_count heroes at that hero's Level less levels_under (never above max_level), each wearing the
-- practice set of a job (rank order, jobs the first hero's weapon does not play first), each named by the player or from these names.
-- Server-only: no client grant. ORDER: before 1053-recruits.sql, whose §0 refuses without it. SAFE TO RE-RUN (a full replace).
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.hr_recruit_rules (
  only_row      boolean  primary key default true check (only_row),
  at_level      integer  not null check (at_level >= 2),
  levels_under  integer  not null check (levels_under >= 0),
  max_level     integer  not null check (max_level >= 1),
  recruit_count integer  not null check (recruit_count between 1 and 5)
);
-- the press may open at Level 1: a new player's four heroes start together (Tyler, 2026-12-26)
alter table public.hr_recruit_rules drop constraint if exists hr_recruit_rules_at_level_check;
alter table public.hr_recruit_rules add constraint hr_recruit_rules_at_level_check check (at_level >= 1);
create table if not exists public.hr_recruit_jobs (
  rank   smallint primary key check (rank >= 1),
  set_id text     not null unique check (set_id ~ '^[a-z][a-z0-9_]{0,31}$')
);
create table if not exists public.hr_recruit_names (
  name text primary key check (name ~ '^[A-Z][a-z]{1,8}$'),
  part text not null check (part in ('given', 'family'))
);
alter table public.hr_recruit_rules enable row level security;
alter table public.hr_recruit_jobs enable row level security;
alter table public.hr_recruit_names enable row level security;
comment on table public.hr_recruit_rules is '3230-party-start-recruits-catalogue.generated.sql: when the recruits come and at what Level, generated from src/data/recruits.js RECRUITS. Read by hr_recruit_offer. Server-only.';
comment on table public.hr_recruit_jobs is '3230-party-start-recruits-catalogue.generated.sql: the STARTER_SETS ids a recruit may wear, in the order the company needs them (src/data/recruits.js RECRUITS.jobs). Server-only.';
comment on table public.hr_recruit_names is '3230-party-start-recruits-catalogue.generated.sql: the given and family names an unnamed recruit is named from (src/data/recruits.js). Server-only.';

delete from public.hr_recruit_rules;
insert into public.hr_recruit_rules (only_row, at_level, levels_under, max_level, recruit_count) values
  (true, ${n(RECRUITS.atLevel)}, ${n(RECRUITS.levelsUnder)}, ${n(RECRUITS.maxLevel)}, ${n(RECRUITS.count)});
delete from public.hr_recruit_jobs;
insert into public.hr_recruit_jobs (rank, set_id) values
${valuesBlock(recruitJobs, (r) => `  (${n(r.rank)},${q(r.set_id)})`)};
delete from public.hr_recruit_names;
insert into public.hr_recruit_names (name, part) values
${valuesBlock(recruitNames, (r) => `  (${q(r.name)},${q(r.part)})`)};

-- ── Grants: the server's alone (revoke before nothing is granted) ─────────
revoke all on public.hr_recruit_rules from public, anon, authenticated;
revoke all on public.hr_recruit_jobs from public, anon, authenticated;
revoke all on public.hr_recruit_names from public, anon, authenticated;

-- ── Self-verification ────────────────────────────────────────────────────
do $$
declare v_bad text; v_role text;
begin
  if (select count(*) from public.hr_recruit_jobs) <> ${recruitJobs.length} or (select count(*) from public.hr_recruit_names) <> ${recruitNames.length}
     or (select count(*) from public.hr_recruit_rules) <> 1 then
    raise exception 'the recruit catalogue does not hold what the generator emitted';
  end if;
  -- every job is a practice set that wears a weapon
  select string_agg(j.set_id, ', ') into v_bad from public.hr_recruit_jobs j
   where not exists (select 1 from public.hr_start_kit_lines l where l.kit = 'practice' and l.set_id = j.set_id and l.worn and l.equip_slot = 'weapon');
  if v_bad is not null then raise exception 'hr_recruit_jobs names a set that is no practice set: %', v_bad; end if;
  if (select recruit_count from public.hr_recruit_rules) > (select count(*) from public.hr_recruit_jobs)
     or (select recruit_count from public.hr_recruit_rules) > (select count(*) from public.hr_hero_slots) then
    raise exception 'hr_recruit_rules asks for more recruits than jobs or slots';
  end if;
  -- every name the server may give passes the rules a player's name passes (moderation, reserved, length): a given name alone and with
  -- every family name
  select string_agg(x.nm, ', ') into v_bad from (
    select g.name as nm from public.hr_recruit_names g where g.part = 'given'
    union all
    select g.name || ' ' || f.name from public.hr_recruit_names g cross join public.hr_recruit_names f where g.part = 'given' and f.part = 'family'
  ) x where coalesce(public.hr_validate_display_name(x.nm)->>'ok', '') <> 'true';
  if v_bad is not null then raise exception 'a recruit name fails the name rules: %', left(v_bad, 400); end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_recruit_rules', 'select,insert,update,delete')
       or has_table_privilege(v_role, 'public.hr_recruit_jobs', 'select,insert,update,delete')
       or has_table_privilege(v_role, 'public.hr_recruit_names', 'select,insert,update,delete') then
      raise exception 'the recruit catalogue is readable or writable by %', v_role;
    end if;
  end loop;
  raise notice 'hr_recruit_* OK — ${recruitJobs.length} jobs, ${recruitNames.length} names, digest ${RECRUITS_DIGEST}';
end $$;
`;

/* THE NINTH GENERATED FILE (lane/tally-own-take, 2026-12-11; game-designer 2026-12-11, "the server picks the weight"): THE WEIGHT A ROLE
   SUITS. A tally take by a hero with no armor weight chosen takes the weight it wears most, else its role's (src/core/upgrade-pick.js
   preferredWeight, the rule her window and the party card read), and keeps it. Postgres makes that pick (1203-tally-own-take.sql
   hr_tally_weight_suits), so the role half comes from src/data/hunt-roles.js WEIGHT_FOR_ROLE, never typed twice: hr_role_weights, one row a
   role. Every role a weapon key plays (hr_hunt_weapon_roles) has a row, proved by the file's own self-check. */
const { WEIGHT_FOR_ROLE: ROLE_WEIGHT_MAP } = await imp('src/data/hunt-roles.js');
const { TALLY_RULES: ROLE_WEIGHT_RULES } = await imp('src/data/tally-tasks.js');
const OUT_ROLE_WEIGHTS = join(ROOT, 'supabase', 'migrations', '2626-javelin-role-weights.generated.sql');
const roleWeights = Object.keys(ROLE_WEIGHT_MAP).sort().map((role) => ({ role, weight: ROLE_WEIGHT_MAP[role] }));
for (const r of roleWeights) {
  if (!/^[a-z][a-z0-9_]{0,31}$/.test(r.role)) die(`WEIGHT_FOR_ROLE names the role "${r.role}", which is no role id`);
  if (!ROLE_WEIGHT_RULES.weights.includes(r.weight)) die(`WEIGHT_FOR_ROLE.${r.role} is "${r.weight}", which is no weight Tamsin picks for (${ROLE_WEIGHT_RULES.weights.join(', ')})`);
}
if (!roleWeights.length) die('WEIGHT_FOR_ROLE is empty: a hero with no armor would have no weight');
const ROLE_WEIGHTS_DIGEST = createHash('sha256').update(JSON.stringify(roleWeights)).digest('hex');
const sqlRoleWeights = `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — hr_role_weights: THE ARMOR WEIGHT A ROLE SUITS  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-catalogues.mjs from src/data/hunt-roles.js WEIGHT_FOR_ROLE. Any hand edit here is reverted by the next
--   generation and FAILS \`node tools/gen-catalogues.mjs --check\`, a preflight in tests/run-sql-tests.mjs and tests/run-smoke.mjs.
--
--   catalogue digest: ${ROLE_WEIGHTS_DIGEST}
--   roles: ${roleWeights.map((r) => r.role + ' ' + r.weight).join(', ')}
--
-- WHAT THIS IS FOR (lane/tally-own-take, game-designer 2026-12-11). A tally take never stops at armor weight: a hero with none chosen takes
-- the weight it wears most, else its role's, and keeps it (src/core/upgrade-pick.js preferredWeight). 1203-tally-own-take.sql
-- hr_tally_weight_suits reads the role's row here (the role hr_hunt_role_of reads). Server-only: RLS on, no client grant.
-- ORDER: before 1203-tally-own-take.sql, whose §0 refuses without it. SAFE TO RE-RUN (a full replace).
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.hr_role_weights (
  role   text primary key check (role ~ '^[a-z][a-z0-9_]{0,31}$'),
  weight text not null check (weight in ('heavy', 'medium', 'light'))
);
alter table public.hr_role_weights enable row level security;
comment on table public.hr_role_weights is '2626-javelin-role-weights.generated.sql: the armor weight each hunt role suits, generated from src/data/hunt-roles.js WEIGHT_FOR_ROLE. Read by hr_tally_weight_suits (a tally take by a hero with no weight chosen and no armor worn). Server-only.';

delete from public.hr_role_weights;
insert into public.hr_role_weights (role, weight) values
${valuesBlock(roleWeights, (r) => `  (${q(r.role)},${q(r.weight)})`)};

-- ── Grants: the server's alone (revoke before nothing is granted) ─────────
revoke all on public.hr_role_weights from public, anon, authenticated;

-- ── Self-verification ────────────────────────────────────────────────────
do $$
declare v_bad text; v_role text;
begin
  if (select count(*) from public.hr_role_weights) <> ${roleWeights.length} then
    raise exception 'hr_role_weights holds % roles, the generator emitted ${roleWeights.length}', (select count(*) from public.hr_role_weights);
  end if;
  -- every role a weapon key plays has a weight, and every weight is one Tamsin picks for
  select string_agg(distinct r, ', ') into v_bad from public.hr_hunt_weapon_roles w cross join lateral unnest(w.roles) r
   where not exists (select 1 from public.hr_role_weights x where x.role = r);
  if v_bad is not null then raise exception 'hr_role_weights has no weight for the role(s) %', v_bad; end if;
  select string_agg(x.role, ', ') into v_bad from public.hr_role_weights x
   where not exists (select 1 from public.hr_tally_config c where c.only_row and x.weight = any (c.weights));
  if v_bad is not null then raise exception 'hr_role_weights gives a weight Tamsin does not pick for: %', v_bad; end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_role_weights', 'select,insert,update,delete') then
      raise exception 'hr_role_weights is readable or writable by %', v_role;
    end if;
  end loop;
  raise notice 'hr_role_weights OK — ${roleWeights.length} roles, digest ${ROLE_WEIGHTS_DIGEST}';
end $$;
`;

// ── 5. Write or check ────────────────────────────────────────────────────
/* GROUND PACKS: a whole file carries the base and the folded packs only (tools/pack/whole.mjs), so a new pack re-issues nothing */
wholeViewOrRerun(import.meta.url, basename(OUT));
/* a whole list refuses to erase another branch's rows (tools/lib/whole-list.mjs) */
const out = (path, text) => guardLists(text, basename(path));
const CHECK = process.argv.includes('--check');
if (CHECK) {
  const existing = await readFile(OUT, 'utf8').catch(() => null);
  if (existing === null) {
    console.error(`catalogue drift: ${OUT} is missing. Run: node tools/gen-catalogues.mjs`);
    process.exit(1);
  }
  // Compare on NORMALISED line endings. git's autocrlf checks this file out as
  // CRLF on Windows while the generator writes LF, so a byte-exact comparison
  // reported "catalogue drift" on every Windows clone even when the content was
  // identical — verified 2026-08-11, the reported drift was 100% line endings.
  // A guard that cries wolf on a whole platform is a guard people learn to skip,
  // which is worse than not having it. Content is what this check is about.
  const norm = (s) => s.replace(/\r\n/g, '\n');
  if (norm(existing) !== norm(out(OUT, sql))) {
    console.error('catalogue drift: src/data/*.js no longer matches the generated SQL.');
    console.error(`  expected digest ${DIGEST}`);
    console.error('  Run: node tools/gen-catalogues.mjs   (and re-apply the migration)');
    process.exit(1);
  }
  // THE SECOND FILE, checked with the SAME rigour and reported SEPARATELY. A
  // `--check` that covered only the first file would go green on a stale
  // hr_item_buffs, which is the drift this table exists to make impossible.
  const existingBuffs = await readFile(OUT_ITEM_BUFFS, 'utf8').catch(() => null);
  if (existingBuffs === null) {
    console.error(`item-buff catalogue drift: ${OUT_ITEM_BUFFS} is missing. `
      + 'Run: node tools/gen-catalogues.mjs');
    process.exit(1);
  }
  if (norm(existingBuffs) !== norm(out(OUT_ITEM_BUFFS, sqlItemBuffs))) {
    console.error('item-buff catalogue drift: the `buff` blocks in src/data/items.js no longer match '
      + 'the generated SQL.');
    console.error(`  expected digest ${BUFF_DIGEST}`);
    console.error('  Run: node tools/gen-catalogues.mjs   (and re-apply the migration)');
    process.exit(1);
  }
  // THE THIRD FILE, same rigour, reported SEPARATELY — a `--check` that went
  // green on a stale hr_room_perks would let the Cellar's shop line and the
  // duration hr_apply actually pays drift apart with nothing watching.
  const existingRoomPerks = await readFile(OUT_ROOM_PERKS, 'utf8').catch(() => null);
  if (existingRoomPerks === null) {
    console.error(`room-perk catalogue drift: ${OUT_ROOM_PERKS} is missing. `
      + 'Run: node tools/gen-catalogues.mjs');
    process.exit(1);
  }
  if (norm(existingRoomPerks) !== norm(out(OUT_ROOM_PERKS, sqlRoomPerks))) {
    console.error('room-perk catalogue drift: src/data/perks.js no longer matches the generated SQL.');
    console.error(`  expected digest ${ROOM_PERK_DIGEST}`);
    console.error('  Run: node tools/gen-catalogues.mjs   (and re-apply the migration)');
    process.exit(1);
  }
  // THE FIFTH FILE, same rigour, reported SEPARATELY: a stale role-default row would show a bar setting the engine does not play.
  const existingRoleDefaults = await readFile(OUT_ROLE_DEFAULTS, 'utf8').catch(() => null);
  if (existingRoleDefaults === null || norm(existingRoleDefaults) !== norm(out(OUT_ROLE_DEFAULTS, sqlRoleDefaults))) {
    console.error(`role-default catalogue drift: ${OUT_ROLE_DEFAULTS} ${existingRoleDefaults === null ? 'is missing' : 'no longer matches src/core/hunt/roles.js defaultSettings'}.`);
    console.error(`  expected digest ${ROLE_DEFAULTS_DIGEST}`);
    console.error('  Run: node tools/gen-catalogues.mjs   (and re-apply the migration)');
    process.exit(1);
  }
  // THE SIXTH FILE, same rigour, reported SEPARATELY: a stale row would strike a spell the engine casts, or leave one it cannot.
  const existingRuneSpells = await readFile(OUT_RUNE_SPELLS, 'utf8').catch(() => null);
  if (existingRuneSpells === null || norm(existingRuneSpells) !== norm(out(OUT_RUNE_SPELLS, sqlRuneSpells))) {
    console.error(`rune-spell catalogue drift: ${OUT_RUNE_SPELLS} ${existingRuneSpells === null ? 'is missing' : 'no longer matches src/data/runes.js + abilities.js'}.`);
    console.error(`  expected digest ${RUNE_SPELLS_DIGEST}`);
    console.error('  Run: node tools/gen-catalogues.mjs   (and re-apply the migration)');
    process.exit(1);
  }
  // THE SEVENTH FILE, same rigour, reported SEPARATELY: a stale line would pay a kit the data no longer holds.
  const existingKitLines = await readFile(OUT_KIT_LINES, 'utf8').catch(() => null);
  if (existingKitLines === null || norm(existingKitLines) !== norm(out(OUT_KIT_LINES, sqlKitLines))) {
    console.error(`kit-line catalogue drift: ${OUT_KIT_LINES} ${existingKitLines === null ? 'is missing' : 'no longer matches src/data/start-kit.js'}.`);
    console.error(`  expected digest ${KIT_LINES_DIGEST}`);
    console.error('  Run: node tools/gen-catalogues.mjs   (and re-apply the migration)');
    process.exit(1);
  }
  // THE EIGHTH FILE, same rigour, reported SEPARATELY: a stale row would grant recruits at a Level or in a job the data no longer says.
  const existingRecruits = await readFile(OUT_RECRUITS, 'utf8').catch(() => null);
  if (existingRecruits === null || norm(existingRecruits) !== norm(out(OUT_RECRUITS, sqlRecruits))) {
    console.error(`recruit catalogue drift: ${OUT_RECRUITS} ${existingRecruits === null ? 'is missing' : 'no longer matches src/data/recruits.js'}.`);
    console.error(`  expected digest ${RECRUITS_DIGEST}`);
    console.error('  Run: node tools/gen-catalogues.mjs   (and re-apply the migration)');
    process.exit(1);
  }
  // THE NINTH FILE, same rigour, reported SEPARATELY: a stale row would give a hero with no armor a weight its role does not call for.
  const existingRoleWeights = await readFile(OUT_ROLE_WEIGHTS, 'utf8').catch(() => null);
  if (existingRoleWeights === null || norm(existingRoleWeights) !== norm(out(OUT_ROLE_WEIGHTS, sqlRoleWeights))) {
    console.error(`role-weight catalogue drift: ${OUT_ROLE_WEIGHTS} ${existingRoleWeights === null ? 'is missing' : 'no longer matches src/data/hunt-roles.js WEIGHT_FOR_ROLE'}.`);
    console.error(`  expected digest ${ROLE_WEIGHTS_DIGEST}`);
    console.error('  Run: node tools/gen-catalogues.mjs   (and re-apply the migration)');
    process.exit(1);
  }
  console.log(`catalogue in sync (${items.length} items, digest ${DIGEST.slice(0, 12)}…)`);
  console.log(`role weights in sync (${roleWeights.length} roles, digest ${ROLE_WEIGHTS_DIGEST.slice(0, 12)}…)`);
  console.log(`recruits in sync (${recruitJobs.length} jobs, ${recruitNames.length} names, digest ${RECRUITS_DIGEST.slice(0, 12)}…)`);
  console.log(`kit lines in sync (${kitLines.length} lines, digest ${KIT_LINES_DIGEST.slice(0, 12)}…)`);
  console.log(`role defaults in sync (${ROLE_IDS.length} roles, digest ${ROLE_DEFAULTS_DIGEST.slice(0, 12)}…)`);
  console.log(`rune spells in sync (${RUNE_SPELL_IDS.length} spells, digest ${RUNE_SPELLS_DIGEST.slice(0, 12)}…)`);
  console.log(`item buffs in sync (${itemBuffs.length} foods, digest ${BUFF_DIGEST.slice(0, 12)}…)`);
  console.log(`room perks in sync (${roomPerks.length} rungs, digest ${ROOM_PERK_DIGEST.slice(0, 12)}…)`);
} else {
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, out(OUT, sql), 'utf8');
  console.log(`wrote ${OUT}`);
  console.log(`  ${items.length} items · ${itemSlots.length} slot pairs · ${activities.length} activities`);
  console.log(`  digest ${DIGEST}`);
  await writeFile(OUT_ITEM_BUFFS, out(OUT_ITEM_BUFFS, sqlItemBuffs), 'utf8');
  console.log(`wrote ${OUT_ITEM_BUFFS}`);
  console.log(`  ${itemBuffs.length} buff foods · types ${BUFF_TYPES.join(', ')}`);
  console.log(`  digest ${BUFF_DIGEST}`);
  await writeFile(OUT_ROOM_PERKS, out(OUT_ROOM_PERKS, sqlRoomPerks), 'utf8');
  console.log(`wrote ${OUT_ROOM_PERKS}`);
  console.log(`  ${roomPerks.length} rung payloads · rooms ${ROOM_IDS.join(', ')}`);
  console.log(`  digest ${ROOM_PERK_DIGEST}`);
  await writeFile(OUT_ROLE_DEFAULTS, out(OUT_ROLE_DEFAULTS, sqlRoleDefaults), 'utf8');
  console.log(`wrote ${OUT_ROLE_DEFAULTS}`);
  console.log(`  ${ROLE_IDS.length} roles · digest ${ROLE_DEFAULTS_DIGEST}`);
  await writeFile(OUT_RUNE_SPELLS, out(OUT_RUNE_SPELLS, sqlRuneSpells), 'utf8');
  await writeFile(OUT_RECRUITS, out(OUT_RECRUITS, sqlRecruits), 'utf8');
  console.log(`wrote ${OUT_RECRUITS}`);
  console.log(`  ${recruitJobs.length} jobs · ${recruitNames.length} names · digest ${RECRUITS_DIGEST}`);
  await writeFile(OUT_KIT_LINES, out(OUT_KIT_LINES, sqlKitLines), 'utf8');
  console.log(`wrote ${OUT_KIT_LINES}`);
  console.log(`  ${kitLines.length} kit lines · digest ${KIT_LINES_DIGEST}`);
  await writeFile(OUT_ROLE_WEIGHTS, out(OUT_ROLE_WEIGHTS, sqlRoleWeights), 'utf8');
  console.log(`wrote ${OUT_ROLE_WEIGHTS}`);
  console.log(`  ${roleWeights.length} roles · digest ${ROLE_WEIGHTS_DIGEST}`);
  console.log(`wrote ${OUT_RUNE_SPELLS}`);
  console.log(`  ${RUNE_SPELL_IDS.length} rune spells · digest ${RUNE_SPELLS_DIGEST}`);
}
