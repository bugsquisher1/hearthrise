// ════════════════════════════════════════════════════════════════════════
// src/data/danger.js — THE DANGER SCALE'S NUMBERS (lane/v1-climb, the roadmap's probe V1).
//
// docs/design/redesign/02-architecture.md package 3 and 04-math-strategy.md sections 1, 7, 8 and 9: one integer Danger step in place
// of the three hand-picked tiers, a party that climbs it by itself inside a risk stance and falls back before it dies, and pulls that
// wait for the party to be ready. The engine half is src/core/hunt/danger.js; this file is every number it reads, one home each.
//
// A STEP IS ONE POWER STEP OF THE GROUND'S OWN PULL. Step 0 is the ground as built (its rows, its pockets' mean size). Each step up
// multiplies the pull's total health and total blow by (1 + powerStep) (a kill's pay: PAY below). Part of that growth
// arrives as MORE monsters (pullStep): the pull's size is the as-built mean times (1 + pullStep)^step, rounded and held
// to a full box, and each monster carries the rest, so the rounding never puts a jump in the curve (a pull of 5 has each monster at
// 4/5 of what a pull of 4 has). A monster's aim and its Level (what armor and Defense training read) stay the row's: the step's growth
// is exactly the ratio, once, on health and once on blow, never twice through the to-hit or armor chain.
//
// STARTING VALUES (Tyler 2026-11-21: "a number inside its band is enough"):
//   powerStep 0.35%   04 section 1's worked value
//   payStepXp 0.7%    04 section 7's worked value (powerStep times a premium of two), now on the gap (PAY)
//   pullStep 0.175%   STATED: about half of each step arrives as more monsters (04 is silent on how a step splits between more monsters
//                     and stronger ones); the engine raises every ratio to a whole step by multiplication only (danger.js powStep)
//   respawnMs 15 s    STATED: short enough that six pockets never wait on it, long enough that a party can rest on a cleared pocket
// THE STANCES (02 package 3: "the stance is the risk choice", the word is a working name): a stance is ONLY its two thresholds, in
// permille of a hero's max HP, read on the lowest HP any hero reached in a pull (04 section 9: the margin signal is the tail):
//   fallPm   a pull whose lowest HP went under it falls back (its trigger)
//   cleanPm  a pull whose lowest HP stayed at or over it is clean (its climb threshold); between the two the step holds
// THE CLIMB (one rule for every stance): `cleanRun` clean pulls in a row climb `climb` steps, and the next climb is twice as far up to
// `climbMax` (a company far under its edge finds it within the first hours); any pull that is not clean puts the climb back to one step.
// A fall back is `fallSteps` down, a pull in which a hero died `deathSteps` down; after either, clean pulls count for nothing for
// `coolPulls` pulls (the party steadies), then the climb starts again at one step.
// THE FALL BACK HAPPENS INSIDE THE PULL (V1.1): the moment a hero goes under the stance's trigger no monster swings again and no spell
// lands, and at the next sub-step the party breaks off (pull-cycle.js breakOff: the pack walks home keeping its wounds for `woundsMs`,
// the party rests, then pulls the same pocket `fallSteps` lower). A death settles the stance one notch safer for the rest of the hunt (`afterDeath`).
// PROBE V1 (lane/v1-climb, 2026-11-22, a mixed four at Muster Barrows, 8 seeds x 12 h a cell): the first rule (a 6-step fall back, no
// cool-down) let Steady die, 15 deaths and 3 wipes in its 8 base days; this one (variant A) 3 deaths and none, held step 606 +- 4 across
// seeds; variant B (after the first fall back, one step a window of 6 clean pulls) crept so slowly the held step read +- 30 across seeds and
// killed the same seeds at the same hour, so it was dropped. Every Steady death in the sample came out of a pull whose margin had sat near
// the stance's climb threshold, not out of a fall back too late: the stance's climb threshold places the company, and it sets the death rate.
// V1.1 (2026-11-22, 12 seeds x 12 h x 4 cells): a fall back at the pull's end could not see a one-pull spike; broken off inside the pull
// (one sub-step late: 2 Steady deaths in 32 days; at once, as now: none in 48, at the same depth), Steady keeps 250 / 450. Bold at 80 / 250
// wiped in every day; with the stance settling to Steady after a death it never wiped in 48 days, at 150 / 350 dying 0 to 0.4 times a day
// and out-earning Steady over the whole day, at 120 / 300 (kept) 0.4 to 1.1 times a day, under Steady over a day in 3 of 4 cells and over
// it in a 2-hour session in 4 of 4 (tools/balance-program/redesign/v2-stance.mjs).
// READINESS (04 section 9, 02 section 11): the party leaves its regroup for the next pull only when every standing hero is at or over
// `readyPm` of max HP. One threshold for every stance here, so a stance differs only in its trigger and its climb threshold.
// A FALL BACK KEEPS THE PACK'S WOUNDS (the designer, 2026-11-30; 12-targets.md section 10 NK-1): the pack walks home holding the HP it
// had for `woundsMs`, and only then heals whole as a reset does (pull-cycle.js breakOff, leash.js healPack). A pull on it inside the
// window fights it where it stood. RULED 60 s (the rest back to `readyPm` takes seconds: HUNT_TUNING.oocRegenPermillePerS is 6% a second).
//
// PURE ESM. Data only (the gear a ground drops is src/data/gear-steps.js).
// ════════════════════════════════════════════════════════════════════════

import { tierLevel, traitPool, maxRankAt } from './gear-steps.js';

// WAVE 1 (lane/v1-climb, backend, 2026-11-22): THE PAY, THE START AND THE GROUNDS.
// PAY BY DEPTH FROM THE HOURS TABLE (04 sections 5 and 7). V1 paid a kill its row's Level XP x (1 + 0.7%)^step, so a four holding step
// ~590 on Muster Barrows earned 5.8M Level XP a head an hour, 22x the hours table at Level 60 (16-27 Levels a day). On the scale a kill
// now pays a SHARE OF THE KILLER'S OWN LEVEL: the hours that Level takes in Tyler's table (core-model.js LEVEL_PACE.targets, read through
// danger.js hoursForLevel), so
//   one hero's Level XP a kill = (XP to its next Level / the hours that Level takes) / (PAY.refKillsHead x heroes at the kill) x depth
//   depth = (1 + PAY.payStepXp) ^ gap, gap = the step - the ground's reference step (DANGER_GROUNDS refStep), held to PAY.gapMax above
// A company holding its ground's reference step earns the hours table; one step deeper earns payStepXp more (04 section 7: power is paid
// out as depth). No party table and no under-floor share on the scale (04 section 7: the gap does catch-up; a carried hero is paid its
// OWN Level's table rate, never more). Coin a kill is the row's roll x the pull's share (so a pull pays one pull's coin at any
// size: danger.js coinShareAt) x PAY.coinPm / 1000 x (1 + payStepCoin) ^ gap, payStepCoin the WAGE's (src/data/wage.js): one coin ratio a step across grounds and
// inside one, smaller than the XP ratio (04 section 11; lane/econ-levers 2026-11-22 retired the engine's own 0.7% coin ratio).
//   refKillsHead 120   MEASURED 2026-11-22 (v1-climb.mjs, base:steady, 2 seeds x 6 h): the Steady mixed four at Level 60 on Muster
//                      Barrows kills 481 an hour at its held step (589.5 +- 14), 120 a head. Kills an hour hold there with Level (477 at 70)
//   gapMax 120         STATED: depth pays at most (1.007)^120 = 2.31x the table; past it a deeper hold earns no more a kill (04 payGapMax)
//   floor, coinPm      THE ECONOMY LEVERS (lane/econ-levers, 2026-11-22), set together with the wage (src/data/wage.js) and the store's
//                      basics (src/data/store-kit.js); their evidence is there and in tools/balance-program/redesign/econ/
// THE START (02 package 3: "a hunt starts at a step the company has held before"; V1's "above" cell: a weaker company started at a stronger
// one's step lost heroes in its first minutes): a hunt opens DANGER.startMargin steps under the LOWEST step any of its heroes last held on
// that ground (hunt_density.danger_held, written as each hunt ends), the floorStep for a hero who never held one. THE SAME PARTY, every hero of it, opens as far
// under the step it last stood at with everyone there, when that is deeper: a hero lost at Depth 16 no longer costs the four the Depths the other three fell
// after it (owner 2026-12-24; 1995-full-party-start.sql hr_danger_whole). STATED 20, the probe's
// --start-from margin (the doubling climb finds 20 steps in five clean pulls).
// THE GROUNDS (wave 1 only): a step is a step of the ground's OWN rows (step 0 = as built), so the same step is not the same strength on two
// grounds until the bands are re-cut in one unit (02 package 3, cost; wave 2). The scale opens only on a ground with a measured reference
// step; everywhere else a stance plays the tier (the server's freeze reads the same rows, hr_danger_grounds). This table is the bridge,
// not a per-ground dial: it goes when the bands carry absolute steps.
//   muster_barrows 590 MEASURED 2026-11-22: the Steady four at Level 60 held 589.5 +- 14 (Level 70: 613.6 +- 3).
export const DANGER = Object.freeze({
  powerStep: 0.0035,
  pullStep: 0.00175,
  /* a full box (hunt-grounds.js DENSITY_FULL_BOX): past it the whole step is on the monsters */
  pullMax: 8,
  respawnMs: 15000,
  /* no step past this: (1.0035)^4000 is about 1.2 million, every number stays a safe float */
  stepMax: 4000,
  readyPm: 800,
  startMargin: 20,
  woundsMs: 60000,
});

