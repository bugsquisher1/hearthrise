// tests/balance-calibration.mjs — THE SIMULATOR REPRODUCES REAL HUNTS (lane/d-balance-audit, Tyler 2026-11-19: "rebuild the audit auto
// hunts to make sure what we are testing is accurate to the game").
//
// Every balance number on the board comes from tools/balance-sim. This guard holds the simulator to recorded play: the hunts in
// tests/fixtures/balance-calibration.json (real parties, aggregated and anonymous: seats by index, rates an hour, a date) are replayed on
// the real engine with each seat's own XP, worn set, bar, options and stock (tools/balance-sim/calibrate.mjs), and what the simulator
// answers an hour must land on what the server's tally recorded.
//
//   BC-1  the fixture is anonymous: no id, name, clock time or account key anywhere in it
//   BC-2  the judged sample is not thin: a four and a lone hero, 25 hero-hours or more
//   BC-3  each judged hunt, replayed, lands inside TOL on every metric (kills, Level XP, coin, dealt, taken, healed, store gold, deaths)
//   BC-4  the PLAYED profile (played.mjs: how a hero is dressed and barred when a cell doesn't name its own) lands inside PLAYED_TOL on the
//         recorded parties, with the recorded skills. The plain harness hero's gap is printed beside it and never judged: it is the
//         measured distance between an untouched hero and a real one (kills 0.55-0.83x, taken 1.4-2.4x on 2026-11-19).
//   BC-5  in each judged party, every SEAT takes its recorded share of the party's damage, within SEAT_SHARE_PTS points (lane/d-audit-fixes-sim,
//         the board's fix 8). The party's sum can land while the wrong hero bleeds: the harness entered a party by role NAME (healer, mage,
//         melee_dps, ranger) where the server enters one player's heroes by slot, so the Krell's Hold Lookout, who shoots the hero farthest
//         back at the pull, shot the replay's Ranger (18% of the party's damage) where the tally had the Healer taking 25%, and BC-3 saw a
//         party total within 3%. play-ground.mjs memberKey now enters in seat order: every seat lands within a point of its record.
//   BC-6  the SKILL LINES (skill-lines.mjs: the skills a career gives a hero at its Level, which a played cell plays when it names none) sit on
//         the recorded heroes: each recorded hero's main skill within LINE_PTS levels of its line at its Level ('alone' for a hero alone, 'party'
//         for a party's seat). The old harness hero (every skill at its Level) reads a Level 72 party hero's main skill 72 against 56-59.
//         The lines are the ones measured on the curve the recordings were made on (the geometric careers, frozen, for every recording before
//         the Level clock; the live clock careers for a recording made on it): two curves never meet in one comparison.
//   BC-7  a shift declared here that covers Krell's Hold and is dated on or after the balance guard's real Krell four (tools/balance-program
//         model.mjs REAL_KRELL_FOUR.read) is restated on that four too (REAL_KRELL_FOUR_SHIFTS, the same `why`, measured on K1's own cell):
//         otherwise K1 compares the harness on today's engine with a hunt another engine paid, and a formula change reads as the harness
//         closing on real play (lane/c-engine-reds: the to-hit ratio and the spell rule moved K1's Level XP 0.83 -> 1.06 with no harness change).
//
// JUDGED = `kit: 'held'` (the hunt began after the hero's last setup change, so today's worn set and bar are the ones it hunted in) and
// an hour or more long. The other samples are context: `node tools/balance-sim/calibrate.mjs --run` prints them all.
//
// TOL, AND WHY (measured 2026-11-19, six seed sets of 2 h on each judged hunt): the dice move kills, Level XP, coin and damage dealt by
// 1-3%, damage taken by up to 7%, healing and store gold by about 10%; a seat's start is rebuilt from today's XP minus its later hunts,
// which reads up to a Level high (about +3-5% on the first four). So: 10% on the four that follow kill speed, 15% on damage taken, 25% on
// healing done (where the hunt healed 5,000 an hour or more), 40% on store gold (where it spent 2,000 an hour or more: the carried stock is
// an hour's average, not the bag's real order), and no more than one death in four party-hours where the record has none.
//
// A BALANCE CHANGE MADE ON PURPOSE moves the simulator off a hunt recorded before it. Such a change adds its measured shift to
// DECLARED_SHIFTS in the same commit (what the change does to each metric on these very hunts), and the next export replaces the fixture.
// A red here with no declared shift is the simulator, the engine or the data drifting from what players really got.
//
//   node tests/balance-calibration.mjs            the guard
//   node tests/balance-calibration.mjs --mutate   plants each drift below and proves the guard turns red on it
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job economy-selftests, step "Balance calibration — the simulator against recorded hunts"):
//  THE SIMULATOR REPRODUCES REAL HUNTS (Tyler 2026-11-19: "rebuild the audit auto hunts to make sure what we are testing is
//  accurate to the game"): the recorded parties in tests/fixtures/balance-calibration.json (aggregated, anonymous) replayed on
//  the real engine with each seat's own XP, kit, bar and stock must land on the server's tally: 10% on kills, Level XP, coin
//  and damage dealt, 15% on damage taken, 25% on healing, 40% on store gold, no deaths where the record has none; and the
//  played profile (tools/balance-sim/played.mjs) within 20%. A balance change made on purpose declares its shift in the
//  guard. --mutate: monsters harder, more HP, more XP, more coin, the recorded bars ignored, a bent record, the played
//  profile lost, an account key or a stored slot id in the fixture, nothing judged.
import { readFileSync } from 'node:fs';
import { run, FIXTURE } from '../tools/balance-sim/calibrate.mjs';
import { loadCellRunner } from '../tools/balance-sim/cell.mjs';
import { loadLines, skillsAt, AS_MEASURED, madeOn } from '../tools/balance-sim/skill-lines.mjs';
import { geometricWalk } from '../tools/lib/geometric-curve.mjs';
import { charLevelFromXp, skillLevelFromXp } from '../src/core/xp.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { HUNT_INDEX } from '../src/data/hunts.js';
import { REAL_KRELL_FOUR, REAL_KRELL_FOUR_SHIFTS } from '../tools/balance-program/model.mjs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TOL = Object.freeze({
  killsPerH: { pct: 10 }, levelXpPerH: { pct: 10 }, coinPerH: { pct: 10 }, dealtPerH: { pct: 10 },
  takenPerH: { pct: 15, min: 2000 }, healedPerH: { pct: 25, min: 5000 }, storePerH: { pct: 40, min: 2000 },
});
export const PLAYED_TOL = Object.freeze({ killsPerH: { pct: 20 }, levelXpPerH: { pct: 20 }, takenPerH: { pct: 25, min: 2000 } });
/* one death in four party-hours (the replay is 2 seeds of 2 h), as a rate summed over the party's seats */
const DEATHS_OVER = 0.26;
/* BC-5: a seat's share of its party's damage taken, sim against the record, in points (measured 2026-11-19 on the two Krell's Hold fours: every
   seat within 1 point once the party enters in seat order; 7 to 25 points apart when it entered by role name). Judged where the party took
   TAKEN_MIN an hour or more. */
