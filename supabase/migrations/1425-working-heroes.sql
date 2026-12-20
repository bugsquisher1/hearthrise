-- supabase/migrations/1425-working-heroes.sql: A HERO ON A TRADE JOB READS AS WORKING, NOT OFFLINE (lane/working-heroes, 2026-12-20)
--
-- STATUS: supabase/migration-notes/1425-working-heroes.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1358-job-walk.sql (trade_jobs, the job-walk) and 2027-05-05-players-online-by-activity.sql (the counts' body this patches).
--   One transaction by the apply tool; never begin/commit here.
--
-- WHAT (Tyler, 2026-12-20: "these characters are mining why are they showing offline?"): since the trade boards (1358/1359) a job is a
--   trade_jobs row and the hero's player_state stays 'idle'. Every "what is this hero doing" read still looked at active_kind alone, so a
--   hero mining with its player away was nobody: live at 18:25 UTC 15 heroes held an open job and the online count read Gathering 0,
--   Crafting 0; a friend's or clan mate's row read "Offline"; the GM's Who's playing left them out. The town already drew them at their
--   station (hr_town_bodies_at's 'trade' kind), which is why the screen and the lists disagreed.
--   §1 hr_players_online_counts: an idle hero with an open, unfinished trade job counts on Gathering (a gather trade, hr_trade_kinds.stage)
--      or Crafting (any other), and never also on In town (the arms stay disjoint).
--   §2 hr_social_doing: such a hero reads { kind: 'working', trade, slot } (a hunt still wins; else town). The friends and clan lines
--      show the trade, and a busy hero no longer reads "Offline" (src/shell/windows/friends.js doingWords, clan.js memberLine).
--   §3 hr_gm_online: such a hero is listed, as Gathering / Crafting <the good it makes>.
-- SECURITY: no new verb, argument, grant or table. Every read is a row the same function could already see (trade_jobs of the hero it
--   names). A quiet hero (presence_quiet) still reads offline with no doing: the clan and friends bodies blank `doing` before this runs.
-- COST: one indexed lookup a hero (trade_jobs_open_one, the unique open job a hero) on reads that already join player_state.
-- REVERSIBLE: re-run 2027-05-05-players-online-by-activity.sql §(counts), 2027-01-17-social-pass.sql (hr_social_doing) and
--   2027-03-13-gm-tools.sql (hr_gm_online).

-- ── §1 THE COUNT ─────────────────────────────────────────────────────────────
do $mig$
declare
  c_sig constant text := 'public.hr_players_online_counts(uuid[])';
  c_old_2 constant text := $o$             and not exists (select 1 from public.hunt_sessions h2 where h2.user_id = ps.user_id and h2.slot = ps.slot and h2.ended_at is null)
          union all$o$;
  c_new_2 constant text := $n$             and not exists (select 1 from public.hunt_sessions h2 where h2.user_id = ps.user_id and h2.slot = ps.slot and h2.ended_at is null)
          union all
          -- WORKING-HEROES (1425-working-heroes.sql): (2b) A TRADE JOB: idle, an open job not yet run out, no open session
          select case when k.stage = 'gather' then 'gathering' else 'crafting' end, ps.user_id
            from public.player_state ps
            join public.trade_jobs j on j.user_id = ps.user_id and j.slot = ps.slot and j.settled_at is null and j.ends_at > now()
            left join public.hr_trade_kinds k on k.kind = j.kind
           where ps.active_kind = 'idle' and (p_users is null or ps.user_id = any (p_users))
             and not exists (select 1 from public.hunt_sessions h4 where h4.user_id = ps.user_id and h4.slot = ps.slot and h4.ended_at is null)
          union all$n$;
  c_old_3 constant text := $o$             and not exists (select 1 from public.hunt_sessions h3 where h3.user_id = cp.user_id and h3.slot = cp.slot and h3.ended_at is null)$o$;
  c_new_3 constant text := $n$             and not exists (select 1 from public.hunt_sessions h3 where h3.user_id = cp.user_id and h3.slot = cp.slot and h3.ended_at is null)
             and not exists (select 1 from public.trade_jobs j3 where j3.user_id = cp.user_id and j3.slot = cp.slot and j3.settled_at is null and j3.ends_at > now())$n$;
  v_def text;
begin
  if to_regprocedure(c_sig) is null or to_regclass('public.trade_jobs') is null or to_regclass('public.hr_trade_kinds') is null then
    raise exception 'PRECONDITION: apply 2027-05-05-players-online-by-activity.sql and 1358-job-walk.sql first'; end if;
  v_def := replace(pg_get_functiondef(c_sig::regprocedure), chr(13), '');
  if strpos(v_def, 'WORKING-HEROES') > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_old_2, ''))) <> length(c_old_2) or (length(v_def) - length(replace(v_def, c_old_3, ''))) <> length(c_old_3) then
    raise exception 'PIN: hr_players_online_counts no longer holds the two lines this file moves; re-derive'; end if;
  execute replace(replace(v_def, c_old_2, c_new_2), c_old_3, c_new_3);
