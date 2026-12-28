#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/keep-going.mjs — KEEP GOING: THE CARRY ON PRESS GIVEN IN ADVANCE, OFF BY DEFAULT (lane/keep-going, backend-architect, 2026-12-08;
// Tyler 2026-12-07 KEEP GOING SWITCH). supabase/migrations/1185-keep-going-catalogue.generated.sql, 1186-keep-going.sql,
// 1219-one-hunt-road-pick.sql (the pick reads no party size: one kind of hunt, Tyler 2026-12-12), 1221-keep-going-one-hunt-catalogue.generated.sql,
// src/data/keep-going.js, src/data/company-lines.js, src/session/company-sections.js, src/shell/windows/hunt-after-pane.js, src/shell/hunt-after.js.
//
//   node tests/keep-going.mjs              the guard (the replayed chain, the real engine, the real client modules)
//   node tests/keep-going.mjs --arm=pick   one arm
//   node tests/keep-going.mjs --mutate     every planted defect must turn its arm red (--mutant=<part of a name>)
//
// ci-step: db-replay-14 | Keep going - off by default, both paths, the road's pick twinned, never past the hunting day
// ci-run: node tests/keep-going.mjs
// ci-run: node tools/mutant-gate.mjs node tests/keep-going.mjs --mutate
// ci-run: node tools/mutant-gate.mjs node tools/gen-keep-going.mjs --selftest
// mutant-anchors: supabase/migrations/1186-keep-going.sql supabase/migrations/3392-keep-going-own-records.sql supabase/migrations/1219-one-hunt-road-pick.sql src/session/company-sections.js src/shell/windows/hunt-after-pane.js src/shell/hunt-after.js
//
//   KG-DATA    the server's copy is the data's: tools/gen-keep-going.mjs --check (the ends, the floor, the road and the pick's constants from
//              src/data/keep-going.js and src/shell/hunt-list.js), every refusal of the generator bites, the list never names an end it may not
//   KG-LINES   the line catalogue is one: every COMPANY_LINES word is stored by hr_company_line_set and a word it lacks is refused bad_line;
//              keep_going is off for a new account; a replayed key answers its receipt and writes once
//   KG-PICK    THE TWIN: hr_road_pick / hr_road_next against hunt-list.js recommendation / nextGroundFrom on 600 drawn companies (Levels,
//              pays, the ground left), and hr_keep_going_ground against nextGroundFrom(hunt, adviceOf(cs)) on real heroes read from their
//              own envelopes (alone and in parties, a Level about to come included)
//   KG-OWN     THE PARTY'S OWN HUNTS (3392-keep-going-own-records.sql): hr_road_proven against hunt-list.js provenGround on 600 drawn companies, and real heroes
//              with records of their own: Keep Going names the very ground the list recommends off the one they left, or stays (Tyler 2026-12-25)
//   KG-SAFE    NEVER ONTO HARDER GROUND UNPROVEN (2026-12-27): no step up, by the records or the estimate, without a hunt of ten minutes there or on harder ground
//              with no death in its party, on the same Risk or a higher one (hr_road_safe)
//   KG-CLOSED  BOTH PATHS, THE BROWSER CLOSED: the world tick's engine ends a Mill Cellar hunt `outgrown`. Switch off: nothing starts (GR-81).
//              Switch on: the hero waits (keep, its job untouched), the after-hunt sweep sends it to the end card's next ground (the twin's
//              answer, the client's too), once; that hunt runs on the server with nobody watching and ends on stamina, and nothing
//              goes out again (the hunting day stands)
//   KG-PARTY   a company of two own heroes in one party : the Cellar runs until both outgrow it, whatever the party's rule for a hero
//              that comes home, and both go out together (one instance) to the next ground; a member a leader's end brought home does not go
//              alone when that leader is out of stamina
//   KG-VIEWED  BOTH PATHS, THE HUNT VIEWED: the real client (CharacterSession, the hunt page's press hunt-after-pane.js actAfter, carry-on-intents
//              setCompanyLine) turns the switch on with ONE hr_company_line_set and reads it from the answer's envelope (no second read); the
//              hunt ends while watched, the page reads "heading back out", the sweep runs, the page reads the new hunt and "kept going · ground"
//   KG-NEVER   the switch on: every listed end waits; no end NEVER_KEEP_GOING names ever does; a ground off the road never does
//   KG-SHORT   a full bag after two minutes does not go back to the same ground (it falls back: the job); after half an hour it does; a
//              player who set a job first is left alone (moved_on); a press that never ran falls back ten minutes after the walk home
//
// TRUE CONCURRENCY is not here (PGlite is one backend): two sweeps are serialised by the account's keep key (pg_try_advisory_xact_lock) and
// the house lock order, read under the locks; KG-CLOSED proves a second sweep starts nothing.
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { ownHeroSlots } from './_slots.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
const ROOT = H.ROOT;
const CELLAR = 'mill_cellar', SEWER = 'millrace_sewer', THICKET = 'meadowbrook_thicket', FOOD = 'cooked_shrimp';
const [A] = H.UIDS;
const idem = () => crypto.randomUUID();
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
async function as(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await asUser(db, uid);
  try { return await one(db, sql, params); } finally { await asUser(db, ''); }
}
const openOf = (db, uid) => q(db, 'select slot, hunt_id, instance_id from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [uid]);
const lastOf = (db, uid, slot) => q(db, `select id, hunt_id, end_reason, after_done from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is not null
  order by entered_at desc, id limit 1`, [uid, slot]).then((r) => r[0] || null);
const sweep = (db) => db.query('select public.hr_hunt_after_sweep(50)');
const setLine = (db, uid, line, value, key = idem()) => as(db, uid, 'select public.hr_company_line_set($1, $2, $3::uuid)', [line, value, key]);
const keepOn = (db, uid, on) => setLine(db, uid, 'keep_going', on ? 'on' : 'off');

/* An account's heroes in slots 0..n-1, named, idle, each with some food, a full hunting day. */
const NAMES = ['Wren', 'Bryn', 'Tess', 'Dorn'];
async function heroes(db, uid, n) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query(`insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name`, [uid, NAMES[0]]);
  for (let s = 0; s < n; s++) {
    await asUser(db, uid);
    const c = await one(db, 'select public.hr_create_character($1)', [s]);
    if (!c || c.ok !== true) throw new Error('hero ' + s + ' refused: ' + JSON.stringify(c));
    if (s === 0 && n > 1) await ownHeroSlots((sql, p) => db.query(sql, p), uid, n - 1);
    const named = await as(db, uid, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, NAMES[s], idem()]);
    if (!named || named.ok !== true) throw new Error('hero ' + s + ' name refused: ' + JSON.stringify(named));
  }
  await asUser(db, '');
  await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where user_id = $1", [uid]);
  await db.query('delete from public.player_inventory where user_id = $1', [uid]);
  for (let s = 0; s < n; s++) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, 40)', [uid, s, FOOD]);
}
/* `slot` at Level `lv`, `short` XP under the next Level (0: exactly at it) */
const levelTo = (db, uid, slot, lv, short = 0) => db.query(`update public.player_state set level_xp = public.hr_char_xp_for_level($3) - $4 where user_id = $1 and slot = $2`,
  [uid, slot, short ? lv + 1 : lv, short]);
