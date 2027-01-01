#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-hunt-sessions.mjs — GENERATE THE SERVER CATALOGUE HUNT SESSIONS
// NEED (ruling HR-2026-10-14, lanes C1 / C2 / S1).
//
// Postgres validates every hunt intent and re-proves every settle against
// these rows and never against a client value. Every row comes from src/data,
// which stays the one source of game content:
//   hr_hunt_supplies       src/data/supplies.js SUPPLIES (kind, essential, heals, buff type)
//   hr_hunt_basic_supplies src/data/supply-basics.js BASIC_SUPPLIES — the store's
//                          supplies paid per use: kind, crafted partner, heals |
//                          mana, gold price (the player's bar slot picks the row;
//                          no row serves a hunt tier — Tyler 2026-10-19), and the
//                          uses one buy gives (supply-basics.js sheafOf: `sheaf`)
//   hr_hunt_travel         src/data/hunts.js HUNTS + trainingHunt() of every
//                          non-boss, non-champion monster (travelS)
//   hr_hunt_target_modes   rule-subjects.js TARGET_MODES
//   hr_hunt_resumable_kinds hunt-sessions.js RESUMABLE_KINDS ('training' reserved)
//   hr_hunt_limits         rule-subjects.js ACTION_SET_LIMITS + HERO_DISTANCE,
//                          hunt-sessions.js SESSION_LIMITS + STAMINA_LOW_MIN +
//                          SESSIONS_KEPT + KNOCKOUT_MS + GOLD_FLOOR +
//                          STAMINA_MAX_MS { free, premium } (as `stamina_free_min` /
//                          `stamina_premium_min`) + DEATH_XP_LOSS (`death_xp_permille`)
//                          + VALUE_HEADROOM, COMBAT_BALANCE.tickMs (`swing_interval_ms`),
//                          party.js PARTY.maxSize (`party_max`), session/config.js
//                          maxConcurrentCharacters (`max_concurrent`), hunt-tuning.js
//                          worldMaxBytes (`world_max_bytes`), abilities.js' largest
//                          per-cast ammo (`ability_ammo_max`), hunt-report.js HUNT_REPORT.fallsMax
//                          (`report_falls_max`: the Danger scale's falls one report keeps)
//   hr_hunt_lanes          the cooldown lanes, ONE source each: consumables.js
//                          CONSUMABLE_RULES.laneMs (food and drink, `consumable`)
//                          and abilities.js ABILITY_LANES (`offense`, `heal`)
//   hr_hunt_action_ids     what a bar slot may name (hr_hunt_slot_check): condition-metrics.js ATTACK_KINDS, every food and
//                          drink of consumables.js CONSUMABLES, every ammo some weapon can shoot (src/core/hunt/conditions.js
//                          attackItem: no rune, no whetstone). Moved here from the APPLIED 2027-01-13-slot-truth.sql
//                          (lane/bench-cut-server, HANDOFFS 2026-11-28 kit-bands-6-9 item 7), so a new drink is a data row again
//   hr_hunt_abilities      abilities.js ABILITIES (the bar's vocabulary; `ord` = its order there,
//                          the default bar's order)
//   hr_hunt_weapon_roles   hunt-roles.js ROLE_KEYS: each role key's roles, ability discipline
//                          and shield arm (the key a worn shield turns it into: SHIELD_ARM)
//   hr_hunt_shields        shields.js isShield over ITEMS: the off-hands that make a shield arm
//   (hr_hunt_roles         RETIRED 2027-01-13: a role no longer names one discipline; kept
//                          empty, as applied history's bodies name it)
//   hr_hunt_set_options    hunt-sessions.js ACTION_SET_OPTIONS (target / limit / enum / bool)
//   hr_hunt_grounds        hunt-grounds.js HUNT_GROUNDS: per hunt, its ground, seats,
//   hr_hunt_ground_spawns  pockets, respawn and every monster a pull can bring (each
//                          pocket's whole pack: the settle's value bound; spawns = as built),
//                          and density_max per party size (densityFor: the per-ground
//                          density pick's ceiling, hr_hunt_density_set)
//   hr_hunt_world_shape    world-state.js WORLD_VERSION + SHAPE (a world encoded under
//                          any other field list is refused by the settle) + FIELDS as
//                          name -> column index, so SQL reads a unit's field by name
//   hr_hunt_cover_items    hunt-sessions.js coverSellable over every common monster drop
//                          (>= 5%) the vendor buys: what sell-to-cover may sell
//   hr_hunt_end_reasons    hunt-sessions.js END_ORDER (reason, position) + RESUME_AFTER_END
//   hr_hunt_kill_bounds    the most ONE kill of each monster can pay (the value bound)
//   hr_hunt_vendor_value   vendorPriceOf (supabase/functions/hr-accrue/catalogue.js)
//   hr_boss_calls          boss-calls.js BOSS_CALLS + BOSS_CALL_RULES: which rooms, what fee, how many a day, how long (Call out). A called row and its room
//                          are refused here unless they pay NOTHING: xp 0, gp [0, 0], no drops; never in hr_hunt_roster
//   hr_premium_login_reward premium.js PREMIUM_LOGIN_REWARD
//   + CHECKS GENERATED FROM DATA on tables other files own: hunt_sessions
//     end_reason, player_action_sets slots (the bar's length), the timeline's
//     event types, player_state.last_activity_* (RESUMABLE_KINDS, DEFAULT_RESUME)
//
// RETIRED with the C2 action bar (lane S1, 2026-10-17; the bar is configuration,
// hunts are idle): hr_hunt_rule_subjects, hr_hunt_buff_types, hr_hunt_slot_kinds,
// hr_hunt_slot_targets, hr_hunt_default_preset, the pull count and its cap and
// the per-group cooldown limits. This generator no longer writes them;
// 2026-10-23-hunt-settings-options.sql drops them with their last readers.
//
// ── WHICH FILE (the forward-file rule) ───────────────────────────────────────
// The catalogue is a FORWARD file: an applied generated file is history and is
// never regenerated in place. 2026-10-21 (C1), 2026-10-22 (C2) and
// 2026-10-23-demolition-hunt-catalogue.generated.sql (P0, applied 2026-10-17)
// are history; lane S1's data moves (the bar retired, abilities and grounds
// catalogued, food and drink on one 1 s lane, the switch default, premium's
// stamina caps, the party size, the world's shape) start
// 2026-10-23-hunt-sessions-catalogue.generated.sql (APPLIED 2026-10-18, history).
// Lane S2's drinks (six packable mana supplies, kind 'mana') and the action
// engine's data moves (END_ORDER's `rule`, the density and gathering options,
// the world's ruleHold + density) share ONE forward file,
// 2026-10-25-hunt-sessions-catalogue.generated.sql (integration v0.2.1), which
// rewrites every table it names wholesale, widens hr_hunt_supplies' kind to
// 'mana' and precedes 2026-10-25-action-conditions.sql. The core rebuild's
// 2026-10-27 file is history (APPLIED 2026-10-19 15:15); Tyler's 2026-10-19
// tracker answers (food and drink on ONE 2 s cooldown; no walk until the town
// has destinations: every travel_s 0) start
// 2026-10-28-hunt-sessions-catalogue.generated.sql; 2026-10-30 (no default resume) is history
// (APPLIED 2026-10-20); the drop tables (lane/a-drop-tables, 2026-10-20) and the
// practice kit's weapons (lane/b-hero-creation: hr_hunt_weapons, the hatchets
// play 'axe' = Melee DPS) start 2026-11-02-hunt-sessions-catalogue.generated.sql;
// the caster economy's 2026-11-03 file is history (APPLIED 2026-10-21); the one
// element vocabulary (lane/a-spell-elements: Nature's Wrath untyped at 20 mana,
// the dead vulnUntil out of the world's shape) starts
// 2026-11-04-hunt-sessions-catalogue.generated.sql (history once written); the
// dead effects (lane/a-dead-effects: markPm replaces markBy, healedAt leaves the
// world's shape) start 2026-11-05-hunt-sessions-catalogue.generated.sql (history
// once written); the Challenge hold (lane/a-combat-bugs: holdMs replaces chalMs in
// the world's shape) starts 2026-11-06-hunt-sessions-catalogue.generated.sql (APPLIED
// 2026-10-21 with v0.2.24, history). The next forward file is
// 2026-11-18-hunt-sessions-catalogue.generated.sql, ONE file for every lane staged
// since (the v0.2.28 integration collapsed the never-applied 11-07, 11-08, 11-12
// and 11-17 files into it): THE PLAYER PICKS THE STORE ITEM (lane b-supplies-bury:
// the store rows carry no `tiers`, hr_hunt_travel no `tier`, the Plain Fire Rune
// joins the store; apply after 2026-11-07-store-by-slot.sql, which restates their
// readers); the four-slot drop tables (lane c-loot-loop: the imbuement items, one
// junk row per monster; after 2026-11-18-loot-catalogue.generated.sql, which
// carries the items); Mosslight Glade's five monsters (lane c-ground-16-31: kill
// bounds, vendor values, training rows; the glade is STAGED, so no hunt, travel or
// ground row); density's own home (lane c-density-home: no density option, every
// ground's density_max; apply right before 2026-11-17-hunt-density-home.sql). The
// 2026-11-18 file is the v0.2.29 chain (history once applied); the next forward file
// is 2026-11-23-hunt-sessions-catalogue.generated.sql (the v0.2.30 integration
// collapsed the never-applied 11-13 and 11-21 files into it): the Warrens' tier-3
// store food (lane b-armour-weights) and the reachable monster roster (lane c-monster-ladders).
//
//   Regenerate:  node tools/gen-hunt-sessions.mjs
//   Verify:      node tools/gen-hunt-sessions.mjs --check     (exit 1 on drift)
//   Selftest:    node tools/gen-hunt-sessions.mjs --selftest  (the refusals bite)
//
// REFUSES (throws, nothing written): a bad id shape, a supply whose kind is not
// heal/buff/ammo, a heal that heals nothing, a buff with no combat buff type, a
// travel time that is not a multiple of 10 in 0..300, an ability with an
// unknown lane, a ground naming an unknown hunt or monster, an on-empty default
// that is not `switch`, a stamina cap that is not a whole minute or a premium
// cap below the free one, and a training id that collides with a named hunt.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-4, step "Hunt sessions DB — bag, one open session, settle applier, tally = ledger"):
//  Lane C1 hunt sessions (2026-10-21-hunt-sessions*.sql, ruling HR-2026-10-14):
//  the catalogue is GENERATED from src/data (supplies, rule subjects, limits,
//  travel, vendor value); on the real chain the bag conserves across pack /
//  settle / restock / change / leave, one session is open, forged qty / time /
//  windows are refused, a press only re-orders, tally = Σ ledger, and a second
//  apply is byte-identical. --mutate plants eleven body defects (each red on
//  its arm) and two text defects the file's own §8 must refuse.
// ════════════════════════════════════════════════════════════════════════
import { wholeViewOrRerun } from './pack/whole.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { HUNTS, OPEN_HUNTS, CALLED_HUNTS, OPEN_HALL_HUNTS, TRAINING_HUNTS, TOWER_HUNTS, trainingHunt } from '../src/data/hunts.js';
import { OPEN_BOSS_HALLS, BOSS_HALL_RULES } from '../src/data/boss-halls.js';
import { REVEAL_BANDS } from '../src/data/loot-bands.js';
import { TRAINING_RULES, TRAINING_PLACES, TRAINING_SKILLS, TRAINING_GEAR, TRAINING_GEAR_ITEMS, TRAINING_RATE_PM, trainingHuntId } from '../src/data/training.js';
import { PROPERTY_TIERS } from '../src/data/homestead-tiers.js';
import { BOSS_CALLS, BOSS_CALL_RULES } from '../src/data/boss-calls.js';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';
import { SUPPLIES, COMBAT_BUFF_TYPES } from '../src/data/supplies.js';
import { BASIC_SUPPLIES, sheafOf } from '../src/data/supply-basics.js';
import { DRINK_ITEMS } from '../src/data/drinks.js';
import { ACTION_SET_LIMITS, TARGET_MODES, DEFAULT_TARGET_MODE, HERO_DISTANCE } from '../src/data/rule-subjects.js';
import { SESSION_LIMITS, END_ORDER, NO_FIGHT_END_MIN, NO_KILL_END_MIN, STAMINA_LOW_MIN, SESSIONS_KEPT, DEATH_XP_LOSS, STAMINA_MAX_MS,
  RESUMABLE_KINDS, RESUME_AFTER_END, GOLD_FLOOR, SUPPLY_SOURCE, ON_EMPTY, ACTION_SET_OPTIONS, VALUE_HEADROOM,
  DEFAULT_RESUME, EVENT_COPY, GATHER_SHARE, coverSellable } from '../src/data/hunt-sessions.js';
import { CONSUMABLE_RULES, CONSUMABLES } from '../src/data/consumables.js';
import { ATTACK_KINDS } from '../src/data/condition-metrics.js';
import { attackItem } from '../src/core/hunt/conditions.js';
import { ABILITIES, ABILITY_LANES, ABILITY_RULES, AREA_TARGETS } from '../src/data/abilities.js';
import { MONSTER_SPELLS, SPELL_BOUNDS } from '../src/data/monster-spells.js';
import { HUNT_ROLES, ROLE_KEYS, SHIELD_ARM, roleWeaponOf } from '../src/data/hunt-roles.js';
import { isShield } from '../src/data/shields.js';
import { HUNT_XP } from '../src/data/hunt-xp.js';
import { OPEN_GROUNDS, DENSITY_PICK, MAX_HEROES, densityFor, reachableOf } from '../src/data/hunt-grounds.js';
import { CALLED_GROUNDS, HALL_GROUNDS, OPEN_HALL_GROUNDS, TRAINING_GROUNDS, TOWER_GROUNDS } from '../src/data/hunt-grounds.js';
import { WORLD_BOSS_HUNTS, WORLD_BOSS_GROUNDS } from '../src/data/world-boss.js';
import { HUNT_TUNING } from '../src/data/hunt-tuning.js';
import { HUNT_REPORT } from '../src/data/hunt-report.js';
import { PARTY } from '../src/data/party.js';
import { SESSION_CONFIG } from '../src/session/config.js';
import { PREMIUM_LOGIN_REWARD } from '../src/data/premium.js';
import { WORLD_VERSION, SHAPE, FIELDS as WORLD_FIELDS } from '../src/core/hunt/world-state.js';
import { landsAs } from '../src/data/gear-cuts.js';
import { vendorPriceOf } from '../supabase/functions/hr-accrue/catalogue.js';
import { COMBAT_BALANCE } from '../src/core/combat.js';
import { VITALS, ARMOUR_SLOTS, COMBAT_XP } from '../src/data/core-model.js';
import { isMain } from '../tests/_is-main.mjs';
import { guardLists } from './lib/whole-list.mjs';
import { retiredOn } from './lib/retired-spawns.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** The world fields SQL reads by name (hr_hunt_section_view / hr_hunt_settings_view, 2026-10-23-hunt-world-state.sql;
    hr_hunt_party_view, 2026-10-23-hunt-party.sql). */
export const WORLD_FIELDS_READ = Object.freeze({
  unit: Object.freeze(['id', 'side', 'kind', 'alive', 'x', 'y', 'hp', 'maxHp', 'target', 'mana', 'maxMana', 'shield', 'otHp', 'otMana',
    'role', 'dist', 'chase', 'tmode', 'stance']),
  world: Object.freeze(['leader']),
});
/* THE REACHABLE ROSTER (lane c-monster-ladders, 2026-10-22): hr_hunt_roster, what a player can meet on the open grounds
   (hunt-grounds.js reachableOf); the Bestiary's total reads it (2026-11-24-bestiary-roster.sql, applied after this file).
   The loot roster went with the collection milestones (cut 2026-10-22, 2026-12-02-old-rewards-cut.sql). */
/* THE STYLE LADDER (lane c-style-gear, designer 2026-10-22): 2026-11-23 is the v0.2.30 chain (history once applied); the
   two new tier-2 weapons (Iron Hatchets, Oak Crossbow) and the made rungs' ladder values (Longbow, Oak Staff, Iron Warhammer)
   land in this forward file, applied after 2026-11-30-gear-ladder-catalogue (hr_items first): the same full replace. */
/* v0.2.31 integration: ONE forward file per generator after the newest APPLIED (2026-11-20): the roster, the open glade and the style ladder's weapons
   (2026-11-23, now history). WHO HOLDS THE PACK (lane/b-tank-choice, Tyler 2026-10-22): the world gains `hold` / `holdNext`
   (targeting.js), so hr_hunt_world_shape changes: ONE forward file after the v0.2.32 sequence (its newest file is 2026-12-08-party-hold.sql). */
/* LEAVE TOGETHER (lane/b-party-leave-together, Tyler 2026-10-22): END_ORDER gains `party_member_left`; 2026-12-18 carried it
   (APPLIED with v0.2.36, history now, never regenerated). THE LOOT BANDS (lane b-loot-bands, designer + Tyler 2026-10-23):
   every ground's banded drop rows, the Trophies and the Ruff as vendor values and dropped gear selling by tier: 2026-12-20
   (APPLIED with v0.2.37, history now, never regenerated). THE SPELL RELEASE (lanes b-spell-core S1a, b-spell-content S3,
   b-spell-roles S1b, b-spell-balance; Tyler + designer 2026-10-23): the store's Plain Iron Arrows, the retired eat-at /
   drink-at options and their limits, the casters' mana basic in the magic bound; the family x tier runes and one store
   rune a family, each spell's family rune, Rend / Frost Lance on; the SUPPORT lane, the role keys' disciplines and shield
   arms (hr_hunt_weapon_roles), the shields (hr_hunt_shields) and hr_hunt_roles retired; the 1 g store shot. ONE forward
   file ON TOP of the APPLIED 12-20 one (the staged 12-21, 12-22 and 12-24 files collapsed into it, never applied), applied
   after 2027-01-13-items-catalogue (hr_items first) and right before 2027-01-13-spell-content.sql. */
/* INNER FLAME (lane b-inner-flame, Tyler 2026-10-25): 2027-01-13 is APPLIED history. The regen limits' keys prayer_regen_*
   -> flame_regen_* (hr_hunt_limits; read by hr_regen_permille, restated in 2027-01-31-inner-flame.sql) and the Hearth's
   fuels in the loot's vendor values land in ONE forward file, the same full replace, applied after
   2027-01-31-items-catalogue.generated.sql (hr_items first) and before 2027-01-31-inner-flame.sql. */
/* THE OLD INNER FLAME'S REGEN, RETIRED (lane/cloud-company-flame; 02-architecture.md 2b, 21 section 1.8 step 5): 1155-retire-old-flame-regen.sql
   retired its one reader and deleted hr_hunt_limits' two flame_regen_* rows; 1200-defense-yard-hunt-sessions-catalogue, the first forward
   catalogue after it, writes them no more (lane/d-skill-dials 2026-12-10: still emitting them, it brought them back, and the restore census
   read 49 limit rows for 47). */
/* THE LEVEL CURVE'S OWN ROWS (lane/b-level-curve, 2026-10-27): the Level curve leaves hr_hunt_limits (level_quartic /
   level_cubic / level_linear) for its own table, hr_level_curve (tools/gen-level-curve.mjs). The next forward file sits ON
   TOP of Inner Flame's 2027-01-31 one (every table as it has them) but for those three rows, applied right AFTER
   2027-02-01-level-curve.generated.sql (which moves the curve functions off them first). */
/* THE FIRST-HOUR RUNG (lane b-first-hour, 2026-10-28): 2027-02-01 is APPLIED history; the Graypelt Cloak's vendor value
   lands in this forward file, the same full replace, applied after 2027-02-05-first-hour-bench-inputs.generated.sql. */
/* WICKSTEAD (lane b-greenhaven-6, 2026-10-28): 2027-02-05 is APPLIED history; the staged farm ground's four imbuement items'
   vendor values land in this forward file, the same full replace, applied after 2027-02-06-wickstead-items-catalogue. */
/* THE UNSOURCED ITEMS (lane b-unsourced-items, 2026-10-28): 2027-02-06 is APPLIED history; the Warrens' six tier-3 glove and belt
   Rares join the skulker's and digger's kill bounds in this forward file, applied after 2027-02-08-unsourced-bench-inputs. */
/* THE CELLAR RESPAWN (lane/a-pull-freeze, Coordinator ruling 2026-10-29, report #69): 2027-02-08 is APPLIED history; the Mill
   Cellar's respawn_ms 30,000 -> 32,000 lands in this forward file, the same full replace. The settle's kill bound reads
   respawn_ms and TIGHTENS: the hr-accrue edge carrying the 32 s ground deploys BEFORE this apply. */
/* THE DROP BOUNDS (lane/c-bear-meat-bound, P1 2026-10-30): 2027-02-09 is APPLIED history; every monster a pull can bring
   gets its spawn row (groundRows, the Glade's Brook Bear), and the self-check executes the settle's item bound for every
   item a ground's monsters drop (dropNeeds), the same full replace. */
/* THE NO-FIGHT END (lane/a-no-fight, designer 2026-10-31): 2027-02-10 is APPLIED history; END_ORDER's no_fight + its limit and
   the world's fightAt (a new shape) land in this forward file, the same full replace, applied right before
   2027-02-11-no-fight-settle.sql. */
/* THE BROOK BEAR'S PELT (lane/c-house-pelts, Andy's report, 2026-10-31): 2027-02-11 is APPLIED history; the Bear Pelt joins the
   bear's kill bound in this forward file, the same full replace. No shape, no limit moves.
   THE BOUND WIDENS, so this applies BEFORE the hr-accrue edge that drops pelts. */
/* A PARTY'S DEFAULT PULL (lane/b-party-class-xp, designer 2026-11-01): 2027-02-16-house-pelts is the file before this one, and this
   one carries it; hr_hunt_grounds.spawns of the Cellar, the Thicket, Wickstead and the Glade grows by pockets x the largest pull, the
   same full replace. The bound only WIDENS: this file applies BEFORE the hr-accrue carrying the pull deploys (an edge first has every
   such party refused kills_over, then forfeited). */
/* THE CRAFT WAGE (lane/c-craft-economy, designer 2026-11-01): 2027-02-16-party-pull is the file before this one, and this one carries it;
   hr_hunt_vendor_value moves for gathered and refined goods, the same full replace. No kill bound, spawn or shape moves. */
/* KLAPPA'S CLUB (lane/c-klappa-club, designer 2026-11-03): 2027-02-21-rulings is APPLIED history; hr_hunt_vendor_value gains the club's bid, the same full replace. No kill bound, spawn or shape moves. */
/* NOTHING REFUSES A LEVEL (lane/c-risk-ladder, Tyler 2026-11-04 UTC): 2027-02-23-klappa is APPLIED history; hr_hunt_limits loses below_range_refuse, the same full replace, applied AFTER
   2027-02-24-risk-no-level-block.sql (the old gate reads a missing limit as a hard floor). No kill bound, spawn or shape moves. */
/* GOLD MATTERS (lane/c-gold-matters, designer 2026-11-03): 2027-02-24-risk is the file before this one and this one carries it; 15 monsters' coin moves hr_hunt_kill_bounds' gold_max (down on Wickstead, the Glade's
   poachers, the Sewer's bat and spider; up on the Warrens and the Rat King) and tier 2's hourly armor moves hr_hunt_vendor_value, the same full replace. No spawn, limit or shape moves. */
/* THE RUNE LADDER (lane/c-rune-ladder, Tyler 2026-11-05): 2027-02-28-temper-craft is the file before this one and this one carries it; the deeper store runes join hr_hunt_basic_supplies and the deeper runes' bids move in hr_hunt_vendor_value, the same full replace. No kill bound, spawn, limit or shape moves. */
/* ETCHED 12 G (lane/c-etched-12g, Tyler 2026-11-05): 2027-03-08-rune-ladder is APPLIED history; the Etched store rune's price is 12 g (was 10), the same full replace. No kill bound, spawn, limit or shape moves. */
/* CALL OUT (lane/c-boss-call, Tyler 2026-11-04): 2027-03-11-etched-12g is the file before this one (staged ahead of it, v0.2.98) and this one carries it; the two called rooms (grounds, spawn rows, travel), their called monsters (kill bounds of nothing),
   END_ORDER's boss_felled and boss_time and the new hr_boss_calls land in this forward file, the same full replace, applied right before 2027-03-12-boss-call.sql. No world shape moves. */
/* CRAFTED JEWELRY (lane/c-jewelry-sample, Tyler 2026-11-05): 2027-03-12-boss-call is the file before this one and this one carries it (and Etched's 12 g); the Turncoat's rare
   Banded Signet becomes a Road Carnelian (hr_hunt_drop_rows, hr_hunt_kill_bounds) and hr_hunt_vendor_value gains the carnelian's and the graded rings' bids, the same full
   replace, applied after 2027-03-13-gm-tools.sql. No spawn, limit or shape moves. */
/* THE KOBOLD'S LUCKY FIND (lane/t-v099-reds, 2026-11-06): 2027-03-14-jewelry is APPLIED history; the off-roster Kobold's lucky row, the Banded Signet until jewelry
   became crafted, is an Iron Helm (tests/lucky-finds.mjs: four a tier), so its hr_hunt_kill_bounds row names the helm, the same full replace. No spawn, limit, bid or
   shape moves, and no ground fields a Kobold: either order against the edge. */
/* ONE FORMULA FOR EVERY HUNT (lane/b-ground-formula, Tyler 2026-11-07): 2027-03-17-lucky-kobold is APPLIED history; every open ground's thirty monsters are written by
   tools/gen-ground-stats.mjs, so their hr_hunt_kill_bounds rows move (gold_max, xp_max), the same full replace. Some bounds WIDEN (the Barn Wasp, the Walking Vine, the Warrens' coin, the
   Sluicer pay more a kill), so this applies BEFORE the hr-accrue edge carrying the same src/data/monsters.js. No spawn, limit, bid or shape moves. */
/* RUNE SUPPLY PER SLOT (lane/b-rune-supply, Tyler 2026-11-08): 2027-03-20-ground-formula is APPLIED history; END_ORDER's runes_out (a spell slot set to "Leave the hunt"
   with none of its ticked runes left; RESUME_AFTER_END too) lands in hr_hunt_end_reasons and hunt_sessions.end_reason's CHECK in this forward file, the same full replace,
   applied right before 2027-03-24-rune-supply.sql (its §0 and the settle's proof arm read the reason). No kill bound, spawn, limit, bid or shape moves. */
/* THE DEATH SHARE (lane/c-death-and-slots, Tyler 2026-11-09): 2027-03-24-rune-supply is APPLIED history and this file carries it (runes_out); death_xp_permille 20 -> 60 and the death_xp_base
   row cut, the same full replace, AFTER 2027-03-25-death-share.sql (its precondition) and BEFORE the hr-accrue carrying DEATH_XP_LOSS 0.06. */
/* ONE PACK FOR EVERY GROUP (lane/b-one-difficulty, Tyler 2026-11-08: "a solo person gets a small exp boost BUT the difficulty should be unchanged"):
   2027-03-25-death-share is APPLIED history and this file carries it (death_xp_permille 60, no death_xp_base row) with rune supply's runes_out. The party scale is gone, so a monster unit no longer carries its yield share (pull-cycle.js PERSISTED
   loses yieldPm): hr_hunt_world_shape moves (its shape and fields), the same full replace. The re-tune moves the most one kill pays (hr_hunt_kill_bounds)
   for 25 monsters, and hr_hunt_abilities gains Undertow, the Healer's strike when it hunts alone (Tyler 2026-11-09; abilities.js `alone`, read by the
   engine only; no column carries it). No spawn, limit or bid. THE SHAPE MOVES, so the old engine refuses every stored world once this applies: the
   hr-accrue deploy carrying the same src/core follows AT ONCE (each running hunt's world restarts once, as on any shape change). */
/* THE GEAR SALE LADDER (lane/b-phase0-tier4, designer 2026-11-08): 2027-03-26-one-difficulty is the file before this one and this file carries it whole (its world shape, kill bounds
   and Undertow; the death share's rows and rune supply's runes_out with it). hr_hunt_vendor_value, the bid Dispatch loot pays, the Shop shows, the Weighhouse floors on and the bench tax
   reads, moves for gear of tier 4 and up (loot-bands.js VENDOR_GEAR_RATES 0.075 / 0.033 / 0.015, tiers 7 and 8 at tier 6's), every such bid DOWN from tier 3's 0.14; the made Mithril Hatchets and
   Maple Crossbow join it and hr_hunt_weapons. No kill bound, spawn, limit, ability or shape moves. AFTER 2027-03-27-phase0-tier4-items-catalogue (the self-check wants both weapons in
   hr_items), then the hr-accrue carrying the same loot-bands.js at once: vendor_sell is priced by the edge, so until it deploys the Sell tab pays the old bid this table no longer shows. */
/* A HERO ALONE MAY CALL OUT A BOSS (lane/c-call-out-and-bear, the designer's ruling 2, 2026-11-10): BOSS_CALL_RULES.partyMin is gone, so hr_boss_calls loses
   party_min (dropped here, if it exists). 2027-03-27-phase0-tier4 is the file before this one and this file carries it whole; against it only hr_boss_calls's
   column, its insert, the digest and the header differ. AFTER 2027-04-05-call-out-alone.sql, which restates the one body that read the column
   (hr_boss_call_quote): applied before it, the live quote would read a dropped column until that file landed. No kill bound, spawn, limit, ability, bid
   or shape moves, so no hunt pauses and the edge needs no order with it. */
/* ONE PACK ON NORMAL FOR EVERY GROUP, AND THE BROOK BEAR AS BUILT (lane/c-brook-bear; Tyler 2026-11-11 "No, if they want bigger pulls they need to up
   the difficulty"; the designer's ruling 3): hunt-grounds.js partyPull is gone, so hr_hunt_grounds.spawns of the Cellar, the Thicket, Wickstead and
   the Glade falls back to their rows as built (the 2027-02-16 widening comes out), and the Glade's Vine Hollow stands the bear (the spawn rows count
   each pocket's whole pack, so they do not move). 2027-04-05-call-out is the file before this one and this file carries it whole. THE BOUND NARROWS:
   this file applies AFTER the hr-accrue carrying the same hunt-grounds.js (an old engine still pulls a party's bigger pack, which the narrower
   bound refuses kills_over), and once no party hunt that began on Normal on those four grounds before that deploy is still running. */
/* AREA SPELLS (lane/b-area-set, Tyler 2026-11-08: "start giving some monsters some aoe spells and our heros some more aoe spells"): 2027-04-07-brook-bear is the file before
   this one and this one carries it whole (the gear sale ladder's bids and its two weapons, and under it one difficulty's kill bounds, Undertow, death_xp_permille 60, no death_xp_base, runes_out). hr_hunt_abilities gains the four hero area abilities
   (Turning Cut, Raking Shot, Hoarfrost, Spring Tide); a monster unit carries its spell cooldowns and its live cast (monster-spells.js PERSISTED: spellCds, cast), so
   hr_hunt_world_shape moves; and hr_hunt_limits gains spell_windup_min_ms (monster-spells.js SPELL_BOUNDS), the number the settle's Defense bound leans on: a spell's landing is a
   blow taken at the plain rate, once a windup, and the bound prices a block every swing interval, so it holds while the least windup x block_mult covers the swing interval
   (refused here, and executed by the file's self-check). No kill bound, spawn, bid, end reason or ground moves. Postgres reads no spell row: the engine casts them. THE SHAPE MOVES,
   so the hr-accrue carrying the same src/core follows AT ONCE, and the client that draws the warning marks is live BEFORE that edge (never the edge first: a spell would land unwarned). */
/* COMBAT TRAINING (lane/c-combat-training, Tyler 2026-11-08: "a public yard paid by the hour", "a personal training dummy for houses"; src/data/training.js):
   2027-04-15-area-spells is the file before this one and this one carries it whole. The eight training grounds (yard and house, one per trained skill) join
   hr_hunt_grounds, hr_hunt_ground_spawns, hr_hunt_travel; the training dummy joins hr_hunt_kill_bounds (no coin, no drop; its XP bound is its health at the
   hit rate, the most one blow on it can teach); and the training rules land as hr_training_rules and hr_training_grounds, which hr_training_start, the
   settle's hourly charge and its window check read (2027-04-16-combat-training.sql, which applies right after this file). No other row, bound, limit,
   end reason or world shape moves: the hr-accrue that plays the grounds can land before or after this file, and the verb that opens them lands after both. */
/* THE BROOK BEAR'S PURSE, BACK ON THE FORMULA (lane/d-no-profit-molds, designer 2026-11-13, NO PROFIT MOLDS): 2027-04-16-combat-training is APPLIED
   history and 2027-04-20-bear-purse carries it whole. The bear's hand-kept purse [13, 40] served the Glade's retired +10% floor; it reads the formula's [11, 32]
   (src/data/monsters.js, balance-sheet.js FORMULA_EXCEPTIONS), so its coin bound in hr_hunt_kill_bounds falls 40 -> 32. The bound only falls, so the hr-accrue
   carrying the same monsters.js lands FIRST (its bear rolls at most 32, under both bounds); an old engine against that file would be refused on a roll of 33-40. */
/* THE BARROW MARCH'S DATA AND THE KEYED HALLS, ONE FILE (lane/b-barrow-integrate, 2026-11-14; from lane/d-barrow-data and lane/b-barrow-boss-room, the Krell's
   Hold design's engine piece 5; src/data/boss-halls.js): 2027-04-20-bear-purse is the file before this one and this one carries it whole. Each of those lanes
   staged its own copy of this catalogue (2027-04-17-barrow-data, and this name with no barrow row); neither was applied, and one generator vouches for one
   file, so the two are collapsed here (as the 12-21, 12-22 and 12-24 files were, above). It carries the tier 5 to 7 gear rows of the barrow data and adds
   hr_boss_halls, which 2027-04-20-boss-hall.sql reads, applied right after this file. A STAGED pack is served nowhere: its ground, its monsters and its
   hall join these tables the day the pack opens, not before. */
/* THE FIXED TRAINING RATE AND THE TRAINING ITEMS (lane/c-training-gear, Tyler 2026-11-14; src/data/training.js): 2027-04-20-boss-hall is APPLIED history and this
   file carries it whole. hr_training_rules gains the rate (xp_per_hour), the Level a hero trains from (min_level), an item's rate (boost_pm) and the Arms
   Master's day clamp (buy_per_day); hr_training_grounds loses its per-skill XP share (the pay is the time now); the training items join as
   hr_training_gear (each item's skill, hours, whether it is the bound Crowns copy, and its gold price); hr_hunt_vendor_value gains the eight gold rows'
   bids (1% of the price). Read by 2027-04-23-training-gear.sql, which applies right after this file. No ground, spawn, kill bound, limit, end reason or
   world shape moves. */
/* THE INCOME DIAL (lane/d-supply-prices, designer 2026-11-16; Tyler: "cut income instead"): 2027-04-23-training-gear is APPLIED history (v0.2.134) and this
   file carries it whole. A ground's dial (balance-sheet.js GROUND_GP_FIT) moves hr_hunt_kill_bounds' gold and hr_hunt_vendor_value (src/data/loot-sale.js),
   both only down, and the store runes are Carved 28 / Graven 44. The hr-accrue carrying the same src/data deploys right after it. */
