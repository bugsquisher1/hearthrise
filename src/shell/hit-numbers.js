// ════════════════════════════════════════════════════════════════════════
// src/shell/hit-numbers.js — WHAT THIS HERO'S ATTACKS LAND, in health (owner 2026-12-25: "showing min/max hits and stuff so people can truly theorycraft").
//   hitHeroOf(cs, swap)       what the server holds of hero `cs` that a blow reads: Level, skills, worn set, food and drink running, Temper, rarity,
//                             Traits, imbuements, Talents, Fighting Style and the sheet's own hit and critical chance; null before its sections have loaded.
//                             `swap` { eq, slot, piece }: the same hero with the worn set `eq`, the Rare `piece` (or none) in `slot`: Temper stays only on a tier
//                             it is seated on, an imbuement stays with its slot, and the sheet's two chances move by what the engine makes of the two sets
//   basicHit(hero, bare)      { min, max } of one basic attack, hitTable's first row; `bare`: with nothing worn and no food, its weapon type and Talents kept
//   heroUnit(hero, bare)      the engine's own unit for it (core/member.js heroSnapshot, then trait-rules.js, imbue.js and road-rows.js as a hunt writes them)
//   hitTable(hero, skillUp)   [{ id, kind: 'hit' | 'heal' | 'shield', min, max, avg, everyMs, perSec, tier, hits }], the basic attack ('basic') first, then
//                             every ability the worn weapon has at its skill level; `skillUp` adds that many levels to the weapon's skill
//   hitChange(now, then)      what a swap does: { was, basic: [least, most] before and after, hits: [the two Hit Chances], basicPm, abilitiesPm, healsPm, hitPm }, each Pm a change in thousandths, null where the two
//                             weapons share no ability of that kind; `basicPm` is a blow that lands, `hitPm` the change in Hit Chance
//   groundChange(now, then, ground)   the same for a blow on the open ground `ground`, thousandths: one of the first grounds, where a real weapon adds a bonus (amount.js armBonus), says more than the sheet
//   damageParts(hero)         what each thing on the hero adds to its damage: { parts: [{ id, pm }], totalPm, allTraitsPm }, thousandths over the same hero with
//                             nothing worn, eaten or learned, every attack used each time it is ready. The parts go on one after another, so multiplied
//                             together they are the total; `allTraitsPm` is the total while every worn Trait's rule holds at once
//   castAt(hero, id, ...)     what one cast lands with no hunt running, for the ability's card
// THE TARGET is one creature of the hero's own Level with no armor, weakness or resistance: what the sheet's Damage row is read against. Both stand at
// full Health with no status and no other hero, so a Trait or a Talent that waits on anything else is not counted.
// Every amount is the engine's (core/hunt/amount.js blowAmount, healAmount) asked for its least and its most roll, never a second copy of the rule. The
// least and the most are a blow that is not a critical hit; `avg`, `perSec` and a swap's change count the hero's chance of one. `perSec` is an ability used each time it is ready.
// Gear counts twice, as on a hunting ground built for the hero's own Level (data/danger.js POWER groundGearPm).
// Display only, nothing here is a gate (tests/hit-numbers.mjs holds it to a fight the engine plays).
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { ABILITIES, AREA_TARGETS, abilitySkill, castAmount, landsBlow, versionOf } from '../data/abilities.js';
import { RUNE_TIERS, versionLevel } from '../data/runes.js';
import { fixedTraitsOf, GEAR_STEPS } from '../data/gear-steps.js';
import { STAT_FORMULA } from '../data/balance-sheet.js';
import { evasionFor } from '../data/to-hit.js';
import { disciplineOf, wornRoleKey, ROLE_KEYS } from '../data/hunt-roles.js';
import { skillXpForLevel } from '../core/xp.js';
import { COMBAT_BALANCE, equipmentStats, playerCombatRolls } from '../core/combat.js';
import { combatWorn, heroSnapshot, loadoutOf } from '../core/member.js';
import { vitalsOf } from '../core/vitals.js';
import { blowAmount, critChancePm, healAmount, manaOn } from '../core/hunt/amount.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { SIDE } from '../core/hunt/sides.js';
import { rowFor } from '../core/hunt/talent-rows.js';
import { syncTraits, wornTraitsOf } from '../core/hunt/trait-rules.js';
import { partyRoads, roadGrants, syncRoads } from '../core/hunt/road-rows.js';
import { wornImbuesOf } from '../core/imbue.js';
import { buffBonusFor, buffQueueFromServer } from '../core/buffs.js';
import { DEFAULT_STANCE, HUNT_STANCES } from '../data/rule-subjects.js';
import { WORLD_BOSS_BUFF } from '../data/world-boss.js';
import { characterSheetOf, levelOf } from '../session/character-sections.js';
import { serverNowOf, settingsOf } from '../session/hunt-sections.js';
import { worldBossOf } from '../session/world-boss.js';
import { equipmentOf, imbuesOf, skillLevelsOf, temperStepsOf } from '../session/item-sections.js';
import { wornPiecesOf } from '../session/piece-sections.js';
import { buildOf, talentsOf } from '../session/talent-sections.js';


