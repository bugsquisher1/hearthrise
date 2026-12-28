#!/usr/bin/env node
// tools/world-art/boss-eyes.mjs — WHERE A BOSS'S EYES (AND CAPTAIN HASK'S BLADE) ARE IN EVERY FRAME, for his enrage (src/world/render/boss-look.js).
//
//   node tools/world-art/boss-eyes.mjs            writes src/data/world/boss-eyes.js
//   node tools/world-art/boss-eyes.mjs --check    red when the art moved and the file did not
//   node tools/world-art/boss-eyes.mjs --sheet P  also draws every tracked frame, eyes in red and blade in blue, to P.png
//
// MARKS is the only hand work: the eyes on the first idle frame of each facing that shows a face. Every other frame's are found by its own pixels: the
// patch round the eyes is looked for near where it was in the frame before, and a frame where it is nowhere (the face turned away) has none. The blade is
// the longest run of steel in the frame, away from the skull. New art is one row here and a run of this tool.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG, createImage } from './png.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), OUT = join(ROOT, 'src/data/world/boss-eyes.js');
const MARKS = {
  captain_hask: { set: 'muster', blade: true, s: [[61, 53], [65, 53]], se: [[69, 48], [71, 49]], sw: [[59, 52], [61, 51]], e: [[80, 46]], w: [[48, 46]] },
  gnawler: { set: 'cellarfolk', s: [[48, 65], [58, 66]], se: [[66, 62]], sw: [[42, 62]], e: [[78, 59]], w: [[33, 59]] },
  chief_coppercap: { set: 'warren', s: [[51, 55], [59, 55]], se: [[55, 53]], sw: [[52, 53]], e: [[67, 51]] },
  rat_king_clan: { set: 'clanboss', s: [[55, 55], [64, 55]], se: [[69, 54]], sw: [[56, 54]], e: [[81, 52]], w: [[46, 52]] },
  brook_bear: { set: 'glade', worst: 33, s: [[33, 35], [39, 35]], se: [[60, 35], [66, 35]], sw: [[28, 33]], e: [[68, 32]] },
  smolder: { set: 'charfolk', s: [[29, 21], [32, 21]], se: [[36, 18], [39, 18]], sw: [[23, 19], [26, 19]], e: [[39, 15]], w: [[23, 16]] },
  lord_krell: { set: 'holdkeep', s: [[56, 40], [60, 40]], se: [[66, 40], [70, 40]], sw: [[55, 40], [58, 40]], e: [[72, 40]], w: [[53, 40]] },
};
const CLIPS = ['idle', 'walk', 'attack', 'hit'];
const HALF = 5, REACH = 7, WORST = 40;   // the patch's half side, how far it is looked for from the frame before, and the mean difference a px past which it is not the face

const argv = process.argv.slice(2), sheetTo = argv.includes('--sheet') ? argv[argv.indexOf('--sheet') + 1] : null, shown = [];
const at = (img, x, y) => { const j = (y * img.width + x) * 4; return img.data.subarray(j, j + 4); };

function patchDiff(img, ax, ay, bx, by, box) {
  let sum = 0, n = 0;
  for (let y = -HALF; y <= HALF; y++) for (let x = -HALF; x <= HALF; x++) {
    const p = at(img, ax + x, ay + y), inB = bx + x >= box[0] && bx + x < box[0] + box[2] && by + y >= box[1] && by + y < box[1] + box[3], q = inB ? at(img, bx + x, by + y) : [0, 0, 0, 0];
    n++;
    if (p[3] < 128 && q[3] < 128) continue;
    sum += p[3] < 128 || q[3] < 128 ? 160 : (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2])) / 3;
  }
  return sum / n;
}

/* the longest run of steel in the frame at (fx, fy), off the skull: its two ends, the hilt's first, or null */
function bladeOf(img, fx, fy, W, H, skull) {
  const steel = (x, y) => { const [r, g, b, a] = at(img, fx + x, fy + y); return a > 127 && Math.min(r, g, b) > 92 && Math.max(r, g, b) - Math.min(r, g, b) < 62 && !(skull && Math.hypot(x - skull[0], y - skull[1]) < 11); };
  const seen = new Set();
  let best = null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (seen.has(y * W + x) || !steel(x, y)) continue;
    const run = [[x, y]];
    seen.add(y * W + x);
    for (let k = 0; k < run.length; k++) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      const a = run[k][0] + u, b = run[k][1] + v;
      if (a >= 0 && b >= 0 && a < W && b < H && !seen.has(b * W + a) && steel(a, b)) { seen.add(b * W + a); run.push([a, b]); }
    }
    let far = 0, ends = null;
    for (const p of run) for (const q of run) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d > far) { far = d; ends = [p, q]; } }
    if (ends && far >= 10 && far > (best ? best.far : 0)) best = { far, ends };
  }
  if (!best) return null;
  const mid = [W / 2, H * 0.62], [p, q] = best.ends;
  return Math.hypot(p[0] - mid[0], p[1] - mid[1]) <= Math.hypot(q[0] - mid[0], q[1] - mid[1]) ? [...p, ...q] : [...q, ...p];
}

