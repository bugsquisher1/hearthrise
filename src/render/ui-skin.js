// ════════════════════════════════════════════════════════════════════════
// src/render/ui-skin.js — THE NEW INTERFACE'S SWITCH (Hearth Ironwork, the UI overhaul; owner 2026-12-21: off by default until
// the owner has played it and said yes).
//
// THE TEAM'S SWITCH is status.json's `ui` (tools/site-status.mjs ui; src/net/site-status.js uiOf), so it turns with no release:
//   absent     off for a player who never picked (today's interface)
//   "iron"     on for every computer (COMPUTER_QUERY: a mouse), a tablet and a phone keep today's
//   "off"      off for everyone, whatever they picked: a page that draws it goes back to today's within minutes, with no reload
// THE DEVICE'S OWN PICK beats all but "off": Settings (Interface Style, ./ui-style.js), or in the address
//   ?ui=iron   the new one on this device (kept in the device store, so a reload keeps it)
//   ?ui=off    today's, likewise kept
//   ?ui=auto   forgets the pick
// What the file last said is kept too, so a page starts in the right one before the file is read again. A file that could not be read changes nothing.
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
//   PHONE unless the device picked the new phone look (./phone-look.js) the switch draws nothing on a phone (the one query, ./mobile-query.js; coordinator's ruling for the owner 2026-12-21,
//         critic P0-1): a phone keeps today's layout and sheets and gets only the new wording. data-ui is the skin DRAWN, so every
//         CSS rule and every uiIron() read agree; a size class that changes under the page (a desktop window dragged small, a fold
//         opened) redraws it and tells the page (UI_SKIN_EVENT), which mounts the game again in that skin (src/app/boot.js).
// A display preference of this device: nothing gates or spends on it.
// ════════════════════════════════════════════════════════════════════════
import { MOBILE_QUERY } from './mobile-query.js';

export const UI_SKIN_KEY = 'hr-ui-skin';
/** What the team's file last said on this device. */
export const UI_TEAM_KEY = 'hr-ui-team';
export const UI_PICKS = Object.freeze(['iron', 'off']);
/** A computer, the only screen the team's switch turns it on for: a touch screen with no mouse was never played in the new interface. */
export const COMPUTER_QUERY = '(hover: hover) and (pointer: fine)';

/** This device's pick, given the page's query string and the stored one: { pick: 'iron' | 'off' | '', store } where store is the value to
    keep ('' to forget, null to leave alone). Pure. */
export function pickUiSkin(search, stored) {
  const m = /[?&]ui=([a-z]+)(?:&|$)/i.exec(String(search || ''));
  const asked = m ? m[1].toLowerCase() : null;
  if (asked === 'auto') return { pick: '', store: '' };
  if (asked && UI_PICKS.includes(asked)) return { pick: asked, store: asked };
  return { pick: UI_PICKS.includes(stored) ? stored : '', store: null };
}

/** The skin for a pick, the team's word and the kind of screen: 'iron' or ''. Pure. */
export const skinFor = (pick, team, computer) => (team !== 'off' && (pick ? pick === 'iron' : team === 'iron' && computer) ? 'iron' : '');

/** The skin drawn: the one that stands, except on a phone, which keeps today's game unless the device picked the new phone look (`look`). Pure. */
export const skinDrawn = (picked, phone, look = false) => (phone ? (look ? 'iron' : '') : picked || '');

export const asks = (win, q) => typeof win.matchMedia === 'function' && win.matchMedia(q).matches;
export const kept = (win, k) => (win.HearthriseStorage ? win.HearthriseStorage.get(k) || '' : '');
export const pickOf = (win) => pickUiSkin(win.location && win.location.search, kept(win, UI_SKIN_KEY)).pick;
/** The skin that stands for `win` on any screen but a phone's. */
export const skinPicked = (win) => skinFor(pickOf(win), kept(win, UI_TEAM_KEY), asks(win, COMPUTER_QUERY));

/** Must this page hear the team before it draws? Only a computer that never picked. */
export const waitsForTeam = (win) => !pickOf(win) && asks(win, COMPUTER_QUERY) && !asks(win, MOBILE_QUERY);

