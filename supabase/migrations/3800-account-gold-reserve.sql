-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3800-account-gold-reserve.sql — ONE GOLD RESERVE FOR THE ACCOUNT
--
-- STATUS: supabase/migration-notes/3800-account-gold-reserve.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md, by this file's name.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. Gold is the account's, and the Gold Reserve (the gold supplies bought during a hunt never touch) was each hero's own, once a loadout: four boxes for one purse.
--   Tyler, 2026-12-31: "gold reserve should just be a single box since it's only one account".
-- HOW. company_plans.gold_floor, null for the default (hr_hunt_limit gold_floor_default). The three readers read it in place of a set's own option: hr_hunt_supply_of (the
--   one formula of the settle, the engine's read and the boss call), hr_hunt_settings_view and hr_hunt_preset_project (what the page shows). No set holds it any more.
-- THE PRESS: hr_company_line_set takes one line more, 'gold_reserve', a whole number of gold within the option's own limits. A page opened before the release still sends
--   the option through hr_action_set_options: it is checked as before and sets the account's.
-- A HERO OUT HUNTING plays the reserve that stood until its seed horizon (1005-lever-horizon.sql: a hold), every open hunt of the account, page open or closed.
-- LOCKS: the account's own company_plans row, and new hold rows. No hero, session or instance row is locked: a press that waited on a second hero could be in a ring with
--   its party's settle (3761-account-item-rules.sql LOCKS; tests/gold-reserve-race.mjs). hunt_setup_holds has no foreign key.
-- THE MILL CELLAR takes a press from its last save, unsaved fight included, as its bar does (3022): Levels 1 to 8, the hero's own gold, accepted in the security read.
-- THE MERGE, once: the highest reserve among the loadouts the account's heroes use now, in town or in an open hunt (one that never set it counts as the default), then the option leaves every set.
-- TWO PLAYERS, ONE PARTY: each hero's bill reads its own account's reserve, as before.
-- WHAT A CLIENT CAN DO WITH IT: nothing it could not do with one call a hero. No gold, item or XP moves; no other account is read or written.
-- EDGE: none (the engine takes the figure from hr_hunt_member_read). CLIENT: this file first. REVERSIBLE: put the three readers' lines and the two verbs back; the merge is not undone.
-- ════════════════════════════════════════════════════════════════════════

alter table public.company_plans add column if not exists gold_floor bigint;
alter table public.company_plans drop constraint if exists company_plans_gold_floor_ck;
alter table public.company_plans add constraint company_plans_gold_floor_ck check (gold_floor is null or gold_floor >= 0);
comment on column public.company_plans.gold_floor is '3800-account-gold-reserve.sql: the gold a hunt''s store purchases never touch, for every hero of the account. Null: hr_hunt_limit(gold_floor_default). Written by hr_gold_reserve_put.';

