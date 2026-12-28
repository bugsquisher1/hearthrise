// tests/hunt-core/spirit-blades.mjs — SPIRIT BLADES IN THE FIGHT (src/data/spirit-blades.js, src/core/hunt/spirit-blades.js). Run by run-all.mjs.
//
//   out-and-home     an ability that sends a blade waits until enough are home; the blade comes back when its time is up
//   guards           each blade home takes `guardPm` off a hit and one away takes nothing off; never past the hero's most
//   there-and-back   it strikes the line on the way out and again at half on the way home
//   edges            Burning Blades: three basic attacks each add one fire hit and leave Burning, the fourth is plain
//   called-home      every blade away comes home, each strikes what stands close, and the hero heals from it; with all home it waits
//   three-ways       a blade each at three enemies; alone, one enemy takes all three
//   closed-circle    all blades home, three hits are halved, the fourth is whole
//   counter          Crossed Blades answers an attack a Parry answers
//   every-blade      four seconds of cuts round the hero, the last one heavier; dead-center: one great hit and the whole party's are larger
//   one-for-each     three allies each hold a blade that guards them and cuts what stands beside them; it comes home after
//   bar-reads        Blades Home and Blades Away hold on the bar; a hero with another weapon never meets them
//   sword-put-away   a sword held alone plays Sword and Shield's; no ability and no Talent of the sword alone is in a table, all still in the code
//   both-paths       the real settle in 10-minute windows (the browser closed) and 100-second windows (viewed) plays one hunt, every ability cast,
//                    and the hero's experience is Magic's
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { hero as unit, mon, world, instOf, subStep } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const BLADES = Object.freeze({ role: 'melee_dps', maxHit: 100, blades: 3, mana: 500, maxMana: 500 });
const holds = (u, id) => (u.statuses || []).some((st) => st.s === id && st.left > 0);
const lost = (u) => BIG.hp - u.hp;
/* a hero's blades are its worn weapon's, set at every boundary (combat-sim.js): here by hand */
const hero = (M, id, x, y, o) => Object.assign(unit(M, id, x, y, o), { blades: o.blades || 0 });
const slot = (id, conditions = []) => ({ action: { type: 'ability', id }, conditions, join: 'and' });
/* a hero at (12, 3) with three blades and `mons`, its rolls the highest they can be */
const facing = (M, mons, over) => {
  const x = oneHero(M, { ...BIG, ...BLADES, ...over }, { range: 1, hs: supplySession(M, { bag: { chalked_fire_rune: { loaded: 50 }, chalked_ice_rune: { loaded: 50 } } }) }, mons.map((m) => ({ ...BIG, ...m })));
  x.h.blades = over && over.blades === 0 ? 0 : 3;
  x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.to = (ms) => { while (x.sc.atMs < ms) { x.sc.atMs += 100; x.inst.atMs = x.sc.atMs; M.status.tickStatuses(x.inst, x.sc); } };
  x.cast = (id, i = 0) => { const row = M.AD.ABILITIES[id]; x.inst.atMs = x.sc.atMs; x.h.mana = x.h.maxMana;
    M.abilities.fire(x.inst, x.h, { row, target: ['self', 'party', 'ring'].includes(row.target) ? x.h : x.mons[i], lines: [] }, x.sc); };
  return x;
};
const NEAR = Object.freeze([{ x: 13, y: 3 }, { x: 13, y: 4 }, { x: 13, y: 2 }]);
/* what a plain hit of `n` takes off the hero now */
const hitFor = (M, x, n = 1000) => { x.h.hp = x.h.maxHp; x.inst.atMs = x.sc.atMs; M.damage.landHit(x.inst, x.sc, x.mons[0], x.h, n, 'physical', null, false); return x.h.maxHp - x.h.hp; };

