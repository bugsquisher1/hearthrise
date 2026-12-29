// ════════════════════════════════════════════════════════════════════════
// src/session/daily-reward.js — THE PREMIUM DAILY REWARD AS THE SERVER HOLDS IT (the `daily` section, 3593-daily-rewards.sql), AND ITS CLAIM.
//
//   dailyOf(cs, now)   { n: the next reward, 1 up, day: its place in the week, ready, gives: [{ pick, item, qty }] to choose one from, level,
//                      last: { pick, item, qty } | null, endsAt }, or null: switched off, or no Premium. `ready` past the day's end is a display: hr_daily_claim judges the press
//   claimDaily(account, cs, n, pick)   ONE intent: the reward the player saw and which of its choices. The server holds the day, the count and the
//                      goods, and pays a number once however often it is asked. The count is the account's, so its other heroes are read again
// ════════════════════════════════════════════════════════════════════════
import { DAILY_REWARDS, dailyGives, dailyRow } from '../data/daily-rewards.js';
import { askVia } from './intent-ledger.js';
import { afterRefusal, rereadOthers } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

const ITEM = /^[a-z0-9_]{1,64}$/, PICK = /^[a-z]{1,16}$/;
const whole = (v) => Number.isSafeInteger(v) && v > 0;

export function dailyOf(cs, now = null) {
  const raw = cs && cs.record ? cs.read('daily') : null;
  if (!raw || typeof raw !== 'object' || !whole(raw.n) || !whole(raw.level)) return null;
  const row = dailyRow(raw.n), endsAt = Date.parse(raw.ends_at), last = raw.last;
  return { n: raw.n, day: (raw.n - 1) % DAILY_REWARDS.length + 1, ready: raw.ready === true || (Number.isFinite(endsAt) && now !== null && now >= endsAt),
    gives: dailyGives(row, raw.level), level: raw.level, last: last && ITEM.test(last.item) && whole(last.qty) && PICK.test(last.pick) ? { pick: last.pick, item: last.item, qty: last.qty } : null, endsAt: raw.ends_at };
}

export function claimDaily(account, cs, n, pick) {
  if (!account || !account.server || !cs || cs.status === 'closed' || !whole(n) || !PICK.test(pick)) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, 'daily_claim', async () => {
    const ans = await account.server.rpc('hr_daily_claim', { p_slot: cs.slot, p_n: n, p_pick: pick });
    if (ans && ans.ok && ans.body && ans.body.ok === true) {
      if (cs.status !== 'closed') await cs.load();
      await rereadOthers(account, cs);
      return { ok: true };
    }
    await afterRefusal(cs, ans);
    return refusalOf(ans);
  });
}
