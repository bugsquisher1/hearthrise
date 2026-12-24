// ════════════════════════════════════════════════════════════════════════
// src/net/steam.js — THE DESKTOP SHELL, AS THE GAME SEES IT (detection only).
//
//   steamShell(win)  null in a browser; in the desktop shell (desktop/main.cjs) a frozen
//                    { available, demo, personaName, ticket() } read from the shell's one bridge,
//                    window.hrSteam (desktop/preload.cjs). Null too when the bridge is not
//                    the shape the shell promises, so a stray global is never mistaken for it.
//
// NOTHING HERE IS AUTHORITY. personaName is display text the client was told; available says only that a Steam client answered
// locally, demo only which app this is (the server's limits are the account's, 2521-steam-demo.sql). Anyone can define window.hrSteam in a browser console, which is harmless by design: the ticket is opaque to the client
// and only the server, asking Steam with a key no client holds, learns whose it is (supabase/functions/steam-sign-in/door.js).
//
// game-half.js reports the shell (telemetry only) and, with Steam running, opens src/app/steam-door.js, which puts Sign In with Steam on
// the form if the server says it is open. The browser form signs the player in either way.
// ════════════════════════════════════════════════════════════════════════

const NAME_MAX = 64;

/**
 * The desktop shell's Steam bridge as this page sees it, or null outside the shell.
 * @param {Window & { hrSteam?: unknown }} win
 * @returns {null | Readonly<{ available: boolean, demo: boolean, personaName: string, ticket: () => Promise<string> }>}
 */
export function steamShell(win) {
  const b = /** @type {any} */ (win && win.hrSteam);
  if (!b || typeof b !== 'object' || typeof b.available !== 'boolean'
    || typeof b.personaName !== 'string' || typeof b.getAuthTicket !== 'function') return null;
  return Object.freeze({
    available: b.available,
    demo: b.demo === true,
    personaName: b.personaName.slice(0, NAME_MAX),
    ticket: () => Promise.resolve(b.getAuthTicket()),
  });
}