/* TURNING CUT ON EVERY MELEE WEAPON WITHOUT A SHIELD (lane/d-turning-cut-melee, designer 2026-11-16; Tyler, from Andy: "Give it to all melee that doesn't
   have a shield on"): 2027-04-23-training-gear is APPLIED history (v0.2.134) and this file carries it whole. hr_hunt_abilities' turning_cut row lists
   club, dual_axe and sword (was sword), so the bar view projects it on a club's or two axes' unedited bar and reads it usable there. No other row moves. */
/* BOSS CALL DROPS (lane/d-boss-call-drops, designer 2026-11-14; Tyler 2026-11-14 "it should definitely have a chance for an item drop otherwise there is
   no point", superseding 11-04's "no drops from a paid call"): 2027-04-23-training-gear-hunt-sessions-catalogue is the file before this one and this one carries it whole. The two called
   bosses' hr_hunt_kill_bounds rows carry drops (their ground boss's table plus one call-only piece, src/data/boss-calls.js CALL_ITEMS), still gold 0 and
   xp 0, and the CHECK hr_hunt_kill_bounds_xp_max_check lets a called row carry drops (never XP or coin). No other row, bound, limit or shape moves. The
   bound only widens, so this file is safe on either side of the hr-accrue that pays the drops; the settle's own allowlist (hr_boss_call_pays) still
   refuses a window with an item until lane C's migration restates it, and that migration applies BEFORE that edge. */
/* ...AND KRELL'S HOLD AS RE-SHIPPED (lane/c-krell-uniques: 2027-04-25-pack-krells_hold-2, Lord Krell's rows his daily prize). The applied training-gear whole files fold the
   pack as its first file shipped it; the re-ship applies BEFORE this file (tests/schema-apply-order.json), so this file folds it as re-shipped
   (tools/pack/whole.mjs). The 2027-04-26-krell-reship pair lane/d-audit-f22 staged for that alone was collapsed into this one when the lanes met
   (one generator vouches for one file). */
/* ONE FORWARD FILE FOR v0.2.135 (set/v0.2.135, 2026-11-17; the Coordinator 2026-11-16: regenerate ONCE on the assembled set and drop the per-lane
   files): the income dial, Turning Cut and the boss call drops and series met on one set, so 2027-04-27-income-dial-, 2027-04-28-turning-cut- and
   2027-04-23-boss-call-drops-hunt-sessions-catalogue (all STAGED, never applied) are collapsed into this one file. ORDER: after the v0.2.135 items
   file (the call pieces in hr_items) and 2027-04-25-pack-krells_hold-2; RIGHT BEFORE 2027-04-24-boss-call-series.sql; the hr-accrue carrying the same
   src/data deploys right after the series file. */
/* THE BURNING TOWER (lane/c-tower-climb, Tyler 2026-11-14; src/data/tower.js): 2027-04-23-training-gear is the file before this one and this file carries it
   whole. The Tower's ground joins hr_hunt_grounds, its placeholder spawn rows hr_hunt_ground_spawns and its hunt hr_hunt_travel (served to one verb,
   hr_tower_start; the roster leaves it out, as it leaves the training grounds: no Tower kill is a Bestiary kill), and END_ORDER's floor_time (the floor's
   time ran out) joins hr_hunt_end_reasons and hunt_sessions.end_reason's CHECK. Read by 2027-04-24-tower-climb.sql. No world shape, limit or kill bound moves. */
/* THE TOWER'S WEAPONS, AND THE TOWER ON ITS OWN ROOM (lane/a-tower-art-gen, 2026-11-16): 2027-04-24-tower-climb is the file before this one and this file
   carries it whole. lane/d-tower-weapons added the Hearth Chest's 28 weapons (src/data/items) without this catalogue, so --check was red on every Tower
   lane: they join hr_hunt_weapons (each one's weapon type) and hr_hunt_vendor_value (each one's bid). The Tower's ground moving off the Sewer's grid onto
   the flue's own room (hunt-grounds.js TOWER_GROUNDS map burning_tower) moves NO row: hr_hunt_grounds holds counts (1 pocket, 5 spawns, 4 seats), the
   same before and after. ORDER: after 2027-04-28-tower-section.sql (the weapons' own rows, 2027-04-27-tower-chest-items-catalogue, land first). No
   ground, spawn, kill bound, limit, end reason or world shape moves. */
/* THE BURNING TOWER ON THE v0.2.135 SET (lane/c-tower-all, backend-architect, 2026-11-17; the Coordinator: one generator, ONE forward file regenerated
   on the assembled branch): 2027-05-01-v0135-hunt-sessions-catalogue is the file before this one and this one carries it whole. It collapses the two
   notes above, 2027-04-24-tower-climb- and 2027-04-29-tower-weapons-hunt-sessions-catalogue (both STAGED, never applied, now deleted), and adds the
   Key Warden's bundle bid. ORDER: after every v0.2.135 file and 2027-05-02-tower-items-catalogue.generated.sql; before the Tower's session-modes file. */
/* NATURAL WINS BEFORE THE CALL (lane/c-entry-gates, backend-architect, 2026-11-18; Tyler 2026-11-18: "you have to beat the boss in the hunting ground X
   times before you can call them out"): 2027-05-02-tower-hunt-sessions-catalogue (applied with v0.2.135) is the file before this one and this one carries it
   whole. hr_boss_calls gains boss_id (the call's `of`) and wins (the call's `wins`); no other row, bound, limit or shape moves. ORDER: after
   everything applied with v0.2.137, before 2027-05-05-entry-gates.sql (whose quote reads both). */
/* DROP HOMES (lane/d-drop-homes, designer 2026-11-18; Tyler 2026-11-18: armor, weapons and shields drop at every tier, a bench makes none):
   2027-05-05-entry-gates-hunt-sessions-catalogue (applied with v0.2.138) is the file before this one and this one carries it whole. Only kill bounds'
   drop sets move (hr_hunt_kill_bounds.drops, and a called boss's quote drops): the new Scarce weapon and shield rows on the Sewer, Wickstead, the Glade,
   the Warrens, Hask's Ford, the Pyre Field and Krell's Hold, the Thicket's first gloves and belts, and the same-ground Rares they replace. No ground,
   spawn, limit, end reason or world shape moves. ORDER: after 2027-05-06-drop-homes-items-catalogue.generated.sql. */
/* THE SEWER FROM LEVEL 5 (lane/d-party-pace, designer; Tyler 2026-11-18 "Yes, open at 5"): 2027-05-06-drop-homes-hunt-sessions-catalogue (STAGED on
   set/v0.2.139, applied before this one) is the file before this one and this one carries it whole, drop-homes' drop sets included. The Sewer's floor is 5, so
   the formula's rows for its six monsters (tools/gen-ground-stats.mjs --write) carry a floor-5 purse (about a fifth less coin a kill): their kill bounds' gold
   moves. No ground, spawn, limit, end reason or world shape moves. ORDER: after 2027-05-06-sewer-from-five-hunts-catalogue.generated.sql. */
/* THE UNMARKED CATACOMBS' WINGS (lane/c-catacombs, backend-architect, 2026-11-18; Tyler 2026-11-16, the descent): 2027-05-06-sewer-from-five-hunt-sessions-catalogue
   (applied with v0.2.139) is the file before this one and this one carries it whole. The descent's two wings (hunt-grounds.js TOWER_GROUNDS: the run
   grounds) join hr_hunt_grounds, their placeholder spawn rows hr_hunt_ground_spawns and their hunts hr_hunt_travel, served to one verb (hr_catacomb_start)
   and left off the roster; the twelve Catacomb armor pieces join hr_hunt_vendor_value (each one's bid). No limit, kill bound, end reason or world shape
   moves. ORDER: after 2027-05-08-catacombs-items-catalogue.generated.sql, before the descent's session-modes file. */
/* THE JEWELRY SAMPLE (lane/d-jewelry-sample, 2026-11-18): 2027-05-08-catacombs-hunt-sessions-catalogue (STAGED on set/v0.2.140, applied first) is the file before this
   one and this one carries it whole. Only kill bounds' drop sets and vendor values move: the Goblin Digger carries the Seam Jasper (a Rare), the Turncoat's
   Wolfbone Necklace and Fang Studs leave (crafted now), and the new rows get their bids. ORDER: after this lane's items catalogue. */
/* THE CATACOMBS' GOLD AND PLATINUM ARMOR (lane/d-catacomb-gold-platinum, systems-engineer, 2026-11-18): 2027-05-09-jewelry-sample-hunt-sessions-catalogue
   (applied with v0.2.140) is the file before this one and this one carries it whole. Only hr_hunt_vendor_value moves: the twelve Gold and Platinum
   pieces get their bids. ORDER: after this lane's items catalogue. */
/* THE COOKBOOK CUT (lane/d-kingsgrate-rivets, 2026-11-18, designer): 2027-05-12-catacomb-gold-platinum-hunt-sessions-catalogue (STAGED on set/v0.2.141, applied first) is the file before; the cut scrolls and feasts leave the vendor values. */
/* THE TANK'S RUNE SPELLS (lane/b-tank-runes, systems-engineer, 2026-11-19; Tyler 2026-11-19: "tanks should have rune spells that are tank spells", "Tank
   spells should be party only I think"): 2027-05-22-cookbook-cut-hunt-sessions-catalogue (APPLIED with v0.2.141) is the file before this one
   and this one carries it whole. hr_hunt_abilities gains frost_slam and shelter (the shield's, so a tank's slot naming either is accepted), and a unit
   carries who cast its shell (abilities.js PERSISTED shieldBy: a recast refunds only the caster's own), so hr_hunt_world_shape MOVES (its shape and fields).
   No ground, spawn, kill bound, limit, bid or end reason moves. THE SHAPE MOVES: the hr-accrue carrying the same src/core follows AT ONCE (each running
   hunt's world restarts once, as on any shape change; 2026-12-11-hunt-deploy-no-forfeit holds a settle across the gap, never forfeits it). */
/* THE CELLAR ENDS AT LEVEL 5 (lane/d-first-day-path, systems-engineer, 2026-11-19; the board's 2026-11-19 complete balance look, change 1):
   2027-05-25-tank-runes-hunt-sessions-catalogue (STAGED on set/v0.2.142, applied first) is the file before this one and this one carries it whole. END_ORDER's
   outgrown joins hr_hunt_end_reasons and hunt_sessions.end_reason's CHECK, and hr_hunt_grounds gains ends_at_level (hunt-grounds.js endsAtLevel).
   Read by 2027-05-28-cellar-outgrown.sql (the door's refusal and the settle's proof), applied right after it. */
/* MONSTERS A LITTLE HARDER (lane/d-harder-monsters, 2026-11-19; Tyler: "raise HP and damage done by all monsters in the game slightly"): 2027-05-28-cellar-outgrown-hunt-sessions-catalogue
   (STAGED on set/v0.2.142, applied first) is the file before this one and this one carries it whole. hr_hunt_kill_bounds moves (and the called Chief's Cauldron rate in hr_boss_calls, the field Chief's): every formula monster's HP
   is x1.1 (src/data/balance-sheet.js STAT_FORMULA), so its XP and coin a kill rise with it and the most one kill can pay rises too. No ground, spawn, limit,
   end reason, vendor value or world shape moves. ORDER: after every 2027-05-28 file. */
/* 1001-xp-a-kill-hunt-sessions-catalogue (lane/d-142-rulings, 2026-11-19): STAT_FORMULA's XP a kill x0.88, so every formula row's kill bound falls; 2027-06-05 is carried whole. */
/* 1012-approved-rows-hunt-sessions-catalogue (lane/c-approved-rows, 2026-11-20; Tyler, balance call 22-8): Call out costs stamina only, so hr_boss_calls.fight_fee is 0
   and its CHECK admits a fight at 0 gold; 1001 (APPLIED) is carried whole. */
/* 1021-tohit-ratio-hunt-sessions-catalogue (lane/c-tohit-ratio, 2026-11-20; balance program L15): the called Chief's drop rows follow the field Chief's
   re-fitted rates (the to-hit ratio slowed his kills a little); 1012 (STAGED) is carried whole. */
/* 1028-spell-rule-hunt-sessions-catalogue (lane/c-spell-rule, 2026-11-21; balance program L17, Tyler 32-2, 32-3, 32-5): hr_hunt_abilities loses Cleave and
   gains Quarry Blow, and Power Strike is no longer the axes'; 1021 (STAGED) is carried whole. */
/* ...and lane/c-approved-cuts (2026-11-20, build plan L10) FOLDS INTO the newest STAGED forward file (1012, 1021 and now 1028, each carrying
   the last; ONE forward file per generator): hr_hunt_vendor_value loses the Shop's bids on the Hearth Token and the three boss-forged body
   pieces, which the approved-cuts items catalogue takes out of hr_items AFTER this file. A forward file after that catalogue could not be
   re-applied before it (tests/schema-drift.mjs's second apply of the staged tail: its bids would name items hr_items no longer holds). */
/* 1054-danger-scale-hunt-sessions-catalogue (lane/v1-climb wave 1, 2026-11-22; 02 package 3): hr_hunt_world_shape moves (the world's six Danger
   fields and a pack's down count, src/core/hunt/danger.js PERSISTED); 1028 (STAGED) is carried whole. ...AND lane/r2-danger-falls FOLDED INTO it
   (2026-11-22, still STAGED, ONE forward file per generator): the world's lowHero and lowBy (what a fall back names) and hr_hunt_limits'
   report_falls_max (hunt-report.js HUNT_REPORT.fallsMax), read by 1057-danger-falls.sql. */
/* 1058-hunting-blocks-hunt-sessions-catalogue (lane/r8-hunting-day, 2026-11-22; Tyler: the hunting day is 10 h, 12 h with Premium): hr_hunt_limits'
   stamina_free_min moves 480 -> 600 (STAMINA_MAX_MS.free); 1054 (STAGED, with R2's fold: regenerated when lane/r2-danger-falls merged) is
   carried whole. ...AND lane/econ-levers FOLDED INTO it (2026-11-22, still STAGED): hr_hunt_basic_supplies' derived store prices
   (src/data/store-kit.js) and the vendor values that follow the crafted partners' price list. ...AND lane/bar-metrics FOLDED INTO it (2026-11-22,
   still STAGED): hr_hunt_world_shape moves (a unit's lastMove, src/core/hunt/abilities.js PERSISTED: the bar's last_move test). ...AND
   lane/moves-wave-3 FOLDED INTO it (2026-11-23, still STAGED; 23-spell-audit.md wave 3): hr_hunt_abilities loses quarry_blow and gains
   stagger (the club's, its rework), parry (the sword's) and gash (the axes'). */
/* 1069-gear-phase-b-hunt-sessions-catalogue (lane/gear-phase-b, 2026-11-23): the step tiers' 124 pieces join the vendor values, weapon kinds and
   shields. A forward file carrying 1058 (STAGED) whole: its rows name items 1065 adds to hr_items, and 1065 replays after 1058. */
/* ...AND lane/no-kills FOLDED INTO it (the game designer's B-08, 2026-11-29; still STAGED, ONE forward file per generator): END_ORDER's no_kills
   (after no_fight) in hr_hunt_end_reasons and hunt_sessions.end_reason's CHECK, its span in hr_hunt_limits.no_kill_min (hunt-sessions.js
   NO_KILL_END_MIN), and hr_hunt_world_shape moves (the world's killAt, src/core/hunt/pull-cycle.js PERSISTED). 1096-no-kills.sql, after this
   file, proves the end. */
/* ...AND lane/nk2-heal-cap FOLDED INTO it (the game designer's NK-2, 2026-11-30; still STAGED): hr_hunt_world_shape moves (a pack's mend book,
   mendCap and mended, src/core/hunt/monster-spells.js PERSISTED: a pack's mends put back at most MEND_CAP of its max HP a pull). No row of
   another table moves; Postgres reads no spell row. */
/* ...AND lane/qa11-br1 FOLDED INTO it (BR-1, 12-targets 15.2, 2026-12-03; still STAGED): END_ORDER's fell_back (right after died: a boss room on
   Careful or Steady turned the party back) in hr_hunt_end_reasons and hunt_sessions.end_reason's CHECK; the called rows' kill bounds move with
   their rows. 1117-boss-room-risk.sql, after this file, proves the end. The world's shape does not move. */
/* 1138-plot-sale-hunt-sessions-catalogue (lane/early-prices-farm, the game designer, 2026-12-05; the pre-EA Security review part B, B-3; 12-targets
   25.2): 1069 is APPLIED history and this forward file carries it whole. Only hr_hunt_vendor_value moves (and hr_hunt_cover_items where a bid reached
   0): a crop sells for at most its seed's shop price over the most goods one seed grows (src/core/farm.js plotSaleBounds through catalogue.js
   vendorPriceOf), so no plot mints NPC gold, and a pressed drink no longer counts its crop at the Pull job's work. No ground, spawn, kill bound,
   limit, end reason or world shape moves. EDGE: the hr-accrue carrying the same catalogue.js right after the apply (the Sell tab's price). */
/* 1148-undertow-cut-hunt-sessions-catalogue (lane/undertow-road, the game designer with systems, 2026-12-05; 23-spell-audit.md section 4: Undertow
   cut into the alone rule): 1138 is APPLIED history and this forward file carries it whole. Only hr_hunt_abilities moves: undertow leaves (a slot
   naming it is refused by hr_hunt_slot_check, so a stored bar reads without it: 1150-undertow-cut.sql proves it). Pestilence's alone rule
   (abilities.js aloneHitPm) is the engine's alone and no column here. EDGE: the hr-accrue carrying the same src/core and src/data after 1150. */
/* 1200-defense-yard-hunt-sessions-catalogue (lane/d-skill-dials, the game designer, 2026-12-10; Tyler 2026-11-18): 1148 carried whole. Only
   hr_training_grounds moves: each ground's xp_per_hour (training.js TRAINING_RATE_PM, Defense 15%). 1201-defense-yard-rate.sql reads it. */
/* 1222-wickstead-from-ten-hunt-sessions-catalogue (claude/project-thread-2wizpg, one kind of hunt, 2026-12-12): 1200 is APPLIED history and this
   forward file carries it whole. Wickstead opens at Level 10 and its five formula monster rows are re-written for that floor (atk, aim, XP, coin). */
/* 1245-gear-cuts-hunt-sessions-catalogue (thread "Add real sell-or-use loot choices", 2026-12-13; 30-gear-cuts.md): 1222 is APPLIED history and
   this forward file carries it whole. A plain piece's row lands it or one of its cuts (src/data/gear-cuts.js landsAs); hr_hunt_kill_bounds and
   the drop needs name the BASE id only (S-110, security GO-WITH-CHANGES: the settle sums the family against it, 1249-gear-cuts-family-bound.sql),
   the shop's bid check covers each cut, and hr_hunt_vendor_value prices each cut as its base. No ground, spawn, limit or end reason
   moves. EDGE: the hr-accrue carrying the same src/core/drops.js and catalogue.js right after the apply (it lands the cuts). */
/* 1361-faster-dummy-hunt-sessions-catalogue (lane/dummy-faster, 2026-12-20; Tyler: training on the dummy should be faster): 1245 is APPLIED
   history and this forward file carries it whole. hr_training_rules and hr_training_grounds pay 36,000 skill XP an hour (Defense 5,400).
   EDGE: this file first, then the hr-accrue with the same training.js (the new rate under the old bound is refused value_over). */
/* 1374-banded-weapons (lane/playtest-loop, 2026-12-20; src/data/banded-weapons.js): 1361 is APPLIED history and this forward file carries it
   whole. The seven are priced for the Sell tab; no ground, spawn, bound or end reason moves. ORDER: after 1360. EDGE: the hr-accrue carrying the items right after. */
/* 1396-banded-armor-hunt-sessions-catalogue (lane/playtest-loop, 2026-12-20; src/data/banded-armor.js): 1374 is staged before it and this forward file carries it
   whole. The eighteen banded armor pieces are added; no row moves. */
/* 1398-stamina-keep-hunt-sessions-catalogue (lane/playtest-loop, 2026-12-20; hunt-sessions.js STAMINA_KEEP): 1384 is staged before it and this forward file carries it
   whole. stamina_kept joins the end reasons, its range the limits, stamina_keep the set's options. Read by 1399-stamina-keep.sql, right after it. */
/* 1450-rat-king-call-low-hunt-sessions-catalogue (lane/rat-king-call-low, 2026-12-21; Tyler 2026-12-20: "lower rat king so people can farm him early"):
   1404 is staged before it and this forward file carries it whole. hr_boss_calls.boss_level for the Rat King's call reads 16 (was 25), the quote's
   "Level N vs your lowest" line with it. No ground, spawn, bound or end reason moves. EDGE: the hr-accrue carrying the same monsters.js right after. */
/* 1459-junk-cut-hunt-sessions-catalogue (lane/hunt-drops-2, 2026-12-20; was 1434, renumbered on lane/v0336 past 1450 and every file that goes before the engine): 1450 is staged before it and this forward file carries it whole. The drop
   bounds lose the 14 cut junk Commons, the shop bids the new meals. AFTER THE ENGINE, once the old one has drained. */
/* 1460-ground-caches-hunt-sessions-catalogue (lane/hunt-drops-3, 2026-12-20; was 1436, renumbered on lane/v0336): 1459 is staged before it and this forward file carries it whole. Each open
   ground's drop bounds hold its cache as personal loot. AFTER THE ENGINE with 1459, whose cut bounds it carries. */
/* 1461-practice-sell-hunt-sessions-catalogue (lane/practice-sell-1gp, 2026-12-20; Tyler: sell the practice items for 1 gp each; was 1391, renumbered on lane/v0336): 1460 is staged before it and this
   forward file carries it whole. The practice pieces bid 1 gp each (hr_hunt_vendor_value), so the Shop's Sell tab offers them; no ground,
   spawn, bound or end reason moves. ORDER: after 1458 and 1460. AFTER THE ENGINE with 1459 and 1460, whose bounds it carries. */
/* 1462-ammo-sheaf-hunt-sessions-catalogue (was 1390, renumbered on lane/v0336; thread "Make ammo choice clear and worth it", Tyler 2026-12-20: "both iron and steel are 1 g per 2 shots? whats the point of
   that"): 1461 is staged before it and this forward file carries it whole. Only hr_hunt_basic_supplies.sheaf moves (supply-basics.js
   AMMO_SHEAF: Plain Iron Arrows 4, Plain Iron Bolts 3, the rest 2). AFTER THE ENGINE with 1459 to 1461, whose bounds it carries (the engine reads the sheaf from this table, so either side of the deploy is safe for it). */
/* 1481-stamina-keep-out-hunt-sessions-catalogue (lane/stamina-keep-out, 2026-12-21; Tyler: "remove it"): 1462 is staged before it and this forward file
   carries it whole (1459 to 1462's bounds, sheaf and bids). stamina_kept leaves the end reasons and hunt_sessions.end_reason's CHECK, stamina_keep_min and _max the limits, stamina_keep the
   set's options. ORDER: right after 1480-stamina-keep-out.sql (its section 0 refuses until no hunt body reads the keep and no hunt ended by it). */
/* 1524-work-tools-hunt-sessions-catalogue (09-crafting 4.19, 2026-12-22): 1481 is APPLIED history and this forward file carries it whole. Only the
   vendor values move: ten rows added, the tools and their haft. No bound, sheaf, bid or end reason moves. ORDER: after 1520. EDGE-ORDER: either. */
/* 1595-journeyman-hunt-sessions-catalogue (claude/project-thread-bgsjq3, 2026-12-22; src/data/journeyman-pieces.js): 1524 is STAGED before it and this forward file
   carries it whole. The vendor's bids gain the five new pieces; no row moves but world_max_bytes, 16384 -> 32768 (1680-world-save-room.sql). EDGE: before the engine. */
/* THE EARLY GROUND LEVELS (owner 2026-12-22): 1595-journeyman-hunt-sessions-catalogue.generated.sql is history; the hunt sessions catalogue whole: ten Thicket and Wickstead monsters' coin and XP bounds rise with their Levels. */
/* 1686-train-no-limit-hunt-sessions-catalogue (claude/project-thread-13w51h; Tyler: "I don't want there to be a limit on how long a person can
   train"): 1641 is staged before it and this forward file carries it whole. hr_training_rules.max_hours goes nullable and reads null: no longest
   training session. No ground, spawn, bid or end reason moves, and world_max_bytes stays 32768 (1680). Then 1687-job-then-train.sql (hunt_sessions.hours_limit
   past 24 for the yard). EDGE: the hr-accrue carrying the same training.js right after (its yard cut no longer stops at 12 hours). */
/* 1708-training-limits-hunt-sessions-catalogue (iron-fs-server, 2026-12-23; the player's own training limits): 1686 is STAGED before it and this forward file
   carries it whole, 1641's Levels and max_hours null with it. END_ORDER's gold_reserve (after gold_out) and target_level (before hours) join hr_hunt_end_reasons and
   hunt_sessions.end_reason's CHECK, and training_stop_hours_max the limits (training.js stopHoursMax). ORDER: right before 1709-training-limits.sql. EDGE: either. */
/* 1793-tool-fittings-hunt-sessions-catalogue (09-crafting 4.22, 2026-12-23): 1708 is STAGED before it and this forward file carries it whole. Only the
   vendor's values move: three rows added, the fittings. No bound, sheaf, bid or end reason moves. ORDER: after 1690 and 1709. EDGE-ORDER: either. */
/* 1931-weapon-abilities-hunt-sessions-catalogue (claude/project-thread-b3aj5x, 2026-12-23; owner 2026-12-23: "no weapons share skills anymore"):
   1793 is STAGED before it and this forward file carries it whole. hr_hunt_abilities loses Mend and gains
   the fifteen moves that took over from a shared one, each naming it in the new column `takes`; the crossbow holds its own list
   (hr_hunt_weapon_roles.discipline); the world shape moves with them. EDGE: before the engine. */
/* 2622-late-abilities-hunt-sessions-catalogue (claude/project-thread-b3aj5x, 2026-12-23; owner 2026-12-23 13:48Z, batch two): 1931 and 1952-crossbow-bolts-hunt-sessions-catalogue are STAGED before it and this
   forward file carries it whole. hr_hunt_abilities gains the twenty-nine late abilities: four each for the Wand, the Bow, the Sword, the Sword and Shield
   and the Staff, three each for the Axes, the Hammer and the Crossbow (each the later half of a pair, the new column `pair`: the engine plays the first on the bar), hr_hunt_action_ids their ids; the world shape moves with their statuses. EDGE: before the engine. */
/* 2751-imbuements-hunt-sessions-catalogue (feat/imbuements-first-nine, 2026-12-24; owner 2026-12-24, the first nine imbuements): 2622 is staged before it and this forward file
   carries it whole. Only the vendor's values move: the 25 made imbuements. ORDER: after 2750. EDGE-ORDER: either. */
/* THE CLAN BOSS (owner 2026-12-24, src/data/clan-boss.js): the kill bounds of his room's two rows, whole after 2751, which is STAGED before it. */
/* 2824-early-weapons-hunt-sessions-catalogue.generated.sql (claude/project-thread-pff25g, 2026-12-25): the file before it carried whole, with the first weapons of Meadowbrook Thicket and Wickstead (src/data/base-drops.js FIRST_WEAPONS). ORDER: any. EDGE: before the engine that drops them. */
/* 2934-banded-kinds-hunt-sessions-catalogue (claude/project-thread-pff25g, 2026-12-25; src/data/banded-weapons.js): 2824 is staged before it and this forward
   file carries it whole. The Banded Scythe, Javelin and Grimoire gain their resale values and kinds; and Klappa's Klub, a Signature now
   (2831), leaves the Gray Wolf Pup's kill bound (named as cut in the sidecar). ORDER: after 2930 (its rows name them). EDGE: after the engine, which
   lands the plain Klub until then. */
/* 3124-first-adventure-hunt-sessions-catalogue (The First Adventure, 2026-12-25): 2934 is history by then and this forward file carries it whole. */
/* 3150-training-items-triple-hunt-sessions-catalogue (claude/project-thread-3s00ud, 2026-12-26; Tyler: a training item triples XP): 3124 is staged before it and this
   forward file carries it whole. Only hr_training_rules.boost_pm moves, 2000 -> 3000. EDGE: this file FIRST, then the engine (the bound rises before the pay). */
/* 3180-tree-abilities-hunt-sessions-catalogue (claude/project-thread-pohvtp, 2026-12-26): 3150 is staged before it and this forward file carries it whole. hr_hunt_abilities
   and hr_hunt_action_ids gain the three abilities a Talent Tree teaches (Give It Back, All Together, Topple), each beside a pair as its third, and the world shape moves with
   their status. EDGE: this file FIRST, then the engine. */
/* 3197-plain-gear-hunt-sessions-catalogue (claude/project-thread-jubq88, 2026-12-26; Tyler: "an Iron Platebody is just an Iron Platebody, so they stack"): 3180 is
   history by then and this forward file carries it whole. A boss call's page lists each piece once, where it listed its cuts; the drop needs already name the base. The cuts keep their
   price for the pieces heroes own. EDGE-ORDER: either. */
/* 3233-party-start-hunt-sessions-catalogue (claude/project-thread-8xbuj5, 2026-12-26; Tyler's yes to "Party of four fights first"): 3197 is staged before it and this forward file
   carries it whole, with the Mill Cellar as the party of four plays it. EDGE: this file FIRST, then the engine. */
/* 3314-masterwork-hunt-sessions-catalogue (claude/project-thread-qg9uug, 2026-12-27; Security's read of 4abc30423a): 3233 is staged before it and this forward file carries it
   whole. The four Masterwork weapons get their role and the five pieces their Shop price. Before the jobs that make them (3318). EDGE-ORDER: either. */
/* 3365-master-hunt-sessions-catalogue (claude/project-thread-jirztm, 2026-12-27; src/data/master-pieces.js): 3314 is staged before it and this forward file carries it whole.
   The five join the prices a hunt values its gear at; no ground moves. ORDER: after 3314 and 3362. */
/* 3430-rune-moves-hunt-sessions-catalogue (claude/project-thread-nqbf04, 2026-12-27; Tyler's yes to the Chain Scythe's and the Javelin's rune attacks): 3365 is staged before it and this forward file
   carries it whole. Only hr_hunt_abilities moves: full_circle, harvest_ring, impale and barbed_spear name the Rupture Rune. EDGE: after the engine. */
/* 3500-free-ultimates-hunt-sessions-catalogue (claude/project-thread-nqnoka, 2026-12-28; Tyler's yes to all 30): 3430 is staged before it and this forward file carries it whole, with every
   Ultimate Ability a button of its own and one cooldown */
/* 3571-spirit-blades-hunt-sessions-catalogue (claude/project-thread-19prx3, 2026-12-27; src/data/spirit-blades.js): 3500-free-ultimates-hunt-sessions-catalogue is staged before it and this forward file carries it whole,
   with Spirit Blades and the sword used alone archived. */
/* 3630-five-ultimates-hunt-sessions-catalogue (ultimates-five, 2026-12-29; five Ultimate Abilities weaker than what they block): 3571 is applied before it and this forward file carries it
   whole. Only hr_hunt_abilities moves: Don't Let Go stands beside Finishing Throw and All Together beside Raking Shot. EDGE-ORDER: either. */
/* SINCE 2026-12-31 THE WHOLE LIST IS supabase/current/lists/hunt-sessions.sql and no migration carries it whole: after this generator ran,
   node tools/changed-rows.mjs --new <slug> hunt-sessions writes the migration of the rows that changed. The files named above are history. (The name is read from supabase/migrations.) */
export const OUT_NAME = '../current/lists/hunt-sessions.sql';
export const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const ID = /^[a-z0-9_]{1,64}$/;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const sq = (s) => `'${String(s).replace(/'/g, "''")}'`;
const whole = (v) => Number.isInteger(v);
/* the most uses one store buy may give (hr_hunt_basic_supplies.sheaf's CHECK; src/core/action-rules.js SHEAF_MAX) */
const SHEAF_MAX = 16;

/** The hr_hunt_grounds / hr_hunt_ground_spawns rows of a ground table (also what
    a test fixture ground is inserted as, so a fixture and a shipped ground are
    the same rows). Throws on a defect. */
export function groundRows(grounds, refs = {}) {
  const hunts = refs.hunts || HUNTS.reduce((a, h) => { a[h.id] = h; return a; }, {});
  const monsters = refs.monsters || MONSTERS;
  const rows = []; const spawns = [];
  const seenHunt = new Set();
  for (const id of Object.keys(grounds).sort()) {
    const g = grounds[id];
    if (!ID.test(id) || g.id !== id) throw new Error(`ground ${id} is not a [a-z0-9_] id matching its key`);
    if (!own(hunts, g.hunt)) throw new Error(`ground ${id} names hunt ${g.hunt}, which is no named hunt`);
    if (seenHunt.has(g.hunt)) throw new Error(`hunt ${g.hunt} has two grounds`);
    seenHunt.add(g.hunt);
    if (!whole(g.respawnMs) || g.respawnMs < 1000 || g.respawnMs > 600000) throw new Error(`ground ${id} respawnMs ${g.respawnMs} is not 1 s .. 10 min`);
    /* THE SPAWN ROWS (the settle's value bound reads them: the ground's monsters' kill bounds). EVERY monster a PULL
       can bring: each pocket's AUTHORED rows, a box's whole `pack` (else its `spawns`), the only rows hunt-grounds.js
       pullRows ever draws from at any density (what pull-cycle.js spawnPack spawns), never only the as-built `spawns`.
       Past a box's base a pull brings its FILL rows (its `pack` past its `spawns`); a monster standing only there (the
       Glade's Brook Bear, v0.2.64) had no row, so every drop of it was refused value_over and the sixth refusal
       forfeited the hunt (2026-10-30). n = its rows over those authored rows (the full-box head-count);
       hr_hunt_grounds.spawns is the kill bound's base (v_pass), counted below. A box `filled` with its own kinds again
       (grounds/shape.js) is counted as built: its fill brings no kind its spawns don't. */
    const counts = {};
    let n = 0;
    for (const p of g.pockets || []) {
      for (const s of ((!p.filled && p.pack) || p.spawns || [])) {
        if (!own(monsters, s.monster)) throw new Error(`ground ${id} spawns unknown monster ${s.monster}`);
        counts[s.monster] = (counts[s.monster] || 0) + 1;
      }
      for (const s of p.spawns || []) {
        if (!own(monsters, s.monster)) throw new Error(`ground ${id} spawns unknown monster ${s.monster}`);
        if (!own(counts, s.monster)) counts[s.monster] = 1;   // a `spawns` row outside its `pack` (no box builds one)
        n++;
      }
      /* A CALLED BOSS'S WAVE (pull-cycle.js spawnAdds): the ground's monsters too, and heads the bound counts. */
      for (const s of p.adds || []) {
        if (!own(monsters, s.monster)) throw new Error(`ground ${id} adds unknown monster ${s.monster}`);
        counts[s.monster] = (counts[s.monster] || 0) + 1;
        n++;
      }
    }
    if (!n) throw new Error(`ground ${id} spawns nothing`);
    /* THE MOST A HERO MAY PICK here, per party size 1..MAX_HEROES (densityFor's clamp, the one
       rule): hr_hunt_density_set refuses a pick over the largest, the instance's freeze clamps to it. */
    const dmax = Array.from({ length: MAX_HEROES }, (_, i) => densityFor(g, i + 1, DENSITY_PICK.max));
    if (!dmax.every((v, i) => whole(v) && v >= 0 && v <= DENSITY_PICK.max && (i === 0 || v >= dmax[i - 1]))) {
      throw new Error(`ground ${id} density max ${dmax} is not 0..${DENSITY_PICK.max}, never falling as the party grows`);
    }
    /* THE KILL BOUND'S BASE (hr_hunt_apply_member v_pass = spawns + pockets x the instance's frozen pick): the most the ground
       presents with NO pick, its as-built rows, for every group (Tyler 2026-11-11: a party's own Normal pull is gone, so the
       2027-02-16 widening by pockets x the largest partyPull comes back out; a harder tier's pull is the frozen pick). */
    /* THE LEVEL THE GROUND IS OUTGROWN AT (hunt-grounds.js endsAtLevel; END_ORDER's outgrown), or null: the door refuses a hero at it
       (hr_hunt_admit) and the settle proves the end by it (hr_hunt_settle_session), 2027-05-28-cellar-outgrown.sql. */
    const ends = g.endsAtLevel === undefined || g.endsAtLevel === null ? null : g.endsAtLevel;
    if (ends !== null && !(whole(ends) && ends >= 2 && ends <= 10000)) throw new Error(`ground ${id} endsAtLevel ${ends} is not a whole Level 2..10000`);
    rows.push({ hunt: g.hunt, ground: id, pockets: g.pockets.length, spawns: n, respawn: g.respawnMs, seats: g.start.length, dmax, ends });
    for (const m of Object.keys(counts).sort()) spawns.push({ hunt: g.hunt, monster: m, n: counts[m] });
  }
  return { rows, spawns };
}

