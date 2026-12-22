// tools/ui-proto/roads_data.mjs — the R-roads prototype's data, read from the live modules (refinement pass, Dec 20).
// Every node, option, tip, number, state, route and gate here comes from src/data/talents.js and src/core/talents*.js, at the
// hero's Level, by the same functions the live card uses (src/shell/talent-tips.js tipWords). Nothing is typed by hand except the
// four builds (which nodes each hero has bought), and each build is checked legal by core buildProblems before it is written.
// Out: /tmp/rroads/state-<name>.json, read by tools/ui-proto/roads_art.py.
import fs from 'fs';
import { TALENT_NODES, NODE_INDEX, PICK_KINDS, TALENT_RULES } from '../../src/data/talents.js';
import { ABILITIES } from '../../src/data/abilities.js';
import { TALENT_SAYS } from '../../src/data/talent-says.js';
import { TALENTS_TEXT } from '../../src/data/text/talents.js';
import { spendSuggested, pointsAt, pointsSpent, buildProblems, grantsOf, optionsOf, borrowBand, vowSlotsAt, spendProblem } from '../../src/core/talents.js';
import { nodeStates, routeTo, stonesFor } from '../../src/core/talent-route.js';
import { tipWords, tipAt } from '../../src/shell/talent-tips.js';
import { DANGER } from '../../src/data/danger.js';

const OUT = '/tmp/rroads/';
fs.mkdirSync(OUT, { recursive: true });

const take = (b, list) => { const o = { ...b }; for (const x of list) { if (Array.isArray(x)) o[x[0]] = x[1]; else o[x] = true; } return o; };
const road = (m, upto) => {
  const all = ['r1', 'r2', 'r3', 'x1', 'w1', 'r4', 'r5', 'x2', 'w2'];
  return all.slice(0, all.indexOf(upto) + 1).map((s) => m + '.' + s);
};
const sug = (id) => { const n = NODE_INDEX[id]; const o = n.options.find((x) => x.suggested === true || x.suggested === 'party') || n.options[0]; return o.id; };
const fill = (ids) => ids.map((id) => (PICK_KINDS.includes(NODE_INDEX[id].kind) ? [id, sug(id)] : id));

/* ── THE FOUR BUILDS ── */
// 1. EARLY: Maela, Level 6, Auto-pick off, 2 points spent on Greater Mend, a 3-point plan to Split Mending and Long Reach.
const early = { name: 'early', hero: 'Maela', disc: 'restoration', level: 6, auto: false,
  build: take({}, ['greater_mend.r1', 'greater_mend.r2']),
  plan: [['greater_mend.r3', true], ['greater_mend.x1', 'split_mending'], ['greater_mend.w1', true]],
  focus: 'greater_mend.x1', hunting: true };

// 2. ADVANCED: Maela, Level 60, most of Restoration owned, the Lifeline vow raised, Use Shelter at the border town, 1 point left,
//    and Protective Ward's second choice open in front of her.
const advB = take({}, fill([
  ...road('greater_mend', 'w2'), ...road('circle_of_renewal', 'w2'), ...road('spring_tide', 'w2'), ...road('green_sickness', 'w2'),
  ...road('protective_ward', 'r5'), ...road('mend', 'w2')]));
advB['greater_mend.open'] = 4;
advB['vow.lifeline'] = true;
advB['border.shield_restoration.town'] = 'use_shelter';
const advanced = { name: 'advanced', hero: 'Maela', disc: 'restoration', level: 60, auto: false, build: advB,
  plan: [['protective_ward.x2', 'quick_ward']], focus: 'protective_ward.x2', hunting: false };

// 3. TAKEN: the same Maela a moment later, Protective Ward choice 2 taken as Quick Ward.
const taken = { name: 'taken', hero: 'Maela', disc: 'restoration', level: 60, auto: false, build: { ...advB, 'protective_ward.x2': 'quick_ward' },
  before: advB, plan: [], focus: 'protective_ward.x2', justTaken: 'protective_ward.x2', hunting: false };

// 4. BRANNOC: Level 60 guard (sword and shield: the shield discipline casts Power Strike and Flame Strike too, so the Sword
//    country's first two roads count). Last Stand raised, the Sword and Shield border taken to its hybrid crossroads, a plan to
//    the hybrid vow Off Tank in the second vow slot.
const brB = take({}, fill([
  ...road('challenge', 'w2'), ...road('power_strike', 'w2'), ...road('frost_slam', 'w2'), ...road('shelter', 'w2'),
  ...road('flame_strike', 'w2'), ...road('mend', 'r5')]));
