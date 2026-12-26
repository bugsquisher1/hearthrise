// node finish.mjs [outdir] [picks file] : the picked candidates (picks.json: item id -> candidate file), centered on 32x32, snapped to the world palette, binary alpha.
// The status effects and task signs: node finish.mjs ../../../assets/icons-bundle/pixel/signs picks-signs.json.
// Writes <outdir>/<id>.png (default ./picks), which tools/world-art/import-item-icons-2026-12-05.mjs (ITEM_PICK_IDS_D25) puts in the game. A cut has no pick:
// it follows its base (tools/world-art/cut-icons.mjs).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
import { snapTo, liftBody, rimLight } from '../../../tools/world-art/lock.mjs';
import { metalDepth, metalOf } from '../../../tools/world-art/metal-depth.mjs';
import { PALETTE, RAMPS } from '../../../tools/world-art/palette.mjs';
const out = process.argv[2] || 'picks', picks = JSON.parse(readFileSync(process.argv[3] || 'picks.json', 'utf8'));
const INTO = { shadow: 'stone', cloth: 'blood', water: 'frost' };
// drawn too dark for a bag slot: lifted this many steps along their own ramps, with a rim light inside the outline
const LIFT = { vault_leech_ring: 2, last_bearer_javelin: 1, night_carters_boots: 2, bierguard_sword: 2, brannocks_hornbow: 1, vigil_bow: 1, colliers_hood: 1, smolders_poker: 2, wolfram_hatchets: 2, sootbound_grimoire: 1, steel_scythe: 1, wolfram_platelegs: 3, wolfram_platebody: 2, wolfram_javelin: 2, wolfram_sword: 2, steel_javelin: 2, ember_platelegs: 1, ember_javelin: 2, ember_hatchets: 1, wolfram_boots: 1, fx_slow: 2, fx_curse: 1, fx_choking: 1, smelters_tongs: 2, warlords_torc: 1 };
// the bronze bracer was drawn with red shadows: they move to the bronze ramp, dark to light
const REDS = new Set(['blood', 'cloth'].flatMap((r) => RAMPS[r] || []));
function toBronze(img) {
  for (let i = 0; i < img.data.length; i += 4) {
    if (!img.data[i + 3] || !REDS.has('#' + [0, 1, 2].map((k) => img.data[i + k].toString(16).padStart(2, '0')).join(''))) continue;
    const l = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2], c = RAMPS.bronze[l < 45 ? 0 : l < 75 ? 1 : 2];
    img.data.set([1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)), i);
  }
  return img;
}
// drawn point down: turned half around, so every sword points to the upper right
const TURN = new Set(['ember_sword']);
function halfTurn(img) {
  const to = createImage(32, 32);
  for (let i = 0; i < 1024; i++) to.data.set(img.data.subarray(i * 4, i * 4 + 4), (1023 - i) * 4);
  return to;
}
// one earring was drawn: it hangs twice, side by side, as earrings do everywhere else
const PAIR = new Set(['copper_studs', 'dawn_earrings', 'dragon_gem_earrings', 'fang_studs', 'lantern_drops', 'mirewort_drops', 'rubyfire_studs', 'wolfram_earrings', 'wraithglass_drops']);
function pair(img) {
  const to = createImage(32, 32), d = img.data;
  const own = (n) => { for (let y = 0; y < 32; y++) if (d[(y * 32 + n) * 4 + 3]) return true; return false; };
  let x0 = 0, x1 = 31;
  while (!own(x0)) x0++;
  while (!own(x1)) x1--;
  const w = x1 - x0 + 1, gap = Math.min(2, 32 - 2 * w), left = Math.floor((32 - 2 * w - gap) / 2);
  for (const at of [left, left + w + gap]) for (let y = 0; y < 32; y++) for (let x = 0; x < w; x++) {
    const i = (y * 32 + x0 + x) * 4;
    if (d[i + 3]) to.data.set(d.subarray(i, i + 4), (y * 32 + at + x) * 4);
  }
  return to;
}
// drawn pulled back, the arrow across it like a crossbow's stock: the arrow and the bent string go, one straight string joins the tips
function unloose(img) {
  const put = (x, y, c) => img.data.set(c, (y * 32 + x) * 4), string = [...img.data.subarray((14 * 32 + 16) * 4, (14 * 32 + 17) * 4)];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const bent = y > 11 && x < 20 && y - x > 5, arrow = Math.abs(x + y - 30) < 3 && y - x > -3;
    if (bent || arrow) put(x, y, [0, 0, 0, 0]);
  }
  for (let x = 5; x < 20; x++) put(x, x + 7, string);
  return img;
}
// a second rock from the mithril one: its crystals burn from red to pale gold, as the Dawn gear does
const DAWN = { [RAMPS.mithril[0]]: RAMPS.blood[0], [RAMPS.mithril[1]]: RAMPS.blood[1], [RAMPS.mithril[2]]: RAMPS.torch[0], [RAMPS.mithril[3]]: RAMPS.torch[1] };
// Pit Silt is black: what fills the bowl goes dark, the bones and the wood stay
const SILT = { [RAMPS.earth[0]]: RAMPS.shadow[0], [RAMPS.earth[1]]: RAMPS.shadow[1], [RAMPS.earth[2]]: RAMPS.shadow[2], [RAMPS.earth[3]]: RAMPS.stone[0], [RAMPS.earth[4]]: RAMPS.stone[1] };
const inBowl = (x, y) => ((x - 15.5) / 11.5) ** 2 + ((y - 12) / 4.6) ** 2 < 1;
function swap(img, to, where = () => true) {
  for (let i = 0; i < 1024; i++) {
    const c = to['#' + [0, 1, 2].map((k) => img.data[i * 4 + k].toString(16).padStart(2, '0')).join('')];
    if (c && img.data[i * 4 + 3] && where(i % 32, i >> 5)) img.data.set([1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)), i * 4);
  }
  return img;
}
// the cord was drawn as black as its own outline: it turns to brown leather, and the outline goes around it again
function leatherCord(img) {
  const at = (x, y) => (y * 32 + x) * 4, hex = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)), solid = [];
  for (let y = 0; y < 10; y++) for (let x = 0; x < 32; x++) if (img.data[at(x, y) + 3]) solid.push([x, y]);
  for (const [x, y] of solid) img.data.set(hex(RAMPS.earth[(x + y) % 3 ? 3 : 4]), at(x, y));
  for (const [x, y] of solid) for (const [i, j] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (i >= 0 && i < 32 && j >= 0 && !img.data[at(i, j) + 3]) img.data.set([...hex(RAMPS.shadow[0]), 255], at(i, j));
  return img;
}
mkdirSync(out, { recursive: true });
for (const [id, file] of Object.entries(picks)) {
  const src = decodePNG(readFileSync(file)), img = createImage(32, 32);
  let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
  const on = (x, y) => src.data[(y * src.width + x) * 4 + 3] >= 128;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const dx = Math.floor((32 - (x1 - x0 + 1)) / 2) - x0, dy = Math.floor((32 - (y1 - y0 + 1)) / 2) - y0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (on(x, y)) {
    const i = (y * src.width + x) * 4, o = ((y + dy) * 32 + x + dx) * 4;
    img.data.set([src.data[i], src.data[i + 1], src.data[i + 2], 255], o);
  }
  let own = snapTo(img, PALETTE);
  if (id === 'bronze_gauntlets') own = toBronze(own);
  if (id === 'dawnstone_ore') own = swap(own, DAWN);
  if (id === 'pit_silt') own = swap(own, SILT, inBowl);
  if (LIFT[id]) own = rimLight(liftBody(own, LIFT[id], INTO), { steps: 1, into: INTO });
  if (id === 'coal_runners_bow') own = unloose(own);
  if (PAIR.has(id)) own = pair(own);
  if (id === 'hunter_necklace') own = leatherCord(own);
  if (TURN.has(id)) own = halfTurn(own);
  if (metalOf(id)) own = metalDepth(own, metalOf(id));
  writeFileSync(`${out}/${id}.png`, encodePNG(own));
}
console.log(Object.keys(picks).length, 'icons finished');
