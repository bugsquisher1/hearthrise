// ════════════════════════════════════════════════════════════════════════
// src/data/report-reasons.js — WHY A PLAYER REPORTS ANOTHER (1326-player-reports.sql).
//
// The report window (src/shell/windows/report-player.js) lists these in order; the server takes only these ids (hr_report_player's
// reason check, tests/player-report-client.mjs holds the two lists equal). The Game Master's list reads the same labels.
//   id      the server's reason
//   label   the player's words
// REPORT_NOTE_MAX is the optional note's length the server takes.
// ════════════════════════════════════════════════════════════════════════

/** @type {ReadonlyArray<Readonly<{ id: string, label: string }>>} */
export const REPORT_REASONS = Object.freeze([
  Object.freeze({ id: 'harassment', label: 'Harassment' }),
  Object.freeze({ id: 'hate', label: 'Hate speech' }),
  Object.freeze({ id: 'threat', label: 'Threats' }),
  Object.freeze({ id: 'name', label: 'Offensive name' }),
  Object.freeze({ id: 'spam', label: 'Spam or scam' }),
  Object.freeze({ id: 'cheating', label: 'Cheating' }),
  Object.freeze({ id: 'other', label: 'Something else' }),
]);

export const REPORT_NOTE_MAX = 200;

/** A reason's words, or the id itself for one this build doesn't know. */
export const reasonLabel = (id) => (REPORT_REASONS.find((r) => r.id === id) || { label: String(id || '') }).label;
