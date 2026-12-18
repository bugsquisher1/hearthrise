// REJECTED 2026-12-15: the black coat reads, but the ox's pale cream face and rib marks stay pale and read as a skull and ribs (the brief rejects anything undead). The ox is drawn new instead.
// ox-black.mjs (0 gens): the gravedigger_ox re-pour. The shipped yoke_ox (art/world/oxroadfolk) is a pale grey ox in a yoke; the brief
// wants a black ox in harness. Every near-grey pixel (saturation <= 0.14: the coat) is re-ranked by luminance onto the palette's
// black-coat ramp; the horns, the yoke wood and rope (warmer, saturated) are kept. Writes gallowgate/repour/gravedigger_ox.png (+ .json).
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../plx.mjs'; import { hsv } from '../../friend-valkyrie-wings.mjs';
const SRC = '../../../art/world/oxroadfolk/yoke_ox', im = decodePNG(readFileSync(SRC + '.png'));
const RAMP = [[0.25, '#0b0a0c'], [0.5, '#17141a'], [0.72, '#231d1f'], [0.88, '#2f2723'], [0.97, '#3a3a3e'], [1.01, '#4a4d54']].map(([q, h]) => [q, [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))]);
const lum = (p) => 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2], C = {};
for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3] < 128) continue; const p = im.data.subarray(i, i + 3); if (hsv(p[0], p[1], p[2])[1] > 0.14) continue; const k = p.join(','); C[k] = (C[k] || 0) + 1; }
const L = Object.entries(C).sort((a, b) => lum(a[0].split(',').map(Number)) - lum(b[0].split(',').map(Number))), N = L.reduce((a, x) => a + x[1], 0), M = {}; let acc = 0;
for (const [k, c] of L) { const q = (acc + c / 2) / N; acc += c; M[k] = RAMP.find((r) => q < r[0])[1]; }
for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3] < 128) continue; const m = M[im.data.subarray(i, i + 3).join(',')]; if (m) im.data.set(m, i); }
writeFileSync('gallowgate/repour/gravedigger_ox.png', encodePNG(im)); const j = JSON.parse(readFileSync(SRC + '.json', 'utf8')); j.id = 'gravedigger_ox'; j.source = 'gravedigger_ox.png'; j.repour_of = 'art/world/oxroadfolk/yoke_ox'; writeFileSync('gallowgate/repour/gravedigger_ox.json', JSON.stringify(j, null, 1)); console.log('ox', im.width + 'x' + im.height);
