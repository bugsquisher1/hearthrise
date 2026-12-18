// ════════════════════════════════════════════════════════════════════════
// src/data/beta-doors.js — WHEN THE BETA'S DOORS OPEN (Tyler, 2026-12-17): Saturday 2026-12-19, 12:00 PM Central, after the declared wipe.
//
// The server decides who gets in (closed_mode, tools/launch-wipe.local.mjs). This is only what the closed notice says while the door is
// shut for the wipe (Friday evening): from a day before the opening to an hour past it, it names the time instead of asking for an invite.
// Outside that it says nothing.
//   doorsAt(now)   null | 'soon' (before the hour) | 'late' (past it and still shut). Pure.
// The front page's line keeps the same instant in its own markup (index.html data-until; tests/client-boot-pure.mjs holds the two equal).
// ════════════════════════════════════════════════════════════════════════
import { say } from './lang.js';

export const DOORS_OPEN_AT = '2026-12-19T18:00:00Z';
const AT = Date.parse(DOORS_OPEN_AT);
const HOUR_MS = 60 * 60 * 1000, BEFORE_MS = 24 * HOUR_MS;

/* Here and not in src/data/text: the sign-in screen loads this file, and the whole text table would come with a row of it. */
export const DOORS_TEXT = Object.freeze({ soon: say('Doors open'), late: say('Opening any minute'), ready: say('Your account is ready'), shut: say('Not open yet') });

export function doorsAt(now) {
  if (!(now >= AT - BEFORE_MS && now < AT + HOUR_MS)) return null;
  return now < AT ? 'soon' : 'late';
}
