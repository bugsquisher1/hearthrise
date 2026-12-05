#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/trait-depth/v7/v7.mjs — V7, THE TRAIT DOMINANCE READER (designer, lane/traits-live, 2026-12-05;
// 12-targets.md 8.1 "the dominance-check plan" steps 2 to 4, 04-math-strategy.md section 10 guard 4, 20-v030-the-roads.md section 5 gate 6).
//
//   node tools/balance-program/redesign/trait-depth/v7/v7.mjs [--json <file>]
//
// Reads run.sh's census reports (each cell's seats: every Trait's hold share of its own channel's events, MEASURED, and each seat's share of
// the damage its four took) and places the best kit on each cell with the Lab's own theory (tools/balance-program/trait-kits.mjs theoryKits:
// greedy by expected steps, hold share x rank III's steps x what the channel is worth to the seat, a party-wide Trait once a party, each
// channel held under the gear slice's cap). A CELL is one seat of one four on one ground: 5 grounds x 2 fours x 4 seats = 40.
// Each Trait's EXPECTED STEPS on a seat (trait-kits.mjs expectedSteps) are COMPUTED from those MEASURED shares.
//
// THREE POOLS, each its own table:
//   v030    the Traits that roll in this tree (trait-kits.mjs openPool: 15 on the five open grounds), as Rares (one Trait a piece): the kits
//           a v0.3.0 hero can own. GATE 6 and the plan's step 3 are judged here
//   all40   the 40 as Rares: the plan's step 3 as written (every Trait, one a slot), for the record of the patches that open the rest
//   pairs   the 40 as Very Rares (two a piece): the plan's step 4, the pairs a piece holds in the best kit (a ring's four Traits paired
//           best with second best), read on the five open grounds only
// THE READINGS (on every pool):
//   in kit  a Trait in a cell's best kit worth 1 expected step or more (8.2's count). The plan's line: no Trait in more than
//           dominanceMaxPm (40%) of cells, and every Trait of the pool in at least one
//   on top  the cell's largest expected steps among its kit (worth 1 step or more). GATE 6: no Trait on top in more than 25% of cells
//   average step 2: a Trait's average expected steps for its own seat (`best.seat`) over the five grounds, against its best case there
//           (its own home where measured): at most half (traitAverageSharePm 500), else its `when` is narrowed (never its number)
// Exit 0 read (a verdict is printed, never an exit code) · 2 harness (a census report missing).
// ════════════════════════════════════════════════════════════════════════
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..', '..', '..', '..');
const argv = process.argv.slice(2);
const arg = (k, d = null) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

export const GROUNDS = Object.freeze([['muster_barrows', 60, 'muster'], ['hasks_ford', 52, 'ford'], ['the_slake', 57, 'slake'], ['pyre_field', 80, 'pyre'], ['krells_hold', 97, 'krell']]);
export const FOURS = Object.freeze([['tank', ['tank', 'bow', 'mage', 'healer']], ['mixed', ['hammer', 'bow', 'mage', 'healer']]]);
const WORTH = 1;            /* a Trait counts in a kit at 1 expected step or more (12-targets 8.2) */
const TOP_MAX_PM = 250;     /* gate 6: on top in at most 25% of cells */

const TK = await (await imp('tools/balance-program/trait-kits.mjs')).loadTraitKits(ROOT);
const { openPool } = await imp('tools/balance-program/trait-kits.mjs');
const { loadGridData, buildCell } = await imp('tools/balance-program/progression-grid.mjs');
const { loadKits } = await imp('tools/balance-program/grid-kit.mjs');
const D = await loadGridData(ROOT), K = await loadKits(ROOT);
const { TRAITS, GEAR_STEPS } = TK;
const OPEN = await openPool(ROOT);