end $mig$;

-- ── §2 WHAT A FRIEND OR CLAN MATE IS DOING ───────────────────────────────────
create or replace function public.hr_social_doing(p_user uuid)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- SOCIAL-PASS: what the named character is doing: its running hunt, else its trade job, else in town.
  -- WORKING-HEROES (1425-working-heroes.sql): an open, unfinished trade job reads 'working' with its trade (the job-walk's town work).
  select coalesce((select jsonb_build_object('kind', 'hunting', 'hunt', h.hunt_id, 'slot', h.slot)
                     from public.hunt_sessions h
                    where h.user_id = p_user and h.slot = public.hr_social_slot(p_user) and h.ended_at is null
                    order by h.entered_at desc limit 1),
                  (select jsonb_build_object('kind', 'working', 'trade', j.trade, 'slot', j.slot)
                     from public.trade_jobs j
                    where j.user_id = p_user and j.slot = public.hr_social_slot(p_user) and j.settled_at is null and j.ends_at > now()
                    limit 1),
                  jsonb_build_object('kind', 'town'))
$fn$;

-- ── §3 THE GM'S WHO'S PLAYING ────────────────────────────────────────────────
do $mig$
declare
  c_sig constant text := 'public.hr_gm_online()';
  c_old_j constant text := $o$             'job', case when h.id is null and ps.active_kind <> 'idle' then ps.active_kind end,
             'job_id', case when h.id is null and ps.active_kind <> 'idle' then ps.active_id end,$o$;
  c_new_j constant text := $n$             -- WORKING-HEROES (1425-working-heroes.sql): an idle hero's open trade job, as its stage and the good it makes
             'job', case when h.id is null and ps.active_kind <> 'idle' then ps.active_kind
                         when h.id is null and tj.id is not null then case when tk.stage = 'gather' then 'gather' else 'artisan' end end,
             'job_id', case when h.id is null and ps.active_kind <> 'idle' then ps.active_id
                            when h.id is null and tj.id is not null then tj.face end,$n$;
  c_old_f constant text := $o$      left join public.character_presence cp on cp.user_id = ps.user_id and cp.slot = ps.slot
     where h.id is not null or ps.active_kind <> 'idle' or cp.seen_at > now() - c_online$o$;
  c_new_f constant text := $n$      left join public.character_presence cp on cp.user_id = ps.user_id and cp.slot = ps.slot
      left join public.trade_jobs tj on tj.user_id = ps.user_id and tj.slot = ps.slot and tj.settled_at is null and tj.ends_at > now()
      left join public.hr_trade_kinds tk on tk.kind = tj.kind
     where h.id is not null or ps.active_kind <> 'idle' or tj.id is not null or cp.seen_at > now() - c_online$n$;
  v_def text;
begin
  if to_regprocedure(c_sig) is null then raise exception 'PRECONDITION: apply 2027-03-13-gm-tools.sql first'; end if;
  v_def := replace(pg_get_functiondef(c_sig::regprocedure), chr(13), '');
  if strpos(v_def, 'WORKING-HEROES') > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_old_j, ''))) <> length(c_old_j) or (length(v_def) - length(replace(v_def, c_old_f, ''))) <> length(c_old_f) then
    raise exception 'PIN: hr_gm_online no longer holds the lines this file moves; re-derive'; end if;
  execute replace(replace(v_def, c_old_j, c_new_j), c_old_f, c_new_f);
