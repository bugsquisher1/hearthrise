#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/outfit-masks.mjs — EVERY HERO OUTFIT'S REGION MASK LINES UP WITH ITS FRAMES
//
//   node tests/outfit-masks.mjs             the shipped masks hold
//   node tests/outfit-masks.mjs --selftest  each planted defect is caught by its named rule; the shipped tree is silent
//
// WHY. A dye recolours a frame where its mask frame is keyed (src/render/outfit-sprite.js). A mask one pixel
// off its frame paints a dye onto the floor beside the hero; a key that is not exactly a region colour dyes
// the wrong region or none; a mask that a second run would not redraw is a hand edit nobody can repeat. The
// masks are drawn by script (tools/world-art/outfit-masks.mjs, lane/c-hero-masks 2026-11-05), so each of those
// is a property of the pixels and is checked here, on the atlases that SHIP:
//   OM-1 cover     every outfit (src/data/hunt-outfits.js OUTFITS) is either masked (OUTFIT_MASKS) or HELD with a
//                  reason, never both; a masked outfit's sprite has its <sprite>_mask in the mask set of the hero set its
//                  sheet is in (atlas-hunt-masks for `heroes`, atlas-factionwear-masks for `factionwear`), a held
//                  outfit's has none, and no mask atlas carries anything else; a look drawn in several weapon versions
//                  (OUTFIT_VERSIONS) is masked in every one of its sprites
//   OM-2 align     each mask is laid out like its sprite (frame, anchor, clips, facings, frames per facing), and frame
//                  by frame no mask pixel sits on a transparent pixel of the shipped sprite
//   OM-3 keys      every opaque mask pixel is exactly one of the four region keys (src/data/outfits.js MASK_COLOURS,
//                  BASE_REGIONS order: head, body, legs, feet) with alpha 255; every other pixel has alpha 0
//   OM-4 repeat    two runs of the script write byte-identical files, and the committed sources are a fresh run
//                  (pixels and sidecars)
//   OM-6 armed     every outfit is armed (its <sprite>_weapon, the weapon the hero holds painted WEAPON_KEY, in the weapon set of its
//                  hero set: atlas-hunt-weapons) or unarmed with a reason (weapon-masks.mjs NO_WEAPON), never both; the weapon sheets
//                  follow OM-2 (aligned), OM-3 (the one key colour) and OM-4 (a fresh run), and keep a weapon in some frame
//   OM-7 apart     no wardrobe look's mask pixel sits on a pixel of its weapon key, in any frame: a dye never reaches the weapon the hero holds
//                  (the colour-ruled masks cut the key out, lane/wardrobe-dyes 2026-12-15)
//   OM-5 on need   every hero set (src/data/world/atlas-sets.js HERO_SETS) has its MASK_SETS row, every row masks a hero
//                  set (a worn set whose every look is HELD needs none), and no mask set is in a list the world loads at first open (ATLAS_SETS, LOADED_SETS, GRID_SETS):
//                  the game's first load does not grow
//
// mutant-anchors: none — every --selftest mutant edits an in-memory copy of what it reads
//
// Exit: 0 green · 1 a finding, or a mutant escaped · 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-2, step "Outfit masks - mutation proof"):
//  Hero outfit region masks (dyes, lane c-hero-masks 2026-11-05): every outfit is masked or held with a
//  reason; each mask lines up with its shipped frames (no key on a transparent pixel), holds only the four
//  region keys, is what a second byte-identical run of tools/world-art/outfit-masks.mjs writes, and its set
//  loads on need, never at first open. --selftest plants a shifted mask, a key on the floor, a fifth colour,
//  a half-transparent key, a moved anchor, a forgotten / doubly-listed / missing outfit, a non-repeatable run,
//  hand edits, and the set loaded at first open.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { decodePNG, encodePNG, pixelHash, cloneImage } from '../tools/world-art/png.mjs';
import { spriteFromAtlas } from '../tools/world-art/build.mjs';
import { OUTFIT_MASKS, HELD, ROOT } from '../tools/world-art/outfit-masks.mjs';
import { WEAPON_MASKS, NO_WEAPON } from '../tools/world-art/weapon-masks.mjs';
import { ATLAS_SETS, LOADED_SETS, GRID_SETS, MASK_SETS, WEAPON_SETS, KEY_SETS, HERO_SETS, WORN_SETS } from '../src/data/world/atlas-sets.js';
import { atlasPaths, openManifest } from '../src/data/world/art-budget.js';
import { OUTFITS, OUTFIT_VERSIONS } from '../src/data/hunt-outfits.js';
import { MASK_COLOURS, WEAPON_KEY } from '../src/data/outfits.js';
import { isMain } from './_is-main.mjs';

