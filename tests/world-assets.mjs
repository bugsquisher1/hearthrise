#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/world-assets.mjs — THE WORLD'S ART KEEPS ONE SCALE AND STANDS ON THE FLOOR
//
//   node tests/world-assets.mjs             every committed world atlas obeys the budget
//   node tests/world-assets.mjs --selftest  planted defects each trip their named rule
//
// ── WHY ─────────────────────────────────────────────────────────────────────
// The v3 world mockups were liked and then picked apart by the first two people
// who looked closely: a chest and an NPC floated above the floor, shadows came in
// three styles, characters looked huge next to the furniture, the trees looked
// small, and two props were drawn corner-on (isometric) beside a top-down hero.
// Every one of those is a property of the PIXELS, and every one of them was
// invisible in review until a human squinted at a finished scene.
//
// So the rules live in data (src/data/world/art-budget.js, palette.js) and this
// guard measures the atlases that SHIP — not the sources, not a belief about
// them — against those rules: the body size of every class (±10%), the locked
// palette, no partial alpha, the shared 64×64 character anchor, the contact row
// (a solid prop rests ≥ 40% of its width within 2 px of its anchor; legged
// furniture on 2+ spans over 60%), nothing below the anchor beyond a declared
// overhang (a baked shadow is exactly that), no isometric corner, atlas ≤ 2048².
// It also rebuilds every set from art/world/** in memory and fails on drift, so
// an atlas cannot be hand-edited past the pipeline (tools/world-art/build.mjs).
// A sheet ships as indexed colour (beta cost 2026-11-01: the town's six sheets were RGBA, 2,576 KB of a slow phone's first
// minute, for 33-57 colours; indexed, 1,172 KB and the same pixels): a sheet written RGBA is red.
//
// The content contract the world renderer builds against is pinned too: the hunt
// outfits (the hero everywhere, src/session/hero-look.js), the Rat King and every
// monster of the two hunting grounds idle and walk in all eight facings; the town
// has its stations, its crier and its two buildings, the house one piece per room,
// and each reachable map its painted ground.
//
// Every monster on a live hunting ground (HUNT_GROUNDS pockets and packs, HUNTS spawns) must be
// something the renderer can draw through a whole kill: a sprite in a loaded atlas (an id no
// atlas carries is the brown stub box, src/world/stub-atlas.js), idle and walk in all eight
// facings, the blow (`attack`), the fall (`death`) and the held body (`corpse`) in the four
// cardinals, every frame inside its atlas and not blank (rule [live], LIVE_CLIPS). A kill that
// leaves a brown square or a standing monster is red here, not in a player's hunt. Two live monsters
// on the same pixels are red too (rule [twin]): a new name gets a new drawing. A live monster whose
// idle is a still frame is red as well: its loop is at least IDLE_POSES different drawings, in every facing.
//
// ONE STYLE (Tyler 2026-10-18, tools/world-art/style1.mjs): every sidecar of a set
// the renderer loads is style 1 with a style-1 source, no retired pre-style-1 set
// (hero, cellar, town, home) is loaded or left in the tree, no art sits in a set
// nobody loads, and everything a player can reach names a sprite or ground some
// loaded style-1 set carries. --selftest plants each kind of old asset.
//
// --selftest plants the five defects the feedback named into REAL shipped sprites
// — a floated chest, a 50 px hero, an off-palette pixel, a baked shadow, an
// isometric-corner chest — plus an edited atlas pixel (drift), and requires each
// to be caught BY ITS NAMED RULE (and an all-blank effect by [empty]: an effect may
// fade through blank frames, never be blank in all of them); the clean sprites and a palette-preserving
// recolour must stay silent (a guard red on clean art proves nothing).
//
// A BODY AT REST KEEPS ITS FEET PLANTED (Tyler 2026-12-08 on v0.3.4: the town's carter "is just running in place"; rule [step],
// tools/world-art/validate.mjs stepFindings): no upright unit's idle moves one foot against the other off its still, or at rest it
// marches on the spot, a walk cycle with no ground moving under it. tools/world-art/idle-feet.mjs holds such a sheet's legs on its
// still. --selftest lifts one foot of a real character's idle (caught) and bobs the whole body 2 px (silent: no step).
//
// ONE KIT A REGION (Tyler 2026-11-07, tools/world-art/region-kit.mjs, rule [kit]): every hunting ground is claimed by
// one region kit (src/data/world/region-kits.js), places only that kit's props and at most two signature pieces of its
// own (never another ground's), and its painted floor comes from its kit's tile family. --selftest plants each defect.
//
// NOBODY WADES (Tyler 2026-11-14, tools/world-art/crossings.mjs, rule [wet]): on a painted ground, no open tile's foot (the
// unit's contact row) is painted water with no bridge or stepping stone under it. --selftest takes a crossing up and names the
// tile that then wades (the Glade's sluice boards and a ford stone, Wickstead's footbridge and a ford stone, the Thicket's raft, the Drop). The
// borders were redrawn on 2026-11-16 (tools/world-art/seam-grounds.mjs): the banks moved, so each case names the tile that wades
// now, and the Sewer's crossing is a kerbed walkway with no water under it (no case).
//
// A REGION-MASK SET (src/data/world/atlas-sets.js MASK_SETS, the dyes' masks) is never drawn: it is held to
// validateMask (only exact region keys, binary alpha, <sprite>_mask or <sprite>_weapon names) instead of the scale budget and
// palette, its manifest says palette MASK_PALETTE, and every mask names a sprite of the set it masks with the
// same frame, anchor, clips and facings ([mask]). It counts as loaded only while that set is (style 1).
// THE HERO SETS (src/data/world/atlas-sets.js HERO_SETS: `heroes`, and `factionwear` since `heroes` is full): every worn outfit's
// sprite (src/data/hunt-outfits.js OUTFITS) is in one of them, which is all the Character window, the roster and creation load
// (src/render/outfit-sprite.js), and each of them has its mask set; a worn set (WORN_SETS, `factionwear`: fetched only with a hero who
// wears one of its looks, so its manifest is not there to ask) lists exactly the sprites its built manifest carries ([hero-set]).
// --selftest plants a drawn sprite into a mask set, a misnamed mask, a key nudged off its colour, a mask of a
// sprite that does not exist, and a mask set whose base set nobody loads.
//
// PIXELLAB'S 2026-11-11 UPDATE (docs/PIXELLAB_WORKFLOW.md §7). Rule [regrade] (tools/world-art/lock.mjs): a source drawn on
// the palette is never graded, so the lock cannot undo a palette-locked generation (brief 14: the terrain grade moved 91.6%
// of a palette-locked ash a ramp step). Rule [tileset] (tools/world-art/tileset.mjs): a PixelLab tileset reads as our sixteen
// corner tiles, a Tileset Pro set of 25 included. Both are run on brief 14's real pro tileset (art/world-src/gen-2026-11-11/
// ash-palette): it imports `native` and the lock moves none of its pixels. --selftest grades it as terrain, and plants a
// 25-tile set (the sixteen moved on a 4x8 sheet among wall tiles and wall twins), a missing corner, twins the ring cannot
// tell apart, a 64 px tile and a box off the sheet.
//
// EVERY SHEET FITS, EVERY CLIP IS REACHABLE (lane/atlas-split 2026-12-06). A set whose art outgrows one ATLAS_MAX sheet spills onto
// pages (tools/world-art/pack.mjs packPages; art-budget.js MANIFEST `pages`, `page`). Every page is held like a sheet: its PNG is
// there, indexed, its size and pixels are the manifest's and it is at most 2048 square ([atlas-size]); every frame rect of every clip
// and every terrain tile lies inside the page its sprite names, on a page the manifest has ([reach]). --selftest packs a planted set too
// big for one sheet (it must land on pages, each ≤ 2048, every unit whole on one page) and plants a page over the limit, a sprite on a
// page that is not there, a rect off its page and a one-sheet set the build would page ([one-sheet]).
//
// THE STYLE AUDIT'S FIXES (lane/a-style-fix 2026-11-16). Rule [restyle] (tools/world-art/restyle.mjs): a sidecar may repaint
// its locked pixels on the palette (a ramp stepped or clamped, a snapped colour mapped back, the rim given the world's line)
// so a drawing in another hand meets the dominant style. --selftest runs the ops on a planted frame, proves every shipped
// restyle is in its atlas and would drift if dropped, and plants specs that move the line.
//
// mutant-anchors: assets/world/ art/world/ tools/world-art/ src/data/world/ src/data/hunt-outfits.js
//
// Exit: 0 green · 1 a finding, drift, or a mutant escaped · 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-2, step "World art - mutation proof"):
//  World art (lane W2): every committed world atlas keeps one scale and stands
//  on the floor - class body budget, locked palette, shared 64x64 character
//  anchor, contact row, no baked shadow, no isometric corner, atlas <= 2048 -
//  and equals a rebuild of art/world/** (tools/world-art/build.mjs). --selftest
//  plants a floated chest, a 50 px hero, an off-palette pixel, a baked shadow,
//  an iso-corner chest and a hand-edited atlas pixel into real sprites.
// ════════════════════════════════════════════════════════════════════════
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { join, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { decodePNG, encodePNG, encodeSheetPNG, pixelHash, cloneImage, createImage, blit, scaleNearest } from '../tools/world-art/png.mjs';
import { validateSprite, validateMask, validateTerrain, validateAtlasSize, referenceFrames, bodyOf, MASK_PALETTE } from '../tools/world-art/validate.mjs';
import { measureFrame } from '../tools/world-art/measure.mjs';
import { ROOT, ART_DIR, OUT_DIR, checkAll, spriteFromAtlas, terrainFromAtlas, pageImage, readPages, pageFindings } from '../tools/world-art/build.mjs';
import { packPages } from '../tools/world-art/pack.mjs';
import { CLASSES, MANIFEST_VERSION, FACINGS, READABLE } from '../src/data/world/art-budget.js';
import { spawnFloorLuminance, frameRing, contrast } from '../tools/world-art/ring-contrast.mjs';
import { PALETTE_ID, RAMPS } from '../tools/world-art/palette.mjs';
import { restyle, restyleProblems, LINE } from '../tools/world-art/restyle.mjs';
import { isPaintedGround, style1Findings, reachableRefs, codeSets, RETIRED_SETS } from '../tools/world-art/style1.mjs';
import { readSidecars, listSets, setGrid, framesOf } from '../tools/world-art/build.mjs';
/* every set the renderer can load, on any art grid (the sandbox's hd64 set loads on its first entry) */
import { LOADED_SETS as ATLAS_SETS, MASK_SETS, KEY_SETS, HERO_SETS, WORN_SETS } from '../src/data/world/atlas-sets.js';
import { WORLD_MAPS, STAGED_MAPS } from '../src/data/world/maps/index.js';
import { ROOM_LAYOUTS, TROPHY_MOUNT_SPRITES } from '../src/data/world/house-layouts.js';
import { OUTFITS, OUTFIT_VERSIONS } from '../src/data/hunt-outfits.js';
import { HELD } from '../tools/world-art/outfit-masks.mjs';
import { HUNT_INDEX } from '../src/data/hunts.js';
import { HUNT_ART_ALIAS } from '../src/data/monster-art.js';
import { effectIds, DEATH_FX, HIT_FX, PROJECTILE } from '../src/data/hunt-vfx.js';
import { ABILITIES, landsBlow } from '../src/data/abilities.js';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';
import { clipFacing } from '../src/world/core/facing.js';
import { CLIP_RULES } from '../src/hunt-view/clip-hook.js';
import { withWorn } from '../src/render/creature-sprite.js';
/* the OPEN grounds: a staged one (src/data/hunts.js `staged`) is drawn by nobody until its art lands (forest-cave.mjs staged-until-art) */
import { OPEN_GROUNDS as HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
/* ONE KIT A REGION (Tyler 2026-11-07): every hunting ground places its region kit's props and at most two signature pieces */
import { REGION_KITS, SIGNATURE_MAX } from '../src/data/world/region-kits.js';
import { kitFindings } from '../tools/world-art/region-kit.mjs';
/* NOBODY WADES (Tyler 2026-11-14): an open tile is never painted water with no bridge or stone under the feet */
import { wetFootFindings, SEES_WATER } from '../tools/world-art/crossings.mjs';
import { MATERIALS } from '../src/data/world/terrain.js';
import { lock, regradeFinding, paletteLocked, rimLight } from '../tools/world-art/lock.mjs';
import { importTileset, wangTiles, tileRows, keyOf } from '../tools/world-art/tileset.mjs';
import { REGRADE_KEPT } from '../tools/world-art/validate.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

/* ONE STYLE (tools/world-art/style1.mjs): what the renderer loads, what is in the tree, and
   everything a player can reach, read from the shipped data. */
/* every client source that could load an atlas on its own */
function walkJs(dir, out = []) {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    if (f.isDirectory()) { if (f.name !== 'vendor') walkJs(p, out); } else if (/\.(m?js|html)$/.test(f.name)) out.push(p);
  }
  return out;
}
function codeRefs(root) {
  return walkJs(join(root, 'src')).map((f) => ({ file: f.slice(root.length + 1).split(sep).join('/'), sets: codeSets(readFileSync(f, 'utf8')) })).filter((c) => c.sets.length);
}
function style1Input(root = ROOT, over = {}) {
  const built = existsSync(join(root, OUT_DIR)) ? readdirSync(join(root, OUT_DIR)).map((f) => (f.match(/^atlas-(.+)\.json$/) || [])[1]).filter(Boolean) : [];
  const atlasSets = over.atlasSets || ATLAS_SETS;
  const sidecars = {};
  for (const set of listSets(root)) sidecars[set] = readSidecars(root, set);
  return {
    atlasSets, artSets: listSets(root), builtSets: built, sidecars, code: over.code || codeRefs(root), maskSets: over.maskSets || KEY_SETS,
    scripts: existsSync(join(root, 'tools/world-art')) ? readdirSync(join(root, 'tools/world-art')).map((f) => 'tools/world-art/' + f) : [],
    refs: reachableRefs({ maps: over.maps || WORLD_MAPS, layouts: ROOM_LAYOUTS, trophySprites: TROPHY_MOUNT_SPRITES, peerLooks: Object.values(OUTFITS),
      crier: 'npc_crier', outfits: Object.values(OUTFITS), huntIndex: HUNT_INDEX, grounds: HUNT_GROUNDS, artAlias: HUNT_ART_ALIAS }),
  };
}

// What the hunt (W3) and the town/home scenes (W4) are built against. A prop needs
// its one idle frame; a unit every listed clip in all four facings.
const UNIT = ['s', 'e', 'n', 'w'], PROP = ['s'];
const REQUIRED = {
  // the Mill Cellar's three
  giant_rat: { set: 'cellarfolk', class: 'hound', anims: ['idle', 'walk'], dirs: FACINGS },
  slime: { set: 'hunt', class: 'vermin', anims: ['idle', 'walk'], dirs: FACINGS },
  hive_wasp: { set: 'mill', class: 'vermin_flier', anims: ['idle', 'walk'], dirs: FACINGS },
  // Wickstead's rat, wasp and spider, each its own drawing (the live-ground contract checks the blow and fall)
  granary_rat: { set: 'stead', class: 'hound', anims: ['idle', 'walk'], dirs: FACINGS },
  barn_wasp: { set: 'stead', class: 'vermin_flier', anims: ['idle', 'walk'], dirs: FACINGS },
  barn_spider: { set: 'stead', class: 'hound', anims: ['idle', 'walk'], dirs: FACINGS },
  loot_bag: { set: 'mill', class: 'clutter', anims: ['idle'], dirs: PROP },
  // town stations: combat at the mill hatch, gather at the woodpile, artisan at the anvil;
  // the crier speaks from the notice board
  hatch: { set: 'common', class: 'decal', anims: ['idle'], dirs: PROP },
  woodpile: { set: 'common', class: 'fixture', anims: ['idle'], dirs: PROP },
  anvil: { set: 'common', class: 'bulky', anims: ['idle'], dirs: PROP },
  noticeboard: { set: 'common', class: 'fixture', anims: ['idle'], dirs: PROP },
  npc_crier: { set: 'common', class: 'character', anims: ['idle'], dirs: UNIT },
  smithy: { set: 'common', class: 'building', anims: ['idle'], dirs: PROP },
  mill: { set: 'common', class: 'building', anims: ['idle'], dirs: PROP },
  // one piece per house room (kitchen, forge, library, trophy, workshop, shrine) + the bed
  hearth: { set: 'cottage', class: 'fixture', anims: ['idle'], dirs: PROP },
  forge: { set: 'cottage', class: 'fixture', anims: ['idle'], dirs: PROP },
  bookshelf: { set: 'cottage', class: 'fixture', anims: ['idle'], dirs: PROP },
  display_case: { set: 'cottage', class: 'station', anims: ['idle'], dirs: PROP },
  workbench: { set: 'cottage', class: 'station', anims: ['idle'], dirs: PROP },
  altar: { set: 'cottage', class: 'fixture', anims: ['idle'], dirs: PROP },
  bed: { set: 'cottage', class: 'bed', anims: ['idle'], dirs: PROP },
  // the live hunt (src/hunt-view/scene.js) and every walked map's hero (src/session/hero-look.js):
  // every outfit and the Rat King walk in all eight facings
  ...Object.fromEntries(['outfit_knight', 'outfit_berserker', 'outfit_brute', 'outfit_dawnward']
    .map((id) => [id, { set: 'heroes', class: 'character', anims: ['idle', 'walk'], dirs: FACINGS }])),
  // the four that fight from range have a hero set of their own since every outfit took a drawn swing and fall (atlas-sets.js FAR_HEROES)
  ...Object.fromEntries(['outfit_ranger', 'outfit_sorcerer', 'outfit_witch', 'outfit_druid']
    .map((id) => [id, { set: 'farheroes', class: 'character', anims: ['idle', 'walk'], dirs: FACINGS }])),
  rat_king_clan: { set: 'clanboss', class: 'boss', anims: ['idle', 'walk'], dirs: FACINGS },
  // the Millrace Sewer's five, drawn again at one size (2026-12-25); a monster names its drawing in src/data/monster-art.js HUNT_ART_ALIAS
  ...Object.fromEntries([['sewer_rat', 'hound'], ['sewer_slime', 'hound'], ['sewer_spider', 'hound'], ['sewer_bat', 'great_flier'], ['sewer_kobold', 'poled']]
    .map(([id, cls]) => [id, { set: 'sewerfolk', class: cls, anims: ['idle', 'walk'], dirs: FACINGS }])),
  // the Meadowbrook Thicket's wolves and the Coppercap Warrens' goblins (2026-10-18): idle, walk and the
  // blow (choreo.js `attack`) in all eight facings, the fall (`death`) in the four cardinals
  ...Object.fromEntries([['gray_whelp', 'forest', 'vermin'], ['gray_wolf', 'forest', 'beast'], ['briarcoat_wolf', 'forest', 'beast'],
    ['dire_gray', 'forest', 'beast_wide'], ['grayjaw', 'forest', 'miniboss'], ['orchard_boar', 'forest', 'beast_wide'], ['goblin_scavenger', 'warren', 'hound'], ['goblin_skulker', 'warren', 'hound'],
    ['goblin_digger', 'warren', 'hound'], ['hobgoblin_foreman', 'warren', 'brute_wide'], ['chief_coppercap', 'warren', 'champion'],
    /* Mosslight Glade's five (lane b-mosslight-art, 2026-10-22) */
    ['carrion_crow', 'glade', 'great_flier'], ['glade_poacher', 'glade', 'brute'], ['walking_vine', 'glade', 'brute'],
    ['goblin_sluicer', 'glade', 'hound'], ['rook_poacher', 'glade', 'champion'],
    /* Wickstead's Turncoat */
    ['turncoat', 'stead', 'brute']]
    .map(([id, set, cls]) => [id, { set, class: cls, anims: ['idle', 'walk', 'attack'], dirs: FACINGS, also: { death: UNIT } }])),
  // the ground scenery once drawn as gather nodes (cut with the nodes, 2026-11-29; the sprites stay as map props): a full and a spent sprite each
  ...Object.fromEntries([['mb_hollow_oak', 'sapling'], ['mb_hollow_oak_stump', 'wreck'], ['mb_oak_stump', 'wreck'], ['mb_pine_stump', 'decal'],
    ['cw_copper_vein', 'bulky'], ['cw_iron_vein', 'bulky'], ['cw_coal_seam', 'bulky'], ['cw_gold_seam', 'bulky'], ['cw_copper_vein_spent', 'decal'],
    ['cw_iron_vein_spent', 'clutter'], ['cw_coal_seam_spent', 'clutter'], ['cw_gold_seam_spent', 'clutter']]
    .map(([id, cls]) => [id, { set: id.startsWith('mb_') ? 'forest' : 'warren', class: cls, anims: ['idle'], dirs: PROP }])),
};
// every reachable map's ground: one painted style-1 ground each (tools/world-art/port-pixellab.mjs); a ground whose borders
// were redrawn whole (tools/world-art/seam-grounds.mjs) lives in its set's companion floor set when the set is full
const REQUIRED_TERRAIN = { sewer_ground: 'sewer', cellar_ground: 'mill', common_ground: 'common', cottage_ground: 'cottage',
  meadowbrook_ground: 'forest-floor', warrens_ground: 'warren', mosslight_ground: 'glade-floor', wickstead_ground: 'stead-floor' };

// THE LIVE-GROUND CONTRACT: what a kill on a walked ground asks the renderer for. The sprite id is the
// monster id (src/hunt-view/scene.js spriteOf, src/world/choreo.js corpses); the clips are the ones the
// scenes name: idle and walk (every facing), death and the held corpse (the four cardinals; a fall lies in
// the nearest facing it has), and the swing (`attack`) reachable from EVERY facing: the hunt plays a swing
// only on a facing it has or one 45° step round (src/hunt-view/clip-hook.js H2), so a facing with no drawn
// swing that near would stand still on its blow (2026-11-10: the slime's N and the rat king's S are owed,
// their drawn neighbours swing there).
const CARDINALS = ['s', 'e', 'n', 'w'];
const LIVE_CLIPS = [['idle', FACINGS], ['walk', FACINGS], ['death', CARDINALS], ['corpse', CARDINALS]];
const SWING_REACH = CLIP_RULES.reach;
const IDLE_POSES = 3;
/* THE SPRITE A MONSTER WEARS: its own id, or the one its alias names (src/data/monster-art.js HUNT_ART_ALIAS, the scenes' one
   reader: hunt-view/scene.js spriteOf). The rules below judge the drawing the renderer really shows. */
const wornBy = (alias = HUNT_ART_ALIAS) => (id) => (Object.prototype.hasOwnProperty.call(alias, id) ? alias[id] : id);
/** monster id → the grounds whose packs and spawn rows name it. */
function liveMonsters(grounds = HUNT_GROUNDS, hunts = HUNT_INDEX) {
  const out = new Map();
  const add = (id, g) => { if (!out.has(id)) out.set(id, new Set()); out.get(id).add(g); };
  for (const g of Object.values(grounds)) {
    for (const p of g.pockets) for (const s of [...p.spawns, ...(p.pack || [])]) add(s.monster, g.id);
    for (const s of (hunts[g.hunt] || {}).spawns || []) add(s.monster, g.id);
  }
  return out;
}
/** `sprites`: id → { set, sprite } (the shipped manifests); `atlasOf(set, sprite)`: the decoded sheet that sprite of a loaded set is on. */
function liveFindings(monsters, sprites, atlasOf, worn = wornBy()) {
  const out = [];
  for (const [id, where] of monsters) {
    const at = [...where].join(', ');
    const got = sprites[worn(id)];
    if (!got) { out.push(`live: ${id} spawns on ${at} but no loaded atlas carries a sprite "${worn(id)}" (the renderer draws a brown stub box)`); continue; }
    const [fw, fh] = got.sprite.frame, atlas = atlasOf(got.set, got.sprite);
    /* nothing alive is a still frame (ART_DIRECTION section 6): a standing monster plays a loop of at least IDLE_POSES different drawings */
    const idle = got.sprite.anims.idle || { dirs: {} };
    for (const d of FACINGS) {
      const list = idle.dirs[d] || [];
      if (list.length && (!idle.fps || !idle.loop || new Set(list.map(String)).size < IDLE_POSES)) out.push(`live: ${id} (${at}) stands still facing ${d}: its idle is ${new Set(list.map(String)).size} drawing(s) at ${idle.fps || 0} fps, loop ${!!idle.loop}`);
    }
    const swing = got.sprite.anims.attack;
    const drawnSwing = swing ? Object.fromEntries(Object.entries(swing.dirs).filter(([, l]) => l.length)) : {};
    for (const d of FACINGS) {
      if (!clipFacing(drawnSwing, d.length === 2 ? d[0] : d, d.length === 2 ? d : null, SWING_REACH)) out.push(`live: ${id} (${at}) has no attack facing ${d} or within ${SWING_REACH} step of it`);
    }
    for (const [name, dirs] of [['attack', Object.keys(drawnSwing)], ...LIVE_CLIPS]) for (const d of dirs) {
      const list = (got.sprite.anims[name] || { dirs: {} }).dirs[d] || [];
      if (!list.length) { out.push(`live: ${id} (${at}) has no ${name} facing ${d}`); continue; }
      list.forEach(([x, y], i) => {
        if (!atlas || x < 0 || y < 0 || x + fw > atlas.width || y + fh > atlas.height) { out.push(`live: ${id} ${name}/${d}/${i} points outside atlas ${got.set}`); return; }
        let opaque = 0;
        for (let r = 0; r < fh && !opaque; r++) for (let c = 0; c < fw; c++) if (atlas.data[((y + r) * atlas.width + x + c) * 4 + 3] >= 128) { opaque++; break; }
        if (!opaque) out.push(`live: ${id} ${name}/${d}/${i} is a blank frame`);
      });
    }
  }
  return out;
}

/* One drawing under two names (art audit 2026-11-04: the same rat three times from the Cellar to Wickstead): two live monsters whose idle facings are the same pixels. */
function twinFindings(monsters, sprites, atlasOf, worn = wornBy()) {
  const seen = new Map(), out = [];
  for (const id of monsters.keys()) {
    const got = sprites[worn(id)];
    if (!got || !got.sprite.anims.idle) continue;
    const [fw, fh] = got.sprite.frame, atlas = atlasOf(got.set, got.sprite);
    if (!atlas) continue;
    const key = CARDINALS.map((d) => { const [[x, y]] = got.sprite.anims.idle.dirs[d]; let s = ''; for (let r = 0; r < fh; r++) s += Buffer.from(atlas.data.subarray(((y + r) * atlas.width + x) * 4, ((y + r) * atlas.width + x + fw) * 4)).toString('latin1'); return s; }).join('|');
    if (seen.has(key)) out.push(`twin: ${id} and ${seen.get(key)} are one drawing under two names`);
    else seen.set(key, id);
  }
  return out;
}

/* [ring] READABLE (ART_DIRECTION section 4, src/data/world/art-budget.js READABLE): on a ground of a held region kit, every live
   monster's four cardinal idle stills read READABLE.ring:1 against the floor under the map's spawn tiles (ring-contrast.mjs).
   `floorOf(groundId)` is that floor's median luminance (null: the ground has no painted floor or no map, which [kit] names). */
function ringFindings(monsters, sprites, atlasOf, floorOf, worn = wornBy(), kits = READABLE.kits, min = READABLE.ring) {
  const held = new Set(kits.flatMap((k) => Object.keys((REGION_KITS[k] || {}).grounds || {})));
  const out = [];
  for (const [id, where] of monsters) {
    const got = sprites[worn(id)];
    if (!got) continue;
    const atlas = atlasOf(got.set, got.sprite);
    for (const g of where) {
      if (!held.has(g)) continue;
      const lf = floorOf(g);
      if (lf === null || lf === undefined) continue;
      for (const d of CARDINALS) {
        const at = ((got.sprite.anims.idle || { dirs: {} }).dirs[d] || [])[0];
        const lr = at && atlas ? frameRing(atlas, at, got.sprite.frame) : null;
        const r = lr === null ? 0 : contrast(lr, lf);
        if (r < min) out.push(`ring: ${id} on ${g} facing ${d} reads ${r.toFixed(2)}:1 off its floor (ring ${lr === null ? '-' : lr.toFixed(3)}, floor ${lf.toFixed(3)}), under ${min}:1: lift the body or shade the floor (build.mjs lockOf)`);
      }
    }
  }
  return out;
}
/* [kit] and [wet] read a CLOSED ground too (2026-12-23): read only once open, the Greenfire Smelter's paint faults showed on its opening day */
const GROUND_MAPS = Object.freeze([...WORLD_MAPS, ...STAGED_MAPS]);

/* [wet] on the grounds whose floor shares its water's colours (crossings.mjs BLIND): the pixels can't tell a wade there, so the water of the
   walk mask is pinned to the painting it was drawn with. A repainted ground is looked at, then pinned again with the hash the finding prints. */
const POOLS = Object.freeze({ millrace_sewer: '410e02b15b46591e', cobalt_delvings: '0bb3fbef39b52228', sallow_moss: '0bb3fbef39b52228', unmarked_catacombs: 'c84f39aecdfbe5ff' });   // the zone grounds share one layout
const poolOf = (m) => createHash('sha256').update(m.rows.map((r) => [...r].map((c) => { const t = MATERIALS[m.legend[c]] || {}; return t.solid && t.flat ? '~' : '.'; }).join('')).join('\n')).digest('hex').slice(0, 16);
function wetFindings(maps, atlases, pools = POOLS) {
  const seen = new Map(), out = wetFootFindings({ maps, atlases, materials: MATERIALS, seen });
  for (const m of maps) if (seen.has(m.id) && seen.get(m.id) < SEES_WATER && pools[m.id] !== poolOf(m)) out.push({ rule: 'wet', id: m.id, x: 'pool', y: 'mask', detail: `${m.id}: its floor is painted in its water's colours, and its walk mask's water (${poolOf(m)}) is not the pool it was painted with (${pools[m.id] || 'no pin'})` });
  return out;
}
/** groundId → the median luminance of its map's painted floor under its spawn tiles, from the shipped atlases. */
function floorsOf(atlases, maps = WORLD_MAPS) {
  const terrains = new Map();
  for (const a of atlases) for (const [id, t] of Object.entries(a.manifest.terrain || {})) if (!terrains.has(id)) terrains.set(id, { t, img: pageImage(a.atlas, t), T: a.manifest.T || 32 });
  const memo = new Map();
  return (g) => {
    if (!memo.has(g)) {
      const map = maps.find((m) => m.id === g), ter = map && map.ground && terrains.get(map.ground);
      memo.set(g, ter && ter.t.painted ? spawnFloorLuminance(map, ter) : null);
    }
    return memo.get(g);
  };
}

/* [alias]: a body that wears another's sprite (HUNT_ART_ALIAS) names a unit sprite a loaded set carries, and the Hunts window's
   lineup finds it under the body's own id (src/render/creature-sprite.js withWorn: an empty portrait otherwise). */
function aliasFindings(sprites, alias = HUNT_ART_ALIAS, worn = withWorn) {
  const out = [], units = new Map(Object.entries(sprites).filter(([, s]) => s.sprite.layer === 'unit'));
  const lineup = worn(new Map(units), alias);
  for (const [body, sprite] of Object.entries(alias)) {
    if (!units.has(sprite)) out.push(`alias: ${body} wears "${sprite}", which is no unit sprite of a loaded set`);
    else if (lineup.get(body) !== units.get(sprite)) out.push(`alias: the Hunts window's lineup does not find ${body} under its own id (an empty portrait)`);
  }
  return out;
}

function loadAtlases(root = ROOT) {
  const dir = join(root, OUT_DIR);
  if (!existsSync(dir)) return [];
  /* atlas: the set's decoded pages, page 1 first (pageImage picks a record's own); a page whose file is missing is undefined ([reach]) */
  return readdirSync(dir).filter((f) => /^atlas-.+\.json$/.test(f)).sort().map((f) => {
    const manifest = openManifest(JSON.parse(readFileSync(join(dir, f), 'utf8')));
    return { file: `${OUT_DIR}/${f}`, manifest, atlas: readPages(root, manifest) };
  });
}

/* the sprites of the looks that keep their drawn colors (outfit-masks.mjs HELD): a worn set of these alone masks nothing */
const HELD_SPRITES = new Set(Object.keys(HELD).flatMap((k) => [OUTFITS[k], ...Object.values(OUTFIT_VERSIONS[k] || {})]));
/** [hero-set]: every OUTFITS sprite is a sprite of a hero set, and every hero set but one of HELD_SPRITES alone has a mask set; every worn set (WORN_SETS, fetched on
    need by its sprite ids, the manifest unread until then) is a hero set listing exactly its built manifest's sprites. Strings. */
function heroSetLinks(atlases, outfits = Object.values(OUTFITS), heroSets = HERO_SETS, maskSets = MASK_SETS, wornSets = WORN_SETS, plain = HELD_SPRITES) {
  const out = [];
  for (const id of outfits) {
    const a = atlases.find((x) => !maskSets[x.manifest.set] && x.manifest.sprites[id]);
    if (!a) out.push(`hero-set: ${id} (an OUTFITS sprite) is in no shipped set`);
    else if (!heroSets.includes(a.manifest.set)) out.push(`hero-set: ${id} is in set ${a.manifest.set}, not a hero set (atlas-sets.js HERO_SETS): the Character window would draw it blank`);
  }
  for (const h of heroSets) if (!Object.values(maskSets).includes(h) && !(wornSets[h] && wornSets[h].every((id) => plain.has(id)))) out.push(`hero-set: hero set ${h} has no mask set (atlas-sets.js MASK_SETS)`);
  for (const [set, ids] of Object.entries(wornSets)) {
    if (!heroSets.includes(set)) out.push(`hero-set: worn set ${set} is not a hero set (atlas-sets.js HERO_SETS)`);
    const a = atlases.find((x) => x.manifest.set === set);
    const built = a ? Object.keys(a.manifest.sprites).sort() : [];
    if (JSON.stringify([...ids].sort()) !== JSON.stringify(built)) out.push(`hero-set: worn set ${set} lists ${[...ids].sort().join(', ')} but its manifest carries ${built.join(', ') || 'nothing'} (atlas-sets.js WORN_SETS): a look it leaves out would never load`);
  }
  return out;
}

/** [mask]: every sprite of a mask set names a sprite of the set it masks, in the same layout. Strings. */
function maskLinks(atlases, maskSets = KEY_SETS) {
  const out = [];
  for (const { manifest: m } of atlases) {
    const base = maskSets[m.set];
    if (!base) continue;
    const b = (atlases.find((a) => a.manifest.set === base) || {}).manifest;
    for (const [id, sp] of Object.entries(m.sprites)) {
      const of = b && b.sprites[id.replace(/_(mask|weapon)$/, '')];
      if (!of) { out.push(`mask: ${m.set}/${id} masks no sprite of set ${base}`); continue; }
      const shape = (x) => JSON.stringify([x.frame, x.anchor, Object.entries(x.anims).map(([n, a]) => [n, Object.entries(a.dirs).map(([d, l]) => [d, l.length])])]);
      if (shape(sp) !== shape(of)) out.push(`mask: ${m.set}/${id} is not laid out like ${base}/${id.replace(/_(mask|weapon)$/, '')} (frame, anchor, clips or facings differ)`);
    }
  }
  return out;
}

/** [kit]: the region kits against the shipped maps and the loaded sets (tools/world-art/region-kit.mjs). `over` swaps kits or maps. */
function kitInput(atlases, over = {}) {
  const sprites = {};
  for (const { manifest: m } of atlases) if (!KEY_SETS[m.set]) for (const [id, s] of Object.entries(m.sprites)) sprites[id] = { set: m.set, class: s.class };
  const groundSource = (tid) => {
    const a = atlases.find((x) => x.manifest.terrain[tid]);
    const f = a && join(ROOT, ART_DIR, a.manifest.set, tid + '.json');
    if (!f || !existsSync(f)) return null;
    const sc = JSON.parse(readFileSync(f, 'utf8'));
    return isPaintedGround(sc) ? { byRule: true } : sc.pixellab || {};
  };
  return { kits: over.kits || REGION_KITS, signatureMax: SIGNATURE_MAX, maps: over.maps || GROUND_MAPS, sprites, groundSource,
    loadedSets: ATLAS_SETS, retiredSets: RETIRED_SETS, classes: CLASSES };
}

/** A sheet's bytes are not indexed colour (PNG colour type 3): the finding, or null. */
function encodingFinding(file, bytes) {
  return bytes[25] === 3 ? null : `${file}: [sheet-encoding] PNG colour type ${bytes[25]}, not indexed (3): the same pixels at about twice the bytes (tools/world-art/png.mjs encodeSheetPNG)`;
}

/* ── PIXELLAB 2026-11-11: palette-locked art and Tileset Pro ────────────────────────────────────────────── */
/* brief 14's sample: the one real pro tileset drawn with the sticky palette (100% of its pixels on hr-world-56-v2), and a
   real pro tileset drawn without one (brief 13's ash pair, r3) */
const PRO_LOCKED = 'art/world-src/gen-2026-11-11/ash-palette/1533d45a-5dfb-496b-a63a-565efa4e1845';
const PRO_FREE = 'art/world-src/gen-2026-11-09b/q3-ash-pair1/r3-78845280';
const proSet = (stem) => ({ meta: JSON.parse(readFileSync(join(ROOT, stem + '-metadata.json'), 'utf8')), sheet: decodePNG(readFileSync(join(ROOT, stem + '-sheet.png'))) });
const movedBy = (a, b) => { let n = 0; for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) n++; return n; };

