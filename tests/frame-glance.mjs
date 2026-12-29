#!/usr/bin/env node
// tests/frame-glance.mjs — A HERO NOBODY IS LOOKING AT GETS A GLANCE AT EACH SETTLE, AND IT NEVER SAYS ANYTHING THE SERVER DOES NOT
// (1184-frame-slim.sql + src/session/envelope.js glanceOf, src/session/glance.js stripView; lane/frame-slim, backend-architect,
// 2026-12-07; CLAUDE.md §6, §4 both paths).
//
//   node tests/frame-glance.mjs            the guard
//   node tests/frame-glance.mjs --mutate   the proof: each planted defect is refused by its named §7 arm or turns its case red
//
// THE MEASURE: the replayed chain (PGlite) with a stand-in realtime.send that records each message AND the server's whole projection
// at the instant it was sent (hr_state_of, in the sender's own transaction); the heavy four (one account, four heroes, Krell's Hold,
// tests/per-player-cost.mjs FIXTURES), every hero open in a client.
//   FG-1 VIEWED (hero 0 on screen and asking; heroes 1-3 open, off screen): each off-screen topic's first message is whole, and later
//        ones are glances; hero 0 never gets one. EVERY glance says exactly what the whole projection at its instant says, key for key,
//        on everything it carries (its version, Level, stamina, purse, activity, hunt and hero), and so do the strip's own readers
//        (party-sections.js vitalsOf / assignmentOf) over the glance, through the client's judge (envelope.js glanceOf) and view
//        (glance.js stripView): the strip of an off-screen hero is the server's, never an older copy.
//   FG-COST THE SAME HUNT WITH THE DIAL AT 0 (every member frame whole, as before 1181): every glance saved exactly ONE projection
//        (hr_state_of) and nothing else built one; past each off-screen topic's first frame the bytes sent are at most FG_BYTES_MAX of
//        the dial-0 run's.
//   FG-2 BROWSER OPEN, NOBODY ON SCREEN, NOBODY ASKING (the world tick's commit point): every topic's first frame whole, then glances,
//        each one the server's (FG-1's check).
//   FG-3 THE PARTY'S NEWS GOES WHOLE: on the hunt FG-1 left, a window with another seat's death answers "not held" for an off-screen
//        hero (its whole frame goes); the same window without it glances.
//   FG-4 BROWSER CLOSED (no presence): the tick settles the four and pushes nothing, glance or frame, and writes no memo.
//   FG-5 A SWITCH: the hero the social poll now stamps shown gets its whole frame at the next commit; the others still glance.
//
// mutant-anchors: supabase/migrations/1184-frame-slim.sql
// ci-step: in-page-7 | Frame glances - an off-screen hero's strip is the server's, at a glance's cost; viewed, tick and closed (1181)
// ci-run: node tests/frame-glance.mjs
// ci-run: node tools/mutant-gate.mjs node tests/frame-glance.mjs --mutate
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT, LAST_PATCHED, manifest } from './schema-replay.mjs';
import { FIXTURES, measure } from './per-player-cost.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';
import { applyEnvelope, glanceOf } from '../src/session/envelope.js';
import { stripView } from '../src/session/glance.js';
import { vitalsOf, assignmentOf } from '../src/session/party-sections.js';
import { purseOf } from '../src/session/item-sections.js';

const OWN = '1184-frame-slim.sql';
export const FG_BYTES_MAX = 0.1;
const CHAIN_END = (await manifest()).order.at(-1);
const MUTATE = process.argv.includes('--mutate') || process.argv.includes('--selftest');

const canon = (v) => (Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v));

const STUB = `create schema if not exists realtime;
  create table if not exists realtime.fg_frames (n bigserial primary key, topic text, event text, payload jsonb, whole jsonb, told int);
  create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void
    language sql as $f$ insert into realtime.fg_frames (topic, event, payload, whole, told) values (topic, event, payload,
      case when payload->>'t' in ('state', 'delta', 'glance') then public.hr_state_of(split_part(topic, ':', 2)::uuid, split_part(topic, ':', 3)::int) end,
      (select count(*) from public.hunt_session_events e where e.type in ('rare_drop', 'death', 'ended', 'slot_dry', 'stamina_low') or (e.type = 'level_up' and e.data->>'skill' = 'level'))) $f$;`;

