// Hand finish of the Javelin and Grimoire south stills (no generation): a wooden shaft instead of a black one, spare javelins instead of axe heads, lines of writing instead of a checkerboard.
import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs';
const C = { K: '0b0a0c', R: '6e4c30', 3: '8a6440', W: 'c4ccd2', s: '969aa1', B: 'e6dcbc', 7: '6a6865' };
function edit(f, X, rows) { const im = decodePNG(readFileSync(f)); for (const [y, x, t] of rows) [...t].forEach((c, i) => { if (c === ' ') return; const p = (y * 64 + X + x + i) * 4; if (c === '.') im.data.fill(0, p, p + 4); else im.data.set([0, 2, 4].map((k) => parseInt(C[c].slice(k, k + 2), 16)).concat(255), p); }); writeFileSync(f, encodePNG(im)); }
const J = []; for (let y = 21; y <= 32; y++) J.push([y, 2, y % 4 ? 'KRK' : 'K3K']); for (let y = 38; y <= 57; y++) J.push([y, y < 40 ? 2 : 3, y % 4 ? 'KRK' : 'K3K']);
for (let y = 48; y <= 57; y++) J.push([y, 6, y < 57 ? '.' : 'K']); J.push([57, 6, '.']);
J.push([18, 20, '.K..K..'], [19, 20, 'KWKKWK.'], [20, 20, 'KWKKWK.'], [21, 20, 'KsKKsK.'], [22, 20, 'KRKKRK.'], [23, 20, 'KRKKRK.']);
edit('javelin/south.png', 15, J);
const G = []; for (const x of [7, 18]) G.push([27, x, 'B7777B'], [28, x, 'BBBBBB'], [29, x, x === 7 ? 'B7777B' : 'B777BB'], [30, x + (x === 7 ? 1 : 0), 'BBBBB']);
edit('grimoire/south.png', 14, G);
{ const f = 'grimoire/south.png', im = decodePNG(readFileSync(f)), at = (x, y) => (y * 64 + x) * 4; for (const y of [27, 28, 29, 30]) im.data.set([0xe6, 0xdc, 0xbc, 255], at(27, y));
  for (let y = 36; y < 58; y++) for (let x = 0; x < 64; x++) { const p = at(x, y); if (im.data[p] === 0x3e && im.data[p + 1] === 0x12) im.data.set([0x5e, 0x1a, 0x1f, 255], p); else if (im.data[p] === 0x23 && im.data[p + 1] === 0x1d) im.data.set([0x3e, 0x12, 0x16, 255], p); } writeFileSync(f, encodePNG(im)); }
