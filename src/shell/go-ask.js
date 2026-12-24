// ════════════════════════════════════════════════════════════════════════
// src/shell/go-ask.js — THE ONE ASK BEFORE A HERO WALKS INTO A HUNT, WHICHEVER PRESS TAKES IT THERE.
//
// QA pass 10 F3 (P1): Hunts asks "Enter anyway" over a ground above the hero's Level, and the end card's Hunt again walked the same hero back
// into the same ground unasked: one press, dead again 7 s later (Level 6, the Pyre Field, Bold). The floor is a warning, never a gate (Tyler
// 2026-11-04 UTC), so the warning is all there is, and every way in gives it by this one rule (enterAskOf): whoever would walk in under the
// ground's floor Level is named, at the server's Levels, and the press asks once. The ways in:
//   Hunts         Enter, Enter with party, Rejoin (windows/hunts.js); Set as next hunt (windows/company-pane.js), the plan a Carry on follows
//   The end card  Hunt again, alone, as the leader, back into the party's hunt, "all four"; Go alone, before the party is left (windows/hunt-summary.js, carry-on.js againAll)
//   An alert      Start again (widgets/alerts.js)
//   The return    a hero's Hunt again, Carry on, Equip upgrades and go back in (windows/away.js, carry-on.js)
// Go on alone and Go to <ground> open Hunts on that ground and send nothing; a called room and a keyed hall ask on their own panel
// (boss-call-pane.js, boss-hall-pane.js); a climb, a descent and a training session take nothing for a death.
//   enterAskOf(o)               the rule, for one hero's press (and its party's, when it leads one)
//   goAskOf(cs, hunt, how)      the same ask for a press away from the ground's page: the page's own facts stand in its words
//   planAskOf(cs, hunt)         ...of Set as next hunt
//   groupAskOf(heroes)          the same rule over heroes going to their own grounds in one press
//   carryAskOf(account, plan)   ...the heroes the server's Carry on plan would send, and the friends it would leave in town (friendsLeftOf)
//   leadPlays(account, slot, hunt, joins)  the Risk a hero would play, its party's: the one rule the ask and Carry on's lines (carry-on.js) read
// A BAG NEARLY FULL (lane/bag-full-party, QA pass 18 P1-1: the four went in at 91, 90, 97 and 97 of 100 spaces unasked, and the last space
// ended the day): every press above names this account's going heroes whose bag stands at the near-full line, not yet full (hunt-sessions.js
// BAG_NEAR_FULL_PM) with their spaces, and asks once. A bag filling ends only that hero's hunt (ENDS_ALONE), so it is a warning, never a gate; a bag already full is the server's refusal.
// A FRIEND'S HUNT ON BOLD (1911-party-hunt-risk.sql): only Bold can kill, and its Risk was the friend's pick, so a press into it says so and asks once.
//   boldJoin(account, cs, hunt)   is the hunt this hero would join a friend's, on Bold: the ask's `o.bold`
//   friendRisk(account, cs, hunt) ...the Risk the page shows for it, which the press carries: the server refuses it once that hunt plays another
//                                 (1912-party-told-before-bold.sql `risk_changed`), the page reads again and the next press asks again
//   toldWait(sc, repaint)         a leader's Start on Bold waits for its friends to be told (party-intents.js toldFirst): the seconds left, on the window's line
//   goingOwn(peers, cs, party, rejoining)  this account's heroes a press sends: a leader's Start takes every own hero seated in its party
//   fullBagsOf(heroes)          their bags at the line, [{ name, used, cap }]: what the ask's `o.full` (and goAskOf's `how.heroes`) carries
// Answers { key, words, tell } or null. Asked and answered through armed-ask.js. Display only: the server judges every press. No DOM, no clock.
// ════════════════════════════════════════════════════════════════════════
import { huntRows, rangeWords, seatsUnder, underWords } from './hunt-list.js';
import { emptyWords, tiredWords } from './hunt-go.js';
import { trainsNow } from './training-words.js';
import { ownPressWords } from './intent-words.js';
export { dryWords } from './hunt-go.js';
import { dangerOf, riskOn } from '../session/danger-sections.js';
import { huntName, partyMembershipOf } from '../session/party-sections.js';
import { levelOf } from '../session/character-sections.js';
import { companyPlanOf } from '../session/company-sections.js';
import { blessingsOf, nameOf, bagRoomOf } from '../session/item-sections.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';
import { listWords, whole } from '../render/format.js';