/** The real sets through the reader and the lock. Strings (empty = clean). */
function proTilesetFindings() {
  const out = [];
  const a = importTileset({ id: 'pro_locked', ...proSet(PRO_LOCKED), lower: 'ash', upper: 'scorched' });
  if (a.total !== 16 || Object.keys(a.sidecar.tiles).length !== 16) out.push(`tileset: the palette-locked pro set read as ${Object.keys(a.sidecar.tiles).length} keys of ${a.total} tiles, not 16 of 16`);
  if (a.sidecar.material !== 'native' || !a.sidecar.pixellab.palette_locked) out.push(`regrade: the palette-locked pro set imported as "${a.sidecar.material}", not native`);
  const moved = movedBy(a.image, lock(a.image, a.sidecar.material));
  if (moved) out.push(`regrade: the lock moved ${moved} pixels of a palette-locked import (it must move none)`);
  if (regradeFinding(a.sidecar, a.image, REGRADE_KEPT)) out.push('regrade: a native import of the palette-locked set is still a finding');
  const b = importTileset({ id: 'pro_free', ...proSet(PRO_FREE), lower: 'ash', upper: 'scorched' });
  if (b.sidecar.material !== 'terrain' || paletteLocked(b.image)) out.push(`regrade: a pro set drawn with no palette imported as "${b.sidecar.material}", not its grade class (terrain)`);
  return out;
}

