#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/new-ground.mjs — THE NEW-GROUND TOOL CUTS EVERY BAND BY THE BAND RULE (lane/content-pipeline, 2026-11-22; the floor rule,
// lane/band-floor 2026-11-22).
//
//   node tests/new-ground.mjs
//
// tools/new-ground.mjs puts a ground on the Danger scale from three v1-climb runs (docs/design/redesign/24-content-pipeline.md
// section 2) and cuts its band by src/data/danger.js BAND_RULE (tools/lib/danger-band.mjs). From the reports each pin names
// (tests/danger-band-pins.json evidence, tools/balance-program/redesign/grounds) and R10's older ones (tools/balance-program/redesign/r10):
//   NG-1  every pinned band cuts back exactly from its own evidence (a hand pin: its floor, the part the rule owns)
//   NG-2  a Steady death in any cell is STAGED (12-targets C-3): Krell's Hold (4 of 4); Hask's Ford is OPEN
//   NG-3  THE FLOOR (24-content-pipeline.md G3): depth 1 is where a fresh company holds (12-targets 3.1), so on every report set the
//         floor sits at or under the LOW four's LOWEST seed, by floorUnder or one depth of the band if that is less (lane/tuning-pass:
//         a band one tier wide has 5-step depths, and 10 put the Bone Wing's fresh four at depth 4), never more than a floorTo further. R10's Muster
//         Barrows (LOW 320.9 at Level 55, 316 its lowest seed) cuts at 305, where R10's rule (2 x ref - top) cut 480; no band without
//         its LOW cell
//   NG-4  --write's row edit sets the band on an existing row, adds or drops refKillsHead and refHeld, leaves every other row alone, and
//         refuses a ground with no row (a new ground's gear base, drop home and Trait pool are the designer's)
//   NG-5  the print moves when a ground's monster numbers or pockets move, and not for a name, an icon or a drop; on the formula, when its
//         anchor (DANGER_GROUNDS formulaStep, lane/monster-roles-ford-wings) moves
//   NG-6  THE MEASURING CHECK OF THE ABSOLUTE BAND (lane/foundations-block; src/core/bands.js bandAbs, src/data/sustain.js): every pinned
//         ground's evidence read with its formula band keeps its pin's verdict (today's rows pass), and each failure the check exists for is
//         a REVIEW note: a ground a tier under that tops out under this floor (27 K-6), a MID cell measured off the row's refLevel (27 K-5),
//         and a reference company whose regeneration, heal spells or food leave their sustain bands (04 section 3)
//   NG-7  A FORMULA GROUND'S CUT (lane/depth-reading-fix, 12-targets 3.1a): its refStep is the chosen anchor of its monsters and pay, so the
//         cut keeps it, caps the top at it + gapMax and pins the MID four's hold as refHeld (the depth reading's middle), none when the
//         hold IS the anchor; a rows ground's cut, or a formula ground whose anchor is its own formulaStep (its refStep is the measured
//         hold, lane/monster-roles-ford-wings), carries no refHeld; a hold outside the band is a REVIEW note
//   NG-9  THE CLIMB IS MEASURED FREE (lane/designer-bd9, 12-targets 8.10): every pinned band's three reports were played with the engine's
//         cap at the scale's stepMax (report.candidate 'top-free'), never under the top the last cut set (a capped strong four reads a few
//         steps under its cap, so each re-cut lowered the top: Carter's Rest 75 -> 70 while its four held 98 free); the candidate's one edit
//         is the engine's cap line, found exactly once in src/core/hunt/danger.js, and nothing else (the row, its depth reading, the pay)
//   NG-10 THE OPENING (lane/v0312-grounds-design): tools/new-ground.mjs --open writes a staged ground's OPENING_MOVES (src/data/danger.js) onto
//         the moved rows alone, each keeping its other band fields; a move onto no row, or of a field that is not a band field, writes nothing
//   NG-11 THE BAND'S COMPANY IS THE TANK FOUR (the designer, 2026-12-15; 12-targets 35): every measured pin was cut on src/data/danger.js
//         BAND_RULE.company and says so (pin.company), each of its three reports played that four (v1-climb.mjs report.styles), and its coin was
//         read by the same four on the band as pinned (coinEvidence: its refStep, personal loot); tools/new-ground.mjs --write refuses another
//         four, and a four that is not four seats. Cut on the hammer four, every band stood 7 to 12 depths under the four the game teaches
//   (NG-1 reads a pin's coinPm back from its coinEvidence where it has one: the coin cell new-ground --write plays on the cut band, the
//   hour a player is paid, EL-PAY, 12-targets 34 and 35; the ref cell's party roll no longer sets the coin)
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-2, step "Content coherence - grounds, Traits, moves and Signatures have their homes (29 mutants)"):
//  THE CONTENT PIPELINE (lane/content-pipeline, docs/design/redesign/24-content-pipeline.md): every scale ground has its band,
//  gear base, drop home and Trait pool, its band is the one tools/new-ground.mjs measured on its current rows, every Trait and
//  Signature has a home that exists, every live move its icon (and its road and Signature once the Roads are live). The
//  new-ground tool cuts R10's bands back from R10's reports; the move and weapon checklists tick from the data.
//  THE FOUNDATIONS (lane/foundations-block): a band in absolute steps is a formula of its row, one depth for the browser and the edge, and
//  the sustain levers defined against the reference company (tests/bands.mjs, tests/sustain.mjs).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { bandFromReports, rewriteRow, packPrint, lowestSeed, BAND_KEYS, coinLevelFrom, COIN_BAND, anchorOf, topFreeCandidate, TOP_FREE_ID, TOP_CAP_LINE, applyOpening, steadyCell } from '../tools/lib/danger-band.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { DANGER_GROUNDS, PAY, DEPTHS, BAND_RULE, OPENING_MOVES } = await imp('src/data/danger.js');
const { HUNT_GROUNDS, monstersOn } = await imp('src/data/hunt-grounds.js');
const { MONSTERS } = await imp('src/data/monsters.js');
const { bandAbs } = await imp('src/core/bands.js');
const { SUSTAIN } = await imp('src/data/sustain.js');
const { wage, levelStep } = await imp('src/core/wage.js');
/* the coin level a pin was cut with (lane/scale-early-grounds): the row's refLevel wage, the cells played at the row's level */
const coinOf = (row) => ({ wage: wage(levelStep(row.refLevel)), played: Number.isInteger(row.coinPm) ? row.coinPm : PAY.coinPm, payCoinPm: PAY.coinPm });
const PINS = JSON.parse(readFileSync(join(ROOT, 'tests', 'danger-band-pins.json'), 'utf8')).grounds;
const json = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));
const R10 = 'tools/balance-program/redesign/r10/';
const cut = (set) => bandFromReports(set, PAY, DEPTHS, BAND_RULE);
/* a pin's evidence: [ref, top, floor] as new-ground writes it, or the grounds/<id>-{floor,top,ref}.json pattern */
const evidenceOf = (g, pin) => {
  const ev = pin.evidence || [];
  if (ev.length === 3) return { ref: json(ev[0]), top: json(ev[1]), floor: json(ev[2]) };
  const base = String(ev[0] || '').replace('{floor,top,ref}.json', '');
  return { ref: json(base + 'ref.json'), top: json(base + 'top.json'), floor: json(base + 'floor.json') };
};

