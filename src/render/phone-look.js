// ════════════════════════════════════════════════════════════════════════
// src/render/phone-look.js — THE NEW PHONE SCREENS' SWITCH ("Big Fight", owner's pick 2026-12-25): the new interface on a phone, laid out for
// a hand and played upright or sideways. ON for every phone and tablet (owner 2027-01-01); a computer never draws it unless asked.
//
//   Settings, Interface Style (./ui-style.js), or in the address:
//   ?phone=old   the Classic screens on this device (kept in the device store, so a reload keeps them)
//   ?phone=new   the new ones again
//
// src/platform/load-shell.js reads the switch before the first paint (the card that asks to turn the phone goes by it) and writes data-upright on
// <html>. While it stands, and only under the phone query (./mobile-query.js), ./ui-skin.js writes data-phone="fight" beside data-ui="iron":
// src/styles/phone.css lays the screen out by it and src/shell/widgets/phone-hud.js draws the heroes along the bottom.
// A TABLET has no screens of its own: upright, or under 1024 px wide, it draws these; sideways the computer's (./mobile-query.js phoneList).
// A display preference of this device: nothing gates or spends on it.
// ════════════════════════════════════════════════════════════════════════

import { phoneList } from './mobile-query.js';

/** Is `win` a phone, or a tablet that draws the phone's screens, now? */
export const onPhone = (win) => !!phoneList(win)?.matches;

/** Is the new phone look DRAWN in `doc`? The attribute the stylesheet reads. */
export const phoneLook = (doc) => !!doc?.documentElement?.hasAttribute?.('data-phone');

/* the windows a computer draws over a dimmed World that a phone draws as a page: each fills the page, and the Hearth is its way out */
const PAGES = new Set(['configure-action', 'recruit', 'cache', 'away']);
/** Is the window `id` one of them in `doc`? The shell then leaves it out of its modal frames (src/shell/shell.js is-modal), as every window that is a page. */
export const phonePage = (doc, id) => PAGES.has(id) && phoneLook(doc);
