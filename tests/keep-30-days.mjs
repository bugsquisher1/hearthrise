#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/keep-30-days.mjs — WHAT 1611-keep-30-days.sql DELETES AND WHAT IT MUST KEEP (systems audit item 26, 2026-12-22).
//
//   node tests/keep-30-days.mjs             the guard, on the replayed chain
//   node tests/keep-30-days.mjs --mutate    every planted defect must turn its rule red
//
// ci-step: db-replay | Keep 30 days - old ledger detail rolls up and old hunt tallies go; an open hunt, a last hunt and every total stay
// ci-run: node tests/keep-30-days.mjs
// ci-run: node tools/mutant-gate.mjs node tests/keep-30-days.mjs --mutate
//
//   KD-LEDGER  a row 31 days old goes and one 29 days old stays; the month's totals of gold, XP and count hold across the prune
//   KD-TALLY   a hunt over for 31 days loses its tally and keeps its row; one over for 29 days keeps both
//   KD-TRAIN   a hero's newest training keeps its tally after later hunts (hr_training_section reads the skill it gained); an older one goes
//   KD-LAST    a hero's newest hunt keeps its tally however old it is, and so does every party member's tally of that same hunt
//   KD-ROOMS   (2162-hunts-nobody-keeps.sql) the instance of a hunt no hero keeps goes, and a party closed for 30 days with it; a kept hunt's instance and
//              party, an open party's, one closed for 29 days and an instance made today stay
//   KD-OPEN    an open hunt keeps its tally however long it has been open
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootReplay } from './schema-replay.mjs';

const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
const { one, q } = H;
const [A, B] = H.UIDS;

const group = (db) => one(db, `insert into public.hunt_instances (id, hunt_id, kind) values (gen_random_uuid(), 'mill_cellar', 'party') returning id`);
/* A hunt of `uid` that began `began` days ago and ended `ended` days ago (null: still open), with a tally last written then. */
async function hunt(db, uid, began, ended, instance = null, ground = 'mill_cellar') {
  const inst = instance || await group(db);
  const id = await one(db, `insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason, instance_id)
    values ($1, 0, $5, now() - make_interval(days => $2::int), now() - make_interval(days => $2::int), now() - make_interval(days => coalesce($3::int, 0)), now(),
            now() - make_interval(days => $3::int), case when $3::int is null then null else 'left' end, $4::uuid) returning id`, [uid, began, ended, inst, ground]);
  await db.query(`insert into public.hunt_session_tally (session_id, user_id, slot, kills, updated_at) values ($1, $2, 0, 5, now() - make_interval(days => $3::int))
    on conflict (session_id) do update set updated_at = excluded.updated_at`, [id, uid, ended === null ? 40 : ended]);
  return id;
}
const tallied = (db, id) => one(db, 'select exists (select 1 from public.hunt_session_tally where session_id = $1)', [id]);
const prune = (db) => db.query('select public.hr_hunt_tally_prune(20000)');

