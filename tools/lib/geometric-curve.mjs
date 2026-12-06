// ════════════════════════════════════════════════════════════════════════
// tools/lib/geometric-curve.mjs — THE OLD GEOMETRIC SKILL CURVE, AS HISTORY (lane/cloud-retire-flame-skill, 2026-12-05).
//
// XP from skill level s to s + 1 = floor(base x s^2 x r^(s-1)), r = (1000 + growthPermille) / 1000, the power held as a fraction, walked
// to 2^53. The core rebuild's curve: every combat skill walked it until stage 7 (27-formula-overhaul.md row P-3), and the old Inner Flame
// skill walked it until that skill retired. The game no longer reads it (src/data/core-model.js and src/core/xp.js dropped it with the
// skill); two tools still read the past it wrote:
//   tools/gen-skill-curve.mjs        renders 1069-skill-time-parity.generated.sql (APPLIED: hr_flame_skill_curve's rows) for --check
//   tools/balance-sim/skill-lines.mjs  maps a career snapshot recorded on this curve onto the Level clock
// Pure. No game rule lives here: a new curve is src/data/core-model.js's.
// ════════════════════════════════════════════════════════════════════════

/** The levers the old curve had (src/data/core-model.js FLAME_SKILL_CURVE until 2026-12-05). */
export const GEOMETRIC_CURVE = Object.freeze({ skill: 'inner_flame', base: 15, growthPermille: 40 });

/**
 * The walk on `levers` (GEOMETRIC_CURVE's shape): { totals, xpFor(lv), levelOf(xp) }. `totals[i]` is the XP that reaches level i + 1; the
 * walk stops at the first total past 2^53, as src/core/xp.js's did.
 */
export function geometricWalk(levers = GEOMETRIC_CURVE) {
  const totals = [0];
  let num = 1n, den = 1n;
  while (totals[totals.length - 1] < Number.MAX_SAFE_INTEGER) {
    const sl = BigInt(totals.length);
    totals.push(totals[totals.length - 1] + Number((BigInt(levers.base) * sl * sl * num) / den));
    num *= BigInt(1000 + levers.growthPermille);
    den *= 1000n;
  }
  const xpFor = (lv) => totals[Math.min(Math.max(1, Math.floor(Number(lv) || 1)), totals.length) - 1];
  const levelOf = (xp) => {
    const x = Math.max(0, Math.floor(Number(xp) || 0));
    let lo = 0, hi = totals.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (totals[mid] <= x) lo = mid; else hi = mid - 1; }
    return lo + 1;
  };
  return Object.freeze({ totals: Object.freeze(totals), xpFor, levelOf });
}
