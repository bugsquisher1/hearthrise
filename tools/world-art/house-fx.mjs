#!/usr/bin/env node
// tools/world-art/house-fx.mjs — SEVEN EFFECTS DRAWN BY RULE, EACH TOLD FROM ITS NEIGHBORS (the owner's notes, 2026-12-25; no generation).
//
//   fx_shield_blow              Shield Bash on its target: a steel shield face, then the burst in white, steel and muted gold (it was blue, and read as ice)
//   fx_cast_knight_shield_bash  the same shield, raised by the tank who bashes (it was a white disc)
//   fx_arcane_barrier           a shield that is UP: four small blue wards circling the body for as long as it holds
//   fx_hunters_mark             a bone and green sigil over the marked one. Red is kept for danger and for the target ring, so it holds none
//   fx_challenge_taunt          the tank's shout: the sound arcs of its icon beside the head, bone and steel (it was an orange-red ring on the ground, and read as danger)
//   fx_nature_heal_motes        a big heal: the gold cross of its icon rising through pale green leaves (it was a green ball and a scatter of plus signs)
//   fx_melee_slash              a plain cut in steel, a third thinner (it was ice blue, and read as frost)
//
// The shapes are the ability's own icon each time (assets/icons-bundle/pixel/abilities), so the bar and the field name one thing alike. The burst is
// the PixelLab drawing art/world-src/gen-2026-12-25-icons/fx laid by import-spell-fx-2026-12-25.mjs, its cold colors turned to metal. Hard pixels, palette colors.
//
//   node tools/world-art/house-fx.mjs [--check]     then: node tools/world-art/build.mjs --set vfx
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG } from './png.mjs';
import { packed } from './import-weapon-fx-2026-12-24.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'art', 'world', 'vfx'), SRC = join(ROOT, 'art', 'world-src', 'gen-2026-12-25-icons', 'fx', 'shield_blow-1');
const INK = Object.freeze({ k: '#17141a', d: '#4a4d54', s: '#969aa1', S: '#c4ccd2', w: '#e6dcbc', g: '#c49a5c', G: '#ffd36a', o: '#7a4f26', b: '#4fa8e8', B: '#a8e4ff', n: '#2b4a6a', m: '#7ccf4a', M: '#3d6234' });
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const dot = (img, x, y, ink) => { if (x >= 0 && y >= 0 && x < img.width && y < img.height) img.data.set([...rgb(INK[ink]), 255], (y * img.width + x) * 4); };
const stamp = (img, rows, x0, y0, swap = {}) => rows.forEach((line, y) => [...line].forEach((c, x) => { if (c !== '.') dot(img, x0 + x, y0 + y, swap[c] || c); }));

/* the shield of the ability's icon, face on: steel, light from the upper left, a gold boss */
const SHIELD = Object.freeze([
  '..kkkkkkkkkk..',
  '.kwSSSSSSSsdk.',
  'kwSSSSkkSSSsdk',
  'kSSSSkggkSssdk',
  'kSSSkgGGgkssdk',
  'kSSSkgGggkssdk',
  'kSSSSkggksssdk',
  'kSSSSSkkssssdk',
  'kSSSSSssssssdk',
  '.kSSSSsssssdk.',
  '.kSSSssssssdk.',
  '..kSSsssssdk..',
  '...kSssssdk...',
  '....kkssdk....',
  '......kk......',
]);
/** One pixel of the drawn burst turned to metal: its ice to steel lit bone white at the edges, its blue to muted gold, its deep blue to dark iron. */
function metal(r, g, b) {
  if (b < r + 10) return [r, g, b];
  const light = 0.3 * r + 0.59 * g + 0.11 * b;
  return rgb(INK[light > 170 ? (b - r > 45 ? 'w' : 'S') : light > 118 ? 'g' : light > 74 ? 's' : 'd']);
}

/** Shield Bash: the shield face arrives, the burst breaks from behind it, brass embers go out. */
function shieldBlow() {
  const burst = [0, 1, 2, 3, 4, 5].map((k) => decodePNG(readFileSync(join(SRC, k + '.png'))));
  for (const im of burst) for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3]) im.data.set(metal(im.data[i], im.data[i + 1], im.data[i + 2]), i);
  const { width: w, height: h } = burst[0], x = (w - SHIELD[0].length) >> 1, y = (h - SHIELD.length) >> 1, first = createImage(w, h);
  stamp(first, SHIELD, x, y);
  stamp(burst[0], SHIELD, x, y, { s: 'S', S: 'w' });   // the instant it lands, the steel lights up
  return [first, ...burst];
}

