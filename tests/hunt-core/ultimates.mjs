// tests/hunt-core/ultimates.mjs — THE NEXT FIVE ULTIMATE ABILITIES IN THE FIGHT (src/core/hunt/ultimates.js; Tyler, 2026-12-27). Run by run-all.mjs.
//
//   living-flame     a fire ability of a hero with Living Flame sets what it hits alight; what falls burning sets the nearest three within two tiles alight, not through
//                    a fourth tile; fire that has moved on three times goes no farther; a hero without it lights nobody
//   behind-me        half of each monster's blow at the covered hero lands on the tank, the report counts it, and what was loose on that hero turns on the tank; nobody
//                    changes tile; it takes the most hurt other hero under 70% Health, never the tank itself, nobody when all are well; a dead tank covers nobody
//   snow-blind       a monster that shoots and stands in White Out can't from where it is, and can again after it; a boss always can
//   nothing-wasted   healing past full Health is kept, up to two full bars, only by a hero with it on the bar; it waits for 40% of one; it spends all of it at once
//   bled-dry         every Bleed of the hero's own on what it reaches ends and lands what it had left, 70% more; another hero's Bleed stays; it waits for two that bleed
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { suiteH4, oneHero, supplySession } from './fixtures/h4.js';
import { hero } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const of = (M, p) => import(pathToFileURL(join(M.root, p)).href + sourceQuery(M.root));
const UL = 'src/core/hunt/ultimates.js', AB = 'src/core/hunt/abilities.js', DM = 'src/core/hunt/damage.js', HP = 50000;
const KINDS = Object.freeze({ swarm: { role: 'swarm', xp: 10 }, brute: { role: 'brute', xp: 10 }, boss: { role: 'swarm', boss: true } });
const holds = (u, id) => (u.statuses || []).some((st) => st.s === id && st.left > 0);
const lost = (m) => HP - m.hp, at = (u) => u.x + ',' + u.y;
/* a hero at (12, 3) facing `mons`, its rolls the highest they can be */
const facing = (M, mons, over = {}, range = 1) => {
  const x = oneHero(M, { maxHit: 1000, hp: 5000, maxHp: 5000, ...over }, { range, hs: supplySession(M, {}) }, mons.map((m) => ({ hp: HP, maxHp: HP, kind: 'swarm', ...m })));
  x.inst.monsters = KINDS; x.sc.rng = { int: (lo, hi) => hi, chance: () => true };
  x.mons = x.w.units.filter((u) => u.side === 'mon');
  x.run = (ms) => { for (let t = 0; t < ms; t += 100) { x.sc.atMs += 100; M.status.tickStatuses(x.inst, x.sc); } };
  x.mate = (id, px, o = {}) => { const u = hero(M, id, px, 4, { hp: 5000, maxHp: 5000, mana: 100, maxMana: 100, maxHit: 1000, role: 'mage', ...o }); x.w.units.push(u); x.inst.heroes[id] = { hs: supplySession(M), actionSet: 'hunt', range: 6, slots: [] }; return u; };
  x.fire = (id, target, u = x.h) => { const n = x.sc.events.length; u.mana = 100; M.abilities.fire(x.inst, u, { row: M.AD.ABILITIES[id], target, lines: [] }, x.sc); return x.sc.events.slice(n); };
  x.aim = (id, u = x.h) => M.abilities.targetFor(x.inst, u, x.inst.heroes[u.id], M.AD.ABILITIES[id], x.sc, null);
  x.counts = (id, u = 1) => Math.floor((((x.inst.heroes[u].hs.tally || {}).imb || {})[id] || 0) / 1000);
  return x;
};
/* the Talents of a build with `tree` walked, on hero `x.h` */
const walked = async (M, x, weapon, tree, n = 8) => { const [RR, R] = [await of(M, 'src/core/hunt/road-rows.js'), await of(M, 'src/core/roads.js')]; RR.syncRoads(x.h, RR.partyRoads([R.grantsOf(R.cleanBuild({ weapon, steps: { [tree]: n } }))])[0], x.h.maxHp); x.h.hp = x.h.maxHp = 5000; };
const near = (a, b, by = 2) => Math.abs(a - b) <= by;

/* the time status `id` lasts, and a sub-step more */
const lasts = async (M, id) => (await of(M, 'src/data/statuses.js')).STATUSES[id].durationMs + 100;

