// tests/hunt-core/way-in-play.mjs — THE PULL'S WALK ON THE REAL SETTLE, THE HUNT WATCHED AND THE BROWSER CLOSED (lane/combat-fixes-1207,
// Tyler's playtest 2026-12-07: "the tank zigzags while moving", "Sewer shooters should pull from their weapon range"). Run by run-all.mjs.
// `--only a,b` runs just those cases and their mutants.
//
// The rules (src/core/hunt/pull-cycle.js travel): the leader's way in to a pack is planned round the monsters standing, so he never walks
// into one on his line, stands out the blocked wait and side-steps round it; a kiting leader pulls the moment a monster of the pack is in
// its shot (kiterPulls), not at its distance + 1. The unit rules are tests/hunt-core/pull-cycle.mjs full-box-pull and kiter-pulls-from-range;
// these play them on the real settle (hr-accrue accrueHunt, tests/hunt-core/fixtures/play-ground.mjs), each in 10 s settles (the hunt
// watched, the live view's cut) and in 10-minute settles (the browser closed, the world through the settle's JSON at every cut).
//
//   tank-way-in          the Thicket four (a tank leads; its boxes open a gap below a full box), 30 min on Steady: the leader stands no
//                        blocked wait on his way in, counted by a planted observer of movement.js's blocked re-plan (19 in 28 pulls
//                        before), and still walks in to a box with a gap (0.6 tiles from its pull tile on the mean, never the first
//                        monster on his line); the watched and the closed hunt answer the same pulls and kills
//   bow-pulls-from-range a lone bow on the Glade, 30 min on Steady: at its pulls the pack stood farther than its distance + 1 on the mean
//                        (4.5 tiles; 3.3 before, when it walked in to its distance + 1), never past its range; watched and closed alike
//   mutants              each rule planted back (tests/_mutant-batch.mjs, a batch a process)
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plant, makeReport, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';

const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(import.meta.dirname, 'fixtures', 'play-ground.mjs')).href);
const MV = 'src/core/hunt/movement.js';
const PC = 'src/core/hunt/pull-cycle.js';
const CUTS = Object.freeze({ watched: 10000, closed: 600000 });
const SPAN = 30 * 60000;
/* the leader's mean distance from a box's pull tile at its pulls: 0 walked in through a gap, 2 the ring's edge */
const WALKED_IN = 1.2;

/* THE OBSERVER, planted beside every run (never a rule): the travelling leader's blocked re-plan, movement.js tryNextStep's side-step */
const OBSERVE = [[MV, '    u.waitMs += sc.dtMs;\n', '    u.waitMs += sc.dtMs;\n'
  + "    if (inst.world.leader === u.id && inst.world.phase === 'travel' && u.waitMs >= HUNT_TUNING.blockedRepathMs && u.goal) globalThis.__wayInSide = (globalThis.__wayInSide || 0) + 1;\n"]];

/* One hunt on the real settle at one cut: its pulls (each with the tile the hero leading it stood on and the living monsters' tiles, read off
   the track at that instant), kills and the leader's side-steps. */
function play(P, hunt, L, roles, windowMs, leads) {
  const pos = new Map(), kind = new Map(), pulls = [];
  let kills = 0;
  globalThis.__wayInSide = 0;
  const isMon = (u) => !!P.MONSTERS[kind.get(u)];
  P.run(hunt, L, roles, { spanMs: SPAN, windowMs, plan: { risk: 'steady', danger: 0 }, fullSet: true, holdLevel: true,
    onWindow: (w) => {
      for (const [u, row] of Object.entries(w.units || {})) kind.set(Number(u), row[0]);
      /* the track and the events in time order, so a pull reads every unit where it stood at that instant */
      const rows = [...(w.track || []).map((s) => ({ t: s.atMs, k: 0, s })), ...(w.events || []).map((e) => ({ t: e.atMs, k: 1, e }))].sort((a, b) => a.t - b.t || a.k - b.k);
      for (const r of rows) {
        if (r.s) { pos.set(r.s.u, [r.s.x, r.s.y]); continue; }
        const e = r.e;
        if (e.type === 'kill' && isMon(e.t)) { kills++; pos.delete(e.t); }
        if (e.type === 'pull') {
          const lead = [...pos.keys()].find((u) => kind.get(u) === leads);
          pulls.push({ at: e.atMs, pocket: e.pocket, lead: pos.get(lead), mons: [...pos].filter(([u]) => isMon(u)).map(([, p]) => p) });
        }
      }
    } });
  return { pulls, kills, side: globalThis.__wayInSide };
}
const cheb = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
const same = (a, b) => a.kills === b.kills && a.pulls.length === b.pulls.length && a.pulls.every((p, i) => p.at === b.pulls[i].at && p.pocket === b.pulls[i].pocket);

