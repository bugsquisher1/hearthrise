// tests/hunt-core/late-abilities.mjs — THE LATE ABILITIES IN THE FIGHT (the Wand's, Bow's and Sword's four, the Axes', Hammer's and Crossbow's three, owner's yes 2026-12-23;
// src/data/abilities.js `pair`, `side`, `sheds`, src/data/statuses.js barbed, smolder, ember_bed, hushed, slipped, measured,
// deep_wound, wagered, grudge, caltrops, hobbled, limed, dug_in). Run by run-all.mjs.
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
//   press-on-again      Press On is ready again once the monster it struck last falls, by its own hit or by anyone's, and by no other monster's fall
//   measured-guard      it lays three guards; each blow lands at half and spends one, a tick spends none, the fourth blow lands whole
//   deep-wound          each blow of the hero that laid it lays one more, six at most, ending together; nobody else's blow and no tick deepens it
//   long-lines          Windrow reaches four tiles and five monsters, each bleeding, where Harrow stops short; Half Moon strikes two tiles round
//   red-wager           it costs a tenth of maximum Health, never while one stands or with less than twice that to spare; the next Harrow or Windrow
//                       lands half again as hard and spends it, a Rend does not
//   anvil-drop          the hardest single hit of all, kept off a monster under 40% of its Health
//   quake-line          four in a line, where Turning Blow stops beside the hero
//   grudge              each blow taken lays one more, five at most, a tick none; the next Crack Plate lands 30% harder for each and spends them all, a
//                       Stagger none; cast at full Health, never while one stands
//   caltrops            the patch cuts and slows what stands in it each second for 8 s and nothing outside it; the slow wears off, and never adds to a Chill
//   limepot             each monster it breaks over is Poisoned and stays so wherever it goes, where Firepot's fire stays behind
//   dug-in              the hero swings twice as fast for 6 s and takes a quarter more; cast at full Health, never while one stands
//   a-name-holds-both   what names the early one works on the later one in its place: a Talent, a "last ability" condition, a Signature's reaction; and
//                       a bow's bar in a crossbow's hand reads Barbed Arrow as its Precision Shot is read
//   a-swap-keeps-the-clock  the one put in the other's place in a hunt waits out the other's cooldown, so trading them back and forth casts nothing more
//   both-paths          the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt, one four with the
//                       Bow's and the Wand's, one with the Sword's and the Axes', one with the Hammer's and the Crossbow's
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession, rngOf } from './fixtures/h4.js';
import { hero, mon, world, instOf, subStep } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

