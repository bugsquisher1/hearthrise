#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gold-reserve.mjs — ONE GOLD RESERVE FOR THE ACCOUNT (4032-account-gold-reserve.sql; Tyler 2026-12-31: "gold reserve should just be a single box
// since it's only one account"), on the replayed chain with the real engine's read.
//
//   node tests/gold-reserve.mjs [--arm=hold] [--mutate]
//
//   GR-ONE    one press sets it for every hero and every loadout of the account, a lone hero's too; another account's stays; a replayed key writes once
//   GR-WORDS  the page's own check (company-lines.js lineTakes) and the server refuse the same values
//   GR-OLD    a page opened before the release sends it as one hero's option: the account's is set, no loadout keeps it, and a null is the default again;
//             its loadout Save carries the number it last read beside the bar: that sets nothing, whatever the number, and the bar is saved
//   GR-HOLD   heroes out hunting, four of one account and one alone, play the old reserve until the seed horizon and the new one past it, page open or closed
//   GR-PARTY  two players in one party: each hero plays its own account's
//   GR-UPDATE the file landing on hunts under way: each plays the number it had until its horizon, then the highest, a loadout only its open hunt is on counted
//   GR-MERGE  the one-time merge keeps the highest among the loadouts in use, a hero that never set one counts as the default, and a second apply moves nothing
// The bill held to it, played by the engine: tests/account-gold.mjs G6. Never waiting on a second hero, on real backends: tests/gold-reserve-race.mjs.
// mutant-anchors: supabase/migrations/4032-account-gold-reserve.sql
// ci-step: db-replay-14 | Gold Reserve - one for the account, both paths, two players, and the merge
// ci-run: node tests/gold-reserve.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gold-reserve.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootReplay } from './schema-replay.mjs';
import { ownHeroSlots } from './_slots.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
const [A, B] = H.UIDS, SEWER = 'millrace_sewer', FOOD = 'cooked_shrimp', DEF = 300;
const FILE = readFileSync(join(H.ROOT, 'supabase/migrations/4032-account-gold-reserve.sql'), 'utf8').replace(/\r/g, '');
const LAST = readdirSync(join(H.ROOT, 'supabase/migrations')).filter((f) => /^\d{4}-(?!\d\d-)/.test(f) && f < '4032-').sort().pop();   // the file before it
const idem = () => crypto.randomUUID();
const asUser = (db, uid) => db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
async function as(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await asUser(db, uid);
  try { return await one(db, sql, params); } finally { await asUser(db, ''); }
}
const set = (db, uid, value, key = idem()) => as(db, uid, "select public.hr_company_line_set('gold_reserve', $1, $2::uuid)", [value, key]);
const option = (db, uid, slot, value, preset = 0) => as(db, uid, 'select public.hr_action_set_options($1, $2, $3::jsonb, $4::uuid)', [slot, preset, JSON.stringify({ gold_floor: value }), idem()]);
/* what every hero of the account shows and plays, by slot */
const shown = async (db, uid) => (await q(db, `select (public.hr_state_of(ps.user_id, ps.slot)->'hunt_settings'->>'gold_floor')::int v, (public.hr_hunt_supply_of(ps.user_id, ps.slot, 1)->>'gold_floor')::int p
  from public.player_state ps where ps.user_id = $1 order by ps.slot`, [uid])).flatMap((r) => [Number(r.v), Number(r.p)]).join();
const each = (n, v) => Array(2 * n).fill(v).join();

