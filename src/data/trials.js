// ============================================================
// src/data/trials.js — BOSS TRIALS: ONE HERO AGAINST A BOSS THAT KEEPS HITTING HARDER (src/core/arena/trial.js plays them)
//
// One hero of an account, in its own gear, Talents and Action Bar, beside three built-in allies that are the same for everyone in its Level
// group. The boss hits harder every STEP until the hero falls or the time runs out. Three boards: Damage, Damage Absorbed and Healing.
// A new boss each week. Nothing a hero owns is spent, and nothing it earns makes any hero stronger.
//
// PURE ESM. Data only.
// ============================================================

import { ARENA_KITS } from './arena.js';
import { CALLED_GROUNDS, HALL_GROUNDS } from './hunt-grounds.js';

export const TRIAL = Object.freeze({
  /* one fight's longest, and how often the boss gets harder */
  fightMs: 180000, stepMs: 10000,
  /* a try is this many fights, its score their mean: one fight's luck moved a score by 10 to 25%, more than a step of gear */
  fights: 5,
  /* what better gear adds beyond its first count, times a hunting ground's: a hunt counts gear twice, a trial four times, so it counts double here */
  gearTimes: 3,
  /* tries a board a day, by the server's clock (00:00 UTC) */
  triesADay: 3,
});

/** THE LEVEL GROUPS: `from` the lowest Level in it, `level` the Level its boss and allies stand at, `gear` the item Level its boss was sized against. */
export const TRIAL_GROUPS = Object.freeze([
  Object.freeze({ id: 'low', from: 1, to: 24, level: 18, gear: 'iron' }),
  Object.freeze({ id: 'mid', from: 25, to: 39, level: 30, gear: 'steel' }),
  Object.freeze({ id: 'high', from: 40, to: null, level: 45, gear: 'steel' }),
]);
export const trialGroupOf = (level) => TRIAL_GROUPS.find((g) => level >= g.from && (g.to === null || level <= g.to)) || null;

/** THE BOARDS: the three allies beside the hero, and the boss's blow on each: `blowPm` of its own from the start, and
    `growPm` more every step, on what it was. Damage keeps a hero standing to the end in ordinary gear. The other two outgrow everyone, so those
    scores grow in step with what the hero can take or mend, and no hero is ever too strong for them. */
export const TRIAL_BOARDS = Object.freeze({
  damage: Object.freeze({ id: 'damage', allies: Object.freeze(['shield', 'restoration', 'ranged']), blowPm: 400, growPm: 60 }),
  absorbed: Object.freeze({ id: 'absorbed', allies: Object.freeze(['restoration', 'ranged', 'destruction']), blowPm: 600, growPm: 250 }),
  healing: Object.freeze({ id: 'healing', allies: Object.freeze(['shield', 'ranged', 'destruction']), blowPm: 600, growPm: 250 }),
});
export const TRIAL_BOARD_IDS = Object.freeze(Object.keys(TRIAL_BOARDS));

/** THE ALLIES' ARMOR AND WEAPONS below steel, by a group's `gear`: a kit the arena lends (arena.js ARENA_KITS) with these in place of its pieces. */
const IRON = Object.freeze({ steel_helm: 'iron_helm', steel_platebody: 'iron_platebody', steel_platelegs: 'iron_platelegs', steel_boots: 'iron_boots', steel_gauntlets: 'iron_gauntlets', steel_belt: 'iron_belt',
  steel_sword: 'iron_sword', boarhide_helmet: 'studded_helmet', boarhide_body: 'studded_body', boarhide_pants: 'studded_pants', boarhide_boots: 'studded_boots', boarhide_gloves: 'studded_gloves', boarhide_belt: 'studded_belt',
  scholar_helmet: 'adept_helmet', scholar_body: 'adept_body', scholar_pants: 'adept_pants', scholar_boots: 'adept_boots', scholar_gloves: 'adept_gloves', scholar_belt: 'adept_belt',
  willow_longbow: 'longbow', willow_wand: 'oak_wand', willow_spellbook: 'oak_spellbook', willow_staff: 'oak_staff', coppercap_shield: 'ironbound_shield' });
export function trialKitOf(weapon, gear) {
  const kit = ARENA_KITS[weapon];
  if (gear !== 'iron') return kit;
  return { ...kit, equipment: Object.fromEntries(Object.entries(kit.equipment).map(([slot, id]) => [slot, IRON[id] || id])) };
}

/** THE BOSSES, a new one each week in this order: whose room it is, his ground (its name is the ground's own), and his two titles: `tried` for any score,
    kept, and `best` for the first three on a board until the next boss's week is over. The server keeps the same list (3231-boss-trials.sql). */
const ROOM = (boss, ground, g, tried, best) => Object.freeze({ boss, ground, hunt: g.id, tried, best, map: g.map, start: g.start, room: g.pockets[0].room, at: Object.freeze([g.pockets[0].spawns[0].x, g.pockets[0].spawns[0].y]) });
export const TRIAL_BOSSES = Object.freeze([
  ROOM('chief_coppercap', 'coppercap_warrens', CALLED_GROUNDS.coppercap_warrens_called, 'the Kettle-Tested', 'the Kettlebreaker'),
  ROOM('rat_king', 'millrace_sewer', CALLED_GROUNDS.millrace_sewer_called, 'the Tail-Lashed', 'the Tailcutter'),
  ROOM('lord_krell', 'krells_hold', HALL_GROUNDS.krells_hold_hall, 'the Coal-Scarred', 'the Coalbreaker'),
]);

/* a week runs from Monday 00:00 UTC (1970-01-05 was one) */
const WEEK_MS = 604800000, FIRST_MONDAY_MS = 345600000;
/** The week `ms` falls in: its number, its first and last instant, and its boss's room. */
export function trialWeekOf(ms) {
  const week = Math.floor((ms - FIRST_MONDAY_MS) / WEEK_MS), fromMs = FIRST_MONDAY_MS + week * WEEK_MS;
  return { week, fromMs, toMs: fromMs + WEEK_MS, boss: trialBossOf(week) };
}
export const trialBossOf = (week) => TRIAL_BOSSES[((week % TRIAL_BOSSES.length) + TRIAL_BOSSES.length) % TRIAL_BOSSES.length];
