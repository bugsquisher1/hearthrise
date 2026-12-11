// p2-picks.mjs (0 gens): lane/art-gen-1210b. Adds the p2 decal picks (read on sheet-p2-*.png) to gen-2026-12-09/picks.json.
import { readFileSync, writeFileSync } from 'node:fs';
const f = new URL('../gen-2026-12-09/picks.json', import.meta.url), p = JSON.parse(readFileSync(f, 'utf8'));
const P = (g, c) => `../gen-2026-12-10c/p2/p2-${g}/c${String(c).padStart(2, '0')}.png`;
const add = {
  muster: [['mu_grave_lantern', 0, 'stone'], ['mu_bone_scatter', 1, 'terrain'], ['mu_torn_shroud', 2, 'terrain'], ['mu_rusted_sword', 3, 'stone'], ['mu_dug_earth', 4, 'terrain']],
  slake: [['sl_eel_trap', 0, 'wood'], ['sl_sunk_oar', 1, 'wood'], ['sl_mud_prints', 7, 'terrain'], ['sl_drowned_lamp', 13, 'stone'], ['sl_rotten_rope', 4, 'terrain']],
  sewer: [['sw_rat_bones', 0, 'terrain'], ['sw_lost_coins', 1, 'stone'], ['sw_sludge_pool', 7, 'terrain'], ['sw_bent_grate', 3, 'stone'], ['sw_tosher_boot', 4, 'terrain']],
  glade: [['mg_snare_wire', 0, 'foliage'], ['mg_bear_tracks', 1, 'foliage'], ['mg_crow_feathers', 2, 'foliage'], ['mg_glow_mushrooms', 3, 'foliage'], ['mg_sluice_pan', 4, 'wood']],
  warren: [['cw_ore_spill', 0, 'stone'], ['cw_torn_bedroll', 1, 'terrain'], ['cw_candle_stubs', 2, 'stone'], ['cw_broken_cart', 3, 'wood'], ['cw_bone_dice', 4, 'terrain']],
  mill: [['mc_burst_sack', 0, 'wood'], ['mc_slime_trail', 1, 'wood'], ['mc_rat_nest', 2, 'wood'], ['mc_dropped_sieve', 3, 'wood'], ['mc_broken_lamp', 4, 'wood']],
  forest: [['mb_boar_wallow', 0, 'terrain'], ['mb_snapped_bow', 1, 'terrain'], ['mb_wolf_kill', 2, 'terrain'], ['mb_spilled_quiver', 3, 'terrain'], ['mb_fallen_nest', 4, 'terrain']],
  stead: [['wk_spilled_pail', 0, 'wood'], ['wk_dead_wasps', 1, 'terrain'], ['wk_dropped_scythe', 2, 'terrain'], ['wk_web_patch', 3, 'terrain'], ['wk_turnip_spill', 4, 'terrain']],
  tower: [['tower_fallen_bricks', 0, 'stone'], ['tower_scorch_mark', 1, 'terrain'], ['tower_dropped_rods', 2, 'wood'], ['tower_soot_sack_torn', 3, 'terrain'], ['tower_burnt_glove', 4, 'terrain']],
};
for (const [s, rows] of Object.entries(add)) for (const [id, c, m] of rows) p.sets[s][id] = { pick: P(s, c), material: m };
p.note3 = 'lane/art-gen-1210b: picks from ../gen-2026-12-10c/p2 (slot i = ids[i % 5]), read on its sheet-p2-*.png';
writeFileSync(f, JSON.stringify(p, null, 1) + '\n');
