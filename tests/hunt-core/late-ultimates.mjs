// tests/hunt-core/late-ultimates.mjs — THE LAST SEVEN TREES' ULTIMATE ABILITIES IN THE FIGHT (src/core/hunt/late-ultimates.js; Tyler, 2026-12-27). Run by run-all.mjs.
//
//   ride        the hero rides to the enemy on the mage before a healthier one, knocks it down and has it after itself; the hero never leaves its tile; a boss is not knocked down
//   straw       what stands round it does nothing for four seconds, a boss fights on; then it bursts on everything within two tiles, once
//   keg         it goes off after five seconds, or as the enemy falls, for more the more the enemy took; what stands three tiles away is not hit
//   crossed     a hit that leaves it under a fifth of its Health kills it and makes the ability ready again; over that it lives; a boss is never crossed out
//   ink         the copy strikes once a second for twelve, going on to the next enemy when one falls, wherever its hero is
//   thrown      a monster's blow from afar lands on the monster while it lasts, for a party mate too; one from beside the hero, and one after it, hurt as ever
//   supper      at the fifth kill of the party every hero is healed and attacks faster, and the count starts again; without the tree nobody eats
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
    const y = await run(10000); y.step(5200, casts(M, y)); if (lost(y.mons[1]) - plain < 2990 || lost(y.mons[1]) - plain > 3010) return '10,000 damage made it ' + (lost(y.mons[1]) - plain) + ' stronger';
    if (y.counts('powder_keg') !== lost(y.mons[1]) + (lost(y.mons[0]) - 10000 - (lost(t) - plain))) return 'the report counts ' + y.counts('powder_keg');
    const z = await run(0, 2000); z.hit(z.mons[0], 5000); return !z.mons[0].alive && lost(z.mons[1]) > plain ? null : 'it fell and the keg gave ' + lost(z.mons[1]);
  },
  crossed: async (M) => {
    const start = async (hp, kind = 'swarm') => { const x = await facing(M, [{ x: 14, y: 3, hp, kind }], { role: 'mage', arm: 'grimoire' }, 7); x.h.cds = { crossed_out: 999999 }; x.fire('crossed_out', x.mons[0]); return x; };
    const x = await start(16000), t = x.mons[0]; if (!holds(t, 'crossed') || !t.alive) return 'its name is whole';
    x.hit(t, t.hp - 10100); if (!t.alive) return 'it fell over the line, at ' + t.hp;
    const n = x.sc.events.length; x.hit(t, 200); if (t.alive) return 'it lives on at ' + t.hp;
    if (!x.sc.events.slice(n).some((e) => e.type === 'kill' && e.t === t.id)) return 'nobody was told';
    if (x.h.cds.crossed_out !== undefined) return 'the ability is not ready again';
    if (x.counts('crossed_out') !== 1) return 'the report counts ' + x.counts('crossed_out');
    const p = await start(16000), m = p.mons[0], was = p.sc.events.length; p.inst.ground = { ...(p.inst.ground || {}), practice: { floorPm: 100 } }; p.hit(m, m.hp - 9000);
    if (!m.alive || m.hp !== m.maxHp) return 'in a practice fight it stands at ' + m.hp + ' of ' + m.maxHp;
    if (p.sc.events.slice(was).some((e) => e.type === 'kill' || e.type === 'xp')) return 'a practice fight counts a kill';
    if (p.h.cds.crossed_out !== undefined) return 'in a practice fight the ability is not ready again';
    const y = await start(16000, 'boss'); if (holds(y.mons[0], 'crossed')) return 'a boss is crossed out'; y.hit(y.mons[0], 9000); if (!y.mons[0].alive) return 'a boss fell to it';
    const z = await start(16000); z.step(10100); z.hit(z.mons[0], z.mons[0].hp - 5000); return z.mons[0].alive ? null : 'it lasts for good';
  },
  ink: async (M) => {
    const x = await facing(M, [{ x: 13, y: 3, hp: 1500 }, { x: 15, y: 3 }, { x: 20, y: 3 }], { role: 'mage', arm: 'grimoire' }, 7), [a, b, c] = x.mons; x.inst.heroes[1].slots = [];
    x.fire('back_from_the_page', x.h); x.h.x = 5; const hits = []; let n = x.sc.events.length;
    x.step(15000, () => { M.abilities.castAbilities(x.inst, x.sc); for (const e of x.sc.events.slice(n)) if (e.type === 'dmg' && e.ability === 'back_from_the_page') hits.push(e); n = x.sc.events.length; });
    if (hits.length < 11 || hits.length > 12) return 'it struck ' + hits.length + ' times';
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
    x.step(5100); return blow(far, x.h) > 0 ? null : 'it lasts for good';
  },
  supper: async (M) => {
    const run = async (step) => {
      const x = await facing(M, Array.from({ length: 17 }, (_x, i) => ({ x: 13 + (i % 6), y: 2 + Math.floor(i / 6), hp: 10 })), { role: 'melee_dps', arm: 'scythe', hp: 1000 }, 2); await roads(M, x, 'scythe', { full_barn: step });
      x.friend = x.mate(2, 10, { hp: 1000 }); x.kill = (n) => { for (let i = 0; i < n; i++) x.hit(x.mons.find((m) => m.alive)); return [x.h, x.friend].map((h) => h.hp).join(); }; return x;
    };
    const x = await run(8); x.h.hp = 1000; if (x.kill(4) !== '1000,1000') return 'four kills fed them: ' + x.h.hp;
    if (x.kill(1) !== '1750,1750') return 'the fifth left them at ' + x.h.hp + ' and ' + x.friend.hp;
    const E = await of(M, 'src/core/hunt/status-effects.js'); if (E.effectPm(x.h, 'quickPm') !== 400 || E.effectPm(x.friend, 'quickPm') !== 400) return 'they are no faster';
    if (x.counts('harvest_supper') !== 1500) return 'the report counts ' + x.counts('harvest_supper');
    if (x.kill(4) !== '1750,1750' || x.kill(1) !== '2500,2500') return 'the second meal left them at ' + x.h.hp;
    const y = await run(7); y.h.hp = 1000; return y.kill(9) === '1000,1000' ? null : 'they eat at step 7';
  },
  'tree-slot': async (M) => {
    for (const id of ['dont_let_go', 'scarecrow', 'powder_keg', 'crossed_out', 'back_from_the_page', 'thrown_back']) {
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
  { name: 'a boss is held by straw', case: 'straw', edits: [[LT, '&& isBoss(inst, m);', '&& false;'], ['src/core/hunt/status.js', '(row.stuns || row.blinds) && isMonster(unit)', 'false && isMonster(unit)']] },
  { name: 'it bursts at once', case: 'straw', edits: [[LT, '>= STATUSES.scarecrow.burstsMs', '>= 0']] },
  { name: 'it bursts everywhere', case: 'straw', edits: [[LT, 'm.alive === true && cheb(m, at) <= r', 'm.alive === true']] },
  { name: 'the keg stores nothing', case: 'keg', edits: [[DM, 'fillKeg(inst, target, r.dmg); ', '']] },
  { name: 'it falls and the keg is gone', case: 'keg', edits: [[DM, 'blowKeg(inst, sc, target); burstOf', 'burstOf']] },
  { name: 'anybody under half falls', case: 'crossed', edits: [[LT, '> int(m.maxHp) * STATUSES[st.s].endsPm', '> int(m.maxHp) * 500']] },
  { name: 'a line through a name does nothing', case: 'crossed', edits: [[DM, ' crossOut(inst, target, r);', '']] },
  { name: 'it is not ready again', case: 'crossed', edits: [[LT, "drop(u, 'crossed_out'); ", '']] },
  { name: 'a boss is crossed out', case: 'crossed', edits: [[LT, '&& isBoss(inst, m);', '&& false;']] },
  { name: 'the copy strikes twice as often', case: 'ink', edits: [[LT, 'stood % row.fightsMs', 'stood % (row.fightsMs / 2)']] },
  { name: 'the copy stays with the first', case: 'ink', edits: [[LT, "  put(u, INK, m.y * 65536 + m.x);\n  noteMove", '  noteMove'], [LT, "=> dist2(a, at) - dist2(b, at) || a.id - b.id)[0];\n  if (!m) return;\n", "=> dist2(b, at) - dist2(a, at) || a.id - b.id)[0];\n  if (!m) return;\n"]] },
  { name: 'only its own hero is safe', case: 'thrown', edits: [[LT, '(x === t || isAlly(x, t)) && stackWith', 'x === t && stackWith']] },
  { name: 'a blow from beside it comes back too', case: 'thrown', edits: [[LT, ' || cheb(m, t) <= 1) return false;', ') return false;']] },
  { name: 'a practice fight kills what is crossed out', case: 'crossed', edits: [[LT, 'if (standsAgain(inst, m)) r.felled = true; else r.killed = true;', 'r.killed = true;']] },
  { name: 'every kill is a meal', case: 'supper', edits: [[LT, 'if (had < SUPPER.kills) continue;', '']] },
  { name: 'one hero eats alone', case: 'supper', edits: [[LT, '!(h === u || isAlly(h, u))', 'h !== u']] },
  { name: 'nobody is faster for it', case: 'supper', edits: [['src/data/statuses.js', 'durationMs: 10000, maxStacks: 1, quickPm: 400', 'durationMs: 10000, maxStacks: 1, quickPm: 1']] },
];

await suiteH4('hunt-core/late-ultimates', cases, mutants);
