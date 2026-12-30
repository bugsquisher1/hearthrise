#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-floor-warning.mjs — A HUNT'S LEVEL FLOOR IS ONLY A WARNING (Tyler 2026-11-04 UTC: any hero may walk into any ground).
//
//   node tests/hunt-floor-warning.mjs             the arms, on the real modules
//   node tests/hunt-floor-warning.mjs --selftest  every planted defect must turn an arm red
//
// ARMS
//   W1  rangeWords: under band[0] says how many Levels under, what it pays, what it risks and what dying costs (first-week-bands.mjs
//       proves the claims on the real engine); FAR under says only a built hero lasts; at or over the floor, or with no level, says nothing
//   W2  the Hunts window draws rangeWords on every line and never disables Enter on it; the first press arms "Enter Anyway" and sends
//       nothing, the second goes (one confirm, never more), and only while the ask still stands on screen (QA pass 9 F1); a successful enter that the server answered below_range repeats the warning
//   W3  CharacterSession hands the server's below_range back to the window
//   W6  A BAG NEARLY FULL IS SAID, NEVER ASKED ABOUT: loot past the bag's space goes to Storage (2580), so no press asks twice over a bag. The hero's
//       checklist and the lines beside the press warn once Storage is nearly full too, for each going hero (a leader's Start reads every own hero seated in its party)
//   W5  no far-stance "few or no kills" line: NK-1 measured ~69 kills/h Steady, ~68 Careful at 27 Levels under (CONFLICTS 2026-12-01)
//   (W4, the harder tier's note in plain words, retired with the tiers: lane/retire-tier-chain 2026-11-26, 12-targets 8.4 item 4)
//   S1  NOTHING REFUSES A LEVEL: the newest hr_hunt_gate body (2027-02-24-risk-no-level-block.sql) never compares a Level with the floor, and the data has
//       no margin; hr_hunt_enter_for answers below_range from hr_hunt_below_range. The executed proof is that file's own self-check in the chain replay.
//   S2  NOTHING IN THE FIGHT READS IT (Tyler 2026-11-04: "They are just simply harder"): no gap row in the data, no Level in damage.js or combat.js; hunt-core/damage.mjs
//       same-blow-at-any-level plays it. The only reader of a unit's Level is the party's level share (xp-share.js), which Tyler is deciding on separately.
//   G1  ONE KIND OF HUNT (Tyler 2026-12-12): the road by Level is the same for one hero or a four at every Level; no row says who a ground is for
//   G8  THE ONE RECOMMENDATION (12-targets 22.5; QA pass 12 A 5): the ground the server's numbers pay this company most, over every ground its Level may
//       enter that still drops gear for it, new company and returning one, and that ground is never more than a gear tier past its band (27 F-1b); nothing said with no number; the
//       summary's Next ground never less pay; the coach names the same grounds the list tags, one name an answer
//   G2  no ground keeps a hall, pocket or Level for a party or a hero alone (forParty, soloFrom refused by the data); a party is read by its seats' levels;
//       every ground reads "Up to N players can hunt here together." (the size the server allows)
//   G12 ITS OWN HUNTS DECIDE between two grounds it has hunted (provenGround), on the list, the window's opening and the end card; the road's own pick never moves
//   G11 A GROUND NEVER HUNTED that is as good a trip goes before the usual pick, once (freshGround, FRESH_PM); the road's own pick never moves
//   G4  the Warrens keeps no Level for a hero alone (its soloFrom 45 retired)
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-5, step "Hunt floor warning - mutation proof"):
//  A hunt's level floor is a warning (Tyler 10-18): the picker warns, the
//  server refuses only 15+ levels under it (the data margin), and the
//  enter answer's below_range reaches the window.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { getHeapStatistics } from 'node:v8';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { paysFor, sectionFor } from './_ground-pays.mjs';
import { LONE_TANK_TO } from './ground-advice.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SELFTEST = process.argv.includes('--selftest');
const HEAP_MB = 6144;

