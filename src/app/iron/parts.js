// src/app/iron/parts.js — THE SMALL PIECES THE FIRST SCREENS SHARE (?ui=iron): an element, a link, the wait bar, the name a server's instant takes.
import { escapeHtml as esc } from '../../utils/dom.js';
import { IK } from '../../render/iron-kit.js';

/** One element from its markup. */
export function node(doc, html) {
  const box = doc.createElement('div');
  box.innerHTML = html;
  return /** @type {HTMLElement} */ (box.firstElementChild);
}

/** A press that is words: a link in the kit's own form. `attrs` as IK.btn's. */
export const link = (words, attrs = {}, cls = '') => IK.btn(words, { link: true, cls, attrs });
/** The bar that runs while something is on its way. */
export const WAIT = '<p class="id-wait" aria-hidden="true"><i></i></p>';
/** The line a press answers on. src/app/boot.js writes in it too, by its class. */
export const messageHtml = (words = '', good = false) => '<p class="id-msg auth-message' + (good ? ' is-good' : '') + '" role="status" aria-live="polite">' + esc(words) + '</p>';
export const headHtml = (words) => '<h2 class="id-head">' + esc(words) + '</h2>';
