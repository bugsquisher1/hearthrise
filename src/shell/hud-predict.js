// ════════════════════════════════════════════════════════════════════════
// src/shell/hud-predict.js — THE HUNT HUD BETWEEN SAVES: DISPLAY ONLY, REPLACED BY EVERY SAVE.
//
// Under the flush (supabase/functions/hr-accrue/hunt-settle.js flushDue) a watched hunt is saved about every 90 s, so the numbers a
// save carries (Level XP, kills, coin, loot value) would step every 90 s while the fight plays smoothly. This module lets the hunt
// HUD's XP ring and the analyzer's totals rise between saves from the SAME combat prediction the screen already plays
// (src/hunt-view/live-engine.js gainsSince: the viewer's own Level XP and the kills it stood in the world for, after the envelope's
// saved point). Level XP and kills are the engine's own; coin and loot value are what those kills are worth on average (each kind's
// coin range and drop chances at the shop's own bids, split by the heroes there): the drop stream is the server's alone.
//
// NEVER MERGED UPWARD (CLAUDE.md §6). Every figure is the LATEST SAVED figure plus what the prediction played AFTER that save's
// point, recomputed from scratch on each read: a save that lands lower than the prediction ran (it ran ahead, or diverged) replaces
// it, and nothing keeps the larger. NOTHING MAY SPEND IT: only the two HUD widgets read this module (tests/hunt-view-core.mjs HUD-3
// confines it); no gate, intent or purchase does, and every one of those reads the saved envelope. SUPPLIES the same (QA pass 11 B): the food
// socket, the bar's counts and the analyzer's supply lines are the saved counts less what the screen has played since (suppliesSince).
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS } from '../data/monsters.js';
import { REVEAL_BANDS } from '../data/loot-bands.js';
import { analyzerOf, huntOf, huntBagOf, settingsOf, bidOf, playedSince } from '../session/hunt-sections.js';
import { carriedOf } from '../session/item-sections.js';

/** What a kind's kills are worth on average to one hero there (`share`: 1 / the heroes there a kill, summed; `coin`: the same times each
    swing's coin multiple, the Danger scale's dial, src/hunt-view/hud-ledger.js): { gold, loot } at the shop's bids. */
function worth(kind, share, coin, bid) {
  const row = MONSTERS[kind];
  if (!row) return { gold: 0, loot: 0 };
  const gold = Array.isArray(row.gp) ? coin * (Number(row.gp[0]) + Number(row.gp[1])) / 2 : 0;
  let loot = 0;
  for (const d of row.drops || []) {
    if (REVEAL_BANDS.includes(d.band)) continue;   // a rare piece is the server's reveal, saved at once
    const b = bid(d.id);
    if (b !== null) loot += share * Math.min(1, Math.max(0, Number(d.ch) || 0)) * b;
  }
  return { gold, loot };
}

/** The prediction's gains `g` (live-engine.js gainsSince) as HUD figures: { levelXp, kills, gold, lootValue }. Pure. */
export function gainsFigures(g, bid) {
  if (!g) return null;
  let kills = 0, gold = 0, loot = 0;
  for (const n of Object.values(g.kills || {})) kills += n;
  const coin = g.coin || g.share || {};
  for (const [kind, x] of Object.entries(g.share || {})) { const w = worth(kind, x, Number(coin[kind]) || 0, bid); gold += w.gold; loot += w.loot; }
  return { levelXp: Math.max(0, Math.floor(g.lx || 0)), kills, gold: Math.floor(gold), lootValue: Math.floor(loot) };
}

/**
 * THE VIEWER'S GAINS SINCE ITS LAST SAVE: what its running prediction played after the saved point of the envelope it holds (the
 * analyzer's settled point, else the hunt's pose instant), as HUD figures; null when no prediction runs (unviewed, joining, failed,
 * the hunt over) or the envelope names no saved point.
 */
export function huntGains(cs) {
  const link = cs && cs.liveLink;
  const eng = link && link.engine;
  /* (out of seeds or ended it holds its world, and the canvas with it: the HUD holds too, never back to the last save) */
  if (!eng || typeof eng.gainsSince !== 'function' || !(eng.running() || (typeof eng.stalled === 'function' && eng.stalled())) || link.failure) return null;
  const at = savedAt(cs);
  return at === null ? null : gainsFigures(eng.gainsSince(at), bidOf(cs));
}