async function run(base) {
  const red = [];
  const ok = (id, cond, msg) => { if (!cond) red.push(id + ': ' + msg); };
  const read = (p) => readFileSync(join(base, p), 'utf8').replace(/\r\n/g, '\n');
  const HL = await import(pathToFileURL(join(base, 'src/shell/hunt-list.js')).href + '?t=' + Math.random());
  const STEP = await import(pathToFileURL(join(base, 'src/data/hunt-tutorial.js')).href + '?t=' + Math.random());
  const { SESSION_LIMITS, DEATH_XP_LOSS } = await import(pathToFileURL(join(base, 'src/data/hunt-sessions.js')).href + '?t=' + Math.random());
  ok('W1', !('belowRangeRefuse' in SESSION_LIMITS), 'the data still holds a refuse margin: ' + SESSION_LIMITS.belowRangeRefuse);
  const row = { hunt: 'mosslight_glade', band: [40, 60] };   // (a ground that never loses gold: hunt-list.js LOSES_GOLD_UNDER)
  /* LABELS, one a line (Tyler 2026-11-14: everything outside lore reads like "Recommended: 4+ players") */
  const lost = 'Death: −' + Math.round(DEATH_XP_LOSS * 100) + '% Level XP';
  const one = HL.rangeWords(row, 39), near = HL.rangeWords(row, 34), far = HL.rangeWords(row, 28), at = HL.rangeWords(row, 40);
  ok('W1', typeof one === 'string' && one.startsWith('1 Level under this ground\n'), 'one Level under reads ' + JSON.stringify(one));
  ok('W1', near === '6 Levels under this ground\n' + HL.ABOVE_LEVEL_WORDS + '\n' + lost && /^Higher risk, better loot$/m.test(near) && !/expect losses/.test(near), 'six Levels under reads ' + JSON.stringify(near));
  ok('W1', typeof far === 'string' && far.startsWith('12 Levels under this ground\n') && /^Much higher risk, better loot$/m.test(far) && far.endsWith(lost), 'twelve Levels under reads ' + JSON.stringify(far));
  ok('W1', ![one, near, far].some((w) => /hit (you )?(far )?harder|\d+% harder/.test(w)), 'the warning claims a penalty: ' + near);
  ok('W1', at === null && HL.rangeWords(row, 70) === null && HL.rangeWords(row, null) === null, 'at / over the floor or with no level must say nothing');
  /* W5 (the designer, lane/qa9-far 2026-12-02; tests/far-ground.mjs plays the claim): under the entry a hero's blows land weaker on every stance,
     so Careful and Steady name the kills, never a risk nobody runs there; Bold and no read keep the risk. No separate stance warning */
  { const on = (level, risk) => (HL.rangeWords(row, level, 0, risk) || '').split('\n')[1];
    for (const s of ['careful', 'steady']) ok('W5', on(34, s) === 'Fewer kills, better loot' && on(28, s) === (s === 'steady' ? 'Few kills, can lose gold' : 'Few kills, little XP or gold'), 'under the floor on ' + s + ': ' + JSON.stringify([on(34, s), on(28, s)]));
    ok('W5', on(34, 'bold') === 'Higher risk, better loot' && on(28, 'bold') === 'Much higher risk, better loot', 'under the floor on Bold: ' + JSON.stringify([on(34, 'bold'), on(28, 'bold')])); }
  { const words = read('src/data/text/hunts.js') + read('src/shell/hunt-list.js') + read('src/shell/windows/hunts.js') + read('src/shell/windows/company-pane.js');
    ok('W5', !/few or no kills|stance_far|stanceFarWords|hw-stance-warn/i.test(words) && !('stanceFarWords' in HL), 'a far-stance line beside the floor warning is back'); }
  /* F4 (play gate 0e9ad42): Careful and Steady fall back before a death, so the floor warning names no death cost on them; Bold and no read do */
  ok('W6', !/Death/.test(HL.rangeWords(row, 28, 0, 'careful')) && !/Death/.test(HL.rangeWords(row, 28, 0, 'steady')) && /Death/.test(HL.rangeWords(row, 28, 0, 'bold')) && /Death/.test(HL.rangeWords(row, 28)),
    'the death line on a safe stance: ' + JSON.stringify(HL.rangeWords(row, 28, 0, 'careful')));
  ok('W1', HL.fitWords(row, 34).tone === 'above' && HL.fitWords(row, 28).tone === 'far', 'the list line reads ' + JSON.stringify([HL.fitWords(row, 34), HL.fitWords(row, 28)]));

  /* G1 ONE KIND OF HUNT (Tyler 2026-12-12: every account hunts as its four; no ground, room or Level is kept for a party or for a hero alone). The
     road by Level is the same for one hero, a pair or a four at every Level, no row carries who it is for, and the advice has no size to read. */
  const rows = HL.huntRows();
  const top = Math.max(...rows.map((r) => r.band[1]));
  const bySize = [];
  for (let lv = 1; lv <= top + 5; lv++) {
    const one = HL.recommendation([lv], rows).row, four = HL.recommendation(Array(4).fill(lv), rows).row;
    if (!one || !four || one.hunt !== four.hunt) bySize.push(lv + ': ' + (one && one.hunt) + ' alone, ' + (four && four.hunt) + ' as four');
  }
  ok('G1', bySize.length === 0, 'the road by Level reads the company\'s size: ' + bySize.slice(0, 3).join('; '));
  ok('G1', rows.every((r) => !('groupFit' in r) && !('soloFrom' in r)) && !('fitsGroup' in HL) && !('loneTop' in HL) && !('partyNote' in HL) && HL.recommendation.length === 1,
    'the list still carries who a ground is for: ' + JSON.stringify({ row: Object.keys(rows[0]), fitsGroup: 'fitsGroup' in HL, loneTop: 'loneTop' in HL, partyNote: 'partyNote' in HL, args: HL.recommendation.length }));
  const pg = rows.find((r) => r.hunt === 'millrace_sewer');
  /* NO GROUND IS SOLO OR PARTY TO THE PLAYER (Tyler 2026-11-08; a ruled contract change): a ground built tough reads like any other. */
  ok('G1', !!pg && HL.heroWords(pg) === 'Heroes: 1–' + pg.heroes && HL.groupWords === undefined, 'a tough ground still labels who it is for: ' + (pg && HL.heroWords(pg)));
  /* G2 NO HALL, POCKET OR LEVEL IS KEPT FOR A PARTY OR A HERO ALONE: the data refuses forParty and soloFrom (hunt-grounds.js validate), so no open ground
     carries either; the Sewer and the Warrens are on the road like any other; a party is read by its seats' levels. */
  const { HUNT_GROUNDS } = await import(pathToFileURL(join(base, 'src/data/hunt-grounds.js')).href + '?t=' + Math.random());
  const kept = Object.values(HUNT_GROUNDS).filter((g) => g.soloFrom !== undefined || (g.pockets || []).some((p) => p.forParty !== undefined)).map((g) => g.id);
  ok('G2', kept.length === 0, 'a ground keeps a room or a Level for a party or a hero alone: ' + kept.join(', '));
  const hallRow = pg, pair = [hallRow ? hallRow.band[0] + 2 : NaN, hallRow ? hallRow.band[1] : NaN];
  ok('G2', !!hallRow && hallRow.band[0] <= pair[0] && pair[0] < pair[1], 'the Sewer has no room for two Levels above its start: ' + (hallRow && hallRow.band));
  const duo = HL.recommendation(pair, rows);
  ok('G2', !!duo.row && duo.row.band[0] <= pair[0] && pair[1] <= duo.row.band[1], 'a party at Levels ' + pair.join(' and ') + ' is recommended ' + (duo.row && duo.row.hunt));
  /* G4 THE WARRENS KEEPS NO LEVEL FOR A HERO ALONE (its soloFrom 45 retired with the split, Tyler 2026-12-12): one hero and a four at 32 to 44 read the same road (G1) */
  const lone = (lv) => HL.recommendation(lv, rows);
  const warrens = rows.find((r) => r.hunt === 'coppercap_warrens') || {};
  const held = [];
  for (let lv = warrens.band[0]; lv < 45; lv++) if (lone(lv).row.hunt !== HL.recommendation([lv, lv, lv, lv], rows).row.hunt) held.push(lv);
  ok('G4', Number.isInteger(warrens.band && warrens.band[0]) && held.length === 0, 'a hero alone is held off the Warrens at Levels ' + held.join(', '));
  /* G8 THE ONE RECOMMENDATION (12-targets 22.5; tests/ground-advice.mjs plays the table). QA pass 12 A: a Level 20 four was sent to the Glade (34,957 XP an
     hour) past Wickstead (56,395), a three of 19 to the Sewer past its own Wickstead record, a Level 14 read the Glade on the list and Coppercap Warrens
     from the coach, and a four of 17 "Next step up Coppercap" over "Next ground: Glade". */
  const hwSrc = read('src/shell/windows/hunts.js');
  const { DANGER_GROUNDS, GEAR_STEPS } = await import(pathToFileURL(join(base, 'src/data/danger.js')).href);
  const advice = async (lv, size, more = {}) => { const pays = await paysFor(base, { level: lv, size, ...more }); return { ...HL.recommendation(Array(size).fill(lv), rows, pays), levels: Array(size).fill(lv), pays }; };
  const stepOf = (a, lv) => STEP.gearStep(rows, lv, a.said ? a.row.hunt : null);
  const sent = [];
  let said = 0, moved = 0, stayed = 0;
  for (const size of [1, 2, 3, 4]) for (const role of size === 1 ? ['tank', 'melee_dps', 'ranger', 'mage', 'healer'] : [null]) for (const lv of [...Array(23).keys()].map((i) => i + 2).concat([31, 38, 41, 44, 45, 52, 59, 66, 73, 80, 87, 94, 101, 108])) {
    for (const held of [{}, Object.fromEntries(Object.entries(DANGER_GROUNDS).map(([h, g]) => [h, g.topStep]))]) {
      const a = await advice(lv, size, { role, held }), who = (size === 1 ? role : size) + ' at ' + lv;
      /* under Level 5 only the tutorial's own ground stands open, and that one is never recommended (Tyler 2026-12-25): shown, not said */
      if (lv < 5) { if (a.said || a.row.hunt !== 'mill_cellar') sent.push(who + ' is ' + (a.said ? 'recommended ' : 'shown ') + a.row.hunt); continue; }
      if (!a.said) { sent.push(who + ' is sent nowhere'); continue; }
      said++;
      const may = rows.filter((r) => r.band[0] <= lv && !(Number.isInteger(r.endsAt) && lv >= r.endsAt));
      const top = Math.max(...may.map((r) => a.pays[r.hunt]));
      /* ...or, past the best-paying ground's band (12-targets 22.9), the furthest along the road that pays NEXT_BAND_PM of it, never a ground outgrown while one does */
      const bestRow = HL.bestPaid(may, a.pays), later = lv > bestRow.band[1] ? may.filter((r) => r.band[1] > bestRow.band[1] && (r.band[0] >= bestRow.band[0] || r.band[1] >= lv) && a.pays[r.hunt] * 1000 >= top * HL.NEXT_BAND_PM) : [];
      if (later.length ? a.row.band[0] !== Math.max(...later.map((r) => r.band[0])) : a.row.hunt !== bestRow.hunt) sent.push(who + ' is sent to ' + a.row.hunt + ', the road says ' + (later.map((r) => r.hunt).join() || bestRow.hunt));
      if (!may.some((r) => r.hunt === a.row.hunt) || (!later.length && a.pays[a.row.hunt] < top - HL.TIE_PM)) sent.push(who + ' is sent to ' + a.row.hunt + ', which pays ' + a.pays[a.row.hunt] + ' of ' + top);
      if (lv > a.row.band[1] + GEAR_STEPS.tierSteps && !(role === 'tank' && lv > LONE_TANK_TO)) sent.push(who + ' is sent to ' + a.row.hunt + ', ' + (lv - a.row.band[1]) + ' Levels past its band');
      /* a party of two or more is never "Recommended" beside its own "Below level" (critic 2026-12-13 C2-F15, audit 12-13 P1 #1: the Sewer at 20) */
      if (size > 1 && lv > a.row.band[1]) sent.push(who + ' is recommended ' + a.row.hunt + ', below its Level (band to ' + a.row.band[1] + ')');
      for (const was of rows) {
        const next = HL.nextGroundFrom(was.hunt, a, rows), out = Number.isInteger(was.endsAt) && lv >= was.endsAt;
        if (!next) { stayed++; continue; }
        if (next.hunt !== a.row.hunt) sent.push(who + ' is moved on to ' + next.hunt + ', the list says ' + a.row.hunt);
        if (out) continue;
        moved++;
        if (Object.hasOwn(a.pays, was.hunt) && a.pays[next.hunt] * 1000 < a.pays[was.hunt] * (lv > was.band[1] ? HL.NEXT_BAND_PM : HL.MOVE_ON_PM)) sent.push(who + ' is moved on from ' + was.hunt + ' to less pay');
      }
      /* ...and the gear: a ground whose gear beats the advised one's, or none */
      const step = stepOf(a, lv);
      if (step && (!(DANGER_GROUNDS[step.hunt].gearLevel > DANGER_GROUNDS[a.row.hunt].gearLevel) || step.band[0] - lv > 5)) sent.push(who + ' is told of better gear in ' + step.hunt + ' over ' + a.row.hunt);
    }
  }
  ok('G8', !sent.length && said > 300 && moved > 20 && stayed > 1000, (sent.length ? sent.slice(0, 3).join('; ') + ' (' + sent.length + ')' : 'CONTROL: said ' + said + ', moved ' + moved + ', stayed ' + stayed));
  const wickHeld = { wickstead: DANGER_GROUNDS.wickstead.topStep }, four15 = await advice(15, 4), four20 = await advice(20, 4, { held: wickHeld }), three19 = await advice(19, 3, { held: wickHeld });
  /* (lane/v0313-depth, 2026-12-15) a fresh four of 15 is sent to the Thicket, no longer Wickstead: the depth four's tops let it climb past the
     Thicket's old top (170 -> 215) at its band's top Level, and the re-measured rows tell it 972 there against Wickstead's 896 (v0.3.12: 797 and 848).
     ground-advice GA-NEW and GA-BACK play the rows told; the rule above (the best paid) is unchanged.
     (2026-12-22, the new-player test) and to Wickstead again: its pay was raised so that moving on from the Thicket pays (src/data/danger.js)
     (2026-12-23) with Quickthorn Maze open (18 to 27), a four of 20 is sent there: the higher ground, at 97% of the Glade's pay; a three of 19 stays
     (2026-12-24, v0.3.44) and a three of 19 too: the Maze pays it 880 an hour now, the Glade 874 */
  const past = rows.some((r) => r.hunt === 'quickthorn_maze') ? 'quickthorn_maze' : 'mosslight_glade';
  ok('G8', four15.row.hunt === 'wickstead' && four20.row.hunt === past && three19.row.hunt === past && (await advice(60, 4)).row.band[0] >= 45,
    'QA\'s companies are sent to ' + JSON.stringify([four15, four20, three19].map((a) => a.row.hunt)) + ', a Level 60 four to ' + (await advice(60, 4)).row.hunt);
  /* ...never DOWN a ground it has outgrown (lane/ladder-10-30, C-11): a four of 20 past Wickstead's band, the Sewer paying NEXT_BAND_PM of it and the Glade
     under, was sent back to the Sewer, whose band (to 19) it has outgrown too. Planted pays: the road names no ground whose band's top is under the company.
     (2026-12-23) the bands of 2026-12-22 leave one pair of that shape: a four of 32 past Quickthorn Maze (18 to 27), Mosslight Glade under it (16 to 31) */
  const downPays = { quickthorn_maze: 1000, mosslight_glade: 900, wickstead: 700, meadowbrook_thicket: 600 };
  const down = HL.recommendation([32, 32, 32, 32], rows, downPays);
  ok('G8', down.said && down.row.band[1] >= 32 || down.row.hunt === HL.bestPaid(rows.filter((r) => Object.hasOwn(downPays, r.hunt)), downPays).hunt,
    'a four of 32 past Quickthorn Maze is sent down to ' + down.row.hunt + ' (band to ' + down.row.band[1] + ')');
  /* THE FIRST THREE STEPS (owner 2026-12-22): the Sewer from 5, the Thicket from 8, Wickstead from 12, and a four is sent up at each door */
  const ladder = await Promise.all([5, 7, 8, 9, 11, 12, 13].map(async (l) => (await advice(l, 4)).row.hunt));
  ok('G8', ladder.join() === 'millrace_sewer,millrace_sewer,meadowbrook_thicket,meadowbrook_thicket,meadowbrook_thicket,wickstead,wickstead', 'a four at 5, 7, 8, 9, 11, 12 and 13 is sent to ' + ladder.join());
  /* ...nothing measured, nothing said: no tag, no better gear, no Next ground but off a ground the door closed */
  const mute = { ...HL.recommendation([20, 20], rows, null), levels: [20, 20], pays: null };
  ok('G8', mute.said === false && rows.every((r) => r.tutorial || HL.adviceTag(r, mute, stepOf(mute, 20)) === '') && rows.every((r) => Number.isInteger(r.endsAt) || HL.nextGroundFrom(r.hunt, mute, rows) === null)
    && (HL.nextGroundFrom('mill_cellar', mute, rows) || {}).hunt === mute.row.hunt && HL.recommendation(400, rows, await paysFor(base, { level: 400 })).said === false, 'with no number it says ' + JSON.stringify(mute));
  /* the road's own line (12-targets 22.9): past a band, the next that pays NEXT_BAND_PM of the best, and never one that pays less */
  const road = (glade) => HL.recommendation([20, 20], rows, { wickstead: 1000, meadowbrook_thicket: 900, mosslight_glade: glade }).row.hunt;
  ok('G8', road(HL.NEXT_BAND_PM) === 'mosslight_glade' && road(HL.NEXT_BAND_PM - 1) === 'wickstead', 'the road at the line: ' + JSON.stringify([road(HL.NEXT_BAND_PM), road(HL.NEXT_BAND_PM - 1)]));
  ok('G8', HL.recommendation([], rows, {}).said === false && !HL.bestPaid(rows, {}) && !HL.bestPaid(rows, null), 'a hero whose Level the server has not said is sent somewhere');
  /* ...and the coach names the list's own grounds: Next Steps' hunt (better equipment once the hero is its Level, else the recommended ground; owner 2026-12-23: a step is a press now), the Risk card */
  const goal = (lv, advised, inParty, visited = []) => { const g = STEP.nextGoal({ charLevel: lv, role: 'tank', skillLevel: lv, defenseXp: 90, land: { planted: 0, ready: {} }, inParty, gold: 0, slotsOwned: 4, roster: [0, 1, 2, 3].map((slot) => ({ slot, level: lv, name: 'H' + slot, open: true, hunting: null })),
    visited: new Set(visited), staminaMs: 28800000, refill: null, tally: { held: 1 }, home: null, advised }); return g ? [g.text].concat(g.also) : []; };
  for (const lv of [5, 9, 14, 17, 20, 33, 47, 60]) for (const size of [1, 4]) {
    const a = await advice(lv, size), name = (h) => rows.find((r) => r.hunt === h).name, step = stepOf(a, lv), lines = goal(lv, a.row.hunt, size > 1, [a.row.hunt]);
    const now = step && step.band[0] <= lv, hunts = lines.filter((l) => /^Open Hunts and start /.test(l));
    ok('G8', hunts.join() === 'Open Hunts and start ' + (now ? name(step.hunt) + ' for better equipment' : name(a.row.hunt)), size + ' at ' + lv + ': the coach says ' + JSON.stringify(hunts) + ', the list tags ' + (step && step.hunt) + ' and recommends ' + a.row.hunt);
    ok('G8', !lines.some((l) => /Better [Gg]ear|Next Hunting Ground|Find a party/.test(l)), size + ' at ' + lv + ' is told what only waiting brings: ' + JSON.stringify(lines));
  }
  ok('G8', goal(14, 'wickstead', false, ['wickstead'])[0] === 'Open Hunts and start Wickstead' && goal(17, 'wickstead', true, ['wickstead'])[0] === 'Open Hunts and start Mosslight Glade for better equipment',
    'QA\'s Level 14 and 17 read ' + JSON.stringify([goal(14, 'wickstead', false, ['wickstead']), goal(17, 'wickstead', true, ['wickstead'])]));
  const faraway = [{ hunt: 'muster_barrows', band: [55, 75] }];
  ok('G8', STEP.gearStep(faraway, 49, 'hasks_ford') === null && STEP.gearStep(faraway, 50, 'hasks_ford') === faraway[0] && STEP.gearStep(faraway, 4, 'mill_cellar') === null, 'better gear is named more than five Levels up, or in the first Levels');
  ok('G8', !goal(20, null, true).some((l) => /^Open Hunts/.test(l)), 'a company with no advice is told ' + JSON.stringify(goal(20, null, true)));
  const risk = STEP.HUNT_TUTORIAL.find((r) => r.id === 'risk_pick'), riskSays = (inParty, advised, charLevel = 5) => (STEP.cardFor(risk, { charLevel, inParty, advised }) || {}).text;
  ok('G8', riskSays(true, 'millrace_sewer') === 'Open Hunts, pick The Sewer and check the Depth Limit.' && riskSays(false, 'millrace_sewer') === 'Open Hunts, pick The Sewer and check the Depth Limit.', 'the Depth Limit card sends a four at 5 to ' + riskSays(true, 'millrace_sewer') + ' and a hero alone to ' + riskSays(false, 'millrace_sewer'));
  /* at 9 two grounds hold the hero (2026-12-22's bands): the card names the one the list recommends, the lower with nothing recommended */
  ok('G8', riskSays(true, 'meadowbrook_thicket', 9) === 'Open Hunts, pick Meadowbrook Thicket and check the Depth Limit.' && riskSays(true, null, 9) === 'Open Hunts, pick The Sewer and check the Depth Limit.', 'the Depth Limit card at 9 sends a four to ' + riskSays(true, 'meadowbrook_thicket', 9) + ', with nothing recommended to ' + riskSays(true, null, 9));
  /* ...and for a leader whose heroes are not in the party yet (the 50-party audit, 2026-12-26: Mosslight Glade over the recommended Bellstone Cut at Level 29) */
  ok('G8', riskSays(false, 'bellstone_cut', 29) === 'Open Hunts, pick Bellstone Cut and check the Depth Limit.', 'the Depth Limit card at 29 sends a leader with no party yet to ' + riskSays(false, 'bellstone_cut', 29));
  /* G5 (first principle, played 11-04): the window opens on the harder ground this hero last hunted and came home from; never on one that killed it, and never on one below the advice. */
  const rec22 = { row: rows.find((r) => r.hunt === 'mosslight_glade') };
  const open = (last) => HL.openingPick(rec22, rows, last).hunt;
  ok('G5', open(null) === 'mosslight_glade', 'no hunt yet opens on ' + open(null));
  ok('G5', open({ huntId: 'coppercap_warrens', endReason: 'left' }) === 'coppercap_warrens', 'a hero home from the Warrens opens on ' + open({ huntId: 'coppercap_warrens', endReason: 'left' }));
  ok('G5', open({ huntId: 'coppercap_warrens', endReason: null }) === 'coppercap_warrens', 'a hero in the Warrens opens on ' + open({ huntId: 'coppercap_warrens', endReason: null }));
  ok('G5', open({ huntId: 'coppercap_warrens', endReason: 'died' }) === 'mosslight_glade', 'a hero the Warrens killed opens on ' + open({ huntId: 'coppercap_warrens', endReason: 'died' }));
  ok('G5', open({ huntId: 'wickstead', endReason: 'left' }) === 'mosslight_glade', 'a hero who has outgrown its last ground opens on ' + open({ huntId: 'wickstead', endReason: 'left' }));
  /* QA pass 15: never on a last ground the company has outgrown (its exit Level, the Cellar's 5), however hard: the advice */
  const exitRows = [{ hunt: 'low', band: [1, 20] }, { hunt: 'exit', band: [3, 9], endsAt: 6 }];
  const exitOpen = (lv) => HL.openingPick({ row: exitRows[0], levels: [lv] }, exitRows, { huntId: 'exit', endReason: 'left' }).hunt;
  ok('G5', exitOpen(5) === 'exit' && exitOpen(6) === 'low', 'a company home from a ground with an exit at 6 opens at Level 5 on ' + exitOpen(5) + ', at 6 on ' + exitOpen(6));
  /* beta audit 2026-12-18: the ground the coach's card names wins over the advice and the last hunt, never one the company has outgrown */
  const LC = await import(pathToFileURL(join(base, 'src/shell/launcher-coach.js')).href);
  const coached = (card, lv, near = lv) => HL.openingPick({ row: exitRows[0], levels: [near] }, exitRows, null, LC.coachGround(card), lv).hunt;
  const back = { anchor: 'hunt_picker', done: { kind: 'in_hunt', hunt: 'exit' } };
  ok('G5', coached(back, 5) === 'exit' && coached(back, 5, 6) === 'exit' && coached(back, 6) === 'low' && coached({ ...back, anchor: 'tally' }, 5) === 'low' && coached(null, 5) === 'low', 'under a card that names a ground Hunts opens on ' + [coached(back, 5), coached(back, 6), coached({ ...back, anchor: 'tally' }, 5), coached(null, 5)].join());
  /* THE TIP OF A BOSS OR OF THE RISK NEVER MOVES THE PICK (the 50-party audit, 2026-12-26: "Call Out the Rat King" opened a Level 29 party on The Sewer, Levels 5 to 9,
     and Start Hunt took it there): Hunts opens on the recommended ground, the ring leads to the boss on The Sewer's own line, its Boss tab and his fight, never to Start Hunt */
  const raised = (id, f) => STEP.cardFor(STEP.HUNT_TUTORIAL.find((r) => r.id === id), f), king = raised('king_call', { charLevel: 29, inParty: true, kingCall: { ok: true, need: 10 } }), pickRisk = raised('risk_pick', { charLevel: 29, inParty: true, advised: null });
  const bell = { row: rows.find((r) => r.hunt === 'bellstone_cut'), levels: [29], said: true }, opens = (card) => HL.openingPick(bell, rows, null, LC.sentGround(card), 29).hunt, ways = (card) => LC.ringPlan(card, { open: (id) => id === 'hunts' });
  ok('G5', LC.coachGround(king) === 'millrace_sewer' && LC.coachGround(pickRisk) === 'mosslight_glade' && opens(king) === 'bellstone_cut' && opens(pickRisk) === 'bellstone_cut' && LC.sentGround(back) === 'exit', 'under the Rat King\'s tip and the Risk\'s Hunts opens on ' + [opens(king), opens(pickRisk)].join());
  ok('G5', !ways(king).some((q) => q.includes('.hw-hunt-enter:not(')) && ways(king)[0].endsWith('.bf-go:not([disabled])') && ways(king).some((q) => q.includes('[data-tab="boss"]')) && ways(king).some((q) => q.endsWith('.hw-hunt[data-hunt="millrace_sewer"]')), 'the Rat King\'s tip rings ' + ways(king).join(' | '));
  ok('G5', ways(pickRisk)[0] === '[data-hs-win="hunts"] .hw-hunt-enter:not([disabled])', 'the Risk\'s tip rings ' + ways(pickRisk)[0]);
  { const w = ways(back), stop = w.findIndex((q) => q.includes('stop-jobs')); ok('G5', stop === 1 && w[0].includes('.hw-hunt-enter:not(') && stop < w.findIndex((q) => q.endsWith('.hw-hunt[data-hunt="exit"]')), 'a hero at a job shuts Start Hunt, and the ring stands on ' + w.join(' | ')); }
  /* G6: the list's two tags, on the advice and the ground whose gear beats it. */
  /* the lines below are the BASE world's advice (the literal anchor); a ground pack (src/data/grounds) is read without, so a new
     ground above the top can't turn "nothing above" red outside its lane (lane/b-ground-pack phase 2) */
  const { GROUND_PACKS } = await import(pathToFileURL(join(base, 'src/data/grounds/index.js')).href + '?t=' + Math.random());
  const packIds = new Set(GROUND_PACKS.map((p) => p.id));
  const baseRows = rows.filter((r) => !packIds.has(r.hunt));
  const tagged = async (lv, size = 1) => { const pays = await paysFor(base, { level: lv, size }), rec = HL.recommendation(Array(size).fill(lv), baseRows, pays), step = STEP.gearStep(baseRows, lv, rec.row.hunt);
    return baseRows.filter((r) => HL.adviceTag(r, rec, step)).map((r) => r.hunt + ':' + HL.adviceTag(r, rec, step)).join(); };
  ok('G6', await tagged(1) === 'mill_cellar:Tutorial', 'Level 1 reads ' + await tagged(1));
  ok('G6', await tagged(12) === 'mill_cellar:Tutorial,wickstead:Recommended,mosslight_glade:Better Gear', 'Level 12 reads ' + await tagged(12));
  ok('G6', await tagged(17) === 'mill_cellar:Tutorial,wickstead:Recommended,mosslight_glade:Better Gear', 'Level 17 reads ' + await tagged(17));
  /* G6 A PARTY READS THE LEVEL TAG, NEVER A PARTY CLAIM (lane/d-party-pace, the full-game sweep's A1: "Recommended for the party" sat on the Mill Cellar) */
  const parties = [await tagged(1, 4), await tagged(11, 4), await tagged(17, 4)];
  ok('G6', parties[0] === 'mill_cellar:Tutorial' && !/party/i.test(parties.join()), 'four friends read ' + parties.join(' | '));
  const war = rows.find((r) => r.hunt === 'coppercap_warrens');
  ok('G2', !!war && HL.heroWords(war) === 'Heroes: 1–4', 'the Warrens card reads ' + JSON.stringify(war && HL.heroWords(war)));
  ok('G2', rows.every((r) => !/party|one hero|solo/i.test(HL.heroWords(r))), 'a ground is labelled solo or party: ' + rows.map((r) => HL.heroWords(r)).join(' | '));
  const solo = rows.find((r) => r.groupFit !== 'party' && r.heroes > 1);
  ok('G2', !!solo && /^Heroes: 1–\d$/.test(HL.heroWords(solo)), 'a solo/both ground lost its offer: ' + (solo && HL.heroWords(solo)));
  /* G3 (panel 2026-11-01): the words say what the server allows. It walks in PARTY.maxSize on every ground (hr_hunt_party_start has no
     per-ground size), so no ground may name fewer: the Thicket read "up to 1 more" (now "Heroes: 1–N") over its two start tiles, and 3 and 4 walked in. */
  const most = (await import(pathToFileURL(join(base, 'src/data/party.js')).href + '?t=' + Math.random())).PARTY.maxSize;
  for (const r of rows) {
    const said = HL.heroWords(r);
    const named = Number((/^Heroes: 1–(\d+)$/.exec(said) || [])[1]);
    ok('G3', named === most, r.hunt + ' reads ' + JSON.stringify(said) + ', and the server walks in ' + most);
  }
  /* THE FIXTURE GROUND: since the Thicket gained four seats (Tyler 2026-11-02) no live ground has fewer start tiles than the party, so the rows above can't tell the party
     from the tiles. A copy of src with the Thicket cut back to the two tiles it had: it must still name the server's party. */
  const two = mkdtempSync(join(tmpdir(), 'hunt-floor-g3-'));
  try {
    cpSync(join(base, 'src'), join(two, 'src'), { recursive: true });
    const grounds = join(two, 'src/data/hunt-grounds.js');
    const FOUR_TILES = 'start: Object.freeze([[1, 19], [1, 18], [2, 19], [1, 20]]),';
    const text = readFileSync(grounds, 'utf8').replace(/\r\n/g, '\n');
    ok('G3', text.includes(FOUR_TILES), 'CONTROL: the Thicket\'s four start tiles moved, so the fixture ground was not built');
    writeFileSync(grounds, text.replace(FOUR_TILES, 'start: Object.freeze([[1, 19], [1, 18]]),'));
    const HL2 = await import(pathToFileURL(join(two, 'src/shell/hunt-list.js')).href + '?t=' + Math.random());
    const thin = HL2.huntRows().find((r) => r.hunt === 'meadowbrook_thicket');
    ok('G3', !!thin && thin.heroes === most, 'a ground of two start tiles names ' + (thin && thin.heroes) + ' heroes, and the server walks in ' + most);
  } finally { rmSync(two, { recursive: true, force: true }); }
  /* The leader's warning (2027-02-18-party-truth.sql): only the OTHER seats under the floor. */
  const glade = { band: [16, 31] };
  const seats = { me: 0, seats: [{ seat: 0, name: 'Wren', level: 5 }, { seat: 1, name: 'Sorrel', level: 9 }, { seat: 2, name: 'Bram', level: 20 }, { seat: 3, name: 'Null', level: null }] };
  const low = HL.seatsUnder(glade, seats);
  ok('G3', low.under.map((s) => s.name).join() === 'Sorrel', 'seatsUnder reads ' + JSON.stringify(low));
  ok('G3', HL.underWords(glade, low.under) === 'Under Level 16 (death risk): Sorrel (9)' && HL.underWords(glade, []) === '', 'the warning reads ' + HL.underWords(glade, low.under));
  /* QA pass 9 F6: a party on Careful or Steady ("No deaths") is never warned of one; on Bold, or with no stance known, it is. And the member's notice,
     which carries no Risk, claims none */
  const safely = ['careful', 'steady'].map((k) => HL.underWords(glade, low.under, k));
  ok('G3', safely.every((w) => w === 'Under Level 16: Sorrel (9)') && /death risk/.test(HL.underWords(glade, low.under, 'bold')), 'the warning reads ' + JSON.stringify(safely) + ' on a safe stance, ' + HL.underWords(glade, low.under, 'bold') + ' on Bold');
  const PW = await import(pathToFileURL(join(base, 'src/data/party-words.js')).href + '?t=' + Math.random());
  const told = PW.noticeWords({ kind: 'ground_warn', who: 'Wren', hunt: 'x' }, { name: 'Sorrel', ground: 'Mosslight Glade' });
  ok('G3', told === 'Wren picked Mosslight Glade, above Sorrel’s Level', 'the member is told ' + JSON.stringify(told));
  /* THE RISK IN IT (12-targets 12; 1112-party-notice-risk.sql): a hunt that goes past Depth 25 says so and says Death (its stance is bold, 3600-one-depth-rule.sql); none, an unknown
     one or one on another kind of notice reads as none. And the leader's ask covers the Risk it was asked on (tests/party-ui.mjs plays it). */
  /* a boss room the leader opens on the one Risk that can kill (BR-1, 12-targets 15.2 part 6): the boss and the Risk, never a Level */
  const RH = await import(pathToFileURL(join(base, 'src/data/boss-halls.js')).href);
  const inRoom = (hunt, risk) => PW.noticeWords({ kind: 'ground_warn', who: 'Wren', hunt, risk }, { name: 'Sorrel', ground: 'x', room: RH.roomOfHunt(hunt) });
  ok('G3', inRoom('millrace_sewer_called', 'bold') === 'Wren calls out the Rat King on Bold. Sorrel can die there.' && inRoom('krells_hold_hall', 'bold') === 'Wren opens Lord Krell’s hall on Bold. Sorrel can die there.',
    'a room on Bold reads ' + JSON.stringify([inRoom('millrace_sewer_called', 'bold'), inRoom('krells_hold_hall', 'bold')]));
  ok('G3', [null, 'no_such_stance'].every((r) => !/Steady/.test(inRoom('millrace_sewer_called', r))), 'a room with no Risk it knows reads ' + JSON.stringify(inRoom('millrace_sewer_called', null)));
  ok('G3', inRoom('millrace_sewer_called', 'steady') === 'Wren calls out the Rat King on Steady' && RH.roomOfHunt('mosslight_glade') === null, 'a room on Steady reads ' + inRoom('millrace_sewer_called', 'steady'));
  const onRisk = (risk, kind = 'ground_warn') => PW.noticeWords({ kind, who: 'Wren', hunt: 'x', risk }, { name: 'Sorrel', ground: 'Mosslight Glade' });
  ok('G3', onRisk('careful') === told && onRisk('steady') === told,
    'within the safe Depths the member is told ' + JSON.stringify([onRisk('careful'), onRisk('steady')]));
  ok('G3', onRisk('bold') === 'Wren picked Mosslight Glade, past Depth 25 and above Sorrel’s Level. Sorrel can die there.', 'past the safe Depths the member is told ' + JSON.stringify(onRisk('bold')));
  /* a pick on Bold is told to every friend, in range too (1912-party-told-before-bold.sql): the Level is said only of a hero under it */
  const inRange = (risk) => PW.noticeWords({ kind: 'ground_warn', who: 'Wren', hunt: 'x', risk }, { name: 'Sorrel', ground: 'Mosslight Glade', under: false });
  ok('G3', inRange('bold') === 'Wren picked Mosslight Glade, past Depth 25. Sorrel can die there.' && inRange(null) === told, 'a hero in range is told ' + JSON.stringify([inRange('bold'), inRange(null)]));
  /* two heroes in one line take the verb of two, where the language has one (the second party audit, 2026-12-27: "Osric i Nell może tam zginąć") */
  const mod = (p) => import(pathToFileURL(join(base, p)).href), L = await mod('src/data/lang.js'), { noticeLine } = await mod('src/shell/party-end-lines.js'), can = {};
  for (const [code, one, two] of [['pl-PL', 'może', 'mogą'], ['pt-BR', 'pode', 'podem']]) {
    L.setLang(code, (await mod('src/data/text/' + code + '/pack.js')).PACK);
    try { can[code] = [[0], [0, 1]].map((h) => noticeLine({ kind: 'ground_warn', who: 'Wren', hunt: 'mosslight_glade', risk: 'bold' }, h.length > 1 ? 'Osric i Nell' : 'Osric', h.map(() => ({ read: () => null })))); } finally { L.setLang('en'); }
    ok('G3', new RegExp('Osric ' + one + ' ').test(can[code][0]) && new RegExp('Osric i Nell ' + two + ' ').test(can[code][1]), 'one hero and two on Bold in ' + code + ' read ' + JSON.stringify(can[code]));
  }
  ok('G3', [null, undefined, 'no_such_stance', 'toString', 7].every((r) => onRisk(r) === told) && onRisk('bold', 'left') === 'Wren left the party',
    'with no Risk it knows the member is told ' + JSON.stringify([null, 'no_such_stance', 'toString'].map((r) => onRisk(r))) + ', a leave ' + JSON.stringify(onRisk('bold', 'left')));
  /* QA pass 9 F8: no Level XP held, none to lose ("Death: about −0 Level XP") */
  ok('W1', /\nDeath: No Level XP to lose$/.test(HL.rangeWords(glade, 1, 0, 'bold', 0)) && /\nDeath: No Level XP to lose$/.test(HL.rangeWords(glade, 1, 500, 'bold', 0)) && /\nDeath: about −[1-9]/.test(HL.rangeWords(glade, 5, 0, 'bold', 5000)),
    'a hero at the foot of Level 1 reads ' + JSON.stringify(HL.rangeWords(glade, 1, 0, 'bold', 0)));
  /* QA pass 6: the page's line lists EVERY hero under the floor, the leader too (a Level 5 leader was left off) */
  const all = HL.seatsUnder(glade, seats, 5);
  ok('G3', all.under.map((s) => s.name).join() === 'Wren,Sorrel', 'the page lists the leader too: ' + JSON.stringify(all));
  ok('G3', /seatsUnder\(r, party, level\)/.test(read('src/shell/windows/hunts.js')), 'the page passes this hero Level');
  /* The Hunts window is the list (hunts.js) and the picked ground's page (hunt-detail.js, master-detail 2026-10-22). */
  const win = read('src/shell/windows/hunts.js') + read('src/shell/windows/hunt-detail.js');
  /* G9 AN OUTGROWN GROUND IS NEVER OFFERED (blind playthrough 2026-11-19, P1, played: a Level 5 leader with a Level 1 friend saw the Mill Cellar
     "Outgrown · Recommended" with Enter with Party on, and the refusal said "Wren is not ready"; the door refuses the leader `outgrown`). By the
     server's Levels: the advice skips a ground the top Level has outgrown, Enter is off saying who outgrew it, and the server's seat refusal is said
     as outgrown, naming the hero and the ground. A floor is still only a warning (W2): this is the door's exit, not the floor. */
  {
    const cellar = rows.find((r) => r.hunt === 'mill_cellar');
    /* (a party's exit is 8: two or more go back down for the Gnawler, 2026-12-25) */
    const duo = { me: 0, seats: [{ seat: 0, name: 'Wren', level: 8 }, { seat: 1, name: 'Pip', level: 1 }] };
    const rec = HL.recommendation(HL.adviceLevels(8, duo), rows);
    ok('G9', !!rec.row && rec.row.hunt !== 'mill_cellar' && rec.row.band[0] <= 8, 'a Level 8 and a Level 1 are advised ' + (rec.row && rec.row.hunt) + ', the ground the leader has outgrown');
    ok('G9', HL.recommendation([4, 1], rows).row.hunt === 'mill_cellar', 'CONTROL: a party under the exit is still advised the Cellar: ' + HL.recommendation([4, 1], rows).row.hunt);
    const has = typeof HL.seatsOutgrown === 'function' && typeof HL.outgrownWords === 'function';
    ok('G9', has, 'hunt-list.js reads no seat that has outgrown a ground (seatsOutgrown, outgrownWords)');
    const grown = has ? HL.seatsOutgrown(cellar, duo, 8) : [];
    if (has) ok('G9', grown.map((s) => s.name).join() === 'Wren' && HL.outgrownWords(cellar, grown, duo) === 'Wren (8) outgrew this hunting ground. Maximum Level: 8.',
      'Enter\'s off line reads ' + JSON.stringify(HL.outgrownWords(cellar, grown, duo)));
    if (has) ok('G9', HL.seatsOutgrown(cellar, { me: 0, seats: duo.seats.map((x) => ({ ...x, level: 7 })) }, 7).length === 0, 'a party of 7s is kept from the Gnawler');
    if (has) ok('G9', HL.outgrownWords(cellar, HL.seatsOutgrown(cellar, null, 5), null) === 'You\'ve outgrown this hunting ground. Maximum Level: 5.' && HL.seatsOutgrown(cellar, null, 4).length === 0
      && HL.seatsOutgrown(rows.find((r) => r.hunt === 'meadowbrook_thicket'), duo, 5).length === 0, 'alone, or a ground with no exit, reads wrong');
    /* ...the leader's Move party here too (party-move.js, newcomer audit 2026-12-11 #3): its line holds the outgrown seat as Enter's does */
    ok('G9', win.includes('only = first || ((hunts && !move) || again ? \'\' : outgrownWords(r, grown, party));') && win.includes('if (only || trains || job) prop(enter, \'disabled\', true);'),
      'the Hunts window does not turn Enter off for an outgrown seat');
    const IW = await import(pathToFileURL(join(base, 'src/shell/intent-words.js')).href + '?t=' + Math.random());
    const said = IW.refusalText({ ok: false, error: 'not_ready', seats: [{ seat: 0, name: 'Wren', error: 'outgrown', hunt: 'mill_cellar' }] });
    ok('G9', said === 'Hunt not started. Wren has outgrown Mill Cellar.', 'the server\'s outgrown seat reads ' + JSON.stringify(said));
  }
  /* G10 A LEVEL MINUTES AWAY COUNTS AS REACHED (newcomer audit 2026-12-05, played: a Level 4 hero 97% of the way to 5 was Recommended the Mill Cellar,
     whose hunt ends at 5, and was in it 15 s). adviceOf reads the server's `level` block and `gold_estimate` section: within NEAR_LEVEL_S of the
     next Level at the Level XP an hour the server says the advised ground pays, the hero is advised as at that Level */
  {
    /* the first Level past the tutorial whose next one is advised another ground (the tutorial's own is never said, whatever is left: 2026-12-25) */
    const roadAt = async (lv) => HL.recommendation(lv, rows, (await advice(lv, 1)).pays);
    let at = 5; while (at < 30 && (await roadAt(at)).row.hunt === (await roadAt(at + 1)).row.hunt) at++;
    const here = (await roadAt(at)).row.hunt, est = await sectionFor(base, { level: at });
    const heroAt = (into, need) => ({ read: (k) => ({ level: { xp: 1000 + into, level: at, into, need }, gold_estimate: est })[k] });
    const xp = est.grounds[here] && est.grounds[here].xp;
    ok('G10', at < 30 && Number.isInteger(xp) && xp > 0, 'CONTROL: no Level under 30 moves the advice: ' + JSON.stringify([at, here]));
    const need = xp * 100;   // a Level whose rest is far more than ten minutes away
    const far = HL.adviceOf(heroAt(0, need)), near = HL.adviceOf(heroAt(need - Math.floor(xp / 12), need));
    ok('G10', !!far && far.said && far.levels.join() === String(at), 'CONTROL: a Level ' + at + ' hero hours from the next is advised at ' + (far && far.levels));
    ok('G10', !!near && near.levels.join() === String(at + 1), 'a Level ' + at + ' hero five minutes from the next is advised at ' + (near && near.levels));
    const four = await sectionFor(base, { level: 4 }), low = HL.adviceOf({ read: (k) => ({ level: { xp: 1000, level: 4, into: 0, need: 1e9 }, gold_estimate: four })[k] });
    ok('G10', !!low && !low.said, 'the tutorial\'s ground is recommended to a Level 4 hero');
    ok('G10', HL.adviceLevel({ level: 4, into: 90, need: 100 }, { xp: 60 }) === 5 && HL.adviceLevel({ level: 4, into: 0, need: 100 }, { xp: 60 }) === 4
      && HL.adviceLevel({ level: 4, into: 99, need: 100 }, null) === 4, 'adviceLevel reads the ten minutes wrong');
  }
  /* G12 ITS OWN HUNTS DECIDE (Tyler 2026-12-25, his own party's numbers: Greenfire Smelter at 285,634 XP/h Recommended over Hask's Ford at 338,349) */
  {
    const L4 = [45, 46, 44, 44], usual = rows.find((r) => r.hunt === 'greenfire_smelter'), est = { xp: 260000 };
    const b = (more = {}, kind = 'party') => ({ grounds: Object.fromEntries(Object.entries({ coppercap_warrens: [257139, 9969], greenfire_smelter: [285634, 16200], hasks_ford: [338349, 19607], ...more })
      .filter(([, v]) => v).map(([h, [xpH, balanceH]]) => [h, { solo: null, party: null, [kind]: { xpH, balanceH } }])) });
    const got = (bests, levels = L4, e = est, party = true) => (HL.provenGround(levels, rows, usual, e, bests, party) || {}).hunt || null;
    ok('G12', got(b()) === 'hasks_ford', 'the ground his party earned most on is not the pick: ' + got(b()));
    ok('G12', got(b({ hasks_ford: [250000, 90000] })) === 'greenfire_smelter', 'a ground that paid less Level XP is picked: ' + got(b({ hasks_ford: [250000, 90000] })));
    ok('G12', got(b({ hasks_ford: [280000, 30000] })) === 'hasks_ford' && got(b({ hasks_ford: [290000, 9000] })) === 'greenfire_smelter', 'two grounds within a twentieth on Level XP are not settled by gold');
    ok('G12', got(b({ greenfire_smelter: null })) === null && got(b({ hasks_ford: null, coppercap_warrens: null })) === null && got(null) === null && got(b({}, 'solo')) === null, 'with nothing to compare, its hunts still name a ground');
    ok('G12', got(b({ greenfire_smelter: [90000, 5000], hasks_ford: [200000, 9000], coppercap_warrens: null })) === 'greenfire_smelter', 'a record from many Levels ago sinks the usual pick');
    ok('G12', got(b(), [54, 54, 54, 54], null) !== 'hasks_ford' && got(b(), [45, 46, 44, 39]) !== 'hasks_ford', 'a ground outside one hero\'s Level is picked by its record');
    /* the hero as the server sends it: the list's tag, the opening, the end card; the road's row stays the server's */
    const env = { level: { xp: 9e6, level: 45, into: 0, need: 9e9 }, gold_estimate: { level: 44, grounds: { coppercap_warrens: { open: 170, pay: 1101, xp: 150000, gold: 22000 }, greenfire_smelter: { open: 285, pay: 1230, xp: 260000, gold: 17000 }, hasks_ford: { open: 730, pay: 1166, xp: 240000, gold: 18000 } } },
      hunt_bests: { min_ms: 600000, grounds: { greenfire_smelter: { solo: { xp_h: 285634, balance_h: 16200 } }, hasks_ford: { solo: { xp_h: 338349, balance_h: 19607 } } } },
      danger: { risk: null, held: { coppercap_warrens: 190, greenfire_smelter: 305, hasks_ford: 710 }, deepest: {}, playing: null } };
    const cs = { read: (k) => env[k] }, a = HL.adviceOf(cs), tags = rows.filter((r) => HL.adviceTag(r, a, null) === 'Recommended').map((r) => r.hunt).join();
    ok('G12', a.row.hunt === 'greenfire_smelter' && a.proven?.hunt === 'hasks_ford' && tags === 'hasks_ford' && HL.advisedHunt(cs) === 'hasks_ford' && HL.openingPick(a, rows, null).hunt === 'hasks_ford', 'the hero is advised ' + JSON.stringify([a.row.hunt, a.proven?.hunt, tags, HL.advisedHunt(cs)]));
    ok('G12', HL.nextGroundFrom('greenfire_smelter', a, rows)?.hunt === 'hasks_ford' && HL.nextGroundFrom('hasks_ford', a, rows) === null, 'the end card sends him from the Smelter to ' + HL.nextGroundFrom('greenfire_smelter', a, rows)?.hunt);
    ok('G12', read('src/shell/windows/hunts-iron.js').includes('new Set(rec.said ? [rec.fresh, pickOf(rec)]'), 'the list marks another ground than the pick');
  }
  /* G11 A GROUND NEVER HUNTED THAT IS AS GOOD A TRIP (mock players 2026-12-24: every four walked one road and none was ever sent to the Glade, the Smelter or
     the Icehouse): it goes before the usual pick until this hero has hunted it once, in its band for every seat, for FRESH_PM of the pick's pay or more;
     the usual pick itself never moves (the server's Keep going walks it), and with no record sent nothing is named */
  {
    const L4 = [21, 21, 21, 21], pays = await paysFor(base, { level: 21, size: 4 }), usual = HL.recommendation(L4, rows, pays).row, got = (...a) => (HL.freshGround(...a) || {}).hunt || null;
    const road = new Set(['mill_cellar', 'millrace_sewer', 'meadowbrook_thicket', 'wickstead', 'quickthorn_maze']);
    ok('G11', usual.hunt === 'quickthorn_maze' && got(L4, rows, pays, usual, road) === 'mosslight_glade', 'a four at 21 off the Maze is sent to ' + got(L4, rows, pays, usual, road));
    ok('G11', got(L4, rows, pays, usual, new Set([...road, 'mosslight_glade'])) === null, 'a ground hunted once is still named');
    ok('G11', got(L4, rows, pays, usual, new Set(['wickstead'])) === null, 'a usual pick never hunted is passed over for another new ground');
    ok('G11', got(L4, rows, pays, usual, null) === null, 'a ground is named with no record from the server');
    ok('G11', got(L4, rows, { ...pays, mosslight_glade: Math.floor(pays[usual.hunt] * 0.84) }, usual, road) === null, 'a ground at 84% of the pay is named');
    ok('G11', got([21, 21, 21, 15], rows, pays, usual, road) === null && got([21, 21, 21, 32], rows, pays, usual, road) === null, 'a ground outside one seat\'s Level is named');
    /* every Level: whatever is named holds the company and pays its share */
    const bad = [], named = new Set();
    for (const size of [1, 4]) for (let lv = 5; lv <= 75; lv++) {
      const p = await paysFor(base, { level: lv, size, role: size === 1 ? 'ranger' : null }), rec = HL.recommendation(Array(size).fill(lv), rows, p);
      if (!rec.said) continue;
      const f = HL.freshGround(Array(size).fill(lv), rows, p, rec.row, new Set([rec.row.hunt]));
      if (f && size === 4) named.add(f.hunt);
      if (f && (f.hunt === rec.row.hunt || lv < f.band[0] || lv > f.band[1] || p[f.hunt] < p[rec.row.hunt] * 0.85)) bad.push(size + ' at ' + lv + ': ' + f.hunt);
    }
    ok('G11', !bad.length && ['mosslight_glade', 'greenfire_smelter', 'the_icehouse'].every((g) => named.has(g)), 'named wrong: ' + bad.join() + '; ever named to a four: ' + [...named].join());
    /* the hero as the server sends it, and every screen's answer */
    const est = await sectionFor(base, { level: 21 }), first = HL.recommendation([21], rows, Object.fromEntries(Object.entries(est.grounds).map(([h, g]) => [h, g.pay]))).row;
    const hero = (held, hunt = null) => ({ read: (k) => ({ level: { xp: 9e5, level: 21, into: 0, need: 9e9 }, gold_estimate: est, danger: held && { risk: null, held, deepest: {}, playing: null },
      hunt: hunt && { session_id: 's1', hunt_id: hunt, ended: true, session: { end_reason: 'left' } } })[k] });
    const a = HL.adviceOf(hero({ [first.hunt]: 40 })), seen = HL.adviceOf(hero({ [first.hunt]: 40 }, a.fresh && a.fresh.hunt));
    ok('G11', !!a.fresh && a.row.hunt === first.hunt && HL.advisedHunt(hero({ [first.hunt]: 40 })) === a.fresh?.hunt, 'the hero is advised ' + JSON.stringify([a.row.hunt, a.fresh?.hunt]));
    ok('G11', !seen.fresh || seen.fresh.hunt !== a.fresh?.hunt, 'the ground its latest hunt was on still reads as never hunted');
    ok('G11', HL.adviceOf(hero(null)).fresh === null && HL.advisedHunt(hero(null)) === first.hunt, 'with no danger section a new ground is named');
    const at = (endReason) => HL.openingPick(a, rows, { huntId: first.hunt, endReason }, null, 21).hunt;
    ok('G11', at('left') === a.fresh?.hunt && at(null) === first.hunt, 'Hunts opens on ' + at('left') + ' after a hunt, ' + at(null) + ' in one');
    /* a death on the ground picked by hand gives the pick back to the recommendation, once: the same ground picked again stays (played 2026-12-24) */
    const sc = { pick: 'gallowgate' }, died = { ended: true, endReason: 'died', sessionId: 's9', huntId: 'gallowgate' };
    const fell = [HL.diedOnPick(sc, { ...died, endReason: 'stamina' }), HL.diedOnPick(sc, died), HL.diedOnPick(sc, died), HL.diedOnPick({ pick: first.hunt }, died)];
    ok('G11', at('died') === first.hunt && fell.join() === 'false,true,false,false' && read('src/shell/windows/hunts.js').includes('if (sc.opened && !sc.door && diedOnPick(sc, h)) sc.auto = true;'), 'after a death Hunts opens on ' + at('died') + ', the pick given back ' + fell);
    const tag = (r) => r && HL.adviceTag(r, a, null);   // a planted fault that names no new ground is red by its rule, never a crash
    ok('G11', tag(a.fresh) === 'Not Yet Hunted' && tag(a.row) === 'Recommended', 'the tags read ' + [tag(a.fresh), tag(a.row)]);
    ok('G11', JSON.stringify(HL.nextGroundFrom(first.hunt, a, rows)) === JSON.stringify(HL.nextGroundFrom(first.hunt, { ...a, fresh: null }, rows)), 'the road\'s next ground moved, which the server\'s Keep going walks');
    /* the end card's Next Hunting Ground names it, never off an outgrown ground (Keep going walks the road), and a hero with no hunt draws its card */
    const BT = await import(pathToFileURL(join(base, 'src/shell/back-in-town.js')).href);
    const card = (h, end) => { const cs = hero({ [first.hunt]: 40 }, h), was = cs.read; cs.slot = 0; cs.read = (k) => (k === 'hunt' && h ? { ...was(k), session: { end_reason: end } } : was(k));
      const g = BT.townStepsOf(cs).steps.find((s) => s.id === 'ground'); return g ? g.place.hunt : null; };
    ok('G11', card(first.hunt, 'left') === a.fresh?.hunt && card(first.hunt, 'outgrown') === null && card(null) === null, 'the end card points at ' + JSON.stringify([card(first.hunt, 'left'), card(first.hunt, 'outgrown'), card(null)]));
    const IR = await import(pathToFileURL(join(base, 'src/shell/windows/hunts-iron.js')).href), lines = IR.ledgerLines(rows, 21, a), marks = lines.filter((l) => !l.head);
    ok('G11', marks.filter((l) => l.rec).map((l) => l.hunt).sort().join() === [a.fresh?.hunt, a.row.hunt].sort().join() && marks.map((l) => l.hunt).join() === rows.map((r) => r.hunt).join(), 'the list, in Level order, marks ' + JSON.stringify(lines.map((l) => [l.hunt, l.rec])));
  }
  /* the party's Levels: each seat's, this hero's own at the server's Level (hunt-list.js adviceLevels, which the summary's Next ground reads too) */
  ok('G2', JSON.stringify(HL.adviceLevels(7, { me: 0, seats: [{ seat: 0, level: 3 }, { seat: 1, level: 12 }] })) === '[7,12]' && HL.adviceLevels(7, null) === 7,
    'the advice\'s Levels are not every seat\'s: ' + JSON.stringify(HL.adviceLevels(7, { me: 0, seats: [{ seat: 0, level: 3 }, { seat: 1, level: 12 }] })));
  /* G13 (play reviews 2026-12-29: three parties came home at Level 16 to the Sewer, Levels 5 to 9, and the report of the hunt still on said nothing): past the ground's Levels it names the next one, and only then */
  {
    const { outgrownNow } = await import(pathToFileURL(join(base, 'src/shell/back-in-town.js')).href + '?t=' + Math.random());
    const on = (level, ended = false) => outgrownNow({ slot: 0, read: (k) => ({ level: { xp: 9e5, level, into: 0, need: 9e9 }, hunt: { session_id: 's1', hunt_id: 'millrace_sewer', ended, session: { hunt: 'millrace_sewer' } },
      gold_estimate: { level, grounds: { millrace_sewer: { open: 60, pay: 700, xp: 9000, gold: 900 }, wickstead: { open: 60, pay: 1000, xp: 12000, gold: 1200 } } } })[k] });
    const said = [on(16), on(9), on(16, true)].map((x) => x && [x.band.join(), x.name]);
    ok('G13', JSON.stringify(said) === JSON.stringify([['5,9', 'Wickstead'], null, null]), 'the report of a hunt still on says ' + JSON.stringify(said) + ' at Levels 16 and 9, and once it ended');
  }
  ok('G2', win.includes('const rec = adviceOf(cs, list) ||') && win.includes('adviceTag(r, rec, step)') && win.includes('gearStep(list, Math.min(...rec.levels),'), 'the Hunts window does not read the one advice');
  ok('W2', win.includes("text(det.querySelector('.hw-hunt-warn'), [page ? '' : rangeWords(r, level, blessed ? blessed.permille : 0, risk, levelXpOf(cs), stakes), page ? '' : underWords(r, under, risk), page ? '' : shareWords(r, party, level), boldFloorWords(r, risk, party, level, !!page)].filter(Boolean).join('\\n'));") && win.includes('<p class="hw-hunt-warn"></p>')
    && win.includes("text(det.querySelector('.hw-hd-who'), heroWords(r));"),
    'the Hunts line does not draw rangeWords');
  ok('W2', !/prop\([^)]*'disabled'[^)]*(short|rangeWords)/.test(win), 'Enter must never be disabled by the level warning');
  /* ...and every confirm spoken on a message line is that ask, never a flag kept beside it (the sweep: the summary's Hunt again and its bill, the two-hands
     equip, the outfit bundle's strip) */
  for (const f of ['src/shell/windows/hunts.js', 'src/shell/windows/hunt-summary.js', 'src/shell/carry-on.js', 'src/shell/windows/inventory/actions.js']) {
    const s9 = read(f);
    ok('W2', s9.includes('askStands(') && s9.includes('dropAsk(') && !/\bsc\.(?:warned|billed|handsArm)\b/.test(s9), f + ' keeps a spoken confirm as a flag beside its words');
  }
  /* THE ONE ASK (QA pass 9 F1, P1: a leader alone under the floor armed a key the page never looked for, so the button stayed "Enter with party" over an armed
     confirm; the window closed, the note went, the flag stayed, and one press walked it in). One function says what Enter asks, for the press and the page, and
     the ask stands only while its own words are the line's (src/shell/armed-ask.js). tests/party-ui.mjs UI-ASK plays it. */
  const HW = await import(pathToFileURL(join(base, 'src/shell/go-ask.js')).href + '?t=' + Math.random());
  const AA = await import(pathToFileURL(join(base, 'src/shell/armed-ask.js')).href + '?t=' + Math.random());
  const g16 = { hunt: 'mosslight_glade', band: [16, 31] };
  const HF = await import('../src/shell/windows/hunt-facts.js');
  const asks = (o) => HW.enterAskOf(Object.assign({ r: g16, party: null, level: 10, risk: 'bold', free: [], rejoining: false, gap: HF.gapWords }, o));
  const lead = (others) => ({ me: 0, isLeader: true, seats: [{ seat: 0, name: 'Wenna', level: 10 }, ...others] });
  ok('W2', !!asks({}) && asks({}).tell === false && asks({ level: 16 }) === null, 'a hero alone under the floor is asked ' + JSON.stringify(asks({})) + ', at it ' + JSON.stringify(asks({ level: 16 })));
  ok('W2', !!asks({ party: lead([]) }) && asks({ party: lead([]) }).tell === false, 'a leader alone under the floor walks in unasked: ' + JSON.stringify(asks({ party: lead([]) })));
  const two1 = asks({ party: lead([{ seat: 1, name: 'Tobin', level: 5 }]) }), two2 = asks({ party: lead([{ seat: 1, name: 'Tobin', level: 5 }, { seat: 2, name: 'Oren', level: 6 }]) });
  ok('W2', !!two1 && two1.tell === true && two2.key !== two1.key && /^Under Level 16 \(death risk\): Wenna \(10\), Tobin \(5\)\. Party notified\./.test(two1.words), 'a leader\'s other seat under the floor is asked ' + JSON.stringify([two1, two2]));
  /* where the ground's own warning stands over the press (?ui=iron, `own`: this account's heroes going) the ask names no hero a second time, only how far under the party is, and a party
     that is all this account's is told of nothing (review 2026-12-23 H21). Another player's hero in it is, and the line says so */
  {
    const p = lead([{ seat: 1, name: 'Tobin', level: 5 }]), mine = asks({ party: p, own: 2 }), shared = asks({ party: p, own: 1 });
    ok('W2', !!mine && mine.tell === false && mine.key === two1.key && mine.words === 'Your party is 11 Levels below the recommended minimum.', 'a party of this account\'s own heroes, under a page that already warns, is asked ' + JSON.stringify(mine));
    ok('W2', !!shared && shared.tell === true && shared.key === two1.key && !/Tobin/.test(shared.words) && /Party notified\./.test(shared.words), 'a party with another player\'s hero in it is asked ' + JSON.stringify(shared));
    ok('W2', win.includes('own: page ? going.length : 0') && win.includes('own: IRON.body && uiIron(ctx.doc) ? sends.length : 0') && win.includes('sends = goingOwn(ctx.peers(), cs, lead, rejoining);'), 'the page and its press do not both say how many of this account\'s heroes go');
  }
  /* a leader who changes the Risk after asking has told nobody of the new one: every Risk is its own ask, the same one the same (12-targets 12), and the end
     card's Hunt Again (goAskOf) reads the server's the same way */
  {
    const perRisk = (risk) => asks({ party: lead([{ seat: 1, name: 'Tobin', level: 5 }]), risk }).key;
    const keys = ['bold', 'steady', 'careful', null].map(perRisk);
    ok('W2', new Set(keys).size === 4 && perRisk('bold') === keys[0], 'the leader\'s ask reads one key on two Risks: ' + JSON.stringify(keys));
    const card = (risk) => HW.goAskOf({ read: (k) => (k === 'danger' ? { risk, held: {}, playing: null } : k === 'level' ? { xp: 0, level: 10, into: 0, need: 100 } : undefined) },
      'mosslight_glade', { party: lead([{ seat: 1, name: 'Tobin', level: 5 }]) });
    ok('W2', !!card('bold') && card('bold').tell === true && card('bold').key !== card('steady').key && card('bold').key === card('bold').key,
      'the end card\'s Hunt Again asks ' + JSON.stringify([card('bold'), card('steady')]));
  }
  ok('W2', asks({ party: Object.assign(lead([]), { isLeader: false, me: 1 }) }) === null && asks({ party: Object.assign(lead([]), { isLeader: false, me: 1 }), rejoining: true }) !== null, 'a member\'s Enter (the leader\'s) or its Rejoin asks wrong');
  ok('W2', /:alone$/.test((asks({ level: 20, free: [{ slot: 1, name: 'Kett' }] }) || {}).key || '') && asks({ level: 20, free: [{ slot: 1, name: 'Kett' }], rejoining: true }) === null, 'a hero leaving its own in town is asked ' + JSON.stringify(asks({ level: 20, free: [{ slot: 1, name: 'Kett' }] })));
  /* A FRIEND'S RUNNING HUNT ON BOLD (1911-party-hunt-risk.sql): only Bold can kill, and the friend picked it, so the press into it asks once, in range too; a hunt
     this account's own hero leads, one on another Risk, and one the server says nothing of ask nothing more */
  {
    const member = { isLeader: false, me: 1, seats: [] }, P = '00000000-0000-4000-8000-0000000000ab';
    const bold = asks({ level: 20, party: member, rejoining: true, bold: true }), low = asks({ party: member, rejoining: true, bold: true }), full = asks({ level: 20, party: member, rejoining: true, bold: true, dry: 'Kett has no Stamina.' });
    ok('W2', !!bold && bold.words === 'This hunt goes past Depth 25. Heroes can die. Press again to go.' && /:bold$/.test(bold.key) && !bold.tell && asks({ level: 20, party: member, rejoining: true }) === null, 'a press into a friend\'s hunt on Bold is asked ' + JSON.stringify(bold));
    ok('W2', !!low && /:me:bold$/.test(low.key) && /^This hunt goes past Depth 25/.test(low.words) && !!full && /^Kett has no Stamina\. This hunt goes past Depth 25/.test(full.words), 'with another ask beside it: ' + JSON.stringify([low, full]));
    const seat = (n, name, hunting) => ({ seat: n, name, level: 20, weapon: 'sword', hunting });
    const friends = (risk, o = {}) => {
      const members = [seat(0, 'Rook', !o.home), seat(1, 'Kett', !!o.kett), seat(2, 'Wren', false)], hero = (slot, self, playing) => ({ slot, read: (k) => ({ party: { id: P, hunt: 'mosslight_glade', max: 4, leader_seat: o.own ? 2 : 0, self_seat: self, members, hunt_risk: playing ? null : risk },
        danger: { risk: 'steady', held: {}, playing: playing || null }, name: slot ? 'Wren' : 'Kett' })[k] });
      const kett = hero(0, 1, o.kett ? { hunt: 'mosslight_glade', from: 'bold', risk: o.kett, start: 0, step: 0, cool: 0 } : null), wren = hero(1, 2);
      const at = [{ characters: () => [kett, wren] }, o.kett || o.own ? wren : kett, o.at || 'mosslight_glade'];
      shown.push(HW.friendRisk(...at));
      return HW.boldJoin(...at);
    };
    const shown = [];
    const got = [friends('bold'), friends('bold', { kett: 'bold' }), friends(null, { kett: 'steady' }), friends('steady'), friends(null), friends('bold', { own: true }), friends('bold', { home: true }), friends('bold', { at: 'mill_cellar' }), friends('reckless')].map(Number).join('');
    ok('W2', got === '110000000', 'a friend\'s hunt on Bold (told, played by an own hero), then settled to Steady, on Steady, unsaid, led from here, home, another ground, an unknown Risk: ' + got);
    /* ...and the Risk the press carries is the one the page read (1912 p_risk): none said where the page was told of none, nothing for a hunt that is no friend's */
    ok('W2', JSON.stringify(shown) === '["bold","bold","steady","steady","none",null,null,"none","none"]', 'the Risk each of those presses carries: ' + JSON.stringify(shown));
    const card = read('src/shell/windows/hunt-summary.js');
    ok('W2', win.includes('const shown = friendRisk(ctx.account, cs, hunt);') && win.includes('packFor(bagOf(cs)), preset, shown)), !rejoining)') && card.includes('risk: friendRisk(ctx.account, cs, args.hunt) })'), 'Join Hunt and the end card\'s Rejoin do not both carry the Risk they showed');
    /* THE WAIT (1912 party_told): a Start on Bold is asked again once the friends had their seconds, each second said; one that is told for ever gives up and says so */
    const PI = await import(pathToFileURL(join(base, 'src/session/party-intents.js')).href + '?t=' + Math.random());
    const wait = async (answers) => { const said = [], slept = [];
      const last = await PI.toldFirst(async () => ({ ok: true, body: answers.length > 1 ? answers.shift() : answers[0] }), (n) => said.push(n), async (ms) => { slept.push(ms); });
      return JSON.stringify([last.body.ok === true ? 'went' : last.body.error, said.join(), slept.reduce((a, b) => a + b, 0)]); };
    const told1 = { ok: false, error: 'party_told', wait_ms: 2500 }, waits = [await wait([told1, { ok: true }]), await wait([{ ok: false, error: 'not_ready' }]), await wait([{ ...told1, wait_ms: 1000 }]), await wait([{ ...told1, wait_ms: 9e9 }, { ok: true }])];
    ok('W2', waits[0] === '["went","3,2,1",2500]' && waits[1] === '["not_ready","",0]' && waits[2] === '["party_told","1,1",2000]' && waits[3].endsWith(',15000]'), 'told, refused, told for ever, a wait past all sense: ' + waits.join(' '));
    /* ...and the page asks before it closes while the press waits, and only then: a reload in that wait left the night's hunt unstarted (the second party audit, 2026-12-27) */
    { const was = [globalThis.addEventListener, globalThis.removeEventListener], on = new Set(), seen = [], answers = [told1, { ok: true }];
      globalThis.addEventListener = (k, f) => { if (k === 'beforeunload') on.add(f); }; globalThis.removeEventListener = (k, f) => { on.delete(f); };
      try { await PI.toldFirst(async () => { seen.push(on.size); return { ok: true, body: answers.shift() }; }, null, async () => { const e = { preventDefault() { e.held = true; } }; on.forEach((f) => f(e)); seen.push(e.held === true); }); } finally { [globalThis.addEventListener, globalThis.removeEventListener] = was; }
      ok('W2', JSON.stringify(seen) === '[0,true,true,true,1]' && on.size === 0, 'the page closing while the press waits: ' + JSON.stringify([seen, on.size])); }
    { const T1 = await import(pathToFileURL(join(base, 'src/shell/go-ask.js')).href), sc = { pending: true, msg: 'going' }; let drawn = 0; T1.toldWait(sc, () => { drawn++; })(9); const on = sc.msg; sc.pending = false; sc.msg = 'gone'; T1.toldWait(sc, () => { drawn++; })(8);
      ok('W2', on === 'Party notified. Hunt starts in 9s.' && sc.msg === 'gone' && drawn === 1, 'the window counts ' + JSON.stringify([on, sc.msg, drawn])); }
    ok('W2', win.includes('rejoining: back, bold: boldJoin(ctx.account, cs, r.hunt),') && win.includes('rejoining, bold: boldJoin(ctx.account, cs, hunt),') && card.includes("bold: how === 'enter' && boldJoin(ctx.account, cs, hunt),"), 'the page, its press and the end card do not all ask of a friend\'s hunt on Bold');
    /* A HERO PLANNED BESIDE ITS OWN (1106 `joins`): in no party yet, and its press takes its seat in the friend's hunt. An alert's Start Again and the return's ask it, and carry the Risk */
    {
      const sent = [], marks = [], S = 's-1';
      const kett = { slot: 0, read: (k) => ({ party: { id: P, hunt: 'mosslight_glade', max: 4, leader_seat: 0, self_seat: 1, members: [seat(0, 'Rook', true), seat(1, 'Kett', false)], hunt_risk: 'bold' }, name: 'Kett' })[k] };
      const wren = (joins, hunt) => ({ slot: 1, read: (k) => ({ company: { wear_upgrades: true, joins, plan_hunt: null }, name: 'Wren', hunt: { session_id: S, hunt_id: hunt, ended: true } })[k], restartHunt: async (...a) => { sent.push(a); return { ok: true }; } });
      const act = async (cs) => { sent.length = marks.length = 0; const el = {}, a = { key: 'k', action: 'restart', session: S, slot: 1 };
        const ctx = { account: { characters: () => [kett, cs] }, alerts: { list: () => [a], mark() {}, dismiss() {} }, peers: () => [kett, cs], refresh() {} };
        const press = async () => { await AL.renderAlerts.act(ctx, el, 'alert-do', { type: 'click' }, { getAttribute: () => 'k' }); return JSON.stringify(sent); };
        return [await press(), await press()]; };
      const AL = await import(pathToFileURL(join(base, 'src/shell/widgets/alerts.js')).href); AL.renderAlerts.patch = () => {};
      const into = await act(wren({ slot: 0, name: 'Kett' }, 'mosslight_glade')), alone = await act(wren(null, 'mosslight_glade')), away = await act(wren({ slot: 0, name: 'Kett' }, 'mill_cellar'));
      ok('W2', into[0] === '[]' && into[1] === '[["s-1","bold"]]' && alone[0] === '[["s-1",null]]' && away[0] === '[["s-1",null]]', 'Start Again of a hero planned into a hunt on Bold, of one planned nowhere, of one on other ground sends ' + JSON.stringify([into, alone, away]));
      const back = read('src/shell/windows/away.js');
      ok('W2', back.includes('goAskOf(cs, h.huntId, { bold: boldJoin(ctx.account, cs, h.huntId) })') && back.includes('cs.restartHunt(a.session, friendRisk(ctx.account, cs, (huntOf(cs) || {}).huntId))'), 'the return\'s Hunt again does not ask of a friend\'s hunt on Bold, or carries no Risk');
    }
  }
  ok('W2', win.includes('if (ask && !askStands(sc, ask.key)) {') && win.includes('const armed = !!ask && askStands(sc, ask.key);') && win.includes("text(enter, page && back ? page.backWords(party, armed) : armed ? askedPressWords(ask) :"), 'the press and the page do not read the one ask');
  {
    const sc = { msg: '' };
    AA.armAsk(sc, 'k', 'Press again to go');
    ok('W2', AA.askStands(sc, 'k') && !AA.askStands(sc, 'other'), 'CONTROL: an ask just made does not stand');
    sc.msg = '';
    ok('W2', !AA.askStands(sc, 'k'), 'an ask whose words left the screen still counts as given');
    AA.armAsk(sc, 'k', 'words', 'pick:a'); sc.msgAt = 'pick:b';
    ok('W2', !AA.askStands(sc, 'k'), 'an ask on another line still counts as given here');
    AA.armAsk(sc, 'k', 'words'); sc.msg = 'newer'; AA.dropAsk(sc);
    ok('W2', sc.msg === 'newer' && sc.asked === null, 'dropping an ask took a newer line with it');
  }
  /* AN ASK THAT TELLS THE PARTY STANDS ONLY ONCE IT WAS TOLD (armed-ask.js armTold): a refused or a lost telling arms nothing, its own line stays, and the next
     press asks again; and every press that tells the party answers through it (the sweep: Enter and the end card's Hunt Again; Set as next hunt tells nobody),
     the boss panels' press (room-risk.js warnFirst, BR-1) by opening its drawn confirm only once the party was told (confirm-press CP-ROOM plays it) */
  {
    const told1 = { msg: 'Under Level 16 · Party warned', asked: null }, no = { msg: 'Your party wasn\'t warned. Too many changes at once. Try again in a minute.', asked: null }, lost = { msg: 'x', asked: null };
    AA.armTold(told1, { key: 'k' }, { ok: true }, told1, () => {}); AA.armTold(no, { key: 'k' }, { ok: false, error: 'rate_limited' }); AA.armTold(lost, { key: 'k' }, undefined);
    ok('W2', AA.askStands(told1, 'k') && !AA.askStands(no, 'k') && no.msg.startsWith('Your party wasn\'t warned') && !AA.askUp(no) && !AA.askUp(lost), 'a telling that did not land still asked: ' + JSON.stringify([told1, no, lost]));
    let tells = 0;
    for (const f of readdirSync(join(base, 'src/shell'), { recursive: true }).map((n) => 'src/shell/' + String(n).replace(/\\/g, '/')).filter((n) => n.endsWith('.js'))) {
      const s8 = read(f);
      tells += (s8.match(/=> warnPartyGround\(/g) || []).length;
      ok('W2', (s8.match(/=> warnPartyGround\(/g) || []).length === (s8.match(/=> warnPartyGround\(ctx\.account, cs, hunt\), t\('hunts\.telling'\), \(\) => ask\.words, cs\)\.then\(\(r\) => \{ armTold\(sc, ask, r, cs, \(\) => dropPartyPick\(ctx\.account, cs\)\); repaint\(\); \}\);/g) || []).length
        + (s8.match(/=> warnPartyGround\(ctx\.account, ctx\.character, room\), t\('hunts\.telling'\), \(\) => t\('hunts\.room_warned'\), ctx\.character\)\s*\.then\(\(r\) => \{ if \(r && r\.ok\) \{ toldDrawn\(sc, ctx\.character, \(\) => !!sc\.warned \|\| !!sc\.out, \(\) => dropPartyPick\(ctx\.account, ctx\.character\)\); open\(\); \} else repaint\(\); \}\);/g) || []).length,
        f + ' tells the party and arms its ask whatever the answer, or never takes it back');
    }
    ok('W2', tells === 3, 'CONTROL: ' + tells + ' presses tell the party, want Enter, Hunt Again and a boss panel');
    /* WHAT IT TOLD ENDS WITH IT (1115-far-pick-taken-back.sql): the ask over by any way out, for TOLD_BACK_MS, takes it back, once; never while it stands, over a press
       in flight, over a refused telling, or over a newer telling of the same leader's from any window */
    const S = AA.TOLD_BACK_MS, T0 = 1e6;
    const scratch = (win) => AA.holdAsks(win, { msg: 'Party warned', asked: null, pending: false }, {});
    const tellIt = (sc, cs, key = 'k', r = { ok: true }) => { const n = { back: 0 }; sc.msg = 'Party warned'; AA.armTold(sc, { key }, r, cs, () => { n.back++; }); return n; };
    for (const [how, over] of [['another line', (sc) => { sc.msg = 'newer'; }], ['a closed window', () => AA.leaveAsks('wA')], ['the press that answered', (sc) => AA.asksFirst(sc, { key: 'k' })], ['another pick', (sc) => AA.dropAsk(sc)]]) {
      const sc = scratch('wA'), n = tellIt(sc, {});
      AA.ageAsks(T0); AA.ageAsks(T0 + S);
      ok('W2', n.back === 0, 'CONTROL: the telling of an ask that stands was taken back (' + how + ')');
      over(sc);
      AA.ageAsks(T0 + S + 1); AA.ageAsks(T0 + 2 * S - 1);
      ok('W2', n.back === 0, how + ' took the telling back at once: a changed Risk would spend two party verbs');
      sc.pending = true; AA.ageAsks(T0 + 3 * S); sc.pending = false;
      ok('W2', n.back === 0, how + ': a press in flight took the telling back');
      AA.ageAsks(T0 + 4 * S); AA.ageAsks(T0 + 9 * S);
      ok('W2', n.back === 1, how + ' took the telling back ' + n.back + ' times, want once');
    }
    { const sc = scratch('wB'), n = tellIt(sc, {}); AA.ageAsks(T0); AA.ageAsks(T0 + AA.ASK_STANDS_MS); AA.ageAsks(T0 + AA.ASK_STANDS_MS + S); ok('W2', n.back === 1, 'an ask that aged out left its telling up (' + n.back + ')'); }
    { const sc = scratch('wC'), n = tellIt(sc, {}, 'k', { ok: false }); AA.ageAsks(T0); AA.ageAsks(T0 + 9 * S); ok('W2', n.back === 0 && !sc.told, 'a telling that did not land was taken back'); }
    { const cs = {}, a = scratch('wD'), b = scratch('wE'), old = tellIt(a, cs), now = tellIt(b, cs, 'k2'); AA.dropAsk(a); AA.ageAsks(T0); AA.ageAsks(T0 + 2 * S);
      ok('W2', old.back === 0 && now.back === 0, 'an older window\'s telling took the newer one back');
      AA.dropAsk(b); AA.ageAsks(T0 + 3 * S); AA.ageAsks(T0 + 5 * S); ok('W2', now.back === 1, 'CONTROL: the newest telling was never taken back'); }
    { const cs = {}, sc = scratch('wF'), first = tellIt(sc, cs); AA.dropAsk(sc); AA.ageAsks(T0); const again = tellIt(sc, cs, 'k2'); AA.ageAsks(T0 + S); AA.ageAsks(T0 + 3 * S);
      ok('W2', first.back === 0 && again.back === 0, 'a pick told again inside the wait took one back'); }
    /* ...and what is sent: the verb's own three arguments with no ground, by a leader whose party is not on a hunt, and never a thrown press */
    const PI = await import(pathToFileURL(join(base, 'src/session/party-intents.js')).href + '?t=' + Math.random());
    const sentBy = async (party, rpc) => {
      const calls = [];
      const srv = { rpc: async (n, a) => { calls.push([n, a]); if (rpc) throw rpc; return { ok: true, body: { ok: true } }; } };
      const seat = (n, hunting) => ({ seat: n, name: 'N' + n, hunting, level: 5, leader: n === 0 });
      const sec = party && { id: '22222222-0000-4000-8000-000000000001', hunt: null, self_seat: party.me, leader_seat: party.lead, members: [seat(0, false), seat(1, party.hunting)] };
      await PI.dropPartyPick({ server: srv }, { slot: 3, status: 'ready', read: (k) => (k === 'party' ? sec : null) });
      return calls;
    };
    const lead = await sentBy({ me: 0, lead: 0, hunting: false });
    ok('W2', lead.length === 1 && lead[0][0] === 'hr_hunt_party_warn' && Object.keys(lead[0][1]).sort().join() === 'p_hunt,p_idem,p_slot' && lead[0][1].p_hunt === null && lead[0][1].p_slot === 3 && /^[0-9a-f-]{36}$/.test(lead[0][1].p_idem),
      'a dropped pick sends ' + JSON.stringify(lead));
    ok('W2', !(await sentBy({ me: 1, lead: 0, hunting: false })).length, 'a member sends a dropped pick');
    ok('W2', !(await sentBy({ me: 0, lead: 0, hunting: true })).length, 'a hunt that began is taken back');
    ok('W2', !(await sentBy(null)).length, 'a hero in no party sends a dropped pick');
    ok('W2', await sentBy({ me: 0, lead: 0, hunting: false }, new Error('network')).then((c) => c.length === 1, () => false), 'a lost drop threw, or was not sent');
  }
  ok('W2', /res && res\.belowRange && row \? '\. ' \+ aboveWords\(row, levelOf\(cs\), riskOn\(cs, hunt\)\)/.test(win), 'a below_range enter does not repeat the warning');
  const cs = read('src/session/character-session.js');
  ok('W3', cs.includes('ans.body.ok === true && ans.body.below_range === true) { await this.load(); return { ok: true, belowRange: true }; }'), 'CharacterSession drops the server\'s below_range');

  const blow = read('src/core/hunt/damage.js') + read('src/core/combat.js');
  ok('S2', !/heroLv|underFloor/.test(blow), 'the fight reads a hero Level against the floor');
  ok('S2', !/underFloorPm|underFloorAtkPm/.test(read('src/data/hunt-grounds.js') + read('src/data/hunt-tuning.js')), 'a level gap row is back in the data');
  const gate = read('supabase/migrations/2027-02-24-risk-no-level-block.sql');
  const body = gate.slice(gate.indexOf('create or replace function public.hr_hunt_gate'), gate.indexOf('revoke execute on function public.hr_hunt_gate'));
  ok('S1', body.length > 100 && !/band_min|combat_level|hr_level_of|below_range_refuse/.test(body) && /'unknown_activity'/.test(body) && /spawn_gate/.test(body),
    'the newest hr_hunt_gate compares a Level with the floor, or lost its other two refusals');
  const pi = read('supabase/migrations/2026-10-25-party-invites.sql');
  ok('S1', pi.includes("'below_range', public.hr_hunt_below_range(v_uid, p_slot, p_hunt)") && pi.includes("'below_range', coalesce((v_r->>'below_range')::boolean, false)"),
    'hr_hunt_enter_for / hr_hunt_enter do not answer below_range');

  /* W6 A BAG NEARLY FULL IS SAID BESIDE THE PRESS, NEVER ASKED ABOUT (2580-hunt-loot-to-storage.sql: loot past the bag's space goes to Storage). A leader's
     Start reads every own hero seated in its party, any other press the hero alone; the line and the checklist warn once Storage is nearly full too. */
  {
    const IS = await import(pathToFileURL(join(base, 'src/session/item-sections.js')).href + '?t=' + Math.random());
    const RD = await import(pathToFileURL(join(base, 'src/shell/readiness.js')).href + '?t=' + Math.random());
    const PID = '00000000-0000-4000-8000-00000000b001';
    const hero = (slot, name, used, party, depot = { used: 88, cap: 100 }) => {
      const inv = Object.fromEntries(Array.from({ length: used }, (_, i) => ['kind_' + i, 1]));
      const sec = { name, depot, inventory: inv, state: { bank_cap: 100 }, equipment: { weapon: 'bronze_sword' }, hunt_settings: { preset: 0, presets: [], slots: [] },
        ...(party ? { party: { id: PID, self_seat: slot, members: party.map((n, i) => ({ seat: i, name: n })) } } : {}) };
      return { slot, read: (k) => sec[k] };
    };
    const names = ['Brannoc', 'Hollis', 'Wren', 'Tamsyn'];
    const four = [hero(0, 'Brannoc', 79, names), hero(1, 'Hollis', 90, names), hero(2, 'Wren', 97, names), hero(3, 'Tamsyn', 80, names)];
    const room = IS.bagRoomOf(four[2]);
    ok('W6', !!room && room.used === 97 && room.cap === 100 && room.near === true && IS.bagRoomOf(four[0]).near === false && IS.bagRoomOf(four[3]).near === true,
      'the bag\'s room reads ' + JSON.stringify([IS.bagRoomOf(four[0]), room, IS.bagRoomOf(four[3])]) + ' (80 of 100 is the line)');
    const p = HW.goingOwn(four, four[0], { id: PID, isLeader: true, me: 0, seats: [] }, false);
    ok('W6', p.length === 4 && HW.goingOwn(four, four[1], { id: PID, isLeader: false }, true).length === 4 && HW.goingOwn(four, four[1], { id: PID, isLeader: false }, false).length === 1
      && HW.goingOwn(four, four[0], null, false).length === 1, 'a leader\'s Start does not send its own seated heroes, or a lone press sends them: ' + p.length);
    const forty = (cs) => Object.assign({}, cs, { read: (k) => (k === 'level' ? { xp: 0, level: 40, into: 0, need: 100 } : cs.read(k)) });
    ok('W6', HW.goAskOf(forty(four[2]), 'mosslight_glade', { heroes: p }) === null && HW.groupAskOf([{ slot: 2, name: 'Wren', level: 40, hunt: 'mosslight_glade', risk: 'steady', bag: room }]) === null
      && asks({ level: 20, full: [{ name: 'Wren', used: 97, cap: 100 }] }) === null, 'a bag nearly full is still asked about before a hunt');
    /* the room a hunt's loot has: the bag's, then Storage's with the kinds the Market holds a place for */
    const roomy = (used, d) => IS.lootRoomOf(hero(1, 'Hollis', used, names, d));
    const rooms = [roomy(97, { used: 10, cap: 100 }), roomy(100, { used: 79, cap: 100 }), roomy(97, { used: 70, reserved: 10, cap: 100 }), roomy(100, { used: 90, reserved: 9, cap: 100 }), roomy(100, { used: 90, reserved: 10, cap: 100 }), roomy(100, null)];
    ok('W6', rooms.map((x) => (x.full ? 'full' : x.near ? 'near' : 'ok')).join() === 'ok,ok,near,near,full,full', 'the room for loot reads ' + JSON.stringify(rooms));
    ok('W6', RD.readinessOf(hero(2, 'Wren', 97, names, { used: 10, cap: 100 }), null).checks.some((c) => c.id === 'bag' && c.ok), 'with room in Storage a nearly full bag still fails the checklist');
    const r = RD.readinessOf(four[2], null);
    ok('W6', r.checks.some((c) => c.id === 'bag' && !c.ok && c.text === 'Bag: 97 / 100 Slots') && r.short.includes('bag nearly full') && !r.ready
      && RD.readinessOf(four[0], null).checks.some((c) => c.id === 'bag' && c.ok), 'the checklist reads the bag ' + JSON.stringify(r.checks));
    ok('W6', RD.readinessOf(hero(1, 'Hollis', 100, names, { used: 100, cap: 100 }), null).short.includes('bag full'), 'a full bag is not "bag full" on the checklist');
    /* BEFORE YOU GO (hunt-go.js beforeLines; the 160-hour playtest: prep never said bag space): this hero's spaces always, each own hero the press
       sends at the line beside it, short from the line */
    const GO = await import(pathToFileURL(join(base, 'src/shell/hunt-go.js')).href + '?t=' + Math.random());
    const bagLines = (cs, going) => (GO.beforeLines(cs, going ? { going } : undefined) || []).filter((l) => l.id.startsWith('bag')).map((l) => (l.short ? '!' : '') + l.text).join(' | ');
    ok('W6', bagLines(four[0], p) === 'Bag: 79 / 100 Slots | !Hollis’s Bag: 90 / 100 Slots | !Wren’s Bag: 97 / 100 Slots | !Tamsyn’s Bag: 80 / 100 Slots'
      && bagLines(four[2]) === '!Bag: 97 / 100 Slots', 'Before you go reads the bags ' + JSON.stringify([bagLines(four[0], p), bagLines(four[2])]));
    ok('W6', read('src/shell/windows/hunts.js').includes('const going = goingOwn(ctx.peers(), cs, party, ') && read('src/shell/windows/hunts.js').includes('other: other ? other.name : null, going });'), 'the Hunts page does not hand Before you go the heroes Enter sends');
    ok('W6', read('src/shell/windows/hunt-summary.js').includes('heroes = goingOwn(ctx.peers(), cs, party, rejoining);') && read('src/shell/windows/hunt-summary.js').includes('goAskOf(cs, hunt, { party, rejoining, heroes, '), 'the end card\'s Hunt Again does not hand on its going heroes');
    /* W7 A HERO TAKEN OUT OF ITS TRAINING IS ASKED ABOUT (played 2026-12-23): every press that starts the party names it first, once; a hero that hunts,
       or whose training is over, is never named */
    const out = (h, id, ended) => Object.assign({}, h, { read: (k) => (k === 'hunt' ? { hunt_id: id, session_id: '00000000-0000-4000-8000-00000000b002', ended: !!ended } : h.read(k)) });
    const yard = HW.yardWords([four[0], out(four[1], 'training_yard_melee'), out(four[2], 'training_yard_magic', true), out(four[3], 'the_sewer')]);
    ok('W7', yard === 'Hollis: Stops training.' && HW.yardWords([four[0]]) === '', 'the heroes a Start takes out of training read ' + JSON.stringify(yard));
    const one = asks({ level: 20, yard }), floor = asks({ yard }), card7 = HW.goAskOf(Object.assign({}, four[0], { read: (k) => (k === 'level' ? { xp: 0, level: 20, into: 0, need: 100 } : four[0].read(k)) }), 'mosslight_glade', { yard });
    ok('W7', !!one && one.tell === false && one.words === 'Hollis: Stops training. Press again to go.' && asks({ level: 20, yard: '' }) === null, 'Enter over a training companion asks ' + JSON.stringify(one));
    ok('W7', !!floor && floor.key !== (asks({}) || {}).key && floor.words.startsWith('Hollis: Stops training. '), 'the floor\'s ask loses the training: ' + JSON.stringify(floor));
    ok('W7', !!card7 && card7.words === 'Hollis: Stops training. Press again to go.', 'the end card\'s Hunt Again over a training companion asks ' + JSON.stringify(card7));
    ok('W7', (read('src/shell/windows/hunts.js').match(/yard: yardWords\(sends\)/g) || []).length === 2 && read('src/shell/windows/hunt-summary.js').includes('yard: yardWords(heroes)'), 'Hunts\' page, its press and the end card do not all hand the ask who trains');
    /* the new interface's press already reads Enter Anyway, so its line adds nothing after the words (hunting review H151) */
    const had = globalThis.document;
    try {
      globalThis.document = { documentElement: { getAttribute: () => 'iron' } };
      const one = asks({ level: 20, yard }), floor = asks({ yard }), card7 = HW.goAskOf(Object.assign({}, four[0], { read: (k) => (k === 'level' ? { xp: 0, level: 20, into: 0, need: 100 } : four[0].read(k)) }), 'mosslight_glade', { yard });
      ok('W7', !!one && one.tell === false && one.words === 'Hollis: Stops training.' && asks({ level: 20, yard: '' }) === null, 'Start Hunt over a training companion asks ' + JSON.stringify(one));
      ok('W7', !!floor && floor.key !== (asks({}) || {}).key && /^Hollis: Stops training\.( |$)/.test(floor.words), 'the floor\'s ask loses the training: ' + JSON.stringify(floor));
      ok('W7', !!card7 && card7.words === 'Hollis: Stops training.', 'the report\'s Hunt Again over a training companion asks ' + JSON.stringify(card7));
    } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
  }
  return red;
}