const cases = {
  'living-flame': async (M) => {
    const { FLAME } = await of(M, 'src/data/roads.js'), row = [{ x: 13, y: 3 }, { x: 14, y: 3 }, { x: 13, y: 4 }, { x: 14, y: 4 }, { x: 15, y: 4 }, { x: 17, y: 3 }];
    const plain = facing(M, row, { role: 'mage' }, 7); plain.fire('flame_volley', plain.mons[0]);
    if (plain.mons.some((m) => holds(m, 'living_flame'))) return 'a hero without it set one alight';
    const x = facing(M, row, { role: 'mage' }, 7), alight = () => x.mons.map((m) => Number(holds(m, 'living_flame'))).join(''), gen = (m) => (m.statuses.find((s) => s.s === 'living_flame') || {}).gen;
    await walked(M, x, 'destruction', 'wildfire');
    M.damage.landHit(x.inst, x.sc, x.h, x.mons[0], 10, 'ember', { id: 'flame_strike' }); if (alight() !== '000000') return 'a blow that is no cast lit one';
    const U = await of(M, UL), { STATUSES } = await of(M, 'src/data/statuses.js'), { ablaze } = STATUSES; U.kindle(x.inst, x.sc, x.h, x.mons[0]); if (alight() !== '000000') return 'a hero that does not burn lit one';
    /* one that burns: its fire jumps by itself, every FLAME.everyMs, and no longer once it is out */
    const y = facing(M, row, { role: 'mage' }, 7), fires = () => y.mons.filter((m) => holds(m, 'living_flame')).length, burn = (ms) => { for (let t = 0; t < ms; t += 100) { y.sc.atMs += 100; M.status.tickStatuses(y.inst, y.sc); U.flameDue(y.inst, y.sc, y.h); } }; await walked(M, y, 'destruction', 'wildfire');
    if (y.fire('living_flame', y.mons[0]).find((e) => e.type === 'cast').how !== 'blaze' || !holds(y.h, 'ablaze')) return 'the mage does not burn';
    for (const m of y.mons) m.statuses = []; U.kindle(y.inst, y.sc, y.h, y.mons[0]); burn(FLAME.everyMs - 100); if (fires() !== 1) return 'it jumped early, to ' + fires();
    burn(100); if (fires() !== 1 + FLAME.most) return 'it jumped to ' + (fires() - 1);
    burn(ablaze.durationMs); for (const m of y.mons) m.statuses = []; U.kindle(y.inst, y.sc, y.h, y.mons[0]); if (fires()) return 'it still burns after its time';
    M.status.applyStatus(x.inst, x.h, M.status.statusRow('ablaze'), { u: 1 }, x.sc); U.kindle(x.inst, x.sc, x.h, x.mons[0]);
    if (alight() !== '100000' || gen(x.mons[0]) !== 0) return 'the first is alight: ' + alight();
    const fell = (m) => { const n = x.sc.events.length; m.hp = 1; M.damage.landHit(x.inst, x.sc, x.h, m, 500, null, { id: 'basic' }); return x.sc.events.slice(n).filter((e) => e.type === 'status_on' && e.status === 'living_flame'); };
    const lit = fell(x.mons[0]);
    if (alight().slice(1).replace(/0/g, '').length !== FLAME.most || lit.length !== FLAME.most || lit.some((e) => e.from !== x.mons[0].id)) return 'it moved on to ' + alight() + ' ' + JSON.stringify(lit.map((e) => [e.t, e.from]));
    if (x.counts('living_flame') !== FLAME.most) return 'the report counts ' + x.counts('living_flame');
    if (gen(x.mons[1]) !== 1) return 'the fire that moved on is of step ' + gen(x.mons[1]);
    for (const m of x.mons.slice(1)) for (const s of m.statuses || []) s.gen = FLAME.steps;
    fell(x.mons[1]); return alight().slice(3) === '000' ? null : 'fire past its last step moved on: ' + alight();
  },
  'behind-me': async (M) => {
    const x = facing(M, [{ x: 13, y: 3 }, { x: 16, y: 5 }], { role: 'tank' }, 1), mage = x.mate(2, 15), healer = x.mate(3, 14, { role: 'healer' }), [front, loose] = x.mons;
    front.target = 1; loose.target = 2;
    if (x.aim('get_behind_me')) return 'it covers a hero that is well';
    healer.hp = 3000; mage.hp = 2000; x.h.hp = 1000;
    if (x.aim('get_behind_me') !== mage) return 'it covers ' + JSON.stringify((x.aim('get_behind_me') || {}).id);
    const was = [at(x.h), at(mage), at(loose)].join(), cast = x.fire('get_behind_me', mage).find((e) => e.type === 'cast');
    if (cast.how !== 'cover' || !holds(mage, 'behind_me')) return 'it covered nobody: ' + JSON.stringify(cast);
    if (loose.target !== 1 || front.target !== 1) return 'the loose one is on ' + loose.target;
    if ([at(x.h), at(mage), at(loose)].join() !== was) return 'somebody changed tile';
    x.h.hp = 5000; const hit = (t) => { const b = [x.h.hp, mage.hp, healer.hp]; M.damage.landHit(x.inst, x.sc, loose, t, 400, null, null); return [b[0] - x.h.hp, b[1] - mage.hp, b[2] - healer.hp]; };
    const free = hit(healer), shared = hit(mage), whole = free[2];
    if (free[0] || free[1] || !near(shared[0] + shared[1], whole, whole * 0.2) || !near(shared[1], whole / 2)) return 'a blow at the mage landed ' + shared.join() + ', one at the healer ' + free.join();
    if (x.counts('get_behind_me') !== shared[0]) return 'the report counts ' + x.counts('get_behind_me') + ' of ' + shared[0];
    x.run(await lasts(M, 'behind_me')); const after = hit(mage); if (after[0]) return 'it still covers after its time';
    x.fire('get_behind_me', mage); x.h.alive = false; const alone = hit(mage);
    return alone[0] === 0 && near(alone[1], whole) ? null : 'a dead tank took ' + alone.join();
  },
  'snow-blind': async (M) => {
    const S = await of(M, 'src/core/hunt/shooters.js'), shoots = { ...KINDS, swarm: { role: 'swarm', xp: 10, range: 6 }, boss: { role: 'swarm', boss: true, range: 6 } };
    const x = facing(M, [{ x: 17, y: 3 }, { x: 17, y: 4, kind: 'boss' }], { role: 'mage' }, 7); x.inst.monsters = shoots;
    const reach = () => x.mons.map((m) => S.rangeOf(x.inst, m) > 1), free = reach();
    if (!free.every(Boolean)) return 'neither shoots before it: ' + free;
    x.fire('white_out', x.mons[0]); x.run(1100);
    const got = reach(); if (got.join() !== 'false,true') return 'in the storm the monster and the boss shoot: ' + got;
    if (!(lost(x.mons[0]) > 0)) return 'it did no damage';
    x.run(1000 + await lasts(M, 'white_out')); return reach().join() === 'true,true' ? null : 'after it they shoot: ' + reach();
  },
  'nothing-wasted': async (M) => {
    const U = await of(M, UL), { SAVED } = await of(M, 'src/data/roads.js'), bar = (x, id) => { x.inst.heroes[1].slots = M.conditions.heroSlots([{ action: { type: 'ability', id }, conditions: [] }]); };
    const x = facing(M, [{ x: 13, y: 3 }, { x: 14, y: 3 }, { x: 18, y: 3 }], { role: 'healer', arm: 'staff' }, 7); await walked(M, x, 'restoration', 'reckoning');
    bar(x, 'green_sickness'); U.saveOver(x.inst, x.h, x.h, 4000); if (U.savedOf(x.h)) return 'a hero without it saved';
    bar(x, 'nothing_wasted'); if (!x.inst.heroes[1].slots.length) return 'the bar took no slot';
    U.saveOver(x.inst, x.h, x.h, 1500); if (U.savedOf(x.h) !== 300) return '1500 of 5000 saved as ' + U.savedOf(x.h);
    if (x.aim('nothing_wasted')) return 'it goes with 30% saved';
    U.saveOver(x.inst, x.h, x.h, 99999); if (U.savedOf(x.h) !== SAVED.most || !x.aim('nothing_wasted')) return 'it holds ' + U.savedOf(x.h);
    const full = x.fire('nothing_wasted', x.mons[0]), big = lost(x.mons[0]);
    if (full.find((e) => e.type === 'cast').poured !== SAVED.most || U.savedOf(x.h)) return 'the cast poured ' + full.find((e) => e.type === 'cast').poured + ' and kept ' + U.savedOf(x.h);
    if (lost(x.mons[1]) !== big || lost(x.mons[2])) return 'it landed ' + x.mons.map(lost).join();
    if (x.counts('nothing_wasted') !== big * 2) return 'the report counts ' + x.counts('nothing_wasted');
    const m = x.mons[0], b = m.hp; x.fire('nothing_wasted', m); const small = b - m.hp;
    return near(big / small, 1 + (SAVED.most / 1000) * (M.AD.ABILITIES.nothing_wasted.spendsSaved / M.AD.ABILITIES.nothing_wasted.hitPm), 0.1) ? null : 'a full store made it ' + big / small + ' times as strong';
  },
  'bled-dry': async (M) => {
    const x = facing(M, [{ x: 13, y: 3 }, { x: 13, y: 4 }, { x: 14, y: 3 }], { role: 'melee_dps' }, 1), mate = x.mate(2, 11), cut = (m, by) => M.status.applyStatus(x.inst, m, M.status.statusRow('bleed'), { u: by, maxHit: 1000, runeTier: 1 }, x.sc);
    cut(x.mons[0], 1); if (x.aim('bleed_them_dry')) return 'it goes for one that bleeds';
    cut(x.mons[1], 1); cut(x.mons[1], 2); if (!x.aim('bleed_them_dry')) return 'it waits with two that bleed';
    const y = facing(M, [{ x: 13, y: 3 }], { role: 'melee_dps' }, 1); M.status.applyStatus(y.inst, y.mons[0], M.status.statusRow('bleed'), { u: 1, maxHit: 1000, runeTier: 1 }, y.sc); y.run(20000);
    const ran = lost(y.mons[0]) /* (each tick its most, 3; the drain takes the middle, 2) */, ev = x.fire('bleed_them_dry', x.mons[0]), given = (m) => ev.filter((e) => e.type === 'dmg' && e.t === m.id && e.dot).reduce((n, e) => n + e.amount, 0);
    if (!near(given(x.mons[0]), (ran * 2 / 3) * (M.AD.ABILITIES.bleed_them_dry.drains / 1000), 5)) return 'a Bleed that runs to ' + ran + ' gave ' + given(x.mons[0]);
    if (given(x.mons[2]) || !(lost(x.mons[2]) > 0)) return 'the one that did not bleed took ' + given(x.mons[2]) + ' of Bleeding, ' + lost(x.mons[2]) + ' in all';
    if (x.mons.some((m) => (m.statuses || []).some((s) => s.s === 'bleed' && s.src === 1)) || !(x.mons[1].statuses || []).some((s) => s.s === 'bleed' && s.src === mate.id)) return 'the wrong Bleeds are left';
    return x.counts('bleed_them_dry') === given(x.mons[0]) + given(x.mons[1]) ? null : 'the report counts ' + x.counts('bleed_them_dry');
  },
  'tree-slot': async (M) => {
    for (const id of ['get_behind_me', 'bleed_them_dry', 'white_out', 'nothing_wasted', 'living_flame']) {
      const row = M.AD.ABILITIES[id], got = (n) => M.AD.learnedMove(id, { [row.tree]: n });
      if (got(7) !== row.pair || got(8) !== id || !M.AD.rivalsOf(row.pair).includes(id)) return id + ' plays ' + got(7) + ' at step 7, ' + got(8) + ' at 8';
    }
    return null;
  },
};
const mutants = [
  { name: 'a hero that does not burn lights them', case: 'living-flame', edits: [[UL, 'm.alive === true && ablaze(u)) light(', 'm.alive === true) light(']] },
  { name: 'the fire never stops', case: 'living-flame', edits: [[UL, '  if (gen > FLAME.steps) return;\n', '']] },
  { name: 'the fire waits for a death', case: 'living-flame', edits: [[UL, 'if (stood <= 0 || stood % FLAME.everyMs) return;', 'return;']] },
  { name: 'the fire takes the whole pack', case: 'living-flame', edits: [[UL, '.slice(0, FLAME.most)', '']] },
  { name: 'the tank takes nothing', case: 'behind-me', edits: [[UL, 'return took > 0 ? { u, n: took } : null;', 'return null;']] },
  { name: 'a dead tank covers', case: 'behind-me', edits: [[UL, "x.id === st.src && x.alive === true) : null;\n  const took", "x.id === st.src) : null;\n  const took"]] },
  { name: 'nothing turns on the tank', case: 'behind-me', edits: [[UL, '  if (on.length) turnFrom(', '  if (false) turnFrom(']] },
  { name: 'it covers a hero that is well', case: 'behind-me', edits: [[AB, 'a.alive && pct(a) < row.whenBelowPct && inReach', 'a.alive && inReach']] },
  { name: 'the snow blinds nobody', case: 'snow-blind', edits: [['src/core/hunt/shooters.js', " && !hasEffect(m, 'blinds')", '']] },
  { name: 'nobody needs it on the bar', case: 'nothing-wasted', edits: [[UL, ' || !u.roads || !spender(inst, u)) return;', ' || !u.roads) return;']] },
  { name: 'it goes with nothing saved', case: 'nothing-wasted', edits: [[AB, '      if (row.spendsSaved && savedOf(hero) < row.savedLeast) return null;\n', '']] },
  { name: 'what was saved stays', case: 'nothing-wasted', edits: [[UL, ' delete u.cds[KEPT];', '']] },
  { name: "it takes a mate's Bleeds too", case: 'bled-dry', edits: [[UL, 'st.left > 0 && st.src === u.id && !!STATUSES[st.s] && (STATUSES', 'st.left > 0 && !!STATUSES[st.s] && (STATUSES']] },
  { name: 'the Bleeds stay on', case: 'bled-dry', edits: [[UL, '  m.statuses = stacks(m).filter((st) => !mine(u, st));\n', '']] },
  { name: 'it goes for one that bleeds', case: 'bled-dry', edits: [[AB, 'bleedsFor(hero, m)).length < 2) return null;', 'bleedsFor(hero, m)).length < 1) return null;']] },
];

await suiteH4('hunt-core/ultimates', cases, mutants);
