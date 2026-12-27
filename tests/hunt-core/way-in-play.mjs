// tests/hunt-core/way-in-play.mjs — THE PULL'S WALK ON THE REAL SETTLE, THE HUNT WATCHED AND THE BROWSER CLOSED (lane/combat-fixes-1207,
// Tyler's playtest 2026-12-07: "the tank zigzags while moving"). Run by run-all.mjs. `--only a,b` runs just those cases and their mutants.
//
// The rule (src/core/hunt/pull-cycle.js travel, movement.js wayRound): a melee leader's way in to a pack is planned round the monsters standing
// (when that is no more than six steps longer than the plain way), so he never walks into one on his line, stands out the blocked wait and
// side-steps round it. The unit rules are tests/hunt-core/pull-cycle.mjs full-box-pull and way-round-bounded; this plays it on the real
// settle (hr-accrue accrueHunt, tests/hunt-core/fixtures/play-ground.mjs) in 10 s settles (the hunt watched, the live view's cut) and in
// 10-minute settles (the browser closed, the world through the settle's JSON at every cut).
//
//   tank-way-in          the Thicket four (a tank leads; its boxes open a gap below a full box), 30 min on Steady: the leader stands no
//                        blocked wait on his way in, counted by a planted observer of movement.js's blocked re-plan (19 in 28 pulls
//                        before), and still walks in to a box with a gap (0.6 tiles from its pull tile on the mean, never the first
//                        monster on his line); the watched and the closed hunt answer the same pulls and kills
//                        (on packs in a ring, as closed grounds may still stand them)
//   open-ground          the same four on the Thicket as it stands, its packs spread round their rooms: he rouses a pack where seven or more
//                        can stand round him, never in a doorway (packs-at-rest.mjs PR7 places them for it)
//   stays-with-the-fight four heroes with no tank at Wickstead: none walks round the map to reach a fight whose doorway the pack fills
//   searches-bounded     four Rangers at the Lime Kilns: one whose tile another holds, with no way to its own, looks for it again at the re-aim, not at every
//                        sub-step (security 2026-12-27: the server's cost of that party had risen up to three times)
//   mutants              the rule planted back (tests/_mutant-batch.mjs, a batch a process)
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plant, makeReport, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(import.meta.dirname, 'fixtures', 'play-ground.mjs')).href);
const MV = 'src/core/hunt/movement.js';
const PC = 'src/core/hunt/pull-cycle.js';
const CUTS = Object.freeze({ watched: 10000, closed: 600000 });
const SPAN = 30 * 60000;
/* the leader's mean distance from a box's pull tile at its pulls: 0 walked in through a gap, 2 the ring's edge */
const WALKED_IN = 1.2;
/* the share of pulls that may start in a tight place: he walked right up to one that stood in it */
const TIGHT = 0.1;
/* the farthest a hero may get from where it stood at the pull while that fight lasts: across the widest room */
const STAYS = 20;
/* searches for a tile four Rangers may make in 30 minutes */
const SEARCHES = 700;

/* THE OBSERVER, planted beside every run (never a rule): the travelling leader's blocked re-plan, movement.js tryNextStep's side-step; and
   every search for the nearest tile, movement.js goToNearest */
const OBSERVE = [[MV, '    u.waitMs += sc.dtMs;\n', '    u.waitMs += sc.dtMs;\n'
  + "    if (inst.world.leader === u.id && inst.world.phase === 'travel' && u.waitMs >= HUNT_TUNING.blockedRepathMs && u.goal) globalThis.__wayInSide = (globalThis.__wayInSide || 0) + 1;\n"],
  [MV, 'export function goToNearest(inst, u, goal, veto, slack) {\n', 'export function goToNearest(inst, u, goal, veto, slack) {\n  globalThis.__searches = (globalThis.__searches || 0) + 1;\n']];

/* One hunt on the real settle at one cut: its pulls (each with the tile the hero leading it stood on and the living monsters' tiles, read off
   the track at that instant), kills and the leader's side-steps. */
