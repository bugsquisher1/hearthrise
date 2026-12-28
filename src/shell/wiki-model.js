// ════════════════════════════════════════════════════════════════════════
// src/shell/wiki-model.js — THE WIKI'S PAGES, GENERATED FROM THE DATA AND THE ENGINE (work ledger item 9).
//
// Tyler: an in-game wiki with public formulas, rendered from data, never hand-written pages that drift. PURE, no
// DOM: src/shell/windows/wiki.js only writes what this answers, and this types no game number of its own.
//   skills    one page per src/data/skills.js row, plus the Level: what trains it and what it is for
//             (src/data/skill-guide.js, the Skills window's own rows), its cap, and the XP to reach a few Levels
//             (src/core/xp.js, the curves the server is generated from)
//   grounds   one page per open ground (src/data/hunt-grounds.js OPEN_GROUNDS, named by src/data/hunts.js): its
//             Level band, its monsters and its Rares and materials with the chance per kill, read through
//             src/shell/hunt-ground-facts.js, the same reads the Hunts window draws
//   traits    one row per Trait (src/data/traits.js through source-names.js traitHomes), by gear slot then its ground's Level: the ground it
//             drops on today and its top rank there, a named piece players can find that always carries it, or neither (it doesn't drop yet)
//   formulas  the hit, damage and death rules: each states its constants (`terms`, read from the engine's
//             tables) and works one example by CALLING the engine's own function (`example.result`), so the page
//             can never say one thing while a hunt does another: tests/wiki-window.mjs recomputes every example
//             from the stated terms and goes red when they disagree. The two XP pages are TABLES (`rows`), read
//             like any MMO wiki's experience table (Tyler 2026-11-17 on the old bracket formula: "This is very
//             confusing"): a Level, the XP across it and the total that reaches it, each the engine's own curve
//             (src/core/xp.js); the guard works every row from the curve's data rows by hand.
// DISPLAY ONLY (CLAUDE.md §6): catalogue facts and arithmetic, nothing a player can spend, no intent, no residue.
// ════════════════════════════════════════════════════════════════════════
import { SKILLS_DEF, COMBAT_SKILLS } from '../data/skills.js';
import { SKILL_GUIDE } from '../data/skill-guide.js';
import { MONSTERS } from '../data/monsters.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { huntName } from '../session/party-sections.js';
import { OPEN_GROUNDS } from '../data/hunt-grounds.js';
import { shownBand } from './hunt-list.js';
import { DEATH_XP_LOSS, DEATH_HOURS } from '../data/hunt-sessions.js';
import { BLESSING } from '../data/blessings.js';
import { MAX_LEVEL, isCapped, skillXpForLevel, charXpForLevel } from '../core/xp.js';
import { COMBAT_BALANCE, WEAKNESS_BONUS, playerCombatRolls, monsterAccuracy, monsterMaxHit } from '../core/combat.js';
import { TO_HIT } from '../data/to-hit.js';
import { levelDeathLoss } from '../core/action-rules.js';
import { fightersOn, damageTypesOn, heroHitOf, monsterHitOf } from './ground-fight.js';
import { refRatingPm, offensePm } from '../core/hunt/amount.js';
import { AMOUNT } from '../data/amount.js';
import { VITALS } from '../data/core-model.js';
import { residentsOf, raresOf, materialsOf, dropHuntsOf } from './hunt-ground-facts.js';
import { traitHomes } from '../render/source-names.js';
import { GEAR_STEPS } from '../data/gear-steps.js';
import { CARRY_RANK_FROM } from '../data/carry-ranks.js';
import { GLOSSARY } from '../data/glossary.js';
import { DANGER, DANGER_GROUNDS, DEEP, DEPTHS, PAY, POWER } from '../data/danger.js';
import { USUAL_SKILL } from '../data/bands.js';
import { levelShareXp, levelShareAt, refKillsOf, hoursForLevel, wholePullPay, partyPayOf, REF_HEROES } from '../core/hunt/danger.js';

/**
 * The Words section (02-architecture 8b.2 part 3): one page a glossary row, [{ id, see }], in the glossary's order. The page's word
 * and tip are the row's own (src/render/gloss.js), so the Book says exactly what a hover and a window's ? say; `see` is the page that
 * says more ({ sec, id }) or null.
 */
export const wordPages = () => GLOSSARY.map((r) => ({ id: r.id, see: r.see }));

