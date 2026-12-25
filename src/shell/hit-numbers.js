// ════════════════════════════════════════════════════════════════════════
// src/shell/hit-numbers.js — WHAT THIS HERO'S ATTACKS LAND, in health (owner 2026-12-25: "showing min/max hits and stuff so people can truly theorycraft").
//   hitHeroOf(cs)             what the server holds of hero `cs` that a blow reads: Level, skills, worn set, food and drink running, Temper, rarity,
//                             Traits, imbuements, Talents, Fighting Style and the sheet's own hit and critical chance; null before its sections have loaded
//   heroUnit(hero)            the engine's own unit for it (core/member.js heroSnapshot, then trait-rules.js, imbue.js and road-rows.js as a hunt writes them)
//   hitTable(hero, skillUp)   [{ id, kind: 'hit' | 'heal' | 'shield', min, max, avg, everyMs, perSec, tier, hits }], the basic attack ('basic') first, then
//                             every ability the worn weapon has at its skill level; `skillUp` adds that many levels to the weapon's skill
//   castAt(hero, id, ...)     what one cast lands with no hunt running, for the ability's card
// THE TARGET is one creature of the hero's own Level with no armor, weakness or resistance: what the sheet's Damage row is read against. Both stand at
// full Health with no status and no other hero, so a Trait or a Talent that waits on anything else is not counted.
// Every amount is the engine's (core/hunt/amount.js blowAmount, healAmount) asked for its least and its most roll, never a second copy of the rule. A
// critical hit is averaged into every blow there, so there is no critical number of its own. `perSec` is an ability used each time it is ready.
// Display only, nothing here is a gate (tests/hit-numbers.mjs holds it to a fight the engine plays).
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { ABILITIES, AREA_TARGETS, abilitySkill, castAmount, landsBlow, versionOf } from '../data/abilities.js';
import { RUNE_TIERS, versionLevel } from '../data/runes.js';
import { STAT_FORMULA } from '../data/balance-sheet.js';
import { evasionFor } from '../data/to-hit.js';
import { disciplineOf, wornRoleKey } from '../data/hunt-roles.js';
import { skillXpForLevel } from '../core/xp.js';
import { COMBAT_BALANCE, playerCombatRolls } from '../core/combat.js';
import { combatWorn, heroSnapshot, loadoutOf } from '../core/member.js';
import { vitalsOf } from '../core/vitals.js';
import { blowAmount, healAmount, manaOn } from '../core/hunt/amount.js';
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
import { wornPiecesOf, wornRarityOf } from '../session/piece-sections.js';
import { buildOf, talentsOf } from '../session/talent-sections.js';


const TOP = 1000;   // a hero's top blow on the scale, in thousandths (core/hunt/damage.js PIPE_TOP)
/* the engine's one draw, asked for its least and its most */
const LEAST = Object.freeze({ int: (lo) => lo }), MOST = Object.freeze({ int: (lo, hi) => hi });
const mapped = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, f(v)]));

export function hitHeroOf(cs) {
  const me = levelOf(cs), skills = skillLevelsOf(cs), equipment = equipmentOf(cs);
  if (!me || !skills || !equipment) return null;
  const sheet = characterSheetOf(cs), clock = serverNowOf(cs), at = Number.isFinite(clock) ? clock : Date.now(), boss = worldBossOf(cs), tl = talentsOf(cs), set = settingsOf(cs);
  const pieces = wornPiecesOf(cs), rarity = wornRarityOf(cs), seated = Object.fromEntries(Object.entries(temperStepsOf(cs) || {}).filter(([, x]) => x.seated && x.rank > 0).map(([slot, x]) => [slot, x.rank]));
  return {
    level: me.level, levelXp: me.xp, xp: mapped(skills, (s) => s.xp), levels: mapped(skills, (s) => s.level), equipment, temperSteps: seated, wornRarity: rarity,
    buffs: buffQueueFromServer(cs.read('buffs'), at), bossBuff: !!boss && boss.buffMs !== null && boss.buffMs > at, traits: Object.values(pieces).flatMap((p) => p.traits),
    imbues: Object.values(imbuesOf(cs) || {}), roads: tl ? buildOf(tl, disciplineOf(wornRoleKey(equipment, ITEMS))) : null,
    dealtPm: (HUNT_STANCES[set && set.stance] || HUNT_STANCES[DEFAULT_STANCE]).dealt, sheet: sheet && sheet.combat ? { hit: sheet.combat.accuracyPct, crit: sheet.combat.critPct } : null,
  };
}

