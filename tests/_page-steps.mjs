// ════════════════════════════════════════════════════════════════════════
// tests/_page-steps.mjs — A PAGE GUARD'S STEPS, TAKEN WHEN THE STEP BEFORE HAS HAPPENED, COUNTED IN THE PAGE'S OWN FRAMES.
//
// Not a guard: tests/boss-call-window.mjs plays every step through it (its BW-0 mutants are this file's proof).
//   watchAsks(page)      before the page loads: count its asks of the server (a fetch until its body is read)
//   frames(page, n)      n frames drawn: what a click repainted is on screen
//   settled(page)        every ask answered and what it answered drawn; false when that never comes
//   until(page, fn, arg) fn(arg) is true in the page; false when it never is
//   pressStill(page, sel)  press what \`sel\` names the way a hand does: there, on, standing still two frames running, and what a press at its
//                        middle would hit. null, or the words for why it could not be pressed
//   typeIn(page, sel, v) a field's value, as typed
//
// WHY (2026-11-28). A wall-clock deadline on a step asks how fast the machine is, not whether the page works. Run 46179186916 in-page-23
// failed on "page.click: Timeout 6000ms ... element is not stable": the row was moving as it should (the window slides in for 120 ms), and
// then the runner gave Chromium no two frames for 6 s (its mutant-gate had just taken 22 s for what takes 6, its first Chromium launch 4 s
// for 1 s; 4,239 cold opens of the same page on healthy runners: none over 0.4 s). A machine that stops draws no frames, so a limit
// counted in frames is not spent while it stands; a page that never stops moving, or never shows the thing, spends it and is RED with
// what was measured. Nothing here waits longer for a page that works.
// mutant-anchors: none — a helper, not a guard
// ════════════════════════════════════════════════════════════════════════

/** A step's limit, in frames the page has drawn: 10 s of a page at 60 a second. */
const FRAMES = 600;

/** A step's second limit, a storm's: 200 beats of Node's own 100 ms clock (20 s). A beat adds at most 100 ms, so a stopped machine spends
 *  one beat, while a page whose frames crawl (or whose main thread never yields: page.evaluate has no timeout) spends them all and the step
 *  ends with its name, never a hang. */
export const BEATS = 200;
export class StepBound extends Error {}
export function bounded(work, what, beats = BEATS) {
  let tick;
  const out = new Promise((_, no) => { let n = 0; tick = setInterval(() => { if (++n >= beats) no(new StepBound('STEP BOUND: ' + what + ' did not end in ' + beats + ' beats (' + beats / 10 + ' s of Node clock)')); }, 100); });
  return Promise.race([Promise.resolve(work), out]).finally(() => clearInterval(tick));
}
const soft = (work, what, miss) => bounded(work, what).catch((e) => { if (!(e instanceof StepBound)) throw e; console.error(e.message); return miss; });

/** Count the page's asks of the server from its first line: in flight until the body is read (src/session/server.js reads every one). */
export const watchAsks = (page) => page.addInitScript(() => {
  const asks = window.__hrAsks = { open: 0 };
  const real = window.fetch;
  window.fetch = function (url, init) {
    const ask = real.call(this, url, init);
    if (!/\.supabase\.co\//.test(String((url && url.url) || url))) return ask;
    asks.open++;
    let over = false;
    const end = () => { if (!over) { over = true; asks.open--; } };
    return ask.then((res) => {
      const read = res.json.bind(res);
      res.json = () => read().finally(end);
      return res;
    }, (e) => { end(); throw e; });
  };
});

export const frames = (page, n = 2) => bounded(page.evaluate(async (k) => { for (let i = 0; i < k; i++) await new Promise((ok) => requestAnimationFrame(ok)); }, n), n + ' frames');

export const settled = (page) => soft(page.evaluate(async (limit) => {
  for (let i = 0, quiet = 0; i < limit; i++) {
    await new Promise((ok) => requestAnimationFrame(ok));
    quiet = window.__hrAsks.open === 0 ? quiet + 1 : 0;
    if (quiet > 2) return true;
  }
  return false;
}, FRAMES), 'settled', false);

/** `fn` is a page function, as page.waitForFunction takes one; `limit` in frames. */
export const until = (page, fn, arg = null, limit = FRAMES) => { const gone = { over: false }; return soft(untilFrames(page, fn, arg, limit, gone), 'until', false).finally(() => { gone.over = true; }); };
async function untilFrames(page, fn, arg, limit, gone) {
  for (let i = 0; i < limit && !gone.over; i++) {
    if (await page.evaluate(fn, arg)) return true;
    await frames(page, 1);
  }
  return !!(await page.evaluate(fn, arg));
}

export async function pressStill(page, sel, limit = FRAMES) {
  const at = await soft(page.evaluate(async ([s, n]) => {
    const seen = [];
    let last = null, why = 'it is not on the page';
    for (let i = 0; i < n; i++) {
      await new Promise((ok) => requestAnimationFrame(ok));
      const el = document.querySelector(s);
      if (!el) { last = null; why = 'it is not on the page'; continue; }
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') { last = null; why = 'it is not shown'; continue; }
      const key = [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 100) / 100).join(',');
      if (key !== last) { seen.push(key); if (last !== null) why = 'it never stands still'; last = key; continue; }
      if (el.disabled) { why = 'it is off'; continue; }
      const x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
      if (hit && (hit === el || el.contains(hit))) return { x, y };
      el.scrollIntoView({ block: 'center', inline: 'center' });
      why = hit ? 'a press there hits ' + (hit.id ? '#' + hit.id : hit.tagName.toLowerCase() + (hit.getAttribute('class') ? '.' + hit.getAttribute('class').trim().split(/\s+/).join('.') : '')) : 'it is off the screen';
    }
    return { why, seen: seen.slice(-4) };
  }, [sel, limit]), 'pressStill ' + sel, { why: 'the step bound ran out (' + BEATS / 10 + ' s of Node clock)', seen: [] });
  if (at.why) return at.why + (at.why === 'it never stands still' ? ' (' + at.seen.join(' | ') + ')' : '');
  await page.mouse.click(at.x, at.y);
  return null;
}

export const typeIn = (page, sel, value) => page.evaluate(([s, v]) => {
  const el = document.querySelector(s);
  el.focus();
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}, [sel, value]);
