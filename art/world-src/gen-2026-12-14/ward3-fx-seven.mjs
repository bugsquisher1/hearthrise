// ward3-fx-seven.mjs (0 gens): living effects for seven prestige looks, drawn by script as hard palette pixels on top of the finished
// clips (the body clips are never changed). Each effect is a function of the body frame and the global loop clock t; it returns the
// overlay pixels for that frame. Output per look: ward3-fx/<key>.json = { effect, loop, anchor_rule, layers: { idle|walk: { facing:
// [ [[x,y,'#rrggbb'],...] per body frame ] } } } in the shipped 64 px frame (the game draws the body frame, then these pixels; the
// effect's clock is t = frame index for the preview, a free-running loop in game). Overlay pixels only ever ADD: nothing is erased.
import { writeFileSync, mkdirSync } from 'node:fs'; import { clip, lift, px, op, FAC, bbox } from './ward3-fx-lib.mjs';
const H = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hex = (p) => '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
const inSet = (im, x, y, set) => { const p = px(im, x, y); return op(p) && set.has(hex(p)); };
const pixels = (im, set, y0 = 0, y1 = 63) => { const o = []; for (let y = y0; y <= y1; y++) for (let x = 0; x < 64; x++) if (inSet(im, x, y, set)) o.push([x, y]); return o; };
const S = (...a) => new Set(a);
const biggest = (P) => { const key = new Set(P.map((p) => p[0] + "," + p[1])), seen = new Set(); let best = []; for (const p of P) { const k0 = p[0] + "," + p[1]; if (seen.has(k0)) continue; const comp = [], st = [p]; seen.add(k0); while (st.length) { const [x, y] = st.pop(); comp.push([x, y]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = (x + dx) + "," + (y + dy); if (key.has(k) && !seen.has(k)) { seen.add(k); st.push([x + dx, y + dy]); } } } if (comp.length > best.length) best = comp; } return best; };
const DIR = { s: [0, 1], e: [1, 0], n: [0, -1], w: [-1, 0], se: [1, 1], sw: [-1, 1], ne: [1, -1], nw: [-1, -1] };
function sweep(list, t, period, travel, key, core, halo) { // a glint that crosses `list` once per `period` frames, sorted by key
  if (!list.length) return []; const ph = t % period; if (ph >= travel) return []; const ks = list.map(key), lo = Math.min(...ks), hi = Math.max(...ks); const pos = lo + (hi - lo + 2) * ph / (travel - 1) - 1;
  const o = []; list.forEach((p, i) => { const d = Math.abs(ks[i] - pos); if (d < 0.75) o.push([p[0], p[1], core]); else if (d < 1.75) o.push([p[0], p[1], halo]); }); return o; }
