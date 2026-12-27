// tests/hunt-core/last-ultimates.mjs — THE LAST TREES' ULTIMATE ABILITIES IN THE FIGHT (src/core/hunt/last-ultimates.js; Tyler, 2026-12-27). Run by run-all.mjs.
//
//   toad           it takes the enemy winding up, then a caster before a swarm, never a boss or one already held; what it turned stands still and takes a quarter more
//   giant          a basic attack lands on everything within two tiles while it lasts, not on a third tile, and only on its target before and after
//   reflection     an attack spell comes again half a second later, for no mana; an Ultimate Ability and a heal don't; not once it is over
//   dead-weight    a Brute is taken before what is healthier, brought beside the hero through the others and knocked down; a boss stays where it stands and hits nobody
//   ram            everything in the line is hit and knocked down, and the hero stands past them; a boss is never knocked down
//   straight       what is left after a kill lands on the next enemy, and stops with the first it doesn't kill; no kill, no second hit
//   crossbow       it shoots every 1.2 s for 12 s from where it was put down, whatever its hero does, and stops
//   not-yet        a hit that would kill the hero leaves it at 1 HP and starts six seconds: nothing kills it, it attacks twice as fast and its attacks heal it; a hit that leaves
//                  it under a quarter starts them too; not again for a minute, when a hit kills as ever; a hero without it dies
//   tree-slot      each plays from step 8 of its tree in the place of the one it blocks, and none blocks a Counter
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hero } from './fixtures/h1.js';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const LU = 'src/core/hunt/last-ultimates.js', AB = 'src/core/hunt/abilities.js', DM = 'src/core/hunt/damage.js', HP = 50000;
const KINDS = Object.freeze({ swarm: { role: 'swarm', xp: 10 }, brute: { role: 'brute', xp: 10 }, caster: { role: 'caster', xp: 10 }, boss: { role: 'swarm', boss: true } });
const holds = (u, id) => (u.statuses || []).some((st) => st.s === id && st.left > 0);
const lost = (m) => HP - m.hp, cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/* a hero at (12, 3) with `mons` in its fight, every roll the highest it can be */
const facing = async (M, mons, over = {}, range = 1) => {
  const x = oneHero(M, { maxHit: 1000, hp: 5000, maxHp: 5000, mana: 100, maxMana: 100, ...over }, { range, hs: supplySession(M, {}) }, mons.map((m) => ({ hp: HP, maxHp: HP, kind: 'swarm', ...m })));
  x.inst.monsters = KINDS; x.sc.rng = { int: (lo, hi) => hi, chance: () => true }; const [RR, R] = [await of(M, 'src/core/hunt/road-rows.js'), await of(M, 'src/core/roads.js')];
  RR.syncRoads(x.h, RR.partyRoads([R.grantsOf(R.cleanBuild({ weapon: 'club', steps: { anvil: 1 } }))])[0], x.h.maxHp);
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.step = (ms, each) => { for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; M.status.tickStatuses(x.inst, x.sc); if (each) each(); } };
  x.mate = (id, px, o = {}) => { const u = hero(M, id, px, 4, { hp: 5000, maxHp: 5000, mana: 100, maxMana: 100, maxHit: 1000, role: 'mage', ...o }); x.w.units.push(u); x.inst.heroes[id] = { hs: supplySession(M), actionSet: 'hunt', range: 6, slots: [] }; return u; };
  x.fire = (id, target) => { const n = x.sc.events.length; x.h.mana = 100; M.abilities.fire(x.inst, x.h, { row: M.AD.ABILITIES[id], target, lines: [] }, x.sc); return x.sc.events.slice(n); };
  /* (a monster has a role on the scale alone: read there, every blow is off it) */
  x.aim = (id) => { const was = x.inst.ground; x.inst.ground = { ...(was || {}), tower: true }; const t = M.abilities.targetFor(x.inst, x.h, x.inst.heroes[1], M.AD.ABILITIES[id], x.sc, null); x.inst.ground = was; return t; };
  x.counts = (id) => Math.floor((((x.inst.heroes[1].hs.tally || {}).imb || {})[id] || 0) / 1000);
  x.hit = (m, n = 1000) => { const was = m.hp; M.damage.landHit(x.inst, x.sc, x.h, m, n, null, { id: 'basic' }); return was - m.hp; };
  return x;
};
const casts = (M, x) => () => M.abilities.castAbilities(x.inst, x.sc);

