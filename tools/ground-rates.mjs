#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/ground-rates.mjs — SET WHAT EVERY HUNTING GROUND PAYS BY PLAYING IT (claude/project-thread-66k4qs, 2026-12-24; tools/lib/ground-rates.mjs is the rule).
//
//   node tools/ground-rates.mjs                         check: src/data/ground-rates.js is exactly what the kept readings give (exit 1 if not)
//   node tools/ground-rates.mjs --play [--shard K/N]    play every ground once, an hour a party, and refuse one that strays from the rule there and in full
//   node tools/ground-rates.mjs --write [--all]         play every ground in full, solve the ones out of band (--all: every one), write both files and
//                                                       the drop chances that follow a kill rate. About 25 minutes on 4 cores
//   node tools/ground-rates.mjs --solve                 write the numbers the kept readings give (the wage moved, nothing else)
//   node tools/ground-rates.mjs --past                  solve every ground's fadeSteps again off the pay the Hunts list tells (ground-pay.js), after that table or the open grounds change
//   node tools/ground-rates.mjs --stands                play the grounds whose monsters moved (GR-3) as --play does: one still inside its band keeps its pay and its reading,
//                                                       and its print alone is written; one that strays is refused, and --write is owed. For monsters that stand elsewhere
//   --grounds a,b  only those grounds · --workers N · --json <file>  every ground's reading as played
//
// After a change to combat, gear or a ground's monsters this is the whole re-pricing: nobody reads a number off a report and types it on a row.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cpus } from 'node:os';
import { isMain } from '../tests/_is-main.mjs';
import { DANGER_GROUNDS, DEPTHS, PAY, lateHealthPm } from '../src/data/danger.js';
import { GROUND_RATES } from '../src/data/ground-rates.js';
import { HUNT_GROUNDS, monstersOn } from '../src/data/hunt-grounds.js';
import { HUNT_INDEX, OPEN_HUNTS } from '../src/data/hunts.js';
import { MONSTERS } from '../src/data/monsters.js';
import { wage } from '../src/data/wage.js';
import { payPm } from '../src/core/gold-estimate.js';
import { packPrint } from './lib/danger-band.mjs';
import { RATE_RULE, againstRule, barePast, bareEntry, isStart, leansOf, nextPast, solveEntrySteps, solveFadeSteps, solveRates, tougherPm, FADE_MOST } from './lib/ground-rates.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'src', 'data', 'ground-rates.js'), READINGS = join(ROOT, 'tools', 'balance-program', 'ground-pay-rates.json');
/* a step past every hold: the four back at its own (src/core/gold-estimate.js) */
const PAST_HOLD = 4000;
/* one short play a party is noisier than the rule's own band: it is refused past this */
export const PLAY_BAND = 0.2;

export const readings = () => JSON.parse(readFileSync(READINGS, 'utf8')).grounds;
export const printOf = (g) => packPrint(HUNT_GROUNDS[g], MONSTERS, monstersOn, DANGER_GROUNDS[g].monsters, DANGER_GROUNDS[g].formulaStep);
/** Which way every ground leans, read off who lives there and which grounds are open. */
export const LEANS = Object.freeze(leansOf(DANGER_GROUNDS, HUNT_INDEX, OPEN_HUNTS.map((h) => h.id), MONSTERS));
const OPEN_IDS = OPEN_HUNTS.map((h) => h.id);
/** Where a ground's drop past its last Level is judged, off which grounds are open. */
export const pastOf = (g) => nextPast(g, DANGER_GROUNDS, HUNT_INDEX, OPEN_IDS);
/* A number Tyler ruled on, kept whatever the ground's plays solve. The Mill Cellar's gold (Tyler, 2026-12-26: "mill cellar doesn't matter it's just a
   tutorial"): the tutorial's slower Cellar solves to 150,980 and keeps what it paid before. Its Level XP too (Tyler, 2026-12-26: "Party of four fights
    first"): one walk of its five rooms takes a new party of four from Level 1 to the Sewer's Level 5, whatever its weapons. Coppercap Warrens' gold (Tyler,
    2026-12-27): the Goblin Digger's weaker blast lets a party stand deeper, so it solves to 4,080; a hunt held at Depth 25 earns what it did before, and a cut would be its loss.
    Cobalt Delvings' gold and Level XP (Tyler, 2026-12-27, on packs that rest about their rooms: "Yes, and leave gold and XP as they are"): a four with no tank kills slower there now.
    The Slake's gold (the same ruling): stronger Tempering and those packs together read 1.23 there, 1.10 before the packs. Real parties on Bold at Depth 25 net 2 to 8% more gold there than on v0.3.56.
    The Sewer's gold (Tyler, 2026-12-29, by card: "Keep the tougher early fights, even though new parties level about 10% slower there?" "Yes, keep them tough", after being told the gold too:
    514,000 gp for a new account's first night, 641,000 before): its monsters hit harder from Depth 5, so a four holds less deep. A kill pays what it did; raising it would hand the loss back. */
