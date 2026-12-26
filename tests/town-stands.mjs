#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/town-stands.mjs — EVERY BODY IN TOWN ON THE SERVER'S STAND, ON A REAL DATABASE.
//
//   node tests/town-stands.mjs            the rules, on the whole replayed chain (PGlite, real PostgreSQL)
//   node tests/town-stands.mjs --load     + the synthetic load: 60 viewers reading every 2 s over 240 bodies
//   node tests/town-stands.mjs --mutate   every planted defect in the migration must turn a rule RED
//
// mutant-anchors: supabase/migrations/2027-01-28-town-stands.sql, supabase/migrations/3225-training-stands-town-stations.generated.sql, supabase/migrations/1358-job-walk.sql, supabase/migrations/1514-death-hearth.sql, supabase/migrations/1653-hidden-hero-doors.sql, supabase/migrations/3226-training-in-its-yard.sql
//
// supabase/migrations/2027-01-28-town-stands.sql proves its contract inside ONE
// transaction (its §6, on every replay). This guard plays it the way the game
// does, call by call on a committed database, as `authenticated`, with the real
// clock between the calls (a cursor from one answer, a change, the next read):
//   TS-1  BROWSER CLOSED: heroes that start a town activity the way the settle does
//         (the activity pointer, nothing else: no keepalive, no publish, no page)
//         are drawn for another player on their own stands of their activity's
//         station, never two on one, and stay there while nobody keeps them alive
//   TS-2  TOWN VIEWED: the viewer is set down on the idle station by its first read
//         (`me`), its steered publish is what others see, its look (name, level, role,
//         outfit) is re-read once a minute, a new activity moves its stand to the
//         station walking from where it stood, hr_town_go takes it to a counter and
//         back, and a work station is refused
//   TS-0  A TOWN ALREADY AT WORK (production refused 2027-01-26-town-stands.sql, 10-26: its
//         self-check assumed an empty town): the migration applies, its self-check included,
//         on a chain where 8 heroes are already gathering and cooking (production's shape),
//         twice, and leaves their 8 notes for the first town read
//   TS-4  THE NEXT CATALOGUE (tools/gen-town-stations.mjs OUT_FILE, today Havora) over a town at
//         work: no body is left on a stand it lacks, the released workers are noted and the
//         next read sets each down on its activity's new station; a second apply moves nobody
//   TS-7  A HERO THAT HIDES leaves the screens it was on once and is listed by no read after that (1653-hidden-hero-doors.sql)
//   TS-9  A BLOCK (2124-who-is-shown.sql): each side leaves the other's screen once, when it is made, and no read after that lists it, until it is lifted
//   TS-8  THE TOWN READ KEEPS ITS PLANS (2220-town-plan-cache.generated.sql, 2221-town-bodies-read.sql): no function a town read calls each
//         time is a SQL body PostgreSQL 17 plans again on every call, and hr_town_bodies_at answers what 1358-job-walk.sql's body answered,
//         over a town of standing, walking, steered, working, hidden, visiting and released bodies, whole, since a cursor, and hero by hero
//   TS-10 A HERO AT A JOB is sent to its whole town, wherever the viewer looks (3130-town-work-walks.sql); prints what 60 of them cost a read
//   TS-11 A HERO IN TRAINING STANDS IN THE YARD (Tyler 2026-12-26, 3226-training-in-its-yard.sql): with no page open each skill's hero is seen at
//         its own station by another player; its page is answered (keepalive, read, publish, a counter and back) as any hero's in town; it stays
//         there when the training ends, and a hero back from a hunt that then trains goes from the gate to the yard; a hunt still takes it out
//   TS-3  OUT AND BACK: a parked hero that starts a hunt is refused a keepalive and is
//         `gone` from a delta read made with the real cursor; when the hunt ends it is
//         set down on the arrival stand; once a cursor is more than the 5 s commit
//         slack past the last change, a delta with nothing changed is empty
//   TS-5  A JOB HAS A BODY (Tyler 2026-12-19: "so the characters don't walk to the stations when gathering/cooking/smithing etc
//         anymore?"; 1358-job-walk.sql): a hero with an open trade job and no page walks to its trade's station from where it stood and
//         another player sees it at work there; leaving the page keeps it; it comes back from a counter; a job that settles stops the work
//         and lets an unseen body go; a new catalogue that lacks its stand notes it again
//   TS-6  THE DEAD COME BACK TO THE HEARTH (owner 2026-12-22; 1514-death-hearth.sql): a party of four loses three heroes at once: the three
//         stand side by side in the first row before the fire, the one who lived comes in at the hunt's arrival; a hero whose browser is closed
//         is set down there by another player's read and is there when its player returns; one with a job walks to it from the Hearth; a hero
//         who died before and left its next hunt alive comes in at the arrival; a second read moves nobody
// --load (the real-town plan's "Measure before L2 ships"): 120 accounts x 2 heroes =
//   240 bodies in ONE instance of a probe town (players raised for the measure), 60
//   viewers each reading every 2 s (30 reads/s) while 12 heroes walk a tick; prints
//   PGlite ms per read (full and delta, p50/p95) and the payload bytes. PGlite is one
//   WASM backend: the reads run one after another, so ms per read is the measure and
//   30 reads/s needs it under ~33 ms.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-24, step "Town stands — every body on its server stand"):
//  THE REAL TOWN'S STANDS (2026-10-25, Tyler: heroes stacked on one tile; L2 of the
//  real-town plan): the SERVER places every body on a stand of its activity's station
//  (2027-01-28-town-stands.sql), one body a stand, in town instances of 60 players,
//  read through a windowed delta (hr_town_view). The catalogue is generated from
//  src/data/world/stations.js and the town map rows (--check is the twin guard, its
//  refusals --selftest: a stand off the map, on a blocked tile, shared, an activity
//  that lands nowhere); the guard plays the verbs on a replayed chain call by call
//  with the real clock: closed-browser workers on their stands, the viewed hero
//  placed, steered, moved and sent to a counter, a hunt out (gone) and back (the
//  arrival), an empty delta. --mutate plants 6 defects in the migration.
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { plantFuelRuns } from './_fuel-runs.mjs';
import { isMain } from './_is-main.mjs';
import { ownHeroSlots } from './_slots.mjs';
import { OUT_FILE as CATALOGUE } from '../tools/gen-town-stations.mjs';

const FILE = '2027-01-28-town-stands.sql';
const U = (i) => '000000c0-0000-4000-a000-7057ff' + String(i).padStart(6, '0');

/* As `authenticated`, each call its OWN transaction (the session's claim, not a transaction's): the real clock moves between calls. */
async function as(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); }
}
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; };
const view = (db, uid, slot, cx, cy, cursor = null, pcx = null, pcy = null, map = 'town_common') =>
  as(db, uid, 'select public.hr_town_view($1, $2, $3, $4, $5, $6, $7)', [slot, map, cx, cy, cursor, pcx, pcy]);

async function people(db, n, slots = [0]) {
  await db.query("insert into public.hr_flags (key, enabled, note) values ('town_presence', true, 'town-stands test') on conflict (key) do update set enabled = true");
  for (let i = 1; i <= n; i++) {
    const uid = U(i);
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
    await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [uid, 'Stand ' + i]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'town-stands test') on conflict (user_id) do nothing", [uid]);
    for (const slot of slots) {
      if (slot > 0) await ownHeroSlots((sql, p) => db.query(sql, p), uid, slot);   // one slot to start (2027-03-25-hero-slots-one.sql)
      const c = await as(db, uid, 'select public.hr_create_character($1)', [slot]);
      if (!c || c.ok !== true) throw new Error('HARNESS: hr_create_character refused: ' + JSON.stringify(c));
    }
  }
  await db.query('delete from public.hr_rate_counters');
}

/* The settle's write: the activity pointer and nothing else (what hr_apply's set_activity / the resume do). */
const work = (db, uid, slot, kind, id) => db.query('update public.player_state set active_kind = $3, active_id = $4 where user_id = $1 and slot = $2', [uid, slot, kind, id]);
const standOf = (db, uid, slot) => db.query('select station_id, stand_no, why, inst, from_x, from_y from public.town_bodies where user_id = $1 and slot = $2', [uid, slot]).then((r) => r.rows[0] || null);
const tileOf = (db, map, station, no) => db.query('select x, y from public.hr_town_stands where map_id = $1 and station_id = $2 and stand_no = $3', [map, station, no]).then((r) => r.rows[0] || null);

/* TS-0: production's shape when the file applies: 7 heroes gathering and 1 cooking (measured read-only, 10-26). */
const LIVE_WORK = [['gather', 'deep_mithril_vein'], ['gather', 'essence_rock'], ['gather', 'iron_rock'], ['gather', 'normal_tree'],
  ['gather', 'rich_coal_rock'], ['gather', 'swordfish_deeps_s'], ['gather', 'yew_tree'], ['artisan', 'cook_shrimp']];
