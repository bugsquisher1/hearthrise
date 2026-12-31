// tests/hunt-core/roles.mjs — src/core/hunt/roles.js + src/data/hunt-roles.js (spec §3.2 #1-10; parity RO-01..18).
// Run by run-all.mjs.
import { suite, H, E, inst2, sc2, run, world, groundRow } from './fixtures/h2.js';
import { loopCellar } from './fixtures/play-ground.mjs';

const R = 'src/core/hunt/roles.js';
const aggro0 = () => [{ aggro: true, holder: 1 }, { aggro: false, holder: null }, { aggro: false, holder: null }];
const fight = (M, units, o) => inst2(M, world(M, units, Object.assign({ phase: 'fight', leader: 1, packs: aggro0() }, o || {})));
const place = (M, inst) => { M.movement.occupancy(inst); const sc = sc2(M, 1); M.targeting.chooseTargets(inst, sc); M.roles.positionHeroes(inst, sc); return sc; };
const gapOf = (inst, x, y) => Math.min(...inst.world.units.filter((u) => u.side === 'mon' && u.alive).map((m) => Math.max(Math.abs(m.x - x), Math.abs(m.y - y))));

/* A room with one free tile beside the monster at (5,3) that nobody can walk to: (6,4), walled in on
   every side and cut off from the monster's own tile by the two walls a diagonal step would clip. It is
   the free tile NEAREST (straight line) to a hero coming from the south-east. */
const NOTCH = Object.freeze([
  '############', // 0
  '#..........#', // 1
  '#..........#', // 2
  '#....M##...#', // 3
  '#....#.#...#', // 4  (6,4): the unreachable tile
  '#....###...#', // 5
  '#..........#', // 6
  '#..........#', // 7
  '#..........#', // 8
  '############', // 9
]);

/*
 * A PULL OF 8 ON A REAL GROUND (the production grid both runtimes build: src/core/hunt-ground.js huntGroundOf),
 * played on the one engine (world-step.js stepSwing). A lone tank that never kills (acc 0) and a pack that never
 * dies, so the box is the ground's and the pathing's alone. `at`: the tank engages from that tile (the pack is on
 * him at once, as pull-cycle.js startPull leaves it); null: he walks the route and pulls as the cycle does.
 * Answers the occupied neighbours (the pack's monsters beside him) from 10 to 30 s after the pull (mean, min), his
 * tile and its room (roles.js roomAt) at the pull and at 30 s, and whether the pack ever reset (a leash break).
 */
/* a ground whose packs stand in the ring round their pull tile, not round the room (grounds/dens.js, 2026-12-27): the corners below are read against one
   (the channel room's round (30, 28), where its two bats stood when its corner was measured) */
const RING = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
const ringed = (g) => ({ ...g, pockets: g.pockets.map((pk, p) => { const at0 = g.id === 'millrace_sewer' && p === 2 ? [30, 28] : pk.pull, at = (l) => l && l.map((s, i) => ({ ...s, x: at0[0] + RING[i][0], y: at0[1] + RING[i][1] })); return pk.spread ? { ...pk, spread: false, pack: at(pk.pack), spawns: at(pk.spawns) } : pk; }) });
function boxFight(M, gid, p, at, o = {}) {
  const { ground: row, grid } = M.hg.huntGroundOf(M.grounds.HUNT_GROUNDS[gid].hunt), ground = row.rooms === true ? loopCellar(row) : o.asPlaced ? row : ringed(row);   // (the cellar's corners, with packs that stand from the start)
  const hero = { role: 'tank', maxHp: 1e9, hp: 1e9, acc: 0, maxHit: 0, def: 1e6, element: '' };
  if (o.chase === false) hero.settings = { chase: false, dist: 1 };
  const w = M.hs.newHuntWorld(ground, grid, [hero], { density: o.density || 8 });
  const k = w.units[0];
  for (const m of w.units) if (m.side === 'mon') { m.hp = 1e9; m.maxHp = 1e9; }
  /* only P's pack stands: an undying pack on his way would be pulled there (pull-cycle.js packOnTheWay) and never fall */
  w.units = w.units.filter((u) => u.side !== 'mon' || u.pocket === p);
  w.packs.forEach((pk, q) => { if (q !== p) Object.assign(pk, { alive: false, respawnAtMs: 1e15 }); });
  w.routeIdx = ground.route.indexOf(p);
  if (at) {
    k.x = k.fx = at[0]; k.y = k.fy = at[1];
    w.phase = 'fight'; w.leader = k.id; w.packs[p].aggro = true; w.packs[p].holder = k.id;
    for (const m of w.units) if (m.side === 'mon' && m.pocket === p) m.target = k.id;
  }
  const heroes = { [k.id]: { hs: M.AR.newHuntSession({ id: 'open-ground', huntFromMs: 0, purse: 1e9 }), slots: M.conditions.heroSlots([], null), actionSet: 'hunt', range: 1, ammo: null } };
  const inst = { world: w, ground, grid };
  const room = (x, y) => M.roles.roomAt(inst, p, x, y);
  let last = at ? [at[0], at[1]] : [k.x, k.y]; let from = at ? last : null; let pulled = at ? 0 : -1;
  const seen = []; let reset = false;
  for (let s = 0; s < 200 && (pulled < 0 || s - pulled < 15); s++) {
    const r = M.worldstep.stepSwing(w, { ground, grid, heroes, swingMs: 2000, atMs: s * 2000, rng: M.rng.createRng(M.rng.hashSeed('open-ground', gid, p, s)) });
    const pull = r.events.find((e) => e.type === 'pull' && e.pocket === p);
    for (const st of r.track) if (st.u === k.id && (!pull || from || st.atMs < pull.atMs)) last = [st.x, st.y];
    if (pull && !from) { from = last; pulled = s; for (const st of r.track) if (st.u === k.id) last = [st.x, st.y]; }
    if (r.events.some((e) => e.type === 'pack_reset')) reset = true;
    if (pulled >= 0 && s - pulled >= 5) seen.push(w.units.filter((m) => m.side === 'mon' && m.alive && m.pocket === p && Math.max(Math.abs(m.x - k.x), Math.abs(m.y - k.y)) <= 1).length);
  }
  if (!from) return { error: gid + ' P' + p + ': no pull in 400 s' };
  return { mean: seen.reduce((a, b) => a + b, 0) / Math.max(1, seen.length), min: Math.min(...seen), from, to: [k.x, k.y],
    roomFrom: room(from[0], from[1]), roomTo: room(k.x, k.y), reset };
}

/*
 * DOES A GROUND HIDE THE TANK FROM THE HEALER (the outside combat review 2026-12-23, section 3.4)? One pull of pocket `p` at `density` on the
 * real ground, a four of `roles` in seat order that never kills against a pack that never dies: from 6 s to 30 s after the pull, how many of the
 * swings end with the tank out of the healer's reach (its range, in sight: abilities.js inReach). { n, hidden, at: [healer, tank] tiles }.
 */
function hiddenTank(M, gid, p, roles, density, dist) {
  const { ground, grid } = M.hg.huntGroundOf(M.grounds.HUNT_GROUNDS[gid].hunt);
  const w = M.hs.newHuntWorld(ground, grid, roles.map((role) => ({ role, maxHp: 1e9, hp: 1e9, acc: 0, maxHit: 0, def: 1e6, element: '' })), { density });
  for (const m of w.units) if (m.side === 'mon') { m.hp = 1e9; m.maxHp = 1e9; }
  w.units = w.units.filter((u) => u.side !== 'mon' || u.pocket === p);
  w.packs.forEach((pk, q) => { if (q !== p) Object.assign(pk, { alive: false, respawnAtMs: 1e15 }); });
  w.routeIdx = ground.route.indexOf(p);
  if (ground.rooms === true) w.phaseMs = 0;   // (no lesson at the door: these four have no bar)
  const hs = w.units.filter((u) => u.side === 'hero');
  const heroes = Object.fromEntries(hs.map((k) => [k.id, { hs: M.AR.newHuntSession({ id: 'hidden-tank', huntFromMs: 0, purse: 1e9 }),
    slots: M.conditions.heroSlots([], null), actionSet: 'hunt', range: M.roleData.HUNT_ROLES[k.role].range, ammo: null }]));
  const heal = hs.find((u) => u.role === 'healer'); const tank = hs.find((u) => u.role === 'tank');
  heal.dist = dist;
  const out = { n: 0, hidden: 0, at: null };
  let walked = false;
  for (let s = 0, pulled = -1; s < 200 && (pulled < 0 || s - pulled < 15); s++) {
    const r = M.worldstep.stepSwing(w, { ground, grid, heroes, swingMs: 2000, atMs: s * 2000, rng: M.rng.createRng(M.rng.hashSeed('hidden-tank', gid, p, s)) });
    if (pulled < 0 && r.events.some((e) => e.type === 'pull')) pulled = s;
    if (pulled < 0 || s - pulled < 3 || w.phase !== 'fight') continue;
    out.n++;
    const sees = (u) => M.abilities.inReach({ grid }, u, M.roleData.HUNT_ROLES.healer.range, tank);
    /* (one read on its way to a tile that reaches him is a walk, not a wall: at Distance 3 it comes 2 tiles farther in from the Pyre
       Field's P5 door. Two reads in a row are hidden, walking or not. From 5 too since 2026-12-27: the tank steps to open ground
       as a pack comes at him from round its room) */
    const walks = !!heal.goal && heal.path.length > 0 && sees({ x: heal.goal[0], y: heal.goal[1] });
    if (sees(heal)) { walked = false; continue; }
    if (walks && !walked) { walked = true; continue; }
    out.hidden++; out.at = [[heal.x, heal.y], [tank.x, tank.y]];
  }
  return out;
}

/* A room with a wall two tiles wide south of the tank's box: from HEALER_SPOT the healer sees the monster at (7,3), 4.1 tiles off, and the
   wall stands between it and the tank at (5,3). */
const WALLED = Object.freeze([
  '##############', // 0
  '#............#', // 1
  '#............#', // 2
  '#....T.M.....#', // 3
  '#....##......#', // 4
  '#............#', // 5
  '#............#', // 6
  '#.......h....#', // 7
  '#............#', // 8
  '##############', // 9
]);
/* The same room, the tank shut in a cell nobody outside can see into. */
const CELLED = Object.freeze(WALLED.map((r, y) => (y >= 2 && y <= 4 ? r.slice(0, 4) + (y === 3 ? '#T#' : '###') + r.slice(7) : r)));
const HEALER_SPOT = Object.freeze([8, 7]);

/* THE RING IN A DOORWAY: a hero ('h') that no monster is on, beside two of the ring round the tank, the ring open north and south of him. The
   straight way from the alcove to the room behind leads through his own tile. */
const RING_ROOM = Object.freeze([
  '##############', // 0
  '#............#', // 1
  '#............#', // 2
  '#.M.M........#', // 3
  '#.MTM........#', // 4
  '#.M.M........#', // 5
  '###h##########', // 6
  '##############', // 7
]);
/* the alcove one tile deeper; open to the east; the room behind too small to stand in; a way out whose first tile a seventh monster is beside */
const RING_DEEP = Object.freeze(RING_ROOM.map((r, y) => (y === 7 ? '###.##########' : r)));
const RING_OPEN = Object.freeze(RING_ROOM.map((r, y) => (y === 6 ? '###h.........#' : r)));
const RING_TIGHT = Object.freeze(RING_DEEP.map((r, y) => (y < 3 ? '##############' : r.slice(0, 5) + '#########')));
const RING_PAST = Object.freeze([...RING_ROOM.slice(0, 7), '###..#########', '##M..#########', '##############']);

/* THE HEALER IN THE CORRIDOR (Bellstone Cut, 2026-12-23): 'h' seven tiles from its target, the tank beside it just out of reach, and a monster
   in the corridor between. One tile, off its band and clear of that monster, reaches both: the nook at (6,9), seen from over the water ('~',
   no floor, no wall). Without the nook the only way to a tile that reaches the tank runs past the monster; with him in a cell across the room there is none. */
