// ════════════════════════════════════════════════════════════════════════
// tools/world-art/bellstone-ground.mjs — BELLSTONE CUT'S OWN QUARRY FLOOR AND ITS TWO SIGNATURE PIECES (2026-12-15; the ground stood on
// Hask's Ford's painted ground until now). Run by import-bellstone-2026-12-14.mjs --only ground / pieces, never by hand.
//
// THE FAMILY (art/world-src/gen-2026-12-14/bellstone/cut-tiles, three pro tilesets born on hr-world-56-v2 and chained on their base
// tiles, the redrawn bases matched back by its match-bases.mjs): packed stone dust, squared blocks of cut bedrock, and the black water
// of the flooded pit. Dust meets blocks, water meets dust, water meets blocks.
//
// THE PAINT GRID (cutGrid): the map's rows as they are (the walk is the pack's and is not changed here): '#' cut bedrock B, '.' and
// ':' stone dust D, '~' pit water W.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { stepPatches, bakeDecals } from './ground-finish.mjs';
import MAP from '../../src/data/grounds/bellstone_cut/map.js';
import GRID from '../../src/data/grounds/bellstone_cut/grid.js';

const G14 = 'art/world-src/gen-2026-12-14/bellstone';
const abs = (p) => join(ROOT, p);
export const SET = 'quarry', GROUND = 'bellstone_cut_ground';
export const GRID_FILE = 'art/briefs/bellstone-cut-grid-2026-12-15.txt';
/** dust/blocks, water/dust, water/blocks */
export const CUT_TILESETS = Object.freeze(['46e30720-600d-46c1-99b0-5d63e6780ea2', '7c4026df-f283-473d-a518-2e821063bb65', '15990bbd-9361-4d50-afda-d86c6e9fcbd9']);
export const CUT_TERRAINS = Object.freeze({
  dust: '49ec6be2-7abe-426a-8631-835a6e590252', blocks: '6b022f92-6904-4e4a-8ef9-d911e309eee2', water: 'c88e371e-7aaa-4b00-b399-5fb2f8b7d29c',
});
const LEGEND = Object.freeze({ D: 'dust', B: 'blocks', W: 'water' });

/** The two signature pieces: where each stands (`at`: its footprint's west cell, the map row's x and y) and its footprint. Each stands on
    open dust at the north edge of its pocket, its back to the cut face (map-compile L-SPACE: nothing stands on rock), five tiles from
    the pocket's spawn ring and off the patrol path: the crane closes 4 tiles of the Treadwheel's north bay, the wagon 3 of the Weapon
    Wagon's. */
export const CUT_PIECES = Object.freeze([
  { id: 'bc_treadwheel', file: `${G14}/treadwheel/0-matte.png`, name: 'BC Treadwheel', at: [50, 23], foot: [4, 1] },
  { id: 'bc_weapon_wagon', file: `${G14}/weapon-wagon/0-matte.png`, name: 'BC Weapon Wagon', at: [24, 25], foot: [3, 1] },
]);

/** The paint grid from the map's rows (the header). Pure. */
export function cutGrid(rows) {
  const g = rows.map((r) => [...r].map((c) => ({ '#': 'B', '.': 'D', ':': 'D', '~': 'W' })[c] || '?'));
  if (g.some((r) => r.includes('?'))) throw new Error('cutGrid: a map character with no paint');
  return g.map((r) => r.join(''));
}

