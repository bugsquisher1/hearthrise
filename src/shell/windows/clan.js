// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/clan.js — THE CLAN (loaded on its first open: ./clan-door.js): FIND ONE, FOUND ONE, OR SEE YOURS (lane/c-social, FB-12; chapter 06 section 2.4, MM-8 first build:
// the roster, the clan chat tab and the browser; supabase/migrations/1041-social-clans.sql).
//
// One window, two faces, chosen by the server's roster answer (src/session/clan-intents.js):
//   NO CLAN   what a clan is (S-18 c: a small server's empty list still says what the room is for), the invites waiting, the clan list
//             with a search (members first), and Found a clan at the server's price
//   A CLAN    its tag, name and count, the members (rank, Level, online and what they do, as the server tells), the leader's and the
//             officers' tools (who asks to join, invite by name, withdraw, remove, ranks, open or invite only) and Leave, which asks once more
// THE CLAN BASICS (1572-clan-basics.sql): an invite-only clan's row asks to join, and says where that request stands; once a leader has been away long
// enough for an officer to claim, every member reads how long, and whoever the server lets claim has the button.
// Every name carries data-hs-player, so a right-click (a long press) opens the same player menu as anywhere. Every button is ONE ask and
// stays off until the server answered; after a change the roster is read again, so every number on screen is the server's.
// ════════════════════════════════════════════════════════════════════════
import { readRoster, browse, found, foundFault, foundCheck, join, decline, leave, invite, kick, revoke, rank, setPolicy, askJoin, withdrawAsk, answerAsk, claim } from '../../session/clan-intents.js';
import { refusalWords, paysFirst, payWord, purseShort } from '../intent-words.js';
import { markPlayer } from '../context-menu.js';
import { rows, text, cls, prop, attr, style, element } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/clan.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { trainingPhrase } from '../../session/training-sections.js';
import { skillName } from '../widgets/bits.js';
import { CLAN_RULES } from '../../data/clans.js';
import { CHAT_LIMITS } from '../../data/chat-channels.js';
import { holdAsks, asksFirst, askStands } from '../armed-ask.js';
import { actBoss, hasBoss, patchBoss } from './clan-boss-pane.js';
import { socialDoor, HOST, hostIn } from './social-iron/door.js';

/* THE NEW INTERFACE'S CLAN (?ui=iron, ./clan-iron.js) */
const IRON = socialDoor(new URL('./clan-iron.js', import.meta.url).href + new URL(import.meta.url).search);

const STATE = new WeakMap();
const stateOf = (body) => {
  let s = STATE.get(body);
  if (!s) { s = holdAsks('clan', { roster: null, list: null, query: '', pending: false, msg: '', read: false, leaving: false, loading: false, readAt: null, words: 0 }, { leaving: false }); STATE.set(body, s); }
  return s;
};

const RANK_WORDS = Object.freeze({ leader: 'clan.rank_leader', officer: 'clan.rank_officer', member: 'clan.rank_member' });
/* THE ASKS' KEYS: a hand-over names its member, a founding the name and tag it was checked with (another name is checked and asked again) */
const handKey = (id) => 'hand:' + id;
/* ...and a Remove or a rank names its member and, a rank, the rank it gives */
const actKey = (action, id, to) => action + ':' + id + (action === 'rank' ? ':' + to : '');
const foundKey = (name, tag) => 'found:' + String(name).replace(/\s+/g, ' ').trim().toLowerCase() + '|' + String(tag).trim().toUpperCase();
const tagged = (c) => (c.tag ? '[' + c.tag + '] ' : '') + c.name;

/** A press that asks first: Confirm while its ask stands, at the width its own word had. Narrower, the row's presses slid under the pointer and the
    second click of Make Officer landed on Make Leader. */
function sureWord(b, armed, word) {
  if (armed && !b.style.minWidth && b.offsetWidth) style(b, 'min-width', b.offsetWidth + 'px');
  else if (!armed) style(b, 'min-width', null);
  text(b, armed ? t('controls.sure') : word);
}

