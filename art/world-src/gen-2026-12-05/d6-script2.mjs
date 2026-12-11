// d6-script2.mjs (0 gens): scripted flinches (still, 1 px back on frames 1-2, still) for every Morrow/Ox hit facing that has no
// clean generated or scripted flinch yet, so the nine bodies flinch in all 8 facings. Appends the rows to d6-import-list.json.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { decodePNG, encodePNG, createImage, join } from './plx.mjs';
const shift = (im, dx, dy) => { const o = createImage(im.width, im.height); for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const X = x - dx, Y = y - dy; if (X < 0 || Y < 0 || X >= im.width || Y >= im.height) continue; const s = (Y * im.width + X) * 4, d = (y * im.width + x) * 4; for (let c = 0; c < 4; c++) o.data[d + c] = im.data[s + c]; } return o; };
const BACK = { south: [0, -1], north: [0, 1], east: [-1, 0], west: [1, 0], 'south-east': [-1, -1], 'south-west': [1, -1], 'north-east': [-1, 1], 'north-west': [1, 1] };
const ABBR = { south: 's', east: 'e', north: 'n', west: 'w', 'south-east': 'se', 'south-west': 'sw', 'north-east': 'ne', 'north-west': 'nw' };
const L = JSON.parse(readFileSync('d6-import-list.json', 'utf8'));
const have = new Set(L.rows.filter((r) => r.clip === 'hit' && r.verdict === 'pass').map((r) => r.id + '/' + r.facing));
const SETS = { slate_thrower: 'morrowfolk', stable_troll: 'morrowfolk', the_landlord: 'morrowfolk', troll_brewer: 'morrowfolk', troll_picker: 'morrowfolk', coal_runner: 'oxroadfolk', dead_teamster: 'oxroadfolk', drover: 'oxroadfolk', yoke_ox: 'oxroadfolk' };
let n = 0;
for (const [id, set] of Object.entries(SETS)) for (const f of Object.keys(BACK)) {
  if (have.has(id + '/' + ABBR[f])) continue;
  const s = decodePNG(readFileSync(`d5-sx/stills/${id}/${f}.png`)); const b = shift(s, ...BACK[f]); const dir = `d6-hits/${id}/${f}/script`;
  mkdirSync(dir, { recursive: true }); [s, b, b, s, s].forEach((im, i) => writeFileSync(join(dir, `${i}.png`), encodePNG(im)));
  L.rows.push({ set, id, clip: 'hit', facing: ABBR[f], source: 'art/world-src/gen-2026-12-05/' + dir, verdict: 'pass', reason: 'scripted flinch: the still moved 1 px back on frames 1-2' }); n++;
}
// generated still-route hits for these bodies that were not read: listed as reject so the importer skips them
for (const [id, set] of Object.entries(SETS)) for (const f of Object.keys(BACK)) { const g = `d5-sx/${id}/hit/${f}`; if (!existsSync(g)) continue; if (L.rows.some((r) => r.id === id && r.clip === 'hit' && r.facing === ABBR[f])) continue;
  L.rows.push({ set, id, clip: 'hit', facing: ABBR[f], source: 'art/world-src/gen-2026-12-05/' + g, verdict: 'reject', reason: 'superseded by the scripted flinch for this facing' }); }
L.count = L.rows.length; L.pass = L.rows.filter((r) => r.verdict === 'pass').length; writeFileSync('d6-import-list.json', JSON.stringify(L, null, 1)); console.log(n, 'scripted; list now', L.count, 'rows,', L.pass, 'pass');
