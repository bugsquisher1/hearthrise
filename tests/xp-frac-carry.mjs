#!/usr/bin/env node
// ============================================================================
// tests/xp-frac-carry.mjs — FRACTIONAL XP IS CARRIED, NEVER FLOORED AWAY.
//
//   node tests/xp-frac-carry.mjs            the guard (pure JS, ~10 s)
//   node tests/xp-frac-carry.mjs --mutate   every mutant must turn its arm red
//                                           (JS mutants in a COPY of src/ and the
//                                           function dir; SQL mutants on a
//                                           replayed chain, ~3 min)
//
// THE RULING (game-designer, 2026-10-07, final). grantXp floored every grant, and
// on dealt-damage XP (b565) an 8-HP kill pays ~10 XP a skill, so Trophy rung 2
// (+2%) paid NOTHING against any monster of 12 HP or less: floor(10.6 x 1.02) =
// 10. Now a per-skill remainder in [0,1) is server state (player_skills.xp_frac,
// supabase/migrations/2026-10-09-xp-frac-carry.sql), every multiplier is applied
// to the exact value once, the credit is floor(remainder + grant), and the rest
// is carried. No RNG.
//
// THE ARMS
//   X1  BATCHING CANNOT MOVE A UNIT. N grants credited one by one, and the same
//       N grants credited in chunks with the remainder round-tripped through the
//       projection between chunks (numeric(.,6) -> JSON -> Number), both credit
//       exactly floor((remainder0 + sum of grants) / 1e-6 units), computed
//       independently of grantXp.
//   X2  +2% PAYS ON THE WEAKEST MONSTER. 100 kills of the slime (8 HP), a maxed
//       hitter: a +2% combat_xp buff pays, per skill, at least floor(2% of the bare XP).
//       (The Trophy Room's rung 2 was the source until a home stopped granting XP,
//       Master Design Reference §9, 2026-10-14.)
//   X3  AWAY-1 PARITY, XP AND REMAINDER, on the HEARTH's fuel run (the town pointer
//       since the one-town-work cut; the gather pointer before it. Lane C2: a fight
//       is a hunt session, its split-settle parity is hunt-sessions-settle
//       TICK-1). One span (computeAccrual) == the WORLD TICK (shadowTick, one
//       window, one engine call): identical XP and remainders.
//       Then a CHAINED world tick against the accrue path chained through a
//       simulated hr_apply + hr_state_of round trip, window by window.
//   X4  DRAWS ARE UNCHANGED. A seeded hunt (lane S1: an instance on a slime
//       pocket, the ONE engine) is byte-identical — every step, every event —
//       whatever the XP sink does (carry, per-grant floor, none): the carry
//       consumes no draw. Pinned too, so a change that moves the slime fight
//       re-measures it deliberately (re-measured lane S1 on the instance engine;
//       the single-foe engine the b565 pin was taken on is deleted).
//   X7  THE CARRY'S ARITHMETIC: PACE.xp 0.39 (gather/artisan) and the core rebuild's
//       1.5 Melee/Ranged XP per HP (COMBAT_XP, pace-exempt) pinned; 100 x 1.33
//       paced Mining XP -> 51 r 0.87; 100 x 10.6 Melee at +2% -> 1081 (floor:
//       1000); 1 x N == N x 1. (The 2026-10-08 ruling's 4 / 1.33 hitpoints split
//       went with the Hitpoints skill, core rebuild 2026-10-19.) (The night ratios (6)/(7) and X8, the
//       live-credit window, measured the away combat path the closed rebuild
//       deleted — lane C2.)
//   X9  RETIRED with the world-tick S4 fold (the gather channel's ledger fold, the
//       one-town-work cut): the artisan channel settles one engine call a window.
//   X5  CLAMPED AND SERVER-ONLY. A projected remainder outside [0,1) is clamped
//       (a 900 cannot mint); the envelope reads it ONLY off skills.<id>.frac; the
//       client residue does not carry it.
//
// THE MUTANTS (--mutate)
//   JS  floor-before-multiplier -> X1 · frac-not-carried -> X1 · frac-unclamped
//       -> X5 · frac-client-writable (residue) -> X5 · tick-chain-drops-frac -> X3
//   SQL frac-client-writable (grant update) · frac-unclamped (range refusal gone)
//       · check-gone — each must stop the migration's own §4 self-check.
//
// Exit: 0 green (or, under --mutate, every mutant caught) · 1 red · 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-7, step "XP fraction carry — exact under batching, AWAY-1 parity (base + mutate)"):
//  FRACTIONAL XP IS CARRIED (2026-10-09-xp-frac-carry.sql). Batching moves
//  no unit, +2% pays on the slime, attended == away == world tick in XP AND
//  remainder, the seeded draws are unchanged, the remainder is clamped and
//  server-only. --mutate plants five JS defects in a copy of src/ and three
//  SQL defects into the migration, each of which its arm / §4 must stop.
// ============================================================================

import { readFile, writeFile, cp, mkdtemp } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fixtureGround, FIXTURE_GRID, FIXTURE_INSTANCE, huntSessionFor, secretOf } from './hunt-fixture.mjs';
import { seederFor } from '../supabase/functions/hr-accrue/hunt-seed.js';
/* The fuel runs left with the old skill (lane/cloud-retire-flame-skill); X3's Hearth run is inert machinery until its own
   retirement, driven by the fixture rows planted in the loaded edge's index (tests/_fuel-runs.mjs). */
import { plantEdgeFuelRuns } from './_fuel-runs.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUTATE = process.argv.includes('--mutate');
const OWN_SQL = '2026-10-09-xp-frac-carry.sql';

/* THE PRE-CHANGE DRAW DIGEST (X4), measured ONCE on set/b565 3ea45544 — the
   engine before this ruling — by running `drawDigest` below against that tree
   (git archive of src/ + supabase/functions/hr-accrue). Pinned, never banded,
   like SEEDED_ORE in tests/accrual-engine.mjs: a content change that moves the
   slime fight re-measures it deliberately. */
/* RE-MEASURED lane C2 for the one 2.0 s basic attack (Tyler 2026-10-14; was
   2.4 s): the same span now holds 1.2x the swings, so 3976 -> 4765 draws and
   588 -> 703 kills. The property this pins — the XP sink never moves a draw —
   is the carry/floor/none equality just below, unchanged. */
/* RE-MEASURED core rebuild (2026-10-19): the events now name deaths, Melee and Level XP routes and
   regenPm, so the hash moved; the draws (4478), kills (687) and drops are unchanged. */
/* RE-MEASURED option B (2026-10-19): the track now places every standing unit at a window's start and each
   respawn (anchor steps for the live view), so the hash moved; draws (4478), kills and drops are unchanged. */
/* RE-MEASURED v0.2.29 loot loop (2026-10-22): hunt-rewards now emits one server-only `rare_drop` event per
   rare drop (events.js SERVER_ONLY_EVENTS), so n 4478 -> 4496 (+18 = the 18 sticky_core) and the hash moved.
   Proof it is ONLY that: with the rare_drop events filtered out, both runs hash to the old 439f106a (and the
   levelling run to the old 9aabde49, 2374 + 4 rare drops); every other event type, kills and items unchanged. */
