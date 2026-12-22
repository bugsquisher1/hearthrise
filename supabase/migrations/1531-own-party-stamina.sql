-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1531-own-party-stamina.sql — THE STAMINA OF EVERY HERO THIS PLAYER OWNS, IN THE PARTY'S ROWS (owner, 2026-12-22, the new screens' missing numbers).
--
-- STATUS: supabase/migration-notes/1531-own-party-stamina.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-156.
-- ORDER: after 2027-04-26-party-stamina-truth.sql (the body it restates).
--
-- THE GAP. The Hunting HUD and the Hunts window draw a Stamina number for each hero of the party. The party rows said it only at 15 minutes or under
-- (`stamina_low_ms`), so a player's own hero that is not the one on screen drew a dash.
-- THE RULE. hr_hunt_party_view gains `stamina_ms` a member: the pool, for a hero of the account that is reading; null for anybody else's. The low
-- warning is unchanged and every seat still reads it. Nothing else in the body moves.
-- COST: no query for a hunting seat (its pool is read already); one hr_stamina_of for each of the reader's own seats in town. About 24 bytes a member.
-- EDGE: none.
-- REVERSIBLE: restate the image §0 names.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_hunt_party_view(uuid,integer)', 'c5a68bea662df4d9779f8755ad0baee0')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('OWN-STAMINA (1531-own-party-stamina.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE SECTION, restated whole ──
create or replace function public.hr_hunt_party_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
as $fn$
declare
  -- PARTY-FLOW (2026-10-28-party-flow.sql): each member row says whether it is away and how long its seat is kept.
  -- RETIRE-TIER-CHAIN (1072-retire-tier-chain.sql): no tier picks of the leader's; a member reads its leader's Risk (the `danger` section).
  -- HERO-LOOKS (2026-11-04-party-outfits.sql): each member row carries the outfit its character wears (public, as in town).
  -- PARTY-FINDER (2026-12-07-party-finder.sql): each member row of a party carries `ready` and `ready_why`, the
  -- predicate Start uses (hr_party_seat_ready) on the party's `hunt`; the CODE only, never another player's detail.
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): `weapon` is what the seat wears NOW (the key the engine reads);
  -- `stamina_low_ms`, a hunting seat's stamina at 15 min or under, else null.
  -- PARTY-STAMINA-TRUTH (2027-04-26-party-stamina-truth.sql): that stamina is the POOL (hr_stamina_of) at the seat's
  -- settled_to, the instant its own `stamina` section, its refill quote and its next settle read it at; never the
  -- stored column, which is the pool as of stamina_at and misses every minute rested since.
  v_pid   uuid := public.hr_hunt_party_of(p_user, p_slot);
  v_p     public.hunt_parties%rowtype;
  v_own   public.hunt_sessions%rowtype;
  v_inst  uuid;
  v_shape public.hr_hunt_world_shape%rowtype;
  v_wj    jsonb;
  v_uf    jsonb;
  v_vit   jsonb := '{}'::jsonb;
  v_lead  int;
  v_self  int;
  v_sseat int;
  v_lseat int;
  v_mem   jsonb := '[]'::jsonb;
  v_r     record;
  v_u     jsonb;
  v_id    int;
  v_t     int;
  v_v     jsonb;
  v_secs  numeric;
  v_away  boolean;
  v_ready jsonb;
  v_mx    jsonb;   -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): a hunting member's own maxima while the pose has none
  v_stam  bigint;  -- PARTY-STAMINA-TRUTH: a hunting seat's pool at its settled_to; null for a seat in town
  -- OWN-STAMINA (1531-own-party-stamina.sql): `stamina_ms`, the pool of a seat the READER owns, hunting or in town. Another player's seat
  -- says nothing above the low mark, as before.