create or replace function public.hr_gold_reserve_put(p_user uuid, p_value bigint)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- GOLD-RESERVE (3800-account-gold-reserve.sql): the account's reserve (null: the default). Every open hunt keeps the setup it has until its seed horizon first
-- (hr_hunt_setup_hold_put's row, with no hero waited on). The Mill Cellar takes a lever at once, as its bar does (3022).
begin
  if p_value is not distinct from (select c.gold_floor from public.company_plans c where c.user_id = p_user) then return; end if;
  -- the account's own holds no window can start under any more, never waiting for one that is in use
  delete from public.hunt_setup_holds h where (h.session_id, h.until) in
    (select o.session_id, o.until from public.hunt_setup_holds o join public.hunt_sessions x on x.id = o.session_id
      where x.user_id = p_user and (x.ended_at is not null or o.until < x.settled_to) for update of o skip locked);
  insert into public.hunt_setup_holds (session_id, until, setup)
    select s.id, greatest(public.hr_hunt_seed_horizon(s.id), (select max(h.until) from public.hunt_setup_holds h where h.session_id = s.id)),
           public.hr_hunt_setup_live(s.user_id, s.slot, s.preset, s.hunt_id) || jsonb_build_object('talents', public.hr_talents_live_of(s.user_id, s.slot))
      from public.hunt_sessions s where s.user_id = p_user and s.ended_at is null and s.hunt_id <> 'mill_cellar'
    on conflict (session_id, until) do nothing;
  insert into public.company_plans as c (user_id, gold_floor, updated_at) values (p_user, p_value, now())
    on conflict (user_id) do update set gold_floor = excluded.gold_floor, updated_at = now();
end $fn$;
do $mig$
declare v_role text;
begin
  revoke all on function public.hr_gold_reserve_put(uuid, bigint) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_gold_reserve_put(uuid, bigint) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §2 THE MERGE, once, BEFORE the readers move: an open hunt's hold must record the number it plays now, which only the old readers know (security read F1).
-- A loadout in use is the hero's own and the one its open hunt is on (F2). The option leaves the sets last, so a second apply finds none. ──
do $mig$
declare v_x record; v_n int := 0;
begin
  for v_x in
    select u.user_id, (select max(coalesce((a.options->>'gold_floor')::bigint, public.hr_hunt_limit('gold_floor_default')::bigint, 0))
                         from public.player_state ps left join public.player_action_sets a
                           on a.user_id = ps.user_id and a.slot = ps.slot and a.preset in (public.hr_hunt_active_set(ps.user_id, ps.slot),
                             (select h.preset from public.hunt_sessions h where h.user_id = ps.user_id and h.slot = ps.slot and h.ended_at is null))
                        where ps.user_id = u.user_id) as keep
      from (select distinct a.user_id from public.player_action_sets a where a.options ? 'gold_floor') u
     where not exists (select 1 from public.company_plans c where c.user_id = u.user_id and c.gold_floor is not null)
     order by 1 loop
    if v_x.keep is not null then perform public.hr_gold_reserve_put(v_x.user_id, v_x.keep); v_n := v_n + 1; end if;
  end loop;
  update public.player_action_sets set options = options - 'gold_floor' where options ? 'gold_floor';
  raise notice '3800: % accounts keep one reserve', v_n;
end $mig$;

-- ── §3 THE READERS AND THE TWO VERBS, each edited in place where it names the option ──
do $mig$
declare
  c_mark constant text := 'GOLD-RESERVE (3800-account-gold-reserve.sql)';
  c_of constant text := 'coalesce((select cp.gold_floor from public.company_plans cp where cp.user_id = p_user), public.hr_hunt_limit(''gold_floor_default'')::bigint, 0)';
  v_f record; v_def text;
begin
  for v_f in select * from (values
    ('public.hr_hunt_supply_of(uuid,integer,integer)',
      '    ''gold_floor'', coalesce((a.options->>''gold_floor'')::bigint, public.hr_hunt_limit(''gold_floor_default'')::bigint, 0))',
      '    -- ' || c_mark || ': the account''s' || chr(10) || '    ''gold_floor'', ' || c_of || ')'),
    ('public.hr_hunt_settings_view(uuid,integer)',
      '    ''gold_floor'', v_eff->''gold_floor'',', '    -- ' || c_mark || ': the account''s' || chr(10) || '    ''gold_floor'', ' || c_of || ','),
    ('public.hr_hunt_preset_project(uuid,integer,integer)',
      '    ''gold_floor'', v_eff->''gold_floor'',', '    -- ' || c_mark || ': the account''s' || chr(10) || '    ''gold_floor'', ' || c_of || ','),
    ('public.hr_action_set_options(integer,integer,jsonb,uuid)',
      '  insert into public.player_action_sets as a (user_id, slot, preset, name, slots, options, updated_at)' || chr(10),
      '  -- ' || c_mark || ': the reserve is the account''s, never a set''s; a page opened before the release still names it here' || chr(10)
        || '  if p_opts ? ''gold_floor'' then' || chr(10)
        || '    perform public.hr_gold_reserve_put(v_uid, (v_set->>''gold_floor'')::bigint);' || chr(10)
        || '    v_set := v_set - ''gold_floor'';' || chr(10) || '  end if;' || chr(10)
        || '  insert into public.player_action_sets as a (user_id, slot, preset, name, slots, options, updated_at)' || chr(10)),
    ('public.hr_company_line_set(text,text,uuid)',
      '          or (p_line = ''keep_going'' and p_value in (''on'', ''off''))) then' || chr(10),
      '          or (p_line = ''keep_going'' and p_value in (''on'', ''off''))' || chr(10)
        || '          -- ' || c_mark || ': whole gold, within the option''s own limits' || chr(10)
        || '          or (p_line = ''gold_reserve'' and case when p_value ~ ''^(0|[1-9][0-9]{0,8})$'' then p_value::bigint between public.hr_hunt_limit(''gold_floor_min'') and public.hr_hunt_limit(''gold_floor_max'') else false end)) is not true then' || chr(10)),
    ('public.hr_company_line_set(text,text,uuid)', '  if not ((p_line = ''wear_upgrades''', '  if ((p_line = ''wear_upgrades'''),   -- with `is not true` above: a null line is refused, whatever its value
    ('public.hr_company_line_set(text,text,uuid)',
      '  elsif p_line = ''keep_going'' then' || chr(10),
      '  elsif p_line = ''gold_reserve'' then' || chr(10) || '    perform public.hr_gold_reserve_put(v_uid, p_value::bigint);' || chr(10)
        || '  elsif p_line = ''keep_going'' then' || chr(10))) q(sig, find, put) loop
    v_def := replace(pg_get_functiondef(v_f.sig::regprocedure), chr(13), '');
    continue when position(v_f.put in v_def) > 0;
    if (length(v_def) - length(replace(v_def, v_f.find, ''))) / length(v_f.find) <> 1 then raise exception '3800 SPLICE: % does not hold its line once; re-derive', v_f.sig; end if;
    execute replace(v_def, v_f.find, v_f.put);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), the played half is tests/gold-reserve.mjs ──
