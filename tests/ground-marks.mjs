#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/ground-marks.mjs — A DEEP GROUND'S DANGER IS MARKED ON WHOM IT CONCERNS (src/hunt-view/ground-marks.js; Tyler 2026-12-28).
//
//   node tests/ground-marks.mjs            the rules (pure node)
//   node tests/ground-marks.mjs --mutate   every planted defect must turn a rule RED
//
//   GM-PICK   on The Icehouse at Depth 25 on Bold the hero two or more archers and casters are on is marked, and only that one; one archer is no pick
//   GM-GUARD  on Krell's Hold the pack's protector is marked with what it spares the others, also in a pack just pulled (no `target` event yet, known by its blows); fallen, not in the fight, or the last one standing, it is not
//   GM-NONE   nothing at Depth 17, on Steady, on a ground with no row, or before the server's Risk is in
//   GM-DRAW   the scene hands the mark to the drawing, which lays it by the unit it is on with its kind, beside a Bleed on the same one (src/world/core/compose.js)
//
// ci-step: client-guards | A deep ground's danger - the hero the archers picked and the protector are marked in the fight
// ci-run: node tests/ground-marks.mjs
// ci-run: node tools/mutant-gate.mjs node tests/ground-marks.mjs --mutate
// mutant-anchors: src/hunt-view/ground-marks.js src/core/hunt/ground-danger.js src/hunt-view/scene.js src/hunt-view/scene-read.js src/world/core/compose.js
// mutant-writes-tree: no — mutants plant into a temp copy of src/
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './_client-harness.mjs';

const load = async (base) => ({ G: await import(pathToFileURL(join(base, 'src/hunt-view/ground-marks.js')).href), D: await import(pathToFileURL(join(base, 'src/data/danger.js')).href),
  text: (f) => readFileSync(join(base, f), 'utf8') });

const HEROES = [1, 2, 3, 4], isHero = (u) => u < 10;
/* heroes 1 to 4 and a pack from 10 on: [kind, target] each */
function marks(M, hunt, depth, pack, o = {}) {
  const struck = new Set();
  for (const ev of o.blows || []) M.G.seeFight(struck, ev, isHero);
  const step = M.D.DANGER_GROUNDS[hunt].topStep + (depth - M.D.DEPTHS) * M.D.DEEP.stepsPerDepth;
  const units = HEROES.map((unit) => ({ unit })).concat(pack.map((_, i) => ({ unit: 10 + i, under: o.down === i })));
  const playing = o.none ? null : { hunt: o.other || hunt, risk: o.risk || 'bold', step };
  return [...M.G.groundMarks({ hunt, playing }, units, (u) => pack[u - 10][1], isHero, (u) => pack[u - 10][0], o.blows ? (u) => struck.has(u) : undefined)].map(([u, m]) => [u, m.kind, m.pct]);
}
const ICE = [['frozen_pikeman', 1], ['sleet_sprite', 3], ['coldwell', 3], ['sleet_sprite', 2]], HOLD = [['farmhand', 1], ['grave_guard', 1], ['pyre_priest', 2], ['hasks_lookout', 3]];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const RULES = {
  'GM-PICK': (M) => {
    const a = marks(M, 'the_icehouse', 25, ICE), one = marks(M, 'the_icehouse', 25, [['frozen_pikeman', 3], ['sleet_sprite', 3], ['sleet_sprite', 2]]);
    return (same(a, [[3, 'picked', undefined]]) && same(one, [])) || JSON.stringify([a, one]);
  },
  'GM-GUARD': (M) => {
    const a = marks(M, 'krells_hold', 25, HOLD), down = marks(M, 'krells_hold', 25, HOLD, { down: 2 }), idle = marks(M, 'krells_hold', 25, [['farmhand', 1], ['pyre_priest', undefined]]), pulled = marks(M, 'krells_hold', 25, [['farmhand', undefined], ['pyre_priest', undefined]], { blows: [{ type: 'miss', u: 10, t: 1 }, { type: 'dmg', u: 2, t: 11 }] }), back = marks(M, 'krells_hold', 25, [['farmhand', undefined], ['pyre_priest', undefined]], { blows: [{ type: 'dmg', u: 2, t: 11 }, { type: 'dmg', u: 2, t: 10 }, { type: 'pack_reset', pocket: 0 }] }), last = marks(M, 'krells_hold', 25, [['pyre_priest', 1]]);
    return (same(a, [[12, 'guard', 21]]) && same(down, [[11, 'guard', 21]]) && same(idle, []) && same(pulled, [[11, 'guard', 21]]) && same(back, []) && same(last, [])) || JSON.stringify([a, down, idle, pulled, back, last]);
  },
  'GM-NONE': (M) => {
    const all = [marks(M, 'the_icehouse', 17, ICE), marks(M, 'the_icehouse', 25, ICE, { risk: 'steady' }), marks(M, 'bellstone_cut', 25, ICE), marks(M, 'the_icehouse', 25, ICE, { none: true }), marks(M, 'the_icehouse', 25, ICE, { other: 'krells_hold' })];
    return all.every((x) => !x.length) || JSON.stringify(all);
  },
  'GM-DRAW': (M) => {
    const scene = M.text('src/hunt-view/scene.js'), read = M.text('src/hunt-view/scene-read.js'), draw = M.text('src/world/core/compose.js');
    if (!/signs = groundMarks\(\{ hunt: read\.huntId, playing: read\.playing \}, everyone, .*isHero, kindOf, \(u\) => fighting\.has\(u\)\);/.test(scene) || !/if \(signs\.has\(d\.unit\)\) d\.sign = signs\.get\(d\.unit\);/.test(scene)) return 'the scene does not hand the mark on';
    if (!/\n    seeFight\(fighting, ev, isHero\);\n/.test(scene)) return 'the scene never counts a blow as the fight';
    if (!/playing: \(dangerOf\(cs\) \|\| \{\}\)\.playing \|\| null,/.test(read)) return 'the scene never reads the server\'s Risk and step';
    return /if \(u\.sign\) badges\.push\(\{ unit: u\.unit != null \? u\.unit : null, .*n: u\.sign\.pct \|\| 0, kind: u\.sign\.kind \}\);[^\n]*\s*if \(u\.badge\)/.test(draw) || 'the drawing drops the mark';
  },
};

const GM = 'src/hunt-view/ground-marks.js';
const MUTANTS = [
  ['GM-PICK', GM, "if (hero) out.set(hero.id, { kind: 'picked' });", ''],
  ['GM-PICK', 'src/core/hunt/ground-danger.js', 'let best = null, most = 1;', 'let best = null, most = 0;'],
  ['GM-GUARD', GM, 'Math.round(sparedPm(inst) / 10)', 'sparedPm(inst)'],
  ['GM-GUARD', GM, 'd && !d.under && ', 'd && '],
  ['GM-GUARD', GM, 'if (guard && seen.some((u) => u.side === SIDE.ground && u !== guard))', 'if (guard)'],
  ['GM-GUARD', GM, '.filter((u) => u.side === SIDE.company || Number.isInteger(u.target) || inFight(u.id))', ''],
  ['GM-GUARD', GM, ' || inFight(u.id)', ''],
  ['GM-GUARD', GM, "if (ev.type === 'pack_reset') set.clear();\n  else if", 'if'],
  ['GM-DRAW', 'src/hunt-view/scene.js', 'seeFight(fighting, ev, isHero);', ''],
  ['GM-NONE', GM, 'risk: playing.risk', "risk: 'bold'"],
  ['GM-NONE', GM, ' || playing.hunt !== hunt', ''],
  ['GM-DRAW', 'src/hunt-view/scene.js', 'if (signs.has(d.unit)) d.sign = signs.get(d.unit);', ''],
  ['GM-DRAW', 'src/world/core/compose.js', 'kind: u.sign.kind }', '}'],
];

async function run(M, only) {
  const bad = [];
  for (const [n, fn] of Object.entries(RULES)) {
    if (only && n !== only) continue;
    let r; try { r = await fn(M); } catch (e) { r = 'threw ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' '); }
    if (r !== true) bad.push(n + ': ' + r);
  }
  return bad;
}
if (process.argv.includes('--mutate')) {
  let missed = 0;
  for (const [rule, file, find, repl] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'hr-marks-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
      const f = join(dir, file), s = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
      if (s.split(find).length !== 2) { console.error('✗ stale anchor in ' + file + ': ' + find); missed++; continue; }
      writeFileSync(f, s.replace(find, () => repl));
      const bad = await run(await load(dir), rule);
      if (bad.length && !/threw/.test(bad[0])) console.log('✓ ' + rule + ' catches: ' + (repl.trim() || 'nothing').slice(0, 50) + ' in ' + file);
      else { console.error('✗ ' + rule + ' MISSED ' + find + ' ' + bad.join()); missed++; }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(missed ? 'ground-marks --mutate: ' + missed + ' missed' : 'ground-marks --mutate: all ' + MUTANTS.length + ' caught');
  process.exit(missed ? 1 : 0);
}
const bad = await run(await load(ROOT));
for (const b of bad) console.error('✗ ' + b);
console.log(bad.length ? 'ground-marks: ' + bad.length + ' rule(s) RED' : '✓ ground-marks: ' + Object.keys(RULES).length + ' rules');
process.exit(bad.length ? 1 : 0);
