// d6-script.mjs (0 generations): (1) the five Morrow/Ox attacks laid from still + strike pose (still, still, pose x4, still x3);
// (2) scripted flinches for the refused hit facings: the still, then the same still moved 1 px back (away from where it faces) on
// frames 1-2, then the still again (5 frames, HIT5's shape). Nothing redrawn, so nothing turns and nothing new appears.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { decodePNG, encodePNG, createImage, join } from './plx.mjs';
const shift = (im, dx, dy) => { const o = createImage(im.width, im.height); for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const X = x - dx, Y = y - dy; if (X < 0 || Y < 0 || X >= im.width || Y >= im.height) continue; const s = (Y * im.width + X) * 4, d = (y * im.width + x) * 4; for (let c = 0; c < 4; c++) o.data[d + c] = im.data[s + c]; } return o; };
const BACK = { south: [0, -1], north: [0, 1], east: [-1, 0], west: [1, 0], 'south-east': [-1, -1], 'south-west': [1, -1], 'north-east': [-1, 1], 'north-west': [1, 1] };
const note = { lane: 'batch 6 A (0 gens): scripted swings and flinches', attacks: {}, hits: {} };
const save = (dir, frames) => { mkdirSync(dir, { recursive: true }); frames.forEach((im, i) => writeFileSync(join(dir, `${i}.png`), encodePNG(im))); };
for (const [id, d] of [['coal_runner', 'north-west'], ['coal_runner', 'south-east'], ['drover', 'south-east'], ['the_landlord', 'north-west'], ['the_landlord', 'south-east']]) {
  const s = decodePNG(readFileSync(`d5-sx/stills/${id}/${d}.png`)), p = decodePNG(readFileSync(`d6-attacks/poses/${id}-${d}/0.png`));
  save(`d6-attacks/${id}/${d}/script`, [s, s, p, p, p, p, s, s, s]); note.attacks[`${id}/${d}`] = 'still + d6-attacks/poses/' + id + '-' + d;
}
const HITS = { slate_thrower: ['south', 'east'], stable_troll: ['south'], the_landlord: ['east'], troll_brewer: ['south'], coal_runner: ['south', 'east'], dead_teamster: ['south'], drover: ['south'], charred_pikeman: ['south-east'], stoker: ['south'], rat: ['north'], kobold_tosher: ['north-west'] };
for (const [id, ds] of Object.entries(HITS)) for (const d of ds) {
  const s = decodePNG(readFileSync(`d5-sx/stills/${id}/${d}.png`)); const b = shift(s, ...BACK[d]);
  save(`d6-hits/${id}/${d}/script`, [s, b, b, s, s]); note.hits[`${id}/${d}`] = `still d5-sx/stills/${id}/${d}.png, 1 px back on frames 1-2`;
}
writeFileSync('d6-script-note.json', JSON.stringify(note, null, 1)); console.log(Object.keys(note.attacks).length, 'attacks', Object.keys(note.hits).length, 'hits');
