-- 1685-town-read-order.sql (claude/project-thread-m4q94d, 2026-12-23): TWO TOWN CALLS NEVER WAIT FOR EACH OTHER IN A CIRCLE
--
-- STATUS: supabase/migration-notes/1685-town-read-order.sql.json. ORDER: this name's sequence. One transaction, no begin/commit; ends with its self-check.
--
-- WHY. hr_town_view (and hr_town_go, _here, hr_town_show, hr_hearth_burn) stamps its own hero's town_seen row, then may need the map's lock to
--   set it down. hr_town_moves_settle holds the map's lock and stamps OTHER heroes' rows. One of each waited on the other until PostgreSQL
--   stopped one of them after a second: about 1 read in 2,400 in the hunt cost lane's load test (2026-12-22). The reader sees an error.
-- THE CONTRACT.
--   hr_town_seen_mark(user, slot, at)   NEW, owner-only: town_seen for a hero the caller sets down under the map's lock (`at` null: it left).
--     It waits 0.2 s for the row at most, then leaves it: the row is held by that hero's own call, which is stamping it now, so it is newer.
--   hr_town_moves_settle: SPLICED (md5-pinned). Its three writes of town_seen go through it. Nothing else moves.
-- One rule in the one place that holds the map's lock over somebody else's row, so no caller has to keep an order.
-- MONEY SURFACE: none. COST: a savepoint for a hero that came back from a hunt or left for one, never on a plain read.
-- GUARDS: tests/town-shows-race.mjs R16 (PostgreSQL 17, the circle forced open), tests/town-stands.mjs, this self-check.

create or replace function public.hr_town_seen_mark(p_user uuid, p_slot int, p_at timestamptz)
returns void language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_was text := current_setting('lock_timeout');
begin
  perform set_config('lock_timeout', '200ms', true);
  if p_at is null then
    delete from public.town_seen where user_id = p_user and slot = p_slot;
  else
    insert into public.town_seen as ts (user_id, slot, seen_at) values (p_user, p_slot, p_at)
      on conflict (user_id, slot) do update set seen_at = greatest(ts.seen_at, excluded.seen_at);
  end if;
  perform set_config('lock_timeout', v_was, true);
exception when lock_not_available then
  null;   -- that hero's own call is stamping the row (the timeout set above went with this block)
end $fn$;
revoke all on function public.hr_town_seen_mark(uuid, int, timestamptz) from public, anon, authenticated, service_role;

-- ── THE SPLICE ──────────────────────────────────────────────────────────
do $mig$
declare v_r record; v_def text; v_ours boolean := false;
begin
  for v_r in select * from (values
    (1, 'public.hr_town_moves_settle(text,integer,uuid,integer)', '6683affe45a6f358c111670d95dc631d', false,
      $a$      delete from public.town_seen where user_id = r.user_id and slot = r.slot;$a$,
      $b$      perform public.hr_town_seen_mark(r.user_id, r.slot, null);   -- TOWN-READ-ORDER (1685-town-read-order.sql): never waits long on its row$b$),
    (2, 'public.hr_town_moves_settle(text,integer,uuid,integer)', null, false,
      $a$      insert into public.town_seen as ts (user_id, slot, seen_at) values (r.user_id, r.slot, r.errand_at)
        on conflict (user_id, slot) do update set seen_at = greatest(ts.seen_at, excluded.seen_at);$a$,
      $b$      perform public.hr_town_seen_mark(r.user_id, r.slot, r.errand_at);$b$),
    (3, 'public.hr_town_moves_settle(text,integer,uuid,integer)', null, true,
      $a$        insert into public.town_seen as ts (user_id, slot, seen_at) values (r.user_id, r.slot, r.ended_at)
          on conflict (user_id, slot) do update set seen_at = greatest(ts.seen_at, excluded.seen_at);$a$,
      $b$        perform public.hr_town_seen_mark(r.user_id, r.slot, r.ended_at);$b$)) as t(n, fn, pre, last, find, repl) order by n loop
    if v_r.pre is not null then
      v_def := pg_get_functiondef(v_r.fn::regprocedure);
      v_ours := position('1685-town-read-order.sql' in v_def) > 0;
      if not v_ours and (select md5(p.prosrc) from pg_proc p where p.oid = v_r.fn::regprocedure) is distinct from v_r.pre then
        raise exception '1685 PIN: % is neither the image this was written over (%) nor its own - another file moved it; re-derive', v_r.fn, v_r.pre; end if;
    end if;
    continue when v_ours;
    if length(v_def) - length(replace(v_def, replace(v_r.find, chr(13), ''), '')) <> length(replace(v_r.find, chr(13), '')) then
      raise exception '1685 SPLICE: % does not hold anchor % exactly once', v_r.fn, v_r.n; end if;
    v_def := replace(v_def, replace(v_r.find, chr(13), ''), replace(v_r.repl, chr(13), ''));
    if v_r.last then execute v_def; end if;
  end loop;
end $mig$;

-- ── SELF-CHECK ──────────────────────────────────────────────────────────
do $$
declare v_src text := (select prosrc from pg_proc where oid = 'public.hr_town_moves_settle(text,integer,uuid,integer)'::regprocedure);
  v_was text := current_setting('lock_timeout'); u uuid := '00001685-0000-4000-a000-000000001685'; v_at timestamptz;
begin
  if v_src ~ '(insert into|update|delete from) public\.town_seen' or (length(v_src) - length(replace(v_src, 'public.hr_town_seen_mark(', ''))) / length('public.hr_town_seen_mark(') <> 3 then
    raise exception '1685 CHECK: the settle under the map''s lock still writes town_seen itself'; end if;
  if has_function_privilege('anon', 'public.hr_town_seen_mark(uuid,int,timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.hr_town_seen_mark(uuid,int,timestamptz)', 'execute') then
    raise exception '1685 CHECK: a client may stamp a hero seen'; end if;
  begin
    perform public.hr_town_seen_mark(u, 0, now() - interval '5 seconds');
    perform public.hr_town_seen_mark(u, 0, now() - interval '9 seconds');
    select seen_at into v_at from public.town_seen where user_id = u and slot = 0;
    if v_at is distinct from now() - interval '5 seconds' then raise exception '1685 CHECK: an older stamp moved a hero back to %', v_at; end if;
    perform public.hr_town_seen_mark(u, 0, null);
    if exists (select 1 from public.town_seen where user_id = u) then raise exception '1685 CHECK: a hero that left is still seen'; end if;
    raise exception 'done' using errcode = 'HR685';
  exception when sqlstate 'HR685' then null; when foreign_key_violation then null; end;
  if current_setting('lock_timeout') is distinct from v_was then raise exception '1685 CHECK: the wait outlived its write (%)', current_setting('lock_timeout'); end if;
  raise notice '1685 town-read-order: a hero set down under the map''s lock never waits past 0.2 s on its own call';
end $$;
