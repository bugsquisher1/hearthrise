// tests/hunt-core/new-weapons.mjs — THE JAVELIN AND SHIELD, THE GRIMOIRE AND THE CHAIN SCYTHE IN THE FIGHT (src/data/abilities.js
// disciplines javelin, grimoire and scythe). Run by run-all.mjs.
//
//   one-of-a-pair     a bar that names both of a late pair plays the first alone, in either order
//   pinning-throw     the monster it hits is slowed and turns on the thrower, off the ally it was on, and one more loose one near it; a third never does
//   reap-pulls        three monsters land beside the hero, the ones that shoot first, each on a tile of its own and marked as pulled; never a Brute, a
//                     boss, one behind a wall, or one past its reach, and with none of those left it is not cast
//   far-hook          takes the hero to its target and stuns it for a second, a boss never stunned; it stands with Chase off, and waits for the leader's pull
//   full-circle       hits what was just pulled 1.6 times as hard, for 6 s
//   shackle           chains two, the second the healthiest near; a fifth of what one loses the other loses, once, from the hero that chained them
//   gather-in         the next swing heals every hero 2.5% of its Health for each monster hit, at most five, once; Last Sheaf shields them instead
//   tangle            the next Reap makes each monster it pulls wait 2 s longer for its swing, once
//   harvest-ring      a second off Reap for each monster hit
//   impale-line       three in a line, never a fourth, all bleeding
//   resolve-feeds     Hunter's Resolve gives back half of what it deals, never past full Health
//   finishing-throw   harder on a monster under 35% of its Health than on a whole one
//   braces            Shield Brace cuts more than Hold Ground, Hold Ground lasts longer
//   slow-rot-ticks    a curse ticks each second for 10 s, in its own damage type
//   unwrite-bares     a monster's resistance is gone while it is Unwritten and back after; a weakness stays
//   turn-the-page     the caster's curses land on every monster within 2 tiles, none farther, nobody else's; never cast with no curse to copy
//   blood-ledger      the caster's own curse ticks feed it a quarter, only while it stands; another hero's never do
//   last-page         a marked monster's fall hurts those beside it by 5% of its maximum Health, once; an unmarked one's does not
//   rupture-moves     Full Circle, Harvest Ring, Impale and Barbed Spear each spend one Rupture Rune: the hero's own first, else the Shop's bought
//                     for a bar saved with no rune on it, and with no gold they wait and the hunt goes on; both circles bleed all they hit
//   both-paths        the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt with both
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession, rngOf } from './fixtures/h4.js';
import { hero, mon, world, instOf, subStep } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const OWN = Object.freeze({ javelin: ['pinning_throw', 'impale', 'spear_volley', 'hunters_resolve', 'shield_brace', 'finishing_throw', 'barbed_spear', 'hold_ground'],
  grimoire: ['ink_lash', 'unwrite', 'slow_rot', 'turn_the_page', 'blood_ledger', 'last_page', 'kindling_page'],
  scythe: ['reap', 'long_cut', 'full_circle', 'shackle', 'gather_in', 'far_hook', 'harvest_ring', 'tangle', 'last_sheaf'] });
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const slot = (id, over) => ({ action: { type: 'ability', id }, conditions: [], join: 'and', ...over });
const runes = (M) => supplySession(M, { bag: { chalked_fire_rune: { loaded: 50 }, chalked_poison_rune: { loaded: 50 } } });
const holds = (u, id) => (u.statuses || []).some((st) => st.s === id && st.left > 0);
/* a hero at (12, 3) facing `mons`, and `cast(id, i)` at the i-th of them */
const facing = (M, mons, over) => {
  const x = oneHero(M, { role: 'mage', maxHit: 100, ...over }, { range: 7, hs: runes(M) }, mons.map((m) => ({ ...BIG, ...m })));
  x.sc.rng = rngOf(M, 11);
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.cast = (id, i = 0) => { const row = M.AD.ABILITIES[id]; x.h.mana = x.h.maxMana; M.abilities.fire(x.inst, x.h, { row, target: row.target === 'self' ? x.h : x.mons[i], lines: [] }, x.sc); };
  x.run = (ms) => { const from = x.sc.atMs; for (let t = from + 100; t <= from + ms; t += 100) { x.sc.atMs = t; M.status.tickStatuses(x.inst, x.sc); } };
  return x;
};

