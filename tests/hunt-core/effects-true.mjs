// tests/hunt-core/effects-true.mjs — WHAT A CARD SAYS IS WHAT A HUNT GIVES. Run by run-all.mjs.
//
// The class (Tyler, 2026-12-25: "i'm asking for audits bro"): Strength sat on every melee weapon and moved no hit on a hunting ground, a
// critical hit was never one, a meal said 5% and gave 3.5%. Each rule had its own unit test, and no test held the number a PLAYER reads to
// a hunt. This one plays the real settle (fixtures/effect-lab.mjs): one hero's hunt, and the same instants again with one thing changed, so
// the two blows compared are the same blow. Every Trait, every rank, pick and Vow of every Road, every Hearth attribute and Favored Enemy,
// every meal and imbuement kind, and every number an item can carry is worn once, and the blows it touches must move by what it says.
//
//   traits    the percent on its card (render/source-names.js traitRule, rank III; a trade's two)
//   talents   its row of src/data/roads.js, beside what the same hero already had
//   gear      the numbers an item carries, meals and imbuements
//
// A blow counts for a claim when it moved by that claim, to the point a whole number allows (`judge`). Not enough such blows, too many that
// moved by something else, or a sum off by more than MARGIN is red. EXCEPTIONS is the list of claims that do NOT show, each with its reason.
// IT ONLY SHRINKS: an exception that shows is red too, so a stat that starts to count comes off the list the day it does.
//
// mutant-anchors: src/core/hunt/road-rows.js src/core/hunt/amount.js src/data/gear-steps.js
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { suiteH4 } from './fixtures/h4.js';
import { PLAY_TREES } from './fixtures/play-ground.mjs';
import { loadLab } from './fixtures/effect-lab.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

/* a sum may miss its claim by this much: a tenth of the claim, or 0.4 of a point where that is more */
const MARGIN = Object.freeze({ share: 0.1, points: 0.004 });
const ENOUGH = 3; // blows that moved by the claim
const LEVEL = 157, GROUND = 'gallowgate'; // the highest open ground: a blow is large enough to read a percent on

/* WHAT DOES NOT SHOW, AND WHY. `held`: the test that does hold it. */
const EXCEPTIONS = Object.freeze({
  'trait brimful': 'no percent on a blow; held: trait-acts.mjs overheal',
  'trait spare_bolt': 'no percent on a blow; held: trait-acts.mjs repeat',
  'trait crust_of_ice': 'no percent on a blow; held: trait-acts.mjs crust',
  'trait wide_embers': 'no percent on a blow; held: trait-acts.mjs wide',
  'trait lingering_wounds': 'no percent on a blow; held: trait-acts.mjs linger',
  'trait reciprocity': 'no percent on a blow; held: trait-acts.mjs give_back',
  'imbuement life_leech': 'a share of the damage back, no percent on a blow; held: amount.mjs leech',
  'imbuement thrift': 'uses fewer supplies, no percent on a blow; held: amount.mjs supply',
  /* off a summoned boss Strength moves no hit; Tyler said on 2026-12-25 to make it count (branch claude/project-thread-ul8esz). When that joins, these three come off */
  'stat Strength': 'does nothing on a hunting ground yet', 'stat Ranged Strength': 'does nothing on a hunting ground yet', 'stat Magic Strength': 'does nothing on a hunting ground yet',
});

const near = (a, b) => Math.abs(a - b);
/* DO `pairs` [[as it is, changed]] SAY `f`? `f` is a factor, or [from, to] where the share is added to others that hold on some blows only. A
   blow too small to show a share in whole numbers is no witness. `exact`: rounded once, so its own whole number is the proof and no sum is asked.
   `whole`: the share is on every one of `pairs`, so where each is too small (a Bleed's tick is 7) their sum is the witness. Answers null, or why not. */
