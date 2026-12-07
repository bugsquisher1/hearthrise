// ════════════════════════════════════════════════════════════════════════
// src/app/character-list.js — THE CHARACTERS SCREEN'S CARD, AS STRINGS (src/app/boot.js mounts it).
//
// Each hero by name and Level (the server's); the whole row is the press. A SLOT THE SERVER DID NOT ANSWER FOR IS NOT EMPTY (QA pass 13
// P1: a failed read drew "Empty slot, Create hero" for a Level 12 hero): the heroes it named before stand, nothing is offered for the
// rest, and the card says it is asking again. Part of the game half: the sign-in screen never draws it.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { lowerFirst } from '../render/format.js';
import { t } from '../render/player-text.js';
import { playLineOf, rowsShown } from './slot-offer.js';

const line = (words, role) => '<p class="auth-lead"' + (role ? ' role="status"' : '') + '>' + words + '</p>';
const WAIT_BAR = '<p class="auth-wait" aria-hidden="true"><i></i></p>';

/** The card while the first read is out. */
export const loadingCardHtml = () => '<h1 class="auth-title">' + t('slots.title') + '</h1>' + line(t('slots.loading'), true) + WAIT_BAR;

function rowHtml(r, open) {
  return '<li class="char-row' + (r.exists ? '' : ' is-empty') + '">'
    + '<button type="button" class="char-pick" ' + (r.exists ? 'data-app="play"' : 'data-app="create"') + ' data-slot="' + r.slot + '">'
    /* the hero's own figure (roster-faces.js draws it), an empty well for a slot with none (UI audit 2026-11-18) */
    + (r.exists ? '<canvas class="char-face" data-face="' + r.slot + '" width="42" height="45" aria-hidden="true"></canvas>' : '<span class="char-face" aria-hidden="true"></span>')
    + '<span class="char-name"><b>' + (r.exists ? esc(r.name || t('slots.unnamed')) : t(r.unnamed ? 'slots.unnamed' : 'slots.empty')) + '</b>'
    + (r.exists && r.level ? ' <small class="char-level">' + t('slots.level', { level: r.level }) + (r.doing ? ', ' + esc(lowerFirst(r.doing)) : '') + '</small>' : '') + '</span> '
    + '<span class="char-go">' + t(r.exists ? (open.has(r.slot) ? 'controls.show' : 'controls.play') : r.unnamed ? 'slots.name_hero' : 'slots.create_hero') + '</span>'
    + '</button></li>';
}

/**
 * @param {object} o
 * @param {Array<object>} o.roster   AccountSession.roster() rows
 * @param {Set<number>} o.open       the slots this tab has open
 * @param {string} o.email           the login's address
 * @param {number|null} o.stated     the server's play-at-once limit, never a client fallback: unsaid, nothing is said (board 2026-10-25 #8)
 * @param {number} o.limit
 * @param {string} o.note            good news for the message line, or ''
 * @param {string} o.failed          why a press opened nothing, or ''
 */
export function characterListHtml(o) {
  const unsure = o.roster.some((r) => r.unknown), shown = rowsShown(o.roster, o.stated);
  const play = !unsure && shown.some((r) => r.exists) ? playLineOf(o.stated, o.limit, shown) : '';
  const rows = shown.map((r) => rowHtml(r, o.open)).join('');
  return '<h1 class="auth-title">' + t('slots.title') + '</h1>' + line(t('slots.signed_in', { email: esc(o.email) })) + (play ? line(play) : '')
    + '<section class="whats-new" hidden></section>'
    + (unsure ? line(t('slots.no_answer'), true) + WAIT_BAR : '')
    + (rows ? '<ul class="char-list">' + rows + '</ul>' : '')
    + '<p class="auth-message' + (o.note ? ' is-good' : '') + '" role="status" aria-live="polite">' + esc(o.note || o.failed) + '</p>'
    + '<p class="auth-links"><button type="button" class="auth-link" data-app="sign-out">' + t('controls.sign_out') + '</button></p>';
}