// THE PAY FLOOR (lane/r9-power-step, 2026-11-22; 12-targets.md 2.1, the designer's ruling: a kill never pays under a floor of the hours
// table, and if Careful misses 0.55x to 0.70x of Steady the floor moves, not the stances): under the reference step the depth ratio falls
// to PAY.floor and no further, for XP and coin alike, so a shallower stance's cost is its kills an hour, not twice. The floor raises only
// what a kill pays UNDER the reference step: the most a kill can pay (the gap ceiling, hr_danger_level_xp_max) is unchanged.
//   coinPm      THE SCALE'S COIN LEVEL: a scale kill's coin is its row's roll x coinPm / 1000, before the pull's share and the depth ratio (an HOUR's, the
//               wage's payStepCoin: danger.js COIN_STEP), set TOGETHER with the wage (src/data/wage.js) and the store's basics (src/data/store-kit.js)
//   payStepLoot 0.4%  LOOT FOLLOWS DEPTH (lane/foundations-block, 2026-11-23; 04 section 7 payStepLoot, 26 rank 6): an hour a step deeper
//               drops payStepLoot more of the kill's own table, as coin pays payStepCoin more (src/core/hunt/danger.js dangerDial dropPm: each
//               row's chance x the pull's share over the reference pull's x the depth ratio at LOOT_STEP, PAY.floor under the reference, a row
//               never past one roll a kill, so the server's item bound holds). At the reference step the table is exactly as written.
//               STARTING VALUE the coin's (WAGE.payStepCoin): loot is sold for gold, so one gold ratio a step until the Lab splits them
//   floor 0.575, coinPm 6100  THE TUNING PASS (lane/tuning-pass, the designer, 2026-11-23; docs/design/redesign/29-tuning-pass.md, set together
//               with Muster Barrows' monster formula, POWER and the Bold line below, on the amount pipeline): Careful over Steady read 0.54 at
//               floor 0.5 (C-5 0.55 to 0.70), 0.62 at 0.575; the Steady four's hour (coin and loot at the store's price, the wage's definition)
//               read 1.08 of wage(60) at coinPm 6400 on the formula, so 6100. Evidence tools/balance-program/redesign/tuning (r2, final)
//   coinBelow 1.2%, coinFloor 0.4  A FOUR'S DEPTH PAYS IN GOLD (the designer, lane/a29-econ, 2026-11-29; 12-targets C-6 and C-7, the audit's
//               R-05 "a four earns about 0.7x a head vs solo"): UNDER the reference an hour's coin falls coinBelow a step (src/core/hunt/danger.js
//               coinDepthRatio), never past coinFloor of the reference hour. At and over the reference the coin ratio is the wage's, untouched.
//               A lone hero kills as many a head as a four's seat, so the four's only edge is the depth it holds; at the wage's 0.4% a lone
//               hero's gold read 0.85 to 1.10 of the four's head; at 1.2% alone reads 0.46 to 0.81 on 15 of 16 grounds (0.8% left Krell's Hold
//               at 0.85). Careful over Steady in gold reads 0.51 to 0.75 (C-5 0.55 to 0.70). Evidence: tests/party-pay.mjs (header).
//   levelSteps 2  THE GAP READS THE HERO'S LEVEL (F-1b, lane/f1-pay-gap, 2026-12-03; 27 section 3, 04 section 7: payStep ^ (monster step - hero Level)).
//               From a ground's entryLevel up, each Level of a hero over the row's refLevel takes this many steps off the gap its own XP and coin are
//               paid by, and each Level under it adds them, between the ceilings and floors above: past its band a ground fades, and it pays the company that
//               arrives. Drops read no Level: a ground's table is the ground's.
//   entryFadeLevels 10  UNDER THE ENTRY the entry Level's own steps fade in a straight line to 0 at this many Levels under it (owner 2026-12-22: they were gone
//               one Level under it, 3 to 18% of a kill's XP and 36% at Coppercap Warrens). Never over what the entry is paid. Level still decides this part,
//               so a new hero carried by high-Level friends is paid no more than the ground's table (12-targets 11, 38)
//               2: 3 reads C7 0.77 to 0.80 on five grounds, 1 leaves a Level 55 four paid most in the Thicket
//   openGap 120  a start ground pays from openStep + openGap (payRefOf), never its band's refStep (early-pace EP-6); 120 moved nothing
//   partyPay 1.15  A PARTY PAYS EACH HEAD MORE THAN ALONE (lane/party-pay, 2026-12-11; 12-targets 31, measured there): a scale kill pays each of
//               two or more living heroes levelShareXp / heroes x this (core/hunt/danger.js partyPayOf); alone x1; the Tower keeps its split.
//               Under 2, so hr_danger_level_xp_max still bounds every share (gen-danger refuses otherwise)
//   friendPay 0.05  THE CO-OP BONUS (owner 2026-12-22, "a small incentive for different accounts playing with each other"): added to partyPay when
//               the living heroes at the kill belong to two or more accounts, whatever their number. Level XP only: never gold, drops or skill XP
// A WALKING BOSS PAYS BY ITS HEALTH (Tyler 2026-12-22, systems audit item 15): on the four open grounds where a boss walks among the pack its kill
// pays bossXpPm of the Level share, its Health over the ground's average Health a kill, and every other kill there restXpPm, so an hour there
// pays what it paid (measured 2026-12-22: a Steady four at refLevel, 90 minutes, bosses 8, 9, 8 and 6 of 464, 441, 472 and 414 kills). Normal
// monsters stay equal to each other. Set on both or neither (tools/gen-danger.mjs); no pair, every kill pays the share as before.
export const PAY = Object.freeze({ refKillsHead: 120, payStepXp: 0.007, gapMax: 120, floor: 0.575, coinPm: 6100, openGap: 120, friendPay: 0.05, payStepLoot: 0.004, coinBelow: 0.012, coinFloor: 0.4, levelSteps: 2, entryFadeLevels: 10, partyPay: 1.15 });

// THE POWER STEP ON THE SCALE (lane/r9-power-step, 2026-11-22; 04-math-strategy.md sections 1, 2 and 10; 02 package 2; 12-targets 3.3).
// A hero's GEAR PART is the gear table's (src/data/gear-steps.js, lane/g-gear-steps): each worn piece adds its item Level x its slot's
// weight (GEAR_STEPS.slotPm, summing to 1000; a two-handed weapon carries GEAR_STEPS.twoHand's), so a whole kit at item Level X is X. The
// engine (src/core/hunt/danger.js powerPm) reads it against the ground's base item Level (DANGER_GROUNDS gearLevel) at weightGear:
//   steps = weightGearPm / 1000 x (gear part - gearLevel), whole steps (multiplications only, the same last bit on every engine)
//   a blow at a monster x (1 + powerStep) ^ steps,  a blow at the hero / (1 + powerStep) ^ steps
// one gear part feeds both ratings (the table has one). The defense half lands AFTER the armor chain and its 60% cap (04 section 2: the
// step contest has no cap); played under the cap it showed a fifth of its steps (tools/balance-program/redesign/r9). Heals are not
// stepped (health is not). Off the scale nothing here is read. The old itemization's stats still play beside it until wave 3.
//   weightGearPm 1000   the whole gear part counts, so one tier of base on a whole kit (GEAR_STEPS.tierSteps item Levels) is that many
//                       steps of power by construction (the Coordinator's R9 brief; 04's weighted mean with weightSkill waits for wave 3)
// A piece's item Level is its row's `iL` (every scale drop carries its ground's, scaleItemLevels); a piece with none reads its `reqLv`.
//   weightGearBelowPm 500  ONE-SIDED (lane/econ-levers, the designer's call on R9's cliff, 2026-11-22; CONFLICTS 11-22): UNDER the ground's
//                       base item Level a gear step counts this much. Depth answers convexly to the gap below (R9: a tier back -65 steps
//                       against +21 a tier ahead), and every company meets that gap on arrival (a ground drops the tier above the last
//                       one's), so at 1000 the step into a new ground read three tiers of depth lost. C-2 asks one gear tier to move the hold
//                       1 to 3 depths either way; evidence in tools/balance-program/redesign/econ/.
//   weightSkillPm 2000, skillFullLevels 10, weightSkillPastPm 250  A COMBAT SKILL IS WORTH A GEAR TIER (owner 2026-12-24: "As strong as a gear
//                       tier"). A skill level over or under the usual one for the weapon worn at that Level (src/data/bands.js
//                       USUAL_SKILL) is weightSkillPm / 1000 steps, so ten are 20 steps, +7.2% on every blow and heal, as one tier of gear is. Past
//                       skillFullLevels either way each is weightSkillPastPm / 1000: training never stands in for gear. The weapon's skill moves the
//                       offense rating and the Defense skill the defense rating (it read the weapon's skill until then). +Skill on worn gear (the Tower's
//                       weapons, special-attributes.js) counts whole on top, outside the ten. src/core/bands.js skillPartPm
//   weightGearBelowPm 750  THE TUNING PASS (lane/tuning-pass, 2026-11-23; 29-tuning-pass.md, C-2): under the amount pipeline a gear step is a
//                       rating step (the old chain's stat cliff is gone: a tier back read -7 own steps at 500, a tier ahead +15 at 1000), so at 500
//                       a tier back moved Hask's Ford 0.8 of a depth. At 750 a tier each way moves 1.1 to 1.7 depths on both open grounds (r2-750,
//                       6 seeds x 10 h, paired); at 1000 a tier back read -26 on Muster (2.8 depths, the band's edge)
//   underKitSteps 46, underKitFree 5  UNDER THE GROUND'S ENTRY LEVEL A HERO IS MEASURED BY ITS GEAR AND SKILL (owner 2026-12-22: "we shouldn't be giving
//                       people DR because their level is lower"; 12-targets 38). A company starting on a ground brings its fresh kit's item Level and its
//                       entry Level's skill (src/core/bands.js entryReadyPm: the middle of the two). A hero under the entry whose own middle is up to
//                       underKitFree Levels short of that loses nothing; each Level past them adds underKitSteps power steps against it, on its blows,
//                       its heals and its shields on every stance, and on Bold on the blows it takes (src/core/hunt/amount.js). 28 left a Level 30 at
//                       Muster Barrows on Careful 0.56 and 0.68 of an at-Level hero's kills against FG-2's 0.55; 40 read 0.51 and 0.48,
//                       and 0.61 and 0.58 once a skill level was worth 2 steps (a lone hero trains Defense past the usual); 46 holds every row under
//   underEntrySteps 14  THE MOST THAT CAN COST, a Level under the entry (it was the whole rule, on Level alone, from lane/far-above-danger 2026-12-01 to
//                       2026-12-22), so no hero is weaker than it was. ONE-SIDED: at or over the entry both are 0, so every band cut on a fresh,
//                       reference or strong company is unchanged to the bit. Why there is a rule at all: a Level is one 0.35% step and a monster's blow
//                       is a share of the hero's own health, so with none a Level 44 took twice its own ground's gold from Krell's Hold (12-targets 11)
export const POWER = Object.freeze({ weightGearPm: 1000, weightGearBelowPm: 750, weightSkillPm: 2000, skillFullLevels: 10, weightSkillPastPm: 250, underEntrySteps: 14, underKitSteps: 46, underKitFree: 5 });
/* gear-steps.js's door (tests/gear-steps.mjs GS-6): the gear table, carry-over, the Traits, a tier's item Level (chests.js reads it), an item's fixed Traits */
export { GEAR_STEPS, CARRY, TRAITS, tierLevel, fixedTraitsOf, traitSizeOf } from './gear-steps.js';

/* a scale ground's row, with the highest Trait rank its entry Level lets its pool roll (19-power-ledger.md section 2, lane L3; gear-steps.js
   maxRankAt): entryLevel is its hunt's band floor (tests/gear-steps.mjs GS-5 holds the two equal). Muster Barrows (55) and Hask's Ford (45)
   roll rank 1 only, the Catacomb wings (165) all three. */
/* NAMED: a ground's named Scarce piece (designer, 2026-11-29, CONFLICTS Klub): a one-off a named monster drops at a Scarce rate is a rung,
   so it keeps its own item Level, at most one wear-ahead step (5) over the ground's base, and the power step reads it as it is. Every other
   gear drop carries the base. Klappa's Klub on the Thicket (base 0, Klub 5) is the club's first rung over the Practice Club (style-gear.js). */