const SEAT_SHARE_PTS = 10;
const TAKEN_MIN = 10000;
/* BC-6: a recorded hero's main skill against its skill line, in levels (set from the measure below the header) */
const LINE_PTS = 6;
const GEO = geometricWalk();
/* THE LINES ON THE CURVE THE RECORDINGS WERE MADE ON (lane/refhero-recut, 2026-11-27): the live snapshot (skill-lines.json) is the careers on
   the Level clock now (12-targets 8.5 item 2), and every recorded hero earned its skills on the geometric curve, so BC-6 reads the careers
   measured on that curve (skill-lines-geometric.json, frozen) against them. A recording made on the clock reads the live lines; until one
   exists the clock's lines have no recorded hero to sit on (the playtest's) */
const SKILL_LINES = loadLines();
const GEOMETRIC_LINES = loadLines(resolve(dirname(fileURLToPath(import.meta.url)), '..', 'tools', 'balance-sim', 'skill-lines-geometric.json'));
export const linesFor = (fx) => (fx.skillCurve === 'time' ? SKILL_LINES : GEOMETRIC_LINES);
const HOURS = 2, SEEDS = 2;

/* DECLARED SHIFTS: [{ after: 'YYYY-MM-DD' (hunts recorded on or before it), grounds?: [ground id] (only hunts on these; every ground when
   absent), why, mult: { metric: x }, played?: { metric: x }, seatPts?: [points, a seat] }]. The recorded rate is multiplied by `mult` before it is judged, and BC-5 adds
   `seatPts` to each seat's recorded share of the party's damage (a change that moves who bleeds, measured sim over sim the same way). Measured on this fixture, by
   `calibrate.mjs --run --monsters ...` or the change's own before/after run. A change that moves one ground's hunts (a spell, a row) names it:
   a multiplier pooled over grounds it moves differently fits none of them (lane/d-harder-monsters: the step moved the Warrens' lone store
   bill x1.08 and Krell's fours' x1.6, so one row pooled over both left Krell's over the line once his Hold's own spell came on top). */
