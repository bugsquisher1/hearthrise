-- ═════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3603-first-return.sql — A NEW PLAYER'S FIRST LONG HUNT AND THE RETURN FROM IT (first-hour reviews, 2026-12-29).
--
-- STATUS: supabase/migration-notes/3603-first-return.sql.json (STAGED).
-- ORDER: the sequence in this file's name. It reads 3020's first bar and 1946's Talents and writes neither's functions.
--
-- 1. THE FIRST HERO GETS READY BY ITSELF. The three recruits spend their Talent Points and fill their Action Bar by themselves; the player's own hero
--    waits for the First Steps to teach both. A player who hunted on instead came back at Level 18 with one ability and 17 unspent points.
--      hr_first_hero_ready()     BEFORE INSERT on hunt_sessions, slot 0, any hunt after its first Sewer trip has ended:
--        Talents   Auto-Allocate was never answered and nothing is learned: it goes on, as a recruit's is, and the waiting points are placed.
--        the bar   the one the hunt will use is still 3020's (one ability, with or without its food): the row goes, so the hero fights with its weapon's
--                  own bar, as a recruit does. A bar with a second ability was made by the player and is never touched.
-- 2. FULL STAMINA ON THE FIRST RETURN. A new account's first long hunt left four heroes Out of Stamina with 700,000 gp and nothing to do.
--      hr_first_return_stamina() AFTER UPDATE OF ended_at on hunt_sessions: the first hunt that leaves a hero at half its Stamina or less fills it, ONCE A
--        SLOT FOR AS LONG AS THE ACCOUNT EXISTS: account_kits 'return:<slot>', whose primary key is the once. Journalled (player_ledger, quest /
--        stamina_first_return, no gold). An account with a hero of Level 15 or later when this file is applied is marked and gets none.
-- SWITCHES: hr_flags 'first_hero_ready' and 'first_return_stamina'. Turning one off stops it at once and takes nothing back.
-- WHAT A PLAYER CAN FORGE: nothing. No client call, no argument; both read the server's rows alone. Worst case a new account gains one Stamina bar a hero.
-- REVERSIBLE: drop both triggers and both functions, delete the two flags. Bars, Talents and Stamina already given stay.
-- ═════════════════════════════════════════════════════════════════════════
insert into public.hr_flags (key, enabled, note) values
  ('first_hero_ready', true, '3603: the first hero spends its Talent Points and fills its Action Bar by itself once its first Sewer trip is over'),
  ('first_return_stamina', true, '3603: a new account''s first long hunt gives each of its heroes one full Stamina')
on conflict (key) do nothing;

alter table public.account_kits drop constraint if exists account_kits_grant_key_check;
alter table public.account_kits add constraint account_kits_grant_key_check check (grant_key ~ '^(account|recruits|(hero|return):[0-5])$');

-- the accounts already past their first return: no fill
insert into public.account_kits (user_id, grant_key, slot, set_id)
select a.user_id, 'return:' || s, s, null
  from (select ps.user_id from public.player_state ps group by ps.user_id having max(ps.level_xp) >= public.hr_char_xp_for_level(15)) a, generate_series(0, 5) s
 where not exists (select 1 from public.hr_flags f where f.key = 'first_return_applied')
on conflict (user_id, grant_key) do nothing;
insert into public.hr_flags (key, enabled, note) values ('first_return_applied', true, '3603: the accounts past their first return were marked; a second apply marks no one') on conflict (key) do nothing;

