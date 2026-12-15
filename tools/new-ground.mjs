#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/new-ground.mjs — PUT A GROUND ON THE DANGER SCALE IN ONE COMMAND (lane/content-pipeline, 2026-11-22).
//
//   node tools/new-ground.mjs <ground> --entry L --top L [--mid L] [--styles a,b,c,d] [--seeds 4] [--hours 12] [--settle 4] [--hold-level] [--workers 6] [--write]
//   node tools/new-ground.mjs <ground> --ref a.json --top-report b.json --floor c.json [--write]     (read reports already run)
//
// THE BAND IS A FORMULA, THIS IS ITS MEASURING CHECK (lane/foundations-block, 2026-11-23; src/data/bands.js): a ground's band in absolute
// steps is a formula of its entry Level, top Level and tier (src/core/bands.js bandAbs), so it exists before any run. What this measures is
// the bridge: the own step where the formula's three companies hold (until monsters and blows are on the step, a ground's own step is not
// an absolute one), and it checks the cut: no Steady death, the bands ordered, 27 K-6's handover from the ground a tier under, the MID cell
// at the row's refLevel, and the reference company's sustain shares inside src/data/sustain.js's bands.
// docs/design/redesign/24-content-pipeline.md section 2. R10 cut three bands by hand: three v1-climb runs a ground (LOW kits at the
// entry Level, BIS at the top Level, MID at the middle), then the rounding and the cap read off by eye into src/data/danger.js. This
// runs the same three cells (tools/balance-program/redesign/v1-climb.mjs, the Steady band company, held from hour 4), cuts the band by
// the band rule (src/data/danger.js BAND_RULE: the floor where the fresh LOW four holds, lane/band-floor; tools/lib/danger-band.mjs),
// and prints the verdict:
//   OPEN     no Steady death in any cell and the band is ordered (the LOW four holds depth 1 by the rule)
//   REVIEW   ordered and deathless, but something reads off (a note says what)
//   STAGED   a Steady death (12-targets C-3): the band is cut, the ground waits for its monsters' fit
// --write  rewrites the band on the ground's EXISTING DANGER_GROUNDS row and pins it, with the print of the rows it was measured on,
//          in tests/danger-band-pins.json (tests/content-coherence.mjs CC-2 reds a band whose ground changed since). A ground with no
//          row yet gets the row printed to paste: its gear base (gearLevel), drop home (ladderTier or named) and Trait pool are the
//          designer's, never a tool's. Paste it and run again with --write.
// Reports land in tools/balance-program/redesign/grounds/<ground>-{floor,top,ref}.{json,txt}.
// THE COMPANY IS THE TANK FOUR (the designer, 2026-12-15; 12-targets 35): every cell plays src/data/danger.js BAND_RULE.company (tank, bow,
// mage, healer), the four the game teaches; cut on the hammer four every band stood 7 to 12 depths under it. --styles plays another four for a
// dry run (always four seats: every party is a four); --write refuses any four but the rule's, and the pin records the company it was cut on
// (tests/new-ground.mjs NG-11 holds every pin and its three reports to it).
// THE COIN IS READ ON THE CUT BAND, ON THE HOUR A PLAYER IS PAID (12-targets 34 and 35, EL-PAY): --write sets the band on the row, then plays a
// fourth cell on it: the same company at the row's refLevel, its MID kit (its own tier on a one-tier ground), Steady, from its held start
// (refStep - DANGER.startMargin), the Level held, personal loot (each hero's own drops of its own way), --coin-seeds 4 x --coin-hours 3. Its coin
// and loot at the store's price a head, over wage(refLevel), inside EL-PAY's 0.95 to 1.05 keeps the row's coinPm; outside it, the one multiple
// that puts the hour on the wage (tools/lib/danger-band.mjs coinLevelFrom). Its report is grounds/<ground>-coin.json, pinned as coinEvidence
// (NG-1 reads the coinPm back from it). The ref cell's coin (the party's one roll, the climb from step 0 in it) no longer sets the coin.
// THE CLIMB IS MEASURED FREE (lane/designer-bd9, 12-targets 8.10): on a ground with a row every cell plays a scratch copy whose climb
// stops only at DANGER.stepMax (tools/lib/danger-band.mjs topFreeCandidate, v1-climb --candidate; the row and its depth reading as they
// stand), so the top is the strong four's hold, never the cap the last cut set (a capped climb reads a few steps under its cap, and the
// top ratcheted down cut by cut). Its reports say so (`candidate: top-free`, tests/new-ground.mjs NG-9).
//
//   node tools/new-ground.mjs <ground> --open    THE DAY A STAGED GROUND OPENS (lane/v0312-grounds-design): writes the band numbers it moves on
//          open grounds (src/data/danger.js OPENING_MOVES[ground], tools/lib/danger-band.mjs applyOpening) onto their rows, then lists the
//          rest of the opening: its OPENING_MOVES entry deleted (tests/content-coherence.mjs CC-9 reds a move already made), the moved
//          grounds' drop chances re-derived, their pay re-measured, the catalogues regenerated and their pins re-pinned with the reason,
//          and every Trait whose movesTo is the ground given it as its source (src/data/traits.js).
// Exit 0 cut (any verdict) · 1 --write refused (no row) · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bandFromReports, packPrint, rewriteRow, anchorOf, topFreeCandidate, applyOpening, coinLevelFrom } from './lib/danger-band.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const arg = (k, d = null) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const G = argv[0] && !argv[0].startsWith('--') ? argv[0] : null;
const die = (m, code = 2) => { console.error('new-ground: ' + m); process.exit(code); };
if (!G) die('usage: node tools/new-ground.mjs <ground> --entry L --top L [--mid L] [--write]');

