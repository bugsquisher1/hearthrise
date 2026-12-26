#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/import-first-grounds-2026-12-25.mjs — THE MILL CELLAR'S AND THE SEWER'S NEW CREATURES → art/world/<set>/<id>.{png,json}
//
//   node tools/world-art/import-first-grounds-2026-12-25.mjs [--id <id>] [--report]
//
// The first creatures a new player meets, drawn again for The First Adventure (the owner, 2026-12-25). Every source is a raw clip under
// art/world-src/gen-2026-12-25-icons/moves/<who>/<clip>[.<take>]/<facing>/<i>.png, frame 0 the creature's own still on one canvas a creature, so
// ONE whole-pixel shift a facing seats a whole creature: its still's feet on the class anchor, its body's middle on the anchor's column.
// Then, a frame at a time and never by hand:
//   specks     a loose crumb the model drew beside the body is dropped (`crumb`, a share of the body)
//   colours    snapped to the colours the creature's eight stills wear (plus its row's `also`), so a clip can't shimmer or turn a mace to an axe
//   the floor  no pixel under the contact row, no foot more than HOP over it: the frame moves up or down whole, never redrawn
//   the idle   idle-clip.mjs idleFrames, as every creature's; one that bobs or steps on the spot breathes instead (steady-gait.mjs), and a walk keeps to its own width
// Repeatable: every file is a function of art/world-src and PICKS. Then: build.mjs --set <set>, tests/world-assets.mjs.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit, crop, flipX } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { lock, snapTo } from './lock.mjs';
import { measureFrame, countBelow } from './measure.mjs';
import { idleFrames } from './idle-clip.mjs';
import { holdLegs, KNEE_ROWS } from './idle-legs.mjs';
import { calm, breath, steadyWalk } from './steady-gait.mjs';
import { PICKS } from './first-grounds-picks-2026-12-25.mjs';
import { CLASSES, FACINGS } from '../../src/data/world/art-budget.js';
import { ALPHA_CUT } from '../../src/data/world/palette.js';
import { isMain } from '../../tests/_is-main.mjs';

/** A row's `rim` as the sidecar's: [steps, own, ...ramps] lifts the ring just inside the outline, `shadow` and any ramp named carried `own` steps up into stone;
    [-steps] alone darkens it, for a body on a light floor (the Pyre Field's ash). */
const rimOf = ([steps, own, ...ramps]) => (own === undefined ? { steps } : { steps, into: Object.fromEntries(['shadow', ...ramps].map((r) => [r, ['stone', own]])) });

const MOVES = 'art/world-src/gen-2026-12-25-icons/moves';
const NAME = Object.freeze({ s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' });
const HOP = 4;   // validate.mjs [feet]: how far a moving foot may leave the contact row
const REACH = 14; // px a mark's body may have moved from its still
const ROOM = 40; // rows a frame is measured with past its own bottom edge
/* a clip's default: which raw frames it lays, its speed, its blow frame */
const CLIPS = Object.freeze({
  idle: { fps: 5, loop: true },
  walk: { lay: [1, 2, 3, 4, 5, 6, 7, 8], fps: 10, loop: true },
  attack: { lay: [1, 2, 3, 5, 6, 8], fps: 10, loop: false, hit: 3 },
  death: { lay: [1, 2, 3, 4, 5, 6, 7], fps: 10, loop: false },
  hit: { lay: [1, 2, 3, 4, 5], fps: 12, loop: false },
  windup: { lay: [1, 2, 3, 4, 5, 6, 7, 8], fps: 14, loop: false },
  lunge: { lay: [1, 2, 3, 4, 5, 6, 7, 8], fps: 12, loop: false, hit: 2 },
  stagger: { lay: [1, 2, 3, 4, 5, 6, 7, 8], fps: 9, loop: false },
  corpse: { fps: 0, loop: false },
});

const on = (im, i) => im.data[i * 4 + 3] >= ALPHA_CUT;

/** The frame without its loose crumbs: every piece apart from the body (eight ways) smaller than `share` of the largest one. */
function swept(img, share) {
  const { width: w, height: h } = img, of = new Int32Array(w * h).fill(-1), sizes = [];
  for (let i = 0; i < w * h; i++) {
    if (!on(img, i) || of[i] >= 0) continue;
    const n = sizes.length, stack = [i]; of[i] = n; sizes.push(0);
    while (stack.length) {
      const k = stack.pop(), x = k % w, y = (k / w) | 0; sizes[n]++;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, j = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && on(img, j) && of[j] < 0) { of[j] = n; stack.push(j); } }
    }
  }
  const least = share * Math.max(0, ...sizes), out = createImage(w, h);
  for (let i = 0; i < w * h; i++) if (of[i] >= 0 && sizes[of[i]] >= least) out.data.set(img.data.subarray(i * 4, i * 4 + 4), i * 4);
  return out;
}

