// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/party-iron.js — THE PARTY AT ITS FIRE (?ui=iron; the owner's approved Party, 2026-12-22): four heroes stand in the hall around
// the camp fire, each player's cloth hangs over that player's heroes with the crown sewn on the leader's, and a plate under each hero says how it is.
//
// ./party.js fetches this body, its words and its sheet (src/styles/iron-social.css) the first time the Party window is drawn under the new
// interface, and hands it every patch and press. Two tabs: Party, and Invitations as letters; a short screen gives the settings and the guides a tab of their own. The rules are the switch-off window's own modules:
// the seats party-panel.js, the lead ./party-roster.js, tanking party-hold.js, the hunt's rule party-leave.js, the guide ./party-guide.js; what
// a press sends is theirs too. A question stands in the foot (./social-iron/parts.js). Every number is the server's; one it does not send is left out.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/crew.js';
import '../../data/text/late/sinks.js';
import { IK } from '../../render/iron-kit.js';
import { attr, cls } from '../../render/paint.js';
import { gold, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { phoneLook } from '../../render/phone-look.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { PAY } from '../../data/danger.js';
import { TOWN_NAME } from '../../data/world/town/plan.js';
import { andWords } from '../../data/party-words.js';
import { runFallWords } from '../../hunt-view/summary-model.js';
import { nameOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { recruitsOf } from '../../session/recruit-sections.js';
import { companyPlanOf } from '../../session/company-sections.js';
import { bringOrder, invitesOf, partyMembershipOf, partyPeopleOf, friendRoomOf, bringable, huntName, vitalsOf, roleIdOf } from '../../session/party-sections.js';
import { setPartyLead } from '../../session/company-intents.js';
import { afterLeave, cancelInvite, disbandParty, giveLead } from '../../session/party-intents.js';
import { bringPartyHome, joinHomeOf, partyOutOf } from '../../session/party-home.js';
import { askGuide, guideOf, hireGuide } from '../../session/party-guide.js';
import { trainsNow } from '../training-words.js';
import { refusalWords, runIntent } from '../intent-words.js';
import { gotoKey, targetOf } from '../goto.js';
import { markPlayer, playerTargetOf, entriesFor } from '../context-menu.js';
import { menuProvidersOf } from '../menu-providers.js';
import { limitWord } from '../../session/danger-sections.js';
import { fallenOf, wayBackOf, rejoinAsk, rejoinPress, rejoinRisk, rejoinedWords } from '../fallen.js';
import { leaveAndSay, rosterOf, liveRoster, seatPlayer, seatOffline, leaveOff, disbandOff } from '../widgets/party-panel.js';
import { ruleView, ruleAct } from '../widgets/party-leave.js';
import { holdAct } from '../widgets/party-hold.js';
import { openFloatMenu, closeFloatMenu } from './float-menu.js';
import { answerWords } from './friends.js';
import { rejoinOf, rejoinOff, rejoinWord } from './hunts.js';
import { classLineOf, leadPressOf, nextStep } from './party-roster.js';
import { fullWords } from './party.js';
import { guideRows } from './party-guide.js';
import { figureHtml, faceHtml, lookOf } from './social-iron/figures.js';
import { artUrl, ask, attrsHtml, cardsOf, clearField, draw, footAct, footHtml, frameHtml, hoverAct, isShort, longName, patchField, roleName, settle, span, tabsHtml, tipped, typed } from './social-iron/parts.js';

const SEATS = 4;
/* where each hero stands: art px from its seat's middle, the side of the fire it is on, how near the fire's light is */
const STAND = Object.freeze([{ x: 86, dir: 'se', light: 0.6 }, { x: 278, dir: 'se', light: 1 }, { x: 522, dir: 'sw', light: -1 }, { x: 714, dir: 'sw', light: -0.6 }]);
/* the guide who stands at the camp: how tall its picture is, its frames, where its feet are in it (art px) */
const GUIDES = Object.freeze({ tracker: { size: 64, frames: 4, foot: 58 }, drillmaster: { size: 48, frames: 9, foot: 44 } });
const guideName = (id) => t(id === 'tracker' ? 'crew.guide_tracker' : 'crew.guide_drillmaster');

const SKELETON = frameHtml('so-party', { act: 'so-name', label: t('crew.player_name') },
  '<div class="so-p-party"><div class="so-camp"><i class="so-hall" aria-hidden="true"></i><i class="so-light" aria-hidden="true"></i><i class="so-fire" aria-hidden="true"></i>'
  + '<div class="so-guide-at"></div><div class="so-figs"></div><div class="so-bans"></div>'
  + '<div class="so-hots">' + Array.from({ length: SEATS }, (_, i) => '<span class="so-hot" data-hs-act="so-pick" data-i="' + i + '"></span>').join('') + '</div></div>'
  + '<div class="so-seats">' + Array.from({ length: SEATS }, (_, i) => '<div class="so-seat" data-hs-act="so-pick" data-i="' + i + '"><div class="so-seat-h"></div><div class="so-seat-b"></div><div class="so-seat-a"></div></div>').join('') + '</div>'
  + '<div class="so-low"><div class="so-set"></div><div class="so-guides"></div></div></div>'
  + '<div class="so-p-invites"><div class="so-letters"></div><div class="so-sent"></div></div>');

/* ── what the window reads ── */

/** The account's open heroes, by the seat each holds in party `p`. */
function ownSeats(ctx, cs, p) {
  const out = new Map(), all = ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [cs];
  for (const o of all) { const m = partyMembershipOf(o); if (p ? m && m.id === p.id : o === cs) out.set(p ? m.me : 0, o); }
  return out;
}

/** The party as it stands: its seats filled from the front, each { seat, name, level, role, look, own, player, words, tone, ... }. Pure over the sections. */
export function campOf(ctx, cs) {
  const p = partyMembershipOf(cs), own = ownSeats(ctx, cs, p), people = partyPeopleOf(cs), social = ctx.account && ctx.account.social;
  const r = p ? liveRoster(cs, rosterOf(cs)) : null, v = vitalsOf(cs), h = huntOf(cs), out = h && !h.ended;
  const members = r ? r.members : [{ seat: 0, name: nameOf(cs) || '', level: (levelOf(cs) || { level: null }).level, role: roleIdOf(cs), hunting: !!out, away: false, ended: null, hp: v.hp, hpMax: v.hpMax, mana: v.mana, manaMax: v.manaMax, staminaLowMs: null, eating: false, drinking: false }];
  const worn = new Map(p ? p.seats.map((s) => [s.seat, s]) : []);
  const seats = members.slice(0, SEATS).map((m) => {
    const mine = own.get(m.seat), who = people.get(m.seat), vit = mine ? vitalsOf(mine) : null, offline = !mine && (m.away || seatOffline(people, social, m.seat)), full = !!vit && !m.hunting && Number.isFinite(vit.hpMax);
    return { m, seat: m.seat, own: mine || null, id: who ? who.id : null, target: p ? seatPlayer(people, m, r.selfSeat) : null, name: m.name, level: m.level, role: m.role,
      look: mine ? lookOf(mine) : lookOf({ outfit: (worn.get(m.seat) || {}).outfit, role: m.role, weapon: (worn.get(m.seat) || {}).weapon, dye: (worn.get(m.seat) || {}).dye || (who && who.dye) }), player: mine ? null : (who && who.player) || null,
      hp: full ? vit.hp : m.hp, hpMax: full ? vit.hpMax : m.hpMax, mp: full ? vit.mana : m.mana, mpMax: full ? vit.manaMax : m.manaMax,
      stamina: vit ? vit.staminaMs : m.staminaLowMs, low: Number.isFinite(m.staminaLowMs), dim: offline || !!m.ended, state: stateOf(m, offline, !!mine && trainsNow(mine)) };
  });
  return { p, r, own, seats, people };
}

/** The heroes a Join brings, the invited one first: the order this page sends them in (bringOrder, the server seats the share and passes over one that can't come). `others`: the
    account's CharacterSessions. [] while the server says neither the share nor who is free. Pure. */
export function joinsOf(inv, cs, others) {
  if (inv.share === null || !inv.can) return [];
  return [cs, ...bringOrder(cs, others).slice(0, 3)].filter((o) => inv.can.includes(o.slot)).slice(0, inv.share);
}

export const END_WORDS = Object.freeze({ died: 'crew.st_died', stamina: 'crew.st_stamina', gold_out: 'crew.st_gold', bag_full: 'crew.st_bag', heals_out: 'crew.st_supplies', ammo_out: 'crew.st_supplies', runes_out: 'crew.st_supplies' });
/* a seat's state (one that left by its own press is simply in town, whether it left the hunt or joined the party since): its words, and 'live' in a hunt, 'warn' for one that ended badly */
function stateOf(m, offline, trains = false) {
  if (trains && !(m.ended && m.ended.why === 'died')) return { words: t('crew.st_training'), tone: 'live' };   // the server seats a hero at the yard in town, and one with no party as out hunting
  if (m.ended) {
    const climb = m.ended.why === 'died' ? runFallWords(m.ended.hunt) : null;
    return { words: climb ? climb.seat : m.ended.why === 'left' ? t('crew.st_town', { town: TOWN_NAME }) : t(END_WORDS[m.ended.why] || 'crew.st_home'), tone: ['left', 'gold_out'].includes(m.ended.why) ? '' : 'warn' };
  }
  if (offline) return { words: t(m.away ? 'crew.st_away' : 'crew.st_offline'), tone: '' };
  if (!m.hunting) return { words: t('crew.st_town', { town: TOWN_NAME }), tone: '' };
  return { words: t(m.eating ? 'crew.st_eating' : m.drinking ? 'crew.st_drinking' : 'crew.st_hunting'), tone: 'live' };
}

/** The players' cloths: one over each run of seats one player holds: { player, me, i, n, cloth }. A player the server does not name goes by the first hero. Pure. */
export function banners(seats) {
  const out = [], cloth = new Map();
  seats.forEach((s, i) => {
    const key = s.own ? 'me' : s.id || s.name, last = out[out.length - 1];
    if (last && last.key === key) { last.n++; last.names.push(s.name); return; }
    if (!cloth.has(key)) cloth.set(key, s.own ? 0 : 1 + [...cloth.keys()].filter((k) => k !== 'me').length % 3);
    out.push({ key, me: !!s.own, i, n: 1, names: [s.name], cloth: cloth.get(key), player: s.own ? t('crew.you') : s.player || s.name, target: s.own ? null : s.target });
  });
  return out;
}

/* ── the camp ── */

function campHtml(c, card, lead) {
  const bans = banners(c.seats);
  return bans.map((b) => {
    const crown = lead >= b.i && lead < b.i + b.n && c.seats.length > 1;
    return '<span class="so-ban"' + attrsHtml({ 'data-n': b.n, 'data-cloth': b.cloth, 'data-at': b.i, ...card('ban' + b.i, { name: b.player, sub: t(crown ? 'crew.player_leader' : 'crew.player'), rows: [[t('crew.in_party'), b.names.join(', ')]] }) })
      + '><b class="' + longName(b.player, 12).trim() + '">' + (crown ? '<i class="so-sewn"></i>' : '') + '<span>' + esc(b.player) + '</span></b></span>';
  }).join('');
}

function figuresHtml(c, ghosts) {
  return STAND.map((s, i) => {
    const m = c.seats[i], at = ' style="left:' + (s.x - 128) + 'px"';
    if (!m) return ghosts[i] ? '<span class="so-fig is-ghost"' + at + '>' + figureHtml(lookOf({ role: ghosts[i] }), { dir: s.dir, still: true }) + '</span>' : '';
    return '<span class="so-fig' + (m.dim ? ' is-dim' : '') + '"' + at + '><i class="so-shade" data-i="' + i + '"></i>' + figureHtml(m.look, { dir: s.dir, light: m.dim ? 0 : s.light, still: m.dim }) + '</span>';
  }).join('');
}

/* ── the guide: hired in shares, and standing at the camp once hired ── */

function guideOfParty(ctx, cs, c) {
  if (!c.p || c.seats.length < 2) return null;
  askGuide(ctx.account, cs, false, () => { if (typeof ctx.refresh === 'function') ctx.refresh('hunt-party'); });
  const g = guideOf(cs), q = g.q;
  return !q || (g.off && g.why === 'not_open') || (q.state === 'none' && q.why === 'party_hunting') ? null : { q, rows: guideRows(cs, g) };
}
const gainRow = (g, n) => (g.luckPm ? [t('crew.guide_luck'), '+' + whole(g.luckPm * n / 10) + '%'] : [t('crew.guide_xp'), '+' + whole(g.xpPm * n / 10) + '%']);

/** The same bonus read as one phrase after its number (Portuguese and Polish decline it there). */
const gainWords = (g) => t(g.luckPm ? 'crew.guide_luck_of' : 'crew.guide_xp_of');

function guideCard(q, g) {
  const n = g.guide === q.guide && q.state !== 'none' ? q.shares : 0, [what, now] = gainRow(g, Math.max(1, n));
  return { name: guideName(g.guide), sub: t('crew.guide'), rows: [[n ? what : t('crew.per_share', { what }), now, 'gain'],
    n ? [t('crew.shares'), n + '/' + q.shareMax] : [t('crew.most'), t('crew.most_v', { n: q.shareMax, pct: gainRow(g, q.shareMax)[1] })],
    [t('crew.applies'), t('crew.applies_v')], [t('crew.duration'), t(q.state === 'out' ? 'crew.this_hunt' : 'crew.next_rare_hunt')], [t('crew.paid_by'), t('crew.paid_by_v')]],
  lines: [t(g.luckPm ? 'crew.guide_note_luck' : 'crew.guide_note_xp'), q.state !== 'out' && n < q.shareMax ? t('crew.guide_note_price') : '', t('crew.guide_note_refund')].filter(Boolean) };
}

function guidesHtml(g, sc, card) {
  const { q, rows } = g, held = q.state !== 'none';
  return IK.sec(t('crew.guides')) + rows.map((x) => {
    const d = q.guides.find((y) => y.guide === x.id), n = x.mine ? q.shares : 0, what = gainWords(d), now = gainRow(d, Math.max(1, n))[1], at = card('guide-' + x.id, guideCard(q, d));
    const press = q.state === 'out' ? '<b class="so-gd-done">' + esc(t('crew.on_this_hunt')) + '</b>' : q.why === 'guide_full' ? '<b class="so-gd-done">' + esc(t('crew.shares_full')) + '</b>'
      : q.fee === null ? '' : IK.btn(x.mine ? t('crew.guide_add', { price: gold(q.fee) }) : t('crew.guide_hire', { guide: guideName(x.id), price: gold(q.fee) }), { act: 'so-guide', off: sc.pending || !!x.off, attrs: { 'data-guide': x.id, 'data-off-why': x.off || null, title: x.off || null } });
    return '<div class="so-gd">' + IK.sock({ icon: artUrl('guide-' + x.id), attrs: at }) + tipped(at, '<b>' + esc(guideName(x.id)) + (n ? '<i class="so-pips">' + Array.from({ length: q.shareMax }, (_, i) => '<i' + (i < n ? ' class="is-on"' : '') + '></i>').join('') + '</i>' : '') + '</b><small><em>' + esc(now) + '</em> ' + esc(n ? what : t('crew.per_share', { what })) + '</small>', 'so-gd-t') + press + '</div>'
      + (held && q.paid.length ? IK.row(t('crew.bought_by'), q.paid.map((b) => b.name + ' ×' + b.n).join(', ')) : '')
      + (held && q.state !== 'out' ? IK.row(t('crew.duration'), t('crew.next_rare_hunt')) : '');
  }).join('');
}

/* ── a seat's plate ── */

const meter = (kind, now, most) => (Number.isFinite(now) && Number.isFinite(most) && most > 0 ? IK.bar(kind, now / most, whole(now) + ' / ' + whole(most)) : '<div class="so-nobar"></div>');

/* the plate's one press: what this hero can be asked now; `quiet`: shown while the plate is picked or under the pointer */
function seatPress(ctx, cs, c, s, sc) {
  const back = s.own && c.p ? fallenOf(ctx.account, cs).find((x) => x.cs === s.own) : null, off = sc.pending;
  if (back) return { html: IK.btn(t('crew.rejoin'), { act: 'so-rejoin', off: off || !back.back, attrs: { 'data-slot': back.slot } }), quiet: false };
  if (!c.p) return null;
  const r = c.r, all = c.own.size === r.members.length && r.members.length > 1, plan = companyPlanOf(cs);
  const slots = new Map([...c.own].map(([seat, o]) => [seat, o.slot])), lead = leadPressOf(r, s.m, all, slots), kick = r.isLeader && s.seat !== r.selfSeat;
  if (lead) {
    return { quiet: true, html: IK.btn(t('crew.promote'), { act: lead.act, off, attrs: { 'data-slot': lead.slot, 'data-seat': lead.seat } })
      + (kick ? '<button type="button" class="so-more" data-hs-act="so-menu" aria-label="' + esc(t('crew.actions')) + '" title="' + esc(t('crew.actions')) + '"></button>' : '') };
  }
  if (all && plan && plan.leadPinned && s.seat === r.leaderSeat && !r.anyHunting) return { quiet: false, html: IK.btn(t('crew.lead_reset'), { act: 'lead-unpin', off, attrs: { title: t('crew.lead_reset_tip') } }) };
  return kick ? { quiet: true, html: IK.btn(t('crew.remove'), { act: 'so-kick', off, attrs: { 'data-seat': s.seat } }) } : null;
}

/* on a computer the party's bars and stamina stand beside this window the whole time, in its own panel (widgets/party-panel.js): the plate says who, not how (Tyler, 2026-12-31) */
function patchSeat(el, ctx, cs, c, i, sc, card, open) {
  const s = c.seats[i], [head, bars, acts] = ['.so-seat-h', '.so-seat-b', '.so-seat-a'].map((q) => el.querySelector(q));
  cls(el, 'is-empty', !s);
  attr(el, 'data-cloth', s && c.p ? String(open.cloth.get(i)) : null);
  markPlayer(el, s ? s.target : null);
  if (!s) {
    const w = open.at(i - c.seats.length);
    draw(head, '<b class="so-seat-n' + longName(w.name, 12) + '"><span>' + esc(w.name) + '</span></b>' + (w.sub ? '<span class="so-seat-r"><span>' + esc(w.sub) + '</span></span>' : ''));
    draw(bars, '');
    draw(acts, w.press || '');
    cls(acts, 'is-quiet', false);   // the hero who left this seat may have had a press shown only under the pointer
    return;
  }
  const lead = c.p && s.seat === c.r.leaderSeat && c.seats.length > 1;
  /* a name with no room beside the Level has its line to itself: the Level of every seat goes to the one under it, before the role (T33, T59).
     The state stands whole: a role with no room beside it is left to the figure's card, never cut (iron-social.css .so-seat-i) */
  const long = longName(s.name, 12), under = c.seats.some((x) => x.name.length > (c.p && x.seat === c.r.leaderSeat ? 6 : 9)), level = s.level === null ? '' : '<span class="so-seat-l"><i>' + esc(t(under ? 'crew.lv' : 'crew.level')) + '</i>' + s.level + '</span>';
  draw(head, '<b class="so-seat-n' + long + '"><span>' + esc(s.name) + '</span>' + (lead ? '<i class="so-crown"' + attrsHtml(card('lead', { name: t('social.party_leader'), lines: [t('crew.leader_tip')] })) + '></i>' : '')
    + (under ? '' : level) + '</b><span class="so-seat-r"><span class="so-seat-i">' + (under ? level + ' ' : '') + '<span>' + esc(roleName(s.role)) + '</span></span><b' + (s.state.tone ? ' class="is-' + s.state.tone + '"' : '') + '>' + esc(s.state.words) + '</b></span>');
  draw(bars, c.p && !phoneLook(ctx.doc) ? '' : meter('hp', s.hp, s.hpMax) + meter('mp', s.mp, s.mpMax) + (Number.isFinite(s.stamina) ? '<span class="so-seat-r is-st"><span>' + esc(t('crew.stamina')) + '</span><b' + (s.low ? ' class="is-warn"' : '') + '>' + esc(span(s.stamina)) + '</b></span>' : ''));
  const tag = open.leaves.get(s.name), press = tag ? null : seatPress(ctx, cs, c, s, sc);
  draw(acts, tag ? '<span class="so-goes">' + esc(tag) + '</span>' : press ? press.html : '');
  cls(acts, 'is-quiet', !!press && press.quiet);
}

/* Cancel Invitation, where the server says this account may take that invitation back (1706-party-invite-cancel.sql); else null */
function cancelPress(c, name, sc, label) {
  const i = c.p && c.p.asked.find((x) => x.name === name && x.can);
  return i ? IK.btn(label || t('party.ask_cancel'), { act: 'so-unask', off: sc.pending, attrs: { 'data-invite': i.id, 'aria-label': t('party.ask_cancel') } }) : null;
}

/* the seats nobody holds: an invited player, a hero to recruit, or an open slot with its Invite */
function openSeats(ctx, cs, c, sc) {
  const asked = (c.p && c.p.invited) || [], lone = !c.p && (ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [cs]).length < 2;
  const rec = lone ? recruitsOf(cs) : null, room = asked.length ? friendRoomOf(ctx.account, cs) : null, leaves = new Map();
  if (room && room.full) room.names.forEach((n, i) => leaves.set(n, t(i < room.sure ? 'crew.leaves_when' : 'crew.may_leave_when', { name: asked[0] })));
  const cloth = new Map();
  for (const b of banners(c.seats)) for (let i = b.i; i < b.i + b.n; i++) cloth.set(i, b.cloth);
  return { rec, leaves, cloth, at: (k) => (asked[k] ? { name: asked[k], sub: t('crew.invited'), press: cancelPress(c, asked[k], sc) }
    : rec && k < rec.slots.length ? { name: t('crew.recruit'), sub: rec.ready ? '' : t('crew.unlocks', { n: rec.at }), press: rec.ready ? IK.btn(t('crew.recruit_go'), { attrs: { 'data-hs-goto': gotoKey(targetOf({ kind: 'recruits' })) } }) : '' }
      : { name: t('crew.open_slot'), press: IK.btn(t('social.invite'), { act: 'so-who', off: sc.pending }) }) };
}

/* ── party settings ── */

const setRow = (label, html, o = '') => '<div class="so-row' + o + '"><span>' + label + '</span>' + html + '</div>';

/* A choice: the leader's presses, or for every other hero the one that stands, read as a value (a press that is off can't show it is the picked one). */
const choiceHtml = (mine, off, picks) => (mine ? '<span class="so-seg">' + picks.map((o) => IK.btn(o.label, { act: o.act, sel: o.on, off, attrs: o.seat === undefined ? {} : { 'data-seat': o.seat } })).join('') + '</span>'
  : '<b>' + esc((picks.find((o) => o.on) || { label: '' }).label) + '</b>');

/* `short`: the Settings tab, which has room for the ground too; beside the guides the two choices take its line (1913), and Hunts names it */
function settingsHtml(c, sc, card, short) {
  const r = c.r, rule = ruleView(r), hold = r.hold, off = sc.pending, who = rule.leader || '';
  let h = IK.sec(t('crew.settings'));
  for (const v of [rule, ruleView(r, 'fall')]) {
    if (!v.show) continue;
    const down = v.id === 'fall', word = t(down ? 'crew.down' : 'crew.rule'), act = down ? 'fall-' : 'rule-';
    const name = tipped(card(down ? 'down' : 'rule', { name: word, sub: v.isLeader ? t('crew.set_by_leader') : t('crew.set_by', { name: who }), lines: [t('crew.rule_on'), t('crew.rule_home'), t(down ? 'crew.down_also' : 'crew.rule_also'), t('crew.rule_alone')] }), esc(word));
    const pick = choiceHtml(v.isLeader, off, [{ act: act + 'hunt-on', label: t('crew.rule_on_l'), on: !v.together }, { act: act + 'all-home', label: t('crew.rule_home_l'), on: v.together }]);
    h += v.isLeader ? setRow(name, '', ' is-head') + setRow('', pick, ' is-pick') : setRow(name, pick);
  }
  if (hold && hold.show) {
    h += setRow(esc(t('crew.tanking')), choiceHtml(hold.isLeader, off, [{ act: 'hold-turns', label: t('crew.take_turns'), on: !hold.one }].concat(hold.tanks.map((x) => ({ act: 'hold-seat', label: x.name, on: x.on, seat: x.seat })))))
      + (hold.warn ? '<p class="so-warn">' + esc(hold.warn) + '</p>' : '');
  }
  if (c.p.hunt && (short || !ruleView(r, 'fall').show)) h += setRow(esc(t(r.anyHunting ? 'crew.ground' : 'crew.last_hunt')), '<b>' + esc(huntName(c.p.hunt)) + '</b>');
  if (c.p.huntRisk) h += setRow(esc(t('depth.limit')), '<b>' + esc(limitWord({ risk: c.p.huntRisk })) + '</b>');
  return h;
}

/* a hero with nobody beside it: who is on to ask */
function friendsHtml(ctx, cs, sc) {
  const list = canAsk(ctx, cs).friends.slice(0, 3), asked = new Set((partyMembershipOf(cs) || {}).invited || []);
  return IK.sec(t('crew.friends_online')) + (list.length ? list.map((f) => setRow('<b>' + esc(f.name) + '</b>', asked.has(f.name) ? '<i>' + esc(t('crew.invited')) + '</i>'
    : IK.btn(t('social.invite'), { act: 'so-ask', off: sc.pending, attrs: { 'data-id': f.id } }))).join('') : '<p class="so-none">' + esc(t('crew.no_friends_online')) + '</p>');
}

/** Who this hero may ask in: the account's own heroes who can come (`own`), and the friends online who sit elsewhere (`friends`). Pure over the sections. */
export function canAsk(ctx, cs) {
  const social = ctx.account && ctx.account.social, list = social && social.friends ? social.friends.friends() : [], here = new Set([...partyPeopleOf(cs).values()].map((x) => x.id));
  const all = ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [];
  return { own: all.filter((o) => o !== cs && o.status !== 'closed' && bringable(o, cs)), friends: list.filter((f) => f.online && !here.has(f.id)) };
}

/* ── invitations ── */

function letterHtml(ctx, cs, c, i, sc) {
  const band = (i.hunt && HUNT_INDEX[i.hunt] || {}).band;
  const all = ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [cs], come = joinsOf(i, cs, all), bar = i.bar === 'party_full' ? t('crew.party_full') : i.bar ? refusalWords(i.bar, 'party_join') : '';
  const leaves = joinHomeOf(ctx.account, cs).length ? 'crew.leaves_hunt' : c.p && c.seats.some((s) => !s.own) ? 'crew.leaves_party' : null;
  /* a short name stands under its picture; with a long one they are a line of their own ("Ada ThornCorra", town review 2026-12-23 T127) */
  const names = come.map((o) => nameOf(o) || ''), apart = names.some((n) => n.length > 7);
  const line = (k, v, o = '') => '<p class="so-l-r' + o + '"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></p>';
  /* a hunt under way names its ground alone, clear of the seal, and its Depth Limit (1911-party-hunt-risk.sql); a letter with no room for both drops the faces, never the names */
  return '<article class="so-letter' + (i.risk ? ' is-told' : '') + (apart ? ' is-apart' : '') + (apart && (i.risk || come.length > 2) ? ' is-full' : '') + '"><h4>' + esc(t('crew.invitation')) + '</h4><h3>' + esc(i.from) + '</h3>' + (i.hunt ? (i.risk ? '<p class="so-l-r"><b>' + esc(huntName(i.hunt)) + '</b></p>' : line(t('crew.last_hunt'), huntName(i.hunt))) : '') + (i.risk ? line(t('depth.limit'), limitWord({ risk: i.risk }), i.risk === 'bold' ? ' is-warn' : '') : '') + (band ? line(t('crew.rec_level'), band[0] + '–' + band[1]) : '')
    + '<hr>' + (come.length ? '<h4>' + esc(t('crew.joining')) + '</h4><div class="so-l-faces">' + come.map((o, n) => '<span><i class="so-l-f">' + faceHtml(lookOf(o)) + '</i>' + (apart ? '' : esc(names[n])) + '</span>').join('') + '</div>'
      + (apart ? '<p class="so-l-names">' + names.map((n) => '<span>' + esc(n) + '</span>').join(', ') + '</p>' : '') : '')
    + (bar ? '<p class="so-l-bar">' + esc(bar) + '</p>' : leaves ? line(t('crew.on_joining'), t(leaves), ' is-warn') : '')
    + '<div class="so-l-acts">' + IK.btn(t('crew.join'), { act: 'accept', primary: true, off: sc.pending || !!bar, attrs: { 'data-invite': i.id, title: bar || null, 'data-off-why': bar || null } }) + IK.btn(t('controls.decline'), { act: 'decline', off: sc.pending, attrs: { 'data-invite': i.id } }) + '</div></article>';
}

/* ── the foot ── */

function bonusHtml(c, card, cs) {
  if (c.seats.length < 2 || !(PAY.partyPay > 1)) return '';
  const pct = (f) => '+' + Math.round((f - 1) * 100) + '%', two = banners(c.seats).length > 1, friend = two && PAY.friendPay > 0 ? 1 + PAY.friendPay : 0;
  const bit = (key, name, f, lines) => tipped(card(key, { name, sub: t(key === 'bonus' ? 'crew.bonus_who' : 'crew.coop_who'), rows: [[t('hud.an_level_xp'), pct(f), 'gain'], ...(key === 'bonus' && !two ? [[t('crew.coop'), t('party.coop_needs')]] : [])], lines }), esc(name) + ' <b>' + esc(t('crew.bonus_v', { pct: pct(f) })) + '</b>', 'so-bonus');
  return '<span class="so-bonuses">' + bit('bonus', t('crew.bonus'), PAY.partyPay, [t('crew.bonus_when'), t('crew.bonus_not'), c.p && classLineOf(c.p, c.r, cs) ? t('party.depth_tip') : ''].filter(Boolean)) + (friend ? bit('coop', t('crew.coop'), friend, [t('crew.coop_when')]) : '') + '</span>';
}

const OUT = (ctx, cs) => { const o = partyOutOf(ctx.account, cs); return o ? o.own : []; };

/* the ground is this account's to choose: the leader is its hero, on screen or not (Hunts starts the party from any of them) */
const ownLead = (c) => c.r.isLeader || c.own.has(c.r.leaderSeat);

/** The foot's presses, `c` campOf. Pure over the sections. */
export function pressesHtml(ctx, cs, c, sc) {
  const off = sc.pending, p = c.p, out = OUT(ctx, cs), h = huntOf(cs), back = rejoinOf(p, h && !h.ended ? h : null), press = (act, word, why, o = {}) => IK.btn(word, { act, off: off || !!why, attrs: { title: why || null, 'data-off-why': why || null }, ...o });
  /* a member of another player's party reads in town what it waits for: the ground is the leader's pick */
  /* the hunt's own bar has Leave Hunt while the hero on screen hunts: here it is for the ones still out when that hero is not */
  const left = !phoneLook(ctx.doc) && !!h && !h.ended;
  return (p && !ownLead(c) && !c.r.anyHunting ? '<span class="so-say">' + esc(nextStep(p, c.r)) + '</span>' : '') + (p && out.length && !left ? press('so-home', t('crew.leave_hunt')) : '')
    + (p ? press('so-leave', t('crew.leave'), leaveOff(c.r)) : '') + (p && c.r.isLeader ? press('so-disband', t('crew.disband'), disbandOff(c.r)) : '')
    + (back ? press('party-hunts', t(rejoinWord(p) === 'hunts.join' ? 'crew.join_hunt' : 'crew.rejoin'), rejoinOff(back), { primary: true })
      : (p ? ownLead(c) && !c.r.anyHunting : !(h && !h.ended)) ? press('party-hunts', t('crew.choose_ground'), '', { primary: true }) : '');
}

/** Draw the Party window into its root (`sc`: ./party.js's scratch, `tab` the tab that stands). */
export function patchIron(root, ctx, sc, tab) {
  if (!root.querySelector('.so-camp')) root.innerHTML = SKELETON;
  const $ = (q) => root.querySelector(q), cs = ctx.character, inv = invitesOf(cs) || [], c = campOf(ctx, cs), card = cardsOf(root);
  const short = isShort(root, ctx), at = tab === 'invites' ? 'invites' : short && tab === 'more' ? 'more' : 'party', asked = (c.p && c.p.invited) || [];
  /* the settings are the Party Settings key's, over the party's cards on every screen of a computer; a phone has them here alone */
  const many = c.seats.length > 1, sets = many && phoneLook(ctx.doc), g = guideOfParty(ctx, cs, c), more = !many ? 'crew.friends_online' : sets ? 'crew.settings_tab' : g ? 'crew.guides' : '';
  draw($('.so-tabs'), tabsHtml([['party', t(phoneLook(ctx.doc) ? 'social.party' : 'crew.members')], ...(short && more ? [['more', t(more)]] : []), ['invites', t('crew.invitations'), inv.length]], at, 'party-tab'));
  patchField(root, IK.btn(t('social.invite'), { act: 'so-name', off: sc.pending }), fullWords(ctx.account, cs, t('crew.room_made')));
  const foot = (own, idle) => draw($('.so-foot'), footHtml(sc, own, idle));
  if (at === 'invites') {
    draw($('.so-letters'), inv.length ? inv.map((i) => letterHtml(ctx, cs, c, i, sc)).join('') : '<p class="so-none">' + esc(t('crew.no_invitations')) + '</p>');
    draw($('.so-sent'), IK.sec(t('crew.sent_invitations')) + (asked.length ? asked.map((n) => { const press = cancelPress(c, n, sc, t('controls.cancel')); return press ? setRow('<b class="' + longName(n, 12).trim() + '">' + esc(n) + '</b>', press) : IK.row(n, t('crew.awaiting'), { sub: true }); }).join('') : '<p class="so-none">' + esc(t('crew.none_sent')) + '</p>'));
    foot('');
    settle(root, ctx, at);
    return;
  }
  const lead = c.p ? c.seats.findIndex((s) => s.seat === c.r.leaderSeat) : 0, open = openSeats(ctx, cs, c, sc);
  draw($('.so-bans'), campHtml(c, card, lead));
  root.querySelectorAll('.so-ban').forEach((el) => { const b = banners(c.seats).find((x) => String(x.i) === el.getAttribute('data-at')); markPlayer(el, b ? b.target : null); });
  draw($('.so-figs'), figuresHtml(c, open.rec ? ghostsOf(open.rec, c.seats.length) : []));
  const hired = g && g.q.state !== 'none' && GUIDES[g.q.guide] ? g.q.guide : null;
  draw($('.so-guide-at'), hired ? '<i class="so-gfig" data-guide="' + hired + '"></i><span' + attrsHtml(card('camp-guide', guideCard(g.q, g.q.guides.find((x) => x.guide === hired)))) + '>' + esc(guideName(hired)) + '</span>' : '');
  const pick = c.seats.find((s) => s.seat === sc.pick) || c.seats.find((s) => c.p && s.seat !== c.r.selfSeat) || null;
  root.querySelectorAll('.so-seat').forEach((el, i) => { patchSeat(el, ctx, cs, c, i, sc, card, open); cls(el, 'is-on', !!pick && c.seats[i] === pick && c.seats.length > 1); });
  root.querySelectorAll('.so-hot').forEach((el, i) => { markPlayer(el, c.seats[i] ? c.seats[i].target : null); cls(el, 'is-on', !!pick && c.seats[i] === pick && c.seats.length > 1); cls(el, 'is-off', !c.seats[i]); });
  draw($('.so-set'), sets ? settingsHtml(c, sc, card, short) : many ? '' : friendsHtml(ctx, cs, sc));
  draw($('.so-guides'), g ? guidesHtml(g, sc, card) : '');
  cls($('.so-seats'), 'is-who', !!c.p && !phoneLook(ctx.doc));
  attr($('.so'), 'data-bare', many && !sets && !g ? '' : null);   // the camp and its plates are the whole page: the window is as tall as they are
  cls($('.so-low'), 'is-alone', !g || (many && !sets));   // one block alone takes the window's width (iron-social.css)
  foot(pressesHtml(ctx, cs, c, sc), bonusHtml(c, card, cs));
  settle(root, ctx, at);
}

/* the shapes of the heroes still to be recruited, by the weapon sets the server names (src/data/start-kit.js STARTER_SETS) */
const SET_ROLE = Object.freeze({ tank: 'tank', javelin: 'skirmisher', dual_axes: 'melee_dps', club: 'melee_dps', scythe: 'melee_dps', spirit_blades: 'melee_dps', mage: 'mage', grimoire: 'mage', ranger: 'ranger', healer: 'healer' });
function ghostsOf(rec, from) {
  const out = [];
  rec.slots.forEach((_, k) => { out[from + k] = SET_ROLE[rec.sets[k]] || 'tank'; });
  return out;
}

/* ── the presses ── */

/** One player's own menu entry, run from a press in this window: its answer is the window's line. */
function runEntry(ctx, sc, repaint, target, id) {
  const e = entriesFor(target, menuProvidersOf(ctx)).find((x) => x.id === id);
  if (!e || e.off || sc.pending) { sc.msg = e && e.off ? e.label : ''; repaint(); return; }
  runIntent(sc, repaint, () => Promise.resolve(e.run(target, { open: (w) => ctx.show(w) })).then((r) => ({ ok: true, said: answerWords(r, '') })), t('social.inviting'), (r) => r.said);
}

/* Invite on an open slot: the account's own heroes who can come, then the friends online */
function whoMenu(ctx, sc, repaint, el) {
  const who = canAsk(ctx, ctx.character), me = ctx.account && ctx.account.userId, box = el.getBoundingClientRect();
  const row = (kind, id, name, side) => '<button type="button" role="menuitem" class="hw-mi so-mi" data-hs-act="' + kind + '" data-id="' + esc(String(id)) + '">' + esc(name) + '<i>' + esc(side) + '</i></button>';
  const html = (who.own.length ? '<b class="hw-menu-title">' + esc(t('crew.your_heroes')) + '</b>' + who.own.map((o) => row('own', o.slot, nameOf(o) || '', roleName(roleIdOf(o)))).join('') : '')
    + '<b class="hw-menu-title">' + esc(t(who.friends.length ? 'crew.friends_online' : 'crew.no_friends_online')) + '</b>' + who.friends.map((f) => row('friend', f.id, f.name, f.doing && f.doing.hunt ? huntName(f.doing.hunt) : TOWN_NAME)).join('');
  openFloatMenu(ctx.doc, html, { x: box.left, y: box.bottom + 4 }, { label: t('social.invite'), onClose: () => {}, alive: () => el.isConnected || ctx.wm.isOpen('hunt-party'),
    onAct: (kind, ev, b) => {
      ev.stopPropagation();
      closeFloatMenu(ctx.doc);
      const id = b.getAttribute('data-id'), own = kind === 'own' ? who.own.find((o) => String(o.slot) === id) : null, f = own ? null : who.friends.find((x) => x.id === id);
      if (own) runEntry(ctx, sc, repaint, { kind: 'player', id: me, name: nameOf(own) || '', slot: own.slot }, 'party-invite');
      else if (f) runEntry(ctx, sc, repaint, { kind: 'player', id: f.id, name: f.name, slot: Number.isInteger(f.slot) ? f.slot : null }, 'party-invite');
    } });
}

/** The window's presses (`legacy`: ./party.js's own act, for the ones both drawings share). */
export function actIron(ctx, root, sc, action, ev, el, repaint, invite) {
  if (hoverAct(ctx, root, ev, el)) return true;
  if (action === 'so-name-key') { if (ev.type === 'keydown' && ev.key === 'Enter') { invite(typed(root), () => clearField(root)); return true; } return false; }
  if (ev.type !== 'click') return false;
  if (footAct(sc, action, repaint)) return true;
  const cs = ctx.character, c = campOf(ctx, cs), seatAt = (n) => c.seats.find((s) => s.seat === n);
  if (action === 'so-name') { invite(typed(root), () => clearField(root)); return true; }
  if (action === 'so-pick') { const s = c.seats[Number(el.getAttribute('data-i'))]; if (s) { sc.pick = s.seat; repaint(); } return true; }
  if (action === 'so-tip') return true;
  if (action === 'so-who') { whoMenu(ctx, sc, repaint, el); return true; }
  if (action === 'so-ask') {
    const f = canAsk(ctx, cs).friends.find((x) => x.id === el.getAttribute('data-id'));
    if (f) runEntry(ctx, sc, repaint, { kind: 'player', id: f.id, name: f.name, slot: Number.isInteger(f.slot) ? f.slot : null }, 'party-invite');
    return true;
  }
  if (action === 'so-unask') { runIntent(sc, repaint, () => cancelInvite(ctx.account, cs, el.getAttribute('data-invite')), t('heroes.sending'), () => t('party.ask_canceled'), cs); return true; }
  if (action === 'so-menu') { const at = el.getBoundingClientRect(), who = playerTargetOf(el); if (who) ctx.menu.open(who, { x: at.left, y: at.bottom + 4 }); return true; }
  if (action === 'so-kick') {
    const s = seatAt(Number(el.getAttribute('data-seat')));
    if (s) { ask(sc, 'kick' + s.seat, t('party.kick_ask', { name: s.name }), t('crew.remove_go'), () => runIntent(sc, repaint, () => afterLeave(ctx.account, cs, () => cs.kickSeat(s.seat)), t('widgets.removing'), () => t('crew.removed', { name: s.name }))); repaint(); }
    return true;
  }
  /* only the new leader can hand it back (town review, eleventh check) */
  if (action === 'lead-give') {
    const s = seatAt(Number(el.getAttribute('data-seat')));
    if (s) { ask(sc, 'lead' + s.seat, t('crew.promote_ask', { name: s.name }), t('crew.cl_promote'), () => runIntent(sc, repaint, () => giveLead(ctx.account, cs, s.seat), t('heroes.sending'), () => t('crew.lead_now', { name: s.name }), cs)); repaint(); }
    return true;
  }
  if (action === 'lead-pin' || action === 'lead-unpin') {
    const slot = action === 'lead-pin' ? Number(el.getAttribute('data-slot')) : null, s = c.seats.find((x) => x.own && x.own.slot === slot);
    if (slot === null || s) runIntent(sc, repaint, () => setPartyLead(ctx.account, cs, slot), t('heroes.sending'), () => (s ? t('crew.lead_now', { name: s.name }) : t('crew.lead_was_reset')), cs);
    return true;
  }
  if (action === 'so-home') {
    const who = andWords(OUT(ctx, cs).map((o) => nameOf(o) || ''));
    ask(sc, 'home', t('crew.home_ask', { who, town: TOWN_NAME }), t('crew.leave_hunt'), () => runIntent(sc, repaint, () => bringPartyHome(ctx.account, cs), t('widgets.leaving'), () => t('crew.home_done', { who, town: TOWN_NAME }), cs));
    repaint();
    return true;
  }
  if (action === 'so-leave') { ask(sc, 'leave', t('crew.leave_ask'), t('crew.leave'), () => runIntent(sc, repaint, () => leaveAndSay(ctx.account, cs), t('widgets.leaving'), (r) => r.said)); repaint(); return true; }
  if (action === 'so-disband') {
    const q = guideOf(cs).q, held = q && q.state !== 'none' ? q.guide : null;
    ask(sc, 'disband', held ? t('crew.disband_ask_guide', { guide: guideName(held) }) : t('crew.disband_ask'), t('controls.disband'), () => runIntent(sc, repaint, () => disbandParty(ctx.account, cs), t('widgets.disbanding'), () => t('widgets.party_disbanded')));
    repaint();
    return true;
  }
  if (action === 'so-guide') {
    const g = guideOf(cs), row = guideRows(cs, g).find((x) => x.id === el.getAttribute('data-guide'));
    if (!row || row.off || !g.q || g.q.fee === null) return true;
    const price = gold(g.q.fee), guide = guideName(row.id);
    ask(sc, 'guide:' + row.id, row.mine ? t('crew.add_ask', { price }) : t('crew.hire_ask', { guide, price }), t(row.mine ? 'crew.add_go' : 'crew.hire_go'),
      () => runIntent(sc, repaint, () => hireGuide(ctx.account, cs, row.id), t('sinks.guide_hiring'), () => t(row.mine ? 'crew.added' : 'crew.hired', { guide, price }), cs));
    repaint();
    return true;
  }
  if (action === 'so-rejoin') {
    const x = fallenOf(ctx.account, cs).find((f) => String(f.slot) === el.getAttribute('data-slot'));
    if (!x) return true;
    const way = wayBackOf(ctx.account, x.cs), first = rejoinAsk(ctx.account, x.cs, way), risk = rejoinRisk(ctx.account, x.cs, way);   // the Risk this confirm names, kept for its press
    const go = () => runIntent(sc, repaint, () => rejoinPress(ctx, x.cs, wayBackOf(ctx.account, x.cs), risk), t('death.going_back', { name: x.name }), (r) => rejoinedWords(x.cs, r), x.cs);
    if (first) { ask(sc, 'back:' + x.slot, first.words, t('crew.rejoin'), go); repaint(); } else go();
    return true;
  }
  if (holdAct(ctx, cs, sc, repaint, action, el, c.r ? c.r.hold : { show: false })) return true;
  if (c.r && ruleAct(ctx, cs, sc, repaint, action, c.r)) return true;
  if (action === 'party-hunts' && !c.p) { ctx.wm.goTo('hunts', { tab: null }); return true; }
  return false;
}