async function heroes(db, uid, n, name) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [uid, name]);
  for (let s = 0; s < n; s++) {
    const c = await as(db, uid, 'select public.hr_create_character($1)', [s]);
    if (!c || c.ok !== true) throw new Error('hero ' + s + ' refused: ' + JSON.stringify(c));
    if (s === 0 && n > 1) await ownHeroSlots((sql, p) => db.query(sql, p), uid, n - 1);
    const c2 = await as(db, uid, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, name + ['', 'a', 'e', 'o'][s], idem()]);
    if (!c2 || c2.ok !== true) throw new Error('name refused: ' + JSON.stringify(c2));
  }
  await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now(), level_xp = public.hr_char_xp_for_level(8) where user_id = $1", [uid]);
  for (let s = 0; s < n; s++) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, 40) on conflict do nothing', [uid, s, FOOD]);
}
const enter = async (db, uid, slot, preset = 0) => {
  const r = await as(db, uid, 'select public.hr_hunt_enter($1, $2, $3::jsonb, $4, null, $5::uuid)', [slot, SEWER, JSON.stringify([{ item: FOOD, qty: 20 }]), preset, idem()]);
  if (!r || r.ok !== true) throw new Error('the hunt refused: ' + JSON.stringify(r));
  const t = "now() - interval '5 minutes'";
  await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where ended_at is null and settled_to > ${t}`);
  await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where settled_to > ${t}`);
};
/* THE ENGINE'S READ of each open hunt, as a viewed page's settle and the world tick make it */
async function plays(db, M, uid) {
  const out = [];
  for (const { slot } of await q(db, 'select slot from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [uid])) {
    const at = Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::text'));
    for (const mode of ['settle', 'tick']) {
      const p = await M.HS.readHuntSettle({ exec: H.makeExec(db), user: uid, slot, grounds: {}, atMs: at }, mode);
      if (p.answer) throw new Error('the ' + mode + ' read answered ' + JSON.stringify(p.answer).slice(0, 200));
      const own = [...JSON.stringify(p, (k, v) => (k === 'exec' ? undefined : v)).matchAll(/"goldFloor":(\d+)/g)].map((x) => x[1]);
      out.push(own.length ? own.join('+') : 'none');
    }
  }
  return out.join();
}
/* every hold a day in the past: the windows start past it */
const later = (db) => db.query("update public.hunt_setup_holds set until = until - interval '1 day'");
const stored = async (db) => Number(await one(db, "select count(*)::text from public.player_action_sets where options ? 'gold_floor'"));

const ARMS = {
  one: async (db) => {
    const bad = [];
    await heroes(db, A, 4, 'Wren'); await heroes(db, B, 1, 'Bryn');
    if (await shown(db, A) !== each(4, DEF)) bad.push('GR-ONE a new account shows ' + await shown(db, A));
    const key = idem(), r = await set(db, A, '3000', key), again = await set(db, A, '3000', key);
    if (!r || r.ok !== true || Object.keys(r.envelopes || {}).length !== 4 || Object.values(r.envelopes).some((e) => e.hunt_settings.gold_floor !== 3000)) bad.push('GR-ONE the press answered ' + JSON.stringify(r).slice(0, 200));
    if (!again || again.ok !== true || again.envelopes) bad.push('GR-ONE a replayed key answered ' + JSON.stringify(again).slice(0, 120));
    if (await shown(db, A) !== each(4, 3000)) bad.push('GR-ONE the four show ' + await shown(db, A));
    if (await shown(db, B) !== each(1, DEF)) bad.push('GR-ONE another account shows ' + await shown(db, B));
    await set(db, B, '0');
    if (await shown(db, B) !== each(1, 0) || await shown(db, A) !== each(4, 3000)) bad.push('GR-ONE a lone hero\'s 0 shows ' + await shown(db, B) + ' beside ' + await shown(db, A));
    const wear = await one(db, 'select wear_upgrades and not keep_going from public.company_plans where user_id = $1', [A]);
    if (wear !== true) bad.push('GR-ONE the account\'s other lines moved');
    return bad;
  },
  words: async (db) => {
    const bad = [], { lineTakes } = await import(pathToFileURL(join(H.ROOT, 'src/data/company-lines.js')).href);
    await heroes(db, A, 1, 'Wren');
    for (const v of ['0', '1', '300', '100000', '100001', '-1', '1.5', '', ' 5', '5 ', '007', '1e3', '0x10', 'on', 'NaN', '999999999', '99999999999999999999']) {
      const r = await set(db, A, v), ok = !!r && r.ok === true;
      if (ok !== lineTakes('gold_reserve', v) || (!ok && r.error !== 'bad_line')) bad.push(`GR-WORDS "${v}": the server ${JSON.stringify(r).slice(0, 80)}, the page ${lineTakes('gold_reserve', v)}`);
    }
    return bad;
  },
  old: async (db) => {
    const bad = [];
    await heroes(db, A, 3, 'Wren');
    let r = await option(db, A, 1, 1200);
    if (!r || r.ok !== true || await shown(db, A) !== each(3, 1200) || await stored(db)) bad.push('GR-OLD the old option gave ' + JSON.stringify([r, await shown(db, A), await stored(db)]));
    r = await option(db, A, 1, 100001);
    if (!r || r.error !== 'bad_gold_floor' || await shown(db, A) !== each(3, 1200)) bad.push('GR-OLD past the most answered ' + JSON.stringify(r));
    r = await as(db, A, 'select public.hr_action_set_options($1, $2, $3::jsonb, $4::uuid)', [1, 0, JSON.stringify({ slots: [], chase: true, gold_floor: 300 }), idem()]);
    if (!r || r.ok !== true || r.options.chase !== true || await shown(db, A) !== each(3, 1200) || await stored(db)) bad.push('GR-OLD a loadout\'s Save gave ' + JSON.stringify([r, await shown(db, A), await stored(db)]));
    r = await as(db, A, 'select public.hr_action_set_options($1, $2, $3::jsonb, $4::uuid)', [1, 0, JSON.stringify({ slots: [], gold_floor: null }), idem()]);
    if (!r || r.ok !== true || await shown(db, A) !== each(3, 1200)) bad.push('GR-OLD a Save with a null gave ' + await shown(db, A));
    r = await option(db, A, 2, null);
    if (!r || r.ok !== true || await shown(db, A) !== each(3, DEF)) bad.push('GR-OLD a null gave ' + await shown(db, A));
    return bad;
  },
  hold: async (db, M) => {
    const bad = [];
    await heroes(db, A, 4, 'Wren'); await heroes(db, B, 1, 'Bryn');
    for (const s of [0, 1, 2]) await enter(db, A, s);   // the fourth stays in town
    await enter(db, B, 0);
    await set(db, A, '5000'); await set(db, B, '40');
    if (await plays(db, M, A) !== each(3, DEF) || await plays(db, M, B) !== each(1, DEF)) bad.push('GR-HOLD at the press the hunts play ' + await plays(db, M, A) + ' and ' + await plays(db, M, B));
    if (await shown(db, A) !== each(4, 5000)) bad.push('GR-HOLD at the press the page shows ' + await shown(db, A));
    await set(db, A, '7000');   // a second press before the horizon: the first hold stands
    if (await plays(db, M, A) !== each(3, DEF)) bad.push('GR-HOLD after a second press the hunts play ' + await plays(db, M, A));
    await later(db);
    if (await plays(db, M, A) !== each(3, 7000) || await plays(db, M, B) !== each(1, 40)) bad.push('GR-HOLD past the horizon the hunts play ' + await plays(db, M, A) + ' and ' + await plays(db, M, B));
    const held = async () => Number(await one(db, 'select count(*)::text from public.hunt_setup_holds h join public.hunt_sessions s on s.id = h.session_id where s.user_id = $1 and h.until > now()', [A]));
    await set(db, A, '7000');
    if (await held()) bad.push('GR-HOLD the same number again holds the hunts again');
    return bad;
  },
  party: async (db, M) => {
    const bad = [];
    await heroes(db, A, 2, 'Wren'); await heroes(db, B, 1, 'Bryn');
    const inst = await one(db, "insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (gen_random_uuid(), $1, 'party', now(), now()) returning id", [SEWER]);
    for (const [u, s, seat] of [[A, 0, 0], [A, 1, 1], [B, 0, 2]]) {
      await db.query(`insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id, seat) values ($1, $2, $3, now(), now(), now(), $4, $5)`, [u, s, SEWER, inst, seat]);
    }
    await set(db, A, '900');
    await later(db);
    const got = (await q(db, "select (public.hr_hunt_member_read(h)->>'gold_floor')::int v from public.hunt_sessions h where h.instance_id = $1 order by h.seat", [inst])).map((r) => Number(r.v)).join();
    if (got !== '900,900,' + DEF) bad.push('GR-PARTY the three seats play ' + got);
    return bad;
  },
  merge: async (db) => {
    const bad = [], C = H.UIDS[2] || '000000c0-0000-4000-a000-0000000400c1';
    await heroes(db, A, 3, 'Wren'); await heroes(db, B, 2, 'Bryn'); await heroes(db, C, 1, 'Tess');
    /* as production holds them today: a set's own option */
    for (const [u, s, p, v] of [[A, 0, 0, 500], [A, 1, 0, 2000], [A, 1, 1, 9000], [B, 0, 0, 100]]) {
      await db.query(`insert into public.player_action_sets (user_id, slot, preset, name, slots, options) values ($1, $2, $3, 'x', '[]', jsonb_build_object('gold_floor', $4::int, 'chase', true))
        on conflict (user_id, slot, preset) do update set options = player_action_sets.options || excluded.options`, [u, s, p, v]);
    }
    await db.exec(FILE);
    const got = [await shown(db, A), await shown(db, B), await shown(db, C)].join(' | ');
    if (got !== [each(3, 2000), each(2, DEF), each(1, DEF)].join(' | ')) bad.push('GR-MERGE the accounts keep ' + got);
    if (await stored(db) || Number(await one(db, "select count(*)::text from public.player_action_sets where options->>'chase' = 'true' and user_id = any($1)", [[A, B]])) !== 4) bad.push('GR-MERGE a set keeps its reserve, or lost its other options');
    if (await one(db, 'select gold_floor from public.company_plans where user_id = $1', [C]) != null) bad.push('GR-MERGE an account that never set one has a row');
    await set(db, A, '60');
    await db.exec(FILE);
    if (await shown(db, A) !== each(3, 60)) bad.push('GR-MERGE a second apply moved it to ' + await shown(db, A));
    return bad;
  },
  /* the chain as live holds it, one file short */
  update: async (db, M) => {
    const bad = [], keep = [[A, 0, 0, 0], [A, 1, 0, 5000], [A, 2, 1, 9000], [A, 2, 0, 700]];
    await heroes(db, A, 3, 'Wren'); await heroes(db, B, 1, 'Bryn');
    for (const [u, s, p, v] of keep) {
      await db.query(`insert into public.player_action_sets (user_id, slot, preset, name, slots, options) values ($1, $2, $3, 'x', '[]', jsonb_build_object('gold_floor', $4::int))
        on conflict (user_id, slot, preset) do update set options = player_action_sets.options || excluded.options`, [u, s, p, v]);
    }
    await enter(db, A, 0); await enter(db, A, 1); await enter(db, A, 2, 1); await enter(db, B, 0);
    const was = await plays(db, M, A);
    if (was !== '0,0,5000,5000,9000,9000' || Number(await one(db, 'select public.hr_hunt_active_set($1, 2)', [A])) !== 0) bad.push('GR-UPDATE CONTROL before the file they play ' + was);
    await db.exec(FILE);
    if (await plays(db, M, A) !== was) bad.push('GR-UPDATE just after the file they play ' + await plays(db, M, A) + ', before it ' + was);
    await later(db);
    if (await plays(db, M, A) !== each(3, 9000) || await shown(db, A) !== each(3, 9000)) bad.push('GR-UPDATE past the horizon they play ' + await plays(db, M, A) + ' and show ' + await shown(db, A));
    if (await plays(db, M, B) !== each(1, DEF)) bad.push('GR-UPDATE an account that never set one plays ' + await plays(db, M, B));
    return bad;
  },
};
const BEFORE = new Set(['update']);   // these start before 4032

const PUT = 'public.hr_gold_reserve_put(uuid,bigint)', LINE = 'public.hr_company_line_set(text,text,uuid)', OPT = 'public.hr_action_set_options(integer,integer,jsonb,uuid)';
const MUTANTS = [
  { name: 'the page shows the default whatever is set', arm: 'one', fn: 'public.hr_hunt_settings_view(uuid,integer)', find: 'where cp.user_id = p_user)', to: 'where false)' },
  { name: 'the settle reads another account\'s', arm: 'party', fn: 'public.hr_hunt_supply_of(uuid,integer,integer)', find: 'where cp.user_id = p_user)', to: 'where cp.gold_floor is not null limit 1)' },
  { name: 'the page\'s limits are not the server\'s', arm: 'words', fn: LINE, find: 'p_value::bigint between ', to: 'p_value::bigint >= 0 or p_value::bigint between ' },
  { name: 'an old page\'s option stays on one loadout', arm: 'old', fn: OPT, find: 'v_set := v_set - ', to: 'v_set := v_set; -- ' },
  { name: 'an old page\'s loadout Save sets the reserve it last read', arm: 'old', fn: OPT, find: "if not p_opts ? 'slots' then", to: 'if true then' },
  { name: 'an old page\'s option sets nothing', arm: 'old', fn: OPT, find: "perform public.hr_gold_reserve_put(v_uid, (v_set->>'gold_floor')::bigint);", to: 'null;' },
  { name: 'a hunt under way takes it at once', arm: 'hold', fn: PUT, find: "and s.hunt_id <> 'mill_cellar'", to: 'and false' },
  { name: 'only the first hero\'s hunt is held', arm: 'hold', fn: PUT, find: 's.user_id = p_user and s.ended_at is null', to: 's.user_id = p_user and s.slot = 0 and s.ended_at is null' },
  { name: 'the same number holds the hunts again', arm: 'hold', fn: PUT, find: 'if p_value is not distinct from', to: 'if false and p_value is not distinct from' },
  { name: 'the merge keeps the lowest', arm: 'merge', file: ['(select max(coalesce((a.options', '(select min(coalesce((a.options'] },
  { name: 'the merge reads loadouts nobody uses', arm: 'merge', file: ['and a.preset in (public.hr_hunt_active_set(ps.user_id, ps.slot),', 'and (true or a.preset in (public.hr_hunt_active_set(ps.user_id, ps.slot),', 'h.ended_at is null))\n                        where', 'h.ended_at is null)))\n                        where'] },
  { name: 'the merge leaves out the loadout an open hunt is on', arm: 'update', file: ['(select h.preset from public.hunt_sessions h where', '(select h.preset from public.hunt_sessions h where false and'] },
  { name: 'the readers move before the merge', arm: 'update', file: (f) => { const at = ['-- ── §2 ', '-- ── §3 ', '-- ── §4 '].map((x) => f.indexOf(x)); return f.slice(0, at[0]) + f.slice(at[1], at[2]) + f.slice(at[0], at[1]) + f.slice(at[2]); } },
  { name: 'the merge leaves out a hero that never set one', arm: 'merge', file: ["public.player_state ps left join public.player_action_sets a", 'public.player_state ps join public.player_action_sets a'] },
];

const run = (db, M, arm) => H.inTx(db, () => ARMS[arm](db, M)).catch((e) => ['THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]);
async function main() {
  const M = await H.loadEdge(H.ROOT), only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  const [{ db }, { db: old }] = [await bootReplay(), await bootReplay({ upTo: LAST })], on = (arm) => (BEFORE.has(arm) ? old : db);
  for (const d of [db, old]) { await H.pinDice(d); await d.query('grant usage on sequence public.hr_test_uuid_seq to hr_engine'); }
  let red = 0;
  if (process.argv.includes('--mutate')) {
    for (const m of MUTANTS.filter((x) => !only || x.arm === only)) {
      let out;
      if (m.file) {
        let bent = typeof m.file === 'function' ? m.file(FILE) : FILE;
        for (let i = 0; i < m.file.length && typeof m.file !== 'function'; i += 2) {
          if (bent.split(m.file[i]).length !== 2) throw new Error('mutant anchor not once in the file: ' + m.file[i]);
          bent = bent.replace(m.file[i], () => m.file[i + 1]);
        }
        if (bent === FILE) throw new Error('mutant changes nothing: ' + m.name);
        const d = on(m.arm), exec = d.exec.bind(d);
        d.exec = (sql) => exec(sql === FILE ? bent : sql);
        try { out = await run(d, M, m.arm); } finally { d.exec = exec; }
      } else {
        const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
        if (def.split(m.find).length !== 2) throw new Error('mutant anchor not once in ' + m.fn);
        await db.exec(def.replace(m.find, () => m.to));
        try { out = await run(db, M, m.arm); } finally { await db.exec(def); }
      }
      if (out.length && !/^THREW/.test(out[0])) console.log(`✓ red: ${m.name} (${out[0].slice(0, 150)})`); else { red++; console.log(`✗ ESCAPED: ${m.name} ${out[0] || ''}`); }
    }
  } else {
    for (const arm of Object.keys(ARMS)) {
      if (only && arm !== only) continue;
      const out = await run(on(arm), M, arm);
      console.log((out.length ? '✗ ' : '✓ ') + arm);
      for (const x of out) { red++; console.log('  ✗ ' + x); }
    }
  }
  console.log('gold-reserve: ' + (red ? red + ' RED' : 'green'));
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error('gold-reserve: HARNESS ' + String(e && e.stack || e).slice(0, 800)); process.exit(2); });