/* RE-MEASURED loot bands phase C (2026-10-23): the Slime's Sticky Core is its 8% Uncommon now, so no rare_drop event:
   n 4496 -> 4478 and the hash back to the pre-loot-loop 439f106a (the same stream, minus those events); cores 18 -> 63. */
/* RE-MEASURED Inner Flame (2026-10-27, lane/b-inner-flame): the Slime has no skeleton, so its bones row is its family's
   Hearth fuel, Lamp Jelly, at the same chance (src/data/monsters.js, src/data/hearth.js FAMILY_FUELS; Tyler 10-25). Only
   that id moved: n 4478, hash 439f106a and 687 kills are unchanged, and the 213 bones are 213 Lamp Jelly. */
/* RE-MEASURED one formula for every hunt (2026-11-07, lane/b-ground-formula-2): the Slime's row is the formula's now (atk
   2 -> 3, baseAcc 0.28, XP 22 -> 33, src/data/balance-sheet.js), so its blows on the hero and the XP events moved: hash
   439f106a -> f9b281a9 and the levelling run's 9aabde49 -> a20e1e5f. Proof it is ONLY that row: with the Slime's stat line
   put back to main's (everything else the formula's), --measure-draws reads 439f106a and 9aabde49 again; n 4478 / 2374,
   687 kills and the items are unchanged. */
/* RE-MEASURED one difficulty for every group (2026-11-10, lane/b-one-difficulty): the re-tune moved the Slime's row (XP 33 -> 22,
   coin [1, 3] -> [1, 1], Slime Gel 80% -> 48%: src/data/monsters.js) and a hero alone earns the solo boost (party-class-xp.js
   SOLO_XP_PM 1050), so the XP events and the drops moved: hash f9b281a9 -> cb59f92a, the levelling run's a20e1e5f -> 935dd946,
   items 213 / 633 / 63 -> 180 / 385 / 75. Proof it is ONLY those two: with the Slime's line put back to main's and SOLO_XP_PM at
   1000 (everything else this lane's), --measure-draws reads f9b281a9 and a20e1e5f again with main's items; with the line alone put
   back, main's items and e2c650c0. n 4478 / 2374 and 687 kills are unchanged. */
/* RE-MEASURED solo +15% (2026-11-12, lane/d-solo-fifteen; Tyler 2026-11-11): a hero alone earns SOLO_XP_PM 1150 (was 1050), and the Cellar's XP fit
   is 1.28 (was 1.25; balance-sheet.js GROUND_XP_FIT, the flatter re-pinned pace contract), so the Slime's row pays 23 (was 22; src/data/monsters.js): the XP
   events moved, hash cb59f92a -> 8729923a, the levelling run's 935dd946 -> 2108297a. Proof it is ONLY those two (--measure-draws on scratch copies of
   this tree): with SOLO_XP_PM put back to 1050 alone, 92d77420 / 8d90b8f4; with the Slime's 22 put back too, cb59f92a / 935dd946 again; the re-fitted
   LEVEL_CURVE (core-model.js) put back alone or on top moves neither hash. n 4478 / 2374, 687 / 147 kills and the items are unchanged. */
/* RE-MEASURED monsters a little harder (2026-11-19, lane/d-harder-monsters; Tyler: "raise HP and damage done by all monsters in the game slightly"): the
   stat formula's XP a point is x0.96 and the Cellar's XP fit 1.22 (balance-sheet.js), so the Slime's row pays 21 (was 23; its HP holds at 8, its blow at
   atk 3): the XP events moved, hash 8729923a -> 8b9513d2, the levelling run's 2108297a -> e8f2bfca. Proof it is ONLY that row (--measure-draws on a
   scratch copy of this tree with the Slime's 23 put back): 8729923a / 2108297a again. n 4478 / 2374, 687 / 147 kills and the items are unchanged. */
/* RE-MEASURED the pace held by XP a kill (2026-11-19, lane/d-142-rulings; the board's "2026-11-19 Two rulings for v0.2.142"): STAT_FORMULA xp a and min
   x0.88, so the Slime's row pays less Level XP (gen-ground-stats --write): the XP events moved, hash 8b9513d2 -> ece60ed2, the levelling run's
   e8f2bfca -> a848df5e. n 4478 / 2374, 687 kills and the items are unchanged (the run's own line), so no draw moved. */
/* RE-MEASURED the to-hit ratio (2026-11-20, lane/c-tohit-ratio, balance program L15; src/data/to-hit.js): every blow's to-hit is a ratio of two
   ratings now, the Slime's on its aim and the hero's on the Slime's evasion, so which blows land moved: hash ece60ed2 -> 73864b88, n 4478, 687 kills
   and the items unchanged. The levelling run draws more (2374 -> 2518, a848df5e -> fa2c33c2): a hit draws its damage (combat.js rollAttack) and a
   skill-5 hero lands more of its blows on the ratio's base rating (the Slime's evasion 12 against 20 + its skill and weapon, where the old line read
   0.55 + 1% a point). */
/* RE-MEASURED lane/c-hunt-report (2026-11-22, --measure-draws on 0393956d5 and 8c29eb04f): a blow at a hero now says the HP it left
   and the hero's max (damage.js landHit `hp`, `max`: the report's lowest health, a reading, never a played number), so the event
   stream the digest folds moved, 73864b88 -> 1f6b022c, while n 4478, the 687 kills and the items are the same; the levelling run the
   same way (fa2c33c2 -> 49dbd79c, n 2518, 184 kills, the items unchanged). */
/* RE-MEASURED lane/skills-time-parity (2026-11-23, 27 P-3 stage 7): the combat skills cost a set ratio of the Level clock, so the levelling
   hero (every combat skill at 5) climbs its skills far slower (skill 5 -> 6 costs 9,870 XP where the old curve asked 438) and lands fewer of
   its blows: n 2518 -> 2410, 49dbd79c -> 189fbb92, kills 184 -> 156. The slime hunt at the start-kit hero holds (n 4478, 1f6b022c, 687 kills).
   Proof it is ONLY the curve: --measure-draws on a copy of this tree with the base's src/core/xp.js, src/data/core-model.js,
   src/core/hunt/amount.js, src/core/bands.js and src/data/bands.js laid back reads 2518 / 49dbd79c again. */
/* RE-MEASURED lane/refhero-recut (2026-11-27, 12-targets 8.5 item 2): the Slime's row is the formula's on the clock's REF_HERO (gen-ground-stats
   --write: aim 14 -> 13, evasion 12 -> 11), so which blows land moved: n 4478 -> 4498, 1f6b022c -> 885aab90, kills 687 -> 692; the levelling run
   2410 -> 2427, 189fbb92 -> 9473b4b0. Proof it is ONLY that line: --measure-draws on a copy of this tree with the Slime's 14 / 12 put back reads
   4478 / 1f6b022c and 2410 / 189fbb92 again. */