export const DECLARED_SHIFTS = Object.freeze([
  /* MONSTERS A LITTLE HARDER (Tyler 2026-11-19, lane/d-harder-monsters; balance-sheet.js STAT_FORMULA): blows and HP x1.1, XP a point x0.96
     (the pace of record holds), the Cellar's XP fit 1.22. MEASURED on this fixture's three judged hunts: `calibrate.mjs --run --hours 2
     --seeds 2` on set/v0.2.142 (00205fa4a) and on the change merged over it (Hot Pitch off), sim over sim, within each ground the geometric mean of
     its hunts' own shifts: the Warrens alone, and Krell's two Deadly fours, whose store bills moved x1.90 and x1.46 (the Healer's mana and the
     tank's food follow the blows; a summed pool fits the bigger spender alone and left the other x1.40 over its record). */
  Object.freeze({ after: '2026-11-18', grounds: Object.freeze(['coppercap_warrens']), why: 'monsters a little harder: STAT_FORMULA blows and HP x1.1 (Tyler 2026-11-19), XP a point x0.96',
    mult: Object.freeze({ killsPerH: 0.908, levelXpPerH: 0.955, coinPerH: 0.971, dealtPerH: 1.005, takenPerH: 1.084, healedPerH: 1.138, storePerH: 1.077 }) }),
  Object.freeze({ after: '2026-11-18', grounds: Object.freeze(['krells_hold']), why: 'monsters a little harder: STAT_FORMULA blows and HP x1.1 (Tyler 2026-11-19), XP a point x0.96',
    mult: Object.freeze({ killsPerH: 0.942, levelXpPerH: 0.994, coinPerH: 1.039, dealtPerH: 1.039, takenPerH: 1.16, healedPerH: 1.19, storePerH: 1.666 }) }),
  /* KRELL'S HOLD'S HOT PITCH (lane/d-harder-monsters, the balance audit's fix 2, 2026-11-19): the Gatekeeper's group spell reaches the back seats.
     MEASURED the same way on the merged code, Hot Pitch (1.0x every 16 s) off against on. */
  Object.freeze({ after: '2026-11-18', grounds: Object.freeze(['krells_hold']), why: 'Krell\'s Hold\'s Gatekeeper throws Hot Pitch on the whole party (the audit\'s fix 2)',
    mult: Object.freeze({ killsPerH: 1.002, levelXpPerH: 1.002, coinPerH: 1.003, dealtPerH: 1.003, takenPerH: 1.047, healedPerH: 1.041, storePerH: 1.112 }) }),
  /* THE PACE HELD BY XP A KILL (lane/d-142-rulings, 2026-11-19; the board's "2026-11-19 Two rulings for v0.2.142"): STAT_FORMULA xp a and min x0.88, every
     formula row's Level XP x0.88 (gen-ground-stats --write, pack propose --write). No blow, HP, coin or swing moves, so only Level XP shifts, by the rows'
     own ratio. */
  Object.freeze({ after: '2026-11-19', grounds: null, why: 'the pace held by XP a kill: STAT_FORMULA xp a and min x0.88 (lane/d-142-rulings)',
    mult: Object.freeze({ levelXpPerH: 0.88 }) }),
  /* TWO FORMULAS, NOT CONTENT (lane/c-engine-reds, next run 44863151394 economy-selftests; Tyler 2026-11-21: balance moves at the formula
     layer). Every hunt in this fixture ran on v0.2.143's engine, so `after` is the last day players hunted it (production frozen until
     v0.2.144; an export taken before that release lands moves these dates). MEASURED as the rows above: this guard's own replay (2 h x 2
     seeds, the recorded kits, calibrate.mjs run) on the set before each change and on the change merged, sim over sim, geometric mean
     within each ground. Nothing else on the set moved these hunts (the set between the two read identical to the digit).
     (1) TO-HIT AS A RATIO (Tyler 21-1, 21-2; lane/c-tohit-ratio, src/data/to-hit.js toHitRatio: a blow lands 1 - d / 2a, the monster's
     evasion and aim against the hero's ratings): the lone Warrens hero is landed on less (taken x0.76), Krell's fours land more (kills x1.09).
     Measured 0f49995fb -> c52b56f7b. */
  Object.freeze({ after: '2026-11-21', grounds: Object.freeze(['coppercap_warrens']), why: 'to-hit as a ratio (Tyler 21-1, 21-2): src/data/to-hit.js toHitRatio',
    mult: Object.freeze({ killsPerH: 1, levelXpPerH: 1.011, coinPerH: 0.99, dealtPerH: 1, takenPerH: 0.764, healedPerH: 0.686, storePerH: 0.823 }) }),
  Object.freeze({ after: '2026-11-21', grounds: Object.freeze(['krells_hold']), why: 'to-hit as a ratio (Tyler 21-1, 21-2): src/data/to-hit.js toHitRatio',
    mult: Object.freeze({ killsPerH: 1.089, levelXpPerH: 1.089, coinPerH: 1.087, dealtPerH: 1.083, takenPerH: 0.852, healedPerH: 0.83, storePerH: 0.534 }) }),
  /* (2) THE SPELL RULE (Tyler 21-5, 32-2..32-8; lane/c-spell-rule, plan L17): every cast a share of the caster's blow on a version step,
     the axes' Rend for Power Strike, Sweeping Blow, Quarry Blow. Krell's fours kill x1.13; the lone Warrens hero x0.92. Measured
     16a533a02 -> 45e08b217. */
  Object.freeze({ after: '2026-11-21', grounds: Object.freeze(['coppercap_warrens']), why: 'the spell rule: every cast a share of the caster\'s blow (Tyler 21-5, 32-x)',
    mult: Object.freeze({ killsPerH: 0.924, levelXpPerH: 0.925, coinPerH: 0.97, dealtPerH: 0.925, takenPerH: 1.014, healedPerH: 1.131, storePerH: 0.867 }) }),
  Object.freeze({ after: '2026-11-21', grounds: Object.freeze(['krells_hold']), why: 'the spell rule: every cast a share of the caster\'s blow (Tyler 21-5, 32-x)',
    mult: Object.freeze({ killsPerH: 1.131, levelXpPerH: 1.131, coinPerH: 1.135, dealtPerH: 1.125, takenPerH: 0.882, healedPerH: 0.908, storePerH: 0.796 }) }),
  /* (3) THE STORE PRICED IN HOURS OF WAGE (lane/econ-levers, 2026-11-22; src/data/store-kit.js): every store price is derived, so a recorded
     hunt's store bill moves with the prices and nothing else does. MEASURED by tools/balance-program/redesign/econ/calibration-shift.mjs (this
     guard's replay, 2 h x 2 seeds, origin/set/v0.2.144 at 447acb3c3 against the lane, sim over sim): every other metric x1.000. */
  Object.freeze({ after: '2026-11-22', grounds: Object.freeze(['coppercap_warrens']), why: 'the store priced in hours of wage (lane/econ-levers)',
    mult: Object.freeze({ storePerH: 0.294 }) }),
  Object.freeze({ after: '2026-11-22', grounds: Object.freeze(['krells_hold']), why: 'the store priced in hours of wage (lane/econ-levers)',
    mult: Object.freeze({ storePerH: 0.517 }) }),
  /* (4) ONE MATERIAL A TIER (12-targets 8.3, lane/gear-phase-b, 2026-11-23): every ladder piece is its material's item Level, 20 x (tier - 1)
     (iron 15 -> 20, steel 30 -> 40), so the lone Warrens hero's recorded kit hits harder and is hit less. MEASURED by calibration-shift.mjs
     (2 h x 2 seeds, origin/set/v0.2.144 f1b2f6c1e against the lane, sim over sim); Krell's two fours read x1.000 on every metric. */
  Object.freeze({ after: '2026-11-23', grounds: Object.freeze(['coppercap_warrens']), why: 'one material a tier: the ladder on item Levels 20 x (tier - 1) (12-targets 8.3)',
    mult: Object.freeze({ killsPerH: 1.043, levelXpPerH: 1.037, coinPerH: 1.037, dealtPerH: 1.034, takenPerH: 0.904, healedPerH: 0.866, storePerH: 0.943 }) }),
  /* (5) KRELL'S HOLD ON THE DANGER SCALE (lane/scale-grounds-2 step 3 + sweep, 12-targets 8.3): its monsters play the formula with roles and its drops
     are rune at item Level 80 (the stamp it kept), so the recorded Deadly fours meet a gentler, quicker hold. MEASURED by calibration-shift.mjs
     (2 h x 2 seeds, origin/set/v0.2.144 at 5a62cd800 against the lane, sim over sim, geometric mean of the two hunts); the harness hero read taken x0.684, the played profile (BC-4) a point lower, so 0.675 here; the Warrens read x0.99 to
     x1.02 on every metric (nothing declared). */
  Object.freeze({ after: '2026-11-23', grounds: Object.freeze(['krells_hold']), why: 'Krells Hold on the Danger scale: formula monsters with roles, rune at item Level 80',
    mult: Object.freeze({ killsPerH: 1.099, levelXpPerH: 1.099, coinPerH: 1.104, dealtPerH: 1.096, takenPerH: 0.675, healedPerH: 0.622, storePerH: 0.584 }) }),
  /* (6) THE TIER ROWS RETIRED (lane/retire-tier-chain, 2026-11-26; 12-targets 8.4 item 4): no hunt plays a tier's pull, so the recorded Deadly fours
     replay Krell's Hold as built, one pack a pocket. MEASURED by this guard's own replay (2 h x 2 seeds, the recorded kits, calibrate.mjs run) on
     origin/set/v0.2.144 at 5383c03b0 with its own harness against the lane, sim over sim, geometric mean of the two hunts: the party barely bleeds
     (taken 115-117k an hour -> 7.7-7.8k) and the Healer heals nothing, and the front seat takes 21.6 points more of what there is (the Lookout's
     shots at the back came with the pull). Taken reads x0.067 on the harness hero and x0.049 on the played profile (BC-4), so x0.061 here, as (5)
     set its own between the two. The Warrens' lone hero read x1.000 on every metric (nothing declared). The fixture's fours are the
     only parties it holds: the next export, after v0.2.144 ships, replaces them with fours that hunted the scale. */
  Object.freeze({ after: '2026-11-26', grounds: Object.freeze(['krells_hold']), why: 'the tier rows retired: a recorded Deadly four plays the ground as built (lane/retire-tier-chain)',
    mult: Object.freeze({ killsPerH: 0.376, levelXpPerH: 0.313, coinPerH: 0.389, dealtPerH: 0.335, takenPerH: 0.061, healedPerH: 0, storePerH: 0.072 }),
    seatPts: Object.freeze([21.6, -0.9, -0.7, -20.0]) }),
  /* (7) EVERY BAND RE-CUT ON THE CLOCK'S REF_HERO (lane/refhero-recut, 2026-11-27; 12-targets 8.5 item 2): the formula rows' aim and evasion re-derived
     from the careers on the Level clock (the Warrens' recorded lone hero plays its hand rows) and Krell's band 60 -> 20. MEASURED by
     calibration-shift.mjs (2 h x 2 seeds, origin/set/v0.2.144 at 414ccd436 against the lane, sim over sim, geometric mean within each ground) */
  Object.freeze({ after: '2026-11-27', grounds: Object.freeze(['coppercap_warrens']), why: 'every band re-cut on the clock\'s REF_HERO (12-targets 8.5 item 2)',
    mult: Object.freeze({ killsPerH: 1.024, levelXpPerH: 1.018, coinPerH: 1.018, dealtPerH: 1.028, takenPerH: 0.79, healedPerH: 0.697, storePerH: 0.882 }) }),
  /* Krell's two fours split on this change (taken x0.866 and x0.935, store x0.866 and x0.989): the ground's mean shift (x0.900) put the second
     at x1.15 of its record, past 15%, on a hunt whose own shift is x0.935. So each is declared as its own hunt (`hunts`), as measured */
  Object.freeze({ after: '2026-11-27', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:1']), why: 'every band re-cut on the clock\'s REF_HERO (12-targets 8.5 item 2)',
    mult: Object.freeze({ killsPerH: 1, levelXpPerH: 1, coinPerH: 0.9963, dealtPerH: 1, takenPerH: 0.8663, healedPerH: 1, storePerH: 0.8655 }) }),
  Object.freeze({ after: '2026-11-27', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:2']), why: 'every band re-cut on the clock\'s REF_HERO (12-targets 8.5 item 2)',
    mult: Object.freeze({ killsPerH: 1, levelXpPerH: 1.0006, coinPerH: 1.0097, dealtPerH: 1.0006, takenPerH: 0.9353, healedPerH: 1, storePerH: 0.9894 }) }),
  /* (8) HOW HEROES MOVE IN A FIGHT (lane/engine-movement, 2026-12-06: the combat-movement QA and Tyler's walked-past bats; src/core/hunt roles.js,
     movement.js, pull-cycle.js): a ranged hero in range stops to shoot, so the back row walks less into a brute's reach. MEASURED by
     calibration-shift.mjs (2 h x 2 seeds, origin/main 3cc2d51aa against the lane, sim over sim): Krell's fours kill, earn and deal x0.999 to
     x1.002; taken x0.980 and x1.000 on the harness hero, x0.957 and x0.947 on the played profile (BC-4), so x0.97 here, between the two
     as (5) and (6) set theirs; store x1.038 and x0.998 on the harness, x1.000 played, so x1.01. The Warrens' lone hero read x1.000 on every
     metric (nothing declared). */
  Object.freeze({ after: '2026-12-06', grounds: Object.freeze(['krells_hold']), why: 'how heroes move in a fight: a ranged hero in range stops to shoot (lane/engine-movement)',
    mult: Object.freeze({ takenPerH: 0.97, storePerH: 1.01 }) }),
  /* (9) THE WAY IN GOES ROUND (lane/combat-fixes-1207, Tyler's playtest 2026-12-07; src/core/hunt pull-cycle.js travel, movement.js
     wayRound): the leader walks to a pack round the monsters standing, never into one on his line and a
     side-step round it, so the party meets the pack without the pause. MEASURED by this guard's own replay (2 h x 2 seeds, the recorded kits,
     calibrate.mjs run) on origin/main 55093c7cf4 against the lane, sim over sim, each hunt on its own as (7) split them: kills, Level XP, coin
     and dealt x1.008 to x1.020 on both hunts and both profiles; taken x1.041 and x1.044 on the recorded heroes (BC-3), x0.975 and x1.004 on the
     played profile (BC-4), so each hunt's own inside its pair (the first x1.041, the second x1.01: one value over both left the second's played
     taken under 25%); store x1.018 and x0.936. The Warrens' lone hero read x0.992 to x1.008 on every metric (nothing declared). */
  Object.freeze({ after: '2026-12-07', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:1']), why: 'the way in goes round the monsters standing (lane/combat-fixes-1207)',
    mult: Object.freeze({ killsPerH: 1.014, levelXpPerH: 1.015, coinPerH: 1.02, dealtPerH: 1.015, takenPerH: 1.041, storePerH: 1.018 }) }),
  Object.freeze({ after: '2026-12-07', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:2']), why: 'the way in goes round the monsters standing (lane/combat-fixes-1207)',
    mult: Object.freeze({ killsPerH: 1.014, levelXpPerH: 1.015, coinPerH: 1.02, dealtPerH: 1.015, takenPerH: 1.01, storePerH: 0.936 }) }),
  /* (10) THE CLASS TABLE RETIRED (one kind of hunt, Tyler 2026-12-12; src/core/hunt/xp-share.js splitKillXp): a kill off the scale pays a party
     PAY.partyPay 1.15 where the table paid four classes 1.70, and a hero alone 1 where SOLO_XP_PM paid 1.15. Level XP only, by the arithmetic:
     1.15 / 1.70 = 0.676 and 1 / 1.15 = 0.870. MEASURED by calibration-shift.mjs (2 h x 2 seeds, v0.3.9 bd189f5e58 against set/v0.3.10, sim over
     sim): Krell's fours Level XP x0.677 and every other metric x1.000; the Warrens' lone hero Level XP x0.870, kills, coin, dealt and taken x1.000.
     The replay plays the rows off the scale; a live hunt on the scale was already paid the party pay, so no player's hour moved. */
  Object.freeze({ after: '2026-12-12', grounds: Object.freeze(['krells_hold']), why: 'one kind of hunt: the class table and its solo boost retired (Tyler 2026-12-12)',
    mult: Object.freeze({ levelXpPerH: 0.677 }) }),
  Object.freeze({ after: '2026-12-12', grounds: Object.freeze(['coppercap_warrens']), why: 'one kind of hunt: the class table and its solo boost retired (Tyler 2026-12-12)',
    mult: Object.freeze({ levelXpPerH: 0.87 }) }),
  /* (11) A CAPE'S CUT IS GEAR, SIZED DOWN (Tyler 2026-12-22, the armor fix): a cape is 1% to 5% off every hit and lands whole, where its card
     said 1.5% to 28.5% and a hunt on the scale gave 1.7%. MEASURED by calibration-shift.mjs (2 h x 2 seeds, 36c1848ea8 against the lane, sim
     over sim): the Warrens' lone hero takes x1.048 and heals x1.095, kills and Level XP x1.000. The replay plays the rows off the scale; a live
     hunt on the scale keeps its cape's cut or gains one (tests/hunt-core/amount.mjs cuts-and-capes). Krell's fours stay inside the dice. */
  Object.freeze({ after: '2026-12-22', grounds: Object.freeze(['coppercap_warrens']), why: 'a cape is gear, 1% to 5% off every hit (Tyler 2026-12-22)',
    mult: Object.freeze({ coinPerH: 0.978, dealtPerH: 1.005, takenPerH: 1.048, healedPerH: 1.095, storePerH: 1.032 }) }),
  /* (12) THE WEAPON TYPE ANSWERS ON EVERY HIT (owner 2026-12-23; src/core/combat.js typePmOf): -20% from a type the monster resists, +25% from
     the one it is weak to, abilities and ticks too, where only a basic attack's weakness counted. MEASURED by this guard's own replay (2 h x 2
     seeds, 504f298671 against claude/project-thread-djrvqr, sim over sim, each hunt on its own as (7) split them): Krell's fours kill, earn and
     deal x0.998 to x1.001. Its resisted blows leave a monster up a little longer, so the party takes x1.094 and x1.138 (x1.093 and x1.042 on
     the played profile; the second declares 1.07, inside its pair, as (9) did), the most of it the healer's: the hammer's share falls 90.7 to 85.9 and 88.4 to 85.2. The Warrens' lone hero read
     x1.000 to x1.005 on all but coin, whose x1.026 is its dice (nothing declared). */
  Object.freeze({ after: '2026-12-23', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:1']), why: 'the weapon type answers on every hit (owner 2026-12-23)',
    mult: Object.freeze({ takenPerH: 1.094, storePerH: 1.107 }), seatPts: Object.freeze([-4.8, 0, 0, 4.8]) }),
  Object.freeze({ after: '2026-12-23', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:2']), why: 'the weapon type answers on every hit (owner 2026-12-23)',
    mult: Object.freeze({ takenPerH: 1.07, storePerH: 1.035 }), seatPts: Object.freeze([-3.2, 0, 0, 3.2]) }),
  /* (13) EACH WEAPON TYPE ITS OWN ABILITIES (claude/project-thread-b3aj5x, 2026-12-23): the shared abilities are gone, so a recorded bar plays its
     weapon's own in their place. MEASURED by this guard's own replay (2 h x 4 seeds, origin/set/v0.3.40 at 6f3508686a against the lane, sim over
     sim): the Warrens' lone hero takes x0.918 and heals x0.767 (less to heal), kills and Level XP x1.000. Krell's fours stay inside the dice on every
     metric but one, the second's damage taken, and there the two bars this guard plays part ways, so each has its own figure (`played` is BC-4's
     alone). MEASURED over (12), its branch 633fb6b469 against the two joined, 2 h x 6 seeds: the recorded bars take x0.997 (7,642 to 7,617) and the
     played profile's x0.938 (5,037 to 4,725; kills x1.012). One figure for both fits neither: x0.985 read BC-4 x0.72, x0.942 read BC-3 x1.18. */
  Object.freeze({ after: '2026-12-23', grounds: Object.freeze(['coppercap_warrens']), why: 'each weapon type its own abilities, none shared (Tyler 2026-12-23)',
    mult: Object.freeze({ coinPerH: 1.01, takenPerH: 0.918, healedPerH: 0.767, storePerH: 0.979 }) }),
  Object.freeze({ after: '2026-12-23', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:2']), why: 'each weapon type its own abilities, none shared (Tyler 2026-12-23)',
    mult: Object.freeze({ takenPerH: 0.997 }), played: Object.freeze({ takenPerH: 0.938 }) }),
  /* (14) THE PACKS STAND ROUND THEIR ROOMS AND RUN AT WHOEVER LEADS (Tyler 2026-12-26; src/data/grounds/dens.js, monster-roles.js runsIn). MEASURED by this
     guard's own replay (2 h x 2 seeds, v0.3.55 against the change, sim over sim, each hunt on its own as (7) split them): Krell's fours kill x0.981 and
     x0.984 and take x1.049 and x1.075, on the played profile x0.947 and x0.922 (over 12 seeds x0.942 and x0.961: the second was near BC-4's edge
     before this, and still is). WHO bleeds moves most: a Hask's Lookout used to stand in the ring beside the hammer and now shoots the back row from where
     it stood watch, so the hammer's share falls 96 to 74 and the staff takes 25 of a hundred. The Warrens' lone hero moves by its dice.
     The second four's played figure is read again with the off-tank help rule joined (2026-12-27, v0.3.56 against the join): x0.895 on this
     guard's own seeds (4,841 to 4,332), x0.907 over 8. */
  Object.freeze({ after: '2026-12-26', grounds: Object.freeze(['coppercap_warrens']), why: 'the packs stand round their rooms (Tyler 2026-12-26)',
    mult: Object.freeze({ coinPerH: 0.957, takenPerH: 0.987, healedPerH: 1.046, storePerH: 1.018 }) }),
  Object.freeze({ after: '2026-12-26', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:1']), why: 'the packs stand round their rooms (Tyler 2026-12-26)',
    mult: Object.freeze({ killsPerH: 0.981, levelXpPerH: 0.981, dealtPerH: 0.981, takenPerH: 1.049 }), played: Object.freeze({ takenPerH: 0.947 }),
    seatPts: Object.freeze([-22.1, 0, 24.9, -2.9]) }),
  Object.freeze({ after: '2026-12-26', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:2']), why: 'the packs stand round their rooms (Tyler 2026-12-26)',
    mult: Object.freeze({ killsPerH: 0.984, levelXpPerH: 0.985, dealtPerH: 0.985, takenPerH: 1.075 }), played: Object.freeze({ takenPerH: 0.895 }),
    seatPts: Object.freeze([-22.8, 0, 24.6, -1.8]) }),
  /* (15) A SWORD WITH NO SHIELD PLAYS SWORD AND SHIELD'S (Tyler 2026-12-28; src/data/spirit-blades.js SWORD_ALONE). Both recorded front heroes hold a
     Rune Sword alone, so Shield Throw and Stand Fast come in the place of its own. MEASURED by this guard's own replay (2 h x 2 seeds, the same commit
     with `archived` false against true): kills, Level XP and coin inside the dice, damage taken x0.969 and x0.954, on the played profile x0.826
     and x0.899. */
  Object.freeze({ after: '2026-12-28', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:1']), why: 'a sword with no shield plays Sword and Shield\'s abilities (Tyler 2026-12-28)',
    mult: Object.freeze({ takenPerH: 0.969 }), played: Object.freeze({ takenPerH: 0.826 }) }),
  Object.freeze({ after: '2026-12-28', grounds: Object.freeze(['krells_hold']), hunts: Object.freeze(['krells_hold:deadly:4:2']), why: 'a sword with no shield plays Sword and Shield\'s abilities (Tyler 2026-12-28)',
    mult: Object.freeze({ takenPerH: 0.954 }), played: Object.freeze({ takenPerH: 0.899 }) }),
]);