/* ── the cells: each four's seats, rooms, and its census ── */
const cells = [];
for (const [ground, L, short] of GROUNDS) for (const [four, styles] of FOURS) {
  const files = [0, 1, 2].map((k) => join(HERE, `${short}-${four}-census${k}.json`));
  const miss = files.filter((f) => !existsSync(f));
  if (miss.length) { console.error('v7: no census report ' + miss.join(', ') + ' (bash run.sh census)'); process.exit(2); }
  const rates = styles.map(() => ({})), taken = styles.map(() => []);
  for (const f of files) {
    const r = JSON.parse(readFileSync(f, 'utf8'));
    for (const c of Object.values(r.cells)) {
      (c.traits || []).forEach((t, i) => { for (const [id, sh] of Object.entries(t.share || {})) rates[i][id] = sh; });
      (c.takenShare || []).forEach((t, i) => { if (Number.isFinite(t.mean)) taken[i].push(t.mean); });
    }
  }
  const b = buildCell(D, K, { L, gear: 'mid', styles, tier: 'normal', ground });
  const rooms = b.plans.map((p) => TK.traitRoomOf(p.kit, K.ITEMS));
  const seats = b.plans.map((p) => K.STYLES[p.style].role);
  cells.push({ ground, four, styles, seats, rooms, rates, taken: taken.map((v) => (v.length ? v.reduce((a, x) => a + x, 0) / v.length : 0)) });
}
const N = cells.length * 4;

/* ── one pool: every cell's best kit, what each Trait is worth there, the counts ── */
function readPool(pool, perPiece) {
  const inKit = {}, onTop = {}, rows = [], pairs = {};
  for (const c of cells) {
    const kits = TK.theoryKits(c.seats, c.rooms, c.rates, c.taken, { pool, perPiece });
    const ex = TK.expectedSteps(c.seats, c.rates, c.taken);
    kits.forEach((kit, i) => {
      const worth = kit.map((w) => ({ id: w.id, steps: ex(i, w.id) })).filter((w) => w.steps >= WORTH).sort((a, b) => b.steps - a.steps);
      for (const w of worth) inKit[w.id] = (inKit[w.id] || 0) + 1;
      if (worth.length) onTop[worth[0].id] = (onTop[worth[0].id] || 0) + 1;
      rows.push({ ground: c.ground, four: c.four, style: c.styles[i], seat: c.seats[i], kit: worth.map((w) => w.id + ' ' + w.steps.toFixed(1)) });
      if (perPiece === 2) {
        /* the pairs a piece holds: a one-piece slot's two Traits; a ring's best with second best, third with fourth */
        const bySlot = {};
        for (const w of kit) (bySlot[TRAITS[w.id].slot] || (bySlot[TRAITS[w.id].slot] = [])).push({ id: w.id, steps: ex(i, w.id) });
        for (const list of Object.values(bySlot)) {
          list.sort((a, b) => b.steps - a.steps);
          for (let k = 0; k + 1 < list.length; k += 2) {
            if (list[k + 1].steps < WORTH) continue;
            const tag = [list[k].id, list[k + 1].id].sort().join('+');
            pairs[tag] = (pairs[tag] || 0) + 1;
          }
        }
      }
    });
  }
  return { inKit, onTop, rows, pairs };
}

/* step 2: a Trait's average expected steps for its own seat over the five grounds, against its best case (its home, where measured) */
function averages(ids) {
  const out = {};
  for (const id of ids) {
    const t = TRAITS[id], byGround = {};
    for (const c of cells) c.seats.forEach((s, i) => {
      if (s !== t.best.seat) return;
      const v = TK.expectedSteps(c.seats, c.rates, c.taken)(i, id);
      (byGround[c.ground] || (byGround[c.ground] = [])).push(v);
    });
    const per = Object.fromEntries(Object.entries(byGround).map(([g, v]) => [g, v.reduce((a, x) => a + x, 0) / v.length]));
    const vals = Object.values(per);
    if (!vals.length) continue;
    const best = Object.prototype.hasOwnProperty.call(per, t.best.ground) ? per[t.best.ground] : Math.max(...vals);
    const avg = vals.reduce((a, x) => a + x, 0) / vals.length;
    out[id] = { seat: t.best.seat, best: t.best.ground, bestSteps: best, avg, sharePm: best > 0 ? Math.round((1000 * avg) / best) : null, per };
  }
  return out;
}

