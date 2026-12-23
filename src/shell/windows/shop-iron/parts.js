// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/parts.js — WHAT EVERY PART OF THE NEW SHOP DRAWS WITH (?ui=iron): the open heroes, their faces, a two-column
// block of numbers, the one confirmation box, how long the server's day has left, a time closed up ("2h 35m").
//
// Pure markup from what the caller read; a hero's face is a canvas painted after the markup stands (paintFaces). Nothing is sent from here.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { shortTime, dayLeft } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { nameOf } from '../../../session/item-sections.js';
import { serverNowOf } from '../../../session/hunt-sections.js';
import { t } from '../../../render/player-text.js';
import { cls } from '../../../render/paint.js';
import { paintHead } from '../../hero-face.js';


/** The account's open heroes in slot order, the viewed one among them. */
export function heroesOf(ctx) {
  const cs = ctx.character, all = [cs].concat((ctx.peers && ctx.peers()) || []).filter(Boolean);
  return all.filter((h, i) => all.indexOf(h) === i).sort((a, b) => a.slot - b.slot);
}

/** The hero in `slot`, else the viewed one. */
export const heroAt = (ctx, slot) => heroesOf(ctx).find((h) => h.slot === slot) || ctx.character;

/** A hero's face: `px` art px a side, shown at two screen px each. */
export const faceHtml = (cs, px) => '<span class="sp-face"><canvas data-face="' + cs.slot + '" data-px="' + px + '" width="' + px * 2 + '" height="' + px * 2 + '" aria-hidden="true"></canvas></span>';

/** The faces under `root` painted, each once a look. */
export function paintFaces(root, ctx) {
  for (const c of root.querySelectorAll('canvas[data-face]')) paintHead(ctx.doc, c, heroAt(ctx, Number(c.getAttribute('data-face'))), Number(c.getAttribute('data-px')));
}

/** The heroes in a row, the picked one lit: which hero a service is bought for. `form`: is-under, the name under the face on a low screen too. */
export const whoHtml = (heroes, picked, form = '') => '<div class="sp-who ' + form + '" role="group">' + heroes.map((h) => '<button type="button" class="hh-seg" data-hs-act="who" data-slot="' + h.slot + '" aria-pressed="' + (h.slot === picked) + '">'
  + faceHtml(h, 18) + '<span>' + esc(nameOf(h) || '') + '</span></button>').join('') + '</div>';

/** Facts two to a line: [label, value, IK.row options]. */
export const pairsHtml = (list) => '<div class="sp-pairs">' + list.map(([k, v, o]) => IK.row(k, v, o)).join('') + '</div>';

/** The counter's question, its facts and its two answers. `ask`: { q, rows: [[label, value]], yes, off }; `off`: why the yes is off, '' or absent when it is on. The coach rings its answer (data-coach-hook). */
export const askHtml = (ask) => '<div class="hw-confirm is-on sp-ask" role="alertdialog" aria-label="' + esc(ask.q) + '"><p class="hw-confirm-q">' + esc(ask.q) + '</p>'
  + (ask.note ? '<p class="hw-confirm-note">' + esc(ask.note) + '</p>' : '') + (ask.rows || []).map(([k, v]) => IK.row(k, v)).join('')
  + '<div class="hw-confirm-do">' + IK.btn(t('controls.cancel'), { act: 'confirm-no' })
  + '<button type="button" class="hw-primary is-on" data-hs-act="confirm-yes" data-coach-hook="sell-confirm"' + (ask.off ? ' disabled data-off-why="' + esc(ask.off) + '"' : '') + '>' + esc(ask.yes) + '</button></div></div>';

/** A counter under LOW_PX (1366x641 in a hunt) keeps its rows and presses: of the stall only the till's board stands (iron-shop.css .is-least). */
const LOW_PX = 400;
export const lowCounter = (host) => cls(host, 'is-least', host.clientHeight > 0 && host.clientHeight < LOW_PX);
/** The line the last press answered with. */
export const saidHtml = (words) => '<p class="sp-said" role="status" aria-live="polite">' + esc(words || '') + '</p>';

/** "2h 35m": a time as the new interface writes it. */
export const span = shortTime;

/** How long until the server's day turns over (00:00 UTC), or '' before its clock is read: a length, never a clock time (owner, 2026-12-22 19:36Z). */
export function dayLeftWords(cs) {
  const now = serverNowOf(cs);
  return Number.isFinite(now) ? dayLeft(now) : '';
}
