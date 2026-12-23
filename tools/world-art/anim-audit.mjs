#!/usr/bin/env node
// ci-step: client-guards | Anim audit - every hero and monster clip keeps its feet, facings, frames and weapon
// ci-run: node tools/world-art/anim-audit.mjs --check
// ci-run: node tools/mutant-gate.mjs node tools/world-art/anim-audit.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/anim-audit.mjs — EVERY CLIP THE HUNT PLAYS, MEASURED (lane/anim-audit 2026-12-07).
//
// Tyler kept catching animation glitches on live by eye (an archer firing from the chest facing N/S, hatchets flung wide
// facing north, knees bouncing at idle). Eyes, his or a model's, are a poor first filter for pixel motion, so this walks the
// SHIPPED atlases (every character sprite with clips: heroes, outfits, monsters, folk) and measures each clip in each facing:
//
//   [facing]  a clip drawn in some cardinals but not all four (the renderer shows the nearest drawn facing instead)
//   [frames]  one facing with a different frame count from its siblings (one fps a clip, so a different count is a different timing)
//   [feet]    the ground-contact row moving within an idle (the body bobs off the floor) or the legs re-drawn frame to frame (the knees)
//   [pop]     a frame-to-frame SILHOUETTE change far above the clip's own median: a pop, a frame from another roll (not a fall: it topples)
//   [box]     the silhouette's box swelling or its centre sliding more than BOX_PX within an idle or a walk
//   [weapon]  a hero's weapon-layer pixels gone in some frames of a clip that otherwise carries it
//   [hand]    the weapon hand flipping between facings. One hand holds it: facing s, se and sw it sits on one side of the body, facing
//             n, ne and nw on the other. A west drawn as the east mirrored (sw = se flipped) moves it to the other hand: se/sw on
//             opposite sides, ne/nw on opposite sides, or n on the same side as s, is the flip
//   [pixels]  a frame outside its atlas, off the locked palette (drawn sets) or with partial alpha (the world-assets budget, per clip)
//
//   node tools/world-art/anim-audit.mjs            list every finding (accepted ones marked)
//   node tools/world-art/anim-audit.mjs --check    exit 1 on a finding the baseline does not accept, or a stale baseline entry
//   node tools/world-art/anim-audit.mjs --sheet <set>/<sprite>/<anim> [--out file.png]   a contact sheet: frames in a row, facings stacked, x4
//   node tools/world-art/anim-audit.mjs --selftest plants each defect class into a real clean clip and requires its rule to name it
//
// The baseline (tests/anim-audit.baseline.json) is an ALLOWLIST: each accepted finding has a written reason. It only shrinks.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG, createImage } from './png.mjs';
import { openManifest } from '../../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ATLAS_DIR = join(ROOT, 'assets/world');
const BASELINE = join(ROOT, 'tests/anim-audit.baseline.json');
const CARD = ['s', 'e', 'n', 'w'];
const ALL8 = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];
const PAIRS = [['se', 'sw', 'same'], ['ne', 'nw', 'same'], ['s', 'n', 'opposite']];
const CUT = 128;

/* thresholds, in art px or fractions; each tuned on the 2026-12-07 atlases and proven by --selftest */
export const T = Object.freeze({
  FOOT_PX: 1,          // an idle's lowest opaque row may move this much (a breath that lifts a heel)
  LEG_ROWS: 6,         // the rows just above the contact row that hold the feet
  LEG_FRAC: 0.35,      // an idle frame whose foot rows' SILHOUETTE differs from the still's by more than this share is re-drawn legs
  POP_FRAC: 0.55,      // a step whose changed share of the union is above this...
  POP_RATIO: 2.5,      // ...and this many times the clip's median step is a pop
  BOX_PX: 4,           // an idle's box may change size or slide this much; a walk twice it
  WEAPON_MIN: 6,       // a clip carries its weapon when its fullest frame has this many weapon px
  HAND_PX: 2,          // a weapon this far off the body's centre has a side
});

const ACTIONS_FEET = new Set(['idle']);
const ACTIONS_BOX = { idle: 1, walk: 3 };   // a walk swings its arms and legs: three times the idle's room
const ACTIONS_WEAPON = new Set(['idle', 'walk', 'attack', 'skill', 'guard', 'hit']);

function loadPalette() {
  const p = JSON.parse(readFileSync(join(ROOT, 'art/world/palette.json'), 'utf8'));
  const set = new Set();
  for (const ramp of Object.values(p.ramps)) for (const hex of ramp) set.add(parseInt(hex.slice(1), 16));
  return set;
}

