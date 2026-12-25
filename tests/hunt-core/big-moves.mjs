// tests/hunt-core/big-moves.mjs — THE HAMMER'S LEAP AND THE BELLOWSMOUTH WAND IN THE FIGHT (src/core/hunt/big-moves.js). Run by run-all.mjs.
//
//   leap-lands       Hammerfall (src/data/roads.js LEAP): Anvil Drop takes a target six tiles off, the hero lands beside it, the target takes the whole
//                    hit, the rest within two tiles a quarter, all of them Stunned from the landing; a boss is hit, never Stunned
//   leap-stays       with Chase off, or the leader still walking its pull in, it takes only what the weapon reaches; beside its target nothing moves;
//                    without the Talent Anvil Drop is as it was
//   gather-pulls     the wand (src/data/signatures.js `gathers`): the monsters within four tiles are inside the Fireball when it lands, each on its own tile;
//                    never a boss, a Brute, a Warder, one past its reach; no other spell and no other hero gathers. Every one inside is Stunned until
//                    the blast lands on screen, the bunched pack with nobody left to pull too, and no longer than that
//   lift-clock       the wand lifts once in 15 seconds, the Fireballs between are ordinary ones; one that lifts nobody (a boss alone) starts no clock
//   axes-out-and-back Let Fly (LOOP): Harrow, or the Windrow in its place, strikes everything in sight within three tiles, then what still stands again at
//                    half; never through a wall, never a fourth tile, and the bar's own count of enemies reads the same three tiles
//   take-turns       a leap or a ready lift waits 1.2 seconds after a party mate's; an ordinary Fireball and a mate's ordinary cast hold nobody
//   no-endless-stun  however many heroes take turns, a monster is Stunned by lifts and leaps about a quarter of the time; Far Hook's Stun always lands
//   both-paths       the real settle in 10-minute windows (the browser closed) and in 100-second windows (viewed) plays one hunt with both, and both happen
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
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
  const x = oneHero(M, { maxHit: 100, ...over }, { range, hs: supplySession(M, { bag: { chalked_fire_rune: { loaded: 50 }, chalked_earth_rune: { loaded: 50 } } }) }, mons.map((m) => ({ ...BIG, kind: 'swarm', ...m })));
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
    if (ms !== 15000) return 'the clock is ' + ms;
    const x = await wand(M, [{ x: 17, y: 4 }, { x: 17, y: 5 }]);
    const lifts = () => { const n = x.sc.events.length; x.cast('fireball'); const ev = x.sc.events.slice(n); return [!!ev.find((e) => e.type === 'cast').gather, ev.some((e) => e.type === 'status_on' && e.status === 'stunned')].join(); };
    if (lifts() !== 'true,true') return 'the first Fireball lifts nobody';
    x.run(8000); const was = lost(x.mons[0]); if (lifts() !== 'false,false') return 'eight seconds later it lifts again';
    if (!(lost(x.mons[0]) > was)) return 'the ordinary Fireball between hits nothing';
    x.run(6900); if (lifts() !== 'false,false') return 'it lifts before its clock ends';
    x.run(100); if (lifts() !== 'true,true') return 'its clock ended and it lifts nobody';
    const b = await wand(M, [{ x: 17, y: 4, kind: 'boss' }]); b.cast('fireball');
    return Object.keys(b.h.cds).some((k) => k === '~r:bellowsmouth_wand' || k === '~big') ? 'a Fireball that lifts nobody started the clock' : null;
  },
  'axes-out-and-back': async (M) => {
    const { LOOP } = await of(M, 'src/data/roads.js'), RR = await of(M, 'src/core/hunt/road-rows.js'), R = await of(M, 'src/core/roads.js'), TR = await of(M, 'src/core/hunt/talent-rows.js');
    const axes = (mons, pick, id = 'harrow') => {
      const x = facing(M, mons, { role: 'melee_dps', maxHit: 1000 }, 1), b = R.cleanBuild({ weapon: 'dual_axe', steps: { thresher: 8 }, picks: { 'thresher.c1': 'wide_swing', 'thresher.c2': pick } });
      RR.syncRoads(x.h, RR.partyRoads([R.grantsOf(b)])[0], x.h.maxHp); x.row = TR.rowFor(x.h, id); x.h.target = x.mons[0].id; x.h.mana = x.h.maxMana;
      x.cast = () => M.abilities.fire(x.inst, x.h, { row: x.row, target: x.mons[0], lines: [] }, x.sc);
      return x;
    };
    const round = [{ x: 13, y: 3 }, { x: 15, y: 4 }, { x: 14, y: 5 }, { x: 16, y: 3 }];
    const x = axes(round, 'let_fly'), n = x.sc.events.length; x.cast();
    const ev = x.sc.events.slice(n), hits = (m) => ev.filter((e) => e.type === 'dmg' && e.t === m.id).map((e) => e.amount), cast = ev.find((e) => e.type === 'cast');
    if (x.mons.map((m) => hits(m).length).join() !== '2,2,2,0') return 'the blows on each: ' + x.mons.map((m) => hits(m).length).join() + ', want two within three tiles';
    for (const m of x.mons.slice(0, 3)) { const [out, back] = hits(m); if (Math.abs(back - out / 2) > 1) return 'out ' + out + ' and back ' + back + ', want half'; }
    if (!cast || cast.loop !== LOOP.ms) return 'the cast does not say it throws';
    if (x.h.cds.harrow !== x.sc.atMs + 12000 || !(x.h.cds['~big'] > x.sc.atMs)) return 'its cooldown is ' + (x.h.cds.harrow - x.sc.atMs) + ', and it takes a turn: ' + x.h.cds['~big'];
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
};

