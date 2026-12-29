/* PARTY END LINES: when a party's "came home" line is over and what it says, for the alert centre (src/shell/alerts.js, which re-exports
   these for its tests). Pure: reads the character's party section, writes nothing. Split from alerts.js (client-module-size). */
import { huntName, partyMembershipOf, partyPeopleOf, noticesOf } from '../session/party-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { nameOf, blessingsOf } from '../session/item-sections.js';
import { dangerOf } from '../session/danger-sections.js';
import { RISKS } from '../data/danger.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { levelOf } from '../session/character-sections.js';
import { cameHomeWords, staminaLowWords, andWords, noticeWords } from '../data/party-words.js';
import { ENDS_ALONE } from '../data/hunt-sessions.js';
import { seatEndWords } from './widgets/party-leave.js';
import { itemNameFor, slainBy } from './widgets/bits.js';
import { t } from '../render/player-text.js';
import { refusalWords } from './intent-words.js';
import { uiIron } from '../render/ui-skin.js';
import { lowerFirst } from '../render/format.js';
import { runRulesOf } from '../data/tower.js';
import { roomOfHunt } from '../data/boss-halls.js';
import { runHomeWords, endWords } from '../hunt-view/summary-model.js';

/** A "came home, the rest hunt on" line (`partyend:<party>:<seat>:<at>`) that is over: this hero's hunt is no longer open, or the server shows
    that seat hunting again (QA pass 5: the line outlived a rejoin and a death). Pure. */
export function seatBack(cs, id, open) {
  if (typeof id !== 'string' || !id.startsWith('partyend:')) return false;
  if (!open) return true;
  const p = partyMembershipOf(cs), seat = Number(id.split(':')[2]);
  return !p || p.seats.some((s) => s.seat === seat && s.hunting);
}

/* The id of seat `s`'s end in party `p`: one for the party, not the hero: every own hero in it says the same line, and one close closes it for all (QA pass 5). */
const seatEndId = (p, s) => 'partyend:' + p.id + ':' + s.seat + ':' + (s.ended.at || '');

/** A SEAT CAME HOME AND THIS HERO (`hero`, its name; `p`, its party or null) HUNTS ON (1093-party-rule.sql: the party's rule kept the rest
    hunting): said once, with who is left, as candidate lines. Not an own hero's seat (`ownSeat`): that hero says it itself (ownSeatEnd). Pure. */
/** A friend's low stamina, before it sends anyone home (the server says it only once it is low), for hunt session `session`: ONE line A
    PARTY for the account (alerts.js fire folds it by party: QA pass 13, four own heroes each raised it; QA pass 14, three own heroes low
    together raised one line a seat), raised once another seat than this hero's is low. It names every low seat (this hero's too, `hero`),
    at the soonest one's minutes, then the own heroes it would send home that are not low themselves (`ownSeat`: another open own hero's
    seat; one that fell is home already), in seat order so every own hero words it alike. Live: its words are each read's (alerts.js LIVE). */
export function staminaLines(p, session, hero, ownSeat) {
  const low = p ? p.seats.filter((s) => s.hunting && s.staminaLowMs !== null) : [];
  if (!low.some((s) => s.seat !== p.me)) return [];
  const named = (s) => (s.seat === p.me ? hero : s.name);
  const ours = p.seats.filter((o) => o.hunting && (o.seat === p.me || ownSeat(p.id, o.seat)) && !low.includes(o)).sort((a, b) => a.seat - b.seat).map(named);
  return [{ id: 'lowstam:' + session + ':party', kind: 'partywarn', session, party: p.id, seat: null,
    text: staminaLowWords(low.slice().sort((a, b) => a.seat - b.seat).map(named), Math.min(...low.map((s) => s.staminaLowMs)), ours, p.leaveTogether === true) }];
}

/** ONE PICK, ONE WARNING (QA pass 14 sweep: the server writes a `ground_warn` notice to EACH hero under the ground's floor, so three own heroes
    read three lines for one pick): for notice `n` of hero `cs`, every open own hero holding the same warning (who, ground, Risk), in slot order,
    named by `who` (a new leader or a friend's Carry on is said to every hero of the party too, 1587 and 1588), and the key alerts.js fire folds the party's line by (`party`, `seat`); null for any other notice or a hero in no party. Pure. */
