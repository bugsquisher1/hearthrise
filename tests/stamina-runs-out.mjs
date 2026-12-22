#!/usr/bin/env node
// tests/stamina-runs-out.mjs — A HUNT RUNS TO 0 STAMINA (lane/stamina-keep-out, 2026-12-21; Tyler on "Stamina to keep", the 2 h a hunt left over:
//   "remove it"). supabase/migrations/1480-stamina-keep-out.sql and 1481-stamina-keep-out-hunt-sessions-catalogue.generated.sql took it out of the
//   server, src/core (action-rules.js, combat-sim.js, hunt-spawn.js, member.js) out of the engine.
//
//   node tests/stamina-runs-out.mjs              the guard
//   node tests/stamina-runs-out.mjs --arm=engine one arm
//   node tests/stamina-runs-out.mjs --mutate     every planted defect must turn its arm red
//
// mutant-anchors: supabase/migrations/1480-stamina-keep-out.sql src/core/action-rules.js src/data/hunt-sessions.js
//
//   SR-DATA    no stamina_kept end, no stamina_keep option or limit, in the data or on the replayed chain
//   SR-ENGINE  the one engine, with the browser closed (10 minute windows) and the hunt viewed (90 second windows): a hero whose stored options
//              still carry a stamina_keep pick hunts its whole pool, ends `stamina` with none left, at the same instant on both cuts; a party
//              of two the same
//   SR-PICK    a stamina_keep pick stored before the cut is no setting: the settings the envelope sends carry no keep, another option still
//              saves beside it, and a new pick is refused bad_option
//   SR-SETTLE  the settle refuses a stamina_kept end (bad_end) and takes a stamina end once the pool is spent
//
// ci-step: in-page-8 | Stamina runs out - a hunt uses the whole pool, viewed and closed, and the server keeps none back
// ci-run: node tests/stamina-runs-out.mjs
// ci-run: node tools/mutant-gate.mjs node tests/stamina-runs-out.mjs --mutate
// Exit: 0 green, 1 red, 2 harness.
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { ACTION_SET_OPTIONS, END_ORDER, RESUME_AFTER_END } from '../src/data/hunt-sessions.js';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
const [A] = H.UIDS;
const GROUND = 'meadowbrook_thicket', MIN = 60000;
/* the pick a v0.3.35 hero may still have stored, and a pool that engine would have stopped at that pick (it ended a hunt that set out with more
   than twice the pick) */
const PICK = 30, POOL = PICK * 2 + 20;

async function dataArm(db) {
  const bad = [];
  if (END_ORDER.includes('stamina_kept') || RESUME_AFTER_END.includes('stamina_kept')) bad.push('SR-DATA stamina_kept is still an end in src/data/hunt-sessions.js');
  if (Object.prototype.hasOwnProperty.call(ACTION_SET_OPTIONS, 'stamina_keep')) bad.push('SR-DATA stamina_keep is still an action-set option');
  if ((await q(db, "select 1 from public.hr_hunt_set_options where opt = 'stamina_keep'")).length) bad.push('SR-DATA the server still has the stamina_keep option');
  if ((await q(db, "select 1 from public.hr_hunt_end_reasons where reason = 'stamina_kept'")).length) bad.push('SR-DATA the server still has the stamina_kept end');
  if ((await q(db, "select 1 from public.hr_hunt_limits where key like 'stamina_keep%'")).length) bad.push('SR-DATA the server still has the keep\'s limits');
  const fns = await q(db, "select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%stamina_keep%'");
  if (fns.length) bad.push('SR-DATA a server function still reads the keep: ' + fns.map((r) => r.proname).join(', '));
  return bad;
}

