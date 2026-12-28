// tests/hunt-core/big-moves.mjs — THE HAMMER'S LEAP AND THE BELLOWSMOUTH WAND IN THE FIGHT (src/core/hunt/big-moves.js). Run by run-all.mjs.
//
//   leap-lands       Hammerfall (src/data/roads.js LEAP): Anvil Drop takes a target six tiles off, the hero lands beside it, the target takes the whole
//                    hit, the rest within two tiles a quarter, all of them Stunned from the landing; a boss is hit, never Stunned
//   leap-peels       its target, on an ally that is no tank and held by nobody, turns on the hero for LEAP.turnsMs; one on a tank stays
//   leap-stays       with Chase off, or the leader still walking its pull in, it takes only what the weapon reaches; beside its target nothing moves;
//                    without the Talent Anvil Drop is as it was
//   gather-pulls     the wand (src/data/signatures.js `gathers`): the monsters within four tiles are inside the Fireball when it lands, each on its own tile;
//                    never a boss, a Brute, a Warder, one past its reach; no other spell and no other hero gathers. Every one inside is Stunned until
//                    the blast lands on screen, the bunched pack with nobody left to pull too, and no longer than that
//   lift-clock       the wand lifts once in 30 seconds, the Fireballs between are ordinary ones; one that lifts nobody (a boss alone) starts no clock
//   axes-out-and-back Let It Fly (LOOP): Harrow, or the Windrow in its place, strikes everything in sight within three tiles, then what still stands again at
//                    half; never through a wall, never a fourth tile, and the bar's own count of enemies reads the same three tiles;
//                    once in 26 seconds, on its own clock, and the plain swing between
//   torn-back        Tear Loose (RIP): the Volley's javelins strike their own area as ever, then what still stands again at half; 12 seconds
//   wave             Breaking Wave (WAVE): a Circle of Renewal also strikes and Stuns what is in sight within six tiles, once in 20 seconds; between waves,
//                    and while a mate is mid-move, it heals the same and sends nothing; a Brute is struck and never Stunned
//   launched         Bowled Over (FLING): a Skewer bursts on its target, strikes what stands within two tiles of it, and nothing farther, the others at a quarter of the target's hit, lands it for a quarter and Stuns it, every 30 seconds, and is an ordinary Skewer between;
//                    a Brute is struck twice and never Stunned
//   fuses, dash      Short Fuse (FUSE): a Raking Shot strikes its line twice, once in 12 seconds; Through the Ranks (DASH): Cross Cut takes three foes within
//                    three tiles, in sight, twice, and leaves the hero on its tile; once in 16 seconds, a plain Cross Cut between
//   pages            Loose Binding (PAGES): a fallen foe's curses move, stronger, to the nearest other one within five tiles, at most every 6 seconds; only the
//                    curses of the hero that holds the Talent, and only on a death
//   saved-halfway    the real settle, its world stored and read back every seven seconds: each move with its own clock comes when it came in one settle
//   gives-back       Give It Back: for five seconds each blow the hero takes adds a twentieth of its own blow, then all of it lands on what fights within two tiles, once; the report counts it
//   topples          Topple: a Brute and a Warder fall for 2.5 seconds, a boss is struck and never falls; a wind-up it ends is counted, a Counter's attack goes on
//   together         All Together: every other hero that reaches the target strikes it once, at no cost and with its own clock where it was; one out of reach does not;
//                    alone the arrow lands by itself
//   tree-slot        a slot naming one plays its pair's early ability until the tree teaches it, never both within a cooldown
//   take-turns       a leap or a ready lift waits 1.2 seconds after a party mate's; an ordinary Fireball and a mate's ordinary cast hold nobody
//   no-endless-stun  however many heroes take turns, a monster is Stunned by lifts and leaps about a quarter of the time; Far Hook's Stun always lands
//   both-paths       the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt with both, and both happen
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession, archived } from './fixtures/h4.js';
import { hero } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const BIG = Object.freeze({ hp: 50000, maxHp: 50000 });
const KINDS = Object.freeze({ swarm: { role: 'swarm', xp: 10 }, brute: { role: 'brute' }, warder: { role: 'warder' }, boss: { role: 'swarm', boss: true } });
const holds = (u, id) => (u.statuses || []).some((st) => st.s === id && st.left > 0);
const at = (u) => u.x + ',' + u.y;
const lost = (m) => BIG.hp - m.hp;
/* a hero at (12, 3) facing `mons`, its rolls the highest they can be */
const facing = (M, mons, over, range) => {
  const x = oneHero(M, { maxHit: 100, ...over }, { range, hs: supplySession(M, { bag: { chalked_fire_rune: { loaded: 50 }, chalked_earth_rune: { loaded: 50 }, chalked_water_rune: { loaded: 50 } } }) }, mons.map((m) => ({ ...BIG, kind: 'swarm', ...m })));
  x.inst.monsters = KINDS; x.inst.ground = { ...x.inst.ground, tower: true };
  x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.run = (ms) => { for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; M.status.tickStatuses(x.inst, x.sc); } };
  return x;
};
const HAMMER = Object.freeze({ role: 'melee_dps', chase: true });
/* the same hero with a walked Landslide, its second pick `pick` */
const slide = async (M, mons, pick, over) => {
  const [RR, R] = [await of(M, 'src/core/hunt/road-rows.js'), await of(M, 'src/core/roads.js')], TR = await of(M, 'src/core/hunt/talent-rows.js');
  const x = facing(M, mons, { ...HAMMER, maxHit: 1000, ...over }, 1), b = R.cleanBuild({ weapon: 'club', steps: { landslide: 8 }, picks: { 'landslide.c1': 'loose_stone', 'landslide.c2': pick } });
  RR.syncRoads(x.h, RR.partyRoads([R.grantsOf(b)])[0], x.h.maxHp);
  x.row = TR.rowFor(x.h, 'anvil_drop');
  x.aim = () => { const t = M.abilities.targetFor(x.inst, x.h, x.inst.heroes[1], x.row, x.sc, null); return t ? x.mons.indexOf(t) : null; };
  x.cast = (i = 0) => { x.h.mana = x.h.maxMana; M.abilities.fire(x.inst, x.h, { row: x.row, target: x.mons[i], lines: [] }, x.sc); };
  return x;
};
/* a hero with a walked Road of `weapon`: x.cast() plays `id` and answers its events */
const built = async (M, mons, weapon, steps, picks, id, over, range) => {
  const [RR, R, TR] = [await of(M, 'src/core/hunt/road-rows.js'), await of(M, 'src/core/roads.js'), await of(M, 'src/core/hunt/talent-rows.js')], x = facing(M, mons, over, range);
  RR.syncRoads(x.h, RR.partyRoads([R.grantsOf(R.cleanBuild({ weapon, steps, picks }))])[0], x.h.maxHp); x.row = TR.rowFor(x.h, id);
  x.cast = () => { const n = x.sc.events.length; x.h.mana = x.h.maxMana; M.abilities.fire(x.inst, x.h, { row: TR.shapeNow(x.h, x.row, x.sc.atMs), target: x.row.target === 'party' ? x.h : x.mons[0], lines: [] }, x.sc); return x.sc.events.slice(n); };
  return x;
};
const wand = async (M, mons, worn = 'bellowsmouth_wand') => {
  const SR = await of(M, 'src/core/hunt/signature-rules.js'), x = facing(M, mons, { role: 'mage' }, 7);
  if (worn) SR.syncSignature(x.h, { wornSignature: worn });
  x.cast = (id, i = 0) => { x.h.mana = x.h.maxMana; M.abilities.fire(x.inst, x.h, { row: M.AD.ABILITIES[id], target: x.mons[i], lines: [] }, x.sc); };
  return x;
};