const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { DANGER_GROUNDS, DANGER, PAY, DEPTHS, BAND_RULE, OPENING_MOVES } = await imp('src/data/danger.js');
/* THE ABSOLUTE BAND (lane/foundations-block): the band is a formula of the row (src/core/bands.js bandAbs); the cells measure its bridge */
const { bandAbs, absPmOf, depthAt, insideOneTier } = await imp('src/core/bands.js');
const { GEAR_STEPS } = await imp('src/data/gear-steps.js');
const { SUSTAIN } = await imp('src/data/sustain.js');
const { HUNT_GROUNDS, monstersOn } = await imp('src/data/hunt-grounds.js');
const { MONSTERS } = await imp('src/data/monsters.js');
/* THE BAND'S COMPANY (12-targets 35): the rule's four unless --styles names another, which a --write refuses */
const { MAIN: STYLE_MAIN } = await imp('tools/balance-program/progression-grid.mjs');
const COMPANY = BAND_RULE.company;
const STYLES = arg('styles') ? arg('styles').split(',') : [...COMPANY];
if (STYLES.length !== 4 || STYLES.some((x) => !Object.prototype.hasOwnProperty.call(STYLE_MAIN, x))) die('--styles names a four, seat by seat, of ' + Object.keys(STYLE_MAIN).join(', ') + ' (every party is a four)');
const onRule = (st) => Array.isArray(st) && st.length === COMPANY.length && st.every((x, i) => x === COMPANY[i]);
if (argv.includes('--write') && !onRule(STYLES)) die('--write cuts a band on the band rule\'s company alone (src/data/danger.js BAND_RULE.company: ' + COMPANY.join(', ') + '), not ' + STYLES.join(', '), 1);
const ground = HUNT_GROUNDS[G];
if (!ground) die(G + ' is not a ground (src/data/hunt-grounds.js HUNT_GROUNDS): author its pack first (node tools/pack.mjs new ...)');

/* THE OPENING (--open): the moves this ground makes on open grounds the day it opens; every other run names them, since its handover
   (27 K-6) is measured against the open rows as they stand, not as they will be */
