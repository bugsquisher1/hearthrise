// tests/hunt-core/danger.mjs — THE DANGER SCALE (src/core/hunt/danger.js, lane/v1-climb: the roadmap's probe V1). Run by run-all.mjs.
// One step in place of the three tiers, a climb and a fall back read off each pull's lowest HP, and pulls that wait for the party to be
// ready: hunt state in the one engine, persisted with the world, so the same seed walks the same steps however the settle is cut (a
// viewed hunt and a closed one are the one hunt, CLAUDE.md section 6).
//
//   trace   a two-hero party on the h1 ground plans Steady from step 0 for twelve minutes, cut three ways (one window; 10 s windows;
//           odd cuts), the world through JSON at every cut: the same step trace, digit for digit; every pull's end is a `danger`
//           event whose step is the last one's `to`; the step climbed; a blow landed on a hero lowered some pull's margin.
//   off     the same party with no stance: no `danger` event, the world's risk is '' (a tier hunt plays as before).
//   rule    the climb on one world, pull by pull: two clean pulls climb one step, the next two climb two (the climb doubles), a pull
//           between the stance's thresholds holds and puts the climb back to one, a pull under the trigger falls CLIMB.fallSteps, a
//           pull with a death falls CLIMB.deathSteps, and no fall goes under step 0; a pull that cleared nothing (the leash took it home)
//           is never clean (wave 1: every climb is cleared pulls, which the server's time bound reads), but it still falls back.
//   ready   the regroup's exit waits for every standing hero at DANGER.readyPm of its max HP, and leaves at the sub-step the last one
//           gets there; off the scale a hurt party leaves at once.
//   scale   the dial: a pull's total health and blow grow by exactly (1 + powerStep) a step and its coin by (1 + payStepCoin) up to the
//           gap ceiling, across every size change (no jump); a kill's row XP, the aim and the Level stay the row's.
//   pay     (wave 1) PAY BY DEPTH FROM THE HOURS TABLE: hoursForLevel is each span of LEVEL_PACE.targets at its middle and straight between
//           (continuous, never falling); one kill alone at the ground's reference step pays XP to the next Level / (its hours x
//           refKillsHead); a step deeper pays (1 + payStepXp) more, held at PAY.gapMax; and in play every kill's xp event on the scale
//           is that share at the kill's step over the heroes there, x PAY.partyPay for two or more (12-targets 31: over one, under two; no row XP, no class table).
//   bosspay (systems audit item 15, Tyler 2026-12-22) A WALKING BOSS PAYS BY ITS HEALTH: on each ground with the pair a boss kill pays bossXpPm of the share and
//           any other kill restXpPm, in the engine's own split; every ground where a boss walks among the pack has the pair; every other pays both 1.
//   down    (wave 1) KILLED STAYS DEAD: a pack row that falls on the scale counts its pack down; a pack broken off with one down is
//           re-pulled as it stands (never re-formed whole), a whole one is re-formed at the step's size, and a respawn stands it up whole.
//   falls   (R2) A FALL BACK NAMES ITS CAUSE: a Bold party far too deep falls back and dies; each fall and death names the seat of the
//           hero that broke the pull off and the monster kind whose blow did it, the same in one window, every 2 s swing and odd cuts,
//           and the analyzer reports folded window by window hold the same falls and deepest step for every hero.
//   level   (lane/f1-pay-gap, 27 F-1b) THE GAP READS THE HERO'S LEVEL: on every scale ground a hero at the row's refLevel is paid as the step says,
//           each Level over it (from the entry up) takes PAY.levelSteps off its gap and each under it adds them, XP and coin alike, inside the
//           ceilings and floors; under the entry nothing moves; past the band's top a kill at Depth 20 pays every Level less, and two tiers past under
//           the table; no hero of any Level at any step is paid over the two server bounds; drops read no Level; and in play two heroes of two Levels
//           in one party are each paid by their own, the same viewed and closed.
//           Past its band's top (the row's topLevel, its hunt's band top) each Level takes the row's own fadeSteps instead (lane/ladder-10-30, 12-targets C-11;
//           PAY.levelSteps where it sets none), never inside the band.
//           Under its reference Level a row's own entrySteps take the place of PAY.levelSteps (lane/small-company-pay: the Warrens' first Levels).
//   small   (S-125, lane/small-company-pay) A SMALL COMPANY'S WHOLE MONSTERS: past every scale ground's formula step (1 at and under it), one to three heroes are paid no more Level XP, coin
//           or drops a head than the four for the same health; the four is untouched; the split reads the heroes the pull was sized to, the fallen too.
//   floor   (lane/r9) THE PAY FLOOR: under the reference step a kill pays down to PAY.floor of the table and never less, XP and coin.
//   power   (lane/r9) THE POWER STEP: the snapshot's gear part (the gear table: item Level x slot weight) rides the unit and the frozen
//           peer; on the scale a tier of gear moves a blow at a monster by (1 + powerStep)^steps and a blow at the hero the other way,
//           after the armor cap, to within half a permille; never off the scale, at the ground's gear Level, or between two heroes.
//   skill   (lane/foundations-block) THE SKILL PART: the snapshot's skill gap (the style's skill as a Level on the reference career line,
//           over the hero's own Level: 0 on the line) rides the unit and the frozen peer; on the scale a skill 20 Levels behind its line moves a
//           blow at a monster by (1 + powerStep)^round(20 x weightSkill) down and a blow at the hero up by the same; never off the scale.
//   loot    (lane/foundations-block) LOOT FOLLOWS DEPTH: the dial's dropPm is 1000 at the reference step, an hour a step deeper drops
//           (1 + payStepLoot) more of the kill's table (the pull's share paid back), never under PAY.floor of it below the reference; a
//           kill's drop rolls read it (a row's chance x dropPm / 1000, a certainty untouched, never past one roll a kill); off the scale none.
//           Read on every scale ground, each on its monster formula: its loot follows the pull it fights (lane/monster-roles-ford-wings).
//   coinlevel A KILL PAYS ITS ROW'S COIN AT THE GROUND'S OWN COIN LEVEL (src/data/ground-rates.js) and its drop table as written at the reference, at every
//           step and party size, and nothing else stands between them.
//   underfloor (designer, lane/qa11-design2) UNDER THE FLOOR A KILL'S COIN AND DROPS NEVER PASS THE FLOOR'S, at its own depth ratio (12-targets 21).
//   ledger  (lane/ledger-l1-l3, 19-power-ledger.md L1) THE LEDGER'S CLAMP: the slice caps at Levels 10, 30, 60, 200 and 400
//           (src/core/power-ledger.js on src/data/power-ledger.js), no ramp on what a hero finds, gains-only and signed slices, one key,
//           an ally's party row, the closed clan slice, and the engine's power step reading the clamped steps both ways on the scale only.
//   top     (lane/r10) THE TOP OF THE GROUND: no climb, dial or start past a scale ground's band top, no pay past it; off the scale, no top.
//   ilevel  (lane/r10) ONE BASE A GROUND: every gear drop of every scale ground carries its ground's gearLevel as `iL`, which the gear part reads.
//   drops   (lane/r10) A GROUND'S OWN ROWS: a wing's monsters carry its rows after their own; a ground with none reads the catalogue.
//   traitorder (designer 2026-11-29, CONFLICTS "three bench-cut calls" (a); re-ruled 2026-12-17, 09-crafting.md 4.13) BANDS 5 TO 8 BEFORE THE
//           TRAIT CRAFT: while its kinds are not shipping rows of the KINDS table, an open ground (or the hall of one) of band 5 or deeper
//           was measured on gear an open ground drops or the Shop sells: every report its band pin names lists what its companies wore
//           (`worn`), and each piece has such a door today. None open off the scale. The fixtures prove each branch, the mutants the real rows.
//   mutants each rule planted back, each caught by its own case.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadCore, plant, makeReport, member, groundRow, gridOf, world, hero, instOf, subStep, T0, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { TRAIT_CRAFT_BAND, TRAIT_CRAFT_KINDS, craftMissing, gearBandOf, openGearIds } from '../../tools/lib/open-gear.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
const load = async (root) => {
  const M = await loadCore(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.danger = await imp('src/core/hunt/danger.js');
  M.hunts = await imp('src/data/hunts.js');
  M.xpshare = await imp('src/core/hunt/xp-share.js');
  M.traitRoll = await imp('src/core/trait-roll.js');
  M.sigRoll = await imp('src/core/signature-roll.js');
  M.amount = await imp('src/core/hunt/amount.js');
  M.dangerData = await imp('src/data/danger.js');
  M.grounddanger = await imp('src/data/ground-danger.js');
  M.tiers = await imp('src/core/hunt/dial.js');
  M.coreModel = await imp('src/data/core-model.js');
  M.wageData = await imp('src/data/wage.js');
  M.xp = await imp('src/core/xp.js');
  M.huntReport = await imp('src/data/hunt-report.js');
  M.ledger = await imp('src/core/power-ledger.js');
  M.ledgerData = await imp('src/data/power-ledger.js');
  M.first = (await imp('src/data/base-drops.js')).FIRST_WEAPONS;
  M.grounds = await imp('src/data/hunt-grounds.js');
  M.worldBoss = await imp('src/data/world-boss.js');
  M.items = await imp('src/data/items.js');
  M.signatures = await imp('src/data/signatures.js');
  M.GEAR_W = M.dangerData.GEAR_STEPS.slotPm.weapon;
  M.bands = await imp('src/core/bands.js');
  M.bandsData = await imp('src/data/bands.js');
  M.trades = await imp('src/data/trades.js');
  M.openGear = openGearIds((await imp('src/data/catalogue-coherence.js')).reachableSources());
  return M;
};

/* BANDS 5 TO 8 BEFORE THE TRAIT CRAFT (the designer's ruling (a), 2026-11-29, re-ruled 2026-12-17; 09-crafting.md 4.13). The Level 100 to 160
   jewelry and the four high cloaks are the Trait craft's bases and nothing else makes them, so a band 5 ground measured on them would be
   balanced on a kit no player can wear. The first ruling shut every such ground until the craft shipped. Now one may open before it when its
   companies were MEASURED on gear an open ground drops or the Shop sells, and this reads the measurement itself: the five reports its pin names
   (tests/danger-band-pins.json evidence) each list every piece a company wore (v1-climb.mjs `worn`), and each piece has such a door in this
   tree (tools/lib/open-gear.mjs). A report that does not say what was worn proves nothing. Once the craft ships (each of its kinds a row of
   src/data/trades.js KINDS that does not ship 'later') the rule is done.
   A GROUND'S BAND is its Danger scale gear band, gearLevel over GEAR_STEPS.tierSteps. The rule reads every OPEN hunting ground and every open
   keyed hall, which pays like a ground and is measured as its pack's ground (`hall`). An open one with no band is refused: off the scale
   nothing says it is under 5. Out of it: called rooms (they pay nothing), the training grounds, and the Tower's and the Catacombs' runs, whose
   room is the dial at every Level (session-modes.js: no coin, no drops). */
const BAND_PINS = JSON.parse(readFileSync(join(ROOT, 'tests', 'danger-band-pins.json'), 'utf8')).grounds;
/** What the companies of ground `id`'s pinned reports wore: [{ file, worn }], `worn` null where a report does not say. */
const wornReportsOf = (id) => ((Object.hasOwn(BAND_PINS, id) && BAND_PINS[id].evidence) || []).map((file) => {
  const r = JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
  return { file: file.split('/').pop(), worn: r.ground === id && Array.isArray(r.worn) ? r.worn : null };
});

/** The rule's inputs, read from a loaded tree. */
const traitOrderOf = (M) => ({ open: M.grounds.OPEN_GROUNDS, openHalls: M.grounds.OPEN_HALL_GROUNDS, danger: M.dangerData.DANGER_GROUNDS,
  tierSteps: M.dangerData.GEAR_STEPS.tierSteps, kinds: M.trades.KINDS, gear: M.openGear, reports: wornReportsOf });

/** Every open ground or hall of band TRAIT_CRAFT_BAND or deeper not measured on open gear (or with no band) before the Trait craft ships. */
function traitOrderProblems(d) {
  if (!craftMissing(d.kinds).length) return [];
  const out = [];
  const judge = (id, ground, what) => {
    const band = gearBandOf(d.danger, ground, d.tierSteps);
    if (band === null) { out.push(id + ': ' + what + ' is open off the Danger scale, so nothing proves it under band ' + TRAIT_CRAFT_BAND); return; }
    if (band < TRAIT_CRAFT_BAND) return;
    const reports = d.reports(ground);
    if (reports.length !== 5) { out.push(id + ': ' + what + ' of band ' + band + ' is open before the Trait craft with ' + reports.length + ' pinned reports, not the five of new-ground.mjs'); return; }
    const mute = reports.filter((r) => !r.worn || !r.worn.length).map((r) => r.file);
    if (mute.length) { out.push(id + ': ' + what + ' of band ' + band + ' is open before the Trait craft and ' + mute.join(', ') + ' does not say what was worn: measure it again (tools/new-ground.mjs)'); return; }
    const shut = [...new Set(reports.flatMap((r) => r.worn))].filter((it) => !d.gear.has(it));
    if (shut.length) out.push(id + ': ' + what + ' of band ' + band + ' was measured on gear no open ground drops and the Shop does not sell: ' + shut.join(', '));
  };
  for (const id of Object.keys(d.open)) judge(id, id, 'a hunting ground');
  for (const [id, h] of Object.entries(d.openHalls)) judge(id, h && typeof h.hall === 'string' ? h.hall : '', 'the hall of ' + (h && h.hall));
  return out;
}

/* A two-hero party walking into an empty instance (the engine opens the world at the first boundary, from the leader's plan). */
function party(M, plan, { hp = 60, maxHit = 12 } = {}) {
  const ms = [member(M, 'a', { seat: 0, maxHp: hp, hp, maxHit }), member(M, 'b', { seat: 1, maxHp: hp, hp, maxHit })];
  if (plan) for (const m of ms) m.hero = { ...m.hero, ...plan };
  return ms;
}
/* Play [T0, T0 + spanMs) cut at `cuts`, the world through JSON at every cut; answers the run's danger events and its last world. */
function play(M, plan, spanMs, cuts, groundOver, body) {
  const ground = groundOver || groundRow(), grid = gridOf(M);
  const members = party(M, plan, body);
  const ctx = { tickMs: 2000, seed: (d, i) => M.rng.hashSeed('danger', 7, d, i), monsters: M.MONSTERS, ground, grid };
  const edges = [T0, ...cuts.filter((c) => c > T0 && c < T0 + spanMs).sort((a, b) => a - b), T0 + spanMs];
  let w = null, next = T0;
  const events = [], windows = [];
  for (let i = 1; i < edges.length; i++) {
    w = w ? M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(w)))) : null;
    const r = M.cs.simulateHuntInstance({ world: w, nextSwingAtMs: next, members }, { ...ctx, toMs: edges[i] });
    w = r.world; next = r.nextSwingAtMs;
    events.push(...r.events);
    /* each window as the settle's analyzer reads it (hr-accrue accrue-hunt.js: the heroes ever in it, the kinds it met) */
    windows.push({ events: r.events, kinds: r.kinds, heroes: [...new Set(Object.values(r.members).map((m) => m.unitIdEver).filter(Number.isInteger))] });
    if (!w) break;
  }
  return { danger: events.filter((e) => e.type === 'danger'), events, world: w, windows };
}

const SPAN = 12 * 60000;
/* A KILL'S COIN SHARE OF ITS PULL, read again apart from the engine (the case coin): the as-built pull's share at the reference step (`ref`), where the
   ground's coin level was measured, times the pull the four fights there over the one it fights at step `at` */
function coinShareOf(M, g, row, at) {
  const { DANGER } = M.dangerData, n0 = g.route.reduce((a, p) => a + g.pockets[p].spawns.length, 0) / g.route.length, four = M.danger.formulaBasePull(row, 4);
  const pull = (n, s) => Math.max(1, Math.min(DANGER.pullMax, Math.round(n * Math.pow(1 + DANGER.pullStep, s)))), ref = M.dangerData.payRefOf(row);
  return (n0 / pull(n0, ref)) * (row.onePull ? 1 : pull(four, ref) / pull(four, Math.max(at, row.floorStep)));
}

