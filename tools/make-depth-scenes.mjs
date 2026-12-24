#!/usr/bin/env node
// tools/make-depth-scenes.mjs - draws HUNTING DEPTH'S PICTURES (?ui=iron): every hunting ground's own setting, at the way in and at Depths 1, 10 and 20,
// and the three boss rooms over Call Out and Boss Hall.
//   node tools/make-depth-scenes.mjs          write assets/ui/iron/depth/<hunt>-<size>.png and boss-<hunt>-<size>.png
//   node tools/make-depth-scenes.mjs --check  exit 1 if a committed picture, or a row of src/data/depth-scenes.js or boss-rooms.js, differs from the drawing
// The drawing is the owner-approved prototype's (art/ui-concepts/2026-12-21/hunts-refined/scenes.js, 2026-12-22), run in Chromium without the
// creature and the coin, which the game lays over it (src/shell/windows/depth-scene.js). Sizes come from src/data/depth-scenes.js. No generated art.
// A boss room is the approved prototype's too (art/ui-concepts/2026-12-23/boss-fights/room.js), saved in full light: the game lights it with the lamps of
// src/data/boss-rooms.js and stands the figures in it (src/shell/windows/boss-room.js). Unlit it has few colours, so it packs small.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOptions } from '../tests/_chrome.mjs';
import { encodeSheetPNG, decodePNG, pixelHash } from './world-art/png.mjs';
import { SCENE_SIZES, DEPTH_LIGHT } from '../src/data/depth-scenes.js';
import { ROOM_SIZES, BOSS_ROOMS, floorAt } from '../src/data/boss-rooms.js';

const DRAWING = new URL('../art/ui-concepts/2026-12-21/hunts-refined/scenes.js', import.meta.url);
const ROOMS = new URL('../art/ui-concepts/2026-12-23/boss-fights/room.js', import.meta.url);
const OUT = new URL('../assets/ui/iron/depth/', import.meta.url);
const COLOURS = 256;

/* what scenes.js expects around it: an element maker, the fixed noise, and the two prototype functions it replaces */
const STAGE = 'var el=(t,c)=>{const e=document.createElement(t);if(c)e.className=c;return e},'
  + 'rng=(s)=>()=>(s=(s*16807)%2147483647)/2147483647,depthScene,depthBar=()=>null;';

/** The picture in at most 256 colours, so it packs as an indexed PNG: the rarest colours take the nearest common one. */
function held({ width, height, data }) {
  const count = new Map(), at = (i) => (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
  for (let i = 0; i < data.length; i += 4) count.set(at(i), (count.get(at(i)) || 0) + 1);
  const kept = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || a - b).slice(0, COLOURS), to = new Map(kept.map((c) => [c, c]));
  const far = (a, b) => ((a >> 16) - (b >> 16)) ** 2 + (((a >> 8) & 255) - ((b >> 8) & 255)) ** 2 + ((a & 255) - (b & 255)) ** 2;
  for (const c of count.keys()) if (!to.has(c)) to.set(c, kept.reduce((best, k) => (far(k, c) < far(best, c) ? k : best)));
  const out = Buffer.from(data);
  for (let i = 0; i < out.length; i += 4) { const c = to.get(at(i)); out[i] = c >> 16; out[i + 1] = (c >> 8) & 255; out[i + 2] = c & 255; }
  return { width, height, data: out };
}