/** WHAT EACH GROUND CAN DROP (the drop-bound self-check): per hunt, every item a monster standing in any of its
    pockets' authored rows (a box's whole `pack`, plus its `spawns` and a boss's `adds`, which pay on a ground) drops, and the most rows one kill's table names
    it (one unit a row: src/core/drops.js rollDropTable). The self-check executes the settle's item bound on the
    APPLIED rows for each. Sorted [{ hunt, item, need }]. */
export function dropNeeds(grounds, monsters) {
  const need = new Map();
  for (const id of Object.keys(grounds).sort()) {
    const g = grounds[id];
    const mons = new Set();
    /* a boss's wave too (a keyed hall's adds and a ground's pay; a called room's adds drop nothing, so they add no row) */
    for (const p of g.pockets || []) for (const s of (p.pack || []).concat(p.spawns || [], p.adds || [])) mons.add(s.monster);
    for (const m of mons) {
      const per = {};
      /* the ground's own rows ride every kill's table on it (hunt-grounds.js `drops`, combat-sim.js huntPlayOf: the Catacombs' wings) */
      /* a plain piece's row lands as it or one of its cuts, and the settle bounds the family at the BASE id's count (S-110: hr_item_cuts) */
      for (const d of ((monsters[m] || {}).drops || []).concat(g.drops || [])) if (d && d.id && ID.test(d.id)) per[d.id] = (per[d.id] || 0) + 1;
      for (const [item, k] of Object.entries(per)) {
        const key = g.hunt + '\u0000' + item;
        need.set(key, Math.max(need.get(key) || 0, k));
      }
    }
  }
  return [...need].map(([k, n]) => { const [hunt, item] = k.split('\u0000'); return { hunt, item, need: n }; })
    .sort((a, b) => (a.hunt < b.hunt ? -1 : a.hunt > b.hunt ? 1 : a.item < b.item ? -1 : a.item > b.item ? 1 : 0));
}

/** Every input, validated and normalised into sorted rows. Throws on any defect. */
export function catalogueRows(src = {}) {
  const S = {
    /* the OPEN hunts and grounds only: a staged one (hunts.js `staged`) is not served, so hr_hunt_enter refuses it. The called rooms join them below, served to one verb, hr_boss_call. */
    hunts: OPEN_HUNTS, monsters: MONSTERS, items: ITEMS, supplies: SUPPLIES, buffTypes: COMBAT_BUFF_TYPES,
    setLimits: ACTION_SET_LIMITS, distance: HERO_DISTANCE,
    sessionLimits: SESSION_LIMITS, endOrder: END_ORDER,
    staminaLow: STAMINA_LOW_MIN, kept: SESSIONS_KEPT, deathXpLoss: DEATH_XP_LOSS, stamina: STAMINA_MAX_MS,
    floor: GOLD_FLOOR, supplySource: SUPPLY_SOURCE, onEmpty: ON_EMPTY, setOptions: ACTION_SET_OPTIONS,
    swingIntervalMs: COMBAT_BALANCE.tickMs, valueHeadroom: VALUE_HEADROOM, defaultResume: DEFAULT_RESUME, events: EVENT_COPY,
    basics: BASIC_SUPPLIES, drinks: DRINK_ITEMS, sheafOf,
    targetModes: TARGET_MODES, defaultTarget: DEFAULT_TARGET_MODE,
    resumable: RESUMABLE_KINDS, resumeAfter: RESUME_AFTER_END,
    consumableLaneMs: CONSUMABLE_RULES.laneMs, abilityLanes: ABILITY_LANES, abilities: ABILITIES,
    grounds: OPEN_GROUNDS, worldMaxBytes: HUNT_TUNING.worldMaxBytes, calledHunts: CALLED_HUNTS, calledGrounds: CALLED_GROUNDS, calls: BOSS_CALLS, callRules: BOSS_CALL_RULES, partyMax: PARTY.maxSize,
    trainingHunts: TRAINING_HUNTS, trainingGrounds: TRAINING_GROUNDS, training: { rules: TRAINING_RULES, places: TRAINING_PLACES, skills: TRAINING_SKILLS, homes: PROPERTY_TIERS, gear: TRAINING_GEAR, gearItems: TRAINING_GEAR_ITEMS, ratePm: TRAINING_RATE_PM },
    towerHunts: TOWER_HUNTS, towerGrounds: TOWER_GROUNDS, worldBossHunts: WORLD_BOSS_HUNTS, worldBossGrounds: WORLD_BOSS_GROUNDS,
    /* the OPEN halls only (a staged pack's hall is served nowhere); everyHall, staged too, is where a named add may stand (hallRows) */
    hallHunts: OPEN_HALL_HUNTS, hallGrounds: OPEN_HALL_GROUNDS, halls: OPEN_BOSS_HALLS, hallRules: BOSS_HALL_RULES, everyHall: HALL_GROUNDS,
    maxConcurrent: SESSION_CONFIG.maxConcurrentCharacters, maxSlot: SESSION_CONFIG.maxSlot,
    loginReward: PREMIUM_LOGIN_REWARD, worldVersion: WORLD_VERSION, worldShape: SHAPE, worldFields: WORLD_FIELDS,
    roles: HUNT_ROLES, roleKeys: ROLE_KEYS, shieldArm: SHIELD_ARM, manaRegenPct: ABILITY_RULES.manaRegenPctPerMin, magicXpPermille: HUNT_XP.magicXpPermillePerMana,
    /* the monsters' spells: the least windup any row may take (SPELL_BOUNDS), the rows, and the block multiple the Defense bound prices every blow at */
    spellWindupMinMs: SPELL_BOUNDS.windupMs[0], spells: MONSTER_SPELLS, blockMult: COMBAT_XP.blockMult,
    reportFallsMax: HUNT_REPORT.fallsMax, ...src,
  };
  /* THE CALLED ROOMS (boss-calls.js) stand beside the open grounds in every row the settle reads; the roster below leaves them out. */
  S.hunts = [...S.hunts, ...S.calledHunts];
  S.grounds = { ...S.grounds, ...S.calledGrounds };
  /* THE TRAINING GROUNDS (training.js) stand beside them too, served to one verb, hr_training_start; the roster below leaves them out as well. */
  S.hunts = [...S.hunts, ...S.trainingHunts];
  S.grounds = { ...S.grounds, ...S.trainingGrounds };
  /* THE BURNING TOWER (tower.js) stands beside them too, served to one verb, hr_tower_start; the roster below leaves it out as well. */
  S.hunts = [...S.hunts, ...S.towerHunts];
  S.grounds = { ...S.grounds, ...S.towerGrounds };
  /* THE WORLD BOSS'S ROOM (world-boss.js) stands beside them too, served to one verb, hr_world_boss_enter; it pays no coin and no drop, and the roster leaves it out. */
  S.hunts = [...S.hunts, ...S.worldBossHunts];
  S.grounds = { ...S.grounds, ...S.worldBossGrounds };
  /* THE KEYED HALLS (boss-halls.js) stand beside them as well, served to one verb, hr_boss_hall_enter; they PAY, so the roster and the drop bounds read them like any ground. */
  S.hunts = [...S.hunts, ...S.hallHunts];
  S.grounds = { ...S.grounds, ...S.hallGrounds };
  /* THE STORE (Tyler 2026-10-14): each row is gold per use, never an item. */
  const basicSeen = new Set();
  const basics = [...S.basics].map((b) => {
    if (!ID.test(b.id) || own(S.items, b.id) || basicSeen.has(b.id)) {
      throw new Error(`store supply ${b.id} is not a fresh [a-z0-9_]{1,64} id (an item or a repeat)`);
    }
    basicSeen.add(b.id);
    if (!['heal', 'mana', 'ammo'].includes(b.kind)) throw new Error(`store supply ${b.id} has kind ${b.kind}`);
    /* A store drink's partner is a STAGED drink (drinks.js) until the drinks join
       ITEMS; every other partner is a catalogued item. */
    if (!own(S.items, b.partner) && !(b.kind === 'mana' && own(S.drinks, b.partner))) {
      throw new Error(`store supply ${b.id} names partner ${b.partner}, which is no item (or staged drink)`);
    }
    if (!(whole(b.price) && b.price >= 1 && b.price <= 1e9)) throw new Error(`store supply ${b.id} price ${b.price} is not whole gold in 1..1e9`);
    const heals = b.kind === 'heal' ? b.heals : 0;
    const mana = b.kind === 'mana' ? b.mana : 0;
    if (b.kind === 'heal' && !(whole(heals) && heals > 0)) throw new Error(`store heal ${b.id} heals ${heals}`);
    if (b.kind === 'mana' && !(whole(mana) && mana > 0)) throw new Error(`store drink ${b.id} restores ${mana}`);
    if (b.kind === 'ammo' && !(own(S.supplies, b.partner) && S.supplies[b.partner].kind === 'ammo')) {
      throw new Error(`store shot ${b.id} names partner ${b.partner}, which is no packed ammo`);
    }
    if ('tiers' in b) throw new Error(`store supply ${b.id} names hunt tiers: the player's slot picks the store item, never the hunt`);
    /* THE SHEAF (supply-basics.js CHARGE_SHEAF, econ.charge-sheaf): the uses one buy gives, a charge's only (a meal or a drink is one a
       use), whole and at most SHEAF_MAX (the column's CHECK; src/core/action-rules.js shopTable holds the engine to the same) */
    const sheaf = S.sheafOf(b);
    if (!(whole(sheaf) && sheaf >= 1 && sheaf <= SHEAF_MAX)) throw new Error(`store supply ${b.id} sheaf ${sheaf} is not a whole 1..${SHEAF_MAX}`);
    if (b.kind !== 'ammo' && sheaf !== 1) throw new Error(`store ${b.kind} ${b.id} is sold in a sheaf of ${sheaf}: only a store charge (an arrow, a rune) sells a sheaf`);
    return { id: b.id, kind: b.kind, partner: b.partner, heals, mana, price: b.price, sheaf };
  }).sort((a, b) => (a.id < b.id ? -1 : 1));
  const partners = new Map();
  for (const b of basics.filter((x) => x.kind === 'ammo')) {
    if (partners.has(b.partner)) throw new Error(`two store shots share the partner ${b.partner}`);
    partners.set(b.partner, b.id);
  }
  const supplies = Object.keys(S.supplies).sort().map((id) => {
    const s = S.supplies[id];
    if (!ID.test(id) || !own(S.items, id)) throw new Error(`supply ${id} is not a catalogued item id`);
    if (!['heal', 'mana', 'buff', 'ammo'].includes(s.kind)) throw new Error(`supply ${id} has kind ${s.kind}`);
    if (s.kind === 'heal' && !(whole(s.heals) && s.heals > 0)) throw new Error(`heal ${id} heals ${s.heals}`);
    const bt = s.kind === 'buff' ? (s.buff && s.buff.type) : null;
    if (s.kind === 'buff' && !S.buffTypes.includes(bt)) throw new Error(`buff ${id} has no combat buff type (${bt})`);
    return { id, kind: s.kind, essential: !!s.essential, heals: s.kind === 'heal' ? s.heals : 0, bt };
  });
  const travel = [];
  const seen = new Set();
  const addTravel = (h, training) => {
    if (!ID.test(h.id)) throw new Error(`hunt id ${h.id} is not [a-z0-9_]{1,64}`);
    if (seen.has(h.id)) throw new Error(`hunt id ${h.id} appears twice (a training id collides with a named hunt)`);
    seen.add(h.id);
    if (!(whole(h.travelS) && h.travelS >= 0 && h.travelS <= 300 && h.travelS % 10 === 0)) {
      throw new Error(`hunt ${h.id} travelS ${h.travelS} is not a multiple of 10 in 0..300`);
    }
    travel.push({ id: h.id, s: h.travelS, training });
  };
  for (const h of S.hunts) addTravel(h, false);
  for (const id of Object.keys(S.monsters).sort()) {
    const m = S.monsters[id];
    /* (a training dummy has no single-foe fight of its own: its grounds are its door; nor has a boss's add: it stands only in his room) */
    if (m.boss || m.champion || m.called === true || m.dummy === true || m.add === true) continue;
    addTravel(trainingHunt(id, m), true);
  }
  travel.sort((a, b) => (a.id < b.id ? -1 : 1));
  /* THE STAMINA CAPS, in whole minutes; premium may never be below free. */
  const st = S.stamina || {};
  const staminaFree = Number(st.free) / 60000;
  const staminaPremium = Number(st.premium) / 60000;
  /* THE ABILITIES (the bar's vocabulary) and the largest per-cast shot count. */
  const lanesIn = { consumable: S.consumableLaneMs, ...S.abilityLanes };
  const abilityOrder = Object.keys(S.abilities);
  const abilities = Object.keys(S.abilities).sort().map((id) => {
    const a = S.abilities[id];
    if (!ID.test(id) || a.id !== id) throw new Error(`ability ${id} is not a [a-z0-9_] id matching its key`);
    if (a.takes !== undefined && (!ID.test(a.takes) || a.takes === id)) throw new Error(`ability ${id} takes over from ${a.takes}, which is no other move's id`);
    if (a.pair !== undefined && !own(S.abilities, a.pair)) throw new Error(`ability ${id} is one of a pair with ${a.pair}, which is no ability`);
    if (!own(S.abilityLanes, a.lane)) throw new Error(`ability ${id} names lane ${a.lane}, which is no ability lane`);
    if (!(whole(a.cdMs) && a.cdMs > 0)) throw new Error(`ability ${id} cooldown ${a.cdMs}`);
    if (!(whole(a.mana) && a.mana >= 0) || !(whole(a.ammo) && a.ammo >= 0)) throw new Error(`ability ${id} mana / ammo`);
    /* An INACTIVE row may wait on a rune that is not a supply yet (abilities.js header). */
    if (a.active && a.rune !== null && !(own(S.supplies, a.rune))) throw new Error(`ability ${id} names rune ${a.rune}, which is no supply`);
    /* `area`: it strikes a shape (abilities.js AREA_TARGETS) or heals the whole party. No column carries it: the self-check names those rows. */
    return { id, ord: abilityOrder.indexOf(id), disciplines: [...a.disciplines].sort(), lane: a.lane, cd: a.cdMs, mana: a.mana, rune: a.rune, ammo: a.ammo, active: a.active === true, takes: a.takes === undefined ? null : a.takes, pair: a.pair === undefined ? null : a.pair,
      area: AREA_TARGETS.includes(a.target) || a.target === 'party' };
  });
  const lim = {
    presets: S.setLimits.presets, slots: S.setLimits.slots,
    bag_lines: S.sessionLimits.bagLines,
    hours_min: S.sessionLimits.hours.min, hours_max: S.sessionLimits.hours.max,
    /* THE ONE BASIC-ATTACK INTERVAL (architecture contracts S3/X1): the engine's own
       constant, so the settle holds hunting time to the exact swing count. */
    swing_interval_ms: S.swingIntervalMs,
    value_headroom: S.valueHeadroom,
    stamina_low_min: S.staminaLow, sessions_kept: S.kept,
    gold_floor_min: S.floor.min, gold_floor_max: S.floor.max, gold_floor_default: S.floor.default,
    /* A death's share of the TOTAL Level XP and of each combat skill's progress (Tyler 2026-11-09: one public formula,
       no alternative base; the `death_xp_base` row was cut by 2027-03-25-death-share.sql). */
    death_xp_permille: Math.round(Number(S.deathXpLoss) * 1000),
    stamina_free_min: staminaFree, stamina_premium_min: staminaPremium,
    distance_min: S.distance.min, distance_max: S.distance.max,
    density_min: DENSITY_PICK.min, density_max: DENSITY_PICK.max,
    gather_share_min: GATHER_SHARE.min, gather_share_max: GATHER_SHARE.max,
    party_max: S.partyMax,
    /* The no-fight end's span (hr_hunt_settle_session proves a no_fight end against it). */
    no_fight_min: NO_FIGHT_END_MIN,
    /* The no-kill end's span (1096-no-kills.sql: hr_hunt_settle_session proves a no_kills end against it). */
    no_kill_min: NO_KILL_END_MIN,
    /* The longest time limit a training start may ask for while a session has no last hour (training.js stopHoursMax; hr_training_start). */
    training_stop_hours_max: S.training.rules.stopHoursMax,
    max_concurrent: S.maxConcurrent,
    /* The hero's regen rates the hunt section shows (abilities.js / hunt-tuning.js, one source). */
    mana_regen_pct_min: S.manaRegenPct,
    ooc_regen_permille_s: HUNT_TUNING.oocRegenPermillePerS,
    world_max_bytes: S.worldMaxBytes,
    ability_ammo_max: Math.max(0, ...abilities.map((a) => a.ammo)),
    /* THE MAGIC-XP BLAST RADIUS (the value bound): Magic XP is paid per mana
       spent, not per kill, so a window's is bounded by the mana the hero can
       have: its own max mana (hr_vitals_of) at once, then its regen, plus the
       most a drink every lane a minute restores. Derived, never typed. */
    drink_mana_per_min_max: Math.floor(60000 / S.consumableLaneMs) * Math.max(0, ...Object.values(S.drinks).map((d) => d.mana),
      ...[...S.basics].filter((b) => b.kind === 'mana').map((b) => b.mana)),
    magic_xp_permille: S.magicXpPermille,
    /* The largest Magic-XP multiplier (permille): an ability's (abilities.js magicXpMult) or a caster's mana basic
       (hunt-roles.js `basic`, lane b-spell-core), the magic bound's top. The basic spends the same pool. */
    magic_xp_mult_max: Math.max(1000, ...Object.values(S.abilities).map((a) => a.magicXpMult || 0),
      ...Object.values(S.roles).map((r) => (r.basic && r.basic.magicXpMult) || 0)),
    /* THE CORE MODEL (src/data/core-model.js; CORE_MODEL.md): the skill curve and the
       vitals the server derives skill levels, max HP / mana and the regen rate from
       (hr_skill_level, hr_vitals_of), and the combat XP rates the value bound prices.
       One source; tests/core-curves.mjs pins the SQL twins to src/core/xp.js and
       src/core/vitals.js. The Level curve has its own rows (hr_level_curve,
       tools/gen-level-curve.mjs) since lane/b-level-curve. The old geometric curve's skill_base and skill_growth_permille left with
       1200 (the first forward catalogue after the old Inner Flame skill retired; hr_skill_level reads its own tables since 1069). */
    hp_base: VITALS.hpBase, hp_per_level: VITALS.hpPerLevel, mana_base: VITALS.manaBase, mana_per_level: VITALS.manaPerLevel,
    heavy_hp_permille: VITALS.heavyHpPermille, light_mana_permille: VITALS.lightManaPermille, armour_slots: ARMOUR_SLOTS.length,
    in_fight_regen_permille_s: VITALS.inFightRegenPermillePerS,
    hit_xp_permille: Math.round(COMBAT_XP.hitXpPerDamage * 1000),
    defense_xp_level_permille: COMBAT_XP.defenseXpPerLevelPermille, block_mult: S.blockMult,
    /* THE LEAST WINDUP OF A MONSTER'S SPELL (monster-spells.js SPELL_BOUNDS): what the Defense bound leans on (below). */
    spell_windup_min_ms: S.spellWindupMinMs,
    /* THE DANGER SCALE'S FALLS A REPORT KEEPS (hunt-report.js HUNT_REPORT.fallsMax): 1057-danger-falls.sql's hr_hunt_report_ok and
       hr_hunt_report_add bound the shape and the fold by it, so the report's 32 KB CHECK holds (its self-check proves the widest) */
    report_falls_max: S.reportFallsMax,
  };
  if (!(Number.isInteger(lim.report_falls_max) && lim.report_falls_max >= 1 && lim.report_falls_max <= 32)) {
    throw new Error(`HUNT_REPORT.fallsMax ${lim.report_falls_max} is not a whole 1..32 (the report's 32 KB CHECK is proved at 32 at most)`);
  }
  /* THE DEFENSE BOUND HOLDS A SPELL (hr_hunt_apply_member's v_def: every foe, every swing interval, a block's multiple). A spell's landing is
     one blow taken at the PLAIN rate (hunt-rewards.js defenseXp: a `dmg`, never a shield's block, braced or not), it takes the caster a whole
     windup in which it makes no swing, and it restarts the swing clock (monster-spells.js land). So a caster's Defense XP a millisecond is at
     most 1 / windup against the bound's block_mult / swing interval, and the bound holds exactly while
       spell_windup_min_ms x block_mult >= swing_interval_ms.
     A row under the least windup, or a least windup under that line, would have honest settles refused value_over: refused here instead. */
  if (!(whole(lim.spell_windup_min_ms) && whole(lim.block_mult) && lim.block_mult >= 1 && lim.spell_windup_min_ms * lim.block_mult >= S.swingIntervalMs)) {
    throw new Error(`the least spell windup ${lim.spell_windup_min_ms} ms x block_mult ${lim.block_mult} is under the swing interval ${S.swingIntervalMs} ms: a spell's blows would outrun the settle's Defense bound`);
  }
  for (const [id, sp] of Object.entries(S.spells || {})) {
    if (!(whole(sp.windupMs) && sp.windupMs >= lim.spell_windup_min_ms)) throw new Error(`monster spell ${id} winds up in ${sp.windupMs} ms, under the least windup ${lim.spell_windup_min_ms} the Defense bound leans on`);
  }
  if (!(lim.gold_floor_min <= lim.gold_floor_default && lim.gold_floor_default <= lim.gold_floor_max)) {
    throw new Error(`GOLD_FLOOR ${JSON.stringify(S.floor)} is not min <= default <= max`);
  }
  if (lim.hit_xp_permille / 1000 !== COMBAT_XP.hitXpPerDamage) throw new Error(`COMBAT_XP.hitXpPerDamage ${COMBAT_XP.hitXpPerDamage} is not a whole permille`);
  if (!(whole(lim.stamina_free_min) && lim.stamina_free_min > 0 && whole(lim.stamina_premium_min) && lim.stamina_premium_min >= lim.stamina_free_min)) {
    throw new Error(`STAMINA_MAX_MS ${JSON.stringify(st)} is not whole minutes with premium >= free > 0`);
  }
  if (!(lim.distance_min >= 1 && lim.distance_min <= lim.distance_max)) throw new Error(`HERO_DISTANCE ${JSON.stringify(S.distance)}`);
  if (!(whole(lim.party_max) && lim.party_max >= 1 && lim.party_max <= 5)) throw new Error(`PARTY.maxSize ${S.partyMax} is not 1..5`);
  if (!(whole(lim.max_concurrent) && lim.max_concurrent >= 1 && lim.max_concurrent <= S.maxSlot + 1)) {
    throw new Error(`maxConcurrentCharacters ${S.maxConcurrent} is not 1..${S.maxSlot + 1} (one per slot at most)`);
  }
  /* SELL-TO-COVER: every common (>= 5%) monster drop the rule admits and the vendor buys. */
  const dropIds = new Set();
  for (const m of Object.values(S.monsters)) {
    for (const d of (m.drops || [])) if (d && d.id && Number(d.ch) >= 0.05) dropIds.add(d.id);
  }
  const partnerIds = new Set(basics.map((b) => b.partner));
  const cover = [...dropIds].filter((id) => own(S.items, id)
    && coverSellable(S.items[id], own(S.supplies, id) || partnerIds.has(id)))
    .map((id) => ({ id, unit: vendorPriceOf(S.items, id) })).filter((r) => r.unit >= 1)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const resume = S.defaultResume;
  if (resume !== null && (!resume || !S.resumable.includes(resume.kind) || !ID.test(resume.id))) {
    throw new Error(`DEFAULT_RESUME ${JSON.stringify(resume)} is not a resumable kind and id`);
  }
  const eventTypes = Object.keys(S.events);
  for (const t of eventTypes) if (!ID.test(t)) throw new Error(`event type ${t} is not [a-z0-9_]{1,64}`);
  /* THE LANES: food and drink on ONE consumable lane (consumables.js laneMs,
     spec §3.4 #3), the ability lanes (abilities.js). One source each. */
  const lanes = Object.keys(lanesIn).sort().map((l) => {
    if (!ID.test(l)) throw new Error(`lane ${l} is not [a-z0-9_]{1,64}`);
    if (!(whole(lanesIn[l]) && lanesIn[l] > 0 && lanesIn[l] % 100 === 0)) throw new Error(`lane ${l} ms ${lanesIn[l]} is not a whole number of sub-steps`);
    return { l, ms: lanesIn[l] };
  });
  if (!(whole(lim.value_headroom) && lim.value_headroom >= 1 && lim.value_headroom <= 10)) {
    throw new Error(`VALUE_HEADROOM ${S.valueHeadroom} is not a whole multiplier in [1, 10]`);
  }
  /* THE KILL BOUNDS (Security GO item 3): per combat monster, the most one kill
     can pay — gold (the top gp roll), XP (every HP of damage at the Melee / Ranged
     rate, plus the kill's Level XP) and each item (one unit per drop row naming
     it). Derived, never typed. */
  /* THE GROUND'S OWN ROWS (hunt-grounds.js `drops`: the step tier's base weapons and armor, base-drops.js) ride every kill on it, so its
     monsters' bounds name them too; without them the settle refused every such piece value_over and ended the hunt (2026-12-17, six grounds
     not yet live). Not on a row marked `boss` or `called`: a boss's can also be his keyed hall's daily prize (hr_boss_prize_take), and the settle
     reads the most over the ground's rows, so its ordinary monsters carry the count (a named monster with no `boss` mark carries it too). */
  const groundDrops = {};
  for (const gr of Object.values(S.grounds)) {
    const per = {};
    for (const d of (gr.drops || [])) if (d && d.id && ID.test(d.id)) per[d.id] = (per[d.id] || 0) + 1;
    if (!Object.keys(per).length) continue;
    const on = new Set();
    for (const p of gr.pockets || []) for (const s of (p.pack || []).concat(p.spawns || [])) if (!(S.monsters[s.monster] || {}).boss && !(S.monsters[s.monster] || {}).called) on.add(s.monster);
    if (!on.size) throw new Error(`ground ${gr.id} has its own drop rows and no ordinary monster to carry their bound`);
    for (const m of on) for (const [item, k] of Object.entries(per)) { const at = groundDrops[m] = groundDrops[m] || {}; at[item] = Math.max(at[item] || 0, k); }
  }
  const xpPerHp = COMBAT_XP.hitXpPerDamage;
  const killBounds = Object.keys(S.monsters).sort().map((id) => {
    const m = S.monsters[id];
    if (!ID.test(id)) throw new Error(`monster id ${id} is not [a-z0-9_]{1,64}`);
    const drops = {};
    /* a plain piece's row lands as the piece or one of its cuts (src/data/gear-cuts.js), and only the BASE id carries the row's count: the settle
       sums a base and its cuts as one family against it (S-110, security GO-WITH-CHANGES 2026-12-13: hr_item_cuts, the 1249 restatement), so a
       forged window can never land a row's count once per cut */
    for (const d of (m.drops || [])) if (d && d.id && ID.test(d.id)) drops[d.id] = (drops[d.id] || 0) + 1;
    for (const [item, k] of Object.entries(groundDrops[id] || {})) drops[item] = (drops[item] || 0) + k;
    const gold = Math.max(0, Math.ceil(Number((m.gp || [0, 0])[1]) || 0));
    /* A CALLED ROW PAYS NO XP OR COIN (boss-calls.js): its bound says so, and no blow on it teaches anything. A called boss's drops are his win's (Tyler 2026-11-14). */
    const xp = m.called === true ? 0 : Math.ceil(Math.max(1, Number(m.hp) || 1) * xpPerHp + Math.max(0, Number(m.xp) || 0));
    return { id, gold, xp, drops };
  });
  if (!(whole(lim.swing_interval_ms) && lim.swing_interval_ms >= 600)) {
    throw new Error(`the swing interval ${S.swingIntervalMs} is not a whole number of ms >= 600`);
  }
  /* The default a setting takes when the hero never set it: the data row's own; null = the role's default for
     its party (roles.js). (The eat-at / drink-at thresholds are retired, Tyler 2026-10-23: a slot's conditions.) */
  const dfltOf = (k, o) => (o.default !== undefined ? o.default : null);
  const setOptions = Object.keys(S.setOptions).sort().map((k) => ({ ...setOption(k, S.setOptions[k]), dflt: dfltOf(k, S.setOptions[k]) }));
  function setOption(k, o) {
    if (!ID.test(k)) throw new Error(`action-set option ${k} is not [a-z0-9_]{1,64}`);
    if (o.kind === 'enum') {
      if (!Array.isArray(o.values) || !o.values.length || !o.values.every((v) => ID.test(v))) throw new Error(`option ${k}: an enum needs [a-z0-9_] values`);
      return { k, kind: 'enum', limit: null, values: [...o.values] };
    }
    if (o.kind === 'limit') {
      if (!own(lim, `${o.limit}_min`) || !own(lim, `${o.limit}_max`)) throw new Error(`option ${k}: no ${o.limit}_min / _max limits row`);
      return { k, kind: 'limit', limit: o.limit, values: null };
    }
    if (o.kind === 'target' || o.kind === 'bool') return { k, kind: o.kind, limit: null, values: null };
    throw new Error(`option ${k}: unknown kind ${o.kind}`);
  }
  const targets = Object.keys(S.targetModes).sort().map((m) => {
    if (!ID.test(m)) throw new Error(`target mode ${m} is not [a-z0-9_]{1,64}`);
    return { m };
  });
  if (!targets.some((x) => x.m === S.defaultTarget)) throw new Error(`DEFAULT_TARGET_MODE ${S.defaultTarget} is not a target mode`);
  const resumable = [...S.resumable];
  for (const k of resumable) {
    if (!ID.test(k) || k === 'combat' || k === 'idle') throw new Error(`resumable kind ${k} is not a non-hunt activity kind`);
  }
  if (!(lim.death_xp_permille > 0 && lim.death_xp_permille <= 1000 && lim.death_xp_permille / 1000 === Number(S.deathXpLoss))) {
    throw new Error(`DEATH_XP_LOSS ${S.deathXpLoss} is not a whole permille in (0, 1]`);
  }
  for (const [k, v] of Object.entries(lim)) {
    if (!(whole(v) && v >= 0 && v <= 100000)) throw new Error(`limit ${k} = ${v} is not a whole number in 0..100000`);
  }
  const ends = S.endOrder.map((r, i) => {
    if (!ID.test(r)) throw new Error(`end reason ${r} is not [a-z0-9_]{1,64}`);
    if (r === 'vigour') throw new Error("END_ORDER names 'vigour': Vigour ends no hunt (designer ruling 2026-10-14)");
    return { r, i: i + 1, resumes: S.resumeAfter.includes(r) };
  });
  for (const r of S.resumeAfter) {
    if (!S.endOrder.includes(r)) throw new Error(`RESUME_AFTER_END names ${r}, which is not an end reason`);
    if (r === 'left' || r === 'changed') throw new Error(`RESUME_AFTER_END names ${r}: a hunt the player left or changed resumes nothing`);
  }
  const vendor = Object.keys(S.items).sort().map((id) => ({ id, unit: vendorPriceOf(S.items, id) }))
    .filter((r) => r.unit > 0);
  for (const r of vendor) {
    if (!ID.test(r.id) || !whole(r.unit)) throw new Error(`vendor value ${r.id} = ${r.unit}`);
  }
  const supplySource = { modes: [...S.supplySource.modes], default: S.supplySource.default };
  if (!supplySource.modes.every((m) => ID.test(m)) || !supplySource.modes.includes('mine') || !supplySource.modes.includes(supplySource.default)) {
    throw new Error(`SUPPLY_SOURCE ${JSON.stringify(S.supplySource)} must offer 'mine' and default to one of its modes`);
  }
  /* A HUNT NEVER STOPS FOR LACK OF STOCK (Tyler 2026-10-16): the default is
     `switch`; `end` stays an explicit opt-in (heals_out / ammo_out stay reachable). */
  const onEmpty = { modes: [...S.onEmpty.modes], default: S.onEmpty.default };
  if (!onEmpty.modes.every((m) => ID.test(m)) || !onEmpty.modes.includes('end') || onEmpty.default !== 'switch') {
    throw new Error(`ON_EMPTY ${JSON.stringify(S.onEmpty)} must default to 'switch' and keep 'end' as an opt-in`);
  }
  const { rows: grounds, spawns: groundSpawns } = groundRows(S.grounds, { hunts: S.hunts.reduce((a, h) => { a[h.id] = h; return a; }, {}), monsters: S.monsters });
  /* THE ENGINE BEFORE THIS ONE CAN STILL SAVE (tools/lib/retired-spawns.mjs): what it fields and this one doesn't, beside the ground's own rows */
  for (const { hunt } of grounds) {
    for (const r of retiredOn(hunt, groundSpawns.filter((s) => s.hunt === hunt).map((s) => s.monster), S.monsters)) {
      groundSpawns.push({ hunt, monster: r.monster, n: r.n });
      const b = killBounds.find((x) => x.id === r.monster);
      for (const item of r.drops) b.drops[item] = (b.drops[item] || 0) + 1;
    }
  }
  /* THE CALLED ROOMS PAY NOTHING AND STAND APART (Tyler 2026-11-04; boss-calls.js): refused here, nothing written, unless every called row pays nothing and meets a party in its own room only. */
  const bossCalls = calledRows(S);
  /* THE KEYED HALLS PAY AND STAND APART (boss-halls.js): refused here, nothing written, unless every hall's rows pay, stand in its room only, and carry only the lines they can. */
  const bossHalls = hallRows(S);
  /* THE TRAINING GROUNDS PAY ONE SKILL AND STAND APART (training.js): refused here, nothing written, unless every rule is in range, the dummy pays
     nothing but what a blow on it teaches, and each training ground holds one seat and the dummy alone. */
  const training = trainingRows(S, grounds);
  /* what a player can meet on the grounds served above (a staged ground is not among them, nor a called room: the Bestiary's total never counts one) */
  const reach = reachableOf(Object.fromEntries(Object.entries(S.grounds).filter(([, g]) => !g.call && !g.train && !g.tower)), S.hunts.reduce((a, h) => { a[h.id] = h; return a; }, {}));
  for (const id of reach.monsters) if (!ID.test(id) || !own(S.monsters, id)) throw new Error(`roster monster ${id} is not a monster id`);
  const roster = [...reach.monsters];
  /* THE DROP BOUNDS the self-check executes (dropNeeds: each ground's items, a second derivation from the authored rows) */
  const drops = dropNeeds(S.grounds, S.monsters);
  if (!(whole(S.worldVersion) && S.worldVersion >= 1 && whole(S.worldShape) && S.worldShape >= 0 && S.worldShape <= 0xffffffff)) {
    throw new Error(`the world shape ${S.worldVersion}/${S.worldShape} is not a version and a uint32 fingerprint`);
  }
  /* WHAT A WEAPON MAKES A HERO (hunt-roles.js WEAPON_ROLES; spec §3.2 #1): every
     equippable weapon's type, and the roles a type plays (the first the default).
     The party finder filters on the type; the party view shows the role. */
  const weapons = Object.keys(S.items).sort().filter((id) => S.items[id].slot === 'weapon').map((id) => {
    const t = roleWeaponOf(S.items[id]);   // a magic weapon by its discipline: wand (Mage) / staff (Healer)
    if (!ID.test(String(t)) || !own(S.roleKeys, t)) throw new Error(`weapon ${id} has type ${t}, which plays no role (hunt-roles.js ROLE_KEYS)`);
    return { id, t };
  });
  /* EACH ROLE KEY (hunt-roles.js ROLE_KEYS): the roles it plays, the ability discipline its bar holds (a role no
     longer names one: a sword alone and a club both play Melee DPS on their own lists) and its SHIELD ARM, the key a
     shield worn beside it turns it into (hr_hunt_weapon_of reads it; Tyler 2026-10-23: the SHIELD makes the tank). */
  const weaponRoles = Object.keys(S.roleKeys).sort().map((t) => {
    const k = S.roleKeys[t];
    const roles = [...k.roles];
    if (!ID.test(t) || !roles.length || !roles.every((x) => own(S.roles, x))) throw new Error(`weapon type ${t} names an unknown role`);
    if (!ID.test(String(k.discipline)) || !abilities.some((x) => x.disciplines.includes(k.discipline))) throw new Error(`weapon type ${t} plays discipline ${k.discipline}, which no ability holds`);
    const arm = own(S.shieldArm, t) ? S.shieldArm[t] : null;
    if (arm !== null && !own(S.roleKeys, arm)) throw new Error(`weapon type ${t} turns ${arm} with a shield, which is no role key`);
    return { t, roles, d: k.discipline, arm };
  });
  if (!own(S.roleKeys, 'neutral')) throw new Error('ROLE_KEYS has no neutral row (an unarmed hero)');
  if (!weaponRoles.some((w) => w.arm !== null)) throw new Error('no role key has a shield arm: no worn set could play the tank');
  /* THE SHIELDS (shields.js isShield): the off-hands a shield arm reads. */
  const shields = Object.keys(S.items).sort().filter((id) => isShield(S.items[id]));
  if (!shields.length) throw new Error('no item is a shield: no worn set could play the tank');
  const lr = S.loginReward || {};
  if (lr.item !== null && !(ID.test(String(lr.item)) && own(S.items, lr.item))) throw new Error(`PREMIUM_LOGIN_REWARD.item ${lr.item} is no item`);
  if (!(whole(lr.qty) && lr.qty >= 1 && lr.qty <= 10)) throw new Error(`PREMIUM_LOGIN_REWARD.qty ${lr.qty} is not 1..10`);
  /* The world's field positions by name (the party section reads a unit's vitals off the pose). */
  const fieldIdx = (part) => Object.fromEntries((S.worldFields[part] || []).map(([n], i) => [n, i]));
  const worldFields = { unit: fieldIdx('unit'), world: fieldIdx('world') };
  for (const n of WORLD_FIELDS_READ.unit) if (!own(worldFields.unit, n)) throw new Error(`world unit field ${n} (read by the party section) is not persisted`);
  for (const n of WORLD_FIELDS_READ.world) if (!own(worldFields.world, n)) throw new Error(`world field ${n} (read by the party section) is not persisted`);
  return { bossCalls, bossHalls, training, supplySource, onEmpty, lanes, setOptions, killBounds, supplies, travel, lim, ends, vendor, targets, resumable, basics,
    cover, resume, eventTypes, abilities, grounds, groundSpawns, roster, drops, world: { v: S.worldVersion, shape: S.worldShape, fields: worldFields },
    login: { item: lr.item ?? null, qty: lr.qty }, weapons, weaponRoles, shields,
    defaultTarget: S.defaultTarget, slotsMax: S.setLimits.slots,
    /* THE BURNING TOWER'S HUNTS (tower.js): served here; in hr_hunts only once its one door stands (2027-05-02-tower-hunts-catalogue) */
    towerHunts: S.towerHunts.map((h) => h.id).sort(),
    /* THE HUNTS hr_hunts NEVER NAMES: a Tower floor's until its door stood, and the world boss's room, which has a door of its own */
    doorHunts: [...S.towerHunts, ...S.worldBossHunts].map((h) => h.id).sort() };
}

