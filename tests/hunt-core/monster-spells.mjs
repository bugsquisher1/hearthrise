// tests/hunt-core/monster-spells.mjs — src/core/hunt/monster-spells.js, marks.js, shapes.js, src/data/monster-spells.js and the
// elemental-resistance seam (lane/b-area-engine; Tyler 2026-11-08: monster area spells, the whole-group strike, gear resistances).
// Run by run-all.mjs. `--only a,b` runs just those cases and their mutants.
//
//   rows-and-formulas    the row's bounds, the fair warning, the hit's roll, a hitPm share (the wiki formulas, from data)
//   shapes               the one geometry: square, blast, ring, cone, line, group; walls dropped from the drawn tiles
//   telegraph-then-land  the mark is fixed at the start, the caster neither swings nor walks, the hit lands at the windup's end on
//                        the marked hero, the swing clock restarts, the cooldown runs from the start
//   dropped              a caster killed or reset in its windup lands nothing, closed in the very sub-step
//   boss-two-in-a-row    every boss that casts, Lord Krell and Hall Hask included, its every wind-up interrupted by Stagger: two end, the third is
//                        `firm` from its start and lands, and so on; an ordinary monster's all end; the count outlives a saved world and a fight's
//                        end clears it; a Parry turns a firm blow and the next is firm too; a hurt boss that loses its target keeps the
//                        count and draws its first casts again
//   chill-slows          a Chill on the caster stretches its next windup and its next swing interval by slowPm
//   ranged-off-melee-holds  the one engine (world-step): a holding ranger steps off a blast, the tank holds and takes a ring
//   spots-avoid-marks    a ranged hero's spot and a kiter's retreat never land on a mark; with no mark, nothing moves
//   group-strikes-all    a group strike lands on every hero of a party of four, wherever they stand, and on a lone hero; it marks
//                        no ground, and every hero counts it as casting at them
//   physical-resist      a hero's resistPm.physical (Tyler 2026-11-14: "maybe the legs have a % physical resistance") takes its share off a
//                        blow with NO element (a swing, a bleed) and off no elemental one, under its own 10% cap whatever the gear sums to;
//                        the settle (browser closed) and a frozen peer's row (viewed) both carry it; Krell's two unique pieces as they ship
//   resist-takes-less    a hero's resistPm takes its share off an elemental blow (never a physical one), clamped; gear sums it; the
//                        settle carries it from the snapshot to the unit, and the frozen peer row carries it to the browser
//   spell-trains-defense-plain  a spell's landing on a shield tank pays Defense XP at the plain rate, braced or not, and a caster at the
//                        least windup a row may have never pays more than the settle's Defense bound for one foe (lane/b-area-set)
//   split-parity         a span with casts cut anywhere (inside windups too) equals the one span
//   no-spell-no-trace    with no spell row, a span never writes a cast, a cooldown or a spell event
//   switch-off-no-cast   the one row that turns every monster's spells off (SPELL_SWITCH): off, a ground whose monsters list spells plays
//                        the no-spell span byte for byte, the rows are still named, and a windup in flight lands nothing
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { loadCore, plant, makeReport, ROOT, hero, mon, world, instOf, groundRow, gridOf, spanFixture, runSpan, member, T0, judgeMutants, inMutantBatch, EAST_ROOM_START } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = (root) => sourceQuery(root);
async function load(root) {
  const M = await loadCore(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V(root));
  M.MS = { ...await imp('src/data/monster-spells.js'), ...await imp('src/data/checks/monster-spells.js') };
  M.spells = await imp('src/core/hunt/monster-spells.js');
  M.marks = await imp('src/core/hunt/marks.js');
  M.shapes = await imp('src/core/hunt/shapes.js');
  M.EL = await imp('src/core/elements.js');
  M.DEL = { ...await imp('src/data/elements.js'), ...await imp('src/data/checks/elements.js') };
  M.ITEMS = (await imp('src/data/items.js')).ITEMS;
  M.tiers = await imp('src/core/hunt/dial.js');
  M.AD = { ...await imp('src/data/abilities.js'), ...await imp('src/data/checks/abilities.js') };
  M.ST = { ...await imp('src/data/statuses.js'), ...await imp('src/data/checks/statuses.js') };
  M.memberMod = await imp('src/core/member.js');
  M.monLevelOf = (await imp('src/data/monsters.js')).monsterLevelOf;
  return M;
}

/* THE FIXTURE SPELLS (test rows, planted on the engine's own instance of the table for one case, then removed). */
const RING = Object.freeze({ id: 't_ring', n: 'Test Ring', shape: 'ring', r: 1, range: 1, windupMs: 2400, cdMs: 12000, hitPm: 2000, element: null });
const BLAST = Object.freeze({ id: 't_blast', n: 'Test Blast', shape: 'blast', r: 1, range: 4, windupMs: 1600, cdMs: 14000, hitPm: 1800, element: null });
const GROUP = Object.freeze({ id: 't_group', n: 'Test Group', shape: 'group', range: 1, windupMs: 1600, cdMs: 10000, hitPm: 1500, element: 'frost' });

/** Run `fn` with spell rows planted (keyed by their id) and monster kinds listing them ({ kind: id | [ids] }); all put back after.
    The switch is ON for the run whatever the shipped row says (data/monster-spells.js SPELL_SWITCH): these cases prove the engine. */
function withSpells(M, rows, kinds, fn, spanPm = 0) {
  const T = M.MS.MONSTER_SPELLS; const keep = [];
  const was = M.MS.SPELL_SWITCH.live;
  M.MS.SPELL_SWITCH.live = true;
  /* THE FIRST CAST'S WAIT is off (0) for the cases whose subject is the cast itself, so each starts at a known instant;
     'first-cast-staggered' plays it at the shipped span. Put back with the rows. */
  const span = M.MS.SPELL_STAGGER.spanPm;
  M.MS.SPELL_STAGGER.spanPm = spanPm;
  for (const r of rows) T[r.id] = Object.assign({}, r);
  for (const [k, ids] of Object.entries(kinds)) {
    keep.push([k, Object.prototype.hasOwnProperty.call(M.MONSTERS[k], 'spells'), M.MONSTERS[k].spells]);
    M.MONSTERS[k].spells = Array.isArray(ids) ? ids : [ids];
  }
  try { return fn(); } finally {
    M.MS.SPELL_SWITCH.live = was;
    M.MS.SPELL_STAGGER.spanPm = span;
    for (const r of rows) delete T[r.id];
    for (const [k, had, v] of keep) { if (had) M.MONSTERS[k].spells = v; else delete M.MONSTERS[k].spells; }
  }
}

/* the instant a hurt Rat King first casts, joining a fight with `spellCds` */
function withSpan(M, pm, fn) { const was = M.MS.SPELL_STAGGER.spanPm; M.MS.SPELL_STAGGER.spanPm = pm; try { return fn(); } finally { M.MS.SPELL_STAGGER.spanPm = was; } }
function firstAt(M, spellCds) {
  const b = mon(M, 10, 0, 14, 3, { kind: 'rat_king', target: 1, hp: 8999, maxHp: 9000, spellCds }), inst = fightOf(M, [H(M, 1, 13, 3, 'tank'), b]), sc = recorder(M, 11);
  M.movement.occupancy(inst);
  for (let i = 0; i < 600 && !of(sc, 'spell').length; i++) { sc.atMs = i * 100; M.spells.castSpells(inst, sc); }
  return of(sc, 'spell').length ? of(sc, 'spell')[0].atMs : -1;
}

const recorder = (M, seed) => {
  const events = [];
  return { atMs: 0, dtMs: 100, swing: 0, rng: M.rng.createRng(M.rng.hashSeed('spells', seed || 1)), events, emit: (e) => events.push(e), track: () => {} };
};
const H = (M, id, x, y, role, o) => hero(M, id, x, y, Object.assign({ kind: role, role, dist: 1, chase: true, tmode: 'nearest', stance: 'balanced', acc: 1000, maxHit: 6, def: 0, hp: 500, maxHp: 500 }, o || {}));
const fightOf = (M, units, o) => {
  const w = world(M, units, Object.assign({ phase: 'fight', leader: 1, packs: [{ aggro: true, holder: 1 }, { aggro: false, holder: null }, { aggro: false, holder: null }] }, o || {}));
  return Object.assign(instOf(M, w), { makeUnit: M.worldstate.makeUnit });
};
const of = (sc, type) => sc.events.filter((e) => e.type === type);
const topOf = (M, kind, sp) => M.MS.spellHit(M.C.monsterMaxHit(M.tiers.atTier(M.MONSTERS[kind], null)), sp);
/* The one engine's sub-steps for `swings` swings from `atMs` (world-step.js stepSwing), events and track gathered. */
function swingRun(M, inst, swings, seed, heroes) {
  const out = { events: [], track: [] };
  for (let s = 0; s < swings; s++) {
    const r = M.worldstep.stepSwing(inst.world, { ground: inst.ground, grid: inst.grid, heroes: heroes || null, swingMs: 2000, atMs: s * 2000,
      rng: M.rng.createRng(M.rng.hashSeed('spells-run', seed || 1, s)) });
    out.events.push(...r.events); out.track.push(...r.track);
  }
  return out;
}

