// tests/hunt-core/engine-parity.mjs — THE ONE COMBAT ENGINE PLAYS THE SAME HUNT, TO THE BYTE (lane/r-engine-profile, 2026-11-11).
// Run by run-all.mjs.
//
// pinned   Each pinned-seed scenario below is the world tick's settle (hr-accrue accrual.js accrueHunt over
//          src/core/combat-sim.js simulateHuntInstance), cut into 100 s windows, the world carried between windows as its
//          stored string. Every settle is hashed three ways and the chain of each is pinned in engine-parity.baseline.json:
//            world     the stored world string, its swing counters and where the settle stopped
//            timeline  the settle's events, its track and its unit book (what the browser plays back)
//            tally     every member's share (delta, hunt, analyzer) and the run's totals, kills and items
//          A PURE optimization of the engine (the same inputs give the same outputs) keeps all three. A change MEANT to move
//          what a hunt does (a rule, a balance number, a data row these grounds read) moves them: re-pin with
//            node tests/hunt-core/engine-parity.mjs --write
//          in the same commit, and say in it why the hunt moved. Never re-pin an optimization.
//
// The mutants prove the pin bites: one damage roll in a whole run one point higher, and each of the pure
// optimizations this file was written to hold (lane/r-engine-profile) broken by one tile or one unit.
//
// index-audited   THE SUB-STEP'S UNIT LISTS (src/core/hunt/unit-index.js, part 2) are kept between reads and dropped by
//                 their writers. An audit planted into the index checks EVERY answer it gives against a fresh scan of the
//                 list, through all four scenarios: a writer that forgot to drop it throws there, even where the stale
//                 answer happened not to move a hash. The audited run must also hold the pins.
// index-writers   Every line in src/core that writes a unit's `alive`, a `target` or a world's unit list is pinned below
//                 with why the index stays true (it drops the index; a hero's target is in no kept list; it runs between
//                 swings). A new writer fails here until it calls staleIndex(inst) or says why it needn't.
// window-cut      THE SAME HUNT HOWEVER THE SETTLE CUTS IT (lane/settle-window-parity): three seeded spans each settled in 10 s, 60 s
//                 and 10 min windows and in one window, with the server's carry; every cut plays the same events, ends on the same
//                 world string and pays the same values. Its mutants drop one carried thing each (the boundary's Level, a unit's
//                 cooldowns, the sheaf in hand).
//
// mutant-anchors: src/core/hunt/damage.js src/core/hunt/roles.js src/core/hunt/movement.js src/core/hunt/grid.js src/core/hunt/targeting.js src/core/hunt/pull-cycle.js src/core/hunt/unit-index.js src/core/hunt/abilities.js src/core/combat-sim.js supabase/functions/hr-accrue/accrue-hunt.js
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { makeReport, ROOT, plant } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
const BASELINE = join(ROOT, 'tests/hunt-core/engine-parity.baseline.json');
const WINDOW = 100000;
const SEED = '-4611686018427387904';

/* The live-shaped hard grounds at a full box (density 8), a lone kiting ranger, and a melee + healer pair on another map:
   every positioning path (tank hold and open ground, melee walk, ranged spot, kite), the bar, the supplies, the rewards. */
/* RE-PINNED 2026-12-31 (claude/project-thread-92hv3m, THE REPORT TIMES THE FIGHTS WON): muster-steps-4 alone, its 193 kills as before: the world's `phaseMs` counts every fight on
   the scale, a `danger` event says `ms` when its pack fell, and the report carries `fights`. Proof: the pull-cycle.js, danger.js and report.js of 21bfde6f48 laid into this tree hold
   every pin of before it. */
/* RE-PINNED 2026-12-26 (claude/project-thread-jubq88, PLAIN PIECES DROP AS THEMSELVES): tallies and timelines of all five, no kill and no world:
   a drop names the plain piece where it named a Fine or cut one. Proof: the src/core/drops.js, src/data/gear-cuts.js and src/data/gear-profiles.js of v0.3.52 (then v0.3.54) laid over
   this tree hold every pin. */
/* RE-PINNED 2026-12-25 (claude/project-thread-f9bg8m, EVERY WEAPON INTERRUPTS): worlds, timelines, tallies and kills moved where a hero casts
   Power Strike, Precision Shot, Frost Lance or Pestilence at a monster winding up, which now lands nothing (src/data/abilities.js `interrupts`).
   Proof: an archive of 3b08b83d8d, the commit before the change, holds every pin here (red on index-writers alone, the leap's line below).
   Written again on the join with 9788230f02 (Hask's Ford, below): every kill count is the interrupts' own, worlds and timelines hold both rules. */
/* RE-PINNED 2026-12-25 (the same branch, A BOSS IS INTERRUPTED AT MOST TWICE IN A ROW): warrens-4's timeline from the Chief's third wind-up on, kills
   288 as before. Proof: ABILITY_RULES.bossInterrupts at 99 holds every pin. */
/* RE-PINNED 2026-12-27 (claude/project-thread-19prx3, SPIRIT BLADES), DATA ONLY: warrens-4 from settle 10 on, kills 288 as before, and muster-steps-4's tally alone. Cause: Spirit
   Blades joined the drop lists and the gear catalogue, so a drop roll has one more row. Proof: v0.3.56's item, drop, Trait and start-kit rows under the current engine
   and abilities hold every pin; v0.3.56's whole src/core over the current rows does not. */
/* RE-PINNED 2026-12-26 (claude/project-thread-5qg1wr, THE REPORT COUNTS A BOSS'S WIND-UPS): muster-steps-4's tally alone, its worlds, timelines and
   203 kills as before. Proof: the report.js before 1017b40082 laid into the current tree holds every pin. */