/** Tileset Pro's tall answer built from a real pro set: its sixteen moved onto a 4x8 sheet among five wall tiles and four wall twins. */
function tallSet(stem = PRO_LOCKED) {
  const { meta, sheet } = proSet(stem);
  const rows = tileRows(meta), T = 32;
  const flat = (rgb) => { const im = createImage(T, T); for (let i = 0; i < im.data.length; i += 4) { im.data[i] = rgb[0]; im.data[i + 1] = rgb[1]; im.data[i + 2] = rgb[2]; im.data[i + 3] = 255; } return im; };
  const ring = (c, low) => ({ row_0: [255, 255, 255, 255], row_1: [255, c.NW, c.NE, 255], row_2: [255, c.SW, c.SE, 255], row_3: low });
  const enc = { lower: 0, upper: 1, transition: 2 };
  const num = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, enc[v]]));
  const walls = [['upper', 'upper', 'transition', 'transition'], ['upper', 'lower', 'transition', 'lower'], ['lower', 'upper', 'lower', 'transition'], ['transition', 'transition', 'lower', 'lower'], ['upper', 'transition', 'transition', 'lower']]
    .map(([NW, NE, SW, SE], i) => ({ id: 'w' + i, name: 'wall_' + i, corners: { NW, NE, SW, SE }, pattern_4x4: ring(num({ NW, NE, SW, SE }), [255, 255, 255, 255]), img: flat([200, 0, 200]) }));
  /* a twin: a plain tile's corners, told apart only by what stands under it (the ring's bottom row) */
  const twins = ['wang_3', 'wang_1', 'wang_2', 'wang_12'].map((name, i) => { const t = rows.find((r) => r.name === name); return { id: 't' + i, name: name + '_wall', corners: t.corners, pattern_4x4: ring(num(t.corners), [255, 1, 1, 255]), img: flat([0, 200, 200]) }; });
  const own = rows.map((t) => { const im = createImage(T, T); blit(im, sheet, t.bounding_box.x, t.bounding_box.y, T, T, 0, 0); return { ...t, img: im }; });
  /* twins and walls FIRST, so a reader that takes the first match of a key, or assumes the 4x4 grid, takes a wrong tile */
  const order = [...twins, ...walls, ...own];
  const tall = createImage(4 * T, 8 * T);
  const tiles = order.map(({ img, ...t }, n) => { const x = (n % 4) * T, y = Math.floor(n / 4) * T; blit(tall, img, 0, 0, T, T, x, y); return { ...t, original_position: { col: n % 4, row: n >> 2 }, bounding_box: { x, y, width: T, height: T } }; });
  return { meta: { ...meta, transition_size: 0.5, tileset_data: { ...meta.tileset_data, tiles, total_tiles: 25, terrain_types: ['lower', 'upper', 'transition'], spritesheet_grid: { cols: 4, rows: 8 } } }, sheet: tall };
}

