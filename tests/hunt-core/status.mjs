// tests/hunt-core/status.mjs — src/core/hunt/status.js + src/data/statuses.js (spec §3.3; parity ST-01..06). Run by run-all.mjs.
import { suite35, unit, worldOf, ctx35, steps, cut } from './fixtures/h35.js';

const bleed = (M) => M.status.statusRow('bleed');
const inst = (w) => ({ world: w, ground: null, grid: null, occ: null });
const ticks = (sc) => sc.events.filter((e) => e.type === 'status_tick');

/* A SLOWING ROW BY RUNE TIER (the tank rune spells, 2026-11-19: Chill 30 / 35 / 40 / 45 / 50%): a slowing row may carry tierPermille, never
   one that falls or slows past 1000; a marking row never carries it (Pestilence's mark is fixed, Bible §17). */
function slowRows(M) {
  const chill = M.status.statusRow('chill'), sick = M.status.statusRow('sickness');
  const bad = (row, o) => M.statuses.validateStatus(Object.assign({}, row, o)).length > 0;
  if (bad(chill, {})) return 'Chill with its tier list is refused: ' + M.statuses.validateStatus(chill);
  if (!bad(chill, { tierPermille: [1000, 900] })) return 'a slowing tier list that falls passed';
  if (!bad(chill, { tierPermille: [1000, 4000] })) return 'a slowing tier that slows past 1000 permille passed';
  if (!bad(chill, { tierPermille: [] })) return 'an empty slowing tier list passed';
  return bad(sick, { tierPermille: [1000, 1100] }) ? null : 'a marking status with a tier list passed';
}