const LIVE_SEED = `do $seed$
declare u uuid; w text[] := array[${LIVE_WORK.map(([k, id]) => `'${k}:${id}'`).join(', ')}]; i int;
begin
  for i in 1..array_length(w, 1) loop
    u := ('000000c1-0000-4000-a000-7057ee' || lpad(i::text, 6, '0'))::uuid;
    insert into auth.users (id) values (u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (u, 'Live ' || i) on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (u, 'town-stands TS-0') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', u::text, true);
    perform public.hr_create_character(0);
    update public.player_state set active_kind = split_part(w[i], ':', 1), active_id = split_part(w[i], ':', 2) where user_id = u and slot = 0;
  end loop;
  perform set_config('request.jwt.claim.sub', '', true);
end $seed$;`;

async function liveTown(patches) {
  const fails = [];
  let db;
  /* up to this file: its §6 plays on the catalogue it was applied over (2027-01-26's seed, as production on 10-26) */
  try { ({ db } = await bootReplay(Object.assign({ seedBefore: new Map([[FILE, LIVE_SEED]]), upTo: FILE }, patches ? { patches } : {}))); }
  catch (e) { if (e && e.harness) throw e; return ['TS-0 the file did not apply on a town already at work: ' + String(e.message).split('\n')[1]]; }
  try {
    const src = (await readFile(join(ROOT, 'supabase/migrations', FILE), 'utf8')).replace(/\r\n/g, '\n');
    try { await db.exec(`begin;\n${src}\ncommit;`); } catch (e) { await db.exec('rollback').catch(() => {}); fails.push('TS-0 a second apply on a town at work refused: ' + e.message); }
    const n = await one(db, "select count(*)::int from public.town_moves where user_id::text like '000000c1-0000-4000-a000-7057ee%'");
    if (n !== LIVE_WORK.length) fails.push('TS-0 the live workers\' notes are not left for the first read: ' + n + ' of ' + LIVE_WORK.length);
  } finally { await db.close().catch(() => {}); }
  return fails;
}

/* TS-4: THE NEXT CATALOGUE OVER A TOWN AT WORK (tools/gen-town-stations.mjs OUT_FILE, production's shape: 8 heroes
   working, each set down on the live catalogue's stands by the town's first read before it applies). A catalogue may
   keep every stand number and only move tiles (2027-01-30: the yards laid out organically, every station at least
   its old count), so half the workers are first put on stand numbers no catalogue has (900+): those bodies hold a
   stand the new catalogue lacks and must be released and, while they work, noted again; the other half stay on
   stands that still exist (production's shape for a tile-only catalogue: held, never released). The next read sets
   every worker down on its activity's station; a second apply of the file changes nothing and passes its own
   self-check. */
const NEXT = CATALOGUE;
const LACKING = LIVE_WORK.filter((_, i) => (i + 1) % 2 === 1).length;
const SEEDED_AND_READ = LIVE_SEED.replace('end $seed$;', `  perform public.hr_town_moves_settle((select map_id from public.hr_town_maps where main), 1000);
  update public.town_bodies set stand_no = 900 + right(user_id::text, 1)::int
   where user_id::text like '000000c1-0000-4000-a000-7057ee%' and station_id is not null and right(user_id::text, 1)::int % 2 = 1;
end $seed$;`);
async function nextCatalogue(patches) {
  const fails = [];
  let db;
  try { ({ db } = await bootReplay(Object.assign({ seedBefore: new Map([[NEXT, SEEDED_AND_READ]]), upTo: NEXT }, patches ? { patches } : {}))); }
  catch (e) { if (e && e.harness) throw e; return ['TS-4 ' + NEXT + ' did not apply on a town at work: ' + String(e.message).split('\n')[1]]; }
  try {
    const live = "user_id::text like '000000c1-0000-4000-a000-7057ee%'";   // TS-0's live workers (LIVE_SEED)
    const dangling = () => one(db, `select count(*)::int from public.town_bodies b where b.${live} and b.station_id is not null
      and not exists (select 1 from public.hr_town_stands s where s.map_id = b.map_id and s.station_id = b.station_id and s.stand_no = b.stand_no)`);
    if (await dangling() !== 0) fails.push('TS-4 a body holds a stand the new catalogue does not have');
    const noted = await one(db, `select count(distinct (user_id, slot))::int from public.town_moves where ${live}`);
    if (noted !== LACKING) fails.push('TS-4 the released workers are not noted for the next read: ' + noted + ' of ' + LACKING);
    await one(db, "select public.hr_town_moves_settle('town_common', 1000)");
    const placed = (await db.query(`select b.station_id, ps.active_kind k, ps.active_id a,
        public.hr_town_station_for('town_common', ps.active_kind, ps.active_id) want
        from public.town_bodies b join public.player_state ps using (user_id, slot) where b.${live}`)).rows;
    const wrong = placed.filter((r) => r.station_id !== r.want);
    if (placed.length !== LIVE_WORK.length || wrong.length) fails.push('TS-4 a worker is not set down on its new station: ' + JSON.stringify(wrong.length ? wrong : placed).slice(0, 300));
    const before = JSON.stringify((await db.query('select user_id, slot, station_id, stand_no, inst from public.town_bodies order by 1, 2')).rows);
    const src = (await readFile(join(ROOT, 'supabase/migrations', NEXT), 'utf8')).replace(/\r\n/g, '\n');
    try { await db.exec(`begin;\n${src}\ncommit;`); } catch (e) { await db.exec('rollback').catch(() => {}); fails.push('TS-4 a second apply refused: ' + e.message); }
    const after = JSON.stringify((await db.query('select user_id, slot, station_id, stand_no, inst from public.town_bodies order by 1, 2')).rows);
    if (before !== after) fails.push('TS-4 a second apply moved a body');
  } finally { await db.close().catch(() => {}); }
  return fails;
}