let PLAY = null;
async function engineArm(_db, _M, root = H.ROOT) {
  const bad = [];
  const { loadPlay } = await import('./hunt-core/fixtures/play-ground.mjs');
  const P = root === H.ROOT ? (PLAY || (PLAY = await loadPlay(root))) : await loadPlay(root);
  const play = (windowMs, roles) => {
    const ends = {}; const pools = {};
    P.run(GROUND, 12, roles, { spanMs: (POOL + 10) * MIN, windowMs, leaveTogether: true, bag: () => ({ cooked_shrimp: { loaded: 4000 } }),
      session: { staminaMs: POOL * MIN }, options: () => ({ stamina_keep: PICK }),
      onWindow: (w) => { for (const m of w.members) if (m.hunt.ended && !ends[m.key]) { ends[m.key] = { reason: m.hunt.ended.reason, at: Date.parse(m.hunt.ended.at) }; pools[m.key] = m.hunt.stamina; } } });
    return Object.keys(ends).map((k) => Object.assign({ left: pools[k] === null || pools[k] === undefined ? null : Number(pools[k]) / MIN }, ends[k]));
  };
  const closed = play(600000, ['tank']), viewed = play(90000, ['tank']);
  for (const [path, all] of [['browser closed', closed], ['viewed', viewed]]) {
    const e = all[0];
    if (!e || e.reason !== 'stamina' || !(e.left !== null && e.left < 1)) bad.push(`SR-ENGINE ${path}: a hunt of ${POOL} min with a stored pick of ${PICK} ended ${JSON.stringify(e || null)}`);
  }
  if (!closed[0] || !viewed[0] || closed[0].at !== viewed[0].at || closed[0].reason !== viewed[0].reason) bad.push('SR-ENGINE the end moved with the cut: ' + JSON.stringify(closed) + ' against ' + JSON.stringify(viewed));
  const party = play(600000, ['tank', 'healer']);
  if (party.length !== 2 || party.some((e) => e.reason !== 'stamina' || !(e.left !== null && e.left < 1))) bad.push('SR-ENGINE a party of two did not hunt its pools out: ' + JSON.stringify(party));
  return bad;
}

