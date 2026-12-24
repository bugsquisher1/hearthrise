// src/app/unpaid-door.js — the way to the Buy Hearthrise screen (./unpaid-notice.js), for an account the server says has not bought the game (hr_unpaid).
// The screen's code is asked for only then, and asked for again when it was lost on the way.
import { RETRY_MS, lateImport } from '../utils/late-import.js';

/**
 * @param {HTMLElement} root
 * @param {{ dress: (root: HTMLElement, draw: (to: HTMLElement) => void) => void } | null} door  the new interface's first screens, when they are up
 * @param {{ account: any, discord: string, win: Window, here: () => boolean, again: () => void, raise: (root: HTMLElement, win: Window) => void }} o
 */
export function sellGame(root, door, o) {
  lateImport(new URL('./unpaid-notice.js', import.meta.url).href + new URL(import.meta.url).search).then((m) => {
    if (!o.here()) return;
    const sell = (to) => m.renderUnpaidNotice(to, { account: o.account, discord: o.discord, reload: () => o.win.location.reload() });
    if (door) door.dress(root, sell); else { sell(root); o.raise(root, o.win); }
  }, () => { if (o.here()) o.win.setTimeout(() => { if (o.here()) o.again(); }, RETRY_MS + 200); });
}