/** EVERY SHEET of a set (its page 1 and its `pages`), against its decoded pages: the PNG is there, its size and pixels are the
    manifest's, it is indexed colour and no bigger than ATLAS_MAX ([atlas-size]). Strings. `readBytes(file)` the committed bytes. */
function sheetFindings(m, pages, readBytes = (f) => readFileSync(join(ROOT, OUT_DIR, f))) {
  const out = [];
  [m, ...(m.pages || [])].forEach((sheet, i) => {
    const img = pages[i], at = i ? ` page ${i + 1} (${sheet.image})` : '';
    if (!img) { out.push(`[reach]${at || ' page 1'}: ${OUT_DIR}/${sheet.image} is not in the tree`); return; }
    if (img.width !== sheet.size[0] || img.height !== sheet.size[1]) out.push(`size${at} ${sheet.size} but the PNG is ${img.width}x${img.height}`);
    if (pixelHash(img) !== sheet.pixels) out.push(`atlas pixels${at} do not match the manifest hash`);
    const enc = encodingFinding(sheet.image, readBytes(sheet.image));
    if (enc) out.push(enc);
    for (const f of validateAtlasSize(sheet.image, img.width, img.height)) out.push(`[${f.rule}] ${f.detail}`);
  });
  return out;
}

/** [reach]: every frame rect of every clip, and every terrain tile, lies inside the page its record names, on a page the set has
    (a record's `page` is 2 .. pages + 1, or absent for page 1). A rect off its sheet draws another sprite's pixels or nothing. Strings. */
function reachFindings(m, pages) {
  const out = [], n = 1 + (m.pages || []).length;
  const sizeOf = (page) => (page === 1 ? m.size : m.pages[page - 2].size);
  const within = (what, r, [w, h], list) => {
    const page = r.page === undefined ? 1 : r.page;
    if (!Number.isInteger(page) || page < 1 || page > n || (r.page !== undefined && page === 1)) { out.push(`[reach] ${what} is on page ${r.page}, but ${m.set} has ${n} page(s)`); return; }
    const [W, H] = sizeOf(page);
    for (const [x, y] of list) if (x < 0 || y < 0 || x + w > W || y + h > H) { out.push(`[reach] ${what} has a rect [${x}, ${y}] outside page ${page} (${W}x${H})`); return; }
  };
  for (const [id, s] of Object.entries(m.sprites || {})) for (const [anim, a] of Object.entries(s.anims)) for (const [d, list] of Object.entries(a.dirs)) within(`${id} ${anim}/${d}`, s, s.frame, list);
  for (const [id, t] of Object.entries(m.terrain || {})) for (const [k, list] of Object.entries(t.tiles)) within(`terrain ${id} ${k}`, t, [m.T, m.T], list);
  return out;
}

/** The pack onto pages, on planted frames: `units` of `count` distinct frames of w x h each. */
function plantedUnits(units, count, w = 64, h = 64) {
  return Array.from({ length: units }, (_, u) => ({ id: 'u' + u, frames: Array.from({ length: count }, (_, i) => {
    const img = createImage(w, h);
    const k = u * count + i;
    for (let b = 0; b < 24; b++) if ((k >> b) & 1) img.data.set([200, 100, 50, 255], ((b >> 3) * w + (b & 7)) * 4);
    img.data.set([1, 2, 3, 255], ((h - 1) * w + w - 1) * 4);
    return { key: `u${u}:${i}`, img };
  }) }));
}

/* COMBAT EFFECTS (lane/art-gen-1209-combat): every effect the hunt table names ships in the vfx set; every monster family that
   can die has its own death burst; every arrow the shop sells flies its own head; a boss's blow, which can land on the whole
   party at once, never hides them (the Rat King's did, 2026-12-25). [own-hit]: every ability that lands a blow has a hit of its own, shared with no
   other (46 shared nine, 2026-12-27), and it leaves the monster in view: past half of the body for two frames at most. Inputs are plain so --selftest can plant. */
const HERO_BOX = [25, 38], COVER_MAX = 0.5;   // a hero's body, art px, and the most of it one frame of that blow may cover
function heroCover(id) {
  const side = JSON.parse(readFileSync(join(ROOT, 'art', 'world', 'vfx', id + '.json'), 'utf8')), im = decodePNG(readFileSync(join(ROOT, 'art', 'world', 'vfx', id + '.png')));
  const [w, h] = side.frame, [bw, bh] = HERO_BOX, x0 = (w - bw) >> 1, y0 = (h - bh) >> 1;
  let most = 0;
  for (let f = 0; f * w < im.width; f++) {
    let n = 0;
    for (let y = Math.max(0, y0); y < Math.min(h, y0 + bh); y++) for (let x = Math.max(0, x0); x < Math.min(w, x0 + bw); x++) if (im.data[(y * im.width + f * w + x) * 4 + 3]) n++;
    most = Math.max(most, n / (bw * bh));
  }
  return most;
}
/* how many frames of effect `id` cover more than COVER_MAX of a body standing at its anchor */
const HIDES_FOR = 2;
function hiddenFrames(id) {
  const side = JSON.parse(readFileSync(join(ROOT, 'art', 'world', 'vfx', id + '.json'), 'utf8')), im = decodePNG(readFileSync(join(ROOT, 'art', 'world', 'vfx', id + '.png')));
  const [w, h] = side.frame, [bw, bh] = HERO_BOX, x0 = side.anchor_px[0] - (bw >> 1), y0 = side.anchor_px[1] - (bh >> 1);
  let hidden = 0;
  for (let f = 0; f * w < im.width; f++) {
    let n = 0;
    for (let y = Math.max(0, y0); y < Math.min(h, y0 + bh); y++) for (let x = Math.max(0, x0); x < Math.min(w, x0 + bw); x++) if (im.data[(y * im.width + f * w + x) * 4 + 3]) n++;
    if (n / (bw * bh) > COVER_MAX) hidden++;
  }
  return hidden;
}
function ownHitFindings({ hits = HIT_FX.ability, strikes = Object.values(ABILITIES).filter(landsBlow).map((a) => a.id), hidden = hiddenFrames,
  flown = readFileSync(join(ROOT, 'src', 'hunt-view', 'blade-dance.js'), 'utf8') } = {}) {
  const out = [], by = {};
  /* a Spirit Blades attack is its blades: each flies its own way and marks what it cuts (hunt-view/blade-dance.js), so it is told apart by that */
  for (const a of strikes) if (!hits[a] && !flown.includes(`'${a}'`)) out.push(`own-hit: ability ${a} lands a blow with no hit effect of its own (hunt-vfx.js HIT_FX.ability)`);
  for (const [a, id] of Object.entries(hits)) (by[id] ||= []).push(a);
  for (const [id, who] of Object.entries(by)) {
    if (who.length > 1) out.push(`own-hit: ${who.join(', ')} share the hit effect ${id}, so none can be told from the others`);
    if (id.startsWith('fx_hit_')) { const n = hidden(id); if (n > HIDES_FOR) out.push(`own-hit: ${id} hides the body it strikes for ${n} frames, at most ${HIDES_FOR}`); }
  }
  return out;
}
function combatFxFindings(seen, { ids = effectIds(), families = [...new Set(Object.values(MONSTERS).map((m) => m.family))].filter((f) => f && f !== 'Dummy'),
  deathFamily = DEATH_FX.family, arrows = Object.keys(ITEMS).filter((k) => ITEMS[k].slot === 'ammo' && k.endsWith('_arrows')), ammo = PROJECTILE.ammo, cover = heroCover(HIT_FX.boss) } = {}) {
  const out = [];
  for (const id of ids) if (!seen[id] || seen[id].set !== 'vfx') out.push(`combat-fx: "${id}" is named by src/data/hunt-vfx.js but is not a sprite of the vfx set`);
  for (const f of families) if (!deathFamily[f]) out.push(`combat-fx: monster family ${f} has no death burst (hunt-vfx.js DEATH_FX.family)`);
  for (const a of arrows) if (!ammo[a]) out.push(`combat-fx: arrow ${a} flies no art of its own (hunt-vfx.js PROJECTILE.ammo)`);
  if (cover > COVER_MAX) out.push(`combat-fx: a boss's blow (${HIT_FX.boss}) covers ${Math.round(cover * 100)}% of the hero it strikes, at most ${COVER_MAX * 100}%`);
  return out;
}

function guard() {
  const fails = [];
  const atlases = loadAtlases();
  if (!atlases.length) fails.push(`no atlases under ${OUT_DIR}/`);
  const seen = {};
  for (const { file, manifest: m, atlas } of atlases) {
    if (m.version !== MANIFEST_VERSION) fails.push(`${file}: manifest version ${m.version}, expected ${MANIFEST_VERSION}`);
    const mask = !!KEY_SETS[m.set];
    const wantPalette = mask ? MASK_PALETTE : PALETTE_ID;
    if (m.palette !== wantPalette) fails.push(`${file}: locked to palette ${m.palette}, ${mask ? 'a mask set is ' : 'the world palette is '}${wantPalette}`);
    for (const f of sheetFindings(m, atlas)) fails.push(`${file}: ${f}`);
    for (const f of reachFindings(m, atlas)) fails.push(`${file}: ${f}`);
    if (atlas.some((x) => !x)) continue;
    /* each set is held to ITS grid's budget (art/world/<set>/_set.json; the base grid without one) */
    const grid = setGrid(ROOT, m.set);
    if (m.T !== grid.T) fails.push(`${file}: manifest T ${m.T}, but set ${m.set} is drawn on the ${grid.id} grid (T ${grid.T})`);
    for (const id of Object.keys(m.sprites)) {
      if (mask) { for (const f of validateMask(spriteFromAtlas(m, atlas, id), grid)) fails.push(`${file}: [${f.rule}] ${f.id}: ${f.detail}`); continue; }
      seen[id] = { set: m.set, sprite: m.sprites[id] };
      for (const f of validateSprite(spriteFromAtlas(m, atlas, id), grid)) fails.push(`${file}: [${f.rule}] ${f.id}: ${f.detail}`);
    }
    for (const id of Object.keys(m.terrain)) for (const f of validateTerrain(terrainFromAtlas(m, atlas, id), grid)) fails.push(`${file}: [${f.rule}] ${f.id}: ${f.detail}`);
  }
  for (const [id, want] of Object.entries(REQUIRED)) {
    const got = seen[id];
    if (!got) { fails.push(`content: no sprite "${id}" in set ${want.set}`); continue; }
    if (got.set !== want.set) fails.push(`content: "${id}" is in set ${got.set}, the renderer loads it from ${want.set}`);
    if (got.sprite.class !== want.class) fails.push(`content: "${id}" is class ${got.sprite.class}, expected ${want.class}`);
    const needs = want.anims.map((a) => [a, want.dirs]).concat(Object.entries(want.also || {}));
    for (const [a, dirs] of needs) for (const d of dirs) if (!got.sprite.anims[a] || !(got.sprite.anims[a].dirs[d] || []).length) fails.push(`content: "${id}" has no ${a} facing ${d}`);
  }
  for (const f of maskLinks(atlases)) fails.push(f);
  for (const f of heroSetLinks(atlases)) fails.push(f);
  const atlasOf = (set, r) => pageImage((atlases.find((a) => a.manifest.set === set) || {}).atlas, r);
  for (const f of liveFindings(liveMonsters(), seen, atlasOf)) fails.push(f);
  for (const f of twinFindings(liveMonsters(), seen, atlasOf)) fails.push(f);
  for (const f of ringFindings(liveMonsters(), seen, atlasOf, floorsOf(atlases))) fails.push(f);
  for (const f of aliasFindings(seen)) fails.push(f);
  for (const f of combatFxFindings(seen)) fails.push(f);
  for (const f of ownHitFindings()) fails.push(f);
  for (const [id, set] of Object.entries(REQUIRED_TERRAIN)) {
    const m = atlases.find((a) => a.manifest.set === set);
    if (!m || !m.manifest.terrain[id]) fails.push(`content: no terrain "${id}" in set ${set}`);
  }
  for (const f of style1Findings(style1Input())) fails.push(`style-1: [${f.rule}] ${f.detail}`);
  for (const f of kitFindings(kitInput(atlases))) fails.push(`kit: [${f.kind}] ${f.detail}`);
  for (const f of wetFindings(GROUND_MAPS, atlases)) fails.push(`map: [wet] ${f.detail}`);
  for (const f of proTilesetFindings()) fails.push(f);
  const { findings, drift } = checkAll(ROOT);
  for (const f of findings) fails.push(`source: [${f.rule}] ${f.id}: ${f.detail}`);
  for (const d of drift) fails.push(`drift: ${d}`);
  return { fails, atlases };
}

