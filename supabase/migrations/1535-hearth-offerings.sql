-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1535-hearth-offerings.sql — WHO FED THE GREAT HEARTH, AND WHAT BURNS NEXT (owner, 2026-12-22: "All of that sounds good", to recent and queued offerings).
--
-- STATUS: supabase/migration-notes/1535-hearth-offerings.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-179.
-- ORDER: after the file that wrote hr_town_sinks_view last (pinned below).
--
-- THE GAP. The town said the flame burning now. The Great Hearth's design lists the last offerings and the ones that wait their turn.
-- THE RULE. hr_town_sinks_view, the read the Great Hearth's window makes while it is open, gains `offerings`:
--   recent   the last 4 flames that have started, newest first
--   queued   the next 10 that wait, soonest first
-- each { kind: named | bought, flame, item, by, from_ms, until_ms }, against the answer's own `now_ms`. `flame` and `item` are ids: the names are the client's.
-- `by` is null for a hero that hides itself, the square's own rule. The square already names each of these heroes while its flame burns.
-- COST: nothing in a settle or the envelope. Four short index reads when the window reads its prices, about 130 bytes a row, 14 rows at most.
-- EDGE: none.
-- REVERSIBLE: restate the image §0 names.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_town_sinks_view(integer)', 'aa5bd2c42b43d134ea504334557793ff')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('HEARTH-OFFERINGS (1535-hearth-offerings.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE READ, restated whole ──
create or replace function public.hr_town_sinks_view(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
declare v_uid uuid := auth.uid(); v_map text; v_mine jsonb; v_off jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'town_sinks', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v_map := (select m.map_id from public.hr_town_maps m where m.main);
  if v_map is null then return jsonb_build_object('ok', false, 'error', 'catalogue_missing'); end if;
  -- THIS ACCOUNT'S POWDER still to burn, and the named flame it burns behind ("Your powder burns after the Rat King's Knot.")
  select jsonb_build_object('show', s.show_id, 'from_ms', floor(extract(epoch from s.starts_at) * 1000)::bigint, 'until_ms', floor(extract(epoch from s.ends_at) * 1000)::bigint,
           'behind', (select f.item_id from public.hearth_flames f where f.map_id = s.map_id and f.ends_at > now() and f.starts_at < s.ends_at order by f.ends_at desc limit 1))
    into v_mine
    from public.town_shows s
   where s.user_id = v_uid and s.sink_id = 'powder' and s.ends_at > now()
   order by s.ends_at desc
   limit 1;
  -- HEARTH-OFFERINGS (1535-hearth-offerings.sql): `recent`, the last four flames that have started, newest first, and `queued`, the next ten that wait, soonest first.
  -- Fuels thrown in (`named`) and powders bought (`bought`) in the one order they burn in. Ids, never names; a hero that hides is nobody.
  with f as (
    (select 'named' as kind, h.flame, h.item_id as item, h.user_id, h.slot, h.starts_at, h.ends_at, false as waits, h.id
       from public.hearth_flames h where h.map_id = v_map and h.starts_at <= now() order by h.ends_at desc limit 4)
    union all
    (select 'bought', s.show_id, null, s.user_id, s.slot, s.starts_at, s.ends_at, false, s.id
       from public.town_shows s where s.map_id = v_map and s.sink_id = 'powder' and s.starts_at <= now() order by s.ends_at desc limit 4)
    union all
    (select 'named', h.flame, h.item_id, h.user_id, h.slot, h.starts_at, h.ends_at, true, h.id
       from public.hearth_flames h where h.map_id = v_map and h.ends_at > now() and h.starts_at > now() order by h.ends_at limit 10)
    union all
    (select 'bought', s.show_id, null, s.user_id, s.slot, s.starts_at, s.ends_at, true, s.id
       from public.town_shows s where s.map_id = v_map and s.sink_id = 'powder' and s.ends_at > now() and s.starts_at > now() order by s.ends_at limit 10)
  ), o as (
    select f.*, row_number() over (partition by f.waits order by case when f.waits then f.starts_at end, f.starts_at desc, f.kind, f.id desc) as n from f
  ), t as (
    select o.waits, o.n, jsonb_build_object('kind', o.kind, 'flame', o.flame, 'item', o.item,
             'by', case when coalesce(ps.presence_quiet, false) then null else left(public.hr_character_name(o.user_id, o.slot), 24) end,
             'from_ms', floor(extract(epoch from o.starts_at) * 1000)::bigint, 'until_ms', floor(extract(epoch from o.ends_at) * 1000)::bigint) as j
      from o left join public.player_state ps on ps.user_id = o.user_id and ps.slot = o.slot
     where o.n <= case when o.waits then 10 else 4 end
  )
  select jsonb_build_object('recent', coalesce(jsonb_agg(t.j order by t.n) filter (where not t.waits), '[]'::jsonb),
                            'queued', coalesce(jsonb_agg(t.j order by t.n) filter (where t.waits), '[]'::jsonb)) into v_off from t;
  return jsonb_build_object('ok', true, 'offerings', v_off, 'now_ms', floor(extract(epoch from now()) * 1000)::bigint,
    'hunting', exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null),
    'level', public.hr_level_of(v_uid, p_slot),
    'powder', public.hr_town_sink_quote(v_uid, v_map, 'powder') || jsonb_build_object('mine', v_mine),
    'round', public.hr_town_sink_quote(v_uid, v_map, 'round'),
    'crier', public.hr_town_crier_quote(v_uid));
end $fn$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) nothing thrown, two empty lists; (b) both kinds in the one order they burn in, 4 and 10 at most; (c) a hero that hides is nobody.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000015351'; v jsonb; v_map text; v_real text; i int;
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Hearth') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'hearth-offerings probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hearth-offerings: hr_create_character refused: %', v; end if;
    -- a town of the probe's own, for the length of this block: the real Hearth's rows are neither read nor touched
    v_real := (select m.map_id from public.hr_town_maps m where m.main);
    update public.hr_town_maps set main = false where map_id = v_real;
    insert into public.hr_town_maps select 'zz_hearth_probe', zone_id, w, h, players, heroes, view_w, view_h, margin, view_cap, true from public.hr_town_maps where map_id = v_real;
    v_map := 'zz_hearth_probe';
    if public.hr_town_sinks_view(0)->'offerings' is distinct from '{"recent": [], "queued": []}'::jsonb then
      raise exception 'hearth-offerings §2(a): a cold Hearth reads %', public.hr_town_sinks_view(0); end if;
    for i in -6 .. 12 loop
      if i % 2 = 0 then
        insert into public.hearth_flames (map_id, item_id, flame, user_id, slot, starts_at, ends_at)
          values (v_map, 'probe_fuel', 'f' || (i + 10), v_u, 0, now() + make_interval(secs => i * 30), now() + make_interval(secs => i * 30 + 30));
      else
        insert into public.town_shows (map_id, sink_id, show_id, user_id, slot, price, starts_at, ends_at)
          values (v_map, 'powder', 'f' || (i + 10), v_u, 0, 1, now() + make_interval(secs => i * 30), now() + make_interval(secs => i * 30 + 30));
      end if;
    end loop;
    insert into public.town_shows (map_id, sink_id, show_id, user_id, slot, price, starts_at, ends_at) values (v_map, 'round', 'round', v_u, 0, 1, now(), now() + interval '45 seconds');
    v := public.hr_town_sinks_view(0)->'offerings';
    if (select string_agg(e->>'flame', ',' order by n) from jsonb_array_elements(v->'recent') with ordinality x(e, n)) is distinct from 'f10,f9,f8,f7'
       or (select string_agg(e->>'flame', ',' order by n) from jsonb_array_elements(v->'queued') with ordinality x(e, n)) is distinct from 'f11,f12,f13,f14,f15,f16,f17,f18,f19,f20' then
      raise exception 'hearth-offerings §2(b): the lists read %', v; end if;
    if v->'recent'->0->>'kind' <> 'named' or v->'recent'->0->>'item' <> 'probe_fuel' or v->'recent'->1->>'kind' <> 'bought' or v->'recent'->0->>'by' is distinct from public.hr_character_name(v_u, 0) then
      raise exception 'hearth-offerings §2(b): a row reads %', v->'recent'; end if;
    update public.player_state set presence_quiet = true where user_id = v_u;
    if exists (select 1 from jsonb_each(public.hr_town_sinks_view(0)->'offerings') l, jsonb_array_elements(l.value) e where e->>'by' is not null) then
      raise exception 'hearth-offerings §2(c): a hero that hides is named'; end if;
    raise exception using errcode = 'HR535', message = 'hearth-offerings self-check complete - rolling back';
  exception when sqlstate 'HR535' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u)) or exists (select 1 from public.hr_town_maps where map_id = 'zz_hearth_probe') then raise exception 'hearth-offerings: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'hearth-offerings: the last four and the next ten, in the order they burn, and nobody that hides; all green';
end $chk$;
