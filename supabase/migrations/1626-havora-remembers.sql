-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1626-havora-remembers.sql — WHO BOUGHT THE LAST ROUNDS, AND THE DAY THE HALL WAS FINISHED (owner's Havora review, 2026-12-22: "Explore a Recent
-- Rounds section with player names and times", "Explore permanent contributor recognition and completion dates").
--
-- STATUS: supabase/migration-notes/1626-havora-remembers.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-205.
-- ORDER: after 1535-hearth-offerings.sql and 1014-works-goal-sized.sql, whose bodies it splices (pinned below).
--
-- THE GAP. The town names a round only while its fireworks burn, and the server keeps the day a town project finished without saying it.
-- THE RULE. Two reads gain one field each, spliced into the body that stands:
--   hr_town_sinks_view   `rounds`, the last 4 rounds that have started, newest first: { by, from_ms, until_ms }, against the answer's own `now_ms`
--   hr_town_works_view   `finished_ms`, when the project on show was finished; null while it is being built, or when no day was kept
-- `by` is the name the square's own sign gives that round (hr_character_name, read here, never sent by a client). It is null when the hero that paid hides, and when
-- the account shows itself hidden to friends (hr_social_quiet, 1586-friend-main-hero.sql): a list outlives the 45 seconds, so it takes the stricter of the two.
-- COST: nothing in a settle or the envelope. One short read of the town_shows_queue index when the Havora window reads its prices, about 80 bytes a row.
-- EDGE: none.
-- REVERSIBLE: re-apply 1535-hearth-offerings.sql, and 1014-works-goal-sized.sql's hr_town_works_view.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES: each body the image this file was written over, or this file's own (a second apply leaves it alone) ──
do $mig$
declare r record; v_src text; v_def text; v_new text;
begin
  for r in select * from (values
    ('public.hr_town_sinks_view(integer)', 'c1c1e01ffd02d65d88a61fabd1939a7a',
     $a$  return jsonb_build_object('ok', true, 'offerings', v_off,$a$,
     $b$  -- HAVORA-REMEMBERS (1626-havora-remembers.sql): the last four rounds that have started, newest first; a hero that hides is nobody
  return jsonb_build_object('ok', true, 'rounds', (select coalesce(jsonb_agg(jsonb_build_object(
             'by', case when coalesce(ps.presence_quiet, false) or public.hr_social_quiet(s.user_id) then null else left(public.hr_character_name(s.user_id, s.slot), 24) end,
             'from_ms', floor(extract(epoch from s.starts_at) * 1000)::bigint, 'until_ms', floor(extract(epoch from s.ends_at) * 1000)::bigint) order by s.ends_at desc, s.id desc), '[]'::jsonb)
      from (select t.id, t.user_id, t.slot, t.starts_at, t.ends_at from public.town_shows t
             where t.map_id = v_map and t.sink_id = 'round' and t.starts_at <= now() order by t.ends_at desc, t.id desc limit 4) s
      left join public.player_state ps on ps.user_id = s.user_id and ps.slot = s.slot),
    'offerings', v_off,$b$),
    ('public.hr_town_works_view(integer)', '2fb7da948beced35e51139673e80d8a9',
     $a$'finished', v_left = 0,$a$,
     $b$'finished', v_left = 0,
    -- HAVORA-REMEMBERS (1626-havora-remembers.sql): the day it was finished
    'finished_ms', case when v_left = 0 then floor(extract(epoch from v_finished) * 1000)::bigint end,$b$)) p(sig, pre, was, now_) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    continue when position('HAVORA-REMEMBERS (1626-havora-remembers.sql)' in v_src) > 0;
    if md5(v_src) is distinct from r.pre then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    v_new := replace(v_def, r.was, r.now_);
    if length(v_new) - length(v_def) <> length(r.now_) - length(r.was) then raise exception 'SPLICE: % does not hold its anchor once', r.sig; end if;
    execute v_new;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) nobody has bought: an empty list; (b) the last four that started, newest first, a powder and a round still to come left out; (c) a hero that hides is nobody;
-- (d) the project on show has its finish day only once it is done; (e) a client may still only read through its own two doors.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000016261'; v jsonb; v_map text; v_real text; i int;
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Round') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'havora-remembers probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'havora-remembers: hr_create_character refused: %', v; end if;
    -- a town of the probe's own, for the length of this block: the real town's rows are neither read nor touched
    v_real := (select m.map_id from public.hr_town_maps m where m.main);
    update public.hr_town_maps set main = false where map_id = v_real;
    insert into public.hr_town_maps select 'zz_round_probe', zone_id, w, h, players, heroes, view_w, view_h, margin, view_cap, true from public.hr_town_maps where map_id = v_real;
    v_map := 'zz_round_probe';
    if public.hr_town_sinks_view(0)->'rounds' is distinct from '[]'::jsonb then raise exception 'havora-remembers §2(a): a dry town reads %', public.hr_town_sinks_view(0); end if;
    for i in 0 .. 5 loop
      insert into public.town_shows (map_id, sink_id, show_id, user_id, slot, price, starts_at, ends_at)
        values (v_map, 'round', 'round', v_u, 0, 1, now() - make_interval(mins => i * 10), now() - make_interval(mins => i * 10) + interval '45 seconds');
    end loop;
    insert into public.town_shows (map_id, sink_id, show_id, user_id, slot, price, starts_at, ends_at)
      values (v_map, 'round', 'round', v_u, 0, 1, now() + interval '45 seconds', now() + interval '90 seconds'), (v_map, 'powder', 'borax', v_u, 0, 1, now(), now() + interval '30 seconds');
    v := public.hr_town_sinks_view(0);
    if (select string_agg((((v->>'now_ms')::bigint - (e->>'from_ms')::bigint) / 60000)::text, ',' order by n) from jsonb_array_elements(v->'rounds') with ordinality x(e, n)) is distinct from '0,10,20,30' then
      raise exception 'havora-remembers §2(b): the rounds read %', v->'rounds'; end if;
    if v->'rounds'->0->>'by' is distinct from public.hr_character_name(v_u, 0) or (select count(*) from jsonb_object_keys(v->'rounds'->0)) <> 3 then
      raise exception 'havora-remembers §2(b): a row reads %', v->'rounds'->0; end if;
    update public.player_state set presence_quiet = true where user_id = v_u;
    if exists (select 1 from jsonb_array_elements(public.hr_town_sinks_view(0)->'rounds') e where e->>'by' is not null) then raise exception 'havora-remembers §2(c): a hero that hides is named'; end if;
    -- whatever project is on show, read and never written: no day while it is being built, the kept day once it is done (tests/town-works.mjs TW-VIEW walks both)
    v := public.hr_town_works_view(0);
    if coalesce(v->>'ok', '') <> 'true' or not v ? 'finished_ms' or (v->>'finished_ms')::bigint is distinct from
       (select floor(extract(epoch from t.finished_at) * 1000)::bigint from public.town_works_totals t where t.project_id = v->>'project' and (v->>'finished')::boolean) then
      raise exception 'havora-remembers §2(d): the works read answers %', v; end if;
    raise exception using errcode = 'HR626', message = 'havora-remembers self-check complete - rolling back';
  exception when sqlstate 'HR626' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = v_u) or exists (select 1 from public.hr_town_maps where map_id = 'zz_round_probe') then raise exception 'havora-remembers: a probe account leaked'; end if;
  if has_function_privilege('anon', 'public.hr_town_sinks_view(integer)', 'execute') or has_function_privilege('anon', 'public.hr_town_works_view(integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_social_quiet(uuid)', 'execute') then raise exception 'havora-remembers §2(e): a grant moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'havora-remembers: the last four rounds, nobody that hides, and the day the hall was finished; all green';
end $chk$;