/* RE-PINNED 2026-11-12 (lane/d-solo-fifteen), DATA ONLY, THE ENGINE UNCHANGED. The pins were stamped on d86e0ac4f (lane/r-engine-profile, 2026-11-10). Proof, by
   laying files into an archive of that commit and running this test there: the CURRENT src/core and supabase/functions/hr-accrue over the pin's data hold
   every pin (the engine profile lane's byte-identity, played); the current src/data moves them. One current data file at a time into the pin's tree:
     src/data/party-class-xp.js  moves warrens-4, glade-4, glade-1-kite and sewer-2: the mixed party cells re-fitted for one pack on Normal (lane/d-party-xp-cells,
                                 Tyler 2026-11-11), then every cell x1150/1050 and SOLO_XP_PM 1050 -> 1150 (Tyler 2026-11-11: solo hunters +15%)
     src/data/monsters.js        moves warrens-4, glade-4 and glade-1-kite: the rows regenerated from the sheet on the XP fits (the Glade 0.90, the Warrens 0.76,
                                 the Cellar 1.28, balance-sheet.js GROUND_XP_FIT) and the Brook Bear as a heavy with most of an elite's purse (designer 2026-11-12)
     src/data/hunt-grounds.js    moves glade-4 and glade-1-kite (kills 500 -> 504, 137 -> 128): the party's own Normal pull retired and the bear standing in
                                 Vine Hollow as built (lane/c-brook-bear, Tyler 2026-11-11)
     core-model.js (the re-fitted Level curve), scaled-hunts.js (retired 2026-11-26), balance-sheet.js, items.js, hunt-tiers.js (retired 2026-11-26), hunt-xp.js and the ground packs move no pin.
   Every settle's hashes moved, the kills with them (warrens-4 221 as before). The baseline is --write on this tree.
   RE-PINNED 2026-11-13 (lane/d-no-profit-molds), DATA ONLY: glade-4's TALLY alone moved (world and timeline held, kills 536 as pinned). Cause, proved by
   putting the old row back alone (the bear's gp [13, 40]: every pin holds, exit 0): src/data/monsters.js brook_bear gp [13, 40] -> [11, 32], the purse
   back on the formula when the +10% floor it served was retired (NO PROFIT MOLDS). The Cellar's XP fit (rat 15 -> 16 XP) is on no pinned ground.
   UN-PINNED 2026-11-15 (lane/d-chief-spell): warrens-4 is back on its 11-13 pin. lane/a-open-march-scaled had re-pinned it over cf3fbb21d's Slag Rain 400 -> 800,
   a row the field Chief shared with the called one; the called Chief now casts his own slag_rain_called and the field row is 400 again. Opening the March moves no pin.
   RE-PINNED 2026-11-15 (lane/d-mage-110), DATA ONLY: warrens-4 (kills 231 -> 209) and glade-4 (536 -> 515) moved. Cause: src/data/gear-tiers.js cloth's
   magicStrB 0.4 of the plate twin's defence -> 1 plus a tenth of it (the Adept set 15 -> 9, the Scholar set 27 -> 14), so each four's Mage and Healer hit softer; and the Chief's
   Cauldron .00122 -> .0014 (src/data/monsters.js). Proof: this file and the current src/core over the old two rows hold every pin (exit 0).
   RE-PINNED 2026-11-16 (lane/d-flat-party-xp), A PARTY XP CHANGE MEANT TO MOVE THEM: the three parties moved (warrens-4 first, its world at settle 8, kills 231
   as pinned; glade-4 and sewer-2 behind it), the lone kiting ranger held. Cause, proved by laying origin/main's src/data/party-class-xp.js and
   src/core/hunt/xp-share.js back alone into an archive of the lane (all four pins hold, exit 0): ONE party table by size for every ground and tier (Tyler
   2026-11-16, "just balance the hunting grounds xp vs having a unique formula everywhere"); a party's XP moves its Levels, and the Levels their rolls.
   The peer keys on hunt_check (hunt-settle.js huntPeerKeys, member.js frozenKey) move no pin.
   RE-PINNED 2026-11-17 (lane/d-flat-party-xp merged with set/v0.2.135 at 0d2552906), THE TABLE ONLY: the set's own pins (lane/c-tower-all re-pinned the set's
   output: the income dial's coin and Sweeping Blow's sewer-2 kills 114 -> 121) move for the three parties from settle 1 (warrens-4 209, glade-4 515, sewer-2
   121 kills as pinned); the lone kiting ranger holds. Cause, proved on an archive of this tree with the set's src/data/party-class-xp.js and
   src/core/hunt/xp-share.js laid back: all four set pins hold (exit 0). The one party table pays each party another cell than its ground's row did, and a
   party's XP moves its Levels, and the Levels their rolls. The baseline is --write here.
   RE-PINNED 2026-11-17 (the same lane's tier fix), THE TABLE ONLY: the four cells 1765 / 1800 -> 1670 / 1700 (so Deadly can pay more an hour than Dangerous
   under Tyler's ~2.5x) move warrens-4 and glade-4 from settle 1, kills as pinned; sewer-2 (two classes) and the lone ranger hold. Proof: the set's
   src/data/party-class-xp.js laid back into an archive of this tree, every pin holds (exit 0). The tier rows move no pin (no scenario plays a tier).
   RE-PINNED 2026-11-17 (lane/a-cave-walls round 2), THE WARRENS' WALK GRID ONLY: warrens-4 moved at settle 1 (kills 209 -> 211); glade-4, sewer-2 and the
   lone ranger hold. Cause: src/data/world/maps/coppercap_warrens.js rows reshaped off the rectangles (the Coordinator: the rooms read as boxes; every
   pack tile, pull, node, the patrol path and the walk between the pockets held, 981 -> 986 open tiles), so the party walks other steps. Proof: the
   merged tree with origin/lane/a-art-136's coppercap_warrens.js laid back alone holds every pin (exit 0). The Glade's ford stone ids move no pin.
   RE-PINNED 2026-11-18 (lane/d-party-pace; Tyler 2026-11-18 "Yes, open at 5"), THE SEWER'S MONSTER ROWS ONLY: sewer-2 moved at settle 2 (kills 121 -> 114);
   warrens-4, glade-4 and the lone ranger hold. Cause: the Sewer's floor 8 -> 5 re-made its six formula rows (tools/gen-ground-stats.mjs --write: a floor-5
   purse, three of them one point less attack) and the Rat King's attack 7 -> 6 by hand (balance-sheet.js FORMULA_EXCEPTIONS: his Mace Swing held at 35% of
   the floor-5 hero), so its swings and coin differ. Proof: this tree with the parent commit's src/data/monsters.js laid back holds
   every pin (exit 0); the band itself moves none.
   RE-PINNED 2026-11-18 (set/v0.2.139 merged into lane/d-party-pace), LANE/D-DROP-HOMES' DROP ROWS ONLY: warrens-4 moved at settle 4 (kills 211 as pinned);
   glade-4, sewer-2 and the lone ranger hold. Cause: src/data/monsters.js drop rows (armor, weapons and shields drop at every tier, Tyler 2026-11-18) change
   the Warrens' loot rolls. Proof: set/v0.2.139 alone (f5ec21295) reads the same red, and with origin/main's src/data/monsters.js laid in it holds every pin (exit 0).
   RE-PINNED 2026-11-18 (lane/d-jewelry-sample on v0.2.139, 5b58e0b6e), WARRENS-4'S TALLY ONLY (world and timeline hold, kills 211): the Goblin Digger's Seam
   Jasper Rare (src/data/monsters.js) is a new item in the tally. glade-4, sewer-2 and the lone ranger hold. Proof: this lane's tree with origin/main's
   src/data/monsters.js laid back alone holds every pin (exit 0), so Steady and Focus (combat.js, damage.js) move none: no pinned hero wears them.
   RE-PINNED 2026-11-19 (lane/d-harder-monsters; Tyler 2026-11-19 "raise HP and damage done by all monsters in the game slightly"), DATA ONLY, A
   BALANCE CHANGE MEANT TO MOVE THEM, pinned last on set/v0.2.142 (00205fa4a): all four scenarios move (kills against the set's pins: warrens-4
   217 -> 198, glade-4 527 -> 488, glade-1-kite 143 -> 139, sewer-2 120 -> 113).
   Cause: src/data/balance-sheet.js STAT_FORMULA's blows and HP line x1.1 and
   XP a point x0.96, so every formula row on the pinned grounds (src/data/monsters.js, rewritten by tools/gen-ground-stats.mjs --write) has a tenth
   more HP and a blow a tenth harder: other kills, other swings, other rolls. This lane's diff touches no file under src/core or
   supabase/functions (git diff set/v0.2.142...HEAD --stat -- src/core supabase/functions: empty), so the engine is the pin's.
   RE-PINNED 2026-11-19 (lane/d-142-rulings; the board's "2026-11-19 Two rulings for v0.2.142", the Coordinator's no-Level-loss route), DATA ONLY,
   kills as pinned (198 / 488 / 139 / 113): every timeline and tally moves from settle 1, the world from settle 3 (sewer-2's world holds). Cause:
   src/data/balance-sheet.js STAT_FORMULA XP a point x0.88, so every formula row's xp (src/data/monsters.js, gen-ground-stats --write) pays 12%
   less a kill, and the XP the timeline and tally carry moves from the first kill. The Level curve under these heroes holds (Levels 10-110 are the
   set's brackets; only Levels 1-9 re-split and past 110 re-fit). No file under src/core or supabase/functions moves.
   RE-PINNED 2026-11-20 (lane/c-tohit-ratio, balance program L15; Tyler ruled 21-1 and 21-2: to-hit as a ratio of two ratings), THE ENGINE AND THE
   ROWS, A RULE CHANGE MEANT TO MOVE THEM: all four scenarios move from settle 1 (kills 198 -> 187, 488 -> 479, 139 -> 134, 113 -> 113). Cause:
   src/core/combat.js rolls every blow on src/data/to-hit.js's ratio (a hero's 20 + skill + accuracy against the monster's evasion, a monster's aim
   against 20 + Defense + guard), and every monster row carries the two ratings in place of baseAcc, its def without STAT_FORMULA.def.past (so a
   blow loses fewer points to it); the Warrens' drop rows re-fitted to the slower Chief move warrens-4's tally too. Other landed blows, other rolls.
   RE-PINNED 2026-11-21 (set/v0.2.144 merged into lane/c-tohit-ratio), SEWER-2'S TALLY ONLY (kills 113 as pinned; the other three hold): the set's Level
   curve (lane/c-levels-7-9: Levels 7-20 re-cut, src/data/core-model.js LEVEL_CURVE) moves where its heroes' Levels fall. Proof: the merged tree with this
   lane's pre-merge core-model.js laid back holds every pin (exit 0).
   RE-PINNED 2026-11-22 (lane/c-hunt-report, build plan FB-7, GR-66), A READING, NOT A PLAY: every WORLD hash and every kill count held at all 48 settles
   of the four scenarios (the re-pin moved 0 world lines); the TIMELINE and the TALLY moved at every settle. Cause: a blow at a hero now carries the HP it
   left and the hero's max (src/core/hunt/damage.js landHit `hp`, `max`), which the timeline hashes, and the settle's analyzer proposes the hunt report's
   counters (accrue-hunt.js analyzerOf `report`: lowest health, close calls, rule uses and waits, the bar and gear), which the tally hashes.
   Re-pinned again the same day, THE TALLY ONLY (world and timeline held): report.js reportProposal writes the report in the database's shape,
   its maps in key order.
   RE-PINNED 2026-11-21 (lane/v1-climb, the Danger scale), THE STORED WORLD STRING ONLY: every scenario's world chain moves from settle 1 because the
   world carries six more fields (src/core/hunt/danger.js PERSISTED: risk, danger, climb, clean, low, cool), blank on every tier hunt. Every timeline
   and tally chain holds, kills as pinned (207 / 486 / 139 / 104): proof, the four scenarios played on this tree with the world string set aside, both
   other chains compared to the 11-21 pin (all HOLD, and no tier hunt wrote a danger field). No scenario plans a stance.
   RE-PINNED 2026-11-22 (lane/v1-climb merged with set/v0.2.144), THE WORLD STRING ONLY again: against the set's pin, timeline and tally hold at
   every settle and kills as pinned; only the six blank Danger fields move the world chain.
   RE-PINNED 2026-11-22 (lane/v1-climb wave 1), THE STORED WORLD STRING ONLY: every pack carries its Danger count of the fallen (danger.js
   PERSISTED pack `down`, 0 on every tier hunt: only a pack row falling on the scale counts). Timeline, tally and kills hold at every
   settle of the four scenarios (207 / 486 / 139 / 104), compared to the pin before; the scale's pay, coin and cleared-pull rule run only
   on a world with a stance, and no scenario plans one.
   RE-PINNED 2026-11-22 (lane/r2-danger-falls), THE STORED WORLD STRING ONLY: the world carries what a fall back names (danger.js PERSISTED
   world `lowHero`, `lowBy`: null and '' on every tier hunt). Diffed against the pin before: only the 4 x 12 `each` world hashes and the 4
   chain world hashes moved; every timeline and tally hash and every kill count (207 / 486 / 139 / 104) held. No scenario plans a stance.
   RE-PINNED 2026-11-22 (lane/bar-metrics), A UNIT'S lastMove ONLY: a hero carries the last ability it cast per lane (abilities.js PERSISTED,
   the bar's last_move test), so the stored world, the timeline's unit book and the run's member summary moved. Compared against the base
   tree with lastMove stripped (warrens-4, sewer-2): every settle's events, track, unit book and member share, and the run's totals, are
   byte-identical; kills 207 / 486 / 139 / 104 held.
   RE-PINNED 2026-11-22 (lane/e2-e3-statuses), ONE NEW EVENT ONLY: glade-4's timeline at settle 12 (and its chain) moved, nothing else. Cause: a
   shield spent to nothing now says `shield_break` (damage.js landHit, events.js EVENT_VERSION 9), and glade-4's healer's Protective Ward broke
   once in that window. PROOF THE GENERAL STATUS SYSTEM IS THE OLD ENGINE: Bleed, Chill and Sickness on statuses.js keys and the one reader
   (status-effects.js), the one shield rule (shields.js offerShield), auras (auras.js, none slotted) and Silenced, played with that one emit
   switched off, HOLD EVERY PIN (world, timeline and tally at all 48 settles, exit 0); with it on, the diff against the pin before is the
   two glade-4 timeline hashes, every world and tally hash and every kill count (203 / 479 / 134 / 104) held.
   RE-PINNED 2026-11-23 (lane/gear-catalogue-steps, merged with set/v0.2.144 at 0275dfdc1), DATA ONLY: warrens-4 moved at settle 1 (kills 203 -> 200); glade-4, glade-1-kite and
   sewer-2 hold. Cause: every piece's stats are now the one gear formula's (src/data/gear-profiles.js, src/core/gear-stats.js), so the four's
   ladder pieces under Dawnsteel moved a point or two (the per-tier hand tables are gone). Proof: src/data/gear-stats.generated.js written back
   with the OLD catalogue's stats for every id, over this tree's src/core and hr-accrue (the scale view included): every pin holds (exit 0).
   RE-PINNED 2026-11-23 again (merged with set/v0.2.144 at 9825bfcb2, which re-pinned glade-4 itself after set-reds-3): warrens-4 alone, as above
   (kills 203 -> 200). Proof on this merge: the old catalogue's stats written back hold every one of the set's pins (exit 0).
   PINNED 2026-11-23 (lane/stage3-pipeline), ONE NEW SCENARIO, THE FOUR TIER PINS HELD: muster-steps-4 plays the Danger scale (its leader's plan on
   Steady from step 0), so every blow, spell, tick, heal and shell of it goes through the amount pipeline (src/core/hunt/amount.js; 27 D-1 to D-8).
   Cause of the pin: no scenario played the scale, so the pipeline had no byte-identity pin; its mutant (one pipeline blow one point higher) moves it.
   The pipeline runs only on the scale: warrens-4, glade-4, glade-1-kite and sewer-2 held world, timeline, tally and kills (203 / 479 / 134 / 104),
   diffed against the pin before this lane; muster-steps-4 172 kills.
   RE-PINNED 2026-11-23 (lane/stage3-pipeline merged with set/v0.2.144 at 319590c72), muster-steps-4 ONLY: the four tier scenarios hold the
   set's own pin to the byte (world, timeline, tally, kills 200 / 492 / 140 / 99), diffed against it; the scale scenario moves at every settle
   from the set's merged engine (Temper on steps, the halls formula, gear phase A's generated stats on its kits); kills held (172).
   RE-PINNED 2026-11-23 (lane/monster-roles-ford-wings, on set/v0.2.144 5d55d0af8), muster-steps-4 ONLY: the four tier scenarios hold world,
   timeline, tally and kills (200 / 492 / 140 / 99) to the byte; muster-steps-4 keeps its 170 kills. Two causes, each proved alone: (1) the
   TALLY from settle 7: a formula ground's loot now follows the pull it fights (src/core/hunt/danger.js dropPmAt in formulaPull), and from
   step 0 Muster's party-sized pull rounds apart from its as-built one, so a kill's drop chances move there (proof: HOLDER.linePm planted back
   at 800, the world and timeline hold at every settle and only the tally moves, from settle 7); (2) the WORLD from settle 8: the holding
   tank's line 800 -> 700 (src/data/danger.js HOLDER), the first window in which the four's tank dips between 17.5% and 20%.
   RE-PINNED 2026-11-23 (lane/monster-roles-ford-wings, REF_HERO regenerated by tools/gen-ref-hero.mjs, then every formula row by pack.mjs
   propose --write), glade-4 and glade-1-kite ONLY: Mosslight's carrion_crow, glade_poacher and walking_vine lose a point of evasion (the
   reference hero's worn accuracy at Level 15 to 40 is re-read off the kits), so glade-4 moves from settle 5 (kills 492 -> 489) and glade-1-kite
   from settle 6 (kills held, 140). warrens-4, sewer-2 and muster-steps-4 hold to the byte (200 / 99 / 170). Proof: on the tree before the
   regeneration with only the regenerated src/data/monsters.js laid in (to-hit.js and the packs as they were), all five hold this pin.
   RE-PINNED 2026-11-23 (lane/scale-early-grounds, merged onto set/v0.2.144 41fa973cf), muster-steps-4's TALLY ONLY: its world and timeline
   hold at every settle on the set's pin, and so do its kills (170) and the four tier scenarios, to the byte. Cause: what a kill PAYS. The pay's
   reference is where the reference company holds (DANGER_GROUNDS refStep): Muster's is 610 now, its monsters' anchor 590 named apart
   (formulaStep), so a kill's Level XP and coin read 20 steps less of depth, and Muster carries its own coin level (coinPm 7000, measured: the
   reference hour 1.01 of wage(60), tools/balance-program/redesign/grounds/muster_barrows-ref.json).
   RE-PINNED 2026-11-23 (lane/skills-time-parity, 27 P-3 stage 7), THE SKILL CURVE AND ITS LINE: the four tier scenarios' run totals (tally) moved,
   world and timeline held at every settle, kills as pinned (200 / 492 / 140 / 99): the combat skills now cost a set ratio of the Level clock
   (src/core/xp.js over src/data/core-model.js SKILL_CURVE), so a member's skill XP crosses other levels than on the old geometric curve, and the
   run totals carry the levels it reached. muster-steps-4 (the scale) moved at every settle, kills held (170): its heroes hold every skill at
   their Level, which the old measured line read as 7 to 13 Levels over it (2 to 3 power steps on every rating); on the clock a skill reads as
   its own Level (src/core/bands.js skillLevelPm), so their skill part is 0, as the reference company's is. Proof: the base's src/core/xp.js,
   src/data/core-model.js, src/core/hunt/amount.js, src/core/bands.js and src/data/bands.js laid back over a copy of this tree: every pin holds
   (exit 0). Re-pinned again on the merge with set/v0.2.144 at 050a9b999 (first-hour-rewrite's tutorial rows): the same five, the same cause and
   proof on the merged tree. RE-PINNED on the merge with set/v0.2.144 at b05780245 (monster roles, REF_HERO, roads wave 3, designer reads)
   with the designer's dials of 29-tuning-pass section 7 item 10 (the move gates 10 -> 5 and 12/14 -> 8, the supply and rune gates at the
   Level the old careers reached them, Rat King's Crown 1,410 -> 1,700 ppm, Power Strike hitPm 700 -> 720): the same shape, every per-settle
   world, timeline and tally of the four tier scenarios held and only their run totals moved (kills 200 / 489 / 140 / 99 held); muster-steps-4
   moved from settle 1, kills held (170). Proof: the set's 13 src files this lane changes (src/core xp, bands, hunt/amount, hunt/abilities;
   src/data core-model, bands, abilities, items, monsters, runes, slot-ladders, stonecraft, supply-basics) laid back over a copy of the merged
   tree: every one of the set's pins holds (exit 0). Re-pinned again on the merge with set/v0.2.144 at 1f3fa9fe6 (scale-early-grounds' pay reference above,
   designer reads' Bold): the same shape and cause, the same 13 files laid back over a copy of that merged tree hold every one of its pins.
   RE-PINNED 2026-11-23 (lane/gear-phase-b, 12-targets 8.3: one material a tier, item Level 20 x (tier - 1), worn from it less 10), ALL FIVE:
   every scenario's full-set kit is the ladder by Level, and the ladder's item Levels moved (iron 15 -> 20 and worn from 10, steel 30 -> 40,
   mithril 45 -> 60, ...), so each hero's stats and power step grew: kills warrens-4 200 -> 229, glade-4 489 -> 508, glade-1-kite 140 -> 148,
   sewer-2 99 -> 105, muster-steps-4 held at 170 (its hashes moved). The engine is the pin's: git diff 7a338a8a7 HEAD -- src/core
   supabase/functions is one unused export (gear-stats.js sourceLevelOf, read by tools/gen-gear.mjs); on 7a338a8a7 (the lane before the
   re-stamp) all five hold the old pin. Re-pinned again on the merge with set/v0.2.144 at 31077c8bf (skills-time-parity): kills warrens-4
   200 -> 228, glade-4 489 -> 508, glade-1-kite 140 -> 148, sewer-2 99 -> 105, muster-steps-4 170 held. Proof: every src file this lane changes
   (the diff from the set, src only) laid back at the set's version over a copy of the merged tree holds every one of the set's pins.
   Re-pinned on the merge of lane/scale-grounds-2 (warrens-4): the Warrens' drop rows authored in hours and derived at its measured 125 kills a head
   (tools/gen-drop-hours.mjs) move its TALLY from settle 2; world and timeline hold.
   Re-pinned again on lane/scale-grounds-sweep (all five: kills warrens-4 228 -> 234, glade-4 508 -> 512, glade-1-kite 148 -> 147, muster-steps-4 170 -> 171, sewer-2 105 held): the worlds moved on DATA alone, the REF_HERO evasion
   regeneration (tools/gen-ref-hero.mjs, then pack.mjs propose --write on every formula ground) and the Warrens' re-measured band (new-ground.mjs). The
   engine is the pin's: the diff of src/core and supabase/functions against the set is empty. Not laid back on a copy (usage).
   RE-PINNED 2026-11-26 (lane/scale-grounds-sweep steps 2-3), warrens-4's RUN TOTALS ONLY: every world, timeline and per-settle tally hash and
   every kill count held (234); the one moved field is totals.rares 2,762 -> 2,679. Cause, data: the Iron Sword and Iron Warhammer left the
   Sewer for the Glade (one base a ground), so their sale dial is the Glade's (loot-sale.js, the highest dial of the grounds that drop it) and the
   Steel Sword's and Steel Warhammer's LOWER_TWIN floor followed (vendor bid 100 -> 78, 72 -> 55). Proof: warrens-4 played on the set's tree
   (5d2434803, git archive) and on this one, the totals diffed field by field. The engine diff against the set is empty.
   glade-4's TALLY, the same lane after its Glade rows settled: the iron pieces the bronze grounds gave up drop in the Glade (the Iron Sword on
   the crow, the Oak Wand on the bear, the Oakboard Spellbook and the Bramble Blade on the vine, the Iron Hatchets on the poacher), so its
   loot draws shift from the first settle: items and the coin rolls beside them move (coin 6,052 -> 6,041), kills hold (512), world and timeline
   hold. Proof: glade-4 played on the set's tree and on this one, totals diffed field by field.
   RE-PINNED 2026-11-26 (lane/ci-reds-1126b, GitHub 45879403066 on next 79f265559), glade-4's and glade-1-kite's TALLY ONLY: every world and
   timeline hash and every kill count held (512 / 147); glade-4's tally moves from settle 1, glade-1-kite's at settles 7, 9 and 11. Cause, data:
   the sweep's Glade rows after its own re-pin (12e6b4fb4, 826ce98ca: one Scarce weapon a body, so the Oak Wand leaves the bear's Scarce for
   the vine's Rare beside the Oakboard Spellbook, the Ironbound Shield goes Rare on the sluicer). Proof: src/data/monsters.js of 9ed4c362e (the
   pin before) laid back over a git archive of set/v0.2.144 b6f8409d2: all five scenarios hold the old pin (exit 0), Signatures (dark) included.
   RE-PINNED 2026-11-27 (lane/refhero-recut step 1, 12-targets 8.5 item 2), DATA ONLY, sewer-2 and muster-steps-4: warrens-4, glade-4 and
   glade-1-kite hold. Cause: src/data/to-hit.js REF_HERO from the careers on the Level clock (merged from lane/scale-grounds-sweep-refhero)
   moves muster-steps-4 (world from settle 1, kills 171 held: a formula ground reads its aim and evasion from REF_HERO), and src/data/
   monsters.js moves sewer-2 (kills 105 -> 108: the Sewer's rows rewritten on that REF_HERO by gen-ground-stats, played off the scale as
   hand rows, and their drops re-derived from hours). Proof, one file at a time over a git archive of set/v0.2.144 43df64f73: to-hit.js alone
   moves muster-steps-4 (the four tier scenarios hold), monsters.js alone moves sewer-2, danger.js (the four bronze bands) alone holds all five
   (exit 0). The engine (src/core, supabase/functions) diff against the set is empty.
   RE-PINNED 2026-11-27 (lane/refhero-recut step 2, merged with set/v0.2.144 414ccd436), DATA ONLY: warrens-4 (kills 234 -> 245), glade-4
   (512 -> 520) and glade-1-kite (147 -> 148) move whole, muster-steps-4's TALLY only (world, timeline, kills 171 held), sewer-2 holds. Proof,
   one file of this tree at a time over a git archive of step 1 (067cc8a4e): src/data/monsters.js alone moves the three tier scenarios (the
   Glade's and the Warrens' rows on the clock's REF_HERO, played off the scale as hand rows, their drops from hours) and nothing else;
   src/data/danger.js alone moves muster-steps-4's tally only (Muster's refStep 630 -> 610: the pay and the loot read refStep); the Muster
   pack alone holds all five. The engine diff against the set is empty.
   RE-PINNED 2026-11-27 (lane/refhero-recut step 3), glade-4's TALLY only (from settle 11; world, timeline, kills 520 held): the crow's rows
   back on the set's chances (drop-tables rare-pace, gen-drop-hours --convert). Proof: the pin holds on a git archive of 5b6b28906 (exit 0, the
   late grounds re-cut and every catalogue regenerated), and this tree's src/data/monsters.js alone over it moves glade-4's tally at settle 11. */
