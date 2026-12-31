-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3990-quests-lighter.sql — THE QUEST LIST, THE SAME ANSWERS FOR LESS WORK
--
-- STATUS: supabase/migration-notes/3990-quests-lighter.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 3692, the last file to write hr_quests_view, and 3642 (hr_quest_fact).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHAT CHANGES: nothing a player sees. The list is in every whole-hero read, once for each open quest (37 for an account that claimed none).
--   hr_quest_fact   one CASE of 25 questions was one plan, and every ask readied all 25. Now an ask readies its own. Each question is as it was.
--   hr_quests_view  asked hr_quest_gives once a quest. Now what every open quest gives is one read. hr_quest_gives stays, for the claim.
-- MEASURED on a copy (four heroes, no quest claimed): a whole-hero read 46 ms to 38 ms.
-- LOCKS: none beyond the two functions' own. No table, grant, price or reward moves.
-- LATER: the list and hr_quest_gives hold the same rules, so a file that changes one changes both (tests/quests.mjs Q-43).
-- WAY BACK: the two bodies again, from 3642-work-quests.sql and 3692-quests-for-all.sql.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE BODIES THIS WAS WRITTEN OVER, kept beside it for the self-check ──
do $pin$
declare f text; v_def text;
begin
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_quest_fact(uuid,text,text,int,int)'::regprocedure) not in ('a3219bf6f54014660a732319c8e640f0', 'ff070be1a59f118d70555d6160c3290d')
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_quests_view(uuid,int)'::regprocedure) not in ('9901d4fc9c5692d134c4ebde72afd0dc', '1f53a5cb72da1f49a296181ca8cefa62') then
    raise exception '3990: hr_quest_fact or hr_quests_view is not the body this file was written over';
  end if;
  foreach f in array array['public.hr_quest_fact(uuid,text,text,int,int)', 'public.hr_quests_view(uuid,int)'] loop
    v_def := replace(replace(pg_get_functiondef(f::regprocedure), 'public.hr_quest_fact(', 'pg_temp.was_quest_fact('), 'public.hr_quests_view(', 'pg_temp.was_quests_view(');
    execute v_def;
  end loop;
end $pin$;

