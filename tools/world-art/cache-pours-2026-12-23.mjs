// ════════════════════════════════════════════════════════════════════════
// tools/world-art/cache-pours-2026-12-23.mjs — THE CACHE ICONS OF THE GROUNDS THAT WAIT TO OPEN: each a shipped cache given new colours, its pixels
// never moved, scaled or redrawn. The ground's opening adds the cache's row (src/data/ground-caches.js) and runs this: only a ground with a row
// gets its icon written, since an icon no item uses is red (tests/pixel-icons.mjs).
//
//   node tools/world-art/cache-pours-2026-12-23.mjs [--check]      then tests/pixel-icons.mjs
// mutant-anchors: none — an import tool; tests/pixel-icons.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { R, INK, lum, hueSat, at, repours, runRepour } from './repour.mjs';
import { cacheGroundOf } from '../../src/data/ground-caches.js';
import { isMain } from '../../tests/_is-main.mjs';

const ramp = (cs, lo = 0.05, span = 0.6) => (c) => { const l = lum(c); return l < lo ? INK : at(cs, (l - lo) / span); };
/* a chest: its boards in one ramp, its iron bands left grey or given another */
const chest = (boards, bands = R.stone.slice(1)) => (c) => { const [h, s] = hueSat(c), l = lum(c);
  return l < 0.05 ? INK : s > 0.62 && l > 0.42 ? R.gold[0] : s > 0.3 && h < 0.16 ? at(boards, (l - 0.05) / 0.4) : at(bands, (l - 0.05) / 0.6); };
const GREENFIRE = Object.freeze([R.leaf[3], R.leaf[4], R.venom[0], R.venom[0], R.mithril[3]]);

const ICONS = Object.freeze({
  cache_quickthorn_maze: ['cache_sallow_moss', (c) => { const l = lum(c); return l < 0.05 ? INK : at([R.earth[1], R.earth[2], R.earth[3], R.bronze[3], R.torch[1]], (l - 0.05) / 0.42); }],
  cache_greenfire_smelter: ['cache_bellstone_cut', (c) => { const [h, s] = hueSat(c), l = lum(c);
    return l < 0.05 ? INK : s > 0.5 && h > 0.09 && l > 0.42 ? at(GREENFIRE, (l - 0.42) / 0.5) : l > 0.62 ? R.mithril[3] : s > 0.6 && (h > 0.95 || h < 0.03) ? R.bronze[3] : at([R.shadow[1], R.stone[0], R.stone[1], R.stone[2]], (l - 0.05) / 0.45); }],
  cache_hobbs_fell: ['cache_hasks_ford', chest([R.earth[1], R.leaf[1], R.moss[0], R.moss[1]])],
  cache_the_saltings: ['cache_lime_kilns', (c, x, y) => { const [, sat] = hueSat(c), l = lum(c); return y < 11 && sat < 0.25 && l > 0.12 ? at([R.stone[4], R.bone[0], R.bone[1], R.bone[1]], (l - 0.12) / 0.4) : c; }],
  cache_carters_rest: ['cache_wickstead', (c) => { const [, s] = hueSat(c), l = lum(c); return l > 0.62 ? at([R.earth[6], R.gold[0]], (l - 0.62) / 0.3) : c; }],
  cache_ox_road: ['cache_hasks_ford', chest([R.shadow[2], R.blood[0], R.blood[0], R.blood[1]], R.bronze)],
  cache_wyvern_roost: ['cache_charwood', ramp([R.shadow[1], R.water[0], R.water[1], R.steel[0], R.steel[1], R.steel[2]], 0.05, 0.55)],
  cache_catacomb_flooded_wing: ['cache_krells_hold', (c) => { const [h, s] = hueSat(c), l = lum(c); return l < 0.05 ? INK : s > 0.4 && h > 0.45 ? at([R.mithril[0], R.mithril[0], R.mithril[1], R.mithril[2]], (l - 0.05) / 0.5) : c; }],
  cache_catacomb_bone_wing: ['cache_gallowgate', ramp([R.shadow[2], R.stone[1], R.stone[3], R.bone[0], R.bone[1]], 0.05, 0.45)],
});

/** Every file this writes: path -> bytes. */
export const outputs = () => repours({ set: '', ground: '', tool: '', bodies: {}, 
  icons: Object.fromEntries(Object.entries(ICONS).filter(([id]) => cacheGroundOf(id))) });

if (isMain(import.meta.url)) process.exit(runRepour('cache-pours', outputs()));