/* RE-PINNED 2026-11-27 (lane/p1-personal-loot, 20-v030 lane P1), THE WORLD HASHES ONLY, all five scenarios: every timeline and tally hash
   and every kill count held (the --write diff moves 65 "world" lines and nothing else). Cause: the world's field list gains the hero unit's
   `took` (src/core/hunt/took-part.js PERSISTED: whether it struck or healed in the pull in force), so every stored world string is one
   field longer and world-state.js SHAPE moves. Personal loot is off here (no scenario hands personalLoot), so nothing reads the mark. Proof:
   this tree with the base's src/core/hunt/world-state.js laid back alone (its MODULES without took-part.js) holds all five pins (exit 0,
   11 mutants caught): drops.js `share`, the rewards' took-part walk, combat-sim's loot streams and the l:<unit> seed domain move no byte. */
/* RE-PINNED 2026-11-27 (lane/front-seat, 12-targets 8.9.1: THE CLOSE, A COMBAT RULE MEANT TO MOVE A HUNT), muster-steps-4's TIMELINE and
   TALLY only, from settle 3 (every world hash and the kills, 171, held); the four tier scenarios hold. Cause: on the Danger scale a ranged
   hero a pinning monster (src/data/monster-roles.js `pins`: a brute, a swarm, a warder) stands beside and is on fights where it was caught
   (src/core/hunt/roles.js rangedPos `pinned`), so the four's ranger and mage stand where they once walked off. Proof, laying the set's files
   back into this tree one by one: the set's src/core/hunt/roles.js, src/core/hunt/monster-roles.js and src/data/monster-roles.js hold all
   five pins (exit 0, 11 mutants caught); with only the set's roles.js back (this lane's reach, a row with no hero in it taking every row,
   monster-roles.js reachPick, kept) all five pins hold (exit 0): the pin alone moves muster-steps-4. */