const CORRIDOR = Object.freeze([
  '##############', // 0
  '#............#', // 1
  '#............#', // 2
  '#..TM........#', // 3
  '#............#', // 4
  '#............#', // 5
  '###...########', // 6
  '###...########', // 7
  '###.M.~#######', // 8
  '###....#######', // 9
  '###.h..#######', // 10
  '##############', // 11
]);
const CORRIDOR_SHUT = Object.freeze(CORRIDOR.map((r, y) => (y === 9 ? '###...########' : r)));
const CORRIDOR_CELL = Object.freeze(CORRIDOR_SHUT.map((r, y) => (y >= 1 && y <= 3 ? r.slice(0, 10) + (y === 2 ? '#T##' : '####') : r)));

/* The open-ground cases (Tyler + Andy 2026-10-25), all at density 8 on the real maps. `was`: the box today's
   engine gave before the fix (the "plants wherever the pull leaves him" mutant below plays it), for the print. */
const OPEN_CASES = Object.freeze([
  ['mill_cellar', 0, null, 'the cellar\'s first pull, his back on the pack area\'s edge', 7],
  ['millrace_sewer', 1, null, 'the Sewer\'s slime room, pulled from the corridor mouth', 5],
  ['meadowbrook_thicket', 1, [17, 1], 'back to the Birch Glade\'s north wall', 5],
  ['coppercap_warrens', 3, [52, 36], 'back to the Coal Gallery\'s south wall', 5],
  ['mill_cellar', 1, [4, 4], 'the cellar\'s north-west corner', 4],
  ['millrace_sewer', 2, [33, 24], 'the channel room\'s corner pocket (six walls)', 3],
  ['coppercap_warrens', 3, [55, 36], 'the Coal Gallery\'s south-east corner (five walls)', 3],
  /* lane/ring-dance: with one claim a tile the slime room's pull no longer walks him past better ground, so "he steps to the best tile in
     reach even when it is worse than his own" is read here (it walks him out to room 51 and a box of 2) */
  ['millrace_sewer', 2, [26, 32], 'the channel room, engaged by its wall (room 51)', 6],
]);

/* the packs a party meets on `g`: every one, or on a ground of rooms the party's own */
const partyRoute = (g) => new Set(g.route);

