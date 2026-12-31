-- ═════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3641-first-rat-king-rare.sql — AN ACCOUNT'S FIRST RAT KING IN THE SEWER ALWAYS DROPS A RARE (Tyler, 2026-12-30: "shouldn't we
-- just make that the first Rare drop and make it always happen?").
--
-- STATUS: supabase/migration-notes/3641-first-rat-king-rare.sql.json (STAGED).
-- ORDER: the sequence in this file's name; it widens the key 3603 last wrote (account_kits) and writes no function of another file. Before Salvage or after it.
--
-- WHY: his first win card listed Bones. The Trait roll gives a new party its first Rare when the dice say so, often after the player has gone.
-- WHAT IT DOES: hr_first_rat_king_rare(), AFTER INSERT OR UPDATE on player_progress for the one counter ev:kill_monster:rat_king, inside the settle that
--   counted his fall. ONCE AN ACCOUNT, EVER: account_kits 'first_rat_king', whose primary key is the once.
--   THE PIECE  a Rare for the legs with Sluice Rush, rank I, at the ground's own gear level: every hero starts with bare legs, any weapon's damage counts for
--              it, so somebody in the party can put it on at once and it beats what is there. Every number is the catalogue's (hr_piece_*), none is typed.
--   THE HERO   one of the account's heroes in that hunt: the barest legs first, then who deals the most (melee, ranger, javelin, mage, tank, healer), then the
--              hero whose kill was counted. The base is the weight that hero wears.
--   IT LANDS OPEN, so the win card names it; it is journalled and told like any Rare (player_ledger, the hunt's rare_drop event).
--   IT CANNOT BE GIVEN to a friend in the party (no seats): a new account would hand its free Rare over, account after account. Worn, sold or listed as any other.
-- WHAT IT DOES NOT MOVE: the Trait roll. No die, no pity and no chance changes; a Rare his kill rolls by itself lands beside it. It counts as one of the
--   ground's finds (rare_rounds), so the next Rare there is another item, as after any find.
-- ACCOUNTS THAT BEAT HIM BEFORE: one that has found a Rare is marked here and gets none. One that never has gets it with its next win.
-- SWITCH: hr_flags 'first_rat_king_rare'. Off, it stops at once and takes nothing back.
-- WHAT A PLAYER CAN FORGE: nothing. No client call and no argument. The counter is the settle's.
-- A FAULT never stops a settle: it is recorded, nothing is marked, and his next fall tries again.
-- COST: one primary key read in a settle where he fell. EDGE-ORDER: either, no engine change.
-- REVERSIBLE: drop the trigger and the function, delete the flag. Pieces already found stay.
-- ═════════════════════════════════════════════════════════════════════════
do $mig$
begin
  if to_regclass('public.trait_pieces') is null or to_regclass('public.rare_rounds') is null or to_regclass('public.trait_piece_seats') is null
     or not exists (select 1 from pg_constraint c where c.conname = 'account_kits_grant_key_check' and pg_get_constraintdef(c.oid) like '%return%') then
    raise exception 'PRECONDITION: 3603-first-return.sql and the chain under it first'; end if;
end $mig$;

insert into public.hr_flags (key, enabled, note) values
  ('first_rat_king_rare', true, '3641: an account''s first Rat King in The Sewer always drops a Rare one of its heroes can wear')
on conflict (key) do nothing;

alter table public.account_kits drop constraint if exists account_kits_grant_key_check;
alter table public.account_kits add constraint account_kits_grant_key_check check (grant_key ~ '^(account|recruits|first_rat_king|ready:(bar|talents)|(hero|return):[0-5])$');

-- the accounts that beat him before this file and have found a Rare: none is owed. A second apply marks no one new: the trigger is on by then.
insert into public.account_kits (user_id, grant_key, slot, set_id)
select distinct on (p.user_id) p.user_id, 'first_rat_king', p.slot, null
  from public.player_progress p
 where not exists (select 1 from pg_trigger t where t.tgrelid = 'public.player_progress'::regclass and t.tgname = 'hr_first_rat_king_rare')
   and p.kind = 'stat' and p.key = 'ev:kill_monster:rat_king' and p.period_key = '' and p.value > 0
   and (exists (select 1 from public.trait_pieces t where t.user_id = p.user_id)
     or exists (select 1 from public.rare_rounds r where r.user_id = p.user_id)
     or exists (select 1 from public.player_progress l where l.user_id = p.user_id and l.kind = 'stat' and l.key = 'life:rares' and l.period_key = '' and l.value > 0))
 order by p.user_id, p.slot
on conflict (user_id, grant_key) do nothing;

create or replace function public.hr_first_rat_king_rare()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_ground constant text := 'millrace_sewer';
  c_trait  constant text := 'sluice_rush';
  s public.hunt_sessions%rowtype; h record; g public.hr_piece_grounds%rowtype;
  v_slot text; v_base text; v_step int; v_depth int; v_id uuid; v_at timestamptz := clock_timestamp(); v_traits jsonb; v_state text; v_msg text;
begin
  -- FIRST-RAT-KING (3641-first-rat-king-rare.sql)
  if exists (select 1 from public.account_kits k where k.user_id = new.user_id and k.grant_key = 'first_rat_king') then return null; end if;
  if not (public.hr_flag_on('first_rat_king_rare') and public.hr_flag_on('trait_drops') and public.hr_flag_on('trait_pieces')) then return null; end if;
  begin
    select * into s from public.hunt_sessions x where x.user_id = new.user_id and x.slot = new.slot order by x.entered_at desc limit 1;
    if s.id is null or s.hunt_id is distinct from c_ground or s.instance_id is null then return null; end if;
    insert into public.account_kits (user_id, grant_key, slot, set_id) values (new.user_id, 'first_rat_king', new.slot, null) on conflict (user_id, grant_key) do nothing;
    if not found then return null; end if;
    select t.slot into strict v_slot from public.hr_piece_traits t where t.trait_id = c_trait and t.source = c_ground;
    select * into strict g from public.hr_piece_grounds x where x.hunt_id = c_ground;
    select x.slot, x.id as session into strict h
      from public.hunt_sessions x
      left join public.player_equipment e on e.user_id = x.user_id and e.slot = x.slot and e.equip_slot = v_slot
      left join public.hr_item_levels l on l.item_id = e.item_id
      left join public.hr_hunt_weapon_roles r on r.weapon_type = public.hr_hunt_weapon_of(x.user_id, x.slot)
     where x.user_id = new.user_id and x.instance_id = s.instance_id and (x.id = s.id or x.ended_at is null)
     order by case when e.item_id is null then -1 else coalesce(l.item_level, 0) end,
              coalesce(array_position(array['melee_dps', 'ranger', 'skirmisher', 'mage', 'tank', 'healer'], r.roles[1]), 9), x.slot <> new.slot, x.slot limit 1;
    -- the weight its body armor is, else whatever armor it wears, else the first of the ground's own
    select b.item_id into strict v_base from public.hr_piece_bases b join public.hr_items i on i.item_id = b.item_id
     where b.hunt_id = c_ground and b.slot = v_slot
     order by i.armour_weight is not distinct from (select w.armour_weight from public.player_equipment e join public.hr_items w on w.item_id = e.item_id
                where e.user_id = new.user_id and e.slot = h.slot and w.armour_weight is not null
                order by e.equip_slot = 'body' desc, e.equip_slot limit 1) desc, b.item_id limit 1;
    v_step := coalesce((select i.danger from public.hunt_instances i where i.id = s.instance_id), 0);
    v_depth := coalesce((select max(d.depth) from public.hr_piece_depths d where d.hunt_id = c_ground and d.step_from <= v_step), 1);
    v_traits := jsonb_build_array(jsonb_build_object('id', c_trait, 'rank', 1));
    -- kill_unit 0 is no monster's, so this row never stands where a rolled piece of the same kill does (trait_pieces_kill_once)
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
      values (new.user_id, h.slot, v_base, v_slot, g.gear_level, 'rare', v_traits, c_ground, v_step, v_depth, s.instance_id, h.session, 0, floor(extract(epoch from v_at) * 1000)::bigint)
      returning id into v_id;
    update public.trait_pieces set unopened = false where id = v_id and unopened;
    -- the insert seated every other account in this hunt for a give (1267); this one is given to nobody
    delete from public.trait_piece_seats x where x.piece_id = v_id;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta, session_id)
      values (new.user_id, h.slot, 'trait', 'trait_piece', v_base, jsonb_build_object('reason', 'first_rat_king', 'piece', v_id, 'rarity', 'rare', 'traits', v_traits, 'ground', c_ground,
        'step', v_step, 'depth', v_depth, 'kill', 0, 'at_ms', floor(extract(epoch from v_at) * 1000)::bigint, 'instance', s.instance_id), h.session);
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (h.session, new.user_id, h.slot, 'rare_drop', v_at, jsonb_build_object('item', v_base, 'piece', v_id, 'rarity', 'rare'));
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_msg = message_text;
    perform public.hr_record_rejection(new.user_id, new.slot, 'first_rat_king', 'no_piece', jsonb_build_object('sqlstate', v_state, 'message', left(v_msg, 200)), 1);
  end;
  return null;