async function draw() {
  const browser = await chromium.launch(launchOptions());
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: STAGE });
    await page.addScriptTag({ content: readFileSync(DRAWING, 'utf8') });
    await page.addScriptTag({ content: readFileSync(ROOMS, 'utf8') });
    return await page.evaluate(({ hunts, sizes, bosses, rooms }) => {
      /* global SCENE, bossRoom */
      const light = Object.fromEntries(Object.entries(SCENE.S).map(([k, g]) => [k, [g.mid, g.deep]])), pictures = {};
      for (const hunt of hunts) for (const [size, { w, h, left }] of Object.entries(sizes)) {
        const cv = SCENE.scene(w * 2, { ground: hunt, h, left: left * 2, bare: true });
        pictures[hunt + '-' + size] = { width: w, height: h, data: Array.from(cv.getContext('2d').getImageData(0, 0, w, h).data) };
      }
      /* where the drawing puts its lights and figures at each size, to hold the data to */
      const places = {};
      for (const hunt of bosses) for (const [size, { w, h }] of Object.entries(rooms)) {
        const cv = bossRoom.bare(w, h, hunt), room = bossRoom.ROOMS[hunt], F = h - Math.round(h * 0.24);
        pictures['boss-' + hunt + '-' + size] = { width: w, height: h, data: Array.from(cv.getContext('2d').getImageData(0, 0, w, h).data) };
        places[hunt + '-' + size] = { dark: room.dark, tint: room.tint, boss: room.boss, adds: room.adds, gloom: room.gloom || 0.26, lamps: room.lamps(w, F).map((l) => [l.x, l.y, l.r, ...l.c]), fires: room.fires(w, F).map(([x, y, n]) => [x, y, n]) };
      }
      return { light, pictures, places };
    }, { hunts: Object.keys(DEPTH_LIGHT), sizes: SCENE_SIZES, bosses: Object.keys(BOSS_ROOMS), rooms: ROOM_SIZES });
  } finally { await browser.close(); }
}

const { light, pictures, places } = await draw(), check = process.argv.includes('--check'), wrong = [];
for (const [hunt, inks] of Object.entries(DEPTH_LIGHT)) {
  const drawn = light[hunt] && light[hunt].map((c) => parseInt(c.slice(1), 16));
  if (!drawn || drawn.join() !== inks.join()) wrong.push('src/data/depth-scenes.js DEPTH_LIGHT.' + hunt + ' is not the drawing\'s own light');
}
for (const [hunt, r] of Object.entries(BOSS_ROOMS)) for (const [size, { w, h }] of Object.entries(ROOM_SIZES)) {
  const F = floorAt(h), y = (l) => (l.top === undefined ? F - l.up : -l.top), near = (list) => JSON.stringify(list, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
  const row = { dark: r.dark, tint: r.tint, boss: r.boss, adds: r.adds, gloom: r.gloom, lamps: r.lamps.map((l) => [w * l.x, y(l), l.r, ...l.c]), fires: r.fires.map((f) => [w * f.x + f.dx, F - f.up, f.h]) };
  if (near(row) !== near(places[hunt + '-' + size])) wrong.push('src/data/boss-rooms.js BOSS_ROOMS.' + hunt + ' is not the drawing\'s own at size ' + size);
}
mkdirSync(OUT, { recursive: true });
const files = new Set(Object.keys(pictures).map((k) => k + '.png'));
for (const f of readdirSync(OUT)) if (!files.has(f)) { if (check) wrong.push(f + ' has no row'); else rmSync(new URL(f, OUT)); }
let bytes = 0, written = 0;
for (const [name, raw] of Object.entries(pictures)) {
  const img = held(raw), file = new URL(name + '.png', OUT);
  let same = false;
  try { same = pixelHash(decodePNG(readFileSync(file))) === pixelHash(img); } catch { /* missing or unreadable: not the same */ }
  if (check && !same) wrong.push(name + '.png differs from the drawing');
  /* a picture that is already the drawing keeps its file: another packer may have made it smaller */
  if (!check && !same) { const png = encodeSheetPNG(img); bytes += png.length; writeFileSync(file, png); written++; }
}
if (wrong.length) { console.error('make-depth-scenes: ' + wrong.length + ' wrong\n  ' + wrong.join('\n  ')); process.exit(1); }
console.log('make-depth-scenes: ' + (check ? files.size + ' pictures match the drawing' : written + ' of ' + files.size + ' pictures written, ' + Math.round(bytes / 1024) + ' KB'));
