#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/far-ground.mjs — A GROUND FAR ABOVE A HERO IS NEVER ITS BEST HOUR (the designer, lane/qa9-far, 2026-12-02; docs/design/redesign/
// 12-targets.md section 11, FG-1 to FG-4; the levers src/data/danger.js POWER.underKitSteps, underKitFree and
// underEntrySteps, section 38; src/core/hunt/amount.js underEntrySteps).
//
// A lone hero stood FAR_UNDER Levels or more under a ground's entry, its Level held, in its Level's MID kit, from the band's floor, against the
// same hero on its own ground from its held start, on the real engine (tools/balance-program/redesign/held-four.mjs; each store use priced as
// the server charges it, storeUsePrice):
//   FG-1  on Careful and Steady the far hour pays at most OWN_MAX of its own ground's best of the two, in Level XP and in net gold (coin and
//         sold loot less the store bill)
//   FG-2  on Careful and Steady it kills at most KILLS_MAX of what the same style at the ground's entry Level kills an hour: a drop is a kill's.
//         A PARTY OF FOUR is held to it too (FOURS: every account hunts as a four, Tyler 2026-12-12); one lone cell has a written allowance (LONE_MAX)
//   FG-3  nobody dies there to SAFE_DEPTH, however far over the hero the ground is (C-3), and one Depth past it a hero does
//   FG-4  one engine: the watched and the closed far hunt answer alike, digit for digit
//   FG-6  the page's words are the pay's (src/shell/hunt-list.js aboveWords, LOSES_GOLD_UNDER; QA pass 12: "loses gold" over a Level 30 that made
//         1,861 an hour, "can lose gold" over ones that lost 2.7k to 3.5k): "loses gold" where every played cell loses, "low pay" where every one
//         pays, "can lose gold" where some do and some do not, on the bar a new hero is given and on a veteran's
// MEASURED BEFORE THE RULE (the steps on Bold alone): a Level 20 on Steady at Hask's Ford 1.09 of its own XP, a Level 60 at Krell's Hold 1.12 of
// its XP and 1.36 of its gold, a Level 1 hero on Careful at Muster Barrows 1.10 of its gold and 1.32x an at-Level hero's gear; 29 red here. Section 11's table.
//
//   node tests/far-ground.mjs            the guard (9 rows x 5 to 6 cells and 18 word cells x 1 h, about a minute)
//   node tests/far-ground.mjs --mutate   planted readings must each turn their own arm red (the rule in the engine is tests/hunt-core/amount.mjs
//                                        `under`, whose mutants take it off each stance, off the heals and onto the blows it takes)
// ci-step: economy-selftests | Far ground - a ground far above a hero never pays it more than its own, and nobody dies there to Depth 25
// ci-run: node tests/far-ground.mjs --keep-world
// ci-run: node tools/mutant-gate.mjs node tests/far-ground.mjs --mutate --reuse-world
// mutant-anchors: none — every mutant is a planted reading of the measured world, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { readFileSync, writeFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { storeUsePrice } from '../src/data/supply-basics.js';
import { DANGER_GROUNDS, DEEP, DEPTHS, SAFE_DEPTH, DEPTH_LIMIT } from '../src/data/danger.js';
import { depthStep } from '../src/core/wage.js';
import { playCells } from '../tools/balance-program/redesign/held-four.mjs';
import { aboveWords } from '../src/shell/hunt-list.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* [the hero's Level, its style, its own ground, the far ground] */
export const ROWS = Object.freeze([
  [1, 'hammer', 'mill_cellar', 'muster_barrows'], [10, 'mage', 'wickstead', 'hasks_ford'], [20, 'hammer', 'mosslight_glade', 'hasks_ford'],
  [20, 'healer', 'mosslight_glade', 'pyre_field'],
  /* 12-targets 21: under its floor the Barrows' coin paid over the floor's, 0.97 of a Level 20's own gold and 1.27 of a Level 30's on Careful */
  [20, 'mage', 'mosslight_glade', 'muster_barrows'], [30, 'hammer', 'mosslight_glade', 'muster_barrows'], [30, 'mage', 'mosslight_glade', 'muster_barrows'], [44, 'bow', 'coppercap_warrens', 'krells_hold'], [60, 'hammer', 'muster_barrows', 'krells_hold'],
]);
/* FG-6's cells: [the hero's Level, the far ground, the Risk, what its line must say, [style, the new hero's bar?] x 2] */
export const WORDS = Object.freeze([
  [5, 'mosslight_glade', 'careful', 'low', ['hammer', true], ['bow', false]], [22, 'hasks_ford', 'careful', 'can', ['tank', true], ['hammer', false]],
  [79, 'ash_gardens', 'steady', 'can', ['bow', true], ['tank', false]], [20, 'hasks_ford', 'careful', 'can', ['hammer', false], ['tank', false]],
  [30, 'pyre_field', 'careful', 'loses', ['hammer', true], ['hammer', false]], [40, 'pyre_field', 'careful', 'loses', ['hammer', true], ['bow', false]],
  [40, 'krells_hold', 'careful', 'loses', ['hammer', true], ['hammer', false]], [10, 'muster_barrows', 'steady', 'loses', ['bow', true], ['bow', false]],
  [5, 'coppercap_warrens', 'steady', 'loses', ['bow', true], ['bow', false]],
]);
const SAYS = Object.freeze({ low: 'Few kills, little XP or gold', can: 'Few kills, can lose gold', loses: 'Few kills, loses gold' });
export const SAFE = Object.freeze(['careful', 'steady']);
export const FAR_UNDER = 20, OWN_MAX = 0.8, KILLS_MAX = 0.55;
/* FG-2 for a party of four: [Level, styles, the far ground]. The rule a player meets, at KILLS_MAX with no allowance.
   OWED, not judged yet: a Level 20 four with no tank reads 0.60 at Hask's Ford on Careful, before and after the walk (12-targets section 44). */