/** What a member is doing, in words, from the server's answer. Pure. */
export function memberLine(m) {
  const parts = [m.level ? t('clan.level', { level: m.level }) : '', t(RANK_WORDS[m.role])];
  const d = m.doing;
  const yard = d && d.kind === 'hunting' ? trainingPhrase(d.hunt) : null;   // a hero at the Training Yard trains (Tyler 2026-12-24)
  const at = yard ? yard.doing + ' ' + yard.at : d && d.kind === 'hunting' && d.hunt && HUNT_INDEX[d.hunt] ? t('clan.hunting', { ground: HUNT_INDEX[d.hunt].name })
    : d && d.kind === 'working' && d.trade ? skillName(d.trade) : '';
  const busy = at && d.by ? t('social.doing_by', { doing: at, name: d.by }) : at;   // another of the account's heroes is at it (1586-friend-main-hero.sql)
  const where = busy || (d ? t('clan.in_town') : '');
  /* WORKING-HEROES (1425-working-heroes.sql): a member whose hero hunts or works with its player away says what it does, never "Offline" */
  parts.push(m.online ? t('clan.online') + (where ? ', ' + where.charAt(0).toLowerCase() + where.slice(1) : '') : busy || t('clan.offline'));
  return parts.filter(Boolean).join(' · ');
}

export function renderClan(ctx) {
  if (IRON.on(ctx && ctx.doc)) return HOST;
  return '<div class="hcl">'
    + '<section class="hcl-none">'
    + '<h3 class="hs-sub">' + esc(t('clan.none_title')) + '</h3><p class="hcl-explain">' + esc(t('clan.none_explain')) + '</p>'
    + '<h3 class="hs-sub hcl-inv-head">' + esc(t('clan.invites_head')) + '</h3><ul class="hcl-list is-invites"></ul>'
    + '<h3 class="hs-sub hcl-ask-head">' + esc(t('clan.asked_head')) + '</h3><ul class="hcl-list is-asked"></ul>'
    + '<div class="hcl-line"><input type="text" class="hcl-field hcl-q" data-hs-act="q" maxlength="24" autocomplete="off" aria-label="' + esc(t('clan.search_label'))
    + '" placeholder="' + esc(t('clan.search_hint')) + '"><button type="button" class="hh-tool" data-hs-act="search">' + esc(t('clan.search_go')) + '</button></div>'
    + '<h3 class="hs-sub">' + esc(t('clan.list_head')) + '</h3><ul class="hcl-list is-clans"></ul><p class="hh-empty hcl-empty"></p>'
    + '<h3 class="hs-sub">' + esc(t('clan.found_head')) + '</h3>'
    + '<div class="hcl-found"><input type="text" class="hcl-field hcl-fname" maxlength="' + CLAN_RULES.nameMax + '" autocomplete="off" aria-label="' + esc(t('clan.found_name'))
    + '" placeholder="' + esc(t('clan.found_name')) + '"><input type="text" class="hcl-field hcl-ftag" maxlength="' + CLAN_RULES.tagMax + '" autocomplete="off" aria-label="'
    + esc(t('clan.found_tag')) + '" placeholder="' + esc(t('clan.found_tag_hint')) + '">'
    + '<label class="hcl-check"><input type="checkbox" class="hcl-fopen" checked> ' + esc(t('clan.found_open')) + '</label>'
    + '<button type="button" class="hh-tool is-primary" data-hs-act="found"></button></div>'
    + '</section>'
    + '<section class="hcl-mine">'
    + '<h3 class="hcl-title"><span class="hcl-tag"></span><b class="hcl-name"></b></h3><p class="hcl-count"></p>'
    + '<div class="hcl-lead"><h3 class="hs-sub">' + esc(t('clan.absent_head')) + '</h3><dl class="hcl-facts"><dt class="hcl-away-l">' + esc(t('clan.absent_for'))
    + '</dt><dd class="hcl-away"></dd><dt class="hcl-wait-l"></dt><dd class="hcl-wait"></dd></dl>'
    + '<button type="button" class="hh-tool is-primary" data-hs-act="claim"></button></div>'
    + '<div class="hcl-boss"></div><h3 class="hs-sub">' + esc(t('clan.roster_head')) + '</h3><ul class="hcl-list is-roster"></ul><p class="hh-empty hcl-alone">' + esc(t('clan.only_you')) + '</p>'
    + '<div class="hcl-admin"><h3 class="hs-sub hcl-req-head">' + esc(t('clan.requests_head')) + '</h3><ul class="hcl-list is-requests"></ul><h3 class="hs-sub">' + esc(t('clan.invite_head')) + '</h3>'
    + '<div class="hcl-line"><input type="text" class="hcl-field hcl-who" data-hs-act="who" maxlength="40" autocomplete="off" aria-label="' + esc(t('clan.invite_hint'))
    + '" placeholder="' + esc(t('clan.invite_hint')) + '"><button type="button" class="hh-tool" data-hs-act="invite">' + esc(t('clan.invite_go')) + '</button></div>'
    + '<h3 class="hs-sub hcl-out-head">' + esc(t('clan.invited_head')) + '</h3><ul class="hcl-list is-invited"></ul>'
    + '<button type="button" class="hh-tool" data-hs-act="policy"></button></div>'
    + '<button type="button" class="hh-tool hcl-leave" data-hs-act="leave"></button>'
    + '</section><p class="hh-intent-msg hcl-msg" role="status" aria-live="polite"></p></div>';
}

