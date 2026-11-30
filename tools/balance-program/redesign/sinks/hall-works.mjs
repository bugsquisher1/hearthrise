// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/redesign/sinks/hall-works.mjs — THE HALL'S WORKS: THE HALL'S LONG GOAL, PRICED IN HOURS OF WAGE (game designer, 2026-11-30,
//   lane/designer-sinks-light; docs/design/redesign/12-targets.md section 9.5).
//
// Once a company holds every deed and room rung, its hall keeps growing through works: a gate tower, a training ring, a banner hall, a
// statue of a hero, each one a visible change to the hall in the shared town. Work n (from 0) costs firstPm x growth^n milli-hours of the
// wage at the company's top hero's Level (src/data/wage.js wagePrice), so the next work is always a few weeks of saving at any Level.
//
// WHY (12-targets 9.5): a company that hunts 2 or 6 hours a day never buys a hunting block, and its fixed-price hall is bought out in its
// first month, so its gold piles up with nothing it wants. The works are its long goal. The ladder climbs by `growth` so the purse it
// leaves is a share of what the company has spent, at every pace of play.
//
// THE RULED ROW, HELD IN THE LEDGER'S FOLDER until lane SW-2 gives the game a reader (dead-exports DEAD-2: no src/data file without one);
// SW-1 moves it to src/data/hall-works.js. Its readers today: the gold ledger (ledger.mjs) and its gate
// (tests/econ-levers.mjs EL-SINK). SW-2 builds the server twin; until then nothing sells.
// ════════════════════════════════════════════════════════════════════════
export const HALL_WORKS = Object.freeze({
  /* the first work: 50 hours of the top hero's wage (about a week and a half of a 2 h company's minting at its Level) */
  firstPm: 50000,
  /* each work costs this much more than the last */
  growth: 1.25,
});

/** Work n's price in milli-hours of wage (n from 0). */
export const workHoursPm = (n) => Math.round(HALL_WORKS.firstPm * HALL_WORKS.growth ** n);