export function warnedOf(account, cs, n, who) {
  if (n.kind === 'room') return steppedOutOf(account, cs, n, who);
  const p = n.kind === 'ground_warn' || n.kind === 'led' || n.kind === 'brought' || n.kind === 'stayed' ? partyMembershipOf(cs) : null;
  if (!p) return null;
  const same = (m) => m.kind === n.kind && m.who === n.who && m.hunt === n.hunt && m.risk === n.risk;
  const heroes = account.characters().filter((o) => o === cs || (noticesOf(o) || []).some(same)).sort((a, b) => a.slot - b.slot);
  return { names: andWords(heroes.map(who)), heroes, party: p.id, seat: (n.kind === 'ground_warn' ? 'warn' : n.kind) + ':' + n.who + ':' + n.hunt + ':' + n.risk };
}

/** Are all of `heroes` under ground `hunt`'s floor Level? A pick on Bold is told to every friend, in range too (1912-party-told-before-bold.sql), and its line
    says "above its Level" only where that is so. Pure over the sections. */
export function allUnder(heroes, hunt) {
  const g = hunt ? HUNT_INDEX[hunt] : null, floor = g && Array.isArray(g.band) ? g.band[0] : null;
  return floor === null || heroes.every((o) => { const lv = levelOf(o); return !lv || lv.level < floor; });
}

/** Notice `n` as `heroes` read it, `name` their names: the alert's line and the desktop's (desk-news.js); '' for a kind this client does not know. A hero a leader's
    Start left in town after its death (`stayed`, 2130-party-start-rules.sql) reads that it stays and that its own Join is the way in, in the lines the Start and the refusal use. Pure. */
export const noticeLine = (n, name, heroes) => n.kind === 'stayed' ? t(heroes.length > 1 ? 'hunts.stay_town_many' : 'hunts.stay_town', { names: name }) + '. ' + (n.hunt && roomOfHunt(n.hunt) ? t('hunts.stay_room', { names: name }) : refusalWords('bold_own') + '.')
  : noticeWords(n, { name, ground: n.hunt ? huntName(n.hunt) : null, room: n.hunt ? roomOfHunt(n.hunt) : null, under: allUnder(heroes, n.hunt), many: heroes.length > 1 });

/** ONE JOIN, ONE LINE (friends flow 2026-12-13: two heroes stepped out for a friend read two lines): for a `room` notice of hero `cs`, the own
    heroes seated with it that hold the same notice (the friend who joined), named in slot order, the party's fold key, and `go`: the slot of
    the pair's leader, whose Hunts the line opens (they stepped out to town and nothing sent them hunting again). A hero that stepped out
    alone has no party: its own line, its own slot. Pure. */
function steppedOutOf(account, cs, n, who) {
  const p = partyMembershipOf(cs);
  const same = (m) => m.kind === 'room' && m.who === n.who;
  const heroes = p ? account.characters().filter((o) => o === cs || ((partyMembershipOf(o) || {}).id === p.id && (noticesOf(o) || []).some(same)))
    .sort((a, b) => a.slot - b.slot) : [cs];
  /* the leader by this hero's own read of who sits where (a mate's section can still be the four it left), when it is this account's */
  const people = p ? partyPeopleOf(cs) : null, lead = people && people.get(p.leader), self = people && people.get(p.me);
  const go = lead && self && lead.id === self.id && Number.isInteger(lead.slot) ? lead.slot : cs.slot;
  return { names: andWords(heroes.map(who)), party: p ? p.id : undefined, seat: p ? 'room:' + n.who : undefined, go };
}

/** A FRIEND LEADS ON BOLD (friends playthrough 2026-12-13 F5: a member was taken into a "Can die" hunt with only "Risk Bold" in small type):
    once hero `cs`'s hunt runs on a Risk that can kill (danger.js RISKS breakOff false, the server's `danger.playing.risk`: the Risk played now, so
    never after a death took the party to Steady) under a leader that is
    another player's hero, ONE line for the account's heroes seated there, "Bramwell picked Bold · Annika can die here", and the Blessings press
    while one of them holds none. Display only: the Risk is the leader's server-side pick. Null else. Pure. */