/* THE OPEN WINDOW FOLLOWS THE CLAN (QA pass 16 A: a removed member's open window kept 2 members and Leave clan, the leader's kept "Invited · Withdraw"
   after the accept until reopened). The roster is read again on each clan word the server pushes this account (1127-clan-nudge.sql: an invite, a
   removal; SocialSession.clanWords) and every CHAT_LIMITS.clanRosterMs while open, since a join, a leave, a rank and who is online push it nothing. */
const wordsOf = (account) => (account && account.social && Number.isInteger(account.social.clanWords) ? account.social.clanWords : 0);
const nowOf = (ctx) => (typeof ctx.now === 'function' ? ctx.now() : null);
/** Is a fresh read of the roster due (`words`: the clan words heard, `now`: the display clock)? Not while a read or a press is in flight. Pure. */
export function rosterDue(st, words, now) {
  if (!st.read) return true;
  if (st.loading || st.pending) return false;
  return words !== st.words || (now !== null && st.readAt !== null && now - st.readAt >= CHAT_LIMITS.clanRosterMs);
}

/* `timed`: a read the clock asked keeps the clan list it has (a first read, a press's or a word's asks the list again) */
async function load(ctx, body, st, timed = false, own = false) {
  st.loading = true; st.readAt = nowOf(ctx); st.words = wordsOf(ctx.account);
  let r;
  try { r = await readRoster(ctx.account); } finally { st.loading = false; }
  /* the window's own read found this account in another clan, or in none: the last press's words were about the old one */
  if (own && r.ok && st.roster && (r.clan && r.clan.id) !== (st.roster.clan && st.roster.clan.id)) st.msg = '';
  /* the hero's Clan Boss section reads the clan and the rank, and a clan's verbs name the account, not a hero: read it again when either moved */
  const moved = r.ok && !!st.roster && ((r.clan && r.clan.id) !== (st.roster.clan && st.roster.clan.id) || r.role !== st.roster.role);
  if (moved && ctx.character.read('clan_boss')) ctx.character.load().catch(() => false);
  st.roster = r.ok ? r : st.roster;
  if (!r.ok) st.msg = refusalWords(r.error, 'clan');
  if (r.ok && !r.clan && (!timed || st.list === null)) {
    const b = await browse(ctx.account, st.query);
    st.list = b.ok ? b.clans : st.list;
  }
  renderClan.patch(body, ctx);
}