export const FOURS = Object.freeze([[30, ['hammer', 'bow', 'mage', 'healer'], 'muster_barrows'], [30, ['tank', 'healer', 'hammer', 'mage'], 'muster_barrows'], [20, ['tank', 'healer', 'hammer', 'mage'], 'hasks_ford']]);
/* THE TWO ALLOWANCES, a lone hero's (12-targets section 44). Bosses are met from the front since 2026-12-26 (src/core/hunt/roles.js metInFront), and
   that walk costs a lone hammer at the Barrows' own Level 2.4% of its kills (105.6 to 103.0 an hour, 24 seeds), so the far hammer, no stronger
   (57.3 to 57.4), reads 0.557 of it. The fours read 0.45 and 0.51 with and without the walk. Every other cell keeps KILLS_MAX.
   0.57 until a Tempering rank gave 4 item Levels: 0.598 for the hammer and 0.576 for the mage (Tyler, 2026-12-27: "Yes, allow it"). It still pays them
   0.65 and 0.57 of their own ground's Level XP. */
export const LONE_MAX = Object.freeze({ '30:hammer:mosslight_glade:muster_barrows:careful': 0.61, '30:mage:mosslight_glade:muster_barrows:careful': 0.59 });
/* ROWS[2]'s own sample past the safe Depths. */
const HOURS = 1, SEEDS = 2, BOLD_SEEDS = 16, FOUR_SEEDS = 4;
const WORLD_FILE = join(tmpdir(), 'hr-far-ground-world.json');
const key = (r, what) => r.join(':') + ':' + what;
const fourKey = (f, what) => 'four:' + f[0] + ':' + f[1].join('+') + ':' + f[2] + ':' + what;
const wordKey = (x, i) => 'words:' + x.slice(0, 3).join(':') + ':' + x[4 + i].join(':');