let ROWS = null;
/* a label closed as a sentence, so the asks of one line read one after the other (Tyler 2026-12-19: no facts strung on dots) */
const sentence = (s) => (/[.!?…]$/.test(s) ? s : s + '.');
const rowOf = (hunt) => (ROWS || (ROWS = new Map(huntRows().map((r) => [r.hunt, r])))).get(hunt) || null;

/**
 * THE HEROES ENTER WOULD LEAVE IN TOWN (party audit 2026-11-29 R-12: a hero with three recruits idle pressed Enter on the Sewer and went in
 * alone, the page never offering Bring): a hero in no party (the server's) beside this account's open heroes in no party; '' otherwise. Pure.
 * With every one of them free to go (`bring` on the ask) the lit press takes them all, so a double press never sends one hero alone, and Enter
 * alone stands beside it (2026-12-22: a player's four had been split while they were away, Enter took one, and they left the game for good).
 */
export function aloneWords(party, free) {
  if (party || !Array.isArray(free) || !free.length) return '';
  return t('hunts.alone_left', { names: free.map((f) => f.name).join(', ') });
}

/* What a warning covered: this ground, these seats, on this Risk. Someone who sits down under the floor afterwards has not been told; nor has anyone of
   a Risk the leader picked since (12-targets 12: the members' notice names it, 1112-party-notice-risk.sql, and only Bold can kill them). */
const warnKey = (hunt, seats, risk) => hunt + ':' + seats.map((s) => s.seat).join() + ':' + (risk || 'none');

/**
 * THE ONE ASK A PRESS MAKES before it goes to ground `o.r`, or null: one function for the press (what it asks) and its button (whether it reads
 * Enter anyway), so the two can never disagree (QA pass 9 F1: a leader alone under the floor armed a key the page never looked for, and the
 * button read "Enter with party" over an armed confirm). A leader's OTHER seats under the floor hear it first (`tell`: hr_hunt_party_warn goes
 * with the ask); heroes of this account left idle in town are named beside Bring (R-12; never a Rejoin); a hero above whom the ground stands reads
 * its words on the page and is asked once. `o`: { r, party, level, risk, free, rejoining }. Pure.
 * `bring`: this account's heroes in no party, when Enter would leave them and each is free to go: the press takes them, Enter alone does not.
 * `without`: the names of the seats a leader's Start would leave in town (away), when there are any.
 * `own`: how many heroes of this account go, from a page whose own warning stands over the press and says who is how far under (?ui=iron,
 * windows/hunt-facts.js patchThreat). The ask then adds only what that box does not say, and nobody is told of a party that is all this account's.
 * `bold`: the running hunt it joins is a friend's, on Bold (boldJoin).
 * `compared`: the press is the answer to the two hunts side by side (windows/hunt-compare.js), with that box beside them: the floor is not asked of again.
 * @returns {{ key: string, words: string, tell: boolean, without?: string[], bring?: {slot:number,name:string}[] }|null}
 */
export function enterAskOf(o) {
  const { r, party } = o;
  if (!r || (party && !party.isLeader && !o.rejoining)) return null;
  const lead = party && !o.rejoining ? party : null;
  const ask = withDry(withYard(withBold(withBags(floorAskOf(o, lead), o.full, r.hunt), o.bold, r.hunt), o.yard, r.hunt), o.dry, r.hunt);
  /* ...AND WHO IT WOULD LEAVE IN TOWN (QA pass 15 B: "Nobody went in. Corwenna is away." and Brannoc sat a day with Enter lit): the server's
     Start takes the seats that are here (1127-party-start-leaves-away.sql), so the leader is asked first and the button reads Go without them */
  const away = awaySeatsOf(lead);
  if (!away.length) return ask;
  const names = away.map((s) => s.name);
  return { key: (ask ? ask.key : r.hunt) + ':without:' + away.map((s) => s.seat).join(), tell: ask ? ask.tell : false, without: names,
    words: [t(names.length > 1 ? 'hunts.seats_away' : 'hunts.seat_away', { names: listWords(names) }), ask && ask.words].filter(Boolean).join(' ') };
}

