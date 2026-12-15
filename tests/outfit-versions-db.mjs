#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/outfit-versions-db.mjs — A LOOK IS WORN ONLY WITH A WEAPON IT HAS A VERSION FOR, ON THE REPLAYED CHAIN
//   (1252-wardrobe-versions-outfits-catalogue.generated.sql: hr_outfits.roles; 1253-outfit-versions.sql: hr_outfit_set's no_version;
//   src/data/hunt-outfits.js OUTFIT_VERSIONS; owner direction 2026-12-14: every skin gets a version for each weapon type).
//
//   node tests/outfit-versions-db.mjs            the guard
//   node tests/outfit-versions-db.mjs --mutate   the proof: each SQL mutant planted in a live body (or one statement) turns its arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the booted replay (pg_get_functiondef) or is one
//   statement run in the booted replay; no tracked file is patched
// ci-step: db-replay-16 | Outfit versions - a look is worn only by a hero whose server role it has a version for (1252, 1253)
// ci-run: node tests/outfit-versions-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/outfit-versions-db.mjs --mutate
//
// THE MEASURE: the replayed chain (PGlite), hr_outfit_set and hr_load called as PostgREST calls them (the JWT subject, `set role
// authenticated`). The weapon change is a FIXTURE (player_equipment's weapon row turned to a staff, the shield taken off): the role is
// read by the server's own hr_role_view, never sent.
//   OV-TWIN   hr_outfits.roles is the data's: every row's roles are src/data/outfits.js versionRoles (null for every base outfit)
//   OV-WEAR   a fresh hero (sword and shield: the tank) with Premium wears a tank look and a base outfit; a staff look is no_version
//             naming its role and the look's roles and moves nothing; a reload shows the tank look worn. With a staff (a healer) the tank
//             look stays SAVED (the reload still names it worn) and is no_version; the staff look and a base outfit are worn; taking the
//             look off is never refused
//   OV-ORDER  with Premium off, a look this weapon has no version for says no_version (before not_owned); one it has a version for
//             says not_owned
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';

const mod = (f) => import(pathToFileURL(join(ROOT, f)).href);
const { OUTFIT_IDS, STAGED_OUTFITS, versionRoles } = await mod('src/data/outfits.js');
const { OUTFIT_VERSIONS } = await mod('src/data/hunt-outfits.js');

const A = '000000c0-0000-4000-a000-0000000c5301';
const SET = 'public.hr_outfit_set(integer,text,jsonb,uuid)';
const TANK = Object.keys(OUTFIT_VERSIONS).find((id) => versionRoles(id).join() === 'tank');
const STAFF = Object.keys(OUTFIT_VERSIONS).find((id) => versionRoles(id).includes('healer') && !versionRoles(id).includes('tank'));
const idem = () => crypto.randomUUID();
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };

async function as(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.query('savepoint ov_as');
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint ov_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint ov_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const wear = (db, look) => as(db, A, "select public.hr_outfit_set(0, $1, '{}'::jsonb, $2::uuid)", [look, idem()]);
const reload = (db) => as(db, A, 'select public.hr_load(0)', []);
const worn = async (db) => { const e = await reload(db); return e && e.outfit ? e.outfit.worn : { none: JSON.stringify(e).slice(0, 160) }; };
const role = (db) => one(db, "select public.hr_role_view($1::uuid, 0)->>'id'", [A]);
async function inTx(db, fn) { await db.exec('begin'); try { return await fn(); } finally { await db.exec('rollback'); } }

/* A hero made through the real verb and named (hr_load lets a hero into the world only with a claimed name), Premium as asked */
async function hero(db, premium) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [A]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'outfit-versions test') on conflict (user_id) do nothing", [A]);
  const v = await as(db, A, 'select public.hr_create_character(0)', []);
  if (!v || v.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + JSON.stringify(v).slice(0, 200));
  await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, 0, $2, public.hr_canon_display_name($2))', [A, 'Versiona']);
  await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
  await db.query("update public.player_state set premium_until = case when $2 then now() + interval '1 day' end where user_id = $1", [A, premium]);
  const r = await role(db);
  if (r !== 'tank') throw new Error('HARNESS: a fresh hero is ' + r + ', not the tank');
}
/* THE FIXTURE WEAPON CHANGE: a staff in the weapon slot, no shield (the role is the server's read of it) */
async function staff(db) {
  const item = await one(db, "select min(item_id) from public.hr_hunt_weapons where weapon_type = 'staff'");
  await db.query("delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'shield'", [A]);
  const n = (await db.query("update public.player_equipment set item_id = $2 where user_id = $1 and slot = 0 and equip_slot = 'weapon'", [A, item])).affectedRows;
  if (!n) await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', $2)", [A, item]);
  const r = await role(db);
  if (r !== 'healer') throw new Error('HARNESS: a staff makes the hero ' + r + ', not the healer');
}
const errOf = (v) => (v && (v.error || v.thrown)) || (v && v.ok === true ? 'ok' : JSON.stringify(v));

