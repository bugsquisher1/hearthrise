#!/usr/bin/env node
// tools/world-art/import-scythe-heroes.mjs — THE CHAIN SCYTHE, JAVELIN AND GRIMOIRE HEROES' SHEETS (art/chain-scythe-hero, 2026-12-24; free, no generation).
//
//   node tools/world-art/import-scythe-heroes.mjs [--id outfit_reaper]    lay the picked frames into art/world/<set>/<id>.{png,json}; then build.mjs --set <set>
//
// Sources: art/world-src/gen-2026-12-24/<look>/clips/<clip>/<facing>/<n>.png (its ledger.json has every paid call, words.json and clips.json the prompts).
// LAYS names, for a clip and a facing, the raw frames in order: 3 is that clip's own frame 3, 'draw/3' another folder's, '@se/attack/5' another facing's.
// `reap` is the swing's wind-up and then the haul on a bare pole (the game draws the flying blade and its chain, src/world/core/reap-marks.js).
// `circle` is the swing's blow pose turned through all eight facings, clockwise. A facing in MIRROR is its twin flipped.
// Every frame of a facing moves by one whole-pixel step, so its still's feet stand on the class anchor row. Exit 0 · 2 harness error.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build.mjs';
import { decodePNG, encodePNG, createImage } from './png.mjs';
import { holdLegs } from './idle-legs.mjs';
import { tidy } from '../../art/world-src/gen-2026-12-24/tidy.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const SRC = 'art/world-src/gen-2026-12-24/', F = 64;
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const FACINGS = Object.keys(NAME), CARD = ['s', 'e', 'n', 'w'], CLOCK = ['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se'];
const TIMING = { idle: [5, true], walk: [10, true], hit: [12, false], attack: [10, false, 3], death: [10, false], reap: [10, false, 3], circle: [16, false, 0], guard: [10, false], corpse: [0, false] };
const IDLE = [0, 1, 2, 1], WALK = [1, 2, 4, 5, 7, 8], HIT = [0, 1, 2, 3, 4], FALL = [0, 2, 4, 5, 6, 8];
const all = (v, fs = FACINGS) => Object.fromEntries(fs.map((f) => [f, v]));

/* `circle`: the blow pose in each facing, clockwise from the one the hero starts in. The blade is on the left from west round to north and on the right the
   rest of the way, so the turn reads as one sweep; '~' takes a facing flipped. */
const spin = (blow) => Object.fromEntries(FACINGS.map((f) => [f, CLOCK.map((_, i) => blow[CLOCK[(CLOCK.indexOf(f) + i) % 8]])]));
const of = (clip, ...lay) => lay.map((k) => (typeof k === 'number' ? `${clip}/${k}` : k));

