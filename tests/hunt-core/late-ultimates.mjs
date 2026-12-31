// tests/hunt-core/late-ultimates.mjs — THE LAST SEVEN TREES' ULTIMATE ABILITIES IN THE FIGHT (src/core/hunt/late-ultimates.js; Tyler, 2026-12-27). Run by run-all.mjs.
//
//   ride        the hero rides to the enemy on the mage before a healthier one, knocks it down and has it after itself; the hero never leaves its tile; a boss is not knocked down
//   straw       what stands round it does nothing for four seconds, a boss fights on; then it bursts on everything within two tiles, once
//   keg         it goes off after five seconds, or as the enemy falls, for more the more the enemy took; what stands three tiles away is not hit
//   crossed     a hit that leaves it under 35% of its Health kills it; over that it lives; a boss is never crossed out
//   ink         the copy strikes twice a second for twenty (a small enemy's; pack-ultimates.mjs has the others), going on to the next enemy when one falls, wherever its hero is
//   thrown      a monster's blow from afar lands on the monster while it lasts, for a party mate too; one from beside the hero, and one after it, hurt as ever
//   weak-side   Don't Let Go and All Together take the place of the weaker ability of their weapon, and the stronger one plays on beside them
//   tree-slot   each plays from step 8 of its tree in the place of the one it blocks, and none blocks a Counter
import { suiteH4 } from './fixtures/h4.js';
import { casts, facing, holds, lost, of } from './fixtures/ultimates.js';

const LT = 'src/core/hunt/late-ultimates.js', AB = 'src/core/hunt/abilities.js', DM = 'src/core/hunt/damage.js';
const roads = async (M, x, weapon, steps) => { const [RR, R] = [await of(M, 'src/core/hunt/road-rows.js'), await of(M, 'src/core/roads.js')], hp = x.h.maxHp; RR.syncRoads(x.h, RR.partyRoads([R.grantsOf(R.cleanBuild({ weapon, steps }))])[0], hp); x.h.maxHp = hp; };
const stunned = async (M) => { const E = await of(M, 'src/core/hunt/status-effects.js'); return (m) => !!E.hasEffect(m, 'stuns'); };

