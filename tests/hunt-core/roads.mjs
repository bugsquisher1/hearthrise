// tests/hunt-core/roads.mjs — THE TALENTS OF 2026-12-23: the rows (src/data/roads.js), the rules (src/core/roads.js) and what they do to a blow,
// a heal and a cost (src/core/hunt/road-rows.js). Run by run-all.mjs. A hero that learned nothing
// still has its Armor Expertise, and nothing else: 'armor-expertise' and the last case hold both.
//
// mutant-anchors: src/data/roads.js src/core/roads.js src/core/hunt/road-rows.js src/core/hunt/amount.js src/core/hunt/damage.js src/core/hunt/abilities.js src/core/combat-sim.js src/core/hunt/talent-rows.js
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { loadCore, plant, makeReport, ROOT, judgeMutants, inMutantBatch, casesDone } from './fixtures/h1.js';
import { H, E, inst2, sc2, world } from './fixtures/h2.js';
import { loadPlay } from './fixtures/play-ground.mjs';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const V = sourceQuery(ROOT);
async function load(root) {
  const M = await loadCore(root), imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.root = root;
  M.D = { ...await imp('src/data/roads.js'), ...await imp('src/data/checks/roads.js') };
  M.R = await imp('src/core/roads.js');
  M.RR = await imp('src/core/hunt/road-rows.js');
  M.AM = await imp('src/core/hunt/amount.js');
  M.AD = { ...await imp('src/data/abilities.js'), ...await imp('src/data/checks/abilities.js') };
  M.RO = await imp('src/data/monster-roles.js');
  M.TR = await imp('src/core/hunt/talent-rows.js');
  M.ST = { ...await imp('src/data/statuses.js'), ...await imp('src/data/checks/statuses.js') };
  return M;
}

const LEVELS = [1, 2, 3, 13, 14, 20, 29, 30, 41, 52, 60, 61, 65, 99, 100, 150, 199, 200, 250, 300, 500, 700, 1000];
const sum = (o) => Object.values(o).reduce((a, n) => a + n, 0);
const near = (a, b) => Math.abs(a - b) < 1e-9;
/* a build on `weapon`: { road: steps }, its picks the first of each pair unless named */
const build = (M, weapon, steps, o = {}) => M.R.cleanBuild({ weapon, steps, ...o });
const rows = (M, list) => M.RR.partyRoads(list.map((b) => (b ? M.R.grantsOf(b) : null)));
const FULL_HEARTH = { crit: 10, health: 10, guard: 10 };
const NOROLL = { int: (a, b) => (a + b) / 2, chance: () => false };

/* one blow between hero `u` and monster `m` off the Danger scale and on it: what `u.roads` makes of it over the same blow with none */
function shareOn(M, inst, u, m, tag, onHero, at) {
  const hit = () => {
    const c = { source: onHero ? m : u, target: onHero ? u : m, mean: 1e7, mult: 1000, el: 1000, rng: NOROLL, critMult: 1.5, tag, ...(at || {}) };
    return M.AM.blowAmount(inst, c);
  };
  const r = u.roads, on = hit();
  delete u.roads;
  const off = hit();
  if (r) u.roads = r;
  return on / off;
}
function scaleFight(M, units) {
  const inst = inst2(M, world(M, units, { phase: 'fight', risk: 'steady' }));
  inst.ground = { ...inst.ground, id: 'muster_barrows', entryLevel: undefined };
  inst.monsters = M.MONSTERS;
  if (!M.AM.stepsOn(inst)) throw new Error('set-up: the hunt is off the Danger scale');
  return inst;
}
const kindIn = (M, role) => Object.keys(M.MONSTERS).find((k) => M.MONSTERS[k].role === role);
const hero = (M, o) => H(M, 1, 12, 3, 'tank', { hp: 1000, maxHp: 1000, heroLv: 55, blowBp: 740, ...o });
const foe = (M, id, role, o) => E(M, id, 0, 13, 3, 1, { kind: kindIn(M, role), hp: 1e9, maxHp: 1e9, ...o });

