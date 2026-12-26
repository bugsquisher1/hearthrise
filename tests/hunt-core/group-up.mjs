// tests/hunt-core/group-up.mjs — AN OFF-TANK GROUPS ENEMIES UP BESIDE THE TANK (src/core/hunt/group-up.js; Tyler, 2026-12-26). Run by run-all.mjs.
//
//   drags        Pinning Throw sets the enemy it turns down beside the tank, marked pulled, and that enemy attacks the off-tank
//   strays       it brings in an enemy that stands off too, which keeps attacking the tank; one already beside the tank is never moved
//   heavies      a Brute, a Warder and a boss stay where they are
//   one-a-tile   two enemies brought in stand on two tiles, never on a hero; with every tile round the tank taken nobody moves
//   second-tank  a second tank's Challenge brings what it turns, and up to two that stand off; the tank that holds the lap brings nobody
//   no-tank      with no other tank up nothing is dragged and nobody steps up
//   stands       the off-tank walks to a free tile beside the tank, and leaves those tiles to the enemies when eight are coming
//   picks        a Distance of the player's own (not 1, not the role's number), the back row, or Chase off keeps the off-tank where it was
//   both-paths   the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt, with enemies grouped up in it
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { hero } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const KINDS = Object.freeze({ swarm: { role: 'swarm', xp: 10 }, brute: { role: 'brute', xp: 10 }, warder: { role: 'warder', xp: 10 } });
const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const pulled = (u) => (u.statuses || []).some((s) => s.s === 'pulled' && s.left > 0);
/* the off-tank (hero 1) at (12, 3), the tank (hero 2) at (15, 4), a healer (hero 3) at (10, 6); `mons`: [x, y, target, kind] */
const scene = (M, mons, { role = 'skirmisher', tank = true, chase = true, nearTank = true, runs = 0, dist = 3 } = {}) => {
  const x = oneHero(M, { ...BIG, maxHit: 1, role, chase, dist }, { range: 4, hs: supplySession(M, { bag: {} }) },
    mons.map(([a, b, target, kind]) => ({ ...BIG, x: a, y: b, target, kind: kind || 'swarm' })));
  x.inst.monsters = KINDS; x.w.runs = runs; x.w.risk = 'bold'; x.w.danger = 0;
  if (tank) x.w.units.push(x.k = hero(M, 2, 15, 4, { ...BIG, role: 'tank' }));
  x.w.units.push(hero(M, 3, 10, 6, { ...BIG, role: 'healer' }));
  x.w.phase = 'fight'; Object.assign(x.w.packs[0], { aggro: true, holder: 2 }); x.w.leader = 2; x.h.target = x.w.units[1].id;
  x.h.nearTank = nearTank;
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.sc.rng = { int: (lo) => lo, chance: () => true };
  x.cast = (id, foe) => { const row = M.AD.ABILITIES[id]; M.abilities.fire(x.inst, x.h, { row, target: row.target === 'enemy' ? foe : x.h, lines: [] }, x.sc); };
  return x;
};
const tiles = (x) => x.w.units.map((u) => u.x + ',' + u.y).join(' ');
/* the off-tank's own steps for `ms` */
const walk = async (M, x, ms) => {
  const R = await of(M, 'src/core/hunt/roles.js'), V = await of(M, 'src/core/hunt/movement.js');
  for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; V.occupancy(x.inst); R.positionHeroes(x.inst, x.sc); V.moveAll(x.inst, x.sc); }
  return far(x.h, x.k);
};