function judge(pairs, f, { always = false, exact = false, whole = false, slack = 1 } = {}) {
  const [f0, f1] = Array.isArray(f) ? f : [f, f], small = near(f0, 1) < near(f1, 1) ? f0 : f1;
  let hits = 0, still = 0, other = 0, x0 = 0, y0 = 0;
  for (const [x, y] of pairs || []) {
    if (near(x * small, x) < (exact ? 0.6 : 1.5)) continue;
    const by = slack + (exact ? 0 : 0.005 * x);
    if (y >= Math.min(f0, f1) * x - by && y <= Math.max(f0, f1) * x + by) { hits++; x0 += x; y0 += y; } else if (near(y, x) <= 0.5) still++; else other++;
  }
  const say = hits + ' blows by ' + pct(f0) + (f1 !== f0 ? ' to ' + pct(f1) : '') + ', ' + still + ' not at all, ' + other + ' by something else' + (hits ? ' (' + pct(y0 / x0) + ' in all)' : '');
  const off = Math.max(MARGIN.points, MARGIN.share * near(small, 1)), within = (x, y, by) => y / x >= Math.min(f0, f1) - by && y / x <= Math.max(f0, f1) + by;
  if (hits >= (exact ? 2 : ENOUGH) && other <= hits && !(always && still > hits / 5) && (exact || within(x0, y0, off + (0.2 * hits) / x0))) return null;
  if (!whole) return say;
  const like = (pairs || []).filter(([x, y]) => near(y, x) <= 3 * near(small, 1) * x + 1.5), all = like.reduce((a, [x, y]) => [a[0] + x, a[1] + y], [0, 0]);
  return like.length >= 20 && like.length > (pairs.length * 3) / 4 && near(all[1] / all[0], 1) > near(small, 1) / 2 && within(all[0], all[1], Math.max(0.004, 0.15 * near(small, 1)) + (0.1 * like.length) / all[0]) ? null : say + '; ' + like.length + ' of ' + (pairs || []).length + ' together ' + pct(all[1] / all[0]);
}
const pct = (f) => (f >= 1 ? '+' : '') + ((f - 1) * 100).toFixed(1) + '%';

/* THE SCENES a window may open on, both sides of the pair alike */
const heroes = (hp, mana) => (w) => { for (const u of w.units) if (u.side === 'hero' && u.alive) { u.hp = Math.round(u.maxHp * hp); if (u.maxMana) u.mana = Math.round(u.maxMana * mana); } };
/* (`held`: three monsters on the hero, which a lone one seldom has: it is how the rule is read, never how often it holds) */
const held = (w) => { heroes(1, 1)(w); const me = w.units.find((u) => u.side === 'hero' && u.alive); if (me) w.units.filter((u) => u.side === 'mon' && u.alive).slice(0, 3).forEach((m) => { m.target = me.id; }); };
const SCENES = Object.freeze({ plain: null, held, full: heroes(1, 1), hurt: heroes(0.45, 0.22), worn: heroes(0.45, 1) });
const slot = (id) => ({ id: 's_' + id, action: { type: 'ability', id }, conditions: [], join: 'and' });

async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + sourceQuery(root));
  const P = await loadLab(root);
  const { ROADS, HEARTH, FAVORED, TYPE_READS, LASTING_TYPE } = await imp('src/data/roads.js'), { buildOn, effectsOf } = await imp('src/core/roads.js');
  const { TRAITS } = await imp('src/data/traits.js'), { traitRule } = await imp('src/render/source-names.js'), { ABILITIES } = await imp('src/data/abilities.js'), { STATUSES } = await imp('src/data/statuses.js');
  const { COMBAT_BALANCE } = await imp('src/core/combat.js'), { IMBUE_RULES } = await imp('src/data/imbue-rules.js'), { mealPct } = await imp('src/core/hunt/amount.js');
  const M = { P, ROADS, HEARTH, FAVORED, TYPE_READS, LASTING_TYPE, buildOn, effectsOf, TRAITS, traitRule, ABILITIES, STATUSES, COMBAT_BALANCE, IMBUE_RULES, mealPct };
  /* (the charms NUMBERS wears, before the first hunt: the engine reads the item list once) */
  for (const [, , over] of NUMBERS) { const id = 'lab_' + Object.keys(over)[0]; P.ITEMS[id] = { id, n: id, slot: 'charm', type: 'charm', ...over }; }
  M.lab = (o) => P.paired({ hunt: GROUND, L: LEVEL, ...o }).S;
  return M;
}
/* PLAY A SHORT HUNT, THEN A LONG ONE FOR WHAT IT COULD NOT READ. `play(names, spanMs)` answers { name: why or null }; most claims read in 25 seconds */
function readAll(names, play, spanMs = 90000) {
  const first = play(names, 25000), left = names.filter((n) => first[n]);
  return left.length ? { ...first, ...play(left, spanMs) } : first;
}

