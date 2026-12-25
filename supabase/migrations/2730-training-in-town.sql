-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2730-training-in-town.sql — A HERO IN TRAINING IS IN TOWN
--
-- STATUS: supabase/migration-notes/2730-training-in-town.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. §2 pins the 31 bodies it edits.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-372.
-- splices: public.hr_bank_move_many(integer,jsonb,uuid)
-- splices: public.hr_piece_store(integer,uuid[],boolean)
-- splices: public.hr_storage_chest_put(integer,text,text[],uuid[])
-- splices: public.hr_imbue_apply(integer,text,text,bigint,uuid)
-- splices: public.hr_loot_dispatch(integer,uuid)
-- splices: public.hr_hunt_preset_save(integer,integer,text,uuid)
-- splices: public.hr_item_give(integer,integer,text,bigint,uuid)
-- splices: public.hr_item_give_many(integer,integer,jsonb,uuid)
-- splices: public.hr_store_buyback(integer,bigint,text,uuid)
-- splices: public.hr_piece_wear(integer,uuid,text,uuid)
-- splices: public.hr_chest_open(integer,text,text,integer,integer,uuid)
-- splices: public.hr_hunt_preset_delete(integer,integer,uuid)
-- splices: public.hr_hunt_preset_apply(integer,integer,uuid)
-- splices: public.hr_hunt_preset_project(uuid,integer,integer)
-- splices: public.hr_hero_rename_quote(uuid,integer)
-- splices: public.hr_party_join_for(uuid,integer,uuid)
-- splices: public.hr_party_join_bar(uuid,integer,uuid)
-- splices: public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)
-- splices: public.hr_party_seat_own(uuid,integer,integer)
-- splices: public.hr_flame_stoke_set(jsonb,integer,uuid)
-- splices: public.hr_hearth_burn(integer,text,uuid)
-- splices: public.hr_company_wear_apply(uuid,integer[],jsonb,uuid)
-- splices: public.hr_companion_equip(integer,text,boolean)
-- splices: public.hr_carry_over(integer,uuid,text,bigint,uuid)
-- splices: public.hr_town_sinks_view(integer)
-- splices: public.hr_hunt_open_refusal(text,uuid,integer)
-- splices: public.hr_setup_gear_follow()
-- splices: public.hr_flame_temper_settle()
-- splices: public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)
-- splices: public.hr_town_show(integer,text,bigint,uuid)
-- splices: public.hr_scroll_use(integer,bigint)
--
-- WHY. Tyler, 2026-12-24: "we really gotta separate hunting and training". Training is stored as a hunt session, so every "not while hunting" rule also refused a hero at the
--   Training Yard or a house dummy: gear, Talents, Traits, imbuements, items, Storage, chests, companions, party seats and names. It stands in town, and its pay is the
--   settled time at one fixed rate (hr_training_window; src/core/hunt/training.js), whatever it wears, knows or carries.
-- THE RULE. hr_hunt_away: a session is a hunt unless its ground is a training ground (hr_training_grounds). Each verb below asks that where it asked for any open session;
--   a hero really out hunting is refused exactly as before.
--   - The training item (Training Weights and the like) keeps its own proof: the settle re-reads the time it may play under the hero's lock (hr_training_gear_budget, _spend), so
--     one given away or stored between two settles is a `session_moved` retry, never paid time from an item that has left.
--   - A start packs nothing and draws nothing from Storage: a session plays no supply, and the pack held a hero's food, potions and ammo out of its bag until it ended.
--   - An imbuement's hours stand still while training: they buy nothing there, and with gear free to change, a clock that ran would charge an imbuement for time before it was
--     put on. A saved setup follows the gear a hero HUNTS in, so training writes none (no equip in town does).
-- LEFT AS IT WAS: starting a trade job or a hunt, walking the town, and deleting the account while a session is open; hr_hunt_equip and the supply verbs of a hunt
--   (training_open and the like); a party's Start with a seat in training (1687: it names that seat, as it does one that began training after it joined).
-- LOCKS: none new. Every verb already takes the hero's lock (hr_hunt_lock), as the settle does. COST: one probe of a small table's primary key a settle.
-- WHAT A CLIENT CAN MOVE: nothing new. The ground is read from the hero's own session row, which no client writes.
-- EDGE-ORDER: this file, then hr-accrue (equip and eat stop refusing a hero whose envelope says it trains), then the client.
-- CLIENT: after this file. An older page only keeps its buttons off.
-- REVERSIBLE: the 31 bodies back from the files that own them; drop the three functions.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE ONE QUESTION ──
-- This and hr_hunt_away_of are plpgsql: every settle asks them, and PostgreSQL 17 plans a SQL body again on each call (tests/settle-budget.mjs SB-3).
create or replace function public.hr_hunt_away(p_hunt text)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- Is a session on this ground a hunt, which takes its hero out of town? No session (null) or a training ground: no.
  return (select p_hunt is not null and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = p_hunt));