async function rules(db) {
  const fails = [];
  const fail = (m) => fails.push(m);
  await plantFuelRuns(db);
  await people(db, 6, [0, 1]);
  const V = U(6);   // the viewer: its own account, idle
  /* WHERE TO LOOK: the catalogue's own tiles (the town is whatever the generated catalogue says, today Havora) */
  const firstTile = async (station) => (await db.query("select x, y from public.hr_town_stands where map_id = 'town_common' and station_id = $1 order by stand_no limit 1", [station])).rows[0];
  const W = await firstTile(await one(db, "select public.hr_town_station_for('town_common', 'gather', 'normal_tree')"));
  const I = await firstTile(await one(db, "select station_id from public.hr_town_stations where map_id = 'town_common' and role = 'idle'"));
  const A = await firstTile(await one(db, "select public.hr_town_station_for('town_common', 'combat', 'mill_cellar')"));
  const counter = await one(db, "select station_id from public.hr_town_stations where map_id = 'town_common' and role = 'visit' order by ord limit 1");
  const SX = W.x + 1, SY = W.y;   // the viewer's steered tile, in the woodcutters' view
  // TS-1 BROWSER CLOSED
  for (let i = 1; i <= 5; i++) await work(db, U(i), 0, 'gather', 'normal_tree');
  await view(db, V, 0, W.x, W.y);                    // places the viewer; applies the notes after its read
  const first = await view(db, V, 0, W.x, W.y);
  const ws = (first && first.walkers) || [];
  const workers = ws.filter((w) => [1, 2, 3, 4, 5].some((i) => w.id === U(i)));
  if (workers.length !== 5) fail('TS-1 the viewer sees ' + workers.length + ' of the 5 workers whose browsers are closed: ' + JSON.stringify(first).slice(0, 300));
  const held = await db.query("select station_id, stand_no, count(*) n from public.town_bodies where user_id::text like '000000c0-0000-4000-a000-7057ff%' and station_id is not null group by 1, 2 having count(*) > 1");
  if (held.rows.length) fail('TS-1 two bodies hold one stand: ' + JSON.stringify(held.rows));
  for (const w of workers) {
    const t = await one(db, "select count(*)::int from public.hr_town_stands where map_id = 'town_common' and station_id = $1 and x = $2 and y = $3", [w.station, w.x, w.y]);
    const want = await one(db, "select public.hr_town_station_for('town_common', 'gather', 'normal_tree')");
    if (t !== 1 || w.station !== want || w.work !== true) fail('TS-1 a worker is not drawn working on a stand of its station ' + want + ': ' + JSON.stringify(w));
  }
  if (await one(db, "select count(*)::int from public.town_seen s where s.user_id::text like '000000c0-0000-4000-a000-7057ff%' and s.user_id <> $1", [V]) !== 0
      || await one(db, "select count(*)::int from public.town_positions p where p.user_id::text like '000000c0-0000-4000-a000-7057ff%' and p.user_id <> $1", [V]) !== 0)
    fail('TS-1 CONTROL: a worker had a keepalive or a publish');
  // TS-2 TOWN VIEWED
  const me = first && first.me;
  const idle = await one(db, "select station_id from public.hr_town_stations where map_id = 'town_common' and role = 'idle'");
  if (!me || me.station !== idle || !Array.isArray(me.at)) fail('TS-2 the idle viewer is not on the idle station: ' + JSON.stringify(me));
  const pub = await as(db, V, "select public.hr_town_move(0, 'town_common', $1, $2, $1, $2, 's')", [SX, SY]);
  if (!pub || pub.stamped !== true) fail('TS-2 the viewer\'s publish was refused: ' + JSON.stringify(pub));
  const seen = await view(db, U(1), 0, W.x, W.y);
  const vw = seen && (seen.walkers || []).find((w) => w.id === V && w.slot === 0);
  if (!vw || vw.x !== SX || vw.y !== SY) fail('TS-2 another player does not see the viewer on its steered tile: ' + JSON.stringify(vw));
  /* a walker's LOOK (name, level, role, outfit) is read once a minute, not every read: a rename shows after it */
  await db.query("update public.profiles set display_name = 'Renamed Six' where id = $1", [V]);
  const cached = await view(db, U(1), 0, W.x, W.y);
  const cw = cached && (cached.walkers || []).find((w) => w.id === V && w.slot === 0);
  await db.query("update public.town_bodies set look_at = now() - interval '61 seconds' where user_id = $1", [V]);
  const fresh = await view(db, U(1), 0, W.x, W.y);
  const fw = fresh && (fresh.walkers || []).find((w) => w.id === V && w.slot === 0);
  if (!cw || cw.name !== 'Stand 6' || !fw || fw.name !== 'Renamed Six')
    fail('TS-2 a walker\'s look is not the minute-old one, then the new one: ' + JSON.stringify(cw && cw.name) + ' then ' + JSON.stringify(fw && fw.name));
  /* the Great Hearth's fuel run: it retired with the old Inner Flame skill (1162-1166) and the hosting machinery is inert until its own
     retirement, so its catalogue rows and the Hearth's host are the fixture's (tests/_fuel-runs.mjs, planted above) */
  await work(db, V, 0, 'artisan', 'fuel_bones');
  const moved = await view(db, V, 0, W.x, W.y);      // its own pending change first: `me` is its new stand at once
  const cook = await one(db, "select public.hr_town_station_for('town_common', 'artisan', 'fuel_bones')");
  const vb = await standOf(db, V, 0);
  if (!moved.me || moved.me.station !== cook || moved.me.work !== true || !vb || vb.from_x !== SX || vb.from_y !== SY)
    fail('TS-2 a new activity did not move the viewer\'s stand to ' + cook + ' walking from where it stood: ' + JSON.stringify(moved.me) + ' ' + JSON.stringify(vb));
  const go = await as(db, V, 'select public.hr_town_go(0, $1)', [counter]);
  const back = await as(db, V, 'select public.hr_town_go(0, null)');
  const refused = await as(db, V, "select public.hr_town_go(0, $1)", [cook]);
  if (!go || !go.me || go.me.station !== counter || !back || !back.me || back.me.station !== cook || !refused || refused.error !== 'unknown_station')
    fail('TS-2 hr_town_go: counter ' + JSON.stringify(go && go.me) + ', back ' + JSON.stringify(back && back.me) + ', a work station ' + JSON.stringify(refused));
  // TS-3 OUT AND BACK (a parked hero: U(1) slot 1, idle, kept alive by hr_town_here)
  const P = U(1);
  const here = await as(db, P, "select public.hr_town_here(array[1], 'town_common')");
  if (!here || !here.me || !here.me['1'] || here.me['1'].station !== idle) fail('TS-3 a parked idle hero is not on the idle station: ' + JSON.stringify(here));
  const c1 = await view(db, V, 0, I.x, I.y);          // the viewer looks at the square, where the parked hero stands
  const inst = await one(db, 'select gen_random_uuid()');
  await db.query("insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values ($1, 'mill_cellar', now(), now())", [inst]);
  await db.query("insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (gen_random_uuid(), $1, 1, 'mill_cellar', now(), now(), now(), now(), $2)", [P, inst]);
  await db.query("select public.hr_hunt_point($1, 1, 'mill_cellar')", [P]);
  /* the account's one keepalive (1183-presence-batch.sql): the hunter is refused alone, its idle other hero stands */
  const refusedHere = await as(db, P, "select public.hr_town_here(array[0, 1], 'town_common')");
  if (!refusedHere || refusedHere.ok !== true || !refusedHere.refused || refusedHere.refused['1'] !== 'hunting' || refusedHere.me['1'] !== undefined || !refusedHere.me['0'])
    fail('TS-3 a hunting hero was answered present, or refused its account\'s other hero: ' + JSON.stringify(refusedHere));
  await view(db, V, 0, I.x, I.y, c1.cursor, I.x, I.y);   // applies the hunt-start note after its read
  const c2 = await view(db, V, 0, I.x, I.y, c1.cursor, I.x, I.y);
  if (!c2 || c2.full !== false || !(c2.gone || []).some((g) => g.id === P && g.slot === 1)) fail('TS-3 the hunter is not gone from a delta read: ' + JSON.stringify(c2).slice(0, 300));
  await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and slot = 1 and ended_at is null", [P]);
  await db.query('select public.hr_hunt_point($1, 1, null)', [P]);
  const home = await as(db, P, "select public.hr_town_here(array[1], 'town_common')");
  const arrive = await one(db, "select public.hr_town_station_for('town_common', 'combat', 'mill_cellar')");
  if (!home || !home.me || !home.me['1'] || home.me['1'].station !== arrive) fail('TS-3 back from its hunt the hero is not on the arrival (' + arrive + '): ' + JSON.stringify(home));
  const c3 = await view(db, V, 0, A.x, A.y, c2.cursor, I.x, I.y);   // ...then pans to the gate
  if (!(c3.walkers || []).some((w) => w.id === P && w.slot === 1)) fail('TS-3 the hero back from its hunt is not in the next delta: ' + JSON.stringify(c3).slice(0, 300));
  await new Promise((r) => setTimeout(r, 6000));      // past the commit slack: nothing changed since c3
  for (let i = 1; i <= 5; i++) await as(db, U(i), "select public.hr_town_here(array[0], 'town_common')");   // keepalives move nothing
  await as(db, P, "select public.hr_town_here(array[1], 'town_common')");
  /* a cursor re-reads what changed in the 5 s slack before it (commit order), so the read after the next one is the empty one */
  const c4 = await view(db, V, 0, A.x, A.y, c3.cursor, A.x, A.y);
  const c5 = await view(db, V, 0, A.x, A.y, c4.cursor, A.x, A.y);
  if (!c5 || c5.full !== false || (c5.walkers || []).length || (c5.gone || []).length) fail('TS-3 a delta six seconds after the last change is not empty: ' + JSON.stringify(c5).slice(0, 300));
  return fails;
}

/* TS-5: THE TRADE JOBS' BODIES. The job rows are the server's own shape (1073-k1-job-slice.sql), opened and settled as its verbs do. */
async function jobs(db) {
  const fails = [], fail = (m) => fails.push('TS-5 ' + m);
  await people(db, 4);
  const V = U(4), idle = await one(db, "select station_id from public.hr_town_stations where map_id = 'town_common' and role = 'idle'");
  const open = (uid, trade) => db.query(`insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
    select $1::uuid, 0, gen_random_uuid(), r.recipe, r.kind, r.trade, r.face, r.band, r.rung, 1, 1, 0, r.inputs, '{}'::jsonb, 1, now(), now() + interval '1 hour'
      from public.hr_trade_recipes r where r.trade = $2 order by r.recipe limit 1`, [uid, trade]);
  const notes = (uid) => one(db, 'select count(*)::int from public.town_moves where user_id = $1', [uid]);
  const WANT = [['cooking', 'tavern_kitchen'], ['smithing', 'smithy_forges'], ['mining', 'mine']];
  await as(db, U(1), "select public.hr_town_here(array[0], 'town_common')");   // the cook stood on the square first
  const square = await standOf(db, U(1), 0);
  if (!square || square.station_id !== idle) fail('CONTROL: an idle hero is not on the square: ' + JSON.stringify(square));
  for (const [i, [trade, station]] of WANT.entries()) {
    const W = U(i + 1);
    await open(W, trade);
    if (await notes(W) !== 1) fail('a job that opened is not noted once: ' + trade);
    await db.query('delete from public.town_seen where user_id = $1', [W]);   // no page
    const at = await tileOf(db, 'town_common', station, 1);
    await view(db, V, 0, at.x, at.y);
    const seen = await view(db, V, 0, at.x, at.y);
    const w = ((seen && seen.walkers) || []).find((x) => x.id === W);
    if (!w || w.station !== station || w.work !== true) fail('another player does not see the ' + trade + ' job worked at the ' + station + ': ' + JSON.stringify(w));
  }
  const cook = await standOf(db, U(1), 0), from = square && await tileOf(db, 'town_common', square.station_id, square.stand_no);
  if (!cook || !from || cook.from_x !== from.x || cook.from_y !== from.y) fail('the cook did not walk from where it stood: ' + JSON.stringify([cook, from]));
  await as(db, U(1), "select public.hr_town_move(0, null, null, null, null, null, null)");
  const left = await standOf(db, U(1), 0);
  if (!left || left.station_id !== 'tavern_kitchen') fail('closing the page took the cook off its job: ' + JSON.stringify(left));
  const counter = await one(db, "select station_id from public.hr_town_stations where map_id = 'town_common' and role = 'visit' order by ord limit 1");
  await as(db, U(1), 'select public.hr_town_go(0, $1)', [counter]);
  const back = await as(db, U(1), 'select public.hr_town_go(0, null)');
  if (!back || !back.me || back.me.station !== 'tavern_kitchen' || back.me.work !== true) fail('back from a counter the cook is not at its job: ' + JSON.stringify(back));
  /* a catalogue that lacks its stand releases it and notes it again while the job is open */
  await db.query('update public.town_bodies set stand_no = 901 where user_id = $1', [U(2)]);
  const src = (await readFile(join(ROOT, 'supabase/migrations', NEXT), 'utf8')).replace(/\r\n/g, '\n');
  await db.exec('begin;\n' + src + '\ncommit;');
  if (await notes(U(2)) !== 1) fail('a job\'s released hero is not noted for the next read');
  /* it settles: the work stops where it stands, and with no page the stand is free again */
  await db.query("update public.trade_jobs set settled_at = now(), end_reason = 'done', result = '{}'::jsonb where user_id = $1 and settled_at is null", [U(3)]);
  await one(db, "select public.hr_town_moves_settle('town_common', 1000)");
  const done = await standOf(db, U(3), 0);
  /* it stands idle where it worked until the next placement finds no page and frees the stand ('gone') */
  if (!done || !(done.why === 'gone' || (done.why === 'idle' && done.station_id === 'mine')) || await one(db, 'select public.hr_town_live($1, 0)', [U(3)]) !== false) fail('a settled job still holds its hero at work: ' + JSON.stringify(done));
  return fails;
}

