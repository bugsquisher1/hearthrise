#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-danger.mjs — GENERATE THE SERVER'S DANGER-SCALE CATALOGUE (lane/v1-climb wave 1; 02 package 3, 04 sections 5 and 7).
//
// src/data/danger.js is the one source of the scale's numbers (DANGER, CLIMB, RISKS, PAY, DANGER_GROUNDS) and core-model.js
// LEVEL_HOURS the one source of the hours a Level takes (a formula with three whole levers, lane/formula-overhaul 2026-11-22). The engine reads the data (src/core/hunt/danger.js); the server reads
// these tables when it freezes a hunt's stance and start step (1056-danger-scale.sql hr_danger_freeze) and when it bounds a window
// played on the scale (hr_danger_bound). This writes them whole, with the SQL twins of the two pay functions and a self-check.
//   hr_danger_rules     one row: step_max, pull_max, respawn_ms, start_margin, climb_max, clean_run, regroup_ms (hunt-tuning.js: every
//                       cleared pull rests at least this long, so a window's climb is bounded by its time), the pay levers (ppm), the hours levers,
//                       default_risk (DEFAULT_RISK: the stance a hunt on the scale plays when its plan names none; 1057-danger-falls.sql)
//   hr_danger_stances   per stance: rank (0 the safest), fall_pm, clean_pm, after_death (the stance a death settles to, never bolder), break_off
//                       (a fight ends before a death: RISKS breakOff, read by 1117-boss-room-risk.sql; only a stance that does not can kill)
//   hr_danger_grounds   per ground the scale opens on: ref_step, floor_step (its band's floor: where a hunt opens for a hero who never
//                       held a step there, 12-targets 3.1 and C-8, read by 1105-first-hunt-floor.sql's hr_danger_freeze),
//                       share_pm_max (the most of a row's health one monster carries at any step),
//                       coin_pm_max (the most of a row's coin one kill pays: that share x PAY.coinPm x the depth ratio at the gap ceiling, at danger.js COIN_STEP, the wage's coin ratio an hour)
//   hr_danger_hours_for(level)     danger.js hoursForLevel
//   hr_danger_level_xp_max(level)  ceil(danger.js levelShareXp at the gap ceiling): the most one kill alone pays a hero of that Level
//
// THE FORWARD-FILE RULE: an applied file is history and is never regenerated in place; new rows are a new sequence file (OUT_NAME).
//
//   node tools/gen-danger.mjs            write OUT_NAME
//   node tools/gen-danger.mjs --check    exit 1 if OUT_NAME is not what it would write
//   node tools/gen-danger.mjs --selftest every refusal bites
//
// REFUSES (throws, nothing written): a stance list not ordered safest first with each death settling to the same or a safer stance and
// fall_pm < clean_pm; a last line (lastPm) anywhere but under the fall line of a stance that fights past it; a party pay (PAY.partyPay) outside 1 to under 2; a default stance that is no stance; a ground row that is no open hunting ground (its hunt id = its ground id; not the Tower, a yard, a hall or a call);
// a reference step outside 0..stepMax; a non-whole pay step in ppm; an hours lever that is not a positive whole number; a formulaStep (where a
// formula ground's reference monsters stand, danger.js formulaStepOf) off the scale.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-8, step "Danger scale — the server freezes the stance and bounds the climb, both paths (7 mutants)"):
//  THE DANGER SCALE IS THE SERVER'S (1056-danger-scale.sql, lane/v1-climb wave 1): the plan's stance frozen with its start a margin under the
//  lowest step the party last held, browser closed and hunt viewed storing one world and paying one Level XP (the share of each hero's own
//  Level, never the row's), the section and the end stamp the server's. The catalogue is GENERATED (tools/gen-danger.mjs --check holds it
//  to src/data/danger.js, --selftest proves each refusal). --mutate (7): the margin, the overlay, the climb bound, the end stamp, the section,
//  the party's lowest held step, a stance with none.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { sourceQuery } from './lib/version-stamp.mjs';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 1055 made the tables (applied or staged, it is history now); lane/r10-more-grounds's grounds and bands were 1061
   (applied history); lane/levers-1208's Mill Cellar kill rate and coin level were 1189 (applied history); lane/newcomer-pace's
   Levels 1-9 hours (core-model.js LEVEL_HOURS.firstS 36 -> 20) were 1209 (staged history); lane/pay-bands-v039's coin levels (seven grounds'
   coinPm, the EL-PAY re-cut on personal loot with the way, 12-targets 34) are this forward file */
/* 1226-wickstead-from-ten-danger-catalogue (claude/project-thread-2wizpg, 2026-12-12, v0.3.10): 1217 is APPLIED (v0.3.9); Wickstead from Level 10. */
/* 1226-wickstead-from-ten-danger-catalogue is APPLIED history; 1251-new-grounds-danger-catalogue (lane/v0312-grounds, 2026-12-14): Hask's Ford re-cut 40-52 and the staged rows
   of Bellstone Cut, Hobb's Fell and the Saltings (re-derived on v0.3.11 from claude/project-thread-iyvgdp's 1244). */
/* 1280-two-grounds-danger-catalogue is APPLIED history; 1296-six-grounds-danger-catalogue (v0.3.20, 2026-12-17): the Tanyards, the Lime Kilns, Sallow Moss, the Cobalt Delvings, the Charwood and Gallowgate open. */
/* 1296-six-grounds-danger-catalogue is APPLIED history (v0.3.20); 1333-bellstone-danger-catalogue (lane/levels-19-31, 2026-12-17, v0.3.21): Bellstone Cut opens. */
/* 1333-bellstone-danger-catalogue is APPLIED history (v0.3.21); 1353-quick-cellar-danger-catalogue (lane/cellar-pace, 2026-12-19): the Mill Cellar's kill rate 250 -> 120. */
/* 1431-junk-cut-danger-catalogue (lane/hunt-drops-2, 2026-12-20): 1353 is APPLIED (v0.3.28); the kill bounds without the cut junk drops. */
/* 1602-wickstead-pay-danger-catalogue (claude/project-thread-fshsik, 2026-12-22): 1431 is APPLIED (v0.3.36); Wickstead's pay reference step and coin. */
/* 1622-charwood-danger-catalogue (the decision audit, 2026-12-22): the Charwood's kills and coin, over 1607's staged rows. */
/* THE EARLY GROUND LEVELS (1634, owner 2026-12-22) are staged before it. */
/* 1661-coin-by-depth-danger-catalogue (systems audit item, 2026-12-23): the most coin a kill pays follows the pull the four fights, and twelve grounds' coin. */
/* BOLD PAST DEPTH 20 (owner 2026-12-23): 1661 is staged before it; the deep rows (danger.js DEEP) and each ground's top, whole. */
/* 1937-weapon-abilities-danger-catalogue (claude/project-thread-b3aj5x, 2026-12-23): 1928 is STAGED before it and this forward file carries it whole: the kill
   bounds of Wickstead (refKillsHead 140 -> 143) and the Mill Cellar (120 -> 124), since each weapon type's own abilities kill faster. EDGE: before the engine. */
/* THE CLAN BOSS (owner 2026-12-24, src/data/clan-boss.js): the Great Drain's row, whole after 1937, which is before it. */
/* ONE PAY RULE (claude/project-thread-66k4qs, 2026-12-24): every ground's coin and Level XP by one rule (src/data/ground-rates.js). 2790 lifted the ceilings before
   that engine; both are APPLIED history. */
/* 2865-deeper-bold-danger-catalogue (owner 2026-12-25, "Deeper limit, stronger gear"): 2804 is APPLIED and this forward file carries it whole. The deepest Depth Limit
   a player may set on Bold goes from 25 to 35, so what a kill there pays at most rises; nothing falls, so it goes BEFORE the engine. */
/* 3232-party-start-danger-catalogue (a party of four fights first, 2026-12-26): 3123 is history by then and this forward file carries it whole. */
/* 3601 (Tyler 2026-12-28): 3232 is APPLIED and this forward file carries it whole. Gold for each kill grows half as fast past Depth 22, so
   every ground's coin_pm_max falls: it goes AFTER the engine. back_s and back_drop (danger.js FALLEN) are new: when a hero that fell on Bold is back, and how far
   its party's Depth Limit drops. */
