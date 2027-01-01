// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/party-panel.js — THE PARTY BOARD (parity PP-01..PP-14),
// THE ONLY ROSTER (PARTY_SPEC §2).
//
// The roster is the character's party MEMBERSHIP (party-sections.js
// partyMembershipOf: works in town, every seat, who leads, who is away and how
// long its seat is kept), overlaid BY SEAT with the hunt's live numbers
// (hunt-sections.js partyOf: HP and mana, DPS / total, HPS / total, eating,
// targeted). A solo hunt has no membership: its party of one comes from partyOf.
// The role icon is the equipped WEAPON's (never the outfit). Peers' numbers come
// only from the sections the server projects into THIS character's envelope.
//
// Leave, Disband (leader) and Kick (leader, any row but its own, hunting or
// not) are ONE intent each from src/session/party-intents.js, run through
// runIntent: the buttons go off at once, the answer's words replace "Leaving…",
// and the roster changes only from the re-read envelopes. "DPS and HPS" shows
// only while somebody hunts.
//
// WHO HOLDS THE PACK (bug #59, Andy 10-22; Tyler 2026-10-22): with two or more
// tanks, each tank's row says when it holds ("Holding this lap", "Holds every
// lap", "Guards your healer" ...), from the live engine's world (live-engine.js
// tankTurns: the engine's own holderTank over the server's start point, judged
// at every commit), never a guess here; a seat in town, or no engine running,
// shows none. The leader's "Take turns | One tank holds" switch, the note under
// the roster and the weak-pick warning are ./party-hold.js.
//
// THE PARTY'S ONE RULE (1093-party-rule.sql): the leader's switch "If one comes
// home" under the roster, read-only on every other seat, and a seat in town while
// the party hunts on reads how its own hunt ended (./party-leave.js).
//
// IT KEEPS ONE SIZE (Tyler 2026-12-19: "the party window keeps growing and shrinking when things change"): a seat's state, a tank's turn, the
// press's answer and the own heroes' Leave each have a line that is there whether or not it says anything (hunt.css), so only a seat
// joining or leaving, a hero falling out of the party, or the player's own press, changes the panel's height.
//
// A FALLEN HERO STANDS UNDER THE SEATS UNTIL IT IS BACK (Tyler 2026-12-19, ../fallen.js): who killed it, what it does now, and Rejoin party,
// on its own screen and on every own hero of the party it fell out of.
//
// Built once; each member is a keyed row (src/render/paint.js rows), patched in
// place. The expand toggle and the intent scratch live on the panel element.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { ROLE_GLYPH } from '../../data/hunt-hud.js';
import { partyOf, liveHpOf, liveHeroOf, unitOfSeat } from '../../session/hunt-sections.js';
import { partyMembershipOf, partyPeopleOf } from '../../session/party-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { heroVitalsOf } from '../../session/character-sections.js';
import { recruitsOf } from '../../session/recruit-sections.js';
import { afterLeave, disbandParty, leaveParty } from '../../session/party-intents.js';
import { trainingSeats } from '../training-words.js';
import { runIntent, refusalWords } from '../intent-words.js';
import { ASK_STANDS_MS, asksFirst, askStands, askUpOf, holdAsks } from '../armed-ask.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { ironHud, drawnHud } from './iron-door.js';
import { short, whole } from '../../render/format.js';
import { glyphSvg } from '../launcher.js';
import { markPlayer } from '../context-menu.js';
import { hudSheet } from './iron-hud-sheet.js';
import { gaugeHtml, patchGauge, panelHtml, slainBy } from './bits.js';
import { turnWords, holdView, holdHtml, patchHold, holdAct } from './party-hold.js';
import { ruleHtml, ruleView, patchRule, ruleAct, keepsRow, seatEndWords, leaveOwnView, patchLeaveOwn, leaveOwnAct } from './party-leave.js';
import { ownPartyOut } from '../../session/party-home.js';
import { foldButtonHtml } from '../widget-move.js';
import { targetOf, patchParts } from '../goto.js';
import { foldOpen, setFold } from '../hud-folds.js';
import { fallenOf, seatKiller, wayBackOf, rejoinAsk, rejoinPress, rejoinedWords } from '../fallen.js';
import { t } from '../../render/player-text.js';