/* TS-6: THE DEAD COME BACK TO THE HEARTH. A hunt opens and ends in the session's own shape (TS-3's), each end and its note committed before a read. */
async function deaths(db) {
  const fails = [], fail = (m) => fails.push('TS-6 ' + m);
  await people(db, 7);
  const V = U(7), HUNT = 'mill_cellar';
  const idle = await one(db, "select station_id from public.hr_town_stations where map_id = 'town_common' and role = 'idle'");
  const arrive = await one(db, "select public.hr_town_station_for('town_common', 'combat', $1)", [HUNT]);
  if (!idle || !arrive || idle === arrive) fail('CONTROL: the arrival is the idle station: ' + arrive);
  const fire = await tileOf(db, 'town_common', idle, 1);
  const out = async (uids) => {
    const inst = await one(db, 'select gen_random_uuid()');
    await db.query('insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values ($1, $2, now(), now())', [inst, HUNT]);
    for (const u of uids) {
      await db.query('insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (gen_random_uuid(), $1, 0, $2, now(), now(), now(), now(), $3)', [u, HUNT, inst]);
      await db.query('select public.hr_hunt_point($1, 0, $2)', [u, HUNT]);
    }
    await one(db, "select public.hr_town_moves_settle('town_common', 1000)");   // the town reads them out
  };
  const end = async (uid, why) => {
    await db.query('update public.hunt_sessions set ended_at = now(), end_reason = $2 where user_id = $1 and slot = 0 and ended_at is null', [uid, why]);
    await db.query('select public.hr_hunt_point($1, 0, null)', [uid]);
  };
  const here = async (uid) => { const a = await as(db, uid, "select public.hr_town_here(array[0], 'town_common')"); return a && a.me && a.me['0']; };
  /* THE TOWN VIEWED: three of four die in one hunt; each page asks for its own hero */
  await out([1, 2, 3, 4].map(U));
  for (const i of [1, 2, 3]) await end(U(i), 'died');
  await end(U(4), 'party_member_died');
  const at = [];
  for (const i of [1, 2, 3, 4]) at.push(await here(U(i)));
  if (at.slice(0, 3).some((m) => !m || m.station !== idle)) fail('a hero who died is not at the Hearth (' + idle + '): ' + JSON.stringify(at));
  if (!at[3] || at[3].station !== arrive) fail('the one who lived does not come in at the arrival (' + arrive + '): ' + JSON.stringify(at[3]));
  const stands = [];
  for (const i of [1, 2, 3]) { const b = await standOf(db, U(i), 0); stands.push(b && b.stand_no); }
  if (stands.slice().sort().join() !== '1,2,3') fail('three dead at once are not side by side on the first stands: ' + JSON.stringify(stands));
  const seen = await view(db, V, 0, fire.x, fire.y);
  const drawn = ((seen && seen.walkers) || []).filter((w) => [1, 2, 3].some((i) => w.id === U(i)) && w.station === idle);
  if (drawn.length !== 3) fail('another player at the fire sees ' + drawn.length + ' of the 3');
  const before = JSON.stringify((await db.query('select user_id, station_id, stand_no from public.town_bodies order by 1')).rows);
  await one(db, "select public.hr_town_moves_settle('town_common', 1000)");
  if (JSON.stringify((await db.query('select user_id, station_id, stand_no from public.town_bodies order by 1')).rows) !== before) fail('a second read moved a body');
  /* THE BROWSER CLOSED: no keepalive, no publish; another player's read applies the note, and the player comes back later */
  await out([U(5)]);
  await db.query('delete from public.town_seen where user_id = $1', [U(5)]);
  await end(U(5), 'died');
  await view(db, V, 0, fire.x, fire.y); await view(db, V, 0, fire.x, fire.y);
  if (await one(db, 'select count(*)::int from public.town_moves where user_id = $1', [U(5)]) !== 0) fail('CONTROL: the closed browser\'s note was not read');
  const closed = await standOf(db, U(5), 0);
  if (closed && closed.station_id && closed.station_id !== idle) fail('a hero who died with its browser closed was set down at ' + closed.station_id);
  const back = await here(U(5));
  if (!back || back.station !== idle) fail('back after a death with the browser closed the hero is not at the Hearth: ' + JSON.stringify(back));
  /* ITS WORK RESUMES: it walks there from the Hearth */
  await out([U(6)]);
  await end(U(6), 'died');
  await db.query(`insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
    select $1::uuid, 0, gen_random_uuid(), r.recipe, r.kind, r.trade, r.face, r.band, r.rung, 1, 1, 0, r.inputs, '{}'::jsonb, 1, now(), now() + interval '1 hour'
      from public.hr_trade_recipes r where r.trade = 'cooking' order by r.recipe limit 1`, [U(6)]);
  await one(db, "select public.hr_town_moves_settle('town_common', 1000)");
  const cook = await standOf(db, U(6), 0);
  const fromIdle = cook && await one(db, "select count(*)::int from public.hr_town_stands where map_id = 'town_common' and station_id = $1 and x = $2 and y = $3", [idle, cook.from_x, cook.from_y]);
  if (!cook || cook.station_id !== 'tavern_kitchen' || fromIdle !== 1) fail('a dead hero with a job does not walk to it from the Hearth: ' + JSON.stringify(cook));
  /* ITS NEXT HUNT, LEFT ALIVE: the newest end is the one read */
  await out([U(1)]);
  await end(U(1), 'left');
  const alive = await here(U(1));
  if (!alive || alive.station !== arrive) fail('a hero who left alive after an earlier death is not at the arrival: ' + JSON.stringify(alive));
  return fails;
}

const pct = (xs, p) => { const s = xs.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };

async function load(db) {
  /* a probe town of 300 stands in a 20 x 15 block (inside one viewer's window); 120 players of 2 heroes an instance for the measure */
  await db.query("insert into public.hr_town_maps (map_id, zone_id, w, h, players, heroes, view_w, view_h, margin, view_cap, main) values ('zz_load', 'zz_load', 40, 40, 120, 2, 22, 14, 8, 120, false) on conflict (map_id) do nothing");
  await db.query("insert into public.hr_town_stations (map_id, station_id, role, face_x, face_y, ord) values ('zz_load', 'zz_square', 'idle', null, null, 1) on conflict do nothing");
  await db.query("insert into public.hr_town_stands (map_id, station_id, stand_no, x, y, dir, overflow) select 'zz_load', 'zz_square', g + 1, 2 + g % 20, 2 + g / 20, 's', false from generate_series(0, 299) g on conflict do nothing");
  const N = 120;
  await people(db, N, [0, 1]);
  const t0 = Date.now();
  for (let i = 1; i <= N; i++) for (const slot of [0, 1]) await as(db, U(i), "select public.hr_town_here(array[$1::int], 'zz_load')", [slot]);
  const placeMs = (Date.now() - t0) / (2 * N);
  const bodies = await one(db, "select count(*)::int from public.town_bodies where map_id = 'zz_load' and station_id is not null");
  const insts = await one(db, "select count(distinct inst)::int from public.town_bodies where map_id = 'zz_load' and station_id is not null");
  const full = [], delta = [], fullB = [], deltaB = [];
  const cursors = new Map();
  const keepalive = async () => { for (let i = 1; i <= N; i++) for (const slot of [0, 1]) await db.query("insert into public.town_seen (user_id, slot, seen_at) values ($1, $2, now()) on conflict (user_id, slot) do update set seen_at = now()", [U(i), slot]); };
  for (let round = 0; round < 6; round++) {
    await db.query('delete from public.hr_rate_counters');
    await keepalive();
    /* 12 heroes walk this tick (a steered publish each) */
    for (let k = 0; k < 12; k++) {
      const i = 1 + ((round * 12 + k) % N);
      await as(db, U(i), "select public.hr_town_move(0, 'zz_load', $1, $2, $1, $2, 's')", [2 + ((round + k) % 20), 2 + ((round * 3 + k) % 12)]);
    }
    for (let v = 1; v <= 60; v++) {
      const c = cursors.get(v) || null;
      const t = performance.now();
      const ans = await view(db, U(v), 0, 12, 9, c, c ? 12 : null, c ? 9 : null, 'zz_load');
      const ms = performance.now() - t;
      const bytes = Buffer.byteLength(JSON.stringify(ans));
      if (!ans || ans.ok !== true) throw new Error('LOAD: a read failed: ' + JSON.stringify(ans).slice(0, 200));
      (ans.full ? full : delta).push(ms);
      (ans.full ? fullB : deltaB).push(bytes);
      cursors.set(v, ans.cursor);
    }
  }
  return { bodies, insts, placeMs, full, delta, fullB, deltaB };
}

