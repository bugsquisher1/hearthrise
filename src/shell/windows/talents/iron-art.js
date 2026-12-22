// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron-art.js — THE NEW TALENTS WINDOW'S PICTURES (?ui=iron): one sheet of small marks and stonework, and the talent
// icons made from it.
//
// assets/ui/iron/talents/sheet.png (art px, drawn once from the approved picture, 2026-12-22): 28 marks (what a talent changes) with the plate
// each stands on at 32 and 24, the Vow's plate and corners, the seat and basin of the map in their states, the lock, the ember, the signpost, the
// hearth, its glow and coals, and the two ramps the fire is painted with (so no color is named in code).
//   loadArt(doc)               once per page: the sheet and the ability icons (data/item-art.js ABILITY_ART); resolves when they can be drawn
//   talentIcon(n, pick, small) a talent's icon as a data URL: its ability cut from the bar's own icon, on its mark's plate, the mark in the corner
//   piece(g, name, x, y, k)    one piece of the sheet drawn at (x, y); ramp(name) a ramp's colors as [r, g, b]; pieceUrl(doc, name)
// AN ABILITY HAS ONE ICON everywhere: a new picture under its name changes the bar, the map and every talent of it at once.
// ════════════════════════════════════════════════════════════════════════
import { ABILITY_ART, ABILITY_DIR } from '../../../data/item-art.js';
import { rng } from '../market/iron-art.js';