/* 3601-one-depth-danger-catalogue (Tyler 2026-12-29, one rule on every ground) is that same forward file, never applied under its old name: the Depth Limit goes to
   100. What a kill may pay holds to Depth 35 as 3232 left it, and past it grows by the deep step (deep_from_step, deep_more_xp_ppm, deep_more_coin_ppm: hero-back.sql's
   hr_danger_bound), so no ceiling higher up is lifted. */
export const OUT_NAME = '3601-one-depth-danger-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_NAME);
const ID = /^[a-z0-9_]{1,64}$/;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const ppm = (x, what) => { const v = Math.round(x * 1e6); if (Math.abs(v - x * 1e6) > 1e-6 || v < 0) throw new Error('gen-danger: ' + what + ' ' + x + ' is not a whole ppm'); return v; };
/* the Levels the SQL twins are pinned at (the self-check) */
export const PIN_LEVELS = Object.freeze([1, 4, 5, 6, 8, 9, 40, 60, 75, 300, 1000]);

async function load(root) {
  const v = sourceQuery(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + v);
  const [data, core, model, grounds, tuning, wage, boss, monsters] = await Promise.all([imp('src/data/danger.js'), imp('src/core/hunt/danger.js'), imp('src/data/core-model.js'),
    imp('src/data/hunt-grounds.js'), imp('src/data/hunt-tuning.js'), imp('src/data/wage.js'),
    imp('src/data/world-boss.js'), imp('src/data/monsters.js')]);
  return { data, core, model, grounds, tuning, wage, boss, monsters };
}

