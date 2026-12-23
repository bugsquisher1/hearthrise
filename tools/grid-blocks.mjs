#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/grid-blocks.mjs — WRITE WHAT EACH HUNT MAP'S PROPS BLOCK INTO THE GRID THE ENGINE WALKS (lane/solid-props, Tyler
// 2026-12-09: "i do not like the fact that mobs and heros walk through" Wickstead's shed).
//
//   node tools/grid-blocks.mjs            print every grid whose blocks are stale; exit 1 if any is
//   node tools/grid-blocks.mjs --write    rewrite them, and make each map row take its blocks from its grid
//
// The engine reads a map's grid alone (src/core/hunt-ground.js; the edge ships no map row and no atlas). What a placed sprite
// blocks is its class and footprint in the atlas manifests (src/data/world/terrain.js OPEN_CLASSES: every other class is solid
// on its footprint), so the client's compiled collision mask is written into the grid as data: the tiles its props and
// buildings block, as runs [x, y, length] along a row (src/world/core/map-compile.js blockRuns). lintMap's L-BLOCKS
// (tests/world-core.mjs) is red until the grid holds exactly those, and tests/edge-bundle.mjs EB-6 until the map row takes them
// from the grid. Run it after placing, moving or removing a prop on a hunt map, beside the map's maskHash.
//
// A hunt map only: a walked map (the town, the cottage) is fought on by the training yard alone, whose dummy is the prop it
// stands on, so its grid stays terrain (L-BLOCKS refuses blocks there).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from '../tests/_is-main.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

/** Every sprite record of every shipped atlas, merged by id (what the renderer compiles a map with). */
async function sprites() {
  const { ATLAS_SETS } = await imp('src/data/world/atlas-sets.js');
  const out = {};
  for (const set of ATLAS_SETS) Object.assign(out, openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8'))).sprites);
  return out;
}

/** The two files of hunt map `id`: its grid (the engine's) and its map row (the renderer's), or null. */
function filesOf(id) {
  for (const [grid, row] of [[`src/data/world/maps/${id}.grid.js`, `src/data/world/maps/${id}.js`], [`src/data/grounds/${id}/grid.js`, `src/data/grounds/${id}/map.js`]]) {
    if (existsSync(join(ROOT, grid)) && existsSync(join(ROOT, row))) return { grid, row };
  }
  return null;
}

/** The `blocks` field as it is written into a grid: one line a map row, each run [x,y,length] (the edge ships these bytes). */
export function blocksText(runs) {
  const lines = [];
  for (const r of runs) {
    const last = lines[lines.length - 1];
    if (last && last.y === r[1]) last.runs.push(r); else lines.push({ y: r[1], runs: [r] });
  }
  return '  blocks: Object.freeze([\n' + lines.map((l) => '    ' + l.runs.map((r) => '[' + r.join(',') + ']').join(', ') + ',\n').join('') + '  ]),\n';
}

const FIELD = /\n {2}blocks: Object\.freeze\(\[\n[\s\S]*?\n {2}\]\),\n/;
/* the same field in a pack's grid, which tools/pack/files.mjs writes on one line */
const PACK_FIELD = /"blocks": \[(?: \[ \d+, \d+, \d+ \],?)* \]/;
const packBlocks = (runs) => '"blocks": [' + runs.map((r) => ' [ ' + r.join(', ') + ' ]').join(',') + ' ]';

/** A grid's text with `runs` as its blocks (none: the field removed). Throws on a blocks field it did not write. */
export function withBlocks(text, runs) {
  const field = runs.length ? blocksText(runs) : '';
  if (FIELD.test(text)) return text.replace(FIELD, '\n' + field);
  if (runs.length && PACK_FIELD.test(text)) return text.replace(PACK_FIELD, packBlocks(runs));
  if (/\bblocks\b/.test(text)) throw new Error('a blocks field this tool did not write');
  if (!field) return text;
  const end = text.lastIndexOf('});');
  if (end < 0) throw new Error('no closing }); to write before');
  /* the last field before it ends its line with a comma (a grid written on one line, as tools/pack.mjs writes one, ends `] });`) */
  const head = text.slice(0, end).replace(/\s*$/, '');
  return head + (head.endsWith(',') ? '' : ',') + '\n' + field + text.slice(end);
}

/** A map row's text taking `blocks` from its grid, beside its rows (the file's own quoting and layout). */
export function rowTakesBlocks(text) {
  if (/["]?blocks["]?: grid\.blocks/.test(text)) return text;
  const m = /("?)rows\1: grid\.rows,/.exec(text);
  if (!m) throw new Error('no rows: grid.rows to stand beside');
  const lineStart = text.lastIndexOf('\n', m.index) + 1;
  const indent = text.slice(lineStart, m.index);
  const key = m[1] + 'blocks' + m[1] + ': grid.blocks,';
  const at = m.index + m[0].length;
  return text.slice(0, at) + (/^\s*$/.test(indent) ? '\n' + indent + key : ' ' + key) + text.slice(at);
}

async function main(write) {
  const { WORLD_MAPS, STAGED_MAPS } = await imp('src/data/world/maps/index.js');
  const { compileMap, blockRuns } = await imp('src/world/core/map-compile.js');
  const { MATERIALS, OPEN_CLASSES } = await imp('src/data/world/terrain.js');
  const tables = { materials: MATERIALS, sprites: await sprites(), openClasses: OPEN_CLASSES, lights: {} };
  let stale = 0;
  for (const row of [...WORLD_MAPS, ...STAGED_MAPS].filter((r) => r.kind === 'hunt')) {
    const files = filesOf(row.id);
    if (!files) { console.error('✗ ' + row.id + ': no grid and map row file pair (maps/<id>.grid.js + maps/<id>.js, or grounds/<id>/grid.js + map.js)'); stale++; continue; }
    const runs = blockRuns(compileMap(row, tables), MATERIALS);
    const gridPath = join(ROOT, files.grid), rowPath = join(ROOT, files.row);
    const gridText = readFileSync(gridPath, 'utf8'), rowText = readFileSync(rowPath, 'utf8');
    const nextGrid = withBlocks(gridText, runs), nextRow = runs.length ? rowTakesBlocks(rowText) : rowText;
    const tiles = runs.reduce((s, r) => s + r[2], 0);
    if (nextGrid === gridText && nextRow === rowText) { console.log('  ' + row.id.padEnd(20) + tiles + ' prop tile(s), current'); continue; }
    stale++;
    if (write) {
      writeFileSync(gridPath, nextGrid);
      writeFileSync(rowPath, nextRow);
    }
    console.log((write ? '✓ ' : '✗ ') + row.id.padEnd(20) + tiles + ' prop tile(s) in ' + runs.length + ' run(s)' + (write ? ', written' : ', stale') + ' (' + files.grid + ')');
  }
  if (!write && stale) { console.error('✗ grid-blocks: ' + stale + ' grid(s) stale: node tools/grid-blocks.mjs --write'); return 1; }
  return 0;
}

if (isMain(import.meta.url)) process.exit(await main(process.argv.includes('--write')));
