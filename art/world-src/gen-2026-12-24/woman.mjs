import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG, createImage } from '../../../tools/world-art/png.mjs';
const C = { K: '0b0a0c', B: 'e6dcbc', b: 'c9bfa0', V: '8e1f1f', R: '7a4f26' }, im = decodePNG(readFileSync('grimoire/w_a_81.png'));
for (const [y, x, t] of [[17, 5, 'bBBBBb'], [18, 5, 'BKBBKB'], [19, 5, 'BKBBKB'], [20, 5, 'bBBBBb'], [21, 6, 'BVVB'], [22, 7, 'bb'], [23, 6, 'K']]) [...t].forEach((c, k) => im.data.set([0, 2, 4].map((n) => parseInt(C[c].slice(n, n + 2), 16)).concat(255), (y * 64 + 22 + x + k) * 4));
writeFileSync('grimoire/look-woman.png', encodePNG(im));
const old = decodePNG(readFileSync('grimoire/look-hair.png')), jav = decodePNG(readFileSync('javelin/south.png')), re = decodePNG(readFileSync('reaper/south.png'));
const W = 1180, H = 720, o = createImage(W, H); for (let i = 0; i < W * H; i++) o.data.set([92, 98, 84, 255], i * 4);
const put = (a, z, X, Y) => { for (let y = 0; y < 64 * z; y++) for (let x = 0; x < 64 * z; x++) { const s = ((y / z | 0) * 64 + (x / z | 0)) * 4, px = X + x, py = Y + y; if (a.data[s + 3] && px >= 0 && px < W && py >= 0 && py < H) o.data.set(a.data.subarray(s, s + 4), (py * W + px) * 4); } };
put(im, 14, -100, -140); [re, im, jav].forEach((a, i) => { put(a, 4, 540 + i * 200, 60); put(a, 2, 604 + i * 200, 420); });
writeFileSync('R:/the game/chain-scythe-concept/chain-scythe-7-grimoire-woman.png', encodePNG(o));
