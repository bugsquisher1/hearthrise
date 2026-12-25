// node finish.mjs [outdir] : the picked candidates (picks.json: item id -> candidate file), centered on 32x32, snapped to the world palette, binary alpha,
// the cut's corner mark stamped on a cut. Writes <outdir>/<id>.png (default ./finished). It never touches the game's own icons.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
import { snapTo } from '../../../tools/world-art/lock.mjs';
import { PALETTE } from '../../../tools/world-art/palette.mjs';
import { markIcon } from '../../../tools/world-art/cut-icons.mjs';
const out = process.argv[2] || 'finished', picks = JSON.parse(readFileSync('picks.json', 'utf8'));
mkdirSync(out, { recursive: true });
for (const [id, file] of Object.entries(picks)) {
  const src = decodePNG(readFileSync(file)), img = createImage(32, 32);
  let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
  const on = (x, y) => src.data[(y * src.width + x) * 4 + 3] >= 128;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const dx = Math.floor((32 - (x1 - x0 + 1)) / 2) - x0, dy = Math.floor((32 - (y1 - y0 + 1)) / 2) - y0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (on(x, y)) {
    const i = (y * src.width + x) * 4, o = ((y + dy) * 32 + x + dx) * 4;
    img.data.set([src.data[i], src.data[i + 1], src.data[i + 2], 255], o);
  }
  const own = snapTo(img, PALETTE), cut = /_(reinforced|fitted|fine|true|heavy)$/.exec(id);
  writeFileSync(`${out}/${id}.png`, encodePNG(cut ? markIcon(own, cut[1]) : own));
}
console.log(Object.keys(picks).length, 'icons finished');