export const LOOKS = {
  /* two builds of one hero: `slim` is worn (owner 2026-12-24: "slightly thinner maybe"); the first, broader one is kept whole as `reaper_broad`, off the game's sets: --id reaper_broad lays its
     sheet beside its clips, so a swap back is a copy and a build */
  outfit_reaper: {
    look: 'slim', set: 'wardrobe10', label: 'Reaper', swing: 'scythe', object: '8f7170e2-f01c-4dce-b928-85f4788740ff', mirror: { w: 'e' }, speck: 24, steel: true,
    lays: {
      idle: all(IDLE), walk: all(WALK), hit: all([0, 2, 4, 5, 7]),
      attack: { s: [0, 2, 3, 6, 7, 8], se: [0, 2, 3, 6, 7, 8], e: [0, 2, 4, 7, 7, 3], sw: [0, 1, 2, 6, 7, 2], n: of('attackback-a', 0, 2, 4, 6, 7, 8), ne: of('attackback-a', 0, 2, 3, 5, 6, 8), nw: of('attackback-b', 0, 2, 3, 4, 5, 8) },
      death: { s: [0, 3, 4, 5, 7, 8], e: of('deathflat-a', 0, 1, 2, 4, 5, 8), n: [0, 2, 3, 5, 6, 8] },
      corpse: { s: ['death/8'], e: ['deathflat-a/8'], n: ['death/8'] },
      reap: { s: of('attack', 0, 2, 3, 'haul/4', 'haul/6', 'haul/7'), se: of('attack', 0, 2, 3, 'haul/4', 'haul/6', 'haul/7'), e: of('attack', 0, 2, 4, 'haul/4', 'haul/5', 'haul/6'), sw: of('attack', 0, 1, 2, 'haul/4', 'haul/6', 'haul/8'),
        n: of('attackback-a', 0, 2, 4, 'haul/5', 'haul/6', 'haul/7'), ne: of('attackback-a', 0, 2, 3, 'haul/5', 'haul/6', 'haul/7'), nw: of('attackback-b', 0, 2, 3, 'haul/4', 'haul/5', 'haul/7') },
      circle: spin({ s: '@s/attack/6', sw: '~se/attack/6', w: '@w/attack/7', nw: '~ne/attackback-a/5', n: '@n/attackback-a/6', ne: '@ne/attackback-a/5', e: '@e/attack/7', se: '@se/attack/6' }),
    },
  },
  reaper_broad: {
    look: 'reaper', set: null, label: 'Reaper, broad', swing: 'scythe', object: '8f7170e2-f01c-4dce-b928-85f4788740ff', mirror: { w: 'e' }, speck: 24, steel: true,
    lays: {
      idle: all(IDLE), walk: all(WALK), hit: all(HIT),
      attack: { s: [0, 2, 3, 6, 7, 8], se: [0, 2, 3, 5, 7, 8], e: [0, 2, 3, 6, 7, 8], sw: [0, 2, 3, 6, 7, 8], n: of('attackback-a', 0, 2, 3, 6, 7, 8), ne: of('attackback-a', 0, 2, 3, 6, 7, 8), nw: of('attackback-b', 0, 2, 3, 6, 7, 8) },
      death: { s: [0, 3, 4, 5, 6, 8], e: of('deathflat-b', 0, 2, 3, 5, 6, 8), n: [0, 2, 3, 5, 6, 8] },
      corpse: { s: ['death/8'], e: ['deathflat-b/8'], n: ['death/8'] },
      reap: { s: of('attack', 0, 2, 3, 'haul/4', 'haul/6', 'haul/7'), se: of('attack', 0, 2, 3, 'haul/4', 'haul/6', 'haul/7'), e: of('attack', 0, 2, 3, 'haul/4', 'haul/5', 'haul/6'), sw: of('attack', 0, 2, 3, 'haul/4', 'haul/6', 'haul/7'),
        n: of('attackback-a', 0, 2, 3, 'haul/4', 'haul/5', 'haul/7'), ne: of('attackback-a', 0, 2, 3, 'haul/4', 'haul/5', 'haul/7'), nw: of('attackback-b', 0, 2, 3, 'haul/3', 'haul/4', 'haul/6') },
      circle: spin({ s: '@s/attack/6', sw: '@sw/attack/6', w: '@w/attack/6', nw: '@nw/attack/7', n: '@n/attackback-a/6', ne: '@ne/attackback-a/6', e: '@e/attack/6', se: '@se/attack/5' }),
    },
  },
  outfit_javelin: {
    look: 'javelin', set: 'wardrobe10', label: 'Javelin', swing: 'javelin', object: 'daa81c1b-a6fe-4f0e-897d-44b11fa33b92', mirror: {}, speck: 24, tall: 44,
    lays: {
      idle: all(IDLE), walk: all(WALK),
      hit: { s: [0, 2, 3, 6, 7], se: [0, 2, 3, 6, 7], e: [0, 1, 2, 3, 7], ne: [0, 1, 6, 7, 8], n: [0, 2, 5, 6, 7], nw: [0, 2, 5, 6, 7], w: [0, 1, 2, 7, 8], sw: [0, 2, 3, 7, 8] },
      attack: { ...all(['draw/0', 'draw/2', 'draw/4', 'recover/0', 'recover/0', 'recover/3']), n: ['draw/0', 'draw/1', 'draw/4', 'recover/0', 'recover/0', 'recover/3'] },
      death: all(FALL, CARD), corpse: all(['death/8'], CARD), guard: all(['draw/0', 'draw/1', 'draw/3', 'draw/4'], CARD),
    },
  },
  outfit_grimoire: {
    look: 'grimoire', roof: 43, set: 'wardrobe10', label: 'Grimoire', swing: 'book', object: '805fd41a-1bb8-48d6-a08b-7a5e1bc3bd0e', mirror: {}, speck: 24,
    lays: {
      idle: { ...all(IDLE), w: [0, 8, 7, 8] }, walk: { ...all(WALK), n: [0, 1, 3, 4, 5, 8], e: [1, 2, 3, 5, 7, 8], w: [1, 2, 3, 5, 7, 8] },
      hit: { s: [0, 2, 4, 6, 7], se: [0, 1, 4, 6, 7], e: [0, 1, 2, 3, 7], ne: [0, 1, 4, 5, 8], n: [0, 1, 2, 5, 7], nw: [0, 1, 2, 5, 6], w: [0, 1, 4, 6, 7], sw: [0, 1, 4, 3, 1] },
      attack: { s: [0, 1, 3, 5, 6, 8], se: [0, 1, 4, 7, 7, 8], e: [0, 1, 4, 7, 7, 8], ne: [0, 1, 2, 1, 1, 0], n: [0, 1, 2, 1, 1, 0], nw: [0, 1, 3, 6, 7, 8], w: [0, 1, 3, 6, 7, 8], sw: [0, 1, 3, 6, 7, 8] },
      death: { s: [0, 1, 2, 3, 4, 5], e: [0, 2, 3, 4, 6, 8], n: ['death/0', 'deathback-a/1', 'deathback-a/2', '~e/death/3', '~e/death/4', '~e/death/8'], w: [0, 2, 3, 4, 6, 8] },
      corpse: { s: ['death/5'], e: ['death/8'], n: ['~e/death/8'], w: ['death/8'] },
    },
  },
};

