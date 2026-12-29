// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron-art.js — THE TALENTS WINDOW'S PICTURES: two sheets of small marks and stonework, and the icons made from them.
//
// assets/ui/iron/talents/sheet.png (art px, drawn once from the approved picture, 2026-12-22): 28 marks (what a Talent changes) with the plate
// each stands on, the Vow's plate and corners, the seat and basin of the map in their states, the lock, the ember, the hearth, its glow and
// coals, and the two ramps the fire is painted with (so no color is named in code). emblems.png beside it: the six attributes, the Favored
// Enemies, and the weapons that stand where no ability does (approved 2026-12-23).
//   loadArt(doc)               once per page: the sheets and the ability icons (data/item-art.js ABILITY_ART); resolves when they can be drawn
//   roadIcon(doc, id)          a Road's picture, the bar's own icon of the ability it stands for
//   talentIcon(doc, id, at, i) a Talent's: that ability cut from its tile, on its mark's plate, the mark in the corner. `at` 'c1' | 'c2' | 'vow'
//   emblem(doc, id)            an attribute's or a Favored Enemy's; typeIcon(doc, weapon) a weapon type's
//   piece(g, name, x, y, k)    one piece of the sheet drawn at (x, y); ramp(name) a ramp's colors as [r, g, b]; pieceUrl(doc, name)
// AN ABILITY HAS ONE ICON everywhere: a new picture under its name changes the bar, the map and every Talent of it at once.
// ════════════════════════════════════════════════════════════════════════
import { ABILITY_ART, ABILITY_DIR } from '../../../data/item-art.js';
import { ABILITIES } from '../../../data/abilities.js';
import { ALWAYS_ON } from '../../../data/roads.js';
import { rng } from '../market/iron-art.js';
import { bytesOf, readsTrue, urlOf } from '../../../render/true-pixels.js';

const MARKS = Object.freeze(['mana', 'time', 'power', 'echo', 'guard', 'crack', 'sick', 'weak', 'chill', 'mute', 'area', 'single', 'heal', 'heart', 'skull', 'blood', 'fireland', 'iceland', 'range', 'two', 'more', 'bubble', 'rally', 'calm', 'people', 'shout', 'ring', 'clean', 'hand']);
/* HOW A ROAD LOOKS: the ability (or the weapon) in its pictures, its own mark, then the marks of its first pick, its second pick and its Vow */
const LOOK = Object.freeze({
  gatehouse: ['shelter', 'guard', 'people+heart', 'heal+bubble', 'hand'],
  vanguard: ['power_strike', 'power', 'echo+fireland', 'calm+blood', 'skull'],
  shieldwall: ['challenge', 'people', 'people+time', 'rally+heal', 'guard'],
  siege: ['warhammer', 'power', 'single+echo', 'skull+rally', 'power'],
  landslide: ['turning_cut', 'area', 'weak+area', 'people+time+ring', 'crack'],
  anvil: ['stagger', 'guard', 'heart+heal', 'heal+blood', 'guard'],
  long_shot: ['precision_shot', 'single', 'calm+skull', 'echo+single', 'range'],
  arrow_storm: ['flame_volley', 'area', 'two+range', 'mana+time+fireland', 'two'],
  pathfinder: ['hunters_mark', 'people', 'skull+shout', 'rally+hand', 'power'],
  hearthkeeper: ['greater_mend', 'heal', 'heart+mana', 'people+time+area', 'calm'],
  reckoning: ['staff', 'power', 'power+fireland', 'skull+rally', 'power'],
  withering: ['green_sickness', 'sick', 'weak+blood', 'sick+mute', 'blood'],
  wildfire: ['fireball', 'power', 'area+single', 'skull+rally', 'fireland'],
  deep_frost: ['hoarfrost', 'chill', 'weak+crack', 'power+time', 'chill'],
  still_water: ['arcane_barrier', 'mana', 'bubble+power', 'time+mana', 'echo'],
  duel: ['lunge', 'single', 'range+fireland', 'rally+time', 'single'],
  crosswind: ['cross_cut', 'area', 'area+guard', 'weak+echo+range', 'two'],
  blood_debt: ['reprisal', 'blood', 'heart+guard', 'blood+hand', 'blood'],
  bloodletting: ['rend', 'blood', 'blood+fireland', 'weak+time', 'blood'],
  thresher: ['harrow', 'area', 'area+echo', 'people+skull+two', 'power'],
  old_scars: ['red_harvest', 'guard', 'heart+guard', 'heal+blood', 'guard'],
  breach: ['siege_bolt', 'crack', 'single+crack', 'skull+time', 'power'],
  firing_line: ['skewer', 'area', 'range+fireland', 'calm+weak+crack', 'fireland'],
  long_throw: ['impale', 'single', 'single+rally', 'skull+calm', 'range'],
  pinned_down: ['pinning_throw', 'chill', 'chill+time', 'weak+area+echo', 'crack'],
  rear_guard: ['shield_brace', 'guard', 'guard+people', 'people+heal', 'people'],
  spreading_ink: ['slow_rot', 'sick', 'sick+area', 'people+time+more', 'sick'],
  broken_seals: ['unwrite', 'crack', 'crack+time', 'skull+rally', 'shout'],
  red_ledger: ['blood_ledger', 'blood', 'blood+mana', 'people+heart', 'blood'],
  harvest: ['full_circle', 'area', 'single+area', 'people+power', 'area'],
  short_chain: ['shackle', 'power', 'time+crack', 'mute+weak', 'power'],
  full_barn: ['gather_in', 'heal', 'heal+heart', 'people+guard', 'heal'],
  pinwheel: ['wide_orbit', 'area', 'area+hand', 'people+weak', 'area'],
  true_flight: ['there_and_back', 'power', 'single+fireland', 'power+time', 'single'],
  near_at_hand: ['one_for_each', 'guard', 'people+heart', 'people+guard', 'guard'],
  long_watch: ['take_cover', 'mana', 'mana+hand', 'bubble+guard', 'hand'],
});
/* emblems.png, one 32 px tile after another; `cut_`: the weapon alone, for a Talent's plate */
const EMBLEMS = Object.freeze(['crit', 'health', 'guard', 'healing', 'mana', 'provisions', 'swarm', 'brutes', 'hunters', 'warhammer', 'staff', 'cut_warhammer', 'cut_staff', 'blade', 'ember_blade', 'bow']);
const TYPE_LOOK = Object.freeze({ shield: 'blade', sword: 'ember_blade', club: 'warhammer', dual_axe: 'harrow', ranged: 'bow', crossbow: 'siege_bolt', javelin: 'impale', scythe: 'reap', restoration: 'staff', destruction: 'fireball', grimoire: 'slow_rot', spirit_blades: 'there_and_back' });