/* The saved point of the envelope this character holds (the analyzer's settled point, else the hunt's pose instant, else the hunt's own start:
   nothing is saved of it yet), or null out of a hunt. */
function savedAt(cs) {
  const h = huntOf(cs);
  if (!h || h.ended) return null;
  const a = analyzerOf(cs);
  const at = a && Number.isFinite(a.settledMs) ? a.settledMs : h.poseAtMs;
  return Number.isFinite(at) ? at : Number.isFinite(h.huntFromMs) ? h.huntFromMs : null;
}

/** The viewer's supplies since its last save, as the screen plays them: { used, bought } ({ item: count }; own uses, store buys), or null. */
export function suppliesSince(cs) {
  const at = savedAt(cs);
  return at === null ? null : playedSince(cs, at);
}

/** Item `id`'s stock as the screen plays it: the server's count `n` less the uses played since that save. Pure. */
export const stockNow = (n, used, id) => Math.max(0, n - ((used && used[id]) || 0));

/** What the hero carries on screen (carriedOf), the uses played since the save taken off an open hunt's bag: the food socket and the bar's counts. */
export function carriedNow(cs, since = suppliesSince(cs)) {
  const bag = carriedOf(cs);
  if (!bag || !since || !huntBagOf(cs)) return bag;
  return bag.map((l) => ({ id: l.id, qty: stockNow(l.qty, since.used, l.id) })).filter((l) => l.qty > 0);
}

/* The analyzer's supply rows with what was played since the save: own uses, and store buys at the store's own price (the server's). */
function suppliesWith(rows, since, price) {
  const out = rows.map((r) => ({ ...r }));
  const add = (item, source, n, gold) => {
    const r = out.find((x) => x.item === item && x.source === source);
    if (r) Object.assign(r, { count: r.count + n, gold: r.gold === null || gold === null ? null : r.gold + gold });
    else out.push({ item, source, count: n, gold });
  };
  for (const [id, n] of Object.entries(since.used)) add(id, 'own', n, 0);
  for (const [id, n] of Object.entries(since.bought)) add(id, 'store', n, price(id) === null ? null : price(id) * n);
  return out;
}

/** The analyzer's hero with the supplies played since the save (`since`: suppliesSince): the rows, Supplies cost and the balance (a new object). */
export function suppliedHero(hero, since, cs) {
  if (!hero || !since || !Array.isArray(hero.supplies)) return hero;
  const store = new Map(((settingsOf(cs) || {}).store || []).map((b) => [b.id, b.price]));
  const price = (id) => (store.has(id) ? store.get(id) : null);
  let cost = 0;
  for (const [id, n] of Object.entries(since.bought)) cost += n * (price(id) || 0);
  return Object.assign({}, hero, { supplies: suppliesWith(hero.supplies, since, price), waste: hero.waste === null ? null : hero.waste + cost,
    storePaid: Number.isFinite(hero.storePaid) ? hero.storePaid + cost : hero.storePaid, balance: hero.balance === null ? null : hero.balance - cost });
}

/** The analyzer's hero view with the gains added to the saved totals (a new object; balance moves with coin and loot). Pure. */
export function predictedHero(hero, f) {
  if (!hero || !f) return hero;
  const add = (v, d) => (v === null || v === undefined ? v : v + d);
  return Object.assign({}, hero, { kills: add(hero.kills, f.kills), levelXp: add(hero.levelXp, f.levelXp), gold: add(hero.gold, f.gold),
    lootValue: add(hero.lootValue, f.lootValue), balance: add(hero.balance, f.gold + f.lootValue), predicted: true });
}

/** The hub's vitals with the XP ring filled by the gains (heroVitalsOf's into / need); never a whole ring before the save says the Level. Pure. */
export function predictedVitals(v, f) {
  if (!v || !f || !(v.need > 0) || v.into === null) return v;
  return Object.assign({}, v, { xpPct: Math.max(0, Math.min(0.999, (v.into + f.levelXp) / v.need)), predicted: true });
}