const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); };

const absOf = (g, o = {}) => ({ band: bandAbs(g), prevTopPm: null, refLevel: DANGER_GROUNDS[g].refLevel, sustain: SUSTAIN, ...o });

/* NG-1 */
for (const [g, pin] of Object.entries(PINS)) {
  const row = DANGER_GROUNDS[g];
  ok(row, 'NG-1 a pin for ' + g + ' with no DANGER_GROUNDS row');
  if (!row) continue;
  /* a formula ground's refStep is its chosen anchor: the tool keeps it and pins the MID four's hold as refHeld (lane/depth-reading-fix) */
  /* a pin cut with the ground's coin level (it carries coinPm) is read back with it, as tools/new-ground.mjs read it */
  /* read with its absolute band as the tool cut it, so a verdict the absolute checks set (a sustain share out of its band) reads back too */
  const ev = evidenceOf(g, pin);
  /* (12-targets 35) a pin whose coin the coin cell read: the band from the three cells, the coin from that cell, as new-ground --write cut them */
  const coinEv = pin.coinEvidence ? json(pin.coinEvidence) : null;
  /* (lane/depth-recut) a hand pin is read with its absolute band too: its steps are the tool's cut, only the fields its reason names are hand-set */
  const c = bandFromReports(ev, PAY, DEPTHS, BAND_RULE, absOf(g, { refLevel: ev.ref.levels[0] }), { anchorStep: anchorOf(row),
    coin: !coinEv && pin.coinPm !== undefined ? coinOf(row) : null });
  if (coinEv) {
    const cl = coinLevelFrom(steadyCell(coinEv), { wage: wage(levelStep(row.refLevel)), played: coinEv.played, payCoinPm: PAY.coinPm });
    if (cl && cl.coinPm !== null) c.band.coinPm = cl.coinPm;
  }
  const keys = pin.hand ? ['floorStep'] : BAND_KEYS;
  for (const k of keys) ok(c.band[k] === row[k], 'NG-1 ' + g + ' ' + k + ' cuts ' + c.band[k] + ' from its evidence' + (k === 'coinPm' && coinEv ? ' (' + pin.coinEvidence + ')' : '') + ', the row says ' + row[k]);
  ok(c.verdict === pin.verdict, 'NG-1 ' + g + ' verdict ' + c.verdict + ', its pin says ' + pin.verdict);
}
/* NG-2 */
const r10 = (g, refCell) => cut({ ref: json(R10 + g + '-' + refCell + '.json'), top: json(R10 + g + '-top.json'), floor: json(R10 + g + '-floor.json') });
ok(r10('krells_hold', 'check').verdict === 'STAGED', 'NG-2 krells_hold (Steady died 4 of 4) is not STAGED');
ok(r10('hasks_ford', 'check').verdict === 'OPEN', 'NG-2 hasks_ford (no Steady death) is not OPEN: ' + r10('hasks_ford', 'check').notes.join(' | '));
/* NG-3 */
const sets = [['muster_barrows', 'check'], ['hasks_ford', 'check'], ['catacomb_bone_wing', 'final'], ['catacomb_flooded_wing', 'final'], ['krells_hold', 'check'], ['pyre_field', 'check']]
  .map(([g, rc]) => [g + ' (R10)', { ref: json(R10 + g + '-' + rc + '.json'), top: json(R10 + g + '-top.json'), floor: json(R10 + g + '-floor.json') }])
  .concat(Object.entries(PINS).map(([g, pin]) => [g + ' (pinned)', evidenceOf(g, pin)]));