/* Is the new interface drawn (?ui=iron)? Its press already reads Enter Anyway, so the line says only that the party was told (play-through 2026-12-22). */
const ironPage = () => typeof document !== 'undefined' && uiIron(document);

/** An ask's words: `words`, then what else it asks (`rest`), or how to answer it. The new interface's press has said that by then ("Enter Anyway"), so its
    line never says "Press again to go." after the words (hunting review H151). */
export const askWords = (words, rest = '') => {
  const hint = t('hunts.enter_anyway_hint');
  return [words, rest && rest !== hint ? rest : ironPage() && words ? '' : hint].filter(Boolean).join(' ');
};

/* The rule's floor half: a seat under the ground's floor (told first), this account's idle heroes, this hero above whom it stands. */
function floorAskOf(o, lead) {
  const { r, party, level } = o;
  /* every seat under the floor is named, the leader too (QA pass 7: the ask read the three members and not Brennick); the party hears it only for its others */
  const under = lead ? seatsUnder(r, lead, level).under : [];
  if (under.some((s) => s.seat !== lead.me)) {
    const key = warnKey(r.hunt, under, o.risk), told = !o.own || lead.seats.length > o.own;
    if (o.compared && !told) return null;
    return o.own ? { key, words: t(told ? 'hunts.party_warned' : 'hunts.enter_anyway_hint'), tell: told } : { key, words: sentence(underWords(r, under, o.risk)) + ' ' + t(ironPage() ? 'hunts.party_warned_iron' : 'hunts.party_warned'), tell: true };
  }
  const alone = o.rejoining ? '' : aloneWords(party, o.free);
  if (alone) return o.free.some((f) => f.job) ? { key: r.hunt + ':alone', words: askWords(alone), tell: false } : { key: r.hunt + ':alone', words: alone, tell: false, bring: o.free };
  return !o.compared && rangeWords(r, level) ? { key: r.hunt + ':me', words: t('hunts.enter_anyway_hint'), tell: false } : null;
}

/** Whose press starts this hero's party in the Tower or the Catacombs, off the account's open heroes: the hero itself with no party or while it leads,
    its leader when that is one of the account's own (the Hunts window lets any own hero choose too), null when another account's hero leads. */
export function starterOf(cs, peers) {
  const p = partyMembershipOf(cs);
  if (!p || p.isLeader) return cs;
  return (peers || []).find((o) => { const q = partyMembershipOf(o); return !!q && q.id === p.id && q.isLeader; }) || null;
}

/** THIS ACCOUNT'S HEROES A PRESS SENDS (`peers` the account's open sessions): a leader's Start takes every own hero seated in its party, any other
    press (a lone Enter, a seat back into its party's hunt) the hero alone. Pure over the sections. */
export function goingOwn(peers, cs, party, rejoining) {
  if (!cs) return [];
  if (!party || !party.isLeader || rejoining || !Array.isArray(peers)) return [cs];
  return [cs, ...peers.filter((o) => o && o !== cs && (partyMembershipOf(o) || {}).id === party.id)].sort((a, b) => a.slot - b.slot);
}

/** WHAT A DEATH TAKES FROM EACH OTHER HERO GOING (`heroes`: goingOwn's), [{ name, xp, cut }]: its Level XP and its own Blessings' cut, the server's. */
export function stakesOf(heroes, cs) {
  return (Array.isArray(heroes) ? heroes : []).filter((h) => h && h !== cs).map((h) => {
    const lv = levelOf(h), b = blessingsOf(h);
    return { name: nameOf(h) || t('away.your_hero'), xp: lv && Number.isInteger(lv.xp) ? lv.xp : null, cut: b ? b.permille : 0 };
  });
}

/** THE BAGS AT THE NEAR-FULL LINE among `heroes` (sessions), [{ name, used, cap }], in their order. Pure over the sections. A FULL bag is never
    asked about: the server keeps that hero home (1205-full-bag-stays-home.sql), so "Press again to go" over it was a press that could not go (blind
    player 2026-12-22); the first press goes and its refusal names the hero. */
export function fullBagsOf(heroes) {
  return (Array.isArray(heroes) ? heroes : []).filter(Boolean).map((h) => ({ name: nameOf(h) || '', room: bagRoomOf(h) }))
    .filter((x) => x.room && x.room.near && x.room.used < x.room.cap).map((x) => ({ name: x.name, used: x.room.used, cap: x.room.cap }));
}