const MOVES = OPENING_MOVES[G] || null;
const movesText = (m) => Object.entries(m).map(([og, k]) => og + ' ' + Object.entries(k).map(([key, v]) => key + ' ' + DANGER_GROUNDS[og][key] + ' -> ' + v).join(', ')).join('; ');
if (argv.includes('--open')) {
  if (!MOVES) { console.log('new-ground: ' + G + ' moves nothing on open grounds when it opens (src/data/danger.js OPENING_MOVES)'); process.exit(0); }
  const file = join(ROOT, 'src', 'data', 'danger.js');
  const text = applyOpening(readFileSync(file, 'utf8'), DANGER_GROUNDS, MOVES);
  if (text == null) die('an OPENING_MOVES ground of ' + G + ' has no one-line DANGER_GROUNDS row, or a key is not a band field', 1);
  writeFileSync(file, text);
  console.log('new-ground: ' + G + ' opens: ' + movesText(MOVES) + ' (src/data/danger.js).\nThe rest of the opening: delete OPENING_MOVES.' + G
    + ' (CC-9), node tools/gen-drop-hours.mjs --write, re-measure the moved grounds\' pay (tools/balance-program/redesign/ground-pay.mjs),'
    + ' run every gen-* tool, re-pin each moved band in tests/danger-band-pins.json with its reason (CC-2, NG-1), and give every Trait whose'
    + ' movesTo is ' + G + ' it as its source (src/data/traits.js, CC-9).');
  process.exit(0);
}
if (MOVES) console.log('opening moves (src/data/danger.js OPENING_MOVES, applied by --open the day ' + G + ' opens): ' + movesText(MOVES));

const OUT = join(ROOT, 'tools', 'balance-program', 'redesign', 'grounds');
const OWN_TIER = insideOneTier(G);
const readJson = (p) => JSON.parse(readFileSync(resolve(p), 'utf8'));
let reports, levels;
if (arg('ref')) {
  if (!arg('top-report') || !arg('floor')) die('--ref needs --top-report and --floor (the floor is where the fresh LOW four holds, danger.js BAND_RULE)');
  reports = { ref: readJson(arg('ref')), top: readJson(arg('top-report')), floor: readJson(arg('floor')) };
  levels = { entry: reports.floor.levels[0], top: reports.top.levels[0], mid: reports.ref.levels[0] };
  /* reports already run carry the four they played (v1-climb.mjs report.styles): the three must agree, and a --write must be the rule's */
  const played = ['ref', 'top', 'floor'].map((c) => reports[c].styles);
  if (!played.every((st) => Array.isArray(st) && st.join(',') === played[0].join(','))) die('the three reports played different fours, or name none (v1-climb.mjs report.styles): ' + played.map((st) => (st || ['?']).join(',')).join(' / '));
  STYLES.splice(0, STYLES.length, ...played[0]);
  if (argv.includes('--write') && !onRule(STYLES)) die('--write cuts a band on the band rule\'s company alone (src/data/danger.js BAND_RULE.company: ' + COMPANY.join(', ') + '), these reports played ' + STYLES.join(', '), 1);
} else {
  const entry = Number(arg('entry')), top = Number(arg('top'));
  if (!(entry > 0 && top > entry)) die('--entry and --top are the ground\'s Level band (entry < top)');
  /* the MID cell is the reference company: at the row's refLevel (27 K-5), else the band's middle for a ground with no row yet */
  const mid = Number(arg('mid', DANGER_GROUNDS[G] && Number.isInteger(DANGER_GROUNDS[G].refLevel) ? DANGER_GROUNDS[G].refLevel : Math.round((entry + top) / 2)));
  levels = { entry, top, mid };
  mkdirSync(OUT, { recursive: true });
  const V1 = join(ROOT, 'tools', 'balance-program', 'redesign', 'v1-climb.mjs');
  /* THE CLIMB IS MEASURED FREE (lane/designer-bd9; tools/lib/danger-band.mjs topFreeCandidate): on a ground with a row, every cell plays a
     copy whose climb stops only at the scale's stepMax (the row untouched), so no cell measures the cap its last cut set */
  const FREE = DANGER_GROUNDS[G] ? topFreeCandidate(readFileSync(join(ROOT, 'src', 'core', 'hunt', 'danger.js'), 'utf8')) : null;
  if (DANGER_GROUNDS[G] && !FREE) die('src/core/hunt/danger.js stepOn no longer reads its cap on the line tools/lib/danger-band.mjs TOP_CAP_LINE names: the cells cannot be played free of the top');
  const FREE_DIR = FREE ? mkdtempSync(join(tmpdir(), 'hr-top-free-')) : null;
  const FREE_JSON = FREE ? join(FREE_DIR, FREE.id + '.json') : null;
  if (FREE) { writeFileSync(FREE_JSON, JSON.stringify(FREE)); process.on('exit', () => { rmSync(FREE_JSON, { force: true }); rmdirSync(FREE_DIR); }); }
  if (OWN_TIER) process.stderr.write('new-ground: ' + G + ' sits inside one gear tier: every cell wears its own tier (item Level ' + DANGER_GROUNDS[G].gearLevel + ' to ' + (DANGER_GROUNDS[G].gearLevel + GEAR_STEPS.tierSteps - 1) + ')\n');
  const run = (cell, L, gear) => {
    const json = join(OUT, G + '-' + cell + '.json');
    process.stderr.write('new-ground: ' + G + ' ' + cell + ' (' + gear + ' kits, Level ' + L + ')\n');
    /* --hold-level (lane/scale-early-grounds): each company stays at its Level all day (v1-climb.mjs --hold-level), for a ground whose
       Levels come faster than a measuring day (under about Level 20) or whose hunt ends at a Level (the Mill Cellar's at 5) */
    const txt = execFileSync(process.execPath, [V1, '--ground', G, '--level', String(L), '--gear', gear, '--styles', STYLES.join(','), '--seeds', arg('seeds', '4'), '--hours', arg('hours', '12'),
      '--settle', arg('settle', '4'), '--workers', arg('workers', '6'), '--only', 'base:steady', '--json', json, ...(argv.includes('--hold-level') ? ['--hold-level'] : []), ...(FREE ? ['--candidate', FREE_JSON] : []),
      /* A GROUND INSIDE ONE GEAR TIER (src/core/bands.js insideOneTier; 29-tuning-pass.md 7.5): every cell in the ground's own tier's kit */
      ...(OWN_TIER ? ['--max-il', String(DANGER_GROUNDS[G].gearLevel + GEAR_STEPS.tierSteps - 1)] : [])],
      { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 << 20 });
    writeFileSync(join(OUT, G + '-' + cell + '.txt'), txt);
    return readJson(json);
  };
  reports = { floor: run('floor', entry, 'low'), top: run('top', top, 'bis'), ref: run('ref', mid, 'mid') };
}

