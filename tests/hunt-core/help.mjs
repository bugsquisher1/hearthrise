// tests/hunt-core/help.mjs — A BACK-ROW HERO WITH ENEMIES ON IT IS NOT LEFT ALONE (src/core/hunt/help.js; Tyler, 2026-12-27: a mage stood in a corner
// with two Cairn Wights on it while both front heroes fought on the far side). Run by run-all.mjs.
//
//   goes         a free front hero with an attack set to "an enemy is attacking" a ranged hero goes to the enemy on a mage far from the tank, and that attack turns it
//   by-choice    with no such rule, with one for somebody else, or on an ability it has not learned, it stays (Tyler: "a decision people need to make")
//   several      a pull set so turns every enemy it brings in, an attack on one enemy only that one, and the same ability without the rule turns none
//   back-row     a Mage, a Ranger or a Healer with the rule on its attack turns nothing onto itself, and so does a front hero set to the back row
//   near         it stays with the tank while the mage is near enough for the tank to answer
//   busy         a front hero with an enemy of its own on it stays, and so does one with Chase off, or in the back row
//   one-helper   of two free front heroes only the nearer goes
//   off-tank     an off-tank behind the tank goes too, rather than stand beside it
//   backs-up     the hunted mage walks to the tank, and never further off
//   boss-stays   an enemy and a boss on the mage: the helper turns the enemy, and the boss stays on the mage
//   pinned       a mage a Swarm holds stays where it was caught
//   left-alone   with nobody on it, with a boss on it, with no front hero standing or Chase off, the mage's spots are as they were
//   told         with nobody set, the hero cut off and the nearest front hero that could go are named for the page's tip; with one set, near the tank or
//                Chase off, nobody is
//   both-paths   the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt, with help given in it
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { hero } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const KINDS = Object.freeze({ stalker: { role: 'stalker', xp: 10 }, swarm: { role: 'swarm', xp: 10 }, chief: { role: 'stalker', xp: 10, boss: true } });
const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/* the free front hero (hero 1) and the tank (hero 2) on the left with an enemy on the tank; the mage (hero 3) at `mage`; `on`: [x, y, target, kind] */
const RULE = (id, subject = 'ranged') => ({ action: { type: 'ability', id }, join: 'and', conditions: [{ metric: 'enemy_attacking', op: 'eq', value: true, subject }] });
const scene = (M, on, { bar = [RULE('crack_plate')], skills, role = 'melee_dps', chase = true, row, mage = [13, 5], mageChase = true, tank = true, extra = [] } = {}) => {
  const x = oneHero(M, { ...BIG, maxHit: 1, role, chase, dist: 1, x: 4, y: 4 }, { range: 1, hs: supplySession(M, { bag: {} }), bar, ...(skills ? { skills } : {}) },
    [[3, 5, tank ? 2 : 1, 'swarm'], ...on].map(([a, b, target, kind]) => ({ ...BIG, x: a, y: b, target, kind: kind || 'stalker' })));
  if (row) x.h.row = row;
  x.inst.ground = { ...x.inst.ground, pockets: x.inst.ground.pockets.map((p) => ({ ...p, room: [1, 1, 18, 6] })) };   // one area, both rooms
  x.inst.monsters = KINDS; x.w.runs = 0; x.w.risk = 'bold'; x.w.danger = 0;
  if (tank) x.w.units.push(x.k = hero(M, 2, 3, 4, { ...BIG, role: 'tank' }));
  x.w.units.push(x.m = hero(M, 3, mage[0], mage[1], { ...BIG, role: 'mage', maxHit: 1, dist: mageChase ? 4 : 1, chase: mageChase }));
  for (const [id, a, b, o] of extra) x.w.units.push(hero(M, id, a, b, { ...BIG, ...o }));
  x.w.phase = 'fight'; Object.assign(x.w.packs[0], { aggro: true, holder: 2 }); x.w.leader = tank ? 2 : 3;
  x.h.nearTank = true;
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.sc.rng = { int: (lo) => lo, chance: () => true };
  return x;
};
/* targets, places and steps for `ms`; `each` sees every sub-step */
const play = async (M, x, ms, each) => {
  const T = await of(M, 'src/core/hunt/targeting.js'), R = await of(M, 'src/core/hunt/roles.js'), V = await of(M, 'src/core/hunt/movement.js'), A = await of(M, 'src/core/hunt/abilities.js');
  for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; T.chooseTargets(x.inst, x.sc); V.occupancy(x.inst); R.positionHeroes(x.inst, x.sc); V.moveAll(x.inst, x.sc); A.castAbilities(x.inst, x.sc); if (each) each(); }
  return x;
};
const goesTo = async (M, x, id = 1) => { await play(M, x, 100); return x.w.units.find((u) => u.id === id).target; };

