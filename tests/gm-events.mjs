#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-events.mjs — THE EVENTS PAGE'S SERVER (supabase/migrations/2060-gm-events.sql): only a Game Master makes an event, an event pays by the
// game's rules, and nothing done on the page moves XP already paid. The page itself: tests/gm-events-page.mjs.
//
//   node tests/gm-events.mjs [--only=GE-DOOR,…]   the guard, on the replayed chain
//   node tests/gm-events.mjs --mutate             every planted defect must turn its arm red
//
// Every call runs as PostgREST runs it: the subject, the request path, `set role authenticated` (or anon).
//   GE-DOOR    ★ an ordinary player, a player whose token claims to be staff, one with no session and anon: refused by each of the three calls,
//              whatever they send, nothing written, a copy of the Game Master's own request with its key too; every helper, the table and its sequence are closed to every request role and to the engine
//   GE-RULES   +10% to +25% and never more; an hour to fourteen days; never in the past, never past ninety days; two at once refused, an end that
//              meets a start allowed; a name in English always; no marker, no blocked word; a check writes nothing; a lost answer's repeat makes no second
//   GE-APART   a catalogue file whose event would run into one of the page's fails whole, one beside it lands; the page can't run into the catalogue;
//              the catalogue's own file applied again leaves every page event as it was; a catalogue id is never one of the page's
//   GE-LOCK    not even the owner deletes an event, moves its start or its size, or ends it in the past
//   GE-VIEWED / GE-CLOSED   A HUNT STOPPED OR EXTENDED UNDER: a hunt viewed (16 s settles) and one with the browser closed (settled only afterwards)
//              earn to the unit what they earn when the event is never touched; the stop lands ahead of anything a settle can have reached
//   GE-LATE    a hunt settled only after an event is over is paid for the event's own minutes, as a catalogue event of the same hours pays
//   GE-CAP     were two ever on at once, a kill pays +25% and no more
//   GE-VIEW    the envelope carries the names, the line and the decorations to every account; a cancelled event is not listed; one just over is, as `over`
//   GE-SAY     System says a start, its line, a moved end and an end, each once, whichever minute the announcer misses; a cancelled event is never named
//   GE-LOG     each change is in the Game Master's log; the thirty-first change of a day is refused, a stop never is; past 120 reads a minute none is let in or logged
//
// Exit: 0 green · 1 red · 2 harness.
// ci-step: db-replay-11 | The Events page - Game Master only, the cap, one at a time, and no change moves XP already paid
// ci-run: node tests/gm-events.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-events.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gmPass } from './_gm-lock.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUTATE = process.argv.includes('--mutate');
const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
const { one, q, inTx, UIDS } = H;
const UID = UIDS[0], GM = '000000c9-0000-4000-8000-0000000e2060';
const MIN = 60000, HOUR = 60 * MIN;
const GROUND = 'meadowbrook_thicket', GLADE = 'mosslight_glade';
const HERO = { level: 20, inv: { cooked_shrimp: 60 }, bag: [{ item: 'cooked_shrimp', qty: 50 }], gold: 1000000, realGround: true, hunt: GROUND };
const key = () => crypto.randomUUID();
const js = (v) => JSON.stringify(v === undefined ? null : v);
const iso = (ms) => (ms === null || ms === undefined ? null : new Date(ms).toISOString());
const REFUSED = '{"ok":false,"error":"refused"}';

