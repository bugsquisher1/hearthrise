// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-embers.js — THE NEW INTERFACE'S SMALL FIRES MOVE AT THEIR OWN PACE.
//
// A CSS animation that never ends restyles and repaints the page on every frame of the screen, also one that shows twelve pictures in 1.8 s.
// Six of them stand in a hunt (the medallion's hearth, the windows' coals and glow, a ring that asks for a press): 60 restyles a second and
// about 15% of the page's work (2026-12-23). So each one is held, and its clock is moved only when its next picture is due: a steps() fire at
// its own frame, a slow breath BREATH_MS apart. A quick smooth one (a row being sent, a loading bar) keeps every frame. The sheets alone say
// what a fire looks like; under prefers-reduced-motion they start none. tests/iron-steady.mjs IY-12, tests/perf-budget.mjs PB-QUIET.
// ════════════════════════════════════════════════════════════════════════
const LOOK_MS = 50;       // how often the clocks are looked at: no picture of ours is shorter
const BREATH_MS = 150;    // a slow breath's next shade: a hundredth of its light, too little to see it step
const SLOW_MS = 2000;     // a smooth animation this long or longer is a breath
const STEPS = /^steps\((\d+)/;

/** How long one picture of an animation lasts, in ms; 0: it is not held (it ends by itself, or it is quick and smooth). Pure.
 * @param {{duration: number, iterations: number}} timing @param {{computedOffset: number, easing: string}[]} frames its keyframes, first to last */
export function pictureMs(timing, frames) {
  if (timing.iterations !== Infinity || !(timing.duration > 0)) return 0;
  let least = Infinity;
  for (let i = 0; i + 1 < frames.length; i++) {
    const n = STEPS.exec(frames[i].easing), span = timing.duration * (frames[i + 1].computedOffset - frames[i].computedOffset);
    if (!n) return timing.duration >= SLOW_MS ? BREATH_MS : 0;
    if (span > 0) least = Math.min(least, span / Number(n[1]));
  }
  return least < Infinity ? Math.max(LOOK_MS, least) : 0;
}

/** Hold every endless animation of `doc`, now and as it starts, and move each at its own pace. Once a document. */
export function paceFires(doc) {
  const win = doc.defaultView, held = new Map();   // Animation -> { ms, from, t0, at }
  let timer = null;
  const turn = () => {
    if (doc.hidden) return;
    const now = win.performance.now();
    for (const [a, f] of held) {
      const at = Math.floor((now - f.t0) / f.ms);
      if (at === f.at) continue;
      /* cancelled, its word not here yet: a time set now wakes it, and the page keeps its whole window. Not asked by playState: that restyles the page each time */
      if (a.currentTime === null) { held.delete(a); continue; }
      f.at = at;
      a.currentTime = f.from + (at + 0.5) * f.ms;   // the middle of its picture: an edge can round to the one before
    }
  };
  const hold = (a) => {
    if (!a.animationName || held.has(a) || !a.effect) return;
    const ms = pictureMs(a.effect.getTiming(), a.effect.getKeyframes());
    if (!ms) return;
    a.pause();
    held.set(a, { ms, from: Math.floor((a.currentTime || 0) / ms) * ms, t0: win.performance.now(), at: 0 });
    a.addEventListener('cancel', () => { held.delete(a); if (!held.size) { win.clearInterval(timer); timer = null; } });
    if (timer === null) timer = win.setInterval(turn, LOOK_MS);
  };
  if (typeof doc.getAnimations !== 'function') return;
  doc.addEventListener('animationstart', (e) => { for (const a of e.target.getAnimations({ subtree: true })) hold(a); }, true);
  for (const a of doc.getAnimations()) hold(a);
}

if (typeof document !== 'undefined' && document.defaultView) paceFires(document);
