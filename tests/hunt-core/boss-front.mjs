// tests/hunt-core/boss-front.mjs — A BOSS IS FOUGHT FROM IN FRONT (src/core/hunt/pull-cycle.js travel, roles.js stepToFront; Tyler, 2026-12-25). Run by run-all.mjs.
//
//   corner       beside a boss left alone, the hero he is after walks to a free corner south of him and stays; another Melee hero comes out from behind him and
//                stands within a tile of that one, so the boss's swing still reaches both (security 2026-12-26: two corners apart, the Clan and World Boss paid up to twice)
//   pull         the leader pulls a boss and his pack from the south, and one with a room to himself wherever he stands, its south edge too (a goal outside the room never pulled), and an Off-Tank leading pulls what a fall back left; where the pack's middle is south of him already, a leader coming from there walks to it as ever
//   stays        with his pack up nobody moves for it, nor beside a monster that is no boss or a boss who has helpers still to call (once they have come and gone, he is turned), nor a hero set to hold its ground
//   hunt, chief  on the Sewer and in the Warrens, played by the real settle: the Rat King's target stands south of him and Chief Coppercap's too, his pack
//                run in from round the room, and no hero behind them for long
//   both-paths   settled in 10-minute windows (the browser closed) and in 100-second windows (viewed) it is one hunt
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { hero } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const KINDS = Object.freeze({ king: { role: 'brute', xp: 10, boss: true }, rat: { role: 'swarm', xp: 10 }, caller: { role: 'brute', xp: 10, boss: true, phases: { addsPm: 500 } } });
/* the tank west of the first of `kinds` at (13, 4), `mates` beside him, positioned for `ms` */
const fight = async (M, { kinds = ['king'], mates = [], chase = true, ms = 3000, hp = 50000 } = {}) => {
  const R = await of(M, 'src/core/hunt/roles.js'), V = await of(M, 'src/core/hunt/movement.js');
  const x = oneHero(M, { ...BIG, role: 'tank', chase }, { range: 1, hs: supplySession(M, { bag: {} }) }, kinds.map((kind, i) => ({ ...BIG, x: 13 + 2 * i, y: 4, kind })));
  x.inst.monsters = KINDS; x.w.phase = 'fight'; x.w.packs[0].aggro = true; x.w.packs[0].holder = 1; x.w.leader = 1; x.h.dist = 1; x.h.x = x.h.fx = 12; x.h.y = x.h.fy = 4;
  mates.forEach(([a, b], i) => x.w.units.push(hero(M, 2 + i, a, b, { ...BIG, role: 'melee_dps', chase: true, dist: 1 })));
  const mons = x.w.units.filter((u) => u.side === 'mon'), heroes = x.w.units.filter((u) => u.side !== 'mon');
  for (const m of mons) m.target = 1;
  mons[0].hp = hp;
  for (const h of heroes) h.target = mons[0].id;
  for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; V.occupancy(x.inst); R.positionHeroes(x.inst, x.sc); V.moveAll(x.inst, x.sc); }
  return heroes.map((h) => (h.x - mons[0].x) + ',' + (h.y - mons[0].y)).join(' ');
};
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
/* (or, with `on`, another ground and its Level) */
const sewer = async (M, windowMs, onWindow, [ground, level] = ['millrace_sewer', 12]) => {
  const { DANGER_GROUNDS } = await of(M, 'src/data/danger.js'), { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href), P = await loadPlay(M.root);
  return P.run(ground, level, ['tank', 'melee_dps', 'ranger', 'healer'], { plan: { risk: 'steady', danger: DANGER_GROUNDS[ground].refStep }, spanMs: 1200000, windowMs, secret: '-4611686018427387904', onWindow });
};

/* twenty minutes of a hunt: the boss's target stands south of him, and no hero behind him for long */
async function front(M, boss, who, on) {
  let n = 0, front = 0, behind = 0;
  await sewer(M, 1200000, (o) => {
    const kind = (u) => (Array.isArray(o.units[u]) ? o.units[u][0] : null), heroes = o.members.map((m) => m.hunt.unit_id), track = [...o.track].sort((a, b) => a.atMs - b.atMs);
    const at = (u, t) => { let p = null; for (const s of track) { if (s.atMs > t) break; if (s.u === u) p = s; } return p; };
    for (const b of Object.keys(o.units).filter((u) => kind(u) === boss).map(Number)) {
      const struck = o.events.filter((e) => e.t === b && e.type === 'dmg').map((e) => e.atMs), aims = o.events.filter((e) => e.type === 'target' && e.u === b);
      for (let t = struck[0] + 5000; t < struck[struck.length - 1]; t += 1000) {
        const p = at(b, t), aim = aims.filter((e) => e.atMs <= t).pop(), q = at(aim ? aim.t : heroes[0], t);   // (the pack's first mark, the leader, is told by the pull alone)
        if (!p || !q) continue;
        n++; if (q.y > p.y) front++;
        if (heroes.some((h) => { const s = at(h, t); return s && s.y < p.y && s.y >= p.y - 2 && Math.abs(s.x - p.x) <= 1; })) behind++;
      }
    }
  }, on);
  if (n < 60) return who + ' was fought for ' + n + ' s in twenty minutes';
  return front >= 0.8 * n && behind <= 0.2 * n ? null : `of ${n} s his target stood south of him ${front}, a hero behind him ${behind}`;
}