/* A boss row's two lines (src/core/hunt/boss-phases.js): adds at addsPm, a raised blow under enragePm, whole permille in order. */
const twoLines = (ph) => !!ph && whole(ph.addsPm) && whole(ph.enragePm) && whole(ph.enrageAtkPm) && ph.addsPm > ph.enragePm && ph.enragePm > 0 && ph.addsPm < 1000 && ph.enrageAtkPm > 1000;
/* A NAMED ADD's one line (a row `boss` and `add` both, the Krell's Hold design's engine piece 6): his own enrage, never a wave or a guard (NAMED_ADD_PHASES, below). */
const namedAddLine = (ph) => !!ph && whole(ph.enragePm) && whole(ph.enrageAtkPm) && ph.enragePm > 0 && ph.enragePm < 1000 && ph.enrageAtkPm > 1000 && Object.keys(ph).every((k) => NAMED_ADD_PHASES.includes(k));

/* THE MONEY LINE, AT THE GENERATOR (tests/boss-call.mjs mutates it): the rows of hr_boss_calls, or a throw. A called row has xp 0 and gp [0, 0] and carries no yield trick; a called
   BOSS drops only his ground boss's own rows at their ground rates plus his call's one call-only piece (Tyler 2026-11-14: drops on a win), and an add drops nothing;
   a called room holds called rows only and a called row stands nowhere else; a call names one room and the open ground its press sits on, and that ground fields the boss it copies. */
function calledRows(S) {
  const calledMon = Object.keys(S.monsters).filter((id) => S.monsters[id].called === true);
  for (const id of calledMon) {
    const m = S.monsters[id];
    if (!(m.xp === 0)) throw new Error(`called row ${id} pays XP (${m.xp}): a called row pays nothing`);
    if (!(Array.isArray(m.gp) && m.gp[0] === 0 && m.gp[1] === 0)) throw new Error(`called row ${id} pays coin (${JSON.stringify(m.gp)}): a called row pays nothing`);
    if (!Array.isArray(m.drops)) throw new Error(`called row ${id} has no drop list`);
    if (m.add === true && m.drops.length) throw new Error(`called add ${id} drops something: an add pays nothing`);
    if (m.boss === true) {
      const c = Object.values(S.calls).find((x) => x.monster === id);
      const own = c && S.monsters[c.of] ? S.monsters[c.of].drops || [] : [];
      for (const d of m.drops) {
        const at = own.find((o) => o.id === d.id);
        if (!(c && ((at && at.ch === d.ch) || (d.id === c.callOnly && d.ch > 0 && d.ch <= 0.02)))) throw new Error(`called boss ${id} drops ${d.id} at ${d.ch}: only ${c ? c.of : 'his ground boss'}'s own rows at their rates, and his call-only piece`);
      }
      if (c && !m.drops.some((d) => d.id === c.callOnly)) throw new Error(`called boss ${id} never drops his call-only piece ${c.callOnly}`);
    }
    if (m.dropBonus !== undefined) throw new Error(`called row ${id} carries a drop bonus: a called row drops nothing`);
    if (m.boss !== true && m.add !== true) throw new Error(`called row ${id} is neither a boss nor his add`);
    if (m.boss === true && m.add === true) throw new Error(`called row ${id} is both a boss and an add: "target is a boss" tells them apart`);
    if (m.boss === true && !twoLines(m.phases)) throw new Error(`called boss ${id} has no two lines: ${JSON.stringify(m.phases)}`);
  }
  /* The table's CHECK tells a called row by its id (hr_hunt_kill_bounds_xp_max_check): the id and the flag agree, both ways. */
  for (const id of Object.keys(S.monsters)) if (/_called$/.test(id) !== (S.monsters[id].called === true)) throw new Error(`monster ${id}: an id ends _called exactly when its row is called`);
  const rows = Object.values(S.calls).map((c) => {
    const h = S.hunts.find((x) => x.id === c.hunt);
    const g = Object.values(S.grounds).find((x) => x.hunt === c.hunt);
    const from = Object.values(S.grounds).find((x) => x.hunt === c.from);
    if (!h || h.called !== true) throw new Error(`call ${c.id} names room ${c.hunt}, which is no called hunt`);
    if (!/_called$/.test(c.hunt)) throw new Error(`call ${c.id}: a room's id ends _called (the close trigger's cheap test)`);
    if (!g || g.call !== c.id) throw new Error(`call ${c.id}: its room's ground does not name it`);
    if (!(S.monsters[c.monster] && S.monsters[c.monster].called === true)) throw new Error(`call ${c.id} names ${c.monster}, which is no called row`);
    if (!from || from.call || !from.pockets.some((p) => (p.pack || []).concat(p.spawns).some((s) => s.monster === c.of))) throw new Error(`call ${c.id}: its press's ground ${c.from} does not field ${c.of}`);
    /* ONE FIGHT'S PRICE: STAMINA ONLY (Tyler 2026-11-20, balance call 22-8: no gold, so a call is never a roll bought with gold; was a small
       fee, 2026-11-14): `fee` is exactly 0 and 1 s to 1 h of stamina. The one-fight verb's `fee` is gone: a row that still names one is refused. */
    const ft = c.fight || {};
    if (ft.fee !== 0) throw new Error(`call ${c.id} fight fee ${ft.fee}: a call costs stamina only, no gold (Tyler 2026-11-20, call 22-8)`);
    if (!(whole(ft.staminaMs) && ft.staminaMs >= 1000 && ft.staminaMs <= 3600000)) throw new Error(`call ${c.id} fight stamina ${ft.staminaMs} is not 1 s to 1 h in whole ms: a fight that costs no stamina has no limit`);
    if ('fee' in c) throw new Error(`call ${c.id} still names the one-fight fee: a fight's price is its \`fight\``);
    /* WHAT A WIN CAN DROP, AS THE PAGE SAYS IT (audit F24, 2026-11-15: "Why would I pay to fight the Rat King for nothing?"): his own table, in its order, each
       row's odds in parts per million (hr_boss_calls.drops; the quote hands it to the page, which lists it and never reads monsters.js for it). Whole ppm only. */
    const drops = (S.monsters[c.monster].drops || []).map((d) => {
      const ppm = Math.round(d.ch * 1000000);
      if (!(Number.isInteger(ppm) && ppm >= 1 && ppm <= 1000000 && Math.abs(d.ch * 1000000 - ppm) < 1e-6)) throw new Error(`call ${c.id}: ${d.id} drops at ${d.ch}, not whole parts per million in 1..1e6 (the page says the odds)`);
      return { item: d.id, ppm, band: String(d.band || '') };
    });
    if (!drops.length) throw new Error(`call ${c.id}: a win drops nothing, so the page has nothing to name`);
    /* HIS LEVEL, for the page's danger line (a called row is on no roster, so hr_monster_level knows none of it): the called row's own. */
    const level = S.monsters[c.monster].level;
    if (!(whole(level) && level >= 1 && level <= 999)) throw new Error(`call ${c.id}: ${c.monster} has no whole Level in 1..999 (the page warns a hero under it)`);
    return { id: c.id, hunt: c.hunt, from: c.from, monster: c.monster, fightFee: ft.fee, fightStaminaMs: ft.staminaMs, drops, level };
  }).sort((a, b) => (a.id < b.id ? -1 : 1));
  /* A BOSS'S LINES, ON ANY ROW THAT HAS THEM (src/core/hunt/boss-phases.js plays a ground's boss as it plays a room's): only a boss carries
     them. A NAMED ADD (boss and add both; he stands in a keyed hall, hallRows) carries an enrage line at most; every other boss both lines, in
     order. The rule is the row's, so a staged pack's rows are held to it before they are served. A called row with none is refused above. */
  for (const id of Object.keys(S.monsters)) {
    const m = S.monsters[id];
    if (m.phases === undefined) continue;
    if (m.boss !== true) throw new Error(`monster ${id} has phases and is no boss`);
    if (m.add === true) { if (!namedAddLine(m.phases)) throw new Error(`named add ${id} carries a line he can't: only an enrage line (no wave, no guard), ${JSON.stringify(m.phases)}`); continue; }
    if (!twoLines(m.phases)) throw new Error(`boss ${id} has no two lines: ${JSON.stringify(m.phases)}`);
  }
  for (const g of Object.values(S.grounds)) {
    if (g.call && !g.pockets.some((p) => (p.adds || []).length)) throw new Error(`called room ${g.id} has no adds`);
    /* A WAVE OUTSIDE A CALLED ROOM (a ground's, Captain Hask's; a keyed hall's): only in a pocket whose boss has the lines to call it; its rows pay like the ground's own (no called row, below). */
    for (const p of g.pockets) if (!g.call && p.adds && !(p.pack || []).concat(p.spawns).some((s) => S.monsters[s.monster] && S.monsters[s.monster].phases)) throw new Error(`ground ${g.id} has adds and no boss with lines to call them`);
    const mons = g.pockets.flatMap((p) => (p.pack || []).concat(p.spawns, p.adds || [])).map((s) => s.monster);
    for (const id of mons) {
      if (g.call && !(S.monsters[id] && S.monsters[id].called === true)) throw new Error(`called room ${g.id} fields ${id}, which pays`);
      if (!g.call && S.monsters[id] && S.monsters[id].called === true) throw new Error(`ground ${g.id} fields the called row ${id}`);
    }
    if (g.call && !S.calls[g.call]) throw new Error(`ground ${g.id} names call ${g.call}, which is no row`);
  }
  const hs = S.hunts.filter((h) => h.called === true && !rows.some((c) => c.hunt === h.id));
  if (hs.length) throw new Error(`called hunt ${hs[0].id} has no call: it would have no door`);
  const rules = S.callRules;
  /* No party size (the designer's ruling 2, 2026-11-10): a hero alone may call, so a rule that names one is refused rather than ignored. */
  /* NO DAILY CAP (Tyler 2026-11-14: stamina is the limit): a rule that names one is refused too. The slider's top is a whole count of 1 to 1000. */
  if (!(whole(rules.limitMs) && rules.limitMs >= 60000 && rules.limitMs <= 3600000 && !('partyMin' in rules) && !('perDay' in rules)
        && whole(rules.maxFights) && rules.maxFights >= 1 && rules.maxFights <= 1000)) {
    throw new Error(`BOSS_CALL_RULES ${JSON.stringify(rules)}: a limit of 1 to 60 minutes, a slider top of 1 to 1000 fights, no party size (a hero alone may call) and no daily cap (stamina is the limit)`);
  }
  /* NATURAL WINS BEFORE THE CALL (lane/c-entry-gates; Tyler 2026-11-18: "you have to beat the boss in the hunting ground X times before you can call them
     out"): a whole count of 1 to 1000 a call (its row's `wins`, hr_boss_calls.wins), counted on the boss the call copies (hr_boss_calls.boss_id, the row's `of`):
     a boss row, never a called one, fielded on the press's ground (checked above), so his kills there are the counter's (ev:kill_monster:<of>). */
  for (const c of Object.values(S.calls)) {
    if (!(whole(c.wins) && c.wins >= 1 && c.wins <= 1000)) throw new Error(`call ${c.id} wins ${c.wins}: the natural wins a call needs is a whole count of 1 to 1000`);
    const of = S.monsters[c.of];
    if (!(of && of.boss === true && of.called !== true && !/_called$/.test(c.of))) throw new Error(`call ${c.id} copies ${c.of}, which is no ground boss: its wins could never be counted`);
  }
  return rows.map((c) => ({ ...c, limitMs: rules.limitMs, maxFights: rules.maxFights, bossId: S.calls[c.id].of, wins: S.calls[c.id].wins }));
}

/* THE KEYED HALLS, AT THE GENERATOR (tests/boss-hall.mjs drives it): the rows of hr_boss_halls, or a throw. A hall PAYS, so none of its rows is called;
   its room is its ground's id and _hall, one pocket standing the boss as its ONE spawn and his wave as `adds`, on no other ground; its key is an item
   (whose `opens`, when it says, names the hall). The boss has his two lines (core/hunt/boss-phases.js); a NAMED ADD (boss and add both, piece 6) may
   carry spells and an enrage line but never a wave or a guard of his own; a plain add has no lines. A hasted spell (piece 7) is the row's own, and
   its hastened wait still outlasts its windup (data/monster-spells.js: a cooldown is longer than its windup). */
const NAMED_ADD_PHASES = Object.freeze(['enragePm', 'enrageAtkPm']);
/* A HALL BOSS'S ROWS ARE THE HALL'S DAILY PRIZE (src/data/boss-halls.js; src/core/drops.js rollPrize; 2027-04-25-boss-daily.sql): each hero's ONE roll a day,
   every row a SLICE of it. So every row is a reveal row (rare or trophy), named once, with a real slice, and the slices make at most one roll. The
   database reads the same rows as his kill bound's drops and holds a hero to one of them a day: a row that rolled any other way (an every-kill bone)
   would be taken away as a second prize, so it is refused here. An every-kill drop goes on one of his adds. */
function prizeRows(hall, boss, b) {
  const seen = new Set(); let sum = 0;
  for (const d of Array.isArray(b.drops) ? b.drops : []) {
    if (!d || !ID.test(String(d.id)) || seen.has(d.id)) throw new Error(`hall ${hall}'s boss ${boss} names a prize row twice, or by no id: ${d && d.id}`);
    seen.add(d.id);
    if (!REVEAL_BANDS.includes(d.band)) throw new Error(`hall ${hall}'s boss ${boss} drops ${d.id} in the ${d.band} band: his rows are the hall's daily prize (rare or trophy), so give an every-kill drop to one of his adds`);
    if (!(Number(d.ch) > 0 && Number(d.ch) <= 1)) throw new Error(`hall ${hall}'s boss ${boss} prize row ${d.id} has no slice of the roll: ch ${d.ch}`);
    sum += Number(d.ch);
  }
  if (sum > 1 + 1e-9) throw new Error(`hall ${hall}'s boss ${boss} prize rows add up to ${sum}: they are slices of ONE roll, at most 1`);
}
const BOSS_PHASES = Object.freeze(['addsPm', 'enragePm', 'enrageAtkPm', 'guardPm', 'hasten']);
function hallRows(S) {
  const rules = S.hallRules;
  if (!(whole(rules.limitMs) && rules.limitMs >= 60000 && rules.limitMs <= 3600000)) throw new Error(`BOSS_HALL_RULES ${JSON.stringify(rules)}: a limit of 1 to 60 minutes`);
  const lines = (ph) => !!ph && whole(ph.addsPm) && whole(ph.enragePm) && whole(ph.enrageAtkPm) && ph.addsPm > ph.enragePm && ph.enragePm > 0 && ph.addsPm < 1000 && ph.enrageAtkPm > 1000
    && (ph.guardPm === undefined || (whole(ph.guardPm) && ph.guardPm >= 1 && ph.guardPm < 1000)) && Object.keys(ph).every((k) => BOSS_PHASES.includes(k));
  const hasten = (id, m) => {
    const h = m.phases && m.phases.hasten;
    if (h === undefined) return;
    const sp = h && S.spells ? S.spells[h.spell] : null;
    if (!h || !(Array.isArray(m.spells) && m.spells.includes(h.spell)) || !sp) throw new Error(`hall row ${id}'s hasted spell ${h && h.spell} is not one of his own spells`);
    if (!(whole(h.cdPm) && h.cdPm >= 100 && h.cdPm < 1000)) throw new Error(`hall row ${id}'s hasted spell cdPm ${h.cdPm} is not 100..999`);
    if (!(Math.floor((sp.cdMs * h.cdPm) / 1000) > sp.windupMs)) throw new Error(`hall row ${id}'s hasted ${h.spell} would start again before it lands (${sp.cdMs} x ${h.cdPm} / 1000 <= windup ${sp.windupMs})`);
    if (Object.keys(h).some((k) => k !== 'spell' && k !== 'cdPm')) throw new Error(`hall row ${id}'s hasten has a field it does not read`);
  };
  const hallGrounds = Object.values(S.grounds).filter((g) => g.hall);
  const rows = Object.values(S.halls).map((h) => {
    if (!(ID.test(h.id) && h.id.length <= 59 && h.hunt === h.id + '_hall')) throw new Error(`hall ${h.id}: its room's id is its ground's and _hall (the close trigger's cheap test), not ${h.hunt}`);
    const hunt = S.hunts.find((x) => x.id === h.hunt);
    const g = hallGrounds.find((x) => x.hunt === h.hunt);
    const from = Object.values(S.grounds).find((x) => x.hunt === h.id);
    if (!hunt || hunt.hall !== true || hunt.called === true) throw new Error(`hall ${h.id} names room ${h.hunt}, which is no hall hunt`);
    if (!g || g.hall !== h.id) throw new Error(`hall ${h.id}: its room's ground does not name it`);
    if (!from || from.call || from.hall || from.train) throw new Error(`hall ${h.id}: its key's ground ${h.id} is no open ground`);
    if (!(ID.test(String(h.key)) && own(S.items, h.key))) throw new Error(`hall ${h.id}: its key ${h.key} is no item`);
    if (S.items[h.key].opens !== undefined && S.items[h.key].opens !== h.id) throw new Error(`hall ${h.id}: its key ${h.key} opens ${S.items[h.key].opens}`);
    if (typeof h.boss !== 'string' || typeof h.Boss !== 'string' || !h.boss || !h.Boss) throw new Error(`hall ${h.id} has no words for its boss`);
    if (g.pockets.length !== 1 || g.route.length !== 1) throw new Error(`hall room ${g.id} is not one pocket`);
    const p = g.pockets[0];
    if (p.pack || !Array.isArray(p.spawns) || p.spawns.length !== 1) throw new Error(`hall room ${g.id} does not stand its boss alone (one spawn, no pack)`);
    if (!Array.isArray(p.adds) || !p.adds.length) throw new Error(`hall room ${g.id} has no adds`);
    const boss = p.spawns[0].monster;
    const b = S.monsters[boss];
    if (!b || b.boss !== true || b.add === true || b.called === true) throw new Error(`hall ${h.id}'s boss ${boss} is not a boss row that pays`);
    if (!lines(b.phases)) throw new Error(`hall boss ${boss} has no two lines: ${JSON.stringify(b.phases)}`);
    hasten(boss, b);
    prizeRows(h.id, boss, b);
    for (const s of p.adds) {
      const a = S.monsters[s.monster];
      if (!a || a.add !== true || a.called === true) throw new Error(`hall ${h.id}'s add ${s.monster} is not an add row that pays`);
      if (a.boss === true) {
        /* A NAMED ADD: his own enrage line at most, never a wave or a guard */
        const ph = a.phases;
        if (ph !== undefined && !namedAddLine(ph)) throw new Error(`named add ${s.monster} carries a line he can't: only an enrage line (no wave, no guard), ${JSON.stringify(ph)}`);
      } else if (a.phases !== undefined) throw new Error(`hall add ${s.monster} has phases and is no named add`);
    }
    /* his rows stand in his room only: no other ground fields the boss or an add */
    const mine = new Set([boss, ...p.adds.map((s) => s.monster)]);
    for (const o of Object.values(S.grounds)) {
      if (o === g) continue;
      for (const q of o.pockets) for (const s of (q.pack || []).concat(q.spawns || [], q.adds || [])) if (mine.has(s.monster)) throw new Error(`hall ${h.id}'s ${s.monster} stands on ${o.id} too`);
    }
    return { id: h.id, hunt: h.hunt, monster: boss, key: h.key, limitMs: rules.limitMs };
  }).sort((a, b) => (a.id < b.id ? -1 : 1));
  for (const g of hallGrounds) if (!rows.some((r) => r.hunt === g.hunt && r.id === g.hall)) throw new Error(`hall room ${g.id} names hall ${g.hall}, which is no row`);
  const loose = S.hunts.filter((x) => x.hall === true && !rows.some((r) => r.hunt === x.id));
  if (loose.length) throw new Error(`hall hunt ${loose[0].id} has no hall: it would have no door`);
  /* a named add stands in a hall only: everywhere else an add is a called room's, which never names one. EVERY hall in the data counts (a staged
     pack's too, `everyHall`: its rows are in S.monsters though its room is served nowhere yet) */
  const anyHall = [...hallGrounds, ...Object.values(S.everyHall || {})];
  for (const [id, m] of Object.entries(S.monsters)) if (m.boss === true && m.add === true && !anyHall.some((g) => g.pockets[0].adds.some((s) => s.monster === id))) throw new Error(`named add ${id} stands in no hall`);
  return rows;
}

/* THE TRAINING RULES, AT THE GENERATOR (tests/combat-training.mjs mutates it): the rows of hr_training_rules, hr_training_grounds and hr_training_gear, or a throw.
   The dummy (a `dummy` row) pays no coin, no drop and no Level XP, and stands on a training ground only; a training ground holds one seat, one
   pocket and the dummy alone, on its own hunt, and names a place and a skill the rules list; every place and skill pair has its ground. */
function trainingRows(S, groundRowsOut) {
  const T = S.training;
  const R = T.rules;
  const dummies = Object.keys(S.monsters).filter((id) => S.monsters[id].dummy === true);
  if (dummies.length !== 1) throw new Error(`training: ${dummies.length} dummy rows (want exactly one)`);
  const dummy = dummies[0];
  const d = S.monsters[dummy];
  if (!(d.xp === 0 && Array.isArray(d.gp) && d.gp[0] === 0 && d.gp[1] === 0 && Array.isArray(d.drops) && d.drops.length === 0 && d.dropBonus === undefined)) {
    throw new Error(`training dummy ${dummy} pays something: xp ${d.xp}, gp ${JSON.stringify(d.gp)}, ${(d.drops || []).length} drops`);
  }
  if (d.boss || d.champion || d.called === true || d.phases) throw new Error(`training dummy ${dummy} carries a boss's rules`);
  if (!(whole(d.hp) && d.hp >= 100)) throw new Error(`training dummy ${dummy} hp ${d.hp}: the most one blow on it can teach must stand well over any blow`);
  const skills = [...T.skills];
  if (!skills.length || !skills.every((k) => ID.test(k))) throw new Error('training: no skills, or a bad skill id');
  /* THE FIXED RATE (Tyler 2026-11-14): one whole number of skill XP an hour for every skill, and the Level a hero trains from */
  if (!(whole(R.xpPerHour) && R.xpPerHour >= 1 && R.xpPerHour <= 1000000)) throw new Error(`training: xpPerHour ${R.xpPerHour} is not 1..1000000`);
  if (!(whole(R.minLevel) && R.minLevel >= 1 && R.minLevel <= 200)) throw new Error(`training: minLevel ${R.minLevel} is not 1..200`);
  if ('xpPermille' in R) throw new Error('training: a per-skill XP share is back (the pay is the time, Tyler 2026-11-14)');
  /* EACH SKILL'S RATE (the designer, lane/d-skill-dials 2026-12-10: Defense 15%): a whole permille of the rate, 1..1000, for every skill the
     rules list and no other, and a whole XP an hour, plain and on an item (the server's hr_training_grounds.xp_per_hour; the engine's trainingXpPerHour) */
  const PM = T.ratePm || {};
  if (JSON.stringify(Object.keys(PM).sort()) !== JSON.stringify([...skills].sort())) throw new Error(`training: the skills' rates name ${Object.keys(PM).join(',')}, the rules ${skills.join(',')}`);
  const skillRate = (k) => { const pm = PM[k]; if (!(whole(pm) && pm >= 1 && pm <= 1000) || !whole(R.xpPerHour * pm / 1000)) throw new Error(`training: ${k}'s rate ${pm} permille is not 1..1000 of a whole XP an hour`); return R.xpPerHour * pm / 1000; };
  if (!(whole(R.hpFloorPm) && R.hpFloorPm >= 1 && R.hpFloorPm < 1000)) throw new Error(`training: hpFloorPm ${R.hpFloorPm} is not 1..999`);
  if (!(whole(R.feeBase) && R.feeBase >= 0 && whole(R.feePerLevel) && R.feePerLevel >= 0 && R.feeBase + R.feePerLevel > 0)) throw new Error('training: the fee is not whole gold, or is nothing');
  /* NO LONGEST SESSION (Tyler 2026-12-21): null, or a whole number of hours inside a session's hours limit */
  if (!(R.maxHours === null || (whole(R.maxHours) && R.maxHours >= 1 && R.maxHours <= S.sessionLimits.hours.max))) throw new Error(`training: maxHours ${R.maxHours} is neither null nor 1..${S.sessionLimits.hours.max} (a session's hours limit)`);
  if (R.hourMs !== 3600000) throw new Error('training: an hour is 3600000 ms');
  if (!(whole(R.stopHoursMax) && R.stopHoursMax >= 1 && R.stopHoursMax <= 720)) throw new Error(`training: stopHoursMax ${R.stopHoursMax} is not 1..720`);
  const home = T.homes.findIndex((h) => h.id === R.houseTier);
  if (home < 1) throw new Error(`training: houseTier ${R.houseTier} is no property tier past the first`);
  const places = Object.keys(T.places).sort();
  if (!places.includes('yard') || !places.includes('house') || !T.places.yard.fee || T.places.house.fee) throw new Error('training: the yard charges by the hour and the house does not');
  const rows = [];
  for (const place of places) {
    for (const skill of skills) {
      const id = trainingHuntId(place, skill);
      const g = S.grounds[id];
      const h = S.hunts.find((x) => x.id === id);
      const gr = groundRowsOut.find((x) => x.hunt === id);
      if (!g || !h || !gr) throw new Error(`training: ${place} ${skill} has no ground or hunt ${id}`);
      if (!g.train || g.train.place !== place || g.train.skill !== skill || !h.train || h.train.place !== place || h.train.skill !== skill) throw new Error(`training ground ${id} does not name ${place} ${skill}`);
      const mons = g.pockets.flatMap((p) => (p.pack || []).concat(p.spawns, p.adds || [])).map((x) => x.monster);
      if (gr.seats !== 1 || g.pockets.length !== 1 || gr.spawns !== 1 || mons.some((m) => m !== dummy)) throw new Error(`training ground ${id} is not one seat, one pocket and the dummy alone`);
      rows.push({ hunt: id, place, skill, ord: skills.indexOf(skill), fee: T.places[place].fee === true, xpPerHour: skillRate(skill) });
    }
  }
  for (const g of Object.values(S.grounds)) {
    const mons = g.pockets.flatMap((p) => (p.pack || []).concat(p.spawns, p.adds || [])).map((x) => x.monster);
    if (!g.train && mons.includes(dummy)) throw new Error(`ground ${g.id} fields the training dummy`);
    if (g.train && !rows.some((r) => r.hunt === g.hunt)) throw new Error(`ground ${g.id} trains and is no training row`);
  }
  /* THE TRAINING ITEMS (TRAINING_GEAR): an item's rate over the plain one, a whole XP an hour; every item a catalogue row of its own skill and
     size; a gold row tradable at its price / bidShare (the shop's bid, at most half its price: buying to sell back never pays); a bound row
     untradeable (bop) and worth nothing, with no gold door */
  const GR = T.gear;
  if (!(whole(GR.boostPermille) && GR.boostPermille > 1000 && GR.boostPermille <= 10000)) throw new Error(`training: boostPermille ${GR.boostPermille} is not 1001..10000`);
  if (!whole(R.xpPerHour * GR.boostPermille / 1000)) throw new Error('training: the item\'s rate is not a whole XP an hour');
  for (const r of rows) if (!whole(r.xpPerHour * GR.boostPermille / 1000)) throw new Error(`training: ${r.hunt}'s item rate is not a whole XP an hour`);
  if (!(whole(GR.buyPerDay) && GR.buyPerDay >= 1 && GR.buyPerDay <= 100)) throw new Error(`training: buyPerDay ${GR.buyPerDay} is not 1..100`);
  if (!(whole(GR.bidShare) && GR.bidShare >= 2)) throw new Error(`training: bidShare ${GR.bidShare} would let the shop bid over half the price`);
  const gear = [];
  for (const g of T.gearItems) {
    const it = S.items[g.id];
    if (!ID.test(g.id) || !it || it.type !== 'training' || !it.training || it.training.skill !== g.skill || it.training.hours !== g.hours) throw new Error(`training item ${g.id} is not its own catalogue row`);
    if (!skills.includes(g.skill)) throw new Error(`training item ${g.id} trains ${g.skill}, which no ground trains`);
    if (!(whole(g.hours) && g.hours >= 1 && g.hours <= 48)) throw new Error(`training item ${g.id}: ${g.hours} hours is not 1..48`);
    if (g.bound) {
      if (it.bop !== true || Number(it.v) !== 0 || g.gold !== null) throw new Error(`training item ${g.id} is bound but tradable, worth something, or sold for gold`);
    } else {
      /* its book is its price / bidShare in whole gold (the price is hours of wage, lane/prices-wage-hours): the market's ceiling, bidShare x book, never
         passes the Arms Master's own price */
      if (it.bop || !(whole(g.gold) && g.gold >= 1 && g.gold <= 1000000000) || it.v !== Math.floor(g.gold / GR.bidShare)) throw new Error(`training item ${g.id}: a gold row must trade at its price ${g.gold} / ${GR.bidShare}, whole`);
    }
    gear.push({ id: g.id, skill: g.skill, ms: g.hours * R.hourMs, bound: g.bound, price: g.gold });
  }
  for (const s of skills) for (const h of GR.hours) if (!gear.some((g) => g.skill === s && g.ms === h * R.hourMs && !g.bound) || !gear.some((g) => g.skill === s && g.ms === h * R.hourMs && g.bound)) throw new Error(`training: ${s} has no gold and bound item of ${h} hours`);
  return { dummy, rules: { feeBase: R.feeBase, feePerLevel: R.feePerLevel, hpFloorPm: R.hpFloorPm, maxHours: R.maxHours, houseTier: home, houseTierId: R.houseTier,
    xpPerHour: R.xpPerHour, minLevel: R.minLevel, boostPm: GR.boostPermille, buyPerDay: GR.buyPerDay, bidShare: GR.bidShare }, grounds: rows, gear };
}

