// tools/lib/discord-art.mjs — THE PICTURES THE DISCORD BOT DRAWS WITH (services/discord-bot/picture.js), cut from the game's own art at deploy time.
//
// Every hero look the game can draw, standing and facing front, with its dye mask; every boss the feed names; every item's 32 px icon; one piece of
// the Hearth square. Cut from the shipped sheets (assets/world, assets/icons-bundle/pixel, assets/brand), so new art needs no second file, and
// packed as palette and index bytes in one deflated block. Never committed.
// mutant-anchors: none — a library; tests/discord-bot.mjs plays it
import { deflateSync } from 'node:zlib';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crop, decodePNG } from '../world-art/png.mjs';
import { ATLAS_SETS, MASK_SETS } from '../../src/data/world/atlas-sets.js';
import { openManifest, sheetOf } from '../../src/data/world/art-budget.js';
import { HUNT_ART_ALIAS, HUNT_WALK_ART } from '../../src/data/monster-art.js';
import { OUTFITS, OUTFIT_VERSIONS } from '../../src/data/hunt-outfits.js';
import { DYE_COUNT } from '../../src/data/outfits.js';
import { FIGURE } from '../../src/render/outfit-sprite.js';
import { ITEMS } from '../../src/data/items.js';
import { openManifest } from '../../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), WORLD = join(ROOT, 'assets', 'world');
const HEARTH = [412, 424, 200, 120];   // of assets/brand/hearth-square.png: the fire and the steps before it

const sheets = new Map();
const png = (file) => { if (!sheets.has(file)) sheets.set(file, decodePNG(readFileSync(file))); return sheets.get(file); };
const manifest = (set) => openManifest(JSON.parse(readFileSync(join(WORLD, `atlas-${set}.json`), 'utf8'))).sprites;

/* the first standing frame that faces front */
function standing(set, row, box) {
  const at = row.anims && row.anims.idle && row.anims.idle.dirs && row.anims.idle.dirs.s;
  if (!at || !at.length) return null;
  const [x, y] = at[0], [bx, by, w, h] = box || [0, 0, ...row.frame];
  return crop(png(join(WORLD, `atlas-${sheetOf(set, row.page)}.png`)), x + bx, y + by, w, h);
}
function trimmed(img) {
  let x0 = img.width, y0 = img.height, x1 = 0, y1 = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (img.data[(y * img.width + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  return x1 > x0 ? crop(img, x0, y0, x1 - x0, y1 - y0) : null;
}

/** `{ index: { key: [width, height, colors] } in order, data: base64 }`: keys `hero:<sprite>`, `mask:<sprite>`, `boss:<id>`, `item:<id>`, `hearth`. */
export function discordArt(bosses) {
  const index = {}, parts = [];
  const add = (key, img) => {
    if (!img || index[key]) return;
    const seen = new Map(), dots = Buffer.alloc(img.width * img.height), wide = [];
    for (let i = 0; i < dots.length; i++) {
      const p = i * 4;
      if (img.data[p + 3] < 128) continue;   // index 0 is nothing
      const c = (img.data[p] << 16) | (img.data[p + 1] << 8) | img.data[p + 2];
      if (!seen.has(c)) { seen.set(c, seen.size + 1); wide.push(c); }
      dots[i] = seen.get(c);
    }
    if (seen.size > 255) throw new Error(`${key}: ${seen.size} colors, 255 at most`);
    index[key] = [img.width, img.height, seen.size];
    parts.push(Buffer.from(wide.flatMap((c) => [c >> 16, (c >> 8) & 255, c & 255])), dots);
  };
  const looks = new Set([...Object.values(OUTFITS), ...Object.values(OUTFIT_VERSIONS).flatMap((v) => Object.values(v))]);
  const drawnAs = new Map(bosses.map((id) => [id, [id, HUNT_ART_ALIAS[id], HUNT_WALK_ART[id]].filter(Boolean)]));
  for (const set of [...ATLAS_SETS, ...Object.keys(MASK_SETS)].filter((s, i, all) => all.indexOf(s) === i)) {
    const sprites = manifest(set);
    for (const [id, row] of Object.entries(sprites)) {
      const look = id.replace(/_mask$/, '');
      if (looks.has(look)) add((look === id ? 'hero:' : 'mask:') + look, standing(set, row, FIGURE));
    }
    for (const [boss, names] of drawnAs) for (const n of names) if (sprites[n] && !index['boss:' + boss]) { const img = standing(set, sprites[n]); if (img) add('boss:' + boss, trimmed(img)); }
  }
  for (const id of Object.keys(ITEMS)) { const file = join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items', id + '.png'); if (existsSync(file)) add('item:' + id, decodePNG(readFileSync(file))); }
  add('hearth', crop(png(join(ROOT, 'assets', 'brand', 'hearth-square.png')), ...HEARTH));
  const tokens = readFileSync(join(ROOT, 'src', 'styles', 'tokens.css'), 'utf8');
  const dyes = Array.from({ length: DYE_COUNT }, (_, i) => new RegExp(`--dye-${i}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokens)[1]);
  return { index, dyes, data: deflateSync(Buffer.concat(parts), { level: 9 }).toString('base64') };
}