const SCRIPT = join(ROOT, 'tools/world-art/outfit-masks.mjs');
/* every mask set's source directory; a file's name below is "<mask set>/<file>" */
const SRCS = Object.keys(KEY_SETS).map((set) => [set, 'art/world/' + set]);

/* ── what the rules read ───────────────────────────────────────────────────────────────────────────── */
function atlasOf(set) {
  const p = atlasPaths(set);
  return { manifest: openManifest(JSON.parse(readFileSync(join(ROOT, p.manifest), 'utf8'))), image: decodePNG(readFileSync(join(ROOT, p.image))) };
}
/** Run the script into a fresh directory: Map(file -> bytes). */
function run() {
  const dir = mkdtempSync(join(tmpdir(), 'outfit-masks-'));
  try {
    const r = spawnSync(process.execPath, [SCRIPT, '--out', dir], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('outfit-masks.mjs --out exited ' + r.status + ': ' + (r.stderr || r.stdout));
    const out = new Map();
    for (const [set, src] of SRCS) if (existsSync(join(dir, src))) for (const f of readdirSync(join(dir, src)).sort()) out.set(set + '/' + f, readFileSync(join(dir, src, f)));
    return out;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
function committed() {
  const out = new Map();
  for (const [set, src] of SRCS) if (existsSync(join(ROOT, src))) for (const f of readdirSync(join(ROOT, src)).sort()) out.set(set + '/' + f, readFileSync(join(ROOT, src, f)));
  return out;
}
export function readTree() {
  return {
    outfits: { ...OUTFITS },
    /* every sprite an outfit is drawn with: its own, then its weapon versions (a dye masks each, OM-1) */
    sprites: Object.fromEntries(Object.keys(OUTFITS).map((o) => [o, [...new Set([OUTFITS[o]].concat(Object.values(OUTFIT_VERSIONS[o] || {})))]])),
    masked: Object.keys(OUTFIT_MASKS), held: { ...HELD },
    /* one pair a mask set: the mask atlas and the hero atlas it masks (hunt-masks first: the selftest plants there) */
    pairs: Object.keys(MASK_SETS).map((set) => ({ set, base: MASK_SETS[set], maskAtlas: atlasOf(set), baseAtlas: atlasOf(MASK_SETS[set]) })),
    /* the weapon keys: armed outfits (src/data/world/atlas-sets.js WEAPON_SETS holds their sheets), and the reason each unarmed one has none */
    armed: Object.keys(WEAPON_MASKS), unarmed: { ...NO_WEAPON },
    wpairs: Object.keys(WEAPON_SETS).map((set) => ({ set, base: WEAPON_SETS[set], maskAtlas: atlasOf(set), baseAtlas: atlasOf(WEAPON_SETS[set]) })),
    runs: [run(), run()], committed: committed(),
    sets: { atlas: [...ATLAS_SETS], loaded: [...LOADED_SETS], grid: Object.values(GRID_SETS).flat(), masks: { ...MASK_SETS }, weapons: { ...WEAPON_SETS }, heroes: [...HERO_SETS], worn: { ...WORN_SETS } },
  };
}

/* ── the rules: each returns its findings as strings ───────────────────────────────────────────────── */
function cover(t) {
  const out = [];
  const pairOf = (sprite) => t.pairs.find((p) => p.baseAtlas.manifest.sprites[sprite]) || null;
  const want = new Map(t.pairs.map((p) => [p.set, new Set()]));
  for (const o of Object.keys(t.outfits)) {
    const m = t.masked.includes(o), h = Object.prototype.hasOwnProperty.call(t.held, o);
    if (m && h) out.push(`OM-1 ${o} is both masked and held`);
    if (!m && !h) out.push(`OM-1 ${o} is neither masked nor held (tools/world-art/outfit-masks.mjs)`);
    if (h && !(typeof t.held[o] === 'string' && t.held[o].length > 20)) out.push(`OM-1 ${o} is held with no reason and touch-up`);
    /* each sprite the outfit is drawn with: a look's weapon versions are masked or held together */
    for (const sprite of (t.sprites && t.sprites[o]) || [t.outfits[o]]) {
      const id = sprite + '_mask', pair = pairOf(sprite);
      if (m && !pair) { out.push(`OM-1 ${o} is masked but its sprite ${sprite} is in no hero set with a mask set`); continue; }
      if (m && !pair.maskAtlas.manifest.sprites[id]) out.push(`OM-1 ${o} is masked but atlas-${pair.set} has no ${id}`);
      if (m) want.get(pair.set).add(id);
      for (const p of t.pairs) if (h && p.maskAtlas.manifest.sprites[id]) out.push(`OM-1 ${o} is held but atlas-${p.set} still ships ${id}`);
    }
  }
  for (const p of t.pairs) for (const id of Object.keys(p.maskAtlas.manifest.sprites)) if (!want.get(p.set).has(id)) out.push(`OM-1 atlas-${p.set} carries ${id}, which masks no masked outfit of ${p.base}`);
  return out;
}

/* OM-6: every outfit is armed (a WEAPON_MASKS row and its <sprite>_weapon in the weapon set of its hero set) or unarmed with a reason, never both, and no weapon atlas carries anything else */
function armed(t) {
  const out = [];
  const want = new Map(t.wpairs.map((p) => [p.set, new Set()]));
  for (const o of Object.keys(t.outfits)) {
    const a = t.armed.includes(o), u = Object.prototype.hasOwnProperty.call(t.unarmed, o);
    if (a && u) out.push(`OM-6 ${o} is both armed and unarmed`);
    if (!a && !u) out.push(`OM-6 ${o} is neither armed nor unarmed (tools/world-art/weapon-masks.mjs)`);
    if (u && !(typeof t.unarmed[o] === 'string' && t.unarmed[o].length > 20)) out.push(`OM-6 ${o} is unarmed with no reason`);
    const id = t.outfits[o] + '_weapon', pair = t.wpairs.find((p) => p.baseAtlas.manifest.sprites[t.outfits[o]]) || null;
    if (a && !pair) { out.push(`OM-6 ${o} is armed but its sprite is in no hero set with a weapon set`); continue; }
    if (a && !pair.maskAtlas.manifest.sprites[id]) out.push(`OM-6 ${o} is armed but atlas-${pair.set} has no ${id}`);
    if (a && pair) want.get(pair.set).add(id);
    for (const p of t.wpairs) if (u && p.maskAtlas.manifest.sprites[id]) out.push(`OM-6 ${o} is unarmed but atlas-${p.set} still ships ${id}`);
  }
  for (const p of t.wpairs) {
    for (const id of Object.keys(p.maskAtlas.manifest.sprites)) if (!want.get(p.set).has(id)) out.push(`OM-6 atlas-${p.set} carries ${id}, which keys no armed outfit of ${p.base}`);
    for (const id of want.get(p.set)) {
      if (!p.maskAtlas.manifest.sprites[id]) continue;
      let lit = 0;
      for (const f of spriteFromAtlas(p.maskAtlas.manifest, p.maskAtlas.image, id).frames) for (let i = 3; i < f.img.data.length; i += 4) if (f.img.data[i]) { lit++; break; }
      if (!lit) out.push(`OM-6 ${id} keys no weapon in any frame`);
    }
  }
  return out;
}

const allPairs = (t) => t.pairs.concat(t.wpairs);
const keyKind = (id) => (/_weapon$/.test(id) ? 'weapon' : 'mask');

function align(t) {
  const out = [];
  const shape = (s) => JSON.stringify([s.frame, s.anchor, Object.entries(s.anims).map(([n, a]) => [n, Object.entries(a.dirs).map(([d, l]) => [d, l.length])])]);
  for (const pair of allPairs(t)) for (const id of Object.keys(pair.maskAtlas.manifest.sprites)) {
    const mm = pair.maskAtlas.manifest, bm = pair.baseAtlas.manifest;
    const sprite = id.replace(/_(mask|weapon)$/, '');
    if (!bm.sprites[sprite]) { out.push(`OM-2 ${id}: set ${pair.base} has no sprite ${sprite}`); continue; }
    if (shape(mm.sprites[id]) !== shape(bm.sprites[sprite])) { out.push(`OM-2 ${id} is not laid out like ${sprite} (frame, anchor, clips or frames per facing)`); continue; }
    const masks = spriteFromAtlas(mm, pair.maskAtlas.image, id).frames, frames = spriteFromAtlas(bm, pair.baseAtlas.image, sprite).frames;
    masks.forEach((f, k) => {
      const g = frames[k];
      let off = 0, first = null;
      for (let i = 3; i < f.img.data.length; i += 4) if (f.img.data[i] && !g.img.data[i]) { off++; if (!first) first = [((i - 3) / 4) % f.img.width, Math.floor((i - 3) / 4 / f.img.width)]; }
      if (off) out.push(`OM-2 ${id} ${f.anim}/${f.dir}/${f.i}: ${off} mask pixels on transparent sprite pixels (first at ${first.join(',')})`);
    });
  }
  return out;
}

function keys(t) {
  const out = [], rgb = ([r, g, b]) => (r << 16) | (g << 8) | b;
  const keysets = { mask: new Set(MASK_COLOURS.slice(0, 4).map(rgb)), weapon: new Set([rgb(WEAPON_KEY)]) };
  for (const pair of allPairs(t)) for (const id of Object.keys(pair.maskAtlas.manifest.sprites)) {
    const keyset = keysets[keyKind(id)];
    let bad = 0, partial = 0, first = null;
    for (const f of spriteFromAtlas(pair.maskAtlas.manifest, pair.maskAtlas.image, id).frames) {
      const d = f.img.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] !== 0 && d[i + 3] !== 255) partial++;
        if (d[i + 3] && !keyset.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) { bad++; if (!first) first = `${f.anim}/${f.dir}/${f.i} rgb ${d[i]},${d[i + 1]},${d[i + 2]}`; }
      }
    }
    if (bad) out.push(`OM-3 ${id}: ${bad} pixels are not ${keyKind(id) === 'weapon' ? 'the weapon key' : 'one of the four region keys'} (first ${first})`);
    if (partial) out.push(`OM-3 ${id}: ${partial} partially transparent pixels`);
  }
  return out;
}

