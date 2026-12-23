// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/size.js — INTERFACE SIZE'S LIST (?ui=iron): the sizes that have room in this window, and a pick drawn at once.
//
// A size with too little room stands in the list, not to be picked: the row's help says it needs a larger window. The list shows the size drawn,
// which is the largest that fits up to the one picked. What draws it is src/render/interface-size.js; a pick is kept as every pick of this device
// is (src/render/device-prefs.js), so Restore Defaults and Undo draw theirs too.
// ════════════════════════════════════════════════════════════════════════
import { DEVICE_PREF } from '../../../render/device-prefs.js';
import { applySize, sizeOffered, sizeShown, sizeWorks } from '../../../render/interface-size.js';
import { prop } from '../../../render/paint.js';

const heard = new WeakSet();

export function patchSize(page, ctx) {
  const list = page.querySelector('[data-sid="screen.size"]'), win = ctx.doc.defaultView;
  if (!list) return;
  list.closest('.si-row').hidden = !sizeWorks(win);   // a browser whose zoom is another thing has no such setting
  if (!heard.has(win)) {
    heard.add(win);
    win.addEventListener(DEVICE_PREF, (e) => { if (e.detail.id === 'size') applySize(win); });
  }
  for (const o of list.options) prop(o, 'disabled', !sizeOffered(win, Number(o.value)));
  if (ctx.doc.activeElement !== list || list.selectedOptions[0].disabled) prop(list, 'value', String(sizeShown(win)));
}
