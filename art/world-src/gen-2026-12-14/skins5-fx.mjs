// skins5-fx.mjs (0 gens): one living effect per new skin, scripted like ward3-fx2 (add-only hard palette pixels on the finished frame,
// glow = 1-2 rings of lighter pixels). fx(skin, im, t, f, ctx) -> [[x,y,'#hex']]. Runs in idle, walk, attack, hit; thins out in death.
import { px, op, bbox } from './ward3-fx-lib.mjs';
const K = (x, y) => x + ',' + y; const free = (im, x, y) => !op(px(im, x, y));
const hex = (p) => '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
function ring(im, shape, col) { const has = new Set(shape.map((p) => K(p[0], p[1]))), o = [], seen = new Set(); for (const [x, y] of shape) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = K(X, Y); if (has.has(k) || seen.has(k) || !free(im, X, Y)) continue; seen.add(k); o.push([X, Y, col]); } return o; }
// the head column: median x of the body rows (mid-figure), so a staff or bow tip beside the head is never taken for the crown
const headTop = (im, rows) => { const b = bbox(im), xs = []; for (let y = b.y0 + 10; y < b.y0 + 22; y++) for (let x = 0; x < im.width; x++) if (!free(im, x, y)) xs.push(x); xs.sort((a, c) => a - c); const cx = xs[xs.length >> 1]; let y0 = 99; for (let y = 0; y < im.height && y0 === 99; y++) for (let x = cx - 5; x <= cx + 5; x++) if (!free(im, x, y)) { y0 = y; break; } const P = []; for (let y = y0; y < y0 + rows; y++) for (let x = cx - 5; x <= cx + 5; x++) if (!free(im, x, y)) P.push([x, y]); return P; };
export const FXS = {
  barrow_king: { effect: 'ghost-green crown glow: a pulsing 1 px green ring around the bone crown, and two pale-green wisps rising off its points', loop: 8,
    anchor: 'the crown = the top 5 rows of the head column (median x of the body, +-5 px, so weapon tips are excluded); wisps rise from its two highest pixels',
    fx: (im, t) => { const C = headTop(im, 5); if (!C.length) return []; const o = []; const on = t % 8 < 5; if (on) o.push(...ring(im, C, t % 8 === 2 ? '#c8e6e0' : '#7ccf4a'));
      const pts = C.slice().sort((a, b) => a[1] - b[1]).slice(0, 2); pts.forEach(([x, y], i) => { const k = (t + i * 4) % 8; if (k < 6) { const X = x + (k > 2 ? (i ? 1 : -1) : 0), Y = y - 2 - k; if (free(im, X, Y)) o.push([X, Y, k < 3 ? '#c8e6e0' : '#7ccf4a']); if (k < 3 && free(im, X, Y - 1)) o.push([X, Y - 1, '#7ccf4a']); } }); return o; } },
};
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
export function skinFx(skin, im, t, f, ctx) { const E = FXS[skin]; if (!E) return []; const o = E.fx(im, t, f, ctx).filter(([x, y]) => x >= 0 && y >= 0 && x < im.width && y < im.height); if (ctx.c !== 'death') return o; const keep = 1 - ctx.i / Math.max(1, ctx.n * 0.6); return keep <= 0 ? [] : o.filter(([x, y]) => (hash(x, y) % 100) / 100 < keep); }
export function withSkinFx(skin, im, t, f, ctx) { const o = { width: im.width, height: im.height, data: new Uint8Array(im.data) }; for (const [x, y, c] of skinFx(skin, im, t, f, ctx)) { o.data.set([parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255], (y * im.width + x) * 4); } return o; }