const cases = {
  'rows-and-formulas': (M) => {
    const bad = M.MS.validate(M.MONSTERS);
    if (bad.length) return 'the shipped table: ' + bad.join('; ');
    for (const r of [RING, BLAST, GROUP]) { const p = M.MS.validateSpell(r, r.id); if (p.length) return r.id + ' refused: ' + p.join('; '); }
    const refused = (o, why) => (M.MS.validateSpell(Object.assign({}, RING, o), RING.id).length ? null : why);
    for (const [o, why] of [[{ r: 3 }, 'a ring of 3 passed'], [{ windupMs: 1100 }, 'a windup under the fair warning passed'],
      [{ r: 2, windupMs: 1500 }, 'a radius-2 ring with a 1.5 s warning passed'], [{ cdMs: 2400 }, 'a cooldown no longer than its windup passed'],
      [{ element: 'fire' }, 'an unknown element passed'], [{ len: 3 }, 'a ring with a len passed'], [{ shape: 'square', n: 3 }, 'a monster square passed'],
      [{ hitPm: 50 }, 'a 5% hit passed'], [{ windupMs: 2450 }, 'a windup off the sub-step passed'], [{ range: 7 }, 'a range of 7 passed'],
      [{ dmgPm: 2000 }, 'the old dmgPm name passed'], [{ id: 'other' }, 'an id field off its key passed']]) {
      const w = refused(o, why);
      if (w) return w;
    }
    const FW = M.MS.FAIR_WARNING;
    if (M.MS.minWindupMs({ shape: 'ring', r: 2 }) !== FW.baseMs + FW.perRadiusMs || M.MS.minWindupMs({ shape: 'cone', len: 4 }) !== FW.baseMs
      || M.MS.minWindupMs({ shape: 'group' }) !== FW.baseMs) return 'the fair warning is not baseMs + perRadiusMs x (r - 1)';
    if (JSON.stringify(M.MS.spellHit(10, { hitPm: 2000 })) !== '[10,20]' || JSON.stringify(M.MS.spellHit(3, { hitPm: 1500 })) !== '[2,4]'
      || JSON.stringify(M.MS.spellHit(1, { hitPm: 100 })) !== '[1,1]') return 'spellHit is not [ceil(top x lowPm), floor(M x hitPm)]: ' + JSON.stringify(M.MS.spellHit(10, { hitPm: 2000 }));
    if (M.MS.SHIELD_BRACE.markedPm !== 300 || M.MS.marked(GROUP) || !M.MS.marked(RING)) return 'the brace is not 30% off a marked spell only';
    /* a monster names a LIST (a boss: one of each kind), at most MAX_SPELLS, each a row; the old one-spell field is refused */
    const many = withSpells(M, [RING, BLAST, GROUP], { rat: ['t_ring', 't_blast', 't_group'] }, () => M.MS.validate(M.MONSTERS));
    if (!many.some((x) => /rat spells must list 1\.\.2/.test(x))) return 'three spells on one monster passed';
    M.MONSTERS.rat.spell = 't_ring';
    try { if (!M.MS.validate(M.MONSTERS).some((x) => /rat names `spell`/.test(x))) return 'the old one-spell field passed'; } finally { delete M.MONSTERS.rat.spell; }
    if (JSON.stringify(M.AD.blowShare(10, { hitPm: 800 })) !== '[4,8]') return 'blowShare is not [ceil(top x hitLowPm), floor(M x hitPm)]: ' + JSON.stringify(M.AD.blowShare(10, { hitPm: 800 }));
    /* a monster naming no row, and a row no monster casts, are both refused against the roster */
    const flagged = withSpells(M, [RING], { rat: 't_ring', slime: 'nope' }, () => M.MS.validate(M.MONSTERS));
    if (!flagged.some((s) => /slime names spell nope/.test(s))) return 'a monster naming a missing spell passed';
    const lonely = withSpells(M, [RING, BLAST], { rat: 't_ring' }, () => M.MS.validate(M.MONSTERS));
    if (!lonely.some((s) => /t_blast is cast by no monster/.test(s))) return 'a spell no monster casts passed';
    return withSpells(M, [RING], { rat: 't_ring' }, () => M.MS.validate(M.MONSTERS)).length ? 'a cast row was refused' : null;
  },
  'shapes': (M) => {
    const S = M.shapes;
    const at = (spec, aim) => S.place(spec, { x: 0, y: 0 }, aim || { x: 1, y: 0 });
    const rel = (s) => S.tilesOf(s).map(([x, y]) => x + ',' + y).join(' ');
    const n = (spec, aim) => S.tilesOf(at(spec, aim)).length;
    if (n({ shape: 'square', n: 3 }) !== 9 || n({ shape: 'blast', r: 1 }) !== 9 || n({ shape: 'ring', r: 1 }) !== 8 || n({ shape: 'ring', r: 2 }) !== 24) return 'square 3 / blast 1 / ring 1 / ring 2 cover ' + [n({ shape: 'square', n: 3 }), n({ shape: 'blast', r: 1 }), n({ shape: 'ring', r: 1 }), n({ shape: 'ring', r: 2 })];
    if (S.covers(at({ shape: 'ring', r: 1 }), 0, 0)) return 'a ring covers its own caster';
    if (S.place({ shape: 'square', n: 3 }, { x: 0, y: 0 }, { x: 5, y: 5 }).ox !== 5 || S.place({ shape: 'ring', r: 1 }, { x: 0, y: 0 }, { x: 5, y: 5 }).ox !== 0) return 'a square sits on its aim, a ring on its caster';
    if (rel(at({ shape: 'square', n: 4 }, { x: 0, y: 0 })).split(' ')[0] !== '-1,-1') return 'a 4x4 does not reach south-east of its aim';
    /* a cone 3 long, east: 3 + 5 + 7 tiles, its 45-degree edges included */
    const cone = at({ shape: 'cone', len: 3 });
    if (n({ shape: 'cone', len: 3 }) !== 15 || !S.covers(cone, 2, 2) || S.covers(cone, 1, 2) || S.covers(cone, -1, 0)) return 'the cone is not the 90-degree wedge: ' + rel(cone);
    /* a line 4 long through an aim off the 8 ways: the rounded ray, its aim on it */
    if (rel(at({ shape: 'line', len: 4 }, { x: 3, y: 1 })) !== '1,0 2,1 3,1 4,1') return 'the line through (3, 1) is ' + rel(at({ shape: 'line', len: 4 }, { x: 3, y: 1 }));
    for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) {
      if (!x && !y) continue;
      if (!S.covers(at({ shape: 'line', len: 4 }, { x, y }), x, y)) return 'the line misses its own aim at ' + x + ',' + y;
    }
    const g = at({ shape: 'group' });
    if (!S.covers(g, 99, -40) || S.tilesOf(g).length) return 'a group strike is not everywhere with no ground tiles';
    for (const [spec, ok] of [[{ shape: 'ring', r: 3 }, false], [{ shape: 'line', len: 5 }, false], [{ shape: 'square', n: 6 }, false], [{ shape: 'group', r: 1 }, false],
      [{ shape: 'group' }, true], [{ shape: 'cone', len: 4 }, true], [{ shape: 'wave', r: 1 }, false], [{ shape: 'ring', r: 1, len: 2 }, false]]) {
      if ((S.shapeProblem(spec) === null) !== ok) return JSON.stringify(spec) + (ok ? ' refused' : ' passed');
    }
    if (S.tilesMax({ shape: 'ring', r: 1 }) !== 8 || S.tilesMax({ shape: 'line', len: 4 }) !== 4 || S.tilesMax({ shape: 'cone', len: 3 }) !== 15) return 'tilesMax is off';
    /* the drawn tiles drop the walls: a blast on the door column (x = 9 is wall on rows 1-2 and 5-6) */
    const drawn = S.tilesOf(S.place({ shape: 'blast', r: 1 }, { x: 9, y: 2 }, { x: 9, y: 2 }), gridOf(M)).map((t) => t.join(','));
    if (drawn.includes('9,2') || drawn.includes('9,1') || !drawn.includes('9,3') || drawn.length !== 7) return 'the drawn blast kept a wall or lost a floor tile: ' + drawn.join(' ');
    /* the screen's mark from a spell event drops the same walls (marks.js markOfEvent) */
    const ev = M.events.makeEvent('spell', 0, { u: 10, t: 1, spell: 'x', shape: 'blast', x: 9, y: 2, dx: 0, dy: 0, r: 1, len: 0, ms: 1600 });
    const mk = M.marks.markOfEvent(ev, gridOf(M));
    return mk && JSON.stringify(mk.tiles.map((t) => t.join(','))) === JSON.stringify(drawn) ? null : "the screen's mark is not the drawn blast: " + JSON.stringify(mk);
  },
  'telegraph-then-land': (M) => withSpells(M, [RING], { rat: 't_ring' }, () => {
    const k = H(M, 1, 13, 3, 'tank');
    const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 9999, maxHp: 9999 });
    const inst = fightOf(M, [k, r]);
    const sc = recorder(M, 3);
    let swingAfter = null; let drawn = null;
    for (let i = 0; i <= 130; i++) {
      sc.atMs = i * 100;
      M.movement.occupancy(inst);
      if (i === 5) { r.goal = [16, 3]; r.path = [[15, 3], [16, 3]]; }   // a plan to walk mid-windup: it stands
      if (i === 20) { if (r.x !== 14 || r.y !== 3) return 'the caster walked in its windup to ' + r.x + ',' + r.y; r.goal = null; r.path = []; }
      M.movement.moveAll(inst, sc);
      M.damage.resolveAttacks(inst, sc);
      M.spells.castSpells(inst, sc);
      M.spells.dropCasts(inst, sc);
      if (sc.atMs === RING.windupMs) swingAfter = r.swingLeftMs;
      if (sc.atMs === 1000) drawn = JSON.stringify(M.marks.markTiles(r, inst.grid));
    }
    const spell = of(sc, 'spell'), ends = of(sc, 'spell_end');
    const s0 = spell[0];
    if (!s0 || s0.atMs !== 0 || s0.shape !== 'ring' || s0.x !== 14 || s0.y !== 3 || s0.r !== 1 || s0.ms !== RING.windupMs || s0.t !== 1 || s0.spell !== 't_ring') return 'no ring mark at 0: ' + JSON.stringify(s0);
    const basics = of(sc, 'dmg').concat(of(sc, 'miss')).filter((e) => e.u === 10 && (e.ability === 'basic' || e.type === 'miss')).map((e) => e.atMs);
    if (basics.some((t) => t > 0 && t < RING.windupMs)) return 'the caster swung in its windup at ' + basics;
    if (!basics.includes(RING.windupMs + 2000)) return 'the next swing is not a full interval after the landing: ' + basics;
    if (swingAfter !== M.C.COMBAT_BALANCE.tickMs) return 'the landing left the swing clock at ' + swingAfter;
    const e0 = ends[0];
    if (!e0 || e0.atMs !== RING.windupMs || e0.why !== 'landed' || e0.hits !== 1) return 'the mark did not land on the tank at the windup\'s end: ' + JSON.stringify(e0);
    const hit = of(sc, 'dmg').filter((e) => e.ability === 't_ring');
    const [lo, top] = topOf(M, 'rat', RING);
    if (hit.length !== 1 || hit[0].atMs !== RING.windupMs || hit[0].t !== 1 || hit[0].amount < lo || hit[0].amount > top) return 'the hit is not one roll of [' + lo + ', ' + top + '] on the tank: ' + JSON.stringify(hit);
    /* THE SCREEN'S MARK: the event's tiles are the live cast's, the eight round the caster, landing at the windup's end */
    const mark = M.marks.markOfEvent(s0, inst.grid);
    if (!mark || mark.landsAtMs !== RING.windupMs || mark.group || JSON.stringify(mark.tiles) !== drawn || mark.tiles.length !== 8) return "the event's mark is not the live cast's: " + JSON.stringify({ mark, drawn });
    if (spell.length !== 2 || spell[1].atMs !== RING.cdMs || spell[1].spell !== 't_ring') return 'the second cast is not at the cooldown from the first\'s start: ' + spell.map((e) => e.atMs);
    return null;
  }),
  'dropped': (M) => withSpells(M, [RING], { rat: 't_ring' }, () => {
    const play = (cut) => {
      const k = H(M, 1, 13, 3, 'tank');
      const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 9999, maxHp: 9999 });
      const inst = fightOf(M, [k, r]);
      const sc = recorder(M, 4);
      for (let i = 0; i <= 30; i++) {
        sc.atMs = i * 100;
        M.movement.occupancy(inst);
        M.spells.castSpells(inst, sc);
        /* after the spell hook, as an ability, a bleed tick or a reset would */
        if (sc.atMs === 1000) cut(inst, sc, k, r);
        M.spells.dropCasts(inst, sc);
      }
      return sc;
    };
    const killed = play((inst, sc, k, r) => M.damage.landHit(inst, sc, k, r, 99999, null, null, false));
    const reset = play((inst, sc, k, r) => { r.target = null; });
    for (const [sc, why] of [[killed, 'killed'], [reset, 'reset']]) {
      const e = of(sc, 'spell_end');
      if (e.length !== 1 || e[0].why !== why || e[0].atMs !== 1000 || e[0].hits !== 0) return why + ': the mark did not close at the instant: ' + JSON.stringify(e);
      if (of(sc, 'dmg').some((x) => x.ability === 't_ring')) return why + ': a dropped cast still landed';
    }
    return null;
  }),
  'boss-two-in-a-row': (M) => withSpells(M, [RING], { rat: 't_ring' }, () => {
    const bosses = Object.keys(M.MONSTERS).filter((k) => M.MONSTERS[k].boss === true && M.MS.castsOf(M.MONSTERS[k]).some((id) => !M.MS.hasCounter(M.MS.spellOn(M.MONSTERS[k], id))));
    for (const k of ['lord_krell', 'hall_hask', 'rat_king', 'chief_coppercap']) if (!bosses.includes(k)) return k + ' casts nothing: ' + bosses;
    const play = (kind, o = {}) => {
      const t = H(M, 1, 13, 3, 'tank', { hp: 9e6, maxHp: 9e6 }), m = mon(M, 10, 0, 14, 3, { kind, target: 1, hp: 9e6, maxHp: 9e6, swingLeftMs: 9e6 });
      let inst = fightOf(M, [t, m]);
      const sc = recorder(M, 6), stops = [];
      for (let i = 0; i <= (o.ms || 200000) / 100; i++) {
        sc.atMs = i * 100;
        if (o.save) inst = fightOf(M, M.worldstate.decode(JSON.parse(M.worldstate.encodeText(inst.world))).units);
        const u = inst.world.units.find((x) => x.id === 10);
        M.movement.occupancy(inst);
        M.spells.castSpells(inst, sc);
        if (o.parry && u.cast && u.cast.firm && (o.parry === true || !of(sc, 'spell_end').some((e) => e.why === 'parried'))) M.status.applyStatus(inst, u, M.ST.STATUSES.parried, { u: 1 }, sc);
        if (u.cast && u.cast.left <= u.cast.ms / 2) stops.push(M.spells.interrupt(inst, u, sc, inst.world.units[0], 'stagger'));
        M.spells.dropCasts(inst, sc);
      }
      const firm = of(sc, 'spell').map((e) => (e.firm === true ? 'F' : '-')).join(''), ends = of(sc, 'spell_end').map((e) => e.why[0]).join('');
      return { firm: firm.slice(0, ends.length), ends };
    };
    const n = M.AD.ABILITY_RULES.bossInterrupts, want = (len, end) => ('i'.repeat(n) + end).repeat(len).slice(0, len);
    if (n !== 2) return 'a boss is interrupted ' + n + ' times in a row, not 2';
    for (const kind of bosses) {
      const r = play(kind);
      if (r.ends.length < 6 || r.ends !== want(r.ends.length, 'l') || r.firm !== want(r.ends.length, 'l').replace(/i/g, '-').replace(/l/g, 'F')) return kind + ' ended ' + JSON.stringify(r);
    }
    const saved = play('rat_king', { save: true }), plain = play('rat_king'), rat = play('rat');
    if (JSON.stringify(saved) !== JSON.stringify(plain)) return 'a saved world forgets the count: ' + JSON.stringify([saved, plain]);
    if (!/^i{6,}$/.test(rat.ends) || rat.firm.includes('F')) return 'an ordinary monster is firm: ' + JSON.stringify(rat);
    const turned = play('rat_king', { parry: true });
    /* parried, the count stands: no interrupt ends one again until one goes through */
    if (!/^iip{4,}$/.test(turned.ends) || !/^--F{4,}$/.test(turned.firm)) return 'a Parry starts the count again: ' + JSON.stringify(turned);
    const once = play('rat_king', { parry: 1 });
    if (!once.ends.startsWith('iiplii')) return 'one Parry, then a blow that goes through: ' + JSON.stringify(once);
    /* two ended, then the boss loses its target for a while and takes one again: whole, it starts at none; hurt, the count stands */
    const back = (hp) => {
      const k = H(M, 1, 13, 3, 'tank'), b = mon(M, 10, 0, 14, 3, { kind: 'rat_king', target: null, hp, maxHp: 9000, spellCds: { '*stopped': 2, t_ring: 60000 } }), inst = fightOf(M, [k, b]), sc = recorder(M, 7);
      M.movement.occupancy(inst);
      for (let i = 0; i < 5; i++) M.spells.castSpells(inst, sc);
      const away = JSON.stringify(b.spellCds);
      b.target = 1;
      for (let i = 1; i < 300 && !of(sc, 'spell').length; i++) { sc.atMs = i * 100; M.spells.castSpells(inst, sc); }
      return { away, firm: of(sc, 'spell').map((e) => e.firm === true), left: b.spellCds['*stopped'] };
    };
    const whole = back(9000), hurt = back(8999);
    if (whole.away !== 'null' || whole.firm[0] !== false) return 'a boss that healed whole kept the count: ' + JSON.stringify(whole);
    if (hurt.away.includes('t_ring') || hurt.firm[0] !== true || hurt.left !== 2) return 'a hurt boss that lost its target forgot the count: ' + JSON.stringify(hurt);
    /* its waits are drawn again, once: the same draw as a boss that starts at none, never the count alone read as every spell ready */
    return withSpan(M, 500, () => { const a = firstAt(M, null), h = firstAt(M, { '*stopped': -2 }); return a > 0 && a === h ? null : 'a hurt boss drew its first casts otherwise: ' + [a, h]; });
  }),
  'chill-slows': (M) => withSpells(M, [{ ...RING, windupMs: 1600 }], { rat: 't_ring' }, () => {
    const chill = M.ST.STATUSES.chill;
    if (!chill || chill.slowPm !== 300) return 'no Chill row slowing 30%';
    const k = H(M, 1, 13, 3, 'tank');
    const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 9999, maxHp: 9999, swingLeftMs: 50000 });
    const inst = fightOf(M, [k, r]);
    const sc = recorder(M, 5);
    M.status.applyStatus(inst, r, chill, { u: null }, sc);
    M.movement.occupancy(inst);
    M.spells.castSpells(inst, sc);
    const s = of(sc, 'spell')[0];
    /* 1600 x 1.3 = 2080, up to the next whole sub-step */
    if (!s || s.ms !== 2100) return 'a chilled windup is ' + (s && s.ms) + ' ms, want 2100';
    for (let i = 1; i <= 21; i++) { sc.atMs = i * 100; M.spells.castSpells(inst, sc); M.status.tickStatuses(inst, sc); }
    const e = of(sc, 'spell_end')[0];
    if (!e || e.atMs !== 2100) return 'the chilled cast landed at ' + (e && e.atMs);
    if (r.swingLeftMs !== 2600) return 'the swing interval after a chilled landing is ' + r.swingLeftMs + ', want 2600';
    const fresh = mon(M, 11, 0, 15, 3, {});
    M.damage.restart(fresh);
    if (fresh.swingLeftMs !== M.C.COMBAT_BALANCE.tickMs || M.damage.slowed(fresh, 1600) !== 1600) return 'an unchilled unit is slowed';
    for (let i = 22; i <= 45; i++) { sc.atMs = i * 100; M.status.tickStatuses(inst, sc); }
    M.damage.restart(r);
    return r.swingLeftMs === M.C.COMBAT_BALANCE.tickMs ? null : 'the Chill outlived its 4 s: ' + r.swingLeftMs;
  }),
  /* SILENCED (lane/e2-e3-statuses, statuses.js silenced: 3 s): a silenced caster starts no spell while it lasts, its wait still running,
     and starts one the sub-step it wears off; a windup already started still lands */
  'silenced-starts-nothing': (M) => withSpells(M, [{ ...RING, windupMs: 1600 }], { rat: 't_ring' }, () => {
    const hush = M.ST.STATUSES.silenced;
    if (!hush || hush.silence !== true) return 'no Silenced row';
    const k = H(M, 1, 13, 3, 'tank');
    const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 9999, maxHp: 9999, swingLeftMs: 50000 });
    const inst = fightOf(M, [k, r]);
    const sc = recorder(M, 6);
    M.status.applyStatus(inst, r, hush, { u: null }, sc);
    M.movement.occupancy(inst);
    for (let i = 0; i <= 40; i++) { sc.atMs = i * 100; M.spells.castSpells(inst, sc); M.status.tickStatuses(inst, sc); }
    const s = of(sc, 'spell')[0];
    if (!s || s.atMs !== hush.durationMs) return 'a silenced caster started its spell at ' + (s && s.atMs) + ', want the instant Silenced ends (' + hush.durationMs + ')';
    /* a windup in flight when Silenced lands still lands */
    M.status.applyStatus(inst, r, hush, { u: null }, sc);
    for (let i = 41; i <= 60; i++) { sc.atMs = i * 100; M.spells.castSpells(inst, sc); M.status.tickStatuses(inst, sc); }
    const e = of(sc, 'spell_end')[0];
    return e && e.why === 'landed' ? null : 'a windup Silenced mid-cast ended ' + JSON.stringify(e);
  }),
  'ranged-off-melee-holds': (M) => withSpells(M, [RING, BLAST], { rat: 't_ring', slime: 't_blast' }, () => {
    /* (its Distance 2: a tank placed as a ranged hero, the planted fault, stays beside its monster at 1 and walks off at 2) */
    const k = H(M, 1, 13, 3, 'tank', { dist: 2 });
    /* the ranger HOLDS (chase off, distance 1): only the mark can move it */
    const b = H(M, 2, 17, 5, 'ranger', { chase: false, dist: 1, target: 11 });
    const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 99999, maxHp: 99999 });
    /* (a thrower that keeps its distance: speed 0, so it casts from 2 tiles and never holds the ranger in melee) */
    const s = mon(M, 11, 0, 15, 3, { kind: 'slime', target: 2, hp: 99999, maxHp: 99999, speed: 0 });
    const inst = fightOf(M, [k, b, r, s]);
    const out = swingRun(M, inst, 2, 6);
    const marks = out.events.filter((e) => e.type === 'spell');
    const ring = marks.find((e) => e.spell === 't_ring'), blast = marks.find((e) => e.spell === 't_blast');
    if (!ring || !blast || blast.x !== 17 || blast.y !== 5) return 'the two marks did not start (ring on the tank, blast on the ranger\'s tile): ' + JSON.stringify(marks);
    const hits = out.events.filter((e) => e.type === 'dmg' && (e.ability === 't_ring' || e.ability === 't_blast'));
    if (!hits.some((e) => e.ability === 't_ring' && e.t === 1)) return 'the tank stepped off the ring (Melee holds): ' + JSON.stringify(hits);
    if (hits.some((e) => e.t === 2)) return 'the ranger stood in the blast: ' + JSON.stringify(hits);
    if (!out.track.some((st) => st.u === 2 && st.atMs < blast.atMs + blast.ms)) return 'the ranger never moved';
    const shape = M.shapes.place({ shape: 'blast', r: 1 }, { x: 15, y: 3 }, { x: 17, y: 5 });
    if (M.shapes.covers(shape, b.x, b.y)) return 'the ranger ends on the mark at ' + b.x + ',' + b.y;
    /* HELD IN MELEE (the caster beside it, its target): a ranged hero holds and takes it, as the wiki says */
    const k2 = H(M, 1, 13, 3, 'tank');
    const b2 = H(M, 2, 16, 4, 'ranger', { chase: false, dist: 1, target: 11 });
    const r2 = mon(M, 10, 0, 14, 3, { target: 1, hp: 99999, maxHp: 99999 });
    const s2 = mon(M, 11, 0, 16, 3, { kind: 'slime', target: 2, hp: 99999, maxHp: 99999 });
    const held = swingRun(M, fightOf(M, [k2, b2, r2, s2]), 2, 6);
    if (!held.events.some((e) => e.type === 'dmg' && e.ability === 't_blast' && e.t === 2)) return 'a ranger held in melee stepped off the blast';
    return held.track.some((st) => st.u === 2) ? 'the held ranger moved' : null;
  }),
  'spots-avoid-marks': (M) => {
    /* a live blast standing over the ranger's best ground (no spell row needed: the mark is the persisted record) */
    const build = (cast) => {
      const k = H(M, 1, 13, 3, 'tank');
      const b = H(M, 2, 17, 3, 'ranger', { dist: 3, target: 10 });
      const kite = H(M, 3, 15, 5, 'mage', { chase: false, dist: 3, target: 10 });
      const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 999, maxHp: 999 });
      const c = mon(M, 11, 0, 17, 1, { target: 2, hp: 999, maxHp: 999, cast });
      const inst = fightOf(M, [k, b, kite, r, c]);
      M.movement.occupancy(inst);
      M.roles.positionHeroes(inst, recorder(M, 7));
      return { inst, b, kite };
    };
    const calm = build(null);
    const end = (h) => (h.goal && h.path.length ? h.goal : [h.x, h.y]);
    const live = { s: 'x', ms: 1600, left: 1600, kind: 'blast', x: calm.b.spot ? calm.b.spot[0] : 17, y: calm.b.spot ? calm.b.spot[1] : 3, dx: 0, dy: 0, r: 2, len: 0 };
    const kiteEnd = end(calm.kite);
    const live2 = { ...live };
    const marked = build(live);
    const m = M.shapes.place({ shape: 'blast', r: 2 }, { x: live.x, y: live.y }, { x: live.x, y: live.y });
    const spot = marked.b.spot;
    if (!calm.b.spot || !M.shapes.covers(m, calm.b.spot[0], calm.b.spot[1])) return "the fixture mark does not cover the ranger's calm spot";
    if (!spot || M.shapes.covers(m, spot[0], spot[1])) return 'the ranger holds no spot off the mark: ' + spot;
    if (M.shapes.covers(m, end(marked.kite)[0], end(marked.kite)[1])) return 'the kiter heads onto the mark: ' + end(marked.kite);
    /* a group strike marks no ground: nobody moves for it */
    const group = build({ ...live2, kind: 'group', r: 0 });
    if (M.marks.anyMark(group.inst) || M.marks.markedAt(group.inst, live.x, live.y)) return 'a group strike marked the ground';
    if (JSON.stringify(end(group.kite)) !== JSON.stringify(kiteEnd) || JSON.stringify(group.b.spot) !== JSON.stringify(calm.b.spot)) return 'a group strike moved a hero';
    return null;
  },
  'group-strikes-all': (M) => withSpells(M, [GROUP], { rat: 't_group' }, () => {
    const play = (party) => {
      const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 99999, maxHp: 99999 });
      const inst = fightOf(M, [...party, r]);
      const sc = recorder(M, 8);
      let casting = null;
      for (let i = 0; i <= 20; i++) {
        sc.atMs = i * 100;
        M.movement.occupancy(inst);
        M.spells.castSpells(inst, sc);
        M.spells.dropCasts(inst, sc);
        if (i === 5) {
          casting = party.map((h) => M.conditions.holds({ inst, u: h, h: null, slot: null }, { metric: 'enemy_casting', op: 'gte', value: 1, subject: 'self' }));
          if (M.marks.anyMark(inst)) casting = 'marked the ground';
        }
      }
      return { sc, casting };
    };
    const four = [H(M, 1, 13, 3, 'tank'), H(M, 2, 17, 6, 'ranger'), H(M, 3, 3, 8, 'mage'), H(M, 4, 2, 2, 'healer')];
    const a = play(four);
    if (a.casting === 'marked the ground' || !Array.isArray(a.casting) || !a.casting.every(Boolean)) return 'not every hero counts the group strike as casting at it: ' + JSON.stringify(a.casting);
    const e = of(a.sc, 'spell_end')[0];
    const hit = of(a.sc, 'dmg').filter((x) => x.ability === 't_group').map((x) => x.t).sort();
    if (!e || e.hits !== 4 || JSON.stringify(hit) !== '[1,2,3,4]') return 'a group strike missed a hero of four: ' + JSON.stringify({ e, hit });
    const gm = M.marks.markOfEvent(of(a.sc, 'spell')[0], gridOf(M));
    if (!gm || !gm.group || gm.tiles.length) return 'the mark is not a group mark with no ground tiles: ' + JSON.stringify(gm);
    const one = play([H(M, 1, 13, 3, 'tank')]);
    const e1 = of(one.sc, 'spell_end')[0];
    return e1 && e1.hits === 1 && of(one.sc, 'dmg').filter((x) => x.ability === 't_group' && x.t === 1).length === 1 ? null : 'a lone hero was not struck: ' + JSON.stringify(e1);
  }),
  'resist-takes-less': (M) => {
    const inst = fightOf(M, []);
    const r = mon(M, 10, 0, 14, 3, {});
    const plain = H(M, 1, 13, 3, 'tank');
    /* (resistPm rides the unit unpersisted, as the armour does: combat-sim.js syncUnit writes it at every boundary) */
    const warm = Object.assign(H(M, 2, 13, 4, 'tank'), { resistPm: M.EL.resistProfile({ frost: 500, ember: -500 }) });
    const hit = (t, el) => M.damage.hurt(inst, t, 100, r, el, null, M.rng.createRng(1)).dmg;
    /* 50% asked, 40% the cap (data/elements.js HERO_RESIST_PM): 60 of 100; gear makes nobody weak, so the -50% ember is 0 */
    if (M.EL.heroElementPermille({ frost: 200 }, 'frost') !== 800) return 'a 20% frost resist does not take 20% off';
    /* the combat seam holds the cap itself, whatever profile a unit carries */
    if (M.EL.heroElementPermille({ frost: 900 }, 'frost') !== 600 || M.EL.heroElementPermille({ frost: -300 }, 'frost') !== 1000) return 'the seam reads a resist past the 40% cap or below 0: ' + M.EL.heroElementPermille({ frost: 900 }, 'frost');
    if (hit(plain, 'frost') !== 100 || hit(warm, 'frost') !== 60) return 'frost on a capped 40% resist: ' + hit(warm, 'frost') + ' (plain ' + hit(plain, 'frost') + ')';
    if (hit(warm, 'ember') !== 100) return 'gear made a hero weak to ember: ' + hit(warm, 'ember');
    if (hit(warm, null) !== 100 || hit(warm, 'physical') !== 100 || hit(warm, 'poison') !== 100) return 'a resist touched a physical or an unnamed element';
    const prof = M.EL.resistProfile({ frost: 900, ember: -2000, poison: 0, bogus: 100 });
    if (JSON.stringify(prof) !== '{"frost":400}' || M.EL.resistProfile({ frost: 0 }) !== null) return 'resistProfile does not clamp to HERO_RESIST_PM: ' + JSON.stringify(prof);
    /* gear sums it (combat.js equipmentStats), and a hero whose gear carries none has none */
    const items = { cape: { slot: 'cape', resistPm: { frost: 200 } }, boots: { slot: 'boots', resistPm: { frost: 100, ember: 50 } }, ring: { slot: 'ring' } };
    const eq = M.C.equipmentStats({ cape: 'cape', boots: 'boots', ring: 'ring' }, items);
    if (JSON.stringify(eq.resistPm) !== '{"ember":50,"frost":300}' || 'resistPm' in M.C.equipmentStats({ ring: 'ring' }, items)) return 'gear does not sum its resistPm: ' + JSON.stringify(eq.resistPm);
    /* THE SETTLE (browser closed): the snapshot's resistPm reaches the unit, and a group frost strike lands softer on it */
    return withSpells(M, [{ ...GROUP, cdMs: 4000 }], { rat: 't_group' }, () => {
      const a = member(M, 'a', { unitId: 1, seat: 0, hp: 5000, maxHp: 5000 }), b = member(M, 'b', { unitId: 2, seat: 1, hp: 5000, maxHp: 5000 });
      const snap = a.snapshot;
      a.snapshot = (st) => Object.assign(snap(st), { resistPm: { frost: 500 } });
      /* (set down in the east room, for three minutes: from the corridor the packs on the way are pulled first, packOnTheWay, and the
         room's rats cast too few strikes in 90 s for the resisting hero's top to show) */
      const fx = spanFixture(M, 11, { members: [a, b], spanMs: 180000, ground: EAST_ROOM_START() });
      const text = JSON.parse(runSpan(M, fx, []));
      const by = (u) => text.events.filter((e) => e.type === 'dmg' && e.ability === 't_group' && e.t === u).map((e) => e.amount);
      const A = by(1), B = by(2);
      const [, top] = topOf(M, 'rat', GROUP);
      if (!A.length || !B.length) return 'the span cast no group strike on both heroes (a ' + A.length + ', b ' + B.length + ')';
      /* the top through the hero's stance (both heroes play the same role, so the same stance), then half of it */
      const u1 = fx.world.units.find((u) => u.id === 1);
      const stanced = Math.floor((top * M.RS.HUNT_STANCES[u1.stance || 'balanced'].taken) / 1000);
      const cap = Math.floor((stanced * M.EL.heroElementPermille({ frost: 500 }, 'frost')) / 1000);
      if (Math.max(...A) > cap) return 'the resisting hero took ' + Math.max(...A) + ', over the capped share ' + cap + ' of the stanced top ' + stanced;
      if (Math.max(...B) <= Math.max(...A)) return 'the plain hero took no more than the resisting one: ' + JSON.stringify({ A, B });
      /* THE BROWSER'S PEER (viewed): a frozen row's snap reaches its engine member as it is (member.js frozenSide; the row is
         built by frozenOf, whose resistPm tests/hunt-live.mjs LV-SPELL plays against the server's commits) */
      const peer = M.memberMod.frozenSide({ key: 'p', seat: 1, unitId: 3, frozen: { hp: 10, maxHp: 10, maxMana: 0, regenPm: 1000, snap: { acc: 1, maxHit: 1, def: 0, armour: null, resistPm: { frost: 500 } }, hero: {} } });
      return JSON.stringify(peer.member.snapshot().resistPm) === '{"frost":500}' ? null : "a frozen peer's snapshot lost its resistPm";
    });
  },
  'physical-resist': (M) => {
    const D = M.DEL.HERO_RESIST_PM;
    if (D.physicalMax !== 100 || D.max !== 400) return 'the caps are not 10% physical under 40% an element: ' + JSON.stringify(D);
    const inst = fightOf(M, []);
    const r = mon(M, 10, 0, 14, 3, {});
    const plain = H(M, 1, 13, 3, 'tank');
    const legs = Object.assign(H(M, 2, 13, 4, 'tank'), { resistPm: M.EL.resistProfile({ physical: 30 }) });
    const over = Object.assign(H(M, 3, 12, 3, 'tank'), { resistPm: M.EL.resistProfile({ physical: 900, frost: 900 }) });
    const hit = (t, el, n) => M.damage.hurt(inst, t, n || 100, r, el, null, M.rng.createRng(1)).dmg;
    /* THE SEAM: a blow with no element reads the `physical` key; 3% off, and never past the 10% cap or below 0 */
    for (const none of [null, undefined, '', 'physical']) {
      if (M.EL.heroElementPermille({ physical: 30 }, none) !== 970) return 'a 3% physical resist does not take 3% off a blow whose element is ' + JSON.stringify(none);
    }
    if (M.EL.heroElementPermille({ physical: 900 }, null) !== 900 || M.EL.heroElementPermille({ physical: -300 }, null) !== 1000) return 'the seam reads a physical resist past the 10% cap or below 0: ' + M.EL.heroElementPermille({ physical: 900 }, null);
    if (M.EL.heroElementPermille({ physical: 100 }, 'frost') !== 1000 || M.EL.heroElementPermille({ frost: 400 }, null) !== 1000) return 'physical resistance and an element\'s read each other';
    if (M.EL.heroElementPermille({ physical: 100 }, 'bogus') !== 1000) return 'an unknown element was read as physical';
    /* THE BLOW (damage.js hurt, through targeting.js elementOn and mitigation.js mitigate): a swing and a bleed tick alike */
    if (hit(plain, null) !== 100 || hit(legs, null) !== 97 || hit(legs, 'physical') !== 97) return 'a 100 swing on 3% physical resist: ' + hit(legs, null) + ' / ' + hit(legs, 'physical') + ' (plain ' + hit(plain, null) + ')';
    if (hit(over, null) !== 90) return 'a 90% physical resist is not held to the 10% cap: ' + hit(over, null);
    if (hit(over, 'frost') !== 60 || hit(legs, 'frost') !== 100 || hit(legs, 'ember') !== 100) return 'physical resistance touched an elemental blow, or moved an element\'s 40% cap';
    /* a monster is never read through a hero's profile */
    if (hit(Object.assign(mon(M, 11, 0, 14, 5, {}), { resistPm: { physical: 100 } }), null, 100) !== hit(mon(M, 12, 0, 14, 6, {}), null, 100)) return 'a monster carrying resistPm took less';
    /* THE PROFILE: physical is kept under its own cap, after the elements (one JSON on both runtimes) */
    const prof = M.EL.resistProfile({ physical: 900, frost: 900, bogus: 5 });
    if (JSON.stringify(prof) !== '{"frost":400,"physical":100}' || M.EL.resistProfile({ physical: 0 }) !== null || M.EL.resistProfile({ physical: -50 }) !== null) return 'resistProfile does not hold physical to its cap: ' + JSON.stringify(prof);
    /* GEAR SUMS IT, AND FOUR PIECES OF 3% AND MORE STOP AT 10% */
    const items = { legs: { slot: 'pants', resistPm: { physical: 30 } }, boots: { slot: 'boots', resistPm: { physical: 30 } }, belt: { slot: 'belt', resistPm: { physical: 30 } }, shield: { slot: 'shield', resistPm: { physical: 30, ember: 100 } } };
    const two = M.C.equipmentStats({ pants: 'legs', boots: 'boots' }, items), four = M.C.equipmentStats({ pants: 'legs', boots: 'boots', belt: 'belt', shield: 'shield' }, items);
    if (JSON.stringify(two.resistPm) !== '{"physical":60}' || JSON.stringify(four.resistPm) !== '{"ember":100,"physical":100}') return 'gear does not sum physical resistance to the cap: ' + JSON.stringify([two.resistPm, four.resistPm]);
    /* KRELL'S TWO PIECES AS THEY SHIP (the Hold's pack reads the designer's rows): worn together, 6.5% fire and 3% physical */
    const worn = M.C.equipmentStats({ shield: 'krells_tollgate', pants: 'banded_legguards' }, M.ITEMS);
    if (JSON.stringify(worn.resistPm) !== '{"ember":65,"physical":30}') return 'Krell\'s Tollgate and the Banded Legguards do not read 6.5% fire and 3% physical when worn: ' + JSON.stringify(worn.resistPm);
    if (worn.guardB !== M.C.equipmentStats({ shield: 'krells_tollgate' }, M.ITEMS).guardB || !(worn.guardB >= 15)) return 'the Tollgate\'s guard 15 is not read: ' + worn.guardB;
    /* THE SETTLE (browser closed): the same span on the same dice twice, hero a bare and then with physical resistance past the cap. The
       resistance draws no dice, so up to and including a's first landed swing the two spans are one fight: that blow lands 10% lighter. */
    const span = (resist) => {
      const a = member(M, 'a', { unitId: 1, seat: 0, hp: 5000, maxHp: 5000 }), b = member(M, 'b', { unitId: 2, seat: 1, hp: 5000, maxHp: 5000 });
      if (resist) { const snap = a.snapshot; a.snapshot = (st) => Object.assign(snap(st), { resistPm: resist }); }
      const fx = spanFixture(M, 11, { members: [a, b], spanMs: 90000 });
      return JSON.parse(runSpan(M, fx, [])).events.filter((e) => e.type === 'dmg' && e.t === 1 && !e.element && e.ability === 'basic');
    };
    const bare = span(null), held = span({ physical: 500 });
    if (!bare.length || !held.length) return 'the span landed no swing on hero a (bare ' + bare.length + ', resisting ' + held.length + ')';
    const big = bare.findIndex((e) => e.amount >= 10);
    if (big < 0) return 'no swing of 10 or more landed on the bare hero, so 10% is not readable: ' + JSON.stringify(bare.slice(0, 5).map((e) => e.amount));
    for (let i = 0; i <= big; i++) {
      const want = Math.max(1, Math.floor((bare[i].amount * 900) / 1000));
      if (!held[i] || held[i].atMs !== bare[i].atMs || held[i].amount !== want) return 'swing ' + i + ' on the resisting hero: ' + JSON.stringify(held[i] && [held[i].atMs, held[i].amount]) + ', the bare one took ' + JSON.stringify([bare[i].atMs, bare[i].amount]) + ' so 10% off is ' + want;
    }
    /* THE BROWSER'S PEER (viewed): a frozen row's snap reaches its engine member with its physical resistance (member.js frozenSide) */
    const peer = M.memberMod.frozenSide({ key: 'p', seat: 1, unitId: 3, frozen: { hp: 10, maxHp: 10, maxMana: 0, regenPm: 1000, snap: { acc: 1, maxHit: 1, def: 0, armour: null, resistPm: { physical: 30 } }, hero: {} } });
    return JSON.stringify(peer.member.snapshot().resistPm) === '{"physical":30}' ? null : "a frozen peer's snapshot lost its physical resistance";
  },
  'shield-braces-marked': (M) => {
    /* the same fight twice on the same dice, the tank's shield worn and not: a marked hit lands SHIELD_BRACE lighter, a group one the same */
    const play = (row, shield) => withSpells(M, [row], { rat: row.id }, () => {
      const k = H(M, 1, 13, 3, 'tank');
      if (shield) k.shieldWorn = true;
      const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 9999, maxHp: 9999, swingLeftMs: 99999 });
      const inst = fightOf(M, [k, r]);
      const sc = recorder(M, 12);
      for (let i = 0; i <= 25; i++) { sc.atMs = i * 100; M.movement.occupancy(inst); M.spells.castSpells(inst, sc); M.spells.dropCasts(inst, sc); }
      return of(sc, 'dmg').filter((e) => e.ability === row.id).map((e) => e.amount);
    });
    const [bare] = play(RING, false), [braced] = play(RING, true);
    if (!bare || braced !== Math.max(1, Math.floor((bare * (1000 - M.MS.SHIELD_BRACE.markedPm)) / 1000))) return 'a shield took ' + bare + ' to ' + braced + ' on a marked hit';
    const [g0] = play({ ...GROUP, element: null }, false), [g1] = play({ ...GROUP, element: null }, true);
    if (!g0 || g0 !== g1) return 'a shield braced a group spell: ' + g0 + ' to ' + g1;
    /* THE SETTLE carries the member's worn shield to its unit (combat-sim.js syncUnit): the same span with and without it, the
       first marked hit on that hero lands lighter with it (everything before it is the same dice) */
    return withSpells(M, [{ ...RING, windupMs: 1600, cdMs: 6000 }], { rat: 't_ring' }, () => {
      const first = (shield) => {
        const fx = spanFixture(M, 7, { members: [member(M, 'a', { unitId: 1, seat: 0, shield, hp: 5000, maxHp: 5000 }), member(M, 'b', { unitId: 2, seat: 1, hp: 5000, maxHp: 5000 })] });
        const e = JSON.parse(runSpan(M, fx, [])).events.find((x) => x.type === 'dmg' && x.ability === 't_ring' && x.t === 1);
        return e ? e.amount : null;
      };
      const off = first(false), on = first(true);
      return off !== null && on !== null && on < off ? null : 'the settle did not brace the worn shield: ' + off + ' bare, ' + on + ' with it';
    });
  },
  /* THE DEFENSE BOUND AND A SPELL (lane/b-area-set; hr_hunt_apply_member's v_def prices every foe at one BLOCK every swing interval). A spell's
     landing on a shield tank is a blow taken at the PLAIN rate, braced or not, never a block's; and a monster casting as fast as a row may be
     written (the least windup, two spells back to back) with every swing between them blocked still earns the tank no more Defense XP than
     that bound's rate. The generator's refusal and the catalogue's self-check hold the same line (tools/gen-hunt-sessions.mjs). */
  'spell-trains-defense-plain': (M) => {
    const CX = M.coreModel.COMBAT_XP, tick = M.C.COMBAT_BALANCE.tickMs, least = M.MS.SPELL_BOUNDS.windupMs[0];
    if (!(least * CX.blockMult >= tick)) return 'the least windup ' + least + ' x blockMult ' + CX.blockMult + ' is under the swing interval ' + tick;
    const lv = M.monLevelOf(M.MONSTERS.rat), plain = (lv * CX.defenseXpPerLevelPermille) / 1000;
    const SPAN = 60000;
    /* One rat that never falls on a shield tank it can never land a swing on (every swing a block), casting two spells of the least windup
       on cooldown cdMs: back to back at the shortest a row may have, and at longer ones where its swings fall between its casts. */
    const play = (cdMs) => {
      const row = (id, shape) => ({ id, n: 'Test ' + id, shape, ...(shape === 'ring' ? { r: 1 } : {}), range: 1, windupMs: least, cdMs, hitPm: 1000, element: null });
      const rows = [row('t_fast_ring', 'ring'), row('t_fast_group', 'group')];
      return withSpells(M, rows, { rat: rows.map((r) => r.id) }, () => {
        const bad = rows.flatMap((r) => M.MS.validateSpell(r, r.id));
        if (bad.length) return { why: 'the row is no valid row: ' + bad[0] };
        const k = H(M, 1, 13, 3, 'tank', { hp: 999999, maxHp: 999999, def: 100000 });
        k.shieldWorn = true;
        const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 999999, maxHp: 999999 });
        const inst = fightOf(M, [k, r]);
        const sc = recorder(M, 21);
        for (let i = 0; i < SPAN / 100; i++) { sc.atMs = i * 100; M.movement.occupancy(inst); M.damage.resolveAttacks(inst, sc); M.spells.castSpells(inst, sc); M.spells.dropCasts(inst, sc); }
        const got = { defense: 0 };
        const members = new Map([[1, { armoured: true, shield: true, family: 'sword', state: { stats: {} }, hs: { tally: {} }, fx: { addXp: (skill, n) => { got[skill] = (got[skill] || 0) + n; } }, bonus: () => 0, weakness: () => ({ dropMult: 1 }) }]]);
        M.rewards.rewardSwing(members, sc.events, inst.world, { rng: null });
        const hits = of(sc, 'dmg').filter((e) => e.t === 1);
        return { spells: hits.filter((e) => M.MS.spellRow(e.ability)), swings: hits.filter((e) => !M.MS.spellRow(e.ability)).length,
          blocks: of(sc, 'miss').filter((e) => e.t === 1 && e.dodge !== true).length, defense: got.defense };
      });
    };
    /* the settle's term for the same span and this one foe: a block every swing interval, one interval of slack */
    const bound = (Math.floor(SPAN / tick) + 1) * plain * CX.blockMult;
    for (const cdMs of [M.MS.SPELL_BOUNDS.cdMs[0], 3500, 5000, 7300]) {
      const x = play(cdMs);
      if (x.why) return x.why;
      if (x.spells.length < 8 || !x.spells.some((e) => e.ability === 't_fast_ring') || !x.spells.some((e) => e.ability === 't_fast_group')) return 'cooldown ' + cdMs + ': the fixture landed ' + x.spells.length + ' spell hits: it proves nothing';
      /* (two spells at 3.5 s leave the rat no time to swing: it only casts. From 5 s its blocked swings fall between its casts.) */
      if (cdMs >= 5000 && !(x.blocks > 3)) return 'cooldown ' + cdMs + ': the rat blocked ' + x.blocks + ' swings between its casts: the fixture proves nothing';
      /* each spell landing pays the plain rate once, whatever the shield did to its damage */
      const want = plain * (x.spells.length + x.swings) + plain * CX.blockMult * x.blocks;
      if (Math.abs(x.defense - want) > 1e-6) return 'cooldown ' + cdMs + ': the tank earned ' + x.defense + ' Defense XP for ' + x.spells.length + ' spell hits, ' + x.swings + ' swings and ' + x.blocks + ' blocks, want ' + want + ' (a spell hit pays the plain rate)';
      if (!(x.defense <= bound)) return 'cooldown ' + cdMs + ': one caster paid ' + x.defense + ' Defense XP in ' + SPAN / 1000 + ' s (' + x.spells.length + ' spell hits, ' + x.blocks + ' blocks), over the settle\'s ' + bound + ' for one foe';
    }
    return null;
  },
  'two-spells-own-cooldowns': (M) => withSpells(M, [RING, { ...GROUP, windupMs: 1600, cdMs: 10000 }], { rat: ['t_ring', 't_group'] }, () => {
    const k = H(M, 1, 13, 3, 'tank', { hp: 99999, maxHp: 99999 });
    const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 9999, maxHp: 9999 });
    const inst = fightOf(M, [k, r]);
    const sc = recorder(M, 13);
    for (let i = 0; i <= 130; i++) { sc.atMs = i * 100; M.movement.occupancy(inst); M.damage.resolveAttacks(inst, sc); M.spells.castSpells(inst, sc); M.spells.dropCasts(inst, sc); }
    /* the list's first ready spell starts; the second waits out the first's windup; each keeps its own cooldown from its start */
    const got = of(sc, 'spell').map((e) => e.spell + '@' + e.atMs).join(' ');
    return got.startsWith('t_ring@0 t_group@2500 t_ring@12000') ? null : 'two spells on one monster cast ' + got;
  }),
  'split-parity': (M) => withSpells(M, [{ ...RING, cdMs: 6000 }, BLAST], { rat: 't_ring', slime: 't_blast' }, () => {
    const one = runSpan(M, spanFixture(M, 7), []);
    const ev = JSON.parse(one).events.filter((e) => e.type === 'spell');
    if (ev.length < 2) return 'the fixture cast ' + ev.length + ' spell(s): the parity proves nothing';
    /* a window ends at the first swing boundary at or past its cut: a cut 1 ms after a cast starts ends the window inside
       a windup longer than the swing (the ring's 2.4 s), so the stored world carries the live cast; the fixed LCG cuts besides */
    const inside = ev.slice(0, 4).map((e) => e.atMs + 1);
    if (!ev.some((e) => e.ms > M.C.COMBAT_BALANCE.tickMs)) return 'no cast outlasts a swing: no cut can fall inside a windup';
    let s = 99; const lcg = [];
    for (let i = 0; i < 9; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; lcg.push(T0 + 1 + (s % 59998)); }
    const cut = runSpan(M, spanFixture(M, 7), inside.concat(lcg));
    return cut === one ? null : 'a span cut inside windups differs from the one span';
  }),
  /* THE FIRST CAST IS STAGGERED (Tyler 2026-11-08: a pack must not open with every cast at once and repeat in step; lane/d-spell-tuning).
     Four casters join one fight in the same sub-step. Each waits its own drawn share of the cooldown, so the pack's first casts are spread,
     none later than the cooldown, and each caster's second comes one cooldown after its first. The same seed plays the same waits (the
     settle is replayable), another seed plays others, a caster out of the fight forgets its wait, and a span cut anywhere (the browser
     closed, the world stored between settles) is the one span (the wait is the persisted cooldown). No cap: all four cast. */
  'first-cast-staggered': (M) => {
    const SPAN = M.MS.SPELL_STAGGER.spanPm;
    if (SPAN !== 1000) return 'the shipped span is ' + SPAN + ' permille of the cooldown, and this case is written for the whole of it';
    const G = { ...GROUP, cdMs: 10000 };
    if (M.MS.firstCastSteps(G) !== 100 || M.MS.firstCastSteps({ cdMs: 2050 }) !== 20) return 'firstCastSteps is not floor(cdMs x spanPm / 1000 / stepMs)';
    const play = (seed, steps, lose) => withSpells(M, [G], { rat: 't_group' }, () => {
      const k = H(M, 1, 13, 3, 'tank', { hp: 99999, maxHp: 99999 });
      const rats = [[10, 14, 3], [11, 12, 3], [12, 13, 2], [13, 13, 4]].map(([id, x, y]) => mon(M, id, 0, x, y, { target: 1, hp: 9999, maxHp: 9999 }));
      const inst = fightOf(M, [k, ...rats]);
      const sc = recorder(M, seed);
      for (let i = 0; i <= steps; i++) {
        sc.atMs = i * 100;
        if (lose && i === lose) { rats[0].target = null; }
        if (lose && i === lose + 1) { if (rats[0].spellCds !== null) return { why: 'a caster out of the fight kept its waits: ' + JSON.stringify(rats[0].spellCds) }; rats[0].target = 1; }
        M.movement.occupancy(inst); M.damage.resolveAttacks(inst, sc); M.spells.castSpells(inst, sc); M.spells.dropCasts(inst, sc);
      }
      const by = {};
      for (const e of of(sc, 'spell')) (by[e.u] = by[e.u] || []).push(e.atMs);
      return { by, rats };
    }, SPAN);
    const a = play(21, 260);
    const firsts = [10, 11, 12, 13].map((id) => (a.by[id] || [])[0]);
    if (firsts.some((t) => !Number.isInteger(t))) return 'a caster of the four never cast (no cap on casts): ' + JSON.stringify(a.by);
    if (new Set(firsts).size < 3) return 'the pack opened in step: first casts at ' + firsts.join(', ');
    if (Math.max(...firsts) > G.cdMs) return 'a first cast waited past its cooldown: ' + firsts.join(', ');
    if (Math.max(...firsts) - Math.min(...firsts) < 2000) return 'the first casts sit within 2 s of each other: ' + firsts.join(', ');
    for (const id of [10, 11, 12, 13]) {
      const t = a.by[id];
      if (t.length < 2 || t[1] - t[0] !== G.cdMs) return 'caster ' + id + ' cast at ' + t.join(', ') + ': its second is not one cooldown after its first';
    }
    if (JSON.stringify(play(21, 260).by) !== JSON.stringify(a.by)) return 'the same seed played other waits: the settle is not replayable';
    if (JSON.stringify(play(22, 260).by) === JSON.stringify(a.by)) return 'another seed played the same waits: they are not drawn';
    /* a caster that leaves the fight forgets its wait and draws again as it joins the next */
    const b = play(21, 260, 3);
    if (b.why) return b.why;
    if (!b.rats[0].spellCds) return 'a caster back in the fight drew no first cast';
    /* BOTH PATHS: the span in one piece, and cut inside windups and at fixed instants (each cut stores the world and reads it back, as the
       server does between settles with the browser closed), play the same events with the wait on */
    return withSpells(M, [{ ...RING, cdMs: 6000 }, BLAST], { rat: 't_ring', slime: 't_blast' }, () => {
      /* (the party set down in the east room, for two minutes: from the corridor its walk is pulled by the packs on the way, packOnTheWay,
         and the casters it meets first fall before a second spell in one) */
      const one = runSpan(M, spanFixture(M, 7, { ground: EAST_ROOM_START(), spanMs: 120000 }), []);
      const ev = JSON.parse(one).events.filter((e) => e.type === 'spell');
      if (ev.length < 2) return 'the staggered fixture cast ' + ev.length + ' spell(s): the parity proves nothing';
      let s = 7; const cuts = ev.slice(0, 4).map((e) => e.atMs + 1);
      for (let i = 0; i < 9; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; cuts.push(T0 + 1 + (s % 119998)); }
      return runSpan(M, spanFixture(M, 7, { ground: EAST_ROOM_START(), spanMs: 120000 }), cuts) === one ? null : 'a staggered span cut between settles differs from the one span';
    }, SPAN);
  },
  'no-spell-no-trace': (M) => {
    const fx = spanFixture(M, 7);
    const text = JSON.parse(runSpan(M, fx, [T0 + 31337]));
    if (text.events.some((e) => e.type === 'spell' || e.type === 'spell_end')) return 'a span with no spell row cast one';
    return fx.world.units.some((u) => u.cast !== null || u.spellCds !== null) ? 'a unit carries a cast or a cooldown with no spell row' : null;
  },
  /* THE SWITCH (data/monster-spells.js SPELL_SWITCH; lane/b-area-set): one row turns every monster's spells off. Off, a ground whose
     monsters list spells plays byte for byte the span it plays with no spell row at all; the rows are still named (spellsOf: the design's
     guards and the wiki read on); and a cast winding up as it goes off lands nothing. */
  'switch-off-no-cast': (M) => {
    const bare = runSpan(M, spanFixture(M, 7), [T0 + 31337]);
    return withSpells(M, [{ ...RING, cdMs: 6000 }, BLAST], { rat: 't_ring', slime: 't_blast' }, () => {
      const on = runSpan(M, spanFixture(M, 7), [T0 + 31337]);
      if (on === bare || !JSON.parse(on).events.some((e) => e.type === 'spell')) return 'the fixture casts nothing with the switch on: it proves nothing';
      M.MS.SPELL_SWITCH.live = false;
      const off = runSpan(M, spanFixture(M, 7), [T0 + 31337]);
      if (off !== bare) return 'with the switch off a ground whose monsters list spells does not play the no-spell span';
      if (M.MS.castsOf(M.MONSTERS.rat).length || M.MS.spellsOf(M.MONSTERS.rat).join() !== 't_ring') return 'off, the rat casts ' + M.MS.castsOf(M.MONSTERS.rat) + ' and lists ' + M.MS.spellsOf(M.MONSTERS.rat);
      /* a windup in flight as the switch goes off: dropped where it stands, nobody struck */
      M.MS.SPELL_SWITCH.live = true;
      const k = H(M, 1, 13, 3, 'tank');
      const r = mon(M, 10, 0, 14, 3, { target: 1, hp: 9999, maxHp: 9999, swingLeftMs: 99999 });
      const inst = fightOf(M, [k, r]);
      const sc = recorder(M, 31);
      const step = (i) => { sc.atMs = i * 100; M.movement.occupancy(inst); M.spells.castSpells(inst, sc); M.spells.dropCasts(inst, sc); };
      for (let i = 0; i <= 5; i++) step(i);
      if (!r.cast) return 'the rat started no cast: the fixture proves nothing';
      M.MS.SPELL_SWITCH.live = false;
      for (let i = 6; i <= 40; i++) step(i);
      const ends = of(sc, 'spell_end');
      if (r.cast || ends.length !== 1 || ends[0].why !== 'reset' || ends[0].hits !== 0 || of(sc, 'dmg').length) return 'a windup in flight as the switch went off: ' + JSON.stringify(ends) + ', ' + of(sc, 'dmg').length + ' hit(s)';
      return of(sc, 'spell').length === 1 ? null : 'the rat started ' + of(sc, 'spell').length + ' casts, one of them with the switch off';
    });
  },
};

