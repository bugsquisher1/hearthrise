// tests/hunt-core/late-abilities.mjs — THE LATE ABILITIES IN THE FIGHT (the Wand's four and the Bow's four, owner's yes 2026-12-23;
// src/data/abilities.js `pair`, `side`, `sheds`, src/data/statuses.js barbed, smolder, ember_bed, hushed, slipped). Run by run-all.mjs.
//
//   one-of-a-pair       a bar that names both of a pair plays the first and never the second, in either order; the first switched off, the second
//                       plays; every late row stands in one pair with an early row of its weapon type and type
//   bad-pair-refused    the table's own check refuses a pair across weapon types, across types, or two late rows on one early one
//   barbed-ignores-armor a Barbed tick lands whole on an armored monster, where the same Bleed-like tick is cut
//   hail-reaches-wider  Hailfall strikes what stands two tiles from its aim, Fireball only the next tile, neither three
//   ember-bed-burns     the ground under Ember Bed's aim burns the monsters on it each second for 6 s
//   hush-silences       Hush hits nobody and Silences every monster within two tiles, for 6 s
//   slip-away           the monsters on the bow turn on the rest of the party, a Challenged one stays; none picks it while it is unseen; it takes
//                       40% less; alone nothing turns and the cut still holds
//   a-name-holds-both   what names the early one works on the later one in its place: a Talent, a "last ability" condition, a Signature's reaction; and
//                       a bow's bar in a crossbow's hand reads Barbed Arrow as its Precision Shot is read
//   a-swap-keeps-the-clock  the one put in the other's place in a hunt waits out the other's cooldown, so trading them back and forth casts nothing more
//   both-paths          the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt with all eight
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession, rngOf } from './fixtures/h4.js';
import { hero, mon, world, instOf, subStep } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

/* a module of the tree under test that the fixtures do not load, as the same instance the core reads */
const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const LATE = Object.freeze({ bow: ['barbed_arrow', 'arrowfall', 'rime_volley', 'slip_away'], wand: ['ember_dart', 'hailfall', 'ember_bed', 'hush'] });
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const slot = (id, over) => ({ action: { type: 'ability', id }, conditions: [], join: 'and', ...over });
const runes = (M) => supplySession(M, { bag: { chalked_fire_rune: { loaded: 50 }, chalked_ice_rune: { loaded: 50 } } });
/* `id` cast on the first of `mons` by a caster at (12, 3) */
const castAt = (M, id, mons, over) => {
  const x = oneHero(M, { role: 'mage', maxHit: 100, ...over }, { range: 7, hs: runes(M) }, mons.map((m) => ({ ...BIG, ...m })));
  x.sc.rng = rngOf(M, 11);
  const units = x.w.units.filter((u) => u.side === 'mon');
  M.abilities.fire(x.inst, x.h, { row: M.AD.ABILITIES[id], target: units[0], lines: [] }, x.sc);
  return { ...x, mons: units, dmg: (type = 'dmg') => x.sc.events.filter((e) => e.type === type) };
};
const holds = (u, id) => (u.statuses || []).some((st) => st.s === id);
/* the bow at (12, 3) with a tank beside it, and the monsters `mons` on the bow */
const beset = (M, mons, alone) => {
  const b = hero(M, 1, 12, 3, { hp: 100, maxHp: 100, mana: 100, maxMana: 100, role: 'ranger', maxHit: 100 }), k = hero(M, 2, 14, 5, { hp: 100, maxHp: 100, role: 'tank' });
  const ms = mons.map((m, i) => mon(M, 10 + i, 0, m.x, m.y, { ...BIG, target: 1, ...m }));
  const w = world(M, [b, ...(alone ? [] : [k]), ...ms], { leader: alone ? 1 : 2, packs: [{ aggro: true, holder: null }, { aggro: false, holder: null }, { aggro: false, holder: null }] });
  const inst = instOf(M, w), sc = subStep(0);
  inst.heroes = { 1: { hs: supplySession(M), range: 5, slots: [] }, 2: { hs: supplySession(M), range: 1, slots: [] } };
  sc.rng = rngOf(M, 3);
  return { b, k, ms, inst, sc };
};