begin
  select * into v_own from public.hunt_sessions h
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is null order by h.entered_at desc limit 1;
  if v_pid is null and v_own.id is null then return null; end if;
  if v_pid is not null then
    select * into v_p from public.hunt_parties where id = v_pid;
    v_inst := v_pid;
  else
    v_inst := v_own.instance_id;
  end if;

  -- The pose's hero vitals by unit id, and which heroes a living monster is on.
  select * into v_shape from public.hr_hunt_world_shape where id;
  begin
    select i.world::jsonb into v_wj from public.hunt_instances i where i.id = v_inst;
  exception when others then
    v_wj := null;
  end;
  if v_wj is not null and jsonb_typeof(v_wj) = 'object' and v_shape.id
     and (v_wj->>'v') = v_shape.version::text and (v_wj->>'s') = v_shape.shape::text then
    v_uf := v_shape.fields->'unit';
    if jsonb_typeof(v_wj->'w'->((v_shape.fields->'world'->>'leader')::int)) = 'number' then
      v_lead := (v_wj->'w'->>((v_shape.fields->'world'->>'leader')::int))::int;
    end if;
    for v_u in select e from jsonb_array_elements(case when jsonb_typeof(v_wj->'u') = 'array' then v_wj->'u' else '[]'::jsonb end) e loop
      v_id := (v_u->>((v_uf->>'id')::int))::int;
      if v_u->>((v_uf->>'side')::int) = 'hero' then
        v_v := jsonb_build_object(
          'hp', v_u->((v_uf->>'hp')::int), 'hp_max', v_u->((v_uf->>'maxHp')::int),
          'mana', v_u->((v_uf->>'mana')::int), 'mana_max', v_u->((v_uf->>'maxMana')::int),
          'eating', jsonb_typeof(v_u->((v_uf->>'otHp')::int)) = 'array',
          'drinking', jsonb_typeof(v_u->((v_uf->>'otMana')::int)) = 'array');
        v_vit := v_vit || jsonb_build_object(v_id::text, coalesce(v_vit->(v_id::text), '{}'::jsonb) || v_v);
      elsif (v_u->>((v_uf->>'alive')::int)) = 'true' and jsonb_typeof(v_u->((v_uf->>'target')::int)) = 'number' then
        v_t := (v_u->>((v_uf->>'target')::int))::int;
        v_vit := v_vit || jsonb_build_object(v_t::text, coalesce(v_vit->(v_t::text), '{}'::jsonb) || jsonb_build_object('aggro', true));
      end if;
    end loop;
  end if;

  for v_r in
    select m.user_id, m.slot, m.seat::int as seat, public.hr_hunt_weapon_of(m.user_id, m.slot) as weapon, h.id as sid, h.unit_id, h.preset,
           h.hunt_from, h.settled_to, m.joined_at,
           -- PARTY-RULE (1093-party-rule.sql): when this party's hunt began, its earliest open session (null: nobody hunts)
           min(h.entered_at) over () as since
      from public.hunt_party_members m
      left join public.hunt_sessions h on h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null and h.instance_id = v_pid
     where v_pid is not null and m.party_id = v_pid
    union all
    select p_user, p_slot, 0, public.hr_hunt_weapon_of(p_user, p_slot), v_own.id, v_own.unit_id, v_own.preset,
           v_own.hunt_from, v_own.settled_to, null::timestamptz, null::timestamptz
     where v_pid is null
     order by 3
  loop
    v_v := case when v_r.unit_id is not null then coalesce(v_vit->(v_r.unit_id::text), '{}'::jsonb) else '{}'::jsonb end;
    v_mx := case when v_r.sid is not null and (v_v->'hp_max' is null or v_v->'mana' is null or v_v->'mana_max' is null)
                 then public.hr_vitals_of(v_r.user_id, v_r.slot) end;
    v_secs := greatest(0, extract(epoch from (v_r.settled_to - v_r.hunt_from)));
    v_away := v_pid is not null and public.hr_party_away(v_r.user_id, v_r.slot, v_r.joined_at);
    v_ready := case when v_pid is not null
                    then public.hr_party_seat_ready(v_pid, v_r.user_id, v_r.slot, v_p.hunt_id, v_p.leader_user, v_r.joined_at) end;
    v_stam := case when v_r.sid is not null then public.hr_stamina_of(v_r.user_id, v_r.slot, v_r.settled_to) end;
    select jsonb_build_object(
        'unit', v_r.unit_id, 'seat', v_r.seat, 'hunting', v_r.sid is not null,
        'name', public.hr_character_name(v_r.user_id, v_r.slot),
        'level', public.hr_level_of(v_r.user_id, v_r.slot),
        'weapon', v_r.weapon,
        'role_pick', (select a.options->>'role' from public.player_action_sets a
                       where a.user_id = v_r.user_id and a.slot = v_r.slot and a.preset = coalesce(v_r.preset, 0)),
        'hp', case when v_r.sid is not null then coalesce(v_v->'hp', to_jsonb(ps.hp)) end,
        'hp_max', case when v_r.sid is not null then coalesce(v_v->'hp_max', v_mx->'max_hp') end,
        -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): before the member stands in the world it has its full mana
        -- (hunt-spawn.js heroUnit), as its HP has its stored value: never "–" before a hunt's first settle.
        'mana', case when v_r.sid is not null then coalesce(v_v->'mana', v_mx->'max_mana') end,
        'mana_max', case when v_r.sid is not null then coalesce(v_v->'mana_max', v_mx->'max_mana') end,
        'dealt', case when v_r.sid is not null then coalesce((t.dealt->>'total')::bigint, 0) end,
        'healed', case when v_r.sid is not null then coalesce((t.healed->>'total')::bigint, 0) end,
        'dps', case when v_r.sid is not null and v_secs > 0 then round(coalesce((t.dealt->>'total')::numeric, 0) / v_secs, 1) end,
        'hps', case when v_r.sid is not null and v_secs > 0 then round(coalesce((t.healed->>'total')::numeric, 0) / v_secs, 1) end,
        'eating', coalesce((v_v->>'eating')::boolean, false),
        'drinking', coalesce((v_v->>'drinking')::boolean, false), 'aggro', coalesce((v_v->>'aggro')::boolean, false),
        -- PARTY-RULE (1093-party-rule.sql): a seat in town while its party hunts on says how its own hunt ended, so the rest are
        -- told (the leader's line may send nobody home): its latest session in this instance that ended since the hunt began.
        'ended', case when v_r.sid is null and v_r.since is not null then (
                   select jsonb_build_object('why', e.end_reason, 'at', e.ended_at) from public.hunt_sessions e
                    where e.user_id = v_r.user_id and e.slot = v_r.slot and e.instance_id = v_pid and e.ended_at >= v_r.since
                    order by e.ended_at desc limit 1) end,
        'away', v_away,
        -- PARTY-TRUTH: a hunting seat's stamina once it is low enough to warn of; the pool above that is its own
        -- business. A party hunt ends when any seat's does (LEAVE TOGETHER), so the seats may know.
        -- PARTY-STAMINA-TRUTH: the pool (v_stam, above), so a seat that rested since its last hunt reads rested.
        'stamina_low_ms', case when v_stam <= 900000 then greatest(v_stam, 0) end,
        -- OWN-STAMINA: the reader's own heroes, whole: a hunting one at its settled_to (already read above), one in town now.
        'stamina_ms', case when v_r.user_id = p_user then greatest(0, coalesce(v_stam, public.hr_stamina_of(v_r.user_id, v_r.slot, now()))) end,
        -- THE OUTFIT the character chose (player_outfits, written only by hr_outfit_set), null when none or no
        -- longer owned (a lapsed premium outfit): the same look hr_town_walkers shows of it in town.
        'outfit', case when po.outfit_id is not null and po.outfit_id = any (public.hr_outfit_owned(v_r.user_id, v_r.slot))
                       then jsonb_build_object('id', po.outfit_id, 'colors', coalesce(po.colors, '{}'::jsonb)) end,
        'seat_ms', case when v_away then greatest(0, floor(extract(epoch from (public.hr_party_last_seen(v_r.user_id, v_r.joined_at)
                                                                        + public.hr_party_seat_keep() - now())) * 1000))::bigint end,
        -- SEAT READINESS (party only): would Start take this seat now, and if not, the code it would answer.
        'ready', case when v_ready is not null then coalesce(v_ready->>'ok', 'false') = 'true' end,
        'ready_why', case when v_ready is not null and coalesce(v_ready->>'ok', 'false') <> 'true' then v_ready->>'error' end)
      into v_u
      from public.player_state ps
      left join public.hunt_session_tally t on t.session_id = v_r.sid
      left join public.player_outfits po on po.user_id = v_r.user_id and po.slot = v_r.slot
     where ps.user_id = v_r.user_id and ps.slot = v_r.slot;
    if v_u is not null then v_mem := v_mem || jsonb_build_array(v_u); end if;
    if v_r.user_id = p_user and v_r.slot = p_slot then v_self := v_r.unit_id; v_sseat := v_r.seat; end if;
    if v_pid is null or (v_r.user_id = v_p.leader_user and v_r.slot = v_p.leader_slot) then
      v_lseat := v_r.seat;
    end if;
  end loop;

  -- The leader: the pose's pull leader, else the party leader's unit, else (solo) self.
  if v_lead is null then
    v_lead := case when v_pid is null then v_self
                   else (select h.unit_id from public.hunt_sessions h
                          where h.user_id = v_p.leader_user and h.slot = v_p.leader_slot and h.ended_at is null
                            and h.instance_id = v_pid) end;
  end if;
  return jsonb_build_object(
    'id', v_pid, 'hunt', coalesce(v_p.hunt_id, v_own.hunt_id),
    'max', coalesce(v_p.max_size::int, 1),
    'open', v_pid is not null and jsonb_array_length(v_mem) < v_p.max_size,
    'leader', v_lead, 'self', v_self, 'leader_seat', v_lseat, 'self_seat', v_sseat, 'members', v_mem,
    -- PARTY-RULE (1093-party-rule.sql): the heroes this party has asked, each invite inside its hour, oldest first (R-27).
    'invited', case when v_pid is not null then (
                 select coalesce(jsonb_agg(public.hr_character_name(i.to_user, i.to_slot) order by i.created_at, i.id), '[]'::jsonb)
                   from public.hunt_party_invites i where i.party_id = v_pid and i.created_at > now() - public.hr_party_invite_ttl()) end,
    -- PARTY-HOLD (2026-12-08-party-hold.sql): who holds the pack, a seat (null = take turns; solo: null).
    'hold_seat', v_p.hold_seat,
    -- PARTY-RULE (1093-party-rule.sql): the party's one rule, its leader's line, the same for every seat.
    -- LEVER-SWEEP (1130-lever-sweep.sql): the leader's pick, at once (a hunting party plays it from its seed horizon)
    'leave_together', public.hr_party_leave_together_pick(p_user, p_slot, v_pid));
