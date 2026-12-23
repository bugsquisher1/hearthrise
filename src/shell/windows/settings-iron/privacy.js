// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/privacy.js — WHO SEES AND REACHES THE PLAYER (?ui=iron): Show Online Status, Whispers From, Invitations From.
//
// The account's own, kept by the server and read from its `presence` section (src/data/settings-iron.js `shown`), never from a pick held here. A
// control stands where the server last put it: the press asks, and it moves with the answer's envelope. A refusal stands under the section.
// Show Online Status stands in the Friends window too (../friends-iron.js), under the same name with the same ask. Restore Defaults never touches
// the three (KEEP).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/clan.js';
import '../../../data/text/late/setwin.js';
import { ROWS } from '../../../data/settings-iron.js';
import { setContact, setQuiet } from '../../../social/friend-link.js';
import { refusalWords } from '../../intent-words.js';
import { prop, text } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { visible } from '../../settings-model.js';
import { pressOf, rowHtml } from './control.js';

const ASKS = Object.freeze({
  'social.online': (ctx, on) => setQuiet(ctx.account, ctx.character, !on),
  'social.whispers': (ctx, word) => setContact(ctx.account, ctx.character, { whispers: word }),
  'social.invites': (ctx, word) => setContact(ctx.account, ctx.character, { invites: word }),
});

export const privacyHtml = (ctx, v, s) => s.rows.filter((id) => visible(ctx, ROWS[id])).map((id) => rowHtml(ROWS[id], { told: true, press: pressOf(ROWS[id]) })).join('')
  + '<p class="si-said" data-said="privacy" role="status"></p>';

/** Off until the server has said how they stand, and while an ask is out (patchRows has drawn them). */
export function patchPrivacy(page, ctx, v) {
  const waits = ROWS['social.online'].shown(ctx) === null;
  for (const id of Object.keys(ASKS)) {
    const b = page.querySelector('[data-sid="' + id + '"]');
    if (b) prop(b, 'disabled', v.busy === 'privacy' || waits);
  }
  const said = page.querySelector('[data-said="privacy"]');
  if (said) text(said, waits ? t('clan.quiet_wait') : v.said.privacy || '');
}

/** The press, when `r` is one of the three. */
export function actPrivacy(ctx, v, r, value, repaint) {
  if (!Object.hasOwn(ASKS, r.id)) return false;
  if (v.busy) return true;
  v.busy = 'privacy'; v.said.privacy = '';
  ASKS[r.id](ctx, value).then((a) => { v.busy = ''; v.said.privacy = a.ok ? '' : refusalWords(a.error, a.verb); repaint(); });
  return true;
}