/** The resolved rows of the data, refused on a defect. */
export function rowsOf({ data, core, model, grounds, tuning, wage, boss, monsters }) {
  const { DANGER, CLIMB, RISKS, PAY } = data;
  /* THE EVENT ROOMS (danger.js EVENT_GROUNDS) are on the scale and on no list: each is a world boss's room (world-boss.js), judged as every ground is */
  const EVENT = data.EVENT_GROUNDS || {}, DANGER_GROUNDS = { ...data.DANGER_GROUNDS, ...EVENT };
  for (const id of Object.keys(EVENT)) if (own(data.DANGER_GROUNDS, id)) throw new Error('gen-danger: ' + id + ' is an event room and a hunting ground');
  const ids = Object.keys(RISKS);
  ids.forEach((id, rank) => {
    const st = RISKS[id];
    if (!ID.test(id)) throw new Error('gen-danger: stance ' + id + ' is not [a-z0-9_]');
    if (!(Number.isInteger(st.fallPm) && Number.isInteger(st.cleanPm) && st.fallPm > 0 && st.fallPm < st.cleanPm && st.cleanPm <= 1000)) throw new Error('gen-danger: stance ' + id + ' thresholds ' + st.fallPm + ' / ' + st.cleanPm);
    if (!own(RISKS, st.afterDeath) || ids.indexOf(st.afterDeath) > rank) throw new Error('gen-danger: a death on ' + id + ' settles to ' + st.afterDeath + ', not the same or a safer stance');
    /* A LAST LINE (lane/party-pay, 12-targets 31; src/core/hunt/danger.js breakLineOf): only a stance that fights past its fall line has one, and it sits
       under that line, so a break-off there is a fall the server's report check accepts (a fall's margin under the stances' highest fall_pm) */
    if (st.lastPm !== undefined && !(st.breakOff === false && Number.isInteger(st.lastPm) && st.lastPm > 0 && st.lastPm < st.fallPm)) throw new Error('gen-danger: stance ' + id + ' last line ' + st.lastPm + ' is not a whole permille under its fall line ' + st.fallPm + ' on a stance that fights past it');
    /* what a stance pays past its lines (core/hunt-rewards.js riskFinds): whole permille, never a discount and never double */
    for (const k of ['findPm']) if (st[k] !== undefined && !(Number.isInteger(st[k]) && st[k] >= 1000 && st[k] <= 2000)) throw new Error('gen-danger: stance ' + id + ' ' + k + ' ' + st[k] + ' is not 1000 to 2000');
    /* ...and the share an attack with a Counter deals on it (core/hunt/monster-spells.js): never more than its row's, never nothing */
    if (st.attackPm !== undefined && !(Number.isInteger(st.attackPm) && st.attackPm >= 100 && st.attackPm <= 1000)) throw new Error('gen-danger: stance ' + id + ' attackPm ' + st.attackPm + ' is not 100 to 1000');
    /* safest first: each stance holds on longer (a lower trigger) than the one before */
    if (rank > 0 && !(st.fallPm < RISKS[ids[rank - 1]].fallPm)) throw new Error('gen-danger: stance ' + id + ' is not bolder than ' + ids[rank - 1]);
  });
  const stances = ids.map((id, rank) => ({ id, rank, fall: RISKS[id].fallPm, clean: RISKS[id].cleanPm, after: RISKS[id].afterDeath, breakOff: RISKS[id].breakOff !== false }));
  if (typeof data.DEFAULT_RISK !== 'string' || !own(RISKS, data.DEFAULT_RISK)) throw new Error('gen-danger: the default stance ' + data.DEFAULT_RISK + ' is no stance');
  /* THE HOURS A LEVEL TAKES (core-model.js LEVEL_HOURS): ceiling x L^2 / ((L + half) x (L + early)), three whole levers (half at least 1, or
     the curve never levels off; early may be 0) */
  const LH = model.LEVEL_HOURS || {};
  /* firstS (lane/early-pace): the seconds Level 1 takes on the first Levels' doubling ramp, at least 1; pauseAt: the Level the doubling pauses
     at (the company's), at least 2 (the power is L - 2 from it on) */
  for (const k of ['ceiling', 'half', 'early', 'firstS', 'pauseAt']) if (!Number.isSafeInteger(LH[k]) || LH[k] < (k === 'early' ? 0 : k === 'pauseAt' ? 2 : 1)) throw new Error('gen-danger: LEVEL_HOURS.' + k + ' ' + LH[k] + ' is not a positive whole number' + (k === 'pauseAt' ? ' of 2 or more' : ''));
  /* past RAMP_TOP the ramp must be far over the ceiling, so the formula alone is the true smaller (every twin stops comparing there) */
  if (!Number.isSafeInteger(model.RAMP_TOP) || !(LH.firstS * 2 ** (model.RAMP_TOP - 1) / 3600 > LH.ceiling)) throw new Error('gen-danger: RAMP_TOP ' + model.RAMP_TOP + ' stops the first Levels ramp under the ceiling');
  const rules = {
    step_max: DANGER.deepMax, pull_max: DANGER.pullMax, respawn_ms: DANGER.respawnMs, start_margin: DANGER.startMargin,
    climb_max: CLIMB.climbMax, clean_run: CLIMB.cleanRun, regroup_ms: tuning.HUNT_TUNING.regroupMs, power_step_ppm: ppm(DANGER.powerStep, 'powerStep'),
    pay_step_xp_ppm: ppm(PAY.payStepXp, 'payStepXp'), pay_step_coin_ppm: ppm(wage.WAGE.payStepCoin, 'payStepCoin'), gap_max: PAY.gapMax,
    ref_kills_head: PAY.refKillsHead, hours_ceiling: LH.ceiling, hours_half: LH.half, hours_early: LH.early, hours_first_s: LH.firstS, hours_pause_at: LH.pauseAt, ramp_top: model.RAMP_TOP, default_risk: data.DEFAULT_RISK,
    ...deepRulesOf(data, core), back_s: (data.FALLEN || {}).backS, back_drop: (data.FALLEN || {}).limitDrop,
  };
  /* (the Level's steps move a gap inside its ceilings, gap_max and the band's top, so the two bounds below hold it: a whole number of steps, never against the hero under its reference) */
  if (!Number.isInteger(PAY.levelSteps) || PAY.levelSteps < 0) throw new Error('gen-danger: PAY.levelSteps ' + PAY.levelSteps + ' is no whole number of steps');
  /* THE PARTY'S PAY (lane/party-pay, 12-targets 31): two or more heroes are each paid partyPay / heroes of a kill's lone share, so hr_danger_level_xp_max
     (one hero alone at the gap ceiling) bounds every party's share only while it stays under two; and a party never pays a head less than alone */
  if (!(typeof PAY.partyPay === 'number' && PAY.partyPay >= 1 && PAY.partyPay < 2)) throw new Error('gen-danger: PAY.partyPay ' + PAY.partyPay + ' is not from 1 to under 2 (the server\'s ceiling a kill is a hero alone\'s)');
  /* THE CO-OP BONUS on top of it (PAY.friendPay): the two together stay under the same two */
  if (!(typeof PAY.friendPay === 'number' && PAY.friendPay >= 0 && PAY.partyPay + PAY.friendPay < 2)) throw new Error('gen-danger: PAY.friendPay ' + PAY.friendPay + ' takes a party to twice a hero alone or more');
  for (const k of ['step_max', 'pull_max', 'respawn_ms', 'start_margin', 'climb_max', 'clean_run', 'regroup_ms', 'gap_max', 'ref_kills_head', 'hours_ceiling', 'hours_half', 'hours_early', 'hours_first_s', 'hours_pause_at', 'ramp_top', 'depth_limit_min', 'depth_limit_max', 'depth_limit_start', 'deep_pay_ppm', 'deep_from_step', 'deep_more_xp_ppm', 'deep_more_coin_ppm', 'back_s', 'back_drop']) {
    if (!Number.isInteger(rules[k]) || rules[k] < 0) throw new Error('gen-danger: ' + k + ' ' + rules[k] + ' is not a whole number');
  }
  /* (the return is run by the after-hunt sweep, once a minute: a shorter wait would be no wait) */
  if (rules.back_s < 60 || rules.back_drop < 1) throw new Error('gen-danger: a fallen hero is back after ' + rules.back_s + ' s with the Depth Limit ' + rules.back_drop + ' lower, not at least 60 s and 1');
  const ground = [];
  for (const id of Object.keys(DANGER_GROUNDS).sort()) {
    const event = own(EVENT, id), g = event ? boss.WORLD_BOSS_GROUNDS[id] : grounds.HUNT_GROUNDS[id];
    if (!g || g.hunt !== id || own(grounds.TOWER_GROUNDS || {}, id) || own(grounds.TRAINING_GROUNDS || {}, id) || own(grounds.HALL_GROUNDS || {}, id) || own(grounds.CALLED_GROUNDS || {}, id)) {
      throw new Error('gen-danger: ' + id + ' is no hunting ground whose hunt is its id');
    }
    /* THE BAND'S REFERENCE: refStep, where the reference company holds (a formula ground's monsters may stand elsewhere, formulaStep).
       ref_step below is the PAY's (payRefOf): the server's one reader of it is the store's depth (1062 hr_store_step: the wage at refLevel
       there), so a store use is priced at the same reference the engine pays by */
    const ref = DANGER_GROUNDS[id].refStep;
    if (!Number.isInteger(ref) || ref < 0 || ref > DANGER.deepMax) throw new Error('gen-danger: ' + id + ' refStep ' + ref);
    /* THE BAND (lane/r10-more-grounds; 12-targets.md 3.1): floor under the reference under the top, inside the scale; the engine climbs no
       step past the top and pays no more there (src/core/hunt/danger.js stepOn, gapOf) */
    const { floorStep: lo, topStep: hi } = DANGER_GROUNDS[id];
    if (!Number.isInteger(lo) || !Number.isInteger(hi) || !(lo >= 0 && lo < ref && ref < hi && hi <= DANGER.deepMax)) throw new Error('gen-danger: ' + id + ' band ' + lo + ' / ' + ref + ' / ' + hi + ' is not floor < refStep < top inside the scale');
    /* A GROUND'S OWN KILL RATE is never under the scale's: the server bounds a kill by hr_danger_level_xp_max at PAY.refKillsHead, and a
       ground split over fewer kills would pay a kill over it */
    const rk = DANGER_GROUNDS[id].refKillsHead;
    /* A LEANING GROUND'S LEVEL XP (danger.js xpLeanOf): its kill_xp_pm carries it, so the ceiling follows the data */
    const lean = DANGER_GROUNDS[id].xpPm;
    if (lean !== undefined && !(Number.isInteger(lean) && lean >= 500 && lean <= 2000)) throw new Error('gen-danger: ' + id + ' xpPm ' + lean + ' is no lean from half to double');
    /* (an event room's may be under it: its row carries how much more a kill may pay, kill_xp_pm, and hr_danger_bound multiplies its ceiling by it) */
    if (rk !== undefined && !(Number.isInteger(rk) && rk >= (event ? 1 : PAY.refKillsHead))) throw new Error('gen-danger: ' + id + ' refKillsHead ' + rk + ' is under the scale\'s ' + PAY.refKillsHead + ' (the server\'s ceiling a kill)');
    /* THE FORMULA'S ANCHOR (lane/monster-roles-ford-wings; src/core/hunt/danger.js formulaStepOf): where a formula ground's reference
       monsters stand, a step inside the scale; the share and coin ceilings below read the dial that sizes the pull from it */
    const fs = DANGER_GROUNDS[id].formulaStep;
    if (fs !== undefined && !(Number.isInteger(fs) && fs >= 0 && fs <= DANGER.deepMax)) throw new Error('gen-danger: ' + id + ' formulaStep ' + fs + ' is no step on the scale');
    /* A STAGED GROUND (its hunt `staged`: the Catacombs' wings) is carried in the data and judged here, and served only once it opens: the
       server's freeze opens the scale on these rows alone, and a staged ground is no hr_hunt_grounds row */
    const open = grounds.OPEN_GROUNDS ? (Array.isArray(grounds.OPEN_GROUNDS) ? grounds.OPEN_GROUNDS.includes(id) : own(grounds.OPEN_GROUNDS, id)) : true;
    if (!open && !event) continue;
    /* the most of a row's health one monster carries at any step: the dial's hpPm over the step's power ratio */
    let share = 0, pw = 1;
    /* (every party size: a formula ground's pull is sized to the party, src/core/hunt/danger.js formulaPull; any other ground reads none) */
    for (let s = 0; s <= DANGER.deepMax; s++, pw *= 1 + DANGER.powerStep) for (const n of [1, 2, 3, 4]) share = Math.max(share, core.dangerDial(g, s, n).hpPm / 1000 / pw);
    /* THE GAP READS THE HERO'S LEVEL (lane/f1-pay-gap; src/core/hunt/danger.js levelGap): the most a kill's coin pays is a hero's at its ground's entry
       Level, the furthest under refLevel (levelSteps adds to its gap there, held to the same ceiling) */
    const { entryLevel: el, refLevel: rl } = DANGER_GROUNDS[id];
    if (!(Number.isInteger(el) && Number.isInteger(rl) && el >= 1 && el <= rl)) throw new Error('gen-danger: ' + id + ' Levels ' + el + ' / ' + rl + ' are not entry at or under reference');
    /* THE FADE PAST THE BAND (lane/ladder-10-30; src/core/hunt/danger.js fadeGap): the band's top Level at or over the entry, and the row's own fade whole steps a Level
       (PAY.levelSteps where unset). It only takes steps off past the band's top, so the coin ceiling above (read at the entry Level) holds whatever it is */
    const { topLevel: tl, fadeSteps: fs2 } = DANGER_GROUNDS[id];
    if ((fs2 !== undefined || tl !== undefined) && !(Number.isInteger(tl) && tl >= el)) throw new Error('gen-danger: ' + id + ' topLevel ' + tl + ' is not a Level at or over its entry ' + el);
    if (tl !== undefined && fs2 === undefined) throw new Error('gen-danger: ' + id + ' tops a band at ' + tl + ' but sets no fadeSteps to fade by');
    if (fs2 !== undefined && !(Number.isInteger(fs2) && fs2 >= 0)) throw new Error('gen-danger: ' + id + ' fadeSteps ' + fs2 + ' is no whole number of steps a Level');
    /* ...AND ITS FIRST LEVELS' OWN STEPS (lane/small-company-pay; src/core/hunt/danger.js entryGap): whole steps, never under PAY.levelSteps. They add to the
       gap only under refLevel, inside gapOf's ceiling, and the coin ceiling below is read at the entry Level with them in it */
    const es = DANGER_GROUNDS[id].entrySteps;
    if (es !== undefined && !(Number.isInteger(es) && es >= PAY.levelSteps)) throw new Error('gen-danger: ' + id + ' entrySteps ' + es + ' is not whole steps a Level at or over PAY.levelSteps');
    /* (the most a kill pays down to the last Depth of the full step; past it hr_danger_bound grows the ceiling by the deep step, so each deeper step is held to that) */
    const deepFrom = hi + rules.deep_from_step, more = 1 + rules.deep_more_coin_ppm / 1e6;
    const coin = Math.max(...Array.from({ length: DANGER.deepMax + 1 }, (_, s) => core.dangerDial(g, s).coinPm * Math.max(1, core.coinLevelRatio(g, s, el)) / (event ? 1 : more ** Math.max(0, s - deepFrom))));
    /* floor: the step a hunt opens at for a hero who never held one on this ground (12-targets 3.1, C-8; 1105-first-hunt-floor.sql) */
    const opensAt = DANGER_GROUNDS[id].openStep === undefined ? lo : DANGER_GROUNDS[id].openStep;
    if (!(Number.isInteger(opensAt) && opensAt >= 0 && opensAt <= lo)) throw new Error('gen-danger: ' + id + ' openStep ' + opensAt + ' is not a step from 0 to its floor ' + lo);
    /* ref_step is the PAY's reference (data.payRefOf, the engine's refOf): a start ground's is PAY.openGap over its openStep, not the band's refStep */
    const pay = data.payRefOf(DANGER_GROUNDS[id]);
    if (!(Number.isInteger(pay) && pay > opensAt && pay <= DANGER.deepMax)) throw new Error('gen-danger: ' + id + ' pays from step ' + pay + ', not a step over its opening ' + opensAt + ' inside the scale');
    /* A WALKING BOSS PAYS BY ITS HEALTH (systems audit item 15; danger.js killWeight): the pair or neither, the boss over the share and the rest under it,
       at most 10 times (the server's ceiling a kill reads boss_xp_pm, 1612-boss-xp-bound.sql) and only where a boss walks */
    const { bossXpPm: bx, restXpPm: rx } = DANGER_GROUNDS[id];
    if ((bx === undefined) !== (rx === undefined) || (bx !== undefined && !(Number.isInteger(bx) && Number.isInteger(rx) && bx > 1000 && bx <= 10000 && rx > 0 && rx <= 1000))) throw new Error('gen-danger: ' + id + ' bossXpPm ' + bx + ' / restXpPm ' + rx + ' are not a boss over the share and the rest under it');
    if (bx !== undefined && ![...grounds.monstersOn(g)].some((m) => monsters.MONSTERS[m] && monsters.MONSTERS[m].boss === true)) throw new Error('gen-danger: ' + id + ' pays a boss by its Health and no boss walks it');
    if (!event && hi + data.DEEP.stepsPerDepth * (data.DEPTH_LIMIT.max - data.DEPTHS) > DANGER.deepMax) throw new Error('gen-danger: ' + id + ' runs off the scale at the deepest Depth Limit');
    ground.push({ id, top: hi, deep: event ? 0 : data.DEEP.stepsPerDepth, bossXpPm: bx || 1000, ref: pay, floor: opensAt, sharePm: Math.ceil(share * 1000 + 1e-6), coinPm: Math.ceil(coin + 1e-6), killXpPm: Math.max(1000, Math.ceil((lean || 1000) * PAY.refKillsHead / (rk || PAY.refKillsHead))) });
  }
  const pins = PIN_LEVELS.map((L) => ({ L, hours: core.hoursForLevel(L), xpMax: levelXpMaxOf(core, PAY, L) }));
  return { stances, rules, ground, pins };
}
/* the most one kill alone pays a hero of Level L (danger.js mostKillXp), over what the deep rows make of it as the SQL holds it (deep_pay_ppm) */
function levelXpMaxOf(core, PAY, L) { return core.mostKillXp(L); }
/* PAST DEPTH 20, ON BOLD ALONE (danger.js DEEP, DEPTH_LIMIT; owner 2026-12-23): the rows run on from the band's depths in order, each a whole pay step no
   richer than the band's own, and the starting limit is one a player may set. deep_pay_ppm: every step of the first row whole, what a kill at its last Depth pays
   over one at the gap ceiling, rounded up. Past it (deep_from_step over a ground's top) each step pays deep_more_xp_ppm and deep_more_coin_ppm more */