/* The ask `ask` (or none) with the bags at the line said first: its words lead with each hero's spaces, and its key carries them, so a bag
   that fills further or is cleared asks afresh ("Wren: bag 97 of 100 · Press again to go"). */
function withBags(ask, full, hunt) {
  if (!Array.isArray(full) || !full.length) return ask;
  const words = full.map((b) => t('hunts.bag_near', { name: b.name, used: whole(b.used), cap: whole(b.cap) })).join(' ');
  const key = 'bag:' + full.map((b) => b.name + '=' + b.used).join(',');
  return ask ? Object.assign({}, ask, { key: ask.key + ':' + key, words: askWords(words, ask.words) }) : { key: hunt + ':' + key, words: askWords(words), tell: false };
}

/* The ask `ask` (or none) with `words` said first, `tag` its place in the key. */
function saidFirst(ask, words, tag, hunt) {
  if (!words) return ask;
  return ask ? Object.assign({}, ask, { key: ask.key + ':' + tag, words: askWords(words, ask.words) }) : { key: hunt + ':' + tag, words: askWords(words), tell: false };
}
/* `o.dry` (hunt-go.js dryWords): a hunt that would end at once, a hero out of Stamina or its supplies out and no gold to spend, is said before anything else. */
const withDry = (ask, dry, hunt) => saidFirst(ask, dry, 'dry', hunt);
/* `o.yard` (yardWords): a party's Start takes a seat out of its training, whose hours are paid up front (played 2026-12-23). */
const withYard = (ask, yard, hunt) => saidFirst(ask, yard, 'yard:' + yard, hunt);

/* `o.bold` (boldJoin): the friend's hunt this press walks into is on Bold. */
const withBold = (ask, bold, hunt) => saidFirst(ask, bold ? t('hunts.join_bold') : '', 'bold', hunt);

/** WHAT A START ENDS AT THE TRAINING YARD: of `heroes` (goingOwn's), each one that trains, "Nim: Stops training.", or ''. Pure over the sections. */
export function yardWords(heroes) {
  return heroes.filter(trainsNow).map((h) => t('summary.crew_one', { name: nameOf(h) || t('away.your_hero'), words: t('away.carry_job_training') })).join(' ');
}

/** ...AND A PARTY'S HUNT AGAIN LEAVES IT THERE (hr_carry_on sends whoever is free), so its ask says who trains first (played 2026-12-23: three went back
    to Wickstead without their healer, unsaid). `ask`: carryAskOf's, over the same `plan`. Pure over the plan. */
export const withTrainees = (ask, plan) => withYard(ask, plan.heroes.filter((h) => h.state === 'busy' && h.why === 'training')
  .map((h) => t('away.carry_training', { name: h.name || t('away.your_hero') })).join(' '), 'go');

/** THE SEATS A LEADER'S START WOULD LEAVE IN TOWN: another seat the server says is away (its page closed past the server's minute) and not
    hunting. The leader's own heroes are never away. [] with no party to lead. Pure. */
export function awaySeatsOf(lead) {
  return lead && lead.isLeader ? lead.seats.filter((s) => s.seat !== lead.me && s.away && !s.hunting) : [];
}

/** The button an armed ask reads: "Go without Corwenna" when it leaves seats in town, else Enter anyway. Pure. */
export const askedPressWords = (ask) => (ask && ask.bring ? (ask.bring.length > 1 ? t('hunts.bring_enter') : t('hunts.bring_enter_one', { name: ask.bring[0].name })) : ask && Array.isArray(ask.without) && ask.without.length ? t('hunts.go_without', { names: listWords(ask.without) }) : t('controls.enter_anyway'));

/** A PARTY'S START, ANSWERED: where it went, and who the server left in town with the seat kept (1127-party-start-leaves-away.sql `left`,
    names the server read): "Party heading to The Sewer · Corwenna: away, seat kept". Pure. */
export const partyWentWords = (hunt, res) => [t('hunts.party_on_way', { ground: huntName(hunt) }), leftWords(res)].filter(Boolean).join(' ');