const TOP = 1000;   // a hero's top blow on the scale, in thousandths (core/hunt/damage.js PIPE_TOP)
/* the engine's one draw, asked for its least and its most */
const never = () => false, LEAST = Object.freeze({ int: (lo) => lo, chance: never }), MOST = Object.freeze({ int: (lo, hi) => hi, chance: never });
/** What a hero's critical hits add to a blow on average: x 1 + its chance of the critical part. */
const critMean = (u) => 1 + (critChancePm(u) / 1000) * (COMBAT_BALANCE.critMult - 1);
const mapped = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, f(v)]));

/* Slot `k`'s Temper counts with item `id` on: seated now where the piece stays, else by its tier (data/temper.js SEATED ON A TIER) */
export const seats = (x, id, stays) => (stays ? x.seated : !!id && x.seatedTier !== null && Math.floor(itemLevelOf(ITEMS[id]) / GEAR_STEPS.tierSteps) <= x.seatedTier);

export function hitHeroOf(cs, swap = null) {
  const me = levelOf(cs), skills = skillLevelsOf(cs), worn = equipmentOf(cs), equipment = swap ? swap.eq : worn;
  if (!me || !skills || !equipment) return null;
  const sheet = characterSheetOf(cs), clock = serverNowOf(cs), at = Number.isFinite(clock) ? clock : Date.now(), boss = worldBossOf(cs), tl = talentsOf(cs), set = settingsOf(cs);
  const pieces = Object.fromEntries(Object.entries(wornPiecesOf(cs)).filter(([k, p]) => equipment[k] === p.base && !(swap && swap.slot === k)));
  if (swap && swap.piece) pieces[swap.slot] = swap.piece;
  const stays = (k) => !swap || (!!worn && worn[k] === equipment[k]), sits = ([k, x]) => x.rank > 0 && seats(x, equipment[k], stays(k));
  const seated = Object.fromEntries(Object.entries(temperStepsOf(cs) || {}).filter(sits).map(([k, x]) => [k, x.rank]));
  return {
    level: me.level, levelXp: me.xp, xp: mapped(skills, (s) => s.xp), levels: mapped(skills, (s) => s.level), equipment, temperSteps: seated, wornRarity: mapped(pieces, (p) => p.rarity),
    buffs: buffQueueFromServer(cs.read('buffs'), at), bossBuff: !!boss && boss.buffMs !== null && boss.buffMs > at, 
    traits: Object.values(pieces).flatMap((p) => p.traits).concat(Object.values(equipment).flatMap(fixedTraitsOf)),
    imbues: Object.entries(imbuesOf(cs) || {}).filter(([k]) => equipment[k]).map(([, x]) => x), roads: tl ? buildOf(tl, disciplineOf(wornRoleKey(equipment, ITEMS))) : null,
    dealtPm: (HUNT_STANCES[set && set.stance] || HUNT_STANCES[DEFAULT_STANCE]).dealt, sheet: sheet && sheet.combat ? { hit: sheet.combat.accuracyPct, crit: sheet.combat.critPct } : null,
  };
}

