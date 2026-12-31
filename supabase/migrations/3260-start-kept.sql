-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3260-start-kept.sql — A BOLD START THAT WAITS FOR A FRIEND TO BE TOLD GOES EVEN WITH THE LEADER'S PAGE CLOSED
--
-- STATUS: supabase/migration-notes/3260-start-kept.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md, by this file's name.
-- splices: public.hr_hunt_party_start(integer,text,uuid)
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. A Start on Bold tells each friend first and opens nothing (1912-party-told-before-bold.sql): the leader's page waits ten seconds and presses again. A leader who
--   pressed Start Hunt and closed the page, or whose page reloaded, sent no second press, and the night's hunt never began (the second party audit, 2026-12-27).
-- THE RULE.
--   The Start that answers `party_told` for a hunting ground is KEPT: one row a leading hero (hunt_start_kept), and its answer says so (`kept`: true). The page presses again as
--      before, and any Start of that hero takes the row away as it is judged. A row nobody took is finished by the server eight seconds after the wait was up, through
--      hr_hunt_party_start itself, as the leader's own account: every rule of a Start is asked again at that moment, and a friend still has its whole ten seconds.
--   DROPPED, nothing started: the leader's line to its friends is gone (another ground picked, the pick dropped: 1115-far-pick-taken-back.sql), the Risk is another one now, or two
--      minutes have passed since the press. A Start the server's own press finds refused (the hero hunts elsewhere, a friend is not ready) is not tried again; `rate_limited` and `intent_in_flight` are, ten seconds later.
--   NEVER A DOOR'S START. A boss call, a boss hall, the Tower, the world boss and the clan boss start a party through the same function and charge, or judge the party, after it. Each names
--      itself first (hr.boss_call, hr.boss_hall, hr.tower, hr.world_boss, hr.clan_boss); a Start under any of them is not kept, so no price or entry rule is ever passed by. The ground alone
--      cannot tell them apart: the world boss stands on the Mill Pond and the clan boss in the Great Drain, both grounds of the scale.
-- LOCKS: none new. The row is written and taken under the party's row, which every Start holds; the sweep reads it without a lock and lets the Start take it, so the order stays party, then row.
--   Two sweeps, or a sweep and a late page: one key a kept press, and the second finds the party already out.
-- COST: one probe by primary key a Start. The sweep reads a table that is empty but for the seconds after such a press.
-- WHAT A CLIENT CAN MOVE: nothing new. No verb, argument or grant; the row holds what the caller's own press was judged on, and a client never reads or writes it.
-- EDGE: none. CLIENT: either order. A page that reads no `kept` asks before it closes, as now.
-- REVERSIBLE: unschedule hr-start-kept, put the Start's body back (2130-party-start-rules.sql), drop the function and the table.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE ROW ──
create table if not exists public.hunt_start_kept (
  user_id uuid not null,
  slot integer not null,
  hunt_id text not null,
  risk text not null,
  pressed_at timestamptz not null default now(),
  due_at timestamptz not null,
  tries integer not null default 0,
  primary key (user_id, slot),
  foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);
alter table public.hunt_start_kept enable row level security;
revoke all on table public.hunt_start_kept from public, anon, authenticated, service_role;
comment on table public.hunt_start_kept is '3260-start-kept.sql: a party Start on Bold that waits for its friends to be told, finished by hr_start_kept_sweep when the leader''s page does not press again. Server only.';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hunt_start_kept', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s kept Start. Goes with the hero by its foreign key.') on conflict do nothing;

