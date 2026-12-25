#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/mod-force-rename.mjs — A FORCED RENAME CHANGES THE NAME ANOTHER PLAYER SEES
// (supabase/migrations/1325-mod-force-rename-heroes.sql; audit 2026-12-17 db item 1).
//
//   node tests/mod-force-rename.mjs            the guard, on the replayed chain
//   node tests/mod-force-rename.mjs --before   the same arms on the chain WITHOUT the file: must be RED (the regression proof)
//   node tools/mutant-gate.mjs node tests/mod-force-rename.mjs --mutate   every planted defect must turn an arm red
//
// mutant-anchors: supabase/migrations/1325-mod-force-rename-heroes.sql
//
// Real accounts on the replayed chain, through the player doors (hr_chat_send, hr_whisper_send, hr_hunt_enter), then the
// moderator's call as the owner, then everything read AS ANOTHER PLAYER (B) through the RPCs B's client calls:
//   FR-SEEN    hr_chat_recent, hr_whispers_recent (from A's hero and to A), hr_social_state's friends, hr_leaderboard and hr_inspect
//              name A's heroes by their placeholders, never the old names; a hero in a hunt is renamed too
//   FR-HELD    the old names are refused to B and to A itself (held), and no name row keeps their canonical
//   FR-LEDGER  one moderation_rename row naming no old name; the same call again answers `already` and writes nothing
//   FR-ONE     the slot form takes back one hero: the account's other hero keeps its name
//   FR-PROMPT  the `rename` section says moderated, price 0, available; the paid verb refuses that hero; the free name lands, B reads
//              it, the account's flagged display name follows; a named hero's free name is still already_named
//   FR-GRANT   the moderator's verb is owner-only
//
// ci-step: db-replay-17 | Forced rename - the name another player sees, held, journalled, idempotent, renamed free (1325)
// ci-run: node tests/mod-force-rename.mjs
// ci-run: node tools/mutant-gate.mjs node tests/mod-force-rename.mjs --mutate
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootReplay, chainFiles, closeReplays } from './schema-replay.mjs';
import { pressMade } from './_slots.mjs';

const FILE = '1325-mod-force-rename-heroes.sql';
const MUTATE = process.argv.includes('--mutate') || process.argv.includes('--selftest');
const BEFORE = process.argv.includes('--before');

/* §6 is blinded so the arms below, not the file's own self-check, judge each mutant. */
const SELFCHECK_BLIND = ["  v_m public.chat_messages; v_w public.chat_whispers;\nbegin\n",
  "  v_m public.chat_messages; v_w public.chat_whispers;\nbegin\n  if true then return; end if;   -- mutant: §6 short-circuited\n"];
const MUTANTS = {
  profile_only: { why: 'the hero rows are left alone (the 2026-10-11 bug): nobody sees the rename',
    find: "      update public.character_names set name = v_place, canonical = public.hr_canon_display_name(v_place), updated_at = now()\n       where user_id = p_user and slot = v_s;",
    repl: '      null;' },
  no_hold: { why: 'the old hero name is not held: anyone claims it again',
    find: "        insert into public.hr_name_holds (fold, user_id) values (v_fold, p_user) on conflict (fold) do nothing;\n        v_folds := v_folds || v_fold;",
    repl: '        v_folds := v_folds || v_fold;' },
  not_idempotent: { why: 'a second call takes back the placeholders again and writes another row',
    find: '    continue when v_had and public.hr_name_moderated(v_row.name);',
    repl: '    continue when false;' },
  every_hero_always: { why: 'the slot is ignored: one hero\'s offence renames the whole account',
    find: '    from public.player_state ps where ps.user_id = p_user and (p_slot is null or ps.slot = p_slot);',
    repl: '    from public.player_state ps where ps.user_id = p_user;' },
  quote_unmoderated: { why: 'the `rename` section never says moderated: no prompt, and the free name has no door in the window',
    find: "  if exists (select 1 from public.character_names n where n.user_id = p_user and n.slot = p_slot and public.hr_name_moderated(n.name)) then",
    repl: '  if false then' },
  free_any_named: { why: 'the free name renames any named hero: the paid rename gets a free twin',
    find: '  if v_had and not public.hr_name_moderated(v_cur) then',
    repl: '  if false then' },
  ledger_names: { why: 'the ledger row carries the old name in plain text',
    find: "          jsonb_build_object('reason', v_reason, 'slots', to_jsonb(v_done),",
    repl: "          jsonb_build_object('reason', v_reason, 'old', v_folds, 'slots', to_jsonb(v_done)," },
  client_grant: { why: 'a signed-in player may force a rename',
    find: "comment on function public.hr_mod_force_rename(uuid, text, integer) is",
    repl: "grant execute on function public.hr_mod_force_rename(uuid, text, integer) to authenticated;\ncomment on function public.hr_mod_force_rename(uuid, text, integer) is" },
};