/** `now` and the same hero after a swap (`then`): the server said its two chances of the worn set alone, so the other's are those and the engine's step. */
export function swapped(now, then) {
  if (!now.sheet) return then;
  const [a, b] = [now, then].map((h) => heroUnit({ ...h, sheet: null }));
  return { ...then, sheet: { hit: Math.min(100, Math.max(0, now.sheet.hit + (b.accuracy - a.accuracy) * 100)), crit: Math.max(0, now.sheet.crit + (b.critPm - a.critPm) / 10) } };
}

/* a hero's Trait rules with nothing left to wait on but being alive */
const held = (e) => ({ ...e, t: { ...e.t, when: { metric: 'self_hp_pct', op: 'gte', value: 0 }, move: undefined, startMin: undefined } });
const heldRules = (r) => ({ ...r, offense: r.offense.map(held), party: r.party.map(held) });

export function heroUnit(hero, bare = false) {
  const worn = combatWorn(hero.equipment, ITEMS), kit = loadoutOf(worn, ITEMS), profile = kit.profile, equipment = bare ? {} : worn;
  const eq = bare ? { ...equipmentStats(null, ITEMS), weaponType: kit.eq.weaponType } : kit.eq, setBonus = bare ? null : kit.setBonus;
  const bonus = (key) => buffBonusFor(hero.buffs || [], key, { away: true }) + (key === 'damage' && hero.bossBuff ? WORLD_BOSS_BUFF.damagePm / 1000 : 0);
  const c = { eq, equipment, items: ITEMS, bonus, setBonus, profile, temperSteps: hero.temperSteps || null, wornRarity: hero.wornRarity || null };
  const foe = { evasion: evasionFor(STAT_FORMULA.heroHit, hero.level) }, { maxHp, maxMana } = vitalsOf({ levelXp: hero.levelXp, equipment, items: ITEMS }), own = hero.sheet || {};
  const u = { ...heroSnapshot({ skills: hero.xp, levelXp: hero.levelXp }, c), id: 1, side: SIDE.company, alive: true, heroLv: hero.level, hp: maxHp, maxHp, mana: maxMana, maxMana, target: 2, statuses: [], shield: 0,
    role: (ROLE_KEYS[wornRoleKey(hero.equipment, ITEMS)] || ROLE_KEYS.neutral).roles[0],   // (what says a basic attack is a spell or a ranged one, for the Traits on those)
    accuracy: Number.isFinite(own.hit) ? own.hit / 100 : playerCombatRolls(foe, { ...c, skills: hero.xp }).accuracy, skill: profile.damageSkill };
  if (hero.fed && u.fedGearPm) u.gearPm += u.fedGearPm;   // (hit-swap.js `fed`: core/hunt/amount.js gearOf, with the meal running)
  /* (the server's own chance: a companion's part of it is not told to the browser) */
  if (Number.isFinite(own.crit)) u.critPm = Math.round(own.crit * 10);
  const imbues = wornImbuesOf(hero.imbues), roads = partyRoads([roadGrants({ roads: hero.roads }, hero.level)]);
  if (imbues) Object.assign(u, { imbues });
  syncTraits(u, { wornTraits: wornTraitsOf(hero.traits) });
  const held = /** @type {any} */ (u);
  if (hero.allTraits && held.traitRules) held.traitRules = heldRules(held.traitRules);
  if (roads) syncRoads(u, roads[0], maxHp);
  return u;
}

/** @param {(rng: any) => number} size  the least and the most it lands  @returns {[number, number]} */
const ends = (size) => [size(LEAST), size(MOST)];

/* HERO `hero` AND ITS TARGET FACE TO FACE, `skillUp` levels on: { u, level, basic, cast }. `cast(row, pm)` is what one cast of an ability lands,
   { kind, span: [least, most] }, or null for one that lands no number. */
