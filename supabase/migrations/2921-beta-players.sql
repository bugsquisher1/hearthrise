-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2921-beta-players.sql — WHO PLAYED IN THE BETA, AND THE PLAY TIME RANKS (Tyler 2026-12-25: "keep track of who has earned a free version
-- of the game", "the more hours spent online the higher rank ... like 5 ranks to start").
--
-- STATUS: supabase/migration-notes/2921-beta-players.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): it moves no value, and it decides who is on the list of people a free copy is owed.
-- ORDER: after 2242-discord-link.sql (hr_discord_roles_of, restated here and pinned by md5) and 2920-online-hours.sql.
--
-- A BETA PLAYER (hr_beta_player) is an account made and confirmed before hr_beta_rule.before, not banned, not set to be deleted, and not one of the makers'
--   own: no Game Master's account, none of a Game Master's address (hr_beta_person), none hidden as a test. While `before` is empty the beta is still on.
--   It is worked out from the day the account was made, which nobody can change, so there is no mark to lose or to fake. HOURS PLAY NO PART IN IT.
--   An account deleted by its player is off the list, for nothing of it is kept.
-- THE LIST (hr_beta_list) is the owner's: one row a person, with every account of theirs named. Two addresses are one person by the ban rule's folding
--   (1322 hr_ban_mark: no +tag, Gmail's dots and domain). A few mail hosts read a + as any letter, so a row of two accounts is looked at by hand before a
--   key goes out, and one with a banned account says so. No email is in it. No request role reads it; tools/beta-players.local.mjs prints it.
-- THE RANKS (hr_play_rank): 5, 25, 75, 200 and 500 hours of hr_online_time.ranked_min. A linked account wears the highest it reached (2242's rule: a
--   hero that hides counts for nothing), beside what it earned before. Beta Tester needs no hero.
-- HOW OFTEN. hr_bot_roles_take asks this of each LINKED account about every ten minutes, as before, and the bot is told only of a change. Two reads by key more.
-- EDGE: hr-accrue does not move. The bot (services/discord-bot) is deployed after, with --update; the new roles are made by --roles on, only once
--   the privacy policy that names them is live and the players were told. CLIENT: either order.
-- REVERSIBLE: re-run 2242's hr_discord_roles_of; drop hr_beta_list, hr_play_rank, hr_beta_player, hr_beta_person and table hr_beta_rule.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hr_online_time') is null or to_regclass('public.hr_gm_accounts') is null or to_regclass('public.hr_bans') is null then raise exception 'PRECONDITION: apply 2920 first'; end if;
  v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = to_regprocedure('public.hr_discord_roles_of(uuid)'));
  if v_md5 is null or v_md5 not in ('26a74811a1c66c20aa1f52f4de0ccb0b', '7d6963c412e80f2572bba91f1a91fddf') then
    raise exception 'PIN: hr_discord_roles_of is not the body this file restates (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE DAY THE BETA ENDS ─────────────────────────────────────────────────
create table if not exists public.hr_beta_rule (
  id      boolean primary key default true check (id),
  before  timestamptz check (before >= '2026-12-24T06:00:00Z')   -- never before the day the paid door's own date allows (2141 free_before)
);
alter table public.hr_beta_rule enable row level security;
revoke all on public.hr_beta_rule from public, anon, authenticated, service_role;
insert into public.hr_beta_rule (id) values (true) on conflict (id) do nothing;
comment on table public.hr_beta_rule is
  '2921-beta-players.sql: accounts made before this moment are beta players. Empty: the beta is still on. Set it once, to the same day as the paid door''s free_before.';

-- ── §2 WHO IS A BETA PLAYER ──────────────────────────────────────────────────
-- one person's address, folded as hr_ban_mark folds it (1322-account-privacy.sql). One that starts with + is left whole. Null: no address
create or replace function public.hr_beta_person(p_email text)
returns text language sql immutable set search_path = public, pg_catalog as $fn$
  select case when position('@' in x.e) < 2 then null
              when split_part(x.e, '@', 2) in ('gmail.com', 'googlemail.com') then replace(x.name, '.', '') || '@gmail.com'
              else x.name || '@' || split_part(x.e, '@', 2) end
    from (select lower(btrim(p_email)) as e, coalesce(nullif(split_part(split_part(lower(btrim(p_email)), '@', 1), '+', 1), ''), split_part(lower(btrim(p_email)), '@', 1)) as name) x;