const cases = {
  goes: async (M) => {
    const x = scene(M, [[14, 5, 3]], { mageChase: false }), a = x.mons[1];
    if (await goesTo(M, x) !== a.id) return 'it fights ' + x.h.target;
    let turned = 0; await play(M, x, 9000, () => { if (a.target === 1) turned += 100; });
    return turned >= 4000 ? null : 'it held the enemy for ' + turned + ' ms';
  },
  'by-choice': async (M) => {
    const H = await of(M, 'src/core/hunt/help.js'), fight = { ...RULE('crack_plate'), conditions: [{ metric: 'in_fight', op: 'eq', value: true }] };
    for (const [why, o] of [['no rule for it', { bar: [fight] }], ['a rule for the Healer', { bar: [RULE('crack_plate', 'healer')] }], ['a rule on a buff', { bar: [RULE('grudge')] }], ['an ability it has not learned', { bar: [RULE('quake_line')], skills: { melee: 0 } }]]) {
      const x = scene(M, [[14, 5, 3]], { mageChase: false, ...o });
      if (H.helpFor(x.inst, x.h)) return 'with ' + why + ' it went';
    }
    const x = scene(M, [[14, 5, 3]], { mageChase: false, bar: [RULE('crack_plate', 'mage')] });
    return H.helpFor(x.inst, x.h) ? null : 'with a rule for the Mage it stayed';
  },
  several: async (M) => {
    for (const [id, conditions, want] of [['reap', null, 2], ['crack_plate', null, 1], ['reap', [{ metric: 'in_fight', op: 'eq', value: true }], 0]]) {
      const x = scene(M, [[14, 5, 3], [13, 6, 3]], { mageChase: false, bar: [conditions ? { ...RULE(id), conditions } : RULE(id)] });
      x.h.x = 9; x.h.y = 5; let most = 0;
      await play(M, x, 3000, () => { most = Math.max(most, x.mons.slice(1).filter((m) => m.target === 1).length); });
      if (most !== want) return id + (conditions ? ' without the rule' : '') + ' turned ' + most + ', not ' + want;
    }
    return null;
  },
  'back-row': async (M) => {
    const H = await of(M, 'src/core/hunt/help.js'), A = (await of(M, 'src/data/abilities.js')).ABILITIES;
    for (const [role, row, id, want] of [['melee_dps', undefined, 'crack_plate', true], ['skirmisher', undefined, 'crack_plate', true], ['mage', undefined, 'crack_plate', false], ['ranger', undefined, 'crack_plate', false],
      ['healer', undefined, 'crack_plate', false], ['melee_dps', 'back', 'crack_plate', false]]) {
      const x = scene(M, [[14, 5, 3]], { role, row }), turns = H.pullsOff(x.inst, x.h, A[id]);
      if ((!!turns && turns(x.mons[1])) !== want) return 'a ' + role + (row ? ' in the back row' : '') + (want ? ' turns nothing' : ' turns it');
    }
    return null;
  },
  near: async (M) => { const x = scene(M, [[8, 5, 3]], { mage: [7, 5], mageChase: false }); const H = await of(M, 'src/core/hunt/help.js'), at = H.helpFor(x.inst, x.h); return at ? 'it left the tank for enemy ' + at.id : null; },
  busy: async (M) => {
    const H = await of(M, 'src/core/hunt/help.js');
    for (const [why, o, more] of [['an enemy on it', {}, [[5, 4, 1, 'swarm']]], ['Chase off', { chase: false }, []], ['the back row', { row: 'back' }, []]]) {
      const x = scene(M, [[14, 5, 3], ...more], { mageChase: false, ...o });
      if (H.helpFor(x.inst, x.h)) return 'with ' + why + ' it went all the same';
    }
    return null;
  },
  'one-helper': async (M) => {
    const x = scene(M, [[14, 5, 3]], { mageChase: false, extra: [[4, 6, 4, { role: 'melee_dps', chase: true }]] }); x.inst.heroes[4] = x.inst.heroes[1];
    const H = await of(M, 'src/core/hunt/help.js'), y = x.w.units.find((u) => u.id === 4), one = H.helpFor(x.inst, x.h), two = H.helpFor(x.inst, y);
    y.x = 2;
    return !one && two === x.mons[1] && !H.helpFor(x.inst, y) && H.helpFor(x.inst, x.h) === two ? null : 'who goes: ' + [one, two].map((m) => m && m.id);
  },
  'off-tank': async (M) => { const x = scene(M, [[14, 5, 3]], { role: 'skirmisher', mageChase: false, bar: [RULE('pinning_throw')] }); x.h.dist = 3; const was = far(x.h, x.m); await play(M, x, 2500); return x.h.target === x.mons[1].id && far(x.h, x.m) < was - 2 ? null : 'it fights ' + x.h.target + ', ' + far(x.h, x.m) + ' tiles from the mage'; },
  'backs-up': async (M) => {
    const x = scene(M, [[14, 5, 3]], { chase: false }), was = far(x.m, x.k); let most = 0;
    x.m.target = x.mons[1].id;
    await play(M, x, 5000, () => { most = Math.max(most, far(x.m, x.k)); });
    return most <= was && far(x.m, x.k) <= 4 ? null : 'it went from ' + was + ' to ' + far(x.m, x.k) + ' tiles from the tank, ' + most + ' at most';
  },
  'boss-stays': async (M) => {
    const x = scene(M, [[14, 5, 3], [14, 6, 3, 'chief']], { mageChase: false, bar: [RULE('turning_cut')] }), [, a, b] = x.mons; x.h.x = 13; x.h.y = 6;
    let turned = 0, boss = 0; await play(M, x, 9000, () => { if (a.target === 1) turned += 100; if (b.target === 1) boss += 100; });
    return turned < 2000 ? 'it held the enemy by the boss for ' + turned + ' ms' : boss ? 'it held the boss for ' + boss + ' ms' : null;
  },
  pinned: async (M) => { const x = scene(M, [[14, 5, 3, 'swarm']], { chase: false }); x.m.target = x.mons[1].id; await play(M, x, 2000); return x.m.x === 13 && x.m.y === 5 ? null : 'it walked to ' + x.m.x + ',' + x.m.y; },
  'left-alone': async (M) => {
    const H = await of(M, 'src/core/hunt/help.js');
    const k = (on, o) => { const x = scene(M, on, o); return H.keepsTo(x.inst, x.m); };
    if (!k([[14, 5, 3]], {})) return 'a hunted mage has no front to keep to';
    if (k([[14, 5, 2]], {})) return 'with nobody after it, it keeps to the tank';
    if (k([[14, 5, 3, 'chief']], {})) return 'with a boss on it, it keeps to the tank';
    if (k([[14, 5, 3]], { tank: false })) return 'with nobody in front it keeps to somebody';
    const x = scene(M, [[14, 5, 3]], { chase: false, mageChase: false }); x.m.target = x.mons[1].id; await play(M, x, 2000);
    return x.m.x === 13 && x.m.y === 5 ? null : 'with Chase off it walked';
  },
  told: async (M) => {
    const H = await of(M, 'src/hunt-view/pack-hold.js'), none = [{ ...RULE('crack_plate'), conditions: [] }];
    const at = (o = {}) => { const u = H.unhelped(scene(M, [o.on || [14, 5, 3]], { mageChase: false, bar: none, ...o }).inst); return u ? u.hero.id + ' by ' + u.helper.id : 'nobody'; };
    for (const [why, got, want] of [['nobody set', at(), '3 by 1'], ['a nearer front hero', at({ extra: [[4, 9, 5, { role: 'melee_dps', chase: true }]] }), '3 by 4'], ['one set', at({ bar: [RULE('crack_plate')] }), 'nobody'],
      ['near the tank', at({ mage: [7, 5], on: [8, 5, 3] }), 'nobody'], ['Chase off', at({ chase: false }), 'nobody'], ['a boss on it', at({ on: [14, 5, 3, 'chief'] }), 'nobody']]) if (got !== want) return why + ': it names ' + got;
    return null;
  },
  'both-paths': async (M) => {
    let FREE = 0;   // the free front hero's unit: the next to join after the tank
    const { DANGER_GROUNDS } = await of(M, 'src/data/danger.js');
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href), P = await loadPlay(M.root), ground = 'muster_barrows';
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const go = (windowMs, seen) => P.run(ground, 60, ['tank', 'melee_dps', 'mage', 'mage'], { plan: { risk: 'bold', danger: DANGER_GROUNDS[ground].refStep }, spanMs: 600000, windowMs, secret: '-4611686018427387904',
      bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => ['chalked_' + r + '_rune', { loaded: 900 }])),
      equipment: (role, i, L) => (role === 'melee_dps' ? { ...P.kitFor(L, 'tank', true), shield: undefined, ...P.kitFor(L, role) } : P.kitFor(L, role, true)), bar: (role) => (role === 'melee_dps' ? [RULE('crack_plate'), ...P.refBar(ground)] : P.refBar(ground)), onWindow: (out) => { FREE = FREE || Math.min(...(out.events || []).filter((e) => e.type === 'cast' && e.u > 1).map((e) => e.u)); for (const e of out.events || []) seen.push(e); } });
    const shut = [], seen = [], closed = go(600000, shut), viewed = go(100000, seen), sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
    if (sig(closed) !== sig(viewed)) return 'settled in 10-minute and 100-second windows it played two hunts';
    if (canon(shut) !== canon(seen)) return 'the closed and the viewed windows told two stories (' + shut.length + ' and ' + seen.length + ' events)';
    /* helped: an enemy after a mage turns on the free front hero as that hero uses its Sunder Armor */
    const on = new Map(), casts = new Set(shut.filter((e) => e.type === 'cast' && e.ability === 'crack_plate').map((e) => e.u + '@' + e.atMs)); let helped = 0;
    for (const e of shut) if (e.type === 'target') { const was = on.get(e.u); if (was > FREE && e.t === FREE && casts.has(e.t + '@' + e.atMs)) helped++; on.set(e.u, e.t); }
    return helped ? null : 'ten minutes at the ' + ground + ' helped nobody';
  },
};