const cases = {
  'tank-way-in': async (root) => {
    const P = await loadPlay(root);
    const { HUNT_GROUNDS } = await import(pathToFileURL(join(root, 'src/data/hunt-grounds.js')).href);
    const g = HUNT_GROUNDS.meadowbrook_thicket;
    const out = {};
    for (const [cut, ms] of Object.entries(CUTS)) {
      const r = out[cut] = play(P, g.id, 12, ['tank', 'melee_dps', 'ranger', 'healer'], ms, 'tank');
      if (r.pulls.length < 10) return 'CONTROL: ' + cut + ', 30 min of the Thicket four pulled ' + r.pulls.length + ' times';
      if (r.side) return cut + ': the leader walked into a monster on his way in, stood the blocked wait and side-stepped ' + r.side + ' times in ' + r.pulls.length + ' pulls';
      /* ...and still walks in to the box where its ring has a gap (Tyler 10-18: a pull fits a full box round the tank), as he did before,
         never pulling from the first monster on his line: the mean of his distance from the pulled pocket's pull tile */
      const at = r.pulls.filter((p) => p.lead && g.pockets[p.pocket].pull).map((p) => cheb(p.lead, g.pockets[p.pocket].pull));
      const mean = at.reduce((a, d) => a + d, 0) / Math.max(1, at.length);
      if (process.env.WAY_IN_LOG) console.log('  tank-way-in ' + cut + ': ' + r.pulls.length + ' pulls, ' + r.kills + ' kills, from the pull tile ' + mean.toFixed(2) + ' ' + JSON.stringify(at));
      if (at.length < 10 || mean > WALKED_IN) return cut + ': the leader pulled ' + mean.toFixed(2) + ' tiles from the box\'s pull tile on the mean (' + at.length + ' pulls), not walked in (' + WALKED_IN + ')';
    }
    return same(out.watched, out.closed) ? null : 'the watched and the closed hunt differ: ' + out.watched.pulls.length + ' / ' + out.closed.pulls.length + ' pulls, '
      + out.watched.kills + ' / ' + out.closed.kills + ' kills';
  },

  'bow-pulls-from-range': async (root) => {
    const P = await loadPlay(root);
    const { ROLE_DEFAULTS } = await import(pathToFileURL(join(root, 'src/data/rule-subjects.js')).href);
    const { HUNT_ROLES } = await import(pathToFileURL(join(root, 'src/data/hunt-roles.js')).href);
    const dist = ROLE_DEFAULTS.ranger.dist, range = HUNT_ROLES.ranger.range;
    const out = {};
    for (const [cut, ms] of Object.entries(CUTS)) {
      const r = out[cut] = play(P, 'mosslight_glade', 24, ['ranger'], ms, 'ranger');
      /* at each pull: the bow and the nearest monster standing, Chebyshev, from the track */
      const near = r.pulls.filter((p) => p.lead && p.mons.length).map((p) => Math.min(...p.mons.map((m) => cheb(m, p.lead))));
      if (near.length < 8) return 'CONTROL: ' + cut + ', 30 min of a lone bow on the Glade read ' + near.length + ' pulls';
      const mean = near.reduce((a, d) => a + d, 0) / near.length;
      if (process.env.WAY_IN_LOG) console.log('  bow-pulls-from-range ' + cut + ': ' + r.pulls.length + ' pulls, ' + r.kills + ' kills, nearest ' + mean.toFixed(2) + ' ' + JSON.stringify(near));
      if (Math.max(...near) > range) return cut + ': a pull with the pack ' + Math.max(...near) + ' tiles off, past the bow\'s range ' + range;
      if (!(mean > dist + 1)) return cut + ': the bow pulled with the pack ' + mean.toFixed(2) + ' tiles off on the mean, at its distance + 1 (' + (dist + 1) + '), not from its shot';
    }
    return same(out.watched, out.closed) ? null : 'the watched and the closed hunt differ: ' + out.watched.pulls.length + ' / ' + out.closed.pulls.length + ' pulls, '
      + out.watched.kills + ' / ' + out.closed.kills + ' kills';
  },
};

const MUTANTS = [
  { name: 'the way in is planned through the pack (Tyler 12-07: the tank zigzags)', cases: ['tank-way-in'],
    edits: [[PC, '  setGoal(inst, k, g[0], g[1], (x, y) => inst.occ.mon.has(tileKey(inst.grid, x, y)));', '  setGoal(inst, k, g[0], g[1]);']] },
  { name: 'a kiter pulls from its distance + 1 (Tyler 12-07: the Sewer\'s shooters)', cases: ['bow-pulls-from-range'],
    edits: [[PC, '  return row && !row.melee ? inRange(inst, k, m) : cheb(m, k) <= k.dist + 1;', '  return cheb(m, k) <= k.dist + 1;']] },
];

const R = makeReport('hunt-core/way-in-play');
const at = process.argv.indexOf('--only');
const only = at > 0 ? new Set(String(process.argv[at + 1] || '').split(',')) : null;

async function allCases(edits, names) {
  const p = plant([...OBSERVE, ...edits], PLAY_TREES);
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
const picked = MUTANTS.filter((mu) => !only || mu.cases.some((c) => only.has(c)));
const WHYS = await judgeMutants(picked, async (mu) => {
  const w = await allCases(mu.edits, mu.cases);
  return w.find((x) => mu.cases.some((c) => x.startsWith(c + ': '))) || null;
}, { per: 2 });
picked.forEach((mu, i) => R.ok(caughtBy(WHYS[i]), 'mutant "' + mu.name + '" was NOT caught' + missWhy(WHYS[i])));
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + picked.length + ' mutants caught');
R.finish();
