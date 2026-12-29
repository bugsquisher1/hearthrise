#!/usr/bin/env node
// tests/two-parties-db.mjs — A SECOND PLAYER'S FOUR JOIN A HUNT THAT RUNS, through the real verbs and the real engine (3611-two-parties.sql; Tyler 2026-12-29)
//   TD-1  the switch off: a full party that hunts takes nobody in, as before
//   TD-2  the switch on: four join four mid-hunt, all eight hunt, fight and are paid, and nobody is sent home
//   TD-3  eight may enter no other ground (`party_too_big`)
//   TD-4  the first player goes home: the second hunts on and leads
//   TD-5  the grounds in the server's rule are src/data/party.js's
// ci-step: in-page-63 | Two parties in one hunt - a friend's four join a running hunt, and either party goes home alone
// ci-run: node tests/two-parties-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/two-parties-db.mjs --mutate
// mutant-anchors: none — the mutants replace a function in the test's own database
// Exit: 0 green · 1 red · 2 harness.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openWorld } from '../tools/qa/local-world.mjs';
import { playerOf, idem } from '../tools/qa/two-parties.mjs';
import { PARTY } from '../src/data/party.js';

const G = 'bellstone_cut', MUTATE = process.argv.includes('--mutate');
const MUTANTS = {
  'TD-2': "create or replace function public.hr_party_cap_for(p_party uuid, p_user uuid) returns integer language sql stable set search_path = public, pg_catalog as $$ select 4 $$",
  'TD-3': "create or replace function public.hr_two_parties_ground(p_hunt text) returns boolean language sql immutable set search_path = public, pg_catalog as $$ select true $$",
};

/** Play it in a fresh world; `plant`, the SQL of a mutant. Returns the red arms. */
async function play(plant) {
  const w = await openWorld({ tickMs: false }), red = [], bad = (arm, why) => red.push(arm + ': ' + why);
  const q = async (s, p) => (await w.db.query(s, p)).rows;
  try {
    if (plant) await q(plant);
    const A = await playerOf(w, 'tyler'), B = await playerOf(w, 'andy');
    const ask = () => A.rpc('hr_hunt_party_invite', { p_slot: 0, p_name: B.names[0], p_idem: idem() });
    const invite = async () => {
      const said = await ask();
      const list = (await q('select public.hr_party_invites_view($1, 0) as v', [B.uid]))[0].v || [];
      if (!list.length) throw new Error('no invitation: ' + JSON.stringify(said).slice(0, 200));
      return list[0];
    };
    /* off: a full party that hunts takes nobody in */
    await A.rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: G, p_idem: idem() });
    const off = await ask();
    if (!off || off.ok !== false || off.error !== 'party_hunting') bad('TD-1', 'switched off, the invitation said ' + JSON.stringify(off).slice(0, 160));
    await q("update public.hr_feature_switches set scope = 'everyone' where switch_id = 'two_parties'");
    await w.skip(3);
    let inv; try { inv = await invite(); } catch (e) { if (!plant) throw e; bad('TD-2', e.message); return red; }
    const joined = await B.rpc('hr_hunt_party_join_with', { p_slot: 0, p_invite: inv.id, p_bring: [1, 2, 3], p_idem: idem() });
    const seated = ((await A.party()) || {}).members || [];
    if (seated.length !== 8) { bad('TD-2', 'the party holds ' + seated.length + ' after the Join: ' + JSON.stringify(joined).slice(0, 160)); return red; }
    /* the other ground first: more than four are refused there, and no hero moves */
    const other = await (async () => { await q("update public.hunt_parties set hunt_id = 'mosslight_glade' where closed_at is null"); const v = (await q("select public.hr_hunt_enter_check($1, 0, 'mosslight_glade', '[]'::jsonb, 0, null) as v", [B.uid]))[0].v; await q('update public.hunt_parties set hunt_id = $1 where closed_at is null', [G]); return v; })();
    if (!other || other.error !== 'party_too_big') bad('TD-3', 'eight on another ground: ' + JSON.stringify(other).slice(0, 160));
    if (plant && red.length) return red;
    for (let s = 0; s < 4; s++) {
      const bag = (await q('select public.hr_hunt_saved_bag($1, $2) as v', [B.uid, s]))[0].v;
      const r = await B.rpc('hr_hunt_enter', { p_slot: s, p_hunt: G, p_bag: bag, p_preset: 0, p_hours: null, p_idem: idem() });
      if (!r || r.ok !== true) bad('TD-2', B.names[s] + ' could not enter: ' + JSON.stringify(r).slice(0, 160));
    }
    const xp = async (P) => Number((await q('select sum(level_xp)::bigint as xp from public.player_state where user_id = $1', [P.uid]))[0].xp);
    const [a0, b0] = [await xp(A), await xp(B)];
    await w.skip(5);
    const open = async (P) => Number((await q('select count(*) as n from public.hunt_sessions where user_id = $1 and ended_at is null', [P.uid]))[0].n);
    const at = await A.party();
    if ((await open(A)) !== 4 || (await open(B)) !== 4) bad('TD-2', 'hunting: ' + (await open(A)) + ' and ' + (await open(B)) + ' of four each');
    if (!((await xp(A)) > a0 && (await xp(B)) > b0)) bad('TD-2', 'five minutes together paid a party no Level XP');
    if (at.members.length !== 8) bad('TD-2', 'the party view names ' + at.members.length);
    for (let s = 0; s < 4; s++) await A.rpc('hr_hunt_leave', { p_slot: s, p_idem: idem() });
    await w.skip(1);
    for (let s = 0; s < 4; s++) await A.rpc('hr_hunt_party_leave', { p_slot: s, p_idem: idem() });
    const b1 = await xp(B);
    await w.skip(5);
    const left = await B.party();
    if ((await open(B)) !== 4 || !((await xp(B)) > b1)) bad('TD-4', 'the second party stopped hunting when the first went home');
    if (!left || left.members.length !== 4 || left.max !== 4 || left.leader_seat !== left.self_seat) bad('TD-4', 'the second party is not a party of four that its first hero leads: ' + JSON.stringify(left && { n: left.members.length, max: left.max, lead: left.leader_seat, self: left.self_seat }));
    const src = (await q("select prosrc from pg_proc where proname = 'hr_two_parties_ground'"))[0].prosrc;
    const sql = [...src.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort().join();
    if (!plant && sql !== [...PARTY.twoPartyGrounds].sort().join()) bad('TD-5', 'the server says ' + sql);
    return red;
  } finally { await w.close(); }
}

try {
  if (!MUTATE) {
    const red = await play(null);
    for (const r of red) console.log('RED ' + r);
    if (!red.length) console.log('PASS two-parties-db: TD-1 to TD-5');
    process.exit(red.length ? 1 : 0);
  }
  /* a process holds one world, so each mutant plays in its own */
  const one = process.argv.find((a) => a.startsWith('--one='));
  if (one) { const arm = one.slice(6), red = await play(MUTANTS[arm]), hit = red.some((r) => r.startsWith(arm)); console.log((hit ? 'caught ' : 'MISSED ') + arm + ' ' + red.join('; ')); process.exit(hit ? 0 : 1); }
  const codes = await Promise.all(Object.keys(MUTANTS).map((arm) => new Promise((done) => spawn(process.execPath, [fileURLToPath(import.meta.url), '--mutate', '--one=' + arm], { stdio: 'inherit' }).on('exit', (c) => done(c ?? 2)))));
  process.exit(codes.includes(2) ? 2 : codes.some((c) => c) ? 1 : 0);
} catch (e) { console.error('HARNESS ' + (e.stack || e)); process.exit(2); }
