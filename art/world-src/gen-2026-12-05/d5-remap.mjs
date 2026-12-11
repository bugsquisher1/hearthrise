// d5-remap.mjs (0 generations): put an icon pick onto one material ramp by luminance. The outline (#0b0a0c and anything darker than the
// ramp's first step) stays; every other opaque pixel takes the ramp step whose rank matches its luminance rank in the icon (so the
// icon's own light and shadow survive, only the hue changes). Out: d5-remap/<id>.png
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { decodePNG, encodePNG, join } from './plx.mjs';
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const RAMP = { green: ['#16241a', '#2c4a2c', '#3d6234', '#557a3e', '#73944c', '#7ccf4a'], gray: ['#17141a', '#2f2723', '#3a3a3e', '#4f4e52', '#6a6865', '#8a867d', '#aaa49a'] };
const JOBS = { green: ['drakehide_helmet', 'drakehide_body', 'drakehide_pants', 'drakehide_boots', 'drakehide_gloves', 'drakehide_belt'], gray: ['wolfram_helm', 'wolfram_platebody', 'wolfram_platelegs', 'wolfram_boots', 'wolfram_gauntlets', 'wolfram_belt'] };
mkdirSync('d5-remap', { recursive: true });
for (const [ramp, ids] of Object.entries(JOBS)) {
  const R = RAMP[ramp].map(hex).sort((a, b) => lum(...a) - lum(...b));
  for (const id of ids) {
    const im = decodePNG(readFileSync(join('d4-icons/picks', id + '.png'))); const d = im.data;
    const ls = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { const l = lum(d[i], d[i + 1], d[i + 2]); if (l > 20) ls.push(l); }
    ls.sort((a, b) => a - b); const rank = (l) => { let lo = 0, hi = ls.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ls[m] < l) lo = m + 1; else hi = m; } return lo / Math.max(1, ls.length - 1); };
    for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const l = lum(d[i], d[i + 1], d[i + 2]); if (l <= 20) continue;
      const k = Math.min(R.length - 1, Math.floor(rank(l) * R.length)); [d[i], d[i + 1], d[i + 2]] = R[k]; }
    writeFileSync(join('d5-remap', id + '.png'), encodePNG(im));
  }
}
console.log('remapped');
