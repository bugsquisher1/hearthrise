#!/usr/bin/env node
// tools/balance-lab/parity.mjs — THE BALANCE LAB PLAYS THE GAME tools/balance-sim PLAYS, digit for digit.
//
//   node tools/balance-lab/parity.mjs            build the bundle into a temp folder, then the checks below (exit 1 on any red)
//   node tools/balance-lab/parity.mjs --mutate   every check's planted wrong twin must go red (the proof the checks bite)
//
//   seeds     the browser HMAC-SHA256 (shims/node-crypto.mjs) answers node:crypto's bytes for the edge seeder's labels
//   parity    a lone hero on Normal, a mixed four on the Glade's Dangerous (a pull of 5, four gear presets) and the Gold key's axes
//             alone on a Steady hunt (a Tower weapon's Trait, handed by both through tools/balance-sim/worn-traits.mjs), played by
//             dist/engine.js and by tools/balance-sim/cell.mjs on the same cell: the whole measured answer is equal
//             (every field cell.mjs reports; the lab's own extra reads aside)
//   split     the same cell played seed by seed (the worker pool's road) and merged equals it played whole
//   dials     today's dials move nothing; a harder dial moves the fight;
//             after every run the rows are put back (the next baseline is today's again)
//   protocol  the worker's own message handler (play, then summary) answers what runCell answers
//   v3resolved  Balance Lab v3: three of the matrix's live cells (a hammer at 110 with uniques and rungs, a PROJECTED Mage at 400, a four
//             at 30), resolved by cell.mjs resolveOnly and played by the v3 bundle, answer what the matrix's worker does
//   v3order   a v3 lab that already played a cell's ground as written plays the cell's monster what-if all the same, and the run
//             after it is the first again (each ground's own copy of a row, tools/lib/monster-copies.mjs)
//   v3knobs   a v3 lab created with knobs (one read at a blow, one the monster rows are written from) plays what the scratch copy plays
//   v3regen   the rows the v3 lab re-writes from the formula are the rows matrix-regen.mjs writes, field for field
//   v3metrics the page's live metrics (lab-v3.mjs liveMetrics) are the matrix's (matrix-metrics.mjs cellMetrics) on the same answer
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-9, step "Balance tools — the Lab plays the sim's game, training pays one fixed rate"):
//  BALANCE TOOLS THAT RAN NOWHERE (lane/a-guard-proofs-2, 2026-11-14). The Balance Lab (Tyler's simulator) must answer
//  tools/balance-sim's numbers digit for digit: it had been red since 2026-11-08 (cell.mjs gained `spellsIn` with the
//  area spells, lab-core.mjs did not) and nothing ran it. The training gate (lane/c-training-gear, Tyler 2026-11-14: one fixed rate
//  for every skill and Level, 2:1 with the item): every skill, place and point pays exactly 30,000 an hour and 60,000 with an item's
//  hours, on the real settle with the server's xp carry, and its proof. No database. Measured locally: parity 10 s + --mutate 9 s,
//  yard-table 24 s + --selftest 4 s. Call out's money line (lane/a-compare-lines, re-landed by lane/a-honesty-rescue; option B:
//  no XP or coin, a win drops his table and his call-only piece, nothing else): boss-call-table --selftest plants each payout, under 1 s.
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHmac } from 'node:crypto';
import { build } from './build.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const MUTATE = process.argv.includes('--mutate');

const out = mkdtempSync(join(tmpdir(), 'balance-lab-'));
let E, R, shim;
try {
  const b = build(out);
  E = await import(pathToFileURL(join(out, 'engine.js')).href);
  shim = await import(pathToFileURL(join(HERE, 'shims', 'node-crypto.mjs')).href);
  console.log('balance-lab parity: bundle v' + b.version + ', ' + b.modules + ' modules');
} finally {
  /* the module is loaded; the folder is scratch */
  rmSync(out, { recursive: true, force: true });
}
const { loadCellRunner } = await import(pathToFileURL(join(ROOT, 'tools/balance-sim/cell.mjs')).href);
R = await loadCellRunner(ROOT);
/* THE GAME'S SCALED HUNTS, read straight from src (pristine rows, the module's own functions) */
const GAME = {
  MONSTERS: (await import(pathToFileURL(join(ROOT, 'src/data/monsters.js')).href)).MONSTERS,
};
/* three grounds (a capped-danger ground, a party ground, a solo ground) at three leader Levels each, past the band's top, the last over the cap */
const SCALED_CASES = [['meadowbrook_thicket', [20, 35, 60]], ['millrace_sewer', [30, 41, 60]], ['mosslight_glade', [32, 45, 60]]];

