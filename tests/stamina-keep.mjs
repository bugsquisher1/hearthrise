#!/usr/bin/env node
// tests/stamina-keep.mjs — A HUNT LEAVES SOME STAMINA FOR THE PLAYER (lane/playtest-loop, 2026-12-20; playtest loops 8 to 10).
//   src/data/hunt-sessions.js STAMINA_KEEP, src/core/action-rules.js `stamina_kept`, supabase/migrations/1399-stamina-keep.sql.
//
//   node tests/stamina-keep.mjs              the guard
//   node tests/stamina-keep.mjs --arm=engine one arm
//   node tests/stamina-keep.mjs --mutate     every planted defect must turn its arm red
//
// mutant-anchors: supabase/migrations/1399-stamina-keep.sql src/core/action-rules.js src/core/combat-sim.js
//
//   SK-DATA    the server's option, range and end reason are the data's, and stamina_kept is an automatic end
//   SK-ENGINE  the one engine, browser closed and on viewed cuts: a hunt from a full pool comes home with the keep left, at the same instant on
//              10 minute and 90 second windows; one that set out with twice the keep or less plays to nothing; a pick of none keeps none; the
//              party leader's pick is the party's
//   SK-PICK    signed in: the pick is stored and read back by the settings the envelope sends, and a pick past the top is refused
//   SK-PROOF   the settle refuses a stamina_kept end whose pool is over the dial's top, and takes one at it
//
// ci-step: in-page-8 | Stamina kept - a hunt leaves the player some, the pick, the settle proof
// ci-run: node tests/stamina-keep.mjs
// ci-run: node tools/mutant-gate.mjs node tests/stamina-keep.mjs --mutate
// Exit: 0 green, 1 red, 2 harness.
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { STAMINA_KEEP, ACTION_SET_OPTIONS, END_ORDER, RESUME_AFTER_END } from '../src/data/hunt-sessions.js';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
const [A] = H.UIDS;
const GROUND = 'meadowbrook_thicket', MIN = 60000, KEEP = 30;

async function dataArm(db) {
  const bad = [];
  const o = (await q(db, "select kind, limit_key, dflt from public.hr_hunt_set_options where opt = 'stamina_keep'"))[0];
  if (!o || o.kind !== 'limit' || o.limit_key !== 'stamina_keep' || Number(o.dflt) !== STAMINA_KEEP.default) bad.push('SK-DATA the option reads ' + JSON.stringify(o));
  if (ACTION_SET_OPTIONS.stamina_keep.default !== STAMINA_KEEP.default) bad.push('SK-DATA the option\'s default is not STAMINA_KEEP\'s');
  for (const k of ['min', 'max']) {
    const v = Number(await one(db, 'select public.hr_hunt_limit($1)', ['stamina_keep_' + k]));
    if (v !== STAMINA_KEEP[k]) bad.push(`SK-DATA stamina_keep_${k} is ${v}, the data ${STAMINA_KEEP[k]}`);
  }
  const r = (await q(db, "select resumes from public.hr_hunt_end_reasons where reason = 'stamina_kept'"))[0];
  if (!r || r.resumes !== true || !END_ORDER.includes('stamina_kept') || !RESUME_AFTER_END.includes('stamina_kept')) bad.push('SK-DATA stamina_kept is not an automatic end: ' + JSON.stringify(r));
  return bad;
}