renderClan.patch = function patchClan(body, ctx) {
  const st = stateOf(body);
  if (!ctx.account) return;
  const words = wordsOf(ctx.account), now = nowOf(ctx);
  if (rosterDue(st, words, now)) { const timed = st.read && words === st.words; st.read = true; load(ctx, body, st, timed, true); }
  const host = hostIn(body);
  if (host) { IRON.patch(host, () => renderClan.patch(body, ctx), (iron) => iron.patchIron(host, ctx, st)); return; }
  const r = st.roster;
  const mine = !!(r && r.clan);
  cls(body.querySelector('.hcl-none'), 'is-on', !!r && !mine);
  cls(body.querySelector('.hcl-mine'), 'is-on', mine);
  text(body.querySelector('.hcl-msg'), st.msg || (r ? '' : t('clan.loading')));
  if (!r) return;
  if (!mine) patchNone(body, ctx, st, r); else patchMine(body, ctx, st, r);
};

function patchNone(body, ctx, st, r) {
  /* an invite: Join, or Decline (1129-clan-review-d.sql; Security part D, D-3: an invite could not be said no to, here or on its alert) */
  rows(body.querySelector('.hcl-list.is-invites'), r.invites, {
    key: (c) => c.id,
    build: (c) => element(ctx.doc, '<li class="hcl-row"><b class="hcl-who-name"></b><small class="hcl-sub"></small>'
      + '<span class="hcl-acts"><button type="button" class="hh-tool" data-hs-act="join" data-id="' + esc(c.id) + '">' + esc(t('clan.join')) + '</button>'
      + '<button type="button" class="hh-tool" data-hs-act="decline" data-id="' + esc(c.id) + '">' + esc(t('clan.decline')) + '</button></span></li>'),
    patch: (el, c) => {
      text(el.querySelector('.hcl-who-name'), tagged(c));
      text(el.querySelector('.hcl-sub'), c.invitedBy ? t('clan.invited_by', { name: c.invitedBy }) : '');
      for (const b of el.querySelectorAll('button')) prop(b, 'disabled', st.pending);
    },
  });
  cls(body.querySelector('.hcl-inv-head'), 'is-on', r.invites.length > 0);
  rows(body.querySelector('.hcl-list.is-asked'), r.asked, {
    key: (c) => c.id,
    build: (c) => element(ctx.doc, '<li class="hcl-row"><b class="hcl-who-name"></b><small class="hcl-sub"></small>'
      + '<span class="hcl-acts"><button type="button" class="hh-tool" data-hs-act="unask" data-id="' + esc(c.id) + '">' + esc(t('clan.ask_cancel')) + '</button></span></li>'),
    patch: (el, c) => {
      text(el.querySelector('.hcl-who-name'), tagged(c));
      text(el.querySelector('.hcl-sub'), t('clan.members', { n: whole(c.members), cap: c.cap === null ? '?' : whole(c.cap) }));
      prop(el.querySelector('button'), 'disabled', st.pending);
    },
  });
  cls(body.querySelector('.hcl-ask-head'), 'is-on', r.asked.length > 0);
  const list = st.list || [];
  rows(body.querySelector('.hcl-list.is-clans'), list, {
    key: (c) => c.id,
    build: (c) => element(ctx.doc, '<li class="hcl-row"><b class="hcl-who-name"></b><small class="hcl-sub"></small>'
      + '<span class="hcl-acts"><button type="button" class="hh-tool" data-hs-act="join" data-id="' + esc(c.id) + '">' + esc(t('clan.join')) + '</button></span></li>'),
    patch: (el, c) => {
      text(el.querySelector('.hcl-who-name'), tagged(c));
      text(el.querySelector('.hcl-sub'), [t('clan.members', { n: whole(c.members), cap: c.cap === null ? '?' : whole(c.cap) }),
        t(c.policy === 'invite' ? 'clan.policy_invite' : 'clan.policy_open'), c.leader ? t('clan.leader', { name: c.leader }) : ''].filter(Boolean).join(' · '));
      const b = el.querySelector('button'), full = c.cap !== null && c.members >= c.cap;
      const asks = c.policy === 'invite' && !c.invited;
      attr(b, 'data-hs-act', asks ? 'ask' : 'join');
      text(b, asks && c.request ? t(c.request === 'pending' ? 'clan.ask_waits' : 'clan.ask_declined')
        : full ? t('clan.full') : t(asks ? 'clan.ask' : 'clan.join'));   // a full clan's press says so, beside its "30 of 30 members"
      prop(b, 'disabled', st.pending || full || (asks && !!c.request));
    },
  });
  const empty = body.querySelector('.hcl-empty');
  cls(empty, 'is-on', st.list !== null && !list.length);
  text(empty, st.query ? t('clan.list_no_match') : t('clan.list_empty'));
  const go = body.querySelector('[data-hs-act="found"]');
  const quoted = r.price !== null;   // the founding price is the server's (hr_clan_roster): until it says one, the press says it waits
  const fk = foundKey(body.querySelector('.hcl-fname').value, body.querySelector('.hcl-ftag').value);
  /* ...and a purse the server says can't pay it reads "Need 100,000 gp", off (QA pass 16: 3,200 gp was asked to pay it) */
  text(go, quoted ? payWord(st, fk, r.price, t('clan.found_go', { gold: whole(r.price) }), ctx.character) : t('clan.found_wait'));
  prop(go, 'disabled', st.pending || !quoted || purseShort(ctx.character, r.price));
  prop(body.querySelector('[data-hs-act="search"]'), 'disabled', st.pending);
}