/* where each piece lies on the sheet: [x, y, w, h] */
const PIECES = Object.freeze({
  basin0: [0, 71, 9, 9], basin1: [16, 71, 9, 9], basin2: [32, 71, 9, 9], basin3: [48, 71, 9, 9], lock: [64, 71, 9, 10], ember: [80, 71, 9, 11],
  hearth: [160, 71, 72, 60], coals: [240, 71, 54, 9], glow: [240, 87, 54, 42], seat0: [320, 70, 80, 80], seat1: [400, 70, 80, 80], seat2: [480, 70, 80, 80],
});
const RAMPS = Object.freeze({ lava: [128, 71, 8], fire: [128, 73, 10] });
/* the same heat in the page's own colors, dark to bright, where the sheet can't be read (readsTrue) */
const HEAT = Object.freeze(['k-job-2', 'k-job-2', 'k-ember-1', 'k-ember-1', 'k-ember-2', 'k-ember-3', 'k-lamp-1', 'k-xp-0', 'k-xp-0', 'k-xp-0']);
const PLATE_Y = 0, MARK_Y = 56, MARK_PX = 14, VOW_COL = 29, CORNER_COL = 30;

let SHEET = null, EMBLEM = null, asked = null;
/** @type {Record<string, number[][]>} */
const COLORS = {};
const CUTS = {}, ICONS = new Map(), URLS = {};

const canvasOf = (doc, w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };
const picture = (doc, path) => new Promise((ok, no) => { const im = doc.createElement('img'); im.onload = () => ok(im); im.onerror = () => no(new Error(path)); im.src = new URL(path, doc.baseURI).href; });

/* AN ABILITY WITHOUT ITS TILE: from the frame inward, every dark or slate pixel that touches the edge is the tile's own ground, so it is let through
   and the figure stands alone on the talent's plate. */
