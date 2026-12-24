// ════════════════════════════════════════════════════════════════════════
// src/data/steam-sign-in.js — STEAM SIGN-IN'S ONE SET OF FACTS (lane/steam-1217).
//
// Three readers: the desktop shell (desktop/steam.cjs, which starts Steam for this app and asks for the ticket), the Edge
// Function (supabase/functions/steam-sign-in, which has Steam check it) and the client's links to the game's Steam page (src/app/steam-door.js,
// src/shell/windows/play-cap.js).
//
// STEAM_APP_ID is the ONE place the Steam App ID lives. 480 is Spacewar, Valve's public test app: a placeholder until Hearthrise
// has its own. While the id is the placeholder the server signs nobody in (not_configured), whatever the switch says, because
// everybody owns Spacewar. The publisher Web API key is an Edge Function secret (STEAM_WEB_API_KEY) and is never in the repo.
// tests/steam-shell.mjs SS-6 and tests/steam-sign-in.mjs hold all of this.
// ════════════════════════════════════════════════════════════════════════

export const STEAM_PLACEHOLDER_APP_ID = 480;
export const STEAM_APP_ID = STEAM_PLACEHOLDER_APP_ID;

/** The free demo's own App ID (a demo is a separate Steam app tied to the game). 0 until Steam gives it one: the server signs no demo in. */
export const STEAM_DEMO_APP_ID = 0;
/** Which App ID an app's ticket has to be for. @param {string} app  'game' | 'demo' */
export const steamAppIdOf = (app) => (app === 'demo' ? STEAM_DEMO_APP_ID : STEAM_APP_ID);
/** An App ID nobody may sign in under: unset, or Valve's public test app. @param {number} id */
export const isUnsetAppId = (id) => !id || id === STEAM_PLACEHOLDER_APP_ID;

/** What a ticket is made out to: Steam refuses to verify it under any other name, so another service's ticket is no use here. */
export const STEAM_TICKET_IDENTITY = 'hearthrise-signin';