function patchMine(body, ctx, st, r) {
  const c = r.clan;
  text(body.querySelector('.hcl-tag'), c.tag ? '[' + c.tag + '] ' : '');
  text(body.querySelector('.hcl-name'), c.name);
  text(body.querySelector('.hcl-count'), t('clan.members', { n: whole(c.members), cap: c.cap === null ? '?' : whole(c.cap) }) + ' · '
    + t(c.policy === 'invite' ? 'clan.policy_invite' : 'clan.policy_open'));
  const lead = r.role === 'leader';
  const admin = lead || r.role === 'officer';
  patchAbsent(body, st, r);
  /* the Clan Boss, over the members (his four presses: ./clan-boss-pane.js) */
  if (hasBoss(ctx.character)) patchBoss(body.querySelector('.hcl-boss'), ctx, st, askStands(st, 'boss-call') ? t('controls.sure') : '');
  else if (body.querySelector('.hcl-boss').firstChild) body.querySelector('.hcl-boss').textContent = '';
  rows(body.querySelector('.hcl-list.is-requests'), admin ? r.requests : [], {
    key: (p) => p.id,
    build: (p) => element(ctx.doc, '<li class="hcl-row"><b class="hcl-who-name"></b><small class="hcl-sub"></small><span class="hcl-acts">'
      + '<button type="button" class="hh-tool" data-hs-act="accept" data-id="' + esc(p.id) + '">' + esc(t('clan.accept')) + '</button>'
      + '<button type="button" class="hh-tool" data-hs-act="refuse" data-id="' + esc(p.id) + '">' + esc(t('clan.decline')) + '</button></span></li>'),
    patch: (el, p) => {
      markPlayer(el, { kind: 'player', id: p.id, name: p.name, slot: p.slot });
      text(el.querySelector('.hcl-who-name'), p.name);
      text(el.querySelector('.hcl-sub'), p.level ? t('clan.level', { level: p.level }) : '');
      for (const b of el.querySelectorAll('button')) prop(b, 'disabled', st.pending);
    },
  });
  cls(body.querySelector('.hcl-req-head'), 'is-on', admin && r.requests.length > 0);
  rows(body.querySelector('.hcl-list.is-roster'), r.members, {
    key: (m) => m.id,
    build: (m) => element(ctx.doc, '<li class="hcl-row"><span class="hf-dot"></span><b class="hcl-who-name"></b><small class="hcl-sub"></small><span class="hcl-acts">'
      + '<button type="button" class="hh-tool" data-hs-act="rank" data-id="' + esc(m.id) + '"></button>'
      + '<button type="button" class="hh-tool" data-hs-act="hand" data-id="' + esc(m.id) + '"></button>'
      + '<button type="button" class="hh-tool" data-hs-act="kick" data-id="' + esc(m.id) + '">' + esc(t('clan.remove')) + '</button></span></li>'),
    patch: (el, m) => {
      markPlayer(el, { kind: 'player', id: m.id, name: m.name, slot: m.slot });
      text(el.querySelector('.hcl-who-name'), m.name);
      text(el.querySelector('.hcl-sub'), memberLine(m));
      cls(el, 'is-online', m.online);
      const self = m.id === r.me;
      const rk = el.querySelector('[data-hs-act="rank"]');
      prop(rk, 'hidden', !lead || self);
      const to = m.role === 'officer' ? 'member' : 'officer';
      sureWord(rk, askStands(st, actKey('rank', m.id, to)), t(to === 'member' ? 'clan.make_member' : 'clan.make_officer'));
      attr(rk, 'data-rank', to);
      const hand = el.querySelector('[data-hs-act="hand"]');
      prop(hand, 'hidden', !lead || self);
      sureWord(hand, askStands(st, handKey(m.id)), t('clan.hand_over'));
      sureWord(el.querySelector('[data-hs-act="kick"]'), askStands(st, actKey('kick', m.id)), t('clan.remove'));
      prop(el.querySelector('[data-hs-act="kick"]'), 'hidden', self || !admin || m.role === 'leader' || (r.role === 'officer' && m.role !== 'member'));
      for (const b of el.querySelectorAll('button')) prop(b, 'disabled', st.pending);
    },
  });
  cls(body.querySelector('.hcl-alone'), 'is-on', r.members.length <= 1);
  cls(body.querySelector('.hcl-admin'), 'is-on', admin);
  rows(body.querySelector('.hcl-list.is-invited'), admin ? r.invited : [], {
    key: (p) => p.at,
    build: (p) => element(ctx.doc, '<li class="hcl-row"><b class="hcl-who-name"></b><span class="hcl-acts">'
      + '<button type="button" class="hh-tool" data-hs-act="revoke" data-id="' + esc(p.at) + '">' + esc(t('clan.withdraw')) + '</button></span></li>'),
    patch: (el, p) => { text(el.querySelector('.hcl-who-name'), p.name); prop(el.querySelector('button'), 'disabled', st.pending); },
  });
  cls(body.querySelector('.hcl-out-head'), 'is-on', admin && r.invited.length > 0);
  const pol = body.querySelector('[data-hs-act="policy"]');
  text(pol, t(c.policy === 'invite' ? 'clan.set_open' : 'clan.set_invite'));
  prop(pol, 'disabled', st.pending);
  const lv = body.querySelector('[data-hs-act="leave"]');
  text(lv, t(st.leaving ? 'clan.leave_confirm' : 'clan.leave'));
  cls(lv, 'is-danger', st.leaving);
  prop(lv, 'disabled', st.pending);
  prop(body.querySelector('[data-hs-act="invite"]'), 'disabled', st.pending);
}

