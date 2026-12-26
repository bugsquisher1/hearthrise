# Hunting ground redraws: handoff (Dec 25, 2026, 11:20 PM Central)

Branch `claude/project-thread-py05ie`. Page only: walk grids and `blocks` are never touched.

## What Tyler wants
- Every hunting ground **up to and including the Slake**, at or before noon on Dec 26. The Meadowbrook Thicket is the bar; one that isn't there waits.
- Judge from real hunts at normal zoom, in the NEW UI, as one uncut full lap on video, not stills. Send each video as it's done.
- Rich, detailed ground, but heroes, monsters and effects stand out first. Dark edges stay, play areas 10 to 15% brighter than the first Sewer, a little more glow from lights. Keep hero and monster art as it is.
- Every ground must be known from a screenshot with the interface hidden.

## Where each ground stands
| Ground | State |
|---|---|
| Mill Cellar, Sewer (brighter), Wickstead, Thicket, Glade | Done, in the noon set (a521c7ac8a on `claude/project-thread-s0advw`), videos sent |
| Coppercap Warrens | WIP here: `tools/world-art/warrens-ground.mjs` paints the new floor, walls, copper veins and chasm. Looked at as a picture only. Not built into the atlas, no new pieces, no tests, no video |
| Greenfire Smelter, Hask's Ford | Nothing painted. Only the drawing lists (`gen-2026-12-26-noon`) |
| Quickthorn Maze, Bellstone Cut | Were given to "Give the town a facelift" |
| Icehouse, Slake | Were given to "Do a full art sweep" |
| Ash Gardens, Tanyards | After noon. Drawings made (`gen-2026-12-26-polish/ash`, `tan`, `sheet`), no ground code. Monsters: 7495a0631c and 8a2cf29508 on `claude/project-thread-cbqaz2` |
| Wickstead polish | After noon. Commit 15f18b130f, reverted by 648a6d1eae: revert the revert to get it back. Varied forest edge, standing wheat, scarecrow, wagon, crates. Owed: full tests, a test for the wind and one for the plain-ground fallback, speed, video |
| Lime Kilns, Sallow Moss, Charwood, Cobalt Delvings, Gallowgate, the five closed grounds | Not started, worst first |

Shared code in 732d771f86 (wind, trees drawn into a wood's sheet, plain ground where a browser blocks reading pictures) is **not fully tested and in no release**. Only town-ground and world-core passed on it, with Wickstead's polish on top.

## Next steps
1. Fetch the drawings (below), look at every one.
2. Coppercap: fill `STANDS` in warrens-ground.mjs with the big pieces (they are drawn onto rock only), put small props on blocked cells, `build.mjs --set warren`, tune the light (`hunt-light.js` row, `pool-light.js`), test, film.
3. Greenfire: border made of slag heaps piled into the sheet, soot-dark earth and cobbles, glowing green slag. Today: orange earth on flat gray rock.
4. Hask's Ford: the open-ground painter with its river, muddy banks and a mixed wood border, plus barrows, banners and the watchtower. It shares its floor with the Muster Barrows: don't change those.
5. One commit per ground on the newest `claude/project-thread-s0advw`, each hash to the release thread as soon as it's done.

## Limits
- About 0.4 MB per ground, its monsters included (site 46.52 of 50 MB). The first download has about 850 bytes left: ground data loads late (`src/world/extras.js`), at most a color or two in tokens.css. 732d771f86 adds nine color tokens: measure it, trim if needed.
- Don't change `src/data/world/terrain.js` or map-compile: they are packed into the engine.
- An atlas page tops out at 2048 px.

## Drawings
- Second PixelLab account only, plan drawings, never credits. The key is on Tyler's PC only: never print, save or commit it. 1,096 were left before the noon batch; stop at 300.
- The noon jobs are in `art/world-src/gen-2026-12-26-noon`. Drawn and pushed, not looked at yet: all 12 Coppercap pieces (`cw`) and the three small prop sheets (Coppercap, Greenfire, Ford), 624f65e617d on `claude/project-thread-py05ie-draw`. 101 used, about 950 left, $0 credits.
- Not drawn: the big pieces for Greenfire and Hask's Ford. `node draw.mjs gs.json` and `node draw.mjs hf.json` on Tyler's PC, about 150 drawings.
- `view.mjs OUT COLS files...` lays pictures out to look at.

## How a ground is made
- **Open ground:** one painted sheet a ground, by its own script on `tools/world-art/ground-kit.mjs` (`stead-ground.mjs`, `thicket-ground.mjs`, `glade-ground.mjs`): floors, brook, wood and great trees are in the sheet, only what a hero can walk behind is an object. No hunt paints its floor in the browser any more; the town does (`src/world/core/ground-paint.js`).
- **Cave or room:** a painter by rule, like `sewer-ground.mjs`, `cellar-ground.mjs`, `warrens-ground.mjs`.
- `calm` boxes cover where the party fights: colors drawn to their middle, `lift` lightens. Every spawn sits in one. No props or litter there. No hunt floor is painted in the browser (TG-6).
- Solid props only on cells already blocked. A tall thing hides at most one walkable tile (TG-7). A tree in every 12x12 green window (L-TREES).
- Every color is on `art/world/palette.json`. Pieces: `import-ground-pieces.mjs`, then `build.mjs --set <set>`. Lights: `pool-light.js` LIT_PROPS. Wind, leaves, ash, dust: `src/data/world/hunt-wind.js`, keep it small.
- A dark, detailed floor swallows dark armor and bats. If a floor's brightness changes, the monsters' outlines need 3 to 1 again (world-assets).
- Tests: town-ground, world-core, world-assets (6 min), ground-dressing, world-light, world-hunt, hunt-scene, layering, module-preload, client-module-size, plain-words, type-tokens, the sheet tool's `--check`, perf budget, site size. Needs Node 23.6 or later.
- Film: `tools/qa/stress-scene.mjs` shows the OLD UI. For the new one, set localStorage `hr-ui-skin` to `iron`, reload, press "Play <hero>", then film a whole lap.

## Tyler's notes still to build
- **Ash Gardens:** charred statues, dead ornamental gardens, blackened fountains, ash-covered paths, glowing embers, occasional drifting ash, burned hedges, ruined architecture. Keep the floor light.
- **Tanyards:** stretching racks, large vats, abandoned workshops, hanging hides, discolored runoff and drainage channels, more varied edges. Keep the floor dark.
- **Wickstead:** varied canopy shapes, exposed trunks, fallen branches; landmarks at the edge; moving wheat, leaves and grass, dust under feet.
- Outfits that get lost on calm floors: Quarry Brute, plain worker looks; Flamebearer, Emberkeeper and Sweep's Coat show no weapon.
