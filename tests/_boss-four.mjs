// ════════════════════════════════════════════════════════════════════════
// tests/_boss-four.mjs — ONE ACCOUNT'S FOUR IN AN EVENT ROOM ON THE REPLAYED CHAIN: made by the real verbs, sent in, and hunted by the shipped engine with
// the browser closed (the world tick) or open (the edge's settle). Read by tests/world-boss-db.mjs and tests/clan-boss-db.mjs.
//
//   (`grounds`: a planted fault's room, hunt-settle.js's own seam)
//   bossFour({ room, names, grounds })  → { as, hero0, four, backdate, inRoom, hunt, makeExec, idem, num, SPAN }
// ════════════════════════════════════════════════════════════════════════
const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
export { H };
export const SPAN = 90000;                             // one closed settle's window
/* a four in Level 40 steel: tank, melee, ranger, healer */
const PLATE = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword' });
const CLOTH = Object.freeze({ helmet: 'scholar_helmet', body: 'scholar_body', pants: 'scholar_pants', boots: 'scholar_boots', weapon: 'willow_staff' });
const FOUR = [{ ...PLATE, shield: 'coppercap_shield' }, PLATE, PLATE, CLOTH];
export const idem = () => crypto.randomUUID();
export const num = async (db, sql, p) => Number(await one(db, sql, p));

/* A transaction of its own, or a savepoint inside `whatIf` */
const HELD = new WeakSet();
const open = (db) => db.query(HELD.has(db) ? 'savepoint step' : 'begin'), done = (db) => db.query(HELD.has(db) ? 'release savepoint step' : 'commit'), undo = (db) => db.query(HELD.has(db) ? 'rollback to savepoint step' : 'rollback');
/** `fn` played and taken back: nothing it did stays. */
export async function whatIf(db, fn) {
  await db.query('begin');
  HELD.add(db);
  try { await fn(); } finally { HELD.delete(db); await db.query('rollback'); }
}
export async function as(db, uid, sql, params) {
  await open(db);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  try { const v = await one(db, sql, params); await done(db); return v; } catch (e) { await undo(db); throw e; }
}

export function bossFour({ room: ROOM, names: NAMES, grounds = () => undefined }) {
  const inRoom = (db, uid) => num(db, 'select count(*) from public.hunt_sessions where user_id = $1 and hunt_id = $2 and ended_at is null', [uid, ROOM]);
  const hero0 = async (db, M, uid, o) => { await open(db); await H.character(db, M, uid, o); await done(db); };
  /* one account's four, named, in steel, its party led by the hero in slot 0 */
  async function four(db, M, uid, { level = 40, levels = [], heroes = 4 } = {}) {
    await hero0(db, M, uid, { level, inv: { cooked_shrimp: 400 }, gold: 200000 });
    for (let s = 0; s < heroes; s++) {
      const lv = levels[s] ?? level;
      if (s > 0) {
        await db.query('update public.player_state set level_xp = greatest(level_xp, $2) where user_id = $1', [uid, M.XP.charXpForLevel(30)]);   // recruits open by the company's Level
        const c = await as(db, uid, 'select public.hr_create_character($1)', [s]);
        if (!c || c.created !== true) throw new Error('harness: hero ' + s + ' refused: ' + JSON.stringify(c).slice(0, 200));
        await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, 'cooked_shrimp', 400) on conflict (user_id, slot, item_id) do update set qty = 400`, [uid, s]);
        for (const k of ['melee', 'ranged', 'magic', 'defense']) {
          await db.query('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, $2, $3, $4) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp', [uid, s, k, M.XP.skillXpForLevel(k, lv)]);
        }
      }
      await db.query("update public.player_state set level_xp = $3, talent_auto = true, active_kind = 'idle', active_id = null where user_id = $1 and slot = $2", [uid, s, M.XP.charXpForLevel(lv)]);
      for (const [slot, item] of Object.entries(FOUR[s])) {
        await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [uid, s, slot, item]);
      }
      const named = await as(db, uid, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, NAMES[uid] + 'abcd'[s], idem()]);
      if (!named || named.ok !== true) throw new Error('harness: name refused: ' + JSON.stringify(named).slice(0, 200));
      if (s > 0) {
        const inv = await as(db, uid, 'select public.hr_hunt_party_invite_own(0, $1, $2::uuid)', [s, idem()]);
        if (!inv || inv.ok !== true) throw new Error('harness: hero ' + s + ' did not join: ' + JSON.stringify(inv).slice(0, 200));
      }
    }
    /* the levels again: creating a hero may have raised nobody, but the company's gate read above did */
    for (let s = 0; s < heroes; s++) await db.query('update public.player_state set level_xp = $3 where user_id = $1 and slot = $2', [uid, s, M.XP.charXpForLevel(levels[s] ?? level)]);
  }

  /* the account's open hunt, walked back to start at `anchorMs` */
  async function backdate(db, uid, anchorMs) {
    const t = `to_timestamp(${Math.floor(anchorMs / 1000)})`;
    const inst = await one(db, 'select instance_id from public.hunt_sessions where user_id = $1 and ended_at is null limit 1', [uid]);
    await db.query(`update public.player_state ps set stamina_at = ${t} where user_id = $1 and stamina_at > ${t}`, [uid]);
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where instance_id = $1 and ended_at is null`, [inst]);
    await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [inst]);
    return inst;
  }
  const makeExec = (db) => async (text, params) => { await db.exec('set role hr_engine'); try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); } };

  /* `minutes` of the account's hunt, from `fromMs`: closed (the world tick) or viewed (the edge's own settle) */
  async function hunt(db, M, uid, door, fromMs, minutes, after = null) {
    const exec = makeExec(db);
    for (let at = fromMs + SPAN; at <= fromMs + minutes * 60000; at += SPAN) {
      if (!await inRoom(db, uid)) return;
      if (door === 'closed') {
        await db.query('delete from public.hunt_tick_lease');
        const hunts = (await q(db, 'select id, slot from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [uid])).map((s) => ({ user_id: uid, slot: s.slot, session_id: s.id }));
        const r = (await M.TK.runTick({ exec, atMs: at, grounds: grounds(), body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: SPAN, hunts } })).body;
        if (!r.hunts || r.hunts.settled < 1) throw new Error('harness: the tick settled nothing: ' + JSON.stringify(r.hunts || r).slice(0, 300));
      } else {
        const v = await M.HS.settleHunt({ exec, user: uid, slot: 0, mode: 'settle', bucket: null, project: true, live: true, atMs: at, minWindowMs: 0, grounds: grounds() });
        if (v.outcome !== 'paid') throw new Error('harness: the viewed settle paid nothing: ' + JSON.stringify({ o: v.outcome, r: v.reason, d: v.body && v.body.detail }).slice(0, 300));
      }
      if (after) await after();
    }
  }
  return { hero0, four, backdate, inRoom, hunt, makeExec };
}
