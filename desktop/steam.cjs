// desktop/steam.cjs — THE STEAM HALF OF THE DESKTOP SHELL (main process only).
//
// Steam is optional. Every function here answers "no Steam" instead of throwing: the module may be missing (a dev
// checkout without the native binding), the platform unsupported, the Steam client closed, or the user not the owner
// of APP_ID. In every one of those the game runs exactly as in a browser and the player signs in with the browser form.
//
// APP_ID is the ONE place the Steam app id lives. 480 is Spacewar, Valve's public test app, a placeholder until the
// Steamworks partner account clears identity verification and Hearthrise has its own id. HR_STEAM_APP_ID overrides it
// for a developer testing against another id; a packaged build reads only the constant.
//
// THE TICKET. getAuthTicket() asks Steam for a Web API auth ticket (ISteamUser::GetAuthTicketForWebApi) bound to
// TICKET_IDENTITY, and answers it as lowercase hex. The ticket proves nothing on the client: only the server, calling
// ISteamUserAuth/AuthenticateUserTicket with its publisher key and the same identity, learns whose it is (see the
// contract in src/platform/steam.js). The live Ticket handle is kept until the next request, because dropping it cancels
// the ticket on Steam's side before the server could check it.
'use strict';

const PLACEHOLDER_APP_ID = 480;
const APP_ID = PLACEHOLDER_APP_ID;
const TICKET_IDENTITY = 'hearthrise-signin';   // the server passes the same string to AuthenticateUserTicket
const TICKET_TIMEOUT_S = 10;
const NAME_MAX = 64;

/** The app id this run uses: the constant, or HR_STEAM_APP_ID in an unpackaged (dev) run. */
function appIdFor(isPackaged, env) {
  if (!isPackaged && env.HR_STEAM_APP_ID && /^\d{1,10}$/.test(env.HR_STEAM_APP_ID)) return Number(env.HR_STEAM_APP_ID);
  return APP_ID;
}

/**
 * Start Steam if it can be started. Call before app 'ready' (the overlay sets Chromium switches).
 * @returns {{ available: boolean, appId: number, personaName: string, reason: string,
 *             getAuthTicket: () => Promise<string> }}
 */
function startSteam({ isPackaged, env = process.env, log = console }) {
  const appId = appIdFor(isPackaged, env);
  const absent = (reason) => ({
    available: false, appId, personaName: '', reason,
    getAuthTicket: () => Promise.reject(new Error('steam-unavailable')),
  });
  if (env.HR_NO_STEAM === '1') return absent('disabled');
  let steamworks;
  try { steamworks = require('steamworks.js'); } catch (e) { return absent('module: ' + (e && e.message)); }
  let client;
  try { client = steamworks.init(appId); } catch (e) { return absent('init: ' + (e && e.message)); }
  let personaName = '';
  try { personaName = String(client.localplayer.getName() || '').slice(0, NAME_MAX); } catch (e) { /* a nameless player is still a player */ }
  try { steamworks.electronEnableSteamOverlay(); } catch (e) { log.warn('[steam] overlay:', e && e.message); }

  let held = null;   // the last ticket handle: alive until the next request, so the server can still verify it
  async function getAuthTicket() {
    const ticket = await client.auth.getAuthTicketForWebApi(TICKET_IDENTITY, TICKET_TIMEOUT_S);
    if (held) { try { held.cancel(); } catch (e) { /* already gone */ } }
    held = ticket;
    return Buffer.from(ticket.getBytes()).toString('hex');
  }
  return { available: true, appId, personaName, reason: '', getAuthTicket };
}

module.exports = { startSteam, APP_ID, PLACEHOLDER_APP_ID, TICKET_IDENTITY };