const enter = (db, uid, slot, hunt) => as(db, uid, 'select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)', [slot, hunt, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
const nowMs = async (db) => Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::text'));
/* Every open hunt of `uid` arrived `minutes` ago with `staminaMs` of stamina from then. */
async function backdate(db, uid, minutes, staminaMs) {
  const t = `date_trunc('second', now() - make_interval(mins => ${Number(minutes)}))`;
  for (const s of await q(db, 'select id, slot, instance_id from public.hunt_sessions where user_id = $1 and ended_at is null', [uid])) {
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [s.id]);
    await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [s.instance_id]);
    await db.query(`update public.player_state set stamina_ms = $3, stamina_at = ${t} where user_id = $1 and slot = $2`, [uid, s.slot, staminaMs]);
  }
}
/* The hunt was played out in one go, so it came home long ago; on live the sweep looks every minute and a hunt home ten minutes is not sent on (1186). */
const justHome = (db, uid) => db.query(`update public.hunt_sessions set after_done = after_done || jsonb_build_object('at', now() - interval '1 minute')
  where user_id = $1 and ended_at is not null and after_done->>'state' = 'keep'`, [uid]);
/* THE WORLD TICK, browser closed: the engine settles every open hunt of `uid` to the database's now, until none is open. */
async function tickUntilHome(db, M, uid) {
  const exec = H.makeExec(db);
  const toMs = await nowMs(db);
  for (let pass = 0; pass < 60; pass++) {
    const open = await openOf(db, uid);
    if (!open.length) return void await justHome(db, uid);
    for (const s of open) {
      const p = await M.HS.readHuntSettle({ exec, user: uid, slot: s.slot, grounds: {}, atMs: toMs }, 'tick');
      if (p.answer) continue;
      const out = await M.HS.proposeHuntSettle(p, p.toMs, 0);
      if (!out.out.accrued) continue;
      const res = await M.HS.commitHuntSettle(exec, { ...out.commit, project: null });
      if (!res || res.ok !== true) throw new Error('the tick refused: ' + JSON.stringify(res).slice(0, 300));
    }
    await db.query(`delete from public.hr_rate_counters where bucket = 'apply'`);
  }
  throw new Error('HARNESS: the tick never brought every hero home: ' + JSON.stringify(await openOf(db, uid)));
}
/* A reading of one hero's envelope as the client's section readers take it (cs.read). */
const envOf = async (db, uid, slot) => one(db, 'select public.hr_state_of($1, $2)', [uid, slot]);
const csOf = (env, slot) => ({ slot, read: (k) => (env && Object.hasOwn(env, k) ? env[k] : undefined) });
/* The client's own answer: the end card's next ground off `hunt` for this hero (back-in-town.js groundOf), or null. */
async function clientNext(db, uid, slot, hunt) {
  const L = await imp('src/shell/hunt-list.js');
  const advice = L.adviceOf(csOf(await envOf(db, uid, slot), slot));
  const row = advice ? L.nextGroundFrom(hunt, advice) : null;
  return row ? row.hunt : null;
}
/* A hunt on `hunt` that `slot` ended two days ago after `min` minutes with nobody dead: the proof hr_road_safe reads (3392). `risk` it stood on (`to` at its end), `deaths` its own,
   `mate` the deaths of another of the account's heroes in the same hunt. */
const TOP = 'muster_barrows';
async function proof(db, uid, slot, hunt = TOP, { min = 60, risk = 'bold', to = risk, deaths = 0, end = 'left', mate = null } = {}) {
  const inst = idem();
  await db.query(`insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values ($1, $2, 'party', now(), now())`, [inst, hunt]);
  for (const [s, seat, died, why] of [[slot, 0, deaths, end], ...(mate === null ? [] : [[slot + 1, 1, mate, 'left']])]) {
    const id = await one(db, `insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
      select $1, $2, $3, $4, $5, t.fin - make_interval(mins => $6), t.fin - make_interval(mins => $6), t.fin, t.fin, t.fin, $7 from (select now() - interval '2 days' as fin) t returning id`, [uid, s, hunt, inst, seat, min, why]);
    await db.query('update public.hunt_sessions set risk_from = $2, risk_end = $3, danger_end = 25 where id = $1', [id, risk, to]);
    await db.query('insert into public.hunt_session_tally (session_id, user_id, slot, kills, deaths) values ($1, $2, $3, 5, $4) on conflict (session_id) do update set deaths = excluded.deaths', [id, uid, s, died]);
  }
}
const serverNext = (db, uid, slot, hunt) => one(db, 'select public.hr_keep_going_ground($1, $2, $3)', [uid, slot, hunt]);

/* A Mill Cellar hero one XP under the exit Level, with a full day: its hunt ends `outgrown` once its rooms are done. Nobody answers their lessons here, so
   the hunt waits half an hour at each door (src/data/cellar-lessons.js LESSON_WAIT_MS): it set out long enough ago for them all. */
const CELLAR_MIN = 200;
async function cellarToExit(db, uid, slot = 0) {
  const exit = Number(await one(db, 'select ends_at_level::text from public.hr_hunt_grounds where hunt_id = $1', [CELLAR]));
  await levelTo(db, uid, slot, exit - 1, 1);
  const r = await enter(db, uid, slot, CELLAR);
  if (!r || r.ok !== true) throw new Error('the Cellar refused: ' + JSON.stringify(r));
  return exit;
}

/* ── KG-DATA ───────────────────────────────────────────────────────────── */
async function dataArm() {
  const bad = [];
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'gen-keep-going.mjs'), '--check'], { encoding: 'utf8', cwd: ROOT });
  if (r.status !== 0) bad.push('KG-DATA the catalogue is not the data\'s: ' + String(r.stderr || r.stdout).trim().slice(0, 200));
  const G = await imp('tools/gen-keep-going.mjs');
  const miss = G.selftestMisses();
  if (miss.length) bad.push('KG-DATA a refusal of the generator does not bite: ' + miss.join(' | '));
  const K = await imp('src/data/keep-going.js');
  const p = K.validateKeepGoing();
  if (p.length) bad.push('KG-DATA the list: ' + p.join('; '));
  if (K.KEEP_GOING.ends.some((e) => K.NEVER_KEEP_GOING.includes(e)) || ['stamina', 'died', 'hours', 'left', 'gold_out'].some((e) => !K.NEVER_KEEP_GOING.includes(e))) {
    bad.push('KG-DATA the hunting day, a death, the hours limit, a Leave or gold gone is not held off the list');
  }
  return bad;
}

/* ── KG-LINES ──────────────────────────────────────────────────────────── */
async function linesArm(db) {
  return H.inTx(db, async () => {
    const bad = [];
    const { COMPANY_LINES } = await imp('src/data/company-lines.js');
    await heroes(db, A, 1);
    const co = (await envOf(db, A, 0)).company;
    if (!co || co.keep_going !== false) bad.push('KG-LINES a new account reads keep_going ' + JSON.stringify(co && co.keep_going));
    for (const [line, values] of Object.entries(COMPANY_LINES)) {
      for (const v of values) {
        const a = await setLine(db, A, line, v);
        if (!a || a.ok !== true || !a.envelopes || !a.envelopes['0']) bad.push(`KG-LINES ${line}=${v} answered ` + JSON.stringify(a).slice(0, 160));
      }
      const no = await setLine(db, A, line, 'sometimes');
      if (!no || no.error !== 'bad_line') bad.push(`KG-LINES ${line}=sometimes answered ` + JSON.stringify(no).slice(0, 160));
    }
    const odd = await setLine(db, A, 'auto_sell', 'on');
    if (!odd || odd.error !== 'bad_line') bad.push('KG-LINES a line the catalogue lacks answered ' + JSON.stringify(odd).slice(0, 160));
    const key = idem();
    const on1 = await setLine(db, A, 'keep_going', 'on', key);
    const on2 = await setLine(db, A, 'keep_going', 'on', key);
    if (!on1 || on1.ok !== true || on1.envelopes['0'].company.keep_going !== true) bad.push('KG-LINES on answered ' + JSON.stringify(on1).slice(0, 200));
    if (!on2 || on2.ok !== true || on2.envelopes) bad.push('KG-LINES a replayed key answered ' + JSON.stringify(on2).slice(0, 200));
    if (Number(await one(db, `select count(*)::text from public.player_intents where user_id = $1 and intent_id = $2`, [A, key])) !== 1) bad.push('KG-LINES the key wrote twice');
    return bad;
  });
}