function memberHtml(glyphs, iron) {
  if (iron) return iron.ironMemberHtml(glyphs);
  return '<li class="hp-m">'
    + '<span class="hp-portrait" aria-hidden="true"></span>'
    + '<div class="hp-main">'
    + '<div class="hp-line"><b class="hp-name"></b>'
    + '<span class="hp-lead" role="img" aria-label="' + t('party.leader_mark') + '" title="' + t('party.leader_mark') + '" hidden>' + glyphSvg(glyphs, 'uiCrown') + '</span><span class="hp-lv"></span></div>'
    + '<div class="hp-line is-sub"><span class="hp-role"></span><span class="hp-state"></span>'
    + '<button type="button" class="hh-tool hp-kick" data-hs-act="kick" hidden>' + t('controls.remove') + '</button></div>'
    + '<p class="hp-turn"></p>'
    + gaugeHtml('hp', t('widgets.health')) + gaugeHtml('mana', t('widgets.mana'))
    + '<dl class="hp-stats"><dt title="' + t('widgets.dps_says') + '">DPS</dt><dd class="hp-dps"></dd><dt>' + t('widgets.total') + '</dt><dd class="hp-dealt"></dd>'
    + '<dt title="' + t('widgets.hps_says') + '">HPS</dt><dd class="hp-hps"></dd><dt>' + t('widgets.total') + '</dt><dd class="hp-healed"></dd></dl>'
    + '</div></li>';
}

function patchMember(el, m, party, glyphs) {
  const role = m.role && HUNT_ROLES[m.role];
  const portrait = el.querySelector('.hp-portrait'), card = el.classList.contains('is-card');
  if (card) drawnHud().patchIronMember(el, m, party.ctx, party.selfSeat);
  else if (portrait.getAttribute('data-role') !== String(m.role)) {
    portrait.innerHTML = glyphSvg(glyphs, ROLE_GLYPH[m.role] || 'uiPeople');
    attr(portrait, 'data-role', String(m.role));
  }
  text(el.querySelector('.hp-name'), m.name);
  text(el.querySelector('.hp-role'), role ? role.label : t('widgets.no_weapon'));
  attr(el.querySelector('.hp-role'), 'title', role ? role.label : null);
  text(el.querySelector('.hp-lv'), m.level === null ? '' : card ? String(m.level) : t('widgets.lv', { level: m.level }));
  /* the crown is the leader's alone, to a reader too (QA pass 16: every seat was read "Party leader", the crown hidden by its style only) */
  const lead = el.querySelector('.hp-lead'), { seen, leads } = seatSeen(m, party, card);
  cls(lead, 'is-on', leads);
  prop(lead, 'hidden', !leads);
  const words = seatWords(seen, !!party.offline && party.offline(m.seat));
  text(el.querySelector('.hp-state'), card && fellSeat(seen) ? drawnHud().slainWord() : words);
  cls(el, 'is-out', card && !m.hunting);
  /* WHY A MONSTER IS ON THIS HERO (Tyler 2026-12-06: mobs always go after the healer): the Targeted tag says it on hover */
  attr(el.querySelector('.hp-state'), 'title', stateWords(seen) === t('widgets.targeted') ? t('party.targeted_why') : words || null);
  text(el.querySelector('.hp-turn'), m.turn || '');
  attr(el.querySelector('.hp-turn'), 'title', m.turn || null);
  cls(el, 'has-turn', !!party.turns && !!m.role && !!HUNT_ROLES[m.role].tank);   // its line is kept while the hunt has turns at all
  cls(el.querySelector('.hp-turn'), 'is-holding', m.holdIn === 'every' || m.holdIn === 'now');
  cls(el, 'is-self', m.seat === party.selfSeat);
  cls(el, 'is-away', m.away);
  const kick = el.querySelector('.hp-kick');
  prop(kick, 'hidden', !party.canKick || m.seat === party.selfSeat);
  patchKick(kick, m, party.sc);
  if (card && askStands(party.sc, 'kick' + m.seat)) text(kick, t('hud.ir_remove_ask'));
  markPlayer(el, seatPlayer(party.people, m, party.selfSeat));
  patchGauge(el.querySelector('.is-hp'), m.hp, m.hpMax, seatFigures(m)[0]);
  patchGauge(el.querySelector('.is-mana'), m.mana, m.manaMax, seatFigures(m)[1]);
  text(el.querySelector('.hp-dps'), short(m.dps));
  text(el.querySelector('.hp-hps'), short(m.hps));
  if (card) return;   // the card says the totals on hover (iron-party.js)
  text(el.querySelector('.hp-dealt'), short(m.dealt));
  text(el.querySelector('.hp-healed'), short(m.healed));
}