/* A PARTY WITH THE TESTED HERO IN IT: { roles (as the fixture plays them), seat, base } for a kit of effect-lab.mjs gearAt */
const PLAYS_AS = { hatchets: 'melee_dps', scythe: 'melee_dps', swordsman: 'melee_dps', crossbow: 'ranger', grimoire: 'mage' };
function partyFor(M, kit, o = {}) {
  const party = o.party || (['tank', 'melee_dps', 'mage', 'healer'].includes(kit) ? ['tank', 'melee_dps', 'mage', 'healer'] : ['tank', kit, 'mage', 'healer']);
  const seat = party.indexOf(kit);
  const wears = (k) => { if (k !== 'swordsman') return M.P.gearAt(o.L || LEVEL, k); const g = { ...M.P.gearAt(o.L || LEVEL, 'tank') }; delete g.shield; return g; };
  return { roles: party.map((r) => PLAYS_AS[r] || r), seat, base: { equipment: (r, i) => wears(party[i]), ...(kit === 'crossbow' ? { bag: (r, i) => (i === seat ? { bronze_bolts: { loaded: 1 } } : {}) } : {}),
    ...(o.bars ? { bar: (r, i) => (o.bars[i] ? o.bars[i].map(slot) : null) } : {}), ...(o.base || {}) } };
}

/* ── TRAITS ── */
/* the scene a Trait's rule holds in, by what its `when` reads */
function sceneOf(t) {
  const w = t.when, low = w.op === 'lt' || w.op === 'lte';
  if (w.metric === 'allies_below') return w.op === 'eq' ? 'full' : 'hurt';
  if (['party_hp_pct', 'self_hp_pct', 'ally_hp_pct', 'self_mana_pct', 'ally_mana_pct'].includes(w.metric)) return low ? 'hurt' : t.raises === 'heal' ? 'worn' : 'full';
  if (['own_shield', 'shielded'].includes(w.metric) || t.raises === 'heal') return 'worn';
  return t.raises === 'defense' || w.metric === 'target_hp_pct' || w.metric === 'effect_missing' ? 'full' : 'plain';
}
/* what one Trait needs beside that: another party, bar, ground or bag */
const FOUR = ['tank', 'melee_dps', 'mage', 'healer'];
const CASTERS = (kit, scene) => ({ kit, hunt: 'pyre_field', spanMs: 200000, ...(scene ? { scene } : {}) });
const NEEDS = Object.freeze({
  worrier: { kit: 'hatchets' }, red_vein: { kit: 'hatchets' },
  cracked_ore: { kit: 'ranger', party: ['tank', 'ranger', 'melee_dps', 'healer'] },
  clean_break: { kit: 'ranger', party: ['ranger'] },
  thaw: { kit: 'melee_dps', party: FOUR, bars: { 2: ['ember_dart', 'ember_bed'] } },
  pit_prop: { kit: 'healer', party: FOUR, bars: { 3: ['protective_ward', 'greater_mend'], 0: ['shelter'] }, sums: ['dealt', 'allyDealt'] },
  bottom_of_the_quiver: { kit: 'ranger', base: { bag: (r) => (r === 'ranger' ? { bronze_arrows: { loaded: 110, left: 40 } } : {}) } },
  carters_flight: { kit: 'healer', party: ['healer'] }, crag_shelter: { kit: 'healer', party: ['healer'] }, hasks_bargain: { kit: 'melee_dps', party: ['melee_dps'] },
  /* (casters are rare on the highest ground) */
  slate_hand: CASTERS('ranger'), rising_heat: CASTERS('ranger'), floodmark: CASTERS('tank', 'full'), tarred_through: CASTERS('tank', 'full'), dunns_warning: CASTERS('healer', 'worn'), damped_down: CASTERS('healer', 'worn'),
  captains_due: { kit: 'melee_dps', boss: true }, raised_colors: { kit: 'melee_dps', boss: true }, bailey_stand: { kit: 'tank', boss: true },
});
const SUM_OF = { offense: 'dealt', defense: 'taken', heal: 'healed' };
/** THE CLAIMS ON A TRAIT'S CARD at rank III, read off the sentence itself: [[sum, factor]] */
function traitClaims(M, id) {
  const t = M.TRAITS[id], says = M.traitRule(id, 3), all = [...says.matchAll(/([+−-])(\d+(?:\.\d+)?)%/g)].map((m) => 1 + (m[1] === '+' ? 1 : -1) * Number(m[2]) / 100);
  if (t.does || !all.length) return [];
  const own = [[(t.raises === 'offense' && 'dealt') || SUM_OF[t.raises], all[0]]];
  return t.trade ? [...own, [t.trade === 'heal' ? 'healed' : 'taken', all[1]]] : own;
}
function traits(M) {
  const jobs = new Map();
  for (const [id, t] of Object.entries(M.TRAITS)) {
    const need = NEEDS[id], kit = need ? need.kit : (t.best || {}).seat || 'melee_dps', scene = (need && need.scene) || sceneOf(t);
    const key = need ? JSON.stringify(need) : kit + ' ' + scene;
    if (!jobs.has(key)) jobs.set(key, { kit, scene, need: need || {}, ids: [] });
    jobs.get(key).ids.push(id);
  }
  const out = [];
  for (const j of jobs.values()) {
    const boss = j.need.boss ? M.P.PLACES.boss() : null, at = partyFor(M, j.kit, { ...j.need, base: { ...(boss ? boss.base : {}), ...(j.need.base || {}) } });
    const read = readAll(j.ids, (ids, spanMs) => {
      const S = M.lab({ ...at, ...(j.need.hunt || boss ? { hunt: j.need.hunt || boss.hunt } : {}), spanMs, force: SCENES[boss ? 'plain' : j.scene], changes: Object.fromEntries(ids.map((id) => [id, { traits: () => [{ id, rank: 3 }] }])) });
      return Object.fromEntries(ids.map((id) => {
        const claims = traitClaims(M, id), why = claims.map(([sum, f]) => { const w = judge((j.need.sums || [sum]).flatMap((k) => S[id].pairs[k] || []), f); return w && sum + ': ' + w; }).filter(Boolean);
        return [id, !claims.length ? 'its card names no percent' : why.length ? why.join('; ') : null];
      }));
    }, j.need.spanMs || (boss ? 300000 : 90000));
    for (const id of j.ids) out.push(['trait ' + id, read[id]]);
  }
  return out;
}

