#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/player-reports.mjs — REPORT A PLAYER, AND THE GAME MASTER'S REPORTS LIST
// (supabase/migrations/1326-player-reports.sql; audit 2026-12-17 launch item 5).
//
//   node tests/player-reports.mjs            the guard, on the replayed chain
//   node tests/player-reports.mjs --before   the same arms on the chain WITHOUT the file: must be RED (the regression proof)
//   node tools/mutant-gate.mjs node tests/player-reports.mjs --mutate   every planted defect must turn an arm red
//
// mutant-anchors: supabase/migrations/1326-player-reports.sql
//
// Real accounts on the replayed chain, lines written through the player doors (hr_chat_send, hr_whisper_send), then:
//   RP-COPY     A reports B's Global line: the answer is {ok:true} and nothing else; the row holds the line as the SERVER stored it and
//               the line before it, never text the client sent (the verb takes none but the reporter's own note)
//   RP-QUIET    self, a party line A was not in, a line B did not write, an unknown line, a Game Master account, no such hero, a whisper
//               not sent to the reporter: one answer, the same bytes. The reported player can't read the table
//   RP-ONCE     the same line or the same key twice files once
//   RP-CAP      ten a UTC day, then day_limit
//   RP-ALERT    one alert row an hour, no name, no chat text
//   RP-GM       the list carries the line; a player is refused it; the GM's door refuses a GM's report; Close needs a note, closes, is
//               journalled, and is refused on a report the GM is part of; the forced rename reaches the name another player reads,
//               journalled, idempotent by key
//   RP-PRUNE    a long-closed report goes, an open one stays
//   RP-GRANT    the table has no client grant; the prune is the owner's
//
// ci-step: db-replay-17 | Player reports - the server's own line, one answer, capped, alerted, and the Game Master's list (1326)
// ci-run: node tests/player-reports.mjs
// ci-run: node tools/mutant-gate.mjs node tests/player-reports.mjs --mutate
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootReplay, chainFiles, closeReplays } from './schema-replay.mjs';
import { pressMade } from './_slots.mjs';
import { gmPass } from './_gm-lock.mjs';

const FILE = '1326-player-reports.sql';
const MUTATE = process.argv.includes('--mutate') || process.argv.includes('--selftest');
const BEFORE = process.argv.includes('--before');

/* §6 is blinded so the arms below, not the file's own self-check, judge each mutant. */
const SELFCHECK_BLIND = ['  v_w1 uuid := gen_random_uuid(); v_rid bigint; v_old bigint;\nbegin\n',
  '  v_w1 uuid := gen_random_uuid(); v_rid bigint; v_old bigint;\nbegin\n  if true then return; end if;   -- mutant: §6 short-circuited\n'];
