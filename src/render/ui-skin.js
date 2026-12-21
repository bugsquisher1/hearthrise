// ════════════════════════════════════════════════════════════════════════
// src/render/ui-skin.js — THE NEW INTERFACE'S SWITCH (Hearth Ironwork, the UI overhaul; owner 2026-12-21: off by default until
// the owner has played it and said yes).
//
//   ?ui=iron   turns it on for this device (kept in the device store, so a reload keeps it)
//   ?ui=off    turns it off again
//   neither    whatever this device last chose; a device that never chose has the current interface
//
// On, <html> carries data-ui="iron". THE BUILD CONVENTIONS every overhaul lane keeps (docs/design/ui-overhaul/OWNER-BRIEFS.md
// is the brief list, the prototype docs/design/ui-overhaul/P/ on claude/project-thread-f5rq57 the drawing):
//   CSS   every new rule is scoped `:root[data-ui="iron"] …`, so the switch off draws exactly today's game. Each sheet has one
//         marked block per lane ("IRON · <lane>"): a lane writes only inside its own blocks, so lanes never touch the same lines.
//         Colours are tokens (tokens.css block "IRON") only; the materials (.m-* classes, assets/ui/iron/) are in windows.css.
//   JS    a renderer that draws differently asks uiIron(doc) (or ctx.iron in the shell) and keeps BOTH branches until the
//         owner's yes; the switch-off branch is today's code, untouched. No server number, intent or RPC changes in a skin.
//   SIZE  a window row's `size` ('s' | 'm' | 'l', src/data/shell-windows.js) sets its width under the switch
//         (window-manager.js IRON_SIZES); 'l' lies over the dock like `over`. Every window fits 1366×768.
//   ART   the drawn art is procedural for now: every image is a file under assets/ui/iron/ named for its slot, so the drawn
//         art replaces a file and no code.
// A display preference of this device: nothing gates or spends on it.
// ════════════════════════════════════════════════════════════════════════

export const UI_SKIN_KEY = 'hr-ui-skin';
export const UI_SKINS = Object.freeze(['iron']);

/** The skin a page asked for, given its query string and the device's stored pick: { skin, store } where store is the value to
    keep ('' to forget, null to leave alone). Pure. */
export function pickUiSkin(search, stored) {
  const m = /[?&]ui=([a-z]+)(?:&|$)/i.exec(String(search || ''));
  const asked = m ? m[1].toLowerCase() : null;
  if (asked === 'off') return { skin: '', store: '' };
  if (asked && UI_SKINS.includes(asked)) return { skin: asked, store: asked };
  return { skin: UI_SKINS.includes(stored) ? stored : '', store: null };
}

/** Read the switch and write data-ui on `win`'s <html>. The skin now on ('' when off). */
export function mountUiSkin(win) {
  const store = win.HearthriseStorage || null;
  const { skin, store: keep } = pickUiSkin(win.location && win.location.search, store ? store.get(UI_SKIN_KEY) : null);
  if (store && keep === '') store.remove(UI_SKIN_KEY);
  else if (store && keep) store.set(UI_SKIN_KEY, keep);
  ironSheet(win.document, skin === 'iron');
  for (const el of [win.document.documentElement, win.document.body]) {   // body too: tokens.css's iron block must beat body[data-theme]
    if (el) { if (skin) el.setAttribute('data-ui', skin); else el.removeAttribute('data-ui'); }
  }
  return skin;
}

/* The new interface's own stylesheet (src/styles/iron.css), asked for only while the switch is on, so a player with it off downloads none of
   it; at this module's own release stamp, like every other file the page asks for. */
const IRON_SHEET = new URL('../styles/iron.css', import.meta.url).href + new URL(import.meta.url).search;
function ironSheet(doc, on) {
  const had = doc.querySelector('link[data-ui-sheet="iron"]');
  if (!on) { if (had) had.remove(); return; }
  if (had || !doc.head) return;
  const link = doc.createElement('link');
  link.rel = 'stylesheet'; link.href = IRON_SHEET; link.setAttribute('data-ui-sheet', 'iron');
  doc.head.appendChild(link);
}

/** Is the new interface on in `doc`? */
export const uiIron = (doc) => !!(doc && doc.documentElement && doc.documentElement.getAttribute('data-ui') === 'iron');