brB['challenge.open'] = 2;
brB['vow.last_stand'] = true;
brB['border.sword_shield.town'] = 'use_turning_cut';
brB['border.sword_shield.x'] = 'pressing_guard';
const brannoc = { name: 'brannoc', hero: 'Brannoc', disc: 'shield', level: 60, auto: false, build: brB,
  plan: [['border.sword_shield.vow', true], ['mend.x2', 'light_mend']], focus: 'border.sword_shield.vow', hunting: false };

const says = (o) => { const k = TALENT_SAYS[o.id]; return k ? TALENTS_TEXT['say_' + k] : null; };

function dump(S) {
  const probs = buildProblems(S.build, S.level);
  if (probs.length) { console.error(S.name, 'ILLEGAL', JSON.stringify(probs)); process.exit(1); }
  const spent = pointsSpent(S.build), have = pointsAt(S.level), left = have - spent;
  // the plan, walked: each step legal on the build before it
  let b = { ...S.build }; const plan = [];
  for (const [id, pick] of S.plan) {
    const p = pick === true ? null : pick;
    const why = spendProblem(b, id, p, S.level);
    const r = routeTo(b, S.level, id, Math.max(0, left - plan.length));
    plan.push({ id, pick: p, why, reachAt: r ? r.reachAt : null, cost: r ? r.cost : null });
    if (!why || why === 'no_points') b = { ...b, [id]: p || true };
  }
  const states = nodeStates(S.build, S.level);
  const g = grantsOf(S.build, S.disc, S.level);
  const nodes = TALENT_NODES.map((n) => {
    const o = { id: n.id, kind: n.kind, country: n.country || null, countries: n.countries || null, move: n.move || null, n: n.n, after: n.after,
      state: states[n.id], owned: S.build[n.id] ?? (n.id === 'hearth' ? true : null) };
    o.tipNow = n.tip ? tipWords(n, null, S.level) : null;
    o.tipFull = n.tip || null;
    if (PICK_KINDS.includes(n.kind)) o.options = optionsOf(n).map((x) => ({ id: x.id, n: x.n, say: says(x), suggested: x.suggested || false,
      now: tipWords(n, x, S.level), full: x.tip, grows: tipAt(n, x, S.level).ramps,
      band: x.effects.find((e) => e.kind === 'borrow') ? borrowBand(x.effects.find((e) => e.kind === 'borrow').move, n.kind === 'crossing' ? 'havora' : 'border') : null }));
    return o;
  });
  const focusRoute = routeTo(S.build, S.level, S.focus, left);
  const out = { name: S.name, hero: S.hero, disc: S.disc, level: S.level, auto: S.auto, hunting: S.hunting, points: { have, spent, left },
    vows: { held: Object.keys(S.build).filter((k) => NODE_INDEX[k] && NODE_INDEX[k].kind === 'vow').length, open: vowSlotsAt(S.level), at: TALENT_RULES.vowSlots },
    borrowed: g.borrowed, idle: g.idle, idlePct: +(g.idle * TALENT_RULES.pointSharePm / 1000 * DANGER.powerStep * 100).toFixed(2),
    ramp: Math.min(1, S.level / 200), plan, mine: [...stonesFor(S.disc, 'party')], focus: S.focus, focusRoute, justTaken: S.justTaken || null,
    grants: { mods: g.mods, reacts: g.reacts, healIn: g.healIn, unit: g.unit, ledger: g.ledger, when: g.when }, nodes };
  if (S.before) {
    const g0 = grantsOf(S.before, S.disc, S.level);
    out.before = { mods: g0.mods, idle: g0.idle };
  }
  fs.writeFileSync(OUT + 'state-' + S.name + '.json', JSON.stringify(out, null, 1));
  console.log(S.name, 'L' + S.level, 'points', have, 'spent', spent, 'left', left, 'vows', JSON.stringify(out.vows), 'idle', g.idle, out.idlePct + '%', 'borrowed', g.borrowed.join(','));
  console.log('  plan', JSON.stringify(plan));
  console.log('  focus route', JSON.stringify(focusRoute));
}
for (const S of [early, advanced, taken, brannoc]) dump(S);
console.log('powerStep', DANGER.powerStep);
