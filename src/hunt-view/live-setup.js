// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/live-setup.js — WHAT EACH HERO OF A START POINT FIGHTS WITH, AND WHETHER A PREDICTION RUNS IT.
//
// Every member's `hero` (heroSetup: target, stance, chase, distance, the bar, density, thresholds) by member key, and another player's as the
// key of its whole frozen row (member.js frozenKey: its `hero` and the numbers it fights with). The server reads them afresh at every settle,
// so a start point naming another one is a setup changed mid-hunt (r10), or a friend who gained a Level or a skill (LV-PULL).
//
// A LEVEL IS NO CHANGED SETUP (2026-12-31). The server builds a hero at the Level its window starts at: its start bar (hunt-spawn.js heroAtLevel)
// and the Talents auto-spend placed (roads.js standingBuild). The prediction places the same ones at the swing the Level arrives, so both heroes
// are read at the start point's Level: read as they came, each Level of a new party restarted a view the server agreed with. A hero whose Level the
// prediction has not reached (XP from outside the hunt) is another one.
// ════════════════════════════════════════════════════════════════════════
import { frozenKey } from '../core/member.js';
import { heroAtLevel } from '../core/hunt-spawn.js';
import { standingBuild } from '../core/roads.js';

/* `hero` as it plays at Level `level`. */
function heroPlays(hero, level) {
  if (!hero || typeof hero !== 'object') return null;
  const h = Object.assign({}, hero);
  heroAtLevel(h, level);
  if (h.roads) h.roads = standingBuild(h.roads, level);
  if (h.barSource) h.barSource = { weaponType: h.barSource.weaponType, bar: h.barSource.bar };
  return h;
}
/* Key order is no difference: auto-spend and the server's row write a build's ranks in their own. */
const sorted = (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
const rowOf = (m, level) => JSON.stringify(m.frozen ? frozenKey(m.frozen) : heroPlays(m.hero, level), sorted);

/**
 * Do `theirs` (a start point's members) fight with what `mine` (the ones the prediction started from) do?
 * @param {any[]} mine
 * @param {any[]} theirs
 * @param {(key: string) => number} levelOf  a hero's Level in the prediction, by member key
 * @param {(m: any) => number} levelAt  a start point hero's Level, by the engine
 */
export function sameHeroes(mine, theirs, levelOf, levelAt) {
  const by = new Map(mine.map((m) => [String(m.key), m]));
  return by.size === theirs.length && theirs.every((m) => {
    const was = by.get(String(m.key)), level = m.frozen ? 0 : levelAt(m);
    return !!was && !was.frozen === !m.frozen && levelOf(String(m.key)) >= level && rowOf(was, level) === rowOf(m, level);
  });
}