/* RE-PINNED 2026-12-20 (lane/hunt-drops-2), DATA ONLY; every kill count held. Cause: the junk cut took 14 Commons off the drop tables and their shop
   value went into the kill's coin, so a kill draws fewer rows and pays other coin. Proof: this tree with lane/hunt-drops' src/data/monsters.js,
   danger.js and ground packs laid back holds all five of that lane's pins. */
/* RE-PINNED 2026-12-20 (lane/hunt-drops), DATA ONLY, the five scenarios' TALLIES, and the timelines where a landed piece is named; every world hash and kill count
   held. Cause: a plain drop now lands Fine one time in five (src/data/gear-profiles.js FINE.dropPm 200), so a landed piece is another id of the same base. Proof: the
   lane's first commit a71519fec2 with FINE.dropPm at 0 and nothing else changed holds all five old pins. */
/* RE-PINNED 2026-11-27 (lane/imbue-engine, 21 D-18), THE WORLD HASHES ONLY, all five scenarios: every timeline and tally hash and every
   kill count held (the --write diff moves 65 "world" lines and nothing else). Cause: the world's field list gains the unit's `leechMilli`
   (src/core/hunt/imbue-leech.js PERSISTED: the thousandths a worn Leech carries to its wearer's next blow), so every stored world string
   is one field longer and world-state.js SHAPE moves. Imbuements are dark here (no scenario hands wornImbues), so nothing writes it and
   no blow, heal or conversion moves. Proof: this tree with the base's src/core/hunt/world-state.js laid back alone (its MODULES without
   imbue-leech.js) holds all five old pins (exit 0, 11 mutants caught), the fire size over the room and the conversion included. */
/* RE-PINNED 2026-11-29 (lane/bc-reds-econ, the bench cut, 09-crafting 4.18), DATA ONLY, warrens-4's TALLY only (from settle 2; every world
   and timeline hash and every kill count held, 245 / 520 / 148 / 108 / 171; the other four scenarios hold). Two rulings of the cut, each
   proved alone on a git archive of this tree: (1) call 5c, Chief Coppercap's new Rare row (src/data/monsters.js `steelgrate`, 30 authored
   hours): with that one row taken out every per-settle tally hash holds and only the run totals move; (2) call 1a, Gold Ore is Junk
   (src/data/items.js gold_ore loses `raw`): the run totals diffed field by field against set/v0.2.144 58d9d9acc4 move in totals.commons
   alone, 677 -> 713 (the run's 3 Gold Ore), items, XP, coin, rares, store and kills equal. The combat engine's diff against the set is
   empty (src/core/combat-sim.js, src/core/hunt/**): the cut moved the town half of the edge and src/core only. */
/* RE-PINNED 2026-12-12 (lane/pay-bands-v039, 12-targets 34), muster-steps-4's TALLY ONLY, from settle 1; every world and timeline hash and its kills
   (188) and settles (12) held, the other four scenarios hold. Cause: Muster Barrows' coin level src/data/danger.js coinPm 7700 -> 9900 (the EL-PAY
   re-cut on personal loot with the way), so each kill's coin moves. Proof: the guard on this tree before the re-pin was red on muster-steps-4's
   tally alone (guards-for --run: "the tally moved at settle 1 of 12 (kills 188, pinned 188)"), with only src/data/danger.js coinPm moved in src/. */
/* RE-PINNED 2026-12-11 (lane/party-pay, 12-targets 31), muster-steps-4's WORLD, TIMELINE AND TALLY from settle 4; its kills (188) and
   settles (12) held, the other four scenarios hold. Cause: a scale kill pays each of two or more living heroes PAY.partyPay 1.15 of its
   even share (src/core/hunt/xp-share.js depthSplit), so this four's Level XP moves. Proof: PAY.partyPay laid back to 1 on the merged tree
   (Bold's last line and the Hask's Ford / Flooded Wing dials left in): all five of the set's pins hold (exit 0, 14 mutants caught). */
/* RE-PINNED 2026-12-11 (lane/newcomer-pace, 12-targets section 30), THE RUN TOTALS ONLY: all five scenarios' run-total tally moved, every
   per-settle world, timeline and tally hash and every kill count held. Cause: src/data/core-model.js LEVEL_HOURS firstS 36 -> 20, so combat
   skill levels 1-8 cost less (src/core/xp.js) and the run totals carry the levels and XP each member holds. Proof: the base's
   src/data/core-model.js laid back over this tree: all five pins hold (exit 0, 14 mutants caught). */
/* RE-PINNED 2026-11-29 (lane/early-pace, LEVEL_PACE.early), THE RUN TOTALS ONLY: all five scenarios' run-total tally moved, every per-settle
   world, timeline and tally hash and every kill count held (245 / 520 / 148 / 108 / 171). Cause: the combat skills follow the first Levels'
   ramp (src/data/core-model.js LEVEL_HOURS firstS 36, pauseAt 5; src/core/xp.js timeStepOf), so skill levels 1-8 cost less, every skill
   total from level 2 on is lower and the run totals carry the levels and XP each member holds. Proof: the set's src/core/xp.js and
   src/data/core-model.js laid back over a copy of this tree: every one of the set's pins holds (exit 0, 11 mutants caught). The previous
   commit of this lane (the ramp at firstS 30, unpaused) was already red here (warrens-4's run totals, the first it names). */
/* RE-PINNED 2026-11-29 (lane/fix-parity-pins; lane/a29-econ merged at 3d29c5cb8 unpinned, red on next run 46316557986), muster-steps-4's
   TALLY ONLY (from settle 1; every world and timeline hash and every kill count held, the other four scenarios hold). Cause: a four's
   depth pays in gold (designer, 12-targets C-6/C-7): src/core/hunt/danger.js coinDepthRatio, PAY.coinBelow 1.2% / coinFloor 0.4 under
   the reference, and this four's Steady plan holds under Muster's. Field diff at settle 1: each member's delta.gold and summary.gold
   alone (704 -> 490), run totals coin 32009 -> 22266. Proof on git archives of 7546c78c9: the pre-econ src/core/hunt/danger.js laid
   back alone holds all five pins (exit 0, 11 mutants caught); the pre-econ start-kit.js (60 shrimp) alone stays red, so food moves none. */
/* RE-PINNED 2026-11-30 (lane/nk2-heal-cap, the designer's NK-2: a pack's mends capped at MEND_CAP of its max HP a pull), THE WORLD HASHES
   ONLY, all five scenarios: every timeline and tally hash and every kill count held, settle for settle. Cause: the stored world carries two
   new pack fields, the pull's mend book (src/core/hunt/monster-spells.js PERSISTED pack mendCap, mended: null and 0 on these grounds). No
   pinned hunt meets a mender (the Glade's Rally is a formula row, and glade-4 and glade-1-kite play off the scale), so nothing it plays moved. */
/* RE-PINNED 2026-12-01 (lane/qa6-reserve, QA pass 6 P3: "Flame Volley never used (condition never met)"), THE BAR'S BOOKKEEPING ONLY, all
   five scenarios: every kill count held (245 / 520 / 148 / 108 / 171). Cause: a slot that waits behind its lane's reported wait, or ahead of
   the slot that fires, now says why once per change (src/core/hunt/conditions.js notePassed: a `rule_passed` event, its reason kept on the
   unit's ruleWait under '#' + the rule id), and the hunt report counts it with the waits. So every world hash moved (the kept reasons), and
   the timeline and tally at the 27 settles where a new reason was said (the event, and the report's waits in the members' share). Proof:
   this tree with notePassed returning at once holds every one of the old pins (exit 0, 11 mutants caught). */
/* RE-PINNED 2026-12-02 (lane/qa8-notices, QA pass 8 P3: "Healing: Heal 100%" beside "Greater Mend used 108 times"), TIMELINE AND TALLY ONLY:
   every world hash and every kill count held (245 / 520 / 148 / 108 / 171). Cause: a cast heal event names its spell (src/core/hunt/heal-rules.js
   landHeal `ability: row.id`), so the heal events and the report ledger heal-by-source keys move; no HP, blow or roll moves. */
/* RE-PINNED 2026-12-02 (lane/qa11-design2, 12-targets 21.6), muster-steps-4 ONLY (the tally from settle 1, the world and timeline from settle 5, every
   kill count held, the other four scenarios to the byte): this four opens at step 0, under Muster's floor of 520, where a kill's coin and drops keep the
   floor's share now (src/core/hunt/danger.js paidOn). Proof: paidOn answering the step itself, on a copy of this tree with the under-entry lever's 13
   kept, holds all five old pins (exit 0, 11 mutants caught). */
/* RE-PINNED 2026-12-04 (lane/qa14-server2, QA pass 14: pressed Turnip Juice never drunk), THE BAR'S BOOKKEEPING ONLY, all five scenarios, every kill
   count held (245 / 520 / 148 / 108 / 171). Cause: the start bar holds the hero's own Turnip Juice before the store's drink (src/data/start-kit.js
   START_BAR d_drink_own; 1125-drink-own-first.sql). No pinned hero carries Turnip Juice, so the slot waits on no_stock: the report's rule rows list it
   (every tally from settle 1) and a drinker keeps its reason in ruleWait['#d_drink_own'] (the world and timeline where it first waits: warrens-4 at
   settle 10, glade-4 3, glade-1-kite 5, sewer-2 11; muster-steps-4's world held). warrens-4 diffed both ways at every settle: the same events, own uses
   and store buys. Proof: this tree with the d_drink_own row taken out of START_BAR holds every old pin (exit 0). */
/* RE-PINNED 2026-12-04 (lane/sec-fix-a, the pre-EA Security review Part A F1: one NPC sale price), muster-steps-4's TALLY ONLY: its world and
   timeline hold at every settle, its kills (171) and the four tier scenarios to the byte. Cause: the run totals carry the shop's bid for the
   loot (catalogue.js vendorPriceOf), and src/data/loot-sale.js dials only the open grounds now: Grave Dust and Gold Bars, which Muster drops,
   sold at the staged Catacomb wings' x1 (19 and 16) and now at the shipped grounds' 0.7 (13 and 11), the price hr_hunt_vendor_value already
   paid. Proof: the base's src/data/loot-sale.js laid back over this tree holds all five old pins (exit 0, 11 mutants caught). */
