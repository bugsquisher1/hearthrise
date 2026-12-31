#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/ground-advice.mjs — WHAT A GROUND SAYS IT PAYS A COMPANY IS WHAT THE ENGINE PAYS THAT COMPANY, ON THE BAR IT HAS, FROM THE DEPTH IT OPENS AT
// (the designer, lane/qa12-advice, 2026-12-03; docs/design/redesign/12-targets.md 22.5; src/data/ground-pay.js, src/core/gold-estimate.js, whose SQL twin
// tools/gen-gold-estimate.mjs pins, and src/shell/hunt-list.js, the one recommendation).
//
// The advice was built twice from a table that fed its own guard: a veteran's bar from a held depth, replayed as a veteran's bar from a held depth. QA read
// "Est. 16,000 each" and made 9,995. So this plays cells the table was NOT written from (other seeds), as a player meets them, and reads them back through
// the rule the server runs.
//   GA-NEW    a company that opens a ground for the first time, the given bar, Depth 1: the starter four (15 and 20 and 60), the pair, each role alone. Level XP
//             and gold before supplies each within OFF of the estimate
//   GA-BACK   a company that comes back to its own hold: the same
//   GA-OWN    a company on a bar of its own (a recorded player's): within OFF, as every other company's (0.25 until 2026-12-23: a table told a quarter short stood on that line)
//   GA-PICK   the recommendation the client makes of it (hunt-list.js over the estimate's pays) is never a ground the played cells pay less than another by more
//             than PICK_OFF: a new four at 15 and at 20, and a four at 20 home from Wickstead (QA pass 12); from a ground it has outgrown (12-targets 22.9) to one
//             further along the road that pays ROAD_OFF of it, as played
//   GA-ROAD   no company is kept on a ground past its band's top while one further along pays NEXT_BAND_PM of the best (QA pass 13: 80 hours of bronze drops)
//   (GA-LONE, a hero alone recommended a ground that reads as its own, RETIRED: one kind of hunt, Tyler 2026-12-12; the list reads no size)
//   GA-OUT    an outgrown ground fades (27 F-1b, PAY.levelSteps; tests/hunt-core/danger.mjs `level` is the rule): every shape, back at its own hold a gear tier past a
//             ground's band, is paid under the hours table there and no more than at its top, and from Level 5 to 110 the ground it is sent to is its own band's or at most a
//             tier past it (before, the Thicket paid a Level 110 four most). A tank alone is held to LONE_TANK_TO
//   GA-STEP   THE NEXT GROUND IS A STEP UP (lane/ladder-10-30, 12-targets C-11 at the same Level): past the band of a ground that fades (DANGER_GROUNDS fadeSteps), the
//             starter four back at its hold is told MOVE_ON_PM of that ground's hour or more by the next tier's ground whose band holds it, at every Level it does
//   GA-NIGHT  A FIRST NIGHT IN THE SEWER STILL PAYS (2026-12-23): its band tops at 9 and a twelve-hour night started at 7 ends at 15 or 16, so its fade is what a new
//             account finds in the morning. The four back at its hold four Levels past the top is told FIRST_NIGHT_PM of the hour it had at the top or more (at
//             fadeSteps 55 a night from Level 7 paid 0.61 of v0.3.38's Level XP and 0.44 of its gold), and the Thicket is told more at every Level of its band past 9
//   GA-ON     THE NEXT EARLY GROUND IS THE BETTER ONE FROM ITS FIRST LEVEL (owner 2026-12-22: each step pays more Level XP than the one before it; 2026-12-23
//             a four at 8 and 9 was sent back from the Thicket to the Sewer): in the Levels the Sewer and the Thicket share, and the Thicket and Wickstead,
//             the pick is never the earlier ground, and the later one's Level XP at the hold is never under it by more than a row's own reading (ROW_OFF)
//   GA-SOLO   A LONE HERO OR A PAIR DOES NOT FARM A GROUND (Security S-126 C-1, lane/levels-19-31 2026-12-17: at Level 24 on Bellstone Cut a lone
//             hammer was told 1776 permille net of the wage, a four 701 a head): on SOLO_HELD, at every Level of its band, on both bars, from the hold, each
//             lone role and the pair is told at most SOLO_MAX_PM net (a ground that leans to gold pays everyone its lean more, 2026-12-24, S-363) and at most SOLO_X_PM of the four's head at the same Level and bar. Only the Cut is
//             held to it at first; since S-125 (lane/small-company-pay 2026-12-18: a small company's kill pays its share of the four's pull) the Icehouse
//             (1.7x to 2.0x before, 1.13x now) and the grounds over it whose pulls were trimmed are too (the Sewer and the Cellar read up to 1.6x: the first Levels)
//   GA-ONE    one table, one reader: nothing under src/ but src/core/gold-estimate.js reads ground-pay.js (the client is sent its own numbers), and every screen
//             that names a ground reads hunt-list.js adviceOf or advisedHunt
//
//   node tests/ground-advice.mjs            the guard (17 cells x 2 seeds x 1 h, under a minute)
//   node tests/ground-advice.mjs --mutate   planted tables and readings must each turn their own arm red
// ci-step: economy-selftests | Ground advice - what a ground says it pays a company is what the engine pays it, on its bar, from the depth it opens at
// ci-run: node tests/ground-advice.mjs --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/ground-advice.mjs --mutate --reuse-world
// mutant-anchors: none — every mutant is a planted table or reading in memory, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { DANGER, DANGER_GROUNDS, GEAR_STEPS, lateHealthPm } from '../src/data/danger.js';
import { HUNT_INDEX } from '../src/data/hunts.js';
import { GROUND_PAY } from '../src/data/ground-pay.js';
import { payPm, estimate } from '../src/core/gold-estimate.js';
import { recommendation, huntRows, bestPaid, NEXT_BAND_PM, MOVE_ON_PM } from '../src/shell/hunt-list.js';
import { playCells } from '../tools/balance-program/redesign/held-four.mjs';
import { tougherPm } from '../tools/lib/ground-rates.mjs';
import { cellOf, readCell } from '../tools/balance-program/redesign/ground-pay.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* a cell is 2 seeds of an hour, the table 2 others: two such readings stand within 0.12 of each other */
export const OFF = 0.17, PICK_OFF = 110, ROAD_OFF = 0.7;
export const SOLO_HELD = Object.freeze(['millrace_sewer', 'bellstone_cut', 'coppercap_warrens', 'hasks_ford', 'the_icehouse', 'the_slake', 'the_tanyards', 'lime_kilns', 'sallow_moss', 'cobalt_delvings', 'gallowgate']), SOLO_MAX_PM = 1300, SOLO_X_PM = 1400;
/* the Sewer (Levels 5 to 9, about an hour of a lone hero's life): a lone hammer really makes 1800 to 2070 net there on the bar it is given and 960 to 1110 on a
   recorded player's, a four 1290 a head (4 seeds, 2026-12-25). It made 1850 to 1880 before the first armor set's bonus too, while the stored rows said 1480.
   1457 since the Sewer's monsters hit harder from Depth 5 (EARLY_BLOWS, 2026-12-29), so the ceiling came down from 2200 to stand as close over it */
