// ════════════════════════════════════════════════════════════════════════
// src/core/personal-loot.js — PERSONAL LOOT'S CHANCE AND PITY (systems, lane/flame-temper-build, 2026-11-22; 21-flame-temper-imbue-loot.md
// section 4; the levers are src/data/party.js PERSONAL_LOOT).
//
// THE SPLIT OF OWNERSHIP (21 section 4.8, the brief): the drop ROLLER is lane/drop-formula's (04 section 10, wave 4); this file owns only
// the two inputs it takes per hero, so personal loot and pity run on that one roller: the hero's share of a row (ch / n) with its
// company's flame luck (src/core/inner-flame.js luckPm), and the pity on top. The server keeps each hero's pity in hero_pity (its own
// settle write); the SQL twins of these three functions are in supabase/migrations/1063-flame-temper-catalogue.generated.sql, pinned there.
// THE ONE PITY (designer, lane/designer-pity, 2026-11-26; 12-targets 8.6): src/core/trait-roll.js rollKillFor reads pityChance and writes
// pityAfter, so the roller, hero_pity and the twins hold one model.
// Order on a Rare roll: the row's chance, / n, x depth (the roller's), x (1 + luck), then pity. A guarantee (ch >= 1) is never scaled up.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random: the roller draws on the server-only loot stream, seeded per hero.
// ════════════════════════════════════════════════════════════════════════
import { PERSONAL_LOOT, PITY_UNIT } from '../data/party.js';

const P = PERSONAL_LOOT;
const UNIT = PITY_UNIT;

/** A hero's chance on one row at a kill with `n` heroes alive at it, its company's flame at `luck` permille (luck reads only on a Rare row). */
export function heroChance(ch, n, luck) {
  const c = Number(ch), k = Math.max(1, Math.floor(Number(n) || 1)), l = Math.max(0, Math.floor(Number(luck) || 0));
  if (!(c > 0)) return 0;
  return Math.min(1, (c / k) * ((1000 + l) / 1000));
}

/** The chance a hero rolls a Rare at, `p` its stated chance (heroChance x depth), `missed` its hero_pity row (x in PITY_UNIT parts). */
export function pityChance(p, missed) {
  const pr = Number(p);
  if (!(pr > 0)) return 0;
  const p0 = (pr * P.pityBasePm) / 1000, x = Math.max(0, Math.floor(Number(missed) || 0)) / UNIT;
  return Math.min(1, p0 * (1 + (P.pityGrowPm / 1000) * x));
}

/** The hero_pity row after one roll at stated chance `p`: 0 on a find, else the miss's p0 added (whole PITY_UNIT parts, rounded once). */
export function pityAfter(missed, p, hit) {
  if (hit) return 0;
  const pr = Number(p);
  return Math.max(0, Math.floor(Number(missed) || 0)) + (pr > 0 ? Math.round(((pr * P.pityBasePm) / 1000) * UNIT) : 0);
}

/* the misses a find takes at `m` times every roll, over the same at one: the area under exp(-m (x + grow x^2 / 2)), x the finds owed */
const waitAt = (m) => {
  const n = 1500, h = 3 / n;
  let area = 0.5;
  for (let i = 1; i <= n; i++) { const x = i * h; area += Math.exp(-m * (x + (P.pityGrowPm / 2000) * x * x)); }
  return area * h;
};
const LIFTS = new Map([[1000, 1]]);
/**
 * WHAT TO MULTIPLY A PITIED ROLL BY SO THAT RARES COME `mult` TIMES AS OFTEN (a ground weekend, a Risk that finds more). Pity already holds a dry
 * run to its hours, so a roll 1.25x as likely brought only 1.12x the Rares: at 1.25 this answers 1.425. The carry is untouched (pityAfter), so a miss
 * owes what it always owes. Whole permille, so two runtimes agree.
 */
export function pityLift(mult) {
  const pm = Math.round(1000 * Number(mult));
  if (!(pm > 0)) return 1;
  if (!LIFTS.has(pm)) {
    const want = (waitAt(1) * 1000) / pm;
    let lo = 0, hi = 100;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (waitAt(mid) > want) lo = mid; else hi = mid; }
    LIFTS.set(pm, Math.round(1000 * hi) / 1000);
  }
  return LIFTS.get(pm);
}