end $fn$;
create or replace function public.hr_hunt_away_of(p_user uuid, p_slot integer)
returns uuid language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- The hunt this hero is out on, or null: in town, at a job or in training.
  return (select h.id from public.hunt_sessions h
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id) limit 1);
end $fn$;
create or replace function public.hr_trains(p_user uuid, p_slot integer)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  select exists (select 1 from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id
                  where h.user_id = p_user and h.slot = p_slot and h.ended_at is null)
$fn$;
do $grant$
declare v_f text; v_role text;
begin
  foreach v_f in array array['hr_hunt_away(text)', 'hr_hunt_away_of(uuid,integer)', 'hr_trains(uuid,integer)'] loop
    execute 'revoke all on function public.' || v_f || ' from public';
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.%s from %I', v_f, v_role); end if;
    end loop;
  end loop;
end $grant$;

-- ── §2 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_bank_move_many(integer,jsonb,uuid)', '6231ee945e2871669fd5e415d79509dd', '1d313335dc42f1d5ad7a004ef8e26e36'),
    ('public.hr_piece_store(integer,uuid[],boolean)', '5af822fad2d2a0cfef0dd0bdd8c3141d', 'dff527d0177cc2f041a534318378c21f'),
    ('public.hr_storage_chest_put(integer,text,text[],uuid[])', 'b57ae67c4169316ae4963aaf15cd1059', 'ef00ef11fed9b6ebfaa885a35f53a1af'),
    ('public.hr_imbue_apply(integer,text,text,bigint,uuid)', 'eaad476573de78d192782db8cfa4b673', '142beb10bc37d0e943868707360e2ec5'),
    ('public.hr_loot_dispatch(integer,uuid)', 'b2a93b2e7cc6cbd6ab8b049bd2e3d132', 'a8757c3320690a6349f07afbf7726483'),
    ('public.hr_hunt_preset_save(integer,integer,text,uuid)', 'afeba64b5913e2c4f1b20152c2a0e7d4', '697137ae669208fbfe7ef5349e87d9b3'),
    ('public.hr_item_give(integer,integer,text,bigint,uuid)', '184664b97f96b72e1a43f62127b1d2d6', '67221f68de8df2a3726589fce75b69ad'),
    ('public.hr_item_give_many(integer,integer,jsonb,uuid)', '07470079cae3e1d37e5b47595ed6716d', 'de16c111ff35e0825f693f75ad2d5d67'),
    ('public.hr_store_buyback(integer,bigint,text,uuid)', 'af7f187149d0c1bc6c2fdef83f0bd64c', 'a4c181b3e822a9199f466ca0c70870cb'),
    ('public.hr_piece_wear(integer,uuid,text,uuid)', '3e208c59c7baa22ff22914c3ff0f7c6e', 'd8fbfb3044d104dff2cf7e1d4622d535'),
    ('public.hr_chest_open(integer,text,text,integer,integer,uuid)', '7cb1f5d7c111d631c7143d1274bae2cd', '68536c133312186902b434106484f265'),
    ('public.hr_hunt_preset_delete(integer,integer,uuid)', '12bda834abf24f3c0c6b5bc802cb8460', 'e2a11a134b9b476c9c5999a284a73295'),
    ('public.hr_hunt_preset_apply(integer,integer,uuid)', '5799220c3d3fbf038fc7b4a614364c40', 'a200269b786d8560e41d6106542abf53'),
    ('public.hr_hunt_preset_project(uuid,integer,integer)', '40726a5310f6da5afbb47517b9273f3e', 'c2e31e0c4d0fd74e8ed3f75694e500bd'),
    ('public.hr_hero_rename_quote(uuid,integer)', 'f317845e0d9f615e5c046e28d83a0259', '8df4cdd18d40e93564a56dd8057fc860'),
    ('public.hr_party_join_for(uuid,integer,uuid)', '7938f2364c7f6a80399705ce1765b918', '00963f2f943a50b2690c739ee11b19ac'),
    ('public.hr_party_join_bar(uuid,integer,uuid)', '9141acc2a64822cc9effb15110b946d2', '99275a7a317820c75ffe2664e26f8580'),
    ('public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)', '46e548ab28708ff3efd574e0cfc95e9f', '620226a9ab6f41fc3c0a062c109a9f4a'),
    ('public.hr_party_seat_own(uuid,integer,integer)', 'c9c1633492ffc95d99d4a5fa40a635a2', '31bba97a2699cc7e2638684ff9d41a62'),
    ('public.hr_flame_stoke_set(jsonb,integer,uuid)', '0cffe88db70a62cff4ab98bc0fbcc546', '322db7398d7164ebe9b2eb9c01d1e310'),
    ('public.hr_hearth_burn(integer,text,uuid)', '5d53025804c355bb840d721474d70dca', 'dbfcb423223d65c9871e7cf83815f58e'),
    ('public.hr_company_wear_apply(uuid,integer[],jsonb,uuid)', '39b345350fb284551f993cec83829042', 'ed0a63b5c658d8f14d9c1d218e368dd2'),
    ('public.hr_companion_equip(integer,text,boolean)', '55731a95fed40b1e6bce9dd929060c2e', '2cd4299785e8ae4ef28222061eb07fa7'),
    ('public.hr_carry_over(integer,uuid,text,bigint,uuid)', '4e57e7427dcabcfd2f061f7907ab43cb', '8a1baf3db505dc136f93f980d44951b0'),
    ('public.hr_town_sinks_view(integer)', 'd55ac70981171f5f02db65022d5c18a1', 'a16568ddebbfb8e738672d9094cbf996'),
    ('public.hr_hunt_open_refusal(text,uuid,integer)', 'c1d14a7bb66062359f1e3d0bb2a5fefb', 'd01e601915d2634ec383b998dc485991'),
    ('public.hr_setup_gear_follow()', 'f326c9e0f869083688439732b2f6177e', '5d001ee7cc5073560ce95db6f23257ee'),
    ('public.hr_flame_temper_settle()', 'ad575f90c84d0b52fa78c8311b455729', 'f710407eaa0b2bddeedb0baa895cf44e'),
    ('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)', 'd798f158a54533ec6d3089f4f159db9a', 'e1966e59b8c82cd92a8613f5da9748a2'),
    ('public.hr_town_show(integer,text,bigint,uuid)', '3441d9687c54f578612822f55bdde891', '6be692d6a30e664338bf9f7462075788'),
    ('public.hr_scroll_use(integer,bigint)', '76112ef0753ba024dd8d352182ac0fae', '3a0988803dcc2bd0926b1dddc9e908cd')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = to_regprocedure(f.sig);
    if v_md5 is null then raise exception 'IN-TOWN: % is missing', f.sig; end if;
    continue when v_md5 = f.post or position('(2730-training-in-town.sql)' in v_def) > 0;   -- in already: a second apply changes nothing, a later file's edit included
    if v_md5 is distinct from f.pre then raise exception 'IN-TOWN: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_bank_move_many(integer,jsonb,uuid)',
       $o$  if v_s.id is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_piece_store(integer,uuid[],boolean)',
       $o$  if v_s.id is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_storage_chest_put(integer,text,text[],uuid[])',
       $o$  if v_s.id is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_imbue_apply(integer,text,text,bigint,uuid)',
       $o$  if v_s.id is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_loot_dispatch(integer,uuid)',
       $o$  if v_s.id is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_hunt_preset_save(integer,integer,text,uuid)',
       $o$  if v_s.id is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_item_give(integer,integer,text,bigint,uuid)',
       $o$  v_s := public.hr_hunt_lock(v_uid, v_lo);
  if v_s.id is not null then
