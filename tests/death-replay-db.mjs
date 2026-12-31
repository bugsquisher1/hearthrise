#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/death-replay-db.mjs — A HERO'S LAST HALF MINUTE IS KEPT, AND TOLD TO THE RIGHT PLAYER AT THE RIGHT TIME
// (supabase/functions/hr-accrue/death-replay.js, supabase/migrations/2700-death-replay.sql, src/core/hunt/death-clip.js)
//
//   node tests/death-replay-db.mjs             the guard: a party on Bold too deep for it, on the replayed chain with the shipped edge
//   node tests/death-replay-db.mjs --fixture   write tests/death-replay.fixture.json, the answer a page gets, which tests/death-replay.mjs plays
//   node tests/death-replay-db.mjs --mutate    every planted defect must turn it RED
//
//   DR-KEPT    ★ the hunt played with the game closed (the world tick) and with it open (the look-ahead's stored save): every death on record has its
//              replay at its own millisecond, with that hero's own fall in it, and the owner's hr_death_replay answers it
//   DR-EARLY   ★ a death the look-ahead already knows and no save has told is not told by the replay either
//   DR-WORTH   ★ a save is never held up: with the replay's door failing, or a database without 2700, the hunt holds every row it holds with it
//   DR-MINE    ★ another account is told no_death, and a page can neither read the table nor write a replay
//   DR-MATE    ★ in a party of two accounts, a mate that dies 25 s later: each is told the clip of its own death and nothing of the other's
//   DR-GONE    ★ a week later the daily prune deletes it, and an old one is not told
//
// mutant-anchors: supabase/functions/hr-accrue/hunt-settle.js supabase/functions/hr-accrue/death-replay.js supabase/migrations/2700-death-replay.sql src/core/hunt/death-clip.js
// ci-step: db-replay-14 | Death replay - the half minute before a hero dies is kept with the game open or closed, told to its own player only, never early
// ci-run: node tests/death-replay-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/death-replay-db.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { isDeepStrictEqual } from 'node:util';
import { HARNESS } from './hunt-sessions-settle.mjs';
import { buildFour, lightSwitches, OWN_FOUR } from './per-player-cost.mjs';
import { bootReplay } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { DANGER_GROUNDS, DEEP, DEPTHS } from '../src/data/danger.js';
import { readClips } from '../src/hunt-view/death-playback.js';

const { ROOT, loadEdge, pinDice, one, q, makeExec, groundsOf } = HARNESS;
const UID = '00000000-0000-4000-8000-00000000d1e0', OTHER = '00000000-0000-4000-8000-00000000d1e1';
const js = JSON.stringify;
const POLL_MS = 16000, FLUSH_MS = 90000, SPAN_MS = 15 * 60000;
/* per-player-cost's Level 50 four on a ground too deep for it, at Depth 33, past the safe ones, where a hero dies */
const SHAPE = { ...OWN_FOUR, hunt: 'krells_hold', level: 70 };

const DEEP_STEP = DANGER_GROUNDS.krells_hold.topStep + DEEP.stepsPerDepth * (33 - DEPTHS);

const claim = (db, uid) => db.query("select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)", [JSON.stringify({ sub: uid, role: 'authenticated' }), uid]);
const ask = async (db, uid, sid) => { await claim(db, uid); await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]); return one(db, 'select public.hr_death_replay($1::uuid)', [sid]); };
const deathsOf = (db, sids) => q(db, `select e.session_id as sid, h.seat, h.instance_id as inst, round(extract(epoch from e.at) * 1000)::bigint::text as ms from public.hunt_session_events e
  join public.hunt_sessions h on h.id = e.session_id where e.type = 'death' and e.session_id = any ($1::uuid[]) order by e.at, h.seat`, [sids]);
const replaysOf = (db) => q(db, 'select died_ms::text as ms, from_ms::text as "from", to_ms::text as "to", length(clip) as bytes from public.death_replays order by died_ms');

