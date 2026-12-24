// tests/_talents.mjs — THE TALENTS A TEST'S HERO HOLDS: the envelope's `talents` section (1946-talent-roads.sql hr_talents_view) built by the
// game's own rules, so a fixture can hold only what a hero of that Level could learn.
import { autoSpend, bothAt, buildProblems, cleanBuild, PLAN_LEVEL, pointsAt } from '../src/core/roads.js';
import { FIRST_ROAD, ROADS } from '../src/data/roads.js';

export const WEAPONS = [...new Set(ROADS.map((r) => r.weapon))];
export const roadsOf = (weapon) => ROADS.filter((r) => r.weapon === weapon);

/** What auto-spend has placed on `weapon` by `level`, following `road` (none: the first one offered). */
export const autoBuild = (weapon, level, road = FIRST_ROAD[weapon]) => autoSpend(cleanBuild({ weapon, follow: road }), level);

/** A build by hand: Roads walked so far ({ id: steps }), one Talent named or the first at each choice, the Hearth, and more of the build's own fields. */
export function handBuild(weapon, steps, hearth = {}, o = {}) {
  const picks = {};
  for (const [id, n] of Object.entries(steps)) for (const [c, at] of [['c1', 4], ['c2', 8]]) if (n >= at) picks[id + '.' + c] = ROADS.find((r) => r.id === id)[c][0].id;
  const b = cleanBuild({ weapon, steps, picks: { ...picks, ...o.picks }, hearth, both: o.both || [], bonus: o.bonus || {}, favored: o.favored || null });
  const wrong = buildProblems(b, PLAN_LEVEL);
  if (wrong.length) throw new Error('no hero could learn this build: ' + JSON.stringify(wrong));
  return b;
}
export const stored = (b) => ({ steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus, ...(b.follow ? { follow: b.follow } : {}) });

/** The section of a hero of `level` with `hand` in hand: `builds` what it learned, one a weapon type (none: nothing), `o` any field as the server would say it. */
export function talentsAt(level, hand, builds = [], o = {}) {
  const hearth = builds.length ? builds[0].hearth : {};
  return { live: true, level, hand, auto: false, asks: false, refunded: 0, points: { ...pointsAt(level), both: bothAt(level) }, weapons: Object.fromEntries(builds.map((b) => [b.weapon, stored(b)])), hearth,
    favored: null, made: {}, active: null, builds: 0, reset: { available: true, price: 0, free: level < 40 ? 'level' : 'first', paid_today: 0, level }, ...o };
}
