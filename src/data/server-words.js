// src/data/server-words.js — THE ENGLISH THE SERVER WRITES (System lines in chat, the rooms' names), read in the player's language (lane/pt-br).
//
// The server writes one English line for everyone (hr_town_show, hr_hearth_burn, hr_chest_open, hr_world_notice_rare, hr_boss_call_felled,
// the Town Works' gift, hr_live_events_announce). Each is here as `its English: the words read`, the English a key, so it stays English while the
// words are put in the language (src/data/lang.js). A line no row matches is read as the server wrote it. tests/lang-pack.mjs holds every
// body those functions write to a row. PURE ESM.
import { say, fill, loc } from './lang.js';
import { ROOM_RUNGS } from './homestead-tiers.js';

/** A room and its rung, as hr_home_view splits an offer's name ("Garden — Kitchen Garden"), read by src/session/home-sections.js. */
loc(Array.from(new Set(Object.values(ROOM_RUNGS).flat().flatMap((r) => r.name.split(' — ')))));

/** A hero's line, read after its name. {boss}, {rarity}, {show} and {key} are the server's own names for them. */
export const HERO_LINES = Object.freeze({
  'found {item} in {hunt}.': 'found {item} in {hunt}.',
  'found a {rarity}: {item} ({traits}).': 'found a {rarity}: {item} ({traits}).',
  'found a {rarity}: {item}.': 'found a {rarity}: {item}.',
  'found a {rarity} Seal.': 'found a {rarity} Seal.',
  'found the {item} in the Hearth Chest ({key})': 'found the {item} in the Hearth Chest ({key})',
  'fed the Great Hearth a {item}.': 'fed the Great Hearth a {item}.',
  'found a Hearth Mold in {place}.': 'found a Hearth Mold in {place}.',
  'forged a Hearthforged {item} at the Great Hearth.': 'forged a Hearthforged {item} at the Great Hearth.',
  'threw {show} on the Great Hearth.': 'threw {show} on the Great Hearth.',
  'stood a round at the Tavern.': 'stood a round at the Tavern.',
  'and party called out {boss} and brought him down.': 'and party called out {boss} and brought him down.',
  'called out {boss} alone and brought him down.': 'called out {boss} alone and brought him down.',
});

/** A find as the server words it (1511-rare-sealed.sql v_body): `what` its marks, null for one still sealed. A HERO_LINES line. */
export const findBody = (rarity, what) => 'found a ' + rarity + (what ? ': ' + what + '.' : ' Seal.');

/** The town's line, its name in it. The server writes a live event's line once, with the day and time in UTC (hr_live_events_announce): it reads as how
    long is left ({left}), worked out from the line's own moment, and as PAST_LINES has it once that time has come. Never a clock time (owner, 2026-12-22). */
export const TOWN_LINES = Object.freeze({
  'The Weighhouse Hall has its footings.': 'The Weighhouse Hall has its footings.',
  'The Weighhouse Hall has its frame.': 'The Weighhouse Hall has its frame.',
  'The Weighhouse Hall has its walls.': 'The Weighhouse Hall has its walls.',
  'The Weighhouse Hall is finished.': 'The Weighhouse Hall is finished.',
  'Havora Hearthrise: +{pct}% Level XP until {when}': 'Hearthrise: +{pct}% Level XP. Ends in {left}.',
  'Havora Mossback is at the Mill Pond until {when}': 'Mossback is at the Mill Pond. Leaves in {left}.',
  'Havora Hearthrise over. Next: {when}': 'Hearthrise ended. Starts again in {left}.',
  'Havora Christmas Event: +{pct}% Level XP until {when}': 'Christmas Event: +{pct}% Level XP. Ends in {left}.',
  'Havora Christmas Event ended': 'Christmas Event ended.',
  'Havora Mossback went back up the brook. Next: {when}': 'Mossback went back up the brook. Returns in {left}.',
  'Havora {ground} Weekend: +{pct}% Rare Drop Chance until {when}': '{ground} Weekend: +{pct}% Rare Drop Chance. Ends in {left}.',
  'Havora {ground} Weekend over': '{ground} Weekend ended.',
  /* a planned shutdown and an announcement (2071-gm-notices.sql) */
  'Havora server shutdown: {when}': 'Server shutdown in {left}.',
  'Havora server shutdown moved: {when}': 'Server shutdown moved. It starts in {left}.',
  'Havora server shutdown canceled': 'Server shutdown canceled.',
  'Havora server online': 'The server is back online.',
  'Havora announcement: {said}': 'Announcement: {said}',
  /* Find the Game Master (2075-gm-find.sql) */
  'Havora {hero} found the Game Master ({n} of 3)': '{hero} found the Game Master ({n}/3).',
  'Havora find the game master is over': 'Find the Game Master ended.',
  /* an event a Game Master made (2060-gm-events.sql hr_gm_events_announce), its name and its line the server's: last, so each line above is read first */
  'Havora {event}: +{pct}% Level XP until {when}': '{event}: +{pct}% Level XP. Ends in {left}.',
  'Havora {event}: +{pct}% Rare Drop Chance in {hunt} until {when}': '{event}: +{pct}% Rare Drop Chance in {hunt}. Ends in {left}.',
  'Havora {event} ended': '{event} ended.',
  'Havora {event}: {said}': '{event}: {said}',
});
export const PAST_LINES = Object.freeze({
  'Havora Hearthrise: +{pct}% Level XP until {when}': 'Hearthrise started: +{pct}% Level XP.',
  'Havora Mossback is at the Mill Pond until {when}': 'Mossback came to the Mill Pond.',
  'Havora Hearthrise over. Next: {when}': 'Hearthrise ended.',
  'Havora Christmas Event: +{pct}% Level XP until {when}': 'Christmas Event started: +{pct}% Level XP.',
  'Havora Mossback went back up the brook. Next: {when}': 'Mossback went back up the brook.',
  'Havora {ground} Weekend: +{pct}% Rare Drop Chance until {when}': '{ground} Weekend started: +{pct}% Rare Drop Chance.',
  'Havora server shutdown: {when}': 'Server shutdown announced.',
  'Havora server shutdown moved: {when}': 'Server shutdown moved.',
  'Havora {event}: +{pct}% Level XP until {when}': '{event} started: +{pct}% Level XP.',
  'Havora {event}: +{pct}% Rare Drop Chance in {hunt} until {when}': '{event} started: +{pct}% Rare Drop Chance in {hunt}.',
});