const CASES = {
  trace(M) {
    const plan = { risk: 'steady', danger: 0 };
    const one = play(M, plan, SPAN, []);
    const tens = play(M, plan, SPAN, Array.from({ length: SPAN / 10000 }, (_, i) => T0 + (i + 1) * 10000));
    const odd = play(M, plan, SPAN, [T0 + 7300, T0 + 61000, T0 + 200100, T0 + 333000, T0 + 500000]);
    const a = JSON.stringify(one.danger);
    if (one.danger.length < 6) return 'CONTROL: ' + one.danger.length + ' pulls ended on the scale in twelve minutes';
    if (JSON.stringify(tens.danger) !== a) return 'the step trace moved with 10 s windows: ' + JSON.stringify(tens.danger).slice(0, 160) + ' vs ' + a.slice(0, 160);
    if (JSON.stringify(odd.danger) !== a) return 'the step trace moved with odd cuts: ' + JSON.stringify(odd.danger).slice(0, 160) + ' vs ' + a.slice(0, 160);
    if (JSON.stringify(M.worldstate.encode(odd.world)) !== JSON.stringify(M.worldstate.encode(one.world))) return 'the world after the span moved with the cut';
    for (let i = 1; i < one.danger.length; i++) if (one.danger[i].step !== one.danger[i - 1].to) return 'pull ' + i + ' was made at step ' + one.danger[i].step + ', the last one ended at ' + one.danger[i - 1].to;
    if (one.danger[0].step !== 0) return 'the first pull was made at step ' + one.danger[0].step + ', not the plan\'s 0';
    if (!one.danger.some((e) => e.why === 'climb') || !(one.world.danger > 0)) return 'the step never climbed (' + one.world.danger + '): ' + a.slice(0, 200);
    if (!one.danger.some((e) => e.low < 1000)) return 'no pull\'s margin moved: no blow on a hero was read';
    if (one.world.risk !== 'steady') return 'the world carries the stance ' + JSON.stringify(one.world.risk);
    return null;
  },
  off(M) {
    const r = play(M, null, 4 * 60000, []);
    if (!r.events.some((e) => e.type === 'pull')) return 'CONTROL: nothing was pulled';
    if (r.danger.length) return 'a hunt with no stance ended ' + r.danger.length + ' pulls on the scale';
    return r.world.risk === '' ? null : 'a hunt with no stance opened the world on ' + JSON.stringify(r.world.risk);
  },
  rule(M) {
    const { CLIMB, RISKS } = M.dangerData;
    const st = RISKS.steady, clean = st.cleanPm, between = Math.floor((st.fallPm + st.cleanPm) / 2), under = st.fallPm - 1;
    const w = world(M, []);
    M.danger.openDanger(w, 'steady', 1000);
    const inst = instOf(M, w);
    const sc = subStep(0);
    const steps = [];
    const pull = (low, cleared = true) => { w.low = low; M.danger.pullEnds(inst, sc, cleared); steps.push(w.danger); };
    /* two clean pulls climb one, two more climb two; a pull between holds and resets the climb; two clean climb one again */
    for (const low of [clean, 1000, clean, 990, between, clean, clean]) pull(low);
    const want = [1000, 1001, 1001, 1003, 1003, 1003, 1004];
    if (CLIMB.cleanRun !== 2) return 'fixture: the rule case is written for two clean pulls a climb, the data says ' + CLIMB.cleanRun;
    if (JSON.stringify(steps) !== JSON.stringify(want)) return 'the climb walked ' + JSON.stringify(steps) + ', the rule ' + JSON.stringify(want);
    pull(under);
    const fell = 1004 - CLIMB.fallSteps;
    if (w.danger !== fell) return 'a pull under the trigger (' + under + ') left the step at ' + w.danger + ', not ' + fell;
    /* after a fall back: CLIMB.coolPulls clean pulls climb nothing (the party steadies), then the climb starts again at one step and doubles */
    if (!(CLIMB.coolPulls > 0)) return 'fixture: the rule case is written for a cool-down after a fall back, the data says ' + CLIMB.coolPulls;
    for (let i = 0; i < CLIMB.coolPulls; i++) pull(1000);
    if (w.danger !== fell) return 'the party climbed inside its cool-down after a fall back: ' + w.danger;
    for (let i = 0; i < 4; i++) pull(1000);
    if (w.danger !== fell + 3) return 'after its cool-down the climb walked to ' + w.danger + ', not one step then two (' + (fell + 3) + ')';
    pull(0);
    if (w.danger !== fell + 3 - CLIMB.deathSteps) return 'a pull with a death left the step at ' + w.danger + ', not ' + (fell + 3 - CLIMB.deathSteps);
    if (w.risk !== RISKS.steady.afterDeath || RISKS.steady.afterDeath === 'steady') return 'after a death the hunt plays ' + w.risk + ', not the safer ' + RISKS.steady.afterDeath;
    w.danger = 3;
    pull(0);
    if (w.danger !== 0) return 'a fall went under step 0: ' + w.danger;
    /* ONLY A CLEARED PULL IS CLEAN (wave 1): pulls the leash took home climb nothing however whole the party stayed, and leave the run as
       it was; one under the trigger still falls back */
    const w2 = world(M, []);
    M.danger.openDanger(w2, 'steady', 500);
    const inst2 = instOf(M, w2), sc2 = subStep(0);
    for (let i = 0; i < 6; i++) { w2.low = 1000; M.danger.pullEnds(inst2, sc2, false); }
    if (w2.danger !== 500) return 'six pulls that cleared nothing climbed the step to ' + w2.danger;
    w2.low = 1000; M.danger.pullEnds(inst2, sc2, true);
    w2.low = 1000; M.danger.pullEnds(inst2, sc2, true);
    if (w2.danger !== 501) return 'two cleared pulls after them climbed to ' + w2.danger + ', not 501';
    w2.low = RISKS.steady.fallPm - 1; M.danger.pullEnds(inst2, sc2, false);
    if (w2.danger !== 501 - CLIMB.fallSteps) return 'an uncleared pull under the trigger left the step at ' + w2.danger;
    const wantWhys = ['hold', 'climb', 'hold', 'climb', 'hold', 'hold', 'climb', 'fall', ...Array(CLIMB.coolPulls).fill('hold'), 'hold', 'climb', 'hold', 'climb', 'death', 'death'].join(',');
    const whys = sc.events.filter((e) => e.type === 'danger').map((e) => e.why).join(',');
    if (whys !== wantWhys) return 'the pulls\' reasons read ' + whys;
    if (w.low !== 1000) return 'the margin was not made whole for the next pull: ' + w.low;
    return null;
  },
  ready(M) {
    const { DANGER } = M.dangerData;
    const run = (risk) => {
      const a = hero(M, 1, 3, 3, { hp: 3, maxHp: 30, regenPm: 1000 }), b = hero(M, 2, 4, 3, { hp: 30, maxHp: 30, regenPm: 1000 });
      const w = world(M, [a, b], { leader: 1, phase: 'regroup', phaseMs: 0, regroupNext: false });
      if (risk) M.danger.openDanger(w, risk, 0);
      const inst = instOf(M, w);
      const sc = subStep(0);
      for (let i = 0; i < 400; i++) {
        sc.atMs = i * 100;
        const before = a.hp;
        M.pullcycle.runPhase(inst, sc);
        if (w.phase !== 'regroup') return { left: i, hpAt: a.hp, before };
      }
      return { left: null, hpAt: a.hp };
    };
    const off = run(null);
    if (off.left !== 0) return 'off the scale a hurt party waited ' + off.left + ' sub-steps to leave its regroup';
    const on = run('steady');
    if (on.left === null) return 'on the scale the regroup never ended (the hurt hero reached ' + on.hpAt + ')';
    const need = Math.ceil((DANGER.readyPm * 30) / 1000);
    if (on.hpAt < need) return 'the party left its regroup with a hero at ' + on.hpAt + ' of 30 (ready is ' + need + ')';
    if (on.before >= need) return 'the party waited past ready: the hero stood at ' + on.before + ' a sub-step before it left';
    return null;
  },
  breakoff(M) {
    const { CLIMB, RISKS } = M.dangerData;
    const run = (risk, low) => {
      const h = hero(M, 1, 12, 3, { hp: 20, maxHp: 30 }), m = M.hunt['world-state'].makeUnit({ id: 2, side: 'mon', kind: 'rat', pocket: 0, alive: true,
        hp: 4, maxHp: 10, target: 1, x: 13, y: 3, fx: 13, fy: 3, home: [14, 3], speed: 2400 });
      const w = world(M, [h, m], { leader: 1, phase: 'fight', routeIdx: 0,
        packs: [{ aggro: true, holder: 1, alive: true }, { aggro: false, holder: null, alive: true }, { aggro: false, holder: null, alive: true }] });
      if (risk) { M.danger.openDanger(w, risk, 200); w.low = low; }
      const sc = subStep(0);
      M.pullcycle.runPhase(instOf(M, w), sc);
      return { w, m, sc };
    };
    const st = RISKS.steady;
    const off = run(null, 0);
    if (off.w.phase !== 'fight' || !off.w.packs[0].aggro) return 'off the scale a pull broke off (' + off.w.phase + ')';
    const held = run('steady', st.fallPm);
    if (held.w.phase !== 'fight') return 'a margin at the trigger (' + st.fallPm + ') broke the pull off';
    const under = run('steady', st.fallPm - 1);
    if (under.w.phase !== 'regroup' || under.w.regroupNext !== false) return 'a hero under the trigger left the party in ' + under.w.phase + ' (regroupNext ' + under.w.regroupNext + '), not resting before the same pocket';
    if (under.w.packs[0].aggro || under.m.target !== null) return 'the broken-off pack still fights: aggro ' + under.w.packs[0].aggro + ', target ' + under.m.target;
    /* (NK-1, the designer 2026-11-30: it walks home KEEPING its wounds for DANGER.woundsMs; the window itself is tests/hunt-core/fall-back-wounds.mjs) */
    if (under.m.hp !== 4 || under.w.packs[0].woundsUntil !== M.dangerData.DANGER.woundsMs) return 'the broken-off pack did not keep its wounds: HP ' + under.m.hp + '/' + under.m.maxHp + ', held until ' + under.w.packs[0].woundsUntil;
    if (under.w.danger !== 200 - CLIMB.fallSteps) return 'the break-off left the step at ' + under.w.danger + ', not ' + (200 - CLIMB.fallSteps);
    if (!under.sc.events.some((e) => e.type === 'danger' && e.why === 'fall') || !under.sc.events.some((e) => e.type === 'pack_reset')) return 'the break-off told nobody: ' + JSON.stringify(under.sc.events.map((e) => e.type));
    /* BOLD FIGHTS THE PULL TO THE END (RISKS.bold.breakOff false): under its line the pull goes on; the line is read when it ends */
    const bd = RISKS.bold;
    if (bd.breakOff !== false) return 'fixture: Bold breaks off (breakOff ' + bd.breakOff + ')';
    const bold = run('bold', bd.fallPm - 1);
    if (bold.w.phase !== 'fight' || !bold.w.packs[0].aggro) return 'Bold under its line (' + (bd.fallPm - 1) + ') broke the pull off (' + bold.w.phase + ')';
    const bi = instOf(M, bold.w), bsc = subStep(0);
    M.danger.pullEnds(bi, bsc, true);
    if (bold.w.danger !== 200 - CLIMB.fallSteps) return 'Bold ending a pull under its line left the step at ' + bold.w.danger + ', not a fall back to ' + (200 - CLIMB.fallSteps);
    /* BOLD'S LAST LINE (RISKS.bold.lastPm, lane/party-pay, 12-targets 31): under its fall line Bold fights on, under its last line even Bold breaks off */
    if (!(Number.isInteger(bd.lastPm) && bd.lastPm > 0 && bd.lastPm < bd.fallPm)) return 'Bold has no last line under its fall line (lastPm ' + bd.lastPm + ', fallPm ' + bd.fallPm + ')';
    const atLast = run('bold', bd.lastPm), last = run('bold', bd.lastPm - 1);
    if (atLast.w.phase !== 'fight' || !atLast.w.packs[0].aggro) return 'Bold at its last line (' + bd.lastPm + ') broke the pull off (' + atLast.w.phase + ')';
    if (last.w.phase !== 'regroup' || last.w.packs[0].aggro || last.w.danger !== 200 - CLIMB.fallSteps) return 'Bold under its last line (' + (bd.lastPm - 1) + ') fought on: ' + last.w.phase + ', step ' + last.w.danger;
    const dead = run('steady', 0);
    if (dead.w.phase !== 'regroup' || dead.w.danger !== Math.max(0, 200 - CLIMB.deathSteps)) return 'a death in the pull left phase ' + dead.w.phase + ' and step ' + dead.w.danger;
    /* no monster swings once a hero is under the line, even in the sub-step before the break-off */
    const swings = (low) => {
      const h = hero(M, 1, 12, 3, { hp: 20, maxHp: 30 }), m = M.hunt['world-state'].makeUnit({ id: 2, side: 'mon', kind: 'rat', pocket: 0, alive: true,
        hp: 10, maxHp: 10, target: 1, x: 13, y: 3, fx: 13, fy: 3, home: [13, 3], speed: 2400, swingLeftMs: 0 });
      const w = world(M, [h, m], { leader: 1, phase: 'fight', packs: [{ aggro: true, holder: 1, alive: true }, { aggro: false, holder: null, alive: true }, { aggro: false, holder: null, alive: true }] });
      M.danger.openDanger(w, 'steady', 200);
      w.low = low;
      const sc = { ...subStep(0), rng: M.rng.createRng(7) };
      M.damage.resolveAttacks(instOf(M, w), sc);
      return sc.events.filter((e) => (e.type === 'dmg' || e.type === 'miss') && e.u === 2).length;
    };
    if (swings(1000) === 0) return 'CONTROL: the rat beside the hero did not swing';
    if (swings(st.fallPm - 1) !== 0) return 'a monster swung at a party with a hero under the line';
    return null;
  },
  /* NO DEATHS ON CAREFUL AND STEADY (owner 2026-12-22: "if a huge hit occurs they don't die and just retreat and heal up"): a blow or a tick
     far over a hero's health leaves it at 1 HP, twice in one sub-step too, and the pull breaks off as a fall back, never a death. Bold dies,
     and so does a hunt off the scale. */
  nodeath(M) {
    const { CLIMB, RISKS } = M.dangerData;
    const run = (risk, ability) => {
      const h = hero(M, 1, 12, 3, { hp: 30, maxHp: 30 }), m = M.hunt['world-state'].makeUnit({ id: 2, side: 'mon', kind: 'rat', pocket: 0, alive: true,
        hp: 10, maxHp: 10, target: 1, x: 13, y: 3, fx: 13, fy: 3, home: [14, 3], speed: 2400 });
      const w = world(M, [h, m], { leader: 1, phase: 'fight', routeIdx: 0,
        packs: [{ aggro: true, holder: 1, alive: true }, { aggro: false, holder: null, alive: true }, { aggro: false, holder: null, alive: true }] });
      if (risk) M.danger.openDanger(w, risk, 200);
      const inst = instOf(M, w), sc = { ...subStep(0), rng: M.rng.createRng(7) };
      const r = M.damage.landHit(inst, sc, m, h, 100000, null, ability, false), hp = h.hp;
      if (risk && risk !== 'bold') { M.damage.landHit(inst, sc, m, h, 100000, null, ability, false); M.pullcycle.runPhase(inst, sc); }
      return { r, hp, h, w, sc };
    };
    for (const risk of Object.keys(RISKS)) for (const ability of [null, { id: 'venom', dot: true }]) {
      const o = run(risk, ability), kills = o.sc.events.filter((e) => e.type === 'kill').length, name = risk + (ability ? ' (a tick)' : '');
      if (RISKS[risk].breakOff === false) { if (o.hp !== 0 || o.h.alive !== false) return name + ': a killing blow left the hero at ' + o.hp; continue; }
      if (o.hp !== 1 || o.h.hp !== 1 || o.h.alive !== true || o.r.killed || kills) return name + ': a killing blow left the hero at ' + o.hp + ' then ' + o.h.hp + ', alive ' + o.h.alive + ', kills told ' + kills;
      if (o.r.dmg !== 29) return name + ': the blow told ' + o.r.dmg + ' damage, not the 29 it took';
      const told = o.sc.events.find((e) => e.type === 'danger');
      if (o.w.phase !== 'regroup' || !told || told.why !== 'fall' || o.w.danger !== 200 - CLIMB.fallSteps) return name + ': the party did not fall back: ' + o.w.phase + ', step ' + o.w.danger + ', ' + JSON.stringify(told);
      if (o.w.risk !== risk) return name + ': the hunt went on as ' + o.w.risk;
    }
    if (run(null, null).h.alive !== false) return 'off the scale a killing blow killed nobody';
    return null;
  },
  /* THE HOLDER'S LINE (23-spell-audit.md section 3; Tyler 2026-11-22: "the tank falls back at 15% on Steady while others fall back at
     25%"): the lap's holding tank reads the stance's thresholds times HOLDER.linePm, every other hero the stance's own; the margin is
     whichever hero is furthest under its own line, and a fall back names the HP that hero really reached */
  holder(M) {
    const { RISKS, HOLDER } = M.dangerData;
    const st = RISKS.steady, line = (pm) => Math.ceil((pm * HOLDER.linePm) / 1000);
    if (!(line(st.fallPm) < st.fallPm)) return 'the holder\'s line (' + HOLDER.linePm + ') is not under everyone else\'s';
    /* `mid`: between the tank's line and everyone else's */
    const mid = Math.floor((line(st.fallPm) + st.fallPm) / 2);
    const pullAt = (hurts, cleared = true) => {
      /* (the seat is the settle's, written at every boundary and never persisted: makeUnit drops it, so it is set here) */
      const tank = Object.assign(hero(M, 1, 3, 3, { role: 'tank', hp: 1000, maxHp: 1000 }), { seat: 0 }), dps = Object.assign(hero(M, 2, 4, 3, { role: 'melee_dps', hp: 1000, maxHp: 1000 }), { seat: 1 });
      const w = world(M, [tank, dps]);
      M.danger.openDanger(w, 'steady', 500);
      const inst = instOf(M, w), sc = subStep(0);
      for (const [u, hp] of hurts.map(([who, hp]) => [who === 'tank' ? tank : dps, hp])) { u.hp = hp; M.danger.noteHurt(inst, u, null); }
      const breaks = M.danger.breaksOff(inst);
      M.danger.pullEnds(inst, sc, cleared);
      const ev = sc.events.find((e) => e.type === 'danger');
      return { breaks, why: ev.why, low: ev.low, hero: ev.hero, to: w.danger };
    };
    const show = (r) => JSON.stringify(r);
    /* the tank under everyone else's line and over its own holds; at exactly its own holds; under it falls back, naming its own HP */
    let r = pullAt([['tank', mid]]);
    if (r.breaks || r.why !== 'hold') return 'the tank at ' + mid + ' broke the pull off on Steady: ' + show(r);
    r = pullAt([['tank', line(st.fallPm)]]);
    if (r.breaks || r.why !== 'hold') return 'the tank at its line (' + line(st.fallPm) + ') fell back: ' + show(r);
    r = pullAt([['tank', line(st.fallPm) - 1]]);
    if (!r.breaks || r.why !== 'fall' || r.low !== line(st.fallPm) - 1 || r.hero !== 0) return 'the tank under its line did not fall back on its own HP: ' + show(r);
    /* another hero still falls back on the stance's own line */
    r = pullAt([['dps', st.fallPm - 1]]);
    if (!r.breaks || r.why !== 'fall' || r.hero !== 1) return 'a hero beside the tank under 25% did not fall back: ' + show(r);
    /* the margin is the hero furthest under its own line, not the lowest HP: the tank at `mid` first, then the axes under 25% */
    r = pullAt([['tank', mid], ['dps', st.fallPm - 10]]);
    if (!r.breaks || r.why !== 'fall' || r.hero !== 1 || r.low !== st.fallPm - 10) return 'the axes under 25% after the tank at ' + mid + ' did not break the pull: ' + show(r);
    r = pullAt([['dps', st.fallPm + 10], ['tank', mid]]);
    if (r.breaks || r.why !== 'hold' || r.low !== st.fallPm + 10) return 'the tank at ' + mid + ' after the axes at 26% read as the margin: ' + show(r);
    /* the climb: the tank clean at its own share of the climb line */
    const twice = (hp) => {
      const tank = Object.assign(hero(M, 1, 3, 3, { role: 'tank', hp: 1000, maxHp: 1000 }), { seat: 0 });
      const w = world(M, [tank]);
      M.danger.openDanger(w, 'steady', 500);
      const inst = instOf(M, w), sc = subStep(0);
      for (let i = 0; i < 2; i++) { tank.hp = hp; M.danger.noteHurt(inst, tank, null); M.danger.pullEnds(inst, sc, true); }
      return w.danger;
    };
    if (twice(line(st.cleanPm)) !== 501) return 'two pulls with the tank at its climb line (' + line(st.cleanPm) + ') did not climb: ' + twice(line(st.cleanPm));
    if (twice(line(st.cleanPm) - 1) !== 500) return 'two pulls with the tank under its climb line climbed';
    /* a hero that is not the holding tank (no tank in the party) reads the stance's own line */
    const lone = Object.assign(hero(M, 1, 3, 3, { role: 'melee_dps', hp: 200, maxHp: 1000 }), { seat: 0 });
    const w = world(M, [lone]);
    M.danger.openDanger(w, 'steady', 500);
    const inst = instOf(M, w);
    M.danger.noteHurt(inst, lone, null);
    if (!M.danger.breaksOff(inst)) return 'a lone sword at 20% held the line the holding tank holds';
    /* BOLD'S LAST LINE READS THE HOLDER'S OWN HP (lane/party-pay, 12-targets 31): the holding tank at its last line holds, one under breaks the pull off */
    const bd = RISKS.bold, boldAt = (hp) => {
      const tank = Object.assign(hero(M, 1, 3, 3, { role: 'tank', hp: 1000, maxHp: 1000 }), { seat: 0 }), dps = Object.assign(hero(M, 2, 4, 3, { role: 'melee_dps', hp: 1000, maxHp: 1000 }), { seat: 1 });
      const bw = world(M, [tank, dps]);
      M.danger.openDanger(bw, 'bold', 500);
      const bi = instOf(M, bw);
      tank.hp = hp; M.danger.noteHurt(bi, tank, null);
      return M.danger.breaksOff(bi);
    };
    if (!(line(bd.lastPm) < bd.lastPm)) return 'fixture: the holder\'s line does not move Bold\'s last line';
    if (boldAt(bd.lastPm)) return 'the holding tank at Bold\'s last line (' + bd.lastPm + ') broke the pull off';
    if (!boldAt(bd.lastPm - 1)) return 'the holding tank under Bold\'s last line (' + (bd.lastPm - 1) + ') fought on: the holder\'s line read it';
    return null;
  },
  scale(M) {
    const { DANGER } = M.dangerData;
    const g = groundRow({ pockets: [
      { room: [10, 1, 18, 6], spawns: [{ monster: 'rat', x: 14, y: 3 }, { monster: 'rat', x: 15, y: 4 }, { monster: 'rat', x: 16, y: 4 }] },
      { room: [1, 1, 8, 6], spawns: [{ monster: 'slime', x: 4, y: 3 }, { monster: 'slime', x: 5, y: 3 }] },
      { room: [1, 8, 18, 8], spawns: [{ monster: 'rat', x: 9, y: 8 }, { monster: 'rat', x: 10, y: 8 }, { monster: 'rat', x: 11, y: 8 }] }] });
    const { PAY } = M.dangerData;
    /* one coin ratio a step (lane/econ-levers): the wage's, inside a ground as across grounds, an HOUR's (lane/ledger-l10): a pull's coin
       grows by the wage's ratio times the step's health, the pull's length paid back */
    const r = 1 + DANGER.powerStep, p = (s) => (s < PAY.gapMax ? r * (1 + M.wageData.WAGE.payStepCoin) : 1);
    const total = (s, k) => { const d = M.danger.dangerDial(g, s); return d.pull[0] * d[k]; };
    let sizes = 0;
    for (let s = 0; s < 900; s++) {
      const a = M.danger.dangerDial(g, s), b = M.danger.dangerDial(g, s + 1);
      if (b.pull[0] !== a.pull[0]) sizes++;
      if (b.xpPm !== 1000) return 'step ' + (s + 1) + ' moves a kill\'s row XP (' + b.xpPm + '): the scale pays a share of the killer\'s Level';
      for (const [k, ratio] of [['hpPm', r], ['dmgPm', r], ['coinPm', p(s)]]) {
        const got = total(s + 1, k) / total(s, k);
        if (Math.abs(got - ratio) > 1e-9) return 'step ' + s + ' to ' + (s + 1) + ': the pull\'s ' + k + ' grew by ' + got + ', not ' + ratio + ' (pull ' + a.pull[0] + ' to ' + b.pull[0] + ')';
      }
      if (b.aimPm !== 1000 || b.lvPm !== 1000) return 'step ' + (s + 1) + ' moves the aim or the Level (' + b.aimPm + ', ' + b.lvPm + ')';
    }
    if (sizes < 2) return 'CONTROL: the pull changed size ' + sizes + ' times in 900 steps';
    const row = M.MONSTERS.rat, d = M.danger.dangerDial(g, 200), at = M.tiers.atTier(row, d);
    if (Math.abs(at.atk - ((row.atk || 1) * d.dmgPm) / 1000) > 1e-9) return 'atTier read the blow as ' + at.atk;
    if (Number.isFinite(row.aim) && at.aim !== row.aim) return 'atTier moved the aim to ' + at.aim;
    if (M.tiers.levelAtTier(40, d) !== 40) return 'levelAtTier moved the Level to ' + M.tiers.levelAtTier(40, d);
    return null;
  },
  /* (lane/r10) THE TOP OF THE GROUND (12-targets.md 3.2): on a scale ground a hunt with no Depth Limit of its own stops at the last safe Depth, a start held
     from past it opens there, the dial is never deeper, and a kill pays no more past it; a ground with no row is held only by the scale. */
  top(M) {
    const { DANGER_GROUNDS, PAY, DANGER, DEEP, SAFE_DEPTH, DEPTHS } = M.dangerData;
    const id = 'muster_barrows', row = DANGER_GROUNDS[id], g = { ...groundRow(), id }, safe = row.topStep + DEEP.stepsPerDepth * (SAFE_DEPTH - DEPTHS);
    const w = world(M, []);
    M.danger.openDanger(w, 'steady', row.topStep - 1);
    const inst = instOf(M, w, g), sc = subStep(0);
    for (let i = 0; i < 40; i++) { w.low = 1000; M.danger.pullEnds(inst, sc, true); }
    if (w.danger !== safe) return 'forty clean pulls from one under the top stood at ' + w.danger + ', not the last safe step ' + safe;
    /* (the dial knows no stance: it is held at the deepest Depth Limit's step, the case deep) */
    const last = row.topStep + M.dangerData.DEEP.stepsPerDepth * (M.dangerData.DEPTH_LIMIT.max - M.dangerData.DEPTHS);
    if (M.danger.dangerDial(g, last + 50).step !== last) return 'the dial past the deepest Depth reads step ' + M.danger.dangerDial(g, last + 50).step + ', not ' + last;
    if (M.danger.dangerDial(groundRow(), row.topStep + 50).step !== row.topStep + 50) return 'a ground off the scale was held at a band top';
    /* the pay's reference is where the reference company holds (lane/scale-early-grounds: src/core/hunt/danger.js payRowOf) */
    const payRef = row.refStep, ceiling = Math.min(PAY.gapMax, row.topStep - payRef);
    if (M.danger.levelShareXp(60, row.topStep, g) !== M.danger.levelShareXp(60, payRef + ceiling, g)) return 'a kill at the top pays past the gap ceiling';
    if (M.danger.levelShareXp(60, last + 40, g) !== M.danger.levelShareXp(60, last, g)) return 'a kill past the deepest Depth pays more than at it';
    /* the engine opens a start held from past the top AT the top (combat-sim.js: the plan's step through the dial) */
    const r = play(M, { risk: 'steady', danger: DANGER.deepMax }, 10 * 60000, [], g, { hp: 1e7, maxHit: 1e7 });
    if (!r.danger.length) return 'CONTROL: no pull ended on the scale from a start past the top';
    if (r.danger[0].step !== safe) return 'a start held past the last safe Depth made its first pull at step ' + r.danger[0].step + ', not ' + safe;
    return null;
  },
  /* MONSTERS HIT HARDER PAST DEPTH 25 (Tyler 2026-12-27; halved 2026-12-28, when a live party would have lost a hero every night), from The Icehouse up: read off the dial against the step's own
     growth, which Health still shows. Nothing at 25 or shallower, nothing on an earlier ground or in an event room, and never past the half that kept the live parties alive. */
  /* THE FIRST GROUNDS PUSH BACK (2026-12-29): the Sewer, the Thicket and Wickstead, and no other. The first Depths are as they were, a blow grows by
     the line to its end, and nothing else of the pull moves. */
  early(M) {
    const { DANGER_GROUNDS, DEPTHS, EARLY_BLOWS: E } = M.dangerData, { HUNT_GROUNDS } = M.grounds, first = ['millrace_sewer', 'meadowbrook_thicket', 'wickstead'];
    const dial = (id, depth) => { const r = DANGER_GROUNDS[id]; return M.danger.dangerDial(HUNT_GROUNDS[id], Math.round(r.floorStep + ((r.topStep - r.floorStep) * (depth - 1)) / (DEPTHS - 1)), 4); };
    const over = (id, depth) => { const d = dial(id, depth); return d.dmgPm / d.hpPm; };
    for (const id of first) {
      for (const depth of [1, 2, 3, 4]) if (over(id, depth) !== 1) return id + ' hits x' + over(id, depth) + ' at Depth ' + depth + ': the first Depths stay';
      for (let depth = E.fromDepth + 1; depth <= E.toDepth; depth++) if (!(over(id, depth) > over(id, depth - 1))) return id + ' hits no harder at Depth ' + depth;
      const most = { millrace_sewer: 1.5, meadowbrook_thicket: 0.9, wickstead: 0.45 }[id];   // the Sewer's own are the smallest blows in the game
      if (Math.abs(over(id, 10) - 1 - most / 2) > 0.1) return id + ' hits x' + over(id, 10) + ' at Depth 10, not about x' + (1 + most / 2);
      for (const depth of [15, 17, 20]) if (Math.abs(over(id, depth) - 1 - most) > 0.03) return id + ' hits x' + over(id, depth) + ' at Depth ' + depth + ', not x' + (1 + most);
    }
    for (const [id, r] of Object.entries(DANGER_GROUNDS)) if (!first.includes(id)) {
      if (over(id, 20) !== 1) return id + ' hits x' + over(id, 20) + ' at Depth 20';
    }
    return null;
  },
  blows(M) {
    const { DANGER_GROUNDS, EVENT_GROUNDS, DEEP, DEPTHS, DEPTH_LIMIT, EARLY_BLOWS } = M.dangerData, { HUNT_GROUNDS } = M.grounds, FIRST_GROUNDS = ['millrace_sewer', 'meadowbrook_thicket', 'wickstead'];
    const over = (id, step, n) => { const d = M.danger.dangerDial(HUNT_GROUNDS[id] || { ...groundRow(), id }, step, n); return d.dmgPm / d.hpPm; };
    let later = 0, earlier = 0;
    for (const [id, r] of Object.entries(DANGER_GROUNDS)) for (const n of [1, 2, 3, 4]) {
      const first = FIRST_GROUNDS.includes(id), base = first ? 1 + EARLY_BLOWS.pm[id] / 1000 : 1;   // (the first grounds' own blows: the `early` case)
      /* (a ground whose monsters bring their own danger, ground-danger.mjs, hits no harder by the dial at any Depth) */
      const at = (depth) => Number((over(id, r.topStep + DEEP.stepsPerDepth * (depth - DEPTHS), n) / base).toFixed(12)), hard = r.refLevel >= 50 && !M.grounddanger.groundDangerOf(id);
      if (hard) later++; else earlier++;
      for (const s of [r.floorStep, r.refStep, r.topStep]) if (!first && over(id, s, n) !== 1) return id + ' hits harder than its step at ' + s;
      for (let depth = DEPTHS; depth <= 25; depth++) if (at(depth) !== 1) return id + ' hits x' + at(depth) + ' at Depth ' + depth + ', and 25 and shallower stay';
      for (let depth = 26; depth <= DEPTH_LIMIT.max; depth++) {
        if (!hard && at(depth) !== 1) return id + ', an earlier ground, hits x' + at(depth) + ' at Depth ' + depth;
        if (hard && !(at(depth) > at(depth - 1))) return id + ' hits no harder at Depth ' + depth + ' than at ' + (depth - 1);
      }
      if (hard && !(at(35) > 1.175 && at(35) <= 1.2)) return id + ' hits x' + at(35) + ' at Depth 35, not up to 1.2';
    }
    if (!later || !earlier) return 'CONTROL: ' + later + ' later and ' + earlier + ' earlier rows';
    if (!(DANGER_GROUNDS.the_icehouse.refLevel >= 50) || !M.grounddanger.groundDangerOf('the_icehouse')) return 'CONTROL: The Icehouse has no danger of its own';
    for (const [id, r] of Object.entries(EVENT_GROUNDS)) if (over(id, r.topStep + 200, 4) !== 1) return 'the event room ' + id + ' hits harder past its top';
    return null;
  },
  /* PAST DEPTH 20 (src/data/danger.js DEEP): a hunt climbs to its Depth Limit and no further, each step past the top paying its row's rate; a hunt opened on
     Careful or Steady before the one Depth rule climbs to SAFE_DEPTH and no further; a death leaves the hunt what it is; an event room has no Depth past its top. */
  deep(M) {
    const { DANGER_GROUNDS, EVENT_GROUNDS, DEEP, DEPTHS, DEPTH_LIMIT, PAY, CLIMB, RISKS } = M.dangerData, D = M.danger;
    const id = 'muster_barrows', row = DANGER_GROUNDS[id], g = { ...groundRow(), id }, at = (depth) => row.topStep + DEEP.stepsPerDepth * (depth - DEPTHS);
    const climbed = (risk, limit) => { const w = world(M, []); D.openDanger(w, risk, row.topStep - 1); const inst = { ...instOf(M, w, g), depthLimit: limit }, sc = subStep(0);
      for (let i = 0; i < 90; i++) { w.low = 1000; D.pullEnds(inst, sc, true); } return { w, inst, sc }; };
    for (const [risk, limit, want] of [['bold', 25, at(25)], ['bold', 22, at(22)], ['bold', 20, row.topStep], ['bold', null, at(DEEP.start)], ['bold', DEPTH_LIMIT.max + 1, at(DEEP.start)], ['bold', 40, at(40)], ['steady', 25, at(25)], ['steady', 40, at(25)], ['careful', 22, at(22)]]) {
      const { w } = climbed(risk, limit);
      if (w.danger !== want) return risk + ' with a Depth Limit of ' + limit + ' climbed to ' + w.danger + ', not ' + want;
    }
    /* a death: the party falls back CLIMB.deathSteps and hunts on by the same rule (the server lowers the Depth Limit) */
    const dead = climbed('bold', 40); dead.w.low = 0; dead.w.lowBy = 'x'; D.pullEnds(dead.inst, dead.sc, false);
    if (dead.w.risk !== 'bold' || dead.w.danger !== at(40) - CLIMB.deathSteps) return 'a death at the Depth Limit left ' + dead.w.risk + ' at ' + dead.w.danger;
    const fall = climbed('bold', 40); fall.w.low = RISKS.bold.fallPm - 5; fall.w.lowBy = 'x'; D.pullEnds(fall.inst, fall.sc, false);
    if (fall.w.risk !== 'bold' || fall.w.danger !== at(40) - CLIMB.fallSteps) return 'a fall back at the Depth Limit left ' + fall.w.risk + ' at ' + fall.w.danger;
    /* THE ONE RULE (SAFE_DEPTH): the same wound at Depth 25 breaks the fight off and a blow there never kills; one step deeper the party fights on */
    for (const [step, stance] of [[row.floorStep, 'steady'], [at(25), 'steady'], [at(25) + 1, 'bold'], [at(100), 'bold']]) {
      if (D.stanceAt(g, 'bold', step) !== stance) return 'step ' + step + ' is fought as ' + D.stanceAt(g, 'bold', step) + ', not ' + stance;
      const w = world(M, []); D.openDanger(w, 'bold', step); w.low = RISKS.steady.fallPm - 1; const inst = { ...instOf(M, w, g), depthLimit: 100 };
      if (D.breaksOff(inst) !== (stance === 'steady')) return 'at step ' + step + ' a hero at ' + w.low + ' permille ' + (stance === 'steady' ? 'fights on' : 'breaks the fight off');
    }
    if (D.stanceAt({ id: Object.keys(EVENT_GROUNDS)[0] }, 'bold', 0) !== 'bold' || D.stanceAt(g, 'careful', 0) !== 'careful') return 'an event room or a Careful hunt plays another stance than its own';
    /* each step past the top pays its row's rate, coin and drops climb with it, and an event room has none */
    for (const [gid, r] of Object.entries(DANGER_GROUNDS)) for (let s = r.topStep; s < r.topStep + DEEP.stepsPerDepth * (DEPTH_LIMIT.max - DEPTHS); s++) {
      const rate = DEEP.rows.find((x) => r.topStep + DEEP.stepsPerDepth * (x.to - DEPTHS) > s).payStepXp, L = r.entryLevel;
      const paid = D.levelShareXp(L, s + 1, { id: gid }) / D.levelShareXp(L, s, { id: gid });
      if (Math.abs(paid - (1 + rate)) > 1e-9) return gid + ' step ' + (s + 1) + ' pays x' + paid + ' of the step before it, not ' + (1 + rate);
      if (!(D.coinDepthRatio({ id: gid }, s + 1) > D.coinDepthRatio({ id: gid }, s))) return gid + ' step ' + (s + 1) + ' pays no more coin';
    }
    /* THE LAST DEPTH (Tyler 2026-12-30: 500): every ground reaches it whole, what a monster and a kill are there stay safe numbers, and past Depth 35 a Depth held
       at the same pace pays an hour under 1% more, so no limit is worth more than the fight there is */
    for (const [gid, r] of Object.entries(DANGER_GROUNDS)) {
      const last = r.topStep + DEEP.stepsPerDepth * (DEPTH_LIMIT.max - DEPTHS), dial = D.dangerDial({ ...groundRow(), id: gid }, last), most = Math.max(dial.hpPm, dial.dmgPm, dial.coinPm) * 100;   // of a Health, a blow or a coin of 100,000
      if (D.deepestStep({ id: gid }, 'bold', DEPTH_LIMIT.max) !== last || dial.step !== last) return gid + ' at Depth ' + DEPTH_LIMIT.max + ' stands at step ' + dial.step + ', not ' + last;
      if (!(most < Number.MAX_SAFE_INTEGER) || !Number.isFinite(dial.dropPm) || !Number.isSafeInteger(Math.ceil(D.levelShareXp(200, last, { id: gid })))) return gid + ' at Depth ' + DEPTH_LIMIT.max + ' is past a safe number: ' + JSON.stringify(dial);
    }
    for (const x of DEEP.rows.slice(1)) if (!(((1 + x.payStepXp) / (1 + M.dangerData.DANGER.powerStep)) ** DEEP.stepsPerDepth < 1.01)) return 'a Depth to ' + x.to + ' pays an hour ' + ((1 + x.payStepXp) / (1 + M.dangerData.DANGER.powerStep)) ** DEEP.stepsPerDepth + ' of the one before';
    for (const [gid, r] of Object.entries(EVENT_GROUNDS)) if (D.deepestStep({ id: gid }, 'bold', 25) !== r.topStep) return gid + ' has Depths past its top';
    /* a start held from past the limit opens at it, and a played hunt keeps the plan's limit */
    for (const [risk, limit, want] of [['bold', 25, at(25)], ['bold', 21, at(21)], ['steady', 25, at(25)]]) {
      const run = play(M, { risk, danger: at(25), depthLimit: limit }, 10 * 60000, [], g, { hp: 1e7, maxHit: 1e7 });
      if (!run.danger.length) return 'CONTROL: no pull ended on ' + risk + ' from past the top';
      if (run.danger[0].step !== want || run.danger.some((e) => e.to > want)) return 'a played ' + risk + ' hunt limited to ' + limit + ' stood at ' + run.danger.map((e) => e.step + '>' + e.to).slice(0, 4) + ', its deepest is ' + want;
    }
    /* ...and stops there: heroes no pull hurts, from a limit of 21, the start being deeper (the limit reaches every pull, not the opening alone) */
    if (DEEP.start === 21) return 'CONTROL: the start is the limit this plays';
    const climb = play(M, { risk: 'bold', danger: at(21), depthLimit: 21 }, 20 * 60000, [], g, { hp: 1e7, maxHit: 1e7 }).danger;
    if (climb.length < CLIMB.cleanRun) return 'CONTROL: ' + climb.length + ' pulls ended at the limit, too few to climb past it';
    if (climb.some((e) => e.to !== at(21))) return 'a played Bold hunt limited to 21 went to ' + climb.map((e) => e.step + '>' + e.to).slice(0, 8) + ', its deepest is ' + at(21);
    /* the server's plan carries it to the fight (src/core/member.js) */
    const side = M.member.memberSide({ key: 'a', seat: 0, equipment: {}, skills: {}, levelXp: 0, hp: 100, gold: 0, hero: { role: 'melee_dps', slots: [], risk: 'bold', danger: 1, depthLimit: 22 } }, { items: M.items.ITEMS });
    if (side.member.hero.depthLimit !== 22) return 'a plan limited to 22 reaches the fight as ' + side.member.hero.depthLimit;
    return null;
  },
  /* (lane/r10) ONE BASE A GROUND (12-targets.md 3.3 and 8): every gear piece a scale ground can drop (each monster's rows on its route and the
     ground's own rows) carries the ground's gearLevel as its item Level `iL`, and the power step reads that, not its reqLv. */
  ilevel(M) {
    const { DANGER_GROUNDS } = M.dangerData;
    let n = 0;
    for (const [id, row] of Object.entries(DANGER_GROUNDS)) {
      const g = M.grounds.HUNT_GROUNDS[id];
      if (!g) return id + ' is on the scale and no hunting ground';
      const rows = [...M.grounds.monstersOn(g)].flatMap((m) => (M.MONSTERS[m] && M.MONSTERS[m].drops) || []).concat(g.drops || []);
      let gear = 0;
      for (const d of rows) {
        const it = M.items.ITEMS[d.id];
        if (!it || !it.slot || it.type === 'ammo') continue;
        gear++; n++;
        /* NAMED (designer, 2026-11-29): a ground's named Scarce piece is a rung, its own item Level, above the base and at most 5 over it */
        const named = row.named && row.named[d.id];
        if (named !== undefined && (named !== it.iL || named <= row.gearLevel || named > row.gearLevel + 5 || d.band !== 'scarce')) return id + ' names ' + d.id + ' at ' + named + ', it reads item Level ' + it.iL + ' (a Scarce rung, at most 5 over the base ' + row.gearLevel + ')';
        /* THE FIRST WEAPONS (Tyler, 2026-12-24): two grounds in starter gear drop the Iron rung's weapons, worn from Level 10 */
        const first = M.first[id] && d.band === 'rare' && (g.drops || []).includes(d) && it.type !== 'armor' && it.iL === 20;
        if (named === undefined && !first && it.iL !== row.gearLevel) return id + ' drops ' + d.id + ' at item Level ' + it.iL + ', its ground\'s base is ' + row.gearLevel;
      }
      if (!gear) return 'CONTROL: ' + id + ' drops no gear';
      /* ...and one that drops as a Signature of its own item (Klappa's Klub, 2026-12-24) is read at the item Level it is named at */
      for (const [x, at] of typeof row.named === 'object' ? Object.entries(row.named) : []) {
        if (rows.some((d) => d.id === x)) continue;
        const d = M.signatures.SIGNATURE_DROPS[x];
        if (!d || d.ground !== id || d.base !== x) return id + ' names ' + x + ', which nothing on it drops';
        if (at !== M.items.ITEMS[x].iL || at <= row.gearLevel || at > row.gearLevel + 5) return id + ' names the Signature ' + x + ' at ' + at + ', it reads item Level ' + M.items.ITEMS[x].iL;
      }
    }
    /* a one-handed weapon whose item Level is not its reqLv: the gear part is its slot's weight x its item Level */
    const piece = Object.entries(M.items.ITEMS).find(([, it]) => Number.isInteger(it.iL) && it.slot === 'weapon' && !it.twoHanded && it.reqLv !== it.iL);
    if (!piece) return 'CONTROL: no weapon whose item Level is not its reqLv';
    const items = { [piece[0]]: piece[1] };
    if (M.danger.gearPartPm({ weapon: piece[0] }, items) !== M.GEAR_W * piece[1].iL) return 'the gear part reads ' + M.danger.gearPartPm({ weapon: piece[0] }, items) + ' for ' + piece[0] + ', not its item Level ' + piece[1].iL;
    return n ? null : 'CONTROL: no gear drop read';
  },
  /* (lane/r10) A GROUND'S OWN DROP ROWS (the Catacombs' wings, catacomb-wings.js): the instance's monster rows on a wing carry every one of the
     ground's rows after their own (no earlier draw moves), and a ground with none reads the catalogue untouched. */
  drops(M) {
    const wing = M.grounds.HUNT_GROUNDS.catacomb_bone_wing;
    if (!wing || !(wing.drops || []).length) return 'CONTROL: the Bone Wing has no rows of its own';
    const play = M.cs.huntPlayOf('catacomb_bone_wing', null);
    if (!play.monsters) return 'a ground with its own rows plays the bare catalogue';
    for (const m of M.grounds.monstersOn(wing)) {
      const own = M.MONSTERS[m].drops || [], got = play.monsters[m].drops || [];
      if (JSON.stringify(got.slice(0, own.length)) !== JSON.stringify(own)) return m + '\'s own rows moved on the wing';
      if (JSON.stringify(got.slice(own.length)) !== JSON.stringify(wing.drops)) return m + ' on the wing carries ' + (got.length - own.length) + ' of the ground\'s ' + wing.drops.length + ' rows';
    }
    /* (lane/hunt-drops-3) every open ground now carries its sealed cache (1438), so the bare ground is any one with no rows of its own */
    const bare = Object.keys(M.grounds.HUNT_GROUNDS).find((id) => !(M.grounds.HUNT_GROUNDS[id].drops || []).length);
    if (!bare) return 'CONTROL: every ground has rows of its own, so no bare one is read';
    if (M.cs.huntPlayOf(bare, null).monsters !== null) return 'a ground with no rows of its own (' + bare + ') reads a changed table';
    return null;
  },
  pay(M) {
    const { PAY, DANGER_GROUNDS } = M.dangerData;
    /* lane/formula-overhaul: the hours a Level takes is core-model.js LEVEL_HOURS's formula, ceiling x L^2 / ((L + half) x (L + early)),
       rising without a jump and levelling off under its ceiling */
    const { LEVEL_HOURS } = M.coreModel;
    for (const L of [1, 2, 4, 5, 6, 7, 8, 9, 40, 60, 75, 300, 1000, 5000]) {
      /* the formula, and through RAMP_TOP the first Levels' doubling ramp, firstS x 2^(L-1) / 3600, the power L-2 from pauseAt on (lane/early-pace) */
      const f = (LEVEL_HOURS.ceiling * L * L) / ((L + LEVEL_HOURS.half) * (L + LEVEL_HOURS.early));
      const want = L <= M.coreModel.RAMP_TOP ? Math.min(f, (LEVEL_HOURS.firstS * 2 ** (L >= LEVEL_HOURS.pauseAt ? L - 2 : L - 1)) / 3600) : f;
      if (M.danger.hoursForLevel(L) !== want) return 'Level ' + L + ' takes ' + M.danger.hoursForLevel(L) + ' h, the formula ' + want;
    }
    for (let L = 1; L < 1200; L++) {
      const a = M.danger.hoursForLevel(L), b = M.danger.hoursForLevel(L + 1);
      if (!(b >= a) || b - a > 2 || !(b < LEVEL_HOURS.ceiling)) return 'the hours a Level takes jump, fall or pass the ceiling at Level ' + L + ': ' + a + ' -> ' + b;
    }
    /* the pay's reference: refStep, where the reference company holds (a formula ground's monsters may stand at formulaStep) */
    const MR = DANGER_GROUNDS.muster_barrows, g = { id: 'muster_barrows' }, ref = MR.refStep;
    const lean = (MR.xpPm ?? 1000) / 1000;
    /* (at the row's refLevel, 60, and at Levels under the entry: what the Level moves between and past them is the case level) */
    for (const L of [1, 9, 40, 60]) {
      const toNext = M.xp.charXpForLevel(L + 1) - M.xp.charXpForLevel(L);
      const perHour = (M.danger.levelShareXp(L, ref, g) * PAY.refKillsHead) / lean;   // less the ground's lean (src/data/ground-rates.js)
      if (Math.abs(perHour * M.danger.hoursForLevel(L) / toNext - 1) > 1e-9) return 'Level ' + L + ' at the reference step earns ' + perHour + ' an hour, the table ' + (toNext / M.danger.hoursForLevel(L));
      const deeper = M.danger.levelShareXp(L, ref + 1, g) / M.danger.levelShareXp(L, ref, g);
      if (Math.abs(deeper - (1 + PAY.payStepXp)) > 1e-9) return 'a step deeper pays x' + deeper;
      /* (the ceiling holds inside the band; past its top the case deep) */
      if (MR.topStep - ref > PAY.gapMax) return 'CONTROL: Muster reaches past the gap ceiling inside its band: read it here';
      if (M.danger.levelShareXp(1, MR.topStep, g) / M.danger.levelShareAt(1, M.danger.refKillsOf(g)) / lean > Math.pow(1 + PAY.payStepXp, PAY.gapMax) + 1e-9) return 'depth pays past the gap ceiling';
      /* (Levels under the refLevel add their own steps, and the ceiling holds the sum: at the entry the top would pay past it) */
      const E = MR.entryLevel, most = lean * M.danger.levelShareAt(E, M.danger.refKillsOf(g)) * Math.pow(1 + PAY.payStepXp, Math.min(PAY.gapMax, MR.topStep - ref));
      if (!(E < MR.refLevel)) return 'CONTROL: Muster\'s entry Level adds no steps';
      if (M.danger.levelShareXp(E, MR.topStep, g) > most * (1 + 1e-9)) return 'depth pays past the gap ceiling at Level ' + E;
      if (!(M.danger.levelShareXp(L, ref - 40, g) < M.danger.levelShareXp(L, ref, g))) return 'a shallower hold pays as much a kill';
    }
    /* (lane/r10) a ground's own kill rate: at its reference a Steady four killing its refKillsHead a head earns the table, never under the scale's */
    for (const [id, row] of Object.entries(DANGER_GROUNDS)) {
      const kills = Number.isInteger(row.refKillsHead) ? row.refKillsHead : PAY.refKillsHead, L = row.refLevel;
      if (kills < PAY.refKillsHead) return id + ' splits the table over ' + kills + ' kills a head, under the scale\'s ' + PAY.refKillsHead;
      const toNext = M.xp.charXpForLevel(L + 1) - M.xp.charXpForLevel(L);
      const rate = M.danger.levelShareXp(L, row.refStep, { id }) * kills * M.danger.hoursForLevel(L) / toNext;
      /* a leaning ground's Level XP (tools/lib/ground-rates.mjs lean) is its row's xpPm of the table */
      if (Math.abs(rate - (row.xpPm ?? 1000) / 1000) > 1e-9) return id + ' at its reference pays ' + rate + 'x the table at its own kill rate';
    }
    /* lane/econ-levers + lane/ledger-l10 (19 L10, V13): an HOUR a step deeper pays the wage's one coin ratio more coin. A pull's coin over
       the pull's whole health (what clearing it takes) is the coin an hour of clearing pays; a step deeper that is (1 + payStepCoin), so
       the pull itself pays the step's length back too (the floor is the floor case's) */
    const g2 = groundRow({ id: 'muster_barrows' });
    const pullCoin = (s) => { const d = M.danger.dangerDial(g2, s); return d.coinPm * d.pull[0]; };
    const pullHp = (s) => { const d = M.danger.dangerDial(g2, s); return d.hpPm * d.pull[0]; };
    const wageR = 1 + M.wageData.WAGE.payStepCoin;
    for (const s of [ref, ref + 1, ref + 37, ref + 60]) {
      const hourR = (pullCoin(s + 1) / pullHp(s + 1)) / (pullCoin(s) / pullHp(s));
      if (Math.abs(hourR - wageR) > 1e-9) return 'an hour a step deeper (step ' + s + ') pays coin x' + hourR + ', not the wage ratio ' + wageR + ' (a pull x' + pullCoin(s + 1) / pullCoin(s) + ')';
    }
    if (!(pullCoin(ref) > 0)) return 'CONTROL: no coin at the reference';
    /* A PARTY PAYS EACH HEAD MORE THAN ITS HEROES ALONE (lane/party-pay, 12-targets 31): PAY.partyPay over one, and under two so the server's ceiling a
       kill (a hero alone at the gap ceiling, hr_danger_level_xp_max) bounds a party's share; alone x1, two or more x it */
    if (!(PAY.partyPay > 1 && PAY.partyPay < 2)) return 'PAY.partyPay ' + PAY.partyPay + ': a party must pay each head more than alone, and under twice';
    if (M.danger.partyPayOf(1) !== 1 || M.danger.partyPayOf(2) !== PAY.partyPay || M.danger.partyPayOf(4) !== PAY.partyPay) return 'partyPayOf reads ' + [1, 2, 4].map(M.danger.partyPayOf) + ', not 1 alone and PAY.partyPay for two and four';
    /* in play: every kill on the scale pays its share at a step the trace walked, over one or two heroes */
    const run = play(M, { risk: 'steady', danger: 0 }, 6 * 60000, []);
    const steps = new Set([0, ...run.danger.map((e) => e.step), ...run.danger.map((e) => e.to)]);
    const xps = run.events.filter((e) => e.type === 'xp');
    if (xps.length < 4) return 'CONTROL: ' + xps.length + ' xp events in six minutes on the scale';
    const ground = groundRow();
    for (const e of xps) {
      const fits = [...steps].some((s) => [1, 2].some((n) => Math.floor((M.danger.levelShareXp(1, s, ground) / n) * (n > 1 ? PAY.partyPay : 1) + 1e-9) === e.amount));
      if (!fits) return 'a kill on the scale paid ' + e.amount + ', no share of the Level at any step walked (' + [...steps].slice(0, 6) + ')';
    }
    return null;
  },
  /* A WALKING BOSS PAYS BY ITS HEALTH, and an hour there pays what it paid (the kill mix measured 2026-12-22: danger.js bossXpPm's note) */
  bosspay(M) {
    const D = M.danger, G = M.dangerData.DANGER_GROUNDS, MIX = { millrace_sewer: [8, 464], coppercap_warrens: [9, 441], charwood: [8, 472], muster_barrows: [6, 414] };
    let paid = 0;
    for (const id of Object.keys(M.grounds.OPEN_GROUNDS)) {
      if (!G[id]) continue;
      const g = M.grounds.HUNT_GROUNDS[id], kinds = [...M.grounds.monstersOn(g)], last = g.rooms === true ? (g.pockets[g.route[g.route.length - 1]].spawns || g.pockets[g.route[g.route.length - 1]].packs.flatMap((p) => p.spawns)).map((x) => x.monster) : [],
        /* a boss who waits in the last room of a ground of rooms is met once and his death ends the hunt (hunt-grounds.js mill_cellar): he is no part of an hour's kills */
        boss = kinds.find((k) => M.MONSTERS[k].boss === true && !last.includes(k)), rest = kinds.find((k) => M.MONSTERS[k].boss !== true);
      if (!!boss !== Number.isInteger(G[id].bossXpPm)) return id + (boss ? ' has ' + boss + ' walking it and pays it as any kill' : ' pays a boss and none walks it');
      const one = (kind) => {
        const units = [1, 2, 3, 4].map((n) => ({ id: n, side: 'hero', heroLv: G[id].refLevel, alive: true, role: 'x', x: 0, y: 0 })).concat([{ id: 99, side: 'monster', kind, alive: false, x: 0, y: 0 }]);
        return M.xpshare.shareKillXp({ world: { units, danger: G[id].refStep, risk: 'steady', xpGroup: null }, ground: g, monsters: M.MONSTERS }, { t: 99, u: 1, xp: 10 }, { atMs: 0, emit() {} })[1];
      };
      const share = (D.levelShareXp(G[id].refLevel, G[id].refStep, g) * D.wholePullPay(g, G[id].refStep, 4) * D.partyPayOf(4)) / 4;
      for (const [k, w] of [[boss, (G[id].bossXpPm || 1000) / 1000], [rest, (G[id].restXpPm || 1000) / 1000]]) {
        if (k && Math.abs(one(k) - share * w) > 1) return id + ': ' + k + ' pays ' + one(k) + ', not x' + w + ' of ' + share.toFixed(1);
      }
      if (!boss) continue;
      paid += 1;
      const [b, n] = MIX[id] || [0, 0], hour = (b * G[id].bossXpPm + (n - b) * G[id].restXpPm) / 1000 / n;
      if (!(Math.abs(hour - 1) <= 0.02)) return id + ': an hour pays x' + hour.toFixed(3) + ' of what every kill alike paid';
    }
    return paid === 4 ? null : 'CONTROL: ' + paid + ' grounds have a walking boss, not 4';
  },
  /* (S-125, lane/small-company-pay 2026-12-18) A SMALL COMPANY NEVER OUT-EARNS THE FOUR'S HEAD FOR THE SAME FIGHT: a pull is one health budget a head cut into
     whole monsters, so at every ground, step and size the Level XP, coin and drops a head of a pull's whole health pay are at most the four's, and the four's own
     are untouched; in play a lone hero past step 198 (three monsters for two and a half) is paid a kill two thirds of its share, on both windows */
  small(M) {
    const { DANGER_GROUNDS } = M.dangerData, D = M.danger;
    let trimmed = 0;
    for (const [id, row] of Object.entries(DANGER_GROUNDS)) {
      const g = M.grounds.HUNT_GROUNDS[id];
      if (!g) return 'CONTROL: scale ground ' + id + ' has no ground row';
      const head = (s, h) => { const d = D.dangerDial(g, s, h), w = D.wholePullPay(g, s, h), per = d.pull[0] / h;
        return { xp: D.levelShareXp(row.refLevel, s, g) * w * per, coin: d.coinPm * per, drop: d.dropPm * per, hp: (d.hpPm * d.pull[0]) / h, w }; };
      for (const s of [0, row.floorStep, D.formulaStepOf(row)]) for (const h of [1, 2, 3]) if (s <= D.formulaStepOf(row) && D.wholePullPay(g, s, h) !== 1) return id + ' step ' + s + ', at or under the formula step, pays ' + h + ' heroes x' + D.wholePullPay(g, s, h);
      for (let s = D.formulaStepOf(row); s <= row.topStep; s++) {
        const four = head(s, 4);
        if (four.w !== 1) return id + ' step ' + s + ': the four is paid x' + four.w;
        for (const h of [1, 2, 3]) {
          const few = head(s, h), what = id + ' step ' + s + ', ' + h + ' heroes: ';
          if (Math.abs(few.hp / four.hp - 1) > 1e-9) return 'CONTROL: ' + what + 'a head fights x' + few.hp / four.hp + ' of the four\'s health';
          if (few.w < 1) trimmed++;
          for (const k of ['xp', 'coin', 'drop']) if (few[k] > four[k] * (1 + 1e-9)) return what + 'a head\'s ' + k + ' for the same health is x' + few[k] / four[k] + ' of the four\'s';
        }
      }
    }
    if (trimmed < 100) return 'CONTROL: ' + trimmed + ' cells trimmed';
    /* IN PLAY: the XP a lone hero and a pair are paid a kill, past the step their pull grows */
    const ice = M.grounds.HUNT_GROUNDS.the_icehouse, hero = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, side: 'hero', alive: true, heroLv: 50, role: 'x', x: 0, y: 0 }));
    for (const [n, step, want] of [[1, 190, 1], [1, 210, 2 / 3], [2, 210, 4 / 5], [4, 210, 1]]) {
      const units = [...hero(n), { id: 99, side: 'monster', alive: false, x: 0, y: 0 }], world = { risk: 'steady', danger: step, units, xpGroup: null };
      const got = M.xpshare.shareKillXp({ world, ground: ice }, { t: 99, u: 1, xp: 10 }, { atMs: 0, emit() {} })[1];
      const due = Math.floor((D.levelShareXp(50, step, ice) * want / n) * D.partyPayOf(n) + 1e-9);
      if (got !== due) return n + ' heroes at step ' + step + ' of the Icehouse are paid ' + got + ' Level XP a kill, not ' + due;
      /* a fallen hero still sized the pull: the pair's survivor is paid by the pair's */
      if (n === 2) { units[1].alive = false; const left = M.xpshare.shareKillXp({ world: { ...world, xpGroup: null }, ground: ice }, { t: 99, u: 1, xp: 10 }, { atMs: 0, emit() {} })[1];
        if (left !== Math.floor(D.levelShareXp(50, step, ice) * want + 1e-9)) return 'the survivor of a pair is paid ' + left + ' by another pull than the one it fought'; }
    }
    /* AND THE RARE ROLLS (the review of 2026-12-18, finding 2): one kill through the rewards' own door on the swing's real dial. A Rare's miss banks the chance it had as
       pity, so a lone hero's is two thirds of the four's-share chance; a Signature die between the trimmed chance and the whole one finds nothing */
    const tan = M.grounds.HUNT_GROUNDS.the_tanyards, at = 230, share = D.wholePullPay(tan, at, 1), dial = D.dangerDial(tan, at, 1), boss = 'mother_brannock';
    if (!(share < 0.9)) return 'CONTROL: a lone hero at step ' + at + ' of the Tanyards is trimmed x' + share;
    const kill = (tier, v) => {
      const one = { key: 'h', family: 'sword', bonus: () => 0, weakness: () => ({ dropMult: 1 }), state: { stats: {}, gold: 0 }, hs: { tally: { kills: 0 } }, fx: {} };
      const found = [], pity = {}, die = (x) => ({ next: () => x });
      M.rewards.rewardSwing(new Map([[1, one]]), [{ type: 'kill', u: 1, t: 9, atMs: 0 }], { units: [{ id: 1, side: 'hero', alive: true }, { id: 9, side: 'mon', kind: boss, alive: true, hp: 0 }] },
        { rng: { chance: () => false, int: (a) => a, next: () => 0.999999 }, monsters: M.MONSTERS, ground: tan, tier, traitDrops: M.traitRoll.traitSwing({ pity, hours: { rare: 0.05 } }, tan, at, () => die(0.999999)),
          signatureDrops: { found, hours: 1 }, sigStep: at, sigStreamOf: () => die(v) });
      return { found: found.length, pity: (pity.h || {}).rare };
    };
    const p = M.sigRoll.signatureSwing({ hours: 1 }, tan, at, () => null).chance[boss], mid = (p * (1 + share)) / 2, all = kill({ ...dial, whole: 1 }, mid), few = kill(dial, mid);
    if (!(all.pity > 100) || all.found !== 1 || kill(dial, p * share * 0.99).found !== 1) return 'CONTROL: a whole-paid kill banks ' + all.pity + ' pity and finds ' + all.found + ' Signatures';
    if (Math.abs(few.pity / all.pity - share) > 0.01) return 'a lone hero\'s Rare chance a kill is x' + few.pity / all.pity + ' at a pull that pays x' + share;
    if (few.found) return 'a lone hero\'s Signature chance a kill is not trimmed to x' + share;
    return null;
  },
  /* (lane/f1-pay-gap, 27 F-1b) THE GAP READS THE HERO'S LEVEL (the header's words) */
  level(M) {
    const { DANGER, DANGER_GROUNDS, PAY, GEAR_STEPS, DEEP, DEPTHS } = M.dangerData, D = M.danger;
    const COIN = (1 + M.wageData.WAGE.payStepCoin) * (1 + DANGER.powerStep), BELOW = (1 + PAY.coinBelow) * (1 + DANGER.powerStep);
    const xpOf = (gap) => Math.max(PAY.floor, Math.pow(1 + PAY.payStepXp, gap));
    /* past Depth DEEP.coinFrom a step's coin grows half as fast (Tyler, 2026-12-28): `late` steps of the gap are past it */
    const coinOf = (gap, late) => { const slow = Math.max(0, Math.min(gap, late)); return Math.max(PAY.coinFloor, Math.pow(gap >= 0 ? COIN : BELOW, gap - slow) * Math.pow(1 + (COIN - 1) / 2, slow)); };
    let outgrown = 0;
    for (const [id, row] of Object.entries(DANGER_GROUNDS)) {
      const g = M.grounds.HUNT_GROUNDS[id], gid = { id }, cap = Math.min(PAY.gapMax, row.topStep - row.refStep);
      const share = (L) => D.levelShareAt(L, D.refKillsOf(gid));
      if (!(row.entryLevel <= row.refLevel)) return 'CONTROL: ' + id + ' is entered past its reference Level';
      /* THE FADE PAST THE BAND (lane/ladder-10-30, 12-targets C-11): topLevel is the hunt's band top; a row's fadeSteps are whole steps a Level, PAY.levelSteps where unset */
      if ((row.fadeSteps !== undefined || row.topLevel !== undefined) && row.topLevel !== M.hunts.HUNT_INDEX[id].band[1]) return id + ' tops its band at Level ' + row.topLevel + ', its hunt at ' + M.hunts.HUNT_INDEX[id].band[1];
      if (row.topLevel !== undefined && row.fadeSteps === undefined) return id + ' tops a band at ' + row.topLevel + ' with no fadeSteps';
      const fades = row.topLevel !== undefined, rate = row.fadeSteps === undefined ? PAY.levelSteps : row.fadeSteps;
      if (row.entrySteps !== undefined && !(Number.isInteger(row.entrySteps) && row.entrySteps >= PAY.levelSteps)) return id + ' adds ' + row.entrySteps + ' steps a Level under its reference, not whole steps at or over PAY.levelSteps';
      if (!(Number.isInteger(rate) && rate >= 0)) return id + ' fades ' + rate + ' a Level past its band, not whole steps';
      const fade = (L) => (L > row.topLevel ? (rate - PAY.levelSteps) * (L - row.topLevel) : 0);
      for (const L of [1, row.entryLevel - PAY.entryFadeLevels, row.entryLevel - PAY.entryFadeLevels + 1, row.entryLevel - 4, row.entryLevel - 1, row.entryLevel, row.refLevel - 1, row.refLevel, row.refLevel + 1, row.refLevel + 9, row.refLevel + 40, 400, ...(fades ? [row.topLevel, row.topLevel + 1, row.topLevel + 2] : [])]) {
        if (L < 1) continue;
        const own = (l) => (l < row.refLevel && row.entrySteps !== undefined ? row.entrySteps : PAY.levelSteps) * (row.refLevel - l) - fade(l), under = row.entryLevel - L;
        /* under the entry the entry's own steps fade in a line to 0 at PAY.entryFadeLevels (owner 2026-12-22) */
        const shift = under <= 0 ? own(L) : under >= PAY.entryFadeLevels ? 0 : Math.round((own(row.entryLevel) * (PAY.entryFadeLevels - under)) / PAY.entryFadeLevels);
        for (const s of [0, row.floorStep, row.refStep - 11, row.refStep, row.refStep + 7, row.topStep, row.topStep + 5, row.topStep + 60]) {
          if (s < 0) continue;
          const gap = Math.min(cap + Math.max(0, Math.min(s - row.topStep, M.dangerData.DEEP.stepsPerDepth * (M.dangerData.DEPTH_LIMIT.max - M.dangerData.DEPTHS))), s - row.refStep + shift), what = id + ' step ' + s + ' at Level ' + L;
          const xp = D.levelShareXp(L, s, gid) / share(L) / ((row.xpPm ?? 1000) / 1000);
          if (Math.abs(xp / xpOf(gap) - 1) > 1e-9) return what + ' pays x' + xp + ' of its Level share, the gap ' + gap + ' says ' + xpOf(gap);
          const coin = D.coinDepthRatio(gid, s, L), plain = D.coinDepthRatio(gid, s);
          const says = coinOf(gap, Math.min(s - row.topStep, DEEP.stepsPerDepth * (M.dangerData.DEPTH_LIMIT.max - DEPTHS)) - DEEP.stepsPerDepth * (DEEP.coinFrom - DEPTHS));
          if (Math.abs(coin / says - 1) > 1e-9) return what + ' pays coin x' + coin + ', the gap ' + gap + ' says ' + says;
          if (Math.abs(D.coinLevelRatio(gid, s, L) - coin / plain) > 1e-12) return what + ': a hero\'s coin is x' + D.coinLevelRatio(gid, s, L) + ' of its share';
          if (L <= row.entryLevel - PAY.entryFadeLevels && D.coinLevelRatio(gid, s, L) !== 1) return what + ', far under the entry, moves a kill\'s coin';
          /* NO KILL PASSES A SERVER BOUND: hr_danger_level_xp_max (the gap ceiling over PAY.refKillsHead) x the ground's kill_xp_pm (tools/gen-danger.mjs: a
             ground that leans to Level XP carries its lean there), and hr_danger_grounds.coin_pm_max */
          const over = Math.max(1000, Math.ceil(((row.xpPm ?? 1000) * PAY.refKillsHead) / (row.refKillsHead ?? PAY.refKillsHead))) / 1000;
          if (D.levelShareXp(L, s, gid) > D.mostKillXp(L, Math.min(s, D.deepestStep(gid, 'bold', M.dangerData.DEPTH_LIMIT.max)) - row.topStep) * over * (1 + 1e-12)) return what + ' pays a kill over the server\'s bound';
        }
      }
      /* F-1: past its band's top every Level is paid less at Depth 20, to the floors, and two tiers past it under the table whoever is pinned there (played, a
         company is under it one tier past: tests/ground-advice.mjs GA-OUT) */
      const top = M.hunts.HUNT_INDEX[id].band[1], two = top + 2 * GEAR_STEPS.tierSteps, at = (L) => D.levelShareXp(L, row.topStep, gid) / share(L) / ((row.xpPm ?? 1000) / 1000);
      if (!(at(two) < 1)) return id + ' at Depth 20 pays a Level ' + two + ' x' + at(two) + ' of the table, two tiers past its band';
      for (let L = top; L < top + 60; L++) {
        if (!(at(L + 1) < at(L) || Math.abs(at(L) - PAY.floor) < 1e-9)) return id + ' at Depth 20 pays a Level ' + (L + 1) + ' no less than a Level ' + L; /* 1e-9 as the arms above: at() divides the floor back out of the Level share (owner's yes, 2026-12-14) */
        if (!(D.coinDepthRatio(gid, row.topStep, L + 1) < D.coinDepthRatio(gid, row.topStep, L) || D.coinDepthRatio(gid, row.topStep, L) === PAY.coinFloor)) return id + ' at Depth 20 pays a Level ' + (L + 1) + ' no less coin';
      }
      outgrown++;
      /* drops read no Level: the dial is the step's alone */
      if (g && D.dangerDial(g, row.topStep).dropPm !== D.dangerDial({ ...g }, row.topStep).dropPm) return 'CONTROL: the dial of ' + id + ' is not a function of its step';
    }
    if (!Object.values(DANGER_GROUNDS).some((r) => r.entrySteps > PAY.levelSteps)) return 'CONTROL: no ground pays its first Levels at its own steps';
    if (outgrown < 10) return 'CONTROL: ' + outgrown + ' grounds judged';
    /* IN PLAY, one party of two Levels on Muster's row (55 to 75, reference 60): each hero's XP a kill is its own Level's share, its coin its own, and one long
       window pays what ten-second windows do */
    const mg = { ...groundRow(), id: 'muster_barrows' }, row = DANGER_GROUNDS.muster_barrows, span = 4 * 60000;
    const lv = { a: 60, b: 75 };
    const paid = (cuts) => {
      const ms = party(M, { risk: 'steady', danger: row.refStep }).map((m) => { Object.assign(m.state, { playerHp: 600000, playerMaxHp: 600000 }); const snap = m.snapshot; m.snapshot = (s) => ({ ...snap(s), maxHit: 600000, level: lv[m.key] }); return m; });
      const gold = {}, xp = {}, steps = new Set();
      for (const m of ms) {
        gold[m.key] = []; xp[m.key] = [];
        const fx = m.fx || {}; m.fx = { ...fx, onLoot: (n, r) => { gold[m.key].push(n); if (fx.onLoot) fx.onLoot(n, r); }, addLevelXp: (n, raw, ev) => { xp[m.key].push(n); if (fx.addLevelXp) fx.addLevelXp(n, raw, ev); } };
      }
      const grid = gridOf(M), ctx = { tickMs: 2000, seed: (d, i) => M.rng.hashSeed('level', 7, d, i), monsters: { ...M.MONSTERS, rat: { ...M.MONSTERS.rat, gp: [1000, 1000] }, slime: { ...M.MONSTERS.slime, gp: [1000, 1000] } }, ground: mg, grid };
      let w = null, next = T0;
      for (const e of [...cuts, T0 + span]) { w = w ? M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(w)))) : null; const r = M.cs.simulateHuntInstance({ world: w, nextSwingAtMs: next, members: ms }, { ...ctx, toMs: e }); w = r.world; next = r.nextSwingAtMs; for (const ev of r.events) if (ev.type === 'danger') { steps.add(ev.step); steps.add(ev.to); } if (!w) break; }
      return { gold, xp, steps };
    };
    const one = paid([]), cut = paid(Array.from({ length: span / 10000 - 1 }, (_, i) => T0 + 10000 * (i + 1)));
    if (one.xp.a.length < 4 || one.gold.a.length < 4) return 'CONTROL: ' + one.xp.a.length + ' kills paid the party of two';
    if (JSON.stringify([one.gold, one.xp]) !== JSON.stringify([cut.gold, cut.xp])) return 'the closed window paid the party of two another hour than ten-second windows';
    for (const k of ['a', 'b']) {
      const fits = (n, of) => [...one.steps].some((s) => Math.abs(of(s) - n) <= 1);
      for (const n of one.xp[k]) if (!fits(n, (s) => Math.floor((D.levelShareXp(lv[k], s, mg) * D.killWeight(mg, false) / 2) * PAY.partyPay + 1e-9))) return 'a Level ' + lv[k] + ' in a party of two was paid ' + n + ', not its own Level\'s share x PAY.partyPay at a step walked';
    }
    /* at one step, the two coin shares part by exactly their Levels' ratio */
    const ratio = [...one.steps].map((s) => D.coinLevelRatio(mg, s, lv.b));
    for (let i = 0; i < one.gold.a.length; i++) {
      const got = one.gold.b[i] / one.gold.a[i];
      if (!ratio.some((r) => Math.abs(got / r - 1) < 0.01)) return 'kill ' + i + ' paid the Level 75 x' + got + ' of the Level 60\'s coin, the Levels say ' + ratio.slice(0, 3);
    }
    if (!(one.gold.b[0] < one.gold.a[0])) return 'CONTROL: the Level 75 was paid no less coin than the Level 60';
    return null;
  },
  /* (lane/r9) THE PAY FLOOR: under the reference step a kill pays (1 + payStepXp)^gap down to PAY.floor and never less, XP and coin
     alike; at and over the reference nothing moved (the most a kill pays, the server's bound, is the same). */
  floor(M) {
    const { PAY, DANGER_GROUNDS } = M.dangerData;
    if (!(PAY.floor > 0 && PAY.floor < 1)) return 'CONTROL: the floor ' + PAY.floor + ' is no share of the table';
    /* the pay's reference: refStep, where the reference company holds (a formula ground's monsters may stand at formulaStep) */
    const MR = DANGER_GROUNDS.muster_barrows, g = { id: 'muster_barrows' }, ref = MR.refStep;
    const deep = Math.ceil(Math.log(1 / PAY.floor) / Math.log(1 + PAY.payStepXp)) + 5;
    for (const L of [1, 40, 60]) {
      const at = M.danger.levelShareXp(L, ref, g);
      if (Math.abs(M.danger.levelShareXp(L, ref - 1, g) * (1 + PAY.payStepXp) / at - 1) > 1e-9) return 'Level ' + L + ': one step under the reference does not pay one step less';
      for (const gap of [deep, deep + 40, ref]) {
        const got = M.danger.levelShareXp(L, ref - gap, g) / at;
        if (Math.abs(got - PAY.floor) > 1e-9) return 'Level ' + L + ', ' + gap + ' steps under the reference, a kill pays x' + got + ' of the table, not the floor ' + PAY.floor;
      }
    }
    /* coin: a ground with a reference step (the fixture's pockets under Muster's id), far under it, pays the pull's share x the floor */
        const gm = groundRow({ id: 'muster_barrows' });
    const d = M.danger.dangerDial(gm, 0), d1 = M.danger.dangerDial(gm, ref);   // (a step under the floor pays the floor's share: the case underfloor)
    const share = (x) => coinShareOf(M, gm, MR, x.step);
    /* ...at its own coin level (lane/scale-early-grounds: DANGER_GROUNDS coinPm, danger.js coinLevelOf; PAY.coinPm on a ground with none) */
    const lvl = Number.isInteger(MR.coinPm) ? MR.coinPm : PAY.coinPm;
    /* far under the reference coin pays the COIN floor (PAY.coinFloor: under the reference coin falls PAY.coinBelow a step, lane/a29-econ) */
    if (Math.abs(d.coinPm / (lvl * share(d)) - PAY.coinFloor) > 1e-9) return 'step 0 on Muster pays coin x' + d.coinPm / (lvl * share(d)) + ', not the coin floor';
    /* ...and the coin floor is its own: never the XP floor, never zero */
    if (!(PAY.coinFloor > 0 && PAY.coinFloor < PAY.floor)) return 'the coin floor ' + PAY.coinFloor + ' is not under the XP floor ' + PAY.floor;
    if (Math.abs(d1.coinPm / (lvl * share(d1)) - 1) > 1e-9) return 'the reference step pays coin x' + d1.coinPm / (lvl * share(d1));
    return null;
  },
  /* (lane/r9) THE POWER STEP: a hero's gear part rides its snapshot (danger.js gearPartPm on the gear table, src/data/gear-steps.js: item
     Level x slot weight, a whole kit at X is X, an empty slot 0, a two-handed weapon carrying the off-hand's weight) and its unit and the
     browser's frozen peer; on the scale, on a ground with a gearLevel, a blow at a monster grows by (1 + powerStep)^steps and a blow at the
     hero shrinks by the same, AFTER the armor chain's cap; off the scale, on a ground with no row, at the ground's level, or between two
     heroes, the blow is what it was. One tier on a whole kit is GEAR_STEPS.tierSteps steps (weightGear 1000), within half a permille. */
  power(M) {
    const { DANGER, DANGER_GROUNDS, GEAR_STEPS, POWER } = M.dangerData;
    const gl = DANGER_GROUNDS.muster_barrows.gearLevel;
    if (!Number.isInteger(gl)) return 'CONTROL: Muster carries no gearLevel';
    const IRON = { weapon: 'iron_sword', helmet: 'iron_helm', body: 'iron_platebody', pants: 'iron_platelegs', boots: 'iron_boots' };
    const { eq, setBonus, profile } = M.member.loadoutOf(IRON, M.ITEMS);
    const snap = M.member.heroSnapshot({ skills: { melee: 0, defense: 0 }, levelXp: 0 }, { eq, equipment: IRON, items: M.ITEMS, bonus: () => 0, setBonus, profile });
    const W = GEAR_STEPS.slotPm, lv = (id) => M.ITEMS[id].iL; /* (its item Level, not its wear: 12-targets 8.3) */
    const want = Object.entries(IRON).reduce((a, [s, id]) => a + W[s] * lv(id), 0);
    if (snap.gearPm !== want) return 'the snapshot carries a gear part of ' + snap.gearPm + ', the table ' + want + ' (an empty slot adds 0)';
    const kit = Object.fromEntries(Object.keys(W).map((s) => [s, 'iron_helm']));
    if (M.danger.gearPartPm(kit, M.ITEMS) !== 1000 * lv('iron_helm')) return 'a whole kit at one item Level reads ' + M.danger.gearPartPm(kit, M.ITEMS) + ', not 1000 x ' + lv('iron_helm');
    const two = Object.keys(M.ITEMS).find((id) => M.ITEMS[id].twoHanded === true && M.ITEMS[id].slot === 'weapon' && M.ITEMS[id].reqLv > 1);
    if (!two) return 'CONTROL: no two-handed weapon in the catalogue';
    const carried = GEAR_STEPS.twoHand.reduce((a, s) => a + W[s], 0) * lv(two);
    if (M.danger.gearPartPm({ weapon: two }, M.ITEMS) !== carried) return 'a two-handed weapon carries ' + M.danger.gearPartPm({ weapon: two }, M.ITEMS) + ', not the off-hand\'s weight too (' + carried + ')';
    /* the blow, through hurt: on the scale THE AMOUNT PIPELINE (src/core/hunt/amount.js, lane/stage3-pipeline) reads the gear part in the
       hero's rating, the reference company's (the ground's gear Level at its refLevel) a gap of 0; off the scale the old chain never reads it */
    const tier = GEAR_STEPS.tierSteps, again = (POWER.groundGearPm - 1000) / 1000, steps = Math.round(tier * (POWER.weightGearPm / 1000 + again)), ratio = Math.pow(1 + DANGER.powerStep, steps);
    /* (a hunting ground counts the gear part once more, against its own kit: amount.js gearAgainSteps) */
    if (steps < 10) return 'CONTROL: a tier is ' + steps + ' power steps';
    const ref = 1000 * gl, up1 = 1000 * (gl + tier), dn1 = 1000 * (gl - tier), L0 = DANGER_GROUNDS.muster_barrows.refLevel;
    const rng = { chance: () => false, int: (a) => a };
    const instOn = (risk, id) => ({ world: { risk, units: [] }, ground: { id }, monsters: M.MONSTERS, tier: null });
    const blow = (inst, from, to, n) => M.hunt.damage.hurt(inst, { ...to, alive: true, hp: 1e9, maxHp: 1e9 }, n, from, null, null, rng).dmg;
    const heroAt = (g) => ({ side: 'hero', id: 1, gearPm: g, armorGearPm: g, wardPm: g, heroLv: L0 });
    const rat = { side: 'mon', id: 2, kind: 'rat' };
    const N = 100000;
    if (blow(instOn('', 'muster_barrows'), heroAt(up1), rat, N) !== blow(instOn('', 'muster_barrows'), heroAt(ref), rat, N)) return 'off the scale the gear part moved the blow';
    const base = blow(instOn('steady', 'muster_barrows'), heroAt(ref), rat, N);
    const tr = {};
    M.amount.blowAmount(instOn('steady', 'muster_barrows'), { source: heroAt(ref), target: rat, mean: N, el: 1000, rng, trace: tr });
    if (tr.steps !== 0) return 'at the ground\'s gear Level the reference company is ' + tr.steps + ' steps from the ground';
    const up = blow(instOn('steady', 'muster_barrows'), heroAt(up1), rat, N) / base;
    if (Math.abs(up - ratio) > 6e-4) return 'a tier of gear on the scale moved the blow x' + up + ', not x' + ratio;
    const back = blow(instOn('steady', 'muster_barrows'), heroAt(dn1), rat, N) / base;
    /* ONE-SIDED (lane/econ-levers): under the hero's Level a gear step counts weightGearBelowPm (src/core/bands.js ratingPm) */
    const below = Math.pow(1 + DANGER.powerStep, Math.round(tier * (POWER.weightGearBelowPm / 1000 + again)));
    if (!(POWER.weightGearBelowPm > 0 && POWER.weightGearBelowPm < POWER.weightGearPm)) return 'CONTROL: the weight under the base is ' + POWER.weightGearBelowPm + ', not under the weight over it';
    if (Math.abs(back - 1 / below) > 6e-4) return 'a tier back moved the blow x' + back + ', not x' + 1 / below + ' (weightGearBelowPm)';
    /* at the hero, with no cap: a Tempering cut on the hero and a tier of armor, each its own steps */
    const atHero = (g) => blow(instOn('steady', 'muster_barrows'), rat, heroAt(g), N);
    if (Math.abs(atHero(up1) / atHero(ref) - 1 / ratio) > 6e-4) return 'a tier of armor moved the blow at the hero x' + atHero(up1) / atHero(ref) + ', not x' + 1 / ratio;
    /* in play: the unit carries the snapshot's gear part at every boundary */
    const ms = party(M, { risk: 'steady', danger: 0 }).map((m) => ({ ...m, snapshot: () => ({ acc: 900, maxHit: 12, def: 1, gearPm: up1 }) }));
    const ground = groundRow(), grid = gridOf(M);
    const r = M.cs.simulateHuntInstance({ world: null, nextSwingAtMs: T0, members: ms },
      { tickMs: 2000, seed: (d, i) => M.rng.hashSeed('power', 1, d, i), monsters: M.MONSTERS, ground, grid, toMs: T0 + 30000 });
    const hs = (r.world && r.world.units || []).filter((u) => u.side === 'hero');
    if (!hs.length) return 'CONTROL: no hero in the world';
    if (!hs.every((u) => u.gearPm === up1)) return 'a hero unit carries a gear part of ' + hs.map((u) => u.gearPm);
    /* the browser's peer: the frozen row the server hands it carries the same gear part (member.js frozenOf -> frozenSide) */
    const side = M.member.memberSide({ key: 'a', seat: 0, equipment: IRON, skills: {}, levelXp: 0, hp: 100, gold: 0, hero: { role: 'melee_dps', slots: [] } }, { items: M.ITEMS });
    const fr = M.member.frozenOf(side, [], 0, M.MONSTERS), peer = M.member.frozenSide({ key: 'a', seat: 0, unitId: 1, frozen: fr }).member.snapshot();
    if (peer.gearPm !== snap.gearPm) return 'the browser\'s peer fights at a gear part of ' + peer.gearPm + ', the server\'s ' + snap.gearPm;
    return null;
  },
  skill(M) {
    const { DANGER, DANGER_GROUNDS, POWER } = M.dangerData;
    /* the career's skill at Level 60 on the Level clock (stage 7: src/core/bands.js skillLevelPm; at the data's pace it is 60) */
    const B = M.bands, L = 60;
    let v0 = 1;
    while (B.skillLevelPm('melee', v0 + 1) <= 1000 * L) v0++;
    const line = [L, v0];
    if (B.skillLevelPm('melee', v0) !== 1000 * L) return 'CONTROL: no melee skill reads Level 60 on the clock (' + v0 + ' reads ' + B.skillLevelPm('melee', v0) + ')';
    const IRON = { weapon: 'iron_sword', helmet: 'iron_helm', body: 'iron_platebody', pants: 'iron_platelegs', boots: 'iron_boots' };
    const { eq, setBonus, profile } = M.member.loadoutOf(IRON, M.ITEMS);
    const snapAt = (melee) => M.member.heroSnapshot({ skills: { melee: M.xp.skillXpForLevel('melee', melee), defense: 0 }, levelXp: M.xp.charXpForLevel(L) },
      { eq, equipment: IRON, items: M.ITEMS, bonus: () => 0, setBonus, profile });
    if (snapAt(line[1]).level !== L) return 'CONTROL: the snapshot is at Level ' + snapAt(line[1]).level;
    if (snapAt(line[1]).skillGapPm !== 0) return 'a hero on its career line carries a skill gap of ' + snapAt(line[1]).skillGapPm;
    const behind = snapAt(line[1] - 6), want = B.skillLevelPm('melee', line[1] - 6) - 1000 * L;
    if (!(want < 0) || behind.skillGapPm !== want) return 'a hero 6 skill under its line carries ' + behind.skillGapPm + ', the line says ' + want;
    /* THE SKILL PARTS (owner 2026-12-24, "as strong as a gear tier"), by hand from the snapshot: 2 steps a level over the usual skill,
       with no end (owner 2026-12-25), and under it for the first ten, a quarter step past them; worn +skill whole on top. The usual one: all of the Level for a weapon and 35% of it for Defense, 75%
       and all of it behind a shield; a spellbook is no shield */
    const heroWith = (worn, skills) => {
      const o = M.member.loadoutOf(worn, M.ITEMS);
      return M.member.heroSnapshot({ skills: Object.fromEntries(Object.entries(skills).map(([k, v]) => [k, M.xp.skillXpForLevel(k, v)])), levelXp: M.xp.charXpForLevel(L) },
        { eq: o.eq, equipment: worn, items: M.ITEMS, bonus: () => 0, setBonus: o.setBonus, profile: o.profile });
    };
    const TANK = { ...IRON, shield: 'ironbound_shield' }, MAGE = { weapon: 'oak_wand', shield: 'oak_spellbook' };
    for (const [who, worn, skills, off, def] of [
      ['a sword at its Level', IRON, { melee: 60, defense: 21 }, 0, 0],
      ['a sword and shield at 75% of its Level', TANK, { melee: 45, defense: 60 }, 0, 0],
      ['a wand and spellbook at its Level', MAGE, { magic: 60, defense: 21 }, 0, 0],
      ['a sword 10 up, Defense 10 up', IRON, { melee: 70, defense: 31 }, 20000, 20000],
      ['a sword 4 down', IRON, { melee: 56, defense: 21 }, -8000, 0],
      ['a tank 5 up, Defense 5 down', TANK, { melee: 50, defense: 55 }, 10000, -10000],
      ['a sword 30 up', IRON, { melee: 90, defense: 21 }, 60000, 0],
      ['a sword, Defense 30 up', IRON, { melee: 60, defense: 51 }, 0, 60000],
      ['a style switcher, Melee 1', IRON, { melee: 1, defense: 21 }, -32250, 0]]) {
      const s = heroWith(worn, skills);
      if (s.skillOffPm !== off || s.skillDefPm !== def) return who + ' carries skill parts ' + s.skillOffPm + ' and ' + s.skillDefPm + ', want ' + off + ' and ' + def;
    }
    const towerId = Object.keys(M.ITEMS).find((k) => M.ITEMS[k].towerKey && M.ITEMS[k].magicPlus === 4);
    if (!towerId) return 'CONTROL: no Tower weapon gives + 4 Magic';
    if (heroWith({ weapon: towerId }, { magic: 75, defense: 21 }).skillOffPm !== 30000 + 8000) return 'a worn + 4 Magic on 15 levels over is not whole: ' + heroWith({ weapon: towerId }, { magic: 75, defense: 21 }).skillOffPm;
    /* the blow, through hurt, at the ground's gear Level so only the skill parts move it: the weapon's on what the hero lands, Defense on what it takes */
    const gl = DANGER_GROUNDS.muster_barrows.gearLevel, gap = -20000, ratio = Math.pow(1 + DANGER.powerStep, gap / 1000);
    const rng = { chance: () => false, int: (a) => a };
    const instOn = (risk) => ({ world: { risk, units: [] }, ground: { id: 'muster_barrows' }, monsters: M.MONSTERS, tier: null });
    const blow = (inst, from, to, n) => M.hunt.damage.hurt(inst, { ...to, alive: true, hp: 1e9, maxHp: 1e9 }, n, from, null, null, rng).dmg;
    const heroAt = (off, def = 0) => ({ side: 'hero', id: 1, heroLv: DANGER_GROUNDS.muster_barrows.entryLevel, gearPm: 1000 * gl, armorGearPm: 1000 * gl, wardPm: 1000 * gl, skillGapPm: 0, skillOffPm: off, skillDefPm: def }); /* at the entry: only the skill parts move it */
    const rat = { side: 'mon', id: 2, kind: 'rat' };
    const N = 100000, S = instOn('steady'), base = blow(S, heroAt(0), rat, N), taken = blow(S, rat, heroAt(0), N);
    if (blow(instOn(''), heroAt(gap), rat, N) !== blow(instOn(''), heroAt(0), rat, N)) return 'off the scale the skill part moved the blow';
    if (Math.abs(blow(S, heroAt(gap), rat, N) / base - ratio) > 6e-4) return 'a weapon skill part of -20 moved the blow x' + blow(S, heroAt(gap), rat, N) / base + ', not x' + ratio;
    if (blow(S, heroAt(0, gap), rat, N) !== base) return 'the Defense skill part moved the blow the hero lands';
    if (Math.abs(blow(S, rat, heroAt(0, gap), N) / taken - 1 / ratio) > 6e-4) return 'a Defense skill part of -20 moved the blow at the hero x' + blow(S, rat, heroAt(0, gap), N) / taken + ', not x' + 1 / ratio;
    if (blow(S, rat, heroAt(gap), N) !== taken) return 'the weapon skill part moved the blow at the hero';
    /* in play and on the browser's peer: the unit carries them */
    const parts = { skillGapPm: -6000, skillOffPm: 7000, skillDefPm: -3000 }, same = (o) => Object.keys(parts).every((k) => o[k] === parts[k]);
    const ms = party(M, { risk: 'steady', danger: 0 }).map((m) => ({ ...m, snapshot: () => ({ acc: 900, maxHit: 12, def: 1, gearPm: 0, ...parts }) }));
    const r = M.cs.simulateHuntInstance({ world: null, nextSwingAtMs: T0, members: ms },
      { tickMs: 2000, seed: (d, i) => M.rng.hashSeed('skill', 1, d, i), monsters: M.MONSTERS, ground: groundRow(), grid: gridOf(M), toMs: T0 + 30000 });
    const hs = (r.world && r.world.units || []).filter((u) => u.side === 'hero');
    if (!hs.length || !hs.every(same)) return 'a hero unit carries ' + JSON.stringify(hs.map((u) => [u.skillGapPm, u.skillOffPm, u.skillDefPm]));
    const side = M.member.memberSide({ key: 'a', seat: 0, equipment: IRON, skills: { melee: M.xp.skillXpForLevel('melee', line[1] - 6), defense: M.xp.skillXpForLevel('defense', 30) }, levelXp: M.xp.charXpForLevel(L), hp: 100, gold: 0, hero: { role: 'melee_dps', slots: [] } }, { items: M.ITEMS });
    const fr = M.member.frozenOf(side, [], 0, M.MONSTERS), peer = M.member.frozenSide({ key: 'a', seat: 0, unitId: 1, frozen: fr }).member.snapshot(), mine = side.member.snapshot(side.member.state);
    if (!mine.skillOffPm || !mine.skillDefPm) return 'CONTROL: the server hero has no skill parts';
    for (const k of Object.keys(parts)) if (peer[k] !== mine[k]) return 'the browser\'s peer fights at ' + k + ' ' + peer[k] + ', the server\'s ' + mine[k];
    return null;
  },
  /* A GROUND PAYS ITS ROWS AT ITS OWN COIN LEVEL (src/data/ground-rates.js) and its drop table as written at the reference, at every step and party size,
     and nothing else stands between them */
  coinlevel(M) {
    const { DANGER, DANGER_GROUNDS, PAY } = M.dangerData;
    const COIN = (1 + M.wageData.WAGE.payStepCoin) * (1 + DANGER.powerStep) - 1;
    for (const [gid, row] of Object.entries(DANGER_GROUNDS)) {
      const g = M.grounds.HUNT_GROUNDS[gid];
      if (!g) return 'CONTROL: scale ground ' + gid + ' has no ground row';
      for (const s of [0, row.floorStep, row.refStep, row.topStep]) {
        /* at the ground's own coin level (lane/scale-early-grounds: DANGER_GROUNDS coinPm, danger.js coinLevelOf), else PAY.coinPm */
        /* the coin ratio at the gap: the wage's at and over the reference, PAY.coinBelow under it to PAY.coinFloor (lane/a29-econ) */
        const gap = Math.min(PAY.gapMax, row.topStep - row.refStep, s - row.refStep);
        const ratio = gap >= 0 ? M.danger.gapPayRatio(gap, COIN) : Math.max(PAY.coinFloor, Math.pow((1 + PAY.coinBelow) * (1 + DANGER.powerStep), gap));
        const base = coinShareOf(M, g, row, s) * ratio * (Number.isInteger(row.coinPm) ? row.coinPm : PAY.coinPm);
        for (const h of [1, 4]) {
          const got = M.danger.dangerDial(g, s, h).coinPm / (base * M.danger.wholePullPay(g, s, h));   // (a small company's whole monsters: the case small)
          if (Math.abs(got - 1) > 1e-9) return gid + ' at step ' + s + ' (' + h + ' heroes) pays a kill x' + got + ' of its row\'s coin at its level';
        }
        /* its drop table at the reference step, for a lone hero and a four: the table as written, x the same ratio */
        for (const h of [1, 4]) {
          const dropAt = M.danger.dangerDial(g, row.refStep, h).dropPm / (1000 * M.danger.wholePullPay(g, row.refStep, h));
          if (Math.abs(dropAt - 1) > 1e-9) return gid + ' at its reference step (' + h + ' heroes) drops x' + dropAt + ' of its table';
        }
      }
    }
    return null;
  },
  /* (designer, lane/qa11-design2) UNDER THE FLOOR A KILL'S COIN NEVER PAYS OVER THE FLOOR'S: the pull thins under Depth 1 (a lone hero on Careful at
     Muster Barrows stands 400 steps under it) and its coin share grew with it, while PAY.coinFloor held: 2.3x the floor's coin a kill, 1.27 of a
     Level 30's own ground (FG-1). At and over the floor the dial is what it was */
  underfloor(M) {
    const { DANGER_GROUNDS } = M.dangerData;
    let thinned = 0;
    for (const [gid, row] of Object.entries(DANGER_GROUNDS)) {
      const g = M.grounds.HUNT_GROUNDS[gid];
      if (!g) return 'CONTROL: scale ground ' + gid + ' has no ground row';
      const at = M.danger.dangerDial(g, row.floorStep).coinPm, pull = (s) => M.danger.dangerDial(g, s).pull[0];
      for (let s = 0; s < row.floorStep; s++) {
        if (pull(s) < pull(row.floorStep)) thinned++;
        const got = M.danger.dangerDial(g, s).coinPm;
        if (got > at * (1 + 1e-9)) return gid + ': step ' + s + ', under the floor ' + row.floorStep + ', pays ' + (got / at).toFixed(2) + ' of the floor\'s coin a kill';
        const want = at * M.danger.coinDepthRatio(g, s) / M.danger.coinDepthRatio(g, row.floorStep);
        if (Math.abs(got / want - 1) > 1e-9) return gid + ': step ' + s + ' pays ' + got + ' of a row\'s coin, not the floor\'s share at its own depth ratio, ' + want;
        /* ...and its drops: a lone hero's kill at step 0 of the Barrows rolled twice the floor's table, more than the reference's */
        for (const h of [1, 4]) {
          const drop = M.danger.dangerDial(g, s, h).dropPm, floorDrop = M.danger.dangerDial(g, row.floorStep, h).dropPm;
          if (drop > floorDrop * (1 + 1e-9)) return gid + ': step ' + s + ' (' + h + ' heroes), under the floor ' + row.floorStep + ', drops ' + (drop / floorDrop).toFixed(2) + ' of the floor\'s table a kill';
        }
      }
    }
    return thinned ? null : 'CONTROL: no scale ground\'s pull thins under its floor';
  },
  /* (systems audit, 2026-12-23) GOLD NEVER DROPS A DEPTH: from a ground's floor to its top an hour's coin is the depth ratio alone, for a four and for a small
     company, on every scale ground and the world boss's room. A kill's coin read the as-built pull, which rounds up at other steps than the one fought, so past one
     step on 23 grounds the same kills paid 14% to 33% less (Pyre Field 128, the Glade 82) */
  coin(M) {
    const { DANGER, DANGER_GROUNDS, EVENT_GROUNDS } = M.dangerData, D = M.danger;
    let apart = 0;
    for (const [gid, row] of Object.entries({ ...DANGER_GROUNDS, ...EVENT_GROUNDS })) {
      const g = M.grounds.HUNT_GROUNDS[gid] || M.worldBoss.WORLD_BOSS_GROUNDS[gid];
      if (!g) return 'CONTROL: scale ground ' + gid + ' has no ground row';
      const n0 = g.route.reduce((a, p) => a + g.pockets[p].spawns.length, 0) / g.route.length, built = (s) => Math.min(DANGER.pullMax, Math.round(n0 * Math.pow(1 + DANGER.pullStep, s)));
      for (const h of [1, 2, 3, 4]) {
        /* what a head's share of one pull's whole health pays (a small company's kill pays its share of the four's: the case small) */
        const hour = (s) => { const d = D.dangerDial(g, s, h); return (d.coinPm * d.pull[0]) / D.coinDepthRatio(g, s) / D.wholePullPay(g, s, h) / (d.pull[0] / D.dangerDial(g, s, 4).pull[0]); };
        for (let s = row.floorStep; s < row.topStep; s++) {
          if (h === 4 && built(s + 1) !== built(s) && D.dangerDial(g, s + 1).pull[0] === D.dangerDial(g, s).pull[0]) apart++;
          const got = hour(s + 1) / hour(s);
          if (Math.abs(got - 1) > 1e-9) return gid + ' (' + h + ' heroes): step ' + s + ' to ' + (s + 1) + ' moves an hour\'s coin x' + got.toFixed(3) + ' beside its depth ratio';
        }
      }
    }
    return apart > 10 ? null : 'CONTROL: the as-built pull grows where the one fought does not ' + apart + ' times';
  },
  loot(M) {
    const { DANGER, DANGER_GROUNDS, PAY } = M.dangerData;
    /* EVERY SCALE GROUND, each on its monster formula (lane/monster-roles-ford-wings): its pull is sized to the party, and its loot follows
       THAT pull, as a hand ground's follows its as-built one (a formula ground read the as-built pull until this lane: an hour's loot jumped
       where the two pulls round apart, Muster under 547, the Ford under 579) */
    let sizes = 0;
    for (const [gid, row] of Object.entries(DANGER_GROUNDS)) {
      const g = M.grounds.HUNT_GROUNDS[gid];
      if (!g) return 'CONTROL: scale ground ' + gid + ' has no ground row';
      const d = (s) => M.danger.dangerDial(g, s);
      if (Math.abs(d(row.refStep).dropPm - 1000) > 1e-9) return gid + ': the reference step drops ' + d(row.refStep).dropPm + ' permille of the table';
      /* an hour's loot: dropPm x the pull's size (a pull's length grows by the step's health, paid back in the ratio) */
      const hour = (s) => d(s).dropPm * d(s).pull[0];
      const want = (1 + PAY.payStepLoot) * (1 + DANGER.powerStep);
      for (let s = row.refStep; s < row.topStep; s++) {
        const got = hour(s + 1) / hour(s);
        if (Math.abs(got - want) > 1e-9) return gid + ': step ' + s + ' to ' + (s + 1) + ': a pull\'s loot grew x' + got + ', not x' + want;
      }
      /* under the reference, an hour's loot is the depth ratio exactly, floored, whatever the pull's size */
      for (let s = row.floorStep; s < row.refStep; s++) {
        if (d(s + 1).pull[0] !== d(s).pull[0]) sizes++;
        const r = hour(s) / hour(row.refStep), want2 = Math.max(PAY.floor, 1 / Math.pow(want, row.refStep - s));
        if (Math.abs(r / want2 - 1) > 1e-6) return gid + ': step ' + s + ' under the reference drops x' + r + ' of the reference pull\'s loot, want x' + want2;
      }
    }
    if (!sizes) return 'CONTROL: no scale ground\'s pull changes size under its reference';
    /* the kill's rolls read it: a row's chance x dropPm / 1000, a certainty untouched, never over 0.95 */
    const asked = [];
    const rng = { chance: (pp) => { asked.push(pp); return false; }, int: (a) => a };
    const mk = () => ({ family: 'sword', bonus: () => 0, weakness: () => ({ dropMult: 1 }), state: { stats: {}, gold: 0 }, hs: { tally: { kills: 0 } }, fx: {} });
    /* a monster whose table holds a certainty and a chance */
    const kind = Object.keys(M.MONSTERS).find((k) => { const dr = M.MONSTERS[k].drops || []; return dr.some((x) => x.ch >= 1) && dr.some((x) => x.ch > 0 && x.ch < 0.4); });
    if (!kind) return 'CONTROL: no monster drops a certainty beside a chance';
    const table = M.MONSTERS[kind].drops;
    const w = { units: [{ id: 1, side: 'hero', alive: true }, { id: 9, side: 'mon', kind, alive: true, hp: 0 }] };
    const rolls = (tier) => { asked.length = 0; M.rewards.rewardSwing(new Map([[1, mk()]]), [{ type: 'kill', u: 1, t: 9, atMs: 0 }], w, { rng, monsters: M.MONSTERS, ...(tier ? { tier } : {}) }); return asked.slice(0, table.length); };
    const plain = rolls(null), deep = rolls({ coinPm: 1000, dropPm: 2000 });
    if (plain.length !== table.length) return 'CONTROL: a ' + kind + ' kill rolled ' + plain.length + ' of its ' + table.length + ' rows';
    for (let i = 0; i < plain.length; i++) {
      const ch = table[i].ch, w2 = ch >= 1 ? 1 : Math.min(0.95, plain[i] * 2);
      if (Math.abs(deep[i] - w2) > 1e-12) return 'a row rolled at ' + deep[i] + ' with dropPm 2000, want ' + w2 + ' (plain ' + plain[i] + ')';
    }
    return null;
  },
  /* (lane/ledger-l1-l3, 19-power-ledger.md section 2 and L1) THE LEDGER'S CLAMP: a hero at Levels 10, 30, 60 and 200 reads the caps of
     section 2 (build 0.7 / 2.1 / 4.2 / 14; consumables 12 at every Level since the imbuements doubled, owner 2026-12-23), and what a hero FINDS never ramps (Tyler 2026-11-22: "I
     don't want to punish people who are theory crafting or getting lucky with drops"): the gear, synergy and meal slices have NO limit
     (Tyler 2026-12-25: "all these %'s should add up"), a Trait counts whole at Level 10 and beside any number of others. Rows of a ramping slice are written at full size and counted x ramp (a vow
     +18 / -8 nets 1.5 at Level 30, 10 at 200); the consumable slice clamps its gains and never its costs, the build slice its net; one key
     counts its largest; an ally's party-wide row reaches the hero whole, counted once; and on the scale the
     engine's power step reads the clamped steps on a blow at a monster (offense) and at the hero (defense), never off the scale. */
  ledger(M) {
    const { sliceCap, clampLedger, ledgerSteps } = M.ledger;
    const near = (a, b) => Math.abs(a - b) < 1e-9;
    const want = { 10: { build: 0.7, consumable: 12 }, 30: { build: 2.1, consumable: 12 }, 60: { build: 4.2, consumable: 12 }, 200: { build: 14, consumable: 12 }, 400: { build: 14 } };
    for (const [L, caps] of Object.entries(want)) {
      for (const s of ['gear', 'synergy', 'meal']) if (sliceCap(s, Number(L)) !== Infinity) return 'the ' + s + ' slice stops at ' + sliceCap(s, Number(L)) + ' at Level ' + L + ', and no card says so';
      for (const [s, c] of Object.entries(caps)) if (!near(sliceCap(s, Number(L)), c)) return 'Level ' + L + ' reads a ' + s + ' cap of ' + sliceCap(s, Number(L)) + ', not ' + c;
    }
    if (M.ledgerData.ramp(100) !== 0.5 || M.ledgerData.ramp(250) !== 1 || M.ledgerData.ramp(0) !== 0) return 'the ramp is not min(1, L / 200)';
    const g = (steps, key, o = {}) => ({ slice: 'gear', raises: 'offense', steps, key, ...o });
    const off = (rows, L) => clampLedger(rows, L).offense;
    if (!near(off([g(10, 'a'), g(10, 'b')], 10), 20)) return 'two Traits at Level 10 read ' + off([g(10, 'a'), g(10, 'b')], 10) + ', not whole (20): found gear was scaled by Level';
    if (!near(off([g(10, 'a'), g(10, 'b'), g(10, 'c')], 200), 30)) return 'three Traits of 10 read ' + off([g(10, 'a'), g(10, 'b'), g(10, 'c')], 200) + ', not their sum';
    if (!near(off([g(7, 'a'), g(10, 'a')], 200), 10)) return 'two Traits of one key stacked: ' + off([g(7, 'a'), g(10, 'a')], 200);
    if (!near(clampLedger([{ slice: 'meal', raises: 'offense', steps: 11 }], 10).offense, 11)) return 'a meal was scaled by Level or held';
    if (sliceCap('clan', 200) !== 0 || clampLedger([{ slice: 'clan', raises: 'offense', steps: 4 }], 200).offense !== 0) return 'the clan slice counts before clans ship';
    /* a trade (Hask's Bargain): its gain whole, its cost whole */
    const trade = clampLedger([g(18, 'bargain'), g(-10, 'bargain', { raises: 'defense' })], 60);
    if (!near(trade.offense, 18) || !near(trade.defense, -10)) return 'a trade at Level 60 reads ' + JSON.stringify(trade) + ', not its gain and its cost whole';
    const k = (steps, key) => ({ slice: 'consumable', raises: 'offense', steps, key });
    if (!near(off([k(9, 'a'), k(9, 'b'), k(-6, 'c')], 200), 6)) return 'a gains-only slice clamped its cost (' + off([k(9, 'a'), k(9, 'b'), k(-6, 'c')], 200) + ', not 12 - 6)';
    /* the build slice: the net, x ramp; a vow (+18 / -8) lands at 10 at full size and 1.5 at Level 30; two at the cap; a net cost never clamped */
    const b = (steps, key) => ({ slice: 'build', raises: 'offense', steps, key });
    if (!near(off([b(18, 'v1'), b(-8, 'v1c')], 200), 10)) return 'a vow at Level 200 nets ' + off([b(18, 'v1'), b(-8, 'v1c')], 200) + ', not 10';
    if (!near(off([b(18, 'v1'), b(-8, 'v1c')], 30), 1.5)) return 'a vow at Level 30 nets ' + off([b(18, 'v1'), b(-8, 'v1c')], 30) + ', not 1.5 (its numbers x ramp)';
    if (!near(off([b(18, 'v1'), b(18, 'v2'), b(-8, 'c1'), b(-8, 'c2')], 200), 14)) return 'two vows were not held to the build cap 14';
    if (!near(off([b(-20, 'c')], 200), -20)) return 'a net build cost was clamped';
    /* an ally's party row: whole, outside this hero's cap where its slice has one, counted once a key */
    const lent = g(7, 'boss', { scope: 'party', worn: false });
    const poured = { ...lent, slice: 'consumable' };
    if (!near(off([k(12, 'a'), poured], 200), 19)) return 'an ally\'s party row took room in the hero\'s own cap: ' + off([k(12, 'a'), poured], 200);
    if (!near(off([g(4, 'boss'), lent], 200), 7) || !near(off([g(10, 'boss'), lent], 200), 10)) return 'a party row and the hero\'s own of one key both counted';
    if (clampLedger([{ slice: 'luck', raises: 'offense', steps: 9 }, { slice: 'gear', raises: 'speed', steps: 9 }, g(NaN, 'x')], 200).offense !== 0) return 'a row of no slice, channel or number counted';
    if (ledgerSteps({ heroLv: 200 }, 'offense') !== 0) return 'a unit with no ledger read steps';
    /* in the engine: the power step reads the clamped steps */
    const { DANGER, DANGER_GROUNDS } = M.dangerData;
    const ref = 1000 * DANGER_GROUNDS.muster_barrows.gearLevel;
    const rng = { chance: () => false, int: (a) => a };
    const instOn = (risk) => ({ world: { risk, units: [] }, ground: { id: 'muster_barrows' }, monsters: M.MONSTERS, tier: null });
    const blow = (inst, from, to, n) => M.hunt.damage.hurt(inst, { ...to, alive: true, hp: 1e9, maxHp: 1e9 }, n, from, null, null, rng).dmg;
    const heroAt = (lv, ledger) => ({ side: 'hero', id: 1, gearPm: ref, armorGearPm: ref, wardPm: ref, heroLv: lv, ledger });
    const rat = { side: 'mon', id: 2, kind: 'rat' };
    const N = 100000, r = (s) => Math.pow(1 + DANGER.powerStep, s);
    const base = blow(instOn('steady'), heroAt(60), rat, N);
    const rows = [b(14, 'v')];
    /* off the scale too (Krell's Hall, the Burning Tower; amount.js chainSteps, 2026-12-22: they read no ledger row, so a Trait or a talent did nothing there) */
    const offBase = blow(instOn(''), heroAt(60), rat, N), offRow = blow(instOn(''), heroAt(60, rows), rat, N);
    if (Math.abs(offRow / offBase - r(near(off(rows, 60), 0) ? 0 : Math.round(off(rows, 60)))) > 0.001 || offRow === offBase) return 'the ledger stepped a blow off the scale by x' + offRow / offBase;
    const at60 = blow(instOn('steady'), heroAt(60, rows), rat, N) / base, at200 = blow(instOn('steady'), heroAt(200, rows), rat, N) / blow(instOn('steady'), heroAt(200), rat, N);
    if (Math.abs(at60 - r(4)) > 6e-4 || Math.abs(at200 - r(14)) > 6e-4) return 'the engine stepped a blow x' + at60 + ' at Level 60 and x' + at200 + ' at 200, not x' + r(4) + ' and x' + r(14);
    const def = [g(10, 'a', { raises: 'defense' })];
    const hit = blow(instOn('steady'), rat, heroAt(20, def), N) / blow(instOn('steady'), rat, heroAt(20), N);
    if (Math.abs(hit - 1 / r(10)) > 6e-4) return 'a defense Trait moved the blow at a Level 20 hero x' + hit + ', not x' + 1 / r(10);
    return null;
  },
  /* (R2, lane/r2-danger-falls) A FALL BACK NAMES ITS CAUSE, HOWEVER THE SETTLE IS CUT: a two-hero party planned on Bold far deeper than it
     can hold falls back and dies. Every fall and death's `danger` event names the seat of the hero that broke the pull off (the party's
     seats: syncUnit writes them, never persisted) and the kind of the monster whose blow did it, with the margin it read; cut into one
     window, into every 2 s swing (a blow and its break-off, a death and the next window's break-off, on either side of a cut: lowHero and
     lowBy ride the world) and at odd instants, the events are the same, and each cut's analyzer reports, folded window by window
     (report.js addReport), hold the same falls and deepest step, each hero the company's. */
  falls(M) {
    /* THE DEPTH THAT SHOWS BOTH (lane/refhero-recut, 2026-11-27): which step a two-hero Bold party both falls back from and dies at moves
       with the monster rows (the clock's REF_HERO moved every formula monster's aim: at 700 it now dies with no fall first), so the plan is
       the first of these steps whose uncut run shows a fall and a death, and every check below reads that plan */
    const span = 2 * 60000;
    const causes = (r) => r.danger.filter((e) => e.why === 'fall' || e.why === 'death');
    const both = (r) => causes(r).some((e) => e.why === 'fall') && causes(r).some((e) => e.why === 'death');
    let plan = null, uncut = null;
    for (const danger of [700, 650, 750, 600, 800]) {
      const p = { risk: 'bold', danger }, r = play(M, p, span, []);
      if (!uncut) uncut = r;
      if (both(r)) { plan = p; uncut = r; break; }
    }
    plan = plan || { risk: 'bold', danger: 700 };
    const cuts = [[], Array.from({ length: span / 2000 }, (_, i) => T0 + (i + 1) * 2000), [T0 + 9300, T0 + 11650, T0 + 20000, T0 + 41700, T0 + 63000]];
    const runs = [uncut, ...cuts.slice(1).map((c) => play(M, plan, span, c))];
    const one = causes(runs[0]);
    if (!one.some((e) => e.why === 'fall') || !one.some((e) => e.why === 'death')) return 'CONTROL: the deep Bold party ' + JSON.stringify(one.map((e) => e.why)) + ', not a fall back and a death';
    for (const e of one) {
      if (![0, 1].includes(e.hero)) return 'a ' + e.why + ' at ' + e.atMs + ' names hero ' + JSON.stringify(e.hero) + ', no seat of the party';
      if (!Object.prototype.hasOwnProperty.call(M.MONSTERS, e.monster)) return 'a ' + e.why + ' at ' + e.atMs + ' names monster ' + JSON.stringify(e.monster);
      if ((e.why === 'death') !== (e.low === 0)) return 'a ' + e.why + ' read a margin of ' + e.low;
    }
    if (new Set(one.map((e) => e.hero)).size < 2) return 'CONTROL: every fall named the same seat (' + one[0].hero + ')';
    for (const [i, r] of runs.entries()) if (JSON.stringify(causes(r)) !== JSON.stringify(one)) return 'cut ' + i + ' names the falls ' + JSON.stringify(causes(r)).slice(0, 240) + ' vs ' + JSON.stringify(one).slice(0, 240);
    const folded = runs.map((r) => {
      const acc = {};
      for (const win of r.windows) {
        const t = M.tally.tallyEvents(win.events, { heroes: win.heroes, kinds: win.kinds });
        for (const [id, h] of Object.entries(t.heroes)) acc[id] = M.tally.addTally(acc[id] || M.tally.emptyTally(), h);
      }
      return Object.values(acc).map((h) => JSON.stringify({ deep: h.report.deep, falls: h.report.falls }));
    });
    const want = JSON.stringify({ deep: plan.danger, falls: one.slice(-M.huntReport.HUNT_REPORT.fallsMax).map((e) => ({ at: e.atMs, from: e.step, to: e.to, hero: e.hero, pm: e.low, monster: e.monster })) });
    for (const [i, f] of folded.entries()) {
      if (!f.length || f.some((x) => x !== want)) return 'cut ' + i + '\'s reports fold to ' + f.join(' | ').slice(0, 300) + ', the falls ' + want.slice(0, 300);
    }
    /* THE BLOW IN ONE WINDOW, ITS BREAK-OFF IN THE NEXT (a swing's last sub-step, so rare in play that the cuts above need not meet it): two
       heroes struck in the pull, the second lower; the world through its encoding (seats are never persisted); the break-off names the
       LOWEST, by the monster that took it there */
    const mk = M.hunt['world-state'].makeUnit;
    /* blows: [[hero index, its HP after the blow (of 30), the dealer's index or null]]; answers the break-off's `danger` event */
    const split = (blows) => {
      const hs = [hero(M, 1, 12, 3, { hp: 30, maxHp: 30 }), hero(M, 3, 11, 3, { hp: 30, maxHp: 30 })];
      const ms = [mk({ id: 2, side: 'mon', kind: 'rat', pocket: 0, alive: true, hp: 10, maxHp: 10, target: 1, x: 13, y: 3, fx: 13, fy: 3, home: [13, 3], speed: 2400 }),
        mk({ id: 4, side: 'mon', kind: 'slime', pocket: 0, alive: true, hp: 10, maxHp: 10, target: 3, x: 10, y: 3, fx: 10, fy: 3, home: [10, 3], speed: 2400 })];
      const w0 = world(M, [...hs, ...ms], { leader: 1, phase: 'fight', routeIdx: 0,
        packs: [{ aggro: true, holder: 1, alive: true }, { aggro: false, holder: null, alive: true }, { aggro: false, holder: null, alive: true }] });
      M.danger.openDanger(w0, 'steady', 200);
      hs.forEach((h, i) => { h.seat = i; });
      for (const [i, hp, by] of blows) { hs[i].hp = hp; M.danger.noteHurt(instOf(M, w0), hs[i], by === null ? null : ms[by]); }
      const w1 = M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(w0))));
      const sc = subStep(0);
      M.pullcycle.runPhase(instOf(M, w1), sc);
      return sc.events.find((x) => x.type === 'danger') || null;
    };
    const lower = split([[0, 12, 0], [1, 3, 1]]);
    if (!lower || lower.why !== 'fall' || lower.low !== 100 || lower.hero !== 1 || lower.monster !== 'slime') return 'across a cut the break-off read ' + JSON.stringify(lower) + ', not seat 1 at 100 by the slime';
    const bare = split([[0, 12, 0], [1, 3, 1], [0, 2, null]]);
    if (!bare || bare.low !== 66 || bare.hero !== 0 || bare.monster !== 'unknown') return 'a blow with no dealer read ' + JSON.stringify(bare) + ', not seat 0 at 66 by no monster';
    return null;
  },
  down(M) {
    const run = (down, risk) => {
      const h = hero(M, 1, 14, 4, { hp: 30, maxHp: 30 });
      const m = M.hunt['world-state'].makeUnit({ id: 2, side: 'mon', kind: 'rat', pocket: 0, alive: true, hp: 10, maxHp: 10, target: null,
        x: 14, y: 3, fx: 14, fy: 3, home: [14, 3], speed: 2400 });
      const w = world(M, [h, m], { leader: 1, phase: 'travel', routeIdx: 0, nextId: 10,
        packs: [{ aggro: false, holder: null, alive: true, down }, { aggro: false, holder: null, alive: true }, { aggro: false, holder: null, alive: true }] });
      if (risk) M.danger.openDanger(w, risk, 0);
      w.density = 3;
      const inst = { ...instOf(M, w), makeUnit: M.worldstate.makeUnit };
      const sc = subStep(0);
      M.pullcycle.runPhase(inst, sc);
      return { w, inst, sc, living: w.units.filter((u) => u.side !== 'hero' && u.alive && u.pocket === 0).length };
    };
    const whole = run(0, 'steady');
    if (whole.w.phase !== 'fight') return 'CONTROL: the leader beside the pack did not pull it (' + whole.w.phase + ')';
    if (whole.living !== 3) return 'CONTROL: a whole pack was not re-formed at the step\'s size (' + whole.living + ' of 3)';
    const broken = run(1, 'steady');
    if (broken.w.phase !== 'fight') return 'CONTROL: the broken-off pack was not pulled again';
    if (broken.living !== 1) return 'a pack broken off with a monster down came back with ' + broken.living + ' standing: the dead stood up again';
    /* the count: a pack row that falls on the scale counts down, off the scale nothing is counted */
    const k = run(0, 'steady'), mon = k.w.units.find((u) => u.side !== 'hero' && u.alive);
    M.pullcycle.fallen(k.inst, mon, k.sc);
    if (k.w.packs[0].down !== 1) return 'a pack row fell on the scale and its pack counts ' + k.w.packs[0].down + ' down';
    const off = run(0, null), om = off.w.units.find((u) => u.side !== 'hero' && u.alive && u.pocket === 0);
    M.pullcycle.fallen(off.inst, om, off.sc);
    if (off.w.packs[0].down) return 'off the scale a fallen monster was counted down';
    /* a respawn stands the pack up whole */
    k.w.packs[0].alive = false;
    M.pullcycle.spawnPack(k.inst, 0, k.sc);
    if (k.w.packs[0].down) return 'a respawned pack still counts ' + k.w.packs[0].down + ' down';
    return null;
  },
  traitorder(M) {
    const real = traitOrderOf(M);
    const reds = traitOrderProblems(real);
    if (reds.length) return reds.slice(0, 4).join('; ');
    /* THE FIXTURES stand on the real tables with the craft taken out (so they still bite the day it ships), and two planted scale rows on
       the line the ruling draws, typed here as it is written: band 5 (the first that waits) and band 4 (the deepest that may open). Then
       the deepest real scale ground opened, one off the scale, and a hall on each side of the line */
    const deepest = Object.keys(real.danger).filter((id) => Object.hasOwn(M.grounds.HUNT_GROUNDS, id))
      .sort((a, b) => real.danger[b].gearLevel - real.danger[a].gearLevel)[0];
    const danger = { ...real.danger, planted_band5: { gearLevel: 5 * real.tierSteps }, planted_band4: { gearLevel: 5 * real.tierSteps - 1 } };
    const bandOf = (id) => Math.floor(danger[id].gearLevel / real.tierSteps);
    if (!deepest || bandOf(deepest) < 5) return 'CONTROL: no scale ground of band 5 or deeper (' + deepest + ') to open';
    const under = (o, bandIdOf) => Object.fromEntries(Object.entries(o).filter(([id, row]) => { const b = bandIdOf(id, row); return b !== null && Object.hasOwn(danger, b) && bandOf(b) < 5; }));
    const closed = { ...real, danger, open: under(real.open, (id) => id), openHalls: under(real.openHalls, (id, h) => (h && h.hall) || null),
      kinds: Object.fromEntries(Object.entries(real.kinds).filter(([k]) => !TRAIT_CRAFT_KINDS.includes(k))) };
    const plus = (id, row = M.grounds.HUNT_GROUNDS[id] || { id }) => ({ ...closed, open: { ...closed.open, [id]: row } });
    const deep = 'planted_band5', shallow = 'planted_band4', opened = plus(deep);
    /* five reports for the planted band 5 ground: `worn` on it, and no other ground's answer moved */
    const worn = (list, n = 5) => ({ ...opened, reports: (id) => (id === deep ? Array.from({ length: n }, (_, i) => ({ file: 'r' + i, worn: i === n - 1 ? list : ['ember_sword'] })) : real.reports(id)) });
    const held = [...traitOrderProblems(closed), ...traitOrderProblems(plus(shallow))];
    if (held.length) return 'CONTROL: the open grounds under band 5 (or a band 4 row) were refused: ' + held[0];
    if (!traitOrderProblems(opened).some((x) => x.startsWith(deep + ':'))) return 'a band 5 ground with no measurement opened before the Trait craft and passed';
    if (!real.gear.has('ember_sword') || !real.gear.has('fang_studs') || real.gear.has('wolfram_ring') || real.gear.has('coalbearers_sword')) return 'CONTROL: the open gear is not the drops and the Shop, without the craft bases and the Hearth Chest';
    const good = traitOrderProblems(worn(['ember_sword', 'fang_studs']));
    if (good.length) return 'a band 5 ground measured on open gear was refused: ' + good[0];
    for (const it of ['wolfram_ring', 'cerecloth_cloak', 'coalbearers_sword']) if (!traitOrderProblems(worn(['ember_sword', it])).some((x) => x.includes(it))) return 'a band 5 ground measured on ' + it + ' passed';
    if (!traitOrderProblems(worn(null)).length || !traitOrderProblems(worn([])).length) return 'a report that does not say what was worn passed';
    if (!traitOrderProblems(worn(['ember_sword'], 4)).length) return 'four reports of the five passed';
    if (!traitOrderProblems({ ...plus(deepest), reports: () => [] }).some((x) => x.startsWith(deepest + ':'))) return 'a band ' + bandOf(deepest) + ' ground (' + deepest + ') with no measurement opened before the Trait craft and passed';
    /* the craft: every kind a shipping row lets band 5 open; one kind 'later', or one kind missing, is no craft */
    const row = (ships) => ({ trade: 'artificing', stage: 'make', ships });
    const ships = (over) => ({ ...closed.kinds, ...Object.fromEntries(TRAIT_CRAFT_KINDS.map((k) => [k, row('v030')])), ...over });
    const lit = traitOrderProblems({ ...opened, kinds: ships({}) });
    if (lit.length) return 'with every Trait craft kind a shipping row, ' + deep + ' was still refused: ' + lit[0];
    if (!traitOrderProblems({ ...opened, kinds: ships({ cloak: row('later') }) }).length) return 'a Trait craft kind that ships later counted as shipped';
    const four = ships({});
    delete four.setting;
    if (!traitOrderProblems({ ...opened, kinds: four }).length) return 'four of the five Trait craft kinds counted as the craft (the setting is missing)';
    /* an open ground off the scale is unbanded: refused, never read as band 0 */
    if (!traitOrderProblems(plus('planted_off_scale', {})).some((x) => x.startsWith('planted_off_scale:'))) return 'an open ground off the scale passed with no band';
    /* a keyed hall is its pack's ground's band: a deep pack's hall open alone is refused, a shallow pack's passes */
    const hall = (on) => ({ ...closed, openHalls: { ...closed.openHalls, planted_hall: { id: 'planted_hall', hall: on } } });
    if (!traitOrderProblems(hall(deep)).some((x) => x.startsWith('planted_hall:'))) return 'the hall of a band ' + bandOf(deep) + ' ground opened and passed';
    if (traitOrderProblems(hall(shallow)).length) return 'CONTROL: the hall of ' + shallow + ' (band ' + bandOf(shallow) + ') was refused';
    return null;
  },
};