function repeat(t) {
  const out = [], [a, b] = t.runs;
  const names = [...new Set([...a.keys(), ...b.keys()])].sort();
  for (const n of names) if (!a.has(n) || !b.has(n) || !a.get(n).equals(b.get(n))) out.push(`OM-4 art/world/${n}: a second run of the script is not byte-identical`);
  for (const n of [...new Set([...a.keys(), ...t.committed.keys()])].sort()) {
    const fresh = a.get(n), have = t.committed.get(n);
    if (!fresh || !have) { out.push(`OM-4 art/world/${n}: ${fresh ? 'a fresh run writes it but it is not committed' : 'committed but a fresh run does not write it'}`); continue; }
    /* a text file is read as git stores it: a CRLF checkout (core.autocrlf on Windows) is the same committed file, so its CRs are not a difference
       (the bytes past that, a space or a digit, still are: the 'a committed sidecar edited by hand' mutant) */
    const lf = (buf) => Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
    const same = n.endsWith('.png') ? pixelHash(decodePNG(fresh)) === pixelHash(decodePNG(have)) : fresh.equals(lf(have));
    if (!same) out.push(`OM-4 art/world/${n}: the committed file is not what a fresh run writes (run node tools/world-art/outfit-masks.mjs)`);
  }
  return out;
}