/** The measured world: { [row:what]: { ground, xp, net, kills, deaths } }, what = own:<stance> | far:<stance> | level | closed. */
export async function measure() {
  const cells = [];
  const add = (r, what, o) => cells.push({ id: key(r, what), L: r[0], styles: [r[1]], risk: 'steady', hours: HOURS, seeds: SEEDS, holdLevel: true, windowMs: 10000, ...o });
  for (const r of ROWS) {
    const far = r[3], floor = DANGER_GROUNDS[far].floorStep;
    for (const risk of SAFE) { add(r, 'own:' + risk, { ground: r[2], risk }); add(r, 'far:' + risk, { ground: far, risk, start: floor }); }
    add(r, 'far:bold', { ground: far, risk: 'bold', start: DANGER_GROUNDS[far].topStep + DEEP.stepsPerDepth * (SAFE_DEPTH + 1 - DEPTHS), limit: DEPTH_LIMIT.max, seeds: r === ROWS[2] ? BOLD_SEEDS : SEEDS });
    add(r, 'level', { ground: far, L: DANGER_GROUNDS[far].entryLevel });
  }
  add(ROWS[2], 'closed', { ground: ROWS[2][3], start: DANGER_GROUNDS[ROWS[2][3]].floorStep, windowMs: 600000 });
  for (const x of WORDS) for (const i of [0, 1]) cells.push({ id: wordKey(x, i), ground: x[1], L: x[0], styles: [x[4 + i][0]], risk: x[2], start: DANGER_GROUNDS[x[1]].floorStep, hours: HOURS, seeds: SEEDS, holdLevel: true, windowMs: 10000, startBar: x[4 + i][1] });
  for (const f of FOURS) for (const what of [...SAFE, 'level']) {
    const D = DANGER_GROUNDS[f[2]], far = what !== 'level';
    cells.push({ id: fourKey(f, what), ground: f[2], L: far ? f[0] : D.entryLevel, styles: f[1].slice(), risk: far ? what : 'steady', ...(far ? { start: D.floorStep } : {}), hours: HOURS, seeds: FOUR_SEEDS, holdLevel: true, windowMs: 10000 });
  }
  const got = await playCells(ROOT, cells);
  const w = {};
  for (const c of cells) {
    const x = got[c.id];
    const bills = x.seats.map((seat, i) => {
      const held = Number.isFinite(x.heldSeeds[i]) ? x.heldSeeds[i] : DANGER_GROUNDS[c.ground].floorStep;
      return Object.entries(seat[0].buysPerH).reduce((s, [id, n]) => s + n * (storeUsePrice(id, depthStep(c.ground, held)) || 0), 0);
    });
    w[c.id] = { ground: c.ground, xp: x.xpHeadH, net: x.incomeHeadH - bills.reduce((a, b) => a + b, 0) / bills.length, kills: x.killsH, deaths: x.deaths };
  }
  return w;
}