async function party(db, M) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('update public.hr_hero_slots set starter = true');
  let times = 0;
  const as = async (uid) => {
    await claim(db, uid);
    if (++times === 2) {   // seated, not yet out: the leader lets the party go past the safe Depths
      const r = await one(db, 'select public.hr_hunt_depth_limit_set(0, 60, $1::uuid)', [crypto.randomUUID()]);
      if (!r || r.ok !== true) throw new Error('the Depth Limit was refused: ' + JSON.stringify(r).slice(0, 200));
    }
  };
  const { slots, sids } = await buildFour(db, M, UID, SHAPE, { as });
  const t = `date_trunc('second', now() - make_interval(secs => ${SPAN_MS / 1000 + 120}))`;
  await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [sids]);
  await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t} from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [sids]);
  await db.query('update public.hunt_instances i set world = null, danger = $2, danger_top = $2 from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])', [sids, DEEP_STEP]);
  return { slots, sids };
}

/* Everything the hunt paid or took, less when it was saved. */
const holdings = async (db, sids) => ({
  heroes: await q(db, 'select slot, level_xp, hp from public.player_state where user_id = $1 order by slot', [UID]),
  skills: await q(db, 'select slot, skill_id, xp from public.player_skills where user_id = $1 order by 1, 2', [UID]),
  bag: await q(db, 'select slot, item_id, qty from public.player_inventory where user_id = $1 order by 1, 2', [UID]),
  gold: await q(db, 'select gold from public.account_wallet where user_id = $1', [UID]),
  ends: await q(db, 'select slot, ended_at, end_reason from public.hunt_sessions where id = any ($1::uuid[]) order by slot', [sids]),
  deaths: await deathsOf(db, sids),
});

/** The party's hunt, `open` (a page polls, the look-ahead on) or closed (the tick saves). `each(at)`: after every step. `late`: the page opens this
    long after the hunt began, the tick having saved up to then, so every later save falls that much later too. */
async function hunt(db, M, { open, late = 0, exec = makeExec(db), each = async () => {} }) {
  const { slots, sids } = await party(db, M);
  const start = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [sids[0]]));
  const kinds = [];
  if (late) kinds.push((await M.HS.settleHunt({ exec, user: UID, slot: slots[0], bucket: null, grounds: groundsOf(M), atMs: start + late, mode: 'tick', minWindowMs: 0 })).outcome);
  for (let now = start + late + (open ? POLL_MS + 37 : FLUSH_MS); now <= start + SPAN_MS; now += open ? POLL_MS : FLUSH_MS) {
    const alive = await q(db, 'select slot from public.hunt_sessions where id = any ($1::uuid[]) and ended_at is null order by slot', [sids]);
    if (!alive.length) break;
    const o = { exec, user: UID, slot: alive[0].slot, bucket: null, grounds: groundsOf(M), atMs: now, budget: M.HS.engineBudget(undefined, () => 0, () => 0, null) };   /* no engine time counted: a busy computer cuts no window short, so two runs save at the same moments */
    const v = await M.HS.settleHunt(open ? { ...o, mode: 'settle', project: true, live: true, poll: true, confirm: true, look: true, minWindowMs: 13000 } : { ...o, mode: 'tick', minWindowMs: 0 });
    kinds.push(v.outcome);
    await each(sids, now);
  }
  return { slots, sids, kinds };
}