$o$,
       $n$  v_s := public.hr_hunt_lock(v_uid, v_lo);
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_item_give(integer,integer,text,bigint,uuid)',
       $o$  v_s := public.hr_hunt_lock(v_uid, v_hi);
  if v_s.id is not null then
$o$,
       $n$  v_s := public.hr_hunt_lock(v_uid, v_hi);
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_item_give_many(integer,integer,jsonb,uuid)',
       $o$  v_s := public.hr_hunt_lock(v_uid, v_lo);
  if v_s.id is not null then
$o$,
       $n$  v_s := public.hr_hunt_lock(v_uid, v_lo);
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_item_give_many(integer,integer,jsonb,uuid)',
       $o$  v_s := public.hr_hunt_lock(v_uid, v_hi);
  if v_s.id is not null then
$o$,
       $n$  v_s := public.hr_hunt_lock(v_uid, v_hi);
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_store_buyback(integer,bigint,text,uuid)',
       $o$  if v_hunt.id is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_hunt.hunt_id) then
$n$),
      ('public.hr_piece_wear(integer,uuid,text,uuid)',
       $o$  if v_s.id is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_piece_wear(integer,uuid,text,uuid)',
       $o$  if v_st.active_kind <> 'idle' then
$o$,
       $n$  if v_st.active_kind <> 'idle' and v_s.id is null then
$n$),
      ('public.hr_chest_open(integer,text,text,integer,integer,uuid)',
       $o$  if v_s.id is not null then return$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then return$n$),
      ('public.hr_hunt_preset_delete(integer,integer,uuid)',
       $o$  if v_s.id is not null and v_s.preset = p_preset then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) and v_s.preset = p_preset then