const S = 'src/core/hunt/monster-spells.js';
const mutants = [
  { name: 'a casting monster still swings', case: 'telegraph-then-land', edits: [['src/core/hunt/damage.js', '    if (u.cast) continue;\n    if (u.swingLeftMs > 0 || !Number.isInteger(u.target)) continue;', '    if (u.swingLeftMs > 0 || !Number.isInteger(u.target)) continue;']] },
  { name: 'a casting monster walks', case: 'telegraph-then-land', edits: [['src/core/hunt/movement.js', '    if (u.cast) continue;\n    stepUnit(inst, u, sc);', '    stepUnit(inst, u, sc);']] },
  { name: 'the landing leaves the swing clock', case: 'telegraph-then-land', edits: [[S, '  u.cast = null;\n  restart(u, inst);\n', '  u.cast = null;\n']] },
  { name: 'the cooldown is never set', case: 'telegraph-then-land', edits: [[S, '  u.spellCds = Object.assign({}, u.spellCds || {}, { [id]: spellCdOf(u, id, sp.cdMs) });\n', '']] },
  { name: 'a spell hit on a shield-holder pays the block rate', case: 'spell-trains-defense-plain', edits: [['src/core/hunt-rewards.js', 'const d = hit ? defenseXp(hit, unitOf(ev.u), false, ctx) : 0;', "const d = hit ? defenseXp(hit, unitOf(ev.u), !!ev.ability && ev.ability !== 'basic', ctx) : 0;"]] },
  { name: 'a casting monster swings through its windup (its blows outrun the Defense bound)', case: 'spell-trains-defense-plain', edits: [['src/core/hunt/damage.js', '    if (u.cast) continue;\n    if (u.swingLeftMs > 0 || !Number.isInteger(u.target)) continue;', '    if (u.swingLeftMs > 0 || !Number.isInteger(u.target)) continue;']] },
  { name: 'the least windup falls under the swing interval over the block multiple', case: 'spell-trains-defense-plain', edits: [['src/data/monster-spells.js', 'export const FAIR_WARNING = Object.freeze({ baseMs: 1200, perRadiusMs: 400 });', 'export const FAIR_WARNING = Object.freeze({ baseMs: 800, perRadiusMs: 400 });']] },
  { name: 'a boss can be interrupted without end', case: 'boss-two-in-a-row', edits: [[S, '  if (u.cast.firm === true) return false;\n', '']] },
  { name: 'every monster is firm', case: 'boss-two-in-a-row', edits: [[S, "if ((rowOf(inst, u.kind) || {}).boss === true) setStopped", 'setStopped']] },
  { name: 'a boss is firm for good', case: 'boss-two-in-a-row', edits: [[S, '  if (!hasCounter(sp) && !parried) setStopped(u, 0);\n', '']] },
  { name: 'a Parry starts the count again', case: 'boss-two-in-a-row', edits: [[S, 'if (!hasCounter(sp) && !parried) setStopped', 'if (!hasCounter(sp)) setStopped']] },
  { name: 'a hurt boss without a target forgets the count', case: 'boss-two-in-a-row', edits: [[S, 'u.spellCds = outWaits(u); continue;', 'u.spellCds = null; continue;']] },
  { name: 'a boss that healed whole keeps the count', case: 'boss-two-in-a-row', edits: [[S, 'stoppedOf(u) && u.hp < u.maxHp ?', 'stoppedOf(u) ?']] },
  { name: 'a boss back in the fight skips its first waits', case: 'boss-two-in-a-row', edits: [[S, '{ ...firstCasts(sc, list, mrow), [STOPPED]: -stoppedOf(u) }', '{ [STOPPED]: -stoppedOf(u) }']] },
  { name: 'the count runs out as a wait does', case: 'boss-two-in-a-row', edits: [[S, 'k === STOPPED ? ms : ms - sc.dtMs', 'ms - sc.dtMs']] },
  { name: 'the screen is not told', case: 'boss-two-in-a-row', edits: [[S, "...(sp.hides ? { hide: true } : {}), ...firm }));", "...(sp.hides ? { hide: true } : {}) }));"]] },
  { name: 'one cooldown for every spell', case: 'two-spells-own-cooldowns', edits: [[S, '      if (u.spellCds && u.spellCds[id] > 0) continue;', '      if (u.spellCds) continue;']] },
  { name: 'a monster casts only its first spell', case: 'two-spells-own-cooldowns', edits: [[S, '    for (const id of list) {', '    for (const id of list.slice(0, 1)) {']] },
  { name: 'no brace', case: 'shield-braces-marked', edits: [[S, 'marked(sp) && h.shieldWorn === true ? braced : plain', 'plain']] },
  { name: 'the settle never carries the worn shield', case: 'shield-braces-marked', edits: [['src/core/combat-sim.js', '  if (m.shield === true) u.shieldWorn = true; else if (u.shieldWorn) u.shieldWorn = undefined;\n', '']] },
  { name: 'a shield braces a group spell too', case: 'shield-braces-marked', edits: [[S, 'marked(sp) && h.shieldWorn === true ? braced : plain', 'h.shieldWorn === true ? braced : plain']] },
  { name: 'a brace of nothing', case: 'shield-braces-marked', edits: [['src/data/monster-spells.js', 'export const SHIELD_BRACE = Object.freeze({ markedPm: 300 });', 'export const SHIELD_BRACE = Object.freeze({ markedPm: 0 });']] },
  { name: 'the cooldown runs from the landing', case: 'telegraph-then-land', edits: [[S, '  u.cast = null;\n  restart(u, inst);\n', '  u.cast = null;\n  u.spellCds = Object.assign({}, u.spellCds || {}, { [id]: sp.cdMs });\n  restart(u, inst);\n']] },
  { name: 'the hit has no roll range (always its top)', case: 'rows-and-formulas', edits: [['src/data/monster-spells.js', 'export const SPELL_ROLL = Object.freeze({ lowPm: 500 });', 'export const SPELL_ROLL = Object.freeze({ lowPm: 1000 });']] },
  { name: 'the windup is skipped', case: 'telegraph-then-land', edits: [[S, '  const ms = slowedWindup(u, sp.windupMs, inst);', '  const ms = 100;']] },
  { name: 'a fair warning of a flat 1.2 s', case: 'rows-and-formulas', edits: [['src/data/checks/monster-spells.js', '  return FAIR_WARNING.baseMs + FAIR_WARNING.perRadiusMs * (r - 1);', '  return FAIR_WARNING.baseMs;']] },
  { name: "the screen's mark lands on its own clock", case: 'telegraph-then-land', edits: [['src/core/hunt/marks.js', 'landsAtMs: ev.atMs + ev.ms };', 'landsAtMs: ev.atMs + 2000 };']] },
  { name: "the screen's mark keeps the walls", case: 'shapes', edits: [['src/core/hunt/marks.js', '  return { caster: ev.u, spell: ev.spell, tiles: tilesOf(s, grid),', '  return { caster: ev.u, spell: ev.spell, tiles: tilesOf(s),']] },
  { name: 'a ring covers its caster', case: 'shapes', edits: [['src/core/hunt/shapes.js', "    case 'ring': return d >= 1 && d <= s.r;", "    case 'ring': return d <= s.r;"]] },
  { name: 'a cone of 180 degrees', case: 'shapes', edits: [['src/core/hunt/shapes.js', '      return dot > 0 && 2 * dot * dot >= (rx * rx + ry * ry) * (s.dx * s.dx + s.dy * s.dy);', '      return dot >= 0;']] },
  { name: 'a line on the 8 ways only', case: 'shapes', edits: [['src/core/hunt/shapes.js', '  return [s.ox + rdiv(k * s.dx, d), s.oy + rdiv(k * s.dy, d)];', '  return [s.ox + Math.sign(s.dx) * k, s.oy + Math.sign(s.dy) * k];']] },
  { name: 'drawn tiles keep the walls', case: 'shapes', edits: [['src/core/hunt/shapes.js', "if (covers(s, x, y) && (!grid || walkable(grid, x, y))) out.push([x, y]);", 'if (covers(s, x, y)) out.push([x, y]);']] },
  { name: 'a radius 3 passes the bounds', case: 'shapes', edits: [['src/data/shape-kinds.js', 'r: Object.freeze([1, 2]),', 'r: Object.freeze([1, 3]),']] },
  { name: 'a killed caster still lands', case: 'dropped', edits: [[S, "const outOf = (u) => (!u.alive ? 'killed' : ", "const outOf = (u) => (false ? 'killed' : "]] },
  { name: 'a reset caster still lands', case: 'dropped', edits: [[S, " : !Number.isInteger(u.target) ? 'reset' : null);", ' : null);']] },
  { name: 'the drop hook does nothing (the mark closes a sub-step late)', case: 'dropped', edits: [[S, '    const why = outOf(u);\n    if (why) drop(inst, u, sc, why);\n', '']] },
  { name: 'a Chill does not stretch the windup', case: 'chill-slows', edits: [[S, '  const ms = slowedWindup(u, sp.windupMs, inst);', '  const ms = sp.windupMs;']] },
  { name: 'a Chill does not stretch the swing', case: 'chill-slows', edits: [['src/core/hunt/damage.js', 'export function restart(u, inst) { u.swingLeftMs = slowed(u, quickened(u, COMBAT_BALANCE.tickMs), inst); }', 'export function restart(u, inst) { u.swingLeftMs = COMBAT_BALANCE.tickMs; }']] },
  { name: 'a Silenced caster starts its spell', case: 'silenced-starts-nothing', edits: [[S, '      if (hushed && !hasCounter(sp)) continue;\n', '']] },
  { name: 'Silenced stops a windup already started', case: 'silenced-starts-nothing', edits: [[S, '    if (u.cast) {\n      u.cast.left = Math.max(0, u.cast.left - sc.dtMs);', "    if (u.cast && hasEffect(u, 'silence')) { drop(inst, u, sc, 'reset'); continue; }\n    if (u.cast) {\n      u.cast.left = Math.max(0, u.cast.left - sc.dtMs);"]] },
  { name: 'a Chill that outlasts its 4 s', case: 'chill-slows', edits: [['src/data/statuses.js', 'durationMs: 4000, maxStacks: 1, slowPm: 300', 'durationMs: 40000, maxStacks: 1, slowPm: 300']] },
  { name: 'a ranged hero holds on a mark', case: 'ranged-off-melee-holds', edits: [['src/core/hunt/roles.js', '      if (marked) stepOff(inst, h, mons, marked);\n', '']] },
  { name: 'a ranged hero held in melee steps off anyway', case: 'ranged-off-melee-holds', edits: [['src/core/hunt/roles.js', '  if (heldInMelee(h, mons)) return false;\n', '']] },
  { name: 'the strike lands on every hero whatever the mark', case: 'ranged-off-melee-holds', edits: [[S, "isEnemy(u, h) && h.alive && covers(s, h.x, h.y)", "isEnemy(u, h) && h.alive"]] },
  { name: 'Melee steps off too', case: 'ranged-off-melee-holds', edits: [['src/core/hunt/roles.js', "    if (row.tank || standsFront(inst, h)) tankPos(inst, h, mons);\n    else if (row.melee) meleePos(inst, h, mons);\n    else {", '    if (false) tankPos(inst, h, mons);\n    else if (false) meleePos(inst, h, mons);\n    else {']] },
  { name: 'a spot may stand on a mark', case: 'spots-avoid-marks', edits: [['src/core/hunt/roles.js', ' && !beside(x, y)\n    && !(marked && marked(x, y));', ' && !beside(x, y);']] },
  { name: 'a group strike marks the ground', case: 'spots-avoid-marks', edits: [['src/core/hunt/marks.js', "const groundOf = (m) => { const s = castShape(m); return s && s.kind !== 'group' ? s : null; };", 'const groundOf = (m) => castShape(m);']] },
  { name: 'a group strike hits only its target\'s tile', case: 'group-strikes-all', edits: [['src/core/hunt/shapes.js', "    case 'group': return true;", "    case 'group': return d === 0;"]] },
  { name: 'enemy_casting reads only ground marks', case: 'group-strikes-all', edits: [['src/core/hunt/marks.js', "    if (s ? heroes.some((h) => h && covers(s, h.x, h.y)) : strikesAt(m, heroes)) out.push(m);", "    if (groundOf(m) ? heroes.some((h) => h && covers(s, h.x, h.y)) : strikesAt(m, heroes)) out.push(m);"]] },
  { name: 'a hero ignores its resistance', case: 'resist-takes-less', edits: [['src/core/hunt/targeting.js', ': heroElementPermille(unit.resistPm, element));', ': 1000);']] },
  { name: 'the settle never carries resistPm to the unit', case: 'resist-takes-less', edits: [['src/core/worn-effects.js', 'for (const r of ON_UNIT) u[r.name]', "for (const r of ON_UNIT) if (r.name !== 'resistPm') u[r.name]"]] },
  { name: 'a resist past the 40% cap', case: 'resist-takes-less', edits: [['src/data/elements.js', 'export const HERO_RESIST_PM = Object.freeze({ min: 0, max: 400, physicalMax: 100 });', 'export const HERO_RESIST_PM = Object.freeze({ min: -1000, max: 750, physicalMax: 100 });']] },
  { name: 'the combat seam reads past the cap', case: 'resist-takes-less', edits: [['src/core/elements.js', '  return Number.isFinite(v) ? 1000 - Math.min(heroResistCap(key), Math.max(HERO_RESIST_PM.min, v)) : 1000;', '  return Number.isFinite(v) ? 1000 - v : 1000;']] },
  { name: 'the hook is gone: a blow with no element reads no resistance', case: 'physical-resist', edits: [['src/core/elements.js', '  const key = element ? element : PHYSICAL;', '  const key = element;']] },
  { name: 'only an unnamed blow is physical (a bleed tick says `physical`)', case: 'physical-resist', edits: [['src/core/elements.js', "  if (!resistPm || !(key === PHYSICAL || isElement(key)) || !Object.prototype.hasOwnProperty.call(resistPm, key)) return 1000;", "  if (!resistPm || !(!element || isElement(key)) || !Object.prototype.hasOwnProperty.call(resistPm, key)) return 1000;"]] },
  { name: 'physical resistance shares the elements\' 40% cap', case: 'physical-resist', edits: [['src/data/elements.js', 'export const heroResistCap = (key) => (key === PHYSICAL ? HERO_RESIST_PM.physicalMax : HERO_RESIST_PM.max);', 'export const heroResistCap = (key) => HERO_RESIST_PM.max;']] },
  { name: 'the physical cap is raised to 40%', case: 'physical-resist', edits: [['src/data/elements.js', 'export const HERO_RESIST_PM = Object.freeze({ min: 0, max: 400, physicalMax: 100 });', 'export const HERO_RESIST_PM = Object.freeze({ min: 0, max: 400, physicalMax: 400 });']] },
  { name: 'the profile drops the physical key', case: 'physical-resist', edits: [['src/data/elements.js', 'export const HERO_RESIST_KEYS = Object.freeze([...ELEMENTS, PHYSICAL]);', 'export const HERO_RESIST_KEYS = Object.freeze([...ELEMENTS]);']] },
  { name: 'the combat seam reads physical past its cap', case: 'physical-resist', edits: [['src/core/elements.js', '  return Number.isFinite(v) ? 1000 - Math.min(heroResistCap(key), Math.max(HERO_RESIST_PM.min, v)) : 1000;', '  return Number.isFinite(v) ? 1000 - Math.max(HERO_RESIST_PM.min, v) : 1000;']] },
  { name: 'the settle never carries physical resistance to the unit', case: 'physical-resist', edits: [['src/core/worn-effects.js', 'for (const r of ON_UNIT) u[r.name]', "for (const r of ON_UNIT) if (r.name !== 'resistPm') u[r.name]"]] },
  { name: 'the Legguards ship with no attribute', case: 'physical-resist', edits: [['src/data/special-attributes.js', "      resistPm: Object.freeze({ physical: 30 }), tier: 7, rarity: 'mythic', reqSkill: 'level' }),", "      tier: 7, rarity: 'mythic', reqSkill: 'level' }),"]] },
  { name: 'gear never sums its resistPm', case: 'resist-takes-less', edits: [['src/core/combat.js', '  if (resist) Object.assign(s, { resistPm: resist });\n', '']] },
  { name: 'the engine never reads the switch', case: 'switch-off-no-cast', edits: [[S, '    if (!list) { list = castsOf(rowOf(inst, u.kind));', '    if (!list) { list = (rowOf(inst, u.kind).spells || []).filter((id) => spellOn(rowOf(inst, u.kind), id));']] },
  { name: 'the switch is always on', case: 'switch-off-no-cast', edits: [['src/data/monster-spells.js', 'export const castsOf = (m) => (SPELL_SWITCH.live === true ? spellsOf(m).concat(derivedSpellsOf(m)) : []);', 'export const castsOf = (m) => spellsOf(m).concat(derivedSpellsOf(m));']] },
  { name: 'a windup outlives the switch going off', case: 'switch-off-no-cast', edits: [[S, "(spellOn(mrow, u.cast.s) && list.includes(u.cast.s) ? null : 'reset')", "(spellOn(mrow, u.cast.s) ? null : 'reset')"]] },
  { name: 'off, the rows are no longer named', case: 'switch-off-no-cast', edits: [['src/data/monster-spells.js', 'export const spellsOf = (m) => (m && Array.isArray(m.spells) ? m.spells.filter(own) : []);', 'export const spellsOf = (m) => (SPELL_SWITCH.live === true && m && Array.isArray(m.spells) ? m.spells.filter(own) : []);']] },
  { name: 'a pack opens with every cast at once (no first-cast wait)', case: 'first-cast-staggered', edits: [[S, '    if (!u.spellCds) u.spellCds = firstCasts(sc, list, mrow);', '    if (!u.spellCds) u.spellCds = {};']] },
  { name: 'every caster waits the same (the wait is not drawn)', case: 'first-cast-staggered', edits: [[S, 'const wait = steps > 0 ? sc.rng.int(0, steps) * sc.dtMs : 0;', 'const wait = steps > 0 ? Math.floor(steps / 2) * sc.dtMs : 0;']] },
  { name: 'a caster out of the fight keeps its waits', case: 'first-cast-staggered', edits: [[S, '    if (!u.cast && !Number.isInteger(u.target)) { u.spellCds = outWaits(u); continue; }\n', '']] },
  { name: 'the cast record is not persisted (a cut forgets the mark)', case: 'split-parity', edits: [[S, "  unit: Object.freeze([['spellCds', 'json'], ['cast', 'json']]),", "  unit: Object.freeze([['spellCds', 'json']]),"]] },
];

