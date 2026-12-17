// supabase/functions/steam-sign-in/session.js — THE AUTH SERVER'S HALF: A SESSION FOR AN ACCOUNT, AND WHOSE SESSION THIS IS.
//
//   redeem   the one-time token hr_steam_sign_in left for an account (1275-steam-sign-in.sql, THE SESSION), spent at /auth/v1/verify for
//            an ordinary session. The auth server still refuses an account it has banned.
//   whoIs    the account behind a player's access token, asked of the auth server itself (so a signed-out or deleted one is nobody), and
//            only if it was opened WITH A PASSWORD in the last ten minutes: a stolen session can't tie somebody else's Steam account to
//            a player's account and keep the way in after the password changes.
// Both calls carry the project's publishable key, which is public. No secret key is read here (tests/legacy-keys.mjs LK-4).
export const FRESH_PASSWORD_S = 600;
const AUTH_TIMEOUT_MS = 5000;

/** The publishable key the platform injects, or ''. @param {string | undefined} named  SUPABASE_PUBLISHABLE_KEYS */
export function publishableKey(named) {
  try {
    const k = JSON.parse(named || 'null').default;
    return typeof k === 'string' && k.startsWith('sb_publishable_') ? k : '';
  } catch { return ''; }
}

async function call(o, path, init) {
  try {
    const res = await o.fetch(o.url + '/auth/v1' + path, { ...init, signal: AbortSignal.timeout(AUTH_TIMEOUT_MS) });
    return res.status === 200 ? await res.json() : null;
  } catch { return null; }
}

export async function redeem(o, token, userId) {
  const s = await call(o, '/verify', {
    method: 'POST', headers: { apikey: o.apiKey, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'magiclink', token_hash: token }),
  });
  if (!s || typeof s.access_token !== 'string' || typeof s.refresh_token !== 'string' || !s.user || s.user.id !== userId) return null;
  return { access_token: s.access_token, refresh_token: s.refresh_token };
}

/** @returns {Promise<{ userId: string, fresh: boolean } | null>} */
export async function whoIs(o, authorization, nowMs) {
  const m = /^Bearer ([\w-]+\.([\w-]+)\.[\w-]+)$/.exec(authorization || '');
  if (!m) return null;
  const u = await call(o, '/user', { headers: { apikey: o.apiKey, authorization: 'Bearer ' + m[1] } });
  if (!u || typeof u.id !== 'string') return null;
  /* Read only after the auth server has vouched for the token's signature. */
  let claims;
  try { claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); } catch { return null; }
  if (claims.sub !== u.id) return null;
  const at = (Array.isArray(claims.amr) ? claims.amr : []).filter((a) => a && a.method === 'password').map((a) => Number(a.timestamp));
  return { userId: u.id, fresh: at.some((t) => t <= nowMs / 1000 + 60 && t > nowMs / 1000 - FRESH_PASSWORD_S) };
}
