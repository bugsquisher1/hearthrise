// node tileset-save.mjs <tileset id> <outdir> <preview.png> : saves the 16 tiles + metadata, and a x2 preview field laid by corners
import { get, save, decodePNG, encodePNG, createImage, join } from './plx.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const [id, out, prev] = process.argv.slice(2);
const j = await get('/tilesets/' + id); const T = j.tileset;
mkdirSync(out, { recursive: true });
const meta = { id, tile_size: T.tile_size, tiles: [] }, byKey = {};
for (const t of T.tiles) { const f = `wang_${t.id}.png`; save(join(out, f), Buffer.from(t.image.base64, 'base64')); meta.tiles.push({ id: t.id, file: f, corners: t.corners, pattern_4x4: t.pattern_4x4 });
  byKey[['NW', 'NE', 'SW', 'SE'].map((c) => (t.corners[c] === 'upper' ? 1 : 0)).join('')] = decodePNG(Buffer.from(t.image.base64, 'base64')); }
writeFileSync(join(out, 'metadata.json'), JSON.stringify(meta, null, 1));
// field: 12x8 tiles, vertex grid from two blobs
const C = 12, R = 8, ts = T.tile_size.width, k = 2, V = [];
for (let y = 0; y <= R; y++) { V[y] = []; for (let x = 0; x <= C; x++) V[y][x] = ((x - 3.5) ** 2 / 9 + (y - 3) ** 2 / 6 < 1 || (x - 9) ** 2 / 6 + (y - 5.5) ** 2 / 4 < 1) ? 1 : 0; }
const S = createImage(C * ts * k, R * ts * k);
for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
  const im = byKey['' + V[y][x] + V[y][x + 1] + V[y + 1][x] + V[y + 1][x + 1]]; if (!im) continue;
  for (let py = 0; py < ts * k; py++) for (let px = 0; px < ts * k; px++) { const s = ((py / k | 0) * im.width + (px / k | 0)) * 4, d = ((y * ts * k + py) * S.width + x * ts * k + px) * 4; for (let c = 0; c < 4; c++) S.data[d + c] = im.data[s + c]; }
}
save(prev, encodePNG(S)); console.log(Object.keys(byKey).length, 'corner keys ->', prev);