const cases = {
  toad: async (M) => {
    const x = await facing(M, [{ x: 13, y: 3, kind: 'boss' }, { x: 13, y: 4 }, { x: 15, y: 3, kind: 'caster', hp: 100 }, { x: 14, y: 4 }], { role: 'healer' }, 7), [boss, near, caster, far] = x.mons;
    if (x.aim('turned_to_a_toad') !== caster) return 'it takes ' + (x.aim('turned_to_a_toad') || {}).id + ' before the caster';
    far.cast = { left: 900 }; if (x.aim('turned_to_a_toad') !== far) return 'it does not take the one winding up'; far.cast = undefined;
    const plain = x.hit(near); x.fire('turned_to_a_toad', near);
    if (!holds(near, 'toad')) return 'nothing was turned';
    const more = x.hit(near); if (Math.abs(more / plain - 1.25) > 0.01) return 'a toad takes ' + more + ' where it took ' + plain;
    const E = await of(M, 'src/core/hunt/status-effects.js'); if (!E.hasEffect(near, 'stuns')) return 'a toad still fights';
    if (x.counts('turned_to_a_toad') !== 1) return 'the report counts ' + x.counts('turned_to_a_toad');
    caster.alive = false; if (x.aim('turned_to_a_toad') !== far) return 'it takes one that is a toad already'; far.alive = false;
    if (x.aim('turned_to_a_toad')) return 'it takes a boss: ' + boss.id;
    x.step(8100); return holds(near, 'toad') ? 'it is a toad for good' : null;
  },
  giant: async (M) => {
    const x = await facing(M, [{ x: 13, y: 3 }, { x: 14, y: 3 }, { x: 12, y: 5 }, { x: 15, y: 3 }], { role: 'melee_dps', target: null }, 1), L = await of(M, LU);
    const swept = () => { const s = L.sweptBy(x.inst, x.h, x.mons[0]); return s ? s.foes.map((m) => m.id - x.mons[0].id).join() : 'none'; };
    if (swept() !== 'none') return 'it sweeps ' + swept() + ' at its own size';
    x.fire('twice_the_size', x.h); if (swept() !== '1,2') return 'twice the size sweeps ' + swept();
    x.h.target = x.mons[0].id; x.h.nextAtMs = 0; const was = x.mons.map((m) => m.hp);
    for (let i = 0; i < 40 && x.mons[0].hp === was[0]; i++) { x.sc.atMs += 100; M.damage.resolveAttacks(x.inst, x.sc); }
    const took = x.mons.map((m, i) => was[i] - m.hp);
    if (!(took[0] > 0) || took[1] <= 0 || took[2] <= 0 || took[3]) return 'one swing landed ' + took.join();
    if (x.counts('twice_the_size') !== took[1] + took[2]) return 'the report counts ' + x.counts('twice_the_size') + ' of ' + (took[1] + took[2]);
    x.step(9100); return swept() === 'none' ? null : 'it stays that size';
  },
  reflection: async (M) => {
    const x = await facing(M, [{ x: 14, y: 3 }], { role: 'mage' }, 7), t = x.mons[0], again = () => { const n = x.sc.events.length; x.step(600, casts(M, x)); return x.sc.events.slice(n).filter((e) => e.type === 'cast'); };
    x.inst.heroes[1].slots = [];
    x.fire('flame_strike', t); if (again().length) return 'a spell came twice without it';
    x.fire('reflection', x.h); const was = t.hp; x.fire('flame_strike', t); const one = was - t.hp, mana = x.h.mana = 50, got = again();
    if (got.length !== 1 || got[0].ability !== 'flame_strike') return 'it cast ' + JSON.stringify(got.map((e) => e.ability));
    if (!(was - t.hp > one)) return 'the second did no damage';
    if (x.h.mana < mana) return 'the second cost mana';
    if (x.counts('reflection') !== was - t.hp - one) return 'the report counts ' + x.counts('reflection') + ' of ' + (was - t.hp - one);
    if (again().length) return 'it came a third time';
    x.fire('white_out', t); if (again().length) return 'an Ultimate Ability came twice';
    x.step(12100); x.fire('flame_strike', t); return again().length ? 'it lasts for good' : null;
  },
  'dead-weight': async (M) => {
    const x = await facing(M, [{ x: 13, y: 3 }, { x: 12, y: 4 }, { x: 17, y: 3, kind: 'brute', hp: 30000 }, { x: 16, y: 5 }], { role: 'melee_dps', arm: 'scythe' }, 2), [a, b, big, out] = x.mons;
    if (x.aim('dead_weight') !== big) return 'it takes ' + (x.aim('dead_weight') || {}).id;
    x.fire('dead_weight', big);
    if (cheb(big, x.h) > 1) return 'the Brute stands at ' + big.x + ',' + big.y;
    if (!(lost(a) > 0) || lost(a) !== lost(b) || lost(out)) return 'it was swung through ' + x.mons.map(lost).join();
    if (!(30000 - big.hp > lost(a) * 2)) return 'the Brute took ' + (30000 - big.hp) + ', the others ' + lost(a);
    if (!holds(big, 'stunned') || holds(a, 'stunned')) return 'the wrong one is on the ground';
    if (x.counts('dead_weight') !== lost(a) + lost(b)) return 'the report counts ' + x.counts('dead_weight');
    const p = await facing(M, [{ x: 13, y: 3 }, { x: 16, y: 5, kind: 'brute', hp: 30000 }, { x: 17, y: 3, hp: 20000 }], { role: 'melee_dps', arm: 'scythe' }, 2), [, , runs] = p.mons, mage = p.mate(2, 18); runs.target = mage.id;
    if (p.aim('dead_weight') !== runs) return 'it leaves the one on the mage and takes ' + (p.aim('dead_weight') || {}).id;
    p.fire('dead_weight', runs); if (runs.x !== 11) return 'it is slammed down on the mage\'s side, at ' + runs.x; if (cheb(runs, p.h) > 1 || runs.target !== p.h.id || !holds(runs, 'kept')) return 'taken off the mage it stands at ' + runs.x + ' and is after ' + runs.target;
    const y = await facing(M, [{ x: 13, y: 3 }, { x: 16, y: 3, kind: 'boss' }], { role: 'melee_dps', arm: 'scythe' }, 2), [c, boss] = y.mons;
    if (y.aim('dead_weight') !== c) return 'it takes the boss first';
    y.fire('dead_weight', boss); return boss.x === 16 && lost(boss) > 0 && !lost(c) && !holds(boss, 'stunned') ? null : 'a boss at ' + boss.x + ' took ' + lost(boss) + ', the other ' + lost(c);
  },
  ram: async (M) => {
    const x = await facing(M, [{ x: 13, y: 3 }, { x: 14, y: 4 }, { x: 13, y: 5 }], { role: 'tank', arm: 'shield' }, 1), [a, b, off] = x.mons;
    x.fire('battering_ram', a);
    if (!lost(a) || !lost(b) || lost(off)) return 'it hit ' + x.mons.map(lost).join();
    if (!holds(a, 'stunned') || !holds(b, 'stunned') || holds(off, 'stunned')) return 'it knocked down the wrong ones';
    if (x.h.x !== 16 || x.h.y !== 3) return 'the hero stands at ' + x.h.x + ',' + x.h.y;
    if (x.counts('battering_ram') !== 2) return 'the report counts ' + x.counts('battering_ram');
    const y = await facing(M, [{ x: 13, y: 3, kind: 'boss' }], { role: 'tank', arm: 'shield' }, 1); y.fire('battering_ram', y.mons[0]); return holds(y.mons[0], 'stunned') ? 'a boss is on the ground' : null;
  },
  straight: async (M) => {
    const row = [{ x: 14, y: 3, hp: 100 }, { x: 15, y: 3, hp: 100 }, { x: 16, y: 3 }, { x: 16, y: 4 }], x = await facing(M, row, { role: 'ranger' }, 7), [a, b, c, d] = x.mons;
    const ev = x.fire('straight_through', a).filter((e) => e.type === 'dmg').map((e) => [e.t, e.amount]);
    if (a.alive || b.alive || !c.alive) return 'it killed ' + x.mons.map((m) => m.alive);
    if (!(lost(c) > 0) || lost(d)) return 'the third took ' + lost(c) + ', the fourth ' + lost(d);
    if (x.counts('straight_through') !== 100 + lost(c) && x.counts('straight_through') !== ev.slice(1).reduce((n, e) => n + e[1], 0)) return 'the report counts ' + x.counts('straight_through') + ' of ' + JSON.stringify(ev);
    const y = await facing(M, [{ x: 14, y: 3 }, { x: 15, y: 3 }], { role: 'ranger' }, 7); y.fire('straight_through', y.mons[0]); const whole = lost(y.mons[0]);
    if (lost(y.mons[1])) return 'it went through one it did not kill';
    if (y.aim('straight_through')) return 'it is shot with nobody to fell';
    const z = await facing(M, [{ x: 13, y: 3 }, { x: 15, y: 3, hp: 100 }, { x: 16, y: 3, hp: 900 }, { x: 16, y: 5, hp: 40000 }], { role: 'ranger' }, 7);
    if (z.aim('straight_through') !== z.mons[2]) return 'it starts with the one at ' + (z.aim('straight_through') || {}).x;
    return Math.abs(100 + 100 + lost(c) - whole) <= 3 ? null : 'of ' + whole + ' it landed ' + (200 + lost(c));
  },
  crossbow: async (M) => {
    const x = await facing(M, [{ x: 14, y: 3 }, { x: 20, y: 3 }], { role: 'ranger', arm: 'crossbow' }, 7), [near, far] = x.mons; x.inst.heroes[1].slots = [];
    x.fire('sentry_turret', x.h); x.h.x = 19;
    const shots = []; let n = x.sc.events.length; x.step(15000, () => { M.abilities.castAbilities(x.inst, x.sc); for (const e of x.sc.events.slice(n)) if (e.type === 'dmg' && e.ability === 'sentry_turret') shots.push(e); n = x.sc.events.length; });
    if (shots.length < 9 || shots.length > 10) return 'it shot ' + shots.length + ' times';
    if (shots.some((e) => e.t !== near.id) || lost(far)) return 'it shot from where its hero went';
    return x.counts('sentry_turret') === lost(near) ? null : 'the report counts ' + x.counts('sentry_turret') + ' of ' + lost(near);
  },
  'not-yet': async (M) => {
    const L = await of(M, LU), Setup = await of(M, 'src/core/hunt-spawn.js'), start = async (hp, bar = ['not_yet']) => {
      const x = await facing(M, [{ x: 13, y: 3 }], { role: 'melee_dps', arm: 'axe' }, 1), [RR, R] = [await of(M, 'src/core/hunt/road-rows.js'), await of(M, 'src/core/roads.js')];
      RR.syncRoads(x.h, RR.partyRoads([R.grantsOf(R.cleanBuild({ weapon: 'dual_axe', steps: { old_scars: 8 } }))])[0], x.h.maxHp); x.h.maxHp = 5000; x.h.hp = hp;
      x.inst.heroes[1].slots = Setup.heroSetup({ weaponType: 'dual_axe', options: {}, level: 40, roads: { weapons: { dual_axe: { steps: { old_scars: 8 } } } }, bar: bar.map((id) => ({ action: { type: 'ability', id }, conditions: [] })) }).slots;   // (the shape a hunt hands the engine)
      x.took = (n) => { M.damage.landHit(x.inst, x.sc, x.mons[0], x.h, n, null, null); return x.h.alive ? x.h.hp : 'dead'; }; return x;
    };
    const plain = await start(100, ['red_harvest']); if (plain.took(9000) !== 'dead') return 'a hero without it lives on';
    const x = await start(100); if (x.took(9000) !== 1 || !holds(x.h, 'not_yet')) return 'the hit that would kill left it at ' + x.h.hp;
    if (x.took(9000) !== 1) return 'it fell inside the six seconds';
    const said = []; x.sc.emit = ((e) => (ev) => { said.push(ev); e(ev); })(x.sc.emit); x.h.hp = 300; x.took(40); x.took(9000); const hits = said.filter((e) => e.type === 'dmg' && e.t === x.h.id);
    if (hits.map((e) => e.saved || '-').join() !== '-,not_yet') return 'the hits say ' + hits.map((e) => e.saved || '-').join() + ', where only the second would have killed';
    L.biteBack(x.inst, x.h, x.sc); if (x.h.hp < 200) return 'its attack gave it ' + (x.h.hp - 1);
    if (x.counts('not_yet') !== x.h.hp - 1) return 'the report counts ' + x.counts('not_yet');
    const E = await of(M, 'src/core/hunt/status-effects.js'); if (E.effectPm(x.h, 'quickPm') !== 1000) return 'it is no faster';
    x.step(6100); if (holds(x.h, 'not_yet')) return 'it lasts for good';
    if (x.took(9000) !== 'dead') return 'it held out twice on one use';
    const y = await start(4000); y.took(500); if (holds(y.h, 'not_yet')) return 'it starts by itself at full strength';
    y.fire('not_yet', y.h); if (!holds(y.h, 'not_yet') || y.took(90000) !== 1) return 'used, it does not hold'; return null;
  },
  'no-pages': async (M) => {
    const { bigFx } = await of(M, 'src/hunt-view/big-moves.js'), fly = (status) => (bigFx({ type: 'status_on', atMs: 0, t: 1, from: 2, status }, 0, () => ({ x: 1, y: 1 }), () => true) || []).length;
    if (!fly('bleed')) return 'no pages fly for a curse passed on';
    const wrong = ['not_yet'].filter(fly); return wrong.length ? 'loose pages fly for ' + wrong.join() : null;
  },
  'tree-slot': async (M) => {
    for (const id of ['turned_to_a_toad', 'twice_the_size', 'reflection', 'dead_weight', 'battering_ram', 'straight_through', 'sentry_turret', 'not_yet']) {
      const row = M.AD.ABILITIES[id], got = (n) => M.AD.learnedMove(id, { [row.tree]: n });
      if (got(7) !== row.pair || got(8) !== id || !M.AD.rivalsOf(row.pair).includes(id)) return id + ' plays ' + got(7) + ' at step 7, ' + got(8) + ' at 8';
      if (M.AD.ABILITIES[row.pair].type === 'reaction') return id + ' blocks a Counter';
    }
    return null;
  },
};
const mutants = [
  { name: 'a boss is turned', case: 'toad', edits: [[LU, '!skip(m) && !isBoss(inst, m) && !hasEffect', '!skip(m) && !hasEffect']] },
  { name: 'the healthiest goes before a caster', case: 'toad', edits: [[LU, ' || (fear(inst, a) - fear(inst, b)) || (int(b.hp)', ' || (int(b.hp)']] },
  { name: 'one winding up is left alone', case: 'toad', edits: [[LU, '(+!!b.cast - +!!a.cast) || (fear', '(fear']] },
  { name: 'it reaches three tiles', case: 'giant', edits: [[LU, 'const r = STATUSES[st.s].sweeps;', 'const r = 3;']] },
  { name: 'the swing lands on one', case: 'giant', edits: [[DM, 'if (wide) for (const m of wide.foes)', 'if (false) for (const m of wide.foes)']] },
  { name: 'the spell never comes again', case: 'reflection', edits: [[AB, 'if (again) castExtra(', 'if (false) castExtra(']] },
  { name: 'an Ultimate Ability comes twice', case: 'reflection', edits: [[LU, 'if (row.tree || !(row.hitPm > 0)', 'if (!(row.hitPm > 0)']] },
  { name: 'it comes again and again', case: 'reflection', edits: [[AB, 'if (u.roads && !pick.extra) echoAfter(', 'if (u.roads) echoAfter(']] },
  { name: 'the Brute is swung through nobody', case: 'dead-weight', edits: [[LU, '(isBoss(inst, t) ? [] : engaged', '(true ? [] : engaged']] },
  { name: 'a boss is swung', case: 'dead-weight', edits: [[LU, '(isBoss(inst, t) ? [] : engaged', '(false ? [] : engaged'], [AB, '(from || cheb(u, t) > 1) && !isBoss(inst, t)', '(from || cheb(u, t) > 1)']] },
  { name: 'the Brute stays where it was', case: 'dead-weight', edits: [[AB, 'if ((from || cheb(u, t) > 1) && !isBoss(inst, t)) dragTo(inst, u, t, sc, from);', '']] },
  { name: 'the hero stops where it stood', case: 'ram', edits: [[AB, '        ramThrough(inst, u, s, covers, row.len, t.pocket, sc);\n', '']] },
  { name: 'nobody falls', case: 'ram', edits: [[AB, 'if (m.alive === true && stunFrom(inst, sc, u, m, row.topplesMs -', 'if (false && stunFrom(inst, sc, u, m, row.topplesMs -']] },
  { name: 'the ram is one tile wide', case: 'ram', edits: [['src/data/abilities.js', "len: 4, wide: 1, maxHits: 8", 'len: 4, maxHits: 8']] },
  { name: 'it is shot with nobody to fell', case: 'straight', edits: [[AB, 'if (fresh.length > 1 && !fresh.some((o) => isBoss(inst, o))) return null;', '']] },
  { name: 'the arrow stops at the first', case: 'straight', edits: [[AB, 'if (!next) break;', 'break;']] },
  { name: 'it goes on with its whole blow', case: 'straight', edits: [[AB, 'landHit(inst, sc, u, next, r.over, el,', 'landHit(inst, sc, u, next, r.over * 2, el,']] },
  { name: 'the crossbow follows its hero', case: 'crossbow', edits: [[LU, 'at = { x: k % 65536, y: Math.floor(k / 65536) };', 'at = { x: u.x, y: u.y };']] },
  { name: 'it shoots twice as often', case: 'crossbow', edits: [[LU, 'stood % row.shotMs) return null;', 'stood % (row.shotMs / 2)) return null;']] },
  { name: 'it lands on the side it came from', case: 'dead-weight', edits: [['src/core/hunt/drag.js', 'from ? -dist2({ x, y }, from) :', '']] },
  { name: 'the scythe leaves the back line to itself', case: 'dead-weight', edits: [[LU, '(loose(b) - loose(a)) || ', '']] },
  { name: 'what it took off the mage goes back to it', case: 'dead-weight', edits: [['src/core/hunt/abilities.js', 'if (row.slams && t.alive === true && !isBoss(inst, t) && looseOnAlly', 'if (false && looseOnAlly']] },
  { name: 'the arrow starts with whoever is nearest', case: 'straight', edits: [[LU, 'mons.filter((m) => int(m.hp) <= roll &&', 'mons.filter((m) => int(m.hp) < 0 &&']] },
  { name: 'a hero falls inside the six seconds', case: 'not-yet', edits: [[LU, "  const st = stackWith(t, 'undying'), on = !!st && STATUSES[st.s].undying === true;", '  const on = false;']] },
  { name: 'a hit it stopped looks like any other', case: 'not-yet', edits: [['src/core/hunt/damage.js', ': r.kept ? { saved: r.kept } : {}', ': {}']] },
  { name: 'it holds out again and again', case: 'not-yet', edits: [[LU, '[NOT_YET.id]: sc.atMs + NOT_YET.cdMs', '[NOT_YET.id]: 0']] },
  { name: 'it holds out for a hero without it', case: 'not-yet', edits: [[LU, 'r.killed && holdsOut(inst, t, sc.atMs)', 'r.killed']] },
];

await suiteH4('hunt-core/last-ultimates', cases, mutants);