-- ── §2 ONE QUESTION, ONE PLAN ──
create or replace function public.hr_quest_fact(p_user uuid, p_fact text, p_arg text, p_n int, p_level int)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- QUESTS (3592-account-quests.sql; 'worked': 3642-work-quests.sql): each from the server's own rows; an unknown fact is never done
  case p_fact
    when 'level' then return p_level >= p_n;
    -- the Mill Cellar ends when The Gnawler falls, and the party comes home at Level 5; a hunt on record is past it
    when 'cellar' then return p_level >= 5 or exists (select 1 from public.hunt_bests b where b.user_id = p_user);
    when 'hunted' then return exists (select 1 from public.hunt_bests b where b.user_id = p_user and b.hunt_id = p_arg)
                    or exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.hunt_id = p_arg);
    -- home from a hunt on that ground; one still under way counts from half an hour (reviewed 2026-12-29: an hour there had counted for nothing)
    when 'returned' then return exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.hunt_id = p_arg and (h.ended_at is not null or h.entered_at < now() - interval '30 minutes'));
    -- a hunt begun, or still under way, after quest p_arg was paid
    when 'again' then return exists (select 1 from public.account_quests a join public.hunt_sessions h on h.user_id = a.user_id and (h.ended_at is null or h.entered_at > a.claimed_at)
                                where a.user_id = p_user and a.quest_id = p_arg);
    -- every hero has a point spent (Auto-Allocate counts); one left in town under Level 5, its place taken by a friend, has none to spend
    when 'talents' then return exists (select 1 from public.hero_talents t where t.user_id = p_user and (coalesce(t.weapons, '{}'::jsonb) <> '{}'::jsonb or coalesce(t.hearth, '{}'::jsonb) <> '{}'::jsonb))
                     and not exists (select 1 from public.player_state ps left join public.hero_talents t on t.user_id = ps.user_id and t.slot = ps.slot
                                     where ps.user_id = p_user and public.hr_level_of(ps.user_id, ps.slot) >= 5 and coalesce(t.weapons, '{}'::jsonb) = '{}'::jsonb and coalesce(t.hearth, '{}'::jsonb) = '{}'::jsonb);
    when 'task' then return exists (select 1 from public.hero_tally_tasks t where t.user_id = p_user) or exists (select 1 from public.hero_tally_claims c where c.user_id = p_user);
    when 'trade' then return exists (select 1 from public.company_trade_xp x where x.user_id = p_user and x.trade_id = p_arg and x.xp > 0)
                   or exists (select 1 from public.trade_jobs j where j.user_id = p_user and j.trade = p_arg);   -- a job begun is learned: the catch comes hours later
    -- the goods are made: a skill's XP is written when they are, never when a job starts; no p_arg: any skill
    when 'worked' then return exists (select 1 from public.company_trade_xp x where x.user_id = p_user and (p_arg is null or x.trade_id = p_arg) and x.xp >= p_n);
    when 'planted' then return exists (select 1 from public.account_farm_plots f where f.user_id = p_user)
                     or exists (select 1 from public.company_trade_xp x where x.user_id = p_user and x.trade_id = 'farming' and x.xp > 0);
    when 'tower' then return exists (select 1 from public.tower_progress w where w.user_id = p_user and w.best_floor >= p_n);
    when 'house' then return public.hr_account_property_tier(p_user) >= p_n;
    -- one piece of equipment out of the Shop
    when 'bought' then return exists (select 1 from public.player_ledger l join public.hr_items i on i.item_id = split_part(split_part(l.intent, ':', 2), '.', 2)
                                 where l.user_id = p_user and l.gold <> 0 and l.kind = 'shop' and l.intent like 'shop\_buy:%' and i.kind in ('weapon', 'armor', 'offhand', 'jewelry'));
    -- p_n abilities on one hero's saved Action Bar; the first hero starts with one (3020)
    when 'bar' then return exists (select 1 from public.player_action_sets a where a.user_id = p_user
                             and (select count(distinct e->'action'->>'id') from jsonb_array_elements(a.slots) e where jsonb_typeof(e) = 'object' and e->'action'->>'type' = 'ability') >= p_n)
                    -- or the starter bar is put away (3603) and Auto-Allocate plays the weapon's own full bar
                    or exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = 0 and ps.talent_auto is not null
                                and not exists (select 1 from public.player_action_sets a where a.user_id = p_user and a.slot = 0 and a.preset = 0));
    when 'risk' then return exists (select 1 from public.hero_plans r where r.user_id = p_user and r.depth_limit is not null);
    -- a burn pressed by hand: hunts feed the fire by themselves (reviewed 2026-12-29: the quest was finished before the player had burned anything)
    when 'burned' then return exists (select 1 from public.player_ledger l where l.user_id = p_user and l.kind = 'shop' and l.intent like 'flame\_burn:%' and coalesce(l.meta->>'by', '') <> 'hunt_start');
    when 'loadout' then return exists (select 1 from public.player_hunt_presets h where h.user_id = p_user);
    when 'blessed' then return exists (select 1 from public.player_blessings b where b.user_id = p_user);
    when 'chest' then return exists (select 1 from public.chest_opens c where c.user_id = p_user);
    when 'temper' then return exists (select 1 from public.hero_temper t where t.user_id = p_user and t.rank >= p_n);
    -- one listing, one sale either way, or one Wanted
    when 'market' then return exists (select 1 from public.market_listings l where l.user_id = p_user) or exists (select 1 from public.market_wanted w where w.user_id = p_user)
                    or exists (select 1 from public.market_sales s where s.buyer_user_id = p_user) or exists (select 1 from public.market_sales s where s.seller_user_id = p_user);
    when 'imbue' then return exists (select 1 from public.hero_worn_imbue w where w.user_id = p_user);
    -- a Rare found by this account's own heroes and worn: trait_pieces_worn_once answers it
    when 'rare' then return exists (select 1 from public.trait_pieces w where w.user_id = p_user and w.worn_slot is not null);
    when 'friend' then return exists (select 1 from public.friend_links f where f.user_lo = p_user) or exists (select 1 from public.friend_links f where f.user_hi = p_user);
    when 'clan' then return exists (select 1 from public.clan_members m where m.user_id = p_user);
    else return false;
  end case;