const ARMS = {
  'KD-LEDGER': async (db) => {
    const p = [];
    const totals = () => q(db, `select sum(n)::int n, sum(g)::bigint::text g, sum(x)::bigint::text x from (
        select count(*) n, coalesce(sum(gold), 0) g, coalesce(sum(xp), 0) x from public.player_ledger where user_id = $1
        union all select coalesce(sum(n), 0), coalesce(sum(gold_in - gold_out), 0), coalesce(sum(xp_in - xp_out), 0) from public.player_ledger_rollup where user_id = $1) s`, [A]);
    for (const [days, gold, xp] of [[31, 70, 11], [31, -20, 0], [29, 5, 3]]) {
      await db.query(`insert into public.player_ledger (user_id, slot, kind, gold, xp, at) values ($1, 0, 'combat', $2, $3, now() - make_interval(days => $4::int))`, [A, gold, xp, days]);
    }
    const before = JSON.stringify(await totals());
    await db.query('select public.hr_ledger_prune(20000)');
    const after = JSON.stringify(await totals());
    if (before !== after) p.push('the totals read ' + after + ', were ' + before);
    const old = Number(await one(db, `select count(*) from public.player_ledger where user_id = $1 and at < now() - interval '30 days'`, [A]));
    const young = Number(await one(db, `select count(*) from public.player_ledger where user_id = $1 and at between now() - interval '30 days' and now() - interval '28 days'`, [A]));
    if (old !== 0) p.push(old + ' row(s) older than 30 days stay');
    if (young !== 1) p.push('the row 29 days old went');
    return p;
  },
  'KD-TALLY': async (db) => {
    const old = await hunt(db, A, 32, 31), young = await hunt(db, A, 30, 29);
    await hunt(db, A, 2, 1);
    await prune(db);
    const p = [];
    if (await tallied(db, old)) p.push('a hunt over for 31 days keeps its tally');
    if (!(await tallied(db, young))) p.push('a hunt over for 29 days lost its tally');
    if (Number(await one(db, 'select count(*) from public.hunt_sessions where user_id = $1', [A])) !== 3) p.push('a hunt row went with its tally');
    return p;
  },
  'KD-LAST': async (db) => {
    const inst = await group(db);
    const together = [await hunt(db, A, 60, 60, inst), await hunt(db, B, 60, 60, inst)];
    await hunt(db, B, 2, 1);   // B came back and hunted since; for A it is still the last hunt
    await prune(db);
    const p = [];
    if (!(await tallied(db, together[0]))) p.push('a returning hero\'s last hunt lost its tally');
    if (!(await tallied(db, together[1]))) p.push('the last hunt\'s card lost a party member\'s tally');
    return p;
  },
  'KD-TRAIN': async (db) => {
    const yard = await one(db, 'select hunt_id from public.hr_training_grounds order by hunt_id limit 1');
    const first = await hunt(db, A, 60, 59, null, yard), last = await hunt(db, A, 50, 49, null, yard);
    await hunt(db, A, 2, 1);
    await prune(db);
    const p = [];
    if (await tallied(db, first)) p.push('an older training keeps its tally');
    if (!(await tallied(db, last))) p.push('the newest training lost what it gained');
    return p;
  },
  'KD-ROOMS': async (db) => {
    const aged = async (closed, opts = {}) => {
      const id = await group(db);
      await db.query(`update public.hunt_instances set created_at = now() - make_interval(days => $2::int) where id = $1`, [id, opts.made ?? 90]);
      if (closed !== undefined) await db.query(`insert into public.hunt_parties (id, hunt_id, leader_user, leader_slot, max_size, created_at, closed_at)
        values ($1, 'mill_cellar', $2, 0, 4, now() - interval '90 days', now() - make_interval(days => $3::int))`, [id, A, closed]);
      return id;
    };
    const solo = await aged(undefined), today = await aged(undefined, { made: 0 }), shut = await aged(31), young = await aged(29), open = await aged(null), kept = await aged(60);
    await hunt(db, A, 60, 60, kept);
    await prune(db);
    const p = [];
    const has = async (t, id) => one(db, `select exists (select 1 from public.${t} where id = $1)`, [id]);
    for (const [name, id, room, party] of [['a hunt nobody keeps', solo, false, false], ['an instance made today', today, true, false], ['a party closed for 31 days', shut, false, false],
      ['a party closed for 29 days', young, false, true], ['an open party', open, true, true], ['a kept hunt\'s party', kept, true, true]]) {
      const now = [await has('hunt_instances', id), await has('hunt_parties', id)];
      if (now[0] !== room || now[1] !== party) p.push(name + ' keeps [instance, party] ' + JSON.stringify(now) + ', want ' + JSON.stringify([room, party]));
    }
    return p;
  },
  'KD-OPEN': async (db) => {
    const open = await hunt(db, A, 40, null);
    await db.query(`update public.hunt_sessions set entered_at = now() - interval '41 days' where id = $1`, [open]);
    await hunt(db, A, 3, 2);
    await prune(db);
    return (await tallied(db, open)) ? [] : ['an open hunt lost its tally'];
  },
};