/* RE-PINNED 2026-12-05 (lane/undertow-road, 23-spell-audit.md section 4: Undertow cut into the alone rule; the Talents switch on), THE TALLY ONLY of the
   four scenarios with a Healer (warrens-4, glade-4, sewer-2, muster-steps-4, from settle 1): every world and timeline hash and every kill count held
   (245 / 520 / 148 / 108 / 171), glade-1-kite held whole. Cause: the Healer's default bar loses d_undertow (src/data/rule-subjects.js), so the report's
   bar rows drop it and Spring Tide's slot moves 8 -> 7 (warrens-4's settle-1 members diffed against origin/main: that row and that index, nothing
   else). Undertow never fired in a party and Pestilence's alone rule never holds beside another hero, so no blow moved. Proof the switch moves
   none: origin/main with TALENT_RULES.live true holds all five old pins (no pinned hero's settle hands the engine a build). */
/* RE-PINNED 2026-12-05 (lane/talents-ux, QA pass 18 P2-8: the Healer's alone rule never fired), A BALANCE DIAL MEANT TO MOVE THEM: warrens-4, glade-4
   and sewer-2 from settle 1, world, timeline and tally (kills 245 -> 256, 520 -> 559, 108 -> 111); glade-1-kite (no Healer) and muster-steps-4 held
   whole. Cause: the Healer's default Pestilence waits on mana at least 40%, not 78% (src/data/rule-subjects.js SICKNESS_WHEN), so a pinned
   Healer casts it between heals and the packs die sooner. The lane's other engine change (the old Talents' src/core/talents.js: the suggested road follows the
   bar) moves none: no pinned hero's settle hands the engine a build or a standing rule. Proof: this tree with SICKNESS_WHEN back on 78 holds all
   five old pins (exit 0). */
/* NOT RE-PINNED (lane/sig-flame, 2026-12-06, the cloud branch merged over main 7489b59756, then 03ac4ca36f): the old Inner Flame skill's regen retired
   (02-architecture.md 2b, 1155-retire-old-flame-regen.sql) and every hero recovers at src/core/vitals.js REGEN_BASE_PM 1019, the rate the
   old skill's Level 1 gave every untrained hero, so every pin above holds as main left it (exit 0, 14 mutants caught). The cloud branch had
   the base at 1000 and moved warrens-4's kills 245 -> 240; that dial left two bands (level-curve C7, lineup-v4 V4-1) and is not shipped. */
/* RE-PINNED 2026-12-06 (lane/engine-movement, the combat-movement QA and Tyler's "the party walked right past the swarm of bats"), A RULE
   MEANT TO MOVE THEM: all five from settle 1, world, timeline and tally (kills warrens-4 256 -> 256, glade-4 559 -> 536, glade-1-kite
   148 -> 145, sewer-2 111 -> 111, muster-steps-4 171 -> 188). Causes, all in src/core/hunt: a ranged hero in range stops to shoot and a
   kiter steps off only a monster in melee, to a claimed tile it walks to the end, never back past its chaser (roles.js keepDistance,
   stepAway, rangedPos); no hero stops on a tile another holds (movement.js standable); a follower nearer the leader than its trail tile
   waits (movement.js followTrail); a living pack of a pocket still ahead in the lap that sees the walking leader is pulled there
   (pull-cycle.js packOnTheWay: Muster's pikemen, +17 kills). */
/* RE-PINNED 2026-12-07 (lane/release-batch-1206, the two rule changes MEANT to move a hunt, together for the first time): only
   muster-steps-4 moved, from settle 1 (kills 188 on lane/movement-dials alone, 170 on lane/challenge-hold alone, 185 together); the other
   four held each lane's pin. Causes: the tank's Challenge holds 10 s over its 8 s cooldown (src/data/hunt-roles.js CHALLENGE.holdMs,
   lane/challenge-hold) on Muster's pulled packs, now walked to by packOnTheWay and the new stand and kite rules (lane/movement-dials).
   lane/slot-edit-dup's placeBar rule moves no pinned hero (each runs an untouched bar). */
/* RE-PINNED 2026-12-07 (lane/combat-fixes-1207, Tyler's playtest: "the tank zigzags while moving"), A RULE MEANT TO MOVE THEM: sewer-2 and
   muster-steps-4 from settle 1, world, timeline and tally (kills 111 -> 111, 185 -> 186); warrens-4 and glade-4 held whole (their density-8
   rings are closed, so the leader still walks the plain way and the walled pull takes him), glade-1-kite held whole (a kiter keeps the plain
   way). Cause, in src/core/hunt/pull-cycle.js travel: a melee leader's way in is planned round the monsters standing when that is no more
   than six steps longer (movement.js wayRound: no walk into one, blocked wait and side-step; the walled pull reads the plain way's first
   step only). Nothing else in the lane reaches the engine (its other files are the view's: src/hunt-view/scene.js, src/data/hunt-vfx.js). */
/* RE-PINNED 2026-12-12 (one kind of hunt, the owner's ruling; the person approved retiring the party/solo XP table), A RULE MEANT TO MOVE THEM:
   every scenario off the Danger scale moved (warrens-4 first, at settle 8, kills 254 as pinned; glade-4's world, glade-1-kite's and sewer-2's
   timeline and tally); muster-steps-4, on the scale, held whole. Cause, proved on a copy of this tree with the old src/core/hunt/xp-share.js and
   src/data/party-class-xp.js laid back (every pin held, exit 0): a hunt off the scale is paid PAY.partyPay (x1.15 for two or more,
   src/core/hunt/danger.js partyPayOf) in place of the class-mix table, and a lone hero no solo boost, so Levels and the rolls behind them move.
   The Wickstead rows this lane re-wrote (Level 10 floor) are on no pinned ground. */
/* RE-PINNED 2026-12-12 (same lane, level-curve C6), THE TALLY ONLY: warrens-4's run totals moved (world and timeline held, kills 254 as pinned);
   the other four held whole. Cause, proved on a copy of this tree with the previous src/data/core-model.js laid back (every pin held, exit 0):
   LEVEL_CURVE steps 16-20 spread (thresholds from Level 17 fall), so the four's Level 40 heroes read their Level XP against lower thresholds. */
/* RE-PINNED 2026-12-13 (gear cuts, thread "Add real sell-or-use loot choices", 30-gear-cuts.md), A RULE MEANT TO MOVE THEM: warrens-4's
   timeline moved at settle 10 (kills 254 as pinned); the other four held whole. Cause, proved on this tree with src/data/gear-cuts.js cutOfDrop
   answering the base alone (every pin held, exit 0): a plain piece now lands as itself or one of its cuts, chosen by where its own die fell
   (rng.land, the same one draw), so a drop's id in the timeline moves and no die does. */
/* RE-PINNED 2026-12-20 (lane/hunt-drops-3, ground caches 1438), A ROW MEANT TO MOVE THEM: warrens-4's world moved at settle 10 (kills 254 as
   pinned); the other four held whole. Cause, proved on this tree with hunt-grounds.js joining no CACHE_DROPS row (every pin held, exit 0): the
   Warrens' sealed cache is one more drop row on its own die, so the stream after it moves. */
/* RE-PINNED 2026-12-22 (systems audit item 15, the owner's yes), A RULE MEANT TO MOVE IT: muster-steps-4 only, at settle 4 with its 187 kills as
   pinned. A walking boss on the Muster pays 7.6 of a Level share and every other kill 0.9 (src/data/danger.js bossXpPm, restXpPm), and the heroes'
   Levels move their rolls. Green on the commit before that change, red from it. */
/* RE-PINNED 2026-12-22 (systems audit items 1, 4, 5, 8), RULES MEANT TO MOVE IT: muster-steps-4 only (kills 188 as pinned at settle 4), the
   four off the scale held whole. On the scale a critical hit, a weakness and a bane weapon each count under their own cap instead of sharing the
   gear's one, and the ranger's arrows add their tier's steps (src/core/hunt/amount.js strikeSteps, AMOUNT.ammoSteps). */
/* RE-PINNED 2026-12-23 (the decision audit, the owner's "Yes, both"), DEFAULTS MEANT TO MOVE THEM: all five from settle 1 (kills warrens-4
   254 -> 281, glade-4 537 -> 594, glade-1-kite 148 -> 151, sewer-2 111 -> 114, muster-steps-4 187 -> 195). Cause: a hero nobody set stands
   Defensive as the tank and Offensive as anyone else (1621), and the Mage's two 70% mana gates are out (1620; src/data/rule-subjects.js).
   Proved on this tree with those two put back: every world, timeline and tally held at all 60 settles. Warrens-4's and glade-4's run totals
   alone still moved there: the fixture's bill now lists its buys by name (play-ground.mjs byName). */
/* RE-PINNED 2026-12-23 (where a ranged hero stands), A RULE MEANT TO MOVE THEM: warrens-4 from settle 1 (kills 281 as pinned), glade-4 from 1
   (594 -> 592), sewer-2 from 5 (114 -> 116), muster-steps-4 from 1 (195 as pinned); glade-1-kite held at every settle. Cause: a healer picks a
   spot it can heal the leader from, and no ranged hero walks through the ring to its spot (src/core/hunt/roles.js leaderInReach, rangedPos).
   Proved: the set without the two (998bdc649e) holds every pin. */
/* RE-PINNED 2026-12-23 (claude/project-thread-b3aj5x, the owner's ruling that no weapon types share an ability), DATA MEANT TO MOVE THEM: every
   world, every four's tally, and sewer-2's timeline; every kill count held (281 / 592 / 151 / 116 / 195).
   Cause, read by laying the settles beside origin/set/v0.3.40's (6f3508686a): a unit carries its opening (openOn, openPm), and the start bars hold
   each weapon type's Counter, so the fight's report lists one more action (Stand Fast, Purifying Spring). Sewer-2's front hero casts its own moves. */
/* RE-PINNED 2026-12-23 (the weapon abilities joined with claude/project-thread-djrvqr 633fb6b469), RULES MEANT TO MOVE THEM (owner 2026-12-23:
   weapon weaknesses and resistances on every hit, stats by rarity): all five from settle 1 (kills 281 -> 286, 592 -> 578, 151, 116, 195 -> 201).
   Proved by laying the old files back one at a time over the join: with a weakness at x1.20 on a basic alone and no resistance (combat.js
   WEAKNESS_BONUS, damage.js typePm) warrens-4 holds; with the slimes weak to Swords again (monster-classes.js) glade-4, glade-1-kite and sewer-2
   hold; with an element's answer held to the conditional ceiling again (amount.js) muster-steps-4's world and timeline hold, its tally alone
   moving with what a kill pays (danger.js). The Catacombs lap fix (movement.js, roles.js) moves none of them. */
/* RE-PINNED 2026-12-23 (new heroes at Distance 3 and 4, Tyler), DEFAULTS MEANT TO MOVE THEM: every pin with a healer or a Mage (kills warrens-4
   281 -> 288, glade-4 592 -> 584, sewer-2 116 -> 115, muster-steps-4 195 -> 204); glade-1-kite, a lone ranger, held. Cause: the healer's
   default 5 -> 3 and the Mage's 6 -> 4 (src/data/rule-subjects.js, 1826). Proved: with 5 and 6 put back every pin holds. */
