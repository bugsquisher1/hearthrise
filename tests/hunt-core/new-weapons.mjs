// tests/hunt-core/new-weapons.mjs — THE JAVELIN AND SHIELD, AND THE GRIMOIRE, IN THE FIGHT (owner's yes 2026-12-23; src/data/abilities.js
// disciplines javelin and grimoire). Run by run-all.mjs.
//
//   one-of-a-pair     a bar that names both of a late pair plays the first alone, in either order
//   pinning-throw     the monster it hits is slowed and turns on the thrower, off the ally it was on
//   impale-line       two in a line, never a third, both bleeding
//   resolve-feeds     Hunter's Resolve gives back half of what it deals, never past full Health
//   finishing-throw   harder on a monster under 35% of its Health than on a whole one
//   braces            Shield Brace cuts more than Hold Ground, Hold Ground lasts longer
//   slow-rot-ticks    a curse ticks each second for 6 s, in its own damage type
//   unwrite-bares     a monster's resistance is gone while it is Unwritten and back after; a weakness stays
//   turn-the-page     the caster's curses land on every monster within 2 tiles, none farther, nobody else's; never cast with no curse to copy
//   blood-ledger      the caster's own curse ticks feed it a quarter, only while it stands; another hero's never do
//   last-page         a marked monster's fall hurts those beside it by 8% of its maximum Health, once; an unmarked one's does not
//   both-paths        the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt with both
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession, rngOf } from './fixtures/h4.js';
import { hero, mon, world, instOf, subStep } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const OWN = Object.freeze({ javelin: ['pinning_throw', 'impale', 'spear_volley', 'hunters_resolve', 'shield_brace', 'finishing_throw', 'barbed_spear', 'hold_ground'],
  grimoire: ['ink_lash', 'unwrite', 'slow_rot', 'turn_the_page', 'blood_ledger', 'last_page', 'kindling_page'] });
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
    for (const [w, late, early] of [['javelin', 'barbed_spear', 'impale'], ['javelin', 'hold_ground', 'shield_brace'], ['grimoire', 'kindling_page', 'slow_rot']]) {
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
    return holds(m, 'chill') ? null : 'the pinned monster is not slowed';
  },
  'impale-line': (M) => {
    const x = facing(M, [{ x: 13, y: 3 }, { x: 14, y: 3 }, { x: 15, y: 3 }], { role: 'skirmisher' });
    x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
    x.cast('impale');
    const hit = x.mons.map((m) => (m.hp < BIG.hp ? 1 : 0) + (holds(m, 'bleed') ? 1 : 0)).join();
    return hit === '2,2,0' ? null : 'Impale down a line of three struck and bled ' + hit + ', want 2,2,0';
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
    const taken = (id) => { const x = facing(M, [{ x: 13, y: 3 }], { role: 'skirmisher', ...BIG }); if (id) x.cast(id); const at = (ms) => { x.run(ms); const was = x.h.hp; M.damage.landHit(x.inst, x.sc, x.mons[0], x.h, 1000, null, { id: 't' }); return was - x.h.hp; }; return [at(100), at(5900)]; };
    const none = taken(null), brace = taken('shield_brace'), held = taken('hold_ground');
    if (!(brace[0] < held[0] && held[0] < none[0])) return 'a blow of ' + none[0] + ' lands at ' + brace[0] + ' under Shield Brace and ' + held[0] + ' under Hold Ground';
    return brace[1] === none[1] && held[1] === held[0] ? null : 'after 6 s a blow lands at ' + brace[1] + ' and ' + held[1];
  },
  'slow-rot-ticks': (M) => {
    for (const [id, type] of [['slow_rot', 'poison'], ['kindling_page', 'ember']]) {
      const x = facing(M, [{ x: 15, y: 3 }], { maxHit: 1000 }); x.cast(id);
      if (!holds(x.mons[0], id)) return id + ' laid no curse';
      if (M.status.statusRow(id).damageType !== type) return id + ' deals ' + M.status.statusRow(id).damageType;
      let ticks = 0; for (let t = 0; t < 80; t++) { const was = x.mons[0].hp; x.run(100); if (x.mons[0].hp < was) ticks++; }
      if (ticks !== 6) return id + ' ticked ' + ticks + ' times in 8 s, want 6';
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
    return fall(true) === '400,0' ? null : 'a marked monster of 5000 Health hurt its neighbors by ' + fall(true) + ', want 400,0';
  },
  'both-paths': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), ground = 'muster_barrows';
    const own = (id, over) => slot(id, { conditions: M.AD.suggestedTrigger(M.AD.ABILITIES[id]), ...over });
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
    /* two fours, since a bar plays one of each pair; the self-kept ones on no condition, so ten minutes always bring them */
    const always = (id) => own(id, ['shield_brace', 'hold_ground', 'blood_ledger', 'hunters_resolve'].includes(id) ? { conditions: [], whenBelowPct: 100 } : {});
    for (const drop of [['barbed_spear', 'hold_ground', 'kindling_page'], ['impale', 'shield_brace', 'slow_rot']]) {
      const jav = OWN.javelin.filter((id) => !drop.includes(id)), gri = OWN.grimoire.filter((id) => !drop.includes(id));
      const moves = [jav.map(always), [own('crack_plate')], gri.map(always), [own('greater_mend'), own('circle_of_renewal')]];
      const hands = { 0: { weapon: 'steel_javelin', shield: 'coppercap_shield' }, 1: { weapon: 'steel_warhammer' }, 2: { weapon: 'maple_grimoire', shield: null } };
      const go = (windowMs, seen) => P.run(ground, 62, ['skirmisher', 'melee_dps', 'mage', 'healer'], { spanMs: 600000, windowMs, secret: '-4611686018427387904',
        bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => ['chalked_' + r + '_rune', { loaded: 900 }])),
        equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(hands[i] || {}) }),
        bar: (role, i) => [...P.refBar(ground), ...moves[i]], onWindow: (out) => { for (const e of out.events || []) seen.push(e); } });
      const shut = [], seen = [], closed = go(600000, shut), viewed = go(100000, seen);
      if (sig(closed) !== sig(viewed)) return 'settled in 10-minute and 100-second windows it played two hunts';
      if (canon(shut) !== canon(seen)) return 'the closed and the viewed windows told two stories (' + shut.length + ' and ' + seen.length + ' events)';
      const none = [...jav, ...gri].filter((id) => !shut.some((e) => e.type === 'cast' && e.ability === id));
      if (none.length) return 'never cast on the real settle: ' + none.join(', ');
    }
    return null;
  },
};

