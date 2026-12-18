#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/import-bellstone-2026-12-14.mjs — BELLSTONE CUT'S BODIES, FLOOR, SIGNATURE PIECES, HEADS AND PART ICONS → art/world/bellstone, art/world/quarry, assets/icons-bundle/pixel.
//
//   node tools/world-art/import-bellstone-2026-12-14.mjs [--only bodies|ground|pieces|props|heads|icons] [--id <body>]
//
// Imports what art/world-src/gen-2026-12-14/import-list.json KEPT for the Cut (lane/art-gen-2026-12-14 at 3bf12ee), for set
// `bellstone`: the Banded Deserter, the Cut Jackdaw, the Turncoat Bowman, the Pit Drowned and Sergeant Brill. A driver, as
// import-catacombs-2026-11-16.mjs: every pixel goes through port-pixellab.mjs (unit, idle) and import-clips.mjs
// (bellstone-clips.mjs), never by hand. Repeatable: every file it writes is a function of art/world-src. Then: zone-breath-2026-12-17.mjs
// (the facings whose idle held its legs down to two drawings breathe), build.mjs
// --set bellstone and --set quarry, tests/world-assets.mjs, anim-audit.mjs --check. The floor and the two signature pieces (set
// `quarry`) are bellstone-ground.mjs's. An unknown flag is refused (a stray --help once ran the whole import).
//
//   BODIES   each body's 8 rotations and v3 walk (unit), its idle from the kept idle clip (idle), then its swing, fall and
//            flinch (import-clips.mjs --id). Every body was drawn on the sticky palette hr-world-56-v2, so each names the ramps
//            its rotations wear and is `native`. The Pit Drowned (42-44 px) and Sergeant Brill (43-44) are class brute.
//   IDLE     the Bowman's kept idle is three sources: S the second roll's full loop (b2-cd2c/bw-idle-s-t2; the first smoked at
//            the hood), SE and NE the scripted breathing (the drawn ones draw the bow), the rest the first roll.
// ════════════════════════════════════════════════════════════════════════
import { bellstoneGround, bellstonePieces, bellstoneProps } from './bellstone-ground.mjs';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT } from './build.mjs';
import { inPalette } from './lock.mjs';
import { holdLegs } from './idle-legs.mjs';
import { CLASSES } from '../../src/data/world/art-budget.js';
import { isMain } from '../../tests/_is-main.mjs';

const G = 'art/world-src/gen-2026-12-14';
const FACING = ['south', 'east', 'north', 'west', 'south-east', 'south-west', 'north-east', 'north-west'];
const abs = (p) => join(ROOT, p);
const TOOL = (name) => join(ROOT, 'tools', 'world-art', name);

function run(tool, argv) {
  const r = spawnSync(process.execPath, [TOOL(tool), ...argv], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
  if (r.status !== 0) { process.stderr.write(r.stderr || ''); throw new Error(tool + ' ' + argv.slice(0, 6).join(' ') + ' … exit ' + r.status); }
}

/* THE BODIES. rot: bellstone/<id>/rot/<facing>.png; walk: bellstone-clean/<id>/walk/<facing>/0-8.png less the leading still;
   idle: bellstone-clean/<id>/idle/<facing> unless `idle` names another kept source for a facing. */
const T = [0, 1, 2];
export const BODIES = Object.freeze([
  { id: 'banded_deserter', cls: 'character', ramps: 'shadow,earth,stone,blood,bronze,bone,steel,cloth,iron,skin', object: '8c45525c-e97d-4d59-8710-d1a93d73f340', name: 'BC Banded Deserter' },
  { id: 'cut_jackdaw', cls: 'vermin', ramps: 'stone,shadow,iron,bronze,bone,torch,mithril,earth,steel', object: 'cb4c47f8-8a9b-4f86-ac02-171b6ea3f665', name: 'BC Cut Jackdaw', idleTake: { south: T } },
  { id: 'turncoat_bowman', cls: 'character', ramps: 'shadow,earth,cloth,bronze,skin,stone,iron', object: 'd4e4b663-3e74-4265-bd9f-d7b84c2e7e7a', name: 'BC Turncoat Bowman',
    idle: { south: `${G}/b2-cd2c/bw-idle-s-t2`, 'south-east': `${G}/bellstone-script/turncoat_bowman/idle/south-east`, 'north-east': `${G}/bellstone-script/turncoat_bowman/idle/north-east` },
    idleBreath: ['east'], walkMirror: { 'south-east': 'south-west' } },
  { id: 'pit_drowned', cls: 'brute', ramps: 'shadow,stone,leaf,earth,moss,iron,bronze', object: 'd5ce203c-26d5-48c4-a2ce-9cd4affbf495', name: 'BC Pit Drowned', idleTake: { north: T } },
  { id: 'sergeant_brill', cls: 'brute', ramps: 'shadow,earth,stone,blood,cloth,bone,bronze,skin,steel', object: 'eec59b62-43a7-41d9-918a-e49526a2d72b', name: 'BC Sergeant Brill' },
]);

/** `img` mirrored left to right. */
function flipX(img) {
  const out = { width: img.width, height: img.height, data: new Uint8Array(img.data.length) };
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) out.data.set(img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4), (y * img.width + img.width - 1 - x) * 4);
  return out;
}
/** `img` with every row above its knees moved one pixel down (the legs stay). */
function breath(img) {
  const W = img.width, out = { width: W, height: img.height, data: new Uint8Array(img.data) };
  let low = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < W; x++) if (img.data[(y * W + x) * 4 + 3] >= 128) low = y;
  const knee = low - 7;
  for (let y = knee; y >= 1; y--) out.data.set(img.data.subarray((y - 1) * W * 4, y * W * 4), y * W * 4);
  out.data.fill(0, 0, W * 4);
  return out;
}
const pngs = (dir) => readdirSync(abs(dir)).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

