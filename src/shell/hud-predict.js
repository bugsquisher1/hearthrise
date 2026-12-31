// ════════════════════════════════════════════════════════════════════════
// src/shell/hud-predict.js — THE HUNT HUD BETWEEN SAVES: DISPLAY ONLY, REPLACED BY EVERY SAVE.
//
// Under the flush (supabase/functions/hr-accrue/hunt-settle.js flushDue) a watched hunt is saved about every 90 s, so the numbers a
// save carries (Level XP, kills, coin, loot value) would step every 90 s while the fight plays smoothly. This module lets the hunt
// HUD's XP ring and the analyzer's totals rise between saves from the SAME combat prediction the screen already plays
// (src/hunt-view/live-engine.js gainsSince: the viewer's own Level XP and the kills it stood in the world for, after the envelope's
// saved point). The arithmetic is the ledger's (src/hunt-view/hud-ledger.js, loaded with the engine). Level XP and kills are the engine's own;
// coin is the least those kills can have paid (each kind's lowest roll, split by the heroes there), so the save adds to it and never takes any back. LOOT IS NEVER PREDICTED: the drop stream is
// the server's alone, and its value stands over the list of what dropped, one read for both (QA pass 11: an average kill's "Unsold loot value
// 2 gp" over "Loot collected: Nothing yet", and 311 over a list of 309).
//
// NEVER MERGED UPWARD (CLAUDE.md §6). Every figure is the LATEST SAVED figure plus what the prediction played AFTER that save's
// point, recomputed from scratch on each read: a save that lands lower than the prediction ran (it ran ahead, or diverged) replaces
// it, and nothing keeps the larger. NOTHING MAY SPEND IT: only the HUD widgets read this module (tests/hunt-view-core.mjs HUD-3
// confines it); no gate, intent or purchase does, and every one of those reads the saved envelope. SUPPLIES the same (QA pass 11 B): the food
// socket, the bar's counts and the analyzer's supply lines are the saved counts less what the screen has played since (suppliesSince).
// ════════════════════════════════════════════════════════════════════════
import { analyzerOf, huntOf, pricesOf, playedSince } from '../session/hunt-sections.js';
import { carriedOf } from '../session/item-sections.js';


/**
 * THE VIEWER'S GAINS SINCE ITS LAST SAVE: what its running prediction played after the saved point of the envelope it holds (the
 * analyzer's settled point, else the hunt's pose instant), as HUD figures; null when no prediction stands (unviewed, joining, failed,
 * the hunt over: the engine holds no world) or the envelope names no saved point. Out of seeds or ended it holds its world, and the
 * canvas with it: the HUD holds too, never back to the last save.
 */
export const huntGains = (cs) => cs?.liveLink?.engine.gainsSince?.(savedAt(cs))?.figures() || null;

/** A held task's kills on the ground being hunted as the screen plays them: the server's count (tally section) plus its monster's kills since that
    save (it stood still 90 s beside a Kills line that rose), one short of done until the server says done. Elsewhere the server's own. */
export function taskKills(cs, x) {
  const since = x.done || huntOf(cs)?.huntId !== x.hunt ? 0 : huntGains(cs)?.kinds[x.monster] || 0;
  return Math.max(x.kills, Math.min(x.target - 1, x.kills + since));
}

/* The saved point of the envelope this character holds (the analyzer's settled point, else the hunt's pose instant, else the hunt's own start:
   nothing is saved of it yet), or null out of a hunt. */
function savedAt(cs) {
  const h = huntOf(cs);
  return !h || h.ended ? null : analyzerOf(cs)?.settledMs ?? h.poseAtMs ?? h.huntFromMs;
}

/** The viewer's supplies since its last save, as the screen plays them: { used, bought } ({ item: count }; own uses, store buys), or null. */
export const suppliesSince = (cs) => playedSince(cs, savedAt(cs));

/** Item `id`'s stock as the screen plays it: the server's count `n` less the uses played since that save. Pure. */
export const stockNow = (n, used, id) => Math.max(0, n - (used?.[id] || 0));

/** What the hero carries on screen (carriedOf), the uses played since the save taken off an open hunt's bag: the food socket and the bar's counts. */
export function carriedNow(cs, since = suppliesSince(cs)) {
  const bag = carriedOf(cs);
  return bag && since ? bag.map((l) => ({ ...l, qty: stockNow(l.qty, since.used, l.id) })).filter((l) => l.qty > 0) : bag;
}

/* A view with the gold a running climb's first floors paid (hunt-sections.js viewOf climbGold) in its gold, its profit and their rates (none in the first ten minutes). */
const climbed = (v) => (v?.climbGold ? { ...v, gold: v.gold + v.climbGold, balance: v.balance + v.climbGold,
  perHour: v.climbGoldH ? { ...v.perHour, goldAndLoot: v.perHour.goldAndLoot + v.climbGoldH, balance: v.perHour.balance + v.climbGoldH } : v.perHour } : v);

/** The analyzer's hero view `hero` with what was played since its save: the gains on the saved totals (hud-ledger.js gainedHero), and the
    supplies at the store's own prices (suppliedHero). A new object, or `hero` itself with no prediction. */
export function heroNow(cs, hero) {
  const f = huntGains(cs), since = suppliesSince(cs), h = climbed(hero && f ? f.gained(hero) : hero);
  return h && since ? since.supplied(h, pricesOf(cs).store) : h;
}

/** Another of the player's heroes in the same party, its saved view `hero` with what the kills since paid one hero (the hero on screen `cs`'s gains: a kill's
    coin and XP are split evenly between heroes at like Levels). `hero` itself with no prediction. */
export const mateNow = (cs, hero) => climbed((hero && huntGains(cs)?.gained(hero)) || hero);

/** The analyzer's party view `party` with what the whole party played since the save (hud-ledger.js crewOf), or `party` itself with no prediction. */
export function partyNow(cs, party) {
  const g = cs?.liveLink?.engine.gainsSince?.(savedAt(cs));
  return climbed(party && g?.crew ? g.crew.supplied(g.figures().crew.gained(party), pricesOf(cs).store) : party);
}

/** The hub's vitals `v` with the XP ring filled by the gains (hud-ledger.js ringWith), or `v` itself with no prediction. */
export const vitalsNow = (cs, v) => huntGains(cs)?.ring(v) ?? v;