/** The verdict on a world: { lines, red: [why] }. Pure. */
export function judge(w) {
  const lines = [], red = [];
  for (const r of ROWS) {
    const [L, style, own, far] = r, at = (what) => w[key(r, what)], name = `Level ${L} ${style} at ${far}`;
    const under = DANGER_GROUNDS[far].entryLevel - L;
    if (under < FAR_UNDER) { red.push(`FG-1 ${name}: CONTROL, only ${under} Levels under the entry`); continue; }
    const need = [...SAFE.flatMap((s) => ['own:' + s, 'far:' + s]), 'far:bold', 'level'];
    if (need.some((x) => !at(x) || !['xp', 'net', 'kills', 'deaths'].every((f) => Number.isFinite(at(x)[f])))) { red.push(`FG-1 ${name}: a cell was never measured`); continue; }
    const best = (f) => Math.max(...SAFE.map((s) => at('own:' + s)[f]));
    if (!(best('xp') > 0 && best('net') > 0 && at('level').kills > 0)) { red.push(`FG-1 ${name}: CONTROL, its own ground (${own}) or an at-Level hero paid nothing`); continue; }
    for (const s of SAFE) {
      const f = at('far:' + s), xp = f.xp / best('xp'), net = f.net / best('net'), kills = f.kills / at('level').kills;
      lines.push(`  ${name.padEnd(36)} ${String(under).padStart(2)} under  ${s.padEnd(8)} XP ${xp.toFixed(2)} and gold ${net.toFixed(2)} of its own (${own}), kills ${kills.toFixed(2)} of a Level ${DANGER_GROUNDS[far].entryLevel}'s, deaths ${f.deaths}`);
      if (xp > OWN_MAX) red.push(`FG-1 ${name} on ${s}: ${xp.toFixed(2)} of its own ground's Level XP, over ${OWN_MAX}`);
      if (net > OWN_MAX) red.push(`FG-1 ${name} on ${s}: ${net.toFixed(2)} of its own ground's net gold, over ${OWN_MAX}`);
      const most = LONE_MAX[key(r, s)] || KILLS_MAX;
      if (kills > most) red.push(`FG-2 ${name} on ${s}: ${kills.toFixed(3)} of an at-Level hero's kills, over ${most}`);
      if (f.deaths !== 0) red.push(`FG-3 ${name} on ${s}: ${f.deaths} death(s), and nobody dies to Depth ${SAFE_DEPTH} (C-3)`);
    }
    if (!(at('far:bold').deaths > 0)) red.push(`FG-3 ${name} at Depth ${SAFE_DEPTH + 1}: no death, so a far ground is no danger past the safe Depths`);
  }
  for (const f of FOURS) {
    const name = `Four at Level ${f[0]} (${f[1].join(', ')}) at ${f[2]}`, base = w[fourKey(f, 'level')], under = DANGER_GROUNDS[f[2]].entryLevel - f[0];
    if (under < FAR_UNDER || !base || !(base.kills > 0)) { red.push(`FG-2 ${name}: CONTROL, ${under} Levels under the entry, and an at-Level four ${base ? 'killed nothing' : 'was never measured'}`); continue; }
    for (const s of SAFE) {
      const c = w[fourKey(f, s)], kills = c ? c.kills / base.kills : NaN;
      lines.push(`  ${name} ${s}: kills ${kills.toFixed(3)} of an at-Level four's`);
      if (!(kills <= KILLS_MAX)) red.push(`FG-2 ${name} on ${s}: ${kills.toFixed(3)} of an at-Level four's kills, over ${KILLS_MAX}`);
    }
  }
  for (const x of WORDS) {
    const [L, ground, risk, want] = x, name = `Level ${L} at ${ground} on ${risk}`, nets = [0, 1].map((i) => (w[wordKey(x, i)] || {}).net);
    const said = aboveWords({ hunt: ground, band: [DANGER_GROUNDS[ground].entryLevel] }, L, risk);
    lines.push(`  ${name.padEnd(40)} says "${said}", net an hour ${nets.map((n) => Math.round(n)).join(', ')}`);
    if (said !== SAYS[want]) red.push(`FG-6 ${name} reads "${said}", want "${SAYS[want]}"`);
    if (!nets.every(Number.isFinite)) red.push(`FG-6 ${name}: a cell was never measured`);
    else if (want === 'loses' && !nets.every((n) => n < 0)) red.push(`FG-6 ${name} loses gold and made ${Math.round(Math.max(...nets))} an hour`);
    else if (want === 'low' && !nets.every((n) => n > 0)) red.push(`FG-6 ${name} pays and lost ${Math.round(-Math.min(...nets))} an hour`);
    else if (want === 'can' && !(nets.some((n) => n < 0) && nets.some((n) => n > 0))) red.push(`FG-6 ${name} can lose gold and every cell read one side: ${nets.map(Math.round).join(', ')}`);
  }
  const a = w[key(ROWS[2], 'far:steady')], b = w[key(ROWS[2], 'closed')];
  if (!a || !b || JSON.stringify(a) !== JSON.stringify(b)) red.push('FG-4 the watched far hunt and the closed one differ (one engine, any cut)');
  return { lines, red };
}

