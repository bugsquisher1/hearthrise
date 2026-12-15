// ground-tiles-get.mjs <gid> (0 gens): for every tileset in <gid>/note.json, GET /tilesets/{id} -> <gid>/tiles/<id>.json (the format
// port-pixellab paint reads) and <gid>/tiles/<id>/wang_<NWNENWSE>.png (1 = upper).
import { get } from './plx.mjs'; import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const G = process.argv[2], n = JSON.parse(readFileSync(`${G}/note.json`, 'utf8')).calls; mkdirSync(`${G}/tiles`, { recursive: true });
for (const [k, c] of Object.entries(n)) { if (!c.tileset || existsSync(`${G}/tiles/${c.tileset}.json`)) continue; const j = await get(`/tilesets/${c.tileset}`); writeFileSync(`${G}/tiles/${c.tileset}.json`, JSON.stringify(j));
  mkdirSync(`${G}/tiles/${c.tileset}`, { recursive: true }); for (const t of j.tileset.tiles) writeFileSync(`${G}/tiles/${c.tileset}/wang_${['NW', 'NE', 'SW', 'SE'].map((q) => (t.corners[q] === 'upper' ? 1 : 0)).join('')}.png`, Buffer.from(t.image.base64, 'base64'));
  console.log(k, c.tileset, JSON.stringify(j.metadata?.terrain_ids)); }