end $mig$;

-- ── §4 SELF-CHECK: a made-up hero on a mining job, its player away, rolled back ──
do $chk$
declare
  v_u uuid := gen_random_uuid(); v_before jsonb; v_after jsonb; d jsonb; v_kind text;
begin
  select k.kind into v_kind from public.hr_trade_kinds k where k.trade = 'mining' and k.stage = 'gather' order by k.kind limit 1;
  if v_kind is null then raise exception 'working-heroes §4: no gather kind for mining in hr_trade_kinds'; end if;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    v_before := public.hr_players_online_counts(array[v_u]);
    if (v_before->>'n')::int <> 0 then raise exception 'working-heroes §4: an idle hero with no client counts %', v_before; end if;
    d := public.hr_social_doing(v_u);
    if d->>'kind' <> 'town' then raise exception 'working-heroes §4: an idle hero reads %', d; end if;
    insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
      values (v_u, 0, gen_random_uuid(), 'ore_b0', v_kind, 'mining', 'copper_ore', 0, 1, 1, 10, 0, '{}'::jsonb, '{"bag":{},"storage":{}}'::jsonb, 1, now(), now() + interval '1 hour');
    v_after := public.hr_players_online_counts(array[v_u]);
    if (v_after->>'n')::int <> 1 or (v_after->>'gathering')::int <> 1 or (v_after->>'town')::int <> 0 or (v_after->>'players')::int <> 1 then
      raise exception 'working-heroes §4: a hero mining with its player away counts %', v_after; end if;
    -- open in a client too: still one hero, on Gathering, never also In town
    insert into public.character_presence (user_id, slot, seen_at) values (v_u, 0, now()) on conflict (user_id, slot) do update set seen_at = now();
    v_after := public.hr_players_online_counts(array[v_u]);
    if (v_after->>'n')::int <> 1 or (v_after->>'gathering')::int <> 1 or (v_after->>'town')::int <> 0 then
      raise exception 'working-heroes §4: a hero mining with its client open counts %', v_after; end if;
    d := public.hr_social_doing(v_u);
    if d->>'kind' <> 'working' or d->>'trade' <> 'mining' then raise exception 'working-heroes §4: a hero mining reads %', d; end if;
    -- a job run out (not yet settled) is not work
    update public.trade_jobs set ends_at = now() - interval '1 second', started_at = now() - interval '1 hour' where user_id = v_u;
    if (public.hr_players_online_counts(array[v_u])->>'gathering')::int <> 0 or public.hr_social_doing(v_u)->>'kind' <> 'town' then
      raise exception 'working-heroes §4: a run-out job still reads as work'; end if;
    raise exception using errcode = 'HR9A9', message = '1425-working-heroes §4 complete - rolling back';
  exception when sqlstate 'HR9A9' then null;
  end;
  if exists (select 1 from public.player_state where user_id = v_u) then raise exception 'working-heroes §4: the probe leaked a row'; end if;
  if strpos(pg_get_functiondef('public.hr_gm_online()'::regprocedure), 'WORKING-HEROES') = 0 then raise exception 'working-heroes §4: hr_gm_online not patched'; end if;
  if has_function_privilege('authenticated', 'public.hr_players_online_counts(uuid[])', 'execute') then
    raise exception 'working-heroes §4: the counts are client-executable'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1425-working-heroes: all green';
end $chk$;
