// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/brush.js — WHAT THE TOWN WINDOWS PAINT WITH (?ui=iron: Farm, House, Havora, the Great Hearth).
//
// The props are the World's own, cut once a page from the sheets the town already loads (assets/world/atlas-*.png), and the few it doesn't
// from assets/ui/iron/town/props.png (tools/make-town-props.mjs). A prop that didn't load draws nothing. The rest are brushes: a canvas at
// one art pixel to two screen pixels, a light, a prop stood by its own feet. Display only; nothing here knows a number of the game's.
// ════════════════════════════════════════════════════════════════════════
import { loadAtlasPages } from '../../../world/atlas.js';
import { heldImage } from '../../../render/images.js';
import { TOWN_PROPS } from '../../../data/world/town-props.js';
import { readsTrue } from '../../../render/true-pixels.js';

/* key: [sheet, sprite]; every frame of its one clip side by side on IMG[key] */
const crops = ['turnip', 'carrot', 'wheat', 'potato', 'tomato', 'pumpkin', 'goldenroot', 'emberfruit', 'moonbloom'];
const SPRITES = {
  alder: ['common', 'alder'], barrow: ['common', 'tc_firewood_cart'], board: ['common', 'noticeboard'], broom: ['common', 'tc_soot_broom'], bushA: ['common', 'bush'],
  counterScale: ['common', 'tc_grain_scale'], crates: ['common', 'tc_crate_stack_market'], depot: ['common', 'square_depot'], fencew: ['common', 'fence'],
  flowerb: ['common', 'flower_box'], hedge: ['common', 'hedge'], lamp: ['common', 'lamppost'], oak: ['common', 'oak'], pile: ['common', 'woodpile'], pine: ['common', 'pine'],
  pots: ['common', 'tc_pottery_stack'], rocks: ['common', 'rocks'], stall: ['common', 'square_market_stall'], store: ['common', 'square_general_store'], tubs: ['common', 'tc_flower_tubs'],
  fw_gold: ['common', 'fx_round_gold'], fw_cinder: ['common', 'fx_round_cinder'], fw_frost: ['common', 'fx_round_frost'], fw_rise: ['common', 'fx_round_rise'],
  apples: ['cottage', 'apple_crate'], basket: ['cottage', 'basket'], bed: ['cottage', 'bed'], candle: ['cottage', 'candelabra'], chest: ['cottage', 'chest'], counterK: ['cottage', 'counter'],
  desk: ['cottage', 'desk'], dummy: ['cottage', 'dummy'], hearth: ['cottage', 'hearth'], planter: ['cottage', 'barrel_planter'], rack: ['cottage', 'weapon_rack'], sacktall: ['cottage', 'sack_tall'],
  table: ['cottage', 'table'], turnips: ['cottage', 'turnip_crate'], wardrobe: ['cottage', 'wardrobe'], workt: ['cottage', 'workbench'],
  barrel: ['homes', 'hm_rain_barrel'], brazier: ['homes', 'hm_stone_brazier'], coop: ['homes', 'hm_chicken_coop'], fence2: ['homes', 'hm_picket_fence'], fountain: ['homes', 'hm_stone_fountain'],
  gate: ['homes', 'hm_yard_gate'], glamp: ['homes', 'hm_garden_lantern'], pole: ['homes', 'hm_banner_pole'], scare: ['homes', 'hm_scarecrow_garden'], shed: ['homes', 'hm_woodshed'],
  topiary: ['homes', 'hm_topiary'], urn: ['homes', 'hm_garden_urn'], wagon: ['homes', 'hm_hay_wagon'], well: ['homes', 'hm_stone_well'],
  bread: ['mill', 'bread_loaf'], hay: ['mill', 'hay_bale'], herbs: ['mill', 'herbs_hanging'], jug: ['mill', 'jug'], ladder: ['mill', 'ladder'], sackpile: ['mill', 'sack_pile'],
  crane: ['havora', 'havora_hand_crane'], oven: ['havora', 'havora_bread_oven'], plaque: ['havora', 'havora_weighhouse_plaque'], rope: ['havora', 'havora_rope_coil'],
  wh_staked: ['havora', 'havora_weighhouse_staked'], wh_footings: ['havora', 'havora_weighhouse_footings'], wh_framed: ['havora', 'havora_weighhouse_framed'],
  wh_walled: ['havora', 'havora_weighhouse_walled'], wh_finished: ['havora', 'havora_weighhouse_finished'],
  greath: ['hearth', 'great_hearth'], ghstair: ['hearth', 'hearth_stair'], hf_grate: ['hearth', 'hearth_fire_grate'], ghspark: ['hearth', 'hearth_burn_sparks'], hf_base: ['hearth', 'hearth_fire'], hf_cinnabar: ['hearth', 'hearth_fire_cinnabar'], hf_quicklime: ['hearth', 'hearth_fire_quicklime'], hf_borax: ['hearth', 'hearth_fire_borax'],
  hl_cinnabar: ['hearth', 'hearth_flare_cinnabar'], hl_quicklime: ['hearth', 'hearth_flare_quicklime'], hl_borax: ['hearth', 'hearth_flare_borax'],
  vigilfire: ['morrow', 'mh_vigil_brazier'], watchfire: ['morrow', 'ox_watch_brazier'], bedrolls: ['morrow', 'mh_vigil_bedrolls'], shrine: ['morrow', 'ox_wayside_shrine'], vigilwood: ['morrow', 'mh_vigil_wood'],
  harrycart: ['morrow', 'mh_harrys_cart'], orepile: ['morrow', 'ox_ore_basket_pile'], kegs: ['morrow', 'mh_kegs'], milestone: ['morrow', 'ox_mile_stone'],
  smoke: ['townlife', 'chimney_smoke'], arrowst: ['yard', 'ty_arrow_stand'], butt: ['yard', 'ty_archery_butt'], srack: ['yard', 'ty_sword_rack'],
};
for (const c of ['amber', 'honey', 'marsh', 'mosslight', 'verdigris']) { SPRITES['hf_' + c] = ['hearth', 'hearth_fire_' + c]; SPRITES['hl_' + c] = ['hearth', 'hearth_flare_' + c]; }
for (const c of crops) for (let i = 0; i < 4; i++) SPRITES['c_' + c + '_' + i] = ['yard', 'crop_' + c + '_' + i];
/** The sheets each window draws from ('props': the drawings made for these windows). `camp`: the road to Morrow (./camp.js). */
export const SHEETS = Object.freeze({
  farm: Object.freeze(['common', 'homes', 'yard', 'props']),
  house: Object.freeze(['common', 'cottage', 'homes', 'mill', 'havora', 'townlife', 'yard', 'props']),
  havora: Object.freeze(['common', 'cottage', 'hearth', 'havora', 'townsfolk', 'heroes', 'props']),
  hearth: Object.freeze(['common', 'hearth', 'pup', 'props']),   // the setts and the buildings behind it too: opened in a hunt, the fire stood over bare black
  camp: Object.freeze(['common', 'morrow', 'factionwear', 'props']),
});