/* the scale grounds one tier under this one (27 K-6: the highest top must reach this floor; tests/bands.mjs BD-7), by the rows' gear base, the
   highest top read (a tier may hold two grounds: the Glade and Bellstone Cut on iron); a lower ground of base tier 0 is not judged (29 7.5: out of the starting kit the handover is Levels, lane/scale-grounds-2) */
const prevTops = DANGER_GROUNDS[G] ? Object.keys(DANGER_GROUNDS).filter((k) => DANGER_GROUNDS[k].gearLevel === DANGER_GROUNDS[G].gearLevel - GEAR_STEPS.tierSteps
  && DANGER_GROUNDS[k].gearLevel >= GEAR_STEPS.tierSteps && bandAbs(k)).map((k) => bandAbs(k).topPm) : [];
const abs = DANGER_GROUNDS[G] ? { band: bandAbs(G), prevTopPm: prevTops.length ? Math.max(...prevTops) : null, refLevel: DANGER_GROUNDS[G].refLevel, sustain: SUSTAIN } : null;
/* a ground on the monster formula keeps its refStep (the monsters' and the pay's anchor, chosen by hand) and pins the MID four's hold as
   refHeld, the depth reading's middle point (tools/lib/danger-band.mjs, lane/depth-reading-fix) */
const anchorStep = anchorOf(DANGER_GROUNDS[G]);
/* the ground's coin level (tools/lib/danger-band.mjs coinLevelFrom): the reference hour against the wage at the row's refLevel, the cells
   played at the row's own level (else PAY.coinPm) */
const { wage, levelStep } = await imp('src/core/wage.js');
const coin = DANGER_GROUNDS[G] && Number.isInteger(DANGER_GROUNDS[G].refLevel)
  ? { wage: wage(levelStep(DANGER_GROUNDS[G].refLevel)), played: Number.isInteger(DANGER_GROUNDS[G].coinPm) ? DANGER_GROUNDS[G].coinPm : PAY.coinPm, payCoinPm: PAY.coinPm } : null;