end $fn$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) an account's own two heroes each say their pool, as hr_stamina_of has it; (b) a stranger in the same party says null to them, and they to the
-- stranger; (c) the low warning is what it was.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000015311'; v_o constant uuid := '000000c0-0000-4000-a000-000000015312';
  v_p uuid := gen_random_uuid(); v jsonb; v_m jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    insert into auth.users (id) values (v_o) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_o, 'Probe Stamina B') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_o, 'own-stamina probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'own-stamina: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Stamina A') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'own-stamina probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'own-stamina: hr_create_character refused: %', v; end if;
    update public.player_state set stamina_ms = 7200000, stamina_at = now() where user_id = v_u and slot = 0;
    insert into public.hunt_parties (id, leader_user, leader_slot, hunt_id, max_size) values (v_p, v_u, 0, (select min(hunt_id) from public.hr_hunt_grounds), 4);
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_p, v_u, 0, 0), (v_p, v_o, 0, 1);
    v := public.hr_hunt_party_view(v_u, 0)->'members';
    if (v->0->>'stamina_ms')::bigint is distinct from public.hr_stamina_of(v_u, 0, now()) or (v->0->>'stamina_ms')::bigint < 7200000 then
      raise exception 'own-stamina §2(a): an own hero reads %', v->0; end if;
    if jsonb_array_length(v) <> 2 or v->1->>'stamina_ms' is not null or not v->1 ? 'stamina_ms' then raise exception 'own-stamina §2(b): another player''s hero reads %', v->1; end if;
    v_m := public.hr_hunt_party_view(v_o, 0)->'members';
    if v_m->0->>'stamina_ms' is not null or (v_m->1->>'stamina_ms')::bigint is distinct from public.hr_stamina_of(v_o, 0, now()) then
      raise exception 'own-stamina §2(b): the other side reads %', v_m; end if;
    if v->0->>'stamina_low_ms' is not null or v_m->0->>'stamina_low_ms' is not null then raise exception 'own-stamina §2(c): a hero in town warns: %', v; end if;
    raise exception using errcode = 'HR531', message = 'own-stamina self-check complete - rolling back';
  exception when sqlstate 'HR531' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception 'own-stamina: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'own-stamina: a player reads the stamina of its own heroes and nobody else''s; all green';
end $chk$;