/* OM-7: a wardrobe look's dye never reaches its weapon: frame by frame no mask pixel is on a pixel of the outfit's weapon key (the shipped
   sorcerer's and witch's older hand-tuned masks touch theirs in some frames and are not held to it) */
function apart(t) {
  const out = [];
  for (const p of t.pairs.filter((q) => q.base.startsWith('wardrobe'))) for (const id of Object.keys(p.maskAtlas.manifest.sprites)) {
    const sprite = id.replace(/_mask$/, ''), w = t.wpairs.find((q) => q.maskAtlas.manifest.sprites[sprite + '_weapon']);
    if (!w) continue;
    const mf = spriteFromAtlas(p.maskAtlas.manifest, p.maskAtlas.image, id).frames, wf = spriteFromAtlas(w.maskAtlas.manifest, w.maskAtlas.image, sprite + '_weapon').frames;
    let bad = 0, first = null;
    mf.forEach((f, k) => { const g = wf[k]; if (!g) return; for (let i = 3; i < f.img.data.length; i += 4) if (f.img.data[i] && g.img.data[i]) { bad++; first = first || `${f.anim} ${f.dir} ${f.i}`; break; } });
    if (bad) out.push(`OM-7 ${id} keys the weapon in ${bad} frame(s), the first ${first}`);
  }
  return out;
}