const ground = (row) => Object.freeze({ ...row, maxRank: maxRankAt(row.entryLevel) });
export const DANGER_GROUNDS = Object.freeze({
  /* THE COIN RE-CUT (lane/pay-bands-v039, the designer, 2026-12-12; 12-targets 34, EL-PAY): coinPm on Muster 7700 -> 9900, the Thicket 38800 -> 41100,
     the Mill Cellar 113000 -> 120000, the Warrens 3900 -> 4100, the Slake 4900 -> 5600, Pyre Field 2900 -> 3200, Krell's Hold 3100 -> 3600, read on the hour a
     player is paid (personal loot, each hero's own way): the reference four, 4 seeds x 3 h, 0.79 to 0.95 of wage(refLevel) before, 0.976 to 1.015 on
     every open ground after. The rows' notes below keep the coin each was cut at then */
  /* floorStep / topStep: the ground's band of DEPTHS depths (docs/design/redesign/12-targets.md section 3.1, starting values the Lab
     tunes): depth 1 at the floor, depth 20 at the top. The player sees only "Depth N of 20", never a step (12-targets section 2.6).
     The engine holds the climb and the pay at topStep (THE TOP below); the server's catalogue (tools/gen-danger.mjs) reads refStep and
     the coin ceiling the top makes, and refuses a band that is not floor < refStep < top.
     gearLevel / traits: the ONE base item Level the ground drops at every depth and the Traits that roll on it (12-targets 3.3 and 8,
     src/data/gear-steps.js). Muster Barrows (Levels 55-75) drops tier 3, item Level 60. gearLevel is also the gear part of the reference
     company that measured refStep (the MID kit at Level 60, every piece item Level 60), so the power step (POWER) is 0 at it. Every gear
     piece a scale ground drops carries its gearLevel as `iL` (scaleItemLevels below): `ladderTier` the gear-tiers.js ladder tier its
     monsters drop, `named` 'catacomb' the named pieces of its own drop rows (catacomb-wings.js).
     refLevel (27-formula-overhaul.md K-5, lane/foundations-block): the Level of the reference company that measured refStep (the MID cell).
     THE BAND IN ABSOLUTE STEPS (lane/foundations-block; src/data/bands.js, src/core/bands.js): the band itself is a FORMULA of the row's
     entryLevel, its hunt's top Level and its gearLevel (a fresh company one tier back at the entry, the reference company at refLevel, a
     strong company one tier ahead at the top, each a rating in Levels); floorStep, refStep and topStep are the BRIDGE, the own step each of
     those companies holds on this ground's rows, measured by tools/new-ground.mjs. "Depth N" is cut evenly in absolute steps through them.
     refHeld (lane/depth-reading-fix, 2026-11-23; 12-targets 3.1a): the own step the reference company HOLDS at the band's grain
     (BAND_RULE.topTo), the bridge's middle point (src/core/bands.js refHeldOf), pinned by tools/new-ground.mjs --write only where it is not
     refStep. THE DEPTH FOUR (lane/v0313-depth, 2026-12-15; DEPTH_FOUR below): refHeld and topStep are where the four every account hunts as
     holds (MID at refLevel, BIS at the top Level); refStep, the floor (its margin one depth of the mixed four's own band) and the pay stay on
     the mixed four the hours table is read on, so the depth four moved no opening step.
     entrySteps (lane/small-company-pay, 2026-12-18; src/core/hunt/danger.js entryGap): the steps of pay each Level of a hero UNDER refLevel adds, in place of
     PAY.levelSteps, where a ground's first Levels would pay under the ground before it; absent, PAY.levelSteps. The fade's mirror (fadeSteps).
     refStep is THE PAY'S REFERENCE, where the reference company holds (the pay's grain, refTo): its kills a head and its coin level
     were measured there, so a kill there pays the hours table and the wage (src/core/hunt/danger.js refOf and gapOf, the store's depth
     src/core/wage.js depthStep and the server's hr_danger_grounds.ref_step). A formula ground's monsters may stand elsewhere (formulaStep).
     coinPm (lane/scale-early-grounds; src/core/hunt/danger.js coinLevelOf): the ground's own coin level, measured by tools/new-ground.mjs when
     the reference hour (coin and loot at the store's price) sits outside EL-PAY's 0.95 to 1.05 of the wage at refLevel; absent, PAY.coinPm.
     monsters (lane/monster-formula; 04-math-strategy.md section 6): the ground's ONE DATA SWITCH for its monsters: 'rows' (today's hand-typed stats, grown by the step) or 'formula' (each monster's role and
     the step: src/core/hunt/monster-formula.js derives its health, blows and wind-ups from src/data/monster-roles.js against the reference
     company at refLevel on refStep, and the pull is sized to the party). A switch flipped moves the ground's band: re-measure it
     (tools/new-ground.mjs, tests/content-coherence.mjs CC-2 prints the switch with the rows).
     THE TOP (lane/r10-more-grounds; 12-targets 3.2): the engine climbs no step past topStep and pays no more there (src/core/hunt/danger.js
     stepOn, gapOf), and a company held at it is told the ground is outgrown (src/shell/needs-you/outgrown.js).
     THE BANDS PAST MUSTER, MEASURED (lane/r10-more-grounds, 2026-11-22; tools/balance-program/redesign/r10, v1-climb.mjs: the Steady mixed
     four, 4 seeds x 12 h, held from hour 4). Muster's own cut, read back the same way, came out ref 593 (MID kits at Level 65) and top 707
     (BIS kits at 75), so every band past it is cut that way: refStep the MID four at the band's middle Level, topStep the BIS four at its
     top Level held to refStep + PAY.gapMax (the pay stops there too), floorStep as far under refStep as the top is over (retired: see THE
     FLOOR RE-CUT below). A step is a step of
     the ground's own rows, so the bands read alike. refKillsHead: the MID four's kills a head an hour at its held reference (the hours
     table is split over the ground's own kill rate, src/core/hunt/danger.js refKillsOf): on PAY.refKillsHead's 120, Hask's Ford's four
     earned 1.79x the table at its reference, the wings 1.2x and 1.0x (kills a head 156 and 150). Never under PAY.refKillsHead (the server's one ceiling a kill).
       hasks_ford (45-60)       MID 52: 587.8 +- 2.5   BIS 60: 734.9 +- 20.3 (held to 710)   LOW 45: 476.3 +- 2.3 (depth 1-2)   0 deaths
                                (MID 45: 573.4, MID 55: 594.2, both in its own tier's kit: 0.85x and 1.02x the table, tests/level-curve.mjs C7)
       catacomb_flooded_wing    MID 175: 439.0 +- 0.7  BIS 185: 511.6 +- 7.4                 LOW 165: 263.8 +- 1.2 (depth 1)    deaths: LOW 2, BIS 3 in 4 days
       catacomb_bone_wing       MID 175: 481.7 +- 2.3  BIS 185: 544.3 +- 2.6                 LOW 165: 343.4 +- 3.1 (depth 1)    deaths: LOW 1 in 4 days
     (the wings re-read after lane/econ-levers' one-sided gear weight, which lifted the MID four 50 and 35 steps there: its kits sit under
     item Level 160; the LOW cells predate it and only sit deeper now, still at depth 1)
     The wings are staged, and their Steady deaths (C-3: none) are owed a monster fit before they open (catacomb-wings.js).
     THE FLOOR RE-CUT (the designer, lane/band-floor 2026-11-22, BAND_RULE below: the floor is where the fresh LOW four holds; the
     three cells re-run, 8 seeds x 12 h, tools/new-ground.mjs --write, evidence tools/balance-program/redesign/grounds):
       muster_barrows           LOW 55: 354.9 (lowest seed 333)  MID 65: 634.5  BIS 75: 709.0    floor 480 -> 320 (ref 590 by hand: the pin says why)
       hasks_ford               LOW 45: 487.7 (481)              MID 52: 589.2  BIS 60: 701.7    floor 470, top 710 -> 700
       catacomb_bone_wing       LOW 165: 394.4 (391)             MID 175: 480.4 BIS 185: 537.9   floor 415 -> 380, top 545 -> 540, 0 deaths in 24 days
       catacomb_flooded_wing    LOW 165: 367.4 (361)             MID 175: 438.9 BIS 185: 503.7   floor 370 -> 350, top 510 -> 505, BIS died once
     Every fresh four now reads depth 2 (its lowest seed at depth 1 to 2); the MID four depth 11 to 16.
     Krell's Hold and Pyre Field died on Steady in their old rows (2026-11-22); on the monster formula neither does, in any of their band and
     C-target cells (lane/scale-grounds-2, grounds/ and grounds/c-targets/), and Pyre Field drops its one base, rune.
     Every band re-cut on the clock's REF_HERO (lane/refhero-recut, 12-targets 8.5 item 2; tests/danger-band-pins.json).
     Every band re-cut WITH THE CLIMB FREE (lane/designer-bd9, 12-targets 8.10): each cell played with the engine's cap at stepMax, so a
     top is where the strong four holds, not the cap the last cut set (every top rose 5 to 30 steps; Carter's Rest 70 -> 100). */
  /* muster_barrows ON THE FORMULA (lane/tuning-pass, 2026-11-23; 29-tuning-pass.md): its four rows carry roles, and on the formula the
     Steady four held with no death, a kit share of 0.28, the front 0.78 of the damage and a gear tier 1.1 to 1.7 depths each way.
     EVERY SCALE GROUND ON THE FORMULA (lane/monster-roles-ford-wings, 2026-11-23; 29-tuning-pass.md section 6): the Ford's four rows and the
     Catacombs' five carry roles (src/data/monster-roles.js), so every switch is on, and each band is the band rule's, cut on the formula
     (tools/new-ground.mjs, 8 seeds x 10 h). Two bridges a row may name beside its band, and refHeld below:
       formulaStep    WHERE THE FORMULA'S REFERENCE MONSTERS STAND (src/core/hunt/danger.js formulaStepOf; absent: refStep). refStep is the
                      pay's reference, where the MEASURED reference company holds; the two part where that company is not the formula's.
                      The wings' Level 175 company holds 60 to 80 steps under the anchor its monsters were measured at (520, 500), so held at
                      one step every stance paid under PAY.floor there and Careful out-earned Steady. Muster's anchor is chosen by hand
                      (590, the tuning pass's, 29-tuning-pass.md) and its four holds 20 over it, the Thicket's and the Mill Cellar's are
                      chosen too (70: a first hunt opens at step 0, the floor) and their fours hold 40 over and 10 under (lane/scale-early-
                      grounds: the pay reads the hold, as on the wings). The Ford's measured company holds on its anchor. Three readers,
                      two overrides (tools/lib/danger-band.mjs): the pay reads refStep, the monsters formulaStep ?? refStep, the depth
                      reading refHeld ?? refStep. The Flooded Wing's reading needs the hold at the band's grain too (refHeld 455)
       rowsKillsHead  THE KILL RATE A GROUND'S ROWS WERE WRITTEN AT, their coin and their drop chances (danger.js rowsKeptOf): the Ford's,
                      on its hand rows, 235 a head an hour; on the formula it kills 135, and its hour's coin fell to 0.43 of the wage
                      (EL-PAY). On the scale each kill pays that ratio more of both, so the hour stands where its rows put it. The rows
                      stay at 235 because the tier path (no stance) still plays them: drop chances derived at the formula's 135 paid a
                      lone tier hero at the floor a Scarce piece every 0.53 h, and a Bannerman's shield past the band's odds
                      (hunt-core/drop-tables). Coin written in hours (27 stage 9) retires it
     THE FLOOR ON THE ARRIVING COMPANY (lane/depth-reading-fix, 2026-11-23; 12-targets 3.1a): one tier back (the Ford's mithril kit at
     Level 55) held 587.4, lowest seed 582: floor 575 (was 525, cut on steel, two tiers back). The hold 610 (the MID four held 608.9), refStep since lane/scale-early-grounds.
     MEASURED depths (tools/balance-program/redesign/depth-budget): arriving 4, reference 9, strong 18 on Steady, 20 on Bold
     coinPm 7000 (lane/scale-early-grounds): the pay reads the hold (refStep 610; the anchor is formulaStep 590), 20 steps over the anchor it read, so the reference hour's coin fell
     14%; its own coin level puts it back on the wage, 1.01 of wage(60) (8 seeds x 10 h, grounds/muster_barrows-ref.json). Level XP at the
     hold: 0.88 of the hours table (tests/level-curve.mjs C7, Level held; was 1.06 read at the anchor)
     THE WINGS RE-CUT ON THEIR OWN BASE (lane/gear-phase-b, 2026-11-23; 29-tuning-pass 7.3, the re-read handed there): their bands were cut on
     kits that could not wear item Level 160. With the step tiers (gear-tiers.js STEP_TIERS) the Lab's companies wear their Level's tier (fresh
     at 165 in Cobalt, one back; reference at 175 and strong at 185 in Wolfram), and on the old bands the reference four held at depth 19 and
     earned 1.5x to 1.9x the hours. new-ground.mjs on those cells (top lifted first: a capped climb measures the cap; the coin level read back
     as played), 6 seeds x 10 h, no Steady death: Bone 420 / 520 / 580, coinPm 4000 (LOW 437.6, MID 519.1, BIS 582.1); Flooded 440 / 480 / 515,
     coinPm 3300 (451.1, 481.5, 517.4). The reference hour pays 1.00 and 1.01 of wage(175) and 0.97x and 1.04x the hours. A whole kit one
     tier back at 175 moves 16.2 and 9.3 steps, 2 depths each (C-2) */
  muster_barrows: ground({ refStep: 610, floorStep: 520, topStep: 730, refHeld: 650, coinPm: 9900, fadeSteps: 30, topLevel: 75, formulaStep: 590, gearLevel: tierLevel(3), ladderTier: 4, traits: traitPool('muster_barrows'), entryLevel: 55, refLevel: 60, bossXpPm: 7600, restXpPm: 900, monsters: 'formula' }),
  /* refKillsHead 146, coinPm 7137 (lane/party-pay; 12-targets 31): C7 under PAY.partyPay; coinPm keeps the coin hour (rowsKeptOf) */
  /* RE-CUT 40-52 (the designer, 2026-12-13; one-hunt-ladder.md section 2: grounds every 5-10 Levels, the Ford opens 5 sooner): new-ground.mjs
     --entry 40 --top 52 (OPEN, no Steady death). refKillsHead 141, not the measured 135: C7 (tests/level-curve.mjs) read the hammer four at the
     band's top (52) 1.25 of the hours at 135 (3 seeds x 2 h), 1.19 at 46; at 141 the two read about 1.19 and 1.14. coinPm 7137 -> 7500: the four's Ford paid 1.08x the Warrens' gold at
     40; now 1.12x at 40 and 1.16x at 43 (XP 1.10x and 1.09x), ground-pay.js re-measured */
  hasks_ford: ground({ refStep: 590, floorStep: 555, topStep: 710, refKillsHead: 150, refHeld: 670, coinPm: 7500, rowsKillsHead: 235, fadeSteps: 3, topLevel: 52, gearLevel: tierLevel(2), ladderTier: 3, traits: traitPool('hasks_ford'), entryLevel: 40, refLevel: 46, monsters: 'formula' }),
  /* refKillsHead 140 -> 160 (2026-12-22): a cape's cut lands whole, so the Level 175 four in a Cerecloth Cloak holds 514 where it held 489 and read
     1.34 of the hours (6 seeds x 2 h, 1.17 before); 1.17 again at 160; -> 180 with a bane counting in spells and abilities
     beside its own cap (1.24 at Level 175, 1.10 at 180; Level 185 0.89) */
  catacomb_bone_wing: ground({ refStep: 500, floorStep: 405, topStep: 585, refKillsHead: 180, refHeld: 530, coinPm: 4200, formulaStep: 520, gearLevel: tierLevel(8), named: 'catacomb', traits: traitPool('catacomb_bone_wing'), entryLevel: 165, refLevel: 175, monsters: 'formula' }),
  /* THE FIRST GROUNDS ON THE FORMULA (lane/scale-early-grounds; 27 stage 6): roles on their rows, bands by new-ground.mjs --hold-level, drops
     in hours, one base a ground. formulaStep 70 is the chosen anchor (a first hunt opens at step 0, its floor); coinPm is measured (the old rows'
     coin sat at 0.08 of the wage); evidence tools/balance-program/redesign/grounds. The Thicket re-cut on 29 7.5's own kit once iron took
     item Level 20 (lane/scale-grounds-2): its strong four in tier 0 holds 170, where it held the old top 190 in iron. */
  /* entrySteps 16 (the designer, 2026-12-23; 12-targets 41): the Sewer paid a four more than the Thicket at 8 and 9 (played: 6 to 17% more Level XP and
     15 to 30% more gold at the hold), since its party holds deeper there after the party order fix. Each early ground pays more than the one before it
     (owner 2026-12-22), so at 8 the Thicket pays 28 steps more and at 9 14; from 10 up nothing moves. Pay only, as the Warrens' below */
  meadowbrook_thicket: ground({ refStep: 110, floorStep: 65, topStep: 210, refKillsHead: 125, refHeld: 155, coinPm: 30500, fadeSteps: 75, topLevel: 14, entrySteps: 16, formulaStep: 70, gearLevel: tierLevel(0), ladderTier: 1, pieces: Object.freeze(['grayjaws_ruff']), named: Object.freeze({ klappas_club: 5 }), traits: traitPool('meadowbrook_thicket'), entryLevel: 8, refLevel: 10, monsters: 'formula' }),
  /* THE LAST BRONZE GROUNDS (lane/scale-grounds-sweep step 2; 12-targets 8.3): Wickstead (8-18) and the Sewer (5-19) inside tier 0, so every
     cell wears bronze (29 7.5); formulaStep 70 as on the first grounds, the band, kill rate and coin level measured (new-ground.mjs --hold-level).
     WICKSTEAD FROM LEVEL 10 RE-MEASURED (lane/set-reds-v0310, 2026-12-13; CC-2): the Level 10 floor's formula rows paid the reference hour 1.16 of
     wage(13) at coinPm 18300 (EL-PAY 0.95 to 1.05), so coinPm 15700; the fresh LOW four at Level 10 holds 49.9 (lowest seed 44), so floorStep 0 -> 35
     by BAND_RULE. ref 80 and top 145 stand. ground-pay.js re-measured on it (2 seeds)
     THE FADE PAST THE BAND (lane/ladder-10-30, designer, 2026-12-13; 12-targets C-11, "the next ground is a step up"): topLevel, on every row that
     sets fadeSteps (and on no other: a row with none never fades), is its hunt's band top Level (tests/hunt-core/danger.mjs holds them equal); fadeSteps, the row's own, is how many steps a Level of a hero over topLevel takes off its pay
     gap instead of PAY.levelSteps (src/core/hunt/danger.js fadeStepsOf / fadeGap), XP and coin; a row with none fades at PAY.levelSteps. Inside the band
     nothing moves; PAY.floor and PAY.coinFloor bound it, so a four that stays earns about 0.3 to 0.5 of the next ground, never nothing.
     MEASURED (ground-pay.mjs on the three grounds, seeds 0 and 1; the starter four back at its hold, half Level XP and half net): at PAY.levelSteps the Glade
     paid 0.80 to 0.84 of the best bronze ground from Level 19 to 31; at the Thicket 55, Wickstead 36 and the Sewer 55 it pays 1.18 at 20, 1.39 at 21 and 1.70 to
     2.20 from 22 to 31 (19: the Sewer is still in its band, 0.95). One Level past each band: the Thicket at 16 1.18, Wickstead at 19 1.11, the Sewer at 20 1.18 (Wickstead 36, not 40: a three of 19 holding its record
     must still read Wickstead within TIE_PM of the Sewer, so the road takes it on to the Glade, tests/hunt-floor-warning.mjs G8 QA pass 12);
     at 47 / 32 / 47 the table read 1.08, 1.08 and 1.10 (tests/ground-advice.mjs GA-STEP holds 1.10)
     THE FADE TAKES BACK THE DEEPER TOP (the designer, lane/v0313-depth, 2026-12-15; 12-targets 35): the tops re-cut on DEPTH_FOUR let a company
     past the band hold 45 steps deeper on the Thicket and Wickstead, and its gap ceiling (top - ref) rose with them, so one Level past the band
     the starter four back at its hold was told 760 on each (half Level XP, half net), over the Glade's 750 and 716 (GA-STEP asks 1.10 of it).
     fadeSteps re-set so that Level pays what it paid on v0.3.12: the Thicket 55 -> 75 (at 16: 760 -> 639, was 635), Wickstead 36 -> 52 (at 19:
     728 -> 641, was 644; Wickstead's own G8 tie with the Sewer kept); Hask's Ford, which had no fade, fades at 3 from its band top 52 (a lone
     hammer 20 Levels past it read 1.03 of the hours table, GA-OUT asks under 1; now 0.90, was 0.86). Played by tools/balance-program/redesign/
     ground-pay.mjs on seeds 0 and 1; inside every band nothing moves.
     ...AND TWO TIERS PAST (27 F-1, tests/hunt-core/danger.mjs `level`: at Depth 20 a hero two gear tiers past its band is paid under the
     hours table): with the deeper tops the gap there stayed over 0 on seven more grounds (Muster 1.07 of the table, the Glade 1.03, the Warrens
     1.09, Krell's Hold 1.10, the Saltings 1.10, the Ox Road 1.04, Wyvern Roost 1.07; v0.3.12 0.82 to 0.89 on the open ones). Each fades at 3
     from its band's top Level (topLevel), one step a Level over PAY.levelSteps: the Warrens 0.82, Krell's 0.83, the staged Saltings 0.83, Ox Road
     0.78 and Wyvern 0.81. A ground that fades owes the next ground's step up (tests/ground-advice.mjs GA-STEP, MOVE_ON_PM): at 3 the four back at its
     hold one Level past was told 975 on the Muster against the Pyre Field's 903, and 730 on the Glade against the Warrens' 750, so they fade as
     Hobb's Fell and Bellstone do: the Muster at 30 a Level, the Glade at 18 (estimated 1.18x and 1.16x one Level past; ground-pay.mjs re-measured
     their rows past the band). Inside every band nothing moves */
  /* THE JUNK CUT (lane/hunt-drops-2, 2026-12-20; the hunt-drops design, approved by Tyler): the fourteen Commons no trade, bench or flame took left
     every drop table, and what the shop paid for them went into the kill's coin: coinPm x (1 + their sale a kill / the coin a kill), to the nearest
     10, on the nine open grounds where that is 10 or more (the Cellar 1.0%, the Warrens 1.1%, Wickstead 0.9%, the Sewer 0.5%, the rest under it) */
  /* TWO STEPS IN A ROW (owner 2026-12-22): the Sewer 5 to 9, the Thicket 8 to 14, Wickstead 12 to 18, each step paying more Level XP than the one before it.
     The Sewer has no entrySteps (its 10 broke level-curve C6); tests/danger-band-pins.json says what each hand-set number was measured at */
  /* refKillsHead 140 -> 155 (2026-12-23): each weapon type has its own abilities and its Counter on the starting bar, so the hammer four kills faster. Set
     on eleven grounds once the abilities sat on release 1's fights: C7 read 1.20x to 1.31x the hours table, 1.14x to 1.16x now; tests/danger-band-pins.json */
  wickstead: ground({ refStep: 72, floorStep: 30, topStep: 190, refKillsHead: 155, refHeld: 120, coinPm: 12700, fadeSteps: 52, topLevel: 18, formulaStep: 70, gearLevel: tierLevel(0), ladderTier: 1, traits: traitPool('wickstead'), entryLevel: 12, refLevel: 13, monsters: 'formula' }),
  millrace_sewer: ground({ refStep: 51, floorStep: 0, topStep: 135, refHeld: 55, coinPm: 5900, fadeSteps: 6, topLevel: 9, formulaStep: 70, gearLevel: tierLevel(0), ladderTier: 1, traits: traitPool('millrace_sewer'), entryLevel: 5, refLevel: 7, bossXpPm: 7100, restXpPm: 890, monsters: 'formula' }),
  /* (hpPm 380 -> 390, 2026-12-23: with each weapon type's own abilities a full four earned 2.6x the hours table here, C7's most is 2.5x its Levels; 2.49x at
     390, and the first hero alone, who gained nothing at these Levels, is Level 5 at 0.083 h. A slower refKillsHead held C7 too and put Level 5 at 0.089 h)
     (hpPm 400 -> 380, 2026-12-22: the new company's first hero is a tank and starts on Defensive now, so Level 5 came at 0.087 h, over its 0.085; 0.082 at 380)
     hpPm 400, rowsKillsHead 135 (the designer, lane/levers-1208): the Cellar is played alone and its formula rows are a four's, so a fresh
     hero's first rat took 16.8-18.8 s from Enter on local-world; at 0.4 of the health, 8.5-8.8 s at step 0. Its coin and drop rows stay at 135
     kills a head: a kill pays x135/refKillsHead of them. Band, refKillsHead, coinPm: new-ground.mjs --hold-level at hpPm 400 (lane/regen-throw;
     MID 118.7 at 995 kills an hour, LOW 81, BIS 171). A new hero opens at openStep and is paid from it (PAY.openGap). EP-1..6 pin the pace.
     refKillsHead 250 -> 120, PAY's floor (Tyler 2026-12-19, "3-5 minutes ish"): Level 5 in 3.1 to 5.0 min over the six start sets, 6.5 to 10.7 before.
     hpPm is read only by src/core/hunt/monster-formula.js derivedRow */
  mill_cellar: ground({ refStep: 120, floorStep: 75, topStep: 170, refKillsHead: 120, coinPm: 121220, rowsKillsHead: 135, hpPm: 390, openStep: 0, formulaStep: 70, gearLevel: tierLevel(0), ladderTier: 1, traits: traitPool('mill_cellar'), entryLevel: 1, refLevel: 3, monsters: 'formula' }),
  /* THE SECOND PAIR (lane/scale-grounds-2; 27 stage 6): the Glade on iron (item Level 20, ladder tier 2), the Warrens on steel (40, ladder
     tier 3, beside the Ford's mithril), each the highest tier at or under its refLevel, so the reference reads the band's middle (CONFLICTS
     2026-11-23). formulaStep 70 as on the first grounds; the band, coin level and kill rate are measured (tools/new-ground.mjs --hold-level,
     the C-target cells in grounds/c-targets). The Glade's fresh four holds step 8, so its floor is the scale's first step */
  /* coinPm 9300 by hand (the designer, lane/levels-19-31 2026-12-17): the reason is the pin's "hand" (tests/danger-band-pins.json) */
  mosslight_glade: ground({ refStep: 60, floorStep: 10, topStep: 160, refKillsHead: 151, refHeld: 120, coinPm: 8300, fadeSteps: 18, topLevel: 31, formulaStep: 70, gearLevel: tierLevel(1), ladderTier: 2, traits: traitPool('mosslight_glade'), entryLevel: 16, refLevel: 23, monsters: 'formula' }),
  /* QUICKTHORN MAZE (the designer, 2026-12-23): the second choice beside the Glade, 18-27, iron and ladder tier 2 as the Glade. STAGED. A pair with the
     Glade, not a step past it: its pay is the Glade's at the same Levels, by hand (the pack's header) */
  quickthorn_maze: ground({ refStep: 165, floorStep: 150, topStep: 285, refHeld: 255, coinPm: 17500, fadeSteps: 18, topLevel: 27, formulaStep: 70, gearLevel: tierLevel(1), ladderTier: 2, traits: traitPool('quickthorn_maze'), entryLevel: 18, refLevel: 22, monsters: 'formula' }),
  /* BELLSTONE CUT (the designer, 2026-12-13; one-hunt-ladder.md section 4): the second iron ground, 24-35, between the Glade and the Warrens.
     Iron (item Level 20, ladder tier 2) as the Glade: steel at 24 could not be worn until 30. Band, kill rate and coin level by
     tools/new-ground.mjs on the Steady four */
  /* coinPm 11300, not new-ground's 6200 (the designer, 2026-12-13): on the C7 four (hammer, bow, mage, healer; mid kits; Level held) the Cut paid
     8.2k gold a head at 24-27 where the Glade pays 12.7k, so moving up lost gold. x1.83 puts its coin at 1.1x the Glade's at the same Levels.
     fadeSteps 14 (after lane/ladder-10-30's fade): at PAY.levelSteps the Warrens paid the four only 1.02x the Cut's XP from 35 to 43; at 14 one Level past
     (36) reads about 1.15x XP and 1.4x gold, 38 1.32x and 1.76x (C7 four, 3 seeds x 3 h). Inside 24-35 nothing moves */
  /* hpPm 1450, refStep 85, floorStep 80, topStep 190, coinPm 12000, fadeSteps 60 (the designer, lane/levels-19-31 2026-12-17, Security
     S-126 C-1): a lone hero's pull grows to 3 monsters at about step 197, so the top sits under it; weaker monsters and a reference under
     the starter four's hold keep its Level XP at or over the Glade's. The measured band and why each dial is by hand: the pin's "hand"
     (tests/danger-band-pins.json); the limits: tests/ground-advice.mjs GA-SOLO and GA-STEP */
  /* refKillsHead 120 -> 126 (2026-12-22): C7 1.21 -> 1.15 with ammo in the hit; four more grounds with it, tests/danger-band-pins.json */
  bellstone_cut: ground({ refStep: 85, floorStep: 80, topStep: 190, refKillsHead: 126, refHeld: 175, coinPm: 12000, hpPm: 1450, fadeSteps: 60, topLevel: 35, formulaStep: 70, gearLevel: tierLevel(1), ladderTier: 2, traits: traitPool('bellstone_cut'), entryLevel: 24, refLevel: 29, monsters: 'formula' }),
  /* HOBB'S FELL (the designer, 2026-12-14): the second mithril ground, 62-69, between the Muster Barrows and the Pyre Field. Mithril (item
     Level 60, ladder tier 4) as the Muster: rune at 62 could not be worn until 70. Band, kill rate and coin level by tools/new-ground.mjs on
     the Steady four */
  /* refStep 670, refKillsHead 121 and coinPm 18300 by hand (the designer, 2026-12-14; one-hunt-ladder.md section 3), not new-ground's 680, 125
     and 14900. On the C7 four (hammer, bow, mage, healer; mid kits; Level held; 3 seeds x 3 h) the first cut paid 1.02x the Muster's XP at
     62-65, so moving up paid nothing. A kill can't pay more than PAY.refKillsHead's share (CC-1), so the Fell got quicker bodies (Buckers and
     Boars over Pitch Pines), its kill rate is read at that ceiling and its reference at the first cut's 670 (the MID four held 670-680 over
     three cuts). It pays 1.14x the Muster's XP and 1.18x its gold a head at 62-65. Top 70, fading past it at 20 a Level (2026-12-14
     playtest: at Bellstone's 14 the Fell's pay rows, measured at 71, told a four back at its hold 880 against the Pyre Field's 947, under
     MOVE_ON_PM, tests/ground-advice.mjs GA-STEP; the held four at 71 drops about 4% of its XP at 20, the Pyre Field pays it 1.13x+).
     topStep 770 (was 725, 2026-12-14): a geared four (bis kits, tank/healer/bow/club) sat at Depth 20 of 20 and earned 0.99x the Muster's
     XP; at 770 it holds 725-770 and earns 1.06-1.12x. The mid four holds under 725, so its pay and C7 do not move.
     refHeld 680 (lane/v0312-grounds-design, BD-8): the MID four held 680 on the measured cut, and the hand refStep 670 is not its hold, so
     the depth reading's middle is the hold the reference four made (the Saltings' way). refHeld 680 -> 715
     (lane/v0313-depth, 2026-12-15): the middle is the depth four's MID hold (DEPTH_FOUR below, 716.7); its BIS four holds 768.7, so the hand
     top 770 stands.
     coinPm 18300 -> 22500 and fadeSteps 20 -> 32 (2026-12-14): the geared four earned 0.91-0.94x the Muster's gold, now 1.10-1.18x (the mid four
     1.32-1.47x); the steeper fade keeps the Pyre Field paying more past 70 (Level 72: 1.23-1.66x gold, 1.37-1.47x XP; at 71 gold is even).
     topLevel 70 -> 69 (2026-12-24): at 70 a lone tank back at the hold still levelled 6% faster here than on the Pyre Field, which opens at 70 */
  hobbs_fell: ground({ refStep: 700, floorStep: 650, topStep: 775, refHeld: 735, coinPm: 18500, fadeSteps: 32, topLevel: 69, formulaStep: 590, gearLevel: tierLevel(3), ladderTier: 4, traits: traitPool('hobbs_fell'), entryLevel: 62, refLevel: 67, monsters: 'formula' }),
  /* entrySteps 7 (the designer, lane/small-company-pay 2026-12-18): a four moving up from the Cut at 35 lost a quarter of its hour at 36 (XP 1,170 and gold
     1,050 to 930 and 737), and the Cut paid more from 32. Under the Warrens' reference Level (41) each Level adds 7 steps of pay, not 2: at 36 the four's XP an
     hour now rises over the Cut's at 35 and its gold falls 16%, not 29%; from 41 up nothing moves. At 5 the hour still fell 14%; coinPm would have paid the whole
     band over the wage. Pay only: no fight, drop or server ceiling reads it */
  coppercap_warrens: ground({ refStep: 80, floorStep: 25, topStep: 190, refKillsHead: 125, refHeld: 140, coinPm: 3150, fadeSteps: 3, topLevel: 50, entrySteps: 7, formulaStep: 70, gearLevel: tierLevel(2), ladderTier: 3, traits: traitPool('coppercap_warrens'), entryLevel: 32, refLevel: 41, bossXpPm: 8400, restXpPm: 850, monsters: 'formula' }),
  /* THE GREENFIRE SMELTER (the designer, 2026-12-23): the second choice beside the Warrens, 36-46, steel and ladder tier 3 as the Warrens. STAGED. A pair
     with the Warrens, not a step past them: its pay is the Warrens' at the same Levels, by hand (the pack's header) */
  greenfire_smelter: ground({ refStep: 145, floorStep: 130, topStep: 265, refKillsHead: 129, refHeld: 205, coinPm: 9000, fadeSteps: 3, topLevel: 46, formulaStep: 70, gearLevel: tierLevel(2), ladderTier: 3, traits: traitPool('greenfire_smelter'), entryLevel: 36, refLevel: 41, monsters: 'formula' }),
  /* THE THIRD BATCH (lane/scale-grounds-2): the Slake on mithril (40, beside the Ford), the Pyre Field on rune (60, beside Muster), Krell's
     Hold on ember (80). The same anchor and the same measuring as the second pair */
  /* the Slake's fadeSteps 3, topLevel 65 (2026-12-22): on the new default bar a lone mage at 85, twenty Levels past it, read 1.01 of the hours table */
  the_slake: ground({ refStep: 100, floorStep: 45, topStep: 165, refHeld: 135, coinPm: 5420, fadeSteps: 3, topLevel: 65, formulaStep: 70, gearLevel: tierLevel(2), ladderTier: 3, traits: traitPool('the_slake'), entryLevel: 50, refLevel: 57, monsters: 'formula' }),
  /* THE SALTINGS (the designer, 2026-12-14): the third rune ground, 77-88, between the Pyre Field and Krell's Hold. Rune (item Level 80,
     ladder tier 5) as both: ember at 77 could not be worn until 90. Band, kill rate and coin level by tools/new-ground.mjs on the Steady four */
  /* refKillsHead 130 and coinPm 4400 by hand (the designer, 2026-12-14; one-hunt-ladder.md section 3), not new-ground's 145 and 2700. On the C7
     four (hammer, bow, mage, healer; mid kits; Level held; 3 seeds x 3 h) the measured cut paid 0.99x the Pyre Field's XP and 0.72x its gold at
     77-80, so moving up paid nothing. At 130 it pays 1.10-1.13x the Pyre's XP at 77-80 and Krell's Hold still pays 1.09-1.12x its XP at 85-88;
     4400 puts its gold a head (net of supplies) at 1.1x the Pyre's at 77.
     2026-12-14 playtest: refKillsHead 130 -> 139 (level-curve C7 read 1.26x the hours table at 82, band 1.2; now 1.20) with the Pyre Field
     cooled the same way (140 -> 148, OPENING_MOVES: the day the Saltings opens) so the ladder holds (the mid four 1.08x the Pyre's XP at
     77, 1.10-1.16x at 80-88); topStep 140 -> 175
     so a geared four is not capped at Depth 20 of 20 (it held 131-140 and earned 1.03x the Pyre; now 170-175 and 1.12-1.18x).
     topStep 175 -> 195, refHeld 85 -> 135 (lane/v0313-depth, 2026-12-15): the top and middle are the depth four's
     (DEPTH_FOUR below: BIS at 88 held 192.8, MID at 82 135.9) */
  the_saltings: ground({ refStep: 90, floorStep: 60, topStep: 205, refKillsHead: 156, refHeld: 145, coinPm: 5200, fadeSteps: 3, topLevel: 88, formulaStep: 70, gearLevel: tierLevel(4), ladderTier: 5, traits: traitPool('the_saltings'), entryLevel: 77, refLevel: 82, monsters: 'formula' }),
  /* refKillsHead 140 as measured (the designer, 2026-12-14, lane/v0312-grounds-design): the Saltings' lane cooled it to 148 (the Pyre read 1.19x
     the hours table at 77 and 1.30x at 70, so a next ground 1.10x over it could not stay inside C7's 1.2). That cut is the Saltings' and
     rides its opening (OPENING_MOVES below): a staged ground takes no pay from a ground players hunt */
  pyre_field: ground({ refStep: 50, floorStep: 0, topStep: 145, refKillsHead: 156, refHeld: 95, coinPm: 3100, formulaStep: 70, gearLevel: tierLevel(4), ladderTier: 5, traits: traitPool('pyre_field'), entryLevel: 70, refLevel: 80, monsters: 'formula' }),
  /* THE ICEHOUSE (the designer, 2026-12-15): the third steel ground, 45-54, between Hask's Ford and the Slake. Band, kill rate and coin
     level by tools/new-ground.mjs on the Steady four */
  the_icehouse: ground({ refStep: 160, floorStep: 125, topStep: 255, refHeld: 205, coinPm: 8500, fadeSteps: 20, topLevel: 54, formulaStep: 70, gearLevel: tierLevel(2), ladderTier: 3, traits: traitPool('the_icehouse'), entryLevel: 45, refLevel: 50, monsters: 'formula' }),
  /* refKillsHead 126 (the six grounds' opening, 2026-12-17): the Tanyards (95) put ember gear in reach of Krell's Level 97 four, which then held 61, not 45,
     and earned 1.23x the hours table (1.08x before; C7's band is 1.2, 12 seeds). At 126: 1.19x at 97, 1.04x at 107, and 1.08x the Saltings' XP at 88
     (6 seeds x 2 h). coinPm 3600 -> 3780 with rowsKillsHead 120 keeps a kill's coin and the rows' chances; a kill's drops pay 120/126.
     fadeSteps 3 -> 14 (2026-12-18): with the Kilns and Sallow Moss open past it, a four at 111 was told the Kilns pay 1.04x Krell's Hold, and the
     next ground is to pay 1.10x (tests/ground-advice.mjs GA-STEP). Nothing at 110 or under moves */
  krells_hold: ground({ refStep: 40, floorStep: 0, topStep: 160, refKillsHead: 146, refHeld: 115, coinPm: 3650, rowsKillsHead: 120, fadeSteps: 14, topLevel: 110, formulaStep: 70, gearLevel: tierLevel(4), ladderTier: 5, traits: traitPool('krells_hold'), entryLevel: 85, refLevel: 97, monsters: 'formula' }),
  /* THE ASH GARDENS (the designer, 2026-12-15): the rune ground at 90-99, beside Krell's Hold. Band, kill rate and coin level by
     tools/new-ground.mjs on the Steady four. coinPm 3310 -> 4300 (systems audit item 19, 2026-12-22): Krell's Hold paid more XP and nearly twice the
     net gold at every Level of its band, so it was never the hunt to pick. The four now earns 1.14 of the wage at 90 and 1.02 at 99, and nets 0.78 and
     0.67 (0.49 and 0.40 before; Krell's Hold about 0.95 and 0.80): still less than the Hold */
  ash_gardens: ground({ refStep: 80, floorStep: 20, topStep: 135, refKillsHead: 155, refHeld: 125, coinPm: 3000, fadeSteps: 20, topLevel: 99, formulaStep: 70, gearLevel: tierLevel(4), ladderTier: 5, traits: traitPool('ash_gardens'), entryLevel: 90, refLevel: 95, monsters: 'formula' }),
  /* THE SIX GROUNDS' GEAR AND COIN (2026-12-17; the Tanyards, the Lime Kilns, Sallow Moss, the Delvings, the Charwood, Gallowgate): bands cut on
     gear an open ground drops or the Shop sells (09-crafting 4.13 as re-ruled, tools/lib/open-gear.mjs), coinPm by hand on the first 2 h
     from the floor, not new-ground's 12 h climb, which overpaid them by up to 1.48x the wage (tests/danger-band-pins.json says each) */
  /* THE TANYARDS (the designer, 2026-12-15): the first Emberforged ground, 95-104, between Krell's Hold and the Lime Kilns. Emberforged
     (item Level 100, ladder tier 6) as Carter's Rest: worn from 90. Band, kill rate and coin level by tools/new-ground.mjs on the Steady four */
  /* entrySteps 3 (lane/small-company-pay, 2026-12-18): a lone tank at 95 back at his hold earned 671 of the hours table here and 682 on the Ash Gardens (40 seeds),
     so staying on the weaker ground levelled him faster. At 3 it is 687. Under Level 100 alone; from 100 up nothing moves. Pay only, as the Warrens' row */
  the_tanyards: ground({ refStep: 150, floorStep: 95, topStep: 215, refHeld: 180, coinPm: 5220, fadeSteps: 20, topLevel: 104, entrySteps: 3, formulaStep: 70, gearLevel: tierLevel(5), ladderTier: 6, traits: traitPool('the_tanyards'), entryLevel: 95, refLevel: 100, monsters: 'formula' }),
  /* THE LIME KILNS (the designer, 2026-12-15): the second Emberforged ground, 104-112, between the Tanyards and Carter's Rest. Band, kill
     rate and coin level by tools/new-ground.mjs on the Steady four */
  lime_kilns: ground({ refStep: 130, floorStep: 75, topStep: 205, refKillsHead: 131, refHeld: 145, coinPm: 4100, fadeSteps: 20, topLevel: 112, formulaStep: 70, gearLevel: tierLevel(5), ladderTier: 6, traits: traitPool('lime_kilns'), entryLevel: 104, refLevel: 108, monsters: 'formula' }),
  /* THE MORROW HILLS ON THE SCALE (lane/scale-grounds-sweep step 3; 12-targets 8.3): Carter's Rest on Emberforged (100), the Ox Road on Dawnsteel
     (120, its reference its middle), Wyvern Roost on Cobalt (140, Levels 128-150), each the highest tier at or under its refLevel; the same anchor
     and the same measuring as the third batch (new-ground.mjs --hold-level); their own bodies carry roles (each pack's header words) */
  carters_rest: ground({ refStep: 140, floorStep: 60, topStep: 230, refKillsHead: 140, refHeld: 195, coinPm: 3600, formulaStep: 120, gearLevel: tierLevel(5), ladderTier: 6, traits: traitPool('carters_rest'), entryLevel: 110, refLevel: 117, monsters: 'formula' }),
  ox_road: ground({ refStep: 70, floorStep: 0, topStep: 175, refKillsHead: 135, refHeld: 100, coinPm: 2600, fadeSteps: 3, topLevel: 130, formulaStep: 70, gearLevel: tierLevel(6), ladderTier: 7, traits: traitPool('ox_road'), entryLevel: 112, refLevel: 120, monsters: 'formula' }),
  wyvern_roost: ground({ refStep: 80, floorStep: 0, topStep: 185, refKillsHead: 150, refHeld: 100, coinPm: 1950, fadeSteps: 5, topLevel: 150, formulaStep: 70, gearLevel: tierLevel(7), ladderTier: 8, traits: traitPool('wyvern_roost'), entryLevel: 130, refLevel: 140, monsters: 'formula' }),
  /* SALLOW MOSS (the designer, 2026-12-15): the second Dawnsteel ground, 118-127, between the Ox Road and Wyvern Roost. Band, kill rate and
     coin level by tools/new-ground.mjs on the Steady four */
  sallow_moss: ground({ refStep: 120, floorStep: 65, topStep: 205, refKillsHead: 137, refHeld: 145, coinPm: 3450, fadeSteps: 20, topLevel: 127, formulaStep: 70, gearLevel: tierLevel(6), ladderTier: 7, traits: traitPool('sallow_moss'), entryLevel: 118, refLevel: 123, monsters: 'formula' }),
  /* COBALT DELVINGS (the designer, 2026-12-15): the second cobalt ground, 136-148, between Wyvern Roost and the Flooded Wing. Band, kill
     rate and coin level by tools/new-ground.mjs on the Steady four */
  cobalt_delvings: ground({ refStep: 150, floorStep: 105, topStep: 240, refHeld: 180, coinPm: 3750, fadeSteps: 20, topLevel: 150, formulaStep: 70, gearLevel: tierLevel(7), ladderTier: 8, traits: traitPool('cobalt_delvings'), entryLevel: 136, refLevel: 142, monsters: 'formula' }),
  /* THE CHARWOOD (the designer, 2026-12-15): the Delvings' First Flame partner at the same Levels, so it starts on their row; measured at staged.
     coinPm 2300 -> 2000, floorStep 20 -> 15, topStep 145 -> 150 (tools/new-ground.mjs, 2026-12-22): on the default bar and styles a four fights
     here at 50 to 66, where the old defaults held 12 to 42, and its hour pays 1.015 of the wage at 2000. refKillsHead 125 -> 137 (12-targets
     section 42, 2026-12-23): ranged heroes keep out of the ring, C7's hammer four holds 88 where it held 38, 1.26 and 1.29 -> 1.15 and 1.18.
     coinPm 2000 -> 2330 (section 41): its reference four's first 2 h paid 0.85 of the wage, now 0.96 */
  charwood: ground({ refStep: 90, floorStep: 50, topStep: 150, refKillsHead: 125, refHeld: 75, coinPm: 3030, fadeSteps: 20, topLevel: 150, formulaStep: 70, gearLevel: tierLevel(7), ladderTier: 8, traits: traitPool('charwood'), entryLevel: 136, refLevel: 142, bossXpPm: 7400, restXpPm: 890, monsters: 'formula' }),
  /* the Flooded Wing opens first (12-targets 8.4): Levels 150-170, reference 160, cut by new-ground.mjs on Cobalt / Wolfram kits (lane/scale-grounds-sweep) */
  /* refKillsHead 133 (lane/party-pay; 12-targets 31): C7 under PAY.partyPay */
  /* refKillsHead 133 -> 138 (12-targets section 42, 2026-12-23): C7 0.97 and 1.22 -> 0.94 and 1.17 */
  catacomb_flooded_wing: ground({ refStep: 470, floorStep: 385, topStep: 555, refKillsHead: 145, refHeld: 515, coinPm: 3800, formulaStep: 500, gearLevel: tierLevel(8), named: 'catacomb', traits: traitPool('catacomb_flooded_wing'), entryLevel: 150, refLevel: 160, monsters: 'formula' }),
  /* GALLOWGATE (the designer, 2026-12-15): the second wolfram ground, 157-168, between the Flooded Wing and the Bone Wing. Wolfram (item
     Level 160) as the wings. Band, kill rate and coin level by tools/new-ground.mjs on the Steady four */
  gallowgate: ground({ refStep: 90, floorStep: 55, topStep: 160, refKillsHead: 142, refHeld: 130, coinPm: 2800, fadeSteps: 20, topLevel: 168, formulaStep: 70, gearLevel: tierLevel(8), ladderTier: 9, traits: traitPool('gallowgate'), entryLevel: 157, refLevel: 162, monsters: 'formula' }),
});

