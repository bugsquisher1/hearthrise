-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1342-leaderboard-signed-in.sql — THE ROLL OF HONOR IS READ SIGNED IN, AND A READ NEVER REBUILDS IT
--   (lane/prelaunch-server, backend-architect, 2026-12-18; EA Security list S-127).
--
-- STATUS: supabase/migration-notes/1342-leaderboard-signed-in.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Restates hr_leaderboard__ungated whole from 2027-02-12-leaderboard-heroes.sql
--   (pinned in §0); the public wrapper hr_leaderboard is not touched, only its grant. Applied as ONE transaction by the apply tool; never
--   begin/commit here. Ends with its §4 self-check.
--
-- THE PROBLEM. A player's request could run hr_leaderboard_refresh: a rebuild of every board, whose cost grows with the heroes, inside an
--   8 s request. And anon held EXECUTE on the boards, so a signed-out visitor could ask for that and leave one rate-counter row an address.
-- WHY IT IS SAFE (production, read 2026-12-18):
--   the job `hearthrise-leaderboards` (*/5, hr_leaderboard_refresh(true)) is active and its last six runs succeeded, each under a second;
--   it was already the only thing keeping the boards at most five minutes old, and §0 refuses to apply without it;
--   no signed-out caller: src/ reads the boards only from the Roll of Honor window of a signed-in account (src/session/honor-roll.js), and
--   24 h of gateway logs show one signed-out client, our own CI probes (user agent `node`).
-- SURFACE: shrinks. anon keeps beta_invite_check, hr_access_check and hr_chat_history_floor. The answer's shape does not change.
-- EDGE, CLIENT: none. GUARD: tests/prelaunch-server.mjs PS-BOARD.
-- REVERSIBLE: grant execute back to anon; restate 2027-02-12-leaderboard-heroes.sql section 5.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN, AND THE JOB THAT REBUILDS THE BOARDS ──
do $mig$
declare v_src text; v_n int;
begin
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_leaderboard__ungated(text,integer,integer)');
  if v_src is null or (md5(v_src) <> 'cf257530274e1de87aa370074a6871b0' and strpos(v_src, 'LB-CRON-ONLY (1342') = 0) then
    raise exception 'PIN: hr_leaderboard__ungated is not 2027-02-12-leaderboard-heroes.sql''s (cf257530) or this file''s. Re-cut this file.'; end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $q$select count(*) from cron.job where active and command ilike '%hr_leaderboard_refresh(true)%'$q$ into v_n;
    if v_n = 0 then raise exception 'PRECONDITION: no active job rebuilds the boards; a read must not stop doing it'; end if;
  end if;
end $mig$;

-- ── §1 THE READER (RESTATED WHOLE, LB-CRON-ONLY) ──
create or replace function public.hr_leaderboard__ungated(
  p_board text,
  p_limit int default 25,
  p_span  int default 1
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_limit int := least(greatest(coalesce(p_limit, 25), 1), 100);
  v_span  int := least(greatest(coalesce(p_span, 1), 0), 5);
  v_uid   uuid := auth.uid();
  v_at    timestamptz;
  v_total bigint;
  v_top   jsonb;
  v_mine  jsonb;
begin
  if p_board is null or not (p_board = any (public.hr_lb_boards())) then
    return jsonb_build_object('ok', false, 'error', 'unknown_board');
  end if;

  select refreshed_at into v_at from public.leaderboard_meta where id = 1;

  -- An unsourced board answers honestly and cheaply: ok, empty, flagged, no refresh.
  if p_board = any (public.hr_lb_unsourced()) then
    return jsonb_build_object(
      'ok', true, 'board', p_board, 'refreshed_at', v_at, 'total', 0,
      'top', '[]'::jsonb, 'mine', '[]'::jsonb,
      'available', false, 'unavailable', 'no_server_source');
  end if;

  -- LB-CRON-ONLY (1342-leaderboard-signed-in.sql): a read never rebuilds the boards; the scheduled job does, every five
  -- minutes. Boards never built yet (a restored or fresh server before the first run) are empty, not an error.
  if not (select c.relispopulated from pg_class c where c.oid = 'public.leaderboard_ranked'::regclass) then
    return jsonb_build_object(
      'ok', true, 'board', p_board, 'available', true, 'refreshed_at', v_at, 'total', 0,
      'top', '[]'::jsonb, 'mine', '[]'::jsonb);
  end if;

  select count(*) into v_total from public.leaderboard_ranked where board = p_board;

  select jsonb_agg(public.hr_lb_row(t.r, v_uid) order by (t.r).rank)
    into v_top
    from (select r from public.leaderboard_ranked r
           where r.board = p_board order by r.rank limit v_limit) t;

  -- Every one of the caller's ranked heroes, each with the rows p_span either side of it.
  if v_uid is not null then
    select jsonb_agg(public.hr_lb_row(m, v_uid) || jsonb_build_object('near',
             coalesce((select jsonb_agg(public.hr_lb_row(n, v_uid) order by n.rank)
                         from public.leaderboard_ranked n
                        where n.board = p_board
                          and n.rank between m.rank - v_span and m.rank + v_span), '[]'::jsonb))
           order by m.slot)
      into v_mine
      from public.leaderboard_ranked m
     where m.board = p_board and m.user_id = v_uid;
  end if;

  return jsonb_build_object(
    'ok', true, 'board', p_board, 'available', true, 'refreshed_at', v_at,
    'total', coalesce(v_total, 0),
    'top', coalesce(v_top, '[]'::jsonb),
    'mine', coalesce(v_mine, '[]'::jsonb));
end $$;
revoke all on function public.hr_leaderboard__ungated(text, int, int) from public, anon, authenticated, service_role;

-- ── §2 SIGNED IN ONLY ──
revoke execute on function public.hr_leaderboard(text, int, int) from public, anon;
delete from public.hr_client_rpc_baseline where proname = 'hr_leaderboard' and grantee = 'anon';

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
do $chk$
declare v jsonb; v_at timestamptz;
begin
  if has_function_privilege('anon', 'public.hr_leaderboard(text,integer,integer)', 'execute') then raise exception 'leaderboard-signed-in §4: anon still reads the boards'; end if;
  if not has_function_privilege('authenticated', 'public.hr_leaderboard(text,integer,integer)', 'execute') then
    raise exception 'leaderboard-signed-in §4: a signed-in player lost the boards'; end if;
  if strpos((select prosrc from pg_proc where oid = 'public.hr_leaderboard__ungated(text,integer,integer)'::regprocedure), 'hr_leaderboard_refresh') > 0 then
    raise exception 'leaderboard-signed-in §4: a read still rebuilds the boards'; end if;
  begin
    update public.leaderboard_meta set refreshed_at = now() - interval '1 hour' where id = 1;
    v := public.hr_leaderboard__ungated('total_level', 5, 1);
    select refreshed_at into v_at from public.leaderboard_meta where id = 1;
    if v->>'ok' is distinct from 'true' or jsonb_typeof(v->'top') <> 'array' then raise exception 'leaderboard-signed-in §4: the board answered %', v; end if;
    if v_at is distinct from now() - interval '1 hour' then raise exception 'leaderboard-signed-in §4: a read moved the boards'' clock'; end if;
    raise exception 'probe_done' using errcode = 'HR001';
  exception when sqlstate 'HR001' then null;
  end;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'leaderboard-signed-in: signed in only, and a read rebuilds nothing';
end $chk$;