for (const [name, set] of sets) {
  const c = cut(set), low = lowestSeed(set.floor.cells['base:steady']);
  /* the margin: floorUnder, never more than one depth of the band (the lowest fresh seed at depth 2; lane/tuning-pass, 29-tuning-pass.md) */
  const under = low - c.band.floorStep, margin = Math.min(BAND_RULE.floorUnder, (c.band.topStep - low) / (DEPTHS - 2));
  /* a fresh four held at the scale's bottom: the floor is step 0 itself, never under it (lane/scale-early-grounds) */
  if (low - margin < 0) ok(c.band.floorStep === 0, 'NG-3 ' + name + ' floor ' + c.band.floorStep + ' with the fresh four\'s lowest seed ' + low + ' at the bottom of the scale (want 0)');
  else ok(under >= margin && under < margin + BAND_RULE.floorTo, 'NG-3 ' + name + ' floor ' + c.band.floorStep + ' is ' + under + ' under the fresh four\'s lowest seed ' + low + ', the rule says ' + margin.toFixed(1) + ' to under ' + (margin + BAND_RULE.floorTo).toFixed(1));
  ok(c.band._lowDepth <= 3, 'NG-3 ' + name + ' fresh four reads depth ' + c.band._lowDepth);
}
const m10 = r10('muster_barrows', 'check');
ok(m10.band.floorStep === 305 && m10.band.floorStep < 316, 'NG-3 R10 Muster cuts its floor at ' + m10.band.floorStep + ', want 305 (its fresh four held 316 to 329)');
let threw = false;
try { cut({ ref: json(R10 + 'hasks_ford-check.json'), top: json(R10 + 'hasks_ford-top.json'), floor: null }); } catch { threw = true; }
ok(threw, 'NG-3 a band was cut with no LOW cell');
/* NG-4 */
const src = readFileSync(join(ROOT, 'src', 'data', 'danger.js'), 'utf8');
const lineOf = (text, g) => text.split('\n').find((l) => new RegExp('^  ' + g + ': [\\w.]+\\(\\{ refStep').test(l));
ok(lineOf(src, 'muster_barrows') && lineOf(src, 'hasks_ford'), 'NG-4 the DANGER_GROUNDS rows are not one line each in the refStep, floorStep, topStep order (tools/lib/danger-band.mjs rewriteRow)');
const a = rewriteRow(src, 'muster_barrows', { refStep: 600, floorStep: 490, topStep: 720, refKillsHead: 130 });
ok(a && /refStep: 600, floorStep: 490, topStep: 720, refKillsHead: 130, (?:formulaStep: \d+, )?gearLevel: tierLevel\(3\)/.test(lineOf(a, 'muster_barrows')), 'NG-4 muster row not rewritten: ' + (a && lineOf(a, 'muster_barrows')));
ok(a && lineOf(a, 'hasks_ford') === lineOf(src, 'hasks_ford'), 'NG-4 another row moved');
const b = rewriteRow(src, 'hasks_ford', { refStep: 590, floorStep: 470, topStep: 710 });
/* (the row's other fields stay where they stood: the Ford's rowsKillsHead, lane/monster-roles-ford-wings, follows the band) */
ok(b && /topStep: 710, /.test(lineOf(b, 'hasks_ford')) && !/refKillsHead/.test(lineOf(b, 'hasks_ford')) && /gearLevel: tierLevel\(2\)/.test(lineOf(b, 'hasks_ford')), 'NG-4 refKillsHead not dropped: ' + (b && lineOf(b, 'hasks_ford')));
ok(rewriteRow(src, 'hasks_ford', DANGER_GROUNDS.hasks_ford) === src, 'NG-4 the same band is not a no-op');
ok(rewriteRow(src, 'muster_barrows', DANGER_GROUNDS.muster_barrows) === src, 'NG-4 the same band with its refHeld is not a no-op');
ok(rewriteRow(src, 'nowhere_field', { refStep: 1, floorStep: 0, topStep: 2 }) === null, 'NG-4 a ground with no row was written');
/* NG-10 THE OPENING (lane/v0312-grounds-design, new-ground --open): a staged ground's OPENING_MOVES land on the moved rows alone, each row
   keeping every band field it carries; a move onto a ground with no row, or of a key that is not a band field, writes nothing */