const MUTANTS = {
  any_channel: { why: 'a line from a party the reporter was never in is copied: a report reads chat it could not',
    find: "     where m.id = p_line and m.from_id = p_target and m.created_at >= v_floor\n       and (m.channel = 'global'",
    repl: "     where m.id = p_line and m.from_id = p_target and m.created_at >= v_floor\n       and (true or m.channel = 'global'" },
  any_author: { why: 'a line someone else wrote is filed against the named player',
    find: '     where m.id = p_line and m.from_id = p_target and m.created_at >= v_floor',
    repl: '     where m.id = p_line and m.created_at >= v_floor' },
  any_whisper: { why: 'a whisper sent to someone else is copied',
    find: 'w.id = p_line and w.from_id = p_target and w.to_id = v_uid and',
    repl: 'w.id = p_line and w.from_id = p_target and' },
  says_gm: { why: 'reporting a Game Master answers differently: the answer tells the reporter who it is',
    find: '  if p_target is null or p_target = v_uid or public.hr_gm_walled(p_target) then return c_none; end if;',
    repl: "  if public.hr_gm_walled(p_target) then return jsonb_build_object('ok', false, 'error', 'target_is_gm'); end if;\n  if p_target is null or p_target = v_uid then return c_none; end if;" },
  no_cap: { why: 'no daily cap: one account files without end',
    find: '  if v_n >= c_per_day then', repl: '  if false then' },
  alert_names: { why: 'the alert names the reported hero',
    find: "          'A player report is waiting in the Game Master window.', '{}'::jsonb)",
    repl: "          'A player report about ' || coalesce(v_ev->>'name', '') || ' is waiting.', '{}'::jsonb)" },
  close_unjournalled: { why: 'Close writes no journal row',
    find: "  return public.hr_gm_close(v_uid, 'report_close', v_r.target_user, v_r.target_slot, v_note, p_idem, jsonb_build_object('ok', true, 'id', v_r.id));",
    repl: "  return jsonb_build_object('ok', true, 'id', v_r.id);" },
  own_report: { why: 'a Game Master closes a report it is part of',
    find: '  if v_r.reporter = v_uid or v_r.target_user = v_uid then', repl: '  if false then' },
  door_open: { why: 'a walled Game Master account may file a report',
    find: "delete from public.hr_gm_wall_allow where rpc = 'hr_report_player';",
    repl: "insert into public.hr_gm_wall_allow (rpc, why) values ('hr_report_player', 'mutant') on conflict (rpc) do nothing;" },
  table_grant: { why: 'a signed-in player may read the reports',
    find: "-- ── §2 THE PLAYER'S VERB ──",
    repl: "grant select on public.hr_player_reports to authenticated;\n-- ── §2 THE PLAYER'S VERB ──" },
  flood_hides: { why: 'the open list is newest first: a flood hides the report that waits (Security F1)',
    find: '     order by case when p_open then r.id end, r.id desc limit 100) x;', repl: '     order by r.id desc limit 100) x;' },
  rename_silent: { why: 'a burst of renames pages nobody (Security F5)', find: '  if v_n >= c_burst then', repl: '  if false then' },
  keep_forever: { why: 'the prune keeps every closed report',
    find: "   where (r.status = 'closed' and r.closed_at < now() - interval '90 days') or r.at < now() - interval '180 days';",
    repl: "   where r.at < now() - interval '180 days';" },
};

const harness = (m) => Object.assign(new Error(m), { harness: true });
const COLORS = '{"head":2,"body":3,"legs":0,"feet":1}';
const js = (v) => JSON.stringify(v === undefined ? null : v);

