-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3186-hearth-spare-bones.sql — AUTO-BURN TAKES THE BONES AN ACCOUNT DOES NOT KEEP, WHEN A HUNT BEGINS (Tyler 2026-12-26,
--   "Burn above an amount I keep": 14 of 15 active accounts stood on Keep Full with a low fire and thousands of Bones).
--
-- STATUS: supabase/migration-notes/3186-hearth-spare-bones.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3185 (the stoke rule's burn_bones and keep_bones). EDGE: none (the engine reads none of it). CLIENT: after this file.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY AT THE START. Bones are a trade's material, so a hunt never burns them as they drop (1157). A hunt's Luck is the fire's as it begins,
--   frozen (1074), so that is the one moment a Bone on the fire is worth anything, and each start needs at most one fire of them.
-- THE RULE. Held = Storage plus every bag of the account. Spare = held less keep_bones. When a hunt session opens (never training), spare Bones go on
--   the fire up to the Auto-Burn mark, from the bags of the heroes in town first, then Storage; the session then freezes the Luck of the fed fire.
--   Off burns none. A locked stack, a bag on a hunt and anything another write holds are left alone.
-- NOBODY LOSES A BONE THEY HELD: every account from before this file keeps what it held that day (rounded up to 100, at least the start's 1,000).
--
-- CONCURRENCY. The starting hero's lock is held (hr_hunt_enter_for). The purse row, the fire's row and the account's Storage key are TRIED, five
--   times 40 ms apart, never waited for: a start may hold other seats' locks, and a settle of the same account holds purse then fire. None free: nothing
--   burns and the hunt begins on the fire as it is. The purse is taken for that order alone. Another hero's key is tried the same way, once.
-- IDEMPOTENCY. Inside the start's transaction, whose own key replays: a start that is refused or replayed burns nothing.
-- JOURNAL. One player_ledger row a burn, the hand burn's own form (kind shop, intent flame_burn:bones:<units>, meta.units), so the Hearthrise counts it
--   as fuel (1613); meta says from which bags and how many from Storage. hunt_flame.burned and units carry it for the Hunt Report.
-- COST. Every start reads the fire and the Bones held (one index row each); only a start that burns takes the locks. No settle runs any of it.
-- splices: public.hr_flame_stoke_set(jsonb,integer,uuid)
-- REVERSIBLE: restate 1074's hr_flame_session_freeze and 1250's hr_flame_view, take the SPARE-BONES lines out of hr_flame_stoke_set, drop hr_flame_spare_bones. The two parts of the rule can stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $pre$
declare r record; v_md5 text;
begin
  if to_regprocedure('public.hr_flame_stoke_clamp(jsonb)') is null or not (public.hr_flame_stoke_clamp('{"keep":"full"}'::jsonb) ? 'keep_bones') then
    raise exception 'PRECONDITION: 3185-spare-bones-flame-temper-catalogue.generated.sql first (the rule has no keep_bones)'; end if;
  if not exists (select 1 from public.hr_flame_fuel where item_id = 'bones') then raise exception 'PRECONDITION: Bones are not on the fire''s fuel list'; end if;
  for r in select * from (values ('public.hr_flame_session_freeze()', '1571b3d89f6cf69c339ecfcb7d96f124'), ('public.hr_flame_view(uuid,integer)', '0cad84b530eacc3752ed8d790a583c23')) x(sig, pre) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = r.sig::regprocedure;
    if v_md5 is distinct from r.pre and position('SPARE-BONES' in (select p.prosrc from pg_proc p where p.oid = r.sig::regprocedure)) = 0 then
      raise exception 'SPARE-BONES: % is not the body this file restates (md5 %); re-derive', r.sig, v_md5; end if;
  end loop;
end $pre$;

-- ── §1 THE BURN ──
create or replace function public.hr_flame_spare_bones(p_user uuid, p_slot int, p_session uuid)
returns bigint language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_item constant text := 'bones';
  f public.company_flame%rowtype; v_rule jsonb; v_pm int; v_lift bigint; v_held bigint; v_keep bigint; v_band int; v_top int;
  v_bags jsonb := '{}'::jsonb; v_reach bigint := 0; v_store bigint := 0; v_n bigint; v_left bigint; v_b jsonb; v_units bigint; v_took jsonb := '{}'::jsonb;
  v_ok boolean := false; r record;
begin
  -- SPARE-BONES (3186-hearth-spare-bones.sql): src/core/inner-flame.js burnSpare. Called by hr_flame_session_freeze alone, inside a start that holds this
  -- hero's lock. Answers the Bones burned.
  select * into f from public.company_flame where user_id = p_user;
  v_rule := public.hr_flame_stoke_clamp(coalesce(f.stoke, '{"keep": "full"}'::jsonb));
  if v_rule is null or not (v_rule->>'burn_bones')::boolean then return 0; end if;
  select coalesce((x.keeps->>(v_rule->>'keep'))::int, 0) into v_pm from public.hr_flame_rules x where x.id = 1;
  v_keep := (v_rule->>'keep_bones')::bigint;
  v_held := coalesce((select b.qty from public.account_bank b where b.user_id = p_user and b.item_id = c_item), 0)
          + coalesce((select sum(i.qty) from public.player_inventory i where i.user_id = p_user and i.item_id = c_item), 0);
  if v_pm = 0 or v_held <= v_keep
     -- within a tenth of a point of the mark is at it: no journal row for a Bone or two
     or coalesce(f.height_mpts, 0) + 100 > floor(public.hr_flame_room_mpts(coalesce(f.flame_level, 1))::numeric * v_pm / 1000) then return 0; end if;
  select band into v_band from public.hr_flame_fuel where item_id = c_item;
  if v_band is null then return 0; end if;

  -- THE LOCKS, tried and never waited for (the header): purse, fire, Storage
  insert into public.company_flame (user_id) values (p_user) on conflict (user_id) do nothing;
  insert into public.account_wallet (user_id) values (p_user) on conflict (user_id) do nothing;
  for i in 1 .. 5 loop
    perform 1 from public.account_wallet where user_id = p_user for update skip locked;
    if found then
      select * into f from public.company_flame where user_id = p_user for update skip locked;
      if found and pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0)) then v_ok := true; exit; end if;
    end if;
    perform pg_sleep(0.04);
  end loop;
  if not v_ok then return 0; end if;

  -- WHAT IS HELD AND WHAT CAN BE REACHED, read again under them
  v_rule := public.hr_flame_stoke_clamp(coalesce(f.stoke, '{"keep": "full"}'::jsonb));
  if not (v_rule->>'burn_bones')::boolean then return 0; end if;
  select coalesce((x.keeps->>(v_rule->>'keep'))::int, 0) into v_pm from public.hr_flame_rules x where x.id = 1;
  v_keep := (v_rule->>'keep_bones')::bigint;
  for r in select i.slot from public.player_inventory i where i.user_id = p_user and i.item_id = c_item and i.qty > 0
            order by (i.slot <> p_slot), i.slot loop
    continue when public.hr_item_locked(p_user, r.slot, c_item);
    if r.slot <> p_slot then
      continue when not pg_try_advisory_xact_lock(hashtextextended(p_user::text || ':' || r.slot::text, 0));
      perform 1 from public.player_state where user_id = p_user and slot = r.slot for update skip locked;
      continue when not found;
      continue when exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = r.slot and h.ended_at is null);
    end if;
    select i.qty into v_n from public.player_inventory i where i.user_id = p_user and i.slot = r.slot and i.item_id = c_item for update skip locked;
    continue when not found or v_n <= 0;
    v_bags := v_bags || jsonb_build_object(r.slot::text, v_n);
    v_reach := v_reach + v_n;
  end loop;
  select b.qty into v_store from public.account_bank b where b.user_id = p_user and b.item_id = c_item for update skip locked;
  v_store := coalesce(v_store, 0);
  v_reach := v_reach + v_store;
  v_held := coalesce((select b.qty from public.account_bank b where b.user_id = p_user and b.item_id = c_item), 0)
          + coalesce((select sum(i.qty) from public.player_inventory i where i.user_id = p_user and i.item_id = c_item), 0);
  v_n := least(v_reach, v_held - v_keep);
  if v_n <= 0 then return 0; end if;

  -- THE BURN up to the Auto-Burn mark: the fire lifted by room - mark, as the hunt's own walk does
  v_top := public.hr_flame_top_of(p_user);
  v_lift := public.hr_flame_room_mpts(f.flame_level) - floor(public.hr_flame_room_mpts(f.flame_level)::numeric * v_pm / 1000)::bigint;
  v_b := public.hr_flame_burn_units(f.height_mpts + v_lift, f.flame_level, v_n, v_band, v_top);
  v_units := (v_b->>'units')::bigint;
  if v_units < 1 then return 0; end if;

  v_left := v_units;
  for r in select b.key::int as slot, b.value::bigint as qty from jsonb_each_text(v_bags) b order by (b.key::int <> p_slot), b.key::int loop
    exit when v_left <= 0;
    v_n := least(v_left, r.qty);
    if v_n = r.qty then delete from public.player_inventory where user_id = p_user and slot = r.slot and item_id = c_item;
    else update public.player_inventory set qty = qty - v_n where user_id = p_user and slot = r.slot and item_id = c_item; end if;
    if r.slot <> p_slot then update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = r.slot; end if;
    v_took := v_took || jsonb_build_object(r.slot::text, v_n);
    v_left := v_left - v_n;
  end loop;
  if v_left > 0 then
    if v_left = v_store then delete from public.account_bank where user_id = p_user and item_id = c_item;
    else update public.account_bank set qty = qty - v_left, updated_at = now() where user_id = p_user and item_id = c_item; end if;
  end if;
  update public.company_flame set height_mpts = f.height_mpts + (v_b->>'mpts')::bigint, updated_at = now() where user_id = p_user;
  insert into public.player_ledger (user_id, slot, kind, intent, qty, meta, session_id)
    values (p_user, p_slot, 'shop', 'flame_burn:' || c_item || ':' || v_units, -v_units,
            jsonb_build_object('reason', 'flame_burn', 'by', 'hunt_start', 'item', c_item, 'units', v_units, 'band', v_band, 'top', v_top, 'kept', v_keep,
                               'bags', v_took, 'storage', v_left, 'points_mpts', (v_b->>'mpts')::bigint, 'height_before', f.height_mpts,
                               'height_after', f.height_mpts + (v_b->>'mpts')::bigint), p_session);
  return v_units;
