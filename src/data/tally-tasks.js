// ════════════════════════════════════════════════════════════════════════
// src/data/tally-tasks.js — TAMSIN'S TALLY: KILL TASKS ON THE HUNT GROUNDS
// (game-designer proposal 2026-10-23, approved by Tyler: "build it")
//
// Tamsin Reeve, the Common's tally-keeper, kept the mill's rats down for thirty
// years; when the rats got a king she started paying others to do it. She
// notches a split tally stick for every kill and pays when you bring your half
// back. One row per task: a monster on one hunt ground, how many to kill, and
// the gold she pays. Her PICK (a piece of gear) is not a row here: it is the next
// Scarce armour piece of that ground in the hero's chosen weight that she has
// not given that hero yet (derived from the loot bands by
// tools/gen-tally-tasks.mjs), skipping a slot the hero already WEARS at that
// piece's gear tier or better, any weight (the tier is gear-tiers.js's, emitted as
// hr_tally_tiers; 2027-04-08-tally-worn.sql, designer 2026-11-11), and once every
// piece is given or worn, the ground's crafting material below, in turn. A piece
// the hero only carries does not move it: her board's line is what she pays
// (2027-02-15-panel-truth.sql).
//
// THE RULES, server-owned (supabase/migrations/2026-12-23-tally-tasks.sql):
//   · taken at her board in town; at most TALLY_RULES.heldMax held per hero;
//     one task per ground + monster
//   · the SERVER counts kills inside the hunt settle, watched or browser closed,
//     for every hero in the instance; never the client
//   · a boss beaten through Call Out counts, his adds don't (1943-tally-called-wins.sql)
//   · paid in the settle that brings the hero back to town (or when the hero
//     visits her in town): gold into the account purse, the pick into the bag
//   · at most TALLY_RULES.paidPerDay paid per hero per server (UTC) day; one
//     finished over that pays the next day
//   · the first row below (the lesson) takes none of the day's pays the first time a hero is paid for it (1420-tally-lesson-free.sql)
//   · "Keep this task" takes it again the moment it pays
//
// THE DAILY BOARD (owner's brief 2026-12-22, backlog-triage brief 2; supabase/migrations/1555-tally-daily-board.sql, the switch
// `tally_daily`, off until its arm file): the board gives a four a reason to pick one ground over another each day.
//   · of a ground's TURNING tasks (`turns: true`) one sits out each UTC day, the next one the day after, so no two days running post
//     the same board. A task the guide sends a hero to (the Cellar's, the Thicket ladder, the Rat King) never sits out
//   · every other ground, in Level order, pays its sealed cache (src/data/ground-caches.js: a pick of one in three) with a task, and the
//     grounds swap sides: of two grounds next to each other one pays it and the other doesn't. ONE cache a hero a UTC day
//   · a task is taken from anywhere, a hunt included; its count starts at the settle window that opens after the take
// The day's rule is the server's (1555's hr_tally_board); tests/tally-daily.mjs says it again in JavaScript and holds the two equal. The client reads her answer.
//
// A task is an evening's goal for a four and at most 2.5 h for a lone hero, whichever way it fights, so three fit
// in a 10 h day, measured (12-targets sections 17 and 22, TL-2), the gold a share of an hour of wage (below). Postgres gets
// hr_tally_tasks / hr_tally_pieces / hr_tally_materials GENERATED from this file
// by `node tools/gen-tally-tasks.mjs` (`--check` fails the build on drift).
//
// HER GOLD ON THE DANGER SCALE IS HOURS OF WAGE (lane/prices-wage-hours, 2026-11-23; 27-formula-overhaul.md E-6, the Coordinator's seam
// with lane/scale-early-grounds): on a ground whose hour pays the wage (a DANGER_GROUNDS row), her gold is the rule above as a formula,
// TALLY_RULES.sharePm of the task's hours (`hoursPm`: TALLY_RULES.taskHoursPm unless a row says) of wage at the
// ground's refLevel, as a list price (src/data/wage.js wageListPrice). Every ground is on the scale, so no row
// names its gold (the old per-ground rows went with the tiers, lane/qa12-design).
//
// PURE ESM. Data and the wage's list price.
// ════════════════════════════════════════════════════════════════════════