const cases = {
  corner: async (M) => {
    const one = await fight(M);
    if (one !== '-1,1' && one !== '1,1') return 'alone with the boss the tank stands at ' + one;
    for (const mate of [[12, 3], [13, 3], [14, 3], [14, 4], [12, 5]]) {
      const [a, b] = (await fight(M, { mates: [mate] })).split(' ').map((s) => s.split(',').map(Number));
      if (a[1] !== 1 || Math.abs(a[0]) !== 1) return `with a second front fighter at ${mate} the boss's target stands at ${a}`;
      if (b[1] < 0 || Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) !== 1) return `the second front fighter, from ${mate}, stands at ${b}, the first at ${a}`;
    }
    const [still, side] = (await fight(M, { chase: false, mates: [[13, 3]] })).split(' ');
    return still === '-1,0' && Number(side.split(',')[1]) >= 0 ? null : `with the first told to hold its ground at ${still}, the second stays behind him at ${side}`;
  },
  pull: async (M) => {
    const G = await of(M, 'src/data/hunt-grounds.js'), { MONSTERS } = await of(M, 'src/data/monsters.js'), { gridOfMap } = await of(M, 'src/core/hunt-ground.js'), PC = await of(M, 'src/core/hunt/pull-cycle.js');
    const V = await of(M, 'src/core/hunt/movement.js'), WS = await of(M, 'src/core/hunt/world-state.js'), { walkable } = await of(M, 'src/core/hunt/grid.js'), { HUNT_ROLES } = await of(M, 'src/data/hunt-roles.js');
    const g = G.WORLD_BOSS_GROUNDS.mill_pond, grid = gridOfMap(g.map), warrens = G.HUNT_GROUNDS.coppercap_warrens, [x0, y0, x1, y1] = g.pockets[0].room, m = G.leashMarginOf(g), cx = (x0 + x1) >> 1;
    /* where the leader stands when he pulls the boss at (bx, by) from (sx, sy), and how far he walked */
    const walk = (bx, by, sx, sy, { on = g, p = 0, role = 'tank', kind = 'mossback', pack = [] } = {}) => {
      const w = WS.makeWorld({ ground: on.id, nextId: 9, phase: 'travel', density: 0, routeIdx: on.route.indexOf(p), leader: 1, packs: on.pockets.map((_, i) => ({ alive: i === p, respawnAtMs: 1e12 })) });
      const h = WS.makeUnit({ id: 1, side: 'hero', kind: role, role, alive: true, hp: 1000, maxHp: 1000, x: sx, y: sy, fx: sx, fy: sy, speed: HUNT_ROLES[role].speed, dist: 1, chase: true, tmode: 'nearest', stance: 'balanced' });
      w.units = [h, ...[[kind, bx, by], ...pack].map(([k, x, y], i) => WS.makeUnit({ id: 2 + i, side: 'mon', kind: k, pocket: p, alive: true, hp: 1000, maxHp: 1000, home: [x, y], x, y, fx: x, fy: y, speed: 0 }))];
      const inst = { world: w, ground: on, grid: gridOfMap(on.map), occ: null, makeUnit: WS.makeUnit, monsters: MONSTERS, tier: null }, sc = { atMs: 0, dtMs: 100, emit() {}, track() {}, rng: { int: () => 1, chance: () => false } };
      for (let t = 0; t < 600 && w.phase === 'travel'; t++) { sc.atMs = t * 100; V.occupancy(inst); h.aiMs = Math.max(0, (h.aiMs || 0) - 100); PC.runPhase(inst, sc); V.moveAll(inst, sc); }
      return w.phase === 'travel' ? null : [h.x - bx, h.y - by];
    };
    const ring = { ...warrens, pockets: warrens.pockets.map((q) => ({ ...q, spread: false })) };   // (a pack stood in a ring, which sees nobody coming)
    /* what a fall back left of the Chief's pack, an Off-Tank leading: it went back and forth before them until the hunt ended */
    const left = [['goblin_scavenger', 7, 32], ['goblin_digger', 6, 31], ['hobgoblin_foreman', 8, 32], ['goblin_scavenger', 6, 32], ['goblin_skulker', 6, 30]];
    if (!walk(7, 30, 7, 27, { on: ring, p: 5, role: 'skirmisher', kind: 'chief_coppercap', pack: left })) return 'an Off-Tank leading never pulled the Chief\'s half dead pack';
    let edge = 0;
    for (let y = y1 - 1; y <= y1 + m; y++) for (let x = x0; x <= x1; x++) {
      if (!walkable(grid, x, y)) continue;
      edge++;
      for (const sx of [x0 + 1, x1 - 1]) { const sy = (y0 + y1) >> 1; if (!walkable(grid, sx, sy)) continue; const at = walk(x, y, sx, sy); if (at && at[1] < 1 && y < y1) return `the leader pulled the World Boss at ${x},${y} from ${at}`; if (!at) return `with the boss at ${x},${y}, the room's south edge, the leader never pulled him`; }
    }
    if (!edge) return 'no tile on the room\'s south edge to try';
    /* the Rat King's pack stands level with him: from the west, the east and the north the leader pulls them from south of him */
    const sewer = { on: G.HUNT_GROUNDS.millrace_sewer, p: 5, kind: 'rat_king', pack: [['drain_rat', 53, 23], ['drain_rat', 57, 23]] };
    for (const [sx, sy] of [[51, 23], [55, 19], [57, 20], [52, 27]]) { const at = walk(55, 23, sx, sy, sewer); if (!at || at[1] < 1) return `coming from ${sx},${sy} the leader pulled the Rat King's pack from ${at}`; }
    return null;
  },
  stays: async (M) => {
    const pack = await fight(M, { kinds: ['king', 'rat'] }), rat = await fight(M, { kinds: ['rat'] }), hold = await fight(M, { chase: false }), caller = await fight(M, { kinds: ['caller'] }), called = await fight(M, { kinds: ['caller'], hp: 25000 });
    if (called !== '-1,1' && called !== '1,1') return 'a boss whose helpers have come and gone is fought from ' + called;
    return pack === '-1,0' && rat === '-1,0' && hold === '-1,0' && caller === '-1,0' ? null : `with a rat up ${pack}, a rat alone ${rat}, holding ground ${hold}, a boss who calls helpers ${caller}`;
  },
  hunt: (M) => front(M, 'rat_king', 'the Rat King'),
  chief: (M) => front(M, 'chief_coppercap', 'Chief Coppercap', ['coppercap_warrens', 35]),
  'both-paths': async (M) => {
    const sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
    return sig(await sewer(M, 600000)) === sig(await sewer(M, 100000)) ? null : 'settled in 10-minute and 100-second windows it played two hunts';
  },
};