/* ── KG-PICK ───────────────────────────────────────────────────────────── */
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
async function pickArm(db) {
  const bad = [];
  const L = await imp('src/shell/hunt-list.js');
  const rows = L.huntRows();
  const rnd = rng(1184);
  const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const cases = [];
  for (let i = 0; i < 600; i++) {
    const n = int(0, 4);
    const levels = Array.from({ length: n }, () => (rnd() < 0.08 ? null : int(1, 120)));
    let pays = null;
    if (rnd() < 0.8) {
      pays = {};
      for (const r of rows) if (rnd() < 0.7) pays[r.hunt] = rnd() < 0.3 ? int(900, 1100) : int(-200, 2000);
    }
    cases.push({ levels, pays, hunt: rows[int(0, rows.length - 1)].hunt });
  }
  const got = await q(db, `select (c->>'i')::int as i, public.hr_road_pick(array(select (x #>> '{}')::int from jsonb_array_elements(c->'levels') x), c->'pays') as pick,
      public.hr_road_next(c->>'hunt', public.hr_road_pick(array(select (x #>> '{}')::int from jsonb_array_elements(c->'levels') x), c->'pays'),
                          array(select (x #>> '{}')::int from jsonb_array_elements(c->'levels') x), c->'pays') as next
    from jsonb_array_elements($1::jsonb) c order by 1`, [JSON.stringify(cases.map((c, i) => ({ i, ...c })))]);
  let off = 0;
  for (const g of got) {
    const c = cases[g.i];
    const rec = L.recommendation(c.levels, rows, c.pays);
    const lv = c.levels.filter(Number.isInteger);
    const next = L.nextGroundFrom(c.hunt, { ...rec, levels: lv, pays: c.pays }, rows);
    const want = { hunt: rec.row ? rec.row.hunt : null, said: rec.said, next: next ? next.hunt : null };
    const have = { hunt: g.pick ? g.pick.hunt : null, said: g.pick ? g.pick.said : false, next: g.next || null };
    if (want.hunt !== have.hunt || want.said !== have.said || want.next !== have.next) {
      if (off++ < 3) bad.push('KG-PICK the twin reads ' + JSON.stringify(have) + ', hunt-list.js ' + JSON.stringify(want) + ' for ' + JSON.stringify(c));
    }
  }
  if (off > 3) bad.push(`KG-PICK ${off} of ${cases.length} drawn companies read apart`);
  if (!cases.some((c, i) => got[i] && got[i].next) || !cases.some((c, i) => got[i] && got[i].pick && got[i].pick.said === false)) bad.push('KG-PICK CONTROL: the draw never moved on or never read the road by Level');
  /* KG-OWN: its own hunts, drawn near a tie as often as far from one */
  const L4 = [45, 46, 44, 44], own = [];
  for (let i = 0; i < 600; i++) {
    const n = int(1, 4), base = int(1, 60), levels = i % 6 ? Array.from({ length: n }, () => (rnd() < 0.05 ? null : base + int(0, 3))) : L4;
    const near = rows.filter((r) => r.band[0] <= base + 4 && r.band[1] >= base - 6), usual = near.length ? near[int(0, near.length - 1)].hunt : rows[int(0, rows.length - 1)].hunt;
    const grounds = {};
    for (const r of rows) if (rnd() < 0.7) grounds[r.hunt] = Object.fromEntries(['solo', 'party'].filter(() => rnd() < 0.8).map((k) => [k, { xp_h: rnd() < 0.1 ? 0 : int(90, 110) * 1000, balance_h: int(-3, 3) * 1000, supply_h: 5 }]));
    own.push({ levels, usual, grounds, est: rnd() < 0.7 ? { open: 200, xp: int(80, 112) * 1000, gold: 9000 } : null, party: rnd() < 0.6 });
  }
  const { huntBestsOf } = await imp('src/session/hunt-sections.js');
  const said = await q(db, `select (c->>'i')::int as i, public.hr_road_proven(array(select (x #>> '{}')::int from jsonb_array_elements(c->'levels') x), c->>'usual', c->'est', c->'grounds', (c->>'party')::boolean) as hunt
    from jsonb_array_elements($1::jsonb) c order by 1`, [JSON.stringify(own.map((c, i) => ({ i, ...c })))]);
  const kinds = { none: 0, usual: 0, other: 0 };
  let apart = 0;
  for (const g of said) {
    const c = own[g.i], bests = huntBestsOf({ read: (k) => (k === 'hunt_bests' ? { min_ms: 600000, grounds: c.grounds } : undefined) });
    const p = L.provenGround(c.levels.filter(Number.isInteger), rows, rows.find((r) => r.hunt === c.usual), c.est, bests, c.party), want = p ? p.hunt : null;
    kinds[!want ? 'none' : want === c.usual ? 'usual' : 'other']++;
    if (want !== (g.hunt || null) && apart++ < 3) bad.push('KG-OWN the server names ' + g.hunt + ', hunt-list.js ' + want + ' for ' + JSON.stringify(c));
  }
  if (apart > 3) bad.push(`KG-OWN ${apart} of ${own.length} drawn companies read apart`);
  if (Object.values(kinds).some((n) => n < 30)) bad.push('KG-OWN CONTROL: the draw is one-sided ' + JSON.stringify(kinds));
  /* REAL HEROES, read from their own envelopes: alone at several Levels (one a few XP under its next, so the advice reads it there), and a party */
  await H.inTx(db, async () => {
    await heroes(db, A, 4);
    const pinned = [[0, 4, 10], [1, 9, 10], [2, 15, 40], [3, 33, 0]];
    for (const [s, lv, short] of pinned) await levelTo(db, A, s, lv, short);
    for (const [s] of pinned) await proof(db, A, s);   // the pick alone here: each has hunted the hardest ground without a death (KG-SAFE is the cap)
    const read = async (tag, s, hunt) => {
      const [sv, cl] = [await serverNext(db, A, s, hunt), await clientNext(db, A, s, hunt)];
      if (sv !== cl) bad.push(`KG-PICK ${tag}: hero ${s} off ${hunt}: the server goes to ${sv}, the client says ${cl}`);
      return sv;
    };
    const solo = [];
    for (const [s] of pinned) for (const h of [CELLAR, SEWER, THICKET, 'mosslight_glade']) if (!(s === 0 && h === CELLAR)) solo.push(await read('alone', s, h));
    if (!solo.some(Boolean)) bad.push('KG-PICK CONTROL: no hero alone was sent on');
    /* the bump: hero 1 is ten XP under Level 10, where the Thicket pays enough more than the Sewer, so the advice reads it at 10 (newcomer audit 2026-12-05; at 9 it is null) */
    if ((await read('near', 1, SEWER)) !== THICKET) bad.push('KG-PICK a hero ten XP under Level 10 is not sent on to the Thicket (adviceLevel)');
    /* THE TUTORIAL KEEPS ITS HERO UNTIL ITS EXIT: ten XP under it the page names no other ground. (The server is never asked there: a hunt that keeps going has
       ended by itself, and the Cellar's ends at its exit.) */
    if (await clientNext(db, A, 0, CELLAR) !== null) bad.push('KG-PICK a hero still in the tutorial is sent past it');
    let r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) throw new Error('own invite: ' + JSON.stringify(r));
    r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 3, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) throw new Error('own invite: ' + JSON.stringify(r));
    for (const s of [0, 1, 3]) for (const h of [CELLAR, THICKET, 'wickstead']) await read('party', s, h);
    /* ...and with records of their own: Tyler's numbers, then the estimate's pick paying best */
    const best = (s, hunt, mode, xp, gold) => db.query(`insert into public.hunt_bests (user_id, slot, hunt_id, mode, xp_h, balance_h, xp_session, balance_session) values ($1, $2, $3, $4, $5, $6, gen_random_uuid(), gen_random_uuid())
      on conflict (user_id, slot, hunt_id, mode) do update set xp_h = excluded.xp_h, balance_h = excluded.balance_h`, [A, s, hunt, mode, xp, gold]);
    for (const s of [0, 1, 3]) await levelTo(db, A, s, 44, 0);
    const before = await read('own', 0, 'coppercap_warrens');
    if (before === 'hasks_ford') bad.push('KG-OWN CONTROL: with no records of their own three of 44 already leave Coppercap for Hask\'s Ford');
    for (const [h, xp, gold] of [['coppercap_warrens', 257139, 9969], ['greenfire_smelter', 285634, 16200], ['hasks_ford', 338349, 19607]]) await best(0, h, 'party', xp, gold);
    const at = {};
    for (const h of ['coppercap_warrens', 'greenfire_smelter', 'hasks_ford', 'the_icehouse', CELLAR]) at[h] = await read('own', 0, h);
    if (at.coppercap_warrens !== 'hasks_ford' || at.greenfire_smelter !== 'hasks_ford' || at.hasks_ford !== null) bad.push('KG-OWN his party is not sent to the ground it earned most on: ' + JSON.stringify(at));
    /* a ground closed since (its hr_hunts row gone, its records kept) is never named: the door would refuse it and nobody would hunt */
    await db.query('savepoint closed');
    await db.query(`delete from public.hr_hunts where hunt_id = 'hasks_ford'`);
    const shut = [];
    for (const h of ['coppercap_warrens', 'greenfire_smelter']) shut.push(await serverNext(db, A, 0, h));
    if (shut.includes('hasks_ford')) bad.push('KG-OWN a closed ground is still named: ' + JSON.stringify(shut));
    await db.query('rollback to savepoint closed');
    await best(0, 'greenfire_smelter', 'party', 400000, 30000);
    if ((await read('own', 0, 'coppercap_warrens')) !== 'greenfire_smelter' || (await read('own', 0, 'greenfire_smelter')) !== null) bad.push('KG-OWN the ground that paid most is not kept to');
  });
  return bad;
}