/** The tank who bashes: the shield comes up, a glint runs down it, it is lowered. */
function shieldRaised() {
  const at = [[4, null], [1, null], [0, 2], [0, 7], [0, 12], [2, null]];   // [how far down it is held, the row its glint is on]
  return at.map(([down, glint]) => {
    const im = createImage(15, 21);
    stamp(im, SHIELD, 0, down);
    if (glint !== null) for (const [dx, dy] of [[2, 1], [3, 1], [4, 0], [5, 0], [6, -1], [7, -1], [8, -2], [9, -2], [10, -3]]) { const y = glint + dy; if (y > 0 && y < SHIELD.length && 'sSdw'.includes((SHIELD[y] || '')[dx] || '.')) dot(im, dx, down + y, 'w'); }
    return im;
  });
}

/* one ward of the barrier: a small blue shield, lit from the upper left; the far ones are smaller and darker */
const WARD = Object.freeze(['.nnnnn.', 'nBwBbbn', 'nBBbbbn', 'nBbbbbn', '.nBbbn.', '..nbn..', '...n...']);
const FAR_WARD = Object.freeze(['nnnnn', 'nbbbn', 'nbbbn', '.nbn.', '..n..']);
/* the circle they walk: half its width and height, how many walk it, frames in its loop, half the body they pass behind */
const ORBIT = Object.freeze({ rx: 20, ry: 6, wards: 4, frames: 12, body: 10 });
/**
 * A shield that is up: small wards circling the body at the chest, near ones over it, trailing light, and far ones behind it. A whole ring round the
 * body was tried first and read as a selection box from an image editor (2026-12-25): a barrier is made of shields, never of an outline.
 */
function barrier() {
  const { rx, ry, wards, frames, body } = ORBIT, w = rx * 2 + 9, h = ry * 2 + 11, cx = w >> 1, cy = h >> 1, out = [];
  const at = (t) => [Math.round(cx + Math.cos(t) * rx), Math.round(cy + Math.sin(t) * ry), Math.sin(t) < -0.12];
  const behind = (x, far) => far && Math.abs(x - cx) < body;   // the body stands before the far side of the circle
  for (let f = 0; f < frames; f++) {
    const im = createImage(w, h), angles = Array.from({ length: wards }, (_, r) => ((r + f / frames) / wards) * 2 * Math.PI).sort((a, b) => Math.sin(a) - Math.sin(b));
    for (const t of angles) {
      for (let q = 26; q >= 9; q--) { const [x, y, far] = at(t - q * 0.035); if (!far) dot(im, x, y, q > 20 ? 'n' : q > 14 ? 'b' : 'B'); }
      const [x, y, far] = at(t), rows = far ? FAR_WARD : WARD, x0 = x - (rows[0].length >> 1), y0 = y - (rows.length >> 1);
      rows.forEach((line, j) => [...line].forEach((c, i) => { if (c !== '.' && !behind(x0 + i, far)) dot(im, x0 + i, y0 + j, c); }));
    }
    out.push(im);
  }
  return out;
}

/* Hunter's Mark: the sight of its icon in bone, a green heart. Its ticks draw in as the heart swells, so it is seen to be live and never flashes. */
const SIGHT = Object.freeze([
  ['......kkk......', '......kwk......', '....kkkwkkk....', '...kwwwwwwwk...', '..kwkk...kkwk..', '..kwk..k..kwk..', 'kkkwk.kmk.kwkkk', 'kwwwwkmmmkwwwwk', 'kkkwk.kmk.kwkkk', '..kwk..k..kwk..', '..kwkk...kkwk..', '...kwwwwwwwk...', '....kkkwkkk....', '......kwk......', '......kkk......'],
  ['...............', '......kkk......', '....kkkwkkk....', '...kwwwwwwwk...', '..kwkkkkkkkwk..', '..kwk.kmk.kwk..', '.kkwkkmmmkkwkk.', '.kwwkmmmmmkwwk.', '.kkwkkmmmkkwkk.', '..kwk.kmk.kwk..', '..kwkkkkkkkwk..', '...kwwwwwwwk...', '....kkkwkkk....', '......kkk......', '...............'],
]);
const sight = () => [0, 0, 0, 1, 1, 1].map((k) => { const im = createImage(15, 15); stamp(im, SIGHT[k], 0, 0); return im; });

