// ════════════════════════════════════════════════════════════════════════
// src/session/tower-starts.js — WHO HOLDS THE PARTY'S START BACK, by the server's own rule.
//
// A party starts no higher than the last landing EVERY hero in it has cleared: hr_run_record takes the lowest best of the seats, and
// hr_mode_checkpoints lists each landing up to it (2027-05-08-catacombs.sql, 2027-04-24-tower-climb.sql). startsNext reads the same rule one
// landing further: which heroes have still to clear the next one. tests/tower-iron.mjs TI-1 runs both SQL functions over many random parties
// and holds this to them. It gates nothing and sends nothing: the starts themselves are only ever the server's list, and when that list and
// the bests on screen do not agree (an envelope older than a seat's climb) this says nothing at all.
// ════════════════════════════════════════════════════════════════════════

/** The last landing at or under `best`, 0 for none. Pure. */
export const landingOf = (best, every) => Math.floor(Math.max(0, best || 0) / every) * every;

/**
 * The next start and who has still to earn it, or null when it cannot be said.
 *   o.every        floors to a landing (the section's rules)
 *   o.top          the last floor there is
 *   o.checkpoints  the starts the server lists
 *   o.heroes       [{ name, best }] the hero and every other seat, each at its best
 * Answers { low, need, start, all, solo, short: [names], heroes: [{ ...hero, landing, ok }] }: `low` the last landing all have cleared, `need` the
 * next one, `start` the floor it opens, `short` the heroes under it. Pure.
 */
export function startsNext({ every, top, checkpoints, heroes }) {
  if (!heroes.length || !checkpoints.length) return null;
  const stood = heroes.map((h) => ({ ...h, landing: landingOf(h.best, every) }));
  const low = Math.min(...stood.map((h) => h.landing)), need = low + every;
  if (low !== checkpoints[checkpoints.length - 1] || need > top) return null;
  const list = stood.map((h) => ({ ...h, ok: h.landing >= need })), short = list.filter((h) => !h.ok).map((h) => h.name);
  return { low, need, start: need + 1, all: short.length === list.length, solo: list.length === 1, short, heroes: list };
}
