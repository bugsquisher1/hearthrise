#!/usr/bin/env node
// tests/weapon-glow.mjs — GL-1: the weapon glow's colours are palette entries, its rings are 1 px on empty pixels only, and it rings the weapon
// its outfit's WEAPON KEY paints (`<sprite>_weapon`, set hunt-weapons: tools/world-art/weapon-masks.mjs) and nothing a colour or a thin shape would
// guess: the druid's staff behind the body, the ranger's small bow, no ring on a weapon hidden behind the body, none on the knight's boots.
// Every outfit has a key or a reason it has none; the dev flag is local-only.
// ci-step: client-guards | Weapon glow - rings follow the weapon key, palette colours, dev flag local only
// ci-run: node tests/weapon-glow.mjs
import fs from 'node:fs';
import { decodePNG } from '../tools/world-art/png.mjs';
import { PALETTE_RGB } from '../src/data/world/palette.js';
import { weaponPixels, glowRings } from '../src/data/world/weapon-glow-art.js';
import { devGlowOf } from '../src/world/weapon-glow-door.js';
import { WEAPON_GLOW } from '../src/data/hall-works.js';
import { WEAPON_KEY } from '../src/data/outfits.js';
import { OUTFITS } from '../src/data/hunt-outfits.js';
import { WEAPON_SETS, HERO_SETS, weaponSetOf } from '../src/data/world/atlas-sets.js';
import { NO_WEAPON } from '../tools/world-art/weapon-masks.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const bad = [];
const pal = new Set(Object.values(JSON.parse(fs.readFileSync('art/world/palette.json', 'utf8')).ramps).flat().map((h) => parseInt(h.slice(1), 16)));
for (const g of WEAPON_GLOW.gold) {
  const r = PALETTE_RGB.weaponGlow[g.color];
  if (!r || r.length !== 2) bad.push('no ring pair for the gold tier ' + g.color);
  else for (const v of r) if (!pal.has(v)) bad.push(g.color + ' ring colour off the palette: ' + v.toString(16));
}

const atlas = (set) => ({ m: openManifest(JSON.parse(fs.readFileSync('assets/world/atlas-' + set + '.json', 'utf8'))), img: decodePNG(fs.readFileSync('assets/world/atlas-' + set + '.png')) });
const hero = Object.fromEntries(HERO_SETS.map((s) => [s, atlas(s)]));   // every hero set, the wardrobe's four too
const keys = Object.fromEntries(Object.keys(WEAPON_SETS).map((s) => [s, atlas(s)]));
const frame = (a, [x, y]) => {
  const px = new Uint8ClampedArray(64 * 64 * 4);
  for (let j = 0; j < 64; j++) px.set(a.img.data.subarray(((y + j) * a.img.width + x) * 4, ((y + j) * a.img.width + x + 64) * 4), j * 256);
  return px;
};
const baseOf = (sprite) => Object.values(hero).find((h) => h.m.sprites[sprite]);
const keyOf = (sprite) => { const set = weaponSetOf(sprite); return set ? { a: keys[set], k: keys[set].m.sprites[sprite + '_weapon'] } : null; };
/** One frame's weapon pixels and its rings, as the glow makes them: { weapon, rings, px }. */
function glowOf(sprite, anim, dir, i) {
  const base = baseOf(sprite), key = keyOf(sprite);
  const px = frame(base, base.m.sprites[sprite].anims[anim].dirs[dir][i]);
  const weapon = weaponPixels(frame(key.a, key.k.anims[anim].dirs[dir][i]), 64, 64);
  return { weapon, rings: glowRings(px, 64, 64, weapon), px };
}
const count = (a) => a.reduce((n, v) => n + (v ? 1 : 0), 0);
const frames = (sprite, anim, dir) => baseOf(sprite).m.sprites[sprite].anims[anim].dirs[dir].map((_, i) => i);

