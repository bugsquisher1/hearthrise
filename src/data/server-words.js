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
  'threw {show} on the Great Hearth.': 'threw {show} on the Great Hearth.',
  'stood a round at the Tavern.': 'stood a round at the Tavern.',
  'and party called out {boss} and brought him down.': 'and party called out {boss} and brought him down.',
  'called out {boss} alone and brought him down.': 'called out {boss} alone and brought him down.',
});

/** The town's line, its name in it. */
export const TOWN_LINES = Object.freeze({
  'The Weighhouse Hall has its footings.': 'The Weighhouse Hall has its footings.',
  'The Weighhouse Hall has its frame.': 'The Weighhouse Hall has its frame.',
  'The Weighhouse Hall has its walls.': 'The Weighhouse Hall has its walls.',
  'The Weighhouse Hall is finished.': 'The Weighhouse Hall is finished.',
  'Havora Hearthrise: +{pct}% Level XP until {when}': 'Havora Hearthrise: +{pct}% Level XP until {when}',
  'Havora Mossback is at the Mill Pond until {when}': 'Havora Mossback is at the Mill Pond until {when}',
  'Havora Hearthrise over. Next: {when}': 'Havora Hearthrise over. Next: {when}',
  'Havora Mossback went back up the brook. Next: {when}': 'Havora Mossback went back up the brook. Next: {when}',
  'Havora {ground} Weekend: +{pct}% Rare Drop Chance until {when}': 'Havora {ground} Weekend: +{pct}% Rare Drop Chance until {when}',
  'Havora {ground} Weekend over': 'Havora {ground} Weekend over',
});

/** The server's line in a clan's chat (hr_clan_claim), the new leader's name in it. */
export const CLAN_LINES = Object.freeze({
  '{name} claimed leadership of the clan. {old} was away for {days} days.': '{name} claimed leadership of the clan. {old} was away for {days} days.',
  '{name} claimed leadership of the clan.': '{name} claimed leadership of the clan.',
});

/** The server's names inside a line, and its days and months ("Sunday at 22:00 UTC", "Sunday 3 January at 22:00 UTC"). */
export const NOTICE_NAMES = Object.freeze({
  'the Rat King': 'the Rat King', 'Chief Coppercap': 'Chief Coppercap', 'a boss': 'a boss', Rare: 'Rare', 'Very Rare': 'Very Rare', Signature: 'Signature',
  /* hr_town_show writes a powder's id with a capital; players read its name (gold-sinks.js SHOW_FLAMES) */
  Cinnabar: 'Emberdust', Quicklime: 'Frostsalt', Borax: 'Verdant Ash',
  Sunday: 'Sunday', Monday: 'Monday', Tuesday: 'Tuesday', Wednesday: 'Wednesday', Thursday: 'Thursday', Friday: 'Friday', Saturday: 'Saturday',
  January: 'January', February: 'February', March: 'March', April: 'April', May: 'May', June: 'June', July: 'July', August: 'August',
  September: 'September', October: 'October', November: 'November', December: 'December', 'Name hidden': 'Name hidden',
});
export const WHEN_WORDS = Object.freeze({ day: '{day} at {time} UTC', date: '{day} {n} {month} at {time} UTC' });

/** The name the server gives a setup nobody has named ("Preset 1"); one a player typed stands as it is. */
loc(['Preset 1']);
export const presetName = (name) => (/^Preset \d+$/.test(name) ? say(name) : name);

/** A hero's name on a board, or the server's words where it hides one. */
export const shownName = (name) => (name === 'Name hidden' ? say(name) : name);

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const named = (v) => (own(NOTICE_NAMES, v) ? NOTICE_NAMES[v] : say(v));
function whenWords(v) {
  const m = /^([A-Z][a-z]+)(?: (\d{1,2}) ([A-Z][a-z]+))? at (\d\d:\d\d) UTC$/.exec(v);
  return m ? fill(m[2] ? WHEN_WORDS.date : WHEN_WORDS.day, { day: named(m[1]), n: m[2], month: m[3] ? named(m[3]) : '', time: m[4] }) : v;
}
const shape = (key) => new RegExp('^' + key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{([a-z]+)\\?\}/g, '(?<$1>.+?)') + '$');

/** `body` (a HERO_LINES or TOWN_LINES line as the server wrote it) in the player's language, English too: a powder's name isn't its id. Its [[item:…]] marks stay
    for the reader. */
export function noticeLine(table, body) {
  for (const key of Object.keys(table)) {
    const m = shape(key).exec(body);
    if (!m) continue;
    const vars = {};
    for (const [k, v] of Object.entries(m.groups || {})) vars[k] = k === 'when' ? whenWords(v) : v.startsWith('[[') || k === 'pct' ? v : named(v);
    return fill(table[key], vars);
  }
  return body;
}
