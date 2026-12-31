// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-cards.js — WHOSE CARDS A HUNT REPORT TELLS (?ui=iron): every own hero's card of one party hunt, one a hero.
//
// A hero who fell and went back in has two cards for one party hunt, the one it fell with and the one it came home with (review 2026-12-23 H56: Rook
// lost 178 XP and a Level, rejoined, and the report read "XP Gained 0" with no Deaths). So a hero's cards of the hunt are read as one: what each came
// to, summed, the Level from the first to the last, and every death, each still under its own session (`parts`). Pure over the stored cards.
//
//   cardsOf(ctx, cur, mates)  slot -> card, the hero on screen's first   ·   joinCards(main, list)  a hero's cards as one
//   partsOf(card)  the cards behind it   ·   idsOf(card)  their sessions   ·   sessionsOf(ctx, cur, cards)  the whole hunt's   ·   depthOf(cur, cards)  the hunt's Depth facts   ·   depthSaid(d, live)  the one its header names   ·   deathsOf(cs, card)  its deaths, each with its killer
//   findsOf(ctx, cards, { loot, rares, newest })  the finds and Rares of a hunt with a joined card, the earlier session's too
//   historyOf(ctx, list, cur)  Hunt History's rows: one a hunt, each with the kills its report opens on
// ════════════════════════════════════════════════════════════════════════
import { deathLogOf } from '../../session/character-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { piecesFoundIn } from '../../session/piece-sections.js';
import { sanitizeSummaries } from '../../hunt-view/summary-model.js';
import { liveSummaryOf, summariesOf } from '../../hunt-view/summary-recorder.js';
import { crewOf } from '../company-chores.js';
import { topLoot } from '../loot-for.js';
import { sameHunt, mateCardsOf } from '../party-result.js';

/* the server rates a hunt once it is this long (hr_hunt_stats_of per_hour), and so does a hunt told by two cards */
const RATED_MS = 600000;
const HOUR_MS = 3600000;

export const partsOf = (card) => (card ? card.parts || [card] : []);
export const idsOf = (card) => partsOf(card).map((c) => c.id);

/* a sum only when every card says its part */
const sum = (list, k) => (list.every((c) => Number.isFinite(c[k])) ? list.reduce((n, c) => n + c[k], 0) : null);
/* rows of the same name added up: `at` is where a row keeps its count, what stands before it is its name */
function tally(lists, at) {
  const by = new Map();
  for (const row of lists.flatMap((l) => l || [])) { const k = row.slice(0, at).join('|'), had = by.get(k); if (had) had[at] += row[at]; else by.set(k, row.slice()); }
  return [...by.values()];
}
const SUMS = Object.freeze(['ms', 'kills', 'xp', 'gold', 'lootValue', 'balance', 'dealt', 'healed', 'taken']);

/** The longest of a hero's cards of the hunt: the one whose bar and Depth tell the most of it. */
export const longestOf = (card) => partsOf(card).filter((c) => c.report).reduce((a, b) => (a && (a.ms || 0) >= (b.ms || 0) ? a : b), null);

/** The hunt's own Depth facts: a finished hunt's from the hero who was in it longest, so one who fell and went back in tells the Retreats from before too. */
export function depthOf(cur, cards) {
  if (!cur) return null;
  const read = (c) => c.report && c.report.depth, all = cur.live ? [] : [...cards.values()].flatMap(partsOf).filter(read), long = all.reduce((a, b) => ((b.ms || 0) > (a.ms || 0) ? b : a), cur);
  return read(long) || read(cur) || null;
}

/** The Depths the header names, { now, deep }, 0 for none: where a hunt still on stands, as the hunt's bar says (review 2026-12-23 H83: "Depth 5" over a bar that
    read 2), and the deepest it reached, the night's best (reviews, 2026-12-31: "Depth 1" over a night that reached 38). Pure. */
export const depthSaid = (d, live) => { const now = d && live ? d.held || 0 : 0, deep = d ? Math.max(d.deep || 0, d.held || 0) : 0; return { now, deep: deep > now ? deep : 0 }; };

