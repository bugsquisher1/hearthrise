// ════════════════════════════════════════════════════════════════════════
// src/platform/came-from.js — WHICH SITE SENT THIS VISITOR, AS ONE WORD FROM A SHORT LIST.
//
// Worked out on the front page and handed to the game's page in the Play link (?from=reddit), so that page carries no file for it: that page
// takes the word out of its address and sends it with a sign-up (src/net/auth.js takeFrom); opened directly, it counts as direct. The server counts by it
// (supabase/migrations/2880-newcomer-counts.sql, whose list is this one: tests/came-from.mjs). The word is all that leaves the page: never the
// address of the other site's page, never a search. NOTHING IS KEPT ON THE DEVICE. A link posted somewhere can
// carry its own word (hearthrise.net/?from=reddit).
//   order   ?from= (or ?utm_source=), then a friend's link, then the site the browser names as the last page
//   null    typed in, a bookmark, a browser that names no site, or ?noanalytics=1. The server counts it as "direct"
// ════════════════════════════════════════════════════════════════════════

/** Word → the sites it stands for (a host or any subdomain of it). A new place is a new row here and in the server's list. */
export const CAME_FROM = Object.freeze({
  steam: ['steampowered.com', 'steamcommunity.com'],
  itch: ['itch.io'],
  reddit: ['reddit.com', 'redd.it'],
  discord: ['discord.com', 'discord.gg', 'discordapp.com'],
  youtube: ['youtube.com', 'youtu.be'],
  twitch: ['twitch.tv'],
  x: ['twitter.com', 'x.com', 't.co'],
  tiktok: ['tiktok.com'],
  facebook: ['facebook.com', 'instagram.com'],
  search: ['google.com', 'bing.com', 'duckduckgo.com', 'ecosia.org', 'search.yahoo.com', 'search.brave.com'],
  friend: [],
  other: [],
});

const listed = (w) => (typeof w === 'string' && Object.prototype.hasOwnProperty.call(CAME_FROM, w.toLowerCase()) ? w.toLowerCase() : null);
const siteOf = (host) => Object.keys(CAME_FROM).find((w) => CAME_FROM[w].some((s) => host === s || host.endsWith('.' + s)))
  || (/(^|\.)google\.[a-z.]{2,6}$/.test(host) ? 'search' : 'other');

/** The word for a page at `loc` whose last page was `referrer`, or null. Pure. */
export function cameFrom(loc, referrer) {
  if (!loc) return null;
  const q = new URLSearchParams(loc.search || '');
  if (q.get('noanalytics') === '1') return null;
  const said = q.get('from') || q.get('utm_source');
  if (said) return listed(said) || 'other';
  if (q.get('friend')) return 'friend';
  let host = '';
  try { host = new URL(referrer).hostname.toLowerCase(); } catch (e) { return null; }   // none given
  return !host || host === loc.hostname ? null : siteOf(host);
}

/** The front page's Play link carries the word on, so the game's page knows it with nothing stored. */
export function markPlayLink(doc, loc) {
  const play = doc.querySelector('.front-page a.notice-play'), word = play && cameFrom(loc, doc.referrer);
  if (!word) return;
  play.setAttribute('href', 'play.html?from=' + word);
  play.setAttribute('referrerpolicy', 'origin');   // this page's own ?from= stays here
}
