// ════════════════════════════════════════════════════════════════════════
// src/session/hunt-records.js — A HERO'S RECENT HUNTS ON ONE GROUND (hr_hunt_records, supabase/migrations/1643-hunt-depth-records.sql), and the
// account's kills and items obtained (hr_hunt_log, 1647-hunt-log.sql).
//
// A read, not an intent: the Depth Guide's Strategy & Records page asks once as it opens on a ground. The server keeps a hero's newest hunts
// only, and answers up to five a kind (with a party, alone), newest first: each hunt's Risk, length, final and deepest Danger step, and its
// Level XP and profit an hour (null for a hunt too short to count). Nothing here computes a figure; a server that won't say answers null.
// ════════════════════════════════════════════════════════════════════════
import { baseOfCut } from '../data/gear-cuts.js';
import { STANCE_IDS, onScale } from './danger-sections.js';

const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const int = (v) => (Number.isSafeInteger(v) ? v : null);

/** The answer's rows, bounded: [{ at, mode, risk, ms, end, deep, xpH, profitH }], a row that isn't one dropped. Pure. */
export function recordsOf(body) {
  if (!body || body.ok !== true || !Array.isArray(body.hunts)) return null;
  return body.hunts.slice(0, 20).filter((h) => h && typeof h === 'object' && (h.mode === 'solo' || h.mode === 'party') && nat(h.ms) !== null)
    .map((h) => ({ at: typeof h.at === 'string' ? h.at : null, mode: h.mode, risk: STANCE_IDS.includes(h.risk) ? h.risk : null, ms: h.ms,
      end: nat(h.end), deep: nat(h.deep), xpH: nat(h.xp_h), profitH: int(h.profit_h) }));
}

/** The server's list for `hunt`, or null with no answer. */
export async function readRecords(account, cs, hunt) {
  if (!account || !account.server || !cs || cs.status === 'closed' || !Number.isInteger(cs.slot) || !onScale(hunt)) return null;
  const ans = await account.server.rpc('hr_hunt_records', { p_slot: cs.slot, p_hunt: hunt });
  return ans && ans.ok ? recordsOf(ans.body) : null;
}

/** The account's log, bounded: { kills: { slot: { monster: n } } (each hero's own), items: Set (obtained on any ground, a
 *  cut such as a Fine piece as its base, the id a drop table names), finds: { trait, signature: Map(id -> { n, hunt, slot, level, at }) }: every
 *  one ever found, with the first one's ground, hero, Level (null for one from before it was kept) and time in ms (3620-collection.sql), null from a
 *  server that keeps none }, or null. Pure. */
export function logOf(body) {
  const obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  if (!body || body.ok !== true || !obj(body.kills) || !obj(body.found)) return null;
  return { kills: Object.fromEntries(Object.entries(body.kills).filter(([, k]) => obj(k)).map(([slot, k]) => [slot, Object.fromEntries(Object.entries(k).filter(([, n]) => nat(n) !== null))])),
    items: new Set(Object.values(body.found).filter(Array.isArray).flat().filter((id) => typeof id === 'string').map(baseOfCut)),
    finds: obj(body.finds) ? { trait: findsOf(body.finds.trait), signature: findsOf(body.finds.signature) } : null };
}

/* the server's rows { id: [n, ground, slot, level, first ms] }, one that isn't dropped */
function findsOf(rows) {
  const at = (v) => typeof v === 'number' && v > 0;
  return new Map(Object.entries(rows && typeof rows === 'object' ? rows : {}).filter(([, r]) => Array.isArray(r) && nat(r[0]) && at(r[4]))
    .map(([id, [n, hunt, slot, level, ms]]) => [id, { n, hunt: typeof hunt === 'string' ? hunt : null, slot: nat(slot), level: nat(level), at: ms }]));
}

/** The server's log of this account, or null with no answer. */
export async function readHuntLog(account) {
  if (!account || !account.server) return null;
  const ans = await account.server.rpc('hr_hunt_log', {});
  return ans && ans.ok ? logOf(ans.body) : null;
}
