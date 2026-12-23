// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/chest.js — A PLACEHOLDER: the Hearth Chest lane's own file replaces this one whole.
//
// Until it does, the new interface's Hearth Chest tab is the live one (../tower-chest.js), so no key, stoke or open is out of reach.
// The contract ../tower-iron.js calls: buildChest(root, ctx) once a mount, patchChest(root, ctx, sc) each paint, actChest(ctx, root, sc,
// action, ev, el, repaint) for every press in the tab that is not the frame's own; `sc` is the live window's scratch (../tower.js scratchOf).
// A stylesheet of its own is linked by the module itself (../../lazy-sheet.js) before buildChest draws.
// ════════════════════════════════════════════════════════════════════════
import { towerOf } from '../../../session/tower-sections.js';
import { chestHtml, patchChest as patchLive, actChest as actLive } from '../tower-chest.js';

export function buildChest(root) { root.innerHTML = '<div class="tt-tower">' + chestHtml() + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>'; }
export function patchChest(root, ctx, sc) {
  const tw = towerOf(ctx.character);
  if (!tw) return;
  patchLive(root, ctx.character, tw, sc);
  root.querySelector('.hh-intent-msg').textContent = sc.msg;
}
export function actChest(ctx, root, sc, action, ev, el, repaint) {
  const tw = towerOf(ctx.character);
  return ev.type === 'click' && !!tw && actLive(ctx, ctx.character, tw, sc, action, el, repaint);
}
