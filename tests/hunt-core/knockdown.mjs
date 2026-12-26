// tests/hunt-core/knockdown.mjs — A BRUTE'S HEAVY HIT KNOCKS THE TANK DOWN (src/core/hunt/knockdown.js; Tyler, 2026-12-25). Run by run-all.mjs.
//
//   falls        a tank a Brute's marked wind-up strikes is Knocked Down for the status's time; no other role falls, no other kind of monster does it
//   stays-up     Stand Fast holds it up; a second hit inside the clock does nothing; a hero with nobody else standing never falls
//   turns        the nearest enemies on it (the role's `turns`) take the other front fighter, held no longer, the rest stay; with no front fighter they take the back row
//   down         a hero on the ground casts nothing and swings at nothing, and does both again once it stands
//   both-paths   the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt, with tanks on the ground in it
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { hero } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const KINDS = Object.freeze({ swarm: { role: 'swarm', xp: 10 }, brute: { role: 'brute', xp: 10 }, warder: { role: 'warder', xp: 10 } });
const isDown = (u) => (u.statuses || []).some((s) => s.s === 'knocked_down' && s.left > 0);
/* a tank at (12, 3) with four enemies on it, the first of `kind`, and `mates` beside it on the Danger scale */
const pack = async (M, { mates = ['melee_dps'], kind = 'brute', role = 'tank', bar } = {}) => {
  const K = await of(M, 'src/core/hunt/knockdown.js');
  const x = oneHero(M, { ...BIG, maxHit: 100, role }, { range: 1, bar, hs: supplySession(M, { bag: {} }) }, [[13, 3], [13, 4], [12, 4], [16, 3]].map(([a, b], i) => ({ ...BIG, x: a, y: b, kind: i ? 'swarm' : kind })));
  x.inst.monsters = KINDS; x.w.risk = 'bold'; x.w.danger = x.w.danger || 0;
  mates.forEach((r, i) => x.w.units.push(hero(M, 2 + i, 10, 3 + i, { ...BIG, role: r })));
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  for (const m of x.mons) { m.target = 1; m.holdMs = 4000; }
  x.hit = (struck = [x.h]) => K.knockDown(x.inst, x.sc, x.mons[0], struck);
  x.run = (ms) => { for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; M.status.tickStatuses(x.inst, x.sc); } };
  return x;
};