const projections = async (db) => Number((await db.query(`select coalesce(sum(calls), 0)::bigint as n from pg_stat_xact_user_functions
  where schemaname = 'public' and funcname = 'hr_state_of'`)).rows[0].n);

/* What a glance carries, read off an envelope (the glance's or the whole projection's): the comparison is on the glance's own keys. */
function carried(g, whole) {
  const pick = (o, keys) => (o && typeof o === 'object' ? Object.fromEntries(keys.map((k) => [k, o[k] === undefined ? null : o[k]])) : null);
  const h = (e) => (e.hunt && typeof e.hunt === 'object' ? { ...pick(e.hunt, ['session_id', 'hunt_id', 'ended']),
    hero: pick(e.hunt.hero, ['unit', 'level', 'hp', 'hp_max', 'mana', 'mana_max']) } : e.hunt === undefined ? null : e.hunt);
  const of = (e) => ({ version: e.version, level: e.level, stamina: e.stamina, hunt: h(e),
    state: pick(e.state, ['slot', 'gold', 'gold_v', 'active_kind', 'active_id']), ...(g.bank !== undefined ? { bank: e.bank } : {}) });
  return { glance: of(g), whole: of(whole) };
}

/* The strip's readers over a session-shaped reader of `env` (no timeline: an off-screen hero plays no live view). */
const reader = (slot, env) => ({ slot, read: (k) => env[k], serverNow: () => Date.parse(env.now) });
function stripOf(slot, record, glance) {
  const cs = { slot, record, glance, read: (k) => (record ? record.data[k] : undefined), serverNow: () => Date.parse(glance ? glance.env.now : record.data.now) };
  const v = stripView(cs);
  return { vitals: vitalsOf(v), doing: assignmentOf(v), purse: purseOf(v) };
}

/** Each topic's messages, judged. Answers { problems, topics: Map(slot -> { kinds, glances, bytesAfterFirst }) }. */
function readBack(rows, label, shown) {
  const problems = []; const topics = new Map();
  for (const r of rows) {
    const slot = Number(String(r.topic).split(':')[2]);
    /* a hero's push topic only: another topic on the tick (a party's one end line, party-one-unit) is no frame of a hero */
    if (!Number.isInteger(slot)) continue;
    if (!topics.has(slot)) topics.set(slot, { kinds: [], glances: 0, bytesAfterFirst: 0, record: null, held: null });
    const t = topics.get(slot);
    const m = r.payload;
    if (t.kinds.length) t.bytesAfterFirst += Number(r.b);
    t.kinds.push(m.t);
    if (m.t === 'state' || m.t === 'delta') {
      /* the client's record: the whole projection the frame stands for (tests/frame-delta.mjs proves the delta is it) */
      const a = applyEnvelope(t.record, r.whole);
      if (a.applied) { t.record = a.record; t.held = null; }
      continue;
    }
    if (m.t !== 'glance') { problems.push(`${label} s${slot}: a message of kind ${m.t}`); continue; }
    t.glances += 1;
    if (shown.includes(slot)) problems.push(`${label} s${slot}: the hero on screen got a glance (v${m.frame})`);
    const c = carried(m.env, r.whole);
    if (canon(c.glance) !== canon(c.whole)) {
      const keys = Object.keys(c.whole).filter((k) => canon(c.glance[k]) !== canon(c.whole[k]));
      problems.push(`${label} s${slot}: glance v${m.frame} is not the server's projection at its send (differs in ${keys.join(', ')}: ${JSON.stringify(c.glance[keys[0]]).slice(0, 160)} vs ${JSON.stringify(c.whole[keys[0]]).slice(0, 160)})`);
    }
    for (const k of ['client_state', 'inventory', 'hunt_analyzer', 'party']) if (k in m.env) problems.push(`${label} s${slot}: glance v${m.frame} carries ${k}`);
    /* through the client: its judge takes the glance over the record, and the strip reads exactly what the whole projection reads */
    const j = glanceOf(t.record, t.held, m);
    if (!t.record) { if (j.verdict !== 'not_loaded') problems.push(`${label} s${slot}: a glance before any whole frame was judged ${j.verdict}`); continue; }
    if (j.verdict !== 'fresh' || !j.glance) { problems.push(`${label} s${slot}: the client judged glance v${m.frame} ${j.verdict} (record v${t.record.version})`); continue; }
    t.held = j.glance;
    const viaGlance = stripOf(slot, t.record, j.glance);
    const truth = { vitals: vitalsOf(reader(slot, r.whole)), doing: assignmentOf(reader(slot, r.whole)), purse: purseOf(reader(slot, r.whole)) };
    if (canon(viaGlance) !== canon(truth)) problems.push(`${label} s${slot}: the strip over glance v${m.frame} reads ${JSON.stringify(viaGlance).slice(0, 240)}, the server's projection ${JSON.stringify(truth).slice(0, 240)}`);
  }
  return { problems, topics };
}

