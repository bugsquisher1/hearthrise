// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-log.js — THE HEROES' KILLS AND THE ACCOUNT'S ITEMS OBTAINED, FOR THE NEW HUNTS WINDOW (?ui=iron; hr_hunt_log, migration 1647).
//
// Asked as the window opens on a ground, again when a hunt starts or ends, and at most every five minutes while the window is open.
// The Book, the House's trophies and the Slayer titles' alert read the same answer.
// No answer (a server without 1647, a refusal, no network) leaves both tabs without these words: nothing is guessed.
// ════════════════════════════════════════════════════════════════════════
import { readHuntLog } from '../../session/hunt-records.js';
import { huntOf } from '../../session/hunt-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { t } from '../../render/player-text.js';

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

/** Map(creature -> { slot, by, kills }): the hero with the most kills of each in `log`, by name, and that hero's own count. A party's four are never added together. */
export function mostKills(ctx, log) {
  const best = new Map();
  for (const [at, mine] of Object.entries(log ? log.kills : {})) {
    const slot = Number(at), by = nameOf(ctx.account.character(slot)) || t('away.your_hero');
    for (const [id, n] of Object.entries(mine)) if (n > (best.has(id) ? best.get(id).kills : 0)) best.set(id, { slot, by, kills: n });
  }
  return best;
}

/** The newest answer held for `account`, asked for by any window, or null. */
export const logHeld = (account) => (LOGS.get(account) || {}).log || null;
/** Asked again now, however new the answer held is (../widgets/iron-slayer.js: a hunt has ended, or a title is near). */
export function renewLog(ctx, repaint) {
  const was = LOGS.get(ctx.account);
  if (was) was.at = 0;
  return huntLog(ctx, repaint);
}

/** True once the server's first answer is in for `account`, whatever it said: until then a page can't tell "never killed" from "not asked yet". */
export const logAnswered = (account) => !account || ANSWERED.has(account);