/* CONTROLS: plants that must leave every arm GREEN, so the mutant built on them is caught for its own slip. */
const CONTROLS = [
  ['a measured row a permille off is the same advice', 'src/shell/hunt-list.js', 'export const TIE_PM = 50;', 'export const TIE_PM = 51;'],
];
const MUTANTS = [
  ['a report of a hunt still on never names the next ground', 'src/shell/back-in-town.js', 'groundOf(cs, h, true)', 'groundOf(cs, h)'],
  ['a hunt whose Levels still fit is told to move on', 'src/shell/back-in-town.js', 'return g && g.past ?', 'return g ?'],
  /* a friend's running hunt on Bold (1911-party-hunt-risk.sql) */
  ['a press into a friend\'s hunt on Bold is not asked', 'src/shell/go-ask.js', "bold ? t('hunts.join_bold') : ''", "''"],
  ['the hunt the party\'s Risk is told of is any ground', 'src/shell/go-ask.js', "return (leadPlays(account, c.slot, hunt) || {}).risk || 'none';", "return (leadPlays(account, c.slot, 'mosslight_glade') || {}).risk || 'none';"],
  /* 1912-party-told-before-bold.sql: the Risk a press carries, the wait for the friends told, a line that says a Level the hero is not under */
  ['Join Hunt says no Risk where none was told', 'src/shell/go-ask.js', "(leadPlays(account, c.slot, hunt) || {}).risk || 'none';", '(leadPlays(account, c.slot, hunt) || {}).risk || null;'],
  ['the Start gives up while its friends read', 'src/session/party-intents.js', "if (!b || b.error !== 'party_told' || i >= TOLD_ROUNDS) return ans;", 'return ans;'],
  ['the page closes over a waiting Start', 'src/session/party-intents.js', "if (page && !b.kept) page.addEventListener('beforeunload', STAY);", ''],
  ['the page asks before it closes ever after', 'src/session/party-intents.js', "if (page) page.removeEventListener('beforeunload', STAY);", ''],
  ['the Start asks for ever', 'src/session/party-intents.js', ' || i >= TOLD_ROUNDS) return ans;', ' || i >= 50) return ans;'],
  ['a hero planned into a friend\'s hunt is asked nothing', 'src/shell/go-ask.js', "const joins = own ? null : (companyPlanOf(cs) || {}).joins", 'const joins = null'],
  ['Start Again asks nothing of a friend\'s hunt on Bold', 'src/shell/widgets/alerts.js', '{ bold: boldJoin(ctx.account, cs, h.huntId) }', '{}'],
  ['Start Again carries no Risk', 'src/shell/widgets/alerts.js', 'cs.restartHunt(a.session, friendRisk(ctx.account, cs, (huntOf(cs) || {}).huntId))', 'cs.restartHunt(a.session)'],
  ['the wait is not said', 'src/session/party-intents.js', "if (typeof onWait === 'function') onWait(Math.ceil(left / 1000));", ''],
  ['a hero in range is told it is under the Level', 'src/data/party-words.js', "ctx.under === false ? 'risk' : 'both'", "'both'"],
  /* W7 (2026-12-23): a companion taken out of its training unasked, and one named whose training is over */
  ['Enter ends a companion\'s training unasked', 'src/shell/go-ask.js', "o.yard, r.hunt)", "'', r.hunt)"],
  ['a finished training is asked about', 'src/shell/training-words.js', 'return !!h && !h.ended && !!trainedBy(', 'return !!h && !!trainedBy('],
  ['after a death Hunts opens on a ground never hunted', 'src/shell/hunt-list.js', "(last.endReason === null || last.endReason === 'died')", '(last.endReason === null)'],
  ['the ground of a death stays picked', 'src/shell/hunt-list.js', '  return sc.pick === h.huntId;', '  return false;'],
  /* W6: the bag's room and Storage's, said beside every way in */
  ['a nearly full bag warns while Storage has room', 'src/session/item-sections.js', 'near: bag.near && (!d || held * 1000 >= d.cap * BAG_NEAR_FULL_PM)', 'near: bag.near'],
  ['the Market\'s places in Storage count as free', 'src/session/item-sections.js', 'held = d ? d.used + d.reserved : 0', 'held = d ? d.used : 0'],
  ['a bag reads near full only when full', 'src/session/item-sections.js', 'near: bag.length * 1000 >= cap * BAG_NEAR_FULL_PM }', 'near: bag.length >= cap }'],
  ["a leader's Start reads only its own hero's bag", 'src/shell/go-ask.js', "  return [cs, ...peers.filter((o) => o && o !== cs && (partyMembershipOf(o) || {}).id === party.id && (!rejoining || home(o)))].sort((a, b) => a.slot - b.slot);", '  return [cs];'],
  ['the checklist forgets the bag', 'src/shell/readiness.js', '  if (room) {', '  if (false) {'],
  ['Before you go forgets the bags', 'src/shell/hunt-go.js', '  for (const h of o && Array.isArray(o.going) && o.going.length ? o.going : [cs]) {', '  for (const h of []) {'],
  ['a hero minutes from its next Level is sent to the ground that ends at it (G10, newcomer audit 2026-12-05)', 'src/shell/hunt-list.js', 'return soon === lv.level ? now : at(soon);', 'return now;'],
  ['Hunts opens on a last ground the company has outgrown (G5, QA pass 15)', 'src/shell/hunt-list.js', 'r.hunt === hunt && !(at !== null && Number.isInteger(r.endsAt) && at >= r.endsAt))', 'r.hunt === hunt)'],
  ['a Level minutes away shuts the ground the coach names (G5, beta audit 2026-12-18)', 'src/shell/hunt-list.js', 'open(coach, level) : null', 'open(coach) : null'],
  ['the Rat King\'s tip opens Hunts on The Sewer (G5, 2026-12-26)', 'src/shell/launcher-coach.js', '(card.ring.boss || card.ring.any) ? null', 'false ? null'],
  ['a hero at a job shuts Start Hunt and nothing is rung (G5, 2026-12-30)', 'src/shell/launcher-coach.js', "[data-hs-act=\"stop-jobs\"]:not([disabled])'].concat(line)", "[data-hs-act=\"stop-none\"]:not([disabled])'].concat(line)"],
  ['the Rat King\'s tip rings Start Hunt (G5, 2026-12-26)', 'src/shell/launcher-coach.js', 'if (g.boss) return', 'if (false) return'],
  ['a leader with no party yet is sent to the lowest ground (G8, 2026-12-26)', 'src/data/hunt-tutorial.js', 'Number(b.id === f.advised) - Number(a.id === f.advised) || a', '(f.inParty ? Number(b.id === f.advised) - Number(a.id === f.advised) : 0) || a'],
  ['Hunts opens on another ground than the coach names (G5, beta audit 2026-12-18)', 'src/shell/hunt-list.js', '  if (named) return named;\n', ''],
  ['the death line shows on a safe stance (F4)', 'src/shell/hunt-list.js', "safe ? '' : die]", 'die]'],
  /* G9 (blind playthrough 2026-11-19, P1): an outgrown ground offered to a party with Enter on, its refusal blaming the wrong reason */
  ['past a band the road sends a four down to a ground it has outgrown too (C-11, lane/ladder-10-30)', 'src/shell/hunt-list.js', 'r.band[1] > best.band[1] && (r.band[0] >= best.band[0] || r.band[1] >= lo) && pays', 'r.band[1] > best.band[1] && pays'],
  ['the advice keeps a ground the leader has outgrown','src/shell/hunt-list.js', 'const open = rows.filter(', 'const open = true ? rows : rows.filter('],
  ['Enter stays on for an outgrown seat', 'src/shell/windows/hunts.js', "((hunts && !move) || again ? '' : outgrownWords(r, grown, party));", "'';"],
  ['an outgrown seat reads "is not ready"', 'src/shell/intent-words.js', ": x.error === 'outgrown'\n", ": x.error === 'never'\n"],
  ['the leader is left out of who outgrew it', 'src/shell/hunt-list.js', 'level: s.seat === party.me ? level : s.level, me:', 'level: s.seat === party.me ? null : s.level, me:'],
  /* G1 / G4 ONE KIND OF HUNT (Tyler 2026-12-12): the road keeps a ground from a hero alone again (the Warrens under 45, the Sewer's hall) */
  ['the road keeps the Warrens from a hero alone under 45', 'src/shell/hunt-list.js', "const open = rows.filter((r) => !(Number.isInteger(r.endsAt) && top >= r.endsAt)), on = open.length ? open : rows;",
    "const open = rows.filter((r) => !(Number.isInteger(r.endsAt) && top >= r.endsAt) && !(lv.length === 1 && r.hunt === 'coppercap_warrens' && lo < 45)), on = open.length ? open : rows;"],
  ['the list rows say who a ground is for again', 'src/shell/hunt-list.js', 'heroes: PARTY.maxSize,', "heroes: PARTY.maxSize, groupFit: g.groupFit || 'both',"],
  ['the window forgets the harder ground the hero chose', 'src/shell/hunt-list.js', 'return was && advised && was.band[0] > advised.band[0] ? was : advised;', 'return advised;'],
  ['the window re-opens on the ground that killed the hero', 'src/shell/hunt-list.js', "const was = last && last.endReason !== 'died' ? open(", 'const was = last ? open('],
  ['a party is recommended by its own hero\'s level', 'src/shell/windows/hunts.js', 'const rec = adviceOf(cs, list) ||', 'const rec ='],
  ['a ground says who it is for again (Tyler 2026-11-08: no ground is solo or party)', 'src/shell/hunt-list.js', "  return r.heroes > 1 ? t('hunts.heroes_up_to', { max: r.heroes }) : t('hunts.heroes_one');", "  return r.band[0] >= 32 ? t('hunts.heroes_one') : r.heroes > 1 ? t('hunts.heroes_up_to', { max: r.heroes }) : t('hunts.heroes_one');"],
  ['the warning words are dropped', 'src/shell/hunt-list.js', "  if (!Number.isInteger(level) || level >= r.band[0]) return null;\n  const gap", "  return null;\n  const gap"],
  ['far under reads as near (the words never lean harder)', 'src/shell/hunt-list.js', "far ? FAR_WORDS : ABOVE_LEVEL_WORDS", 'ABOVE_LEVEL_WORDS'],
  ['a safe stance reads the risk of Bold (QA9 far)', 'src/shell/hunt-list.js', 'if (!safeRisk(risk)) return far', 'if (true) return far'],
  ['a safe stance far under reads as near', 'src/shell/hunt-list.js', "if (!far) return t('hunts.above_level_safe');", "return t('hunts.above_level_safe');"],
  ['the words forget what dying costs', 'src/shell/hunt-list.js', ",\n    safe ? '' : die]", "]"],
  ['the fight reads a hero Level again (S2)', 'src/core/hunt/damage.js', 'swing(inst, sc, u, t, monsterAccuracy(blowRow, t.def), monsterMaxHit(blowRow));', 'swing(inst, sc, u, t, monsterAccuracy(blowRow, t.def), monsterMaxHit(blowRow) + (t.heroLv ? 0 : 0));'],
  ['a gap row comes back in the data (S2)', 'src/data/hunt-tuning.js', '  partyShareRangePm: 667,', '  partyShareRangePm: 667,\n  underFloorAtkPm: 50,'],
  ['the warning claims a penalty again', 'src/data/text/hunts.js', "above_level: 'Higher risk, better loot'", "above_level: 'More XP and better loot, but its monsters hit harder'"],
  ['a margin comes back in the data', 'src/data/hunt-sessions.js', '  bagLines: 10,\n', '  bagLines: 10,\n  belowRangeRefuse: 15,\n'],
  ['the ask says the page\'s own warning a second time (H21, review 2026-12-23)', 'src/shell/go-ask.js', 'return o.own ? { key,', 'return false ? { key,'],
  ['a party of one account\'s heroes is told of itself (H21, review 2026-12-23)', 'src/shell/go-ask.js', 'told = !o.own || lead.seats.length > o.own', 'told = true'],
  ['a lone hero walks in with no confirm press', 'src/shell/go-ask.js', "return !o.compared && rangeWords(r, level) ?", 'return false ?'],
  ['an ask whose words left the screen still counts as given (QA9 F1)', 'src/shell/armed-ask.js', '!!a.words && sc.msg === a.words && ', ''],
  ['a telling that did not land still arms the ask', 'src/shell/armed-ask.js', 'if (r && r.ok) armAsk(sc, ask.key, sc.msg);', 'armAsk(sc, ask.key, sc.msg);'],
  ['the end card arms whatever the telling answered', 'src/shell/windows/hunt-summary.js', 'armTold(sc, ask, r, cs, () => dropPartyPick(ctx.account, cs));', 'armAsk(sc, ask.key, sc.msg);'],
  ['Enter arms whatever the telling answered', 'src/shell/windows/hunts.js', 'armTold(sc, ask, r, cs, () => dropPartyPick(ctx.account, cs));', 'armAsk(sc, ask.key, sc.msg);'],
  ['a far pick\'s line outlives the leader\'s ask (1115)', 'src/shell/armed-ask.js', '    if (sc.told) toldBack(sc, now);\n', ''],
  ['a pick changed at once spends two party verbs (1115)', 'src/shell/armed-ask.js', 'now - told.gone >= TOLD_BACK_MS', 'true'],
  ['a standing ask\'s telling is taken back (1115)', 'src/shell/armed-ask.js', 'if (askStands(sc, told.key)) told.gone = 0;\n  else if (!told.gone)', 'if (!told.gone)'],
  ['an older window takes the newer pick back (1115)', 'src/shell/armed-ask.js', 'if (TOLD.get(cs) === told) back();', 'back();'],
  ['a refused telling is taken back (1115)', 'src/shell/armed-ask.js', 'if (!r || !r.ok || !back) return;', 'if (!back) return;'],
  ['a started hunt is taken back (1115)', 'src/session/party-intents.js', '!p.isLeader || p.anyHunting) return;', '!p.isLeader) return;'],
  ['a member drops the leader\'s pick (1115)', 'src/session/party-intents.js', 'if (!p || !p.isLeader || p.anyHunting) return;', 'if (!p || p.anyHunting) return;'],
  ['a lost drop throws (1115)', 'src/session/party-intents.js', 'try { await account.server.rpc(\'hr_hunt_party_warn\', { p_slot: cs.slot, p_hunt: null, p_idem: newIdem() }); } catch (e) { /* the line fades */ }', 'await account.server.rpc(\'hr_hunt_party_warn\', { p_slot: cs.slot, p_hunt: null, p_idem: newIdem() });'],
  ['the summary keeps its warning as a flag (QA9 F1 sweep)', 'src/shell/windows/hunt-summary.js', '!ask || askStands(sc, ask.key)', '!ask || sc.warned === ask.key'],
  ['the two-hands equip keeps its warning as a flag (QA9 F1 sweep)', 'src/shell/windows/inventory/actions.js', '!askStands(sc, handsKey(slot, id))', "sc.handsArm !== slot + ':' + id"],
  ['a leader alone under the floor is never asked (QA9 F1)', 'src/shell/go-ask.js', "return !o.compared && rangeWords(r, level) ? { key", 'return !party && rangeWords(r, level) ? { key'],
  ['a safe stance is warned of a death (QA9 F6)', 'src/shell/hunt-list.js', "safeRisk(risk) ? 'hunts.seats_under_safe' : 'hunts.seats_under'", "'hunts.seats_under'"],
  ['the member is told of a death risk its leader may not have taken (QA9 F6)', 'src/data/party-words.js', "ground_warn: '{who} picked {ground}, above {name}’s Level'", "ground_warn: '{who} picked {ground}, high death risk for {name}'"],
  ['the Bold words on Steady: every Risk threatens a death (12-targets 12)', 'src/data/party-words.js', "(RISKS[risk].breakOff === false ? '. ' + say(ctx.many ? '{names} can die there.' : '{name} can die there.') : '')", "'. ' + say('{name} can die there.')"],
  ['two heroes take the verb of one', 'src/shell/party-end-lines.js', 'many: heroes.length > 1', 'many: false'],
  ['Bold says no death (12-targets 12)', 'src/data/party-words.js', "(RISKS[risk].breakOff === false ? '. ' + say(ctx.many ? '{names} can die there.' : '{name} can die there.') : '')", "''"],
  ['no Risk, or one it does not know, is called Steady (12-targets 12)', 'src/data/party-words.js', "Object.prototype.hasOwnProperty.call(RISKS, n.risk) ? n.risk : null;", "Object.prototype.hasOwnProperty.call(RISKS, n.risk) ? n.risk : n && n.kind === 'ground_warn' ? 'steady' : null;"],
  ['the leader\'s ask key without the Risk (12-targets 12)', 'src/shell/go-ask.js', "s.seat).join() + ':' + (risk || 'none');", 's.seat).join();'],
  ['a hero with no Level XP reads "about −0" (QA9 F8)', 'src/shell/hunt-list.js', "xp === 0 ? t('hunts.range_die_none') : ", ''],
  ['the window never draws the warning', 'src/shell/windows/hunts.js', "text(det.querySelector('.hw-hunt-warn'), [page ? '' : rangeWords(r, level, blessed ? blessed.permille : 0, risk, levelXpOf(cs), stakes), page ? '' : underWords(r, under, risk), page ? '' : shareWords(r, party, level), boldFloorWords(r, risk, party, level, !!page)].filter(Boolean).join('\\n'));", ''],
  ['a ground names its start tiles, not the party the server allows (G3)', 'src/shell/hunt-list.js', 'heroes: PARTY.maxSize,', 'heroes: Math.min(g.start.length, PARTY.maxSize),'],
  ['the leader\'s warning names the leader too (G3)', 'src/shell/hunt-list.js', '(mine || s.seat !== party.me) && Number.isInteger(s.level)', 'Number.isInteger(s.level)'],
  ['the session drops below_range', 'src/session/character-session.js', 'return { ok: true, belowRange: true };', 'return { ok: true };'],
  ['the gate keeps a hard floor', 'supabase/migrations/2027-02-24-risk-no-level-block.sql', "  -- SECURITY C2: every spawn's OWN gate", "  if public.hr_level_of(p_user, p_slot) < 1 then perform 1; end if;\n  -- SECURITY C2: every spawn's OWN gate"],
  ['the enter answer loses its flag', 'supabase/migrations/2026-10-25-party-invites.sql', "'below_range', public.hr_hunt_below_range(v_uid, p_slot, p_hunt)", "'below_range', false"],
  /* G8 (12-targets 21): one measure, read by the list, the summary's Next ground, Needs you and the Next step up */
  ['the advice is the highest floor again (the Glade at 20)', 'src/shell/hunt-list.js', '  if (best) {', '  if (best && lo < 1) {'],
  ['only the bands that hold the Level are compared (QA pass 12)', 'src/shell/hunt-list.js', 'can = on.filter((r) => !r.tutorial && pays && ', 'can = on.filter((r) => lo <= r.band[1] && pays && '],
  ['a Level 60 four is sent to Wickstead', 'src/shell/hunt-list.js', 'can = on.filter((r) => !r.tutorial && pays && ', 'can = on.filter((r) => r.band[0] < 20 && pays && '],
  ['an outgrown ground is paid its hold for good (27 F-1)', 'src/core/gold-estimate.js', 'const v = lerp(at(1 + k), at(4 + k), deep, span)', 'const v = (c.level > HUNT_INDEX[hunt].band[1] ? 1000 : 1) + lerp(at(1 + k), at(4 + k), deep, span)'],
  ['a road with no number is said', 'src/shell/hunt-list.js', "|| on[0] || null, said: false };", "|| on[0] || null, said: true };"],
  ['a company is moved on to less pay', 'src/shell/hunt-list.js', 'pays[advice.row.hunt] * 1000 < pays[hunt] * MOVE_ON_PM', 'false'],
  ['an outgrown ground is kept for what it pays (QA pass 13)', 'src/shell/hunt-list.js', 'return { row: next || best, said: true };', 'return { row: best, said: true };'],
  ['an outgrown ground gives way to any ground', 'src/shell/hunt-list.js', ' && pays[r.hunt] * 1000 >= enough).sort(', ').sort('],
  ['a four is kept in the Cellar it has outgrown', 'src/shell/hunt-list.js', 'return out || past', 'return past'],
  ['better gear is the next floor up, whatever it drops', 'src/data/hunt-tutorial.js', 'gearOf(r.hunt) > gearOf(advised) && r.band[0] - level', 'r.band[0] - level'],
  ['the coach sends a hero to better gear before its Level', 'src/data/hunt-tutorial.js', 'const better = step && step.band[0] <= facts.charLevel && ', 'const better = step && '],
  ['better gear reaches past its dare', 'src/data/hunt-tutorial.js', 'r.band[0] - level <= STEP_UP.mostUnder', 'r.band[0] - level <= 99'],
  ['the coach says better gear with no advice', 'src/data/hunt-tutorial.js', 'if (!advised || !Number.isInteger(level)', 'if (!Number.isInteger(level)'],
  ['the coach names another ground than the list recommends', 'src/data/hunt-tutorial.js', 'to = better ? step.hunt : facts.advised;', "to = better ? step.hunt : 'millrace_sewer';"],
  ['the Risk card names a ground the list does not recommend the party', 'src/data/hunt-tutorial.js', 'Number(b.id === f.advised) - Number(a.id === f.advised) || ', ''],
  /* G11: a ground never hunted */
  ['its own hunts never move the pick (G12)', 'src/shell/hunt-list.js', '  return pool.length > 1 ? first : null;', '  return null;'],
  ['gold outweighs Level XP between two hunted grounds (G12)', 'src/shell/hunt-list.js', 'x.xp * 1000 >= most * (1000 - TIE_PM)', 'x.xp >= 0'],
  ['an old record sinks the usual pick (G12)', 'src/shell/hunt-list.js', 'r.hunt === usual.hunt && est ? est.xp : 0) }));', '0) }));'],
  ['a ground outgrown is picked by its old record (G12)', 'src/shell/hunt-list.js', '(holds(r) && own(r))', 'own(r)'],
  ['the end card ignores its own hunts (G12)', 'src/shell/hunt-list.js', '  if (advice.proven && !out) return', '  if (false) return'],
  ['the list marks the estimate over its own hunts (G12)', 'src/shell/windows/hunts-iron.js', '[rec.fresh, pickOf(rec)].filter', '[rec.fresh, rec.row].filter'],
  ['a new ground is named for any pay', 'src/shell/hunt-list.js', 'export const FRESH_PM = 850;', 'export const FRESH_PM = 0;'],
  ['a new ground is named over a Level', 'src/shell/hunt-list.js', 'r.band[0] <= lo && top <= r.band[1] && Object.hasOwn(pays, r.hunt)', 'Object.hasOwn(pays, r.hunt)'],
  ['a ground hunted before is named again', 'src/shell/hunt-list.js', 'rows.filter((r) => !r.tutorial && !hunted.has(r.hunt) && r.band[0]', 'rows.filter((r) => r.hunt !== usual.hunt && r.band[0]'],
  ['the ground just hunted still reads as new', 'src/shell/hunt-list.js', ', ...(h ? [h.huntId] : [])]) : null;', ']) : null;'],
  ['the new ground moves the road itself', 'src/shell/hunt-list.js', 'return { ...rec, levels, pays, proven, fresh:', 'return { ...rec, row: freshGround(levels, rows, pays, rec.row, hunted) || rec.row, levels, pays, proven, fresh:'],
  ['Hunts opens past the new ground', 'src/shell/hunt-list.js', '  if (rec && rec.fresh && !(last && (last.endReason === null || last.endReason === \'died\'))) return rec.fresh;\n', ''],
  ['the end card leaves the new ground out', 'src/shell/back-in-town.js', "(h.endReason === 'outgrown' ? null : advice.fresh)", 'null'],
  ['an outgrown ground\'s next is not the server\'s', 'src/shell/back-in-town.js', "(h.endReason === 'outgrown' ? null : advice.fresh)", 'advice.fresh'],
  ['the list leaves the new ground unmarked', 'src/shell/windows/hunts-iron.js', '[rec.fresh, pickOf(rec)].filter(Boolean).map', '[pickOf(rec)].map'],
  /* G6 (lane/d-party-pace): the party claim on the Level tag again, where a four earns 60% under solo */
  ['a party\'s advice claims the ground for the party again (A1)', 'src/shell/hunt-list.js', "  if (r.tutorial) return t('hunts.tag_tutorial');\n  if (rec && rec.said && pickOf(rec).hunt === r.hunt) return t('hunts.tag_right_level');",
    "  if (r.tutorial) return t('hunts.tag_tutorial');\n  if (rec && rec.said && pickOf(rec).hunt === r.hunt) return rec.pays || rec.said ? 'Recommended for the party' : t('hunts.tag_right_level');"],
];

