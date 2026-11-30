// tools/world-art/material.mjs — A COLOUR NAMED BY ITS OUTFIT'S TABLE (shared by outfit-masks.mjs and weapon-masks.mjs).
export function hsv(r, g, b) {
  const R8 = r / 255, G = g / 255, B = b / 255, mx = Math.max(R8, G, B), d = mx - Math.min(R8, G, B);
  let h = 0;
  if (d) h = mx === R8 ? ((G - B) / d + 6) % 6 : mx === G ? (B - R8) / d + 2 : (R8 - G) / d + 4;
  return [h * 60, mx ? d / mx : 0, mx];
}
const inRange = (x, r) => !r || (x >= r[0] && x <= r[1]);
const inHue = (h, r) => !r || (r[0] <= r[1] ? h >= r[0] && h <= r[1] : h >= r[0] || h <= r[1]);
/** The material a colour is, by the outfit's table ('other' when no rule holds it). */
export function materialOf(table, r, g, b) {
  const [h, s, v] = hsv(r, g, b);
  for (const [name, q] of table) if (inHue(h, q.h) && inRange(s, q.s) && inRange(v, q.v)) return name;
  return 'other';
}