end $fn$;

-- ── §3 WHAT EVERY OPEN QUEST GIVES, IN ONE READ ──
create or replace function public.hr_quests_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_claimed text[]; v_lv int; v_open jsonb; v_first text; v_from int;
begin
  -- QUESTS (3592-account-quests.sql; whose, and `led`: 3692-quests-for-all.sql; the gives in one read: 3990-quests-lighter.sql)
  v_from := public.hr_quests_start(p_user);
  select coalesce(array_agg(a.quest_id order by a.claimed_at, a.quest_id), '{}') into v_claimed from public.account_quests a where a.user_id = p_user;
  if not exists (select 1 from public.hr_quests q where q.ord >= v_from and not q.quest_id = any (v_claimed)) then return null; end if;
  v_lv := public.hr_quest_level(p_user);
  select q.quest_id into v_first from public.hr_quests q where q.ord >= v_from and q.level <= v_lv and not q.quest_id = any (v_claimed) order by q.ord limit 1;
  with o as materialized (select q.*, exists (select 1 from public.hr_quest_pays p where p.quest_id = q.quest_id and p.who = 'pick') as pick
                            from public.hr_quests q where q.ord >= v_from and q.level <= v_lv and not q.quest_id = any (v_claimed)),
       h as materialized (select ps.slot::int as slot, coalesce(k.set_id, 'tank') as set_id from public.player_state ps
                            left join public.account_kits k on k.user_id = ps.user_id and k.grant_key = 'hero:' || ps.slot where ps.user_id = p_user),
       g as (select o.quest_id as for_id, o.pick, h.slot, p.item_id, p.qty, p.quest_id
               from o join public.hr_quest_pays p on p.quest_id = o.quest_id
               join h on (p.set_id = '' or p.set_id = h.set_id) and (p.who = 'each' or not o.pick and h.slot = p_slot or o.pick and p.who = 'pick')
             union all
             -- owed: what a claimed quest pays each hero, for a hero not paid yet; the first open quest brings it (hr_quest_gives p_owed)
             select v_first, false, h.slot, p.item_id, p.qty, p.quest_id
               from public.account_quests a join public.hr_quest_pays p on p.quest_id = a.quest_id and p.who = 'each'
               join h on not h.slot = any (a.paid) and (p.set_id = '' or p.set_id = h.set_id)
              where a.user_id = p_user and v_first is not null and a.quest_id <> v_first),
       j as (select g.for_id, jsonb_agg(jsonb_build_object('slot', g.slot, 'item', g.item_id, 'qty', g.qty) || case when g.pick then '{"pick": true}'::jsonb else '{}'::jsonb end
                                        order by g.slot, g.quest_id, g.item_id) as gives from g group by g.for_id)
  select coalesce(jsonb_agg(jsonb_build_object('id', o.quest_id, 'done', public.hr_quest_fact(p_user, o.fact, o.arg, o.n, v_lv), 'gives', coalesce(j.gives, '[]'::jsonb)) order by o.ord), '[]'::jsonb)
    into v_open from o left join j on j.for_id = o.quest_id;
  return jsonb_build_object('claimed', to_jsonb(v_claimed), 'open', v_open, 'led', v_from = 1);
end $fn$;

revoke all on function public.hr_quest_fact(uuid, text, text, int, int) from public, anon, authenticated;
revoke all on function public.hr_quests_view(uuid, int) from public, anon, authenticated;