function faceOff(hero, skillUp = 0, bare = false, on = null) {
  const now = heroUnit(hero, bare), level = { ...hero.levels, [now.skill]: (hero.levels[now.skill] || 1) + skillUp };
  const u = skillUp ? heroUnit({ ...hero, xp: { ...hero.xp, [now.skill]: skillXpForLevel(now.skill, level[now.skill]) } }) : now;
  const foe = { id: 2, side: SIDE.ground, alive: true, heroLv: hero.level, hp: 1e6, maxHp: 1e6, target: 1, statuses: [] };
  const inst = { ground: on || { id: '', hall: 'own_level', gearLevel: hero.level }, world: { units: [u, foe], risk: 'steady' }, monsters: {}, atMs: 0 };
  const style = Number.isInteger(hero.dealtPm) ? hero.dealtPm : 1000;   // (hits alone, as damage.js pipedBlow takes it: no heal and no shield)
  /* `k`: the same blow or heal `k` times as large, for a change too small to move a whole number (hitChange) */
  const blow = (mean, pm, tag, k = 1) => ends((rng) => blowAmount(inst, { source: u, target: foe, mean: mean * k, mult: (pm * style) / 1000, el: 1000, critMult: COMBAT_BALANCE.critMult, rng, tag }));
  const cast = (r, pm, k = 1) => {
    const a = castAmount(r, TOP, u.maxHp, pm);
    if (!a) return null;
    if (landsBlow(r)) return { kind: 'hit', span: blow((a.hit[0] + a.hit[1]) / 2, pm, { id: r.id, ...(AREA_TARGETS.includes(r.target) ? { area: 1 } : {}) }, k) };
    const hp = !!a.heal && !Number.isInteger(r.healPm) && Number.isInteger(r.healHpPm);
    return { kind: a.heal ? 'heal' : 'shield', span: ends((rng) => healAmount(inst, u, (a.heal || a.shield) * k, { hp, rng, to: u, shell: !a.heal, recovery: r.type === 'recovery' })) };
  };
  return { u, level, inst, cast, basic: (k) => blow((TOP + 1) / 2, 1000, null, k) };
}

const NOTHING = Object.freeze({ temperSteps: null, wornRarity: null, buffs: [], bossBuff: false, traits: [], imbues: [], sheet: null });
export function basicHit(hero, bare = false) {
  const [min, max] = faceOff(bare ? { ...hero, ...NOTHING } : hero, 0, bare).basic();
  return { min, max };
}

export function hitTable(hero, skillUp = 0, bare = false) {
  const { u, level, cast, basic } = faceOff(hero, skillUp, bare), d = disciplineOf(wornRoleKey(hero.equipment, ITEMS));
  const row = (id, kind, [min, max], everyMs, times, more) => {
    const avg = ((min + max) / 2) * (kind === 'hit' ? critMean(u) : 1);
    return { id, kind, min, max, avg, everyMs, perSec: avg * times * (1000 / everyMs), tier: 0, hits: 1, ...more };
  };
  const out = [row('basic', 'hit', basic(), COMBAT_BALANCE.tickMs, u.accuracy)];
  for (const base of Object.values(ABILITIES)) {
    const at = level[abilitySkill(base)] || 1;
    if (!base.active || !base.disciplines.includes(d) || base.unlock > at) continue;
    const r = rowFor(u, base.id), tier = r.rune ? RUNE_TIERS.filter((x) => versionLevel(x.tier, abilitySkill(r)) <= at).length : 0, lands = cast(r, versionOf(r, tier || 1).outPm), hits = (landsBlow(r) && r.hits) || 1;
    if (lands) out.push(row(r.id, lands.kind, lands.span, r.cdMs, hits, { tier, hits }));
  }
  return out;
}

