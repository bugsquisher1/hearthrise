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
//   PHONE the switch draws nothing on a phone (the one query, ./mobile-query.js; coordinator's ruling for the owner 2026-12-21,
//         critic P0-1): a phone keeps today's layout and sheets and gets only the new wording. data-ui is the skin DRAWN, so every
//         CSS rule and every uiIron() read agree; a size class that changes under the page (a desktop window dragged small, a fold
//         opened) redraws it and tells the page (UI_SKIN_EVENT), which mounts the game again in that skin (src/app/boot.js).
// A display preference of this device: nothing gates or spends on it.
// ════════════════════════════════════════════════════════════════════════
import { MOBILE_QUERY } from './mobile-query.js';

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

/** The skin drawn: the one picked, except on a phone, which keeps today's game. Pure. */
export const skinDrawn = (picked, phone) => (phone ? '' : picked || '');

/** Fired on the window when the skin drawn changes under the page (the size class crossed the phone query). */
export const UI_SKIN_EVENT = 'hr-ui-skin';

/** Read the switch and write data-ui on `win`'s <html> as the skin drawn (skinDrawn), and keep it so as the phone query changes.
    The skin drawn now ('' when off or on a phone). */
export function mountUiSkin(win) {
  const store = win.HearthriseStorage || null;
  const { skin, store: keep } = pickUiSkin(win.location && win.location.search, store ? store.get(UI_SKIN_KEY) : null);
  if (store && keep === '') store.remove(UI_SKIN_KEY);
  else if (store && keep) store.set(UI_SKIN_KEY, keep);
  const phone = typeof win.matchMedia === 'function' ? win.matchMedia(MOBILE_QUERY) : null;
  const draw = () => {
    const on = skinDrawn(skin, !!(phone && phone.matches));
    ironSheet(win.document, on === 'iron');
    if (on === 'iron') SEEN.add(win.document);
    for (const el of [win.document.documentElement, win.document.body]) {   // body too: tokens.css's iron block must beat body[data-theme]
      if (el) { if (on) el.setAttribute('data-ui', on); else el.removeAttribute('data-ui'); }
    }
    return on;
  };
  let drawn = draw();
  if (skin && phone && typeof phone.addEventListener === 'function') {
    phone.addEventListener('change', () => {
      const was = drawn;
      drawn = draw();
      if (drawn !== was && typeof win.dispatchEvent === 'function') win.dispatchEvent(new win.CustomEvent(UI_SKIN_EVENT, { detail: drawn }));
    });
  }
  return drawn;
}

/* The new interface's own stylesheet (src/styles/iron.css), asked for only while the skin is drawn, so a player with it off (or on a phone)
   downloads none of it; at this module's own release stamp, like every other file the page asks for. Back from a phone's size it stands where it
   stood, before the sheets that add to it: put last, it hid the action bar and the dock again until a reload (town review 2026-12-23, T133). */
const IRON_SHEET = new URL('../styles/iron.css', import.meta.url).href + new URL(import.meta.url).search;
let next = /** @type {ChildNode | null} */ (null);
function ironSheet(doc, on) {
  const had = doc.querySelector('link[data-ui-sheet="iron"]');
  if (!on) { if (had) { next = had.nextSibling; had.remove(); } return; }
  if (had || !doc.head) return;
  const link = doc.createElement('link');
  link.rel = 'stylesheet'; link.href = IRON_SHEET; link.setAttribute('data-ui-sheet', 'iron');
  doc.head.insertBefore(link, next && next.parentNode === doc.head ? next : null);
}

/* the pages that have drawn it since they loaded */
const SEEN = new WeakSet();
/** Has `doc` drawn the new interface since it loaded? Then a phone's size is a window made small, not a phone: what waits for the new interface goes
    on waiting (a Rare's Seal was opened unseen, town review 2026-12-23 T136). */
export const ironSeen = (doc) => SEEN.has(doc);

/** Is the new interface DRAWN in `doc` (picked, and not on a phone)? Every JS check of the skin reads this, the same attribute the CSS reads. */
export const uiIron = (doc) => !!(doc && doc.documentElement && doc.documentElement.getAttribute('data-ui') === 'iron');
