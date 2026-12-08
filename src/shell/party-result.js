// ════════════════════════════════════════════════════════════════════════
// src/shell/party-result.js — A PARTY HUNT'S CARD NAMES THE WHOLE PARTY (Tyler's playtest 2026-12-07: "it's not obvious to me here that
// i'm in a party").
//
// At the top of a party hunt's Hunt summary, one row a seat: who, the Level it went from and to, its Level XP and its gold. An own hero's
// figures are its own card's (the same ground, ended at the same moment: summary-recorder.js, the server's tally); another player's hero
// shows its name and the Level the party section gives, and no figure this account cannot know. The hero on screen is marked. A hero in
// no party, a training card or a ground ended alone shows nothing. Display only.
//
//   partyResultRows(cs, cur, peers, summariesOf)  the rows (pure)
//   partyResultHtml()  /  patchPartyResult(el, doc, rows)
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf, partyPeopleOf } from '../session/party-sections.js';
import { nameOf } from '../session/item-sections.js';
import { sanitizeSummaries, goldKeptOf } from '../hunt-view/summary-model.js';
import { rows, text, cls, element } from '../render/paint.js';
import { whole, gold } from '../render/format.js';
import { t } from '../render/player-text.js';

/* a card's gold as its own result block says it: kept (coins less the store supplies paid), else the coins of an older record */
const goldOf = (c) => { const k = goldKeptOf(c); return k ? k.net : c.gold; };

/* two cards of one party hunt end within this of each other (the party's one settle) */
const SAME_END_MS = 60000;

/**
 * @param {object} cs  the hero on screen
 * @param {object} cur  its card (sanitized summary: hunt, at, lvFrom, lvTo, xp, gold, train)
 * @param {object[]} peers  the account's open heroes
 * @param {(o: object) => object[]} cardsOf  a hero's kept cards (summary-recorder.js summariesOf)
 * @returns {{seat: number, name: string, self: boolean, own: boolean, lvFrom: number|null, lvTo: number|null, xp: number|null, gold: number|null}[]}
 */
export function partyResultRows(cs, cur, peers, cardsOf) {
  const p = cs ? partyMembershipOf(cs) : null;
  if (!p || !cur || cur.train || p.seats.length < 2) return [];
  const people = partyPeopleOf(cs), me = people.get(p.me);
  const out = [];
  for (const s of p.seats) {
    const who = people.get(s.seat);
    const o = s.seat === p.me ? cs : me && who && who.id === me.id ? (peers || []).find((x) => x && x.slot === who.slot) : null;
    const card = o === cs ? cur : o ? sanitizeSummaries(cardsOf(o)).find((c) => c.hunt === cur.hunt && Math.abs(c.at - cur.at) < SAME_END_MS) : null;
    /* a seat that was not on this hunt (it sat in town, or joined after) is no row of it */
    if (o && !card) continue;
    out.push({ seat: s.seat, name: o ? nameOf(o) || s.name : s.name, self: o === cs, own: !!o,
      lvFrom: card ? card.lvFrom : s.level, lvTo: card ? card.lvTo : s.level, xp: card ? card.xp : null, gold: card ? goldOf(card) : null });
  }
  return out.length > 1 ? out : [];
}

/** The block's skeleton, at the top of the card. */
export function partyResultHtml() {
  return '<section class="hsum-party" hidden><h4 class="hw-ledger-head is-on">' + t('summary.party_head') + '</h4>'
    + '<table class="hsum-party-t"><thead><tr><th scope="col">' + t('summary.party_col_hero') + '</th><th scope="col">' + t('summary.party_col_level') + '</th>'
    + '<th scope="col" class="is-num">' + t('summary.party_col_xp') + '</th><th scope="col" class="is-num">' + t('summary.party_col_gold') + '</th></tr></thead><tbody></tbody></table></section>';
}

const levelWords = (r) => (r.lvFrom === null ? '–' : r.lvTo !== null && r.lvTo !== r.lvFrom ? r.lvFrom + ' → ' + r.lvTo : String(r.lvFrom));

/** Patch the block with `list` (partyResultRows); hidden when it is empty. */
export function patchPartyResult(el, doc, list) {
  if (!el) return;
  el.hidden = !list.length;
  rows(el.querySelector('tbody'), list, {
    key: (r) => String(r.seat),
    build: () => element(doc, '<tr><th scope="row"></th><td></td><td class="is-num"></td><td class="is-num"></td></tr>'),
    patch: (tr, r) => {
      cls(tr, 'is-self', r.self);
      cls(tr, 'is-ally', !r.own);
      text(tr.children[0], r.name);
      text(tr.children[1], levelWords(r));
      cls(tr.children[1], 'is-up', r.lvTo !== null && r.lvFrom !== null && r.lvTo > r.lvFrom);
      text(tr.children[2], r.xp === null ? '–' : '+' + whole(r.xp));
      text(tr.children[3], r.gold === null ? '–' : (r.gold < 0 ? '−' : '+') + gold(Math.abs(r.gold)));
    },
  });
}