const cases = {
  'one-of-a-pair': (M) => {
    const plays = (weapon, bar) => M.spawn.heroSetup({ weaponType: weapon, options: {}, bar, partyRoles: [] }).slots.map((r) => r.slot.action.id).filter((id) => M.AD.ABILITIES[id] && !M.AD.ABILITIES[id].basic);
    for (const [weapon, ids] of Object.entries(LATE)) for (const id of ids) {
      const early = M.AD.ABILITIES[id].pair;
      if (M.AD.pairOf(id) !== early || M.AD.pairOf(early) !== early || M.AD.pairedWith(early) !== id || M.AD.pairedWith(id) !== early) return id + ' and ' + early + ' do not name each other';
      const both = plays(weapon, [slot(early), slot(id)]), turned = plays(weapon, [slot(id), slot(early)]), off = plays(weapon, [slot(early, { enabled: false }), slot(id)]);
      if (!both.includes(early) || both.includes(id)) return 'a bar with ' + early + ' before ' + id + ' plays ' + JSON.stringify(both);
      if (!turned.includes(id) || turned.includes(early)) return 'a bar with ' + id + ' before ' + early + ' plays ' + JSON.stringify(turned);
      if (!off.includes(id) || off.includes(early)) return 'with ' + early + ' switched off, the bar plays ' + JSON.stringify(off);
    }
    return null;
  },
  'bad-pair-refused': (M) => {
    const A = M.AD.ABILITIES, said = (over) => M.AD.validate({ ...A, arrowfall: { ...A.arrowfall, ...over } }).filter((l) => l.includes('pair'));
    if (said({}).length) return 'the shipped table is refused: ' + said({});
    for (const [what, over] of [['another weapon type\'s', { pair: 'skewer' }], ['another type\'s', { pair: 'flame_volley' }], ['a row that is not there', { pair: 'nothing' }], ['one unlocked after it', { unlock: 3 }], ['one another late row has', { pair: 'precision_shot', type: 'primary' }]]) {
      if (!said(over).length) return 'a pair with ' + what + ' passed';
    }
    return null;
  },
  'barbed-ignores-armor': (M) => {
    /* a rat with a Brute's armor (monster-formula.js armorPm): half of every blow and of every other tick */
    const tick = (id) => {
      const x = oneHero(M, { maxHit: 1000 }, {}, [{ x: 13, y: 3, ...BIG }]), m = x.w.units.find((u) => u.side === 'mon');
      x.inst.monsters = { rat: { ...M.MONSTERS.rat, armorPm: 500 } };
      x.sc.rng = { int: () => 2, chance: () => false };
      M.status.applyStatus(x.inst, m, M.status.statusRow(id), { u: 1, maxHit: 1000, runeTier: 1 }, x.sc);
      const scale = m.statuses[0].scale;
      for (let t = 100; t <= 1000; t += 100) { x.sc.atMs = t; M.status.tickStatuses(x.inst, x.sc); }
      return { landed: BIG.hp - m.hp, whole: M.status.tickAmount(2, scale) };
    };
    const barb = tick('barbed'), bleed = tick('bleed');
    if (!(bleed.landed < bleed.whole)) return 'fixture: the armor cut nothing off a Bleed (' + JSON.stringify(bleed) + ')';
    return barb.landed === barb.whole && barb.landed > 0 ? null : 'a Barbed tick of ' + barb.whole + ' landed ' + barb.landed + ' on an armored monster';
  },
  'hail-reaches-wider': (M) => {
    const at = [{ x: 15, y: 3 }, { x: 16, y: 3 }, { x: 17, y: 3 }, { x: 18, y: 3 }];
    const hit = (id) => castAt(M, id, at).dmg().filter((e) => e.ability === id).map((e) => e.t).sort((a, b) => a - b).join();
    if (hit('hailfall') !== '10,11,12') return 'Hailfall aimed at 10 hit ' + hit('hailfall') + ', want 10, 11 and 12 (two tiles off), not 13';
    return hit('fireball') === '10,11' ? null : 'Fireball aimed at 10 hit ' + hit('fireball') + ', want 10 and 11';
  },
  'ember-bed-burns': (M) => {
    const x = castAt(M, 'ember_bed', [{ x: 15, y: 3 }, { x: 16, y: 4 }, { x: 18, y: 6 }]), row = M.status.statusRow('ember_bed'), after = x.mons.map((m) => m.hp);
    let ticks = 0;
    for (let t = 100; t <= row.durationMs + 2000; t += 100) { x.sc.atMs = t; const was = x.mons[0].hp; M.status.tickStatuses(x.inst, x.sc); if (x.mons[0].hp < was) ticks++; }
    if (ticks !== row.durationMs / row.everyMs) return 'the burning ground ticked ' + ticks + ' times, want ' + row.durationMs / row.everyMs;
    return x.mons[1].hp < after[1] && x.mons[2].hp === after[2] ? null : 'the burning ground reached ' + JSON.stringify(x.mons.map((m, i) => after[i] - m.hp));
  },
  'hush-silences': async (M) => {
    const x = castAt(M, 'hush', [{ x: 15, y: 3 }, { x: 17, y: 3 }, { x: 18, y: 3 }]);
    if (x.dmg().length || x.mons.some((m) => m.hp !== BIG.hp)) return 'Hush struck a monster: ' + JSON.stringify(x.dmg());
    if (x.mons.map((m) => holds(m, 'hushed')).join() !== 'true,true,false') return 'Hush silenced ' + x.mons.map((m) => holds(m, 'hushed')) + ', want the two within two tiles';
    const { hasEffect } = await of(M, 'src/core/hunt/status-effects.js'), quiet = () => hasEffect(x.mons[0], 'silence');
    if (!quiet()) return 'a hushed monster is not Silenced';
    for (let t = 100; t <= 6100; t += 100) { x.sc.atMs = t; M.status.tickStatuses(x.inst, x.sc); }
    return quiet() ? 'the silence outlived its 6 s' : null;
  },
  'slip-away': async (M) => {
    const { reachPick } = await of(M, 'src/core/hunt/monster-roles.js'), role = (await of(M, 'src/data/monster-roles.js')).MONSTER_ROLES.shooter;
    const row = M.AD.ABILITIES.slip_away, slip = (x) => M.abilities.fire(x.inst, x.b, { row, target: x.b, lines: [] }, x.sc);
    const x = beset(M, [{ x: 13, y: 3 }, { x: 12, y: 4 }, { x: 11, y: 3, holdMs: 4000 }]);
    slip(x);
    if (x.ms.map((m) => m.target).join() !== '2,2,1') return 'after Slip Away the monsters are on ' + x.ms.map((m) => m.target) + ', want 2, 2 and the held one still on 1';
    if (!holds(x.b, 'slipped')) return 'Slip Away left no cut on its caster';
    if (reachPick(x.inst, x.ms[0], role) !== 2) return 'a monster picked the hero that slipped away';
    /* 40% off a blow, on its own key */
    const blow = (u) => { const hp = u.hp; M.damage.landHit(x.inst, x.sc, x.ms[0], u, 50, null, null); const n = hp - u.hp; u.hp = hp; return n; };
    const less = blow(x.b);
    x.b.statuses = [];
    const plain = blow(x.b);
    if (less !== Math.floor((plain * 600) / 1000)) return 'a blow of ' + plain + ' lands ' + less + ' on the hero that slipped away, want 40% less';
    if (reachPick(x.inst, x.ms[0], role) !== 1) return 'once it wore off no monster reaches for the bow again';
    const lone = beset(M, [{ x: 13, y: 3 }], true);
    slip(lone);
    return lone.ms[0].target === 1 && holds(lone.b, 'slipped') ? null : 'alone, the monster is on ' + lone.ms[0].target + ' and the cut stands: ' + holds(lone.b, 'slipped');
  },
  'a-name-holds-both': async (M) => {
    const A = M.AD, conds = await of(M, 'src/core/hunt/conditions.js'), T = await of(M, 'src/core/talents.js'), R = await of(M, 'src/core/hunt/reactions.js');
    for (const id of [...LATE.bow, ...LATE.wand]) {
      const early = A.ABILITIES[id].pair;
      if (!A.isMove(id, early) || A.isMove(early, id) || !A.movesNamed(early).includes(id)) return 'the name ' + early + ' does not reach ' + id;
      if (early !== 'arcane_barrier' && JSON.stringify(T.rankGives(id, 3)) !== JSON.stringify(T.rankGives(early, 3))) return 'three ranks give ' + id + ' ' + JSON.stringify(T.rankGives(id, 3)) + ' and ' + early + ' ' + JSON.stringify(T.rankGives(early, 3));
    }
    if (A.moveOf('crossbow', 'barbed_arrow') !== A.moveOf('crossbow', 'precision_shot') || A.moveOf('ranged', 'barbed_arrow') !== 'barbed_arrow' || A.moveOf('sword', 'hush') !== null) return 'a late ability in another weapon\'s hand is read as '
      + ['crossbow', 'ranged'].map((d) => A.moveOf(d, 'barbed_arrow')) + ' and ' + A.moveOf('sword', 'hush');
    const x = castAt(M, 'hailfall', [{ x: 15, y: 3 }]);
    const after = (value, op = 'eq') => conds.testSlot(x.inst, x.h, x.inst.heroes[x.h.id], slot('frost_lance', { conditions: [{ metric: 'last_move', op, value }] }), x.sc.atMs).pass;
    x.h.lastMove = { any: 'fireball', offense: 'fireball' };
    if (!after('hailfall') || after('hailfall', 'ne')) return 'after Fireball, a rule that names the Hailfall it replaced does not hold';
    x.h.lastMove = { any: 'hailfall', offense: 'hailfall' };
    if (!after('fireball') || after('fireball', 'ne') || after('frost_lance')) return 'after Hailfall, "last ability is Fireball" reads ' + after('fireball') + ', "is not" ' + after('fireball', 'ne') + ', Frost Lance ' + after('frost_lance');
    x.h.cds = { ember_bed: 9000 };
    return R.readyNow && A.movesNamed('hoarfrost').some((m) => R.readyNow(x.h, m, 100)) && x.h.cds.ember_bed === 100 ? null : 'a reaction that readies Hoarfrost leaves Ember Bed cooling: ' + JSON.stringify(x.h.cds);
  },
  'a-swap-keeps-the-clock': (M) => {
    const x = castAt(M, 'fireball', [{ x: 15, y: 3 }]), h = x.inst.heroes[x.h.id], row = M.AD.ABILITIES, at = x.sc.atMs, gate = (id, ms) => { x.h.mana = 100; x.h.maxMana = 100; x.h.lanes = {}; return M.abilities.gateOf(x.h, h, row[id], at + ms); };
    M.abilities.fire(x.inst, x.h, { row: row.fireball, target: x.mons[0], lines: [] }, x.sc);
    x.h.cds = { fireball: at + row.fireball.cdMs };
    if (gate('hailfall', 100) !== 'cooldown' || gate('hailfall', row.fireball.cdMs - 100) !== 'cooldown') return 'Hailfall in Fireball\'s place is ' + gate('hailfall', 100) + ' while Fireball cools';
    if (gate('hailfall', row.fireball.cdMs) === 'cooldown') return 'Hailfall still waits once Fireball is ready';
    return gate('frost_lance', 100) === 'cooldown' ? 'Frost Lance waits on Fireball' : null;
  },
  'both-paths': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), ground = 'muster_barrows', four = ['ranger', 'mage', 'mage', 'healer'];
    const own = (id, over) => slot(id, { conditions: M.AD.suggestedTrigger(M.AD.ABILITIES[id]), ...over });
    /* (Slip Away on no condition: a ten-minute hunt may never bring the bow under its line) */
    const moves = [LATE.bow.map((id) => own(id, id === 'slip_away' ? { conditions: [] } : {})), LATE.wand.map((id) => own(id)), [own('fireball'), own('frost_lance')], [own('greater_mend'), own('circle_of_renewal')]];
    const go = (windowMs, seen) => P.run(ground, 62, four, { spanMs: 600000, windowMs, secret: '-4611686018427387904',
      bag: () => ({ chalked_fire_rune: { loaded: 900 }, chalked_ice_rune: { loaded: 900 }, chalked_water_rune: { loaded: 900 }, bronze_arrows: { loaded: 5000 } }),
      equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(role === 'ranger' ? { ammo: 'bronze_arrows' } : {}) }),
      bar: (role, i) => [...P.refBar(ground), ...moves[i]], onWindow: (out) => { for (const e of out.events || []) seen.push(e); } });
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members }), shut = [], seen = [];
    const closed = go(600000, shut), viewed = go(100000, seen);
    if (sig(closed) !== sig(viewed)) return 'the same four settled in 10-minute and 100-second windows played two hunts';
    if (canon(shut) !== canon(seen)) return 'the closed and the viewed windows told two stories (' + shut.length + ' and ' + seen.length + ' events)';
    const none = [...LATE.bow, ...LATE.wand].filter((id) => !shut.some((e) => e.type === 'cast' && e.ability === id));
    return none.length ? 'never cast on the real settle: ' + none.join(', ') : null;
  },
};