/* the band is cut without the coin: the coin cell reads it on the cut band (above), and until it has the row keeps the coin it has */
const cut = bandFromReports(reports, PAY, DEPTHS, BAND_RULE, abs, { anchorStep });
if (DANGER_GROUNDS[G] && Number.isInteger(DANGER_GROUNDS[G].coinPm)) cut.band.coinPm = DANGER_GROUNDS[G].coinPm;
const { _lowDepth, ...band } = cut.band;
const print = packPrint(ground, MONSTERS, monstersOn, DANGER_GROUNDS[G] && DANGER_GROUNDS[G].monsters, DANGER_GROUNDS[G] && DANGER_GROUNDS[G].formulaStep);
const row = DANGER_GROUNDS[G];
console.log('\n' + G + ' on the Danger scale (the Steady four of ' + STYLES.join(', ') + (onRule(STYLES) ? ', the band rule\'s company' : ', NOT the band rule\'s company') + ', v1-climb.mjs): ' + cut.verdict);
console.log('  MID  Level ' + cut.cells.ref.L + ': held ' + cut.cells.ref.held + ', ' + cut.cells.ref.killsPerH + ' kills an hour');
console.log('  BIS  Level ' + cut.cells.top.L + ': held ' + cut.cells.top.held);
console.log('  LOW  Level ' + cut.cells.floor.L + ': held ' + cut.cells.floor.held + ', lowest seed ' + cut.cells.floor.lowest + ' (depth ' + _lowDepth + ' of ' + DEPTHS + ')');
console.log('  band refStep ' + band.refStep + (anchorStep === null ? '' : ' (the formula\'s anchor, kept)') + '  floorStep ' + band.floorStep + '  topStep ' + band.topStep + (band.refKillsHead ? '  refKillsHead ' + band.refKillsHead : '  refKillsHead (PAY.refKillsHead ' + PAY.refKillsHead + ')')
  + (band.refHeld !== undefined ? '  refHeld ' + band.refHeld + ' (the reference four\'s hold, the depth reading\'s middle)' : '')
  + (band.coinPm !== undefined ? '  coinPm ' + band.coinPm + ' (the ground\'s coin level as it stands: --write reads it on the cut band)' : ''));
if (row) console.log('  today  refStep ' + row.refStep + '  floorStep ' + row.floorStep + '  topStep ' + row.topStep + '  refKillsHead ' + (row.refKillsHead || '-') + '  refHeld ' + (row.refHeld === undefined ? '-' : row.refHeld));
for (const n of cut.notes) console.log('  note: ' + n);
for (const n of cut.info) console.log('  info: ' + n);
console.log('  print of the rows measured: ' + print);
/* the measured holds read through the row's bridge as absolute steps (src/core/bands.js absPmOf): where each company sits in Levels of strength */
if (row) console.log('  as absolute steps on the row: LOW ' + (absPmOf(G, Math.round(cut.cells.floor.held)) / 1000).toFixed(1) + ', MID ' + (absPmOf(G, Math.round(cut.cells.ref.held)) / 1000).toFixed(1) + ', BIS ' + (absPmOf(G, Math.round(cut.cells.top.held)) / 1000).toFixed(1) + ' (refLevel ' + row.refLevel + '); depths LOW ' + depthAt(G, Math.round(cut.cells.floor.lowest)) + ' (lowest seed), MID ' + depthAt(G, Math.round(cut.cells.ref.held)) + ', BIS ' + depthAt(G, Math.round(cut.cells.top.held)));

