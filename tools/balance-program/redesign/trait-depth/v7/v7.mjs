#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/trait-depth/v7/v7.mjs — V7, THE TRAIT DOMINANCE READER (designer, lane/traits-live, 2026-12-05;
// 12-targets.md 8.1 "the dominance-check plan" steps 2 to 4, 04-math-strategy.md section 10 guard 4, 20-v030-the-roads.md section 5 gate 6).
//
//   node tools/balance-program/redesign/trait-depth/v7/v7.mjs [--json <file>] [--partial] [--risk bold] [--what-if id=x,id=y]
//     --partial   read the cells run.sh has played so far (a four with no census on a ground is left out; the header counts the cells)
//     --risk      the Bold cells (run.sh RISK=bold), Steady by default
//     --what-if   a Trait's measured hold share scaled by x everywhere: a narrower `when`, read before it is built (8.12's File Breaker)
// The recorded reading (2026-12-05, 12-targets 8.12): v7.txt and v7.json, 52 cells (the tank's and the mixed four on all five grounds,
// the axes' four on Muster Barrows, Hask's Ford and the Slake).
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
export const FOURS = Object.freeze([['tank', ['tank', 'bow', 'mage', 'healer']], ['mixed', ['hammer', 'bow', 'mage', 'healer']], ['axes', ['axes', 'bow', 'mage', 'healer']]]);
/* --risk bold: the same cells on Bold (run.sh RISK=bold; its reports end -bold), where the hurt Traits' conditions are met */
const RISK = arg('risk', 'steady'), SUF = RISK === 'steady' ? '' : '-' + RISK;
const WHAT_IF = (arg('what-if') || '').split(',').filter(Boolean).map((s) => { const [id, x] = s.split('='); return [id, Number(x)]; });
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
  const files = [0, 1, 2].map((k) => join(HERE, `${short}-${four}${SUF}-census${k}.json`));
  const miss = files.filter((f) => !existsSync(f));
  if (miss.length && argv.includes('--partial')) continue;
  if (miss.length) { console.error('v7: no census report ' + miss.join(', ') + ' (bash run.sh census; --partial reads the cells played so far)'); process.exit(2); }
  const rates = styles.map(() => ({})), taken = styles.map(() => []);
  for (const f of files) {
    const r = JSON.parse(readFileSync(f, 'utf8'));
    for (const c of Object.values(r.cells)) {
      (c.traits || []).forEach((t, i) => { for (const [id, sh] of Object.entries(t.share || {})) rates[i][id] = sh; });
      (c.takenShare || []).forEach((t, i) => { if (Number.isFinite(t.mean)) taken[i].push(t.mean); });
    }
  }
  /* --what-if id=x,id=y: a Trait's measured hold share scaled by x everywhere (a narrower `when`, read before it is built and measured) */
  for (const [id, x] of WHAT_IF) for (const r of rates) if (Number.isFinite(r[id])) r[id] *= x;
  const b = buildCell(D, K, { L, gear: 'mid', styles, tier: 'normal', ground });
  const rooms = b.plans.map((p) => TK.traitRoomOf(p.kit, K.ITEMS));
  const seats = b.plans.map((p) => K.STYLES[p.style].role);
  cells.push({ ground, four, styles, seats, rooms, rates, taken: taken.map((v) => (v.length ? v.reduce((a, x) => a + x, 0) / v.length : 0)) });
}
const N = cells.length * 4;