const cases = {
  'statuses-valid': (M) => {
    const bad = M.statuses.validate();
    if (bad.length) return bad.join('; ');
    const row = bleed(M);
    const refused = (o, why) => (M.statuses.validateStatus(Object.assign({}, row, o)).length ? null : why);
    return refused({ everyMs: 1050 }, 'a tick off the sub-step grid passed')
      || refused({ tick: [3, 1] }, 'a tick range min > max passed')
      || refused({ tierPermille: [1000, 900] }, 'a tier that lowers the tick passed')
      || refused({ maxStacks: 0 }, 'zero max stacks passed')
      || slowRows(M);
  },
  /* ST-02 (DECIDED, week plan item 6): 5 stacks at most, whatever the sources. */
  'bleed-max-5': (M) => {
    if (bleed(M).maxStacks !== 5) return 'bleed max stacks is ' + bleed(M).maxStacks + ', the ruling is 5';
    const t = unit(M, 2, 'mon');
    const sc = ctx35(M, 1);
    const w = worldOf(M, [unit(M, 1, 'hero'), t]);
    for (let i = 0; i < 7; i++) M.status.applyStatus(inst(w), t, bleed(M), { u: 1 + (i % 2), runeTier: 1 }, sc);
    if (t.statuses.length !== 5) return 'seven applications left ' + t.statuses.length + ' stacks';
    const last = sc.events.filter((e) => e.type === 'status_on').pop();
    return last && last.stacks === 5 ? null : 'the last status_on does not report 5 stacks';
  },
  /* ST-02 + ST-04: one stack lasts 6 s, ticks once a second (6 ticks), then goes with one status_off. */
  'bleed-6s': (M) => {
    if (bleed(M).durationMs !== 6000) return 'bleed lasts ' + bleed(M).durationMs + ' ms, the ruling is 6 s';
    const t = unit(M, 2, 'mon');
    const w = worldOf(M, [unit(M, 1, 'hero'), t]);
    const sc = ctx35(M, 2);
    M.status.applyStatus(inst(w), t, bleed(M), { u: 1, runeTier: 1 }, sc);
    steps(inst(w), sc, 0, 59, M.status.tickStatuses);
    if (ticks(sc).length !== 5 || t.statuses.length !== 1) return 'before 6 s: ' + ticks(sc).length + ' ticks, ' + t.statuses.length + ' stacks';
    steps(inst(w), sc, 59, 30, M.status.tickStatuses);
    const off = sc.events.filter((e) => e.type === 'status_off');
    if (ticks(sc).length !== 6) return 'a 6 s stack ticked ' + ticks(sc).length + ' times';
    if (t.statuses.length !== 0) return 'the stack outlived 6 s';
    return off.length === 1 && off[0].atMs === 5900 ? null : 'status_off ' + JSON.stringify(off);
  },
  /* ST-01: reapplying refreshes EVERY stack of the status, so they all end together. */
  'reapply-refreshes-all': (M) => {
    const t = unit(M, 2, 'mon');
    const w = worldOf(M, [unit(M, 1, 'hero'), t]);
    const sc = ctx35(M, 3);
    const src = { u: 1, runeTier: 1 };
    M.status.applyStatus(inst(w), t, bleed(M), src, sc);
    steps(inst(w), sc, 0, 30, M.status.tickStatuses);
    M.status.applyStatus(inst(w), t, bleed(M), src, sc);
    if (!t.statuses.every((st) => st.left === 6000)) return 'after a reapply the lefts are ' + t.statuses.map((st) => st.left);
    steps(inst(w), sc, 30, 59, M.status.tickStatuses);
    if (t.statuses.length !== 2) return 'a refreshed stack expired early';
    steps(inst(w), sc, 89, 1, M.status.tickStatuses);
    return t.statuses.length === 0 ? null : 'the stacks did not end together';
  },
  /* ST-03 under THE SPELL RULE (lane/c-spell-rule, 2026-11-21): a stack's scale is max(tier, the source's max hit x blowPm x tier / 1000), fixed
     when the stack lands, and a tick is its 1-3 roll at that scale (statuses.js bleed: blowPm 33, tiers 1.0 / 1.1 / 1.2 / 1.3 / 1.4). The name
     keeps its case id; it is the caster's blow that scales it now, not a Melee level. */
  'scales-with-melee-and-tier': (M) => {
    const S = (hit, tier) => M.status.stackScale(bleed(M), { maxHit: hit, runeTier: tier });
    /* five rune tiers (src/data/runes.js): a Graven Rupture Rune's bleed is the fifth step; a small blow sits on the tier's floor */
    const want = [[1, 1, 1000], [50, 1, 1650], [50, 3, 1980], [99, 2, 3593], [1, 5, 1400], [1, null, 1000]];
    for (const [hit, tier, s] of want) if (S(hit, tier) !== s) return 'scale(' + hit + ', ' + tier + ') = ' + S(hit, tier) + ', want ' + s;
    for (const bad of [[1, 6], [0, 1], [1.5, 1]]) {
      try { S(...bad); return 'scale(' + bad + ') was accepted'; } catch { /* refused, never clamped */ }
    }
    if (M.status.tickAmount(3, 1440) !== 4 || M.status.tickAmount(1, 1000) !== 1) return 'tickAmount rounds wrong';
    const t = unit(M, 2, 'mon');
    const w = worldOf(M, [unit(M, 1, 'hero'), t]);
    const sc = ctx35(M, 4);
    M.status.applyStatus(inst(w), t, bleed(M), { u: 1, maxHit: 50, runeTier: 3 }, sc);
    steps(inst(w), sc, 0, 60, M.status.tickStatuses);
    const amts = ticks(sc).map((e) => e.amount);
    /* a 1-3 roll at 1980 permille: 2, 4 or 6 */
    return amts.length === 6 && amts.every((a) => [2, 4, 6].includes(a)) && amts.some((a) => a >= 4)
      ? null : 'scaled ticks are ' + amts;
  },
  /* ST-05: every tick is physical damage. */
  'bleed-is-physical': (M) => {
    const t = unit(M, 2, 'mon');
    const w = worldOf(M, [unit(M, 1, 'hero'), t]);
    const sc = ctx35(M, 5);
    M.status.applyStatus(inst(w), t, bleed(M), { u: 1, runeTier: 1 }, sc);
    steps(inst(w), sc, 0, 60, M.status.tickStatuses);
    return ticks(sc).length === 6 && ticks(sc).every((e) => e.element === 'physical') ? null : 'a tick was not physical';
  },
  /* ST-06: bleed is generic — a monster bleeds a hero. A dead unit takes nothing and drops what it had. */
  'monster-can-bleed-hero': (M) => {
    const h = unit(M, 1, 'hero');
    const w = worldOf(M, [h, unit(M, 2, 'mon')]);
    const sc = ctx35(M, 6);
    M.status.applyStatus(inst(w), h, bleed(M), { u: 2 }, sc);
    steps(inst(w), sc, 0, 20, M.status.tickStatuses);
    if (ticks(sc).length !== 2 || ticks(sc).some((e) => e.t !== 1)) return 'the hero did not bleed: ' + JSON.stringify(ticks(sc));
    /* It falls on the very sub-step its third tick is due: no tick lands on the fallen. */
    steps(inst(w), sc, 20, 20, M.status.tickStatuses, (i) => { if (i === 29) h.alive = false; });
    if (ticks(sc).length !== 2 || h.statuses.length) return 'a dead hero kept bleeding';
    if (M.status.applyStatus(inst(w), h, bleed(M), { u: 2 }, sc) !== null || h.statuses.length) return 'a dead hero took a stack';
    return sc.events.filter((e) => e.type === 'status_off').length === 1 ? null : 'death did not end the bleed once';
  },
  /* THE UNIT BOOK (combat-sim.js bornHpOf, lane/a-hp-zero): a bleed tick moves HP once, by the `dmg` it lands; the
     `status_tick` beside it is the roll. A unit born in a swing it bled in is booked at its HP before those ticks. */
  'born-book-counts-a-tick-once': (M) => {
    const t = unit(M, 2, 'mon', { hp: 60000 });
    const w = worldOf(M, [unit(M, 1, 'hero'), t]);
    const sc = ctx35(M, 7);
    M.status.applyStatus(inst(w), t, bleed(M), { u: 1, runeTier: 1 }, sc);
    steps(inst(w), sc, 0, 30, M.status.tickStatuses);
    const dots = sc.events.filter((e) => e.type === 'dmg' && e.dot && e.t === 2);
    if (ticks(sc).length < 2 || dots.length !== ticks(sc).length) return 'fixture: ' + ticks(sc).length + ' ticks, ' + dots.length + ' landed';
    const booked = M.cs.bornHpOf(t, sc.events);
    return booked === 60000 ? null : 'a unit that bled ' + ticks(sc).length + ' times from 60000 HP was booked at ' + booked;
  },
  /* The same seed ticks the same; a stack cut mid-life at a settle boundary resumes exactly (TICK-1). */
  'stack-survives-a-cut': (M) => {
    const run = (cutAt) => {
      const t = unit(M, 2, 'mon');
      let w = worldOf(M, [unit(M, 1, 'hero'), t]);
      const sc = ctx35(M, 7);
      const apply = (i) => {
        if (i % 7 === 0 && i < 50) M.status.applyStatus(inst(w), w.units[1], bleed(M), { u: 1, maxHit: 20, runeTier: 2 }, sc);
      };
      for (let i = 0; i < 120; i++) {
        if (cutAt.includes(i)) w = cut(M, w);
        steps(inst(w), sc, i, 1, M.status.tickStatuses, apply);
      }
      return JSON.stringify(sc.events);
    };
    const one = run([]);
    if (!/status_tick/.test(one)) return 'the fixture never ticked';
    return run([13, 31, 58, 77]) === one ? null : 'a cut changed the bleed';
  },
};