/** Who an answered Start or Call Out left in town (`left`), and the way in for one its own player must send (2130-party-start-rules.sql); '' with nobody left. Pure. */
export function leftWords(res, room = false) {
  const left = res && Array.isArray(res.left) ? res.left.filter((x) => x && typeof x.name === 'string' && x.name) : [];
  return left.length ? [t('hunts.party_left', { names: listWords(left.map((x) => x.name.slice(0, 40))) }), ownPressWords(left, room)].filter(Boolean).join(' ') : '';
}

/** ...on its window's line, which stands only until the server says they hunt there (hunts.js reads `enterMsg`), but for who stayed behind. */
export function wentHere(sc, hunt, res) {
  const words = partyWentWords(hunt, res);
  if (words === partyWentWords(hunt, null)) sc.enterMsg = words;
  return words;
}

/** The ask of the Hunts page's Return to Town (?ui=iron): it calls every own hero home, so it is asked once, as the hunt bar's Leave Hunt is. */
export const HOME_ASK = 'party-home';

/**
 * BOLD AT THE FLOOR (party audit 2026-11-29 R-16: four Level 5 heroes went into the Sewer on Bold, a death took Dalla to Level 4, under its
 * floor, and the next Enter warned of her): on Bold (only Bold can die) every hero at exactly the ground's floor Level, this one at `level`
 * and each seat at the server's, is named before Enter; '' on Careful or Steady, or with nobody at the floor. `label`: as a label and
 * a count, the new interface's. Pure.
 */
export function boldFloorWords(r, risk, party, level, label = false) {
  if (!r || risk !== 'bold' || !Array.isArray(r.band) || !(r.band[0] > 1)) return '';
  const seats = party ? party.seats.map((s) => ({ name: s.name, level: s.seat === party.me ? level : s.level })) : [{ name: null, level }];
  const at = seats.filter((s) => s.level === r.band[0]);
  if (!at.length) return '';
  if (label) return t(party ? 'hunts.floor_n' : 'hunts.floor_one', { level: r.band[0], n: at.length, of: seats.length });
  if (!party) return t('hunts.bold_floor_you', { level: r.band[0] });
  return t('hunts.bold_floor', { level: r.band[0], who: at.map((s) => t('hunts.seat_lv', { name: s.name, level: s.level })).join(', ') });
}

/* The Level the server states for this hero, or null. */
const levelIn = (cs) => { const lv = levelOf(cs); return lv ? lv.level : null; };

/** The ask of a press away from the ground's page (Hunt again, Start again): the rule's, its words carrying the facts the page shows (how far
    under, the risk, what a death takes). No hero is named as staying in town: Bring is the ground page's.
    `how.heroes`: this account's heroes the press sends (goingOwn), for their bags; this hero alone when absent.
    `how.risk`: the open hunt's, else this hero's own; `how.bold`: it is a friend's, on Bold (boldJoin).
    `how.dry`, `how.yard`: hunt-go.js dryWords and yardWords of those heroes, for a press that starts a hunt.
    @param {{ party?: object|null, rejoining?: boolean, heroes?: any[], risk?: string|null, bold?: boolean, dry?: string, yard?: string }} [how] */
export function goAskOf(cs, hunt, how = {}) {
  const r = rowOf(hunt), level = levelIn(cs), risk = how.risk || riskOn(cs, hunt);
  const ask = r ? enterAskOf({ r, party: how.party || null, level, risk, free: [], rejoining: !!how.rejoining, full: fullBagsOf(how.heroes || [cs]), bold: how.bold, dry: how.dry, yard: how.yard }) : null;
  if (!ask || ask.tell) return ask;
  const blessed = blessingsOf(cs), lv = levelOf(cs);
  /* a hero in range has no range line (rangeWords null): the ask is then only who it leaves in town (QA pass 16: Hunt again threw 4 times a second) */
  const range = rangeWords(r, level, blessed ? blessed.permille : 0, risk, lv && Number.isInteger(lv.xp) ? lv.xp : null, stakesOf(how.heroes, cs));
  return Object.assign(ask, { words: (range ? range.split('\n') : []).concat(ask.words).map(sentence).join(' ') });
}

/** The ask of Set as next hunt, the plan a Carry on follows: the same rule, its press named. */
export function planAskOf(cs, hunt) {
  const ask = enterAskOf({ r: rowOf(hunt), party: null, level: levelIn(cs), risk: riskOn(cs, hunt), free: [], rejoining: false });
  return ask ? { key: ask.key + ':plan', words: t('hunts.plan_anyway_hint'), tell: false } : null;
}