const judgedOf = (fx) => fx.samples.filter((s) => s.kit === 'held' && s.hours >= 1);
/* a shift names its grounds, and may name its hunts (lane/refhero-recut: two fours of one ground that one change moved apart) */
const shiftsOn = (s) => DECLARED_SHIFTS.filter((d) => s.date <= d.after && (!d.grounds || d.grounds.includes(s.ground)) && (!d.hunts || d.hunts.includes(s.id)));
/* `played` (13): what the change does to the PLAYED profile's hunt where its bar is moved by another amount than the recorded one's; it stands in for `mult` in BC-4 */
const shiftOf = (s, key, profile) => shiftsOn(s).reduce((m, d) => {
  const x = profile === 'played' && d.played && Number.isFinite(d.played[key]) ? d.played[key] : d.mult && d.mult[key];
  return m * (Number.isFinite(x) ? x : 1);
}, 1);
/* the points a seat's recorded share moves by, summed over the declared shifts (BC-5) */
const seatPtsOf = (s, i) => (s ? shiftsOn(s).reduce((t, d) => t + ((d.seatPts && d.seatPts[i]) || 0), 0) : 0);

function anonymityProblems(fx) {
  const bad = [];
  const BAD_KEY = /^(user|user_id|user8|slot|name|session|session_id|instance|instance_id|hunt_from|ended_at|settled_to|email)$/i;
  const walk = (v, path) => {
    if (typeof v === 'string') {
      if (/[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)) bad.push(path + ' holds an id');
      if (/\d{4}-\d{2}-\d{2}T\d{2}:/.test(v)) bad.push(path + ' holds a clock time');
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, path + '[' + i + ']'));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (BAD_KEY.test(k)) bad.push(path + '.' + k + ' is an account key'); walk(x, path + '.' + k); }
  };
  walk(fx, 'fixture');
  /* a bar slot's id is its place on the bar, never the server's row id */
  for (const [i, bar] of (fx.bars || []).entries()) for (const s of bar || []) if (s && !/^s\d+$/.test(String(s.id))) bad.push('bars[' + i + '] carries a stored slot id');
  return bad;
}

