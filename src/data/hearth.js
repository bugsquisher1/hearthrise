// ════════════════════════════════════════════════════════════════════════
// src/data/hearth.js — THE GREAT HEARTH: WHAT A NAMED FUEL DOES TO ITS FIRE.
// (Tyler 2026-10-25: "feed the Hearth"; the company flame since 2026-12-05.)
//
// THE GREAT HEARTH IS WHERE A COMPANY'S FLAME BURNS (docs/design/redesign/02-architecture.md 2b, 21-flame-temper-imbue-loot.md
// section 1; the flame's levers and its Remains are src/data/inner-flame.js). Remains go on the fire by the stoke rule while
// heroes hunt and by the Hearth panel's Burn (hr_flame_burn), never by a hero standing at it. The old hero skill "Inner Flame"
// and the everyday fuel runs that trained it (`fuel_<item>`, a town activity at the Hearth) left together (lane/cloud-retire-
// flame-skill, 2026-12-05; 09-crafting.md 4.13 row 3 and 4.17 "the bridge"; 21 section 1.8 step 5): no bench run is left.
//
//   NAMED_FUELS   one super-rare fuel per ground or boss. It always burns ALONE, by ONE call, hr_hearth_burn: it colours the
//                 Hearth's fire for everyone in Havora for `secs` (a second named fuel queues behind it) and, while the company
//                 flame is lit, bursts that company's flame (21 section 1.2, 1153-retire-old-flame-regen.sql). Rows are mirrored
//                 into the server catalogue hr_hearth_named by tools/gen-hearth-catalogue.mjs (--check is the twin guard).
//   FAMILY_FUELS  a creature with NO skeleton drops its family's remains in its bones row instead (Tyler 10-25): Lamp Jelly
//                 (slimes), Dry Husk (insects and spiders), Pithwood (walking plants). A drop-table rule (tests/hunt-core/
//                 drop-tables.mjs four-slots), not a fuel: no scale ground drops one, so none is the company flame's Remains.
//
// NAMES (DESIGN_STANDARDS §2): each named fuel is a thing from its creature or
// its ground, never a mood word: the wax comb from the hive's heart, the knot the
// Rat King's tails are tied in, the resin knot of the Dire Gray's den pine, the
// copper scale off Chief Coppercap's stolen pots, the glowing moss off a Walking
// Vine. Copy rule (the board): the flame is luck and warmth, never fire damage;
// it never sits beside Flame Strike / Flame Volley in a list.
//
// RATES live on the monsters' drop rows (src/data/monsters.js, the Rare band:
// src/data/loot-bands.js) and are PROVISIONAL with every loot number (Tyler
// 2026-10-23): the balance-sim lane measures them.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

/* THE FAMILY REMAINS: a boneless creature's bones row (Tyler 10-25): slimes, insects and spiders, walking plants. Each is its dropper's
   BONES ROW, not its own product (tests/hunt-core/drop-tables.mjs four-slots reads this list). A new family is one id here plus its item. */
export const FAMILY_FUELS = Object.freeze(['lamp_jelly', 'dry_husk', 'pithwood']);

/* ── THE NAMED FUELS (the sample of five, one per live ground; Tyler 10-25: "awesome") ─────────────────
   { flame (a FLAMES key), secs (how long the square burns its colour), chunk (the world sprite thrown) }. Any hero who holds one may
   burn it: no Level is asked and no XP is paid (the old skill's gate and burst left with it, 1153 and the retirement). Where each
   drops: src/data/monsters.js. */
const named = (flame, secs, chunk) => Object.freeze({ flame, secs, chunk });
export const NAMED_FUELS = Object.freeze({
  queens_comb: named('honey', 60, 'fuel_queens_comb'),            // Hive Wasp, Mill Cellar
  den_knot: named('amber', 60, 'fuel_den_knot'),                  // Dire Gray, Meadowbrook Thicket
  rat_kings_knot: named('marsh', 60, 'fuel_rat_kings_knot'),      // the Rat King, The Sewer
  mosslight_clump: named('mosslight', 90, 'fuel_mosslight_clump'), // Walking Vine, Mosslight Glade
  verdigris_cake: named('verdigris', 90, 'fuel_verdigris_cake'), // Chief Coppercap, Coppercap Warrens
});

/* ── THE SHARED FLAME'S LIMITS (server-enforced: the catalogue's hr_hearth_rule row) ──────────────────
   perDay   named fuels one hero may burn a UTC day (they are super-rare: a clamp, not a pace)
   queueS   how far ahead the square's colours may be booked; past it the burn is refused, with the wait */
export const HEARTH_RULE = Object.freeze({ perDay: 20, queueS: 600 });

/* ── THE FLAMES (display: the Great Hearth's fire, its flare and its sparks in a named fuel's colour). The
   everyday fire is `fire` (hearth_fire / hearth_flare / hearth_burn_sparks, atlas-hearth); each colour is the
   same art with its flame pixels re-poured onto the colour's palette ramp (tools/world-art/hearth-flames.mjs). */
const flame = (fire, flare, sparks, words) => Object.freeze({ fire, flare, sparks, words });
export const FLAMES = Object.freeze({
  fire: flame('hearth_fire', 'hearth_flare', 'hearth_burn_sparks', 'burns'),
  honey: flame('hearth_fire_honey', 'hearth_flare_honey', 'hearth_burn_sparks_honey', 'burns honey-gold'),
  amber: flame('hearth_fire_amber', 'hearth_flare_amber', 'hearth_burn_sparks_amber', 'burns deep amber'),
  marsh: flame('hearth_fire_marsh', 'hearth_flare_marsh', 'hearth_burn_sparks_marsh', 'burns marsh-gas blue'),
  mosslight: flame('hearth_fire_mosslight', 'hearth_flare_mosslight', 'hearth_burn_sparks_mosslight', 'glows mosslight blue-green'),
  verdigris: flame('hearth_fire_verdigris', 'hearth_flare_verdigris', 'hearth_burn_sparks_verdigris', 'burns copper green'),
});

/* ── THE BURN, ON SCREEN (display only; no output waits on it). A named fuel is thrown once, on the hero's arrival at the fire:
   the throw flies `throwMs` on an arc `arcTiles` high, then the flare plays. */
export const BURN_SHOW = Object.freeze({ throwMs: 300, arcTiles: 1.5 });
