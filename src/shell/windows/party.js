// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/party.js — THE PARTY WINDOW: INVITES AND THE FINDER.
//
// PARTY_SPEC.md §2 (2026-10-19), one way to do each thing:
//   invite      right-click a player (or one of your own characters' strip
//               tabs) -> Invite to party; the first invite makes the party
//   the roster  the Party panel (src/shell/widgets/party-panel.js) in a hunt, with Leave /
//               Kick / Disband; in town, this window's Your party tab (same roster, same Leave)
//   start       the leader's "Enter with party" in the Hunts window, where the
//               ground is chosen
// So this window holds what has no other home, as two tabs:
//   Your party    shown only while THIS character sits in a party, and the tab
//                 it opens on then (./party-roster.js; Tyler live v0.2.53: a party
//                 formed in town had no screen, the board being a hunt widget):
//                 every seat, the next step, Leave party / Disband
//   Invites       invites waiting for THIS character (the server's
//                 `party_invites`): Join / Decline (the toast offers the same
//                 two answers anywhere in the game)
// There is no party finder (GR-69, FB-12): a party forms by an invite, or from
// the account's own heroes (Bring, in the Hunts window).
// Every control is one intent, off from the press until the server answered;
// the window changes only from the re-read envelope. Nothing is predicted.
// ════════════════════════════════════════════════════════════════════════
import { invitesOf, partyMembershipOf, friendRoomOf, huntName } from '../../session/party-sections.js';
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whyLine } from '../widgets/why-line.js';
import { runIntent, refusalText } from '../intent-words.js';
import { nameOf } from '../../session/item-sections.js';
import { rosterHtml, patchRoster, actRoster } from './party-roster.js';
import { uiIron } from '../../render/ui-skin.js';
import { t } from '../../render/player-text.js';
import { holdAsks } from '../armed-ask.js';
import { keylessOn } from '../key-words.js';
import { homeThenJoin, joinHomeOf } from '../../session/party-home.js';
import { joinedWords, andWords } from '../../data/party-words.js';
import { socialDoor, HOST, hostIn } from './social-iron/door.js';

/* THE NEW INTERFACE'S PARTY (?ui=iron, ./party-iron.js) */
const IRON = socialDoor(new URL('./party-iron.js', import.meta.url).href + new URL(import.meta.url).search);

const TABS = Object.freeze([['party', t('social.party')], ['invites', t('social.invites')]]);

const SCRATCH = new WeakMap();

/** The Party window's scratch for one character: the intent in flight, its answer, the open tab. */
function partyScratch(cs) {
  let s = SCRATCH.get(cs);
  if (!s) { s = holdAsks('hunt-party', { pending: false, msg: '', tab: null, tabFor: undefined }, { disbandArmed: false }); SCRATCH.set(cs, s); }
  return s;
}

/** The skeleton (built once per opening). */
export function renderParty(ctx) {
  if (IRON.on(ctx && ctx.doc)) return HOST;
  return '<div class="hw-party">'
    + '<div class="hw-tabs" role="tablist">' + TABS.map(([id, l]) => '<button type="button" role="tab" class="hw-tab" data-hs-act="party-tab" data-tab="' + id + '" aria-selected="false">' + esc(l) + '</button>').join('') + '</div>'
    /* "Only players you invite can join" needs a way to invite (panel 2026-11-01): a name, one intent, its answer in words. */
    + '<div class="hw-add hw-invite-name"><input type="text" class="hh-num hw-invite-in" maxlength="24" placeholder="' + t('social.a_players_name') + '" aria-label="' + t('social.a_players_name') + '">'
    + '<button type="button" class="hh-tool" data-hs-act="invite-name">' + t('social.invite') + '</button></div>'
    + '<section class="hw-pane" data-pane="party">' + rosterHtml() + '</section>'
    + '<section class="hw-pane" data-pane="invites">'
    + '<ul class="hw-ledger hw-invites"></ul>'
    + '<p class="hh-empty hw-invites-none"></p></section>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>';
}

/** One invite in words: "Mira invites you" / "to hunt Millrace Sewer" (or no ground yet). */
function inviteWords(i) {
  /* ...and that its hunt under way is on Bold, where heroes can die (1911-party-hunt-risk.sql) */
  return { who: t('social.party_invite', { from: i.from }), where: (i.hunt ? t(i.risk ? 'social.the_party_is_hunting_in' : 'social.last_hunt', { hunt: huntName(i.hunt) }) : '') + (i.risk === 'bold' ? '. ' + t('hunts.join_bold') : '') };
}