export const HELD = Object.freeze({ mill_cellar: Object.freeze({ coinPm: 131900, xpPm: 2000 }), coppercap_warrens: Object.freeze({ coinPm: 5160 }), cobalt_delvings: Object.freeze({ coinPm: 4700, xpPm: 850 }), the_slake: Object.freeze({ coinPm: 4330 }), millrace_sewer: Object.freeze({ coinPm: 7040 }) });
/** The most of the rule's gold a ruled ground that is hunted by the hour may pay as played: the Warrens' 1.24 in twelve hunts and the play's own band over it, The Slake's 1.23 and no more than its dice. */
export const HELD_MOST = Object.freeze({ coppercap_warrens: 1.45, the_slake: 1.25 });
/* What a played hour of a ruled ground gave of the rule's gold when Tyler ruled: it is judged round that instead of round 1, so a later loss still shows. */
export const RULED_HOUR = Object.freeze({ cobalt_delvings: 0.76, millrace_sewer: 0.72 });
/** What a played hour says against a ground: null inside the band, or where the gold is ruled with neither a ceiling (HELD_MOST) nor an hour of its own (RULED_HOUR). The Mill Cellar's
    is one two-minute walk in a hero's life, about 480 gp a hero, so an hour of it is no hunt anyone plays; its walk's whole purse is pinned instead (tests/hunt-core/drop-tables.mjs). */
export const strays = (g, gold, held = HELD, hours = RULED_HOUR) => {
  const ruled = held[g]?.coinPm !== undefined, most = ruled ? HELD_MOST[g] : undefined, aim = ruled ? hours[g] : 1;
  if (most !== undefined ? gold <= most && gold >= 1 - PLAY_BAND : aim === undefined || Math.abs(gold / aim - 1) <= PLAY_BAND) return null;
  return `${g} pays ${gold.toFixed(2)} of the gold every ground pays` + (ruled ? `, ${aim ?? 'up to ' + most} when its pay was ruled: measure it again and ask Tyler` : ': node tools/ground-rates.mjs --write');
};
/** One hour is one hunt, and a ground near its band's edge reads either side of it: one that strays is played again in full, and that reading is the verdict. */
async function playOnce(grounds, workers) {
  const w = workers ? { workers } : {}, got = await play(grounds, { seeds: 1, hours: 1, ...w }), again = grounds.filter((g) => strays(g, against(g, got[g]).gold));
  return again.length ? { ...got, ...(await play(again, w)) } : got;
}
const solved = (g, reading) => {
  const row = DANGER_GROUNDS[g], entrySteps = solveEntrySteps(reading.entry, row, PAY), fadeSteps = solveFadeSteps(reading.past ?? [], row, PAY, RATE_RULE, FADE_MOST[g]);
  return { ...solveRates(reading, row, wage(row.refLevel), PAY.refKillsHead, LEANS[g]), ...HELD[g], ...(entrySteps === null ? {} : { entrySteps }), ...(fadeSteps === null ? {} : { fadeSteps }) };
};
/** A ground whose first Levels are played too: any with Levels under its reference. */
export const hasEntry = (g) => !isStart(DANGER_GROUNDS[g]) && DANGER_GROUNDS[g].entryLevel < DANGER_GROUNDS[g].refLevel;
const against = (g, reading) => againstRule(reading, DANGER_GROUNDS[g], wage(DANGER_GROUNDS[g].refLevel), LEANS[g]);
const round = (x, d = 0) => Math.round(x * 10 ** d) / 10 ** d;

