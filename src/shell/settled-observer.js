// src/shell/settled-observer.js — a ResizeObserver that never loops on the sizes its own pass made (lane/layout-loop).
// Placing resizes widgets (a squeeze, a room cap), and a pass run inside the observer's callback re-fired it. Notifications are
// coalesced to one pass a frame, which runs again until the sizes settle but never twice at sizes its own passes made (a cycle).

/** { watched, ro: { observe, disconnect } } over `host`'s ResizeObserver, calling `pass` once a frame while sizes move. */
export function settledObserver(host, pass) {
  const els = new Set(), made = new Set(), raf = host.requestAnimationFrame ? (f) => host.requestAnimationFrame(f) : (f) => host.setTimeout(f, 16);
  const sig = () => Array.from(els, (e) => e.offsetWidth + 'x' + e.offsetHeight).join();
  let due = false, off = false, after = '';
  const run = () => {
    due = false;
    if (off) return;
    for (const e of els) if (!e.isConnected) { els.delete(e); ro.unobserve(e); }
    const now = sig();
    if (now !== after) made.clear();   // a change from outside: a new layout to settle
    if (made.has(now)) return;
    made.add(now);
    pass();
    after = sig();
  };
  const ro = new host.ResizeObserver(() => { if (!due) { due = true; raf(run); } });
  return { watched: new WeakSet(), ro: { observe(el, o) { els.add(el); ro.observe(el, o); }, disconnect() { off = true; els.clear(); ro.disconnect(); } } };
}
