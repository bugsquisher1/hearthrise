// ════════════════════════════════════════════════════════════════════════
// src/shell/mount-picture.js — A TOWN MOUNT'S PICTURE IN A WINDOW (the Shop's shelf and counter, the Character window's Outfit tab).
//
// Cut from the World's own sheet (assets/world/atlas-mounts.png), walking east, at whole px. The sheet is asked for with the first mount
// drawn, once a page, so a player who sees no mount fetches none.
// ════════════════════════════════════════════════════════════════════════
import { mountSprite } from '../data/mounts.js';
import { loadAtlasSet } from '../world/atlas.js';
import { attr } from '../render/paint.js';
import { escapeHtml as esc } from '../utils/dom.js';

/* cuts of the 72 px frame, [x, y, w, h]; the feet stay on the bottom row. WHOLE: all of it. BUST: the head and saddle, for a narrow card */
const CUTS = Object.freeze({ whole: Object.freeze([8, 6, 64, 64]), bust: Object.freeze([20, 9, 52, 60]) });

/** The canvas of mount `id`: `steps` of its walk side by side, in the `cut` named. */
export const mountPicture = (id, steps = 1, cut = 'whole') => '<canvas data-mount="' + esc(id) + '" data-steps="' + steps + '" data-cut="' + cut + '" width="' + CUTS[cut][2] * steps + '" height="' + CUTS[cut][3] + '" aria-hidden="true"></canvas>';

let sheet = null;   // Promise<{ manifest, image }>

/** The mounts under `root` drawn, each once a canvas. */
export function paintMounts(root, doc) {
  const due = Array.from(root.querySelectorAll('canvas[data-mount]:not([data-drawn])'));
  if (!due.length || !doc.baseURI) return;
  for (const c of due) attr(c, 'data-drawn', '1');
  if (!sheet) sheet = loadAtlasSet({ doc, version: new URL(import.meta.url).searchParams.get('v') || '' }, 'mounts');
  sheet.then(({ manifest, image }) => {
    for (const c of due) {
      const row = manifest.sprites[mountSprite(c.getAttribute('data-mount'))], at = row && row.anims.walk.dirs.e, g = c.getContext('2d'), [x, y, w, h] = CUTS[c.getAttribute('data-cut')];
      if (!at || !g) continue;
      g.imageSmoothingEnabled = false;
      for (let i = 0; i < Number(c.getAttribute('data-steps')); i++) g.drawImage(image, at[i][0] + x, at[i][1] + y, w, h, i * w, 0, w, h);
    }
  }).catch(() => { sheet = null; for (const c of due) attr(c, 'data-drawn', null); });   // the next paint asks again
}