/* ── KG-CLOSED ─────────────────────────────────────────────────────────── */
async function closedArm(db, M) {
  const bad = [];
  /* THE SWITCH OFF: GR-81 stands, no hunt starts by itself */
  await H.inTx(db, async () => {
    await heroes(db, A, 1);
    await cellarToExit(db, A);
    await backdate(db, A, CELLAR_MIN, 36000000);
    await tickUntilHome(db, M, A);
    const last = await lastOf(db, A, 0);
    if (!last || last.end_reason !== 'outgrown') { bad.push('KG-CLOSED HARNESS: the Cellar ended ' + JSON.stringify(last)); return; }
    await sweep(db);
    if ((await openOf(db, A)).length || (last.after_done && last.after_done.state === 'keep')) bad.push('KG-CLOSED with the switch off a hunt started or waited: ' + JSON.stringify([await openOf(db, A), last.after_done]));
  });
  /* THE SWITCH ON, no hunt on harder ground behind it: the Cellar takes nobody past its exit and nothing harder is proven (3392), so it waits in town */
  await H.inTx(db, async () => {
    await heroes(db, A, 1);
    await keepOn(db, A, true);
    await cellarToExit(db, A);
    await backdate(db, A, CELLAR_MIN, 36000000);
    await tickUntilHome(db, M, A);
    await sweep(db);
    const done = (await lastOf(db, A, 0)).after_done;
    if ((await openOf(db, A)).length || !done || done.state !== 'waited') bad.push('KG-CLOSED a hero went out on harder ground nobody proved: ' + JSON.stringify([await openOf(db, A), done]));
  });
  /* THE SWITCH ON, with one */
  await H.inTx(db, async () => {
    await heroes(db, A, 1);
    await proof(db, A, 0);
    const k = await keepOn(db, A, true);
    if (!k || k.ok !== true) { bad.push('KG-CLOSED the switch answered ' + JSON.stringify(k).slice(0, 200)); return; }
    await cellarToExit(db, A);
    await backdate(db, A, CELLAR_MIN, 36000000);
    await tickUntilHome(db, M, A);
    const last = await lastOf(db, A, 0);
    if (!last || last.end_reason !== 'outgrown') { bad.push('KG-CLOSED HARNESS: the Cellar ended ' + JSON.stringify(last)); return; }
    if (!last.after_done || last.after_done.state !== 'keep') bad.push('KG-CLOSED the end did not wait for the press: ' + JSON.stringify(last.after_done));
    if (await one(db, 'select active_kind from public.player_state where user_id = $1 and slot = 0', [A]) !== 'idle') bad.push('KG-CLOSED a waiting hero was put to work');
    const want = await serverNext(db, A, 0, CELLAR), said = await clientNext(db, A, 0, CELLAR);
    if (!want || want === CELLAR || want !== said) bad.push(`KG-CLOSED the next ground: the server ${want}, the client ${said}`);
    await sweep(db);
    const open = await openOf(db, A);
    const done = (await lastOf(db, A, 0)).after_done;
    if (open.length !== 1 || open[0].hunt_id !== want) bad.push('KG-CLOSED the sweep sent ' + JSON.stringify(open) + ', want one hunt on ' + want);
    if (!done || done.state !== 'kept' || done.hunt !== want || done.from !== CELLAR) bad.push('KG-CLOSED the ended hunt reads ' + JSON.stringify(done));
    const rows = Number(await one(db, `select count(*)::text from public.player_ledger where user_id = $1 and intent = 'keep_going' and meta->>'hunt_session' = $2`, [A, last.id]));
    if (rows !== 1) bad.push('KG-CLOSED ' + rows + ' keep_going journal rows, want 1');
    const n0 = Number(await one(db, 'select count(*)::text from public.hunt_sessions where user_id = $1', [A]));
    await sweep(db);
    if (Number(await one(db, 'select count(*)::text from public.hunt_sessions where user_id = $1', [A])) !== n0) bad.push('KG-CLOSED a second sweep started another hunt');
    /* THE KEPT HUNT RUNS WITH NOBODY WATCHING and ends on the hunting day: nothing goes out again */
    await backdate(db, A, 4, 60000);
    await tickUntilHome(db, M, A);
    const end2 = await lastOf(db, A, 0);
    if (!end2 || end2.hunt_id !== want || end2.end_reason !== 'stamina') bad.push('KG-CLOSED the kept hunt ended ' + JSON.stringify(end2));
    await sweep(db);
    if ((await openOf(db, A)).length || (end2 && end2.after_done && end2.after_done.state === 'keep')) bad.push('KG-CLOSED a hunt went out past the hunting day');
  });
  return bad;
}

