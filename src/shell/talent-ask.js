// ════════════════════════════════════════════════════════════════════════
// src/shell/talent-ask.js — THE FIRST TALENT POINT ASKS HOW POINTS ARE SPENT (lane/talents-simple, 2026-12-19; Tyler the same day: "Give an
// option on the first level up and a walkthrough of the new talent tree").
//
// The server's `talents` section says the hero has never chosen (`asks`, 1360-talents-one-route.sql) and has a point: a centred popup (the
// `talent-ask` row, ./windows/talent-ask.js) offers "Plan a route" and "Auto-pick recommended route". Either answer opens the Talents tab with a short
// guide. "Later" is display state (`talent:ask` in the residue's alerts.seen): the tab still asks, and Character's icon keeps the count.
// NEVER OVER A FIGHT (new-player test 2026-12-22, fit bar A3: at Level 2 or 3 it landed on the first hunt, 90 seconds in, on desktop and phone): it
// waits for town, and for the hunt's summary there. Character's icon counts the points meanwhile.
// NOR OVER THE NEXT THING PRESSED (played on v0.3.40, 2026-12-23): "Recruit your party" on the summary closed it, and the popup landed on the recruit form.
// It waits for the Heroes window too, and a moment after any of these closes, so the window that press opens comes first.
//   talentAsk(cs)          what the popup hands the tab, in memory: { planning, guide: { way, at } | null }
//   followTalentAsk(ctx)   the shell's mount; returns the unsubscribe
// UNDER ?ui=iron NO WINDOW ASKS (play-test 2026-12-21 P1-1: the popup came up mid-hunt at Level 2 and Summary opened over it): the point is a mark on
// the HUD, the count on Character's icon (launcher.js pointsFor, its words on the pointer), and Talents' Build tab offers the same two ways
// (Plan Route, Auto-Assign) when the player opens it. With the switch off the popup asks once, as before.
// ════════════════════════════════════════════════════════════════════════
import { talentsOf } from '../session/talent-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { markSeen, seenOf } from './death-popup.js';
import { uiIron } from '../render/ui-skin.js';

const ASKED = 'talent:ask';
/* a popup already up is read first */
const FIRST = Object.freeze(['away', 'death', 'faction-join', 'play-cap', 'characters', 'hunt-summary']);
/* a hunt that just ended opens its summary on the shell's next display ticks (shell.js followSummary): the popup lets it come first */
const AFTER_HUNT_MS = 1500;
/* a window read first just closed: the press that closed it may open the next one */
const AFTER_READ_MS = 400;

const MEMO = new WeakMap();
export function talentAsk(cs) {
  let a = MEMO.get(cs);
  if (!a) MEMO.set(cs, (a = { planning: false, guide: null, later: false }));
  return a;
}

const dueOf = (cs) => {
  const tl = talentsOf(cs, null, 'party');
  if (!tl || !tl.asks || !(tl.left > 0) || talentAsk(cs).later) return false;
  const seen = seenOf(cs).seen;
  return !(Array.isArray(seen) && seen.includes(ASKED));
};

export function followTalentAsk(ctx) {
  const cs = ctx.character;
  if (!cs || typeof cs.subscribe !== 'function' || uiIron(ctx.doc)) return () => {};
  let showing = false, hunted = false, read = false, wait = null;
  const hold = (ms) => { clearTimeout(wait); wait = setTimeout(() => { wait = null; check(); }, ms); };
  const check = () => {
    const h = huntOf(cs);
    if (h && !h.ended) { hunted = true; return; }
    if (hunted) { hunted = false; hold(AFTER_HUNT_MS); }
    if (wait !== null || !dueOf(cs) || ctx.wm.isOpen('talent-ask')) return;
    if (FIRST.some((id) => ctx.wm.isOpen(id))) { read = true; return; }
    if (read) { read = false; hold(AFTER_READ_MS); return; }
    showing = true;
    ctx.wm.open('talent-ask');
  };
  const offWm = ctx.wm.subscribe(() => {
    /* closed any way: asked once, the tab asks from then on */
    if (showing && !ctx.wm.isOpen('talent-ask')) { showing = false; talentAsk(cs).later = true; markSeen(cs, ASKED); } else if (!showing) check();
  });
  const offCs = cs.subscribe((s, why) => { if (why !== 'closed') check(); });
  check();
  return () => { clearTimeout(wait); offWm(); offCs(); };
}