const harness = (m) => Object.assign(new Error(m), { harness: true });
const COLORS = '{"head":2,"body":3,"legs":0,"feet":1}';

async function run({ patches, upTo } = {}) {
  const problems = [];
  const ok = (cond, msg) => { if (!cond) problems.push(msg); };
  const { db } = await bootReplay(patches ? { patches, upTo: FILE } : upTo ? { upTo } : {});
  try {
    const q = async (sql, p) => (await db.query(sql, p)).rows;
    const one = async (sql, p) => (await q(sql, p))[0];
    /* each call a fresh request: its own user, no hunt GUC left by an earlier call, no spent rate bucket */
    const as = async (uid) => { await q("select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false), set_config('hr.hunt_session','',false)",
      [uid, uid ? JSON.stringify({ sub: uid, role: 'authenticated' }) : '']); await q('delete from public.hr_rate_counters'); };
    const call = async (uid, sql, p) => { await as(uid); return (await one(sql, p)).v; };
    const owner = async (sql, p) => { await as(''); return (await one(sql, p)).v; };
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
    const hero = async (u, slot, name, set) => {
      if (slot > 0) await pressMade((sql) => db.query(sql), u);
      const v = await call(u, 'select public.hr_create_hero($1,$2,$3::jsonb,gen_random_uuid(),$4) v', [slot, name, COLORS, set]);
      if (!v || v.ok !== true) throw harness(`hr_create_hero(${slot}) answered ${JSON.stringify(v)}`);
    };
    const A = await mk(), B = await mk(), C = await mk();
    const a0 = await fresh('Wren'), a1 = await fresh('Moss'), b0 = await fresh('Kell'), c0 = await fresh('Tamsa'), c1 = await fresh('Brindle');
    await hero(A, 0, a0, 'club'); await hero(A, 1, a1, 'healer'); await hero(B, 0, b0, 'club');
    await hero(C, 0, c0, 'club'); await hero(C, 1, c1, 'ranger');
    await q('update public.profiles set display_name = $2 where id = $1', [A, a0]);
    await q('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid,$2::uuid), greatest($1::uuid,$2::uuid))', [A, B]);
    let v = await call(A, "select public.hr_hunt_enter(0,'mill_cellar','[]'::jsonb,0,null,gen_random_uuid()) v");
    if (!v || v.ok !== true) throw harness('A\'s hunt answered ' + JSON.stringify(v));
    /* on the boards (a Level 1 hero ranks on none, and Global opens at Level 5: 3010) */
    await q('update public.player_state set level_xp = public.hr_char_xp_for_level(5) where user_id = any($1::uuid[])', [[A, B, C]]);
    v = await call(A, "select public.hr_chat_send(0,'global','hello from the cellar',gen_random_uuid()) v");
    if (!v || v.ok !== true) throw harness('A\'s chat line answered ' + JSON.stringify(v));
    v = await call(A, "select public.hr_whisper_send(0,$1,'psst',gen_random_uuid()) v", [b0]);
    if (!v || v.ok !== true) throw harness('A\'s whisper answered ' + JSON.stringify(v));
    v = await call(B, "select public.hr_whisper_send(0,$1,'hey you',gen_random_uuid()) v", [a0]);
    if (!v || v.ok !== true) throw harness('B\'s whisper answered ' + JSON.stringify(v));

    // THE MODERATOR'S CALL: every hero of A (the two-argument form, as tools/moderate-name.mjs sent it before this file).
    let r;
    try { r = await owner("select public.hr_mod_force_rename($1,'probe: offensive names') v", [A]); }
    catch (e) { r = { ok: false, error: String(e.message).slice(0, 200) }; }
    ok(r && r.ok === true, `FR-SEEN: the forced rename answered ${JSON.stringify(r)}`);
    const nameOf = async (u, s) => (await one('select public.hr_character_name($1,$2) n', [u, s])).n;
    const p0 = await nameOf(A, 0), p1 = await nameOf(A, 1);
    const placeholder = (n) => /^Adventurer-[0-9]+$/.test(String(n));
    ok(placeholder(p0) && placeholder(p1) && p0 !== p1, `FR-SEEN: A's heroes are called ${p0} and ${p1}`);
    const old = [a0, a1];

    // FR-SEEN: what B reads.
    const lines = (await call(B, 'select public.hr_chat_recent(0) v')).lines || [];
    const line = lines.find((l) => l.from_id === A);
    ok(line && line.from_name === p0, `FR-SEEN: B's chat reads A's line as ${line && line.from_name}`);
    const ws = (await call(B, 'select public.hr_whispers_recent() v')).lines || [];
    const fromA = ws.find((w) => w.from_id === A), toA = ws.find((w) => w.to_id === A);
    ok(fromA && fromA.from_name === p0, `FR-SEEN: A's whisper reads from ${fromA && fromA.from_name}`);
    ok(toA && placeholder(toA.to_name), `FR-SEEN: B's whisper to A reads to ${toA && toA.to_name}`);
    const friend = ((await call(B, 'select public.hr_social_state(0) v')).friends || []).find((f) => f.id === A);
    ok(friend && placeholder(friend.name), `FR-SEEN: B's friends list names A ${friend && friend.name}`);
    const board = await call(B, "select public.hr_leaderboard('level',100,1) v");
    const names = (board.top || []).map((x) => x.name);
    ok(names.includes(p0) && names.includes(p1), `FR-SEEN: the board reads ${JSON.stringify(names)}`);
    const ins = await call(B, 'select public.hr_inspect($1,1) v', [A]);
    ok(ins && ins.name === p1, `FR-SEEN: Inspect names A's second hero ${ins && ins.name}`);
    const seen = JSON.stringify([lines, ws, friend, board, ins]);
    for (const n of old) ok(!seen.includes(n), `FR-SEEN: B still reads the old name ${n}`);

    // FR-HELD
    await pressMade((sql) => db.query(sql), B);
    v = await call(B, 'select public.hr_create_hero(1,$1,$2::jsonb,gen_random_uuid(),$3) v', [a0, COLORS, 'club']);
    ok(v && v.ok !== true, `FR-HELD: B took A's old name: ${JSON.stringify(v)}`);
    v = await call(A, 'select public.hr_character_name_set(0,$1,gen_random_uuid()) v', [a1]);
    ok(v && v.error === 'bad_name', `FR-HELD: A took its own old name back: ${JSON.stringify(v)}`);
    v = await one('select count(*)::int n from public.character_names where canonical = any($1::text[])', [old.map((n) => n.toLowerCase())]);
    ok(v.n === 0, 'FR-HELD: a name row still holds an old canonical');

    // FR-LEDGER
    const rows = async (u) => q("select slot, meta from public.player_ledger where user_id = $1 and kind = 'moderation_rename'", [u]);
    let lr = await rows(A);
    ok(lr.length === 1, `FR-LEDGER: ${lr.length} moderation_rename rows`);
    for (const n of old) ok(!JSON.stringify(lr).toLowerCase().includes(n.toLowerCase()), 'FR-LEDGER: the row names an old name');
    try { v = await owner("select public.hr_mod_force_rename($1,'probe: offensive names') v", [A]); } catch (e) { v = { error: e.message }; }
    lr = await rows(A);
    ok(v && v.already === true && lr.length === 1 && (await nameOf(A, 0)) === p0, `FR-LEDGER: a second call answered ${JSON.stringify(v)} with ${lr.length} rows`);

    // FR-ONE: the slot form.
    try { v = await owner("select public.hr_mod_force_rename($1,'probe: one hero',1) v", [C]); } catch (e) { v = { error: String(e.message).slice(0, 120) }; }
    ok(v && v.ok === true && placeholder(await nameOf(C, 1)) && (await nameOf(C, 0)) === c0, `FR-ONE: the slot form answered ${JSON.stringify(v)}, C reads ${await nameOf(C, 0)} / ${await nameOf(C, 1)}`);

    // FR-PROMPT
    const sec = async (u, s) => (await one('select public.hr_state_of($1,$2)->\'rename\' v', [u, s])).v;
    v = await sec(A, 0);
    ok(v && v.moderated === true && v.price === 0 && v.available === true, `FR-PROMPT: the rename section reads ${JSON.stringify(v)}`);
    v = await sec(C, 0);
    ok(v && !v.moderated && (v.price > 0 || v.free === true), `FR-PROMPT: a named hero's section reads ${JSON.stringify(v)}`);
    v = await call(A, 'select public.hr_hero_rename(0,$1,20000,gen_random_uuid()) v', [await fresh('Paid')]);
    ok(v && v.ok !== true && (await nameOf(A, 0)) === p0, `FR-PROMPT: the paid rename took the placeholder hero: ${JSON.stringify(v)}`);
    const n2 = await fresh('Ashby');
    v = await call(A, 'select public.hr_character_name_set(0,$1,gen_random_uuid()) v', [n2]);
    ok(v && v.ok === true && (await nameOf(A, 0)) === n2, `FR-PROMPT: the free name answered ${JSON.stringify(v)}`);
    const line2 = ((await call(B, 'select public.hr_chat_recent(0) v')).lines || []).find((l) => l.from_id === A);
    ok(line2 && line2.from_name === n2, `FR-PROMPT: B reads the new name as ${line2 && line2.from_name}`);
    v = await one('select display_name, must_rename, name_state from public.profiles where id = $1', [A]);
    ok(v.display_name === n2 && v.must_rename === false && v.name_state === 'ok', `FR-PROMPT: the account's name reads ${JSON.stringify(v)}`);
    v = await call(A, 'select public.hr_character_name_set(0,$1,gen_random_uuid()) v', [await fresh('Again')]);
    ok(v && v.error === 'already_named', `FR-PROMPT: a second free name answered ${JSON.stringify(v)}`);
    v = await call(C, 'select public.hr_character_name_set(0,$1,gen_random_uuid()) v', [await fresh('Free')]);
    ok(v && v.error === 'already_named' && (await nameOf(C, 0)) === c0, `FR-PROMPT: a named hero renamed free: ${JSON.stringify(v)}`);

    // FR-GRANT
    for (const role of ['anon', 'authenticated', 'service_role']) {
      const g = await one("select coalesce(has_function_privilege($1, to_regprocedure('public.hr_mod_force_rename(uuid,text,integer)'), 'execute'), false) g", [role]);
      ok(!g.g, `FR-GRANT: ${role} can force a rename`);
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
    console.log(slipped ? `mod-force-rename --mutate: ${slipped} of ${Object.keys(MUTANTS).length} SLIPPED` : `mod-force-rename --mutate: all ${Object.keys(MUTANTS).length} caught`);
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
  if (p.length) { console.log(`mod-force-rename${BEFORE ? ' --before' : ''}: RED\n  ` + p.join('\n  ')); return 1; }
  console.log('mod-force-rename: FR-SEEN FR-HELD FR-LEDGER FR-ONE FR-PROMPT FR-GRANT green (what another player reads follows the rename, the old names held, one row, idempotent, renamed free)');
  return 0;
}

main().then((c) => process.exit(c), (e) => { console.error((e && e.harness ? 'mod-force-rename: harness: ' : 'mod-force-rename: ') + (e && e.stack || e)); process.exit(e && e.harness ? 2 : 1); });