const cases = {
  drags: async (M) => {
    const x = scene(M, [[11, 1, 3]]), m = x.mons[0];
    x.cast('pinning_throw', m);
    if (far(m, x.k) !== 1) return 'the enemy it turned stands ' + far(m, x.k) + ' tiles from the tank';
    return m.target !== 1 ? 'it attacks hero ' + m.target : pulled(m) ? null : 'it carries no pull for the screen to slide';
  },
  strays: async (M) => {
    const x = scene(M, [[11, 1, 2], [16, 4, 2], [14, 3, 2]]), [off, a, b] = x.mons, was = [a.x, a.y, b.x, b.y].join();
    x.cast('pinning_throw', off);
    if (far(off, x.k) !== 1) return 'the enemy standing off was left ' + far(off, x.k) + ' tiles away';
    if (off.target !== 2) return 'it left the tank for hero ' + off.target;
    return [a.x, a.y, b.x, b.y].join() === was ? null : 'an enemy beside the tank was moved';
  },
  heavies: async (M) => {
    for (const kind of ['brute', 'warder']) { const x = scene(M, [[11, 1, 3, kind]]), was = tiles(x); x.cast('pinning_throw', x.mons[0]); if (tiles(x) !== was) return 'a ' + kind + ' was dragged'; }
    const x = scene(M, [[11, 1, 3]]), was = tiles(x); x.inst.monsters = { ...KINDS, swarm: { role: 'swarm', xp: 10, boss: true } }; x.mons[0].boss = true;
    x.cast('pinning_throw', x.mons[0]);
    return tiles(x) === was ? null : 'a boss was dragged';
  },
  'one-a-tile': async (M) => {
    const x = scene(M, [[11, 1, 3], [12, 1, 3]]); x.cast('pinning_throw', x.mons[0]);
    if (x.mons.some((m) => far(m, x.k) > 1)) return 'it did not bring both: ' + tiles(x);
    if (new Set(tiles(x).split(' ')).size !== x.w.units.length) return 'two stand on one tile: ' + tiles(x);
    const full = []; for (let a = 13; a <= 17; a++) for (let b = 2; b <= 6; b++) if (a !== 15 || b !== 4) full.push([a, b, 2]);
    const y = scene(M, [[11, 1, 3], ...full]), was = tiles(y); y.cast('pinning_throw', y.mons[0]);
    return tiles(y) === was ? null : 'with no free tile someone moved';
  },
  'second-tank': async (M) => {
    const go = (runs, on) => { const x = scene(M, [[11, 1, on], [10, 2, on], [10, 4, on]], { role: 'tank', runs }); x.cast('challenge'); return x.mons.filter((m) => far(m, x.k) <= 1).length; };
    /* tanks take the lap in turn (targeting.js holderTank): the first lap is hero 1's own. It brings all it turned, and two that were on the tank already. */
    const own = go(0, 3), turned = go(1, 3), off = go(1, 2);
    return own === 0 && turned === 3 && off === 2 ? null : 'its Challenge brought ' + own + ' on its own lap, ' + turned + ' it turned and ' + off + ' that stood off';
  },
  'no-tank': async (M) => {
    const G = await of(M, 'src/core/hunt/group-up.js'), x = scene(M, [[11, 1, 3], [10, 2, 3]], { tank: false }), was = tiles(x);
    x.cast('pinning_throw', x.mons[0]);
    if (tiles(x) !== was) return 'with no tank it dragged';
    if (G.standByTank(x.inst, x.h, x.mons, null)) return 'with no tank it stepped up';
    const dead = scene(M, [[11, 1, 3]]), then = tiles(dead); dead.k.alive = false; dead.cast('pinning_throw', dead.mons[0]);
    return tiles(dead) === then ? null : 'it dragged to a tank that is down';
  },
  stands: async (M) => {
    const few = scene(M, [[16, 4, 2], [16, 3, 2], [16, 5, 2]]), at = await walk(M, few, 3000);
    if (at !== 1) return 'with open spots it stands ' + at + ' tiles from the tank';
    const many = scene(M, [[16, 4, 2], [16, 3, 2], [16, 5, 2], [15, 5, 2], [15, 3, 2], [17, 4, 2], [17, 3, 2], [17, 5, 2]]);
    const G = await of(M, 'src/core/hunt/group-up.js');
    const second = scene(M, [[16, 4, 2], [16, 3, 2]], { role: 'tank', runs: 1 });
    if (G.standByTank(second.inst, second.h, second.mons, null)) return 'a second sword and shield stepped up beside the first';
    return G.standByTank(many.inst, many.h, many.mons, null) ? 'with eight enemies coming it took one of their tiles' : null;
  },
  picks: async (M) => {
    const { nearTankOf } = await of(M, 'src/core/hunt/roles.js');
    const got = [null, {}, { dist: 1 }, { dist: 3 }, { dist: 2 }, { dist: 5 }, { row: 'back' }, { row: 'front' }].map((o) => nearTankOf('skirmisher', o)).join();
    if (got !== 'true,true,true,true,false,false,false,true') return 'who steps up: ' + got;
    for (const o of [{ nearTank: false }, { chase: false, dist: 1 }]) { const at = await walk(M, scene(M, [[16, 4, 2], [16, 3, 2]], o), 3000); if (at <= 1) return 'with ' + JSON.stringify(o) + ' it stepped up'; }
    return null;
  },
  'both-paths': async (M) => {
    const { DANGER_GROUNDS } = await of(M, 'src/data/danger.js');
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href), P = await loadPlay(M.root), ground = 'hasks_ford';
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const go = (windowMs, seen) => P.run(ground, 45, ['tank', 'skirmisher', 'mage', 'healer'], { plan: { risk: 'bold', danger: DANGER_GROUNDS[ground].refStep }, spanMs: 600000, windowMs, secret: '-4611686018427387904',
      bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => ['chalked_' + r + '_rune', { loaded: 900 }])),
      equipment: (role, i, L) => P.kitFor(L, role), bar: () => P.refBar(ground), onWindow: (out) => { for (const e of out.events || []) seen.push(e); } });
    const shut = [], seen = [], closed = go(600000, shut), viewed = go(100000, seen), sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
    if (sig(closed) !== sig(viewed)) return 'settled in 10-minute and 100-second windows it played two hunts';
    if (canon(shut) !== canon(seen)) return 'the closed and the viewed windows told two stories (' + shut.length + ' and ' + seen.length + ' events)';
    return shut.some((e) => e.type === 'status_on' && e.status === 'pulled') ? null : 'ten minutes at Hask\'s Ford grouped nobody up';
  },
};

