// ══════════════════════════════════════════════════════════════════════════
// src/shell/widgets/phone-more.js — A LIST FILLS ITS PAGE, AND A TAP ON ONE OF IT RAISES ITS DETAILS (the phone's look, Tyler 2026-12-27; phone-hud.js mounts it).
// A computer shows a list and what is picked side by side. A phone keeps the list alone; the details stay in the window's own markup and rise from the foot
// over the bottom while <html data-ph-more> is set (src/styles/phone-lists.css). Its handle, a press above it or a drag down puts it away.
// ══════════════════════════════════════════════════════════════════════════
import { attr } from '../../render/paint.js';

/* the window -> its details, the presses that raise them, the pick a lesson points at while they are down, and what in them leads elsewhere */
export const DETAILS = Object.freeze({
  talents: ['.itl-side', '.itl-map [data-hs-act="tl-pick"]', '.itl-map .is-cur'],
  'skills-trade': ['.wk-board', '.wk-main [data-hs-act="wjob"]', '.wk-job[aria-selected="true"]', '[data-hs-act="wkit"], [data-hs-act="wgoto"]'],
  market: ['.mk-ctr', '.mk-leaves .mk-lr[role="option"], [data-hs-act="mw-popen"], [data-hs-act="mi-new"]', '.mk-lr[aria-selected="true"]'],
  shop: ['.sp-counter', ':is([data-hs-act="ware"], [data-hs-act="good"], [data-hs-act="wd-pick"], .sp-left [data-hs-act="svc"])', '.sp-left [aria-pressed="true"]', '[data-hs-act="back"], [data-hs-act="tab"]'],
  'configure-action': ['.cfa-side', '.cfa-list button', '.cfa-list [aria-selected="true"]'],
});

export function mountMore(doc, shell) {
  const page = doc.documentElement;
  let of = '', found = /** @type {any} */ (null), rung = /** @type {any} */ (null);
  const side = (id) => shell.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving) ' + DETAILS[id][0]);
  const set = (on) => attr(page, 'data-ph-more', on ? '1' : null);
  return {
    /** The page on show: another one opens with its details down. */
    page(id) {
      if (id !== of) { of = id; set(false); }
      /* the row a link asked for (../goto.js) comes with its details up */
      const row = DETAILS[of] ? shell.querySelector('.is-found') : null;
      if (row && row !== found && row.closest(DETAILS[of][1])) set(true);
      found = row;
      /* what a lesson rings inside them is brought in sight, once */
      const up = this.up(), at = up ? up.querySelector('[data-coach-ring]') : null;
      if (at && at !== rung) at.scrollIntoView({ block: 'nearest' });
      rung = at;
    },
    /** The details that are up, else null. */
    up: () => (page.hasAttribute('data-ph-more') && DETAILS[of] ? side(of) : null),
    /** A press at `at`: one of the list raises its details. */
    press(at) {
      const d = DETAILS[of];
      if (d && at.closest(d[1])) set(true);
      else if (d && d[3] && at.closest(d[3])) set(false);
    },
    /** Away with them; the Shop's counter, which shows the party's upgrades with nothing picked, puts its ware back. */
    shut() { const side = this.up(), back = side && side.querySelector('[data-hs-act="back"]'); set(false); if (back) back.click(); },
    destroy: () => set(false),
  };
}

/** The control on screen that leads to `el`, one inside details that are down: the pick of its list. */
export function moreStand(el) {
  const win = el.closest('.hs-win'), d = win && DETAILS[win.getAttribute('data-hs-win')], at = d && el.closest(d[0]) && !el.closest(d[0]).getClientRects().length ? win.querySelector(d[2]) : null;
  return at && at.getClientRects().length ? at : null;
}