/** A seat's player-menu target (src/shell/context-menu.js): the server's account id and hero slot (`party_people`), so Message, Add
    friend, Block and Inspect reach THAT hero and Invite to party sees the seat taken; the viewer's own seat none. Pure; exported for
    tests/party-ui.mjs and the Party window's roster (party-roster.js). */
export function seatPlayer(people, m, selfSeat) {
  if (m.seat === selfSeat) return null;
  const p = people && people.get(m.seat);
  return p ? { id: p.id, name: m.name, slot: p.slot } : { name: m.name };
}

/** The seat as its line says it: { seen, leads }. On the new cards (`card`) a hero hunting alone leads nobody, and every blow is meant for it, so it wears
    no crown and no Targeted (town review 2026-12-23: a lone hero at the training yard had both). Pure. */
export function seatSeen(m, party, card) {
  const lone = card && party.roster.members.length < 2;
  return { seen: lone ? Object.assign({}, m, { aggro: false }) : m, leads: !lone && m.seat === party.leaderSeat };
}

/** A SEAT'S WORDS WITH ITS PLAYER'S PRESENCE (friends playthrough 2026-12-13 F20: no online or offline mark for a friend): stateWords, then "Offline"
    for a seat whose player the friends list says is offline (`off`). An away seat says it already. Pure. */
export function seatWords(m, off) {
  const w = stateWords(m);
  return off && !m.away ? [w, t('party.offline')].filter(Boolean).join(' · ') : w;
}
/** Is the player in `seat` offline, by the account's friends list (the server's presence; social/friends.js)? Only a friend's presence is known: false else. */
export function seatOffline(people, social, seat) {
  const p = people && people.get(seat), list = social && social.friends && typeof social.friends.friends === 'function' ? social.friends.friends() : [];
  const f = p ? list.find((x) => x.id === p.id) : null;
  return !!f && f.online === false;
}

/** A SEAT WHOSE HERO WAS SLAIN, the killer known yet or not (a climb's fall is no death: party-leave.js seatEndWords). Its card under ?ui=iron reads "Slain",
    as an own hero's under Your Heroes does, and the killer is its hover: the whole line fell under the bars (hunting review 2026-12-23, H144). Pure. */
export const fellSeat = (m) => !!m.killer || (!!m.ended && m.ended.why === 'died' && seatEndWords('died', m.ended.hunt) === t('party.seat_died'));

/* "Away, seat kept 7 min" (the server's seat_ms, whole minutes up); else what the hunt says it is doing. Exported for tests/party-ui.mjs (PR-4). */
export function stateWords(m) {
  /* the party hunts on and this seat came home: how its own hunt ended (the server's), before anything else it is */
  if (m.killer) return slainBy(m.killer, 'death.killed');
  if (m.training) return t('hud.an_tab_training');   // an own hero at the Training Yard (trainingSeats)
  if (m.ended) return seatEndWords(m.ended.why, m.ended.hunt);
  /* a friend's seat is kept two days (1587-friends-stay-grouped.sql): the minutes are said in the last hour only, when they matter */
  if (m.away) return m.seatMs === null ? t('widgets.away') : m.seatMs > 3600000 ? t('widgets.away_seat_kept')
    : t('widgets.away_seat_kept_min', { x: Math.max(1, Math.ceil(m.seatMs / 60000)) });
  /* The server says a seat's stamina only once it is low: their hunt ends with it, and the ticked boxes with theirs. */
  if (Number.isFinite(m.staminaLowMs)) return t('widgets.stamina_min', { x: Math.max(1, Math.ceil(m.staminaLowMs / 60000)) });
  if (m.eating) return t('widgets.eating');
  if (m.drinking) return t('widgets.drinking');
  if (m.aggro) return t('widgets.targeted');
  return m.hunting ? '' : t('widgets.in_town');
}

/* The live engine's tank turns for this character's hunt (null: no engine, or it runs no world). */
const turnsOf = (cs) => cs?.live?.tankTurns?.() ?? null;

const NO_HUNT = { mana: null, manaMax: null, dps: null, dealt: null, hps: null, healed: null, eating: false, drinking: false, aggro: false };

/**
 * The roster: the membership's seats overlaid with the hunt's member by seat, or (a solo hunt, no
 * membership) the hunt's party of one. { members, leaderSeat, selfSeat, isLeader, inParty, anyHunting, holdSeat,
 * pullSeat (the seat of the hunt's pull leader, hunt-sections.js partyOf `leader`; null in town), together (the party's rule),
 * invited (the names the party has asked) }.
 * Pure; exported for tests/party-ui.mjs.
 */
