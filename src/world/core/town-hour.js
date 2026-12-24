// ════════════════════════════════════════════════════════════════════════
// src/world/core/town-hour.js — THE TOWN'S HOUR: day, evening and night over Hearthrise (display only).
//
// PURE. One round is two real hours, cut from the server's clock, so every player in town stands under the same sky: an hour of day, evening,
// half an hour of night, evening again. The sky turns in flat steps of 1/16, never a slide: a town standing still paints nothing new between two.
// It lights the picture alone: no job, price, person or creature reads it.
// ════════════════════════════════════════════════════════════════════════
const MIN = 60000;
export const TOWN_ROUND_MS = 120 * MIN;

/** [minute, hour]: 0 day, 1 evening, 2 night; straight between two rows. */
const HOURS = Object.freeze([[0, 0], [60, 0], [67, 1], [73, 1], [80, 2], [110, 2], [115, 1], [120, 0]]);

/** The town's hour at server time `ms`: 0 day, 1 evening, 2 night, in sixteenths. No clock yet: day. */
export function townHour(ms) {
  if (!Number.isFinite(ms)) return 0;
  const m = (((ms % TOWN_ROUND_MS) + TOWN_ROUND_MS) % TOWN_ROUND_MS) / MIN;
  let i = 1;
  while (i < HOURS.length - 1 && m >= HOURS[i][0]) i++;
  const [m0, h0] = HOURS[i - 1], [m1, h1] = HOURS[i];
  return Math.round(16 * (h0 + ((h1 - h0) * (m - m0)) / (m1 - m0))) / 16;
}