function track(id) {
  const m = MARKS[id], side = JSON.parse(readFileSync(join(ROOT, 'art/world', m.set, id + '.json'), 'utf8')), img = decodePNG(readFileSync(join(ROOT, 'art/world', m.set, id + '.png')));
  const rows = side.anims.flatMap((a) => Object.keys(a.dirs).map((d) => ({ anim: a.name, dir: d, n: a.dirs[d] })));
  const W = img.width / Math.max(...rows.map((r) => r.n)), H = img.height / rows.length, eyes = {}, blade = {};
  for (const [r, { anim, dir, n }] of rows.entries()) {
    if (!CLIPS.includes(anim)) continue;
    const marks = m[dir], still = rows.findIndex((q) => q.anim === 'idle' && q.dir === dir) * H;
    /* a larger redraw leaves the old marks beside the head, where empty matches empty in every frame (Lord Krell, 2026-12-28) */
    if (marks && marks.some(([x, y]) => at(img, x, still + y)[3] < 128)) throw new Error('boss-eyes: ' + id + ' ' + dir + ' marks an eye where nothing is drawn. Mark its new drawing in MARKS.');
    let near = [0, 0];
    const got = [], cuts = [];
    for (let i = 0; i < n; i++) {
      let best = null;
      if (marks) {
        const cx = Math.round(marks.reduce((s, p) => s + p[0], 0) / marks.length), cy = marks[0][1];
        for (let dy = near[1] - REACH; dy <= near[1] + REACH; dy++) for (let dx = near[0] - REACH; dx <= near[0] + REACH; dx++) {
          const d = patchDiff(img, cx, still + cy, i * W + cx + dx, r * H + cy + dy, [i * W, r * H, W, H]) + 0.2 * Math.hypot(dx - near[0], dy - near[1]);
          if (!best || d < best.d) best = { d, dx, dy };
        }
        if (best.d <= (m.worst || WORST)) near = [best.dx, best.dy]; else best = null;
        got.push(best ? marks.flatMap(([x, y]) => [x + best.dx, y + best.dy]) : 0);
      }
      const cut = m.blade ? bladeOf(img, i * W, r * H, W, H, best ? got[got.length - 1] : null) : null;
      if (m.blade) cuts.push(cut || 0);
      if (sheetTo) shown.push({ img, x: i * W, y: r * H, W, H, eyes: best ? got[got.length - 1] : [], cut });
    }
    if (marks && got.some(Boolean)) (eyes[anim] ||= {})[dir] = got;
    if (cuts.some(Boolean)) (blade[anim] ||= {})[dir] = cuts;
  }
  return { eyes, ...(m.blade ? { blade } : {}) };
}

const all = Object.fromEntries(Object.keys(MARKS).map((id) => [id, track(id)]));
const rowsOf = (o) => Object.entries(o).map(([anim, dirs]) => '      ' + anim + ': { ' + Object.entries(dirs).map(([d, f]) => d + ': ' + JSON.stringify(f)).join(', ') + ' },').join('\n');
const text = `// src/data/world/boss-eyes.js — GENERATED by tools/world-art/boss-eyes.mjs: where each boss's eyes are, frame by frame, in art px of the frame
// (\`eyes\`: x, y an eye; 0 a frame with none in sight), and Captain Hask's blade (\`blade\`: x, y at the hilt, then at the tip). Read by
// src/world/render/boss-look.js while he is enraged. Never edited by hand: a new drawing is a run of the tool.
export const BOSS_EYES = Object.freeze({
${Object.entries(all).map(([id, t]) => `  ${id}: {\n    eyes: {\n${rowsOf(t.eyes)}\n    },${t.blade ? `\n    blade: {\n${rowsOf(t.blade)}\n    },` : ''}\n  },`).join('\n')}
});
`;
if (sheetTo) {
  const per = 16, cw = 128, ch = 120, out = createImage(per * cw, Math.ceil(shown.length / per) * ch), dot = (x, y, c) => out.data.set(c, (y * out.width + x) * 4);
  shown.forEach((f, k) => {
    const ox = (k % per) * cw, oy = Math.floor(k / per) * ch;
    for (let y = 0; y < f.H; y++) for (let x = 0; x < f.W; x++) { const p = at(f.img, f.x + x, f.y + y); dot(ox + x, oy + y, p[3] > 127 ? p : [90, 95, 100, 255]); }
    for (let i = 0; i < f.eyes.length; i += 2) for (const [u, v] of [[0, 0], [1, 0]]) dot(ox + f.eyes[i] + u, oy + f.eyes[i + 1] + v, [255, 0, 255, 255]);
    if (f.cut) for (let t = 0; t <= 20; t++) dot(ox + Math.round(f.cut[0] + ((f.cut[2] - f.cut[0]) * t) / 20), oy + Math.round(f.cut[1] + ((f.cut[3] - f.cut[1]) * t) / 20), [0, 120, 255, 255]);
  });
  writeFileSync(sheetTo + '.png', encodePNG(out));
}
if (argv.includes('--check')) {
  const same = readFileSync(OUT, 'utf8') === text;
  console.log(same ? 'boss-eyes: the eyes are where the art has them' : 'boss-eyes: the art moved, run node tools/world-art/boss-eyes.mjs');
  process.exit(same ? 0 : 1);
}
writeFileSync(OUT, text);
console.log('boss-eyes: ' + Object.keys(all).length + ' bosses, ' + text.length + ' bytes');