/* THE CHAIN SCYTHE VERSIONS of three shipped looks (the ones live heroes wear most, and the one the scythe suits best): the look's own two-handed bodies with the
   weapon redrawn. West and south-west swing as east and south-east flipped, so the blade leads toward the target. */
const flipOf = (f, ...lay) => lay.map((k) => `~${f}/${k}`);
const skin = (look, label, object, lays) => ({ look, set: 'wardrobe11', label, swing: 'scythe', object, mirror: {}, speck: 24, lays: { idle: all(IDLE), walk: all(WALK), ...lays } });
const HURT = all([0, 2, 3, 6, 7]), DOWN = [0, 2, 3, 4, 6, 8];
Object.assign(LOOKS, {
  outfit_barrow_king_scythe: skin('barrow_king', 'Barrow King, scythe', '3acd68f1-3da0-40c9-b53e-e395582b7dae', {
    hit: HURT,
    attack: { s: [0, 1, 2, 6, 7, 8], se: [0, 2, 3, 6, 7, 8], e: [0, 2, 3, 6, 7, 8], ne: of('attackback', 0, 1, 2, 5, 6, 8), n: of('attackback-b', 0, 2, 3, 6, 6, 2), nw: of('attackback', 0, 2, 3, 5, 6, 8),
      w: ['attack/0', ...flipOf('e', 'attack/2', 'attack/3', 'attack/6', 'attack/7'), 'attack/1'], sw: ['attack/0', ...flipOf('se', 'attack/2', 'attack/3', 'attack/6', 'attack/7'), 'attack/1'] },
    death: { s: DOWN, e: [0, 1, 3, 4, 6, 8], n: DOWN, w: [0, 2, 3, 4, 7, 8] }, corpse: all(['death/8'], CARD),
    reap: { s: of('attack', 0, 1, 2, 'haul/3', 'haul/7', 'haul/8'), se: of('attack', 0, 2, 3, 'haul/4', 'haul/5', 'haul/7'), e: of('attack', 0, 2, 3, 'haul/3', 'haul/6', 'haul/7'),
      w: ['attack/0', ...flipOf('e', 'attack/2', 'attack/3', 'haul/3', 'haul/6', 'haul/7')], sw: ['attack/0', ...flipOf('se', 'attack/2', 'attack/3'), 'haul/4', 'haul/5', 'haul/7'],
      n: ['attackback-b/0', 'attackback-b/2', 'attackback-b/3', 'haul/5', 'haul/6', 'haul/6'], ne: ['attackback/0', 'attackback/1', 'attackback/2', ...flipOf('nw', 'haul/7', 'haul/7', 'haul/8')], nw: of('attackback', 0, 2, 3, 'haul/7', 'haul/7', 'haul/8') },
    circle: spin({ s: '@s/attack/7', sw: '~se/attack/6', w: '~e/attack/6', nw: '~ne/attackback/5', n: '~n/attackback-b/6', ne: '@ne/attackback/5', e: '@e/attack/6', se: '@se/attack/6' }),
  }),
  outfit_pyre_sworn_scythe: skin('pyre_sworn', 'Pyre-Sworn, scythe', '9c119517-b990-4046-a413-254ea89f24ae', {
    hit: { ...HURT, e: [0, 1, 2, 7, 8], w: [0, 1, 2, 7, 8] },
    attack: { s: [0, 1, 3, 6, 7, 8], se: [0, 1, 3, 6, 7, 8], e: [0, 1, 3, 6, 7, 8], ne: of('attackback', 0, 1, 2, 6, 8, 1), n: of('attackback', 0, 1, 2, 5, 7, 8), nw: of('attackback', 0, 1, 2, 6, 7, 8), w: [0, 2, 3, 7, 7, 8], sw: [0, 1, 1, 7, 7, 8] },
    death: { s: DOWN, e: flipOf('w', 'death/0', 'death/2', 'death/3', 'death/4', 'death/7', 'death/8'), n: ['death/0', 'death/2', 'death/3', '@w/death/4', '@w/death/7', '@w/death/8'], w: [0, 2, 3, 4, 7, 8] },
    corpse: { s: ['death/8'], e: ['~w/death/8'], n: ['@w/death/8'], w: ['death/8'] },
    reap: { s: of('attack', 0, 1, 3, 'haul-b/3', 'haul-b/4', 'haul-b/6'), se: of('attack', 0, 1, 3, 'haul/3', 'haul/4', 'haul/5'), e: ['attack/0', 'attack/1', 'attack/3', ...flipOf('w', 'haul/4', 'haul/5', 'haul/6')], w: of('attack', 0, 2, 3, 'haul/4', 'haul/5', 'haul/6'),
      sw: ['attack/0', 'attack/1', 'attack/1', ...flipOf('se', 'haul/3', 'haul/4', 'haul/5')], ne: of('attackback', 0, 1, 2, 'haul-b/4', 'haul-b/5', 'haul-b/7'), n: of('attackback', 0, 1, 2, 'haul-b/4', 'haul-b/6', 'haul-b/7'), nw: ['attackback/0', 'attackback/1', 'attackback/2', ...flipOf('ne', 'haul-b/4', 'haul-b/5', 'haul-b/7')] },
    circle: spin({ s: '@s/attack/6', sw: '@sw/attack/7', w: '@w/attack/7', nw: '@nw/attackback/7', n: '@n/attackback/7', ne: '@ne/attackback/6', e: '@e/attack/7', se: '@se/attack/7' }),
  }),
  outfit_mosslight_stalker_scythe: skin('mosslight_stalker', 'Mosslight Stalker, scythe', '249984e0-6f33-4fba-a554-a1fb99f901aa', {
    hit: { ...HURT, w: [0, 1, 1, 7, 8] },
    attack: { s: [0, 2, 3, 6, 7, 8], se: [0, 2, 3, 6, 7, 8], e: [0, 2, 3, 6, 7, 8], ne: of('attackback', 0, 1, 3, 5, 6, 8), n: of('attackback', 0, 1, 3, 5, 6, 8), nw: of('attackback', 0, 1, 2, 5, 6, 1),
      w: ['attack/0', ...flipOf('e', 'attack/2', 'attack/3', 'attack/6', 'attack/7'), 'attack/8'], sw: ['attack/0', ...flipOf('se', 'attack/2', 'attack/3', 'attack/6', 'attack/7'), 'attack/8'] },
    death: { s: DOWN, e: DOWN, n: [0, 2, 3, 4, 6, 7], w: [0, 2, 3, 4, 7, 8] }, corpse: { ...all(['death/8'], CARD), n: ['death/7'] },
    reap: { s: of('attack', 0, 2, 3, 'haul-b/4', 'haul-b/5', 'haul-b/7'), se: ['attack/0', 'attack/2', 'attack/3', ...flipOf('sw', 'haul-b/7', 'haul-b/8', 'haul-b/7')], sw: ['attack/0', ...flipOf('se', 'attack/2', 'attack/3'), 'haul-b/7', 'haul-b/8', 'haul-b/7'],
      e: of('attack', 0, 2, 3, 'haul/3', 'haul/5', 'haul/8'), w: ['attack/0', ...flipOf('e', 'attack/2', 'attack/3', 'haul/3', 'haul/5', 'haul/8')], ne: of('attackback', 0, 1, 3, 'haul/5', 'haul/6', 'haul/8'), n: of('attackback', 0, 1, 3, 'haul/6', 'haul/7', 'haul/8'), nw: of('attackback', 0, 1, 2, 'haul/3', 'haul/4', 'haul/6') },
    circle: spin({ s: '@s/attack/6', sw: '~se/attack/7', w: '~e/attack/7', nw: '~ne/attackback/6', n: '~n/attackback/6', ne: '@ne/attackback/6', e: '@e/attack/7', se: '@se/attack/7' }),
  }),
});

