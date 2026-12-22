-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1586-friend-main-hero.sql — A FRIEND IS ALWAYS NAMED BY THE ACCOUNT'S FIRST HERO.
--
-- STATUS: supabase/migration-notes/1586-friend-main-hero.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-188.
-- ORDER: after 1425-working-heroes.sql (hr_social_doing's body) and 2027-01-17-social-pass.sql (hr_social_slot's).
--
-- THE GAP (play report 2026-12-22, two friends): hr_social_slot answered the hero the friend had on screen, so a friend's row changed its name each time
-- the friend looked at another hero. "Robin Vale" read "Kett", Invite to Party went to Kett (idle in town) while Robin Vale already sat in the party, and the
-- same name moved on the clan list, the requests and a message's sender.
-- THE RULE. One account, one name: its first hero (the lowest slot it has). Every caller keeps its signature and its shape: hr_social_name, hr_social_person,
-- hr_social_target, hr_social_doing, hr_social_state and the clan roster.
--   §1 hr_social_slot: the lowest slot, never the hero on screen. social_presence.slot is still written; nothing names by it.
--   §2 hr_social_doing: the first hero's hunt or job; where it has neither, another hero's, with that hero's `name`. A hero that hides is never the one named.
--   §2b HIDING: an account reads as hidden where its first hero hides or the hero on screen does (hr_social_quiet, read by the friends list and the clan
--      roster). The Friends window's switch hides every hero; the older per-hero verb can still hide one, and playing that one stays hidden.
--   §3 HIDING HOLDS FOR A NEW HERO: an account whose heroes all hide (the Friends window's Hide my heroes) recruits a hero that hides.
-- SECURITY: no verb, argument, grant or table. A friend or clan mate may now read a second hero's name and hunt, only while the first hero is idle, only one
--   that does not hide, and never when the first hero hides (both callers blank `doing` on it).
-- COST: the slot read is one index lookup instead of three; the doing read scans one account's open sessions and jobs (at most six heroes).
-- EDGE: none.
-- REVERSIBLE: re-run 2027-01-17-social-pass.sql (hr_social_slot) and 1425-working-heroes.sql §2 (hr_social_doing); drop trigger hr_presence_quiet_inherit;
--   put 1534-friend-last-online.sql's hiding line back in hr_social_state and 1572-clan-basics.sql's in hr_clan_roster.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_social_slot(uuid)', 'c96eee8e32a1dc000448ac8b48e8d1d1'),
    ('public.hr_social_doing(uuid)', '58717fee03d5ba0116e032d86cc72153')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('MAIN-HERO (1586-friend-main-hero.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE HERO AN ACCOUNT IS NAMED BY ──
create or replace function public.hr_social_slot(p_user uuid)
returns integer language sql stable set search_path = public, pg_catalog as $fn$
  -- MAIN-HERO (1586-friend-main-hero.sql): the account's first hero, whichever one is on screen, so a friend keeps one name.
  select min(ps.slot)::int from public.player_state ps where ps.user_id = p_user
$fn$;

-- ── §2 WHAT THE ACCOUNT IS DOING ──
create or replace function public.hr_social_doing(p_user uuid)
returns jsonb language sql stable set search_path = public, pg_catalog as $fn$
  -- MAIN-HERO (1586-friend-main-hero.sql): the first hero's running hunt, else its trade job; where it has neither, another hero's that does not hide,
  -- a hunt before a job, with that hero's `name`; else in town.
  -- WORKING-HEROES (1425-working-heroes.sql): an open, unfinished trade job reads 'working' with its trade (the job-walk's town work).
  with me as (select public.hr_social_slot(p_user) as slot),
  busy as (
    select h.slot::int as slot, 0 as rank, jsonb_build_object('kind', 'hunting', 'hunt', h.hunt_id, 'slot', h.slot) as doing
      from public.hunt_sessions h where h.user_id = p_user and h.ended_at is null
    union all
    select j.slot::int, 1, jsonb_build_object('kind', 'working', 'trade', j.trade, 'slot', j.slot)
      from public.trade_jobs j where j.user_id = p_user and j.settled_at is null and j.ends_at > now())
  select coalesce((select b.doing || case when b.slot = me.slot then '{}'::jsonb
                                          else jsonb_build_object('name', left(public.hr_character_name(p_user, b.slot), 24)) end
                     from busy b cross join me
                    where b.slot = me.slot
                       or exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = b.slot and not coalesce(ps.presence_quiet, false))
                    order by (b.slot = me.slot) desc, b.rank, b.slot limit 1),
                  jsonb_build_object('kind', 'town'))
$fn$;

-- ── §2b WHO HIDES (hr_social_state and hr_clan_roster spliced; a line that moved refuses) ──
create or replace function public.hr_social_quiet(p_user uuid)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  -- MAIN-HERO (1586-friend-main-hero.sql): the hero the row names hides, or the one on screen does.
  select coalesce(bool_or(coalesce(ps.presence_quiet, false)), false) from public.player_state ps
   where ps.user_id = p_user
     and (ps.slot = public.hr_social_slot(p_user) or ps.slot = (select sp.slot from public.social_presence sp where sp.user_id = p_user))
$fn$;
revoke all on function public.hr_social_quiet(uuid) from public, anon, authenticated, service_role;
do $mig$
declare v_def text; r record; v_old text;
begin
  for r in select * from (values ('public.hr_social_state(integer)', 'f.other'), ('public.hr_clan_roster()', 'm.user_id')) q(sig, who) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    continue when strpos(v_def, 'hr_social_quiet(') > 0;
    v_old := 'coalesce((select ps.presence_quiet from public.player_state ps' || chr(10) || repeat(' ', 46) || 'where ps.user_id = ' || r.who
          || ' and ps.slot = public.hr_social_slot(' || r.who || ')), false)';
    if (length(v_def) - length(replace(v_def, v_old, ''))) <> length(v_old) then
      raise exception 'PIN: % no longer holds the hiding line this file moves; re-derive', r.sig; end if;
    execute replace(v_def, v_old, 'public.hr_social_quiet(' || r.who || ')');
  end loop;
end $mig$;

-- ── §3 HIDING HOLDS FOR A NEW HERO ──
create or replace function public.hr_presence_quiet_inherit()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  -- MAIN-HERO (1586-friend-main-hero.sql): every hero the account has hides, so the new one does too.
  if coalesce((select bool_and(coalesce(ps.presence_quiet, false)) from public.player_state ps where ps.user_id = new.user_id), false) then
    new.presence_quiet := true;
  end if;
  return new;
end $fn$;
revoke all on function public.hr_presence_quiet_inherit() from public, anon, authenticated;
drop trigger if exists hr_presence_quiet_inherit on public.player_state;
create trigger hr_presence_quiet_inherit before insert on public.player_state
  for each row execute function public.hr_presence_quiet_inherit();

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) the name stands whichever hero is on screen; (b) the first hero's own work is said first and unnamed; (c) another hero's is said with its name,
-- a hidden one's never, and playing a hidden one hides the account; (d) a hero recruited by an account that hides is hidden, one recruited by an account that does not is not.
do $chk$
declare v_u uuid := gen_random_uuid(); v_kind text; d jsonb;
begin
  select k.kind into v_kind from public.hr_trade_kinds k where k.trade = 'mining' and k.stage = 'gather' order by k.kind limit 1;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 1), (v_u, 3);
    insert into public.social_presence (user_id, slot, seen_at) values (v_u, 3, now());
    if public.hr_social_slot(v_u) is distinct from 1 then raise exception 'main-hero §4(a): the hero on screen names the account: %', public.hr_social_slot(v_u); end if;
    if public.hr_social_slot(gen_random_uuid()) is not null then raise exception 'main-hero §4(a): an account with no hero has one'; end if;
    if public.hr_social_doing(v_u) <> '{"kind":"town"}'::jsonb then raise exception 'main-hero §4(b): idle heroes read %', public.hr_social_doing(v_u); end if;
    insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
      select v_u, s, gen_random_uuid(), 'ore_b0', v_kind, 'mining', 'copper_ore', 0, 1, 1, 10, 0, '{}'::jsonb, '{"bag":{},"storage":{}}'::jsonb, 1, now(), now() + interval '1 hour'
        from unnest(array[1, 3]) s;
    d := public.hr_social_doing(v_u);
    if (d->>'slot')::int <> 1 or d ? 'name' then raise exception 'main-hero §4(b): the first hero''s own work reads %', d; end if;
    delete from public.trade_jobs where user_id = v_u and slot = 1;
    d := public.hr_social_doing(v_u);
    if (d->>'slot')::int is distinct from 3 or coalesce(d->>'name', '') = '' then raise exception 'main-hero §4(c): another hero''s work reads %', d; end if;
    update public.player_state set presence_quiet = true where user_id = v_u and slot = 3;
    if public.hr_social_doing(v_u)->>'kind' <> 'town' then raise exception 'main-hero §4(c): a hidden hero is named: %', public.hr_social_doing(v_u); end if;
    if not public.hr_social_quiet(v_u) then raise exception 'main-hero §4(c): an account playing a hidden hero shows'; end if;
    update public.social_presence set slot = 1 where user_id = v_u;
    if public.hr_social_quiet(v_u) then raise exception 'main-hero §4(c): a hidden hero in town hides the one on screen'; end if;
    insert into public.player_state (user_id, slot) values (v_u, 4);
    if (select presence_quiet from public.player_state where user_id = v_u and slot = 4) then raise exception 'main-hero §4(d): one hidden hero hid a new one'; end if;
    update public.player_state set presence_quiet = true where user_id = v_u;
    insert into public.player_state (user_id, slot) values (v_u, 5);
    if not (select presence_quiet from public.player_state where user_id = v_u and slot = 5) then raise exception 'main-hero §4(d): a new hero shows an account that hides'; end if;
    raise exception using errcode = 'HR586', message = 'main-hero self-check complete - rolling back';
  exception when sqlstate 'HR586' then null;
  end;
  if exists (select 1 from auth.users where id = v_u) then raise exception 'main-hero §4: the probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1586-friend-main-hero: all green';
end $chk$;