export function boldPickLine(account, cs, who) {
  const h = huntOf(cs), p = partyMembershipOf(cs), d = dangerOf(cs);
  const play = h && !h.ended && p && !p.isLeader && d && d.playing && d.playing.hunt === h.huntId ? d.playing : null;
  if (!play || !RISKS[play.risk] || RISKS[play.risk].breakOff !== false) return null;
  /* the leader is this account's own (its people's account id, or an open own hero in that seat): the player picked it himself */
  const people = partyPeopleOf(cs), lead = people.get(p.leader), self = people.get(p.me);
  const mine = (o) => (partyMembershipOf(o) || {}).id === p.id;
  if ((lead && self && lead.id === self.id) || account.characters().some((o) => mine(o) && partyMembershipOf(o).me === p.leader)) return null;
  const heroes = account.characters().filter((o) => o === cs || (mine(o) && huntOf(o) && !huntOf(o).ended)).sort((a, b) => a.slot - b.slot);
  const unblessed = heroes.filter((o) => { const b = blessingsOf(o); return !!b && !b.tiers.some((x) => x.held); }), bare = unblessed.length > 0;
  const vars = { who: p.leaderName || t('party.a_member'), name: andWords(heroes.map(who)), names: unblessed.map(who).join(', ') };
  /* the new interface names only the heroes with no Blessing, each true alone ("Aldwin and Sabeth can die here and has no Blessing") */
  const line = uiIron(globalThis.document) ? (bare ? 'party.bold_by_bare' : 'party.bold_by') : bare ? 'party.bold_pick_bare' : 'party.bold_pick';
  return { id: 'boldpick:' + h.sessionId, kind: 'partywarn', session: h.sessionId, party: p.id, seat: 'bold:' + p.leader,
    text: t(line, vars), ...(bare ? { action: 'bless', button: t('death.bless') } : null) };
}

/** A START DRESSED THE PARTY (awkward moments 2026-12-23 B5: Start Hunt moved 15 pieces out of the leader's bag onto the recruits and nothing said so): one
    line for every own hero the server put something on, or null. `heroes`: companyWear's answer. The new interface only. Pure. */
export function dressedLine(account, heroes, iron = uiIron(globalThis.document)) {
  const on = (Array.isArray(heroes) ? heroes : []).filter((h) => h.wore.length && account.character(h.slot));
  const count = on.reduce((n, h) => n + h.wore.length, 0), few = on.length === 1 && count < 3 ? andWords(on[0].wore.map((id) => itemNameFor(id, 1))) : '';   // one hero's piece or two, by name
  return iron && count ? { id: 'dressed:' + Date.now(), kind: 'party', session: null, transient: true, action: 'bag', button: t('controls.open_bag'),
    text: t('summary.crew_one', { name: andWords(on.map((h) => nameOf(account.character(h.slot)) || t('away.your_hero'))), words: few ? t('summary.equipped_named', { items: few }) : t('summary.equipped', { count }) }) } : null;
}

/** The other seats' ends, the newest alone.
    @param {any} p
    @param {string} hero
    @param {(party: string, seat: number) => boolean} ownSeat
    @param {(seat: any) => string | null} [killer] */
export function seatEnds(p, hero, ownSeat, killer = () => null) {
  const left = p ? p.seats.filter((s) => s.seat !== p.me && s.hunting).length : 0;
  /* THE SEAT THAT JUST CAME HOME (QA pass 8: "Brenna: Left the hunt · Rhea hunts on alone" named a hero who left hours before): a seat's
     end stays on the party section while the rest hunt on, so only the newest end is news; an older one was said when it happened */
  const ends = p ? p.seats.filter((s) => s.seat !== p.me && s.ended) : [];
  const newest = ends.reduce((m, s) => ((s.ended.at || '') > m ? s.ended.at || '' : m), '');
  return ends.filter((s) => (s.ended.at || '') === newest && !ownSeat(p.id, s.seat)).map((s) => {
    const by = killer(s);   // a friend's death names its killer (fallen.js seatKiller)
    const vars = { member: s.name, why: by ? slainBy(by, 'death.died_by') : seatEndWords(s.ended.why, s.ended.hunt), name: hero };
    return { id: seatEndId(p, s), kind: 'party', session: null,
      text: left ? t('party.seat_end_rest', vars) : t('party.seat_end_alone', vars) };
  });
}

/** THE OWN HERO THAT CAME HOME WHILE ITS PARTY HUNTS ON (QA pass 10: "Alma's hunt ... has ended" and "Alma: Left the hunt · The rest hunt on"
    for one leave): { id, text }, its own seat's end in the party's words, or null when its party does not hunt on. `home(party, seat)`: an own
    hero's seat whose own hunt is over or being left (QA pass 12: "Ferrin hunts on alone" while he left too, off a section older than his). Pure.
    @param {any} cs
    @param {(party: string, seat: number) => boolean} [home] */