/** Every atlas manifest with at least one clipped sprite: [{ set, json, img }]. Key sets (masks/weapons) are returned apart. */
export function loadAtlases(dir = ATLAS_DIR) {
  const out = {};
  for (const f of readdirSync(dir).filter((f) => /^atlas-.*\.json$/.test(f))) {
    const json = openManifest(JSON.parse(readFileSync(join(dir, f), 'utf8')));
    const clipped = Object.values(json.sprites || {}).some((s) => s.anims && Object.values(s.anims).some((a) => Object.keys(a.dirs || {}).length > 1));
    if (!clipped) continue;
    /* a set too big for one sheet spills onto pages (pack.mjs): sprite.page counts from 1, page 1 the set's own image */
    const pages = [json.image, ...(json.pages || []).map((p) => p.image)].map((im) => decodePNG(readFileSync(join(dir, im))));
    out[json.set] = { set: json.set, json, pages };
  }
  return out;
}

/** The sheet a sprite's frames are on. */
const imgOf = (atlas, s) => atlas.pages[(s.page || 1) - 1];

/** One frame measured: opaque px, box, contact row, centroid, and the raw crop for diffs. */
function measure(img, sx, sy, w, h, palette) {
  const px = new Uint32Array(w * h);   // 0 = clear, else rgb+1
  let n = 0, x0 = w, y0 = h, x1 = -1, y1 = -1, cx = 0, off = 0, soft = 0, outside = false;
  if (sx < 0 || sy < 0 || sx + w > img.width || sy + h > img.height) outside = true;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = sx + x, Y = sy + y;
    if (X < 0 || Y < 0 || X >= img.width || Y >= img.height) continue;
    const i = (Y * img.width + X) * 4, a = img.data[i + 3];
    if (a > 0 && a < 255) soft++;
    if (a < CUT) continue;
    const rgb = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
    if (palette && !palette.has(rgb)) off++;
    px[y * w + x] = rgb + 1; n++; cx += x;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { px, n, box: n ? [x0, y0, x1, y1] : null, cx: n ? cx / n : 0, off, soft, outside, w, h };
}