export const SOLO_FIRST_PM = Object.freeze({ millrace_sewer: 1900 }), SOLO_FIRST_X_PM = Object.freeze({ millrace_sewer: 1800 });
/* what a four's hour at the Sewer keeps four Levels past its band: 918 of 1000 told at fadeSteps 6, 820 at 10, 400 at 55 */
export const FIRST_NIGHT_PM = 870;
/* GA-ON: the early road's grounds that share Levels, the earlier first */
/* A TANK ALONE PAST THIS LEVEL (2026-12-26, more monster Health from Level 50): its own grounds pay it under NEXT_BAND_PM of what the Sewer does, so the pick names an early
   one, as the server's own road pick does (1239). It stood within a hair of that before (355 against 381 at 110). Every party of two or more, and every other
   hero alone, is held to 110 */
export const LONE_TANK_TO = 105;
export const ROW_OFF = 45;   // what a stored row may miss a measured one by (ground-pay.mjs --write)
export const ROAD_ON = Object.freeze([['millrace_sewer', 'meadowbrook_thicket'], ['meadowbrook_thicket', 'wickstead']]);
const SEED = 7000;
const WORLD_FILE = join(tmpdir(), 'hr-ground-advice-world.json');
const SIZE = { four: 4, pair: 2 };
const floorOf = (g) => DANGER_GROUNDS[g].floorStep;
/* the step a four of `L` opens at on `g` once it has held it: its row's own hold */
const holdOf = (g, L, shape = 'four') => { const r = GROUND_PAY[g][shape]; return (r.find((x) => x[0] >= L) || r[r.length - 1])[7]; };
export const CELLS = Object.freeze([
  ...['millrace_sewer', 'meadowbrook_thicket', 'wickstead'].map((g) => ['GA-NEW', g, 15, 'four', 'given', floorOf(g)]),
  /* the Quickthorn Maze (18 to 27) joins them the day it opens: a new four at 20 is then sent there */
  ...['millrace_sewer', 'meadowbrook_thicket', 'wickstead', 'mosslight_glade', 'quickthorn_maze'].filter((g) => !HUNT_INDEX[g].staged).map((g) => ['GA-NEW', g, 20, 'four', 'given', floorOf(g)]),
  ['GA-NEW', 'muster_barrows', 60, 'four', 'given', floorOf('muster_barrows')],
  ['GA-NEW', 'wickstead', 12, 'pair', 'given', floorOf('wickstead')],
  ...['melee_dps', 'ranger', 'healer', 'tank'].map((s) => ['GA-NEW', 'wickstead', 12, s, 'given', floorOf('wickstead')]),
  ['GA-NEW', 'mosslight_glade', 20, 'mage', 'given', floorOf('mosslight_glade')],
  ['GA-BACK', 'wickstead', 20, 'four', 'given', holdOf('wickstead', 20)],
  ['GA-BACK', 'meadowbrook_thicket', 10, 'four', 'given', holdOf('meadowbrook_thicket', 10)],
  /* (where the first hour and the hold are furthest apart, a quarter of the XP: on the early grounds' new Levels the two above read within OFF of it) */
  ['GA-BACK', 'muster_barrows', 70, 'four', 'given', holdOf('muster_barrows', 70)],
  ['GA-OWN', 'wickstead', 20, 'four', 'own', holdOf('wickstead', 20)],
  /* the lone heroes GA-SOLO judges where they earn most, on hours really played (2026-12-25: the stored hammer said 1545 net, it made 1866) */
  ...['four', 'melee_dps', 'mage', 'ranger'].map((s) => ['GA-LONE', 'millrace_sewer', 7, s, 'given', holdOf('millrace_sewer', 7, s)]),
]);
const keyOf = ([, g, L, shape, bar, start]) => [g, L, shape, bar, start].join(' ');

