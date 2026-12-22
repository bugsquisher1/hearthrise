-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1574-hearth-fire-remains.sql — THE REMAINS PLAYERS BURN FEED THE GREAT HEARTH'S FIRE (systems audit item 3; owner,
-- 2026-12-22: "Nah fix it all").
--
-- STATUS: supabase/migration-notes/1574-hearth-fire-remains.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-182 (the fire sizes everyone's Level XP on one weekend a cycle).
--
-- THE GAP. The Hearth tab says "Every bit of fuel burned here grows the fire." The fold (1043, walled in 1129) counted the old flame skill's
-- fuel runs, which no longer exist, and named fuels. Remains, the only fuel players burn, counted nothing: 3,554 were burned on live from
-- December 19 to 22 and the fire read 0 of 101,640. The January 15 weekend would have lit at its floor whatever players did.
-- THE RULE. One of the Remains burned is one fuel (src/data/hearthrise.js: "every fuel item burned adds 1"), by either way they burn:
--   by hand       hr_flame_burn's ledger row: kind shop, intent flame_burn:<item>:<units>, meta.units
--   in a hunt     the settle's own ledger row: kind combat, meta.flame.burned { item: units } (1074 hr_flame_net)
-- The goal, the account's day cap (4 shares, 1,452 fuel) and the Game Master wall stay as they are.
-- WHAT WAS ALREADY BURNED since the last lighting counts once, under the same cap (§3): the journal has every row, nothing is granted.
-- COST: the fold reads the same slice of the journal each minute. It had no index on the time and read the whole table; §2 adds a BRIN one
--   (rows land in time order, so it is a few pages), and the slice is all it reads now.
-- EXPLOIT SURFACE: no new verb and no client number. A burn's units are what the server took from a bag or a hunt's own loot.
-- EDGE: none. REVERSIBLE: restate 1129's hr_hearth_fire_fold, drop hr_hearth_fire_remains and the index.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN: 1129's body, or this file's own (a second apply, which must not count the past twice: §3 reads the flag set here) ──
do $mig$
declare v_md5 text;
begin
  v_md5 := (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure('public.hr_hearth_fire_fold(timestamp with time zone)'));
  if v_md5 is null then raise exception 'PRECONDITION: 1043-hearthrise.sql first'; end if;
  if v_md5 not in ('b58d6cb3662e807f1caf5af1a33a9c97', '5531d694933d059474e01fb065f20381') then
    raise exception 'PIN: hr_hearth_fire_fold is neither 1129''s image nor this file''s: md5 % - another file moved it, re-derive', v_md5; end if;
  if to_regprocedure('public.hr_flame_net(jsonb)') is null or to_regprocedure('public.hr_flame_burn(text,integer,integer,uuid)') is null then
    raise exception 'PRECONDITION: 1063-flame-temper.sql and 1074-inner-flame-luck.sql first (the two rows a burn writes)'; end if;
  perform set_config('hr.fire_remains_first', case when v_md5 = 'b58d6cb3662e807f1caf5af1a33a9c97' then 'yes' else 'no' end, false);
end $mig$;

-- ── §1 THE FUEL IN ONE JOURNAL ROW OF BURNED REMAINS (0 for any other row) ──
create or replace function public.hr_hearth_fire_remains(p_kind text, p_intent text, p_meta jsonb)
returns bigint language sql immutable set search_path = public, pg_catalog as $fn$
  select case
    when p_kind = 'shop' and p_intent like 'flame\_burn:%' and jsonb_typeof(p_meta->'units') = 'number' then greatest(0, (p_meta->>'units')::bigint)
    when p_kind = 'combat' and jsonb_typeof(p_meta->'flame'->'burned') = 'object' then
      (select coalesce(sum(greatest(0, (e.value #>> '{}')::bigint)), 0)::bigint from jsonb_each(p_meta->'flame'->'burned') e where jsonb_typeof(e.value) = 'number')
    else 0 end
$fn$;
revoke all on function public.hr_hearth_fire_remains(text, text, jsonb) from public, anon, authenticated, service_role;

-- ── §2 THE FOLD, restated whole, and the index its slice reads ──
create index if not exists player_ledger_at_brin on public.player_ledger using brin (at) with (pages_per_range = 32);

create or replace function public.hr_hearth_fire_fold(p_upto timestamptz)
returns bigint language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  r public.hr_hearth_fire_rule%rowtype; f public.hr_hearth_fire%rowtype; v_to timestamptz; v_cap bigint;
  b record; v_old bigint; v_new bigint; v_added bigint := 0; v_next record; v_wrote int;
begin
  -- HEARTHRISE (1043-hearthrise.sql): the one fold. Fuel only: an artisan settle of a fuel_<item> recipe on inner_flame (the items it
  -- burnt) and a named burn (the rule's named_fuel). Never gold, never a client number.
  -- GM-WALL-SHARED (1129-gm-wall-shared.sql), Security part E-1: the fire sizes every hero's Level XP, so a Game Master's fuel (its
  -- grants burnt on its own hero) never reaches it. TWO LOCKS, either alone holds: a walled account's rows are not read, and the fire
  -- gains only what a day row wrote (hr_hearth_fire_day's row lock drops a walled account's row quietly).
  -- HEARTH-FIRE-REMAINS (1574-hearth-fire-remains.sql): the Remains the company's flame burns are fuel too, one each: a burn by hand
  -- (intent flame_burn:<item>:<units>, its meta.units) and what a hunt burned as it dropped (the settle's meta.flame.burned).
  select * into r from public.hr_hearth_fire_rule where id;
  select * into f from public.hr_hearth_fire where id for update;
  if r.id is null or f.id is null then return 0; end if;
  v_to := least(coalesce(p_upto, now()), now());
  v_cap := r.day_cap_shares::bigint * r.per_active_day;
  if v_to > f.folded_to then
    for b in
      select l.user_id, (l.at at time zone 'UTC')::date as day,
             sum(case when l.kind <> 'craft' then public.hr_hearth_fire_remains(l.kind, l.intent, l.meta)
                      when l.intent like 'hearth\_burn:%' then r.named_fuel::bigint
                      else greatest(0, -coalesce((l.meta->'delta'->'i'->>substr(l.meta->>'recipe', 6))::bigint, 0)) end)::bigint as fuel
        from public.player_ledger l
       where l.at > f.folded_to and l.at <= v_to and l.user_id is not null
         and ((l.kind = 'craft' and ((l.intent = 'accrue' and l.meta->>'skill' = 'inner_flame' and l.meta->>'recipe' like 'fuel\_%')
                                     or l.intent like 'hearth\_burn:%'))
              or (l.kind = 'shop' and l.intent like 'flame\_burn:%')
              or (l.kind = 'combat' and l.meta->'flame' ? 'burned'))
         and not exists (select 1 from public.hr_gm_accounts g where g.user_id = l.user_id)
       group by 1, 2
       order by 1, 2
    loop
      continue when b.fuel <= 0;
      select d.fuel into v_old from public.hr_hearth_fire_day d where d.user_id = b.user_id and d.day = b.day;
      v_old := coalesce(v_old, 0);
      v_new := least(v_cap, v_old + b.fuel);
      if v_new > v_old then
        insert into public.hr_hearth_fire_day as d (user_id, day, fuel) values (b.user_id, b.day, v_new)
          on conflict (user_id, day) do update set fuel = excluded.fuel;
        get diagnostics v_wrote = row_count;
        if v_wrote > 0 then v_added := v_added + (v_new - v_old); end if;
      end if;
    end loop;
  end if;
  -- the weekly actives, once a UTC day (1014's one definition); the goal the next lighting reads
  if f.actives_day is distinct from (now() at time zone 'UTC')::date then
    f.actives := least(public.hr_weekly_actives_count(null), 1000000);
    f.actives_day := (now() at time zone 'UTC')::date;
  end if;
  select * into v_next from public.hr_hearthrise_next(now());
  update public.hr_hearth_fire
     set fuel = fuel + v_added, folded_to = greatest(folded_to, v_to), folded_at = now(),
         actives = f.actives, actives_day = f.actives_day,
         goal = public.hr_hearth_fire_goal(since, coalesce(v_next.starts, now()), f.actives)
   where id;
  return v_added;
end $fn$;
revoke all on function public.hr_hearth_fire_fold(timestamptz) from public, anon, authenticated, service_role;

do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hearth_fire_fold(timestamptz) from %I', v_role);
      execute format('revoke all on function public.hr_hearth_fire_remains(text, text, jsonb) from %I', v_role);
    end if;
  end loop;
end $mig$;

-- ── §3 WHAT WAS BURNED SINCE THE LAST LIGHTING, once: the journal's rows the old fold passed over, each account's day still capped ──
do $mig$
declare f public.hr_hearth_fire%rowtype; r public.hr_hearth_fire_rule%rowtype; v_cap bigint; b record; v_old bigint; v_new bigint; v_n int; v_added bigint := 0;
begin
  if current_setting('hr.fire_remains_first', true) is distinct from 'yes' then return; end if;
  select * into r from public.hr_hearth_fire_rule where id;
  select * into f from public.hr_hearth_fire where id for update;
  if r.id is null or f.id is null then return; end if;
  v_cap := r.day_cap_shares::bigint * r.per_active_day;
  for b in
    select l.user_id, (l.at at time zone 'UTC')::date as day, sum(public.hr_hearth_fire_remains(l.kind, l.intent, l.meta))::bigint as fuel
      from public.player_ledger l
     where l.at > f.since and l.at <= f.folded_to and l.user_id is not null
       and ((l.kind = 'shop' and l.intent like 'flame\_burn:%') or (l.kind = 'combat' and l.meta->'flame' ? 'burned'))
       and not exists (select 1 from public.hr_gm_accounts g where g.user_id = l.user_id)
     group by 1, 2
     order by 1, 2
  loop
    continue when b.fuel <= 0;
    v_old := coalesce((select d.fuel from public.hr_hearth_fire_day d where d.user_id = b.user_id and d.day = b.day), 0);
    v_new := least(v_cap, v_old + b.fuel);
    continue when v_new <= v_old;
    insert into public.hr_hearth_fire_day as d (user_id, day, fuel) values (b.user_id, b.day, v_new)
      on conflict (user_id, day) do update set fuel = excluded.fuel;
    get diagnostics v_n = row_count;
    if v_n > 0 then v_added := v_added + (v_new - v_old); end if;
  end loop;
  update public.hr_hearth_fire set fuel = fuel + v_added where id;
  raise notice 'hearth-fire-remains: % fuel already burned since % now counts', v_added, f.since;
end $mig$;

-- ── §4 SELF-CHECK, rolled back whole ──
do $chk$
declare
  c_g constant uuid := '000000d7-0000-4000-a000-00000015740a';   -- a Game Master
  c_p constant uuid := '000000d7-0000-4000-a000-00000015740b';   -- a player
  v_at constant timestamptz := date_trunc('second', now()) - interval '9 minutes 11.000417 seconds';   -- one instant the slice holds
  v_n bigint; v_cap bigint; v_raised boolean := false;
  f text;
begin
  foreach f in array array['public.hr_hearth_fire_fold(timestamp with time zone)', 'public.hr_hearth_fire_remains(text,text,jsonb)'] loop
    if has_function_privilege('anon', f, 'execute') or has_function_privilege('authenticated', f, 'execute') or has_function_privilege('service_role', f, 'execute')
       or (exists (select 1 from pg_roles where rolname = 'hr_engine') and has_function_privilege('hr_engine', f, 'execute')) then
      raise exception 'hearth-fire-remains §4(a): % is not the owner''s alone', f; end if;
  end loop;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hearth_fire_fold(timestamp with time zone)'::regprocedure) <> '5531d694933d059474e01fb065f20381' then
    raise exception 'hearth-fire-remains §4(a): the fold did not land on this file''s pin'; end if;
  begin
    insert into auth.users (id) values (c_g), (c_p) on conflict (id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_g, 'hearth-fire-remains §4 probe');
    delete from public.hr_hearth_fire_day where user_id in (c_g, c_p);
    update public.hr_hearth_fire set folded_to = v_at - interval '1 microsecond', fuel = 0 where id;
    -- (b) a burn by hand (300), a hunt's own burn (40 + 2), a hunt that burned nothing, another shop row; the Game Master's burn never
    insert into public.player_ledger (user_id, slot, kind, intent, at, meta) values
      (c_p, 0, 'shop', 'flame_burn:bones:300', v_at, '{"reason": "flame_burn", "item": "bones", "units": 300}'::jsonb),
      (c_p, 0, 'combat', 'hunt', v_at, '{"flame": {"burned": {"bones": 40, "grave_dust": 2}}}'::jsonb),
      (c_p, 0, 'combat', 'hunt', v_at, '{"kills": 9}'::jsonb),
      (c_p, 0, 'shop', 'shop_buy:bronze_arrows:500', v_at, '{"units": 500}'::jsonb),
      (c_g, 0, 'shop', 'flame_burn:bones:700', v_at, '{"reason": "flame_burn", "item": "bones", "units": 700}'::jsonb);
    v_n := public.hr_hearth_fire_fold(v_at);
    if v_n <> 342 or (select fuel from public.hr_hearth_fire where id) <> 342 or exists (select 1 from public.hr_hearth_fire_day where user_id = c_g) then
      raise exception 'hearth-fire-remains §4(b): 342 burned and the fire took % (a Game Master''s rows: %)', v_n, (select count(*) from public.hr_hearth_fire_day where user_id = c_g); end if;
    if public.hr_hearth_fire_fold(v_at) <> 0 then raise exception 'hearth-fire-remains §4(b): the same slice counted twice'; end if;
    -- (c) the day's cap holds over both ways together
    select day_cap_shares::bigint * per_active_day into v_cap from public.hr_hearth_fire_rule where id;
    insert into public.player_ledger (user_id, slot, kind, intent, at, meta) values
      (c_p, 0, 'shop', 'flame_burn:bones:90000', v_at + interval '1 microsecond', '{"reason": "flame_burn", "item": "bones", "units": 90000}'::jsonb);
    perform public.hr_hearth_fire_fold(v_at + interval '1 microsecond');
    if (select sum(fuel) from public.hr_hearth_fire_day where user_id = c_p) is distinct from v_cap::numeric then
      raise exception 'hearth-fire-remains §4(c): 90,342 in a day counted %, the cap is %', (select sum(fuel) from public.hr_hearth_fire_day where user_id = c_p), v_cap; end if;
    raise exception 'HR_PROBE_ROLLBACK';
  exception when others then
    if sqlerrm <> 'HR_PROBE_ROLLBACK' then raise; end if;
    v_raised := true;
  end;
  if not v_raised then raise exception 'hearth-fire-remains §4: the probe did not roll back'; end if;
end $chk$;