/* ── TALENTS ── */
const KIT_OF = { shield: 'tank', sword: 'swordsman', club: 'melee_dps', dual_axe: 'hatchets', ranged: 'ranger', crossbow: 'crossbow', javelin: 'skirmisher', scythe: 'scythe', restoration: 'healer', destruction: 'mage', grimoire: 'grimoire' };
/* the sum an effect shows on. `own`: the effects of the same sum its share is added to, beside its own kind */
const WHERE = { taken: ['taken'], lowTaken: ['taken'], packTaken: ['taken'], hp: ['hp'], heal: ['healed', 'healLow'], healLow: ['healed', 'heal'], healIn: ['gotHeal'], shield: ['shield', 'heal'], recov: ['healed', 'heal'],
  mana: ['mana'], food: ['food'], counter: ['rest'], control: ['lasts'], allyTaken: ['allyTaken'], allyLowTaken: ['allyTaken'], allyDealt: ['allyDealt'], allyExec: ['allyDealt', 'allyDealt'], allyFresh: ['allyDealt', 'allyDealt'],
  allyHealIn: ['allyGot'], allyFood: ['allyFood'], allyHp: ['allyHp'], foeDealt: ['allyTaken'], guard: ['taken'], cover: ['allyTaken'], spread: ['dealt'] };
const ALWAYS = ['dealt', 'taken', 'hp', 'allyHp', 'mana', 'food', 'counter', 'foeDealt', 'allyTaken'];
/* the scene an effect shows in; what lands on the hero itself is read with it alone, so that every monster is its own */
const WHOLE = ['dealt', 'crit', 'type', 'basic', 'bleed', 'affliction', 'heal', 'recov', 'healIn', 'taken', 'allyDealt', 'allyTaken', 'allyHealIn', 'foeDealt'];
const HURT = ['healLow', 'heal', 'healIn', 'allyLowTaken', 'allyHealIn', 'food', 'allyFood'], WORN = ['mid', 'lowTaken', 'shielded', 'shield', 'recov'], AT_ME = ['taken', 'lowTaken', 'guard'];
/* a Talent that waits on something rare is read for longer, and a guard over windows that hold it from its cast to its end */
const GUARDED = { spanMs: 180000, windowMs: 12000 };
const PLAY = { plate_piercer: { spanMs: 300000 }, close_ranks: { spanMs: 300000 }, old_scars: { spanMs: 180000 }, rear_guard: GUARDED, broad_rim: GUARDED, slung_shield: GUARDED, shared_cover: GUARDED, covering_arm: GUARDED, even_load: { alone: true, scene: 'held' } };
/* a bar that holds the ability a Talent is about, where the hero's own does not, and on what ground */
const BARS = { raised_shield: ['iron_wall'], hot_iron: ['flame_strike'], ready_guard: ['stand_fast'], hot_edge: ['kindled_edge'], ready_blade: ['parry'], second_breath: ['reprisal'], blood_debt: ['reprisal'], ready_swing: ['crack_plate'], ready_axes: ['rend'],
  red_meal: ['red_harvest'], old_scars: ['red_harvest'], last_one_up: ['red_harvest'], keen_eye: ['hunters_mark'], quick_crank: ['siege_bolt'], pavise: ['take_cover'], from_cover: ['take_cover'], long_barb: ['pinning_throw'], quick_throw: ['pinning_throw'],
  rear_guard: ['hold_ground'], broad_rim: ['hold_ground'], shared_cover: ['hold_ground'], covering_arm: ['hold_ground'], slung_shield: ['hold_ground'], strong_finish: ['finishing_throw'], quick_reel: ['reap'], heavy_links: ['shackle'],
  running_water: ['clear_spring'], clear_mind: ['fireball'], quick_reader: ['unwrite'], long_curse: ['unwrite'], loose_leaves: ['slow_rot', 'turn_the_page'] };

