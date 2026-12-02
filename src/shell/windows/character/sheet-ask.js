// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/sheet-ask.js — THE CHARACTER TAB'S ONE ASK FOR THE ENGINE'S SHEET, WITH A TIME LIMIT.
//
// One ask per opening, then one per record version while the server says the sheet is stale. An ask that does not settle
// within SHEET_WAIT_MS (QA pass 8: the tab sat on "Loading combat stats…" for good) is given up: `sc.sheetFailed` turns on,
// the tab says so beside a Retry press, and Retry asks again. A late answer still lands in the envelope as usual.
// ════════════════════════════════════════════════════════════════════════
import { characterSheetOf } from '../../../session/character-sections.js';

export const SHEET_WAIT_MS = 15000;

/** Ask for the sheet when due. `wait` is the time limit (tests pass a short one); `timers` the clock (setTimeout/clearTimeout). */
export function askSheet(cs, sc, wait = SHEET_WAIT_MS, timers = globalThis) {
  const sh = characterSheetOf(cs);
  const v = cs.record ? cs.record.version : null;
  if (!sh || sc.sheetAsking || v === null) return;
  if (sc.opening !== 'due' && (sh.fresh || sc.sheetAsked === v)) return;
  sc.sheetAsked = v;
  sc.sheetAsking = true;
  sc.sheetFailed = false;
  if (sc.opening === 'due') sc.opening = 'asking';
  const ask = (sc.sheetAskId || 0) + 1;
  sc.sheetAskId = ask;
  let timer = null;
  const settle = (failed) => {
    if (sc.sheetAskId !== ask) return;
    sc.sheetAskId = ask + 1;
    if (timer !== null) timers.clearTimeout(timer);
    sc.sheetAsking = false;
    sc.sheetFailed = failed;
    sc.opening = 'done';
  };
  timer = timers.setTimeout(() => { timer = null; settle(true); }, wait);
  Promise.resolve(cs.edgeIntent('sheet', {})).then((r) => settle(!r || r.ok === false), () => settle(true));
}

/** Retry after a failed ask: the next patch asks again as on opening. */
export function retrySheet(sc) {
  sc.sheetFailed = false;
  sc.opening = 'due';
  sc.sheetAsked = null;
}
