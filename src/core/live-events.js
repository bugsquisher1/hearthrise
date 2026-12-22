// ============================================================
// src/core/live-events.js — A LIVE EVENT'S DIAL AT A KILL'S OWN TIME (lane/c-live-events; Tyler 2026-11-07 approved "live events from data").
//
// The server decides who an event is live for and when (2027-03-22-live-events.sql hr_live_xp_windows: a window holds the instant AND the
// type's switch is on for the hero's account), and hands each member its windows as [[fromMs, toMs, pm], ...]: the Level XP dial in force
// over [fromMs, toMs), already summed and capped by the server. This file only answers which window holds an instant, so the settle and the
// browser's live view pay a kill by its own combat time, never by when the settle ran (the designer's rule 2), viewed or not.
// No window holds the instant: 1000, the row as written. A malformed window is no window (the server's numbers, never repaired here).
//
// A GROUND WEEKEND'S DIAL (1583-ground-weekends.sql hr_live_find_windows, the member read's `live_finds`) is the same shape and the same read:
// how much likelier a Rare is on the ground its row names, by the kill's own time (findMultFor; hunt-rewards.js).
//
// PURE ESM, dual-runtime. No clock, no randomness: the instant is the kill's (xp-share.js passes sc.atMs).
// ============================================================

/** The dial (permille) that `windows` ([[fromMs, toMs, pm], ...]) give at `atMs`; 1000 when none holds it. */
export function pmAt(windows, atMs) {
  if (!Array.isArray(windows) || !Number.isFinite(atMs)) return 1000;
  for (const w of windows) {
    if (!Array.isArray(w) || w.length !== 3) continue;
    const [from, to, pm] = w;
    if (Number.isFinite(from) && Number.isFinite(to) && Number.isInteger(pm) && pm >= 0 && atMs >= from && atMs < to) return pm;
  }
  return 1000;
}

/**
 * THE PER-HERO XP HOOK (xp-share.js `sc.xpMultOf(hero, atMs)`) for `sides` (member sides: { mi: { key }, member: { unitId } }), each
 * member's windows read by `windowsOf(side)`. Null when no member has a window, so a hunt with no event live runs exactly as before.
 */
export function xpMultFor(sides, windowsOf) {
  const live = (sides || []).map((s) => [s, windowsOf(s)]).filter(([, w]) => Array.isArray(w) && w.length);
  if (!live.length) return null;
  return (hero, atMs) => {
    const hit = live.find(([s]) => s.member && s.member.unitId === (hero && hero.id));
    return hit ? pmAt(hit[1], atMs) / 1000 : 1;
  };
}

/** THE PER-HERO RARE FIND HOOK (hunt-rewards.js `ctx.findMultOf(hero, atMs)`): the same read over each member's ground weekend windows. */
export const findMultFor = xpMultFor;

/**
 * A TAVERN ROUND'S PARTY DAMAGE HOOK (combat-sim.js `ctx.dmgPmOf(members, atMs)`; owner 2026-12-22; 1629-round-bonus.sql hr_round_windows): each
 * member's windows are its own account's bought hours, and the largest one that holds `atMs` among the members handed in (the party standing at
 * that instant) covers all of them, once: two buyers in one party are worth one. Permille of a hero's damage; 1000 with none. Null when no
 * member has a window, so a party that bought nothing runs exactly as before.
 */
export function partyDmgFor(sides, windowsOf) {
  const live = new Map((sides || []).map((s) => [String(s.mi.key), windowsOf(s)]).filter(([, w]) => Array.isArray(w) && w.length));
  if (!live.size) return null;
  return (members, atMs) => members.reduce((pm, m) => Math.max(pm, live.has(String(m.key)) ? pmAt(live.get(String(m.key)), atMs) : 1000), 1000);
}