/* The Levels each curve's table shows: the first hours, then the long climb. A capped skill stops at its cap. */
const CURVE_LEVELS = Object.freeze([10, 25, 50, 99]);
const LEVEL_LEVELS = Object.freeze([10, 25, 50, 100]);
/* The worked examples' hero: weapon skill and Defense at this Level, no gear; a death at this Level's XP. */
const EXAMPLE_LEVEL = 10;
const DEATH_EXAMPLE_LEVEL = 20;
/* THE PARTY XP PAGE'S TWO HEROES (Tyler 2026-12-20: a Level 15 and a Level 19 in one party, "Tyler is making less exp per hour than pontiac
   bandit same party, same length.... wtf?", then "explain it in the book. so everyone can understand it."): one under the other's Level. */
const PARTY_EXAMPLE_LEVELS = Object.freeze([15, 19]);
/* How many materials a ground's page names beside its Rares (the likeliest first). */
const MATERIALS_SHOWN = 3;
/* The XP tables' rows: every Level of the first hours, then the long climb. A row past a curve's top is left out (xpRow). */
const FIRST_LEVELS = Array.from({ length: 10 }, (_, i) => i + 1);
const LEVEL_TABLE = Object.freeze([...FIRST_LEVELS, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 125, 150, 200, 250, 300]);
const SKILL_TABLE = Object.freeze([...FIRST_LEVELS, 15, 20, 30, 40, 50, 60, 70, 80, 90, 100]);

const curveOf = (levels, xpAt) => levels.map((level) => ({ level, xp: xpAt(level) }));
/* One row of an XP table: the XP across `level` and the total that reaches it, or null past the curve's top (no next Level,
   or a total past 2^53), so a table stops where its curve does and never shows a number the engine cannot reach. */
function xpRow(level, xpAt) {
  const total = xpAt(level), next = xpAt(level + 1) - total;
  return Number.isSafeInteger(total) && Number.isSafeInteger(next) && next > 0 ? { level, next, total } : null;
}
const xpRows = (levels, xpAt) => levels.map((l) => xpRow(l, xpAt)).filter(Boolean);

/**
 * The Level XP table: [{ level, next, total, me? }]. `heroLevel` is the viewed hero's Level as the SERVER says it (null when
 * there is none): its row is marked `me`, and put in its place among the others when it is not one of them.
 */
export function levelXpRows(heroLevel = null) {
  const me = Number.isSafeInteger(heroLevel) && heroLevel >= 1 ? heroLevel : null;
  const levels = me === null || LEVEL_TABLE.includes(me) ? LEVEL_TABLE : [...LEVEL_TABLE, me].sort((a, b) => a - b);
  return xpRows(levels, charXpForLevel).map((r) => (r.level === me ? Object.assign(r, { me: true }) : r));
}

/** The Skills section: the Level first (it is not a skill, but it is what a player climbs), then every skill row. */
export function skillPages() {
  const level = { id: 'level', kind: 'level', name: null, trains: null, feeds: null, cap: null,
    curve: curveOf(LEVEL_LEVELS, charXpForLevel) };
  const skills = Object.keys(SKILLS_DEF).map((id) => {
    const g = SKILL_GUIDE[id] || {};
    const cap = isCapped(id) ? MAX_LEVEL : null;
    return { id, kind: 'skill', name: SKILLS_DEF[id].name, glyph: g.glyph || null, trains: g.where || '', feeds: g.use || '', cap,
      curve: curveOf(CURVE_LEVELS.filter((l) => cap === null || l <= cap), (l) => skillXpForLevel(id, l)) };
  });
  return [level, ...skills];
}

/* Open grounds, lowest floor first: the order a hero meets them. */
function groundsInOrder() {
  return Object.values(OPEN_GROUNDS).map((g) => ({ g, row: HUNT_INDEX[g.hunt] || {} }))
    .sort((a, b) => ((a.row.band || [0])[0] - (b.row.band || [0])[0]) || (a.g.hunt < b.g.hunt ? -1 : 1));
}

/* The Book's chance is one kill's for the whole party, at the ground's opening depth (ground-fight.js readAt). */
const PARTY_KILL = Object.freeze({ share: 1 });