const cache = new Map();
function raw(l, f, ref) {
  let g = f, r = String(ref), flip = false;
  if (r[0] === '@' || r[0] === '~') { const i = r.indexOf('/'); flip = r[0] === '~'; g = r.slice(1, i); r = r.slice(i + 1); }
  flip = flip !== !!l.mirror[g];
  const file = join(ROOT, SRC, l.look, 'clips', r.replace(/\/(\d+)$/, `/${NAME[l.mirror[g] || g]}/$1.png`)), key = file + flip;
  if (cache.has(key)) return cache.get(key);
  let im = tidy(decodePNG(readFileSync(file)), l.look, { speck: l.speck, ...(/^attackback/.test(r) && g === 'n' && l.swing === 'scythe' && l.steel ? { rust: 14, rustTo: 36 } : {}) }); // the back swing's steel came out tinted with the pole's brown
  if (flip) im = place(im, (x, y) => [F - 1 - x, y]);
  if (l.tall) { const row = foot(im) - 14; if (foot(im) - top(im) + 1 >= l.tall - 2) im = place(im, (x, y) => (y === row ? null : [x, y < row ? y + 1 : y])); } // a head too tall for the class: one row of the kilt goes from every upright frame
  if (l.roof && /^idle/.test(r)) while (foot(im) - top(im) + 1 > l.roof) { const row = foot(im) - 14; im = place(im, (x, y) => (y === row ? null : [x, y < row ? y + 1 : y])); } // a breath that lifts the hair past the portrait's box (outfit-sprite.js FIGURE): the skirt gives the row
  cache.set(key, im);
  return im;
}
const place = (im, at) => { const o = createImage(F, F); for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const s = (y * F + x) * 4, p = im.data[s + 3] && at(x, y); if (p && p[1] >= 0 && p[1] < F) o.data.set(im.data.subarray(s, s + 4), (p[1] * F + p[0]) * 4); } return o; };
const foot = (im) => { for (let y = F - 1; y >= 0; y--) for (let x = 0; x < F; x++) if (im.data[(y * F + x) * 4 + 3]) return y; return F - 1; };
const top = (im) => { for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) if (im.data[(y * F + x) * 4 + 3]) return y; return 0; };

