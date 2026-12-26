// tests/hunt-core/boss-front.mjs — A BOSS IS FOUGHT FROM IN FRONT (src/core/hunt/pull-cycle.js travel, roles.js stepToFront; Tyler, 2026-12-25). Run by run-all.mjs.
//
//   corner       beside a boss left alone, a Melee hero on another tile walks to a free corner south of him and stays; a second one takes the other corner
//   stays        with his pack up nobody moves for it, nor beside a monster that is no boss or a boss who has helpers still to call (once they have come and gone, he is turned), nor a hero set to hold its ground
//   hunt         on the Sewer, played by the real settle: the Rat King's target stands south of him, and no hero behind him for long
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
const sewer = async (M, windowMs, onWindow) => {
  const { DANGER_GROUNDS } = await of(M, 'src/data/danger.js'), { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href), P = await loadPlay(M.root);
  return P.run('millrace_sewer', 12, ['tank', 'melee_dps', 'ranger', 'healer'], { plan: { risk: 'steady', danger: DANGER_GROUNDS.millrace_sewer.refStep }, spanMs: 1200000, windowMs, secret: '-4611686018427387904', onWindow });
};

const cases = {
  corner: async (M) => {
    const one = await fight(M);
    if (one !== '-1,1' && one !== '1,1') return 'alone with the boss the tank stands at ' + one;
    const two = (await fight(M, { mates: [[12, 3]] })).split(' ').sort().join(' ');
    return two === '-1,1 1,1' ? null : 'the two front fighters stand at ' + two;
  },
  stays: async (M) => {
    const pack = await fight(M, { kinds: ['king', 'rat'] }), rat = await fight(M, { kinds: ['rat'] }), hold = await fight(M, { chase: false }), caller = await fight(M, { kinds: ['caller'] }), called = await fight(M, { kinds: ['caller'], hp: 25000 });
    if (called !== '-1,1' && called !== '1,1') return 'a boss whose helpers have come and gone is fought from ' + called;
    return pack === '-1,0' && rat === '-1,0' && hold === '-1,0' && caller === '-1,0' ? null : `with a rat up ${pack}, a rat alone ${rat}, holding ground ${hold}, a boss who calls helpers ${caller}`;
  },
  hunt: async (M) => {
    let n = 0, front = 0, behind = 0;
    await sewer(M, 1200000, (o) => {
      const kind = (u) => (Array.isArray(o.units[u]) ? o.units[u][0] : null), heroes = o.members.map((m) => m.hunt.unit_id), track = [...o.track].sort((a, b) => a.atMs - b.atMs);
      const at = (u, t) => { let p = null; for (const s of track) { if (s.atMs > t) break; if (s.u === u) p = s; } return p; };
      for (const b of Object.keys(o.units).filter((u) => kind(u) === 'rat_king').map(Number)) {
        const struck = o.events.filter((e) => e.t === b && e.type === 'dmg').map((e) => e.atMs), aims = o.events.filter((e) => e.type === 'target' && e.u === b);
        for (let t = struck[0] + 5000; t < struck[struck.length - 1]; t += 1000) {
          const p = at(b, t), aim = aims.filter((e) => e.atMs <= t).pop(), q = aim && at(aim.t, t);
          if (!p || !q) continue;
          n++; if (q.y > p.y) front++;
          if (heroes.some((h) => { const s = at(h, t); return s && s.y < p.y && s.y >= p.y - 2 && Math.abs(s.x - p.x) <= 1; })) behind++;
        }
      }
    });
    if (n < 60) return 'the Rat King was fought for ' + n + ' s in twenty minutes';
    return front >= 0.8 * n && behind <= 0.2 * n ? null : `of ${n} s his target stood south of him ${front}, a hero behind him ${behind}`;
  },
  'both-paths': async (M) => {
    const sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
    return sig(await sewer(M, 600000)) === sig(await sewer(M, 100000)) ? null : 'settled in 10-minute and 100-second windows it played two hunts';
  },
};

const R = 'src/core/hunt/roles.js', PC = 'src/core/hunt/pull-cycle.js', also = ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'];
const mutants = [
  { name: 'nobody steps to the front', case: 'corner', edits: [[R, ' && stepToFront(inst, h, mons)) continue;', ' && false) continue;']] },
  { name: 'both take one corner', case: 'corner', edits: [[R, 'corner(b, x, y) && standable(inst, h, b.pocket, x, y));', 'corner(b, x, y));']] },
  { name: 'they step with the pack up', case: 'stays', edits: [[R, 'mons.length === 1 && metInFront(', 'metInFront(']] },
  { name: 'every monster is fought from the front', case: 'stays', edits: [[R, "if (!row || row.boss !== true || inst.ground.hall) return false;", 'if (!row) return false;']] },
  { name: 'a boss with helpers still to call too', case: 'stays', edits: [[R, 'return !line || m.hp * 1000 <= m.maxHp * line || inst.ground.pockets[m.pocket].spawns.length === 1;', 'return true;']] },
  { name: 'a boss who calls helpers never', case: 'stays', edits: [[R, 'return !line || m.hp * 1000 <= m.maxHp * line || inst.ground.pockets[m.pocket].spawns.length === 1;', 'return !line;']] },
  { name: 'a hero holding its ground steps', case: 'stays', edits: [[R, 'standsFront(inst, h)) && h.chase &&', 'standsFront(inst, h)) &&']] },
  { name: 'the tank walks to the pack\'s middle, as before', case: 'hunt', edits: [[PC, 'const b = kites(k) ? null :', 'const b = true ? null :']], also },
];

await suiteH4('hunt-core/boss-front', cases, mutants);
