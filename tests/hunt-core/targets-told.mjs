// tests/hunt-core/targets-told.mjs — THE BOOK'S PAGE ON CREATURE TARGETING SAYS WHAT A HUNT DOES (src/shell/windows/book-iron/page-targets.js;
// owner 2026-12-25). Run by run-all.mjs. Whom each role takes first, what a Challenge holds and what it renews are tests/hunt-core/monster-roles.mjs
// `reach`, `redive` and `holds`; here, the page's other claims, played on the engine:
//   stalker   half a Challenge's hold and it is back on the hero with the least health; no Challenge takes it again until the whole hold has run
//   second    a second tank takes what is on anyone but a tank, and never what the main tank holds
//   pinning   Pinning Throw turns a brute for its time, a shooter for good (the thrower stands in the back row) and not a stalker, which is back on its hero at the next step
//   reap      a pulled creature keeps its target
//   health    a new Challenge slot waits for the tank's health
import { ROOT, loadCore, plant, makeReport, hero, mon, instOf, subStep, world } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const V = sourceQuery(ROOT);
const load = async (root) => {
  const M = await loadCore(root), imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.danger = await imp('src/core/hunt/danger.js'); M.AD = await imp('src/data/abilities.js'); M.drag = await imp('src/core/hunt/drag.js');
  return M;
};
/* tank 1 beside the creature (one still running in at him keeps to him: monster-roles.js runsIn), mage 2 with the least health, healer 3; `more` heroes and one creature of `kind` on `target`, in a fight on the Danger scale */
function fight(M, kind, target, o = {}) {
  const m = mon(M, 10, 0, 14, 3, { kind, target, ...(o.mon || {}) });
  const units = [hero(M, 1, 13, 3, { role: 'tank', maxHp: 60, hp: 60 }), hero(M, 2, 17, 5, { role: 'mage', maxHp: 30, hp: 30 }), hero(M, 3, 11, 6, { role: 'healer', maxHp: 40, hp: 40 }), ...(o.more || []), m];
  const w = world(M, units, { phase: 'fight', leader: 1 });
  M.danger.openDanger(w, 'steady', 0); w.packs[0].aggro = true;
  const inst = instOf(M, w), sc = subStep(0);
  return { m, w, inst, sc, tank: units[0], run: (ms) => { for (let t = 0; t < ms; t += 100) M.targeting.chooseTargets(inst, sc); } };
}
const CASES = {
  stalker(M) {
    const H = M.huntRoles.CHALLENGE.holdMs, x = fight(M, 'cairn_wight', 2), takes = () => M.targeting.challengeFrom(x.inst, x.sc, x.tank);
    takes(); if (x.m.target !== 1) return 'the Challenge did not take a stalker';
    x.run(H / 2 - 100); if (x.m.target !== 1) return 'a stalker left before half the hold';
    x.run(100); if (x.m.target !== 2) return 'at half the hold a stalker is on ' + x.m.target + ', not the hero with the least health';
    if (takes() !== 0 || x.m.target !== 2) return 'a Challenge took a stalker again before the whole hold had run';
    x.run(H / 2); return takes() === 1 && x.m.target === 1 ? null : 'with the hold run out a Challenge does not take the stalker again';
  },
  second(M) {
    const second = () => hero(M, 4, 13, 5, { role: 'tank', maxHp: 58, hp: 58 });
    const a = fight(M, 'hasks_lookout', 3, { more: [second()] }); a.w.hold = 1;
    if (M.targeting.challengeFrom(a.inst, a.sc, a.w.units[3]) !== 1 || a.m.target !== 4) return 'a second tank left a shooter on the healer';
    const b = fight(M, 'hasks_lookout', 1, { more: [second()] }); b.w.hold = 1;
    return M.targeting.challengeFrom(b.inst, b.sc, b.w.units[3]) === 0 && b.m.target === 1 ? null : 'a second tank took a shooter off the main tank';
  },
  pinning(M) {
    const ms = M.AD.ABILITIES.pinning_throw.turnsMs;
    const thrown = (kind, after) => { const j = hero(M, 4, 13, 5, { role: 'skirmisher', maxHp: 50, hp: 50 }), x = fight(M, kind, 2, { more: [j] }); M.targeting.turnFrom(x.inst, x.sc, j, x.m, ms, 2); const at = x.m.target; x.run(after); return at + ',' + x.m.target; };
    if (thrown('muster_knight', ms - 100) !== '4,4') return 'a pinned brute went ' + thrown('muster_knight', ms - 100);
    if (thrown('hasks_lookout', ms * 2) !== '4,4') return 'a pinned shooter did not stay on the thrower: ' + thrown('hasks_lookout', ms * 2);
    return thrown('cairn_wight', 100) === '4,2' ? null : 'a pinned stalker went ' + thrown('cairn_wight', 100);
  },
  reap(M) {
    const u = hero(M, 4, 11, 3, { role: 'melee_dps', maxHp: 50, hp: 50 }), x = fight(M, 'hasks_lookout', 2, { more: [u], mon: { x: 16, fx: 16 } });
    const took = M.drag.pullable(x.inst, u, M.AD.ABILITIES.reap), done = M.drag.dragTo(x.inst, u, x.m, x.sc), at = x.m.target;
    x.run(100);
    return took.length === 1 && done && M.grid.cheb(u, x.m) === 1 && at === 2 && x.m.target === 2 ? null : 'a pulled shooter: ' + JSON.stringify([took.length, done, M.grid.cheb(u, x.m), x.m.target]);
  },
  health(M) {
    const slot = M.RS.ROLE_RULES.tank.find((s) => s.action.id === 'challenge'), c = slot && slot.conditions;
    return c && c.length === 1 && c[0].metric === 'self_hp_pct' && c[0].op === 'gte' && c[0].value === M.AD.ABILITIES.challenge.trigger[0].value ? null : 'the default Challenge slot reads ' + JSON.stringify(c);
  },
};
const T = 'src/core/hunt/targeting.js';
const MUTANTS = [
  { name: 'a stalker is held the whole hold', case: 'stalker', edits: [['src/data/monster-roles.js', 'heldPm: 500', 'heldPm: 1000']] },
  { name: 'a held creature is Challenged again', case: 'stalker', edits: [[T, 'm.target !== k.id && (!(m.holdMs > 0) || lent(m)) && cheb(m, k)', 'm.target !== k.id && cheb(m, k)']] },
  { name: 'a second tank takes from the main tank', case: 'second', edits: [[T, '(holds || onNonTank(m))', 'true']] },
  { name: 'a pinned creature is not held', case: 'pinning', edits: [[T, 'o.queued = false; o.holdMs = isPlaced(o) ? Math.min(ms, ARENA_FIGHT.challengeMs) : ms; }', 'o.queued = false; }']] },
  { name: 'a pull turns the creature on the scythe', case: 'reap', edits: [['src/core/hunt/drag.js', 'setDown(inst, m, at.x, at.y); m.queued = false;', 'setDown(inst, m, at.x, at.y); m.queued = false; m.target = u.id;']] },
  { name: 'the default Challenge has no condition', case: 'health', edits: [['src/data/rule-subjects.js', "tank: Object.freeze([slot('challenge')", "tank: Object.freeze([slot('challenge', [])"]] },
];

const R = makeReport('hunt-core/targets-told');
const M = await load(ROOT);
for (const [cn, fn] of Object.entries(CASES)) {
  let why = null;
  try { why = fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);
for (const mu of MUTANTS) {
  const p = plant(mu.edits);
  try {
    let why = null;
    try { why = CASES[mu.case](await load(p.root)); } catch (e) { why = 'threw ' + e.message; }
    R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  ' + Object.keys(CASES).length + ' cases, ' + MUTANTS.length + ' mutants caught');
R.finish();
