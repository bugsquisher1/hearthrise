// ════════════════════════════════════════════════════════════════════════
// services/discord-bot/board.js — THE LEADERBOARD CHANNEL'S ONE MESSAGE, edited in place: the highest Levels, the best climbs, and what event is on.
//
// The database calls about every ten minutes (./feed.js, the same call), and the message is written again from hr_bot_ask('board'). Discord counts the
// event's clock down by itself (<t:…:R>), so ten minutes old is never wrong about time. The message's address is a secret: it holds the webhook's.
// ════════════════════════════════════════════════════════════════════════
import { does, joined, stamp } from './events.js';
import { momentStrip } from './picture.js';
import { cut, plain } from './words.js';

const GOLD = 0xc9a24b, FILE = 'leaders.png';
const ranked = (rows, say) => rows.map((r, i) => `\`${String(i + 1).padStart(2)}\` **${plain(r.name)}** ${say(r)}`).join('\n');

/** `attachments: []` with no picture: an edit that says nothing of them keeps the old one, and a hero who left would still stand on it. The message, or null when the database had nothing to say (the old one stays up). */
export async function board(r, { book, art, now }) {
  if (!r || !r.ok) return null;
  const top = r.level || [], looks = top.slice(0, 3).map((h) => h.look).filter(Boolean);
  /* first in the middle, as on a podium */
  const file = art && looks.length ? await momentStrip(art, { looks: looks.length === 3 ? [looks[1], looks[0], looks[2]] : looks, big: [top[0].level, 'Top Level'] }).catch(() => null) : null;
  const events = joined(r.events || [], book).filter((e) => e.ends > now), on = events.filter((e) => e.starts <= now), next = events.find((e) => e.starts > now);
  const climbs = r.climbs || {}, field = (name, value, inline) => ({ name, value: cut(value, 1024), inline });
  const fields = [
    field('The Tower', ranked(climbs.tower || [], (c) => `Floor ${c.score}`), true),
    field('The Catacombs', ranked(climbs.catacomb || [], (c) => `Depth ${c.score}`), true),
    field('On now', on.map((e) => `**${plain(e.name)}**: ${does(e)}, ends ${stamp(e.ends, 'R')}`).join('\n'), false),
    field('Next event', next ? `**${plain(next.name)}**: ${does(next)}, starts ${stamp(next.starts, 'R')}` : '', false),
  ].filter((f) => f.value);
  return { message: { embeds: [{ color: GOLD, title: 'Highest Levels', description: ranked(top, (h) => `Level ${h.level}${book.roles[h.role] ? ' ' + book.roles[h.role] : ''}`) || "Nobody's on the board yet.",
    fields, ...(file ? { image: { url: 'attachment://' + FILE } } : {}), footer: { text: 'Updates itself' }, timestamp: new Date(now).toISOString() }], ...(file ? {} : { attachments: [] }), allowed_mentions: { parse: [] } },
  file: file && { name: FILE, bytes: file, alt: `The top heroes: ${top.slice(0, 3).map((h) => h.name).join(', ')}` } };
}
