// The colours each look of this batch may use: a subset of hr-world-56-v2, so every rotation and clip of a look lands on the same few ramps.
export const LOOK_PAL = {
  reaper: ['#0b0a0c', '#17141a', '#2c2e33', '#3a3a3e', '#4a4d54', '#6e727a', '#969aa1', '#c4ccd2', '#c9bfa0', '#e6dcbc', '#8a867d', '#3d2a1d', '#6e4c30', '#7a4f26'],
  javelin: ['#0b0a0c', '#17141a', '#2f2723', '#2c2e33', '#4a4d54', '#6e727a', '#969aa1', '#8a867d', '#aaa49a', '#c4ccd2', '#3a4652', '#2e4a52', '#4f7a80', '#2a1c14', '#3d2a1d', '#553a26', '#6e4c30', '#8a6440', '#a8743a', '#b5835f', '#dcae86', '#e6dcbc'],
  grimoire: ['#0b0a0c', '#17141a', '#231d1f', '#2c2e33', '#3a3a3e', '#4a4d54', '#6a6865', '#aaa49a', '#c4ccd2', '#c9bfa0', '#e6dcbc', '#3e1216', '#5e1a1f', '#8e1f1f', '#4a2e18', '#7a4f26', '#a8743a', '#cfa25c'],
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Nearest colour of a look: lightness first, then warmth weighed hard, so bright steel never turns to bone or mint. */
export function snapper(look) {
  const pal = LOOK_PAL[look].map(rgb), memo = new Map();
  return (r, g, b) => {
    const k = (r << 16) | (g << 8) | b; let v = memo.get(k); if (v) return v;
    const L = .3 * r + .59 * g + .11 * b, W = r - b, G = g - (r + b) / 2; let bd = 1e9;
    for (const p of pal) { const d = (.3 * p[0] + .59 * p[1] + .11 * p[2] - L) ** 2 + 2.2 * (p[0] - p[2] - W) ** 2 + 2 * (p[1] - (p[0] + p[2]) / 2 - G) ** 2; if (d < bd) { bd = d; v = p; } }
    memo.set(k, v); return v;
  };
}
LOOK_PAL.slim = LOOK_PAL.reaper;
// the shipped skins' own ramps (every colour their two-handed sheets use), with the steel and pole of the scythe
LOOK_PAL.barrow_king = ['#0b0a0c','#e6dcbc','#8a867d','#3a3a3e','#c9bfa0','#553a26','#c49a5c','#cfa25c','#a88457','#8a6440','#6a6865','#6e4c30','#4f4e52','#2f2723','#aaa49a','#7a4f26','#dcae86','#231d1f','#4a2e18','#a8743a','#3d2a1d'];
LOOK_PAL.pyre_sworn = ['#0b0a0c','#8e1f1f','#c23a2a','#f2a03a','#5e1a1f','#17141a','#231d1f','#3a3a3e','#4f4e52','#2f2723','#cfa25c','#2c2e33','#4a4d54','#3e1216','#8a6440','#ffd36a','#6a6865','#a8743a','#553a26','#6e4c30','#3a4652','#6e727a'];
LOOK_PAL.mosslight_stalker = ['#0b0a0c','#17141a','#8a9aa8','#e6dcbc','#c4ccd2','#1f3322','#2c4a2c','#4a5a2a','#86b4b4','#4f4e52','#aaa49a','#16241a','#4f7a80','#6e4c30','#8a6440','#553a26','#6b7a38','#73944c','#b5835f','#2f2723','#3d2a1d','#a88457','#6a6865','#3a3a3e','#6e727a','#2c2e33'];