/** Paint and wear: art/world/quarry/bellstone_cut_ground.png + its sidecar. `run(tool, argv)` runs a world-art tool. */
export function bellstoneGround(run, finish = FINISH) {
  const grid = cutGrid(GRID.rows);
  writeFileSync(abs(GRID_FILE), ['BELLSTONE CUT\'S PAINT GRID (2026-12-15), cut from src/data/grounds/bellstone_cut/grid.js rows by',
    'tools/world-art/bellstone-ground.mjs cutGrid (its header says why each cell is what it is): B cut bedrock, D packed stone dust,',
    'W the flooded pit. Painted by port-pixellab.mjs paint from the cut family\'s three pairs (art/world-src/gen-2026-12-14/bellstone/cut-tiles).'].join('\n') + '\n\nPAINT\n' + grid.join('\n') + '\n');
  run('port-pixellab.mjs', ['paint', '--set', SET, '--id', GROUND, '--grid', abs(GRID_FILE), '--tilesets', abs(`${G14}/cut-tiles`),
    '--use', CUT_TILESETS.map((t) => t.slice(0, 8)).join(','), '--legend', Object.entries(LEGEND).map(([c, m]) => c + '=' + CUT_TERRAINS[m].slice(0, 8)).join(','),
    '--material', 'native']);
  const file = join(ROOT, ART_DIR, SET, GROUND + '.png');
  const img = decodePNG(readFileSync(file));
  let moved = 0;
  for (const [chars, scale, cut, seed, map] of finish.patches) moved += stepPatches(img, { rows: grid, on: chars.startsWith('deep') ? deepIn(grid, +chars.slice(4)) : (ch) => chars.includes(ch), scale, cut, seed, map });
  const laid = bakeDecals(img, { rows: grid, seed: finish.seed, every: finish.every, decals: finish.decals, skip: objectCells(MAP) });
  writeFileSync(file, encodePNG(img));
  const jp = file.replace(/\.png$/, '.json'), sc = JSON.parse(readFileSync(jp, 'utf8'));
  sc.notes += ' Wear (tools/world-art/ground-finish.mjs): ' + moved + ' px stepped one value (the bedrock behind the cut faces, twice where it lies deep, shade in broad patches on the blocks, damp patches on the dust), so the cut blocks do not read as one even wall of masonry; ' + laid.length + ' kept decals baked on a jittered grid (' + [...new Set(laid.map((d) => d.id))].join(', ') + ').';
  writeFileSync(jp, JSON.stringify(sc, null, 2) + '\n');
  console.log('  ✓ ' + SET + '/' + GROUND + ': wear ' + moved + ' px, ' + laid.length + ' decals');
}
/* the blocks' own values one step down: [light, mid, fill] each to the next darker colour the tiles already hold */
const DOWN = Object.freeze({ '#b3aca3': '#86827e', '#86827e': '#757372', '#757372': '#6c6b6a', '#6c6b6a': '#5d5d5f', '#5d5d5f': '#525255', '#525255': '#48484c' });
/** Is cell (x, y) bedrock with no floor or water within `r` cells (the mass behind the cut faces)? */
function deepIn(grid, r) {
  const h = grid.length, w = grid[0].length;
  return (ch, x, y) => {
    if (ch !== 'B') return false;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const q = (grid[y + dy] || [])[x + dx];
      if (q && q !== 'B') return false;
    }
    return true;
  };
}
function objectCells(map) {
  const s = new Set(map.objects.map((o) => o.x + ',' + o.y));
  return (x, y) => s.has(x + ',' + y);
}
const FINISH = Object.freeze({
  /* [cells, lattice px, cut, seed, map] */
  patches: [['deep1', 64, 0, 141, DOWN], ['deep3', 64, 0, 146, DOWN], ['B', 150, 0.52, 142, DOWN],
    ['D', 110, 0.62, 143, { '#635c55': '#5d5d5f' }]],
  every: 3.4, seed: 145,
  /* tried and dropped: the Sewer's bare earth (brown molehills on grey dust) and a second, lighter dust patch (the block's grey: the
     floor ran into the faces) */
  decals: { D: ['common/square_decal_chips_a', 'common/square_decal_chips_b', 'mill/pebbles', 'warren/cw_rubble'] },
});

/** The treadwheel crane and the weapon wagon (region-kits.js grounds.bellstone_cut.signature): generate-image-v2 128 px picks on
    hr-world-56-v2 (ground-note.json; the run's job ids were lost with its note, so each sidecar names its pick file). Taller than a
    fixture's 72 px, so each is a building: one closed sprite, solid on its footprint, casting a shadow. */
export function bellstonePieces(run) {
  for (const p of CUT_PIECES) {
    run('port-pixellab.mjs', ['object', '--set', SET, '--id', p.id, '--class', 'building', '--file', abs(p.file), '--object', p.file.replace('art/world-src/', ''),
      '--name', p.name, '--footprint', p.foot.join(',')]);
    const jp = join(ROOT, ART_DIR, SET, p.id + '.json'), sc = JSON.parse(readFileSync(jp, 'utf8'));
    sc.shadow = 'cast';
    sc.pixellab.tool = 'generate-image-v2';
    writeFileSync(jp, JSON.stringify(sc, null, 2) + '\n');
  }
}