/** One body: staged as port-pixellab.mjs unit reads it (rotations, walk/<facing>/<i>.png), ported, then its idle. */
function body(b) {
  const stage = mkdtempSync(join(tmpdir(), 'hr-bellstone-'));
  try {
    for (const f of FACING) {
      copyFileSync(abs(`${G}/bellstone/${b.id}/rot/${f}.png`), join(stage, f + '.png'));
      const walk = `${G}/bellstone-clean/${b.id}/walk/${f}`;
      mkdirSync(join(stage, 'walk', f), { recursive: true });
      const flip = b.walkMirror && b.walkMirror[f];
      const from = flip ? `${G}/bellstone-clean/${b.id}/walk/${flip}` : walk;
      pngs(from).slice(1).forEach((file, i) => {
        if (!flip) return copyFileSync(abs(`${from}/${file}`), join(stage, 'walk', f, i + '.png'));
        writeFileSync(join(stage, 'walk', f, i + '.png'), encodePNG(flipX(decodePNG(readFileSync(abs(`${from}/${file}`))))));
      });
      const idle = (b.idle && b.idle[f]) || `${G}/bellstone-clean/${b.id}/idle/${f}`;
      mkdirSync(join(stage, 'idle', f), { recursive: true });
      if (b.idleBreath && b.idleBreath.includes(f)) {
        /* a scripted breath (the drawn idle raises the bow): the still, then the body above the knees sunk one pixel, nothing redrawn */
        const still = decodePNG(readFileSync(abs(`${G}/bellstone/${b.id}/rot/${f}.png`)));
        [still, breath(still), breath(still)].forEach((img, i) => writeFileSync(join(stage, 'idle', f, 'frame_00' + i + '.png'), encodePNG(img)));
        continue;
      }
      const take = (b.idleTake && b.idleTake[f]) || null;
      pngs(idle).filter((_, i) => !take || take.includes(i)).forEach((file, i) => copyFileSync(abs(`${idle}/${file}`), join(stage, 'idle', f, 'frame_' + String(i).padStart(3, '0') + '.png')));
    }
    run('port-pixellab.mjs', ['unit', '--set', 'bellstone', '--id', b.id, '--class', b.cls, '--dir', stage, '--object', b.object, '--name', b.name, '--hit', '3', '--ramps', b.ramps,
      ...(b.lift ? ['--lift', String(b.lift)] : [])]);
    run('port-pixellab.mjs', ['idle', '--set', 'bellstone', '--id', b.id, '--clip', join(stage, 'idle')]);
  } finally { rmSync(stage, { recursive: true, force: true }); }
  /* an idle breathes from the knees up: its legs are held on the still (idle-legs.mjs), so no foot row is re-drawn in the loop */
  const png = abs(`art/world/bellstone/${b.id}.png`), sheet = decodePNG(readFileSync(png));
  holdLegs(sheet, JSON.parse(readFileSync(abs(`art/world/bellstone/${b.id}.json`), 'utf8')), ...CLASSES[b.cls].frame);
  writeFileSync(png, encodePNG(sheet));
}

/* ── HEADS AND PART ICONS: the picks, each 32x32 on the palette with binary alpha ── */
export const HEADS = Object.freeze(BODIES.map((b) => b.id));
export const PARTS = Object.freeze(['deserters_buckle', 'jackdaw_hoard', 'bowmans_fletching', 'pit_silt', 'brills_tally', 'banded_signet', 'brills_crossbow']);
function icons(ids, into) {
  for (const id of ids) {
    const src = abs(`${G}/bellstone/icons/picks/${id}.png`);
    if (!existsSync(src)) throw new Error('no pick ' + id + ' under ' + G + '/bellstone/icons/picks');
    const img = decodePNG(readFileSync(src));
    if (img.width !== 32 || img.height !== 32) throw new Error(id + ' is ' + img.width + 'x' + img.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const a = img.data[i + 3];
      if (a !== 0 && a !== 255) throw new Error(id + ' has partial alpha');
      if (a === 255 && !inPalette(img.data[i], img.data[i + 1], img.data[i + 2])) throw new Error(id + ' has an off-palette pixel');
    }
    writeFileSync(abs(`assets/icons-bundle/pixel/${into}/${id}.png`), encodePNG(img));
  }
  console.log('  ✓ ' + ids.length + ' ' + into + ' -> assets/icons-bundle/pixel/' + into);
}

function main(argv) {
  const stray = argv.filter((a, i) => !['--only', '--id'].includes(a) && !['--only', '--id'].includes(argv[i - 1]));
  if (stray.length) throw new Error('unknown argument ' + stray.join(' '));
  const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : null;
  const id = argv.includes('--id') ? argv[argv.indexOf('--id') + 1] : null;
  const want = (part) => !only || only === part;
  if (want('bodies')) {
    for (const b of BODIES) {
      if (id && b.id !== id) continue;
      body(b);
      run('import-clips.mjs', ['--id', b.id]);
    }
  }
  if (want('ground') && !id) bellstoneGround(run);
  if (want('pieces') && !id) bellstonePieces(run);
  if (want('props') && !id) bellstoneProps(run);
  if (want('heads') && !id) icons(HEADS, 'heads');
  if (want('icons') && !id) icons(PARTS, 'items');
}

if (isMain(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (e) { console.error('import-bellstone: ' + (e && e.message || e)); process.exit(2); }
}