/** The server's line in a clan's chat (hr_clan_claim), the new leader's name in it. */
export const CLAN_LINES = Object.freeze({
  '{name} claimed leadership of the clan. {old} was away for {days} days.': '{name} claimed leadership of the clan. {old} was away for {days} days.',
  '{name} claimed leadership of the clan.': '{name} claimed leadership of the clan.',
  '{name} joined the clan.': '{name} joined the clan.',
  '{name} found a torn map.': '{name} found a torn map.',
  '{name} shared a piece of the torn map.': '{name} shared a piece of the torn map.',
  '{name} dug in the wrong place.': '{name} dug in the wrong place.',
  '{name} dug up the clan\'s treasure.': '{name} dug up the clan\'s treasure.',
  '{name} requests {item} ×{n}.': '{name} requests {item} ×{n}.',
  '{name} sent {item} ×{n} to {who}.': '{name} sent {item} ×{n} to {who}.',
});

/** The server's names inside a line. */
export const NOTICE_NAMES = Object.freeze({
  'the Rat King': 'the Rat King', 'Chief Coppercap': 'Chief Coppercap', 'a boss': 'a boss', Rare: 'Rare', 'Very Rare': 'Very Rare', Signature: 'Signature',
  /* hr_town_show writes a powder's id with a capital; players read its name (gold-sinks.js SHOW_FLAMES) */
  Cinnabar: 'Emberdust', Quicklime: 'Frostsalt', Borax: 'Verdant Ash',
  'Name hidden': 'Name hidden',
});

/** The name the server gives a setup nobody has named ("Preset 1"); one a player typed stands as it is. */
loc(['Preset 1']);
export const presetName = (name) => (/^Preset \d+$/.test(name) ? say(name) : name);

/** A hero's name on a board, or the server's words where it hides one. */
export const shownName = (name) => (name === 'Name hidden' ? say(name) : name);

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const named = (v) => (own(NOTICE_NAMES, v) ? NOTICE_NAMES[v] : say(v));
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], WEEK_MS = 7 * 86400000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** The instant (ms) the server wrote as "Sunday at 22:00 UTC" or "Sunday 03 January at 22:00 UTC" in a line of `at`: the first such time from that
    moment on. Null for words that name none. Pure. */
export function whenMs(v, at) {
  const m = /^([A-Z][a-z]+)(?: (\d{1,2}) ([A-Z][a-z]+))? at (\d\d):(\d\d) UTC$/.exec(v), from = new Date(at);
  if (!m || !DAYS.includes(m[1]) || (m[3] && !MONTHS.includes(m[3])) || Number.isNaN(from.getTime())) return null;
  const year = from.getUTCFullYear(), hour = Number(m[4]), min = Number(m[5]);
  if (!m[3]) {
    const ms = Date.UTC(year, from.getUTCMonth(), from.getUTCDate() + (DAYS.indexOf(m[1]) - from.getUTCDay() + 7) % 7, hour, min);
    return ms < at ? ms + WEEK_MS : ms;
  }
  const on = (y) => Date.UTC(y, MONTHS.indexOf(m[3]), Number(m[2]), hour, min);
  return on(year) < at ? on(year + 1) : on(year);
}
const shape = (key) => new RegExp('^' + key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{([a-z]+)\\?\}/g, '(?<$1>.+?)') + '$');

/** `body` (a HERO_LINES or TOWN_LINES line as the server wrote it) in the player's language, English too: a powder's name isn't its id. Its [[item:…]] marks stay
    for the reader. A line that names a time needs `o`: when it was written (`at`), the server's clock (`now`) and how a length reads (`left`). */
export function noticeLine(table, body, o) {
  for (const key of Object.keys(table)) {
    const m = shape(key).exec(body);
    if (!m) continue;
    const vars = {};
    for (const [k, v] of Object.entries(m.groups || {})) if (k !== 'when') vars[k] = v.startsWith('[[') || k === 'pct' ? v : named(v);
    if (!m.groups || !m.groups.when) return fill(table[key], vars);
    const ms = o ? whenMs(m.groups.when, o.at) : null;
    return ms !== null && ms > o.now ? fill(table[key], Object.assign(vars, { left: o.left(ms - o.now) })) : fill(PAST_LINES[key], vars);
  }
  return body;
}