/* RE-MEASURED lane/early-pace (2026-11-29, LEVEL_PACE.early): the combat skills follow the first Levels' ramp, paused at level 5
   (core-model.js LEVEL_HOURS firstS 36, pauseAt 5), so skill 5 -> 6 costs 288 table seconds where the formula asked 1,558 and the levelling
   hero (every combat skill at 5) reaches skill 6 inside its 30 minutes: n 2427 -> 2432, 9473b4b0 -> a070112b, kills 161 -> 162. The slime hunt
   at the start-kit hero holds (n 4498, 885aab90, 692 kills). Proof it is ONLY the curve: --measure-draws on a copy of this tree with the base's
   src/core/xp.js and src/data/core-model.js laid back reads 2427 / 9473b4b0 again (and the ramp at firstS 30 unpaused, whose skill 5 -> 6 was
   480 s, read 2427 too: the hero did not reach skill 6). */
/* RE-MEASURED one kind of hunt (2026-12-12, the person approved retiring the party/solo XP table): a lone hero off the Danger scale is paid
   without the old solo +15% (src/core/hunt/xp-share.js: PAY.partyPay for two or more, 1 alone), so the XP each kill writes moved while every draw,
   kill and item held: n 4498, 885aab90 -> aa228c9e, kills 692; the levelling run n 2492, 87c07eb2 -> 12cf552f, kills 177. Proof it is ONLY that
   line: --measure-draws on a copy of this tree with the old src/core/hunt/xp-share.js and src/data/party-class-xp.js laid back reads 885aab90 and
   87c07eb2 again. */
/* RE-MEASURED the new default fight styles (2026-12-22, the decision audit; rule-subjects.js ROLE_DEFAULTS): the tank's default style is
   Defensive (was Balanced), and both fights here are the tank on its default, so it deals 900 permille and takes 850: n 4498 -> 4412,
   aa228c9e -> fb733336, kills 692 -> 670, cores 68 -> 64; the levelling run n 2492 -> 2276, 12cf552f -> 2f2fef11, kills 177 -> 122. The
   carry, floor and none sinks still draw the same stream (the arm above). Proof it is ONLY the style: --measure-draws on a copy of this tree
   with the tank's stance put back to 'balanced' reads 4498 / aa228c9e / 692 and 2492 / 12cf552f again, as does the base 06765d2b7e. */
/* RE-MEASURED one pay rule (2026-12-24, src/data/ground-rates.js): the Cellar's kills an hour are measured, so the Slime's Sticky Core
   chance is 9% (was 8%): cores 64 -> 80; n 4412, fb733336 and 670 kills hold. Proof it is ONLY that row: --measure-draws with the 8% put
   back reads 64 again. */
/* RE-MEASURED the tutorial (2026-12-26): the Slime left the Cellar's formula and drops 1 to 3 gp again (was 1), so the same draws land elsewhere:
   cores 80 -> 54; n 4412, fb733336 and 670 kills hold. Proof it is ONLY that row: with `gp: [1, 1], formula: true` put back it reads 80 again. */
const PRE_CHANGE_DRAWS = { n: 4412, hash: 'fb733336', kills: 670,
  items: '{"sticky_core":54}' };   // re-measured lane S1 (instance engine; n = events); items lane/hunt-drops-2 (the junk cut took the slime's jelly and gel; the draws hold)
/* RE-MEASURED lane/newcomer-pace (2026-12-11, 12-targets section 30): core-model.js LEVEL_HOURS firstS 36 -> 20, so combat skills 5 to 9
   cost less and the levelling hero (every combat skill at 5) levels more inside its 30 minutes: n 2432 -> 2492, a070112b -> 87c07eb2, kills
   162 -> 177. The slime hunt at the start-kit hero holds. Proof it is ONLY the curve: --measure-draws on a copy of this tree (src/ and
   supabase/functions/) with the base's src/data/core-model.js laid back reads 2432 / a070112b again. */
/* AND A LEVELLING HERO (every combat skill at 5, 30 minutes): the DRAW STREAM is
   pinned (count + hash), the outcomes deliberately are not. Measured on both
   trees: the same 2,360 draws, but 131 -> 130 kills — the carry pays the XP the
   floor used to eat, a level arrives at a different swing, and the same number
   rolled against a different accuracy is a different hit. That is XP moving a
   level, never XP moving a draw. */
const PRE_CHANGE_DRAWS_L5 = { n: 2276, hash: '2f2fef11' };   // re-measured the tank's default style Defensive 2026-12-22 (was 2492, 12cf552f; above)   // re-measured one kind of hunt 2026-12-12 (was 87c07eb2; above)   // re-measured the newcomer's ramp 2026-12-11 (was 2432, a070112b; above)   // re-measured the first Levels' ramp 2026-11-29 (was 2427, 9473b4b0; above)   // re-measured the clock's REF_HERO 2026-11-27 (was 2410, 189fbb92), the skill clock 2026-11-23 (was 2518, 49dbd79c; above)   // re-measured the hunt report's blow readings 2026-11-22 (was fa2c33c2; above)   // re-measured the to-hit ratio 2026-11-20 (was 2374, a848df5e; above)   // re-measured XP a kill x0.88 2026-11-19 (was e8f2bfca; above)   // re-measured monsters a little harder 2026-11-19 (was 2108297a; above)   // re-measured solo +15% 2026-11-12 (was 935dd946; above)   // re-measured one difficulty 2026-11-10 (was a20e1e5f; above)   // re-measured the formula's Slime row 2026-11-07 (was 9aabde49; above)   // re-measured loot bands phase C (no rare_drop events from the Slime)   // re-measured v0.2.29 loot loop (+4 rare_drop events; minus them the old 2374 / 9aabde49)   // re-measured option B 2026-10-19 (anchor steps; draws unchanged)   // re-measured core rebuild 2026-10-19 (Melee/Defense at 5 on the uncapped curve)   // re-measured lane S1 on the instance engine (was 2840 / 7a2d23c4 on the single-foe span)

const JS_MUTANTS = [
  { name: 'floor before multiplier', arm: 'X1', file: 'src/core/progression.js',
    edits: [['  const raw = base * (1 + perk + combat);', '  const raw = Math.floor(base) * (1 + perk + combat);']] },
  { name: 'frac not carried', arm: 'X1', file: 'src/core/progression.js',
    edits: [['    state.xpFrac[skillId] = (total - whole * XP_FRAC_SCALE) / XP_FRAC_SCALE;', '    state.xpFrac[skillId] = 0;']] },
  { name: 'frac unclamped', arm: 'X5', file: 'src/core/progression.js',
    edits: [['  if (!Number.isFinite(n) || n <= 0) return 0;\n  return Math.min(XP_FRAC_SCALE - 1, Math.round(n * XP_FRAC_SCALE));',
      '  if (!Number.isFinite(n)) return 0;\n  return Math.round(n * XP_FRAC_SCALE);']] },
  { name: 'frac client-writable (residue)', arm: 'X5', file: 'src/session/residue.js',
    edits: [['  hudLayout: sanitizeHudLayout,', '  hudLayout: sanitizeHudLayout,\n  xpFrac: (v) => v,']] },
  { name: 'PACE.xp rescaled', arm: 'X7', file: 'src/core/pacing.js',
    edits: [['export const PACE = { xp: 0.39,', 'export const PACE = { xp: 0.34,']] },
  { name: 'Melee XP per HP rescaled', arm: 'X7', file: 'src/data/core-model.js',
    edits: [['  hitXpPerDamage: 1.5,', '  hitXpPerDamage: 1.4,']] },
  { name: 'tick chain drops the remainder', arm: 'X3', file: 'supabase/functions/hr-accrue/tick-shadow.js',
    edits: [['    char.xpFrac = Object.assign({}, char.xpFrac, d.xp_frac);\n', '']] },
];

