// ════════════════════════════════════════════════════════════════════════
// tools/lib/closed-art.mjs — THE SHEETS OF THE GROUNDS NOBODY CAN ENTER YET.
//
// A closed ground (src/data/grounds/<id>/pack.js status 'staged') is on no player's screen, so its atlas sheets stay out of the site until it
// opens: seven of them and the Catacombs were 3.1 MB of a 34 MB site (2026-12-23). What a map draws is asked of src/world/scene-sets.js, the
// module the game loads its sheets by, so nothing here is listed by hand: the opening moves the ground's map from STAGED_MAPS to WORLD_MAPS and
// its sheets are published with it. A sheet an open map draws from too is never closed. The MANIFESTS (the .json) are always published: the World
// and the Book read every hunting ground's behind the town, and a missing one is a 404 on every sign-in.
//   tools/build-site.mjs SITE-15 holds the site to it. Node only.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * The image paths only closed maps draw from, in the tree at `root`.
 * @param {string} root
 * @param {string[]} [opened]  map ids counted as open whatever their pack says (the proof's opened ground)
 * @returns {Promise<string[]>}
 */
export async function closedSheets(root, opened = []) {
  const at = (p) => import(pathToFileURL(join(root, p)).href);
  await at('src/world/hunt-maps.js');   // the hunting grounds' maps join the town's (src/world/hunt-door.js)
  const [sets, maps, mapc, bookm, scenes, terrain, { atlasPaths, openManifest }] = await Promise.all([at('src/data/world/atlas-sets.js'), at('src/data/world/maps/index.js'),
    at('src/world/core/map-compile.js'), at('src/world/core/book.js'), at('src/world/scene-sets.js'), at('src/data/world/terrain.js'), at('src/data/world/art-budget.js')]);
  const manifests = Object.fromEntries(sets.ATLAS_SETS.map((s) => [s, openManifest(JSON.parse(readFileSync(join(root, atlasPaths(s).manifest), 'utf8')))]));
  const book = bookm.createBook(manifests);
  const tables = { materials: terrain.MATERIALS, sprites: book.sprites, openClasses: terrain.OPEN_CLASSES, treeClasses: terrain.TREE_CLASSES,
    lights: terrain.LIGHTS, terrains: book.terrains };
  const drawn = (rows) => new Set(rows.filter((r) => !r.grid || r.grid === 'base').flatMap((r) => scenes.sceneSets(mapc.compileMap(r, tables), r, book, tables)));
  const isOpen = (r) => opened.includes(r.id), open = drawn(maps.WORLD_MAPS.concat(maps.STAGED_MAPS.filter(isOpen)));
  return Array.from(drawn(maps.STAGED_MAPS.filter((r) => !isOpen(r)))).filter((s) => !open.has(s)).map((s) => atlasPaths(s).image).sort();
}