function onNeed(t) {
  const out = [];
  const rows = Object.entries(t.sets.masks);
  /* a worn set holding only looks that keep their drawn colors (HELD) masks nothing, so it ships no mask set and must name none */
  const heldSprites = new Set(Object.keys(t.held).flatMap((o) => (t.sprites && t.sprites[o]) || []));
  const plain = new Set(Object.keys(t.sets.worn).filter((h) => t.sets.worn[h].length && t.sets.worn[h].every((sp) => heldSprites.has(sp)) && !rows.some(([, base]) => base === h)));
  for (const h of t.sets.heroes) if (!plain.has(h) && rows.filter(([, base]) => base === h).length !== 1) out.push(`OM-5 MASK_SETS has no single row masking hero set ${h}`);
  for (const [mask, base] of rows) {
    if (!t.sets.heroes.includes(base)) out.push(`OM-5 MASK_SETS row ${mask} masks ${base}, no hero set`);
    for (const [list, sets] of [['ATLAS_SETS', t.sets.atlas], ['LOADED_SETS', t.sets.loaded], ['GRID_SETS', t.sets.grid]]) if (sets.includes(mask)) out.push(`OM-5 ${mask} is in ${list}: it would load on the first open, not on need`);
  }
  for (const [set, base] of Object.entries(t.sets.weapons)) {
    if (!t.sets.heroes.includes(base)) out.push(`OM-5 WEAPON_SETS row ${set} keys ${base}, no hero set`);
    for (const [list, sets] of [['ATLAS_SETS', t.sets.atlas], ['LOADED_SETS', t.sets.loaded], ['GRID_SETS', t.sets.grid]]) if (sets.includes(set)) out.push(`OM-5 ${set} is in ${list}: it would load on the first open, not on need`);
  }
  return out;
}

export const RULES = [cover, armed, align, keys, repeat, apart, onNeed];
export const findings = (t) => RULES.flatMap((r) => r(t));

