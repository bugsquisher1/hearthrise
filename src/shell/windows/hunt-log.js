// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-log.js — THE HEROES' KILLS AND THE ACCOUNT'S ITEMS OBTAINED, FOR THE NEW HUNTS WINDOW (?ui=iron; hr_hunt_log, migration 1647).
//
// Asked as the window opens on a ground, again when a hunt starts or ends, and at most every five minutes while the window is open.
// No answer (a server without 1647, a refusal, no network) leaves both tabs without these words: nothing is guessed.
// ════════════════════════════════════════════════════════════════════════
import { readHuntLog } from '../../session/hunt-records.js';
import { huntOf } from '../../session/hunt-sections.js';

const STALE_MS = 5 * 60000;
const ANSWERED = new WeakSet();   // the accounts whose first ask came back, with a log or without
const LOGS = new WeakMap();   // the account -> { key, at, log }

/** { kills: { slot: { monster: n } }, items: Set of item ids }, or null until the server has said. `repaint` runs once a new answer is in. */
export function huntLog(ctx, repaint) {
  const account = ctx.account;
  if (!account) return null;
  const now = huntOf(ctx.character), key = now && !now.ended ? now.sessionId : 'town', was = LOGS.get(account), at = Date.now();
  if (was && was.key === key && at - was.at < STALE_MS) return was.log;
  const mine = { key, at, log: was ? was.log : null };
  LOGS.set(account, mine);
  const first = !ANSWERED.has(account), told = () => { ANSWERED.add(account); if (first) repaint(); };
  readHuntLog(account).then((log) => { if (log && LOGS.get(account) === mine) { mine.log = log; if (!first) repaint(); } told(); }, told);
  return mine.log;
}

/** True once the server's first answer is in for `account`, whatever it said: until then a page can't tell "never killed" from "not asked yet". */
export const logAnswered = (account) => !account || ANSWERED.has(account);