function patchInvites(root, ctx, sc, inv) {
  rows(root.querySelector('.hw-invites'), inv, {
    key: (i) => i.id,
    build: (i) => element(ctx.doc, '<li class="hw-line"><span class="hw-line-name"><b></b><small></small></span>'
      + '<button type="button" class="hw-primary is-on" data-hs-act="accept" data-invite="' + esc(i.id) + '">' + t('social.join') + '</button>'
      + '<button type="button" class="hh-tool" data-hs-act="decline" data-invite="' + esc(i.id) + '">' + t('controls.decline') + '</button></li>'),
    patch: (li, i) => {
      const w = inviteWords(i);
      text(li.querySelector('b'), w.who);
      text(li.querySelector('small'), w.where);
      for (const b of li.querySelectorAll('button')) prop(b, 'disabled', sc.pending);
    },
  });
  const none = root.querySelector('.hw-invites-none');
  cls(none, 'is-on', !inv.length);
  text(none, partyMembershipOf(ctx.character) ? t('social.no_invites')
    : t('social.no_invites_invite_to_party', { x: keylessOn(ctx) ? t('social.hold_a_players_name') : t('social.right_click_a_player') }));
}

/** A FULL PARTY SAYS WHAT AN INVITE WILL DO BEFORE IT GOES OUT (first-hour audit 2026-12-18; 1238-party-join-with.sql): its own newest heroes make
    room at the friend's Join, in town only; with none of its own to step out it is full. '' while a seat is free. `made`: the window's own words for the room made. Display only. Pure. */
export function fullWords(account, cs, made) {
  const room = friendRoomOf(account, cs);
  if (!room.full) return '';
  return !room.steppable ? refusalText({ error: 'party_full' }) : room.hunting ? refusalText({ error: 'party_hunting', verb: 'party_invite' }) : made || t('party.invite_full');
}

/** What a sent invite says: who makes room for the friend, as the right-click Invite says it (menu-providers.js), or that it went. `bare`: only that it
    went, for a hero of your own, and where the seats say who leaves (?ui=iron, party-iron.js: with a long name the foot's line was cut). Pure. */
export function invitedWords(account, cs, who, bare) {
  const room = bare ? [] : friendRoomOf(account, cs).names;
  return room.length ? t(room.length > 1 ? 'party.invite_room' : 'party.invite_room_one', { name: who, room: andWords(room) }) : t('social.invite_sent_to', { r: who });
}