const cases = {
  'leap-lands': async (M) => {
    const { LEAP } = await of(M, 'src/data/roads.js');
    const x = await slide(M, [{ x: 17, y: 4 }, { x: 17, y: 5 }, { x: 18, y: 5 }, { x: 13, y: 3 }], 'hammerfall');
    x.h.target = x.mons[0].id;
    if (x.aim() !== 0) return 'it does not take its own target five tiles off';
    const ev = x.sc.events.length; x.cast(0);
    if (at(x.h) !== '16,4' && at(x.h) !== '16,3') return 'the hero landed on ' + at(x.h);
    if (x.sc.trackSteps.length !== 1) return x.sc.trackSteps.length + ' steps on the track, want the leap alone';
    const cast = x.sc.events.slice(ev).find((e) => e.type === 'cast');
    if (!cast || cast.leap !== LEAP.landMs) return 'the cast does not say it leaps';
    const [whole, near, edge, left] = x.mons.map(lost);
    if (!(near > 0) || near !== edge || Math.abs(near / whole - 0.25) > 0.02) return 'the target took ' + whole + ' and the others ' + near + ' and ' + edge + ', want a quarter';
    if (left !== 0) return 'the monster it left behind took ' + left;
    if (x.mons.map((m) => +holds(m, 'stunned')).join('') !== '1110') return 'Stunned: ' + x.mons.map((m) => +holds(m, 'stunned')).join('');
    x.run(1400); if (!holds(x.mons[0], 'stunned')) return 'the Stun ran out before a second past the landing';
    x.run(LEAP.landMs - 300); if (holds(x.mons[0], 'stunned')) return 'it is still Stunned long after';
    const b = await slide(M, [{ x: 16, y: 3, kind: 'boss' }], 'hammerfall'); b.cast(0);
    return at(b.h) === '15,3' && lost(b.mons[0]) > 0 && !holds(b.mons[0], 'stunned') ? null : 'on a boss it stands on ' + at(b.h) + (holds(b.mons[0], 'stunned') ? ', the boss Stunned' : '');
  },
  'leap-peels': async (M) => {
    const { LEAP } = await of(M, 'src/data/roads.js');
    /* the target on an ally of `role`: who it is on after the leap, and for how long it is held there */
    const on = async (role, over = {}) => {
      const x = await slide(M, [{ x: 17, y: 4, ...over }, { x: 17, y: 5 }], 'hammerfall');
      x.w.units.push(hero(M, 2, 20, 4, { ...BIG, role })); x.w.leader = 2;
      for (const m of x.mons) { m.target = 2; m.holdMs = over.holdMs || 0; }
      x.cast(0);
      return x.mons.map((m) => m.target + ':' + m.holdMs).join(' ');
    };
    if (LEAP.turnsMs !== 2000) return 'the hold is ' + LEAP.turnsMs;
    const got = [await on('ranger'), await on('healer'), await on('tank'), await on('ranger', { holdMs: 3000 }), await on('ranger', { kind: 'boss' }), await on('skirmisher', { holdMs: 3000 })];
    const want = ['1:3520 2:0', '1:3520 2:0', '2:0 2:0', '1:3520 2:3000', '1:2000 2:0', '2:3000 2:3000'];
    if (got.join() !== want.join()) return 'on a ranger, a healer, a tank, one that broke off a Challenge, a boss, one an off-tank holds: ' + got.join(' | ');
    /* the card's two seconds are ones it can attack in: played on, how long it is held once the Stun is over */
    const T = await of(M, 'src/core/hunt/targeting.js'), x = await slide(M, [{ x: 17, y: 4 }], 'hammerfall'), m = x.mons[0];
    x.w.units.push(hero(M, 2, 20, 4, { ...BIG, role: 'ranger' })); x.w.leader = 2; m.target = 2;
    x.cast(0);
    let free = 0;
    for (let i = 0; i < 60; i++) { x.run(100); T.chooseTargets(x.inst, x.sc); if (m.holdMs > 0 && m.target === 1 && !holds(m, 'stunned')) free += 100; }
    return free >= 1900 && free <= 2100 ? null : 'held for ' + free + ' ms after its Stun';
  },
  /* SHIELD THROW (owner 2026-12-25): the tank's shield at an enemy after a hero who fights from range: down for two seconds, then on the tank for the rest of ten */
  'shield-throw': async (M) => {
    const row = M.AD.ABILITIES.shield_throw, T = await of(M, 'src/core/hunt/targeting.js'), C = await of(M, 'src/core/hunt/conditions.js');
    const thrown = (role, over = {}) => {
      const x = facing(M, [{ x: 13, y: 3 }, { x: 18, y: 3, ...over }], { role: 'tank', target: null }, 1);
      x.w.units.push(hero(M, 2, 19, 3, { ...BIG, role })); x.w.leader = 1; x.mons[0].target = 1; x.mons[1].target = 2; x.mons[1].holdMs = over.holdMs || 0; x.h.target = x.mons[0].id;
      const slot = { action: { type: 'ability', id: 'shield_throw' }, conditions: row.trigger, join: 'and' }, got = C.testSlot(x.inst, x.h, x.inst.heroes[1], slot);
      x.aim = got.pass ? M.abilities.targetFor(x.inst, x.h, x.inst.heroes[1], row, x.sc, got) : null;
      x.cast = () => { M.abilities.fire(x.inst, x.h, { row, target: x.mons[1], lines: [] }, x.sc); return x.mons[1].target + ':' + x.mons[1].holdMs; };
      return x;
    };
    const x = thrown('healer'), m = x.mons[1];
    if (x.aim !== m) return 'it is aimed at ' + (x.aim && x.aim.id) + ', not the enemy on the Healer six tiles off';
    for (const role of ['tank', 'melee_dps']) if (thrown(role).aim) return 'it is thrown at an enemy on a ' + role;
    if (thrown('skirmisher', { holdMs: 3000 }).aim) return 'it takes what an off-tank holds';
    if (!thrown('ranger', { holdMs: 3000 }).aim) return 'it leaves an enemy that broke off a Challenge';
    if (thrown('healer', { x: 20 }).aim) return 'it reaches eight tiles';
    const on = x.cast(), ev = x.sc.events.find((e) => e.type === 'cast');
    if (on !== '1:10000' || !holds(m, 'stunned') || !(lost(m) > 0)) return 'the enemy is on ' + on + (holds(m, 'stunned') ? '' : ', standing') + ', ' + lost(m) + ' lost';
    if (ev.how !== 'toss' || ev.loop !== row.tossMs) return 'its cast does not say a shield flies';
    x.run(1900); if (!holds(m, 'stunned')) return 'up again within two seconds';
    x.run(200); if (holds(m, 'stunned')) return 'still down after two seconds';
    for (const kind of ['brute', 'warder', 'boss']) { const b = thrown('healer', { kind }), at2 = b.cast(); if (at2 !== '1:10000' || holds(b.mons[1], 'stunned')) return 'a ' + kind + ' is on ' + at2 + (holds(b.mons[1], 'stunned') ? ', knocked down' : ''); }
    if (thrown('tank').cast() !== '2:0') return 'it takes an enemy off another tank';
    if (!T.heldThere(m, x.h)) return 'the tank does not hold what it took';
    /* one a hero who fell had turned a moment ago is his who turns it next, for all of the new hold */
    const twice = thrown('healer', { statuses: [{ s: 'kept', src: 9, tier: 1, left: 9000, ms: 10000 }] }); twice.cast();
    const by = twice.mons[1].statuses.filter((st) => st.s === 'kept').map((st) => st.src + ':' + st.left).join();
    return by === '1:10000' ? null : 'turned again by the tank, it is kept by ' + by;
  },
  /* A STALKER breaks off a Challenge halfway; what a throw or a leap took stays for the whole hold (monster-roles.js keptOn) */
  'kept-stays': async (M) => {
    const R = await of(M, 'src/core/hunt/monster-roles.js'), kind = Object.keys(M.MONSTERS || (await of(M, 'src/data/monsters.js')).MONSTERS).find((k) => k === 'barn_wasp');
    const at4 = (statuses) => { const x = facing(M, [{ x: 13, y: 3 }], { role: 'tank' }, 1), m = x.mons[0]; x.inst.monsters = { ...KINDS, swarm: { role: 'stalker' } }; x.w.units.push(hero(M, 2, 14, 4, { hp: 10, maxHp: 10, role: 'healer' })); m.target = 1; m.holdMs = 4000; m.statuses = statuses; return R.reaimOf(x.inst, m); };
    if (at4([]) === null) return 'a Stalker stays past half of a Challenge' + (kind ? '' : ' (no Barn Wasp)');
    return at4([{ s: 'kept', src: 1, tier: 1, left: 4000, ms: 10000 }]) === null ? null : 'a Stalker that was knocked down breaks off halfway too';
  },
  'leap-stays': async (M) => {
    const far = [{ x: 16, y: 3 }];
    const still = await slide(M, far, 'hammerfall', { chase: false });
    if (still.aim() !== null) return 'with Chase off it takes one four tiles away';
    const walks = await slide(M, far, 'hammerfall'), lead = hero(M, 2, 17, 5, { ...BIG, role: 'tank' });
    walks.w.units.push(lead); walks.w.leader = 2;
    if (walks.aim() !== 0) return 'with the leader standing it does not leap';
    lead.path = [[17, 6]]; if (walks.aim() !== null) return 'it leaps out while the leader still walks';
    const by = await slide(M, [{ x: 13, y: 3 }], 'hammerfall'); by.cast(0);
    if (at(by.h) !== '12,3' || !holds(by.mons[0], 'stunned')) return 'beside its target it stands on ' + at(by.h);
    const plain = await slide(M, [{ x: 13, y: 3 }, { x: 13, y: 4 }], 'in_the_thick'); plain.cast(0);
    if (plain.row !== M.AD.ABILITIES.anvil_drop && (plain.row.leap || plain.row.reach)) return 'the other Talent leaps';
    if (lost(plain.mons[1]) !== 0 || holds(plain.mons[0], 'stunned')) return 'without the Talent it strikes round the landing';
    /* with Chase off it still lands where it stands */
    const c = await slide(M, [{ x: 13, y: 3 }, { x: 13, y: 4 }], 'hammerfall', { chase: false }); c.cast(0);
    return at(c.h) === '12,3' && lost(c.mons[1]) > 0 ? null : 'with Chase off the slam lands nothing beside it';
  },
  'gather-pulls': async (M) => {
    const round = [{ x: 17, y: 4 }, { x: 14, y: 4 }, { x: 17, y: 1 }, { x: 18, y: 6 }];
    const x = await wand(M, round), ev = x.sc.events.length; x.cast('fireball');
    if (x.mons.some((m) => Math.max(Math.abs(m.x - 17), Math.abs(m.y - 4)) > 1)) return 'after it they stand on ' + x.mons.map(at).join(' ');
    if (new Set(x.w.units.map(at)).size !== x.w.units.length) return 'two units share a tile';
    if (x.mons.some((m) => !(lost(m) > 0))) return 'the blast missed one it pulled in';
    if (x.sc.trackSteps.length !== 3) return x.sc.trackSteps.length + ' steps on the track, want one for each it moved';
    if (x.mons.some((m) => !holds(m, 'stunned'))) return 'one inside the fire is not lifted (Stunned)';
    const { GATHER_MOTION: G } = await of(M, 'src/data/world/motion.js');
    x.run(G.boomMs - 100); if (!holds(x.mons[0], 'stunned')) return 'it may act before the blast lands';
    x.run(100); if (holds(x.mons[0], 'stunned')) return 'it is Stunned past the blast';
    const pack = await wand(M, [{ x: 17, y: 4 }, { x: 18, y: 4 }, { x: 18, y: 5, kind: 'boss' }, { x: 16, y: 4, kind: 'brute' }]); pack.cast('fireball');
    if (pack.mons.map((m) => +holds(m, 'stunned')).join('') !== '1100') return 'of a bunched pack, a boss and a Brute it lifts ' + pack.mons.map((m) => +holds(m, 'stunned')).join('');
    const cast = x.sc.events.slice(ev).find((e) => e.type === 'cast');
    if (!cast || !cast.gather || cast.gather.x !== 17 || cast.gather.y !== 4) return 'the cast does not say where it gathers';
    for (const [why, m] of [['a boss', { x: 14, y: 4, kind: 'boss' }], ['a Brute', { x: 14, y: 4, kind: 'brute' }], ['a Warder', { x: 14, y: 4, kind: 'warder' }], ['one six tiles off', { x: 11, y: 4 }]]) {
      const y = await wand(M, [round[0], m]), was = at(y.mons[1]); y.cast('fireball'); if (at(y.mons[1]) !== was) return 'it moved ' + why;
    }
    for (const [why, worn, id] of [['another Signature', 'hall_fire_wand', 'fireball'], ['no Signature', null, 'fireball'], ['Hoarfrost', 'bellowsmouth_wand', 'hoarfrost']]) {
      const y = await wand(M, round, worn); y.cast(id); if (y.sc.trackSteps.length || y.mons.some((m) => holds(m, 'stunned'))) return why + ' gathers';
    }
    const q = await wand(M, [round[0], { x: 14, y: 4 }, { x: 13, y: 4 }]); q.cast('fireball');
    if (at(q.mons[1]) === at(q.mons[2]) || q.mons.some((m) => Math.abs(m.x - 17) > 1)) return 'two in a row ended on ' + q.mons.map(at).join(' ');
    const h = await wand(M, [{ x: 17, y: 4 }, { x: 13, y: 4 }]); h.cast('hailfall');
    return Math.max(Math.abs(h.mons[1].x - 17), Math.abs(h.mons[1].y - 4)) <= 2 && lost(h.mons[1]) > 0 ? null : 'Hailfall leaves one on ' + at(h.mons[1]);
  },
  'lift-clock': async (M) => {
    const { SIGNATURES } = await of(M, 'src/data/signatures.js'), ms = SIGNATURES.bellowsmouth_wand.gathers.clockMs;
    if (ms !== 30000) return 'the clock is ' + ms;
    const x = await wand(M, [{ x: 17, y: 4 }, { x: 17, y: 5 }]);
    const lifts = () => { const n = x.sc.events.length; x.cast('fireball'); const ev = x.sc.events.slice(n); return [!!ev.find((e) => e.type === 'cast').gather, ev.some((e) => e.type === 'status_on' && e.status === 'stunned')].join(); };
    if (lifts() !== 'true,true') return 'the first Fireball lifts nobody';
    x.run(8000); const was = lost(x.mons[0]); if (lifts() !== 'false,false') return 'eight seconds later it lifts again';
    if (!(lost(x.mons[0]) > was)) return 'the ordinary Fireball between hits nothing';
    x.run(8000); x.run(13900); if (lifts() !== 'false,false') return 'it lifts before its clock ends';
    x.run(100); if (lifts() !== 'true,true') return 'its clock ended and it lifts nobody';
    const b = await wand(M, [{ x: 17, y: 4, kind: 'boss' }]); b.cast('fireball');
    return Object.keys(b.h.cds).some((k) => k === '~r:bellowsmouth_wand' || k === '~big') ? 'a Fireball that lifts nobody started the clock' : null;
  },
  'axes-out-and-back': async (M) => {
    const { LOOP } = await of(M, 'src/data/roads.js'), RR = await of(M, 'src/core/hunt/road-rows.js'), R = await of(M, 'src/core/roads.js'), TR = await of(M, 'src/core/hunt/talent-rows.js');
    const axes = (mons, pick, id = 'harrow') => {
      const x = facing(M, mons, { role: 'melee_dps', maxHit: 1000 }, 1), b = R.cleanBuild({ weapon: 'dual_axe', steps: { thresher: 8 }, picks: { 'thresher.c1': 'wide_swing', 'thresher.c2': pick } });
      RR.syncRoads(x.h, RR.partyRoads([R.grantsOf(b)])[0], x.h.maxHp); x.row = TR.rowFor(x.h, id); x.h.target = x.mons[0].id; x.h.mana = x.h.maxMana;
      x.cast = () => M.abilities.fire(x.inst, x.h, { row: TR.shapeNow(x.h, x.row, x.sc.atMs), target: x.mons[0], lines: [] }, x.sc);
      return x;
    };
    const round = [{ x: 13, y: 3 }, { x: 15, y: 4 }, { x: 14, y: 5 }, { x: 16, y: 3 }];
    const x = axes(round, 'let_fly'), n = x.sc.events.length; x.cast();
    const ev = x.sc.events.slice(n), hits = (m) => ev.filter((e) => e.type === 'dmg' && e.t === m.id).map((e) => e.amount), cast = ev.find((e) => e.type === 'cast');
    if (x.mons.map((m) => hits(m).length).join() !== '2,2,2,0') return 'the blows on each: ' + x.mons.map((m) => hits(m).length).join() + ', want two within three tiles';
    for (const m of x.mons.slice(0, 3)) { const [out, back] = hits(m); if (Math.abs(back - out / 2) > 1) return 'out ' + out + ' and back ' + back + ', want half'; }
    if (!cast || cast.loop !== LOOP.ms) return 'the cast does not say it throws';
    if (x.h.cds.harrow !== x.sc.atMs + 8000 || x.h.cds['~r:loop'] !== x.sc.atMs + 26000 || !(x.h.cds['~big'] > x.sc.atMs)) return 'its cooldown is ' + (x.h.cds.harrow - x.sc.atMs) + ', and it takes a turn: ' + x.h.cds['~big'];
    x.run(8000); const m = x.sc.events.length; x.cast(); const plainly = x.sc.events.slice(m), struck = x.mons.map((q) => plainly.filter((e) => e.type === 'dmg' && e.t === q.id).length).join();
    if (plainly.find((e) => e.type === 'cast').loop || struck !== '1,0,0,0') return 'eight seconds later it is not a plain Harrow: ' + struck;
    const weak = axes([{ x: 13, y: 3, hp: 1 }, { x: 14, y: 3 }], 'let_fly'); weak.cast();
    if (weak.sc.events.filter((e) => e.type === 'dmg' && e.t === weak.mons[0].id).length !== 1) return 'it strikes the dead on the way back';
    const w = axes(round, 'let_fly', 'windrow'); w.cast();
    if (!(lost(w.mons[2]) > 0) || !holds(w.mons[1], 'bleed')) return 'Windrow in its place is not thrown, or no longer bleeds';
    const plain = axes(round, 'clean_stroke'); plain.cast();
    if (plain.row !== M.AD.ABILITIES.harrow || lost(plain.mons[1]) !== 0) return 'without the Talent Harrow reaches past the next tile';
    /* what the bar counts: three in reach of the throw, one beside the plain swing */
    const count = (y) => M.conditions.evalSlot ? null : (y.inst.heroes[1].slots = M.conditions.heroSlots([{ action: { type: 'ability', id: 'harrow' }, conditions: [{ metric: 'enemies_in_aoe', op: 'gte', value: 3 }], join: 'and' }], null), y.w.phase = 'fight', !!M.abilities.firstUsable(y.inst, y.h, y.sc));
    return count(axes(round, 'let_fly')) === true && count(axes(round, 'clean_stroke')) === false ? null : 'the bar counts the enemies of the plain Harrow';
  },
  'torn-back': async (M) => {
    const { RIP } = await of(M, 'src/data/roads.js'), throwing = (pick, mons) => built(M, mons, 'javelin', { pinned_down: 8 }, { 'pinned_down.c1': 'long_barb', 'pinned_down.c2': pick }, 'spear_volley', { role: 'ranged', maxHit: 1000 }, 5);
    const pack = [{ x: 15, y: 3 }, { x: 16, y: 4 }, { x: 15, y: 4, hp: 1 }, { x: 18, y: 3 }], x = await throwing('tear_loose', pack), ev = x.cast();
    const hits = (m) => ev.filter((e) => e.type === 'dmg' && e.t === m.id).map((e) => e.amount), cast = ev.find((e) => e.type === 'cast');
    if (x.mons.map((m) => hits(m).length).join() !== '2,2,1,0') return 'the blows on each: ' + x.mons.map((m) => hits(m).length).join() + ', want 2,2 and one on what fell, none past the area';
    const [out, back] = hits(x.mons[0]); if (Math.abs(back - out / 2) > 1) return 'out ' + out + ' and back ' + back + ', want half';
    if (cast.loop !== RIP.ms || cast.how !== 'rip' || x.h.cds.spear_volley !== x.sc.atMs + 12000) return 'the cast says ' + JSON.stringify([cast.loop, cast.how]) + ', its cooldown ' + (x.h.cds.spear_volley - x.sc.atMs);
    const p = await throwing('falling_spears', pack); p.cast();
    return p.row === M.AD.ABILITIES.spear_volley ? null : 'the Volley changes without the Talent';
  },
  wave: async (M) => {
    const { WAVE } = await of(M, 'src/data/roads.js'), healing = (pick, mons) => built(M, mons, 'restoration', { hearthkeeper: 8 }, { 'hearthkeeper.c1': 'close_call', 'hearthkeeper.c2': pick }, 'circle_of_renewal', { role: 'healer', hp: 100, maxHp: 5000 }, 7);
    const near = [{ x: 14, y: 3 }, { x: 17, y: 4 }, { x: 15, y: 5, kind: 'brute' }, { x: 19, y: 3 }], x = await healing('breaking_wave', near), first = x.cast(), healed = x.h.hp;
    if (x.mons.map((m) => +(lost(m) > 0)).join('') !== '1110' || x.mons.map((m) => +holds(m, 'stunned')).join('') !== '1100') return 'struck ' + x.mons.map(lost) + ', Stunned ' + x.mons.map((m) => holds(m, 'stunned'));
    if (first.find((e) => e.type === 'cast').wave !== WAVE.ms || !(healed > 100)) return 'the cast says no wave, or healed nothing: ' + healed;
    const again = (ms) => { x.run(ms); x.h.hp = 100; x.h.cds = { ...x.h.cds, circle_of_renewal: 0 }; const was = lost(x.mons[0]); return [x.cast().find((e) => e.type === 'cast').wave === WAVE.ms, lost(x.mons[0]) > was, x.h.hp > 100]; };
    if (again(12000).join() !== 'false,false,true') return 'a wave inside its 20 seconds, or no heal';
    if (again(8000).join() !== 'true,true,true') return 'no wave after 20 seconds';
    const mate = hero(M, 2, 11, 3, { ...BIG, role: 'mage', cds: { '~big': x.sc.atMs + 21000 } }); x.w.units.push(mate);
    if (again(20000).join() !== 'false,false,true') return 'the wave lands on a mate\'s move, or the heal waited';
    const p = await healing('running_water', near); p.cast();
    return lost(p.mons[0]) ? 'a wave without the Talent' : null;
  },
  launched: async (M) => {
    const { FLING } = await of(M, 'src/data/roads.js'), near = [{ x: 14, y: 3 }, { x: 15, y: 3, kind: 'brute' }, { x: 15, y: 5 }, { x: 17, y: 3 }], x = await built(M, near, 'crossbow', { firing_line: 8 }, { 'firing_line.c1': 'through_and_through', 'firing_line.c2': 'bowled_over' }, 'skewer', { role: 'ranger', maxHit: 1000 }, 7);
    const hits = (ev, m) => ev.filter((e) => e.type === 'dmg' && e.t === m.id).map((e) => e.amount), first = x.cast(), [out, down] = hits(first, x.mons[0]), n = x.mons.map((m) => hits(first, m).length).join();
    if (n !== '2,2,2,0') return 'struck ' + n + ', not twice each within two tiles of the target';
    if (Math.abs(down - out / 4) > 1) return 'the bolt ' + out + ', the landing ' + down;
    for (const m of x.mons.slice(1, 3)) if (hits(first, m).some((h) => Math.abs(h - out / 4) > 1)) return 'beside the target it takes ' + hits(first, m) + ' of ' + out;
    if (!holds(x.mons[0], 'stunned') || holds(x.mons[1], 'stunned') || !holds(x.mons[2], 'stunned')) return 'Stunned: ' + x.mons.map((m) => holds(m, 'stunned'));
    if (first.find((e) => e.type === 'cast').how !== 'fling' || x.h.cds.skewer !== x.sc.atMs + 8000 || x.h.cds['~r:fling'] !== x.sc.atMs + FLING.clockMs || FLING.clockMs !== 30000) return 'its clocks are ' + JSON.stringify(x.h.cds);
    /* the bar's pick is the burst while its clock is up, and the plain line between */
    const shape = () => { x.inst.heroes[1].ammo = 'bronze_bolts'; x.inst.heroes[1].arm = 'crossbow'; x.inst.heroes[1].hs.bag.bronze_bolts = { left: 50, loaded: 50 }; x.inst.heroes[1].slots = M.conditions.heroSlots([{ action: { type: 'ability', id: 'skewer' }, conditions: [{ metric: 'enemies_in_aoe', op: 'gte', value: 1 }], join: 'and' }], null); x.w.phase = 'fight'; x.h.target = x.mons[0].id; x.h.mana = x.h.maxMana; const p = M.abilities.firstUsable(x.inst, x.h, x.sc); return p && p.row.target; };
    x.run(8000); if (shape() !== 'line') return 'between bursts the bar casts ' + shape();
    const between = x.cast();
    if (between.find((e) => e.type === 'cast').how || hits(between, x.mons[0]).length !== 1 || hits(between, x.mons[2]).length) return 'eight seconds later it is not an ordinary Skewer';
    x.run(22000); if (shape() !== 'area') return 'with the burst up the bar casts ' + shape();
    if (x.cast().find((e) => e.type === 'cast').how !== 'fling') return 'it never bursts again';
    const p = await built(M, near, 'crossbow', { firing_line: 8 }, { 'firing_line.c1': 'through_and_through', 'firing_line.c2': 'steady_aim' }, 'skewer', { role: 'ranger', maxHit: 1000 }, 7), plain = p.cast();
    return plain.find((e) => e.type === 'cast').how || hits(plain, p.mons[2]).length || p.h.cds.skewer !== p.sc.atMs + 8000 ? 'a launch without the Talent' : null;
  },
  fuses: async (M) => {
    const x = await built(M, [{ x: 13, y: 3 }, { x: 15, y: 3 }, { x: 15, y: 5 }], 'ranged', { arrow_storm: 8 }, { 'arrow_storm.c1': 'long_furrow', 'arrow_storm.c2': 'short_fuse' }, 'raking_shot', { role: 'ranged', maxHit: 1000, ammo: 'bronze_arrows' }, 7), ev = x.cast();
    const n = (e, m) => e.filter((q) => q.type === 'dmg' && q.t === m.id).length;
    if (x.mons.map((m) => n(ev, m)).join() !== '2,2,0' || ev.find((e) => e.type === 'cast').how !== 'fuse') return 'the blows on each: ' + x.mons.map((m) => n(ev, m));
    x.run(8000); if (n(x.cast(), x.mons[0]) !== 1) return 'the fuses are lit inside their 12 seconds';
    x.run(4000); return n(x.cast(), x.mons[0]) === 2 ? null : 'they are never lit again';
  },
  dash: async (M) => {
    const x = await built(M, [{ x: 13, y: 3 }, { x: 14, y: 5 }, { x: 15, y: 3 }, { x: 13, y: 4 }, { x: 16, y: 3 }], 'sword', { crosswind: 8 }, { 'crosswind.c1': 'wide_stance', 'crosswind.c2': 'through_the_ranks' }, 'cross_cut', { role: 'melee_dps', maxHit: 1000 }, 1), was = at(x.h), ev = x.cast();
    const n = x.mons.map((m) => ev.filter((q) => q.type === 'dmg' && q.t === m.id).length);
    if (n.join() !== '2,2,2,0,0') return 'the blows on each: ' + n;
    if (at(x.h) !== was || ev.find((e) => e.type === 'cast').how !== 'dash') return 'the hero left its tile, or the cast does not say it runs';
    if (x.h.cds.cross_cut !== x.sc.atMs + 8000 || x.h.cds['~r:dash'] !== x.sc.atMs + 16000) return 'its clocks are ' + JSON.stringify(x.h.cds);
    x.run(8000); const plainly = x.cast(); if (plainly.find((e) => e.type === 'cast').how || plainly.filter((e) => e.type === 'dmg').some((e) => e.t === x.mons[2].id)) return 'eight seconds later it runs again';
    x.run(8000); return x.cast().find((e) => e.type === 'cast').how === 'dash' ? null : 'it never runs again';
  },
  pages: async (M) => {
    const { turnPages } = await of(M, BM), field = [{ x: 14, y: 3 }, { x: 16, y: 3 }, { x: 15, y: 4 }, { x: 19, y: 3 }];
    const x = await built(M, field, 'grimoire', { spreading_ink: 8 }, { 'spreading_ink.c1': 'heavy_ink', 'spreading_ink.c2': 'loose_binding' }, 'slow_rot', { role: 'mage', maxHit: 1000 }, 7), rot = M.status.statusRow('slow_rot');
    const curse = (m, by = x.h.id) => M.status.applyStatus(x.inst, m, rot, { u: by, maxHit: 1000, runeTier: 1 }, x.sc), stack = (m) => (m.statuses || []).find((s) => s.s === 'slow_rot' && s.left > 0);
    const fall = (m) => { const n = x.sc.events.length; m.hp = 1; M.damage.landHit(x.inst, x.sc, x.h, m, 500, null, { id: 'basic' }); return x.sc.events.slice(n); };
    curse(x.mons[0]); const ev = fall(x.mons[0]);
    if (x.mons[0].alive || !stack(x.mons[2]) || stack(x.mons[1]) || stack(x.mons[3])) return 'the curse is on ' + x.mons.map((m) => !!stack(m)) + ', want the nearest alone';
    if (stack(x.mons[2]).pw !== 1250) return 'it lands at ' + stack(x.mons[2]).pw + ', want a quarter stronger';
    if (!ev.some((e) => e.type === 'status_on' && e.t === x.mons[2].id && e.from === x.mons[0].id)) return 'nothing says where the pages came from';
    fall(x.mons[2]); if (stack(x.mons[1])) return 'they move again inside 6 seconds';
    x.sc.atMs += 6000; curse(x.mons[1], 99); turnPages(x.inst, x.sc, x.mons[1]);
    return stack(x.mons[3]) || x.h.cds['~r:pages'] > x.sc.atMs ? 'another hero\'s curse moved, or spent the clock' : null;
  },
  'gives-back': async (M) => {
    const x = facing(M, [{ x: 13, y: 3 }, { x: 14, y: 3 }, { x: 16, y: 3 }], { role: 'tank', hp: 5000, maxHp: 5000, maxHit: 2000 }, 1), row = M.AD.ABILITIES.give_it_back, hs = x.inst.heroes[1].hs;
    x.inst.ground = { ...x.inst.ground, tower: false };   // (off the scale, so the hero's own blow is its 2000)
    const hit = (n) => M.damage.landHit(x.inst, x.sc, x.mons[0], x.h, n, null, null);
    M.abilities.fire(x.inst, x.h, { row, target: x.h, lines: [] }, x.sc);
    if (x.mons.some((m) => lost(m))) return 'the cast itself struck';
    for (let i = 0; i < 3; i++) { x.run(500); hit(100); }
    x.run(3000); if (x.mons.some((m) => lost(m))) return 'it went out before five seconds';
    const n = x.sc.events.length; x.run(1500);
    const out = x.sc.events.slice(n).filter((e) => e.type === 'dmg' && e.ability === 'give_it_back'), want = 4 * 100;   // (the cast's own, and three blows)
    if (out.length !== 2 || Math.abs(out[0].amount - want) > 2 || lost(x.mons[2])) return 'three blows gave ' + JSON.stringify(out.map((e) => [e.t, e.amount])) + ', ' + lost(x.mons[2]) + ' past its reach';
    if (Math.floor(((hs.tally && hs.tally.imb) || {}).give_it_back / 1000) !== out[0].amount + out[1].amount) return 'the report counts ' + JSON.stringify(hs.tally && hs.tally.imb);
    const was = lost(x.mons[0]); hit(400); x.run(6000);
    return lost(x.mons[0]) === was ? null : 'a blow after it was given back too';
  },
  'topples': async (M) => {
    const falls = async (kind, cast) => {
      const x = facing(M, [{ x: 13, y: 3, kind }], { role: 'melee_dps' }, 1), hs = x.inst.heroes[1].hs;
      if (cast) x.mons[0].cast = { s: 'crush', left: 1500, ...cast };
      M.abilities.fire(x.inst, x.h, { row: M.AD.ABILITIES.topple, target: x.mons[0], lines: [] }, x.sc);
      const down = holds(x.mons[0], 'stunned'), n = ((hs.tally && hs.tally.imb) || {}).topple || 0, on = !!x.mons[0].cast;
      x.run(2300); const still = holds(x.mons[0], 'stunned'); x.run(400);
      return [lost(x.mons[0]) > 0, down, still, holds(x.mons[0], 'stunned'), n / 1000, on].map(Number).join('');
    };
    for (const [kind, cast, want] of [['brute', null, '111000'], ['warder', null, '111000'], ['swarm', {}, '111010'], ['boss', null, '100000'], ['swarm', { counter: 'shield_bash' }, '111001']]) {
      const got = await falls(kind, cast); if (got !== want) return kind + ' ' + JSON.stringify(cast) + ' struck, down, still down, down after, counted, winding: ' + got + ', want ' + want;
    }
    return null;
  },
  'together': async (M) => {
    const x = facing(M, [{ x: 16, y: 3 }], { role: 'ranger' }, 6), row = M.AD.ABILITIES.all_together, bow = x.inst.heroes[1];
    const mate = (id, px, range) => { const u = hero(M, id, px, 4, { hp: 100, maxHp: 100, mana: 100, maxMana: 100, maxHit: 100, swingLeftMs: 700 }); x.w.units.push(u); x.inst.heroes[id] = { hs: supplySession(M), actionSet: 'hunt', range, slots: [] }; return u; };
    const cast = () => { const n = x.sc.events.length; x.h.mana = 100; M.abilities.fire(x.inst, x.h, { row, target: x.mons[0], lines: [] }, x.sc); return x.sc.events.slice(n).filter((e) => e.type === 'dmg').map((e) => e.u).join(); };
    const alone = cast(); if (alone !== '1') return 'alone it struck as ' + alone;
    const near = mate(2, 15, 1), far = mate(3, 12, 1); mate(4, 11, 6);
    const who = cast(); if (who !== '1,2,4') return 'the blows came from ' + who;
    if (near.swingLeftMs !== 700 || near.mana !== 100 || far.swingLeftMs !== 700) return 'a mate paid for its blow';
    const said = x.sc.events.filter((e) => e.type === 'dmg' && e.u !== 1).reduce((n, e) => n + e.amount, 0);
    return Math.floor((bow.hs.tally.imb.all_together || 0) / 1000) === said ? null : 'the report counts ' + bow.hs.tally.imb.all_together + ' of ' + said;
  },
  'tree-slot': async (M) => {
    for (const id of ['give_it_back', 'all_together', 'topple']) {
      const row = M.AD.ABILITIES[id];
      const at = (n) => M.AD.learnedMove(id, { [row.tree]: n });
      if (at(7) !== row.pair || at(8) !== id || M.AD.learnedMove(id, null) !== row.pair) return id + ' plays ' + at(7) + ' at step 7, ' + at(8) + ' at 8';
      if (!M.AD.rivalsOf(id).includes(row.pair) || !M.AD.rivalsOf(row.pair).includes(id)) return id + ' and ' + row.pair + ' do not block each other';
    }
    return null;
  },
  'take-turns': async (M) => {
    const x = await slide(M, [{ x: 16, y: 3 }], 'hammerfall'), mate = hero(M, 2, 11, 3, { ...BIG, role: 'mage' });
    x.w.units.push(mate);
    const { waitsTurn } = await of(M, BM), ice = M.AD.ABILITIES.hoarfrost, fire = M.AD.ABILITIES.fireball, now = () => x.sc.atMs;
    if (waitsTurn(x.inst, x.h, x.row, now())) return 'a leap waits with nobody before it';
    x.cast(0);
    if (waitsTurn(x.inst, mate, fire, now())) return 'an ordinary Fireball waits for a leap';
    mate.signature = 'bellowsmouth_wand';
    if (!waitsTurn(x.inst, mate, fire, now())) return 'a lift does not wait for the leap';
    if (waitsTurn(x.inst, mate, ice, now()) || waitsTurn(x.inst, x.h, x.row, now())) return 'another spell, or the leaper itself, waits';
    x.run(1100); if (!waitsTurn(x.inst, mate, fire, now())) return 'it goes before 1.2 seconds are up';
    x.run(100); if (waitsTurn(x.inst, mate, fire, now())) return 'it still waits after them';
    /* and the bar itself holds the leap: the hero's own slot, a mate's lift just made */
    const y = await slide(M, [{ x: 13, y: 3 }], 'hammerfall'), other = hero(M, 2, 11, 3, { ...BIG, role: 'mage', cds: { '~big': y.sc.atMs + 1200 } });
    y.w.units.push(other); y.h.mana = y.h.maxMana;
    y.w.phase = 'fight'; y.h.target = y.mons[0].id;
    y.inst.heroes[1].slots = M.conditions.heroSlots([{ action: { type: 'ability', id: 'anvil_drop', own: ['chalked_earth_rune'] }, conditions: M.AD.suggestedTrigger(M.AD.ABILITIES.anvil_drop), join: 'and' }], null);
    const picks = () => { const p = M.abilities.firstUsable(y.inst, y.h, y.sc); return p ? p.row.id : null; };
    if (picks() !== null) return 'the bar casts ' + picks() + ' over a mate still in its move';
    other.cds = {}; return picks() === 'anvil_drop' ? null : 'with nobody before it the bar casts ' + picks();
  },
  'no-endless-stun': async (M) => {
    const x = await wand(M, [{ x: 17, y: 4 }, { x: 17, y: 4 + 1 }]), m = x.mons[0]; let held = 0, first = 0;
    /* a Fireball every half second: four mages and more, taking turns */
    for (let t = 0; t < 20000; t += 100) { if (t % 500 === 0) { x.h.cds = {}; x.cast('fireball'); } x.run(100); if (holds(m, 'stunned')) held += 100; else if (!first) first = t; }
    if (held > 6000 || held < 3600) return 'in 20 s under a Fireball every half second it is Stunned ' + held + ' ms, want about a quarter';
    const boss = await wand(M, [{ x: 17, y: 4, kind: 'boss' }]); boss.cast('fireball');
    if ((boss.mons[0].statuses || []).some((st) => st.s === 'stunned')) return 'a boss is Stunned';
    const h = await wand(M, [{ x: 13, y: 3 }]); h.cast('fireball'); h.run(1400);
    M.abilities.fire(h.inst, h.h, { row: M.AD.ABILITIES.far_hook, target: h.mons[0], lines: [] }, h.sc);
    return holds(h.mons[0], 'stunned') ? null : 'Far Hook no longer Stuns right after a lift';
  },
  'both-paths': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), ground = 'muster_barrows', own = (id) => ({ action: { type: 'ability', id }, conditions: M.AD.suggestedTrigger(M.AD.ABILITIES[id]), join: 'and' });
    const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const moves = { 1: [own('anvil_drop')], 2: [own('fireball')] };
    const go = (windowMs, seen) => P.run(ground, 62, ['tank', 'melee_dps', 'mage', 'healer'], { spanMs: 600000, windowMs, secret: '-4611686018427387904',
      bag: () => Object.fromEntries(['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => ['chalked_' + r + '_rune', { loaded: 900 }])),
      equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(i === 1 ? { weapon: 'steel_warhammer', shield: null } : {}) }),
      learned: (role, i) => (i === 1 ? { weapons: { club: { steps: { landslide: 8 }, picks: { 'landslide.c2': 'hammerfall' } } }, hearth: {} } : null), signature: (role, i) => (i === 2 ? 'bellowsmouth_wand' : null),
      bar: (role, i) => [...P.refBar(ground), ...(moves[i] || [])], onWindow: (out) => { for (const e of out.events || []) seen.push(e); } });
    const shut = [], seen = [], closed = go(600000, shut), viewed = go(100000, seen), sig = (r) => canon({ t: r.totals, x: r.heroXp, m: r.members });
    if (sig(closed) !== sig(viewed)) return 'settled in 10-minute and 100-second windows it played two hunts';
    if (canon(shut) !== canon(seen)) return 'the closed and the viewed windows told two stories (' + shut.length + ' and ' + seen.length + ' events)';
    const n = (k) => shut.filter((e) => e.type === 'cast' && e[k]).length;
    return n('leap') && n('gather') && shut.some((e) => e.type === 'status_on' && e.status === 'pulled') ? null : 'ten minutes held ' + n('leap') + ' leaps and ' + n('gather') + ' gathers';
  },
  'saved-halfway': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href), R = await of(M, 'src/data/roads.js');
    const { SIGNATURES } = await of(M, 'src/data/signatures.js'), P = await loadPlay(M.root), ground = 'muster_barrows', SPAN = 300000;
    /* seat: weapon, Road, its choices, the ability it rides, how its cast says so, its clock */
    const seats = {
      sword: ['melee_dps', 'mithril_sword', 'sword', 'crosswind', 'through_the_ranks', 'cross_cut', 'how', 'dash', R.DASH.clockMs],
      axes: ['melee_dps', 'mithril_hatchets', 'dual_axe', 'thresher', 'let_fly', 'harrow', 'how', 'loop', R.LOOP.clockMs],
      crossbow: ['ranger', 'maple_crossbow', 'crossbow', 'firing_line', 'bowled_over', 'skewer', 'how', 'fling', R.FLING.clockMs],
      bow: ['ranger', null, 'ranged', 'arrow_storm', 'short_fuse', 'raking_shot', 'how', 'fuse', R.FUSE.clockMs],
      wand: ['mage', null, null, null, null, 'fireball', 'gather', true, SIGNATURES.bellowsmouth_wand.gathers.clockMs],
      staff: ['healer', null, 'restoration', 'hearthkeeper', 'breaking_wave', 'circle_of_renewal', 'wave', true, R.WAVE.clockMs],
    };
    for (const names of [['sword', 'axes', 'crossbow'], ['bow', 'wand', 'staff']]) {
      const at = (i) => seats[names[i - 1]], play = (windowMs) => {
        const ev = [];
        P.run(ground, 62, ['tank', ...names.map((n) => seats[n][0])], { spanMs: SPAN, windowMs, secret: '-4611686018427387904',
          bag: () => Object.fromEntries([...['fire', 'ice', 'water', 'rupture', 'earth', 'poison'].map((r) => 'chalked_' + r + '_rune'), 'bronze_bolts', 'bronze_arrows'].map((id) => [id, { loaded: 900 }])),
          equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(i && at(i)[1] ? { weapon: at(i)[1], ...(role === 'ranger' ? { ammo: 'bronze_bolts' } : { shield: null }) } : {}) }),
          learned: (role, i) => (i && at(i)[2] ? { weapons: { [at(i)[2]]: { steps: { [at(i)[3]]: 8 }, picks: { [at(i)[3] + '.c2']: at(i)[4] } } }, hearth: {} } : null), signature: (role, i) => (i && names[i - 1] === 'wand' ? 'bellowsmouth_wand' : null),
          bar: (role, i) => [...P.refBar(ground), ...(i ? [{ action: { type: 'ability', id: at(i)[5] }, conditions: [], join: 'and' }] : [])], onWindow: (out) => { ev.push(...(out.events || [])); } });
        return ev;
      };
      /* one settle, and one that stores the world and reads it back every seven seconds: inside every clock here */
      const whole = play(SPAN), cut = play(7000);
      for (const n of names) {
        const [, , , , , id, key, is, clockMs] = seats[n], lifted = (ev, c) => ev.some((e) => e.type === 'status_on' && e.status === 'steady' && e.atMs === c.atMs);
        /* (a Fireball that lifts nobody starts no clock: lift-clock) */
        const times = (ev) => ev.filter((e) => e.type === 'cast' && e.ability === id && (is === true ? e[key] : e[key] === is) && (n !== 'wand' || lifted(ev, e))).map((e) => e.atMs), a = times(whole), b = times(cut);
        if (b.length < 2) return n + ': its move came ' + b.length + ' times in five minutes';
        if (b.some((t, i) => i && t - b[i - 1] < clockMs)) return n + ': read back halfway, its move came again inside its ' + clockMs / 1000 + ' seconds';
        if (a.join() !== b.join()) return n + ': saved every seven seconds it moved at ' + b + ', in one settle at ' + a;
      }
    }
    return null;
  },
};

