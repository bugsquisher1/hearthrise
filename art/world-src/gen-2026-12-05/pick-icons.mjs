// node pick-icons.mjs <outdir> : the server does not always return candidates in slot order (a row can shift), so each call's
// candidates are clustered by look (k-medoids on an 8x8 colour thumbnail, k = ids), each cluster is given the id most of its slots
// asked for (greedy on the vote table), and the id's pick is its cluster's largest candidate with clear 4x4 corners (the frame's
// cut corners). -> <outdir>/picks/<id>.png and note.json picks. Manual overrides live in note.json "override": { id: "group cNN" }.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { decodePNG, join } from './plx.mjs';
const out = process.argv[2];
const note = JSON.parse(readFileSync(join(out, 'note.json'), 'utf8'));
mkdirSync(join(out, 'picks'), { recursive: true });
note.picks = {};
function feat(im) {
  const f = new Float64Array(8 * 8 * 4), sx = im.width / 8, sy = im.height / 8;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    const s = (y * im.width + x) * 4, a = im.data[s + 3] / 255, d = ((y / sy | 0) * 8 + (x / sx | 0)) * 4;
    f[d] += im.data[s] * a; f[d + 1] += im.data[s + 1] * a; f[d + 2] += im.data[s + 2] * a; f[d + 3] += 255 * a;
  }
  return f;
}
const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s); };
for (const [g, c] of Object.entries(note.calls)) {
  if (!c.ids || !existsSync(join(out, g))) continue;
  const n = c.ids.length, per = Math.floor((c.slots_n || 64) / n), N = c.slots_n || 64;
  const cand = [];
  for (let i = 0; i < N; i++) {
    const f = join(out, g, 'c' + String(i).padStart(2, '0') + '.png'); if (!existsSync(f)) continue;
    const im = decodePNG(readFileSync(f)); let op = 0, corner = 0, x0 = 999, x1 = -1, y0 = 999, y1 = -1;
    for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 0) {
      op++; if (Math.min(x, im.width - 1 - x) + Math.min(y, im.height - 1 - y) < 4) corner++;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    cand.push({ i, f, op, corner, score: op - 50 * corner, wh: im.width, fill: Math.round(100 * Math.max(x1 - x0 + 1, y1 - y0 + 1) / im.width), v: feat(im), want: i < per * n ? i % n : -1 });
  }
  // k-medoids, farthest-point start
  let med = [cand[0]];
  while (med.length < n) med.push(cand.reduce((b, x) => (Math.min(...med.map((m) => dist(m.v, x.v))) > Math.min(...med.map((m) => dist(m.v, b.v))) ? x : b)));
  let lab = [];
  for (let it = 0; it < 15; it++) {
    lab = cand.map((x) => med.reduce((bi, m, k) => (dist(m.v, x.v) < dist(med[bi].v, x.v) ? k : bi), 0));
    med = med.map((m, k) => { const mem = cand.filter((_, j) => lab[j] === k); if (!mem.length) return m; return mem.reduce((b, x) => (mem.reduce((s, y) => s + dist(x.v, y.v), 0) < mem.reduce((s, y) => s + dist(b.v, y.v), 0) ? x : b)); });
  }
  const votes = Array.from({ length: n }, () => new Array(n).fill(0));
  cand.forEach((x, j) => { if (x.want >= 0) votes[lab[j]][x.want]++; });
  const idOf = new Array(n).fill(-1), used = new Set();
  const pairs = []; for (let k = 0; k < n; k++) for (let w = 0; w < n; w++) pairs.push([votes[k][w], k, w]);
  pairs.sort((a, b) => b[0] - a[0]);
  for (const [v, k, w] of pairs) if (idOf[k] < 0 && !used.has(w) && v > 0) { idOf[k] = w; used.add(w); }
  for (let w = 0; w < n; w++) {
    const id = c.ids[w], k = idOf.indexOf(w);
    const ov = note.override?.[id];
    let best;
    if (ov) { const [og, oc] = ov.split(' '); best = { f: join(out, og, oc + '.png'), i: +oc.slice(1), wh: '?', fill: '?', op: '?', manual: true }; }
    else {
      const mem = cand.filter((_, j) => lab[j] === k);
      if (!mem.length) { let asked = cand.filter((x, j) => x.want === w && (idOf[lab[j]] < 0)); if (!asked.length) asked = cand.filter((x) => x.want === w); const m = asked.reduce((b, x) => (asked.reduce((s, y) => s + dist(x.v, y.v), 0) < asked.reduce((s, y) => s + dist(b.v, y.v), 0) ? x : b)); m.votes = 'fallback: the typical of its ' + asked.length + ' asked slots,'; m.size = 0; mem.push(m); best = m; }
      if (!best) { best = mem.reduce((b, x) => (x.score > b.score ? x : b)); best.votes = votes[k][w]; best.size = mem.length; }
    }
    copyFileSync(best.f, join(out, 'picks', id + '.png'));
    note.picks[id] = best.manual ? `${ov} (by eye)` : `${g} c${String(best.i).padStart(2, '0')} (cluster of ${best.size}, ${best.votes} asked for it; ${best.wh}px, fill ${best.fill}%${best.corner ? ', corner px ' + best.corner : ''})`;
  }
}
writeFileSync(join(out, 'note.json'), JSON.stringify(note, null, 1));
console.log(Object.keys(note.picks).length, 'picks', Object.entries(note.picks).filter(([, v]) => v.startsWith('NONE')).map(([k]) => k).join(' '));