/* RE-PINNED 2026-12-23 (the weapon abilities joined with main 9a5d855792, v0.3.40): both sides above, together. Proved: with main's Distances
   (rule-subjects.js) and its Culvert Bat (monster-roles.js, monsters.js) put back to the abilities' own, all five pins of 5bbe48c12a hold. */
/* RE-PINNED 2026-12-24 (v0.3.44's set), RULES AND DATA MEANT TO MOVE THEM, every kill count held: muster-steps-4 (601cf116f2: heavy armor keeps
   more off a hit beside a shield, amount.js shieldArmorSteps, the owner's 10 to 12%) and warrens-4's TALLY only (c7198d60ec: the Warrens' drop
   rows cut from 125 kills a head, not 120, so each chance is about 4% lower). Proved: with the old rows and no shieldArmorSteps all five hold. */
/* RE-PINNED 2026-12-25 (claude/project-thread-pff25g, Tyler: every weapon lootable), DATA MEANT TO MOVE IT: warrens-4's TALLY only, kills, worlds and
   timelines held: the Warrens' rare weapon rows moved, and a piece another way uses lands at its new share (loot-bands.js OFF_WEIGHT_PM, OFF_WEAPON_PM). */
/* RE-PINNED 2026-12-25 (the first adventure), DATA MEANT TO MOVE IT: every starting weapon's own ability interrupts a wind-up (src/data/abilities.js `interrupts`,
   Tyler 2026-12-25: the boss teaches the interrupt with the weapon the hero was made with), so warrens-4's world moves, kills held at 281; and sewer-2's TALLY alone,
   the Sticky Core now dropping from Sump Slimes. Proof: main's abilities.js and monsters.js laid under this engine hold every pin, one of them alone does not.
   Joined with v0.3.52's set the same day: every scenario but sewer-2 now has a wind-up a hero stops, so four worlds move for that one
   reason (kills glade-4 582 to 576, glade-1-kite 151 to 152, muster-steps-4 196 to 197). Proof: this abilities.js alone laid on that set's tree writes these kills, and
   combat-sim.js, pull-cycle.js and monsters.js alone each keep the old ones. */
/* RE-PINNED 2026-12-24 (claude/new-weapons), DATA MEANT TO MOVE IT: muster-steps-4's TALLY only, kills held: the Muster Barrows drops the Mithril
   Scythe, so its loot is rolled on a longer row. Proved: the other four hold, and so do its world and timeline.
   RE-PINNED 2026-12-24 (a combat skill worth a gear tier), A RULE CHANGE MEANT TO MOVE THEM: the Danger scale's scenarios move, their heroes hold every
   combat skill at their Level, so those with no shield stand over the usual Defense and the tank over the usual Melee (src/core/bands.js skillPartPm).
   RE-PINNED 2026-12-25 (no soft cap over the usual skill, the owner's), A RULE CHANGE MEANT TO MOVE IT: muster-steps-4 only, kills held; three of its four
   hold no shield, so their Defense stands 39 over the usual (src/core/bands.js skillPartPm). The other four scenarios stand on no Danger scale and hold.
   RE-PINNED 2026-12-25 (critical hits are rolled), A RULE CHANGE MEANT TO MOVE IT: muster-steps-4 alone moves (kills held at 205), a critical hit is now
   its own draw on every hero's blow there. The three other pins that moved are TALLIES only: the lifetime count of critical hits nobody read is gone
   from them. Proved: every world, timeline and kill count of the four tier hunts holds. */
/* RE-PINNED 2026-12-25 (Tyler, Hask's Ford: "this just gets skipped over"), A RULE CHANGE MEANT TO MOVE THEM, every kill count held: a cleared pack
   stays down until its lap ends (pull-cycle.js doneThisLap), so every stored world and timeline holds fewer standing monsters. The tallies of
   warrens-4, glade-4 and glade-1-kite did not move at all; sewer-2's and muster-steps-4's did. */
/* RE-PINNED 2026-12-25 (Tyler, "Deeper limit, stronger gear"), A NUMBER MEANT TO MOVE IT: muster-steps-4 alone, 205 kills to 196: its four wear kits under
   the Barrows' own item Level, and gear counts twice on a hunting ground (danger.js POWER.groundGearPm). Proved: at groundGearPm 1000 it kills 208
   (the rolled critical hits), and the four tier hunts hold every kill, world and timeline either way. */
/* RE-PINNED 2026-12-27 (Tyler, "ray hold kinda stuck over here"), A RULE CHANGE MEANT TO MOVE IT: muster-steps-4 alone. A back-row hero with enemies on it backs up
   toward the tank (help.js HE-2). No bar there is set to help, so nobody goes. The four tier hunts hold. */
/* RE-PINNED 2026-12-26 (Tyler, "all these %'s should add up"), A RULE CHANGE MEANT TO MOVE IT: muster-steps-4 alone, 199 kills to 203: marks, statuses and
   meals no longer share one limit (amount.js, power-ledger.js), so each adds what its card says. The four tier hunts stand on no Danger scale and hold. */
/* RE-PINNED 2026-12-26 (Tyler, "the boss is facing the camera ... for all bosses"), A RULE CHANGE MEANT TO MOVE IT: sewer-2 alone. The Rat King's pack
   stands level with him, so a Melee leader now pulls him from the south (roles.js metInFront). warrens-4 holds to the hash: Chief Coppercap was met from
   the south already. So do glade-4, glade-1-kite and muster-steps-4 (Captain Hask, not turned). */
/* RE-PINNED 2026-12-27 (Tyler, "lets have them doing something around the maps", "the initial target is the 'first one in line'"), A RULE CHANGE MEANT TO MOVE
   IT: every scenario. A pack stands spread round its room (src/data/grounds/dens.js), is roused when the leader comes near and runs at him before its roles
   choose (pull-cycle.js, monster-roles.js runsIn), and a ranged hero waits out a full doorway (roles.js, movement.js setGoal). */
const SCENARIOS = Object.freeze({
  'warrens-4': { hunt: 'coppercap_warrens', L: 40, roles: ['tank', 'healer', 'ranger', 'mage'], fullSet: true, density: 8, settles: 12 },
  'glade-4': { hunt: 'mosslight_glade', L: 24, roles: ['tank', 'healer', 'ranger', 'mage'], fullSet: true, density: 8, settles: 12 },
  'glade-1-kite': { hunt: 'mosslight_glade', L: 26, roles: ['ranger'], fullSet: true, settles: 12 },
  'sewer-2': { hunt: 'millrace_sewer', L: 20, roles: ['melee_dps', 'healer'], settles: 12 },
  /* the Danger scale and its amount pipeline (lane/stage3-pipeline): a four on Muster Barrows, the leader's plan on Steady from the ground as built */
  'muster-steps-4': { hunt: 'muster_barrows', L: 60, roles: ['tank', 'healer', 'ranger', 'mage'], fullSet: true, plan: { risk: 'steady', danger: 0 }, settles: 12 },
});

const h12 = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);

/** One scenario on `P` (loadPlay of the repo or a planted copy): per settle, its three hashes; and the chains. */
function fingerprint(P, sc) {
  const settles = [];
  const r = P.run(sc.hunt, sc.L, sc.roles, { spanMs: sc.settles * WINDOW, windowMs: WINDOW, secret: SEED, fullSet: sc.fullSet === true,
    ...(Number.isInteger(sc.density) ? { density: sc.density } : {}),
    ...(sc.plan ? { plan: sc.plan } : {}),
    onWindow: (out) => {
      settles.push({
        world: h12([out.worldSwingFrom, out.worldSwingTo, out.settledTo, out.world === null ? 'null' : out.world].join('|')),
        timeline: h12(JSON.stringify(out.events) + '|' + JSON.stringify(out.track) + '|' + JSON.stringify(out.units)),
        tally: h12(JSON.stringify(out.members)),
      });
    } });
  const chain = (k) => h12(settles.map((s) => s[k]).join(','));
  return { settles: settles.length, kills: r.totals.kills, world: chain('world'), timeline: chain('timeline'),
    tally: h12(chain('tally') + JSON.stringify([r.totals, r.members, r.items, r.heroXp, r.killsBy])), each: settles };
}

/** Every scenario's fingerprint against the pin: null when all three chains hold, else where the first one broke. */
function against(P, pin, names) {
  for (const name of names) {
    const f = fingerprint(P, SCENARIOS[name]);
    const p = pin.scenarios[name];
    if (!p) return name + ': not pinned (run --write)';
    if (f.settles !== p.settles) return name + ': ' + f.settles + ' settles, pinned ' + p.settles;
    for (const k of ['world', 'timeline', 'tally']) {
      if (f[k] === p[k]) continue;
      const at = f.each.findIndex((s, i) => !p.each[i] || s[k] !== p.each[i][k]);
      return name + ': the ' + k + ' moved' + (at >= 0 ? ' at settle ' + (at + 1) + ' of ' + f.settles : ' (the run totals)') + ' (kills ' + f.kills + ', pinned ' + p.kills + ')';
    }
  }
  return null;
}

const R = makeReport('hunt-core/engine-parity');
const P = await loadPlay(ROOT);

if (process.argv.includes('--write')) {
  const out = { note: 'tests/hunt-core/engine-parity.mjs --write. Re-pin only for a change meant to move what a hunt does, and say why in the commit.', window: WINDOW, seed: SEED, scenarios: {} };
  for (const name of Object.keys(SCENARIOS)) {
    const f = fingerprint(P, SCENARIOS[name]);
    out.scenarios[name] = { settles: f.settles, kills: f.kills, world: f.world, timeline: f.timeline, tally: f.tally, each: f.each };
    console.log('  ' + name.padEnd(13) + ' ' + f.settles + ' settles, ' + f.kills + ' kills, world ' + f.world + ' timeline ' + f.timeline + ' tally ' + f.tally);
  }
  writeFileSync(BASELINE, JSON.stringify(out, null, 1) + '\n');
  console.log('engine-parity: pinned ' + Object.keys(SCENARIOS).length + ' scenarios in tests/hunt-core/engine-parity.baseline.json');
  process.exit(0);
}

const PIN = JSON.parse(readFileSync(BASELINE, 'utf8'));
R.ok(PIN.window === WINDOW && PIN.seed === SEED, 'the baseline was pinned on another window or seed');
const names = Object.keys(SCENARIOS);
R.ok(names.every((n) => PIN.scenarios[n]) && Object.keys(PIN.scenarios).every((n) => SCENARIOS[n]), 'the baseline pins other scenarios than this file runs (run --write)');
for (const name of names) {
  /* each scenario must be a hunt worth pinning: every settle played, and kills in it */
  const p = PIN.scenarios[name];
  R.ok(p && p.settles === SCENARIOS[name].settles && p.kills > 0, name + ': the pin is not a full hunt with kills');
}
const why = against(P, PIN, names);
R.ok(!why, 'pinned: ' + why);