const MARKS = Object.freeze(['mana', 'time', 'power', 'echo', 'guard', 'crack', 'sick', 'weak', 'chill', 'mute', 'area', 'single', 'heal', 'heart', 'skull', 'blood', 'fireland', 'iceland', 'range', 'two', 'more', 'bubble', 'rally', 'calm', 'people', 'shout', 'ring', 'clean', 'hand']);
const BY_MARK = Object.freeze({
  mana: ['light_mend', 'light_mending', 'light_circle', 'lasting_ward', 'cheap_strike', 'cheap_flame', 'calm_parry', 'sure_blow', 'mana_shot',
    'calm_mark', 'thrifty_rake', 'mana_lance', 'small_fireball', 'mana_barrier', 'mend.w1', 'greater_mend.w2', 'circle_of_renewal.w1',
    'spring_tide.w1', 'green_sickness.w2', 'power_strike.w2', 'flame_strike.w2', 'parry.w1', 'turning_cut.w2', 'stagger.w1', 'rend.w2', 'gash.w1',
    'precision_shot.w2', 'hunters_mark.w1', 'raking_shot.w2', 'flame_volley.w1', 'frost_lance.w2', 'fireball.w1', 'hoarfrost.w1', 'arcane_barrier.w1',
    'skinners_draw', 'mana_strike', 'iron_rhythm', 'vow.still_mind'],
  time: ['steady_mend', 'long_hold', 'long_frost', 'steady_shelter', 'lingering_mending', 'lasting_circle', 'rising_tide', 'lingering_sickness',
    'quick_ward', 'long_parry', 'deep_cuts', 'deep_gash', 'quick_mark', 'slow_burn', 'deep_hoarfrost', 'quick_barrier', 'shelter.w1', 'spring_tide.w2',
    'green_sickness.w1', 'parry.w2', 'rend.w1', 'hunters_mark.w2', 'hoarfrost.w2'],
  power: ['heavy_strike', 'bright_flame', 'riposte', 'heavy_turn', 'heavy_stagger', 'hunters_focus', 'heavy_volley', 'deep_lance', 'heavy_fireball',
    'charged_barrier', 'power_strike.w1', 'flame_strike.w1', 'gash.w2', 'precision_shot.w1', 'raking_shot.w1', 'flame_volley.w2', 'frost_lance.w1',
    'fireball.w2', 'mana_arrows', 'second_strike', 'tempered_strikes', 'cutting_weight', 'pressing_guard', 'shield_wall', 'border.sword_club.vow',
    'vow.battle_healer', 'vow.heavy_hand', 'vow.marked_prey', 'vow.heavy_casting'],
  echo: ['echoing_challenge', 'driving_strike', 'smoldering_strike', 'double_shot', 'twice_raked', 'echoing_volley', 'splintering_lance',
    'reforming_barrier', 'vow.pressing_attack', 'vow.barrier_mage'],
  guard: ['hard_challenge', 'stone_wall', 'front_circle', 'tank_ward', 'guard_strike', 'answering', 'guarded_turn', 'stalking_mark', 'warding_barrier',
    'challenge.w2', 'frozen_guard', 'covering_strike', 'border.sword_shield.vow', 'vow.duelists_guard', 'vow.braced'],
  crack: ['breaking_strike', 'brittle_frost', 'stagger.w2', 'border.club_dual_axe.vow', 'vow.crushing_blows'],
  sick: ['searing_strike', 'laid_open', 'jagged_rend', 'searing_volley', 'sick_fire'],
  weak: ['ebb_tide', 'weakening_sickness', 'cowing_flame', 'disarming_parry', 'shaken', 'crippling_cuts', 'crippling_gash', 'wounding_rake',
    'sapping_lance', 'numbing_frost', 'hexed_arrows', 'cold_shoulder', 'border.destruction_shield.vow', 'vow.parrying_stance'],
  chill: ['long_stagger', 'pinning_shot', 'crippling_rake', 'chilling_lance', 'hard_freeze', 'frost_slam.w1', 'hamstring', 'frost_arrows',
    'rime_plate', 'border.ranged_destruction.vow', 'vow.cold_iron', 'vow.quake', 'vow.cold_focus'],
  mute: ['slowing_frost', 'hushing_blow'],
  area: ['wide_slam', 'wide_sickness', 'wide_volley', 'wide_fireball', 'wide_hoarfrost', 'vow.fire_focus'],
  single: ['pinning_frost', 'tight_circle', 'single_dose', 'close_turn', 'aimed_shot', 'pinning_rake', 'focused_volley', 'focused_fireball',
    'vow.single_combat', 'vow.point_blank'],
  heal: ['deep_mend', 'mended', 'bright_shelter', 'deep_tide', 'draining_sickness', 'mending_ward', 'mending_turn', 'mend.w2', 'circle_of_renewal.w2',
    'healing_shelter', 'guarded_mend', 'mending_strike', 'cold_mercy', 'still_water', 'border.restoration_sword.vow'],
  heart: ['second_wind', 'ready_shelter', 'deep_mending', 'rallying_circle', 'turning_tide', 'bloodletting', 'feeding_gash', 'rend.w4',
    'border.shield_restoration.vow', 'vow.last_stand', 'vow.lifeline'],
  skull: ['reaping_turn', 'carrying_gash', 'piercing_shot', 'ready_mark', 'through_lance', 'vow.frenzy', 'vow.clean_cuts'],
  blood: ['deep_wounds', 'red_gash', 'barbed_shot', 'bleeding_rake', 'wide_wounds', 'crushing_cuts', 'heavy_bleed', 'barbed_arrows',
    'border.dual_axe_ranged.vow', 'rend.w3', 'vow.open_wounds', 'vow.bleed_out'],
  fireland: ['burning_volley', 'scorching_fireball'],
  iceland: ['cold_ground', 'frozen_field'],
  range: ['reaching_mending', 'wide_turn', 'wide_gash', 'challenge.w1', 'frost_slam.w2', 'greater_mend.w1', 'vow.long_range'],
  two: ['deep_shelter', 'split_mending', 'twin_ward', 'vow.hail_of_arrows'],
  more: ['turning_cut.w1'],
  bubble: ['long_shelter', 'high_tide', 'deep_ward', 'thick_barrier', 'shelter.w2', 'protective_ward.w1', 'protective_ward.w2', 'arcane_barrier.w2',
    'taunting_guard'],
  rally: ['quick_slam', 'fast_sickness', 'rallying_strike', 'quick_parry', 'quick_rend', 'sharp_mark'],
  calm: ['thrifty_mending', 'mana_circle', 'mana_flame', 'vow.watchful_healing'],
  people: ['shared_mend', 'guarding_challenge', 'border.destruction_restoration.vow', 'vow.bodyguard'],
  ring: ['bright_mend'],
  clean: ['clearing_tide'],
  hand: ['drawing_challenge', 'vow.hold_fast'],
});
const VOW_ABILITY = Object.freeze({ single_combat: 'power_strike', duelists_guard: 'parry', pressing_attack: 'flame_strike',
  parrying_stance: 'parry', hold_fast: 'challenge', bodyguard: 'shelter', cold_iron: 'frost_slam', last_stand: 'challenge',
  watchful_healing: 'greater_mend', still_mind: 'spring_tide', battle_healer: 'green_sickness', lifeline: 'mend', crushing_blows: 'stagger',
  quake: 'turning_cut', braced: 'stagger', heavy_hand: 'turning_cut', open_wounds: 'gash', frenzy: 'rend', bleed_out: 'rend', clean_cuts: 'gash',
  long_range: 'precision_shot', point_blank: 'precision_shot', marked_prey: 'hunters_mark', hail_of_arrows: 'flame_volley',
  cold_focus: 'frost_lance', fire_focus: 'fireball', barrier_mage: 'arcane_barrier', heavy_casting: 'hoarfrost' });