/* OPENING MOVES (the designer, 2026-12-14, lane/v0312-grounds-design): the band numbers a STAGED ground moves on the grounds players hunt the
   day it opens, { stagedGround: { openGround: { bandKey: value } } }. A ground still waiting on its art takes nothing away from an open one, so
   the move waits here and the open row keeps its measured number. The lane that opens the ground sets each number on its row (re-pinned by
   hand, tests/danger-band-pins.json) and deletes the entry: tests/content-coherence.mjs CC-9 is red while an entry names an open ground.
   (A Trait's move to a staged ground is the same rule, on its own row: src/data/traits.js movesTo.)
   The Saltings: the Pyre Field cools 150 -> 158 kills a head, so the Saltings' 1.10x over it stays inside C7's 1.2 */
export const OPENING_MOVES = Object.freeze({
  the_saltings: Object.freeze({ pyre_field: Object.freeze({ refKillsHead: 158 }) }),
});

/* THE EVENT ROOMS (the world boss, src/data/world-boss.js): rooms on the scale with one door of their own, never in DANGER_GROUNDS, so no list, advice,
   drop table, band or generator of open hunting grounds reads them. One room serves every Level: its boss is written for the reference company at
   refLevel, and from there the climb finds each party its own step.
     levelSteps    the steps a Level moves the pay gap here, in place of PAY.levelSteps (an open ground's fade): the MID four, geared for its Level,
                   holds one step deeper a Level, so at 1 a party at the step its Level calls for earns the hours table at Level 13 and at Level 120 alike
     onePull       the pull is the room's one boss at every step and for every company; the whole step is on him
     hpPm, bossBlowPm  his health and his blow over the boss role's: one boss presses a four that a whole pull presses elsewhere
     refKillsHead  his falls a head an hour for the reference four (36 a party): UNDER PAY.refKillsHead, so the server bounds a kill here by its own
                   ceiling (hr_danger_bound)
   MEASURED (tools/balance-program/world-boss.mjs, Steady, MID kits, 2 seeds x 4 h, Levels 13 to 120): 36 to 37 falls an hour at every Level, held
   within 15 steps of the step its Level calls for, no death. */