function judge(rows, tol, fxById, profile) {
  const fails = [];
  for (const r of rows) {
    const s = fxById[r.id];
    for (const [key, t] of Object.entries(tol)) {
      const c = r.cmp[key], real = c.real * shiftOf(s, key, profile);
      if (!(real > (t.min || 0))) continue;
      const ratio = c.sim / real;
      if (Math.abs(ratio - 1) * 100 > t.pct) fails.push(`${r.id}: ${key} sim ${Math.round(c.sim)} over real ${Math.round(real)} = x${ratio.toFixed(2)}, past ${t.pct}%`);
    }
    const d = r.cmp.deathsPerH;
    if (d.sim > d.real + DEATHS_OVER) fails.push(`${r.id}: deaths an hour sim ${d.sim} over real ${d.real}`);
  }
  return fails;
}

/** BC-5: who in the party bleeds. Each seat's share of the party's damage taken, replay against record (a party of two or more). */
export function seatShareFails(rows, fxById) {
  const fails = [];
  for (const r of rows) {
    if (r.real.length < 2) continue;
    const realSum = r.real.reduce((a, x) => a + (x.takenPerH || 0), 0), simSum = r.sim.seats.reduce((a, x) => a + (x.takenPerH || 0), 0);
    if (!(realSum >= TAKEN_MIN) || !(simSum > 0)) continue;
    r.real.forEach((x, i) => {
      const want = Math.max(0, (100 * (x.takenPerH || 0)) / realSum + seatPtsOf(fxById[r.id], i)), got = (100 * (r.sim.seats[i].takenPerH || 0)) / simSum;
      const role = ((fxById[r.id] || {}).seats || [])[i] ? fxById[r.id].seats[i].role : '?';
      if (Math.abs(got - want) > SEAT_SHARE_PTS) fails.push(`${r.id}: seat ${i} (${role}) takes ${got.toFixed(1)}% of the party's damage in the replay, ${want.toFixed(1)}% in the record, past ${SEAT_SHARE_PTS} points`);
    });
  }
  return fails;
}