const BM = 'src/core/hunt/big-moves.js';
const mutants = [
  { name: 'the leap never lands beside its target', case: 'leap-lands', edits: [[BM, '  setDown(inst, u, best.x, best.y);\n', '']] },
  { name: 'the landing deals the whole hit to all', case: 'leap-lands', edits: [['src/core/hunt/abilities.js', '* row.leap.sharePm) / 1000)', '* 1000) / 1000)']] },
  { name: 'the Stun runs out in the air', case: 'leap-lands', edits: [[BM, '    stretchStatus(m, id, u.id, landMs);\n', '']] },
  { name: 'a hero with Chase off leaps', case: 'leap-stays', edits: [[BM, 'u.chase === true && !(lead', '!(lead']] },
  { name: 'it leaps ahead of the pull', case: 'leap-stays', edits: [[BM, 'lead.path.length > 0);', 'false);']] },
  { name: 'the wand takes a boss or a Brute', case: 'gather-pulls', edits: [[BM, ' && movable(inst, m) && los', ' && los']] },
  { name: 'the wand lifts a boss or a Brute', case: 'gather-pulls', edits: [[BM, 'covers(s, m.x, m.y) && movable(inst, m)', 'covers(s, m.x, m.y)']] },
  { name: 'four heroes hold a monster forever', case: 'no-endless-stun', edits: [[BM, "(st.s === 'steady' || st.s === 'stunned')", 'false']] },
  { name: 'the fire lifts nobody', case: 'gather-pulls', edits: [[BM, '  for (const m of engaged(inst, u)) if (covers(s, m.x, m.y) && movable(inst, m) && stunFrom(inst, sc, u, m, holdMs)) took = true;\n', '']] },
  { name: 'the wand lifts on every Fireball', case: 'lift-clock', edits: [[BM, "clock(u, '~r:' + u.signature, sc.atMs + clockMs); ", '']] },
  { name: 'a boss alone starts the clock', case: 'lift-clock', edits: [[BM, '  if (took) { clock', '  { clock']] },
  { name: 'the axes never come back', case: 'axes-out-and-back', edits: [['src/core/hunt/abilities.js', 'if (m.alive === true) strike(m, row.loop.sharePm);', ';']] },
  { name: 'the way back hits as hard', case: 'axes-out-and-back', edits: [['src/core/hunt/abilities.js', 'strike(m, row.loop.sharePm)', 'strike(m)']] },
  { name: 'the bar counts the plain swing', case: 'axes-out-and-back', edits: [['src/core/hunt/conditions.js', 'base && rowFor(cx.u, base.id)', 'base']] },
  { name: 'the throw keeps the plain cooldown', case: 'axes-out-and-back', edits: [['src/core/hunt/talent-rows.js', ", cdMs: mod.loop.cdMs });", ' });']] },
  { name: 'a leap waits for nobody', case: 'take-turns', edits: [['src/core/hunt/abilities.js', '    if (!react && waitsTurn(', '    if (false && waitsTurn(']] },
  { name: 'a leap holds nobody', case: 'take-turns', edits: [['src/core/hunt/abilities.js', '        tookTurn(u, sc.atMs);\n', '']] },
  { name: 'the lift ends before the blast', case: 'gather-pulls', edits: [['src/data/signatures.js', 'holdMs: 200', 'holdMs: 0']] },
  { name: 'the wand takes the whole field', case: 'gather-pulls', edits: [[BM, 'dist2(m, c) <= r * r && ', '']] },
  { name: 'gathered monsters pile on one tile', case: 'gather-pulls', edits: [[BM, '(mon.get(k) && mon.get(k) !== m) || ', '']] },
  { name: 'every spell gathers', case: 'gather-pulls', edits: [[BM, 's && isMove(row.id, s.of) && ', 's && ']] },
  { name: 'the blast lands before the pull', case: 'gather-pulls', edits: [['src/core/hunt/abilities.js', '      if (pulls) gather(inst, u, s, pulls, sc);\n', '']] },
];

await suiteH4('hunt-core/big-moves', cases, mutants);