export const EVENT_GROUNDS = Object.freeze({
  mill_pond: Object.freeze({ refStep: 160, floorStep: 60, topStep: 900, formulaStep: 200, gearLevel: tierLevel(2), entryLevel: 13, refLevel: 41, levelSteps: 1, refKillsHead: 9,
    maxRank: 0, onePull: true, hpPm: 650, bossBlowPm: 3000, monsters: 'formula' }),
  /* the clan boss's (src/data/clan-boss.js) */
  great_drain: Object.freeze({ refStep: 160, floorStep: 60, topStep: 900, formulaStep: 200, gearLevel: tierLevel(2), entryLevel: 10, refLevel: 41, levelSteps: 1, refKillsHead: 9,
    maxRank: 0, onePull: true, hpPm: 650, bossBlowPm: 3000, monsters: 'formula' }),
});
/** The scale row of ground `id`: an open ground's or an event room's, or null off the scale. The ENGINE's one read of a row by id. */
export const scaleRowOf = (id) => (Object.hasOwn(DANGER_GROUNDS, id) ? DANGER_GROUNDS[id] : Object.hasOwn(EVENT_GROUNDS, id) ? EVENT_GROUNDS[id] : null);

/* The depths a ground's band is cut into (12-targets.md 3.1). */
export const DEPTHS = 20;