/** One door on the heavy four: 'watched' (hero 0 asks, shown), 'tick' (open in a client, nobody shown or asking), 'closed' (no client). */
async function runDoor(db, M, door, { dial = 300, after = null } = {}) {
  await db.query('savepoint fg');
  try {
    await db.query('delete from realtime.fg_frames');
    await db.query('update public.hr_tick_config set frame_push = true, frame_own_s = 0, frame_glance_s = $1 where id', [dial]);
    const name = door === 'watched' ? 'krell4_L80_deadly_watched' : 'krell4_L80_deadly_closed';
    const fx = await FIXTURES[name].build(db, M);
    const [uid] = fx.heroes[0];
    /* the engine's own requests carry no JWT, and the asker's marker spares its own echo (index.ts, hr_frame_wanted) */
    await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)`);
    await db.query(`select set_config('hr.frame_self', $1, true)`, [door === 'watched' ? uid.toLowerCase() + ':' + fx.heroes[0][1] : '']);
    await db.query('delete from public.character_presence where user_id = $1', [uid]);
    const shown = door === 'watched' ? [fx.heroes[0][1]] : [];
    if (door !== 'closed') for (const [u, s] of fx.heroes) {
      await db.query('insert into public.character_presence (user_id, slot, seen_at, viewed_at) values ($1, $2, now(), case when $3 then now() end)', [u, s, shown.includes(s)]);
    }
    const p0 = await projections(db);
    await measure(db, M, fx, door === 'watched' ? 'watched' : 'closed', null);
    const p1 = await projections(db);
    const rows = (await db.query(`select topic, payload, whole, told, octet_length(payload::text) as b from realtime.fg_frames order by n`)).rows;
    const stub = rows.filter((r) => r.whole).length;
    const memos = Number((await db.query('select count(*)::int as n from public.hr_frame_memo where user_id = $1', [uid])).rows[0].n);
    const back = readBack(rows, door, shown);
    /* did its party's news land in a window past the first (each frame's count of news events, the hunt's own rows) */
    const told = rows.some((r) => r.told > rows[0].told);
    const extra = after ? await after(db, fx) : null;
    return { ...back, rows, projections: p1 - p0 - stub, memos, shown, told, extra };
  } finally { await db.query('rollback to savepoint fg'); }
}

/* FG-3 and FG-5, on the hunt FG-1 left: the commit point's own rule, asked directly for the fixture's real members and window. */
async function newsAndSwitch(db, fx) {
  const out = {};
  const q1 = async (sql, p) => (await db.query(sql, p)).rows[0];
  const [uid] = fx.heroes[0];
  const sess = async (slot) => (await q1('select id, instance_id from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [uid, slot])) || null;
  const s1 = await sess(1); const s2 = await sess(2);
  if (!s1 || !s2) return { harness: 'heroes 1 and 2 no longer hunt' };
  const { at } = await q1('select settled_to as at from public.hunt_instances where id = $1', [s1.instance_id]);
  const from = new Date(at); const to = new Date(from.getTime() + 18000);
  const member = (s, sid) => JSON.stringify({ user: uid, slot: s, session: sid });
  const held = async (s, sid) => (await q1('select public.hr_frame_own_held($1::jsonb, $2::uuid, 0, $3::timestamptz, $4::timestamptz) as h', [member(s, sid), uid, from.toISOString(), to.toISOString()])).h;
  await db.query('delete from realtime.fg_frames');
  out.quiet = await held(1, s1.id);
  const ev = await q1(`insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values ($1, $2, 2, 'death', $3, '{}'::jsonb) returning id`,
    [s2.id, uid, new Date(from.getTime() + 9000).toISOString()]);
  out.news = await held(1, s1.id);
  await db.query('delete from public.hunt_session_events where id = $1', [ev.id]);
  /* FG-5: hero 1 is now the shown one (the social poll's stamp); hero 2 still off screen */
  await db.query('update public.character_presence set viewed_at = now() where user_id = $1 and slot = 1', [uid]);
  out.switched = await held(1, s1.id);
  out.other = await held(2, s2.id);
  out.glances = Number((await q1(`select count(*)::int as n from realtime.fg_frames where payload->>'t' = 'glance'`)).n);
  return out;
}

export async function run({ patches } = {}) {
  /* a CASE mutant drives the settle on today's engine and src/data, so it stands on the WHOLE chain: the catalogues bounding the engine's
     drops (1244's gear cuts: on a chain cut at 1184 every settle was refused unknown_item, CI 49335375864). No file after 1184 restates
     or pins a body its mutants plant in. */
  const { db } = await bootReplay(patches ? { patches, upTo: CHAIN_END } : undefined);
  await H.pinDice(db);
  const M = await H.loadEdge(H.ROOT);
  await db.exec(STUB);
  await db.query(`set track_functions = 'all'`);   // FG-COST counts hr_state_of calls (pg_stat_xact_user_functions)
  const problems = [];
  const fail = (id, msg) => problems.push(`${id}: ${msg}`);
  await db.query('begin');
  try {
    /* The hunt starts at the real clock, so a rare drop or a dry supply can fall into its windows (3 of 12 draws, Dec 29): that is news, it goes
       whole by design (FG-3's own case), and it is not the quiet hunt FG-COST weighs. Such a draw is drawn again; twelve in a row is a fault. */
    let v = null;
    for (let n = 0; n < 12 && (!v || v.told); n++) v = await runDoor(db, M, 'watched', { after: newsAndSwitch });
    if (v.told) fail('FG-COST', 'HARNESS: twelve hunts in a row had news in their windows');
    for (const p of v.problems) fail('FG-1', p);
    const off = [...v.topics.entries()].filter(([s]) => !v.shown.includes(s));
    if (off.length !== 3 || off.some(([, t]) => t.kinds[0] !== 'state' || t.glances < 1)) {
      fail('FG-1', `the viewed four's off-screen topics read ${JSON.stringify(Object.fromEntries(off.map(([s, t]) => [s, t.kinds])))} (want three, each whole first, then glances)`);
    }
    const z = await runDoor(db, M, 'watched', { dial: 0 });
    for (const p of z.problems) fail('FG-COST', 'the dial-0 run: ' + p);
    const glances = [...v.topics.values()].reduce((a, t) => a + t.glances, 0);
    if (z.projections !== v.projections + glances) {
      fail('FG-COST', `the dial-0 run built ${z.projections} projections, the glancing one ${v.projections} with ${glances} glances (want every glance to save exactly one)`);
    }
    if ([...z.topics.values()].some((t) => t.glances)) fail('FG-COST', 'the dial at 0 still sent a glance');
    const sent = off.reduce((a, [, t]) => a + t.bytesAfterFirst, 0);
    const was = [...z.topics.entries()].filter(([s]) => !z.shown.includes(s)).reduce((a, [, t]) => a + t.bytesAfterFirst, 0);
    const ratio = was ? sent / was : NaN;
    if (!(ratio <= FG_BYTES_MAX)) fail('FG-COST', `past each off-screen topic's first frame ${sent} bytes went, ${(ratio * 100).toFixed(1)}% of the dial-0 run's ${was} (most ${FG_BYTES_MAX * 100}%)`);
    const x = v.extra || {};
    if (x.harness) fail('FG-3', 'HARNESS: ' + x.harness);
    else {
      if (x.quiet !== true || x.news !== false) fail('FG-3', `a quiet window held ${x.quiet}, one with another seat's death ${x.news} (want a glance, then the whole frame)`);
      if (x.switched !== false || x.other !== true) fail('FG-5', `after the switch the shown hero held ${x.switched}, the one still off screen ${x.other} (want whole, then a glance)`);
    }
    const t = await runDoor(db, M, 'tick');
    for (const p of t.problems) fail('FG-2', p);
    if (t.topics.size !== 4 || [...t.topics.values()].some((o) => o.kinds[0] !== 'state' || o.glances < 1)) {
      fail('FG-2', `the tick's topics read ${JSON.stringify(Object.fromEntries([...t.topics].map(([s, o]) => [s, o.kinds])))} (want all four, whole first, then glances)`);
    }
    const c = await runDoor(db, M, 'closed');
    /* a hero's push topics only (another topic, a party's end line, is no hero's frame: readBack) */
    const heroRows = c.rows.filter((r) => Number.isInteger(Number(String(r.topic).split(':')[2])));
    if (heroRows.length !== 0 || c.memos !== 0) fail('FG-4', `with the browser closed the tick pushed ${heroRows.length} messages and wrote ${c.memos} memo rows (want none)`);
    return { problems, v, z, t, c, glances, ratio, sent, was };
  } finally { await db.query('rollback'); }
}

