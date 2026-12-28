// tests/hunt-core/pack-ultimates.mjs — THE CROSSBOW'S, JAVELIN'S, SCYTHE'S AND GRIMOIRE'S ULTIMATE ABILITIES AS THE ONE PLAN CHANGED THEM
// (src/core/hunt/pack-ultimates.js; Tyler, 2026-12-28). Run by run-all.mjs.
//
//   aloft       the pack cannot act for three seconds, and every arrow, bolt and javelin at it is a Critical Hit; a sword's blow is not, and a boss is not in the air
//   pinned      up to six stand still, then each javelin hits again on its way home and takes a second off the hero's other abilities, never off an Ultimate
//   bound       every curse of the party's on the target is on what stands near it, its time starting over; what stands far off has none; without a curse nothing is copied
//   turret      it shoots the enemy on the back line before a nearer one and pushes it away; a Brute and a boss stay where they are
//   cleared     what Dead Weight strikes on its way round lies on the ground and stands farther off; a boss does neither
//   page        nothing fallen, nothing to copy; a Brute's copy strikes everything beside it and stuns, an archer's strikes from where it stands
//   supper      five kills fill it and not four; served, the whole party is healed and attacks faster, and it is empty again
import { suiteH4 } from './fixtures/h4.js';
import { casts, cheb, facing, holds, lost, of } from './fixtures/ultimates.js';

const PU = 'src/core/hunt/pack-ultimates.js', PS = 'src/core/hunt/pack-state.js', SE = 'src/core/hunt/status-effects.js', LT = 'src/core/hunt/late-ultimates.js', AB = 'src/core/hunt/abilities.js';
const bar = (x, id) => { x.inst.heroes[1].slots = [{ rule: { all: [] }, slot: { action: { kind: 'ability', id } } }]; };
const stunned = async (M) => { const E = await of(M, SE); return (m) => !!E.hasEffect(m, 'stuns'); };
const plain = (x) => { x.sc.rng = { int: (lo, hi) => hi, chance: () => false }; };

