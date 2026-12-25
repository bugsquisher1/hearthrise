-- ════════════════════════════════════════════════════════════════════════
-- 2981-party-clock.sql: A PARTY'S FIGURES ARE COUNTED OVER THE PARTY'S OWN TIME
--
-- STAGED, NOT APPLIED. After 2960-climb-gold-live.sql (hr_hunt_analyzer_of's last edit; written again on its body). Applied as ONE transaction by the apply tool; never begin/commit here.
-- PLAYED 2026-12-25: a hero died on Bold and rejoined its party's running hunt. An hour later its Party XP/h read 5,184,768 where the hero who had stayed
--   read 1,111,949: the party's hunts were summed whole and divided by the time since THIS hero came back. A friend who joins a running hunt late the same.
-- WHAT, one splice of hr_hunt_analyzer_of, md5 pinned before and after:
--   the hunts counted   from the start of the longest hunt that overlaps this one, so what a fallen hero had earned before it came back is in the total too
--   `per_hour`          over the time from the first of those hunts to now (to this hunt's end once it has ended)
--   `hunt_ms`           new: that same time up to the last save, as the hero's own `hunt_ms` beside it
--   `room_kills`        new: the kills of the hero who was there for most of them. A kill counts for every hero present, so `kills` is a sum of heroes
--   `heroes`            heroes, not hunts: one who came back is one hero
--   `first_gold_h`      the party's Tower gold an hour (2960), over that same time; the hero's own stays over its own
--   A party that began and stays together reads as before, and an ended hunt still counts only hunts that had ended by then (2127).
-- EXPLOIT SURFACE (13-security-list.md S-397): a read. NEWLY READABLE, to a Premium hero of the party alone: hunts of the same party that ended before
--   this hero came, if they ended after the longest overlapping hunt began, summed with the rest and never named. No signature, grant, lock, price or refusal moves, no client value is read, and nothing is paid by these figures
--   (a best is the hero's own: hr_hunt_best_on_end). COST: the same one statement, on the index of the room.
-- EDGE: either order (no engine change). REVERSIBLE: the same splice the other way round.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICE: on the body it was written against, or on its own (a second apply) ──
do $splice$
declare
  c_fn constant regprocedure := 'public.hr_hunt_analyzer_of(uuid,integer,uuid)'::regprocedure;
  c_pre constant text := '920e3ecdf217fe4e207d66affcc2e4c9'; c_post constant text := '6f3648c62dd333d6382643a8eba06570';
  v text := replace(pg_get_functiondef(c_fn), chr(13), ''); v_md5 text; e record;
begin
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = c_fn;
  if v_md5 = c_post then return; end if;
  if v_md5 is distinct from c_pre then raise exception 'party-clock §1: hr_hunt_analyzer_of is not the body this was written against (2960), md5 %: re-derive the splice', v_md5; end if;
  for e in select * from (values
    (E'  v_party uuid[];\n',
     E'  v_party uuid[]; v_heroes int; v_from timestamptz; v_hunt_from timestamptz; v_party_h numeric;\n'),
    (E'  -- THE PARTY: every session of this instance whose hunt overlaps this one.\n  select array_agg(h.id order by h.id) into v_party from public.hunt_sessions h\n',
     E'  -- THE PARTY: every session of this instance since the longest hunt that overlaps this one began, and the time they span (2981-party-clock.sql).\n'
     '  select array_agg(h.id order by h.id), count(distinct (h.user_id, h.slot)), min(h.entered_at), min(h.hunt_from)\n'
     '    into v_party, v_heroes, v_from, v_hunt_from from public.hunt_sessions h\n'),
    (E'     and coalesce(h.ended_at, now()) >= v_s.entered_at;\n',
     E'     and coalesce(h.ended_at, now()) >= (select coalesce(min(o.entered_at), v_s.entered_at) from public.hunt_sessions o\n'
     '                                          where o.instance_id = v_s.instance_id and o.entered_at <= coalesce(v_s.ended_at, now())\n'
     '                                            and (v_s.ended_at is null or o.ended_at <= v_s.ended_at) and coalesce(o.ended_at, now()) >= v_s.entered_at);\n'
     '  v_party_h := v_wall_h + greatest(coalesce(extract(epoch from (v_s.entered_at - v_from)) / 3600.0, 0), 0);\n'),
    (E'''first_gold_h'', case when v_wall_h * 60 >= 10 then round(q.party / v_wall_h) end)',
     E'''first_gold_h'', case when v_party_h * 60 >= 10 then round(q.party / v_party_h) end)'),
    (E'    ''party'', public.hr_hunt_stats_of(coalesce(v_party, array[v_s.id]), v_wall_h, null, null)\n'
     '             || jsonb_build_object(''heroes'', coalesce(array_length(v_party, 1), 1)) || v_climbs,\n',
     E'    ''party'', public.hr_hunt_stats_of(coalesce(v_party, array[v_s.id]), v_party_h, null, null)\n'
     '             || jsonb_build_object(''heroes'', greatest(v_heroes, 1),\n'
     '                  ''hunt_ms'', floor((v_hunt_h + greatest(extract(epoch from (v_s.hunt_from - v_hunt_from)) / 3600.0, 0)) * 3600000)::bigint,\n'
     '                  -- a kill counts for every hero there: the most any one hero counted is the party''s\n'
     '                  ''room_kills'', (select coalesce(max(k.n), 0) from (select sum(t.kills) as n from public.hunt_sessions h join public.hunt_session_tally t on t.session_id = h.id\n'
     '                                    where h.id = any (v_party) group by h.user_id, h.slot) k)) || v_climbs,\n')
  ) q(was, now) loop
    if length(v) - length(replace(v, e.was, '')) <> length(e.was) then raise exception 'party-clock §1: this line is not there exactly once: %', left(e.was, 90); end if;
    v := replace(v, e.was, e.now);
  end loop;
  execute v;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = c_fn;
  if v_md5 is distinct from c_post then raise exception 'party-clock §1: came out as %, not the body reviewed', v_md5; end if;
end $splice$;

-- ── §4 SELF-CHECK, executed and rolled back ──
-- Two heroes hunt one room for four hours. Hero 2's first hunt ended after two, and it came back an hour ago.
-- (a) both read the same party: every hunt's coins, over four hours, two heroes; (b) hero 2's own figures are its own hour's; (c) with nobody gone and back
-- the party reads its own time as before; (d) hero 2's first hunt, ended, counts itself over its own two hours; (e) no client role executes it;
-- (f) on a Tower climb the party's floor gold an hour is over the party's four hours, the hero's own over its hour;
-- (g) no hunt over before the party's longest began and no other room's is counted; (h) an ended hunt reaches back only through hunts that had ended.
do $chk$
declare
  c_u constant uuid[] := array['000000c0-0000-4000-a000-000000298101', '000000c0-0000-4000-a000-000000298102', '000000c0-0000-4000-a000-000000298103']::uuid[];
  v_t constant timestamptz := date_trunc('second', now()); v_s uuid[] := '{}'; v jsonb; v_two jsonb; v_id uuid; v_room uuid; v_hunt text; i int;
begin
  if has_function_privilege('anon', 'public.hr_hunt_analyzer_of(uuid,integer,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_analyzer_of(uuid,integer,uuid)', 'execute') then raise exception 'party-clock §4(e): a client role executes it'; end if;
  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    -- hero 1, hero 2's first hunt, hero 2 back again
    foreach i in array array[1, 2, 2] loop
      if not exists (select 1 from public.player_state p where p.user_id = c_u[i]) then
        insert into auth.users (id) values (c_u[i]) on conflict (id) do nothing;
        insert into public.hr_access_allowlist (user_id, note) values (c_u[i], 'party-clock probe') on conflict (user_id) do nothing;
        perform set_config('request.jwt.claim.sub', c_u[i]::text, true);
        v := public.hr_create_character(0);
        if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-clock: hr_create_character refused: %', v - 'envelope'; end if;
      end if;
      perform set_config('request.jwt.claim.sub', c_u[i]::text, true);
      delete from public.hr_rate_counters where user_id = c_u[i];
      v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-clock: enter refused: %', v - 'envelope'; end if;
      select id, instance_id into v_id, v_room from public.hunt_sessions where user_id = c_u[i] and slot = 0 and ended_at is null;
      v_s := v_s || v_id;
      update public.hunt_sessions set instance_id = (select h.instance_id from public.hunt_sessions h where h.id = v_s[1]), seat = i - 1,
             entered_at = v_t - interval '4 hours', hunt_from = v_t - interval '4 hours', settled_to = v_t, next_swing_at = v_t where id = v_id;
      update public.hunt_session_tally set kills = (array[400, 200, 100])[cardinality(v_s)], coins = (array[4000, 2000, 1000])[cardinality(v_s)] where session_id = v_id;
      if cardinality(v_s) = 2 then   -- (c), then it falls after two hours
        v := public.hr_hunt_analyzer_of(c_u[1], 0, v_s[1]);
        if (v->'party'->>'coins')::int is distinct from 6000 or (v->'party'->'per_hour'->>'gold')::int is distinct from 1500 or (v->'party'->>'hunt_ms')::bigint is distinct from (v->>'hunt_ms')::bigint
           or (v->'party'->>'room_kills')::int is distinct from 400 or (v->'party'->>'heroes')::int is distinct from 2 then raise exception 'party-clock §4(c): a party that stayed reads %', v->'party'; end if;
        perform public.hr_hunt_close(v_id, 'left', v_t, true);
        update public.hunt_sessions set ended_at = v_t - interval '2 hours', settled_to = v_t - interval '2 hours' where id = v_id;
      end if;
    end loop;
    update public.hunt_sessions set entered_at = v_t - interval '1 hour', hunt_from = v_t - interval '1 hour' where id = v_s[3];
    -- (a)
    v := public.hr_hunt_analyzer_of(c_u[1], 0, v_s[1]); v_two := public.hr_hunt_analyzer_of(c_u[2], 0, v_s[3]);
    if v_two->'party' is distinct from v->'party' then raise exception 'party-clock §4(a): the hero who came back reads % and the one who stayed %', v_two->'party', v->'party'; end if;
    if (v->'party'->>'coins')::int is distinct from 7000 or (v->'party'->'per_hour'->>'gold')::int is distinct from 1750 or (v->'party'->>'hunt_ms')::bigint is distinct from 14400000
       or (v->'party'->>'room_kills')::int is distinct from 400 or (v->'party'->>'heroes')::int is distinct from 2 then raise exception 'party-clock §4(a): the party reads %', v->'party'; end if;
    -- (b)
    if (v_two->'hero'->>'coins')::int is distinct from 1000 or (v_two->'hero'->'per_hour'->>'gold')::int is distinct from 1000 or (v_two->>'hunt_ms')::bigint is distinct from 3600000 then
      raise exception 'party-clock §4(b): its own hour reads % over %', v_two->'hero', v_two->'hunt_ms'; end if;
    -- (f)
    insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, session_id) values (c_u[1], 0, 'hunt', 'tower_first', 8000, 8000, v_s[1]), (c_u[2], 0, 'hunt', 'tower_first', 500, 500, v_s[3]);
    insert into public.tower_runs (session_id, user_id, slot, instance_id, hunt_id, start_floor, started_at)
      select h.id, h.user_id, h.slot, h.instance_id, r.hunt_id, 1, h.entered_at from public.hunt_sessions h, public.hr_tower_rules r where h.id in (v_s[1], v_s[3]) and r.id on conflict (session_id) do nothing;
    v := public.hr_hunt_analyzer_of(c_u[2], 0, v_s[3]);
    if (v->'party'->>'first_gold')::int is distinct from 8500 or (v->'party'->>'first_gold_h')::int is distinct from 2125 or (v->'hero'->>'first_gold_h')::int is distinct from 500 then
      raise exception 'party-clock §4(f): the climb''s gold reads % and its party''s %', v->'hero', v->'party'; end if;
    -- (d)
    v := public.hr_hunt_analyzer_of(c_u[2], 0, v_s[2])->'party';
    if (v->>'coins')::int is distinct from 2000 or (v->'per_hour'->>'gold')::int is distinct from 1000 or (v->>'hunt_ms')::bigint is distinct from 7200000 then raise exception 'party-clock §4(d): the ended hunt reads %', v; end if;
    -- (g) nothing older and no other room: hero 2's first hunt over before hero 1's began, and hero 3 alone elsewhere for ten hours: neither is in the party
    insert into auth.users (id) values (c_u[3]) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u[3], 'party-clock probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u[3]::text, true);
    v := public.hr_create_character(0);
    v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-clock: enter refused: %', v - 'envelope'; end if;
    update public.hunt_sessions set entered_at = v_t - interval '10 hours', hunt_from = v_t - interval '10 hours', settled_to = v_t where user_id = c_u[3];
    update public.hunt_session_tally t set coins = 300 from public.hunt_sessions h where h.id = t.session_id and h.user_id = c_u[3];
    update public.hunt_sessions set entered_at = v_t - interval '9 hours', hunt_from = v_t - interval '9 hours', settled_to = v_t - interval '5 hours', ended_at = v_t - interval '5 hours' where id = v_s[2];
    v := public.hr_hunt_analyzer_of(c_u[2], 0, v_s[3])->'party';
    if (v->>'coins')::int is distinct from 5000 or (v->>'hunt_ms')::bigint is distinct from 14400000 or (v->>'heroes')::int is distinct from 2 then
      raise exception 'party-clock §4(g): a hunt over before this party''s longest began, or another room''s, is counted: %', v; end if;
    -- (h) an ended hunt reaches back only through hunts that had ended: hero 2 home half an hour ago, hero 1 still hunting, reads its own half hour
    update public.hunt_sessions set entered_at = v_t - interval '4 hours', hunt_from = v_t - interval '4 hours', settled_to = v_t - interval '2 hours', ended_at = v_t - interval '2 hours' where id = v_s[2];
    perform public.hr_hunt_close(v_s[3], 'left', v_t, true);
    update public.hunt_sessions set ended_at = v_t - interval '30 minutes', settled_to = v_t - interval '30 minutes' where id = v_s[3];
    v := public.hr_hunt_analyzer_of(c_u[2], 0, v_s[3])->'party';
    if (v->>'coins')::int is distinct from 1000 or (v->>'hunt_ms')::bigint is distinct from 1800000 then raise exception 'party-clock §4(h): an ended hunt reaches back through one still running: %', v; end if;
    raise exception using errcode = 'HR299', message = 'rollback';
  exception when sqlstate 'HR299' then null;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