/** BC-6: each recorded hero's main skill against its skill line at its Level ('alone' for a hero alone, 'party' for a party's seat), one hero a
    role, Level and size. Answers { fails, rows }. `snap`: the skill lines (skill-lines.mjs), or the string 'level' (every skill at the Level). */
export function lineFails(fx, snap) {
  const STYLE = { tank: 'tank', melee_dps: 'hammer', ranger: 'bow', mage: 'mage', healer: 'healer' };
  const MAIN = { tank: 'melee', melee_dps: 'melee', ranger: 'ranged', mage: 'magic', healer: 'magic' };
  const fails = [], rows = [], seen = new Set();
  /* a hero alone is judged on the lone line where it hunts a ground of its own Level (its band's top + 10 at most): a Level 61 party hero
     visiting the Cellar (1-8) for an hour was levelled in a party, which no lone sample can say */
  const topOf = (ground) => (HUNT_INDEX[(HUNT_GROUNDS[ground] || {}).hunt] || { band: [0, Infinity] }).band[1];
  for (const s of fx.samples) for (const x of s.seats) {
    const L = charLevelFromXp(x.levelXp), k = MAIN[x.role], key = x.role + ':' + L + ':' + (s.size > 1 ? 'party' : 'alone');
    if (!k || seen.has(key) || (s.size === 1 && L > topOf(s.ground) + 10)) continue;
    seen.add(key);
    /* both as they were made: the recorded hero's level on the curve it earned its XP on, the career's as measured (stage 7 moved the combat
       skills onto the Level clock; a recording and the snapshot both predate it, so both read on the old geometric curve, the one they walked) */
    const xpOf = (x.skills || {})[k] || 0, rec = fx.skillCurve === 'time' ? skillLevelFromXp(k, xpOf) : GEO.levelOf(xpOf), line = s.size > 1 ? 'party' : 'alone';
    const got = snap === 'level' ? L : skillsAt(snap, line, STYLE[x.role], L, AS_MEASURED)[k];
    rows.push(`  ${(x.role + ' ' + line + ' L' + L).padEnd(24)} ${k} record ${rec}, line ${got}`);
    if (Math.abs(got - rec) > LINE_PTS) fails.push(`a ${x.role} at Level ${L} (${line}): its ${k} line reads ${got}, the recorded hero ${rec}, past ${LINE_PTS} levels`);
  }
  return { fails, rows };
}

