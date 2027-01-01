// ════════════════════════════════════════════════════════════════════════
// src/shell/calm-loops.js — A LOOPING ORNAMENT COSTS A FRAME ONLY WHEN ITS PICTURE CHANGES.
//
// The interface keeps small fires burning: the medallion's hearth, the glow on a window's head, a tab's coal, the ring round the control a
// tip names. The browser styles a running CSS animation again on every screen frame, moved or not, and seven of them were nearly all the
// styling a hunt did (2026-12-24: 49 ms a second with them, 2 without). An animation's own timing can be stepped as a whole, and between two
// steps the browser does nothing. So a loop drawn in N pictures is stepped N times, and a slow fade ten times a second (under a hundredth of
// its opacity a step: no eye finds it). The sheets keep every loop as they wrote it; a browser without these calls plays it as before.
// Display only.
// ════════════════════════════════════════════════════════════════════════

/* a fade slower than this is stepped every STEP_MS; a quicker one with no steps of its own (a control being sent) is left smooth */
const SLOW_MS = 3000, STEP_MS = 100, AFTER_MOUNT_MS = 60;
const STEPS = /^steps\((\d+)(?:, (?:jump-)?end)?\)$/;

/** How many steps a loop's round takes, or 0 to leave it: `t` its timing, `frames` its keyframes ({ offset, easing }). Pure. */
export function stepsOf(t, frames) {
  if (t.iterations !== Infinity || t.easing !== 'linear' || !(t.duration > 0) || frames.length < 2) return 0;
  const n = frames.slice(0, -1).map((f) => Number((STEPS.exec(f.easing) || [])[1] || 0));
  const even = frames.every((f, i) => Math.abs((f.computedOffset ?? f.offset) - i / (frames.length - 1)) < 1e-6);
  if (even && n[0] && n.every((x) => x === n[0])) return n[0] * n.length;
  return t.duration < SLOW_MS || frames.some((f) => String(f.easing).startsWith('steps')) ? 0 : Math.round(t.duration / STEP_MS);
}

function calm(a) {
  const n = a.effect && typeof a.effect.updateTiming === 'function' && a.animationName ? stepsOf(a.effect.getTiming(), a.effect.getKeyframes()) : 0;
  if (n) a.effect.updateTiming({ easing: 'steps(' + n + ')' });
}

/** Step every looping ornament in `doc`, the ones running now and each as it starts; the return lets go. */
export function calmLoops(doc) {
  if (typeof doc.getAnimations !== 'function') return () => {};
  const started = (e) => { for (const a of e.target.getAnimations({ subtree: true })) if (a.animationName === e.animationName) calm(a); };
  /* the ones already running, once the screen has had its first frame: asking for them styles the whole page, half built (6 ms of a hero switch) */
  const win = doc.defaultView, first = win.setTimeout(() => doc.getAnimations().forEach(calm), AFTER_MOUNT_MS);
  doc.addEventListener('animationstart', started);
  return () => { win.clearTimeout(first); doc.removeEventListener('animationstart', started); };
}
