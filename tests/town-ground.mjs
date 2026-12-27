#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/town-ground.mjs — THE TOWN'S PAINTED GROUND AND ITS LIGHTS (owner, 2026-12-25: the town's facelift).
//
//   TG-1  the painter paints Havora: every kind of ground is there, water only where the map has water, never on a tile the map draws itself
//   TG-2  painted in slices it is the picture painted in one go, and one slice is never a whole chunk's work
//   TG-3  two chunks meet without a seam: the same px painted from either side is the same color
//   TG-4  the painter comes late (src/world/extras.js): no module of the World reads it except through extras-door.js, and world-boot.js waits for
//         it before a scene opens; a chunk drawn before it is painted again once it is in
//   TG-5  every light with a flame puts it inside its own drawing, and every glow names a light the game has
//   TG-6  a hunting ground is never painted this way: its floor is one finished sheet, so a browser that blocks reading pictures shows it whole
//   TG-7  a big tree on Wickstead, the Meadowbrook Thicket or the Mosslight Glade hides at most one tile a hero can stand on (its opaque px over a third of a body)
//   TG-8  a browser that guards what is read from a canvas still shows the town: one that shifts each color a shade (Brave, Safari's private windows)
//         paints the same picture, one that hands back made-up pixels (Tor, LibreWolf) gets the map's own tiles
//   TG-9  a square once painted is kept for the page: painted for the next hero's town it is copied, the same px, and a town with its houses elsewhere
//         never gets the old one's ground
//   TG-10 the quarry can be walked by eye (Tyler, 2026-12-26: "kinda janky to walk through and see your character"): its floor is quieter than a street, rock is drawn
//         in the middle of the tiles that block and of no tile a hero stands on, and no boulder lies where a hero would walk through it
//
//   node tests/town-ground.mjs            the rules
//   node tests/town-ground.mjs --mutate   each planted defect turns its rule red
// mutant-anchors: none — every mutant is planted in memory
// ci-step: client-guards-5 | Town ground - the painted streets, water and lights hold together
// ci-run: node tests/town-ground.mjs
// ci-run: node tools/mutant-gate.mjs node tests/town-ground.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { decodePNG } from '../tools/world-art/png.mjs';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const imp = (p) => import(new URL('../src/' + p, import.meta.url).href);
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const { createGroundPainter, surface } = await imp('world/core/ground-paint.js');
const { STREETS, STREET_TEXTURES } = await imp('data/world/town/streets.js');
const { WORLD_MAPS } = await imp('data/world/maps/index.js');
const MC = await imp('world/core/map-compile.js');
const TR = await imp('data/world/drawn.js');
const { GLOW } = await imp('data/world/pool-light.js');
const manifest = (set) => openManifest(JSON.parse(read('assets/world/atlas-' + set + '.json')));
const { TOWN_SETS } = await imp('data/world/atlas-sets.js');
const { openManifest } = await imp('data/world/art-budget.js');
const sprites = Object.assign({}, ...TOWN_SETS.map((s) => manifest(s).sprites));
const row = WORLD_MAPS.find((m) => m.id === 'town_common');
const map = MC.compileMap(row, { materials: TR.MATERIALS, sprites: new Proxy(sprites, { get: (t, k) => t[k] || { class: 'decal', footprint: [1, 1], frame: [32, 32], anchor: [16, 31] } }), openClasses: TR.OPEN_CLASSES, lights: TR.LIGHTS });

const T = 32, SIZE = 512, own = (x, y) => map.ground[y * map.w + x];
const isWater = (x, y) => own(x, y) === 'water' || own(x, y) === 'deck';
const kept = (x, y) => x >= map.w || y >= map.h || map.streets.keep.includes(own(x, y));
/* one flat color a texture, far enough apart that a shaded px still names its texture */
const NAMES = STREET_TEXTURES.map((id) => id.split('_')[1]);
const pal = Uint32Array.from(NAMES.flatMap((n, i) => [0.5, 0.75, 1].map((k) => (0xff000000 | (Math.round((40 + i * 24) * k) << 16) | (Math.round((200 - i * 20) * k) << 8) | Math.round((60 + ((i * 67) % 160)) * k)) >>> 0)));
const surfaces = Object.fromEntries(NAMES.map((n, i) => [n, surface(new Uint8Array(64 * 64).fill(i * 3 + 2), 64, 64, pal, { stones: n === 'cobble' || n === 'gravel', joint: 1 })]));
const plan = Object.assign({}, map.streets, { walls: [], plots: [], by: (x, y) => map.streets.lots[own(x, y)] || map.streets.tiles[own(x, y)] || null });
const painter = (o = {}) => createGroundPainter(Object.assign({ plan, surfaces, pal, w: map.w, h: map.h, T, water: isWater, keep: kept }, o));

