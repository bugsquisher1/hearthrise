// ════════════════════════════════════════════════════════════════════════
// src/shell/return-report.js — WELCOME BACK IN THE HUNT REPORT (?ui=iron; owner-approved prototype, 2026-12-22): a return to a hunt is told by
// that hunt's own report, headed Welcome Back, instead of a card of its own.
//
//   awayLinesOf(ctx)   the away lines the alert centre holds now, oldest hero slot first (./alerts.js, kind `away`)
//   oneSpanOf(list)    how long the player was away, one span for the party
//   returnOf(ctx)      { ms, list } while the hero on screen has an away line of a hunt its report can tell, else null: a training session and a
//                      climb have a report too, and so has a hunt that ended itself before the player left (H177: a new player's first break opened the
//                      old card). With the switch off, or for a job, the return card stands (windows/away.js)
//   leaveNow(ctx)      Leave Hunt, the hunt bar's own: the account's whole party when more than one of it is out
//   visitOf(ctx)       what the player did with the windows since the page stood: { shut(), busy() }, for a report that comes late
// windows/away.js `follow` opens the report and reads the lines once it is closed.
// Every number is the server's. No DOM but leaveNow's press.
// ════════════════════════════════════════════════════════════════════════
import { uiIron } from '../render/ui-skin.js';
import { liveSummaryOf, summariesOf } from '../hunt-view/summary-recorder.js';
import { ownPartyOut, leaveOwnParty } from '../session/party-home.js';
import { ONE_SPAN_MS } from './away-recap.js';

export const awayLinesOf = (ctx) => (ctx.alerts ? ctx.alerts.list().filter((a) => a.kind === 'away') : []).sort((a, b) => a.slot - b.slot);
export const goneOf = (a) => (a.facts && a.facts.gone) || 0;
/** ONE SPAN FOR THE PARTY (QA pass 11: "Away 10 h 23 min" over a hero's 30 min; qa-mid-1211: a day of town work headed the
    card with one hero's job, in caps): the absence every line tells (stamps within ONE_SPAN_MS are one), else the shortest, the player's
    own, and a hero's line longer than that by ONE_SPAN_MS or more says its own on its row. 0 with no line. Pure. */
export function oneSpanOf(list) {
  const all = list.map(goneOf).filter((n) => n > 0);
  if (!all.length) return 0;
  const most = Math.max(...all), least = Math.min(...all);
  return most - least < ONE_SPAN_MS ? most : least;
}

export function returnOf(ctx) {
  const cs = ctx.character;
  if (!cs || !ctx.doc || !uiIron(ctx.doc)) return null;
  const list = awayLinesOf(ctx), a = list.find((x) => x.slot === cs.slot);
  if (!a || a.work || !a.session || !a.facts || a.facts.tookOver === true) return null;
  /* the report leads with the hunt on now, else the newest stored one: only a line about that very hunt is its to tell */
  const top = liveSummaryOf(cs) || summariesOf(cs)[0];
  /* the Mill Cellar's, read before the player left: it is old news over a night no hunt ran, and the small card says the party stayed in town (reviewed 2026-12-28) */
  if (a.facts.idle === true && top && top.hunt === 'mill_cellar') return null;
  return top && top.id === a.session ? { ms: oneSpanOf(list), list } : null;
}

/* A REPORT THAT COMES LATE (the 50-party audit, 2026-12-26: it needs the heroes' own answers, seconds on a slow line; it opened over the Shop a player had
   gone to, and again after they had closed it still loading). shut(): a report closed moments ago, so this return is read. busy(): a window the player
   opened just now is still open, so the report waits until none is; windows left open from before the absence never hold it. */
const VISITS = new WeakMap(), REPORTS = Object.freeze(['hunt-summary', 'away']), ASIDE = Object.freeze([...REPORTS, 'chat', 'death']), JUST_MS = 60000;
export function visitOf(ctx, now = () => Date.now()) {
  let v = VISITS.get(ctx.wm);
  if (v) return v;
  let up = new Set(ctx.wm.openIds()), shutAt = -Infinity, holds = false;
  const at = new Map(), others = () => [...up].filter((id) => !ASIDE.includes(id));
  ctx.wm.subscribe(() => {
    const is = new Set(ctx.wm.openIds());
    for (const id of is) if (!up.has(id)) at.set(id, now());
    if (REPORTS.some((id) => up.has(id) && !is.has(id))) shutAt = now();
    up = is;
    if (!others().length) holds = false;
  });
  v = { shut: () => now() - shutAt < JUST_MS, busy: () => holds || (holds = others().some((id) => now() - (at.has(id) ? at.get(id) : -Infinity) < JUST_MS)) };
  VISITS.set(ctx.wm, v);
  return v;
}

export function leaveNow(ctx) {
  if (ownPartyOut(ctx.account, ctx.character).length > 1) return leaveOwnParty(ctx.account, ctx.character);
  return ctx.character.leaveHunt();
}