/* Each planted tree is a fresh module graph this process keeps, and together they outgrew Node 20's 2 GB heap (release run 50476154124, 2026-12-19:
   "heap out of memory", 1983 MB held, no rule red): the proof runs in a child with room for them, its exit code this one's. */
if (SELFTEST && getHeapStatistics().heap_size_limit < HEAP_MB * 0.9 * 1048576) {
  const c = spawnSync(process.execPath, ['--max-old-space-size=' + HEAP_MB, ...process.argv.slice(1)], { stdio: 'inherit' });
  process.exit(c.status === null ? 1 : c.status);
} else if (SELFTEST) {
  const clean = await run(ROOT);
  if (clean.length) { console.error('hunt-floor-warning selftest: the CLEAN arm is red\n  ' + clean.join('\n  ')); process.exit(1); }
  /* a planted tree: each [rel, from, to] edit applied in turn; null when an anchor is missing */
  const plantTree = (edits) => {
    const tmp = mkdtempSync(join(tmpdir(), 'hunt-floor-'));
    for (const d of ['src', 'supabase/migrations']) { mkdirSync(join(tmp, d), { recursive: true }); cpSync(join(ROOT, d), join(tmp, d), { recursive: true }); }
    for (const [rel, from, to] of edits) {
      const p = join(tmp, rel);
      const src = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
      if (!src.includes(from)) { rmSync(tmp, { recursive: true, force: true }); return null; }
      writeFileSync(p, src.replace(from, to));
    }
    return tmp;
  };
  let held = 0;
  for (const [why, ...edit] of CONTROLS) {
    const tmp = plantTree([edit]);
    if (!tmp) { console.error('  ✗ control anchor missing: ' + why); continue; }
    try {
      const red = await run(tmp);
      if (red.length) console.error('  ✗ CONTROL RED: ' + why + '\n      ' + red.join('\n      ')); else { held++; console.log('  ✓ control green: ' + why); }
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  let caught = 0;
  for (const [why, rel, from, to, more] of MUTANTS) {
    const tmp = plantTree([...(more || []), [rel, from, to]]);
    if (!tmp) { console.error('  ✗ mutant anchor missing: ' + why); continue; }
    try {
      const red = await run(tmp);
      if (red.length) { caught++; console.log('  ✓ caught: ' + why); } else console.error('  ✗ MISSED: ' + why);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log('hunt-floor-warning selftest: ' + caught + '/' + MUTANTS.length + ' planted defects caught, ' + held + '/' + CONTROLS.length + ' controls green');
  process.exit(caught === MUTANTS.length && held === CONTROLS.length ? 0 : 1);
} else {
  const red = await run(ROOT);
  if (red.length) { console.error('hunt-floor-warning: ' + red.length + ' failing\n  ' + red.join('\n  ')); process.exit(1); }
  console.log('hunt-floor-warning: the floor only warns, nothing refuses a Level, one confirm press, the window and the session carry the server\'s flag');
}