/* ── KG-SAFE ──────────────────────────────────────────────────────────── */
async function safeArm(db) {
  const bad = [];
  await H.inTx(db, async () => {
    await heroes(db, A, 2);
    for (const s of [0, 1]) await levelTo(db, A, s, 44, 0);
    const best = (hunt, xp) => db.query(`insert into public.hunt_bests (user_id, slot, hunt_id, mode, xp_h, balance_h, xp_session, balance_session) values ($1, 0, $2, 'solo', $3, 20000, gen_random_uuid(), gen_random_uuid())`, [A, hunt, xp]);
    await best('greenfire_smelter', 200000);
    await best('hasks_ford', 400000);
    const from = 'greenfire_smelter', up = 'hasks_ford';
    if (await clientNext(db, A, 0, from) !== up) bad.push('KG-SAFE CONTROL: his records do not name Hask\'s Ford');
    const is = async (what, want, seed) => {
      await db.query('savepoint kg_safe');
      if (seed) await seed();
      const got = await serverNext(db, A, 0, from);
      if (got !== want) bad.push(`KG-SAFE ${what}: Keep Going names ${got}, want ${want}`);
      await db.query('rollback to savepoint kg_safe');
    };
    const ran = (risk) => proof(db, A, 0, from, { risk, deaths: 1 });   // the hunt that just ended here, which is its own ground's proof whatever came of it
    await is('never hunted up there', null);
    await is('hunted there for an hour, nobody dead', up, () => proof(db, A, 0, up));
    await is('hunted harder ground, nobody dead', up, () => proof(db, A, 0, TOP));
    await is('hunted an easier ground only', null, () => proof(db, A, 0, THICKET));
    await is('died there', null, () => proof(db, A, 0, up, { deaths: 1 }));
    await is('died there, then an hour with nobody dead', up, async () => { await proof(db, A, 0, up, { deaths: 1 }); await proof(db, A, 0, up); });
    await is('another of the party died there', null, () => proof(db, A, 0, up, { mate: 1 }));
    await is('the party came home with nobody dead', up, () => proof(db, A, 0, up, { mate: 0 }));
    await is('fell back there', null, () => proof(db, A, 0, up, { end: 'fell_back' }));
    await is('two minutes there', null, () => proof(db, A, 0, up, { min: 2 }));
    await is('Careful there, Bold here', null, async () => { await ran('bold'); await proof(db, A, 0, up, { risk: 'careful' }); });
    await is('turned down to Careful there, Bold here', null, async () => { await ran('bold'); await proof(db, A, 0, up, { risk: 'bold', to: 'careful' }); });
    await is('Bold there, Steady here', up, async () => { await ran('steady'); await proof(db, A, 0, up); });
    await is('another hero\'s hunt', null, () => proof(db, A, 1, up));
    /* the estimate's own step up is held to the same */
    await db.query('delete from public.hunt_bests where user_id = $1', [A]);
    const est = await clientNext(db, A, 0, THICKET);
    if (!est) bad.push('KG-SAFE CONTROL: a Level 44 hero is not advised off the Thicket');
    if (await serverNext(db, A, 0, THICKET) !== null) bad.push('KG-SAFE the estimate moves a hero to ' + est + ', never hunted');
    await proof(db, A, 0, est);
    if (await serverNext(db, A, 0, THICKET) !== est) bad.push('KG-SAFE the estimate no longer moves a hero to a ground hunted without a death');
  });
  return bad;
}

/* ── KG-PARTY ──────────────────────────────────────────────────────────── */
async function partyArm(db, M) {
  const bad = [];
  const two = async (falls) => {
    await heroes(db, A, 2);
    await keepOn(db, A, true);
    await proof(db, A, 0);
    if (falls) await setLine(db, A, 'if_one_falls', falls);
    const exit = Number(await one(db, 'select ends_at_level::text from public.hr_hunt_grounds where hunt_id = $1', [CELLAR]));
    await levelTo(db, A, 0, exit - 1, 1);
    await levelTo(db, A, 1, 1);
    let r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) throw new Error('own invite: ' + JSON.stringify(r));
    r = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [CELLAR, idem()]);
    if (!r || r.ok !== true) throw new Error('party start: ' + JSON.stringify(r));
    await backdate(db, A, CELLAR_MIN, 36000000);
    return one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [A]);
  };
  /* ALL COME HOME: both go out together */
  await H.inTx(db, async () => {
    const party = await two(null);
    await tickUntilHome(db, M, A);
    const [l0, l1] = [await lastOf(db, A, 0), await lastOf(db, A, 1)];
    if (!l0 || l0.end_reason !== 'outgrown' || !l1 || l1.end_reason !== 'outgrown') { bad.push('KG-PARTY HARNESS: the ends ' + JSON.stringify([l0 && l0.end_reason, l1 && l1.end_reason])); return; }
    if (l0.after_done?.state !== 'keep' || l1.after_done?.state !== 'keep') bad.push('KG-PARTY the company did not wait: ' + JSON.stringify([l0.after_done, l1.after_done]));
    const want = await serverNext(db, A, 0, CELLAR), said = await clientNext(db, A, 0, CELLAR);
    if (!want || want !== said) bad.push(`KG-PARTY the next ground: the server ${want}, the client ${said}`);
    await sweep(db);
    const open = await openOf(db, A);
    if (open.length !== 2 || open.some((o) => o.hunt_id !== want || o.instance_id !== party)) bad.push('KG-PARTY the company went out as ' + JSON.stringify(open) + ', want both on ' + want + ' in ' + party);
  });
  /* THE REST HUNT ON: the same, a shared Cellar hunt runs until its last hero outgrows it (src/core/combat-sim.js), so nobody is left behind in it */
  await H.inTx(db, async () => {
    const party = await two('hunt_on');
    await tickUntilHome(db, M, A);
    const [l0, l1] = [await lastOf(db, A, 0), await lastOf(db, A, 1)];
    if (l0?.end_reason !== 'outgrown' || l1?.end_reason !== 'outgrown' || String(l0.ended_at) !== String(l1.ended_at)) bad.push('KG-PARTY (hunt on) the ends ' + JSON.stringify([l0, l1]));
    await sweep(db);
    const open = await openOf(db, A);
    if (open.length !== 2 || open.some((o) => o.hunt_id === CELLAR || o.instance_id !== party)) bad.push('KG-PARTY (hunt on) the company went out as ' + JSON.stringify(open));
  });
  /* THE LEADER OUT OF STAMINA: a member that came home only because the leader did does not go out alone. (A shared Cellar hunt ends for both at once, so the
     two ends are written as the close writes any party's: the leader's own, the member's after it.) */
  await H.inTx(db, async () => {
    await two(null);
    for (const [slot, why] of [[0, 'outgrown'], [1, 'party_member_left']]) {
      const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [A, slot]);
      await db.query("select public.hr_hunt_close($1, $2, now() - interval '1 minute', true)", [sid, why]);
      await db.query('select public.hr_hunt_resume($1, $2, $3, $4, 0)', [A, slot, sid, why]);
    }
    if ((await lastOf(db, A, 1))?.after_done?.state !== 'keep') bad.push('KG-PARTY HARNESS: the member does not wait on the press');
    await db.query('update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1 and slot = 0', [A]);
    await sweep(db);
    const d1 = (await lastOf(db, A, 1)).after_done;
    if ((await openOf(db, A)).length) bad.push('KG-PARTY a member went out alone: ' + JSON.stringify(await openOf(db, A)));
    if (!d1 || d1.keep !== 'alone') bad.push('KG-PARTY the member reads ' + JSON.stringify(d1) + ', want keep: alone');
  });
  return bad;
}