end $fn$;
revoke execute on function public.hr_first_rat_king_rare() from public, anon, authenticated, service_role;

do $mig$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.player_progress'::regclass and tgname = 'hr_first_rat_king_rare') then
    create trigger hr_first_rat_king_rare after insert or update of value on public.player_progress for each row
      when (new.kind = 'stat' and new.key = 'ev:kill_monster:rat_king' and new.period_key = '' and new.value > 0) execute function public.hr_first_rat_king_rare(); end if;
end $mig$;

-- ── SELF-CHECK (executed; every probe row rolled back) ────────────────────
-- (a) a party's first Rat King: one Rare, open, journalled, told, with no seats even beside a friend's hero, for the damage dealer whose legs are bare, in its own armor's weight; pity stands
-- still; a second fall and another hero's first give nothing. (b) a party with nobody but healers and a tank still gets one. (c) covered legs yield to bare ones.
-- (d) nothing: elsewhere, with the switch off, for a marked account; an old counter that grows pays an account that is not marked. (e) a fault marks nothing and
-- stops nothing. (f) nobody but the server may run it.
do $chk$
declare
  v_u uuid; v_i uuid; v_case text; v_sets text[]; v_n int := 0; v jsonb; r record; v_slot int; v_want int; v_name text; v_weight text; v_friend uuid; v_pity bigint; k int;
