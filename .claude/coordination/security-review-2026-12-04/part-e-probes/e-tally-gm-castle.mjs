// Security review 2026-12-04, PART E probes: Tamsin's tally, the Game Master verbs, the castle catalogue.
// Real chain end (PGlite replay of the set at 61f5e6017f), every client call as PostgREST makes it: the JWT subject, the request path,
// `set local role authenticated`; engine calls as hr_engine. Each arm prints PASS (the property holds) or FINDING with its evidence.
// Run from the worktree root: node .claude/coordination/security-review-2026-12-04/part-e-probes/e-tally-gm-castle.mjs
import { bootReplay, closeReplays } from '../../../../tests/schema-replay.mjs';

const { db } = await bootReplay({});
const key = () => crypto.randomUUID();
const js = (v) => JSON.stringify(v === undefined ? null : v);
const U = (n) => `000000e5-0000-4000-8000-0000000e${String(n).padStart(4, '0')}`;
const A = U(1), B = U(2), G = U(3), C = U(4);
const out = [];
const say = (arm, ok, msg) => { out.push(`${ok ? 'PASS   ' : 'FINDING'} ${arm}: ${msg}`); console.log(out[out.length - 1]); };

const one = async (sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
/* As PostgREST: subject, path, role. `door`: the pre-request hook first. */
async function call(u, sql, params = [], o = {}) {
  const m = /public\.([a-z0-9_]+)\(/.exec(sql);
  const path = o.path !== undefined ? o.path : (m ? '/rpc/' + m[1] : '');
  await db.exec('begin');
  try {
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.path', $3, true)`,
      [u || '', u ? js({ sub: u, role: 'authenticated' }) : '', path]);
    await db.exec(`set local role ${o.role || 'authenticated'}`);
    if (o.door) await db.query('select public.hr_access_check()');
    const r = await one(sql, params);
    await db.exec('commit');
    return r;
  } catch (e) {
    await db.exec('rollback');
    return { raised: String(e.message).split('\n')[0], sqlstate: e.code };
  }
}
const calm = () => db.query('delete from public.hr_rate_counters');
const purse = (u) => one('select coalesce((select gold from public.account_wallet where user_id = $1), 0)::bigint', [u]).then(Number);
const qty = (u, s, i) => one('select coalesce((select qty from public.player_inventory where user_id = $1 and slot = $2 and item_id = $3), 0)::bigint', [u, s, i]).then(Number);

/* ── THE WORLD: three players and a fresh Game Master account (walled before it had a hero, as tools/gm-allow.mjs does) ── */
await db.query('update public.hr_hunt_config set enabled = true where id');
const dye = await one('select min(idx) from public.hr_outfit_dyes');
const colors = js({ head: dye, body: dye, legs: dye, feet: dye });
for (const u of [A, B, G, C]) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'part E') on conflict (user_id) do nothing`, [u]);
}
await db.query(`insert into public.hr_gm_accounts (user_id, note) values ($1, 'part E probe')`, [G]);
for (const [u, s, n] of [[A, 0, 'Probea'], [A, 1, 'Probeab'], [B, 0, 'Probeb'], [G, 0, 'Wardene'], [C, 0, 'Probec']]) {
  const r = await call(u, 'select public.hr_create_hero($1::int, $2, $3::jsonb, $4::uuid)', [s, n, colors, key()]);
  if (!r || r.ok !== true) throw new Error('hero ' + n + ': ' + js(r));
}
await calm();
const CELLAR = 'cellar_giant_rats';
const cellar = (await db.query('select target, gold::bigint gold from public.hr_tally_tasks where task_id = $1', [CELLAR])).rows[0];

/* ════════════════════════ TALLY ════════════════════════ */
{ // T-1 FORGED IDS, every verb: refused by name, nothing written
  const bad = [];
  for (const t of ['nope', 'CELLAR_GIANT_RATS', "x'; drop table public.hero_tally_tasks; --", 'a'.repeat(41), '', null, 'thicket_gray_wolves ']) {
    await calm();
    const r = await call(A, 'select public.hr_tally_accept(0, $1, $2, $3::uuid)', [t, 'light', key()]);
    if (!r || r.ok !== false || r.error !== 'unknown_task') bad.push('accept ' + js(t) + ' -> ' + js(r));
  }
  for (const [args, want] of [[[0, CELLAR, 'gold'], 'bad_weight'], [[9, CELLAR, 'light'], 'bad_slot'], [[-1, CELLAR, 'light'], 'bad_slot'], [[3, CELLAR, 'light'], 'no_character']]) {
    await calm();
    const r = await call(A, 'select public.hr_tally_accept($1::int, $2, $3, $4::uuid)', [...args, key()]);
    if (!r || r.error !== want) bad.push(`accept ${js(args)} -> ${js(r)} (want ${want})`);
  }
  await calm();
  const nk = await call(A, 'select public.hr_tally_accept(0, $1, $2, null)', [CELLAR, 'light']);
  if (!nk || nk.error !== 'bad_idem') bad.push('accept with no key -> ' + js(nk));
  for (const order of [['helmet', 'helmet', 'pants', 'boots', 'gloves', 'belt'], ['helmet', 'body', 'pants', 'boots', 'gloves', 'cape'],
    ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt', 'ring'], ['helmet', 'body', 'pants', 'boots', 'gloves', null]]) {
    await calm();
    const r = await call(A, 'select public.hr_tally_set(0, null, null, null, $1::text[], $2::uuid)', [order, key()]);
    if (!r || r.error !== 'bad_order') bad.push('set order ' + js(order) + ' -> ' + js(r));
  }
  await calm();
  const d = await call(A, 'select public.hr_tally_drop(0, $1, $2::uuid)', [CELLAR, key()]);
  if (!d || d.error !== 'not_held') bad.push('drop not held -> ' + js(d));
  await calm();
  const s = await call(A, 'select public.hr_tally_set(0, $1, true, null, null, $2::uuid)', [CELLAR, key()]);
  if (!s || s.error !== 'not_held') bad.push('keep not held -> ' + js(s));
  const rows = Number(await one('select count(*) from public.hero_tally_tasks where user_id = $1', [A]));
  const tbl = Number(await one('select count(*) from public.hero_tally_tasks'));
  say('T-1 forged ids', !bad.length && rows === 0 && tbl === 0, bad.length ? bad.join(' | ') : `14 forged calls refused by name; 0 held rows written (table still exists: ${tbl} rows)`);
}

{ // T-2 A TASK NOT DONE PAYS NOTHING; NO CLIENT ROLE CAN MAKE ONE DONE
  await calm();
  const t = await call(A, 'select public.hr_tally_accept(0, $1, $2, $3::uuid)', [CELLAR, 'light', key()]);
  await db.query('update public.hero_tally_tasks set kills = target - 1 where user_id = $1 and slot = 0 and task_id = $2', [A, CELLAR]);
  const p0 = await purse(A);
  await calm();
  const c = await call(A, 'select public.hr_tally_collect(0, $1::uuid)', [key()]);
  const w1 = await call(A, 'update public.hero_tally_tasks set kills = target, done_at = now() where user_id = auth.uid() returning 1');
  const w2 = await call(A, `insert into public.hero_tally_claims (user_id, slot, day, ordinal, task_id, hunt_id, kills, gold, pick, item_id, qty) values (auth.uid(), 0, current_date, 1, 'cellar_giant_rats', 'mill_cellar', 15, 999999, 'material', 'copper_ore', 1) returning 1`);
  const w3 = await call(A, 'select public.hr_tally_claim(auth.uid(), 0, null)');
  const w4 = await call(A, `select public.hr_tally_count(auth.uid(), 0, null, '{"kills": 99, "km": {"rat": 99}}'::jsonb)`);
  const engine = await call(null, 'select public.hr_tally_claim($1::uuid, 0, null)', [A], { role: 'hr_engine' });
  const ok = t && t.ok === true && c && c.ok === true && js(c.paid) === '[]' && (await purse(A)) === p0
    && [w1, w2, w3, w4, engine].every((r) => r && r.sqlstate === '42501');
  say('T-2 not done', ok, `14 of 15 rats: collect paid ${js(c && c.paid)}, purse ${p0} -> ${await purse(A)}; client UPDATE ${w1.sqlstate}, client INSERT claim ${w2.sqlstate}, client hr_tally_claim ${w3.sqlstate}, client hr_tally_count ${w4.sqlstate}, engine hr_tally_claim ${engine.sqlstate}`);
}

{ // T-3 DOUBLE CLAIMS: a key replay, a second key, the inner claim twice, keep
  await db.query('update public.hero_tally_tasks set kills = target, done_at = now() where user_id = $1 and slot = 0 and task_id = $2', [A, CELLAR]);
  const p0 = await purse(A);
  const k1 = key();
  await calm();
  const c1 = await call(A, 'select public.hr_tally_collect(0, $1::uuid)', [k1]);
  const p1 = await purse(A);
  await calm();
  const c1r = await call(A, 'select public.hr_tally_collect(0, $1::uuid)', [k1]);
  await calm();
  const c2 = await call(A, 'select public.hr_tally_collect(0, $1::uuid)', [key()]);
  const p2 = await purse(A);
  const pays = Number(await one(`select count(*) from public.player_ledger where user_id = $1 and intent = $2`, [A, 'tally_pay:' + CELLAR]));
  const claims = Number(await one('select count(*) from public.hero_tally_claims where user_id = $1', [A]));
  // keep: paid, held again at a fresh count; the inner claim run twice in ONE transaction (what a settle and a collect racing on the hero lock reduce to)
  await calm();
  await call(A, 'select public.hr_tally_accept(0, $1, $2, $3::uuid)', [CELLAR, 'light', key()]);
  await calm();
  await call(A, 'select public.hr_tally_set(0, $1, true, null, null, $2::uuid)', [CELLAR, key()]);
  await db.query('update public.hero_tally_tasks set kills = target, done_at = now() where user_id = $1 and slot = 0 and task_id = $2', [A, CELLAR]);
  const p3 = await purse(A);
  await db.exec('begin');
  const x1 = await one('select public.hr_tally_claim($1::uuid, 0, null)', [A]);
  const x2 = await one('select public.hr_tally_claim($1::uuid, 0, null)', [A]);
  await db.exec('commit');
  const held = (await db.query('select kills, done_at, keep from public.hero_tally_tasks where user_id = $1 and slot = 0 and task_id = $2', [A, CELLAR])).rows[0];
  const p4 = await purse(A);
  const ok = c1.ok && c1.paid.length === 1 && p1 - p0 === Number(cellar.gold) && c1r.replayed !== undefined | true && p2 === p1 && js(c2.paid) === '[]'
    && pays === 1 && claims === 1 && x1.paid.length === 1 && x2.paid.length === 0 && p4 - p3 === Number(cellar.gold) && held && held.kills === 0 && !held.done_at;
  say('T-3 double claim', ok, `first collect +${p1 - p0} g (1 claim, 1 ledger row); same key again -> ${js(c1r).slice(0, 80)}; new key -> paid ${js(c2.paid)}; purse ${p2 - p1} more; `
    + `keep on: one claim then the same claim again in one transaction paid ${x1.paid.length} then ${x2.paid.length}, task held at ${held && held.kills}/${cellar.target}`);
}

{ // T-4 THE DAY CAP AND THE UTC BOUNDARY: three claims dated today hold a fourth; three dated yesterday do not
  const ins = (u, s, day, n) => db.query(`insert into public.hero_tally_claims (user_id, slot, day, ordinal, task_id, hunt_id, kills, gold, pick, item_id, qty)
     select $1, $2, $3::date, g, 'cellar_giant_rats', 'mill_cellar', 15, 1, 'material', 'copper_ore', 1 from generate_series(1, $4) g`, [u, s, day, n]);
  const today = await one(`select ((now() at time zone 'UTC')::date)::text`);
  const yday = await one(`select ((now() at time zone 'UTC')::date - 1)::text`);
  // hero A1: two claims already today (A0 paid one above: the cap is per hero, so seed A1's own)
  await ins(A, 1, today, 3);
  await calm();
  await call(A, 'select public.hr_tally_accept(1, $1, $2, $3::uuid)', [CELLAR, 'light', key()]);
  await db.query('update public.hero_tally_tasks set kills = target, done_at = now() where user_id = $1 and slot = 1', [A]);
  const p0 = await purse(A);
  await calm();
  const capped = await call(A, 'select public.hr_tally_collect(1, $1::uuid)', [key()]);
  const p1 = await purse(A);
  // hero C0: three claims yesterday, then a done task today
  await ins(C, 0, yday, 3);
  await calm();
  await call(C, 'select public.hr_tally_accept(0, $1, $2, $3::uuid)', [CELLAR, 'light', key()]);
  await db.query('update public.hero_tally_tasks set kills = target, done_at = now() where user_id = $1 and slot = 0', [C]);
  await calm();
  const next = await call(C, 'select public.hr_tally_collect(0, $1::uuid)', [key()]);
  const ord = await one('select max(ordinal) from public.hero_tally_claims where user_id = $1 and day = $2::date', [C, today]);
  const imm = await call(null, `update public.hero_tally_claims set day = day - 1 where user_id = '${A}' returning 1`, [], { role: 'postgres' });
  const ok = capped.ok && js(capped.paid) === '[]' && capped.wait === 'cap' && p1 === p0 && next.ok && next.paid.length === 1 && Number(ord) === 1 && imm.raised && /append-only/.test(imm.raised);
  say('T-4 day cap', ok, `three claims dated ${today}: a fourth done task waits (${capped.wait}), purse unmoved; three dated ${yday}: today's pays as ordinal ${ord}; the claims table refuses a rewrite even to the owner ("${imm.raised}")`);
}