export function rosterOf(cs) {
  const p = partyMembershipOf(cs);
  const h = partyOf(cs);
  const bySeat = new Map(h ? h.members.map((m) => [m.seat, m]) : []);
  const pullSeat = h && Number.isInteger(h.leader) ? (h.members.find((m) => m.unit === h.leader) || {}).seat ?? null : null;
  if (p) {
    const members = p.seats.map((s) => {
      const live = s.hunting ? bySeat.get(s.seat) : null;
      return Object.assign({}, NO_HUNT, live || {}, {
        seat: s.seat, name: s.name, level: s.level, role: s.role, hunting: s.hunting, away: s.away, seatMs: s.seatMs, staminaLowMs: s.staminaLowMs, ended: s.ended,
        hp: live ? live.hp : s.hp, hpMax: live ? live.hpMax : s.hpMax,
      });
    });
    return { members, leaderSeat: p.leader, selfSeat: p.me, isLeader: p.isLeader, inParty: true, anyHunting: p.anyHunting, holdSeat: p.holdSeat, pullSeat,
      together: p.leaveTogether, fall: p.fallTogether, invited: p.invited };
  }
  if (!h) return { members: [], leaderSeat: null, selfSeat: null, isLeader: false, inParty: false, anyHunting: false, holdSeat: null, pullSeat: null, together: null, fall: null, invited: null };
  const members = h.members.map((m) => Object.assign({}, m, { hunting: true, away: false, seatMs: null }));
  return { members, leaderSeat: h.leaderSeat, selfSeat: h.selfSeat, isLeader: false, inParty: false, anyHunting: true, holdSeat: null, pullSeat, together: null, fall: null, invited: null };
}

/** The roster with each hunting member's HP as the live timeline plays it (hunt-sections.js liveHpOf: the
    bar over its head), and its mana and what it is doing as the prediction plays them (liveHeroOf), never the last commit's
    (before the first save the prediction's own seats name the units: unitOfSeat). The viewed character's own seat reads its Level, HP and
    mana from heroVitalsOf, the one reader the HUD and the Character tab share (r09). A hunting tank's row
    carries its turn at holding the pack (`holdIn`, `turn`) once the hunt has two or more tanks (by its unit:
    a seat in town has none), and the roster the hold switch's view (`hold`, party-hold.js holdView).
    Exported for tests/party-ui.mjs. */
export function liveRoster(cs, r) {
  const all = turnsOf(cs);
  const turns = all && all.size > 1 ? all : null;   // a lone tank always holds: nothing to explain
  const healer = r.members.some((m) => m.role === 'healer');
  const members = r.members.map((was) => {
    const unit = was.hunting ? unitOfSeat(cs, was.unit, was.seat) : was.unit;
    const row = { ...was, unit, ...liveHeroOf(cs, unit) };
    const holdIn = turns?.get(unit);
    const m = holdIn === undefined ? row : { ...row, holdIn, turn: turnWords(holdIn, healer) };
    if (m.seat === r.selfSeat) {
      const v = heroVitalsOf(cs);
      return Object.assign({}, m, { level: v.level, hp: v.hp, hpMax: v.hpMax, mana: v.mana, manaMax: v.manaMax });
    }
    const live = m.hunting ? liveHpOf(cs, m.unit, m.hpMax) : null;
    return live ? Object.assign({}, m, { hp: live.hp, hpMax: live.maxHp }) : m;
  });
  return Object.assign({}, r, { members, hold: holdView(Object.assign({}, r, { members }), turns) });
}

/** Leave Party, and who went: with another hero of the player's still seated (out hunting with the friend), the answer names the one that left (audit 92). */
export async function leaveAndSay(account, cs) {
  const seats = [...partyPeopleOf(cs).values()].filter((x) => x.id === account.userId).length, name = nameOf(cs);
  const r = await leaveParty(account, cs);
  if (!r || !r.ok) return r;
  return { ...r, said: name && seats > 1 && seats > (r.left || []).length ? t('shell.left_the_party', { name }) : t('widgets.left_the_party') };
}

/**
 * LEAVE PARTY and DISBAND (leader): ONE intent each, the only path to either. This board and the Party window's
 * Your party tab (src/shell/windows/party-roster.js) both press it. True when `action` was one of the two.
 */