$n$),
      ('public.hr_hunt_preset_apply(integer,integer,uuid)',
       $o$  if v_s.id is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
$n$),
      ('public.hr_hunt_preset_apply(integer,integer,uuid)',
       $o$  if v_st.active_kind <> 'idle' then
$o$,
       $n$  if v_st.active_kind <> 'idle' and v_s.id is null then
$n$),
      ('public.hr_hunt_preset_project(uuid,integer,integer)',
       $o$    'hunt_open', (s.id is not null and s.preset = p_preset),
$o$,
       $n$    -- IN-TOWN (2730-training-in-town.sql)
    'hunt_open', (public.hr_hunt_away(s.hunt_id) and s.preset = p_preset),
$n$),
      ('public.hr_hero_rename_quote(uuid,integer)',
       $o$  v_hunt := exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null);
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  v_hunt := public.hr_hunt_away_of(p_user, p_slot) is not null;
$n$),
      ('public.hr_party_join_for(uuid,integer,uuid)',
       $o$  if v_s.id is not null then return jsonb$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then return jsonb$n$),
      ('public.hr_party_join_bar(uuid,integer,uuid)',
       $o$  if exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null) then return 'hunt_open'; end if;
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away_of(p_user, p_slot) is not null then return 'hunt_open'; end if;
$n$),
      ('public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)',
       $o$      if (public.hr_hunt_lock(p_uid, p_slot)).id is not null then
$o$,
       $n$      -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
      if public.hr_hunt_away((public.hr_hunt_lock(p_uid, p_slot)).hunt_id) then
$n$),
      ('public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)',
       $o$      if (public.hr_hunt_lock(p_uid, p_slot)).id is not null then return$o$,
       $n$      if public.hr_hunt_away((public.hr_hunt_lock(p_uid, p_slot)).hunt_id) then return$n$),
      ('public.hr_party_seat_own(uuid,integer,integer)',
       $o$  if v_them.id is not null or (v_pid is null and v_self.id is not null) then
    if v_pid is null and v_self.id is null then$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_them.hunt_id) or (v_pid is null and public.hr_hunt_away(v_self.hunt_id)) then
    if v_pid is null and not public.hr_hunt_away(v_self.hunt_id) then$n$),
      ('public.hr_flame_stoke_set(jsonb,integer,uuid)',
       $o$where s.user_id = v_uid and s.ended_at is null order by s.slot limit 1;$o$,
       $n$where s.user_id = v_uid and s.ended_at is null
     and public.hr_hunt_away(s.hunt_id)   -- IN-TOWN (2730-training-in-town.sql)
   order by s.slot limit 1;$n$),
      ('public.hr_hearth_burn(integer,text,uuid)',
       $o$  if v_hunt is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_hunt) then
