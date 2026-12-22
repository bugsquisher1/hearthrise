// ════════════════════════════════════════════════════════════════════════
// src/session/gold-estimate-sections.js — WHAT AN HOUR OF EACH GROUND PAYS THIS COMPANY, AS THE SERVER SENDS IT (the `gold_estimate` section;
//   1530-ground-supply-cost.generated.sql hr_gold_estimate_view, the rule src/core/gold-estimate.js; 12-targets 22.5).
//
//   estimateOf(cs, hunt)   { open, xp, gold }: the step this company's hunt would open at there, and about the Level XP and the gold (before supplies)
//                          an hour a head, and `cost`, about the supplies an hour a head, where the server is sure of it; or null (no section yet, off the scale, a Level nobody measured)
//   paysOf(cs)             { hunt: permille }, every ground's number the recommendation picks by; null before the section comes
//
// A read of the envelope only, REPLACED by each envelope (CLAUDE.md §6). Nothing here computes a pay.
// ════════════════════════════════════════════════════════════════════════

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const nat = (n) => Number.isSafeInteger(n) && n >= 0;
const groundsOf = (cs) => { const raw = cs && typeof cs.read === 'function' ? cs.read('gold_estimate') : undefined; return isObj(raw) && isObj(raw.grounds) ? raw.grounds : null; };

/** The server's estimate for `hunt`, or null. */
export function estimateOf(cs, hunt) {
  const grounds = groundsOf(cs), g = grounds && typeof hunt === 'string' && Object.hasOwn(grounds, hunt) ? grounds[hunt] : null;
  return isObj(g) && nat(g.open) && nat(g.xp) && nat(g.gold) ? { open: g.open, xp: g.xp, gold: g.gold, ...(nat(g.cost) ? { cost: g.cost } : {}) } : null;
}

/** Every ground's pay, permille, as the server sent it; null before the section comes. */
export function paysOf(cs) {
  const grounds = groundsOf(cs);
  return grounds ? Object.fromEntries(Object.entries(grounds).filter(([, g]) => isObj(g) && Number.isSafeInteger(g.pay)).map(([h, g]) => [h, g.pay])) : null;
}

/** The hero Level the server made them at (the section's `level`), or null. */
export function goldEstimateLevelOf(cs) {
  const raw = cs && typeof cs.read === 'function' ? cs.read('gold_estimate') : undefined;
  return isObj(raw) && nat(raw.level) && raw.level > 0 ? raw.level : null;
}