const cases = {
  falls: async (M) => {
    const { STATUSES } = await of(M, 'src/data/statuses.js'), x = await pack(M), ms = STATUSES.knocked_down.durationMs;
    if (x.hit() !== 1 || !isDown(x.h)) return 'the tank stood through a Brute\'s heavy hit';
    x.run(ms - 100); if (!isDown(x.h)) return 'it stood up early';
    x.run(200); if (isDown(x.h)) return 'it lay there past ' + ms + ' ms';
    if ((await pack(M, { role: 'melee_dps', mates: ['tank'] })).hit() !== 0) return 'a hero that is no tank fell';
    if ((await pack(M, { kind: 'warder' })).hit() !== 0) return 'a Warder knocked the tank down';
    const off = await pack(M); delete off.w.risk; off.inst.ground = { ...off.inst.ground, tower: true };
    return off.hit() === 0 ? null : 'a tank fell in the Burning Tower, which has its own scale';
  },
  'stays-up': async (M) => {
    const { MONSTER_ROLES } = await of(M, 'src/data/monster-roles.js'), every = MONSTER_ROLES.brute.knocks.everyMs;
    const fast = await pack(M); fast.h.statuses = [{ s: 'standing_fast', left: 3000, src: 1 }];
    if (fast.hit() !== 0) return 'Stand Fast did not hold it up';
    if ((await pack(M, { mates: [] })).hit() !== 0) return 'a hero hunting alone fell';
    const gone = await pack(M); gone.w.units.find((u) => u.id === 2).alive = false;
    if (gone.hit() !== 0) return 'the last hero standing fell';
    const x = await pack(M); x.hit(); x.run(every - 100);
    if (x.hit() !== 0) return 'it fell twice inside ' + every + ' ms';
    x.run(100);
    return x.hit() === 1 ? null : 'it never fell again';
  },
  turns: async (M) => {
    const who = async (mates) => { const x = await pack(M, { mates }); x.hit(); return x.mons.map((m) => m.target + ':' + m.holdMs).join(' '); };
    const front = await who(['mage', 'melee_dps']), back = await who(['mage']);
    if (front !== '3:0 1:4000 3:0 1:4000') return 'with a second front fighter: ' + front;
    return back === '2:0 1:4000 2:0 1:4000' ? null : 'with none: ' + back;
  },
  down: async (M) => {
    const x = await pack(M, { bar: ['power_strike'] }), D = await of(M, 'src/core/hunt/damage.js');
    const acts = () => { const n = x.sc.events.length; x.h.swingLeftMs = 0; x.h.target = x.mons[1].id; x.h.cds = Object.fromEntries(Object.entries(x.h.cds || {}).filter(([k]) => k[0] === '~')); x.h.mana = x.h.maxMana;
      const pick = M.abilities.firstUsable(x.inst, x.h, x.sc); D.resolveAttacks(x.inst, x.sc); return (pick ? 1 : 0) + ':' + (x.sc.events.slice(n).some((e) => e.type === 'dmg' && e.u === 1) ? 1 : 0); };
    x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
    x.hit(); const lying = acts();
    if (lying !== '0:0') return 'on the ground it cast and swung ' + lying;
    x.run(3100); const up = acts();
    return up === '1:1' ? null : 'back on its feet it cast and swung ' + up;
  },
  'both-paths': async (M) => {
    const { DANGER_GROUNDS } = await of(M, 'src/data/danger.js');
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href), P = await loadPlay(M.root), ground = 'hasks_ford';
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const go = (windowMs, seen) => P.run(ground, 45, ['tank', 'melee_dps', 'mage', 'healer'], { plan: { risk: 'bold', danger: DANGER_GROUNDS[ground].refStep }, spanMs: 600000, windowMs, secret: '-4611686018427387904',
      bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => ['chalked_' + r + '_rune', { loaded: 900 }])),
      equipment: (role, i, L) => P.kitFor(L, role), bar: () => P.refBar(ground), onWindow: (out) => { for (const e of out.events || []) seen.push(e); } });
    const shut = [], seen = [], closed = go(600000, shut), viewed = go(100000, seen), sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
    if (sig(closed) !== sig(viewed)) return 'settled in 10-minute and 100-second windows it played two hunts';
    if (canon(shut) !== canon(seen)) return 'the closed and the viewed windows told two stories (' + shut.length + ' and ' + seen.length + ' events)';
    const falls = shut.filter((e) => e.type === 'status_on' && e.status === 'knocked_down');
    if (!falls.length) return 'ten minutes at Hask\'s Ford knocked nobody down';
    const near = falls.find((e, i) => i && e.t === falls[i - 1].t && e.atMs - falls[i - 1].atMs < 60000);
    return near ? 'the same tank fell twice in a minute, at ' + near.atMs : null;
  },
};

const KD = 'src/core/hunt/knockdown.js';
const mutants = [
  { name: 'anybody falls', case: 'falls', edits: [[KD, "h.role !== 'tank' || ", '']] },
  { name: 'it falls in the Burning Tower', case: 'falls', edits: [[KD, '  if (!dangerOn(inst.world)) return 0;\n', '']], also: ['src'] },
  { name: 'Stand Fast holds nobody up', case: 'stays-up', edits: [[KD, "row.heldBy.includes(s.s)", 'false']] },
  { name: 'every heavy hit knocks it down', case: 'stays-up', edits: [[KD, ' || wait(h) > sc.atMs', '']] },
  { name: 'a hero alone falls', case: 'stays-up', edits: [[KD, '    if (!livingHeroesOf(inst).some((o) => o !== h && isAlly(o, h))) continue;\n', '']] },
  { name: 'every enemy turns', case: 'turns', edits: [['src/core/hunt/targeting.js', 'on.slice(0, n)', 'on']] },
  { name: 'nobody turns', case: 'turns', edits: [[KD, '    turnOff(inst, sc, h, row.turns);\n', '']] },
  { name: 'they pick the tank on the ground again', case: 'turns', edits: [['src/core/hunt/monster-roles.js', " || hasEffect(h, 'stuns')", '']] },
  { name: 'it casts from the ground', case: 'down', edits: [['src/core/hunt/abilities.js', " || hasEffect(hero, 'stuns')) return null;", ') return null;']] },
  { name: 'no Brute ever knocks', case: 'both-paths', edits: [['src/core/hunt/monster-spells.js', '  if (struck.length && marked(sp)) knockDown(inst, sc, u, struck);\n', '']], also: ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'] },
];

await suiteH4('hunt-core/knockdown', cases, mutants);