renderParty.patch = function patchParty(body, ctx) {
  const cs = ctx.character;
  const sc = partyScratch(cs);
  const root = body.querySelector('.hw-party'), host = hostIn(body);
  const inv = invitesOf(cs) || [];
  const mine = partyMembershipOf(cs);
  /* A pick lasts while the party it was made in does: joining or leaving one opens the window afresh. */
  const partyKey = mine ? mine.id : '';
  if (sc.tabFor !== partyKey) { if (sc.tabFor !== undefined) sc.tab = null; sc.tabFor = partyKey; }
  /* The window's answer was about the party as it stood ("Invite sent to Bram." after Wren joined Bram, friends' panel 2026-11-01): a seat coming or going retires it. */
  const seatsKey = partyKey + ':' + (mine ? mine.seats.length : 0);
  if (sc.msgSeats !== seatsKey) { if (sc.msgSeats !== undefined && !sc.pending) sc.msg = ''; sc.msgSeats = seatsKey; }
  /* ...and so does an invitation answered or taken back ("Invite sent to Bertold." stood after Bertold declined); one that has just gone out does not */
  const asked = (mine && mine.invited) || [];
  if (sc.wasInvited && !sc.pending && sc.wasInvited.some((n) => !asked.includes(n))) sc.msg = '';
  sc.wasInvited = asked;
  /* The tab the player picked (Your party only while in one); until then Your party while in one, else Invites. */
  const picked = sc.tab === 'party' && !mine && !host ? null : sc.tab;
  if (host) { IRON.patch(host, () => renderParty.patch(body, ctx), (m) => m.patchIron(host, ctx, sc, picked || (inv.length && !mine ? 'invites' : 'party'))); return; }
  const tab = picked || (mine ? 'party' : 'invites');
  for (const b of root.querySelectorAll('.hw-tab')) {
    attr(b, 'aria-selected', String(b.getAttribute('data-tab') === tab));
    if (b.getAttribute('data-tab') === 'party') prop(b, 'hidden', !mine);
    if (b.getAttribute('data-tab') === 'invites') text(b, inv.length ? t('social.invites_2', { inv: inv.length }) : t('social.invites'));
  }
  for (const p of root.querySelectorAll('.hw-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === tab);
  /* On every tab (party panel 11-03: the how-to was a tab away). The Invites tab says the rest in its own empty line. */
  cls(root.querySelector('.hw-invite-name'), 'is-on', true);
  prop(root.querySelector('[data-hs-act="invite-name"]'), 'disabled', sc.pending);
  cls(root, 'is-pending', sc.pending);
  patchRoster(root, ctx, sc, mine);
  patchInvites(root, ctx, sc, inv);
  /* a press's answer comes into view: the guide's ask names its price under a tall tab */
  whyLine(root.querySelector('.hh-intent-msg'), sc.msg || fullWords(ctx.account, cs), !!sc.msg);
};

/** Who an invite went to, as the server spells the hero (its answer's `invited`), else as the account's roster or the box had it (QA pass 15 B:
    "Invite sent to avalyn"). Pure. */
export const inviteeName = (r, typed) => (r && typeof r.invited === 'string' && r.invited ? r.invited : typed);

renderParty.events = Object.freeze(['keydown', 'mouseover', 'mouseout']);

/* one typed name asked in: the window's line says how it went, `done` empties the box */
function inviteTyped(ctx, sc, repaint, name, done) {
  const cs = ctx.character;
  if (name.length < 2) { sc.msg = t('social.enter_a_player_name'); repaint(); return; }
  /* the invitee as the account's own roster spells it when it is one of this account's heroes (the server finds a name in any case) */
  const own = ctx.account && typeof ctx.account.characters === 'function'
    ? ctx.account.characters().map((o) => nameOf(o)).find((n) => typeof n === 'string' && n.toLowerCase() === name.toLowerCase()) : null;
  runIntent(sc, repaint, () => cs.inviteByName(name).then((r) => (r.ok ? r : { ...r, verb: 'party_invite', invitee: own || name })), t('social.inviting'), (r) => { done(); return invitedWords(ctx.account, cs, inviteeName(r, own || name), !!own || uiIron(ctx.doc)); });
}

renderParty.act = function actParty(ctx, body, action, ev, el) {
  const cs = ctx.character;
  const sc = partyScratch(cs);
  const repaint = () => renderParty.patch(body, ctx);
  const host = hostIn(body);
  if (host && IRON.body && IRON.body.actIron(ctx, host, sc, action, ev, el, repaint, (name, done) => inviteTyped(ctx, sc, repaint, name, done))) return true;
  if (ev.type !== 'click') return false;
  if (action === 'party-tab') { sc.tab = el.getAttribute('data-tab'); sc.msg = ''; repaint(); return true; }
  if (action === 'invite-name') {
    const box = body.querySelector('.hw-invite-in');
    inviteTyped(ctx, sc, repaint, box.value.trim(), () => { box.value = ''; });
    return true;
  }
  if (action === 'accept' || action === 'decline') {
    const yes = action === 'accept';
    /* Join brings this account's share of the four in one press (1238-party-join-with.sql, party-intents.js joinWith); Decline is the hero's own no */
    const id = el.getAttribute('data-invite');
    /* ...from a hunt too: ONE intent, the heroes that come home for it leave and the server joins once they are home, page open or closed
       (party-home.js homeThenJoin); the press says so while they walk, and still says so if the page stops reading before they are home */
    const send = yes ? () => homeThenJoin(ctx.account, cs, id) : () => cs.answerInvite(id, false);
    const pending = !yes ? t('social.declining') : joinHomeOf(ctx.account, cs).length ? t('party.join_coming_home') : t('social.joining');
    runIntent(sc, repaint, () => send().then((r) => (r.ok ? r : { ...r, verb: 'party_join' })), pending,
      (r) => (!yes ? t('social.invite_declined') : r.pending ? t('party.join_coming_home') : joinedWords(r)));
    return true;
  }
  return actRoster(ctx, action, repaint, sc, el);
};