const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
async function enterAs(db, M, stamina) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await H.character(db, M, A, { level: 8, inv: { cooked_shrimp: 200 }, gold: 50000 });
  await asUser(db, A);
  const e = await one(db, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)`, [GROUND, crypto.randomUUID()]);
  await asUser(db, '');
  if (!e || e.ok !== true) throw new Error('HARNESS the enter answered ' + JSON.stringify(e));
  const inst = await one(db, 'select instance_id from public.hunt_sessions where id = $1', [e.session.id]);
  await db.query(`update public.hunt_sessions set entered_at = date_trunc('second', now()) - interval '21 minutes', hunt_from = date_trunc('second', now()) - interval '20 minutes',
    settled_to = date_trunc('second', now()) - interval '20 minutes', next_swing_at = date_trunc('second', now()) - interval '20 minutes' where id = $1`, [e.session.id]);
  await db.query(`update public.hunt_instances set settled_to = date_trunc('second', now()) - interval '20 minutes', next_swing_at = date_trunc('second', now()) - interval '20 minutes' where id = $1`, [inst]);
  await db.query(`update public.player_state set stamina_ms = $2, stamina_at = date_trunc('second', now()) - interval '20 minutes' where user_id = $1 and slot = 0`, [A, stamina]);
  return { inst, sid: e.session.id };
}
async function settleArm(db, M) {
  const bad = [];
  const { SETTLE_FN } = await import('./cellar-outgrown.mjs');
  /* 30 swings of 2 s spend a minute: a pool of one minute is spent by the window's end, one of four hours is not */
  for (const [reason, pool, want] of [['stamina_kept', 240 * MIN, 'bad_end'], ['stamina', MIN, 'ok']]) {
    bad.push(...await H.inTx(db, async () => {
      const { inst, sid } = await enterAs(db, M, pool);
      await db.query(SETTLE_FN);
      await db.query('grant usage on sequence public.hr_test_uuid_seq to hr_engine');
      const v = await one(db, 'select pg_temp.co_settle($1::uuid, 30, $2)', [inst, reason]);
      const end = await one(db, 'select end_reason from public.hunt_sessions where id = $1', [sid]);
      const got = v && v.ok === true ? (end === reason ? 'ok' : 'ended ' + end) : String(v && v.error);
      return got === want ? [] : [`SR-SETTLE a ${reason} end with ${pool / MIN} min in the pool answered ${JSON.stringify(v).slice(0, 200)}, the session ended ${end}`];
    }));
  }
  return bad;
}
async function pickArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await db.query('update public.hr_hunt_config set enabled = true where id');
    await H.character(db, M, A, { level: 8, inv: {}, gold: 0 });
    const set = await one(db, 'select public.hr_hunt_active_set($1, 0)', [A]);
    await db.query(`insert into public.player_action_sets (user_id, slot, preset, name, slots, options) values ($1, 0, $2, 'Hunt', '[]', '{"stamina_keep": 120}')
      on conflict (user_id, slot, preset) do update set options = player_action_sets.options || '{"stamina_keep": 120}'`, [A, set]);
    const view = await one(db, 'select public.hr_hunt_settings_view($1, 0)', [A]);
    if (!view || Object.prototype.hasOwnProperty.call(view, 'stamina_keep')) bad.push('SR-PICK the settings still send a keep: ' + JSON.stringify(view && view.stamina_keep));
    const pick = async (opts) => {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
      await asUser(db, A);
      const v = await one(db, 'select public.hr_action_set_options(0, $1::int, $2::jsonb, $3::uuid)', [set, JSON.stringify(opts), crypto.randomUUID()]);
      await asUser(db, '');
      return v;
    };
    const floor = await pick({ gold_floor: 500 });
    if (!floor || floor.ok !== true) bad.push('SR-PICK an option beside a stored keep answered ' + JSON.stringify(floor).slice(0, 200));
    const keep = await pick({ stamina_keep: 60 });
    if (!keep || keep.ok === true || keep.error !== 'bad_option') bad.push('SR-PICK a new keep pick answered ' + JSON.stringify(keep).slice(0, 200));
    return bad;
  });
}

const ARMS = { data: dataArm, engine: engineArm, pick: pickArm, settle: settleArm };
const SETTLE = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)';
const VIEW = 'public.hr_hunt_settings_view(uuid,integer)';
const MUTANTS = [
  { name: 'the server still offers the keep', arm: 'data', want: /^SR-DATA the server still has the stamina_keep option/,
    sql: `insert into public.hr_hunt_set_options (opt, kind, limit_key, vals, dflt) values ('stamina_keep', 'limit', 'stamina_keep', null, '120'::jsonb)`,
    undo: `delete from public.hr_hunt_set_options where opt = 'stamina_keep'` },
  { name: 'the engine stops a hunt with stamina left', arm: 'engine', want: /^SR-ENGINE browser closed/,
    src: [['src/core/action-rules.js', '&& !(Number(hs.staminaMs) > 0),', `&& !(Number(hs.staminaMs) > ${PICK} * 60000),`]] },
  { name: 'the view sends the stored keep', arm: 'pick', want: /^SR-PICK the settings still send a keep/, fn: VIEW,
    find: "'gather_share', v_eff->'gather_share', 'gather_inert', true,", replace: "'gather_share', v_eff->'gather_share', 'stamina_keep', v_opt->'stamina_keep', 'gather_inert', true," },
  { name: 'the settle proves a stamina_kept end', arm: 'settle', want: /^SR-SETTLE a stamina_kept end/, fn: SETTLE,
    find: "      when 'stamina' then coalesce(", replace: "      when 'stamina_kept' then true\n      when 'stamina' then coalesce(",
    sql: `insert into public.hr_hunt_end_reasons (reason, ord, resumes) values ('stamina_kept', 99, true);
          alter table public.hunt_sessions drop constraint hunt_sessions_end_reason_check`,
    undo: `delete from public.hr_hunt_end_reasons where reason = 'stamina_kept';
           alter table public.hunt_sessions add constraint hunt_sessions_end_reason_check check (end_reason in (${END_ORDER.map((r) => "'" + r + "'").join(', ')}))` },
];

async function main() {
  const M = await H.loadEdge(H.ROOT);
  const mutate = process.argv.includes('--mutate') || process.argv.includes('--selftest');
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  let db = null;
  if (mutate || only !== 'engine') {
    try { ({ db } = await bootReplay()); await H.pinDice(db); } catch (e) { console.error('stamina-runs-out: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  }
  const run = async (n, root) => { try { return await ARMS[n](db, M, root); } catch (e) { return ['THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; } };
  if (mutate) {
    const { plant } = await import('./hunt-core/fixtures/h1.js');
    const { PLAY_TREES } = await import('./hunt-core/fixtures/play-ground.mjs');
    let escaped = 0;
    for (const m of MUTANTS) {
      let got;
      if (m.src) {
        const p = plant(m.src, PLAY_TREES);
        try { got = await run(m.arm, p.root); } finally { p.done(); }
      } else {
        const def = m.fn ? String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('') : null;
        if (def !== null && def.split(m.find).length !== 2) { console.error('HARNESS: no single ' + m.find); process.exit(2); }
        if (m.sql) await db.exec(m.sql);
        if (def !== null) await db.exec(def.replace(m.find, () => m.replace));
        try { got = await run(m.arm); } finally { if (def !== null) await db.exec(def); if (m.undo) await db.exec(m.undo); }
      }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got[0] || 'every check held').slice(0, 170)}`);
    }
    console.log(`stamina-runs-out --mutate: ${MUTANTS.length - escaped}/${MUTANTS.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = [];
  for (const n of Object.keys(ARMS)) if (!only || n === only) { const got = await run(n); console.log((got.length ? '✗ ' : '✓ ') + n); bad.push(...got); }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? `stamina-runs-out: ${bad.length} FAILED` : 'stamina-runs-out: green');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