const cases = {
  /* EVERY ROW: three Roads a weapon type, effects the engine reads, a cost on every Vow; and each rule of validate() refuses its own defect */
  'the-rows-are-whole': (M) => {
    const known = { weapons: M.AD.DISCIPLINE_IDS, roles: Object.keys(M.RO.MONSTER_ROLES) }, D = M.D;
    const why = D.validate({}, known);
    if (why.length) return why.join(', ');
    for (const r of D.ROADS) for (const e of [...r.rank, ...r.c1, ...r.c2, r.vow].flatMap((x) => x.fx || [x])) {
      if (e.k === 'type' && !Object.values(M.AD.ABILITIES).some((a) => a.disciplines.includes(r.weapon) && D.TYPE_READS[e.type].includes(a.type))) return r.id + ' raises ' + e.type + ', and its weapon type has no such ability';
      if (e.k === 'counter' && !Object.values(M.AD.ABILITIES).some((a) => a.disciplines.includes(r.weapon) && a.counter)) return r.id + ' shortens a Counter its weapon type lacks';
      if (e.k === 'recov' && !Object.values(M.AD.ABILITIES).some((a) => a.disciplines.includes(r.weapon) && a.type === 'recovery')) return r.id + ' raises a Recovery ability its weapon type lacks';
    }
    for (const id of Object.keys(D.LASTING_TYPE)) if (!M.ST.STATUSES[id]) return id + ' is no lasting damage';
    const one = D.ROADS[0], swap = (o) => ({ roads: [{ ...one, ...o }, ...D.ROADS.slice(1)] });
    for (const [bad, says] of [[swap({ rank: [{ k: 'luck', bp: 1 }] }), 'not one the engine reads'], [swap({ c1: one.c1.slice(1) }), 'offers two'], [swap({ vow: { ...one.vow, cost: one.vow.fx } }), 'always bites'],
      [swap({ c2: [{ ...one.c2[0], fx: [{ k: 'hp', bp: -100 }] }, one.c2[1]] }), "a cost is a Vow's"], [swap({ weapon: 'spoon' }), 'not a weapon type'], [swap({ picks: [2, 0] }), 'picks one'],
      [swap({ rank: [{ k: 'type', bp: 100 }] }), 'a type goes with'], [{ favored: [D.FAVORED[0], D.FAVORED[0]] }, 'one Favored']]) {
      const got = D.validate(bad, known).join('; ');
      if (!got.includes(says)) return 'a row with a defect (' + says + ') passes: ' + (got || 'no problem');
    }
    return null;
  },

  /* THE POINTS (approved): a Road Point every even Level to 52, a Hearth Point every odd one from 3 to 61, then the slower ones for good */
  'the-points': (M) => {
    const at = { 1: [0, 0], 2: [1, 0], 3: [1, 1], 30: [15, 14], 52: [26, 25], 60: [27, 29], 61: [27, 30], 65: [27, 31], 100: [31, 34], 200: [41, 44], 250: [42, 45], 300: [43, 46] };
    for (const [L, [road, hearth]] of Object.entries(at)) { const p = M.R.pointsAt(+L); if (p.road !== road || p.hearth !== hearth) return 'Level ' + L + ' has ' + p.road + ' and ' + p.hearth + ', not ' + road + ' and ' + hearth; }
    for (let L = 2; L <= 1000; L++) { const a = M.R.pointsAt(L - 1), b = M.R.pointsAt(L); if (b.road < a.road || b.hearth < a.hearth || b.road + b.hearth > a.road + a.hearth + 1) return 'Level ' + L + ' takes a point or gives two'; }
    /* what the guides and the Path say of them: a point at every Level to `steadyTo`, and each of `pointLevels` one Level that gives a point */
    const gives = Array.from({ length: 999 }, (_, i) => i + 2).filter((L) => { const a = M.R.pointsAt(L - 1), b = M.R.pointsAt(L); return b.road + b.hearth > a.road + a.hearth; });
    if (gives.join() !== M.D.ROAD_RULES.pointLevels.join()) return 'pointLevels names Levels that give no point, or leaves some out';
    const steady = gives.findIndex((L, i) => L !== i + 2) + 1;
    if (M.D.ROAD_RULES.steadyTo !== steady || M.D.ROAD_RULES.opensAt !== gives[0]) return 'a point comes at every Level to ' + steady + ', the rules say ' + M.D.ROAD_RULES.steadyTo;
    const both = [299, 300, 400, 700, 5000].map((L) => M.R.bothAt(L)).join();
    if (both !== '0,1,2,5,5') return 'the picks that keep both at 299, 300, 400, 700, 5000: ' + both;
    const worth = [0, 1, 4, 1000].map((n) => Math.round(M.R.bonusWorth(n) * 100) / 100).join();
    return worth === '0,1,2.5,4.98' ? null : 'Bonus Ranks are worth ' + worth;
  },

  /* WHAT MAY BE LEARNED: one Road past its seventh step, a second from Level 100, never a third; a Vow at 30 and its second at 200 */
  'what-may-be-learned': (M) => {
    const { stepBlock, hearthBlock, bonusBlock, buildProblems } = M.R, why = (b, id, L) => { const w = stepBlock(b, id, L); return w ? w.why + (w.level || '') : 'open'; };
    const seven = build(M, 'shield', { gatehouse: 8, vanguard: 7 });
    if (why(seven, 'vanguard', 99) !== 'level100' || why(seven, 'vanguard', 100) !== 'open') return 'a second Road past step seven: ' + why(seven, 'vanguard', 99) + ' at 99, ' + why(seven, 'vanguard', 100) + ' at 100';
    const two = build(M, 'shield', { gatehouse: 8, vanguard: 8, shieldwall: 7 });
    if (why(two, 'shieldwall', 1000) !== 'roads') return 'a third Road: ' + why(two, 'shieldwall', 1000);
    const vow = build(M, 'shield', { gatehouse: 11 });
    if (why(vow, 'gatehouse', 29) !== 'level30' || why(vow, 'gatehouse', 30) !== 'open') return 'the first Vow: ' + why(vow, 'gatehouse', 29) + ' at 29, ' + why(vow, 'gatehouse', 30) + ' at 30';
    const second = build(M, 'shield', { gatehouse: 12, vanguard: 11 });
    if (why(second, 'vanguard', 199) !== 'level200' || why(second, 'vanguard', 200) !== 'open') return 'the second Vow: ' + why(second, 'vanguard', 199) + ' at 199';
    if (why(build(M, 'shield', { gatehouse: 7 }), 'gatehouse', 14) !== 'points') return 'an eighth step on seven points';
    if ((bonusBlock(build(M, 'shield', { gatehouse: 10 }), 'gatehouse', 100) || {}).why !== 'ranks' || bonusBlock(build(M, 'shield', { gatehouse: 11 }), 'gatehouse', 100)) return 'a Bonus Rank before the nine ranks, or none after them';
    const full = build(M, 'shield', {}, { hearth: FULL_HEARTH });
    if ((hearthBlock(full, 'mana', 1000) || {}).why !== 'full' || hearthBlock(full, 'crit', 1000)) return 'thirty ranks filled: a fourth attribute opens, or a full one takes no Bonus Rank';
    const over = [[{ steps: { gatehouse: 12, vanguard: 12 } }, 199, 'vow_level'], [{ steps: { gatehouse: 8, vanguard: 8 } }, 99, 'roads'], [{ steps: { gatehouse: 8 } }, 14, 'road_points'], [{ hearth: { crit: 10, health: 10, guard: 10, mana: 1 } }, 500, 'hearth_points'],
      [{ steps: { gatehouse: 4 }, both: ['gatehouse.c1'] }, 299, 'both'], [{ favored: 'swarm' }, 19, 'favored_level']];
    for (const [b, L, code] of over) if (!buildProblems(M.R.cleanBuild({ weapon: 'shield', ...b }), L).includes(code)) return JSON.stringify(b) + ' at Level ' + L + ' passes (' + code + ')';
    return null;
  },

  /* AUTO-SPEND is a legal build at every Level on every Road, grows only by adding, and leaves the Vow and its point to the player */
  'auto-spend-is-legal-and-swears-nothing': (M) => {
    for (const r of M.D.ROADS) {
      let was = null;
      for (const L of LEVELS) {
        const b = M.R.autoSpend(M.R.cleanBuild({ weapon: r.weapon, follow: r.id }), L), P = M.R.pointsAt(L), why = M.R.buildProblems(b, L);
        if (why.length) return r.id + ' at Level ' + L + ': ' + why.join();
        if (Object.values(b.steps).some((n) => n === M.D.STEPS.length)) return r.id + ' at Level ' + L + ' took a Vow';
        const left = P.road - M.R.spentRoad(b);
        if (left !== (L >= M.D.ROAD_RULES.vowLevel ? 1 : 0)) return r.id + ' at Level ' + L + ' leaves ' + left + ' Road Points';
        if (M.R.spentHearth(b) !== P.hearth) return r.id + ' at Level ' + L + ' leaves ' + (P.hearth - M.R.spentHearth(b)) + ' Hearth Points';
        /* the followed Road first, then the others: a second Road goes past its seventh step only from Level 100, a third never */
        const main = b.steps[r.id] || 0, others = M.D.roadsOf(r.weapon).filter((x) => x.id !== r.id).map((x) => b.steps[x.id] || 0), deep = others.filter((n) => n > M.D.ROAD_RULES.half).length;
        if (others.some(Boolean) && main !== M.D.STEPS.length - 1) return r.id + ' at Level ' + L + ' spends on another Road from its step ' + main;
        if (deep !== (L >= M.D.ROAD_RULES.secondRoadLevel ? 1 : 0)) return r.id + ' at Level ' + L + ' has ' + deep + ' other Roads past the seventh step';
        if (was && Object.keys(was.steps).some((id) => was.steps[id] > (b.steps[id] || 0))) return r.id + ' at Level ' + L + ' unlearned a step';
        was = b;
      }
    }
    /* ...and every line about it says so: the other Trees are named wherever a language says where the points go (the first day's tip says only that
       each new point is spent: early.js gs_auto, 2026-12-25) */
    for (const [lang, others] of [['', /other Trees/], ['pt-BR/', /outr[oa]s/], ['pl-PL/', /pozostał/]]) {
      for (const [file, line] of [['roads.js', /^ *auto_tip: .*$/m], ['setguide.js', /^ *top_talents_2: .*$/m]]) {
        const said = (line.exec(readFileSync(join(ROOT, 'src/data/text', lang, file), 'utf8')) || [''])[0];
        if (!others.test(said)) return lang + file + ' says Auto-Allocate keeps to one Road: ' + said.trim();
      }
    }
    if (!/Auto-Allocate spends [^.]*other Trees/.test(readFileSync(join(ROOT, 'src/data/how-to-play.js'), 'utf8'))) return 'how-to-play.js says Auto-Allocate keeps to one Talent Tree';
    const sworn = M.R.autoSpend(M.R.cleanBuild({ weapon: 'shield', follow: 'gatehouse', steps: { gatehouse: 12 } }), 60);
    if (M.R.pointsAt(60).road !== M.R.spentRoad(sworn)) return 'a hero with its Vow keeps a point back';
    const own = M.R.autoSpend(M.R.cleanBuild({ weapon: 'shield', follow: 'gatehouse', steps: { gatehouse: 4 }, picks: { 'gatehouse.c1': 'deep_breath' } }), 30);
    return own.picks['gatehouse.c1'] === 'deep_breath' ? null : 'auto-spend changed a pick the player made';
  },

  /* EVERY EFFECT ON A BLOW moves it by its share while its condition holds, and by nothing while it doesn't */
  'each-share-holds-on-its-condition': (M) => {
    const want = (name, got, w) => (near(Math.round(got * 1e4) / 1e4, w) ? null : name + ' makes the blow x' + got + ', not x' + w);
    const rec = (self, o = {}) => ({ ...M.RR.partyRoads([{ self, types: null, roles: null, rolesBp: 0, allies: {}, foes: 0, ...o }])[0] });
    const swarm = () => foe(M, 9, 'swarm');
    const bleed = { s: 'bleed', src: 1, left: 1000, scale: 1000 };
    const list = [
      ['Damage', { dealt: 1000 }, {}, swarm(), {}, null, 1.1], ['a Critical Chance of 10% on a hit that is not critical', { crit: 1000 }, {}, swarm(), {}, null, 1],
      ['Basic Attacks on a swing', { basic: 1000 }, {}, swarm(), {}, null, 1.1], ['Basic Attacks on an ability', { basic: 1000 }, {}, swarm(), {}, { id: 'power_strike' }, 1],
      ['Bleed on a bleed', { bleed: 1000 }, {}, swarm(), {}, { id: 'bleed', dot: true }, 1.1], ['Bleed on a burn', { bleed: 1000 }, {}, swarm(), {}, { id: 'burning', dot: true }, 1],
      ['high Health at 80%', { high: 1000 }, { hp: 800 }, swarm(), {}, null, 1.1], ['high Health at 79%', { high: 1000 }, { hp: 790 }, swarm(), {}, null, 1],
      ['wounded at 79%', { mid: 1000 }, { hp: 790 }, swarm(), {}, null, 1.1], ['wounded at 80%', { mid: 1000 }, { hp: 800 }, swarm(), {}, null, 1],
      ['shielded', { shielded: 1000 }, { shield: 5 }, swarm(), {}, null, 1.1], ['shielded with no shield', { shielded: 1000 }, {}, swarm(), {}, null, 1],
      ['a low target', { exec: 1000 }, {}, swarm(), { hp: 340, maxHp: 1000 }, null, 1.1], ['a target at 35%', { exec: 1000 }, {}, swarm(), { hp: 350, maxHp: 1000 }, null, 1],
      ['a fresh target', { fresh: 1000 }, {}, swarm(), { hp: 800, maxHp: 1000 }, null, 1.1], ['a target at 79%', { fresh: 1000 }, {}, swarm(), { hp: 790, maxHp: 1000 }, null, 1],
      ['armored', { armored: 1000 }, {}, foe(M, 9, 'brute'), {}, null, 1.1], ['armored on a swarm', { armored: 1000 }, {}, swarm(), {}, null, 1],
      ['a bleeding target', { bleeding: 1000 }, {}, swarm(), { statuses: [bleed] }, null, 1.1], ['a target that stopped bleeding', { bleeding: 1000 }, {}, swarm(), { statuses: [{ ...bleed, left: 0 }] }, null, 1],
    ];
    for (const [name, self, o, m, mo, tag, w] of list) {
      const u = hero(M, o); u.roads = rec(self);
      const bad = want(name, shareOn(M, scaleFight(M, [u, Object.assign(m, mo)]), u, m, tag), w);
      if (bad) return bad;
    }
    /* the crowd: four monsters in the fight */
    for (const [n, w] of [[4, 1.1], [3, 1]]) {
      const u = hero(M), ms = Array.from({ length: n }, (_, i) => foe(M, 9 + i, 'swarm')); u.roads = rec({ crowd: 1000 });
      const bad = want(n + ' enemies', shareOn(M, scaleFight(M, [u, ...ms]), u, ms[0], null), w); if (bad) return bad;
    }
    /* a type raises its own abilities, the burn a Rune Attack lit with them, and the Favored Enemy its roles */
    for (const [tag, w] of [[{ id: 'flame_strike' }, 1.2], [{ id: 'burning', dot: true }, 1.2], [{ id: 'power_strike' }, 1], [null, 1]]) {
      const u = hero(M), m = swarm(); u.roads = rec({}, { types: { rune: 2000 } });
      const bad = want('Rune Attack on ' + (tag ? tag.id : 'a swing'), shareOn(M, scaleFight(M, [u, m]), u, m, tag), w); if (bad) return bad;
    }
    for (const [role, w] of [['brute', 1.12], ['swarm', 1]]) {
      const u = hero(M), m = foe(M, 9, role); u.roads = rec({}, { roles: ['brute', 'warder'], rolesBp: 1200 });
      const bad = want('the Favored Enemy on a ' + role, shareOn(M, scaleFight(M, [u, m]), u, m, null), w); if (bad) return bad;
    }
    return null;
  },

  /* WHAT A HERO TAKES: its own cut stops at 35%, the cuts that hold on a condition at 35% together, and the kinds multiply */
  'cuts-and-their-limits': (M) => {
    const rec = (self, o = {}) => M.RR.partyRoads([{ self, types: null, roles: null, rolesBp: 0, allies: {}, foes: 0, ...o }])[0];
    const at = (r, o, n = 1) => { const u = hero(M, o), ms = Array.from({ length: n }, (_, i) => foe(M, 9 + i, 'brute')); u.roads = r; return shareOn(M, scaleFight(M, [u, ...ms]), u, ms[0], null, true); };
    const is = (name, got, w) => (Math.abs(got - w) < 1e-3 ? null : name + ': the blow lands x' + got + ', not x' + w);
    return is('a cut of 10%', at(rec({ taken: -1000 })), 0.9) || is('First In', at(rec({ taken: 2000 })), 1.2)
      || is('below 80% Health', at(rec({ lowTaken: -1500 }), { hp: 790 }), 0.85) || is('at 80% Health', at(rec({ lowTaken: -1500 }), { hp: 800 }), 1)
      || is('three attackers', at(rec({ packTaken: -800 }), {}, 3), 0.92) || is('two attackers', at(rec({ packTaken: -800 }), {}, 2), 1)
      || is('both conditions past the limit', at(rec({ lowTaken: -3000, packTaken: -3000 }), { hp: 100 }, 3), 0.65)
      || is('weaker monsters', at(rec({}, { foes: -1000 })), 0.9) || is('weaker monsters past the limit', at(rec({}, { foes: -9000 })), 0.8)
      || is('the kinds multiply', at(rec({ taken: -1000, lowTaken: -1000 }, { foes: -1000 }), { hp: 100 }), 0.729)
      || (M.R.heldAt('taken', -9000) === -M.D.LIMITS.taken && M.R.heldAt('mana', -9000) === -M.D.LIMITS.mana && M.R.heldAt('dealt', 9000) === 9000 ? null : 'a hero\'s own cut has no limit')
      || (() => { /* two full Roads, every pick, 200 Bonus Ranks a line: the rows themselves stay inside the limits */
        for (const a of M.D.ROADS) for (const c of M.D.roadsOf(a.weapon)) {
          const b = build(M, a.weapon, { [a.id]: 12, [c.id]: 12 }, { both: [a, c].flatMap((r) => [r.id + '.c1', r.id + '.c2']), bonus: { [a.id]: 200, [c.id]: 200 }, hearth: { guard: 200, mana: 200, crit: 10 } });
          for (const k of ['taken', 'mana']) { const raw = M.R.effectsOf(b).reduce((s, e) => s + (e.k === k ? e.bp : 0), 0); if (raw < -M.D.LIMITS[k]) return a.id + ' with ' + c.id + ' adds ' + raw + ' of ' + k + ', past its limit'; }
        }
        return null;
      })();
  },

  /* A CHOICE BETWEEN FRESH AND FALLING TARGETS (Andy's report, 2026-12-27): an enemy's last 35% of Health is more of the fight than its first 20%, so the
     Talent for the first pays more. Real parties, Bold, Depth 25: even at about 1.4 for a Wand and 2.2 for a Hammer (Flashpoint stood at 1). */
  'an-opening-talent-pays-for-its-shorter-window': (M) => {
    let pairs = 0;
    for (const r of M.D.ROADS) for (const c of ['c1', 'c2']) {
      const of = (k) => r[c].flatMap((o) => o.fx).find((e) => e.k === k), low = of('exec'), first = of('fresh');
      if (!low || !first) continue;
      pairs++;
      const x = first.bp / low.bp;
      if (x < 1.2 || x > 2.3) return r.id + ' pays ' + first.bp / 100 + '% above 80% Health and ' + low.bp / 100 + '% below 35%';
    }
    return pairs === 5 ? null : pairs + ' Roads offer the choice, not 5';
  },

  /* THE PARTY'S SHARES go to the others and never back to their giver, add up, stop at their limit, and count what a status already does */
  'the-party-shares': (M) => {
    const wall = build(M, 'shield', { shieldwall: 12 }), path = build(M, 'ranged', { pathfinder: 12 });
    const [t, b, h] = rows(M, [wall, path, null]);
    const gives = 9 * 80 + 800;
    if (t.party.taken !== 0 || b.party.taken !== -gives || h.party.taken !== -gives) return 'a full Shieldwall gives its holder ' + t.party.taken + ', the others ' + b.party.taken + ' and ' + h.party.taken;
    if (b.party.dealt !== 200 || t.party.dealt !== 9 * 25 + 400 || h.party.dealt !== 200 + 9 * 25 + 400) return 'party damage: ' + [t, b, h].map((r) => r.party.dealt).join();
    if (h.lowTaken !== -1200 || t.lowTaken !== 0 || h.exec === 500 || !h.on || h.on.exec !== 500) return 'a conditional share went astray: ' + JSON.stringify(h);
    if (rows(M, [null, null]) !== null) return 'a party with no build carries a record';
    const three = rows(M, [wall, wall, wall, null])[3];
    const u = hero(M), m = foe(M, 9, 'brute'), inst = scaleFight(M, [u, m]); u.roads = { ...three, lowTaken: 0 };
    const alone = shareOn(M, inst, u, m, null, true);
    if (Math.abs(alone - 0.8) > 1e-3) return 'three Shieldwalls take off ' + (1 - alone) + ', past the 20% limit';
    /* a guard that takes 7% already leaves the Talents the room under 20% */
    u.roads = { ...three, lowTaken: 0 };
    const guarded = shareOn(M, inst, u, m, null, true, { guardedPm: -100, markPm: -100 });
    const status = M.AM.ratioOf(M.AM.stepsOf(0.9));
    if (Math.abs(guarded * status - 0.8) > 1e-3) return 'a guard and three Shieldwalls together land x' + guarded * status + ', not x0.8';
    const foes = rows(M, [build(M, 'restoration', { withering: 12 }), build(M, 'destruction', { deep_frost: 12 }), build(M, 'club', { landslide: 12 }), build(M, 'dual_axe', { bloodletting: 12 }, { picks: { 'bloodletting.c2': 'weak_grip' } })]);
    if (foes.some((r) => r.foes !== -2000)) return 'monsters deal ' + foes.map((r) => r.foes).join() + ', not 20% less for everyone';
    return null;
  },

  /* HEALS, SHIELDS, MANA, FOOD AND DRINK, on the scale and off it */
  /* THE FIRST ROAD STEPS (owner 2026-12-25; roads.js firstSteps): each adds firstStepBp on a starting ground, spread over the Roads or not, none past the
     third, and never moves the Talents' own damage */
  'the-first-steps': (M) => {
    const { firstSteps: N, firstStepBp: B } = M.D.ROAD_RULES, [r, r2] = M.D.roadsOf('sword'), of = (steps) => rows(M, [build(M, 'sword', steps)])[0];
    if (N * B < 350 || N * B > 600) return 'the first Talents are worth ' + (N * B) / 100 + '%, not about a twentieth';
    for (let n = 0; n <= N + 2; n++) if (of({ [r.id]: n }).first !== B * Math.min(N, n)) return n + ' steps add ' + of({ [r.id]: n }).first;
    if (of({ [r.id]: 1, [r2.id]: 2 }).first !== N * B) return 'three steps over two Roads add ' + of({ [r.id]: 1, [r2.id]: 2 }).first;
    if (of({}).dealt !== 0) return 'a hero with no Talents hits ' + of({}).dealt + ' off its own damage';
    return rows(M, [M.R.cleanBuild({ weapon: 'neutral' }), build(M, 'sword', { [r.id]: 3 })])[0].first === 0 ? null : 'a hero with no Roads to walk gains from them';
  },
  'heals-and-costs': (M) => {
    const rec = (self) => M.RR.partyRoads([{ self, types: null, roles: null, rolesBp: 0, allies: {}, foes: 0 }])[0];
    for (const scale of [true, false]) {
      const u = hero(M), low = H(M, 2, 13, 3, 'tank', { hp: 600, maxHp: 1000 }), fine = H(M, 3, 14, 3, 'tank', { hp: 700, maxHp: 1000 });
      const inst = scale ? scaleFight(M, [u, low, fine]) : inst2(M, world(M, [u, low, fine], { phase: 'fight' }));
      const heal = (r, c) => { if (r) u.roads = rec(r); else delete u.roads; return scale ? M.AM.healAmount(inst, u, 1e8, { rng: NOROLL, ...c }) : M.AM.chainHeal(inst, u, 1e6, c); };
      const x = (r, c) => heal(r, c) / heal(null, c), is = (n, got, w) => (Math.abs(got - w) < 1e-3 ? null : (scale ? '' : 'off the scale, ') + n + ' x' + got + ', not x' + w);
      const bad = is('Healing', x({ heal: 1000 }, { to: fine }), 1.1) || is('a heal below 70%', x({ healLow: 1000 }, { to: low }), 1.1) || is('a heal at 70%', x({ healLow: 1000 }, { to: fine }), 1)
        || is('a shield', x({ shield: 1000, heal: 1000 }, { shell: true, to: low }), 1.2) || is('a heal with Shields', x({ shield: 1000 }, { to: low }), 1)
        || is('a Recovery ability', x({ recov: 1000 }, { to: u, recovery: true }), 1.1) || is('another heal with Recovery', x({ recov: 1000 }, { to: u }), 1);
      if (bad) return bad;
      const cost = (r) => { if (r) u.roads = rec(r); else delete u.roads; return M.AM.manaOn(inst, u, 1e6); }, meal = (r, s) => { if (r) u.roads = rec(r); else delete u.roads; return M.AM.supplyOn(inst, u, s, 1e6); };
      const m = is('mana', cost({ mana: -2000 }) / cost(null), 0.8) || is('food', meal({ food: 3000 }, 'hp') / meal(null, 'hp'), 1.3) || is('a drink', meal({ food: 3000 }, 'mana') / meal(null, 'mana'), 1.3);
      if (m) return m;
      u.roads = rec({ healIn: 1500 });
      if (M.TR.healInPm(inst, u) !== 150) return 'Healing Received of 15% reads ' + M.TR.healInPm(inst, u);
    }
    return null;
  },

  /* A COUNTER'S COOLDOWN, 20% shorter on every reader of its row, and maximum Health */
  'counters-and-health': (M) => {
    const u = hero(M), r = rows(M, [build(M, 'shield', { shieldwall: 4, gatehouse: 8 }, { picks: { 'shieldwall.c1': 'ready_guard' } })])[0];
    M.RR.syncRoads(u, r, 1000);
    if (M.TR.rowFor(u, 'stand_fast').cdMs !== Math.round(M.AD.ABILITIES.stand_fast.cdMs * 0.8)) return 'Stand Fast waits ' + M.TR.rowFor(u, 'stand_fast').cdMs;
    if (M.TR.rowFor(u, 'power_strike').cdMs !== M.AD.ABILITIES.power_strike.cdMs) return 'an ability that is no Counter waits less';
    if (u.maxHp !== 1100) return 'Thick Oak makes 1000 Health ' + u.maxHp;
    if (u.hp !== 1100) return 'a hero at full Health starts the hunt at ' + u.hp + ' of 1100';
    const hurt = hero(M, { hp: 400 });
    M.RR.syncRoads(hurt, r, 1000);
    if (hurt.hp !== 400 || hurt.maxHp !== 1100) return 'a hurt hero should keep its 400 Health of 1100, not ' + hurt.hp + ' of ' + hurt.maxHp;
    /* the next settle keeps a wound: 1050 of 1100 is over the maximum without Talents, and is not full */
    hurt.hp = 1050;
    M.RR.syncRoads(hurt, r, 1000);
    if (hurt.hp !== 1050) return 'a settle healed a hurt hero from 1050 to ' + hurt.hp;
    /* Light Harness costs 15% of maximum Health, and still does once syncUnit wrote the maximum without Talents again */
    const light = hero(M), v = rows(M, [build(M, 'sword', { crosswind: 12 })])[0];
    for (let i = 0; i < 2; i++) {
      light.maxHp = 1000;
      M.RR.syncRoads(light, v, 1000);
      if (light.maxHp !== 850 || light.hp !== 850) return 'Light Harness leaves ' + light.hp + ' of ' + light.maxHp + ' Health, not 850';
    }
    const low = hero(M, { hp: 300 });
    M.RR.syncRoads(low, v, 1000);
    if (low.maxHp !== 850 || low.hp !== 300) return 'Light Harness leaves a hero on 300 Health at ' + low.hp + ' of ' + low.maxHp;
    M.RR.syncRoads(u, null, 1000);
    return u.roads === undefined ? null : 'a hero whose Talents are gone keeps them';
  },

  /* THE OLDER CHAIN (the Tower, Krell's Hall, the Catacombs): the same shares land there */
  'the-older-chain-lands-them': (M) => {
    const u = hero(M, { maxHit: 1e6 }), m = foe(M, 9, 'swarm'), inst = inst2(M, world(M, [u, m], { phase: 'fight' }));
    inst.monsters = M.MONSTERS;
    if (M.AM.stepsOn(inst)) return 'set-up: this fight is on the scale';
    const [r] = rows(M, [build(M, 'shield', { vanguard: 12 })]);
    const dealt = (x) => { if (x) u.roads = x; else delete u.roads; m.hp = m.maxHp = 1e9; return M.damage.hurt(inst, m, 1e6, u, null, { id: 'basic' }, NOROLL).dmg; };
    const taken = (x) => { if (x) u.roads = x; else delete u.roads; u.hp = u.maxHp = 1e9; return M.damage.hurt(inst, u, 1e6, m, null, null, NOROLL).dmg; };
    const d = dealt(r) / dealt(null), t = taken(r) / taken(null), wd = 1 + (r.dealt + r.on.high) / 1e4, wt = 1 + r.taken / 1e4;
    return Math.abs(d - wd) > 1e-3 ? 'a blow lands x' + d + ', not x' + wd : Math.abs(t - wt) > 1e-3 ? 'a blow at the hero lands x' + t + ', not x' + wt : null;
  },

  /* ARMOR EXPERTISE (Tyler, 2026-12-26): one bonus a hero, its weapon type's own until it picks; 8% less damage taken, 8% of blows dodged on every
     ground, 5% Critical Chance. A damage tick is no blow, so it is never dodged; and a build of nothing gives the bonus and nothing else */
  'armor-expertise': (M) => {
    const D = M.D, on = (id, weapon = 'sword') => M.R.buildOn({ weapons: {}, hearth: {}, expertise: id }, weapon);
    for (const w of new Set(D.ROADS.map((r) => r.weapon))) {
      const want = w === 'shield' ? 'defense' : 'crit';
      if (on(null, w).expertise !== want || on('luck', w).expertise !== want) return w + ' starts on ' + on(null, w).expertise + ', not ' + want;
      if (on('dodge', w).expertise !== 'dodge') return 'a chosen bonus is lost on ' + w;
      const fx = M.R.effectsOf(on(null, w));
      if (fx.length !== 1 || fx[0].from !== 'expertise:' + want) return 'a hero that learned nothing has ' + JSON.stringify(fx);
    }
    const u = hero(M), m = foe(M, 9, 'swarm'), inst = scaleFight(M, [u, m]);
    [u.roads] = rows(M, [on('defense')]);
    const t = shareOn(M, inst, u, m, null, true);
    if (Math.abs(t - 0.92) > 1e-5) return 'Defense takes x' + t + ', not x0.92';
    const [d] = rows(M, [on('dodge')]), turned = (ground, dot) => {
      const sc = sc2(M, 7), h = hero(M, { hp: 1e9, maxHp: 1e9 }), k = ground || inst2(M, world(M, [h, m], { phase: 'fight' }));
      k.monsters = M.MONSTERS;
      h.roads = d;
      for (let i = 0; i < 2000; i++) M.damage.landHit(k, sc, m, h, 1, null, dot ? { id: 'bleed', dot: true } : null);
      return sc.events.filter((e) => e.type === 'miss' && e.dodge === true).length / 2000;
    };
    for (const [where, g] of [['on the scale', inst], ['off it', null]]) { const n = turned(g, false); if (Math.abs(n - 0.08) > 0.02) return 'Dodge turns aside ' + n + ' of the blows ' + where; }
    if (turned(inst, true)) return 'a damage tick was dodged';
    const [c] = rows(M, [on('crit')]);
    return c.crit === 500 ? null : 'Critical Chance reads ' + c.crit;
  },

  /* A WHOLE HUNT through the real settle: heroes who learned nothing play with their Armor Expertise alone; a real build plays the same hunt in ten-minute
     windows and in 100-second ones (watched and closed), and wins more XP */
  'a-real-hunt-both-ways': async (M) => {
    const P = await loadPlay(M.root), roles = ['tank', 'melee_dps', 'ranger', 'healer'];
    const D = { tank: ['shield', 'vanguard'], melee_dps: [null, null], ranger: ['ranged', 'long_shot'], healer: ['restoration', 'withering'] };
    const learned = (role) => { const [w, road] = D[role]; if (!w) return { weapons: {}, hearth: FULL_HEARTH }; const b = M.R.autoSpend(M.R.cleanBuild({ weapon: w, follow: road }), 60); return { weapons: { [w]: { steps: b.steps, picks: b.picks } }, hearth: b.hearth, favored: 'swarm' }; };
    const play = (o) => { const seen = []; const r = P.run('coppercap_warrens', 34, roles, { spanMs: 600000, fullSet: true, secret: '77', plan: { risk: 'steady', danger: 20 }, onWindow: (x) => { for (const e of x.events || []) if (e.type === 'dmg' || e.type === 'heal') seen.push([e.atMs, e.type, e.u, e.t, e.amount]); }, ...o }); return { xp: r.levelXp, seen }; };
    const none = play({}), pick = (id) => ({ learned: () => ({ weapons: {}, hearth: {}, expertise: id }) });
    if (none.seen.length < 200) return 'the hunt landed ' + none.seen.length + ' hits and heals';
    /* each of the three, watched (short windows) and closed (one long one): one hunt, and not the hunt of no bonus */
    for (const id of M.D.EXPERTISE.map((x) => x.id)) {
      const a = play(pick(id)), b = play({ ...pick(id), windowMs: 100000 });
      if (JSON.stringify(a.seen) !== JSON.stringify(b.seen)) return id + ' plays one hunt watched and another closed';
      if (JSON.stringify(a.seen) === JSON.stringify(none.seen)) return id + ' changes nothing in a whole hunt';
    }
    const long = play({ learned }), short = play({ learned, windowMs: 100000 });
    if (JSON.stringify(long.seen) !== JSON.stringify(short.seen)) { const i = long.seen.findIndex((x, k) => JSON.stringify(x) !== JSON.stringify(short.seen[k])); return 'ten minutes and 100 seconds a window play two hunts, from ' + JSON.stringify(long.seen[i]) + ' against ' + JSON.stringify(short.seen[i]); }
    return long.xp > none.xp * 1.05 ? null : 'three damage builds won ' + long.xp + ' XP, none ' + none.xp;
  },
};