/* TS-7: A HERO THAT HIDES (1653-hidden-hero-doors.sql; Security review 2026-12-23): it leaves a watcher's screen once, and no later read of the town
   says its id: not when it moves, not when its page closes. One beside it that does not hide is still told gone. */
async function hiders(db) {
  const fails = [], fail = (m) => fails.push('TS-7 ' + m);
  await people(db, 3);
  const [V, H, O] = [U(1), U(2), U(3)];
  const here = (u) => as(db, u, "select public.hr_town_here(array[0], 'town_common')");
  for (const u of [H, O]) await here(u);
  const at = (await view(db, V, 0, null, null)).me;
  const look = (cursor) => view(db, V, 0, at.x, at.y, cursor, cursor ? at.x : null, cursor ? at.y : null);
  const has = (ans, k, u) => (ans[k] || []).some((w) => w.id === u);
  /* it has stood a while: hiding is the only change a read can find */
  await db.query("update public.town_bodies set changed_at = now() - interval '1 minute', since = now() - interval '1 minute' where user_id = $1", [H]);
  const c1 = await look(null);
  if (!has(c1, 'walkers', H) || !has(c1, 'walkers', O)) return ['TS-7 HARNESS: the watcher does not see both: ' + JSON.stringify(c1).slice(0, 300)];
  const q = await as(db, H, 'select public.hr_presence_quiet_set(0, true)');
  if (!q || q.ok !== true) return ['TS-7 HARNESS: hiding answered ' + JSON.stringify(q).slice(0, 200)];
  const c2 = await look(c1.cursor);
  if (c2.full !== false || !has(c2, 'gone', H) || has(c2, 'walkers', H)) fail('a hero that hides stays on the screens it was on: ' + JSON.stringify(c2.gone));
  /* past the read's 5 s slack, then it walks */
  await db.query("update public.town_bodies set hid_at = hid_at - interval '1 minute' where user_id = $1", [H]);
  const c3 = await look(c2.cursor);
  const step = await as(db, H, "select public.hr_town_move(0, 'town_common', $1::int, $2::int, $1::int, $2::int, 's')", [at.x, at.y]);
  const stepped = await as(db, O, "select public.hr_town_move(0, 'town_common', $1::int, $2::int, $1::int, $2::int, 's')", [at.x, at.y]);
  if (!step || step.ok !== true || !stepped || stepped.ok !== true) return fails.concat('TS-7 HARNESS: the step answered ' + JSON.stringify(step).slice(0, 200));
  const c4 = await look(c3.cursor);
  if (c4.full !== false || !has(c4, 'walkers', O)) fail('the hero beside it that walked is not told: ' + JSON.stringify(c4).slice(0, 200));
  if (JSON.stringify(c4).includes(H)) fail('a hidden hero that walks is listed: ' + JSON.stringify(c4.gone));
  /* both pages close: their presence runs out between two reads */
  for (const u of [H, O]) {
    await db.query("update public.town_seen set seen_at = now() - interval '31 seconds', away_until = null where user_id = $1", [u]);
    await db.query("update public.town_positions set at = now() - interval '31 seconds', moved_at = now() - interval '1 minute' where user_id = $1", [u]);
  }
  const c5 = await look(c4.cursor);
  if (!has(c5, 'gone', O)) fail('a hero whose page closed is not told gone: ' + JSON.stringify(c5).slice(0, 200));
  if (JSON.stringify(c5).includes(H)) fail('a hidden hero whose page closed is listed: ' + JSON.stringify(c5.gone));
  return fails;
}

/* TS-8: THE TOWN READ KEEPS ITS PLANS. The replay's PostgreSQL keeps a SQL function's plan, production's 17 does not, so the shape is what is held:
   what a read reaches is plpgsql. The few SQL bodies left are not asked on an ordinary read. */
const PLANNED_EACH_CALL = {
  hr_town_look: 'once a minute a hero', hr_title_of: 'in the look', hr_town_lock: 'no table: one lock, only where a body is placed', hr_town_release: 'a hunter leaving town',
  hr_town_back_at: 'a hunt that ended', hr_town_visit_hold: 'a visit begun', hr_town_visit_span: 'a hearth errand',
};
async function plans(db) {
  const fails = [], fail = (m) => fails.push('TS-8 ' + m);
  const sql = (await db.query(`with recursive f as (select p.proname, p.prosrc, l.lanname, p.proconfig is not null as cfg from pg_proc p join pg_language l on l.oid = p.prolang
                                  where p.pronamespace = 'public'::regnamespace and l.lanname in ('sql', 'plpgsql')),
      r as (select f.* from f where f.proname = 'hr_town_view' union select g.* from r join f g on r.prosrc ~ ('\\m' || g.proname || '\\('))
    select distinct r.proname from r where r.lanname = 'sql' and r.cfg order by 1`)).rows.map((x) => x.proname);
  const hot = sql.filter((n) => !PLANNED_EACH_CALL[n]);
  if (hot.length) fail('a town read calls SQL bodies planned again each time (restate as plpgsql: tools/gen-plan-cache.mjs): ' + hot.join(', '));
  /* the body it replaced, as 1358-job-walk.sql wrote it, under another name */
  const old = (await readFile(join(ROOT, 'supabase/migrations/1358-job-walk.sql'), 'utf8')).replace(/\r\n/g, '\n');
  const at = old.indexOf('create or replace function public.hr_town_bodies_at(');
  const tag = at < 0 ? null : /as (\$\w*\$)/i.exec(old.slice(at));
  if (!tag) return fails.concat('TS-8 HARNESS: 1358-job-walk.sql no longer holds the body');
  const end = old.indexOf(tag[1], at + tag.index + tag[0].length) + tag[1].length;
  await db.exec(old.slice(at, end).replace('public.hr_town_bodies_at(', 'public.zz_bodies_before('));
  await people(db, 12);
  for (let i = 1; i <= 11; i++) await as(db, U(i), "select public.hr_town_here(array[0], 'town_common')");
  const inst = await one(db, 'select inst from public.town_bodies where user_id = $1', [U(1)]);
  await db.query("update public.town_bodies set since = now() - interval '1 minute', changed_at = now() - interval '1 minute' where user_id = any ($1::uuid[])", [[1, 2, 3, 4, 5, 6].map(U)]);
  await db.query("update public.town_bodies set from_x = 1, from_y = 1, since = now() + interval '1 hour' where user_id = $1", [U(2)]);
  const me = (await view(db, U(3), 0, null, null)).me;
  const step = await as(db, U(3), "select public.hr_town_move(0, 'town_common', $1::int, $2::int, $1::int, $2::int, 's')", [me.x, me.y]);
  if (!step || step.ok !== true) return fails.concat('TS-8 HARNESS: the step answered ' + JSON.stringify(step).slice(0, 200));
  await db.query("update public.town_positions set moved_at = now() + interval '1 hour', at = now() + interval '1 hour' where user_id = $1", [U(3)]);
  await db.query(`insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
    select $1::uuid, 0, gen_random_uuid(), r.recipe, r.kind, r.trade, r.face, r.band, r.rung, 1, 1, 0, r.inputs, '{}'::jsonb, 1, now(), now() + interval '1 hour'
      from public.hr_trade_recipes r where r.trade = 'mining' order by r.recipe limit 1`, [U(4)]);
  await db.query('update public.player_state set presence_quiet = true where user_id = $1', [U(5)]);
  await db.query("update public.town_seen set seen_at = now() - interval '5 minutes' where user_id = $1", [U(6)]);
  await db.query("update public.town_bodies set station_id = null, stand_no = null, why = 'gone', changed_at = now() where user_id = $1", [U(7)]);
  await db.query("update public.town_bodies set station_id = null, stand_no = null, why = 'gone', changed_at = now() - interval '2 days' where user_id = $1", [U(8)]);
  await db.query("update public.town_seen set away_until = now() + interval '10 minutes' where user_id = $1", [U(9)]);
  /* one statement a comparison: both images read one clock */
  const rows = (f, args) => `(select coalesce(array_agg(x::text order by x::text), '{}') from public.${f}(${args}) x)`;
  let bodies = 0;
  for (const since of ['null', "now() - interval '30 seconds'", "now() - interval '1 day'", "'-infinity'::timestamptz"]) {
    const args = `'town_common', ${inst}, ${since}`;
    const a = (await db.query(`select ${rows('hr_town_bodies_at', args)} as now_, ${rows('zz_bodies_before', args)} as was`)).rows[0];
    bodies = Math.max(bodies, a.was.length);
    if (JSON.stringify(a.now_) !== JSON.stringify(a.was)) fail('the town since ' + since + ' reads differently: ' + JSON.stringify(a).slice(0, 400));
  }
  if (bodies < 11) fail('HARNESS: the town compared held ' + bodies + ' bodies');
  for (let i = 1; i <= 12; i++) {
    const args = `'town_common', ${inst}, null, '${U(i)}', 0`;
    const a = (await db.query(`select ${rows('hr_town_bodies_at', args)} as now_, ${rows('zz_bodies_before', args)} as was`)).rows[0];
    if (JSON.stringify(a.now_) !== JSON.stringify(a.was)) fail('hero ' + i + ' stands elsewhere: ' + JSON.stringify(a).slice(0, 400));
  }
  return fails;
}