/* SQL defects: each must be refused by its named §7 arm on apply ('apply'), or, past §7, turn the guard's own case red ('case'). */
const MUTANTS = [
  { id: 'shown_glanced', expect: '§7(c)', why: 'a hero on a screen gets a glance, so its windows read an older copy',
    from: '    if public.hr_frame_viewed(p_user, p_slot) then return false; end if;', to: '' },
  { id: 'news_glanced', expect: '§7(c)', why: 'the party\'s news goes as a glance, so the alerts never hear it',
    from: '    if public.hr_frame_news(p_session, p_from, p_to) then return false; end if;', to: '' },
  { id: 'seat_news_only', expect: 'FG-3', kind: 'case', why: 'only the hero\'s own events are news, so another seat\'s end leaves its party view old',
    from: "      join public.hunt_sessions h on h.id = h0.id or (h0.instance_id is not null and h.instance_id = h0.instance_id)",
    to: '      join public.hunt_sessions h on h.id = h0.id' },
  { id: 'stale_copy_glanced', expect: '§7(c)', why: 'a whole copy older than the dial is glanced over forever',
    from: '     where m.user_id = p_user and m.slot = p_slot and m.at > now() - make_interval(secs => v_s) and m.at <= now()',
    to: '     where m.user_id = p_user and m.slot = p_slot' },
  { id: 'ended_glanced', expect: '§7(c)', why: 'a hunt that just ended goes as a glance',
    from: "    if not exists (select 1 from public.hunt_sessions h where h.id = p_session and h.user_id = p_user and h.slot = p_slot and h.ended_at is null) then",
    to: '    if false then' },
  { id: 'asker_glanced', expect: '§7(c)', why: 'the asker\'s own frame is replaced by a glance',
    from: '     and (p_project_user is null or p_project_slot is null or v_user <> p_project_user or v_slot <> p_project_slot)', to: '' },
  { id: 'bank_always', expect: '§7(b)', why: 'every glance carries the whole Storage, so nothing is cut when nothing moved',
    from: '    if v_had is distinct from v_sum then v_env := v_env || jsonb_build_object(\'bank\', v_bank); end if;',
    to: '    v_env := v_env || jsonb_build_object(\'bank\', v_bank);' },
  { id: 'bank_never', expect: '§7(b)', why: 'a glance never carries the Storage, so a deposit off screen never reaches the shown hero',
    from: '    if v_had is distinct from v_sum then v_env := v_env || jsonb_build_object(\'bank\', v_bank); end if;', to: '' },
  { id: 'quote_restates_pool', expect: '§7(e)', why: 'the hunting block\'s quote restates the pool again, so the section moves every save',
    from: "      q := q - 'at' - 'ms';", to: "      q := q;" },
  { id: 'hidden_stamped', expect: '§7(f)', why: 'a hidden page\'s poll stamps its hero shown',
    from: '  if p_slot is not null and p_slots is not null and p_slot = any (p_slots) then', to: '  if p_slot is not null then' },
  { id: 'memo_no_sum', expect: '§7(g)', why: 'a whole frame does not record its Storage, so the next glance carries it again',
    from: "    values (p_user, p_slot, v_d.version, v_d.keys, v_d.sums, now(), left(md5(coalesce(v_env->'bank', '{}'::jsonb)::text), 16))",
    to: '    values (p_user, p_slot, v_d.version, v_d.keys, v_d.sums, now(), null)' },
  /* past §7: the probe's glance compares itself, so a glance that reads the wrong field passes its own check; the engine run's does not */
  { id: 'mana_full', expect: 'FG-1', kind: 'case', why: 'the glance shows a full mana pool instead of the hunt\'s, so the strip shows the wrong bar',
    from: "        'mana', coalesce(v_me->((v_uf->>'mana')::int), v_me->((v_uf->>'maxMana')::int), v_vit->'max_mana'),",
    to: "        'mana', coalesce(v_me->((v_uf->>'maxMana')::int), v_vit->'max_mana')," },
  { id: 'stamina_now', expect: 'FG-1', kind: 'case', why: 'the glance reads the pool at the wall clock, not at the hunt\'s settled instant the projection states',
    from: "    'level', v_lvl, 'stamina', public.hr_stamina_view(p_user, p_slot), 'hunt', v_hunt);",
    to: "    'level', v_lvl, 'stamina', jsonb_build_object('ms', public.hr_stamina_of(p_user, p_slot, now()), 'at', now(), 'max_ms', public.hr_stamina_cap(p_user, p_slot, now()), 'hunting', true), 'hunt', v_hunt);" },
  { id: 'glance_projects', expect: 'FG-COST', kind: 'case', why: 'a glance builds the whole character anyway, so it saves no database time',
    from: '    v_env := public.hr_frame_glance_of(p_user, p_slot);', to: '    perform public.hr_state_of(p_user, p_slot); v_env := public.hr_frame_glance_of(p_user, p_slot);' },
];