if (!argv.includes('--write')) { console.log('\n(dry run: --write sets the band on the row, reads its coin on it and pins both in tests/danger-band-pins.json)'); process.exit(0); }
if (!row) {
  console.log('\nNo DANGER_GROUNDS row for ' + G + ' yet. Paste this into src/data/danger.js (the gear base, drop home and Trait pool are yours),');
  console.log('then run again with --write so the pin records the print:\n');
  console.log('  ' + G + ': ground({ refStep: ' + band.refStep + ', floorStep: ' + band.floorStep + ', topStep: ' + band.topStep + ', '
    + (band.refKillsHead ? 'refKillsHead: ' + band.refKillsHead + ', ' : '') + 'gearLevel: tierLevel(<tier>), ladderTier: <tier> /* or named */, traits: traitPool(\'' + G + '\'), '
    + 'entryLevel: ' + (levels.entry || '<its hunt\'s band floor>') + ' }),');
  process.exit(1);
}
const DJS = join(ROOT, 'src', 'data', 'danger.js');
const writeBand = (b) => {
  const next = rewriteRow(readFileSync(DJS, 'utf8'), G, b);
  if (next === null) die('the ' + G + ' row in src/data/danger.js is not on one line in the refStep, floorStep, topStep order: set it by hand, then pin', 1);
  writeFileSync(DJS, next);
};
writeBand(band);
/* THE COIN CELL (header): played on the tree with the band just written (its workers load the rows from disk), from the held start */
let coinEvidence;
if (coin) {
  const { playCells } = await imp('tools/balance-program/redesign/held-four.mjs');
  const start = Math.max(0, band.refStep - DANGER.startMargin), seeds = Number(arg('coin-seeds', '4')), hours = Number(arg('coin-hours', '3'));
  process.stderr.write('new-ground: ' + G + ' coin (mid kits, Level ' + row.refLevel + ' held, personal loot, from step ' + start + ', ' + seeds + ' seeds x ' + hours + ' h)\n');
  const got = (await playCells(ROOT, [{ id: 'coin', ground: G, L: row.refLevel, styles: STYLES, risk: 'steady', hours, seeds, holdLevel: true, windowMs: 30000, personalLoot: true, start,
    ...(OWN_TIER ? { maxIl: row.gearLevel + GEAR_STEPS.tierSteps - 1 } : {}) }], { workers: Number(arg('workers', '6')) })).coin;
  const report = { ground: G, styles: STYLES, L: row.refLevel, seeds, hours, start, refStep: band.refStep, played: coin.played, personalLoot: true, wage: coin.wage,
    cells: { 'base:steady': { L: row.refLevel, deaths: got.deaths, held: { mean: Math.round(got.held * 10) / 10, perSeed: got.heldSeeds },
      gold: { coinPerHeroH: { mean: Math.round(got.coinHeadH) }, incomePerHeroH: { mean: Math.round(got.incomeHeadH) }, storePerHeroH: { mean: Math.round(got.storeHeadH) } } } } };
  coinEvidence = 'tools/balance-program/redesign/grounds/' + G + '-coin.json';
  writeFileSync(join(ROOT, coinEvidence), JSON.stringify(report, null, 1) + '\n');
  const cl = coinLevelFrom(report.cells['base:steady'], coin);
  if (cl && cl.coinPm !== null) band.coinPm = cl.coinPm; else delete band.coinPm;
  console.log('  coin: the four at Level ' + row.refLevel + ' from step ' + start + ' held ' + report.cells['base:steady'].held.mean + ', ' + report.cells['base:steady'].gold.incomePerHeroH.mean + ' a head an hour (coin '
    + report.cells['base:steady'].gold.coinPerHeroH.mean + '), ' + (cl ? cl.ratio.toFixed(3) : '?') + ' of wage(' + row.refLevel + ') ' + coin.wage + ' at coinPm ' + coin.played + ': coinPm ' + (band.coinPm === undefined ? '(PAY.coinPm ' + PAY.coinPm + ')' : band.coinPm)
    + (got.deaths ? '  note: C-3, the coin cell\'s four died ' + got.deaths + ' times' : ''));
  writeBand(band);
}
const PINS = join(ROOT, 'tests', 'danger-band-pins.json');
const pins = existsSync(PINS) ? readJson(PINS) : { _why: '', grounds: {} };
pins.grounds[G] = { ...band, company: STYLES, print, verdict: cut.verdict, levels, measured: new Date().toISOString().slice(0, 10), evidence: arg('ref') ? [arg('ref'), arg('top-report'), arg('floor')] : ['ref', 'top', 'floor'].map((c) => 'tools/balance-program/redesign/grounds/' + G + '-' + c + '.json'),
  ...(coinEvidence ? { coinEvidence } : {}) };
writeFileSync(PINS, JSON.stringify(pins, null, 1) + '\n');
console.log('\nwrote the band to src/data/danger.js and the pin to tests/danger-band-pins.json. Review the diff; the server catalogue: node tools/gen-danger.mjs');