export function ownSeatEnd(cs, home = () => false) {
  const p = partyMembershipOf(cs), s = p && p.seats.find((x) => x.seat === p.me), on = p ? p.seats.filter((x) => x.hunting && !home(p.id, x.seat)) : [];
  if (!s || !s.ended || !on.length) return null;
  const vars = { member: s.name, why: seatEndWords(s.ended.why, s.ended.hunt), name: on[0].name };
  return { id: seatEndId(p, s), text: on.length > 1 ? t('party.seat_end_rest', vars) : t('party.seat_end_alone', vars) };
}

/* One press of Leave: how far apart its heroes' own ends may stand (a leave lands at the server's settle). */
const LEFT_MS = 60000;

/** THE LAST OF A PARTY ON ITS WAY HOME (played through 2026-12-24: one Leave for all four, and "Brannoc hunts on alone." twice while Brannoc walked home too): each
    leaves at its own swing, so for some seconds one seat still hunts with no word of its leave on its record. Seat `seat` of party `p` is the only one
    hunting and two others or more left within one press of each other (LEFT_MS). Asked of an own hero's seat alone (alerts.js homeSeat). Pure. */
export function lastToLeave(p, seat) {
  if (!p || p.seats.some((s) => s.hunting !== (s.seat === seat))) return false;
  const at = p.seats.filter((s) => s.ended && (s.ended.why === 'left' || s.ended.why === 'party_member_left')).map((s) => Date.parse(s.ended.at || '')).filter(Number.isFinite);
  return at.length > 1 && Math.max(...at) - Math.min(...at) <= LEFT_MS;
}

/** A FAR PICK'S LINE ENDS WITH THE PICK (played 2026-12-02: "on Bold" beside "on Steady" for two minutes, and only one was the plan): line `a` is a far pick's
    and this read's lines (`now`, the notices newest first) hold another one first, or none: the server lists the party's pick while it stands
    (1115-far-pick-taken-back.sql). A hero sits in one party, so the newest pick is its party's. Pure. */
export function pickOver(a, now) {
  const far = (c) => c.kind === 'partywarn' && c.id.startsWith('party:');
  const pick = far(a) ? now.find(far) : null;
  return far(a) && (!pick || pick.id !== a.id);
}

/** Why hunt `h` ended, short, for the line of a hero not on screen (QA pass 13: "Dov's hunt ... has ended" and no reason; a removal names
    its leader, 1124-removed-by.sql). Pure. */
export function whyEnded(h) {
  const w = seatEndWords(h.endReason, h.huntId, h.removedBy);
  return w === t('party.seat_home') ? endWords(h.endReason, false, null, null, null, h.huntId) : w;
}

/** ONE PARTY, ONE END LINE (Tyler's playtest 2026-12-07: a party's end was a line a hero): hero `cs`'s ended hunt `h` in a party folds with
    every own hero's of the same party and ground into one line (widgets/alerts.js shownAlerts), "Party ended: out of stamina", in the words of
    the seat whose own end it was (`main`), not of a seat sent home by it. Null for a hero in no party (its own line stands). Pure. */
export function partyEndFold(cs, h) {
  const p = partyMembershipOf(cs);
  if (!p || !h || !h.ended) return null;
  const sent = h.endReason === 'party_member_left' || h.endReason === 'party_member_died';
  const why = sent && h.endWhy ? seatEndWords(h.endWhy, h.huntId) : whyEnded(h);
  return { fold: 'partyend:' + p.id + ':' + h.huntId, foldText: t('summary.party_ended', { why: lowerFirst(why) }), main: !sent };
}

/** ONE END, ONE LINE, AND THE CARD (QA pass 13: a party's way home was its card, a toast and a System line): does the Hunt summary of the hero on screen
    say `cs`'s end? Its own does, and its party's: 'same' where both ended at one instant, 'soon' where the seats come home together (the server's
    `leave_together`; a boss room ends for all) and that hero's record has not come yet; '' else. The line is then the System tab's alone (alerts.js
    `log`); a hero's own end at the same instant is said by the card and by no line. `iron` (any screen, a phone's since it was reviewed 2026-12-28: "Party ended: left the hunt" stood there through four steps): so is the party's own Leave, whose heroes each leave
    at their own swing (hunting review 2026-12-23: "Party ended: left the hunt" beside the open report, and a Chat line a hero), and a climb's or a descent's
    knock-outs, a hero at a time, which its report counts (played 2026-12-23: "Party ended: knocked out" beside it for minutes). Pure. */
