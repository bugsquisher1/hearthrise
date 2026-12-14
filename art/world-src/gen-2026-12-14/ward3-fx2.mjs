// ward3-fx2.mjs (0 gens): effects round 2. The bar is the warden's flame: a bright shape of about 6x8 px or more that moves every
// frame. Same contract as round 1: overlay pixels only ADD on top of the finished body frame, in the shipped 64 px frame, hard palette
// pixels, glow = 1-2 rings of lighter pixels (no gradients). fx(im, t, f, ctx) -> [[x,y,'#hex']]; ctx = { c: clip, i: frame, n: frames }.
// Effects run in idle, walk, attack and hit; in death every effect thins out over the first 60 % of the clip and is gone after.
// Output: ward3-fx2/<key>.json = { effect, loop, anchor_rule, layers: { clip: { facing: [ per-frame pixel lists ] } } }.
import { writeFileSync, mkdirSync } from 'node:fs'; import { clip, lift, px, op, FAC, bbox } from './ward3-fx-lib.mjs';
const hex = (p) => '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
const S = (...a) => new Set(a); const K = (x, y) => x + ',' + y;
const pixels = (im, set, y0 = 0, y1 = 63) => { const o = []; for (let y = y0; y <= y1; y++) for (let x = 0; x < 64; x++) { const p = px(im, x, y); if (op(p) && set.has(hex(p))) o.push([x, y]); } return o; };
const comps = (P) => { const key = new Set(P.map((p) => K(p[0], p[1]))), seen = new Set(), out = []; for (const p of P) { if (seen.has(K(p[0], p[1]))) continue; const c = [], st = [p]; seen.add(K(p[0], p[1])); while (st.length) { const [x, y] = st.pop(); c.push([x, y]); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = K(x + dx, y + dy); if (key.has(k) && !seen.has(k)) { seen.add(k); st.push([x + dx, y + dy]); } } } out.push(c); } return out; };
const biggest = (P) => comps(P).reduce((a, c) => (c.length > a.length ? c : a), []);
const free = (im, x, y) => !op(px(im, x, y));
const DIR = { s: [0, 1], e: [1, 0], n: [0, -1], w: [-1, 0], se: [1, 1], sw: [-1, 1], ne: [1, -1], nw: [-1, -1] };
// a 1-px ring of `col` on the free pixels around a shape (the glow), optional second sparse ring
function ring(im, shape, col, col2) { const has = new Set(shape.map((p) => K(p[0], p[1]))), o = [], seen = new Set();
  for (const [x, y] of shape) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = K(X, Y); if (has.has(k) || seen.has(k) || !free(im, X, Y)) continue; seen.add(k); o.push([X, Y, col]); }
  if (col2) { const r1 = new Set(o.map((p) => K(p[0], p[1]))); for (const [x, y] of o.slice()) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + dx, Y = y + dy, k = K(X, Y); if (has.has(k) || r1.has(k) || seen.has(k) || !free(im, X, Y) || (X + Y) % 2) continue; seen.add(k); o.push([X, Y, col2]); } }
  return o; }