const SQL_MUTANTS = [
  { name: 'frac client-writable (grant update to authenticated)', expect: /self-check \(b\)/,
    from: "comment on column public.player_skills.xp_frac is",
    to: "grant update (xp_frac) on public.player_skills to authenticated;\ncomment on column public.player_skills.xp_frac is" },
  { name: 'frac unclamped (range refusal gone)', expect: /self-check \(f\)/,
    from: "           or (p_delta->'xp_frac'->>k)::numeric < 0 or (p_delta->'xp_frac'->>k)::numeric >= 1 then",
    to: "           or false then" },
  /* Security 2026-10-08 #1: the upsert must OVERWRITE; an additive one mints. */
  { name: 'additive upsert (xp_frac accumulates)', expect: /self-check \(h\)/,
    from: "          do update set xp_frac = excluded.xp_frac;",
    to: "          do update set xp_frac = least(0.999999, player_skills.xp_frac + excluded.xp_frac);" },
  { name: 'the [0,1) CHECK gone', expect: /self-check \(a\)/,
    from: "      add constraint player_skills_xp_frac_range_ck check (xp_frac >= 0 and xp_frac < 1);",
    to: "      add constraint player_skills_xp_frac_range_ck check (xp_frac >= 0 and xp_frac < 900) not valid;" },
];

async function load(base) {
  const at = (p) => import(pathToFileURL(join(base, p)).href);
  const spawn = await at('src/core/hunt-spawn.js');
  const [prog, acc, cmb, sim, rng, env, shadow, contract, monsters, items, xp, core] = await Promise.all([
    at('src/core/progression.js'), at('supabase/functions/hr-accrue/accrual.js'),
    at('src/core/combat.js'), at('src/core/combat-sim.js'), at('src/core/rng.js'),
    at('supabase/functions/hr-accrue/envelope.js'), at('supabase/functions/hr-accrue/tick-shadow.js'),
    at('supabase/functions/hr-accrue/tick-contract.js'), at('src/data/monsters.js'), at('src/data/items.js'),
    at('src/core/xp.js'), at('src/data/core-model.js'),
  ]);
  const pacing = await at('src/core/pacing.js');
  const member = await at('src/core/member.js');
  const buffs = await at('src/core/buffs.js');
  const tick = await at('supabase/functions/hr-accrue/tick.js');
  const cat = await at('supabase/functions/hr-accrue/catalogue.js');
  plantEdgeFuelRuns(cat.FUEL_RUNS);
  /* THE HEARTH FIXTURE: a fuel run on Bones, its bag far past what an hour burns. */
  const hearthFixture = { activeId: 'fuel_bones', hp: 50, maxHp: 50, skills: { inner_flame: 5000000, defense: 200000 },
    inventory: { bones: 1000000 } };
  const { RESIDUE_FIELDS: residueFields } = await import(pathToFileURL(join(base, 'src', 'session', 'residue.js')).href + '?t=' + Date.now());
  return { prog, acc, member, cmb, sim, rng, env, shadow, contract, spawn, MONSTERS: monsters.MONSTERS, ITEMS: items.ITEMS,
    xp, core, pacing, buffs, tick, hearthFixture, residueFields, FUEL_RUNS: cat.FUEL_RUNS };
}

async function mutantBase(m) {
  const base = await mkdtemp(join(tmpdir(), 'hr-xpfrac-'));
  await cp(join(ROOT, 'supabase', 'functions', 'hr-accrue'), join(base, 'supabase', 'functions', 'hr-accrue'), { recursive: true });
  await cp(join(ROOT, 'src'), join(base, 'src'), { recursive: true });
  const path = join(base, m.file);
  let src = (await readFile(path, 'utf8')).replace(/\r\n/g, '\n');
  for (const [from, to] of m.edits) {
    if (src.split(from).length !== 2) {
      console.error(`--mutate ${m.name}: marker not exactly once in ${m.file} — "${from.slice(0, 80)}"`);
      process.exit(2);
    }
    src = src.replace(from, () => to);
  }
  await writeFile(path, src, 'utf8');
  return base;
}

// ── FIXTURES ────────────────────────────────────────────────────────────────
const SCALE = 1000000;
const FROM = Date.UTC(2026, 2, 15, 0, 0, 0);
const SEED = 0x5eed1234;
const UID = '00000000-0000-4000-8000-0000000f7ac1';
const F0 = { melee: 0.7, ranged: 0.3, defense: 0.123456, magic: 0.999999 };
const BOOST = Object.freeze([{ type: 'combat_xp', magnitude: 2,
  from: new Date(FROM - 1000).toISOString(), until: new Date(FROM + 48 * 3600000).toISOString() }]);

function maxed(L) {
  return { melee: L.xp.skillXpForLevel('melee', 99), defense: L.xp.skillXpForLevel('defense', 99) };
}

/* The accrue-path input for a combat span — the shape engineInputsFromEnvelope
   produces, with the catalogues every call site names. */
function combatInput(L, { fromMs, toMs, skills, xpFrac, perks, seed, monster }) {
  return {
    userId: UID, slot: 0, nowMs: toMs, accruedToMs: fromMs, activeSinceMs: FROM,
    activeKind: 'combat', activeId: monster || 'slime', capMs: 12 * 3600000, seed: seed ?? SEED,
    hp: 990, gold: 0, skills: { ...skills }, xpFrac: xpFrac === null ? null : { ...xpFrac },
    equipment: {}, inventory: {}, perks: perks || null,
    items: L.ITEMS, monsters: L.MONSTERS,
  };
}

/* The ATTENDED context: the pieces computeAccrual derives for a bare character,
   built here from the same exported core functions, so the attended column is
   an independent second construction of the same fight. */
function attendedCtx(L, { skills, perks, boost, rng, xpState, onGrant }) {
  const { cmb, member, MONSTERS, ITEMS } = L;
  const eq = cmb.equipmentStats({}, ITEMS, {});
  const setBonus = cmb.armorSetBonus({}, ITEMS);
  const profile = member.deriveProfile(eq.weaponType);
  const bonus = member.bonusFor(perks || null, boost ? { buffs: L.buffs.buffQueueFromServer(boost, FROM) } : null);
  return {
    tickMs: 2000,
    ctx: {
      away: true, monsters: MONSTERS, items: ITEMS, bonus, rng,
      playerRolls: (m) => cmb.playerCombatRolls(m, { eq, equipment: {}, items: ITEMS, skills: xpState.skills, bonus, setBonus, profile, charms: undefined, trophies: undefined, monsterId: 'slime' }),
      weakness: (m, id) => cmb.weaknessInfo(m, eq, undefined, undefined, id),
      botd: { killBonuses: () => ({ xpMult: 1, dropMult: 1, goldMult: 1 }) },
      fx: {
        addXp(skill, amt) {
          const r = L.prog.grantXp(xpState, skill, amt, { bonus, authored: false });
          if (onGrant) onGrant(skill, amt, r);
        },
        addLevelXp() {},
        addItem() {}, mark() {},
      },
    },
  };
}