const cases = {
  /* THE OPEN GROUND (Tyler + Andy 2026-10-25: "we need to fix pathing so that the tank doesn't stand next to the
     wall. During an 8 box it ruins the whole point"). A pull of 8 by a wall, in a corner, against the pack area's
     edge or at a corridor mouth: within 30 s at least 7 of the tank's 8 neighbours hold a monster of his pack,
     he never left the pack area (no reset) and never stood on worse ground than he engaged on. Where no tile in
     reach has more room (the Warrens' Copper Face, its pull tile's 7 the best there is) he holds where he pulled,
     as he does when his box takes the whole pull (density 5) and with Chase off. */
  'tank-plants-on-open-ground': (M) => {
    const line = [];
    for (const [gid, p, at, what, was] of OPEN_CASES) {
      const r = boxFight(M, gid, p, at);
      if (r.error) return r.error;
      line.push(gid + ' P' + p + ' ' + was + ' -> ' + r.mean.toFixed(1));
      const where = gid + ' P' + p + ' (' + what + ', engaged at ' + r.from + ')';
      if (r.reset) return where + ': the pack reset (the tank left its area)';
      if (r.mean < 7) return where + ': only ' + r.mean.toFixed(1) + ' of the 8 tiles round the tank held a monster (10-30 s), standing at ' + r.to + ' (room ' + r.roomTo + ')';
      if (r.roomTo < r.roomFrom) return where + ': he walked into worse ground: room ' + r.roomFrom + ' at ' + r.from + ', ' + r.roomTo + ' at ' + r.to;
    }
    console.log('    open ground, occupied of 8 (before -> after): ' + line.join(' | '));
    /* as they are placed, met where the route brings him in: a pack from round its room still makes its box, never in the doorway (tools/packs-at-rest.mjs PR7).
       (Krell's Hold's first two and its fifth hold shooters, who come no nearer than they shoot) */
    for (const g of Object.values(M.grounds.OPEN_GROUNDS)) for (const [p, pk] of g.pockets.entries()) {
      if (!pk.spread || (g.id === 'krells_hold' && [0, 1, 4].includes(p))) continue;
      const r = boxFight(M, g.id, p, null, { asPlaced: true });
      if (r.error || r.reset || r.mean < 7) return g.id + ' P' + p + ' as placed: ' + (r.error || (r.reset ? 'the pack reset' : 'a box of ' + r.mean.toFixed(1) + ', met at ' + r.from + ', standing at ' + r.to));
    }
    const best = boxFight(M, 'coppercap_warrens', 1, null);
    if (best.error) return best.error;
    if (String(best.to) !== String(best.from) || best.min < 7) return 'the Copper Face (the best in reach is his own tile): engaged at ' + best.from + ', stood at ' + best.to + ', box ' + best.mean.toFixed(1) + ' (min ' + best.min + ')';
    const fits = boxFight(M, 'mill_cellar', 0, null, { density: 5 });
    if (fits.error) return fits.error;
    if (String(fits.to) !== String(fits.from) || fits.min < 5) return 'a pull of 5 his box takes: he moved from ' + fits.from + ' to ' + fits.to + ' (box ' + fits.mean.toFixed(1) + ')';
    const still = boxFight(M, 'mill_cellar', 1, [4, 4], { chase: false });
    return String(still.to) === '4,4' ? null : 'Chase off: the tank walked from the corner to ' + still.to;
  },
  /* SECONDARY HERO PATHING (Andy 2026-10-21: "if it hesitates choosing a spot (diagonal or moves after
     killing maybe) the secondary player just stands there"). A Melee hero walks to a free tile beside its
     target it can REACH (heroes pass through heroes; a monster blocks), and hits it. */
  'melee-reaches-a-free-tile': (M) => {
    const grid = M.grid.makeGrid(12, 10, (x, y) => NOTCH[y][x] !== '#', (x, y) => NOTCH[y][x] === '#');
    const ground = groundRow({ start: [[1, 1], [2, 1]], route: [0],
      pockets: [{ room: [1, 1, 10, 8], spawns: [{ monster: 'rat', x: 5, y: 3 }] }] });
    const k = H(M, 1, 4, 3, 'tank');
    const d = H(M, 2, 9, 6, 'melee_dps', { tmode: 'nearest' });
    const m = E(M, 3, 0, 5, 3, 1, { hp: 5000, maxHp: 5000 });
    const w = world(M, [k, d, m], { phase: 'fight', leader: 1, leaderLast: 3, packs: [{ aggro: true, holder: 1 }] });
    const inst = { world: w, ground, grid, occ: null, makeUnit: M.worldstate.makeUnit };
    const sc = sc2(M, 1);
    run(M, inst, 80, sc);
    if (Math.max(Math.abs(d.x - 5), Math.abs(d.y - 3)) > 1) return 'after 8 s the second hero stands at ' + d.x + ',' + d.y + ' (goal ' + JSON.stringify(d.goal) + '), not beside its target';
    return sc.events.some((e) => (e.type === 'dmg' || e.type === 'miss') && e.u === 2) ? null : 'the second hero reached its target but never swung';
  },
  /* NO LAP OF THE MAP (2026-12-23, ring-dance.mjs in the Unmarked Catacombs): a one-wide corridor that comes round on itself, the tank in it with
     a monster on each side. The hero behind the nearer one can reach the tank's mark only the long way round. When that is a lap, it hits the
     monster in front of it; when it is a few steps more than the straight way, it still walks round. */
  'melee-never-laps-the-map': (M) => {
    const stage = (wide) => {
      const wall = (x, y) => x < 1 || y < 1 || x > wide || y > 5 || (x > 1 && x < wide && y > 1 && y < 5);
      const grid = M.grid.makeGrid(wide + 2, 7, (x, y) => !wall(x, y), wall);
      const ground = groundRow({ start: [[1, 1], [2, 1]], route: [0], pockets: [{ room: [1, 1, wide, 5], spawns: [{ monster: 'rat', x: 7, y: 1 }] }] });
      const d = H(M, 2, 3, 1, 'melee_dps', { tmode: 'follow' });
      const near = E(M, 3, 0, 5, 1, 1, { hp: 5000, maxHp: 5000 }), mark = E(M, 4, 0, 7, 1, 1, { hp: 9, maxHp: 5000 });
      const w = world(M, [H(M, 1, 6, 1, 'tank', { target: 4 }), d, near, mark], { phase: 'fight', leader: 1, leaderLast: 4, packs: [{ aggro: true, holder: 1 }] });
      const inst = { world: w, ground, grid, occ: null, makeUnit: M.worldstate.makeUnit };
      d.target = 4;
      M.movement.occupancy(inst); M.roles.positionHeroes(inst, sc2(M, 1));
      return { d, says: 'target ' + d.target + ', goal ' + JSON.stringify(d.goal) + ', ' + d.path.length + ' tiles' };
    };
    const lap = stage(40), bend = stage(10);
    if (lap.d.target !== 3 || String(lap.d.goal) !== '4,1') return 'cut off from the mark by a lap of the map, it does not fight the monster in front of it: ' + lap.says;
    return bend.d.target === 4 && String(bend.d.goal) === '8,1' ? null : 'a short way round to the mark is not taken: ' + bend.says;
  },
  /* A SECOND TANK the pack is not on walks to its mark (its Target setting), not holding beside the
     first monster that stands next to it. */
  'second-tank-walks-to-its-mark': (M) => {
    const k1 = H(M, 1, 12, 3, 'tank'); const k2 = H(M, 2, 14, 5, 'tank', { tmode: 'strongest' });
    const rat = E(M, 3, 0, 15, 5, 1, { hp: 9, maxHp: 9, holdMs: 5000 }); const big = E(M, 4, 0, 13, 2, 1, { hp: 60, maxHp: 60, holdMs: 5000 });
    const inst = fight(M, [k1, k2, rat, big]);
    place(M, inst);
    if (k2.target !== 4) return 'fixture: the second tank should mark 4, it marks ' + k2.target;
    return k2.goal && Math.max(Math.abs(k2.goal[0] - 13), Math.abs(k2.goal[1] - 2)) === 1 ? null : 'the second tank did not walk to its mark (goal ' + JSON.stringify(k2.goal) + ')';
  },
  /* RO-01: with a monster on him the tank stands still; none near, chase on → he steps toward the nearest; chase off → he holds. */
  'tank-holds': (M) => {
    const k = H(M, 1, 12, 3, 'tank');
    const inst = fight(M, [k, E(M, 2, 0, 13, 3, 1, { hp: 1000, maxHp: 1000 })]);
    let moved = null;
    run(M, inst, 30, sc2(M, 1), () => { if (k.x !== 12 || k.y !== 3 || k.path.length) moved = moved || [k.x, k.y]; });
    if (moved) return 'the tank left his tile with a monster on him: ' + JSON.stringify(moved);
    const kw = H(M, 1, 12, 3, 'tank', { goal: [12, 5], path: [[12, 4], [12, 5]] });
    const iw = fight(M, [kw, E(M, 2, 0, 13, 3, 1)]);
    place(M, iw);
    if (kw.path.length || kw.goal) return 'a monster reached the walking tank and he kept walking';
    const k2 = H(M, 1, 11, 3, 'tank'); const far = E(M, 2, 0, 17, 5, 1);
    const i2 = fight(M, [k2, far]);
    place(M, i2);
    if (!k2.goal || Math.max(Math.abs(k2.goal[0] - far.x), Math.abs(k2.goal[1] - far.y)) !== 1) return 'chase on: the tank did not step to the nearest monster (goal ' + JSON.stringify(k2.goal) + ')';
    const k3 = H(M, 1, 11, 3, 'tank', { chase: false });
    const i3 = fight(M, [k3, E(M, 2, 0, 17, 5, 1)]);
    place(M, i3);
    return k3.goal === null ? null : 'chase off: the tank walked';
  },
  /* RO-02: monsters take the slots by their target, nearest first; the extra queues on ring 2. */
  'surround-then-queue': (M) => {
    const k = H(M, 1, 9, 8, 'tank');
    const a = E(M, 2, 2, 12, 8, 1); const b = E(M, 3, 2, 13, 8, 1); const c = E(M, 4, 2, 15, 8, 1);
    const inst = fight(M, [k, a, b, c], { packs: [{ aggro: false, holder: null }, { aggro: false, holder: null }, { aggro: true, holder: 1 }] });
    place(M, inst);
    const adj = (m) => m.goal && Math.max(Math.abs(m.goal[0] - 9), Math.abs(m.goal[1] - 8)) === 1;
    if (!adj(a) || JSON.stringify(a.goal) !== '[10,8]') return 'the nearest monster did not take the nearest slot: ' + JSON.stringify(a.goal);
    if (!adj(b) || a.queued || b.queued) return 'the second monster did not take the other slot';
    if (!c.queued || !c.goal || Math.max(Math.abs(c.goal[0] - 9), Math.abs(c.goal[1] - 8)) !== 2) return 'the extra did not queue on ring 2: ' + JSON.stringify(c.goal);
    return null;
  },
  /* RO-03: the Melee DPS takes a slot by the TANK's target, not its own nearest. */
  'melee-dps-slot': (M) => {
    const k = H(M, 1, 12, 3, 'tank'); const d = H(M, 2, 11, 6, 'melee_dps', { tmode: 'follow' });
    const duty = E(M, 3, 0, 13, 3, 1); const near = E(M, 4, 0, 12, 5, 1);
    const inst = fight(M, [k, d, duty, near], { leaderLast: 3 });
    place(M, inst);
    if (!d.goal) return 'the Melee DPS has no goal';
    return Math.max(Math.abs(d.goal[0] - 13), Math.abs(d.goal[1] - 3)) === 1 ? null : 'the Melee DPS went for its own nearest, goal ' + JSON.stringify(d.goal);
  },
  /* RO-04 / RO-06: a ranged hero's spot is at its distance from ITS OWN target, with sight, off every monster. (It starts past its
     band's far edge, 4.1 from its target at distance 2, so it must walk: inside it, it would stop to shoot where it stands,
     ranged-stops-to-shoot.) */
  'ranged-distance-from-own-target': (M) => {
    const k = H(M, 1, 10, 5, 'tank'); const r = H(M, 2, 17, 5, 'ranger', { dist: 2 });
    const own = E(M, 4, 0, 18, 1, 1); const tankTarget = E(M, 3, 0, 11, 5, 1);
    const inst = fight(M, [k, r, tankTarget, own]);
    place(M, inst);
    if (r.target !== 4) return 'fixture: the ranger should target 4, it targets ' + r.target;
    if (!r.spot) return 'the ranger claimed no spot';
    const d = Math.hypot(r.spot[0] - own.x, r.spot[1] - own.y);
    if (d < 1 || d > 3.2) return 'the spot is ' + d.toFixed(2) + ' from the ranger\'s own target, outside [1, 3.2]';
    if (!M.grid.los(inst.grid, { x: r.spot[0], y: r.spot[1] }, own)) return 'no line of sight from the spot';
    return gapOf(inst, r.spot[0], r.spot[1]) >= 2 ? null : 'the spot is next to a monster';
  },
  /* DISTANCE 1 (Tyler 2026-12-26: a javelin and shield set to 1 "is still at a distance"): every ranged role walks to a tile beside its target and
     stands there, in range or not when it sets out; at 2 it keeps off every monster; with no free tile beside it, it attacks from where it is. */
  'ranged-distance-one-is-beside-its-target': (M) => {
    for (const role of ['skirmisher', 'ranger', 'mage', 'healer']) for (const from of [14, 18]) {
      const k = H(M, 1, 10, 5, 'tank'); const r = H(M, 2, from, 5, role, { dist: 1 }); const e = E(M, 3, 0, 11, 5, 1);
      const inst = fight(M, [k, r, e]);
      place(M, inst);
      if (!r.goal || Math.max(Math.abs(r.goal[0] - e.x), Math.abs(r.goal[1] - e.y)) !== 1) return role + ' at distance 1, from (' + from + ', 5), walks to ' + JSON.stringify(r.goal) + ', not beside its target at (11, 5)';
      const h = H(M, 2, 12, 4, role, { dist: 1 }); const at = fight(M, [H(M, 1, 10, 5, 'tank'), h, E(M, 3, 0, 11, 5, 1)]);
      place(M, at);
      if (h.path.length) return role + ' at distance 1 leaves the tile beside its target';
      const f = H(M, 2, 12, 4, role, { dist: 2 }); const far = fight(M, [H(M, 1, 10, 5, 'tank'), f, E(M, 3, 0, 11, 5, 1)]);
      place(M, far);
      if (!f.spot || gapOf(far, f.spot[0], f.spot[1]) < 2) return role + ' at distance 2 stays beside a monster';
    }
    const r = H(M, 2, 14, 5, 'skirmisher', { dist: 1 });
    const ring = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && (dx !== -1 || dy)) ring.push([11 + dx, 5 + dy]);
    const inst = fight(M, [H(M, 1, 10, 5, 'tank'), r, E(M, 3, 0, 11, 5, 1), ...ring.map(([x, y], i) => E(M, 4 + i, 0, x, y, 1))]);
    r.tmode = 'follow'; place(M, inst); r.target = 3; r.goal = null; r.path = []; r.aiMs = 0; place(M, inst);
    return r.path.length && r.target === 3 ? 'crowded out of its target in range, it walks off' : null;
  },
  /* RO-07: two ranged heroes on one target never claim one tile. */
  'two-rangers-two-spots': (M) => {
    const k = H(M, 1, 11, 3, 'tank');
    const a = H(M, 2, 17, 5, 'ranger', { dist: 3 }); const b = H(M, 3, 17, 6, 'ranger', { dist: 3 });
    const inst = fight(M, [k, a, b, E(M, 4, 0, 16, 1, 1)]);
    place(M, inst);
    if (!a.spot || !b.spot) return 'a ranger has no spot';
    return a.spot[0] === b.spot[0] && a.spot[1] === b.spot[1] ? 'both rangers claimed ' + JSON.stringify(a.spot) : null;
  },
  /* RO-09: kiting = chase off AND distance > 1; distance 1 with chase off holds. */
  'kite-predicate': (M) => {
    const k = M.roles.kites;
    if (!k({ chase: false, dist: 2 }) || k({ chase: false, dist: 1 }) || k({ chase: true, dist: 5 })) return 'kites() truth table is wrong';
    const r = H(M, 2, 17, 5, 'ranger', { dist: 1, chase: false, goal: [15, 5], path: [[16, 5], [15, 5]] });
    const inst = fight(M, [H(M, 1, 11, 3, 'tank'), r, E(M, 3, 0, 12, 3, 1)]);
    place(M, inst);
    return r.goal === null && !r.path.length ? null : 'distance 1 + chase off must hold position';
  },
  /* RO-10: a kiter out of range of monsters that cannot come out closes in, to a tile in range, inside the area, short of them. */
  'kiter-closes-in-when-out-of-range': (M) => {
    const k = H(M, 1, 12, 3, 'tank');
    const mage = H(M, 2, 3, 8, 'mage', { dist: 3, chase: false });
    const m = E(M, 3, 0, 13, 3, 1, { hp: 5000, maxHp: 5000 });
    const inst = fight(M, [k, mage, m]);
    if (M.targeting.inRange(inst, mage, m)) return 'fixture: the mage starts in range';
    run(M, inst, 120, sc2(M, 1));
    if (!M.targeting.inRange(inst, mage, m)) return 'the kiter never closed in: at ' + JSON.stringify([mage.x, mage.y]);
    if (!M.leash.inArea(inst, 0, mage.x, mage.y)) return 'the kiter shoots from outside the pack area';
    return gapOf(inst, mage.x, mage.y) >= 2 ? null : 'the kiter closed in next to a monster';
  },
  /* RO-12 / RO-13: a kiter with a monster closing retreats AWAY from the pack, never next to a monster, inside the area. */
  'kite-retreats-away-from-pack': (M) => {
    /* Cornered at the room's north-west, a monster beside it and one across the room: the nearest
       tile that restores the gap lies toward the pack centre (12.5, 3); the kiter must go round. */
    const mage = H(M, 2, 11, 1, 'mage', { dist: 3, chase: false });
    const inst = fight(M, [H(M, 1, 10, 6, 'tank'), mage, E(M, 3, 0, 10, 1, 2), E(M, 4, 0, 15, 5, 2)]);
    place(M, inst);
    if (!mage.goal) return 'the kiter did not move with a monster beside it';
    const [gx, gy] = mage.goal;
    const [cx, cy] = [12.5, 3];
    if (Math.hypot(gx - cx, gy - cy) - Math.hypot(11 - cx, 1 - cy) <= 0.5) return 'the retreat is not away from the pack: ' + JSON.stringify(mage.goal);
    if (gapOf(inst, gx, gy) < 2) return 'the retreat tile is next to a monster';
    return M.leash.inArea(inst, 0, gx, gy) ? null : 'the retreat tile is outside the pack area';
  },
  /* STOP TO SHOOT (Coordinator 2026-12-06, the combat-movement QA #5): a ranged hero in range of its target, inside its band's far
     edge, nothing beside it, stands and claims its tile, even with the target nearer than its band (it backed off at every pull); a
     monster beside it moves it. */
  'ranged-stops-to-shoot': (M) => {
    const r = H(M, 2, 16, 5, 'ranger', { dist: 5 });
    const m = E(M, 3, 0, 13, 3, 1, { hp: 5000, maxHp: 5000 });
    const inst = fight(M, [H(M, 1, 11, 3, 'tank'), r, m]);
    place(M, inst);
    if (r.target !== 3) return 'fixture: the ranger should target 3, it targets ' + r.target;
    if (r.goal || r.path.length || JSON.stringify(r.spot) !== '[16,5]') return 'in range, 3.6 from its target (band 4 to 6.2), nothing beside it, the ranger walked: goal ' + JSON.stringify(r.goal) + ', spot ' + JSON.stringify(r.spot);
    const r2 = H(M, 2, 16, 5, 'ranger', { dist: 5 });
    const inst2b = fight(M, [H(M, 1, 11, 3, 'tank'), r2, E(M, 3, 0, 13, 3, 1, { hp: 5000, maxHp: 5000 }), E(M, 4, 0, 15, 4, 1, { hp: 5000, maxHp: 5000 })]);
    place(M, inst2b);
    if (!r2.goal || !r2.spot) return 'a monster beside the ranger and it stood: goal ' + JSON.stringify(r2.goal);
    return gapOf(inst2b, r2.spot[0], r2.spot[1]) >= 2 ? null : 'it stepped off to a tile beside a monster: ' + JSON.stringify(r2.spot);
  },
  /* KEEPS THE LEADER IN REACH (roles.js leaderInReach): a healer that could shoot from its tile with a wall between it and the tank walks to
     a tile it can do both from, whether it chases or kites; one that sees him, one with no such tile, a Mage on the same tile and a healer
     that leads all stand and shoot. */
  'healer-keeps-the-leader-in-reach': (M) => {
    const stage = (rows, role, o, tankRole = 'tank') => {
      const grid = M.grid.makeGrid(14, 10, (x, y) => rows[y][x] !== '#', (x, y) => rows[y][x] === '#');
      const ground = groundRow({ start: [[1, 1], [2, 1]], route: [0], pockets: [{ room: [1, 1, 12, 8], spawns: [{ monster: 'rat', x: 7, y: 3 }] }] });
      const h = H(M, 2, HEALER_SPOT[0], HEALER_SPOT[1], role, Object.assign({ dist: 5 }, o));
      const k = H(M, 1, 5, 3, tankRole);
      const inst = { world: world(M, [k, h, E(M, 3, 0, 7, 3, 1, { hp: 5000, maxHp: 5000 })], { phase: 'fight', leader: 1, packs: [{ aggro: true, holder: 1 }] }), ground, grid, occ: null, makeUnit: M.worldstate.makeUnit };
      const sees = (x, y, t) => M.abilities.inReach(inst, { x, y }, 7, t);
      return { inst, h, k, m: inst.world.units[2], sees };
    };
    for (const [what, o] of [['chasing', {}], ['kiting', { chase: false }]]) {
      const a = stage(WALLED, 'healer', o);
      if (!a.sees(a.h.x, a.h.y, a.m) || a.sees(a.h.x, a.h.y, a.k)) return 'fixture: from ' + HEALER_SPOT + ' the healer should see the monster and not the tank';
      place(M, a.inst);
      if (!a.h.goal || !a.h.path.length) return 'a ' + what + ' healer with a wall between it and the tank stood and shot: goal ' + JSON.stringify(a.h.goal);
      const [gx, gy] = a.h.goal;
      if (!a.sees(gx, gy, a.k) || !a.sees(gx, gy, a.m)) return 'a ' + what + ' healer walks to ' + a.h.goal + ', which does not reach both the tank and its target';
      if (JSON.stringify(a.h.spot) !== JSON.stringify(a.h.goal)) return 'a ' + what + ' healer did not claim the tile it walks to: spot ' + JSON.stringify(a.h.spot);
    }
    const stands = (u) => !u.goal && !u.path.length && JSON.stringify(u.spot) === JSON.stringify(HEALER_SPOT.slice());
    for (const o of [{}, { chase: false }]) {
      const c = stage(CELLED, 'healer', o);
      if (!c.sees(c.h.x, c.h.y, c.m)) return 'fixture: the healer should see the monster past the cell';
      place(M, c.inst);
      if (!stands(c.h)) return 'no tile reaches the tank in his cell and the healer left the one it shoots from: goal ' + JSON.stringify(c.h.goal);
    }
    const mage = stage(WALLED, 'mage', {});
    place(M, mage.inst);
    if (!stands(mage.h)) return 'a Mage heals nobody and walked off the tile it shoots from: goal ' + JSON.stringify(mage.h.goal);
    /* (nobody in front, a Mage leading: it stands and shoots, as a four with no front always did) */
    const back = stage(WALLED, 'healer', {}, 'mage');
    place(M, back.inst);
    if (!stands(back.h)) return 'with nobody in front a healer walked off the tile it shoots from: goal ' + JSON.stringify(back.h.goal);
    const lead = stage(WALLED, 'healer');
    lead.inst.world.leader = 2;
    place(M, lead.inst);
    return stands(lead.h) ? null : 'a healer that leads walked off the tile it shoots from: goal ' + JSON.stringify(lead.h.goal);
  },
  /* ...AND NO GROUND HIDES HIM (the outside combat review 2026-12-23, 3.4: at Mosslight Glade the same four earned a quarter less Level XP with
     the healer walking between the other two, the tank behind a wall from it for a third of the fight). Every ground's every pocket, the healer
     first, second and last behind the tank (last with a Mage too: the Sewer's corridor), pulls of 3, 5 and 8: he is in its reach from 6 s after the pull. Before the fix one of these
     hid him on 26 pockets of 20 grounds. */
  'no-ground-hides-the-leader-from-the-healer': (M) => {
    const SEATS = [['tank', 'healer', 'melee_dps', 'ranger'], ['tank', 'melee_dps', 'healer', 'ranger'], ['tank', 'melee_dps', 'ranger', 'healer'], ['tank', 'mage', 'ranger', 'healer']];
    let pulls = 0;
    /* (the Glade first: the case it was found on, and the first a mutant fails) */
    for (const gid of ['mosslight_glade', ...Object.keys(M.grounds.HUNT_GROUNDS).filter((g) => g !== 'mosslight_glade')]) {
      /* (Distance 5, where the walls hid him, and the healer's own default, 3 since 2026-12-23) */
      for (const p of partyRoute(M.grounds.HUNT_GROUNDS[gid])) for (const roles of SEATS) for (const density of [3, 5, 8]) for (const dist of [5, M.RS.ROLE_DEFAULTS.healer.dist]) {
        const r = hiddenTank(M, gid, p, roles, density, dist);
        const where = gid + ' P' + p + ', a pull of ' + density + ', seats ' + roles.join('/') + ', Distance ' + dist;
        if (r.n < 8) return where + ': the fight was read ' + r.n + ' times';
        if (r.hidden) return where + ': the tank was out of the healer\'s reach ' + r.hidden + ' swings of ' + r.n + ' (healer ' + r.at[0] + ', tank ' + r.at[1] + ')';
        pulls++;
      }
    }
    console.log('    the tank in the healer\'s reach on every ground: ' + pulls + ' pulls');
    return null;
  },
  /* A RANGED HERO KEEPS OUT OF THE RING (2026-12-23, the Sewer's seat orders): no monster on it, it never walks past one it isn't beside
     already to reach a better tile. It walks round them; with no way round it steps back to any tile it can attack from, or stands. Only a
     target it can't attack from anywhere clear takes it straight in. THE RING IS THE FRONT'S: with nobody in the front row (three Mages and a
     healer) the pack catches whom it reaches, and it walks the straight way (tests/lineup-v4.mjs V4-3: such a four that walked clear out-earned
     every party with a front at the Saltings and Wyvern Roost). */
  'ranged-keeps-out-of-the-ring': (M) => {
    const stage = (rows, role, o = {}, far = null, cast = null, held = 'tank') => {
      const grid = M.grid.makeGrid(14, rows.length, (x, y) => rows[y][x] !== '#', (x, y) => rows[y][x] === '#');
      const ground = groundRow({ start: [[1, 1], [2, 1]], route: [0], pockets: [{ room: [1, 1, 12, 8], spawns: [{ monster: 'rat', x: 2, y: 4 }] }] });
      const at = (ch) => rows.flatMap((r, y) => [...r].flatMap((c, x) => (c === ch ? [[x, y]] : [])));
      const h = H(M, 2, 3, 6, role, Object.assign({ dist: 5 }, o));
      const mons = at('M').concat(far ? [far] : []).map(([x, y], i) => E(M, 3 + i, 0, x, y, 1, { hp: 5000, maxHp: 5000, ...(cast && i === 0 ? { cast } : {}) }));
      const inst = { world: world(M, [H(M, 1, 3, 4, held), h, ...mons], { phase: 'fight', leader: 1, packs: [{ aggro: true, holder: 1 }] }), ground, grid, occ: null, makeUnit: M.worldstate.makeUnit };
      /* (its target: the ring's monster west of the tank, in sight from the alcove, or the one across the room) */
      h.target = (far ? mons[mons.length - 1] : mons.find((m) => m.x === 2 && m.y === 4)).id;
      M.movement.occupancy(inst);
      M.roles.positionHeroes(inst, sc2(M, 1));
      return { h, mons };
    };
    /* the first tile of its way beside a monster that wasn't beside it (its first step aside) */
    const into = ({ h, mons }) => {
      const near = (m, x, y) => Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 1;
      return h.path.slice(1).find(([x, y]) => mons.some((m) => near(m, x, y) && !near(m, h.x, h.y))) || null;
    };
    for (const role of ['ranger', 'mage', 'healer']) {
      const round = stage(RING_OPEN, role);
      if (!round.h.path.length || into(round)) return 'a ' + role + ' with a clear way out: path ' + JSON.stringify(round.h.path) + ', beside the ring at ' + into(round);
      if (JSON.stringify(round.h.spot) !== JSON.stringify(round.h.goal) || String(round.h.path[round.h.path.length - 1]) !== String(round.h.goal)) return 'a ' + role + ' walking round claims ' + round.h.spot + ' and walks to ' + round.h.goal;
      const shut = stage(RING_ROOM, role);
      if (shut.h.path.length || shut.h.goal) return 'a ' + role + ' shut in behind the ring, its target in range, walked: path ' + JSON.stringify(shut.h.path);
      const deep = stage(RING_DEEP, role);
      if (String(deep.h.goal) !== '3,7') return 'a ' + role + ' with one clear tile behind it walked to ' + deep.h.goal + ' (path ' + JSON.stringify(deep.h.path) + ')';
      /* (that tile marked, the one beside it clear: it goes on to the clear one) */
      const mark = stage(RING_DEEP.map((r, y) => (y === 7 ? '###..#########' : r)), role, {}, null, { s: 'x', ms: 1600, left: 1600, kind: 'blast', x: 3, y: 7, dx: 0, dy: 0, r: 0, len: 0 });
      if (String(mark.h.goal) !== '4,7') return 'a ' + role + ' behind a marked tile walked to ' + mark.h.goal + ', want the clear one past it';
      const past = stage(RING_PAST, role);
      if (!past.h.goal || past.h.goal[0] !== 4) return 'a ' + role + ' with one tile beside a monster on its way out stayed in the ring: goal ' + past.h.goal;
      /* no tile at its distance anywhere, still on an old way through the ring */
      const old = stage(RING_TIGHT, role, { goal: [3, 3], path: [[3, 5], [3, 4], [3, 3]] });
      if (String(old.h.goal) !== '3,7') return 'a ' + role + ' on an old way through the ring kept to it: goal ' + old.h.goal + ', path ' + JSON.stringify(old.h.path);
    }
    const club = stage(RING_ROOM, 'ranger', {}, null, null, 'melee_dps');
    if (club.h.path.length || club.h.goal) return 'a hero with a club holds the ring and a ranger walked through it: path ' + JSON.stringify(club.h.path);
    const none = stage(RING_ROOM, 'ranger', {}, null, null, 'mage');
    if (!none.h.path.length || !into(none)) return 'with nobody in front a ranger kept out of the ring: path ' + JSON.stringify(none.h.path);
    const far = stage(RING_ROOM, 'ranger', {}, [12, 2]);
    return far.h.path.length ? null : 'its target out of range and no way round, it never went in: goal ' + JSON.stringify(far.h.goal);
  },
  /* ...BUT NEVER LEAVES THE TANK OUT OF A HEALER'S REACH FOR IT (Bellstone Cut): in range of its target alone, it takes the nearest clear tile
     that reaches both, its band or not; with none it goes in past the monster; with no tile anywhere that reaches him it stands and shoots. */
  'healer-leaves-its-band-to-reach-the-tank': (M) => {
    const stage = (rows, role = 'healer', tank = [3, 3]) => {
      const grid = M.grid.makeGrid(14, rows.length, (x, y) => rows[y][x] !== '#' && rows[y][x] !== '~', (x, y) => rows[y][x] === '#');
      const ground = groundRow({ start: [[1, 1], [2, 1]], route: [0], pockets: [{ room: [1, 1, 12, 10], spawns: [{ monster: 'rat', x: 4, y: 3 }] }] });
      const k = H(M, 1, tank[0], tank[1], 'tank'), h = H(M, 2, 4, 10, role, { dist: 5 });
      const mons = [[4, 3], [4, 8]].map(([x, y], i) => E(M, 3 + i, 0, x, y, 1, { hp: 5000, maxHp: 5000 }));
      const inst = { world: world(M, [k, h, ...mons], { phase: 'fight', leader: 1, packs: [{ aggro: true, holder: 1 }] }), ground, grid, occ: null, makeUnit: M.worldstate.makeUnit };
      h.target = 3;
      M.movement.occupancy(inst);
      const sees = (x, y, u) => M.abilities.inReach(inst, { x, y }, 7, u);
      if (!sees(4, 10, mons[0]) || sees(4, 10, k)) return { bad: 'fixture: from (4,10) a healer should reach its target and not the tank' };
      M.roles.positionHeroes(inst, sc2(M, 1));
      return { h, k, sees };
    };
    const nook = stage(CORRIDOR);
    if (nook.bad) return nook.bad;
    if (String(nook.h.goal) !== '6,9' || String(nook.h.spot) !== '6,9') return 'a healer with one clear tile that reaches both walked to ' + nook.h.goal + ' and claimed ' + nook.h.spot;
    const shut = stage(CORRIDOR_SHUT);
    if (shut.bad) return shut.bad;
    if (!shut.h.goal || !shut.h.path.length || !shut.sees(shut.h.goal[0], shut.h.goal[1], shut.k)) return 'no clear tile reaches the tank and the healer did not go in to him: goal ' + shut.h.goal;
    for (const [what, u] of [['a healer no tile of whose reaches the tank', stage(CORRIDOR_CELL, 'healer', [11, 2])], ['a Mage', stage(CORRIDOR_SHUT, 'mage')]]) {
      if (u.bad) return u.bad;
      if (u.h.goal || u.h.path.length) return what + ' left the tile it attacks from: goal ' + u.h.goal;
    }
    return null;
  },
  /* STOP TO SHOOT, A KITER (QA #1, #3): its target in range and no monster in melee, it stands, though a monster is inside its distance;
     one beside it, it steps off, away from the pack, and claims the tile it walks to. */
  'kiter-stands-until-pressed': (M) => {
    const mage = H(M, 1, 16, 3, 'mage', { dist: 5, chase: false });
    const inst = fight(M, [mage, E(M, 3, 0, 13, 3, 1, { hp: 5000, maxHp: 5000 })]);
    place(M, inst);
    if (mage.goal || mage.path.length || JSON.stringify(mage.spot) !== '[16,3]') return 'a monster 3 tiles off (distance 5), nothing in melee, the kiter walked: goal ' + JSON.stringify(mage.goal);
    const m2 = H(M, 1, 16, 3, 'mage', { dist: 5, chase: false });
    const i2 = fight(M, [m2, E(M, 3, 0, 15, 3, 1, { hp: 5000, maxHp: 5000 })]);
    place(M, i2);
    if (!m2.goal || !m2.spot || m2.spot[0] !== m2.goal[0] || m2.spot[1] !== m2.goal[1]) return 'a monster beside the kiter: it did not step off to a claimed tile (goal ' + JSON.stringify(m2.goal) + ', spot ' + JSON.stringify(m2.spot) + ')';
    return m2.goal[0] > 15 && gapOf(i2, m2.goal[0], m2.goal[1]) >= 2 ? null : 'the step off is not away from the monster: ' + JSON.stringify(m2.goal);
  },
  /* NEVER BACK PAST ITS CHASER (QA #1: a lone healer ran a two-wide corridor end to end, turned at the wall and ran straight back past
     the monster on its heels, every 3 s for minutes). In a two-wide dead end it steps off away from the monster; cornered, it stands. */
  'kiter-never-runs-back-past-its-chaser': (M) => {
    const LANE = ['##########', '#........#', '#........#', '##########'];
    const grid = M.grid.makeGrid(10, 4, (x, y) => LANE[y][x] !== '#', (x, y) => LANE[y][x] === '#');
    const ground = groundRow({ start: [[8, 1]], route: [0], pockets: [{ room: [1, 1, 8, 2], spawns: [{ monster: 'rat', x: 6, y: 1 }] }] });
    const lane = (hx, hy, mx, my) => {
      const h = H(M, 1, hx, hy, 'healer', { dist: 5, chase: false });
      const m = E(M, 2, 0, mx, my, 1, { hp: 5000, maxHp: 5000 });
      const inst = { world: world(M, [h, m], { phase: 'fight', leader: 1, packs: [{ aggro: true, holder: 1 }] }), ground, grid, occ: null, makeUnit: M.worldstate.makeUnit };
      place(M, inst);
      return { h, m };
    };
    const mid = lane(3, 1, 4, 2);
    if (!mid.h.goal || mid.h.goal[0] >= 3) return 'chased from the east in the lane, the kiter did not step off west: goal ' + JSON.stringify(mid.h.goal);
    if (mid.h.path.some(([x, y]) => Math.max(Math.abs(x - 4), Math.abs(y - 2)) < 1 || x > 3)) return 'its way runs back toward the monster: ' + JSON.stringify(mid.h.path);
    const end = lane(1, 1, 2, 2);
    return end.h.goal === null && !end.h.path.length ? null : 'at the dead end the kiter ran back past its chaser: goal ' + JSON.stringify(end.h.goal) + ', path ' + JSON.stringify(end.h.path);
  },
  /* NOR INTO ANOTHER'S MELEE (QA #3: a shooter stepped into the pack charging it): stepping off the monster on it, its way never runs
     beside another. In a three-wide lane two monsters close the gate east of it; the way past them runs beside both, so it stands. */
  'kiter-never-steps-into-another-melee': (M) => {
    const LANE = ['#############', '#...........#', '#...........#', '#...........#', '#############'];
    const grid = M.grid.makeGrid(13, 5, (x, y) => LANE[y][x] !== '#', (x, y) => LANE[y][x] === '#');
    const ground = groundRow({ start: [[10, 2]], route: [0], pockets: [{ room: [1, 1, 11, 3], spawns: [{ monster: 'rat', x: 6, y: 2 }] }] });
    const h = H(M, 1, 3, 2, 'healer', { dist: 4, chase: false });
    const ms = [E(M, 2, 0, 2, 2, 1, { hp: 5000, maxHp: 5000 }), E(M, 3, 0, 5, 1, 1, { hp: 5000, maxHp: 5000 }), E(M, 4, 0, 5, 3, 1, { hp: 5000, maxHp: 5000 })];
    const inst = { world: world(M, [h, ...ms], { phase: 'fight', leader: 1, packs: [{ aggro: true, holder: 1 }] }), ground, grid, occ: null, makeUnit: M.worldstate.makeUnit };
    place(M, inst);
    const beside = (h.path || []).filter(([x, y]) => ms.slice(1).some((m) => Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 1));
    return !beside.length && !h.goal ? null : 'its way off the monster on it runs beside the gate\'s monsters at ' + JSON.stringify(beside) + ' (goal ' + JSON.stringify(h.goal) + ')';
  },
  /* A MOVE IS WALKED TO ITS END (QA #1: a retreat tile re-picked every 100 ms sub-step): a kiter stepping off a monster that stands still
     keeps the tile it chose until it stands on it, then stops there. */
  'kiter-walks-its-step-off-to-the-end': (M) => {
    const mage = H(M, 1, 14, 3, 'mage', { dist: 4, chase: false });
    const m = E(M, 2, 0, 13, 3, 1, { hp: 5000, maxHp: 5000, speed: 0 });
    const inst = fight(M, [mage, m]);
    const sc = sc2(M, 1);
    let chosen = null; let moved = null;
    for (let i = 0; i < 30; i++) {
      M.movement.occupancy(inst); M.targeting.chooseTargets(inst, sc); M.roles.positionHeroes(inst, sc); M.movement.moveAll(inst, sc);
      if (!chosen && mage.goal) chosen = JSON.stringify(mage.goal);
      if (chosen && mage.goal && JSON.stringify(mage.goal) !== chosen) moved = moved || JSON.stringify(mage.goal);
    }
    if (!chosen) return 'a monster beside the kiter and it never stepped off';
    if (moved) return 'the step off to ' + chosen + ' was re-aimed to ' + moved + ' on the way';
    return JSON.stringify([mage.x, mage.y]) === chosen && !mage.path.length ? null : 'the kiter stopped at ' + mage.x + ',' + mage.y + ' short of ' + chosen;
  },
  /* ONE HERO A TILE (QA #4: in a single-file way the Melee DPS walked onto the only tile beside its mark, the tile the tank stood on, and
     the two drew as one sprite for seconds at the Glade): it never stops on his tile; it walks round by the rooms to the mark's free side. */
  'melee-never-stops-on-a-hero': (M) => {
    const k = H(M, 1, 8, 8, 'tank'); const d = H(M, 2, 4, 8, 'melee_dps', { tmode: 'follow' });
    const m = E(M, 3, 2, 9, 8, 1, { hp: 5000, maxHp: 5000 });
    const inst = fight(M, [k, d, m], { leaderLast: 3, packs: [{ aggro: false, holder: null }, { aggro: false, holder: null }, { aggro: true, holder: 1 }] });
    let stacked = 0;
    run(M, inst, 120, sc2(M, 1), () => { if (d.x === k.x && d.y === k.y && M.movement.atRest(d) && !d.path.length) stacked++; });
    if (stacked) return 'the Melee DPS stood on the tank\'s tile for ' + stacked + ' sub-steps';
    if (k.x !== 8 || k.y !== 8) return 'fixture: the tank left his tile';
    if (d.x !== 10 || d.y !== 8) return 'the Melee DPS stands at ' + d.x + ',' + d.y + ', not on the mark\'s free side (10,8)';
    /* already on his tile (two walks that met), it steps off it */
    const k2 = H(M, 1, 8, 8, 'tank'); const d2 = H(M, 2, 8, 8, 'melee_dps', { tmode: 'follow' });
    const i2 = fight(M, [k2, d2, E(M, 3, 2, 9, 8, 1, { hp: 5000, maxHp: 5000 })], { leaderLast: 3, packs: [{ aggro: false, holder: null }, { aggro: false, holder: null }, { aggro: true, holder: 1 }] });
    run(M, i2, 20, sc2(M, 1));
    return (d2.x !== 8 || d2.y !== 8) && k2.x === 8 && k2.y === 8 ? null : 'a Melee DPS standing on the tank\'s tile stayed: it is at ' + d2.x + ',' + d2.y + ', the tank at ' + k2.x + ',' + k2.y;
  },
  /* ONE CLAIM A TILE (lane/ring-dance, movement.js): the tile a walker walks to is its own, whichever side it is on. One sub-step's choices,
     a tank holding at 12,5 with a monster coming from 14,3 whose nearest slot is 13,4. (a) The Melee hero chasing it stops beside it, never
     on 13,4 (its nearest tile beside the monster from 12,4); (b) a monster never takes the slot a hero walks to, (c) nor the slot another
     monster walks to, (d) nor, queued round a full ring, the queue tile another walks to. Before it each took the other's tile, and the
     one that arrived second turned to the tile the first had left (the fixture hall's named add and its Melee hero, ring-dance.mjs). */
  'one-claim-a-tile': (M) => {
    const tank = () => H(M, 1, 12, 5, 'tank', { chase: false });
    const coming = () => E(M, 3, 0, 14, 3, 1, { hp: 9999, maxHp: 9999 });
    const walking = (u, path) => Object.assign(u, { goal: path[path.length - 1], path, aiMs: 400 });
    const at = (u, x, y) => !!u.goal && u.goal[0] === x && u.goal[1] === y;
    let m = coming(); let d = H(M, 2, 12, 4, 'melee_dps', { tmode: 'nearest' });
    const inst = fight(M, [tank(), d, m]);
    place(M, inst);
    if (!at(m, 13, 4)) return 'fixture: the monster coming in should walk to 13,4, it walks to ' + JSON.stringify(m.goal);
    if (d.target !== 3 || !d.goal || Math.max(Math.abs(d.goal[0] - 14), Math.abs(d.goal[1] - 3)) !== 1) return 'fixture: the Melee hero should walk beside the monster, its goal ' + JSON.stringify(d.goal);
    if (at(d, 13, 4)) return '(a) the Melee hero chasing the monster chose 13,4, the slot the monster is walking to';
    /* ...and a tile search (a ranged spot, a kite) lists what standable answers, tile for tile: never 13,4 while the monster walks there */
    const listed = M.movement.candidateTiles(inst, d, 0, 13, 4, 1).map(String);
    const plain = []; for (let y = 3; y <= 5; y++) for (let x = 12; x <= 14; x++) if (M.movement.standable(inst, d, 0, x, y)) plain.push(x + ',' + y);
    if (listed.includes('13,4') || listed.join(' ') !== plain.join(' ')) return '(a) a tile search lists ' + listed.join(' ') + ', standable answers ' + plain.join(' ');
    m = coming(); d = walking(H(M, 2, 12, 3, 'melee_dps', { tmode: 'nearest', target: 3 }), [[13, 4]]);
    place(M, fight(M, [tank(), d, m]));
    if (!m.goal || at(m, 13, 4)) return '(b) the monster took 13,4, the tile a hero walks to (goal ' + JSON.stringify(m.goal) + ')';
    m = coming(); const a = walking(E(M, 4, 0, 14, 5, 1, { hp: 9999, maxHp: 9999 }), [[13, 4]]);
    place(M, fight(M, [tank(), m, a]));
    if (!m.goal || at(m, 13, 4)) return '(c) the monster took 13,4, the slot another monster walks to (goal ' + JSON.stringify(m.goal) + ')';
    /* (d) a tank in the east room's north-west corner, his three slots held: the queue ring's nearest tile to 14,3 is 12,3 */
    const ring = () => [H(M, 1, 10, 1, 'tank', { chase: false }), ...[[11, 1], [10, 2], [11, 2]].map(([x, y], i) => E(M, 4 + i, 0, x, y, 1, { hp: 9999, maxHp: 9999 }))];
    m = coming(); let w = E(M, 7, 0, 17, 6, 1, { hp: 9999, maxHp: 9999 });
    place(M, fight(M, [...ring(), m, w]));
    if (!m.queued || !at(m, 12, 3)) return 'fixture: a full ring should queue the monster to 12,3, it walks to ' + JSON.stringify(m.goal) + (m.queued ? '' : ', not queued');
    if (at(w, 12, 3)) return '(d) two queued monsters were sent to one queue tile, 12,3';
    m = coming(); w = walking(E(M, 7, 0, 13, 5, 1, { hp: 9999, maxHp: 9999 }), [[12, 4], [12, 3]]);
    place(M, fight(M, [...ring(), m, w]));
    return m.queued && m.goal && !at(m, 12, 3) ? null : '(d) the queued monster took 12,3, the queue tile another walks to (goal ' + JSON.stringify(m.goal) + ')';
  },
  /* RO-14 / RO-15 / a solo hunt is a party of one: per-role defaults; no Melee → the ranged kite; alone, follow is nearest. */
  'defaults-per-role': (M) => {
    const d = M.roles.defaultSettings;
    const party = ['tank', 'ranger', 'mage', 'healer'];
    const want = { tank: [1, true], ranger: [3, true], mage: [4, true], healer: [3, true], melee_dps: [1, true] };
    for (const [role, [dist, chase]] of Object.entries(want)) {
      const s = d(role, party);
      if (s.dist !== dist || s.chase !== chase) return role + ': expected dist ' + dist + ' chase ' + chase + ', got ' + JSON.stringify(s);
    }
    const noMelee = ['ranger', 'mage', 'healer'];
    for (const r of noMelee) if (d(r, noMelee).chase !== false) return 'with no Melee the ' + r + ' does not kite';
    if (d('ranger', ['ranger']).tmode !== M.RS.DEFAULT_TARGET_MODE) return 'a party of one has no leader to follow';
    return d('melee_dps', ['tank', 'melee_dps']).tmode === 'follow' ? null : 'the Melee DPS should follow the tank';
  },
  /* KNOWN-F1 (tests/settle-properties.mjs, 2026-11-18): a setting the player left unset is its role's default for the party
     STANDING at that instant, which only the engine knows. settingsOf lays the hero's own picks over the defaults for the
     roles it is handed (none: a party of one), and heroSetup carries the picks alone, whatever party read it (the engine's
     half, a survivor switching at its partner's end however the settles fall: tests/hunt-sessions-settle.mjs PARTY-ROSTER). */
  'settings-read-the-party-standing': (M) => {
    const s = M.roles.settingsOf;
    const pair = s('ranger', {}, ['tank', 'ranger']), alone = s('ranger', {}, ['ranger']);
    if (pair.chase !== true || pair.tmode !== 'follow' || pair.dist !== 3) return 'a ranger beside a tank plays ' + JSON.stringify(pair);
    if (alone.chase !== false || alone.tmode !== M.RS.DEFAULT_TARGET_MODE) return 'a ranger left alone plays ' + JSON.stringify(alone) + ' (no Melee: it kites; alone: no one to follow)';
    const own = s('ranger', { chase: true, tmode: 'strongest', dist: 5, stance: 'defensive' }, ['ranger']);
    if (own.chase !== true || own.tmode !== 'strongest' || own.dist !== 5 || own.stance !== 'defensive') return 'the player\'s own settings lost to the party\'s defaults: ' + JSON.stringify(own);
    const none = s('mage', null, []);
    if (none.tmode !== M.RS.DEFAULT_TARGET_MODE || none.chase !== false) return 'a hero with no party read is no party of one: ' + JSON.stringify(none);
    const bare = M.hs.heroSetup({ weaponType: 'ranged', options: {}, bar: [] }).settings;
    if (Object.keys(bare).length) return 'a hero with no settings of its own carries ' + JSON.stringify(bare) + ' (a default is the party\'s, read by the engine)';
    const set = M.hs.heroSetup({ weaponType: 'ranged', options: { distance: 4, stance: 'defensive', chase: null }, bar: [] }).settings;
    return JSON.stringify(set) === JSON.stringify({ dist: 4, stance: 'defensive' }) ? null : 'heroSetup carries ' + JSON.stringify(set) + ' for the picks distance 4, stance defensive (chase unset)';
  },
  /* THE DISTANCE TRAP (2026-12-28): a Bow's setup saves Chase off and Distance 3; a melee weapon worn with it walked away from every
     enemy and never landed a blow. A melee role is held to its own reach, in the settings and in the fight; the rest keep their number. */
  'melee-never-keeps-a-bows-distance': (M) => {
    const own = { chase: false, dist: 3 };
    const got = ['tank', 'melee_dps', 'skirmisher', 'ranger', 'mage', 'healer'].map((r) => M.roles.settingsOf(r, own, [r]).dist).join();
    if (got !== '1,1,3,3,3,3') return 'Distance 3 fights at ' + got + ' (tank, Melee DPS, Off-Tank, Ranged, Magic, Healer)';
    const row = M.hg.huntGroundOf(M.grounds.HUNT_GROUNDS.mill_cellar.hunt), ground = row.ground, grid = row.grid;
    const hero = { role: 'melee_dps', maxHp: 1e9, hp: 1e9, acc: 1e6, maxHit: 50, def: 1e6, element: '', settings: own };
    const w = M.hs.newHuntWorld(ground, grid, [hero], { density: 8 }), h = w.units[0];
    for (const m of w.units) if (m.side === 'mon') { m.hp = 1e9; m.maxHp = 1e9; }
    const heroes = { [h.id]: { hs: M.AR.newHuntSession({ id: 'bows-distance', huntFromMs: 0, purse: 1e9 }), slots: M.conditions.heroSlots([], null), actionSet: 'hunt', range: 1, ammo: null } };
    for (let i = 0; i < 40; i++) M.worldstep.stepSwing(w, { ground, grid, heroes, swingMs: 2000, atMs: i * 2000, rng: M.rng.createRng(M.rng.hashSeed('bows-distance', 'mill_cellar', 0, i)) });
    const dealt = w.units.reduce((n, m) => n + (m.side === 'mon' ? m.maxHp - m.hp : 0), 0);
    return dealt > 0 ? null : 'a Hammer with a Bow\'s Distance saved dealt nothing in 80 s';
  },
  /* spec §3.2 #3: the pull leader is the first hero by role order (tank, Melee DPS, Ranger, Mage, Healer), ties by id. */
  'pull-leader-order': (M) => {
    const u = (id, role) => ({ id, side: 'hero', role });
    const L = M.roles.pickLeader;
    if (L([u(1, 'healer'), u(2, 'ranger'), u(3, 'melee_dps'), u(4, 'tank')]) !== 4) return 'the tank does not lead';
    if (L([u(1, 'healer'), u(2, 'mage'), u(3, 'melee_dps')]) !== 3) return 'with no tank the Melee DPS does not lead';
    if (L([u(5, 'ranger'), u(2, 'ranger'), u(1, 'healer')]) !== 2) return 'two of a role: the lower id must lead';
    return L([{ id: 1, side: 'mon', role: 'tank' }]) === null ? null : 'a monster led the pull';
  },
  /* RO-18 / RO-17: role from the weapon type; a staff is a Mage unless Healer is picked; the table validates. */
  'role-from-weapon': (M) => {
    const f = M.roleData.roleForWeapon;
    const bad = M.roleData.validate();
    if (bad.length) return bad.join('; ');
    if (f('shield') !== 'tank' || f('dual_axe') !== 'melee_dps' || f('crossbow') !== 'ranger') return 'weapon → role is wrong';
    /* Tyler 2026-10-23: a sword ALONE plays Melee damage; the club and bare hands Melee damage too. */
    if (f('sword') !== 'melee_dps' || f('club') !== 'melee_dps' || f('hammer') !== 'melee_dps' || f('neutral') !== 'melee_dps') return 'a sword alone, a club or bare hands play ' + [f('sword'), f('club'), f('hammer'), f('neutral')];
    /* Tyler 2026-10-19: Mage = wand (+ spellbook), Healer = staff; neither offers the other role. */
    if (f('staff') !== 'healer' || f('staff', 'mage') !== 'healer' || f('wand') !== 'mage' || f('wand', 'healer') !== 'mage') return 'the wand / staff roles are wrong';
    const RW = M.roleData.roleWeaponOf;
    if (RW({ weaponType: 'magic', discipline: 'restoration' }) !== 'staff' || RW({ weaponType: 'magic', discipline: 'destruction' }) !== 'wand' || RW(null) !== 'neutral') return 'roleWeaponOf does not read the magic discipline';
    return f('no_such_weapon') === null ? null : 'an unknown weapon got a role';
  },
  /* EVERY MAGIC WEAPON NAMES ITS DISCIPLINE (roadmap p23, audit m03): none falls to the Mage by default. The four
     hand-authored drops: the Demoncaller staff and the Banishing Censer heal; a ladder wand strikes (the Whispering Codex and
     the Voidmaw Scepter were cut, docs/design/redesign/28-named-pieces.md). */
  'every-magic-weapon-has-a-discipline': (M) => {
    const RW = M.roleData.roleWeaponOf;
    const loose = Object.keys(M.ITEMS).filter((id) => M.ITEMS[id] && M.ITEMS[id].weaponType === 'magic' && !['destruction', 'restoration', 'grimoire', 'spirit_blades'].includes(M.ITEMS[id].discipline));
    if (loose.length) return 'magic weapons with no discipline: ' + loose.join(', ');
    const want = { demoncaller_staff: 'staff', void_censer: 'staff', oak_wand: 'wand', duskwood_wand: 'wand', oak_grimoire: 'grimoire', steel_spirit_blades: 'spirit_blades' };
    for (const [id, key] of Object.entries(want)) if (RW(M.ITEMS[id]) !== key) return id + ' plays ' + RW(M.ITEMS[id]) + ', want ' + key;
    return M.ITEMS.demoncaller_staff.twoHanded === true ? null : 'the Demoncaller staff is one-handed (a staff fills both hands, Tyler 10-19)';
  },
  /* THE SHIELD MAKES THE TANK (Tyler 2026-10-23, SHIELDS; roadmap p15, audit c02): a one-hand melee weapon and a
     shield play the tank, a sword alone Melee damage; a crossbow beside a shield (no hero can wear the pair) a Ranger, never a tank;
     a spellbook beside a wand or a sword is no shield; a BOW and a CROSSBOW fill both hands (the crossbow since
     2026-12-23), so the server's two_handed refusal keeps a shield off both. The worn set's key reads both
     hands (wornRoleKey) and heroSetup plays it: a sword alone carries no Challenge on its bar. */
  'the-shield-makes-the-tank': (M) => {
    const R = M.roleData, I = M.ITEMS, f = (w, o) => R.roleForWeapon(R.roleKeyOf(I[w] || null, I[o] || null));
    const want = [['practice_sword', 'practice_shield', 'tank'], ['practice_sword', null, 'melee_dps'], ['iron_sword', 'kingsgrate', 'tank'],
      ['practice_crossbow', 'bronze_rimmed_shield', 'ranger'], ['oak_crossbow', 'steelgrate', 'ranger'], ['practice_wand', 'practice_spellbook', 'mage'],
      ['practice_sword', 'practice_spellbook', 'melee_dps'], [null, 'ironbound_shield', 'tank'], ['practice_wand', 'bronze_rimmed_shield', 'mage']];
    for (const [w, o, role] of want) if (f(w, o) !== role) return w + ' with ' + o + ' plays ' + f(w, o) + ', want ' + role;
    if (R.wornRoleKey({ weapon: 'iron_sword', shield: 'ironbound_shield' }, I) !== 'shield' || R.wornRoleKey({ weapon: 'iron_sword' }, I) !== 'sword') return 'the worn set\'s key does not read the shield slot';
    const ranged = Object.keys(I).filter((id) => I[id].slot === 'weapon' && I[id].weaponType === 'ranged');
    /* a named crossbow whose id does not say so (its pack row does): Crale's Drop, Gallowgate */
    const NAMED = ['crales_drop'], xbow = (id) => /crossbow/.test(id) || NAMED.includes(id);
    /* (a javelin is the one-handed ranged weapon: its shield goes beside it, owner 2026-12-23) */
    const oneHand = ranged.filter((id) => (I[id].twoHanded !== true) !== (R.roleWeaponOf(I[id]) === 'javelin'));
    const mixed = ranged.filter((id) => (R.roleWeaponOf(I[id]) === 'crossbow') !== xbow(id));
    if (oneHand.length || mixed.length || !ranged.some((id) => /crossbow/.test(id))) return 'one-handed and no javelin, or a two-handed javelin: ' + oneHand + '; a crossbow that plays the bow, or a bow the crossbow: ' + mixed;
    const tank = M.hs.heroSetup({ weaponType: 'shield', options: {}, bar: [], partyRoles: [] });
    const sword = M.hs.heroSetup({ weaponType: 'sword', options: {}, bar: [], partyRoles: [] });
    const acts = (h) => h.slots.filter((s) => s.slot.action.type === 'ability').map((s) => s.slot.action.id);
    if (tank.role !== 'tank' || !acts(tank).includes('challenge')) return 'sword and shield: role ' + tank.role + ', bar ' + acts(tank);
    if (sword.role !== 'melee_dps' || acts(sword).includes('challenge') || acts(sword).join() !== 'power_strike,shield_throw,stand_fast') return 'a sword alone (Sword and Shield\'s, never its Challenge, since the sword alone is archived): role ' + sword.role + ', bar ' + acts(sword);
    return null;
  },
  /* DISCIPLINE LISTS LIVE IN DATA ONLY (roadmap p15, audit c03): the club is its own discipline (the axes' sweep,
     never their bleed), every role key names a discipline of abilities.js DISCIPLINES, and a hero's bar holds only
     its key's list (heroSetup). */
  'the-club-is-its-own-discipline': (M) => {
    const R = M.roleData, AD = M.abilityData;
    if (R.disciplineOf('club') === R.disciplineOf('dual_axe') || R.disciplineOf('hammer') !== 'club') return 'the club plays the ' + R.disciplineOf('club') + ' list, the axes ' + R.disciplineOf('dual_axe');
    const club = AD.disciplineAbilities('club'), axes = AD.disciplineAbilities('dual_axe');
    /* (Cleave merged into Sweeping Blow, Tyler 32-2: the club's own row is its Earth rune strike, Quarry Blow, 32-5, reworked into Stagger,
       23-spell-audit.md wave 3; the axes' own crowd move is Gash, wave 3) */
    if (club.includes('rend') || !axes.includes('rend') || !club.includes('stagger') || axes.includes('stagger') || !axes.includes('gash') || club.includes('gash')) return 'the club holds ' + club + ', the axes ' + axes;
    for (const [k, row] of Object.entries(R.ROLE_KEYS)) if (!AD.DISCIPLINES[row.discipline]) return k + ' names discipline ' + row.discipline + ', no abilities.js row';
    const h = M.hs.heroSetup({ weaponType: 'hammer', options: {}, bar: ['rend', 'stagger', 'gash'], partyRoles: [] });
    const acts = h.slots.filter((s) => s.slot.action.type === 'ability').map((s) => s.slot.action.id);
    return JSON.stringify(acts) === '["stagger"]' ? null : 'a club hero\'s stored Rend + Stagger + Gash bar runs ' + JSON.stringify(acts);
  },
};