const mutants = [
  { name: 'a bar plays both of a pair', case: 'one-of-a-pair', edits: [['src/core/hunt/conditions.js', 's.enabled !== false && !second(s)) out.push', 's.enabled !== false) out.push']] },
  { name: 'a name reaches the early one alone', case: 'a-name-holds-both', edits: [['src/data/abilities.js', ' || (!!ABILITIES[id].pair && isMove(ABILITIES[id].pair, name))', '']] },
  { name: 'a rule that names the later one is lost with it', case: 'a-name-holds-both', edits: [['src/core/hunt/conditions.js', " || (typeof v === 'string' && pairedWith(v) === c.value)", '']] },
  { name: 'a late ability is lost in another weapon\'s hand', case: 'a-name-holds-both', edits: [['src/data/abilities.js', 'base = (ABILITIES[id] && ABILITIES[id].pair) || id;', 'base = id;']] },
  { name: 'a swap in a hunt casts at once', case: 'a-swap-keeps-the-clock', edits: [['src/core/hunt/abilities.js', ' || readyAt(hero.cds, pairedWith(row.id)) > atMs', '']] },
  { name: 'a pair crosses weapon types', case: 'bad-pair-refused', edits: [['src/data/abilities.js', ' || o.disciplines.join() !== r.disciplines.join()', '']] },
  { name: 'two late rows share an early one', case: 'bad-pair-refused', edits: [['src/data/abilities.js', "if (Object.values(rows).some((x) => x !== r && x.pair === r.pair)) bad(", 'if (false) bad(']] },
  { name: 'armor cuts a Barbed tick', case: 'barbed-ignores-armor', edits: [['src/core/hunt/status.js', '...(row.pierces ? { pierces: true } : {})', '']] },
  { name: 'a wide area strikes a 3x3', case: 'hail-reaches-wider', edits: [['src/data/abilities.js', 'ABILITY_RULES.areaSide + (row.side || 0) +', 'ABILITY_RULES.areaSide +']] },
  { name: 'Ember Bed leaves no fire', case: 'ember-bed-burns', edits: [['src/data/abilities.js', ", patch: 'ember_bed'", '']] },
  { name: 'Hush strikes what it silences', case: 'hush-silences', edits: [['src/core/hunt/abilities.js', 'if (landsBlow(row)) strike(m);', 'strike(m);']] },
  { name: 'Slip Away turns nobody', case: 'slip-away', edits: [['src/core/hunt/abilities.js', 'if (row.sheds) shedFrom(inst, sc, u);', '']] },
  { name: 'Slip Away takes a Challenged monster off its tank', case: 'slip-away', edits: [['src/core/hunt/targeting.js', 'if (m.target !== u.id || m.holdMs > 0) continue;', 'if (m.target !== u.id) continue;']] },
  { name: 'a monster still reaches for the hero that slipped away', case: 'slip-away', edits: [['src/core/hunt/monster-roles.js', "if (hasEffect(h, 'unseen')) {", 'if (false) {']] },
];

await suiteH4('hunt-core/late-abilities', cases, mutants);
