// Security review part C, probe 06: a death the browser could foresee, dodged by a mid-hunt carry (hr_hunt_restock) that lands at once.
// The bar names the hero's own Cooked Shark first and the store's Salted Shrimp behind it; none packed, so the store feeds it and the
// hero dies at D (the CONTROL, rolled back). DODGE: the SAME hunt on the SAME dice (the harness's pinned PRNG secret and counting uuid,
// rewound to one base before each timeline), the tick settles to T0, the player carries 40 shark in at R (inside the carry's 20 s
// settle-first slack; D - R inside the 32 s look-ahead every answer shows), the tick settles on. The clock only moves forward.
import { bootReplay, closeReplays, ROOT } from '../../../../tests/schema-replay.mjs';
const { HARNESS: H } = await import('../../../../tests/hunt-sessions-settle.mjs');
const { db } = await bootReplay({});
const M = await H.loadEdge(ROOT);
await H.pinDice(db);
const { one, q, inTx, makeExec, groundsOf } = H;
const UID = H.UIDS[0];
const idem = () => crypto.randomUUID();
const FROM = Date.UTC(2026, 9, 29, 12, 0, 0);
const pinNow = (ms) => db.query(`select set_config('hr.test_now', $1, true)`, [new Date(ms).toISOString()]);
const exec = makeExec(db);
const eat = (id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 70 }], join: 'and' });
const hero = (level, bag) => ({ deadly: true, level, fromMs: FROM, gold: 1000000, inv: { cooked_shark: 200 }, bag,
  options: { supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [eat('cooked_shark'), eat('salted_shrimp')] } });
const settleAt = async (sid, t) => { await pinNow(t); return M.HS.settleHunt({ exec, user: UID, slot: 0, grounds: groundsOf(M), atMs: t, mode: 'tick', session: sid }); };
const deathOf = async (sid) => (await q(db, `select at from public.hunt_session_events where session_id = $1 and type = 'death' order by id limit 1`, [sid]))[0] || null;
const endOf = async (sid) => (await q(db, `select ended_at, end_reason from public.hunt_sessions where id = $1`, [sid]))[0];
const SPAN = 120000;

async function run(seed, level, t0, r) {
  return inTx(db, async () => {
    await db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, false)`, [seed]);
    await pinNow(FROM);
    const h = await H.hunter(db, M, hero(level, []));
    for (let t = 2000; t <= t0; t += 2000) await settleAt(h.sid, h.from + t);   // the tick to T0
    const before = await deathOf(h.sid);
    let carried = null;
    if (r !== null) {
      await pinNow(h.from + r);
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [UID]);
      carried = await one(db, `select public.hr_hunt_restock(0, 'cooked_shark', 40, $1::uuid)`, [idem()]);
      await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
    }
    const from = r === null ? t0 : r;
    for (let t = Math.ceil((from + 1) / 2000) * 2000; t <= SPAN; t += 2000) {
      await settleAt(h.sid, h.from + t);
      if ((await endOf(h.sid)).ended_at) break;
    }
    const d = await deathOf(h.sid); const e = await endOf(h.sid);
    const ate = await one(db, `select coalesce(sum((meta->'items'->>'cooked_shark')::int), 0)::int from public.player_ledger where session_id = $1 and intent = 'supply_own'`, [h.sid]);
    return { inst: h.inst, deathBeforePress: before && before.at, carried: carried && (carried.ok ? 'ok' : carried.error),
      death: d ? Date.parse(d.at) - h.from : null, end: e.end_reason, sharkEaten: ate };
  });
}

let shown = 0;
outer: for (const seed of [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 11000, 13000]) {
  for (const L of [5, 6, 8, 10]) {
    const weak = await run(seed, L, 0, null);
    if (weak.death === null || weak.death < 4000) continue;
    const D = weak.death;
    console.log(`seed ${seed} L${L} CONTROL (no carry): ${JSON.stringify(weak)}`);
    const again = await run(seed, L, 0, null);
    console.log(`seed ${seed} L${L} CONTROL again (same dice): death ${again.death}, inst ${again.inst}`);
    for (const [t0, r] of [[0, Math.max(2000, D - 5000)], [Math.max(0, Math.floor((D - 6000) / 2000) * 2000), D - 2000]]) {
      if (r <= t0 || r - t0 > 20000 || r >= D) continue;
      console.log(`seed ${seed} L${L} DODGE: tick settled to +${t0} ms, carry at +${r} ms, ${D - r} ms before the death:`, JSON.stringify(await run(seed, L, t0, r)));
    }
    if (++shown >= 3) break outer;
  }
}
if (!shown) console.log('no dying control found');
await db.close?.(); await closeReplays?.();
