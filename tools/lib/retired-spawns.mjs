// tools/lib/retired-spawns.mjs: MONSTERS A GROUND HAS STOPPED FIELDING THAT THE ENGINE BEFORE THIS ONE STILL PUTS THERE.
//
// A save is refused (value_over) when it carries a kill of a monster its ground's server rows don't name. The lists and the engine go on one after the
// other, and an engine can be put back, so for as long as either engine may run the lists name both sets. tools/gen-hunts.mjs (hr_hunt_spawns) and
// tools/gen-hunt-sessions.mjs (hr_hunt_ground_spawns, and `drops` on the monster's kill bound) add these rows beside the ground's own. They bound a
// save and nothing else: the engine fields what src/data says, and the Bestiary's list (hr_hunt_roster) does not count them.
//
// Drop a row, in a new forward file whose sidecar cuts it, once the engine that needs it can no longer be put back.

/** hunt id -> [{ monster, w (its weight in the hunt), n (its rows on the ground), drops (what only this ground added to its kill) }] */
export const RETIRED_SPAWNS = Object.freeze({
  /* The two-room Mill Cellar (until The First Adventure, 2026-12-25). Undo of that engine needs these; security, 2026-12-26. */
  mill_cellar: Object.freeze([
    Object.freeze({ monster: 'slime', w: 1, n: 1, drops: Object.freeze(['cache_mill_cellar']) }),
    Object.freeze({ monster: 'hive_wasp', w: 1, n: 1, drops: Object.freeze(['cache_mill_cellar']) }),
  ]),
});

/** The rows for `hunt` past the monsters it fields now (`fielded`, a list of ids). A row for a monster still fielded, or one that is no monster, throws. */
export function retiredOn(hunt, fielded, monsters) {
  const rows = Object.prototype.hasOwnProperty.call(RETIRED_SPAWNS, hunt) ? RETIRED_SPAWNS[hunt] : [];
  for (const r of rows) {
    if (!monsters[r.monster]) throw new Error(`retired spawn ${hunt}/${r.monster} is no monster`);
    if (fielded.includes(r.monster)) throw new Error(`retired spawn ${hunt}/${r.monster} stands there now: drop the row`);
  }
  return rows;
}