-- ── §4 SELF-CHECK: the same answers as the bodies it replaces ──
--   (a) for the accounts that are here (300 at most, the newest first)
--   (b) for a made-up account in the states nobody may be in yet, rolled back: new and older; nothing claimed, claimed with a hero unpaid, claimed whole; two heroes on
--       two kits; hunts before and after a claim. There the list also promises what hr_quest_gives, which the claim pays by, gives
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000003990001';
  r record; q record; v_n int := 0; v jsonb; v_old boolean; v_step int; v_first text; v_gives jsonb; v_yes int := 0; v_owed int := 0;
begin
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_quest_fact(uuid,text,text,int,int)'::regprocedure) <> 'ff070be1a59f118d70555d6160c3290d'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_quests_view(uuid,int)'::regprocedure) <> '1f53a5cb72da1f49a296181ca8cefa62' then
    raise exception '3990 §4: a body is not the one written here'; end if;
  for r in select ps.user_id, array_agg(ps.slot order by ps.slot) as slots from public.player_state ps group by ps.user_id order by max(ps.updated_at) desc limit 300 loop
    if exists (select 1 from unnest(r.slots) s where public.hr_quests_view(r.user_id, s) is distinct from pg_temp.was_quests_view(r.user_id, s)) then
      raise exception '3990 §4: an account''s quest list changed'; end if;
    for q in select distinct fact, arg, n from public.hr_quests loop
      if public.hr_quest_fact(r.user_id, q.fact, q.arg, q.n, 20) is distinct from pg_temp.was_quest_fact(r.user_id, q.fact, q.arg, q.n, 20) then
        raise exception '3990 §4: the answer to % changed', q.fact; end if;
    end loop;
    v_n := v_n + 1;
  end loop;
  if public.hr_quest_fact('00000000-0000-4000-8000-000000003990', 'no such fact', null, 1, 99) is distinct from false
     or not public.hr_quest_fact('00000000-0000-4000-8000-000000003990', 'level', null, 5, 5) then raise exception '3990 §4: a fact is answered wrongly'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated']) w, unnest(array['public.hr_quest_fact(uuid,text,text,int,int)', 'public.hr_quests_view(uuid,int)']) f where has_function_privilege(w, f, 'execute')) then
    raise exception '3990 §4: a player may call the quest list''s own functions'; end if;
  -- (b)
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3990 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    for v_step in 0..1 loop
      v := public.hr_create_character(v_step);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '3990 §4(b): hr_create_character refused: %', v->>'error'; end if;
      insert into public.account_kits (user_id, grant_key, slot, set_id) values (c_u, 'hero:' || v_step, v_step, (array['mage', 'ranger'])[v_step + 1])
        on conflict (user_id, grant_key) do update set set_id = excluded.set_id;
    end loop;
    update public.hr_quests set level = 1;
    foreach v_old in array array[false, true] loop
      if v_old then update public.account_kits set granted_at = (select s.value::timestamptz - interval '1 second' from public.hr_settings s where s.key = 'quests_from') where user_id = c_u and grant_key = 'account'; end if;
      delete from public.account_quests where user_id = c_u;
      delete from public.hunt_bests where user_id = c_u;
      delete from public.hunt_sessions where user_id = c_u;
      -- each step adds to the one before: nothing; the last quest claimed, hero 1 unpaid; a hunt from before that claim; two more claims, neither hero paid by one; a hunt since;
      -- a ground's best; every quest claimed but one; that one too
      for v_step in 0..7 loop
        if v_step = 1 then insert into public.account_quests (user_id, quest_id, slot, claimed_at, paid) values (c_u, 'gear', 0, now() - interval '2 hours', '{0}');
        elsif v_step = 2 then with i as (insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (gen_random_uuid(), 'millrace_sewer', 'party', now(), now()) returning id)
            insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id, ended_at, end_reason)
              select c_u, 0, 'millrace_sewer', now() - interval '3 hours', now() - interval '3 hours', now(), now(), i.id, now(), 'left' from i;
        elsif v_step = 3 then insert into public.account_quests (user_id, quest_id, slot, claimed_at, paid) values (c_u, 'iron', 1, now() - interval '1 hour', '{}'), (c_u, 'havora', 0, now() - interval '1 hour', '{1}');
        elsif v_step = 4 then with i as (insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (gen_random_uuid(), 'millrace_sewer', 'party', now(), now()) returning id)
            insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id, ended_at, end_reason)
              select c_u, 0, 'millrace_sewer', now() - interval '30 minutes', now() - interval '30 minutes', now(), now(), i.id, now(), 'left' from i;
        elsif v_step = 5 then insert into public.hunt_bests (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session) values (c_u, 0, 'meadowbrook_thicket', 'solo', 1, c_u, 1, c_u);
        elsif v_step = 6 then insert into public.account_quests (user_id, quest_id, slot, paid) select c_u, x.quest_id, 0, '{0}' from public.hr_quests x where x.quest_id <> 'skill' on conflict do nothing;
        elsif v_step = 7 then insert into public.account_quests (user_id, quest_id, slot, paid) values (c_u, 'skill', 0, '{0,1}'); end if;
        for q in select x.fact, x.arg, x.n, l.lv from public.hr_quests x, (values (1), (20)) l (lv) loop
          if public.hr_quest_fact(c_u, q.fact, q.arg, q.n, q.lv) is distinct from pg_temp.was_quest_fact(c_u, q.fact, q.arg, q.n, q.lv) then raise exception '3990 §4(b): step %, % at Level %', v_step, q.fact, q.lv; end if;
          if q.fact in ('again', 'cellar', 'hunted') and q.lv = 1 and public.hr_quest_fact(c_u, q.fact, q.arg, q.n, q.lv) then v_yes := v_yes + 1; end if;
        end loop;
        for r in select g from generate_series(0, 2) g loop
          v := public.hr_quests_view(c_u, r.g);
          if v is distinct from pg_temp.was_quests_view(c_u, r.g) then raise exception '3990 §4(b): step %, slot %: the list is %', v_step, r.g, v; end if;
          v_first := v->'open'->0->>'id';
          for q in select o->>'id' as id, o->'gives' as gives from jsonb_array_elements(v->'open') o loop
            select coalesce(jsonb_agg(jsonb_build_object('slot', g.slot, 'item', g.item_id, 'qty', g.qty) order by g.slot, g.quest_id, g.item_id), '[]'::jsonb),
                   v_owed + count(*) filter (where g.quest_id <> q.id) into v_gives, v_owed
              from public.hr_quest_gives(c_u, case when exists (select 1 from public.hr_quest_pays p where p.quest_id = q.id and p.who = 'pick') then null else r.g end, q.id, q.id = v_first) g;
            if v_gives is distinct from (select coalesce(jsonb_agg(e - 'pick' order by i), '[]'::jsonb) from jsonb_array_elements(q.gives) with ordinality t (e, i)) then raise exception '3990 §4(b): % promises % and pays %', q.id, q.gives, v_gives; end if;
          end loop;
        end loop;
      end loop;
    end loop;
    if v_yes = 0 or v_owed = 0 or public.hr_quests_view(c_u, 0) is not null then raise exception '3990 §4(b): the made-up account never stood where it should: % and %', v_yes, v_owed; end if;
    raise exception using errcode = 'HR990', message = '3990 complete - rolling back';
  exception when sqlstate 'HR990' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or not exists (select 1 from public.hr_quests where quest_id = 'skill' and level = 10) then raise exception '3990 §4: LEAKED a probe row'; end if;
  raise notice '3990: % account(s) here and one made up, the same lists', v_n;
end $chk$;
drop function pg_temp.was_quests_view(uuid, int);
drop function pg_temp.was_quest_fact(uuid, text, text, int, int);