/* ── KG-VIEWED ─────────────────────────────────────────────────────────── */
const CAST = { p_idem: 'uuid', p_slot: 'int', p_line: 'text', p_value: 'text', p_hunt: 'text', p_bag: 'jsonb', p_preset: 'int', p_hours: 'int', p_slots: 'int[]', p_gold: 'bigint' };
function bridge(db, uid) {
  const calls = [];
  const rpc = async (name, args) => {
    calls.push([name, args]);
    if (!/^hr_[a-z0-9_]+$/.test(name)) throw new Error('bridge: ' + name);
    const keys = Object.keys(args || {});
    const sql = 'select public.' + name + '(' + keys.map((k, i) => k + ' => $' + (i + 1) + (CAST[k] ? '::' + CAST[k] : '')).join(', ') + ') as r';
    const vals = keys.map((k) => (CAST[k] === 'jsonb' && args[k] !== null && args[k] !== undefined ? JSON.stringify(args[k]) : args[k]));
    await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
    await asUser(db, uid);
    try { return { ok: true, status: 200, closed: false, body: (await q(db, sql, vals))[0].r }; } finally { await asUser(db, ''); }
  };
  const accrue = async (body) => { calls.push(['hr-accrue', body]); return { ok: false, status: 0, closed: false, error: 'network' }; };
  return { calls, rpc, accrue };
}
async function viewedArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const C = await imp('src/session/character-session.js');
    const CO = await imp('src/session/company-sections.js');
    const P = await imp('src/shell/windows/hunt-after-pane.js');
    const HA = await imp('src/shell/hunt-after.js');
    const HS = await imp('src/session/hunt-sections.js');
    const { huntName } = await imp('src/session/party-sections.js');
    await heroes(db, A, 1);
    await proof(db, A, 0);
    const server = bridge(db, A);
    const cs = new C.CharacterSession({ slot: 0, uid: A, server, setTimer: () => 0, clearTimer: () => {}, viewed: true });
    const account = { server, character: (s) => (s === 0 ? cs : null), characters: () => [cs] };
    await cs.load();
    const co0 = CO.companyPlanOf(cs);
    if (!co0 || co0.keepOn !== false) bad.push('KG-VIEWED a new account\'s switch reads ' + JSON.stringify(co0 && co0.keepOn) + ', want false (off by default)');
    /* THE PRESS on the hunt page: ONE hr_company_line_set, the answer's envelope taken with no second read */
    const before = server.calls.length;
    let sent = null;
    const handled = P.actAfter({ account, character: cs }, 'after-keep', { type: 'click' }, { getAttribute: (k) => (k === 'data-value' ? 'on' : null) }, (fn) => { sent = fn(); });
    await sent;
    const calls = server.calls.slice(before);
    if (!handled || calls.length !== 1 || calls[0][0] !== 'hr_company_line_set' || calls[0][1].p_line !== 'keep_going' || calls[0][1].p_value !== 'on'
        || Object.keys(calls[0][1]).sort().join() !== 'p_idem,p_line,p_value') bad.push('KG-VIEWED the press sent ' + JSON.stringify(calls));
    if (!CO.companyPlanOf(cs) || CO.companyPlanOf(cs).keepOn !== true) bad.push('KG-VIEWED after the press the page reads ' + JSON.stringify(CO.companyPlanOf(cs)));
    if (await one(db, 'select keep_going from public.company_plans where user_id = $1', [A]) !== true) bad.push('KG-VIEWED the server did not store the switch');
    /* the hunt, watched; it ends on the engine (the same settle a watched hunt runs), the page reads it */
    await cellarToExit(db, A);
    await backdate(db, A, CELLAR_MIN, 36000000);
    await cs.load();
    if (!HS.huntOf(cs) || HS.huntOf(cs).ended) { bad.push('KG-VIEWED HARNESS: the viewed hero is not hunting'); return bad; }
    await tickUntilHome(db, M, A);
    await cs.load();
    const ended = HS.huntOf(cs);
    if (!ended || !ended.ended || ended.endReason !== 'outgrown') { bad.push('KG-VIEWED HARNESS: the viewed hunt did not end outgrown: ' + JSON.stringify(ended)); return bad; }
    const name = NAMES[0];
    const wait = HA.afterDoneWords(cs, ended.sessionId, name);
    if (wait !== name + ' is heading back out.') bad.push('KG-VIEWED the page reads ' + JSON.stringify(wait) + ' while the press waits');
    const want = await serverNext(db, A, 0, CELLAR);
    await sweep(db);
    await cs.load();
    const now = HS.huntOf(cs);
    if (!now || now.ended || now.huntId !== want) bad.push('KG-VIEWED after the sweep the page shows ' + JSON.stringify(now && [now.huntId, now.ended]) + ', want ' + want);
    const kept = HA.afterDoneWords(cs, ended.sessionId, name);
    if (kept !== name + ' kept hunting ' + huntName(want) + '.') bad.push('KG-VIEWED the ended hunt reads ' + JSON.stringify(kept));
    return bad;
  });
}

/* ── KG-NEVER ──────────────────────────────────────────────────────────── */
async function neverArm(db) {
  return H.inTx(db, async () => {
    const bad = [];
    const K = await imp('src/data/keep-going.js');
    const { RESUME_AFTER_END } = await imp('src/data/hunt-sessions.js');
    await heroes(db, A, 1);
    await keepOn(db, A, true);
    await levelTo(db, A, 0, 6);
    const offRoad = await one(db, `select g.hunt_id from public.hr_hunt_grounds g where not exists (select 1 from public.hr_road_grounds r where r.hunt_id = g.hunt_id)
      and exists (select 1 from public.hr_hunt_travel t where t.hunt_id = g.hunt_id) order by 1 limit 1`);
    const ends = [...K.KEEP_GOING.ends.map((e) => [e, THICKET, true]), ...K.NEVER_KEEP_GOING.filter((e) => RESUME_AFTER_END.includes(e)).map((e) => [e, THICKET, false])];
    if (offRoad) ends.push(['bag_full', offRoad, false]);
    let i = 0;
    for (const [end, hunt, waits] of ends) {
      i += 1;
      await db.query(`savepoint kg_never`);
      const r = await enter(db, A, 0, THICKET);
      if (!r || r.ok !== true) { bad.push('KG-NEVER HARNESS: enter ' + JSON.stringify(r)); await db.query('rollback to savepoint kg_never'); continue; }
      const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and ended_at is null', [A]);
      await db.query(`update public.hunt_sessions set hunt_id = $2, entered_at = now() - make_interval(hours => 2 + $3), hunt_from = now() - make_interval(hours => 2 + $3) where id = $1`, [sid, hunt, i]);
      await db.query(`select public.hr_hunt_close($1, $2, now() - interval '1 minute', true)`, [sid, end]);
      await db.query('select public.hr_hunt_resume($1, 0, $2, $3, 0)', [A, sid, end]);
      const st = await one(db, `select after_done->>'state' from public.hunt_sessions where id = $1`, [sid]);
      if ((st === 'keep') !== waits) bad.push(`KG-NEVER ${end} on ${hunt} reads ${st}, want ${waits ? 'keep' : 'never keep'}`);
      await db.query('rollback to savepoint kg_never');
    }
    if (!offRoad) bad.push('KG-NEVER CONTROL: no ground off the road to try');
    return bad;
  });
}

