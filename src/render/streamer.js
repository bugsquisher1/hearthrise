// ════════════════════════════════════════════════════════════════════════
// src/render/streamer.js — STREAMER MODE (owner, 2026-12-24): what a viewer must not read is not drawn. This device's switch (./device-prefs.js
// `streamer`; Settings, Account & Privacy), so it stands at the sign-in too: written on <html>, read off it.
//   the email       dots, written (shownEmail) or typed (app.css)
//   whispers        one tab with no name and no line, alerts that name nobody (src/shell/private-chat.js)
//   friend notes    not in the Friends window
//   Game Master     no icon, no window (src/shell/launcher.js rowOffered, play-prefs.js)
// A new surface that shows one of them asks streamerOn(). Display only: nothing is deleted, marked read or sent.
// ════════════════════════════════════════════════════════════════════════
export const STREAMER_KEY = 'hr-streamer-mode';
/** Raised on the window when a setting of this device changes (./device-prefs.js). */
export const DEVICE_PREF = 'hr-device-pref';

export const streamerOn = () => !!globalThis.document?.documentElement?.hasAttribute?.('data-streamer');
/** The email as the page may write it. */
export const shownEmail = (email) => (email && streamerOn() ? '••••••••' : email);

/** Keep the switch on `win`'s <html>, another tab's press too. */
export function mountStreamer(win) {
  const draw = () => win.document.documentElement.toggleAttribute('data-streamer', win.HearthriseStorage?.get(STREAMER_KEY) === 'on');
  draw();
  win.addEventListener(DEVICE_PREF, draw);
  win.addEventListener('storage', (e) => { if (!e.key || e.key === STREAMER_KEY) win.dispatchEvent(new win.CustomEvent(DEVICE_PREF, { detail: { id: 'streamer' } })); });
}