const R = makeReport('hunt-core/monster-spells');
const M = await load(ROOT);
const at = process.argv.indexOf('--only');
const only = at > 0 ? new Set(String(process.argv[at + 1] || '').split(',')) : null;
if (!inMutantBatch()) for (const [cn, fn] of Object.entries(cases)) {
  if (only && !only.has(cn)) continue;
  let why = null;
  try { why = fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);
const picked = (process.argv.includes('--no-mutate') ? [] : mutants).filter((mu) => !only || only.has(mu.case));
for (const mu of picked) if (!cases[mu.case]) R.ok(false, 'mutant "' + mu.name + '" names no case ' + mu.case);
const named = picked.filter((mu) => cases[mu.case]);
/* a batch of mutants a process (tests/_mutant-batch.mjs): one process held every planted copy, 853 MB on GitHub's Node 20 */
const whys = await judgeMutants(named, async (mu) => {
  const p = plant(mu.edits);
  try { return await cases[mu.case](await load(p.root)); } finally { p.done(); }
});
named.forEach((mu, i) => {
  if (process.env.H2_WHY) console.log('  mutant "' + mu.name + '" -> ' + whys[i]);
  R.ok(caughtBy(whys[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[i]));
});
const ran = (n) => !only || only.has(n);
if (!R.fails.length) console.log('  ' + Object.keys(cases).filter(ran).length + ' cases, ' + mutants.filter((mu) => ran(mu.case)).length + ' mutants caught');
R.finish();