/** What is wrong with the numbers as they stand: each ground's against its kept reading (tests/ground-rates.mjs plants the faults). */
export function problems({ grounds = DANGER_GROUNDS, rates = GROUND_RATES, kept = readings(), print = printOf, solve = solved, past = pastOf } = {}) {
  const out = [];
  for (const g of Object.keys(grounds)) {
    if (!kept[g] || !rates[g]) { out.push(`${g} was never measured: node tools/ground-rates.mjs --write --grounds ${g}`); continue; }
    if (hasEntry(g) && !kept[g].entry) { out.push(`${g} was never measured at its entry Level: node tools/ground-rates.mjs --write --grounds ${g}`); continue; }
    /* the grounds that follow are the ones its drop was solved against, at the same Levels */
    const follows = (list) => JSON.stringify(list.map((x) => x.level)), was = kept[g].past ?? [];
    if (follows(past(g)) !== follows(was) || !past(g).every((p, i) => p.next.includes(was[i].next))) { out.push(`${g}'s drop was not solved against the grounds that follow it now: node tools/ground-rates.mjs --past`); continue; }
    if (OPEN_IDS.includes(g) && !isStart(grounds[g]) && !Number.isInteger(grounds[g].topLevel)) out.push(`${g} is open and has no last Level (danger.js topLevel): its pay would never fall`);
    const want = solve(g, kept[g]), have = rates[g];
    for (const k of new Set([...Object.keys(want), ...Object.keys(have)])) if (want[k] !== have[k]) out.push(`${g} ${k} is ${have[k]} and its played hunts give ${want[k]}: a typed number, or --solve is owed`);
    if (kept[g].print !== print(g)) out.push(`${g}'s monsters changed since it was measured: node tools/ground-rates.mjs --write --grounds ${g}`);
  }
  for (const g of new Set([...Object.keys(kept), ...Object.keys(rates)])) if (!grounds[g]) out.push(`${g} is no ground on the scale`);
  return out;
}

/* the entry Level's gold a head an hour over its wage, of the reference Level's over its own */
const entryOfRef = (g, got) => {
  const row = DANGER_GROUNDS[g], sum = (tail) => RATE_RULE.parties.reduce((a, s) => a + got[g + ':' + s[0] + tail].incomeHeadH, 0);
  return (sum(':entry') / wage(row.entryLevel)) / (sum('') / wage(row.refLevel));
};

/**
 * What staying pays the four past ground `g`'s last Level and what the best ground that follows pays it, as the Hunts list tells it: [{ level, stay, best, next }],
 * one a Level. `best` is on monsters of `g`'s own Health (tougherPm), so more Health on the later grounds never makes this one drop faster. `stay` is bare of the ground's own steps, so a table played on other steps gives the same answer.
 */
export function pastReading(g, pay = payPm) {
  const told = (id, level) => { const e = pay(id, { level, size: 4, role: null, own: 0, open: PAST_HOLD }); return (e.xp + e.net) / 2; }, row = DANGER_GROUNDS[g];
  return pastOf(g).map(({ level, next }) => {
    const pays = next.map((n) => [(told(n, level) * 1000) / tougherPm(g, n, DANGER_GROUNDS, lateHealthPm), n]).sort((a, b) => b[0] - a[0]);
    return { level, stay: Math.round(barePast(told(g, level), row.fadeSteps, level, row, PAY)), best: Math.trunc(pays[0][0]), next: pays[0][1] };
  });
}

/** Play `grounds` with the rule's parties and read each one: { ground: reading }. Every hunt goes to Depth 20 (`limit`), where the rule and its readings were solved: since the one Depth rule
    (Tyler, 2026-12-29) a hunt starts with a limit of 25, and its five more Depths pay on top on every ground. */