function units(v) { return Math.round(Number(v) * SCALE); }
/* THE COLUMN'S ROUND TRIP, done the way Postgres does it: the delta's JSON TEXT
   is parsed as an exact decimal, `trunc(.., 6)` cuts it, and hr_state_of emits
   that decimal back as a JSON number. Done on the STRING, never by multiplying
   the binary double (which is not what numeric does and loses units). */
function trunc6(v) {
  const s = JSON.stringify(v);
  const m = /^(-?\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) throw new Error(`a remainder serialised as ${s} — not a plain decimal numeric would parse the same way`);
  return Number(`${m[1]}.${(m[2] || '0').slice(0, 6)}`);
}

// ── THE ARMS ────────────────────────────────────────────────────────────────
async function runArms(L) {
  const fails = [];
  const ok = (arm, c, msg) => { if (!c) fails.push(`${arm}: ${msg}`); };

  // X1 ─ batching cannot move a unit.
  {
    const r = L.rng.createRng(0xf7ac);
    const perkB = (k) => (k === 'combatXP' ? 0.02 : k === 'allXP' ? 0.05 : 0);
    const grants = [];
    for (let i = 0; i < 4000; i++) {
      const skill = ['melee', 'defense', 'mining'][r.int(0, 2)];
      grants.push({ skill, amt: r.int(1, 40) * (0.25 + r.next()) });
    }
    /* THE INDEPENDENT EXPECTATION: integer units, summed with BigInt, one floor.
       pacedXp and the additive perk block are the only inputs; nothing of
       grantXp's carry is reused. */
    const sumU = {};
    for (const g of grants) {
      const mult = 1 + perkB('allXP') + (L.prog.COMBAT_XP_SKILLS.includes(g.skill) ? perkB('combatXP') : 0);
      const raw = L.pacing.pacedXp(g.skill, g.amt) * mult;
      sumU[g.skill] = (sumU[g.skill] || 0n) + BigInt(Math.round(raw * SCALE));
    }
    const f0 = { melee: 0.5, defense: 0.999999 };
    const expect = {};
    for (const k of Object.keys(sumU)) {
      const tot = BigInt(units(f0[k] || 0)) + sumU[k];
      expect[k] = Number(tot / BigInt(SCALE));
      expect[`${k}.frac`] = Number(tot % BigInt(SCALE));
    }
    const ctx = { bonus: perkB };
    // per grant
    const a = { skills: {}, xpFrac: { ...f0 } };
    for (const g of grants) L.prog.grantXp(a, g.skill, g.amt, ctx);
    // batched, the remainder round-tripped through the projection between chunks
    let b = { skills: {}, xpFrac: L.prog.normaliseXpFrac(JSON.parse(JSON.stringify(f0))) };
    let i = 0; let chunk = 1;
    const credited = {};
    while (i < grants.length) {
      for (const g of grants.slice(i, i + chunk)) L.prog.grantXp(b, g.skill, g.amt, ctx);
      i += chunk; chunk = (chunk * 7) % 97 + 1;
      for (const k of Object.keys(b.skills)) credited[k] = (credited[k] || 0) + b.skills[k];
      const wire = JSON.parse(JSON.stringify(Object.fromEntries(
        Object.entries(b.xpFrac).map(([k, v]) => {
          /* THE COLUMN'S trunc MUST BE A NO-OP on what the engine emits, or the
             row would silently lose units the engine carried. */
          ok('X1', trunc6(v) === v, `${k}: the engine emitted a remainder ${JSON.stringify(v)} with more than 6 places`);
          return [k, trunc6(v)];
        }))));
      b = { skills: {}, xpFrac: L.prog.normaliseXpFrac(wire) };
    }
    for (const k of Object.keys(sumU)) {
      ok('X1', a.skills[k] === expect[k],
        `${k}: per-grant credit ${a.skills[k]} != floor(remainder0 + sum) ${expect[k]} — a unit was lost or minted`);
      ok('X1', credited[k] === expect[k],
        `${k}: batched credit ${credited[k]} != ${expect[k]} — the projection round trip moved a unit`);
      ok('X1', units(a.xpFrac[k]) === expect[`${k}.frac`],
        `${k}: carried remainder ${units(a.xpFrac[k])} units != ${expect[`${k}.frac`]}`);
      ok('X1', units(b.xpFrac[k] || 0) === expect[`${k}.frac`],
        `${k}: batched remainder ${units(b.xpFrac[k] || 0)} units != ${expect[`${k}.frac`]}`);
    }
  }

  // X2 ─ +2% pays on the weakest monster, over 100 kills.
  {
    const m = L.MONSTERS.slime;
    ok('X2', m && m.hp === 8, `the slime is not the 8-HP monster this arm is about (${m && m.hp})`);
    const run = (boost) => {
      const skills = maxed(L);
      const h = slimeHunt(L, { skills, boost, spanMs: 3600000 });
      const gained = {};
      for (const k of Object.keys(h.xs.skills)) gained[k] = h.xs.skills[k] - (skills[k] || 0);
      return { kills: h.kills, gained };
    };
    const bare = run(null);
    const rung2 = run(BOOST);
    ok('X2', bare.kills >= 100 && rung2.kills === bare.kills, `the fixtures ran ${bare.kills}/${rung2.kills} kills (want the same 100+)`);
    let tested = 0;
    for (const k of Object.keys(bare.gained)) {
      const need = Math.floor(0.02 * bare.gained[k]);
      if (need > 0) tested++;
      ok('X2', rung2.gained[k] - bare.gained[k] >= need,
        `${k}: +2% paid ${rung2.gained[k] - bare.gained[k]} extra over ${bare.kills} slime kills (bare ${bare.gained[k]}), `
        + `under floor(2%) = ${need} — the multiplier is being floored away per grant`);
    }
    ok('X2', tested >= 2, `only ${tested} skill(s) earned 50+ XP over ${bare.kills} kills — the bound tests nothing`);
  }

  // X3 ─ AWAY-1 parity, XP and remainder: one span == world tick == chained accrue.
  //      On the HEARTH's fuel run since the one-town-work cut (the gather pointer since lane C2, the closed
  //      rebuild): a fight is a hunt session, and its split-settle parity — skills and xp_frac included — is
  //      tests/hunt-sessions-settle.mjs TICK-1 against the real hr_hunt_apply.
  {
    const SPAN = 3600000;
    const g = L.hearthFixture;
    const F0G = { [Object.keys(g.skills).find((k) => k !== 'defense')]: 0.7, defense: 0.3 };
    const hearthInput = ({ fromMs, toMs, xpFrac, seed }) => ({
      userId: UID, slot: 0, nowMs: toMs, accruedToMs: fromMs, activeSinceMs: FROM,
      activeKind: 'artisan', activeId: g.activeId, capMs: 12 * 3600000, seed: seed ?? SEED,
      hp: g.hp, maxHp: g.maxHp, gold: 0, skills: { ...g.skills }, xpFrac: xpFrac === null ? null : { ...xpFrac },
      equipment: {}, inventory: { ...g.inventory }, perks: null,
      items: L.ITEMS, monsters: L.MONSTERS, recipes: L.FUEL_RUNS,
    });
    const away = L.acc.computeAccrual(hearthInput({ fromMs: FROM, toMs: FROM + SPAN, xpFrac: F0G }));
    ok('X3', away.accrued === true && away.delta && away.delta.xp, `the Hearth span did not pay (${away.reason})`);
    const awayXp = (away.delta && away.delta.xp) || {};

    // WORLD TICK, the same span: one window through shadowTick, seed pinned to the span's.
    const cats = { items: L.ITEMS, monsters: L.MONSTERS, recipes: L.FUEL_RUNS };
    const char = L.shadow.hydrate({ ...hearthInput({ fromMs: FROM, toMs: FROM + SPAN, xpFrac: F0G }),
      items: undefined, monsters: undefined, recipes: undefined });
    char.xpFrac = { ...F0G };
    const tick1 = L.shadow.shadowTick(char, FROM, FROM + SPAN, cats, { seedOf: () => SEED });
    ok('X3', tick1.accrued === true, `the world-tick window did not accrue (${tick1.reason})`);
    const folded = tick1.delta || {};   // one window, one engine call: nothing to fold
    ok('X3', JSON.stringify(sortKeys(folded.xp || {})) === JSON.stringify(sortKeys(awayXp)),
      `WORLD TICK XP ${JSON.stringify(sortKeys(folded.xp || {}))} != AWAY ${JSON.stringify(sortKeys(awayXp))}`);
    ok('X3', JSON.stringify(sortKeys(folded.xp_frac || {})) === JSON.stringify(sortKeys((away.delta && away.delta.xp_frac) || {})),
      `WORLD TICK xp_frac ${JSON.stringify(folded.xp_frac)} != AWAY ${JSON.stringify(away.delta && away.delta.xp_frac)}`);

    // THE CHAIN: ten windows. The world tick carries the remainder in memory
    // (advance); the accrue path carries it through hr_apply + hr_state_of,
    // simulated with the column's own arithmetic (trunc to 6 places, numeric ->
    // JSON number). Same windows, same per-window seeds: identical throughout.
    const W = 10; const step = SPAN / W;
    const tc = L.shadow.hydrate({ ...hearthInput({ fromMs: FROM, toMs: FROM + step, xpFrac: F0G }),
      items: undefined, monsters: undefined, recipes: undefined });
    tc.xpFrac = { ...F0G };
    const db = { skills: { ...g.skills }, frac: { ...F0G }, inventory: { ...g.inventory } };
    const tickDeltas = [];
    let mark = FROM;
    for (let w = 0; w < W; w++) {
      const to = FROM + (w + 1) * step;
      const seed = L.shadow.seedFor(UID, 0, mark);
      const t = L.shadow.shadowTick(tc, mark, to, cats, { seedOf: () => seed });
      // the accrue path, re-hydrated from the "row" every window
      const env = { state: { accrued_to: new Date(mark).toISOString(), active_since: new Date(FROM).toISOString(),
        active_kind: 'artisan', active_id: g.activeId, hp: g.hp, max_hp: g.maxHp, gold: 0 },
        inventory: db.inventory,
        skills: Object.fromEntries(Object.keys(db.skills).map((k) => [k, { xp: db.skills[k], level: 1, frac: db.frac[k] || 0 }])) };
      const a = L.acc.computeAccrual({ userId: UID, slot: 0, nowMs: to, capMs: 12 * 3600000, seed, perks: null,
        items: L.ITEMS, monsters: L.MONSTERS, recipes: L.FUEL_RUNS, ...L.env.engineInputsFromEnvelope(env, to),
        accruedToMs: mark, activeSinceMs: FROM });
      ok('X3', t.accrued === true && a.accrued === true, `window ${w}: tick ${t.reason} / accrue ${a.reason}`);
      if (!t.accrued || !a.accrued) break;
      ok('X3', JSON.stringify(sortKeys(t.delta.xp || {})) === JSON.stringify(sortKeys(a.delta.xp || {})),
        `window ${w}: WORLD TICK xp ${JSON.stringify(t.delta.xp)} != ACCRUE ${JSON.stringify(a.delta.xp)}`);
      ok('X3', JSON.stringify(sortKeys(t.delta.xp_frac || {})) === JSON.stringify(sortKeys(a.delta.xp_frac || {})),
        `window ${w}: WORLD TICK xp_frac ${JSON.stringify(t.delta.xp_frac)} != ACCRUE ${JSON.stringify(a.delta.xp_frac)} `
        + '— the remainder diverged across the seam');
      tickDeltas.push(t.delta);
      L.shadow.advance(tc, t);
      // hr_apply, for the keys this arm reads
      for (const k of Object.keys(a.delta.xp || {})) db.skills[k] = (db.skills[k] || 0) + a.delta.xp[k];
      for (const k of Object.keys(a.delta.items || {})) db.inventory[k] = (db.inventory[k] || 0) + a.delta.items[k];
      for (const k of Object.keys(a.delta.xp_frac || {})) db.frac[k] = Number(JSON.parse(JSON.stringify(trunc6(a.delta.xp_frac[k]))));
      mark = Date.parse(t.delta.accrued_to);
    }
    /* each skill's LAST remainder across the windows (a window carries only the skills it moved) */
    const fold = { xp_frac: Object.assign({}, ...tickDeltas.map((d) => d.xp_frac || {})) };
    ok('X3', tickDeltas.some((d) => d.xp_frac), 'CONTROL: no window moved a remainder — the chain arm proves nothing');
    for (const k of Object.keys(F0G)) {
      const last = (fold.xp_frac && k in fold.xp_frac) ? fold.xp_frac[k] : F0G[k];
      ok('X3', units(last) === units(db.frac[k]) && units(tc.xpFrac[k]) === units(db.frac[k]),
        `${k}: the folded tick remainder ${last} / carried ${tc.xpFrac[k]} != the accrue row's ${db.frac[k]}`);
    }
  }

  // X4 ─ draws are unchanged.
  {
    const d1 = drawDigest(L, 'carry');
    const d2 = drawDigest(L, 'floor');
    const d3 = drawDigest(L, 'none');
    ok('X4', d1.hash === d2.hash && d1.hash === d3.hash && d1.n === d2.n && d1.n === d3.n,
      `the draw sequence depends on the XP sink: carry ${d1.n}/${d1.hash}, floor ${d2.n}/${d2.hash}, none ${d3.n}/${d3.hash}`);
    ok('X4', d1.n === PRE_CHANGE_DRAWS.n && d1.hash === PRE_CHANGE_DRAWS.hash
      && d1.kills === PRE_CHANGE_DRAWS.kills && d1.items === PRE_CHANGE_DRAWS.items,
      `the seeded fight drew ${d1.n} numbers (${d1.hash}), ${d1.kills} kills, items ${d1.items}; the pre-change engine `
      + `drew ${PRE_CHANGE_DRAWS.n} (${PRE_CHANGE_DRAWS.hash}), ${PRE_CHANGE_DRAWS.kills} kills, items ${PRE_CHANGE_DRAWS.items}`);
    const d5 = drawDigest(L, 'carry', 5);
    ok('X4', d5.n === PRE_CHANGE_DRAWS_L5.n && d5.hash === PRE_CHANGE_DRAWS_L5.hash,
      `a levelling hero's fight drew ${d5.n} numbers (${d5.hash}); the pre-change engine drew `
      + `${PRE_CHANGE_DRAWS_L5.n} (${PRE_CHANGE_DRAWS_L5.hash}) — the carry consumed or skipped a draw`);
  }

  // X5 ─ clamped and server-only.
  {
    const n = L.prog.normaliseXpFrac({ mining: 900, melee: 1, defense: -3, magic: 'x', ranged: 0.25 });
    for (const k of Object.keys(n)) ok('X5', n[k] >= 0 && n[k] < 1, `normaliseXpFrac let ${k} = ${n[k]} through`);
    const s = { skills: {}, xpFrac: { mining: 900 } };
    const g = L.prog.grantXp(s, 'mining', 1, {});
    ok('X5', g.gain <= 1 && s.xpFrac.mining >= 0 && s.xpFrac.mining < 1,
      `a projected remainder of 900 paid ${g.gain} on a 0.39 XP grant (carry ${s.xpFrac.mining}) — an unclamped remainder mints`);
    const e1 = L.env.engineInputsFromEnvelope({ state: { xp_frac: { mining: 0.5 } }, xpFrac: { mining: 0.5 },
      skills: { mining: { xp: 5, level: 1 } } }, FROM);
    ok('X5', e1.xpFrac === null, `the engine took a remainder from somewhere other than skills.<id>.frac: ${JSON.stringify(e1.xpFrac)}`);
    const e2 = L.env.engineInputsFromEnvelope({ state: {}, skills: { mining: { xp: 5, level: 1, frac: 0.25 } } }, FROM);
    ok('X5', e2.xpFrac && e2.xpFrac.mining === 0.25, `the projected frac did not reach the engine: ${JSON.stringify(e2.xpFrac)}`);
    const fields = Array.isArray(L.residueFields) ? L.residueFields : [];
    ok('X5', fields.length > 0, 'could not read RESIDUE_FIELDS — the residue arm asserts nothing');
    ok('X5', !fields.some((f) => /frac/i.test(f) || f === 'skills'),
      `the client residue carries ${fields.filter((f) => /frac/i.test(f) || f === 'skills')} — the remainder must be server-only`);
  }
  // X7 ─ THE CARRY'S ARITHMETIC on the core rebuild's constants.
  {
    const P = L.pacing.PACE;
    // (1) the constants the carry is measured on
    ok('X7', L.core.COMBAT_XP.hitXpPerDamage === 1.5 && P.xp === 0.39,
      `(1) Melee/Ranged XP per HP ${L.core.COMBAT_XP.hitXpPerDamage} (CORE_NUMBERS: 1.5), PACE.xp ${P.xp} (0.39)`);
    ok('X7', L.pacing.pacedXp('melee', 1.5) === 1.5 && L.pacing.pacedXp('mining', 1) === 0.39,
      '(1) the combat skills must be exempt from the pacing dial (the curve was fitted to the XP as paid), gathering paced');
    // (3) 100 x 1.33 paced Mining XP, carried: 100 x 0.5187 = 51.87
    const s3 = { skills: {}, xpFrac: {} };
    for (let i = 0; i < 100; i++) L.prog.grantXp(s3, 'mining', 1.33, {});
    ok('X7', s3.skills.mining === 51 && units(s3.xpFrac.mining) === 870000,
      `(3) 100 x grantXp('mining', 1.33) credited ${s3.skills.mining} carry ${s3.xpFrac.mining} (want 51 / 0.87)`);
    // (4) 100 grants of 10.6 Melee at +2%: 1081 carried; the per-grant floor paid 1000
    const plus2 = (k) => (k === 'combatXP' ? 0.02 : 0);
    const s4 = { skills: {}, xpFrac: {} };
    const s4old = { skills: {} };
    for (let i = 0; i < 100; i++) {
      L.prog.grantXp(s4, 'melee', 10.6, { bonus: plus2, authored: true });
      L.prog.grantXp(s4old, 'melee', 10.6, { bonus: plus2, authored: true });
    }
    ok('X7', s4.skills.melee === 1081 && s4old.skills.melee === 1000,
      `(4) 100 x 10.6 at +2% credited ${s4.skills.melee} carried (want 1081) and ${s4old.skills.melee} floored (want 1000)`);
    // (5) 1 x N == N x 1 to the unit (the authored path, so the sum is exact)
    const one = { skills: {}, xpFrac: {} };
    L.prog.grantXp(one, 'melee', 10.6 * 100, { bonus: plus2, authored: true });
    ok('X7', one.skills.melee === s4.skills.melee && units(one.xpFrac.melee) === units(s4.xpFrac.melee),
      `(5) one grant of 1060 credited ${one.skills.melee} (${one.xpFrac.melee}), 100 of 10.6 credited `
      + `${s4.skills.melee} (${s4.xpFrac.melee}) — batching moved a unit`);
  }
  // X9 ─ RETIRED with the world-tick S4 fold (the gather channel's ledger fold, the one-town-work cut).
  return fails;
}

