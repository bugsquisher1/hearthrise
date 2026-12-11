// ════════════════════════════════════════════════════════════════════════
// src/net/steam.js — THE DESKTOP SHELL, AS THE GAME SEES IT (detection only).
//
//   steamShell(win)  null in a browser; in the desktop shell (desktop/main.cjs) a frozen
//                    { available, personaName, ticket() } read from the shell's one bridge,
//                    window.hrSteam (desktop/preload.cjs). Null too when the bridge is not
//                    the shape the shell promises, so a stray global is never mistaken for it.
//
// Sign-in does not change yet: boot reports the shell (telemetry only) and the browser form
// signs the player in, in the shell as in a browser. NOTHING HERE IS AUTHORITY. personaName is
// display text the client was told; available says only that a Steam client answered locally.
// Anyone can define window.hrSteam in a browser console, which is harmless by design: the
// ticket is opaque to the client and only the server, asking Steam, learns whose it is.
//
// ── THE SERVER HALF (next lane; NOT built: an auth and paid-box surface, so it waits for the
//    pre-EA Security review, CLAUDE.md §2) ───────────────────────────────────────────────
// Edge Function `steam-sign-in`, POST, JSON body { ticket: "<hex>" }, no Authorization header
// (it is how a player gets one). One call per sign-in; rate-gated per IP like the other
// unauthenticated door (bug-report-bridge).
//
//   1. Validate: ticket is lowercase hex, even length, 2..4096 chars. Else 400 bad-ticket.
//   2. GET https://partner.steam-api.com/ISteamUserAuth/AuthenticateUserTicket/v1/
//        ?key=STEAM_WEB_API_KEY&appid=STEAM_APP_ID&ticket=<hex>&identity=hearthrise-signin
//      (the identity equals desktop/steam.cjs TICKET_IDENTITY; a ticket minted for another
//      identity or app fails here). Read response.params: result "OK", steamid,
//      ownersteamid, vacbanned, publisherbanned. Anything else (response.error, a non-200,
//      a timeout of ~5 s) is 401 steam-refused or 503 steam-down; never a sign-in.
//   3. Ownership: GET https://partner.steam-api.com/ISteamUser/CheckAppOwnership/v2/
//        ?key=STEAM_WEB_API_KEY&steamid=<steamid>&appid=STEAM_APP_ID
//      appownership.ownsapp must be true (Family Sharing: ownersteamid != steamid is the
//      lender's copy; the policy on that is the Security review's). Not owned: 403 not-owned.
//      publisherbanned true: 403 banned.
//   4. Account: the steamid (a server value, never a client one) maps to ONE auth user through
//      a server-only link table (steam_id unique -> user_id), created on first sight. The
//      persona name is never trusted as a hero or account name.
//   5. Answer { access_token, refresh_token, expires_at } minted for that user (Supabase auth
//      admin API inside the function), which the client hands to supabase.auth.setSession, so
//      every later call is the same JWT path as a browser sign-in. Journal every outcome
//      (steamid, result, ip hash, at; no ticket bytes kept).
//
//   Edge secrets: STEAM_WEB_API_KEY (the PUBLISHER key from the Steamworks partner site: the
//   partner.steam-api.com host requires it), STEAM_APP_ID (480 is only the placeholder in
//   desktop/steam.cjs), and the service role the function already runs with. None of them is
//   ever in the repo or the client (CLAUDE.md §2).
//
//   WHY SERVER-SIDE ONLY. A ticket is a bearer proof that Steam alone can read. A client that
//   "verified" it would be trusting itself: a forged steamid or ownership flag would sign anyone
//   in as anyone, and the publisher key that the check needs would be in every download. So the
//   client only carries the hex; the server asks Steam, picks the account and mints the session.
//
//   Failure modes the client must survive: Steam absent or the ticket refused (show the browser
//   form, as now), steam-down (the form, with a retry), not-owned (a plain notice, no form loop),
//   a ticket reused or expired (ask for a fresh one once, then the form).
// ════════════════════════════════════════════════════════════════════════

const NAME_MAX = 64;

/**
 * The desktop shell's Steam bridge as this page sees it, or null outside the shell.
 * @param {Window & { hrSteam?: unknown }} win
 * @returns {null | Readonly<{ available: boolean, personaName: string, ticket: () => Promise<string> }>}
 */
export function steamShell(win) {
  const b = /** @type {any} */ (win && win.hrSteam);
  if (!b || typeof b !== 'object' || typeof b.available !== 'boolean'
    || typeof b.personaName !== 'string' || typeof b.getAuthTicket !== 'function') return null;
  return Object.freeze({
    available: b.available,
    personaName: b.personaName.slice(0, NAME_MAX),
    ticket: () => Promise.resolve(b.getAuthTicket()),
  });
}
