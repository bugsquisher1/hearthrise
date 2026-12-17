// ════════════════════════════════════════════════════════════════════════
// src/data/steam-sign-in.js — STEAM SIGN-IN'S ONE SET OF FACTS (lane/steam-1217).
//
// Three readers: the desktop shell (desktop/steam.cjs, which starts Steam for this app and asks for the ticket), the Edge
// Function (supabase/functions/steam-sign-in, which has Steam check it) and the sign-in card (src/app/steam-door.js).
//
// STEAM_APP_ID is the ONE place the Steam App ID lives. 480 is Spacewar, Valve's public test app: a placeholder until Hearthrise
// has its own. While the id is the placeholder the server signs nobody in (not_configured), whatever the switch says, because
// everybody owns Spacewar. The publisher Web API key is an Edge Function secret (STEAM_WEB_API_KEY) and is never in the repo.
// tests/steam-shell.mjs SS-6 and tests/steam-sign-in.mjs hold all of this.
// ════════════════════════════════════════════════════════════════════════

export const STEAM_PLACEHOLDER_APP_ID = 480;
export const STEAM_APP_ID = STEAM_PLACEHOLDER_APP_ID;

/** What a ticket is made out to: Steam refuses to verify it under any other name, so another service's ticket is no use here. */
export const STEAM_TICKET_IDENTITY = 'hearthrise-signin';

/** What the sign-in card says for each refusal the server names. */
export const STEAM_SAYS = Object.freeze({
  off: "Steam sign-in isn't open yet. Sign in with your email.",
  not_configured: "Steam sign-in isn't set up yet. Sign in with your email.",
  steam_down: "Steam isn't answering right now. Try again in a minute, or sign in with your email.",
  refused: "Steam couldn't confirm it's you. Restart Steam, then try again.",
  ticket_used: "That Steam sign-in was already used. Try again.",
  not_owned: "This Steam account doesn't own Hearthrise. A borrowed or free weekend copy can't sign in.",
  steam_banned: 'Steam has banned this account from Hearthrise.',
  banned: 'This account is banned.',
  closed: "Hearthrise is invite-only right now, and this account isn't on the list.",
  sign_ups_closed: "New accounts can't be made right now. Sign-ups are closed.",
  unlinked: "This Steam account has no Hearthrise account yet.",
  email_only: 'This account signs in with its email only.',
  steam_taken: 'This Steam account is already linked to another Hearthrise account.',
  account_has_steam: 'Your Hearthrise account is already linked to another Steam account.',
  sign_in_again: 'Sign in with your email again, then link Steam.',
  rate_limited: "There've been too many tries just now. Try again in a minute.",
  failed: "Steam sign-in didn't work. Try again, or sign in with your email.",
});