const pct = (n) => ((100 * n) / N).toFixed(0) + '%';
const report = { cells: N, grounds: GROUNDS.map((g) => g[0]), fours: Object.fromEntries(FOURS), open: OPEN.byGround, pools: {} };
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };
say(`V7 on ${GROUNDS.length} grounds x ${FOURS.length} fours x 4 seats = ${N} cells (the reference company, Steady; hold shares MEASURED by run.sh's census, expected steps COMPUTED)`);
say(`lines: in a best kit (>= ${WORTH} expected step) at most ${GEAR_STEPS.dominanceMaxPm / 10}% of cells (12-targets 8.1 step 3); on top at most ${TOP_MAX_PM / 10}% (20 section 5 gate 6)`);
for (const [name, pool, per] of [['v030', OPEN.ids, 1], ['all40', Object.keys(TRAITS), 1], ['pairs', Object.keys(TRAITS), 2]]) {
  const r = readPool(pool, per);
  const ids = [...pool].sort((a, b) => (r.inKit[b] || 0) - (r.inKit[a] || 0) || (r.onTop[b] || 0) - (r.onTop[a] || 0) || TRAITS[a].n - TRAITS[b].n);
  const overKit = ids.filter((id) => (r.inKit[id] || 0) * 1000 > GEAR_STEPS.dominanceMaxPm * N);
  const overTop = ids.filter((id) => (r.onTop[id] || 0) * 1000 > TOP_MAX_PM * N);
  const never = ids.filter((id) => !r.inKit[id]);
  const pairsOver = Object.entries(r.pairs).filter(([, n]) => n * 1000 > GEAR_STEPS.dominanceMaxPm * N).map(([p]) => p).sort();
  report.pools[name] = { pool: pool.length, perPiece: per, inKit: r.inKit, onTop: r.onTop, overKit, overTop, never, rows: r.rows, ...(per === 2 ? { pairs: r.pairs, pairsOver } : {}) };
  say();
  say(`── ${name}: ${pool.length} Traits, ${per} a piece ──`);
  say('  Trait                  slot      seat       in kit       on top');
  for (const id of ids) say('  ' + id.padEnd(22) + ' ' + TRAITS[id].slot.padEnd(9) + ' ' + TRAITS[id].best.seat.padEnd(10) + ' ' + String(r.inKit[id] || 0).padStart(2) + ' ' + pct(r.inKit[id] || 0).padStart(4) + '      ' + String(r.onTop[id] || 0).padStart(2) + ' ' + pct(r.onTop[id] || 0).padStart(4));
  say(`  over ${GEAR_STEPS.dominanceMaxPm / 10}% in kit: ${overKit.join(', ') || 'none'} · over ${TOP_MAX_PM / 10}% on top: ${overTop.join(', ') || 'none'} · in no kit: ${never.join(', ') || 'none'}`);
  if (per === 2) {
    const top = Object.entries(r.pairs).sort((a, b) => b[1] - a[1]).slice(0, 8);
    say('  pairs on one piece, most kits first: ' + (top.map(([p, n]) => p + ' ' + n + ' (' + pct(n) + ')').join(', ') || 'none'));
    say(`  pairs over ${GEAR_STEPS.dominanceMaxPm / 10}%: ${pairsOver.join(', ') || 'none'}`);
  }
}
const av = averages(OPEN.ids);
report.average = av;
say();
say('── step 2: average over the five grounds for the Trait\'s own seat, against its best case (at most half: traitAverageSharePm ' + GEAR_STEPS.traitAverageSharePm + ') ──');
for (const [id, a] of Object.entries(av).sort((x, y) => (y[1].sharePm || 0) - (x[1].sharePm || 0))) {
  say('  ' + id.padEnd(22) + ' ' + a.seat.padEnd(10) + ' best ' + a.best.padEnd(15) + ' ' + a.bestSteps.toFixed(2).padStart(5) + '  avg ' + a.avg.toFixed(2).padStart(5) + '  share ' + (a.sharePm === null ? 'n/a' : (a.sharePm / 10).toFixed(0) + '%') + (a.sharePm !== null && a.sharePm > GEAR_STEPS.traitAverageSharePm ? '  OVER' : ''));
}
say();
say('── the v0.3.0 kits by cell (Traits worth a step, expected steps) ──');
for (const row of report.pools.v030.rows) say('  ' + (row.ground + ' ' + row.four).padEnd(22) + ' ' + row.style.padEnd(7) + ' ' + (row.kit.join(', ') || '-'));
const out = arg('json');
if (out) writeFileSync(out, JSON.stringify(report, null, 1) + '\n');
writeFileSync(join(HERE, 'v7.txt'), lines.join('\n') + '\n');