/** Does this browser hold a word of the team's to start from? */
export const heardBefore = (win) => !!kept(win, UI_TEAM_KEY);

const DRAWS = new WeakMap();   // win -> draw it again
/** The team's word was read ('iron', 'off', '' for neither; null: could not be read). "off" takes the new interface down at once; turned on, it
    waits for the next page load, so no player's screen changes under a hand. */
export function heardTeam(win, said) {
  const s = win.HearthriseStorage;
  if (said === null || !s) return;
  if (kept(win, UI_TEAM_KEY) !== said) { if (said) s.set(UI_TEAM_KEY, said); else s.remove(UI_TEAM_KEY); }
  if (said === 'off' && uiIron(win.document) && DRAWS.has(win)) DRAWS.get(win)();
}

/** Fired on the window when the skin drawn changes under the page (the size class crossed the phone query, or the team turned it off). */
export const UI_SKIN_EVENT = 'hr-ui-skin';

/** Read the switch and write data-ui on `win`'s <html> as the skin drawn (skinDrawn), and keep it so as the phone query changes.
    The skin drawn now ('' when off or on a phone). */
export function mountUiSkin(win) {
  const store = win.HearthriseStorage || null;
  const { store: keep } = pickUiSkin(win.location && win.location.search, null), skin = skinPicked(win), look = !!win.document.documentElement.getAttribute('data-upright');
  if (store && keep === '') store.remove(UI_SKIN_KEY);
  else if (store && keep) store.set(UI_SKIN_KEY, keep);
  const phone = typeof win.matchMedia === 'function' ? win.matchMedia(MOBILE_QUERY) : null;
  const draw = () => {
    const off = kept(win, UI_TEAM_KEY) === 'off', small = !!(phone && phone.matches);
    const on = skinDrawn(skin && !off ? skin : '', small, look && !off);
    win.document.documentElement[small && on ? 'setAttribute' : 'removeAttribute']('data-phone', 'fight');
    ironSheet(win.document, on === 'iron');
    if (on === 'iron') SEEN.add(win.document);
    for (const el of [win.document.documentElement, win.document.body]) {   // body too: tokens.css's iron block must beat body[data-theme]
      if (el) { if (on) el.setAttribute('data-ui', on); else el.removeAttribute('data-ui'); }
    }
    return on;
  };
  let drawn = draw();
  const again = () => {
    const was = drawn;
    drawn = draw();
    if (drawn !== was && typeof win.dispatchEvent === 'function') win.dispatchEvent(new win.CustomEvent(UI_SKIN_EVENT, { detail: drawn }));
  };
  DRAWS.set(win, again);
  if ((skin || look) && phone && typeof phone.addEventListener === 'function') phone.addEventListener('change', again);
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
  doc.head.insertBefore(sheetLink(doc, 'iron', IRON_SHEET), next && next.parentNode === doc.head ? next : null);
}

/* A stylesheet lost on the way is asked for again after these waits, then every last one: without it there is no action bar or dock. */
const SHEET_AGAIN_MS = [1000, 3000, 8000];
/** The <link> of one of the new interface's sheets. */
export function sheetLink(doc, name, href, lost = 0) {
  const link = doc.createElement('link');
  link.rel = 'stylesheet'; link.href = href; link.setAttribute('data-ui-sheet', name);
  link.onerror = () => setTimeout(() => { if (link.parentNode) link.replaceWith(sheetLink(doc, name, href, lost + 1)); }, SHEET_AGAIN_MS[Math.min(lost, 2)]);
  return link;
}

/* the pages that have drawn it since they loaded */
const SEEN = new WeakSet();
/** Has `doc` drawn the new interface since it loaded? Then a phone's size is a window made small, not a phone: what waits for the new interface goes
    on waiting (a Rare's Seal was opened unseen, town review 2026-12-23 T136). */
export const ironSeen = (doc) => SEEN.has(doc);

/** Is the new interface DRAWN in `doc` (picked, and not on a phone)? Every JS check of the skin reads this, the same attribute the CSS reads. */
export const uiIron = (doc) => !!(doc && doc.documentElement && doc.documentElement.getAttribute('data-ui') === 'iron');