function deepRulesOf(data, core) {
  const { DEEP, DEPTHS, DEPTH_LIMIT, PAY } = data;
  let from = DEPTHS, most = 1;
  if (!Number.isInteger(DEEP.stepsPerDepth) || DEEP.stepsPerDepth < 1 || DEEP.rows.length !== 2) throw new Error('gen-danger: DEEP is no whole steps a Depth over a full row and a slower one');
  for (const row of DEEP.rows) {
    if (!Number.isInteger(row.to) || row.to <= from) throw new Error('gen-danger: a deep row ends at Depth ' + row.to + ', not past ' + from);
    if (!(row.payStepXp > 0 && row.payStepXp <= PAY.payStepXp)) throw new Error('gen-danger: a deep step pays ' + row.payStepXp + ', not over 0 and at most the band\'s ' + PAY.payStepXp);
    ppm(row.payStepXp, 'a deep payStepXp');
    if (row === DEEP.rows[0]) most = core.powStep(1 + row.payStepXp, (row.to - from) * DEEP.stepsPerDepth);
    from = row.to;
  }
  if (!data.depthLimitOk(DEPTH_LIMIT.start) || DEPTH_LIMIT.min !== DEPTHS || DEPTH_LIMIT.max !== from) throw new Error('gen-danger: the Depth Limit starts at ' + DEPTH_LIMIT.start + ', outside ' + DEPTH_LIMIT.min + ' to ' + DEPTH_LIMIT.max);
  return { depth_limit_min: DEPTH_LIMIT.min, depth_limit_max: DEPTH_LIMIT.max, depth_limit_start: DEPTH_LIMIT.start, deep_pay_ppm: Math.ceil(most * 1e6 - 1e-6),
    deep_from_step: (DEEP.rows[0].to - DEPTHS) * DEEP.stepsPerDepth, deep_more_xp_ppm: ppm(DEEP.rows[1].payStepXp, 'the deep payStepXp'), deep_more_coin_ppm: ppm(core.DEEP_COIN_STEP, 'the deep coin step') };
}

const lit = (x) => String(x);