async function run({ patches, upTo } = {}) {
  const problems = [];
  const ok = (cond, msg) => { if (!cond) problems.push(msg); };
  const { db } = await bootReplay(patches ? { patches, upTo: FILE } : upTo ? { upTo } : {});
  try {
    const q = async (sql, p) => (await db.query(sql, p)).rows;
    const one = async (sql, p) => (await q(sql, p))[0];
    /* each call a fresh request: its own user and path, no spent rate bucket */
    let gmUid = null;
    const as = async (uid, rpc) => {
      await q("select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false), set_config('request.path',$3,false)",
        [uid, uid ? js(uid === gmUid ? await gmPass(db, uid) : { sub: uid, role: 'authenticated' }) : '', rpc ? '/rpc/' + rpc : '']);
      await q('delete from public.hr_rate_counters');
    };
    const call = async (uid, rpc, args, p) => {
      await as(uid, rpc);
      try { return (await one(`select public.${rpc}(${args}) v`, p)).v; } catch (e) { return { thrown: String(e.message).slice(0, 160) }; }
    };
    const mk = async () => {
      const u = (await one('select gen_random_uuid() as i')).i;
      await q('insert into auth.users (id) values ($1)', [u]);
      await q('insert into public.profiles (id) values ($1) on conflict do nothing', [u]);
      return u;
    };
    const fresh = async (stem) => {
      for (;;) {
        const n = stem + Math.random().toString(36).replace(/[^a-z]/g, '').slice(0, 6);
        const v = await one("select coalesce(public.hr_validate_display_name($1)->>'ok','') = 'true' and not exists (select 1 from public.character_names where canonical = public.hr_canon_display_name($1)) ok", [n]);
        if (n.length >= 6 && v.ok) return n;
      }
    };
    const hero = async (u, slot, name) => {
      if (slot > 0) await pressMade((sql) => db.query(sql), u);
      const v = await call(u, 'hr_create_hero', '$1,$2,$3::jsonb,gen_random_uuid(),$4', [slot, name, COLORS, 'club']);
      if (!v || v.ok !== true) throw harness(`hr_create_hero(${slot}) answered ${js(v)}`);
    };
    const A = await mk(), B = await mk(), C = await mk(), GM = await mk();
    gmUid = GM;
    const a0 = await fresh('Wren'), b0 = await fresh('Kell'), c0 = await fresh('Tamsa');
    await hero(A, 0, a0); await hero(B, 0, b0); await hero(C, 0, c0);
    await q('update public.player_state set level_xp = public.hr_char_xp_for_level(5) where user_id = any($1::uuid[])', [[A, B, C]]);   // Global opens at Level 5 (3010)
    await q("insert into public.hr_gm_accounts (user_id, note) values ($1, 'player-reports probe')", [GM]);
    const say = async (u, body) => {
      const v = await call(u, 'hr_chat_send', "0,'global',$1,gen_random_uuid()", [body]);
      if (!v || v.ok !== true) throw harness('a chat line answered ' + js(v));
      return (await one('select id from public.chat_messages where from_id = $1 and body = $2', [u, body])).id;
    };
    const whisper = async (u, to, body) => {
      const v = await call(u, 'hr_whisper_send', '0,$1,$2,gen_random_uuid()', [to, body]);
      if (!v || v.ok !== true) throw harness('a whisper answered ' + js(v));
      return (await one('select id from public.chat_whispers where from_id = $1 and body = $2', [u, body])).id;
    };
    const before = await say(C, 'context from the square');
    const bad = await say(B, 'the reported line, word for word');
    const cLine = await say(C, 'a line C wrote');
    const wToA = await whisper(B, a0, 'a whisper to A');
    const wToC = await whisper(B, c0, 'a whisper to C');
    const wFromA = await whisper(A, b0, 'a whisper from A');
    /* a party line A was never in the audience of (a party channel's own shape, written as the server's party chat writes it; the
       insert is B's session, so hr_chat_name_authority stamps B as its writer) */
    await as(B, null);
    const party = (await one("insert into public.chat_messages (channel, from_id, from_slot, from_name, body, audience) values ('party:' || gen_random_uuid()::text, $1, 0, $2, 'a party line', array[$1::uuid, $3::uuid]) returning id", [B, b0, C])).id;
    const report = (u, target, tslot, reason, kind, line, note, key) =>
      call(u, 'hr_report_player', '0,$1::uuid,$2::int,$3,$4,$5::uuid,$6,$7::uuid', [target, tslot, reason, kind, line, note, key || crypto.randomUUID()]);
    const rowsOf = (u) => q('select * from public.hr_player_reports where reporter = $1 order by id', [u]);

    // RP-COPY
    let v = await report(A, B, null, 'harassment', 'chat', bad, 'they keep doing this');
    ok(js(v) === js({ ok: true }), `RP-COPY: the report answered ${js(v)}`);
    if (!(await one("select to_regclass('public.hr_player_reports') is not null t")).t) { ok(false, 'RP-COPY: there is no reports table'); return problems; }
    let rows = await rowsOf(A);
    const r1 = rows[0];
    const lines = (r1 && r1.evidence && r1.evidence.lines) || [];
    ok(rows.length === 1 && r1.target_user === B && r1.target_slot === 0 && r1.reason === 'harassment' && r1.note === 'they keep doing this',
      `RP-COPY: the row reads ${js(r1)}`);
    ok(lines.some((l) => l.body === 'the reported line, word for word' && l.reported === true && l.subject === true && l.name === b0),
      `RP-COPY: the reported line is not the server's: ${js(lines)}`);
    ok(lines.some((l) => l.body === 'context from the square' && l.subject === false), `RP-COPY: no line of context: ${js(lines)}`);
    const args = (await one("select pg_get_function_identity_arguments('public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)'::regprocedure) a").catch(() => ({ a: '' }))).a;
    ok(/p_note text/.test(args) && !/p_body|p_text|p_line_text|p_quote/.test(args), `RP-COPY: the verb takes a line's text from the client: ${args}`);

    // RP-QUIET: one answer, the same bytes
    const none = js({ ok: false, error: 'no_player' });
    const quiet = {
      self: await report(A, A, 0, 'other', null, null, null),
      party_not_in: await report(A, B, null, 'other', 'chat', party, null),
      not_written_by: await report(A, B, null, 'other', 'chat', cLine, null),
      unknown_line: await report(A, B, null, 'other', 'chat', crypto.randomUUID(), null),
      game_master: await report(A, GM, null, 'other', null, null, null),
      nobody: await report(A, crypto.randomUUID(), null, 'other', null, null, null),
      empty_slot: await report(A, B, 4, 'other', null, null, null),
      whisper_to_c: await report(A, B, null, 'other', 'whisper', wToC, null),
      own_whisper: await report(A, B, null, 'other', 'whisper', wFromA, null),
    };
    for (const [k, a] of Object.entries(quiet)) ok(js(a) === none, `RP-QUIET: ${k} answered ${js(a)}`);
    ok((await rowsOf(A)).length === 1, 'RP-QUIET: a refused report left a row');
    let denied = false;
    await as(B, 'hr_load');
    try { await q('set role authenticated'); await q('select count(*) from public.hr_player_reports'); } catch (e) { denied = /permission denied/i.test(String(e.message)); } finally { await q('reset role'); }
    ok(denied, 'RP-QUIET: the reported player (signed in) reads the reports table');

    // RP-ONCE
    const key = crypto.randomUUID();
    v = await report(A, B, null, 'spam', 'chat', bad, null);
    ok(js(v) === js({ ok: true }) && (await rowsOf(A)).length === 1, `RP-ONCE: the same line filed again (${js(v)})`);
    v = await report(A, B, 0, 'threat', 'whisper', wToA, null, key);
    const v2 = await report(A, B, 0, 'threat', 'whisper', wToA, null, key);
    rows = await rowsOf(A);
    ok(js(v) === js({ ok: true }) && js(v2) === js({ ok: true }) && rows.length === 2, `RP-ONCE: the whisper answered ${js(v)} / ${js(v2)}, ${rows.length} rows`);
    const w = rows.find((r) => r.line_kind === 'whisper');
    ok(w && w.evidence.kind === 'whisper' && w.evidence.lines.some((l) => l.body === 'a whisper to A' && l.reported) && w.evidence.lines.some((l) => l.body === 'a whisper from A'),
      `RP-ONCE: the whisper's context is not the two accounts' whispers: ${js(w && w.evidence)}`);

    // RP-ALERT
    const alerts = await q("select message, detail from public.maintenance_alerts where ref like 'player-report:%'");
    ok(alerts.length === 1, `RP-ALERT: ${alerts.length} alert rows for two reports in an hour`);
    const said = js(alerts);
    for (const n of [a0, b0, 'reported line', 'whisper']) ok(!said.includes(n), `RP-ALERT: the alert carries ${n}`);

    // RP-CAP: C files ten, the eleventh is refused
    for (let i = 0; i < 10; i++) {
      v = await report(C, B, 0, 'spam', null, null, null);
      if (js(v) !== js({ ok: true })) { ok(false, `RP-CAP: report ${i + 1} answered ${js(v)}`); break; }
    }
    v = await report(C, B, 0, 'spam', null, null, null);
    ok(v && v.error === 'day_limit' && (await rowsOf(C)).length === 10, `RP-CAP: the eleventh answered ${js(v)}`);

    // RP-GM
    v = await call(A, 'hr_gm_reports', 'true');
    ok(v && v.ok === false && v.error === 'refused', `RP-GM: a player read the list: ${js(v)}`);
    v = await call(GM, 'hr_gm_reports', 'true');
    const listed = (v && v.reports || []).find((x) => String(x.id) === String(r1.id));
    ok(v && v.ok === true && listed && listed.name === b0 && listed.by === a0 && listed.reason === 'harassment' && (listed.lines || []).some((l) => l.reported && l.body === 'the reported line, word for word'),
      `RP-GM: the list answered ${js(listed || v)}`);
    // RP-FLOOD: 120 newer open reports never push a waiting one out of the open list (rolled back by hand)
    await q("insert into public.hr_player_reports (reporter, reporter_slot, target_user, reason, idem) select $1, 0, $2, 'spam', gen_random_uuid() from generate_series(1, 120)", [C, A]);
    v = await call(GM, 'hr_gm_reports', 'true');
    ok(v && v.ok === true && v.reports.length === 100 && v.open >= 121 && v.reports.some((x) => String(x.id) === String(r1.id)),
      `RP-FLOOD: with 120 newer reports the open list (${v && v.reports && v.reports.length} of ${v && v.open}) no longer carries the waiting one`);
    await q('delete from public.hr_player_reports where reporter = $1 and target_user = $2', [C, A]);
    v = await call(GM, 'hr_report_player', "0,$1::uuid,0,'other',null,null,null,gen_random_uuid()", [B]);
    ok(v && v.thrown && /hr_gm_walled/.test(v.thrown), `RP-GM: the Game Master filed a report: ${js(v)}`);
    v = await call(GM, 'hr_gm_report_close', '$1::bigint,$2,gen_random_uuid()', [r1.id, '']);
    ok(v && v.error === 'needs_reason', `RP-GM: a close without a note answered ${js(v)}`);
    v = await call(GM, 'hr_gm_report_close', '$1::bigint,$2,gen_random_uuid()', [r1.id, 'muted a day']);
    const closed = await one('select status, close_note, closed_by from public.hr_player_reports where id = $1', [r1.id]);
    ok(v && v.ok === true && closed.status === 'closed' && closed.close_note === 'muted a day' && closed.closed_by === GM, `RP-GM: Close answered ${js(v)}, the row ${js(closed)}`);
    const log = async (verb) => q("select target_user, target_slot, outcome from public.hr_gm_log where actor = $1 and verb = $2 and outcome = 'ok'", [GM, verb]);
    ok((await log('report_close')).some((l) => l.target_user === B), 'RP-GM: Close was not journalled');
    ok((await log('reports')).length >= 1, 'RP-GM: the list read was not journalled');
    v = await call(GM, 'hr_gm_report_close', '$1::bigint,$2,gen_random_uuid()', [r1.id, 'again']);
    ok(v && v.error === 'report_closed', `RP-GM: a second Close answered ${js(v)}`);
    const mine = (await one("insert into public.hr_player_reports (reporter, reporter_slot, target_user, reason, idem) values ($1, 0, $2, 'other', gen_random_uuid()) returning id", [B, GM])).id;
    v = await call(GM, 'hr_gm_report_close', '$1::bigint,$2,gen_random_uuid()', [mine, 'about me']);
    ok(v && v.error === 'own_report', `RP-GM: the Game Master closed a report about itself: ${js(v)}`);
    const rk = crypto.randomUUID();
    v = await call(GM, 'hr_gm_rename', "$1::uuid,0,'offensive name, from a report',$2::uuid", [B, rk]);
    const seen = ((await call(C, 'hr_chat_recent', '0')).lines || []).find((l) => l.from_id === B);
    ok(v && v.ok === true && seen && /^Adventurer-[0-9]+$/.test(seen.from_name), `RP-GM: the rename answered ${js(v)}, C reads ${seen && seen.from_name}`);
    ok((await log('rename')).some((l) => l.target_user === B && l.target_slot === 0), 'RP-GM: the rename was not journalled');
    // RP-BURST: after 20 renames in an hour the next one pages once and still lands
    const pages = async () => (await q("select 1 from public.maintenance_alerts where ref like 'gm-burst:' || $1::text || ':%'", [GM])).length;
    ok((await pages()) === 0, 'RP-BURST: one rename paged');
    await q("insert into public.hr_gm_log (actor, verb, outcome) select $1::uuid, 'rename', 'ok' from generate_series(1, 20)", [GM]);
    const burst = await call(GM, 'hr_gm_rename', "$1::uuid,0,'offensive name, again',gen_random_uuid()", [A]);
    ok(burst && burst.ok === true && (await pages()) === 1, `RP-BURST: the rename past 20 in an hour answered ${js(burst)} and paged ${await pages()} time(s)`);
    const again = await call(GM, 'hr_gm_rename', "$1::uuid,0,'offensive name, from a report',$2::uuid", [B, rk]);
    const ledger = await one("select count(*)::int n from public.player_ledger where user_id = $1 and kind = 'moderation_rename'", [B]);
    ok(js(again) === js(v) && ledger.n === 1, `RP-GM: the same key renamed again (${js(again)}, ${ledger.n} rows)`);

    // RP-PRUNE
    await as('', null);
    await q("update public.hr_player_reports set closed_at = now() - interval '91 days' where id = $1", [r1.id]);
    await q('select public.hr_player_reports_prune()');
    const left = await q('select id from public.hr_player_reports where id = any($1::bigint[])', [[r1.id, mine]]);
    ok(left.length === 1 && String(left[0].id) === String(mine), `RP-PRUNE: after the prune ${js(left)} remain`);

    // RP-GRANT
    for (const role of ['anon', 'authenticated']) {
      const g = await one("select has_table_privilege($1, 'public.hr_player_reports', 'select') s, has_function_privilege($1, 'public.hr_player_reports_prune()', 'execute') p", [role]);
      ok(!g.s && !g.p, `RP-GRANT: ${role} reads the reports or runs the prune`);
    }
  } finally {
    await closeReplays();
  }
  return problems;
}

