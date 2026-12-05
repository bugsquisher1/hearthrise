// ════════════════════════════════════════════════════════════════════════
// tests/_fuel-runs.mjs — THE RETIRED FUEL RUNS, AS A TEST FIXTURE (lane/cloud-retire-flame-skill, 2026-12-05).
//
// The old Inner Flame skill and its everyday fuel runs (`fuel_<item>`, a town activity at the Great Hearth) left the game
// together (09-crafting.md 4.13 row 3, 4.17; 21-flame-temper-imbue-loot.md section 1.8 step 5): src/data/recipes.js is gone,
// hr_activities holds no `fuel_*` row (1142) and the edge's index is empty (supabase/functions/hr-accrue/catalogue.js
// FUEL_RUNS), so no client can start or be paid for one. tests/retired-flame-skill.mjs keeps it that way.
//
// THE MACHINERY STAYS INERT until its own retirement (HANDOFFS 2026-12-05, owed): src/core/artisan-sim.js, the edge's
// accrue-artisan / tick-artisan and set-activity artisan path, hr_apply's town-window path. While it is in the tree it is
// still exercised, so its tests drive it with these rows, which are the last rows the game held (ef66f82c), passed in through
// the engine's named `recipes` input. Nothing here is game data: no src/ or supabase/ file may import it.
// ════════════════════════════════════════════════════════════════════════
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

/** The run index the engine would have held, built by the engine's own indexer. */
export const FIXTURE_FUEL_RUNS = indexFuelRuns(FIXTURE_ARTISAN);