export function leaveOrDisband(ctx, cs, sc, repaint, action) {
  /* from a friend's party this account's heroes leave together and stay grouped (party-intents.js leaveParty, 1232) */
  /* ...and asks first, as Disband and Remove do (friends playthrough 2026-12-13 F9: one press, no question, the hero out of a friend's party) */
  if (action === 'leave') {
    if (asksFirst(sc, { key: LEAVE_ASK, words: t('party.leave_ask') })) { repaint(); return true; }
    runIntent(sc, repaint, () => leaveAndSay(ctx.account, cs), t('widgets.leaving'), (r) => r.said);
  }
  else if (action === 'disband') {
    /* It asks twice, on every screen (panels 2026-11-01: one press, no question, party gone): the first press arms it, and its words say so. */
    if (!sc.disbandArmed) {
      sc.disbandArmed = true;
      const said = sc.msg = t('widgets.press_sure_to_disband_the_party');
      repaint();
      setTimeout(() => { if (sc.disbandArmed || sc.msg === said) { sc.disbandArmed = false; sc.msg = ''; repaint(); } }, DISBAND_ARMED_MS);
      return true;
    }
    sc.disbandArmed = false;
    runIntent(sc, repaint, () => disbandParty(ctx.account, cs), t('widgets.disbanding'), () => t('widgets.party_disbanded'));
  } else return false;
  return true;
}
/* Leave party's ask (armed-ask.js), and its word: "Confirm" while a first press has asked */
export const LEAVE_ASK = 'leave-party';
export const leaveWord = (sc) => t(askStands(sc, LEAVE_ASK) ? 'controls.sure' : 'controls.leave_party');
/* Confirm stands as long as every other question (armed-ask.js; QA pass 6: it reset too soon) */
export const DISBAND_ARMED_MS = ASK_STANDS_MS;
/** Disband's word: "Confirm" while a first press has armed it. */
export const disbandWord = (sc) => (sc.disbandArmed ? t('controls.sure') : t('controls.disband'));

const scratch = new WeakMap();
function scOf(el) {
  let sc = scratch.get(el);
  if (!sc) { sc = holdAsks('party', { pending: false, msg: '' }); scratch.set(el, sc); }
  return sc;
}

/** REMOVE, from the board and the Party window's seats (the leader's, in town and in a hunt: hr_hunt_party_kick): it asks first (QA pass 12: one press, no question). */
export function patchKick(b, m, sc) {
  prop(b, 'disabled', sc.pending);
  attr(b, 'data-seat', String(m.seat));
  text(b, askStands(sc, 'kick' + m.seat) ? t('controls.sure') : t('controls.remove'));
}
export function removeSeat(ctx, cs, sc, repaint, btn) {
  const seat = Number(btn.getAttribute('data-seat')), m = rosterOf(cs).members.find((x) => x.seat === seat);
  if (!m) return;
  if (asksFirst(sc, { key: 'kick' + seat, words: t('party.kick_ask', { name: m.name }) })) { repaint(); return; }
  runIntent(sc, repaint, () => afterLeave(ctx.account, cs, () => cs.kickSeat(seat)), t('widgets.removing'), () => t('widgets.removed_from_party'));
}

/** Why Leave party and Disband are off, '' when they are the server's to judge: a seat hunting in this party leaves the hunt first, and a party with a hero still out is
    not disbanded (hr_hunt_party_leave `hunt_open`, hr_hunt_party_disband `party_hunting`), said before the press (QA pass 12). Pure. */
export const leaveOff = (r) => (r.members.some((m) => m.seat === r.selfSeat && m.hunting) ? refusalWords('hunt_open') : '');
export const disbandOff = (r) => (r.anyHunting ? refusalWords('party_hunting') : '');
/** Either press, off with its why. */
export function patchOff(b, why, pending) {
  prop(b, 'disabled', pending || !!why);
  attr(b, 'title', why || null);
}

/** THE SEATS TO COME (lane/first-minute): a lone first hero's party shows the recruits the server will make (the recruits section,
    recruit-sections.js) as ONE dim line, how many and at what Level, from the first hunt on (the declutter 2026-12-19: one line a seat said
    the same thing three times); at that Level (the server's ready) it lights and says where they are. The press is in All characters (recruits-pane.js): the lit line is a link there (`target`, ../goto.js; the designer's
    2026-12-10 re-read: three lit rows a lone hero could not press), the end card's own door; a dim one is words. [] off a lone hero or with no offer. Pure. */