/* A big shout, a big heal and a plain cut (2026-12-25, the strength ladder in docs/ART_DIRECTION.md section 14). */
const CALL = Object.freeze(['.kkk.', 'kGwGk', 'kGwGk', 'kGGGk', '.kGk.', '.kgk.', '..k..', '.kkk.', '.kGk.', '.kkk.']);
/* the shout: where the head is in the drawing, half the angle an arc opens, how far out each frame's arcs stand and their ink, nearest first */
const SHOUT = Object.freeze({ w: 63, h: 66, head: 34, open: 0.62, waves: [[[13, 'w']], [[14, 'w'], [20, 'w']], [[16, 'w'], [23, 'S']], [[19, 'S'], [26, 's']], [[23, 's'], [29, 's']], [[27, 'd']]] });
/** Challenge: arcs of sound go out from both sides of the shouting tank's head, over a gold call mark. Nothing on the ground. */
function shout() {
  const { w, h, head, open, waves } = SHOUT, cx = w >> 1;
  return waves.map((arcs, f) => {
    const im = createImage(w, h);
    for (const pass of ['k', 'ink']) for (const [r, ink] of arcs) for (let a = -open; a <= open; a += 0.02) for (const side of [-1, 1]) {
      const x = cx + side * Math.cos(a) * r, y = head + Math.sin(a) * r;
      if (pass === 'ink') { dot(im, Math.round(x), Math.round(y), ink); if (Math.abs(a) < open * 0.6) dot(im, Math.round(x - side), Math.round(y), ink); }
      else for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [-2 * side, 0]]) dot(im, Math.round(x) + dx, Math.round(y) + dy, 'k');
    }
    stamp(im, CALL, cx - 2, f === 0 ? 3 : f === 1 ? 0 : 1, f === 5 ? { w: 'g', G: 'g', g: 'o' } : {});
    return im;
  });
}

const CROSS = Object.freeze(['...kkkkk...', '...kwGgk...', '...kwGgk...', 'kkkkwGgkkkk', 'kwwwwGGGGgk', 'kGGGGwGGggk', 'kggggGggogk', 'kkkkwGgkkkk', '...kwGgk...', '...kGgok...', '...kkkkk...']);
const LEAF = Object.freeze({ l: ['...kkkk', '..kmmmk', '.kmwmMk', 'kmwmMk.', 'kmmMk..', 'kkkk...'], r: ['kkkk...', 'kmmmk..', 'kmwmMk.', '.kmwmMk', '..kMmMk', '...kkkk'], s: ['.kkk', 'kmmk', 'kmMk', 'kkk.'] });
/* the leaves of a big heal: across from the middle, the height it starts at, which leaf, the frame it lifts off */
const LIFTED = Object.freeze([[-15, 2, 'l', 0], [11, 1, 'r', 0], [-9, 0, 's', 1], [6, 3, 's', 0], [-18, 4, 's', 2], [15, 3, 'l', 1], [-12, 1, 'r', 2], [9, 0, 'l', 3], [-3, 1, 's', 2]]);
/** A big heal: a pale green ring opens at the feet, leaves and gold sparks lift off it, and the icon's gold cross rises from the chest to over the head. */
function bigHeal() {
  const w = 47, h = 58, cx = w >> 1, foot = h - 6, out = [];
  for (let f = 0; f < 9; f++) {
    const im = createImage(w, h), rx = [9, 14, 18, 20, 21, 22, 22, 0, 0][f];
    if (rx) for (let a = 0; a < 6.2832; a += 0.02) {
      if (f > 3 && Math.floor(a * 6) % (f - 2) !== 0) continue;   // the ring breaks up as it dies
      const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(foot + Math.sin(a) * rx * 0.24);
      dot(im, x, y, f < 4 ? 'm' : 'M'); if (f < 4) dot(im, x, y + 1, 'M');
    }
    for (const [dx, up, leaf, from] of LIFTED) {
      const t = f - from, rows = LEAF[leaf];
      if (t < 0 || t > 5) continue;
      stamp(im, t > 4 ? LEAF.s : rows, cx + dx - (rows[0].length >> 1) + [0, 1, 1, 0, -1, -1][t], foot - up - 3 - t * 7);
      if (t > 0 && t < 5) dot(im, cx + dx + 2, foot - up + 3 - t * 7, 'G');
    }
    if (f > 0 && f < 8) stamp(im, CROSS, cx - 5, [0, 26, 19, 13, 8, 5, 3, 2][f], f === 7 ? { w: 'g', G: 'g', g: 'o' } : {});
    out.push(im);
  }
  return out;
}