const GROUND_IN = 3, GROUND_OUT = 28, TILE = 32;
function cutOut(doc, im) {
  const c = canvasOf(doc, TILE, TILE), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, TILE, TILE);
  if (!readsTrue(doc)) return c;   // it keeps its tile
  const d = g.getImageData(0, 0, TILE, TILE), q = d.data, seen = new Uint8Array(TILE * TILE), next = [];
  const ground = (i) => { const r = q[i], gr = q[i + 1], b = q[i + 2], hi = Math.max(r, gr, b), lo = Math.min(r, gr, b); return hi <= 62 || (hi <= 132 && b >= r + 6 && hi - lo < 52 && !(gr > b + 12)); };
  for (let k = GROUND_IN; k <= GROUND_OUT; k++) next.push([k, GROUND_IN], [k, GROUND_OUT], [GROUND_IN, k], [GROUND_OUT, k]);
  while (next.length) {
    const [x, y] = next.pop(), k = y * TILE + x;
    if (x < GROUND_IN || y < GROUND_IN || x > GROUND_OUT || y > GROUND_OUT || seen[k] || !ground(k * 4)) continue;
    seen[k] = 1;
    next.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) if (seen[y * TILE + x] || x <= GROUND_IN || y <= GROUND_IN || x >= GROUND_OUT || y >= GROUND_OUT) q[(y * TILE + x) * 4 + 3] = 0;
  g.putImageData(d, 0, 0);
  return c;
}