/**
 * A drawing made larger than its kind stands (`shrink`: 3/4, 7/8), brought down to size on the game's own grid: each new pixel takes the one colour
 * that covers most of the patch it stands for, a dark one counted a third more so an outline never breaks. Nothing is blended, so no new colour and
 * no soft edge comes of it; a drawing is brought down once, here, and never in the game.
 */
function brought(img, k) {
  const w = Math.round(img.width * k), h = Math.round(img.height * k), out = createImage(w, h), s = 1 / k, d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const votes = new Map();
    for (let j = Math.floor(y * s); j < Math.min(img.height, (y + 1) * s); j++) for (let i = Math.floor(x * s); i < Math.min(img.width, (x + 1) * s); i++) {
      const a = (j * img.width + i) * 4, share = (Math.min((x + 1) * s, i + 1) - Math.max(x * s, i)) * (Math.min((y + 1) * s, j + 1) - Math.max(y * s, j)), solid = d[a + 3] >= ALPHA_CUT;
      const key = solid ? (d[a] << 16) | (d[a + 1] << 8) | d[a + 2] : -1;
      votes.set(key, (votes.get(key) || 0) + share * (solid && d[a] + d[a + 1] + d[a + 2] < 150 ? 1.35 : 1));
    }
    const [top] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a));
    if (top >= 0) out.data.set([top >> 16, (top >> 8) & 255, top & 255, 255], (y * w + x) * 4);
  }
  return out;
}

/**
 * A strand one pixel thick inside its outline (`strand`, a rat's tail), filled out to two before `shrink`: at 3/4 the outline won every vote for half the
 * frames, and the tip blinked between flesh and black. Its lower or right outline takes the strand's own colour, so no colour is new.
 */
function filled(img) {
  const out = createImage(img.width, img.height), W = img.width; out.data.set(img.data);
  const kind = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= img.height) return 0; const i = (y * W + x) * 4; return img.data[i + 3] < ALPHA_CUT ? 0 : img.data[i] + img.data[i + 1] + img.data[i + 2] < 150 ? 1 : 2; };
  for (let y = 0; y < img.height; y++) for (let x = 0; x < W; x++) for (const [i, j] of [[0, 1], [1, 0]]) {
    if (kind(x, y) !== 1 || kind(x + i, y + j) || kind(x - i, y - j) !== 2 || kind(x - 2 * i, y - 2 * j) !== 1 || kind(x - 3 * i, y - 3 * j)) continue;
    const from = ((y - j) * W + x - i) * 4;
    out.data.set(img.data.subarray(from, from + 4), (y * W + x) * 4);
  }
  return out;
}

/** A frame turned left for right about its anchor's column (every class anchor is its frame's middle, so half a frame each way). */
const turned = (img) => { const f = flipX(img), out = createImage(img.width, img.height); blit(out, f, 0, 0, f.width, f.height, 1, 0, true); return out; };

/** A body of ooze sunk to `k` of its height, spreading as it goes: whole rows and columns dropped or laid twice, its foot row kept. */
function melted(img, k) {
  const m = measureFrame(img), { x0, y0, y1, w, h } = m.box, H = Math.max(4, Math.round(h * k)), W = Math.round(w * (1 + (1 - k) * 0.35)), out = createImage(img.width, img.height), left = x0 - ((W - w) >> 1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const from = ((y0 + Math.floor((y * h) / H)) * img.width + x0 + Math.floor((x * w) / W)) * 4, X = left + x, Y = y1 - H + 1 + y;
    if (X >= 0 && X < img.width) out.data.set(img.data.subarray(from, from + 4), (Y * img.width + X) * 4);
  }
  return out;
}