--   (a) no client role reaches the writer; both verbs stay the signed-in client's
--   (b) no set holds the option, and no body reads it off one
--   (c) the line refuses what is not whole gold within the limits
do $chk$
declare v_role text; v_bad text; v jsonb; v_try text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_gold_reserve_put(uuid,bigint)', 'execute') then raise exception '3800 §4a: % can write a reserve', v_role; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_company_line_set(text,text,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_company_line_set(text,text,uuid)', 'execute') then
    raise exception '3800 §4a: the line''s grants moved'; end if;
  if exists (select 1 from public.player_action_sets where options ? 'gold_floor') then raise exception '3800 §4b: a set still holds a reserve'; end if;
  select string_agg(p.proname, ', ') into v_bad from pg_proc p where p.pronamespace = 'public'::regnamespace
    and (p.prosrc like '%options->>''gold_floor''%' or p.prosrc like '%v_eff->''gold_floor''%');
  if v_bad is not null then raise exception '3800 §4b: % reads a set''s reserve', v_bad; end if;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', '000000c0-0000-4000-a000-000003800001', 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', '000000c0-0000-4000-a000-000003800001', true);
    foreach v_try in array array['-1', '1.5', null, '', ' 5', '007', '1e3', 'on', '100001', '999999999999999999999'] loop
      v := public.hr_company_line_set('gold_reserve', v_try, gen_random_uuid());
      if v->>'error' is distinct from 'bad_line' then raise exception '3800 §4c: "%" answered %', v_try, v; end if;
    end loop;
    raise exception 'HR_3800_ROLLBACK';
  exception when others then
    if sqlerrm <> 'HR_3800_ROLLBACK' then raise; end if;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
