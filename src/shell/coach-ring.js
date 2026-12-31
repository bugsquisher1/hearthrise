// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-ring.js — WHERE THE COACH'S CARD AND ITS RING STAND, read once a pass (shell.js coach).
//
//   placeInWindows(ctx, card, layer)            the card's words in the window it speaks for, and out of every other
//   ringAndStand(ctx, card, roots, layer, near) the ring on its control, a door's words, and a `near` card beside that control inside its window
//   doorWords(roots, card, ring)                a Mill Cellar door's card, one press at a time
// Markup and geometry are launcher-coach.js's and iron-tip.js's. Nothing here is read as state.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { sayMarked } from '../render/coach-marks.js';
import { coachWindow } from '../data/hunt-tutorial.js';
import { fitCoachLine, placeCoach, ringCoach, windowCoachHtml } from './launcher-coach.js';
import { standInWindow } from './iron-tip.js';

export { noteIdle } from './idle-ring.js';

const slotsOf = (layer) => layer.querySelectorAll('[data-hs-win] > .hs-win-coach');

export function placeInWindows(ctx, card, layer) {
  const win = coachWindow(card);
  for (const slot of slotsOf(layer)) {
    placeCoach(slot, win && slot.parentElement.getAttribute('data-hs-win') === win ? windowCoachHtml(ctx, card) : '');
    fitCoachLine(slot);
  }
}

/* What a press inside the opened panel does, said beside it: never the button's name alone (Tyler 2026-12-25: "it's just telling me to add food not explaining anything") */
const PRESSES = Object.freeze([['.hi-supwin [data-x="add"]', 'coach.press_add_supply'], ['.hi-supwin [data-x="pick"][data-id="roast_rat"]', 'coach.press_pick_meal'], ['.hi-supwin [data-x="pick"]', 'coach.press_pick_food'], ['.hi-supwin [data-hs-act="hi-sup-save"]', 'coach.press_save_food']]);
/* A DOOR'S CARD NAMES ONE PRESS AT A TIME: over the bar its own words, and inside the panel that opened, the ringed control's name ("Press Add Supply."). */
export function doorWords(roots, card, ring) {
  /* a phone's bar is in the hero's sheet: with the ring on the hero's face the card says that press, and its own words once the bar is up */
  const face = ring && ring.matches('.ph-face[data-bar]') ? t('coach.press_open_bar', { name: ring.getAttribute('aria-label') }) : '';
  for (const r of roots) for (const el of r.querySelectorAll('.hs-pointer:not(.is-min) > .hs-coach-text')) {
    /* any other card says the panel's press only while its ring is in there, and its own words again after */
    const door = !!el.closest('.is-door'), inPanel = !!face || !!ring && !!ring.closest('.hi-supwin');
    if (!door && !inPanel && !el.hasAttribute('data-press')) continue;
    el.toggleAttribute('data-press', !door && inPanel);
    /* ...and inside Configure Action the button that is next (Add Condition, Save), or what to pick there: never the words that led in (played with a Staff, 2026-12-25) */
    const win = !!el.closest('[data-hs-win]'), b = ring && ring.closest(win ? '[data-x="add"], [data-x="save"]' : '.hi-supwin, .hi-menu') ? ring.querySelector('b') || ring : null, press = b ? b.textContent.replace(/^[+\s]+/, '').trim() : '';
    /* the panel's own words are said once: the second meal's card names the button (Tyler 2026-12-25: "we already mentioned") */
    const said = PRESSES.filter(([, key]) => card.id !== 'first_roast' || key === 'coach.press_pick_meal');
    const words = face && !win ? face : press ? t((said.find(([q]) => ring.matches(q)) || [null, 'coach.cellar_press'])[1], { press }) : (win && card.textIn) || card.text;
    sayMarked(el, words);
  }
}

export function ringAndStand(ctx, card, roots, layer, near) {
  const ring = ringCoach(ctx, card, roots);
  if (card && !card.replay) doorWords(roots, card, ring);
  for (const slot of slotsOf(layer)) standInWindow(slot, near && slot.firstElementChild ? ring : null);
  return ring;
}
