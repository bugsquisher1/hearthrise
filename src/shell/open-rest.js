// ════════════════════════════════════════════════════════════════════════
// src/shell/open-rest.js — THE ACCOUNT'S OTHER HEROES, OPENED WITH A SCREEN THAT READS THEM ALL (All Heroes; the Shop's spare Rares).
//
// A new tab opens only the hero that stood before, and nothing is called spare while one hero's gear is not known (gear-use.js `all`).
// Each closed hero is asked for once a slot; one that would not open is not asked again by this page.
// ════════════════════════════════════════════════════════════════════════
const ASKED = new WeakMap();

/** Open what is not open yet, drawing window `win` again as each one lands. */
export function openRest(ctx, win) {
  const a = ctx.account;
  if (!a || typeof a.notOpen !== 'function') return;
  if (!ASKED.has(a)) ASKED.set(a, new Set());
  const asked = ASKED.get(a);
  for (const r of a.notOpen()) {
    if (asked.has(r.slot)) continue;
    asked.add(r.slot);
    a.open(r.slot).then((x) => { if (!x || !x.ok) return; asked.delete(r.slot); ctx.refresh(win); }, () => {});
  }
}