/* [rule, name, anchor in hr_hunt_tally_prune, its replacement] */
const MUTANTS = [
  ['KD-TALLY', 'the prune takes a hunt a day early', "s.ended_at < now() - interval '30 days'", "s.ended_at < now() - interval '28 days'", "t.updated_at < now() - interval '30 days'", "t.updated_at < now() - interval '28 days'"],
  ['KD-TALLY', 'the prune never deletes', 'where t.session_id = d.session_id', 'where false and t.session_id = d.session_id'],
  ['KD-LAST', 'the last hunt goes too', 'n.entered_at > s.entered_at)', 'n.entered_at >= s.entered_at)', 'n.entered_at > m.entered_at)', 'n.entered_at >= m.entered_at)'],
  ['KD-LAST', 'the party\'s tallies are not kept', 'm.instance_id = s.instance_id', 'false'],
  ['KD-TRAIN', 'a training goes like any hunt', 'where g.hunt_id = s.hunt_id)', 'where false)'],
  ['KD-TRAIN', 'every training stays', 'n.ended_at > s.ended_at', 'false'],
  ['KD-ROOMS', 'an open party loses its instance', 'where p.id = i.id and p.closed_at is null', 'where false'],
  ['KD-ROOMS', 'nothing but tallies goes', "i.created_at < now() - interval '1 day'", 'false'],
  ['KD-ROOMS', 'a party goes a day early', "p.closed_at < now() - interval '30 days'", "p.closed_at < now() - interval '28 days'"],
  ['KD-OPEN', 'an open hunt is judged by its tally\'s age alone', "and s.ended_at < now() - interval '30 days'", ''],
];

async function heroes(db) {
  for (const u of [A, B]) await H.character(db, M, u, { inv: {}, gold: 0 });
  await db.query('delete from public.hunt_sessions where user_id in ($1, $2)', [A, B]);
}
async function run(db, only) {
  const out = {};
  for (const [name, arm] of Object.entries(ARMS)) {
    if (only && only !== name) continue;
    try { out[name] = await H.inTx(db, async () => { await heroes(db); return arm(db); }); } catch (e) { out[name] = ['threw: ' + String(e && e.message).slice(0, 300)]; }
  }
  return out;
}

let db, M;
try {
  ({ db } = await bootReplay());
  M = await H.loadEdge(H.ROOT);
} catch (e) { console.error('✗ HARNESS: ' + String(e && e.message).slice(0, 500)); process.exit(2); }

const res = await run(db);
let red = 0;
for (const [name, problems] of Object.entries(res)) { console.log((problems.length ? '✗ ' : '✓ ') + name + (problems.length ? ': ' + problems.join('; ') : '')); red += problems.length ? 1 : 0; }
if (red || !process.argv.includes('--mutate')) { console.log('keep-30-days: ' + (red ? red + ' rule(s) RED' : 'green')); process.exit(red ? 1 : 0); }

const FN = "select pg_get_functiondef('public.hr_hunt_tally_prune(integer)'::regprocedure)";
const clean = String(await one(db, FN)).replace(/\r/g, '');
for (const [rule, name, ...edits] of MUTANTS) {
  let text = clean, bad = '';
  for (let i = 0; i < edits.length; i += 2) { if (text.split(edits[i]).length !== 2) bad = edits[i]; text = text.replace(edits[i], () => edits[i + 1]); }
  if (bad) { console.log('✗ HARNESS ' + name + ': anchor not found once: ' + bad); red++; continue; }
  await db.exec(text);
  const said = (await run(db, rule))[rule];
  await db.exec(clean);
  const caught = said.length && !/^threw/.test(said[0]);
  console.log((caught ? '✓ caught: ' : '✗ NOT caught: ') + name + (said.length ? ' (' + said[0].slice(0, 120) + ')' : ''));
  if (!caught) red++;
}
/* the ledger's own dial */
await db.query('update public.hr_ledger_config set retain_days = 90 where only_row');
const kept = (await run(db, 'KD-LEDGER'))['KD-LEDGER'];
console.log((kept.length ? '✓ caught: ' : '✗ NOT caught: ') + 'the ledger keeps 90 days (' + (kept[0] || '') + ')');
if (!kept.length) red++;
console.log('keep-30-days --mutate: ' + (red ? red + ' failure(s)' : 'all ' + (MUTANTS.length + 1) + ' caught'));
process.exit(red ? 1 : 0);