const LOOKS = {
  hold_captain: { effect: 'gold-lit blade: the sword glows gold, and a bright pulse runs from hilt to point every 6 frames with a 1 px gold glow ring', loop: 6,
    anchor_rule: 'the blade = the longest thin connected run of light steel pixels (long side 7+ px, short side 4 or less); pulse runs along its long axis, hilt end = the end nearer the body centre',
    fx: (im, t) => { const st = pixels(im, S('#c4ccd2', '#c8e6e0', '#969aa1', '#e6dcbc')); let best = null;
      for (const c of comps(st)) { const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]); const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1, L = Math.max(w, h); if (L < 7 || c.length > L * 4) continue; if (!best || L > best.L) best = { c, L, w, h }; }
      if (!best) return []; const b = bbox(im), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; const along = best.h >= best.w ? (p) => p[1] : (p) => p[0]; const ks = best.c.map(along), lo = Math.min(...ks), hi = Math.max(...ks);
      const lowEnd = best.c.filter((p) => along(p) === lo)[0], hiEnd = best.c.filter((p) => along(p) === hi)[0]; const fromLo = Math.hypot(lowEnd[0] - cx, lowEnd[1] - cy) < Math.hypot(hiEnd[0] - cx, hiEnd[1] - cy);
      const ph = (t % 6) / 5, pos = fromLo ? lo + (hi - lo) * ph : hi - (hi - lo) * ph; const o = [], lit = [];
      for (const p of best.c) { const d = Math.abs(along(p) - pos); if (d < 1) { o.push([p[0], p[1], '#e6dcbc']); lit.push(p); } else if (d < 3) { o.push([p[0], p[1], '#ffd36a']); lit.push(p); } else o.push([p[0], p[1], '#cfa25c']); }
      return o.concat(ring(im, lit, '#ffd36a'), ring(im, best.c, '#a8743a').filter((_, i) => (i + t) % 3 === 0)); } },
  slake_corsair: { effect: 'a ship\'s lantern hanging at his hip, swinging 1 px as he moves, its flame flickering and a warm 1-2 px glow ring pulsing', loop: 8,
    anchor_rule: 'hip = the figure\'s row at 58 % of its height; the lantern hangs from the outer edge of that row on the side he faces (east side when facing straight south or north)',
    fx: (im, t, f) => { const b = bbox(im); if (b.x1 < 0) return []; const hy = b.y0 + Math.round((b.y1 - b.y0) * 0.58); const s = DIR[f][0] || 1; let ex = -1;
      for (let x = s > 0 ? 63 : 0; s > 0 ? x >= 0 : x < 64; x -= s) if (!free(im, x, hy) || !free(im, x, hy - 1)) { ex = x; break; } if (ex < 0) return [];
      const hx = ex + s * 1, sw = [0, 1, 1, 0, 0, -1, -1, 0][t % 8] * (DIR[f][1] === 0 && DIR[f][0] ? -s : 1), fl = ['#ffd36a', '#f2a03a', '#ffd36a', '#e6dcbc'][t % 4];
      const P = ['..k..', '.kkk.', 'kyFyk', 'kFWFk', 'kyFyk', '.kkk.']; const C = { k: '#4f4e52', y: '#f2a03a', F: '#ffd36a', W: fl }; const o = [], body = [];
      P.forEach((row, r) => [...row].forEach((ch, q) => { if (ch === '.') return; const X = hx - 2 + q + (r >= 2 ? sw : 0), Y = hy + r; o.push([X, Y, C[ch]]); body.push([X, Y]); }));
      const pulse = t % 4 < 2; return o.concat(ring(im, body.slice(2), '#c49a5c', pulse ? '#a8743a' : null).filter(([x, y]) => !body.some((p) => p[0] === x && p[1] === y))); } },
  bellstone_champion: { effect: 'a long red plume tail streaming back from the helm crest, rippling in a wave every frame (trails behind him in walk, drifts to one side when idle)', loop: 8,
    anchor_rule: 'the plume = red and bone pixels in the top 7 rows; the tail starts at its back edge (the side away from his facing) and runs 9 px back, 2 px thick, thinning to 1',
    fx: (im, t, f, ctx) => { const b = bbox(im); const pl = pixels(im, S('#c23a2a', '#8e1f1f', '#e6dcbc'), b.y0, b.y0 + 6); if (pl.length < 3) return []; const bx = DIR[f][0] ? -DIR[f][0] : 1;
      const root = pl.reduce((a, p) => (p[0] * bx > a[0] * bx || (p[0] === a[0] && p[1] < a[1]) ? p : a)); const droop = ctx.c === 'walk' ? 0.25 : 0.55, o = [];
      for (let k = 1; k <= 9; k++) { const X = root[0] + bx * k, Y = Math.round(root[1] + 1 + k * droop + 1.3 * Math.sin(2 * Math.PI * t / 8 - k * 0.8)); if (free(im, X, Y)) o.push([X, Y, '#c23a2a']); if (k <= 6 && free(im, X, Y + 1)) o.push([X, Y + 1, '#8e1f1f']); if (k === 3 || k === 6) if (free(im, X, Y - 1)) o.push([X, Y - 1, '#e6dcbc']); }
      return o; } },
  roost_drakehide: { effect: 'the wyvern-skull pauldron\'s eyes burn: 2 px ember eyes with a pulsing ring, and a grey smoke curl rising 9 px off the skull with an ember in it', loop: 8,
    anchor_rule: 'skull = the largest bone-white (#e6dcbc) cluster; eyes = the dark pixels walled by bone on 5+ of 8 sides, plus their dark neighbours; smoke from the skull\'s top pixel',
    fx: (im, t) => { const B = biggest(pixels(im, S('#e6dcbc'))); if (B.length < 6) return []; const inB = new Set(B.map((p) => K(p[0], p[1]))); const xs = B.map((p) => p[0]), ys = B.map((p) => p[1]); const o = [];
      const P = ['#8e1f1f', '#c23a2a', '#f2a03a', '#ffd36a', '#ffd36a', '#f2a03a', '#c23a2a', '#8e1f1f'][t % 8]; const eyes = [];
      for (let y = Math.min(...ys); y <= Math.max(...ys); y++) for (let x = Math.min(...xs); x <= Math.max(...xs); x++) { const p = px(im, x, y); if (!op(p) || inB.has(K(x, y)) || p[0] + p[1] + p[2] > 600) continue; let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && inB.has(K(x + dx, y + dy))) n++; if (n >= 5) eyes.push([x, y]); }
      const grow = eyes.slice(); for (const [x, y] of eyes) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = px(im, x + dx, y + dy); if (op(p) && !inB.has(K(x + dx, y + dy)) && p[0] + p[1] + p[2] < 300 && !grow.some((q) => q[0] === x + dx && q[1] === y + dy)) grow.push([x + dx, y + dy]); }
      if (eyes.length) { const ex = Math.round(eyes.reduce((q, p) => q + p[0], 0) / eyes.length), ey = Math.round(eyes.reduce((q, p) => q + p[1], 0) / eyes.length); const core = [[ex, ey], [ex + 1, ey], [ex, ey + 1], [ex + 1, ey + 1]];
        for (const [x, y] of grow) o.push([x, y, P]); for (const [x, y] of core) o.push([x, y, P]); const hot = t % 8 >= 2 && t % 8 <= 5; if (hot) { o.push([ex, ey, '#e6dcbc']); for (const [x, y] of [[ex - 1, ey], [ex + 2, ey], [ex - 1, ey + 1], [ex + 2, ey + 1], [ex, ey - 1], [ex + 1, ey - 1]]) o.push([x, y, '#f2a03a']); } }
      const top = B.reduce((a, p) => (p[1] < a[1] ? p : a)); for (let k = 0; k < 11; k++) { if ((k + t) % 6 === 5) continue; const X = top[0] + Math.round(1.6 * Math.sin((k - t) * 0.6)), Y = top[1] - 1 - k; const c = k < 4 ? '#c9bfa0' : '#8a867d';
        if (free(im, X, Y)) o.push([X, Y, c]); if (k < 7 && free(im, X + 1, Y)) o.push([X + 1, Y, k < 3 ? '#8a867d' : '#6a6865']); }
      const e = t % 8; if (e < 7) o.push([top[0] + Math.round(1.6 * Math.sin((e - t) * 0.7)), top[1] - 2 - e, e < 4 ? '#ffd36a' : '#f2a03a']); return o; } },
  barrow_graveknight: { effect: 'three pale grave-wisps rising 10 px off the shroud, 2 px wide at the root, each a 6 px tongue scrolling upward and waving', loop: 10,
    anchor_rule: 'the shroud = the grey cloak pixels; three roots on its top edge at a quarter, half and three quarters of its width',
    fx: (im, t) => { const sh = pixels(im, S('#6a6865', '#8a867d', '#4f4e52')); if (sh.length < 6) return []; const xs = sh.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), o = [];
      [[0.25, 0], [0.5, 4], [0.75, 7]].forEach(([fr, off]) => { const sx = Math.round(x0 + (x1 - x0) * fr); const col = sh.filter((p) => Math.abs(p[0] - sx) <= 1); if (!col.length) return; const sy = Math.min(...col.map((p) => p[1]));
        for (let k = 0; k < 11; k++) { const ph = (k - t - off + 100) % 10; if (ph > 5) continue; const X = sx + Math.round(Math.sin((k + t + off) * 0.6)), Y = sy - 1 - k; const c = ph < 2 ? '#a8e4ff' : '#c8e6e0';
          if (free(im, X, Y)) o.push([X, Y, c]); if (k < 4 && ph > 1 && free(im, X + 1, Y)) o.push([X + 1, Y, '#a8e4ff']); } }); return o; } },
  glade_staghunter: { effect: 'six green-gold fireflies orbiting the antlers on a 9x4 px ring, each a gold core with a green 4-point halo that blinks on and off', loop: 8,
    anchor_rule: 'the antlers = the pale bone pixels in the top 6 rows of the bone; motes orbit their centroid, hidden behind the head on the far half of the ring',
    fx: (im, t) => { const all = pixels(im, S('#e6dcbc', '#c9bfa0')); if (!all.length) return []; const top = Math.min(...all.map((p) => p[1])); const A = all.filter((p) => p[1] <= top + 6);
      const cx = A.reduce((s, p) => s + p[0], 0) / A.length, cy = A.reduce((s, p) => s + p[1], 0) / A.length, o = [];
      for (let i = 0; i < 6; i++) { if ((t + i * 3) % 8 === 7) continue; const a = 2 * Math.PI * (t / 8 + i / 6); const X = Math.round(cx + 9 * Math.cos(a)), Y = Math.round(cy - 1 + 4 * Math.sin(a)); if (Math.sin(a) < -0.2 && !free(im, X, Y)) continue;
        o.push([X, Y, i % 2 ? '#ffd36a' : '#e8c547']); if ((t + i) % 2 === 0) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (free(im, X + dx, Y + dy)) o.push([X + dx, Y + dy, '#7ccf4a']); } return o; } },
  muster_warlord: { effect: 'frost breath: a pale puff out of the helm every 12 frames, growing from 2 px to a 5x3 cloud, drifting out the way he faces and breaking up', loop: 12,
    anchor_rule: 'the helm = the top 9 rows of the figure; the puff starts 2 px past its front edge, at its lower third; none facing straight south or north (a puff in front of the face reads as a smear)',
    fx: (im, t, f) => { if (f === 'n' || f === 's') return []; const k = t % 12; if (k > 8) return []; const b = bbox(im), head = []; for (let y = b.y0; y < b.y0 + 9; y++) for (let x = 0; x < 64; x++) if (!free(im, x, y)) head.push([x, y]); if (!head.length) return [];
      let [dx, dy] = DIR[f]; const front = !dx; if (!dx) dx = 1; const hx = front ? Math.round(head.reduce((s, p) => s + p[0], 0) / head.length) - 1 : dx > 0 ? Math.max(...head.map((p) => p[0])) : dx < 0 ? Math.min(...head.map((p) => p[0])) : Math.round(head.reduce((s, p) => s + p[0], 0) / head.length);
      const cx = hx + dx * (front ? k : 2 + k), cy = b.y0 + 6 + (front ? 1 : dy > 0 ? 3 : 0) - (k >> 1);
      const SH = [['WW'], ['.W.', 'WCW'], ['.WW.', 'WCCW', '.WW.'], ['.WWW.', 'WCCCW', '.WCW.'], ['.WWW.', 'WCCCW', '.WWW.'], ['.W.W.', 'W.C.W', '.W.W.'], ['W..W.', '..W.W'], ['W...W'], ['.W...']][k];
      const o = []; SH.forEach((row, r) => [...row].forEach((ch, q) => { if (ch === '.') return; const X = cx + q - (row.length >> 1), Y = cy + r - (SH.length >> 1); if (free(im, X, Y) || (front && k < 2)) o.push([X, Y, ch === 'C' ? '#e6dcbc' : k < 5 ? '#c8e6e0' : '#a8e4ff']); })); return o; } },
};
export const FX2 = LOOKS; export const CLIPS = ['idle', 'walk', 'attack', 'hit', 'death'];
const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
export function fx2(key, im64, t, f, ctx) { const o = LOOKS[key].fx(im64, t, f, ctx).filter(([x, y]) => x >= 0 && y >= 0 && x < 64 && y < 64); if (ctx.c !== 'death') return o;
  const keep = 1 - ctx.i / Math.max(1, ctx.n * 0.6); if (keep <= 0) return []; return o.filter(([x, y]) => (hash(x, y) % 100) / 100 < keep); }
if ((process.argv[1] || '').endsWith('ward3-fx2.mjs')) { mkdirSync('ward3-fx2', { recursive: true });
  for (const [key, Lk] of Object.entries(LOOKS)) { const layers = {}; let n = 0;
    for (const c of CLIPS) { layers[c] = {}; for (const f in FAC) { const fr = clip(key, c, f); if (!fr) continue; layers[c][f] = fr.map((im, i) => { const o = fx2(key, lift(im), i, f, { c, i, n: fr.length }); n += o.length; return o; }); } }
    writeFileSync(`ward3-fx2/${key}.json`, JSON.stringify({ effect: Lk.effect, loop: Lk.loop, anchor_rule: Lk.anchor_rule, layers })); console.log(key, n); } }
