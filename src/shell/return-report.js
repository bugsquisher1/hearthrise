// ════════════════════════════════════════════════════════════════════════
// src/shell/return-report.js — WELCOME BACK IN THE HUNT REPORT (?ui=iron; owner-approved prototype, 2026-12-22): a return to a hunt is told by
// that hunt's own report, headed Welcome Back, instead of a card of its own.
//
//   awayLinesOf(ctx)   the away lines the alert centre holds now, oldest hero slot first (./alerts.js, kind `away`)
//   oneSpanOf(list)    how long the player was away, one span for the party
//   returnOf(ctx)      { ms, list } while the hero on screen has an away line of a hunt its report can tell, else null: with the switch off, for a
//                      job, a training session, a climb or the night after a hunt that ended itself, the return card stands (windows/away.js)
//   othersOf(ctx, slots)  the away rows of the heroes the report's hunt does not name: [{ slot, name, said }]
//   leaveNow(ctx)      Leave Hunt, the hunt bar's own: the account's whole party when more than one of it is out
// windows/away.js `follow` opens the report and reads the lines once it is closed; Away Details opens the full card over the same lines.
// Every number is the server's. No DOM but leaveNow's press.
// ════════════════════════════════════════════════════════════════════════
import { uiIron } from '../render/ui-skin.js';
import { trainingOf } from '../data/training.js';
import { runRulesOf } from '../data/tower.js';
import { liveSummaryOf, summariesOf } from '../hunt-view/summary-recorder.js';
import { ownPartyOut, leaveOwnParty } from '../session/party-home.js';
import { huntOf } from '../session/hunt-sections.js';
import { deathLogOf } from '../session/character-sections.js';
import { t } from '../render/player-text.js';
import { awayNowOf, STAMP_EVERY_MS, LEAVE_EVERY_MS } from './away-recap.js';
import { heroesOf } from './away-party.js';
import { monsterName } from './widgets/bits.js';

export const awayLinesOf = (ctx) => (ctx.alerts ? ctx.alerts.list().filter((a) => a.kind === 'away') : []).sort((a, b) => a.slot - b.slot);
export const goneOf = (a) => (a.facts && a.facts.gone) || 0;
/* Two absences closer than one stamp's pace are one (away-recap.js: a hero in view is stamped every STAMP_EVERY_MS, a leave at most every
   LEAVE_EVERY_MS, so the viewed hero's stamp and the rest's can stand minutes apart: "Away 12 h 13 min" over three lines of 12 h 16 min) */
export const ONE_SPAN_MS = STAMP_EVERY_MS + LEAVE_EVERY_MS;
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
  if (!a || a.work || !a.session || !a.facts || a.facts.idle === true || a.facts.tookOver === true) return null;
  const hunt = a.facts.hunt;
  if (hunt && (trainingOf(hunt) || runRulesOf(hunt))) return null;
  /* the report leads with the hunt on now, else the newest stored one: only a line about that very hunt is its to tell */
  const top = liveSummaryOf(cs) || summariesOf(cs)[0];
  return top && top.id === a.session && !top.train ? { ms: oneSpanOf(list), list } : null;
}

export function othersOf(ctx, slots) {
  const list = awayLinesOf(ctx).filter((a) => !slots.includes(a.slot)), hero = (a) => ctx.peers().find((p) => p.slot === a.slot) || null;
  /* a hero that fell and stands in town: who killed it, the server's death row */
  const slain = (a) => { const o = hero(a), h = o && huntOf(o), row = h && h.ended && h.endReason === 'died' ? (deathLogOf(o) || []).find((r) => r.session === h.sessionId) : null; return row && row.monster ? t('early.wb_slain', { monster: monsterName(row.monster) }) : ''; };
  const fell = new Map(list.map((a) => [a.slot, a.work ? '' : slain(a)]));
  return heroesOf(list, (a) => { const o = hero(a); return o && !a.work ? awayNowOf(o, a) : null; }).map((h) => ({ slot: h.slot, name: h.name, said: [fell.get(h.slot) || h.said, h.nums].filter(Boolean).join(' ') }));
}

export const leaveNow = (ctx) => (ownPartyOut(ctx.account, ctx.character).length > 1 ? leaveOwnParty(ctx.account, ctx.character) : ctx.character.leaveHunt());
