// ════════════════════════════════════════════════════════════════════════
// src/shell/party-result.js — A PARTY HUNT'S CARD NAMES THE WHOLE PARTY (Tyler's playtest 2026-12-07: "it's not obvious to me here that
// i'm in a party").
//
// At the top of a party hunt's Hunt summary, one row a seat: who, the Level it went from and to, its Level XP and its gold. An own hero's
// figures are its own card's (the same ground, ended at the same moment or started at the same moment: summary-recorder.js, the server's
// tally); another player's hero shows its name and the Level the party section gives, and no figure this account cannot know. The hero on
// screen is marked. A run ground (the Burning Tower, the Catacombs) adds each own hero's floor (room): where its own run ended, or that it
// still climbs (qa-mid-1211 e: a climb knocks each hero out on a floor of its own). A hero in no party, a training card or a ground ended
// alone shows nothing. Display only.
//
//   partyResultRows(cs, cur, peers, summariesOf)  the rows (pure)
//   mateCardsOf(cs, cur, peers, summariesOf)  the other own heroes' cards of the same hunt, for Top loot (pure)
//   partySpotHead(hunt)  the run column's head ('' off a run)
//   partyTimes(cs, cur, peers, summariesOf)  who left when and why, under the table (./hunt-times.js)
//   partyResultHtml()  /  patchPartyResult(el, doc, rows, head)
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf, partyPeopleOf } from '../session/party-sections.js';
import { nameOf } from '../session/item-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { towerOf } from '../session/tower-sections.js';
import { catacombOf } from '../session/catacomb-sections.js';
import { runRulesOf } from '../data/tower.js';
import { sanitizeSummaries, goldKeptOf } from '../hunt-view/summary-model.js';
import { rows, text, cls, element, prop } from '../render/paint.js';
import { whole, gold } from '../render/format.js';
import { t } from '../render/player-text.js';
import { timesOf, stillOut } from './hunt-times.js';

/* a card's gold as its own result block says it: kept (coins less the store supplies paid), else the coins of an older record */
const goldOf = (c) => { const k = goldKeptOf(c); return k ? k.net : c.gold; };

/* A PARTY HUNT'S CARDS ARE THE ONES OF ONE GROUND AT ONE TIME: two hunts that ran together for over half of the shorter one. So a hero who fell in
   the first minute, joined late or climbed on (qa-mid-1211 e: Corwen and Brask out at Floor 30, Mirela and Tobin at 34) is in it, and the hunt before
   it on the same ground is not (review 2026-12-23 H56: the hero who died was missing, and its lost XP with it). A hunt still on (`live`) runs from
   its `since`. A card with no length of its own counts when the two ended within a minute. */
const SAME_END_MS = 60000, TOGETHER_MS = 10000;
const fin = Number.isFinite;
const spanOf = (c) => { const end = c.live ? Infinity : c.at, start = c.live ? c.since : c.at - c.ms; return fin(start) && end > start ? { start, end } : null; };
export function sameHunt(c, cur) {
  if (c.hunt !== cur.hunt) return false;
  const a = spanOf(c), b = spanOf(cur);
  if (!a || !b) return fin(c.at) && fin(cur.at) && Math.abs(c.at - cur.at) < SAME_END_MS;
  const both = Math.min(a.end, b.end) - Math.max(a.start, b.start);
  return both > 0 && both * 2 >= Math.min(a.end - a.start, b.end - b.start);
}

/* two hunts that began or ended together, as a party's do: two heroes each alone on one ground were sent there one after the other */
function atOnce(c, cur) {
  const a = spanOf(c), b = spanOf(cur);
  return !!a && !!b && Math.min(Math.abs(a.start - b.start), Math.abs(a.end - b.end)) < TOGETHER_MS;
}

/* A RUN'S SECTION for a hero on a run ground (the Tower's or the Catacombs'), or null */
const runSectionOf = (o, hunt) => { const run = runRulesOf(hunt); return !run || !o ? null : run.family === 'catacomb' ? catacombOf(o) : towerOf(o); };
/* WHERE AN OWN HERO'S RUN STANDS: the floor (room) its run of `card` ended on, the one after the last it cleared or the one it started on
   (tower-words.js climbEnd), from its own section; 'on' while the same climb still runs for it; null when no section says */
export function spotOf(o, card, hunt) {
  const sec = runSectionOf(o, hunt);
  if (!sec) return null;
  if (!card) return sec.run ? 'on' : null;
  const last = sec.last && sec.last.session === String(card.id).toLowerCase() ? sec.last : null;
  return last ? (last.top !== null ? last.top + 1 : last.start) : null;
}

/* A CLIMB'S GOLD COUNTS WHAT ITS FIRST FLOORS PAID (playtest loop 12: 34,000 gp paid, and every hero's row read a loss): the server's own sum
   for that climb (1375-tower-first-gold.sql), which the hunt's ledger leaves out */
