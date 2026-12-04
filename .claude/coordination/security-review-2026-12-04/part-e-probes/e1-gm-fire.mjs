// PART E probe: does a Game Master's granted fuel, burnt through the edge's town job (set_activity bypasses the PostgREST door),
// reach the Hearthrise fold, the server-wide fire whose size is every player's Level XP multiplier (hr_live_xp_windows)?
// Real chain end, the real edge verb (set-activity.js) as hr_engine, the real cron fold. Control: a player does the same.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootReplay, closeReplays, ROOT } from '../../../../tests/schema-replay.mjs';

const mod = (p) => import(pathToFileURL(join(ROOT, p)).href);
const SA = await mod('supabase/functions/hr-accrue/set-activity.js');
const { FUEL_RUNS } = await mod('supabase/functions/hr-accrue/catalogue.js');
const { db } = await bootReplay({});
const js = (v) => JSON.stringify(v === undefined ? null : v);
const key = () => crypto.randomUUID();
const one = async (s, p) => { const r = (await db.query(s, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
async function call(u, sql, params = [], path) {
  const m = /public\.([a-z0-9_]+)\(/.exec(sql);
  await db.exec('begin');
  try {
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.path', $3, true)`,
      [u, js({ sub: u, role: 'authenticated' }), path || ('/rpc/' + (m ? m[1] : ''))]);
    await db.exec('set local role authenticated');
    await db.query('select public.hr_access_check()');          // the door, as PostgREST runs it
    const r = await one(sql, params);
    await db.exec('commit');
    return r;
  } catch (e) { await db.exec('rollback'); return { raised: String(e.message).split('\n')[0] }; }
}
const engine = async (text, params) => {
  await db.exec('begin');
  try { await db.exec('set local role hr_engine'); const rows = (await db.query(text, params)).rows; await db.exec('commit'); return rows; }
  catch (e) { await db.exec('rollback'); throw e; }
};
const U = (n) => `000000e5-0000-4000-8000-0000000f${String(n).padStart(4, '0')}`;
const G = U(1), P = U(2);
const dye = await one('select min(idx) from public.hr_outfit_dyes');
for (const u of [G, P]) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'part E') on conflict (user_id) do nothing`, [u]);
}
await db.query(`insert into public.hr_gm_accounts (user_id, note) values ($1, 'part E hearthrise probe')`, [G]);
for (const [u, n] of [[G, 'Wardenf'], [P, 'Probef']]) {
  const r = await call(u, 'select public.hr_create_hero(0, $1, $2::jsonb, $3::uuid)', [n, js({ head: dye, body: dye, legs: dye, feet: dye }), key()]);
  if (!r || r.ok !== true) throw new Error('hero ' + n + ' ' + js(r));
}
await db.query('delete from public.hr_rate_counters');
const run = Object.keys(FUEL_RUNS).filter((id) => Number(FUEL_RUNS[id].recipe.req || 1) <= 1).sort()[0];
const input = FUEL_RUNS[run].recipe.input;
console.log('fuel run', run, 'input', input, 'rule', js((await db.query('select * from public.hr_hearth_fire_rule')).rows[0]));

async function burnFor(u, label, viaGrant) {
  if (viaGrant) {
    // THE GM'S OWN GRANT (allowlisted at the door): 1,000 units, the per-call clamp
    const g = await call(u, 'select public.hr_gm_grant_item(0, $1, 1000::bigint, $2, $3::uuid)', [input, 'part E hearthrise probe', key()]);
    console.log(label, 'grant', js(g).slice(0, 160));
  } else {
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1000) on conflict (user_id, slot, item_id) do update set qty = 1000', [u, input]);
  }
  const before = Number(await one('select fuel from public.hr_hearth_fire where id'));
  // THE EDGE'S TOWN JOB: set_activity as the engine runs it for the verified user (no PostgREST door on this path)
  const s = await SA.runSetActivity({ exec: engine, user: u, slot: 0, intentId: key(), activity: { kind: 'artisan', id: run } });
  console.log(label, 'start', s.status, js(s.body).slice(0, 140));
  await db.query(`update public.player_state set active_since = now() - interval '1 hour', accrued_to = now() - interval '1 hour' where user_id = $1 and slot = 0`, [u]);
  const stop = await SA.runSetActivity({ exec: engine, user: u, slot: 0, intentId: key(), activity: { kind: 'idle' } });
  console.log(label, 'collect+stop', stop.status, js(stop.body && { ok: stop.body.ok, error: stop.body.error, collected: stop.body.collected }).slice(0, 200));
  const rows = (await db.query(`select kind, intent, meta->>'skill' skill, meta->>'recipe' recipe from public.player_ledger where user_id = $1 and kind = 'craft' order by id desc limit 3`, [u])).rows;
  const added = Number(await one('select public.hr_hearth_fire_fold(now())'));
  const after = Number(await one('select fuel from public.hr_hearth_fire where id'));
  const day = Number(await one(`select coalesce(sum(fuel), 0) from public.hr_hearth_fire_day where user_id = $1`, [u]));
  console.log(label, 'ledger', js(rows), '| fold added', added, '| fire fuel', before, '->', after, '| this account\'s day share', day);
  return { added, day };
}
// the fold starts from a clean point before either burn (the cron's own cursor only moves forward)
await db.query(`update public.hr_hearth_fire set folded_to = now() - interval '2 hours', fuel = 0 where id`);
const gm = await burnFor(G, 'GM', true);
const pl = await burnFor(P, 'PLAYER', false);
const goal = Number(await one('select goal from public.hr_hearth_fire where id'));
const size = await one('select public.hr_hearth_fire_size((select fuel from public.hr_hearth_fire where id), (select goal from public.hr_hearth_fire where id), 0)');
console.log('goal', goal, 'size now', js(size));
console.log(gm.day > 0 ? `FINDING: a Game Master account's granted fuel reached the world fire (${gm.day} of the GM's day share; a player's control ${pl.day})`
  : `PASS: the GM's fuel did not reach the fire (GM ${gm.day}, player control ${pl.day})`);
await closeReplays();
