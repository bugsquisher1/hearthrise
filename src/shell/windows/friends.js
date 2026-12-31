// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/friends.js — FRIENDS: WHO IS ON, WHAT THEY ARE DOING, AND ASKS.
//
// Reads the account's FriendStore (ctx.account.social.friends), which holds
// only what hr_social_state answered: names, online, and "Hunting in <ground>"
// or "In town" — told only to accepted friends. Rows carry data-hs-player, so
// a right-click (or a long press) opens the same player menu as anywhere; the
// row's own Message and Invite to party buttons run that menu's entries
// (src/shell/menu-providers.js), never a copy of their logic.
//   Add a friend   by claimed name (the server resolves it; a block refuses it)
//   Friend requests  Accept / Decline
//   Sent requests    Cancel (the request you sent)
//   Blocked        the block list with Unblock (./block-list.js; Settings'
//                  `social.blocked` row opens this window)
//   Your friend link   the account's server-made link (GR-72) and Copy link: a new player who
//                  signs up through it starts with you as a friend (src/social/friend-link.js)
//   Quiet presence one switch for the account, read back from the server's `presence` section (MM-20)
// Every button is ONE rpc and stays off until the server answered.
// ════════════════════════════════════════════════════════════════════════
import { refusalWords } from '../intent-words.js';
import { trainingPhrase } from '../../session/training-sections.js';
import { huntName, inviteOver, partyMembershipOf } from '../../session/party-sections.js';
import { skillName } from '../widgets/bits.js';
import { lowerFirst } from '../../render/format.js';
import { menuProvidersOf } from '../menu-providers.js';
import { entriesFor, markPlayer, playerTargetOf } from '../context-menu.js';
import { blocksHtml, patchBlocks, actBlocks } from './block-list.js';
import { rows, text, cls, prop, element } from '../../render/paint.js';
import { copyText, escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/clan.js';
import { socialDoor, HOST, hostIn } from './social-iron/door.js';
import { linkOf, linkUrl, setQuiet } from '../../social/friend-link.js';
import { atOf } from '../../social/friends.js';

/* THE NEW INTERFACE'S FRIENDS (?ui=iron, ./friends-iron.js) */
const IRON = socialDoor(new URL('./friends-iron.js', import.meta.url).href + new URL(import.meta.url).search);

const upperFirst = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const STATE = new WeakMap();
const stateOf = (body) => { let s = STATE.get(body); if (!s) { s = { pending: false, msg: '', asked: false, link: null, linkAsked: false, linkFailed: false, copied: false }; STATE.set(body, s); } return s; };

/** What a friend is doing, in words. Pure. A hero that hunts or works with its player away says what it does, never "Offline"
    (WORKING-HEROES, Tyler 2026-12-20: "these characters are mining why are they showing offline?"). */
export function doingWords(f) {
  const d = f.doing;
  const yard = d && d.kind === 'hunting' ? trainingPhrase(d.hunt) : null;   // a hero at the Training Yard trains (Tyler 2026-12-24)
  const at = yard ? lowerFirst(yard.doing) + ' ' + yard.at : d && d.kind === 'hunting' ? t('social.hunting_in', { hunt: huntName(d.hunt) })
    : d && d.kind === 'working' && d.trade ? lowerFirst(skillName(d.trade)) : '';
  const busy = at && d.by ? t('social.doing_by', { doing: at, name: d.by }) : at;   // another of the account's heroes is at it (1586-friend-main-hero.sql)
  if (!f.online && busy) return upperFirst(busy);
  const where = busy || (d ? t('social.in_town') : '');
  return (f.online ? t('social.online') : t('social.offline')) + (where ? ', ' + where : '');
}

export function renderFriends(ctx) {
  if (IRON.on(ctx && ctx.doc)) return HOST;
  return '<div class="hf-friends">'
    + '<div class="hf-add"><input type="text" class="hf-name" data-hs-act="ask-name" maxlength="20" autocomplete="off" aria-label="' + t('social.a_players_name') + '" placeholder="' + t('social.a_players_name') + '">'
    + '<button type="button" class="hh-tool" data-hs-act="ask">' + t('social.add_friend') + '</button></div>'
    + '<p class="hf-msg" role="status" aria-live="polite"></p>'
    + '<h3 class="hs-sub hf-head is-in">' + t('social.friend_requests') + '</h3><ul class="hf-list is-in"></ul>'
    + '<h3 class="hs-sub">' + t('social.friends') + '</h3><ul class="hf-list is-friends"></ul><p class="hh-empty hf-none">' + t('social.no_friends_yet') + ' <span class="hw-desk-word">' + t('social.right_click') + '</span><span class="hw-phone-word">' + t('social.hold') + '</span> ' + t('social.a_name_in_chat_to_add_one') + '</p>'
    + '<h3 class="hs-sub hf-head is-out">' + t('social.sent_requests') + '</h3><ul class="hf-list is-out"></ul>' + blocksHtml()
    + '<h3 class="hs-sub">' + esc(t('clan.link_head')) + '</h3><p class="hf-explain">' + esc(t('clan.link_explain')) + '</p>'
    + '<div class="hf-add"><input type="text" class="hf-link" readonly aria-label="' + esc(t('clan.link_head')) + '">'
    + '<button type="button" class="hh-tool" data-hs-act="copy-link"></button></div>'
    + '<label class="hf-quiet"><input type="checkbox" data-hs-act="quiet"> ' + esc(t('clan.quiet_label')) + '</label><p class="hf-explain hf-quiet-why">' + esc(t('clan.quiet_hint')) + '</p></div>';
}

/* A row names ONE hero (the server's person: the account's first hero and its slot, 1586-friend-main-hero.sql). The name, the menu's
   target and its slot are patched on every paint, so a rename or a switch of heroes shows at the next read. */
const target = (p) => ({ kind: 'player', id: p.id, named: !p.id, name: p.name, slot: Number.isInteger(p.slot) ? p.slot : null });
function patchPerson(el, p) {
  markPlayer(el, target(p));
  text(el.querySelector('.hf-who'), p.name);
}

renderFriends.patch = function patchFriends(body, ctx) {
  const st = stateOf(body);
  const social = ctx.account && ctx.account.social, host = hostIn(body);
  if (social && !st.asked) { st.asked = true; social.reread(); }
  /* Blocked players in Settings opens this window on its block list (window-manager.js openTab) */
  const want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('friends') : null;
  if (want) { st.tab = want; st.pick = null; }
  /* "Request sent" stays while a sent request waits: a yes takes it down */
  const sent = social ? social.friends.outgoing().length : 0;
  if (sent < st.sent && st.msg === ASK_WORDS.requested) st.msg = '';
  st.sent = sent;
  if (inviteOver(st, partyMembershipOf(ctx.character))) st.msg = '';   // "... will leave when Wren joins" stood after Wren had joined
  if (host) {
    if (social) { askLink(body, ctx, st); IRON.patch(host, () => renderFriends.patch(body, ctx), (m) => m.patchIron(host, ctx, st)); }
    else text(host, t('social.friends_unavailable'));
    return;
  }
  if (!social) { text(body.querySelector('.hf-msg'), t('social.friends_unavailable')); return; }
  const f = social.friends;
  rows(body.querySelector('.hf-list.is-friends'), f.friends(), {
    key: (p) => p.id,
    build: () => element(ctx.doc, '<li class="hf-row"><span class="hf-dot"></span><b class="hf-who"></b><small class="hf-doing"></small>'
      + '<span class="hf-acts"><button type="button" class="hh-tool" data-hs-act="run" data-entry="message">' + t('social.message') + '</button>'
      + '<button type="button" class="hh-tool" data-hs-act="run" data-entry="party-invite">' + t('social.invite_to_party') + '</button></span></li>'),
    patch: (el, p) => {
      patchPerson(el, p);
      text(el.querySelector('.hf-doing'), doingWords(p));
      cls(el, 'is-online', p.online);
      const list = entriesFor(target(p), menuProvidersOf(ctx));
      for (const b of el.querySelectorAll('[data-entry]')) {
        const e = list.find((x) => x.id === b.getAttribute('data-entry'));
        /* The menu's own entry, its words and state ("Party full" off); hidden where the menu hides it. */
        prop(b, 'hidden', !e);
        prop(b, 'disabled', st.pending || !e || !!e.off);
        if (e) text(b, e.label);
      }
    },
  });
  rows(body.querySelector('.hf-list.is-in'), f.incoming(), {
    key: (p) => p.id,
    build: (p) => element(ctx.doc, '<li class="hf-row"><b class="hf-who"></b><span class="hf-acts">'
      + '<button type="button" class="hh-tool" data-hs-act="accept" data-id="' + esc(p.id) + '">' + t('controls.accept') + '</button>'
      + '<button type="button" class="hh-tool" data-hs-act="decline" data-id="' + esc(p.id) + '">' + t('controls.decline') + '</button></span></li>'),
    patch: (el, p) => { patchPerson(el, p); for (const b of el.querySelectorAll('button')) prop(b, 'disabled', st.pending); },
  });
  rows(body.querySelector('.hf-list.is-out'), f.outgoing(), {
    key: atOf,
    build: (p) => element(ctx.doc, '<li class="hf-row"><b class="hf-who"></b><small class="hf-doing">' + t('social.waiting_for_an_answer') + '</small>'
      + '<span class="hf-acts"><button type="button" class="hh-tool" data-hs-act="withdraw" data-id="' + esc(atOf(p)) + '">' + t('controls.cancel') + '</button></span></li>'),
    patch: (el, p) => { patchPerson(el, p); for (const b of el.querySelectorAll('button')) prop(b, 'disabled', st.pending); },
  });
  if (want === 'blocked') body.querySelector('.hs-blocks').previousElementSibling.previousElementSibling.scrollIntoView({ block: 'start' });
  cls(body.querySelector('.hf-head.is-in'), 'is-on', f.incoming().length > 0);
  cls(body.querySelector('.hf-head.is-out'), 'is-on', f.outgoing().length > 0);
  cls(body.querySelector('.hf-none'), 'is-on', f.read && !f.friends().length);
  prop(body.querySelector('[data-hs-act="ask"]'), 'disabled', st.pending);
  text(body.querySelector('.hf-msg'), st.msg || (f.read ? '' : t('social.loading_friends')));
  patchBlocks(body, ctx);
  patchLink(body, ctx, st);
};

/* The friend link (the server's code, asked once when the window opens) and quiet presence (the server's `presence` section). */
function askLink(body, ctx, st) {
  if (!st.linkAsked && ctx.account) {
    st.linkAsked = true;
    const view = ctx.doc && ctx.doc.defaultView;
    linkOf(ctx.account).then((r) => {
      if (r.ok && view) st.link = linkUrl(view.location.origin + view.location.pathname, r.code);
      else st.linkFailed = true;   // refused or no answer: the field says so, never an empty box with a dead press
      renderFriends.patch(body, ctx);
    });
  }
}
function patchLink(body, ctx, st) {
  askLink(body, ctx, st);
  /* Copy link is off until the server's code is in: the empty field says why (waiting, or none this time) */
  const field = body.querySelector('.hf-link');
  if (field.value !== (st.link || '')) field.value = st.link || '';
  prop(field, 'placeholder', st.link ? '' : t(st.linkFailed ? 'clan.link_none' : 'clan.link_wait'));
  const copy = body.querySelector('[data-hs-act="copy-link"]');
  text(copy, t(st.copied ? 'clan.link_copied' : 'clan.link_copy'));
  prop(copy, 'disabled', !st.link);
  /* the switch reads the server's `presence` section: until one has come, the line under it says the window waits for it */
  const p = ctx.character && typeof ctx.character.read === 'function' ? ctx.character.read('presence') : null;
  const box = body.querySelector('[data-hs-act="quiet"]');
  prop(box, 'checked', !!(p && p.quiet === true));
  text(body.querySelector('.hf-quiet-why'), p ? t('clan.quiet_hint') : t('clan.quiet_wait'));
  prop(box, 'disabled', st.pending || !p);
};

renderFriends.events = Object.freeze(['keydown', 'change', 'mouseover', 'mouseout']);

/* What the server's answer to an ask means, in words: a request back to someone who asked first ACCEPTS it
   (hr_friend_request answers state 'friends'), so it never reads as "Asked". */
const ASK_WORDS = Object.freeze({ requested: t('social.request_sent'), friends: t('social.friend_added') });

async function settle(ctx, body, st, p, done) {
  st.pending = true;
  st.msg = '';
  renderFriends.patch(body, ctx);
  const r = await p;
  st.pending = false;
  st.msg = answerWords(r, done);
  renderFriends.patch(body, ctx);
}

/** The line under an answer: the refusal, or a menu entry's own words ("Invite sent to Mira.": a press that worked said nothing,
    panel 2026-11-01), else the window's. Pure; exported for tests/party-ui.mjs. */
export function answerWords(r, done) {
  return r && r.ok === false ? refusalWords(r.error) : r && typeof r.say === 'string' ? r.say : r && typeof r.done === 'string' ? r.done
    : typeof done === 'function' ? done(r) || '' : done || '';
}

renderFriends.act = function actFriends(ctx, body, action, ev, el) {
  const st = stateOf(body);
  const social = ctx.account && ctx.account.social;
  const host = hostIn(body);
  if (host) return !!(social && IRON.body) && IRON.body.actIron(ctx, host, st, action, ev, el, () => renderFriends.patch(body, ctx), (p, done) => settle(ctx, body, st, p, done), ASK_WORDS);
  if (!social || st.pending) return false;
  /* Unblock: ONE hr_block_set; its refusal reads on this window's line. */
  if (action === 'unblock' && ev.type === 'click') { settle(ctx, body, st, actBlocks(ctx, body, el), ''); return true; }
  if (action === 'quiet' && ev.type === 'click') {
    const on = !!el.checked;
    settle(ctx, body, st, setQuiet(ctx.account, ctx.character, on), '');   // the answer is the hero's envelope (rule 11): no second read
    return true;
  }
  if (action === 'copy-link' && ev.type === 'click') {
    if (st.link) copyText(ctx.doc.defaultView, body.querySelector('.hf-link'), st.link).then((how) => { st.copied = how === 'copied'; st.msg = st.copied ? '' : t('clan.link_select'); renderFriends.patch(body, ctx); });
    return true;
  }
  const ask = () => {
    const field = body.querySelector('.hf-name');
    const name = field.value.trim();
    if (!name) { st.msg = t('social.enter_a_name'); renderFriends.patch(body, ctx); return; }
    settle(ctx, body, st, social.friends.request(name).then((r) => { if (r.ok) field.value = ''; return r; }),
      (r) => ASK_WORDS[r && r.state] || ASK_WORDS.requested);
  };
  if (action === 'ask-name') { if (ev.type === 'keydown' && ev.key === 'Enter') { ask(); return true; } return false; }
  if (ev.type !== 'click') return false;
  const id = el.getAttribute('data-id');
  if (action === 'ask') ask();
  else if (action === 'accept') settle(ctx, body, st, social.friends.answer(id, true), t('social.friend_added'));
  else if (action === 'decline') settle(ctx, body, st, social.friends.answer(id, false), '');
  else if (action === 'withdraw') settle(ctx, body, st, social.friends.remove(id), '');
  else if (action === 'run') {
    /* The row's own hero (its patched name and slot), exactly the target its right-click menu gets. */
    const who = playerTargetOf(el);
    const e = who && entriesFor(who, menuProvidersOf(ctx)).find((x) => x.id === el.getAttribute('data-entry'));
    if (e) settle(ctx, body, st, Promise.resolve(e.run(who, { open: (w) => ctx.show(w) })), '');
  } else return false;
  return true;
};