const cases = {
  'one-of-a-pair': (M) => {
    const plays = (role, bar) => M.spawn.heroSetup({ weaponType: role, options: {}, bar, partyRoles: [] }).slots.map((r) => r.slot.action.id);
    for (const [w, late, early] of [['javelin', 'barbed_spear', 'impale'], ['javelin', 'hold_ground', 'shield_brace'], ['grimoire', 'kindling_page', 'slow_rot'],
      ['scythe', 'far_hook', 'long_cut'], ['scythe', 'harvest_ring', 'full_circle'], ['scythe', 'tangle', 'shackle'], ['scythe', 'last_sheaf', 'gather_in']]) {
      if (M.AD.pairOf(late) !== early || M.AD.pairedWith(early) !== late) return late + ' and ' + early + ' do not name each other';
      const a = plays(w, [slot(early), slot(late)]), b = plays(w, [slot(late), slot(early)]);
      if (!a.includes(early) || a.includes(late)) return early + ' before ' + late + ' plays ' + a;
      if (!b.includes(late) || b.includes(early)) return late + ' before ' + early + ' plays ' + b;
    }
    return null;
  },
  'pinning-throw': (M) => {
    const j = hero(M, 1, 12, 3, { ...BIG, mana: 100, maxMana: 100, role: 'skirmisher', maxHit: 100 }), k = hero(M, 2, 14, 5, { ...BIG, role: 'mage' });
    const m = mon(M, 10, 0, 14, 4, { ...BIG, target: 2 }), w = world(M, [j, k, m], { leader: 1, packs: [{ aggro: true, holder: null }] });
    const inst = instOf(M, w), sc = subStep(0);
    inst.heroes = { 1: { hs: supplySession(M), range: 3, slots: [] }, 2: { hs: supplySession(M), range: 5, slots: [] } };
    sc.rng = { int: (lo, hi) => hi, chance: () => true };
    M.abilities.fire(inst, j, { row: M.AD.ABILITIES.pinning_throw, target: m, lines: [] }, sc);
    if (m.target !== 1) return 'the pinned monster is still on hero ' + m.target;
    /* three loose on the mage, the first hit: the nearest of the others turns too, the last stays; one already held never turns */
    const q = [mon(M, 11, 0, 14, 4, { ...BIG, target: 2 }), mon(M, 12, 0, 16, 4, { ...BIG, target: 2 }), mon(M, 13, 0, 15, 4, { ...BIG, target: 2 })];
    w.units = [j, k, ...q]; M.abilities.fire(inst, j, { row: M.AD.ABILITIES.pinning_throw, target: q[0], lines: [] }, sc);
    if (q.map((o) => o.target).join() !== '1,2,1') return 'three loose monsters ended on heroes ' + q.map((o) => o.target).join() + ', want 1,2,1';
    return holds(m, 'chill') ? null : 'the pinned monster is not slowed';
  },
  'reap-pulls': (M) => {
    const S = { role: 'melee_dps' }, near = (x) => x.mons.map((m) => (Math.max(Math.abs(m.x - x.h.x), Math.abs(m.y - x.h.y)) <= 1 ? 1 : 0)).join('');
    const at = (mons) => { const x = facing(M, mons, S); x.inst.monsters = { swarm: { role: 'swarm' }, shooter: { role: 'shooter' }, caster: { role: 'caster' }, brute: { role: 'brute' }, boss: { role: 'swarm', boss: true } };
      x.inst.ground = { ...x.inst.ground, tower: true }; x.sc.rng = { int: (lo, hi) => hi, chance: () => true }; return x; };
    const aim = (x) => M.abilities.targetFor(x.inst, x.h, x.inst.heroes[1], M.AD.ABILITIES.reap, x.sc, null);
    const x = at([{ x: 14, y: 3, kind: 'swarm' }, { x: 17, y: 3, kind: 'swarm' }, { x: 15, y: 1, kind: 'shooter' }, { x: 15, y: 5, kind: 'caster' }, { x: 16, y: 4, kind: 'brute' }]);
    const t = aim(x); if (t !== x.mons[2] && t !== x.mons[3]) return 'it aims at a ' + (t && t.kind) + ' first, not at one that shoots';
    x.cast('reap', x.mons.indexOf(t));
    if (near(x) !== '01110') return 'it brought in ' + near(x) + ', want the shooter, the caster and the farther of the swarm (01110)';
    if (new Set(x.w.units.map((u) => u.x + ',' + u.y)).size !== x.w.units.length) return 'two units share a tile after a pull';
    if (x.mons.map((m) => +holds(m, 'pulled')).join('') !== '01110') return 'the marks are ' + x.mons.map((m) => +holds(m, 'pulled')).join('');
    if (x.sc.trackSteps.length !== 3) return x.sc.trackSteps.length + ' steps on the track, want one for each pull';
    const row = at([{ x: 15, y: 3, kind: 'shooter' }, { x: 16, y: 3, kind: 'shooter' }]); row.cast('reap', 1);
    if (near(row) !== '11' || row.mons[0].x + ',' + row.mons[0].y === row.mons[1].x + ',' + row.mons[1].y) return 'two in a row were not each set on a tile of their own';
    for (const [why, m] of [['a Brute', { x: 15, y: 3, kind: 'brute' }], ['a boss', { x: 15, y: 3, kind: 'boss' }],
      ['one 7 tiles away', { x: 18, y: 6, kind: 'swarm' }], ['one behind a wall', { x: 8, y: 1, kind: 'shooter' }], ['one beside the hero', { x: 13, y: 3, kind: 'swarm' }],
      ['one that is not in the fight', { x: 15, y: 3, kind: 'swarm', target: null }]]) if (aim(at([m]))) return 'it takes ' + why;
    return null;
  },
  'far-hook': (M) => {
    const F = M.AD.ABILITIES.far_hook, at = (mons, over) => { const x = facing(M, mons, { role: 'melee_dps', chase: true, ...over }); x.sc.rng = { int: (lo, hi) => hi, chance: () => true }; return x; };
    const aim = (x) => { const t = M.abilities.targetFor(x.inst, x.h, { ...x.inst.heroes[1], range: 1 }, F, x.sc, null); return t ? x.mons.indexOf(t) : null; };
    const x = at([{ x: 13, y: 3 }, { x: 16, y: 3, swingLeftMs: 500 }]);
    x.h.target = x.mons[1].id; if (aim(x) !== 1) return 'its own target four tiles away is not what it takes';
    x.h.target = x.mons[0].id; if (aim(x) !== 1) return 'it settles for the one beside it while another stands off';
    x.cast('far_hook', 1);
    if (x.h.x !== 15 || x.h.y !== 3 || x.mons[1].x !== 16) return 'the hero landed on ' + x.h.x + ',' + x.h.y + ' and the monster stands on ' + x.mons[1].x;
    if (x.h.target !== x.mons[1].id || x.sc.trackSteps.length !== 1) return 'it fights ' + x.h.target + ' after ' + x.sc.trackSteps.length + ' steps on the track';
    if (!(x.mons[1].hp < BIG.hp) || !holds(x.mons[1], 'stunned') || holds(x.mons[1], 'pulled')) return 'it was not struck and stunned, or it counts as pulled';
    M.damage.resolveAttacks(x.inst, x.sc); if (x.mons[1].swingLeftMs !== 500) return 'a stunned monster\'s swing came nearer, ' + x.mons[1].swingLeftMs + ' ms';
    x.run(1000); if (holds(x.mons[1], 'stunned')) return 'it is still stunned after a second';
    M.damage.resolveAttacks(x.inst, x.sc); if (x.mons[1].swingLeftMs !== 400) return 'after the stun its swing does not come, ' + x.mons[1].swingLeftMs + ' ms';
    /* Chase off holds the position; beside it nothing moves */
    for (const [why, y] of [['with Chase off', at([{ x: 16, y: 3 }], { chase: false })], ['beside its target', at([{ x: 13, y: 3 }])]]) {
      y.cast('far_hook'); if (y.h.x !== 12 || !holds(y.mons[0], 'stunned')) return why + ' it stands on ' + y.h.x + (holds(y.mons[0], 'stunned') ? '' : ', not stunned');
    }
    /* the stun ends a wind-up */
    const c = at([{ x: 14, y: 3 }]); c.mons[0].cast = { s: 'x', left: 900 }; c.cast('far_hook'); if (c.mons[0].cast) return 'its wind-up runs on through the stun';
    /* a boss is hooked, never stunned */
    const b = at([{ x: 15, y: 3, kind: 'boss' }]); b.inst.monsters = { boss: { role: 'swarm', boss: true } }; b.cast('far_hook'); if (b.h.x !== 14 || holds(b.mons[0], 'stunned')) return 'on a boss it stands on ' + b.h.x + (holds(b.mons[0], 'stunned') ? ', and stunned it' : '');
    /* out of reach, behind a wall, or while the leader still walks its pull in: none */
    if (aim(at([{ x: 18, y: 6 }])) !== null) return 'it takes one seven tiles away';
    if (aim(at([{ x: 8, y: 1 }])) !== null) return 'it takes one behind a wall';
    const w = at([{ x: 15, y: 3 }]), lead = hero(M, 2, 17, 5, { ...BIG, role: 'tank' }); w.w.units.push(lead); w.w.leader = 2;
    if (aim(w) !== 0) return 'with the leader standing it does not hook';
    lead.path = [[17, 6]]; return aim(w) === null ? null : 'it hooks out while the leader still walks';
  },
  'full-circle': (M) => {
    const hit = (mark, wait = 0) => { const x = facing(M, [{ x: 13, y: 3 }], { role: 'melee_dps', maxHit: 1000 }); x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
      if (mark) M.status.applyStatus(x.inst, x.mons[0], M.status.statusRow('pulled'), { u: 1, maxHit: 1, runeTier: 1 }, x.sc);
      x.run(wait); x.cast('full_circle'); return BIG.hp - x.mons[0].hp; };
    const plain = hit(false), pulled = hit(true), late = hit(true, 6100);
    return pulled > plain * 1.55 && pulled < plain * 1.65 && late === plain ? null : 'it deals ' + plain + ' plain, ' + pulled + ' pulled and ' + late + ' six seconds later';
  },
  'shackle': (M) => {
    const x = facing(M, [{ x: 13, y: 3 }, { x: 14, y: 3, hp: 20000 }, { x: 14, y: 4 }, { x: 18, y: 3 }], { role: 'melee_dps' });
    x.cast('shackle');
    if (x.mons.map((m) => +holds(m, 'shackled')).join('') !== '1010') return 'it chained ' + x.mons.map((m) => +holds(m, 'shackled')).join('') + ', want 1010';
    const other = hero(M, 2, 13, 4, { ...BIG, role: 'mage' }); x.w.units.push(other);
    const was = x.mons.map((m) => m.hp), n = x.sc.events.length;
    M.damage.landHit(x.inst, x.sc, other, x.mons[0], 1000, null, { id: 't', exact: true });
    const lost = x.mons.map((m, i) => was[i] - m.hp).join();
    if (lost !== '1000,0,200,0') return 'a blow of 1000 on one end cost them ' + lost + ', want 1000,0,200,0';
    const d = x.sc.events.slice(n).filter((e) => e.type === 'dmg' && e.t === x.mons[2].id);
    if (d.length !== 1 || d[0].u !== 1) return 'the shared damage is credited to ' + d.map((e) => e.u);
    const y = facing(M, [{ x: 13, y: 3 }, { x: 18, y: 3 }], { role: 'melee_dps' });
    return M.abilities.targetFor(y.inst, y.h, y.inst.heroes[1], M.AD.ABILITIES.shackle, y.sc, null) === null ? null : 'it is cast with no second monster near';
  },
  'gather-in': (M) => {
    const swing = (ready, n) => {
      const x = facing(M, Array.from({ length: n }, (_, i) => ({ x: 11 + (i % 3), y: 2 + 2 * Math.floor(i / 3) })), { role: 'melee_dps', hp: 1000, maxHp: 10000 });
      const ally = hero(M, 2, 17, 5, { hp: 500, maxHp: 1000, role: 'mage' }); x.w.units.push(ally);
      x.sc.rng = { int: (lo, hi) => hi, chance: () => true }; x.cast(ready); if (!holds(x.h, ready)) return 'not ready';
      x.cast('full_circle'); const one = [x.h.hp, ally.hp, x.h.shield || 0, ally.shield || 0].join(); x.cast('full_circle');
      return one + (holds(x.h, ready) || x.h.hp + ',' + ally.hp !== one.split(',').slice(0, 2).join() ? ' and again' : '');
    };
    const got = [swing('gather_in', 2), swing('gather_in', 6), swing('last_sheaf', 2)].join(' | ');
    return got === '1500,550,0,0 | 2250,625,0,0 | 1000,500,600,60' ? null : 'two hit, six hit and a shield on two gave ' + got;
  },
  'tangle': (M) => {
    const x = facing(M, [{ x: 15, y: 3, swingLeftMs: 500 }], { role: 'melee_dps' }); x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
    x.cast('tangle'); x.cast('far_hook'); if (x.mons[0].swingLeftMs !== 500 || !holds(x.h, 'tangle')) return 'Far Hook spent it';
    x.mons[0].x = x.mons[0].fx = 16; x.cast('reap');
    return x.mons[0].swingLeftMs === 2500 && !holds(x.h, 'tangle') ? null : 'a pulled monster with 500 ms to its swing has ' + x.mons[0].swingLeftMs + ', want 2500';
  },
  'harvest-ring': (M) => {
    const x = facing(M, [{ x: 13, y: 3 }, { x: 13, y: 4 }, { x: 11, y: 3 }], { role: 'melee_dps' }); x.sc.atMs = 1000; x.h.cds = { reap: 9000 };
    x.cast('harvest_ring');
    return x.h.cds.reap === 6000 ? null : 'three hit left Reap ready at ' + x.h.cds.reap + ', want 6000';
  },
  'impale-line': (M) => {
    const x = facing(M, [{ x: 13, y: 3 }, { x: 14, y: 3 }, { x: 15, y: 3 }, { x: 16, y: 3 }], { role: 'skirmisher' });
    x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
    x.cast('impale');
    const hit = x.mons.map((m) => (m.hp < BIG.hp ? 1 : 0) + (holds(m, 'bleed') ? 1 : 0)).join();
    return hit === '2,2,2,0' ? null : 'Impale down a line of four struck and bled ' + hit + ', want 2,2,2,0';
  },
  'resolve-feeds': (M) => {
    const fed = (hp) => { const x = facing(M, [{ x: 13, y: 3 }], { role: 'skirmisher', hp, maxHp: 1000 }); x.sc.rng = { int: (lo, hi) => hi, chance: () => true }; x.cast('hunters_resolve'); return { got: x.h.hp - hp, took: BIG.hp - x.mons[0].hp }; };
    const low = fed(100), full = fed(1000);
    if (!(low.took > 0) || low.got !== Math.floor(low.took * M.AD.ABILITIES.hunters_resolve.leechPm / 1000)) return 'a throw of ' + low.took + ' gave back ' + low.got;
    return full.got === 0 ? null : 'it fed a whole hero ' + full.got;
  },
  'finishing-throw': (M) => {
    const hit = (hp) => { const x = facing(M, [{ x: 13, y: 3, hp }], { role: 'skirmisher', maxHit: 1000 }); x.sc.rng = { int: (lo, hi) => hi, chance: () => true }; x.cast('finishing_throw'); return hp - x.mons[0].hp; };
    const whole = hit(50000), low = hit(17000);
    return low > whole * 1.5 && low < whole * 1.7 ? null : 'it deals ' + low + ' to a monster at 34% and ' + whole + ' to a whole one';
  },
  'braces': (M) => {
    const taken = (id) => { const x = facing(M, [{ x: 13, y: 3 }], { role: 'skirmisher', ...BIG }); if (id) x.cast(id); const at = (ms) => { x.run(ms); const was = x.h.hp; M.damage.landHit(x.inst, x.sc, x.mons[0], x.h, 1000, null, { id: 't' }); return was - x.h.hp; }; return [at(100), at(7900)]; };
    const none = taken(null), brace = taken('shield_brace'), held = taken('hold_ground');
    if (!(brace[0] < held[0] && held[0] < none[0])) return 'a blow of ' + none[0] + ' lands at ' + brace[0] + ' under Shield Brace and ' + held[0] + ' under Hold Ground';
    return brace[1] === none[1] && held[1] === held[0] ? null : 'after 8 s a blow lands at ' + brace[1] + ' and ' + held[1];
  },
  'slow-rot-ticks': (M) => {
    for (const [id, type] of [['slow_rot', 'poison'], ['kindling_page', 'ember']]) {
      const x = facing(M, [{ x: 15, y: 3 }], { maxHit: 1000 }); x.cast(id);
      if (!holds(x.mons[0], id)) return id + ' laid no curse';
      if (M.status.statusRow(id).damageType !== type) return id + ' deals ' + M.status.statusRow(id).damageType;
      let ticks = 0; for (let t = 0; t < 120; t++) { const was = x.mons[0].hp; x.run(100); if (x.mons[0].hp < was) ticks++; }
      if (ticks !== 10) return id + ' ticked ' + ticks + ' times in 12 s, want 10';
    }
    return null;
  },
  'unwrite-bares': async (M) => {
    const T = await of(M, 'src/core/hunt/targeting.js'), els = ['ember', 'frost', 'poison'];
    const x = facing(M, [{ x: 15, y: 3 }]), m = x.mons[0], find = (ok) => { for (const k of Object.keys(M.MONSTERS)) for (const e of els) { m.kind = k; m.statuses = []; const pm = T.elementOn(m, e); if (ok(pm)) return [k, e, pm]; } return null; };
      const hard = find((pm) => pm < 1000), weak = find((pm) => pm > 1000);
    if (!hard || !weak) return 'fixture: no monster resists or is weak';
    [m.kind] = hard; m.statuses = []; x.cast('unwrite');
    if (!holds(m, 'unwritten')) return 'Unwrite laid nothing';
    if (T.elementOn(m, hard[1]) !== 1000) return hard + ' still resists while Unwritten: ' + T.elementOn(m, hard[1]);
    x.run(8100);
    if (T.elementOn(m, hard[1]) !== hard[2]) return 'the resistance never came back';
    [m.kind] = weak; m.statuses = []; x.cast('unwrite');
    return T.elementOn(m, weak[1]) === weak[2] ? null : 'a weakness of ' + weak[2] + ' reads ' + T.elementOn(m, weak[1]) + ' while Unwritten';
  },
  'turn-the-page': async (M) => {
    const C = M.conditions, row = M.AD.ABILITIES.turn_the_page, x = facing(M, [{ x: 15, y: 3 }, { x: 17, y: 3 }, { x: 18, y: 3 }, { x: 15, y: 4 }]);
    if (C.spreadAim(x.inst, x.h, 7, row, null)) return 'it aims with no curse to copy';
    M.status.applyStatus(x.inst, x.mons[0], M.status.statusRow('kindling_page'), { u: 99, maxHit: 100, runeTier: 1 }, x.sc);
    if (C.spreadAim(x.inst, x.h, 7, row, null)) return 'it aims at another hero\'s curse';
    x.cast('slow_rot'); const at = C.spreadAim(x.inst, x.h, 7, row, null);
    if (!at || at.aim !== x.mons[0] || at.count !== 3) return 'it aims at ' + (at && at.aim.id) + ' over ' + (at && at.count);
    const scale = JSON.stringify(x.mons[0].statuses.find((s) => s.s === 'slow_rot').scale);
    x.cast('turn_the_page');
    const got = x.mons.map((m) => +holds(m, 'slow_rot')).join(), other = x.mons.slice(1).some((m) => holds(m, 'kindling_page'));
    if (got !== '1,1,0,1') return 'the curse stands on ' + got + ', want 1,1,0,1';
    if (other) return 'another hero\'s curse was copied';
    return JSON.stringify(x.mons[1].statuses.find((s) => s.s === 'slow_rot').scale) === scale ? null : 'the copy lands at another strength';
  },
  'blood-ledger': (M) => {
    const fed = (ledger, src) => {
      const x = facing(M, [{ x: 15, y: 3 }], { hp: 100, maxHp: 100000, maxHit: 10000 }); if (ledger) x.cast('blood_ledger');
      M.status.applyStatus(x.inst, x.mons[0], M.status.statusRow('slow_rot'), { u: src, maxHit: 10000, runeTier: 1 }, x.sc);
      const was = x.h.hp; x.run(1000); return { got: x.h.hp - was, took: BIG.hp - x.mons[0].hp };
    };
    const on = fed(true, 1), off = fed(false, 1), other = fed(true, 99);
    if (!(on.took > 0) || on.got !== Math.floor(on.took / 4)) return 'a tick of ' + on.took + ' fed ' + on.got;
    if (off.got) return 'a curse feeds with no Blood Ledger: ' + off.got;
    return other.got ? 'another hero\'s curse fed it ' + other.got : null;
  },
  'last-page': (M) => {
    const fall = (marked) => {
      const x = facing(M, [{ x: 15, y: 3, hp: 5000, maxHp: 5000 }, { x: 16, y: 3 }, { x: 19, y: 6 }]);
      if (marked) M.status.applyStatus(x.inst, x.mons[0], M.status.statusRow('last_page'), { u: 1, maxHit: 100, runeTier: 1 }, x.sc);
      M.damage.landHit(x.inst, x.sc, x.h, x.mons[0], 9999, null, { id: 't', exact: true });
      return x.mons.slice(1).map((m) => BIG.hp - m.hp).join();
    };
    if (fall(false) !== '0,0') return 'an unmarked monster burst: ' + fall(false);
    return fall(true) === '250,0' ? null : 'a marked monster of 5000 Health hurt its neighbors by ' + fall(true) + ', want 250,0';
  },
  'rupture-moves': (M) => {
    const play = (id, bag, purse) => {
      const hs = supplySession(M, { bag, purse, runes: true });
      const x = oneHero(M, { role: OWN.scythe.includes(id) ? 'melee_dps' : 'skirmisher', maxHit: 1000, mana: 100, maxMana: 100 }, { range: 1, hs, bar: [slot(id)] }, [{ ...BIG, x: 13, y: 3 }, { ...BIG, x: 13, y: 4 }]);
      x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
      M.abilities.castAbilities(x.inst, x.sc);
      const c = x.sc.events.find((e) => e.type === 'cast');
      return { hs, by: c ? c.source + ':' + c.supply : null, bled: x.w.units.filter((u) => u.side === 'mon' && holds(u, 'bleed')).length };
    };
    const price = M.SB.BASIC_INDEX.plain_rupture_rune.price;
    for (const id of ['full_circle', 'harvest_ring', 'impale', 'barbed_spear']) {
      const own = play(id, { chalked_rupture_rune: { loaded: 3 } }, 1000);
      if (own.by !== 'own:chalked_rupture_rune' || own.hs.bag.chalked_rupture_rune.left !== 2 || own.hs.purse !== 1000) return id + ' with 3 Rupture Runes carried cast on ' + own.by + ', ' + own.hs.bag.chalked_rupture_rune.left + ' left, ' + own.hs.purse + ' gp';
      const bare = play(id, {}, 1000);
      if (bare.by !== 'store:plain_rupture_rune' || bare.hs.purse !== 1000 - price || bare.hs.runesOut) return id + ' on a bar with no rune chosen and none carried cast on ' + bare.by + ' with ' + bare.hs.purse + ' gp left';
      const poor = play(id, {}, 0);
      if (poor.by || poor.hs.runesOut) return id + ' with no gold ' + (poor.by ? 'cast on ' + poor.by : 'ended the hunt');
      if (OWN.scythe.includes(id) && bare.bled !== 2) return id + ' bled ' + bare.bled + ' of the 2 it hit';
    }
    return null;
  },
  'both-paths': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), ground = 'muster_barrows';
    const own = (id, over) => slot(id, { conditions: M.AD.suggestedTrigger(M.AD.ABILITIES[id]), ...over });
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
    const cast = new Set(), scythe = (late) => [own('reap'), ...OWN.scythe.filter((id) => id !== 'reap' && !!M.AD.ABILITIES[id].pair === late).map((id) => own(id))];
    /* two fours, since a bar plays one of each pair, and a third with two scythes, one on each half of its pairs; the self-kept ones on no condition, so ten minutes always bring them */
    const always = (id) => own(id, ['shield_brace', 'hold_ground', 'blood_ledger', 'hunters_resolve'].includes(id) ? { conditions: [], whenBelowPct: 100 } : {});
    for (const drop of [['barbed_spear', 'hold_ground', 'kindling_page'], ['impale', 'shield_brace', 'slow_rot'], null]) {
      const jav = OWN.javelin.filter((id) => !drop || !drop.includes(id)), gri = OWN.grimoire.filter((id) => !drop || !drop.includes(id));
      const moves = [jav.map(always), [own('crack_plate')], gri.map(always), [own('greater_mend'), own('circle_of_renewal')]];
      if (!drop) { moves[0] = scythe(false); moves[1] = scythe(true); moves[2] = [own('fireball')]; }
      const hands = !drop ? { 0: { weapon: 'steel_scythe' }, 1: { weapon: 'steel_scythe' } } : { 0: { weapon: 'steel_javelin', shield: 'coppercap_shield' }, 1: { weapon: 'steel_warhammer' }, 2: { weapon: 'maple_grimoire', shield: null } };
      const go = (windowMs, seen) => P.run(ground, 62, [drop ? 'skirmisher' : 'melee_dps', 'melee_dps', 'mage', 'healer'], { spanMs: 600000, windowMs, secret: '-4611686018427387904',
        bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => ['chalked_' + r + '_rune', { loaded: 900 }])),
        equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(hands[i] || {}) }),
        bar: (role, i) => [...P.refBar(ground), ...moves[i]], onWindow: (out) => { for (const e of out.events || []) seen.push(e); } });
      const shut = [], seen = [], closed = go(600000, shut), viewed = go(100000, seen);
      if (sig(closed) !== sig(viewed)) return 'settled in 10-minute and 100-second windows it played two hunts';
      if (canon(shut) !== canon(seen)) return 'the closed and the viewed windows told two stories (' + shut.length + ' and ' + seen.length + ' events)';
      for (const e of shut) if (e.type === 'cast') cast.add(e.ability);
    }
    const none = Object.values(OWN).flat().filter((id) => !cast.has(id));
    return none.length ? 'never cast on the real settle: ' + none.join(', ') : null;
  },
};

