// ════════════════════════════════════════════════════════════════════════
// src/data/world/view-zoom.js — THE TOWN ZOOM A VIEWER PICKS (Tyler 2026-10-26: "the map is
// just a bit too zoomed in").
//
// A zoom is CSS px per base art px (a 32 px tile is 32 x zoom CSS px). The town view's
// mouse wheel and its + / − buttons step through `steps`; the pick is the VIEWER's display
// preference, the same on every hero (residue `townZoom`, src/world/town-zoom.js): it gates
// and spends nothing.
//   steps    the zooms offered, ascending (1.5 was shown and not picked: it draws uneven
//            1/2-px columns at DPR 1, art/review/town-zoom-2026-10-26)
//   desktop  the zoom before any pick, at EVERY desktop width (Tyler 2026-10-26, "I think 2x is
//            fine": a window wider than camera.js WIDE_CSS no longer draws the town at x3).
//            x1 is an opt-in step: it shows 4x the ground per frame (tests/perf-budget.mjs
//            holds the budget at this default)
// Under the mobile query (src/world/core/camera.js MOBILE_QUERY) there is no control and no
// pick: the phone keeps the screen class's x2. The hunt view, the home and the sandbox keep
// the screen class's zoom too (camera.js zoomFor).
// ════════════════════════════════════════════════════════════════════════

export const TOWN_ZOOM = Object.freeze({
  steps: Object.freeze([1, 2]),
  desktop: 2,
});

/** The new phone look's zoom (src/render/phone-look.js): CSS px per art px, taken to the nearest whole number of the screen's own pixels
    (camera.js phoneZoom), so the party and its pack fit an upright phone and no art pixel is uneven. x5/3 on a 3x screen, x3/2 on a 2x one. */
export const PHONE_ZOOM = 1.6;