/** Heroes going to their own grounds in one press, [{ slot, name, level, hunt, risk, bag? }]: each ground names who stands under its floor, and
    each bag at the near-full line is named (withBags), or null. Pure. */
export function groupAskOf(heroes) {
  const by = new Map();
  for (const h of heroes) {
    const r = rowOf(h.hunt);
    if (!r || !rangeWords(r, h.level)) continue;
    const k = h.hunt + ':' + h.risk;   // a Risk each, as warnKey's: one ground on two Risks is two warnings
    if (!by.has(k)) by.set(k, { r, risk: h.risk, seats: [] });
    by.get(k).seats.push(h);
  }
  /* ...and each one whose bag stands at the near-full line (goerOf `bag`) */
  const full = heroes.filter((h) => h.bag && h.bag.near && h.bag.used < h.bag.cap).map((h) => ({ name: h.name, used: h.bag.used, cap: h.bag.cap }));
  if (!by.size) return withBags(null, full, 'go');
  const list = [...by];
  return withBags({ key: 'go:' + list.map(([k, g]) => k + ':' + g.seats.map((s) => s.slot).join()).join('|'), tell: false,
    words: askWords(list.map(([, g]) => t('hunts.ask_ground', { ground: huntName(g.r.hunt), who: underWords(g.r, g.seats, g.risk) })).map(sentence).join(' ')) }, full, 'go');
}

/* THE RISK A HERO'S PARTY STARTS ON IS ITS LEADER'S (src/core/hunt/danger.js; QA pass 11 B: "Hew: Mosslight Glade (Careful) · With party" inside a
   Steady party): the seat's leader as the server seats it, or the partner its pending seat joins. One of this account's heroes' own section; another
   account's leader's Risk is not here, so it is not said (undefined). A press keeps the leader who leads (1108-carry-on-keeps-the-leader.sql). */
/** ...BUT A HUNT THE PARTY HAS OPEN THERE PLAYS ITS OWN (QA pass 12: "Wickstead (Bold) · With party" rejoined at Steady after a death): the Risk the
    open hunt stands at, off any of this account's heroes in it (the server's `danger.playing`, whose `from` is the Risk it began on), else what the
    server tells a member who is not in it (`huntRisk`, no `from`). { risk, from? }, or undefined. */
export function leadPlays(account, slot, hunt, joins) {
  const all = account && typeof account.characters === 'function' ? account.characters() : [];
  let c = all.find((o) => o.slot === slot);
  if (c && joins && !partyMembershipOf(c)) c = all.find((o) => nameOf(o) === joins) || c;
  const p = c && partyMembershipOf(c), seated = all.filter((o) => p && partyMembershipOf(o)?.id === p.id);
  const on = seated.map((o) => dangerOf(o)?.playing).find((x) => x?.hunt === hunt);
  if (on) return on;
  if (p && p.huntRisk && p.hunt === hunt) return { risk: p.huntRisk };
  if (p && !p.isLeader) c = seated.find((o) => partyMembershipOf(o).isLeader);
  return c && !p?.anyHunting ? { risk: riskOn(c, hunt) } : undefined;
}

/** The Risk a ground's page speaks of: this hero's own; on the ground its party hunts on without it (`rejoin`), the one that hunt plays, for a member and,
    under ?ui=iron, for its leader too, so the page's press is the way back in, never a restart (review 2026-12-23 H70: a death on Bold left its slain leader
    "Restart on Bold" and no Rejoin). */
export const riskHere = (ctx, cs, hunt, rejoin) => (rejoin === hunt && (uiIron(ctx.doc) || !partyMembershipOf(cs)?.isLeader) && (leadPlays(ctx.account, cs.slot, hunt) || {}).risk) || riskOn(cs, hunt);

/** THE RISK SHOWN FOR A FRIEND'S HUNT THIS HERO WOULD WALK INTO: `cs`'s party hunts and no hero of this account leads it. 'none' where the page was told
    of none; null for any other hunt (one led from here is on the Risk its own player picked), which no press says. A hero in no party, planned beside one of
    this account's (`joins`, 1106), walks into THAT hero's party's hunt when it is on this ground. Read as the press is made. */