const MUTANTS = [
  /* lane/foundations-block: the skill part and loot by depth */
  { name: 'the weapon skill never reaches a blow at a monster', case: 'skill', edits: [['src/core/hunt/amount.js', 'gearPm: int(u.gearPm), skillPm: int(u.skillOffPm) });', 'gearPm: int(u.gearPm) });']] },
  { name: 'the Defense skill never reaches a blow at the hero', case: 'skill', edits: [['src/core/hunt/amount.js', 'skillPm: int(u.skillDefPm) });', 'skillPm: 0 });']] },
  { name: 'a blow at the hero reads its weapon skill', case: 'skill', edits: [['src/core/hunt/amount.js', 'skillPm: int(u.skillDefPm) });', 'skillPm: int(u.skillOffPm) });']] },
  { name: 'the snapshot reads the skill, not its Level on the line', case: 'skill', edits: [['src/core/member.js', 'const skillGapPm = skillLv === null ? 0 : skillLv - 1000 * level;', 'const skillGapPm = 0;']] },
  { name: 'a hero behind a shield is held to the whole Level', case: 'skill', edits: [['src/core/member.js', 'usualSkillPm(kind, level, worn.shielded)', 'usualSkillPm(kind, level, false)']] },
  { name: 'a spellbook counts as a shield', case: 'skill', edits: [['src/core/worn-effects.js', 'shielded: holdsShield(c.equipment, c.items)', 'shielded: !!(c.equipment && c.equipment.shield)']] },
  { name: 'worn +skill never reaches the rating', case: 'skill', edits: [['src/core/member.js', 'usualSkillPm(kind, level, worn.shielded), skillPlusOf(c.eq, skill))', 'usualSkillPm(kind, level, worn.shielded), 0)']] },
  { name: 'training past ten levels over the usual counts a quarter', case: 'skill', edits: [['src/core/bands.js', 'far = Math.max(0, -gap - 1000 * POWER.skillFullLevels);', 'far = Math.sign(-gap) * Math.max(0, Math.abs(gap) - 1000 * POWER.skillFullLevels);']] },
  { name: 'a skill far under the usual counts whole', case: 'skill', edits: [['src/core/bands.js', 'far * POWER.weightSkillPastPm', 'far * POWER.weightSkillPm']] },
  { name: 'the unit never carries the skill parts', case: 'skill', edits: [['src/core/worn-effects.js', 'for (const k of HERO_NUMBERS) u[k]', "for (const k of HERO_NUMBERS) if (!/^skill(Off|Def)Pm$/.test(k)) u[k]"]] },
  { name: 'the browser\'s peer fights with no skill part', case: 'skill', edits: [['src/core/worn-effects.js', 'HERO_NUMBERS.map((k) => [k, snap', 'HERO_NUMBERS.filter((k) => !/^skill(Off|Def)Pm$/.test(k)).map((k) => [k, snap']] },
  { name: 'loot does not follow depth', case: 'loot', edits: [['src/core/hunt/danger.js', 'const dropPmAt = (ground, s, n) => ((1000 * pullAt(n, refOf(ground))) / pullAt(n, paidOn(ground, s))) * depthRatio(ground, s, LOOT_STEP);', 'const dropPmAt = (ground) => 1000;']] },
  { name: 'a kill under the floor pays the thin pull\'s coin', case: 'underfloor', edits: [['src/core/hunt/danger.js', 'const row = groundRow(ground), at = paidOn(ground, s);', 'const row = groundRow(ground), at = s;']] },
  { name: 'a formula ground\'s coin follows the as-built pull', case: 'coin', edits: [['src/core/hunt/danger.js', "if (!row || row.monsters !== 'formula' || !Number.isInteger(row.refLevel)) return n0 / pullAt(n0, at);", 'return n0 / pullAt(n0, at);']] },
  { name: 'the one-boss room shares its coin out', case: 'coin', edits: [['src/core/hunt/danger.js', '(row.onePull ? 1 : pullAt(four, ref) / pullAt(four, at))', '(pullAt(four, ref) / pullAt(four, at))']] },
  { name: 'coin leaves the level it was measured at', case: 'coinlevel', edits: [['src/core/hunt/danger.js', 'return (n0 / pullAt(n0, ref)) * (row.onePull', 'return (row.onePull']] },
  { name: 'a kill under the floor drops the thin pull\'s table', case: 'underfloor', edits: [['src/core/hunt/danger.js', '/ pullAt(n, paidOn(ground, s))) * depthRatio', '/ pullAt(n, s)) * depthRatio']] },
  { name: 'the floor\'s share reads the reference\'s pull', case: 'coinlevel', edits: [['src/core/hunt/danger.js', 'return row ? Math.max(s, row.floorStep) : s;', 'return row ? Math.max(s, row.refStep) : s;']] },
  /* (lane/monster-roles-ford-wings) a formula ground's loot reads the as-built pull, not the one it fights */
  { name: 'a formula ground\'s loot follows the as-built pull', case: 'loot', edits: [['src/core/hunt/danger.js', '  dial.dropPm = dropPmAt(ground, s, nf) * wholePullPay(ground, refOf(ground), heroes);\n', '']] },
  { name: 'loot pays the step a pull, not an hour', case: 'loot', edits: [['src/core/hunt/danger.js', 'const LOOT_STEP = (1 + PAY.payStepLoot) * (1 + DANGER.powerStep) - 1;', 'const LOOT_STEP = PAY.payStepLoot;']] },
  { name: 'a bigger pull drops more of the table', case: 'loot', edits: [['src/core/hunt/danger.js', 'const dropPmAt = (ground, s, n) => ((1000 * pullAt(n, refOf(ground))) / pullAt(n, paidOn(ground, s))) * depthRatio(ground, s, LOOT_STEP);', 'const dropPmAt = (ground, s) => 1000 * depthRatio(ground, s, LOOT_STEP);']] },
  { name: 'the kill\'s rolls never read the depth', case: 'loot', edits: [['src/core/hunt-rewards.js', 'rollDropTable(row.drops, { depthPm, dropMult:', 'rollDropTable(row.drops, { dropMult:']] },
  { name: 'depth scales a certainty', case: 'loot', edits: [['src/core/drops.js', '  if (row.ch >= 1) return Math.min(1, row.ch);\n', '']] },
  /* lane/moves-pass-1: the holder's line */
  { name: 'the holder reads the stance\'s own line', case: 'holder', edits: [['src/core/hunt/danger.js', 'const marginOf = (pm, seat, hs) => (hs !== null && seat === hs && pm < 1000 ?', 'const marginOf = (pm, seat, hs) => (false && hs !== null && seat === hs && pm < 1000 ?']] },
  { name: 'the margin keeps the lowest HP, not the hero furthest under its line', case: 'holder', edits: [['src/core/hunt/danger.js', '  if (marginOf(pm, seat, hs) >= marginOf(w.low, w.lowHero, hs)) return;\n', '  if (pm >= w.low) return;\n']] },
  { name: 'a fall back names the margin, not the HP the hero reached', case: 'holder', edits: [['src/core/hunt/danger.js', "{ step: from, to: w.danger, low, why,", "{ step: from, to: w.danger, low: margin, why,"]] },
  { name: 'the holder climbs on the stance\'s own line', case: 'holder', edits: [['src/core/hunt/danger.js', '  } else if (margin >= st.cleanPm) {', '  } else if (low >= st.cleanPm) {']] },
  { name: 'the break-off reads the HP, not the margin', case: 'holder', edits: [['src/core/hunt/danger.js', 'return inst.world.low < line && (st.breakOff === false || marginPm(inst) < line);', 'return inst.world.low < line;']] },
  { name: 'Bold\'s last line reads the holder\'s margin: a tank stands under it to the blow that kills', case: 'holder', edits: [['src/core/hunt/danger.js', '(st.breakOff === false || marginPm(inst) < line)', 'marginPm(inst) < line']] },
  { name: 'the step never climbs', case: 'rule', edits: [['src/core/hunt/danger.js', "why = 'climb'; to = from + w.climb;", "why = 'climb'; to = from;"]] },
  { name: 'the climb never doubles', case: 'rule', edits: [['src/core/hunt/danger.js', 'w.climb = Math.min(CLIMB.climbMax, w.climb * 2);', 'w.climb = 1;']] },
  { name: 'a fall back keeps the doubled climb', case: 'rule', edits: [['src/core/hunt/danger.js', 'w.climb = 1; w.clean = 0; w.cool = CLIMB.coolPulls;', 'w.clean = 0; w.cool = CLIMB.coolPulls;']] },
  { name: 'no cool-down after a fall back', case: 'rule', edits: [['src/core/hunt/danger.js', '  if (cooling) w.cool -= 1;\n', '  if (cooling) w.cool = 0;\n']] },
  { name: 'a clean pull in the cool-down counts', case: 'rule', edits: [['src/core/hunt/danger.js', '    if (!cooling && cleared) {\n      w.clean += 1;', '    if (cleared) {\n      w.clean += 1;']] },
  { name: 'the fall back ignores the stance\'s trigger', case: 'rule', edits: [['src/core/hunt/danger.js', 'if (low <= 0 || margin < st.fallPm) {', 'if (low <= 0) {']] },
  { name: 'a death falls no further than a fall back', case: 'rule', edits: [['src/core/hunt/danger.js', 'to = from - (low <= 0 ? CLIMB.deathSteps : CLIMB.fallSteps);', 'to = from - CLIMB.fallSteps;']] },
  { name: 'the clean run does not survive a settle cut', case: 'trace', edits: [['src/core/hunt/danger.js', "['climb', 'int'], ['clean', 'int'], ['low', 'int'],", "['climb', 'int'], ['low', 'int'],"]] },
  { name: 'the climb does not survive a settle cut', case: 'trace', edits: [['src/core/hunt/danger.js', "['danger', 'int'], ['climb', 'int'], ['clean', 'int'],", "['danger', 'int'], ['clean', 'int'],"]] },
  { name: 'the margin is never read where HP falls', case: 'trace', edits: [['src/core/hunt/damage.js', '  if (!isMonster(target) && r.dmg > 0 && !refuses) noteHurt(inst, target, source);\n', '']] },
  { name: 'the engine never opens the plan', case: 'trace', edits: [['src/core/combat-sim.js', '          if (plan) openDanger(world, plan.risk, tier.step);\n', '']] },
  { name: 'a hunt with no stance opens on one', case: 'off', edits: [['src/core/hunt/fight-plan.js', '  const plan = riskOf(lead);', "  const plan = riskOf(lead) || { risk: 'steady', step: 0 };"]] },
  { name: 'the regroup never waits for readiness', case: 'ready', edits: [['src/core/hunt/danger.js', 'return heroes.every((h) => !h.alive || h.hp * 1000 >= DANGER.readyPm * h.maxHp);', 'return heroes.length >= 0;']] },
  { name: 'readiness is read off the scale too', case: 'ready', edits: [['src/core/hunt/danger.js', '  if (!dangerOn(inst.world)) return true;\n  return heroes.every', '  return heroes.every']] },
  { name: 'a death leaves the stance as it was', case: 'rule', edits: [['src/core/hunt/danger.js', "  if (why === 'death' && own(RISKS, st.afterDeath) && !own(DANGER_GROUNDS, inst.ground.id)) w.risk = st.afterDeath;\n", '']] },
  { name: 'a killing blow kills on Careful and Steady', case: 'nodeath', edits: [['src/core/hunt/damage.js', '  stanceSave(inst, target, r);\n', '']] },
  { name: 'Bold never dies either', case: 'nodeath', edits: [['src/core/hunt/danger.js', ' || RISKS[stanceOf(inst)].breakOff === false) return;', ') return;']] },
  { name: 'monsters swing on after a hero is under the line', case: 'breakoff', edits: [['src/core/hunt/damage.js', '      if (breaksOff(inst)) continue;\n', '']] },
  { name: 'a pull is never broken off', case: 'breakoff', edits: [['src/core/hunt/pull-cycle.js', '    } else if (breaksOff(inst)) breakOff(inst, sc);\n', '    }\n']] },
  { name: 'the broken-off pack stays on the party', case: 'breakoff', edits: [['src/core/hunt/pull-cycle.js', '  for (let p = 0; p < w.packs.length; p++) if (w.packs[p].aggro) resetPack(inst, p, sc, sc.atMs + DANGER.woundsMs);\n  for (const h of heroes(inst)) h.target = null;\n', '  for (const h of heroes(inst)) h.target = null;\n']] },
  { name: 'a break-off moves on to the next pocket', case: 'breakoff', edits: [['src/core/hunt/pull-cycle.js', 'w.phase = PHASE.REGROUP; w.phaseMs = HUNT_TUNING.regroupMs; w.regroupNext = false;\n}', 'w.phase = PHASE.REGROUP; w.phaseMs = HUNT_TUNING.regroupMs; w.regroupNext = true;\n}']] },
  { name: 'Bold breaks off like Steady', case: 'breakoff', edits: [['src/core/hunt/danger.js', 'export const breakLineOf = (st) => (st.breakOff !== false ? st.fallPm', 'export const breakLineOf = (st) => (true ? st.fallPm']] },
  { name: 'Bold has no last line: it fights every pull to the end again', case: 'breakoff', edits: [['src/data/danger.js', "breakOff: false, lastPm: 70 }", 'breakOff: false }']] },
  { name: 'the engine reads no last line: Bold never breaks off', case: 'breakoff', edits: [['src/core/hunt/danger.js', ': Number.isInteger(st.lastPm) ? st.lastPm : 0);', ': 0);']] },
  { name: 'the break-off waits for the climb threshold', case: 'breakoff', edits: [['src/core/hunt/danger.js', '(st.breakOff !== false ? st.fallPm :', '(st.breakOff !== false ? st.cleanPm :']] },
  { name: 'a size change puts a jump in the curve', case: 'scale', edits: [['src/core/hunt/danger.js', 'const share = n0 / pull;', 'const share = 1;']] },
  { name: 'the step raises the aim too', case: 'scale', edits: [['src/core/hunt/danger.js', 'aimPm: 1000, lvPm: 1000,', 'lvPm: 1000,']] },
  { name: 'the scale pays the row XP again', case: 'pay', edits: [['src/core/hunt/xp-share.js', '  if (world && dangerOn(world)) return depthSplit(heroes, sc, ground, world.danger, heroCount(world), boss);\n', '']] },
  { name: 'the hours are not the formula', case: 'pay', edits: [['src/core/hunt/danger.js', '  return levelHoursOf(level);', '  return levelHoursOf(level) * (level > 60 ? 1.01 : 1);']] },
  { name: 'depth pays past the gap ceiling', case: 'pay', edits: [['src/core/hunt/danger.js', '  return Math.min(Math.min(PAY.gapMax, row ? row.topStep - ref : PAY.gapMax) + deepOn(ground, step), clampStep(step) - ref + levelGap(row, level));', '  return clampStep(step) - ref + levelGap(row, level);']] },
  /* lane/scale-early-grounds: a formula ground pays the hours table where its reference company holds, not at the monsters' anchor */
  { name: 'the pay reads the monsters\' anchor', case: 'pay', edits: [['src/core/hunt/danger.js', 'clampStep(step) - ref + levelGap', 'clampStep(step) - (row ? formulaStepOf(row) : 0) + levelGap']] },
  /* lane/f1-pay-gap (27 F-1b): the gap reads the hero's Level */
  { name: 'an outgrown ground pays its depth for good (F-1)', case: 'level', edits: [['src/core/hunt/danger.js', ' + levelGap(row, level));', ');']] },
  { name: 'the gap reads the ground, never who is paid (Level XP)', case: 'level', edits: [['src/core/hunt/danger.js', 'depthRatio(ground, step, PAY.payStepXp, level) *', 'depthRatio(ground, step, PAY.payStepXp) *']] },
  { name: 'coin reads no Level', case: 'level', edits: [['src/core/hunt-rewards.js', 'coinPm === null || !ctx.ground ? 1 :', 'coinPm !== null || !ctx.ground ? 1 :']] },
  { name: 'every hero is paid coin by the first one\'s Level', case: 'level', edits: [['src/core/hunt-rewards.js', 'owned(ids[i], shares[i])', 'owned(ids[0], shares[i])']] },
  { name: 'the engine never tells the rewards its ground', case: 'level', edits: [['src/core/combat-sim.js', 'tier: scale, ground: ctx.ground, hearthfind', 'tier: scale, hearthfind']] },
  { name: 'a Level far under the entry is paid the entry\'s bonus (12-targets 11: a carried hero)', case: 'level', edits: [['src/core/hunt/danger.js', 'if (!(under > 0)) return levelGapAt(row, level);', 'return levelGapAt(row, Math.max(level, row.entryLevel));']] },
  { name: 'the entry\'s bonus is gone one Level under it', case: 'level', edits: [['src/core/hunt/danger.js', 'return under < PAY.entryFadeLevels ?', 'return under < 0 ?']] },
  { name: 'an outgrown ground fades from inside its band (lane/ladder-10-30)', case: 'level', edits: [['src/core/hunt/danger.js', 'level > row.topLevel ? (fadeStepsOf(row) - PAY.levelSteps) * (level - row.topLevel) : 0', 'level >= row.topLevel ? (fadeStepsOf(row) - PAY.levelSteps) * (level - row.topLevel + 1) : 0']] },
  { name: 'a row\'s own fade is never read (lane/ladder-10-30)', case: 'level', edits: [['src/core/hunt/danger.js', 'Number.isInteger(row.fadeSteps) ? row.fadeSteps : PAY.levelSteps', 'PAY.levelSteps']] },
  { name: 'the fade past the band is never read (lane/ladder-10-30)', case: 'level', edits: [['src/core/hunt/danger.js', 'entryGap(row, level) - fadeGap(row, level)', 'entryGap(row, level)']] },
  /* S-125: a small company's whole monsters */
  { name: 'a walking boss is paid as any kill (audit item 15)', case: 'bosspay', edits: [['src/core/hunt/xp-share.js', 'isBoss(inst, dead));', 'false);']] },
  { name: 'the rest of a boss ground keeps the full share, so its hour pays more', case: 'bosspay', edits: [['src/core/hunt/danger.js', '(boss ? row.bossXpPm : row.restXpPm) / 1000', '(boss ? row.bossXpPm : 1000) / 1000']] },
  { name: 'a small company is paid every whole monster in full: Level XP (S-125)', case: 'small', edits: [['src/core/hunt/xp-share.js', 'const whole = wholePullPay(ground, step, company) *', 'const whole =']] },
  { name: 'a small company is paid every whole monster in full: coin (S-125)', case: 'small', edits: [['src/core/hunt/danger.js', '  dial.coinPm *= whole;\n', '']] },
  { name: 'a small company is paid every whole monster in full: drops (S-125)', case: 'small', edits: [['src/core/hunt/danger.js', 'dropPmAt(ground, s, nf) * wholePullPay(ground, refOf(ground), heroes);', 'dropPmAt(ground, s, nf);']] },
  { name: 'a small company rolls every whole monster in full: Rares (S-125)', case: 'small', edits: [['src/core/hunt-rewards.js', 'm.worn, company, whole, finds(id)); });', 'm.worn, company); });']] },
  { name: 'a small company rolls every whole monster in full: Signatures (S-125)', case: 'small', edits: [['src/core/hunt-rewards.js', 'rollSignatures(sig, monId, atMs, whole, finds)', 'rollSignatures(sig, monId, atMs)']] },
  { name: 'the dial forgets the small company\'s share (S-125)', case: 'small', edits: [['src/core/hunt/danger.js', 'return { ...dial, whole, pull:', 'return { ...dial, pull:']] },
  { name: 'a small company is paid by the heroes left, not the pull it fought (S-125)', case: 'small', edits: [['src/core/hunt/xp-share.js', 'ground, world.danger, heroCount(world), boss);', 'ground, world.danger, heroes.length, boss);']] },
  { name: 'a row\'s own first Levels are never read (lane/small-company-pay)', case: 'level', edits: [['src/core/hunt/danger.js', ' + entryGap(row, level) - fadeGap', ' - fadeGap']] },
  { name: 'the first Levels\' steps reach past the reference Level (lane/small-company-pay)', case: 'level', edits: [['src/core/hunt/danger.js', 'Number.isInteger(level) && level < row.refLevel ? (row.entrySteps', 'Number.isInteger(level) ? (row.entrySteps']] },
  { name: 'a Level over the reference pays more', case: 'level', edits: [['src/core/hunt/danger.js', 'levelStepsOf(row) * (row.refLevel - level) + entryGap', 'levelStepsOf(row) * (level - row.refLevel) + entryGap']] },
  { name: 'the Level moves the gap past its ceiling', case: 'level', edits: [['src/core/hunt/danger.js', 'clampStep(step) - ref + levelGap(row, level));', 'clampStep(step) - ref) + levelGap(row, level);']] },
  { name: 'a Level is worth one step (a company pinned two tiers past a band is paid over the table)', case: 'level', edits: [['src/data/danger.js', 'levelSteps: 2, entryFadeLevels: 10, partyPay', 'levelSteps: 1, entryFadeLevels: 10, partyPay']] },
  { name: 'a party is paid its even share: two heroes earn what each would alone, halved', case: 'pay', edits: [['src/data/danger.js', 'levelSteps: 2, entryFadeLevels: 10, partyPay: 1.15 });', 'levelSteps: 2, entryFadeLevels: 10, partyPay: 1 });']] },
  { name: 'the split pays no party: the scale reads PAY.partyPay nowhere', case: 'level', edits: [['src/core/hunt/xp-share.js', 'levelShareXp(h.heroLv, step, ground) * whole, partyPayOf(heroes.length, accountsOf(sc, heroes)));', 'levelShareXp(h.heroLv, step, ground) * whole, 1);']] },
  { name: 'depth does not pay', case: 'pay', edits: [['src/core/hunt/danger.js', '  return levelShareAt(level, refKillsOf(ground)) * depthRatio(ground, step, PAY.payStepXp, level) * deepRate(ground, step) * xpLeanOf(ground);', '  return levelShareAt(level, refKillsOf(ground)) * xpLeanOf(ground);']] },
  { name: 'a leaning ground teaches what an even one does', case: 'pay', edits: [['src/core/hunt/danger.js', ' * deepRate(ground, step) * xpLeanOf(ground);', ' * deepRate(ground, step);']] },
  { name: 'gold grows as fast past Depth 22', case: 'level', edits: [['src/core/hunt/danger.js', 'powStep(1 + DEEP_COIN_STEP, slow)', 'powStep(1 + COIN_STEP, slow)']] },
  { name: 'coin does not follow the step', case: 'scale', edits: [['src/core/hunt/danger.js', 'coinPm: coinShareAt(ground, s, n0) * coinDepthRatio(ground, s) * PAY.coinPm };', 'coinPm: coinShareAt(ground, s, n0) * PAY.coinPm };']] },
  /* lane/econ-levers: one coin ratio a step, and the floor on coin too */
  { name: 'a ground\'s own coin level is never read', case: 'coinlevel', edits: [['src/core/hunt/danger.js', 'if (lvl !== PAY.coinPm) dial', 'if (lvl === PAY.coinPm) dial']] },
  { name: 'coin climbs at the XP ratio again', case: 'scale', edits: [['src/core/hunt/danger.js', 'coinPm: coinShareAt(ground, s, n0) * coinDepthRatio(ground, s) * PAY.coinPm };', 'coinPm: coinShareAt(ground, s, n0) * depthRatio(ground, s, PAY.payStepXp) * PAY.coinPm };']] },
  { name: 'under the reference coin falls at the wage ratio again (the audit R-05 rule)', case: 'floor', edits: [['src/core/hunt/danger.js', 'coinPm: coinShareAt(ground, s, n0) * coinDepthRatio(ground, s) * PAY.coinPm };', 'coinPm: coinShareAt(ground, s, n0) * depthRatio(ground, s, COIN_STEP) * PAY.coinPm };']] },
  /* lane/ledger-l10: coin paid a step a PULL, so a deeper hour pays about nothing more (+38 held steps: gold +59 +- 63 a hero-hour) */
  { name: 'coin pays the step a pull, not an hour', case: 'scale', edits: [['src/core/hunt/danger.js', 'const COIN_STEP = (1 + WAGE.payStepCoin) * (1 + DANGER.powerStep) - 1;', 'const COIN_STEP = WAGE.payStepCoin;']] },
  { name: 'the floor pays XP only', case: 'floor', edits: [['src/core/hunt/danger.js', 'coinPm: coinShareAt(ground, s, n0) * coinDepthRatio(ground, s) * PAY.coinPm };', 'coinPm: coinShareAt(ground, s, n0) * (gapOf(ground, s) >= 0 ? powStep(1 + COIN_STEP, gapOf(ground, s)) : 1 / powStep(1 + COIN_STEP, -gapOf(ground, s))) * PAY.coinPm };']] },
  { name: 'a broken-off pack is re-formed whole', case: 'down', edits: [['src/core/hunt/pull-cycle.js', '  if (mons.length !== size && packWhole(w.packs[p])) {', '  if (mons.length !== size) {']] },
  { name: 'a fallen pack row is never counted', case: 'down', edits: [['src/core/hunt/pull-cycle.js', '    if (Number.isInteger(u.pocket) && !isAdd(inst, u)) packDown(inst.world, u.pocket);\n', '']] },
  { name: 'a pull the leash took home counts clean', case: 'rule', edits: [['src/core/hunt/danger.js', '    if (!cooling && cleared) {', '    if (!cooling) {']] },
  { name: 'a cleared pull is never told so', case: 'trace', edits: [['src/core/hunt/pull-cycle.js', '      pullEnds(inst, sc, true);', '      pullEnds(inst, sc);']] },
  { name: 'a respawn keeps the count', case: 'down', edits: [['src/core/hunt/pull-cycle.js', '  if (w.packs[p].down) w.packs[p].down = 0;\n', '']] },
  /* R2: a fall back names its cause */
  { name: 'a fall names no hero', case: 'falls', edits: [['src/core/hunt/danger.js', '  w.lowHero = Number.isSafeInteger(u.seat) && u.seat >= 0 ? u.seat : null;', '  w.lowHero = null;']] },
  { name: 'a fall names no monster', case: 'falls', edits: [['src/core/hunt/danger.js', "  w.lowBy = isMonster(source) && typeof source.kind === 'string' ? source.kind : '';", "  w.lowBy = '';"]] },
  { name: 'the fall\'s hero does not survive a settle cut', case: 'falls', edits: [['src/core/hunt/danger.js', "    ['lowHero', 'int?'], ['lowBy', 'str']]),", "    ['lowBy', 'str']]),"]] },
  { name: 'the fall\'s monster does not survive a settle cut', case: 'falls', edits: [['src/core/hunt/danger.js', "    ['lowHero', 'int?'], ['lowBy', 'str']]),", "    ['lowHero', 'int?']]),"]] },
  { name: 'a hero carries no seat', case: 'falls', edits: [['src/core/combat-sim.js', '  if (Number.isSafeInteger(m.seat) && m.seat >= 0) u.seat = m.seat; else if (u.seat !== undefined) u.seat = undefined;\n', '']] },
  { name: 'the margin names the first blow, not the lowest', case: 'falls', edits: [['src/core/hunt/danger.js', '  if (marginOf(pm, seat, hs) >= marginOf(w.low, w.lowHero, hs)) return;\n  w.low = pm;\n  w.lowHero', '  if (marginOf(pm, seat, hs) >= marginOf(w.low, w.lowHero, hs)) return;\n  w.low = pm;\n  if (w.lowHero !== null) return;\n  w.lowHero']] },
  /* lane/r10: the top of the ground, one base a ground, a ground's own rows */
  { name: 'the climb goes past the top', case: 'top', edits: [['src/core/hunt/danger.js', '  w.danger = Math.min(stepOn(inst.ground, to), deepestStep(inst.ground, w.risk, inst.depthLimit));', '  w.danger = clampStep(to);']] },
  { name: 'a hunt left on Steady goes past the last safe Depth', case: 'deep', edits: [['src/core/hunt/danger.js', 'RISKS[risk].breakOff === false ? to : Math.min(to, SAFE_DEPTH)', 'to']] },
  { name: 'a hunt fights to the end at every Depth', case: 'deep', edits: [['src/core/hunt/danger.js', '&& deepOn(ground, step) <= SAFE_STEPS ? DEFAULT_RISK', '&& deepOn(ground, step) < 0 ? DEFAULT_RISK']] },
  { name: 'a hunt never fights to the end', case: 'deep', edits: [['src/core/hunt/danger.js', '&& deepOn(ground, step) <= SAFE_STEPS ? DEFAULT_RISK', '&& true ? DEFAULT_RISK']] },
  { name: 'the Depth Limit is not read', case: 'deep', edits: [['src/core/combat-sim.js', 'scale ? { depthLimit: limitOf(members) } : {}', '{}']] },
  { name: 'a hero loses its Depth Limit on the way to the fight', case: 'deep', edits: [['src/core/member.js', '...(Number.isInteger(h.depthLimit) ? { depthLimit: h.depthLimit } : {})', '']] },
  { name: 'the Depths past 20 pay nothing', case: 'deep', edits: [['src/core/hunt/danger.js', 'row.topStep - ref : PAY.gapMax) + deepOn(ground, step)', 'row.topStep - ref : PAY.gapMax)']] },
  { name: 'the first grounds never push back', case: 'early', edits: [['src/core/hunt/danger.js', ' * earlyBlows(ground, s);', ';']] },
  { name: 'the first Depths hit harder too', case: 'early', edits: [['src/data/danger.js', 'fromDepth: 5, toDepth: 15', 'fromDepth: 1, toDepth: 15']] },
  { name: 'the Mill Cellar pushes back', case: 'early', edits: [['src/data/danger.js', 'pm: Object.freeze({ millrace_sewer: 1500,', 'pm: Object.freeze({ mill_cellar: 600, millrace_sewer: 1500,']] },
  { name: 'monsters hit no harder past Depth 25', case: 'blows', edits: [['src/core/hunt/danger.js', 'dmgPm: out.dmgPm * harder }', 'dmgPm: out.dmgPm }']] },
  { name: 'monsters gain Health past Depth 25 too', case: 'blows', edits: [['src/core/hunt/danger.js', 'dmgPm: out.dmgPm * harder }', 'dmgPm: out.dmgPm * harder, hpPm: out.hpPm * harder }']] },
  { name: 'monsters hit harder from Depth 20', case: 'blows', edits: [['src/data/danger.js', 'fromLevel: 50, fromDepth: SAFE_DEPTH,', 'fromLevel: 50, fromDepth: 20,']] },
  { name: 'the earlier grounds hit harder too', case: 'blows', edits: [['src/data/danger.js', 'DEEP_BLOWS = Object.freeze({ fromLevel: 50,', 'DEEP_BLOWS = Object.freeze({ fromLevel: 40,']] },
  { name: 'harder than the live parties live through', case: 'blows', edits: [['src/data/danger.js', 'perStep: 0.0021 }', 'perStep: 0.0024 }']] },
  { name: 'the dial goes past the top', case: 'top', edits: [['src/core/hunt/danger.js', '  const s = stepOn(ground, step);', '  const s = clampStep(step);']] },
  { name: 'the top holds a ground off the scale', case: 'top', edits: [['src/core/hunt/danger.js', 'deepStepsOf(ground, DEPTH_LIMIT.max) : DANGER.stepMax', 'deepStepsOf(ground, DEPTH_LIMIT.max) : 710']] },
  { name: 'the scale ends before the last Depth Limit', case: 'deep', edits: [['src/data/danger.js', '  deepMax: 5000,', '  deepMax: 4000,']] },
  { name: 'a start past the top opens past it', case: 'top', edits: [['src/core/hunt/fight-plan.js', 'step: Math.min(plan.step, deepestStep(ground, plan.risk, plan.limit))', 'step: plan.step']] },
  { name: 'pay grows past the top', case: 'top', edits: [['src/data/danger.js', "muster_barrows: ground({ refStep: 610, floorStep: 520, topStep: 730,", "muster_barrows: ground({ refStep: 610, floorStep: 520, topStep: 680,"],
    ['src/core/hunt/danger.js', 'Math.min(PAY.gapMax, row ? row.topStep - ref : PAY.gapMax) + deepOn', 'PAY.gapMax + deepOn']] },
  { name: 'every ground splits the table over the scale\'s kill rate', case: 'pay', edits: [['src/core/hunt/danger.js', 'return row && Number.isInteger(row.refKillsHead) ? row.refKillsHead : PAY.refKillsHead;', 'return row ? PAY.refKillsHead : PAY.refKillsHead;']] },
  /* (lane/refhero-recut, 2026-11-27) a ladder piece's item Level rides its step since 8.3 (items.js ITEM_LEVELS), so the stamp is the one
     door only for a ground's own one-off piece (`pieces`: the Thicket's Grayjaw's Ruff, no step). The plant voids the stamp there and in the
     Ruff's generated row, which the generator wrote from it (the old plant, a mithril body's row, read its step and passed). "The wings
     drop the ladder tier" retired with its subject: the wings drop their tier's base alone and stamp nothing (12-targets 8.6.1) */
  { name: 'a scale drop keeps its reqLv', case: 'ilevel', edits: [['src/data/items.js', 'for (const [id, iL] of Object.entries(SCALE_ITEM_LEVELS)) ITEMS[id] = { ...ITEMS[id], iL };', 'void SCALE_ITEM_LEVELS;'],
    ['src/data/gear-stats.generated.js', '"grayjaws_ruff": f({ iL: 0 }),', '"grayjaws_ruff": f({}),']] },
  { name: 'a named piece is read at any item Level', case: 'ilevel', edits: [['src/data/danger.js', 'named: Object.freeze({ klappas_club: 5 })', 'named: Object.freeze({ klappas_club: 10 })']] },
  { name: 'the power step reads reqLv over iL', case: 'ilevel', edits: [['src/core/hunt/danger.js', 'Number.isInteger(it.iL) ? it.iL : it.reqLv', 'it.reqLv']] },
  { name: 'a ground\'s rows never ride its kills', case: 'drops', edits: [['src/core/hunt/play-rows.js', "  if (!g || !Array.isArray(g.drops) || !g.drops.length) return null;", '  return null;']] },
  { name: 'a ground\'s rows go first', case: 'drops', edits: [['src/core/hunt/play-rows.js', "drops: (out[id].drops || []).concat(g.drops)", "drops: g.drops.concat(out[id].drops || [])"]] },
  { name: 'every ground reads a copied table', case: 'drops', edits: [['src/core/hunt/play-rows.js', "  if (!g || !Array.isArray(g.drops) || !g.drops.length) return null;", "  if (!g) return null;"]] },
  /* lane/r9: the pay floor and the power step */
  { name: 'no pay floor under the reference', case: 'floor', edits: [['src/core/hunt/danger.js', 'Math.max(PAY.floor, 1 / powStep(1 + rate, -g))', '1 / powStep(1 + rate, -g)']] },
  { name: 'the floor lifts the pay over the reference too', case: 'floor', edits: [['src/core/hunt/danger.js', 'return g >= 0 ? powStep(1 + rate, g) : Math.max', 'return g >= 0 ? Math.max(PAY.floor * 2.5, powStep(1 + rate, g)) : Math.max']] },
  { name: 'the ramp is never taken', case: 'ledger', edits: [['src/data/power-ledger.js', '  return L >= POWER_LEDGER.rampLevel ? 1 : L / POWER_LEDGER.rampLevel;', '  return 1;']] },
  { name: 'found gear ramps by Level', case: 'ledger', edits: [['src/data/power-ledger.js', '  gear: Object.freeze({ max: null, ramps: false, signed: false }),', '  gear: Object.freeze({ max: null, ramps: true, signed: false }),']] },
  { name: 'a meal ramps by Level', case: 'ledger', edits: [['src/data/power-ledger.js', '  meal: Object.freeze({ max: null, ramps: false, signed: false }),', '  meal: Object.freeze({ max: null, ramps: true, signed: false }),']] },
  { name: 'Traits stop at 20 again', case: 'ledger', edits: [['src/core/power-ledger.js', 's.max === null ? Infinity :', 's.max === null ? 20 :']] },
  { name: 'the clan slice opens early', case: 'ledger', edits: [['src/core/power-ledger.js', '  if (s.open === false) return 0;\n', '']] },
  { name: 'a ramping row counts at full size', case: 'ledger', edits: [['src/core/power-ledger.js', '      gains *= k; costs *= k; lent *= k; room *= k;\n', '']] },
  { name: 'a gains-only slice clamps its costs', case: 'ledger', edits: [['src/core/power-ledger.js', '(signed ? Math.min(cap, gains + costs) : Math.max(0, Math.min(cap, gains + room) - room) + costs)', 'Math.min(cap, gains + costs)']] },
  { name: 'the build slice clamps gains alone', case: 'ledger', edits: [['src/core/power-ledger.js', '(signed ? Math.min(cap, gains + costs) : Math.max(0, Math.min(cap, gains + room) - room) + costs)', '(Math.max(0, Math.min(cap, gains + room) - room) + costs)']] },
  { name: 'one key stacks', case: 'ledger', edits: [['src/core/power-ledger.js', 'if (r.steps > 0) kv[0] = Math.max(kv[0], r.steps);', 'if (r.steps > 0) kv[0] += r.steps;']] },
  { name: 'an ally\'s party row fills the hero\'s cap', case: 'ledger', edits: [['src/core/power-ledger.js', 'if (g > mine) lent += g; else gains += mine;', 'if (g > mine) gains += g; else gains += mine;']] },
  { name: 'the engine never reads the ledger', case: 'ledger', edits: [['src/core/hunt/amount.js', "      cond += ledgerSteps(source, 'offense',", "      cond += 0 * ledgerSteps(source, 'offense',"]] },
  { name: 'a defense row raises the blow at the hero', case: 'ledger', edits: [['src/core/hunt/amount.js', "    cond -= ledgerSteps(target, 'defense',", "    cond += ledgerSteps(target, 'defense',"]] },
  { name: 'the power step is never read', case: 'power', edits: [['src/core/hunt/amount.js', 'export const stepsOn = (inst) => !!inst && (atOwnLevel(inst.ground) || onScale(inst));', 'export const stepsOn = (inst) => false;']] },
  { name: 'the power step plays off the scale', case: 'power', edits: [['src/core/hunt/amount.js', 'export const stepsOn = (inst) => !!inst && (atOwnLevel(inst.ground) || onScale(inst));', 'export const stepsOn = (inst) => !!inst && (atOwnLevel(inst.ground) || refLevelOf(inst.ground) !== null);']] },
  { name: 'armor raises the blows at its wearer', case: 'power', edits: [['src/core/hunt/amount.js', '    gap = (R - defensePm(target, c.ward)) / 1000 + underEntryTaken', '    gap = (defensePm(target, c.ward) - R) / 1000 + underEntrySteps']] },
  { name: 'a tier of armor is half its steps at the hero', case: 'power', edits: [['src/core/hunt/amount.js', '    gap = (R - defensePm(target, c.ward)) / 1000 + underEntryTaken', '    gap = (R - defensePm(target, c.ward)) / 2000 + underEntrySteps']] },
  { name: 'the slot weights are dropped', case: 'power', edits: [['src/core/hunt/danger.js', '    sum += W[slot] * levelOn(slot);', '    sum += 100 * levelOn(slot);']] },
  { name: 'a two-handed weapon leaves the off-hand weight empty', case: 'power', edits: [['src/core/hunt/danger.js', "const carried = weapon && weapon.twoHanded === true ? GEAR_STEPS.twoHand : null;", 'const carried = null;']] },
  { name: 'the ground reads no gear Level', case: 'power', edits: [['src/core/hunt/amount.js', '  const r = b ? b.refPm :', '  const r = b ? b.refPm - 20000 :']] },
  { name: 'the weight under the base is the weight over it', case: 'power', edits: [['src/core/bands.js', 'const wG = gGap < 0 ? POWER.weightGearBelowPm : POWER.weightGearPm;', 'const wG = POWER.weightGearPm;']] },
  { name: 'the snapshot carries no gear part', case: 'power', edits: [['src/core/member.js', '    gearPm, skillGapPm,', '    skillGapPm,']] },
  { name: 'the frozen row drops the gear part', case: 'power', edits: [['src/core/worn-effects.js', 'HERO_NUMBERS.map((k) => [k, snap', 'HERO_NUMBERS.filter((k) => !/^gearPm$/.test(k)).map((k) => [k, snap']] },
  { name: 'the unit never carries the gear part', case: 'power', edits: [['src/core/worn-effects.js', 'for (const k of HERO_NUMBERS) u[k]', "for (const k of HERO_NUMBERS) if (!/^gearPm$/.test(k)) u[k]"]] },
  /* the designer's ruling (a), 2026-11-29: the real rows a release would move (a pack opened as `tools/pack.mjs ship` opens it: a named file).
     An open ground's gearLevel cannot be planted deeper (danger.js refuses a piece dropped at two item Levels at load), so the band reading
     past the real rows is the case's fixtures' */
  { name: 'a piece the band 5 grounds were measured in loses its open drop', case: 'traitorder', edits: [['src/data/grounds/hasks_ford/pack.js', ", { id: 'warband_bulwark', everyHours: 15, ch: 0.000821, band: 'rare' }", '']] },
  { name: 'a ground off the scale opens', case: 'traitorder', edits: [['src/data/grounds/unmarked_catacombs/pack.js', "  status: 'staged',\n  sql: null,", "  status: 'open',\n  sql: '2099-01-01-pack-unmarked_catacombs.generated.sql',"]] },
];

const R = makeReport('hunt-core/danger');
if (!inMutantBatch()) {
  const M = await load(ROOT);
  for (const [cn, fn] of Object.entries(CASES)) {
    let why = null;
    try { why = fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
    R.ok(!why, cn + ': ' + why);
  }
}
casesDone(R);
/* a batch of mutants a process (fixtures/h1.js judgeMutants): one process held every planted copy, 1,035 MB at exit */
const whys = await judgeMutants(MUTANTS, async (mu) => {
  const p = plant(mu.edits);
  try { return await CASES[mu.case](await load(p.root)); } finally { p.done(); }
});
MUTANTS.forEach((mu, i) => R.ok(caughtBy(whys[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[i])));
if (!R.fails.length) console.log('  ' + Object.keys(CASES).length + ' cases, ' + MUTANTS.length + ' mutants caught');
R.finish();