function sortKeys(m) { const o = {}; for (const k of Object.keys(m).sort()) o[k] = m[k]; return o; }

/* The seeded draw log of a maxed hitter's 30-minute slime fight, under a chosen
   XP sink. FNV-1a over every drawn double's bits, plus the kill count and the
   items rolled — the hit and drop sequences. */
/* ONE HERO ON A SLIME POCKET, the ONE engine (src/core/combat-sim.js
   simulateHuntInstance, loaded from the tree under test), the fx sink the
   attended context builds. `sink`: 'carry' (grantXp), 'floor' or 'none'. */
function slimeHunt(L, { skills, boost, sink, spanMs }) {
  const xs = { skills: { ...skills }, xpFrac: {} };
  const { ctx } = attendedCtx(L, { skills, boost, rng: null, xpState: xs });
  if (sink && sink !== 'carry') {
    ctx.fx.addXp = sink === 'none' ? () => {} : (sk, amt) => { xs.skills[sk] = (xs.skills[sk] || 0) + Math.floor(Number(amt) || 0); };
  }
  const items = {};
  ctx.fx.addItem = (id, q) => { items[id] = (items[id] || 0) + q; };
  const slime = L.MONSTERS.slime;
  const state = { skills: xs.skills, levelXp: 0, playerHp: 990, playerMaxHp: 990, playerMaxMana: 100, regenPm: 1000, stats: {}, gold: 0 };
  /* the tank (the shield's key since Tyler 2026-10-23; a sword alone plays Melee damage): the fight X4 pinned */
  const hero = L.spawn.heroSetup({ weaponType: 'shield', options: {}, bar: [], partyRoles: [] });
  const member = { key: 'x', seat: 0, unitId: null, hs: huntSessionFor({ fromMs: FROM, onEmpty: 'end' }), state, fx: ctx.fx,
    family: 'sword', armoured: true, shield: false, bonus: ctx.bonus, weakness: (m) => ctx.weakness(m),
    snapshot: () => { const rr = ctx.playerRolls(slime); return { acc: Math.round(rr.accuracy * 1000), maxHit: Math.max(1, rr.maxHit), def: 99 }; },
    hero: { role: hero.role, settings: hero.settings, slots: hero.slots.filter((r) => r.slot.action.type !== 'ability'),
      actionSet: 'hunt', range: hero.range, ammo: null } };
  const sim = L.sim.simulateHuntInstance({ world: null, nextSwingAtMs: FROM, members: [member] }, {
    toMs: FROM + spanMs, tickMs: 2000, seed: seederFor(secretOf(SEED), FIXTURE_INSTANCE),
    ground: fixtureGround(['slime'], {}), grid: FIXTURE_GRID, monsters: L.MONSTERS });
  return { xs, items, sim, kills: sim.members.x.kills };
}