/** WHAT ONE CHANGE OF BUILD SAYS, an entry an effect: { k, type, sum, f, always, mine(ability) }. `was`, `now`: effectsOf the two builds. */
function talentClaims(M, was, now, bar) {
  const worth = (e) => (e.k === 'crit' ? e.bp * (M.COMBAT_BALANCE.critMult - 1) : e.bp) / 10000;
  const add = (list, ok) => list.filter(ok).reduce((a, e) => a + worth(e), 0);
  const onBlow = (e) => !WHERE[e.k];
  const out = [];
  for (const e of now) {
    const same = (x) => x.k === e.k && x.type === e.type, gain = add(now, same) - add(was, same);
    if (out.some((c) => c.k === e.k && c.type === e.type) || !gain) continue;
    const at = WHERE[e.k], beside = at ? (x) => at.slice(1).includes(x.k) : onBlow;
    /* what the hero already had of the same total: its own kind surely, a kind beside it on some blows only */
    const had = add(was, same), more = was.filter((x) => !same(x) && beside(x)), sure = add(more, (x) => ['dealt', 'crit', 'heal'].includes(x.k));
    let f = [1 + gain / (1 + had + add(more, (x) => worth(x) < 0 || ['dealt', 'crit', 'heal'].includes(x.k))), 1 + gain / (1 + had + sure + add(more, (x) => worth(x) > 0 && !['dealt', 'crit', 'heal'].includes(x.k)))];
    /* a guard's own cut grows, so what gets through shrinks */
    if (e.k === 'guard' || e.k === 'cover') {
      const cut = -M.STATUSES[M.ABILITIES[bar[0]].selfStatus].takenPm / 1000, g = (l) => 1 + add(l, (x) => x.k === 'guard'), through = (l) => 1 - cut * g(l) * (e.k === 'cover' ? add(l, (x) => x.k === 'cover') : 1);
      f = [through(now) / through(was), through(now) / through(was)];
    }
    out.push({ k: e.k, type: e.type, sum: at ? at[0] : 'dealt', f, always: ALWAYS.includes(e.k), mine: kindTest(M, e) });
  }
  return out;
}
/* which abilities' blows an effect is about */
function kindTest(M, e) {
  const type = (ab) => (ab === 'basic' ? 'basic' : (M.ABILITIES[ab] || {}).type || M.LASTING_TYPE[ab]);
  if (e.k === 'type') return (ab) => M.TYPE_READS[e.type].includes(type(ab));
  if (e.k === 'basic') return (ab) => ab === 'basic';
  if (e.k === 'bleed') return (ab) => (M.STATUSES[ab] || {}).key === 'bleed';
  if (e.k === 'affliction') return (ab) => (M.STATUSES[ab] || {}).affliction === true;
  if (e.k === 'counter') return (ab) => (M.ABILITIES[ab] || {}).counter === true;
  return () => true;
}
/* one sum of a pair of hunts against one claim */
const judgeTalent = (pairs, c) => judge((pairs[c.sum] || []).filter((p) => c.mine(p[2])), c.f,
  { always: c.always, whole: WHOLE.includes(c.k), ...(['mana', 'rest', 'hp', 'allyHp', 'lasts'].includes(c.sum) ? { exact: true, ...(['rest', 'lasts'].includes(c.sum) ? { slack: 100 } : {}) } : {}) });

