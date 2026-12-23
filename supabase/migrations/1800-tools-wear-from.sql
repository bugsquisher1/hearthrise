-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1800-tools-wear-from.sql: A NEW COMPANY'S TOOLS DO NOT WEAR OUT, AND A WORKSTATION SAYS WHAT IT OPENS NOW, DARK
--
-- STATUS: supabase/migration-notes/1800-tools-wear-from.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1693-tool-fittings.sql (the bodies spliced) and 1799 (hr_work_tool.wears_from).
-- splices: public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)
-- splices: public.hr_work_view(uuid)
-- ON THE PRE-EA SECURITY LIST (S-255, docs/design/redesign/13-security-list.md): it removes a gold charge from new companies.
--
-- WHY. Four heroes sent to one trade on a company's first night wore out three tools, about 15,000 gp for a purse near 4,000: that trade was shut the
--   next morning until the company had hunted for it (played 2026-12-23).
-- WHAT, under 1502's switch hr_flags 'work_benches' (off: nothing here is read). While no hero of the company has reached hr_work_tool.wears_from (15),
--   a job's settle adds no wear, so no tool ever comes due. From that Level on every work-hour wears as before, starting from none: nothing is owed for
--   the hours before. hr_work_view's `tool` gains `wears_from`, that Level while it is still ahead, else null.
--   A workstation's `next` gains `recipes`, how many recipes that tier opens, `usable`, how many of them the account's hunting grounds allow today, and
--   `band`, the lowest band still shut (null for none): tier 3 costs 530,000 gp and its recipes wait for grounds near Level 70. A read, priced on nothing.
-- The Level is read when the job settles, under the locks the settle holds. Wear already on a tool stays.
-- EXPLOIT SURFACE: no verb, argument or grant. A company kept under Level 15 works with free tools, only at recipes its grounds have opened; gathering
--   costs it nothing today either. Deleting every hero past it gives up those heroes. No tool item is made, so there is none to sell.
-- EDGE: none. CLIENT: either (one that does not know `wears_from` shows a full tool). ROLLBACK: update hr_work_tool set wears_from = 1.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare r record; v_def text; v_sig text;
begin
  if not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'hr_work_tool' and c.column_name = 'wears_from') then
    raise exception 'PRECONDITION: apply 1799-tools-wear-from-benches-catalogue.generated.sql first'; end if;
  foreach v_sig in array array['public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', 'public.hr_work_view(uuid)'] loop
    v_def := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
    continue when strpos(v_def, 'TOOLS-WEAR-FROM (1800') > 0;
    for r in select * from (values
    ('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', $o$  if v_ms > 0 and public.hr_flag_on('work_benches') then
$o$, $n$  -- TOOLS-WEAR-FROM (1800-tools-wear-from.sql): none while no hero of the company has reached hr_work_tool.wears_from
  if v_ms > 0 and public.hr_flag_on('work_benches') and public.hr_faction_top_level(p_user) >= (select t.wears_from from public.hr_work_tool t) then
$n$),
    ('public.hr_work_view(uuid)', $o$    'tool', (select jsonb_build_object('life_ms', t.life_ms,$o$,
     $n$    -- TOOLS-WEAR-FROM (1800-tools-wear-from.sql): the Level this company's tools start to wear at, while it is ahead
    'tool', (select jsonb_build_object('wears_from', case when public.hr_faction_top_level(p_user) < t.wears_from then t.wears_from end, 'life_ms', t.life_ms,$n$),
    ('public.hr_work_view(uuid)', $o$'pace_pm', n.pace_pm, 'open', b.lv >= n.opens) end,$o$,
     $n$'pace_pm', n.pace_pm, 'open', b.lv >= n.opens, 'recipes', u.recipes, 'usable', u.usable, 'band', u.band) end,$n$),
    ('public.hr_work_view(uuid)', $o$        left join public.hr_bench_tiers n on n.trade = b.trade and n.tier = b.tier + 1));$o$,
     $n$        left join public.hr_bench_tiers n on n.trade = b.trade and n.tier = b.tier + 1
        -- TOOLS-WEAR-FROM (1800-tools-wear-from.sql): what the next tier opens, and how much of it the account's grounds allow today
        left join lateral (select sum(g.n)::int as recipes, coalesce(sum(g.n) filter (where g.ok), 0)::int as usable, min(g.band) filter (where not g.ok) as band
                             from (select r.band, count(*) as n, public.hr_trade_band_open(p_user, r.band) as ok
                                     from public.hr_trade_recipes r join public.hr_trade_kinds k on k.kind = r.kind and k.ships in ('v030', 'tools')
                                    where r.trade = n.trade and r.r_level >= n.opens
                                      and r.r_level < coalesce((select min(m.opens) from public.hr_bench_tiers m where m.trade = n.trade and m.tier > n.tier), 1000)
                                    group by r.band) g) u on true));$n$)
    ) x(sig, was, now_) where x.sig = v_sig loop
      if length(v_def) - length(replace(v_def, r.was, '')) <> length(r.was) then raise exception 'PIN: % no longer holds "%" once; re-derive', v_sig, left(btrim(r.was), 60); end if;
      v_def := replace(v_def, r.was, r.now_);
    end loop;
    execute v_def;
  end loop;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ───────────────