for (const [sg, moves] of Object.entries(OPENING_MOVES)) {
  const o = applyOpening(src, DANGER_GROUNDS, moves);
  ok(o != null, 'NG-10 ' + sg + '\'s opening wrote nothing');
  for (const g of Object.keys(DANGER_GROUNDS)) {
    const want = moves[g] ? { ...Object.fromEntries(BAND_KEYS.filter((k) => DANGER_GROUNDS[g][k] !== undefined).map((k) => [k, DANGER_GROUNDS[g][k]])), ...moves[g] } : null;
    if (!o || !lineOf(src, g)) continue;
    if (!want) { ok(lineOf(o, g) === lineOf(src, g), 'NG-10 ' + sg + '\'s opening moved ' + g); continue; }
    const line = lineOf(o, g);
    ok(BAND_KEYS.every((k) => (want[k] === undefined ? !new RegExp('\\b' + k + ': ').test(line) : new RegExp('\\b' + k + ': ' + want[k] + ',').test(line))), 'NG-10 ' + sg + ' opens ' + g + ' as ' + line.slice(0, 140));
  }
}
ok(Object.keys(OPENING_MOVES).length > 0 && applyOpening(src, DANGER_GROUNDS, { nowhere_field: { refKillsHead: 1 } }) === null, 'NG-10 a move onto a ground with no row was written');
ok(applyOpening(src, DANGER_GROUNDS, { pyre_field: { gearLevel: 1 } }) === null, 'NG-10 a move of a field that is not a band field was written');
/* refHeld (lane/depth-reading-fix): added after refKillsHead when the band carries it, dropped when it does not, nothing else moved */
const h = rewriteRow(src, 'hasks_ford', { refStep: 590, floorStep: 470, topStep: 710, refKillsHead: 235, refHeld: 600 });
ok(h && /topStep: 710, refKillsHead: 235, refHeld: 600, (?:rowsKillsHead: \d+, )?(?:formulaStep: \d+, )?gearLevel/.test(lineOf(h, 'hasks_ford')), 'NG-4 refHeld not added: ' + (h && lineOf(h, 'hasks_ford')));
const h2 = h && rewriteRow(h, 'hasks_ford', { refStep: 590, floorStep: 470, topStep: 710, refKillsHead: 235 });
ok(h2 && /topStep: 710, refKillsHead: 235, (?:rowsKillsHead: \d+, )?(?:formulaStep: \d+, )?gearLevel/.test(lineOf(h2, 'hasks_ford')) && lineOf(h2, 'muster_barrows') === lineOf(src, 'muster_barrows'), 'NG-4 refHeld not dropped, or another row moved: ' + (h2 && lineOf(h2, 'hasks_ford')));
/* a band field past the row's own fields (lane/regen-throw: the Cellar's coinPm after its rowsKillsHead and hpPm was written a second time,
   and the old one, the later key, won): every band field is written once, at the head, and the row's own fields stay */