/* PAST DEPTH 20, ON BOLD ALONE (owner 2026-12-23, "Build all four": Bold down to Depth 25, with a Depth Limit the player sets). A stance that fights its
   pulls out (RISKS breakOff: false) climbs on past its ground's topStep, stepsPerDepth steps a Depth, to the hunt's Depth Limit; every other stance, and
   a Bold hunt after a death (it plays Steady), stops at topStep as before. An event room has no Depth past its top.
     stepsPerDepth  8 steps: a Depth inside a band is 5 to 10 of them. Each Depth is worth about 3% more XP
     start          the limit a player who set none plays; only the player moves it
     rows           how deep a limit may be set, and what a step pays there (XP; coin and loot keep their own step). `to`: the last Depth of the row, in
                    order. The server's ceiling a kill reads the same rows (tools/gen-danger.mjs), so a deeper row is a row here and a new catalogue file
   MEASURED (the decision audit's combined run, 12-23): the best-geared four holds past 25 with a death every 26 h at 30 and every 6 h at 35. */
export const DEEP = Object.freeze({ stepsPerDepth: 8, start: 25, rows: Object.freeze([Object.freeze({ to: 25, payStepXp: 0.007 })]) });
/** The Depth Limits a player may set: DEPTHS (none past the ground's own) to the last row's. */
export const DEPTH_LIMIT = Object.freeze({ min: DEPTHS, max: DEEP.rows[DEEP.rows.length - 1].to, start: DEEP.start });
export const depthLimitOk = (n) => Number.isInteger(n) && n >= DEPTH_LIMIT.min && n <= DEPTH_LIMIT.max;

