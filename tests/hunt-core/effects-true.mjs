// tests/hunt-core/effects-true.mjs — WHAT A CARD SAYS IS WHAT A HUNT GIVES. Run by run-all.mjs.
//
// The class (Tyler, 2026-12-25: "i'm asking for audits bro"): Strength sat on every melee weapon and moved no hit on a hunting ground, a
// critical hit was never one, a meal said 5% and gave 3.5%. Each rule had its own unit test, and no test held the number a PLAYER reads to
// a hunt. This one plays the real settle (fixtures/effect-lab.mjs): one hero's hunt, and the same instants again with one thing changed, so
// the two blows compared are the same blow. Every Trait, every rank, pick and Vow of every Road, every Hearth attribute and Favored Enemy,
// every meal and imbuement kind, every number an item can carry, every Signature, arrow, bolt and whetstone is worn once, and the blows it touches
// must move by what it says. (No Clan perk is in the game: the last left with the 2026-10-14 cut, src/core/perks.js. A new one is read here too.)
//
//   traits    the percent on its card (render/source-names.js traitRule, rank III; a trade's two)
//   talents   its row of src/data/roads.js, beside what the same hero already had
//   gear      the numbers an item carries, meals and imbuements
//   signatures  the first thing a hunt with one does that the same hunt without it does not, and the numbers in its line (SIGS)
//   supplies  each ammo's percent in a compare, and what each food and drink restores
//
// A blow counts for a claim when it moved by that claim, to the point a whole number allows (`judge`). Not enough such blows, too many that
// moved by something else, or a sum off by more than MARGIN is red. EXCEPTIONS is the list of claims that do NOT show, each with its reason.
// IT ONLY SHRINKS: an exception that shows is red too, so a stat that starts to count comes off the list the day it does.
//
// mutant-anchors: src/core/hunt/road-rows.js src/core/hunt/big-moves.js src/core/hunt/amount.js src/core/hunt/consumables.js src/data/gear-steps.js src/data/signatures.js
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { suiteH4 } from './fixtures/h4.js';
import { PLAY_TREES } from './fixtures/play-ground.mjs';
import { loadLab } from './fixtures/effect-lab.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

/* a sum may miss its claim by this much: a tenth of the claim, or 0.4 of a point where that is more */
const MARGIN = Object.freeze({ share: 0.1, points: 0.004 });
const ENOUGH = 3; // blows that moved by the claim
const CRIT = 1.5; // a critical hit (src/core/combat.js critMult), typed here: a changed one is a changed claim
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
  /* two monsters by the same two heroes, the second of them winding up: seen in no quarter hour of hunting */
  'signature ledgehide_breeches parry': 'too rare to wait for; held: signature-rules.mjs guard-parry',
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
  const { SIGNATURES } = await imp('src/data/signatures.js'), { ammoDamage } = await imp('src/shell/item-verdicts.js'), { AMOUNT } = await imp('src/data/amount.js'), { CONSUMABLES } = await imp('src/data/consumables.js'), { scaleRowOf } = await imp('src/data/danger.js');
  const { COMBAT_BALANCE } = await imp('src/core/combat.js'), { IMBUE_RULES } = await imp('src/data/imbue-rules.js'), { mealPct } = await imp('src/core/hunt/amount.js');
  const M = { P, ROADS, HEARTH, FAVORED, TYPE_READS, LASTING_TYPE, buildOn, effectsOf, TRAITS, traitRule, ABILITIES, STATUSES, COMBAT_BALANCE, IMBUE_RULES, mealPct, SIGNATURES, ammoDamage, AMOUNT, CONSUMABLES, scaleRowOf };
  /* (the charms NUMBERS wears, before the first hunt: the engine reads the item list once) */
  for (const [, , over] of NUMBERS.filter((n) => !n[2].reinforced)) { const id = 'lab_' + Object.keys(over)[0]; P.ITEMS[id] = { id, n: id, slot: 'charm', type: 'charm', ...over }; }
  M.lab = (o) => P.paired({ hunt: GROUND, L: LEVEL, ...o }).S;
  return M;
}
/* PLAY A SHORT HUNT, THEN A LONG ONE FOR WHAT IT COULD NOT READ, then one three times as long. `play(names, spanMs)` answers { name: why or null }; most claims
   read in 25 seconds. (The third, 2026-12-27: 10 more chance in 100 of a critical hit read 18 of 192 blows, 16 of them whole, one short of nine in ten) */
function readAll(names, play, spanMs = 300000) {
  let read = play(names, 25000);
  for (const span of [spanMs, 3 * spanMs]) { const left = names.filter((n) => read[n]); if (left.length) read = { ...read, ...play(left, span) }; }
  return read;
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
  captains_due: { kit: 'melee_dps', boss: true },
  /* (it lifts every blow of the party, and a blow of another size throws later dice: with a mage in the party whose spell lands first, no later blow was the same one) */
  raised_colors: { kit: 'melee_dps', party: ['tank', 'melee_dps'], boss: true },
  /* (two heroes whose bars end no wind-up: the boss lives longer and its attacks land) */
  bailey_stand: { kit: 'tank', party: ['tank', 'healer'], boss: true, bars: { 0: ['turning_cut'], 1: ['greater_mend'] } },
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
    }, j.need.spanMs || 300000);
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
const PLAY = { old_scars: { spanMs: 2400000 }, broken_seals: { spanMs: 900000 }, rear_guard: GUARDED, broad_rim: GUARDED, slung_shield: GUARDED, shared_cover: GUARDED, covering_arm: GUARDED, even_load: { alone: true, scene: 'held' },
  /* (an off-tank beside a tank seldom has three on it since it drags what it taunts to that tank, group-up.js) */
  firm_ground: { alone: true, scene: 'held' } };
