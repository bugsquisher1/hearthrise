#!/usr/bin/env node
// tests/weapon-glow.mjs — GL-1: the weapon glow's colours are palette entries, its rings are 1 px on empty pixels only, it finds a weapon
// in every sample hero's frames, and the dev flag is local-only.
// ci-step: client-guards | Weapon glow - palette rings around each sample weapon, dev flag local only
// ci-run: node tests/weapon-glow.mjs
import fs from 'node:fs';
import { decodePNG } from '../tools/world-art/png.mjs';
import { PALETTE_RGB } from '../src/data/world/palette.js';
import { WEAPON_SILHOUETTE, weaponPixels, glowRings, devGlowTier } from '../src/data/world/weapon-glow-art.js';
import { WEAPON_GLOW } from '../src/data/hall-works.js';

const bad = [];
const pal = new Set(Object.values(JSON.parse(fs.readFileSync('art/world/palette.json', 'utf8')).ramps).flat().map((h) => parseInt(h.slice(1), 16)));
for (const g of WEAPON_GLOW.gold) {
  const r = PALETTE_RGB.weaponGlow[g.color];
  if (!r || r.length !== 2) bad.push('no ring pair for the gold tier ' + g.color);
  else for (const v of r) if (!pal.has(v)) bad.push(g.color + ' ring colour off the palette: ' + v.toString(16));
}
for (const [id, row] of Object.entries(WEAPON_SILHOUETTE)) for (const h of row.colors) if (!pal.has(parseInt(h.slice(1), 16))) bad.push(id + ' weapon colour off the palette ' + h);

const m = JSON.parse(fs.readFileSync('assets/world/atlas-heroes.json', 'utf8'));
const img = decodePNG(fs.readFileSync('assets/world/atlas-heroes.png'));
for (const [id, row] of Object.entries(WEAPON_SILHOUETTE)) {
  let lit = 0, frames = 0;
  for (const [x, y] of Object.values(m.sprites[id].anims.idle.dirs).flat()) {
    const px = new Uint8ClampedArray(64 * 64 * 4);
    for (let j = 0; j < 64; j++) px.set(img.data.subarray(((y + j) * img.width + x) * 4, ((y + j) * img.width + x + 64) * 4), j * 256);
    const rings = glowRings(px, 64, 64, weaponPixels(px, 64, 64, row));
    let n = 0;
    for (let p = 0; p < 4096; p++) if (rings[p]) { n++; if (px[4 * p + 3] >= 128) bad.push(id + ' ring painted over the hero'); }
    frames++; if (n >= 6) lit++;
  }
  if (lit < frames * 0.75) bad.push(id + ': a glow in only ' + lit + ' of ' + frames + ' idle frames');
}
/* a synthetic blade: a 1 px line in the open gets a ring of exactly its 4-neighbours */
{
  const px = new Uint8ClampedArray(16 * 16 * 4), wp = new Uint8Array(256);
  for (let x = 4; x < 12; x++) { const p = 8 * 16 + x; px[4 * p + 3] = 255; wp[p] = 1; }
  const r = glowRings(px, 16, 16, wp);
  const inner = [...r].filter((v) => v === 1).length;
  if (inner !== 18) bad.push('a 8 px blade should get an 18 px ring, got ' + inner);
}
if (devGlowTier('?glow=ember', 'hearthrise.example') !== null) bad.push('the dev flag works off a local host');
if (devGlowTier('?glow=ember', '127.0.0.1') !== 'ember' || devGlowTier('?glow=gold', 'localhost') !== null) bad.push('the dev flag reads wrong');
if (bad.length) { console.error('weapon-glow RED\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('weapon-glow green: ' + Object.keys(WEAPON_SILHOUETTE).length + ' sample weapons, 2 gold tiers on the palette');