import { TOWN_NAME } from './world/town/plan.js';
import { DANGER_GROUNDS } from './danger.js';
import { wageListPrice } from './wage.js';

/** Who keeps the tally. What she says lives in src/data/text/tally.js (first person, one line per state). */
export const TALLY_KEEPER = Object.freeze({
  name: 'Tamsin Reeve',
  /* where her board stands (src/data/world/stations.js `tally`) */
  board: 'Hearth Square',
});

/** The server's limits (hr_tally_config). */
export const TALLY_RULES = Object.freeze({
  heldMax: 3,
  paidPerDay: 3,
  /* her pay on the scale: sharePm of the task's hours of wage (the file's rule, "about 35% of the ground's hourly coin for that hour") */
  sharePm: 350,
  /* the hours of wage her gold is priced at unless the row says (never the count's length: soloPm, fourPm) */
  taskHoursPm: 1000,
  /* The armour weights a hero may ask her for (core-model.js ARMOUR_WEIGHT's values). */
  weights: Object.freeze(['heavy', 'medium', 'light']),
  /* Her default slot order: the next piece is the first slot in this order she has not given yet. */
  slotOrder: Object.freeze(['helmet', 'body', 'pants', 'boots', 'gloves', 'belt']),
});

/* A task row:
     id        [a-z0-9_], stable (held tasks and the ledger name it)
     hunt      a src/data/hunts.js id with a ground (src/data/hunt-grounds.js)
     monster   a monster that spawns on that ground
     label     the monster as the board counts it ("Gray Wolves 112/200")
     count     kills to finish
     party     true: the ground is built for a party (the board says so)
     soloPm, fourPm  how long the count takes a lone hero, [the quickest way, the slowest], and a party of four, thousandths of an hour, what her
               board says (QA pass 12: "2 h" over 20 Turncoats, 3.5 h for a lone shield: the tank and the staff were never in it). MEASURED on the
               real engine (timePm: her first task's one time, 4 to 7 minutes by the way it fights, 12-targets 22.9), tests/tally-hours.mjs plays three rows again (12-targets section 22: the ground's entry Level, its FLOOR kit, the start
               bar, Steady from Depth 1, 2 h x 2 seeds, all six ways, the starter four an hour), to the half hour, 6 minutes' grace. Display only
     turns     true: it takes turns on the daily board with the ground's other turning tasks (two at least); left out, it is posted every day
     daily     true: a row that came with the daily board, never posted while its switch is off
     fourPm alone (soloPm null) is a count set for a four (owner 2026-12-12: nothing is tuned on a lone hero): a hero alone reads no time
     piecesFrom (optional) a hunt id: her pieces on this task are that ground's Scarce set, not its own (the Glade: lane/b-rulings-1102)
     Her materials, once every Scarce piece of the ground is given, are src/data/tally-materials.js: the client never reads them */
/* a ground on the scale pays the wage at its refLevel, so her gold is a share of the task's hours of it (a task on a ground off the scale, none today, has
   none: validateTallyTasks refuses it) */
const onScale = (hunt) => (Object.prototype.hasOwnProperty.call(DANGER_GROUNDS, hunt) ? DANGER_GROUNDS[hunt] : null);
function goldOf(r, hoursPm) {
  const g = onScale(r.hunt);
  return g && Number.isInteger(g.refLevel) ? wageListPrice(Math.round((TALLY_RULES.sharePm * hoursPm) / 1000), g.refLevel) : 0;
}
/* how long a count is to hunt unless its row says (above) */
const BOARD_HOURS = { soloPm: Object.freeze([1500, 2500]), fourPm: 500 };
const row = (r) => {
  const hoursPm = r.hoursPm || TALLY_RULES.taskHoursPm;
  return Object.freeze({ ...BOARD_HOURS, ...r, hoursPm, gold: goldOf(r, hoursPm) });
};

