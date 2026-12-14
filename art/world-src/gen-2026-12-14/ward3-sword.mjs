// ward3-sword.mjs (0 gens): rigid swords. The generated idle and walk clips redraw the blade every frame, so it changes length, angle
// and thickness (it "wobbles"). Per clip: measure the blade in frame 0 (length L, two-tone colours), then on every frame find the hilt
// (the blade end nearer the body centre) and the blade's own angle, erase the generated blade, and draw one fixed blade: length L,
// 2 px (edge + shade), black outline where it meets empty air, angle = that frame's arm angle snapped to the frame-0 angle when within
// 12 degrees, so walk swings only with the arm. Idle (mode 'idle'): the blade is held at the frame-0 hilt and angle, following the
// hand by at most 1 px; a frame whose sword hand drifted (hilt > 2.5 px or angle > 12 deg off frame 0) holds the previous frame, because the generated idles drift the sword arm when the hero should stand still. Frames where no blade is found reuse the last found hilt/angle.
import { px, op } from './ward3-fx-lib.mjs';
const hex = (p) => '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
const K = (x, y) => x + ',' + y;
const comps = (P) => { const key = new Set(P.map((p) => K(p[0], p[1]))), seen = new Set(), out = []; for (const p of P) { if (seen.has(K(p[0], p[1]))) continue; const c = [], st = [p]; seen.add(K(p[0], p[1])); while (st.length) { const [x, y] = st.pop(); c.push([x, y]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = K(x + dx, y + dy); if (key.has(k) && !seen.has(k)) { seen.add(k); st.push([x + dx, y + dy]); } } } out.push(c); } return out; };
export const STEEL = { hold_captain: ['#c4ccd2', '#c8e6e0', '#969aa1', '#cfa25c', '#ffd36a'], bellstone_champion: ['#c4ccd2', '#c8e6e0', '#969aa1', '#6e727a'], roost_drakehide: ['#c4ccd2', '#c8e6e0', '#969aa1', '#aaa49a', '#8a9aa8'], barrow_graveknight: ['#e6dcbc', '#c9bfa0', '#c4ccd2', '#969aa1'], slake_corsair: ['#c4ccd2', '#c8e6e0', '#969aa1', '#8a9aa8'] };
const LIGHT = (p) => p[0] + p[1] + p[2];
export function findBlade(im, set) { const P = []; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const p = px(im, x, y); if (op(p) && set.has(hex(p))) P.push([x, y]); }
  let best = null; for (const c of comps(P)) { const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]); const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1, L = Math.hypot(w, h); if (L < 8 || c.length > L * 3.2) continue; if (!best || L > best.L) best = { c, L }; }
  if (!best) return null; const c = best.c; // principal axis
  const mx = c.reduce((s, p) => s + p[0], 0) / c.length, my = c.reduce((s, p) => s + p[1], 0) / c.length; let sxx = 0, syy = 0, sxy = 0; for (const [x, y] of c) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy); const ux = Math.cos(ang), uy = Math.sin(ang); const t = c.map(([x, y]) => (x - mx) * ux + (y - my) * uy); const t0 = Math.min(...t), t1 = Math.max(...t);
  const e0 = [mx + ux * t0, my + uy * t0], e1 = [mx + ux * t1, my + uy * t1]; return { pix: c, e0, e1, len: t1 - t0 + 1, mid: [mx, my] }; }
