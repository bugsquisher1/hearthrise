// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-live.js — THE RUNNING HUNT'S TOTALS ON ITS REPORT (?ui=iron): THE HUNT ANALYZER'S OWN NUMBERS.
//
// Hunting review 2026-12-23 H32: a minute in, the report said 7 kills and 2,470 XP beside an Analyzer at 6,900. It summed each hero's own last save, and
// a hero off the screen is read minutes apart. While the hunt runs the totals and the loot are the Analyzer's instead: the server's party view in the
// envelope on screen, with what plays between saves (../hud-predict.js). DISPLAY ONLY: no press reads them, and the ended hunt's cards replace them.
//
//   toldOf(ctx, cur, cards)  the cards the header and Net Profit sum, and the loot rows to count by   ·   evenOf(cards)  whether they were saved together
// ════════════════════════════════════════════════════════════════════════
import { analyzerOf, sessionClockMs, serverNowOf } from '../../session/hunt-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { heroNow, partyNow } from '../hud-predict.js';

/* saves this far apart are one moment's: a party's settle is one, its heroes' answers land seconds apart */
const TOGETHER_MS = 60000;

/* an analyzer view as the figures of a card (../../hunt-view/summary-model.js buildSummary) */
const asCard = (v, ms) => ({ ms, kills: v.kills, xp: v.levelXp, gold: v.gold, lootValue: v.lootValue, balance: v.balance, xpH: v.perHour.levelXp, balanceH: v.perHour.balance });

/** { list, loot }: `list` the cards to sum, one for the whole party when every seat is this account's; `loot` [{ item, count }] of the same, or null to
 *  count the cards' own. An ended hunt, or one the server sent no analyzer for: the cards as they are. */
export function toldOf(ctx, cur, cards) {
  const cs = ctx.character, a = cur && cur.live ? analyzerOf(cs) : null;
  if (!a) return { list: cur ? [...cards.values()] : [], loot: null };
  const p = partyMembershipOf(cs), ms = sessionClockMs(a, serverNowOf(cs));
  const whole = !!p && !!a.party && p.seats.length > 1 && ctx.peers().filter((o) => (partyMembershipOf(o) || {}).id === p.id).length >= p.seats.length;
  const view = whole ? partyNow(cs, a.party) : heroNow(cs, a.hero), one = asCard(view, ms);
  return { list: whole ? [one] : [...cards].map(([slot, c]) => (slot === cs.slot ? one : c)), loot: whole || cards.size === 1 ? view.loot : null };
}

/** False while the heroes' own saves of a running hunt stand apart: a part of the party's total would be of different moments. Pure. */
export function evenOf(cards) {
  const ms = [...cards.values()].filter((c) => c.live && Number.isFinite(c.ms)).map((c) => c.ms);
  return ms.length < 2 || Math.max(...ms) - Math.min(...ms) <= TOGETHER_MS;
}
