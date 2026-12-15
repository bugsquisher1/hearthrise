// friend-valkyrie-weapons.mjs (0 gens): the weapon spruce-up, by colour (owner: "maybe spruce up the weapons a little bit").
// The weapons have no clean mask (thin dark lines), so the script works on the STEEL: low-saturation grey pixels (not wing, not
// outline) in connected clusters of 3+ px = blade / spear head / axe head. Each cluster is lifted to a bright steel ramp with a pale
// edge on its upper-left rim. Per version: sword = a gold crossguard on the cluster end nearest the body; spear = a gold socket under
// the head and a red pennon (hair colour) that trails the head by one frame; great axe = a gold edge band on the head's outer rim and a
// small red tassel under it; round shield = a white feather chevron on its face. Returns the frame plus a key map (weapon / hair) so
// the region masks keep the new pixels out of the dye areas.
import { hsv, rgb, isWing } from './friend-valkyrie-wings.mjs';
const GOLD = [[201, 160, 60], [232, 197, 71], [150, 110, 40]];
function clusters(W, H, on) { const seen = new Uint8Array(W * H), out = []; for (let p = 0; p < W * H; p++) { if (!on[p] || seen[p]) continue; const c = [], st = [p]; seen[p] = 1; while (st.length) { const a = st.pop(); c.push(a); const x = a % W; for (const d of [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) { const b = a + d, bx = b % W; if (b < 0 || b >= W * H || Math.abs(bx - x) > 1 || seen[b] || !on[b]) continue; seen[b] = 1; st.push(b); } } if (c.length >= 3) out.push(c); } return out; }
export function weaponUp(im, ver, prev = null, hairHue = 355) { const W = im.width, H = im.height, o = { width: W, height: H, data: new Uint8Array(im.data) }, key = new Uint8Array(W * H), steel = new Uint8Array(W * H), V = new Float32Array(W * H);
  let bx = 0, by = 0, bn = 0;
  for (let p = 0; p < W * H; p++) { const d = im.data.subarray(p * 4, p * 4 + 4); if (d[3] < 128) continue; bx += p % W; by += (p / W) | 0; bn++; if (isWing(d)) continue; const [h, s, v] = hsv(d[0], d[1], d[2]); V[p] = v; if (s < 0.16 && v > 0.22 && v < 0.72) steel[p] = 1; }
  bx /= bn; by /= bn; let top = H; for (let p = 0; p < W * H; p++) if (im.data[p * 4 + 3] >= 128 && !isWing(im.data.subarray(p * 4, p * 4 + 4))) { top = (p / W) | 0; break; }
  // the helm's grey visor is not a weapon: drop clusters centred in the head box (top 12 rows, within 6 px of the body's centre column)
  const cl = clusters(W, H, steel).filter((c) => { let cx = 0, cy = 0; for (const p of c) { cx += p % W; cy += (p / W) | 0; } cx /= c.length; cy /= c.length; return !(cy < top + 12 && Math.abs(cx - bx) < 6); }); const state = { heads: [] }; if (!cl.length) return { im: o, key, state };
  const set = (p, c, k = 1) => { if (p < 0 || p >= W * H) return; o.data.set(c, p * 4); o.data[p * 4 + 3] = 255; key[p] = k; };
  const alpha = (p) => p >= 0 && p < W * H && im.data[p * 4 + 3] >= 128;
  for (const c of cl) { for (const p of c) { const v = 0.55 + V[p] * 0.75; set(p, rgb(210, 0.08, Math.min(0.93, v))); }
    for (const p of c) { const x = p % W; if (!steel[p - 1] || !steel[p - W]) { if (x > 0 && (!alpha(p - 1) || !alpha(p - W))) set(p, rgb(200, 0.05, 0.97)); } } }
  const far = (c) => c.reduce((b, p) => { const d = (p % W - bx) ** 2 + (((p / W) | 0) - by) ** 2; return d > b[0] ? [d, p] : b; }, [-1, 0]);
  const near = (c) => c.reduce((b, p) => { const d = (p % W - bx) ** 2 + (((p / W) | 0) - by) ** 2; return d < b[0] ? [d, p] : b; }, [1e9, 0])[1];
  const big = cl.slice().sort((a, b) => b.length - a.length);
  const below = (c) => { let lo = c[0]; for (const p of c) if (((p / W) | 0) > ((lo / W) | 0)) lo = p; return lo; };
  const red = rgb(hairHue, 0.72, 0.78), redD = rgb(hairHue, 0.75, 0.55);
  if (ver === 'sword') { const c = big[0], n = near(c); for (const d of [-1, 1, -2, 2]) { const q = n + d; if (alpha(q) && !steel[q]) set(q, GOLD[Math.abs(d) - 1 ? 2 : 0]); } set(n, GOLD[1]); }
  if (ver === 'spear') { const c = big[0], lo = below(c), x = lo % W, y = (lo / W) | 0; state.heads.push([x, y]); for (const dy of [1, 2]) { const q = lo + dy * W; if (alpha(q)) set(q, GOLD[dy - 1]); }
    const [px, py] = prev?.heads?.[0] || [x, y], sx = x < bx ? -1 : 1; for (const [dx, dy, c2] of [[1, 2, red], [2, 2, red], [1, 3, redD], [2, 3, red], [3, 3, redD], [3, 4, redD]]) { const X = px + sx * dx, Y = py + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && !alpha(Y * W + X)) set(Y * W + X, c2, 2); } }
  if (ver === 'twohand') { const c = big[0], dist = (q) => (q % W - bx) ** 2 + (((q / W) | 0) - by) ** 2; for (const p of c) { if ([1, -1, W, -W].some((d) => !steel[p + d] && dist(p + d) > dist(p))) set(p, GOLD[(p % 4) ? 0 : 1]); }
    const lo = below(c), x = lo % W, y = (lo / W) | 0; for (const [dx, dy, c2] of [[0, 1, red], [0, 2, red], [1, 2, redD], [0, 3, redD]]) { const X = x + dx, Y = y + dy; if (X < W && Y < H && !alpha(Y * W + X)) set(Y * W + X, c2, 2); } }
  if (ver === 'sword') { const on = new Uint8Array(W * H); for (let p = 0; p < W * H; p++) { const d = im.data.subarray(p * 4, p * 4 + 4); if (d[3] < 128 || isWing(d)) continue; const [h, s, v] = hsv(d[0], d[1], d[2]); if (h >= 25 && h <= 55 && s > 0.45 && v > 0.45) on[p] = 1; }
    const sh = clusters(W, H, on).filter((c) => c.length >= 12).sort((a, b) => b.length - a.length)[0];
    if (sh) { let cx = 0, cy = 0; for (const p of sh) { cx += p % W; cy += (p / W) | 0; } cx = Math.round(cx / sh.length); cy = Math.round(cy / sh.length); const wht = [240, 238, 230], blu = [44, 70, 120];
      for (const [dx, dy, c2] of [[0, 1, blu], [-1, 0, blu], [1, 0, blu], [-2, -1, blu], [2, -1, blu], [0, 0, wht], [-1, -1, wht], [1, -1, wht]]) { const q = (cy + dy) * W + cx + dx; if (on[q] || key[q]) set(q, c2); } } }
  return { im: o, key, state }; }