$fn$;

create or replace function public.hr_beta_player(p_user uuid)
returns boolean language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_u jsonb := (select to_jsonb(u) from auth.users u where u.id = p_user); v_before timestamptz := (select r.before from public.hr_beta_rule r where r.id);
begin
  if v_u is null or v_u->>'email_confirmed_at' is null then return false; end if;
  if v_before is not null and coalesce(greatest((v_u->>'created_at')::timestamptz, (v_u->>'email_confirmed_at')::timestamptz) >= v_before, true) then return false; end if;
  return not exists (select 1 from public.hr_bans b where b.user_id = p_user)
     and not exists (select 1 from public.hr_account_deletions d where d.user_id = p_user)
     and not exists (select 1 from public.hr_lb_hidden h where h.user_id = p_user and h.slot is null and h.reason = 'test')
     and not exists (select 1 from public.hr_gm_accounts g join auth.users gu on gu.id = g.user_id
                      where g.user_id = p_user or public.hr_beta_person(gu.email) = public.hr_beta_person(v_u->>'email'));
end $fn$;

-- ── §3 THE FIVE RANKS ────────────────────────────────────────────────────────
-- 0 for none yet. Their names in Discord: services/discord-bot/roles.js
create or replace function public.hr_play_rank(p_min bigint)
returns int language sql immutable set search_path = public, pg_catalog as $fn$
  select coalesce(width_bucket(p_min / 60, array[5, 25, 75, 200, 500]::bigint[]), 0);
$fn$;

-- ── §4 THE OWNER'S LIST ──────────────────────────────────────────────────────
-- the owner's list: one row a person, the account played most first
create or replace function public.hr_beta_list()
returns table (account uuid, joined timestamptz, heroes text, hours numeric, ranked_hours numeric, rank int, last_open timestamptz, discord_linked boolean, accounts uuid[], banned boolean)
language sql stable security definer set search_path = public, pg_catalog as $fn$
  with b as (
    select u.id, (to_jsonb(u)->>'created_at')::timestamptz as made, coalesce(public.hr_beta_person(u.email), u.id::text) as person, t.open_min, t.ranked_min
      from auth.users u left join public.hr_online_time t on t.user_id = u.id where public.hr_beta_player(u.id)),
  p as (
    select b.person, (array_agg(b.id order by coalesce(b.open_min, 0) desc, b.made, b.id))[1] as id, array_agg(b.id) as ids, min(b.made) as made,
           coalesce(sum(b.open_min), 0) as open_min, coalesce(max(b.ranked_min), 0) as ranked_min from b group by b.person)
  select p.id, p.made,
         (select string_agg(public.hr_character_name(ps.user_id, ps.slot), ', ' order by ps.user_id = p.id desc, ps.user_id, ps.slot) from public.player_state ps where ps.user_id = any (p.ids)),
         round(p.open_min / 60.0, 1), round(p.ranked_min / 60.0, 1), public.hr_play_rank(p.ranked_min::bigint),
         (select max(sp.seen_at) from public.social_presence sp where sp.user_id = any (p.ids)),
         exists (select 1 from public.hr_discord_link l where l.user_id = any (p.ids)), p.ids,
         exists (select 1 from public.hr_bans x join auth.users xu on xu.id = x.user_id where public.hr_beta_person(xu.email) = p.person)
    from p order by p.open_min desc, p.made;
$fn$;

