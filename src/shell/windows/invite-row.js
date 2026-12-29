// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/invite-row.js — A PARTY INVITE OVER THE FIRST SCREEN (reviewed 2026-12-29: two friends signed up together; the invite's line stood behind
// Recruit Heroes, and without a voice call it would never have been found).
//
// The alert line's own words and answers (../widgets/alerts.js), inside the window that hides it.
//   inviteHtml()                      the row, built once
//   patchInvite(root, ctx)            the first invite waiting for the hero on screen, or nothing
//   actInvite(ctx, action, ev, win)   Join or Decline; true when it was this row's. A Join shuts window `win`: the leader picks the hunt from there
// ════════════════════════════════════════════════════════════════════════
import { text, prop, attr } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { ALERT_INDEX } from '../../data/alerts.js';
import { joinedWords } from '../../data/party-words.js';
import { homeThenJoin } from '../../session/party-home.js';
import { nameOf } from '../../session/item-sections.js';
import { invitesOf } from '../../session/party-sections.js';
import { refusalText } from '../intent-words.js';

const KIND = ALERT_INDEX.invite, sc = { id: '', pending: false, msg: '' };

export const inviteHtml = () => '<div class="hw-invite" role="status" hidden><p></p><button type="button" class="hh-tool is-primary" data-hs-act="invite-join">' + esc(KIND.button) + '</button>'
  + '<button type="button" class="hh-tool" data-hs-act="invite-no">' + esc(KIND.decline) + '</button></div>';

export function patchInvite(root, ctx) {
  const el = root.querySelector('.hw-invite'), i = (invitesOf(ctx.character) || [])[0];
  if (!el) return;
  prop(el, 'hidden', !i);
  if (!i) return;
  if (sc.id !== i.id) Object.assign(sc, { id: i.id, pending: false, msg: '' });
  attr(el, 'data-invite', i.id);
  text(el.querySelector('p'), sc.msg || t('shell.invites_to_their_party', { from: i.from, name: nameOf(ctx.character) || t('away.your_hero') }));
  for (const b of el.querySelectorAll('button')) prop(b, 'disabled', sc.pending);
}

export function actInvite(ctx, action, ev, win) {
  if (action !== 'invite-join' && action !== 'invite-no') return false;
  const cs = ctx.character, id = sc.id, join = action === 'invite-join';
  if (ev.type !== 'click' || !id || sc.pending) return true;
  sc.pending = true;
  ctx.refresh(win);
  (join ? homeThenJoin(ctx.account, cs, id) : cs.answerInvite(id, false)).catch(() => ({ ok: false, error: 'network' })).then((r) => {
    if (sc.id === id) Object.assign(sc, { pending: false, msg: r.ok ? '' : refusalText({ ...r, verb: 'party_join' }, cs) });
    if (r.ok && join) {
      ctx.alerts.say(cs, { id: 'joinsaid:' + id, kind: 'party', session: null, transient: true, text: r.pending ? t('party.join_coming_home') : joinedWords(r) });
      ctx.wm.close(win);
    } else ctx.refresh(win);
  });
  return true;
}
