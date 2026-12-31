// ════════════════════════════════════════════════════════════════════════
// src/render/mobile-query.js — THE ONE PHONE QUERY, the screen class every view lays out by. The stylesheets write the
// same text in their @media rules; tests/breakpoint-guard.mjs freezes that set, tests/world-core.mjs C5 holds world.css to it.
// ITS OWN HOME, off the World: the sign-in screen reads it before any world exists (SITE-10). Imports nothing.
// ════════════════════════════════════════════════════════════════════════

export const MOBILE_QUERY = '(max-width: 540px), (max-height: 540px) and (max-width: 1024px)';

/** A tablet that draws the phone's screens under the new look (./phone-look.js): upright, or too narrow for the computer's. No stylesheet writes it: they go by data-phone. */
export const TABLET_QUERY = '(hover: none) and (pointer: coarse) and (orientation: portrait), (hover: none) and (pointer: coarse) and (max-width: 1023px)';

/** The query `win` is a phone by: those tablets too once the device asked for the new look (data-upright). */
export function phoneQuery(win) {
  const root = win && win.document && win.document.documentElement;
  return root && root.getAttribute && root.getAttribute('data-upright') ? MOBILE_QUERY + ', ' + TABLET_QUERY : MOBILE_QUERY;
}