/** THE BAR'S ACTION IDS (hr_hunt_action_ids, read by hr_hunt_slot_check): [type, id] pairs, sorted. ONE item a slot (Tyler 2026-10-21):
    every crafted and store food and drink; an attack item is an ammo some weapon can shoot (runes fuel spells only, Tyler 2026-10-23;
    a whetstone is no one's shot, Andy a41). tests/hunt-core/conditions.mjs sql-rows derives the same list its own way and pins the block. */
export function actionIdRows() {
  const ids = [];
  for (const k of Object.keys(ATTACK_KINDS)) ids.push(['attack_with_item', k]);
  for (const r of Object.values(CONSUMABLES)) ids.push(['consume', r.id]);
  for (const x of Object.values(SUPPLIES)) if (attackItem(x.id)) ids.push(['attack_with_item', x.id]);
  return ids.sort((a, b) => (a[0] + ':' + a[1] < b[0] + ':' + b[1] ? -1 : 1));
}

/* the abilities a Talent Tree teaches (src/data/abilities.js `tree`), left out of the pair rule's count */
const TREE_OWN = Object.values(ABILITIES).filter((a) => a.tree).map((a) => a.id).sort();
const treeOwn = (at) => (TREE_OWN.length ? ` and ${at}.ability_id <> all (array[${TREE_OWN.map(sq).join(', ')}]::text[])` : '');

