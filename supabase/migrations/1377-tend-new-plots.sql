-- supabase/migrations/1377-tend-new-plots.sql: TENDING THE FIELD PLANTS A NEW PLOT TOO (lane/playtest-loop, 2026-12-20)
--
-- STATUS: supabase/migration-notes/1377-tend-new-plots.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1079-one-town-work-cut.sql (the body this patches). One transaction by the apply tool; never begin/commit here.
--
-- WHAT: a blind player's new plot (the Farmstead's) stayed empty through three presses of "Tend the field": with no crop picked, a plot that never
-- grew anything had "nothing to remember". It now takes the crop most of the field grows (a tie: the crop on the lowest plot). Every gate, the
-- seed's place and its price are the plan's own §3, so the bill names the seed and its gold before the press. A field with nothing planted still
-- asks for a pick ('unplanted').
-- SECURITY: no new verb, argument, grant or table. The crop comes from the account's own rows. hr_farm_tend still refuses a press at any gold but the plan's.
-- REVERSIBLE: put the one loop line back.

do $mig$
declare
  c_sig constant text := 'public.hr_farm_tend_plan(uuid,integer,text,bigint)';
  c_old constant text := $o$    if p_crop is not null then
      v_sow_i := v_sow_i || k; v_sow_c := v_sow_c || p_crop;$o$;
  c_new constant text := $n$    -- TEND-NEW-PLOTS (1377-tend-new-plots.sql): with no crop picked, the crop most of the field grows (a tie: the lowest plot's)
    if coalesce(p_crop, v_most) is not null then
      v_sow_i := v_sow_i || k; v_sow_c := v_sow_c || coalesce(p_crop, v_most);$n$;
  c_decl constant text := $d$  v_price   bigint;
begin$d$;
  c_decl_new constant text := $d$  v_price   bigint;
  v_most    text := (select f.crop_id from public.account_farm_plots f where f.user_id = p_user group by f.crop_id order by count(*) desc, min(f.plot_idx) limit 1);
begin$d$;
  v_def text;
begin
  if to_regprocedure(c_sig) is null then raise exception 'PRECONDITION: apply 1079-one-town-work-cut.sql first'; end if;
  v_def := replace(pg_get_functiondef('public.hr_farm_tend_plan(uuid,integer,text,bigint)'::regprocedure), chr(13), '');
  if strpos(v_def, 'TEND-NEW-PLOTS') > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_old, ''))) <> length(c_old) or (length(v_def) - length(replace(v_def, c_decl, ''))) <> length(c_decl) then
    raise exception 'PIN: hr_farm_tend_plan no longer holds the two lines this file moves; re-derive'; end if;
  execute replace(replace(v_def, c_old, c_new), c_decl, c_decl_new);
end $mig$;

-- §4 SELF-CHECK: the plan read on a made-up field, rolled back
do $chk$
declare
  v_u uuid := gen_random_uuid(); b jsonb; v_cap int;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    v_cap := public.hr_farm_plot_cap(v_u);
    if v_cap < 2 then raise exception 'tend-new-plots §4: a new field holds % plots, want 2 or more', v_cap; end if;
    b := public.hr_farm_tend_plan(v_u, 0, null, 1000000);
    if jsonb_array_length(b -> 'plant') <> 0 or jsonb_array_length(b -> 'empty') <> v_cap or b -> 'empty' -> 0 ->> 'why' <> 'unplanted' then
      raise exception 'tend-new-plots §4: a bare field with no crop picked reads %', b; end if;
    insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by) values (v_u, 0, 'turnip', now(), array[now()], 0, 0);
    b := public.hr_farm_tend_plan(v_u, 0, null, 1000000);
    if (select count(*) from jsonb_array_elements(b -> 'plant') p where p ->> 'crop' = 'turnip' and (p ->> 'i')::int > 0) <> v_cap - 1
       or jsonb_array_length(b -> 'empty') <> 0 or (b ->> 'gold')::bigint <= 0 then
      raise exception 'tend-new-plots §4: the plots beside a Turnip read %', b; end if;
    b := public.hr_farm_tend_plan(v_u, 0, null, 0);
    if jsonb_array_length(b -> 'plant') <> 0 or b -> 'empty' -> 0 ->> 'why' <> 'cannot_afford' then
      raise exception 'tend-new-plots §4: an empty purse was billed %', b; end if;
    raise exception using errcode = 'HR9A9', message = '1377-tend-new-plots §4 complete - rolling back';
  exception when sqlstate 'HR9A9' then null;
  end;
  if exists (select 1 from public.player_state where user_id = v_u) then raise exception 'tend-new-plots §4: the probe leaked a row'; end if;
  if has_function_privilege('authenticated', 'public.hr_farm_tend_plan(uuid,integer,text,bigint)', 'execute') then
    raise exception 'tend-new-plots §4: the plan is client-executable'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1377-tend-new-plots: all green';
end $chk$;