export async function play(grounds, { seeds = RATE_RULE.seeds, hours = RATE_RULE.hours, limit = DEPTHS, workers = Math.max(1, cpus().length) } = {}) {
  const { playCells, tableRate } = await import('./balance-program/redesign/held-four.mjs');
  const cells = grounds.flatMap((g) => RATE_RULE.parties.map((styles) => ({ id: g + ':' + styles[0], ground: g, L: DANGER_GROUNDS[g].refLevel, styles, risk: 'steady', limit, hours, seeds, holdLevel: true, personalLoot: true })));
  for (const g of grounds) if (hasEntry(g)) for (const styles of RATE_RULE.parties) cells.push({ id: g + ':' + styles[0] + ':entry', ground: g, L: DANGER_GROUNDS[g].entryLevel, styles, risk: 'steady', limit, hours, seeds, holdLevel: true, personalLoot: true });
  const got = await playCells(ROOT, cells, { workers }), out = {};
  for (const g of grounds) {
    const L = DANGER_GROUNDS[g].refLevel, table = await tableRate(ROOT, L), each = RATE_RULE.parties.map((s) => got[g + ':' + s[0]]);
    const mean = (f) => each.reduce((a, x) => a + f(x), 0) / each.length;
    out[g] = { xp: round(mean((x) => x.xpHeadH) / table, 4), coinH: Math.round(mean((x) => x.coinHeadH)), lootH: Math.round(mean((x) => x.incomeHeadH - x.coinHeadH)),
      played: { refKillsHead: DANGER_GROUNDS[g].refKillsHead ?? PAY.refKillsHead, coinPm: DANGER_GROUNDS[g].coinPm ?? PAY.coinPm,
        ...(DANGER_GROUNDS[g].xpPm ? { xpPm: DANGER_GROUNDS[g].xpPm } : {}), ...(lateHealthPm(L) > 1000 ? { healthPm: lateHealthPm(L) } : {}) },
      killsHead: Math.round(mean((x) => x.killsH / 4)), deaths: each.reduce((a, x) => a + x.deaths, 0), byParty: Object.fromEntries(RATE_RULE.parties.map((s, i) => [s[0], { xp: round(each[i].xpHeadH / table, 3), goldH: Math.round(each[i].incomeHeadH) }])),
      ...(hasEntry(g) ? { entry: round(bareEntry(entryOfRef(g, got), DANGER_GROUNDS[g], PAY), 3) } : {}), print: printOf(g) };
  }
  return out;
}

const dataFile = (rates) => readFileSync(DATA, 'utf8').replace(/(export const GROUND_RATES = Object\.freeze\(\{\n)[\s\S]*?(\n\}\);)/, (_, a, z) => a
  + Object.entries(rates).map(([g, r]) => `  ${g}: Object.freeze({ refKillsHead: ${r.refKillsHead}, coinPm: ${r.coinPm}${r.xpPm ? `, xpPm: ${r.xpPm}` : ''}${r.entrySteps ? `, entrySteps: ${r.entrySteps}` : ''}${r.fadeSteps ? `, fadeSteps: ${r.fadeSteps}` : ''} }),`).join('\n') + z);
function write(kept) {
  const all = Object.keys(DANGER_GROUNDS).filter((g) => kept[g]);
  writeFileSync(READINGS, JSON.stringify({ _why: 'What two parties made on each ground, and the numbers they were paid by while they played (tools/ground-rates.mjs --write). Never edited by hand.', rule: RATE_RULE,
    grounds: Object.fromEntries(all.map((g) => [g, kept[g]])) }, null, 1)
    .replace(/\{\s+("level": \d+,)\s+("stay": \d+,)\s+("best": \d+,)\s+("next": "\w+")\s+\}/g, '{ $1 $2 $3 $4 }') + '\n');
  writeFileSync(DATA, dataFile(Object.fromEntries(all.map((g) => [g, solved(g, kept[g])]))));
  /* a fresh process: a drop chance is derived from the kill rate just written */
  execFileSync(process.execPath, [join(ROOT, 'tools', 'gen-drop-hours.mjs'), '--write'], { cwd: ROOT, stdio: 'inherit' });
}