/* TS-9: A BLOCK (2124-who-is-shown.sql): the player on either side leaves the other's screen once, when the block is made; no later read says its id, not
   when it moves and not when its page closes. Lifted, it is a player like any other. */
async function blocked(db) {
  const fails = [], fail = (m) => fails.push('TS-9 ' + m);
  await people(db, 3);
  const [V, H, O] = [U(1), U(2), U(3)];
  for (const u of [H, O]) await as(db, u, "select public.hr_town_here(array[0], 'town_common')");
  const at = (await view(db, V, 0, null, null)).me;
  const look = (cursor) => view(db, V, 0, at.x, at.y, cursor, cursor ? at.x : null, cursor ? at.y : null);
  const has = (ans, k, u) => (ans[k] || []).some((w) => w.id === u);
  const step = async (u, dx = 0) => { const r = await as(db, u, "select public.hr_town_move(0, 'town_common', $1::int, $2::int, $1::int, $2::int, 's')", [at.x + dx, at.y]); if (!r || r.ok !== true) throw new Error('TS-9 HARNESS: the step answered ' + JSON.stringify(r)); };
  await db.query("update public.town_bodies set changed_at = now() - interval '1 minute', since = now() - interval '1 minute' where user_id = $1", [H]);
  const c1 = await look(null);
  if (!has(c1, 'walkers', H) || !has(c1, 'walkers', O)) return ['TS-9 HARNESS: the watcher does not see both: ' + JSON.stringify(c1).slice(0, 300)];
  const b = await as(db, H, 'select public.hr_block_set($1, true)', [V]);
  if (!b || b.ok !== true) return ['TS-9 HARNESS: the block answered ' + JSON.stringify(b)];
  const c2 = await look(c1.cursor);
  if (c2.full !== false || !has(c2, 'gone', H) || has(c2, 'walkers', H)) fail('a player that blocked the watcher stays on its screen: ' + JSON.stringify(c2.gone));
  await db.query("update public.chat_blocks set created_at = created_at - interval '1 minute' where blocker_id = $1", [H]);   // past the read's 5 s slack
  const c3 = await look(c2.cursor);
  await step(H); await step(O);
  const c4 = await look(c3.cursor);
  if (c4.full !== false || !has(c4, 'walkers', O)) fail('the hero beside it that walked is not told: ' + JSON.stringify(c4).slice(0, 200));
  if (JSON.stringify([c3, c4]).includes(H)) fail('a blocked player that walks is listed: ' + JSON.stringify([c3.gone, c4.gone]));
  for (const u of [H, O]) {
    await db.query("update public.town_seen set seen_at = now() - interval '31 seconds', away_until = null where user_id = $1", [u]);
    await db.query("update public.town_positions set at = now() - interval '31 seconds', moved_at = now() - interval '1 minute' where user_id = $1", [u]);
  }
  const c5 = await look(c4.cursor);
  if (!has(c5, 'gone', O)) fail('a hero whose page closed is not told gone: ' + JSON.stringify(c5).slice(0, 200));
  if (JSON.stringify(c5).includes(H)) fail('a blocked player whose page closed is listed: ' + JSON.stringify(c5.gone));
  await as(db, H, 'select public.hr_block_set($1, false)', [V]);
  await step(H, 1);
  if (!has(await look(c5.cursor), 'walkers', H)) fail('the block lifted, the player that walks is not shown');
  return fails;
}

/* TS-10: A HERO AT A JOB IS SENT TO ITS WHOLE TOWN (3130-town-work-walks.sql): from the far corner every worker is listed and stays listed as the view
   moves, walking up to the stands sends them and walking away does not, an idle hero there is not, one that stops working is told gone, and what a town of 60 at work costs a read is printed. */
async function walks(db) {
  const fails = [], fail = (m) => fails.push('TS-10 ' + m), N = 59;
  await people(db, N + 2);
  const V = U(1), IDLE = U(2), all = Array.from({ length: N }, (_, i) => U(i + 3));
  for (const [i, u] of all.entries()) await work(db, u, 0, 'artisan', i % 2 ? 'cook_shrimp' : 'cook_trout');
  await as(db, IDLE, "select public.hr_town_here(array[0], 'town_common')");
  const inst = (await view(db, V, 0, 0, 0)).inst;
  await as(db, V, "select public.hr_town_view(0, 'town_common', 0, 0, null, null, null)");   // the settle's notes, applied after a read
  await as(db, V, "select public.hr_town_view(0, 'town_common', 0, 0, null, null, null)");
  const here = (await db.query("select user_id from public.town_bodies where inst = $1 and why = 'work' and user_id <> $2", [inst, V])).rows.map((r) => r.user_id);
  if (here.length < 40) return ['TS-10 HARNESS: only ' + here.length + ' heroes at work in the town'];
  const t0 = performance.now(), whole = await view(db, V, 0, 0, 0), ms = performance.now() - t0, ids = new Set(whole.walkers.map((w) => w.id));
  if (!here.every((u) => ids.has(u))) fail(here.filter((u) => !ids.has(u)).length + ' of ' + here.length + ' heroes at work are not sent to the far corner');
  if (ids.has(IDLE)) fail('an idle hero far from the view is sent');
  await db.query("update public.town_bodies set changed_at = now() - interval '1 minute' where inst = $1", [inst]);
  await db.query("update public.town_seen set seen_at = now()");
  const c1 = await view(db, V, 0, 0, 0), t1 = performance.now(), c2 = await view(db, V, 0, 60, 40, c1.cursor, 0, 0), ms2 = performance.now() - t1;
  if (c2.full !== false || c2.walkers.some((w) => here.includes(w.id))) fail('a view that moved is sent the heroes at work again: ' + c2.walkers.length);
  const by = (await db.query("select round(avg(s.x))::int as x, round(avg(s.y))::int as y from public.town_bodies b join public.hr_town_stands s using (map_id, station_id, stand_no) where b.user_id = any ($1)", [here])).rows[0];
  const up = await view(db, V, 0, by.x, by.y, c2.cursor, 0, 0), got = up.walkers.filter((w) => here.includes(w.id)).length;
  if (up.full !== false || got < here.length / 2) fail('walking up to the stands sends ' + got + ' of ' + here.length + ' heroes at work');
  const off = await view(db, V, 0, 0, 0, up.cursor, by.x, by.y);
  if (off.walkers.some((w) => here.includes(w.id)) || (off.gone || []).some((g) => here.includes(g.id))) fail('walking away from the stands sends or drops a hero at work');
  await work(db, here[0], 0, 'idle', null);
  await view(db, V, 0, 60, 40, c2.cursor, 60, 40);
  const c3 = await view(db, V, 0, 0, 0, c2.cursor, 60, 40);
  if (!(c3.gone || []).some((g) => g.id === here[0]) || c3.walkers.some((w) => w.id === here[0])) fail('a hero that stopped working far away is not told gone: ' + JSON.stringify(c3.gone));
  const b = (x) => JSON.stringify(x).length;
  console.log('  TS-10 ' + here.length + ' at work: a whole answer ' + b(whole) + ' bytes, ' + ms.toFixed(0) + ' ms; one with nothing changed ' + b(c2) + ' bytes, ' + ms2.toFixed(0) + ' ms');
  return fails;
}