$n$),
      ('public.hr_company_wear_apply(uuid,integer[],jsonb,uuid)',
       $o$    if v_kind = 'idle' and v_s.id is null then v_free$o$,
       $n$    -- IN-TOWN (2730-training-in-town.sql): a training hero is dressed too (its pay is the time, whatever it wears)
    if (v_kind = 'idle' and v_s.id is null) or (v_s.id is not null and not public.hr_hunt_away(v_s.hunt_id)) then v_free$n$),
      ('public.hr_companion_equip(integer,text,boolean)',
       $o$  if exists (select 1 from public.hunt_sessions s where s.user_id = v_uid and s.slot = p_slot and s.ended_at is null) then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away_of(v_uid, p_slot) is not null then
$n$),
      ('public.hr_companion_equip(integer,text,boolean)',
       $o$  if v_st.active_kind <> 'idle' and now() - v_st.accrued_to >= c_collect_grace then
$o$,
       $n$  if v_st.active_kind <> 'idle' and not public.hr_trains(v_uid, p_slot) and now() - v_st.accrued_to >= c_collect_grace then
$n$),
      ('public.hr_carry_over(integer,uuid,text,bigint,uuid)',
       $o$  if v_st.active_kind <> 'idle' or exists (select 1 from public.trade_jobs t$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if (v_st.active_kind <> 'idle' and not public.hr_trains(v_uid, p_slot)) or exists (select 1 from public.trade_jobs t$n$),
      ('public.hr_town_sinks_view(integer)',
       $o$    'hunting', exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null),
$o$,
       $n$    'hunting', public.hr_hunt_away_of(v_uid, p_slot) is not null,   -- IN-TOWN (2730-training-in-town.sql)
$n$),
      ('public.hr_hunt_open_refusal(text,uuid,integer)',
       $o$  if v_s is null then return null; end if;
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if v_s is null or not public.hr_hunt_away(v_h) then return null; end if;
$n$),
      ('public.hr_setup_gear_follow()',
       $o$  perform public.hr_setup_gear_write(new.user_id, new.slot);
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a training hero changes gear as one in town does, and no equip in town writes a setup
  if not public.hr_hunt_away(new.hunt_id) then return null; end if;
  perform public.hr_setup_gear_write(new.user_id, new.slot);
$n$),
      ('public.hr_flame_temper_settle()',
       $o$  if v_ms <= 0 then return null; end if;
$o$,
       $n$  if v_ms <= 0 then return null; end if;
  -- IN-TOWN (2730-training-in-town.sql): training is no hunted time (its pay reads no imbuement), so an imbuement put on or taken off there neither runs nor saves an hour
  if not public.hr_hunt_away(new.hunt_id) then return null; end if;
$n$),
      ('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
       $o$  if p_bag is null then p_bag := '[]'::jsonb; end if;
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a training session plays no supply, so its hero's bag keeps them all, whatever pack a door names
  if p_bag is null or not public.hr_hunt_away(p_hunt) then p_bag := '[]'::jsonb; end if;
$n$),
      ('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
       $o$  if exists (select 1 from public.account_bank b join public.hr_hunt_supplies q$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): training uses no supply, so none leaves Storage for it
  if public.hr_hunt_away(p_hunt) and exists (select 1 from public.account_bank b join public.hr_hunt_supplies q$n$),
      ('public.hr_town_show(integer,text,bigint,uuid)',
       $o$  if v_hunt is not null then
$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_hunt) then
$n$),
      ('public.hr_scroll_use(integer,bigint)',
       $o$  if public.hr_playing(v_uid, p_slot) then return$o$,
       $n$  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_playing(v_uid, p_slot) and not public.hr_trains(v_uid, p_slot) then return$n$)) s(sig, was, now) where s.sig = f.sig loop
      if length(v_def) - length(replace(v_def, r.was, '')) <> length(r.was) then raise exception 'IN-TOWN: % does not hold the edited lines exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure(f.sig);
    if v_md5 is distinct from f.post then raise exception 'IN-TOWN: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000000273001';
  v jsonb; v_role text; v_yard uuid; v_hunt text; v_purse bigint; v_i int;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_hunt_away_of(uuid,integer)', 'execute') or has_function_privilege(v_role, 'public.hr_trains(uuid,integer)', 'execute')
       or has_function_privilege(v_role, 'public.hr_hunt_away(text)', 'execute') then raise exception 'in-town §4: % reaches an internal function', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'in-town probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'in-town §4: hr_create_character refused: %', v - 'envelope'; end if;
    update public.player_state set level_xp = public.hr_char_xp_for_level(20) where user_id = c_u and slot = 0;
    perform public.hr_purse_move(c_u, 100000 - public.hr_purse_of(c_u), 0);
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, 'cooked_shrimp', 7)
      on conflict (user_id, slot, item_id) do update set qty = 7;
    v := public.hr_training_start(0, 'melee', 'yard', (public.hr_training_quote(c_u, 0, 'melee', 'yard')->>'price')::bigint, gen_random_uuid());
    v_yard := (v->>'session_id')::uuid; v_purse := public.hr_purse_of(c_u);
    if v_yard is null then raise exception 'in-town §4: the yard refused: %', v; end if;
    -- (1) the start packed nothing; the hero is in town, and in training
    if exists (select 1 from public.hunt_bag where session_id = v_yard) or (select qty from public.player_inventory where user_id = c_u and slot = 0 and item_id = 'cooked_shrimp') is distinct from 7 then
      raise exception 'in-town §4: a training start packed the hero''s supplies'; end if;
    if public.hr_hunt_away_of(c_u, 0) is not null or not public.hr_trains(c_u, 0) or public.hr_hunt_open_refusal('probe', c_u, 0) is not null then
      raise exception 'in-town §4: a hero in training reads as out hunting'; end if;
    -- (2) a move to Storage and back moves the stack once each way, and nothing else
    for v_i in 0 .. 1 loop
      delete from public.hr_rate_counters where user_id = c_u;
      v := public.hr_bank_move_many(0, jsonb_build_array(jsonb_build_object('item', 'cooked_shrimp', 'dir', (array['deposit', 'withdraw'])[v_i + 1])), gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true'
         or coalesce((select qty from public.player_inventory where user_id = c_u and slot = 0 and item_id = 'cooked_shrimp'), 0) <> 7 * v_i
         or coalesce((select sum(qty) from public.account_bank where user_id = c_u and item_id = 'cooked_shrimp'), 0) <> 7 * (1 - v_i) then
        raise exception 'in-town §4: Storage in training answered %', v - 'envelope'; end if;
    end loop;
    if public.hr_purse_of(c_u) <> v_purse or not exists (select 1 from public.hunt_sessions where id = v_yard and ended_at is null) then
      raise exception 'in-town §4: a Storage move touched the session or the purse'; end if;
    -- (3) control: the same hero out hunting is refused as before
    delete from public.hunt_sessions where id = v_yard;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id) order by g.hunt_id limit 1;
    perform public.hr_hunt_open_session(c_u, 0, v_hunt, null, 0, null, null, now(), 0);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_bank_move_many(0, '[{"item": "cooked_shrimp", "dir": "deposit"}]'::jsonb, gen_random_uuid());
    if v->>'error' is distinct from 'hunt_open' or public.hr_hunt_away_of(c_u, 0) is null or public.hr_trains(c_u, 0)
       or public.hr_hunt_open_refusal('probe', c_u, 0)->>'error' is distinct from 'hunt_open' then
      raise exception 'in-town §4: a hunting hero reached Storage: %', v - 'envelope'; end if;
    raise exception using errcode = 'HR540', message = 'in-town §4 complete - rolling back';
  exception when sqlstate 'HR540' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.hunt_sessions where user_id = c_u) then raise exception 'in-town §4: the probe leaked a row'; end if;
end $chk$;