/** The played cells: { [key]: { xpPm, grPm, netPm } }. */
async function measure() {
  const cells = CELLS.map((c) => ({ ...cellOf(c[1], c[2], c[3], c[4], c[5], { seeds: 2, seedBase: SEED }), id: keyOf(c) }));
  const got = await playCells(ROOT, cells);
  return Object.fromEntries(await Promise.all(cells.map(async (c) => [c.id, await readCell(c, got[c.id])])));
}

/** The company a cell is, as the server reads it. */
const companyOf = ([, , L, shape, bar, start]) => ({ level: L, size: SIZE[shape] || 1, role: SIZE[shape] ? null : shape, own: bar === 'own' ? SIZE[shape] || 1 : 0, open: start });

/** The verdict on the reader `pay` (gold-estimate.js payPm), the advice `advise` and the played world `w`: [why]. Pure. */
export function judge(pay, advise, w, files = sourceFiles(), pick = recommendation) {
  const red = [];
  for (const c of CELLS) {
    const got = w[keyOf(c)], est = pay(c[1], companyOf(c));
    if (!got || !Number.isFinite(got.xpPm)) { red.push(c[0] + ' ' + keyOf(c) + ' was never played'); continue; }
    if (!est) { red.push(c[0] + ' ' + keyOf(c) + ' is told nothing'); continue; }
    for (const [what, e, p] of [['Level XP', est.xp, got.xpPm], ['gold', est.gold, got.grPm]]) if (Math.abs(e - p) > OFF * p) red.push(`${c[0]} ${keyOf(c)}: told ${e} of the reference hour's ${what}, played ${p}`);
  }
  for (const [who, L, held] of [['a new four at 15', 15, {}], ['a new four at 20', 20, {}], ['a four at 20 home from Wickstead', 20, { wickstead: holdOf('wickstead', 20) + DANGER.startMargin }]]) {
    const said = advise(L, held), played = {};
    for (const c of CELLS) if (c[2] === L && c[3] === 'four' && c[4] === 'given') {
      const start = c[1] in held ? held[c[1]] - DANGER.startMargin : floorOf(c[1]);
      if (c[5] === start && w[keyOf(c)]) played[c[1]] = Math.round((w[keyOf(c)].xpPm + w[keyOf(c)].netPm) / 2);
    }
    const best = Math.max(...Object.values(played)), at = Object.keys(played).find((g) => played[g] === best), top = (g) => HUNT_INDEX[g].band[1];
    const road = said && said in played && L > top(at) && top(said) > top(at) && played[said] >= best * ROAD_OFF;
    if (!said) red.push('GA-PICK ' + who + ' is sent nowhere');
    else if (!(said in played)) red.push('GA-PICK ' + who + ' is sent to ' + said + ', which no cell played');
    else if (played[said] < best - PICK_OFF && !road) red.push(`GA-PICK ${who} is sent to ${said}, which paid ${played[said]} of ${JSON.stringify(played)}`);
  }
  /* GA-OUT: the told hour of every shape at its own hold, and the ground it names */
  const T = GEAR_STEPS.tierSteps, told = { out: 0, best: 0 };
  for (const [shape, size] of [['four', 4], ['pair', 2], ['melee_dps', 1], ['ranger', 1], ['mage', 1], ['healer', 1], ['tank', 1]]) {
    const at = (g, L, open = 4000) => pay(g, { level: L, size, role: size > 1 ? null : shape, own: 0, open });
    for (const g of Object.keys(GROUND_PAY)) {
      const top = HUNT_INDEX[g].band[1], first = at(g, top);
      for (let L = top + T; L <= 110 && g !== 'mill_cellar'; L += 5) {
        const e = at(g, L);
        if (!e || !first) { red.push(`GA-OUT ${shape} at ${L} in ${g} is told nothing`); continue; }
        told.out++;
        /* a ground that leans to Level XP (ground-rates.js xpPm) fades like any other, from its own share */
        if (e.xp >= (DANGER_GROUNDS[g].xpPm ?? 1000)) red.push(`GA-OUT ${shape} at ${L}, ${L - top} Levels past ${g}, is told ${e.xp} of the hours table`);
        /* (Muster Barrows holds a company on the given bar under its floor at its own Levels, paid the floor, and it climbs to 0.6 of the table past them) */
        else if (e.xp > Math.max(600 * (DANGER_GROUNDS[g].xpPm ?? 1000) / 1000, first.xp) + 45) red.push(`GA-OUT ${shape} at ${L} in ${g} is told ${e.xp}, at its band's top ${first.xp}`);
      }
    }
    for (let L = 5; L <= 110; L += 3) {
      const pays = {};
      for (const g of Object.keys(GROUND_PAY)) { const o = at(g, L, floorOf(g)), h = at(g, L); if (o && h) pays[g] = Math.trunc((o.xp + o.net + h.xp + h.net) / 4); }
      const rec = pick(Array(size).fill(L), huntRows(), pays), fit = huntRows().filter((r) => r.hunt in pays);
      told.best++;
      const later = rec.said && L > rec.row.band[1] ? fit.find((r) => r.band[1] > rec.row.band[1] && pays[r.hunt] * 1000 >= NEXT_BAND_PM * Math.max(...fit.map((x) => pays[x.hunt]))) : null;
      if (later) red.push(`GA-ROAD ${shape} at ${L} is kept in ${rec.row.hunt}, past its band, where ${later.hunt} pays ${pays[later.hunt]}`);
      if (!rec.said) red.push(`GA-OUT ${shape} at ${L} is sent nowhere`);
      else if (L > rec.row.band[1] + T && !(shape === 'tank' && L > LONE_TANK_TO)) red.push(`GA-OUT ${shape} at ${L} is sent to ${rec.row.hunt}, ${L - rec.row.band[1]} Levels past its band`);
    }
  }
  if (told.out < 200 || told.best < 200) red.push('GA-OUT CONTROL: ' + JSON.stringify(told));
  /* GA-STEP: the four back at its hold, half Level XP and half net, at each Level past a fading ground's band that a next tier's ground holds */
  let stepped = 0;
  const held4 = (g, L) => { const e = pay(g, { level: L, size: 4, role: null, own: 0, open: 4000 }); return e ? (e.xp + e.net) / 2 : null; };
  for (const [g, row] of Object.entries(DANGER_GROUNDS)) {
    if (!Number.isInteger(row.fadeSteps) || !(g in GROUND_PAY)) continue;
    const ups = Object.keys(GROUND_PAY).filter((n) => DANGER_GROUNDS[n] && DANGER_GROUNDS[n].gearLevel > row.gearLevel && HUNT_INDEX[n]);
    for (let L = row.topLevel + 1; L <= row.topLevel + 40; L++) {
      const fit = ups.filter((n) => HUNT_INDEX[n].band[0] <= L && L <= HUNT_INDEX[n].band[1]);
      if (!fit.length) continue;
      const was = held4(g, L), all = fit.map((n) => [held4(n, L) ?? -Infinity, tougherPm(g, n, DANGER_GROUNDS, lateHealthPm)]), up = Math.max(...all.map(([v]) => v));
      stepped++;
      /* a tenth more on monsters of one Health, and never under what staying pays */
      if (!(was !== null && up > was && all.some(([v, tough]) => v * 1e6 >= was * MOVE_ON_PM * tough))) red.push(`GA-STEP a four at ${L}, past ${g}'s band, is told ${Math.round(up)} by ${fit.join('/')} over ${Math.round(was)} there`);
    }
  }
  if (stepped < 20) red.push('GA-STEP CONTROL: ' + stepped + ' Levels judged');
  /* GA-NIGHT: the Sewer four Levels past its band, and the Thicket over it */
  const sewer = 'millrace_sewer', thicket = 'meadowbrook_thicket', edge = HUNT_INDEX[sewer].band[1], late = held4(sewer, edge + 4), early = held4(sewer, edge);
  if (!(late * 1000 >= early * FIRST_NIGHT_PM)) red.push(`GA-NIGHT a four at ${edge + 4} in the Sewer is told ${Math.round(late)}, at ${edge} it was told ${Math.round(early)}`);
  for (let L = edge + 1; L <= HUNT_INDEX[thicket].band[1]; L++) if (!(held4(thicket, L) > held4(sewer, L))) red.push(`GA-NIGHT a four at ${L} is told ${held4(sewer, L)} in the Sewer, ${held4(thicket, L)} in the Thicket`);
  /* GA-ON: in the Levels two early grounds share, a four new to both, and one that holds both, is sent on */
  for (const [was, on] of ROAD_ON) for (let L = HUNT_INDEX[on].band[0]; L <= HUNT_INDEX[was].band[1]; L++) {
    const four = (g, open) => pay(g, { level: L, size: 4, role: null, own: 0, open });
    for (const [who, from] of [['new to both', floorOf], ['holding both', () => 4000]]) {
      const pays = {};
      for (const g of Object.keys(GROUND_PAY)) { const o = four(g, from(g)), h = four(g, 4000); if (o && h) pays[g] = Math.trunc((o.xp + o.net + h.xp + h.net) / 4); }
      const said = pick(Array(4).fill(L), huntRows(), pays).row.hunt;
      if (HUNT_INDEX[said].band[0] < HUNT_INDEX[on].band[0]) red.push(`GA-ON a four at ${L}, ${who}, is sent to ${said} (${pays[said]}), not on to ${on} (${pays[on]})`);
    }
    const a = four(was, 4000), b = four(on, 4000);
    if (a && b && !(b.xp + ROW_OFF >= a.xp)) red.push(`GA-ON a four at ${L} is told ${b.xp} of the hours table in ${on}, ${a.xp} in ${was} before it`);
  }
  /* GA-SOLO: every lone role and the pair against the four, at its hold, on both bars, Level by Level through the band */
  let lone = 0;
  for (const g of SOLO_HELD) {
    const [lo, hi] = HUNT_INDEX[g].band, xpPm = DANGER_GROUNDS[g].xpPm ?? 1000, most = (SOLO_FIRST_PM[g] ?? SOLO_MAX_PM) * (xpPm < 1000 ? 2 - xpPm / 1000 : 1);
    for (let L = lo; L <= hi; L++) for (const own of [false, true]) {
      const four = pay(g, { level: L, size: 4, role: null, own: own ? 4 : 0, open: 4000 });
      for (const [shape, size] of [['pair', 2], ['melee_dps', 1], ['ranger', 1], ['mage', 1], ['healer', 1], ['tank', 1]]) {
        const e = pay(g, { level: L, size, role: size > 1 ? null : shape, own: own ? size : 0, open: 4000 }), bar = own ? 'own' : 'given';
        if (!e || !four) { red.push(`GA-SOLO ${shape} at ${L} in ${g} (${bar} bar) is told nothing`); continue; }
        lone++;
        if (e.net > most) red.push(`GA-SOLO ${shape} at ${L} in ${g} (${bar} bar) is told ${e.net} net, over ${most}`);
        else if (e.net * 1000 > (SOLO_FIRST_X_PM[g] ?? SOLO_X_PM) * four.net) red.push(`GA-SOLO ${shape} at ${L} in ${g} (${bar} bar) is told ${e.net} net, a four ${four.net} a head`);
      }
    }
  }
  /* and the hours really played there, whatever the stored rows say */
  for (const c of CELLS) if (c[0] === 'GA-LONE' && c[3] !== 'four' && (w[keyOf(c)] || {}).netPm > SOLO_FIRST_PM[c[1]]) red.push(`GA-SOLO ${c[3]} at ${c[2]} in ${c[1]} made ${w[keyOf(c)].netPm} net on the hours played, over ${SOLO_FIRST_PM[c[1]]}`);
  if (lone < 60 * SOLO_HELD.length) red.push('GA-SOLO CONTROL: ' + lone + ' cells judged');
  for (const [f, s] of Object.entries(files)) {
    if (f !== 'src/core/gold-estimate.js' && /from '[^']*data\/ground-pay\.js|from '\.\/ground-pay\.js/.test(s)) red.push('GA-ONE ' + f + ' reads the table itself');
    if (/\b(nextStepUp|partyGroundFor|goldEstimateOf|aloneGoldPm)\b/.test(s)) red.push('GA-ONE ' + f + ' names a retired advice');
  }
  for (const [f, reads] of [['src/shell/windows/hunts.js', /adviceOf\(cs, list\)/], ['src/shell/needs-you/outgrown.js', /nextGroundFrom\(ground, adviceOf\(cs\)\)/], ['src/shell/back-in-town.js', /adviceOf\(cs\)/],
    ['src/shell/launcher-coach.js', /advised: advisedHunt\(cs\)/], ['src/shell/widgets/stamina-buy.js', /adviceOf\(cs\)/]]) if (!reads.test(files[f] || '')) red.push('GA-ONE ' + f + ' does not read the one advice');
  return red;
}