create or replace function public.hr_first_hero_ready()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare s jsonb; v_preset int; v_state text; v_msg text;
begin
  -- FIRST-RETURN (3603-first-return.sql): it never fails the hunt it rides; a fault is recorded and the hero goes as it stands
  if not public.hr_flag_on('first_hero_ready')
     or not exists (select 1 from public.hunt_sessions h where h.user_id = new.user_id and h.slot = 0 and h.hunt_id = 'millrace_sewer' and h.ended_at is not null) then return new; end if;
  begin
    if exists (select 1 from public.player_state p where p.user_id = new.user_id and p.slot = 0 and p.talent_auto is null)
       and not exists (select 1 from public.hero_talents t where t.user_id = new.user_id and t.slot = 0
                        and (coalesce(t.weapons, '{}'::jsonb) <> '{}'::jsonb or coalesce(t.hearth, '{}'::jsonb) <> '{}'::jsonb))
       and coalesce((select c.live from public.hr_talent_config c where c.id), false) then
      update public.player_state set talent_auto = true where user_id = new.user_id and slot = 0;
      s := public.hr_talent_now(new.user_id, 0);
      if (s->>'placed')::int > 0 then
        perform public.hr_talent_put(new.user_id, 0, s);
        insert into public.hero_talent_log (user_id, slot, verb, n, level, meta)
          values (new.user_id, 0, 'standing', (s->>'placed')::int, (s->>'level')::int, jsonb_build_object('weapon', s->>'hand', 'why', 'first_hero_ready'));
      end if;
    end if;
    v_preset := coalesce(nullif(new.preset, 0), public.hr_hunt_active_set(new.user_id, 0), 0);
    if v_preset = 0 then
      delete from public.player_action_sets a
       where a.user_id = new.user_id and a.slot = 0 and a.preset = 0
         and (select count(*) from jsonb_array_elements(a.slots) e where jsonb_typeof(e) = 'object' and e->'action'->>'type' = 'ability') = 1
         and not exists (select 1 from public.player_action_sets o where o.user_id = a.user_id and o.slot = 0 and o.preset <> 0);
    end if;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_msg = message_text;
    perform public.hr_record_rejection(new.user_id, 0, 'first_hero_ready', 'not_readied', jsonb_build_object('sqlstate', v_state, 'message', left(v_msg, 200)), 1);
  end;
  return new;
end $fn$;

create or replace function public.hr_first_return_stamina()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_cap bigint; v_ms bigint;
begin
  -- FIRST-RETURN (3603-first-return.sql): the settle has written this hero's Stamina before it ends the hunt. stamina_at stays, so a hunt opened from this
  -- one's end never reads a Stamina ahead of it. The key is taken first: a second end of the same slot finds it and gives nothing.
  if not public.hr_flag_on('first_return_stamina') then return null; end if;
  v_cap := public.hr_stamina_cap(new.user_id, new.slot, new.ended_at);
  select p.stamina_ms into v_ms from public.player_state p where p.user_id = new.user_id and p.slot = new.slot for update;
  if v_ms is null or v_cap is null or v_ms > v_cap / 2 then return null; end if;
  insert into public.account_kits (user_id, grant_key, slot, set_id) values (new.user_id, 'return:' || new.slot, new.slot, null) on conflict (user_id, grant_key) do nothing;
  if not found then return null; end if;
  update public.player_state set stamina_ms = v_cap where user_id = new.user_id and slot = new.slot;
  insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
    values (new.user_id, new.slot, 'quest', 'stamina_first_return', 0, jsonb_build_object('reason', 'first_return', 'from_ms', v_ms, 'to_ms', v_cap, 'session', new.id));
  return null;
end $fn$;

revoke execute on function public.hr_first_hero_ready() from public, anon, authenticated, service_role;
revoke execute on function public.hr_first_return_stamina() from public, anon, authenticated, service_role;

do $mig$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hunt_sessions'::regclass and tgname = 'hr_first_hero_ready') then
    create trigger hr_first_hero_ready before insert on public.hunt_sessions for each row
      when (new.slot = 0 and new.hunt_id <> 'mill_cellar') execute function public.hr_first_hero_ready(); end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.hunt_sessions'::regclass and tgname = 'hr_first_return_stamina') then
    create trigger hr_first_return_stamina after update of ended_at on public.hunt_sessions for each row
      when (old.ended_at is null and new.ended_at is not null) execute function public.hr_first_return_stamina(); end if;
end $mig$;

-- ── SELF-CHECK (executed; every probe row rolled back) ────────────────────
do $$
declare
  v_u uuid; v jsonb; v_s uuid; v_n int; v_cap bigint; v_ms bigint; v_step int;
