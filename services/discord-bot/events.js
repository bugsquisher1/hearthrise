// services/discord-bot/events.js — the live events' rows as the bot tells them, for /events and the leaderboard's message.

/* An event written as rows that meet (src/data/live-events.js `joins`) is one event. */
/** The calendar's rows as events, soonest first; one that is over early is left out. */
export function joined(rows, book) {
  const out = [];
  for (const e of rows.slice().sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts))) {
    const known = book.events[e.id] || {}, name = (e.names && e.names.en) || known.name;
    if (!name || e.over) continue;
    const head = out.find((x) => x.name === name && x.pm === e.pm && x.ends === Date.parse(e.starts));
    if (head) { head.ends = Date.parse(e.ends); continue; }
    out.push({ name, pm: e.pm, dial: e.dial, ground: known.ground || (e.scope || []).map((id) => (book.grounds.find((g) => g.id === id) || {}).name).find(Boolean) || null, starts: Date.parse(e.starts), ends: Date.parse(e.ends) });
  }
  return out;
}
/** What an event does, in the game's words. */
export function does(e) {
  const pct = Math.round((e.pm - 1000) / 10);
  if (e.dial === 'xpPm') return `+${pct}% Level XP${e.ground ? ' in ' + e.ground : ''}`;
  if (e.dial === 'findPm') return `+${pct}% Rare drop chance${e.ground ? ' in ' + e.ground : ''}`;
  return 'World boss';
}
/** Discord's own clock: 'R' counts down, 'f' is the reader's date and time. */
export const stamp = (ms, how) => `<t:${Math.floor(ms / 1000)}:${how}>`;
