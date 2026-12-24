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
//   KD-ROOMS   (2261-hunts-nobody-keeps.sql) the instance of a hunt no hero keeps goes, and a party closed for 30 days with it; a kept hunt's instance and
//              party, an open party's, one closed for 29 days and an instance made today stay
//   KD-SEEN    (2261) A PRUNE THE PLAYER NEVER SEES: a party of four that hunted through the real engine, its party closed 40 days ago, and a second party
//              in town. Every row of every public table is read before and after: only the rows named to go are gone, nothing is added or changed, and
//              each hero's whole envelope, party view, party notices and the page others read of it are the same to the byte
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
  'KD-SEEN': async (db) => {
    const p = [];
    const h = await H.hunter(db, M, { party: [{ ...H.STRONG }, { ...H.STRONG }, { ...H.STRONG }, { ...H.STRONG }] });
    await H.settleTo(db, M, h.from + 240000);
    if (!(Number(await one(db, 'select sum(kills) from public.hunt_session_tally where session_id = any ($1::uuid[])', [h.sids])) > 0)) p.push('CONTROL: the party\'s hunt killed nothing');
    /* the hunt ends and its party closes, 40 days ago: each hero's newest hunt, so its rows are read by its card */
    await db.query(`update public.hunt_sessions set entered_at = now() - interval '41 days', hunt_from = now() - interval '41 days', ended_at = now() - interval '40 days', end_reason = 'left' where id = any ($1::uuid[])`, [h.sids]);
    await db.query(`update public.hunt_session_tally set updated_at = now() - interval '40 days' where session_id = any ($1::uuid[])`, [h.sids]);
    await db.query('delete from public.hunt_party_members where party_id = $1', [h.party]);
    await db.query(`update public.hunt_parties set created_at = now() - interval '41 days', closed_at = now() - interval '40 days' where id = $1`, [h.party]);
    await db.query(`update public.hunt_instances set created_at = now() - interval '41 days' where id = $1`, [h.party]);
    const [LEAD, MATE] = H.UIDS;
    const party = async (closed, seats, room = true) => {
      const id = await group(db);
      if (room) await db.query(`update public.hunt_instances set created_at = now() - interval '50 days' where id = $1`, [id]);
      else await db.query('delete from public.hunt_instances where id = $1', [id]);
      await db.query(`insert into public.hunt_parties (id, hunt_id, leader_user, leader_slot, max_size, created_at, closed_at)
        values ($1, 'mill_cellar', $2, 0, 4, now() - interval '50 days', now() - make_interval(days => $3::int))`, [id, LEAD, closed]);
      for (const [i, u] of seats.entries()) await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 0, $3)', [id, u, i]);
      return id;
    };
    const town = await party(null, [LEAD, MATE]), shut = await party(45, []);
    const left = await party(45, [H.UIDS[2]], false);   // closed with a seat never cleared: kept whole
    const solo = await group(db);
    await db.query(`update public.hunt_instances set created_at = now() - interval '50 days' where id = $1`, [solo]);
    await db.query(`insert into public.hunt_party_invites (party_id, from_user, from_slot, to_user, to_slot, created_at) values ($1, $2, 0, $3, 0, now() - interval '45 days')`, [shut, LEAD, MATE]);
    /* its Party Guide and who paid for him go with it; the one the party in town hired stays */
    for (const id of [shut, town]) {
      await db.query(`insert into public.party_guides (party_id, guide, shares, hired_at) select $1, g.guide, 1, now() - interval '45 days' from public.hr_guides g order by g.guide limit 1`, [id]);
      await db.query('insert into public.party_guide_shares (party_id, user_id, slot, n) values ($1, $2, 0, 1)', [id, LEAD]);
    }
    const tables = (await q(db, `select c.relname as t from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relispartition order by 1`)).map((x) => x.t);
    const rows = async () => { const m = {}; for (const t of tables) m[t] = (await q(db, `select to_jsonb(x)::text as r from public."${t}" x`)).map((x) => x.r).sort(); return m; };
    const seen = async () => {
      const o = {};
      for (const u of H.UIDS) {
        await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [u]);
        for (const [n, sql, a] of [['envelope', 'select public.hr_state_of($1::uuid, 0)::text', [u]], ['party', 'select public.hr_hunt_party_view($1::uuid, 0)::text', [u]],
          ['company', 'select public.hr_company_view($1::uuid, 0)::text', [u]], ['notices', 'select public.hr_party_notices_view($1::uuid, 0)::text', [u]],
          ['invites', 'select public.hr_party_invites_view($1::uuid, 0)::text', [u]], ['hunt', 'select public.hr_hunt_section_view($1::uuid, 0)::text', [u]],
          ['page', 'select public.hr_inspect(public.hr_character_name($1::uuid, 0), 0)::text', [u]]]) o[n + ' of hero ' + H.UIDS.indexOf(u)] = await one(db, sql, a);
      }
      await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
      return o;
    };
    /* the page others read counts its readers, so what a player sees is read once before the first count of rows and once after the last */
    const saw = await seen(), was = await rows();
    if (!(tables.length > 100) || !String(saw['envelope of hero 0']).includes(town)) p.push('CONTROL: ' + tables.length + ' tables read, the envelope names the party in town: ' + String(saw['envelope of hero 0']).includes(town));
    await prune(db);
    const now = await rows(), sees = await seen();
    const gone = [];
    for (const t of tables) {
      const left0 = new Map();
      for (const r of now[t]) left0.set(r, (left0.get(r) || 0) + 1);
      for (const r of was[t]) { const n = left0.get(r) || 0; if (n) left0.set(r, n - 1); else { const j = JSON.parse(r); gone.push(t + ' ' + (['hunt_party_invites', 'party_guides', 'party_guide_shares'].includes(t) ? j.party_id : j.id || j.session_id)); } }
      const added = [...left0.values()].reduce((a, n) => a + n, 0);
      if (added) p.push(`${added} row(s) of ${t} added or changed`);
    }
    const want = [`hunt_instances ${solo}`, `hunt_instances ${shut}`, `hunt_parties ${shut}`, `hunt_party_invites ${shut}`, `party_guides ${shut}`, `party_guide_shares ${shut}`].sort();
    if (gone.sort().join() !== want.join()) p.push('the rows gone are ' + gone.join(', ') + '; want ' + want.join(', ') + ` (the hunt they had ${h.party}, in town ${town}, a seat left ${left})`);
    for (const k of Object.keys(saw)) if (saw[k] !== sees[k]) p.push('a player sees another ' + k);
    if (process.argv.includes('--show')) console.log(`  KD-SEEN: ${tables.length} tables, ${Object.values(was).reduce((a, x) => a + x.length, 0)} rows read twice; ${Object.keys(saw).length} views, ${Object.values(saw).join('').length} characters; gone: ${gone.join(', ')}`);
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

/* [rule, name, anchor in hr_hunt_tally_prune or hr_hunt_rooms_prune, its replacement] */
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
  ['KD-SEEN', 'a closed party goes with a seat in it', 'where m.party_id = p.id)', 'where false)'],
  ['KD-SEEN', 'the party of a hunt a hero keeps goes', 'where s.instance_id = p.id)', 'where false)', 'where i.id = p.id)', 'where false)'],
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
    try { out[name] = await H.inTx(db, async () => { if (name !== 'KD-SEEN') await heroes(db); return arm(db); }); } catch (e) { out[name] = ['threw: ' + String(e && e.message).slice(0, 300)]; }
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
const tallies = String(await one(db, FN)).replace(/\r/g, ''), rooms = String(await one(db, FN.replace('tally_prune(integer)', 'rooms_prune(integer,uuid)'))).replace(/\r/g, '');
for (const [rule, name, ...edits] of MUTANTS) {
  const clean = rooms.includes(edits[0]) ? rooms : tallies;   // the prune, or the rooms' half of it (2261)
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