export const TALLY_TASKS = Object.freeze([
  /* THE FIRST TASK FINISHES INSIDE THE FIRST HUNT (designer 2026-11-10, lane/d-first-ten-minutes, played: 120 took 27 minutes of a ground the game
     sends a hero out of at 16). Three fresh heroes had 24 to 29 rats at hunt minute 5 to 6 (rats are 61% of the Cellar's kills). 25 gp for 25 rats is
     the old 100 for 120 per rat, and her three pays a day cap it. Her Cellar piece is a helmet in every weight, worn at Level 1.
     THE COUNT FITS THE CELLAR'S EXIT (audit 2026-11-29b B-02, lane/b-tally-work): the Cellar ends itself at Level 5 and refuses re-entry, so a
     count it cannot reach is a task no hero finishes (tests/tally-first-task-fits.mjs holds the measured kills to the exit).
     18 SINCE lane/newcomer-1217 (2026-12-17): the first hour's quicker Levels (LEVEL_HOURS.firstS 36 -> 20) end the Cellar at 37 kills, 28 of them
     rats, whichever of the six ways to fight, so the 30 set on 12-08 was never finished and its 420 gp and helmet were lost. 18 lands at about 4 to 7
     minutes (tests/tally-hours.mjs TH-4). The gold stays the 90 hours-pm task's.
     2 SINCE THE FIVE ROOMS (2026-12-25): the Cellar is one walk with three Giant Rats in it, so the 9 could never be finished; played in 0.9 to 2.0 minutes. */
  row({ id: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', label: 'Giant Rats', count: 2, hoursPm: 90, party: false, soloPm: null, timePm: 25 }),
  /* THE THICKET LADDER (designer 2026-12-09, lane/d-tally-pacing; live audit 12-07 P3: after the rats every task was 1.5 to 2.5 h alone). A new
     hero plays the Thicket from Level 8 to about 14 (tools/balance-sim/life.mjs --policy new, Steady: 8 h there), so her next three tasks stand
     on it, each a step longer than the last: the pups about a quarter hour, the wolves about an hour, the Briarcoats an hour and more. Played on
     the real engine (tests/tally-ladder.mjs, the new hero as life.mjs plays it, the quickest and the slowest way): the pups 0.05 to 0.5 h, the
     wolves 0.5 to 1.2 h, the Briarcoats 0.8 to 1.8 h of the hunt they are taken at. The gold is each one's hours of wage (hoursPm).
     A four is through them in 3, 7 and 12 minutes at Level 8, so its times are minutes, never the half hour (played 2026-12-23: 18 wolves in 8 min).
     18 wolves since the Thicket opens at 8 (Tyler 2026-12-22; 20 took a lone tank 1.3 to 1.4 h there), her gold the same. */
  row({ id: 'thicket_gray_whelps', hunt: 'meadowbrook_thicket', monster: 'gray_whelp', label: 'Gray Wolf Pups', count: 10, hoursPm: 300, party: false, soloPm: [250, 500], fourPm: 50 }),
  row({ id: 'thicket_gray_wolves', hunt: 'meadowbrook_thicket', monster: 'gray_wolf', label: 'Gray Wolves', count: 18, hoursPm: 800, party: false, soloPm: [500, 1000], fourPm: 150 }),
  row({ id: 'thicket_briarcoats', hunt: 'meadowbrook_thicket', monster: 'briarcoat_wolf', label: 'Briarcoat Wolves', count: 12, hoursPm: 1200, party: false, soloPm: [500, 1500], fourPm: 200 }),
  /* Wickstead, the solo 8-18 ground, had no task: from the Thicket to the Glade a lone hero had only the wolves (designer
     2026-10-31, lane/b-core-loop-20h). The deserters who burned the farm. Played at Levels 10-16: ~50 Turncoats of the
     ground's ~600 kills an hour and ~2,200 gp of coin an hour, so 50 is about an hour and 780 gp about 35% of it. Her
     first picks here are the Iron Platebody and Platelegs (its Scarce rows), worn at 15: a goal for Levels 8-14. */
  /* piecesFrom the Glade (lane/scale-grounds-sweep): Wickstead drops bronze since 12-targets 8.3, so her Wickstead pieces are iron's, the hand-up a tier
     over the ground's own as the Glade's are the Warrens' */
  row({ id: 'wickstead_turncoats', hunt: 'wickstead', monster: 'turncoat', label: 'Turncoats', count: 12, party: false, turns: true, piecesFrom: 'mosslight_glade' }),
  /* The designer's Sewer materials (2026-10-23). */
  row({ id: 'sewer_rat_king', hunt: 'millrace_sewer', monster: 'rat_king', label: 'the Rat King', count: 5, party: true, soloPm: [1000, 1500], fourPm: 1000 }),
  /* THE LEVEL 18-30 GOAL (designer 2026-11-02, lane/b-rulings-1102): no ground offered a new piece from 18 to 30, and the Glade drops Iron about hourly, so her
     Iron here paid nothing a hero lacked. She pays the Steel set instead, once each, worn at 30: a set to finish before the Warrens. Steel bids 0.14 of book
     (10-23), so it is no faucet, and paid-per-day caps it. */
  row({ id: 'glade_poachers', hunt: 'mosslight_glade', monster: 'glade_poacher', label: 'Glade Poachers', count: 24, party: false, turns: true, fourPm: 400, piecesFrom: 'coppercap_warrens' }),
  row({ id: 'warrens_goblin_diggers', hunt: 'coppercap_warrens', monster: 'goblin_digger', label: 'Goblin Diggers', count: 30, party: true, turns: true, soloPm: [1000, 2000], fourPm: 400 }),
  /* THE BARROW MARCH (designer 2026-11-15, lane/d-audit-balance-2; the playthrough audit's F28: at Level 87 her board offered nothing above the
     Warrens' Level 32). One task a March ground, five rows, which is the sample and the set. MEASURED on the real settle
     (`node tools/balance-sim/audit-table.mjs tally`, a lone tank at each floor, 2 h): the count is that monster's kills in about an hour, the gold
     35% of that hour's coin. Kills an hour, coin an hour: Fordsunk 39.5, 7,303; Mudlarks 45, 8,680; Stokers 35, 11,091; Gatekeepers 19.5, 12,248.
     The Barrows are built for a group (a lone tank kills 14.5 Barrow Knights an hour, a four 83.5), so its 30 is two hours alone and 22 minutes
     in a four, as the Warrens' 30 Diggers are, and its gold sits between its neighbours'.
     HER PICK IS THE NEXT TIER WHERE THE HERO CAN'T GET IT YET, the Glade's rule (2026-11-02): the Slake (50 to 65) pays the Barrows' Rune,
     Wyvernhide and Sorcerer pieces, worn at 60, a set to finish before the Barrow Knights (a Level 55 hero in the tier under dies there on weak
     food: F14); the Pyre Field (70 to 90) pays the Hold's Emberforged, Dragonhide and Archmage pieces, worn at 75, which drop nowhere under the
     Hold's Level 85. The Ford, the Barrows and the Hold pay their own ground's pieces. She still skips a slot the hero wears at that tier or
     better, and her three pays a day cap all of it (11,570 gp a day at the most, against the 110,000 a hero earns in 12 hunted hours there).
     Her materials are what the March's own crafts take: Grave Dust for the tempering salts worn gear asks for from Level 45
     (src/data/temper.js), Big Bones and Coal for the forge. The Gatekeeper is the Hold's Hall Key carrier, so her task there counts the
     monster a hero is already hunting. */
  row({ id: 'ford_fordsunk', hunt: 'hasks_ford', monster: 'fordsunk', label: 'Fordsunk', count: 30, party: false }),
  row({ id: 'slake_mudlarks', hunt: 'the_slake', monster: 'mudlark', label: 'Mudlarks', count: 32, party: false, piecesFrom: 'muster_barrows' }),
  row({ id: 'barrows_barrow_knights', hunt: 'muster_barrows', monster: 'muster_knight', label: 'Barrow Knights', count: 25, party: true }),
  row({ id: 'pyre_stokers', hunt: 'pyre_field', monster: 'stoker', label: 'Stokers', count: 28, party: false, piecesFrom: 'krells_hold' }),
  row({ id: 'hold_gatekeepers', hunt: 'krells_hold', monster: 'gatekeeper', label: 'Gatekeepers', count: 15, party: false, fourPm: 1000 }),
  /* THE DAILY BOARD'S NINE (2026-12-22; owner: "let's start cranking"): three tasks a ground from Wickstead to the Warrens, so one can sit out. Each
     count is half an hour of a FOUR's kills on the real engine (tools/balance-program/redesign/held-four.mjs: tank, bow, mage, healer, the
     ground's entry Level, its floor kit, Steady, 2 h x 2 seeds): Barn Spiders 71 an hour, Orchard Boars 20, Walking Vines 98, Brook Bears 19.5,
     Deserters 145, Bowmen 70, Pit Drowned 53.5, Skulkers 106, Foremen 16. The same four put Turncoats at 30, Poachers at 87 and Diggers at 97,
     which is where those rows' party times come from. BELLSTONE CUT had no task. It drops iron, so she pays Steel there as she does at the
     Glade, worn at 30 (each piece once a hero, whichever ground pays it first). */
  row({ id: 'wickstead_barn_spiders', hunt: 'wickstead', monster: 'barn_spider', label: 'Barn Spiders', count: 35, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'mosslight_glade' }),
  row({ id: 'wickstead_orchard_boars', hunt: 'wickstead', monster: 'orchard_boar', label: 'Orchard Boars', count: 8, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'mosslight_glade' }),
  row({ id: 'glade_walking_vines', hunt: 'mosslight_glade', monster: 'walking_vine', label: 'Walking Vines', count: 50, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'coppercap_warrens' }),
  row({ id: 'glade_brook_bears', hunt: 'mosslight_glade', monster: 'brook_bear', label: 'Brook Bears', count: 8, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'coppercap_warrens' }),
  row({ id: 'bellstone_deserters', hunt: 'bellstone_cut', monster: 'banded_deserter', label: 'Banded Deserters', count: 70, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'coppercap_warrens' }),
  row({ id: 'bellstone_bowmen', hunt: 'bellstone_cut', monster: 'turncoat_bowman', label: 'Turncoat Bowmen', count: 35, party: false, turns: true, daily: true, soloPm: null, fourPm: 650, piecesFrom: 'coppercap_warrens' }),
  row({ id: 'bellstone_pit_drowned', hunt: 'bellstone_cut', monster: 'pit_drowned', label: 'Pit Drowned', count: 26, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'coppercap_warrens' }),
  row({ id: 'warrens_goblin_skulkers', hunt: 'coppercap_warrens', monster: 'goblin_skulker', label: 'Goblin Skulkers', count: 50, party: false, turns: true, daily: true, soloPm: null }),
  row({ id: 'warrens_foremen', hunt: 'coppercap_warrens', monster: 'hobgoblin_foreman', label: 'Hobgoblin Foremen', count: 8, party: false, turns: true, daily: true, soloPm: null, fourPm: 650 }),
  /* THE GROUNDS WITH NO TASK (2026-12-27): eleven open grounds had none, four of them under Level 85 and every one past it, so a hero at 95 was
     offered the Hold's Gatekeepers and nothing after. Counted as the nine above are: half an hour of a FOUR's kills (held-four.mjs, the ground's entry
     Level, its floor kit, the start bar, Steady, 1 h x 2 seeds). Kills an hour: Lost Visitors 132, Rosehips 31, Topiary Bulls 18, Slaglings 150,
     Goblin Coalers 83, Turncoat Smelters 18, Ice Blocks 134, Ice Cutters 74, Frozen Pikemen 37, Ogre Buckers 128, Ogre Hurlers 56, Camp Boars 69. Real
     parties on Bold at Depth 25 (tools/real-parties) take 15 to 45 minutes over any of the nineteen. Three a ground to Level 69, so one sits out a day.
     HER PIECES are the next tier where the ground drops the one a hero already wears: the Maze pays Steel (worn at 30), the Icehouse the Barrows'
     Mithril (50), the Fell the Pyre Field's Rune (70). The Smelter pays its own Steel, as the Warrens do. */
  row({ id: 'quickthorn_visitors', hunt: 'quickthorn_maze', monster: 'lost_visitor', label: 'Lost Visitors', count: 65, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'coppercap_warrens' }),
  row({ id: 'quickthorn_rosehips', hunt: 'quickthorn_maze', monster: 'rosehip', label: 'Rosehips', count: 16, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'coppercap_warrens' }),
  row({ id: 'quickthorn_topiary_bulls', hunt: 'quickthorn_maze', monster: 'topiary_bull', label: 'Topiary Bulls', count: 9, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'coppercap_warrens' }),
  row({ id: 'smelter_slaglings', hunt: 'greenfire_smelter', monster: 'slagling', label: 'Slaglings', count: 75, party: false, turns: true, daily: true, soloPm: null }),
  row({ id: 'smelter_goblin_coalers', hunt: 'greenfire_smelter', monster: 'goblin_coaler', label: 'Goblin Coalers', count: 40, party: false, turns: true, daily: true, soloPm: null }),
  row({ id: 'smelter_turncoats', hunt: 'greenfire_smelter', monster: 'turncoat_smelter', label: 'Turncoat Smelters', count: 9, party: false, turns: true, daily: true, soloPm: null }),
  row({ id: 'icehouse_ice_blocks', hunt: 'the_icehouse', monster: 'ice_block', label: 'Ice Blocks', count: 65, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'muster_barrows' }),
  row({ id: 'icehouse_ice_cutters', hunt: 'the_icehouse', monster: 'ice_cutter', label: 'Ice Cutters', count: 36, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'muster_barrows' }),
  row({ id: 'icehouse_frozen_pikemen', hunt: 'the_icehouse', monster: 'frozen_pikeman', label: 'Frozen Pikemen', count: 18, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'muster_barrows' }),
  row({ id: 'fell_ogre_buckers', hunt: 'hobbs_fell', monster: 'ogre_bucker', label: 'Ogre Buckers', count: 60, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'pyre_field' }),
  row({ id: 'fell_ogre_hurlers', hunt: 'hobbs_fell', monster: 'ogre_hurler', label: 'Ogre Hurlers', count: 28, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'pyre_field' }),
  row({ id: 'fell_camp_boars', hunt: 'hobbs_fell', monster: 'camp_boar', label: 'Camp Boars', count: 34, party: false, turns: true, daily: true, soloPm: null, piecesFrom: 'pyre_field' }),
  /* PAST LEVEL 85, one a ground, as the March has: Ash Sowers 77 an hour, Hide Slingers 48, Quicklime Wights 53, Moss Hags 58, Kobold Lampers 47,
     Dead Colliers 83, Body-Takers 130. The Ash Gardens pay the Tanyards' Emberforged set, worn at 90. The four grounds from Sallow Moss on drop no armor
     of their own, so they pay that set to a hero who still lacks a piece of it, and their materials to everyone else. */
  row({ id: 'ash_sowers', hunt: 'ash_gardens', monster: 'ash_sower', label: 'Ash Sowers', count: 38, party: false, daily: true, soloPm: null, piecesFrom: 'the_tanyards' }),
  row({ id: 'tanyards_hide_slingers', hunt: 'the_tanyards', monster: 'hide_slinger', label: 'Hide Slingers', count: 24, party: false, daily: true, soloPm: null }),
  row({ id: 'kilns_quicklime_wights', hunt: 'lime_kilns', monster: 'quicklime_wight', label: 'Quicklime Wights', count: 26, party: false, daily: true, soloPm: null }),
  row({ id: 'moss_hags', hunt: 'sallow_moss', monster: 'moss_hag', label: 'Moss Hags', count: 28, party: false, daily: true, soloPm: null, piecesFrom: 'the_tanyards' }),
  row({ id: 'delvings_kobold_lampers', hunt: 'cobalt_delvings', monster: 'kobold_lamper', label: 'Kobold Lampers', count: 24, party: false, daily: true, soloPm: null, piecesFrom: 'the_tanyards' }),
  row({ id: 'charwood_dead_colliers', hunt: 'charwood', monster: 'dead_collier', label: 'Dead Colliers', count: 40, party: false, daily: true, soloPm: null, piecesFrom: 'the_tanyards' }),
  row({ id: 'gallowgate_body_takers', hunt: 'gallowgate', monster: 'body_taker', label: 'Body-Takers', count: 65, party: false, daily: true, soloPm: null, piecesFrom: 'the_tanyards' }),
]);

/** What each task does on the daily board: { id: { turns, sits, groundOrd, cache } }. `turns` how many tasks of its ground take turns (null:
    posted every day), `sits` its place among them, `groundOrd` its ground's place in Level order, `cache` the ground may pay its cache (never
    the first task's: the lesson hunt ends itself). The generator writes these as the server's columns. Pure. */
export function boardFacts(tasks = TALLY_TASKS) {
  const lvl = (h) => DANGER_GROUNDS[h].entryLevel;
  const grounds = [...new Set(tasks.map((t) => t.hunt))].filter((h) => h !== tasks[0].hunt).sort((a, b) => lvl(a) - lvl(b) || (a < b ? -1 : 1));
  const out = {};
  for (const t of tasks) {
    const turning = tasks.filter((x) => x.hunt === t.hunt && x.turns === true);
    out[t.id] = Object.freeze({ turns: t.turns === true ? turning.length : null, sits: t.turns === true ? turning.indexOf(t) : null,
      groundOrd: grounds.indexOf(t.hunt) + 1, cache: t.hunt !== tasks[0].hunt });
  }
  return Object.freeze(out);
}

/** The task row of an id, or null. */
export function tallyTask(id) {
  return TALLY_TASKS.find((t) => t.id === id) || null;
}

/**
 * Every problem with the rows, as strings (empty = valid). The ground checks
 * (the hunt has a ground, the monster spawns on it, the pieces) are the
 * generator's, which reads the grounds and the loot bands.
 * @param {object} refs  { monsters, items, hunts: [{id}] }
 * @param {object[]} rows  the task rows with their materials (src/data/tally-materials.js tallyRows; the generator's selftest hands a patched copy)
 * @param {object} [rules]   the rules (default TALLY_RULES)
 */
export function validateTallyTasks(refs, rows, rules = TALLY_RULES) {
  const out = [];
  const ids = new Set();
  const pairs = new Set();
  const hunts = new Set((refs.hunts || []).map((h) => h.id));
  const known = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  if (!Number.isInteger(rules.heldMax) || rules.heldMax < 1 || rules.heldMax > 3) out.push('heldMax must be 1..3 (the place column)');
  if (!Number.isInteger(rules.paidPerDay) || rules.paidPerDay < 1 || rules.paidPerDay > 3) out.push('paidPerDay must be 1..3 (the claim ordinal)');
  if (new Set(rules.slotOrder).size !== rules.slotOrder.length) out.push('slotOrder repeats a slot');
  for (const t of rows) {
    const at = 'task ' + JSON.stringify(t.id);
    if (!/^[a-z0-9_]{1,40}$/.test(String(t.id))) out.push(at + ': bad id');
    if (ids.has(t.id)) out.push(at + ': duplicate id');
    ids.add(t.id);
    if (!hunts.has(t.hunt)) out.push(at + ': hunt ' + t.hunt + ' is no hunt');
    if (!known(refs.monsters, t.monster)) out.push(at + ': monster ' + t.monster + ' is no monster');
    if (pairs.has(t.hunt + '|' + t.monster)) out.push(at + ': a second task for the same ground and monster');
    pairs.add(t.hunt + '|' + t.monster);
    if (typeof t.label !== 'string' || t.label.length < 3 || t.label.length > 32) out.push(at + ': label must be 3..32 characters');
    if (!Number.isInteger(t.count) || t.count < 1 || t.count > 100000) out.push(at + ': count must be 1..100000');
    if (!Number.isInteger(t.gold) || t.gold < 1 || t.gold > 1000000) out.push(at + ': gold must be 1..1000000');
    if (t.turns === true && rows.filter((x) => x.hunt === t.hunt && x.turns === true).length < 2) out.push(at + ': takes turns alone, so some days its ground posts nothing');
    if (typeof t.party !== 'boolean') out.push(at + ': party must be a boolean');
    if (!Array.isArray(t.materials) || !t.materials.length || t.materials.length > 6) out.push(at + ': 1..6 materials');
    for (const m of t.materials || []) {
      if (!known(refs.items, m.item)) out.push(at + ': material ' + m.item + ' is no item');
      if (!Number.isInteger(m.qty) || m.qty < 1 || m.qty > 100) out.push(at + ': material ' + m.item + ' qty must be 1..100');
    }
  }
  return out;
}