/* TS-11: A HERO IN TRAINING STANDS IN THE YARD (3226-training-in-its-yard.sql), each step its own transaction. */
async function trainees(db) {
  const fails = [], fail = (m) => fails.push('TS-11 ' + m), V = U(5), P = U(4);
  await people(db, 5);
  const stand = (u) => standOf(db, u, 0), j = JSON.stringify;
  async function start(u, hunt) {
    const inst = await one(db, 'select gen_random_uuid()');
    await db.query('insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values ($1, $2, now(), now())', [inst, hunt]);
    await db.query('insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id) values (gen_random_uuid(), $1, 0, $2, now(), now(), now(), now(), $3)', [u, hunt, inst]);
    await db.query('select public.hr_hunt_point($1, 0, $2)', [u, hunt]);
  }
  async function stop(u) {
    await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1 and slot = 0 and ended_at is null", [u]);
    await db.query('select public.hr_hunt_point($1, 0, null)', [u]);
  }
  /* no page: the settle's writes alone, read by another player */
  const WANT = [[U(1), 'training_yard_ranged', 'training_range'], [U(2), 'training_yard_magic', 'training_runes'], [U(3), 'training_house_melee', 'training_yard']];
  for (const [u, hunt] of WANT) await start(u, hunt);
  await view(db, V, 0, 0, 0); let seen = await view(db, V, 0, 0, 0);
  for (const [u, hunt, want] of WANT) {
    const w = seen.walkers.find((x) => x.id === u);
    if (!w || w.station !== want || w.work !== true) fail('a hero on ' + hunt + ' is seen ' + (w ? 'at ' + w.station + (w.work ? '' : ', not at work') : 'nowhere') + ', not at ' + want);
  }
  /* back from a hunt, then training, its page open */
  await start(P, 'mill_cellar'); await stop(P);
  const gate = await as(db, P, "select public.hr_town_here(array[0], 'town_common')");
  await start(P, 'training_yard_melee');
  const here = await as(db, P, "select public.hr_town_here(array[0], 'town_common')"), mine = await view(db, P, 0, 90, 70);
  if (gate.me['0'].station === 'training_yard') fail('HARNESS: the hero trained before it trained');
  if (!here.me || !here.me['0'] || here.me['0'].station !== 'training_yard' || here.me['0'].work !== true) fail('its keepalive answers ' + j(here).slice(0, 200));
  if (!mine || mine.ok !== true || !mine.me || mine.me.station !== 'training_yard') fail('its own read answers ' + j(mine).slice(0, 200));
  const moved = await as(db, P, "select public.hr_town_move(0, 'town_common', $1, $2, $1, $2, 'n')", [mine.me.x ?? mine.me.at?.[0], mine.me.y ?? mine.me.at?.[1]]);
  if (!moved || moved.ok !== true) fail('its step is refused: ' + j(moved));
  const shop = await as(db, P, "select public.hr_town_go(0, 'shop')");
  if (!shop || shop.ok !== true) fail('the counter refuses it: ' + j(shop));
  const back = await as(db, P, 'select public.hr_town_go(0, null)');
  if (!back || back.ok !== true || (await stand(P)).station_id !== 'training_yard') fail('it does not come back to the yard: ' + j(back) + ' ' + j(await stand(P)));
  /* the end of the training, and of one with no page */
  await stop(P); await stop(U(1)); await db.query('delete from public.hr_rate_counters');
  await as(db, P, "select public.hr_town_here(array[0], 'town_common')");
  const after = await stand(P);
  if (!after || after.station_id !== 'training_yard' || after.why !== 'idle') fail('when the training ends it stands at ' + j(after));
  /* a real hunt */
  await start(P, 'mill_cellar');
  await view(db, V, 0, 0, 0); seen = await view(db, V, 0, 0, 0);
  const out = await as(db, P, "select public.hr_town_here(array[0], 'town_common')");
  if (seen.walkers.some((w) => w.id === P) || (out.refused || {})['0'] !== 'hunting') fail('a hero out hunting is still in town: ' + j(out).slice(0, 200));
  return fails;
}

/* ── THE MUTANTS: each plants one defect in the migration (the chain replays to it); a rule or its §6 must go red. ── */
const MUTANTS = [
  ['a hunter keeps its stand', "      perform public.hr_town_release(r.user_id, r.slot);\n      delete from public.town_seen where user_id = r.user_id and slot = r.slot;", '      null;'],
  ['a worker is not drawn without a keepalive', "     and (public.hr_town_work_kind(p_kind) or coalesce(p_seen > now() - interval '30 seconds', false))", "     and coalesce(p_seen > now() - interval '30 seconds', false)"],
  ['a delta is answered whole', "  v_full := v_cur is null or v_cur < v_now - c_full_after or v_cur > v_now + interval '1 second';", '  v_full := true;'],
  ['the gone are never told', "                       where v_since is not null and not (s.shown and s.inside)", "                       where false and not (s.shown and s.inside)"],
  ['a delta reads every body again', "         where v_since is null or t.changed > v_since or (t.inside and not t.was_inside)", "         where true or t.changed > v_since or (t.inside and not t.was_inside)"],
  ['a peer\'s look is never re-read', "        where t.look is null or t.look_at < v_now - interval '60 seconds'", "        where t.look is null"],
  ['the arrival is ignored', "        perform public.hr_town_place(r.user_id, r.slot, p_map, v_from, 'arrive', r.ended_at);", "        perform public.hr_town_place_pointer(r.user_id, r.slot, p_map);"],
  ['a full station skips its fallback', "when s.station_id = v_fallback then 1 when st.role = 'bench' then 2 else 3 end", "when st.role = 'bench' then 2 else 3 end"],
  ['the live town is not set down first (production 10-26)', "    perform public.hr_town_moves_settle(v_live, 100000);\n    if exists", "    if false and exists"],
  ['hr_town_go takes a work station', "s.role in ('visit', 'idle', 'bench')) then", "s.role in ('visit', 'idle', 'bench', 'work')) then"],
];
/* ...and in the next generated catalogue (TS-4): [name, file, from, to]. A regenerated catalogue keeps these lines
   (tools/gen-town-stations.mjs writes them); a new OUT_FILE moves the file named here (the harness refuses a mismatch). */
const NEXT_MUTANTS = [
  ['a released worker is not noted again', 'supabase/migrations/3225-training-stands-town-stations.generated.sql',
    "       where (ps.active_kind in ('gather', 'artisan', 'training')\n", "       where (false and ps.active_kind in ('gather', 'artisan', 'training')\n"],
  ['a body is left on a stand the catalogue lacks', 'supabase/migrations/3225-training-stands-town-stations.generated.sql',
    '       where b.station_id is not null\n         and not exists', '       where false and b.station_id is not null\n         and not exists'],
];
/* ...and in 1358-job-walk.sql's bodies (TS-5): [name, function, from, to], planted in the replayed database (the file's own pins refuse a
   moved body before any rule could) */
const JOB_MUTANTS = [
  ['an open job is not read', 'public.hr_town_doing(uuid,integer)', "then 'trade' when", "then 'idle' when"],
  ['a job is never noted', 'public.hr_town_note_job()', 'insert into public.town_moves (user_id, slot, from_hunt, at) values (new.user_id, new.slot, null, now());', 'null;'],
  ['a worker at a job needs a page', 'public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)', "then 'trade' when", "then 'idle' when"],
  ['closing the page drops the job\'s stand', 'public.hr_town_move(integer,text,integer,integer,integer,integer,text)', 'where public.hr_town_work_kind(d.kind)', 'where false'],
  ['a settled job still works', 'public.hr_town_doing(uuid,integer)', 'and j.settled_at is null', 'and true'],
  ['a trade is hosted nowhere', 'public.hr_town_station_for(text,text,text)', 'h.kind = p_kind', "h.kind = p_kind and h.kind <> 'trade'"],
];
/* ...and in 1514-death-hearth.sql's (TS-6), planted the same way */
const DEATH_MUTANTS = [
  ['the dead come in at the gate', 'public.hr_town_back_at(text,uuid,integer,text)', "= 'died'", "= 'no such end'"],
  ['every end is a death', 'public.hr_town_back_at(text,uuid,integer,text)', "= 'died'", 'is not null'],
  ['the oldest end is read', 'public.hr_town_back_at(text,uuid,integer,text)', 'order by h.entered_at desc', 'order by h.entered_at asc'],
];
/* ...and in 1653-hidden-hero-doors.sql's (TS-7) */
const VIEW = 'public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)';
const HIDE_MUTANTS = [
  ['a hidden hero that moves is listed (the bug)', VIEW, 'case when s.quiet then exists', 'case when s.quiet and not s.changed > v_since then exists'],
  ['a hero that hides stays on the screens it was on', VIEW, 'or (t.quiet and exists', 'or (false and exists'],
  ['hiding leaves no mark', 'public.hr_town_body_hid()', 'set hid_at = now()', 'set hid_at = null'],
];
/* ...and in 2221-town-bodies-read.sql's (TS-8) */
const BODIES = 'public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)';
const PLAN_MUTANTS = [
  ['a released body is not read', BODIES, 't.station_id is null and t.changed_at > p_since', 't.station_id is null and false'],
  ['every released body is read', BODIES, 't.station_id is null and t.changed_at > p_since', 't.station_id is null'],
  ['one hero reads as its account', BODIES, 't.user_id = p_user and t.slot = p_slot', 't.user_id = p_user and false'],
];
/* ...and in 2124-who-is-shown.sql's (TS-9) */
const BLOCK_MUTANTS = [
  ['a blocked player that moves is listed', VIEW, 'and (s.user_id <> all (v_blocked) or exists', 'and (true or exists'],
  ['a block leaves the player on the screens it was on', VIEW, 'or (t.user_id = any (v_blocked) and exists', 'or (false and exists'],
];
/* ...and in 3130-town-work-walks.sql's (TS-10) */
const WALK_MUTANTS = [
  ['a hero at a job is sent only near its stand (the bug)', VIEW, "or b.why = 'work' as inside", 'as inside'],
  ['every step of the view sends the whole town again', VIEW, "or (b.why = 'work' and not (", "or (false and not ("],
  ['walking up to the stands sends nobody', VIEW, "or (b.why = 'work' and not (", "or b.why = 'work' or (b.why = 'work' and not ("],
];
/* ...and in 3226-training-in-its-yard.sql's (TS-11) */
const YARD_MUTANTS = [
  ['a hero in training leaves town (the bug)', 'public.hr_town_moves_settle(text,integer,uuid,integer)', "if v_kind = 'combat' or exists (select 1 from public.hunt_sessions h where h.user_id = r.user_id and h.slot = r.slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id)", "if v_kind = 'combat' or exists (select 1 from public.hunt_sessions h where h.user_id = r.user_id and h.slot = r.slot and h.ended_at is null"],
  ['its page is refused the town', VIEW, 'h.slot = v_slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id)', 'h.slot = v_slot and h.ended_at is null'],
  ['its training is no work', 'public.hr_town_doing(uuid,integer)', "then 'training' else", "then 'combat' else"],
  ['its body is not read without a page', BODIES, "then 'training' else", "then 'combat' else"],
  ['training ends at the gate', 'public.hr_town_note_move()', 'and public.hr_hunt_away(old.active_id)', ''],
];
const DB_MUTANTS = JOB_MUTANTS.map((m) => [...m, jobs]).concat(DEATH_MUTANTS.map((m) => [...m, deaths]), HIDE_MUTANTS.map((m) => [...m, hiders]), PLAN_MUTANTS.map((m) => [...m, plans]), BLOCK_MUTANTS.map((m) => [...m, blocked]), WALK_MUTANTS.map((m) => [...m, walks]), YARD_MUTANTS.map((m) => [...m, trainees]));
/* every mutant as [name, migration file, from, to] */
const ALL_MUTANTS = MUTANTS.map(([n, f, t]) => [n, FILE, f, t]).concat(NEXT_MUTANTS.map(([n, p, f, t]) => [n, p.split('/').pop(), f, t]));