/* EVERY ASK [name, the build before, the build after] on weapon type `weapon`, worn by `kit`: { name: why or null } */
function readTalents(M, weapon, kit, asks) {
  const says = (b) => M.effectsOf(M.buildOn(b, weapon)), jobs = new Map(), claims = {}, why = {};
  for (const [name, was, now] of asks) {
    claims[name] = talentClaims(M, says(was), says(now), BARS[name]);
    why[name] = claims[name].length ? {} : { row: 'its row changes nothing' };
    for (const c of claims[name]) {
      const play = { scene: HURT.includes(c.k) ? 'hurt' : WORN.includes(c.k) ? 'worn' : 'full', alone: AT_ME.includes(c.k) && kit !== 'tank', bar: BARS[name] || null, ...PLAY[name] }, key = JSON.stringify(play);
      if (!jobs.has(key)) jobs.set(key, { ...play, asks: new Map() });
      const at = jobs.get(key).asks;
      at.set(name, { was, now, claims: [...(at.has(name) ? at.get(name).claims : []), c] });
    }
  }
  for (const j of jobs.values()) {
    const at = partyFor(M, kit, j.alone ? { party: [kit] } : {});
    if (j.bar) at.base.bar = (r, i) => (i === at.seat ? j.bar.map(slot) : null);
    const read = readAll([...j.asks.keys()], (names, spanMs) => {
      /* (the builds before first: a change is read against one already played) */
      const before = {}, after = {};
      for (const name of names) { const { was, now } = j.asks.get(name), k = JSON.stringify(was); before[k] = { learned: () => was }; after[name] = { learned: () => now, against: k }; }
      const S = M.lab({ ...at, state: true, spanMs, ...(j.windowMs ? { windowMs: j.windowMs } : {}), force: SCENES[j.scene], changes: { ...before, ...after } });
      return Object.fromEntries(names.map((name) => [name, j.asks.get(name).claims.map((c) => [c, judgeTalent(S[name].pairs, c)]).filter(([, w]) => w).map(([c, w]) => c.k + (c.type ? ' ' + c.type : '') + ': ' + w).join('; ') || null]));
    }, j.spanMs);
    for (const [name, w] of Object.entries(read)) if (w) why[name][j.scene + j.alone] = w;
  }
  return asks.map(([name]) => ['talent ' + name, Object.values(why[name]).join('; ') || null]);
}
/* every step of a weapon type's three Roads that adds something */
function talents(M, weapon) {
  const asks = [];
  for (const r of M.ROADS.filter((x) => x.weapon === weapon)) {
    const build = (n, a = 0, b = 0, bonus = 0) => ({ weapons: { [weapon]: { steps: { [r.id]: n }, ...(bonus ? { bonus: { [r.id]: bonus } } : {}), picks: { [r.id + '.c1']: r.c1[a].id, [r.id + '.c2']: r.c2[b].id } } }, hearth: {} });
    asks.push([r.id, build(11), build(11, 0, 0, 400)]); // (near five ranks at once: one alone is under a point of a blow)
    r.c1.forEach((o, i) => asks.push([o.id, build(3), build(4, i)]));
    r.c2.forEach((o, i) => asks.push([o.id, build(7), build(8, 0, i)]));
    asks.push([r.vow.id, build(11), build(12)]);
  }
  return readTalents(M, weapon, KIT_OF[weapon], asks);
}
/* the Hearth's six attributes at ten ranks, on a healer, who uses them all; and the three Favored Enemies */
function hearth(M) {
  const build = (h, favored) => ({ weapons: { restoration: { steps: {}, picks: {} } }, hearth: h, ...(favored ? { favored } : {}) });
  const out = readTalents(M, 'restoration', 'healer', M.HEARTH.map((h) => ['hearth ' + h.id, build({}), build({ [h.id]: 10 })]));
  const at = partyFor(M, 'melee_dps'), read = readAll(M.FAVORED.map((f) => f.id), (ids, spanMs) => {
    const S = M.lab({ ...at, spanMs, force: SCENES.full, changes: Object.fromEntries(ids.map((id) => [id, { learned: () => build({}, id) }])) });
    return Object.fromEntries(ids.map((id) => [id, judge(S[id].pairs.dealt, 1 + M.FAVORED.find((f) => f.id === id).bp / 10000)]));
  }, 300000);
  return [...out, ...Object.entries(read).map(([id, w]) => ['favored ' + id, w])];
}

/* ── GEAR, MEALS AND IMBUEMENTS ── */
/* the numbers an item card shows, each on a charm of its own: [what, the item's field, what it must do]. A factor is the card's own percent;
   'more' and 'less' are for a number that names no percent: the sum must move that way; 'lands' one that decides which blows land at all (Attack taken
   away, since these heroes seldom miss) */