/** Every prop that has loaded, a canvas each: its frames side by side. */
export const IMG = /** @type {Record<string, any>} */ ({});
/** The sheets that have loaded: set name -> { manifest, images: one a page }, for the townsfolk (./strip.js). */
export const LOADED = new Map();
const ASKED = new Map();   // sheet -> its one promise
let DOC = null;

export const el = (tag) => DOC.createElement(tag);
/** The page the brushes draw for: set before anything small is drawn outside a scene (loadArt sets it for the scenes). */
export const drawFor = (doc) => { DOC = doc; };
/* the release's stamp is this module's own ?v= (tools/lib/version-stamp.mjs) */
const version = () => new URL(import.meta.url).searchParams.get('v') || '';

function cut(image, frames, w, h) {
  const c = el('canvas');
  c.width = w * frames.length; c.height = h;
  const x = c.getContext('2d');
  if (x) frames.forEach(([sx, sy], i) => x.drawImage(image, sx, sy, w, h, i * w, 0, w, h));
  return c;
}
function ask(set) {
  if (!ASKED.has(set)) {
    const p = set === 'props'
      ? heldImage(DOC, 'assets/ui/iron/town/props.png?v=' + version()).then((image) => { for (const [k, [x, y, w, h]] of Object.entries(TOWN_PROPS)) IMG[k] = cut(image, [[x, y]], w, h); })
      : loadAtlasPages({ doc: DOC, version: version() }, set).then((art) => {
        LOADED.set(set, art);
        for (const [k, [s, name]] of Object.entries(SPRITES)) {
          const row = s === set ? art.manifest.sprites[name] : null;
          if (row) IMG[k] = cut(art.images[(row.page || 1) - 1], Object.values(Object.values(row.anims)[0].dirs)[0], row.frame[0], row.frame[1]);
        }
      });
    ASKED.set(set, p.catch(() => { ASKED.delete(set); }));   // a sheet that failed is asked for again next time; the rest draw
  }
  return ASKED.get(set);
}
/** Ask for a window's sheets; resolves when each has come or failed. A document with no address (a test's) loads nothing. */
export function loadArt(doc, win) {
  DOC = doc;
  if (!doc || !doc.baseURI || !/^http/.test(doc.baseURI)) return Promise.resolve();
  return Promise.all(SHEETS[win].map(ask)).then(() => {});
}