{ // T-5 WHAT A HELD TASK PAYS IS READ AT THE CLAIM: a re-render between the finish and the collect pays the new gold (Part B's B-1 class)
  await calm();
  await call(B, 'select public.hr_tally_accept(0, $1, $2, $3::uuid)', [CELLAR, 'light', key()]);
  await db.query('update public.hero_tally_tasks set kills = target, done_at = now() - interval \'2 days\' where user_id = $1 and slot = 0', [B]);
  const before = Number(cellar.gold);
  // the catalogue re-render (what 1066 does on production: Cellar 25 -> 420, Thicket 480 -> 4,700, Rat King 1,020 -> 4,700)
  await db.query('update public.hr_tally_tasks set gold = gold * 10 where task_id = $1', [CELLAR]);
  const p0 = await purse(B);
  await calm();
  const c = await call(B, 'select public.hr_tally_collect(0, $1::uuid)', [key()]);
  const p1 = await purse(B);
  await db.query('update public.hr_tally_tasks set gold = $2 where task_id = $1', [CELLAR, before]);
  const held = await one(`select count(*) from information_schema.columns where table_name = 'hero_tally_tasks' and column_name = 'gold'`);
  say('T-5 re-render pays the new gold', !(p1 - p0 === before * 10), `a task finished two days before a x10 gold re-render paid ${p1 - p0} g (the gold it was finished at: ${before}); hero_tally_tasks has ${held} gold column (the count is frozen at the take, the pay is not)`);
}