/** BC-7: every declared shift on Krell's Hold dated on or after the real Krell four's hunt has its twin (same why) on that four. */
function krellShiftFails(declared, restated, K = REAL_KRELL_FOUR) {
  const have = new Set((restated || []).map((r) => r.why));
  return declared.filter((d) => d.after >= K.read && (!d.grounds || d.grounds.includes(K.ground)) && !have.has(d.why))
    .map((d) => `the shift "${d.why}" (after ${d.after}) is declared on the recorded hunts but not restated on the real Krell four K1 reads (tools/balance-program/model.mjs REAL_KRELL_FOUR_SHIFTS)`);
}

/** The whole guard on a fixture (and an optional planted drift); answers { fails, lines }. */
async function check(fx, runner, plant = {}) {
  const fails = [], lines = [];
  for (const p of anonymityProblems(fx)) fails.push('BC-1 ' + p);
  const judged = judgedOf(fx), byId = Object.fromEntries(fx.samples.map((s) => [s.id, s]));
  const heroHours = judged.reduce((a, s) => a + s.hours * s.size, 0);
  if (!judged.some((s) => s.size === 4) || !judged.some((s) => s.size === 1) || heroHours < 25) fails.push(`BC-2 the judged sample is thin: ${judged.length} hunts, ${heroHours.toFixed(1)} hero-hours, needs a four, a lone hero and 25 h`);
  const pick = (s) => judged.includes(s);
  const base = { fx, runner, hours: HOURS, seeds: SEEDS, quiet: true, pick, monsters: plant.monsters || null };
  const exact = await run({ ...base, use: plant.use || null });
  for (const f of judge(exact, TOL, byId)) fails.push('BC-3 ' + f);
  for (const f of seatShareFails(exact, byId)) fails.push('BC-5 ' + f);
  const sl = lineFails(fx, plant.lines || linesFor(fx));
  if (!plant.lines && madeOn(linesFor(fx)) !== madeOn(fx)) fails.push('BC-6 the recordings were made on the ' + madeOn(fx) + ' curve and are read against lines made on the ' + madeOn(linesFor(fx)));
  for (const f of sl.fails) fails.push('BC-6 ' + f);
  for (const f of krellShiftFails(DECLARED_SHIFTS, plant.krellShifts || REAL_KRELL_FOUR_SHIFTS)) fails.push('BC-7 ' + f);
  lines.push('skill lines against the recorded heroes (BC-6, within ' + LINE_PTS + ' levels)', ...sl.rows);
  const fmt =(r) => ['killsPerH', 'levelXpPerH', 'coinPerH', 'dealtPerH', 'takenPerH', 'healedPerH', 'storePerH'].map((k) => (r.cmp[k].ratio === null ? '  -  ' : r.cmp[k].ratio.toFixed(2).padStart(5))).join(' ');
  lines.push('recorded heroes (sim over real)   kills    xp  coin dealt taken heald store   deaths real/sim');
  for (const r of exact) lines.push(`  ${r.id.padEnd(30)} ${fmt(r)}   ${r.cmp.deathsPerH.real}/${r.cmp.deathsPerH.sim}`);
  if (!plant.skipPlayed) {
    const parties = (s) => pick(s) && s.size > 1;
    const played = await run({ ...base, pick: parties, use: { skills: true }, profile: plant.profileLost ? null : 'played' });
    for (const f of judge(played, PLAYED_TOL, byId, 'played')) fails.push('BC-4 ' + f);
    const plain = await run({ ...base, pick: parties, use: {} });
    lines.push('the played profile, recorded skills');
    for (const r of played) lines.push(`  ${r.id.padEnd(30)} ${fmt(r)}   ${r.cmp.deathsPerH.real}/${r.cmp.deathsPerH.sim}`);
    lines.push('the plain harness hero (printed, not judged)');
    for (const r of plain) lines.push(`  ${r.id.padEnd(30)} ${fmt(r)}   ${r.cmp.deathsPerH.real}/${r.cmp.deathsPerH.sim}`);
  }
  return { fails, lines };
}