/* THE INDEX AUDIT (unit-index.js current): every answer checked against a fresh build of the same list, and counted. */
const AUDIT = ['src/core/hunt/unit-index.js', '  if (!ix || ix.units !== units || ix.n !== units.length) ix = inst.ix = build(units);\n  return ix;\n',
  '  if (!ix || ix.units !== units || ix.n !== units.length) ix = inst.ix = build(units);\n'
  + "  { const f = build(units); const same = (a, b) => a === b || (!!a && !!b && a.length === b.length && a.every((u, i) => u === b[i]));"
  + " for (const k of ['engaged', 'mons', 'heroes', 'heroUnits']) if (!same(ix[k], f[k])) throw new Error('unit-index audit: a stale ' + k + ' list');"
  /* (the side seam, sides.js: every side's lists, by its kind group while none is placed, and every foe list the sub-step has kept) */
  + " const groups = (x) => (x.placed ? [...x.sides] : [[SIDE.company, x.company], [SIDE.ground, x.ground]]);"
  + " const gi = groups(ix); const gf = groups(f); if (ix.placed !== f.placed || gi.length !== gf.length) throw new Error('unit-index audit: a stale set of sides');"
  + " gf.forEach(([s, g], j) => { for (const k of ['living', 'engaged', 'targeted']) if (gi[j][0] !== s || !same(gi[j][1][k], g[k])) throw new Error('unit-index audit: a stale ' + k + ' list of side ' + s); });"
  + " if (ix.foes) for (const [s, g] of ix.foes) if (!same(g.living, units.filter((u) => u.alive && sideOf(u) !== s))) throw new Error('unit-index audit: a stale foe list of side ' + s);"
  + ' globalThis.__indexReads = (globalThis.__indexReads || 0) + 1; }\n  return ix;\n'];
if (!process.argv.includes('--no-audit')) {
  const p = plant([AUDIT], [...PLAY_TREES, 'tests/hunt-core/fixtures']);
  try {
    globalThis.__indexReads = 0;
    let got = null;
    try { got = against(await loadPlay(p.root), PIN, names); } catch (e) { got = 'threw ' + e.message; }
    R.ok(!got, 'index-audited: ' + got);
    /* the audit must have read the index, a lot: a swing that never indexes would pass it vacuously */
    R.ok(globalThis.__indexReads > 100000, 'index-audited: the index was read ' + globalThis.__indexReads + ' times in four hunts');
    if (process.argv.includes('--verbose')) console.log('  index-audited: ' + globalThis.__indexReads + ' answers, every one a fresh scan\'s');
  } finally { p.done(); }
}

/* THE WRITERS (unit-index.js header). [file, the line as written, why the index stays true]. */
const WRITERS = [
  ['src/core/hunt-spawn.js', 'world.units = units;', 'a new world, between swings'],
  ['src/core/hunt-spawn.js', 'for (let p = 0; p < ground.pockets.length; p++) if (ground.rooms !== true || p === ground.route[0]) spawnPack(inst, p, null); else world.packs[p].alive = false;', 'a new world, between swings (a pack is no unit)'],
  ['src/core/hunt-spawn.js', 'world.units.push(heroUnit(id, hero, roles, ground.start[Math.max(0, seat) % ground.start.length]));', 'a hero joins between swings'],
  ['src/core/hunt-spawn.js', 'world.units = world.units.filter((u) => u.id !== unitId);', 'a hero leaves between swings'],
  ['src/core/hunt-spawn.js', 'for (const u of world.units) if (u.target === unitId) u.target = null;', 'a hero leaves between swings'],
  ['src/core/hunt/leash.js', 'u.target = null;', 'resetPack drops the index'],
  /* A ground boss's adds leave on his reset (lane/b-muster-barrows; tests/ground-boss.mjs): all three before the heal's one staleIndex, which nothing
     reads ahead of (healPack, the reset's heal since NK-1: at once, or at a fall back's window end) */
  ['src/core/hunt/leash.js', 'if (isAdd(inst, u)) { u.alive = false; u.hp = 0; u.goal = null; gone.add(u.id); continue; }', 'healPack drops the index'],
  ['src/core/hunt/leash.js', 'inst.world.units = inst.world.units.filter((u) => !gone.has(u.id));', 'healPack drops the index'],
  ['src/core/hunt/leash.js', 'for (const u of inst.world.units) if (gone.has(u.target)) u.target = null;', 'healPack drops the index'],
  ['src/core/hunt/pull-cycle.js', 'w.units.push(u);', 'placeRow drops the index'],
  ['src/core/hunt/pull-cycle.js', 'w.packs[p].alive = true;', 'a pack\'s alive, not a unit\'s'],
  ['src/core/arena/fight.js', 'world.units = units;', 'an arena\'s new world, before its first swing'],
  ['src/core/arena/fight.js', 'world.units = world.units.filter((o) => o.id !== u.id).concat(back);', 'a fallen hero comes back between swings (an arena\'s ground only)'],
  ['src/core/hunt/arena-step.js', 'w.units = units; staleIndex(inst);', 'the two sides turn about (an arena\'s ground only)'],
  ['src/core/hunt/pull-cycle.js', 'if (u && on.length) { u.target = on[i % on.length].id; staleIndex(inst); }', 'spawnAdds drops the index'],
  ['src/core/hunt/pull-cycle.js', 'u.alive = false;', 'fallen drops the index'],
  ['src/core/hunt/pull-cycle.js', 'm.target = aimOf(inst, m, from);', 'nextPackHears drops the index once the last one has joined'],
  ['src/core/hunt/pull-cycle.js', 'u.target = null;', 'fallen drops the index'],
  ['src/core/hunt/drag.js', 'setDown(inst, u, best.x, best.y); u.target = m.id;', 'a hero\'s target, in no kept list (hookTo)'],
  ['src/core/hunt/big-moves.js', 'u.target = m.id;', 'a hero\'s target, in no kept list (leapTo)'],
  ['src/core/hunt/pull-cycle.js', 'h.target = null;', 'a hero\'s target, in no kept list'],
  ['src/core/hunt/pull-cycle.js', 'for (const m of packMonsters(inst, p)) m.target = monsterRole(inst, m) ? k.id : aimOf(inst, m, k.id);', 'startPull drops the index'],
  ['src/core/hunt/pull-cycle.js', 'w.packs[p].alive = false;', 'a pack\'s alive, not a unit\'s'],
  ['src/core/hunt/pull-cycle.js', 'if (w.packs[p].alive && !w.packs[p].aggro) { w.packs[p].alive = false; w.packs[p].woundsUntil = 0; w.packs[p].respawnAtMs = sc.atMs + respawnMsOf(inst); }',
    'a pack\'s alive, not a unit\'s (travel clears a pack emptied outside its pull, NK-1)'],
  ['src/core/hunt/pull-cycle.js', "if (gone) { w.units = w.units.filter((u) => !isMonster(u) || u.alive || u.deadMs < HUNT_TUNING.corpseMs); staleIndex(inst); }", 'clearCorpses drops the index'],
  /* the Danger scale's pull re-formed at its step's size (lane/v1-climb): the next line drops the index */
  ['src/core/hunt/pull-cycle.js', 'w.units = w.units.filter((u) => !gone.has(u.id));', 'fitPull drops the index'],
  ['src/core/hunt/pull-cycle.js', 'for (const h of heroes(inst)) h.target = null;', 'a hero\'s target, in no kept list (breakOff; its resetPack drops the index)'],
  ['src/core/hunt/roles.js', 'if (m) h.target = m.id;', 'a hero\'s target, in no kept list'],
  ['src/core/hunt/targeting.js', 'm.target = id;', 'retarget drops the index'],
  ['src/core/hunt/targeting.js', 'if (!u.alive || !fighting) { u.target = null; continue; }', 'a hero\'s target, in no kept list'],
  ['src/core/hunt/targeting.js', 'u.target = at.id;', 'a hero\'s target, in no kept list (help.js)'],
  ['src/core/hunt/targeting.js', 'u.target = id;', 'a hero\'s target, in no kept list'],
  ['src/core/hunt/world-state.js', 'w.units = ((o && o.units) || []).map(makeUnit);', 'a new world, between swings'],
  ['src/core/hunt/world-state.js', "w.units = enc.u.map((r) => unrow('unit', r));", 'a decoded world, between swings'],
];
{
  const re = /\.(alive|target)\s*=(?!=)|\.units\s*=(?!=)|\.units\.(push|splice|unshift|pop|shift|sort|reverse|fill|copyWithin)\(|\.units\[[^\]]*\]\s*=(?!=)/;
  const found = [];
  for (const f of readdirSync(join(ROOT, 'src/core'), { recursive: true }).filter((x) => String(x).endsWith('.js')).sort()) {
    for (const line of readFileSync(join(ROOT, 'src/core', String(f)), 'utf8').split('\n')) {
      const t = line.trim();
      if (!t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*') && re.test(line)) found.push('src/core/' + String(f).replace(/\\/g, '/') + '  ' + t);
    }
  }
  const pinned = WRITERS.map(([f, t]) => f + '  ' + t);
  const extra = found.filter((x) => !pinned.includes(x)), gone = pinned.filter((x) => !found.includes(x));
  R.ok(!extra.length && !gone.length && found.length === pinned.length, 'index-writers: '
    + (extra.length ? 'a new writer of alive, a target or the unit list (call staleIndex(inst) where it writes, or say why it needn\'t, and pin it here): ' + extra.join(' | ') : '')
    + (gone.length ? ' pinned writers no longer found: ' + gone.join(' | ') : '') + (found.length !== pinned.length ? ' (' + found.length + ' found, ' + pinned.length + ' pinned)' : ''));
  if (process.argv.includes('--writers')) for (const x of found) console.log('  writer: ' + x);
}

/* WINDOW-CUT (lane/settle-window-parity, 2026-12-04; CLAUDE.md section 6: ONE combat engine, every hunt, viewed or not, the same 100 ms steps
   inside the server settle). The settle plays a hunt in whatever windows reach it: a viewed hunt at the player's instants (a 15 s floor), a
   hunt with the browser closed at the tick's 90 s flushes, a deploy's catch-up in windows of up to six hours. Each scenario below is settled
   at four cuts (10 s, 60 s, 10 min, one window) with the server's carry (play-ground.mjs: the world string, the session and its sheaf, Level
   XP, skills and xp_frac, HP, each window's hero built at the Level it starts at, an ended hero settled no more), and every cut must play
   the SAME hunt: its events in order, the last world string, and every value (kills, Level and skill XP, coin, loot, the store bill and
   buys, deaths, ends, each hero's end state; compared with sorted keys). The track is each window's playback and is not compared.
     cross-15      a lone club at the Warrens 50 Level XP short of 15 on an untouched bar, which buys its Level's store food
                   (src/core/store-food.js). Until this lane the settle placed the bar at the window's start Level only (hunt-settle.js
                   heroSetup): 10 s windows bought 8 Salted Shrimp, then Salted Trout, and lived; one 30 min window bought 228 Shrimp and
                   died at 16:48. The engine now places the bar again at each boundary's Level (hunt-spawn.js heroAtLevel).
     sewer-2       a pair with spells, cooldowns and a heal: the world string's carry.
     glade-1-kite  a lone ranger buying store arrows by the sheaf: the session's carry.
     warrens-1-poor  a lone Level 20 mage on 100 gold (26 until one rule set the pay, 2026-12-25: it now keeps itself there), at the ground's floor
                   (Danger 20 until gear counted twice, 2026-12-25: its kit is under the Warrens' and killed nothing there): the purse's carry. It runs dry inside the span (`ends`), at the same instant at every cut.
   The mutants below drop one carried thing each and must break a cut (`cut: true`). */
const XPM = await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href);
const CUTS = Object.freeze([10000, 60000, 600000, 0]);
const CUT_SCENARIOS = Object.freeze({
  'cross-15': { hunt: 'coppercap_warrens', L: 14, roles: ['melee_dps'], spanMs: 1800000, bar: () => [],
    equipment: { weapon: 'iron_warhammer', body: 'iron_platebody', helmet: 'iron_helm' }, start: () => ({ levelXp: XPM.charXpForLevel(15) - 50 }) },
  'sewer-2': { hunt: 'millrace_sewer', L: 20, roles: ['melee_dps', 'healer'], spanMs: 1200000 },
  'glade-1-kite': { hunt: 'mosslight_glade', L: 26, roles: ['ranger'], fullSet: true, spanMs: 1200000 },
  'warrens-1-poor': { hunt: 'coppercap_warrens', L: 20, roles: ['mage'], spanMs: 1200000, gold: 100, plan: { risk: 'steady', danger: 0 }, ends: 'gold_out' },
});
const canonical = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));
/** One scenario at one cut (0 = one window): what the cut played. */
function cutRun(P, sc, windowMs) {
  const events = [];
  const r = P.run(sc.hunt, sc.L, sc.roles, { spanMs: sc.spanMs, windowMs: windowMs || sc.spanMs, secret: SEED, dropEnded: true, xpFrac: true,
    ...(sc.fullSet ? { fullSet: true } : {}), ...(sc.bar ? { bar: sc.bar } : {}), ...(sc.equipment ? { equipment: sc.equipment } : {}), ...(sc.start ? { start: sc.start } : {}), ...(sc.gold ? { gold: sc.gold, plan: sc.plan } : {}),
    onWindow: (out) => { for (const e of out.events || []) events.push(e); } });
  return { kills: r.totals.kills, events: h12(JSON.stringify(events)), world: h12(String(r.world)),
    value: h12(canonical([r.totals, r.items, r.heroItems, r.heroXp, r.heroRares, r.rareRolls, r.killsBy, r.members, r.playedMs])),
    said: 'kills ' + r.totals.kills + ', deaths ' + r.totals.falls + ', store ' + r.totals.store + ', buys ' + canonical(r.totals.buys) + ', ended ' + r.totals.ended.join() };
}
/** Null when every cut of every named scenario plays the one hunt, else the first that does not. */
function cutsDiffer(P, names) {
  for (const name of names) {
    const sc = CUT_SCENARIOS[name];
    const one = cutRun(P, sc, 0);
    if (!(one.kills > 0)) return 'window-cut: ' + name + ' killed nothing in one window (a scenario that plays nothing proves nothing)';
    if (sc.ends && !one.said.endsWith(' ' + sc.ends)) return 'window-cut: ' + name + ' no longer ends ' + sc.ends + ' in one window (' + one.said + ')';
    for (const ms of CUTS.filter((c) => c > 0)) {
      const got = cutRun(P, sc, ms);
      for (const k of ['events', 'world', 'value']) {
        if (got[k] !== one[k]) return 'window-cut: ' + name + ' in ' + ms / 1000 + ' s windows played other ' + k + ' than one window (' + got.said + '; one window ' + one.said + ')';
      }
    }
  }
  return null;
}
const cutWhy = cutsDiffer(P, Object.keys(CUT_SCENARIOS));
R.ok(!cutWhy, cutWhy);