async function main() {
  /* AN EMPTY EVENT LOOP BEFORE THE VERDICT IS RED: a query that never settles must not let node exit 0 mid-run */
  process.on('beforeExit', () => { console.log('  ✗ town-stands stopped before its verdict (a query never settled)'); process.exit(1); });
  if (NEXT_MUTANTS.some(([, p]) => !p.endsWith('/' + NEXT))) { console.log('harness: NEXT_MUTANTS name a file that is not the generator\'s OUT_FILE ' + NEXT); process.exit(2); }
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  /* ONE MUTANT, IN ITS OWN PROCESS (the parent's --mutate spawns this): exit 0 caught, 10 escaped, 20 a harness fault */
  if (process.argv.includes('--mutant') && Number(process.argv[process.argv.indexOf('--mutant') + 1]) >= ALL_MUTANTS.length) {
    const [name, fn, from, to, rule] = DB_MUTANTS[Number(process.argv[process.argv.indexOf('--mutant') + 1]) - ALL_MUTANTS.length];
    const { db } = await bootReplay();
    const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn]));
    if (def.split(from).length !== 2) { console.log('harness: anchor matches ' + (def.split(from).length - 1) + ' times'); process.exit(20); }
    await db.exec(def.replace(from, () => to));
    let fails;
    try { fails = await rule(db); } catch (e) { fails = ['refused: ' + e.message]; }
    console.log(fails.length ? fails[0].slice(0, 90) : 'NOT caught: ' + name);
    process.exit(fails.length ? 0 : 10);
  }
  if (process.argv.includes('--mutant')) {
    const [name, mig, from, to] = ALL_MUTANTS[Number(process.argv[process.argv.indexOf('--mutant') + 1])];
    const src = (await readFile(join(ROOT, 'supabase/migrations', mig), 'utf8')).replace(/\r\n/g, '\n');
    if (src.split(from).length !== 2) { console.log('harness: anchor matches ' + (src.split(from).length - 1) + ' times'); process.exit(20); }
    let fails;
    const patches = new Map([[mig, [[from, to]]]]);
    try {
      fails = mig === FILE ? [...await rules((await bootReplay({ patches, upTo: FILE })).db), ...await liveTown(patches)]
        : [...await nextCatalogue(patches)];
    }
    catch (e) {
      /* a HARNESS fault (the anchor moved, the patch did not land) proves nothing: red, never "caught" */
      if (e && e.harness) { console.log('harness: ' + String(e.message).split('\n')[0]); process.exit(20); }
      fails = ['replay refused it: ' + String(e.message).split('\n')[1]];
    }
    console.log(fails.length ? fails[0].slice(0, 90) : 'NOT caught: ' + name);
    process.exit(fails.length ? 0 : 10);
  }
  if (process.argv.includes('--mutate')) {
    const clean = [...await rules((await bootReplay()).db), ...await jobs((await bootReplay()).db), ...await deaths((await bootReplay()).db), ...await hiders((await bootReplay()).db), ...await plans((await bootReplay()).db), ...await blocked((await bootReplay()).db), ...await walks((await bootReplay()).db), ...await trainees((await bootReplay()).db)];
    if (clean.length) { console.log('  ✗ clean control RED: ' + clean.join('; ')); process.exit(1); }
    console.log('  ✓ clean control green');
    /* the chain up to the migration under test, on disk once, so every mutant's process restores it instead of replaying it */
    await bootReplay({ upTo: '2027-01-26-town-stations.generated.sql' });
    const { spawnSync } = await import('node:child_process');
    let bad = 0, ran = 0;
    for (const [i, [name]] of [...ALL_MUTANTS, ...DB_MUTANTS].entries()) {
      if (only && !name.includes(only)) continue;
      ran++;
      const r = spawnSync(process.execPath, [join(ROOT, 'tests', 'town-stands.mjs'), '--mutant', String(i)], { encoding: 'utf8', timeout: 900000 });
      const said = String(r.stdout || '').trim().split('\n').pop() || String(r.stderr || '').trim().split('\n').pop() || '';
      if (r.status === 0) console.log('  ✓ ' + name + ' — caught (' + said + ')');
      else { console.log('  ✗ ' + name + ' — ' + (r.status === 10 ? 'NOT caught' : 'harness (exit ' + r.status + '): ' + said)); bad++; }
    }
    console.log(bad || !ran ? 'town-stands --mutate: ' + bad + ' escaped of ' + ran : 'town-stands --mutate: ' + ran + '/' + ran + ' mutants caught');
    if (!ran) bad = 1;
    process.exit(bad ? 1 : 0);
  }
  const { db } = await bootReplay();
  const fails = [...await rules(db), ...await liveTown(null), ...await nextCatalogue(), ...await jobs((await bootReplay()).db), ...await deaths((await bootReplay()).db), ...await hiders((await bootReplay()).db), ...await plans((await bootReplay()).db), ...await blocked((await bootReplay()).db), ...await walks((await bootReplay()).db), ...await trainees((await bootReplay()).db)];
  for (const f of fails) console.log('  ✗ ' + f);
  if (process.argv.includes('--load')) {
    const { db: ldb } = await bootReplay();
    const L = await load(ldb);
    const f = (xs) => xs.length ? 'p50 ' + pct(xs, 0.5).toFixed(1) + ' ms, p95 ' + pct(xs, 0.95).toFixed(1) + ' ms (n ' + xs.length + ')' : 'none';
    const kb = (xs) => xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length / 1024).toFixed(1) + ' KB' : '-';
    console.log('  load: ' + L.bodies + ' bodies in ' + L.insts + ' instance(s); placement ' + L.placeMs.toFixed(1) + ' ms a body');
    console.log('  load: full read ' + f(L.full) + ', ' + kb(L.fullB) + ' a read');
    console.log('  load: delta read ' + f(L.delta) + ', ' + kb(L.deltaB) + ' a read (12 walkers a tick)');
    const all = L.full.concat(L.delta);
    console.log('  load: 60 viewers x every 2 s = 30 reads/s needs < 33 ms a read on one backend; measured mean ' + (all.reduce((a, b) => a + b, 0) / all.length).toFixed(1) + ' ms (PGlite WASM, one backend)');
  }
  console.log(fails.length ? 'town-stands: ' + fails.length + ' rule(s) RED'
    : 'town-stands: closed-browser workers on their stands, never two on one; the viewed hero placed, steered, moved and sent to a counter; a hunt out (gone) and back (the arrival); an empty delta is empty; a job worked at its trade\'s station; the dead back at the Hearth, browser open or closed; the read on plans it keeps');
  process.exit(fails.length ? 1 : 0);
}

if (isMain(import.meta.url)) main();