/** The pictures, once per page. A lost one is asked for again on the next call; until they land the window draws without them. */
export function loadArt(doc) {
  if (SHEET) return Promise.resolve();
  if (!asked) {
    asked = Promise.all([picture(doc, 'assets/ui/iron/talents/sheet.png'), picture(doc, 'assets/ui/iron/talents/emblems.png'), ...ABILITY_ART.map((id) => picture(doc, abilityIcon(id)))]).then(([sheet, emblems, ...tiles]) => {
      tiles.forEach((im, i) => { CUTS[ABILITY_ART[i]] = cutOut(doc, im); });
      EMBLEM = emblems;
      for (const id of ['warhammer', 'staff']) CUTS[id] = tileOf(doc, 'cut_' + id);
      const c = canvasOf(doc, sheet.width, sheet.height), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(sheet, 0, 0);
      const css = doc.defaultView.getComputedStyle(doc.documentElement), reads = readsTrue(doc);
      for (const [name, [x, y, n]] of Object.entries(RAMPS)) {
        if (!reads) { COLORS[name] = HEAT.slice(0, n).map((k) => bytesOf(css.getPropertyValue('--' + k))); continue; }
        const d = g.getImageData(x, y, n, 1).data; COLORS[name] = Array.from({ length: n }, (_, i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
      }
      SHEET = c;
    }).catch((e) => { asked = null; throw e; });
  }
  return asked;
}
export const artReady = () => !!SHEET;
/** An ability's own icon, the bar's. */
export const abilityIcon = (move) => ABILITY_DIR + move + '.png';
export const ramp = (name) => COLORS[name];
/** Draw one piece of the sheet, `k` times its size. */
export function piece(g, name, x, y, k = 1) { const [sx, sy, w, h] = PIECES[name]; g.drawImage(SHEET, sx, sy, w, h, x, y, w * k, h * k); }
/** One piece as a picture of its own. */
export function pieceUrl(doc, name) {
  if (!SHEET) return '';
  if (!URLS[name]) { const [, , w, h] = PIECES[name], c = canvasOf(doc, w, h); piece(c.getContext('2d'), name, 0, 0); URLS[name] = urlOf(c); }
  return URLS[name];
}

const tileOf = (doc, id) => { const c = canvasOf(doc, TILE, TILE); c.getContext('2d').drawImage(EMBLEM, EMBLEMS.indexOf(id) * TILE, 0, TILE, TILE, 0, 0, TILE, TILE); return c; };
const kept = (key, make) => { if (!ICONS.has(key)) ICONS.set(key, urlOf(make())); return ICONS.get(key); };
/** An attribute, a Favored Enemy or a weapon with no ability of its own; '' until the pictures land (every icon here). */
export const emblem = (doc, id) => (!SHEET ? '' : kept('emblem|' + id, () => tileOf(doc, id)));
/* a weapon's own picture is cut from a sheet: until that lands, or where one lost picture keeps it back, the ability its hand is known by stands there (Reckoning's
   was a broken picture, 2026-12-29) */
const STAND_IN = Object.freeze({ warhammer: 'anvil_drop', staff: 'greater_mend', blade: 'challenge', ember_blade: 'power_strike', bow: 'precision_shot' });
const pictureOf = (doc, id) => (EMBLEMS.includes(id) && emblem(doc, id)) || abilityIcon(STAND_IN[id] || id);
export const roadIcon = (doc, id) => pictureOf(doc, LOOK[id][0]);
export const typeIcon = (doc, weapon) => pictureOf(doc, TYPE_LOOK[weapon]);

/** The picture a part names (panel.js): ['road', id] | ['talent', road, 'c1' | 'c2' | 'vow', i] | ['emblem', id] | ['weapon', type] | ['ability', id] | ['item', id].
    @type {(doc: any, part: any[]) => string} */
export const iconOf = (doc, [kind, id, at, i]) => (kind === 'item' ? 'assets/icons-bundle/pixel/items/' + id + '.png' : kind === 'road' ? roadIcon(doc, id) : kind === 'ability' ? ultimateIcon(doc, id) : kind === 'talent' ? talentIcon(doc, id, at, i) : kind === 'weapon' ? typeIcon(doc, id) : emblem(doc, id));

/* an ability's own icon; an Ultimate with none of its own yet: its Road's picture with its mark, the third of the second pick in LOOK */
const RIDES = Object.freeze(Object.fromEntries(Object.entries(ALWAYS_ON).map(([road, a]) => [a.id, road]).concat(Object.values(ABILITIES).filter((a) => a.tree).map((a) => [a.id, a.tree])).filter(([id, road]) => !ABILITY_ART.includes(id) && LOOK[road][3].split('+').length > 2)));
const ultimateIcon = (doc, id) => (RIDES[id] ? talentIcon(doc, RIDES[id], 'c2', 2) : abilityIcon(id));

/** The icon of a Talent of Road `id`: the `i`th of the pick `at`, or its Vow. */
export function talentIcon(doc, id, at, i = 0) {
  const look = LOOK[id], vow = at === 'vow', mark = MARKS.indexOf(vow ? look[4] : look[at === 'c1' ? 2 : 3].split('+')[i]);
  if (!SHEET || mark < 0) return '';   // (no such mark: no picture, which tests/talents-iron.mjs TI-0 sees)
  if (!readsTrue(doc)) return EMBLEMS.includes(look[0]) ? '' : abilityIcon(look[0]);   // the ability's own icon, for the picture made of it
  return kept(id + '|' + at + i, () => {
    const c = canvasOf(doc, TILE, TILE), g = c.getContext('2d'), cut = CUTS[look[0]];
    g.drawImage(SHEET, (vow ? VOW_COL : mark) * TILE, PLATE_Y, TILE, TILE, 0, 0, TILE, TILE);
    /* one that strikes twice shows its figure twice */
    if (cut && ['echo', 'two'].includes(MARKS[mark])) { g.globalAlpha = 0.38; g.drawImage(cut, 2, -4); g.globalAlpha = 1; }
    if (cut) g.drawImage(cut, -3, -3);
    if (vow) g.drawImage(SHEET, CORNER_COL * TILE, PLATE_Y, TILE, TILE, 0, 0, TILE, TILE);
    g.drawImage(SHEET, mark * TILE, MARK_Y, MARK_PX, MARK_PX, TILE - MARK_PX, TILE - MARK_PX, MARK_PX, MARK_PX);
    return c;
  });
}

// ── THE HEARTH ──────────────────────────────────────────────────────────
const FIRE_W = 54, FIRE_H = 44;
/** The Great Hearth's fire, a small cellular flame: `step(heat)` moves it on, `draw(g)` puts the whole hearth on a 72x60 canvas. */
export function hearthFire(seed = 5) {
  const w = FIRE_W, h = FIRE_H, cells = new Float32Array(w * h), R = rng(seed);
  const step = (heat) => {
    const base = (h - 1) * w, cool = 10 / (h * (0.2 + 1.1 * heat));
    for (let x = 0; x < w; x++) { const u = Math.abs((x + 0.5) / w - 0.5) * 2; cells[base + x] = u < 0.94 ? 10 * (1 - u * u * 0.25) * (R() < 0.9 ? 1 : 0.5) : 0; }
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) {
      const from = Math.min(w - 1, Math.max(0, x + Math.floor(R() * 3) - 1)), u = Math.abs((x + 0.5) / w - 0.5) * 2;
      cells[y * w + x] = Math.max(0, cells[(y + 1) * w + from] - R() * cool * 2 * (1 + u * u * 0.9));
    }
  };
  let flame = null;
  const draw = (g) => {
    if (!SHEET) return;
    const doc = g.canvas.ownerDocument;
    if (!flame) flame = canvasOf(doc, w, h);
    const f = flame.getContext('2d'), d = f.createImageData(w, h), q = d.data, ink = COLORS.fire;
    for (let i = 0; i < cells.length; i++) { const v = Math.round(cells[i]); if (v > 0) { const c = ink[Math.min(ink.length, v) - 1]; q[i * 4] = c[0]; q[i * 4 + 1] = c[1]; q[i * 4 + 2] = c[2]; q[i * 4 + 3] = 255; } }
    f.putImageData(d, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    piece(g, 'hearth', 0, 0);
    g.globalCompositeOperation = 'lighter';
    piece(g, 'glow', 9, 14);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(flame, 9, 12);
    piece(g, 'coals', 9, 47);
  };
  for (let i = 0; i < 120; i++) step(0.7);
  return { step, draw };
}
