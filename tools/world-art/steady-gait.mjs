// tools/world-art/steady-gait.mjs — A CREATURE STANDS STILL WHEN IT STANDS, AND WALKS INSIDE ITS OWN WIDTH (the art sweep, 2026-12-26).
//
// A generated idle bends the knees and lifts the head as much as eight pixels, and in a pack of eight every one of them bobs. anim-audit.mjs
// measures it ([feet], [box]) and Tyler ruled on it for the heroes ("the knees bounce", v0.3.4). Used by import-first-grounds-2026-12-25.mjs:
//   calm(frames, knee)    true when an idle passes those rules and is three drawings (above `knee`, where idle-legs.mjs holds what is under it)
//   breath(still)         the idle of a facing whose drawings never do: the body above the hips rises one pixel, the head and shoulders two
//   steadyWalk(frames)    a walk whose box swells past the rule plays a neighbour in place of its widest frames, at most TWO of them
import { createImage, blit } from './png.mjs';
import { T } from './anim-audit.mjs';
import { ALPHA_CUT } from '../../src/data/world/palette.js';

const on = (im, x, y) => im.data[(y * im.width + x) * 4 + 3] >= ALPHA_CUT;

/** The box of what is drawn: [x0, y0, x1, y1]. */
function boxOf(im) {
  let x0 = im.width, y0 = im.height, x1 = -1, y1 = -1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (on(im, x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; }
  return [x0, y0, x1, y1];
}

const spread = (xs) => Math.max(...xs) - Math.min(...xs);
/** How far a clip's boxes run past `lim`, over width, height and centre. */
const over = (boxes, lim) => [boxes.map((b) => b[2] - b[0]), boxes.map((b) => b[3] - b[1]), boxes.map((b) => (b[0] + b[2]) / 2)].reduce((n, xs) => n + Math.max(0, spread(xs) - lim), 0);

/** The share of the foot rows' silhouette that differs from the still's. */
function legShare(still, im, low) {
  let changed = 0, all = 0;
  for (let y = Math.max(0, low - T.LEG_ROWS + 1); y <= low; y++) for (let x = 0; x < im.width; x++) {
    const a = on(still, x, y), b = on(im, x, y);
    if (a || b) all++;
    if (a !== b) changed++;
  }
  return all ? changed / all : 0;
}

export function calm(frames, knee = frames[0].height) {
  if (new Set(frames.map((f) => Buffer.from(f.data.subarray(0, knee * f.width * 4)).toString('latin1'))).size < 3) return false;
  const boxes = frames.map(boxOf), lows = boxes.map((b) => b[3]);
  return over(boxes, T.BOX_PX) === 0 && spread(lows) <= T.FOOT_PX && frames.slice(1).every((f) => legShare(frames[0], f, Math.min(...lows)) <= T.LEG_FRAC);
}

/** Everything above row `y` one pixel higher; row `y - 1` is drawn twice, so nothing tears. */
function raised(im, y) {
  const out = createImage(im.width, im.height);
  blit(out, im, 0, 1, im.width, y - 1, 0, 0, true);
  blit(out, im, 0, y - 1, im.width, im.height - y + 1, 0, y - 1, true);
  return out;
}

export function breath(still) {
  const [, y0, , y1] = boxOf(still), tall = y1 - y0 + 1, hips = y1 - Math.round(tall * 0.4), chest = y0 + Math.round(tall * 0.35);
  const a = raised(still, hips), b = raised(a, chest);
  return [still, a, b, a];
}

export function steadyWalk(frames, most = 2) {
  const lim = T.BOX_PX * 3, out = frames.slice(), boxes = frames.map(boxOf), n = out.length, held = [];
  while (over(boxes, lim) > 0) {
    let best = null;
    for (let i = 0; i < n; i++) for (const j of [(i + n - 1) % n, (i + 1) % n]) {
      if (held.includes(i) || held.includes(j)) continue;
      const cost = over(boxes.map((b, k) => (k === i ? boxes[j] : b)), lim);
      if (!best || cost < best.cost) best = { i, j, cost };
    }
    if (!best || held.length === most) return frames;   // no two frames mend it: it plays as drawn, and anim-audit.baseline.json says why
    out[best.i] = out[best.j]; boxes[best.i] = boxes[best.j]; held.push(best.i);
  }
  return out;
}
