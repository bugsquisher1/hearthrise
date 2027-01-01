// ============================================================================
// src/world/core/chip-runs.js - AN EFFECT'S PIXELS AS RUNS, AND ITS PATTERNS SET ONCE A CAMERA STEP
//
// The marks (src/render/*-marks.js) hand the renderer single pixels, a thousand or two while a big move plays. Neighbours of one tone and
// density that follow each other in the list, along a row or down a column, are one rectangle: the same pixels painted, in under
// half the fills for a blast.
// Guarded by tests/draw-cost.mjs. PURE. The list's order is the paint order, so only pixels next to each other IN THE LIST join.
// ============================================================================

const names = new Map();   // a tone -> its token's name, made once
const nameOf = (tone) => { let s = names.get(tone); if (s === undefined) { s = 'chip-' + tone; names.set(tone, s); } return s; };

/** [{ x, y, tone, n }] -> [{ x, y, w, h, tone: 'chip-…', n }] in the list's order. */
export function chipRuns(chips) {
  const out = [];
  let run = null, from = null;
  for (const c of chips || []) {
    const n = c.n || 16;
    if (run && from === c.tone && run.n === n) {
      if (run.h === 1 && c.y === run.y && c.x === run.x + run.w) { run.w++; continue; }
      if (run.w === 1 && c.x === run.x && c.y === run.y + run.h) { run.h++; continue; }
    }
    from = c.tone;
    out.push(run = { x: c.x, y: c.y, w: 1, h: 1, tone: nameOf(c.tone), n });
  }
  return out;
}

/** (pattern, view): the pattern stands on the world. One matrix a camera step, set once a pattern: it was a new one for every pixel drawn. */
export function createAnchor(matrix) {
  const set = new WeakMap();   // a pattern -> the step it was last set for
  let step = null;
  return (p, view) => {
    if (!step || step.ox !== view.ox || step.oy !== view.oy) step = { ox: view.ox, oy: view.oy, m: matrix(-view.ox, -view.oy) };
    if (set.get(p) !== step) { set.set(p, step); p.setTransform(step.m); }
  };
}
