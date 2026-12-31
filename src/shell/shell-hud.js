// ════════════════════════════════════════════════════════════════════════
// src/shell/shell-hud.js — ONE CHARACTER'S HUD LAYOUT, WIRED TO THE GAME AND THE SCREEN.
//
// The facts src/shell/hud.js createHud reads, for the shell (src/shell/shell.js) of one character: which hunt
// widgets belong on screen (huntUp), the size class, the residue store, and the two facts a row's default fold
// follows (hud.js FOLD_RULES): the hero has no party (`alone`) and the screen is narrower than the fold width
// (`narrow`, tokens.css --hud-fold-below). Display only: gates and spends nothing.
// ════════════════════════════════════════════════════════════════════════
import { uiIron } from '../render/ui-skin.js';
import { attr } from '../render/paint.js';
import { HUD_WIDGETS } from '../data/hud-widgets.js';
import { createHud, residueStore } from './hud.js';
import { huntOf } from '../session/hunt-sections.js';
import { bossHoldLeft } from '../session/boss-hold.js';
import { summaryDone } from '../hunt-view/summary-recorder.js';
import { outOf } from './fallen.js';
import { heroIsAlone } from './widgets/party-panel.js';
import { trainingOf } from '../data/training.js';

/** A hunt is running on this shell's character (not over, its summary aside): its bar's controls are in play. Display only. */
export function fightOn(opts) {
  const h = opts.inHunt && opts.inHunt() ? huntOf(opts.character) : null;
  return !!h && (!h.ended || bossHoldLeft(opts.character, Date.now()) > 0);   // a boss that ended it is still falling on screen (session/boss-hold.js): the hunt's own screen stays, or the World slid from under him
}
/** ...and it is a training: nothing on the bar is pressed in it, so a window may lie over the bar as in town (window-fit.js). Display only. */
export const calmOn = (opts) => !!trainingOf((huntOf(opts.character) || {}).huntId);

/* ?ui=iron: THE MENU BESIDE THE ACTION BAR NEEDS 1280 px. Under it (a browser on half a screen) the menu is one row over the bar's right half, and
   what stands over the menu and the bar's left end rises with it (hud-widgets.js `slim`; town review T158, T159). One mark for the sheet
   (iron-hud.css) and the layout, so the two never differ. `low`: too short a screen for four seats over the whole loot list, which keeps three lines. */
const SLIM_UNDER_PX = 1280, LOW_UNDER_PX = 740;
function markSlim(host, phone) {
  const slim = !phone && uiIron(host.document) && host.innerWidth < SLIM_UNDER_PX;
  attr(host.document.documentElement, 'data-hud-slim', slim && (host.innerHeight < LOW_UNDER_PX ? 'low' : 'yes'));
  return slim;
}

/**
 * @param {object} o
 * @param {Window} o.host
 * @param {object} o.opts       the shell's options (character, inHunt)
 * @param {object} o.wm         the window manager (is the hunt summary open)
 * @param {MediaQueryList} o.phoneMq   the phone size class
 */
export function createShellHud({ host, opts, wm, phoneMq }) {
  /* THE HUNT'S WIDGETS LEAVE TOWN WITH IT (designer walk 2026-10-25 #5: the summary, "Not in a party", the hunt bar's
     Summary, the analyzer's "Hunt ended" and a toast, five overlays on return): the party panel and the analyzer show
     while a hunt runs and the server has not said it ended; the hunt bar, which keeps only the way back to the summary
     once the hunt is over (Tyler 10-19), leaves with the summary: when the player closes it (summaryDone), so the
     summary opens by itself (shell.js followSummary) as the one notice and then the town is clear. */
  const huntUp = (id) => {
    if (!opts.inHunt || !opts.inHunt()) return false;
    const h = huntOf(opts.character);
    /* ?ui=iron: one of a party trains by itself (1687-job-then-train.sql): the others stand in the top row, with no fight for the panel to follow */
    if (id === 'party' && h && !h.ended && trainingOf(h.huntId) && uiIron(host.document) && !heroIsAlone(opts.character, opts.account)) return false;
    if (!h || !h.ended || bossHoldLeft(opts.character, Date.now()) > 0) return true;
    /* ...and none while that summary is open: the bar would hold only a Summary press for the window already on
       screen (first-hour playtest 10-29 #10: on a phone, its ground's name given way to the sheet, an empty box). */
    /* ?ui=iron: while its party hunts on without it the plate stays, summary closed or not: it holds Rejoin Party (hunting review H70) */
    const back = uiIron(host.document) && !!outOf(opts.account, opts.character);
    return id === 'hunt-topbar' && (back || !summaryDone(opts.character, h.sessionId)) && !wm.isOpen('hunt-summary');
  };
  /* read once it has landed: asked inside a pass that writes, it restyled the whole page each time (4 ms, four times as a hunt ended) */
  let foldBelow = 0;
  const foldWidth = () => foldBelow || (foldBelow = parseFloat(host.getComputedStyle(host.document.documentElement).getPropertyValue('--hud-fold-below')) || 0);
  return createHud({
    widgets: HUD_WIDGETS,
    sizeClass: () => (phoneMq.matches ? 'phone' : 'desktop'),
    iron: () => uiIron(host.document),
    slim: () => markSlim(host, phoneMq.matches),
    store: residueStore(opts.character),
    inHunt: huntUp,
    alone: () => heroIsAlone(opts.character, opts.account),
    /* the desktop's default folds below the fold width (tokens.css --hud-fold-below); the phone keeps its own */
    narrow: () => host.innerWidth < foldWidth(),
  });
}
