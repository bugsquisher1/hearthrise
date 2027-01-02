// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-outfit.js — WHAT ONE SHOP PRESS WOULD OUTFIT THE PARTY WITH, for the coach (launcher-coach.js coachFactsOf).
//
// The Shop's own plan and price (./party-outfit.js), read in town only. Its module comes the first time it is asked for; not a literal
// import(): play.html's preload block (tests/module-preload.mjs) names every literal one.
// Weighed when the page has a moment, never while an answer is being drawn: it reads every piece of four bags, Storage and the Shop, and on a slow
// computer that stood between an answer and the screen for seconds (the freeze of 2026-12-31). Four answers in a row are weighed once.
// ════════════════════════════════════════════════════════════════════════
import { huntOf, goldFloorOf } from '../session/hunt-sections.js';
import { goldOf, shopOf } from '../session/item-sections.js';
import { lateImport } from '../utils/late-import.js';

const URL_OF = new URL('./party-outfit.js', import.meta.url).href + new URL(import.meta.url).search;
let body = null, asked = false;

/* the last plan, and the records it was read from (an answer replaces a hero's record) */
let kept = { of: [], plan: null }, wants = null;
/* everyone told once it is weighed, by hero: a turn to another hero before that never leaves the first one's tip as it was */
const waiting = new Map();
const tell = (moved) => { const all = [...waiting.values()]; waiting.clear(); for (const came of all) came(moved); };
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const soon = (fn) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 150 }) : setTimeout(fn, 50));
/* a hero at a time, each in its own moment; an answer that lands in between starts it over from what is new. A fault in it ends this weighing alone */
function weigh() {
  const { cs, heroes, of } = wants;
  let steps = null;
  const next = () => {
    if (!same(of, wants.of)) { weigh(); return; }
    let done = false, moved = false;
    try {
      if (!steps) steps = body.outfitSteps(cs, heroes);
      const step = steps.shift();
      if (step) { step(); done = true; return; }
      const plan = body.outfitPlan(body.outfitHeroes(cs, heroes), goldOf(cs), goldFloorOf(cs));
      const was = kept.plan, now = plan ? { pieces: plan.buys.length, total: plan.total } : null;
      moved = !was !== !now || (!!was && (was.pieces !== now.pieces || was.total !== now.total));
      kept = { of, plan: now };
    } finally {
      if (done) soon(next); else { wants = null; if (kept.of === of) tell(moved); }
    }
  };
  next();
}

/** { pieces, total } of the press, or null: a hero hunts, nothing to buy, or not weighed yet (`came` runs once it is, told whether the plan is another than before). */
export function outfitFact(cs, heroes, came) {
  if (!shopOf(cs) || heroes.some((h) => { const x = huntOf(h); return !!x && !x.ended; })) return null;
  if (!body) {
    waiting.set(cs, came);
    if (!asked) { asked = true; lateImport(URL_OF).then((m) => { body = m; tell(true); }, () => { asked = false; }); }
    return null;
  }
  const of = [cs, ...heroes].flatMap((h) => [h, h.record]);
  if (same(of, kept.of)) return kept.plan;
  if (!wants) soon(weigh);
  wants = { cs, heroes: heroes.slice(), of };
  waiting.set(cs, came);
  return kept.of[0] === cs ? kept.plan : null;   // the plan before this answer, for the moment until it is weighed again
}