begin
  begin
    for v_step in 1..3 loop   -- 1 a hero left to itself; 2 one whose player made a bar and turned Auto-Allocate off; 3 both switches off
      v_u := gen_random_uuid();
      insert into auth.users (id) values (v_u);
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '3603 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character__as(0, 'tank');
      if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: the probe hero answered %', v; end if;
      insert into public.character_names (user_id, slot, name, canonical, updated_at) values (v_u, 0, 'Probe' || v_step, 'probe3603' || v_step, now());
      if v_step = 3 then update public.hr_flags set enabled = false where key in ('first_hero_ready', 'first_return_stamina'); end if;
      update public.player_state set active_kind = 'idle', active_id = null, level_xp = public.hr_char_xp_for_level(8), talent_auto = case when v_step = 2 then false end where user_id = v_u and slot = 0;
      if v_step = 2 then update public.player_action_sets set slots = slots || '[{"id":"s2","action":{"type":"ability","id":"sunder_armor"},"conditions":[],"join":"and"}]'::jsonb where user_id = v_u and slot = 0; end if;
      v_cap := public.hr_stamina_cap(v_u, 0, now());
      -- the first Sewer trip, short: nothing is touched, nothing is filled
      v_s := public.hr_hunt_open_session(v_u, 0, 'millrace_sewer', null, 0, null, null, now(), 0);
      if not exists (select 1 from public.player_action_sets a where a.user_id = v_u and a.slot = 0) or exists (select 1 from public.player_state p where p.user_id = v_u and p.talent_auto) then
        raise exception 'VERIFY(%): the first Sewer trip readied the hero', v_step; end if;
      update public.player_state set stamina_ms = v_cap - 3600000, stamina_at = now() where user_id = v_u and slot = 0;
      update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s;
      if (select stamina_ms from public.player_state where user_id = v_u and slot = 0) <> v_cap - 3600000 then raise exception 'VERIFY(%): a short trip filled Stamina', v_step; end if;
      -- the next hunt
      v_s := public.hr_hunt_open_session(v_u, 0, 'millrace_sewer', v_s, 0, null, null, now(), 0);
      select count(*) into v_n from public.player_action_sets a where a.user_id = v_u and a.slot = 0;
      v := public.hr_talent_now(v_u, 0);
      if v_step = 1 and (v_n <> 0 or not (v->>'auto')::boolean or (v->'weapons' = '{}'::jsonb and v->'hearth' = '{}'::jsonb) or (v->>'placed')::int <> 0) then raise exception 'VERIFY: the hero left to itself holds % bars and %', v_n, v; end if;
      if v_step = 2 and (v_n <> 1 or (v->>'auto')::boolean or v->'weapons' <> '{}'::jsonb) then raise exception 'VERIFY: the player''s own choices were taken over: % bars and %', v_n, v; end if;
      if v_step = 3 and (v_n <> 1 or v->>'auto' is not null) then raise exception 'VERIFY: a switch that is off readied the hero: % bars and %', v_n, v; end if;
      -- it ends Out of Stamina: full once, and never again
      update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = v_u and slot = 0;
      update public.hunt_sessions set ended_at = now(), end_reason = 'stamina' where id = v_s;
      select stamina_ms into v_ms from public.player_state where user_id = v_u and slot = 0;
      if v_ms <> (case when v_step = 3 then 0 else v_cap end) then raise exception 'VERIFY(%): the first return left % of %', v_step, v_ms, v_cap; end if;
      select count(*) into v_n from public.player_ledger l where l.user_id = v_u and l.intent = 'stamina_first_return' and l.gold = 0;
      if v_n <> (case when v_step = 3 then 0 else 1 end) then raise exception 'VERIFY(%): % journal rows', v_step, v_n; end if;
      v_s := public.hr_hunt_open_session(v_u, 0, 'millrace_sewer', v_s, 0, null, null, now(), 0);
      update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = v_u and slot = 0;
      update public.hunt_sessions set ended_at = now(), end_reason = 'stamina' where id = v_s;
      if (select stamina_ms from public.player_state where user_id = v_u and slot = 0) <> 0 then raise exception 'VERIFY(%): a second return was filled too', v_step; end if;
    end loop;
    raise exception using errcode = 'HR363', message = '3603 complete - rolling back';
  exception when sqlstate 'HR363' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_first_hero_ready()', 'execute') or has_function_privilege(g.r, 'public.hr_first_return_stamina()', 'execute')) then
    raise exception 'VERIFY: a client role may run them'; end if;
end $$;