/* A LEADER WHO STOPPED PLAYING, as facts: how long, then the button for whoever the server lets claim, or what this member still waits for. */
function patchAbsent(body, st, r) {
  const l = r.leadership;
  cls(body.querySelector('.hcl-lead'), 'is-on', !!l);
  if (!l) return;
  const days = (n) => t('clan.absent_days', { count: n });
  for (const [sel, on] of [['.hcl-away-l', l.awayDays !== null], ['.hcl-away', l.awayDays !== null], ['.hcl-wait-l', !!l.wait], ['.hcl-wait', !!l.wait]]) prop(body.querySelector(sel), 'hidden', !on);
  if (l.awayDays !== null) text(body.querySelector('.hcl-away'), days(l.awayDays));
  if (l.wait) {
    text(body.querySelector('.hcl-wait-l'), t(l.wait === 'too_new' ? 'clan.claim_tenure' : 'clan.claim_members'));
    text(body.querySelector('.hcl-wait'), l.wait === 'too_new' ? days(l.officerDays) : t('clan.claim_after', { count: l.memberDays }));
  }
  const b = body.querySelector('[data-hs-act="claim"]');
  prop(b, 'hidden', !l.canClaim);
  text(b, askStands(st, 'claim') ? t('controls.sure') : t('clan.claim'));
  prop(b, 'disabled', st.pending);
}