const cases = {
  aloft: async (M) => {
    const run = async (arm) => { const x = await facing(M, [{ x: 16, y: 3 }, { x: 17, y: 4 }, { x: 16, y: 2, kind: 'boss' }, { x: 24, y: 3 }], { role: 'ranger', arm }, 7); plain(x); x.h.weaponType = arm; x.inst.heroes[1].slots = []; x.inst.ground = { ...x.inst.ground, tower: true }; return x; };
    const x = await run('crossbow'), [a, b, boss, off] = x.mons, S = await stunned(M), base = x.hit(a);
    x.fire('bowled_over', a); if (!S(a) || !S(b) || S(boss) || S(off) || !lost(boss) || lost(off)) return 'it holds ' + x.mons.map(S).join() + ' and struck ' + x.mons.map(lost).join();
    const crit = x.hit(a); if (!(crit > base)) return 'a bolt at one in the air does ' + crit + ', on the ground ' + base;
    if (x.hit(boss) > base) return 'a boss takes a Critical Hit';
    x.step(3100); if (S(a) || x.hit(a) !== base) return 'it is still in the air after three seconds';
    const y = await run('sword'), was = y.hit(y.mons[0]); y.fire('bowled_over', y.mons[0]); return y.hit(y.mons[0]) === was ? null : 'a sword gets the Critical Hit too';
  },
  pinned: async (M) => {
    const x = await facing(M, Array.from({ length: 8 }, (_x, i) => ({ x: 12 + (i % 3), y: 4 + Math.floor(i / 3) })), { role: 'melee_dps', arm: 'javelin' }, 7); plain(x); x.inst.heroes[1].slots = []; const S = await stunned(M);
    x.h.cds = { skewer: x.sc.atMs + 20000, bowled_over: x.sc.atMs + 40000 }; const skewer = x.h.cds.skewer, big = x.h.cds.bowled_over;
    x.fire('tear_loose', x.mons[1]); const held = x.mons.filter(S), was = x.mons.map(lost); if (held.length !== 6) return 'it holds ' + held.length;
    x.step(3800, casts(M, x)); if (x.mons.some((m, i) => lost(m) !== was[i])) return 'they came back early';
    x.step(300, casts(M, x)); const again = x.mons.filter((m, i) => lost(m) > was[i]); if (again.length !== 6 || again.some((m) => !held.includes(m))) return 'on the way back they struck ' + again.length;
    if (skewer - x.h.cds.skewer !== 6000 || x.h.cds.bowled_over !== big) return 'the other abilities are ready ' + (skewer - x.h.cds.skewer) + ' ms sooner, an Ultimate ' + (big - x.h.cds.bowled_over);
    x.step(300); return x.mons.some(S) ? 'they are held for good' : x.counts('tear_loose') === 6 ? null : 'the report counts ' + x.counts('tear_loose');
  },
  bound: async (M) => {
    const run = async (curse) => {
      const x = await facing(M, [{ x: 15, y: 3 }, { x: 17, y: 3 }, { x: 15, y: 6 }, { x: 23, y: 3 }], { role: 'mage', arm: 'grimoire' }, 7); x.inst.heroes[1].slots = [];
      if (curse) { M.status.applyStatus(x.inst, x.mons[0], M.status.statusRow('burning'), { u: 1, scale: 100 }, x.sc); x.step(2000); } return x;
    };
    /* (it waits for a curse: on the gold button it is tried first, and would copy the Weaken alone) */
    const w = await run(false), put = (id) => M.status.applyStatus(w.inst, w.mons[0], M.status.statusRow(id), { u: 1, maxHit: 100, runeTier: 1 }, w.sc);
    put('armor_break'); if (w.aim('loose_binding')) return 'it is cast with no curse on anybody'; put('slow_rot'); if (w.aim('loose_binding') !== w.mons[0]) return 'it is not cast at the cursed one';
    const x = await run(true), [t, a, b, off] = x.mons, left = (m) => ((m.statuses || []).find((s) => s.s === 'burning') || {}).left || 0, old = left(t);
    if (!old) return 'the fixture burns nobody'; x.fire('loose_binding', t);
    if (!(left(a) > old) || !(left(b) > old) || left(off)) return 'they burn for ' + [a, b, off].map(left).join() + ', the target ' + old;
    if (!x.sc.events.some((e) => e.type === 'status_on' && e.t === a.id && e.from === t.id)) return 'no page flies from the target';
    const y = await run(false); y.fire('loose_binding', y.mons[0]); return y.mons.slice(1).some((m) => (m.statuses || []).length) ? 'it copied what was not there' : null;
  },
  turret: async (M) => {
    const run = async (kind) => {
      const x = await facing(M, [{ x: 13, y: 3 }, { x: 17, y: 4, kind }], { role: 'ranger', arm: 'crossbow' }, 7), mate = x.mate(2, 18); x.inst.heroes[1].slots = []; x.mons[0].target = null; x.mons[1].target = mate.id; x.mate2 = mate; x.inst.ground = { ...x.inst.ground, tower: true };
      x.fire('sentry_turret', x.h); x.step(1200, casts(M, x)); return x;
    };
    const x = await run('swarm'), [near, runs] = x.mons; if (!lost(runs) || lost(near)) return 'it shot ' + lost(near) + ' and ' + lost(runs);
    if (!(cheb(runs, x.mate2) > 1)) return 'it still stands beside the mage';
    for (const kind of ['brute', 'boss']) { const y = await run(kind), m = y.mons[1]; if (m.x !== 17 || m.y !== 4) return 'a ' + kind + ' was pushed to ' + m.x + ',' + m.y; if (!lost(m)) return 'a ' + kind + ' was not shot'; }
    return null;
  },
  cleared: async (M) => {
    const run = async (kind) => { const x = await facing(M, [{ x: 13, y: 3, hp: 60000, maxHp: 60000 }, { x: 11, y: 3, kind }], { role: 'melee_dps', arm: 'scythe' }, 2); x.inst.heroes[1].slots = []; x.fire('dead_weight', x.mons[0]); return x; };
    const x = await run('swarm'), by = x.mons[1], S = await stunned(M); if (!lost(by) || !S(by) || cheb(by, x.h) < 2) return 'the other lost ' + lost(by) + ', ' + S(by) + ', at ' + by.x;
    x.step(1600); if (S(by)) return 'it lies there for good';
    const y = await run('boss'), b = y.mons[1]; return lost(b) && !S(b) && b.x === 11 ? null : 'a boss is at ' + b.x + ', ' + S(b);
  },
  page: async (M) => {
    const run = async (kind) => {
      const x = await facing(M, [{ x: 14, y: 3 }, { x: 15, y: 3 }, { x: 13, y: 6, hp: 5, kind }], { role: 'mage', arm: 'grimoire' }, 7); bar(x, 'back_from_the_page'); x.sc.rng = { int: (lo, hi) => hi, chance: () => false };
      x.inst.ground = { ...x.inst.ground, tower: true }; if (x.aim('back_from_the_page')) return 'it starts before anything has fallen'; x.hit(x.mons[2]); if (x.mons[2].alive) return 'the fixture kills nobody';
      if (x.aim('back_from_the_page') !== x.h) return 'it waits with a page to copy';
      x.said = x.fire('back_from_the_page', x.h).find((e) => e.type === 'cast'); x.inst.heroes[1].slots = []; x.step(2000, casts(M, x)); return x;
    };
    const x = await run('brute'), S = await stunned(M); if (typeof x === 'string') return x;
    if (x.said.as !== x.mons[2].id || x.said.ink !== 0) return 'the screen is told ' + x.said.as + ' and ' + x.said.ink;
    if (!lost(x.mons[0]) || !lost(x.mons[1]) || !S(x.mons[0]) || !S(x.mons[1])) return 'a Brute struck ' + x.mons.map(lost).join() + ' and stunned ' + x.mons.map(S).join();
    if (x.aim('back_from_the_page')) return 'one death makes two copies';
    const y = await run('swarm'); if (typeof y === 'string') return y; return lost(y.mons[0]) && !lost(y.mons[1]) && !S(y.mons[0]) ? null : 'a small one struck ' + y.mons.map(lost).join();
  },
  supper: async (M) => {
    const run = async (holdsIt) => {
      const x = await facing(M, Array.from({ length: 17 }, (_x, i) => ({ x: 13 + (i % 6), y: 2 + Math.floor(i / 6), hp: 10 })), { role: 'melee_dps', arm: 'scythe', hp: 1000 }, 2); bar(x, holdsIt ? 'harvest_supper' : 'sweep');
      x.friend = x.mate(2, 10, { hp: 1000 }); x.kill = (n) => { for (let i = 0; i < n; i++) x.hit(x.mons.find((m) => m.alive)); }; return x;
    };
    const x = await run(true); x.kill(4); if (x.aim('harvest_supper')) return 'four kills fill it'; x.kill(1); if (x.aim('harvest_supper') !== x.h) return 'five kills do not fill it';
    x.h.hp = 1000; x.fire('harvest_supper', x.h); if (x.h.hp !== 2250 || x.friend.hp !== 2250) return 'they are at ' + x.h.hp + ' and ' + x.friend.hp;
    const E = await of(M, SE); if (!(E.effectPm(x.h, 'quickPm') > 0) || !(E.effectPm(x.friend, 'quickPm') > 0)) return 'they are no faster';
    if (x.counts('harvest_supper') !== 2500) return 'the report counts ' + x.counts('harvest_supper');
    if (x.aim('harvest_supper')) return 'it is still full'; x.kill(4); if (x.aim('harvest_supper')) return 'the count did not start again';
    const y = await run(false); y.kill(9); return y.aim('harvest_supper') ? 'it fills for a hero without it' : null;
  },
};
const mutants = [
  { name: 'a sword gets the Critical Hit too', case: 'aloft', edits: [[SE, "export const sureCrit = (u, m, tag) => ", "export const sureCrit = (u, m, tag) => ((m.statuses || []).some((st) => st.s === 'aloft') && u.weaponType === 'sword') || "]] },
  { name: 'nothing in the air is struck harder', case: 'aloft', edits: [[SE, 'export const sureCrit = (u, m, tag) => ', 'export const sureCrit = (u, m, tag) => false && ']] },
  { name: 'the javelins stay in the ground', case: 'pinned', edits: [[LT, '  tornLoose(inst, sc, u);\n', '']] },
  { name: 'an Ultimate is ready sooner', case: 'pinned', edits: [[PU, '!ABILITIES[id].tree && ', '']] },
  { name: 'the curses stay on the target', case: 'bound', edits: [[PU, 'if (!list.length) return 0;', 'return 0;']] },
  { name: 'any harm will do', case: 'bound', edits: [['src/core/hunt/pack-state.js', 'STATUSES[st.s].affliction === true && party', 'party']] },
  { name: 'no page flies', case: 'bound', edits: [[PU, '{ from: from.id }', '{}']] },
  { name: 'the turret pushes nobody', case: 'turret', edits: [[AB, 'if (on) shoveFrom(inst, shot.t, on, shot.row.shoves, sc);', '']] },
  { name: 'a Brute is pushed', case: 'turret', edits: [[PU, 'if (!movable(inst, m) || m.alive !== true) return false;', '']] },
  { name: 'the others stand where they stood', case: 'cleared', edits: [[AB, 'shoveFrom(inst, m, u, row.slams.shoves, sc);', '']] },
  { name: 'the copy needs nobody', case: 'page', edits: [[AB, "if (row.selfStatus === 'paged' && noted(hero, FELL) === null) return null;", '']] },
  { name: 'every copy is the same', case: 'page', edits: [[PU, 'return i < 0 ? INK.length - 1 : i;', 'return INK.length - 1;']] },
  { name: 'supper is always ready', case: 'supper', edits: [[AB, 'return noted(hero, FULL) >= row.fills ? hero : null;', 'return hero;']] },
  { name: 'one hero eats alone', case: 'supper', edits: [[LT, '!(h === u || isAlly(h, u))', 'h !== u']] },
  { name: 'supper stays full', case: 'supper', edits: [[AB, 'serve(inst, sc, u, row); drop(u, FULL);', 'serve(inst, sc, u, row);']] },
];

await suiteH4('hunt-core/pack-ultimates', cases, mutants);