const split = '  split_field: ground({ refStep: 60, floorStep: 0, topStep: 125, refKillsHead: 340, rowsKillsHead: 135, hpPm: 400, coinPm: 114400, gearLevel: tierLevel(0) }),\n';
const sp = lineOf(rewriteRow(split, 'split_field', { refStep: 120, floorStep: 85, topStep: 170, refKillsHead: 250, coinPm: 95400 }) || '', 'split_field');
ok(sp === '  split_field: ground({ refStep: 120, floorStep: 85, topStep: 170, refKillsHead: 250, coinPm: 95400, rowsKillsHead: 135, hpPm: 400, gearLevel: tierLevel(0) }),', 'NG-4 a band field past the row\'s own fields was not written once: ' + sp);
/* NG-7 (lane/depth-reading-fix, 12-targets 3.1a): a formula ground's cut keeps its chosen refStep, caps the top at it + gapMax and pins the
   MID four's hold as refHeld; a rows ground's cut carries no refHeld (its refStep is that hold) */
{
  const ev = evidenceOf('muster_barrows', PINS.muster_barrows), held = Math.round(ev.ref.cells['base:steady'].held.mean / BAND_RULE.topTo) * BAND_RULE.topTo;
  /* a rows ground's refStep is the hold at the pay's grain (BAND_RULE.refTo), and it pins refHeld only where the hold at the band's grain
     is another step (lane/refhero-recut: Muster's four holds 606, refStep 610 and refHeld 605) */
  const refAt = Math.round(ev.ref.cells['base:steady'].held.mean / BAND_RULE.refTo) * BAND_RULE.refTo;
  const f = bandFromReports(ev, PAY, DEPTHS, BAND_RULE, null, { anchorStep: 560 }), r = cut(ev);
  ok(f.band.refStep === 560 && f.band.refHeld === held && r.band.refStep === refAt && r.band.refHeld === (held === refAt ? undefined : held), 'NG-7 the anchor is not kept beside the measured hold: formula ' + JSON.stringify(f.band) + ', rows ' + JSON.stringify(r.band));
  ok(f.band.topStep <= 560 + PAY.gapMax, 'NG-7 the top ' + f.band.topStep + ' is past the anchor + gapMax (the pay stops there)');
  /* (lane/monster-roles-ford-wings) a formula ground anchored at its own formulaStep cuts refStep from the hold, a four that holds on its
     anchor pins no refHeld (refHeldOf reads refStep), and a hold off refStep at the band's grain is pinned (the Flooded Wing: 453.5 is
     refStep 450 to the pay's grain, the reading's middle 455) */
  ok(anchorOf({ monsters: 'formula', refStep: 440, formulaStep: 520 }) === null && anchorOf({ monsters: 'formula', refStep: 590 }) === 590
    && anchorOf({ monsters: 'rows', refStep: 590 }) === null, 'NG-7 the anchor a cut keeps is not the formula ground\'s own refStep alone');
  const on = bandFromReports(ev, PAY, DEPTHS, BAND_RULE, null, { anchorStep: held });
  ok(on.band.refStep === held && on.band.refHeld === undefined, 'NG-7 a four holding on its anchor pinned a refHeld: ' + JSON.stringify(on.band));
  const c1 = ev.ref.cells['base:steady'], fine = { ...ev, ref: { ...ev.ref, cells: { ...ev.ref.cells, 'base:steady': { ...c1, held: { ...c1.held, mean: 603.5 } } } } };
  const fc = bandFromReports(fine, PAY, DEPTHS, BAND_RULE, null).band;
  ok(fc.refStep === 600 && fc.refHeld === 605, 'NG-7 a hold off the pay\'s grain was not pinned at the band\'s: ' + JSON.stringify(fc));
  /* a hold planted past the strong four's own (the evidence's top cell), on an anchor inside the band (the evidence's own hold at the pay's grain) */
  const c0 = ev.ref.cells['base:steady'], pastTop = ev.top.cells['base:steady'].held.mean + 40;
  const over = { ...ev, ref: { ...ev.ref, cells: { ...ev.ref.cells, 'base:steady': { ...c0, held: { ...c0.held, mean: pastTop } } } } };
  const out = bandFromReports(over, PAY, DEPTHS, BAND_RULE, null, { anchorStep: refAt });
  ok(out.verdict === 'REVIEW' && out.notes.some((x) => /depth reading has no middle point/.test(x)), 'NG-7 a hold outside the band was not a note: ' + out.verdict + ' ' + out.notes.join(' | '));
}
/* NG-8 (lane/scale-early-grounds) THE GROUND'S COIN LEVEL: the reference hour (coin and loot at the store's price) inside EL-PAY's band
   leaves the row on PAY.coinPm; outside it the one coin multiple that puts it on the wage, linear in coin and not in loot; a cut played at
   a ground's own level reads it back. And the floor never goes under step 0 */
{
  const ev = evidenceOf('muster_barrows', PINS.muster_barrows), c0 = ev.ref.cells['base:steady'];
  const withGold = (coin, income) => ({ ...c0, gold: { ...c0.gold, coinPerHeroH: { mean: coin }, incomePerHeroH: { mean: income } } });
  const W = 10000, P = PAY.coinPm;
  ok(coinLevelFrom(withGold(9000, W), { wage: W, played: P, payCoinPm: P }).coinPm === null, 'NG-8 an hour on the wage moved the coin level');
  const low = coinLevelFrom(withGold(500, 1000), { wage: W, played: P, payCoinPm: P });
  ok(low.coinPm === Math.round((P * (W - 500)) / 500 / 100) * 100, 'NG-8 an hour at 0.1 of the wage cuts ' + low.coinPm + ', want the multiple that pays the wage');
  ok(coinLevelFrom(withGold(9500, W * COIN_BAND[1]), { wage: W, played: 120000, payCoinPm: P }).coinPm === 120000, 'NG-8 a ground played at its own level and on the wage lost it');
  ok(coinLevelFrom(withGold(500, 1000), null) === null, 'NG-8 a cut with no wage read a coin level');
  const atZero = { ...ev, floor: { ...ev.floor, cells: { ...ev.floor.cells, 'base:steady': { ...ev.floor.cells['base:steady'], held: { mean: 1, perSeed: [0, 1, 2] } } } } };
  ok(cut(atZero).band.floorStep === 0, 'NG-8 a fresh four at the scale\'s bottom cut a floor under step 0: ' + cut(atZero).band.floorStep);
}
/* NG-9 */
{
  const eng = readFileSync(join(ROOT, 'src', 'core', 'hunt', 'danger.js'), 'utf8'), free = topFreeCandidate(eng);
  ok(free && free.id === TOP_FREE_ID && free.edits.length === 1 && free.edits[0].file === 'src/core/hunt/danger.js' && eng.split(free.edits[0].from).length === 2,
    'NG-9 src/core/hunt/danger.js stepOn does not read its cap on tools/lib/danger-band.mjs TOP_CAP_LINE once: new-ground cannot play its cells free of the top');
  const played = free ? eng.replace(free.edits[0].from, free.edits[0].to) : eng;
  ok(!/topStep/.test(played.slice(played.indexOf('const stepOn'), played.indexOf('};', played.indexOf('const stepOn')))) && played.split('\n').length === eng.split('\n').length,
    'NG-9 the free climb\'s edit leaves stepOn reading topStep, or moves more than its one line');
  ok(topFreeCandidate(eng.replace(TOP_CAP_LINE, '')) === null && topFreeCandidate(eng + '\n' + TOP_CAP_LINE) === null, 'NG-9 a cap line missing or doubled still made a candidate');
  for (const [g, pin] of Object.entries(PINS)) {
    if (pin.hand) continue;
    const ev = evidenceOf(g, pin);
    for (const cell of ['floor', 'ref', 'top']) ok(ev[cell].candidate === TOP_FREE_ID, 'NG-9 ' + g + ' ' + cell + ' cell was played as ' + JSON.stringify(ev[cell].candidate) + ', not free of the top (' + TOP_FREE_ID + '): node tools/new-ground.mjs ' + g + ' ... --write');
  }
}
/* NG-11 (12-targets 35): every measured pin, its reports and its coin read on the band rule's company. Pure over (pins, company, read) */
function companyFails(pins, company, read) {
  const out = [], same = (st) => Array.isArray(st) && st.length === company.length && st.every((x, i) => x === company[i]);
  for (const [g, pin] of Object.entries(pins)) {
    if (!same(pin.company)) { out.push('NG-11 ' + g + ' was cut on ' + JSON.stringify(pin.company || null) + ', not the band rule\'s company ' + company.join(', ') + ': node tools/new-ground.mjs ' + g + ' ... --write'); continue; }
    const ev = read.evidence(g, pin);
    for (const cell of ['floor', 'ref', 'top']) if (!same(ev[cell].styles)) out.push('NG-11 ' + g + ' ' + cell + ' report played ' + JSON.stringify(ev[cell].styles || null) + ', its pin says ' + company.join(', '));
    const row = read.row(g);
    if (!pin.coinEvidence) { if (row && Number.isInteger(row.refLevel)) out.push('NG-11 ' + g + ' has no coin read on its band (coinEvidence): its coin was not read on the hour a player is paid'); continue; }
    const ce = read.json(pin.coinEvidence);
    if (!same(ce.styles) || ce.personalLoot !== true || !row || ce.refStep !== row.refStep || ce.L !== row.refLevel) out.push('NG-11 ' + g + ' coin read on ' + JSON.stringify({ styles: ce.styles, personalLoot: ce.personalLoot, refStep: ce.refStep, L: ce.L })
      + ', not this company with personal loot on refStep ' + (row && row.refStep) + ' at Level ' + (row && row.refLevel));
  }
  return out;
}
{
  const read = { evidence: evidenceOf, row: (g) => DANGER_GROUNDS[g], json };
  const company = BAND_RULE.company;
  ok(Array.isArray(company) && company.length === 4, 'NG-11 BAND_RULE.company is not a four: ' + JSON.stringify(company));
  for (const f of companyFails(PINS, company, read)) fails.push(f);
  /* the arm bites: a pin cut on the hammer four, a report of another four, a coin read off the band (planted on copies of a real pin) */
  const [g0, p0] = Object.entries(PINS).find(([, p]) => !p.hand && p.coinEvidence) || [];
  if (!g0) fails.push('NG-11 no pin carries a coin read to plant on');
  else {
    const hammer = ['hammer', ...company.slice(1)];
    const plant = (pin, rd = read) => companyFails({ [g0]: pin }, company, rd).length > 0;
    ok(!plant(p0), 'NG-11 the control pin ' + g0 + ' reads red');
    ok(plant({ ...p0, company: hammer }), 'NG-11 a pin cut on the hammer four reads green');
    ok(plant(p0, { ...read, evidence: (g, p) => { const e = evidenceOf(g, p); return { ...e, top: { ...e.top, styles: hammer } }; } }), 'NG-11 a report of another four reads green');
    ok(plant(p0, { ...read, json: (f) => ({ ...json(f), refStep: json(f).refStep + 10 }) }), 'NG-11 a coin read off the pinned band reads green');
    ok(plant(p0, { ...read, json: (f) => ({ ...json(f), personalLoot: false }) }), 'NG-11 a coin read on the party roll reads green');
    ok(plant({ ...p0, coinEvidence: undefined }), 'NG-11 a pin with no coin read reads green');
  }
  /* --write refuses another four, and a party that is not four seats, before any cell plays */
  const tool = (extra) => spawnSync(process.execPath, [join(ROOT, 'tools', 'new-ground.mjs'), 'wickstead', '--entry', '10', '--top', '18', ...extra], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  const other = tool(['--styles', 'hammer,bow,mage,healer', '--write']);
  ok(other.status === 1 && /band rule's company/.test(other.stderr), 'NG-11 new-ground --write on the hammer four exited ' + other.status + ': ' + (other.stderr || '').trim().slice(0, 160));
  const pair = tool(['--styles', 'tank,healer']);
  ok(pair.status === 2 && /a four/.test(pair.stderr), 'NG-11 new-ground on a pair exited ' + pair.status + ': ' + (pair.stderr || '').trim().slice(0, 160));
}
/* NG-5 */
const g = HUNT_GROUNDS.muster_barrows, base = packPrint(g, MONSTERS, monstersOn);
const id = [...monstersOn(g)][0];
const withRow = (patch) => ({ ...MONSTERS, [id]: { ...MONSTERS[id], ...patch } });
ok(packPrint(g, withRow({ hp: MONSTERS[id].hp + 1 }), monstersOn) !== base, 'NG-5 a monster hp change kept the print');
ok(packPrint(g, withRow({ name: 'Renamed', icon: 'x', drops: [] }), monstersOn) === base, 'NG-5 a name, icon or drop moved the print');
const moved = { ...g, pockets: g.pockets.map((p, i) => (i === g.route[0] ? { ...p, pack: (p.pack || p.spawns).slice(1) } : p)) };
ok(packPrint(moved, MONSTERS, monstersOn) !== base, 'NG-5 a pocket losing a monster kept the print');
/* (lane/monster-formula) the ground's monsters switch: on the formula its rows play other numbers, so the print moves; on its rows it stays */
ok(packPrint(g, MONSTERS, monstersOn, 'formula') !== base, 'NG-5 the monsters switch to the formula kept the print');
ok(packPrint(g, MONSTERS, monstersOn, 'rows') === base, 'NG-5 a ground on its rows moved the print');
/* (lane/monster-roles-ford-wings) the formula's anchor: moved, every hold moves with it; on its rows it plays no part */
ok(packPrint(g, MONSTERS, monstersOn, 'formula', 520) !== packPrint(g, MONSTERS, monstersOn, 'formula'), 'NG-5 the formula\'s anchor moved and kept the print');
ok(packPrint(g, MONSTERS, monstersOn, 'rows', 520) === base, 'NG-5 an anchor on a ground on its rows moved the print');

/* NG-6 */
for (const [g, pin] of Object.entries(PINS)) {
  if (!DANGER_GROUNDS[g] || pin.hand) continue;
  const ev = evidenceOf(g, pin), c = bandFromReports(ev, PAY, DEPTHS, BAND_RULE, absOf(g, { refLevel: ev.ref.levels[0] }));
  ok(c.verdict === pin.verdict, 'NG-6 ' + g + ' with its absolute band reads ' + c.verdict + ', its pin ' + pin.verdict + ': ' + c.notes.join(' | '));
  ok(c.info.some((x) => /absolute band/.test(x)), 'NG-6 ' + g + ' does not print its absolute band');
}
{
  const g = 'muster_barrows', ev = evidenceOf(g, PINS[g]), b = bandAbs(g);
  const gap = bandFromReports(ev, PAY, DEPTHS, BAND_RULE, absOf(g, { prevTopPm: b.floorPm - 1000, refLevel: ev.ref.levels[0] }));
  ok(gap.verdict === 'REVIEW' && gap.notes.some((x) => /K-6/.test(x)), 'NG-6 a ground a tier under topping out under the floor was not a K-6 note: ' + gap.verdict);
  const off = bandFromReports(ev, PAY, DEPTHS, BAND_RULE, absOf(g, { refLevel: ev.ref.levels[0] + 5 }));
  ok(off.verdict === 'REVIEW' && off.notes.some((x) => /K-5/.test(x)), 'NG-6 a MID cell off the refLevel was not a K-5 note: ' + off.verdict);
  const withSustain = (sus) => ({ ...ev, ref: { ...ev.ref, cells: { ...ev.ref.cells, 'base:steady': { ...ev.ref.cells['base:steady'], sustain: sus } } } });
  const inBand = { freePm: SUSTAIN.freePm.at, spellPm: SUSTAIN.healerPm.at, foodPm: SUSTAIN.supplyPm.at, takenPmS: 10 };
  const fine = bandFromReports(withSustain(inBand), PAY, DEPTHS, BAND_RULE, absOf(g, { refLevel: ev.ref.levels[0] }));
  ok(fine.verdict === PINS[g].verdict && fine.info.some((x) => /sustain at the reference/.test(x)), 'NG-6 a sustain reading in band moved the verdict or went unprinted: ' + fine.notes.join(' | '));
  for (const [k, field] of [['freePm', 'freePm'], ['healerPm', 'spellPm'], ['supplyPm', 'foodPm']]) {
    const bad = bandFromReports(withSustain({ ...inBand, [field]: SUSTAIN[k].band[1] + 1 }), PAY, DEPTHS, BAND_RULE, absOf(g, { refLevel: ev.ref.levels[0] }));
    ok(bad.verdict === 'REVIEW' && bad.notes.some((x) => x.includes(k)), 'NG-6 a reference ' + k + ' over its band was not a note');
  }
}

if (fails.length) { console.error('new-ground: ' + fails.length + ' failed\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('new-ground: every pinned band cuts back from its evidence, the floor sits under every fresh four, verdicts read the deaths, the row edit and the print hold');