// ── mutants ────────────────────────────────────────────────────────────────
const mapFrames = (sp, fn) => ({ ...sp, frames: sp.frames.map((f) => ({ ...f, img: fn(f.img, f) })) });
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function shiftUp(img, dy) {
  const out = createImage(img.width, img.height);
  blit(out, img, 0, 0, img.width, img.height, 0, -dy);
  return out;
}
/* [step]: the foot in the body's right half (the columns right of the anchor, the floor rows) lifted `dy` px, the other left planted */
function liftFoot(img, [ax, ay], dy) {
  const out = cloneImage(img), w = img.width;
  for (let x = ax; x < Math.min(w, ax + 13); x++) for (let y = ay - 12; y <= Math.min(img.height - 1, ay + 4); y++) {
    const to = (y * w + x) * 4, from = ((y + dy) * w + x) * 4;
    for (let c = 0; c < 4; c++) out.data[to + c] = y + dy < img.height ? img.data[from + c] : 0;
  }
  return out;
}
function firstOpaque(img) {
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] === 255) return i;
  return -1;
}
function recolourOne(img, rgb) {
  const out = cloneImage(img);
  const i = firstOpaque(out);
  out.data[i] = rgb[0]; out.data[i + 1] = rgb[1]; out.data[i + 2] = rgb[2];
  return out;
}
function bakeShadow(img, anchorY) {
  /* A style-1 prop's frame ends on its contact row: grow it 4 rows, as an exporter would to fit the shadow. */
  const out = createImage(img.width, Math.max(img.height, anchorY + 5));
  blit(out, img, 0, 0, img.width, img.height, 0, 0);
  const m = measureFrame(img);
  const cx = (m.box.x0 + m.box.x1) / 2 + 2, cy = anchorY + 1, rx = m.box.w / 2 + 1, ry = 3;
  const [r, g, b] = hex('#17141a');
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue;
    const i = (y * out.width + x) * 4;
    if (out.data[i + 3]) continue;
    out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b; out.data[i + 3] = 255;
  }
  return out;
}
// Corner-on: each column rises by half its distance from the centre, so the
// underside becomes the V of a box seen from its corner.
function isoCorner(img) {
  const m = measureFrame(img);
  const cx = (m.box.x0 + m.box.x1) / 2;
  const out = createImage(img.width, img.height);
  for (let x = 0; x < img.width; x++) {
    const up = Math.round(Math.abs(x - cx) * 0.5);
    for (let y = 0; y < img.height; y++) {
      const s = (y * img.width + x) * 4, ty = y - up;
      if (ty >= 0) out.data.set(img.data.subarray(s, s + 4), (ty * img.width + x) * 4);
    }
  }
  return out;
}
// Grow the character until its body measures `target` px, feet kept on the anchor.
function growTo(sp, target) {
  const cls = CLASSES[sp.class];
  const ref = referenceFrames(sp.frames)[0];
  const k = target / bodyOf(cls, measureFrame(ref.img));
  const [ax, ay] = sp.anchor;
  return mapFrames(sp, (img) => {
    const big = scaleNearest(img, k);
    const out = createImage(img.width, img.height);
    blit(out, big, 0, 0, big.width, big.height, Math.round(ax - ax * k), Math.round(ay - ay * k));
    return out;
  });
}

/* a great scythe's blade held clear over the head: a 28 x 7 slab, 2 px of air under it */
function bladeOver(sp) {
  return mapFrames(sp, (img) => {
    const out = cloneImage(img), w = img.width, b = measureFrame(img).box, y1 = Math.max(6, b.y0 - 3);
    for (let y = y1 - 6; y <= y1; y++) for (let x = 18; x < 46; x++) out.data.set([11, 10, 12, 255], (y * w + x) * 4);
    return out;
  });
}