/* THE BAND RULE (the designer, lane/band-floor 2026-11-22; 24-content-pipeline.md G3): how tools/new-ground.mjs cuts every ground's band
   from its three Steady cells (tools/lib/danger-band.mjs bandFromReports), so the next ground follows it with no hand numbers.
     floor (depth 1)  where a FRESH company holds: the LOW four at the entry Level, its LOWEST seed's held step, less floorUnder, down to
                      floorTo. 12-targets 3.1 defines depth 1 that way; R10's cut put it as far under the reference as the top is over
                      it instead, and on Muster Barrows that floor (480) sat 160 steps over the fresh four's hold (320.9), so a company
                      that had just arrived could not hold depth 1 and a first hunt started at the floor would fall back from its first
                      pull. The lowest seed, not the mean: every fresh company we measured must hold depth 1 (Muster's 4 seeds held
                      333 to 424). floorUnder: a hunt that opens at the floor opens one clean pull under its hold, not on its edge
     ref              the MID four at the middle Level, to the nearest refTo (unchanged: the pay anchor)
     top (depth 20)   the BIS DEPTH_FOUR at the top Level, to the nearest topTo, held to ref + PAY.gapMax (unchanged)
     refHeld          the MID DEPTH_FOUR at the refLevel, to the nearest topTo: the depth reading's middle (below, lane/v0313-depth)
   The depths are cut evenly from floor to top, so the band under the reference is as wide as the fresh four is far behind: a company
   entering at the floor climbs most of the band as it Levels, and the MID four reads about depth 13 to 14 where R10 had it at 10.5. */