/* every module under src/, by its repo path */
function sourceFiles(dir = 'src', out = {}) {
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    if (e.isDirectory()) sourceFiles(dir + '/' + e.name, out);
    else if (e.name.endsWith('.js')) out[dir + '/' + e.name] = readFileSync(join(ROOT, dir, e.name), 'utf8').replace(/\r\n/g, '\n');
  }
  return out;
}

/** The ground a four is recommended, off `est`'s pays, as hunt-list.js picks it. */
const adviseBy = (est) => (L, held) => {
  const pays = {};
  for (const h of Object.keys(GROUND_PAY)) { const e = est(h, { level: L, size: 4, role: null, own: 0, open: h in held ? held[h] - DANGER.startMargin : floorOf(h) }); if (e) pays[h] = e.pay; }
  const rec = recommendation(Array(4).fill(L), huntRows(), pays);
  return rec.said ? rec.row.hunt : null;
};
const advise = adviseBy(estimate);

export function mutants(w, files) {
  const moved = (f) => (h, c) => { const p = payPm(h, c); return p && f(h, c, p); };
  return [
    /* THE TABLE QA FOUND, PLANTED: a veteran's bar, a held depth, and both */
    ['a veteran\'s bar is every company\'s (QA pass 12)', 'GA-NEW', [(h, c) => payPm(h, { ...c, own: c.size * 2 }), advise, w, files]],
    ['every company opens at its hold (QA pass 12)', 'GA-NEW', [(h, c) => payPm(h, { ...c, open: 4000 }), advise, w, files]],
    ['a veteran\'s bar from a hold, the table the advice was built on twice', 'GA-NEW', [(h, c) => payPm(h, { ...c, own: c.size * 2, open: 4000 }), advise, w, files]],
    ['a company back at its hold is told its first hour', 'GA-BACK', [(h, c) => payPm(h, { ...c, open: 0 }), advise, w, files]],
    ['a bar of its own is told three quarters of its hour', 'GA-OWN', [(h, c) => (c.own ? moved((_, __, p) => ({ ...p, xp: Math.round(p.xp * 0.75), gold: Math.round(p.gold * 0.75) }))(h, c) : payPm(h, c)), advise, w, files]],
    ['a lone hero is told a four\'s hour', 'GA-NEW', [(h, c) => payPm(h, { ...c, size: 4, role: null }), advise, w, files]],
    ['nobody is told anything', 'GA-NEW', [() => null, advise, w, files]],
    ['a cell was never played', 'GA-NEW', [payPm, advise, { ...w, [keyOf(CELLS[0])]: undefined }, files]],
    ['Wickstead pays half of its row', 'GA-NEW', [payPm, advise, Object.fromEntries(Object.entries(w).map(([k, x]) => [k, k.startsWith('wickstead') ? { xpPm: x.xpPm / 2, grPm: x.grPm / 2, netPm: x.netPm / 2 } : x])), files]],
    /* F-1, PLANTED: an outgrown ground keeps the pay of the depth it is held at */
    ['a company past a band is paid its hold for good (27 F-1)', 'GA-OUT', [moved((h, c, p) => (c.level > HUNT_INDEX[h].band[1] ? { ...p, xp: p.xp + 8 * (c.level - HUNT_INDEX[h].band[1]), net: p.net + 8 * (c.level - HUNT_INDEX[h].band[1]) } : p)), advise, w, files]],
    ['the Thicket pays every Level the same', 'GA-OUT', [moved((h, c, p) => (h === 'meadowbrook_thicket' ? { ...p, xp: 900, net: 800 } : p)), advise, w, files]],
    ['a Level 20 is sent back to the Cellar (every played ground now pays a Level 20 four within PICK_OFF, 582-632, so a played one is no plant)', 'GA-PICK', [payPm, (L, held) => (L === 20 ? 'mill_cellar' : advise(L, held)), w, files]],
    ['an outgrown ground keeps its band top\'s pay past it (no fade, lane/ladder-10-30)', 'GA-STEP', [(h, c) => (Number.isInteger((DANGER_GROUNDS[h] || {}).fadeSteps) && c.level > DANGER_GROUNDS[h].topLevel ? payPm(h, { ...c, level: DANGER_GROUNDS[h].topLevel }) : payPm(h, c)), advise, w, files]],
    /* THE FIRST NIGHT, PLANTED: the Sewer at fadeSteps 55 (400 of its top's hour at Level 13), and a Sewer that never fades */
    ['the Sewer drops to its floor four Levels past its band (fadeSteps 55)', 'GA-NIGHT', [moved((h, c, p) => (h === 'millrace_sewer' && c.level > 9 ? { ...p, xp: Math.round(p.xp * 0.5), net: Math.round(p.net * 0.3) } : p)), advise, w, files]],
    ['the Sewer fades 12 steps a Level past its band, not 6 (10 is a pass since its rows past 9 read 1.08 more, 2026-12-25)', 'GA-NIGHT', [moved((h, c, p) => (h === 'millrace_sewer' && c.level > 9 ? { ...p, xp: Math.round(p.xp / 1.007 ** (6 * (c.level - 9))), net: Math.round(p.net / 1.007 ** (6 * (c.level - 9))) } : p)), advise, w, files]],
    ['the Sewer keeps its pay through the Thicket\'s Levels', 'GA-NIGHT', [moved((h, c, p) => (h === 'millrace_sewer' && c.level > 9 && c.level < 15 ? { ...p, xp: 1600, net: 1350 } : p)), advise, w, files]],
    /* THE THICKET'S FIRST LEVELS WITHOUT ITS entrySteps, PLANTED (the played hour of 2026-12-23 over 1.007 to the power of 28 at 8 and 14 at 9), and its XP alone.
       60 and 30 since the Sewer's tougher fights pay it less (2026-12-29): with 28 the Thicket is still the better ground, so that is no fault any more */
    ['the Thicket pays Levels 8 and 9 sixty and thirty steps less than it does', 'GA-ON', [moved((h, c, p) => (h === 'meadowbrook_thicket' && c.level < 10 ? { ...p, xp: Math.round(p.xp / 1.007 ** (30 * (10 - c.level))), net: Math.round(p.net / 1.007 ** (30 * (10 - c.level))) } : p)), advise, w, files]],
    ['the Sewer out-levels the Thicket at 8 and 9 for the same hour', 'GA-ON', [moved((h, c, p) => (h === 'millrace_sewer' && (c.level === 8 || c.level === 9) ? { ...p, xp: p.xp + 500, net: p.net - 500 } : p)), advise, w, files]],
    /* S-126 C-1, PLANTED: the Cut's lone hammer at its 2026-12-17 reading (topStep 245: 1598 net at 24, given bar) */
    ['a lone hammer farms Bellstone Cut (S-126 C-1)', 'GA-SOLO', [moved((h, c, p) => (h === 'bellstone_cut' && c.role === 'melee_dps' ? { ...p, net: Math.max(p.net, 1598) } : p)), advise, w, files]],
    ['the Hunts window tells a lone hammer three quarters of its hour in the Sewer (what it said to 2026-12-25)', 'GA-LONE', [moved((h, c, p) => (h === 'millrace_sewer' && c.role === 'melee_dps' ? { ...p, xp: Math.round(p.xp * 0.75), gold: Math.round(p.gold * 0.75), net: Math.round(p.net * 0.75) } : p)), advise, w, files]],
    ['a lone hammer makes a third more in the Sewer than its rows say', 'GA-SOLO', [payPm, advise, Object.fromEntries(Object.entries(w).map(([k, x]) => [k, k.startsWith('millrace_sewer 7 melee_dps') ? { ...x, netPm: x.netPm * 1.33 } : x])), files]],
    ['a pair on Bellstone Cut is paid 1.5 of the four\'s head', 'GA-SOLO', [(h, c) => { const p = payPm(h, c); if (!p || h !== 'bellstone_cut' || c.size !== 2) return p; const f = payPm(h, { ...c, size: 4, own: c.own ? 4 : 0 }); return { ...p, net: Math.round(f.net * 1.5) }; }, advise, w, files]],
    ['an outgrown ground is kept for what it pays (QA pass 13)', 'GA-ROAD', [payPm, advise, w, files, (lv, rows, pays) => ({ row: bestPaid(rows, pays), said: true })]],
    ['nothing is recommended', 'GA-PICK', [payPm, () => null, w, files]],
    ['the client loads the table again', 'GA-ONE', [payPm, advise, w, { ...files, 'src/shell/hunt-list.js': files['src/shell/hunt-list.js'] + "\nimport { GROUND_PAY } from '../data/ground-pay.js';" }]],
    ['the coach reads another answer', 'GA-ONE', [payPm, advise, w, { ...files, 'src/shell/launcher-coach.js': files['src/shell/launcher-coach.js'].replace('advised: advisedHunt(cs)', "advised: 'wickstead'") }]],
  ];
}