export function firstGoldOf(o, card, hunt) {
  const run = runRulesOf(hunt), sec = run && run.family !== 'catacomb' ? towerOf(o) : null, last = sec && sec.last;
  return last && last.firstGold > 0 && last.session === String(card.id).toLowerCase() ? last.firstGold : 0;
}

/**
 * @param {object} cs  the hero on screen
 * @param {object} cur  its card (sanitized summary: hunt, at, ms, lvFrom, lvTo, xp, gold, train)
 * @param {object[]} peers  the account's open heroes
 * @param {(o: object) => object[]} cardsOf  a hero's kept cards (summary-recorder.js summariesOf)
 * @returns {{seat: number, name: string, self: boolean, own: boolean, slot: number|null, lvFrom: number|null, lvTo: number|null, xp: number|null, gold: number|null,
 *   spot: number|'on'|null}[]}
 */
export function partyResultRows(cs, cur, peers, cardsOf) {
  const p = cs ? partyMembershipOf(cs) : null;
  if (!p || !cur || cur.train || p.seats.length < 2) return [];
  const people = partyPeopleOf(cs), me = people.get(p.me);
  const out = [];
  for (const s of p.seats) {
    const who = people.get(s.seat);
    const o = s.seat === p.me ? cs : me && who && who.id === me.id ? (peers || []).find((x) => x && x.slot === who.slot) : null;
    const card = o === cs ? cur : o ? sanitizeSummaries(cardsOf(o)).find((c) => sameHunt(c, cur)) || null : null;
    /* an own seat still on this run (its card not landed) is a row of it; one that was not on this hunt (it sat in town, or joined after)
       is none */
    const h = o && !card ? huntOf(o) : null;
    const on = !!h && !h.ended && h.huntId === cur.hunt && spotOf(o, null, cur.hunt) === 'on';
    if (o && !card && !on) continue;
    out.push({ seat: s.seat, name: o ? nameOf(o) || s.name : s.name, self: o === cs, own: !!o, slot: o ? o.slot : null,
      lvFrom: card ? card.lvFrom : s.level, lvTo: card ? card.lvTo : s.level, xp: card ? card.xp : null, gold: !card ? null : goldOf(card) === null ? null : goldOf(card) + firstGoldOf(o, card, cur.hunt),
      spot: on ? 'on' : o ? spotOf(o, card, cur.hunt) : null });
  }
  return out.length > 1 ? out : [];
}

/**
 * THE PARTY'S OWN FINDS (playtest 2026-12-20: Top loot told only the hero on screen): each OTHER own hero's card of this same party hunt (the
 * rows above read the same cards), with its finder. Another player's hero is not this account's to read. [{ hero, name, loot, card }], [] off a party.
 * `then` (?ui=iron): the party is the one of THAT hunt, by its cards, not today's (review 2026-12-23: a hero out for training was missing from an
 * older hunt's report, a third of the damage with it). A hero in another party now is of the hunt when both went in, or came home, at one time.
 * Pure over the sections and `cardsOf`.
 */
export function mateCardsOf(cs, cur, peers, cardsOf, then = false) {
  const seated = seatedCards(cs, cur, peers, cardsOf);
  if (!then || !cs || !cur || cur.train) return seated;
  const rest = (peers || []).filter((o) => o && o !== cs && !seated.some((m) => m.hero === o));
  return seated.concat(rest.flatMap((o) => {
    const card = sanitizeSummaries(cardsOf(o)).find((c) => sameHunt(c, cur) && atOnce(c, cur));
    return card ? [{ hero: o, name: nameOf(o) || '', loot: card.loot, card }] : [];
  }));
}

/* the own heroes seated beside `cs` now that have a card of the hunt */
function seatedCards(cs, cur, peers, cardsOf) {
  const p = cs ? partyMembershipOf(cs) : null;
  if (!p || !cur || cur.train || p.seats.length < 2) return [];
  const people = partyPeopleOf(cs), me = people.get(p.me);
  return p.seats.flatMap((s) => {
    const who = people.get(s.seat);
    const o = s.seat !== p.me && me && who && who.id === me.id ? (peers || []).find((x) => x && x.slot === who.slot) : null;
    const card = o ? sanitizeSummaries(cardsOf(o)).find((c) => sameHunt(c, cur)) : null;
    return card ? [{ hero: o, name: nameOf(o) || s.name, loot: card.loot, card }] : [];
  });
}

/** The run column's head for `hunt`: Floor on the Tower, Room in the Catacombs, '' off a run ground. Pure. */
export function partySpotHead(hunt) {
  const run = runRulesOf(hunt);
  return !run ? '' : t(run.family === 'catacomb' ? 'summary.party_col_room' : 'summary.party_col_floor');
}

