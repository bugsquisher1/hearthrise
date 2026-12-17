-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1305-inspect-hero.sql — INSPECT SHOWS THE HERO: THE LOOK, THE STATS AND EACH WORN PIECE AS IT IS
--   (Tyler 2026-12-17: "so people in town can see what others are wearing").
--
-- STATUS: supabase/migration-notes/1305-inspect-hero.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It restates ONE body, hr_inspect
--   (§0 pins 2027-02-28-titles.sql's image). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4.
--
-- ── WHAT ANOTHER PLAYER MAY SEE (the whole list; a field not here is never sent) ──
--   as before   id, name, title, slot, level, weapon, role, gear [{ slot, item }]
--   look        { outfit, role, colors, glow }: what the town already draws on the hero (hr_town_look), nothing more
--   stats       { max_hp, max_mana }: the hero's own maximums (hr_vitals_of), never its health now
--   skills      { melee, ranged, magic, defense }: Levels only (a board shows its top 100; here any hero a player may look at)
--   gear rows   + piece { rarity, traits, signature, il } for a worn Rare, Very Rare or Signature, and + temper, the seated rank
-- NEVER: gold, bag, Storage, a piece's id, where or when it was found, an unworn or escrowed piece, the account's other heroes in this answer,
--   where the hero hunts, its stamina, its health now, or when it was last online.
-- NOT HIDDEN, as before: the answer carries the account id, so a caller can ask for each of its heroes by slot (the town and chat send
--   the same id and slot). An id asked with a slot that holds no hero is now `no_character`: it used to open the hero last on screen,
--   which told a stranger when a player changed heroes (Security review 2026-12-17). An id with no slot still opens that hero.
-- THE GATES ARE UNCHANGED: signed in, access, 30 a minute an account, blocked either way and not admitted both answer `unavailable`.
--
-- SECURITY: read only, no value moves, no new grant, no new table. Every helper it calls stays revoked from the client.
-- COST: one press by a player; one pk read more a worn slot, and the look and vitals the town and the settle already read.
-- REVERSIBILITY: restate 2027-02-28-titles.sql's hr_inspect. The client reads every new field as optional.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.trait_pieces') is null or to_regprocedure('public.hr_temper_steps_of(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1063-flame-temper.sql and 1071-trait-pieces.sql first'; end if;
  v_md5 := md5(regexp_replace(pg_get_functiondef('public.hr_inspect(text,integer)'::regprocedure), '[[:space:]]+', ' ', 'g'));
  if v_md5 is distinct from 'e6e7a2ed39684391fe09df64ccd43661' and v_md5 is distinct from '1898aa16c35f5a40e27204cf3f88c5aa' then
    raise exception 'PIN: hr_inspect is neither its pre-image nor this file''s image: md5 % - another file moved it', v_md5; end if;
end $mig$;

-- ── §1 THE READ ──────────────────────────────────────────────────────────────
create or replace function public.hr_inspect(p_target text, p_slot integer)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $function$
declare v_uid uuid := auth.uid(); v_t uuid; v_slot int; v_look jsonb; v_vit jsonb; v_temper jsonb; v_pieces boolean;
begin
  -- SOCIAL-PASS: the 2026-10-27 body; a typed name opens THAT character, an id the slot asked else the current one.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'inspect', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select t.target_user, t.target_slot into v_t, v_slot from public.hr_social_target(p_target) t;
  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if v_t <> v_uid and (public.hr_social_blocked(v_uid, v_t) or not public.hr_admitted(v_t)) then
    return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  if p_target ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and p_slot is not null then
    v_slot := p_slot;
  end if;
  if v_slot is null or not exists (select 1 from public.player_state ps where ps.user_id = v_t and ps.slot = v_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- INSPECT-HERO (1305-inspect-hero.sql): the hero as it stands. Each helper's answer is read FIELD BY FIELD below, so a field one of
  -- them gains later is not shown to strangers until a file says so.
  v_look := public.hr_town_look(v_t, v_slot);
  v_vit := public.hr_vitals_of(v_t, v_slot);
  v_temper := coalesce(public.hr_temper_steps_of(v_t, v_slot), '{}'::jsonb);
  v_pieces := public.hr_flag_on('trait_pieces');
  return jsonb_build_object('ok', true, 'id', v_t, 'name', left(public.hr_character_name(v_t, v_slot), 24), 'slot', v_slot,
    -- TITLES (2027-02-28-titles.sql): the worn title, a catalogue's words, or null.
    'title', left(public.hr_title_of(v_t, v_slot), 40),
    'level', public.hr_level_of(v_t, v_slot), 'weapon', public.hr_hunt_weapon_of(v_t, v_slot),
    'role', public.hr_chat_role_pick(v_t, v_slot),
    'look', jsonb_build_object('outfit', v_look->'outfit'->>'id', 'role', v_look->>'role', 'colors', v_look->'colors', 'glow', v_look->>'glow'),
    'stats', jsonb_build_object('max_hp', v_vit->'max_hp', 'max_mana', v_vit->'max_mana'),
    'skills', (select jsonb_object_agg(k.id, public.hr_skill_level(k.id, coalesce((select s.xp from public.player_skills s
                        where s.user_id = v_t and s.slot = v_slot and s.skill_id = k.id), 0)))
                 from unnest(array['melee', 'ranged', 'magic', 'defense']) k(id)),
    'gear', coalesce((select jsonb_agg(jsonb_build_object('slot', e.equip_slot, 'item', e.item_id)
                          || case when p.id is null then '{}'::jsonb else jsonb_build_object('piece',
                               jsonb_build_object('rarity', p.rarity, 'traits', (select coalesce(jsonb_agg(jsonb_build_object('id', x.v->'id', 'rank', x.v->'rank') order by x.n), '[]'::jsonb)
                                                       from jsonb_array_elements(case when jsonb_typeof(p.traits) = 'array' then p.traits else '[]'::jsonb end) with ordinality x(v, n)), 'signature', p.signature, 'il', p.item_level)) end
                          || case when v_temper ? e.equip_slot then jsonb_build_object('temper', v_temper->e.equip_slot) else '{}'::jsonb end
                          order by e.equip_slot)
                        from public.player_equipment e
                        -- the piece this slot WEARS: its base in the slot, held by no market (hr_worn_traits_of's rule)
                        left join public.trait_pieces p on v_pieces and p.user_id = e.user_id and p.worn_slot = e.slot
                             and p.worn_equip_slot = e.equip_slot and p.base = e.item_id and p.escrow is null
                       where e.user_id = v_t and e.slot = v_slot), '[]'::jsonb));
end $function$;
revoke execute on function public.hr_inspect(text, integer) from public, anon, service_role;
grant execute on function public.hr_inspect(text, integer) to authenticated;

-- ── §4 SELF-CHECK (CLAUDE.md), EXECUTED, every probe rolled back ─────────────
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-000000001305';
  c_b constant uuid := '000000c0-0000-4000-a000-000000011305';
  v jsonb; v_g jsonb; v_base text; v_slot text;
begin
  if md5(regexp_replace(pg_get_functiondef('public.hr_inspect(text,integer)'::regprocedure), '[[:space:]]+', ' ', 'g')) <> '1898aa16c35f5a40e27204cf3f88c5aa' then
    raise exception '1305 §4: hr_inspect did not land on its post pin: %', md5(regexp_replace(pg_get_functiondef('public.hr_inspect(text,integer)'::regprocedure), '[[:space:]]+', ' ', 'g')); end if;
  if has_function_privilege('anon', 'public.hr_inspect(text,integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_inspect(text,integer)', 'execute') then
    raise exception '1305 §4: the grants on hr_inspect are wrong'; end if;
  begin
    insert into auth.users (id) values (c_a), (c_b) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '1305 probe'), (c_b, '1305 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_create_character(0);
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1305 §4: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    select s.item_id, s.equip_slot into v_base, v_slot from public.hr_item_slots s where s.equip_slot = 'body' order by s.item_id limit 1;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (c_b, 0, v_slot, v_base)
      on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, worn_slot, worn_equip_slot, worn_at)
      values (c_b, 0, v_base, v_slot, 20, 'rare', '[{"id": "first_rank", "rank": 1}]'::jsonb, 'mill_cellar', 0, 1, gen_random_uuid(), 1, 1, 0, v_slot, now()),
             (c_b, 0, v_base, v_slot, 90, 'rare', '[{"id": "first_rank", "rank": 3}]'::jsonb, 'mill_cellar', 0, 1, gen_random_uuid(), 2, 2, null, null, null);
    v := public.hr_inspect(c_b::text, 0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1305 §4: a stranger''s look answered %', v; end if;
    -- (a) exactly the fields this file lists
    if (select string_agg(k, ',' order by k) from jsonb_object_keys(v) k) <> 'gear,id,level,look,name,ok,role,skills,slot,stats,title,weapon' then
      raise exception '1305 §4(a): the answer carries %', (select string_agg(k, ',' order by k) from jsonb_object_keys(v) k); end if;
    if (select string_agg(k, ',' order by k) from jsonb_object_keys(v->'look') k) <> 'colors,glow,outfit,role'
       or (select string_agg(k, ',' order by k) from jsonb_object_keys(v->'stats') k) <> 'max_hp,max_mana' then
      raise exception '1305 §4(a): the look or the stats carry %', v; end if;
    if (v->'stats'->>'max_hp')::int <= 0 or (v->'skills'->>'melee')::int < 1 then raise exception '1305 §4(a): the stats read %', v; end if;
    -- (b) the worn piece on its slot, the unworn one nowhere
    select g into v_g from jsonb_array_elements(v->'gear') g where g->>'slot' = v_slot;
    if v_g->'piece' is distinct from '{"rarity": "rare", "traits": [{"id": "first_rank", "rank": 1}], "signature": null, "il": 20}'::jsonb then
      raise exception '1305 §4(b): the worn piece reads %', v_g; end if;
    if jsonb_array_length(v->'gear') <> (select count(*) from public.player_equipment where user_id = c_b and slot = 0) then
      raise exception '1305 §4(b): a slot reads twice: %', v->'gear'; end if;
    if public.hr_inspect(c_b::text, 5)->>'error' is distinct from 'no_character' then raise exception '1305 §4(b): an empty slot opened a hero'; end if;
    -- (c) a block either way closes it
    insert into public.chat_blocks (blocker_id, blocked_id) values (c_b, c_a);
    v := public.hr_inspect(c_b::text, 0);
    if v is distinct from '{"ok": false, "error": "unavailable"}'::jsonb then raise exception '1305 §4(c): across a block it answered %', v; end if;
    raise exception using errcode = 'HR934', message = '1305 §4 complete - rolling back';
  exception when sqlstate 'HR934' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b)) then raise exception '1305 §4: LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1305: Inspect shows the look, the stats and each worn piece, and nothing it does not list; all green';
end $chk$;