export function render(...a) { return guardLists(renderRaw(...a), OUT_NAME); }
function renderRaw(src) {
  const r = catalogueRows(src);
  const digest = createHash('sha256').update(JSON.stringify(r)).digest('hex');
  const actionIds = actionIdRows();
  const actionValues = actionIds.map(([t, i]) => `  (${sq(t)}, ${sq(i)})`).join(',\n');
  const supplyValues = r.supplies.map((s) => `  (${sq(s.id)}, ${sq(s.kind)}, ${s.essential}, ${s.heals}, ${s.bt ? sq(s.bt) : 'null'})`).join(',\n');
  const basicValues = r.basics.map((b) => `  (${sq(b.id)}, ${sq(b.kind)}, ${sq(b.partner)}, ${b.heals}, ${b.mana}, ${b.price}, ${b.sheaf})`).join(',\n');
  const coverValues = r.cover.map((c) => `  (${sq(c.id)}, ${c.unit})`).join(',\n');
  const eventList = r.eventTypes.map(sq).join(', ');
  const boundValues = r.killBounds.map((b) => `  (${sq(b.id)}, ${b.gold}, ${b.xp}, ${sq(JSON.stringify(b.drops))}::jsonb)`).join(',\n');
  const laneValues = r.lanes.map((x) => `  (${sq(x.l)}, ${x.ms}, true)`).join(',\n');
  const optionValues = r.setOptions.map((x) => `  (${sq(x.k)}, ${sq(x.kind)}, ${x.limit ? sq(x.limit) : 'null'}, `
    + `${x.values ? `array[${x.values.map(sq).join(', ')}]::text[]` : 'null'}, ${x.dflt === null ? 'null' : sq(JSON.stringify(x.dflt)) + '::jsonb'})`).join(',\n');
  const targetValues = r.targets.map((x) => `  (${sq(x.m)})`).join(',\n');
  const resumeList = r.resumable.map(sq).join(', ');
  const abilityValues = r.abilities.map((a) => `  (${sq(a.id)}, array[${a.disciplines.map(sq).join(', ')}]::text[], ${sq(a.lane)}, ${a.cd}, `
    + `${a.mana}, ${a.rune ? sq(a.rune) : 'null'}, ${a.ammo}, ${a.active}, ${a.ord}, ${a.takes ? sq(a.takes) : 'null'}, ${a.pair ? sq(a.pair) : 'null'})`).join(',\n');
  const groundValues = r.grounds.map((g) => `  (${sq(g.hunt)}, ${sq(g.ground)}, ${g.pockets}, ${g.spawns}, ${g.respawn}, ${g.seats}, '{${g.dmax.join(',')}}'::int[], ${g.ends === null ? 'null' : g.ends})`).join(',\n');
  const weaponValues = r.weapons.map((w) => `  (${sq(w.id)}, ${sq(w.t)})`).join(',\n');
  const weaponRoleValues = r.weaponRoles.map((w) => `  (${sq(w.t)}, array[${w.roles.map(sq).join(', ')}]::text[], ${sq(w.d)}, ${w.arm === null ? 'null' : sq(w.arm)})`).join(',\n');
  const shieldValues = r.shields.map((id) => `  (${sq(id)})`).join(',\n');
  const groundSpawnValues = r.groundSpawns.map((s) => `  (${sq(s.hunt)}, ${sq(s.monster)}, ${s.n})`).join(',\n');
  const travelValues = r.travel.map((t) => `  (${sq(t.id)}, ${t.s}, ${t.training})`).join(',\n');
  const limValues = Object.entries(r.lim).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `  (${sq(k)}, ${v})`).join(',\n');
  const endValues = r.ends.map((e) => `  (${sq(e.r)}, ${e.i}, ${e.resumes})`).join(',\n');
  const resumableValues = r.resumable.map((k) => `  (${sq(k)})`).join(',\n');
  const endList = r.ends.map((e) => sq(e.r)).join(', ');
  const vendorValues = r.vendor.map((v) => `  (${sq(v.id)}, ${v.unit})`).join(',\n');
  const trainValues = r.training.grounds.map((t) => `  (${sq(t.hunt)}, ${sq(t.place)}, ${sq(t.skill)}, ${t.ord}, ${t.fee}, ${t.xpPerHour})`).join(',\n');
  const gearValues = r.training.gear.map((g) => `  (${sq(g.id)}, ${sq(g.skill)}, ${g.ms}, ${g.bound}, ${g.price === null ? 'null' : g.price})`).join(',\n');
  const trainRule = r.training.rules;
  const callValues = r.bossCalls.map((c) => `  (${sq(c.id)}, ${sq(c.hunt)}, ${sq(c.from)}, ${sq(c.monster)}, ${c.limitMs}, ${c.fightFee}, ${c.fightStaminaMs}, ${c.maxFights}, ${sq(JSON.stringify(c.drops))}::jsonb, ${c.level}, ${sq(c.bossId)}, ${c.wins})`).join(',\n');
  const hallValues = r.bossHalls.map((h) => `  (${sq(h.id)}, ${sq(h.hunt)}, ${sq(h.monster)}, ${sq(h.key)}, ${h.limitMs})`).join(',\n');
  const nLim = Object.keys(r.lim).length;
  const CATALOGUE = ['hr_hunt_supplies', 'hr_hunt_travel', 'hr_hunt_limits', 'hr_hunt_end_reasons', 'hr_hunt_vendor_value',
    'hr_hunt_target_modes', 'hr_hunt_resumable_kinds', 'hr_hunt_basic_supplies', 'hr_hunt_cover_items', 'hr_hunt_lanes',
    'hr_hunt_set_options', 'hr_hunt_kill_bounds', 'hr_hunt_abilities', 'hr_hunt_grounds', 'hr_hunt_ground_spawns',
    'hr_hunt_world_shape', 'hr_premium_login_reward', 'hr_hunt_roster', 'hr_hunt_weapons', 'hr_hunt_weapon_roles', 'hr_hunt_roles', 'hr_hunt_shields', 'hr_boss_calls',
    'hr_training_rules', 'hr_training_grounds', 'hr_boss_halls', 'hr_training_gear'];
  const tableList = CATALOGUE.map(sq).join(', ');
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE HUNT SESSION CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-hunt-sessions.mjs from src/data/supplies.js,
--   src/data/rule-subjects.js, src/data/hunt-sessions.js, src/data/hunts.js,
--   src/data/monsters.js, src/data/consumables.js, src/data/abilities.js,
--   src/data/hunt-grounds.js, src/data/hunt-tuning.js, src/data/party.js,
--   src/data/premium.js, src/core/hunt/world-state.js and the vendor price
--   (hr-accrue/catalogue.js). Any hand edit FAILS \`node tools/gen-hunt-sessions.mjs --check\`.
--
--   digest: ${digest}
--   ${r.supplies.length} supplies, ${r.travel.length} hunts (named + training), ${nLim} limits, ${r.ends.length} end reasons,
--   ${r.vendor.length} vendor values, ${r.basics.length} store supplies paid per use, ${r.targets.length} target modes,
--   ${r.lanes.length} lanes, ${r.abilities.length} abilities, ${r.setOptions.length} action-set options, ${r.grounds.length} hunt grounds
--
-- NEW IN THIS FILE (iron-fs-server, 2026-12-23; the player's own training limits). It carries 1686-train-no-limit-hunt-sessions-catalogue
--   (STAGED) whole, and 1641's early Levels and max_hours null (no longest session) with it. END_ORDER's gold_reserve, right after gold_out, and
--   target_level, right before hours, join hr_hunt_end_reasons and hunt_sessions.end_reason's CHECK, and training_stop_hours_max joins
--   hr_hunt_limits (src/data/training.js stopHoursMax). No other row moves. ORDER: the sequence in its name, right before
--   1709-training-limits.sql, which writes the two ends. EDGE: either.
-- NEW IN THIS FILE (claude/project-thread-b3aj5x, 2026-12-23; owner 2026-12-23: "no weapons share skills anymore"). It carries
--   1793-tool-fittings-hunt-sessions-catalogue (STAGED) whole but for the bar's vocabulary and the shape. hr_hunt_abilities loses Mend, gains
--   the fifteen moves that took over from one several weapon types shared, and gains \`takes\`, the shared move each took over from (read by
--   hr_hunt_move_of, 1933-weapon-abilities-bar.sql). The crossbow holds a list of its own (hr_hunt_weapon_roles.discipline). The world
--   shape moves with the engine's. No ground, spawn, kill bound, bid, limit or end reason moves. ORDER: the sequence in its name, before
--   1932-weapon-abilities-rune-spells (its self-check compares the two) and 1933. EDGE: before the engine that carries the same src.
-- NEW IN THIS FILE (claude/project-thread-b3aj5x, 2026-12-23; owner 2026-12-23, batch two). It carries 1931-weapon-abilities-hunt-sessions-catalogue
--   (STAGED) whole but for the bar's vocabulary and the shape: hr_hunt_abilities gains the Bow's Barbed Arrow, Arrowfall, Rime Volley and Slip Away
--   and the Wand's Ember Dart, Hailfall, Ember Bed and Hush, the Sword's Press On, Rimed Edge, Half Moon and Measured Guard and the Axes'
--   Butcher's Cut, Windrow and Red Wager, each unlocked by a Level of its own skill and naming its early half in
--   the new column \`pair\` (read by hr_hunt_move_of, 1952), and hr_hunt_action_ids their ids. The world
--   shape moves with the engine's (eight statuses). No ground, spawn, kill bound, bid, limit or end reason moves. ORDER: the sequence in its name,
--   before 2623-late-abilities-rune-spells (its self-check compares the two) and 2624. EDGE: before the engine that carries the same src.
-- CARRIED FROM 1200-defense-yard-hunt-sessions-catalogue (lane/d-skill-dials, the game designer, 2026-12-10; Tyler 2026-11-18: +10 Defense for a night in the yard "definitely NOT"
--   intended). It carries 1148-undertow-cut-hunt-sessions-catalogue whole but for two tables. hr_training_grounds gains xp_per_hour, the skill
--   XP an hour of settled time pays on that ground (src/data/training.js TRAINING_RATE_PM: the weapon skills ${r.training.rules.xpPerHour}, Defense 15%,
--   ${r.training.grounds.find((t) => t.skill === 'defense').xpPerHour}). hr_hunt_limits writes its four retired rows no more: flame_regen_max_permille and
--   flame_regen_k (1155-retire-old-flame-regen.sql deleted them with their one reader), skill_base and skill_growth_permille (the old
--   geometric curve, read by nothing since 1069). No ground, spawn, kill bound, bid, end reason or world shape moves. ORDER: the sequence in its name,
--   right before 1201-defense-yard-rate.sql (the bodies that read the column). EDGE: none of its own (the engine reads none of these rows), either side of the deploy, which goes before 1201 (its note).
-- CARRIED FROM 1148-undertow-cut-hunt-sessions-catalogue (lane/undertow-road, the game designer with systems, 2026-12-05; docs/design/redesign/23-spell-audit.md section 4: Undertow cut
--   into the alone rule). It carries 1138-plot-sale-hunt-sessions-catalogue (APPLIED) whole. Only hr_hunt_abilities moves: undertow leaves, so a
--   slot naming it is refused bad_action (hr_hunt_slot_check) and a stored bar reads without it. No ground, spawn, kill bound, limit, bid, end
--   reason or world shape moves. ORDER: the sequence in its name, before 1149-undertow-cut-rune-spells (its self-check compares hr_hunt_abilities'
--   rune rows) and 1150-undertow-cut. EDGE: the hr-accrue carrying the same src/core and src/data right after 1150.
-- CARRIED FROM 1138-plot-sale-hunt-sessions-catalogue (lane/early-prices-farm, the game designer, 2026-12-05; the pre-EA Security review part B, B-3; 12-targets 25.2). It carries
--   1069-gear-phase-b-hunt-sessions-catalogue (APPLIED) whole. Only hr_hunt_vendor_value moves (and hr_hunt_cover_items where a bid reached 0): a
--   crop sells for at most its seed's shop price over the most goods one seed grows (src/core/farm.js plotSaleBounds: a vine's every harvest x
--   the roll's top plus the perk stack's most x a try's set), so the best roll on the best-perked plot sells for at most its seed and no plot mints
--   NPC gold; a pressed drink counts its crop at that price, not at the Pull job's work. No ground, spawn, kill bound, limit, end reason or world
--   shape moves. ORDER: the sequence in its name. EDGE: the hr-accrue carrying the same catalogue.js right after the apply (the Sell tab's price).
-- FOLDED IN (lane/qa11-br1, systems-engineer, 2026-12-03; 12-targets 15.2 BR-1): END_ORDER's fell_back, right after died, in hr_hunt_end_reasons
--   and hunt_sessions.end_reason's CHECK. 1117-boss-room-risk.sql, after this file, proves the end.
-- FOLDED IN (lane/no-kills, systems-engineer, 2026-11-29; the game designer's B-08): END_ORDER's no_kills, right after no_fight, in
--   hr_hunt_end_reasons and hunt_sessions.end_reason's CHECK; its span in hr_hunt_limits.no_kill_min (src/data/hunt-sessions.js NO_KILL_END_MIN);
--   hr_hunt_world_shape moves (the world's killAt, src/core/hunt/pull-cycle.js PERSISTED). 1096-no-kills.sql, after this file, proves the end.
-- NEW IN THIS FILE (lane/r8-hunting-day, backend-architect, 2026-11-22; Tyler 2026-11-22: "10 without premium 12 with"). It carries
--   1054-danger-scale-hunt-sessions-catalogue (STAGED) whole. Only hr_hunt_limits' stamina_free_min moves, 480 -> 600 (src/data/hunt-sessions.js
--   STAMINA_MAX_MS.free: the free hunting day is 10 h; stamina_premium_min stays 720). hr_stamina_cap and hr_stamina_of read the row, so the pool
--   rests to 10 h and a full one hunts 10 h. No ground, spawn, kill bound, bid, end reason or world shape moves. ORDER: the sequence in its name,
--   after 1056 and before 1058-hunting-blocks.sql (its self-check hunts the 10 h day). EDGE: none (the engine reads the pool and its cap from
--   the server, never STAMINA_MAX_MS; hunt-sessions.js is in the hr-accrue payload, so its bytes move: deploy either side of the apply).
--   FOLDED IN (lane/moves-wave-3, systems-engineer, 2026-11-23, while this file was STAGED; docs/design/redesign/23-spell-audit.md wave 3):
--   hr_hunt_abilities loses quarry_blow and gains stagger (the club's Earth rune strike, its rework), parry (the sword's) and gash (the axes'
--   Rupture rune ring). No default bar names any of them. 1069-wave3-moves-rune-spells.generated.sql, after this file, carries their runes.
--   FOLDED IN (lane/b-bag-cap, backend-architect, 2026-11-29, while this file was STAGED; audit pass 2 B-05, 10-premium.md section 4: "a full
--   bag can end a hunt"): END_ORDER's bag_full (a hunt's loot takes the bag's last space or finds none: an automatic end, it resumes) joins
--   hr_hunt_end_reasons and hunt_sessions.end_reason's CHECK, after gold_out. Read by 1094-bag-full-ends-hunt.sql (the settle's proof).
--   FOLDED IN (lane/charge-sheaf, systems-engineer, 2026-11-30, while this file was STAGED; the designer's ruling "a store charge sells a
--   sheaf of 2", CONFLICTS 2026-11-29 lane/lone-ranged): hr_hunt_basic_supplies gains \`sheaf\` (the uses one buy gives: supply-basics.js
--   CHARGE_SHEAF on every arrow, bolt and rune row, 1 on a meal or a drink; CHECK 1..${SHEAF_MAX}). No price moves. Read only by
--   1097-charge-sheaf.sql (the member read and the bill's carry proof); before that file applies nothing reads it and every buy is one use.
-- CARRIED FROM 1054-danger-scale-hunt-sessions-catalogue (lane/v1-climb wave 1, backend-architect, 2026-11-22; 02 package 3, 05 stage 6 wave 1: the Danger scale on the server). It carries
--   1028-spell-rule-hunt-sessions-catalogue (STAGED) whole. Only hr_hunt_world_shape moves: the world carries the scale's six fields (risk, danger, climb,
--   clean, low, cool) and every pack its down count (src/core/hunt/danger.js PERSISTED). No ground, spawn, kill bound, limit, bid or end reason moves (the
--   scale's own bounds are 1055's catalogue and 1056's). ORDER: the sequence in its name, before 1055 and 1056. EDGE: the hr-accrue carrying this lane's
--   src/core right after this apply (until both land every settle holds world_shape_pending: nothing proposed, refused or counted).
--   FOLDED IN (lane/r2-danger-falls, backend-architect, 2026-11-22, while this file was STAGED): the world also carries lowHero and lowBy (the seat
--   and the monster a fall back names, danger.js PERSISTED), and hr_hunt_limits gains report_falls_max (hunt-report.js HUNT_REPORT.fallsMax: the
--   Danger scale's falls one hunt report keeps, read by 1057-danger-falls.sql). The EDGE rule is unchanged: the hr-accrue deployed right after
--   this apply carries R2's src/core too (one engine, one shape).
-- CARRIED FROM 1028-spell-rule-hunt-sessions-catalogue (lane/c-spell-rule, systems-engineer, 2026-11-21; balance program L17, Tyler's spell calls of 2026-11-21: 21-5 every cast a share of
--   its caster's blow, 21-6 the bar budget, 32-2 Cleave merges into Turning Cut, 32-3 the axes lose Power Strike, 32-5 the hammer's Earth rune strike).
--   It carries 1021-tohit-ratio-hunt-sessions-catalogue (STAGED) whole. Only hr_hunt_abilities moves: cleave leaves, quarry_blow (the club's, an Earth rune
--   spell, offense, 8 s, 10 mana) joins, and power_strike's disciplines lose dual_axe. A cast's numbers are the engine's (no column carries them), so the
--   spell rule itself is the hr-accrue's. No ground, spawn, kill bound, limit, bid, end reason or world shape moves. ORDER: the sequence in its name,
--   after 1027-spell-rule-default-bar.sql (no default slot may name Cleave when it leaves). EDGE: the hr-accrue carrying this lane's src/core and
--   src/data right after this file and 1029 (an old engine casts Cleave from a stored slot the server no longer projects; a new one before this file
--   would cast Quarry Blow from no slot the server accepts: harmless either way, and no world restarts).
-- CARRIED FROM 1021-tohit-ratio-hunt-sessions-catalogue (lane/c-tohit-ratio, systems-engineer, 2026-11-20; balance program L15, Tyler ruled 21-1 and 21-2: to-hit as a ratio of two
--   ratings). It carries 1012-approved-rows-hunt-sessions-catalogue (STAGED) whole. Only hr_boss_calls' called Chief Coppercap drop rows move: a called
--   boss drops his ground rows at the field rates, and on the to-hit ratio the Warrens' reference group kills the field Chief a little slower, so his
--   three Willow pieces and his Verdigris Cake go 11,000 -> 11,400 ppm and the Cauldron 1,430 -> 1,530 ppm (src/data/monsters.js; drop-tables.mjs read
--   them every 20.2 h and 155.4 h a hero, past the Rare band's 20 and the Trophy band's 150). No kill bound, limit, ground, end reason or world shape
--   moves. ORDER: the sequence in its name. EDGE: the hr-accrue carrying this lane's src/data, either side of the apply.
-- CARRIED FROM 1012-approved-rows-hunt-sessions-catalogue (lane/c-approved-rows, backend-architect, 2026-11-20; Tyler 2026-11-20, balance call 22-8: Call out costs stamina only, no
--   gold). It carries 1001-xp-a-kill-hunt-sessions-catalogue (APPLIED 2026-11-20) whole. hr_boss_calls.fight_fee is 0 on both calls (was 50 and 100)
--   and hr_boss_calls_fight_ck admits 0 (a call is never a roll bought with gold; the generator refuses a fee in the data). Every reader (hr_boss_call_quote, hr_boss_call, the settle's
--   next fight) already prices a fight as fight_fee x the live dial's permille, so a fight charges 0 gold and the gold_out end never fires. No other
--   row, bound, limit, end reason or world shape moves. ORDER: the sequence in its name. EDGE: none (no engine or edge file reads the fee).
-- CARRIED FROM 1001-xp-a-kill-hunt-sessions-catalogue (lane/d-142-rulings, game-designer, 2026-11-19; the pace held by XP a kill): balance-sheet.js STAT_FORMULA xp a and min
--   x0.88, so every formula row pays 12% less Level XP and its kill bound falls with it. No coin, HP or blow moves. Deploy the hr-accrue carrying
--   the new rows BEFORE this applies.
-- CARRIED (lane/d-harder-monsters, systems-engineer, 2026-11-19; Tyler 2026-11-19: "raise HP and damage done by all monsters in the game
-- slightly"). It carries 2027-05-28-cellar-outgrown-hunt-sessions-catalogue (STAGED on set/v0.2.142, applied first) whole. hr_hunt_kill_bounds moves: every
-- formula monster's HP is x1.1 (src/data/balance-sheet.js STAT_FORMULA) and its XP a point x0.96, so its coin and XP bound a kill rise with it (the Mill
-- Cellar's Slime XP falls 35 -> 33, its fit 1.22). hr_boss_calls' called Chief carries the field Chief's Cauldron at its new rate. No ground, spawn,
-- limit, bid, end reason or world shape moves. ORDER: after this lane's items file. EDGE: hr-accrue with this lane's src/data right after its five files.
--
-- CARRIED FROM 2027-05-28-cellar-outgrown-hunt-sessions-catalogue (lane/d-first-day-path, systems-engineer, 2026-11-19; the board's 2026-11-19 complete balance look, change 1: three of seven
-- first heroes sat in the Mill Cellar 6 to 12 hours past it). It carries 2027-05-25-tank-runes-hunt-sessions-catalogue (STAGED on set/v0.2.142)
-- whole. END_ORDER's outgrown (the hero's Level stands at its ground's endsAtLevel; an automatic end, it resumes) joins hr_hunt_end_reasons and
-- hunt_sessions.end_reason's CHECK, and hr_hunt_grounds gains ends_at_level (hunt-grounds.js endsAtLevel: the Mill Cellar's 5, null elsewhere).
-- No spawn, kill bound, limit or world shape moves. ORDER: after 2027-05-25-tank-runes-rune-spells.generated.sql, right before
-- 2027-05-28-cellar-outgrown.sql, which reads both. EDGE: either side of
-- the hr-accrue that proposes the end (an engine without it proposes none; one with it before this file is refused bad_end until it applies).
--
-- CARRIED FROM 2027-05-25-tank-runes-hunt-sessions-catalogue (lane/b-tank-runes, systems-engineer, 2026-11-19; Tyler 2026-11-19: "tanks should have rune spells that are tank spells", "Tank
-- spells should be party only I think"). It carries 2027-05-22-cookbook-cut-hunt-sessions-catalogue (APPLIED with v0.2.141) whole. hr_hunt_abilities gains
-- frost_slam (Ice, a ring that strikes and chills) and shelter (Earth, a shell on every hero near the tank), both the shield discipline's, so a tank's bar slot
-- naming either is accepted (hr_hunt_slot_check) and projected. Party only is the engine's rule (abilities.js party: true); no column carries it, as none
-- carries Undertow's alone: true. A unit now carries who cast its shell (shieldBy, src/core/hunt/abilities.js PERSISTED: a recast refunds only the caster's
-- own), so hr_hunt_world_shape MOVES (its shape and fields). No ground, spawn, kill bound, limit, bid or end reason moves. ORDER: after
-- every set/v0.2.142 file, the last 2027-05-25-volley-default-bar.sql (it replaces hr_hunt_role_rules alone, which this file never writes), right before 2027-05-25-tank-runes-rune-spells.generated.sql (its
-- self-check compares hr_hunt_abilities' rune rows). EDGE: THE SHAPE MOVES, so the hr-accrue carrying the same src/core deploys AT ONCE after this file
-- (2026-12-11-hunt-deploy-no-forfeit holds the settles across the gap; each running hunt's world restarts once).
--
-- CARRIED FROM 2027-05-22-cookbook-cut-hunt-sessions-catalogue (lane/d-kingsgrate-rivets, systems-engineer, 2026-11-18; the designer: patterns teach worn
-- recipes per hero, so the scroll-gated cookbook recipes, their scrolls and their feasts are cut). It carries 2027-05-12-catacomb-gold-platinum (STAGED) whole.
-- Only hr_hunt_vendor_value moves: the cut scrolls and feasts leave it. ORDER: before the items file that cuts them.
--
-- CARRIED FROM 2027-05-12-catacomb-gold-platinum-hunt-sessions-catalogue (lane/d-catacomb-gold-platinum, systems-engineer, 2026-11-18; Tyler 2026-11-16: the descent's keys by Bronze / Silver / Gold /
-- Platinum). It carries 2027-05-09-jewelry-sample-hunt-sessions-catalogue (applied with v0.2.140) whole. Only hr_hunt_vendor_value moves: the twelve
-- Gold and Platinum Catacomb pieces (src/data/catacomb-armor.js CATACOMB_ARMOR_NOW: all four metals) get their bids. No ground, spawn, kill bound,
-- limit, end reason or world shape moves. ORDER: after 2027-05-12-catacomb-gold-platinum-items-catalogue.generated.sql (the pieces in hr_items).
-- EDGE: no hunt drops a Catacomb piece (only the Hearth Chest pays one), so this file goes either side of the hr-accrue deploy; that deploy (the
-- bundle moves: its ITEMS gain the twelve) precedes this lane's chest catalogue, the file that lets a hero hold one.
--
-- CARRIED FROM 2027-05-09-jewelry-sample-hunt-sessions-catalogue (lane/d-jewelry-sample, systems-engineer, 2026-11-18; itemization plan phase 2; Tyler
-- 2026-11-18: the two dropped Wickstead jewels become crafted). It carries 2027-05-08-catacombs-hunt-sessions-catalogue (STAGED on set/v0.2.140) whole. Only kill bounds' drop sets and vendor values
-- move: the Warrens' Goblin Digger gains the Seam Jasper (a Rare, tier 3's jewel gem), the Turncoat loses the Wolfbone Necklace and the Fang Studs (Smithing
-- makes both now), and the new crafted rows get their bids. No ground, spawn, gold or XP bound, limit, end reason or world shape moves. ORDER: after
-- 2027-05-09-jewelry-sample-items-catalogue.generated.sql (its self-check wants every dropped item in hr_items). EDGE: this file BEFORE the hr-accrue
-- deploy that ships the Seam Jasper row (an engine crediting it against the old bounds is refused value_over).
--
-- CARRIED FROM 2027-05-08-catacombs-hunt-sessions-catalogue (lane/c-catacombs, backend-architect, 2026-11-18; Tyler 2026-11-16: the Unmarked Catacombs' descent). It carries
-- 2027-05-06-sewer-from-five-hunt-sessions-catalogue (applied with v0.2.139) whole. THE DESCENT'S TWO WINGS (src/data/tower.js CATACOMB_WINGS, run grounds on the
-- Tower's engine): their grounds in hr_hunt_grounds, their placeholder spawn rows (the engine fields each room from the wing's roster) in
-- hr_hunt_ground_spawns and their hunts in hr_hunt_travel, served to one verb (hr_catacomb_start, 2027-05-08-catacombs.sql; until it, hr_hunt_admit
-- answers tower_only for them) and left off the roster. THE CATACOMB ARMOR that ships now (src/data/catacomb-armor.js, Bronze and Silver: 12 pieces)
-- in hr_hunt_vendor_value. No limit, kill bound, end reason or world shape moves. ORDER: after 2027-05-07-open-halls-words-live-events-catalogue.generated.sql and
-- 2027-05-08-catacombs-items-catalogue.generated.sql (the pieces in hr_items); before 2027-05-08-catacombs-session-modes-catalogue.generated.sql.
-- EDGE: either side of the hr-accrue deploy (no client can open a wing while unmarked_catacombs is off).
--
-- CARRIED FROM 2027-05-06-drop-homes- and 2027-05-06-sewer-from-five-hunt-sessions-catalogue (both applied with v0.2.139), whole. Drop homes (lane/d-drop-homes, game-designer, 2026-11-18; Tyler 2026-11-18, answering the itemization audit: armor, weapons and shields drop at every
-- tier, a bench makes none). It carries 2027-05-05-entry-gates-hunt-sessions-catalogue (applied 2026-11-18 with v0.2.138) whole. Only kill bounds' drop
-- sets move (hr_hunt_kill_bounds.drops, and the called Chief's quote drops in hr_boss_calls): each weapon family and the shield get a Scarce home at their
-- tier (the Sewer, Wickstead, the Glade, the Warrens' Chief's crew, Hask's Ford, the Pyre Field's Lurchers, Krell's Hold), the Thicket gets the first
-- gloves and belts as Rares, and three same-ground Rares leave (the slimes' spellbook, the Charred Pikemen's and the Grave Guards' shields). No ground,
-- spawn, gold or XP bound, limit, end reason or world shape moves. ORDER: after 2027-05-06-drop-homes-items-catalogue.generated.sql (its self-check
-- wants every dropped item in hr_items). EDGE: this file BEFORE the hr-accrue deploy that ships the new rows (an engine crediting an Ironbound Shield on
-- the Sewer against the old bounds is refused value_over); the old engine meets no refusal here, since every item it credits on a ground is still on it.
--
-- CARRIED FROM 2027-05-05-entry-gates-hunt-sessions-catalogue (lane/c-entry-gates, backend-architect, 2026-11-18; Tyler 2026-11-18: "you have to beat the
-- boss in the hunting ground X times before you can call them out"), whole. It carries 2027-05-02-tower-hunt-sessions-catalogue (applied 2026-11-17 with v0.2.135) whole. hr_boss_calls gains boss_id (the
-- ground boss the call copies, src/data/boss-calls.js \`of\`: his kills on his ground, player_progress ev:kill_monster:<boss_id>, are the count) and wins
-- (each call's own: ${r.bossCalls.map((c) => c.id + ' ' + c.wins).join(', ') || '-'}: the natural wins a hero, and every seat of its party, needs before the call), each NOT NULL behind
-- hr_boss_calls_wins_ck. No other row, bound, limit, end reason or world shape moves. ORDER: after everything applied with v0.2.137
-- (2027-05-04-setup-swap-mid-hunt.sql), then 2027-05-05-entry-gates-tower-catalogue.generated.sql, then 2027-05-05-entry-gates.sql (whose quote reads
-- both columns; until it nothing reads them, so this file alone moves no behaviour). EDGE: either side of the deploy (the engine reads neither column).
--
-- CARRIED FROM 2027-05-02-tower-hunt-sessions-catalogue (lane/c-tower-all, backend-architect, 2026-11-17: the Burning Tower on the v0.2.135 set, ONE
-- forward file regenerated on the assembled branch), whole. It collapses 2027-04-24-tower-climb- and 2027-04-29-tower-weapons-hunt-sessions-catalogue (both STAGED, never applied, now
-- deleted) and carries 2027-05-01-v0135-hunt-sessions-catalogue whole. ORDER: after every v0.2.135 file and 2027-05-02-tower-items-catalogue.generated.sql
-- (the self-check wants the weapons and the bundle in hr_items); before 2027-04-24-tower-climb-session-modes-catalogue.generated.sql. EDGE: either side
-- of the ONE hr-accrue deploy (no world shape, no bound of an open ground moves; no client can open a climb while burning_tower is off).
--
-- THE TOWER'S GROUND (lane/c-tower-climb, backend-architect, 2026-11-15; Tyler 2026-11-14, the Burning Tower; src/data/tower.js): the Tower's ground
-- (${r.grounds.filter((g) => r.towerHunts.includes(g.hunt)).length} row) in hr_hunt_grounds, its ${r.groundSpawns.filter((s) => r.towerHunts.includes(s.hunt)).length} placeholder spawn rows (the engine fields each floor's own room, src/core/hunt/tower.js) in
-- hr_hunt_ground_spawns and its hunt in hr_hunt_travel, served to one verb (hr_tower_start) and left off the roster (no Tower kill is a Bestiary
-- kill); END_ORDER's floor_time (a floor's room ran out of time: it resumes, like boss_time) in hr_hunt_end_reasons and hunt_sessions.end_reason's
-- CHECK. No limit, kill bound or world shape moves. Before
-- 2027-04-24-tower-climb-session-modes-catalogue.generated.sql (which names the Tower's mode and wants its ground served) and
-- 2027-04-24-tower-climb.sql (which proves floor_time and opens the one door). The Tower joins hr_hunts only after that file
-- (2027-05-02-tower-hunts-catalogue.generated.sql), so until it the ordinary door refuses it (hr_hunt_admit -> hr_hunt_gate:
-- unknown_activity), and after it hr_hunt_admit sends it to hr_tower_start.
--
-- THE TOWER'S WEAPONS (lane/a-tower-art-gen, 2026-11-16; lane/d-tower-weapons, src/data/items) in hr_hunt_weapons and hr_hunt_vendor_value, and the
-- Key Warden's bundle bid (lane/c-sweeps-coat-drop, sweeps_coat_bundle 20,000 = its book value: the market's listable rule needs a shop bid). The Tower's
-- ground on the flue's own room (hunt-grounds.js TOWER_GROUNDS map burning_tower) moves no row: hr_hunt_grounds holds its counts.
--
-- CARRIED FROM 2027-05-01-v0135-hunt-sessions-catalogue (set/v0.2.135, 2026-11-17), whole: THE INCOME DIAL (lane/d-supply-prices, designer 2026-11-16; Tyler: "cut income instead"): a ground's dial (balance-sheet.js
-- GROUND_GP_FIT, 0.7 from the Glade up) is x its kills' coin and x what its loot sells for (src/data/loot-sale.js), so hr_hunt_kill_bounds' gold FALLS
-- for every dialed monster and hr_hunt_vendor_value FALLS for every dialed drop; hr_hunt_basic_supplies carries the store runes at Carved 28 and
-- Graven 44 (lane/d-andy-march-feedback, Tyler-approved). No other row, no shape. The bounds only fall: the hr-accrue carrying the same src/data
-- deploys at once after this file (until it lands an old engine's coin can pass the lower bound, so a hunt on a dialed ground is refused
-- kills_over and the next tick retries it; nothing is lost). ORDER: after everything applied with v0.2.134.
--
-- (v0135) TURNING CUT ON EVERY MELEE WEAPON WITHOUT A SHIELD (lane/d-turning-cut-melee, designer 2026-11-16; Tyler, from Andy: "Give it to
-- all melee that doesn't have a shield on"): hr_hunt_abilities' turning_cut row lists club, dual_axe and sword (was sword alone), so
-- hr_hunt_settings_view puts it on a club's, two axes' or bare hands' unedited bar (hr_hunt_role_rules' melee_dps set already names it last) and
-- reads it usable there, as the engine casts it. The tank's shield never gets it. No other row, no shape, no bound. ORDER: after everything applied
-- with v0.2.134; the hr-accrue carrying the same src/data/abilities.js deploys right after it (until then the engine drops the slot a club's bar
-- shows, and before the file the view strikes the slot the new engine casts: both close once the two land).
--
-- (v0135) BOSS CALL DROPS (lane/d-boss-call-drops, designer 2026-11-14; Tyler 2026-11-14: "it should definitely have a chance for an item drop otherwise there is no
-- point"): the two called bosses' hr_hunt_kill_bounds rows carry drops (rat_king_called: the Rat King's table and the Kingstooth; chief_coppercap_called:
-- Chief Coppercap's table and the Cauldron Lid), still gold 0 and xp 0, and hr_hunt_kill_bounds_xp_max_check lets a called row carry drops, never XP or
-- coin. hr_hunt_vendor_value gains the two pieces, hr_hunt_weapons the Kingstooth (76 -> 77), hr_hunt_shields the Cauldron Lid (6 -> 7).
-- No ground, spawn, limit, end reason or world shape moves. ORDER: after 2027-05-01-v0135-items-catalogue.generated.sql (the self-check wants
-- both pieces in hr_items); then 2027-04-24-boss-call-series.sql (hr_boss_call_pays lets a felled window carry the drops) BEFORE the hr-accrue that pays them.
-- (v0135) ALSO (lane/c-boss-call-b, backend-architect, 2026-11-15; Tyler 2026-11-14 "BOSS CALL = option B": a slider of fights, each costing stamina and a small
-- fee, no daily cap): hr_boss_calls carries one fight's price and the slider's top (fight_fee, fight_stamina_ms, max_fights) and loses the one-fight verb's
-- fee and per_day. 2027-04-24-boss-call-series.sql restates every reader of those columns and applies RIGHT AFTER this file; between the two the old quote
-- names a column that is gone, so Call out answers an error and charges nothing. hr_boss_calls also carries its drops column (audit F24): what a win can drop, his table
-- with each row's odds in parts per million, for the ground's page (hr_boss_call_quote hands it over; the settle's bound stays hr_hunt_kill_bounds).
--
-- CARRIED FROM 2027-04-23-training-gear-hunt-sessions-catalogue (APPLIED with v0.2.134; lane/c-training-gear, backend-architect, 2026-11-14; Tyler 2026-11-14: "the same RATE for every skill/level", "training with the
-- weapon should be 2:1", "all training weapons should be the same gold price", "store bought items other than crowns are non tradable"; src/data/training.js):
-- hr_training_rules gains xp_per_hour (${r.training.rules.xpPerHour}, the fixed rate), min_level (${r.training.rules.minLevel}, the Level a hero trains from),
-- boost_pm (${r.training.rules.boostPm}, an item's rate) and buy_per_day (${r.training.rules.buyPerDay}, the Arms Master's clamp an account a UTC day);
-- hr_training_grounds LOSES xp_permille (the pay is the settled time, never a share of a blow); NEW hr_training_gear, the ${r.training.gear.length} training
-- items (a Sword, Bow, Wand and Shield in 12 and 24 hours, each a gold row and the Crowns store's bound copy: item, skill, hours in ms, bound, gold
-- price or null); hr_hunt_vendor_value gains the eight gold rows' bids (1% of the price). No ground, spawn, kill bound, limit, end reason or world shape
-- moves. ORDER: after 2027-04-23-training-gear-items-catalogue.generated.sql (the self-check wants the items in hr_items) and 2027-04-20-boss-hall
-- (carried whole), right before 2027-04-23-training-gear.sql, which restates the bodies that read the dropped share: between the two, a training start
-- or a training settle is refused (the old bodies read xp_permille), so the two apply back to back, then the hr-accrue at once.
--
-- CARRIED FROM 2027-04-20-boss-hall-hunt-sessions-catalogue (lane/b-barrow-integrate, 2026-11-14; from lane/b-barrow-boss-room, the Krell's Hold design's engine piece 5, src/data/boss-halls.js,
-- and lane/d-barrow-data): the keyed halls' table, hr_boss_halls (the room a Hall Key opens, the boss whose kill ends it, the key it spends, its limit),
-- which hr_hunt_admit, hr_boss_hall_enter and the settle's proof of a room's ends read (2027-04-20-boss-hall.sql, which applies right after this file).
-- It is EMPTY: the one hall in the data is Lord Krell's, his pack is staged, and a staged pack is served nowhere; his room, its rows' kill bounds and its
-- drops join the tables above like any ground's the day the pack opens. THE BARROW DATA (lane/d-barrow-data): hr_hunt_vendor_value gains the eight new
-- weapons (559 -> 567) and every tier-7 gear bid moves DOWN from 0.015 to 0.007 of book (loot-bands.js VENDOR_GEAR_RATES tier 7; no tier-7 item has a
-- reachable source today); hr_hunt_weapons gains seven weapons (69 -> 76). No ground, monster, kill bound, spawn, limit, end reason or world shape
-- moves: all five Barrow March grounds are staged and stand in no table here. ORDER: after 2027-04-20-bear-purse-hunt-sessions-catalogue.generated.sql
-- (carried whole) and 2027-04-17-barrow-data-items-catalogue.generated.sql (the self-check wants the weapons in hr_items), right before
-- 2027-04-20-boss-hall.sql; then the hr-accrue carrying the same loot-bands.js. That hr-accrue may land on either side of the hall: none exists to open.
--
-- CARRIED FROM 2027-04-20-bear-purse-hunt-sessions-catalogue (lane/d-no-profit-molds, designer 2026-11-13; Tyler 2026-11-13 NO PROFIT MOLDS): ONE row of
-- hr_hunt_kill_bounds. The Brook Bear's hand-kept purse [13, 40] served the Glade's retired +10% profit floor; it reads the formula's [11, 32], so its coin
-- bound is 32. The hr-accrue carrying the same monsters.js lands FIRST (its bear rolls at most 32, under both bounds).
--
-- CARRIED FROM 2027-04-16-combat-training-hunt-sessions-catalogue (lane/c-combat-training, Tyler 2026-11-08: "a public yard paid by the hour" and "a personal training dummy for houses"; src/data/training.js):
-- the eight training grounds (yard and house, one per trained skill: melee, ranged, magic, defense) in hr_hunt_grounds, hr_hunt_ground_spawns and
-- hr_hunt_travel; the training dummy (yard_dummy) in hr_hunt_kill_bounds, no coin and no drop, its XP bound its health at the hit rate; and the two
-- training tables, hr_training_rules (the hourly fee, the dummy's floor, the longest session, the house dummy's property tier) and hr_training_grounds
-- (each ground's place, skill, fee and XP share). No other row, bound, limit, end reason or world shape moves. ORDER: after
-- 2027-04-15-area-spells-hunt-sessions-catalogue.generated.sql (carried whole) and 2027-04-16-combat-training-hunts-catalogue.generated.sql (the
-- grounds' hunts in hr_hunts), right before 2027-04-16-combat-training.sql. The hr-accrue that plays the grounds may land on either side of it: no
-- player can open one until the verb exists.
--
-- CARRIED FROM 2027-04-15-area-spells-hunt-sessions-catalogue (lane/b-area-set, Tyler 2026-11-08: "start giving some monsters some aoe spells and our heros some more aoe spells"):
-- hr_hunt_abilities gains the four hero area abilities (turning_cut, raking_shot, hoarfrost, spring_tide: the bar's vocabulary, so a slot naming
-- one is accepted); hr_hunt_world_shape MOVES (a monster unit carries its spell cooldowns and its live cast: spellCds, cast); hr_hunt_limits gains
-- spell_windup_min_ms, the least windup a monster's spell may have, which the settle's Defense bound leans on (the self-check below executes it).
-- Postgres reads no spell row: the engine casts them, and the settle bounds what they can pay. No kill bound, spawn, bid, end reason or ground
-- moves. Every row the files before it set is carried (tests/area-spells-server.mjs AS-4 executes the comparison on the replayed chain): one difficulty's kill bounds
-- and Undertow, the death share's death_xp_permille 60 with no death_xp_base, rune supply's runes_out, Phase 0's gear bids and weapons. ORDER: after
-- 2027-04-07-brook-bear-hunt-sessions-catalogue.generated.sql (carried whole) and its hr-accrue, right before
-- 2027-04-15-area-spells-rune-spells.generated.sql (its self-check compares hr_hunt_abilities), THEN the hr-accrue carrying the same src/core AT ONCE:
-- the shape moves, so the old engine refuses every stored world until it deploys, and each running hunt's world restarts once. The client that
-- draws the spells' warning marks goes live with that edge, never after it by more than the push (a spell must not land unwarned).
--
-- CARRIED FROM 2027-04-07-brook-bear-hunt-sessions-catalogue (lane/c-brook-bear, Tyler 2026-11-11: "No, if they want bigger pulls they need to up the difficulty"; the designer's ruling 3):
-- a party's own Normal pull (hunt-grounds.js partyPull) is GONE, so hr_hunt_grounds.spawns of mill_cellar, meadowbrook_thicket, wickstead and
-- mosslight_glade falls to their rows as built (the 2027-02-16 widening comes back out). The Brook Bear stands in the Glade's Vine Hollow as built;
-- the spawn rows count each pocket's whole pack, so they do not move. Nothing else moves (no kill bound, limit, bid, ability or world shape).
-- THE BOUND NARROWS. ORDER: AFTER 2027-04-05-call-out-hunt-sessions-catalogue.generated.sql (carried whole), and AFTER the hr-accrue carrying
-- the same hunt-grounds.js: an old engine still pulls a party's bigger Normal pack, which this bound refuses kills_over (the sixth refusal
-- forfeits). Apply it once no party hunt that began on Normal on those four grounds before the deploy is still running.
--
-- CARRIED FROM 2027-03-27-phase0-tier4 (lane/b-phase0-tier4, designer 2026-11-08: one sale ladder from tier 4 up, src/data/loot-bands.js VENDOR_GEAR_RATES
-- [0.5, 0.5, 0.14, 0.075, 0.033, 0.015]): hr_hunt_vendor_value moves for worn gear of tier 4 and up, every such bid DOWN (tier 4 sold at tier 3's
-- 0.14 of book; tiers 7 and 8 read tier 6's rate), and gains the made Mithril Hatchets and Maple Crossbow, which join hr_hunt_weapons too. This table is
-- the bid Dispatch loot pays, the Shop shows, the Weighhouse floors on and the bench tax reads. Nothing else moves: no kill bound, spawn, limit,
-- ability or shape (no world_shape_pending from this file). ORDER: AFTER 2027-03-26-one-difficulty-hunt-sessions-catalogue.generated.sql (carried
-- whole below; applied before it this file IS that shape move) and AFTER 2027-03-27-phase0-tier4-items-catalogue.generated.sql (the self-check
-- wants both weapons in hr_items), THEN the hr-accrue carrying the same loot-bands.js at once: vendor_sell is priced by the edge.
--
-- CARRIED FROM 2027-03-26-one-difficulty-hunt-sessions-catalogue (lane/b-one-difficulty, Tyler 2026-11-08: "a solo person gets a small exp boost BUT the difficulty should be unchanged"):
-- hr_hunt_world_shape moved (a monster unit carries no yield share: one pack for every group), hr_hunt_kill_bounds moved for the re-tuned
-- monsters, and hr_hunt_abilities gained Undertow. Every row the files before it set is carried: the death share's (death_xp_permille 60, no
-- death_xp_base) and rune supply's runes_out. That file applied AFTER the six APPLIED 2027-03-25 files (the precondition below still asks for
-- 2027-03-25-death-share.sql); its shape move wants the hr-accrue carrying the same src/core AT ONCE (the old engine refuses every stored
-- world until it deploys, and each running hunt's world restarts once).
--
-- CARRIED FROM 2027-03-25-death-share-hunt-sessions-catalogue (APPLIED; lane/c-death-and-slots, Tyler 2026-11-09: "Death needs to be more than 2% I think, and losing a level should be possible"):
-- hr_hunt_limits.death_xp_permille 20 -> 60 (src/data/hunt-sessions.js DEATH_XP_LOSS 0.06), and the death_xp_base row is CUT (one public formula:
-- a share of the TOTAL Level XP, no alternative base). That file moved nothing else and applied AFTER 2027-03-25-death-share.sql (the precondition
-- below refuses a catalogue while a body still reads death_xp_base) and before the hr-accrue carrying DEATH_XP_LOSS 0.06.
--
-- NEW IN THIS FILE (lane/c-rune-ladder, Tyler 2026-11-05: "let start with your calls"): hr_hunt_basic_supplies gains one store rune a
-- family a tier above Plain (src/data/supply-basics.js STORE_RUNE_PRICE), and hr_hunt_vendor_value moves the deeper runes' bids to their new
-- book (src/data/stonecraft.js RUNE_VALUE). Plain does not move and no bar is rewritten. No kill bound, spawn or limit moves and the world's
-- shape is unchanged (no world_shape_pending on either order). The old engine never buys a new row: it casts a slot only on the store row
-- partnering the family's Chalked rune. ORDER: after 2027-03-08-rune-ladder-items-catalogue.generated.sql, before
-- 2027-03-08-rune-ladder-rune-spells.generated.sql and 2027-03-08-rune-ladder-slots.sql; the hr-accrue carrying the same rows deploys at once.
--
-- NEW IN THIS FILE (lane/c-etched-12g, Tyler 2026-11-05: at 10 g Etched read +39% XP for only -429 g/h): every family's Etched store rune costs 12 g, up from 10
-- (STORE_RUNE_PRICE). Nothing else moves; the world's shape is unchanged (no world_shape_pending on either order). ORDER: after 2027-03-08-rune-ladder-hunt-sessions-catalogue.generated.sql
-- (it carries that file), then the hr-accrue carrying the same price deploys at once.
--
-- NEW IN THIS FILE (lane/c-boss-call, Tyler 2026-11-04, src/data/boss-calls.js): the two called rooms in hr_hunt_grounds, hr_hunt_ground_spawns and hr_hunt_travel; their two called rows in
-- hr_hunt_kill_bounds, every bound 0 (a called row pays nothing); END_ORDER's boss_felled and boss_time (hr_hunt_end_reasons, hunt_sessions.end_reason's CHECK); hr_boss_calls. hr_hunt_roster does not
-- move: the Bestiary never counts a called row. The world's shape is unchanged (no world_shape_pending on either order), and nobody can reach a room until 2027-03-12-boss-call.sql. ORDER: after
-- 2027-03-11-etched-12g-hunt-sessions-catalogue.generated.sql (it carries that file) and 2027-03-12-boss-call-hunts-catalogue.generated.sql (every ground hunt is in hr_hunts), right before 2027-03-12-boss-call.sql.
--
-- NEW IN THIS FILE (lane/t-v099-reds, 2026-11-06): the off-roster Kobold's lucky row is an Iron Helm (it was the Banded Signet, which jewelry made crafted
-- only), so hr_hunt_kill_bounds' kobold row names iron_helm. No spawn, limit, bid or ground moves and the world's shape is unchanged (no world_shape_pending
-- on either order); no ground fields a Kobold, so the edge may deploy before or after. ORDER: after 2027-03-14-jewelry-hallmark.sql (it carries
-- 2027-03-14-jewelry-hunt-sessions-catalogue.generated.sql).
--
-- NEW IN THIS FILE (lane/b-rune-supply, Tyler 2026-11-08: "Then condition - 'when rune supply runs out' 'Pay rune shop' or 'leave hunt'"): END_ORDER's
-- runes_out (a spell slot set to "Leave the hunt" came to cast with none of its ticked runes left; RESUME_AFTER_END too) in hr_hunt_end_reasons and
-- hunt_sessions.end_reason's CHECK. No kill bound, spawn, limit, bid or ground moves and the world's shape is unchanged (no world_shape_pending on
-- either order). ORDER: right before 2027-03-24-rune-supply.sql (its §0 needs the reason), then the hr-accrue at once.
--
-- CARRIED FROM 2027-02-24-gold-matters (lane/c-gold-matters, designer 2026-11-03): gold value climbs with the monster. hr_hunt_kill_bounds' gold_max falls on Wickstead,
-- the Glade's poachers and the Sewer's bat and spider, and rises on the Rat King and the Warrens; hr_hunt_vendor_value falls for tier 2's helmet, body, legs and
-- boots (src/data/loot-bands.js). No spawn or limit moves and the world's shape is unchanged (no world_shape_pending on either order). The bound's
-- headroom is three times the catalogue's top roll, so the old engine's rolls pass the lowered rows and the new engine's the raised ones; apply this
-- first, then the hr-accrue carrying the same rows at once, so a sale never pays the old bid against the new floor for longer than the deploy.
--
-- CARRIED FROM 2027-02-24-risk (lane/c-risk-ladder, 2026-11-03): hr_hunt_limits loses below_range_refuse. ORDER: AFTER 2027-02-24-risk-no-level-block.sql, whose gate never reads it; the old gate
-- reads a missing limit as a hard floor at band[0]. No kill bound, spawn or other limit moves, and the world's shape is unchanged.
--
-- CARRIED FROM 2027-02-18 (lane/c-craft-economy, designer 2026-11-01): hr_hunt_vendor_value, the shop's bid and the Weighhouse's floor,
-- falls for gathered and refined goods (src/data/items.js BULK_GOODS). No kill bound, spawn or limit moves, and the world's shape is
-- unchanged (no world_shape_pending on either order). Four of the goods also drop in the Warrens and the Glade (Copper Ore, Coal, Iron
-- Ore, Gold Ore); their loot sells for less, measured on the priority board. ORDER: after 2027-02-16-party-pull-hunt-sessions-catalogue
-- and 2027-02-18-craft-economy-items-catalogue, then the hr-accrue carrying the same prices at once: until it lands the old engine's
-- vendor_sell pays the old price while the Weighhouse's floor is already the new one. Applied alone it pauses nothing.
--
-- CARRIED FROM 2027-02-16 (lane/b-party-class-xp, designer 2026-11-01): a party that picks no pull plays its ground's default
-- (hunt-grounds.js partyPull: the Cellar 4/5/5, the Thicket, Wickstead and the Glade 3/3/4), at a frozen hunt_instances.density
-- of 0. hr_hunt_apply_member counts spawns + pockets x that density, so hr_hunt_grounds.spawns grows by pockets x the largest
-- pull on those four rows; nothing else moves, the world's shape included (no world_shape_pending). The bound only widens.
-- ORDER: right AFTER 2027-02-16-house-pelts-hunt-sessions-catalogue.generated.sql (this file carries it), THEN the hr-accrue
-- carrying the pull; an edge first refuses such a party kills_over and the sixth refusal forfeits its hunt. The self-check
-- below asserts every ground's spawns.
--
-- CARRIED FROM 2027-02-16 (lane/c-house-pelts, Andy's report, 2026-10-31): the Brook Bear's table gains the Bear Pelt (Common, 16%)
-- and its Bear Claw moves to a Rare row: the bear's hr_hunt_kill_bounds names the pelt (hr_hunt_vendor_value and
-- hr_hunt_cover_items already carry it). The self-check below executes the settle's own item bound for bear_pelt on the Glade.
-- WORLD SHAPE: UNCHANGED (no freeze on either order). ORDER: APPLY THIS BEFORE THE hr-accrue EDGE: an edge dropping pelts
-- over the old bound is refused value_over, and the sixth refusal forfeits the hunt; the old edge on this catalogue is
-- safe (its claws stay inside the bound). Then the edge, then the client.
--
-- CARRIED FROM 2027-02-11 (APPLIED; lane/a-no-fight, designer 2026-10-31: a hero must not sit in a hunt it can't fight in):
-- END_ORDER's no_fight in hr_hunt_end_reasons and hunt_sessions.end_reason's CHECK, its span in hr_hunt_limits.no_fight_min;
-- the world's shape gains fightAt, so hr_hunt_world_shape is rewritten.
--
-- CARRIED FROM 2027-02-10 (APPLIED 10-30; lane/c-bear-meat-bound): hr_hunt_ground_spawns lists EVERY monster a
-- pull can bring (each pocket's whole pack, the rows hunt-grounds.js pullRows draws from at any density),
-- not only each pocket's as-built rows. The Glade's Brook Bear stands only in its boxes' fill rows, so it
-- had no spawn row: the settle's value bound for raw_bear_meat, bear_claw and brook_bear_tooth on
-- mosslight_glade was 0, every window that dropped one was refused value_over, and the sixth refusal
-- forfeited the hunt (meta.end server). n is now a monster's head-count over the full boxes;
-- hr_hunt_grounds.spawns (the kill bound's base) did not move with it. The self-check below executes the
-- settle's own item bound for every item a monster of the ground can drop (src/data/monsters.js, each
-- pocket's pack) and refuses any under one kill's rows. Moves no value; the bound only widens to what the
-- engine already pays. EDGE: none. ORDER: after the APPLIED 2027-02-10-artisan-tick.sql.
--
-- CARRIED FROM 2027-02-09 (APPLIED 10-29; lane/a-pull-freeze, report #69): the Mill Cellar's
-- hr_hunt_grounds.respawn_ms 30000 -> 32000 (a hero with every pack down now walks on to the next spawn;
-- 32 s keeps the measured floor pay and first-Level pace). EDGE FIRST: the settle's kill bound
-- (spawns x (window / respawn_ms + 2)) TIGHTENS, so the hr-accrue edge carrying the 32 s ground deploys
-- BEFORE this apply (an edge still on 30 s may kill past the new bound and have its settle refused).
-- The self-check below asserts every ground's respawn_ms. ORDER: after the APPLIED 2027-02-08 sequence.
--
-- SUPERSEDES 2027-01-31-hunt-sessions-catalogue.generated.sql (lane/b-inner-flame, applied
-- before this file; history once applied: never regenerated): every table below is
-- rewritten wholesale. NEW SINCE 01-31 (lane/b-level-curve, 2026-10-27): hr_hunt_limits
-- loses level_quartic, level_cubic and level_linear; the Level curve is hr_level_curve
-- (2027-02-01-level-curve.generated.sql), and nothing else changes. ORDER: right AFTER
-- 2027-02-01-level-curve.generated.sql (the precondition below refuses this file while a
-- curve function still reads the three rows: with them gone, the old bodies would read
-- a curve of 0 XP a Level). Carried from 01-31 (lane/b-inner-flame, Tyler 2026-10-25):
-- the regen limits prayer_regen_* are flame_regen_* and the Hearth's fuels are vendor
-- values. Carried from 01-13 (APPLIED 2026-10-24 with v0.2.42), which superseded 12-20 (APPLIED with
-- v0.2.37) and folded in the staged 12-21, 12-22 and 12-24 files of the spell lanes:
-- THE SPELL RELEASE (Tyler + designer 2026-10-23): the store's Plain
-- Iron Arrows and the 1 g store shot (hr_hunt_basic_supplies); the eat-at / drink-at
-- options (hr_hunt_set_options) and their threshold limits RETIRED (a slot's own
-- conditions); the casters' mana basic in the magic bound (magic_xp_mult_max); the
-- family x tier runes (hr_hunt_supplies) and one store rune a family; each spell's
-- family rune, Rend and Frost Lance on (hr_hunt_abilities); the SUPPORT lane
-- (hr_hunt_lanes) carries the Challenge, the Hunter's Mark and the shields; each role key
-- names its discipline and shield arm (hr_hunt_weapon_roles), the shields are
-- hr_hunt_shields, and hr_hunt_roles is RETIRED (empty). ORDER: after
-- 2027-01-13-items-catalogue.generated.sql (hr_items: the runes and the shields) and
-- 2027-01-13-slot-truth.sql; right before 2027-01-13-spell-content.sql (its §0 needs
-- green_sickness) and 2027-01-13-spell-roles.sql (hr_hunt_weapon_of and
-- hr_hunt_settings_view read the new columns; between the two the old view finds no
-- role discipline); the hr-accrue deploy follows 2027-01-13-spell-roles AT ONCE.
-- Carried from 12-20 (lane b-loot-bands, designer + Tyler 2026-10-23, the loot bands):
-- every ground's monsters carry the banded drop tables (hr_hunt_kill_bounds: every
-- Scarce, Rare and Trophy item a kill may pay), the Ruff and the Trophies are vendor
-- values, and dropped gear sells by tier (hr_hunt_vendor_value from catalogue.js
-- vendorPriceOf, src/data/loot-bands.js). ORDER: after 2026-12-20-loot-catalogue
-- (hr_items), and the hr-accrue deploy follows AT ONCE: until it does, an old edge's
-- drop that the new bounds no longer name is over the bound and that settle is refused.
-- Carried from 12-18 (lane b-party-leave-together, Tyler 2026-10-22 "Leave if anyone
-- leaves the hunt or dies"): END_ORDER's \`party_member_left\` (a ticked hero sent
-- home by another member's end; RESUME_AFTER_END too) in hr_hunt_end_reasons and
-- hunt_sessions.end_reason's CHECK; the world's shape is unchanged since 12-09.
-- Carried from 12-09 (lane b-tank-choice, Tyler 2026-10-22 "One tank holds"): the
-- world's shape gains hold / holdNext (src/core/hunt/targeting.js), so
-- hr_hunt_world_shape is rewritten; the hr-accrue edge carrying that world deploys
-- with this file, which applies LAST, after 2026-12-08-party-hold.sql (the hold seat
-- the settle reads). Carried from 11-23 (lane c-style-gear): the style ladder's Iron Hatchets and Oak
-- Crossbow (hr_hunt_weapons, vendor values) and the Longbow, Oak Staff and Iron
-- Warhammer at their ladder values. Applies after 2026-11-30-gear-ladder (hr_items). Carried from 11-23
-- (which superseded 11-18 and collapsed 11-13 and 11-21): the
-- reachable monster roster hr_hunt_roster (lane c-monster-ladders; the Bestiary's
-- total, read by 2026-11-24-bestiary-roster.sql, after this file). Carried from 11-18:
-- THE PLAYER PICKS THE STORE ITEM (Tyler 2026-10-19; lane b-supplies-bury): the
-- store rows carry no \`tiers\` and hr_hunt_travel no \`tier\`, and the Plain Fire
-- Rune joins the store (8 g a cast). The four-slot drop tables (lane c-loot-loop)
-- and Mosslight Glade's monsters (lane c-ground-16-31; the glade itself STAGED, so
-- no hunt, travel or ground row). Density's own home (lane c-density-home, rulings
-- H4): density is the hero's pick PER GROUND, so hr_hunt_set_options loses its
-- density row and every hr_hunt_grounds row gains density_max (hunt-grounds.js
-- densityFor). ORDER: after the whole v0.2.29 chain (2026-11-07-store-by-slot.sql
-- first: the precondition below refuses this file until it has) and
-- 2026-11-22-alpha-catalogue.generated.sql; before 2026-11-23-loot-catalogue.

-- ── PRECONDITION: nothing still reads the columns this file drops ──
do $$
begin
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
              and p.proname in ('hr_hunt_member_read', 'hr_hunt_settle_session')
              and (p.prosrc like '%q.tiers%' or p.prosrc like '%b.tiers%' or p.prosrc like '%v_tier%')) then
    raise exception 'PRECONDITION: apply 2026-11-07-store-by-slot.sql first (a hunt body still reads the store tier)'; end if;
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
              and p.proname in ('hr_char_level', 'hr_char_xp_for_level') and p.prosrc like '%level_quartic%')
     or to_regclass('public.hr_level_curve') is null then
    raise exception 'PRECONDITION: apply 2027-02-01-level-curve.generated.sql first (a Level curve function still reads hr_hunt_limits)'; end if;
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%death_xp_base%') then
    raise exception 'PRECONDITION: apply 2027-03-25-death-share.sql first (a hunt body still reads hr_hunt_limits.death_xp_base)'; end if;
  -- AN END REASON END_ORDER DROPS (1480-stamina-keep-out.sql moved every stamina_kept end to stamina): the CHECK below would refuse the row
  if exists (select 1 from public.hunt_sessions h where h.end_reason is not null and h.end_reason not in (${endList})) then
    raise exception 'PRECONDITION: a hunt ended by a reason END_ORDER no longer holds (apply 1480-stamina-keep-out.sql first)'; end if;
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%stamina_keep%') then
    raise exception 'PRECONDITION: apply 1480-stamina-keep-out.sql first (a hunt body still reads the stamina keep)'; end if;
end $$;
--
-- Server-only: RLS on, NO policy, no client grant (the client reads src/data).
-- Idempotent: delete + insert; nothing references these rows by foreign key.
-- No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.hr_hunt_supplies (
  item_id   text primary key check (item_id ~ '^[a-z0-9_]{1,64}$'),
  kind      text not null check (kind in ('heal', 'mana', 'buff', 'ammo')),
  essential boolean not null,
  heals     int  not null check (heals >= 0),
  buff_type text,
  constraint hr_hunt_supplies_shape_ck check (
    (kind = 'heal' and heals > 0 and buff_type is null)
    or (kind = 'mana' and heals = 0 and buff_type is null)
    or (kind = 'buff' and heals = 0 and buff_type is not null)
    or (kind = 'ammo' and heals = 0 and buff_type is null))
);
-- An existing table (created by an applied catalogue) learns kind 'mana'.
alter table public.hr_hunt_supplies drop constraint if exists hr_hunt_supplies_kind_check;
alter table public.hr_hunt_supplies add constraint hr_hunt_supplies_kind_check check (kind in ('heal', 'mana', 'buff', 'ammo'));
alter table public.hr_hunt_supplies drop constraint if exists hr_hunt_supplies_shape_ck;
alter table public.hr_hunt_supplies add constraint hr_hunt_supplies_shape_ck check (
    (kind = 'heal' and heals > 0 and buff_type is null)
    or (kind = 'mana' and heals = 0 and buff_type is null)
    or (kind = 'buff' and heals = 0 and buff_type is not null)
    or (kind = 'ammo' and heals = 0 and buff_type is null));
create table if not exists public.hr_hunt_travel (
  hunt_id  text primary key check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  travel_s int  not null check (travel_s between 0 and 300 and travel_s % 10 = 0),
  training boolean not null
);
-- An existing table (created by an applied catalogue) learns a walk of 0.
alter table public.hr_hunt_travel drop constraint if exists hr_hunt_travel_travel_s_check;
alter table public.hr_hunt_travel add constraint hr_hunt_travel_travel_s_check check (travel_s between 0 and 300 and travel_s % 10 = 0);
-- THE STORE TIER is unread (Tyler 2026-10-19: the player's slot picks the store item;
-- 2026-11-07-store-by-slot.sql restated its last readers before this file). Its two columns
-- stay, written null / empty, only because the applied 2026-10-27-core-bodies.sql re-creates a
-- LANGUAGE sql reader of them whenever it is replayed (tests/hunts-c1.mjs C1): a dropped
-- column would make that history unreplayable. No row carries a tier (the self-check below).
alter table public.hr_hunt_travel add column if not exists tier int;
-- THE SPAWN CYCLE of the single-foe engine lived here (pull_size, respawn_ms);
-- a hunt's cycle is its GROUND now (hr_hunt_grounds, the world's packs).
alter table public.hr_hunt_travel drop column if exists pull_size;
alter table public.hr_hunt_travel drop column if exists respawn_ms;
create table if not exists public.hr_hunt_limits (
  key   text primary key check (key ~ '^[a-z0-9_]{1,64}$'),
  value int  not null check (value between 0 and 100000)
);
create table if not exists public.hr_hunt_end_reasons (
  reason text primary key check (reason ~ '^[a-z0-9_]{1,64}$'),
  ord    int  not null unique check (ord >= 1)
);
alter table public.hr_hunt_end_reasons add column if not exists resumes boolean not null default false;
create table if not exists public.hr_hunt_vendor_value (
  item_id text primary key check (item_id ~ '^[a-z0-9_]{1,64}$'),
  unit    bigint not null check (unit >= 1)
);
create table if not exists public.hr_hunt_basic_supplies (
  basic_id text primary key check (basic_id ~ '^[a-z0-9_]{1,64}$'),
  kind     text not null check (kind in ('heal', 'mana', 'ammo')),
  partner  text not null check (partner ~ '^[a-z0-9_]{1,64}$'),
  heals    int  not null check (heals >= 0),
  mana     int  not null check (mana >= 0),
  price    bigint not null check (price between 1 and 1000000000)
);
alter table public.hr_hunt_basic_supplies add column if not exists tiers int[];
alter table public.hr_hunt_basic_supplies alter column tiers set default '{}'::int[];
-- THE SHEAF (supply-basics.js CHARGE_SHEAF): the uses one buy of the row gives; read by 1097-charge-sheaf.sql (the member read, the bill's carry proof)
alter table public.hr_hunt_basic_supplies add column if not exists sheaf int not null default 1 check (sheaf between 1 and ${SHEAF_MAX});
create table if not exists public.hr_hunt_cover_items (
  item_id text primary key check (item_id ~ '^[a-z0-9_]{1,64}$'),
  unit    bigint not null check (unit >= 1)
);
create table if not exists public.hr_hunt_target_modes (
  mode text primary key check (mode ~ '^[a-z0-9_]{1,64}$')
);
-- A solo hunt is a party of one: no mode is party-only any more.
alter table public.hr_hunt_target_modes drop column if exists solo;
create table if not exists public.hr_hunt_resumable_kinds (
  kind text primary key check (kind ~ '^[a-z0-9_]{1,64}$')
);
-- THE LANES: food and drink share ONE (consumables.js laneMs); the ability lanes
-- are abilities.js'. The settle's use caps read their ms from HERE.
create table if not exists public.hr_hunt_lanes (
  lane   text primary key check (lane ~ '^[a-z0-9_]{1,64}$'),
  ms     int check (ms is null or ms > 0),
  active boolean not null,
  check (active = (ms is not null))
);
create table if not exists public.hr_hunt_kill_bounds (
  monster_id text primary key check (monster_id ~ '^[a-z0-9_]{1,64}$'),
  gold_max   bigint not null check (gold_max >= 0),
  xp_max     bigint not null check (xp_max >= 1),
  drops      jsonb  not null check (jsonb_typeof(drops) = 'object')
);
create table if not exists public.hr_hunt_set_options (
  opt       text primary key check (opt ~ '^[a-z0-9_]{1,64}$'),
  kind      text not null,
  limit_key text check (limit_key is null or limit_key ~ '^[a-z0-9_]{1,64}$'),
  vals      text[],
  check ((kind = 'limit') = (limit_key is not null)),
  check ((kind = 'enum') = (vals is not null)),
  dflt      jsonb
);
-- The value an unset option takes (null = the role's default for its party).
alter table public.hr_hunt_set_options add column if not exists dflt jsonb;
-- A per-hero switch is an option too (chase on / off): kind 'bool'.
alter table public.hr_hunt_set_options drop constraint if exists hr_hunt_set_options_kind_check;
alter table public.hr_hunt_set_options add constraint hr_hunt_set_options_kind_check
  check (kind in ('target', 'limit', 'enum', 'bool'));
-- THE BAR'S VOCABULARY (abilities.js): what an action set's bar may hold.
create table if not exists public.hr_hunt_abilities (
  ability_id  text primary key check (ability_id ~ '^[a-z0-9_]{1,64}$'),
  disciplines text[] not null check (cardinality(disciplines) >= 1),
  lane        text not null check (lane ~ '^[a-z0-9_]{1,64}$'),
  cd_ms       int  not null check (cd_ms > 0),
  mana        int  not null check (mana >= 0),
  rune        text check (rune is null or rune ~ '^[a-z0-9_]{1,64}$'),
  ammo        int  not null check (ammo >= 0),
  active      boolean not null,
  ord         int  not null default 0 check (ord >= 0)
);
alter table public.hr_hunt_abilities add column if not exists ord int not null default 0;
-- TAKES (abilities.js, owner 2026-12-23: no weapon types share a move): the shared move this row took over from. A bar saved with that
-- move's id plays, and is shown, the worn weapon's own row (hr_hunt_move_of); the stored slot is never rewritten.
alter table public.hr_hunt_abilities add column if not exists takes text check (takes is null or (takes ~ '^[a-z0-9_]{1,64}$' and takes <> ability_id));
-- PAIR (abilities.js, owner 2026-12-23: "so they can only choose one at a time"): the early ability this later one competes with. The engine plays
-- the first of a pair on a bar; another weapon's hand reads the later one as the early one is read (hr_hunt_move_of).
alter table public.hr_hunt_abilities add column if not exists pair text check (pair is null or (pair ~ '^[a-z0-9_]{1,64}$' and pair <> ability_id));
-- A universal row (the self-heal Mend) names every discipline (abilities.js DISCIPLINES, seven since the club and the
-- sword alone have their own lists): no fixed cap on how many disciplines share a row.
alter table public.hr_hunt_abilities drop constraint if exists hr_hunt_abilities_disciplines_check;
alter table public.hr_hunt_abilities add constraint hr_hunt_abilities_disciplines_check check (cardinality(disciplines) >= 1);
-- RETIRED (lane b-spell-roles, 2027-01-13): a role named ONE ability discipline. A role is now played by several role
-- keys on their own lists (hr_hunt_weapon_roles.discipline); 2027-01-13-spell-roles.sql restates its last reader,
-- hr_hunt_settings_view. Kept, EMPTY, because applied history's §0 checks and bodies name it.
create table if not exists public.hr_hunt_roles (
  role       text primary key check (role ~ '^[a-z0-9_]{1,64}$'),
  discipline text not null check (discipline ~ '^[a-z0-9_]{1,64}$')
);
-- WHERE A HUNT IS FOUGHT (hunt-grounds.js): a hunt with no row here cannot be
-- entered (no_ground) and its settle has nothing to step. The spawns bound the
-- kills a window can carry (hr_hunt_apply_member).
create table if not exists public.hr_hunt_grounds (
  hunt_id    text primary key check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  ground_id  text not null unique check (ground_id ~ '^[a-z0-9_]{1,40}$'),
  pockets    int  not null check (pockets between 1 and 64),
  spawns     int  not null check (spawns between 1 and 256),
  respawn_ms int  not null check (respawn_ms between 1000 and 600000),
  seats      int  not null check (seats between 1 and 5)
);
-- THE MOST DENSITY A HERO MAY PICK HERE, one entry per party size 1..n (hunt-grounds.js densityFor):
-- hr_hunt_density_set refuses a pick over the largest; the instance's freeze clamps to it. Every row
-- carries it (the check block below); an existing table learns the column.
alter table public.hr_hunt_grounds add column if not exists density_max int[];
alter table public.hr_hunt_grounds drop constraint if exists hr_hunt_grounds_density_max_ck;
alter table public.hr_hunt_grounds add constraint hr_hunt_grounds_density_max_ck check (density_max is null
  or (cardinality(density_max) between 1 and 8 and array_position(density_max, null) is null
      and 0 <= all (density_max) and ${DENSITY_PICK.max} >= all (density_max)));
-- THE LEVEL THE GROUND IS OUTGROWN AT (hunt-grounds.js endsAtLevel; END_ORDER's outgrown), null on a ground with none: the door refuses a
-- hero at it (hr_hunt_admit) and the settle proves the end by it (hr_hunt_settle_session), 2027-05-28-cellar-outgrown.sql.
alter table public.hr_hunt_grounds add column if not exists ends_at_level int;
alter table public.hr_hunt_grounds drop constraint if exists hr_hunt_grounds_ends_at_level_ck;
alter table public.hr_hunt_grounds add constraint hr_hunt_grounds_ends_at_level_ck check (ends_at_level is null or ends_at_level between 2 and 10000);
create table if not exists public.hr_hunt_ground_spawns (
  hunt_id    text not null references public.hr_hunt_grounds (hunt_id) on delete cascade,
  monster_id text not null check (monster_id ~ '^[a-z0-9_]{1,64}$'),
  n          int  not null check (n between 1 and 256),
  primary key (hunt_id, monster_id)
);
-- THE WORLD'S SHAPE (world-state.js): the version and field-list fingerprint
-- every encoded hunt_instances.world must carry.
-- THE REACHABLE ROSTER (hunt-grounds.js reachableOf over the open grounds): every monster a player can meet. The
-- Bestiary's total counts only these.
create table if not exists public.hr_hunt_roster (
  monster_id text primary key check (monster_id ~ '^[a-z0-9_]{1,64}$')
);
create table if not exists public.hr_hunt_world_shape (
  id      boolean primary key default true check (id),
  version int    not null check (version >= 1),
  shape   bigint not null check (shape between 0 and 4294967295),
  fields  jsonb  not null default '{}'::jsonb check (jsonb_typeof(fields) = 'object')
);
alter table public.hr_hunt_world_shape add column if not exists fields jsonb not null default '{}'::jsonb;
-- THE PREMIUM DAILY LOGIN REWARD (premium.js): the item a claim pays (null =
-- nothing yet) and how many.
create table if not exists public.hr_premium_login_reward (
  id      boolean primary key default true check (id),
  item_id text check (item_id is null or item_id ~ '^[a-z0-9_]{1,64}$'),
  qty     int  not null check (qty between 1 and 10)
);
-- WHAT A WEAPON MAKES A HERO (hunt-roles.js WEAPON_ROLES): each weapon's type,
-- and the roles a type plays, the first the default.
create table if not exists public.hr_hunt_weapons (
  item_id     text primary key check (item_id ~ '^[a-z0-9_]{1,64}$'),
  weapon_type text not null check (weapon_type ~ '^[a-z0-9_]{1,32}$')
);
create table if not exists public.hr_hunt_weapon_roles (
  weapon_type text primary key check (weapon_type ~ '^[a-z0-9_]{1,32}$'),
  roles       text[] not null check (cardinality(roles) between 1 and 5)
);
-- EACH KEY'S ABILITY DISCIPLINE (abilities.js DISCIPLINES) and SHIELD ARM (hunt-roles.js SHIELD_ARM: the key a worn
-- shield turns it into, null = it keeps its own and gains only the shield's guard). Every row carries a discipline (the
-- self-check below); an existing table learns both columns.
alter table public.hr_hunt_weapon_roles add column if not exists discipline text;
alter table public.hr_hunt_weapon_roles add column if not exists with_shield text;
alter table public.hr_hunt_weapon_roles drop constraint if exists hr_hunt_weapon_roles_discipline_ck;
alter table public.hr_hunt_weapon_roles add constraint hr_hunt_weapon_roles_discipline_ck check (discipline is null or discipline ~ '^[a-z0-9_]{1,64}$');
alter table public.hr_hunt_weapon_roles drop constraint if exists hr_hunt_weapon_roles_with_shield_ck;
alter table public.hr_hunt_weapon_roles add constraint hr_hunt_weapon_roles_with_shield_ck check (with_shield is null or with_shield ~ '^[a-z0-9_]{1,32}$');
-- THE SHIELDS (shields.js isShield): the off-hand items a shield arm reads (hr_hunt_weapon_of).
create table if not exists public.hr_hunt_shields (
  item_id text primary key check (item_id ~ '^[a-z0-9_]{1,64}$')
);
-- CALL OUT, THE MONEY LINE AS A CHECK: a normal monster's XP bound stays at least 1 (a 0 refuses every kill of it), and a called row pays no XP or coin (a called boss's drops are his win's, Tyler 2026-11-14). The id tells them apart (calledRows holds id and flag equal).
alter table public.hr_hunt_kill_bounds drop constraint if exists hr_hunt_kill_bounds_xp_max_check;
alter table public.hr_hunt_kill_bounds add constraint hr_hunt_kill_bounds_xp_max_check
  check ((monster_id !~ '_called$' and xp_max >= 1) or (monster_id ~ '_called$' and xp_max = 0 and gold_max = 0));
-- CALL OUT (boss-calls.js): which rooms, what fee. Read by hr_hunt_admit, hr_boss_call and the settle's proof of the room's ends.
create table if not exists public.hr_boss_calls (
  call_id    text   primary key check (call_id ~ '^[a-z0-9_]{1,64}$'),
  hunt_id    text   not null unique check (hunt_id ~ '^[a-z0-9_]{1,57}_called$'),
  from_hunt  text   not null check (from_hunt ~ '^[a-z0-9_]{1,64}$'),
  monster_id text   not null check (monster_id ~ '^[a-z0-9_]{1,64}$'),
  limit_ms   int    not null check (limit_ms between 60000 and 3600000),
  fight_fee  bigint not null,
  fight_stamina_ms int not null,
  max_fights int    not null,
  drops      jsonb  not null,
  boss_level int    not null
);
-- A HERO ALONE MAY CALL (2027-04-05-call-out-alone.sql restates the quote that read it first): no party size.
alter table public.hr_boss_calls drop column if exists party_min;
-- THE SERIES (Tyler 2026-11-14: a slider of fights, each costing stamina and a small fee; no daily cap): one fight's price and the slider's top.
-- The one-fight verb's fee and daily cap go. 2027-04-24-boss-call-series.sql restates every reader of them and applies RIGHT AFTER this file.
alter table public.hr_boss_calls add column if not exists fight_fee bigint, add column if not exists fight_stamina_ms int, add column if not exists max_fights int;
-- WHAT A WIN CAN DROP, for the page (audit F24): his table in its order, [{ item, ppm (odds in parts per million), band }], from monsters.js.
alter table public.hr_boss_calls add column if not exists drops jsonb, add column if not exists boss_level int;
alter table public.hr_boss_calls drop column if exists fee, drop column if exists per_day;
-- NATURAL WINS BEFORE THE CALL (lane/c-entry-gates; Tyler 2026-11-18): the boss the call copies (his kills on his ground are the count) and how many it needs.
alter table public.hr_boss_calls add column if not exists boss_id text, add column if not exists wins int;
comment on table public.hr_boss_calls is
  'tools/gen-hunt-sessions.mjs from src/data/boss-calls.js: the called rooms, one fight''s price (stamina; its gold is 0, Tyler 2026-11-20) and the most fights one series may queue (Call out). Names no player; character wipe c_no_player.';
-- COMBAT TRAINING (training.js): the rules, one row, each training ground's place, skill and fee, and the training items. Read by hr_training_start,
-- the settle's hourly charge (hr_training_hour), its window check and the items' spend (hr_training_window), the items' verbs and the section
-- (2027-04-16-combat-training.sql, 2027-04-23-training-gear.sql).
create table if not exists public.hr_training_rules (
  id            boolean primary key default true check (id),
  fee_base      int     not null check (fee_base >= 0),
  fee_per_level int     not null check (fee_per_level >= 0),
  hp_floor_pm   int     not null check (hp_floor_pm between 1 and 999),
  max_hours     int     not null check (max_hours between 1 and 24),
  house_tier    int     not null check (house_tier >= 1),
  house_tier_id text    not null check (house_tier_id ~ '^[a-z0-9_]{1,32}$'),
  constraint hr_training_rules_fee_ck check (fee_base + fee_per_level > 0)
);
-- THE FIXED RATE AND THE ITEMS (lane/c-training-gear): the table an earlier revision of this file made widens here, nullable until the row below
-- fills it, then NOT NULL (the same shape however the table was made).
alter table public.hr_training_rules
  add column if not exists xp_per_hour int check (xp_per_hour between 1 and 1000000),
  add column if not exists min_level   int check (min_level between 1 and 200),
  add column if not exists boost_pm    int check (boost_pm between 1001 and 10000),
  add column if not exists buy_per_day int check (buy_per_day between 1 and 100);
-- NO LONGEST SESSION (Tyler 2026-12-21: "I don't want there to be a limit on how long a person can train"): max_hours null is no limit. The
-- yard's hr_training_hour buys the next hour while the purse pays (its "hours_limit >= max_hours" is null, so it never stops buying), and
-- hr_training_start opens the house dummy with hours_limit null, so the engine's hours end never fires there.
alter table public.hr_training_rules alter column max_hours drop not null;
create table if not exists public.hr_training_grounds (
  hunt_id     text    primary key check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  place       text    not null check (place in ('yard', 'house')),
  skill       text    not null check (skill ~ '^[a-z0-9_]{1,64}$'),
  ord         int     not null check (ord >= 0),
  fee         boolean not null,
  constraint hr_training_grounds_place_skill unique (place, skill),
  constraint hr_training_grounds_fee_ck check (fee = (place = 'yard'))
);
-- THE PAY IS THE TIME (Tyler 2026-11-14): the per-skill share of a blow is gone (2027-04-23-training-gear.sql restates the bodies that read it).
alter table public.hr_training_grounds drop column if exists xp_permille;
-- EACH GROUND'S RATE (lane/d-skill-dials, the game designer, 2026-12-10): the skill XP an hour of settled time pays there, the rules' rate x the
-- skill's share (training.js TRAINING_RATE_PM: Defense 15%). Read by the window's bound, the quotes and the panel (1201-defense-yard-rate.sql).
alter table public.hr_training_grounds add column if not exists xp_per_hour int check (xp_per_hour between 1 and 1000000);
-- THE TRAINING ITEMS (training.js TRAINING_GEAR): each item's skill, its hours (ms), whether it is the Crowns store's bound copy, and the Arms
-- Master's gold price (null for a bound row: no gold door sells it). The items themselves are hr_items rows (tools/gen-catalogues.mjs).
create table if not exists public.hr_training_gear (
  item_id  text    primary key check (item_id ~ '^[a-z0-9_]{1,64}$'),
  skill    text    not null check (skill ~ '^[a-z0-9_]{1,64}$'),
  hours_ms bigint  not null check (hours_ms between 3600000 and 172800000),
  bound    boolean not null,
  price    bigint  check (price between 1 and 1000000000),
  constraint hr_training_gear_price_ck check ((price is null) = bound)
);
comment on table public.hr_training_gear is
  'tools/gen-hunt-sessions.mjs from src/data/training.js TRAINING_GEAR: the training items, their skill, hours, bound flag and gold price (lane/c-training-gear). Names no player; character wipe c_no_player.';
comment on table public.hr_training_rules is
  'tools/gen-hunt-sessions.mjs from src/data/training.js: the training rate and the Level it starts at, an item''s rate, the yard''s fee, the dummy''s floor, the longest session (null: none, Tyler 2026-12-21), the house dummy''s property tier, the Arms Master''s day clamp (lane/c-combat-training, lane/c-training-gear). Names no player; character wipe c_no_player.';
comment on table public.hr_training_grounds is
  'tools/gen-hunt-sessions.mjs from src/data/training.js and hunt-grounds.js TRAINING_GROUNDS: each training ground''s place, trained skill, hourly fee and skill XP an hour (lane/c-combat-training, lane/d-skill-dials). Names no player; character wipe c_no_player.';
-- KEYED HALLS (boss-halls.js): which room a Hall Key opens, the boss whose kill ends it, the key it spends and its limit. Read by hr_hunt_admit,
-- hr_boss_hall_enter and the settle's proof of the room's ends (2027-04-20-boss-hall.sql). A hall's room is its ground's id and _hall.
create table if not exists public.hr_boss_halls (
  hall_id    text not null primary key check (hall_id ~ '^[a-z0-9_]{1,59}$'),
  hunt_id    text not null unique,
  monster_id text not null check (monster_id ~ '^[a-z0-9_]{1,64}$' and monster_id !~ '_called$'),
  key_item   text not null check (key_item ~ '^[a-z0-9_]{1,64}$'),
  limit_ms   int  not null check (limit_ms between 60000 and 3600000),
  constraint hr_boss_halls_hunt_ck check (hunt_id = hall_id || '_hall')
);
comment on table public.hr_boss_halls is
  'tools/gen-hunt-sessions.mjs from src/data/boss-halls.js: the keyed halls, the key each spends and its limit (lane/b-barrow-boss-room). Names no player; character wipe c_no_player.';
do $$
declare v_t text;
begin
  foreach v_t in array array[${tableList}] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $$;

delete from public.hr_hunt_supplies;
insert into public.hr_hunt_supplies (item_id, kind, essential, heals, buff_type) values
${supplyValues};
delete from public.hr_hunt_basic_supplies;
insert into public.hr_hunt_basic_supplies (basic_id, kind, partner, heals, mana, price, sheaf) values
${basicValues};
-- the bar's action ids (hr_hunt_slot_check): moved here from 2027-01-13-slot-truth.sql's block, the same rows from the same data
delete from public.hr_hunt_action_ids;
insert into public.hr_hunt_action_ids (type, id) values
${actionValues};
delete from public.hr_hunt_cover_items;
${r.cover.length ? `insert into public.hr_hunt_cover_items (item_id, unit) values
${coverValues};` : '-- (no item is flagged junk: sell-to-cover is inert until one is)'}
delete from public.hr_hunt_lanes;
insert into public.hr_hunt_lanes (lane, ms, active) values
${laneValues};
delete from public.hr_hunt_set_options;
insert into public.hr_hunt_set_options (opt, kind, limit_key, vals, dflt) values
${optionValues};
delete from public.hr_hunt_kill_bounds;
insert into public.hr_hunt_kill_bounds (monster_id, gold_max, xp_max, drops) values
${boundValues};
delete from public.hr_hunt_target_modes;
insert into public.hr_hunt_target_modes (mode) values
${targetValues};
delete from public.hr_hunt_abilities;
insert into public.hr_hunt_abilities (ability_id, disciplines, lane, cd_ms, mana, rune, ammo, active, ord, takes, pair) values
${abilityValues};
delete from public.hr_hunt_ground_spawns;
delete from public.hr_hunt_grounds;
${r.grounds.length ? `insert into public.hr_hunt_grounds (hunt_id, ground_id, pockets, spawns, respawn_ms, seats, density_max, ends_at_level) values
${groundValues};
insert into public.hr_hunt_ground_spawns (hunt_id, monster_id, n) values
${groundSpawnValues};` : '-- (no hunt ground ships yet: every hunt answers no_ground until the content lane adds one)'}
delete from public.hr_hunt_roster;
insert into public.hr_hunt_roster (monster_id) values
${r.roster.map((id) => `  (${sq(id)})`).join(',\n')};
delete from public.hr_hunt_weapons;
insert into public.hr_hunt_weapons (item_id, weapon_type) values
${weaponValues};
delete from public.hr_hunt_weapon_roles;
insert into public.hr_hunt_weapon_roles (weapon_type, roles, discipline, with_shield) values
${weaponRoleValues};
delete from public.hr_hunt_shields;
insert into public.hr_hunt_shields (item_id) values
${shieldValues};
delete from public.hr_hunt_roles;
delete from public.hr_hunt_world_shape;
insert into public.hr_hunt_world_shape (id, version, shape, fields) values (true, ${r.world.v}, ${r.world.shape}, ${sq(JSON.stringify(r.world.fields))}::jsonb);
delete from public.hr_premium_login_reward;
insert into public.hr_premium_login_reward (id, item_id, qty) values (true, ${r.login.item ? sq(r.login.item) : 'null'}, ${r.login.qty});
delete from public.hr_hunt_travel;
insert into public.hr_hunt_travel (hunt_id, travel_s, training) values
${travelValues};
delete from public.hr_hunt_limits;
insert into public.hr_hunt_limits (key, value) values
${limValues};
delete from public.hr_hunt_end_reasons;
insert into public.hr_hunt_end_reasons (reason, ord, resumes) values
${endValues};
delete from public.hr_hunt_resumable_kinds;
insert into public.hr_hunt_resumable_kinds (kind) values
${resumableValues};
-- hunt_sessions.end_reason's CHECK is END_ORDER (the generator owns it).
alter table public.hunt_sessions drop constraint if exists hunt_sessions_end_reason_check;
alter table public.hunt_sessions add constraint hunt_sessions_end_reason_check
  check (end_reason in (${endList}));
-- The bar's size is ACTION_SET_LIMITS.slots (Huntera's two rows of ten).
alter table public.player_action_sets drop constraint if exists player_action_sets_slots_check;
alter table public.player_action_sets add constraint player_action_sets_slots_check
  check (jsonb_typeof(slots) = 'array' and jsonb_array_length(slots) <= ${r.slotsMax});
-- The timeline's event types are EVENT_COPY's keys.
alter table public.hunt_session_events drop constraint if exists hunt_session_events_type_check;
alter table public.hunt_session_events add constraint hunt_session_events_type_check
  check (type in (${eventList}));
-- THE LAST NON-HUNT ACTIVITY an automatic hunt end resumes (Tyler 2026-10-14).
alter table public.player_state add column if not exists last_activity_kind text;
alter table public.player_state add column if not exists last_activity_id text;
${r.resume ? `alter table public.player_state alter column last_activity_kind set default ${sq(r.resume.kind)};
alter table public.player_state alter column last_activity_id set default ${sq(r.resume.id)};` : `alter table public.player_state alter column last_activity_kind drop default;
alter table public.player_state alter column last_activity_id drop default;`}
alter table public.player_state drop constraint if exists player_state_last_activity_ck;
alter table public.player_state add constraint player_state_last_activity_ck
  check ((last_activity_kind is null) = (last_activity_id is null)
         and (last_activity_kind is null or last_activity_kind in (${resumeList}))
         and (last_activity_id is null or last_activity_id ~ '^[a-z0-9_]{1,64}$'));
delete from public.hr_hunt_vendor_value;
insert into public.hr_hunt_vendor_value (item_id, unit) values
${vendorValues};
delete from public.hr_boss_calls;
-- the price's CHECK is restated below; it goes first, so a row the new one allows (a fight at 0 gold, Tyler 2026-11-20) is never judged by the old
alter table public.hr_boss_calls drop constraint if exists hr_boss_calls_fight_ck;
insert into public.hr_boss_calls (call_id, hunt_id, from_hunt, monster_id, limit_ms, fight_fee, fight_stamina_ms, max_fights, drops, boss_level, boss_id, wins) values
${callValues};
alter table public.hr_boss_calls alter column fight_fee set not null, alter column fight_stamina_ms set not null, alter column max_fights set not null, alter column drops set not null,
  alter column boss_level set not null, alter column boss_id set not null, alter column wins set not null;
alter table public.hr_boss_calls drop constraint if exists hr_boss_calls_fight_ck;
alter table public.hr_boss_calls add constraint hr_boss_calls_fight_ck
  check (fight_fee between 0 and 1000000000 and fight_stamina_ms between 1000 and 3600000 and max_fights between 1 and 1000
         and jsonb_typeof(drops) = 'array' and jsonb_array_length(drops) between 1 and 32 and boss_level between 1 and 999);
-- NATURAL WINS BEFORE THE CALL: a whole count, on a ground boss's own id (never a called row's: those wins are the call's, not the ground's).
alter table public.hr_boss_calls drop constraint if exists hr_boss_calls_wins_ck;
alter table public.hr_boss_calls add constraint hr_boss_calls_wins_ck
  check (wins between 1 and 1000 and boss_id ~ '^[a-z0-9_]{1,64}$' and boss_id !~ '_called$');
delete from public.hr_training_grounds;
delete from public.hr_training_rules;
insert into public.hr_training_rules (id, fee_base, fee_per_level, hp_floor_pm, max_hours, house_tier, house_tier_id, xp_per_hour, min_level, boost_pm, buy_per_day) values
  (true, ${trainRule.feeBase}, ${trainRule.feePerLevel}, ${trainRule.hpFloorPm}, ${trainRule.maxHours === null ? 'null' : trainRule.maxHours}, ${trainRule.houseTier}, ${sq(trainRule.houseTierId)}, ${trainRule.xpPerHour}, ${trainRule.minLevel}, ${trainRule.boostPm}, ${trainRule.buyPerDay});
alter table public.hr_training_rules
  alter column xp_per_hour set not null, alter column min_level set not null, alter column boost_pm set not null, alter column buy_per_day set not null;
insert into public.hr_training_grounds (hunt_id, place, skill, ord, fee, xp_per_hour) values
${trainValues};
alter table public.hr_training_grounds alter column xp_per_hour set not null;
delete from public.hr_training_gear;
insert into public.hr_training_gear (item_id, skill, hours_ms, bound, price) values
${gearValues};
delete from public.hr_boss_halls;
${hallValues ? `insert into public.hr_boss_halls (hall_id, hunt_id, monster_id, key_item, limit_ms) values\n${hallValues};` : '-- (no open keyed hall in the data: src/data/boss-halls.js OPEN_BOSS_HALLS)'}

-- ── SELF-CHECK (CLAUDE.md §4): the rows the generator wrote, and nothing more ──
do $$
declare v_role text; v_t text;
begin
  if (select count(*) from public.hr_hunt_action_ids) <> ${actionIds.length}
     or exists (select 1 from public.hr_hunt_action_ids where type = 'attack_with_item' and (id like '%\\_rune' or id like '%\\_whetstone'))
     or exists (select 1 from public.hr_hunt_action_ids a where not (a.type = 'attack_with_item' and a.id = 'loaded')
                 and not exists (select 1 from public.hr_items i where i.item_id = a.id)
                 and not exists (select 1 from public.hr_hunt_basic_supplies b where b.basic_id = a.id))
     or (select count(*) from public.hr_hunt_supplies) <> ${r.supplies.length}
     or (select count(*) from public.hr_hunt_travel) <> ${r.travel.length}
     or (select count(*) from public.hr_hunt_limits) <> ${nLim}
     or (select count(*) from public.hr_hunt_end_reasons) <> ${r.ends.length}
     or (select count(*) from public.hr_hunt_vendor_value) <> ${r.vendor.length}
     or (select count(*) from public.hr_hunt_basic_supplies) <> ${r.basics.length}
     or (select count(*) from public.hr_hunt_cover_items) <> ${r.cover.length}
     or exists (select 1 from public.hr_hunt_basic_supplies where cardinality(coalesce(tiers, '{}'::int[])) > 0)
     or exists (select 1 from public.hr_hunt_basic_supplies where kind <> 'ammo' and sheaf <> 1)
     or exists (select 1 from public.hr_hunt_travel where tier is not null)
     or (select count(*) from public.hr_hunt_target_modes) <> ${r.targets.length}
     or (select count(*) from public.hr_hunt_resumable_kinds) <> ${r.resumable.length}
     or (select count(*) from public.hr_hunt_lanes) <> ${r.lanes.length}
     or (select count(*) from public.hr_hunt_set_options) <> ${r.setOptions.length}
     or (select count(*) from public.hr_hunt_kill_bounds) <> ${r.killBounds.length}
     or (select count(*) from public.hr_hunt_abilities) <> ${r.abilities.length}
     or (select count(*) from public.hr_hunt_grounds) <> ${r.grounds.length}
     or (select count(*) from public.hr_hunt_grounds where density_max is null) <> 0
     or (select count(*) from public.hr_hunt_ground_spawns) <> ${r.groundSpawns.length}
     or (select count(*) from public.hr_hunt_roster) <> ${r.roster.length}
     or (select count(*) from public.hr_hunt_world_shape) <> 1
     or (select count(*) from public.hr_premium_login_reward) <> 1
     or (select count(*) from public.hr_hunt_weapons) <> ${r.weapons.length}
     or (select count(*) from public.hr_hunt_weapon_roles) <> ${r.weaponRoles.length}
     or (select count(*) from public.hr_hunt_roles) <> 0
     or (select count(*) from public.hr_hunt_shields) <> ${r.shields.length}
     or (select count(*) from public.hr_boss_calls) <> ${r.bossCalls.length}
     or (select count(*) from public.hr_training_rules) <> 1
     or (select count(*) from public.hr_training_grounds) <> ${r.training.grounds.length}
     or (select count(*) from public.hr_training_gear) <> ${r.training.gear.length}
     or (select count(*) from public.hr_boss_halls) <> ${r.bossHalls.length}
     or exists (select 1 from public.hr_hunt_weapon_roles where discipline is null)
     or exists (select 1 from public.hr_hunt_weapon_roles w where w.with_shield is not null
                 and not exists (select 1 from public.hr_hunt_weapon_roles k where k.weapon_type = w.with_shield))
     or (select count(*) from public.hr_hunt_end_reasons where resumes) <> ${r.ends.filter((e) => e.resumes).length} then
    raise exception 'hunt-session catalogue row counts moved from the generator''s'; end if;
  -- Every ground's outgrown Level is the data's (hunt-grounds.js endsAtLevel; the door and the settle's proof read it), null where it has none.
  if (select count(*) from public.hr_hunt_grounds where ends_at_level is not null) <> ${r.grounds.filter((g) => g.ends !== null).length}
     ${r.grounds.filter((g) => g.ends !== null).length ? `or exists (select 1 from public.hr_hunt_grounds g where g.ends_at_level is not null and (g.ground_id, g.ends_at_level) not in
               (${r.grounds.filter((g) => g.ends !== null).map((g) => `(${sq(g.ground)}, ${g.ends})`).join(', ')}))` : ''} then
    raise exception 'a hunt ground''s ends_at_level is not hunt-grounds.js endsAtLevel'; end if;
  -- Every ground's respawn is the data's (the settle's kill bound reads it: 2027-02-09, the Cellar at 32 s).
  if exists (select 1 from public.hr_hunt_grounds g where (g.ground_id, g.respawn_ms) not in
               (${r.grounds.length ? r.grounds.map((g) => `(${sq(g.ground)}, ${g.respawn})`).join(', ') : `(null::text, null::int)`})) then
    raise exception 'a hunt ground''s respawn_ms is not hunt-grounds.js respawnMs'; end if;
  -- THE KILL BOUND'S BASE is the room as built for every group (Tyler 2026-11-11): every ground's spawns, as generated.
  if exists (select 1 from public.hr_hunt_grounds g where (g.ground_id, g.pockets, g.spawns) not in
               (${r.grounds.length ? r.grounds.map((g) => `(${sq(g.ground)}, ${g.pockets}, ${g.spawns})`).join(', ') : `(null::text, null::int, null::int)`})) then
    raise exception 'a hunt ground''s spawns is not its rows as built (no party pull on Normal)'; end if;
  -- The world fields the party section reads by name are all there, at the generator's positions.
  if (select fields from public.hr_hunt_world_shape) is distinct from ${sq(JSON.stringify(r.world.fields))}::jsonb
     or exists (select 1 from unnest(array[${WORLD_FIELDS_READ.unit.map(sq).join(', ')}]) n
                 where not ((select fields->'unit' from public.hr_hunt_world_shape) ? n)) then
    raise exception 'hr_hunt_world_shape.fields is not world-state.js FIELDS'; end if;
  -- ONE consumable lane, at the data file's ms (the food-lane ruling, spec §3.4 #3).
  if (select ms from public.hr_hunt_lanes where lane = 'consumable') is distinct from ${r.lanes.find((x) => x.l === 'consumable').ms} then
    raise exception 'the consumable lane is not consumables.js laneMs'; end if;
  -- Premium may never rest less than free; the core model's curves are live (a Level and a skill both start at 0 XP:
  -- the Level curve's own rows, hr_level_curve, and the skill curve's base).
  if public.hr_hunt_limit('stamina_premium_min') < public.hr_hunt_limit('stamina_free_min')
     or public.hr_hunt_limit('level_cubic') is not null
     or coalesce(public.hr_char_xp_for_level(2), 0) <= 0 or coalesce(public.hr_skill_xp_for_level('melee', 2), 0) <= 0
     or coalesce(public.hr_hunt_limit('armour_slots'), 0) <= 0 then
    raise exception 'the stamina caps or the core model rows are malformed'; end if;
  -- THE DEFENSE BOUND HOLDS A MONSTER'S SPELL (2027-04-15, area spells). hr_hunt_apply_member prices every foe at one block every swing
  -- interval. A spell's landing is one blow taken at the PLAIN rate (a worn shield braces its damage, never its Defense XP), it costs its
  -- caster a whole windup with no swing, and it restarts the swing clock. So the bound holds while the least windup x the block multiple
  -- covers the swing interval; under that, an honest settle of a spell ground is refused value_over. Executed on the rows just written.
  if public.hr_hunt_limit('spell_windup_min_ms') is null or public.hr_hunt_limit('block_mult') is null
     or public.hr_hunt_limit('spell_windup_min_ms') * public.hr_hunt_limit('block_mult') < public.hr_hunt_limit('swing_interval_ms') then
    raise exception 'the least spell windup (%) x block_mult (%) is under the swing interval (%): a spell''s blows outrun the Defense bound',
      public.hr_hunt_limit('spell_windup_min_ms'), public.hr_hunt_limit('block_mult'), public.hr_hunt_limit('swing_interval_ms'); end if;
  -- TAKES (2026-12-23): no weapon type shares a move, a row takes over from one its weapon no longer holds, and once a weapon type.
  select string_agg(ability_id, ', ') into v_t from public.hr_hunt_abilities where cardinality(disciplines) <> 1;
  if v_t is not null then raise exception 'several weapon types share %', v_t; end if;
  select string_agg(a.ability_id, ', ') into v_t from public.hr_hunt_abilities a
   where a.takes is not null and exists (select 1 from public.hr_hunt_abilities b where b.ability_id <> a.ability_id
           and (b.ability_id = a.takes or b.takes = a.takes) and b.disciplines && a.disciplines);
  if v_t is not null then raise exception 'a weapon type holds two answers to one old move: %', v_t; end if;
  -- PAIR (2026-12-23): one early ability and one later, of one weapon type; the early one is no later one itself. A Talent Tree's own ability
  -- (2026-12-26) stands beside a pair as its third.
  select string_agg(a.ability_id, ', ') into v_t from public.hr_hunt_abilities a
   where a.pair is not null and (not exists (select 1 from public.hr_hunt_abilities b where b.ability_id = a.pair and b.pair is null and b.disciplines = a.disciplines)
           or exists (select 1 from public.hr_hunt_abilities c where c.pair = a.pair and c.ability_id <> a.ability_id${treeOwn('c')})${treeOwn('a')});
  if v_t is not null then raise exception 'no pair of one weapon type''s two abilities: %', v_t; end if;
  -- THE AREA ABILITIES AND THE PARTY HEALS (2027-04-15; src/data/abilities.js AREA_TARGETS and target 'party'): each is in the bar's vocabulary,
  -- active, on the lane, disciplines, rune and ammo the data names, so the bar check accepts a slot naming one (Turning Cut, Raking Shot,
  -- Hoarfrost and Spring Tide among them).
${r.abilities.some((a) => a.area) ? `  select want.ability_id into v_t from (values
${r.abilities.filter((a) => a.area).map((a) => `    (${sq(a.id)}, ${sq(a.lane)}, array[${a.disciplines.map(sq).join(', ')}]::text[], ${a.rune ? sq(a.rune) : 'null::text'}, ${a.ammo})`).join(',\n')}
  ) want (ability_id, lane, disciplines, rune, ammo)
   where not exists (select 1 from public.hr_hunt_abilities a where a.ability_id = want.ability_id and a.active and a.lane = want.lane
                       and a.disciplines = want.disciplines and a.rune is not distinct from want.rune and a.ammo = want.ammo)
   order by 1 limit 1;
  if v_t is not null then raise exception 'the area ability % is not in hr_hunt_abilities as the data names it', v_t; end if;` : '  -- (no area ability in the data)'}
  -- CALL OUT, THE MONEY LINE: every called room stands only on rows that pay no XP or coin, only its boss drops (his win's, Tyler 2026-11-14), its rows reach
  -- no roster and no other ground, and it has its travel and its ground.
  if exists (select 1 from public.hr_boss_calls c
              where not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = c.hunt_id)
                 or not exists (select 1 from public.hr_hunt_travel t where t.hunt_id = c.hunt_id and not t.training)
                 or exists (select 1 from public.hr_hunt_ground_spawns s join public.hr_hunt_kill_bounds b on b.monster_id = s.monster_id
                             where s.hunt_id = c.hunt_id and (b.gold_max <> 0 or b.xp_max <> 0 or (b.drops <> '{}'::jsonb and s.monster_id <> c.monster_id)))
                 or exists (select 1 from public.hr_hunt_roster o where o.monster_id = c.monster_id)
                 or exists (select 1 from public.hr_hunt_ground_spawns s where s.monster_id = c.monster_id and s.hunt_id <> c.hunt_id)) then
    raise exception 'a called room pays, or its row reaches a normal hunt'; end if;
  -- WHAT THE PAGE SAYS A WIN CAN DROP IS WHAT THE SETTLE LETS IT DROP: each call's listed ids, a cut read as its base (hr_item_cuts, S-110:
  -- the kill bound names the base and the settle sums the family against it), are exactly its kill bound's, each with whole odds.
  if exists (select 1 from public.hr_boss_calls c join public.hr_hunt_kill_bounds b on b.monster_id = c.monster_id
              where (select coalesce(jsonb_agg(distinct coalesce(ic.base_id, d.value->>'item') order by coalesce(ic.base_id, d.value->>'item')), '[]'::jsonb)
                       from jsonb_array_elements(c.drops) d left join public.hr_item_cuts ic on ic.cut_id = d.value->>'item')
                    is distinct from (select coalesce(jsonb_agg(k order by k), '[]'::jsonb) from jsonb_object_keys(b.drops) k)
                 or exists (select 1 from jsonb_array_elements(c.drops) d
                             where jsonb_typeof(d.value->'ppm') is distinct from 'number' or (d.value->>'ppm') !~ '^[0-9]{1,7}$' or (d.value->>'ppm')::int not between 1 and 1000000)) then
    raise exception 'a call lists a drop its kill bound does not hold, or odds that are not whole parts per million'; end if;
  -- NATURAL WINS BEFORE THE CALL (lane/c-entry-gates): each call's count is its row's own number, on a boss its press's ground fields (so a normal hunt
  -- there is what counts it), never on a called row.
  if exists (select 1 from public.hr_boss_calls c
              where c.wins is distinct from ${r.bossCalls.length ? 'case c.call_id ' + r.bossCalls.map((c) => `when ${sq(c.id)} then ${c.wins}`).join(' ') + ' end' : 0}
                 or not exists (select 1 from public.hr_hunt_ground_spawns s where s.hunt_id = c.from_hunt and s.monster_id = c.boss_id)
                 or exists (select 1 from public.hr_hunt_ground_spawns s where s.monster_id = c.boss_id and s.hunt_id = c.hunt_id)) then
    raise exception 'a call''s natural wins are not the data''s, or are counted on a boss its press''s ground does not field'; end if;
  -- CALL OUT COSTS STAMINA ONLY (Tyler 2026-11-20, balance call 22-8): no call charges gold a fight (the data refuses a fee: gen-hunt-sessions.mjs).
  if exists (select 1 from public.hr_boss_calls c where c.fight_fee <> 0) then
    raise exception 'a call charges gold a fight (Tyler 2026-11-20: Call out costs stamina only)'; end if;
  -- COMBAT TRAINING, THE MONEY LINE: every training ground stands in hr_hunts and hr_hunt_travel with one seat and the dummy alone; the dummy's bound
  -- pays no coin and no drop; no other ground fields it and no roster names it.
  if exists (select 1 from public.hr_training_grounds t
              where not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = t.hunt_id and g.seats = 1 and g.pockets = 1 and g.spawns = 1)
                 or not exists (select 1 from public.hr_hunt_travel v where v.hunt_id = t.hunt_id and not v.training)
                 or not exists (select 1 from public.hr_hunts h where h.hunt_id = t.hunt_id)
                 or exists (select 1 from public.hr_hunt_ground_spawns s where s.hunt_id = t.hunt_id and s.monster_id <> ${sq(r.training.dummy)}))
     or exists (select 1 from public.hr_hunt_kill_bounds b where b.monster_id = ${sq(r.training.dummy)} and (b.gold_max <> 0 or b.drops <> '{}'::jsonb or b.xp_max < 1))
     or not exists (select 1 from public.hr_hunt_kill_bounds b where b.monster_id = ${sq(r.training.dummy)})
     or exists (select 1 from public.hr_hunt_ground_spawns s where s.monster_id = ${sq(r.training.dummy)}
                  and not exists (select 1 from public.hr_training_grounds t where t.hunt_id = s.hunt_id))
     or exists (select 1 from public.hr_hunt_roster o where o.monster_id = ${sq(r.training.dummy)})
     or exists (select 1 from public.hr_hunt_travel v where v.hunt_id = ${sq(r.training.dummy)}) then
    raise exception 'a training ground holds more than its dummy, or the dummy pays, or it stands where it trains nobody'; end if;
  -- THE TRAINING ITEMS, THE MONEY LINE (Tyler 2026-11-14: Crowns-bought goods never trade): every item is its own hr_items row of kind 'training'
  -- and trains a skill a ground trains; a bound row is untradeable, worth nothing, with no gold price and no shop bid; a gold row trades at its
  -- price / ${trainRule.bidShare} as book, and the shop bids at most half its price (buying one to sell it back never pays).
  if exists (select 1 from public.hr_training_gear g
              where not exists (select 1 from public.hr_items i where i.item_id = g.item_id and i.kind = 'training')
                 or not exists (select 1 from public.hr_training_grounds t where t.skill = g.skill)
                 or g.hours_ms % 3600000 <> 0
                 or (g.bound and (exists (select 1 from public.hr_items i where i.item_id = g.item_id and (i.tradeable or i.value <> 0))
                                  or exists (select 1 from public.hr_hunt_vendor_value v where v.item_id = g.item_id)))
                 or (not g.bound and (not exists (select 1 from public.hr_items i where i.item_id = g.item_id and i.tradeable and i.value = g.price / ${trainRule.bidShare})
                                      or not exists (select 1 from public.hr_hunt_vendor_value v where v.item_id = g.item_id and v.unit * 2 <= g.price))))
     or exists (select 1 from public.hr_items i where i.kind = 'training' and not exists (select 1 from public.hr_training_gear g where g.item_id = i.item_id)) then
    raise exception 'a training item is not its catalogue row, a bound one trades or is worth something, or a gold one sells back for more than half'; end if;
  -- KEYED HALLS: every hall stands in hr_hunts, hr_hunt_travel and hr_hunt_grounds (one pocket), its boss among its spawns and on no other ground,
  -- its key a catalogued item, and every row in its room a paying one (a called row never stands in a hall: the kill bounds' CHECK tells them apart).
  if exists (select 1 from public.hr_boss_halls h
              where not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = h.hunt_id and g.pockets = 1)
                 or not exists (select 1 from public.hr_hunt_travel t where t.hunt_id = h.hunt_id and not t.training)
                 or not exists (select 1 from public.hr_hunts u where u.hunt_id = h.hunt_id)
                 or not exists (select 1 from public.hr_items i where i.item_id = h.key_item)
                 or not exists (select 1 from public.hr_hunt_ground_spawns s where s.hunt_id = h.hunt_id and s.monster_id = h.monster_id)
                 or exists (select 1 from public.hr_hunt_ground_spawns s where s.monster_id = h.monster_id and s.hunt_id <> h.hunt_id)
                 or exists (select 1 from public.hr_hunt_ground_spawns s where s.hunt_id = h.hunt_id and s.monster_id ~ '_called$')
                 or exists (select 1 from public.hr_boss_calls c where c.hunt_id = h.hunt_id)) then
    raise exception 'a keyed hall is missing its room, its travel, its key or its boss, or a called row stands in it'; end if;
  -- Every supply, vendor value, ability rune and login reward is a catalogued item;
  -- every named hunt and ground hunt is in hr_hunts; every training id is a
  -- non-boss combat target; every ground spawn has a kill bound.
  if exists (select 1 from public.hr_hunt_supplies s where not exists (select 1 from public.hr_items i where i.item_id = s.item_id))
     or exists (select 1 from public.hr_hunt_vendor_value v where not exists (select 1 from public.hr_items i where i.item_id = v.item_id))
     or exists (select 1 from public.hr_hunt_abilities a where a.active and a.rune is not null
                  and not exists (select 1 from public.hr_items i where i.item_id = a.rune))
     or exists (select 1 from public.hr_premium_login_reward l where l.item_id is not null
                  and not exists (select 1 from public.hr_items i where i.item_id = l.item_id)) then
    raise exception 'a supply, vendor-value, ability-rune or login-reward row names an item hr_items does not have'; end if;
  -- (the Burning Tower's hunt joins hr_hunts only once its one door stands, 2027-05-02-tower-hunts-catalogue.generated.sql, after
  --  2027-04-24-tower-climb.sql: until then the ordinary door's gate refuses what hr_hunts does not name. The world boss's room is never in it.)
  if exists (select 1 from public.hr_hunt_travel t where not t.training and t.hunt_id <> all (array[${r.doorHunts.map(sq).join(', ')}]::text[])
               and not exists (select 1 from public.hr_hunts h where h.hunt_id = t.hunt_id))
     or exists (select 1 from public.hr_hunt_grounds g where g.hunt_id <> all (array[${r.doorHunts.map(sq).join(', ')}]::text[])
                  and not exists (select 1 from public.hr_hunts h where h.hunt_id = g.hunt_id)) then
    raise exception 'a named hunt or a ground hunt is not in hr_hunts'; end if;
  if exists (select 1 from public.hr_hunt_travel t where t.training
               and not exists (select 1 from public.hr_activities a
                                where a.kind = 'combat' and a.activity_id = t.hunt_id and not a.is_boss)) then
    raise exception 'a training id in hr_hunt_travel is not a non-boss combat target'; end if;
  if exists (select 1 from public.hr_hunt_ground_spawns s
               where not exists (select 1 from public.hr_hunt_kill_bounds b where b.monster_id = s.monster_id)) then
    raise exception 'a ground spawns a monster with no kill bound'; end if;
  -- THE DROP BOUNDS (2027-02-10, the Brook Bear): every item a monster of a ground can drop (src/data/monsters.js
  -- over each pocket's whole pack) has, on that ground, the settle's OWN item bound (hr_hunt_apply_instance (4c):
  -- the most rows naming it over the kill bounds of the ground's spawn rows) at least the rows one kill names it.
  -- A 0 here is a hunt the settle refuses value_over on the first such drop.
${r.drops.length ? `  select d.hunt_id || ' ' || d.item_id into v_t from (values
${r.drops.map((d) => `    (${sq(d.hunt)}, ${sq(d.item)}, ${d.need})`).join(',\n')}
  ) d (hunt_id, item_id, need)
   where coalesce((select max(coalesce((b.drops->>d.item_id)::numeric, 0)) from public.hr_hunt_kill_bounds b
                    where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = d.hunt_id)), 0) < d.need
   order by 1 limit 1;
  if v_t is not null then
    raise exception 'the settle''s item bound is under what a monster of the ground drops: % (hunt item)', v_t; end if;` : '  -- (no ground ships: no drop to bound)'}
  -- THE RUNE LADDER (2027-03-08): the items catalogue landed first, every rune of a store row is listed from its bid, and no store rune sells at or under what the shop pays for its rune.
  if (select i.value from public.hr_items i where i.item_id = 'scored_fire_rune') is distinct from ${S_BOOK('scored_fire_rune')} then
    raise exception 'apply 2027-03-08-rune-ladder-items-catalogue.generated.sql first: hr_items.scored_fire_rune is not ${S_BOOK('scored_fire_rune')}'; end if;
  if exists (select 1 from public.hr_hunt_basic_supplies q join public.hr_hunt_vendor_value v on v.item_id = q.partner
              join public.hr_hunt_supplies p on p.item_id = q.partner
             where q.partner like '%_rune' and q.price <= v.unit) then
    raise exception 'a store rune sells at or under the shop''s bid for its own rune'; end if;
  -- THE CRAFT WAGE (2027-02-18): the items catalogue landed first, and the Weighhouse reads the new floor; refined goods are bid at a
  -- fifth of book, and no item a ground can drop lost its bid (a stack the shop will not buy is a stack sell-all leaves in the bag).
  if (select i.value from public.hr_items i where i.item_id = 'iron_bar') is distinct from ${S_BOOK('iron_bar')} then
    raise exception 'apply 2027-02-18-craft-economy-items-catalogue.generated.sql first: hr_items.iron_bar is not ${S_BOOK('iron_bar')}'; end if;
  if (select floor_each from public.hr_market_items where item_id = 'iron_bar') is distinct from ${S_BID('iron_bar')}::bigint
     or (select listable from public.hr_market_items where item_id = 'iron_bar') is not true then
    raise exception 'the Weighhouse does not list an Iron Bar from its new floor'; end if;
  if exists (select 1 from public.hr_hunt_vendor_value v join public.hr_items i on i.item_id = v.item_id
              where v.item_id in ('copper_bar', 'iron_bar', 'steel_bar', 'oak_plank', 'willow_plank', 'timber_beam', 'iron_fitting')
                and v.unit * 5 > i.value) then
    raise exception 'a refined good is bid above a fifth of its book value'; end if;
${r.drops.length ? `  select d.item_id into v_t from (values
${[...new Set(r.drops.flatMap((d) => landsAs(d.item)))].filter((id) => S_BID(id) > 0).map((id) => `    (${sq(id)})`).join(',\n')}
  ) d (item_id)
   where not exists (select 1 from public.hr_hunt_vendor_value v where v.item_id = d.item_id and v.unit >= 1) order by 1 limit 1;
  if v_t is not null then raise exception 'a ground drops % and the shop lost its bid', v_t; end if;` : ''}
  -- NO PLOT MINTS NPC GOLD (1138-plot-sale; the pre-EA Security review part B, B-3): for every crop the server grows, the vendor's bid for its
  -- produce x the most goods one seed grows (its harvests, 1 + regrow_limit for a vine, x (yield_max + the best Garden rung's and the best
  -- companion's farmYield, hr_farm_yield_perk) x the Farming job's set, hr_trade_recipes.out, one where no job presses it) is at most what the
  -- seed costs at the Shop (hr_shop_supply_offers). Read from the server's own catalogues, never the generator's numbers.
  select c.crop_id into v_t from public.hr_crops c join public.hr_hunt_vendor_value v on v.item_id = c.prod_item
   where v.unit::numeric * (1 + case when c.regrows then greatest(0, coalesce(c.regrow_limit, 0)) else 0 end)
         * (c.yield_max + coalesce((select max(p.farm_yield) from public.hr_farm_yield_perk p where p.perk_key like 'garden:%'), 0)
                        + coalesce((select max(p.farm_yield) from public.hr_farm_yield_perk p where p.perk_key like 'companion:%'), 0))
         * coalesce((select max(t.out) from public.hr_trade_recipes t where t.trade = 'farming' and t.face = c.prod_item), 1)
       > coalesce((select o.price from public.hr_shop_supply_offers o where o.item_id = c.seed_item), 0)
   order by 1 limit 1;
  if v_t is not null then raise exception 'a % plot sells to the vendor for more than its seed costs (Security B-3)', v_t; end if;
  -- The Magic-XP bound covers the biggest store drink at one drink a consumable lane (else a settle that
  -- drank the basics it bought is refused as over-bound).
  if public.hr_hunt_limit('drink_mana_per_min_max')
       < (60000 / (select ms from public.hr_hunt_lanes where lane = 'consumable'))
         * (select coalesce(max(mana), 0) from public.hr_hunt_basic_supplies where kind = 'mana') then
    raise exception 'drink_mana_per_min_max is under the store drinks at one per consumable lane'; end if;
  -- No client role reads or writes any of them; no policy exists.
  foreach v_role in array array['anon', 'authenticated'] loop
    foreach v_t in array array[${tableList}] loop
      if has_table_privilege(v_role, 'public.' || v_t, 'select,insert,update,delete,truncate') then
        raise exception '% holds a privilege on %', v_role, v_t; end if;
    end loop;
  end loop;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename in (${tableList})) then
    raise exception 'a policy exists on the hunt-session catalogue'; end if;
end $$;
`;
}