begin
  begin
    for v_case, v_sets, v_want in values
      ('party', array['tank', 'healer', 'mage', 'dual_axes'], 3), ('bow', array['ranger', 'tank', 'healer', 'mage'], 0), ('none', array['healer', 'tank', 'healer', 'healer'], 1),
      ('covered', array['dual_axes', 'mage', 'healer', 'tank'], 1), ('elsewhere', array['dual_axes'], null), ('off', array['dual_axes'], null),
      ('marked', array['dual_axes'], null), ('old', array['dual_axes'], 0), ('fault', array['dual_axes'], null)
    loop
      v_n := v_n + 1; v_u := gen_random_uuid(); v_i := gen_random_uuid();
      insert into auth.users (id) values (v_u);
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '3641 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_i, 'millrace_sewer', 'party', now(), now());
      for v_slot in 0 .. cardinality(v_sets) - 1 loop
        if v_slot = 0 then
          v := public.hr_create_character__as(0, v_sets[1]);
          if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY(%): the hero answered %', v_case, v; end if;
        else
          insert into public.player_state (user_id, slot) values (v_u, v_slot);
          insert into public.player_equipment (user_id, slot, equip_slot, item_id)
            select v_u, v_slot, x.equip_slot, l.item_id from public.hr_start_kit_lines l join public.hr_item_slots x on x.item_id = l.item_id
             where l.set_id = v_sets[v_slot + 1] and x.equip_slot in ('weapon', 'shield') on conflict do nothing;
          insert into public.player_equipment (user_id, slot, equip_slot, item_id)
            values (v_u, v_slot, 'body', case when v_sets[v_slot + 1] in ('tank', 'dual_axes') then 'bronze_platebody' else 'apprentice_body' end) on conflict do nothing;
        end if;
        insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, hunt_from, settled_to, next_swing_at) values (v_u, v_slot, case v_case when 'elsewhere' then 'wickstead' else 'millrace_sewer' end, v_i, v_slot, now(), now(), now());
        if v_case = 'party' then insert into public.hero_pity (user_id, slot, rarity, misses) values (v_u, v_slot, 'rare', 77) on conflict (user_id, slot, rarity) do update set misses = 77; end if;
      end loop;
      -- a friend's hero in the same hunt: the account a give would go to
      if v_case in ('old', 'none') then
        v_friend := gen_random_uuid();
        insert into auth.users (id) values (v_friend);
        insert into public.player_state (user_id, slot) values (v_friend, 0);
        insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, seat, hunt_from, settled_to, next_swing_at) values (v_friend, 0, 'millrace_sewer', v_i, cardinality(v_sets), now(), now(), now()); end if;
      if v_case = 'covered' then insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (v_u, 0, 'pants', 'iron_platelegs') on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id; end if;
      if v_case = 'off' then update public.hr_flags set enabled = false where key = 'first_rat_king_rare'; end if;
      if v_case = 'marked' then insert into public.account_kits (user_id, grant_key, slot) values (v_u, 'first_rat_king', 0); end if;
      if v_case = 'fault' then delete from public.hr_piece_bases where hunt_id = 'millrace_sewer' and slot = 'pants'; end if;
      if v_case = 'old' then
        alter table public.player_progress disable trigger hr_first_rat_king_rare;
        insert into public.player_progress (user_id, slot, kind, key, value) values (v_u, 0, 'stat', 'ev:kill_monster:rat_king', 5);
        alter table public.player_progress enable trigger hr_first_rat_king_rare; end if;
      insert into public.player_progress as p (user_id, slot, kind, key, value) values (v_u, 0, 'stat', 'ev:kill_monster:rat_king', 1)
        on conflict (user_id, slot, kind, key, period_key) do update set value = p.value + excluded.value;
      if v_case = 'off' then update public.hr_flags set enabled = true where key = 'first_rat_king_rare'; end if;
      if not exists (select 1 from public.player_progress p where p.user_id = v_u and p.key = 'ev:kill_monster:rat_king') then raise exception 'VERIFY(%): the kill was not counted', v_case; end if;
      if v_want is null then
        if exists (select 1 from public.trait_pieces t where t.user_id = v_u) then raise exception 'VERIFY(%): a Rare it should not have', v_case; end if;
        if v_case <> 'marked' and exists (select 1 from public.account_kits a where a.user_id = v_u and a.grant_key = 'first_rat_king') then raise exception 'VERIFY(%): marked with nothing given', v_case; end if;
        continue;
      end if;
      select t.*, i.armour_weight as weight into strict r from public.trait_pieces t join public.hr_items i on i.item_id = t.base where t.user_id = v_u;
      select w.armour_weight into v_weight from public.player_equipment e join public.hr_items w on w.item_id = e.item_id where e.user_id = v_u and e.slot = v_want and e.equip_slot = 'body';
      if r.found_slot <> v_want or r.slot <> 'pants' or r.rarity <> 'rare' or r.unopened or r.session_id is null or r.weight is distinct from v_weight then raise exception 'VERIFY(%): the piece is %, not hero %''s in %', v_case, to_jsonb(r), v_want, v_weight; end if;
      if exists (select 1 from public.trait_piece_seats x where x.piece_id = r.id) then raise exception 'VERIFY(%): it can be given', v_case; end if;
      if (select count(*) from public.player_ledger l where l.user_id = v_u and l.kind = 'trait' and l.meta->>'piece' = r.id::text and coalesce(l.gold, 0) = 0) <> 1
         or (select count(*) from public.hunt_session_events e where e.session_id = r.session_id and e.type = 'rare_drop' and e.data->>'piece' = r.id::text) <> 1 then raise exception 'VERIFY(%): not journalled and told once', v_case; end if;
      -- again, and by every other hero
      for k in 0 .. cardinality(v_sets) - 1 loop
        insert into public.player_progress as p (user_id, slot, kind, key, value) values (v_u, k, 'stat', 'ev:kill_monster:rat_king', 1)
          on conflict (user_id, slot, kind, key, period_key) do update set value = p.value + excluded.value;
      end loop;
      if (select count(*) from public.trait_pieces t where t.user_id = v_u) <> 1 then raise exception 'VERIFY(%): more than one', v_case; end if;
      if v_case = 'party' and exists (select 1 from public.hero_pity h where h.user_id = v_u and h.rarity = 'rare' and h.misses <> 77) then raise exception 'VERIFY: pity moved'; end if;
    end loop;
    raise exception using errcode = 'HR364', message = '3641 complete - rolling back';
  exception when sqlstate 'HR364' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  foreach v_name in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_name, 'public.hr_first_rat_king_rare()', 'execute') then raise exception 'VERIFY: % may run it', v_name; end if;
  end loop;
end $chk$;