const NUMBERS = [
  ['Might', 'melee_dps', { mightPm: 10 }, 'dealt', 1.01], ['Damage Taken', 'melee_dps', { steadyPm: 100 }, 'taken', 0.9],
  ['Resistance', 'melee_dps', { resistPm: { physical: 65 } }, 'taken', 'less'], ['Critical Chance', 'melee_dps', { critB: 0.1 }, 'dealt', 'more'],
  ['Melee', 'melee_dps', { meleePlus: 6 }, 'dealt', 'more'], ['Ranged', 'ranger', { rangedPlus: 6 }, 'dealt', 'more'], ['Magic', 'mage', { magicPlus: 6 }, 'dealt', 'more'], ['Defense skill', 'melee_dps', { defensePlus: 6 }, 'taken', 'less'],
  ['Attack', 'melee_dps', { atkB: -200 }, 'dealt', 'lands'], ['Ranged Attack', 'ranger', { rangeAtkB: -200 }, 'dealt', 'lands'], ['Magic Attack', 'mage', { magicAtkB: -200 }, 'dealt', 'lands'], ['Defense', 'melee_dps', { defB: 100, armourClass: 'plate' }, 'taken', 'lands'],
  ['Strength', 'melee_dps', { strB: 200 }, 'dealt', 'more'], ['Ranged Strength', 'ranger', { rangeStrB: 200 }, 'dealt', 'more'], ['Magic Strength', 'mage', { magicStrB: 200 }, 'dealt', 'more'],
];
/* where a family of monsters stands, for its Slayer, and Fire, for its ward */
const HOME = { human: GROUND, undead: 'pyre_field', elemental: 'the_icehouse', ember: 'pyre_field' };
function gear(M) {
  const out = [], T = (t) => new Date(t).toISOString();
  for (const [what, kit, over, sum, f] of NUMBERS) {
    const at = partyFor(M, kit, sum === 'taken' ? { party: [kit] } : {}), id = 'lab_' + Object.keys(over)[0], worn = at.base.equipment(at.roles[at.seat], at.seat);
    out.push(['stat ' + what, readAll([id], (ids, spanMs) => {
      const s = M.lab({ ...at, spanMs, force: SCENES.full, changes: { [id]: { equipment: () => ({ ...worn, charm: id }) } } })[id], p = s.pairs[sum] || [];
      if (typeof f === 'number') return { [id]: judge(p, f, { whole: true }) };
      const [x, y] = p.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]), by = y / x - 1;
      return { [id]: f === 'lands' ? (s.parted >= 2 ? null : 'the same blows land with it and without it') : (f === 'more' ? by : -by) >= 0.01 ? null : 'moves ' + sum + ' by ' + pct(1 + by) + ' over ' + p.length + ' blows' };
    })[id]]);
  }
  /* a meal's card says mealPct (windows/inventory/item-facts.js) */
  const buff = (type, magnitude) => ({ buffs: () => [{ type, magnitude, from: T(1.7e12), until: T(4e12) }] });
  for (const [type, n, sum] of [['damage', 3, 'dealt'], ['defense', 5, 'taken']]) {
    const at = partyFor(M, 'melee_dps', sum === 'taken' ? { party: ['melee_dps'] } : {});
    out.push(['meal ' + type, readAll([type], (ids, spanMs) => ({ [type]: judge(M.lab({ ...at, spanMs, force: SCENES.full, changes: { [type]: buff(type, n) } })[type].pairs[sum], 1 + (sum === 'taken' ? -1 : 1) * M.mealPct(type, n) / 100, { whole: true }) }))[type]]);
  }
  /* an imbuement's card says its `pm`; the highest tier of each */
  const top = {};
  for (const [id, row] of Object.entries(M.IMBUE_RULES)) if (row.tier && row.pm && !(top[row.key || id] && M.IMBUE_RULES[top[row.key || id]].tier > row.tier)) top[row.key || id] = id;
  for (const id of Object.values(top)) {
    const row = M.IMBUE_RULES[id], sum = { offense: 'dealt', defense: 'taken', food: 'food' }[row.raises];
    if (!sum) { out.push(['imbuement ' + id.replace(/_\d$/, ''), 'no percent on a blow']); continue; }
    const at = partyFor(M, 'melee_dps', sum === 'taken' ? { party: ['melee_dps'] } : {}), hunt = (row.when && HOME[row.when.eq]) || GROUND;
    out.push(['imbuement ' + id.replace(/_\d$/, ''), readAll([id], (ids, spanMs) => ({ [id]: judge(M.lab({ ...at, hunt, spanMs, force: SCENES[sum === 'food' ? 'hurt' : 'full'], changes: { [id]: { wornImbues: () => [{ id, band: 100, msLeft: 7.2e7 }] } } })[id].pairs[sum],
      1 + (sum === 'taken' ? -1 : 1) * row.pm / 1000) }), 400000)[id]]);
  }
  return out;
}

