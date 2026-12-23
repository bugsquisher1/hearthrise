// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/small-iron/parts.js — WHAT THE SMALL WINDOWS SHARE (?ui=iron): the well a field stands in, a section's note, a mark to tick, the foot.
//
// Each window writes its skeleton once and redraws a part only when that part's own words changed, so the caret and the focus outlive a repaint.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { escapeHtml as esc } from '../../../utils/dom.js';

/** A recessed well around a field. */
export const well = (html, cls = '') => '<div class="sm-well' + (cls ? ' ' + cls : '') + '">' + html + '</div>';
/** A section's head with a quiet note after its name (a count, whose it is). `note` starts empty where the window fills it in. */
export const secHtml = (title, note = '') => '<div class="ik-sec">' + esc(title) + '<small class="sm-note">' + esc(note) + '</small></div>';
/** A box to tick, or one of a set: the browser's own control under the kit's mark. `input`: its attributes, already written. */
export const markHtml = (kind, input, words) => '<label class="sm-mark is-' + kind + '"><input type="' + kind + '" ' + input + '><i aria-hidden="true"></i><span>' + words + '</span></label>';
/** The foot: what the window says, then its presses. */
export const footHtml = (presses) => '<div class="sm-foot"><p class="sm-said" role="status" aria-live="polite"></p>' + presses + '</div>';
/** A press that closes its window. @param {string} words @param {string} id @param {{ cls?: string, primary?: boolean }} [o] */
export const closeBtn = (words, id, o = {}) => IK.btn(words, { cls: o.cls, primary: o.primary, attrs: { 'data-hs-close': id } });