-- ── §5 WHAT A LINKED ACCOUNT WEARS ───────────────────────────────────────────
-- 2242's body with the two of this file
create or replace function public.hr_discord_roles_of(p_user uuid)
returns text[] language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_slots int[]; v_level int; v_rank int; v_out text[] := '{}';
begin
  if public.hr_beta_player(p_user) then v_out := v_out || 'beta_tester'::text; end if;
  select array_agg(ps.slot), max(public.hr_level_of(ps.user_id, ps.slot)) into v_slots, v_level from public.player_state ps where ps.user_id = p_user and public.hr_bot_may(ps.user_id, ps.slot);
  if v_slots is null then return v_out; end if;
  -- 2921-beta-players.sql: hours with the game open, twelve a day at most (2920-online-hours.sql)
  v_rank := public.hr_play_rank((select t.ranked_min from public.hr_online_time t where t.user_id = p_user));
  if v_rank > 0 then v_out := v_out || ('play_' || v_rank); end if;
  if v_level >= 10 then v_out := v_out || ('level_' || case when v_level >= 75 then 75 when v_level >= 50 then 50 when v_level >= 25 then 25 else 10 end); end if;
  if (select count(distinct b.monster_id) from public.hr_bot_boss b join public.player_progress p on p.user_id = p_user and p.slot = any (v_slots) and p.kind = 'stat' and p.period_key = '' and p.value > 0
        and p.key in ('ev:kill_monster:' || b.monster_id, 'ev:kill_monster:' || b.monster_id || '_called')) >= 5 then v_out := v_out || 'boss_slayer'::text; end if;
  if exists (select 1 from public.trait_pieces t where t.user_id = p_user and t.found_slot = any (v_slots) and t.rarity = 'signature' and not t.unopened) then v_out := v_out || 'signature_finder'::text; end if;
  if exists (select 1 from public.hunt_bests b join public.hr_bot_record k on k.key = 'depth:' || b.hunt_id and k.value = b.deep where b.user_id = p_user and b.slot = any (v_slots))
     or exists (select 1 from public.hr_mode_board m join public.hr_bot_record k on k.key = 'climb:' || m.mode_id and k.value = m.score where m.user_id = p_user and m.slot = any (v_slots)) then
    v_out := v_out || 'record_holder'::text; end if;
  return v_out;
end $fn$;

do $grants$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_beta_person(text)', 'public.hr_beta_player(uuid)', 'public.hr_beta_list()', 'public.hr_play_rank(bigint)', 'public.hr_discord_roles_of(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
  end loop;
  -- the owner's tool asks as this role, inside a read-only transaction
  if exists (select 1 from pg_roles where rolname = 'supabase_read_only_user') then execute 'grant execute on function public.hr_beta_list() to supabase_read_only_user'; end if;
end $grants$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────────
do $chk$
declare
  c_u constant uuid := '00000921-0000-4000-a000-000000002921'; v_role text; v_sig text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_role, 'public.hr_beta_rule', 'select, insert, update, delete') then raise exception '2921: % reaches the beta''s rule', v_role; end if;
    foreach v_sig in array array['public.hr_beta_player(uuid)', 'public.hr_beta_list()', 'public.hr_discord_roles_of(uuid)'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '2921: % may call %', v_role, v_sig; end if; end loop;
  end loop;
  if (select array_agg(public.hr_play_rank(m) order by m) from unnest(array[0, 299, 300, 1499, 1500, 4500, 12000, 29999, 30000, 900000]::bigint[]) m) is distinct from array[0, 0, 1, 1, 2, 3, 4, 4, 5, 5]
     or public.hr_play_rank(null) <> 0 then raise exception '2921: the marks are wrong'; end if;
  if public.hr_beta_person(' Ann+two@Example.test') is distinct from 'ann@example.test' or public.hr_beta_person('A.n.n+x@googlemail.com') is distinct from 'ann@gmail.com'
     or public.hr_beta_person('+a@example.test') is distinct from '+a@example.test' or public.hr_beta_person('') is not null then raise exception '2921: a tagged address is another person'; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    if public.hr_beta_player(c_u) then raise exception '2921: an account with no confirmed email is a beta player'; end if;
    raise exception using errcode = 'HRC21', message = '2921 complete - rolling back';
  exception when sqlstate 'HRC21' then null;
  end;
  if exists (select 1 from auth.users where id = c_u) then raise exception '2921: LEAKED a probe row'; end if;
  if exists (select 1 from pg_roles where rolname = 'supabase_read_only_user') and not has_function_privilege('supabase_read_only_user', 'public.hr_beta_list()', 'execute') then
    raise exception '2921 §4: the owner''s tool cannot run the list'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '2921: beta players are the accounts made before the day; five ranks by hours';
end $chk$;