async function main() {
  const argv = process.argv.slice(2), has = (k) => argv.includes('--' + k), arg = (k) => (has(k) ? argv[argv.indexOf('--' + k) + 1] : null);
  const only = arg('grounds') ? arg('grounds').split(',') : Object.keys(DANGER_GROUNDS), workers = arg('workers') ? Number(arg('workers')) : undefined;
  const lost = only.filter((g) => !DANGER_GROUNDS[g]);
  if (lost.length) { console.error('ground-rates: no such ground: ' + lost.join(', ')); process.exit(2); }
  const line = (g, r) => { const a = against(g, r); return `${g.padEnd(22)} gold ${a.gold.toFixed(2)}  xp ${a.xp.toFixed(2)}  of the rule`; };
  if (has('solve')) { write(readings()); console.log('ground-rates: written from the kept readings'); return; }
  if (has('past')) {
    const kept = readings();
    for (const g of only) {
      const { past: old = [], print, ...rest } = kept[g], past = pastReading(g), row = DANGER_GROUNDS[g], was = row.fadeSteps;
      /* what the best next ground pays of staying as the list tells it now: inside the band over the step up nothing moves (a number in its band is done) */
      const least = Math.min(RATE_RULE.fadeLeast, FADE_MOST[g] ?? Infinity), up = Math.min(...past.map((x) => x.best / barePast(x.stay, 2 * PAY.levelSteps - was, x.level, row, PAY)));
      if (JSON.stringify(old.map((x) => [x.level, x.next])) === JSON.stringify(past.map((x) => [x.level, x.next])) && up >= RATE_RULE.stepUp && was >= least && was <= (FADE_MOST[g] ?? was) && (was === least || up <= RATE_RULE.stepUp * (1 + RATE_RULE.goldBand))) continue;
      kept[g] = { ...rest, ...(past.length ? { past } : {}), print };
      const now = solved(g, kept[g]).fadeSteps;
      if (now !== was) console.log(`${g.padEnd(22)} ${was} -> ${now} steps a Level past ${DANGER_GROUNDS[g].topLevel}`);
    }
    write(kept);
    console.log('ground-rates: owed where the steps moved: ground-pay.mjs --measure <out> --past --grounds <those>, then --write <out> --past');
    return;
  }
  if (has('write')) {
    let kept = {}; try { kept = readings(); } catch { /* the first run has none */ }
    const got = await play(only, { ...(workers ? { workers } : {}) }), moved = [];
    if (arg('json')) writeFileSync(arg('json'), JSON.stringify(got, null, 1) + '\n');
    for (const g of only) {
      const a = against(g, got[g]);
      const out = has('all') || !kept[g] || Math.abs(a.gold - 1) > RATE_RULE.goldBand || Math.abs(a.xp - 1) > RATE_RULE.xpBand;
      if (out) { const past = kept[g] && kept[g].past; kept[g] = { ...got[g], ...(past ? { past } : {}) }; moved.push(g); } else {
        const far = hasEntry(g) && !(Math.abs(got[g].entry / kept[g].entry - 1) <= RATE_RULE.goldBand);
        kept[g] = { ...kept[g], ...(far ? { entry: got[g].entry } : {}), print: got[g].print };
      }
      console.log(line(g, got[g]) + (hasEntry(g) ? `  entry ${got[g].entry.toFixed(2)} of it` : '') + (out ? `  -> kills ${solved(g, got[g]).refKillsHead}, coin ${solved(g, got[g]).coinPm} (was ${got[g].played.refKillsHead}, ${got[g].played.coinPm})` : ''));
    }
    write(kept);
    console.log(`ground-rates: ${moved.length} of ${only.length} solved again. Owed when any moved: the whole-catalogue files and the pay rows (tools/balance-program/redesign/ground-pay.mjs)`);
    return;
  }
  if (has('stands')) {
    const kept = readings(), moved = only.filter((g) => kept[g] && kept[g].print !== printOf(g)), off = [];
    const got = moved.length ? await playOnce(moved, workers) : {};
    if (arg('json')) writeFileSync(arg('json'), JSON.stringify(got, null, 1) + '\n');
    for (const g of moved) {
      const stray = strays(g, against(g, got[g]).gold);
      console.log('  ' + line(g, got[g]) + (stray ? '' : '  stands'));
      if (stray) off.push(stray); else kept[g] = { ...kept[g], print: printOf(g) };
    }
    write(kept);
    for (const p of off) console.log('  ✗ ' + p);
    console.log(`ground-rates: ${moved.length - off.length} of ${moved.length} moved grounds pay what they did`);
    process.exit(off.length ? 1 : 0);
  }
  const red = problems().filter((p) => only.some((g) => p.startsWith(g)));
  if (has('play') && !red.length) {
    const [k, n] = (arg('shard') || '1/1').split('/').map(Number), mine = only.filter((_, i) => i % n === k - 1);
    if (!(k >= 1 && k <= n) || !mine.length) { console.error('ground-rates: --shard ' + arg('shard') + ' holds no ground'); process.exit(2); }
    const got = await playOnce(mine, workers);
    if (arg('json')) writeFileSync(arg('json'), JSON.stringify(got, null, 1) + '\n');
    for (const g of mine) {
      let a = against(g, got[g]);
      console.log('  ' + line(g, got[g]));
      /* one hour a party can be an unlucky one: a ground it puts out of the band is played for the rule's own hours, and those are judged by the same band */
      if (strays(g, a.gold)) { const long = (await play([g], workers ? { workers } : {}))[g]; a = against(g, long); console.log('  ' + line(g, long) + ', over the rule\'s own hours'); }
      const off = strays(g, a.gold);
      if (off) red.push(off);
    }
  }
  for (const p of red) console.log('  ✗ ' + p);
  console.log(red.length ? `ground-rates: ${red.length} problem(s)` : 'ground-rates: green, every ground pays by the one rule');
  process.exit(red.length ? 1 : 0);
}
if (isMain(import.meta.url)) await main();