/** WHY A ROW READS A LOSS (playtest loop 23: a second climb read minus gold on every row, and nothing said why): under the table when a row's gold is below
    zero, what the column counts, and on the Tower that floor gold is paid once an account. `head`: partySpotHead's. Pure. */
export function partyGoldNote(list, head = '') {
  if (!list.some((r) => r.gold !== null && r.gold < 0)) return '';
  return t(head === t('summary.party_col_floor') ? 'summary.party_gold_loss_tower' : 'summary.party_gold_loss');
}

/** The block's skeleton, at the top of the card. */
export function partyResultHtml() {
  return '<section class="hsum-party" hidden><h4 class="hw-ledger-head is-on">' + t('summary.party_head') + '</h4>'
    + '<table class="hsum-party-t"><thead><tr><th scope="col">' + t('summary.party_col_hero') + '</th><th scope="col">' + t('summary.party_col_level') + '</th>'
    + '<th scope="col" class="is-num hsum-party-spot" hidden></th>'
    + '<th scope="col" class="is-num">' + t('summary.party_col_xp') + '</th><th scope="col" class="is-num">' + t('summary.party_col_gold') + '</th></tr></thead><tbody></tbody></table><p class="hsum-party-note" hidden></p><h4 class="hw-ledger-head hsum-h-times is-on" hidden>' + t('summary.times_head') + '</h4><dl class="hsum-times"></dl></section>';
}

/** A row's Level cell: "5 → 6", "6", or a dash only when no Level is known. A hero whose start stamp was never taken (one not on screen
    as its hunt began, or a first hunt: summary-model.js levelLine gives no `from`) reads its Level now (critic 1 F23, 2026-12-13: the first
    party table read "–" in every Level cell). Pure. */
export const levelWords = (r) => (r.lvFrom === null ? (r.lvTo === null ? '–' : String(r.lvTo)) : r.lvTo !== null && r.lvTo !== r.lvFrom ? r.lvFrom + ' → ' + r.lvTo : String(r.lvFrom));
/* a run's spot in words: its floor (room), "Climbing" ("Descending") while its run goes on, a dash when no section says */
const spotWords = (r, head) => (r.spot === 'on' ? t(head === t('summary.party_col_room') ? 'summary.party_descending' : 'summary.party_climbing')
  : r.spot === null ? '–' : whole(r.spot));

/** A party hunt's Time in Hunt (./hunt-times.js) for the hero on screen: its own card, its mates' and who hunts on. */
export const partyTimes = (cs, cur, peers, cardsOf) => {
  if (!cs || !cur || cur.live) return [];
  const mates = mateCardsOf(cs, cur, peers, cardsOf);
  return timesOf({ cur, party: [{ name: nameOf(cs) || '', card: cur }, ...mates], out: stillOut(peers, cur, [cs, ...mates.map((m) => m.hero)]) });
};

/** Patch the block with `list` (partyResultRows); hidden when it is empty. `head`: the run column's head (partySpotHead), '' for none; `times`: partyTimes. */
export function patchPartyResult(el, doc, list, head = '', times = []) {
  if (!el) return;
  prop(el, 'hidden', !list.length);
  prop(el.querySelector('.hsum-h-times'), 'hidden', !times.length);
  rows(el.querySelector('.hsum-times'), times.map((r, i) => ({ r, i })), { key: (x) => String(x.i), build: () => element(doc, '<div><dt></dt><dd></dd></div>'),
    patch: (row, { r }) => { text(row.children[0], r[0]); text(row.children[1], r[1]); } });
  const spotHead = el.querySelector('.hsum-party-spot');
  prop(spotHead, 'hidden', !head);
  text(spotHead, head);
  const note = partyGoldNote(list, head), noteEl = el.querySelector('.hsum-party-note');
  prop(noteEl, 'hidden', !note);
  text(noteEl, note);
  rows(el.querySelector('tbody'), list, {
    key: (r) => String(r.seat),
    build: () => element(doc, '<tr><th scope="row"></th><td></td><td class="is-num hsum-party-spot"></td><td class="is-num"></td><td class="is-num"></td></tr>'),
    patch: (tr, r) => {
      cls(tr, 'is-self', r.self);
      cls(tr, 'is-ally', !r.own);
      text(tr.children[0], r.name);
      text(tr.children[1], levelWords(r));
      cls(tr.children[1], 'is-up', r.lvTo !== null && r.lvFrom !== null && r.lvTo > r.lvFrom);
      prop(tr.children[2], 'hidden', !head);
      text(tr.children[2], head ? spotWords(r, head) : '');
      text(tr.children[3], r.xp === null ? '–' : '+' + whole(r.xp));
      text(tr.children[4], r.gold === null ? '–' : (r.gold < 0 ? '−' : '+') + gold(Math.abs(r.gold)));
    },
  });
}