const R = 'src/core/hunt/roles.js', PC = 'src/core/hunt/pull-cycle.js', also = ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'];
const mutants = [
  { name: 'nobody steps to the front', case: 'corner', edits: [[R, ' && stepToFront(inst, h, mons)) continue;', ' && false) continue;']] },
  { name: 'both take one tile', case: 'corner', edits: [[R, 'good(x, y) && standable(inst, h, b.pocket, x, y));', 'good(x, y));']] },
  { name: 'the second fighter takes the far corner, out of the swing', case: 'corner', edits: [[R, 'const good = !f || f === h ?', 'const good = true ?']] },
  { name: 'the second fighter stays behind him', case: 'corner', edits: [[R, '(x, y) => y >= b.y && (x', '(x, y) => (x']] },
  { name: 'the leader walks out of the room', case: 'pull', edits: [[PC, 'tileKey(inst.grid, x, y)) || !inArea(inst, p, x, y))\n    ||', 'tileKey(inst.grid, x, y)))\n    ||']] },
  { name: 'a leader who walks straight at them goes round him too', case: 'pull', edits: [[PC, 'b = rounds && (own', 'b = !kites(k) && (own']] },
  { name: 'the World Boss is walked straight up to', case: 'pull', edits: [[PC, '(own || mons.length > 1)', '(mons.length > 1)']] },
  { name: 'they step with the pack up', case: 'stays', edits: [[R, 'mons.length === 1 && metInFront(', 'metInFront(']] },
  { name: 'every monster is fought from the front', case: 'stays', edits: [[R, "if (!row || row.boss !== true || inst.ground.hall) return false;", 'if (!row) return false;']] },
  { name: 'a boss with helpers still to call too', case: 'stays', edits: [[R, 'return !line || m.hp * 1000 <= m.maxHp * line || inst.ground.pockets[m.pocket].spawns.length === 1;', 'return true;']] },
  { name: 'a boss who calls helpers never', case: 'stays', edits: [[R, 'return !line || m.hp * 1000 <= m.maxHp * line || inst.ground.pockets[m.pocket].spawns.length === 1;', 'return !line;']] },
  { name: 'a hero holding its ground steps', case: 'stays', edits: [[R, 'standsFront(inst, h)) && h.chase &&', 'standsFront(inst, h)) &&']] },
  { name: 'the tank walks to the pack\'s middle, as before', case: 'pull', edits: [[PC, 'b = rounds && (own', 'b = !rounds && (own']] },
  { name: 'the pull starts in the doorway of his room', case: 'chief', edits: [[PC, '(near < Infinity && cheb(k, mid) <= HUNT_TUNING.packNotice && roomAt(inst, p, k.x, k.y) >= ROOM_MAX)', 'near < Infinity']], also },
];

await suiteH4('hunt-core/boss-front', cases, mutants);