/** A hero's cards of one hunt as one: `main` the card it is told by (its session, its end, its report), `list` all of them, `main` too. */
export function joinCards(main, list) {
  if (list.length < 2) return main;
  const parts = list.slice().sort((a, b) => (a.live ? 1 : 0) - (b.live ? 1 : 0) || a.at - b.at), last = parts[parts.length - 1], out = Object.assign({}, main, { parts });
  for (const k of SUMS) out[k] = sum(parts, k);
  const hourly = (n) => (Number.isFinite(n) && out.ms >= RATED_MS ? Math.round(n * HOUR_MS / out.ms) : null);
  const began = parts.find((c) => Number.isInteger(c.lvFrom)), ended = parts.slice().reverse().find((c) => Number.isInteger(c.lvTo)), ups = new Map();
  for (const [sk, from, to] of parts.flatMap((c) => c.ups || [])) ups.set(sk, [sk, ups.has(sk) ? ups.get(sk)[1] : from, to]);
  return Object.assign(out, { xpH: hourly(out.xp), balanceH: hourly(out.balance), rawXpH: null, goldH: null, wasteH: null,
    lvFrom: began ? began.lvFrom : null, lvTo: ended ? ended.lvTo : null, ups: [...ups.values()].filter(([, from, to]) => to > from),
    loot: tally(parts.map((c) => c.loot), 1), stored: tally(parts.map((c) => c.stored), 1), supplies: tally(parts.map((c) => c.supplies), 2), standing: tally(parts.map((c) => c.standing), 1),
    first: [...new Set(parts.flatMap((c) => c.first || []))] }, last.live ? { live: true, since: last.since, saved: last.saved } : null);
}

/** Each own hero's card of this hunt, by slot: the hero on screen's `cur`, then its party's (`mates`, ../party-result.js mateCardsOf). A card is of the
    hunt when it ran beside one that is, so a hero who fell, came back and fell again is in it whole; a hunt still on reads each hero's own analyzer. */
export function cardsOf(ctx, cur, mates) {
  const cs = ctx.character, out = new Map();
  if (!cur) return out;
  const party = partyMembershipOf(cs), grouped = !!party && party.seats.length > 1 && !cur.train;
  const own = grouped ? ctx.peers().filter((o) => o !== cs && (partyMembershipOf(o) || {}).id === party.id) : [];
  const told = [cur], open = [];
  const now = (o) => { const c = cur.live ? liveSummaryOf(o) : null; return c && c.hunt === cur.hunt ? c : null; };
  for (const o of own) { const c = now(o); if (c) { open.push({ o, c }); told.push(c); } }
  for (const m of mates || []) if (m.card) { open.push({ o: m.hero, c: m.card }); told.push(m.card); }
  const beside = (mates || []).filter((m) => m.card).map((m) => m.hero);   // a mate of that hunt may be in no party with this hero now
  let left = grouped || beside.length ? [...new Set([cs, ...own, ...beside])].flatMap((o) => sanitizeSummaries(summariesOf(o)).map((c) => ({ o, c }))).filter(({ c }) => c.hunt === cur.hunt && !told.some((x) => x.id === c.id)) : [];
  for (let grew = true; grew;) {
    const next = left.filter(({ c }) => told.some((x) => sameHunt(c, x)));
    grew = next.length > 0;
    for (const n of next) { open.push(n); told.push(n.c); }
    left = left.filter((n) => !next.includes(n));
  }
  const join = (o, main) => { const mine = open.filter((x) => x.o === o).map((x) => x.c), top = main || mine.find((c) => c.live) || mine.reduce((a, b) => (b.at > a.at ? b : a)); return joinCards(top, main ? [main, ...mine] : mine); };
  out.set(cs.slot, join(cs, cur));
  for (const { o } of open) if (!out.has(o.slot)) out.set(o.slot, join(o, null));
  return out;
}

/** Every session of the hunt a report tells, in lower case as a Rare names its own: its cards', and those the player's other heroes hunt on in since
    (hunting review 2026-12-23 H161: what they found after the leader fell read "From Earlier Hunts" on an account's first hunt). */
export function sessionsOf(ctx, cur, cards) {
  const on = cur && !cur.live ? ctx.peers().map(liveSummaryOf).filter((c) => c && sameHunt(c, cur)) : [];
  return new Set([...cards.values()].flatMap(idsOf).concat(on.map((c) => c.id)).map((id) => String(id).toLowerCase()));
}

