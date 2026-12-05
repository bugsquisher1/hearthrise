// node pick-icons.mjs <outdir> : per id, the candidate with the most opaque pixels and clear 4x4 corners (the Signature frame's
// cut corners, signature-icons.mjs) -> <outdir>/picks/<id>.png; the choice and its fill are written into note.json
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { decodePNG, join } from './plx.mjs';
const out = process.argv[2];
const note = JSON.parse(readFileSync(join(out, 'note.json'), 'utf8'));
mkdirSync(join(out, 'picks'), { recursive: true });
note.picks = note.picks || {};
for (const [g, c] of Object.entries(note.calls)) {
  const n = c.ids.length, per = Math.floor(64 / n);
  for (let k = 0; k < n; k++) {
    let best = null;
    for (let r = 0; r < per; r++) {
      const i = r * n + k, f = join(out, g, 'c' + String(i).padStart(2, '0') + '.png');
      const im = decodePNG(readFileSync(f)); let op = 0, corner = 0, x0 = 99, x1 = -1, y0 = 99, y1 = -1;
      for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) if (im.data[(y * im.width + x) * 4 + 3] > 0) {
        op++; const cx = Math.min(x, im.width - 1 - x), cy = Math.min(y, im.height - 1 - y); if (cx + cy < 4) corner++;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      const score = op - 50 * corner;
      if (!best || score > best.score) best = { i, f, score, op, corner, fill: Math.round(100 * Math.max(x1 - x0 + 1, y1 - y0 + 1) / im.width), wh: im.width };
    }
    copyFileSync(best.f, join(out, 'picks', c.ids[k] + '.png'));
    note.picks[c.ids[k]] = `${g} c${String(best.i).padStart(2, '0')} (${best.wh}px canvas, fill ${best.fill}%, ${best.op} px${best.corner ? ', corner px ' + best.corner : ''})`;
  }
}
writeFileSync(join(out, 'note.json'), JSON.stringify(note, null, 1));
console.log(Object.keys(note.picks).length, 'picks');