const HE = 'src/core/hunt/help.js', PH = 'src/hunt-view/pack-hold.js', AB = 'src/core/hunt/abilities.js', RO = 'src/core/hunt/roles.js', TA = 'src/core/hunt/targeting.js';
const mutants = [
  { name: 'nobody goes', case: 'goes', edits: [[TA, 'const at = helpFor(inst, u);', 'const at = null;']] },
  { name: 'it turns nothing', case: 'goes', edits: [[AB, 'if (struck.length) {', 'if (false) {']] },
  { name: 'it goes by itself', case: 'by-choice', edits: [[HE, ' || !isSetFor(inst, u, t)) continue;', ') continue;']] },
  { name: 'a move it has not learned counts', case: 'by-choice', edits: [[HE, ' && (!s.unlock || !h.skills || levelOf(h.skills, s.skill) >= s.unlock)', '']] },
  { name: 'one attack turns them all', case: 'several', edits: [[AB, '(m) => hit.has(m) && turner(m)', 'turner']] },
  { name: 'a pull turns only its aim', case: 'several', edits: [[AB, 'HELP.takes, (m)', '1, (m)']] },
  { name: 'every attack turns', case: 'several', edits: [[HE, " || !setToHelp(inst.heroes && inst.heroes[u.id]).some((s) => s.id === row.id)) return null;", ') return null;'], [HE, ' && isSetFor(inst, u, by.get(m.target), row.id);', ';']] },
  { name: 'a mage pulls them onto itself', case: 'back-row', edits: [[HE, ' || !inFront(u) || row.turnsMs', ' || row.turnsMs']] },
  { name: 'it leaves the tank for anybody', case: 'near', edits: [[HE, ' || cheb(t, k) <= HELP.far', '']] },
  { name: 'it leaves its own enemy', case: 'busy', edits: [[HE, '&& !engaged(inst, u).some((m) => m.target === u.id && !rangeOf(inst, m));', ';']] },
  { name: 'both go', case: 'one-helper', edits: [[HE, '&& isAlly(o, u) && isSetFor(inst, o, t) && mayHelp(inst, o, k)', '&& false']] },
  { name: 'an off-tank stands by', case: 'off-tank', edits: [[RO, '!(row.leads && helpFor(inst, h)) && standByTank', 'standByTank']] },
  { name: 'it backs off alone', case: 'backs-up', edits: [[RO, 'const home = keepsTo(inst, h);', 'const home = null;']] },
  { name: 'it takes the boss too', case: 'boss-stays', edits: [[HE, '(m) => !isBoss(inst, m) && looseOnAlly', '(m) => looseOnAlly']] },
  { name: 'a pin lets go', case: 'pinned', edits: [[RO, 'if (heldInMelee(h, mons, (m) => pinsOf(inst, m)) && closeHolds(inst, h))', 'if (false)']] },
  { name: 'a boss moves the party', case: 'left-alone', edits: [[HE, '\n  && !isBoss(inst, m));', ');']] },
  { name: 'it names a hero with help set', case: 'told', edits: [[PH, ' || could.some((o) => isSetFor(inst, o, t))', '']], also: ['src/hunt-view'] },
  { name: 'it names the farther hero', case: 'told', edits: [[PH, 'dist2(b, t) < dist2(a, t)', 'dist2(b, t) > dist2(a, t)']], also: ['src/hunt-view'] },
  { name: 'nobody helps in a real hunt', case: 'both-paths', edits: [[AB, 'if (struck.length) {', 'if (false) {']], also: ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'] },
];

await suiteH4('hunt-core/help', cases, mutants);