export function friendRisk(account, cs, hunt) {
  const all = account && typeof account.characters === 'function' ? account.characters() : [], own = partyMembershipOf(cs);
  const joins = own ? null : (companyPlanOf(cs) || {}).joins, c = joins ? all.find((o) => o.slot === joins.slot) : cs, p = own || (c && partyMembershipOf(c));
  if (!p || p.isLeader || !p.anyHunting || (joins && p.hunt !== hunt) || starterOf(c, all)) return null;
  return (leadPlays(account, c.slot, hunt) || {}).risk || 'none';
}

/** WOULD THIS HERO WALK INTO A FRIEND'S HUNT ON BOLD, the one Risk that can kill it. Display only. */
export const boldJoin = (account, cs, hunt) => friendRisk(account, cs, hunt) === 'bold';

/** The seconds a told friend still has, on a window's line while its press is out. @param {{ pending?: boolean, msg?: string }} sc */
export const toldWait = (sc, repaint) => (n) => { if (sc.pending) { sc.msg = t('hunts.told_wait', { n }); repaint(); } };

/** One account hero's facts for groupAskOf: the open session's, else the roster's own Level (a hero not open still goes with a Carry on). */
export function goerOf(account, slot, hunt, joins) {
  const cs = account && typeof account.character === 'function' ? account.character(slot) : null;
  const row = cs || !account || typeof account.lastRoster !== 'function' ? null : (account.lastRoster() || []).find((r) => r.slot === slot);
  return { slot, hunt, name: (cs && nameOf(cs)) || (row && row.name) || t('away.your_hero'), level: cs ? levelIn(cs) : row ? row.level : null, risk: leadPlays(account, slot, hunt, joins)?.risk,
    /* the bag's room, an open hero's only (item-sections.js bagRoomOf): a hero not open is not read */
    bag: cs ? bagRoomOf(cs) : null };
}

/** THE FRIENDS A CARRY ON ASKS ABOUT (blind playthrough 2026-12-13: a friend stood in town, unasked): the press takes a friend's seat that is ready
    (1588-carry-on-with-friends.sql, the server's plan `friends`), so the only one asked about is here and cannot go yet (no stamina, a full bag): wait, or go.
    One who is away, was taken out by its own player, or goes into a Bold hunt by its own press is never asked about: the card's line says it, and it joins later with its own Carry on. Names in seat order, once each. Pure. */
export function friendsLeftOf(plan) {
  return [...new Set((plan && Array.isArray(plan.friends) ? plan.friends : []).filter((f) => !f.go && !['away', 'stays', 'bold_own'].includes(f.why)).map((f) => f.name))];
}

/** The ask of the press a Carry on plan is for: every hero it would send, each on its own ground, and the friends it would leave in town
    (`without`, so the armed press reads "Go without Annika" as a leader's Start does). */
export function carryAskOf(account, plan) {
  const going = (plan && Array.isArray(plan.heroes) ? plan.heroes : []).filter((h) => h.state === 'go' && h.hunt);
  /* ...and each that starts with no Stamina, or nothing to eat and no gold to buy it, on its own ground (played 2026-12-23) */
  const own = going.map((h) => ({ cs: account && typeof account.character === 'function' ? account.character(h.slot) : null, hunt: h.hunt })).filter((h) => h.cs);
  const dry = [tiredWords(own.map((h) => h.cs)), own.map((h) => emptyWords([h.cs], h.hunt)).find(Boolean)].filter(Boolean).join(' ');
  /* ...and a friend's hunt already under way on Bold, as its own Join asks */
  const ask = withDry(withBold(groupAskOf(going.map((h) => Object.assign(goerOf(account, h.slot, h.hunt, h.joins), h.name ? { name: h.name } : {}))), going.some((h) => h.running && h.risk === 'bold'), 'go'), dry, 'go');
  const left = friendsLeftOf(plan);
  if (!left.length) return ask;
  const stay = t(left.length > 1 ? 'hunts.stay_town_many' : 'hunts.stay_town', { names: listWords(left) });
  return { key: (ask ? ask.key : 'go') + ':without:' + left.join(), tell: false, without: left, words: askWords(sentence(stay), ask ? ask.words : '') };
}
