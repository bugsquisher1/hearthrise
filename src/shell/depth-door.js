// src/shell/depth-door.js — "SHOW ME THE DEPTH GUIDE ON THIS GROUND" (?ui=iron): the hunt plate's Depth asks (widgets/depth-glow.js), and the Hunts
// window takes the ask as it is drawn (windows/hunts-depth.js). A wish for one hero and one ground, held by nobody but the page.
const WISH = new WeakMap();

export const askGuide = (cs, hunt) => { WISH.set(cs, hunt); };

/** Was the guide asked for on `hunt`? Asked once. */
export function takeGuide(cs, hunt) {
  if (WISH.get(cs) !== hunt) return false;
  WISH.delete(cs);
  return true;
}
