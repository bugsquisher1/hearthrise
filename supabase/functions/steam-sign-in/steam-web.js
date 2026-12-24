// supabase/functions/steam-sign-in/steam-web.js — WHAT STEAM SAYS ABOUT A TICKET.
//
// askSteam asks Steam's partner Web API the only two questions that matter, with the publisher key:
//   1. ISteamUserAuth/AuthenticateUserTicket v1: whose ticket is this, for OUR app and OUR identity? A ticket for another game, or
//      made out to another service, fails here.
//   2. ISteamUser/CheckAppOwnership v4: does that account own the game for good? `permanent` is false for Family Sharing, free
//      weekends and PC cafes (Valve's own words for the field), and a free copy would be a free second account.
//      Not asked about the demo (`free`): everybody may have it, and Steam's pages don't say what this call answers for one.
// (partner.steamgames.com, read 2026-12-17. Valve documents no schema for the first answer, so anything not exactly as expected is a
// refusal, never a sign-in.)
//
// The key goes in a header, never a URL. The ticket has to be in the URL (the call is a GET); neither is ever logged or answered.
// The host is a constant: only a test hands in another, as an argument, so no environment value can point the check somewhere else.
export const STEAM_API = 'https://partner.steam-api.com';
export const STEAM_TIMEOUT_MS = 5000;
/* One ticket is at most 2,560 bytes (GetTicketForWebApiResponse_t), as lowercase hex. */
const TICKET = /^(?:[0-9a-f]{2}){1,2560}$/;
/* An individual account in the public universe: 17 digits from 76561197960265729. Compared as text of one length, so no number is rounded. */
const FIRST_ID = '76561197960265729';
const LAST_ID = '76561202255233023';

export const isTicket = (v) => typeof v === 'string' && TICKET.test(v);
export const isSteamId = (v) => typeof v === 'string' && /^\d{17}$/.test(v) && v >= FIRST_ID && v <= LAST_ID;

const no = (error) => ({ ok: false, error });

async function ask(o, path, params) {
  const url = new URL(path, o.base);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  let res, text;
  try {
    res = await o.fetch(url.href, { headers: { 'x-webapi-key': o.key, accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(o.timeoutMs) });
    text = await res.text();
  } catch { return no('steam_down'); }
  if (res.status === 401 || res.status === 403) return no('not_configured');   // our key, or our key for this app: never the player's doing
  if (res.status === 429 || res.status >= 500) return no('steam_down');
  if (res.status !== 200) return no('refused');
  try { return { ok: true, body: JSON.parse(text) }; } catch { return no('steam_down'); }
}

/**
 * @param {{ fetch: typeof fetch, base: string, key: string, appId: number, identity: string, free?: boolean, timeoutMs: number }} o
 * @param {string} ticket   lowercase hex (isTicket)
 * @returns {Promise<{ ok: true, steamId: string, vac: boolean } | { ok: false, error: string }>}
 */
export async function askSteam(o, ticket) {
  const who = await ask(o, '/ISteamUserAuth/AuthenticateUserTicket/v1/', { appid: String(o.appId), ticket, identity: o.identity });
  if (!who.ok) return who;
  const p = who.body && who.body.response && who.body.response.params;
  if (!p || p.result !== 'OK' || !isSteamId(p.steamid)) return no('refused');
  if (p.publisherbanned === true) return no('steam_banned');

  if (o.free) return { ok: true, steamId: p.steamid, vac: p.vacbanned === true };

  const owns = await ask(o, '/ISteamUser/CheckAppOwnership/v4/', { steamid: p.steamid, appid: String(o.appId) });
  if (!owns.ok) return owns;
  const a = owns.body && owns.body.appownership;
  if (!a || typeof a.ownsapp !== 'boolean') return no('steam_down');
  if (a.ownsapp !== true || a.permanent !== true || a.ownersteamid !== p.steamid || p.ownersteamid !== p.steamid) return no('not_owned');
  return { ok: true, steamId: p.steamid, vac: p.vacbanned === true };
}