const GU = 'src/core/hunt/group-up.js', AB = 'src/core/hunt/abilities.js';
const mutants = [
  { name: 'the throw drags nobody', case: 'drags', edits: [[AB, ' groupUp(inst, sc, u, turned, t, row.turns || 1);', '']] },
  { name: 'strays stay off', case: 'strays', edits: [[GU, '[...took, ...more]', 'took']] },
  { name: 'heavies are dragged', case: 'heavies', edits: [[GU, '!m.alive || cheb(m, k) <= 1 || !movable(inst, m)', '!m.alive || cheb(m, k) <= 1']] },
  { name: 'two on one tile', case: 'one-a-tile', edits: [[GU, 'mon.has(t) || hero.has(t) || !landable(inst, m, x, y)', 'false']] },
  { name: 'the holding tank drags', case: 'second-tank', edits: [[GU, 'return k && k !== u ? k : null;', "return k === u ? inst.world.units.find((o) => o.role === 'tank' && o !== u) : k;"]] },
  { name: "a second tank's Challenge drags nobody", case: 'second-tank', edits: [[AB, '      groupUp(inst, sc, u, turns, u, CHALLENGE_GROUPS);\n', '']] },
  { name: 'it groups up round itself', case: 'no-tank', edits: [[GU, 'return k && k !== u ? k : null;', 'return k || u;']] },
  { name: 'it never steps up', case: 'stands', edits: [[GU, 'h.nearTank === true && h.chase && roleOf(h).leads ?', 'false ?']] },
  { name: 'a second tank steps up too', case: 'stands', edits: [[GU, 'h.chase && roleOf(h).leads', 'h.chase']] },
  { name: "it takes an enemy's tile", case: 'stands', edits: [[GU, ' + 1 > AROUND_TANK) return false;', ' > 99) return false;']] },
  { name: 'a picked Distance is ignored', case: 'picks', edits: [['src/core/hunt/roles.js', '[undefined, null, 1, ROLE_DEFAULTS[role] && ROLE_DEFAULTS[role].dist].includes(own.dist)', 'true']] },
  { name: 'Chase off is ignored', case: 'picks', edits: [[GU, 'h.chase && roleOf(h).leads', 'roleOf(h).leads']] },
  { name: 'nobody groups up in a real hunt', case: 'both-paths', edits: [[GU, 'if (best && cheb(best, k) < cheb(m, k)) pullOnto', 'if (false) pullOnto']], also: ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'] },
];

await suiteH4('hunt-core/group-up', cases, mutants);