export function recruitRows(cs, r) {
  const o = r && !r.inParty && r.members.length <= 1 ? recruitsOf(cs) : null;
  if (!o) return [];
  const count = o.slots.length;
  return count ? [{ slot: o.slots[0], ready: o.ready, words: o.ready ? t('party.recruit_ready', { count }) : t('party.recruit_at', { count, n: o.at }),
    target: o.ready ? targetOf({ kind: 'recruits' }) : null }] : [];
}
function patchRecruitRows(list, seats, doc) {
  prop(list, 'hidden', !seats.length);
  rows(list, seats, {
    key: (x) => x.slot,
    build: () => element(doc, '<li class="hp-recruit"><span class="hp-portrait" aria-hidden="true"></span><span class="hp-recruit-words"></span></li>'),
    patch: (li, x) => { patchParts(li.querySelector('.hp-recruit-words'), [x.target ? { words: x.words, target: x.target } : x.words]); cls(li, 'is-ready', x.ready); },
  });
}

/** No seat but this hero's own: what a phone's Party panel folds on until the player says otherwise (hud-widgets.js). */
export function heroIsAlone(cs, account = null) {
  return rosterOf(cs).members.length < 2 && !fallenOf(account, cs).length;
}

function patchFallen(el, list, sc, ctx) {
  const ul = el.querySelector('.hp-fallen'), doc = ctx.doc;
  if (ul.classList.contains('is-cards')) {
    drawnHud().patchFallenCards(ul, list, { ctx, pending: sc.pending, asked: (x) => askUpOf(sc, BACK_ASK + x.slot + ':'), said: (x) => (sc.fellAt === x.slot ? sc.msg : '') });
    return;
  }
  prop(ul, 'hidden', !list.length);
  rows(ul, list, {
    key: (x) => x.slot,
    build: () => element(doc, '<li class="hp-fell"><p class="hp-fell-who"></p><p class="hp-fell-how"></p><p class="hp-fell-why"></p><p class="hp-fell-now"></p><p class="hp-fell-full"></p>'
      + '<button type="button" class="hh-tool" data-hs-act="fallen-back"></button><p class="hh-intent-msg hp-fell-msg" role="status"></p></li>'),
    patch: (li, x) => {
      text(li.querySelector('.hp-fell-who'), t('death.title', { name: x.name }));
      text(li.querySelector('.hp-fell-how'), x.how);
      text(li.querySelector('.hp-fell-why'), x.why);
      text(li.querySelector('.hp-fell-now'), x.now);
      text(li.querySelector('.hp-fell-full'), x.back ? '' : refusalWords('party_full'));
      const b = li.querySelector('button');
      attr(b, 'data-slot', String(x.slot));
      prop(b, 'disabled', sc.pending || !x.back);
      text(b, t(askUpOf(sc, BACK_ASK + x.slot + ':') ? 'controls.enter_anyway' : 'death.rejoin'));
      const said = li.querySelector('.hp-fell-msg'), words = sc.fellAt === x.slot ? sc.msg : '', fresh = words && said.textContent !== words;
      text(said, words);
      if (fresh) said.scrollIntoView({ block: 'nearest' });
    },
  });
}
const BACK_ASK = 'back:';
/* REJOIN PARTY for a fallen own hero, on screen or not: it asks what Enter asks, then goes (../fallen.js rejoinPress) */
function backAct(ctx, sc, repaint, btn) {
  const x = fallenOf(ctx.account, ctx.character).find((f) => String(f.slot) === btn.getAttribute('data-slot'));
  if (!x || sc.pending) return;
  sc.fellAt = x.slot;   // its words stand under the press: the foot scrolls out of sight
  const ask = (btn.closest('.is-cards') ? drawnHud().rejoinIronAsk : rejoinAsk)(ctx.account, x.cs, wayBackOf(ctx.account, x.cs));
  if (asksFirst(sc, ask && { key: BACK_ASK + x.slot + ':' + ask.key, words: ask.words })) { repaint(); return; }
  runIntent(sc, repaint, () => rejoinPress(ctx, x.cs), t('death.going_back', { name: x.name }), (r) => rejoinedWords(x.cs, r), x.cs);
}

/** A seat's HP and MP as its gauges say them ("214 / 219", a dash unknown). Pure. */
const seatFigures = (m) => [m.hp === null ? '–' : whole(m.hp) + ' / ' + whole(m.hpMax), m.mana === null ? '–' : whole(m.mana) + ' / ' + whole(m.manaMax)];

/* the page's height from which a hunt's cards open by themselves; more where a narrow screen's menu stands over the bar and the hunt's plate over the Party (T167) */
const CARDS_ROOM = 800, SLIM_CARDS_ROOM = 1000;