end $fn$;
comment on function public.hr_flame_spare_bones(uuid, integer, uuid) is '3186-hearth-spare-bones.sql: burns the Bones over the account''s keep_bones up to its Auto-Burn mark as a hunt begins. Called by hr_flame_session_freeze only.';
do $g$ declare v_role text; begin
  revoke all on function public.hr_flame_spare_bones(uuid, integer, uuid) from public;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_flame_spare_bones(uuid, integer, uuid) from %I', v_role); end if;
  end loop;
end $g$;

-- ── §2 THE FREEZE, RESTATED WHOLE (1074's + the burn before the Luck is read) ──
create or replace function public.hr_flame_session_freeze()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_n bigint := 0;
begin
  -- INNER-FLAME (1074-inner-flame-luck.sql): a hunt session rolls its Rares at the luck of its company's fire as it began, and its fuel
  -- reads the company's top Level as it began. Dark: nothing is frozen and the hunt rolls at no luck.
  -- SPARE-BONES (3186-hearth-spare-bones.sql): the account's spare Bones feed the fire first (never for training, which rolls nothing).
  if not public.hr_flag_on('inner_flame') then return null; end if;
  if new.ended_at is null and public.hr_hunt_away(new.hunt_id) then v_n := public.hr_flame_spare_bones(new.user_id, new.slot, new.id); end if;
  insert into public.hunt_flame (session_id, user_id, slot, luck_pm, top, units, burned)
    values (new.id, new.user_id, new.slot,
            public.hr_flame_luck_pm(coalesce((select f.height_mpts from public.company_flame f where f.user_id = new.user_id), 0)),
            public.hr_flame_top_of(new.user_id), v_n, case when v_n > 0 then jsonb_build_object('bones', v_n) else '{}'::jsonb end)
    on conflict (session_id) do nothing;
  return null;
end $fn$;

-- ── §3 THE SECTION `flame`, RESTATED WHOLE (1250's; the rule read through the clamp, so one stored before this file shows its two new parts) ──
create or replace function public.hr_flame_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare f public.company_flame%rowtype; v_l int; v_h bigint;
begin
  -- THE SECTION `flame` (1063-flame-temper.sql; 21 section 1.5): the account's flame as the server holds it. null while dark.
  -- INNER-FLAME (1074-inner-flame-luck.sql): `hunts`, the account's eight newest hunt sessions with the luck each rolls at and the Remains
  -- its walk burned (src/session/flame-sections.js, the return card's "Flame: burned 41 Remains · Rare chance +26%").
  -- FLAME-SELL-REST (1250-flame-sell-rest.sql): and the gold its settles' "Sell the rest" paid (`sold_gold`).
  -- SPARE-BONES (3186-hearth-spare-bones.sql): `stoke` carries burn_bones and keep_bones; a hunt's `units` count the Bones its start burned.
  if not public.hr_flag_on('inner_flame') then return null; end if;
  select * into f from public.company_flame where user_id = p_user;
  v_l := coalesce(f.flame_level, 1); v_h := coalesce(f.height_mpts, 0);
  return jsonb_build_object('level', v_l, 'points', coalesce(f.flame_points, 0), 'height', v_h, 'room', public.hr_flame_room_mpts(v_l),
                            'luck_pm', public.hr_flame_luck_pm(v_h), 'burn_ppm', public.hr_flame_decay_ppm(v_l),
                            'stoke', public.hr_flame_stoke_clamp(coalesce(f.stoke, '{"keep": "full"}'::jsonb)),
                            'fuel', (select jsonb_object_agg(item_id, band) from public.hr_flame_fuel),
                            'hunts', coalesce((select jsonb_agg(jsonb_build_object('session', x.session_id, 'slot', x.slot, 'luck_pm', x.luck_pm, 'units', x.units,
                                                                                   'sold_gold', x.sold_gold)
                                                                order by x.created_at desc, x.session_id)
                                                 from (select * from public.hunt_flame h where h.user_id = p_user order by h.created_at desc, h.session_id limit 8) x), '[]'::jsonb));
end $fn$;

-- ── §3a A RULE SENT WITHOUT THE TWO PARTS KEEPS THE STORED ONES (a page open from before this file: its next Auto-Burn press may not drop the amount) ──
do $splice$
declare v_sig regprocedure := 'public.hr_flame_stoke_set(jsonb,integer,uuid)'::regprocedure; v_def text; v_md5 text;
  v_old constant text := $o$  perform 1 from public.company_flame where user_id = v_uid for update;
$o$;
  v_new constant text := $n$  perform 1 from public.company_flame where user_id = v_uid for update;
  -- SPARE-BONES (3186-hearth-spare-bones.sql): a rule sent without burn_bones or keep_bones keeps the stored ones
  select public.hr_flame_stoke_clamp(coalesce((select jsonb_object_agg(k.key, k.value) from jsonb_each(c.stoke) k
                                                where k.key in ('burn_bones', 'keep_bones')), '{}'::jsonb) || p_rule) into v_rule
    from public.company_flame c where c.user_id = v_uid;
$n$;
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = v_sig;
  if position('SPARE-BONES' in v_def) > 0 then return; end if;
  if v_md5 <> '322db7398d7164ebe9b2eb9c01d1e310' or (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'SPARE-BONES: % is not the body this file splices (md5 %); re-derive', v_sig, v_md5; end if;
  execute replace(v_def, v_old, v_new);
end $splice$;

-- ── §3b EVERY ACCOUNT FROM BEFORE THE RULE KEEPS THE BONES IT HOLDS TODAY ──
do $mig$
declare r record; v_start bigint := (public.hr_flame_stoke_clamp('{"keep":"full"}'::jsonb)->>'keep_bones')::bigint;
begin
  for r in select h.user_id, (ceil(sum(h.qty) / 100.0) * 100)::bigint as qty
             from (select user_id, qty from public.account_bank where item_id = 'bones' union all select user_id, qty from public.player_inventory where item_id = 'bones') h
            group by h.user_id having sum(h.qty) > v_start order by h.user_id loop
    insert into public.company_flame (user_id) values (r.user_id) on conflict (user_id) do nothing;
    update public.company_flame c set stoke = public.hr_flame_stoke_clamp(coalesce(c.stoke, '{"keep": "full"}'::jsonb) || jsonb_build_object('keep_bones', r.qty))
     where c.user_id = r.user_id and not coalesce(c.stoke ? 'keep_bones', false);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK, executed and rolled back ──
do $chk$
declare v_u uuid := gen_random_uuid(); v_g text; v_s uuid; v_inst uuid; v_h bigint; v_n bigint; v_room bigint; v_luck int; v_r jsonb;
begin
  begin
    if not public.hr_flag_on('inner_flame') then raise exception 'ROLLBACK-OK'; end if;
    select g.hunt_id into v_g from public.hr_hunt_grounds g where public.hr_hunt_away(g.hunt_id) order by g.hunt_id limit 1;
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0), (v_u, 1), (v_u, 2);
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, 'bones', 30), (v_u, 1, 'bones', 40), (v_u, 2, 'bones', 50);
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (v_u, 2, 'bones', true) on conflict (user_id, slot, item_id) do update set locked = true;
    insert into public.account_bank (user_id, item_id, qty) values (v_u, 'bones', 880);
    -- (a) 1,000 held and 1,000 kept: a start burns none
    v_inst := gen_random_uuid();
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_inst, v_g, 'solo', now(), now());
    insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (v_u, 0, v_g, v_inst, now(), now(), now(), now()) returning id into v_s;
    if (select units from public.hunt_flame where session_id = v_s) is distinct from 0 or exists (select 1 from public.player_ledger where user_id = v_u and intent like 'flame\_burn%') then
      raise exception 'CHECK a: Bones the account keeps were burned'; end if;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s;
    -- (b) 850 kept: 150 burn, the bags in town first (30, 40), then Storage (80), the locked bag never; the hunt's Luck is the fed fire's
    update public.company_flame set stoke = public.hr_flame_stoke_clamp('{"keep":"full","keep_bones":850}'::jsonb) where user_id = v_u;
    if not found then insert into public.company_flame (user_id, stoke) values (v_u, public.hr_flame_stoke_clamp('{"keep":"full","keep_bones":850}'::jsonb)); end if;
    v_inst := gen_random_uuid();
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_inst, v_g, 'solo', now(), now());
    insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (v_u, 0, v_g, v_inst, now(), now(), now(), now()) returning id into v_s;
    select height_mpts into v_h from public.company_flame where user_id = v_u;
    select units, luck_pm into v_n, v_luck from public.hunt_flame where session_id = v_s;
    if v_n is distinct from 150 or v_luck is distinct from public.hr_flame_luck_pm(v_h) or v_h <= 0
       or (select qty from public.account_bank where user_id = v_u and item_id = 'bones') is distinct from 800
       or (select jsonb_object_agg(slot, qty) from public.player_inventory where user_id = v_u and item_id = 'bones') is distinct from '{"2": 50}'::jsonb
       or (select count(*) from public.player_ledger where user_id = v_u and intent = 'flame_burn:bones:150' and kind = 'shop' and qty = -150
             and public.hr_hearth_fire_remains(kind, intent, meta) = 150) <> 1 then
      raise exception 'CHECK b: % Bones burned (want 150), Storage %, bags %', v_n, (select qty from public.account_bank where user_id = v_u and item_id = 'bones'),
        (select jsonb_object_agg(slot, qty) from public.player_inventory where user_id = v_u and item_id = 'bones'); end if;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s;
    -- (c) plenty of Bones and none kept: the fire stops at its mark and the rest stay; at the mark a second start burns none
    update public.account_bank set qty = 50000 where user_id = v_u and item_id = 'bones';
    update public.company_flame set stoke = public.hr_flame_stoke_clamp('{"keep":"two_thirds","keep_bones":0}'::jsonb) where user_id = v_u;
    v_room := public.hr_flame_room_mpts((select flame_level from public.company_flame where user_id = v_u));
    v_n := public.hr_flame_spare_bones(v_u, 0, null);
    select height_mpts into v_h from public.company_flame where user_id = v_u;
    if v_n < 1 or v_h > v_room * 667 / 1000 or v_h < v_room * 667 / 1000 - 100 or public.hr_flame_spare_bones(v_u, 0, null) <> 0 then
      raise exception 'CHECK c: Keep 2/3 left the fire at % of %', v_h, v_room; end if;
    -- (d) turned off, or on Off, none burn
    update public.company_flame set height_mpts = 0, stoke = public.hr_flame_stoke_clamp('{"keep":"full","keep_bones":0,"burn_bones":false}'::jsonb) where user_id = v_u;
    if public.hr_flame_spare_bones(v_u, 0, null) <> 0 then raise exception 'CHECK d: Burn Spare Bones is off and Bones burned'; end if;
    update public.company_flame set stoke = public.hr_flame_stoke_clamp('{"keep":"off","keep_bones":0}'::jsonb) where user_id = v_u;
    if public.hr_flame_spare_bones(v_u, 0, null) <> 0 then raise exception 'CHECK d: Auto-Burn is Off and Bones burned'; end if;
    -- (f) a page from before this file presses Auto-Burn: the rule it sends names no amount, and the stored one stands
    update public.company_flame set stoke = public.hr_flame_stoke_clamp('{"keep":"full","keep_bones":7000,"burn_bones":false}'::jsonb) where user_id = v_u;
    perform set_config('request.jwt.claim.sub', v_u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
    v_r := public.hr_flame_stoke_set('{"keep":"two_thirds","own_first":true}'::jsonb, 0, gen_random_uuid());
    if (v_r->>'ok')::boolean is not true or v_r->'stoke' is distinct from (select stoke from public.company_flame where user_id = v_u)
       or v_r->'stoke' @> '{"keep":"two_thirds","keep_bones":7000,"burn_bones":false}'::jsonb is not true then
      raise exception 'CHECK f: an older page''s press answered %', v_r - 'envelope'; end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  if exists (select 1 from (select h.user_id, sum(h.qty) q from (select user_id, qty from public.account_bank where item_id = 'bones' union all
                             select user_id, qty from public.player_inventory where item_id = 'bones') h group by 1) x
              left join public.company_flame c on c.user_id = x.user_id
              where x.q > (public.hr_flame_stoke_clamp(coalesce(c.stoke, '{"keep": "full"}'::jsonb))->>'keep_bones')::bigint
                and not coalesce(c.stoke ? 'keep_bones', false)) then
    raise exception 'CHECK e: an account holds more Bones than it keeps and never set the amount'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