/* where a never-held hero opens (1105): openStep, else the floor. The start ground opens at 0 (designer, 2026-12-08) */
export const openStepOf = (g) => (g && Number.isInteger(g.openStep) ? g.openStep : g ? g.floorStep : 0);
/* the pay's reference step: a start ground's openStep + PAY.openGap, else refStep */
export const payRefOf = (g) => (g && Number.isInteger(g.openStep) ? g.openStep + PAY.openGap : g ? g.refStep : 0);
export const BAND_RULE = Object.freeze({ floorUnder: 10, floorTo: 5, refTo: 10, topTo: 5 });
/* THE DEPTH FOUR (the designer, lane/v0313-depth, 2026-12-15; 12-targets C-10 and 3.1a, section 35): the company a band's middle (refHeld)
   and top (topStep) are measured on: a shield tank, a bow, a mage and a healer. Every account hunts as a four with a shield (src/data/recruits.js
   fills a shield, a healer and a bow round any first hero), and this is the deeper of the two it makes (a Club, shield, bow or healer first
   hero makes tank, bow, hammer, healer, which holds 8 to 40 steps shallower), so no given four stands at Depth 20 before its best kit.
   The floor and the pay anchors (refStep, refKillsHead, coinPm) stay on the mixed four the hours table is read on (hammer, bow, mage,
   healer; tests/level-curve.mjs C7): the floor's margin is one depth of that four's own band (its BIS cell), so no opening step moved. A
   kill's pay ceiling is min(gapMax, top - ref) as before, so it rises with each top: a four that holds past the old top is paid for it. v0.3.12 cut the middle and top on that mixed four too, and the depth four holds 20 to 65 steps
   deeper at the same Level and kit on every four-hunted ground but the Sewer (8 shallower there, so its top stays the mixed four's by
   hand: a top never caps a four under its own hold): the given four stood at Depth 20 of 20 on Hask's Ford at Level 40 in 0.8 to 1.6
   hours (8 of 8 seeds), and at its reference Level it read Depth 14 to 20 on every such ground, where C-10 asks 1 to 3 days at the top
   Level. tools/new-ground.mjs plays it (tests/new-ground.mjs NG-11; tests/bands.mjs BD-8 and BD-9 read it). The Mill Cellar is the first
   hero's alone (its band ends under src/data/recruits.js RECRUITS.atLevel) and keeps the mixed four's cut */
export const DEPTH_FOUR = Object.freeze(['tank', 'bow', 'mage', 'healer']);

/**
 * THE ITEM LEVELS A SCALE GROUND'S DROPS CARRY (lane/r10-more-grounds; 12-targets.md 3.3 and 8: the ground fixes the base, so every piece
 * it drops is its `gearLevel`, at every depth). src/data/items.js writes each answer on its row as `iL`, the number the power step reads
 * (src/core/hunt/danger.js itemLevelOf; a piece with none still reads its reqLv). A ground's `ladderTier` stamps the gear-tiers.js ladder
 * tier its monsters drop (`ladder` is that ladder's rows: GEAR_ITEMS, SLOT_ITEMS, SHIELD_ITEMS); a step tier's base carries its own item
 * Level (base-drops.js, the wings' Wolfram). The 24 Hearth Chest pieces were the wings' `named` set, stamped 160 on their key tiers' bodies;
 * the wings drop their tier's base alone now (12-targets 8.6.1, lane/refhero-recut), so those pieces keep their own step's item Level.
 * Beside it, `pieces` (lane/scale-early-grounds): the ground's own one-off pieces off the ladder (a den mother's trophy cape), which
 * drop at its base like everything else it drops (`items` resolves them; a piece that is no gear item throws).
 * Two grounds that would give one piece two item Levels throw: one base, one number. tests/hunt-core/danger.mjs holds every gear drop of
 * every scale ground to its ground's gearLevel.
 */
export function scaleItemLevels(ladder, items) {
  const out = {};
  const put = (id, iL, g) => {
    if (out[id] !== undefined && out[id] !== iL) throw new Error('src/data/danger.js: ' + id + ' drops at item Level ' + out[id] + ' and ' + iL + ' (' + g + ')');
    out[id] = iL;
  };
  for (const [g, row] of Object.entries(DANGER_GROUNDS)) {
    if (Number.isInteger(row.ladderTier)) for (const [id, it] of Object.entries(ladder || {})) if (it && it.slot && it.tier === row.ladderTier && it.type !== 'ammo') put(id, row.gearLevel, g);
    for (const id of row.pieces || []) {
      if (!items || !items[id] || !items[id].slot) throw new Error('src/data/danger.js: ' + g + ' names the piece ' + id + ', which is no gear item');
      put(id, row.gearLevel, g);
    }
  }
  return out;
}

export const CLIMB = Object.freeze({ cleanRun: 2, climbMax: 8, fallSteps: 18, deathSteps: 120, coolPulls: 10 });

/* The risk stances, safest first. 'steady' is the default a plan starts on (02 package 3). */
/* `afterDeath`: the stance the rest of the hunt plays once a hero has died (V1.1: the company stops pushing, so the heroes left are not
   led back to the edge that killed the first; under Bold's own thresholds a three without its front re-climbed and died, a wipe in 2 to 5
   of 8 days) */
export const RISKS = Object.freeze({
  careful: Object.freeze({ fallPm: 450, cleanPm: 650, afterDeath: 'careful', attackPm: 250 }),
  steady: Object.freeze({ fallPm: 250, cleanPm: 450, afterDeath: 'careful' }),
  bold: Object.freeze({ fallPm: 80, cleanPm: 300, afterDeath: 'steady', breakOff: false, lastPm: 70, findPm: 1250 }),
});
/* BOLD FIGHTS EVERY PULL TO THE END (`breakOff: false`; the designer, lane/designer-reads-1123, 2026-11-23, 29-tuning-pass.md section 7.2).
   Careful and Steady break a pull off the moment a hero is under their line (src/core/hunt/danger.js breaksOff), so they fall back before
   a death (RD-Q3 a). Bold does not: it finishes the pull it started, and reads its line only when the pull ends (pullEnds). So Bold's risk
   is the party's, not the size of one monster's blow, and it is real on every ground. MEASURED (v1-climb, the Steady mixed four's company
   on Bold, 8 seeds x 10 h, tools/balance-program/redesign/reads): deaths a party-day Hask's Ford 0 -> 0.38, Muster Barrows 0.25 -> 1.0,
   the Bone Wing 0 -> 1.0, all inside C-4's 0.3 to 1.5. A missing field breaks off (the safe default). */
/* Bold's fall line 120 -> 80 (lane/tuning-pass, 2026-11-23; 29-tuning-pass.md, C-4: Bold dies 0.3 to 1.5 times a party-day and loses the day to
   Steady). On Muster Barrows' formula monsters Bold at 120 died 0 to 0.17 times a day, so it won every day; at 80 0.25 (Muster) and 1.0 (Hask's
   Ford), at 60 0.88 on Muster (8 seeds x 10 h each, tools/balance-program/redesign/tuning/r2). The thresholds move, not a pay factor (27 section 4) */
/* Bold's last line `lastPm` 70 (lane/party-pay, 2026-12-11; 12-targets 31, measured there): Bold fights past its fall line and breaks a pull off
   only when a hero's HP, the holder's too, is under this (core/hunt/danger.js breaksOff). Bold still kills: one blow past it. */
/* Bold's `findPm` 1250 (the decision audit, 2026-12-22: Bold paid within 2% of Steady's XP, so nothing was weighed): a Rare, a Very Rare, a
   Signature or a Rare band row is 25% likelier on every kill made on Bold (hunt-rewards.js riskFinds; pity: personal-loot.js pityLift). A death drops
   the hunt to Steady, and the bonus with it. Never coin, XP, plain loot, a key, a cache or a Trophy.
   Bold's `foeBlowPm` 1150 (monsters hit 15% harder at the same health and pay) is gone (owner 2026-12-23: Bold pays the same as Steady or more): Bold's price
   is the deeper fight and its deaths, not a tax that put it under Steady at every Depth. */
/* Careful's `attackPm` 250 (2026-12-23): an attack with a Counter (src/data/foe-attacks.js) deals that share of its damage there, its hit and each
   tick, read as it lands (core/hunt/monster-spells.js). Careful goes deeper only while every hero stays over 65%, so one attack left alone ended
   the climb. MEASURED (the Sewer, Level 8, three parties on their starting bars, 8 to 14 seeds x 1.5 h, XP an hour against no attacks): 3 to 19%
   less at 500, 2 to 10% at 250 (7% on average, Steady's is 5 to 6%). Tricks half as often there changed nothing. */

/* THE HOLDER'S LINE (docs/design/redesign/23-spell-audit.md section 3; Tyler 2026-11-22: "the tank falls back at 15% on Steady while
   others fall back at 25%"): the hero holding the Challenge (the lap's holding tank, src/core/hunt/targeting.js holderTank) reads every
   stance's two thresholds times linePm / 1000. A tank is meant to sit low and be healed: read on the stance's own line, the move whose job
   is to pull every blow onto one hero broke the pull the four was winning (23 section 3, MEASURED: the four held 63 steps deeper with no
   Challenge at all). 800 (Steady 20% and 36%), not the ruled 600, because Steady must never die (RD-Q3 a: "a death there is a bug in the
   triggers"): a line is safe only over the largest blow, and a Muster Knight's lands between 17.5% and 20% of a Level 60 tank's HP.
   MEASURED (lane/moves-pass-1, spell-run.mjs plan PT, Muster L60 Steady, the tank's four on its new Challenge condition, 18 seeds x 8 h):
   600 held 632 with 4 tank deaths, 700 held 623 with 5, 800 held 613 with 0 (0 too without the condition). CONFLICTS.md 2026-11-22.
   800 KEPT BY THE TUNING PASS (lane/tuning-pass, the designer, 2026-11-23; 29-tuning-pass.md 3.4): the tank four (tank, bow, mage, healer),
   Steady, 10 h seed-days: on Muster Barrows' formula monsters (their blow cap) 600 and 700 never died (12 and 32 seed-days); on Hask's Ford's
   hand rows 600 died 3 times in 12, 700 once in 32, 800 never in 18. The lowest line with no Steady death is 800 while the Ford plays rows;
   re-read 700 when its monsters carry roles.
   700 SINCE EVERY GROUND PLAYS THE FORMULA (lane/monster-roles-ford-wings, 2026-11-23; 29-tuning-pass.md section 6): the tank four on Steady
   at each ground's reference Level never died at 700, 12 seed-days a ground on all four (48; beside the tuning pass's 32 on Muster), so the
   line moves toward Tyler's 15% by the one step the evidence allows (tools/balance-program/redesign/tuning/roles/line). */
export const HOLDER = Object.freeze({ linePm: 700 });

/* THE DEFAULT STANCE (02 package 3 and package 8, "the first party ground runs on Steady"; the Coordinator 2026-11-22, lane R2): a hunt on a
   ground the scale opens on, whose leader's plan names no stance, plays this one. The server freezes it (hr_danger_rules.default_risk,
   tools/gen-danger.mjs; 1057-danger-falls.sql hr_danger_freeze), so no verb is needed first; a client shows it where the plan names none. */
export const DEFAULT_RISK = 'steady';