export async function suite(M, db) {
  const fails = [];
  const arm = (label, bad, detail = '') => { console.log(`  ${bad ? 'RED' : 'ok '}  ${label}  ${bad || detail}`); if (bad) fails.push(label + ': ' + bad); };
  const inPlace = async (sp, fn) => { await db.query(`savepoint ${sp}`); try { return await fn(); } finally { await db.query(`rollback to savepoint ${sp}`); } };
  const seq = await q(db, 'select last_value::text as v, is_called as c from public.hr_test_uuid_seq');
  const fresh = (fn) => inPlace('way', async () => { await db.query(`select setval('public.hr_test_uuid_seq', $1::bigint, $2::boolean)`, [seq[0].v, seq[0].c]); return fn(); });
  await db.query('begin');
  try {
    await lightSwitches(db);
    const held = {};
    for (const open of [false, true]) {
      const tag = open ? 'open' : 'closed';
      let early = 0, leak = null;
      const each = async (sids) => {
        if (!open || leak) return;
        const known = await replaysOf(db), told = new Set((await deathsOf(db, sids)).map((d) => d.ms));
        const ahead = known.filter((r) => !told.has(r.ms));
        if (!ahead.length) return;
        early += 1;
        for (const sid of sids) { const r = await ask(db, UID, sid); if (r.ok && r.clips.some((c) => ahead.some((a) => a.ms === String(c.at)))) leak = `the replay of ${ahead[0].ms} was answered before its death was`; }
      };
      await fresh(async () => {
        const h = await hunt(db, M, { open, each });
        const deaths = await deathsOf(db, h.sids), kept = await replaysOf(db);
        let bad = deaths.length ? null : 'nobody died: ' + h.kinds.join(' ');
        for (const d of deaths) {
          if (bad) break;
          const r = await ask(db, UID, d.sid);
          if (!r.ok) { bad = `the death of seat ${d.seat} at ${d.ms} answers ${r.error}; kept ${JSON.stringify(kept)}`; break; }
          if (!open && process.argv.includes('--fixture')) writeFileSync(join(ROOT, 'tests/death-replay.fixture.json'), JSON.stringify(r) + '\n');
          const last = deaths.filter((x) => x.sid === d.sid).pop();
          if (String(r.died_ms) !== last.ms) { bad = `the replay is of ${r.died_ms}, the death ${last.ms}`; break; }
          const clips = await readClips(r);
          const seat = (u) => (clips.find((c) => c.heroes[u]) || { heroes: {} }).heroes[u];
          const fall = clips.flatMap((c) => c.events).filter((e) => e.type === 'kill' && String(e.atMs) === last.ms && seat(e.t) && seat(e.t)[0] === d.seat);
          if (fall.length !== 1) bad = `${fall.length} falls of seat ${d.seat} at ${last.ms} in its own replay`;
          const who = r.seats.filter((s) => s.died);
          if (!bad && (who.length !== 1 || who[0].seat !== d.seat || !who[0].mine || !who[0].name)) bad = 'the hero that fell is not named: ' + JSON.stringify(r.seats).slice(0, 200);
          if (!bad && Object.keys(clips[0].heroes).length !== r.seats.length) bad = `${Object.keys(clips[0].heroes).length} heroes in the clip, ${r.seats.length} named`;
          const spare = kept.find((k) => k.bytes > 24000);
          if (!bad && spare) bad = `a replay of ${spare.bytes} bytes`;
        }
        arm('DR-KEPT ' + tag, bad, `${deaths.length} deaths, ${kept.length} replays, ${kept.map((k) => k.bytes + ' B').join(', ')}`);
        held[tag] = { ...await holdings(db, h.sids), answers: h.kinds };
        if (open || !deaths.length) return;

        const sid = deaths[deaths.length - 1].sid;
        const no = await ask(db, OTHER, sid), none = await ask(db, UID, '00000000-0000-4000-8000-00000000dead');
        let wall = no.ok === false && no.error === 'no_death' && none.error === 'no_death' ? null : 'a stranger is told ' + JSON.stringify(no).slice(0, 100);
        for (const role of ['anon', 'authenticated']) for (const sql of ['select 1 from public.death_replays', `select public.hr_death_replay_put('${deaths[0].inst}'::uuid, '[]'::jsonb)`]) {
          await inPlace('role', async () => { await db.query(`set local role ${role}`); try { await db.query(sql); wall = wall || `${role} may: ${sql}`; } catch (e) { if (e.code !== '42501') wall = wall || `${role}: ${e.message}`; } });
          await db.query('reset role');
        }
        arm('DR-MINE', wall, 'a stranger, a page with no hero and a page with one');

        /* a second death, five seconds on, that a stored save holds and no save has told */
        await inPlace('ahead', async () => {
          const next = Number(deaths[deaths.length - 1].ms) + 5000, clip = (await one(db, "select encode(clip, 'base64') from public.death_replays limit 1")).replace(/\n/g, '');
          await db.query('select public.hr_death_replay_put($1::uuid, $2::jsonb)', [deaths[0].inst, JSON.stringify([{ from: next - 30000, to: next + 2000, at: next, clip }])]);
          const r = await ask(db, UID, sid);
          arm('DR-EARLY closed', !r.ok ? 'its own replay went: ' + r.error : r.clips.some((c) => c.at === next) ? 'the death to come is told' : null, 'the next death waits for its save');
        });

        /* another account's hero in the party, dead 25 s after this one: both clips are the engine's own save */
        await inPlace('mate', async () => {
          const d = deaths[deaths.length - 1], at = Number(d.ms), next = at + 25000, mate = h.sids.find((s) => !deaths.some((x) => x.sid === s));
          await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [OTHER]);
          await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'death-replay') on conflict (user_id) do nothing", [OTHER]);
          await claim(db, OTHER);
          const hero = await one(db, 'select public.hr_create_character(0)');
          if (!hero || hero.ok !== true) throw new Error('the mate has no hero: ' + js(hero));
          await db.query("update public.hunt_sessions set user_id = $2, slot = 0, ended_at = to_timestamp($3::numeric / 1000), end_reason = 'died' where id = $1", [mate, OTHER, next]);
          await db.query("insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) select id, user_id, slot, 'death', to_timestamp($2::numeric / 1000), '{}' from public.hunt_sessions where id = $1", [mate, next]);
          const clip = (await one(db, "select encode(clip, 'base64') from public.death_replays limit 1")).replace(/\n/g, '');
          await db.query('select public.hr_death_replay_put($1::uuid, $2::jsonb)', [d.inst, JSON.stringify([{ from: next - 30000, to: next + 2000, at: next, clip }])]);
          const told = [];
          for (const [uid, s, own] of [[UID, d.sid, at], [OTHER, mate, next]]) { const r = await ask(db, uid, s); told.push(r.ok && r.clips.length === 1 && r.clips[0].at === own && r.clips[0].to <= own + 2000 ? null : js(r.ok ? r.clips.map((c) => [c.at - own, c.to - own]) : r)); }
          arm('DR-MATE', told[0] || told[1] ? `the first to die is told ${told[0]}, the second ${told[1]}` : null, 'two deaths 25 s apart, one clip each');
        });

        await inPlace('week', async () => {
          await db.query("update public.death_replays set kept_at = now() - interval '8 days'");
          const old = await ask(db, UID, sid);
          await db.query('select public.hr_hunt_tally_prune()');
          const left = await replaysOf(db);
          arm('DR-GONE', old.error !== 'no_replay' ? 'a replay eight days old is told: ' + JSON.stringify(old).slice(0, 80) : left.length ? 'left: ' + JSON.stringify(left) : null, 'the daily prune took them');
        });
      });
      if (!open) continue;
      /* A death only seconds past a save is saved before any page looks ahead: the saves are moved 30 and 60 s, so one of the three has it deep in a span. */
      const late = [];
      for (const ms of [30000, 60000]) if (!early && !leak) { late.push(ms / 1000); await fresh(() => hunt(db, M, { open, late: ms, each })); }
      arm('DR-EARLY', leak || (early ? null : 'no save was ever stored ahead of its death'), `${early} polls stood on a death not told yet${late.length ? `, the saves ${late.pop()} s later` : ''}`);
    }
    for (const [what, open] of [['the door fails', false], ['the door fails', true]]) {
      await fresh(async () => {
        const plain = makeExec(db);
        let tried = 0;
        const exec = async (text, params) => { if (/hr_death_replay_put/.test(text)) { tried += 1; throw Object.assign(new Error('planted'), { code: tried % 2 ? '42883' : '57014' }); } return plain(text, params); };
        const warn = console.warn; console.warn = () => {};
        try { const h = await hunt(db, M, { open, exec }); const now = { ...await holdings(db, h.sids), answers: h.kinds };
          arm(`DR-WORTH ${what}, ${open ? 'open' : 'closed'}`, !tried ? 'the door was never tried' : isDeepStrictEqual(now, held[open ? 'open' : 'closed']) ? null : 'the hunt holds other rows', `${tried} failed, every row as it was`); } finally { console.warn = warn; }
      });
    }
  } finally { await db.query('rollback'); }
  return { fails };
}