/* ── KG-SHORT ──────────────────────────────────────────────────────────── */
async function shortArm(db) {
  return H.inTx(db, async () => {
    const bad = [];
    await heroes(db, A, 1);
    await keepOn(db, A, true);
    await levelTo(db, A, 0, 6);
    /* `mins` the hunt ran, ended `endAgo` minutes ago (`then` runs between the end and the sweep). Answers the hunt's id. */
    const run = async (tag, mins, endAgo, then) => {
      /* the earlier rows' hunts were entered before this one (one transaction: one now()) */
      await db.query(`update public.hunt_sessions set entered_at = entered_at - interval '3 hours', hunt_from = hunt_from - interval '3 hours',
                      ended_at = ended_at - interval '3 hours' where user_id = $1 and ended_at is not null`, [A]);
      await db.query(`update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where user_id = $1`, [A]);
      await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 40) on conflict (user_id, slot, item_id) do update set qty = 40`, [A, FOOD]);
      const r = await enter(db, A, 0, THICKET);
      if (!r || r.ok !== true) throw new Error(tag + ' enter: ' + JSON.stringify(r));
      const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and ended_at is null', [A]);
      await db.query(`update public.hunt_sessions set entered_at = now() - make_interval(mins => $2::int + $3::int + 1), hunt_from = now() - make_interval(mins => $2::int + $3::int) where id = $1`, [sid, mins, endAgo]);
      await db.query(`select public.hr_hunt_close($1, 'bag_full', now() - make_interval(mins => $2::int), true)`, [sid, endAgo]);
      await db.query(`select public.hr_hunt_resume($1, 0, $2, 'bag_full', 0)`, [A, sid]);
      if (then) await then(sid);
      await sweep(db);
      return sid;
    };
    const done = (sid) => one(db, 'select after_done from public.hunt_sessions where id = $1', [sid]);
    const next = await serverNext(db, A, 0, THICKET);
    /* (a) two minutes, back to the same ground: no; what the switch off does (back to the job, here none: it waits), with why it stayed */
    if (next) bad.push('KG-SHORT CONTROL: a Level 6 hero is advised off the Thicket (' + next + '): the floor is not tried');
    const a = await run('short', 2, 1);
    const da = await done(a);
    if ((await openOf(db, A)).length || !da || da.keep !== 'too_short' || da.state !== 'waited') bad.push('KG-SHORT a two-minute hunt reads ' + JSON.stringify([da, await openOf(db, A)]) + ', want waited with keep: too_short');
    await db.query(`update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and ended_at is null`, [A]);
    /* (b) half an hour: it goes out again */
    const b = await run('long', 30, 1);
    const db_ = await done(b), open = await openOf(db, A);
    if (!db_ || db_.state !== 'kept' || open.length !== 1 || open[0].hunt_id !== (next || THICKET)) bad.push('KG-SHORT a half-hour hunt reads ' + JSON.stringify([db_, open]) + ', want kept on ' + (next || THICKET));
    await db.query(`update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and ended_at is null`, [A]);
    /* (c) the player pressed Enter first, inside the minute: their hunt stands, nothing else goes */
    const c = await run('moved', 30, 1, async () => {
      await db.query(`update public.hunt_sessions set entered_at = entered_at - interval '1 hour', hunt_from = hunt_from - interval '1 hour' where user_id = $1 and ended_at is not null`, [A]);
      const r = await enter(db, A, 0, 'wickstead');
      if (!r || r.ok !== true) throw new Error('the player\'s own Enter: ' + JSON.stringify(r));
    });
    const dc = await done(c), openC = await openOf(db, A);
    if (openC.length !== 1 || openC[0].hunt_id !== 'wickstead' || !dc || dc.state !== 'waited' || dc.why !== 'moved_on') bad.push('KG-SHORT a player who moved first reads ' + JSON.stringify([dc, openC]));
    await db.query(`update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and ended_at is null`, [A]);
    /* (d) a press that never ran: ten minutes after the walk home it falls back */
    const d = await run('stale', 30, 12);
    const dd = await done(d);
    if ((await openOf(db, A)).length || !dd || dd.keep !== 'stale') bad.push('KG-SHORT a press that never ran reads ' + JSON.stringify([dd, await openOf(db, A)]));
    return bad;
  });
}

const ARMS = { data: dataArm, lines: linesArm, pick: pickArm, safe: safeArm, closed: closedArm, party: partyArm, viewed: viewedArm, never: neverArm, short: shortArm };

/* ── --mutate: each planted defect must turn its arm red ─────────────── */
const MUTANTS = [
  { name: 'the switch is not read (every account keeps going)', arm: 'closed', want: /KG-CLOSED with the switch off/, fn: 'public.hr_keep_going_holds(uuid,integer,uuid,text)',
    find: 'return coalesce((select c.keep_going from public.company_plans c where c.user_id = p_user), false)', replace: 'return true' },
  { name: 'a stamina end waits on the press', arm: 'never', want: /KG-NEVER stamina/, fn: 'public.hr_keep_going_holds(uuid,integer,uuid,text)',
    find: 'and exists (select 1 from public.hr_keep_going_ends e where e.reason = p_end)', replace: 'and true' },
  { name: 'a ground off the road keeps going', arm: 'never', want: /KG-NEVER bag_full on (?!meadowbrook)/, fn: 'public.hr_keep_going_holds(uuid,integer,uuid,text)',
    find: 'from public.hunt_sessions h join public.hr_road_grounds g on g.hunt_id = h.hunt_id', replace: 'from public.hunt_sessions h' },
  { name: 'the pick\'s tie goes to the lower floor', arm: 'pick', want: /KG-PICK/, fn: 'public.hr_road_pick(integer[],jsonb)',
    find: '>= v_max - r.tie_pm\n     order by g.band_lo desc,', replace: '>= v_max - r.tie_pm\n     order by g.band_lo asc,' },
  { name: 'the near-Level bump is lost', arm: 'pick', want: /KG-PICK (near|alone|party)/, fn: 'public.hr_keep_going_ground(uuid,integer,text)',
    find: '      v_soon := v_level + 1;', replace: '      v_soon := v_level;' },
  { name: 'Keep Going never reads its own hunts', arm: 'pick', want: /KG-(PICK|OWN)/, fn: 'public.hr_keep_going_ground(uuid,integer,text)',
    find: '    if v_proven is not null and found', replace: '    if false and found' },
  { name: 'its own hunts send it down the road', arm: 'pick', want: /KG-(PICK|OWN)/, fn: 'public.hr_keep_going_ground(uuid,integer,text)',
    find: 'where g.hunt_id = v_proven and g.band_lo > v_was.band_lo', replace: 'where g.hunt_id = v_proven' },
  ...[['a harder ground needs no proof (own hunts)', 'and g.band_lo > v_was.band_lo and g.band_lo <= v_safe', 'and g.band_lo > v_was.band_lo'],
    ['a harder ground needs no proof (the estimate)', 'where g.hunt_id = v_proven and g.band_lo <= v_safe)', 'where g.hunt_id = v_proven)']]
    .map(([name, find, replace]) => ({ name, arm: 'safe', want: /KG-SAFE/, fn: 'public.hr_keep_going_ground(uuid,integer,text)', find, replace })),
  ...[['a hunt with a death proves the ground', 't.deaths > 0', 't.deaths > 99'],
    ['only the hero\'s own death counts', 'where o.instance_id = s.instance_id', 'where o.id = s.id'],
    ['falling back proves the ground', "s.end_reason is distinct from 'fell_back'", 'true'],
    ['two minutes prove the ground', '>= public.hr_hunt_best_min()', ">= interval '0'"],
    ['Careful proves Bold', '>= coalesce((select rank from was), 0)', '>= 0'],
    ['the Risk it began on is enough', 'select min(t.rank)', 'select max(t.rank)'],
    ['another hero\'s hunt proves the ground', 'where s.user_id = p_uid and s.slot = p_slot and s.ended_at - s.entered_at', 'where s.user_id = p_uid and s.ended_at - s.entered_at']]
    .map(([name, find, replace]) => ({ name, arm: 'safe', want: /KG-SAFE/, fn: 'public.hr_road_safe(uuid,integer,text)', find, replace })),
  { name: 'a ground past a hero\'s Levels counts by its record', arm: 'pick', want: /KG-OWN/, fn: 'public.hr_road_proven(integer[],text,jsonb,jsonb,boolean)',
    find: 'or (g.band_lo <= lv.lo and lv.top <= g.band_hi))),', replace: 'or true)),' },
  { name: 'a ground closed since is named by its record', arm: 'pick', want: /KG-OWN a closed/, fn: 'public.hr_road_proven(integer[],text,jsonb,jsonb,boolean)',
    find: 'exists (select 1 from public.hr_hunts h where h.hunt_id = g.hunt_id) and', replace: 'true and' },
  { name: 'a lone hero\'s record counts for a party', arm: 'pick', want: /KG-OWN/, fn: 'public.hr_road_proven(integer[],text,jsonb,jsonb,boolean)',
    find: "case when p_party then 'party' else 'solo' end", replace: "'solo'" },
  { name: 'no move: the press goes back to the ground outgrown', arm: 'closed', want: /KG-CLOSED the (sweep sent|ended hunt)/, fn: 'public.hr_keep_going_press(uuid)',
    find: "continue when v_g->>'next' is null or", replace: 'continue when true or' },
  { name: 'a party end goes out alone', arm: 'party', want: /KG-PARTY a member went out alone|KG-PARTY the member reads/, fn: 'public.hr_keep_going_press(uuid)',
    find: '        v_go := array_remove(v_go, (v_x->>\'slot\')::int);\n', replace: '' },
  { name: 'the same-ground floor is gone', arm: 'short', want: /KG-SHORT a two-minute hunt/, fn: 'public.hr_keep_going_press(uuid)',
    find: "'go', v_next is not null or not (v_x->>'short')::boolean,", replace: "'go', true," },
  { name: 'a player who moved first is overruled', arm: 'short', want: /KG-SHORT a player who moved first/, fn: 'public.hr_keep_going_press(uuid)',
    find: 'if v_s.newer or v_s.kind <> \'idle\' then', replace: 'if false then' },
  { name: 'a press that never ran waits forever', arm: 'short', want: /KG-SHORT a press that never ran/, fn: 'public.hr_keep_going_press(uuid)',
    find: "elsif v_s.follows is null or v_s.home_at < now() - interval '10 minutes' then", replace: 'elsif v_s.follows is null then' },
  { name: 'the line verb forgets keep_going', arm: 'lines', want: /KG-LINES keep_going/, fn: 'public.hr_company_line_set(text,text,uuid)',
    find: "\n          or (p_line = 'keep_going' and p_value in ('on', 'off'))", replace: '' },
  { name: 'the section says keep_going under another name', arm: 'viewed', want: /KG-VIEWED a new account/, fn: 'public.hr_company_view(uuid,integer)',
    find: "'keep_going', coalesce(", replace: "'keep_on', coalesce(" },
  { name: 'the settle never marks the end (the switch reads nothing)', arm: 'closed', want: /KG-CLOSED the end did not wait/, fn: 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)',
    find: '  if public.hr_keep_going_holds(p_user, p_slot, p_session, p_end) then', replace: '  if false then' },
  { name: 'the sweep never presses', arm: 'closed', want: /KG-CLOSED the sweep sent/, fn: 'public.hr_hunt_after_sweep(integer)',
    find: "if coalesce((public.hr_keep_going_press(v_u)->>'went')::int, 0) > 0 then v_n := v_n + 1; end if;", replace: 'null;' },
  /* the client: a mutant planted in the file, the arm run in a child (the module cache would keep the unplanted copy) */
  { name: 'the page reads Wear upgrades as Keep going', arm: 'viewed', want: /KG-VIEWED a new account/,
    src: ['src/session/company-sections.js', "keepOn: typeof c.keep_going === 'boolean' ? c.keep_going : null,", 'keepOn: c.wear_upgrades,'] },
  { name: 'the press sends Wear upgrades', arm: 'viewed', want: /KG-VIEWED the press sent/,
    src: ['src/shell/windows/hunt-after-pane.js', "action === 'after-keep' ? 'keep_going' : 'wear_upgrades'", "'wear_upgrades'"] },
  { name: 'a kept hunt says nothing', arm: 'viewed', want: /KG-VIEWED the ended hunt reads/,
    src: ['src/shell/hunt-after.js', "if (d.state === 'kept') return d.hunt ? t('away.done_kept', { name, ground: huntName(d.hunt) }) : '';", "if (d.state === 'kept') return '';"] },
];

async function runArm(db, M, name) {
  try { return await ARMS[name](db, M); } catch (e) { return ['THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; }
}
async function withSrc([file, find, replace], fn) {
  const path = join(ROOT, file);
  const was = readFileSync(path, 'utf8');
  const lf = was.replace(/\r\n/g, '\n');
  if (lf.split(find).length !== 2) throw new Error(`HARNESS: ${file} has no single ${JSON.stringify(find.slice(0, 70))}`);
  writeFileSync(path, lf.replace(find, () => replace));
  try { return await fn(); } finally { writeFileSync(path, was); }
}

async function main() {
  const M = await H.loadEdge(ROOT);
  const mutate = process.argv.includes('--mutate') || process.argv.includes('--selftest');
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  let db = null;
  if (mutate || only !== 'data') {
    try { ({ db } = await bootReplay()); await H.pinDice(db); await db.query('grant usage on sequence public.hr_test_uuid_seq to hr_engine'); }
    catch (e) { console.error('keep-going: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  }
  if (mutate) {
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    let escaped = 0;
    for (const m of list) {
      let got = [];
      if (m.fn) {
        const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('');
        if (def.split(m.find).length !== 2) { console.error(`HARNESS: ${m.fn} has no single ${JSON.stringify(m.find.slice(0, 70))}`); process.exit(2); }
        await db.exec(def.replace(m.find, () => m.replace));
        try { got = await runArm(db, M, m.arm); } finally { await db.exec(def); }
      } else {
        got = await withSrc(m.src, async () => {
          const r = spawnSync(process.execPath, [join(ROOT, 'tests', 'keep-going.mjs'), '--arm=' + m.arm], { encoding: 'utf8', cwd: ROOT, maxBuffer: 1 << 26 });
          return String(r.stdout || '').split('\n').filter((l) => l.startsWith('FAIL  ')).map((l) => l.slice(6));
        });
      }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got[0] || 'every check held').slice(0, 160)}`);
    }
    console.log(escaped ? `keep-going --mutate: ${escaped} ESCAPED` : `keep-going --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = [], ran = [];
  for (const name of Object.keys(ARMS)) {
    if (only && name !== only) continue;
    ran.push(name);
    const got = await runArm(db, M, name);
    console.log((got.length ? '✗ ' : '✓ ') + name);
    bad.push(...got);
  }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? `keep-going: ${bad.length} FAILED` : 'keep-going: green (' + ran.join(', ') + ')');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
