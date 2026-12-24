// desktop/steam.cjs — THE STEAM HALF OF THE DESKTOP SHELL (main process only).
//
// Steam is optional. Every function here answers "no Steam" instead of throwing: the module may be missing (a dev
// checkout without the native binding), the platform unsupported, the Steam client closed, or the user not the owner
// of APP_ID. In every one of those the game runs exactly as in a browser and the player signs in with the browser form.
//
// THE APP ID AND THE TICKET'S IDENTITY live in src/data/steam-sign-in.js (one place, read by this shell and by the server;
// the package carries the same file as data/steam-sign-in.js, package.json build.files). HR_STEAM_APP_ID overrides the id
// for a developer testing against another one; a packaged build reads only the file.
//
// THE TICKET. getAuthTicket() asks Steam for a Web API auth ticket (ISteamUser::GetAuthTicketForWebApi) made out to
// STEAM_TICKET_IDENTITY, and answers it as lowercase hex. The ticket proves nothing on the client: only the server, calling
// ISteamUserAuth/AuthenticateUserTicket with its publisher key and the same identity, learns whose it is
// (supabase/functions/steam-sign-in). The live Ticket handle is kept for TICKET_LIFE_MS, because dropping it cancels the
// ticket on Steam's side before the server could check it; then (or at the next request) it is cancelled, so a copied
// ticket is worth nothing a minute later.
'use strict';

const TICKET_TIMEOUT_S = 10;
const TICKET_LIFE_MS = 60000;
const NAME_MAX = 64;

/** The app id this run uses: the shared file's (the free demo is a Steam app of its own), or HR_STEAM_APP_ID in an unpackaged (dev) run. */
function appIdFor(isPackaged, env, facts, demo) {
  if (!isPackaged && env.HR_STEAM_APP_ID && /^\d{1,10}$/.test(env.HR_STEAM_APP_ID)) return Number(env.HR_STEAM_APP_ID);
  return demo ? facts.STEAM_DEMO_APP_ID : facts.STEAM_APP_ID;
}

/**
 * Start Steam if it can be started. Call before app 'ready' (the overlay sets Chromium switches).
 * @returns {{ available: boolean, appId: number, personaName: string, reason: string,
 *             getAuthTicket: () => Promise<string> }}
 */
function startSteam({ isPackaged, demo = false, env = process.env, log = console }) {
  const facts = isPackaged ? require('./data/steam-sign-in.js') : require('../src/data/steam-sign-in.js');
  const appId = appIdFor(isPackaged, env, facts, demo);
  const absent = (reason) => ({
    available: false, appId, personaName: '', reason,
    getAuthTicket: () => Promise.reject(new Error('steam-unavailable')),
  });
  if (env.HR_NO_STEAM === '1') return absent('disabled');
  if (!appId) return absent('no app id yet');
  let steamworks;
  try { steamworks = require('steamworks.js'); } catch (e) { return absent('module: ' + (e && e.message)); }
  let client;
  try { client = steamworks.init(appId); } catch (e) { return absent('init: ' + (e && e.message)); }
  let personaName = '';
  try { personaName = String(client.localplayer.getName() || '').slice(0, NAME_MAX); } catch (e) { /* a nameless player is still a player */ }
  try { steamworks.electronEnableSteamOverlay(); } catch (e) { log.warn('[steam] overlay:', e && e.message); }

  let held = null;   // the last ticket handle: alive a minute, so the server can still verify it
  const drop = (ticket) => {
    if (!ticket || held !== ticket) return;
    held = null;
    try { ticket.cancel(); } catch (e) { /* already gone */ }
  };
  async function getAuthTicket() {
    const ticket = await client.auth.getAuthTicketForWebApi(facts.STEAM_TICKET_IDENTITY, TICKET_TIMEOUT_S);
    drop(held);
    held = ticket;
    setTimeout(() => drop(ticket), TICKET_LIFE_MS).unref();
    return Buffer.from(ticket.getBytes()).toString('hex');
  }
  return { available: true, appId, personaName, reason: '', getAuthTicket };
}

module.exports = { startSteam };
