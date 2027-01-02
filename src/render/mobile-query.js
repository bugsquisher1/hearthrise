// ════════════════════════════════════════════════════════════════════════
// src/render/mobile-query.js — THE ONE PHONE QUERY, the screen class every view lays out by. The stylesheets write the
// same text in their @media rules; tests/breakpoint-guard.mjs freezes that set, tests/world-core.mjs C5 holds world.css to it.
// ITS OWN HOME, off the World: the sign-in screen reads it before any world exists (SITE-10). Imports nothing.
// ════════════════════════════════════════════════════════════════════════

export const MOBILE_QUERY = '(max-width: 540px), (max-height: 540px) and (max-width: 1024px)';

/** Does this device play the new phone look (./phone-look.js)? Every phone and tablet does, unless its player went back. */
export const upright = (win) => !!win.document?.documentElement?.getAttribute?.('data-upright');

/** The live list `win` is a phone by (none without matchMedia). Once `upright`, a tablet held
    upright, or too narrow for the computer's screens, is one too. No stylesheet writes that half: they go by data-phone. */
export const phoneList = (win) => win?.matchMedia?.(MOBILE_QUERY + (upright(win) ? ', (pointer: coarse) and (orientation: portrait), (pointer: coarse) and (max-width: 1023px)' : ''));