/* every outfit has a weapon key or the reason it carries none, never both */
for (const o of Object.keys(OUTFITS)) {
  const key = keyOf(OUTFITS[o]), has = !!(key && key.k), none = Object.hasOwn(NO_WEAPON, o);
  if (has === none) bad.push(o + (has ? ' has a weapon key and a NO_WEAPON reason' : ' has neither a weapon key nor a NO_WEAPON reason'));
}
/* a ring is 1 px on empty pixels, every key pixel sits on the hero's own pixel, and the weapon shows in half of each idle */
for (const o of Object.keys(OUTFITS)) {
  const sprite = OUTFITS[o];
  if (Object.hasOwn(NO_WEAPON, o)) continue;
  const anims = baseOf(sprite).m.sprites[sprite].anims;
  let lit = 0, shown = 0;
  for (const anim of Object.keys(anims)) for (const dir of Object.keys(anims[anim].dirs)) for (const i of frames(sprite, anim, dir)) {
    const g = glowOf(sprite, anim, dir, i);
    for (let p = 0; p < 4096; p++) {
      if (g.rings[p] && g.px[4 * p + 3] >= 128) { bad.push(sprite + ' ' + anim + '/' + dir + '/' + i + ': ring painted over the hero'); break; }
      if (g.weapon[p] && g.px[4 * p + 3] < 128) { bad.push(sprite + ' ' + anim + '/' + dir + '/' + i + ': weapon key on an empty pixel'); break; }
    }
    if (anim === 'idle') { shown++; if (count(g.rings) >= 6) lit++; }
  }
  if (lit < shown * 0.5) bad.push(sprite + ': a ring in only ' + lit + ' of ' + shown + ' idle frames');
}

/* what a colour or a thin shape would miss, the key has */
for (const [sprite, dir, what] of [['outfit_druid', 'e', 'staff'], ['outfit_druid', 'w', 'staff'], ['outfit_ranger', 'sw', 'bow'], ['outfit_ranger', 'nw', 'bow']]) {
  for (const i of frames(sprite, 'idle', dir)) {
    const n = count(glowOf(sprite, 'idle', dir, i).rings);
    if (n < 6) bad.push(sprite + ' idle/' + dir + '/' + i + ': no ring on its ' + what + ' (' + n + ' px)');
  }
}
/* a weapon fully behind the body gets no ring */
for (const i of frames('outfit_knight', 'idle', 'nw')) if (count(glowOf('outfit_knight', 'idle', 'nw', i).rings)) bad.push('outfit_knight idle/nw/' + i + ': a ring on a sword the body hides');
/* the knight's boots are never the weapon: east, no key on the legs below the belt */
for (const anim of ['idle', 'walk', 'hit']) for (const i of frames('outfit_knight', anim, 'e')) {
  const w = glowOf('outfit_knight', anim, 'e', i).weapon;
  for (let p = 0; p < 4096; p++) if (w[p] && (p % 64) <= 38 && (p >> 6) >= 53) { bad.push('outfit_knight ' + anim + '/e/' + i + ': a boot is keyed as the sword at ' + (p % 64) + ',' + (p >> 6)); break; }
}

/* the key is read exactly: its colour, opaque */
{
  const kpx = new Uint8ClampedArray(4 * 4 * 4);
  kpx.set([...WEAPON_KEY, 255], 0);
  kpx.set([WEAPON_KEY[0] - 1, WEAPON_KEY[1], WEAPON_KEY[2], 255], 4);
  kpx.set([...WEAPON_KEY, 100], 8);
  const w = weaponPixels(kpx, 4, 4);
  if (w[0] !== 1 || w[1] !== 0 || w[2] !== 0 || count(w) !== 1) bad.push('weaponPixels should read only the exact opaque key colour');
}
/* a synthetic blade: a 1 px line in the open gets a ring of exactly its 4-neighbours */
{
  const px = new Uint8ClampedArray(16 * 16 * 4), wp = new Uint8Array(256);
  for (let x = 4; x < 12; x++) { const p = 8 * 16 + x; px[4 * p + 3] = 255; wp[p] = 1; }
  const r = glowRings(px, 16, 16, wp);
  const inner = [...r].filter((v) => v === 1).length;
  if (inner !== 18) bad.push('a 8 px blade should get an 18 px ring, got ' + inner);
}
if (devGlowOf('?glow=ember', 'hearthrise.example') !== null) bad.push('the dev flag works off a local host');
if (devGlowOf('?glow=ember', '127.0.0.1') !== 'ember' || devGlowOf('?glow=Ember!', 'localhost') !== null) bad.push('the dev flag reads wrong');
if (bad.length) { console.error('weapon-glow RED\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('weapon-glow green: ' + (Object.keys(OUTFITS).length - Object.keys(NO_WEAPON).length) + ' weapon keys read, ' + Object.keys(NO_WEAPON).length + ' unarmed outfits, 2 gold tiers on the palette');
