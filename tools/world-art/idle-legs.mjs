#!/usr/bin/env node
// tools/world-art/idle-legs.mjs — A HERO BREATHES FROM THE WAIST UP (lane/archer-ns-aim 2026-12-07, Tyler on v0.3.4: "the knees bounce").
//
// A hero's idle is a ping-pong of a v3 clip laid on its still (idle-clip.mjs idleFrames). The pick only weighs the feet rows, so the
// clips it took bend the knees from frame to frame: standing still in a hunt the legs pump while the chest barely moves. A standing
// body's legs do not move when it breathes, so every idle frame but the still takes the still's pixels from the knee row down; the
// chest, the arms and the weapon keep the clip's motion. Rows above the knee are untouched, so a frame whose torso rose keeps it.
//
//   node tools/world-art/idle-legs.mjs            rewrite the idle rows of every hero sheet (heroes, farheroes, factionwear, the nine wardrobe sets)
//   node tools/world-art/idle-legs.mjs --check    exit 1 when a sheet's idle legs move (what tests/hunt-scene.mjs SC-31 also reads)
// Then node tools/world-art/build.mjs and tools/world-art/outfit-masks.mjs. Idempotent: a second run writes the same bytes.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG, encodePNG } from './png.mjs';
import { CLASSES } from '../../src/data/world/art-budget.js';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
/* how far above the anchor (the foot row) the knee sits on a 64 px hero frame: the legs of a hero are its bottom 13 rows */
export const KNEE_ROWS = 13;
export const HERO_SHEETS = Object.freeze(['heroes', 'farheroes', 'factionwear', 'wardrobe', 'wardrobe2', 'wardrobe3', 'wardrobe4', 'wardrobe5', 'wardrobe6', 'wardrobe7', 'wardrobe8', 'wardrobe9']);
const FACINGS = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];

/** The idle rows of sidecar `sc` on its sheet: [{ dir, row, n }] (build.mjs framesOf lays anims in order, facings in FACINGS order). */
function idleRows(sc) {
  const out = [];
  let row = 0;
  for (const a of sc.anims) for (const d of FACINGS) {
    if (!a.dirs[d]) continue;
    if (a.name === 'idle') out.push({ dir: d, row, n: a.dirs[d] });
    row++;
  }
  return out;
}

/** The frame a sidecar's sheet is cut in: its class's (a wide body is 96 x 72, not a hero's 64 x 64). */
const frameOf = (sc) => sc.frame || (CLASSES[sc.class] || CLASSES.character).frame;

/** Hold the legs of every idle frame on its still; returns the pixels it changed. */
export function holdLegs(sheet, sc, fw = frameOf(sc)[0], fh = frameOf(sc)[1]) {
  const knee = sc.anchor_px[1] - KNEE_ROWS;
  let moved = 0;
  for (const { row, n } of idleRows(sc)) for (let i = 1; i < n; i++) for (let y = knee; y < fh; y++) for (let x = 0; x < fw; x++) {
    const src = ((row * fh + y) * sheet.width + x) * 4, dst = ((row * fh + y) * sheet.width + i * fw + x) * 4;
    for (let k = 0; k < 4; k++) if (sheet.data[dst + k] !== sheet.data[src + k]) { moved++; sheet.data[dst + k] = sheet.data[src + k]; }
  }
  return moved;
}

/* standing humanoids outside the hero sets whose idle lifted the feet or re-drew the knees (lane/anim-audit 2026-12-07, anim-audit
   [feet]: Lord Krell's west idle came 2 px off the floor, the sweeper's south-west the same, the poachers' north-east stepped): the same 64 px body, the same hold */
export const HELD_FOLK = Object.freeze([['holdkeep', 'lord_krell'], ['townsfolk', 'folk_sweeper'], ['townsfolk', 'folk_market_woman'],
  ['glade', 'glade_poacher'], ['glade', 'rook_poacher'], ['pyrefolk', 'charred_pikeman']]);

/** Every hero sidecar, and HELD_FOLK's: [{ set, file, sc }]. */
export function heroSidecars() {
  const out = [];
  for (const [set, id] of HELD_FOLK) {
    const sc = JSON.parse(readFileSync(join(ROOT, 'art/world', set, id + '.json'), 'utf8'));
    out.push({ set, file: join(ROOT, 'art/world', set, sc.source), sc });
  }
  for (const set of HERO_SHEETS) for (const f of readdirSync(join(ROOT, 'art/world', set)).filter((f) => f.endsWith('.json'))) {
    const sc = JSON.parse(readFileSync(join(ROOT, 'art/world', set, f), 'utf8'));
    if (sc.class === 'character' && sc.anims.some((a) => a.name === 'idle')) out.push({ set, file: join(ROOT, 'art/world', set, sc.source), sc });
  }
  return out;
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  let bad = 0;
  for (const { set, file, sc } of heroSidecars()) {
    const sheet = decodePNG(readFileSync(file));
    const moved = holdLegs(sheet, sc);
    if (!moved) continue;
    bad++;
    console.log((check ? '  ✗ ' : '  ✓ ') + set + '/' + sc.id + ': ' + moved + ' idle leg channel(s) ' + (check ? 'move' : 'held on the still'));
    if (!check) writeFileSync(file, encodePNG(sheet));
  }
  if (check && bad) process.exit(1);
  console.log(check ? 'idle-legs: every hero idle holds its legs' : 'idle-legs: ' + bad + ' sheet(s) written');
}
