// ════════════════════════════════════════════════════════════════════════
// tools/lib/ground-rates.mjs — WHAT A HUNTING GROUND PAYS, FROM ONE RULE (claude/project-thread-66k4qs, 2026-12-24; 27-formula-overhaul.md M-5 step 3).
//
// Every ground pays by RATE_RULE and none has a number of its own. Two ordinary parties hunt it on Steady at its reference Level, at the depth they
// hold; what they make is set against the hours table (Level XP) and the wage (gold), and the two numbers the engine reads are solved from that:
//   refKillsHead  the kills a head an hour the hours table is split over
//   coinPm        the ground's coin level
// They live in src/data/ground-rates.js (tools/ground-rates.mjs writes it), beside the readings they came from (tools/balance-program/ground-pay-rates.json).
// Coin a kill is linear in coinPm, a kill's Level XP and its drop chances in 1 / refKillsHead, and no fight reads either, so one play solves both.
//
//   gold      1.33 of the wage, a head an hour, coin and sold loot. It is what the open grounds paid these two parties on average on 2026-12-24 by
//             v0.3.46's hand numbers (1.327; 0.93 to 1.67 each), so the rule moves gold between grounds and not in the game as a whole. (It first read
//             1.10, on test heroes with far lower combat skills than live ones: tools/balance-sim/skill-lines.mjs asLived)
//   goldBand  a ground whose play strays further than this from the rule is solved again; inside it nothing moves (a number in its band is done)
//   xp        1.37 of the hours table (the same reading, 1.372). PAY.partyPay is 1.15 of it
//   xpBand    tests/level-curve.mjs C7's: a kill rate moves only past it, because every drop chance on the ground moves with it
// THE START GROUND (a row with openStep) is hunted in minutes and has its own clock (Tyler 2026-12-19, "3-5 minutes ish"): a kill there pays the most a
// kill may (PAY.refKillsHead) and its gold keeps pace with its Level XP.
// PARTIES ARE PLAYED WITH NO LEARNED TALENTS, as the hours table and the wage were cut: Talents lift every ground of a Level alike (2026-12-24: x1.2
// at 10, x1.6 from 40 on), so they change what a Level pays and not which ground pays it.
// Pure: no I/O, no engine.
// ════════════════════════════════════════════════════════════════════════
export const RATE_RULE = Object.freeze({ gold: 1.33, goldBand: 0.1, xp: 1.37, xpBand: 0.2, hours: 2, seeds: 4,
  parties: Object.freeze([Object.freeze(['tank', 'bow', 'mage', 'healer']), Object.freeze(['hammer', 'bow', 'mage', 'healer'])]) });

const COIN_TO = 10;
export const isStart = (row) => Number.isInteger(row.openStep);

/** What a reading pays against the rule: { xp, gold }, 1 where it is met. `wage`: the gold an hour at the ground's reference Level. */
export function againstRule(reading, row, wage, rule = RATE_RULE) {
  const xp = reading.xp / rule.xp;
  return { xp: isStart(row) ? 1 : xp, gold: (reading.coinH + reading.lootH) / (wage * rule.gold * (isStart(row) ? xp : 1)) };
}

/**
 * The ground's two numbers from one reading. `reading`: { xp (Level XP over the hours table), coinH, lootH (gold a head an hour), played: { refKillsHead,
 * coinPm } }, the mean of the rule's parties. `floor`: PAY.refKillsHead, the server's one ceiling a kill, which no ground's kill rate goes under.
 */
export function solveRates(reading, row, wage, floor, rule = RATE_RULE) {
  const { xp, coinH, lootH, played } = reading;
  if (![xp, coinH, played.refKillsHead, played.coinPm, wage].every((n) => Number.isFinite(n) && n > 0) || !(lootH >= 0)) throw new Error('ground-rates: not a reading: ' + JSON.stringify(reading));
  const off = xp / rule.xp;
  const refKillsHead = isStart(row) ? floor : Math.abs(off - 1) <= rule.xpBand ? played.refKillsHead : Math.max(floor, Math.round(played.refKillsHead * off));
  /* the start ground's gold keeps pace with the Level XP it pays at its NEW kill rate */
  const want = wage * rule.gold * (isStart(row) ? (off * played.refKillsHead) / refKillsHead : 1), loot = (lootH * played.refKillsHead) / refKillsHead;
  if (!(want > loot)) throw new Error('ground-rates: the loot alone is worth ' + Math.round(loot) + ' an hour, over the ' + Math.round(want) + ' the ground pays');
  return { refKillsHead, coinPm: Math.max(COIN_TO, Math.round((played.coinPm * (want - loot)) / coinH / COIN_TO) * COIN_TO) };
}
