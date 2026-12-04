// PART E probe: Part C's C-2 class (a settle-read input written mid-hunt with no hunt refusal and no horizon) has more doors than C-2 names.
// A hero in an open hunt: which client verbs still write what the next settle reads, at once?
import { bootReplay, closeReplays } from '../../../../tests/schema-replay.mjs';
const { db } = await bootReplay({});
const js = (v) => JSON.stringify(v === undefined ? null : v);
const key = () => crypto.randomUUID();
const one = async (s, p) => { const r = (await db.query(s, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
async function call(u, sql, params = []) {
  const m = /public\.([a-z0-9_]+)\(/.exec(sql);
  await db.exec('begin');
  try {
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.path', $3, true)`,
      [u, js({ sub: u, role: 'authenticated' }), '/rpc/' + (m ? m[1] : '')]);
    await db.exec('set local role authenticated');
    const r = await one(sql, params);
    await db.exec('commit');
    return r;
  } catch (e) { await db.exec('rollback'); return { raised: String(e.message).split('\n')[0] }; }
}
const A = '000000e5-0000-4000-8000-0000000c0001';
await db.query('update public.hr_hunt_config set enabled = true where id');
await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [A]);
await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'part E') on conflict (user_id) do nothing`, [A]);
const dye = await one('select min(idx) from public.hr_outfit_dyes');
for (const s of [0, 1]) await call(A, 'select public.hr_create_hero($1::int, $2, $3::jsonb, $4::uuid)', [s, s ? 'Probecb' : 'Probec', js({ head: dye, body: dye, legs: dye, feet: dye }), key()]);
await db.query('delete from public.hr_rate_counters');
const e = await call(A, `select public.hr_hunt_enter(0, 'mill_cellar', '[]'::jsonb, 0, null, $1::uuid)`, [key()]);
const open = await one('select count(*)::int from public.hunt_sessions where user_id = $1 and ended_at is null', [A]);
const before = await one('select party_leave_together from public.player_state where user_id = $1 and slot = 0', [A]);
await db.query('delete from public.hr_rate_counters');
const line = await call(A, `select public.hr_company_line_set('if_one_falls', 'all_home', $1::uuid)`, [key()]);
const after = await one('select party_leave_together from public.player_state where user_id = $1 and slot = 0', [A]);
await db.query('delete from public.hr_rate_counters');
const lock = await call(A, `select public.hr_item_lock(0, 'copper_ore', true, $1::uuid)`, [key()]);
await db.query('delete from public.hr_rate_counters');
const copy = await call(A, `select public.hr_loot_plan_copy(0, 1, $1::uuid)`, [key()]);
console.log(`hunt open: ${e && e.ok} (${open} session); hr_company_line_set mid-hunt -> ${js(line && { ok: line.ok, error: line.error })}; party_leave_together ${before} -> ${after} (read by every settle through hr_party_leave_together_of, the leader's row)`);
console.log(`hr_item_lock mid-hunt -> ${js(lock && { ok: lock.ok, error: lock.error })} (hr_hunt_member_read's cover set reads hr_item_locked); hr_loot_plan_copy mid-hunt -> ${js(copy && { ok: copy.ok, error: copy.error })} (hr_hunt_loot_rules)`);
console.log(after === true && line && line.ok === true ? 'FINDING: a second writer of C-2\'s column lands mid-hunt with no refusal' : 'PASS');
await closeReplays();