/**
 * A creature's mark, drawn off its stills so no clip could smear it, put back on one frame: the still's own patch around the mark (`at`, its
 * pixels on the raw canvas) is found in the frame, and the mark goes on whole there, over the body only, never over its outline.
 */
function marked(img, still, at) {
  const xs = at.map((p) => p[0]), ys = at.map((p) => p[1]), x0 = Math.min(...xs) - 5, x1 = Math.max(...xs) + 5, y0 = Math.min(...ys) - 5, y1 = Math.max(...ys) + 5, w = img.width, h = img.height;
  const px = (im, x, y) => (x >= 0 && y >= 0 && x < w && y < h && on(im, y * w + x) ? (y * w + x) * 4 : -1);
  let best = Infinity, ox = 0, oy = 0;
  for (let dy = -REACH; dy <= REACH; dy++) for (let dx = -REACH; dx <= REACH; dx++) {
    let cost = (Math.abs(dx) + Math.abs(dy)) * 12;
    for (let y = y0; y <= y1 && cost < best; y++) for (let x = x0; x <= x1; x++) {
      const a = px(still, x, y), b = px(img, x + dx, y + dy);
      if (a < 0 && b < 0) continue;
      cost += a < 0 || b < 0 ? 200 : Math.abs(still.data[a] - img.data[b]) + Math.abs(still.data[a + 1] - img.data[b + 1]) + Math.abs(still.data[a + 2] - img.data[b + 2]);
    }
    if (cost < best) { best = cost; ox = dx; oy = dy; }
  }
  const out = { ...img, data: img.data.slice() };
  for (const [x, y, hex] of at) {
    const i = px(img, x + ox, y + oy);
    if (i < 0 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => px(img, x + ox + a, y + oy + b) < 0)) continue;
    for (let k = 0; k < 3; k++) out.data[i + k] = parseInt(hex.slice(1 + k * 2, 3 + k * 2), 16);
  }
  return out;
}

const coloursOf = (img, into) => { for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] >= ALPHA_CUT) into.add('#' + [0, 1, 2].map((k) => img.data[i + k].toString(16).padStart(2, '0')).join('')); };

/** How far a frame must move, whole, to stand on contact row `ay`: up when a pixel is more than `tips` under it, down when its feet are more than `hop` over it. */
function toFloor(img, ay, tips = 0, hop = HOP) {
  const m = measureFrame(img), low = ay + tips, under = Math.max(countBelow(m.mask, img.width, img.height, low) ? m.box.y1 - low : 0, m.foot - low);
  return under > 0 ? -under : m.foot < ay - hop ? Math.min(ay - hop - m.foot, low - m.box.y1) : 0;
}