/** The grounds under big trees. */
const WOODED = WORLD_MAPS.filter((m) => ['wickstead', 'meadowbrook_thicket', 'mosslight_glade'].includes(m.id));

/** The big trees' own drawings: id -> is its px (x, y) opaque. */
const TREES = (() => {
  const own = {};
  for (const set of ['townside', 'forest', 'glade']) {
    const at = manifest(set), pages = [''].concat(['.2', '.3']).map((n) => { try { return decodePNG(readFileSync(join(ROOT, 'assets/world/atlas-' + set + n + '.png'))); } catch { return null; } });
    for (const [id, s] of Object.entries(at.sprites)) {
      if (s.class !== 'crown' && id !== 'mg_moss_willow') continue;
      const [fx, fy, page = 0] = Object.values(Object.values(s.anims)[0].dirs)[0][0], p = pages[page];
      own[id] = { s, solid: (x, y) => x >= 0 && y >= 0 && x < s.frame[0] && y < s.frame[1] && p.data[((fy + y) * p.width + fx + x) * 4 + 3] > 128 };
    }
  }
  return own;
})();

/** The open tiles behind placed tree `o` where more than a third of a standing body is under it. */
function hidden(row, o) {
  const { s, solid } = TREES[o.id], X = o.x * T + (s.footprint[0] * T) / 2 - s.anchor[0], Y = (o.y + s.footprint[1]) * T - 1 - s.anchor[1], B = MC.BASE_BODY, out = [];
  const open = (x, y) => { const m = TR.MATERIALS[row.legend[(row.rows[y] || '')[x]]]; return !!m && !m.solid && !row.blocks.some(([a, b, n]) => b === y && x >= a && x < a + n); };
  for (let y = Math.max(0, Math.floor(Y / T)); y < o.y; y++) for (let x = Math.floor(X / T); x <= (X + s.frame[0]) / T; x++) {
    if (!open(x, y)) continue;
    let n = 0;
    for (let j = 0; j < B.h; j++) for (let i = 0; i < B.w; i++) if (solid(x * T + (T - B.w) / 2 + i - X, y * T + T - 1 - B.h + j - Y)) n++;
    if (n > (B.w * B.h) / 3) out.push([x, y]);
  }
  return out;
}

/** The painter render/street-paint.js makes for map `m` where the browser hands `read(v, i)` back for pixel i of a canvas. */
const SHEET = (() => { const p = decodePNG(readFileSync(join(ROOT, 'assets/world/atlas-townside.png'))); return { w: p.width, px: new Uint32Array(Uint8Array.from(p.data).buffer) }; })();
const { createStreetPaint } = await imp('world/render/street-paint.js'), TERRAINS = (await imp('world/core/book.js')).createBook({ townside: manifest('townside') }).terrains;
function painterIn(read, m, page = {}, has = sprites) {
  const canvas = () => { const c = { width: 0, height: 0, px: null }; c.getContext = () => ({
    drawImage(img, sx, sy, w, h, dx, dy) { c.px = c.px || new Uint32Array(c.width * c.height); for (let y = 0; y < h; y++) c.px.set(img.px.subarray((sy + y) * img.w + sx, (sy + y) * img.w + sx + w), (dy + y) * c.width + dx); },
    getImageData: () => ({ data: { buffer: Uint32Array.from(c.px, read).buffer } }) }); return c; };
  const it = createStreetPaint(Object.assign(page, { createElement: canvas })).painterOf(m, { book: { terrains: TERRAINS, sprites: has }, images: { townside: SHEET }, tables: { materials: TR.MATERIALS } }, T);
  for (let r = it.next(); ; r = it.next()) if (r.done) return r.value;
}
const SHIFTED = (by) => (v, i) => (i % 3 ? v : (v ^ (by << (8 * ((i / 3) % 3)))) >>> 0), MADE_UP = (v, i) => (0xff000000 | Math.imul(i + 1, 2654435761)) >>> 0;