-- A new company's hour of work wears nothing and its view names the Level; the same hour at that Level wears an hour and the view names none.
do $chk$
declare v_u uuid := gen_random_uuid(); v jsonb; v_from int := (select t.wears_from from public.hr_work_tool t); v_worn bigint; v_lv int;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '1800 self-check');
    insert into public.profiles (id, display_name) values (v_u, 'Verify Wears') on conflict (id) do update set display_name = excluded.display_name;
    update public.hr_flags set enabled = true where key = 'work_benches';
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
    foreach v_lv in array array[1, v_from] loop
      update public.player_state set level_xp = public.hr_char_xp_for_level(v_lv) where user_id = v_u and slot = 0;
      if public.hr_faction_top_level(v_u) <> v_lv then raise exception 'VERIFY-harness: the hero reads Level %, want %', public.hr_faction_top_level(v_u), v_lv; end if;
      if (public.hr_work_view(v_u) #>> '{tool,wears_from}')::int is distinct from (case when v_lv < v_from then v_from end) then
        raise exception 'VERIFY: at Level % the view says %', v_lv, public.hr_work_view(v_u)->'tool'; end if;
      v := public.hr_trade_job_start(0, 'ore_b0', 20, 0, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: the job was refused: %', v - 'envelope'; end if;
      update public.trade_jobs set started_at = started_at - interval '10 minutes', ends_at = ends_at - interval '10 minutes' where user_id = v_u and settled_at is null;
      v := public.hr_trade_job_end(0, true, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: the stop was refused: %', v - 'envelope'; end if;
      select coalesce(max(worn_ms), 0) into v_worn from public.account_work_tools where user_id = v_u;
      if (v_worn > 0) is distinct from (v_lv >= v_from) then raise exception 'VERIFY: a job at Level % wore its tool %', v_lv, v_worn; end if;
    end loop;
    -- the Kitchen's next tier: none of its recipes on grounds never hunted, all of them once every ground is
    v := (select b.value->'next' from jsonb_array_elements(public.hr_work_view(v_u)->'benches') b where b.value->>'trade' = 'cooking');
    if (v->>'recipes')::int < 1 or (v->>'usable')::int <> 0 or v->>'band' is null then raise exception 'VERIFY: with no ground hunted the Kitchen says %', v; end if;
    insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) select v_u, 0, g.hunt_id, 1, 10 from public.hr_trade_ground_bands g
      on conflict (user_id, slot, hunt_id) do update set danger_held = 10;
    v := (select b.value->'next' from jsonb_array_elements(public.hr_work_view(v_u)->'benches') b where b.value->>'trade' = 'cooking');
    if (v->>'usable')::int is distinct from (v->>'recipes')::int or v->>'band' is not null then raise exception 'VERIFY: with every ground hunted the Kitchen says %', v; end if;
    raise exception using errcode = 'HR9B0', message = '1800 self-check complete - rolling back';
  exception when sqlstate 'HR9B0' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
end $chk$;
