// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-live.js — THE RUNNING HUNT'S TOTALS ON ITS REPORT (?ui=iron): THE HUNT ANALYZER'S OWN NUMBERS.
//
// Hunting review 2026-12-23 H32: a minute in, the report said 7 kills and 2,470 XP beside an Analyzer at 6,900. It summed each hero's own last save, and
// a hero off the screen is read minutes apart. While the hunt runs the totals and the loot are the Analyzer's instead: the server's party view in the
// envelope on screen, with what plays between saves (../hud-predict.js). DISPLAY ONLY: no press reads them, and the ended hunt's cards replace them.
//
//   toldOf(ctx, cur, cards)  the cards the header and Net Profit sum, and the loot rows to count by   ·   evenOf(cards)  whether they were saved together
//   comingHome(ctx, cur)  whether a hero of the party is still on its way out, so its part is missing
//   sinceOf(ctx, cur)  when the hunt began, the party's start for a hero who rejoined
//   counted(card)  whether the server has counted that hero yet   ·   allOwn(ctx)  whether every seat of the party is this account's   ·   readMates(ctx, cur, cards)  the player's other heroes read again after a save
// ════════════════════════════════════════════════════════════════════════
import { analyzerOf, sessionClockMs, serverNowOf } from '../../session/hunt-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { heroNow, mateNow, partyNow } from '../hud-predict.js';
import { liveSummaryOf } from '../../hunt-view/summary-recorder.js';
import { partsOf } from './report-cards.js';

/* saves this far apart are one moment's: a party's settle is one, its heroes' answers land seconds apart */
const TOGETHER_MS = 60000;

/* a party the player called home lands a hero at a time, up to a flush apart; past this a hero still out hunts on alone, and the figures stand without it */
const COMING_MS = 40000;
/** True while a hero of the player's own party is still on its way out of the hunt `cur` tells: its part is not counted, so the totals and Net Profit wait
 *  (played 2026-12-24: half the hunt's XP and gold for 20 s, then the rest). */
export const comingHome = (ctx, cur) => !!cur && !cur.live && cur.reason === 'left' && (serverNowOf(ctx.character) ?? Date.now()) - cur.at < COMING_MS && ctx.peers().some((o) => {
  const p = partyMembershipOf(ctx.character), c = o !== ctx.character && p && (partyMembershipOf(o) || {}).id === p.id ? liveSummaryOf(o) : null;
  return !!c && c.hunt === cur.hunt && (typeof o.leaveAt !== 'function' || o.leaveAt() !== null);   // one that hunts on is not coming: its party's report read a dash for 40 s (audit 91)
});

/* an analyzer view as the figures of a card (../../hunt-view/summary-model.js buildSummary) */
const asCard = (v, ms) => ({ ms, kills: v.kills, xp: v.levelXp, gold: v.gold, lootValue: v.lootValue, balance: v.balance, xpH: v.perHour.levelXp, balanceH: v.perHour.balance });

/** True with no friend's hero in the party: the server's party view is then the player's own, and the cards are the whole party's. `cards`: nor in the
 *  hunt they tell, whose seats that took damage it names (a friend who had left since: the player's two read 75% and 98% "of Party Total" of three). */
export function allOwn(ctx, cards = null) {
  const p = partyMembershipOf(ctx.character), own = [ctx.character, ...ctx.peers()].map(nameOf);
  const hit = cards ? [...cards.values()].flatMap(partsOf).flatMap((c) => (c.report && c.report.depth && c.report.depth.took) || []) : [];
  return (!p || ctx.peers().filter((o) => (partyMembershipOf(o) || {}).id === p.id).length >= p.seats.length) && hit.every(([name]) => !name || own.includes(name));
}

/** { list, loot }: `list` the cards to sum, one for the whole party when every seat is this account's; `loot` [{ item, count }] of the same, or null to
 *  count the cards' own. An ended hunt, or one the server sent no analyzer for: the cards as they are. */
export function toldOf(ctx, cur, cards) {
  const cs = ctx.character, a = cur && cur.live ? analyzerOf(cs) : null;
  if (!a) return { list: cur ? [...cards.values()] : [], loot: null };
  const p = partyMembershipOf(cs), whole = !!p && !!a.party && p.seats.length > 1 && allOwn(ctx), ms = sessionClockMs(a, serverNowOf(cs), whole);
  const view = whole ? partyNow(cs, a.party) : heroNow(cs, a.hero), one = asCard(view, ms);
  /* with a friend along, each own hero is its own save and what the kills since it paid (hunting review 2026-12-23 H128: only the hero on screen counted) */
  const even = !whole && evenOf(cards), mate = (slot, c) => { const o = c.live && even ? ctx.peers().find((x) => x.slot === slot) : null, v = o ? analyzerOf(o) : null; return v ? asCard(mateNow(cs, v.hero), ms) : c; };
  return { list: whole ? [one] : [...cards].map(([slot, c]) => (slot === cs.slot ? one : mate(slot, c))), loot: whole || cards.size === 1 ? view.loot : null };
}

/** When the running hunt `cur` tells began: for a hero who rejoined its party's, the party's start, as the Duration beside it says ("Hunting since 7:20 PM"
 *  over 6h 34m, played 2026-12-25). */
export function sinceOf(ctx, cur) {
  const p = partyMembershipOf(ctx.character), on = p && allOwn(ctx) ? ctx.peers().filter((o) => (partyMembershipOf(o) || {}).id === p.id).map(liveSummaryOf) : [];
  return Math.min(cur.since, ...on.filter((c) => c && c.hunt === cur.hunt && c.since).map((c) => c.since));
}

/** False for a hero of a running hunt before its first save, about 90 s in: its zeros are no results (town review 2026-12-23 T108: "Healing Done 0"). Pure. */
export const counted = (c) => !c.live || ['kills', 'xp', 'dealt', 'taken', 'healed'].some((k) => c[k] > 0);

/* hero -> the save of the hero on screen it was last read for */
const READ = new WeakMap();

/** A hunting hero off the screen is pushed nothing at a save (character-session.js _armHuntPoll), so with a friend along its card stood on an old one.
    While the running report is open it is read once after each save of the hero on screen. In a party of the player's own four only a hero not counted
    yet is (H156: a dash for minutes after the server had saved it); the totals are the party's own there. A plain read: nothing is settled by it. */
export function readMates(ctx, cur, cards) {
  if (!cur || !cur.live || !savesOf(cards).length) return;
  const top = Math.max(...savesOf(cards)), key = cur.id + ':' + top, own = allOwn(ctx), saved = counted(cur);
  for (const o of ctx.peers()) {
    const c = o === ctx.character ? null : cards.get(o.slot);
    if (!c || !c.live || !(counted(c) ? !own && top - c.saved > TOGETHER_MS : saved) || READ.get(o) === key) continue;
    READ.set(o, key); o.load().catch(() => {});
  }
}

/* when each hunting hero's card was saved, never how long it has been in: one who went back in is hours behind the others there (H138) */
const savesOf = (cards) => [...cards.values()].filter((c) => c.live && Number.isFinite(c.saved)).map((c) => c.saved);

/** False while the heroes' own saves of a running hunt stand apart: a part of the party's total would be of different moments. Pure. */
export function evenOf(cards) {
  const ms = savesOf(cards);
  return ms.length < 2 || Math.max(...ms) - Math.min(...ms) <= TOGETHER_MS;
}