const LOOKS = {
  hold_captain: { effect: 'a slow gold glint that runs once across the gold trim and the sword every 16 frames', loop: 16,
    anchor_rule: 'none: the glint runs over the frame\'s own gold-trim and blade pixels, sorted on the x+y diagonal',
    fx: (im, t) => sweep(pixels(im, S('#ffd36a', '#cfa25c', '#c49a5c', '#c4ccd2', '#c8e6e0')), t, 16, 9, (p) => p[0] + p[1], '#e6dcbc', '#ffd36a') },
  roost_drakehide: { effect: 'ember eyes pulsing in the wyvern-skull pauldron, and one ember mote rising from it each loop', loop: 8,
    anchor_rule: 'the skull = the bone-white (#e6dcbc) cluster; its eyes = dark pixels inside it with bone on 3 or more sides',
    fx: (im, t, f) => { const bone = S('#e6dcbc'); const B = biggest(pixels(im, bone)); if (B.length < 6) return []; const o = []; const P = ['#5e1a1f', '#8e1f1f', '#c23a2a', '#f2a03a', '#ffd36a', '#f2a03a', '#c23a2a', '#8e1f1f'][t % 8];
      const bx0 = Math.min(...B.map((p) => p[0])), bx1 = Math.max(...B.map((p) => p[0])), by0 = Math.min(...B.map((p) => p[1])), by1 = Math.max(...B.map((p) => p[1]));
      const inB = new Set(B.map((p) => p[0] + ',' + p[1])); for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) { const p = px(im, x, y); if (!op(p) || inB.has(x + ',' + y) || p[0] + p[1] + p[2] > 600) continue; let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (inB.has((x + dx) + ',' + (y + dy))) n++; if (n >= 5) o.push([x, y, P]); }
      const top = B.reduce((a, b) => (b[1] < a[1] ? b : a)); const k = t % 8; if (k < 6) o.push([top[0] + (k > 3 ? 1 : 0), top[1] - 2 - k, k < 3 ? '#f2a03a' : '#c23a2a']); return o; } },
  barrow_graveknight: { effect: 'pale blue-white wisps drifting up off the shroud, 3-4 hard pixels each, thinning as they rise', loop: 8,
    anchor_rule: 'the shroud = the grey cloak pixels; two spawn points on its top edge at a third and two thirds of its width',
    fx: (im, t) => { const sh = pixels(im, S('#6a6865', '#8a867d', '#4f4e52')); if (sh.length < 6) return []; const xs = sh.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs); const o = [];
      [[1 / 3, 0], [2 / 3, 4]].forEach(([fr, off]) => { const sx = Math.round(x0 + (x1 - x0) * fr); const col = sh.filter((p) => Math.abs(p[0] - sx) <= 1); if (!col.length) return; const sy = Math.min(...col.map((p) => p[1]));
        const k = (t + off) % 8; const shape = [[0, 0, '#c8e6e0'], [0, -1, '#a8e4ff'], [1, -2, '#c8e6e0'], [0, -3, '#a8e4ff']].slice(0, Math.max(1, 4 - (k >> 1))); if (k > 6) return;
        for (const [dx, dy, c] of shape) { const X = sx + dx + (k > 3 ? 1 : 0), Y = sy - 2 - k + dy; if (!op(px(im, X, Y))) o.push([X, Y, c]); } }); return o; } },
  glade_staghunter: { effect: 'four green-gold firefly motes circling the antlers, one blinking out each frame', loop: 8,
    anchor_rule: 'the antlers = the pale bone pixels above the hood top; the motes circle their centroid on a 7x3 px ellipse',
    fx: (im, t) => { const all = pixels(im, S('#e6dcbc', '#c9bfa0')); if (!all.length) return []; const top = Math.min(...all.map((p) => p[1])); const A = all.filter((p) => p[1] <= top + 6);
      const cx = A.reduce((s, p) => s + p[0], 0) / A.length, cy = A.reduce((s, p) => s + p[1], 0) / A.length; const o = [];
      for (let i = 0; i < 4; i++) { if ((t + i) % 4 === 0 && i === t % 4) continue; const a = 2 * Math.PI * (t / 8 + i / 4); const X = Math.round(cx + 7 * Math.cos(a)), Y = Math.round(cy - 1 + 3 * Math.sin(a)); if (Math.sin(a) < -0.2 && op(px(im, X, Y))) continue; o.push([X, Y, i % 2 ? '#7ccf4a' : '#e8c547']); } return o; } },
  slake_corsair: { effect: 'the hat plume tip fluttering a pixel out and back, and a glint running down the cutlass once a loop', loop: 8,
    anchor_rule: 'the plume = the red pixels in the top third of the figure; the blade = the light steel pixels in the lower two thirds',
    fx: (im, t, f) => { const b = bbox(im), hy = b.y0 + Math.round((b.y1 - b.y0) / 3); const pl = pixels(im, S('#8e1f1f', '#c23a2a', '#5e1a1f'), b.y0, hy); const o = [];
      if (pl.length && t % 2) { const tip = pl.reduce((a, c) => (c[1] < a[1] || (c[1] === a[1] && c[0] < a[0]) ? c : a)); const d = DIR[f][0] >= 0 ? -1 : 1; for (const [dx, dy] of [[d, 0], [d, 1]]) if (!op(px(im, tip[0] + dx, tip[1] + dy))) o.push([tip[0] + dx, tip[1] + dy, '#c23a2a']); }
      const bl = []; for (let y = hy; y <= b.y1; y++) for (let x = 0; x < 64; x++) { const p = px(im, x, y); if (op(p) && p[0] > 150 && Math.abs(p[0] - p[2]) < 40 && Math.abs(p[0] - p[1]) < 40) bl.push([x, y]); }
      return o.concat(sweep(bl, t, 8, 6, (p) => p[1] * 2 + p[0], '#e6dcbc', '#c8e6e0')); } },
  muster_warlord: { effect: 'frost breath: a small pale puff from the helm front every loop, drifting out the way he faces and thinning', loop: 12,
    anchor_rule: 'the helm = the top 8 rows of the figure; the puff starts 3 px past its front edge, 3 px below its top third; none facing north',
    fx: (im, t, f) => { if (f === 'n') return []; const k = t % 12; if (k > 6) return []; const b = bbox(im); const head = []; for (let y = b.y0; y < b.y0 + 9; y++) for (let x = 0; x < 64; x++) if (op(px(im, x, y))) head.push([x, y]);
      const [dx, dy] = DIR[f]; const hx = dx > 0 ? Math.max(...head.map((p) => p[0])) : dx < 0 ? Math.min(...head.map((p) => p[0])) : Math.round(head.reduce((s, p) => s + p[0], 0) / head.length);
      const sx = hx + dx * (2 + k), sy = b.y0 + 6 + (dy > 0 ? 3 : 0) - (k >> 1); const shape = k < 2 ? [[0, 0]] : k < 5 ? [[0, 0], [1, 0], [0, -1], [1, -1]] : [[0, 0], [1, -1]];
      return shape.map(([a, c]) => [sx + a, sy + c, k < 4 ? '#c8e6e0' : '#a8e4ff']).filter(([x, y]) => !op(px(im, x, y)) || dy > 0); } },
  bellstone_champion: { effect: 'the plume tip fluttering a pixel out and back, and a silver glint crossing the breastplate once a loop', loop: 8,
    anchor_rule: 'the plume = the red and white pixels above the helm; the breastplate = silver pixels in the 30-60 % band of the figure',
    fx: (im, t, f) => { const b = bbox(im), h = b.y1 - b.y0; const pl = pixels(im, S('#c23a2a', '#8e1f1f', '#e6dcbc'), b.y0, b.y0 + 6); const o = [];
      if (pl.length && t % 2) { const tip = pl.reduce((a, c) => (c[1] < a[1] ? c : a)); const d = DIR[f][0] >= 0 ? -1 : 1; for (const [dx, dy] of [[d, 0], [d, 1]]) if (!op(px(im, tip[0] + dx, tip[1] + dy))) o.push([tip[0] + dx, tip[1] + dy, '#c23a2a']); }
      const chest = pixels(im, S('#969aa1', '#c4ccd2', '#c8e6e0', '#6e727a'), b.y0 + Math.round(h * 0.3), b.y0 + Math.round(h * 0.6));
      return o.concat(sweep(chest, t, 8, 6, (p) => p[0] - p[1], '#e6dcbc', '#c8e6e0')); } },
};
export const FX = LOOKS;
if ((process.argv[1] || '').endsWith('ward3-fx-seven.mjs')) { mkdirSync('ward3-fx', { recursive: true });
  for (const [key, L] of Object.entries(LOOKS)) { const layers = {}; let n = 0;
    for (const c of ['idle', 'walk']) { layers[c] = {}; for (const f in FAC) { const fr = clip(key, c, f); if (!fr) continue; layers[c][f] = fr.map((im, i) => { const o = L.fx(lift(im), i, f); n += o.length; return o; }); } }
    writeFileSync(`ward3-fx/${key}.json`, JSON.stringify({ effect: L.effect, loop: L.loop, anchor_rule: L.anchor_rule, layers })); console.log(key, n, 'overlay pixels'); } }