const mutants = [
  { name: 'reapply refreshes only the new stack', case: 'reapply-refreshes-all',
    edits: [['src/core/hunt/status.js', '    for (const st of list) if (mine(st)) { st.left = st.lg ? Math.max(st.left, runs) : runs; if (lg) st.lg = 1; }\n', '']] },
  { name: 'a sixth stack lands', case: 'bleed-max-5',
    edits: [['src/core/hunt/status.js', 'if (before < row.maxStacks) list.push(fresh());', 'if (before <= row.maxStacks) list.push(fresh());']] },
  { name: 'the tick at expiry is lost', case: 'bleed-6s',
    edits: [['src/core/hunt/status.js', 'if (!(cut > 0) && (st.next > 0 || st.left < 0)) continue;', 'if (!(cut > 0) && (st.next > 0 || st.left <= 0)) continue;']] },
  { name: 'the rune tier does not scale', case: 'scales-with-melee-and-tier',
    edits: [['src/core/hunt/status.js', ' * row.tierPermille[tier - 1]) / 1000));', ' * 1000) / 1000));']] },
  { name: '[tank runes] a slowing tier list is never checked', case: 'statuses-valid',
    edits: [['src/data/statuses.js', "    const p = tierListProblem(row.tierPermille);\n", "    const p = null;\n"]] },
  { name: '[tank runes] a marking status takes a tier list', case: 'statuses-valid',
    edits: [['src/data/statuses.js', "  if (row.tierPermille !== undefined && row.tick === undefined && row.slowPm === undefined && !row.thorns && !row.releases && !row.edges) out.push(", "  if (false) out.push("]] },
  { name: 'the ruling drifts to 6 stacks', case: 'bleed-max-5',
    edits: [['src/data/statuses.js', 'durationMs: 6000, maxStacks: 5,', 'durationMs: 6000, maxStacks: 6,']] },
  { name: 'bleed deals ember', case: 'bleed-is-physical',
    edits: [['src/data/statuses.js', "    damageType: 'physical',\n", "    damageType: 'ember',\n"]] },
  { name: 'stacks are not persisted', case: 'stack-survives-a-cut',
    edits: [['src/core/hunt/status.js', "unit: Object.freeze([['statuses', 'json']])", 'unit: Object.freeze([])']] },
  { name: 'the unit book counts a bleed tick twice (lane/a-hp-zero)', case: 'born-book-counts-a-tick-once',
    edits: [['src/core/combat-sim.js', "if (e.type === 'heal') hp -= e.amount; else if (e.type === 'dmg') hp += e.amount;", "if (e.type === 'heal') hp -= e.amount; else if (e.type === 'dmg' || e.type === 'status_tick') hp += e.amount;"]] },
  { name: 'a dead unit keeps bleeding', case: 'monster-can-bleed-hero',
    edits: [['src/core/hunt/status.js', "if (unit.alive !== true) { dropAll(unit, sc); continue; }\n    for", 'for']] },
];

await suite35('hunt-core/status', cases, mutants);
