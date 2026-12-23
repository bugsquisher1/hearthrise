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
//   NG-1  every pinned band cuts back exactly from its own evidence (a hand pin: its floor, the part the rule owns, held under a hand
//         reference that sits below it)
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
//   NG-11 THE DEPTH FOUR (the designer, lane/v0313-depth, 2026-12-15; 12-targets C-10, section 35): every pin of a ground a four hunts carries two
//         more reports played on src/data/danger.js DEPTH_FOUR, the four the game hands every account (a shield, a bow, a mage, a healer): `held`
//         (MID at the refLevel) and `deep` (BIS at the top Level). The cut reads the reading's middle from the held cell and the top from the deep
//         one, never from the pay's mixed four (v0.3.12 did, and the given four stood at Depth 20 of 20 on Hask's Ford and Wickstead in its first
//         sitting); the pay anchors stay the ref cell's and the floor's margin the mixed four's own band (`top`), so no opening step moves. A
//         ground whose band ends under src/data/recruits.js RECRUITS.atLevel (the Mill Cellar) is the first hero's alone and keeps three reports
//   NG-12 A HAND COIN IS A PLAYED COIN (the pay review, 2026-12-18): an open ground of gear band 5 or deeper whose pin is by hand names the first two
//         hours it was played for (pin.firstHours), at the coin the row pays, paying the reference four 0.95 to 1.05 of the wage
//   NG-10 THE OPENING (lane/v0312-grounds-design): tools/new-ground.mjs --open writes a staged ground's OPENING_MOVES (src/data/danger.js) onto
//         the moved rows alone, each keeping its other band fields; a move onto no row, or of a field that is not a band field, writes nothing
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
import { bandFromReports, rewriteRow, packPrint, lowestSeed, BAND_KEYS, coinLevelFrom, COIN_BAND, anchorOf, floorUnderRef, topFreeCandidate, TOP_FREE_ID, TOP_CAP_LINE, applyOpening } from '../tools/lib/danger-band.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { DANGER_GROUNDS, PAY, DEPTHS, BAND_RULE, OPENING_MOVES, DEPTH_FOUR, GEAR_STEPS } = await imp('src/data/danger.js');
const { RECRUITS } = await imp('src/data/recruits.js');
const { HUNT_GROUNDS, monstersOn } = await imp('src/data/hunt-grounds.js');
const { OPEN_HUNTS } = await imp('src/data/hunts.js');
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
/* a pin's evidence: [ref, top, floor, held, deep] as new-ground writes it ([ref, top, floor] for a ground no four hunts, NG-11), or the
   grounds/<id>-{floor,top,ref}.json pattern */
const evidenceOf = (g, pin) => {
  const ev = pin.evidence || [];
  if (ev.length === 5) return { ref: json(ev[0]), top: json(ev[1]), floor: json(ev[2]), held: json(ev[3]), deep: json(ev[4]) };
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
  const c = bandFromReports(ev, PAY, DEPTHS, BAND_RULE, pin.hand ? null : absOf(g, { refLevel: ev.ref.levels[0] }), { anchorStep: anchorOf(row),
    coin: pin.coinPm !== undefined ? coinOf(row) : null });
  /* a hand reference under the measured floor: the floor stands at the grain's first step under it (danger-band.mjs floorUnderRef) */
  if (pin.hand) c.band.floorStep = floorUnderRef(c.band.floorStep, row.refStep, BAND_RULE);
  const keys = pin.hand ? ['floorStep'] : BAND_KEYS;
  for (const k of keys) ok(c.band[k] === row[k], 'NG-1 ' + g + ' ' + k + ' cuts ' + c.band[k] + ' from its evidence, the row says ' + row[k]);
  ok(c.verdict === pin.verdict, 'NG-1 ' + g + ' verdict ' + c.verdict + ', its pin says ' + pin.verdict);
}
/* ...and only there: a floor under its reference is the measured one, one at or over it lands exactly one grain under, never lower */
for (const [m, ref, want] of [[100, 85, 80], [85, 85, 80], [80, 85, 80], [75, 85, 75], [520, 610, 520], [5, 5, 0], [100, 90, 85], [0, 40, 0]])
  ok(floorUnderRef(m, ref, BAND_RULE) === want, 'NG-1 a floor measured at ' + m + ' under a reference of ' + ref + ' reads ' + floorUnderRef(m, ref, BAND_RULE) + ', want ' + want);