function bodyCentre(im) { let sx = 0, sy = 0, n = 0; for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (op(px(im, x, y))) { sx += x; sy += y; n++; } return [sx / n, sy / n]; }
export const STATS = {}; export const HELD = { n: 0 }; export function rigidClip(F, key, tag, mode) { const set = new Set(STEEL[key]); const out = []; let ref = null, last = null;
  F.forEach((im, i) => { const b = findBlade(im, set); let geo = null;
    if (b) { const bc = bodyCentre(im); const d0 = Math.hypot(b.e0[0] - bc[0], b.e0[1] - bc[1]), d1 = Math.hypot(b.e1[0] - bc[0], b.e1[1] - bc[1]); const hilt = d0 < d1 ? b.e0 : b.e1, tip = d0 < d1 ? b.e1 : b.e0; let ang = Math.atan2(tip[1] - hilt[1], tip[0] - hilt[0]); geo = { hilt, ang, b }; if (Math.sin(ang) < -0.2) { geo = { hilt: tip, ang: ang + Math.PI, b }; ang = geo.ang; } } // idle and walk carry the sword point-down
    if (!ref && geo) { // frame-0 blade colours: lightest and mid tones along it
      const cols = geo.b.pix.map(([x, y]) => px(im, x, y)).sort((a, c) => LIGHT(c) - LIGHT(a)); ref = { L: Math.round(geo.b.len), hi: [...cols[0].slice(0, 3)], lo: [...cols[Math.floor(cols.length * 0.7)].slice(0, 3)], ang: geo.ang, hilt: geo.hilt.slice() }; }
    if (geo && last && Math.hypot(geo.hilt[0] - last.hilt[0], geo.hilt[1] - last.hilt[1]) > 6) geo = null; // a jump = some other steel shape was found
    const dA = (a, b) => Math.abs(((a - b + 3 * Math.PI) % (2 * Math.PI)) - Math.PI); if (geo && ref && dA(geo.ang, ref.ang) > 100 * Math.PI / 180) geo = null;
    if (geo && ref && Math.abs(((geo.ang - ref.ang + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) < 12 * Math.PI / 180) geo.ang = ref.ang;
    if (mode === 'idle' && ref && out.length && (!geo || dA(geo.ang, ref.ang) > 12 * Math.PI / 180 || Math.hypot(geo.hilt[0] - ref.hilt[0], geo.hilt[1] - ref.hilt[1]) > 2.5)) { const p = out[out.length - 1]; out.push({ width: p.width, height: p.height, data: new Uint8Array(p.data) }); HELD.n++; return; }
    if (mode === 'idle' && ref) { const h = geo ? geo.hilt : ref.hilt; const cl = (v) => Math.max(-1, Math.min(1, Math.round(v))); geo = { hilt: [ref.hilt[0] + cl(h[0] - ref.hilt[0]), ref.hilt[1] + cl(h[1] - ref.hilt[1])], ang: ref.ang, b: geo ? geo.b : null }; }
    if (!geo) geo = last; if (tag && geo) (STATS[tag] = STATS[tag] || []).push([geo.hilt[0], geo.hilt[1], geo.ang]); if (geo) last = { hilt: geo.hilt, ang: geo.ang, b: null };
    const o = { width: im.width, height: im.height, data: new Uint8Array(im.data) }; if (!geo || !ref) { out.push(o); return; }
    // erase the generated blade (and its outline pixels that touch air) when this frame has one
    if (geo.b) { const kill = new Set(geo.b.pix.map((p) => K(p[0], p[1]))); for (const [x, y] of geo.b.pix) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = px(im, x + dx, y + dy); if (op(p) && LIGHT(p) < 90 && !kill.has(K(x + dx, y + dy))) { let air = false; for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!op(px(im, x + dx + ex, y + dy + ey))) air = true; if (air) kill.add(K(x + dx, y + dy)); } }
      for (const k of kill) { const [x, y] = k.split(',').map(Number); let fill = null; for (let r = 1; r <= 3 && !fill; r++) for (const xx of [x - r, x + r]) { const p = px(im, xx, y); if (!fill && op(p) && !kill.has(K(xx, y))) { const q = px(im, x + (x - xx), y); if (op(q) && !kill.has(K(x + (x - xx), y))) fill = p; } } const j = (y * o.width + x) * 4; if (fill) o.data.set(fill, j); else o.data[j + 3] = 0; } }
    // draw the rigid blade
    const ux = Math.cos(geo.ang), uy = Math.sin(geo.ang), nx = -uy, ny = ux; const put = (x, y, c) => { if (x < 0 || y < 0 || x >= o.width || y >= o.height) return; const j = (y * o.width + x) * 4; o.data.set(c, j); o.data[j + 3] = 255; };
    const core = new Map(); for (let k = 0; k < ref.L; k++) { const X = Math.round(geo.hilt[0] + ux * k), Y = Math.round(geo.hilt[1] + uy * k); core.set(K(X, Y), ref.hi); if (k < ref.L - 2) { const sx = Math.round(geo.hilt[0] + ux * k + nx * 0.9), sy = Math.round(geo.hilt[1] + uy * k + ny * 0.9); if (!core.has(K(sx, sy))) core.set(K(sx, sy), ref.lo); } }
    const outl = new Set(); for (const k of core.keys()) { const [x, y] = k.split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const kk = K(x + dx, y + dy); if (!core.has(kk) && !op(px(o, x + dx, y + dy))) outl.add(kk); } }
    for (const k of outl) { const [x, y] = k.split(',').map(Number); put(x, y, [11, 10, 12]); } for (const [k, c] of core) { const [x, y] = k.split(',').map(Number); put(x, y, c); }
    out.push(o); }); return out; }