export function heroUnit(hero) {
  const equipment = combatWorn(hero.equipment, ITEMS), { eq, setBonus, profile } = loadoutOf(equipment, ITEMS);
  const bonus = (key) => buffBonusFor(hero.buffs || [], key, { away: true }) + (key === 'damage' && hero.bossBuff ? WORLD_BOSS_BUFF.damagePm / 1000 : 0);
  const c = { eq, equipment, items: ITEMS, bonus, setBonus, profile, temperSteps: hero.temperSteps || null, wornRarity: hero.wornRarity || null };
  const foe = { evasion: evasionFor(STAT_FORMULA.heroHit, hero.level) }, { maxHp, maxMana } = vitalsOf({ levelXp: hero.levelXp, equipment, items: ITEMS }), own = hero.sheet || {};
  const u = { ...heroSnapshot({ skills: hero.xp, levelXp: hero.levelXp }, c), id: 1, side: SIDE.company, alive: true, heroLv: hero.level, hp: maxHp, maxHp, mana: maxMana, maxMana, target: 2, statuses: [], shield: 0,
    accuracy: Number.isFinite(own.hit) ? own.hit / 100 : playerCombatRolls(foe, { ...c, skills: hero.xp }).accuracy, skill: profile.damageSkill };
  /* (the server's own chance: a companion's part of it is not told to the browser) */
  if (Number.isFinite(own.crit)) u.critPm = Math.round(own.crit * 10);
  const imbues = wornImbuesOf(hero.imbues), roads = partyRoads([roadGrants({ roads: hero.roads }, hero.level)]);
  if (imbues) u.imbues = imbues;
  syncTraits(u, { wornTraits: wornTraitsOf(hero.traits) });
  if (roads) syncRoads(u, roads[0], maxHp);
  return u;
}

/* HERO `hero` AND ITS TARGET FACE TO FACE, `skillUp` levels on: { u, level, basic, cast }. `cast(row, pm)` is what one cast of an ability lands,
   { kind, span: [least, most] }, or null for one that lands no number. */
function faceOff(hero, skillUp = 0) {
  const bare = heroUnit(hero), level = { ...hero.levels, [bare.skill]: (hero.levels[bare.skill] || 1) + skillUp };
  const u = skillUp ? heroUnit({ ...hero, xp: { ...hero.xp, [bare.skill]: skillXpForLevel(bare.skill, level[bare.skill]) } }) : bare;
  const foe = { id: 2, side: SIDE.ground, alive: true, heroLv: hero.level, hp: 1e6, maxHp: 1e6, target: 1, statuses: [] };
  const inst = { ground: { id: '', hall: 'own_level' }, world: { units: [u, foe], risk: 'steady' }, monsters: {}, atMs: 0 };
  const style = Number.isInteger(hero.dealtPm) ? hero.dealtPm : 1000;   // (hits alone, as damage.js pipedBlow takes it: no heal and no shield)
  const blow = (mean, pm, tag) => [LEAST, MOST].map((rng) => blowAmount(inst, { source: u, target: foe, mean, mult: (pm * style) / 1000, el: 1000, critMult: COMBAT_BALANCE.critMult, rng, tag }));
  const cast = (r, pm) => {
    const a = castAmount(r, TOP, u.maxHp, pm);
    if (!a) return null;
    if (landsBlow(r)) return { kind: 'hit', span: blow((a.hit[0] + a.hit[1]) / 2, pm, { id: r.id, ...(AREA_TARGETS.includes(r.target) ? { area: 1 } : {}) }) };
    const hp = !!a.heal && !Number.isInteger(r.healPm) && Number.isInteger(r.healHpPm);
    return { kind: a.heal ? 'heal' : 'shield', span: [LEAST, MOST].map((rng) => healAmount(inst, u, a.heal || a.shield, { hp, rng, to: u, shell: !a.heal, recovery: r.type === 'recovery' })) };
  };
  return { u, level, inst, cast, basic: () => blow((TOP + 1) / 2, 1000, null) };
}

export function hitTable(hero, skillUp = 0) {
  const { u, level, cast, basic } = faceOff(hero, skillUp), d = disciplineOf(wornRoleKey(hero.equipment, ITEMS));
  const row = (id, kind, [min, max], everyMs, times, more) => ({ id, kind, min, max, avg: (min + max) / 2, everyMs, perSec: ((min + max) / 2) * times * (1000 / everyMs), tier: 0, hits: 1, ...more });
  const out = [row('basic', 'hit', basic(), COMBAT_BALANCE.tickMs, u.accuracy)];
  for (const base of Object.values(ABILITIES)) {
    const at = level[abilitySkill(base)] || 1;
    if (!base.active || !base.disciplines.includes(d) || base.unlock > at) continue;
    const r = rowFor(u, base.id), tier = r.rune ? RUNE_TIERS.filter((x) => versionLevel(x.tier, abilitySkill(r)) <= at).length : 0, lands = cast(r, versionOf(r, tier || 1).outPm), hits = (landsBlow(r) && r.hits) || 1;
    if (lands) out.push(row(r.id, lands.kind, lands.span, r.cdMs, hits, { tier, hits }));
  }
  return out;
}

/** What one cast of `id` lands for `hero` with no hunt running, in the shape of a hunt's own reading (src/hunt-view/cast-view.js castView), `version` and
    `pm` the cast's (cast-facts.js castOf); null with no hero or for an ability its weapon does not have. */
export function castAt(hero, id, version, pm) {
  const base = ABILITIES[id];
  if (!hero || !base || !base.disciplines.includes(disciplineOf(wornRoleKey(hero.equipment, ITEMS)))) return null;
  const { u, inst, cast } = faceOff(hero), r = rowFor(u, id), v = versionOf(r, version), lands = cast(r, pm);
  return { cdMs: r.cdMs, mana: manaOn(inst, u, v.mana, v.full), lands: lands && { ...lands, foe: null } };
}