/* ── --selftest ────────────────────────────────────────────────────────────────────────────────────── */
/* the plants edit the first pair (hunt-masks); `at` names another */
const pairAt = (t, at = 0) => t.pairs[at];
const withPair = (t, at, pair) => ({ ...t, pairs: t.pairs.map((p, i) => (i === at ? pair : p)) });
const withMaskImage = (t, fn, at = 0) => { const p = pairAt(t, at); const image = cloneImage(p.maskAtlas.image); fn(image, p.maskAtlas.manifest); return withPair(t, at, { ...p, maskAtlas: { ...p.maskAtlas, image } }); };
const withMaskManifest = (t, fn, at = 0) => { const p = pairAt(t, at); const m = JSON.parse(JSON.stringify(p.maskAtlas.manifest)); fn(m); return withPair(t, at, { ...p, maskAtlas: { ...p.maskAtlas, manifest: m } }); };
const firstLitFrame = (t, at = 0) => { const p = pairAt(t, at); const id = Object.keys(p.maskAtlas.manifest.sprites)[0]; const f = spriteFromAtlas(p.maskAtlas.manifest, p.maskAtlas.image, id).frames[0]; return { id, f, rect: p.maskAtlas.manifest.sprites[id].anims[f.anim].dirs[f.dir][f.i], frame: p.maskAtlas.manifest.sprites[id].frame }; };
const withWeaponManifest = (t, fn) => { const p = t.wpairs[0]; const m = JSON.parse(JSON.stringify(p.maskAtlas.manifest)); fn(m); return { ...t, wpairs: [{ ...p, maskAtlas: { ...p.maskAtlas, manifest: m } }] }; };
const withWeaponImage = (t, fn) => {
  const p = t.wpairs[0], id = Object.keys(p.maskAtlas.manifest.sprites)[0], sp = p.maskAtlas.manifest.sprites[id];
  const f = spriteFromAtlas(p.maskAtlas.manifest, p.maskAtlas.image, id).frames.find((x) => x.img.data.some((v, k) => k % 4 === 3 && v));
  const image = cloneImage(p.maskAtlas.image);
  fn(image, sp.anims[f.anim].dirs[f.dir][f.i], sp.frame);
  return { ...t, wpairs: [{ ...p, maskAtlas: { ...p.maskAtlas, image } }] };
};
const litPixel = (img, [x0, y0], [w, h]) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y0 + y) * img.width + x0 + x) * 4; if (img.data[i + 3]) return i; } return -1; };