/** The Hunting grounds section: [{ id, name, theme, band, rating and itemLevel (null off the scale), deals: [element ids], monsters: [{ id, name, level, boss }], drops: [{ id, name, from, chance }] }].
    `equipment` (the server's worn set): the drops this hero's way can land (hunt-ground-facts.js, prize-fit.js lootFitOf). */
export function groundPages(equipment) {
  return groundsInOrder().map(({ g, row }) => {
    const rares = raresOf(g.hunt, equipment, PARTY_KILL).map((r) => ({ id: r.id, name: r.name, from: r.carrier.name, chance: r.chance }));
    const mats = materialsOf(g.hunt, equipment, PARTY_KILL).slice(0, MATERIALS_SHOWN).map((m) => ({ id: m.id, name: m.name, from: null, chance: m.chance }));
    return { id: g.hunt, name: huntName(g.hunt), theme: row.theme || '', band: shownBand(g.hunt),
      rating: DANGER_GROUNDS[g.hunt] ? refRatingPm(g) / 1000 : null, itemLevel: DANGER_GROUNDS[g.hunt] ? DANGER_GROUNDS[g.hunt].gearLevel : null, deals: damageTypesOn(g, residentsOf(g.hunt).map((m) => m.id)),
      monsters: residentsOf(g.hunt).map((m) => ({ id: m.id, name: m.name, level: m.level, boss: m.boss })),
      drops: rares.concat(mats) };
  });
}

/** The Traits section: [{ id, name, slot, home: { hunt, name, band, rank } | null, fixed: [{ item, rank, hunt }], rank }], by gear slot (the paper
    doll's order of traitSlots) then Level. `home` the ground that drops it today and its top rank there; `fixed` the named items that always
    carry it AND drop on an open ground; a Trait with neither can't be found yet (rank 0), and no page may name a ground for it. */
export function traitPages() {
  const at = (hunt) => (shownBand(hunt) || [0])[0];
  return traitHomes().map((x) => {
    const home = x.ground ? { hunt: x.ground, name: huntName(x.ground), band: shownBand(x.ground), rank: x.ranks.length } : null;
    const fixed = x.fixed.map((f) => ({ item: f.item, rank: f.rank, hunt: dropHuntsOf(f.item)[0] || null })).filter((f) => f.hunt);
    return { id: x.id, name: x.name, slot: x.slot, home, fixed, rank: home ? home.rank : Math.max(0, ...fixed.map((f) => f.rank)) };
  }).sort((a, b) => TRAIT_SLOTS.indexOf(a.slot) - TRAIT_SLOTS.indexOf(b.slot) || at((a.home || a.fixed[0] || {}).hunt) - at((b.home || b.fixed[0] || {}).hunt) || (a.name < b.name ? -1 : 1));
}
/** The gear slots a Trait sits in, in the order the Book lists them. */
export const TRAIT_SLOTS = Object.freeze(['weapon', 'shield', 'helmet', 'body', 'pants', 'boots', 'gloves', 'belt', 'cape', 'necklace', 'ring', 'earrings']);
/** Where each rank comes from, rank I first: [{ level, il }], the ground Level it drops from and the item Level Carry over gives it at. */
export const rankSources = () => GEAR_STEPS.rankFrom.map((level, i) => ({ level, il: CARRY_RANK_FROM[i] }));
/* The party XP example's ground: the Glade of Tyler's party while it is open, else the first open ground on the Danger scale whose band holds the
   higher example hero. */
const PARTY_EXAMPLE_GROUND = 'mosslight_glade';
function partyGround() {
  const hi = PARTY_EXAMPLE_LEVELS[1], open = groundsInOrder().filter(({ g }) => DANGER_GROUNDS[g.hunt]);
  const hit = open.find(({ g }) => g.hunt === PARTY_EXAMPLE_GROUND) || open.find(({ row }) => (row.band || [])[0] <= hi && hi <= (row.band || [])[1]);
  return hit ? hit.row : null;
}
/* One hero's Level XP for one kill in a party of REF_HEROES at the ground's own reference depth, by the engine's own pieces as the kill's split
   (src/core/hunt/xp-share.js depthSplit, shareSplit) puts them together: the hero's slice x the whole pull's pay, / the heroes, x the party pay. */