/* every field cell.mjs reports (the lab's `lab` block is its own) */
const shape = (r) => JSON.stringify({ party: r.party, heroes: r.heroes.map((h) => { const { lab, ...rest } = h; return rest; }) });
const SOLO = { ground: 'meadowbrook_thicket', party: ['tank'], level: 10, hours: 0.25, seeds: 1 };
const FOUR = { ground: 'mosslight_glade', party: ['tank', 'healer', 'bow', 'mage'], level: 24, density: 5, windowMs: 120000,
  hours: 0.25, seeds: 2, gearBySeat: [{}, { tierOffset: -1, only: 'all' }, { starter: true }, { armourSlots: ['helmet', 'body'] }] };
/* A TOWER WEAPON'S TRAIT (lane/tower-trait-reads): the Gold key's axes at their wear Level, Steady (a Trait plays on a hunt with a stance), so a
   twin that measured the weapon without its Trait answers another hunt */
const TOWER = await (async () => {
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  const [{ CHEST_KEYS }, { ITEMS }, { DANGER_GROUNDS, DANGER }] = await Promise.all([imp('src/data/chests.js'), imp('src/data/items.js'), imp('src/data/danger.js')]);
  const axe = CHEST_KEYS.find((k) => k.id === 'gold').weapons.hatchets;
  return { ground: 'pyre_field', party: ['axes'], level: ITEMS[axe].reqLv, hours: 0.25, seeds: 1, gear: { also: { weapon: axe } },
    options: { risk: 'steady', danger: Math.max(0, DANGER_GROUNDS.pyre_field.refStep - DANGER.startMargin) } };
})();
const GLADE_MONSTERS = () => E.grounds().find((g) => g.id === 'mosslight_glade').monsters.map((m) => m.id);
/* the four played whole on today's rows, once (every check below compares against it) */
let fourWhole = null;
const four = () => fourWhole || (fourWhole = shape(E.runCell(FOUR)));

/* ── BALANCE LAB v3 (tools/balance-lab/v3): the matrix's own cells, resolved by cell.mjs and played by the v3 bundle, against the matrix's
   worker on the tree and on a scratch copy. The node side is played first (it is async); the checks below compare synchronously. ── */