/** The same numbers every time for one seed, so a scene never shimmers between two paints. */
export function rn(seed) { let r = seed; return () => { r = (r * 16807) % 2147483647; return r / 2147483647; }; }
const rects = (x) => (X, Y, W, H, col) => { x.fillStyle = col; x.fillRect(X, Y, W, H); };

/** A canvas `w` by `h` art px at two screen px each, painted once: fn(rect, context). */
export function pxCanvas(w, h, fn) {
  const c = el('canvas');
  c.className = 'ti-px';
  c.width = w; c.height = h;
  c.style.width = w * 2 + 'px'; c.style.height = h * 2 + 'px';
  const x = c.getContext('2d');
  if (x) { x.imageSmoothingEnabled = false; fn(rects(x), x); }
  return c;
}
/** A light at X, Y reaching R, `a` strong, in the colour `c` ("r,g,b"). */
export function lit(x, X, Y, R, a, c) {
  const g = x.createRadialGradient(X, Y, 1, X, Y, R);
  g.addColorStop(0, 'rgba(' + (c || '255,176,84') + ',' + a + ')');
  g.addColorStop(1, 'rgba(' + (c || '255,150,60') + ',0)');
  x.fillStyle = g;
  x.fillRect(X - R, Y - R, 2 * R, 2 * R);
}
/** Paint on a loose sheet, then put a dark line round everything that was painted. */
export function figure(W, H, fn) {
  const c = el('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  if (!x) return c;
  fn(rects(x), x);
  if (!readsTrue(c.ownerDocument)) return c;   // no dark outline
  const d = x.getImageData(0, 0, W, H), a = d.data, o = new Uint8ClampedArray(a);
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) {
    const i = (y * W + X) * 4;
    if (a[i + 3] > 0) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => { const p = X + u, q = y + v; return p >= 0 && q >= 0 && p < W && q < H && a[(q * W + p) * 4 + 3] > 200; })) o.set([10, 8, 8, 255], i);
  }
  d.data.set(o);
  x.putImageData(d, 0, 0);
  return c;
}
const TRIMMED = new Map();
/** Prop `k` with its empty margin cut away (`fw`: its first frame only), so it stands by its own feet; null before it has loaded. */
export function trim(k, fw) {
  if (TRIMMED.has(k)) return TRIMMED.get(k);
  const im = IMG[k];
  if (!im || !im.width) return null;
  const W = fw || im.width, H = im.height, c = el('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (!x) return null;
  x.drawImage(im, 0, 0, W, H, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data;
  let left = W, right = 0, top = H, foot = 0;
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) if (d[(y * W + X) * 4 + 3] > 30) { left = Math.min(left, X); right = Math.max(right, X); top = Math.min(top, y); foot = Math.max(foot, y); }
  const o = cut(c, [[left, top]], Math.max(1, right - left + 1), Math.max(1, foot - top + 1));
  TRIMMED.set(k, o);
  return o;
}
/** Stand prop `k` with its left edge at X and its feet at Y; o.shade: a shadow under it. Its width, 0 when it hasn't loaded. */
export function std(x, k, X, Y, o) {
  const im = trim(k);
  if (!im) return 0;
  if (o && o.shade) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect((X + 2) | 0, (Y - 2) | 0, im.width - 4, 3); }
  x.drawImage(im, X | 0, (Y - im.height) | 0);
  return im.width;
}