/** One creature: its sheet, its sidecar, and what the reader should know about it. */
export function importOne(id, row) {
  const cls = CLASSES[row.cls], [fw, fh] = cls.frame, [ax, ay] = cls.anchor, floor = ay - (row.hover || 0), share = row.crumb ?? 0.03, tips = row.spindly || 0;
  const folder = (clip, d, take) => join(ROOT, MOVES, row.from, clip + (take > 1 ? '.' + take : ''), NAME[d]);
  /* the take a facing lays: the one its row names, else (`newest`) the last one drawn, else the first */
  const dirOf = (clip, d) => folder(clip, d, ((row.takes || {})[clip] || {})[d] ?? ((row.takes || {})[clip] || {}).all ?? (row.newest ? [8, 7, 6, 5, 4, 3, 2].find((n) => existsSync(folder(clip, d, n))) : 1) ?? 1);
  /* `swap` { clip: { facing: other clip } }: a facing whose own drawing went wrong takes another clip's */
  const raw = (clip, d) => read(((row.swap || {})[clip] || {})[d] || clip, d);
  const read = (clip, d) => readdirSync(dirOf(clip, d)).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)).map((f) => decodePNG(readFileSync(join(dirOf(clip, d), f)))).map((im) => (row.shrink ? brought(row.strand ? filled(im) : im, row.shrink) : im));
  /* a facing never drawn (a creature the same on both sides) stands as its twin's still, turned over */
  const first = (d) => (existsSync(dirOf('idle', d)) ? raw('idle', d)[0] : flipX(raw('idle', row.mirror.idle[d])[0]));
  const stills = Object.fromEntries(FACINGS.map((d) => [d, lock(swept(first(d), share), 'native')]));
  const marks = row.mark && JSON.parse(readFileSync(join(ROOT, MOVES, row.from, 'mark.json'), 'utf8'));
  const markAt = (d) => (marks && marks[NAME[d]] || []).map(([x, y, hex]) => [x + row.mark[0], y + row.mark[1], hex]);
  const worn = new Set(row.also || []);
  for (const d of FACINGS) coloursOf(stills[d], worn);
  const colours = [...worn].sort(), lost = [], moved = [];
  const seat = {};
  for (const d of FACINGS) { const m = measureFrame(stills[d]); seat[d] = [ax - Math.round((m.mass.x0 + m.mass.x1) / 2) + ((row.nudge || {})[d] || 0), floor - (row.hover ? m.box.y1 : m.foot)]; }
  /** `img` on the class frame, seated by its facing's one shift, then held to the floor. */
  const laid = (img, d, label, at = markAt(d)) => {
    const bare = snapTo(swept(img, share), colours), clean = at.length ? marked(bare, stills[d], at) : bare, all = clean.data.reduce((n, v, i) => n + (i % 4 === 3 && v ? 1 : 0), 0);
    /* measured with room under the frame, so what the frame's own edge would cut still counts against the floor */
    const put = (dy, h) => { const o = createImage(fw, h); blit(o, clean, 0, 0, clean.width, clean.height, seat[d][0], seat[d][1] + dy, true); return o; };
    let dy = 0;
    if (!row.hover || label.startsWith('death') || label.startsWith('corpse')) {
      dy = toFloor(put(0, fh + ROOM), ay, tips);
      if (dy) moved.push(`${label} ${dy}`);
    }
    const out = put(dy, fh);
    const kept = out.data.reduce((n, v, i) => n + (i % 4 === 3 && v ? 1 : 0), 0);
    if (kept < all) lost.push(`${label} ${all - kept}px`);
    return out;
  };
  const clips = {};
  for (const name of ['idle', 'walk', 'attack', 'death', 'hit', ...(row.extra || [])]) {
    const def = { ...CLIPS[name], ...((row.clips || {})[name] || {}) };
    clips[name] = { ...def, frames: {} };
    /* `mirror` { clip: { facing: facing } }: a creature the same on both sides may lay its other side's better drawing, turned over */
    const twin = (row.mirror || {})[name] || {}, side = (row.turn || {})[name] || {};
    for (const d of FACINGS.filter((f) => !twin[f] && !side[f])) {
      const drawn = raw(name, d), src = name === 'idle' && (def.by || {})[d] ? def.by[d].map((i) => drawn[i]) : drawn;   // an idle's `by` names the frames it may lie on
      if (name === 'idle') {
        const still = laid(src[0], d, `idle ${d}`, []), at = markAt(d).map(([x, y, hex]) => [x + seat[d][0], y + seat[d][1], hex]);
        const drawnIdle = (keep) => idleFrames(still, src.map((f) => swept(f, share)), row.hover || row.spindly ? null : ay, row.stir, keep).frames
          .map((im, i) => { const dy = row.spindly ? toFloor(im, ay, tips, i ? HOP : 1) : 0; if (!dy) return im; const o = createImage(fw, fh); blit(o, im, 0, 0, fw, fh, 0, dy, true); return o; });
        const stands = (fr) => calm(fr, row.holdLegs ? ay - KNEE_ROWS : fh);
        const attempt = (keep) => { try { return drawnIdle(keep); } catch { return null; } };   // no loop of this clip moves enough, or stands still enough
        const steady = row.hover ? drawnIdle() : [attempt(), attempt(stands)].find((fr) => fr && stands(fr)) || breath(still);
        clips.idle.frames[d] = steady.map((f) => (at.length ? marked(f, still, at) : f));
        continue;
      }
      if (name === 'death' && row.melt) {
        clips.death.frames[d] = row.melt.map((k, i) => laid(melted(raw('idle', d)[0], k), d, `death ${d} ${i}`));
        clips.corpse ||= { ...CLIPS.corpse, frames: {} };
        clips.corpse.frames[d] = clips.death.frames[d].slice(-1);
        continue;
      }
      const lay = (def.by || {})[d] || def.lay;
      clips[name].frames[d] = lay.map((i) => laid(i ? src[Math.min(i, src.length - 1)] : raw('idle', d)[0], d, `${name} ${d} ${i}`));
      if (name === 'walk' && !row.hover) clips.walk.frames[d] = steadyWalk(clips.walk.frames[d]);
      if (name === 'death') { clips.corpse ||= { ...CLIPS.corpse, frames: {} }; clips.corpse.frames[d] = [laid(src[(def.by || {})[d] ? lay[lay.length - 1] : src.length - 1], d, `corpse ${d}`)]; }
    }
    for (const [d, of] of Object.entries(twin)) for (const c of name === 'death' ? ['death', 'corpse'] : [name]) clips[c].frames[d] = clips[c].frames[of].map(turned);
    /* `turn` { clip: { facing: facing } }: a facing that takes another's drawing as it is (a boss seen from behind that turns his side to the fight) */
    for (const [d, of] of Object.entries((row.turn || {})[name] || {})) for (const c of name === 'death' ? ['death', 'corpse'] : [name]) clips[c].frames[d] = clips[c].frames[of];
  }
  const order = ['idle', 'walk', 'attack', 'death', 'hit', 'corpse', ...(row.extra || [])];
  const cols = Math.max(...order.map((n) => Math.max(...FACINGS.map((d) => clips[n].frames[d].length))));
  const sheet = createImage(cols * fw, order.length * FACINGS.length * fh);
  order.forEach((n, a) => FACINGS.forEach((d, r) => clips[n].frames[d].forEach((im, c) => blit(sheet, im, 0, 0, fw, fh, c * fw, (a * FACINGS.length + r) * fh, true))));
  const sidecar = {
    id, class: row.cls, style: 's1', material: 'native', source: id + '.png', pixellab: { tool: 'generate_8_rotations_v3, animate_with_text_v3', image: `gen-2026-12-25-icons/moves/${row.from}` }, anchor_px: [ax, ay], footprint: [1, 1], ...(row.hover ? { hover_px: row.hover } : {}), ...(tips ? { overhang_px: [0, 0, tips, 0] } : {}), ...(row.lift ? { lift: row.lift } : {}), ...(row.rim ? { rim: rimOf(row.rim) } : {}),
    anims: order.map((n) => ({ name: n, fps: clips[n].fps, loop: clips[n].loop, ...(clips[n].hit !== undefined ? { hit: clips[n].hit } : {}), dirs: Object.fromEntries(FACINGS.map((d) => [d, clips[n].frames[d].length])) })),
    notes: `Drawn 2026-12-25 for the first hunting grounds (${MOVES}/${row.from}); laid by tools/world-art/import-first-grounds-2026-12-25.mjs, its picks in first-grounds-picks-2026-12-25.mjs. One whole-pixel shift a facing, never scaled or redrawn.`,
  };
  /* a body that marches on the spot at rest keeps its still's legs (validate.mjs [step]) */
  if (row.holdLegs) holdLegs(sheet, sidecar, fw, fh);
  const dir = join(ART_DIR, row.set);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, id + '.png'), encodePNG(sheet));
  writeFileSync(join(dir, id + '.json'), JSON.stringify(sidecar, null, 2) + '\n');
  return { id, colours: colours.length, size: `${sheet.width}x${sheet.height}`, body: FACINGS.map((d) => { const m = measureFrame(crop(sheet, 0, FACINGS.indexOf(d) * fh, fw, fh)); return m.mass.w + 'x' + m.mass.h; }).join(' '), lost, moved };
}

if (isMain(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
  for (const [id, row] of Object.entries(PICKS)) {
    if (arg('--id') ? arg('--id') !== id : !existsSync(join(ROOT, MOVES, row.from, 'death', 'south', '0.png'))) continue;
    const r = importOne(id, row);
    console.log(`  ✓ ${row.set}/${id} ${r.size}, ${r.colours} colours, bodies ${r.body}` + (r.lost.length ? `\n    CUT AT THE FRAME: ${r.lost.join(', ')}` : '') + (process.argv.includes('--report') && r.moved.length ? `\n    moved to the floor: ${r.moved.join(', ')}` : ''));
  }
}
