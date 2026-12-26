// ════════════════════════════════════════════════════════════════════════
// src/shell/phone-ring.js — THE TUTORIAL'S RING ON THE NEW PHONE SCREENS (src/render/phone-look.js; owner's pick 2026-12-25).
//
//   phoneRing(plan, roots)   the press that brings a card's hidden control up, or null
// There the action bar, the windows' presses and the hunt's plate stand in sheets (./widgets/phone-hud.js). A card naming a control in a sheet
// that is down rings the press that raises it: the viewed hero's face, the hearth or the place line. Once the sheet is up the control is on
// the page and launcher-coach.js ringCoach finds it by itself.
// ════════════════════════════════════════════════════════════════════════
const RAISES = Object.freeze([['.hs-widget.is-action-bar', '.ph-face.is-on'], ['.hs-widget.is-hunt-topbar', '.ph-top'], ['.it-heroes', '.ph-face:not(.is-on)'], ['.hi-stam', '.ph-face.is-on'], ['.hk-tasks', '.ph-hearth'], ['.hs-launchers, .hs-widget.is-launchers, .ph-menu', '.ph-hearth']]);
const drawn = (el) => !!el && el.getClientRects().length > 0;

/* A new card that starts at the hearth puts the hero's sheet away, once: it lies over the hearth (played 2026-12-26). Raised again it stays the player's. */
let led = '';
function lowerSheet(doc, key) {
  if (led === key) return;
  led = key;
  if (doc.documentElement.getAttribute('data-sheet') === 'hero') doc.documentElement.removeAttribute('data-sheet');
}

/** `plan` is the card's selectors, nearest first; `roots` where they are looked for. */
export function phoneRing(plan, roots) {
  for (const q of plan) for (const r of roots) for (const el of r.querySelectorAll(q)) {
    if (el.closest('[hidden]') && !el.closest('.ph-menu')) continue;
    const door = el.closest('[data-hs-open]'), win = door ? door.getAttribute('data-hs-open') : el.closest('[data-app="all"]') ? 'characters' : null;   // the top bar's Heroes opens All heroes
    const line = el.ownerDocument.querySelector('.ph-menu ' + (el.closest('.hk-tasks, .hk-tasks-go') ? '[data-ph="tasks"]' : '[data-hs-open="' + win + '"]'));
    if (drawn(line)) return line;   // the menu is up: the window's own press in it
    const row = RAISES.find(([sheet]) => el.closest(sheet)), press = row && el.ownerDocument.querySelector(row[1]);
    if (drawn(press)) { if (row[1] === '.ph-hearth') lowerSheet(press.ownerDocument, plan.join()); return press; }
  }
  return null;
}