async function main() {
  const argv = process.argv.slice(2);
  let w = null;
  if (argv.includes('--reuse-world')) { try { w = JSON.parse(readFileSync(WORLD_FILE, 'utf8')); } catch { w = null; } }
  if (!w) w = await measure();
  if (argv.includes('--keep-world')) writeFileSync(WORLD_FILE, JSON.stringify(w));
  const files = sourceFiles(), red = judge(payPm, advise, w, files);
  for (const c of CELLS) { const e = payPm(c[1], companyOf(c)), p = w[keyOf(c)]; if (e && p) console.log(`  ${c[0].padEnd(8)} ${keyOf(c).padEnd(42)} told ${e.xp} and ${e.gold}, played ${p.xpPm} and ${p.grPm} (${(e.xp / p.xpPm).toFixed(2)}, ${(e.gold / p.grPm).toFixed(2)})`); }
  if (!argv.includes('--mutate')) {
    for (const x of red) console.error('  ✗ ' + x);
    console.log(red.length ? `ground-advice: ${red.length} red` : `ground-advice: green (${CELLS.length} cells played, ${Object.keys(GROUND_PAY).length} grounds)`);
    process.exit(red.length ? 1 : 0);
  }
  if (red.length) { console.error('HARNESS: the measured world is red before a plant: ' + red[0]); process.exit(2); }
  let missed = 0;
  for (const [name, arm, args] of mutants(w, files)) {
    const got = judge(...args), caught = got.some((x) => x.startsWith(arm));
    if (!caught) missed++;
    console.log((caught ? '  caught  ' : '  MISSED  ') + arm + ' ' + name + (caught ? '' : ': ' + JSON.stringify(got)));
  }
  console.log(missed ? `ground-advice --mutate: ${missed} missed` : `ground-advice --mutate: ${mutants(w, files).length} of ${mutants(w, files).length} caught`);
  process.exit(missed ? 1 : 0);
}
if (isMain(import.meta.url)) main().catch((e) => { console.error('HARNESS: ' + (e && e.stack || e)); process.exit(2); });
