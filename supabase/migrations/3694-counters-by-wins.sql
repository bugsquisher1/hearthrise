-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3694-counters-by-wins.sql — A BOSS'S COUNTERS ARE LEARNED BY WINS, NOT BY RISK
--
-- STATUS: supabase/migration-notes/3694-counters-by-wins.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 2962 (the hr_clan_boss_view image it splices) and 2771 (hr_boss_lore, dropped here).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. A boss's three Counters were learned by winning on Careful, on Steady and on Bold (2771). A boss fight has had no Risk since 3691-boss-no-risk.sql,
--   so two of the three could never be learned again. Now his first win teaches the first, the second the second, the third the third (src/data/foe-attacks.js
--   `kills`), on the Bestiary's own kill count, at the account's hero with the most.
--
-- hr_clan_boss_view   one line and its comment spliced over its pinned image: the clan's board names a Counter the asking account has learned that way
-- hr_boss_lore        DROPPED with its baseline row: nothing counts wins by Risk, and nothing asks
-- hr_clan_boss_attacks.risk stays, unread: 2785's own insert writes it.
--
-- EXPLOIT SURFACE: one client read fewer. What the board names is the caller's own rows, as before; it pays nothing and a Counter works unlearned.
-- COST: the same read of the caller's own rows by the table's key. LOCKS, EDGE: none.
-- REVERSIBLE: put the old line back (§2 holds both) and hr_boss_lore from 2771.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1, §2 THE SPLICE, md5 pinned before and after ──
do $mig$
declare v_sig constant regprocedure := 'public.hr_clan_boss_view(uuid,integer)'; v_def text; v_md5 text;
  v_note constant text := '(hr_boss_lore''s own rows)'; v_said constant text := '(3694-counters-by-wins.sql: one win an attack, at its best hero)';
  v_was constant text := $o$             where p.user_id = p_user and p.key = 'ev:boss_win:' || a.risk || ':' || r.of_monster) then a.counter end)$o$;
  v_now constant text := $n$             where p.user_id = p_user and p.kind = 'stat' and p.period_key = '' and p.key = 'ev:kill_monster:' || r.of_monster and p.value >= a.ord) then a.counter end)$n$;
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = v_sig;
  if v_md5 not in ('bf00aa56e3fd2d9bc97cfd2454224941', '99f43c4455c825ed82c12ec77a4892c0') then   -- a second apply changes nothing, before 3695 or after it
    if v_md5 <> 'eb89528ef699b62ba646060e0f7a80d0' then raise exception 'COUNTERS-BY-WINS: hr_clan_boss_view is not the body this file edits (md5 %); re-derive', v_md5; end if;
    if length(v_def) - length(replace(v_def, v_was, '')) <> length(v_was) or strpos(v_def, v_note) = 0 then raise exception 'COUNTERS-BY-WINS: hr_clan_boss_view does not hold its line exactly once'; end if;
    execute replace(replace(v_def, v_was, v_now), v_note, v_said);
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig;
    if v_md5 <> 'bf00aa56e3fd2d9bc97cfd2454224941' then raise exception 'COUNTERS-BY-WINS: hr_clan_boss_view came out as %, not the body reviewed', v_md5; end if;
  end if;
end $mig$;
comment on column public.hr_clan_boss_attacks.risk is '3694-counters-by-wins.sql: unused. His first win teaches the first attack''s Counter (ord), his second the next.';

drop function if exists public.hr_boss_lore();
delete from public.hr_client_rpc_baseline where proname = 'hr_boss_lore';

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) the board of an account names as many Counters as its best hero has wins, never two heroes' wins together, and none of another's; (b) no client role
-- executes the view; (c) the old read is gone.
do $chk$
declare v_u constant uuid := '000000c0-0000-4000-a000-000000369401'; v_o constant uuid := '000000c0-0000-4000-a000-000000369402'; v_f constant uuid := '000000c0-0000-4000-a000-000000369403';
  v_c uuid; r public.hr_clan_boss_rule%rowtype; v_got int; c record;
begin
  if has_function_privilege('anon', 'public.hr_clan_boss_view(uuid,integer)', 'execute') or has_function_privilege('authenticated', 'public.hr_clan_boss_view(uuid,integer)', 'execute') then
    raise exception 'counters-by-wins §4(b): a client role executes the view'; end if;
  if to_regprocedure('public.hr_boss_lore()') is not null or exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_boss_lore') then raise exception 'counters-by-wins §4(c): the old read is there'; end if;
  select * into r from public.hr_clan_boss_rule q where q.id;
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Counter Probe'), (v_o, 'Counter Probe Two') on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'counters probe'), (v_o, 'counters probe') on conflict (user_id) do nothing;
    for c in select * from (values (v_o, 0), (v_u, 0), (v_u, 1)) q(who, slot) loop
      perform set_config('request.jwt.claim.sub', c.who::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c.who, 'role', 'authenticated')::text, true);
      if coalesce(public.hr_create_character(c.slot)->>'ok', '') <> 'true' then raise exception 'counters-by-wins: CONTROL: hr_create_character refused'; end if;
    end loop;
    insert into public.clans (id, name, created_by) values (gen_random_uuid(), 'Counterprobe', v_u) returning id into v_c;
    insert into public.clan_members (clan_id, user_id, role) values (v_c, v_u, 'leader'), (v_c, v_o, 'member');
    insert into public.hr_clan_boss_fights (id, clan_id, week, ends) values (v_f, v_c, public.hr_clan_week_start(now()), now() + interval '9 hours');
    update public.hr_feature_switches set scope = 'everyone' where switch_id = r.switch_id;
    insert into public.player_progress (user_id, slot, kind, key, period_key, value, state, updated_at) values (v_o, 0, 'stat', 'ev:kill_monster:' || r.of_monster, '', 9, 'active', now());
    for c in select * from (values (0, 0, 0), (1, 0, 1), (1, 1, 1), (2, 1, 2), (3, 3, 3), (40, 0, 3)) q(first_hero, second_hero, want) loop
      delete from public.player_progress where user_id = v_u;
      insert into public.player_progress (user_id, slot, kind, key, period_key, value, state, updated_at)
        select v_u, h.slot, 'stat', 'ev:kill_monster:' || r.of_monster, '', h.n, 'active', now() from (values (0, c.first_hero), (1, c.second_hero)) h(slot, n) where h.n > 0;
      select count(*) into v_got from jsonb_array_elements(public.hr_clan_boss_view(v_u, 0)->'fight'->'attacks') with ordinality a where jsonb_typeof(a.value->'counter') = 'string' and a.ordinality <= c.want;
      if v_got <> c.want or (select count(*) from jsonb_array_elements(public.hr_clan_boss_view(v_u, 0)->'fight'->'attacks') a where jsonb_typeof(a->'counter') = 'string') <> c.want then
        raise exception 'counters-by-wins §4(a): % and % wins name % Counter(s), want the first %', c.first_hero, c.second_hero, v_got, c.want; end if;
    end loop;
    raise exception 'COUNTERS-BY-WINS-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'COUNTERS-BY-WINS-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