function diffShare(a, b, rows = null, shape = false) {
  let ch = 0, un = 0;
  const [r0, r1] = rows || [0, a.h - 1];
  for (let y = Math.max(0, r0); y <= Math.min(a.h - 1, r1); y++) for (let x = 0; x < a.w; x++) {
    const p = a.px[y * a.w + x], q = b.px[y * a.w + x];
    if (!p && !q) continue;
    un++; if (shape ? !p !== !q : p !== q) ch++;
  }
  return un ? ch / un : 0;
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

/** Audit every clipped sprite of `atlases` (from loadAtlases). Returns [{ key, rule, detail }], key = set/sprite/anim/dir. */
export function audit(atlases, { palette = loadPalette() } = {}) {
  const found = [];
  const add = (key, rule, detail) => found.push({ key, rule, detail });
  const weaponOf = {};
  for (const a of Object.values(atlases)) if (/-weapons$/.test(a.set)) for (const [id, s] of Object.entries(a.json.sprites)) weaponOf[id.replace(/_weapon$/, '')] = { atlas: a, s };
  for (const a of Object.values(atlases)) {
    if (/-(masks|weapons)$/.test(a.set)) continue;   // key layers: read through their base sprite
    const drawn = a.json.palette !== 'region-keys';
    for (const [id, s] of Object.entries(a.json.sprites)) {
      if (!s.anims) continue;
      const [w, h] = s.frame, ay = s.anchor[1];
      const wpn = weaponOf[id];
      const sideOf = {};
      for (const [anim, clip] of Object.entries(s.anims)) {
        const dirs = clip.dirs || {};
        const facings = Object.keys(dirs);
        if (facings.length <= 1) continue;
        const base = `${a.set}/${id}/${anim}`;
        /* [facing] every cardinal or none */
        const missing = CARD.filter((d) => !dirs[d]);
        if (missing.length && missing.length < 4) add(`${base}/${missing.join('')}`, 'facing', `drawn in ${facings.join(',')}, not ${missing.join(',')}`);
        /* [frames] siblings agree: the cardinal count is the clip's */
        const counts = CARD.filter((d) => dirs[d]).map((d) => dirs[d].length);
        const want = median(counts);
        const slack = anim === 'death' ? 1 : 0;   // a fall ends held on its corpse: one frame more or less is 0.1 s of lying still
        for (const d of facings) if (Math.abs(dirs[d].length - want) > slack) add(`${base}/${d}`, 'frames', `${dirs[d].length} frames, its siblings ${want}`);
        for (const d of facings) {
          const key = `${base}/${d}`;
          const fr = dirs[d].map(([x, y]) => measure(imgOf(a, s), x, y, w, h, drawn ? palette : null));
          /* [pixels] */
          const outside = fr.filter((m) => m.outside).length, off = fr.reduce((t, m) => t + m.off, 0), soft = fr.reduce((t, m) => t + m.soft, 0);
          if (outside || off || soft) add(key, 'pixels', `${outside} frames outside the atlas, ${off} px off palette, ${soft} px partial alpha`);
          if (fr.length < 2 || anim === 'corpse') continue;
          /* [pop]: a spike against the clip's own median step (looping clips include the wrap) */
          const steps = [];
          for (let i = 1; i < fr.length; i++) steps.push(diffShare(fr[i - 1], fr[i], null, true));
          if (clip.loop) steps.push(diffShare(fr[fr.length - 1], fr[0], null, true));
          const med = median(steps.filter((v) => v > 0));
          if (anim !== 'death') steps.forEach((v, i) => {   // a fall topples: one big silhouette step is the fall itself
            if (v > T.POP_FRAC && v > T.POP_RATIO * Math.max(med, 0.05)) add(key, 'pop', `step ${i}->${(i + 1) % fr.length} changes ${(v * 100) | 0}% (clip median ${(med * 100) | 0}%)`);
          });
          /* [feet] an idle stands on its contact row, its legs held */
          if (ACTIONS_FEET.has(anim) && !(s.hover > 0)) {
            const lows = fr.filter((m) => m.box).map((m) => m.box[3]);
            const span = Math.max(...lows) - Math.min(...lows);
            if (span > T.FOOT_PX) add(key, 'feet', `contact row moves ${span} px (rows ${[...new Set(lows)].join(',')})`);
            const low = Math.min(...lows);
            const worst = Math.max(...fr.slice(1).map((m) => diffShare(fr[0], m, [low - T.LEG_ROWS + 1, low], true)));
            if (worst > T.LEG_FRAC) add(key, 'feet', `foot rows re-drawn: ${(worst * 100) | 0}% of them differ from the still`);
          }
          /* [box] */
          if (ACTIONS_BOX[anim] && !(s.hover > 0)) {   // a flier bobs: its idle is a flight
            const lim = T.BOX_PX * ACTIONS_BOX[anim];
            const bx = fr.filter((m) => m.box).map((m) => m.box);
            const wid = bx.map((b) => b[2] - b[0]), hei = bx.map((b) => b[3] - b[1]), mid = bx.map((b) => (b[0] + b[2]) / 2);
            const sw = Math.max(...wid) - Math.min(...wid), sh = Math.max(...hei) - Math.min(...hei), sm = Math.max(...mid) - Math.min(...mid);
            if (sw > lim || sh > lim || sm > lim) add(key, 'box', `box swells ${sw}x${sh} px, centre slides ${sm} px (limit ${lim})`);
          }
          /* [weapon] coverage, and the side it sits on */
          if (wpn && wpn.s.anims[anim] && wpn.s.anims[anim].dirs[d] && ACTIONS_WEAPON.has(anim)) {
            const wd = wpn.s.anims[anim].dirs[d];
            const wm = wd.map(([x, y]) => measure(imgOf(wpn.atlas, wpn.s), x, y, wpn.s.frame[0], wpn.s.frame[1], null));
            const most = Math.max(...wm.map((m) => m.n));
            const gone = wm.map((m, i) => (m.n === 0 ? i : -1)).filter((i) => i >= 0);
            if (most >= T.WEAPON_MIN && gone.length) add(key, 'weapon', `weapon gone in frame ${gone.join(',')} (fullest ${most} px)`);
            if (anim === 'idle' && wm[0].n && fr[0].n) sideOf[d] = wm[0].cx - fr[0].cx;
          }
        }
      }
      /* [hand] one hand holds the weapon in every facing */
      for (const [p, q, want] of PAIRS) {
        const sp = sideOf[p], sq = sideOf[q];
        if (sp === undefined || sq === undefined || Math.abs(sp) <= T.HAND_PX || Math.abs(sq) <= T.HAND_PX) continue;
        const same = Math.sign(sp) === Math.sign(sq);
        if (same !== (want === 'same')) add(`${a.set}/${id}/idle/${p}${q}`, 'hand', `weapon ${sp > 0 ? 'right' : 'left'} of the body facing ${p}, ${sq > 0 ? 'right' : 'left'} facing ${q}: the hand flips`);
      }
    }
  }
  return found;
}

const sig = (f) => `${f.key} [${f.rule}]`;

function loadBaseline() {
  return existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')).accepted : {};
}

/** A contact sheet of one clip: frames in a row, facings stacked, x`k` (integer), on a mid-grey checker. */
export function contactSheet(atlases, set, id, anim, k = 4) {
  const s = atlases[set].json.sprites[id], clip = s.anims[anim], img = imgOf(atlases[set], s);
  const [w, h] = s.frame;
  const rows = ALL8.filter((d) => clip.dirs[d]);
  const cols = Math.max(...rows.map((d) => clip.dirs[d].length));
  const out = createImage(cols * (w + 2) * k, rows.length * (h + 2) * k);
  for (let r = 0; r < rows.length; r++) clip.dirs[rows[r]].forEach(([sx, sy], c) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = ((sy + y) * img.width + sx + x) * 4;
      const on = img.data[i + 3] >= CUT;
      const g = ((x >> 2) + (y >> 2)) & 1 ? 92 : 108;
      const rgb = on ? [img.data[i], img.data[i + 1], img.data[i + 2]] : (y === s.anchor[1] ? [150, 60, 60] : [g, g, g]);
      for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) {
        const o = (((r * (h + 2) + y) * k + dy) * out.width + (c * (w + 2) + x) * k + dx) * 4;
        out.data[o] = rgb[0]; out.data[o + 1] = rgb[1]; out.data[o + 2] = rgb[2]; out.data[o + 3] = 255;
      }
    }
  });
  return out;
}