const FINE = 1000, mid = ([a, b]) => a + b;
/* every ability of `hero` as its one unrounded size, by kind: { basic, hit: Map, heal: Map } */
function sizes(hero, bare = false) {
  const { u, cast, basic } = faceOff(hero, 0, bare), crit = critMean(u), out = { basic: mid(basic(FINE)) * crit, hit: new Map(), heal: new Map(), perSec: 0 };
  out.perSec = (out.basic * u.accuracy) / COMBAT_BALANCE.tickMs;
  for (const x of hitTable(hero, 0, bare).slice(1)) {
    const r = rowFor(u, x.id), size = mid(cast(r, versionOf(r, x.tier || 1).outPm, FINE).span) * (x.kind === 'hit' ? crit : 1);
    out[x.kind === 'hit' ? 'hit' : 'heal'].set(x.id, size);
    if (x.kind === 'hit') out.perSec += (size * x.hits) / x.everyMs;
  }
  return out;
}
export function hitChange(now, then) {
  const a = sizes(now), b = sizes(then), pm = (x, y) => Math.round((y / x - 1) * 1000);
  const mean = (kind) => { const l = [...a[kind]].filter(([id]) => b[kind].has(id)).map(([id, x]) => b[kind].get(id) / x); return l.length ? Math.round((l.reduce((n, x) => n + x, 0) / l.length - 1) * 1000) : null; };
  return { was: faceOff(now).basic(), basic: faceOff(then).basic(), hits: [now, then].map((h) => Math.round(heroUnit(h).accuracy * 1000)), basicPm: pm(a.basic, b.basic), abilitiesPm: mean('hit'), healsPm: mean('heal'), hitPm: Math.round((heroUnit(then).accuracy - heroUnit(now).accuracy) * 1000) };
}

export function groundChange(now, then, ground) {
  const on = { id: ground, hall: 'own_level' };
  const size = (h) => { const f = faceOff(h, 0, false, on); return mid(f.basic(FINE)) * critMean(f.u); };
  return Math.round((size(then) / size(now) - 1) * 1000);
}

/* what is put back on a hero with nothing, in this order: the damage each one adds stands on all before it */
/** @type {ReadonlyArray<[string, (h: any) => any]>} */
const PARTS = Object.freeze([
  ['equipment', (h) => ({ equipment: { ...h.equipment, ammo: undefined } })], ['upgrades', (h) => ({ temperSteps: h.temperSteps, wornRarity: h.wornRarity })], ['ammo', (h) => ({ equipment: h.equipment })],
  ['traits', (h) => ({ traits: h.traits })], ['talents', (h) => ({ roads: h.roads })], ['food', (h) => ({ buffs: h.buffs })], ['imbues', (h) => ({ imbues: h.imbues })],
  ['world_boss', (h) => ({ bossBuff: h.bossBuff })], ['style', (h) => ({ dealtPm: h.dealtPm })],
]);
export function damageParts(hero) {
  /* the server's two chances are of the whole hero: what they are over the engine's own stays on it at every step */
  const plain = (h, bare) => heroUnit({ ...h, sheet: null }, bare), whole = plain(hero, false), own = hero.sheet || { hit: whole.accuracy * 100, crit: whole.critPm / 10 };
  const rate = (h, bare = false) => {
    const u = plain(h, bare);
    return sizes({ ...h, sheet: { hit: Math.min(100, Math.max(0, own.hit + (u.accuracy - whole.accuracy) * 100)), crit: Math.max(0, own.crit + (u.critPm - whole.critPm) / 10) } }, bare).perSec;
  };
  const pm = (x, y) => Math.round((y / x - 1) * 1000);
  let on = { ...hero, ...NOTHING, roads: null, dealtPm: 1000 }, last = rate(on, true);
  const none = last, parts = PARTS.map(([id, put]) => { on = { ...on, ...put(hero) }; const was = last; last = rate(on); return { id, pm: pm(was, last) }; });
  return { parts, totalPm: pm(none, last), allTraitsPm: pm(none, rate({ ...on, allTraits: true })) };
}

/** What one cast of `id` lands for `hero` with no hunt running, in the shape of a hunt's own reading (src/hunt-view/cast-view.js castView), `version` and
    `pm` the cast's (cast-facts.js castOf); null with no hero or for an ability its weapon does not have. */
export function castAt(hero, id, version, pm) {
  const base = ABILITIES[id];
  if (!hero || !base || !base.disciplines.includes(disciplineOf(wornRoleKey(hero.equipment, ITEMS)))) return null;
  const { u, inst, cast } = faceOff(hero), r = rowFor(u, id), v = versionOf(r, version), lands = cast(r, pm);
  return { cdMs: r.cdMs, mana: manaOn(inst, u, v.mana, v.full), lands: lands && { ...lands, foe: null } };
}
