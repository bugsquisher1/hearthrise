// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-parts.js — WHAT THE NEW CHARACTER SCREEN'S TABS SHARE (?ui=iron): the hero's niche, a fact row, the cards
// a pointer opens, and a redraw that keeps the keyboard's place.
//
// A card (tooltip) is built from the same reading as the row it explains: a tab draws its rows and files their cards in one pass
// (`book.add`), so no card can say an older number than its row. Display only; every value is the caller's, from the server's sections.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import { IK } from '../../../render/iron-kit.js';
import { markup } from '../../../render/paint.js';
import { hoursTime, shortTime } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { dec } from '../../../data/lang.js';
import { gemOf } from '../inventory/iron-item.js';

/** "2h 35m": the interface's own form of a span (the guide's numbers). */
export const span = shortTime;
/** ...of time that counts by the hour: 0h before its first minute. */
export const time = hoursTime;
/** "4.5%", and "+4.5%" for a bonus given as a fraction. */
export const percent = (n) => dec(Math.round(n * 10) / 10) + '%';
export const bonus = (f) => (f > 0 ? '+' : '') + percent(f * 100);

/** A socket's rarity class for what is in it: the Rare `piece`'s own standing, else the item's (' r-rare'); '' for common. */
export const gem = (piece, item) => (piece ? ' r-' + (piece.rarity === 'signature' ? 'unique' : piece.rarity === 'very_rare' ? 'epic' : 'rare') : gemOf(item));

/** One card's inside: { name, sub, lines: [text], rows: [[label, value]], tone (a standing: 'rare' | 'very_rare' | 'signature') }. */
export function cardHtml(c) {
  return '<b class="hw-tip-name' + (c.tone ? ' is-' + c.tone : '') + '">' + esc(c.name) + '</b>' + (c.sub ? '<span class="hw-tip-kind">' + esc(c.sub) + '</span>' : '')
    + (c.lines || []).filter(Boolean).map((l) => '<p class="hw-tip-line">' + esc(l) + '</p>').join('')
    + (c.rows || []).map(([k, v]) => '<p class="hw-tip-line is-row"><small>' + esc(k) + '</small>' + esc(v) + '</p>').join('');
}

/* the cards a window's body holds, by key */
const BOOKS = new WeakMap();
/** This body's cards. `add` files one and answers the attribute that opens it. */
export function bookOf(root) {
  let cards = BOOKS.get(root);
  if (!cards) { cards = new Map(); BOOKS.set(root, cards); }
  return {
    add: (key, card) => { cards.set(key, card); return { 'data-ic-tip': key }; },
    get: (key) => cards.get(key) || null,
  };
}

/**
 * A fact with its card: IK.row, and the card `book` keeps under `o.key` (its label when it has none).
 * @param {any} label @param {any} value @param {any} card @param {any} book
 * @param {{ mark?: any, key?: string, html?: any, [k: string]: any }} o
 */
export const fact = (label, value, card, book, o = {}) => IK.row(o.mark ? label + '*' : label, value, {
  ...o, attrs: card ? book.add(o.key || label, { name: label, sub: o.html ? '' : String(value), ...card }) : null });

/** Draw `html` into `host` when it changed; a control that held the keyboard gets it back (its own data- attributes name it). */
export function draw(host, html) {
  const at = host.ownerDocument.activeElement, held = at && at !== host && host.contains(at) && at.hasAttribute('data-hs-act')
    ? [...at.attributes].filter((a) => a.name.startsWith('data-')).map((a) => '[' + a.name + '="' + a.value.replace(/["\\]/g, '\\$&') + '"]').join('') : '';
  if (!markup(host, html) || !held) return;
  const back = host.querySelector(held);
  if (back) back.focus({ preventScroll: true });
}

/** The hearth's niche with the hero in it (iron-character.css places the parts): `cls` names the canvas. */
export const nicheHtml = (cls) => '<i class="ic-niche" aria-hidden="true"></i>' + IK.pedestal() + '<canvas class="ic-hero ' + cls + '" width="42" height="45" aria-hidden="true"></canvas>';