/* ── one pool: every cell's best kit, what each Trait is worth there, the counts ── */
function readPool(pool, perPiece) {
  const inKit = {}, onTop = {}, rows = [], pairs = {}, rivalWin = {}, rivalMet = {}, topBy = {};
  for (const c of cells) {
    const kits = TK.theoryKits(c.seats, c.rooms, c.rates, c.taken, { pool, perPiece });
    const ex = TK.expectedSteps(c.seats, c.rates, c.taken);
    /* IN ITS OWN SLOT: where a seat can wear two or more of the pool's Traits of one slot, which one is worth most (1 step or more) */
    c.seats.forEach((_, i) => {
      const bySlot = {};
      for (const id of pool) if ((c.rooms[i][TRAITS[id].slot] || 0) > 0) (bySlot[TRAITS[id].slot] || (bySlot[TRAITS[id].slot] = [])).push({ id, steps: ex(i, id) });
      for (const list of Object.values(bySlot)) {
        if (list.length < 2) continue;
        list.sort((a, b) => b.steps - a.steps);
        if (list[0].steps < WORTH) continue;
        for (const x of list) rivalMet[x.id] = (rivalMet[x.id] || 0) + 1;
        rivalWin[list[0].id] = (rivalWin[list[0].id] || 0) + 1;
      }
    });
    kits.forEach((kit, i) => {
      const worth = kit.map((w) => ({ id: w.id, steps: ex(i, w.id) })).filter((w) => w.steps >= WORTH).sort((a, b) => b.steps - a.steps);
      for (const w of worth) inKit[w.id] = (inKit[w.id] || 0) + 1;
      if (worth.length) { onTop[worth[0].id] = (onTop[worth[0].id] || 0) + 1; const s = c.styles[i]; (topBy[worth[0].id] || (topBy[worth[0].id] = {}))[s] = ((topBy[worth[0].id] || {})[s] || 0) + 1; }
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
  return { inKit, onTop, rows, pairs, rivalWin, rivalMet, topBy };
}

/* ALWAYS ON (12-targets 8.4's standard: a `when` that is the company's resting state is an always-on number and is narrowed; one that holds
   on a fifth to a half of its events is a real condition): each Trait's hold share of its own channel's events, over every cell seat that
   wore it in the census */
function holds(ids) {
  const out = {};
  for (const id of ids) {
    const v = cells.flatMap((c) => c.rates.map((r) => r[id]).filter((x) => Number.isFinite(x))).sort((a, b) => a - b);
    if (v.length) out[id] = { n: v.length, median: v[Math.floor(v.length / 2)], max: v[v.length - 1], over: v.filter((x) => x > 0.5).length };
  }
  return out;
}

/* THE KIT'S MEASURED GAIN (run.sh `open`): the held step of the best v0.3.0 Rare kit at rank III against the plain four, the same dice */
function gains() {
  const out = [];
  for (const [ground, , short] of GROUNDS) for (const [four] of FOURS) {
    const f = (k) => join(HERE, `${short}-${four}${SUF}-${k}.json`);
    if (!existsSync(f('plain')) || !existsSync(f('open'))) continue;
    const p = JSON.parse(readFileSync(f('plain'), 'utf8')).cells['base:steady'], o = JSON.parse(readFileSync(f('open'), 'utf8')).cells['base:steady'];
    const d = o.held.perSeed.map((x, i) => x - p.held.perSeed[i]);
    const m = d.reduce((a, x) => a + x, 0) / d.length, sd = Math.sqrt(d.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, d.length - 1));
    out.push({ ground, four, plain: p.held.mean, open: o.held.mean, delta: Math.round(m * 10) / 10, se: Math.round((sd / Math.sqrt(d.length)) * 10) / 10, depth: [p.abs && p.abs.depth, o.abs && o.abs.depth], kits: o.traitsBySeat });
  }
  return out;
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
    /* the best case is its best ground among the five (its own home where that is the best); a home not measured reads the best measured */
    const best = Math.max(...vals);
    const avg = vals.reduce((a, x) => a + x, 0) / vals.length;
    out[id] = { seat: t.best.seat, best: Object.keys(per).find((g) => per[g] === best), home: t.best.ground, bestSteps: best, avg, sharePm: best > 0 ? Math.round((1000 * avg) / best) : null, per };
  }
  return out;
}

const pct = (n) => ((100 * n) / N).toFixed(0) + '%';
const report = { cells: N, grounds: GROUNDS.map((g) => g[0]), fours: Object.fromEntries(FOURS), open: OPEN.byGround, pools: {} };
const lines = [];
const say = (s = '') => { lines.push(s); console.log(s); };
say(`V7 on ${GROUNDS.length} grounds x ${FOURS.length} fours x 4 seats = ${N} cells (the reference company, ${RISK}; hold shares MEASURED by run.sh's census, expected steps COMPUTED)`);
say(`lines: in a best kit (>= ${WORTH} expected step) at most ${GEAR_STEPS.dominanceMaxPm / 10}% of cells (12-targets 8.1 step 3); on top at most ${TOP_MAX_PM / 10}% (20 section 5 gate 6)`);
for (const [name, pool, per] of [['v030', OPEN.ids, 1], ['all40', Object.keys(TRAITS), 1], ['pairs', Object.keys(TRAITS), 2]]) {
  const r = readPool(pool, per);
  const ids = [...pool].sort((a, b) => (r.inKit[b] || 0) - (r.inKit[a] || 0) || (r.onTop[b] || 0) - (r.onTop[a] || 0) || TRAITS[a].n - TRAITS[b].n);
  const overKit = ids.filter((id) => (r.inKit[id] || 0) * 1000 > GEAR_STEPS.dominanceMaxPm * N);
  const overTop = ids.filter((id) => (r.onTop[id] || 0) * 1000 > TOP_MAX_PM * N);
  const never = ids.filter((id) => !r.inKit[id]);
  const pairsOver = Object.entries(r.pairs).filter(([, n]) => n * 1000 > GEAR_STEPS.dominanceMaxPm * N).map(([p]) => p).sort();
  /* a slot with one Trait of the pool has no rival: its Trait is in every kit that wears the slot, which is the pool's question (8.4) */
  const alone = ids.filter((id) => pool.filter((x) => TRAITS[x].slot === TRAITS[id].slot).length === 1);
  report.pools[name] = { pool: pool.length, perPiece: per, inKit: r.inKit, onTop: r.onTop, overKit, overTop, never, alone, rivalWin: r.rivalWin, rivalMet: r.rivalMet, topBy: r.topBy, rows: r.rows, ...(per === 2 ? { pairs: r.pairs, pairsOver } : {}) };
  say();
  say(`── ${name}: ${pool.length} Traits, ${per} a piece ──`);
  say('  Trait                  slot      seat       in kit       on top    beats its slot\'s rivals (cells it met one)');
  for (const id of ids) say('  ' + id.padEnd(22) + ' ' + TRAITS[id].slot.padEnd(9) + ' ' + TRAITS[id].best.seat.padEnd(10) + ' ' + String(r.inKit[id] || 0).padStart(2) + ' ' + pct(r.inKit[id] || 0).padStart(4) + '      ' + String(r.onTop[id] || 0).padStart(2) + ' ' + pct(r.onTop[id] || 0).padStart(4)
    + '    ' + (alone.includes(id) ? 'alone in its slot' : (r.rivalWin[id] || 0) + ' of ' + (r.rivalMet[id] || 0))
    + (r.topBy[id] ? '    on top for ' + Object.entries(r.topBy[id]).map(([s, n]) => s + ' ' + n).join(', ') : ''));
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
  const dead = !(a.bestSteps >= WORTH);
  say('  ' + id.padEnd(22) + ' ' + a.seat.padEnd(10) + ' best ' + String(a.best).padEnd(15) + ' ' + a.bestSteps.toFixed(2).padStart(5) + '  avg ' + a.avg.toFixed(2).padStart(5) + '  share ' + (a.sharePm === null ? 'n/a' : (a.sharePm / 10).toFixed(0) + '%')
    + (dead ? '  under a step even at its best' : a.sharePm > GEAR_STEPS.traitAverageSharePm ? '  OVER' : ''));
}
const hd = holds(OPEN.ids);
report.holds = hd;
say();
say('── always on? each v0.3.0 Trait\'s hold share of its channel over every cell seat that wore it (8.4: over half is a resting state) ──');
for (const [id, h] of Object.entries(hd).sort((x, y) => y[1].median - x[1].median)) {
  say('  ' + id.padEnd(22) + ' median ' + (100 * h.median).toFixed(0).padStart(3) + '%  max ' + (100 * h.max).toFixed(0).padStart(3) + '%  over half on ' + h.over + ' of ' + h.n + (h.median > 0.5 ? '  ALWAYS ON' : ''));
}
const gn = gains();
report.gains = gn;
say();
say('── the best v0.3.0 Rare kit at rank III, played (run.sh open): held step against the plain four, paired seeds ──');
for (const g of gn) say('  ' + (g.ground + ' ' + g.four).padEnd(22) + ' plain ' + g.plain + '  kit ' + g.open + '  ' + (g.delta >= 0 ? '+' : '') + g.delta + ' (se ' + g.se + ')  depth ' + g.depth.join(' -> '));
say();
say('── the v0.3.0 kits by cell (Traits worth a step, expected steps) ──');
for (const row of report.pools.v030.rows) say('  ' + (row.ground + ' ' + row.four).padEnd(22) + ' ' + row.style.padEnd(7) + ' ' + (row.kit.join(', ') || '-'));
const out = arg('json');
if (out) writeFileSync(out, JSON.stringify(report, null, 1) + '\n');
writeFileSync(join(HERE, 'v7' + SUF + '.txt'), lines.join('\n') + '\n');
