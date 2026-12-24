-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2651-boss-wins.sql — THE BOSSES AN ACCOUNT HAS BEATEN, BY RISK (owner, 2026-12-23: "you learn the bosses secret for beating
-- it one time in easy, one time in steady and one time in bold").
--
-- STATUS: supabase/migration-notes/2651-boss-wins.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): docs/design/redesign/13-security-list.md, a read alone.
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Before the engine that writes the rows, or after it: neither reads the other.
--
-- THE WRITE is the settle's: a boss's fall on the Danger scale is one more `progress` op of its delta (src/core/attack-lore.js bossWinOps),
--   player_progress `ev:boss_win:<risk>:<boss>`, kind 'stat', for good, on every hero the kill counts for. hr_apply takes it as it takes
--   ev:kill_monster; no body moves here. Nothing pays on it: it decides what the Bestiary may name.
-- THE READ. hr_boss_lore(): { ok, wins: { <boss>: { careful, steady, bold } } }, asked as the Book opens, never in the envelope. The whole account
--   learns, so a boss's number is his count on the hero with the most: a party's one win is a row on each of its heroes, never four wins.
-- COST: at most one row write a hero for a settle in which a boss fell (about five an hour), beside his ev:kill_monster row; a read of the
--   caller's own rows by the table's key.
-- REVERSIBLE: drop function public.hr_boss_lore() and its baseline row; the counts left are inert. NOT hr_boss_wins(uuid, int, text): that one is
--   2027-05-05-entry-gates.sql's, the wins that open a boss call, and every call reads it.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_boss_lore()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  -- BOSS-WINS (2651-boss-wins.sql): the caller's own heroes, each boss and Risk at the hero with the most.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return jsonb_build_object('ok', true, 'wins', coalesce((
    select jsonb_object_agg(b.boss, jsonb_build_object('careful', b.careful, 'steady', b.steady, 'bold', b.bold))
      from (select split_part(pp.key, ':', 4) as boss,
                   coalesce(max(pp.value) filter (where split_part(pp.key, ':', 3) = 'careful'), 0) as careful,
                   coalesce(max(pp.value) filter (where split_part(pp.key, ':', 3) = 'steady'), 0) as steady,
                   coalesce(max(pp.value) filter (where split_part(pp.key, ':', 3) = 'bold'), 0) as bold
              from public.player_progress pp
             where pp.user_id = v_uid and pp.kind = 'stat' and pp.period_key = '' and pp.value > 0 and pp.key like 'ev:boss\_win:%'
             group by 1) b), '{}'::jsonb));
end $fn$;

do $grants$
declare v_role text;
begin
  revoke all on function public.hr_boss_lore() from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_boss_lore() from %I', v_role); end if;
  end loop;
  grant execute on function public.hr_boss_lore() to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_boss_lore' and identity_args = '';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_boss_lore', '', 'authenticated', 'added 2651-boss-wins: the caller''s own boss wins by Risk; a read, on the hunt gate');

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ───────────────────
-- (a) the read takes each boss and Risk at the hero with the most, never the sum, and reads no other counter; (b) nothing of another account's;
-- (c) a signed-out caller is refused; (d) who may run it.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000016901'; v_o constant uuid := '000000c0-0000-4000-a000-000000016902'; v jsonb; r record;
begin
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Wins'), (v_o, 'Probe Wins Other') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'boss-wins probe'), (v_o, 'boss-wins probe') on conflict (user_id) do nothing;
    foreach v in array array[to_jsonb(v_o), to_jsonb(v_u)] loop
      perform set_config('request.jwt.claim.sub', v #>> '{}', true);
      if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'boss-wins: CONTROL: hr_create_character refused'; end if;
      if v = to_jsonb(v_u) and coalesce(public.hr_create_character(1)->>'ok', '') <> 'true' then raise exception 'boss-wins: CONTROL: the second hero was refused'; end if;
    end loop;
    if public.hr_boss_lore() is distinct from '{"ok": true, "wins": {}}'::jsonb then raise exception 'boss-wins §4(a): a new account reads %', public.hr_boss_lore(); end if;
    insert into public.player_progress (user_id, slot, kind, key, period_key, value, state, updated_at) values
      (v_u, 0, 'stat', 'ev:boss_win:careful:rat_king', '', 3, 'active', now()), (v_u, 1, 'stat', 'ev:boss_win:careful:rat_king', '', 2, 'active', now()),
      (v_u, 1, 'stat', 'ev:boss_win:bold:rat_king', '', 1, 'active', now()), (v_u, 0, 'stat', 'ev:boss_win:steady:probe_boss', '', 1, 'active', now()),
      (v_u, 0, 'stat', 'ev:kill_monster:rat_king', '', 40, 'active', now()), (v_o, 0, 'stat', 'ev:boss_win:steady:rat_king', '', 9, 'active', now())
      on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value;
    v := public.hr_boss_lore();
    if v is distinct from '{"ok": true, "wins": {"rat_king": {"careful": 3, "steady": 0, "bold": 1}, "probe_boss": {"careful": 0, "steady": 1, "bold": 0}}}'::jsonb then
      raise exception 'boss-wins §4(a): the read says %', v; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    v := public.hr_boss_lore();
    if v->'wins' is distinct from '{"rat_king": {"careful": 0, "steady": 9, "bold": 0}}'::jsonb then raise exception 'boss-wins §4(b): another player reads %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    if public.hr_boss_lore()->>'error' is distinct from 'not_signed_in' then raise exception 'boss-wins §4(c): a signed-out caller was answered'; end if;
    raise exception using errcode = 'HR690', message = 'boss-wins self-check complete - rolling back';
  exception when sqlstate 'HR690' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception 'boss-wins: a probe account leaked'; end if;
  for r in select x.role from (values ('anon'), ('service_role')) x(role) loop
    if has_function_privilege(r.role, 'public.hr_boss_lore()', 'execute') then raise exception 'boss-wins §4(d): % can run it', r.role; end if;
  end loop;
  for r in select rolname as role from pg_roles where rolname in ('hr_engine', 'hr_tick') loop
    if has_function_privilege(r.role, 'public.hr_boss_lore()', 'execute') then raise exception 'boss-wins §4(d): % can run it', r.role; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_boss_lore()', 'execute') then raise exception 'boss-wins §4(d): a player cannot read it'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'boss-wins: each boss and Risk reads at the hero with the most, the caller''s own alone; all green';
end $chk$;