/** The skeleton (built once). The fold is the phone's (hunt.css); the desktop panel never folds. */
export function renderPartyPanel(ctx) {
  const iron = ironHud(ctx && ctx.doc);
  if (iron) hudSheet(ctx.doc);
  const choices = holdHtml() + ruleHtml();
  const acts = '<div class="hp-acts"><button type="button" class="hh-tool" data-hs-act="leave" hidden>' + t('controls.leave_party') + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="disband" hidden>' + t('controls.disband') + '</button>' + (iron ? '<small class="hp-off-why" hidden></small>' : '') + '</div>';
  const said = '<p class="hh-intent-msg hp-msg" role="status"></p>';
  const facts = '<p class="hp-foot" hidden><span>' + t('widgets.party_supplies') + '</span><b>' + t('widgets.party_supplies_paid') + '</b></p>';
  return panelHtml(iron ? 'hp-party hi-piece' : 'hp-party', t('widgets.party'),
    (iron ? '<button type="button" class="hi-cell" data-hs-act="expand" aria-pressed="false" aria-label="' + t('party.details') + '" title="' + t('party.details') + '" hidden></button>'
        + iron.settingsKeyHtml()
      : '<button type="button" class="hh-tool" data-hs-act="expand" aria-pressed="false" hidden>' + t('widgets.dps_and_hps') + '</button>') + foldButtonHtml(t('widgets.party')),
    '<p class="hh-empty">' + t('widgets.not_in_a_party') + '</p><ol class="hp-members"></ol>' + (iron ? iron.fallenHtml() + iron.elsewhereHtml() : '<ul class="hp-fallen" hidden></ul>') + '<ol class="hp-recruits" hidden></ol>'
    + (iron ? iron.settingsHtml({ choices, facts, acts, said }) : choices + acts + '<div class="hp-say">' + said + facts + '</div>'));
}

