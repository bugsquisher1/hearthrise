#!/usr/bin/env node
// tools/balance-program/redesign/drops/pity-curve.mjs — THE PITY CURVE'S SPREAD, COMPUTED (lane/cloud-balance-checks, 2026-12-05; 21 section
// 4.7 L2: p90 hours to a first Rare under 2x the mean). In the small-chance limit the one pity (src/core/personal-loot.js) is a hazard
// h(t) = b (1 + g b t) over t, the finds a hero was owed at its stated chance (b = pityBasePm / 1000, g = pityGrowPm / 1000), so the
// wait is the same shape on every ground, depth and party size: only its scale (the hours) moves. For each grow g: the base b that keeps
// the long-run rate the stated one (mean wait 1), and p10 / p50 / p90 over the mean.
//   node tools/balance-program/redesign/drops/pity-curve.mjs
import { PERSONAL_LOOT } from '../../../../src/data/party.js';
const S = (t, b, g) => Math.exp(-(b * t + (g * b * b * t * t) / 2));
const meanOf = (b, g) => { let m = 0; const dt = 1e-4; for (let t = 0; t < 40; t += dt) m += S(t + dt / 2, b, g) * dt; return m; };
const q = (p, b, g) => { const L = -Math.log(1 - p), A = (g * b * b) / 2; return A > 0 ? (-b + Math.sqrt(b * b + 4 * A * L)) / (2 * A) : L / b; };
const baseFor = (g) => { let lo = 0.05, hi = 1; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (meanOf(mid, g) > 1) lo = mid; else hi = mid; } return (lo + hi) / 2; };
console.log('grow    base    mean   p10/mean  p50/mean  p90/mean');
const row = (g, b, tag) => { const m = meanOf(b, g); console.log(String(g * 1000).padStart(5) + String(Math.round(b * 1000)).padStart(7) + m.toFixed(3).padStart(8) + (q(0.1, b, g) / m).toFixed(2).padStart(10) + (q(0.5, b, g) / m).toFixed(2).padStart(10) + (q(0.9, b, g) / m).toFixed(2).padStart(10) + '  ' + tag); };
row(PERSONAL_LOOT.pityGrowPm / 1000, PERSONAL_LOOT.pityBasePm / 1000, 'as shipped');
row(0, 1, 'no pity');
for (const g of [6, 8, 12, 20]) row(g, baseFor(g), 'the base that keeps the stated rate');