/** A plain cut: the sim's crescent with its ice turned to steel and its tail thinned, so a basic swing sits under every ability. */
function plainCut() {
  return [0, 1, 2, 3].map((k) => {
    const im = decodePNG(readFileSync(join(ROOT, 'prototypes', 'hunt-sim-assets', 'vfx', 'melee_slash', k + '.png')));
    for (let i = 0; i < im.data.length; i += 4) if (im.data[i + 3]) {
      const light = 0.3 * im.data[i] + 0.59 * im.data[i + 1] + 0.11 * im.data[i + 2];
      im.data.set(rgb(INK[light > 235 ? 'w' : light > 200 ? 'S' : light > 160 ? 's' : light > 60 ? 'd' : 'k']), i);
    }
    return im;
  });
}

const DRAWN = 'tools/world-art/house-fx.mjs';
export const HOUSE_FX = Object.freeze({
  fx_shield_blow: { frames: shieldBlow, fps: 14, loop: false, sits: 'mid', notes: 'Shield Bash lands: a steel shield face, then white, steel and muted gold. Its burst is PixelLab, art/world-src/gen-2026-12-25-icons/fx/shield_blow-1, its cold colors turned to metal.' },
  fx_cast_knight_shield_bash: { frames: shieldRaised, fps: 16, loop: false, sits: 'mid', notes: 'The tank who bashes raises the shield of the ability\'s icon.' },
  fx_arcane_barrier: { frames: barrier, fps: 8, loop: true, sits: 'mid', notes: 'A shield that is up: four small wards circling the body for as long as it holds.' },
  fx_hunters_mark: { frames: sight, fps: 6, loop: true, sits: 'foot', gap: 9, notes: "Hunter's Mark: a bone and green sigil over the marked one, clear of the health bar and the target's caret. Red is kept for danger." },
  fx_challenge_taunt: { frames: shout, fps: 9, loop: false, sits: 'foot', gap: 9, notes: "The tank's shout: arcs of sound beside the head and a gold call mark, nothing on the ground, where red means danger." },
  fx_nature_heal_motes: { frames: bigHeal, fps: 11, loop: false, sits: 'foot', notes: 'A big heal: a ring at the feet, leaves lifting, the gold cross of its icon rising.' },
  fx_melee_slash: { frames: plainCut, fps: 16, loop: false, sits: 'mid', notes: 'A plain cut in steel. Its shape is the sim\'s, prototypes/hunt-sim-assets/vfx/melee_slash.' },
});

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check'), drift = [];
  for (const [id, r] of Object.entries(HOUSE_FX)) {
    const m = packed(id, r.frames(), { ...r, drawn: DRAWN, notes: r.notes + ' Drawn by ' + DRAWN + ': hard pixels, palette colors.' }), png = join(DIR, id + '.png'), json = join(DIR, id + '.json');
    if (!check) { writeFileSync(png, m.png); writeFileSync(json, m.json); continue; }
    let same = false;
    try { same = readFileSync(json, 'utf8').replace(/\r\n/g, '\n') === m.json && Buffer.compare(readFileSync(png), m.png) === 0; } catch { same = false; }
    if (!same) drift.push(id);
  }
  if (drift.length) { console.error('house-fx: differs from a fresh drawing: ' + drift.join(', ')); process.exit(1); }
  console.log('house-fx: ' + Object.keys(HOUSE_FX).length + ' effects ' + (check ? 'match' : 'written'));
}
