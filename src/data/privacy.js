// ════════════════════════════════════════════════════════════════════════
// src/data/privacy.js — THE SESSION-RECORDING SWITCH, AS DATA.
//
// Settings > "Share Session Recordings" turns PostHog's
// screen recording (src/net/observability.js) on or off. The choice is a display
// preference kept in the residue (src/session/residue.js `shareReplay`), one pick
// for every hero (src/session/replay-pref.js), and it gates and spends nothing in
// the game.
//
//   field       the residue field that holds the pick: { on, at }
//   defaultOn   what a player who has never pressed the switch gets: OFF (owner 2026-12-22,
//               "Make session recording explicitly opt-in"). legal/PRIVACY_POLICY.md and its
//               two translations say "off by default": change this and those pages together (tests/settings-registry.mjs
//               reads both).
//   label       the Settings row's words, which the Privacy Policy names exactly
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
export const REPLAY = Object.freeze({
  field: 'shareReplay',
  defaultOn: false,
  label: 'Share Session Recordings',
});