const mutants = [
  { name: 'distance 1 keeps off every monster again', case: 'ranged-distance-one-is-beside-its-target',
    edits: [['src/core/hunt/roles.js', 'if (h.dist === 1) { closeQuarters(inst, h, tgt, marked); return; }', '']] },
  { name: '[spell-content] a dropped staff plays the Mage again', case: 'every-magic-weapon-has-a-discipline',
    edits: [['src/data/wave3-uniques.js', "weaponType:'magic',discipline:'restoration',twoHanded:true,", "weaponType:'magic',twoHanded:true,"]] },
  { name: '[spell-content] the Banishing Censer names no discipline', case: 'every-magic-weapon-has-a-discipline',
    edits: [['src/data/library2-items.js', "    /* a censer is a healer's tool: Restoration (roadmap p23, m03) */\n    discipline: 'restoration',\n", '']] },
  { name: 'the tank plants wherever the pull leaves him (before 2026-10-25)', case: 'tank-plants-on-open-ground',
    edits: [[R, '  if (plantOpen(inst, h, onMe, near, zone)) return;\n', '']] },
  { name: 'the room counts the slots, not the way round to them', case: 'tank-plants-on-open-ground',
    edits: [[R, '  return BOX_ROOM * feeds.reduce((m, f) => Math.max(m, bits(f)), 0) + bits(any);', '  return BOX_ROOM * bits(any) + bits(any);']] },
  { name: 'he steps to the best tile in reach even when it is worse than his own', case: 'tank-plants-on-open-ground',
    edits: [[R, '  let best = null; let room = here;', '  let best = null; let room = -1;']] },
  { name: 'he steps even when his box takes the whole pull', case: 'tank-plants-on-open-ground',
    edits: [[R, ' && onMe.length > Math.floor(here / BOX_ROOM);', ';']] },
  { name: 'Chase off walks to open ground', case: 'tank-plants-on-open-ground',
    edits: [[R, "  if (!h.chase) { h.spot = null; clearGoal(h); return; }\n  /* A tank no monster", "  if (!h.chase && plantOpen(inst, h, mons.filter((m) => m.target === h.id), nearestTo(mons, h), 25)) return;\n  if (!h.chase) { h.spot = null; clearGoal(h); return; }\n  /* A tank no monster"]] },
  { name: 'the tank chases with a monster on him', case: 'tank-holds',
    edits: [[R, "  if (mons.some((m) => cheb(m, h) <= 1)) { clearGoal(h); return; }\n", '']] },
  { name: 'the nearest free tile by straight line, reachable or not (live v0.2.22)', case: 'melee-reaches-a-free-tile',
    edits: [[R, '  if (goToNearest(inst, h, beside([tgt]), null, SURROUND.wayRound)) return;', "  { const t = ringFree(inst.grid, tgt, 1, h, (x, y) => !standable(inst, h, tgt.pocket, x, y)); if (t) { setGoal(inst, h, t[0], t[1]); return; } }"]] },
  { name: 'any way to a mark is walked, however long', case: 'melee-never-laps-the-map', edits: [[R, 'beside([tgt]), null, SURROUND.wayRound)', 'beside([tgt]))']] },
  { name: 'no way round to a mark is walked', case: 'melee-never-laps-the-map', edits: [[R, 'beside([tgt]), null, SURROUND.wayRound)', 'beside([tgt]), null, 0)']] },
  { name: 'a second tank stands by whatever is beside it (live v0.2.20)', case: 'second-tank-walks-to-its-mark',
    edits: [[R, "  if (!h.chase) { h.spot = null; clearGoal(h); return; }\n  /* A tank no monster", "  if (!h.chase || mons.some((m) => cheb(m, h) <= 1)) { h.spot = null; clearGoal(h); return; }\n  /* A tank no monster"]] },
  { name: 'the farthest monster picks first', case: 'surround-then-queue',
    edits: [[R, '    .sort(([a, ta], [b, tb]) => dist2(a, ta) - dist2(b, tb) || a.id - b.id);', '    .sort(([a, ta], [b, tb]) => dist2(b, tb) - dist2(a, ta) || a.id - b.id);']] },
  { name: 'no queue: extras stand', case: 'surround-then-queue', edits: [[R, '    if (q) setGoal(inst, m, q[0], q[1]);', '']] },
  { name: 'the Melee DPS ignores the tank\'s target', case: 'melee-dps-slot',
    edits: [[R, "closeIn(inst, h, unitById(inst, h.target));", 'closeIn(inst, h, nearestTo(mons, h));']] },
  { name: 'ranged distance measured from the leader', case: 'ranged-distance-from-own-target',
    edits: [[R, "  const tgt = unitById(inst, h.target);\n  if (!tgt) return;\n  const want = h.dist;", "  const tgt = Object.assign({}, leaderOf(inst), { pocket: unitById(inst, h.target).pocket });\n  if (!tgt) return;\n  const want = h.dist;"]] },
  { name: 'a ranged hero walks through the ring to its tile', case: 'ranged-keeps-out-of-the-ring', edits: [[R, '  if (!h.path.some(([x, y]) => off(x, y))) return;', '  return;']] },
  { name: 'its way round passes beside the ring', case: 'ranged-keeps-out-of-the-ring', edits: [[R, 'reachWithin(inst, h, h.path.length + SPOT.wayRound, off)', 'reachWithin(inst, h, h.path.length + SPOT.wayRound)']] },
  { name: 'one tile it can\'t avoid keeps it in the ring', case: 'ranged-keeps-out-of-the-ring', edits: [[R, ' && !(on.length && cheb(h, { x, y }) <= 1);', ';']] },
  { name: 'it never steps back to a tile off its distance', case: 'ranged-keeps-out-of-the-ring', edits: [[R, '  if (!to && (!holds || on.length)) to = find(attacks);', '  if (!to && !holds) to = find(attacks);']] },
  { name: 'shut in behind the ring it goes through all the same', case: 'ranged-keeps-out-of-the-ring', edits: [[R, '  if (!to && holds && !(lost && near)) { h.spot = null; clearGoal(h); return; }\n', '']] },
  { name: 'it steps back onto a mark', case: 'ranged-keeps-out-of-the-ring', edits: [[R, 'standable(inst, h, tgt.pocket, x, y) && !(marked && marked(x, y));', 'standable(inst, h, tgt.pocket, x, y);']] },
  { name: 'out of range with no way round it stands', case: 'ranged-keeps-out-of-the-ring', edits: [[R, '  if (!to && holds && !(lost && near)) {', '  if (!to) {']] },
  { name: 'only a tile it just chose is checked, never the way it is on', case: 'ranged-keeps-out-of-the-ring', edits: [[R, '  if (!h.path.some(([x, y]) => off(x, y))) return;', '  if (!spot || !h.path.some(([x, y]) => off(x, y))) return;']] },
  { name: 'a healer in range of its target alone looks no farther than its band', case: 'healer-leaves-its-band-to-reach-the-tank', edits: [[R, '  if (!to && lost) to = find((x, y) => attacks(x, y) && reaches(x, y));\n', '']] },
  { name: 'with no clear tile a healer leaves the tank out of its reach', case: 'healer-leaves-its-band-to-reach-the-tank', edits: [[R, '  if (!to && holds && !(lost && near)) {', '  if (!to && holds) {']] },
  { name: 'a healer goes in for a tile that never reaches the tank', case: 'healer-leaves-its-band-to-reach-the-tank', edits: [[R, '!(lost && near)', '!lost']] },
  { name: 'a healer in range of its target alone looks no farther (the grounds)', case: 'no-ground-hides-the-leader-from-the-healer', edits: [[R, '  if (!to && lost) to = find((x, y) => attacks(x, y) && reaches(x, y));\n', ''], [R, '!(lost && near)', 'true']] },
  { name: 'a healer never asks if it reaches the tank', case: 'healer-keeps-the-leader-in-reach', edits: [[R, '  const k = row.tends && fronted(inst, h) ? leaderFor(inst, h) : null;', '  const k = null;']] },
  { name: 'a healer never asks if it reaches the tank (the grounds)', case: 'no-ground-hides-the-leader-from-the-healer', edits: [[R, '  const k = row.tends && fronted(inst, h) ? leaderFor(inst, h) : null;', '  const k = null;']] },
  { name: 'the healer row does not tend', case: 'no-ground-hides-the-leader-from-the-healer', edits: [['src/data/hunt-roles.js', ' tends: true,', '']] },
  { name: 'every ranged hero keeps the tank in reach', case: 'healer-keeps-the-leader-in-reach', edits: [[R, '  const k = row.tends && fronted(inst, h) ? leaderFor(inst, h) : null;', '  const k = fronted(inst, h) ? leaderFor(inst, h) : null;']] },
  { name: 'with nobody in front a ranged hero keeps out of the ring all the same', case: 'ranged-keeps-out-of-the-ring', edits: [[R, '  if (!front) return;\n', '']] },
  { name: 'with nobody in front a healer keeps its leader in reach all the same', case: 'healer-keeps-the-leader-in-reach', edits: [[R, 'row.tends && fronted(inst, h) ? leaderFor', 'row.tends ? leaderFor']] },
  { name: 'only a tank counts as the front', case: 'ranged-keeps-out-of-the-ring', edits: [[R, "some((x) => rowOf(x) === 'front' &&", "some((x) => x.role === 'tank' &&"]] },
  { name: 'reach is range alone, walls or not', case: 'healer-keeps-the-leader-in-reach', edits: [[R, ' <= row.range * row.range && los(inst.grid, { x, y }, k);', ' <= row.range * row.range;']] },
  { name: 'the kiting healer never looks for the tank', case: 'healer-keeps-the-leader-in-reach', edits: [[R, '    if (reaches && !reaches(h.x, h.y)) {', '    if (false) {']] },
  { name: 'a healer with no tile that reaches the tank gives up its own', case: 'healer-keeps-the-leader-in-reach', edits: [[R, '  if (!near && shoots) { stand(); return; }\n', '']] },
  { name: 'the spot band ignores the setting', case: 'ranged-distance-from-own-target', edits: [[R, '  const want = h.dist;\n  const living', '  const want = 6;\n  const living']] },
  { name: 'kiting needs only chase off', case: 'kite-predicate', edits: [[R, 'export const kites = (u) => !u.chase && u.dist > 1;', 'export const kites = (u) => !u.chase;']] },
  { name: 'the kiter never closes in', case: 'kiter-closes-in-when-out-of-range', edits: [[R, '  if (!best) return;\n  h.spot = best;\n', '  return;\n']] },
  { name: 'the kiter closes in from outside the area', case: 'kiter-closes-in-when-out-of-range',
    edits: [[R, '  for (const [x, y] of candidateTiles(inst, h, pocket, n.x, n.y, want)) {', '  for (const [x, y] of [[4, 8], [5, 8], [6, 8], [7, 8], [8, 8], [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8]]) {']] },
  { name: 'the retreat may go toward the pack', case: 'kite-retreats-away-from-pack', edits: [[R, '    const out = fromMean(x, y) - here > KITE.awayMin;', '    const out = true;']] },
  { name: 'a ranged hero in range walks to its band (no stop to shoot)', case: 'ranged-stops-to-shoot',
    edits: [[R, ' && !heroHolds(inst, h, h.x, h.y);\n  const stand', ' && false;\n  const stand']] },
  { name: 'a kiter keeps its whole distance (it walks off a monster inside dist)', case: 'kiter-stands-until-pressed',
    edits: [[R, '  if (here < minGap) {\n', '  if (here < want) {\n']] },
  { name: 'a kiter in range of nothing stands (no step off)', case: 'kiter-stands-until-pressed',
    edits: [[R, '    stepAway(inst, h, mons, marked, gap, minGap, clear);\n    return;\n  }', '    return;\n  }']] },
  { name: 'a step off may run beside any monster (QA #3)', case: 'kiter-never-steps-into-another-melee',
    edits: [[R, '    return c >= minGap || (c > 0 && cheb(m, h) < minGap', '    return c > 0 || (c > 0 && cheb(m, h) < minGap']] },
  { name: 'a step off may go round to the far side of the monster on it', case: 'kiter-stands-until-pressed',
    edits: [[R, '    if (on.some((m) => (x - h.x) * (m.x - h.x) + (y - h.y) * (m.y - h.y) > 0)) continue;\n', '']] },
  { name: 'a step off is re-aimed every sub-step (QA #1)', case: 'kiter-walks-its-step-off-to-the-end',
    edits: [[R, '  if (walkingToSpot(h)) {\n    const [sx, sy] = h.spot;', '  if (false) {\n    const [sx, sy] = h.spot;']] },
  { name: 'a hero may stop on a tile another hero holds (QA #4)', case: 'melee-never-stops-on-a-hero',
    edits: [['src/core/hunt/movement.js', 'const taken = (inst, hero, x, y) => spotTaken(inst, hero, x, y) || heroHolds(inst, hero, x, y) || walkedTo(inst, hero, x, y);', 'const taken = (inst, hero, x, y) => spotTaken(inst, hero, x, y);'],
      ['src/core/hunt/movement.js', '  for (const v of inst.world.units) if (v !== hero && v.alive && isHero(v)) out.push(heldTile(v));\n', '']] },
  { name: 'a melee hero beside its mark stands on a tile another hero holds (QA #4)', case: 'melee-never-stops-on-a-hero',
    edits: [[R, '  if (cheb(h, tgt) <= 1 && atRest(h) && !heroHolds(inst, h, h.x, h.y)) { clearGoal(h); return; }', '  if (cheb(h, tgt) <= 1 && atRest(h)) { clearGoal(h); return; }']] },
  /* ONE CLAIM A TILE (lane/ring-dance): each door of the rule off alone */
  { name: 'a hero may stop on the tile a monster walks to (the ring dance)', case: 'one-claim-a-tile',
    edits: [['src/core/hunt/movement.js', ' || heroHolds(inst, hero, x, y) || walkedTo(inst, hero, x, y);', ' || heroHolds(inst, hero, x, y);']] },
  { name: 'a tile search lists the tile a monster walks to', case: 'one-claim-a-tile',
    edits: [['src/core/hunt/movement.js', '  for (const v of inst.world.units) if (v.alive && isMonster(v) && boundFor(v, hero)) out.push(v.goal);\n', '']] },
  { name: 'a monster takes the slot another unit walks to', case: 'one-claim-a-tile',
    edits: [[R, '      if ((o.mon && o.mon !== m) || o.heroes || walkedTo(inst, m, x, y)) continue;', '      if ((o.mon && o.mon !== m) || o.heroes) continue;']] },
  { name: 'a claim is a hero\'s only: a monster\'s walk claims nothing', case: 'one-claim-a-tile',
    edits: [['src/core/hunt/movement.js', '    if (v === u || !v.alive) continue;\n    const b = boundFor(v, u);', '    if (v === u || !v.alive || v.side === \'mon\') continue;\n    const b = boundFor(v, u);']] },
  { name: 'a monster\'s walk binds the hero it comes for (the tank cannot plant)', case: 'tank-plants-on-open-ground',
    edits: [['src/core/hunt/movement.js', ' && !(isMonster(v) && v.target === u.id) ? v.goal : null);', ' ? v.goal : null);']] },
  { name: 'a queued monster takes the queue tile another walks to', case: 'one-claim-a-tile',
    edits: [[R, '      return (o.mon && o.mon !== m) || o.heroes > 0 || walkedTo(inst, m, x, y) || !inArea(inst, m.pocket, x, y);', '      return (o.mon && o.mon !== m) || o.heroes > 0 || !inArea(inst, m.pocket, x, y);']] },
  { name: 'no Melee does not change chase', case: 'defaults-per-role', edits: [[R, '    chase: HUNT_ROLES[role].melee ? d.chase : (noMelee ? false : d.chase),', '    chase: d.chase,']] },
  { name: 'the party\'s defaults beat the player\'s own settings', case: 'settings-read-the-party-standing',
    edits: [[R, '  if (own && typeof own === \'object\') for (const k of SETTING_KEYS)', '  if (false) for (const k of SETTING_KEYS)']] },
  { name: 'no party read is no party of one', case: 'settings-read-the-party-standing',
    edits: [[R, '  const s = defaultSettings(role, partyRoles.length ? partyRoles : [role]);', '  const s = defaultSettings(role, partyRoles);']] },
  { name: 'heroSetup bakes a default in (KNOWN-F1: the party a read saw)', case: 'settings-read-the-party-standing',
    edits: [['src/core/hunt-spawn.js', "  const own = (k, as) => (opt[k] === undefined || opt[k] === null ? {} : { [as]: opt[k] });", "  const own = (k, as) => ({ [as]: pick(k, as === 'chase') });"]] },
  { name: 'the leader is the first hero by id', case: 'pull-leader-order', edits: [[R, "    const r = isHero(u) ? ROLE_ORDER.indexOf(u.role) : -1;", "    const r = isHero(u) && ROLE_ORDER.includes(u.role) ? 0 : -1;"]] },
  { name: 'a melee weapon keeps a Bow\'s saved Distance (the Distance trap, 2026-12-28)', case: 'melee-never-keeps-a-bows-distance', edits: [['src/core/hunt/roles.js', '  s.dist = heldDistance(role, s.dist);\n', '']] },
  { name: 'a staff offers the Mage too', case: 'role-from-weapon', edits: [['src/data/hunt-roles.js', "  staff: key(['healer'], 'restoration'),", "  staff: key(['mage', 'healer'], 'restoration'),"]] },
  { name: 'a wand plays the Healer', case: 'role-from-weapon', edits: [['src/data/hunt-roles.js', "  wand: key(['mage'], 'destruction'),", "  wand: key(['healer'], 'destruction'),"]] },
  { name: 'a sword alone plays the tank again (audit c02)', case: 'role-from-weapon', edits: [['src/data/hunt-roles.js', "  sword: key(['melee_dps'], SWORD_ALONE.archived ? 'shield' : 'sword'),", "  sword: key(['tank'], 'shield'),"]] },
  { name: 'a sword and a shield play no tank', case: 'the-shield-makes-the-tank',
    edits: [['src/data/hunt-roles.js', "export const SHIELD_ARM = Object.freeze({ sword: 'shield', neutral: 'shield' });", "export const SHIELD_ARM = Object.freeze({ neutral: 'shield' });"]] },
  { name: 'a crossbow and a shield play the tank', case: 'the-shield-makes-the-tank',
    edits: [['src/data/hunt-roles.js', "export const SHIELD_ARM = Object.freeze({ sword: 'shield', neutral: 'shield' });", "export const SHIELD_ARM = Object.freeze({ sword: 'shield', neutral: 'shield', crossbow: 'shield' });"]] },
  { name: 'a spellbook counts as a shield', case: 'the-shield-makes-the-tank',
    edits: [['src/data/shields.js', "export const isShield = (item) => !!item && item.slot === 'shield' && item.offhand === 'shield';", "export const isShield = (item) => !!item && item.slot === 'shield';"]] },
  { name: 'the worn set ignores the shield slot', case: 'the-shield-makes-the-tank',
    edits: [['src/data/hunt-roles.js', 'items && e.shield ? items[e.shield] : null', 'null']] },
  { name: 'a bow is one-handed again', case: 'the-shield-makes-the-tank',
    edits: [['src/data/gear-tiers.js', "    key: 'bow', label: 'Bow', weaponType: 'ranged', skill: 'crafting', mat: 'plank', twoHanded: true,", "    key: 'bow', label: 'Bow', weaponType: 'ranged', skill: 'crafting', mat: 'plank',"]] },
  { name: 'a crossbow takes a shield again', case: 'the-shield-makes-the-tank',
    edits: [['src/data/gear-tiers.js', "weaponType: 'ranged', discipline: 'crossbow', twoHanded: true,", "weaponType: 'ranged', discipline: 'crossbow',"]] },
  { name: 'Crale\'s Drop plays the bow\'s abilities', case: 'the-shield-makes-the-tank',
    edits: [['src/data/grounds/gallowgate/pack.js', "weaponType: 'ranged', discipline: 'crossbow', twoHanded: true,", "weaponType: 'ranged', twoHanded: true,"]] },
  { name: 'the club shares the axes\' list (audit c03)', case: 'the-club-is-its-own-discipline',
    edits: [['src/data/hunt-roles.js', "  club: key(['melee_dps'], 'club'),\n  hammer: key(['melee_dps'], 'club'),", "  club: key(['melee_dps'], 'dual_axe'),\n  hammer: key(['melee_dps'], 'dual_axe'),"]] },
  { name: 'the club bleeds', case: 'the-club-is-its-own-discipline',
    edits: [['src/data/abilities.js', "  ab({ id: 'rend', n: 'Rend', type: 'primary', counter: true, disciplines: ['dual_axe'],", "  ab({ id: 'rend', n: 'Rend', type: 'primary', counter: true, disciplines: ['dual_axe', 'club'],"]] },
  { name: 'a stored bar keeps an ability its discipline does not hold', case: 'the-club-is-its-own-discipline',
    edits: [['src/core/hunt-spawn.js', 'const bar = placeBar(o.bar, role, (id) => learnedMove(moveOf(discipline, id), steps), o.level, steps && { d: discipline, steps });', 'const bar = placeBar(o.bar, role, null, o.level);']] },
  { name: 'a magic weapon ignores its discipline', case: 'role-from-weapon', edits: [['src/data/hunt-roles.js', "  if (item.weaponType === 'magic') return MAGIC_ROLE_WEAPON[item.discipline] || 'wand';", "  if (item.weaponType === 'magic') return 'wand';"]] },
];

await suite('hunt-core/roles', cases, mutants);