renderPartyPanel.patch = function patchPartyPanel(el, ctx) {
  const r = liveRoster(ctx.character, rosterOf(ctx.character));
  const sc = scOf(el);
  const people = partyPeopleOf(ctx.character), social = ctx.account && ctx.account.social;
  const view = { ctx, leaderSeat: r.leaderSeat, selfSeat: r.selfSeat, canKick: r.inParty && r.isLeader, sc, roster: r, people, turns: r.anyHunting && r.hold.show, offline: (seat) => seatOffline(people, social, seat) };
  cls(el.querySelector('.hp-party'), 'is-empty', !r.members.length);
  prop(el.querySelector('.hp-party .hh-empty'), 'hidden', !!r.members.length);   // ...and "Not in a party" is said to nobody beside seats
  /* Said to a party only: a hero hunting alone read "Costs are personal." with nobody to share them with (door panel 2026-11-04). */
  prop(el.querySelector('.hp-foot'), 'hidden', r.members.length < 2);
  const yard = trainingSeats(ctx.account, ctx.character, r.selfSeat);
  for (const m of r.members) m.training = yard.has(m.seat);
  for (const m of r.members) m.killer = m.ended ? seatKiller(ctx.account, ctx.character, m) : null;
  const fallen = fallenOf(ctx.account, ctx.character);
  patchFallen(el, fallen, sc, ctx);
  if (ironHud(ctx.doc) && el.querySelector('.hp-else')) ironHud(ctx.doc).patchElsewhere(el, ctx, fallen);
  rows(el.querySelector('.hp-members'), ironHud(ctx.doc) ? ironHud(ctx.doc).notFallen(r.members, fallen, ctx, r.selfSeat) : r.members, {
    key: (m) => m.seat,
    build: () => element(ctx.doc, memberHtml(ctx.glyphs, ironHud(ctx.doc))),
    patch: (row, m) => patchMember(row, m, view, ctx.glyphs),
  });
  patchRecruitRows(el.querySelector('.hp-recruits'), recruitRows(ctx.character, r), ctx.doc);
  const expand = el.querySelector('[data-hs-act="expand"]');
  const iron = ironHud(ctx.doc);
  prop(expand, 'hidden', iron ? !r.members.length : !r.anyHunting);
  /* DPS and HPS are the secondary rows: folded until pressed, and the press kept per character (../hud-folds.js). The new cards open with them in a hunt
     (owner 2026-12-23) where four of them, a tip and the loot list stand over the action bar: on a page under CARDS_ROOM px they hid the tips and sent Chat onto the
     Analyzer, so it keeps the short ones until pressed */
  const stats = (iron || r.anyHunting) && foldOpen(ctx.character, 'pp.stats', !!iron && r.anyHunting && ctx.doc.defaultView.innerHeight >= (ctx.doc.querySelector('[data-hud-slim]') ? SLIM_CARDS_ROOM : CARDS_ROOM));
  if (iron) iron.patchSettings(el, r.inParty);
  attr(expand, 'aria-pressed', String(stats));
  cls(el.querySelector('.hp-party'), 'is-expanded', stats);
  const leave = el.querySelector('[data-hs-act="leave"]');
  const disband = el.querySelector('[data-hs-act="disband"]');
  prop(leave, 'hidden', !r.inParty);
  prop(disband, 'hidden', !(r.inParty && r.isLeader));
  patchOff(leave, leaveOff(r), sc.pending);
  const why = iron && el.querySelector('.hp-off-why');   // said beside the gray press, not on its hover alone (review 2026-12-31)
  if (why) { text(why, r.inParty ? leaveOff(r) : ''); prop(why, 'hidden', !why.textContent); }
  text(leave, iron ? t(askStands(sc, LEAVE_ASK) ? 'hud.ir_leave_party_ask' : 'hud.ir_leave_party') : leaveWord(sc));
  patchOff(disband, disbandOff(r), sc.pending);
  text(disband, iron ? t(sc.disbandArmed ? 'hud.ir_disband_ask' : 'hud.ir_disband') : disbandWord(sc));
  cls(el.querySelector('.hp-acts'), 'is-off', !r.inParty);
  text(el.querySelector('.hp-msg'), fallen.some((x) => x.slot === sc.fellAt) ? '' : sc.msg);
  patchHold(el, r.hold, sc.pending, ctx.doc);
  const rule = ruleView(r);
  const setBy = iron && !rule.isLeader && rule.leader ? t('hud.ir_set_by', { name: rule.leader }) : '';
  patchRule(el, rule, sc.pending, iron ? t('hud.ir_runs_out') : null, setBy);
  patchRule(el, ruleView(r, 'fall'), sc.pending, iron ? t('hud.ir_goes_down') : null, setBy);
  /* SAID ONCE (iron play-test P2-17): where the hunt bar's Leave Hunt already takes every own hero (hunt-topbar.js, ownPartyOut), the board
     does not print the same press again; beside a friend's seats, or on "The rest hunt on", the board's press is the only one */
  const own = leaveOwnView(ctx.account, ctx.character);
  const covered = ownPartyOut(ctx.account, ctx.character).length > 1;
  patchLeaveOwn(el, covered ? { show: false, n: own.n } : own, sc);
  cls(el.querySelector('.hp-leave-own'), 'is-kept', keepsRow(!!iron, covered, r.anyHunting, ownSeats(ctx.account, ctx.character)));
};

/* How many of this account's heroes sit in the party of `cs`. */
function ownSeats(account, cs) {
  const p = partyMembershipOf(cs), all = account && typeof account.characters === 'function' ? account.characters() : [];
  return p ? all.filter((o) => (partyMembershipOf(o) || {}).id === p.id).length : 0;
}

renderPartyPanel.act = function actPartyPanel(ctx, el, action, ev, btn) {
  if (ev.type !== 'click') return;
  if (action === 'expand') {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    if (ctx.character) setFold(ctx.character, 'pp.stats', on);
    attr(btn, 'aria-pressed', String(on));
    cls(el.querySelector('.hp-party'), 'is-expanded', on);
    return;
  }
  const cs = ctx.character;
  if (!cs || (drawnHud() && drawnHud().actHero(ctx, action, btn, ev, el))) return;
  const sc = scOf(el);
  const repaint = () => renderPartyPanel.patch(el, ctx);
  if (action !== 'fallen-back' && action !== 'fallen-stay') sc.fellAt = null;
  if (holdAct(ctx, cs, sc, repaint, action, btn, liveRoster(cs, rosterOf(cs)).hold)) return;
  if (ruleAct(ctx, cs, sc, repaint, action, rosterOf(cs))) return;
  if (leaveOwnAct(ctx, cs, sc, repaint, action)) return;
  if (leaveOrDisband(ctx, cs, sc, repaint, action)) return;
  if (action === 'fallen-back') backAct(ctx, sc, repaint, btn);
  if (action === 'fallen-stay') drawnHud().stayAct(ctx, sc, repaint, fallenOf(ctx.account, cs).find((f) => String(f.slot) === btn.getAttribute('data-slot')));
  if (action === 'kick') removeSeat(ctx, cs, sc, repaint, btn);
};
