#!/usr/bin/env node
// .claude/coordination/security-review-2026-12-12-v0310-probes/v10-probes.mjs
// SECURITY REVIEW 2026-12-12, v0.3.10 (origin/set/v0.3.10 61663a6cc3): the reviewer's probes. Pure probes run the shipped core and data; DB probes
// run on the replayed chain (PGlite, tests/schema-replay.mjs): `pre` is production today (the chain through 1218), `post` the whole chain.
//
//   node .claude/coordination/security-review-2026-12-12-v0310-probes/v10-probes.mjs [--only=V10-n] [--old=<a v0.3.9 tree>]
//
// --old: src/ and supabase/functions/ of origin/release/v0.3.9 (git archive), for V10-4's old-edge arm; without it that arm is skipped.
// Verdicts: HELD, FOUND, INFO. Exit 1 on FOUND or THREW.
//   V10-1 the ceilings: every ground x step x Level 1-400, the engine's coin ratio a kill <= coin_pm_max, and its Level XP a kill (alone, and a party
//         share with the party pay) <= hr_danger_level_xp_max; coin_pm_max is no more than the engine's own most (+1)
//   V10-2 the edge-first window, priced: the new engine's most a kill at Levels 1-400 (Level XP read on the new curve at any XP, coin on the new
//         Wickstead rows) under the OLD value bound x headroom; the per-kill item table identical before and after
//   V10-3 a death on two curves: the engine's price (new curve) against the server's bound (old curve) and the other way about, over XP from 0
//         to Level 300: where either order refuses death_xp_over, at which Levels
//   V10-4 the window, played: the real edge on Wickstead and the Glade, fours at Level 10, at 16 in the curve's gap and at 19 in the two-Level gap:
//         new edge on `pre`, new edge on `post`, old edge on `post`: no refusal, what each paid
//   V10-5 the curve on stored heroes: a hero in each gap keeps its XP, purse, ledger and talents byte-identical through 1219-1227 (applied over
//         it, twice); its Level only rises; its talent points are the rule's at the new Level; the level board's order is unchanged
//   V10-6 prices: Blessing, Talent reset (every paid count), wage identical before and after at Levels 1-400: 1225 moves no price
//   V10-7 authority: the dropped columns and the sized pick gone, no body or view names them; every new or restated object closed to every
//         client role; writes as a client refused; hygiene strict quiet; baseline unchanged
//   V10-8 a forged client: no client-callable body reaches hr_road_pick / hr_keep_going_ground with a caller's number; the road is the server's
//   V10-9 ADDENDUM (1228, the hall's works open with the House deed), pressed as clients, the chain through 1227 first, then 1228 applied twice over
//         it: the deed missing, another account's deed, forged prices and works, a replay, a second key for the same work, the day's cap, a short
//         purse, anon, direct writes; the key refused before the apply buys once after it; the purse equals the ledger; who reads hr_hall_missing
//   V10-10 ADDENDUM (loot choices): the window between the edge and the Trait catalogue, played through the tick door: the new edge ahead of the
//         rows, the new edge on them, the old edge (--old) on them (the order this review sets: rows, then the edge at once)
//   V10-11 the land's bounds on every open ground: the pieces the engine can make and the pieces the catalogue takes, compared both ways; then a
//         forged land on the Mill Cellar, one lie at a time (hr_trait_pieces_land, rolled back), and the doors a client has to it
//   V10-12 pieces that exist already, through the staged files: the row, its bid and its pity stand; what its carry asks; the money a piece can
//         make (every base it can ride to, in one carry or two, at the chain's dials), and whether any body hands a piece to another account
import { readFileSync } from 'node:fs';
import { bootReplay, closeReplays } from '../../../tests/schema-replay.mjs';