const cases = {
  'out-and-home': async (M) => {
    const B = await of(M, 'src/core/hunt/spirit-blades.js'), x = facing(M, NEAR), row = M.AD.ABILITIES.wide_orbit;
    x.cast('there_and_back');
    if (B.bladesHome(x.h, x.sc.atMs) !== 2 || B.bladesAway(x.h, x.sc.atMs) !== 1) return 'after There and Back ' + B.bladesHome(x.h, x.sc.atMs) + ' blades are home, want 2';
    if (M.abilities.gateOf(x.h, x.inst.heroes[1], row, x.sc.atMs, x.inst) === null) return 'Wide Orbit was ready with a blade out';
    x.to(M.AD.ABILITIES.there_and_back.awayMs);
    if (B.bladesHome(x.h, x.sc.atMs) !== 3) return 'the blade was not home when its time was up';
    const g = M.abilities.gateOf(x.h, x.inst.heroes[1], row, x.sc.atMs, x.inst);
    return g === null ? null : 'Wide Orbit waits with every blade home: ' + JSON.stringify(g);
  },
  guards: async (M) => {
    const { SPIRIT_BLADES: S } = await of(M, 'src/data/spirit-blades.js'), B = await of(M, 'src/core/hunt/spirit-blades.js');
    const x = facing(M, NEAR), plain = hitFor(M, facing(M, NEAR, { blades: 0 })), got = [];
    for (let out = 0; out <= 3; out++) { x.h.cds = {}; B.sendBlades(x.h, out, 0, 5000); got.push(hitFor(M, x)); }
    const want = [3, 2, 1, 0].map((home) => plain * (1000 - home * S.guardPm) / 1000);
    return got.every((g, i) => Math.abs(g - want[i]) <= 2) ? null : 'a hit with 0 to 3 blades out took ' + got + ', want ' + want;
  },
  'there-and-back': (M) => {
    const x = facing(M, [{ x: 13, y: 3 }, { x: 14, y: 3 }, { x: 13, y: 5 }]);
    x.cast('there_and_back');
    const hits = (i) => x.sc.events.filter((e) => e.type === 'dmg' && e.t === x.mons[i].id).length;
    if (lost(x.mons[2])) return 'it struck an enemy off its line';
    if (!(lost(x.mons[0]) > 0 && lost(x.mons[1]) > 0)) return 'it missed one in its line';
    return hits(0) === 2 && hits(1) === 2 ? null : 'the line took ' + hits(0) + ' and ' + hits(1) + ' strikes, want 2 each';
  },
  edges: (M) => {
    const x = facing(M, [{ x: 13, y: 3 }]), blow = () => { const n = lost(x.mons[0]); x.h.target = x.mons[0].id; x.h.swingLeftMs = 0; M.damage.resolveAttacks(x.inst, x.sc); return lost(x.mons[0]) - n; };
    const plain = blow(); x.cast('burning_blades');
    const took = [blow(), blow(), blow(), blow()];
    if (!took.slice(0, 3).every((n) => n > plain)) return 'the first three attacks took ' + took + ' beside a plain ' + plain;
    if (!holds(x.mons[0], 'burning')) return 'the enemy is not Burning';
    return took[3] === plain ? null : 'the fourth attack still burned (' + took[3] + ' beside ' + plain + ')';
  },
  'called-home': async (M) => {
    const B = await of(M, 'src/core/hunt/spirit-blades.js'), row = M.AD.ABILITIES.called_home, x = facing(M, NEAR), one = facing(M, NEAR);
    if (M.abilities.gateOf(x.h, x.inst.heroes[1], row, x.sc.atMs, x.inst) === null) return 'it was ready with every blade home';
    x.h.hp = one.h.hp = 20000; B.sendBlades(x.h, 3, 0, 9000); B.sendBlades(one.h, 1, 0, 9000);
    x.cast('called_home'); one.cast('called_home');
    if (B.bladesAway(x.h, 0)) return 'a blade is still away';
    if (!(x.h.hp > 20000)) return 'the hero did not heal';
    return lost(x.mons[0]) > 2 * lost(one.mons[0]) ? null : 'three blades took ' + lost(x.mons[0]) + ', one ' + lost(one.mons[0]);
  },
  /* a blade at work for Every Blade or One for Each comes back by itself: a call leaves it out, and so does the condition that asks how many a call would bring */
  'held-blades': async (M) => {
    const B = await of(M, 'src/core/hunt/spirit-blades.js'), row = M.AD.ABILITIES.called_home, x = facing(M, NEAR);
    x.cast('every_blade');
    if (B.bladesHome(x.h, 0) !== 0 || B.bladesAway(x.h, 0) !== 0) return 'nine blades cutting leave ' + B.bladesHome(x.h, 0) + ' home and ' + B.bladesAway(x.h, 0) + ' to call';
    if (M.abilities.gateOf(x.h, x.inst.heroes[1], row, x.sc.atMs, x.inst) === null) return 'Called Home was ready with nothing it could call';
    B.callBlades(x.h, 0); B.sendBlades(x.h, 3, 0, 1000);
    const back = M.AD.ABILITIES.every_blade.awayMs;
    if (B.bladesHome(x.h, back - 100) !== 0) return 'a held blade was called home or taken by another ability';
    return B.bladesHome(x.h, back) === 3 ? null : 'the blades did not come home by themselves';
  },
  'three-ways': (M) => {
    const x = facing(M, NEAR), y = facing(M, [NEAR[0]]);
    x.cast('three_ways'); y.cast('three_ways');
    if (!x.mons.every((m) => lost(m) > 0)) return 'three enemies took ' + x.mons.map(lost);
    return lost(y.mons[0]) === 3 * lost(x.mons[0]) ? null : 'an enemy alone took ' + lost(y.mons[0]) + ', beside others ' + lost(x.mons[0]);
  },
  'closed-circle': async (M) => {
    const B = await of(M, 'src/core/hunt/spirit-blades.js'), x = facing(M, NEAR), before = hitFor(M, x);
    B.sendBlades(x.h, 2, 0, 9000); x.cast('closed_circle');
    if (B.bladesAway(x.h, 0)) return 'a blade is still away';
    const got = [1, 2, 3, 4].map(() => hitFor(M, x));
    return got.slice(0, 3).every((n) => n < before * 0.65) && got[3] === before ? null : 'four hits took ' + got + ', a plain one ' + before;
  },
  counter: async (M) => {
    const F = await of(M, 'src/core/hunt/foe-attacks.js');
    return F.meets('crossed_blades', 'parry') && !F.meets('crossed_blades', 'stand_fast') && !F.meets('wide_orbit', 'parry') ? null : 'Crossed Blades and a Parry do not answer the same attacks';
  },
  'every-blade': (M) => {
    const x = facing(M, [...NEAR, { x: 16, y: 3 }]), took = [];
    x.cast('every_blade');
    const last = M.AD.ABILITIES.every_blade.awayMs / 1000 - 1;
    for (let s = 1; s <= last + 2; s++) { const n = lost(x.mons[0]); x.to(s * 1000); took.push(lost(x.mons[0]) - n); }
    if (lost(x.mons[3])) return 'it cut an enemy four tiles off';
    if (!(took[0] > 0 && took[0] === took[1] && took[1] === took[2])) return 'the seconds took ' + took;
    return took[last - 1] === took[0] && took[last] >= took[0] * 2.9 && took[last + 1] === 0 ? null : 'the last cut is no fall: ' + took;
  },
  'dead-center': (M) => {
    const j = hero(M, 1, 12, 3, { ...BIG, ...BLADES }), k = hero(M, 2, 11, 3, { ...BIG, role: 'mage', maxHit: 100 }), m = mon(M, 10, 0, 13, 3, { ...BIG, target: 1 });
    const inst = instOf(M, world(M, [j, k, m], { leader: 1, packs: [{ aggro: true, holder: null }] })), sc = subStep(0); inst.atMs = 0;
    inst.heroes = { 1: { hs: supplySession(M), range: 1, slots: [] }, 2: { hs: supplySession(M), range: 5, slots: [] } }; sc.rng = { int: (lo, hi) => hi, chance: () => false };
    const mate = () => { const n = m.hp; M.damage.landHit(inst, sc, k, m, 1000, 'physical', null, false); return n - m.hp; }, before = mate(), full = m.hp;
    M.abilities.fire(inst, j, { row: M.AD.ABILITIES.dead_center, target: m, lines: [] }, sc);
    if (!(full - m.hp > 0)) return 'it struck nothing';
    return mate() > before * 1.1 ? null : "another hero's hit took " + before + ' before and no more after';
  },
  'one-for-each': async (M) => {
    const B = await of(M, 'src/core/hunt/spirit-blades.js'), S = M.AD.ABILITIES.one_for_each;
    const hs = [1, 2, 3, 4].map((i) => hero(M, i, 10 + i, 3, { ...BIG, ...(i === 1 ? BLADES : { role: 'mage', maxHit: 100 }) }));
    const m = mon(M, 10, 0, 14, 4, { ...BIG, target: 4 }), inst = instOf(M, world(M, [...hs, m], { leader: 1, packs: [{ aggro: true, holder: null }] })), sc = subStep(0); inst.atMs = 0;
    inst.heroes = Object.fromEntries(hs.map((h) => [h.id, { hs: supplySession(M), range: 1, slots: [] }])); sc.rng = { int: (lo, hi) => hi, chance: () => false };
    const hit = (h) => { h.hp = h.maxHp; M.damage.landHit(inst, sc, m, h, 1000, 'physical', null, false); return h.maxHp - h.hp; }, before = hit(hs[3]);
    M.abilities.fire(inst, hs[0], { row: S, target: hs[0], lines: [] }, sc);
    if (hs.slice(1).filter((h) => holds(h, 'one_for_each')).length !== 3 || holds(hs[0], 'one_for_each')) return 'three allies do not each hold a blade';
    if (B.bladesHome(hs[0], 0)) return 'a lent blade is still home';
    if (!(hit(hs[3]) < before)) return 'the blade does not guard the ally';
    for (sc.atMs = 100; sc.atMs <= S.awayMs + 200; sc.atMs += 100) { inst.atMs = sc.atMs; M.status.tickStatuses(inst, sc); }
    if (!(m.hp < m.maxHp)) return 'the blades cut nothing beside an ally';
    return B.bladesHome(hs[0], sc.atMs) === 3 && !holds(hs[3], 'one_for_each') ? null : 'the blades did not come home';
  },
  'bar-reads': async (M) => {
    const B = await of(M, 'src/core/hunt/spirit-blades.js'), x = facing(M, NEAR), read = (metric, op, value) => M.conditions.testSlot(x.inst, x.h, x.inst.heroes[1], slot('wide_orbit', [{ metric, op, value }]), 0).pass;
    if (!read('blades_home', 'gte', 3) || read('blades_away', 'gte', 1)) return 'three home do not read as three';
    B.sendBlades(x.h, 2, 0, 9000);
    if (!read('blades_away', 'gte', 2) || !read('blades_home', 'eq', 1)) return 'two away do not read as two';
    x.h.blades = 0; x.h.cds = {};
    return read('blades_home', 'gte', 1) || read('blades_away', 'gte', 1) ? 'a hero without blades reads some' : null;
  },
  'sword-put-away': async (M) => {
    const R = await of(M, 'src/data/roads.js'), H = await of(M, 'src/data/hunt-roles.js'), src = (await import('node:fs')).readFileSync(join(M.root, 'src/data/roads.js'), 'utf8') + (await import('node:fs')).readFileSync(join(M.root, 'src/data/abilities.js'), 'utf8');
    if (['lunge', 'cross_cut', 'reprisal'].some((id) => M.AD.ABILITIES[id])) return 'an ability of the sword alone is in the table';
    if (R.ROADS.some((r) => ['duel', 'crosswind', 'blood_debt'].includes(r.id))) return 'a Talent Tree of the sword alone is in the table';
    if (!["'lunge'", "'cross_cut'", "'crosswind'", "'blood_debt'"].every((w) => src.includes(w))) return 'the sword alone is not in the code any more';
    return Object.values(H.ROLE_KEYS).some((k) => k.discipline === 'sword') ? 'a hero can still fight as the sword alone' : null;
  },
  'both-paths': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), ground = 'muster_barrows', D = await of(M, 'src/data/spirit-blades.js');
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const late = new Set(D.BLADE_ABILITIES.map((a) => a.pair)), of2 = { early: (a) => !a.pair, late: (a) => !a.tree && !late.has(a.id) };
    const on = { called_home: [{ metric: 'blades_away', op: 'gte', value: 1 }], crossed_blades: [{ metric: 'in_fight', op: 'eq', value: true }] };
    const bar = (tree) => D.BLADE_ABILITIES.filter((a) => (of2[tree] ? of2[tree](a) : a.tree === tree || a.id === 'called_home')).sort((a, b) => !!b.counter - !!a.counter).map((a) => slot(a.id, on[a.id] || M.AD.suggestedTrigger(M.AD.ABILITIES[a.id])));
    /* a wind-up at this hero is rare here, so Crossed Blades is cast in any fight; nothing here takes a fifth of its Health, so Closed Circle has its own case only */
    const seen = new Set();
    for (const tree of ['early', 'late', 'pinwheel', 'true_flight', 'near_at_hand']) {
      const go = (windowMs, ev) => P.run(ground, 70, ['tank', 'melee_dps', 'mage', 'healer'], { spanMs: 600000, windowMs, secret: '-4611686018427387904',
        bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => ['chalked_' + r + '_rune', { loaded: 900 }])),
        equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(i === 1 ? { weapon: 'mithril_spirit_blades', shield: null } : {}) }),
        learned: (role, i) => (i === 1 && !of2[tree] ? { weapons: { spirit_blades: { steps: { [tree]: 8 }, picks: {} } }, hearth: {} } : null),
        bar: (role, i) => (i === 1 ? bar(tree) : P.refBar(ground)), onWindow: (out) => { for (const e of out.events || []) ev.push(e); } });
      const shut = [], open = [], closed = go(600000, shut), viewed = go(100000, open), sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
      if (sig(closed) !== sig(viewed)) return tree + ': settled in 10-minute and 100-second windows it played two hunts';
      if (canon(shut) !== canon(open)) return tree + ': the closed and the viewed windows told two stories';
      for (const e of shut) if (e.type === 'cast') seen.add(e.ability || e.id);
      const xp = closed.members[1].xp || (closed.heroXp || [])[1];
      if (xp && xp.melee > 0) return 'the blades trained Melee';
    }
    const never = D.BLADE_ABILITIES.map((a) => a.id).filter((id) => !seen.has(id) && id !== 'closed_circle');
    return never.length ? 'fifty minutes never cast ' + never : null;
  },
};

const D = 'src/data/spirit-blades.js', B = 'src/core/hunt/spirit-blades.js';
const mutants = [
  { name: 'a blade out still guards', case: 'guards', edits: [[B, 'bladesHome(u, atMs) * SPIRIT_BLADES.guardPm', 'u.blades * SPIRIT_BLADES.guardPm']] },
  { name: 'a called blade stays out', case: 'called-home', edits: [[B, '.filter(([k]) => !k.startsWith(KEY) || held(u, k.slice(KEY.length), atMs))', '']] },
  { name: 'a blade at work is called home', case: 'held-blades', edits: [[B, 'cds[HELD + i] > atMs;', 'cds[HELD + i] > 1e18;']] },
  { name: 'the last cut falls no harder', case: 'every-blade', edits: [[D, 'fallsPm: 3000', 'fallsPm: 1000']] },
];
await suiteH4('spirit-blades', cases, mutants);