export const SELFTEST_MUTANTS = [
  ['a mask shifted one pixel right', 'OM-2', (t) => withMaskImage(t, (img, m) => {
    for (const sp of Object.values(m.sprites)) for (const a of Object.values(sp.anims)) for (const l of Object.values(a.dirs)) for (const [x0, y0] of l) {
      const [w, h] = sp.frame;
      for (let y = 0; y < h; y++) for (let x = w - 1; x >= 0; x--) { const to = ((y0 + y) * img.width + x0 + x) * 4, from = to - 4; img.data.set(x ? img.data.subarray(from, from + 4) : [0, 0, 0, 0], to); }
    }
  })],
  ['one key painted on the floor beside the hero', 'OM-2', (t) => { const { rect } = firstLitFrame(t); return withMaskImage(t, (img) => { img.data.set([255, 0, 0, 255], (rect[1] * img.width + rect[0]) * 4); }); }],
  ['a fifth colour in a mask', 'OM-3', (t) => { const { rect, frame } = firstLitFrame(t); return withMaskImage(t, (img) => { img.data.set([255, 0, 255], litPixel(img, rect, frame)); }); }],
  ['a key one step off its colour', 'OM-3', (t) => { const { rect, frame } = firstLitFrame(t); return withMaskImage(t, (img) => { img.data[litPixel(img, rect, frame)] ^= 1; }); }],
  ['a half-transparent key', 'OM-3', (t) => { const { rect, frame } = firstLitFrame(t); return withMaskImage(t, (img) => { img.data[litPixel(img, rect, frame) + 3] = 128; }); }],
  ['a mask whose anchor moved', 'OM-2', (t) => withMaskManifest(t, (m) => { const id = Object.keys(m.sprites)[0]; m.sprites[id].anchor = [m.sprites[id].anchor[0] + 1, m.sprites[id].anchor[1]]; })],
  /* the second hero set's masks are held to the same rules */
  ['a faction mask key painted on the floor beside the hero', 'OM-2', (t) => { const at = t.pairs.findIndex((p) => p.base === 'factionwear'); const { rect, frame } = firstLitFrame(t, at);
    return withMaskImage(t, (img) => { const i = litPixel(img, rect, frame); img.data.set([0, 0, 0, 0], i); img.data.set([0, 255, 0, 255], (rect[1] * img.width + rect[0]) * 4); }, at); }],
  ['the faction masks missing from their own mask set', 'OM-1', (t) => { const at = t.pairs.findIndex((p) => p.base === 'factionwear');
    return withMaskManifest(t, (m) => { for (const k of Object.keys(m.sprites)) delete m.sprites[k]; }, at); }],
  ['an outfit neither masked nor held', 'OM-1', (t) => ({ ...t, masked: t.masked.slice(1) })],
  ['a held outfit that still ships a mask', 'OM-1', (t) => ({ ...t, held: { ...t.held, [t.masked[0]]: 'held for the selftest, with a reason long enough' } })],
  ['a held outfit with no reason', 'OM-1', (t) => ({ ...t, held: Object.fromEntries(Object.keys(t.held).map((k) => [k, ''])) })],
  ['a masked outfit missing from the atlas', 'OM-1', (t) => withMaskManifest(t, (m) => { delete m.sprites[Object.keys(m.sprites)[0]]; })],
  ['a masked look whose bow version ships no mask', 'OM-1', (t) => { const at = t.pairs.findIndex((p) => p.base === 'wardrobe5');
    return withMaskManifest(t, (m) => { delete m.sprites.outfit_barrow_king_bow_mask; }, at); }],
  ['a second run one byte different', 'OM-4', (t) => { const b = new Map(t.runs[1]); const [n, buf] = [...b][0]; const c = Buffer.from(buf); c[c.length - 1] ^= 1; b.set(n, c); return { ...t, runs: [t.runs[0], b] }; }],
  ['a committed sidecar edited by hand', 'OM-4', (t) => { const c = new Map(t.committed); const n = [...c.keys()].find((k) => k.endsWith('.json')); c.set(n, Buffer.concat([c.get(n), Buffer.from(' ')])); return { ...t, committed: c }; }],
  ['a committed mask with one pixel repainted', 'OM-4', (t) => {
    const c = new Map(t.committed), n = [...c.keys()].find((k) => k.endsWith('.png')), img = decodePNG(c.get(n));
    const i = img.data.findIndex((v, k) => k % 4 === 3 && v);
    img.data[i - 3] ^= 255;
    return { ...t, committed: new Map([...c, [n, encodePNG(img)]]) };
  }],
  /* the weapon keys (lane/glow-weapon-masks): held to the same rules, with their own colour */
  ['a weapon key painted on the floor beside the hero', 'OM-2', (t) => withWeaponImage(t, (img, rect) => { img.data.set([...WEAPON_KEY, 255], (rect[1] * img.width + rect[0]) * 4); })],
  ['a weapon key in a region colour', 'OM-3', (t) => withWeaponImage(t, (img, rect, frame) => { img.data.set([255, 0, 0], litPixel(img, rect, frame)); })],
  ['a weapon key one step off its colour', 'OM-3', (t) => withWeaponImage(t, (img, rect, frame) => { img.data[litPixel(img, rect, frame) + 2] ^= 1; })],
  ['an outfit neither armed nor unarmed', 'OM-6', (t) => ({ ...t, armed: t.armed.slice(1) })],
  ['an unarmed outfit that still ships a weapon key', 'OM-6', (t) => ({ ...t, unarmed: { ...t.unarmed, [t.armed[0]]: 'unarmed for the selftest, with a reason long enough' } })],
  ['an armed outfit missing from the weapon atlas', 'OM-6', (t) => withWeaponManifest(t, (m) => { delete m.sprites[Object.keys(m.sprites)[0]]; })],
  ['a weapon sheet with no weapon in it', 'OM-6', (t) => withWeaponImage(t, (img) => { img.data.fill(0); })],
  ['the weapon set loaded on the first open', 'OM-5', (t) => ({ ...t, sets: { ...t.sets, atlas: t.sets.atlas.concat([t.wpairs[0].set]) } })],
  ['the mask set loaded on the first open', 'OM-5', (t) => ({ ...t, sets: { ...t.sets, atlas: t.sets.atlas.concat([t.pairs[0].set]) } })],
  ['the mask set unregistered', 'OM-5', (t) => ({ ...t, sets: { ...t.sets, masks: {} } })],
  ['a region key painted on the weapon the hero holds', 'OM-7', (t) => {
    const pi = t.pairs.findIndex((p) => p.base === 'wardrobe2'), p = t.pairs[pi], id = Object.keys(p.maskAtlas.manifest.sprites)[0], sprite = id.replace(/_mask$/, '');
    const w = t.wpairs.find((q) => q.maskAtlas.manifest.sprites[sprite + '_weapon']), wf = spriteFromAtlas(w.maskAtlas.manifest, w.maskAtlas.image, sprite + '_weapon').frames;
    const at = wf.findIndex((f) => f.img.data.some((v, k) => k % 4 === 3 && v)), g = wf[at], i = g.img.data.findIndex((v, k) => k % 4 === 3 && v) / 4;
    const [x0, y0] = p.maskAtlas.manifest.sprites[id].anims[g.anim].dirs[g.dir][g.i], [fw] = p.maskAtlas.manifest.sprites[id].frame;
    return withMaskImage(t, (img) => { img.data.set([255, 0, 0, 255], ((y0 + ((i / fw) | 0)) * img.width + x0 + (i % fw)) * 4); }, pi);
  }],
  ['a hero set with no mask set', 'OM-5', (t) => ({ ...t, sets: { ...t.sets, masks: Object.fromEntries(Object.entries(t.sets.masks).filter(([, b]) => b !== 'factionwear')) } })],
];

