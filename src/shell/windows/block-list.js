// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/block-list.js — THE PLAYERS YOU BLOCKED, WITH UNBLOCK.
//
// One panel in the Friends window; Settings reaches it through the
// `social.blocked` row of src/data/social-settings.js (its label and help are
// read from there, so the words are written once). The list is the
// account's blocks as hr_social_state answered them (src/social/blocks.js);
// Unblock is ONE hr_block_set, off until the server answered; its refusal
// reads on the host window's line (the host awaits actBlocks). A row's name
// is patched on every paint, so a rename shows at the next read. The server
// enforces the block itself: their lines and whispers never reach you, and
// their whispers, friend asks and inspects are refused.
// ════════════════════════════════════════════════════════════════════════
import { SOCIAL_SETTINGS } from '../../data/social-settings.js';
import { rows, text, cls, prop, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { atOf } from '../../social/friends.js';

const ROW = SOCIAL_SETTINGS.find((r) => r.id === 'social.blocked');
const PENDING = new WeakSet();   // the hosts with an Unblock in flight

export function blocksHtml() {
  return '<h3 class="hs-sub">' + esc(ROW.label) + '</h3><p class="hs-note">' + esc(ROW.help) + '</p>'
    + '<ul class="hs-blocks"></ul><p class="hh-empty hs-blocks-none">' + t('panes.no_blocked_players') + '</p>';
}

export function patchBlocks(body, ctx) {
  const social = ctx.account && ctx.account.social;
  const list = social ? social.blocks.list() : [];
  rows(body.querySelector('.hs-blocks'), list, {
    key: atOf,
    build: (p) => element(ctx.doc, '<li class="hs-block"><b></b> <button type="button" class="hh-tool" data-hs-act="unblock" data-id="' + esc(atOf(p)) + '">' + t('panes.unblock') + '</button></li>'),
    patch: (el, p) => { text(el.querySelector('b'), p.name); prop(el.querySelector('button'), 'disabled', PENDING.has(body)); },
  });
  cls(body.querySelector('.hs-blocks-none'), 'is-on', !list.length);
  text(body.querySelector('.hs-blocks-none'), social ? t('panes.no_blocked_players') : t('panes.blocks_unavailable'));
}

/** Unblock the pressed row's player: ONE hr_block_set. Answers the store's { ok } | { ok: false, error } for the host's line. */
export async function actBlocks(ctx, body, tt) {
  const social = ctx.account && ctx.account.social;
  if (!social) return { ok: false, error: 'unavailable' };
  if (PENDING.has(body)) return { ok: true };
  PENDING.add(body);
  patchBlocks(body, ctx);
  try { return await social.blocks.set(tt.getAttribute('data-id'), false); } finally { PENDING.delete(body); patchBlocks(body, ctx); }
}