const MARK_OF = Object.freeze(Object.fromEntries(Object.entries(BY_MARK).flatMap(([mark, ids]) => ids.map((id) => [id, MARKS.indexOf(mark)]))));
/** Has talent `id` (an option, a passive or a Vow) its own mark: tests/talents-iron.mjs asks it of every one. */
export const hasMark = (id) => Object.prototype.hasOwnProperty.call(MARK_OF, id);

/* where each piece lies on the sheet: [x, y, w, h] */
const PIECES = Object.freeze({
  basin0: [0, 71, 9, 9], basin1: [16, 71, 9, 9], basin2: [32, 71, 9, 9], basin3: [48, 71, 9, 9], lock: [64, 71, 9, 10], ember: [80, 71, 9, 11], sign: [96, 71, 16, 16],
  hearth: [160, 71, 72, 60], coals: [240, 71, 54, 9], glow: [240, 87, 54, 42], seat0: [320, 70, 80, 80], seat1: [400, 70, 80, 80], seat2: [480, 70, 80, 80],
});
const RAMPS = Object.freeze({ lava: [128, 71, 8], fire: [128, 73, 10] });
const PLATE_Y = 0, SMALL_Y = 32, MARK_Y = 56, MARK_PX = 14, VOW_COL = 29, CORNER_COL = 30;

let SHEET = null, asked = null;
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
    asked = Promise.all([picture(doc, 'assets/ui/iron/talents/sheet.png'), ...ABILITY_ART.map((id) => picture(doc, abilityIcon(id)))]).then(([sheet, ...tiles]) => {
      tiles.forEach((im, i) => { CUTS[ABILITY_ART[i]] = cutOut(doc, im); });
      const c = canvasOf(doc, sheet.width, sheet.height), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(sheet, 0, 0);
      for (const [name, [x, y, n]] of Object.entries(RAMPS)) { const d = g.getImageData(x, y, n, 1).data; COLORS[name] = Array.from({ length: n }, (_, i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); }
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
  if (!URLS[name]) { const [, , w, h] = PIECES[name], c = canvasOf(doc, w, h); piece(c.getContext('2d'), name, 0, 0); URLS[name] = c.toDataURL(); }
  return URLS[name];
}

/* the ability a talent changes: its road's, else the one its own rule names */
function abilityOf(n, o) {
  if (n.move) return n.move;
  if (n.kind === 'vow' && Object.prototype.hasOwnProperty.call(VOW_ABILITY, n.id.slice(4))) return VOW_ABILITY[n.id.slice(4)];
  for (const e of ((o || n).effects || [])) for (const m of [e.move, e.of, String(e.when || '').split(':')[1]]) if (m && ABILITY_ART.includes(m)) return m;
  return n.countries ? FIRST_OF[n.countries[1]] || null : null;
}
const FIRST_OF = Object.freeze({ shield: 'challenge', restoration: 'greater_mend', sword: 'power_strike', club: 'turning_cut', dual_axe: 'rend', ranged: 'precision_shot', destruction: 'frost_lance' });

/** The icon of talent `n` (with option row `o` of a choice), 32 art px or 24 when `small`; '' until the pictures land. */
export function talentIcon(doc, n, o = null, small = false) {
  if (n.kind === 'border' || n.kind === 'crossing') return o ? abilityIcon(abilityOf(n, o)) : pieceUrl(doc, 'sign');
  if (!SHEET) return '';
  const id = o ? o.id : n.id, key = id + (small ? '|s' : '');
  if (ICONS.has(key)) return ICONS.get(key);
  const px = small ? 24 : TILE, y = small ? SMALL_Y : PLATE_Y, c = canvasOf(doc, px, px), g = c.getContext('2d'), mark = hasMark(id) ? MARK_OF[id] : MARKS.indexOf('power');
  g.drawImage(SHEET, (n.kind === 'vow' ? VOW_COL : mark) * TILE, y, px, px, 0, 0, px, px);
  const cut = CUTS[abilityOf(n, o)], at = small ? -6 : -3;
  /* a talent that casts or hits twice shows its figure twice */
  if (cut && [MARKS[3], MARKS[19]].includes(MARKS[mark])) { g.globalAlpha = 0.38; g.drawImage(cut, at + 5, at - 1); g.globalAlpha = 1; }
  if (cut) g.drawImage(cut, at, at);
  if (n.kind === 'vow') g.drawImage(SHEET, CORNER_COL * TILE, y, px, px, 0, 0, px, px);
  g.drawImage(SHEET, mark * TILE, MARK_Y, MARK_PX, MARK_PX, px - MARK_PX, px - MARK_PX, MARK_PX, MARK_PX);
  const url = c.toDataURL();
  ICONS.set(key, url);
  return url;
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