/* a bar that holds the ability a Talent is about, where the hero's own does not, and on what ground */
const BARS = { raised_shield: ['iron_wall'], hot_iron: ['flame_strike'], ready_guard: ['stand_fast'], hot_edge: ['kindled_edge'], ready_blade: ['parry'], second_breath: ['reprisal'], blood_debt: ['reprisal'], ready_swing: ['crack_plate'], ready_axes: ['rend'],
  red_meal: ['red_harvest'], old_scars: ['red_harvest'], last_one_up: ['red_harvest'], keen_eye: ['hunters_mark'], quick_crank: ['siege_bolt'], pavise: ['take_cover'], from_cover: ['take_cover'], long_barb: ['pinning_throw'], quick_throw: ['pinning_throw'],
  rear_guard: ['hold_ground'], broad_rim: ['hold_ground'], shared_cover: ['hold_ground'], covering_arm: ['hold_ground'], slung_shield: ['hold_ground'], strong_finish: ['finishing_throw'], quick_reel: ['reap'], heavy_links: ['shackle'],
  running_water: ['clear_spring'], clear_mind: ['fireball'], quick_reader: ['unwrite'], long_curse: ['unwrite'], loose_leaves: ['slow_rot', 'turn_the_page'] };

/** WHAT ONE CHANGE OF BUILD SAYS, an entry an effect: { k, type, sum, f, always, mine(ability) }. `was`, `now`: effectsOf the two builds. */
function talentClaims(M, was, now, bar) {
  /* (Living Flame comes with Wildfire's step 8, beside the pick made there, and is no percent on a blow; held: ultimates.mjs) */
  [was, now] = [was, now].map((l) => l.filter((e) => e.k !== 'flame'));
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
    out.push({ k: e.k, type: e.type, sum: at ? at[0] : 'dealt', f, share: now.concat(was.map((x) => ({ ...x, bp: -x.bp }))).filter(same).reduce((a, x) => a + x.bp, 0) / 10000, always: ALWAYS.includes(e.k), mine: kindTest(M, e) });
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
/* MORE CHANCE OF A CRITICAL HIT turns some of the same blows critical, and those alone: each by what a critical hit is worth, as many of them as the chance says.
   (One in ten may read otherwise: an earlier critical hit took its enemy past half health, and a bonus that reads health moved with it.) */
function judgeCrit(pairs, share) {
  const n = pairs.length, turned = pairs.filter(([x, y]) => near(y, x) > 0.5), whole = turned.filter(([x, y]) => near(y / x, CRIT) <= 0.02 + 1 / x).length, spread = Math.sqrt(n * share * (1 - share));
  return n * share >= 5 && whole * 10 >= turned.length * 9 && near(turned.length, n * share) <= 2 * spread ? null : turned.length + ' of ' + n + ' blows turned critical (' + whole + ' by all of it) where the card says ' + pct(1 + share);
}
/* one sum of a pair of hunts against one claim */
const judgeTalent = (pairs, c) => c.k === 'crit' ? judgeCrit((pairs[c.sum] || []).filter((p) => c.mine(p[2])), c.share) : judge((pairs[c.sum] || []).filter((p) => c.mine(p[2])), c.f,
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
/* THE PICKS THAT ARE A MOVE (src/data/roads.js LEAP, TWICE, WAVE): the ability each rides on, played alone and off its clock with the pick and without it.
   `share(hits, basic)`: [the share landed, of what], from its cast's own blows in order, { t, n } with a critical hit's extra off; `stuns`: what it hits is Stunned */
const twice = (hits) => { const by = new Map(); for (const h of hits) by.set(h.t, [...(by.get(h.t) || []), h.n]); const two = [...by.values()].filter((l) => l.length === 2); return [two.reduce((a, l) => a + l[1], 0), two.reduce((a, l) => a + l[0], 0), two.length]; };
/* (the rest take a share of the blow at its own target, the hardest one) */
const beside = (hits) => { const top = Math.max(...hits.map((h) => h.n)), rest = hits.length - 1; return [hits.reduce((a, h) => a + h.n, 0) - top, top * rest, rest]; };
const MOVES = Object.freeze({
  dash: { bar: 'cross_cut', share: twice }, loop: { bar: 'harrow', share: twice }, fuse: { bar: 'raking_shot', share: twice }, rip: { bar: 'spear_volley', share: twice },
  leap: { bar: 'anvil_drop', share: beside, stuns: true }, fling: { bar: 'skewer', share: beside, stuns: true },
  wave: { bar: 'circle_of_renewal', share: (hits, basic) => [hits.reduce((a, h) => a + h.n, 0), basic * hits.length, hits.length], stuns: true },
});
const ARMOR = ['brute', 'warder'], ROOM = 0.2; // how far the share may miss, as a share of it: every blow rolls its own damage
function readMove(M, kit, ask, e, spanMs = 300000) {
  const [name, was, now] = ask;
  const mv = MOVES[e.k], at = partyFor(M, kit), sum = [0, 0, 0], basics = [], casts = [];
  let plain = 0, stuns = 0;
  at.base.bar = (r, i) => (i === at.seat ? [slot(mv.bar)] : null);
  M.lab({ ...at, spanMs, windowMs: 4000, force: SCENES.full, changes: { was: { learned: () => was }, now: { learned: () => now, against: 'was' } }, each: (n, w) => {
    if (n !== 'now') return;
    const castOf = (list) => list.find((x) => x.type === 'cast' && x.u === w.me && x.ability === mv.bar), c = castOf(w.b), c0 = castOf(w.a);
    const blows = (list, k) => list.filter((x) => x.type === 'dmg' && x.u === w.me && x.ability === mv.bar && x.atMs === k.atMs).map((x) => ({ t: x.t, n: x.crit ? x.amount / CRIT : x.amount }));
    for (const x of w.b) if (x.type === 'dmg' && x.u === w.me && (x.ability || 'basic') === 'basic') basics.push(x.crit ? x.amount / CRIT : x.amount);
    if (!c || !c0) return;
    const landed = (list, k) => list.some((x) => x.type === 'status_on' && x.status === 'stunned' && x.atMs === k.atMs);
    /* (a Brute's or a Warder's armor takes half of the blow the others are read against) */
    const aimed = w.A.get(c.t) || w.B.get(c.t);
    if (mv.share !== beside || (aimed && !ARMOR.includes((M.P.MONSTERS[aimed.kind] || {}).role))) casts.push(blows(w.b, c)); else return;
    if (landed(w.b, c)) stuns++;
    /* (only a pick that Stuns is asked about a Stun: another hero's can land at the same instant, and its event names no one: a Stun at another hero's cast is no witness, a tank's Shield Throw, 2026-12-27) */
    if (twice(blows(w.a, c0))[2] || (mv.stuns && landed(w.a, c0) && !w.a.some((x) => x.type === 'cast' && x.u !== w.me && x.atMs === c0.atMs))) plain++;
  } });
  const basic = basics.reduce((a, x) => a + x, 0) / basics.length;
  for (const hits of casts) if (hits.length > 1) mv.share(hits, basic).forEach((x, i) => { sum[i] += x; });
  /* (too few of its blows found a second enemy beside the first: a hunt three times as long) */
  if (sum[2] < 10 && spanMs === 300000) return readMove(M, kit, ask, e, 3 * spanMs);
  const got = sum[0] / sum[1], want = e.bp / 10000;
  const why = sum[2] < 10 ? 'only ' + sum[2] + ' blows of it in ' + casts.length + ' casts' : near(got, want) > ROOM * want ? sum[2] + ' blows land ' + (100 * got).toFixed(0) + '% where the card says ' + 100 * want + '%'
    : mv.stuns && stuns * 2 < casts.length ? 'it Stuns in ' + stuns + ' of ' + casts.length + ' casts' : plain ? 'the ability does it without the pick' : null;
  return ['talent ' + name, why && e.k + ': ' + why];
}
/* THE CURSES THAT MOVE (roads.js PAGES): every other monster is near its end, so it falls cursed. What a curse ticks for where it moved to, against what a
   curse the hero cast ticks for on the same kind of monster (each kind takes its own share of a blow); without the pick none moves */
function readPages(M, kit, [name, was, now], e) {
  const at = partyFor(M, kit), cast = {}, moved = {};
  let moves = 0, plain = 0;
  at.base.bar = (r, i) => (i === at.seat ? [slot('slow_rot')] : null);
  const ends = (w) => { SCENES.full(w); w.units.filter((u) => u.side === 'mon' && u.alive).forEach((u, i) => { if (i % 2 === 0) u.hp = Math.max(1, Math.round(u.maxHp * 0.3)); }); };
  M.lab({ ...at, spanMs: 6000000, windowMs: 12000, force: ends, changes: { was: { learned: () => was }, now: { learned: () => now, against: 'was' } }, each: (n, w) => {
    if (n !== 'now') return;
    const turns = (list) => list.filter((x) => x.type === 'status_on' && x.from !== undefined), kind = new Map([...w.B.values()].map((u) => [u.id, u.kind]));
    /* a tick that fells its monster is cut to the Health it had left, so it says nothing of the curse's strength */
    const fell = new Set(w.b.filter((x) => x.type === 'kill').map((x) => x.t + ' ' + x.atMs));
    plain += turns(w.a).length; moves += turns(w.b).length;
    /* the newest curse laid on each monster, a moved one or the hero's own: whose tick this is */
    const last = new Map();
    for (const x of w.b) {
      /* (cast again on a curse that moved here, it keeps the share it moved with: status.js applyStatus) */
      if (x.type === 'status_on' && x.status === 'slow_rot') last.set(x.t, x.stacks !== 1 ? null : x.from !== undefined || last.get(x.t) === moved ? moved : cast);
      if (x.type === 'status_off' && x.status === 'slow_rot') last.delete(x.t);
      const into = x.type === 'dmg' && x.u === w.me && x.ability === 'slow_rot' && kind.has(x.t) && !fell.has(x.t + ' ' + x.atMs) && last.get(x.t);
      if (into) (into[kind.get(x.t)] = into[kind.get(x.t)] || []).push(x.crit ? x.amount / CRIT : x.amount);
    }
  } });
  const total = (l) => l.reduce((a, x) => a + x, 0), both = Object.keys(moved).filter((k) => cast[k] && cast[k].length >= 10), old = both.flatMap((k) => cast[k]), after = both.flatMap((k) => moved[k]);
  const got = total(after) / both.reduce((a, k) => a + moved[k].length * total(cast[k]) / cast[k].length, 0) - 1, want = e.bp / 10000;
  const why = moves < 20 || old.length < 100 || after.length < 100 ? 'only ' + moves + ' curses moved' : near(got, want) > 0.3 * want ? 'a moved curse ticks ' + pct(1 + got) + ' where the card says ' + pct(1 + want) : plain ? 'curses move without the pick' : null;
  return ['talent ' + name, why && e.k + ': ' + why];
}
/* every step of a weapon type's three Roads that adds something */
function talents(M, weapon) {
  const asks = [], moves = [];
  for (const r of M.ROADS.filter((x) => x.weapon === weapon)) {
    const build = (n, a = 0, b = 0, bonus = 0) => ({ weapons: { [weapon]: { steps: { [r.id]: n }, ...(bonus ? { bonus: { [r.id]: bonus } } : {}), picks: { [r.id + '.c1']: r.c1[a].id, [r.id + '.c2']: r.c2[b].id } } }, hearth: {} });
    asks.push([r.id, build(11), build(11, 0, 0, 400)]); // (near five ranks at once: one alone is under a point of a blow)
    r.c1.forEach((o, i) => asks.push([o.id, build(3), build(4, i)]));
    r.c2.forEach((o, i) => { const e = o.fx.find((x) => x.k === 'pages' || MOVES[x.k]), ask = [o.id, build(7), build(8, 0, i)]; if (e) moves.push((e.k === 'pages' ? readPages : readMove)(M, KIT_OF[weapon], ask, e)); else asks.push(ask); });
    asks.push([r.vow.id, build(11), build(12)]);
  }
  return [...readTalents(M, weapon, KIT_OF[weapon], asks), ...moves];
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
   away, since these heroes seldom miss). Defense comes with the item Level, and past that on Reinforced armor alone, so those pieces are worn in the plain ones' place */
const NUMBERS = [
  ['Might', 'melee_dps', { mightPm: 10 }, 'dealt', 1.01], ['Damage Taken', 'melee_dps', { steadyPm: 100 }, 'taken', 0.9],
  ['Resistance', 'melee_dps', { resistPm: { physical: 65 } }, 'taken', 'less'], ['Critical Chance', 'melee_dps', { critB: 0.1 }, 'dealt', 'more'],
  ['Melee', 'melee_dps', { meleePlus: 6 }, 'dealt', 'more'], ['Ranged', 'ranger', { rangedPlus: 6 }, 'dealt', 'more'], ['Magic', 'mage', { magicPlus: 6 }, 'dealt', 'more'], ['Defense skill', 'melee_dps', { defensePlus: 6 }, 'taken', 'less'],
  ['Attack', 'melee_dps', { atkB: -200 }, 'dealt', 'lands'], ['Ranged Attack', 'ranger', { rangeAtkB: -200 }, 'dealt', 'lands'], ['Magic Attack', 'mage', { magicAtkB: -200 }, 'dealt', 'lands'], ['Defense', 'melee_dps', { reinforced: ['helmet', 'body', 'pants'] }, 'taken', 'less'],
  ['Strength', 'melee_dps', { strB: 200 }, 'dealt', 'more'], ['Ranged Strength', 'ranger', { rangeStrB: 200 }, 'dealt', 'more'], ['Magic Strength', 'mage', { magicStrB: 200 }, 'dealt', 'more'],
];
/* where a family of monsters stands, for its Slayer, and Fire, for its ward */
const HOME = { human: GROUND, undead: 'pyre_field', elemental: 'the_icehouse', ember: 'pyre_field' };
function gear(M) {
  const out = [], T = (t) => new Date(t).toISOString();
  for (const [what, kit, over, sum, f] of NUMBERS) {
    const at = partyFor(M, kit, sum === 'taken' ? { party: [kit] } : {}), id = 'lab_' + Object.keys(over)[0], worn = at.base.equipment(at.roles[at.seat], at.seat);
    out.push(['stat ' + what, readAll([id], (ids, spanMs) => {
      const s = M.lab({ ...at, spanMs, force: SCENES.full, changes: { [id]: { equipment: () => ({ ...worn, ...(over.reinforced ? Object.fromEntries(over.reinforced.map((k) => [k, worn[k] + '_reinforced'])) : { charm: id }) }) } } })[id], p = s.pairs[sum] || [];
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
  /* what a meal adds to pay: skill XP by its own percent, and finds by theirs, read at a fifth and at twice as many, since a few percent of a chance is all luck */
  const sure = new Set(Object.values(M.P.MONSTERS).flatMap((m) => (m.drops || []).filter((d) => d.ch >= 1).map((d) => d.id)));
  const PAY = { all_xp: [20, (o) => Object.values(o.delta.xp || {})], drop_rate: [100, (o) => Object.entries(o.delta.items || {}).filter(([id]) => !sure.has(id)).map(([, k]) => k)] };
  /* (no food in the game carries a buff since 2026-12-27: the kinds a hunt pays are still read, and a meal's own where one comes back) */
  const kinds = new Set([...Object.keys(PAY), ...Object.values(M.P.ITEMS).filter((it) => it.heals && it.buff).map((it) => it.buff.type)]);
  for (const type of kinds) {
    if (['damage', 'defense'].includes(type)) continue;
    if (!PAY[type]) { out.push(['meal ' + type, 'no hunt reads it']); continue; }
    const [n, of] = PAY[type], sum = [0, 0], add = (o) => of(o).reduce((a, x) => a + (Number(x) || 0), 0);
    M.lab({ ...partyFor(M, 'melee_dps', { party: ['melee_dps'] }), spanMs: type === 'all_xp' ? 180000 : 5400000, windowMs: 60000, changes: { [type]: buff(type, n) }, each: (_n, w) => { sum[0] += add(w.outA); sum[1] += add(w.outB); } });
    out.push(['meal ' + type, sum[0] > 0 && near(sum[1] / sum[0], 1 + n / 100) <= (n / 100) * (type === 'all_xp' ? 0.02 : 0.25) ? null : sum.join(' and ') + ' where the card says ' + pct(1 + n / 100)]);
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

/* ── SIGNATURES ── */
/* WHAT EACH ONE DOES FIRST, AND THE NUMBER ON ITS CARD. A window is played with it and without it, and the first event the two do not share is its own work:
   `does(e, p, x)` says whether that is what the card says. `p`: the card's own percents, in order; `x`: { me, ally(id), of(e) the event's share of its target's
   most Health in percent, was: the event the plain hunt has there, a: its events, b: the changed hunt's, B: the units it ends in }.
   `then` [sum, factor(p)]: what blows after it must move by, where the first event is only a status laid.
   The rest of a row is the hunt it is read in: the kit, its bar, the scene, `held` (three monsters on the hero), `foes` (their share of Health) */
const lays = (status, who) => (e, p, x) => e.type === 'status_on' && e.status === status && (who === 'foe' ? !x.hero(e.t) : who === 'me' ? e.t === x.me : x.hero(e.t));
const shell = (at) => (e, p, x) => e.type === 'shield' && e.t === x.me && near(x.of(e), p[at]) < 0.1;
const mends = (at) => (e, p, x) => e.type === 'heal' && !!e.ability && x.hero(e.t) && near(x.of(e), p[at]) < 0.1;
const again = (of) => (e, p, x) => e.type === 'cast' && e.u === x.me && of.includes(e.ability);
const costs = (what) => (e, p, x) => e.type === 'cast' && e.u === x.me && !!x.was && x.was.ability === e.ability && what(e, x.was);
const blow = (who, at, sign = -1) => (e, p, x) => e.type === 'dmg' && !!x.was && x.was.type === 'dmg' && x.was.t === e.t && who(e, x) && near(e.amount, x.was.amount * (1 + (sign * p[at]) / 100)) <= 1.5 + 0.005 * e.amount;
const less = (at) => (p) => 1 - p[at] / 100, more = (at) => (p) => 1 + p[at] / 100;
const LOW = { hp: 0.4, mana: 1 }, HALF = { hp: 0.5, mana: 1 }, DYING = { foes: 0.04 };
const SIGS = Object.freeze({
  /* on a bar with no shield of its own: with one, the belt's fired in 17 windows of 199, or in 1 once the mages stood elsewhere, the same hunt otherwise */
  cairn_belt: { kit: 'tank', bar: ['frost_slam'], hp: 0.32, held: true, does: shell(1) },
  barrow_knights_blade: { kit: 'swordsman', bar: ['cross_cut', 'power_strike', 'lunge'], does: shell(0) },
  ossuary_helm: { kit: 'tank', bar: ['frost_slam'], does: (e, p, x) => e.type === 'shield' && e.t === x.me && x.of(e) < p[1] + 0.1 && near(x.of(e) / p[0], Math.round(x.of(e) / p[0])) < 0.05 },
  grave_lantern: { kit: 'tank', free: true, spanMs: 400000, windowMs: 6000, does: (e, p, x) => e.type === 'shield' && e.t === x.me && x.of(e) < p[1] + 0.1 && near(x.of(e) / p[0], Math.round(x.of(e) / p[0])) < 0.05 },
  stable_trolls_maul: { kit: 'melee_dps', bar: ['stagger'], hunt: 'carters_rest', quick: true, spanMs: 1200000, does: shell(0) },
  lurchers_collar: { kit: 'ranger', does: lays('bleed', 'foe') },
  fledgling_claw: { kit: 'hatchets', does: (e, p, x) => { const last = x.b.slice(0, x.b.indexOf(e)).filter((o) => o.type === 'status_on' && o.t === e.t && o.status === 'bleed').at(-1); return e.type === 'status_on' && e.status === 'bleed' && !!last && last.atMs === e.atMs && e.stacks === last.stacks + 1; } },
  wyvern_barb_crossbow: { kit: 'crossbow', bar: ['skewer', 'caltrops'], does: lays('poison', 'foe') },
  floodwater_hatchets: { kit: 'hatchets', does: lays('poison', 'foe') },
  catacomb_shroud: { kit: 'mage', does: lays('silenced', 'foe') },
  charred_sabre: { kit: 'swordsman', bar: ['flame_strike'], does: lays('blunted', 'foe'), then: ['allyTaken', () => 0.5] },
  ferry_pennies: { kit: 'tank', bar: ['mend'], hp: 0.5, held: true, does: lays('blunted', 'foe'), then: ['taken', () => 0.5] },
  night_carters_boots: { kit: 'healer', hp: 0.45, hunt: 'carters_rest', quick: true, spanMs: 1200000, does: lays('blunted', 'foe'), then: ['allyTaken', () => 0.5] },
  bulls_tooth: { kit: 'ranger', foes: 0.4, does: lays('echo', 'foe') },
  fleshers_strop: { kit: 'ranger', does: lays('echo', 'foe') },
  burnmasters_tally: { kit: 'mage', does: (e, p, x) => lays('echo', 'foe')(e, p, x) || lays('guarded', 'hero')(e, p, x), then: ['allyTaken', less(1)] },
  the_wood_book: { kit: 'mage', windowMs: 6000, does: again(['hoarfrost', 'ember_bed']) },
  pikemans_gauntlets: { kit: 'swordsman', bar: ['power_strike', 'lunge', 'flame_strike'], windowMs: 6000, does: again(['power_strike', 'lunge']) },
  coal_runners_bow: { kit: 'ranger', bar: ['flame_volley'], ...DYING, half: true, windowMs: 8000, does: again(['flame_volley']) },
  provosts_longbow: { kit: 'ranger', windowMs: 8000, does: again(['flame_volley', 'raking_shot']) },
  hall_fire_wand: { kit: 'mage', bar: ['fireball'], ...DYING, does: (e, p, x) => e.type === 'dmg' && !x.hero(e.t) },
  brewers_apron: { kit: 'healer', bar: ['circle_of_renewal'], ...HALF, does: (e) => e.type === 'heal' && e.ability === 'brewers_apron' },
  the_cellar_key: { kit: 'healer', bar: ['green_sickness'], hp: 0.28, does: mends(1) },
  slake_waders: { kit: 'hatchets', hp: 0.6, does: mends(0) },
  sallows_wreath: { kit: 'healer', bar: ['green_sickness'], hp: 0.6, does: mends(0) },
  vault_leech_ring: { kit: 'healer', hp: 0.2, mana: 1, does: (e, p, x) => e.type === 'heal' && e.ability === 'vault_leech_ring' && near(e.amount, (p[0] / 100) * x.b.filter((o) => o.type === 'dmg' && o.u === x.me && o.atMs === e.atMs && o.ability === 'green_sickness').reduce((n, o) => n + o.amount, 0)) <= 2 },
  ledgehide_breeches: { kit: 'skirmisher', bar: ['shield_brace'], ...HALF, does: mends(0) },
  'ledgehide_breeches parry': { kit: 'swordsman', bar: ['parry'], hunt: 'ox_road', quick: true, spanMs: 200000, does: again(['parry']) },
  bargemans_pole: { kit: 'healer', bar: ['greater_mend'], ...LOW, worst: 0, does: lays('guarded', 'hero'), then: ['allyTaken', less(1)] },
  bannermans_pavise: { kit: 'tank', does: lays('guarded', 'hero'), then: ['taken', less(0)] },
  quarry_chain: { kit: 'tank', held: true, does: lays('guarded', 'me'), then: ['taken', less(0)] },
  grave_guards_mail: { spanMs: 1800000, kit: 'mage', bar: ['arcane_barrier', 'fireball'], hp: 0.9, held: true, windowMs: 6000, does: lays('guarded', 'hero'), then: ['taken', less(0)] },
  teamsters_mitts: { kit: 'swordsman', bar: ['power_strike', 'lunge'], held: true, does: lays('braced', 'me'), then: ['taken', () => 0.5] },
  drowned_signet: { kit: 'ranger', foes: 0.4, does: lays('emboldened', 'hero'), then: ['allyDealt', more(1)] },
  kobold_idol: { kit: 'swordsman', bar: ['flame_strike'], does: lays('emboldened', 'hero'), then: ['allyDealt', more(0)] },
  stokers_ring: { kit: 'mage', does: lays('stoked', 'me'), then: ['dealt', more(0), 'fireball'], windowMs: 6000 },
  greened_bracers: { kit: 'healer', bar: ['green_sickness', 'greater_mend'], ...LOW, does: lays('steeped', 'me'), then: ['healed', more(0), 'greater_mend'], windowMs: 6000 },
  troll_pickers_hooks: { kit: 'hatchets', bar: ['gash', 'rend'], does: lays('whetted', 'me'), then: ['dealt', more(0), 'rend'], windowMs: 6000 },
  lamplighters_robe: { kit: 'mage', bar: ['arcane_barrier', 'fireball'], hp: 0.9, held: true, windowMs: 6000, does: lays('kindled', 'me'), then: ['dealt', more(0), 'fireball'] },
  lock_keepers_chain: { kit: 'healer', bar: ['spring_tide'], ...LOW, does: blow((e, x) => x.hero(e.t), 0) },
  gatekeepers_plate: { kit: 'tank', does: blow((e, x) => x.hero(e.t), 0) },
  lead_rein: { kit: 'tank', hp: 0.45, with: { 3: 'convoy_bell' }, does: (e, p, x) => e.type === 'heal' || blow((o) => o.t === x.me, 0)(e, p, x) },
  convoy_bell: { kit: 'healer', hp: 0.4, with: { 0: 'lead_rein' }, does: (e, p, x) => e.type === 'dmg' || (e.type === 'heal' && !!x.was && x.was.type === 'heal' && x.was.t === e.t && near(e.amount, x.was.amount * (1 + p[0] / 100)) <= 2) },
  throwers_ring: { kit: 'healer', bar: ['protective_ward'], ...LOW, does: (e, p, x) => { const at = (list) => (list.find((o) => o.type === 'shield' && o.u === x.me && o.atMs === e.atMs) || {}).amount; return near(at(x.b), 2 * at(x.a)) <= 1; } },
  drovers_hat: { kit: 'healer', bar: ['protective_ward'], ...LOW, does: (e, p, x) => e.type === 'dmg' && e.ability === 'reflect' },
  the_cold_candle: { kit: 'mage', does: costs((e, was) => e.ability === 'frost_lance' && !!e.saved && !was.saved) },
  ledger_ring: { kit: 'mage', windowMs: 20000, spanMs: 300000, does: costs((e, was) => e.mana === 0 && was.mana > 0) },
  lychgate_leggings: { kit: 'healer', hp: 0.5, mana: 0.45, does: costs((e, was) => e.mana === 0 && was.mana > 0) },
  pyre_priests_hood: { kit: 'mage', does: costs((e, was) => e.mana === 0 && was.mana > 0) },
  brood_bracers: { kit: 'ranger', windowMs: 12000, arrows: 'steel_arrows', ends: (x) => {
    let n = 0, free = 0;
    for (const e of x.b) if (e.u === x.me && (e.type === 'miss' || (e.type === 'dmg' && e.ability === 'basic'))) { if (n === 3) { free++; n = 0; } if (e.type === 'dmg') n++; }
    return [[(x.outA.hunt.uses.steel_arrows || 0) - free, x.outB.hunt.uses.steel_arrows || 0]]; } },
  hearth_masons_cloak: { kit: 'healer', spanMs: 1800000, hp: 0.01, held: true, plan: { risk: 'bold', danger: 1 }, does: (e, p, x) => e.type === 'dmg' && Number.isInteger(e.saved) && e.hp === 1 },
  riverstone_earrings: { kit: 'healer', hp: 0.4, mana: 0.3, ends: (x) => [[x.b.filter((e) => e.type === 'heal' && e.u === x.me && ((x.M.ABILITIES[e.ability] || {}).rune || '').includes('water')).length * (x.p[0] / 100) * x.A.get(x.me).maxMana, x.B.get(x.me).mana - x.A.get(x.me).mana]] },
  sergeants_sash: { kit: 'healer', hp: 1, mana: 0.3, windowMs: 6000, ends: (x) => [...x.A.values()].filter((u) => x.hero(u.id) && !x.b.some((e) => e.u === u.id && ['cast', 'drink'].includes(e.type))).map((u) => [(u.mana - Math.round(u.maxMana * 0.3)) * (1 + x.p[0] / 100), x.B.get(u.id).mana - Math.round(u.maxMana * 0.3)]) },
  bellowsmouth_wand: { kit: 'mage', bar: ['fireball'], does: (e, p, x) => e.type === 'cast' && e.ability === 'fireball' && x.b.some((o) => o.atMs === e.atMs && lays('stunned', 'foe')(o, p, x)) },
  klappas_club: { kit: 'melee_dps', bar: ['turning_cut', 'crack_plate'], held: true, windowMs: 6000, does: lays('grand_slam', 'me'), then: ['dealt', () => 2, 'crack_plate'] },
  hobbs_come_along: { kit: 'scythe', bar: ['reap'], does: again(['full_circle', 'harvest_ring']) },
  sowers_regret: { kit: 'scythe', bar: ['reap', 'long_cut'], ...DYING, half: true, windowMs: 6000, does: (e, p, x) => e.type === 'dmg' && e.ability === 'burst' && !x.hero(e.t) },
  gatekeepers_answer: { kit: 'skirmisher', bar: ['shield_brace'], ...HALF, held: true, does: (e, p, x) => e.type === 'dmg' && e.u === x.me && e.ability === 'gatekeepers_answer' && !x.hero(e.t) },
  old_splinter: { kit: 'skirmisher', bar: ['impale'], does: (e, p, x) => e.type === 'cast' && e.u === x.me && e.how === 'spit' },
  next_of_kin: { kit: 'grimoire', bar: ['slow_rot'], does: (e, p, x) => e.type === 'dmg' && e.u === x.me && e.ability === 'slow_rot' && x.b.some((o) => o.type === 'dmg' && o.u === x.me && o.ability === 'slow_rot' && o.atMs === e.atMs && o.t !== e.t) },
  hags_long_list: { kit: 'grimoire', bar: ['slow_rot', 'last_page'], windowMs: 8000, does: (e, p, x) => e.u === x.me && !x.hero(e.t) && (e.ability === 'last_page' || lays('last_page', 'foe')(e, p, x)) },
  'bannermans_pavise shield_throw': { kit: 'tank', bar: ['shield_throw'], does: lays('guarded', 'hero'), then: ['taken', less(0)] },
});
/* the scene one of them is read in, the same for both sides */
const sceneFor = (r, seat) => (r.free ? null : (w) => {
  for (const u of w.units) {
    if (u.side === 'hero' && u.alive) { u.hp = Math.max(1, Math.round(u.maxHp * (r.hp ?? 1))); if (u.maxMana) u.mana = Math.round(u.maxMana * (r.mana ?? 1)); }
    if (u.side === 'mon' && u.alive && r.foes && !(r.half && u.id % 2)) u.hp = Math.max(1, Math.round(u.maxHp * r.foes));
    if (u.side === 'mon' && r.quick) u.spellCds = {}; // its casts are ready
  }
  const me = w.units.filter((u) => u.side === 'hero')[seat];
  if (r.worst !== undefined) w.units.filter((u) => u.side === 'hero')[r.worst].hp = Math.ceil(w.units.filter((u) => u.side === 'hero')[r.worst].hp / 2);
  if (r.held && me && me.alive) w.units.filter((u) => u.side === 'mon' && u.alive).slice(0, 3).forEach((m) => { m.target = me.id; });
});
/* what a slot decided and what a kill paid are no work of a Signature's */
const ASIDE = new Set(['rule_passed', 'rule_wait', 'xp', 'xp_group', 'mark']);
function signatures(M, ids) {
  return ids.map((name) => {
    const id = name.split(' ')[0], r = SIGS[name], at = partyFor(M, r.kit, { base: r.plan ? { plan: r.plan } : {} }), said = M.SIGNATURES[id],
      /* the card's rule, a weapon's own sentence after it (src/shell/item-lore.js signatureRuleOf) */
      p = [...[said.tip, ...Object.values(said.tipFor || {})].join(' ').matchAll(/(\d+(?:\.\d+)?)%/g)].map((m) => Number(m[1]));
    const { equipment } = at.base;
    if (r.bar) at.base.bar = (q, i) => (i === at.seat ? r.bar.map(slot) : null);
    if (r.with) at.base.signature = (q, i) => r.with[i] || null;
    if (r.arrows) Object.assign(at.base, { equipment: (q, i) => ({ ...equipment(q, i), ...(i === at.seat ? { ammo: r.arrows } : {}) }), bag: (q, i) => (i === at.seat ? { [r.arrows]: { loaded: 9000 } } : {}) });
    const play = (o) => M.lab({ ...at, hunt: r.hunt || GROUND, force: sceneFor(r, at.seat), windowMs: r.windowMs || 3000, changes: { [id]: { signature: () => id } }, ...o });
    return ['signature ' + name, readAll([id], (_, spanMs) => {
      let own = 0, other = 0, odd = '';
      const ends = [0, 0];
      play({ spanMs, each: (_n, w) => {
        const a = w.a.filter((e) => !ASIDE.has(e.type)), b = w.b.filter((e) => !ASIDE.has(e.type));
        let i = 0;
        while (i < a.length && i < b.length && JSON.stringify(a[i]) === JSON.stringify(b[i])) i++;
        const x = { ...w, M, p, a, b, was: a[i], hero: (u) => w.ids.includes(u), of: (e) => (100 * e.amount) / (w.B.get(e.t) || w.A.get(e.t)).maxHp };
        if (r.ends) { if (i === a.length && i === b.length) for (const [want, got] of r.ends(x)) { ends[0] += want; ends[1] += got; own += got > 0 ? 1 : 0; } return; }
        if (i === a.length && i === b.length) return;
        if (b[i] && r.does(b[i], p, x)) own++; else { other++; odd = JSON.stringify(b[i] || null).slice(0, 160); }
      } });
      const why = r.ends ? (own >= ENOUGH && near(ends[1] / ends[0], 1) <= 0.05 ? null : ends[1] + ' where the card says ' + ends[0].toFixed(0)) : own >= ENOUGH && other * 5 <= own ? null : own + ' windows start as the card says, ' + other + ' another way' + (odd && ' (' + odd + ')');
      if (why || !r.then) return { [id]: why };
      const [sum, f, only] = r.then;
      const w = judge((play({ spanMs })[id].pairs[sum] || []).filter((q) => !only || q[2] === only), f(p));
      return { [id]: w && sum + ': ' + w };
    }, r.spanMs || 600000)[id]];
  });
}
/* ── AMMO, FOOD AND DRINK ── */
const SHOOTS = { arrows: 'ranger', bolts: 'crossbow', whetstone: 'melee_dps' };
function supplies(M) {
  const out = [];
  /* a compare says ammoDamage (item-verdicts.js) of each */
  for (const [kind, kit] of Object.entries(SHOOTS)) {
    const at = partyFor(M, kit), worn = at.base.equipment(at.roles[at.seat], at.seat), ids = Object.keys(M.AMOUNT.ammoSteps).filter((id) => id.endsWith(kind));
    at.base.bag = (q, i) => (i === at.seat ? Object.fromEntries([worn.ammo, ...ids].filter(Boolean).map((id) => [id, { loaded: 9000 }])) : {});
    const read = readAll(ids, (names, spanMs) => {
      const S = M.lab({ ...at, spanMs, force: SCENES.full, changes: Object.fromEntries(names.map((id) => [id, { equipment: () => ({ ...worn, ammo: id }) }])) });
      return Object.fromEntries(names.map((id) => [id, judge(S[id].pairs.dealt, 1 + M.ammoDamage(id), { whole: true })]));
    });
    out.push(...ids.map((id) => ['ammo ' + id, read[id]]));
  }
  /* a food's and a drink's card says what it restores, to a hero of the ground's own Level; half at once and half over six seconds. The rest a window's mana
     moved by is what it moved by with none drunk */
  const L = M.scaleRowOf(GROUND).refLevel;
  const gains = (row, kit, none = false) => {
    const got = [], at = partyFor(M, kit, { L }), stat = kit === 'mage' ? 'hp' : 'mana';
    const when = [{ metric: stat === 'hp' ? 'self_hp_pct' : 'self_mana_pct', op: 'lt', value: none ? 1 : 11 }]; // one use a window
    Object.assign(at.base, { bar: (q, i) => (i === at.seat ? [{ id: 's_x', action: { type: 'consume', id: row.id }, conditions: when, join: 'and' }] : null), bag: (q, i) => (i === at.seat && row.source === 'own' ? { [row.id]: { loaded: 9000 } } : {}) });
    M.lab({ ...at, L, spanMs: 140000, windowMs: 8000, force: heroes(0.1, 0.1), changes: { x: {} }, each: (_n, w) => {
      const me = w.A.get(w.me), mine = w.a.filter((e) => e.u === w.me), use = mine.filter((e) => e.item === row.id && ['eat', 'drink'].includes(e.type));
      if (use.length !== (none ? 0 : 1)) return;
      const sum = (type, of) => mine.filter((e) => e.type === type && (!of || e.item === of)).reduce((n, e) => n + (type === 'cast' ? e.mana || 0 : e.amount), 0);
      got.push([none ? 0 : use[0].amount, stat === 'hp' ? sum('heal', row.id) : me.mana - Math.round(me.maxMana * 0.1) + sum('cast')]);
    } });
    return got;
  };
  const idle = gains(M.CONSUMABLES.turnip_juice, 'melee_dps', true).map((g) => g[1]).sort((a, b) => a - b), still = idle[idle.length >> 1];
  for (const row of Object.values(M.CONSUMABLES)) {
    const got = gains(row, row.kind === 'drink' ? 'melee_dps' : 'mage').map(([said, gave]) => [said, row.kind === 'drink' ? gave - still : gave]), right = got.filter(([said, gave]) => said === row.amount && near(gave, row.amount) <= 2).length;
    out.push([row.kind + ' ' + row.id, right >= ENOUGH ? null : 'restores ' + JSON.stringify(got.slice(0, 4)) + ' where its card says ' + row.amount]);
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
  ...Object.fromEntries([0, 1, 2].map((n) => ['signatures-' + (n + 1), async (M) => verdict(signatures(await lab(M), Object.keys(SIGS).filter((_, i) => i % 3 === n)))])),
  supplies: async (M) => verdict(supplies(await lab(M))),
  gear: async (M) => verdict(gear(await lab(M))),
  /* every exception is one the cases read, so none outlives its row */
  exceptions: async (M) => { const L = await lab(M), known = (n) => (n.startsWith('trait ') ? !!L.TRAITS[n.slice(6)] : n.startsWith('signature ') ? !!SIGS[n.slice(10)] : n.startsWith('meal ') ? Object.values(L.P.ITEMS).some((it) => it.buff && it.buff.type === n.slice(5)) : n.startsWith('stat ') ? NUMBERS.some(([w]) => 'stat ' + w === n) : n.startsWith('imbuement ') && !!L.IMBUE_RULES[n.slice(10) + '_1']);
    const gone = Object.keys(EXCEPTIONS).filter((n) => !known(n)); const bare = Object.keys(L.SIGNATURES).filter((id) => !SIGS[id]);
    return gone.length ? 'exceptions of nothing: ' + gone.join(', ') : bare.length ? 'no hunt reads the Signature ' + bare.join(', ') + ': give it a row of SIGS' : null; },
};

const RR = 'src/core/hunt/road-rows.js', AM = 'src/core/hunt/amount.js';
const mutants = [
  { name: 'a Talent on a type of ability never lands', case: 'talents-sword', edits: [[RR, 'if (k && r.types[k]) bp += r.types[k];', 'if (k && r.types[k]) bp += 0;']] },
  { name: 'a Counter Talent takes half off the cooldown it says', case: 'talents-sword', edits: [[RR, 'o.cdPm = Math.round(r.counter / 10);', 'o.cdPm = Math.round(r.counter / 20);']] },
  { name: 'the way back of a run lands half of what its card says', case: 'talents-sword', edits: [[RR, 'sharePm: Math.round(r[how] / 10) });', 'sharePm: Math.round(r[how] / 20) });']] },
  { name: 'the leap strikes round it for half of what its card says', case: 'talents-club', edits: [[RR, 'sharePm: Math.round(r.leap / 10) });', 'sharePm: Math.round(r.leap / 20) });']] },
  { name: 'no curse moves', case: 'talents-grimoire', edits: [['src/core/hunt/big-moves.js', '    if (!to) continue;\n    const emit', '    if (to || !to) continue;\n    const emit']] },
  { name: 'a curse moves no stronger', case: 'talents-grimoire', edits: [['src/core/hunt/big-moves.js', '1000 + Math.round(u.roads.pages / 10)', '1000']] },
  { name: 'the wave Stuns nobody', case: 'talents-restoration', edits: [['src/core/hunt/big-moves.js', 'if (movable(inst, m)) stunFrom(inst, sc, u, m, row.wave.ms);', ';']] },
  { name: 'the wand lifts nobody', case: 'signatures-3', edits: [['src/core/hunt/big-moves.js', '&& movable(inst, m) && stunFrom(', '&& false && stunFrom(']] },
  { name: 'the Favored Enemy is worth half', case: 'hearth', edits: [[RR, 'r.roles.includes(roleOf(inst, t))) bp += r.rolesBp;', 'r.roles.includes(roleOf(inst, t))) bp += r.rolesBp / 2;']] },
  { name: 'a Trait card promises more than its rank gives', case: 'traits', edits: [['src/data/gear-steps.js', 'shownPct: Object.freeze({ rank: Object.freeze([3, 5, 7])', 'shownPct: Object.freeze({ rank: Object.freeze([3, 5, 10])']] },
  { name: 'a meal card says more than the meal gives', case: 'gear', edits: [[AM, '(ratioAt(steps) - 1) * 100;', '(ratioAt(steps) - 1) * 150;']] },
  { name: 'a Signature gives half the shield its card says', case: 'signatures-2', edits: [['src/data/signatures.js', "{ on: 'hit', of: 'turning_cut', do: 'shield', pm: 60 }, { on: 'hit', of: 'power_strike', itself: true, do: 'shield', pm: 60 }", "{ on: 'hit', of: 'turning_cut', do: 'shield', pm: 30 }, { on: 'hit', of: 'power_strike', itself: true, do: 'shield', pm: 30 }"]] },
  { name: 'better ammo hits no harder than its half', case: 'supplies', edits: [[AM, ': source.ammoSt || 0) + mightSteps(source);', ': (source.ammoSt || 0) / 2) + mightSteps(source);']] },
  { name: 'the second half of a drink never lands', case: 'supplies', edits: [['src/core/hunt/consumables.js', 'u[OT_KEY[stat]] = later > 0 ?', "u[OT_KEY[stat]] = later > 0 && stat === 'hp' ?"]] },
].map((m) => ({ ...m, also: ['src', 'tests/hunt-core/fixtures', ...PLAY_TREES] }));
/* seven a process: one held all 14 whole play trees, 1,190 MB (run 51915197559) */
await suiteH4('hunt-core/effects-true', cases, mutants, { per: 7 });
