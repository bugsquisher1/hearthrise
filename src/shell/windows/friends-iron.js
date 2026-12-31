// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/friends-iron.js — THE FRIENDS LIST ON ITS LANTERN POST (?ui=iron; the owner's approved Friends, 2026-12-22): a lantern a friend,
// lit while they are online, and the friend picked beside it: their hero in the hearth's niche, their other heroes, what they are doing, your note.
//
// ./friends.js fetches this body the first time the window is drawn under the new interface and hands it every patch and press; the asks, the friend
// link and the answers' words are its own. Three tabs: Friends, Requests, Blocked. Every fact is the server's (src/social/friends.js); one it does
// not send (a clan, a note, when they were last online) is left out. The heroes are asked when a row is picked.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/clan.js';
import '../../data/text/late/crew.js';
import { IK } from '../../render/iron-kit.js';
import { attr } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { copyText, escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { streamerOn } from '../../render/streamer.js';
import { TOWN_NAME } from '../../data/world/town/plan.js';
import { huntName, partyMembershipOf, partyPeopleOf } from '../../session/party-sections.js';
import { trainingPhrase } from '../../session/training-sections.js';
import { NOTE_MAX, atOf } from '../../social/friends.js';
import { setQuiet } from '../../social/friend-link.js';
import { entriesFor, markPlayer, playerTargetOf } from '../context-menu.js';
import { menuProvidersOf } from '../menu-providers.js';
import { skillName } from '../widgets/bits.js';
import { askHeroes, heroesOf, mark } from '../../social/friend-more.js';
import { doingWords } from './friends.js';
import { lookOf } from './social-iron/figures.js';
import { agoWords, attrsHtml, cardsOf, clearField, draw, footHtml, frameHtml, heroesHtml, hoverAct, inTown, longName, patchField, roleName, settle, standHtml, tabsHtml, typed } from './social-iron/parts.js';

const SKELETON = frameHtml('so-friends', { act: 'fr-name', label: t('crew.player_name'), max: 20 },
  '<div class="so-fr"><div class="so-post"></div><div class="so-who"><div class="so-who-l"></div><div class="so-who-r"><div class="so-facts"></div><div class="so-note"></div><div class="so-acts"></div></div></div></div>'
  + '<div class="so-link"></div>');

const target = (p, slot) => ({ kind: 'player', id: p.id, named: !p.id, name: p.name, slot: Number.isInteger(slot) ? slot : Number.isInteger(p.slot) ? p.slot : null });

/* another of the player's heroes is the one at it (1586-friend-main-hero.sql): its name follows */
const byWords = (d, doing) => (d.by ? t('social.doing_by', { doing, name: d.by }) : doing);

/** A friend's line: what the hero does (a hero at the Training Yard trains, town review T161), or when the player was last on. Pure. */
export function lineOf(f) {
  const d = f.doing;
  if (d && d.kind === 'hunting') return byWords(d, (trainingPhrase(d.hunt) || {}).doing || t('crew.hunting_in', { hunt: huntName(d.hunt) }));
  if (d && d.kind === 'working' && d.trade) return byWords(d, skillName(d.trade));
  if (f.online) return d ? inTown() : t('social.online');
  return Number.isFinite(f.seenMin) ? t('crew.last_online_ago', { ago: agoWords(f.seenMin) }) : doingWords(f);
}

/* ── the post: a lantern a player ── */

const head = (words, n) => '<div class="so-post-h">' + IK.sec(words + (n ? ' ' + whole(n) : '')) + '</div>';
function rowHtml(o) {
  /* the row's first line holds a short name, its clan's tag and "In Your Party"; a long name keeps the line, the tag stands in the player's facts */
  const long = o.name.length > 14, low = (o.right || '').startsWith('<em>') && o.name.length + (o.tag && !long ? o.tag.length + 2 : 0) > 12;
  return '<div class="so-lan' + (o.lit ? ' is-lit' : '') + (o.on ? ' is-on' : '') + '" data-hs-act="fr-pick" data-id="' + esc(o.id) + '"><i aria-hidden="true"></i><div class="so-lan-b' + (low ? ' is-low' : '') + '">' + (o.star || '')
    + '<div class="so-lan-w"><b>' + esc(o.name) + (o.tag && !long ? '<small>' + esc(o.tag) + '</small>' : '') + '</b>' + (o.line ? '<span>' + esc(o.line) + '</span>' : '') + '</div>' + (o.right || '') + '</div></div>';
}
const starHtml = (f, card, off) => (f.favorite === undefined ? '' : '<button type="button" class="so-star' + (f.favorite ? ' is-on' : '') + '" data-hs-act="fr-star" data-id="' + esc(f.id) + '" aria-pressed="' + f.favorite + '" aria-label="'
  + esc(t(f.favorite ? 'crew.fav_remove' : 'crew.fav_add')) + '"' + (off ? ' disabled' : '') + '></button>');

/* who of the account's friends sits in this hero's party, or is asked into it */
function partyOf(ctx) {
  const cs = ctx.character, seats = new Map(), p = partyMembershipOf(cs);
  for (const x of partyPeopleOf(cs).values()) { if (!seats.has(x.id)) seats.set(x.id, []); seats.get(x.id).push(x); }
  return { seats, invited: new Set((p && p.invited) || []) };
}

function friendsHtml(list, st, pick, party, card) {
  const one = (f) => rowHtml({ id: f.id, name: f.name, lit: f.online, on: pick && f.id === pick.id, line: lineOf(f), tag: f.clan ? f.clan.tag : '', star: starHtml(f, card, st.pending),
    right: party.seats.has(f.id) ? '<em>' + esc(t('crew.in_your_party')) + '</em>' : party.invited.has(f.name) ? '<em>' + esc(t('crew.invited')) + '</em>' : '' });
  return [['social.online', true], ['social.offline', false]].map(([word, on]) => {
    const l = list.filter((f) => f.online === on).sort((a, b) => Number(b.favorite === true) - Number(a.favorite === true));
    return l.length ? head(t(word), l.length) + l.map(one).join('') : '';
  }).join('');
}

function requestsHtml(f, st, pick) {
  const act = (id, ...b) => '<span class="so-lan-a">' + b.map(([a, w, primary]) => IK.btn(w, { act: a, primary, off: st.pending, attrs: { 'data-id': id } })).join('') + '</span>';
  /* the row has room for the Level beside its two presses; the role stands under the picked player's hero */
  const hero = (p) => (p.level !== null ? t('crew.level_n', { n: p.level }) : '');
  const got = f.incoming(), sent = f.outgoing();
  return head(t('crew.received'), got.length) + (got.length ? got.map((p) => rowHtml({ id: p.id, name: p.name, lit: true, on: pick && pick.id === p.id, line: hero(p), right: act(p.id, ['fr-yes', t('controls.accept'), true], ['fr-no', t('controls.decline')]) })).join('') : none(t('crew.none_received')))
    + head(t('crew.sent'), sent.length) + (sent.length ? sent.map((p) => rowHtml({ id: atOf(p), name: p.name, line: t('crew.awaiting'), right: act(atOf(p), ['fr-back', t('crew.cancel_request')]) })).join('') : none(t('crew.none_sent')));
}
const none = (words) => '<p class="so-post-none">' + esc(words) + '</p>';

/* ── the player picked ── */

const clanRow = (p) => (p.clan === undefined ? '' : IK.row(t('crew.clan'), p.clan ? p.clan.name : t('crew.no_clan')));

function factsHtml(f, party) {
  const d = f.doing, hunting = d && d.kind === 'hunting', seats = party.seats.get(f.id);
  return '<h3 class="so-name-h' + longName(f.name, 14) + '">' + esc(f.name) + '</h3>' + IK.sec(t('crew.player'))
    + IK.row(t('crew.status'), t(f.online ? 'social.online' : 'social.offline'), f.online ? { tone: 'gain' } : {})
    + (d ? IK.row(t('crew.activity'), hunting ? byWords(d, (trainingPhrase(d.hunt) || {}).doing || t('crew.st_hunting')) : d.kind === 'working' && d.trade ? byWords(d, skillName(d.trade)) : t('crew.idle')) : !f.online && Number.isFinite(f.seenMin) ? IK.row(t('crew.last_online'), agoWords(f.seenMin)) : '')
    + (d ? IK.row(t('crew.location'), hunting ? huntName(d.hunt) : TOWN_NAME) : '')
    + clanRow(f) + (seats ? IK.row(t('crew.in_your_party'), seats.map((x) => x.name).join(', ')) : '');
}

/** The hero shown of a player's: the one picked in the sockets, else the one the row names. Pure. */
const heroOf = (p, st, l) => l.find((h) => h.slot === st.hero) || l.find((h) => h.slot === p.slot) || l[0] || null;

function standOf(p, hero, heroes, party, dim, card) {
  const seats = party.seats.get(p.id) || [];
  return standHtml(hero ? lookOf(hero) : null, { name: hero ? hero.name : p.name, dim })
    + (heroes.length > 1 ? heroesHtml(heroes, hero, card, { dots: new Set(seats.map((x) => x.slot)) }) : '')
    + (hero && hero.level !== null ? IK.row(t('crew.level'), whole(hero.level)) : '') + (hero && hero.role ? IK.row(t('crew.role'), roleName(hero.role)) : '');
}

function actsHtml(ctx, st, f, party, hero) {
  const list = entriesFor(target(f), menuProvidersOf(ctx)), entry = (id) => list.find((e) => e.id === id), inv = entry('party-invite'), off = st.pending;
  const [word, no] = party.seats.has(f.id) ? [t('crew.in_your_party'), true] : party.invited.has(f.name) ? [t('crew.invited'), true] : inv ? [inv.off ? (inv.label === t('shell.party_full') ? t('crew.party_full') : inv.label) : t('crew.invite_to_party'), !!inv.off] : [null, true];
  return (word ? IK.btn(word, { act: 'fr-run', primary: !no && f.online, off: off || no, cls: 'is-wide', attrs: { 'data-entry': 'party-invite' } }) : '')
    + IK.btn(t('crew.view_profile'), { act: 'fr-profile', off, cls: 'is-wide', attrs: { 'data-slot': hero ? hero.slot : f.slot } })
    + (entry('message') ? IK.btn(t('social.message'), { act: 'fr-run', off: off || !!entry('message').off, attrs: { 'data-entry': 'message' } }) : '') + menuBtn(off);
}
const menuBtn = (off) => IK.btn(t('crew.actions'), { act: 'fr-menu', off, attrs: { 'aria-haspopup': 'menu' } });

const BLOCK_FACTS = Object.freeze([['crew.block_chat', 'crew.block_chat_v'], ['crew.block_whispers', 'crew.block_whispers_v'], ['crew.block_requests', 'crew.block_requests_v'], ['crew.block_profile', 'crew.block_profile_v']]);

function linkHtml(ctx, st, card) {
  const p = ctx.character && typeof ctx.character.read === 'function' ? ctx.character.read('presence') : null, on = !!p && p.quiet !== true;
  return '<span class="so-link-l"' + attrsHtml(card('link', { name: t('crew.link'), lines: [t('clan.link_explain')] })) + '>' + esc(t('crew.link')) + '</span>'
    + '<input class="so-link-f" readonly aria-label="' + esc(t('crew.link')) + '" value="' + esc(st.link || '') + '" placeholder="' + esc(st.link ? '' : t(st.linkFailed ? 'clan.link_none' : 'clan.link_wait')) + '">'
    + IK.btn(t(st.copied ? 'crew.copied' : 'clan.link_copy'), { act: 'fr-copy', off: !st.link })
    + '<button type="button" role="checkbox" class="so-check" aria-checked="' + on + '" data-hs-act="fr-quiet"' + (st.pending || !p ? ' disabled' : '') + ' title="' + esc(t(p ? 'crew.show_online_h' : 'clan.quiet_wait')) + '"><i></i>' + esc(t('crew.show_online')) + '</button>';
}

/** Draw the Friends window into its host (`st`: ./friends.js's scratch). */
export function patchIron(root, ctx, st) {
  if (!root.querySelector('.so-fr')) root.innerHTML = SKELETON;
  const $ = (q) => root.querySelector(q), social = ctx.account.social, f = social.friends, card = cardsOf(root), party = partyOf(ctx);
  const tab = ['requests', 'blocked'].includes(st.tab) ? st.tab : 'friends', list = f.friends(), got = f.incoming(), blocked = social.blocks.list();
  draw($('.so-tabs'), tabsHtml([['friends', t('social.friends')], ['requests', t('crew.requests'), got.length], ['blocked', t('crew.blocked')]], tab, 'fr-tab'));
  patchField(root, IK.btn(t('crew.add_friend'), { act: 'fr-add', off: st.pending }));
  const from = tab === 'friends' ? list.slice().sort((a, b) => Number(b.online) - Number(a.online) || Number(b.favorite === true) - Number(a.favorite === true)) : tab === 'requests' ? got : [];
  const pick = from.find((x) => x.id === st.pick) || from[0] || null, heroes = (pick && heroesOf(ctx.account, pick.id)) || [], hero = pick ? heroOf(pick, st, heroes) : null;
  if (pick) askHeroes(ctx.account, pick.id, ctx.now(), () => ctx.refresh('friends'));
  draw($('.so-post'), tab === 'friends' ? (list.length ? friendsHtml(list, st, pick, party, card) : head(t('social.friends'), 0) + none(f.read ? t('crew.no_friends') : t('social.loading_friends')))
    : tab === 'requests' ? requestsHtml(f, st, pick)
      : head(t('crew.blocked_players'), blocked.length) + (blocked.length ? blocked.map((p) => rowHtml({ id: atOf(p), name: p.name, right: '<span class="so-lan-a">' + IK.btn(t('crew.unblock'), { act: 'fr-unblock', off: st.pending, attrs: { 'data-id': atOf(p) } }) + '</span>' })).join('') : none(t('crew.no_blocked'))));
  root.querySelectorAll('.so-lan').forEach((el) => { const id = el.getAttribute('data-id'), p = list.concat(got, f.outgoing(), blocked).find((x) => atOf(x) === id); markPlayer(el, p ? target(p) : null); });
  const own = tab === 'friends' && pick;
  draw($('.so-who-l'), tab === 'blocked' ? '' : standOf(pick || { id: '', name: '' }, hero, heroes, party, own ? !pick.online : !pick, card));
  draw($('.so-facts'), tab === 'blocked' ? IK.sec(t('crew.blocking')) + BLOCK_FACTS.map(([k, v]) => IK.row(t(k), t(v))).join('') : own ? factsHtml(pick, party) : '');
  patchNote($('.so-note'), ctx, own ? pick : null, card);
  draw($('.so-acts'), own ? actsHtml(ctx, st, pick, party, hero) : pick ? IK.btn(t('crew.view_profile'), { act: 'fr-profile', off: st.pending, attrs: { 'data-slot': pick.slot } }) + menuBtn(st.pending) : '');
  attr($('.so-who'), 'data-blocked', tab === 'blocked' ? '' : null);
  markPlayer($('.so-who'), pick ? target(pick) : null);
  draw($('.so-link'), linkHtml(ctx, st, card));
  draw($('.so-foot'), footHtml(st, ''));
  settle(root, ctx, tab);
}

/* the note on a friend: left alone while it is being written */
function patchNote(host, ctx, f, card) {
  const ta = host.querySelector('textarea');
  if (ta && f && !streamerOn() && ta === ctx.doc.activeElement && ta.getAttribute('data-id') === f.id) return;
  draw(host, f && f.note !== undefined && !streamerOn() ? '<div' + attrsHtml(card('note', { name: t('crew.note'), lines: [t('crew.note_tip')] })) + '>' + IK.sec(t('crew.note')) + '</div><div class="so-memo"><textarea data-hs-act="fr-note" data-id="' + esc(f.id) + '" maxlength="' + NOTE_MAX
    + '" spellcheck="false" aria-label="' + esc(t('crew.note')) + '" placeholder="' + esc(t('crew.add_note')) + '">' + esc(f.note || '') + '</textarea></div>' : '');
}

/** The window's presses. `run(promise, words)`: ./friends.js's own settle; `asked`: what a sent request's answer says. */
export function actIron(ctx, root, st, action, ev, el, repaint, run, asked) {
  if (hoverAct(ctx, root, ev, el)) return true;
  const social = ctx.account.social, id = el.getAttribute('data-id');
  if (action === 'fr-note') {
    if (ev.type === 'keydown' && ev.key === 'Enter') { el.blur(); return true; }
    if (ev.type === 'change') { const note = el.value.replace(/\s+/g, ' ').trim(); run(mark(ctx.account, id, { note }), t(note ? 'crew.note_saved' : 'crew.note_removed')); return true; }
    return false;
  }
  const add = () => {
    const name = typed(root);
    if (!name) { st.msg = t('social.enter_a_name'); repaint(); return; }
    run(social.friends.request(name).then((r) => { if (r.ok) clearField(root); return r; }), (r) => asked[r && r.state] || asked.requested);
  };
  if (action === 'fr-name-key') { if (ev.type === 'keydown' && ev.key === 'Enter' && !st.pending) { add(); return true; } return false; }
  if (ev.type !== 'click') return false;
  if (action === 'fr-tab') { st.tab = el.getAttribute('data-tab'); st.pick = null; st.hero = null; st.msg = ''; repaint(); return true; }
  if (action === 'fr-pick') { st.pick = id; st.hero = null; repaint(); return true; }
  if (action === 'so-hero') { st.hero = Number(el.getAttribute('data-slot')); repaint(); return true; }
  if (action === 'so-tip') return true;
  if (action === 'fr-copy') {
    if (st.link) copyText(ctx.doc.defaultView, root.querySelector('.so-link-f'), st.link).then((how) => { st.copied = how === 'copied'; st.msg = st.copied ? '' : t('clan.link_select'); repaint(); });
    return true;
  }
  const who = playerTargetOf(el);
  if (action === 'fr-menu') { const b = el.getBoundingClientRect(); if (who) ctx.menu.open(who, { x: b.left, y: b.bottom + 4 }); return true; }
  if (st.pending) return true;
  if (action === 'fr-add') { add(); return true; }
  if (action === 'fr-star') { const f = social.friends.friends().find((x) => x.id === id); if (f) run(mark(ctx.account, id, { favorite: !f.favorite }), ''); return true; }
  if (action === 'fr-yes' || action === 'fr-no') {
    /* the last request taken: on to the new friend, whose Invite to Party is there (2026-12-27, 35: an empty Requests tab) */
    const onward = (r) => { if (action === 'fr-yes' && r && r.ok !== false && social.friends.incoming().every((x) => x.id === id)) Object.assign(st, { tab: 'friends', pick: id, hero: null }); return r; };
    run(social.friends.answer(id, action === 'fr-yes').then(onward), action === 'fr-yes' ? t('social.friend_added') : t('crew.request_declined'));
    return true;
  }
  if (action === 'fr-back') { run(social.friends.remove(id), t('crew.request_cancelled')); return true; }
  if (action === 'fr-unblock') { const p = social.blocks.list().find((x) => atOf(x) === id); run(social.blocks.set(id, false), p ? t('crew.unblocked', { name: p.name }) : ''); return true; }
  if (action === 'fr-quiet') { run(setQuiet(ctx.account, ctx.character, el.getAttribute('aria-checked') === 'true'), ''); return true; }
  if (action === 'fr-run' || action === 'fr-profile') {
    const slot = Number(el.getAttribute('data-slot')), aim = who && action === 'fr-profile' ? { ...who, slot: Number.isInteger(slot) ? slot : who.slot } : who;
    const e = aim && entriesFor(aim, menuProvidersOf(ctx)).find((x) => x.id === (action === 'fr-profile' ? 'inspect' : el.getAttribute('data-entry')));
    if (e && !e.off) run(Promise.resolve(e.run(aim, { open: (w) => ctx.show(w) })), '');
    return true;
  }
  return false;
}