const mutants = [
  { name: 'the pinned monster stays on the ally', case: 'pinning-throw', edits: [['src/data/abilities.js', "turnsMs: 4000", 'turnsMs: 0']] },
  { name: 'a curse is copied from anybody', case: 'turn-the-page', edits: [['src/core/hunt/status.js', 's.left > 0 && s.src === src && rowOf(s).affliction === true', 's.left > 0 && rowOf(s).affliction === true']] },
  { name: 'it reads any hero\'s curse for its aim', case: 'turn-the-page', edits: [['src/core/hunt/conditions.js', 's.left > 0 && s.src === hero.id && STATUSES[s.s] &&', 's.left > 0 && STATUSES[s.s] &&']] },
  { name: 'the page turns nothing', case: 'turn-the-page', edits: [['src/core/hunt/abilities.js', 'if (row.spreads) copyAfflictions(', 'if (false) copyAfflictions(']] },
  { name: 'a weakness is unwritten too', case: 'unwrite-bares', edits: [['src/core/hunt/targeting.js', '(pm < 1000 && isBare(unit) ? 1000 : pm)', '(isBare(unit) ? 1000 : pm)']] },
  { name: 'the resistance stays', case: 'unwrite-bares', edits: [['src/core/hunt/targeting.js', '(pm < 1000 && isBare(unit) ? 1000 : pm)', 'pm']] },
  { name: 'the ledger is always open', case: 'blood-ledger', edits: [['src/core/hunt/damage.js', '  if (!st) return;\n  const got', '  if (!st) { u.hp += 1; return; }\n  const got']] },
  { name: 'any monster\'s fall bursts', case: 'last-page', edits: [['src/core/hunt/damage.js', 'STATUSES[s.s] && STATUSES[s.s].burstPm > 0);\n  if (!st) return;', 'STATUSES[s.s] && STATUSES[s.s].burstPm > 0) || { s: \'last_page\', src: 1 };\n  if (!st) return;']] },
  { name: 'the last page is blank', case: 'last-page', edits: [['src/core/hunt/damage.js', 'burstOf(inst, sc, target);', ';']] },
  { name: 'Impale stops at one', case: 'impale-line', edits: [['src/data/abilities.js', "target: 'line', len: 3, maxHits: 2", "target: 'line', len: 3, maxHits: 1"]] },
];

await suiteH4('hunt-core/new-weapons', cases, mutants);