export function buildSql(...a) { return guardLists(buildSqlRaw(...a), OUT_NAME); }
function buildSqlRaw(r) {
  const R = r.rules;
  const stanceValues = r.stances.map((s) => `  ('${s.id}', ${s.rank}, ${s.fall}, ${s.clean}, '${s.after}', ${s.breakOff})`).join(',\n');
  const groundValues = r.ground.map((g) => `  ('${g.id}', ${g.ref}, ${g.floor}, ${g.sharePm}, ${g.coinPm}, ${g.killXpPm}, ${g.bossXpPm}, ${g.top}, ${g.deep})`).join(',\n');
  const pinChecks = r.pins.map((p) => `    (${p.L}, ${p.hours}::numeric, ${Math.ceil(p.xpMax - 1e-9)}::bigint)`).join(',\n');
  return `-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE DANGER SCALE'S CATALOGUE  (GENERATED — DO NOT EDIT)
--
--   Generated by tools/gen-danger.mjs from src/data/danger.js (DANGER, CLIMB, RISKS, PAY, DANGER_GROUNDS) and src/data/core-model.js
--   LEVEL_HOURS. Any hand edit FAILS \`node tools/gen-danger.mjs --check\`.
--
-- WHAT (lane/v1-climb wave 1, backend-architect, 2026-11-22; 02 package 3, 04 sections 5 and 7): the scale's numbers the server reads, so
-- no number is typed twice. hr_danger_rules (one row), hr_danger_stances (${r.stances.length} rows), hr_danger_grounds (${r.ground.length} row${r.ground.length === 1 ? '' : 's'}), rewritten whole;
-- hr_danger_hours_for(level) and hr_danger_level_xp_max(level), internal (no client grant), the twins of danger.js hoursForLevel and
-- levelShareXp at the gap ceiling, pinned to the JS values at Levels ${PIN_LEVELS.join(', ')} (§3).
-- READERS: 1056-danger-scale.sql's freeze (the stance and the start step a hunt opens at), its bound (a window on the scale) and the
-- \`danger\` section. The engine reads the same numbers from the data.
-- MORE GROUNDS (lane/r10-more-grounds, systems-engineer, 2026-11-22; 12-targets.md 3 and 7): every open ground of DANGER_GROUNDS, each with its
-- band (floor < reference < top, measured: tools/balance-program/redesign/r10). The engine climbs no step past a ground's top and pays no more
-- there, so each coin ceiling below is read at min(gapMax, top - reference), and past it at the deepest Depth Limit a player may set on Bold. A staged ground (the Catacombs' two wings) is judged by the
-- generator and left out of the rows until it opens.
-- ORDER: ${OUT_NAME.slice(0, 4)} in its name: after 1055 (the first cut of this catalogue, which made the tables) and 1056/1057 (their
-- readers). Idempotent: the tables are made if missing and their rows rewritten whole, the functions restated, so a second apply is
-- byte-identical. No begin/commit (CLAUDE.md §2).
-- THE WORLD BOSS'S ROOM (1560, 2026-12-22): mill_pond (danger.js EVENT_GROUNDS) and hr_danger_grounds.kill_xp_pm, both read by 1562-world-boss.sql.
-- EXPLOIT SURFACE: none added. Catalogue tables, RLS on, no policy, no grant to any client role; two internal functions revoked from
-- every client role. No value moves here.
-- DEFAULT (lane/r2-danger-falls, backend-architect, 2026-11-22; 02 package 8, "the first party ground runs on Steady"): hr_danger_rules.default_risk,
-- the stance a hunt on the scale plays when its leader's plan names none (src/data/danger.js DEFAULT_RISK), read by 1057-danger-falls.sql's
-- hr_danger_freeze. The column is made if missing (an older apply of this file), so a second apply is byte-identical.
-- THE FLOOR (lane/first-hunt-floor, backend-architect, 2026-12-01; 12-targets.md 3.1 and C-8): hr_danger_grounds.floor_step, each band's
-- floor (src/data/danger.js DANGER_GROUNDS floorStep), where a hunt opens for a hero who never held a step on that ground, read by
-- 1105-first-hunt-floor.sql's hr_danger_freeze. Made if missing, so a second apply is byte-identical; every row written carries it.
-- THE BREAK OFF (lane/qa11-br1, systems-engineer, 2026-12-03; 12-targets 15.2 BR-1): hr_danger_stances.break_off (src/data/danger.js RISKS breakOff):
-- a fight on that stance ends before a death, in a boss room too; only a stance that does not break off can kill (Tyler's RD-Q3 a).
-- REVERSIBLE: drop the two functions and the three tables (after 1056's readers are gone).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_hunt_grounds') is null then
    raise exception 'PRECONDITION: the hunt-sessions catalogue first (hr_hunt_grounds)'; end if;
  if to_regprocedure('public.hr_char_xp_for_level(integer)') is null then
    raise exception 'PRECONDITION: the Level curve first (hr_char_xp_for_level)'; end if;
end $mig$;

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
create table if not exists public.hr_danger_rules (
  id                boolean primary key default true check (id),
  step_max          int not null check (step_max between 1 and 100000),
  pull_max          int not null check (pull_max between 1 and 16),
  respawn_ms        int not null check (respawn_ms between 1000 and 600000),
  start_margin      int not null check (start_margin >= 0),
  climb_max         int not null check (climb_max >= 1),
  clean_run         int not null check (clean_run >= 1),
  regroup_ms        int not null check (regroup_ms >= 100),
  power_step_ppm    int not null check (power_step_ppm between 1 and 100000),
  pay_step_xp_ppm   int not null check (pay_step_xp_ppm between 0 and 100000),
  pay_step_coin_ppm int not null check (pay_step_coin_ppm between 0 and 100000),
  gap_max           int not null check (gap_max >= 0),
  ref_kills_head    int not null check (ref_kills_head >= 1),
  hours_ceiling     int not null check (hours_ceiling >= 1),
  hours_half        int not null check (hours_half >= 1),
  hours_early       int not null check (hours_early >= 0),
  hours_first_s     int not null check (hours_first_s >= 1),
  hours_pause_at    int not null check (hours_pause_at >= 2),
  default_risk      text not null check (default_risk ~ '^[a-z0-9_]{1,64}$')
);
alter table public.hr_danger_rules add column if not exists default_risk text;
-- THE HOURS FORMULA (lane/formula-overhaul, 2026-11-22): the hand table's spans (1055's hours_at / hours_per) give way to three levers, made
-- if missing. 1055's two columns stay, emptied and no longer required, so a second apply of 1055 (which writes them) still runs; they leave
-- with 1055 when the chain retires it (tools/chain-retire.mjs). Nothing reads them: hr_danger_hours_for below reads the levers.
do $mig$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_danger_rules' and column_name = 'hours_at') then
    alter table public.hr_danger_rules alter column hours_at drop not null;
    alter table public.hr_danger_rules alter column hours_per drop not null; end if;
end $mig$;
alter table public.hr_danger_rules add column if not exists hours_ceiling int check (hours_ceiling >= 1);
alter table public.hr_danger_rules add column if not exists hours_half int check (hours_half >= 1);
alter table public.hr_danger_rules add column if not exists hours_early int check (hours_early >= 0);
-- THE FIRST LEVELS DOUBLE (lane/early-pace, 2026-11-29): core-model.js LEVEL_HOURS.firstS, made if missing.
alter table public.hr_danger_rules add column if not exists hours_first_s int check (hours_first_s >= 1);
-- THE HAND-OFF (lane/early-pace, 2026-11-29): core-model.js LEVEL_HOURS.pauseAt, the Level the doubling pauses at, made if missing.
alter table public.hr_danger_rules add column if not exists hours_pause_at int check (hours_pause_at >= 2);
create table if not exists public.hr_danger_stances (
  risk        text primary key check (risk ~ '^[a-z0-9_]{1,64}$'),
  rank        int  not null unique check (rank >= 0),
  fall_pm     int  not null check (fall_pm between 1 and 1000),
  clean_pm    int  not null check (clean_pm between 1 and 1000),
  after_death text not null,
  break_off   boolean not null default true,
  check (fall_pm < clean_pm)
);
-- THE BREAK OFF (lane/qa11-br1, 2026-12-03): made if missing, true by default (1055, which writes the first cut without it, must still run on a
-- second apply of the staged tail); the rows below carry each stance's own.
alter table public.hr_danger_stances add column if not exists break_off boolean not null default true;
create table if not exists public.hr_danger_grounds (
  hunt_id      text primary key check (hunt_id ~ '^[a-z0-9_]{1,64}$'),
  ref_step     int  not null check (ref_step >= 0),
  share_pm_max int  not null check (share_pm_max >= 1),
  coin_pm_max  int  not null check (coin_pm_max >= 0),
  floor_step   int  check (floor_step >= 0)
);
-- THE FLOOR (lane/first-hunt-floor, 2026-12-01): made if missing. Every row this file writes carries it (§3 VERIFY a); the column stays
-- nullable because 1055, which writes the table's first cut without it, must still run on a second apply of the staged tail.
alter table public.hr_danger_grounds add column if not exists floor_step int check (floor_step >= 0);
-- WHAT A KILL MAY PAY OVER THE SCALE'S OWN (Mossback, 2026-12-22): 1000 on every hunting ground. An event room split over fewer kills an hour than
-- ref_kills_head pays each one more, and hr_danger_bound's ceiling a kill is multiplied by this. Made if missing, 1000 by default.
alter table public.hr_danger_grounds add column if not exists kill_xp_pm int not null default 1000 check (kill_xp_pm between 1000 and 100000);
-- THE BOSS'S PAY (systems audit item 15, 2026-12-22): what a walking boss's kill pays of the Level share, permille (src/data/danger.js bossXpPm; 1000 where
-- none walks), made if missing, 1000 by default (an older cut of this file writes the table without it). Read by 1612-boss-xp-bound.sql.
alter table public.hr_danger_grounds add column if not exists boss_xp_pm int not null default 1000 check (boss_xp_pm between 1000 and 10000);
-- PAST DEPTH 20, ON BOLD ALONE (owner 2026-12-23; src/data/danger.js DEEP, DEPTH_LIMIT): the Depth Limits a player may set and the one a player who set none
-- plays, what every deep step together pays over the gap ceiling (deep_pay_ppm), and each ground's top with its steps a Depth past it (0: an event
-- room has none). Made if missing; nullable, because an older cut of this file writes the tables without them (VERIFY a holds them here).
alter table public.hr_danger_rules add column if not exists depth_limit_min int check (depth_limit_min >= 1);
alter table public.hr_danger_rules add column if not exists depth_limit_max int check (depth_limit_max >= depth_limit_min);
alter table public.hr_danger_rules add column if not exists depth_limit_start int check (depth_limit_start between depth_limit_min and depth_limit_max);
alter table public.hr_danger_rules add column if not exists deep_pay_ppm bigint check (deep_pay_ppm >= 1000000);
-- A HERO THAT FALLS ON BOLD COMES BACK (Tyler 2026-12-28; danger.js FALLEN): after how many seconds, and how far its party's Depth Limit drops.
-- PAST DEPTH 35 (Tyler 2026-12-29; danger.js DEEP.rows): how many steps over a ground's top the full step runs, and what a step past them adds, XP and coin.
alter table public.hr_danger_rules add column if not exists deep_from_step int check (deep_from_step >= 0);
alter table public.hr_danger_rules add column if not exists deep_more_xp_ppm int check (deep_more_xp_ppm between 1 and 100000);
alter table public.hr_danger_rules add column if not exists deep_more_coin_ppm int check (deep_more_coin_ppm between 1 and 100000);
alter table public.hr_danger_rules add column if not exists back_s int check (back_s >= 60);
alter table public.hr_danger_rules add column if not exists back_drop int check (back_drop >= 1);
alter table public.hr_danger_grounds add column if not exists top_step int check (top_step >= 1);
alter table public.hr_danger_grounds add column if not exists deep_steps int check (deep_steps >= 0);
alter table public.hr_danger_rules enable row level security;
alter table public.hr_danger_stances enable row level security;
alter table public.hr_danger_grounds enable row level security;
revoke all on public.hr_danger_rules, public.hr_danger_stances, public.hr_danger_grounds from public, anon, authenticated, service_role;
comment on table public.hr_danger_rules is '${OUT_NAME}: the Danger scale''s numbers (src/data/danger.js through tools/gen-danger.mjs). One row.';
comment on table public.hr_danger_stances is '${OUT_NAME}: the risk stances, safest first (src/data/danger.js RISKS). A death settles a hunt to after_death, never bolder.';
comment on table public.hr_danger_grounds is '${OUT_NAME}: the grounds the Danger scale opens on (src/data/danger.js DANGER_GROUNDS), each with its reference step and its band''s floor; no row = a stance plays the tier there.';

-- ── §2 THE ROWS ──────────────────────────────────────────────────────────────
delete from public.hr_danger_rules;
insert into public.hr_danger_rules (id, step_max, pull_max, respawn_ms, start_margin, climb_max, clean_run, regroup_ms, power_step_ppm, pay_step_xp_ppm,
  pay_step_coin_ppm, gap_max, ref_kills_head, hours_ceiling, hours_half, hours_early, hours_first_s, hours_pause_at, default_risk,
  depth_limit_min, depth_limit_max, depth_limit_start, deep_pay_ppm, deep_from_step, deep_more_xp_ppm, deep_more_coin_ppm, back_s, back_drop) values
  (true, ${R.step_max}, ${R.pull_max}, ${R.respawn_ms}, ${R.start_margin}, ${R.climb_max}, ${R.clean_run}, ${R.regroup_ms}, ${R.power_step_ppm}, ${R.pay_step_xp_ppm},
   ${R.pay_step_coin_ppm}, ${R.gap_max}, ${R.ref_kills_head}, ${R.hours_ceiling}, ${R.hours_half}, ${R.hours_early}, ${R.hours_first_s}, ${R.hours_pause_at}, '${R.default_risk}',
   ${R.depth_limit_min}, ${R.depth_limit_max}, ${R.depth_limit_start}, ${R.deep_pay_ppm}, ${R.deep_from_step}, ${R.deep_more_xp_ppm}, ${R.deep_more_coin_ppm}, ${R.back_s}, ${R.back_drop});
delete from public.hr_danger_stances;
insert into public.hr_danger_stances (risk, rank, fall_pm, clean_pm, after_death, break_off) values
${stanceValues};
delete from public.hr_danger_grounds;
insert into public.hr_danger_grounds (hunt_id, ref_step, floor_step, share_pm_max, coin_pm_max, kill_xp_pm, boss_xp_pm, top_step, deep_steps) values
${groundValues};

-- ── §2b THE PAY'S SQL TWINS (internal) ──────────────────────────────────────
create or replace function public.hr_danger_hours_for(p_level int)
returns numeric language plpgsql stable set search_path = public, pg_catalog as $fn$
declare r public.hr_danger_rules%rowtype; v_l numeric := greatest(1, coalesce(p_level, 1));
begin
  -- DANGER-SCALE (${OUT_NAME}): danger.js hoursForLevel, core-model.js LEVEL_HOURS: ceiling x L^2 / ((L + half) x (L + early)), and through
  -- Level ${R.ramp_top} (RAMP_TOP) the smaller of that and the first Levels' doubling ramp, firstS x 2^(L-1) / 3600, the power L-2 from
  -- pauseAt on (the company's Level takes what the one before it took).
  select * into r from public.hr_danger_rules where id;
  if not found then return null; end if;
  if v_l <= ${R.ramp_top} then
    return least(r.hours_ceiling * v_l * v_l / ((v_l + r.hours_half) * (v_l + r.hours_early)),
                 r.hours_first_s * power(2::numeric, v_l - (case when v_l >= r.hours_pause_at then 2 else 1 end)) / 3600);
  end if;
  return r.hours_ceiling * v_l * v_l / ((v_l + r.hours_half) * (v_l + r.hours_early));
end $fn$;
create or replace function public.hr_danger_level_xp_max(p_level int)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare r public.hr_danger_rules%rowtype; v_l int := greatest(1, coalesce(p_level, 1));
begin
  -- DANGER-SCALE (${OUT_NAME}): ceil(danger.js mostKillXp): the most one kill alone pays a hero of Level p_level, at the gap
  -- ceiling and every deep step to deep_from_step past the ground's top (Depth 35; hr_danger_bound adds what lies deeper).
  select * into r from public.hr_danger_rules where id;
  if not found then return null; end if;
  return ceil((public.hr_char_xp_for_level(v_l + 1) - public.hr_char_xp_for_level(v_l))::numeric
              / (public.hr_danger_hours_for(v_l) * r.ref_kills_head)
              * power(1 + r.pay_step_xp_ppm / 1000000.0, r.gap_max) * coalesce(r.deep_pay_ppm, 1000000) / 1000000.0)::bigint;
end $fn$;
revoke execute on function public.hr_danger_hours_for(int) from public, anon, authenticated, service_role;
revoke execute on function public.hr_danger_level_xp_max(int) from public, anon, authenticated, service_role;
do $mig$
begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    revoke execute on function public.hr_danger_hours_for(int) from hr_engine;
    revoke execute on function public.hr_danger_level_xp_max(int) from hr_engine; end if;
  if exists (select 1 from pg_roles where rolname = 'hr_tick') then
    revoke execute on function public.hr_danger_hours_for(int) from hr_tick;
    revoke execute on function public.hr_danger_level_xp_max(int) from hr_tick; end if;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4) ──────────────────────────────────────────────
-- Every row is the data's; every ground is a hunting ground the catalogue holds; the stances are safest first and a death settles to
-- the same or a safer one; no client role reads a table or runs a twin; and each twin answers the engine's value at the pinned Levels.
do $mig$
declare v_r record;
begin
  if (select count(*) from public.hr_danger_rules) <> 1 or (select count(*) from public.hr_danger_stances) <> ${r.stances.length}
     or (select count(*) from public.hr_danger_grounds) <> ${r.ground.length} then
    raise exception 'VERIFY(a): the catalogue holds % rules, % stances, % grounds', (select count(*) from public.hr_danger_rules),
      (select count(*) from public.hr_danger_stances), (select count(*) from public.hr_danger_grounds); end if;
  if exists (select 1 from public.hr_danger_grounds d where not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = d.hunt_id)) then
    raise exception 'VERIFY(a): a Danger ground is no hunt ground'; end if;
  if exists (select 1 from public.hr_danger_grounds d where d.floor_step is null or d.floor_step >= d.ref_step) then
    raise exception 'VERIFY(a): a Danger ground''s floor is missing or not under its reference step'; end if;
  if exists (select 1 from public.hr_danger_stances s left join public.hr_danger_stances a on a.risk = s.after_death where a.risk is null or a.rank > s.rank) then
    raise exception 'VERIFY(a): a death settles a stance to a bolder one or none'; end if;
  if not exists (select 1 from public.hr_danger_rules r join public.hr_danger_stances s on s.risk = r.default_risk where r.id) then
    raise exception 'VERIFY(a): the default stance is no stance'; end if;
  if (select string_agg(s.risk, ',' order by s.rank) from public.hr_danger_stances s where not s.break_off) is distinct from '${r.stances.filter((s) => !s.breakOff).map((s) => s.id).join(',')}' then
    raise exception 'VERIFY(a): the stances that fight to the end are not the data''s'; end if;
  if exists (select 1 from public.hr_danger_rules where id and (depth_limit_min is null or depth_limit_max is null or depth_limit_start is null or deep_pay_ppm is null or deep_from_step is null or deep_more_xp_ppm is null or deep_more_coin_ppm is null or back_s is null or back_drop is null))
     or exists (select 1 from public.hr_danger_grounds g cross join public.hr_danger_rules r where r.id
                 and (g.top_step is null or g.deep_steps is null or g.top_step <= g.floor_step
                      or g.top_step + g.deep_steps * (r.depth_limit_max - r.depth_limit_min) > r.step_max)) then
    raise exception 'VERIFY(a): a Depth Limit, a fallen hero''s return or a ground''s top is missing or off the scale'; end if;
  if exists (select 1 from public.hr_danger_rules where id and (hours_ceiling is null or hours_half is null or hours_early is null or hours_first_s is null or hours_pause_at is null)) then
    raise exception 'VERIFY(a): the hours formula has a missing lever'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) g(r)
              where has_table_privilege(g.r, 'public.hr_danger_rules', 'select') or has_table_privilege(g.r, 'public.hr_danger_stances', 'select')
                 or has_table_privilege(g.r, 'public.hr_danger_grounds', 'select')
                 or has_function_privilege(g.r, 'public.hr_danger_hours_for(integer)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_danger_level_xp_max(integer)', 'execute')) then
    raise exception 'VERIFY(b): a client role reads the Danger catalogue'; end if;
  for v_r in select * from (values
${pinChecks}) p(l, hours, xp_max) loop
    if abs(public.hr_danger_hours_for(v_r.l) - v_r.hours) > 0.000001 then
      raise exception 'VERIFY(c): Level % takes % h in SQL, % in the engine', v_r.l, public.hr_danger_hours_for(v_r.l), v_r.hours; end if;
    if abs(public.hr_danger_level_xp_max(v_r.l) - v_r.xp_max) > 1 then
      raise exception 'VERIFY(c): the most a kill pays Level % is % in SQL, % in the engine', v_r.l, public.hr_danger_level_xp_max(v_r.l), v_r.xp_max; end if;
  end loop;
  raise notice 'gen-danger: % stances, % ground(s), the twins pinned at % Levels; all green', ${r.stances.length}, ${r.ground.length}, ${r.pins.length};
end $mig$;
`;
}

