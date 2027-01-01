// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-outfit.js — WHAT ONE SHOP PRESS WOULD OUTFIT THE PARTY WITH, for the coach (launcher-coach.js coachFactsOf).
//
// The Shop's own plan and price (./party-outfit.js), read in town only. Its module comes the first time it is asked for; not a literal
// import(): play.html's preload block (tests/module-preload.mjs) names every literal one.
// ════════════════════════════════════════════════════════════════════════
import { huntOf, goldFloorOf } from '../session/hunt-sections.js';
import { goldOf, shopOf } from '../session/item-sections.js';
import { lateImport } from '../utils/late-import.js';

const URL_OF = new URL('./party-outfit.js', import.meta.url).href + new URL(import.meta.url).search;
let body = null, asked = false;

/** { pieces, total } of the press, or null: a hero hunts, nothing to buy, or the module is still on its way (`came` runs once it is here). */
export function outfitFact(cs, heroes, came) {
  if (!shopOf(cs) || heroes.some((h) => { const x = huntOf(h); return !!x && !x.ended; })) return null;
  if (!body) {
    if (!asked) { asked = true; lateImport(URL_OF).then((m) => { body = m; came(); }, () => { asked = false; }); }
    return null;
  }
  const plan = body.outfitPlan(body.outfitHeroes(cs, heroes), goldOf(cs), goldFloorOf(cs));
  return plan ? { pieces: plan.buys.length, total: plan.total } : null;
}