/* NG-12: a hand pin's coin is the coin its first hours were played at, and they paid the wage (the pay review, 2026-12-18: the Tanyards' coin
   ten times over passed every guard, because a hand pin's coin was read by nothing). Every open ground of gear band 5 or deeper carries one */
const coinProblems = (rows, pins, open) => Object.entries(pins).flatMap(([g, pin]) => {
  const row = rows[g], h = pin.firstHours, out = [];
  if (!row || !pin.hand || !open.has(g) || !(row.gearLevel >= 5 * GEAR_STEPS.tierSteps)) return out;
  if (!h) return ['NG-12 ' + g + ' has its coin by hand and no first hours played at it'];
  /* THE JUNK CUT'S FOLD (lane/hunt-drops-2, 2026-12-20): the Commons' sale left the drop tables and joined the kill's coin, so a coin
     played at `from` with those drops pays `to` without them. The pin's junkCut note names both; the fold is the played coin plus at
     most 2%, read from the note, never a free pass for any other coin. */
  const fold = /coinPm (\d+) -> (\d+)/.exec(typeof pin.junkCut === 'string' ? pin.junkCut : '');
  const folded = fold && +fold[1] === h.coinPm && +fold[2] === row.coinPm && row.coinPm > h.coinPm && row.coinPm <= h.coinPm * 1.02;
  if (h.coinPm !== row.coinPm && !folded) out.push('NG-12 ' + g + ' pays coinPm ' + row.coinPm + ', its first hours were played at ' + h.coinPm);
  if (!(h.wagePm >= 950 && h.wagePm <= 1050)) out.push('NG-12 ' + g + ' paid its four ' + h.wagePm + ' permille of the wage in its first hours (want 950 to 1050)');
  return out;
});
const OPEN_IDS = new Set(OPEN_HUNTS.map((h) => h.id));
for (const p of coinProblems(DANGER_GROUNDS, PINS, OPEN_IDS)) ok(false, p);
{
  const T = 'the_tanyards', rows = (coinPm) => ({ ...DANGER_GROUNDS, [T]: { ...DANGER_GROUNDS[T], coinPm } });
  const { firstHours, ...bare } = PINS[T];
  ok(coinProblems(rows(48000), PINS, OPEN_IDS).length === 1, 'NG-12 the coin ten times over passed');
  ok(coinProblems(DANGER_GROUNDS, { ...PINS, [T]: bare }, OPEN_IDS).length === 1, 'NG-12 a hand coin nobody played passed');
  ok(coinProblems(DANGER_GROUNDS, { ...PINS, [T]: { ...bare, firstHours: { ...firstHours, wagePm: 1480 } } }, OPEN_IDS).length === 1, 'NG-12 first hours over the wage passed');
  ok(coinProblems(rows(firstHours.coinPm + 30), { ...PINS, [T]: { ...PINS[T], junkCut: 'coinPm ' + (firstHours.coinPm - 50) + ' -> ' + (firstHours.coinPm + 30) } }, OPEN_IDS).length === 1, 'NG-12 a fold from a coin nobody played passed');
  ok(coinProblems(rows(Math.round(firstHours.coinPm * 1.05)), { ...PINS, [T]: { ...PINS[T], junkCut: 'coinPm ' + firstHours.coinPm + ' -> ' + Math.round(firstHours.coinPm * 1.05) } }, OPEN_IDS).length === 1, 'NG-12 a fold past 2% passed');
  ok(coinProblems(rows(firstHours.coinPm + 50), PINS, OPEN_IDS).length === 1, 'NG-12 a coin off its fold passed');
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
  /* the margin: floorUnder, never more than one depth of the band (the lowest fresh seed at depth 2; lane/tuning-pass, 29-tuning-pass.md), the
     band the mixed four's own top makes (its BIS cell, `top`): the depth four's deeper top (`deep`, NG-11) moves no floor (lane/v0313-depth) */
  const mixedTop = Math.min(Math.round(set.top.cells['base:steady'].held.mean / BAND_RULE.topTo) * BAND_RULE.topTo, c.band.refStep + PAY.gapMax);
  const under = low - c.band.floorStep, margin = Math.min(BAND_RULE.floorUnder, (mixedTop - low) / (DEPTHS - 2));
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
ok(a && /refStep: 600, floorStep: 490, topStep: 720, refKillsHead: 130, (?:fadeSteps: \d+, topLevel: \d+, )?(?:formulaStep: \d+, )?gearLevel: tierLevel\(3\)/.test(lineOf(a, 'muster_barrows')), 'NG-4 muster row not rewritten: ' + (a && lineOf(a, 'muster_barrows')));
ok(a && lineOf(a, 'hasks_ford') === lineOf(src, 'hasks_ford'), 'NG-4 another row moved');
const b = rewriteRow(src, 'hasks_ford', { refStep: 590, floorStep: 470, topStep: 710 });
/* (the row's other fields stay where they stood: the Ford's rowsKillsHead, lane/monster-roles-ford-wings, follows the band) */
ok(b && /topStep: 710, /.test(lineOf(b, 'hasks_ford')) && !/refKillsHead/.test(lineOf(b, 'hasks_ford')) && /gearLevel: tierLevel\(2\)/.test(lineOf(b, 'hasks_ford')), 'NG-4 refKillsHead not dropped: ' + (b && lineOf(b, 'hasks_ford')));
ok(rewriteRow(src, 'hasks_ford', DANGER_GROUNDS.hasks_ford) === src, 'NG-4 the same band is not a no-op');
ok(rewriteRow(src, 'muster_barrows', DANGER_GROUNDS.muster_barrows) === src, 'NG-4 the same band with its refHeld is not a no-op');
ok(rewriteRow(src, 'nowhere_field', { refStep: 1, floorStep: 0, topStep: 2 }) === null, 'NG-4 a ground with no row was written');
/* NG-10 THE OPENING (lane/v0312-grounds-design, new-ground --open): a staged ground's OPENING_MOVES land on the moved rows alone, each row
   keeping every band field it carries; a move onto a ground with no row, or of a key that is not a band field, writes nothing */
/* no staged ground may be left with a move (the Saltings' is the only one, 2026-12-23): then a planted move on the same field plays the rule */
const OPENINGS = Object.keys(OPENING_MOVES).length ? OPENING_MOVES : { planted_ground: { pyre_field: { refKillsHead: DANGER_GROUNDS.pyre_field.refKillsHead + 1 } } };
for (const [sg, moves] of Object.entries(OPENINGS)) {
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
ok(applyOpening(src, DANGER_GROUNDS, { nowhere_field: { refKillsHead: 1 } }) === null, 'NG-10 a move onto a ground with no row was written');
ok(applyOpening(src, DANGER_GROUNDS, { pyre_field: { gearLevel: 1 } }) === null, 'NG-10 a move of a field that is not a band field was written');
/* refHeld (lane/depth-reading-fix): added after refKillsHead when the band carries it, dropped when it does not, nothing else moved */
const h = rewriteRow(src, 'hasks_ford', { refStep: 590, floorStep: 470, topStep: 710, refKillsHead: 235, refHeld: 600 });
ok(h && /topStep: 710, refKillsHead: 235, refHeld: 600, (?:rowsKillsHead: \d+, )?(?:fadeSteps: \d+, topLevel: \d+, )?gearLevel/.test(lineOf(h, 'hasks_ford')), 'NG-4 refHeld not added: ' + (h && lineOf(h, 'hasks_ford')));
const h2 = h && rewriteRow(h, 'hasks_ford', { refStep: 590, floorStep: 470, topStep: 710, refKillsHead: 235 });
ok(h2 && /topStep: 710, refKillsHead: 235, (?:rowsKillsHead: \d+, )?(?:fadeSteps: \d+, topLevel: \d+, )?gearLevel/.test(lineOf(h2, 'hasks_ford')) && lineOf(h2, 'muster_barrows') === lineOf(src, 'muster_barrows'), 'NG-4 refHeld not dropped, or another row moved: ' + (h2 && lineOf(h2, 'hasks_ford')));
/* a band field past the row's own fields (lane/regen-throw: the Cellar's coinPm after its rowsKillsHead and hpPm was written a second time,
   and the old one, the later key, won): every band field is written once, at the head, and the row's own fields stay */
const split = '  split_field: ground({ refStep: 60, floorStep: 0, topStep: 125, refKillsHead: 340, rowsKillsHead: 135, hpPm: 400, coinPm: 114400, gearLevel: tierLevel(0) }),\n';
const sp = lineOf(rewriteRow(split, 'split_field', { refStep: 120, floorStep: 85, topStep: 170, refKillsHead: 250, coinPm: 95400 }) || '', 'split_field');
ok(sp === '  split_field: ground({ refStep: 120, floorStep: 85, topStep: 170, refKillsHead: 250, coinPm: 95400, rowsKillsHead: 135, hpPm: 400, gearLevel: tierLevel(0) }),', 'NG-4 a band field past the row\'s own fields was not written once: ' + sp);
/* NG-7 (lane/depth-reading-fix, 12-targets 3.1a): a formula ground's cut keeps its chosen refStep, caps the top at it + gapMax and pins the
   MID four's hold as refHeld; a rows ground's cut carries no refHeld (its refStep is that hold) */
{
  /* the three-report cut (no held cell): the middle is the ref cell's hold (NG-11 reads the held cell's) */
  const { ref: r0, top: t0, floor: f0 } = evidenceOf('muster_barrows', PINS.muster_barrows), ev = { ref: r0, top: t0, floor: f0 };
  const held = Math.round(ev.ref.cells['base:steady'].held.mean / BAND_RULE.topTo) * BAND_RULE.topTo;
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
  const c0 = ev.ref.cells['base:steady'], over = { ...ev, ref: { ...ev.ref, cells: { ...ev.ref.cells, 'base:steady': { ...c0, held: { ...c0.held, mean: 720 } } } } };
  const out = bandFromReports(over, PAY, DEPTHS, BAND_RULE, null, { anchorStep: 590 });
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
    for (const cell of ['floor', 'ref', 'top', ...(ev.held ? ['held', 'deep'] : [])]) ok(ev[cell].candidate === TOP_FREE_ID, 'NG-9 ' + g + ' ' + cell + ' cell was played as ' + JSON.stringify(ev[cell].candidate) + ', not free of the top (' + TOP_FREE_ID + '): node tools/new-ground.mjs ' + g + ' ... --write');
  }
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

/* NG-11 */
{
  const steady = (rep) => rep.cells['base:steady'] || Object.values(rep.cells)[0];
  const seatsOf = (rep) => (steady(rep).seats || []).map((s) => s.style).join(',');
  const want = DEPTH_FOUR.join(','), lone = (pin) => pin.levels && pin.levels.top < RECRUITS.atLevel;
  ok(DEPTH_FOUR.length === 4 && DEPTH_FOUR.includes('tank') && RECRUITS.jobs.includes('tank'), 'NG-11 the depth four ' + want + ' is not a four with the shield src/data/recruits.js gives every account');
  for (const [g, pin] of Object.entries(PINS)) {
    if (!DANGER_GROUNDS[g]) continue;
    const n = Array.isArray(pin.evidence) ? pin.evidence.length : 0;
    if (lone(pin)) { ok(n === 3, 'NG-11 ' + g + ' ends under Level ' + RECRUITS.atLevel + ' (the first hero alone) and carries a held cell'); continue; }
    ok(n === 5, 'NG-11 ' + g + '\'s pin has no held and deep cells (the depth four\'s MID and BIS): node tools/new-ground.mjs ' + g + ' --entry ' + (pin.levels && pin.levels.entry) + ' --top ' + (pin.levels && pin.levels.top) + ' --write');
    if (n !== 5) continue;
    const ev = evidenceOf(g, pin);
    ok(seatsOf(ev.deep) === want && seatsOf(ev.held) === want, 'NG-11 ' + g + ' deep and held cells played on ' + seatsOf(ev.deep) + ' / ' + seatsOf(ev.held) + ', not the depth four ' + want);
    ok(seatsOf(ev.top) !== want && seatsOf(ev.top) === seatsOf(ev.ref) && seatsOf(ev.floor) === seatsOf(ev.ref), 'NG-11 ' + g + ' ref, top and floor cells played on ' + [ev.ref, ev.top, ev.floor].map(seatsOf).join(' / ') + ': they are the mixed four\'s (the pay and the floor)');
    ok(steady(ev.held).L === DANGER_GROUNDS[g].refLevel && steady(ev.deep).L === pin.levels.top, 'NG-11 ' + g + ' held cell at Level ' + steady(ev.held).L + ' (refLevel ' + DANGER_GROUNDS[g].refLevel + '), deep cell at ' + steady(ev.deep).L + ' (top ' + pin.levels.top + ')');
  }
  /* the cut's middle is the held cell's hold and its top the deep cell's; the pay's anchors are the ref cell's and the floor the mixed four's:
     on the Ford's evidence, with the depth four's cells and without them */
  const ev = evidenceOf('hasks_ford', PINS.hasks_ford), a = { anchorStep: anchorOf(DANGER_GROUNDS.hasks_ford) };
  if (ev.held && ev.deep) {
    const at = (rep) => Math.round(steady(rep).held.mean / BAND_RULE.topTo) * BAND_RULE.topTo;
    const four = bandFromReports(ev, PAY, DEPTHS, BAND_RULE, null, a).band, mixed = bandFromReports({ ref: ev.ref, top: ev.top, floor: ev.floor }, PAY, DEPTHS, BAND_RULE, null, a).band;
    ok(four.refHeld === at(ev.held) && mixed.refHeld === at(ev.ref) && four.refHeld > mixed.refHeld, 'NG-11 the Ford\'s middle does not read its held cell: ' + four.refHeld + ' (held ' + at(ev.held) + '), the mixed four\'s ' + mixed.refHeld);
    ok(four.topStep === Math.min(at(ev.deep), four.refStep + PAY.gapMax) && four.topStep > mixed.topStep, 'NG-11 the Ford\'s top does not read its deep cell: ' + four.topStep + ' (deep ' + at(ev.deep) + '), the mixed four\'s ' + mixed.topStep);
    ok(['refStep', 'floorStep', 'refKillsHead', 'coinPm'].every((k) => four[k] === mixed[k]), 'NG-11 the depth four moved a pay anchor or the floor: ' + JSON.stringify(four) + ' against ' + JSON.stringify(mixed));
  } else ok(false, 'NG-11 the Ford\'s pin has no held and deep cells');
}

if (fails.length) { console.error('new-ground: ' + fails.length + ' failed\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('new-ground: every pinned band cuts back from its evidence, the floor sits under every fresh four, verdicts read the deaths, the row edit and the print hold');