/* ── the proof: planted readings, each red on its own arm, and the control green ── */
export function mutants(w) {
  const plant = (f) => { const m = JSON.parse(JSON.stringify(w)); f(m); return m; };
  const r = ROWS[0], c = (m, what) => m[key(r, what)];
  return [
    ['the far hour pays its own ground\'s Level XP', 'FG-1', plant((m) => { c(m, 'far:steady').xp = Math.max(c(m, 'own:careful').xp, c(m, 'own:steady').xp); })],
    ['the far hour pays its own ground\'s gold', 'FG-1', plant((m) => { c(m, 'far:careful').net = Math.max(c(m, 'own:careful').net, c(m, 'own:steady').net); })],
    ['a far hero kills as an at-Level one does', 'FG-2', plant((m) => { c(m, 'far:careful').kills = c(m, 'level').kills; })],
    ['a far four kills over the limit', 'FG-2', plant((m) => { m[fourKey(FOURS[0], 'careful')].kills = m[fourKey(FOURS[0], 'level')].kills * 0.56; })],
    ['a far four was never played', 'FG-2', plant((m) => { delete m[fourKey(FOURS[1], 'steady')]; })],
    ['the lone hammer passes its allowance', 'FG-2', plant((m) => { m[key(ROWS[5], 'far:careful')].kills = m[key(ROWS[5], 'level')].kills * 0.62; })],
    ['the allowance reaches its Steady too', 'FG-2', plant((m) => { m[key(ROWS[5], 'far:steady')].kills = m[key(ROWS[5], 'level')].kills * 0.56; })],
    ['the allowance reaches another way to fight', 'FG-2', plant((m) => { m[key(ROWS[6], 'far:careful')].kills = m[key(ROWS[6], 'level')].kills * 0.6; })],
    ['Steady dies far above its Level', 'FG-3', plant((m) => { c(m, 'far:steady').deaths = 1; })],
    ['Bold never dies far above its Level', 'FG-3', plant((m) => { c(m, 'far:bold').deaths = 0; })],
    ['a cell was never played', 'FG-1', plant((m) => { delete m[key(r, 'far:steady')]; })],
    ['a ground that loses gold paid', 'FG-6', plant((m) => { m[wordKey(WORDS[4], 0)].net = 900; })],
    ['a ground that pays lost', 'FG-6', plant((m) => { m[wordKey(WORDS[0], 1)].net = -900; })],
    ['a ground that can lose always pays', 'FG-6', plant((m) => { m[wordKey(WORDS[2], 0)].net = 900; })],
    ['a word cell was never played', 'FG-6', plant((m) => { delete m[wordKey(WORDS[0], 0)]; })],
    ['the closed hunt plays another hunt', 'FG-4', plant((m) => { m[key(ROWS[2], 'closed')].kills += 1; })],
  ];
}

async function main() {
  const argv = process.argv.slice(2);
  let w = null;
  if (argv.includes('--reuse-world')) { try { w = JSON.parse(readFileSync(WORLD_FILE, 'utf8')); } catch { w = null; } }
  if (!w) w = await measure();
  if (argv.includes('--keep-world')) writeFileSync(WORLD_FILE, JSON.stringify(w));
  const v = judge(w);
  console.log(v.lines.join('\n'));
  if (!argv.includes('--mutate')) {
    for (const x of v.red) console.error('  ✗ ' + x);
    console.log(v.red.length ? `far-ground: ${v.red.length} red` : 'far-ground: green (' + ROWS.length + ' rows, ' + FOURS.length + ' fours, OWN_MAX ' + OWN_MAX + ', KILLS_MAX ' + KILLS_MAX + ')');
    process.exit(v.red.length ? 1 : 0);
  }
  if (v.red.length) { console.error('HARNESS: the measured world is red before a plant: ' + v.red[0]); process.exit(2); }
  let missed = 0;
  for (const [name, arm, m] of mutants(w)) {
    const red = judge(m).red, caught = red.length > 0 && red.every((x) => x.startsWith(arm));
    if (!caught) missed++;
    console.log((caught ? '  caught  ' : '  MISSED  ') + arm + ' ' + name + (caught ? '' : ': ' + JSON.stringify(red)));
  }
  console.log(missed ? `far-ground --mutate: ${missed} missed` : 'far-ground --mutate: ' + mutants(w).length + ' of ' + mutants(w).length + ' caught');
  process.exit(missed ? 1 : 0);
}
if (isMain(import.meta.url)) main().catch((e) => { console.error('HARNESS: ' + (e && e.stack || e)); process.exit(2); });