renderClan.events = Object.freeze(['keydown', 'input', 'mouseover', 'mouseout']);

/* One ask: the window waits, then reads the roster again (every number on screen is the server's), then says the answer. */
async function settle(ctx, body, st, p, done) {
  st.pending = true;
  st.msg = '';
  renderClan.patch(body, ctx);
  const r = await p;
  st.pending = false;
  st.leaving = false;
  st.msg = r && r.ok === false ? refusalWords(r.error, 'clan') : typeof done === 'function' ? done(r) : done || '';
  await load(ctx, body, st);
}

renderClan.act = function actClan(ctx, body, action, ev, el) {
  const st = stateOf(body), host = hostIn(body);
  if (host) return !!ctx.account && !!IRON.body && IRON.body.actIron(ctx, host, st, action, ev, el, () => renderClan.patch(body, ctx), (p, done) => settle(ctx, body, st, p, done));
  if (!ctx.account || st.pending) return false;
  const field = (sel) => body.querySelector(sel);
  const search = () => { st.query = field('.hcl-q').value.trim(); settle(ctx, body, st, Promise.resolve({ ok: true }), ''); };
  const ask = () => {
    const name = field('.hcl-who').value.trim();
    if (!name) return;
    settle(ctx, body, st, invite(ctx.account, name).then((r) => { if (r.ok) field('.hcl-who').value = ''; return r; }), () => t('clan.invite_sent', { name }));
  };
  if (action === 'q' || action === 'who') {
    if (ev.type === 'keydown' && ev.key === 'Enter') { if (action === 'q') search(); else ask(); return true; }
    return false;
  }
  const wait = (key, words, _verb, go) => { if (asksFirst(st, { key, words })) renderClan.patch(body, ctx); else go(); return true; };
  if (actBoss(ctx, action, ev, el, wait, (p, done) => settle(ctx, body, st, p, done), st.pending)) return true;
  if (ev.type !== 'click') return false;
  const id = el.getAttribute('data-id');
  const r = st.roster;
  if (action === 'search') search();
  else if (action === 'join') {
    const c = (r && r.invites.concat(st.list || []).find((x) => x.id === id)) || null;
    settle(ctx, body, st, join(ctx.account, id), () => (c ? t('clan.joined', { name: c.name }) : ''));
  } else if (action === 'decline') {
    const c = (r && r.invites.find((x) => x.id === id)) || null;
    settle(ctx, body, st, decline(ctx.account, id), () => (c ? t('clan.declined', { name: c.name }) : ''));
  } else if (action === 'found') {
    const name = field('.hcl-fname').value.trim();
    const tag = field('.hcl-ftag').value.trim();
    if (!r || r.price === null) return true;
    /* THE NAME FIRST, THE PRICE AFTER (QA pass 15 B): its shape, then the server's word on it (a staff word, Security D-2, or a clan has it),
       and only then "Pay 100,000 gp?" */
    const fault = foundFault(name, tag);
    if (fault) { st.msg = refusalWords(fault, 'clan'); renderClan.patch(body, ctx); return true; }
    const key = foundKey(name, tag);
    if (!askStands(st, key + r.price)) {
      st.pending = true; st.msg = ''; renderClan.patch(body, ctx);
      foundCheck(ctx.account, name, tag).then((refused) => {
        st.pending = false;
        if (refused) st.msg = refusalWords(refused, 'clan');
        else paysFirst(st, ctx.character, key, r.price);
        renderClan.patch(body, ctx);
      });
      return true;
    }
    paysFirst(st, ctx.character, key, r.price);
    const policy = field('.hcl-fopen').checked ? 'open' : 'invite';
    settle(ctx, body, st, found(ctx.account, ctx.character, name, tag, policy, r.price), () => t('clan.found_done', { name }));
  } else if (action === 'invite') ask();
  else if (action === 'revoke') settle(ctx, body, st, revoke(ctx.account, id), '');
  else if (action === 'kick' || action === 'rank') {
    /* AN ACTION ON ANOTHER PLAYER ASKS ONCE, NAMING THEM (QA pass 16: Remove took a member out on one press), as Make leader does */
    const m = r && r.members.find((x) => x.id === id), to = el.getAttribute('data-rank');
    if (!m) return true;
    if (asksFirst(st, { key: actKey(action, id, to), words: t(action === 'kick' ? 'clan.kick_ask' : to === 'officer' ? 'clan.officer_ask' : 'clan.member_ask', { name: m.name }) })) { renderClan.patch(body, ctx); return true; }
    settle(ctx, body, st, action === 'kick' ? kick(ctx.account, id) : rank(ctx.account, id, to), '');
  }
  else if (action === 'hand') {
    /* A HAND-OVER ASKS ONCE, LIKE LEAVE, NAMING WHO GETS THE CLAN (QA pass 15 B: one click gave it away) */
    const m = r && r.members.find((x) => x.id === id);
    if (!m) return true;
    if (asksFirst(st, { key: handKey(id), words: t('clan.hand_ask', { name: m.name }) })) { renderClan.patch(body, ctx); return true; }
    settle(ctx, body, st, rank(ctx.account, id, 'leader'), () => t('clan.hand_done', { name: m.name }));
  }
  else if (action === 'ask' || action === 'unask') {
    const c = r && (r.asked || []).concat(st.list || []).find((x) => x.id === id);
    settle(ctx, body, st, action === 'ask' ? askJoin(ctx.account, id) : withdrawAsk(ctx.account, id), () => (c && action === 'ask' ? t('clan.ask_sent', { name: c.name }) : ''));
  } else if (action === 'accept' || action === 'refuse') {
    const p = r && r.requests.find((x) => x.id === id);
    if (!p) return true;
    settle(ctx, body, st, answerAsk(ctx.account, id, action === 'accept'), () => t(action === 'accept' ? 'clan.accepted' : 'clan.request_declined', { name: p.name }));
  } else if (action === 'claim') {
    /* taking a clan asks once, naming who steps down, as Make leader does */
    if (!r || !r.clan || !r.leadership || !r.leadership.canClaim) return true;
    const was = r.members.find((m) => m.role === 'leader'), clan = r.clan.name;
    if (asksFirst(st, { key: 'claim', words: was ? t('clan.claim_ask', { clan, name: was.name }) : t('clan.claim_ask_none', { clan }) })) { renderClan.patch(body, ctx); return true; }
    settle(ctx, body, st, claim(ctx.account), () => t('clan.claim_done', { clan }));
  }
  else if (action === 'policy') settle(ctx, body, st, setPolicy(ctx.account, r && r.clan && r.clan.policy === 'invite' ? 'open' : 'invite'), '');
  else if (action === 'leave') {
    if (!st.leaving) { st.leaving = true; renderClan.patch(body, ctx); return true; }
    settle(ctx, body, st, leave(ctx.account), () => t('clan.left'));
  } else return false;
  return true;
};
