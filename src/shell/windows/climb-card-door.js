// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/climb-card-door.js — A CLIMB'S END CARD, LOADED WITH THE FIRST CLIMB THE HUNT SUMMARY SHOWS (lane/boot-doors, SITE-10).
//
// The card (../tower-end-card.js, with the tower drawn: ../tower-stage.js) is in the summary of every hunt and drawn for a climb only.
// Until it has come its place says so; the card's own presses (Open chest, Climb again) are the summary's and need none of it.
// ════════════════════════════════════════════════════════════════════════
import { prop, text } from '../../render/paint.js';
import { bodyLoader } from '../body-loader.js';
import { towerSheet } from '../lazy-sheet.js';

const card = bodyLoader(new URL('../tower-end-card.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading', towerSheet);

/** The card's place in the summary, hidden for a hunt that is no climb. */
export const climbCardHtml = () => '<section class="hsum-climb" hidden><p class="hh-empty is-on" role="status"></p></section>';

/** Patch the place to a climb's end (climbEnd's model), or hide it (null). `again`: the summary's repaint, once the card has come. */
export function patchClimbCard(host, cs, tw, end, again) {
  prop(host, 'hidden', !end);
  if (!end) return;
  if (!card.body) {
    text(host.firstElementChild, card.words());
    card.load(again);
    return;
  }
  if (!host.hasAttribute('data-card')) { host.innerHTML = card.body.climbCardHtml(); host.setAttribute('data-card', ''); }
  card.body.patchClimbCard(host, cs, tw, end);
}