function selftest(atlases) {
  const find = (cls, only) => {
    for (const { manifest: m, atlas } of atlases) if (!KEY_SETS[m.set]) for (const [id, s] of Object.entries(m.sprites)) if (s.class === cls && (!only || id === only)) return spriteFromAtlas(m, atlas, id);
    return null;
  };
  const chest = find('box'), hero = find('character'), fx = find('vfx'), vermin = find('vermin', 'slime') || find('vermin');
  if (!chest || !hero || !fx || !vermin) { console.error('world-assets --selftest: harness — needs a shipped box-class sprite, a character, a vermin and a vfx'); process.exit(2); }
  const ay = chest.anchor[1];
  /* [step] plants into the character's south idle past its still; a breath that lifts the whole body (both feet together) is no step */
  const restS = (f) => f.anim === 'idle' && f.dir === 's' && f.i > 0;
  if (!hero.frames.some(restS)) { console.error('world-assets --selftest: harness — the shipped character ' + hero.id + ' has no south idle past its still'); process.exit(2); }
  const controls = [['clean chest', chest], ['clean hero', hero], ['clean vermin', vermin], ['clean effect (blank frames allowed)', mapFrames(fx, (img, f) => (f.i === 0 ? createImage(img.width, img.height) : img))],
    ['palette-preserving recolour', mapFrames(chest, (img) => recolourOne(img, hex('#0b0a0c')))],
    ['a hero with a wide blade held over the head (the Reaper: the weapon is not body)', bladeOver(hero)],
    ['a resting body that bobs 2 px, both feet together (no step)', mapFrames(hero, (img, f) => (restS(f) ? shiftUp(img, 2) : img))]];
  for (const [name, sp] of controls) {
    const f = validateSprite(sp);
    if (f.length) { console.error(`world-assets --selftest: harness — the ${name} control is not clean: ${f.map((x) => `[${x.rule}] ${x.detail}`).join('; ')}`); process.exit(2); }
  }
  const mutants = [
    ['floated chest (6 px above its anchor)', 'contact', mapFrames(chest, (img) => shiftUp(img, 6))],
    ['50 px hero', 'budget', growTo(hero, 50)],
    ['50 px hero under a blade (the blade hides no tall body)', 'budget', bladeOver(growTo(hero, 50))],
    ['48 px vermin (the class tops out at 40 +10%)', 'budget', growTo(vermin, 48)],
    ['18 px vermin (a cellar critter is not a sewer monster)', 'budget', growTo(vermin, 18)],
    ['off-palette pixel', 'palette', mapFrames(chest, (img) => recolourOne(img, hex('#ff00ff')))],
    ['baked shadow under the chest', 'below-anchor', mapFrames(chest, (img) => bakeShadow(img, ay))],
    ['isometric-corner chest', 'iso-corner', mapFrames(chest, (img) => isoCorner(img))],
    ['an effect with every frame blank', 'empty', mapFrames(fx, (img) => createImage(img.width, img.height))],
    ['a resting body that marches (one foot lifted 2 px in its idle: the carter, Tyler 12-08)', 'step', mapFrames(hero, (img, f) => (restS(f) ? liftFoot(img, hero.anchor, 2) : img))],
  ];
  let escaped = 0;
  for (const [name, rule, sp] of mutants) {
    const rules = new Set(validateSprite(sp).map((f) => f.rule));
    if (rules.has(rule)) console.log(`  ✓ ${name}: caught by [${rule}]`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [${rule}] (rules hit: ${[...rules].join(', ') || 'none'})`); }
  }
  // ONE STYLE: each planted old asset must be caught by its own rule; the shipped input stays silent.
  const clean = style1Findings(style1Input());
  if (clean.length) { console.error('world-assets --selftest: harness — the shipped world is not clean style 1: ' + clean.map((f) => f.detail).join('; ')); process.exit(2); }
  const s1 = (name, rule, input) => {
    const rules = new Set(style1Findings(input).map((f) => f.rule));
    if (rules.has(rule)) console.log(`  ✓ ${name}: caught by [${rule}]`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [${rule}] (rules hit: ${[...rules].join(', ') || 'none'})`); }
  };
  const oldSidecar = (inp) => { const set = inp.atlasSets.find((x) => (inp.sidecars[x] || []).length); const sc = inp.sidecars[set][0];
    inp.sidecars[set] = inp.sidecars[set].concat([{ id: 'barrel_old', class: 'barrel', material: 'wood', source: 'barrel_old.png', pixellab: { tool: 'create_1_direction_object', id: 'b90e189e' } }]);
    return sc; };
  { const inp = style1Input(); oldSidecar(inp); s1('a pre-style-1 sidecar (no style mark) in a loaded set', 's1-source', inp); }
  { const inp = style1Input(); const set = inp.atlasSets[0]; inp.sidecars[set] = inp.sidecars[set].map((sc, i) => (i ? sc : Object.assign({}, sc, { style: 's1', pixellab: undefined, notes: 'hand' }))); s1('a style mark with no style-1 source', 's1-source', inp); }
  /* a drawing script passes an effect only, and only a script that is really here */
  const planted = (o) => { const inp = style1Input(); const set = inp.atlasSets[0]; inp.sidecars[set] = inp.sidecars[set].concat([Object.assign({ id: 'planted', style: 's1', source: 'planted.png' }, o)]); return inp; };
  s1('an effect naming a drawing script that is not in the tree', 's1-source', planted({ class: 'vfx', drawn: 'tools/world-art/no-such-script.mjs' }));
  s1('a world sprite claiming a drawing script', 's1-source', planted({ class: 'barrel', drawn: 'tools/world-art/glance-spark.mjs' }));
  s1('a standing sprite claiming the season\'s script', 's1-source', planted({ class: 'tree', drawn: 'tools/world-art/season-art.mjs' }));
  s1('a standing sprite claiming the flags\' script', 's1-source', planted({ class: 'part', drawn: 'tools/world-art/arena-flags.mjs' }));
  s1('a building claiming the town-life script', 's1-source', planted({ class: 'lot', drawn: 'tools/world-art/town-life.mjs' }));
  /* a floor painted by rule is one of the named, by its own script, and a floor */
  s1('a floor nobody named, claiming a painter', 's1-source', planted({ class: 'terrain', painted: true, drawn: 'tools/world-art/cellar-ground.mjs' }));
  s1('the Cellar\'s floor claiming another script', 's1-source', planted({ id: 'cellar_ground', class: 'terrain', painted: true, drawn: 'tools/world-art/town-life.mjs' }));
  s1('a standing sprite under a painted floor\'s name', 's1-source', planted({ id: 'cellar_ground', class: 'barrel', painted: true, drawn: 'tools/world-art/cellar-ground.mjs' }));
  s1('a twin of art no set carries', 's1-source', planted({ class: 'fixture', drawn: 'tools/world-art/town-life.mjs', of: 'nokit/no_such_sprite' }));
  { const inp = style1Input(); oldSidecar(inp); const set = inp.atlasSets.find((x) => (inp.sidecars[x] || []).some((sc) => sc.id === 'barrel_old'));
    inp.sidecars[set] = inp.sidecars[set].concat([{ id: 'twin_old', class: 'barrel', style: 's1', drawn: 'tools/world-art/town-life.mjs', of: set + '/barrel_old', source: 'twin_old.png' }]);
    s1('a twin of pre-style-1 art', 's1-source', inp); }
  /* a floor variety is style 1 only through what it varies and lays: an old floor, or a decal no set carries, is not */
  { const inp = style1Input(); inp.sidecars.oldkit = [{ id: 'old_floor', class: 'terrain', kind: 'fill', material: 'terrain', source: 'old_floor.png' }];
    const set = inp.atlasSets[0]; inp.sidecars[set] = inp.sidecars[set].concat([{ id: 'planted_variety', class: 'terrain', kind: 'variety', style: 's1', of: 'oldkit/old_floor' }]);
    s1('a variety of a pre-style-1 floor', 's1-source', inp); }
  s1('a variety laying a decal no set carries', 's1-source', planted({ class: 'terrain', kind: 'variety', of: 'common/havora_grass_earth', detail: ['common/no_such_decal'] }));
  { const maps = WORLD_MAPS.map((m) => (m.id === 'mill_cellar' ? Object.assign({}, m, { objects: m.objects.concat([{ id: 'barrel_old', x: 10, y: 6 }]) }) : m));
    s1('an old sprite id placed on a reachable map', 's1-ref', style1Input(ROOT, { maps })); }
  { const maps = WORLD_MAPS.map((m) => (m.id === 'town_common' ? Object.assign({}, m, { ground: 'town_ground' }) : m)); s1('a map on the old town ground', 's1-ref', style1Input(ROOT, { maps })); }
  { const maps = WORLD_MAPS.map((m) => (m.id === 'home_cottage' ? Object.assign({}, m, { buildings: m.buildings.map((b) => Object.assign({}, b, { painted: false, roof: { rect: b.rect, kind: 'roof_wood' } })) }) : m));
    s1('a building drawn with the old wall kit', 's1-ref', style1Input(ROOT, { maps })); }
  s1('the retired hero set loaded again', 's1-retired', style1Input(ROOT, { atlasSets: ATLAS_SETS.concat(['hero']) }));
  { const inp = style1Input(); inp.artSets = inp.artSets.concat(['oldkit']); s1('old art parked in a set nobody loads', 's1-orphan', inp); }
  { const inp = style1Input(); inp.builtSets = inp.builtSets.concat([RETIRED_SETS[0]]); s1('a retired atlas left in assets/world', 's1-retired', inp); }
  s1('a window loading the retired hero atlas itself', 's1-code', style1Input(ROOT, { code: codeRefs(ROOT).concat([{ file: 'src/shell/windows/inventory/doll.js', sets: codeSets("const p = atlasPaths('hero');") }]) }));
  s1('a literal path to a retired atlas', 's1-code', style1Input(ROOT, { code: [{ file: 'src/x.js', sets: codeSets("fetch('assets/world/atlas-town.json')") }] }));
  s1('a mask set whose base set nobody loads', 's1-orphan', style1Input(ROOT, { maskSets: { 'hunt-masks': 'nope' } }));

  // ONE KIT A REGION: the shipped kits and maps are silent; each planted defect is named by its own kind.
  const kitClean = kitFindings(kitInput(atlases));
  if (kitClean.length) { console.error('world-assets --selftest: harness — the shipped grounds are off their kits: ' + kitClean.map((f) => f.detail).join('; ')); process.exit(2); }
  const gh = REGION_KITS.greenhaven;
  const withGh = (g) => ({ ...REGION_KITS, greenhaven: { ...gh, ...g(gh) } });
  const placing = (map, id) => GROUND_MAPS.map((m) => (m.id === map ? { ...m, objects: m.objects.concat([{ id, x: 1, y: 1 }]) } : m));
  const kitCase = (name, kind, over) => {
    const kinds = new Set(kitFindings(kitInput(atlases, over)).map((f) => f.kind));
    if (kinds.has(kind)) console.log(`  ✓ ${name}: caught by [kit] ${kind}`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [kit] ${kind} (kinds hit: ${[...kinds].join(', ') || 'none'})`); }
  };
  kitCase('the Glade placing a Barrow March prop (another region\'s kit)', 'place', { maps: placing('mosslight_glade', 'hf_pikes_fallen') });
  kitCase('Wickstead placing the Warrens\' melting pot (another ground\'s signature)', 'signature', { maps: placing('wickstead', 'cw_melting_pot') });
  kitCase('Wickstead placing a variant of the Sewer\'s signature', 'signature', { maps: placing('wickstead', 'grate_bridge_short') });
  kitCase('a ground with three signature pieces', 'shape', { kits: withGh((k) => ({ grounds: { ...k.grounds, wickstead: { family: 'meadow', signature: ['a_one', 'a_two', 'a_three'] } } })) });
  kitCase('a hunting ground no region claims', 'region', { kits: withGh((k) => ({ grounds: Object.fromEntries(Object.entries(k.grounds).filter(([g]) => g !== 'mosslight_glade')) })) });
  kitCase('the Thicket said to be painted in the sewer family', 'family', { kits: withGh((k) => ({ grounds: { ...k.grounds, meadowbrook_thicket: { family: 'sewer', signature: ['mb_log_bridge'] } } })) });
  kitCase('a closed ground said to be painted in the sewer family', 'family', { kits: withGh((k) => ({ grounds: { ...k.grounds, unmarked_catacombs: { ...k.grounds.unmarked_catacombs, family: 'sewer' } } })) });
  kitCase('a pending piece that a loaded set already carries', 'pending', { kits: withGh(() => ({ pending: ['granary_rat'] })) });
  kitCase('a creature listed as a kit prop', 'piece', { kits: withGh((k) => ({ props: k.props.concat(['gray_wolf']) })) });
  kitCase('a kit that lists a retired set', 'sets', { kits: withGh((k) => ({ sets: k.sets.concat([RETIRED_SETS[0]]) })) });
  const KIT_MUTANTS = 10;

  // NOBODY WADES: the shipped grounds are dry underfoot; each crossing put back the way it shipped before 2026-11-14 is named by [wet].
  const wetOf = (maps, pools) => wetFindings(maps, atlases, pools);
  const wetClean = wetOf(GROUND_MAPS);
  if (wetClean.length) { console.error('world-assets --selftest: harness — a shipped ground already wades: ' + wetClean.slice(0, 3).map((f) => f.detail).join('; ')); process.exit(2); }
  const reworked = (map, fn) => GROUND_MAPS.map((m) => (m.id === map ? { ...m, objects: fn(m.objects.slice()) } : m));
  const wetCase = (name, at, maps, pools) => {
    const hit = wetOf(maps, pools).some((f) => `${f.id} ${f.x},${f.y}` === at);
    if (hit) console.log(`  ✓ ${name}: caught by [wet] at ${at}`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [wet] at ${at}`); }
  };
  wetCase("the Glade's sluice boards on one 75 px span (Tyler 2026-11-14)", 'mosslight_glade 44,21', reworked('mosslight_glade', (o) => o.filter((x) => !(x.id === 'cw_plank_bridge_wide' && x.y === 23))));
  /* the redrawn grounds hold their fords in the paint: a brook tile opened to walking is what a stone taken out was */
  const opened = (map, tx, ty) => GROUND_MAPS.map((m) => (m.id === map ? { ...m, rows: m.rows.map((r, y) => (y === ty ? r.slice(0, tx) + '.' + r.slice(tx + 1) : r)) } : m));
  wetCase("a tile of the Glade's brook opened to walking", 'mosslight_glade 28,19', opened('mosslight_glade', 28, 19));
  wetCase("Wickstead's footbridge taken up", 'wickstead 29,8', reworked('wickstead', (o) => o.filter((x) => x.id !== 'wk_footbridge')));
  wetCase("a tile of Wickstead's brook opened to walking", 'wickstead 31,12', opened('wickstead', 31, 12));
  wetCase("a tile of the Sallow Moss's pool opened to walking", 'sallow_moss pool,mask', opened('sallow_moss', 21, 20));
  wetCase('a ground the pixels cannot judge, with no pool pinned', 'sallow_moss pool,mask', GROUND_MAPS, { ...POOLS, sallow_moss: undefined });
  wetCase("the Thicket's raft taken up", 'meadowbrook_thicket 30,5', reworked('meadowbrook_thicket', (o) => o.filter((x) => !(x.id === 'mb_log_bridge_long' && x.x === 30 && x.y === 5))));
  wetCase("the Warrens' Drop on one span", 'coppercap_warrens 51,21', reworked('coppercap_warrens', (o) => o.filter((x) => !(x.id === 'cw_plank_bridge_wide' && x.y === 23))));
  wetCase("a hot slag tile of the Greenfire Smelter opened to walking", 'greenfire_smelter 36,15', opened('greenfire_smelter', 36, 15));
  const WET_MUTANTS = 9;

  // PIXELLAB 2026-11-11: the real pro sets read clean; a grade on palette-locked art and each bad tileset is named.
  const proClean = proTilesetFindings();
  if (proClean.length) { console.error('world-assets --selftest: harness — the real pro tilesets do not read clean: ' + proClean.join('; ')); process.exit(2); }
  const proCase = (name, rule, hit, control = false) => {
    if (hit) console.log(`  ✓ ${name}: ${control ? 'silent under' : 'caught by'} [${rule}]`);
    else { escaped++; console.log(`  ✗ ${name}: ${control ? 'NOT silent under' : 'NOT caught by'} [${rule}]`); }
  };
  const real = proSet(PRO_LOCKED), flatImport = importTileset({ id: 'x', ...real, lower: 'ash', upper: 'scorched' });
  const asTerrain = { ...flatImport.sidecar, material: 'terrain' };
  const graded = movedBy(flatImport.image, lock(flatImport.image, 'terrain'));
  proCase(`the palette-locked ash pair declared terrain (the grade would move ${graded} of ${flatImport.image.width * flatImport.image.height} pixels)`, 'regrade',
    graded > 0 && (regradeFinding(asTerrain, flatImport.image, REGRADE_KEPT) || {}).rule === 'regrade');
  proCase('a kept id, a native sidecar and a sheet with one colour off the palette stay silent', 'regrade',
    !regradeFinding(asTerrain, flatImport.image, ['x']) && !regradeFinding(flatImport.sidecar, flatImport.image, [])
    && !regradeFinding(asTerrain, recolourOne(flatImport.image, hex('#ff00ff')), []), true);
  const tall = tallSet();
  const tallImport = (() => { try { return importTileset({ id: 'x', ...tall, lower: 'ash', upper: 'scorched' }); } catch (e) { return { error: e.message }; } })();
  proCase('a Tileset Pro set of 25 (the sixteen moved on a 4x8 sheet, five wall tiles, four wall twins) reads as the same sixteen', 'tileset',
    !tallImport.error && tallImport.total === 25 && tallImport.ignored.length === 9 && pixelHash(tallImport.image) === pixelHash(flatImport.image));
  const refuses = (meta, sheet, want, opts = {}) => { try { wangTiles(meta, { sheet, ...opts }); return false; } catch (e) { return e.message.includes(want); } };
  const withTiles = (m, fn) => ({ ...m, tileset_data: { ...m.tileset_data, tiles: fn(tileRows(m)) } });
  proCase('a set with no tile for one corner key', 'tileset', refuses(withTiles(real.meta, (t) => t.filter((x) => x.name !== 'wang_6')), real.sheet, 'no tile for corners'));
  const blind = withTiles(tall.meta, (t) => t.map((x) => (x.name === 'wang_3_wall' ? { ...x, pattern_4x4: tileRows(tall.meta).find((y) => y.name === 'wang_3').pattern_4x4 } : x)));
  const twinKey = keyOf(tileRows(real.meta).find((y) => y.name === 'wang_3'));
  proCase('a wall twin whose ring does not tell it from the plain tile (refused, never guessed)', 'tileset', refuses(blind, tall.sheet, 'the ring does not tell'));
  proCase('the same twins settled by --pick', 'tileset', (() => { try { return wangTiles(blind, { sheet: tall.sheet, pick: { [twinKey]: 'wang_3' } }).tiles[twinKey].name === 'wang_3'; } catch { return false; } })(), true);
  proCase('a 64 px tile on the 32 px grid', 'tileset', refuses(withTiles(real.meta, (t) => t.map((x, i) => (i ? x : { ...x, bounding_box: { ...x.bounding_box, width: 64, height: 64 } }))), real.sheet, 'the grid\'s tile is 32x32'));
  proCase('the GET answer (tiles as images, no boxes) passed as the metadata', 'tileset', refuses({ tileset: { tiles: tileRows(real.meta) } }, real.sheet, 'pass the metadata.json'));
  proCase('a tile whose box lies off the sheet', 'tileset', refuses(withTiles(real.meta, (t) => t.map((x, i) => (i ? x : { ...x, bounding_box: { ...x.bounding_box, x: 4096 } }))), real.sheet, 'lies off the sheet'));
  const PRO_MUTANTS = 8, PRO_CONTROLS = 2;   // 7 planted above and the build's own refusal below; 2 controls

  // REGION MASKS: the shipped masks are clean; each planted mask defect is named by its own rule.
  const maskAtlas = atlases.find((a) => KEY_SETS[a.manifest.set]);
  if (!maskAtlas) { console.error('world-assets --selftest: harness — needs a shipped mask set (src/data/world/atlas-sets.js MASK_SETS)'); process.exit(2); }
  const mm = maskAtlas.manifest, mId = Object.keys(mm.sprites)[0];
  const cleanMask = spriteFromAtlas(mm, maskAtlas.atlas, mId);
  const shippedMasks = maskLinks(atlases).concat(validateMask(cleanMask).map((f) => f.detail), heroSetLinks(atlases));
  if (shippedMasks.length) { console.error('world-assets --selftest: harness — the shipped masks are not clean: ' + shippedMasks.slice(0, 3).join('; ')); process.exit(2); }
  const maskCase = (name, rule, sp) => {
    const rules = new Set(validateMask(sp).map((f) => f.rule));
    if (rules.has(rule)) console.log(`  ✓ ${name}: caught by [${rule}]`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [${rule}] (rules hit: ${[...rules].join(', ') || 'none'})`); }
  };
  const nudge = (img) => { const out = cloneImage(img); const i = firstOpaque(out); if (i >= 0) out.data[i] ^= 1; return out; };
  maskCase('a drawn sprite parked in a mask set', 'mask-colour', { ...hero, id: hero.id + '_mask' });
  maskCase('a mask not named <sprite>_mask', 'mask-name', { ...cleanMask, id: mId.replace(/_mask$/, '_keys') });
  maskCase('a region key nudged one step off its colour', 'mask-colour', mapFrames(cleanMask, nudge));
  const relinked = (fn) => atlases.map((a) => (a !== maskAtlas ? a : { ...a, manifest: { ...mm, sprites: fn({ ...mm.sprites }) } }));
  const linkCase = (name, want, list) => {
    const hits = maskLinks(list).filter((f) => f.includes(want));
    if (hits.length) console.log(`  ✓ ${name}: caught by [mask]`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [mask] (wanted "${want}")`); }
  };
  linkCase('a mask of a sprite that does not exist', 'masks no sprite', relinked((sp) => { sp.ghost_mask = sp[mId]; return sp; }));
  /* [hero-set] */
  const heroCase = (name, want, args) => {
    const hits = heroSetLinks(...args).filter((f) => f.includes(want));
    if (hits.length) console.log(`  ✓ ${name}: caught by [hero-set]`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [hero-set] (wanted "${want}")`); }
  };
  heroCase('a worn outfit in a set the Character window does not load', 'not a hero set', [atlases, Object.values(OUTFITS), HERO_SETS.filter((h) => h !== 'factionwear')]);
  heroCase('a worn outfit with no art at all', 'in no shipped set', [atlases, Object.values(OUTFITS).concat(['outfit_nobody'])]);
  heroCase('a hero set with no mask set', 'has no mask set', [atlases, Object.values(OUTFITS), HERO_SETS, { 'hunt-masks': 'heroes' }]);
  heroCase('a worn look built into its set but missing from WORN_SETS', 'would never load', [atlases, Object.values(OUTFITS), HERO_SETS, MASK_SETS,
    Object.fromEntries(Object.entries(WORN_SETS).map(([set, ids]) => [set, ids.slice(1)]))]);
  linkCase('a mask laid out unlike its sprite (a facing short a frame)', 'not laid out', relinked((sp) => {
    const a = sp[mId].anims, clip = Object.keys(a).find((n) => Object.values(a[n].dirs).some((l) => l.length > 1));
    const d = Object.keys(a[clip].dirs).find((k) => a[clip].dirs[k].length > 1);
    sp[mId] = { ...sp[mId], anims: { ...a, [clip]: { ...a[clip], dirs: { ...a[clip].dirs, [d]: a[clip].dirs[d].slice(1) } } } };
    return sp;
  }));
  const MASK_MUTANTS = 5 + 3;   // + the three [hero-set] cases

  // THE LIVE-GROUND CONTRACT: each planted gap must be named by its own finding; the shipped sprites stay silent.
  const sprites = {};
  for (const { manifest: m } of atlases) for (const [id, sp] of Object.entries(m.sprites)) sprites[id] = { set: m.set, sprite: sp };
  const atlasOf = (set, r) => pageImage((atlases.find((a) => a.manifest.set === set) || {}).atlas, r);
  const monsters = liveMonsters();
  const shipped = liveFindings(monsters, sprites, atlasOf);
  if (shipped.length) { console.error('world-assets --selftest: harness — a live-ground monster is already incomplete: ' + shipped.slice(0, 3).join('; ')); process.exit(2); }
  const without = (id, over) => ({ ...sprites, [id]: { ...sprites[id], sprite: { ...sprites[id].sprite, ...over(sprites[id].sprite) } } });
  const liveCase = (name, want, mons, spr) => {
    const hits = liveFindings(mons, spr, atlasOf).filter((f) => f.includes(want));
    if (hits.length) console.log(`  ✓ ${name}: caught by [live] (${hits[0].slice(6, 70)}…)`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [live] (wanted "${want}")`); }
  };
  const dropClip = (clip) => (sp) => ({ anims: Object.fromEntries(Object.entries(sp.anims).filter(([n]) => n !== clip)) });
  liveCase('a Mill Cellar rat with no corpse', 'rat (', monsters, without('giant_rat', dropClip('corpse')));
  liveCase('a Sewer bat with no death clip', 'culvert_bat (', monsters, without('sewer_bat', dropClip('death')));
  liveCase('a Warrens goblin with no attack', 'goblin_digger (', monsters, without('goblin_digger', dropClip('attack')));
  liveCase('a slime with no swing north or one step round it', 'sump_slime (millrace_sewer) has no attack facing n or within', monsters,
    without('sewer_slime', (sp) => ({ anims: { ...sp.anims, attack: { ...sp.anims.attack, dirs: Object.fromEntries(Object.entries(sp.anims.attack.dirs).filter(([d]) => d !== 'ne' && d !== 'nw' && d !== 'n')) } } })));
  liveCase('a Thicket wolf whose corpse lacks the west facing', 'gray_wolf (', monsters,
    without('gray_wolf', (sp) => ({ anims: { ...sp.anims, corpse: { ...sp.anims.corpse, dirs: { ...sp.anims.corpse.dirs, w: [] } } } })));
  liveCase('a corpse frame pointing outside its atlas', 'points outside atlas', monsters,
    without('sewer_slime', (sp) => ({ anims: { ...sp.anims, corpse: { ...sp.anims.corpse, dirs: { ...sp.anims.corpse.dirs, e: [[9999, 9999]] } } } })));
  liveCase('a corpse frame that is blank', 'is a blank frame', monsters,
    without('barn_wasp', (sp) => { const [x, y] = sp.anims.corpse.dirs.s[0]; const a = atlasOf(sprites.barn_wasp.set, sp); let blank = null;
      for (let yy = 0; yy + sp.frame[1] <= a.height && !blank; yy++) for (let xx = 0; xx + sp.frame[0] <= a.width && !blank; xx += 1) { let any = false;
        for (let r = 0; r < sp.frame[1] && !any; r++) for (let c = 0; c < sp.frame[0]; c++) if (a.data[((yy + r) * a.width + xx + c) * 4 + 3]) { any = true; break; }
        if (!any) blank = [xx, yy]; }
      return { anims: { ...sp.anims, corpse: { ...sp.anims.corpse, dirs: { ...sp.anims.corpse.dirs, s: [blank || [x, y]] } } } }; }));
  liveCase('a spawn whose monster has no sprite at all (the brown stub)', 'brown stub', new Map([...monsters, ['ghost_rat', new Set(['mill_cellar'])]]), sprites);
  /* an alias is no way round the rules: an alias to a sprite no set carries is the stub, a second wearer of a drawing is a twin */
  { const probe = new Map([['alias_probe', new Set(['mill_cellar'])]]);
    const stub = liveFindings(probe, sprites, atlasOf, wornBy({ alias_probe: 'no_such_sprite' })).some((f) => f.includes('"no_such_sprite"') && f.includes('brown stub'));
    const twin = twinFindings(new Map([...monsters, ...probe]), sprites, atlasOf, wornBy({ ...HUNT_ART_ALIAS, alias_probe: 'giant_rat' })).some((f) => f.includes('alias_probe'));
    const clean = !liveFindings(probe, sprites, atlasOf, wornBy({ alias_probe: 'giant_rat' })).length;
    if (stub) console.log('  ✓ a body whose alias names a sprite no set carries: caught by [live]'); else { escaped++; console.log('  ✗ a body whose alias names a sprite no set carries: NOT caught by [live]'); }
    if (twin && clean) console.log('  ✓ a second body aliased onto the Giant Rat: caught by [twin] (and clean under [live], it wears real art)');
    else { escaped++; console.log(`  ✗ a second body aliased onto the Giant Rat: twin ${twin}, live clean ${clean}`); } }
  { const a = aliasFindings(sprites, { alias_probe: 'no_such_sprite' }), b = aliasFindings(sprites, { alias_probe: 'giant_rat' }, (by) => by), c = aliasFindings(sprites);
    if (a.some((f) => f.includes('no unit sprite')) && b.some((f) => f.includes('empty portrait')) && !c.length) console.log('  ✓ an alias to no sprite, and a lineup that forgets the alias: both caught by [alias]');
    else { escaped++; console.log('  ✗ [alias]: missing sprite ' + a.length + ', forgetful lineup ' + b.length + ', shipped ' + c.length); } }
  const idleOf = (id, over) => without(id, (sp) => ({ anims: { ...sp.anims, idle: over(sp.anims.idle) } }));
  liveCase('a monster standing on one still frame in one facing', 'stands still facing e', monsters, idleOf('giant_rat', (c) => ({ ...c, dirs: { ...c.dirs, e: c.dirs.e.slice(0, 1) } })));
  liveCase('an idle of four rects that are one drawing', 'stands still facing s', monsters, idleOf('goblin_digger', (c) => ({ ...c, dirs: { ...c.dirs, s: c.dirs.s.map(() => c.dirs.s[0]) } })));
  liveCase('an idle with no frame rate (it would hold its first frame)', 'stands still facing n', monsters, idleOf('gray_wolf', (c) => ({ ...c, fps: 0 })));
  /* a monster wearing another's drawing: the shipped sprites stay silent, the planted twin is named */
  const twinShipped = twinFindings(monsters, sprites, atlasOf);
  if (twinShipped.length) { console.error('world-assets --selftest: harness — two live monsters already share a drawing: ' + twinShipped.join('; ')); process.exit(2); }
  const twins = twinFindings(monsters, { ...sprites, sewer_rat: sprites.giant_rat }, atlasOf);
  if (twins.some((f) => f.includes('drain_rat') && f.includes('rat'))) console.log('  ✓ the Drain Rat wearing the Giant Rat: caught by [twin]');
  else { escaped++; console.log(`  ✗ the Drain Rat wearing the Giant Rat: NOT caught by [twin] (${twins.join('; ') || 'silent'})`); }
  /* [ring]: the shipped March reads 3:1 off its floors; each planted dimming is named, and a ground outside the held kits is not judged */
  const floors = floorsOf(atlases);
  const ringShipped = ringFindings(monsters, sprites, atlasOf, floors);
  if (ringShipped.length) { console.error('world-assets --selftest: harness — a held ground already reads under 3:1: ' + ringShipped.slice(0, 3).join('; ')); process.exit(2); }
  const ringCase = (name, want, spr, floorOf) => {
    const hits = ringFindings(monsters, spr, atlasOf, floorOf).filter((f) => f.includes(want));
    if (hits.length) console.log(`  ✓ ${name}: caught by [ring] (${hits[0].slice(6, 80)}…)`);
    else { escaped++; console.log(`  ✗ ${name}: NOT caught by [ring] (wanted "${want}")`); }
  };
  ringCase('the Ford\'s floor painted a third brighter (median 0.087 to 0.116 under the spawns)', 'banded_pikeman on hasks_ford', sprites, (g) => (g === 'hasks_ford' ? 0.116 : floors(g)));
  ringCase('the Barrow Pikeman in an unlifted dark drawing (the Provost\'s charred plate)', 'barrow_pikeman on muster_barrows', { ...sprites, barrow_pikeman: sprites.provost }, floors);
  ringCase('a held monster with no west idle (never read as a pass)', 'captain_hask on muster_barrows facing w',
    without('captain_hask', (sp) => ({ anims: { ...sp.anims, idle: { ...sp.anims.idle, dirs: { ...sp.anims.idle.dirs, w: [] } } } })), floors);
  { const dark = ringFindings(new Map([['rat', new Set(['mill_cellar'])]]), sprites, atlasOf, floors);
    const held = ringFindings(new Map([['rat', new Set(['hasks_ford'])]]), sprites, atlasOf, () => 0.3);
    if (!dark.length && held.length) console.log('  ✓ the Giant Rat: silent on the Mill Cellar (a kit not yet held), caught by [ring] planted on the Ford over a bright floor');
    else { escaped++; console.log('  ✗ [ring] scope: Cellar ' + dark.length + ' finding(s) (want 0), the Ford ' + held.length + ' (want some)'); } }
  const LIVE_MUTANTS = 18;

  /* [restyle] (tools/world-art/restyle.mjs, lane/a-style-fix 2026-11-16): a sidecar's whole-pixel repaint after the lock. The
     ops on a planted frame (a stepped interior, a line on a lit rim, a one-wide strand darkened on its own ramp, a seam left
     open); every shipped restyle is in its atlas and dropping it is drift; an unreadable spec is refused (the build's own
     refusal is planted in the drift tree below). */
  { const E = RAMPS.earth, L = LINE, D = E[0];
    const f = createImage(6, 5);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { f.data.set([...hex(x === 0 || y === 0 || x === 4 || y === 3 ? E[4] : E[3]), 255], (y * 6 + x) * 4); }
    f.data.set([...hex(E[4]), 255], (4 * 6 + 2) * 4);            // a strand hanging one pixel wide under the box
    const px = (im, x, y) => '#' + [0, 1, 2].map((k) => im.data[(y * 6 + x) * 4 + k].toString(16).padStart(2, '0')).join('');
    const r = restyle(f, { step: { earth: -1 }, outline: true });
    const s = restyle(f, { outline: { seams: 'n' } });
    const ok = px(r, 2, 1) === E[2] && px(r, 0, 2) === L && px(r, 2, 0) === L && px(r, 2, 4) === D && px(s, 2, 0) === E[4] && px(s, 0, 2) === L;
    if (ok) console.log('  ✓ restyle on a planted frame: interior one step down, a lit rim on the line, a strand on its own darkest step, a seam left open');
    else { escaped++; console.log(`  ✗ restyle on a planted frame: interior ${px(r, 2, 1)}, rim ${px(r, 0, 2)}, strand ${px(r, 2, 4)}, seam ${px(s, 2, 0)}`); }
    const bad = [{ step: { shadow: 1 } }, { map: { [E[3]]: L } }, { clamp: { stone: [3, 1] } }, { outline: 'yes' }, { tint: 1 }];
    const refused = bad.filter((b) => restyleProblems(b).length).length;
    if (refused === bad.length && !restyleProblems({ map: { [E[3]]: E[2] }, clamp: { stone: [1, 2] }, outline: { seams: 'ns' } }).length) console.log(`  ✓ ${bad.length} unreadable restyles refused (the line moved, an inverted clamp, an unknown op); a sound one read`);
    else { escaped++; console.log(`  ✗ restyle specs: ${refused} of ${bad.length} refused`); }
    let shippedN = 0, kept = 0, dropped = 0;
    for (const set of listSets(ROOT).filter((x) => !KEY_SETS[x])) {
      const a = atlases.find((x) => x.manifest.set === set);
      for (const sc of readSidecars(ROOT, set).filter((x) => x.restyle && a && a.manifest.sprites[x.id])) {
        shippedN++;
        const sheet = decodePNG(readFileSync(join(ROOT, ART_DIR, set, sc.source)));
        const ship = spriteFromAtlas(a.manifest, a.atlas, sc.id).frames[0].img;
        const { restyle: _, ...bare } = sc;
        if (pixelHash(framesOf(sc, sheet, setGrid(ROOT, set)).frames[0].img) === pixelHash(ship)) kept++;
        if (pixelHash(framesOf(bare, sheet, setGrid(ROOT, set)).frames[0].img) !== pixelHash(ship)) dropped++;
      }
    }
    if (shippedN && kept === shippedN && dropped === shippedN) console.log(`  ✓ ${shippedN} shipped restyles are in their atlases, and each one dropped would be drift`);
    else { escaped++; console.log(`  ✗ shipped restyles: ${shippedN} declared, ${kept} built into their atlas, ${dropped} that drift when dropped`); } }
  /* a sidecar's `rim` (lock.mjs rimLight): only the ring just inside the outline lifts; the outline and the inside keep their colour */
  { const S = RAMPS.shadow, T = RAMPS.stone, f = createImage(7, 7);
    for (let i = 0; i < 49; i++) f.data.set([...hex(S[3]), 255], i * 4);
    const r = rimLight(f, { steps: 1, into: { shadow: ['stone', 3] } });
    const px = (x, y) => '#' + [0, 1, 2].map((k) => r.data[(y * 7 + x) * 4 + k].toString(16).padStart(2, '0')).join('');
    if (px(0, 3) === S[3] && px(1, 3) === T[2] && px(3, 3) === S[3]) console.log('  ✓ a rim light on a planted black frame: the ring three steps into the greys, the outline and the inside untouched');
    else { escaped++; console.log(`  ✗ a rim light on a planted black frame: outline ${px(0, 3)}, ring ${px(1, 3)}, inside ${px(3, 3)}`); } }
  const RESTYLE_MUTANTS = 4;   // the three above and the build's own refusal in the drift tree below

  // PAGES: a planted set too big for one sheet lands on pages, each ≤ 2048, each unit whole on one page, every rect inside its page;
  // a set that fits stays one sheet; then the guard's two rules each catch their planted defect on a real paged manifest.
  { const big = plantedUnits(3, 400), one = plantedUnits(2, 60);
    const paged = packPages(big), flat = packPages(one);
    const fitsAll = paged.pages.every((pg) => pg.width <= 2048 && pg.height <= 2048);
    const whole = big.every((u) => u.frames.every((f) => paged.pages[paged.pageOf.get(u.id) - 1].rects.has(f.key)));
    const inside = paged.pages.every((pg) => [...pg.rects.values()].every(([x, y]) => x + 64 <= pg.width && y + 64 <= pg.height));
    if (paged.pages.length > 1 && fitsAll && whole && inside && flat.pages.length === 1) console.log(`  ✓ 1,200 planted frames pack onto ${paged.pages.length} pages of at most 2048, each unit whole on one page; 120 stay on one sheet`);
    else { escaped++; console.log(`  ✗ the page packer: ${paged.pages.length} pages, all fit ${fitsAll}, units whole ${whole}, rects inside ${inside}, a small set on ${flat.pages.length} sheet(s)`); } }
  { const a = atlases.find((x) => (x.manifest.pages || []).length) || atlases.find((x) => !KEY_SETS[x.manifest.set] && Object.keys(x.manifest.sprites).length);
    const m = a.manifest, id = Object.keys(m.sprites).find((k) => m.sprites[k].page) || Object.keys(m.sprites)[0];
    const clean = sheetFindings(m, a.atlas).concat(reachFindings(m, a.atlas));
    if (clean.length) { console.error('world-assets --selftest: harness — the shipped ' + m.set + ' is not clean: ' + clean.join('; ')); process.exit(2); }
    const pageCase = (name, rule, fails) => {
      if (fails.some((f) => f.includes(rule))) console.log(`  ✓ ${name}: caught by ${rule}`);
      else { escaped++; console.log(`  ✗ ${name}: NOT caught by ${rule} (${fails.join('; ') || 'silent'})`); }
    };
    const n = 1 + (m.pages || []).length;
    const moved = (over) => ({ ...m, sprites: { ...m.sprites, [id]: { ...m.sprites[id], ...over(m.sprites[id]) } } });
    pageCase(`${m.set}/${id} on a page the set does not have`, '[reach]', reachFindings(moved(() => ({ page: n + 1 })), a.atlas));
    /* a rect just past its OWN page's right edge: on page 1 of a paged set it would still lie inside that wider sheet */
    const own = m.sprites[id].page ? m.pages[m.sprites[id].page - 2].size : m.size;
    pageCase(`${m.set}/${id} with a frame past its own page's edge`, '[reach]', reachFindings(moved((s) => { const [an] = Object.keys(s.anims); const [d] = Object.keys(s.anims[an].dirs);
      return { anims: { ...s.anims, [an]: { ...s.anims[an], dirs: { ...s.anims[an].dirs, [d]: [[own[0] - 1, 0]] } } } }; }), a.atlas));
    /* the set's last sheet planted 4096 wide (its own size and hash, so only the limit is wrong) */
    const wide = createImage(4096, 8), last = n - 1;
    const wideM = last ? { ...m, pages: m.pages.map((x, i) => (i === last - 1 ? { ...x, size: [4096, 8], pixels: pixelHash(wide) } : x)) } : { ...m, size: [4096, 8], pixels: pixelHash(wide) };
    pageCase(`${m.set}'s last sheet drawn 4096 wide`, '[atlas-size]', sheetFindings(wideM, a.atlas.map((x, i) => (i === last ? wide : x)), () => encodeSheetPNG(createImage(1, 1))));
    pageCase(`${m.set} with its last sheet's file gone`, '[reach]', sheetFindings(m, a.atlas.map((x, i) => (i === last ? undefined : x))));
    /* the build's own page rules: a hero set (atlas-sets.js ONE_SHEET_SETS: read as one image) that would spill is refused, a ground is not */
    const two = [{ width: 2048, height: 2048 }, { width: 512, height: 256 }];
    const hero = pageFindings(HERO_SETS[0], two).some((f) => f.rule === 'one-sheet'), ground = !pageFindings('glade', two).length;
    if (hero && ground) console.log(`  ✓ ${HERO_SETS[0]} needing a second page: the build refuses it by [one-sheet]; a ground on two pages is not refused`);
    else { escaped++; console.log(`  ✗ [one-sheet]: a hero set on two pages refused ${hero}, a ground on two pages allowed ${ground}`); } }
  const PAGE_MUTANTS = 6;

  // The sheet encoding: the committed bytes pass, RGBA is red, and the encoder gives back every pixel, transparent ones
  // included, past 256 colours too (it falls back to RGBA there, so no sheet can lose a colour to a palette).
  const sheetBytes = readFileSync(join(ROOT, OUT_DIR, atlases[0].manifest.image));
  const rgba = Buffer.from(sheetBytes); rgba[25] = 6;
  const encodingOk = encodingFinding('x', sheetBytes) === null && /sheet-encoding/.test(encodingFinding('x', rgba) || '');
  const many = createImage(40, 40);
  for (let i = 0; i < many.data.length; i += 4) { many.data[i] = i & 255; many.data[i + 1] = (i >> 8) & 255; many.data[i + 2] = 7; many.data[i + 3] = 255; }
  const few = createImage(8, 8);
  for (let i = 0; i < 16; i += 4) { few.data[i] = 200; few.data[i + 1] = 100; few.data[i + 2] = 50; few.data[i + 3] = 255; }
  few.data[20] = 9; few.data[21] = 9; few.data[22] = 9; few.data[23] = 0;   // a transparent pixel keeps its colour bytes
  const roundTrips = [[many, 6], [few, 3]].every(([img, ct]) => { const b = encodeSheetPNG(img); return b[25] === ct && pixelHash(decodePNG(b)) === pixelHash(img); });
  if (encodingOk && roundTrips) console.log('  ✓ a sheet written RGBA: caught by [sheet-encoding]; the encoder gives back every pixel');
  else { escaped++; console.log(`  ✗ the sheet encoding: guard ${encodingOk}, round trip ${roundTrips}`); }

  // Drift, end to end: a copy of the tree with one atlas pixel edited by hand must
  // fail the rebuild comparison the plain run makes (checkAll), not just a hash.
  const tmp = mkdtempSync(join(tmpdir(), 'world-assets-'));
  try {
    cpSync(join(ROOT, ART_DIR), join(tmp, ART_DIR), { recursive: true });
    cpSync(join(ROOT, OUT_DIR), join(tmp, OUT_DIR), { recursive: true });
    const set = atlases[0].manifest.set, png = join(tmp, OUT_DIR, `atlas-${set}.png`);
    const edited = decodePNG(readFileSync(png));
    edited.data[firstOpaque(edited)] ^= 1;
    writeFileSync(png, encodePNG(edited));
    /* [regrade] through the BUILD, not just the rule: a palette-drawn terrain of another set re-declared as a grading class */
    const natives = listSets(tmp).filter((x) => x !== set && !KEY_SETS[x]).flatMap((x) => readSidecars(tmp, x).filter((sc) => sc.class === 'terrain' && sc.material === 'native' && !REGRADE_KEPT.includes(sc.id)));
    const victim = natives.find((sc) => paletteLocked(decodePNG(readFileSync(join(tmp, sc.file.replace(/[^/]+$/, sc.source))))));
    if (!victim) { console.error('world-assets --selftest: harness — needs a shipped native terrain drawn on the palette'); process.exit(2); }
    const { file: vFile, ...vSc } = victim;
    writeFileSync(join(tmp, vFile), JSON.stringify({ ...vSc, material: 'terrain' }, null, 2) + '\n');
    /* [restyle] through the BUILD: a shipped restyle rewritten to move the line (the shadow ramp) */
    const styled = listSets(tmp).filter((x) => !KEY_SETS[x]).flatMap((x) => readSidecars(tmp, x)).find((sc) => sc.restyle);
    if (!styled) { console.error('world-assets --selftest: harness — needs a shipped sidecar with a restyle'); process.exit(2); }
    { const { file: sFile, ...sSc } = styled; writeFileSync(join(tmp, sFile), JSON.stringify({ ...sSc, restyle: { step: { shadow: 1 } } }, null, 2) + '\n'); }
    const clean = checkAll(tmp);
    if (clean.findings.some((x) => x.rule === 'restyle' && x.id === styled.id)) console.log(`  ✓ ${styled.id}'s restyle rewritten to move the line: the build refuses it by [restyle]`);
    else { escaped++; console.log(`  ✗ ${styled.id}'s restyle rewritten to move the line: the build did NOT refuse it by [restyle]`); }
    if (clean.findings.some((x) => x.rule === 'regrade' && x.id === victim.id)) console.log(`  ✓ ${victim.id} (drawn on the palette) re-declared terrain: the build refuses it by [regrade]`);
    else { escaped++; console.log(`  ✗ ${victim.id} re-declared terrain: the build did NOT refuse it by [regrade]`); }
    if (clean.drift.some((d) => d.startsWith(`${set}:`) && d.includes('pixels differ'))) console.log('  ✓ a hand-edited atlas pixel: caught by [drift]');
    else { escaped++; console.log(`  ✗ a hand-edited atlas pixel: NOT caught by [drift] (${clean.drift.join('; ') || 'no drift'})`); }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  /* [combat-fx]: a named effect missing from the vfx set, a family with no burst, an arrow with no art, a boss's blow drawn over the whole hero; the shipped tree is the control */
  const FX_MUTANTS = 7;
  {
    const seenFx = {};
    for (const { manifest: m } of atlases) if (!KEY_SETS[m.set]) for (const id of Object.keys(m.sprites)) seenFx[id] = { set: m.set };
    const clean = combatFxFindings(seenFx);
    if (clean.length) { console.error('world-assets --selftest: harness — the shipped combat effects are not clean: ' + clean.join('; ')); process.exit(2); }
    const cases = [
      ['an effect the table names that no atlas holds', { ids: [...effectIds(), 'fx_no_such_burst'] }],
      ['a monster family with no death burst', { deathFamily: { ...DEATH_FX.family, Vermin: undefined } }],
      ['an arrow that flies no art of its own', { ammo: { ...PROJECTILE.ammo, rune_arrows: undefined } }],
      ["a boss's blow that hides the hero it strikes", { cover: 0.97 }],
    ];
    for (const [name, over] of cases) {
      if (combatFxFindings(seenFx, over).length) console.log(`  ✓ ${name}: caught by [combat-fx]`);
      else { escaped++; console.log(`  ✗ ${name}: NOT caught by [combat-fx]`); }
    }
    if (ownHitFindings().length) { console.error('world-assets --selftest: harness — the shipped hit effects are not clean: ' + ownHitFindings().join('; ')); process.exit(2); }
    for (const [name, over] of [
      ['two abilities that land with one picture', { hits: { ...HIT_FX.ability, topple: HIT_FX.ability.lunge } }],
      ['an ability that strikes with no hit of its own', { hits: { ...HIT_FX.ability, quake_line: undefined } }],
      ['a hit that hides the monster it lands on', { hidden: () => 5 }],
      ['a Spirit Blades attack whose blades have no way of their own', { flown: readFileSync(join(ROOT, 'src', 'hunt-view', 'blade-dance.js'), 'utf8').replaceAll("'wide_orbit'", "'gone'") }],
    ]) {
      if (ownHitFindings(over).length) console.log(`  ✓ ${name}: caught by [own-hit]`);
      else { escaped++; console.log(`  ✗ ${name}: NOT caught by [own-hit]`); }
    }
  }
  console.log(escaped ? `world-assets --selftest: RED — ${escaped} planted defect(s) escaped` : `world-assets --selftest: all ${mutants.length + 13 + FX_MUTANTS + LIVE_MUTANTS + RESTYLE_MUTANTS + MASK_MUTANTS + KIT_MUTANTS + PRO_MUTANTS + WET_MUTANTS + PAGE_MUTANTS} planted defects caught; ${controls.length + 4 + PRO_CONTROLS} clean controls silent`);
  process.exit(escaped ? 1 : 0);
}

try {
  if (process.argv.includes('--selftest')) {
    selftest(loadAtlases());
  } else {
    const { fails, atlases } = guard();
    for (const f of fails) console.log('  ✗ ' + f);
    const n = atlases.reduce((s, a) => s + Object.keys(a.manifest.sprites).length, 0);
    console.log(fails.length ? `world-assets: RED — ${fails.length} finding(s)` : `world-assets: green — ${atlases.length} atlases, ${n} sprites on budget, on palette, on the floor, matching their sources`);
    process.exit(fails.length ? 1 : 0);
  }
} catch (e) {
  console.error('world-assets: harness error:', e && e.stack || e);
  process.exit(2);
}
