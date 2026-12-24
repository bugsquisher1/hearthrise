// supabase/functions/steam-sign-in/door.js — SIGN IN WITH STEAM: THE WHOLE DECISION, WITH EVERY OUTSIDE THING HANDED IN.
//
//   POST /functions/v1/steam-sign-in   { op, ticket, app }     from the desktop app's sign-in card (src/app/steam-door.js)
//     op 'status'    is it open? { ok: true } or a refusal. No ticket; Steam is not asked.
//     op 'sign-in'   the linked account: { ok, access_token, refresh_token }, or `unlinked`
//     op 'create'    the same, making the account if this Steam account has none
//     op 'link'      ties this Steam account to the account in the Authorization header: { ok, linked }
//   A refusal is { ok: false, error }: a code, which the client says in its own words (src/data/text/steam.js says_<code>).
//
// `app` is 'demo' from the free demo, else 'game'. It only picks which of our two App IDs Steam is asked about: a ticket for the other
// one is refused by Steam, so naming the wrong app gains nothing. The full game's sign-in is what lifts the demo's limits.
//
// THE CLIENT SAYS NOTHING ABOUT WHO IT IS. It carries a ticket; a Steam ID, a name or an account id in the body is never read. Steam
// says whose ticket it is (steam-web.js), the database says which account that is and whether it may come in, and spends the ticket
// (2520-steam-sign-in.sql hr_steam_sign_in), and the auth server issues the session (session.js).
//
// ORDER: method, body, the switch and the rate (hr_steam_door), the setup, then the player's own token (link), then Steam, then the
// decision. So a closed door never asks Steam anything, and neither does a malformed call.
//
// NO ANSWER, NO SIGN-IN: Steam down, slow or odd, the database away, the auth server away: each is a refusal. Email sign-in shares
// none of this and goes on working.
//
// Nothing here logs a ticket, a token, the key, a Steam ID or an address: a failure logs its code.
//
// No Authorization header is needed but for `link`: the gateway (verify_jwt = true, supabase/config.toml) admits a call that carries the
// publishable key as `apikey` alone, and refuses a bad token when there is one.
import { STEAM_TICKET_IDENTITY, isUnsetAppId, steamAppIdOf } from '../../../src/data/steam-sign-in.js';
import { STEAM_API, STEAM_TIMEOUT_MS, askSteam, isTicket } from './steam-web.js';
import { publishableKey, redeem, whoIs } from './session.js';

/** The desktop app plays on the game's own origin (desktop/main.cjs GAME_ORIGIN), and nothing else has a ticket to bring. */
export const ORIGIN = 'https://hearthrise.net';
export const MAX_BODY_BYTES = 8192;
const OPS = new Set(['status', 'sign-in', 'create', 'link']);
const HTTP = Object.freeze({ method: 405, bad_request: 400, refused: 401, ticket_used: 401, sign_in_again: 401, rate_limited: 429, day_limited: 429,
  not_configured: 503, steam_down: 503, failed: 503 });

const CORS = Object.freeze({
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Max-Age': '3600',
  Vary: 'Origin',
});
const answer = (body, status) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });

/** The body, counted as it arrives (a chunked one declares no length); null past the cap or when it is not a JSON object. */
async function readBody(req) {
  if (!req.body) return null;
  const parts = [];
  let n = 0;
  try {
    for (const reader = req.body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > MAX_BODY_BYTES) { await reader.cancel().catch(() => {}); return null; }
      parts.push(value);
    }
    const v = JSON.parse(await new Blob(parts).text());
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch { return null; }
}

/* The address the rate limit counts by: Cloudflare's own header, else the first hop. Only ever hashed (hr_play_net_hash). */
const addressOf = (req) => (req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0]).trim().slice(0, 64);

async function sha256Hex(text) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * @param {object} o
 * @param {(name: string) => string | undefined} o.env   read per request: STEAM_WEB_API_KEY, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEYS
 * @param {{ door(ip: string, app: string, op: string): Promise<any>, decide(op: string, steamId: string, ticketHash: string, ip: string, userId: string | null, vac: boolean, app: string): Promise<any> }} o.db
 * @param {typeof fetch} o.fetch
 * @param {string} [o.steamApi]  a test's stand-in for Steam; production never passes one
 * @param {(app: string) => number} [o.appIdOf]     a test's App IDs; production never passes one
 * @param {() => number} [o.now]
 * @param {(line: string) => void} [o.log]
 * @returns {(req: Request) => Promise<Response>}
 */
export function createSteamDoor(o) {
  const appIdOf = o.appIdOf || steamAppIdOf;
  const now = o.now || Date.now;
  const log = o.log || ((line) => console.warn(line));

  async function decide(req) {
    const body = await readBody(req);
    const op = body && body.op;
    if (!OPS.has(op) || (op !== 'status' && !isTicket(body.ticket))) return { error: 'bad_request' };
    const app = body.app === undefined ? 'game' : body.app;
    if (app !== 'game' && app !== 'demo') return { error: 'bad_request' };
    const appId = appIdOf(app);
    const ip = addressOf(req);
    const door = await o.db.door(ip, app, op);
    if (!door || door.ok !== true) return { error: (door && door.error) || 'failed' };

    const key = (o.env('STEAM_WEB_API_KEY') || '').trim();
    const auth = { fetch: o.fetch, url: (o.env('SUPABASE_URL') || '').replace(/\/+$/, ''), apiKey: publishableKey(o.env('SUPABASE_PUBLISHABLE_KEYS')) };
    if (!key || isUnsetAppId(appId) || !auth.url || !auth.apiKey) return { error: 'not_configured' };
    if (op === 'status') return { ok: true };

    let userId = null;
    if (op === 'link') {
      const who = await whoIs(auth, req.headers.get('authorization'), now());
      if (!who || !who.fresh) return { error: 'sign_in_again' };
      userId = who.userId;
    }
    const steam = await askSteam({ fetch: o.fetch, base: o.steamApi || STEAM_API, key, appId, identity: STEAM_TICKET_IDENTITY, free: app === 'demo', timeoutMs: STEAM_TIMEOUT_MS }, body.ticket);
    if (steam.error === 'refused') await o.db.door(ip, app, 'refused');   // a day of these shuts this network's door: each one spent a call
    if (!steam.ok) return { error: steam.error };

    const d = await o.db.decide(op, steam.steamId, await sha256Hex(body.ticket), ip, userId, steam.vac, app);
    if (!d || d.ok !== true) return { error: (d && d.error) || 'failed' };
    if (op === 'link') return { ok: true, linked: true };
    const session = await redeem(auth, d.token, d.user_id);
    return session ? { ok: true, created: d.created === true, ...session } : { error: 'failed' };
  }

  return async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    let r;
    if (req.method !== 'POST') r = { error: 'method' };
    else {
      try { r = await decide(req); } catch (e) { log('[steam-sign-in] threw ' + ((e && (e.code || e.name)) || 'unknown')); r = { error: 'failed' }; }
    }
    if (r.ok) return answer(r, 200);
    if (r.error !== 'off' && r.error !== 'unlinked') log('[steam-sign-in] ' + r.error);
    return answer({ ok: false, error: r.error }, HTTP[r.error] || 403);
  };
}