-- ── §2 THE START KEEPS IT, AND TAKES IT ──
do $mig$
declare v_def text; v_md5 text; r record;
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_hunt_party_start(integer,text,uuid)');
  if v_def is null then raise exception 'START-KEPT: hr_hunt_party_start is missing'; end if;
  if position('(3260-start-kept.sql)' in v_def) > 0 then return; end if;   -- in already: a second apply changes nothing
  if v_md5 is distinct from '0d623f8649049a6ed081b365b267117d' then raise exception 'START-KEPT: hr_hunt_party_start is not the body this file edits (md5 %); re-derive', v_md5; end if;
  for r in select * from (values
    ($o$  perform 1 from public.hunt_instances where id = v_pid for update;
$o$,
     $n$  perform 1 from public.hunt_instances where id = v_pid for update;
  -- START-KEPT (3260-start-kept.sql): this press is the one that counts now; a kept one is over.
  delete from public.hunt_start_kept k where k.user_id = v_uid and k.slot = p_slot;
$n$),
    ($o$    return jsonb_build_object('ok', false, 'error', 'party_told', 'wait_ms', v_wait, 'seats', v_untold);
$o$,
     $n$    -- START-KEPT (3260-start-kept.sql): the Start is kept, for a page that does not press again. Never a door's: it charges, or judges the party, after this.
    v_n := coalesce(nullif(current_setting('hr.start_kept', true), '')::int, 0);
    if v_n < 3 and exists (select 1 from public.hr_danger_grounds g where g.hunt_id = p_hunt)
       and concat(current_setting('hr.boss_call', true), current_setting('hr.boss_hall', true), current_setting('hr.tower', true), current_setting('hr.world_boss', true), current_setting('hr.clan_boss', true)) = '' then
      insert into public.hunt_start_kept (user_id, slot, hunt_id, risk, due_at, tries)
        values (v_uid, p_slot, p_hunt, v_bold, now() + make_interval(secs => (v_wait + 8000) / 1000.0), v_n)
        on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, risk = excluded.risk, pressed_at = now(), due_at = excluded.due_at, tries = excluded.tries;
      return jsonb_build_object('ok', false, 'error', 'party_told', 'wait_ms', v_wait, 'seats', v_untold, 'kept', true);
    end if;
    return jsonb_build_object('ok', false, 'error', 'party_told', 'wait_ms', v_wait, 'seats', v_untold);
$n$)) q(was, now) loop
    if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then raise exception 'START-KEPT: hr_hunt_party_start does not hold this once: %', left(r.was, 80); end if;
    v_def := replace(v_def, r.was, r.now);
  end loop;
  execute v_def;
end $mig$;