function play(P, hunt, L, roles, windowMs, leads, ground = null) {
  const pos = new Map(), kind = new Map(), pulls = [];
  let kills = 0;
  globalThis.__wayInSide = 0;
  const isMon = (u) => !!P.MONSTERS[kind.get(u)];
  P.run(hunt, L, roles, { spanMs: SPAN, windowMs, plan: { risk: 'steady', danger: 0 }, fullSet: true, holdLevel: true, ...(ground ? { ground } : {}),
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

/* a pack standing the old way, in a ring round its pull tile (roles.mjs ringed): the way in to a box is read on it */
const RING = [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, 1], [1, -1], [-1, 1]];
const ringed = (g) => ({ ...g, pockets: g.pockets.map((pk) => { const at = (l) => l && l.map((s, i) => ({ ...s, x: pk.pull[0] + RING[i][0], y: pk.pull[1] + RING[i][1] })); return { ...pk, spread: false, spawns: at(pk.spawns), pack: at(pk.pack) }; }) });

const cases = {
  'tank-way-in': async (root) => {
    const P = await loadPlay(root);
    const { HUNT_GROUNDS } = await import(pathToFileURL(join(root, 'src/data/hunt-grounds.js')).href);
    const g = HUNT_GROUNDS.meadowbrook_thicket;
    const out = {};
    for (const [cut, ms] of Object.entries(CUTS)) {
      const r = out[cut] = play(P, g.id, 12, ['tank', 'melee_dps', 'ranger', 'healer'], ms, 'tank', ringed(g));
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
  'open-ground': async (root) => {
    const P = await loadPlay(root), at = (p) => import(pathToFileURL(join(root, p)).href);
    const { HUNT_GROUNDS } = await at('src/data/hunt-grounds.js'), { huntGroundOf } = await at('src/core/hunt-ground.js'), { walkable } = await at('src/core/hunt/grid.js');
    const g = HUNT_GROUNDS.meadowbrook_thicket, { grid } = huntGroundOf(g.hunt), out = {};
    for (const [cut, ms] of Object.entries(CUTS)) {
      const r = out[cut] = play(P, g.id, 12, ['tank', 'melee_dps', 'ranger', 'healer'], ms, 'tank');
      const pulls = r.pulls.filter((p) => p.lead && g.pockets[p.pocket].spread), tight = pulls.filter((p) => RING.filter(([dx, dy]) => walkable(grid, p.lead[0] + dx, p.lead[1] + dy)).length < 7);
      if (process.env.WAY_IN_LOG) console.log('  open-ground ' + cut + ': ' + pulls.length + ' pulls, ' + tight.length + ' in a tight place ' + JSON.stringify(tight.map((p) => [p.pocket, ...p.lead])));
      if (pulls.length < 10) return 'CONTROL: ' + cut + ', 30 min of the Thicket four pulled ' + pulls.length + ' spread packs';
      if (tight.length > TIGHT * pulls.length) return cut + ': ' + tight.length + ' of ' + pulls.length + ' spread packs were pulled where fewer than seven can stand round the leader';
    }
    return same(out.watched, out.closed) ? null : 'the watched and the closed hunt differ: ' + out.watched.pulls.length + ' / ' + out.closed.pulls.length + ' pulls';
  },
  'stays-with-the-fight': async (root) => {
    const P = await loadPlay(root), HEROES = ['ranger', 'mage', 'healer'], out = {};
    for (const [cut, ms] of Object.entries(CUTS)) {
      const kind = new Map(), track = [], fights = [], kills = [];
      P.run('wickstead', 12, ['ranger', 'healer', 'ranger', 'mage'], { spanMs: SPAN, windowMs: ms, plan: { risk: 'steady', danger: 60 }, holdLevel: true, onWindow: (w) => {
        for (const [u, row] of Object.entries(w.units || {})) kind.set(Number(u), row[0]);
        track.push(...(w.track || []));
        for (const e of w.events || []) { if (e.type === 'pull') fights.push([e.atMs, e.atMs]); if (e.type === 'kill' && fights.length) { fights[fights.length - 1][1] = e.atMs; kills.push(e.atMs); } }
      } });
      if (fights.length < 10) return 'CONTROL: ' + cut + ', 30 min of a four with no tank pulled ' + fights.length + ' times';
      const walks = track.filter((s) => HEROES.includes(kind.get(s.u))).sort((a, b) => a.atMs - b.atMs);
      let far = 0, last = new Map();
      for (const [from, to] of fights) for (const s of walks) {
        if (s.atMs < from || s.atMs > to) continue;
        const was = last.get(s.u) || { from: 0, at: [s.x, s.y] };
        if (was.from !== from) last.set(s.u, { from, at: [s.x, s.y] }); else far = Math.max(far, cheb([s.x, s.y], was.at));
      }
      out[cut] = kills.join();
      if (process.env.WAY_IN_LOG) console.log('  stays-with-the-fight ' + cut + ': ' + fights.length + ' fights, ' + kills.length + ' kills, the farthest a hero walked in one ' + far);
      if (far > STAYS) return cut + ': a hero walked ' + far + ' tiles away from where it stood when the fight began (' + STAYS + ')';
    }
    return out.watched === out.closed ? null : 'the watched and the closed hunt kill at different times';
  },
  'searches-bounded': async (root) => {
    const P = await loadPlay(root), { DANGER_GROUNDS } = await import(pathToFileURL(join(root, 'src/data/danger.js')).href), row = DANGER_GROUNDS.lime_kilns, out = {};
    for (const [cut, ms] of Object.entries(CUTS)) {
      let kills = 0;
      globalThis.__searches = 0;
      P.run('lime_kilns', row.refLevel, ['ranger', 'ranger', 'ranger', 'ranger'], { spanMs: SPAN, windowMs: ms, plan: { risk: 'steady', danger: row.floorStep },
        onWindow: (w) => { for (const e of w.events || []) if (e.type === 'kill') kills++; } });
      out[cut] = [kills, globalThis.__searches];
      if (process.env.WAY_IN_LOG) console.log('  searches-bounded ' + cut + ': ' + kills + ' kills, ' + globalThis.__searches + ' searches');
      if (kills < 50 || !globalThis.__searches) return 'CONTROL: ' + cut + ', four Rangers killed ' + kills + ' in 30 min and searched ' + globalThis.__searches + ' times';
      if (globalThis.__searches > SEARCHES) return cut + ': four Rangers searched for a tile ' + globalThis.__searches + ' times in 30 min (' + SEARCHES + ')';
    }
    return out.watched[0] === out.closed[0] ? null : 'the watched and the closed hunt killed ' + out.watched[0] + ' / ' + out.closed[0];
  },
};

const MUTANTS = [
  { name: 'a Ranger on a shared tile looks for its own at every sub-step', cases: ['searches-bounded'],
    edits: [['src/core/hunt/roles.js', '    if (!h.spot) h.aiMs = AI_REPATH_MS.kite;\n', '']] },
  { name: 'the way in is planned through the pack (Tyler 12-07: the tank zigzags)', cases: ['tank-way-in'],
    edits: [[PC, '  if (rounds) wayRound(inst, k, g[0], g[1], 2 * HUNT_TUNING.blockedAvoidRadius);', '  if (rounds) setGoal(inst, k, g[0], g[1]);']] },
  { name: 'a spread pack is pulled the moment it sees him, in the doorway too', cases: ['open-ground'],
    edits: [[PC, 'if (near <= 1 || (near < Infinity && cheb(k, mid) <= HUNT_TUNING.packNotice && roomAt(inst, p, k.x, k.y) >= ROOM_MAX))', 'if (near < Infinity)']] },
  { name: 'the way that keeps out of melee is taken however long it is', cases: ['stays-with-the-fight'],
    edits: [['src/core/hunt/roles.js', 'inMelee, SURROUND.wayRound);', 'inMelee);'], [PC, '(!pk.spread || near <= 1 || roomAt(inst, p, k.x, k.y) >= ROOM_MAX)', 'true']] },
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
casesDone(R);
const picked = MUTANTS.filter((mu) => !only || mu.cases.some((c) => only.has(c)));
const WHYS = await judgeMutants(picked, async (mu) => {
  const w = await allCases(mu.edits, mu.cases);
  return w.find((x) => mu.cases.some((c) => x.startsWith(c + ': '))) || null;
}, { per: 2 });
picked.forEach((mu, i) => R.ok(caughtBy(WHYS[i]), 'mutant "' + mu.name + '" was NOT caught' + missWhy(WHYS[i])));
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + picked.length + ' mutants caught');
R.finish();