/* The prices the craft-wage self-check pins, from the one source (never typed). */
function S_BOOK(id) { return Math.trunc(Number(ITEMS[id].v)); }
function S_BID(id) { return vendorPriceOf(ITEMS, id); }

/* --selftest: every refusal bites, and the shipped data passes. */
function selftest() {
  catalogueRows();
  const S_TRAINING = { rules: TRAINING_RULES, places: TRAINING_PLACES, skills: TRAINING_SKILLS, homes: PROPERTY_TIERS, ratePm: TRAINING_RATE_PM };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const S = { supplies: clone(SUPPLIES), hunts: clone(HUNTS) };
  const fixtureGround = { g1: { id: 'g1', hunt: HUNTS[0].id, map: 'x', start: [[1, 1]], route: [0], respawnMs: 60000, pullDist: 2,
    pockets: [{ room: [0, 0, 4, 4], spawns: [{ monster: HUNTS[0].spawns[0].monster, x: 2, y: 2 }] }] } };
  const cases = {
    'supply of unknown kind': () => ({ supplies: { ...S.supplies, cooked_shrimp: { ...S.supplies.cooked_shrimp, kind: 'snack' } } }),
    'heal that heals nothing': () => ({ supplies: { ...S.supplies, cooked_shrimp: { ...S.supplies.cooked_shrimp, heals: 0 } } }),
    'supply not an item': () => ({ supplies: { ...S.supplies, not_an_item: { kind: 'heal', essential: true, heals: 3 } } }),
    'buff with an idle type': () => ({ supplies: { ...S.supplies, tomato_soup: { ...S.supplies.tomato_soup, buff: { type: 'gather_speed' } } } }),
    'travel not a multiple of 10': () => ({ hunts: S.hunts.map((h, i) => (i ? h : { ...h, travelS: 25 })) }),
    'travel too long': () => ({ hunts: S.hunts.map((h, i) => (i ? h : { ...h, travelS: 310 })) }),
    'training id collides': () => ({ hunts: [...S.hunts, { ...S.hunts[0], id: 'rat' }] }),
    'vigour back in the end order': () => ({ endOrder: [...END_ORDER, 'vigour'] }),
    'a death XP loss that is not a whole permille': () => ({ deathXpLoss: 0.0205 }),
    'a death XP loss of nothing': () => ({ deathXpLoss: 0 }),
    'more characters at once than slots': () => ({ maxConcurrent: SESSION_CONFIG.maxSlot + 2 }),
    'a world without the mana field the party section reads': () => ({ worldFields: { unit: WORLD_FIELDS.unit.filter(([n]) => n !== 'mana'), world: WORLD_FIELDS.world } }),
    'a stamina cap that is not a whole minute': () => ({ stamina: { free: 8 * 3600000 + 1, premium: 12 * 3600000 } }),
    'a premium cap below the free cap': () => ({ stamina: { free: 12 * 3600000, premium: 8 * 3600000 } }),
    'no stamina cap': () => ({ stamina: { free: 0, premium: 0 } }),
    'a store supply that is an item': () => ({ basics: [...BASIC_SUPPLIES, { ...BASIC_SUPPLIES[0], id: 'cooked_shrimp' }] }),
    'a store price that is not whole gold': () => ({ basics: BASIC_SUPPLIES.map((b, i) => (i ? b : { ...b, price: 2.5 })) }),
    'a store meal sold in a sheaf (only a charge sells one)': () => ({ sheafOf: (b) => (b.kind === 'heal' ? 2 : sheafOf(b)) }),
    'a sheaf that is not whole': () => ({ sheafOf: (b) => (b.kind === 'ammo' ? 1.5 : 1) }),
    'a sheaf of none': () => ({ sheafOf: (b) => (b.kind === 'ammo' ? 0 : 1) }),
    'a sheaf past the column CHECK': () => ({ sheafOf: (b) => (b.kind === 'ammo' ? SHEAF_MAX + 1 : 1) }),
    'a store row served by hunt tier': () => ({ basics: BASIC_SUPPLIES.map((b, i) => (i === 1 ? { ...b, tiers: [1] } : b)) }),
    'a store shot whose partner is no ammo': () => ({ basics: BASIC_SUPPLIES.map((b) => (b.kind === 'ammo' ? { ...b, partner: 'cooked_shrimp' } : b)) }),
    'a supply source with no mine': () => ({ supplySource: { modes: ['store'], default: 'store' } }),
    'an on-empty default that ends the hunt': () => ({ onEmpty: { modes: ['switch', 'end'], default: 'end' } }),
    'an on-empty choice with no end opt-in': () => ({ onEmpty: { modes: ['switch'], default: 'switch' } }),
    'a gold floor default above its max': () => ({ floor: { min: 0, max: 100, default: 300 } }),
    'a default resume that is a hunt': () => ({ defaultResume: { kind: 'combat', id: 'rat' } }),
    'a consumable lane that is not whole sub-steps': () => ({ consumableLaneMs: 1050 }),
    'an ability on an unknown lane': () => ({ abilities: { ...ABILITIES, cleave: { ...ABILITIES.cleave, lane: 'nope' } } }),
    'a default target mode that is no mode': () => ({ defaultTarget: 'loudest' }),
    'combat as a resumable kind': () => ({ resumable: ['gather', 'combat'] }),
    'a manual leave that resumes': () => ({ resumeAfter: ['died', 'left'] }),
    'a ground on an unknown hunt': () => ({ grounds: { g1: { ...fixtureGround.g1, hunt: 'nowhere' } } }),
    'a ground spawning an unknown monster': () => ({ grounds: { g1: { ...fixtureGround.g1,
      pockets: [{ room: [0, 0, 4, 4], spawns: [{ monster: 'dragon_of_nowhere', x: 2, y: 2 }] }] } } }),
    'a party of six': () => ({ partyMax: 6 }),
    'a login reward that is no item': () => ({ loginReward: { item: 'not_an_item', qty: 1 } }),
    'a role key playing a discipline no ability holds': () => ({ roleKeys: { ...ROLE_KEYS, club: { roles: ['melee_dps'], discipline: 'crush' } } }),
    'a shield arm to no role key': () => ({ shieldArm: { ...SHIELD_ARM, sword: 'buckler' } }),
    'a called row that pays XP': () => ({ monsters: { ...MONSTERS, rat_king_called: { ...MONSTERS.rat_king_called, xp: 1 } } }),
    'a called row that pays coin': () => ({ monsters: { ...MONSTERS, rat_king_called: { ...MONSTERS.rat_king_called, gp: [0, 1] } } }),
    /* A CALLED BOSS DROPS HIS OWN TABLE ON A WIN (Tyler 2026-11-14): never off it, never above his ground's rates, never without his call-only piece; an add drops nothing */
    'a called boss dropping off his own table': () => ({ monsters: { ...MONSTERS, rat_king_called: { ...MONSTERS.rat_king_called, drops: [...MONSTERS.rat_king_called.drops, { id: 'iron_sword', ch: 0.05, band: 'scarce' }] } } }),
    'a called boss above his ground\'s rates': () => ({ monsters: { ...MONSTERS, rat_king_called: { ...MONSTERS.rat_king_called, drops: MONSTERS.rat_king_called.drops.map((d) => (d.id === 'kingsgrate' ? { ...d, ch: 0.5 } : d)) } } }),
    'a called boss without his call-only piece': () => ({ monsters: { ...MONSTERS, rat_king_called: { ...MONSTERS.rat_king_called, drops: MONSTERS.rat_king_called.drops.filter((d) => d.id !== 'kingstooth') } } }),
    'a called add that drops': () => ({ monsters: { ...MONSTERS, drain_rat_called: { ...MONSTERS.drain_rat_called, drops: [{ id: 'bones', ch: 1, band: 'common' }] } } }),
    'a called row with a drop bonus': () => ({ monsters: { ...MONSTERS, rat_king_called: { ...MONSTERS.rat_king_called, dropBonus: 2 } } }),
    'a paying row named as a called one': () => ({ monsters: { ...MONSTERS, rat_called: { ...MONSTERS.rat } } }),
    'a called row with an ordinary id': () => ({ monsters: { ...MONSTERS, rat_king_copy: { ...MONSTERS.rat_king_called } } }),
    'a called room fielding a row that pays': () => ({ calledGrounds: { ...CALLED_GROUNDS, millrace_sewer_called: { ...CALLED_GROUNDS.millrace_sewer_called,
      pockets: [{ room: [51, 17, 57, 29], spawns: [{ monster: 'rat_king', x: 55, y: 23 }] }] } } }),
    'a normal ground fielding a called row': () => ({ grounds: { ...OPEN_GROUNDS, mill_cellar: { ...OPEN_GROUNDS.mill_cellar,
      pockets: [{ room: [4, 5, 10, 10], spawns: [{ monster: 'rat_king_called', x: 7, y: 8 }] }, ...OPEN_GROUNDS.mill_cellar.pockets.slice(1)] } } }),
    'a call with no room': () => ({ calls: { ...BOSS_CALLS, ghost: { ...BOSS_CALLS.rat_king, id: 'ghost', hunt: 'nowhere_called' } } }),
    'a called hunt with no call': () => ({ calls: { rat_king: BOSS_CALLS.rat_king } }),
    'a call that costs gold (stamina only, Tyler 2026-11-20)': () => ({ calls: { ...BOSS_CALLS, rat_king: { ...BOSS_CALLS.rat_king, fight: { ...BOSS_CALLS.rat_king.fight, fee: 50 } } } }),
    'a fight that costs no stamina': () => ({ calls: { ...BOSS_CALLS, rat_king: { ...BOSS_CALLS.rat_king, fight: { ...BOSS_CALLS.rat_king.fight, staminaMs: 0 } } } }),
    'the one-fight fee back on a call': () => ({ calls: { ...BOSS_CALLS, rat_king: { ...BOSS_CALLS.rat_king, fee: 10000 } } }),
    'a daily cap on the call (stamina is the limit)': () => ({ callRules: { ...BOSS_CALL_RULES, perDay: 3 } }),
    'a slider with no top': () => ({ callRules: { ...BOSS_CALL_RULES, maxFights: 0 } }),
    /* the page says a win's odds: a row finer than one in a million (on his ground boss's row too, so only the odds' own rule can refuse it) */
    'a called boss with no Level': () => ({ monsters: { ...MONSTERS, rat_king_called: { ...MONSTERS.rat_king_called, level: 0 } } }),
    'odds finer than one in a million on a called table': () => ({ monsters: { ...MONSTERS,
      rat_king: { ...MONSTERS.rat_king, drops: MONSTERS.rat_king.drops.map((d) => (d.id === 'crown_shard' ? { ...d, ch: 0.0140005 } : d)) },
      rat_king_called: { ...MONSTERS.rat_king_called, drops: MONSTERS.rat_king_called.drops.map((d) => (d.id === 'crown_shard' ? { ...d, ch: 0.0140005 } : d)) } } }),
    'a party size on the call (a hero alone may call)': () => ({ callRules: { ...BOSS_CALL_RULES, partyMin: 2 } }),
    /* NATURAL WINS BEFORE THE CALL (lane/c-entry-gates): a whole count of 1 to 1000, on a ground boss the press's ground fields */
    'a call that needs no natural wins': () => ({ calls: { ...BOSS_CALLS, rat_king: { ...BOSS_CALLS.rat_king, wins: 0 } } }),
    'a call that needs no whole count of wins': () => ({ calls: { ...BOSS_CALLS, rat_king: { ...BOSS_CALLS.rat_king, wins: 2.5 } } }),
    'a call counted on his called copy': () => ({ calls: { ...BOSS_CALLS, rat_king: { ...BOSS_CALLS.rat_king, of: 'rat_king_called' } } }),
    'no shield arm (no worn set plays the tank)': () => ({ shieldArm: {} }),
    /* THE DEFENSE BOUND AND A MONSTER'S SPELL: the least windup x block_mult covers the swing interval, and no row winds up faster than the least */
    'a least spell windup the Defense bound does not cover': () => ({ spellWindupMinMs: Math.ceil(COMBAT_BALANCE.tickMs / COMBAT_XP.blockMult) - 100 }),
    'a falls cap past the one the report\'s CHECK is proved at': () => ({ reportFallsMax: 33 }),
    'a falls cap of none': () => ({ reportFallsMax: 0 }),
    'a block multiple that no longer covers a spell\'s windup': () => ({ blockMult: 1 }),
    'a monster spell under the least windup': () => ({ spells: { ...MONSTER_SPELLS, squeal: { ...MONSTER_SPELLS.squeal, windupMs: SPELL_BOUNDS.windupMs[0] - 100 } } }),
    /* COMBAT TRAINING (training.js): the dummy pays nothing and stands only on a training ground; a training ground is one seat and the dummy */
    'a training dummy that pays coin': () => ({ monsters: { ...MONSTERS, yard_dummy: { ...MONSTERS.yard_dummy, gp: [1, 2] } } }),
    'a training dummy that pays XP': () => ({ monsters: { ...MONSTERS, yard_dummy: { ...MONSTERS.yard_dummy, xp: 5 } } }),
    'a second training dummy': () => ({ monsters: { ...MONSTERS, yard_dummy_2: { ...MONSTERS.yard_dummy } } }),
    'a training dummy on a hunting ground': () => ({ grounds: { ...OPEN_GROUNDS, mill_cellar: { ...OPEN_GROUNDS.mill_cellar,
      pockets: [{ room: [4, 5, 10, 10], spawns: [{ monster: 'yard_dummy', x: 7, y: 8 }] }, ...OPEN_GROUNDS.mill_cellar.pockets.slice(1)] } } }),
    'a training ground with two seats': () => ({ trainingGrounds: { ...TRAINING_GROUNDS, training_yard_melee: { ...TRAINING_GROUNDS.training_yard_melee, start: [[66, 68], [65, 68]] } } }),
    'a training ground fielding a monster': () => ({ trainingGrounds: { ...TRAINING_GROUNDS, training_yard_melee: { ...TRAINING_GROUNDS.training_yard_melee,
      pockets: [{ room: [64, 64, 68, 68], spawns: [{ monster: 'yard_dummy', x: 66, y: 66 }, { monster: 'rat', x: 67, y: 66 }] }] } } }),
    'a training share over the whole': () => ({ training: { ...S_TRAINING, rules: { ...S_TRAINING.rules, xpPermille: { ...S_TRAINING.rules.xpPermille, melee: 1001 } } } }),
    'a skill\'s rate over the whole': () => ({ training: { ...S_TRAINING, ratePm: { ...S_TRAINING.ratePm, defense: 1001 } } }),
    'a skill with no rate': () => ({ training: { ...S_TRAINING, ratePm: { melee: 1000, ranged: 1000, magic: 1000 } } }),
    'a free yard': () => ({ training: { ...S_TRAINING, places: { ...S_TRAINING.places, yard: { fee: false } } } }),
    'a session longer than an hours limit': () => ({ training: { ...S_TRAINING, rules: { ...S_TRAINING.rules, maxHours: 25 } } }),
    'a time limit with no cap': () => ({ training: { ...S_TRAINING, rules: { ...S_TRAINING.rules, stopHoursMax: null } } }),
  };
  /* The fixture ground itself must pass (the arm proves the ground path is live). It stands beside the grounds the catalogue's rooms hang off: each call's
     press ground and each OPEN keyed hall's own ground. (Since the Barrow March opened Krell's Hold, a fixture without the hall's ground threw here, before one
     refusal below was played: this selftest was red on set/v0.2.133, measured 2026-11-15, and green again with the hall's ground beside the two calls'.) */
  const roomGrounds = Object.fromEntries([...Object.values(BOSS_CALLS).map((c) => c.from), ...Object.values(OPEN_BOSS_HALLS).map((h) => h.id)].map((id) => [id, OPEN_GROUNDS[id]]));
  catalogueRows({ grounds: { ...fixtureGround, ...roomGrounds } });
  /* ...and the hall path is live in that fixture (lane/c-tower-climb): the same grounds less an open hall's own ground are refused */
  const hallIds = Object.values(OPEN_BOSS_HALLS).map((h) => h.id);
  if (hallIds.length) cases['an open hall whose ground is not served'] = () => ({ grounds: { ...fixtureGround, ...Object.fromEntries(Object.entries(roomGrounds).filter(([id]) => !hallIds.includes(id))) } });
  let bad = 0;
  for (const [name, mk] of Object.entries(cases)) {
    let threw = false;
    try { catalogueRows(mk()); } catch { threw = true; }
    console.log(`  ${threw ? 'ok ' : 'RED'} refuses: ${name}`);
    if (!threw) bad++;
  }
  if (bad) { console.error(`gen-hunt-sessions --selftest: ${bad} refusal(s) did not bite`); process.exit(1); }
  console.log('gen-hunt-sessions --selftest: every refusal bites; shipped data passes');
}

/* GROUND PACKS: a whole file carries the base and the folded packs only (tools/pack/whole.mjs), so a new pack re-issues nothing */
if (isMain(import.meta.url) && wholeViewOrRerun(import.meta.url, OUT_NAME)) {
  if (process.argv.includes('--selftest')) {
    selftest();
  } else {
    const wanted = render();
    if (process.argv.includes('--check')) {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r\n/g, '\n') !== wanted) {
        console.error(`gen-hunt-sessions --check FAILED: ${OUT_NAME} is stale. Run: node tools/gen-hunt-sessions.mjs`);
        process.exit(1);
      }
      console.log('gen-hunt-sessions --check: catalogue matches src/data');
    } else {
      await mkdir(dirname(OUT), { recursive: true });
      await writeFile(OUT, wanted);
      console.log(`wrote ${OUT}`);
    }
  }
}