export function layLook(id) {
  const l = LOOKS[id], rows = [], anims = [], picked = {};
  for (const [name, dirs] of Object.entries(l.lays)) {
    const fs = FACINGS.filter((f) => dirs[f] || dirs[l.mirror[f]]), t = TIMING[name];
    anims.push({ name, fps: t[0], loop: t[1], ...(t[2] === undefined ? {} : { hit: t[2] }), dirs: Object.fromEntries(fs.map((f) => [f, (dirs[f] || dirs[l.mirror[f]]).length])) });
    picked[name] = {};
    for (const f of fs) {
      const lay = (dirs[f] || dirs[l.mirror[f]]).map((k) => (typeof k === 'number' ? `${name}/${k}` : k));
      picked[name][f] = lay.join(' ');
      rows.push(lay.map((ref) => { const im = raw(l, f, ref), g = /^[@~]/.test(ref) ? ref.slice(1, ref.indexOf('/')) : f, dy = 57 - foot(raw(l, g, 'idle/0')); return [im, Math.min(dy, 58 - foot(im))]; }));
    }
  }
  const W = Math.max(...rows.map((r) => r.length)), sheet = createImage(W * F, rows.length * F);
  rows.forEach((r, j) => r.forEach(([im, dy], i) => { for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) { const s = (y * F + x) * 4, Y = y + dy; if (im.data[s + 3] && Y >= 0 && Y < F) sheet.data.set(im.data.subarray(s, s + 4), ((j * F + Y) * W * F + i * F + x) * 4); } }));
  const side = { id, class: 'character', style: 's1', material: 'native', source: id + '.png', anchor_px: [32, 58], footprint: [1, 1], anims,
    pixellab: { tool: 'create_object_pro_flash', object: l.object, n_directions: 8, name: l.label, source: SRC + l.look + ' (ledger.json has the spend, clips.json the prompts)', swing: l.swing, picked },
    notes: 'Laid by tools/world-art/import-scythe-heroes.mjs from animate-with-text-v3 clips on hand-finished stills.' };
  holdLegs(sheet, side); // a body at rest keeps its feet planted (idle-feet.mjs)
  return { l, sheet, side };
}

if (isMain(import.meta.url)) {
  const only = process.argv.includes('--id') ? process.argv[process.argv.indexOf('--id') + 1] : null;
  for (const id of Object.keys(LOOKS)) {
    if (only ? id !== only : !LOOKS[id].set) continue;
    const { l, sheet, side } = layLook(id), dir = l.set ? join(ROOT, 'art/world', l.set) : join(ROOT, SRC, l.look);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, id + '.png'), encodePNG(sheet));
    writeFileSync(join(dir, id + '.json'), JSON.stringify(side, null, 1) + '\n');
    console.log(id, l.set, sheet.width + 'x' + sheet.height, side.anims.reduce((n, a) => n + Object.values(a.dirs).reduce((p, q) => p + q, 0), 0), 'frames');
  }
}