const BM = 'src/core/hunt/big-moves.js';
const mutants = [
  { name: 'the leap never lands beside its target', case: 'leap-lands', edits: [[BM, '  setDown(inst, u, best.x, best.y);\n', '']] },
  { name: 'the landing deals the whole hit to all', case: 'leap-lands', edits: [['src/core/hunt/abilities.js', '* row.leap.sharePm) / 1000)', '* 1000) / 1000)']] },
  { name: 'the Stun runs out in the air', case: 'leap-lands', edits: [[BM, '    stretchStatus(m, id, u.id, landMs);\n', '']] },
  { name: 'the thrown shield knocks nobody down', case: 'shield-throw', edits: [['src/core/hunt/abilities.js', 'if (row.stunMs && movable(inst, t))', 'if (false)']] },
  { name: 'the thrown shield knocks a boss down', case: 'shield-throw', edits: [['src/core/hunt/abilities.js', 'if (row.stunMs && movable(inst, t))', 'if (row.stunMs)']] },
  { name: 'the first hero who turned an enemy keeps it', case: 'shield-throw', edits: [['src/core/hunt/abilities.js', "    if (Array.isArray(m.statuses)) m.statuses = m.statuses.filter((st) => st.s !== 'kept');\n", '']] },
  { name: 'what a throw turned breaks off halfway', case: 'kept-stays', edits: [['src/core/hunt/monster-roles.js', '  if (keptOn(m)) return null;\n', '']] },
  { name: 'the leap peels nobody', case: 'leap-peels', edits: [['src/core/hunt/abilities.js', 'if (t.alive === true && looseOnAlly(inst, u, t)) { const ms', 'if (false) { const ms']] },
  { name: 'the Stun eats the hold', case: 'leap-peels', edits: [['src/core/hunt/abilities.js', 'row.leap.turnsMs + stunLeft(t)', 'row.leap.turnsMs']] },
  { name: 'the leap takes one off the tank', case: 'leap-peels', edits: [['src/core/hunt/abilities.js', 'if (t.alive === true && looseOnAlly(inst, u, t)) { const ms', 'if (t.alive === true) { const ms'], ['src/core/hunt/targeting.js', 'isAlly(u, on) && !isTank(on)', 'isAlly(u, on)']] },
  { name: 'a hero with Chase off leaps', case: 'leap-stays', edits: [[BM, 'u.chase === true && !(lead', '!(lead']] },
  { name: 'it leaps ahead of the pull', case: 'leap-stays', edits: [[BM, 'lead.path.length > 0);', 'false);']] },
  { name: 'the wand takes a boss or a Brute', case: 'gather-pulls', edits: [[BM, ' && movable(inst, m) && los', ' && los']] },
  { name: 'the wand lifts a boss or a Brute', case: 'gather-pulls', edits: [[BM, 'covers(s, m.x, m.y) && movable(inst, m)', 'covers(s, m.x, m.y)']] },
  { name: 'four heroes hold a monster forever', case: 'no-endless-stun', edits: [[BM, "(st.s === 'steady' || st.s === 'stunned')", 'false']] },
  { name: 'the fire lifts nobody', case: 'gather-pulls', edits: [[BM, '  for (const m of engaged(inst, u)) if (covers(s, m.x, m.y) && movable(inst, m) && stunFrom(inst, sc, u, m, holdMs)) took = true;\n', '']] },
  { name: 'the wand lifts on every Fireball', case: 'lift-clock', edits: [[BM, "clock(u, '~r:' + u.signature, sc.atMs + clockMs); ", '']] },
  { name: 'a boss alone starts the clock', case: 'lift-clock', edits: [[BM, '  if (took) { clock', '  { clock']] },
  { name: 'the axes never come back', case: 'axes-out-and-back', edits: [['src/core/hunt/abilities.js', 'if (m.alive === true) { strike(m, loop.sharePm); if', 'if (m.alive === true) { if']] },
  { name: 'the way back hits as hard', case: 'axes-out-and-back', edits: [['src/core/hunt/abilities.js', 'strike(m, loop.sharePm)', 'strike(m)']] },
  { name: 'the bar counts the plain swing', case: 'axes-out-and-back', edits: [['src/core/hunt/conditions.js', 'base && shapeNow(cx.u, rowFor(cx.u, base.id), cx.atMs)', 'base']] },
  { name: 'the throw takes over Harrow\'s cooldown', case: 'axes-out-and-back', edits: [['src/data/roads.js', 'r: 3, clockMs: 26000', 'r: 3, cdMs: 26000']] },
  { name: 'the run takes over Cross Cut\'s cooldown', case: 'dash', edits: [['src/data/roads.js', 'r: 3, clockMs: 16000', 'r: 3, cdMs: 16000']] },
  { name: 'the Volley keeps the plain cooldown', case: 'torn-back', edits: [['src/core/hunt/talent-rows.js', 'mod.loop.cdMs ? { cdMs: mod.loop.cdMs } : {}', '{}']] },
  { name: 'the javelins stay out', case: 'torn-back', edits: [['src/core/hunt/abilities.js', 'if (m.alive === true) { strike(m, loop.sharePm); if', 'if (m.alive === true) { if']] },
  { name: 'the Volley throws round the hero', case: 'torn-back', edits: [['src/core/hunt/talent-rows.js', '!(loop.r || loop.near) || ', '']] },
  { name: 'the launch stays in the bolt\'s line', case: 'launched', edits: [['src/core/hunt/talent-rows.js', "loop.near ? { target: 'area'", "false ? { target: 'area'"]] },
  { name: 'the bar never casts the burst', case: 'launched', edits: [['src/core/hunt/abilities.js', 'const row = shapeNow(hero, own, sc.atMs);', 'const row = own;']] },
  { name: 'every Skewer launches', case: 'launched', edits: [[BM, "clock(u, '~r:' + row.loop.how, atMs + row.loop.clockMs)", '0']] },
  { name: 'the launch takes over the Skewer\'s cooldown', case: 'launched', edits: [['src/data/roads.js', 'restPm: 250, clockMs: 30000', 'restPm: 250, cdMs: 30000']] },
  { name: 'the burst hits everyone in full', case: 'launched', edits: [['src/core/hunt/abilities.js', 'loop && loop.restPm && m !== t ? loop.restPm : undefined', 'undefined']] },
  { name: 'a launch Stuns nobody', case: 'launched', edits: [['src/core/hunt/abilities.js', "loop.how === 'fling' && ", 'false && ']] },
  { name: 'a launch throws a Brute', case: 'launched', edits: [['src/core/hunt/abilities.js', "loop.how === 'fling' && movable(inst, m)", "loop.how === 'fling'"]] },
  { name: 'the fuses burn on the Skewer\'s clock', case: 'fuses', edits: [['src/data/roads.js', "of: 'raking_shot', clockMs: 12000", "of: 'raking_shot', clockMs: 15000"]] },
  { name: 'the run stays beside the hero', case: 'dash', edits: [['src/core/hunt/talent-rows.js', "{ target: 'ring', r: loop.r }", '{}']] },
  { name: 'a save forgets the big moves\' clocks', case: 'saved-halfway', also: ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'],
    edits: [['src/core/hunt/world-state.js', "FIELDS[part].map(([name]) => obj[name]);", "FIELDS[part].map(([name]) => (name === 'cds' && obj.cds ? Object.fromEntries(Object.entries(obj.cds).filter(([k]) => k[0] !== '~')) : obj[name]));"]] },
  { name: 'the pages turn on every death', case: 'pages', edits: [[BM, 'clock(u, PAGES_KEY, sc.atMs + PAGES.clockMs);', '']] },
  { name: 'the pages carry anybody\'s curses', case: 'pages', edits: [[BM, 's.src === u.id && s.left > 0', 's.left > 0']] },
  { name: 'a curse dies with its foe', case: 'pages', edits: [['src/core/hunt/damage.js', ' turnPages(inst, sc, target);', '']] },
  { name: 'every Circle is a wave', case: 'wave', edits: [[BM, 'clock(u, WAVE_KEY, sc.atMs + row.wave.clockMs); ', '']] },
  { name: 'a wave waits for nobody', case: 'wave', edits: [[BM, ' || mateMoves(inst, u, atMs)) return [];', ') return [];']] },
  { name: 'the wave throws a Brute', case: 'wave', edits: [[BM, 'if (movable(inst, m)) stunFrom(inst, sc, u, m, row.wave.ms);', 'stunFrom(inst, sc, u, m, row.wave.ms);']] },
  { name: 'the wave runs on past its edge', case: 'wave', edits: [[BM, 'dist2(o, u) <= row.wave.r * row.wave.r && ', '']] },
  { name: 'Give It Back holds nothing', case: 'gives-back', edits: [['src/core/hunt/status.js', '    if (held.length) release(inst, sc, unit, held);\n', '']] },
  { name: 'Give It Back is not counted', case: 'gives-back', edits: [['src/core/hunt/status.js', "noteMove(inst, u, 'give_it_back', ", '((v) => v)(']] },
  { name: 'Topple only throws what may be moved', case: 'topples', edits: [['src/core/hunt/abilities.js', 'if (row.topplesMs) stunFrom', 'if (row.topplesMs && movable(inst, t)) stunFrom']] },
  { name: 'a wind-up Topple ends is not counted', case: 'topples', edits: [['src/core/hunt/abilities.js', '      if (row.topplesMs) noteMove(inst, u, row.id, ended);\n', '']] },
  { name: 'All Together calls nobody', case: 'together', edits: [['src/core/hunt/abilities.js', 'if (row.calls) for', 'if (false) for']] },
  { name: 'All Together reaches across the room', case: 'together', edits: [['src/core/hunt/abilities.js', 't.alive === true && inReach(inst, o, g.range, t)', 't.alive === true']] },
  { name: 'a leap waits for nobody', case: 'take-turns', edits: [['src/core/hunt/abilities.js', '    if (!react && waitsTurn(', '    if (false && waitsTurn(']] },
  { name: 'a leap holds nobody', case: 'take-turns', edits: [['src/core/hunt/abilities.js', '        tookTurn(u, sc.atMs);\n', '']] },
  { name: 'the lift ends before the blast', case: 'gather-pulls', edits: [['src/data/signatures.js', 'holdMs: 200', 'holdMs: 0']] },
  { name: 'the wand takes the whole field', case: 'gather-pulls', edits: [[BM, 'dist2(m, c) <= r * r && ', '']] },
  { name: 'gathered monsters pile on one tile', case: 'gather-pulls', edits: [[BM, '(mon.get(k) && mon.get(k) !== m) || ', '']] },
  { name: 'every spell gathers', case: 'gather-pulls', edits: [[BM, 's && isMove(row.id, s.of) && ', 's && ']] },
  { name: 'the blast lands before the pull', case: 'gather-pulls', edits: [['src/core/hunt/abilities.js', '      if (pulls) gather(inst, u, s, pulls, sc);\n', '']] },
];

/* the sword used alone is archived: its cases play on a copy with it open (fixtures/h4.js) */
for (const k of ['dash', 'saved-halfway']) cases[k] = archived(cases[k]);

await suiteH4('hunt-core/big-moves', cases, mutants);