const D = 'src/data/roads.js', C = 'src/core/roads.js', RR = 'src/core/hunt/road-rows.js', AM = 'src/core/hunt/amount.js', DM = 'src/core/hunt/damage.js', SIM = 'src/core/combat-sim.js';
const mutants = [
  { name: 'Dodge turns no blow aside', case: 'armor-expertise', edits: [[RR, "const PLAIN = ['dodge', ", 'const PLAIN = [']] },
  { name: 'Dodge is dead on the scale', case: 'armor-expertise', edits: [[DM, '(target.roads ? target.roads.dodge / 10 : 0)', '(target.roads && !piped ? target.roads.dodge / 10 : 0)']] },
  { name: 'a hero that never chose has no bonus', case: 'armor-expertise', edits: [[C, ': expertiseFor(weapon), follow', ': null, follow']] },
  { name: 'Flashpoint pays what Burn Out does', case: 'an-opening-talent-pays-for-its-shorter-window', edits: [[D, "'Flashpoint', [fx('fresh', 1500)]", "'Flashpoint', [fx('fresh', 1100)]"]] },
  { name: 'the first steps add nothing', case: 'the-first-steps', edits: [[RR, 'first: g ? firstOf(g) : 0', 'first: 0']] },
  { name: 'a Vow with no cost', case: 'the-rows-are-whole', edits: [[D, "vow('hold_fast', 'Hold Fast', [fx('taken', -1000)], [fx('dealt', -500)])", "vow('hold_fast', 'Hold Fast', [fx('taken', -1000)], [fx('dealt', 500)])"]] },
  { name: 'a Hearth Point every Level', case: 'the-points', edits: [[C, 'Math.ceil(L / 2) - 1)', 'L - 1)']] },
  { name: 'the guides promise a point every Level to 61', case: 'the-points', edits: [[D, '  steadyTo: 53,', '  steadyTo: 61,']] },
  { name: 'a second Road before Level 100', case: 'what-may-be-learned', edits: [[C, "if (L < R.secondRoadLevel) return { why: 'level', level: R.secondRoadLevel };", '']] },
  { name: 'auto-spend swears the Vow', case: 'auto-spend-is-legal-and-swears-nothing', edits: [[C, 'count(out.steps[r.id]) < VOW && !stepBlock', 'count(out.steps[r.id]) < FULL && !stepBlock']] },
  { name: 'auto-spend fills the other Roads first', case: 'auto-spend-is-legal-and-swears-nothing', edits: [[C, 'for (const r of [main, ...roadsOf(b.weapon).filter((x) => x !== main)]) {', 'for (const r of [...roadsOf(b.weapon).filter((x) => x !== main), main]) {']] },
  { name: 'a wounded hero is read at any Health', case: 'each-share-holds-on-its-condition', edits: [[RR, '  mid: (inst, u) => under(u, LINES.wounded),', '  mid: () => true,']] },
  { name: 'a burn is nobody\'s', case: 'each-share-holds-on-its-condition', edits: [[D, "burning: 'rune', ", '']] },
  { name: 'conditional cuts with no limit', case: 'cuts-and-their-limits', edits: [[RR, 'BP + Math.max(-LIMITS.lowTaken, when)', 'BP + when']] },
  { name: 'a hero\'s own cut with no limit', case: 'cuts-and-their-limits', edits: [[C, 'Math.max(-LIMITS[k], bp)', 'bp']] },
  { name: 'a hero shields itself with its party cut', case: 'the-party-shares', edits: [[RR, 'if (!x || j === i) return;', 'if (!x) return;']] },
  { name: 'the party limit counts Talents alone', case: 'the-party-shares', edits: [[AM, '    if (target.roads) base *= roadTaken(inst, target, { party: statusMult(int(c.guardedPm))', '    if (target.roads) base *= roadTaken(inst, target, { party: 1']] },
  { name: 'mana costs read nothing', case: 'heals-and-costs', edits: [[AM, "const k = plain ? 1 : (u.roads && u.roads.mana ? roadShare(u, 'mana') : 1) *", 'const k = plain ? 1 :']] },
  { name: 'every ability waits less', case: 'counters-and-health', edits: [[RR, 'if (r.counter && a.counter) o.cdPm', 'if (r.counter) o.cdPm']] },
  { name: 'a Vow that costs Health costs none', case: 'counters-and-health', edits: [[RR, 'u.maxHp = r.hp > 0 ? Math.max(u.maxHp, max) : max;', 'u.maxHp = Math.max(u.maxHp, max);']] },
  { name: 'a hunt starts short of the Health Talents give', case: 'counters-and-health', edits: [[RR, 'if (full || u.hp > u.maxHp) u.hp = u.maxHp;', '']] },
  { name: 'the older chain reads no Talent', case: 'the-older-chain-lands-them', edits: [[DM, 'const k = roadsOff(inst, source, target, cc);', 'const k = 1;']] },
  { name: 'the party is read once a window', case: 'a-real-hunt-both-ways', edits: [[SIM, '    if (world) syncParty(world, members);\n    // (2)', '    // (2)']] },
];

const R = makeReport('hunt-core/roads');
if (!inMutantBatch()) {
  const M = await load(ROOT);
  for (const [name, fn] of Object.entries(cases)) { let why; try { why = await fn(M); } catch (e) { why = 'threw ' + ((e && e.stack) || e); } R.ok(!why, name + ': ' + why); }
}
casesDone(R);
const whys = await judgeMutants(mutants, async (mu) => {
  const p = plant(mu.edits, ['src/render', 'supabase/functions/hr-accrue', 'tests/hunt-core/fixtures']);
  try { return await cases[mu.case](await load(p.root)); } finally { p.done(); }
});
mutants.forEach((mu, i) => R.ok(caughtBy(whys[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[i])));
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + mutants.length + ' mutants');
R.finish();