const mutants = [
  { name: 'the pinned monster stays on the ally', case: 'pinning-throw', edits: [['src/data/abilities.js', "status: 'chill', turnsMs: 4000", "status: 'chill', turnsMs: 0"]] },
  { name: 'a curse is copied from anybody', case: 'turn-the-page', edits: [['src/core/hunt/status.js', 's.left > 0 && s.src === src && rowOf(s).affliction === true', 's.left > 0 && rowOf(s).affliction === true']] },
  { name: 'it reads any hero\'s curse for its aim', case: 'turn-the-page', edits: [['src/core/hunt/conditions.js', 's.left > 0 && s.src === hero.id && STATUSES[s.s] &&', 's.left > 0 && STATUSES[s.s] &&']] },
  { name: 'the page turns nothing', case: 'turn-the-page', edits: [['src/core/hunt/abilities.js', 'if (row.spreads) copyAfflictions(', 'if (false) copyAfflictions(']] },
  { name: 'a weakness is unwritten too', case: 'unwrite-bares', edits: [['src/core/hunt/targeting.js', '(pm < 1000 && isBare(unit) ? 1000 : pm)', '(isBare(unit) ? 1000 : pm)']] },
  { name: 'the resistance stays', case: 'unwrite-bares', edits: [['src/core/hunt/targeting.js', '(pm < 1000 && isBare(unit) ? 1000 : pm)', 'pm']] },
  { name: 'the ledger feeds nothing', case: 'blood-ledger', edits: [['src/core/hunt/damage.js', 'drinkBack(source, ability.id, r.dmg, sc);', ';']] },
  { name: 'the last page reaches the whole field', case: 'last-page', edits: [['src/core/hunt/damage.js', 'cheb(o, dead) <= BURST_TILES', 'true']] },
  { name: 'the last page is blank', case: 'last-page', edits: [['src/core/hunt/damage.js', 'burstOf(inst, sc, target);', ';']] },
  { name: 'the second loose monster stays', case: 'pinning-throw', edits: [['src/data/abilities.js', 'turns: 2 }),', 'turns: 1 }),']] },
  { name: 'Reap takes a Brute', case: 'reap-pulls', edits: [['src/core/hunt/drag.js', ' && !is(inst, m, HEAVY)', '']] },
  { name: 'Reap takes a boss', case: 'reap-pulls', edits: [['src/core/hunt/drag.js', '!isBoss(inst, m) && ', '']] },
  { name: 'Reap pulls through a wall', case: 'reap-pulls', edits: [['src/core/hunt/drag.js', 'cheb(u, m) > 1 && dist2(u, m) <= row.reach * row.reach && los(inst.grid, u, m))', 'cheb(u, m) > 1 && dist2(u, m) <= row.reach * row.reach)']] },
  { name: 'pulled monsters pile on one tile', case: 'reap-pulls', edits: [['src/core/hunt/drag.js', "(mon.get(k) && mon.get(k) !== m) || ", '']] },
  { name: 'Far Hook moves a hero with Chase off', case: 'far-hook', edits: [['src/core/hunt/drag.js', 'cheb(u, m) <= 1 || u.chase !== true', 'cheb(u, m) <= 1']] },
  { name: 'Far Hook settles for the monster beside the hero', case: 'far-hook', edits: [['src/core/hunt/drag.js', 'is(inst, m, FAR) ? 1 : 2)', 'is(inst, m, FAR) ? 1 : 5)']] },
  { name: 'Far Hook runs out ahead of the pull', case: 'far-hook', edits: [['src/core/hunt/drag.js', '(!waits && dist2', '(dist2']] },
  { name: 'a stunned monster swings', case: 'far-hook', edits: [['src/core/hunt/damage.js', 'if (u.statuses && isHeld(u)) continue;', '']] },
  { name: 'a boss is stunned', case: 'far-hook', edits: [['src/core/hunt/status.js', 'row && (row.stuns || row.blinds || row.flees) && isMonster(unit)', 'row && (row.blinds || row.flees) && isMonster(unit)']] },
  { name: 'the pull leaves no mark', case: 'reap-pulls', edits: [['src/core/hunt/drag.js', "applyStatus(inst, m, statusRow('pulled')", "0 && applyStatus(inst, m, statusRow('pulled')"]] },
  { name: 'the chain echoes back and forth', case: 'shackle', edits: [['src/core/hunt/damage.js', ' && !(ability && ability.link)', ' && !(ability && ability.link && r.dmg < 100)']] },
  { name: 'the swing heals without end', case: 'gather-in', edits: [['src/core/hunt/drag.js', '  u.statuses = u.statuses.filter((s) => s !== st);', '']] },
  { name: 'Harvest Ring gives one second in all', case: 'harvest-ring', edits: [['src/core/hunt/abilities.js', 'row.hastens.ms * reached.length', 'row.hastens.ms']] },
  { name: 'Full Circle bleeds nothing', case: 'rupture-moves', edits: [['src/data/abilities.js', "pm: 1600 }, status: 'bleed',", "pm: 1600 },"]] },
  { name: 'Barbed Spear is free again', case: 'rupture-moves', edits: [['src/data/abilities.js', "rune: 'chalked_rupture_rune', target: 'enemy', hitPm: 1300", "target: 'enemy', hitPm: 1300"]] },
  { name: 'Harvest Ring is free again', case: 'rupture-moves', edits: [['src/data/abilities.js', "rune: 'chalked_rupture_rune', target: 'ring', maxHits: 8, hitPm: 270", "target: 'ring', maxHits: 8, hitPm: 270"]] },
  { name: 'Impale stops at one', case: 'impale-line', edits: [['src/data/abilities.js', "maxHits: 3, hitPm: 1300", "maxHits: 1, hitPm: 1300"]] },
];

await suiteH4('hunt-core/new-weapons', cases, mutants);