function selftest() {
  const t = readTree();
  const clean = findings(t);
  if (clean.length) { console.error('outfit-masks --selftest: harness — the shipped tree is not clean: ' + clean.slice(0, 3).join('; ')); return 2; }
  let escaped = 0;
  for (const [name, rule, plant] of SELFTEST_MUTANTS) {
    const hit = findings(plant(t)).filter((f) => f.startsWith(rule + ' '));
    if (hit.length) console.log(`  ✓ ${name}: caught by [${rule}] (${hit[0].slice(0, 90)})`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [${rule}]`); }
  }
  console.log(escaped ? `outfit-masks --selftest: RED — ${escaped} planted defect(s) escaped` : `outfit-masks --selftest: all ${SELFTEST_MUTANTS.length} planted defects caught; the shipped tree is silent`);
  return escaped ? 1 : 0;
}

if (isMain(import.meta.url)) {
  {
    try {
      if (process.argv.includes('--selftest')) process.exit(selftest());
      const t = readTree();
      const f = findings(t);
      for (const x of f) console.log('  ✗ ' + x);
      const frames = t.pairs.flatMap((p) => Object.values(p.maskAtlas.manifest.sprites)).reduce((n, s) => n + Object.values(s.anims).reduce((m, a) => m + Object.values(a.dirs).reduce((k, l) => k + l.length, 0), 0), 0);
      console.log(f.length ? `outfit-masks: RED — ${f.length} finding(s)` : `outfit-masks: green — ${t.masked.length} outfits masked in ${t.pairs.length} mask sets (${frames} frames), ${Object.keys(t.held).length} held (${Object.keys(t.held).join(', ')}); aligned, four keys only, a second run byte-identical, loaded on need`);
      process.exit(f.length ? 1 : 0);
    } catch (e) {
      console.error('outfit-masks: harness error:', e && e.stack || e);
      process.exit(2);
    }
  }
}