/** A chunk of the river and one of the streets. */
const CHUNKS = (() => {
  const count = (cx, cy, f) => { let n = 0; for (let y = cy * 16; y < cy * 16 + 16; y++) for (let x = cx * 16; x < cx * 16 + 16; x++) if (x < map.w && y < map.h && f(x, y)) n++; return n; };
  const all = []; for (let cy = 0; cy < 7; cy++) for (let cx = 0; cx < 12; cx++) all.push([cx, cy]);
  const best = (f) => all.reduce((a, c) => (count(...c, f) > count(...a, f) ? c : a));
  return { river: all.find(([x, y]) => { const n = count(x, y, isWater); return n > 60 && n < 160; }) || best(isWater), kept: best(kept), square: [6, 3] };
})();

export function findings(o = {}) {
  const bad = [], say = (rule, msg) => bad.push(rule + ' ' + msg);
  const P = o.painter || painter();
  const paint = ([cx, cy]) => P.paint(cx * SIZE, cy * SIZE, SIZE, new Uint32Array(SIZE * SIZE));
  const river = paint(CHUNKS.river), square = paint(CHUNKS.square), held = paint(CHUNKS.kept);
  /* TG-1 */
  const colors = new Set([...river, ...square]);
  if (colors.size < 8) say('TG-1', 'only ' + colors.size + ' colors on two chunks: the ground is not being painted');
  const water = new Set(pal.slice(NAMES.indexOf('water') * 3, NAMES.indexOf('water') * 3 + 3));
  let far = 0, wet = 0;
  for (let i = 0; i < river.length; i++) if (water.has(river[i])) {
    wet++;
    const x = CHUNKS.river[0] * 16 + ((i % SIZE) >> 5), y = CHUNKS.river[1] * 16 + ((i / SIZE | 0) >> 5);
    let near = false;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (x + a >= 0 && y + b >= 0 && x + a < map.w && y + b < map.h && isWater(x + a, y + b)) near = true;
    if (!near) far++;
  }
  if (wet < 2000) say('TG-1', 'only ' + wet + ' px of water on the river\'s chunk');
  if (far) say('TG-1', far + ' px of water more than a tile from the map\'s water: a hero would walk on it');
  let over = 0;
  for (let i = 0; i < held.length; i++) if (held[i] && kept(CHUNKS.kept[0] * 16 + ((i % SIZE) >> 5), CHUNKS.kept[1] * 16 + ((i / SIZE | 0) >> 5))) over++;
  if (over) say('TG-1', over + ' px painted over tiles the map draws itself');
  /* TG-2 */
  const sliced = new Uint32Array(SIZE * SIZE), it = P.steps(CHUNKS.river[0] * SIZE, CHUNKS.river[1] * SIZE, SIZE, sliced);
  let n = 0; while (!it.next().done) n++;
  if (n < 32) say('TG-2', 'a chunk is painted in ' + n + ' slice(s): one long task');
  if (sliced.some((v, i) => v !== river[i])) say('TG-2', 'a chunk painted in slices differs from one painted in one go');
  /* TG-3 */
  const [rx, ry] = CHUNKS.river, half = P.paint(rx * SIZE + SIZE / 2, ry * SIZE, SIZE, new Uint32Array(SIZE * SIZE));
  let seam = 0;
  for (let y = 8; y < SIZE - 8; y++) for (let x = SIZE / 2 + 8; x < SIZE - 8; x++) if (river[y * SIZE + x] !== half[y * SIZE + x - SIZE / 2]) seam++;
  if (seam > SIZE * SIZE * 0.002) say('TG-3', seam + ' px differ when the same ground is painted from another corner: chunks meet in a seam');
  /* TG-4 */
  const src = o.src || read;
  for (const f of ['src/world/render/ground-chunks.js', 'src/world/render/canvas-backend.js', 'src/world/walk-scene.js', 'src/world/town-scene.js', 'src/world/world-boot.js', 'src/world/core/ambient.js'])
    if (/from '[^']*(?:street-paint|ground-paint|hero-rim|town-trips|\/extras)\.js'/.test(src(f))) say('TG-4', f + ' reads the late half itself: it is in the first download again');
  if (!/await Promise\.all\(\[loadManifests\(art\), loadExtras\(\)\]\)/.test(src('src/world/world-boot.js'))) say('TG-4', 'a scene opens without waiting for the late half: the streets would change under the player');
  if (!/const paintIn = \(\) => arrived\(paints\.set\) && !!extras\(\);/.test(src('src/world/render/ground-chunks.js'))) say('TG-4', 'a chunk drawn before the painter came is kept as it is');
  /* TG-5 */
  const lights = o.lights || TR.LIGHTS;
  for (const [id, l] of Object.entries(lights)) {
    if (!l.flame) continue;
    const s = sprites[id];
    if (!s) continue;
    const x = s.anchor[0] + l.flame[0], y = s.anchor[1] - (s.footprint[1] * T) / 2 + l.flame[1];
    if (x < 0 || y < 0 || x > s.frame[0] || y > s.frame[1]) say('TG-5', id + '\'s flame at ' + [Math.round(x), Math.round(y)] + ' is off its ' + s.frame.join('x') + ' drawing');
  }
  const css = src('src/styles/tokens.css');
  for (const t of Object.keys((o.glow || GLOW).tints)) if (!css.includes('--world-light-' + t + ':')) say('TG-5', 'the glow of ' + t + ' has no color');
  /* TG-6 */
  for (const m of o.maps || WORLD_MAPS) if (m.kind === 'hunt' && m.streets) say('TG-6', m.id + ' paints its floor in the browser: some browsers would show it bare');
  /* TG-7 */
  let stand = 0;
  for (const m of WOODED) for (const t of (o.trees || m.objects).filter((q) => TREES[q.id])) {
    const h = hidden(m, t);
    stand++;
    if (h.length > 1) say('TG-7', m.id + ': ' + t.id + ' at ' + [t.x, t.y] + ' stands in front of ' + h.length + ' tiles a hero walks, such as ' + h[0]);
  }
  if (!stand) say('TG-7', 'no big tree was looked at: their ids or sheets have moved');
  /* TG-8 */
  const lay = (P2) => (P2 && P2.paint ? P2.paint(CHUNKS.square[0] * SIZE, CHUNKS.square[1] * SIZE, SIZE, new Uint32Array(SIZE * SIZE)) : null);
  const plainly = lay(painterIn((v) => v, map)), guarded = lay(painterIn(SHIFTED(o.shift || 1), map));
  if (!plainly || !guarded || plainly.some((v, i) => v !== guarded[i])) say('TG-8', 'a browser that shifts each color a shade does not paint the town as others do');
  if (painterIn(MADE_UP, map)) say('TG-8', 'made-up pixels are painted over the town\'s own tiles');
  /* TG-9 */
  const page = {}, turns = (P9, out9) => { const q = P9.steps(CHUNKS.square[0] * SIZE, CHUNKS.square[1] * SIZE, SIZE, out9); let k = 0; while (!q.next().done) k++; return k; };
  const one = new Uint32Array(SIZE * SIZE), two = new Uint32Array(SIZE * SIZE), bare = new Uint32Array(SIZE * SIZE);
  turns(painterIn((v) => v, map, page), one);
  const again = turns(painterIn((v) => v, Object.assign({}, map), o.forgets ? {} : page), two), houses = o.oneTown ? sprites : {};
  turns(painterIn((v) => v, Object.assign({}, map), page, houses), bare);
  if (again) say('TG-9', 'the next hero\'s town paints ' + again + ' slices of a square this page has painted');
  if (one.some((v, i) => v !== two[i] || v !== plainly[i])) say('TG-9', 'a square kept for the page is not the one that was painted');
  if (!one.some((v, i) => v !== bare[i])) say('TG-9', 'a town without its houses is given the ground of the one with them');
  /* TG-10 */
  const spread = (id) => { const t = TERRAINS[id], [cols, rows] = t.cycle, L = []; for (const [sx, sy] of t.tiles['1111'].slice(0, cols * rows)) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const v = SHEET.px[(sy + y) * SHEET.w + sx + x]; L.push(0.3 * (v & 255) + 0.59 * ((v >> 8) & 255) + 0.11 * ((v >> 16) & 255)); } const m = L.reduce((a, v) => a + v, 0) / L.length; return Math.sqrt(L.reduce((a, v) => a + (v - m) ** 2, 0) / L.length); };
  const loud = spread(o.floor || 'townside_gravel'), street = spread('townside_cobble');
  if (loud > street * 0.75) say('TG-10', 'the quarry\'s floor varies by ' + loud.toFixed(1) + ' in light, a street by ' + street.toFixed(1) + ': a hero is lost on it');
  const R = NAMES.indexOf('rock') * 3, stone = new Set(pal.slice(R, R + 3)), blocks = (x, y) => ['rock', 'peak'].includes(plan.by(x, y)), Q = o.quarry || P;
  let wrong = 0, asked = 0, first = '';
  for (const [cx, cy] of [[10, 1], [11, 1], [10, 2], [11, 2]]) {
    const px = Q.paint(cx * SIZE, cy * SIZE, SIZE, new Uint32Array(SIZE * SIZE));
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const X = cx * 16 + x, Y = cy * 16 + y;
      if (X >= map.w || Y < 29 || Y >= 53 || !(blocks(X, Y) || own(X, Y) === 'gravel')) continue;
      asked++;
      if (stone.has(px[(y * T + 16) * SIZE + x * T + 16]) !== blocks(X, Y)) { wrong++; first = first || X + ',' + Y; }
    }
  }
  if (asked < 300) say('TG-10', 'only ' + asked + ' tiles of the quarry looked at: it has moved');
  if (wrong) say('TG-10', wrong + ' tiles of the quarry look open and block, or look like rock and are open, such as ' + first);
  for (const b of o.things || map.objects) if (/^(havora_scree|corner_rubble)/.test(b.id) && own(b.x, b.y) === 'gravel') say('TG-10', b.id + ' at ' + [b.x, b.y] + ' looks like ore and a hero walks through it');
  return bad;
}

