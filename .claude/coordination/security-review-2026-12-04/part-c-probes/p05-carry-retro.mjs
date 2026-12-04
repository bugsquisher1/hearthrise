// Security review part C, probe 05: hr_hunt_restock (the mid-hunt carry) is read by the settle as of commit time with no instant,
// so the carried supply plays from the window's START, before the press. The Blessing pressed at the same instant counts only from
// the seed horizon. Real chain, real engine, the tick door; one rolled-back transaction per timeline.
import { bootReplay, closeReplays, ROOT } from '../../../../tests/schema-replay.mjs';
const { HARNESS: H } = await import('../../../../tests/hunt-sessions-settle.mjs');
const { db } = await bootReplay({});
const M = await H.loadEdge(ROOT);
await db.exec(`create or replace function pg_catalog.now() returns timestamptz language sql stable as $f$ select coalesce(nullif(current_setting('hr.test_now', true), '')::timestamptz, transaction_timestamp()) $f$;`);
await db.exec('discard plans');
const { one, q, inTx, makeExec, groundsOf } = H;
const UID = H.UIDS[0];
const idem = () => crypto.randomUUID();
const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
const exec = makeExec(db);
const eat = (id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 99 }], join: 'and' });
// a hero that starts hurt (hp 20) and eats from the first lane: own Cooked Shrimp first, the store's Salted Shrimp behind it
const HERO = { minutesAgo: 25, level: 10, hp: 20, fromMs: FROM, gold: 100000, inv: { cooked_shrimp: 100 }, bag: [],
  options: { supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [eat('cooked_shrimp'), eat('salted_shrimp')] } };
const asUser = (uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
const settleAt = async (sid, t) => { await pinNow(t); return M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t, mode: 'tick', session: sid }); };
const windowRows = (sid) => q(db, `select intent, meta->'items' items, at from public.player_ledger where session_id = $1 and intent in ('supply_own','supply_buy') order by id`, [sid]);
const R = 18000; // the press, 18 s into the hunt (inside the carry's 20 s settle-first slack); 9 swings of 2 s

const result = {};
for (const timeline of ['control', 'carry']) {
  await inTx(db, async () => {
    await pinNow(FROM);
    const h = await H.hunter(db, M, HERO);
    await pinNow(h.from + R);
    let pressed = null, blessing = null;
    if (timeline === 'carry') {
      await asUser(UID);
      pressed = await one(db, `select public.hr_hunt_restock(0, 'cooked_shrimp', 50, $1::uuid)`, [idem()]);
      // the same instant, a Blessing (the lever-horizon rule): when does it count from?
      await db.query('savepoint bl');
      try { blessing = await one(db, `select public.hr_blessing_buy(0, 1, 0, $1::uuid)`, [idem()]); await db.query('release savepoint bl'); }
      catch (e) { blessing = 'ERR ' + e.message; await db.query('rollback to savepoint bl'); }
      blessing = { answer: blessing, bought_at: await one(db, `select bought_at from public.player_blessings where user_id = $1 and slot = 0`, [UID]) };
      await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
    }
    // ONE window that ENDS AT THE PRESS: every use in it happened before the carry existed
    const r = await settleAt(h.sid, h.from + R);
    result[timeline] = { pressed, blessing, settle: r && r.outcome + '/' + r.reason, rows: await windowRows(h.sid),
      line: await q(db, `select item_id, qty_loaded, qty_left from public.hunt_bag where session_id = $1`, [h.sid]),
      pressAt: new Date(h.from + R).toISOString(), from: new Date(h.from).toISOString() };
  });
}
console.log(JSON.stringify(result, null, 1));
await db.close?.(); await closeReplays?.();