const EDGE = 'supabase/functions/hr-accrue/';
const MUTANTS = [
  ['a closed hunt keeps none', EDGE + 'hunt-settle.js', "if (res.stage !== 'replayed') await keepDeaths(o.exec, plan, p.out);", ''],
  ['a watched hunt keeps none', EDGE + 'hunt-settle.js', '    await keepDeaths(o.exec, plan, p.out);   // that save', '    // that save'],
  ['a failed replay fails the save', EDGE + 'death-replay.js', '  } catch (e) {', '  } catch (e) { throw e;'],
  ['the death is cut off the clip', 'src/core/hunt/death-clip.js', 'to = Math.max(at + 1, Math.min(out.settledTo, at + CLIP_TAIL_MS))', 'to = at - 1'],
  ['a death still to come is told', 'sql', 'and r.died_ms = v_ms', 'and r.died_ms >= v_ms'],
  ["a mate's later death is told", 'sql', 'and r.died_ms = v_ms', 'and r.died_ms between v_ms and v_ms + 30000'],
  ["another account's death is told", 'sql', 'where s.id = p_session and s.user_id = v_uid', 'where s.id = p_session'],
  ['an old one is told', 'sql', " and r.kept_at > now() - interval '7 days'", ''],
];

async function mutate(db, only = '') {
  let survived = 0;
  const sql = readFileSync(join(ROOT, 'supabase/migrations/2700-death-replay.sql'), 'utf8');
  const from = sql.indexOf('create or replace function public.hr_death_replay('), body = sql.slice(from, sql.indexOf('$fn$;', from) + 5);
  for (const [what, path, find, repl] of MUTANTS) {
    if (!what.includes(only)) continue;
    let root = ROOT, tmp = null;
    const src = path === 'sql' ? body : readFileSync(join(ROOT, path), 'utf8');
    if (src.split(find).length !== 2) throw new Error(`${what}: the anchor is not in ${path} once`);
    if (path === 'sql') await db.exec(body.replace(find, repl));
    else {
      tmp = mkdtempSync(join(tmpdir(), 'death-replay-')); root = tmp;
      for (const d of ['src', 'supabase/functions']) cpSync(join(ROOT, d), join(tmp, d), { recursive: true });
      cpSync(join(ROOT, 'package.json'), join(tmp, 'package.json')); symlinkSync(join(ROOT, 'node_modules'), join(tmp, 'node_modules'));
      writeFileSync(join(tmp, path), src.replace(find, repl));
    }
    let r;
    try { r = await suite(await loadEdge(root), db); } catch (e) { r = { fails: ['threw: ' + e.message] }; } finally { if (tmp) rmSync(tmp, { recursive: true, force: true }); if (path === 'sql') await db.exec(body); }
    console.log(`  ${r.fails.length ? 'KILLED  ' : 'SURVIVED'}  ${what}  ${(r.fails[0] || '').slice(0, 160)}`);
    if (!r.fails.length) survived += 1;
  }
  return survived ? 1 : 0;
}

async function main() {
  const { db } = await bootReplay();
  await pinDice(db);
  const w = process.argv.indexOf('--what');
  if (process.argv.includes('--mutate')) return mutate(db, w > 0 ? process.argv[w + 1] : '');
  const r = await suite(await loadEdge(ROOT), db);
  console.log(r.fails.length ? `death-replay-db: ${r.fails.length} RED` : 'death-replay-db: green');
  return r.fails.length ? 1 : 0;
}
if (isMain(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error(e && e.stack || e); process.exit(1); });
