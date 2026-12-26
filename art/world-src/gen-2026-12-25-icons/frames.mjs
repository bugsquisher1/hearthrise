// node frames.mjs : the first seven ability tiles wear the one frame the other 85 have (the outer three pixels of anvil_drop), and the orange
// tabs two of them had inside it are gone. Run once, 2026-12-25; a second run changes nothing.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG } from '../../../tools/world-art/png.mjs';
const DIR = '../../../assets/icons-bundle/pixel/abilities/', read = (id) => decodePNG(readFileSync(DIR + id + '.png'));
const frame = read('anvil_drop'), at = (x, y) => (y * 32 + x) * 4, edge = (x, y) => Math.min(x, y, 31 - x, 31 - y);
for (const id of ['arcane_barrier', 'circle_of_renewal', 'fireball', 'flame_strike', 'flame_volley', 'frost_lance', 'green_sickness']) {
  const img = read(id), tabs = id === 'fireball' || id === 'flame_volley';
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const i = at(x, y), d = edge(x, y);
    if (d < 3) img.data.set(frame.data.subarray(i, i + 4), i);
    else if (tabs && d < 5 && img.data[i] > img.data[i + 2] + 50) img.data.set(img.data.subarray(at(Math.min(26, Math.max(5, x)), Math.min(26, Math.max(5, y))), at(Math.min(26, Math.max(5, x)), Math.min(26, Math.max(5, y))) + 4), i);
  }
  writeFileSync(DIR + id + '.png', encodePNG(img));
}