/** The report's loot rows and Rares ({ loot, rares }, hunt-summary.js's own) as they are, or read again where a hero has more than one card (the finds
    of the session it fell in are the hunt's too) or the hunt is still on. */
export function findsOf(ctx, cards, { loot, rares, newest }) {
  const cs = ctx.character, all = [...cards.values()], joined = all.some((c) => c.parts);
  /* a hunt still on tells every own hero's Rares too: opened mid-hunt they fell out of "Found This Hunt", 4 to 1 (review 2026-12-23 H41) */
  if (!joined && !all.some((c) => c.live)) return { loot, rares };
  const peers = ctx.peers(), hero = (slot) => (slot === cs.slot ? cs : peers.find((o) => o.slot === slot) || null);
  const own = [...cards].map(([slot, c]) => ({ hero: hero(slot), c })).filter((x) => x.hero).map(({ hero: o, c }) => ({ hero: o, name: nameOf(o) || '', loot: c.loot || [], c }));
  const seen = new Set(rares.map((x) => x.p.id)), more = own.flatMap((x) => idsOf(x.c).flatMap((id) => piecesFoundIn(x.hero, id)).map((p) => ({ p, by: x.hero === cs ? '' : x.name }))).filter((x) => !seen.has(x.p.id));
  const mine = own.find((x) => x.hero === cs);
  return { loot: !joined ? loot : topLoot(newest ? [cs, ...crewOf(peers, cs)] : [], mine ? mine.loot : [], own.filter((x) => x !== mine), nameOf(cs) || '', cs.slot), rares: rares.concat(more) };
}

/** The deaths a hero's card keeps, each with who struck it down from the account's death log. */
export function deathsOf(cs, card) {
  return partsOf(card).flatMap((c, n, parts) => {
    /* the wait before the hero hunted again, on the death that ended this part (review 2026-12-31: the report never said the hero came back) */
    const next = parts[n + 1], from = next ? (next.live ? next.since : next.at - next.ms) : NaN, back = Number.isFinite(from) && Number.isFinite(c.at) && from > c.at ? from - c.at : null;
    const kept = c.report && Array.isArray(c.report.deaths) ? c.report.deaths : [], log = kept.length ? (deathLogOf(cs) || []).filter((d) => d.session === c.id) : [];
    return kept.map(([xp, saved, blessings], i) => ({ xp, saved, blessings, monster: (log[i] || {}).monster || null, back: i === kept.length - 1 ? back : null }));
  });
}

/* Hunt History as it was last read: the cards it came from change only when a hunt ends, and reading eight hunts for four heroes is no paint's work */
const HISTORY = { key: '', rows: [] };
/** HUNT HISTORY, ONE ROW A HUNT (review 2026-12-23 H162: a leader who fell, rejoined and left read "3 kills" over a report of 1,423, and the same hunt
    stood there again as "1,025 kills. Died"): `list`, the hero's cards newest first, without the hunt on show (`cur`) and without the earlier parts of a
    hunt already in the list, each row with the kills its own report counts. */
export function historyOf(ctx, list, cur) {
  const cs = ctx.character, peers = ctx.peers(), sign = (o) => summariesOf(o).map((c) => c.id + ':' + c.kills).join();
  const key = [cs.slot, (partyMembershipOf(cs) || {}).id, cur && cur.id, list.map((c) => c.id + ':' + c.kills).join(), ...peers.map(sign)].join('|');
  if (HISTORY.key === key) return HISTORY.rows;
  const told = new Set(), rows = [];
  const read = (s) => { const cards = cardsOf(ctx, s, s.live ? [] : mateCardsOf(cs, s, peers, summariesOf, true)); for (const id of idsOf(cards.get(cs.slot))) told.add(id); return [...cards.values()]; };
  if (cur) read(cur);
  for (const s of list) if (s !== cur && !told.has(s.id)) rows.push(Object.assign({}, s, { kills: s.kills === null ? null : Math.max(...read(s).map((c) => c.kills || 0)) }));
  return Object.assign(HISTORY, { key, rows }).rows;
}