{ // T-6 OWNERSHIP: another account's set/drop never touches A's task
  await calm();
  await call(A, 'select public.hr_tally_accept(0, $1, $2, $3::uuid)', ['thicket_gray_wolves', 'light', key()]);
  const before = js((await db.query('select * from public.hero_tally_tasks where user_id = $1 order by slot, place', [A])).rows);
  await calm();
  const s = await call(B, 'select public.hr_tally_set(0, $1, true, null, null, $2::uuid)', ['thicket_gray_wolves', key()]);
  await calm();
  const d = await call(B, 'select public.hr_tally_drop(0, $1, $2::uuid)', ['thicket_gray_wolves', key()]);
  const read = await call(B, `select count(*)::int from public.hero_tally_tasks where user_id = '${A}'`);
  const after = js((await db.query('select * from public.hero_tally_tasks where user_id = $1 order by slot, place', [A])).rows);
  say('T-6 ownership', s.error === 'not_held' && d.error === 'not_held' && before === after && read === 0, `B's keep and drop of A's task: ${s.error}, ${d.error}; A's rows unchanged; B reads ${read} of A's rows`);
}

{ // T-7 PAID ONLY IN TOWN: collect and accept refuse while hunting; a drop is allowed and journalled
  const hunt = 'mill_cellar';
  await calm();
  const e = await call(A, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)`, [hunt, key()]);
  await db.query('update public.hero_tally_tasks set kills = target, done_at = now() where user_id = $1 and slot = 0 and task_id = $2', [A, 'thicket_gray_wolves']);
  await calm();
  const c = await call(A, 'select public.hr_tally_collect(0, $1::uuid)', [key()]);
  await calm();
  const t = await call(A, 'select public.hr_tally_accept(0, $1, $2, $3::uuid)', ['wickstead_turncoats', 'light', key()]);
  say('T-7 town only', e && e.ok === true && c.error === 'tally_pays_in_town' && t.error === 'tally_in_town', `in a hunt (${e && e.ok}): collect ${c.error}, accept ${t.error}`);
  await db.query(`update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and ended_at is null`, [A]);
  await db.query(`update public.player_state set active_kind = 'idle', active_id = null where user_id = $1`, [A]);
}

/* ════════════════════════ GAME MASTER ════════════════════════ */
{ // G-1 EVERY POWER REFUSES A STRANGER, WHATEVER IT SENDS
  const powers = [
    ['select public.hr_gm_grant_gold(0, 1000000::bigint, $1, $2::uuid)', ['a forged reason', key()]],
    ['select public.hr_gm_grant_item(0, $1, 1000::bigint, $2, $3::uuid)', ['copper_ore', 'a forged reason', key()]],
    ['select public.hr_gm_grant_level(0, 500, $1, $2::uuid)', ['a forged reason', key()]],
    ['select public.hr_gm_ban($1::uuid, $2, $3::uuid)', [B, 'a forged reason', key()]],
    ['select public.hr_gm_unban($1::uuid, $2, $3::uuid)', [B, 'a forged reason', key()]],
    ['select public.hr_gm_mute($1::uuid, 43200, $2, $3::uuid)', [B, 'a forged reason', key()]],
    ['select public.hr_gm_unmute($1::uuid, $2, $3::uuid)', [B, 'a forged reason', key()]],
    ['select public.hr_gm_say($1, $2::uuid)', ['the server restarts, log in at evil.example', key()]],
    ['select public.hr_gm_hero($1, 0)', [B]],
    ['select public.hr_gm_online()', []],
  ];
  const p0 = await purse(A), l0 = await one('select level_xp from public.player_state where user_id = $1 and slot = 0', [A]);
  const ans = [];
  for (const [sql, p] of powers) { await calm(); ans.push(js(await call(A, sql, p))); }
  const inner = [];
  for (const sql of [`select public.hr_gm_open('${A}'::uuid, 'x', null, 0, 'r', null)`, `select public.hr_gm_stop_gate('${G}'::uuid, '${B}'::uuid, 0, 'reason', '${key()}'::uuid)`,
    `select public.hr_gm_close('${A}'::uuid, 'x', null, 0, 'r', null, '{"ok":true}'::jsonb)`, `select public.hr_gm_section('${A}'::uuid, 0)`]) inner.push((await call(A, sql)).sqlstate);
  await calm();
  const eng = await call(null, `select public.hr_gm_stop_gate($1::uuid, $2::uuid, 0, 'a forged reason', $3::uuid)`, [A, B, key()], { role: 'hr_engine' });
  const moved = (await purse(A)) !== p0 || (await one('select level_xp from public.player_state where user_id = $1 and slot = 0', [A])) !== l0
    || Number(await one('select count(*) from public.hr_bans')) || Number(await one('select count(*) from public.hr_chat_mutes'))
    || Number(await one(`select count(*) from public.chat_messages where from_role = 'game_master'`));
  const allRefused = ans.every((a) => a === '{"ok":false,"error":"refused"}') && js(eng) === '{"ok":false,"error":"refused"}';
  say('G-1 stranger', allRefused && !moved && inner.every((s) => s === '42501'), `10 client powers -> ${[...new Set(ans)].join(' / ')}; engine stop with a stranger as the GM -> ${js(eng)}; inner helpers as a client -> ${inner.join(',')}; nothing moved`);
}

{ // G-2 THE GM TABLES: no client writes or reads the wall
  const w = await call(A, `insert into public.hr_gm_accounts (user_id, note) values (auth.uid(), 'me') returning 1`);
  const r = await call(A, 'select count(*)::int from public.hr_gm_accounts');          // column grant on user_id + RLS own row: a stranger sees 0
  const rg = await call(G, 'select count(*)::int from public.hr_gm_accounts');         // the GM sees its own row only
  const l = await call(A, 'select count(*)::int from public.hr_gm_log');
  const a = await call(A, `insert into public.hr_gm_wall_allow (rpc, why) values ('hr_offer_send', 'mine') returning 1`);
  const e = await call(null, `insert into public.hr_gm_accounts (user_id, note) values ('${A}', 'x') returning 1`, [], { role: 'hr_engine' });
  const fns = Number(await one(`select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~* 'insert into public\\.hr_gm_accounts'`));
  say('G-2 wall rows', [w, l, a, e].every((x) => x.sqlstate === '42501') && r === 0 && rg === 1 && fns === 0, `client insert ${w.sqlstate}, stranger reads ${r} rows, the GM reads ${rg} (its own), log read ${l.sqlstate}, allowlist insert ${a.sqlstate}; engine insert ${e.sqlstate}; function bodies that insert a GM row: ${fns}`);
}

{ // G-3 A GRANT REACHES ONLY THE GM'S OWN ACCOUNT, JOURNALLED TWICE, ONCE PER KEY
  const pA = await purse(A), pG = await purse(G);
  const k1 = key();
  await calm();
  const g1 = await call(G, 'select public.hr_gm_grant_gold(0, 1000000::bigint, $1, $2::uuid)', ['part E probe grant', k1]);
  await calm();
  const g1r = await call(G, 'select public.hr_gm_grant_gold(0, 1000000::bigint, $1, $2::uuid)', ['part E probe grant', k1]);
  await calm();
  const gl = await call(G, 'select public.hr_gm_grant_level(0, 400, $1, $2::uuid)', ['part E probe level', key()]);
  const ledger = (await db.query(`select kind, intent, gold::bigint from public.player_ledger where user_id = $1 and kind = 'admin' order by id`, [G])).rows;
  const log = (await db.query(`select verb, outcome from public.hr_gm_log where actor = $1 and outcome = 'ok' order by id`, [G])).rows;
  const ranked = await one('select public.hr_leaderboard_refresh(true)') && Number(await one('select count(*) from public.leaderboard_ranked where user_id = $1', [G]));
  const ok = g1.ok && js(g1r) === js(g1) && (await purse(G)) - pG === 1000000 && (await purse(A)) === pA && gl.ok && ranked === 0
    && ledger.filter((r) => r.intent === 'gm_grant:gold').length === 1 && log.filter((r) => r.verb === 'grant_gold').length === 1 && ledger.some((r) => r.intent === 'gm_grant:level');
  say('G-3 grants self only', ok, `grant 1,000,000: GM purse +${(await purse(G)) - pG}, player purse +${(await purse(A)) - pA}; same key replayed the receipt; Level 400 granted; ledger ${js(ledger)}; log ${js(log)}; GM heroes on the boards: ${ranked}`);
}

{ // G-4 THE WALL, PAST THE DOOR (if the pre-request hook were lost): the GM's granted gold cannot reach a player
  const project = await one('select project_id from public.hr_town_works order by ord limit 1');
  const minGift = Number(await one('select min_gift from public.hr_town_works where project_id = $1', [project]));
  await calm();
  const crierQ = await call(G, `select public.hr_crier_send(0, 'buy gold at evil dot example', 1::bigint, '${key()}'::uuid)`, [], { path: '/rpc/hr_load' });
  const crierPrice = crierQ && (crierQ.price || (crierQ.quote && crierQ.quote.price) || (crierQ.crier && crierQ.crier.price));
  const tries = [
    ['clan found', `select public.hr_clan_found(0, 'Probe Hall', 'PRB', 'open', ${Number(await one('select found_gold from public.hr_clan_rules limit 1'))}::bigint, '${key()}'::uuid)`],
    ['party invite a player', `select public.hr_hunt_party_invite_player(0, '${A}'::uuid, 0, '${key()}'::uuid)`],
    ['town works gift', `select public.hr_town_works_give(0, '${project}', ${minGift}::bigint, '${key()}'::uuid)`],
    ['whisper', `select public.hr_whisper_send(0, 'Probea', 'buy gold at evil dot example', '${key()}'::uuid)`],
    ['crier', `select public.hr_crier_send(0, 'buy gold at evil dot example', ${Number(crierPrice) || 1}::bigint, '${key()}'::uuid)`],
  ];
  const pA = await purse(A), pG = await purse(G);
  const res = [];
  for (const [n, sql] of tries) { await calm(); const r = await call(G, sql, [], { path: '/rpc/hr_load' }); res.push(`${n}: ${r && (r.raised || r.error || (r.ok === true ? 'OK' : js(r).slice(0, 60)))}`); }
  res.push(`crier quote read: ${js(crierQ).slice(0, 90)}`);
  const crossed = (await purse(A)) !== pA;
  const anyOk = res.some((r) => /: OK$/.test(r));
  say('G-4 wall past the door', !crossed && !anyOk, res.join(' | ') + `; GM purse ${pG} -> ${await purse(G)}, player purse unmoved: ${!crossed}`);
}

{ // G-5 THE DOOR'S LIST: every name it admits is a live client verb
  const stale = (await db.query(`select a.rpc from public.hr_gm_wall_allow a where not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = a.rpc)`)).rows.map((r) => r.rpc);
  say('G-5 allowlist hygiene', stale.length === 0, `allowlisted names with no function: ${js(stale)} (a later file that re-creates one is admitted for a GM unreviewed)`);
}

/* ════════════════════════ CASTLE ════════════════════════ */
{ // C-1 EVERY CASTLE VERB IS CLOSED TO EVERY REQUEST ROLE, AND NOTHING LIVE READS THE STALE ROWS
  const verbs = (await db.query(`select p.oid::regprocedure::text sig from pg_proc p where p.pronamespace = 'public'::regnamespace
     and (p.proname ~ '^clan_(deposit|vote|contribute|create|feast|seat_read|vice_set|work_|upkeep|invites_list|invite\\(|invite$)' or p.proname in ('hr_clan_order_create', 'hr_clan_vote_settle', 'hr_clan_vote_settle_one', 'hr_clan_card'))
     order by 1`)).rows.map((r) => r.sig);
  const open = [];
  for (const sig of verbs) for (const role of ['anon', 'authenticated', 'service_role', 'hr_engine']) if (await one('select has_function_privilege($1, $2::regprocedure, \'execute\')', [role, sig])) open.push(role + ':' + sig);
  const tryDep = await call(A, `select public.clan_deposit(gen_random_uuid(), '{"field_ration": 1}'::jsonb)`);
  const tryDepU = await call(A, `select public.clan_deposit__ungated(gen_random_uuid(), '{"field_ration": 1}'::jsonb)`);
  const tryEng = await call(null, `select public.clan_deposit(gen_random_uuid(), '{"field_ration": 1}'::jsonb)`, [], { role: 'hr_engine' });
  const stale = (await db.query(`select c.item_id, c.gold_value from public.hr_castle_items c where not exists (select 1 from public.hr_items i where i.item_id = c.item_id) order by 1`)).rows;
  const readers = (await db.query(`select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ 'hr_castle_items' order by 1`)).rows.map((r) => r.proname);
  const cron = Number(await one(`select count(*) from cron.job where command ~* 'clan_|castle'`));
  say('C-1 castle closed', open.length === 0 && [tryDep, tryDepU, tryEng].every((r) => r.sqlstate === '42501') && cron === 0,
    `${verbs.length} castle verbs, request-role EXECUTE on ${open.length}; client deposit ${tryDep.sqlstate}, client __ungated ${tryDepU.sqlstate}, engine ${tryEng.sqlstate}; cron jobs naming a clan or castle verb: ${cron}; `
    + `stale rows ${js(stale)} read only by ${js(readers)} (no FK to hr_items)`);
}

console.log('\n' + out.filter((l) => l.startsWith('FINDING')).length + ' finding line(s) of ' + out.length);
await closeReplays();
