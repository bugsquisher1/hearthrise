// ════════════════════════════════════════════════════════════════════════
// tests/_fuel-runs.mjs — THE RETIRED FUEL RUNS, AS A TEST FIXTURE (lane/cloud-retire-flame-skill, 2026-12-05).
//
// The old Inner Flame skill and its everyday fuel runs (`fuel_<item>`, a town activity at the Great Hearth) left the game
// together (09-crafting.md 4.13 row 3, 4.17; 21-flame-temper-imbue-loot.md section 1.8 step 5): src/data/recipes.js is gone,
// hr_activities holds no `fuel_*` row (1164) and the edge's index is empty (supabase/functions/hr-accrue/catalogue.js
// FUEL_RUNS), so no client can start or be paid for one. tests/retired-flame-skill.mjs keeps it that way.
//
// THE MACHINERY STAYS INERT until its own retirement (HANDOFFS 2026-12-05, owed): src/core/artisan-sim.js, the edge's
// accrue-artisan / tick-artisan and set-activity artisan path, hr_apply's town-window path. While it is in the tree it is
// still exercised, so its tests drive it with these rows, which are the last rows the game held (ef66f82c), passed in through
// the engine's named `recipes` input. Nothing here is game data: no src/ or supabase/ file may import it.
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { indexFuelRuns, FUEL_SKILL } from '../src/core/artisan-sim.js';

const row = (input, name, xp, req, ms) => Object.freeze({ id: 'fuel_' + input, name, input, output: null, xp, req, ms });

/** The old bench, `{ inner_flame: [row] }` (ARTISAN_RECIPES' shape), req ascending. */
export const FIXTURE_ARTISAN = Object.freeze({
  [FUEL_SKILL]: Object.freeze([
    row('bones', 'Bones', 40, 1, 400),
    row('lamp_jelly', 'Lamp Jelly', 40, 1, 400),
    row('dry_husk', 'Dry Husk', 40, 1, 400),
    row('pithwood', 'Pithwood', 40, 1, 400),
    row('tower_cinders', 'Hearth Cinders', 100, 1, 1000),
    row('big_bones', 'Big Bones', 60, 15, 1500),
    row('dragon_bones', 'Dragon Bones', 72, 35, 2000),
    row('bone_chips', 'Bone Chips', 105, 40, 2200),
    row('grave_dust', 'Grave Dust', 155, 46, 2400),
    row('razor_claw', 'Razor Claw', 212, 52, 2500),
    row('vamp_dust', 'Vampire Dust', 295, 58, 2600),
    row('demon_shard', 'Demon Shard', 420, 65, 2800),
    row('wraith_veil', 'Wraith Veil', 600, 72, 3000),
    row('dragon_scale', 'Dragon Scale', 855, 79, 3200),
    row('lich_soul', 'Lich Soul', 1210, 86, 3400),
    row('ancient_claw', 'Ancient Claw', 1700, 92, 3600),
    row('void_chitin', 'Void Chitin', 2400, 99, 3800),
  ]),
});

/** What one bone paid through the pacing dial: the retired FLAME_FUEL.xpPerBone (src/data/core-model.js at ef66f82c), the
    fixture's authored 40 at the old curve. History for the tests that still measure the inert run, never a game number. */
export const FIXTURE_XP_PER_BONE = 15.6;

/** The run index the engine would have held, built by the engine's own indexer. */
export const FIXTURE_FUEL_RUNS = indexFuelRuns(FIXTURE_ARTISAN);

/** The same rows planted in a REPLAYED test database (never production): the skill row, its 17 `hr_activities` rows and
    the town's hearth host, as the last catalogue held them, so the inert SQL town path still has a pointer to settle.
    Idempotent: a chain cut before 1164 already holds them. */
export async function plantFuelRuns(db) {
  const rows = FIXTURE_ARTISAN[FUEL_SKILL].map((r) => ({ id: r.id, req: r.req }));
  await db.query("insert into public.hr_skills (skill_id, name, cat) values ($1, 'Inner Flame', 'combat') on conflict do nothing", [FUEL_SKILL]);
  /* the four columns every chain's hr_activities has (a slice chain may predate max_hp, is_boss and level; their defaults
     are a non-combat row's) */
  await db.query(`insert into public.hr_activities (kind, activity_id, req_skill, req_lv)
    select 'artisan', x.id, $2, x.req from jsonb_to_recordset($1::jsonb) as x(id text, req int) on conflict do nothing`,
  [JSON.stringify(rows), FUEL_SKILL]);
  await db.query(`do $p$ begin
    if to_regclass('public.hr_town_station_hosts') is not null then
      insert into public.hr_town_station_hosts (map_id, kind, skill, activity_id, station_id)
      values ('town_common', 'artisan', '${FUEL_SKILL}', '*', 'hearth') on conflict do nothing;
    end if; end $p$`);
}

/** The same rows planted in a LOADED edge module's `FUEL_RUNS` (the shipped object, empty since this lane), so the edge's
    set-activity, accrue and tick doors can still be driven. Pass the `FUEL_RUNS` export of the very catalogue.js instance
    the doors under test import (a `?w=` cache-busted copy is its own instance). */
export function plantEdgeFuelRuns(fuelRuns) {
  if (!fuelRuns || typeof fuelRuns !== 'object') throw new Error('plantEdgeFuelRuns: no FUEL_RUNS object');
  /* idempotent, a row at a time: an instance planted already keeps its rows (GitHub's Node 20 refused a second Object.assign over
     them, "Cannot redefine property: fuel_bones", in tests/bench-cut-window.mjs (retired); lane/sig-flame, run 47617974531) */
  for (const id of Object.keys(FIXTURE_FUEL_RUNS)) if (!Object.prototype.hasOwnProperty.call(fuelRuns, id)) fuelRuns[id] = FIXTURE_FUEL_RUNS[id];
  return fuelRuns;
}

/** The plant for an edge loaded from a directory (the shipped `supabase/functions/hr-accrue` or a mutant's copy of it): its
    doors import `./catalogue.js` by the plain URL, so that is the instance planted. Returns its FUEL_RUNS. */
export async function plantEdgeDir(fnDir) {
  const cat = await import(pathToFileURL(join(fnDir, 'catalogue.js')).href);
  return plantEdgeFuelRuns(cat.FUEL_RUNS);
}