/* X4's digest: the whole fight (every step and event), FNV-1a, and its size. */
function drawDigest(L, sink, level) {
  const skills = level ? Object.fromEntries(Object.keys(maxed(L)).map((k) => [k, L.xp.skillXpForLevel(k, level)])) : maxed(L);
  const run = slimeHunt(L, { skills, sink, spanMs: 1800000 });
  const text = JSON.stringify([run.sim.track, run.sim.events]);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return { n: run.sim.events.length, hash: h.toString(16), kills: run.kills, items: JSON.stringify(sortKeys(run.items)) };
}

/* X6 — A SECOND APPLY IS A NO-OP. The chain is replayed UP TO this file (its own
   §4 self-check runs inside it; a later file — the core rebuild's skill list —
   changes what the self-check's probe can name), then the file is executed AGAIN: both patched
   bodies must be byte-identical, the column and its single CHECK unchanged. A
   double-patch would install the xp_frac block twice — a silent corruption of
   the one function every settle passes through. */
async function secondApply() {
  const fails = [];
  const { bootReplay } = await import('./schema-replay.mjs');
  const { db, failures } = await bootReplay({ upTo: OWN_SQL });
  if (failures && failures.length) {
    return [`X6: the chain does not replay: ${failures.map((f) => `${f.file}: ${String(f.error).split('\n')[0]}`).join('; ')}`];
  }
  const snap = async () => (await db.query(`select
      md5(pg_get_functiondef('public.hr_apply(uuid,int,bigint,uuid,jsonb)'::regprocedure)) a,
      md5(pg_get_functiondef('public.hr_state_of(uuid,int)'::regprocedure)) s,
      (select count(*) from pg_constraint where conrelid = 'public.player_skills'::regclass
         and contype = 'c' and pg_get_constraintdef(oid) like '%xp_frac%')::int c,
      (select string_agg(column_name || ':' || data_type || ':' || is_nullable || ':' || coalesce(column_default, ''), ',')
         from information_schema.columns where table_schema = 'public' and table_name = 'player_skills'
          and column_name = 'xp_frac') col`)).rows[0];
  const before = await snap();
  const sql = (await readFile(join(ROOT, 'supabase', 'migrations', OWN_SQL), 'utf8')).replace(/\r\n/g, '\n');
  try { await db.exec(sql); } catch (e) { fails.push(`X6: a second apply RAISED: ${String(e.message).split('\n')[0]}`); }
  const after = await snap();
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    fails.push(`X6: a second apply changed the schema: ${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
  }
  if (before.c !== 1 || !before.col) fails.push(`X6: expected one xp_frac CHECK and the column, saw ${JSON.stringify(before)}`);
  try { await db.close(); } catch { /* the replay owns its lifetime */ }
  return fails;
}

async function sqlMutants() {
  const { bootReplay, LAST_PATCHED } = await import('./schema-replay.mjs');
  let escaped = 0;
  for (const m of SQL_MUTANTS) {
    let verdict = 'APPLIED';
    try {
      const { failures } = await bootReplay({ patches: new Map([[OWN_SQL, [[m.from, m.to]]]]), upTo: LAST_PATCHED, tolerant: true });
      const f = (failures || []).find((x) => x.file === OWN_SQL);
      if (f) verdict = f.error;
    } catch (e) {
      if (e && e.harness) { console.error(`  harness — ${m.name}: ${String(e.message).split('\n')[0]}`); process.exit(2); }
      verdict = String((e && e.message) || e);
    }
    const caught = verdict !== 'APPLIED' && m.expect.test(verdict);
    console.log(`  ${caught ? 'caught ' : 'ESCAPED'}  SQL ${m.name}${caught ? '' : ` (${verdict.split('\n')[0].slice(0, 160)})`}`);
    if (!caught) escaped++;
  }
  return escaped;
}

async function main() {
  if (process.argv.includes('--measure-draws')) {
    /* The one-off measurement that pinned PRE_CHANGE_DRAWS: point it at a tree. */
    const at = process.argv[process.argv.indexOf('--measure-draws') + 1];
    const lv = Number(process.argv[process.argv.indexOf('--measure-draws') + 2]) || 0;
    console.log(JSON.stringify(drawDigest(await load(at), 'carry', lv)));
    process.exit(0);
  }
  if (!MUTATE) {
    const fails = await runArms(await load(ROOT));
    fails.push(...await secondApply());
    for (const f of fails) console.log(`  ✗ ${f}`);
    console.log(fails.length ? `xp-frac-carry: RED (${fails.length})`
      : 'xp-frac-carry: green — batching moves no unit, +2% pays on the slime, attended == away == world tick '
        + 'in XP and remainder, the draws are unchanged, the remainder is clamped and server-only');
    process.exit(fails.length ? 1 : 0);
  }
  console.log('xp-frac-carry --mutate');
  let escaped = 0;
  const clean = await runArms(await load(ROOT));
  if (clean.length) { console.error(`  the unmutated tree is RED (${clean[0]}) — a mutant run proves nothing`); process.exit(1); }
  for (const m of JS_MUTANTS) {
    const fails = await runArms(await load(await mutantBase(m)));
    const caught = fails.some((f) => f.startsWith(`${m.arm}:`));
    console.log(`  ${caught ? 'caught ' : 'ESCAPED'}  JS  ${m.name} -> ${m.arm}${caught ? `   ${fails.find((f) => f.startsWith(m.arm)).slice(0, 160)}` : ' stayed green'}`);
    if (!caught) escaped++;
  }
  escaped += await sqlMutants();
  console.log(escaped ? `--mutate: ${escaped} mutant(s) ESCAPED` : '--mutate: every mutant caught');
  process.exit(escaped ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });
