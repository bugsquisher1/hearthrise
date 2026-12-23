// tests/hunt-core/solid-props.mjs — A PROP IS SOLID TO THE ENGINE, THE HUNT WATCHED AND THE BROWSER CLOSED (lane/solid-props, Tyler 2026-12-09:
// "i like that there is a shed and stuff in wickstead, i do not like the fact that mobs and heros walk through it"). Run by run-all.mjs.
//
// The rule (src/core/hunt-ground.js): the engine's grid blocks every tile a placed prop blocks on the map the client draws (the grid's
// `blocks`, written by tools/grid-blocks.mjs and held to the drawn mask by lintMap's L-BLOCKS). This plays Wickstead on the real settle
// (hr-accrue accrueHunt, fixtures/play-ground.mjs) and reads every tile a unit stands on or steps onto off the settle's track, against the
// prop tiles of the map AS DRAWN: compiled here from the map row and the atlas manifests, never from the grid under test.
//
//   viewed-never-on-a-prop   a lone Ranger at Level 10 (a kiter walks the yards' edges, round the props), 30 min in 10 s settles (the live
//                            view's cut): no hero and no monster ever on a prop tile, while both walk beside props (non-vacuity)
//   closed-never-on-a-prop   the same hunt in 10-minute settles (the browser closed): the same, and it plays the same kills and Level XP
//                            as the watched hunt (one engine)
//   mutants                  the grid's blocks ignored, the engine back on terrain alone (in 30 min: 93 hero and 156 monster steps on a prop)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plant, makeReport, judgeMutants, inMutantBatch, ROOT } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { openManifest } from '../../src/data/world/art-budget.js';
import { casesDone } from '../_mutant-batch.mjs';

const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(import.meta.dirname, 'fixtures', 'play-ground.mjs')).href);
const HG = 'src/core/hunt-ground.js';
const HUNT = 'wickstead';
const CUTS = Object.freeze({ viewed: 10000, closed: 600000 });
const SPAN = 30 * 60000;
/* each side's steps beside a prop (Chebyshev 1) in the half hour: the clean run reads about 1,800 in all; under these the run never met a prop */
const NEAR_MIN = 100;

/* THE PROP TILES AS DRAWN: the compiled collision mask of the map row (atlas classes and footprints) on ground that does not block by itself */
async function propTiles() {
  const V = sourceQuery(ROOT);
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href + V);
  const [{ mapRowOf }, { compileMap }, { MATERIALS, OPEN_CLASSES }, { ATLAS_SETS }, { groundOfHunt }] = await Promise.all([
    imp('src/data/world/maps/index.js'), imp('src/world/core/map-compile.js'), imp('src/data/world/terrain.js'), imp('src/data/world/atlas-sets.js'), imp('src/data/hunt-grounds.js')]);
  const sprites = {};
  for (const set of ATLAS_SETS) Object.assign(sprites, openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8'))).sprites);
  const map = compileMap(mapRowOf(groundOfHunt(HUNT).map), { materials: MATERIALS, sprites, openClasses: OPEN_CLASSES, lights: {} });
  const prop = new Set(), near = new Set();
  for (let i = 0; i < map.mask.length; i++) { const m = MATERIALS[map.ground[i]]; if (map.mask[i] && m && !m.solid) prop.add(i); }
  for (const i of prop) {
    const x = i % map.w, y = (i - x) / map.w;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) near.add((y + dy) * map.w + x + dx);
  }
  return { w: map.w, prop, near };
}

/* One half hour at one cut: every track step (anchors, joins, spawns and moves) by side, on a prop tile and beside one */
function play(P, T, windowMs) {
  const kind = new Map(), on = { hero: [], mon: [] }, near = { hero: 0, mon: 0 };
  const x = P.run(HUNT, 10, ['ranger'], { spanMs: SPAN, windowMs, onWindow: (w) => {
    for (const [u, row] of Object.entries(w.units || {})) kind.set(Number(u), row[0]);
    for (const s of w.track || []) {
      const side = P.MONSTERS[kind.get(s.u)] ? 'mon' : 'hero', i = s.y * T.w + s.x;
      if (T.prop.has(i)) on[side].push(s.x + ',' + s.y);
      else if (T.near.has(i)) near[side] += 1;
    }
  } });
  return { on, near, kills: x.totals.kills, levelXp: x.totals.levelXp, played: x.playedMs };
}

const memo = new Map();
async function both(root) {
  if (!memo.has(root)) {
    const P = await loadPlay(root), T = await propTiles();
    memo.set(root, Object.fromEntries(Object.entries(CUTS).map(([cut, ms]) => [cut, play(P, T, ms)])));
  }
  return memo.get(root);
}

function neverOnAProp(r, cut) {
  if (process.env.SOLID_PROPS_LOG) console.log('  ' + cut + ': on a prop ' + r.on.hero.length + ' hero / ' + r.on.mon.length + ' monster, beside one ' + r.near.hero + ' / ' + r.near.mon + ', ' + r.kills + ' kills, ' + r.levelXp + ' Level XP');
  if (r.played < SPAN) return 'CONTROL: ' + cut + ', the Ranger played ' + (r.played / 60000).toFixed(1) + ' of 30 min';
  if (r.near.hero < NEAR_MIN || r.near.mon < NEAR_MIN) return 'CONTROL: ' + cut + ', only ' + r.near.hero + ' hero and ' + r.near.mon + ' monster steps beside a prop (want ' + NEAR_MIN + ' each)';
  const said = (side, who) => (r.on[side].length ? r.on[side].length + ' ' + who + ' step(s) on a prop, first at ' + r.on[side][0] : '');
  const bad = [said('hero', 'hero'), said('mon', 'monster')].filter(Boolean);
  return bad.length ? cut + ': ' + bad.join('; ') + ' (the engine walks through what the client draws)' : null;
}

const cases = {
  'viewed-never-on-a-prop': async (root) => neverOnAProp((await both(root)).viewed, 'the hunt watched (10 s settles)'),
  'closed-never-on-a-prop': async (root) => {
    const r = await both(root);
    const w = neverOnAProp(r.closed, 'the browser closed (10 min settles)');
    if (w) return w;
    return r.viewed.kills === r.closed.kills && r.viewed.levelXp === r.closed.levelXp ? null
      : 'the watched and the closed hunt differ: ' + r.viewed.kills + ' / ' + r.closed.kills + ' kills, ' + r.viewed.levelXp + ' / ' + r.closed.levelXp + ' Level XP';
  },
};

const MUTANTS = [
  { name: 'the grid\'s blocks ignored: the engine walks the terrain alone, through the shed and the fences', cases: ['viewed-never-on-a-prop', 'closed-never-on-a-prop'],
    edits: [[HG, 'for (const [x, y, n] of map.blocks || [])', 'for (const [x, y, n] of [])']] },
];

const R = makeReport('hunt-core/solid-props');
const at = process.argv.indexOf('--only');
const only = at > 0 ? new Set(String(process.argv[at + 1] || '').split(',')) : null;

async function allCases(edits, names) {
  const p = plant(edits, PLAY_TREES);
  try {
    const out = [];
    for (const [name, f] of Object.entries(cases)) {
      if (names && !names.includes(name)) continue;
      let w = null;
      try { w = await f(p.root); } catch (e) { w = 'threw ' + (e && e.stack || e); }
      if (w) out.push(name + ': ' + w);
    }
    return out;
  } finally { p.done(); }
}

if (!inMutantBatch()) {
  for (const w of await allCases([], only ? [...only] : null)) R.ok(false, w);
}
casesDone(R);
const picked = MUTANTS.filter((mu) => !only || mu.cases.some((c) => only.has(c)));
const WHYS = await judgeMutants(picked, async (mu) => {
  const w = await allCases(mu.edits, mu.cases);
  /* caught only when EVERY case it names goes red: each path on its own proves the props solid */
  return mu.cases.every((c) => w.some((x) => x.startsWith(c + ': ') && !x.includes('CONTROL'))) ? w.join(' | ') : null;
}, { per: 2 });
picked.forEach((mu, i) => R.ok(caughtBy(WHYS[i]), 'mutant "' + mu.name + '" was NOT caught' + missWhy(WHYS[i])));
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + picked.length + ' mutants caught');
R.finish();
