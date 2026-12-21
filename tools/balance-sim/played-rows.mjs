// tools/balance-sim/played-rows.mjs — EVERY MONSTER ROW THE ENGINE PLAYS, id -> the distinct row objects, for a what-if or a dial that must
// reach the fight. Pure (no imports): tools/balance-sim/cell.mjs hands it each module instance it loads, the Balance Lab bundle
// (tools/balance-lab/dials.mjs, v3/lab-v3.mjs) its one instance.
//
// The engine reads a monster's row through one door, src/core/hunt/play-rows.js huntPlayOf. Since every open ground carries its sealed
// cache (1438-ground-caches.sql) that door answers a ground's OWN copy of its monsters' rows, built once a ground with the ground's drop rows
// joined, so a write to the catalogue row alone reaches no fight (run 50818132047: balance-calibration --mutate missed four monster drifts,
// the Lab's 150% damage dial moved nothing). A ground's table shares every other monster's row with the catalogue, hence a Set. A frozen row
// in a ground's table is a derived one (a keyed hall's boss on its formula, hall-formula.js hallRow) that a write to its base never reached,
// and stays out; a frozen catalogue row is kept, so a write to it throws loudly.
//
// Call it BEFORE moving any row: it builds each ground's copy now, from the rows as written, so an undo puts every copy back too.

/** id -> Set of row objects; `out` lets a caller fold several module instances into one map. */
export function playedRows({ MONSTERS, HUNT_GROUNDS, huntPlayOf }, out = new Map()) {
  const add = (T, derived) => {
    for (const [id, row] of Object.entries(T || {})) {
      if (!row || typeof row !== 'object' || (derived && Object.isFrozen(row))) continue;
      if (!out.has(id)) out.set(id, new Set());
      out.get(id).add(row);
    }
  };
  add(MONSTERS, false);
  for (const g of Object.keys(HUNT_GROUNDS)) add(huntPlayOf(g).monsters, true);
  return out;
}
