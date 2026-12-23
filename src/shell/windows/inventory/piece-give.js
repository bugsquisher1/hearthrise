// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/piece-give.js — GIVE A RARE TO A FRIEND WHO WAS IN THE HUNT (1267-piece-give.sql; critic audit 2026-12-13).
// Off the town's boot path: ./slot-doors.js loads it on the first slot line that shows a piece the server says may be given; the row's
// place for its presses is slot-doors.js giveHtml.
//
// A free Rare's fit row (doll.js pieceFitHtml) carries one "Give to <name>" press for each hero the server's `pieces` section names under
// the piece's `give` (a hero of another account that sat in the hunt the Rare dropped in, until the drop + 48 h) whose account is on the
// friend list the server last sent (src/social/friends.js, hr_social_state; none until it has been read). Friendship is not on the
// envelope (rule 11: the friend verbs answer their own result), so the press reads it here; the verb re-reads it (not_friend). The first
// press asks "Give to <name>?", the second sends ONE hr_piece_give; the piece leaves this screen only with the answer's envelope. Off, the
// press saying why, once the day's gives are spent. Who may have it is the server's word, and the server re-proves every rule on the press.
//   friendsOf(account)                 (user) => is that account on the friend list the server sent; false while it is unread
//   giveKey(p, to)                     the ask's key: one piece to one hero
//   giveWords(to, asking, left)        { text, off } of one press: its words, and why it is off (null: on). Pure.
//   patchGive(li, p, sc, left, doc, isFriend)   the row's presses, one a hero the section names of a friend's account
//   actGive(st, el, repaint, send)     a press: the first asks, the second gives
// Display and one intent only: nothing here decides who may receive a piece or counts the day's gives.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { freePiecesOf, piecesOf } from '../../../session/piece-sections.js';
import { givePiece } from '../../../session/piece-intents.js';
import { tw } from './iron-words.js';

/** Is `user` on the account's friend list as the server last sent it? false until that list has been read (fail safe: no press). */
export function friendsOf(account) {
  const f = account && account.social ? account.social.friends : null;
  return (user) => !!f && f.read === true && typeof f.isFriend === 'function' && f.isFriend(user) === true;
}

/* the heroes the piece may go to that this account may press for: the server's seats of a friend's account */
const targetsOf = (p, isFriend) => (p && p.give ? p.give.to.filter((x) => isFriend(x.user)) : []);

/** The ask's key, one piece to one hero. */
export const giveKey = (p, to) => (p && to ? p.id + '>' + to.user + ':' + to.slot : '');

/** One press's words: "Give to Wenna", "Give to Wenna?" once asked, or why it is off (the day's gives spent). Pure. */
export function giveWords(to, asking, left) {
  const name = to && to.name ? to.name : '';
  if (!(left > 0)) return { text: t('bag.piece_gives_spent'), off: t('bag.piece_gives_spent') };
  return { text: t(asking ? 'bag.piece_give_ask' : 'bag.piece_give_to', { name }), off: null };
}

/** The row's presses: one a hero the piece's `give` names whose account is a friend's, none when it names nobody. */
export function patchGive(li, p, sc, left, doc, isFriend) {
  rows(li.querySelector('.hw-fit-give'), targetsOf(p, isFriend), {
    key: (x) => x.user + ':' + x.slot,
    build: (x) => element(doc, '<button type="button" class="hh-tool" data-hs-act="give-piece" data-piece="' + esc(p.id) + '" data-to="'
      + esc(x.user + ':' + x.slot) + '"></button>'),
    patch: (b, x) => {
      const asking = sc.givePiece === giveKey(p, x);
      const w = giveWords(x, asking, left);
      text(b, w.text);
      cls(b, 'is-primary', asking && !w.off);
      prop(b, 'disabled', sc.pending || !!w.off);
      attr(b, 'data-off-why', w.off);
    },
  });
}

/** A Give press: the first asks, the second sends ONE hr_piece_give to that hero (only one the section still names, of a friend's account). */
export function actGive(st, el, repaint, send) {
  const sc = st.sc;
  const p = freePiecesOf(st.cs).find((x) => x.id === el.getAttribute('data-piece')) || null;
  const to = targetsOf(p, friendsOf(st.account)).find((x) => x.user + ':' + x.slot === el.getAttribute('data-to')) || null;
  const sec = piecesOf(st.cs);
  if (sc.pending || !to || !sec || !(sec.giveLeft > 0)) return true;
  const key = giveKey(p, to);
  sc.sellPiece = null; sc.breakPiece = null;
  if (sc.givePiece !== key) { sc.givePiece = key; repaint(); return true; }
  sc.givePiece = null;
  send(() => givePiece(st.account, st.cs, p, to), t('bag.giving'), () => tw('bag.piece_given_to', { name: to.name }), 'slot');
  return true;
}