async function main() {
  if (MUTATE) {
    let slipped = 0;
    for (const [id, m] of Object.entries(MUTANTS)) {
      let p;
      try { p = await run({ patches: new Map([[FILE, [[m.find, m.repl], SELFCHECK_BLIND]]]) }); }
      catch (e) { if (e.harness) throw e; p = ['the chain refused: ' + String(e.message).slice(0, 160)]; }
      if (p.length) console.log(`  CAUGHT  ${id}: ${p[0]}`); else { slipped++; console.log(`  SLIPPED ${id}: ${m.why}`); }
    }
    console.log(slipped ? `player-reports --mutate: ${slipped} of ${Object.keys(MUTANTS).length} SLIPPED` : `player-reports --mutate: all ${Object.keys(MUTANTS).length} caught`);
    return slipped ? 1 : 0;
  }
  let upTo;
  if (BEFORE) {
    const order = (await chainFiles()).map(([n]) => n);
    const at = order.indexOf(FILE);
    if (at < 1) throw harness(`${FILE} is not in the chain`);
    upTo = order[at - 1];
  }
  const p = await run({ upTo });
  if (p.length) { console.log(`player-reports${BEFORE ? ' --before' : ''}: RED\n  ` + p.join('\n  ')); return 1; }
  console.log('player-reports: RP-COPY RP-QUIET RP-ONCE RP-CAP RP-ALERT RP-GM RP-FLOOD RP-BURST RP-PRUNE RP-GRANT green (the server\'s own line, one answer for the rest, capped, alerted with no name, listed, closed, renamed, journalled)');
  return 0;
}

main().then((c) => process.exit(c), (e) => { console.error((e && e.harness ? 'player-reports: harness: ' : 'player-reports: ') + (e && e.stack || e)); process.exit(e && e.harness ? 2 : 1); });
