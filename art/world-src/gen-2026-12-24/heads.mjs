import { readFileSync, writeFileSync } from 'node:fs'; import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs';
const C = { K: '0b0a0c', B: 'e6dcbc', b: 'c9bfa0', D: 'aaa49a', W: 'c4ccd2', V: '5e1a1f', '7': '6a6865' };
for (const [i, o, rows] of [
 ['hair_62', 'look-hair', [[17, 7, 'WWW'], [18, 6, 'BBBBB'], [19, 5, 'bKKBKKb'], [20, 6, 'bBBBb'], [21, 6, 'bBBBb'], [22, 7, 'bVb'], [23, 7, 'KbK']]],
 ['hood_61', 'look-hood', [[22, 6, 'KKbbbKK'], [23, 6, 'KKKbKKK'], [19, 5, 'KWKKKWK']]],
 ['crown_62', 'look-crown', [[18, 5, 'BBBBBBB'], [19, 5, 'BKKBKKB'], [20, 5, 'bKKBKKb'], [21, 5, 'KbBBBbK'], [22, 5, 'KKbVbKK']]]]) {
  const im = decodePNG(readFileSync(`grimoire/${i}.png`));
  for (const [y, x, t] of rows) [...t].forEach((c, k) => im.data.set([0, 2, 4].map((n) => parseInt(C[c].slice(n, n + 2), 16)).concat(255), (y * 64 + 21 + x + k) * 4));
  writeFileSync(`grimoire/${o}.png`, encodePNG(im));
}