export async function generate(root = ROOT) { return buildSql(rowsOf(await load(root))); }

async function selftest() {
  const base = await load(ROOT);
  const bites = [];
  const tryRows = (name, patch) => {
    const D = { ...base.data, ...patch(base.data) };
    try { rowsOf({ ...base, data: D }); bites.push(name + ': NOT refused'); } catch { /* refused */ }
  };
  tryRows('a death settles to a bolder stance', (d) => ({ RISKS: { ...d.RISKS, careful: { ...d.RISKS.careful, afterDeath: 'bold' } } }));
  tryRows('stances out of order', (d) => ({ RISKS: { bold: d.RISKS.bold, steady: d.RISKS.steady, careful: d.RISKS.careful } }));
  tryRows('a trigger over its climb line', (d) => ({ RISKS: { ...d.RISKS, steady: { ...d.RISKS.steady, fallPm: 500, cleanPm: 450 } } }));
  tryRows('a last line over its fall line', (d) => ({ RISKS: { ...d.RISKS, bold: { ...d.RISKS.bold, lastPm: d.RISKS.bold.fallPm } } }));
  tryRows('a stance whose attacks deal nothing', (d) => ({ RISKS: { ...d.RISKS, careful: { ...d.RISKS.careful, attackPm: 0 } } }));
  tryRows('a stance that finds under the shipped odds', (d) => ({ RISKS: { ...d.RISKS, bold: { ...d.RISKS.bold, findPm: 900 } } }));
  tryRows('a last line on a stance that breaks off at its fall line', (d) => ({ RISKS: { ...d.RISKS, steady: { ...d.RISKS.steady, lastPm: 100 } } }));
  tryRows('a party paid twice a hero alone', (d) => ({ PAY: { ...d.PAY, partyPay: 2 } }));
  tryRows('the co-op bonus takes a party to twice a hero alone', (d) => ({ PAY: { ...d.PAY, friendPay: 0.9 } }));
  tryRows('a party paid less a head than a hero alone', (d) => ({ PAY: { ...d.PAY, partyPay: 0.9 } }));
  tryRows('a ground that is no hunting ground', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, the_burning_tower: { refStep: 10 } } }));
  tryRows('a ground unknown', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, nowhere: { refStep: 10 } } }));
  tryRows('a reference step past the scale', (d) => ({ DANGER_GROUNDS: { muster_barrows: { ...d.DANGER_GROUNDS.muster_barrows, refStep: d.DANGER.deepMax + 1 } } }));
  tryRows('a band whose top is under its reference', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, muster_barrows: { ...d.DANGER_GROUNDS.muster_barrows, topStep: d.DANGER_GROUNDS.muster_barrows.refStep } } }));
  tryRows('a band whose floor is over its reference', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, muster_barrows: { ...d.DANGER_GROUNDS.muster_barrows, floorStep: d.DANGER_GROUNDS.muster_barrows.refStep + 1 } } }));
  tryRows('a band past the scale', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, muster_barrows: { ...d.DANGER_GROUNDS.muster_barrows, topStep: d.DANGER.deepMax + 1 } } }));
  tryRows('a ground split over fewer kills than the ceiling', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, hasks_ford: { ...d.DANGER_GROUNDS.hasks_ford, refKillsHead: d.PAY.refKillsHead - 1 } } }));
  tryRows('a lean over double', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, hasks_ford: { ...d.DANGER_GROUNDS.hasks_ford, xpPm: 2001 } } }));
  /* a ground that teaches more has a ceiling that lets it: the Icehouse, split over the scale's own 120 kills */
  { const at = (xpPm) => rowsOf({ ...base, data: { ...base.data, DANGER_GROUNDS: { ...base.data.DANGER_GROUNDS, the_icehouse: { ...base.data.DANGER_GROUNDS.the_icehouse, xpPm } } } }).ground.find((g) => g.id === 'the_icehouse').killXpPm;
    if (at(1150) !== 1150 || at(850) !== 1000) bites.push('a leaning ground\'s ceiling a kill is ' + at(1150) + ' and ' + at(850)); }
  tryRows('a formula anchor past the scale', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, hasks_ford: { ...d.DANGER_GROUNDS.hasks_ford, formulaStep: d.DANGER.deepMax + 1 } } }));
  tryRows('an event room split over no kills', (d) => ({ EVENT_GROUNDS: { mill_pond: { ...d.EVENT_GROUNDS.mill_pond, refKillsHead: 0 } } }));
  tryRows('an event room that is no world boss\'s', (d) => ({ EVENT_GROUNDS: { ...d.EVENT_GROUNDS, nowhere: { ...d.EVENT_GROUNDS.mill_pond } } }));
  tryRows('an event room that is a hunting ground too', (d) => ({ EVENT_GROUNDS: { ...d.EVENT_GROUNDS, muster_barrows: { ...d.DANGER_GROUNDS.muster_barrows } } }));
  /* a hunting ground's kill pays inside the scale's own ceiling unless it leans to Level XP; only the event rooms carry more, 120 / 9 of it */
  { const r = rowsOf(base).ground, over = r.filter((g) => g.killXpPm !== 1000 && !(base.data.DANGER_GROUNDS[g.id] && base.data.DANGER_GROUNDS[g.id].xpPm > 1000)).map((g) => g.id + ' ' + g.killXpPm).join();
    const ceil = (id) => id + ' ' + Math.ceil(1000 * base.data.PAY.refKillsHead / base.data.EVENT_GROUNDS[id].refKillsHead);
    if (over !== Object.keys(base.data.EVENT_GROUNDS).sort().map(ceil).join()) bites.push('the ceilings over the scale are [' + over + ']'); }
  /* a staged ground is judged, never served: the wings are in the data and out of the rows */
  { const r = rowsOf(base); if (r.ground.some((g) => g.id.startsWith('catacomb_'))) bites.push('a staged ground was written to the catalogue'); }
  tryRows('a pay step no whole ppm', (d) => ({ PAY: { ...d.PAY, payStepXp: 0.0070001 } }));
  tryRows('a Level that moves the gap by part of a step', (d) => ({ PAY: { ...d.PAY, levelSteps: 2.5 } }));
  tryRows('a Level that raises an outgrown ground', (d) => ({ PAY: { ...d.PAY, levelSteps: -3 } }));
  tryRows('a ground entered past its reference Level', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, muster_barrows: { ...d.DANGER_GROUNDS.muster_barrows, refLevel: d.DANGER_GROUNDS.muster_barrows.entryLevel - 1 } } }));
  /* a walking boss's pay (killWeight): the pair, inside its bounds, where a boss walks */
  tryRows('a boss paid by its Health with the rest at the full share', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, millrace_sewer: { ...d.DANGER_GROUNDS.millrace_sewer, restXpPm: undefined } } }));
  tryRows('a boss paid over the server\'s bound', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, millrace_sewer: { ...d.DANGER_GROUNDS.millrace_sewer, bossXpPm: 10001 } } }));
  tryRows('a boss\'s pay where none walks', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, wickstead: { ...d.DANGER_GROUNDS.wickstead, bossXpPm: 7000, restXpPm: 900 } } }));
  /* past Depth 20 (owner 2026-12-23) */
  const deepRows = (rows) => (d) => ({ DEEP: { ...d.DEEP, rows } });
  tryRows('deep rows out of order', deepRows([{ to: 35, payStepXp: 0.007 }, { to: 25, payStepXp: 0.007 }]));
  tryRows('a deep step that pays over the band\'s', deepRows([{ to: 25, payStepXp: 0.008 }]));
  tryRows('a starting Depth Limit no player may set', (d) => ({ DEPTH_LIMIT: { ...d.DEPTH_LIMIT, start: d.DEPTH_LIMIT.max + 1 } }));
  tryRows('a fallen hero back at once', (d) => ({ FALLEN: { ...d.FALLEN, backS: 0 } }));
  tryRows('a fall that lowers no Depth Limit', (d) => ({ FALLEN: { ...d.FALLEN, limitDrop: 0 } }));
  tryRows('a default stance that is no stance', () => ({ DEFAULT_RISK: 'reckless' }));
  tryRows('a fade past the band by part of a step (lane/ladder-10-30)', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, wickstead: { ...d.DANGER_GROUNDS.wickstead, fadeSteps: 2.5 } } }));
  tryRows('a band that tops out under its entry Level (lane/ladder-10-30)', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, wickstead: { ...d.DANGER_GROUNDS.wickstead, topLevel: d.DANGER_GROUNDS.wickstead.entryLevel - 1 } } }));
  tryRows('a fade with no band top to fade from (lane/ladder-10-30)', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, wickstead: { ...d.DANGER_GROUNDS.wickstead, topLevel: undefined } } }));
  tryRows('first Levels paid by part of a step (lane/small-company-pay)', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, coppercap_warrens: { ...d.DANGER_GROUNDS.coppercap_warrens, entrySteps: 6.5 } } }));
  tryRows('a band top with no fade to read it (lane/ladder-10-30)', (d) => ({ DANGER_GROUNDS: { ...d.DANGER_GROUNDS, muster_barrows: { ...d.DANGER_GROUNDS.muster_barrows, topLevel: 75, fadeSteps: undefined } } }));
  /* THE PAY'S REFERENCE (payRefOf, lane/regen-throw): a start ground's ref_step is its opening step + PAY.openGap, so its band's refStep
     moved (a re-cut) writes the same row; and a ground paid from no step over its opening is refused */
  tryRows('a ground paid from no step over its opening', () => ({ payRefOf: () => 0 }));
  { const DG = base.data.DANGER_GROUNDS, starts = Object.keys(DG).filter((id) => Number.isInteger(DG[id].openStep));
    if (!starts.length) bites.push('CONTROL: no start ground (openStep) to read');
    for (const id of starts) {
      const moved = rowsOf({ ...base, data: { ...base.data, DANGER_GROUNDS: { ...DG, [id]: { ...DG[id], refStep: DG[id].refStep + 25 } } } }).ground.find((g) => g.id === id);
      if (moved && moved.ref !== base.data.payRefOf(DG[id])) bites.push(id + ' writes ref_step ' + moved.ref + ' from its band, not its opening step');
    } }
  /* the hours formula's levers (core-model.js LEVEL_HOURS): a half of 0 never levels off, a fraction has no whole twin */
  for (const [k, v] of [['half', 0], ['ceiling', 19.5], ['early', -1], ['firstS', 0], ['pauseAt', 1]]) {
    try { rowsOf({ ...base, model: { ...base.model, LEVEL_HOURS: { ...base.model.LEVEL_HOURS, [k]: v } } }); bites.push('an hours lever ' + k + ' ' + v + ': NOT refused'); } catch { /* refused */ }
  }
  /* the twin's pin is the engine's: a hand edit of the file's pins or the data is caught by --check, and the SQL twin by its self-check */
  const sql = buildSql(rowsOf(base));
  if (!/VERIFY\(c\)/.test(sql) || !/hr_danger_level_xp_max/.test(sql)) bites.push('the twins are not pinned');
  /* THE FLOOR (1105-first-hunt-floor.sql): every served row carries its band's floor, the step a never-held hero's hunt opens at */
  for (const g of rowsOf(base).ground) {
    const row = base.data.DANGER_GROUNDS[g.id] || base.data.EVENT_GROUNDS[g.id], want = row.openStep === undefined ? row.floorStep : row.openStep;
    if (g.floor !== want || !sql.includes(`  ('${g.id}', ${g.ref}, ${g.floor}, `)) bites.push(g.id + ' is written without its opening step ' + want);
  }
  /* THE BREAK OFF (1117-boss-room-risk.sql): only Bold fights to the end, and a stance with no field breaks off (the safe default) */
  for (const s of rowsOf(base).stances) if (s.breakOff !== (base.data.RISKS[s.id].breakOff !== false) || !sql.includes(", '" + s.after + "', " + s.breakOff + ')')) bites.push(s.id + ' is written without its break off');
  if (bites.length) { console.error('gen-danger --selftest FAILED:\n  ' + bites.join('\n  ')); process.exit(1); }
  console.log('gen-danger --selftest: 32 refusals bite, a staged ground stays out, every row carries its floor');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) await selftest();
  else {
    const sql = await generate();
    if (!process.argv.includes('--check')) { await writeFile(OUT, sql); console.log('wrote ' + OUT); }
    else {
      const have = await readFile(OUT, 'utf8').catch(() => '');
      if (have.replace(/\r/g, '') !== sql) { console.error('gen-danger --check FAILED: ' + OUT_NAME + ' is stale. Run: node tools/gen-danger.mjs'); process.exit(1); }
      console.log('gen-danger --check: catalogue matches src/data');
    }
  }
}