-- ── §3 THE SWEEP ──
create or replace function public.hr_start_kept_sweep(p_limit integer default 20)
returns integer language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
-- START-KEPT (3260-start-kept.sql): each kept Start whose wait is over and that no page took, as its leader's own press. Answers how many hunts it started.
declare v_k record; v_r jsonb; v_pid uuid; v_n int := 0; v_sub text; v_claims text; v_sl int;
begin
  for v_k in select * from public.hunt_start_kept k where k.due_at <= now() order by k.due_at, k.user_id, k.slot limit greatest(1, least(coalesce(p_limit, 20), 200)) loop
    begin
      v_pid := public.hr_hunt_party_of(v_k.user_id, v_k.slot);
      if v_k.pressed_at < now() - interval '2 minutes'
         or not exists (select 1 from public.party_notices n where n.kind = 'ground_warn' and n.actor_user = v_k.user_id and n.actor_slot = v_k.slot
                           and n.hunt_id = v_k.hunt_id and n.risk = v_k.risk and n.at > now() - interval '2 minutes'
                           and exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = n.user_id and m.slot = n.slot))
         or coalesce(public.hr_party_hunt_risk(v_pid), public.hr_hero_risk_for(v_k.user_id, v_k.slot, v_k.hunt_id)) is distinct from v_k.risk then
        delete from public.hunt_start_kept k where k.user_id = v_k.user_id and k.slot = v_k.slot and k.pressed_at = v_k.pressed_at;
        continue;
      end if;
      -- AS THE LEADER'S OWN ACCOUNT for this one call, then put back (1268-leave-then.sql's pattern). A call that raises rolls these settings back with it.
      v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
      perform set_config('request.jwt.claim.sub', v_k.user_id::text, true),
              set_config('request.jwt.claims', jsonb_build_object('sub', v_k.user_id, 'role', 'authenticated')::text, true),
              set_config('hr.start_kept', (v_k.tries + 1)::text, true);
      v_r := public.hr_hunt_party_start(v_k.slot, v_k.hunt_id, md5('start_kept:' || v_k.user_id || ':' || v_k.slot || ':' || v_k.pressed_at)::uuid);
      perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true), set_config('hr.start_kept', '', true);
      if v_r->>'error' in ('rate_limited', 'intent_in_flight') then
        update public.hunt_start_kept k set due_at = now() + interval '10 seconds' where k.user_id = v_k.user_id and k.slot = v_k.slot and k.pressed_at = v_k.pressed_at;
      elsif v_r->>'error' is distinct from 'party_told' then
        delete from public.hunt_start_kept k where k.user_id = v_k.user_id and k.slot = v_k.slot and k.pressed_at = v_k.pressed_at;
      end if;
      if coalesce(v_r->>'ok', 'false') = 'true' then
        v_n := v_n + 1;
        -- a page that is open again sees its heroes go (hr_frame_send sends only to one, and never fails its caller)
        for v_sl in select m.slot from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_k.user_id order by m.seat loop
          perform public.hr_frame_send(v_k.user_id, v_sl, null);
        end loop;
      end if;
    exception when others then
      -- one kept press never stops the others'; two minutes bound it
      raise warning 'hr_start_kept_sweep: % for %/%', sqlerrm, v_k.user_id, v_k.slot;
      update public.hunt_start_kept k set due_at = now() + interval '10 seconds' where k.user_id = v_k.user_id and k.slot = v_k.slot and k.pressed_at = v_k.pressed_at;
    end;
  end loop;
  return v_n;
end $fn$;
revoke all on function public.hr_start_kept_sweep(integer) from public, anon, authenticated, service_role;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice 'start-kept §3: pg_cron absent here; hr-start-kept is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-start-kept', '10 seconds', 'select public.hr_start_kept_sweep(20)');
end $mig$;

-- ── §4 SELF-CHECK ──
do $check$
declare v_role text; v_def text := pg_get_functiondef(to_regprocedure('public.hr_hunt_party_start(integer,text,uuid)'));
begin
  if not (select c.relrowsecurity from pg_class c where c.oid = 'public.hunt_start_kept'::regclass) then raise exception 'START-KEPT §4: the table has no row security'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    continue when to_regrole(v_role) is null;
    if has_table_privilege(v_role, 'public.hunt_start_kept', 'select, insert, update, delete') then raise exception 'START-KEPT §4: % reads or writes the table', v_role; end if;
    if has_function_privilege(v_role, 'public.hr_start_kept_sweep(integer)', 'execute') then raise exception 'START-KEPT §4: % can run the sweep', v_role; end if;
  end loop;
  if to_regrole('authenticated') is not null and not has_function_privilege('authenticated', 'public.hr_hunt_party_start(integer,text,uuid)', 'execute') then
    raise exception 'START-KEPT §4: a player can no longer start a party'; end if;
  if (length(v_def) - length(replace(v_def, 'public.hunt_start_kept', ''))) / length('public.hunt_start_kept') <> 2 then raise exception 'START-KEPT §4: the Start does not keep and take the press once each'; end if;
  -- every door that starts a party names itself in one of the five settings the Start reads
  select string_agg(p.proname, ', ') into v_role from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname not in ('hr_hunt_party_start', 'hr_start_kept_sweep')
    and p.prosrc ~ 'hr_hunt_party_start\(' and p.prosrc !~ $re$set_config\('hr\.(boss_call|boss_hall|tower|world_boss|clan_boss)', [a-z]$re$;
  if v_role is not null then raise exception 'START-KEPT §4: % starts a party and names no door, so its Start would be kept', v_role; end if;
end $check$;