export function onCard(cs, account, iron = !!globalThis.document) {
  const v = account.viewed === null ? cs : account.character(account.viewed);
  if (!v || v === cs) return v ? 'own' : '';
  const h = huntOf(cs), k = huntOf(v), p = partyMembershipOf(cs), q = partyMembershipOf(v);
  if (!h || !k || !p || !q || p.id !== q.id || h.huntId !== k.huntId) return '';
  /* ...for a full bag or a death (hunt-sessions.js ENDS_ALONE) only as the party's own line for those says, never on a run; a boss room always */
  const all = ENDS_ALONE.includes(h.endReason) ? p.fallTogether === true && !runRulesOf(h.huntId) : p.leaveTogether === true;
  const left = iron && k.endReason === 'left' && (h.endReason === 'left' || h.endBy === nameOf(v)) && Math.abs(k.endedAtMs - h.endedAtMs) <= LEFT_MS;
  const fell = iron && !!runRulesOf(h.huntId) && k.endReason === 'died' && h.endReason === 'died';
  return k.ended ? (k.endedAtMs === h.endedAtMs || left || fell ? 'same' : '') : all || roomOfHunt(h.huntId) ? 'soon' : '';
}

/** Does the server's party section still show a seat hunting? Then no "Party came home" line. Pure. */
export function partyStillHunts(cs) {
  const p = partyMembershipOf(cs);
  return !!p && p.anyHunting;
}

/** A RUN GOES ON WITHOUT THE HERO IT KNOCKED OUT (?ui=iron; town review of 2026-12-23, T121: "Party ended: knocked out" over a hero still climbing,
    and its Hunt Report left her fight): does another hero of `cs`'s party still hunt? The fall is then the System tab's line alone (alerts.js `log`),
    and the last hero's says the end. `home` as ownSeatEnd's. Pure.
    @param {(party: string, seat: number) => boolean} home */
export function runsOn(cs, home = () => false, iron = uiIron(globalThis.document)) {
  const p = iron ? partyMembershipOf(cs) : null;
  return !!p && p.seats.some((s) => s.seat !== p.me && s.hunting && !home(p.id, s.seat));
}

/* The kind of the line an own hero brought home by another's end says (alerts.js): a run kills nobody, a boss room has no Start again. */
const partyEndKind = (h) => (runRulesOf(h.huntId) || roomOfHunt(h.huntId) ? 'party' : h.endReason === 'party_member_died' ? 'death' : 'ended');

/** ONE END, ONE LINE (QA pass 11: "Party came home · Torr Holt spat out" over "Torr Holt: spat out of the Burning Tower"): is `cs`'s own end said by an own hero
    it brought home (the server's `end_by`, on the same ground at the same instant)? `account`: its open heroes are asked; `shows(o, kind)`: that hero's line shows.
    A BOSS ROOM ENDS FOR EVERYONE AT ONCE, brought home by nobody (QA pass 12: three lines for one fall back): the hero on screen (its summary opens) says it,
    else the first own hero in it. A death is each hero's own. Pure. */
export function toldByParty(cs, account, shows) {
  const h = huntOf(cs);
  return !!h?.ended && account.characters().some((o) => {
    const k = huntOf(o);
    return k?.huntId === h.huntId && k.endedAtMs === h.endedAtMs && shows(o, partyEndKind(k))
      && (k.endBy === nameOf(cs) || (roomOfHunt(h.huntId) && h.endReason !== 'died' && k.endReason === h.endReason && (o.slot === account.viewed || o.slot < cs.slot)));
  });
}

/** A ticked hero's way home (LEAVE TOGETHER): who ended first and why, by the server's `end_by` and `end_by_why` ("A party
    member" when it cannot say), and this hero's name. A RUN KILLS NOBODY (QA pass 10 F11: "Party came home · Beryl died" beside Beryl's own
    "spat out of the Burning Tower · No XP lost"): a climb's or a descent's fall reads as its own line does. Pure; exported for tests/party-ui.mjs. */
export function cameHomeLine(h, hero) {
  return h ? runHomeWords(h.endReason, h.endBy, h.huntId) || cameHomeWords(h.endReason, h.endBy, h.endWhy, hero) : '';
}
