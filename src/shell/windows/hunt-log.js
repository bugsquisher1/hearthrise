// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-log.js — THE HEROES' KILLS AND THE ACCOUNT'S ITEMS OBTAINED, FOR THE NEW HUNTS WINDOW (?ui=iron; hr_hunt_log, migration 1647).
//
// Asked as the window opens on a ground, again when a hunt starts or ends, and at most every five minutes while the window is open.
// The Book, the House's trophies and the Slayer titles' alert read the same answer.
// No answer (a server without 1647, a refusal, no network) leaves both tabs without these words: nothing is guessed, and the next look asks
// again after RETRY_MS. The Slayer titles' alert asks as the hero comes in, so one lost answer would leave the Book without a kill for five minutes.
// ════════════════════════════════════════════════════════════════════════
import { readHuntLog } from '../../session/hunt-records.js';
import { huntOf } from '../../session/hunt-sections.js';
import { characterSheetOf } from '../../session/character-sections.js';
import { MONSTERS } from '../../data/monsters.js';
import { isMet } from '../monster-facts.js';
import { nameOf } from '../../session/item-sections.js';
import { t } from '../../render/player-text.js';

const STALE_MS = 5 * 60000;
export const RETRY_MS = 15000;
const ANSWERED = new WeakSet();   // the accounts whose first ask came back, with a log or without
const LOGS = new WeakMap();   // the account -> { key, at, hold: how long the answer stands, log, tell: what to draw again once the answer on its way is in, or null }

/** { kills: { slot: { monster: n } }, items: Set of item ids }, or null until the server has said. `repaint` runs once a new answer is in, also for a
 *  window that opens while another's ask is still out. */
export function huntLog(ctx, repaint) {
  const account = ctx.account;
  if (!account) return null;
  const now = huntOf(ctx.character), key = now && !now.ended ? now.sessionId : 'town', was = LOGS.get(account), at = Date.now();
  if (was && was.key === key && at - was.at < was.hold) {
    if (was.tell && !was.log) was.tell.push(repaint);
    return was.log;
  }
  const mine = { key, at, hold: STALE_MS, log: was ? was.log : null, tell: [repaint] };
  LOGS.set(account, mine);
  const first = !ANSWERED.has(account);
  const told = (log) => {
    const news = !!log && LOGS.get(account) === mine, tell = mine.tell;
    if (news) mine.log = log; else mine.hold = RETRY_MS;
    mine.tell = null; ANSWERED.add(account);
    if (news || first) for (const again of tell) again();
  };
  readHuntLog(account).then(told, () => told(null));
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
/** 'trait' or 'signature' when the piece `p` is the account's first ever with one of its Traits or its Signature, else '': by the server's count of every
 *  find (`log.finds`, 3620-collection.sql) and never by the page's own. A server without that count, or a Rare it hasn't counted yet, says nothing. */
export function firstFound(log, p) {
  const finds = log && log.finds;
  if (!finds || !p || !p.atMs) return '';
  const first = (had) => !!had && had.n === 1 && Math.abs(new Date(had.at).getTime() - p.atMs) < 1000;   // a bought Rare is not a find: its own time is another
  if (p.signature && finds.signature && first(finds.signature.get(p.signature))) return 'signature';
  return finds.trait && (p.traits || []).some((x) => first(finds.trait.get(x.id))) ? 'trait' : '';
}
/** Asked again now, however new the answer held is (../widgets/iron-slayer.js: a hunt has ended, or a title is near). */
export function renewLog(ctx, repaint) {
  const was = LOGS.get(ctx.account);
  if (was) was.at = 0;
  return huntLog(ctx, repaint);
}

/** True once the server's first answer is in for `account`, whatever it said: until then a page can't tell "never killed" from "not asked yet". */
export const logAnswered = (account) => !account || ANSWERED.has(account);

let MET = null;
/** This hero's Bestiary as the Book counts it, { slain, total }: the creatures a player can meet, `slain` null until the first answer. The
 *  server's own pair also counts creatures of grounds that are not open, which have no page (town review T71): used only with no log to count from. */
export function bestiaryOf(ctx, again) {
  const cs = ctx.character, log = huntLog(ctx, again), said = ((cs && characterSheetOf(cs)) || {}).bestiary || null;
  if (!cs || (!log && (!said || logAnswered(ctx.account)))) return said;
  MET = MET || Object.keys(MONSTERS).filter(isMet);
  const mine = log ? log.kills[cs.slot] || {} : null;
  return { slain: mine ? MET.filter((id) => mine[id] > 0).length : null, total: MET.length };
}