function partyHero(ground, level) {
  const step = DANGER_GROUNDS[ground.id].refStep, kills = refKillsOf(ground);
  const slice = levelShareXp(level, step, ground) * wholePullPay(ground, step, REF_HEROES);
  return { level, need: charXpForLevel(level + 1) - charXpForLevel(level), hours: hoursForLevel(level),
    /* what the depth and the Level's place on the band make of the reference slice (1 at the reference) */
    ratio: slice / levelShareAt(level, kills),
    xp: Math.floor((slice / REF_HEROES) * partyPayOf(REF_HEROES) + 1e-9) };
}

/** The worked examples' monster on an open ground: the first creature a hero meets (lowest ground first) that has some defense, else the first
    it meets; never a boss. Its numbers are the ground's own table's (ground-fight.js fightersOn: the row a hunt there fights), never the catalogue's. */
function exampleMonster() {
  const met = groundsInOrder().filter(({ g }) => DANGER_GROUNDS[g.hunt]).flatMap(({ g }) => residentsOf(g.hunt).map((m) => ({ g, m }))).filter(({ m }) => !m.boss && MONSTERS[m.id]);
  const pick = met.find(({ m }) => (MONSTERS[m.id].def || 0) > 0) || met[0];
  return pick ? { ground: pick.g, id: pick.m.id, ...(fightersOn(pick.g)[pick.m.id] || MONSTERS[pick.m.id]) } : null;
}
/* THE HUNTS OFF THE DANGER SCALE keep the older damage rule (damage.js hurt: Krell's Hall, the Burning Tower, the Catacombs), so the Book states
   both. Their example is Lord Krell and a hero of his hall's Levels. */
const HALL_BOSS = 'lord_krell';
const HALL_LEVEL = 100;
/* The open grounds' example hero: a Level over the wolf's ground, in gear of its own Level for a weapon and none for armor. */
const EXAMPLE_ITEM_LEVEL = 4;

const B = COMBAT_BALANCE;

/**
 * The Formulas section: [{ id, terms, example: { inputs, result } }]. `terms` are the constants the words state, read from
 * the engine's tables; `result` is the engine's own function called on `inputs`. The page writes both; the guard recomputes.
 * The two XP pages are { id, rows } instead (levelXpRows, with `heroLevel` marked; the combat skill curve with the cap a
 * gathering or crafting skill stops at, or null when no skill has one).
 */
