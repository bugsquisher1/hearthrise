// tools/world-art/metal-depth.mjs : one metal, one ramp, all four of its steps (docs/ART_DIRECTION.md section 7).
//
// A drawing often mixes neighboring grays and leaves large pale areas, which reads flat. This moves every gray metal pixel
// of a finished icon into its own metal's ramp and spreads them over the four steps in the shares below, dark to light, by
// the order the drawing already had. Outline, leather, cloth, wood, gems and fire are not touched.
import { RAMPS } from './palette.mjs';

export const METALS = Object.freeze(['iron', 'steel', 'mithril']);
/** Where each step ends, as a share of the metal's pixels: a third darkest, a third second, a quarter third, the rest brightest. */
export const SHARES = Object.freeze([0.32, 0.62, 0.86, 1]);
/** A thin piece (a blade, a spear head) has little metal and must still shine on a dark slot. */
export const THIN_SHARES = Object.freeze([0.18, 0.42, 0.72, 1]);
const THIN = 170;   // metal pixels
const GRAYS = new Set(['stone', ...METALS].flatMap((r) => RAMPS[r]));
const hexAt = (d, i) => '#' + [0, 1, 2].map((k) => d[i + k].toString(16).padStart(2, '0')).join('');
const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const luma = (h) => { const [r, g, b] = rgb(h); return 0.299 * r + 0.587 * g + 0.114 * b; };

/** The metal an item is made of, from its id, or null. */
export const metalOf = (id) => METALS.find((m) => id.startsWith(m + '_')) || null;

/** Changes `img` in place and returns it. */
export function metalDepth(img, metal) {
  const count = new Map(), step = new Map();
  let all = 0, below = 0;
  for (let i = 0; i < img.data.length; i += 4) {
    const h = hexAt(img.data, i);
    if (img.data[i + 3] && GRAYS.has(h)) { count.set(h, (count.get(h) || 0) + 1); all++; }
  }
  const shares = all < THIN ? THIN_SHARES : SHARES;
  for (const [h, n] of [...count].sort((a, b) => luma(a[0]) - luma(b[0]))) {
    const middle = (below + n / 2) / all;
    below += n;
    step.set(h, rgb(RAMPS[metal][shares.findIndex((s) => middle <= s)]));
  }
  for (let i = 0; i < img.data.length; i += 4) {
    const to = img.data[i + 3] && step.get(hexAt(img.data, i));
    if (to) img.data.set(to, i);
  }
  return img;
}