const MUTANTS = [
  ['TG-1', 'water painted wherever the map is dry', () => ({ painter: painter({ water: (x, y) => !isWater(x, y) }) })],
  ['TG-1', 'the map\'s own tiles are painted over', () => ({ painter: painter({ keep: () => false }) })],
  ['TG-2', 'a chunk in one task', () => { const p = painter(); return { painter: { paint: p.paint, steps: function* (...a) { p.paint(...a); } } }; }],
  ['TG-3', 'each chunk lays its ground from its own corner', () => { const p = painter(); return { painter: { steps: p.steps, paint: (x, y, s, out) => p.paint(x + (x % 512 ? 40 : 0), y, s, out) } }; }],
  ['TG-4', 'the World waits for nothing', () => ({ src: (f) => read(f).replace('loadManifests(art), loadExtras()]', 'loadManifests(art)]') })],
  ['TG-4', 'the painter back in the first download', () => ({ src: (f) => read(f) + (f.endsWith('ground-chunks.js') ? '\nimport { surface } from \'../core/ground-paint.js\';\n' : '') })],
  ['TG-4', 'an early chunk kept', () => ({ src: (f) => read(f).replace(' && !!extras();', ';') })],
  ['TG-5', 'a lantern\'s flame in the air beside it', () => ({ lights: Object.assign({}, TR.LIGHTS, { town_lamp: Object.assign({}, TR.LIGHTS.town_lamp, { flame: [90, 0] }) }) })],
  ['TG-5', 'a glow for a light there is none of', () => ({ glow: { tints: { moonbeam: [10, 1] } } })],
  ['TG-6', 'a hunting ground on the town\'s painter', () => ({ maps: WORLD_MAPS.map((m) => (m.id === 'wickstead' ? { ...m, streets: row.streets } : m)) })],
  ['TG-7', 'the trees\' names have moved', () => ({ trees: [] })],
  ['TG-8', 'colors shifted further than the palette can put right', () => ({ shift: 64 })],
  ['TG-9', 'nothing is kept', () => ({ forgets: true })],
  ['TG-9', 'one ground for every town', () => ({ oneTown: true })],
  ['TG-10', 'a floor as busy as a street', () => ({ floor: 'townside_cobble' })],
  ['TG-10', 'rock drawn a tile off what blocks', () => { const p = painter(); return { quarry: { paint: (x, y, s, out) => p.paint(x + T, y, s, out) } }; }],
  ['TG-10', 'a boulder on the quarry\'s floor', () => ({ things: [{ id: 'havora_scree_a', x: 178, y: 42 }] })],
  ['TG-7', 'a birch in front of the path to the bridge', () => ({ trees: [{ id: 'town_birch', x: 25, y: 8 }] })],
];

if (process.argv.includes('--mutate')) {
  let red = findings().length;
  if (red) console.log('  ✗ the shipped town is red');
  for (const [rule, what, make] of MUTANTS) {
    const got = findings(make()).some((b) => b.startsWith(rule));
    if (!got) red++;
    console.log((got ? '  ✓ caught ' : '  ✗ MISSED ') + rule + ' ' + what);
  }
  process.exit(red ? 1 : 0);
}
const bad = findings();
for (const b of bad) console.log('  ✗ ' + b);
console.log('town-ground: ' + (bad.length ? 'RED' : 'green'));
process.exit(bad.length ? 1 : 0);