/* THE MUTANTS. Each runs only the scenario that walks the code it breaks (a planted copy of the engine and the settle). */
const mutants = [
  /* one roll, five points: at a monster with well over twice the blow's HP left (never an overkill the HP cap hides), past every floor */
  { name: 'one damage roll in the run is five points higher', only: ['glade-4'],
    edits: [['src/core/hunt/damage.js', '  let amount = rollAttack(sc.rng, accuracy, maxHit);\n',
      "  let amount = rollAttack(sc.rng, accuracy, maxHit);\n  if (amount > 0 && t.side === 'mon' && t.hp > 2 * amount + 20 && ++globalThis.__parityRolls === 1) amount += 5;\n"]],
    before: () => { globalThis.__parityRolls = 0; } },
  /* the amount pipeline (lane/stage3-pipeline): one blow on the scale one point higher moves muster-steps-4's pin */
  { name: 'one pipeline blow on the scale is one point higher', only: ['muster-steps-4'],
    edits: [['src/core/hunt/amount.js', '  const n = Math.max(1, Math.round(base * mult * (c.crit ? c.critMult : 1) * (roll / 1000) * ratioAt(steps)));\n',
      "  const n = Math.max(1, Math.round(base * mult * (c.crit ? c.critMult : 1) * (roll / 1000) * ratioAt(steps))) + (++globalThis.__pipeBlows === 40 ? 1 : 0);\n"]],
    before: () => { globalThis.__pipeBlows = 0; } },
  /* the optimizations, each broken (lane/r-engine-profile): every one must move the pin, or the pin does not hold it */
  { name: 'a ranged hero\'s spot search forgets the monsters beside a tile (roles.js besideNear)', only: ['glade-4'],
    edits: [['src/core/hunt/roles.js', 'const near = mons.filter((m) => cheb(m, c) <= r + 1);', 'const near = [];']] },
  /* (since lane/engine-movement the list also holds the tile each other hero stands on or walks to, and a claimed spot is nearly always
     one of those, so dropping the spots alone moves no pinned hunt: the mutant drops the whole list a spot search reads) */
  { name: 'a spot search reads no other hero\'s claimed spot or tile (movement.js claimsOf)', only: ['warrens-4', 'glade-4', 'muster-steps-4'],
    edits: [['src/core/hunt/movement.js', "  for (const v of inst.world.units) if (v !== hero && v.alive && isHero(v)) out.push(heldTile(v));\n  return out;", "  for (const v of inst.world.units) if (v !== hero && v.alive && isHero(v)) out.push(heldTile(v));\n  return [];"]] },
  /* (glade-4 and the others: since lane/engine-movement a ranged hero in range stands, so it searches a spot less often) */
  { name: 'the band asked first is a step closer than the spot rule\'s (roles.js onBand)', only: ['glade-4', 'warrens-4', 'muster-steps-4'],
    edits: [['src/core/hunt/roles.js', 'const onBand = (x, y) => inBand((x - tgt.x) * (x - tgt.x) + (y - tgt.y) * (y - tgt.y), want);',
      'const onBand = (x, y) => inBand((x - tgt.x) * (x - tgt.x) + (y - tgt.y) * (y - tgt.y), want - 1);']] },
  { name: 'A* breaks a tie by the newest entry (grid.js heap)', only: ['warrens-4', 'glade-4'],
    edits: [['src/core/hunt/grid.js', '(a[1] === b[1] && a[2] < b[2])', '(a[1] === b[1] && a[2] > b[2])']] },
  { name: 'A* takes "too big to tell" for "sealed off" (grid.js sealedOff)', only: ['warrens-4', 'glade-4'],
    edits: [['src/core/hunt/grid.js', '      if (seen.size >= budget) return false;', '      if (seen.size >= budget) return true;']] },
  { name: 'the basic attack takes the last monster in range (targeting.js basicTarget)', only: ['glade-4'],
    edits: [['src/core/hunt/targeting.js', 'if ((cmp(a, b) || farOf(inst, u, a) - farOf(inst, u, b) || a.id - b.id) < 0) bi = i;', 'if ((cmp(a, b) || dist2(a, u) - dist2(b, u) || a.id - b.id) > 0) bi = i;']] },
  /* part 2: a writer that forgets the index (the audit planted beside it throws on the first stale answer). A death is read
     again in its own sub-step; a pull is mostly read again only after the sub-step drops the index anyway, so it runs with the
     sub-step's drop taken out too. A retarget moves a list only when it drops a target (no leader to turn on), which these
     hunts never meet: tests/hunt-core/targeting.mjs an-indexed-retarget-is-read-at-once holds that writer. */
  { name: 'a death leaves the index standing (pull-cycle.js fallen)', only: ['warrens-4'],
    edits: [AUDIT, ['src/core/hunt/pull-cycle.js', '  u.target = null;\n  staleIndex(inst);\n', '  u.target = null;\n']] },
  { name: 'a pull leaves the index standing, past the sub-step (pull-cycle.js startPull)', only: ['warrens-4'],
    edits: [AUDIT, ['src/core/hunt/pull-cycle.js', '  for (const m of packMonsters(inst, p)) m.target = monsterRole(inst, m) ? k.id : aimOf(inst, m, k.id);\n  staleIndex(inst);\n', '  for (const m of packMonsters(inst, p)) m.target = monsterRole(inst, m) ? k.id : aimOf(inst, m, k.id);\n'],
      ['src/core/hunt/world-step.js', '    inst.ix = null;\n', '']] },
  { name: 'the cast order is the list\'s, not the ids\' (abilities.js castOrder)', only: ['warrens-4', 'glade-4'],
    edits: [['src/core/hunt/abilities.js', '  return k ? [k, ...heroes.filter((u) => u !== k)] : heroes;', '  return k ? [...heroes.filter((u) => u !== k), k] : heroes;']] },
  /* WINDOW-CUT: each drops one thing a window carries to the next, so a cut plays another hunt than one window */
  { name: 'a boundary keeps the bar of the window\'s start Level (combat-sim.js syncUnit heroAtLevel)', cut: true, only: ['cross-15'],
    edits: [['src/core/combat-sim.js', ' heroAtLevel(m.hero, snap.level);\n', '\n']] },
  { name: 'a unit\'s cooldowns are not carried in the world string (abilities.js PERSISTED cds)', cut: true, only: ['sewer-2'],
    edits: [['src/core/hunt/abilities.js', "['lanes', 'json'], ['cds', 'json'],", "['lanes', 'json'],"]] },
  { name: 'the sheaf in hand is not carried to the next window (accrue-hunt.js huntProposal carry)', cut: true, only: ['glade-1-kite'],
    edits: [['supabase/functions/hr-accrue/accrue-hunt.js', '    ...(Object.keys(pos(hs.carry)).length ? { carry: pos(hs.carry) } : {}),\n', '']] },
];

casesDone(R);
const PICK = process.argv.includes('--no-mutants') ? [] : mutants;
for (const mu of PICK) {
  const p = plant(mu.edits, [...PLAY_TREES, 'tests/hunt-core/fixtures']);
  try {
    let caught = null;
    /* the planted AUDIT throws by design: its throw is the index-audited rule's line, named so; any other throw is HARNESS (lane/c-hollow-proofs) */
    try { if (mu.before) mu.before(); caught = mu.cut ? cutsDiffer(await loadPlay(p.root), mu.only) : against(await loadPlay(p.root), PIN, mu.only); } catch (e) { caught = (/^unit-index audit: /.test(e.message) ? 'index-audited: ' : 'threw ') + e.message; }
    R.ok(caughtBy(caught), 'mutant "' + mu.name + '" was NOT caught' + missWhy(caught));
    if (caught && process.argv.includes('--verbose')) console.log('  caught: ' + mu.name + ' -> ' + caught);
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + names.length + ' scenarios hold their pin, ' + PICK.length + ' mutants caught');
R.finish();