const ARMS = {
  'OV-TWIN': async (db) => {
    const p = [];
    const rows = new Map((await q(db, 'select outfit_id, roles from public.hr_outfits')).map((r) => [r.outfit_id, r.roles]));
    for (const id of [...OUTFIT_IDS, ...Object.keys(STAGED_OUTFITS)]) {
      const want = OUTFIT_IDS.includes(id) ? versionRoles(id) : null;
      if (JSON.stringify(rows.get(id) ?? null) !== JSON.stringify(want)) p.push(`OV-TWIN ${id}: the server's roles ${JSON.stringify(rows.get(id))}, the data's ${JSON.stringify(want)}`);
    }
    if (!TANK || !STAFF) p.push('OV-TWIN the data has no tank-only look or no staff look to play');
    return p;
  },

  'OV-WEAR': async (db) => inTx(db, async () => {
    const p = [];
    await hero(db, true);
    let v = await wear(db, 'druid');
    if (errOf(v) !== 'ok') p.push('OV-WEAR CONTROL a base outfit on a tank answered ' + errOf(v));
    v = await wear(db, TANK);
    if (errOf(v) !== 'ok' || v.outfit.worn !== TANK) p.push(`OV-WEAR the tank look ${TANK} on a tank answered ${errOf(v)}`);
    const keys = await one(db, 'select count(*)::int from public.player_intents where user_id = $1', [A]);
    v = await wear(db, STAFF);
    if (!v || v.error !== 'no_version' || v.role !== 'tank' || !Array.isArray(v.roles) || !v.roles.includes('healer')) p.push(`OV-WEAR the staff look ${STAFF} on a tank answered ${JSON.stringify(v)}`);
    if (await one(db, 'select count(*)::int from public.player_intents where user_id = $1', [A]) !== keys) p.push('OV-WEAR a refused look claimed a key');
    if (await worn(db) !== TANK) p.push('OV-WEAR the reload does not show the tank look worn: ' + JSON.stringify(await worn(db)));
    await staff(db);
    if (await worn(db) !== TANK) p.push('OV-WEAR a weapon change took the saved look off: the reload names ' + JSON.stringify(await worn(db)));
    v = await wear(db, TANK);
    if (!v || v.error !== 'no_version' || v.role !== 'healer') p.push(`OV-WEAR the tank look on a healer answered ${JSON.stringify(v)}`);
    v = await wear(db, STAFF);
    if (errOf(v) !== 'ok' || v.outfit.worn !== STAFF) p.push(`OV-WEAR the staff look on a healer answered ${errOf(v)}`);
    if (await worn(db) !== STAFF) p.push('OV-WEAR the reload does not show the staff look worn');
    v = await wear(db, 'knight');
    if (errOf(v) !== 'ok') p.push('OV-WEAR a base outfit on a healer answered ' + errOf(v));
    v = await wear(db, null);
    if (errOf(v) !== 'ok' || v.outfit.worn !== null) p.push('OV-WEAR taking the look off answered ' + errOf(v));
    return p;
  }),

  'OV-ORDER': async (db) => inTx(db, async () => {
    const p = [];
    await hero(db, false);
    let v = await wear(db, STAFF);
    if (errOf(v) !== 'no_version') p.push('OV-ORDER a staff look on a tank with no Premium answered ' + errOf(v) + ', want no_version');
    v = await wear(db, TANK);
    if (errOf(v) !== 'not_owned') p.push('OV-ORDER a tank look on a tank with no Premium answered ' + errOf(v) + ', want not_owned');
    return p;
  }),
};

async function run(db) {
  const problems = [];
  for (const [name, arm] of Object.entries(ARMS)) {
    try { problems.push(...await arm(db)); }
    catch (e) { if (/HARNESS/.test(String(e && e.message))) throw e; problems.push(`${name} THREW ${String(e && e.message).split('\n')[0].slice(0, 200)}`); }
  }
  return problems;
}

const MUTANTS = [
  { name: 'the roles are not read', fn: SET, find: '    if v_o.roles is not null then', repl: '    if false then', want: /^OV-(WEAR|ORDER) / },
  { name: 'the role is not the server\'s weapon', fn: SET, find: "      v_role := public.hr_role_view(v_uid, p_slot)->>'id';", repl: "      v_role := 'tank';", want: /^OV-WEAR / },
  { name: 'Premium is asked before the version', fn: SET, find: "    if v_o.roles is not null then", repl: "    if not (p_outfit = any (public.hr_outfit_owned(v_uid, p_slot))) then\n      return jsonb_build_object('ok', false, 'error', 'not_owned'); end if;\n    if v_o.roles is not null then", want: /^OV-ORDER / },
  { name: 'a look loses its roles', sql: "update public.hr_outfits set roles = null where roles = '{tank}'", want: /^OV-(TWIN|WEAR) / },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const b = await bootReplay();
      if (m.sql) await b.db.exec(m.sql);
      else {
        const body = ((await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])) || '').replace(/\r/g, '');
        if (body.split(m.find).length !== 2) { console.log('  HARNESS ' + m.name + ': ' + m.fn + ' has no single ' + JSON.stringify(m.find.slice(0, 80))); process.exitCode = 2; return; }
        await b.db.exec(body.replace(m.find, () => m.repl));
      }
      let got;
      try { got = await run(b.db); } catch (e) { console.log('  HARNESS ' + m.name + ': ' + String(e && e.message).slice(0, 200)); process.exitCode = 2; return; }
      const hit = got.find((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 170));
    }
    console.log(escaped ? 'outfit-versions-db --mutate: ' + escaped + ' ESCAPED' : 'outfit-versions-db --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const { db } = await bootReplay();
  const problems = await run(db);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'outfit-versions-db: ' + problems.length + ' FAILED'
    : `outfit-versions-db: green (${Object.keys(ARMS).length} arms: the server's roles are the data's; a look is worn only with a weapon it has a version for, stays saved across a weapon change, and says no_version before not_owned)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