/* ── --selftest: each class planted into a real clip that is clean for that rule ────────────────────────────────── */
function selftest() {
  const atlases = loadAtlases();
  const clean = audit(atlases);
  const has = (fs, key, rule) => fs.some((f) => f.key.startsWith(key) && f.rule === rule);
  const clone = () => {
    const out = {};
    for (const [k, a] of Object.entries(atlases)) out[k] = { set: a.set, json: structuredClone(a.json), pages: [...a.pages] };
    return out;
  };
  const ownPixels = (A, set) => { const p = A[set].pages[0]; return (A[set].pages[0] = { width: p.width, height: p.height, data: new Uint8Array(p.data) }); };
  const spr = 'outfit_knight';
  let fail = 0;
  const plant = (name, key, rule, fn) => {
    if (has(clean, key, rule)) { console.log(`  ✗ ${name}: ${key} [${rule}] is already red on the clean atlases, pick another victim`); fail++; return; }
    const A = clone();
    fn(A);
    const ok = has(audit(A), key, rule);
    console.log(`  ${ok ? '✓' : '✗'} ${name} -> ${key} [${rule}]`);
    if (!ok) fail++;
  };
  const S = (A) => A.heroes.json.sprites[spr];
  plant('a cardinal dropped from a walk', `heroes/${spr}/walk/n`, 'facing', (A) => { delete S(A).anims.walk.dirs.n; });
  plant('one facing a frame short', `heroes/${spr}/walk/e`, 'frames', (A) => { S(A).anims.walk.dirs.e.pop(); });
  plant('a frame from another clip (pop)', `heroes/${spr}/walk/s`, 'pop', (A) => { S(A).anims.walk.dirs.s[2] = S(A).anims.death.dirs.s[5]; });
  plant('the idle lifted off the floor', `heroes/${spr}/idle/s`, 'feet', (A) => {
    const img = ownPixels(A, 'heroes'); const [x, y] = S(A).anims.idle.dirs.s[1];
    S(A).anims.idle.dirs.s = S(A).anims.idle.dirs.s.map((p) => [...p]);   // frames 1 and 3 share pixels: lift the shared frame
    for (let yy = 0; yy < 61; yy++) for (let xx = 0; xx < 64; xx++) for (let c = 0; c < 4; c++) img.data[((y + yy) * img.width + x + xx) * 4 + c] = img.data[((y + yy + 3) * img.width + x + xx) * 4 + c];
    for (let yy = 61; yy < 64; yy++) for (let xx = 0; xx < 64; xx++) img.data[((y + yy) * img.width + x + xx) * 4 + 3] = 0;
  });
  plant('the knees re-drawn at idle', `heroes/${spr}/idle/e`, 'feet', (A) => {
    const img = ownPixels(A, 'heroes'); const [x, y] = S(A).anims.idle.dirs.e[1]; const low = 58;
    for (let yy = low - 5; yy <= low; yy++) for (let xx = 0; xx < 60; xx++) for (let c = 0; c < 4; c++) img.data[((y + yy) * img.width + x + xx) * 4 + c] = img.data[((y + yy) * img.width + x + xx + 4) * 4 + c];
  });
  plant('the idle box swells', `heroes/${spr}/idle/n`, 'box', (A) => {
    const img = ownPixels(A, 'heroes'); const [x, y] = S(A).anims.idle.dirs.n[2];
    for (let xx = 2; xx < 8; xx++) { const i = ((y + 30) * img.width + x + xx) * 4; img.data[i] = 0x0b; img.data[i + 1] = 0x0a; img.data[i + 2] = 0x0c; img.data[i + 3] = 255; }
  });
  plant('the weapon dropped from a swing frame', `heroes/${spr}/attack/s`, 'weapon', (A) => {
    const img = ownPixels(A, 'hunt-weapons'); const ws = A['hunt-weapons'].json.sprites[`${spr}_weapon`]; const [x, y] = ws.anims.attack.dirs.s[2];
    for (let yy = 0; yy < 64; yy++) for (let xx = 0; xx < 64; xx++) img.data[((y + yy) * img.width + x + xx) * 4 + 3] = 0;
  });
  plant('the north-west drawn as the north-east mirrored (the hand flips)', `heroes/${spr}/idle/nenw`, 'hand', (A) => {
    const img = ownPixels(A, 'heroes'), wimg = ownPixels(A, 'hunt-weapons'), ws = A['hunt-weapons'].json.sprites[`${spr}_weapon`];
    const flip = (im, [fx, fy], [tx, ty]) => { for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) for (let c = 0; c < 4; c++) im.data[((ty + y) * im.width + tx + x) * 4 + c] = im.data[((fy + y) * im.width + fx + 63 - x) * 4 + c]; };
    flip(img, S(A).anims.idle.dirs.ne[0], S(A).anims.idle.dirs.nw[0]); flip(wimg, ws.anims.idle.dirs.ne[0], ws.anims.idle.dirs.nw[0]);
  });
  plant('an off-palette pixel', `heroes/${spr}/walk/w`, 'pixels', (A) => {
    const img = ownPixels(A, 'heroes'); const [x, y] = S(A).anims.walk.dirs.w[0];
    let i = -1; for (let k = 0; k < 64 * 64 && i < 0; k++) { const j = ((y + (k >> 6)) * img.width + x + (k & 63)) * 4; if (img.data[j + 3] === 255) i = j; }
    img.data[i] = 0x12; img.data[i + 1] = 0x34; img.data[i + 2] = 0x56;
  });
  plant('a frame laid outside the atlas', `heroes/${spr}/death/e`, 'pixels', (A) => { S(A).anims.death.dirs.e[0] = [A.heroes.pages[0].width - 10, 0]; });
  /* clean stays clean for what it plants: no knight clip is red today except its own baselined rows */
  console.log(fail ? `anim-audit --selftest: ${fail} planted defect(s) NOT caught` : 'anim-audit --selftest: every planted defect caught by its rule');
  return fail ? 1 : 0;
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv.includes('--selftest')) process.exit(selftest());
  const atlases = loadAtlases();
  if (argv.includes('--sheet')) {
    const [set, id, anim] = argv[argv.indexOf('--sheet') + 1].split('/');
    const out = argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : `${id}-${anim}.png`;
    writeFileSync(out, encodePNG(contactSheet(atlases, set, id, anim, Number(argv.includes('--k') ? argv[argv.indexOf('--k') + 1] : 4))));
    console.log(out);
    process.exit(0);
  }
  const found = audit(atlases);
  const base = loadBaseline();
  const seen = new Set(found.map(sig));
  const fresh = found.filter((f) => !Object.hasOwn(base, sig(f)));
  const stale = Object.keys(base).filter((k) => !seen.has(k));
  if (!argv.includes('--check')) for (const f of found) console.log(`${Object.hasOwn(base, sig(f)) ? 'ok ' : 'NEW'} ${sig(f)}  ${f.detail}`);
  for (const f of fresh) if (argv.includes('--check')) console.log(`✗ ${sig(f)}  ${f.detail}`);
  for (const k of stale) console.log(`✗ stale baseline entry (no longer found, delete it): ${k}`);
  console.log(`anim-audit: ${found.length} findings, ${found.length - fresh.length} accepted, ${fresh.length} new, ${stale.length} stale`);
  if (argv.includes('--check')) process.exit(fresh.length || stale.length ? 1 : 0);
}