const cases = {
  ride: async (M) => {
    const x = await facing(M, [{ x: 13, y: 3 }, { x: 17, y: 3, hp: 20000 }, { x: 12, y: 5 }], { role: 'melee_dps', arm: 'javelin' }, 2), [near, runs] = x.mons, mage = x.mate(2, 18); runs.target = mage.id;
    if (x.aim('dont_let_go') !== runs) return 'it leaves the one on the mage and takes ' + (x.aim('dont_let_go') || {}).id;
    x.fire('dont_let_go', runs);
    if (x.h.x !== 12 || x.h.y !== 3) return 'the hero stands at ' + x.h.x + ',' + x.h.y;
    if (!(runs.hp < 20000) || lost(near)) return 'it struck ' + (20000 - runs.hp) + ' and ' + lost(near);
    if (!holds(runs, 'stunned') || runs.target !== x.h.id || !holds(runs, 'kept')) return 'it is after ' + runs.target;
    if (x.counts('dont_let_go') !== 1) return 'the report counts ' + x.counts('dont_let_go');
    const y = await facing(M, [{ x: 14, y: 3, kind: 'boss' }], { role: 'melee_dps', arm: 'javelin' }, 2); y.fire('dont_let_go', y.mons[0]);
    return lost(y.mons[0]) > 0 && !holds(y.mons[0], 'stunned') ? null : 'a boss took ' + lost(y.mons[0]);
  },
  straw: async (M) => {
    const x = await facing(M, [{ x: 13, y: 3 }, { x: 14, y: 4 }, { x: 13, y: 2, kind: 'boss' }, { x: 17, y: 3 }], { role: 'melee_dps', arm: 'scythe' }, 2), [a, b, boss, off] = x.mons, S = await stunned(M); x.inst.heroes[1].slots = [];
    x.fire('scarecrow', a); if (!S(a) || !S(b) || S(boss) || S(off)) return 'it holds ' + x.mons.map(S).join();
    const was = x.mons.map(lost); x.step(3800, casts(M, x)); if (x.mons.some((m, i) => lost(m) !== was[i])) return 'it burst early';
    x.step(400, casts(M, x)); const got = x.mons.map((m, i) => lost(m) - was[i]);
    if (!(got[0] > 0) || !(got[1] > 0) || !(got[2] > 0) || got[3]) return 'it burst on ' + got.join();
    if (S(a)) return 'it holds them after it is gone';
    if (x.counts('scarecrow') !== got[0] + got[1] + got[2]) return 'the report counts ' + x.counts('scarecrow') + ' of ' + got.join();
    x.step(6000, casts(M, x)); return lost(a) === was[0] + got[0] ? null : 'it burst twice';
  },
  keg: async (M) => {
    const run = async (more, hp) => {
      const x = await facing(M, [{ x: 14, y: 3, ...(hp ? { hp } : {}) }, { x: 15, y: 4 }, { x: 17, y: 3 }], { role: 'ranger', arm: 'crossbow' }, 7); x.inst.heroes[1].slots = [];
      x.fire('powder_keg', x.mons[0]); if (more) x.hit(x.mons[0], more); return x;
    };
    const x = await run(0), [t, by, off] = x.mons; x.step(4800, casts(M, x)); if (lost(by)) return 'it went off early'; x.step(400, casts(M, x));
    const plain = lost(by); if (!(plain > 0) || lost(off)) return 'it hit ' + plain + ' and ' + lost(off);
    if (holds(t, 'keg')) return 'it still stands there';
    const y = await run(10000); y.step(5200, casts(M, y)); if (lost(y.mons[1]) - plain < 4990 || lost(y.mons[1]) - plain > 5010) return '10,000 damage made it ' + (lost(y.mons[1]) - plain) + ' stronger';
    if (y.counts('powder_keg') !== lost(y.mons[1]) + (lost(y.mons[0]) - 10000 - (lost(t) - plain))) return 'the report counts ' + y.counts('powder_keg');
    const z = await run(0, 2000); z.hit(z.mons[0], 5000); return !z.mons[0].alive && lost(z.mons[1]) > plain ? null : 'it fell and the keg gave ' + lost(z.mons[1]);
  },
  crossed: async (M) => {
    const start = async (hp, kind = 'swarm') => { const x = await facing(M, [{ x: 14, y: 3, hp, kind }], { role: 'mage', arm: 'grimoire' }, 7); x.h.cds = { crossed_out: 999999 }; x.fire('crossed_out', x.mons[0]); return x; };
    const x = await start(30000), t = x.mons[0]; if (!holds(t, 'crossed') || !t.alive) return 'its name is whole';
    x.hit(t, t.hp - 17600); if (!t.alive) return 'it fell over the line, at ' + t.hp;
    const n = x.sc.events.length; x.hit(t, 200); if (t.alive) return 'it lives on at ' + t.hp;
    if (!x.sc.events.slice(n).some((e) => e.type === 'kill' && e.t === t.id)) return 'nobody was told';
    if (!(x.h.cds.crossed_out > x.sc.atMs)) return 'the ability is ready again before its time';
    if (x.counts('crossed_out') !== 1) return 'the report counts ' + x.counts('crossed_out');
    const p = await start(30000), m = p.mons[0], was = p.sc.events.length; p.inst.ground = { ...(p.inst.ground || {}), practice: { floorPm: 100 } }; p.hit(m, m.hp - 9000);
    if (!m.alive || m.hp !== m.maxHp) return 'in a practice fight it stands at ' + m.hp + ' of ' + m.maxHp;
    if (p.sc.events.slice(was).some((e) => e.type === 'kill' || e.type === 'xp')) return 'a practice fight counts a kill';
    const y = await start(30000, 'boss'); if (holds(y.mons[0], 'crossed')) return 'a boss is crossed out'; y.hit(y.mons[0], 9000); if (!y.mons[0].alive) return 'a boss fell to it';
    const z = await start(30000); z.step(10100); z.hit(z.mons[0], z.mons[0].hp - 5000); return z.mons[0].alive ? null : 'it lasts for good';
  },
  ink: async (M) => {
    const x = await facing(M, [{ x: 13, y: 3, hp: 1500 }, { x: 15, y: 3 }, { x: 20, y: 3 }], { role: 'mage', arm: 'grimoire' }, 7), [a, b, c] = x.mons; x.inst.heroes[1].slots = [];
    x.fire('back_from_the_page', x.h); x.h.x = 5; const hits = []; let n = x.sc.events.length;
    x.step(23000, () => { M.abilities.castAbilities(x.inst, x.sc); for (const e of x.sc.events.slice(n)) if (e.type === 'dmg' && e.ability === 'back_from_the_page') hits.push(e); n = x.sc.events.length; });
    if (hits.length < 38 || hits.length > 40) return 'it struck ' + hits.length + ' times';
    if (a.alive || !lost(b) || lost(c)) return 'it struck ' + [a.alive, lost(b), lost(c)].join();
    const all = hits.reduce((s, e) => s + e.amount, 0); return Math.abs(x.counts('back_from_the_page') - all) <= 1 ? null : 'the report counts ' + x.counts('back_from_the_page') + ' of ' + all;
  },
  thrown: async (M) => {
    const x = await facing(M, [{ x: 13, y: 3 }, { x: 17, y: 3, kind: 'caster' }], { role: 'melee_dps', arm: 'javelin' }, 2), [near, far] = x.mons, mate = x.mate(2, 10), blow = (m, t, o = null) => { const was = t.hp; M.damage.landHit(x.inst, x.sc, m, t, 300, null, o); return was - t.hp; };
    if (!(blow(far, x.h) > 0)) return 'the fixture strikes nobody'; x.fire('thrown_back', x.h);
    if (blow(far, x.h) || !lost(far)) return 'it was hurt from afar, and the caster lost ' + lost(far);
    const one = lost(far); if (blow(far, mate) || lost(far) !== 2 * one) return 'its party mate was hurt from afar';
    if (!(blow(near, x.h) > 0) || lost(near)) return 'a blow from beside it was thrown back';
    if (!(blow(far, x.h, { id: 'poison', dot: true }) > 0)) return 'a tick was thrown back';
    if (x.counts('thrown_back') !== lost(far)) return 'the report counts ' + x.counts('thrown_back');
    x.step(7100); return blow(far, x.h) > 0 ? null : 'it lasts for good';
  },
  'weak-side': async (M) => {
    for (const [id, d, role, out, stays] of [['dont_let_go', 'javelin', 'melee_dps', 'finishing_throw', 'impale'], ['all_together', 'ranged', 'ranger', 'raking_shot', 'flame_volley']]) {
      const row = M.AD.ABILITIES[id], steps = { [row.tree]: 8 }, slot = (x) => ({ id: 's_' + x, enabled: true, action: { type: 'ability', id: x }, conditions: [], join: 'and' });
      const plays = (await of(M, 'src/core/hunt/conditions.js')).placeBar([out, stays, id].map(slot), role, (x) => M.AD.learnedMove(x, steps), 99, { d, steps }).rows.filter((x) => x.slot.action.type === 'ability').map((x) => x.slot.action.id);
      if (plays[0] !== id || plays.includes(out) || !plays.includes(stays)) return id + ' beside both plays ' + plays;
      if (M.AD.withUltimates([stays, out], d, steps).join() !== [stays, id].join()) return id + ' lands on ' + M.AD.withUltimates([stays, out], d, steps);
    }
    return null;
  },
  'tree-slot': async (M) => {
    for (const id of ['dont_let_go', 'scarecrow', 'powder_keg', 'crossed_out', 'back_from_the_page', 'thrown_back', 'bowled_over', 'tear_loose', 'loose_binding', 'harvest_supper']) {
      const row = M.AD.ABILITIES[id], got = (n) => M.AD.learnedMove(id, { [row.tree]: n });
      if (got(7) !== row.pair || got(8) !== id || !M.AD.rivalsOf(row.pair).includes(id)) return id + ' plays ' + got(7) + ' at step 7, ' + got(8) + ' at 8';
      if (M.AD.ABILITIES[row.pair].type === 'reaction') return id + ' blocks a Counter';
    }
    return null;
  },
};
const mutants = [
  { name: 'the back line is left to itself', case: 'ride', edits: [[LT, 'near.filter((m) => looseOnAlly(inst, u, m))', 'near.filter(() => false)']] },
  { name: 'it goes back to the mage', case: 'ride', edits: [[AB, 'const peels = row.slams ? !isBoss(inst, t) && row.slams.turnsMs : row.rides;', 'const peels = row.slams ? !isBoss(inst, t) && row.slams.turnsMs : 0;']] },
  { name: 'a boss is held by straw', case: 'straw', edits: [[LT, '&& isBoss(inst, m);', '&& false;'], ['src/core/hunt/status.js', '(row.stuns || row.blinds || row.flees) && isMonster(unit)', 'false && isMonster(unit)']] },
  { name: 'it bursts at once', case: 'straw', edits: [[LT, '>= STATUSES.scarecrow.burstsMs', '>= 0']] },
  { name: 'it bursts everywhere', case: 'straw', edits: [[LT, 'm.alive === true && cheb(m, at) <= r', 'm.alive === true']] },
  { name: 'the keg stores nothing', case: 'keg', edits: [[DM, 'fillKeg(inst, target, r.dmg); ', '']] },
  { name: 'it falls and the keg is gone', case: 'keg', edits: [[DM, 'blowKeg(inst, sc, target); blowFuse', 'blowFuse']] },
  { name: 'anybody under half falls', case: 'crossed', edits: [[LT, '> int(m.maxHp) * STATUSES[st.s].endsPm', '> int(m.maxHp) * 500']] },
  { name: 'a line through a name does nothing', case: 'crossed', edits: [[DM, ' crossOut(inst, target, r);', '']] },
  { name: 'a boss is crossed out', case: 'crossed', edits: [[LT, '&& isBoss(inst, m);', '&& false;']] },
  { name: 'the copy strikes twice as often', case: 'ink', edits: [[LT, 'stood % k.everyMs', 'stood % 100']] },
  { name: 'the copy stays with the first', case: 'ink', edits: [[LT, 'if (!hit.length) return;', 'if (!hit.length || at.x !== 13) return;']] },
  { name: 'it blocks Impale', case: 'weak-side', edits: [['src/data/abilities.js', "pair: 'finishing_throw', tree: 'long_throw'", "pair: 'impale', tree: 'long_throw'"]] },
  { name: 'the arrow blocks Flame Volley', case: 'weak-side', edits: [['src/data/abilities.js', "pair: 'raking_shot', tree: 'pathfinder'", "pair: 'flame_volley', tree: 'pathfinder'"]] },
  { name: 'only its own hero is safe', case: 'thrown', edits: [[LT, '(x === t || isAlly(x, t)) && stackWith', 'x === t && stackWith']] },
  { name: 'a blow from beside it comes back too', case: 'thrown', edits: [[LT, ' || cheb(m, t) <= 1) return false;', ') return false;']] },
  { name: 'a practice fight kills what is crossed out', case: 'crossed', edits: [[LT, 'if (standsAgain(inst, m)) r.felled = true; else r.killed = true;', 'r.killed = true;']] },
];

await suiteH4('hunt-core/late-ultimates', cases, mutants);