const arg = (k) => (process.argv.find((x) => x.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const ONLY = arg('only'), OLD = arg('old');
const LAST_APPLIED = '1218-pay-bands-coin-ground-pay.generated.sql';
const FILES = ['1219-one-hunt-road-pick.sql', '1220-wickstead-from-ten-hunts-catalogue.generated.sql', '1221-keep-going-one-hunt-catalogue.generated.sql',
  '1222-wickstead-from-ten-hunt-sessions-catalogue.generated.sql', '1223-wickstead-from-ten-items-catalogue.generated.sql',
  '1224-level-curve-four-from-ten.generated.sql', '1225-level-costs-four-from-ten.generated.sql',
  '1226-wickstead-from-ten-danger-catalogue.generated.sql', '1227-wickstead-from-ten-ground-pay.generated.sql'];
const U = (n) => '000000ca-0000-4000-a000-' + n.toString(16).padStart(12, '0');
const results = [];
const say = (id, verdict, line) => { results.push(verdict); console.log(`${id.padEnd(6)} ${verdict.padEnd(6)} ${line}`); };
const rowsOf = async (db, sql, p) => (await db.query(sql, p)).rows;
const one = async (db, sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
const memo = (f) => { let v; return () => (v ||= f()); };
const pre = memo(async () => (await bootReplay({ upTo: LAST_APPLIED })).db);
const post = memo(async () => (await bootReplay({})).db);
const mod = (p) => import('../../../' + p);

const PROBES = {
  async 'V10-1'() {
    const { DANGER_GROUNDS, DANGER } = await mod('src/data/danger.js');
    const { HUNT_GROUNDS } = await mod('src/data/hunt-grounds.js');
    const C = await mod('src/core/hunt/danger.js');
    const db = await post();
    const ceil = Object.fromEntries((await rowsOf(db, 'select hunt_id, coin_pm_max c from public.hr_danger_grounds')).map((r) => [r.hunt_id, Number(r.c)]));
    const xpMax = Object.fromEntries((await rowsOf(db, 'select l, public.hr_danger_level_xp_max(l) x from generate_series(1, 400) l')).map((r) => [r.l, Number(r.x)]));
    const levels = [...Array(130).keys()].map((i) => i + 1).concat([150, 175, 200, 300, 400]);
    let bad = 0, cells = 0; const tight = [];
    for (const id of Object.keys(ceil)) {
      const g = HUNT_GROUNDS[id]; let most = 0;
      for (let s = 0; s <= DANGER.stepMax; s += (s < 900 ? 1 : 100)) {
        const dial = C.dangerDial(g, s).coinPm;
        for (const L of levels) {
          cells++;
          const coin = dial * C.coinLevelRatio(g, s, L); if (coin > most) most = coin;
          const x = C.levelShareXp(L, s, g);
          if (Math.ceil(coin - 1e-6) > ceil[id]) bad++;
          for (const n of [1, 2, 3, 4]) if (Math.floor((x / n) * C.partyPayOf(n) + 1e-9) > xpMax[L]) bad++;
        }
      }
      tight.push(`${id} ${Math.ceil(most - 1e-6)}/${ceil[id]}`);
      if (ceil[id] - most > 2 && id === 'wickstead') bad++;
    }
    say('V10-1', bad ? 'FOUND' : 'HELD', `${cells} cells, ${bad} over; the most a kill / ceiling: ${tight.join(', ')}`);
  },

  async 'V10-2'() {
    const a = await pre(), b = await post();
    const h = Number(await one(a, `select public.hr_hunt_limit('value_headroom')`));
    const nu = Object.fromEntries((await rowsOf(b, 'select l, public.hr_danger_level_xp_max(l) x from generate_series(1, 402) l')).map((r) => [r.l, Number(r.x)]));
    const od = Object.fromEntries((await rowsOf(a, 'select l, public.hr_danger_level_xp_max(l) x from generate_series(1, 402) l')).map((r) => [r.l, Number(r.x)]));
    const starts = (await rowsOf(b, 'select l, public.hr_char_xp_for_level(l)::text x from generate_series(1, 400) l'));
    /* the engine reads `l` on the new curve at that Level's first XP; the old server reads what it reads there */
    let bad = 0, worst = 0, at = 0, most = 0;
    for (const { l, x } of starts) {
      const old = Number(await one(a, 'select public.hr_char_level($1::bigint)', [x]));
      const bound = h * Math.max(od[old], od[Math.max(1, old - 1)], od[Math.max(1, old - 2)]);
      most = Math.max(most, l - old);
      const r = nu[l] / bound; if (r > worst) { worst = r; at = l; }
      if (r > 1) bad++;
    }
    const gold = async (db) => (await rowsOf(db, `select b.monster_id m, b.gold_max::int g, b.xp_max::int x, b.drops::text d from public.hr_hunt_kill_bounds b where b.monster_id in
      (select monster_id from public.hr_hunt_ground_spawns where hunt_id = 'wickstead') order by 1`));
    const ga = await gold(a), gb = await gold(b);
    const coin = async (db) => Number(await one(db, `select coin_pm_max from public.hr_danger_grounds where hunt_id = 'wickstead'`));
    const oldBound = Math.max(...ga.map((r) => r.g)) * (await coin(a)) / 1000 * h, newMost = Math.max(...gb.map((r) => r.g)) * (await coin(b)) / 1000;
    const items = JSON.stringify(ga.map((r) => [r.m, r.d])) === JSON.stringify(gb.map((r) => [r.m, r.d]));
    const all = async (db) => one(db, `select md5(string_agg(b.monster_id || b.drops::text, '|' order by b.monster_id)) from public.hr_hunt_kill_bounds b`);
    const same = (await all(a)) === (await all(b));
    say('V10-2', bad || newMost > oldBound || !items || !same ? 'FOUND' : 'HELD',
      `Level XP a kill on the new curve at most ${(worst * 100).toFixed(1)}% of the old bound x${h} (Level ${at}; the curves read at most ${most} Levels apart); Wickstead coin a kill at most ${newMost.toFixed(0)} under ${oldBound.toFixed(0)}; item tables of every monster identical ${same}`);
  },

  async 'V10-3'() {
    const a = await pre(), b = await post();
    const AR = await mod('src/core/action-rules.js');
    const starts = (await rowsOf(b, 'select l, public.hr_char_xp_for_level(l)::text n from generate_series(1, 300) l')).map((r) => Number(r.n));
    const olds = (await rowsOf(a, 'select l, public.hr_char_xp_for_level(l)::text n from generate_series(1, 300) l')).map((r) => Number(r.n));
    const xs = [...new Set([...starts, ...olds].flatMap((x) => [x - 1, x, x + 1, x + 777, Math.floor(x * 1.004)]).concat(starts.map((x, i) => Math.floor((x + (starts[i + 1] || x)) / 2))))].filter((x) => x >= 0).sort((p, q) => p - q);
    const bound = async (db) => (await rowsOf(db, `select x::text x, public.hr_death_xp_mode_max('level', x, 1000)::text m, public.hr_char_level(x) l from unnest($1::bigint[]) with ordinality u(x, o) order by o`, [xs]));
    const A = await bound(a), B = await bound(b);
    const refA = [], refB = [], own = [];
    let overMost = 0;
    xs.forEach((x, i) => {
      const eng = AR.levelDeathLoss(x);                             // the new edge
      if (eng > Number(A[i].m)) { refA.push(B[i].l); overMost = Math.max(overMost, eng - Number(A[i].m)); }
      if (eng > Number(B[i].m)) own.push(x);                         // new edge on the new rows: never
      if (Number(A[i].m) - 1 > Number(B[i].m)) refB.push(A[i].l);    // the old edge's price (the old bound less its rounding up) on the new rows
    });
    let gap = 0, span = 0;
    for (let l = 60; l < 100; l++) { gap += olds[l - 1] - starts[l - 1]; span += starts[l] - starts[l - 1]; }
    say('V10-3', own.length ? 'FOUND' : refA.length ? 'INFO' : 'HELD',
      `${xs.length} XP totals. Edge first (new engine, old rows): ${refA.length} death_xp_over, lowest Level ${refA.length ? Math.min(...refA) : 'none'}, by at most ${overMost} XP, only between a Level's new and old start (${(100 * gap / span).toFixed(1)}% of the XP from 60 to 100). `
      + `Rows first (old engine, new rows): ${refB.length}, lowest Level ${refB.length ? Math.min(...refB) : 'none'}. Both new: ${own.length}`);
  },

  async 'V10-4'() {
    const { prepare } = await mod('tools/settle-cost.mjs');
    const GEAR = { helmet: 'bronze_helm', body: 'bronze_platebody', pants: 'bronze_platelegs', boots: 'bronze_boots', weapon: 'bronze_sword' };
    const play = async (label, upTo, edgeRoot, hunt, xp) => {
      const { db } = await bootReplay(upTo ? { upTo } : {});
      const run = await prepare({ heroes: 4, windows: 5, hunt, door: 'fire', db, level: 10, anchorMs: Date.parse('2026-12-12T12:00:00Z'), gear: GEAR, ...(edgeRoot ? { edgeRoot } : {}),
        beforeEnter: async ({ uids }) => { for (const u of uids) await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [u, xp]); } });
      await run.warm(); for (const w of [2, 3, 4, 5, 6]) await run.step(w);
      const r = (await rowsOf(db, `select max(i.refusals)::int ri, max(s.refusals)::int rs, count(*) filter (where s.ended_at is not null)::int ended, sum(ps.level_xp - $2::bigint)::int paid, min(public.hr_char_level($2::bigint))::int lv
          from public.hunt_instances i join public.hunt_sessions s on s.instance_id = i.id join public.player_state ps on ps.user_id = s.user_id and ps.slot = s.slot where i.hunt_id = $1`, [hunt, xp]))[0];
      const kills = Number(await one(db, `select coalesce(sum((l.meta->>'kills')::numeric), 0) from public.player_ledger l join public.hunt_sessions s on s.id = l.session_id where s.hunt_id = $1 and jsonb_typeof(l.meta->'kills') = 'number'`, [hunt]));
      const rej = JSON.stringify(await rowsOf(db, `select to_jsonb(r) ->> 'reason' reason, count(*)::int n from public.hr_rejections r group by 1`));
      return { label, hunt, xp, ...r, kills, rej };
    };
    const arms = [];
    for (const [hunt, xp] of [['wickstead', 105800], ['mosslight_glade', 660000], ['mosslight_glade', 1185000]]) {
      arms.push(await play('new edge/old rows', LAST_APPLIED, null, hunt, xp));
      arms.push(await play('new edge/new rows', null, null, hunt, xp));
      if (OLD) arms.push(await play('old edge/new rows', null, OLD, hunt, xp));
    }
    const bad = arms.filter((x) => x.ri || x.rs || !(x.paid > 0) || !(x.kills > 0) || /over|bad_/.test(x.rej));
    say('V10-4', bad.length ? 'FOUND' : 'HELD', arms.map((x) => `\n         ${x.label.padEnd(18)} ${x.hunt} at ${x.xp} XP (server Level ${x.lv}): refusals ${x.ri}/${x.rs}, ended ${x.ended}, ${x.kills} kills, ${x.paid} Level XP paid to the four, rejections ${x.rej}`).join(''));
  },

  async 'V10-5'() {
    const { db } = await bootReplay({ upTo: LAST_APPLIED });
    const gaps = [546114, 546115, 648906, 648907, 700000, 1185000, 1343500, 16900000, 60000, 105733];
    for (const [i, xp] of gaps.entries()) {
      const u = U(0x500 + i);
      await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [u]);
      await db.query('insert into public.profiles (id) values ($1) on conflict do nothing', [u]);
      await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'v10') on conflict do nothing`, [u]);
      await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [u, JSON.stringify({ sub: u, role: 'authenticated' })]);
      await db.exec('set role authenticated'); const c = await one(db, 'select public.hr_create_character(0)'); await db.exec('reset role');
      if (!c || !(c.ok || c.created)) throw new Error('HARNESS create ' + JSON.stringify(c).slice(0, 120));
      await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [u, xp]);
      await db.query(`insert into public.player_ledger (user_id, slot, kind, intent, gold, qty, meta) values ($1, 0, 'hunt', 'v10-5', 5, 0, '{"reason":"v10-5"}')`, [u]);
    }
    const snap = () => one(db, `select md5(coalesce((select string_agg(l::text, '|' order by l.id) from public.player_ledger l), '') || coalesce((select string_agg(w::text, '|' order by w.user_id) from public.account_wallet w), '')
      || coalesce((select string_agg(ps::text, '|' order by ps.user_id, ps.slot) from public.player_state ps), '') || coalesce((select string_agg(t::text, '|' order by t.user_id, t.slot) from public.hero_talents t), '')
      || coalesce((select string_agg(t::text, '|' order by t.user_id, t.slot) from public.hero_talent_log t), '') || (select count(*) from auth.users)::text)`);
    const lv = () => rowsOf(db, `select ps.level_xp::int xp, public.hr_char_level(ps.level_xp) l, coalesce(t.spent, 0)::int spent, public.hr_talent_points(public.hr_char_level(ps.level_xp))::int pts
      from public.player_state ps left join public.hero_talents t on t.user_id = ps.user_id and t.slot = ps.slot where ps.user_id::text like '000000ca%' order by ps.level_xp`);
    const s0 = await snap(), l0 = await lv();
    for (let k = 0; k < 2; k++) for (const f of FILES) await db.exec(readFileSync(new URL('../../../supabase/migrations/' + f, import.meta.url), 'utf8'));
    const s1 = await snap(), l1 = await lv();
    const drops = l0.filter((r, i) => l1[i].l < r.l).length, over = l1.filter((r) => r.spent > r.pts).length;
    const refresh = await one(db, 'select public.hr_leaderboard_refresh(true)').catch((e) => ({ ok: false, e: e.message }));
    const board = await rowsOf(db, `select score::bigint::text s, level from public.leaderboard_ranked where board = 'level' order by rank`);
    const ordered = board.every((r, i) => !i || Number(board[i - 1].s) >= Number(r.s));
    say('V10-5', s0 === s1 && !drops && !over && ordered ? 'HELD' : 'FOUND', `stored rows byte-identical after two applies ${s0 === s1}; Levels ${l0.map((r, i) => `${r.xp}:${r.l}->${l1[i].l}`).join(' ')}; points under the rule ${!over}; the level board by raw Level XP, in order ${ordered} (refresh ${JSON.stringify(refresh).slice(0, 60)})`);
  },

  async 'V10-6'() {
    const q = `select md5(string_agg(l || ':' || coalesce(public.hr_blessing_price(1, l)::text, '-') || ':' || public.hr_wage(l) || ':' ||
      (select string_agg(coalesce(public.hr_talent_reset_price(l, p)::text, '-'), ',' order by p) from generate_series(0, 16) p), '|' order by l)) from generate_series(1, 400) l`;
    const x = await one(await pre(), q), y = await one(await post(), q);
    say('V10-6', x === y ? 'HELD' : 'FOUND', `Blessing, reset at 0-16 paid and wage at Levels 1-400: before ${x} after ${y}`);
  },

  async 'V10-7'() {
    const a = await pre(), b = await post();
    const cols = (await rowsOf(b, `select column_name c from information_schema.columns where table_name = 'hr_road_grounds' order by ordinal_position`)).map((r) => r.c);
    const sized = await one(b, `select to_regprocedure('public.hr_road_pick(integer[],integer,jsonb)')::text`);
    const readers = (await rowsOf(b, `select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ 'hr_road_grounds' and p.prosrc ~ 'solo_from|\\.party\\M'`)).map((r) => r.proname);
    const callers = (await rowsOf(b, `select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ 'hr_road_pick\\([^)]*,[^)]*,'`)).map((r) => r.proname);
    const fn = `select coalesce(string_agg(p.oid::regprocedure::text || ' ' || r, ', '), '') from pg_proc p cross join unnest(array['anon', 'authenticated', 'service_role']) r
      where p.pronamespace = 'public'::regnamespace and p.proname in ('hr_road_pick', 'hr_road_next', 'hr_keep_going_ground', 'hr_keep_going_press', 'hr_char_level', 'hr_char_xp_for_level', 'hr_death_hours_xp', 'hr_death_xp_mode_max',
      'hr_blessing_price', 'hr_talent_reset_price', 'hr_danger_level_xp_max', 'hr_danger_hours_for', 'hr_ground_pay', 'hr_ground_pay_rows', 'hr_gold_estimate_view') and has_function_privilege(r, p.oid, 'execute')`;
    const open = await one(b, fn), openPre = await one(a, fn);
    const tb = await one(b, `select coalesce(string_agg(t || ' ' || r || ' ' || pr, ', '), '') from unnest(array['hr_road_grounds', 'hr_keep_going_rule', 'hr_keep_going_ends', 'hr_level_curve', 'hr_level_costs', 'hr_danger_grounds',
      'hr_danger_rules', 'hr_danger_stances', 'hr_hunts', 'hr_hunt_kill_bounds', 'hr_hunt_grounds', 'hr_items', 'hr_activities']) t cross join unnest(array['anon', 'authenticated']) r cross join unnest(array['insert', 'update', 'delete']) pr where has_table_privilege(r, 'public.' || t, pr)`);
    const hy = async (db) => JSON.stringify(await one(db, 'select public.hr_assert_grant_hygiene(true)')), base = (db) => one(db, `select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from public.hr_client_rpc_baseline x`);
    const h = await hy(b), bl = (await base(a)) === (await base(b));
    const acl = (db) => one(db, `select md5(string_agg(p.oid::regprocedure::text, '|' order by p.oid::regprocedure::text)) from pg_proc p where p.pronamespace = 'public'::regnamespace and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`);
    const same = (await acl(a)) === (await acl(b));
    const ok = !cols.includes('party') && !cols.includes('solo_from') && !sized && !readers.length && !callers.length && !open && !tb && bl && same;
    say('V10-7', ok ? 'HELD' : 'FOUND', `road columns ${cols.join(',')}; sized pick ${sized}; bodies reading a dropped column ${readers.join(',') || 'none'}; stale callers ${callers.join(',') || 'none'}; open to a client or service_role "${open}" (before "${openPre}"); client writes "${tb}"; the client door set identical before and after ${same}; baseline unchanged ${bl}; hygiene ${h.slice(0, 120)}`);
  },

  async 'V10-8'() {
    const b = await post();
    const up = async (names) => (await rowsOf(b, `select p.proname n, has_function_privilege('authenticated', p.oid, 'execute') c from pg_proc p where p.pronamespace = 'public'::regnamespace and exists (select 1 from unnest($1::text[]) t where p.prosrc ~ (t || '\\(') and p.proname <> t)`, [names]));
    let set = ['hr_road_pick', 'hr_road_next'], chain = [], client = [];
    for (let i = 0; i < 6 && set.length; i++) { const r = (await up(set)).filter((x) => !chain.includes(x.n)); chain.push(...r.map((x) => x.n)); client.push(...r.filter((x) => x.c).map((x) => x.n)); set = r.filter((x) => !x.c).map((x) => x.n); }
    /* hostile shapes into the pick, as the owner: never a row off the road, never a throw */
    const road = (await rowsOf(b, 'select hunt_id h from public.hr_road_grounds')).map((r) => r.h);
    let bad = 0; const tried = [];
    for (const [lv, pays] of [['{}', null], ['{NULL}', null], ['{-5}', '{}'], ['{2147483647}', null], ['{10,NULL,9}', '{"wickstead":"1000"}'], ['{10}', '{"nowhere":99999999}'], ['{10}', '[]'], ['{10}', '{"wickstead":1e400}'], ['{9}', '{"wickstead":-5}'], ['{5}', '{"mill_cellar":999999}']]) {
      try { const r = await one(b, 'select public.hr_road_pick($1::int[], $2::jsonb)', [lv, pays]); tried.push(`${lv}${pays || ''}=${r && r.hunt}/${r && r.said}`); if (!r || !road.includes(r.hunt)) bad++; }
      catch (e) { tried.push(`${lv}${pays || ''}=THREW ${e.message.slice(0, 60)}`); if (!/out of range|overflow/.test(e.message)) bad++; }
    }
    say('V10-8', bad || client.length ? 'FOUND' : 'HELD', `the pick is reached through ${chain.join(' < ') || 'nothing'}; a client door among them: ${client.join(',') || 'none'}; hostile inputs: ${tried.join('; ')}`);
  },
  async 'V10-9'() {
    const { db } = await bootReplay({ upTo: '1227-wickstead-from-ten-ground-pay.generated.sql' });
    const A = U(0x901), B = U(0x902), C = U(0x903), PURSE = 900000000;
    const idem = () => crypto.randomUUID();
    const as = async (u, sql, p, role = 'authenticated') => {
      await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [u || '', u ? JSON.stringify({ sub: u, role }) : '']);
      await db.exec('set role ' + role); try { return await one(db, sql, p); } catch (e) { return { error: 'threw ' + e.message.slice(0, 60) }; } finally { await db.exec('reset role'); }
    };
    const word = (v) => (v && v.error) || (v && v.replayed ? 'replayed' : v && v.charged ? 'bought' : JSON.stringify(v).slice(0, 60));
    for (const u of [A, B, C]) {
      await db.query('insert into auth.users (id) values ($1)', [u]); await db.query('insert into public.profiles (id) values ($1) on conflict do nothing', [u]);
      await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'v10-9') on conflict do nothing`, [u]);
      const c = await as(u, 'select public.hr_create_character(0)'); if (!c || !(c.ok || c.created)) throw new Error('HARNESS create');
      await db.query('update public.account_wallet set gold = $2 where user_id = $1', [u, PURSE]);
    }
    await as(A, 'select public.hr_create_character(1)');
    const deed = (u, slot) => db.query(`insert into public.player_progress (user_id, slot, kind, key, value, period_key) select $1, $2, u.progress_kind, o.unlock_id, o.value, '' from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id where o.unlock_id = 'property:homestead'`, [u, slot]);
    await deed(A, 1);                                             // the House, bought by the account's second hero
    const price = async (u) => Number((await one(db, 'select public.hr_hall_work_quote($1)', [u])).next.price);
    const buy = async (u, work, pr, key = idem(), slot = 0, role) => { await db.query('delete from public.hr_rate_counters'); return word(await as(u, 'select public.hr_hall_work_buy($1, $2, $3, $4::uuid)', [slot, work, pr, key], role)); };
    const works = async (u) => Number(await one(db, 'select count(*) from public.account_hall_works where user_id = $1', [u]));
    const r = {}, k = idem(), p0 = await price(A);
    r.beforeApply = await buy(A, 0, p0, k);
    const text = readFileSync(new URL('../../../supabase/migrations/1228-works-open-with-the-house.sql', import.meta.url), 'utf8');
    await db.exec(text); await db.exec(text);
    r.priceMoved = (await price(A)) !== p0;
    r.noDeed = await buy(B, 0, await price(B));                   // B holds nothing, A holds a House
    r.noDeedAgain = await works(B);
    r.low = await buy(A, 0, p0 - 1); r.one = await buy(A, 0, 1); r.zero = await buy(A, 0, 0); r.negative = await buy(A, 0, -p0); r.nul = await buy(A, 0, null);
    r.skip = await buy(A, 1, p0); r.past = await buy(A, 20, p0);
    r.anon = /threw permission denied/.test(await buy(null, 0, p0, idem(), 0, 'anon')) ? 'denied' : 'REACHED';
    r.refusedMoved = (await works(A)) + '/' + (PURSE - Number(await one(db, 'select public.hr_purse_of($1)', [A])));
    r.sameKeyAfter = await buy(A, 0, p0, k); r.replay = await buy(A, 0, p0, k);
    r.secondKey = await buy(A, 0, p0); r.otherHero = await buy(A, 0, p0, idem(), 1);
    r.afterOne = await works(A);
    for (let n = 1; n <= 5; n++) r['work' + n] = await buy(A, n, await price(A), idem(), n % 2);
    await deed(C, 0); const pc = await price(C);
    await db.query('update public.account_wallet set gold = $2 where user_id = $1', [C, pc - 1]);
    r.short = await buy(C, 0, pc); r.shortLeft = Number(await one(db, 'select public.hr_purse_of($1)', [C])) === pc - 1;
    const led = (await rowsOf(db, `select count(*)::int n, (-sum(gold))::bigint::text g from public.player_ledger where user_id = $1 and intent like 'hall_work:%' and gold < 0`, [A]))[0];
    const paid = (await rowsOf(db, 'select count(*)::int n, sum(price)::bigint::text g from public.account_hall_works where user_id = $1', [A]))[0];
    const spent = PURSE - Number(await one(db, 'select public.hr_purse_of($1)', [A]));
    const direct = [];
    for (const [n, q] of [['work row', `insert into public.account_hall_works (user_id, ordinal, price, level, slot) values ('${B}', 0, 1, 1, 0)`], ['deed row', `insert into public.player_progress (user_id, slot, kind, key, value, period_key) values ('${B}', 0, 'property', 'property:homestead', 1, '')`], ['gate', `select public.hr_hall_missing('${A}')`]]) {
      const v = await as(B, q); direct.push(n + ' ' + (/threw/.test(v && v.error) ? 'refused' : 'REACHED')); }
    const readers = (await rowsOf(db, `select p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname <> 'hr_hall_missing' and p.prosrc ~ 'hr_hall_missing' order by 1`)).map((x) => x.n).join();
    const rule = Number(await one(db, `select count(*) from public.account_time_offers where kind = 'works'`));
    const hy = await one(db, 'select (public.hr_assert_grant_hygiene(true) is not null)');
    const want = { beforeApply: 'hall_incomplete', priceMoved: false, noDeed: 'hall_incomplete', noDeedAgain: 0, low: 'quote_changed', one: 'quote_changed', zero: 'bad_quote', negative: 'bad_quote', nul: 'bad_quote', skip: 'work_out_of_order', past: 'work_out_of_order',
      anon: 'denied', refusedMoved: '0/0', sameKeyAfter: 'bought', replay: 'replayed', secondKey: 'work_out_of_order', otherHero: 'work_out_of_order', afterOne: 1, work1: 'bought', work2: 'bought', work3: 'bought', work4: 'bought', work5: 'work_daily_cap', short: 'insufficient_gold', shortLeft: true };
    const off = Object.keys(want).filter((x) => r[x] !== want[x]);
    const ok = !off.length && led.n === 5 && paid.n === 5 && Number(led.g) === spent && Number(paid.g) === spent && !direct.some((x) => /REACHED/.test(x)) && readers === 'hr_hall_work_quote,hr_time_offer_answer,hr_time_offer_of' && rule === 0 && hy;
    say('V10-9', ok ? 'HELD' : 'FOUND', `${off.length ? 'UNEXPECTED ' + off.map((x) => x + '=' + r[x]).join(' ') + '; ' : ''}${JSON.stringify(r)}; works ${paid.n} = ledger rows ${led.n}, gold ${paid.g} = ${led.g} = purse ${spent}; as a client: ${direct.join(', ')}; gate read by ${readers}; works rules switched on by the apply ${rule}; hygiene ${hy}`);
  },

  async 'V10-10'() {
    const { prepare } = await mod('tools/settle-cost.mjs');
    const GEAR = { helmet: 'bronze_helm', body: 'bronze_platebody', pants: 'bronze_platelegs', boots: 'bronze_boots', weapon: 'bronze_sword' };
    const ROWS = '1223-loot-choices-trait-pieces-catalogue.generated.sql', BEFORE = '1222-wickstead-from-ten-hunt-sessions-catalogue.generated.sql';
    const play = async (arm, upTo, edgeRoot, hunt, level, heroes) => {
      const { db } = await bootReplay(upTo ? { upTo } : {});
      const run = await prepare({ heroes, windows: 6, hunt, door: 'fire', db, level, gear: GEAR, anchorMs: Date.now() - 12 * 60000, ...(edgeRoot ? { edgeRoot } : {}) });
      let paid = 0, stop = null; const why = {};
      for (let w = 1; w <= 7; w++) {
        try { const r = w === 1 ? await run.warm() : await run.step(w); paid++; void r; }
        catch (e) {
          const m = /"reasons":(\{[^}]*\})/.exec(String(e && e.message)); if (!m) throw e;
          for (const [k, v] of Object.entries(JSON.parse(m[1]))) if (k !== 'no_hunt') why[k] = (why[k] || 0) + v;
          if (m[1].includes('no_hunt')) { stop = w; break; }
        }
      }
      const end = await rowsOf(db, `select ended_reason r, count(*)::int n from public.hunt_sessions where ended_at is not null group by 1`).catch(async () =>
        rowsOf(db, `select to_jsonb(s)->>'end_reason' r, count(*)::int n from public.hunt_sessions s where ended_at is not null group by 1`));
      await closeReplays();
      return { arm, hunt, heroes, paid, why, stop, end };
    };
    const line = (x) => `\n         ${x.arm.padEnd(26)} ${x.hunt} x${x.heroes}: ${x.paid} windows paid, refused ${JSON.stringify(x.why)}, ended ${JSON.stringify(x.end)}`;
    const EARLY = [['mill_cellar', 3, 4], ['millrace_sewer', 8, 4], ['wickstead', 12, 4], ['mosslight_glade', 22, 4], ['coppercap_warrens', 35, 4]];
    const DEEP = [['hasks_ford', 50, 4], ['muster_barrows', 60, 4], ['krells_hold', 60, 1]];
    const bad = [], ahead = [];
    for (const a of EARLY) ahead.push(await play('new edge, no rows', BEFORE, null, ...a));
    for (const a of [...EARLY, ...DEEP]) bad.push(await play('rows, new edge', ROWS, null, ...a));
    if (OLD) for (const a of [...EARLY, ...DEEP]) bad.push(await play('rows, old edge', ROWS, OLD, ...a));
    const broke = bad.filter((x) => Object.keys(x.why).length || x.paid < 1);
    const shown = ahead.every((x) => x.paid === 0 && x.why.pity_over);
    say('V10-10', broke.length || !shown ? 'FOUND' : 'HELD', `the order is rows then edge; ahead of the rows every settle is refused: ${shown}` + [...ahead, ...bad].map(line).join(''));
  },

  async 'V10-11'() {
    const { DANGER_GROUNDS, DEPTHS } = await mod('src/data/danger.js');
    const { HUNT_GROUNDS } = await mod('src/data/hunt-grounds.js');
    const { GEAR_STEPS } = await mod('src/data/gear-steps.js');
    const { DROP_HOURS } = await mod('src/data/drop-hours.js');
    const TR = await mod('src/core/trait-roll.js');
    const DR = await mod('src/core/drop-rate.js');
    const { pityAfter } = await mod('src/core/personal-loot.js');
    const { FLAME } = await mod('src/data/inner-flame.js');
    const db = await post();
    const srv = {}, rows = await rowsOf(db, `select g.hunt_id h, t.trait_id t, t.slot s, b.item_id b from public.hr_piece_grounds g join public.hr_piece_traits t on t.source = g.hunt_id
      join public.hr_piece_bases b on b.hunt_id = g.hunt_id and b.slot = t.slot where g.max_rank >= 1`);
    for (const r of rows) (srv[r.h] ||= new Set()).add(r.t + '/' + r.s + '/' + r.b);
    let only = 0, cells = 0, ranks = 0, rankBad = 0, pityBad = 0;
    for (const id of Object.keys(srv)) {
      const g = HUNT_GROUNDS[id], eng = new Set(), c = TR.rollableCells(g), B = DR.traitBasesOf(g, GEAR_STEPS.traitSlots, DANGER_GROUNDS[id].gearLevel);
      for (const s of Object.keys(c)) for (const t of c[s]) for (const b of B[s] || []) eng.add(t + '/' + s + '/' + b);
      cells += eng.size;
      only += [...eng].filter((x) => !srv[id].has(x)).length + [...srv[id]].filter((x) => !eng.has(x)).length;
      const tops = Object.fromEntries((await rowsOf(db, 'select d, public.hr_piece_top_rank($1, d) t from generate_series(1, $2::int) d', [id, DEPTHS])).map((r) => [r.d, r.t]));
      for (let d = 1; d <= DEPTHS; d++) for (const roll of [0, 0.999999]) {
        ranks++; const r = TR.rankRoll(d, DANGER_GROUNDS[id].maxRank, 0, { next: () => roll });
        if (r < 1 || r > tops[d] || r < Math.max(1, tops[d] - 1)) rankBad++;
      }
      /* the most one honest miss adds: alone, the top step, a flame at its ceiling */
      const p = (1 / (DROP_HOURS.rarity.rare.everyHours * DR.killsHeadHour(g))) * (DR.depthRarePm(id, DANGER_GROUNDS[id].topStep) / 1000) * ((1000 + FLAME.luckMaxPm) / 1000);
      const step = Number(await one(db, 'select pity_step_rare from public.hr_piece_grounds where hunt_id = $1', [id]));
      if (pityAfter(0, p, false) > step || step - pityAfter(0, p, false) > 1) pityBad++;
    }
    const open = await rowsOf(db, `select hunt_id h from public.hr_piece_grounds where max_rank < 1`);
    /* THE FORGED LAND */
    const { prepare } = await mod('tools/settle-cost.mjs');
    const b = (await bootReplay({})).db;
    await prepare({ heroes: 1, windows: 1, hunt: 'mill_cellar', door: 'fire', db: b, level: 3, gear: { weapon: 'bronze_sword' } });
    const s = (await rowsOf(b, `select id, user_id, instance_id from public.hunt_sessions limit 1`))[0];
    const from = '2026-12-12T12:00:00Z', to = '2026-12-12T12:01:30Z', at = Date.parse(from) + 1000;
    const good = { rarity: 'rare', slot: 'helmet', base: 'bronze_helm', traits: [{ id: 'full_wick', rank: 1 }], ground: 'mill_cellar', step: 0, depth: 1, il: 0, at_ms: at, kill: 7 };
    const land = async (found, { kills = 40, pity = {}, hi = 10 } = {}) => {
      await b.query('begin');
      try {
        await b.query(`select set_config('hr.danger_window', $1, true)`, [JSON.stringify({ hi })]);
        const r = await one(b, 'select public.hr_trait_pieces_land($1, $2::uuid, 0, $3::uuid, $4::uuid, $5::jsonb, $6::jsonb, $7::timestamptz, $8::timestamptz)',
          ['mill_cellar', s.user_id, s.id, s.instance_id, JSON.stringify({ found, pity }), JSON.stringify({ kills }), from, to]);
        return 'landed ' + r.length;
      } catch (e) { return String(e.message).slice(0, 40); } finally { await b.query('rollback'); }
    };
    const w = (o) => [{ ...good, ...o }];
    const many = (n) => Array.from({ length: n }, (_, i) => ({ ...good, kill: i + 1 }));
    const step = Number(await one(b, `select pity_step_rare from public.hr_piece_grounds where hunt_id = 'mill_cellar'`));
    const F = {
      honest: [await land([good]), 'landed 1'], otherKind: [await land(w({ base: 'leather_helmet' })), 'landed 1'],
      fullPity: [await land([], { kills: 40, pity: { rare: 40 * step } }), 'landed 0'],
      rank2: [await land(w({ traits: [{ id: 'full_wick', rank: 2 }] })), 'piece_rank'], otherGroundsTrait: [await land(w({ traits: [{ id: 'paupers_share', rank: 1 }] })), 'piece_traits'],
      otherSlotsTrait: [await land(w({ traits: [{ id: 'first_rank', rank: 1 }] })), 'piece_traits'], runeBase: [await land(w({ base: 'rune_helm' })), 'piece_base'],
      level80: [await land(w({ il: 80 })), 'piece_base'], bodySlot: [await land(w({ slot: 'body', base: 'bronze_platebody', traits: [{ id: 'first_rank', rank: 1 }] })), 'piece_base'],
      otherGround: [await land(w({ ground: 'krells_hold' })), 'piece_who'], deeper: [await land(w({ step: 120, depth: 14 })), 'piece_where'], wrongDepth: [await land(w({ depth: 9 })), 'piece_depth'],
      twoTraitsRare: [await land(w({ traits: [{ id: 'full_wick', rank: 1 }, { id: 'keepers_carry', rank: 1 }] })), 'piece_traits'],
      early: [await land(w({ at_ms: at - 5000 })), 'piece_when'], extraKey: [await land(w({ gold: 5 })), 'bad_traits'], twice: [await land([good, good]), 'piece_twice'],
      moreThanKills: [await land(many(3), { kills: 2 }), 'traits_over'], over32: [await land(many(33), { kills: 900 }), 'traits_over'],
      pityOver: [await land([], { kills: 40, pity: { rare: 40 * step + 1 } }), 'pity_over'], pityAfterFind: [await land([good], { kills: 1, pity: { rare: step + 1 } }), 'pity_over'],
    };
    const off = Object.entries(F).filter(([, [g, x]]) => g !== x).map(([k, [g, x]]) => `${k}: ${g}, want ${x}`);
    /* what it does take that no engine makes today: a Very Rare (rolls: ['rare']), and 32 a window */
    const loose = { veryRare: await land(w({ rarity: 'very_rare', traits: [{ id: 'full_wick', rank: 1 }, { id: 'keepers_carry', rank: 1 }] })), full32: await land(many(32), { kills: 900 }) };
    const doors = (await rowsOf(db, `select p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%hr_trait_pieces_land(%'
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))`)).map((r) => r.n)
      .concat(await one(db, `select has_function_privilege('authenticated', 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamptz,timestamptz)', 'execute')`) ? ['the land'] : [])
      .concat(await one(db, `select has_table_privilege('authenticated', 'public.trait_pieces', 'insert, update, delete')`) ? ['the table'] : []);
    say('V10-11', only || rankBad || pityBad || off.length || doors.length ? 'FOUND' : 'HELD', `${Object.keys(srv).length} grounds, ${cells} (Trait, slot, base) cells: ${only} on one side only; ${ranks} rank rolls, ${rankBad} outside; pity step over the honest most on ${pityBad}; grounds that roll nothing ${open.length}; `
      + `${Object.keys(F).length} lands as they must be${off.length ? ', NOT: ' + off.join('; ') : ''}; client doors ${doors.length}; taken though no engine rolls it: a Very Rare ${loose.veryRare}, 32 in one window ${loose.full32}`);
  },

  async 'V10-12'() {
    const { db } = await bootReplay({ upTo: '1222-wickstead-from-ten-hunt-sessions-catalogue.generated.sql' });
    await (await mod('tools/settle-cost.mjs')).prepare({ heroes: 1, windows: 1, hunt: 'mill_cellar', door: 'fire', db, level: 3, gear: { weapon: 'bronze_sword' } });
    const u = await one(db, 'select user_id from public.player_state limit 1');
    await db.query('delete from public.hero_pity where user_id = $1', [u]);
    await db.query(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values ($1, 0, 'mithril_platebody', 'body', 60, 'rare', '[{"id":"first_rank","rank":2}]'::jsonb, 'muster_barrows', 600, 9, gen_random_uuid(), 1, 1)`, [u]);
    await db.query(`insert into public.hero_pity (user_id, slot, rarity, misses) values ($1, 0, 'rare', 777)`, [u]);
    const snap = async () => JSON.stringify([await rowsOf(db, 'select to_jsonb(t) t from public.trait_pieces t where user_id = $1', [u]), await rowsOf(db, 'select misses from public.hero_pity where user_id = $1', [u]),
      await one(db, `select public.hr_piece_store_bid('rare', 60, 2)`)]);
    const ask = async () => one(db, `select jsonb_build_object('parts', public.hr_carry_need('[{"id":"first_rank","rank":2}]'), 'fee', public.hr_carry_fee(7, 60))`);
    const a = await snap(), q0 = await ask();
    const FILES12 = ['1223-loot-choices-trait-pieces-catalogue.generated.sql', '1230-loot-choices-carry-over-catalogue.generated.sql', '1231-loot-choices-flame-temper-catalogue.generated.sql'];
    for (const f of [...FILES12, ...FILES12]) await db.exec(readFileSync(new URL('../../../supabase/migrations/' + f, import.meta.url), 'utf8'));
    const z = await snap(), q1 = await ask();
    /* THE MONEY: the best of one carry, and of two in a row, then the sale, against the sale as found */
    const p = await post();
    const gains = async (hops) => (await rowsOf(p, `with i as (select distinct item_level il from public.hr_piece_bases b join public.hr_item_levels l using (item_id)),
        n as (select distinct l.item_level il from public.hr_item_levels l join public.hr_item_slots s using (item_id) join public.hr_carry_slots c on c.equip_slot = s.equip_slot),
        k as (select 'rare' r, a st, a top from generate_series(1, 3) a union all select 'very_rare', 10 * a + b, greatest(a, b) from generate_series(1, 3) a, generate_series(1, 3) b),
        s as (select k.r, k.top, case when k.r = 'rare' then (array[4,7,10])[k.st] else (array[4,7,10])[k.st / 10] + (array[4,7,10])[k.st % 10] end st from k)
      select s.r, i.il a, n.il b, public.hr_piece_store_bid(s.r, n.il, s.top) - public.hr_piece_store_bid(s.r, i.il, s.top) - public.hr_carry_fee(s.st, n.il)
        ${hops === 2 ? '- (select min(public.hr_carry_fee(s.st, m.il)) from n m where m.il / 20 >= i.il / 20 and m.il <= n.il)' : ''} g
        from i, n, s where n.il / 20 >= i.il / 20 order by 4 desc limit 1`))[0];
    const g1 = await gains(1), g2 = await gains(2);
    const bids = await one(p, `select jsonb_build_object('rare at 0', public.hr_piece_store_bid('rare', 0, 1), 'wage', public.hr_wage(1), 'a day', (select sell_day from public.hr_piece_value_rules))`);
    /* a piece changes hands nowhere: no body sets its owner, no market body reads the table, no part is also a base */
    const hands = (await rowsOf(p, `select proname n from pg_proc where pronamespace = 'public'::regnamespace and (prosrc ~* 'update\\s+public\\.trait_pieces[^;]*set[^;]*user_id\\s*=[^;]*where' and prosrc ~* 'set\\s+user_id'
      or (proname ~ 'market|trade_offer|clan' and prosrc like '%trait_pieces%'))`)).map((r) => r.n);
    const wearable = Number(await one(p, `select count(*) from public.hr_carry_parts c join public.hr_item_slots s using (item_id)`));
    const ok = a === z && Number(g1.g) < 0 && Number(g2.g) < 0 && !hands.length && !wearable;
    say('V10-12', ok ? 'HELD' : 'FOUND', `a held piece, its bid and its pity byte-identical through the three files twice: ${a === z}; its carry asked ${JSON.stringify(q0)}, asks ${JSON.stringify(q1)}; the best carry then sale ${g1.g} gold (${g1.r} ${g1.a} to ${g1.b}), in two hops ${g2.g}; `
      + `bids ${JSON.stringify(bids)}; bodies that hand a piece on: ${hands.join(', ') || 'none'}; carry parts that are gear: ${wearable}`);
  },
};

for (const [id, fn] of Object.entries(PROBES)) {
  if (ONLY && ONLY !== id) continue;
  try { await fn(); } catch (e) { say(id, 'THREW', String((e && e.stack) || e).slice(0, 900)); }
}
await closeReplays();
process.exit(results.some((v) => v === 'FOUND' || v === 'THREW') ? 1 : 0);