let PLAY = null;
async function engineArm(_db, _M, root = H.ROOT) {
  const bad = [];
  const { loadPlay } = await import('./hunt-core/fixtures/play-ground.mjs');
  const P = root === H.ROOT ? (PLAY || (PLAY = await loadPlay(root))) : await loadPlay(root);
  const play = (poolMin, windowMs, picks, roles = ['tank']) => {
    const ends = {}; let pool = null;
    P.run(GROUND, 12, roles, { spanMs: (poolMin + 10) * MIN, windowMs, leaveTogether: true, bag: () => ({ cooked_shrimp: { loaded: 4000 } }),
      session: { staminaMs: poolMin * MIN }, options: (role, seat) => (picks[seat] === null ? {} : { stamina_keep: picks[seat] }),
      onWindow: (w) => { for (const m of w.members) if (m.hunt.ended && !ends[m.key]) { ends[m.key] = { reason: m.hunt.ended.reason, at: Date.parse(m.hunt.ended.at) }; pool = pool ?? m.hunt.stamina; } } });
    const all = Object.values(ends);
    return { end: all[0] || null, all, pool };
  };
  const left = (x) => (x.pool === null ? null : Number(x.pool) / MIN);
  const long = play(KEEP * 2 + 20, 600000, [KEEP]), short = play(KEEP * 2 + 20, 90000, [KEEP]);
  if (!long.end || long.end.reason !== 'stamina_kept' || Math.abs(left(long) - KEEP) > 1) bad.push(`SK-ENGINE a hunt with ${KEEP * 2 + 20} min and ${KEEP} kept ended ${JSON.stringify(long.end)} with ${left(long)} min`);
  if (!long.end || !short.end || long.end.at !== short.end.at || long.end.reason !== short.end.reason) bad.push('SK-ENGINE the end moved with the cut: ' + JSON.stringify(long.end) + ' against ' + JSON.stringify(short.end));
  const small = play(KEEP * 2, 600000, [KEEP]);
  if (!small.end || small.end.reason !== 'stamina' || left(small) > 1) bad.push('SK-ENGINE a hunt that set out with twice the keep did not play it out: ' + JSON.stringify(small.end) + ' with ' + left(small) + ' min');
  const none = play(KEEP * 2 + 20, 600000, [0]);
  if (!none.end || none.end.reason !== 'stamina') bad.push('SK-ENGINE a pick of none ended ' + JSON.stringify(none.end));
  const party = play(KEEP * 2 + 20, 600000, [0, KEEP], ['tank', 'healer']);
  if (party.all.some((e) => e.reason === 'stamina_kept')) bad.push('SK-ENGINE a member\'s pick ended the leader\'s hunt: ' + JSON.stringify(party.all));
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
async function proofArm(db, M) {
  const bad = [];
  const { SETTLE_FN } = await import('./cellar-outgrown.mjs');
  for (const [min, want] of [[STAMINA_KEEP.max + 60, false], [STAMINA_KEEP.max, true]]) {
    bad.push(...await H.inTx(db, async () => {
      const { inst, sid } = await enterAs(db, M, min * MIN);
      await db.query(SETTLE_FN);
      await db.query('grant usage on sequence public.hr_test_uuid_seq to hr_engine');
      const v = await one(db, 'select pg_temp.co_settle($1::uuid, 30, $2)', [inst, 'stamina_kept']);
      const end = await one(db, 'select end_reason from public.hunt_sessions where id = $1', [sid]);
      const took = !!v && v.ok === true && end === 'stamina_kept';
      if (took !== want || (!want && (!v || v.error !== 'end_not_proven'))) return [`SK-PROOF with ${min} min left the settle answered ${JSON.stringify(v).slice(0, 200)}, the session ended ${end}`];
      return [];
    }));
  }
  return bad;
}
async function pickArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await db.query('update public.hr_hunt_config set enabled = true where id');
    await H.character(db, M, A, { level: 8, inv: {}, gold: 0 });
    const pick = async (n) => {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
      await asUser(db, A);
      const set = await one(db, 'select public.hr_hunt_active_set($1, 0)', [A]);
      const v = await one(db, 'select public.hr_action_set_options(0, $1::int, $2::jsonb, $3::uuid)', [set, JSON.stringify({ stamina_keep: n }), crypto.randomUUID()]);
      await asUser(db, '');
      return { v, kept: Number(await one(db, `select public.hr_hunt_settings_view($1, 0)->>'stamina_keep'`, [A])) };
    };
    const one60 = await pick(60);
    if (!one60.v || one60.v.ok !== true || one60.kept !== 60) bad.push('SK-PICK a pick of 60 min answered ' + JSON.stringify(one60).slice(0, 200));
    const over = await pick(STAMINA_KEEP.max + 1);
    if (!over.v || over.v.ok === true || over.kept !== 60) bad.push('SK-PICK a pick past the top answered ' + JSON.stringify(over).slice(0, 200));
    return bad;
  });
}

const ARMS = { data: dataArm, engine: engineArm, pick: pickArm, proof: proofArm };
const SETTLE = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)';
const MUTANTS = [
  { name: 'the proof takes any stamina_kept end', arm: 'proof', want: /^SK-PROOF/, fn: SETTLE, find: "when 'stamina_kept' then coalesce(", replace: "when 'stamina_kept' then true or coalesce(" },
  { name: 'the engine never keeps any', arm: 'engine', want: /^SK-ENGINE a hunt with/, src: [['src/core/action-rules.js', 'stamina_kept: (hs, t) => Number(hs.staminaKeepMs) > 0', 'stamina_kept: (hs, t) => false && Number(hs.staminaKeepMs) > 0']] },
  { name: 'a small pool is never played', arm: 'engine', want: /^SK-ENGINE a hunt that set out/, src: [['src/core/action-rules.js', '\n    && hs.staminaMs + (t - hs.huntFromMs) > 2 * hs.staminaKeepMs', '']] },
  { name: 'any member\'s pick ends it', arm: 'engine', want: /^SK-ENGINE a member/, src: [['src/core/combat-sim.js', 'const keeper = members.find((m) => m.hero.lead === true) || members[0];', 'const keeper = members[members.length - 1];']] },
];

async function main() {
  const M = await H.loadEdge(H.ROOT);
  const mutate = process.argv.includes('--mutate') || process.argv.includes('--selftest');
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  let db = null;
  if (mutate || only !== 'engine') {
    try { ({ db } = await bootReplay()); await H.pinDice(db); } catch (e) { console.error('stamina-keep: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  }
  const run = async (n, root) => { try { return await ARMS[n](db, M, root); } catch (e) { return ['THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; } };
  if (mutate) {
    const { plant } = await import('./hunt-core/fixtures/h1.js');
    const { PLAY_TREES } = await import('./hunt-core/fixtures/play-ground.mjs');
    let escaped = 0;
    for (const m of MUTANTS) {
      let got;
      if (m.fn) {
        const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('');
        if (def.split(m.find).length !== 2) { console.error('HARNESS: no single ' + m.find); process.exit(2); }
        await db.exec(def.replace(m.find, () => m.replace));
        try { got = await run(m.arm); } finally { await db.exec(def); }
      } else {
        const p = plant(m.src, PLAY_TREES);
        try { got = await run(m.arm, p.root); } finally { p.done(); }
      }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got[0] || 'every check held').slice(0, 170)}`);
    }
    console.log(`stamina-keep --mutate: ${MUTANTS.length - escaped}/${MUTANTS.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = [];
  for (const n of Object.keys(ARMS)) if (!only || n === only) { const got = await run(n); console.log((got.length ? '✗ ' : '✓ ') + n); bad.push(...got); }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? `stamina-keep: ${bad.length} FAILED` : 'stamina-keep: green');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