const V3 = await (async () => {
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  const { bundleV3 } = await imp('tools/balance-lab/v3/build-v3.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'balance-lab-v3-'));
  let eng;
  try { const { writeFileSync } = await import('node:fs'); writeFileSync(join(dir, 'engine-v3.mjs'), bundleV3(ROOT).engine); eng = await import(pathToFileURL(join(dir, 'engine-v3.mjs')).href); }
  finally { rmSync(dir, { recursive: true, force: true }); }
  const PG = await imp('tools/balance-program/progression-grid.mjs'), { loadKits } = await imp('tools/balance-program/grid-kit.mjs');
  const MP = await imp('tools/balance-program/matrix-plan.mjs'), BM = await imp('tools/balance-program/balance-matrix.mjs');
  const MM = await imp('tools/balance-program/matrix-metrics.mjs'), SC = await imp('tools/balance-program/matrix-scratch.mjs');
  const D = await PG.loadGridData(ROOT), K = await loadKits(ROOT);
  const plan = MP.planMatrix(D, K, MP.RUNS.live);
  /* a hammer alone at the end of open content (uniques, rungs), a Mage alone at 400 (PROJECTED: placeholder rows and the projected line), a four at 30 */
  const keys = ['110|mid|1:h|normal', '400|mid|1:mage|normal', plan.cells.find((c) => c.L === 30 && c.party === 4).key];
  const meta = keys.map((k) => plan.cells.find((c) => c.key === k));
  const jobs = keys.map((k) => plan.jobs.find((j) => j.key === k));
  const resolved = await BM.playJobs(jobs.map((j) => ({ ...j, id: j.id + ':r', cell: { ...j.cell, resolveOnly: true } })), ROOT, 3);
  const plain = await BM.playJobs(jobs, ROOT, 3);
  /* one knob read at a blow, one the rows are written from (it reaches the PROJECTED Mage's placeholder rows) */
  const KNOBS = { playerAttack: 1.25, monsterHp: 1.2 };
  const s = await SC.plantScratch({ knobs: KNOBS });
  let patched, scratchMonsters;
  try {
    /* the copy plans its own cells, as --diff does (its formula's placeholder rows, its tier rows' pulls) */
    const pplan = MP.planMatrix(await BM.dataView(D, s.root), K, MP.RUNS.live);
    const pjobs = keys.map((k) => pplan.jobs.find((j) => j.key === k));
    const got = await BM.playJobs(pjobs, s.root, 3);
    /* a cell the copy did not play is said as itself, never as a missing answer further down */
    if (got.errors.length) throw new Error('balance-lab parity: the scratch copy did not play: ' + got.errors.map((e) => e.id + ' ' + e.error).join('; '));
    patched = pjobs.map((j) => got.results[j.id]);
    scratchMonsters = (await import(pathToFileURL(join(s.root, 'src/data/monsters.js')).href)).MONSTERS;
  } finally { s.done(); }
  const { projectedFloor } = await imp('tools/balance-program/grid-project.mjs');
  const cellOf = (i) => ({ key: keys[i], tier: meta[i].tier, projected: meta[i].stretch === 'PROJECTED' ? { floor: projectedFloor(meta[i].L) } : null,
    resolved: resolved.results[jobs[i].id + ':r'], whatIf: jobs[i].whatIf || null, hours: jobs[i].cell.hours, seedBase: 0 });
  const roster = Object.entries((await imp('src/data/balance-sheet.js')).GROUND_ROSTER).flatMap(([, r]) => Object.keys(r));
  /* the game's own door to a ground's rows (a ground with its own table plays copies of the catalogue's) */
  const { huntPlayOf } = await imp('src/core/hunt/play-rows.js'), { HUNT_GROUNDS, monstersOn } = await imp('src/data/hunt-grounds.js');
  const MONSTERS = (await imp('src/data/monsters.js')).MONSTERS;
  const ownTable = (g) => { const t = huntPlayOf(g).monsters; return !!t && t !== MONSTERS; };
  return { eng, D, MM, keys, meta, cellOf, plain: jobs.map((j) => plain.results[j.id]), patched, KNOBS, scratchMonsters, roster: [...new Set(roster)],
    MONSTERS, ownTable, monstersOn: (g) => monstersOn(HUNT_GROUNDS[g]),
    FORMULA_FIELDS: (await imp('tools/gen-ground-stats.mjs')).FORMULA_FIELDS };
})();

/* Each check answers null (green) or why it is red. A mutant is the same check with one planted fault. */
const CHECKS = {
  seeds(m) {
    const labels = ['hunt:00000000-0000-4000-8000-0000000c5f01:s:0', 'hunt:x:r:123456', '', 'z'.repeat(130)];
    for (const l of labels) {
      const key = 'hearthrise:hunt-swing:v1:' + (m ? '-1' : '-4611686018427387904');
      const a = Buffer.from(shim.createHmac('sha256', key).update(l, 'utf8').digest()).toString('hex');
      const b = createHmac('sha256', 'hearthrise:hunt-swing:v1:-4611686018427387904').update(l, 'utf8').digest('hex');
      if (a !== b) return 'the shim\'s HMAC differs from node:crypto on "' + l.slice(0, 40) + '"';
    }
    return null;
  },
  parity(m) {
    for (const cell of [SOLO, FOUR, TOWER]) {
      /* the mutant plays the lab with a monster dial the reference never saw */
      const restore = m ? E.applyDials({ monsters: { dmgPm: 1010 } }, { groundId: cell.ground, tier: 'normal', monsterIds: [] }) : () => {};
      let lab;
      try { lab = E.runCell(cell); } finally { restore(); }
      const ref = R.runCell(cell);
      if (shape(lab) !== shape(ref)) return cell.ground + ' ' + cell.party.join('+') + ': the lab and tools/balance-sim answer different numbers';
    }
    return null;
  },
  split(m) {
    const parts = [E.playCell(FOUR, [0]), E.playCell(FOUR, [1])];
    if (m) parts.pop();
    const joined = E.summarise(FOUR, E.mergeTotals(parts));
    return shape(joined) === four() ? null : 'seed by seed, merged, differs from the cell played whole';
  },
  dials(m) {
    const ids = GLADE_MONSTERS();
    const ref = four();
    const same = E.applyDials(E.defaultDials('mosslight_glade'), { groundId: 'mosslight_glade', tier: 'normal', monsterIds: ids });
    let a;
    try { a = shape(E.runCell(FOUR)); } finally { same(); }
    if (a !== ref) return 'today\'s dials moved the fight';
    const d = E.defaultDials('mosslight_glade');
    d.monsters.dmgPm = 1500;
    const hard = E.applyDials(d, { groundId: 'mosslight_glade', tier: 'normal', monsterIds: ids });
    let b;
    try {
      b = E.runCell(FOUR);
    } finally { if (!m) hard(); }
    const base = JSON.parse(ref);
    const taken = (r) => r.heroes.reduce((s, h) => s + h.takenPerH, 0);
    if (!(taken(b) > taken(base))) return 'monster damage at 150% did not raise the damage the four took';
    const after = shape(E.runCell(FOUR));
    if (m) hard();
    return after === ref ? null : 'a run after the dials is not today\'s game again (a row was not put back)';
  },
  protocol(m) {
    const page = { ground: FOUR.ground, heroes: FOUR.party.map((s, i) => ({ style: s, level: 24, gear: ['level', 'behind', 'starter', 'light'][i] })),
      density: 5, hours: 0.25, seeds: 2, windowMs: 120000 };
    const got = [];
    const post = (x) => got.push(x);
    E.handle({ type: 'play', id: 1, cell: page, seeds: [0], dials: null }, post);
    E.handle({ type: 'play', id: 2, cell: page, seeds: m ? [0] : [1], dials: null }, post);
    const parts = got.filter((x) => x.type === 'played').map((x) => x.totals);
    if (parts.length !== 2) return 'the handler did not answer two plays: ' + JSON.stringify(got.find((x) => x.type === 'error') || {}).slice(0, 300);
    E.handle({ type: 'summary', id: 3, cell: page, parts, ctx: { band: [16, 31], tier: 'normal' } }, post);
    const s = got.find((x) => x.type === 'summary');
    if (!s) return 'no summary: ' + JSON.stringify(got.find((x) => x.type === 'error') || {}).slice(0, 300);
    return shape(s.run) === four() ? null : 'the page\'s road (play, play, summary) differs from runCell';
  },
  /* v3: the matrix's cells resolved (cell.mjs resolveOnly) and played by the v3 bundle answer what the matrix's worker answers for the cell */
  v3resolved(m) {
    const lab = V3.eng.create({});
    for (let i = 0; i < V3.keys.length; i++) {
      const cell = V3.cellOf(i);
      /* the mutant drops the seats' Tempering rungs (or a bar slot where a seat has no rungs) */
      if (m) cell.resolved = cell.resolved.temper ? { ...cell.resolved, temper: null } : { ...cell.resolved, bar: cell.resolved.bar && cell.resolved.bar.map((b) => b.slice(1)) };
      if (shape(lab.playRun(cell)) !== shape(V3.plain[i])) return V3.keys[i] + ': the v3 bundle and the matrix\'s worker answer different numbers';
    }
    return null;
  },
  /* v3: a cell's monster what-if, played in a lab that already played the cell's ground as written. Since every open ground carries its
     sealed cache (1438) a ground plays its own copy of each row, built once, so a what-if written on the catalogue row alone reached no fight
     once the copy stood (tools/lib/monster-copies.mjs). The CONTROL refuses a ground that plays the catalogue itself (nothing there to miss); the mutant
     plays the cell with no what-if. */
  v3order(m) {
    const cell = V3.cellOf(0), g = cell.resolved.ground;
    if (!V3.ownTable(g)) return V3.keys[0] + ': ' + g + ' plays the catalogue itself, so this check reaches no ground\'s own rows (pick a cell on one that does)';
    const lab = V3.eng.create({});
    const plain = shape(lab.playRun(cell));
    const ids = [...V3.monstersOn(g)].filter((id) => V3.MONSTERS[id]);
    const harder = { ...cell, whatIf: { monsters: Object.fromEntries(ids.map((id) => [id, { hp: V3.MONSTERS[id].hp * 4, xp: V3.MONSTERS[id].xp * 4 }])) } };
    if (shape(lab.playRun(m ? cell : harder)) === plain) return V3.keys[0] + ': its monsters at 4x HP and XP on ' + g + ' played as written (the what-if reached no fight)';
    if (shape(lab.playRun(cell)) !== plain) return V3.keys[0] + ': the run after the what-if is not the first (a row was not put back)';
    return null;
  },
  /* v3: a knob the bundle is created with moves the fight exactly as the matrix's scratch copy with that knob written in (a formula knob too) */
  v3knobs(m) {
    const lab = V3.eng.create(m ? { ...V3.KNOBS, playerAttack: 1.2 } : V3.KNOBS);
    for (let i = 0; i < V3.keys.length; i++) {
      const got = shape(lab.playRun(V3.cellOf(i)));
      if (got === shape(V3.plain[i])) return V3.keys[i] + ': the knobs moved nothing';
      if (got !== shape(V3.patched[i])) return V3.keys[i] + ': the v3 bundle with ' + JSON.stringify(V3.KNOBS) + ' and the scratch copy disagree';
    }
    return null;
  },
  /* v3: the formula's rows re-written in the bundle are the rows matrix-regen.mjs writes into the scratch copy */
  v3regen(m) {
    if (JSON.stringify(V3.FORMULA_FIELDS) !== JSON.stringify(V3.eng.create({}).FORMULA_FIELDS)) return 'the v3 lab\'s formula fields are not gen-ground-stats.mjs\'s';
    const lab = V3.eng.create(m ? {} : V3.KNOBS);
    for (const id of V3.roster) for (const k of V3.FORMULA_FIELDS) {
      const a = JSON.stringify((lab.liveMonster(id) || {})[k]), b = JSON.stringify((V3.scratchMonsters[id] || {})[k]);
      if (a !== b) return id + '.' + k + ': the bundle re-wrote ' + a + ', the scratch copy holds ' + b;
    }
    return null;
  },
  /* v3: the page's live metrics are the matrix's (matrix-metrics.mjs cellMetrics on the same answer) */
  v3metrics(m) {
    const lab = V3.eng.create({});
    for (let i = 0; i < V3.keys.length; i++) {
      const run = V3.plain[i], meta = V3.meta[i];
      const want = V3.MM.cellMetrics(V3.D, meta, [V3.MM.slimSeed(run)], {});
      const got = lab.liveMetrics(run, meta.L + (m ? 1 : 0));
      for (const [id] of V3.MM.METRICS) {
        const a = want[id], b = got[id];
        const same = (a === null || a === undefined) ? (b === null || b === undefined) : Number.isFinite(b) && Math.abs(a - b) <= Math.max(0.006, Math.abs(a) * 0.0015);
        if (!same) return V3.keys[i] + ' ' + id + ': the page reads ' + b + ', the matrix ' + a;
      }
      const shares = want.seatsM.map((s) => s.takenShare), mine = got.seats.map(([, x]) => x);
      if (shares.some((x, j) => x !== null && Math.abs(x - mine[j]) > 0.001)) return V3.keys[i] + ': the seats\' damage shares differ';
    }
    return null;
  },
};

let red = 0;
for (const [name, check] of Object.entries(CHECKS)) {
  const t = Date.now();
  const why = check(MUTATE);
  const ms = Date.now() - t;
  if (MUTATE) {
    if (why) console.log('  ' + name + ': mutant caught (' + why + ') ' + ms + ' ms');
    else { red++; console.error('  ' + name + ': MUTANT SURVIVED: the check cannot go red'); }
  } else if (why) { red++; console.error('  ' + name + ': RED, ' + why); } else console.log('  ' + name + ': green (' + ms + ' ms)');
}
if (red) { console.error('balance-lab parity' + (MUTATE ? ' --mutate' : '') + ': RED (' + red + ')'); process.exit(1); }
console.log('balance-lab parity' + (MUTATE ? ' --mutate: every mutant caught' : ': green, the lab plays the game tools/balance-sim plays'));