/* One call as the API makes it. `role` anon has no subject; `claims` adds what a forged token would say of itself. */
async function call(db, uid, sql, params, o = {}) {
  const fn = /public\.(hr_[a-z0-9_]+)/.exec(sql);
  await db.query('savepoint ge_call');
  try {
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.path', $3, true)`,
      [uid || '', uid ? js({ ...(uid === GM ? await gmPass(db, uid) : { sub: uid, role: 'authenticated' }), ...(o.claims || {}) }) : '', '/rpc/' + (fn ? fn[1] : '')]);
    await db.query('set local role ' + (o.role || 'authenticated'));
    const r = (await db.query(sql, params)).rows[0];
    await db.query('reset role');
    await db.query('release savepoint ge_call');
    return r ? Object.values(r)[0] : undefined;
  } catch (e) { await db.query('rollback to savepoint ge_call'); return { raised: String(e.message).split('\n')[0], code: e.code }; }
  finally { await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true), set_config('request.path', '', true)`); }
}
const MAKE = 'select public.hr_gm_event_make($1, $2::int, $3, $4::timestamptz, $5::timestamptz, $6::jsonb, $7::jsonb, $8::text[], $9::boolean, $10::uuid)';
const make = (db, e = {}, o = {}) => call(db, o.uid === undefined ? GM : o.uid, MAKE, [e.type || 'xp_bonus', e.pm === undefined ? 1250 : e.pm, e.ground || null, iso(e.from), iso(e.to),
  js(e.name || { en: 'Probe Event' }), e.said ? js(e.said) : null, e.decor || null, e.check === undefined ? false : e.check, e.idem === undefined ? key() : e.idem], o);
const end = (db, id, ms, o = {}) => call(db, o.uid === undefined ? GM : o.uid, 'select public.hr_gm_event_end($1, $2::timestamptz, $3::uuid)', [id, iso(ms), o.idem === undefined ? key() : o.idem], o);
const list = (db, o = {}) => call(db, o.uid === undefined ? GM : o.uid, 'select public.hr_gm_event_list()', [], o);
const clock = async (db) => Number(await one(db, 'select floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text'));
const count = (db) => one(db, 'select count(*)::int from public.hr_gm_events');
/* An event already under way, as the page made it some time ago (the page itself never starts one in the past). */
const running = async (db, from, to, o = {}) => one(db, `insert into public.hr_gm_events (type_id, pm, ground, starts_at, ends_at, planned, names, said, decor)
  values ($1, $2, $3, $4::timestamptz, $5::timestamptz, $5::timestamptz, $6::jsonb, $7::jsonb, $8::text[]) returning event_id`,
[o.type || 'xp_bonus', o.pm || 1250, o.ground || null, iso(from), iso(to), js(o.name || { en: 'Probe Event' }), js(o.said || {}), o.decor || []]);
const catalogue = (db, id, from, hours, o = {}) => db.query(`insert into public.hr_live_events (event_id, type_id, pm, scope, first_at, hours, every_days, until_at, name, start_words, end_words)
  values ($1, $2, $3, $4::text[], $5::timestamptz, $6, null, null, 'Probe Row', 'The probe started.', 'The probe ended.')`, [id, o.type || 'xp_bonus', o.pm || 1250, o.scope || ['world'], iso(from), hours]);
const flip = (db, sw, scope) => db.query('update public.hr_feature_switches set scope = $2, accounts = $3::uuid[] where switch_id = $1', [sw, scope, []]);
const attempt = async (db, fn) => { await db.query('savepoint ge_try'); try { await fn(); await db.query('release savepoint ge_try'); return null; } catch (e) { await db.query('rollback to savepoint ge_try'); return e; } };
const windows = (db, from, to, uid = UID) => one(db, 'select public.hr_live_xp_windows($1::uuid, $2, $3::timestamptz, $4::timestamptz)', [uid, GROUND, iso(from), iso(to)]);
const lx = (s) => Number(s.level_xp), ev = (s) => Number((s.tally && s.tally.xp_event) || 0);
const cuts = async (db, M, ts) => { for (const t of ts) { const r = await H.settleTo(db, M, t); if (r && r.skipped === 'no_hunt') break; } };
const every = (from, step, to) => { const out = []; for (let t = from + step; t < to; t += step) out.push(t); return out.concat([to]); };

/* THE HUNT UNDER A CHANGE: three runs of one hunt with one set of dice, the event untouched, stopped mid-hunt, extended mid-hunt. */
async function underChange(db, M, viewed) {
  const bad = [], h = await H.hunter(db, M, { ...HERO, minutesAgo: 12 }), mid = h.from + 8 * MIN, last = h.from + 11 * MIN;
  const run = async (change) => {
    await db.query('savepoint ge_run');
    const id = await running(db, h.from + 3 * MIN, h.from + 3 * HOUR);
    let paid = null, r = null;
    if (viewed) { await cuts(db, M, every(h.from, 16000, mid)); paid = await H.snapshot(db, h.sid, UID); }
    if (change) {
      const now = await clock(db), before = await windows(db, h.from, now + 34000);
      r = await end(db, id, change === 'stop' ? null : h.from + 5 * HOUR);
      if (!r || r.ok !== true) bad.push('the ' + change + ' was answered ' + js(r));
      else if (change === 'stop' && (Date.parse(r.event.ends) < now + 40000 || Date.parse(r.event.ends) > now + 101000)) bad.push('the stop lands ' + (Date.parse(r.event.ends) - now) + ' ms from now');
      if (js(await windows(db, h.from, now + 34000)) !== js(before)) bad.push('the ' + change + ' moved what the last twelve minutes pay: ' + js(before));
      const kept = await H.snapshot(db, h.sid, UID);
      if (paid && js(kept) !== js(paid)) bad.push('the ' + change + ' itself moved the hero');
    }
    await cuts(db, M, viewed ? every(mid, 16000, last) : [last]);
    const s = await H.snapshot(db, h.sid, UID);
    await db.query('rollback to savepoint ge_run');
    return s;
  };
  const left = await run(null), stopped = await run('stop'), extended = await run('extend');
  if (!(ev(left) > 0)) bad.push('CONTROL: the event paid nothing');
  for (const [name, s] of [['stopped', stopped], ['extended', extended]]) if (js(s) !== js(left)) bad.push('with the event ' + name + ' the hunt earned ' + lx(s) + ' (' + ev(s) + ' the event\'s), untouched ' + lx(left) + ' (' + ev(left) + ')');
  console.log('  ' + (viewed ? 'GE-VIEWED' : 'GE-CLOSED') + ' 11 min, the event from minute 3: ' + ev(left) + ' the event\'s untouched, ' + ev(stopped) + ' stopped, ' + ev(extended) + ' extended');
  return bad;
}

const ARMS = {
  'GE-DOOR': async (db, M) => {
    const bad = [];
    await H.hunter(db, M, { ...HERO, minutesAgo: 5 });
    const now = await clock(db), from = now + HOUR, to = now + 5 * HOUR;
    const id = await running(db, from, to);
    const row0 = js(await q(db, 'select * from public.hr_gm_events order by id'));
    const forged = { claims: { app_metadata: { gm: true, role: 'service_role' }, user_metadata: { gm: true }, gm: true } };
    const who = [['a player', UID, {}], ['a player whose token says gm', UID, forged], ['an account with no hero', UIDS[3], {}], ['a caller with no session', null, {}]];
    for (const [name, uid, o] of who) {
      const asks = [['the list', () => list(db, { uid, ...o })], ['a check', () => make(db, { from: to, to: to + HOUR, check: true, idem: null }, { uid, ...o })],
        ['an event', () => make(db, { from: to, to: to + HOUR }, { uid, ...o })], ['an event with everything null', () => call(db, uid, MAKE, Array(10).fill(null), o)],
        ['a size of +1000%', () => make(db, { pm: 11000, from: to, to: to + HOUR }, { uid, ...o })],
        ['a stop', () => end(db, id, null, { uid, ...o })], ['a moved end', () => end(db, id, to + HOUR, { uid, ...o })], ['a stop of no event', () => end(db, 'gm_99999', null, { uid, ...o })]];
      for (const [what, ask] of asks) { const r = await ask(); if (js(r) !== REFUSED) bad.push(name + ' asking for ' + what + ' was answered ' + js(r).slice(0, 200)); }
    }
    for (const [what, r] of [['the list', await list(db, { uid: null, role: 'anon' })], ['an event', await make(db, { from: to, to: to + HOUR }, { uid: null, role: 'anon' })], ['a stop', await end(db, id, null, { uid: null, role: 'anon' })]])
      if (!r || r.code !== '42501') bad.push('anon asking for ' + what + ' was answered ' + js(r).slice(0, 200));
    if (js(await q(db, 'select * from public.hr_gm_events order by id')) !== row0) bad.push('a stranger moved an event');
    /* A COPIED REQUEST: what the Game Master's own page sent, to the letter and with its key, sent again by a player, a visitor and nobody. Its answer is
       never handed out, and it does nothing a second time; the Game Master's own repeat reads the first answer. */
    const k = key(), sent = { from: to + 2 * HOUR, to: to + 4 * HOUR, idem: k }, first = await make(db, sent);
    if (!first || first.ok !== true) bad.push('CONTROL: the Game Master could not make the event to copy: ' + js(first));
    const kEnd = key(), stopped = await end(db, first.event.id, sent.from + 90 * MIN, { idem: kEnd }), after = js(await q(db, 'select * from public.hr_gm_events order by id'));
    if (!stopped || stopped.ok !== true) bad.push('CONTROL: the Game Master could not move the end to copy: ' + js(stopped));
    for (const [name, uid, o] of who.concat([['a visitor', null, { role: 'anon' }]])) for (const [what, r] of [['the event', await make(db, sent, { uid, ...o })], ['the moved end', await end(db, first.event.id, sent.from + 90 * MIN, { idem: kEnd, uid, ...o })]])
      if (o.role === 'anon' ? !r || r.code !== '42501' : js(r) !== REFUSED) bad.push(name + ' sending a copy of ' + what + ' was answered ' + js(r).slice(0, 200));
    const again = await make(db, sent);
    const other = await end(db, id, null, { idem: kEnd });   // a key that answered for one event, sent for another
    if (!other || other.ok !== false || other.error !== 'bad_idem') bad.push('a used key sent for another event was answered ' + js(other).slice(0, 200));
    if (!again || again.ok !== true || again.event.id !== first.event.id) bad.push('the Game Master\'s own repeat was answered ' + js(again).slice(0, 200));
    if (js(await q(db, 'select * from public.hr_gm_events order by id')) !== after) bad.push('a copied request changed an event');
    await db.query('update public.hr_gm_events set ends_at = starts_at where event_id = $1', [first.event.id]);
    /* every function of the page but its three calls, for every role a request or the engine runs as */
    const open = await q(db, `select r.rolname, p.proname from pg_proc p cross join pg_roles r where p.pronamespace = 'public'::regnamespace and r.rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick')
      and (p.proname like 'hr\\_gm\\_event%' or p.proname = 'hr_live_events_gm_clash') and has_function_privilege(r.rolname, p.oid, 'execute') order by 1, 2`);
    const got = open.map((x) => x.rolname + ' ' + x.proname).join(', '), want = ['authenticated hr_gm_event_end', 'authenticated hr_gm_event_list', 'authenticated hr_gm_event_make'].join(', ');
    if (got !== want) bad.push('these may be called: ' + got);
    for (const role of ['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick']) {
      if (!(await one(db, 'select exists (select 1 from pg_roles where rolname = $1)', [role]))) continue;
      const t = await one(db, `select has_table_privilege($1, 'public.hr_gm_events', 'select, insert, update, delete, truncate, references, trigger') or has_any_column_privilege($1, 'public.hr_gm_events', 'select, insert, update')
        or has_sequence_privilege($1, 'public.hr_gm_events_id_seq', 'usage, select, update')`, [role]);
      if (t) bad.push(role + ' reaches the table');
    }
    if (!(await one(db, `select relrowsecurity from pg_class where oid = 'public.hr_gm_events'::regclass`)) || (await one(db, `select count(*)::int from pg_policies where tablename = 'hr_gm_events'`))) bad.push('the table has a policy or no row security');
    /* CONTROL: the Game Master gets through, or the arm proves nothing */
    const ok = await list(db);
    if (!ok || ok.ok !== true || ok.events.length !== 1) bad.push('CONTROL: the Game Master was answered ' + js(ok).slice(0, 200));
    return bad;
  },

  'GE-RULES': async (db) => {
    const bad = [], now = await clock(db), from = now + 2 * HOUR, to = now + 10 * HOUR;
    const no = async (what, e, want) => { const r = await make(db, { from, to, ...e }); if (!r || r.ok !== false || r.error !== want) bad.push(what + ' was answered ' + js(r).slice(0, 160) + ', want ' + want); };
    for (const pm of [1260, 1251, 1090, 1000, 0, -1250, 2147483647]) await no('a size of ' + pm, { pm }, 'bad_event_size');
    await no('no size', { pm: null }, 'bad_event_size');
    await no('a world boss', { type: 'world_boss' }, 'bad_event_type');
    await no('a ground that is none', { type: 'ground_finds', ground: 'nowhere' }, 'bad_event_ground');
    await no('59 minutes', { to: from + 59 * MIN }, 'event_too_short');
    await no('an end before its start', { to: from - HOUR }, 'event_too_short');
    await no('fifteen days', { to: from + 15 * 24 * HOUR }, 'event_too_long');
    await no('a start an hour ago', { from: now - HOUR }, 'event_start_past');
    await no('a start in 91 days', { from: now + 91 * 24 * HOUR, to: now + 92 * 24 * HOUR }, 'event_start_far');
    await no('no name', { name: { en: ' ' } }, 'words_short');
    await no('a name in Polish alone', { name: { 'pl-PL': 'Wydarzenie' } }, 'words_short');
    await no('a name of 41', { name: { en: 'x'.repeat(41) } }, 'words_long');
    await no('a line of 161', { said: { en: 'x'.repeat(161) } }, 'words_long');
    for (const n of ['Probe {pct}', '[[item:gold]]', 'Probe: Event', '<b>Probe</b>', 'Probe #1']) await no('the name ' + n, { name: { en: n } }, 'bad_marks');
    await no('a decoration that is none', { decor: ['fireworks'] }, 'bad_event_decor');
    for (const inf of ['infinity', '-infinity']) {
      const r = await call(db, GM, MAKE, ['xp_bonus', 1250, null, iso(from), inf, js({ en: 'Probe Event' }), null, null, false, key()]);
      if (!r || r.ok !== false) bad.push('an end at ' + inf + ' was answered ' + js(r));
    }
    if (await count(db)) return bad.concat('a refused event was written');
    const dry = await make(db, { from, to, check: true, idem: null }), dry2 = await make(db, { from, to, check: null, idem: null });
    if (!dry || dry.ok !== true || dry.check !== true || !dry2 || dry2.check !== true || await count(db)) bad.push('a check answered ' + js(dry) + ' or wrote');
    const idem = key(), first = await make(db, { from, to, idem }), again = await make(db, { from, to, idem });
    if (!first || first.ok !== true || js(again) !== js(first) || (await count(db)) !== 1) bad.push('the same press twice was answered ' + js(again).slice(0, 160) + ' and holds ' + (await count(db)) + ' events');
    await no('a second at once', { from: to - 2 * MIN, to: to + HOUR }, 'event_clash');
    await no('a second at once on one ground', { type: 'ground_finds', ground: GLADE, from: to - 2 * MIN, to: to + HOUR }, 'event_clash');
    const meets = await make(db, { from: Date.parse(first.event.ends), to: to + 5 * HOUR, name: { en: 'Next Event' } });
    if (!meets || meets.ok !== true) bad.push('an event that starts as one ends was answered ' + js(meets));
    const grow = await end(db, first.event.id, to + HOUR);
    if (!grow || grow.error !== 'event_clash' || !grow.with || grow.with.name !== 'Next Event') bad.push('an end moved into the next event was answered ' + js(grow));
    await flip(db, 'event_ground_finds', 'testers');
    await no('a kind that is switched off for players', { type: 'ground_finds', ground: GLADE, from: now + 30 * HOUR, to: now + 40 * HOUR }, 'event_off');
    return bad;
  },

  'GE-APART': async (db) => {
    const bad = [], now = await clock(db), from = Math.ceil(now / HOUR) * HOUR + 24 * HOUR, to = from + 24 * HOUR;
    const made = await make(db, { from, to, decor: ['tree'], said: { en: 'Thank you for playing.' } });
    if (!made || made.ok !== true) return ['HARNESS: the event was not made: ' + js(made)];
    const land = (fn) => attempt(db, async () => { await fn(); await db.query('set constraints all immediate'); });
    const hit = await land(() => catalogue(db, 'zz_ge_hit', to - HOUR, 4));
    if (!hit || hit.code !== '23P01' || !/Probe Event/.test(hit.message)) bad.push('a catalogue event over the page\'s was answered ' + (hit && hit.message));
    const beside = await land(() => catalogue(db, 'zz_ge_beside', to, 4));
    if (beside) bad.push('a catalogue event that starts as the page\'s ends was refused: ' + beside.message);
    const boss = await attempt(db, async () => { await db.query(`insert into public.hr_live_events (event_id, type_id, pm, scope, first_at, hours, every_days, until_at, name, start_words, end_words, boss)
      select 'zz_ge_boss', 'world_boss', 1000, array['world'], $1::timestamptz, 4, null, null, 'Boss', 'Boss', 'Boss', 'mossback'`, [iso(from)]); await db.query('set constraints all immediate'); });
    if (boss) bad.push('a world boss beside the page\'s event was refused: ' + boss.message);
    const id = await land(() => catalogue(db, 'gm_7', to + 500 * HOUR, 4));
    if (!id || id.code !== '23514') bad.push('the catalogue took the id gm_7: ' + (id && id.message));
    const over = await make(db, { from: to + HOUR, to: to + 3 * HOUR });
    if (!over || over.error !== 'event_clash' || !over.with || over.with.name !== 'Probe Row') bad.push('the page over a catalogue event was answered ' + js(over));
    /* the generated file whole, again: it rewrites its own tables and nothing of the page's. The page's event stands in the first day the calendar leaves free. */
    const G = await import('../tools/gen-live-events.mjs'), sql = readFileSync(join(ROOT, 'supabase/migrations', G.OUT_NAME), 'utf8').replace(/^\s*(begin|commit);\s*$/gim, '');
    const again = () => attempt(db, async () => { await db.exec(sql); await db.query('set constraints all immediate'); });
    await end(db, made.event.id, null);
    const first = await again();
    if (first) return bad.concat('HARNESS: the generated file did not land: ' + first.message);
    let day = from;
    while (day < from + 60 * 24 * HOUR && (await q(db, 'select * from public.hr_gm_event_clash($1::timestamptz, $2::timestamptz)', [iso(day), iso(day + 24 * HOUR)])).length) day += 24 * HOUR;
    const kept = await make(db, { from: day, to: day + 24 * HOUR, name: { en: 'Kept Event' } });
    if (!kept || kept.ok !== true) return bad.concat('HARNESS: the kept event was not made: ' + js(kept));
    const rows0 = js(await q(db, 'select * from public.hr_gm_events order by id')), second = await again();
    if (second) bad.push('the generated file did not land beside the page\'s event: ' + second.message);
    if (js(await q(db, 'select * from public.hr_gm_events order by id')) !== rows0) bad.push('the generated file moved the page\'s events');
    if (!(await one(db, 'select count(*)::int from public.hr_live_events'))) bad.push('CONTROL: the generated file wrote no event');
    return bad;
  },

  'GE-LOCK': async (db) => {
    const bad = [], now = await clock(db), id = await running(db, now - HOUR, now + HOUR), past = await running(db, now - 9 * HOUR, now - 5 * HOUR);
    const deny = async (what, sql, p) => { const e = await attempt(db, () => db.query(sql, p)); if (!e || e.code !== '55000') bad.push(what + ': ' + (e ? e.message : 'landed')); };
    await deny('an event was deleted', 'delete from public.hr_gm_events where event_id = $1', [id]);
    await deny('the table was emptied', 'truncate public.hr_gm_events', []);
    await deny('a size moved', 'update public.hr_gm_events set pm = 1100 where event_id = $1', [id]);
    await deny('a start moved', 'update public.hr_gm_events set starts_at = starts_at - interval \'1 hour\' where event_id = $1', [id]);
    await deny('an end moved into the past', 'update public.hr_gm_events set ends_at = $2::timestamptz where event_id = $1', [id, iso(now - 10 * MIN)]);
    await deny('a past event came back', 'update public.hr_gm_events set ends_at = $2::timestamptz where event_id = $1', [past, iso(now + HOUR)]);
    for (const [what, ms, want] of [['an end ten minutes ago', now - 10 * MIN, 'event_end_past'], ['an end in ten seconds', now + 10000, 'event_end_past'], ['an end past fourteen days', now + 14 * 24 * HOUR, 'event_too_long']]) {
      const r = await end(db, id, ms); if (!r || r.error !== want) bad.push(what + ' was answered ' + js(r));
    }
    const gone = await end(db, past, null);
    if (!gone || gone.error !== 'event_over') bad.push('a stop of an event long over was answered ' + js(gone));
    return bad;
  },

  'GE-VIEWED': (db, M) => underChange(db, M, true),
  'GE-CLOSED': (db, M) => underChange(db, M, false),

  'GE-LATE': async (db, M) => {
    const bad = [], h = await H.hunter(db, M, { ...HERO, minutesAgo: 12 }), first = h.from + 6 * MIN - HOUR;
    const run = async (set) => { await db.query('savepoint ge_late'); await set(); await cuts(db, M, [h.from + 11 * MIN]); const s = await H.snapshot(db, h.sid, UID); await db.query('rollback to savepoint ge_late'); return s; };
    const page = await run(() => running(db, first, first + HOUR)), row = await run(() => catalogue(db, 'zz_ge_same', first, 1)), none = await run(async () => {}), whole = await run(() => running(db, first, first + 9 * HOUR));
    if (!(ev(page) > 0) || js(page) !== js(row)) bad.push('settled after its end, the page\'s event paid ' + ev(page) + ', a catalogue event of the same hours ' + ev(row));
    if (!(ev(page) < ev(whole))) bad.push('an event over at minute 6 paid ' + ev(page) + ', one that ran on ' + ev(whole));
    if (lx(page) - ev(page) !== lx(none)) bad.push('the event moved more than its own part');
    return bad;
  },

  'GE-CAP': async (db) => {
    const bad = [], now = await clock(db);
    await running(db, now - HOUR, now + HOUR);
    await catalogue(db, 'zz_ge_two', now - HOUR, 2);
    const w = await windows(db, now - 30 * MIN, now);
    if (!Array.isArray(w) || w.length !== 1 || w[0][2] !== 1250) bad.push('two at once pay ' + js(w));
    const most = Number(await one(db, 'select public.hr_live_xp_max_pm($1::uuid, $2, $3::timestamptz, $4::timestamptz)', [UID, GROUND, iso(now - 30 * MIN), iso(now)]));
    if (most !== 1250) bad.push('the commit allows ' + most);
    const g = await attempt(db, () => running(db, now, now + 2 * HOUR));
    if (!g || g.code !== '23P01') bad.push('the table took two events at once');
    const p = await attempt(db, () => running(db, now + 9 * HOUR, now + 12 * HOUR, { pm: 1300 }));
    if (!p || p.code !== '23514') bad.push('the table took +30%');
    return bad;
  },

  'GE-VIEW': async (db) => {
    const bad = [], now = await clock(db);
    const view = async (uid) => (await one(db, 'select public.hr_live_events_view($1::uuid, 0)', [uid])) || [];
    const names = { en: 'Probe Event', 'pt-BR': 'Evento', 'pl-PL': 'Wydarzenie' }, said = { en: 'Thank you for playing.' };
    const over = await running(db, now - 9 * HOUR, now - 5 * HOUR, { name: { en: 'Old Event' } });
    await running(db, now - 90 * HOUR, now - 50 * HOUR, { name: { en: 'Older Event' } });
    const on = await running(db, now - HOUR, now + HOUR, { name: names, said, decor: ['tree', 'snow'] });
    const soon = await make(db, { type: 'ground_finds', ground: GLADE, pm: 1200, from: now + 3 * HOUR, to: now + 5 * HOUR, name: { en: 'Glade Event' } });
    const gone = await make(db, { from: now + 9 * HOUR, to: now + 12 * HOUR, name: { en: 'Cancelled Event' } });
    if (!gone.ok || !(await end(db, gone.event.id, null)).ok) bad.push('HARNESS: no cancelled event');
    const v = await view(UID);
    if (js(v.map((e) => e.id)) !== js([over, on, soon.event.id])) bad.push('the envelope lists ' + js(v.map((e) => [e.id, e.names && e.names.en])));
    const x = v.find((e) => e.id === on) || {}, g = v.find((e) => e.id === soon.event.id) || {}, o = v.find((e) => e.id === over) || {};
    if (js(x.names) !== js({ en: names.en, 'pl-PL': names['pl-PL'], 'pt-BR': names['pt-BR'] }) && js(Object.entries(x.names || {}).sort()) !== js(Object.entries(names).sort())) bad.push('the names read ' + js(x.names));
    if (js(x.said) !== js(said) || js(x.decor) !== js(['tree', 'snow']) || x.dial !== 'xpPm' || x.pm !== 1250 || x.live !== true || x.over !== false || js(x.scope) !== js(['world'])) bad.push('the event on now reads ' + js(x));
    if (g.dial !== 'findPm' || js(g.scope) !== js([GLADE]) || g.live !== false) bad.push('the ground\'s event reads ' + js(g));
    if (o.over !== true || o.live !== false) bad.push('the event just over reads ' + js(o));
    if (js(await view(UIDS[2])) !== js(v)) bad.push('another account reads another list');
    await flip(db, 'event_xp_bonus', 'off'); await flip(db, 'event_ground_finds', 'off'); await flip(db, 'event_world_boss', 'off');
    if ((await view(UID)).length) bad.push('with every switch off an event is still listed');
    return bad;
  },

  'GE-SAY': async (db) => {
    const bad = [], now = await clock(db), from = Math.ceil(now / HOUR) * HOUR + HOUR, to = from + 4 * HOUR;
    const say = async (ms) => {
      await db.query(`delete from public.chat_messages where channel = 'system'`);
      await db.query('select public.hr_live_events_announce($1::timestamptz)', [iso(ms)]);
      return (await q(db, `select body, from_id, from_name from public.chat_messages where channel = 'system' order by body`));
    };
    const heard = async (what, ms, want) => { const got = (await say(ms)); if (js(got.map((r) => r.body)) !== js(want)) bad.push(what + ' System said ' + js(got.map((r) => r.body)) + ', want ' + js(want)); if (got.some((r) => r.from_id !== null || r.from_name !== 'Havora')) bad.push('a line came from ' + js(got[0])); };
    const until = (ms) => { const d = new Date(ms), f = (o) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(d); return f({ weekday: 'long' }) + ' ' + String(d.getUTCDate()).padStart(2, '0') + ' ' + f({ month: 'long' }) + ' at ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') + ' UTC'; };
    const a = await make(db, { from, to, said: { en: 'Thank you for playing.' } });
    const c = await make(db, { type: 'ground_finds', ground: GLADE, from: to, to: to + 2 * HOUR, name: { en: 'Glade Event' }, pm: 1200 });
    const x = await make(db, { from: to + 3 * HOUR, to: to + 5 * HOUR, name: { en: 'Cancelled Event' } });
    if (!a.ok || !c.ok || !x.ok || !(await end(db, x.event.id, null)).ok) return ['HARNESS: ' + js([a, c, x])];
    await heard('a minute before', from - MIN, []);
    await heard('three minutes after the start', from + 3 * MIN, ['Probe Event: +25% Level XP until ' + until(to), 'Probe Event: Thank you for playing.']);
    await heard('a minute on', from + 4 * MIN, []);
    await end(db, a.event.id, to - 2 * HOUR);
    await heard('with the end moved', from + 5 * MIN, ['Probe Event: +25% Level XP until ' + until(to - 2 * HOUR)]);
    await heard('a minute after that', from + 6 * MIN, []);
    await heard('at the end', to - 2 * HOUR, ['Probe Event ended']);
    await heard('after the end', to - 2 * HOUR + MIN, []);
    await heard('at the ground\'s start', to, ['Glade Event: +20% Rare Drop Chance in [[hunt:' + GLADE + ']] until ' + until(to + 2 * HOUR)]);
    await heard('through the cancelled event', to + 3 * HOUR, []);
    return bad;
  },

  'GE-LOG': async (db) => {
    const bad = [], now = await clock(db), log = (verb) => one(db, `select count(*)::int from public.hr_gm_log where actor = $1 and verb = $2 and outcome = 'ok'`, [GM, verb]);
    const a = await make(db, { from: now + HOUR, to: now + 3 * HOUR });
    for (let i = 0; i < 29; i++) { const r = await end(db, a.event.id, now + (4 + (i % 2)) * HOUR); if (!r || r.ok !== true) { bad.push('change ' + (i + 2) + ' of the day was answered ' + js(r)); break; } }
    if ((await log('event_make')) !== 1 || (await log('event_end')) + (await log('event_move')) !== 29) bad.push('the log holds ' + (await log('event_make')) + ' made and ' + (await log('event_end')) + ' moved');
    await db.query('delete from public.hr_rate_counters');
    const b = await make(db, { from: now + 9 * HOUR, to: now + 12 * HOUR }), m = await end(db, a.event.id, now + 6 * HOUR), s = await end(db, a.event.id, null);
    if (!b || b.error !== 'day_limit') bad.push('the thirty-first change was answered ' + js(b));
    if (!m || m.error !== 'day_limit') bad.push('the thirty-second was answered ' + js(m));
    if (!s || s.ok !== true) bad.push('a stop past the day\'s bound was answered ' + js(s));
    if ((await one(db, `select count(*)::int from public.maintenance_alerts where ref like 'gm-day-cap:%:event:%' and severity = 'critical'`)) !== 1) bad.push('the bound raised no alert, or more than one');
    /* past the minute's bound a read is refused and is no row: the log can't be grown without end */
    await db.query('delete from public.hr_rate_counters');
    const rows0 = await one(db, 'select count(*)::int from public.hr_gm_log');
    let last = null; for (let i = 0; i < 135; i++) last = await list(db);
    const grew = (await one(db, 'select count(*)::int from public.hr_gm_log')) - rows0;
    if (!last || last.error !== 'rate_limited' || grew !== 120) bad.push('135 reads in a minute wrote ' + grew + ' rows, the last answered ' + js(last).slice(0, 120));
    return bad;
  },
};

const FN = { make: 'public.hr_gm_event_make(text,integer,text,timestamptz,timestamptz,jsonb,jsonb,text[],boolean,uuid)', end: 'public.hr_gm_event_end(text,timestamptz,uuid)', list: 'public.hr_gm_event_list()',
  lock: 'public.hr_gm_event_lock()', lead: 'public.hr_gm_event_lead()', xp: 'public.hr_live_xp_windows(uuid,text,timestamptz,timestamptz)', view: 'public.hr_live_events_view(uuid,integer)',
  say: 'public.hr_gm_events_announce(timestamptz)', clash: 'public.hr_live_events_gm_clash()', words: 'public.hr_gm_event_words(jsonb,integer,integer)', day: 'public.hr_gm_event_day_full(uuid)' };
const OPEN = 'if v_no is not null then return v_no; end if;';
/* One edit of a live body each: the arm that must go red. */
const MUTANTS = [
  ['GE-DOOR', 'anyone makes an event', FN.make, OPEN, ''], ['GE-DOOR', 'anyone ends an event', FN.end, OPEN, ''], ['GE-DOOR', 'anyone reads the list', FN.list, OPEN, ''],
  ['GE-RULES', '+26% is made', FN.make, 'p_pm > 1250', 'p_pm > 1260'], ['GE-RULES', 'a check writes', FN.make, "v_dry boolean := p_check is not false", 'v_dry boolean := false'],
  ['GE-RULES', 'two of the page\'s at once', FN.make, "if found then v_ans := jsonb_build_object('error', 'event_clash'", "if false then v_ans := jsonb_build_object('error', 'event_clash'"],
  ['GE-RULES', 'a marker in a name', FN.words, "v ~ '[][{}|<>#\\\\]' or", 'false or'],
  ['GE-APART', 'the catalogue runs into the page', FN.clash, 'if found then', 'if false then'],
  ['GE-LOCK', 'an end in the past', FN.lock, 'if not (new.ends_at > v_now or', 'if not (true or'], ['GE-LOCK', 'an event is deleted', FN.lock, "if tg_op in ('DELETE', 'TRUNCATE') then", 'if tg_op = \'DELETE\' then return old; elsif false then'],
  ['GE-CLOSED', 'a stop lands now', FN.lead, "interval '40 seconds') + interval '1 minute'", "interval '-10 minutes')"],
  ['GE-VIEWED', 'a stop ends the event at its start', FN.end, 'else v_lead end;', "else v_row.starts_at + interval '5 minutes' end;"],
  ['GE-LATE', 'an event is read by now, not by the kill', FN.xp, 'where t.dial = \'xpPm\' and g.ground is null and', "where t.dial = 'xpPm' and g.ends_at > now() and g.ground is null and"],
  ['GE-CAP', 'two at once add up', FN.xp, 'least(min(w.hi), 1000 + sum(w.pm - 1000))', '(1000 + sum(w.pm - 1000))'],
  ['GE-VIEW', 'the names are not sent', FN.view, "'names', x.names,", "'names', null,"], ['GE-VIEW', 'a cancelled event is listed', FN.view, 'g.ends_at > g.starts_at and', ''],
  ['GE-SAY', 'a start is said every minute', FN.say, 'if v_ins = 1 and v_on then', 'if v_on then'], ['GE-SAY', 'a moved end is never said', FN.say, 'r.told_end <> r.ends_at', 'false'],
  ['GE-LOG', 'a read past the bound is let in', FN.list, "'gm:read', 120", "'gm:read', 100000"], ['GE-DOOR', 'a used key ends another event', FN.end, "if v_no->>'ok' = 'true' and v_no->'event'->>'id' is distinct from p_event then", 'if false then'],
  ['GE-LOG', 'no bound on a day', FN.day, '< c_day then return false', '< 1000000 then return false'],
];

async function runArms(db, M, only) {
  const out = {};
  for (const name of Object.keys(ARMS)) {
    if (only && !only.includes(name)) continue;
    try {
      out[name] = await inTx(db, async () => {
        await db.query('delete from public.hr_live_event_notices');
        await db.query('delete from public.hr_live_events');
        for (const s of ['event_xp_bonus', 'event_ground_finds']) await flip(db, s, 'everyone');
        await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [GM]);
        await db.query(`insert into public.hr_gm_accounts (user_id, note) values ($1, 'gm-events guard') on conflict do nothing`, [GM]);
        return ARMS[name](db, M);
      });
    } catch (e) { out[name] = ['threw: ' + String(e && e.message).slice(0, 400)]; }
  }
  return out;
}

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  await H.pinDice(db);
  await (await import('./_off-scale.mjs')).offScale(db, [GROUND]);
  const M = { ...(await H.loadEdge(ROOT)), root: ROOT };
  const pick = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
  let red = 0;
  if (MUTATE) {
    for (const [arm, name, fn, find, put] of MUTANTS.filter((m) => !pick.length || pick.includes(m[0]))) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).replace(/\r/g, '');
      if (!def.includes(find)) { console.error('✗ mutant "' + name + '": anchor not found in ' + fn); red++; continue; }
      await db.exec(def.split(find).join(put));
      let p;
      try { p = ((await runArms(db, M, [arm]))[arm] || [])[0]; } finally { await db.exec(def); }
      if (!p || /^threw|HARNESS/.test(p)) { console.error('✗ ' + arm + (p ? ' broke on: ' + name + ' (' + p + ')' : ' stayed GREEN on: ' + name)); red++; } else console.log('✓ ' + arm + ' goes red on: ' + name + '  (' + p.slice(0, 110) + ')');
    }
    console.log(red ? 'gm-events --mutate: ' + red + ' mutant(s) survived' : 'gm-events --mutate: every mutant killed');
    process.exit(red ? 1 : 0);
  }
  for (const [name, problems] of Object.entries(await runArms(db, M, pick.length ? pick : null))) {
    if (problems.length) { red++; for (const p of problems) console.error('✗ ' + name + ': ' + p); } else console.log('✓ ' + name);
  }
  console.log(red ? 'gm-events: ' + red + ' arm(s) red' : 'gm-events: all arms green');
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