export function formulaPages(heroLevel = null) {
  const mon = exampleMonster();
  const L = EXAMPLE_LEVEL;
  const skills = { melee: skillXpForLevel('melee', L), defense: skillXpForLevel('defense', L) };
  const rolls = playerCombatRolls(mon, { skills, equipment: {}, items: {} });
  const boss = { id: HALL_BOSS, ...MONSTERS[HALL_BOSS] };
  const hall = playerCombatRolls(boss, { skills: { melee: skillXpForLevel('melee', HALL_LEVEL) }, equipment: {}, items: {} });
  const scale = B.monsterDamageScaleByTier[boss.tier] || B.monsterAttackDamageScale;
  const me = { heroLv: L, gearPm: 1000 * EXAMPLE_ITEM_LEVEL, skillOffPm: 0 }, mine = heroHitOf(mon.ground, 'sword', me);
  const its = monsterHitOf(mon.ground, mon.id, { heroLv: L, armorGearPm: 1000 * EXAMPLE_ITEM_LEVEL, skillDefPm: 0 });
  const health = { hp: VITALS.hpBase, per: VITALS.hpPerLevel }, rating = { over: POWER.weightGearPm / 1000, under: POWER.weightGearBelowPm / 1000, again: POWER.groundGearPm / 1000 - 1, skill: POWER.weightSkillPm / 1000, past: POWER.weightSkillPastPm / 1000, full: POWER.skillFullLevels,
    usual: { weapon: USUAL_SKILL.weapon.none / 1000, shield: USUAL_SKILL.weapon.shield / 1000, defense: USUAL_SKILL.defense.none / 1000, guard: USUAL_SKILL.defense.shield / 1000 } };
  const swings = Object.fromEntries(Object.keys(AMOUNT.blowTopBp).filter((k) => k !== 'neutral').map((k) => [k, heroHitOf(mon.ground, k, me).share]));
  const deathXp = charXpForLevel(DEATH_EXAMPLE_LEVEL);
  /* the ONE Blessing (lane/level-costs, 2026-11-22) */
  const oneCut = BLESSING.cutPm;
  const pg = partyGround();
  const [lo, hi] = pg ? PARTY_EXAMPLE_LEVELS.map((l) => partyHero(pg, l)) : [null, null];
  return [
    { id: 'hit',
      terms: { base: TO_HIT.base, min: TO_HIT.min, max: TO_HIT.max, weak: WEAKNESS_BONUS.accuracy },
      example: { inputs: { level: L, accuracy: 0, evasion: mon.evasion || 0, weak: rolls.weak.matched, monster: mon.name }, result: rolls.accuracy } },
    { id: 'blow',
      terms: { ...health, swings, step: 1 + DANGER.powerStep, weak: Math.round((WEAKNESS_BONUS.damage - 1) * 100), resist: Math.round((1 - WEAKNESS_BONUS.resist) * 100), spread: AMOUNT.rollSpreadPm / 1000 },
      example: { inputs: { rating: mine.rating, ground: mine.ground, level: DANGER_GROUNDS[mon.ground.hunt].refLevel, name: huntName(mon.ground.hunt) }, result: Math.round(mine.hit) } },
    { id: 'rating', terms: rating,
      example: { inputs: { level: L, il: EXAMPLE_ITEM_LEVEL, skill: L }, result: offensePm(me) / 1000 } },
    { id: 'max',
      terms: { lvl: B.strengthLevelScale, str: B.strengthBonusScale, flat: B.playerBaseMaxHit, cut: B.monsterDefenseDamageReduction, weak: WEAKNESS_BONUS.damage, resist: WEAKNESS_BONUS.resist },
      example: { inputs: { level: HALL_LEVEL, strength: 0, defScore: boss.def || 0, weak: hall.weak.matched, monster: boss.name }, result: hall.maxHit } },
    { id: 'mon_hit',
      terms: { base: TO_HIT.base, min: TO_HIT.min, max: TO_HIT.max },
      example: { inputs: { aim: mon.aim || 0, defense: L, monster: mon.name }, result: monsterAccuracy(mon, L) } },
    { id: 'mon_blow',
      terms: { ...health, share: its.share, step: 1 + DANGER.powerStep },
      example: { inputs: { base: its.base, rating: its.rating, ground: its.ground, me: L, level: DANGER_GROUNDS[mon.ground.hunt].refLevel, monster: mon.name, name: huntName(mon.ground.hunt) }, result: its.hit } },
    { id: 'mon_max',
      terms: { scale: B.monsterAttackDamageScale, byTier: B.monsterDamageScaleByTier },
      example: { inputs: { atk: boss.atk || 1, tier: boss.tier || 1, scale, monster: boss.name }, result: monsterMaxHit(boss) } },
    { id: 'level_curve', rows: levelXpRows(heroLevel) },
    /* the fighting skills share one curve, the Level clock (src/core/xp.js), read through the first of them (Inner Flame keeps its own) */
    { id: 'skill_xp', rows: COMBAT_SKILLS.length ? xpRows(SKILL_TABLE, (l) => skillXpForLevel(COMBAT_SKILLS[0], l)) : [],
      cap: Object.keys(SKILLS_DEF).some(isCapped) ? MAX_LEVEL : null },
    { id: 'death',
      terms: { share: DEATH_XP_LOSS, hours: DEATH_HOURS, cuts: [BLESSING.cutPm] },
      example: { inputs: { level: DEATH_EXAMPLE_LEVEL, xp: deathXp, cut: oneCut },
        result: levelDeathLoss(deathXp), blessed: levelDeathLoss(deathXp, DEATH_XP_LOSS * (1000 - oneCut) / 1000) } },
    /* WHY A LOWER HERO EARNS FEWER XP A KILL IN THE SAME PARTY (Tyler 2026-12-20): each kill pays a slice of the hero's OWN next Level */
    ...(pg ? [{ id: 'party_xp',
      terms: { kills: refKillsOf(pg), party: partyPayOf(REF_HEROES), coop: partyPayOf(REF_HEROES, 2), step: PAY.payStepXp, deep: { from: DEPTHS, more: (1 + PAY.payStepXp) ** DEEP.stepsPerDepth - 1 } },
      example: { inputs: { ground: huntName(pg.id), heroes: REF_HEROES, lo: { level: lo.level, need: lo.need, hours: lo.hours, ratio: lo.ratio },
        hi: { level: hi.level, need: hi.need, hours: hi.hours, ratio: hi.ratio } }, result: lo.xp, other: hi.xp } }] : []),
  ];
}