/* a module of the tree under test that the fixtures do not load, as the same instance the core reads */
const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const LATE = Object.freeze({ bow: ['barbed_arrow', 'arrowfall', 'rime_volley', 'slip_away'], wand: ['ember_dart', 'hailfall', 'ember_bed', 'hush'],
  sword: ['press_on', 'rimed_edge', 'half_moon', 'measured_guard'], axe: ['butchers_cut', 'windrow', 'red_wager'],
  club: ['anvil_drop', 'quake_line', 'grudge'], crossbow: ['caltrops', 'limepot', 'dug_in'] });
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const slot = (id, over) => ({ action: { type: 'ability', id }, conditions: [], join: 'and', ...over });
const runes = (M) => supplySession(M, { bag: { chalked_fire_rune: { loaded: 50 }, chalked_ice_rune: { loaded: 50 }, chalked_rupture_rune: { loaded: 50 }, chalked_earth_rune: { loaded: 50 }, chalked_poison_rune: { loaded: 50 } } });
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
    const A = M.AD.ABILITIES;
    /* (another weapon type's is asked without that type's own late one, which already has the early one) */
    const said = (over) => M.AD.validate(Object.fromEntries(Object.entries({ ...A, arrowfall: { ...A.arrowfall, ...over } })
      .filter(([id, r]) => id === 'arrowfall' || !(r.pair && r.pair === over.pair && !r.disciplines.includes('ranged'))))).filter((l) => l.includes('pair'));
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
  'press-on-again': (M) => {
    const at = 1000, wait = M.AD.ABILITIES.press_on.cdMs;
    const strike = (hp) => { const x = castAt(M, 'press_on', [{ x: 13, y: 3, hp }, { x: 12, y: 4 }], { role: 'melee_dps' }); return x; };
    const own = strike(1);
    if (own.mons[0].alive !== false || own.h.cds.press_on !== own.sc.atMs) return 'a kill of its own leaves Press On cooling: ' + JSON.stringify(own.h.cds);
    /* (as castAbilities leaves it: the cooldown running, the struck monster remembered) */
    const x = strike(BIG.hp);
    x.h.cds = { ...x.h.cds, press_on: x.sc.atMs + wait }; x.sc.atMs = at;
    x.mons[1].hp = 1; M.damage.landHit(x.inst, x.sc, null, x.mons[1], 5000, null, null);
    if (x.mons[1].alive !== false || x.h.cds.press_on !== wait) return 'another monster\'s fall reads ' + JSON.stringify(x.h.cds) + ', want Press On still cooling to ' + wait;
    x.mons[0].hp = 1; M.damage.landHit(x.inst, x.sc, null, x.mons[0], 5000, null, null);
    return x.h.cds.press_on === at && !Object.keys(x.h.cds).some((k) => k.startsWith('~again:')) ? null : 'the struck monster fell to another hand and Press On reads ' + JSON.stringify(x.h.cds);
  },
  'measured-guard': (M) => {
    const x = oneHero(M, { role: 'melee_dps', hp: 5000, maxHp: 5000 }, {}, [{ x: 13, y: 3, ...BIG }]), m = x.w.units.find((u) => u.side === 'mon'), row = M.AD.ABILITIES.measured_guard;
    x.sc.rng = rngOf(M, 5);
    const blow = (tag) => { const hp = x.h.hp; M.damage.landHit(x.inst, x.sc, m, x.h, 100, null, tag || null); return hp - x.h.hp; }, left = () => (x.h.statuses || []).filter((st) => st.s === 'measured').length;
    const plain = blow();
    M.abilities.fire(x.inst, x.h, { row, target: x.h, lines: [] }, x.sc);
    if (left() !== 3) return 'Measured Guard laid ' + left() + ' guards, want 3';
    blow({ id: 'bleed', dot: true });
    if (left() !== 3) return 'a tick spent a guard';
    const three = [blow(), blow(), blow()], fourth = blow();
    if (three.some((n) => n !== Math.floor(plain / 2)) || fourth !== plain) return 'after Measured Guard blows of ' + plain + ' landed ' + three + ' and then ' + fourth;
    const off = x.sc.events.filter((e) => e.type === 'status_off' && e.status === 'measured').length;
    return off === 1 && left() === 0 ? null : 'the guard ended ' + off + ' times and ' + left() + ' still stand';
  },
  'deep-wound': (M) => {
    const x = castAt(M, 'butchers_cut', [{ x: 13, y: 3 }], { role: 'melee_dps' }), m = x.mons[0], max = M.status.statusRow('deep_wound').maxStacks;
    const deep = () => m.statuses.filter((st) => st.s === 'deep_wound'), blow = (src, tag) => M.damage.landHit(x.inst, x.sc, src, m, 10, null, tag || null);
    if (deep().length !== 1) return 'Butcher\'s Cut laid ' + deep().length + ' wounds, want 1';
    x.w.units.push(hero(M, 2, 13, 4, { role: 'tank' }));
    blow(x.w.units[x.w.units.length - 1]); blow(x.h, { id: 'bleed', dot: true });
    if (deep().length !== 1) return 'another hero\'s blow, or a tick, deepened the wound to ' + deep().length;
    for (let i = 0; i < 2000; i += 100) M.status.tickStatuses(x.inst, x.sc);
    const seen = []; for (let i = 0; i < 7; i++) { blow(x.h); seen.push(deep().length); }
    if (seen.join() !== [2, 3, 4, 5, 6, 6, 6].join() || max !== 6) return 'seven blows deepened the wound to ' + seen + ', want one more each and ' + max + ' at most';
    return new Set(deep().map((st) => st.left)).size === 1 ? null : 'the wounds end apart: ' + deep().map((st) => st.left);
  },
  'long-lines': (M) => {
    const line = [13, 14, 15, 16, 17].map((x) => ({ x, y: 3 }));
    const hit = (id) => { const x = castAt(M, id, line, { role: 'melee_dps' }); return { at: x.dmg().filter((e) => e.ability === id).map((e) => e.t - 9).sort((a, b) => a - b).join(), bled: x.mons.filter((m) => holds(m, 'bleed')).length }; };
    const long = hit('windrow'), short = hit('harrow');
    if (long.at !== '1,2,3,4' || long.bled !== 4) return 'Windrow down a line of five hit ' + long.at + ' and left ' + long.bled + ' bleeding, want the first four';
    if (!(short.at.length < long.at.length)) return 'Harrow reaches as far as Windrow (' + short.at + ')';
    const round = (id) => castAt(M, id, [{ x: 13, y: 3 }, { x: 14, y: 5 }, { x: 10, y: 3 }, { x: 15, y: 3 }], { role: 'melee_dps' }).dmg().filter((e) => e.ability === id).map((e) => e.t - 9).sort((a, b) => a - b).join();
    return round('half_moon') === '1,2,3' ? null : 'Half Moon hit ' + round('half_moon') + ', want the three within two tiles';
  },
  'red-wager': (M) => {
    const A = M.AD.ABILITIES, row = A.red_wager;
    const x = oneHero(M, { role: 'melee_dps', hp: 1000, maxHp: 1000, maxHit: 100 }, { range: 1, hs: runes(M), slots: M.conditions.heroSlots([slot('red_wager')], null) }, [{ x: 13, y: 3, ...BIG }]);
    const go = (atMs) => { x.sc.atMs = atMs; x.h.mana = 100; x.h.lanes = {}; M.abilities.castAbilities(x.inst, x.sc); return x.sc.events.filter((e) => e.type === 'cast' && e.ability === 'red_wager').length; };
    x.sc.rng = rngOf(M, 9);
    if (go(0) !== 1 || x.h.hp !== 900) return 'Red Wager was cast ' + x.sc.events.filter((e) => e.type === 'cast').length + ' times and left ' + x.h.hp + ' of 1,000 Health, want 900';
    if (go(row.cdMs) !== 1) return 'Red Wager was cast again while one stands';
    const m = x.w.units.find((u) => u.side === 'mon'), wager = () => holds(x.h, 'wagered');
    const most = (id) => { x.sc.events.length = 0; x.sc.rng = { int: (lo, hi) => hi, chance: () => false }; M.abilities.fire(x.inst, x.h, { row: A[id], target: m, lines: [] }, x.sc); return x.sc.events.filter((e) => e.type === 'dmg' && e.ability === id)[0].amount; };
    most('rend');
    if (!wager()) return 'a Rend spent the wager';
    for (const id of ['harrow', 'windrow']) {
      x.h.statuses = []; const plain = most(id);
      M.status.applyStatus(x.inst, x.h, M.status.statusRow('wagered'), { u: 1, maxHit: 1, runeTier: 1 }, x.sc);
      const raised = most(id);
      if (Math.abs(raised - plain * 1.5) > 1 || wager()) return id + ' on a wager lands ' + raised + ' over ' + plain + (wager() ? ', and the wager still stands' : '') + ', want half again as much and the wager spent';
    }
    x.h.statuses = []; x.h.cds = {}; x.h.hp = 200; x.sc.rng = rngOf(M, 9);
    return go(60000) === 0 ? null : 'Red Wager was cast at 200 Health, with a price of 100';
  },
  'anvil-drop': (M) => {
    const A = M.AD.ABILITIES, top = Object.values(A).reduce((a, b) => ((b.hitPm || 0) > (a.hitPm || 0) ? b : a));
    if (top.id !== 'anvil_drop') return top.id + ' hits harder than Anvil Drop (' + top.hitPm + ' of ' + A.anvil_drop.hitPm + ')';
    const go = (hp) => {
      const x = oneHero(M, { role: 'melee_dps', maxHit: 100 }, { range: 1, hs: runes(M), slots: M.conditions.heroSlots([slot('anvil_drop', { action: { type: 'ability', id: 'anvil_drop', own: ['chalked_earth_rune'] }, conditions: M.AD.suggestedTrigger(A.anvil_drop) })], null) }, [{ x: 13, y: 3, hp, maxHp: 50000 }]);
      x.sc.rng = rngOf(M, 9); x.h.mana = 100;
      x.w.phase = 'fight'; x.w.units.find((u) => u.side !== 'mon').target = 10;
      M.abilities.castAbilities(x.inst, x.sc);
      return x.sc.events.filter((e) => e.type === 'cast' && e.ability === 'anvil_drop').length;
    };
    return go(50000) === 1 && go(15000) === 0 ? null : 'Anvil Drop fell ' + go(50000) + ' times on a whole monster and ' + go(15000) + ' on one at 30%';
  },
  'quake-line': (M) => {
    const hit = (id) => castAt(M, id, [13, 14, 15, 16, 17].map((x) => ({ x, y: 3 })), { role: 'melee_dps' }).dmg().filter((e) => e.ability === id).map((e) => e.t - 9).sort((a, b) => a - b).join();
    return hit('quake_line') === '1,2,3,4' && hit('turning_cut') === '1' ? null : 'down a line of five Quake Line hit ' + hit('quake_line') + ' and Turning Blow ' + hit('turning_cut') + ', want 1 to 4 and the first alone';
  },
  grudge: (M) => {
    const A = M.AD.ABILITIES;
    const x = oneHero(M, { role: 'melee_dps', hp: 9000, maxHp: 9000, maxHit: 100 }, { range: 1, hs: runes(M), slots: M.conditions.heroSlots([slot('grudge')], null) }, [{ x: 13, y: 3, ...BIG }]);
    const m = x.w.units.find((u) => u.side === 'mon'), kept = () => (x.h.statuses || []).filter((st) => st.s === 'grudge').length;
    x.sc.rng = rngOf(M, 9);
    const go = (atMs) => { x.sc.atMs = atMs; x.h.mana = 100; x.h.lanes = {}; M.abilities.castAbilities(x.inst, x.sc); return kept(); };
    if (go(0) !== 1) return 'at full Health Grudge laid ' + kept();
    if (go(A.grudge.cdMs) !== 1) return 'Grudge was cast again while one stands';
    const struck = (tag) => { M.damage.landHit(x.inst, x.sc, m, x.h, 50, null, tag || null); return kept(); };
    if (struck({ id: 'bleed', dot: true }) !== 1) return 'a tick was kept';
    const seen = [1, 2, 3, 4, 5].map(() => struck());
    if (seen.join() !== '2,3,4,5,5') return 'five blows taken kept ' + seen;
    if (new Set(x.h.statuses.map((st) => st.left)).size !== 1) return 'the kept blows end apart';
    const most = (id) => { x.sc.events.length = 0; x.sc.rng = { int: (lo, hi) => hi, chance: () => false }; M.abilities.fire(x.inst, x.h, { row: A[id], target: m, lines: [] }, x.sc); return x.sc.events.filter((e) => e.type === 'dmg' && e.ability === id)[0].amount; };
    most('stagger');
    if (kept() !== 5) return 'a Stagger spent it';
    m.statuses = []; const raised = most('crack_plate'), left = kept(), off = x.sc.events.filter((e) => e.type === 'status_off' && e.status === 'grudge').length;
    m.statuses = []; const plain = most('crack_plate');
    return Math.abs(raised - plain * 2.5) <= 1 && left === 0 && off === 1 ? null : 'on five kept blows Crack Plate lands ' + raised + ' over ' + plain + ' and leaves ' + left + ' (' + off + ' ends said), want 150% more and none';
  },
  caltrops: async (M) => {
    const { effectPm } = await of(M, 'src/core/hunt/status-effects.js');
    const x = castAt(M, 'caltrops', [{ x: 15, y: 3 }, { x: 16, y: 4 }, { x: 18, y: 6 }]), row = M.status.statusRow('caltrops'), after = x.mons.map((m) => m.hp), [on, , out] = x.mons;
    let ticks = 0, slowed = 0;
    const run = (from, to) => { for (let t = from; t <= to; t += 100) { x.sc.atMs = t; const was = on.hp; M.status.tickStatuses(x.inst, x.sc); if (on.hp < was) { ticks++; if (holds(on, 'hobbled')) slowed++; } } };
    run(100, row.durationMs);
    if (ticks !== 8 || slowed !== 8 || !(x.mons[1].hp < after[1])) return 'in 8 s the patch cut ' + ticks + ' times and slowed on ' + slowed + ' of them, want 8 and 8';
    if (out.hp !== after[2] || holds(out, 'hobbled')) return 'the patch reached a monster outside it';
    M.status.applyStatus(x.inst, on, M.status.statusRow('chill'), { u: 1, maxHit: 1, runeTier: 1 }, x.sc);
    if (effectPm(on, 'slowPm') !== 300) return 'on a Chilled monster the slow reads ' + effectPm(on, 'slowPm') + ', want the Chill\'s own 300';
    on.statuses = on.statuses.filter((st) => st.s === 'hobbled');
    run(row.durationMs + 100, row.durationMs + 4000);
    return ticks === 8 && !holds(on, 'hobbled') ? null : 'after 8 s it cut ' + (ticks - 8) + ' more times and the monster is ' + (holds(on, 'hobbled') ? 'still slowed' : 'free');
  },
  limepot: (M) => {
    const lost = (id) => {
      const x = castAt(M, id, [{ x: 15, y: 3 }, { x: 16, y: 4 }]), was = x.mons.map((m) => m.hp);
      x.mons[0].x = 24; x.mons[0].y = 9;
      for (let t = 100; t <= 9000; t += 100) { x.sc.atMs = t; M.status.tickStatuses(x.inst, x.sc); }
      return x.mons.map((m, i) => was[i] - m.hp);
    };
    const lime = lost('limepot'), fire = lost('firepot');
    if (!(lime[0] > 0 && lime[1] > 0)) return 'the Poison took ' + lime + ' off the one that walked away and the one that stood';
    return fire[0] === 0 && fire[1] > 0 ? null : 'Firepot\'s fire took ' + fire;
  },
  'dug-in': (M) => {
    const A = M.AD.ABILITIES, x = oneHero(M, { role: 'ranger', hp: 9000, maxHp: 9000, maxHit: 100 }, { range: 5, hs: runes(M), slots: M.conditions.heroSlots([slot('dug_in')], null) }, [{ x: 15, y: 3, ...BIG }]);
    const m = x.w.units.find((u) => u.side === 'mon'), wait = () => { M.damage.restart(x.h, x.inst); return x.h.swingLeftMs; }, blow = () => { const hp = x.h.hp; M.damage.landHit(x.inst, x.sc, m, x.h, 100, null, null); return hp - x.h.hp; };
    x.sc.rng = rngOf(M, 9);
    const slow = wait(), plain = blow(), cast = (atMs) => { x.sc.atMs = atMs; x.h.mana = 100; x.h.lanes = {}; M.abilities.castAbilities(x.inst, x.sc); return x.sc.events.filter((e) => e.type === 'cast' && e.ability === 'dug_in').length; };
    x.h.hp = x.h.maxHp;
    if (cast(0) !== 1 || cast(A.dug_in.cdMs) !== 1) return 'Dug In was cast ' + x.sc.events.filter((e) => e.type === 'cast').length + ' times, want once at full Health and not again while it stands';
    if (wait() * 2 !== slow) return 'Dug In, the crossbow waits ' + wait() + ' ms where it waited ' + slow;
    const more = blow();
    if (more !== Math.floor(plain * 1.25)) return 'a blow of ' + plain + ' lands ' + more + ' on a hero dug in, want a quarter more';
    for (let t = 100; t <= 6100; t += 100) M.status.tickStatuses(x.inst, x.sc);
    return wait() === slow && blow() === plain ? null : 'after 6 s it still loads in ' + wait() + ' ms';
  },
  'a-name-holds-both': async (M) => {
    const A = M.AD, conds = await of(M, 'src/core/hunt/conditions.js'), T = await of(M, 'src/core/talents.js'), R = await of(M, 'src/core/hunt/reactions.js');
    for (const id of Object.values(LATE).flat()) {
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
    const P = await loadPlay(M.root), ground = 'muster_barrows';
    const own = (id, over) => slot(id, { conditions: M.AD.suggestedTrigger(M.AD.ABILITIES[id]), ...over });
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members }), heals = [own('greater_mend'), own('circle_of_renewal')];
    /* (these on no condition: ten minutes may never bring the hero under its line, or two monsters into one Windrow of a four with no tank) */
    const always = (id) => own(id, ['slip_away', 'measured_guard', 'windrow', 'quake_line', 'caltrops'].includes(id) ? { conditions: [] } : {});
    const FOURS = [{ roles: ['ranger', 'mage', 'mage', 'healer'], late: ['bow', 'wand'], hands: {}, moves: [LATE.bow.map(always), LATE.wand.map(always), [own('fireball'), own('frost_lance')], heals] },
      { roles: ['melee_dps', 'melee_dps', 'mage', 'healer'], late: ['sword', 'axe'], hands: { 0: { weapon: 'steel_sword' }, 1: { weapon: 'steel_hatchets' } }, moves: [LATE.sword.map(always), LATE.axe.map(always), [own('fireball'), own('frost_lance')], heals] },
      { roles: ['melee_dps', 'ranger', 'mage', 'healer'], late: ['club', 'crossbow'], hands: { 0: { weapon: 'steel_warhammer' }, 1: { weapon: 'banded_crossbow', ammo: 'iron_bolts' } }, moves: [[own('crack_plate'), ...LATE.club.map(always)], LATE.crossbow.map(always), [own('fireball'), own('frost_lance')], heals] }];
    for (const F of FOURS) {
      const go = (windowMs, seen) => P.run(ground, 62, F.roles, { spanMs: 600000, windowMs, secret: '-4611686018427387904',
        bag: () => Object.fromEntries([...['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => ['chalked_' + r + '_rune', { loaded: 900 }]), ['bronze_arrows', { loaded: 5000 }], ['iron_bolts', { loaded: 5000 }]]),
        equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(role === 'ranger' ? { ammo: 'bronze_arrows' } : {}), ...(F.hands[i] || {}) }),
        bar: (role, i) => [...P.refBar(ground), ...F.moves[i]], onWindow: (out) => { for (const e of out.events || []) seen.push(e); } });
      const shut = [], seen = [], closed = go(600000, shut), viewed = go(100000, seen), who = F.late.join(' and ');
      if (sig(closed) !== sig(viewed)) return 'the ' + who + ' four settled in 10-minute and 100-second windows played two hunts';
      if (canon(shut) !== canon(seen)) return 'the closed and the viewed windows of the ' + who + ' four told two stories (' + shut.length + ' and ' + seen.length + ' events)';
      const none = F.late.flatMap((k) => LATE[k]).filter((id) => !shut.some((e) => e.type === 'cast' && e.ability === id));
      if (none.length) return 'never cast on the real settle: ' + none.join(', ');
    }
    return null;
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
  { name: 'only its own kill readies Press On', case: 'press-on-again', edits: [['src/core/hunt/damage.js', "if (k.startsWith(AGAIN) && h.cds[k] === target.id)", 'if (false)']] },
  { name: 'any monster\'s fall readies Press On', case: 'press-on-again', edits: [['src/core/hunt/damage.js', 'k.startsWith(AGAIN) && h.cds[k] === target.id', 'k.startsWith(AGAIN)']] },
  { name: 'one blow spends the whole guard', case: 'measured-guard', edits: [['src/core/hunt/status.js', 'if (!rowOf(s).each || kept.has(s.s)) return !!rowOf(s).each;', 'if (!rowOf(s).each || kept.has(s.s)) return false;']] },
  { name: 'Measured Guard lays one guard', case: 'measured-guard', edits: [['src/data/abilities.js', 'selfStacks: 3', 'selfStacks: 1']] },
  { name: 'anyone\'s blow deepens the wound', case: 'deep-wound', edits: [['src/core/hunt/status.js', 's.left > 0 && s.src === src && rowOf(s).deepens === true', 's.left > 0 && rowOf(s).deepens === true']] },
  { name: 'a tick deepens the wound', case: 'deep-wound', edits: [['src/core/hunt/damage.js', "if (isMonster(target) && u !== null && isHero(source) && !(ability && ability.dot) && Array", 'if (isMonster(target) && u !== null && isHero(source) && Array']] },
  { name: 'a wound without end', case: 'deep-wound', edits: [['src/core/hunt/status.js', ' || countOf(unit, st.s) >= rowOf(st).maxStacks) return;', ') return;']] },
  { name: 'Windrow stops where Harrow does', case: 'long-lines', edits: [['src/data/abilities.js', "len: 4, maxHits: 5, hitPm: 700", "len: 2, maxHits: 5, hitPm: 700"]] },
  { name: 'Half Moon strikes the next tile alone', case: 'long-lines', edits: [['src/data/abilities.js', "target: 'ring', r: 2, maxHits: 8, hitPm: 560", "target: 'ring', maxHits: 8, hitPm: 560"]] },
  { name: 'a wager is free', case: 'red-wager', edits: [['src/core/hunt/abilities.js', 'if (row.costHpPm) u.hp = Math.max(1, int(u.hp) - priceHp(u, row));', '']] },
  { name: 'a wager on the last of its Health', case: 'red-wager', edits: [['src/core/hunt/abilities.js', ' && !(row.costHpPm && int(hero.hp) <= 2 * priceHp(hero, row))', '']] },
  { name: 'Anvil Drop falls on a dying monster', case: 'anvil-drop', edits: [['src/data/abilities.js', ", { metric: 'target_hp_pct', op: 'gte', value: 40 }", '']] },
  { name: 'Quake Line stops beside the hero', case: 'quake-line', edits: [['src/data/abilities.js', "target: 'line', len: 4, maxHits: 4,", "target: 'line', len: 1, maxHits: 4,"]] },
  { name: 'no blow is kept', case: 'grudge', edits: [['src/core/hunt/damage.js', " gather(target, sc);", '']] },
  { name: 'a kept blow is spent alone', case: 'grudge', edits: [['src/core/hunt/status.js', 'const spent = st, all = rowOf(spent).gathers === true', 'const spent = st, all = false']] },
  { name: 'blows are kept without end', case: 'grudge', edits: [['src/core/hunt/status.js', ' && countOf(unit, st.s) < rowOf(st).maxStacks) another', ') another']] },
  { name: 'Grudge waits for a wound', case: 'grudge', edits: [['src/core/hunt/abilities.js', 'const readies = (r) => !!r.castPm || !!r.quickPm;', 'const readies = (r) => !!r.quickPm;']] },
  { name: 'caltrops cut and never slow', case: 'caltrops', edits: [['src/data/statuses.js', "damageType: 'physical', lays: 'hobbled'", "damageType: 'physical'"]] },
  { name: 'caltrops slow and never cut', case: 'caltrops', edits: [['src/core/hunt/status.js', 'if (!row.damageType) return;', 'return;']] },
  { name: 'the caltrops\' slow adds to a Chill', case: 'caltrops', edits: [['src/data/statuses.js', "name: 'Slowed', key: 'chill'", "name: 'Slowed', key: 'caltrops'"]] },
  { name: 'Limepot poisons nobody', case: 'limepot', edits: [['src/data/abilities.js', "element: 'poison', status: 'limed'", "element: 'poison'"]] },
  { name: 'a hero dug in loads no faster', case: 'dug-in', edits: [['src/core/hunt/damage.js', 'slowed(u, quickened(u, COMBAT_BALANCE.tickMs), inst)', 'slowed(u, COMBAT_BALANCE.tickMs, inst)']] },
  { name: 'digging in costs nothing', case: 'dug-in', edits: [['src/data/statuses.js', 'quickPm: 1000, takenPm: 250', 'quickPm: 1000']] },
  { name: 'a wager over a wager', case: 'red-wager', edits: [['src/core/hunt/abilities.js', '!holds(hero, row.selfStatus) && ', '']] },
];

await suiteH4('hunt-core/late-abilities', cases, mutants);