async function main() {
  if (MUTATE) {
    const own = readFileSync(join(ROOT, 'supabase', 'migrations', OWN), 'utf8');
    let bad = 0;
    for (const m of MUTANTS) {
      if (own.split(m.from).length !== 2) { bad += 1; console.error(`  ✗ ${m.id}: anchor matched ${own.split(m.from).length - 1} times (the guard is stale)`); continue; }
      const patches = new Map([[OWN, [[m.from, m.to]]]]);
      let verdict;
      try {
        if (m.kind === 'case') { const r = await run({ patches }); verdict = r.problems.join(' | ') || 'GREEN'; }
        else { await bootReplay({ patches, upTo: LAST_PATCHED }); verdict = 'APPLIED'; }
      } catch (e) {
        if (e && e.harness) { bad += 1; console.error(`  ✗ ${m.id}: harness: ${String(e.message).split('\n')[0]}`); continue; }
        verdict = String((e && e.message) || e) + ' ' + JSON.stringify((e && e.failures) || []);
      }
      const caught = m.kind === 'case' ? verdict.split(' | ').some((p) => p.startsWith(m.expect + ':')) : verdict.includes('frame-slim ' + m.expect);
      if (caught) console.log(`  ✓ ${m.id} caught by ${m.expect} (${m.why})`);
      else { bad += 1; console.error(`  ✗ ${m.id} NOT caught by ${m.expect} (${verdict.split('\n')[0].slice(0, 240)})`); }
    }
    if (bad) { console.error(`frame-glance --mutate: ${bad} of ${MUTANTS.length} defects not caught`); return 1; }
    console.log(`frame-glance --mutate: ${MUTANTS.length}/${MUTANTS.length} defects caught, each by its named arm`);
    return 0;
  }
  let r;
  try { r = await run(); } catch (e) { console.error('frame-glance: HARNESS ' + ((e && e.stack) || e)); return 2; }
  const kb = (b) => (b / 1024).toFixed(1) + ' KB';
  console.log(`  viewed: ${r.glances} glances; past each off-screen topic's first frame ${kb(r.sent)} went, ${kb(r.was)} with the dial at 0 (${(r.ratio * 100).toFixed(1)}%); `
    + `projections ${r.v.projections} (dial 0: ${r.z.projections})`);
  console.log(`  tick: ${[...r.t.topics.values()].reduce((a, t) => a + t.glances, 0)} glances on ${r.t.topics.size} topics; closed: ${r.c.rows.length} messages, ${r.c.memos} memos`);
  if (r.problems.length) { for (const p of r.problems) console.error('  ✗ ' + p); console.error(`frame-glance: ${r.problems.length} problem(s)`); return 1; }
  console.log('frame-glance: OK - an off-screen hero gets glances that say what the server says, a projection saved each; news, a switch and an old copy go whole; closed pushes nothing');
  return 0;
}

if (isMain(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error('frame-glance: HARNESS ' + ((e && e.stack) || e)); process.exit(2); });