/* THE VERDICT ON A LIST of [claim, why or null]: a claim that does not show is red but for its exception, and an exception that shows is red */
function verdict(list) {
  const seen = new Set(list.map(([n]) => n));
  if (seen.size !== list.length) return 'two claims share a name: ' + list.map(([n]) => n).filter((n, i, all) => all.indexOf(n) !== i).join(', ');
  const bad = list.filter(([n, w]) => (w === null) === Object.hasOwn(EXCEPTIONS, n)).map(([n, w]) => n + ': ' + (w === null ? 'shows now, so take it off EXCEPTIONS' : w));
  return bad.length ? bad.length + ' of ' + list.length + ' do not do what they say:\n      ' + bad.join('\n      ') : null;
}
const loaded = new Map();
const lab = (M) => { if (!loaded.has(M.root)) loaded.set(M.root, load(M.root)); return loaded.get(M.root); };
const cases = {
  /* the reader itself, on blows made up for it */
  judge: () => {
    const blows = (f) => [60, 80, 120, 75, 90].map((x) => [x, Math.round(x * f)]);
    if (judge(blows(1.1), 1.1)) return 'a tenth more was not read as a tenth more: ' + judge(blows(1.1), 1.1);
    for (const [what, p, f] of [['no change', blows(1), 1.1], ['half of it', blows(1.05), 1.1], ['twice it', blows(1.2), 1.1], ['the wrong way', blows(0.9), 1.1], ['two blows of five', [...blows(1.1).slice(0, 2), ...blows(1).slice(2)], 1.1]]) if (!judge(p, f)) return what + ' was read as a tenth more';
    const many = (f) => Array.from({ length: 40 }, (_, i) => [30 + i, Math.round((30 + i) * f)]);
    if (judge(many(1.02), 1.02, { whole: true })) return 'forty small blows of a fiftieth more were not read by their sum';
    if (!judge(many(1), 1.02, { whole: true }) || !judge(blows(1.01), 1.01, { whole: true })) return 'a sum that did not move, or five small blows, were enough';
    return verdict([['trait brimful', null]]) && verdict([['trait worrier', 'no']]) && !verdict([['trait worrier', null], ['trait brimful', 'no']]) ? null : 'the exceptions list lets a claim by';
  },
  traits: async (M) => verdict(traits(await lab(M))),
  ...Object.fromEntries(Object.keys(KIT_OF).map((w) => ['talents-' + w, async (M) => verdict(talents(await lab(M), w))])),
  hearth: async (M) => verdict(hearth(await lab(M))),
  gear: async (M) => verdict(gear(await lab(M))),
  /* every exception is one the cases read, so none outlives its row */
  exceptions: async (M) => { const L = await lab(M), known = (n) => (n.startsWith('trait ') ? !!L.TRAITS[n.slice(6)] : n.startsWith('stat ') ? NUMBERS.some(([w]) => 'stat ' + w === n) : n.startsWith('imbuement ') && !!L.IMBUE_RULES[n.slice(10) + '_1']);
    const gone = Object.keys(EXCEPTIONS).filter((n) => !known(n)); return gone.length ? 'exceptions of nothing: ' + gone.join(', ') : null; },
};

const RR = 'src/core/hunt/road-rows.js', AM = 'src/core/hunt/amount.js';
const mutants = [
  { name: 'a Talent on a type of ability never lands', case: 'talents-sword', edits: [[RR, 'if (k && r.types[k]) bp += r.types[k];', 'if (k && r.types[k]) bp += 0;']] },
  { name: 'a Counter Talent takes half off the cooldown it says', case: 'talents-sword', edits: [[RR, 'o.cdPm = Math.round(r.counter / 10);', 'o.cdPm = Math.round(r.counter / 20);']] },
  { name: 'the Favored Enemy is worth half', case: 'hearth', edits: [[RR, 'r.roles.includes(roleOf(inst, t))) bp += r.rolesBp;', 'r.roles.includes(roleOf(inst, t))) bp += r.rolesBp / 2;']] },
  { name: 'a Trait card promises more than its rank gives', case: 'traits', edits: [['src/data/gear-steps.js', 'shownPct: Object.freeze({ rank: Object.freeze([1.5, 2.5, 3.5])', 'shownPct: Object.freeze({ rank: Object.freeze([1.5, 2.5, 5])']] },
  { name: 'a meal card says more than the meal gives', case: 'gear', edits: [[AM, '(ratioOf(steps) - 1) * 100;', '(ratioOf(steps) - 1) * 150;']] },
].map((m) => ({ ...m, also: ['src', 'tests/hunt-core/fixtures', ...PLAY_TREES] }));
await suiteH4('hunt-core/effects-true', cases, mutants);
