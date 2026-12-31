// ════════════════════════════════════════════════════════════════════════
// src/session/clan-supply.js — SUPPLY REQUESTS IN THE BROWSER: THE SERVER'S PAGE AND FOUR ASKS (supabase/migrations/3903-clan-requests.sql).
//
//   supplyOf(raw)                    the roster's `supply`, bounded, or null while the server sends none (clan_requests off for this account)
//   readGoods(account)               hr_clan_goods: what can be asked for and its worth, read when the picker opens, once a page
//   askSupply(account, item, qty)    ONE hr_clan_ask; the server checks the item, its worth and the day
//   cancelSupply(account)            ONE hr_clan_ask_cancel
//   giveSupply(account, cs, id, qty) ONE hr_clan_give: this account's goods to the asker; the answer IS the character (rule 11)
// The page rides the Clan window's own roster read (./clan-intents.js readRoster): no read of its own and no timer.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { press } from './world-boss.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
const word = (v) => (typeof v === 'string' && v ? v.slice(0, 64) : null);
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n).filter(isObj) : []);

/** `opensMs`: when a young account may send, or 0. { nowMs, dayValue, opensMs, sent, got, asksLeft, list: [{ id, name, me, item, qty, given, worth, endsMs, have, room, gives: [{ name, qty }] }] } or null. Pure. */
export function supplyOf(raw) {
  if (!isObj(raw) || !count(raw.day_value)) return null;
  return { nowMs: count(raw.now_ms), dayValue: raw.day_value, hours: count(raw.hours), opensMs: count(raw.opens_ms), sent: count(raw.sent), got: count(raw.got), asksLeft: count(raw.asks_left),
    list: list(raw.list, 40).filter((q) => word(q.id) && word(q.item) && count(q.qty)).map((q) => ({ id: q.id, name: word(q.name) || '?', me: q.me === true, item: q.item, qty: q.qty, given: Math.min(count(q.given), q.qty), worth: count(q.worth), endsMs: count(q.ends_ms),
      have: count(q.have), room: count(q.room), gives: list(q.gives, 30).map((g) => ({ name: word(g.name) || '?', qty: count(g.qty) })) })) };
}

/** The most this account can send to a request now: held, still wanted, and inside both days' worth. Pure. */
export function mostFor(s, q) {
  if (q.me || !q.worth || s.opensMs) return 0;
  return Math.max(0, Math.min(q.have, q.qty - q.given, Math.floor((s.dayValue - s.sent) / q.worth), Math.floor(q.room / q.worth)));
}

async function ask(account, verb, call) {
  if (!account || !account.server || typeof account.server.rpc !== 'function') return { ok: false, error: 'bad_intent' };
  return askVia(account, verb, async () => {
    const ans = await call(account.server), b = ans && isObj(ans.body) ? ans.body : null;
    return ans && ans.ok && b && b.ok === true ? { ok: true, body: b } : { ok: false, error: (b && word(b.error)) || (ans && ans.error) || 'refused', verb: 'clan' };
  });
}
/** { ok, goods: [{ id, worth }] } or a refusal. */
export async function readGoods(account) {
  const r = await ask(account, 'clan_goods', (server) => server.rpc('hr_clan_goods', {}));
  return r.ok ? { ok: true, goods: (Array.isArray(r.body.goods) ? r.body.goods : []).filter((g) => Array.isArray(g) && word(g[0]) && count(g[1])).map(([id, worth]) => ({ id, worth })) } : r;
}
export const askSupply = (account, item, qty) => ask(account, 'clan_ask', (server) => server.rpc('hr_clan_ask', { p_item: String(item || ''), p_qty: qty }));
export const cancelSupply = (account) => ask(account, 'clan_ask', (server) => server.rpc('hr_clan_ask_cancel', {}));
export const giveSupply = (account, cs, id, qty) => press(account, cs, 'clan_give', 'hr_clan_give', () => (typeof account.characters === 'function' ? account.characters() : []), undefined, undefined, { p_request: id, p_qty: qty });