/* THE PLANTED DRIFTS: [name, the check that must turn red, how the fixture or the run is bent]. */
const clone = (x) => JSON.parse(JSON.stringify(x));
const MUTANTS = [
  ['monsters hit 25% harder', 'BC-3', (fx) => ({ fx, plant: { monsters: { atk: 1.25 }, skipPlayed: true } })],
  ['monsters carry 40% more HP', 'BC-3', (fx) => ({ fx, plant: { monsters: { hp: 1.4 }, skipPlayed: true } })],
  ['a kill pays 20% more Level XP', 'BC-3', (fx) => ({ fx, plant: { monsters: { xp: 1.2 }, skipPlayed: true } })],
  ['a kill drops 30% more coin', 'BC-3', (fx) => ({ fx, plant: { monsters: { gp: 1.3 }, skipPlayed: true } })],
  ['the replay ignores the recorded bars and kits', 'BC-3', (fx) => ({ fx, plant: { use: { skills: true, options: true, bag: true }, skipPlayed: true } })],
  ['the record says 25% less Level XP than the server paid', 'BC-3', (fx) => { const f = clone(fx); for (const s of f.samples) for (const x of s.seats) x.real.levelXpPerH = Math.round(x.real.levelXpPerH * 0.75); return { fx: f, plant: { skipPlayed: true } }; }],
  ['the played profile is lost (a cell asking for it gets the plain hero)', 'BC-4', (fx) => ({ fx, plant: { profileLost: true } })],
  ['an account key rides in the fixture', 'BC-1', (fx) => { const f = clone(fx); f.samples[0].seats[0].user8 = '00000000'; return { fx: f, plant: { skipPlayed: true } }; }],
  ['a stored slot id rides in a bar', 'BC-1', (fx) => { const f = clone(fx); const s = f.bars[0].find(Boolean); s.id = 'r25044e1b'; return { fx: f, plant: { skipPlayed: true } }; }],
  /* the pre-fix harness: a party entered by role NAME (play-ground.mjs keyed members `role + seat`), each seat's record moving with it */
  ['the replay enters a party by role name, not by seat', 'BC-5', (fx) => { const f = clone(fx); for (const s of f.samples) s.seats.sort((a, b) => (a.role < b.role ? -1 : a.role > b.role ? 1 : 0)); return { fx: f, plant: { skipPlayed: true } }; }],
  ['the skill lines are every skill at the Level again (the old harness hero)', 'BC-6', (fx) => ({ fx, plant: { lines: 'level', skipPlayed: true } })],
  ['the real Krell four is read on its own engine (a declared Krell shift not restated for K1)', 'BC-7', (fx) => ({ fx, plant: { krellShifts: REAL_KRELL_FOUR_SHIFTS.slice(1), skipPlayed: true } })],
  ['no hunt is judged (every kit assumed)', 'BC-2', (fx) => { const f = clone(fx); for (const s of f.samples) s.kit = 'assumed'; return { fx: f, plant: { skipPlayed: true } }; }],
];

const fx0 = JSON.parse(readFileSync(FIXTURE, 'utf8'));
const runner = await loadCellRunner(ROOT);
if (process.argv.includes('--mutate')) {
  const clean = await check(fx0, runner);
  if (clean.fails.length) { console.error('balance-calibration --mutate: the clean control is red, no mutant judged\n  ' + clean.fails.join('\n  ')); process.exit(2); }
  let missed = 0;
  for (const [name, want, bend] of MUTANTS) {
    const b = bend(fx0);
    const res = await check(b.fx, runner, b.plant);
    const bit = res.fails.some((f) => f.startsWith(want));
    console.log(`${bit ? 'CAUGHT' : 'MISSED'}  ${name}  (${want}${bit ? ': ' + res.fails.find((f) => f.startsWith(want)).slice(5, 110) : ''})`);
    if (!bit) missed++;
  }
  console.log(missed ? `balance-calibration --mutate: ${missed} of ${MUTANTS.length} planted drifts MISSED` : `balance-calibration --mutate: ${MUTANTS.length}/${MUTANTS.length} planted drifts caught, clean control green`);
  process.exit(missed ? 1 : 0);
}
const res = await check(fx0, runner);
console.log(res.lines.join('\n'));
if (res.fails.length) { console.error('\nbalance-calibration: RED\n  ' + res.fails.join('\n  ')); process.exit(1); }
console.log(`\nbalance-calibration: green (${judgedOf(fx0).length} recorded hunts replayed, ${judgedOf(fx0).reduce((a, s) => a + s.hours * s.size, 0).toFixed(1)} real hero-hours)`);
