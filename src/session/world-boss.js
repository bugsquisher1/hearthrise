// ════════════════════════════════════════════════════════════════════════
// src/session/world-boss.js — THE WORLD BOSS IN THE BROWSER: THE SERVER'S SECTION AND TWO PRESSES (supabase/migrations/1562-world-boss.sql).
//
//   worldBossOf(cs)             the `world_boss` section, bounded, or null while the server sends none (event_world_boss off for this account)
//   enterWorldBoss(account, cs) ONE hr_world_boss_enter: this hero, or its whole party in town, into the boss's room
//   claimWorldBoss(account, cs) ONE hr_world_boss_claim: every mark this account has earned and not taken
//   settleBossEdge(cs)          one read once his window opened or closed on the server's clock under an open page
//
// Points, the pool, the marks and what they pay are the server's. An ok answer IS the character (rule 11); a refusal re-reads it once (A20).
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { partyPeersOf, settleTownActivity, seatsOf, toldFirst } from './party-intents.js';
import { SESSION_CONFIG } from './config.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const at = (v) => { const ms = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(ms) ? ms : null; };

/**
 * The boss as the server states him for this hero's account:
 *   { minLevel, live, rehearsal, startsMs, endsMs, nextMs, pool: { size, left, fell } | null, points, marks: [{ mark, points, claimed }], due, buffMs }
 * `points` and `marks` are the live window's, or with none live the window whose marks can still be claimed. null: no boss for this account.
 */
export function worldBossOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('world_boss') : null;
  if (!isObj(s) || typeof s.live !== 'boolean' || !Array.isArray(s.marks) || count(s.points) === null) return null;
  const marks = s.marks.slice(0, 9).filter((m) => isObj(m) && count(m.mark) && count(m.points)).map((m) => ({ mark: m.mark, points: m.points, claimed: m.claimed === true }));
  const p = isObj(s.pool) && count(s.pool.size) && count(s.pool.left) !== null ? { size: s.pool.size, left: Math.min(s.pool.left, s.pool.size), fell: s.pool.fell === true } : null;
  return { minLevel: count(s.min_level) || 1, live: s.live, rehearsal: s.rehearsal === true, startsMs: at(s.starts), endsMs: at(s.ends), nextMs: at(s.next), pool: p,
    points: s.points, marks, due: count(s.due) || 0, buffMs: at(s.buff_until) };
}

/**
 * HIS WINDOW OPENED OR CLOSED UNDER AN OPEN PAGE (played 2026-12-23: a hero in town kept "Next Event" and no Enter after he came, until a
 * reload). A hero in town gets no answers, so once the server's clock is past the edge the section names, the hero is read again (one
 * hr_load, no settle), each ask townPollMs further from the last up to a minute, until the section names another edge. Timing only: the
 * answer REPLACES the record (CLAUDE.md §6). True when it asked.
 */
export function settleBossEdge(cs) {
  const b = worldBossOf(cs), edge = b ? (b.live ? b.endsMs : b.nextMs) : null;
  const srv = edge !== null && typeof cs.serverNow === 'function' ? cs.serverNow() : null;
  if (!Number.isFinite(srv) || srv < edge + EDGE_SLACK_MS || typeof cs.load !== 'function') return false;
  let a = EDGES.get(cs);
  if (!a || a.edge !== edge) { a = { edge, at: -Infinity, n: 0, busy: false }; EDGES.set(cs, a); }
  const now = typeof cs.now === 'function' ? cs.now() : Date.now();
  if (a.busy || now - a.at < Math.min(EDGE_WAIT_MAX_MS, SESSION_CONFIG.townPollMs * a.n)) return false;
  a.busy = true;
  a.at = now;
  a.n += 1;
  Promise.resolve().then(() => cs.load()).catch(() => false).then(() => { a.busy = false; });
  return true;
}
const EDGES = new WeakMap();
/* asked a second past the edge, so the server's clock has surely passed it; and the most a page waits between two reads of one edge */
const EDGE_SLACK_MS = 1000;
const EDGE_WAIT_MAX_MS = 60000;

export const usable = (account, cs) => !!account && !!account.server && !!cs && cs.status !== 'closed' && Number.isInteger(cs.slot);

/* One press; `peers`: the other heroes here whose state it moved (the party's), read again after it. `onWait`: the seconds a friend told of Bold gets
   first (party-intents.js toldFirst); `args`: what the verb takes beside the hero. */
export function press(account, cs, verb, rpc, peers, before, onWait, args) {
  if (!usable(account, cs)) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, verb, async () => {
    if (before) await before();
    const ans = await toldFirst(() => account.server.rpc(rpc, { p_slot: cs.slot, ...args, p_idem: globalThis.crypto.randomUUID() }), onWait);
    const body = ans && isObj(ans.body) ? ans.body : {};
    if (!(ans && ans.ok && body.ok === true)) {
      await afterRefusal(cs, ans);
      const r = refusalOf(ans || {});
      return Object.assign(r, { verb: r.verb || verb, seats: seatsOf(body) });
    }
    if (cs.status !== 'closed') await cs.load(body);
    await Promise.all(Array.from(new Set(peers())).filter((o) => o && o !== cs && o.status !== 'closed').map((o) => o.load()));
    return { ok: true, paid: isObj(body.paid) ? body.paid : null };
  });
}

/** Into his room. @returns {Promise<{ok:true}|{ok:false, error:string}>} */
export function enterWorldBoss(account, cs, onWait) {
  const peers = usable(account, cs) ? partyPeersOf(account, cs) : [];
  return press(account, cs, 'world_boss_enter', 'hr_world_boss_enter', () => peers, async () => { for (const o of peers) await settleTownActivity(o); }, onWait);
}

/** Every mark earned and not taken; the pieces go to the account's Storage. */
export function claimWorldBoss(account, cs) {
  return press(account, cs, 'world_boss_claim', 'hr_world_boss_claim', () => (typeof account.characters === 'function' ? account.characters() : []));
}
