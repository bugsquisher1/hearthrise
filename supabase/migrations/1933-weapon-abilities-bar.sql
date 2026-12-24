-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1933-weapon-abilities-bar.sql — EACH WEAPON'S OWN ABILITIES ON ITS BAR: THE DEFAULT BARS, THE LAST-ABILITY CONDITION,
--   AND A BAR SAVED BEFORE THE CHANGE READ WITH THE WORN WEAPON'S OWN (claude/project-thread-b3aj5x, 2026-12-23).
--
-- STATUS: supabase/migration-notes/1933-weapon-abilities-bar.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1931-weapon-abilities-hunt-sessions-catalogue.generated.sql (the
--   vocabulary and its `takes`) and 1932-weapon-abilities-rune-spells.generated.sql (the runes a slot may name).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- Owner 2026-12-23: "no weapons share skills anymore". Power Strike, Turning Blow, Flame Strike, Mend and the bow's three stood on several
-- weapon types; each type that shared one has its own now (src/data/abilities.js `takes`). A saved bar still names the old ids.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
--   hr_hunt_move_of(p_disc text, p_id text) -> text   NEW, internal, STABLE, no role: the move a hero of the discipline casts for a slot's id:
--                       itself when the weapon holds it, else the weapon's own row out of the same old move, else null. Both ways round, so a
--                       bar edited with a hammer in hand reads right again with the sword and shield back on (abilities.js moveOf, one rule).
--   hr_hunt_place_bar   RESTATED WHOLE over 1181-prep-bar-one-rule.sql's image (pinned in §0): each stored slot is read through hr_hunt_move_of.
--   hr_hunt_slot_check  RESTATED WHOLE over 2027-03-08-rune-ladder-slots.sql's line (the chain's image pinned in §0): the id of a move a live one
--                       took over from is a slot's word still. Without it Mend, which no weapon holds any more, would read as an empty slot.
--   hr_hunt_role_rules         ⟦role-rules⟧ full replace from src/data/rule-subjects.js ROLE_RULES (26 rows, 5 roles): a role's list holds every
--                              weapon type's moves, and the bar keeps the worn discipline's.
--   hr_hunt_condition_metrics  ⟦metrics⟧ full replace: last_move's moves follow the ability table and keep the old ids. Every other row is
--                              the row it was. Both pinned equal by tests/hunt-core/conditions.mjs sql-rows.
-- NO PLAYER ROW MOVES (CLAUDE.md §2): a stored bar is read, never rewritten. No verb, signature, client grant, value or price moves.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Reads only, inside the callers' own statements: no lock, no key, no journal. A second apply restates the same bodies and rows; §4 rolls its
-- probes back.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None. A client may still save an old id, which is read as the worn weapon's own move or as nothing; the engine casts by the same rule
-- (src/core/hunt/hunt-spawn.js). The helper is SECURITY INVOKER and revoked from PUBLIC and every client and engine role.
--
-- EDGE: the hr-accrue carrying the same src/data and src/core right after this file. REVERSIBLE: re-apply 1595, 1149, §1 of 1620, §1 of
--   1150 and §1 of 1181, restate hr_hunt_slot_check from the replay of 1702, then drop hr_hunt_move_of. No cron.* write.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hr_hunt_role_rules') is null or to_regclass('public.hr_hunt_condition_metrics') is null
     or to_regprocedure('public.hr_hunt_settings_view(uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_preset_project(uuid,integer,integer)') is null
     or to_regprocedure('public.hr_action_set_options(integer,integer,jsonb,uuid)') is null then
    raise exception 'PRECONDITION: the role rules, the condition metrics, the bar''s two views and its save must exist'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_hunt_abilities' and column_name = 'takes')
     or not exists (select 1 from public.hr_hunt_abilities where takes = 'mend') then
    raise exception 'PRECONDITION: apply 1931-weapon-abilities-hunt-sessions-catalogue.generated.sql first'; end if;
  if not public.hr_hunt_rune_spells() ? 'kindled_edge' then
    raise exception 'PRECONDITION: apply 1932-weapon-abilities-rune-spells.generated.sql first'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)');
  if v_md5 is null or v_md5 not in ('c5bbd717019bb5ebba0c38321b61758d', '9d677837437f772e6d963843a806ae66') then
    raise exception 'PIN: hr_hunt_place_bar is neither 1181-prep-bar-one-rule.sql''s image nor this file''s own: md5 % - another file moved it; re-derive this restatement', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_slot_check(jsonb)');
  if v_md5 is null or v_md5 not in ('50d1ca916c66898d9fc21c0d0b97be69', '710e35c9c2047ca5e2e8807800a37793') then
    raise exception 'PIN: hr_hunt_slot_check is neither the chain''s image nor this file''s own: md5 % - another file moved it; re-derive this restatement', v_md5; end if;
end $mig$;

-- ── §1 THE MOVE A WEAPON CASTS FOR A SLOT'S ID ───────────────────────────────
create or replace function public.hr_hunt_move_of(p_disc text, p_id text)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- WEAPON-ABILITIES (2026-12-23): src/data/abilities.js moveOf, the one rule. `was`: the shared move the id is or took over
  -- from; the discipline's own row is the id itself, else the old move while the weapon still holds it, else the row that took over from it.
  select a.ability_id
    from public.hr_hunt_abilities a
    cross join (select coalesce((select x.takes from public.hr_hunt_abilities x where x.ability_id = p_id), p_id) as id) was
   where p_disc = any (a.disciplines) and (a.ability_id in (p_id, was.id) or a.takes = was.id)
   order by (a.ability_id = p_id) desc, (a.ability_id = was.id) desc, a.ord
   limit 1
$fn$;

-- ── §2 THE SLOT CHECK AND THE PLACED BAR ─────────────────────────────────────
create or replace function public.hr_hunt_slot_check(p_s jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  -- STORE-BY-SLOT (2026-11-04): a slot names ONE item; a rune spell may name a store rune of its family (action.store).
  -- SLOT-TRUTH (2027-01-13): a slot may be switched Off (enabled) and may ignore monsters (ignore).
  -- WEAPON-ABILITIES (2026-12-23): the id of a move several weapon types once shared is still a slot's word (`takes`), so a
  -- bar saved with one keeps its place, id and conditions; hr_hunt_place_bar reads it as the worn weapon's own move.
  v_type text; v_id text; v_r jsonb; v_store text; v_ign jsonb; v_max int;
  v_rs jsonb;   -- RUNE-SUPPLY (2027-03-24-rune-supply.sql): a rune spell's supply (hr_hunt_rune_supply)
begin
  if p_s is null or jsonb_typeof(p_s) = 'null' then return jsonb_build_object('ok', true, 'slot', 'null'::jsonb); end if;
  if jsonb_typeof(p_s) = 'string' then
    if not exists (select 1 from public.hr_hunt_abilities a where p_s #>> '{}' in (a.ability_id, a.takes)) then
      return jsonb_build_object('ok', false, 'error', 'bad_action'); end if;
    v_rs := public.hr_hunt_rune_supply(jsonb_build_object('type', 'ability', 'id', p_s #>> '{}'));
    v_r := jsonb_build_object('action', jsonb_build_object('type', 'ability', 'id', p_s #>> '{}')
                                        || case when v_rs is null then '{}'::jsonb else jsonb_strip_nulls(jsonb_build_object('own', v_rs->'own', 'onEmpty', v_rs->'onEmpty', 'store', v_rs->'store')) end,
                              'conditions', '[]'::jsonb, 'join', 'and');
    return jsonb_build_object('ok', true, 'slot', v_r || jsonb_build_object('id', 'r' || substr(md5(v_r::text), 1, 8)));
  end if;
  if jsonb_typeof(p_s) <> 'object' or jsonb_typeof(p_s->'action') is distinct from 'object' then
    return jsonb_build_object('ok', false, 'error', 'bad_action'); end if;
  if exists (select 1 from jsonb_object_keys(p_s) k where k not in ('id', 'action', 'conditions', 'join', 'enabled', 'ignore')) then
    return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  -- SLOT-TRUTH: ON / OFF, a boolean (false = Off: the slot never fires).
  if p_s ? 'enabled' and jsonb_typeof(p_s->'enabled') is distinct from 'boolean' then
    return jsonb_build_object('ok', false, 'error', 'bad_enabled'); end if;
  -- SLOT-TRUTH: the monsters it ignores: unique ids of the catalogue's monsters, at most max_ignored, stored sorted.
  if p_s ? 'ignore' then
    v_max := (select value from public.hr_hunt_condition_limits where key = 'max_ignored');
    if v_max is null then return jsonb_build_object('ok', false, 'error', 'bad_slot', 'why', 'catalogue_missing'); end if;
    if jsonb_typeof(p_s->'ignore') <> 'array' then return jsonb_build_object('ok', false, 'error', 'bad_ignore'); end if;
    if jsonb_array_length(p_s->'ignore') > v_max then
      return jsonb_build_object('ok', false, 'error', 'too_many_ignored', 'max', v_max); end if;
    if exists (select 1 from jsonb_array_elements(p_s->'ignore') e
                where jsonb_typeof(e) <> 'string'
                   or not exists (select 1 from public.hr_hunt_kill_bounds b where b.monster_id = e #>> '{}'))
       or (select count(distinct e #>> '{}') from jsonb_array_elements(p_s->'ignore') e) <> jsonb_array_length(p_s->'ignore') then
      return jsonb_build_object('ok', false, 'error', 'bad_ignore'); end if;
    select coalesce(jsonb_agg(to_jsonb(x) order by x), '[]'::jsonb) into v_ign from jsonb_array_elements_text(p_s->'ignore') x;
  end if;
  v_type := p_s->'action'->>'type'; v_id := p_s->'action'->>'id';
  -- THE RETIRED "ANY FOOD" / "ANY DRINK" (Tyler 2026-10-21: the game never picks a supply): refused in words.
  if v_type = 'consume' and v_id in ('food', 'drink') then
    return jsonb_build_object('ok', false, 'error', 'choose_item'); end if;
  if jsonb_typeof(p_s->'action'->'id') is distinct from 'string' or v_type is null
     or not coalesce(case v_type
          when 'ability' then exists (select 1 from public.hr_hunt_abilities a where v_id in (a.ability_id, a.takes))
          when 'consume' then exists (select 1 from public.hr_hunt_action_ids x where x.type = 'consume' and x.id = v_id)
          when 'attack_with_item' then exists (select 1 from public.hr_hunt_action_ids x where x.type = 'attack_with_item' and x.id = v_id)
          else false end, false) then
    return jsonb_build_object('ok', false, 'error', 'bad_action'); end if;
  if exists (select 1 from jsonb_object_keys(p_s->'action') k where k not in ('type', 'id', 'store', 'own', 'onEmpty')) then
    return jsonb_build_object('ok', false, 'error', 'bad_action'); end if;
  -- THE STORE RUNE (designer 2026-10-21; the rune ladder, Tyler 2026-11-05): only a spell that spends a rune may name a store
  -- row, on sale and of that spell's family, of any tier: a tier above the hero's level keeps its place on the bar and waits
  -- (hr_hunt_settings_view `why` store_level; conditions.js storeFits, the same rule). A food or drink slot names its one item and nothing else.
  if p_s->'action' ? 'store' then
    v_store := case when jsonb_typeof(p_s->'action'->'store') = 'string' then p_s->'action'->>'store' end;
    if v_store is null or v_type <> 'ability' or not coalesce(public.hr_hunt_rune_spells()->v_id->'store' ? v_store, false)
       or not exists (select 1 from public.hr_hunt_basic_supplies q where q.basic_id = v_store) then
      return jsonb_build_object('ok', false, 'error', 'bad_store'); end if;
  end if;
  -- RUNE-SUPPLY (2027-03-24-rune-supply.sql, Tyler 2026-11-08): a rune spell's slot names the carried runes it may spend (`own`)
  -- and what it does when they run out (`onEmpty`: buy the store rune it names, or leave the hunt). Each must read back through
  -- hr_hunt_rune_supply as it was said: runes of the spell's family, each once, a known word; "buy" names a store rune, "leave"
  -- names none and has a ticked rune to run out of. A slot that spends no rune carries neither (conditions.js runeSupplyProblem).
  v_rs := case when v_type = 'ability' then public.hr_hunt_rune_supply(p_s->'action') end;
  if v_rs is null then
    if p_s->'action' ? 'own' then return jsonb_build_object('ok', false, 'error', 'bad_own'); end if;
    if p_s->'action' ? 'onEmpty' then return jsonb_build_object('ok', false, 'error', 'bad_on_empty'); end if;
  else
    if p_s->'action' ? 'own' and (jsonb_typeof(p_s->'action'->'own') is distinct from 'array'
                                  or jsonb_array_length(p_s->'action'->'own') <> jsonb_array_length(v_rs->'own')) then
      return jsonb_build_object('ok', false, 'error', 'bad_own'); end if;
    if p_s->'action' ? 'onEmpty' and (p_s->'action'->'onEmpty') is distinct from (v_rs->'onEmpty') then
      return jsonb_build_object('ok', false, 'error', 'bad_on_empty'); end if;
    if (v_rs->>'onEmpty' = 'store') <> (v_rs->>'store' is not null) or (v_rs->>'onEmpty' = 'leave' and v_store is not null) then
      return jsonb_build_object('ok', false, 'error', 'bad_store'); end if;
    if v_rs->>'onEmpty' = 'leave' and jsonb_array_length(v_rs->'own') = 0 then
      return jsonb_build_object('ok', false, 'error', 'bad_on_empty'); end if;
  end if;
  v_r := public.hr_hunt_conds_check(p_s->'conditions', p_s->'join', false);
  if v_r is not null then return jsonb_build_object('ok', false) || v_r; end if;
  -- THE STABLE RULE ID is the server's, from the slot's CONTENT (never the client's value,
  -- never its position): a reorder or a copy keeps it, an edit changes it. SLOT-TRUTH: the
  -- ignored monsters are content; Off is not (the id survives an Off and On).
  v_r := jsonb_build_object('action', jsonb_build_object('type', v_type, 'id', v_id)
                                     || case when v_store is null then '{}'::jsonb else jsonb_build_object('store', v_store) end
                                     || case when v_rs is null then '{}'::jsonb else jsonb_strip_nulls(jsonb_build_object('own', v_rs->'own', 'onEmpty', v_rs->'onEmpty', 'store', v_rs->'store')) end,
    'conditions', coalesce(p_s->'conditions', '[]'::jsonb), 'join', coalesce(p_s->>'join', 'and'))
    || case when v_ign is null or jsonb_array_length(v_ign) = 0 then '{}'::jsonb else jsonb_build_object('ignore', v_ign) end;
  return jsonb_build_object('ok', true, 'slot', v_r || jsonb_build_object('id', 'r' || substr(md5(v_r::text), 1, 8))
    || case when p_s->'enabled' = 'false'::jsonb then jsonb_build_object('enabled', false) else '{}'::jsonb end);
end $fn$;

create or replace function public.hr_hunt_place_bar(p_user uuid, p_slot integer, p_slots jsonb, p_role text, p_disc text)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  v_list jsonb := '[]'::jsonb;
  v_def  jsonb := '[]'::jsonb;
  v_d    jsonb;
  v_e    jsonb;
  v_pos  int;
begin
  -- PREP-BAR-ONE-RULE (1181-prep-bar-one-rule.sql): the bar as the engine places it (src/core/hunt/conditions.js placeBar), ONE rule for the
  -- envelope's hunt_settings (hr_hunt_settings_view) and the Hunt prep builder's read (hr_hunt_preset_project), which kept a second copy
  -- that 1120, 1125 and 1180 never reached. The caller passes the stored array and the role and discipline it fights as.
  -- THE STORED TABLETS: an invalid row reads as an empty tablet.
  for v_e in select value from jsonb_array_elements(case when jsonb_typeof(p_slots) = 'array' then p_slots else '[]'::jsonb end) loop
    v_d := public.hr_hunt_slot_check(v_e);
    v_d := case when (v_d->>'ok')::boolean then v_d->'slot' else 'null'::jsonb end;
    -- WEAPON-ABILITIES (2026-12-23): a slot naming a move the worn weapon does not hold is READ as the weapon's own that
    -- took over from it (conditions.js placeBar `named`), its place, id and conditions kept, and its rune when that one spends one; the stored slot is never rewritten.
    if v_d->'action'->>'type' = 'ability' then
      v_d := jsonb_set(v_d, '{action,id}', to_jsonb(coalesce(public.hr_hunt_move_of(p_disc, v_d->'action'->>'id'), v_d->'action'->>'id')));
      -- ...and one that spends no rune keeps no rune's words (a Staff's Clear Spring read as a shield's Stand Fast): slot_check refuses them on it.
      if not public.hr_hunt_rune_spells() ? (v_d->'action'->>'id') then
        v_d := jsonb_set(v_d, '{action}', (v_d->'action') - array['own', 'onEmpty', 'store']); end if;
    end if;
    v_list := v_list || jsonb_build_array(v_d);
  end loop;
  -- SAVED-BAR-UNTOUCHED (1179-saved-bar-untouched.sql): the role's moves stand only on a bar whose ability lane holds no valid slot of ANY
  -- discipline, as the engine places them. Placed whenever a bar held no move of the worn discipline, they came back in the first empty
  -- slot when a player swapped the last one for another weapon's spell.
  if not exists (select 1 from jsonb_array_elements(v_list) e where jsonb_typeof(e) = 'object' and e->'action'->>'type' = 'ability') then
    select coalesce(jsonb_agg(r.slot order by r.ord), '[]'::jsonb) into v_def from public.hr_hunt_role_rules r
     where r.role = p_role
       and exists (select 1 from public.hr_hunt_abilities ab where ab.ability_id = r.slot->'action'->>'id' and p_disc = any (ab.disciplines));
  end if;
  -- STORE-BY-SLOT (2026-11-04): NO default food or drink (Tyler 2026-10-21: the game never picks a supply). A NEW hero, whose stored bar
  -- holds nothing at all, gets the start kit's bar (src/data/start-kit.js START_BAR, pinned by tests/hunt-core/conditions.mjs sql-rows).
  if not exists (select 1 from jsonb_array_elements(v_list) e where jsonb_typeof(e) = 'object') then
    -- DRINK-OWN-FIRST (1125-drink-own-first.sql): its own Turnip Juice before the store's, as its own Cooked Shrimp before the store's food
    -- ⟦starter-bar⟧
    v_def := v_def || '[{"id": "d_food", "action": {"type": "consume", "id": "cooked_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_food_store", "action": {"type": "consume", "id": "salted_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_drink_own", "action": {"type": "consume", "id": "turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}, {"id": "d_drink", "action": {"type": "consume", "id": "thin_turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}]'::jsonb;
    -- ⟦/starter-bar⟧
    -- START-FOOD (1120-start-food.sql): its store slot buys the food of the hero's Level (src/core/store-food.js startBarAt)
    select jsonb_agg(case when x.e->>'id' = 'd_food_store' then jsonb_set(x.e, '{action,id}', to_jsonb(f.food)) else x.e end order by x.n)
      into v_def
      from jsonb_array_elements(v_def) with ordinality x(e, n)
      cross join (select public.hr_start_food(greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1))) as food offset 0) f;
  end if;
  -- WHERE A DEFAULT STANDS (conditions.js placeDefaults): the first empty place, else the end.
  for v_d in select value from jsonb_array_elements(v_def) loop
    select min(n - 1) into v_pos from jsonb_array_elements(v_list) with ordinality x(e, n) where jsonb_typeof(x.e) = 'null';
    if v_pos is null then v_list := v_list || jsonb_build_array(v_d);
    else v_list := jsonb_set(v_list, array[v_pos::text], v_d); end if;
  end loop;
  -- STARTER-BAR-USABLE (1180-starter-bar-usable.sql): the starter's own Turnip Juice place shows empty while the account holds no Turnip Juice
  -- (the bag, the open hunt's bag, Storage), so a fresh bar shows nothing it cannot use; its place is kept, so every slot keeps its number
  if not exists (select 1 from public.player_inventory sbu_i where sbu_i.user_id = p_user and sbu_i.slot = p_slot and sbu_i.item_id = 'turnip_juice' and sbu_i.qty > 0)
     and not exists (select 1 from public.account_bank sbu_b where sbu_b.user_id = p_user and sbu_b.item_id = 'turnip_juice' and sbu_b.qty > 0)
     and not exists (select 1 from public.hunt_bag hb join public.hunt_sessions hs on hs.id = hb.session_id
                      where hs.user_id = p_user and hs.slot = p_slot and hs.ended_at is null and hb.item_id = 'turnip_juice' and hb.qty_loaded > 0) then
    v_list := (select coalesce(jsonb_agg(case when x.e->>'id' = 'd_drink_own' then 'null'::jsonb else x.e end order by x.n), '[]'::jsonb)
                 from jsonb_array_elements(v_list) with ordinality x(e, n));
  end if;
  return v_list;
end $fn$;

do $grants$
declare v_role text;
begin
  revoke all on function public.hr_hunt_move_of(text, text) from public;
  revoke all on function public.hr_hunt_slot_check(jsonb) from public;
  revoke all on function public.hr_hunt_place_bar(uuid, integer, jsonb, text, text) from public;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_move_of(text, text) from %I', v_role);
      execute format('revoke all on function public.hr_hunt_slot_check(jsonb) from %I', v_role);
      execute format('revoke all on function public.hr_hunt_place_bar(uuid, integer, jsonb, text, text) from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §3 THE CONDITION METRICS AND THE DEFAULT BARS ────────────────────────────
delete from public.hr_hunt_condition_metrics;
insert into public.hr_hunt_condition_metrics (metric, kind, ops, lo, hi, subjects, slot_only, vals) values
-- ⟦metrics⟧
  ('self_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('self_mana_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('ally_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, array['lowest', 'self', 'tank', 'melee_dps', 'ranger', 'mage', 'healer']::text[], false, '{}'::text[]),
  ('ally_mana_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, array['lowest', 'self', 'tank', 'melee_dps', 'ranger', 'mage', 'healer']::text[], false, '{}'::text[]),
  ('allies_below', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 5, array['under_50', 'under_60', 'under_70', 'under_80', 'under_90']::text[], false, '{}'::text[]),
  ('enemies_in_aoe', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 25, '{}'::text[], true, '{}'::text[]),
  ('party_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('enemy_casting', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 8, array['self', 'any']::text[], false, '{}'::text[]),
  ('in_fight', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('target_weak', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('target_resists', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('target_is_boss', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('item_qty', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100000, array['item', 'food', 'drink', 'ammo']::text[], false, '{}'::text[]),
  ('effect_missing', 'effect', array['has_effect', 'lacks_effect']::text[], null, null, array['target', 'self', 'ally']::text[], false, array['bleed', 'sickness', 'parried', 'chill', 'armor_break', 'weakened', 'silenced', 'sapped']::text[]),
  ('target_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('target_marked', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('target_winding_up', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('target_stacks', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 5, array['bleed']::text[], false, '{}'::text[]),
  ('last_move', 'move', array['eq', 'ne']::text[], null, null, '{}'::text[], false, array['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'stand_fast', 'mend', 'lunge', 'kindled_edge', 'cross_cut', 'turning_cut', 'reprisal', 'parry', 'crack_plate', 'dig_in', 'harrow', 'red_harvest', 'rend', 'gash', 'stagger', 'hunters_mark', 'flame_volley', 'precision_shot', 'raking_shot', 'bind_wounds', 'siege_bolt', 'skewer', 'firepot', 'take_cover', 'fireball', 'frost_lance', 'hoarfrost', 'arcane_barrier', 'greater_mend', 'circle_of_renewal', 'clear_spring', 'spring_tide', 'green_sickness', 'protective_ward']::text[])
-- ⟦/metrics⟧
;
delete from public.hr_hunt_role_rules;
insert into public.hr_hunt_role_rules (role, ord, slot) values
-- ⟦role-rules⟧
  ('healer', 0, '{"id":"d_greater_mend","action":{"type":"ability","id":"greater_mend","store":"plain_water_rune"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":70,"subject":"lowest"}],"join":"and"}'::jsonb),
  ('healer', 1, '{"id":"d_circle_of_renewal","action":{"type":"ability","id":"circle_of_renewal","store":"plain_water_rune"},"conditions":[{"metric":"allies_below","op":"gte","value":2,"subject":"under_80"}],"join":"and"}'::jsonb),
  ('healer', 2, '{"id":"d_green_sickness","action":{"type":"ability","id":"green_sickness","store":"plain_poison_rune"},"conditions":[{"metric":"ally_hp_pct","op":"gte","value":70,"subject":"lowest"},{"metric":"self_mana_pct","op":"gte","value":40}],"join":"and"}'::jsonb),
  ('healer', 3, '{"id":"d_spring_tide","action":{"type":"ability","id":"spring_tide","store":"plain_water_rune"},"conditions":[{"metric":"party_hp_pct","op":"lt","value":85},{"metric":"in_fight","op":"eq","value":true},{"metric":"self_mana_pct","op":"gte","value":50}],"join":"and"}'::jsonb),
  ('healer', 4, '{"id":"d_clear_spring","action":{"type":"ability","id":"clear_spring","store":"plain_water_rune"},"conditions":[{"metric":"allies_below","op":"gte","value":2,"subject":"under_80"}],"join":"and"}'::jsonb),
  ('mage', 0, '{"id":"d_fireball","action":{"type":"ability","id":"fireball","store":"plain_fire_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('mage', 1, '{"id":"d_frost_lance","action":{"type":"ability","id":"frost_lance","store":"plain_ice_rune"},"conditions":[],"join":"and"}'::jsonb),
  ('mage', 2, '{"id":"d_arcane_barrier","action":{"type":"ability","id":"arcane_barrier","store":"plain_earth_rune"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":85}],"join":"and"}'::jsonb),
  ('mage', 3, '{"id":"d_hoarfrost","action":{"type":"ability","id":"hoarfrost","store":"plain_ice_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 0, '{"id":"d_lunge","action":{"type":"ability","id":"lunge"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 1, '{"id":"d_crack_plate","action":{"type":"ability","id":"crack_plate"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 2, '{"id":"d_cross_cut","action":{"type":"ability","id":"cross_cut"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 3, '{"id":"d_turning_cut","action":{"type":"ability","id":"turning_cut"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 4, '{"id":"d_harrow","action":{"type":"ability","id":"harrow"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 5, '{"id":"d_rend","action":{"type":"ability","id":"rend","store":"plain_rupture_rune"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 6, '{"id":"d_parry","action":{"type":"ability","id":"parry"},"conditions":[{"metric":"target_winding_up","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('ranger', 0, '{"id":"d_hunters_mark","action":{"type":"ability","id":"hunters_mark"},"conditions":[],"join":"and"}'::jsonb),
  ('ranger', 1, '{"id":"d_precision_shot","action":{"type":"ability","id":"precision_shot"},"conditions":[],"join":"and"}'::jsonb),
  ('ranger', 2, '{"id":"d_raking_shot","action":{"type":"ability","id":"raking_shot"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}'::jsonb),
  ('ranger', 3, '{"id":"d_flame_volley","action":{"type":"ability","id":"flame_volley","store":"plain_fire_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('ranger', 4, '{"id":"d_siege_bolt","action":{"type":"ability","id":"siege_bolt"},"conditions":[],"join":"and"}'::jsonb),
  ('ranger', 5, '{"id":"d_skewer","action":{"type":"ability","id":"skewer"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('ranger', 6, '{"id":"d_firepot","action":{"type":"ability","id":"firepot","store":"plain_fire_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('tank', 0, '{"id":"d_challenge","action":{"type":"ability","id":"challenge"},"conditions":[{"metric":"self_hp_pct","op":"gte","value":60}],"join":"and"}'::jsonb),
  ('tank', 1, '{"id":"d_power_strike","action":{"type":"ability","id":"power_strike"},"conditions":[],"join":"and"}'::jsonb),
  ('tank', 2, '{"id":"d_stand_fast","action":{"type":"ability","id":"stand_fast"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}'::jsonb)
-- ⟦/role-rules⟧
;

-- ── §4a THE IMAGES AND THE GRANTS, ASSERTED ──────────────────────────────────
do $chk$
declare v_fn text;
begin
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'::regprocedure) is distinct from '9d677837437f772e6d963843a806ae66' then
    raise exception 'VERIFY: hr_hunt_place_bar did not land on this file''s image (want 9d677837437f772e6d963843a806ae66)'; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_slot_check(jsonb)'::regprocedure) is distinct from '710e35c9c2047ca5e2e8807800a37793' then
    raise exception 'VERIFY: hr_hunt_slot_check did not land on this file''s image (want 710e35c9c2047ca5e2e8807800a37793)'; end if;
  foreach v_fn in array array['public.hr_hunt_move_of(text,text)', 'public.hr_hunt_slot_check(jsonb)', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'] loop
    if exists (select 1 from pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick')
                and has_function_privilege(r.oid, v_fn::regprocedure, 'execute'))
       or exists (select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                   where p.oid = v_fn::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE')
       or (select p.prosecdef from pg_proc p where p.oid = v_fn::regprocedure) then
      raise exception 'VERIFY: PUBLIC, a client role or an engine role executes %, or it is SECURITY DEFINER', v_fn; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
-- (a) every default slot passes the slot validator; 26 rows, 5 roles; every weapon type's default bar has a move, and only its own.
-- (b) every catalogue move is a last move, and so is each it took over from.
-- (c) hr_hunt_move_of answers each weapon type its own move for each old one, both ways round, and null for one it has nothing for.
do $$
declare v jsonb; r record; t text;
begin
  for r in select role, ord, slot from public.hr_hunt_role_rules order by role, ord loop
    v := public.hr_hunt_slot_check(r.slot);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(a): the % default slot % is refused: %', r.role, r.ord, v; end if;
  end loop;
  if (select count(*) from public.hr_hunt_role_rules) <> 26 or (select count(distinct role) from public.hr_hunt_role_rules) <> 5 then
    raise exception 'VERIFY(a): % default slots of % roles', (select count(*) from public.hr_hunt_role_rules), (select count(distinct role) from public.hr_hunt_role_rules); end if;
  select string_agg(distinct w.weapon_type, ', ') into t from public.hr_hunt_weapon_roles w
   where w.discipline is not null
     and not exists (select 1 from public.hr_hunt_role_rules q join public.hr_hunt_abilities ab on ab.ability_id = q.slot->'action'->>'id'
                      where q.role = w.roles[1] and w.discipline = any (ab.disciplines));
  if t is not null then raise exception 'VERIFY(a): no default move for the weapon type(s) %', t; end if;
  -- (b)
  select string_agg(m.id, ', ') into t from (select ability_id as id from public.hr_hunt_abilities union select takes from public.hr_hunt_abilities where takes is not null) m
   where public.hr_hunt_cond_check(jsonb_build_object('metric', 'last_move', 'op', 'eq', 'value', m.id), false) is not null;
  if t is not null then raise exception 'VERIFY(b): moves that are no last move: %', t; end if;
  -- (c)
  select string_agg(a.disciplines[1] || ' ' || coalesce(a.takes, a.ability_id) || '>' || coalesce(public.hr_hunt_move_of(a.disciplines[1], a.takes), '-'), ', ') into t
    from public.hr_hunt_abilities a where a.takes is not null and public.hr_hunt_move_of(a.disciplines[1], a.takes) is distinct from a.ability_id;
  if t is not null then raise exception 'VERIFY(c): an old move is not read as the weapon''s own: %', t; end if;
  select string_agg(a.ability_id, ', ') into t from public.hr_hunt_abilities a where public.hr_hunt_move_of(a.disciplines[1], a.ability_id) is distinct from a.ability_id;
  if t is not null then raise exception 'VERIFY(c): a weapon''s own move is read as another: %', t; end if;
  if public.hr_hunt_move_of('shield', 'crack_plate') is distinct from 'power_strike' or public.hr_hunt_move_of('sword', 'crack_plate') is distinct from 'lunge'
     or public.hr_hunt_move_of('destruction', 'fireball') is distinct from 'fireball' or public.hr_hunt_move_of('sword', 'fireball') is not null
     or public.hr_hunt_move_of('sword', 'nothing') is not null or public.hr_hunt_move_of(null, 'mend') is not null then
    raise exception 'VERIFY(c): the way back, or a move a weapon has nothing for, is misread'; end if;
end $$;

-- (d) A BAR SAVED BEFORE THE CHANGE, every probe rolled back. A probe hero made by the real verb stores the bar it saved with the shared moves (an
-- old Mend with its condition, an empty place, a spell of another weapon, a meal). The settings view and Hunt prep's read show the worn weapon's
-- own recovery in Mend's place, its id and condition kept, usable; the spell stays as stored; the stored row is untouched; the save built from
-- the shown slots is taken and stores the new id; and the bar as it was is still a save the server takes.
do $chk$
declare
  v_u    constant uuid := '000000c0-0000-4000-a000-000016910001';
  v_bar  jsonb;
  v_set  int;
  v_disc text;
  v_want text;
  v_view jsonb;
  v_wire jsonb;
  v_r    jsonb;
begin
  perform set_config('request.jwt.claim.sub', v_u::text, true);
  insert into auth.users (id) values (v_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (v_u, 'weapon-abilities §4 probe') on conflict (user_id) do nothing;
  if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'VERIFY(d): CONTROL: the probe hero was refused'; end if;
  v_set := public.hr_hunt_active_set(v_u, 0);
  select w.discipline into v_disc from public.hr_hunt_weapon_roles w where w.weapon_type = public.hr_hunt_weapon_of(v_u, 0);
  select a.ability_id into v_want from public.hr_hunt_abilities a where a.takes = 'mend' and v_disc = any (a.disciplines);
  if v_want is null then raise exception 'VERIFY(d): CONTROL: the probe hero''s weapon (%) has no recovery of its own', v_disc; end if;
  v_bar := jsonb_build_array(
    '{"id":"mine_mend","action":{"type":"ability","id":"mend"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":50}],"join":"and"}'::jsonb,
    null,
    '{"id":"mine_fire","action":{"type":"ability","id":"fireball","store":"plain_fire_rune"},"conditions":[],"join":"and"}'::jsonb,
    '{"id":"mine_food","action":{"type":"consume","id":"cooked_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}'::jsonb);
  insert into public.player_action_sets (user_id, slot, preset, name, slots) values (v_u, 0, v_set, 'Probe', v_bar)
    on conflict (user_id, slot, preset) do update set slots = excluded.slots;
  v_view := public.hr_hunt_settings_view(v_u, 0)->'slots';
  if jsonb_array_length(v_view) <> 4 or v_view->0->'action'->>'id' is distinct from v_want or (v_view->0->>'usable')::boolean is distinct from true
     or v_view->0->'conditions' is distinct from v_bar->0->'conditions' or v_view->0->>'id' is distinct from public.hr_hunt_slot_check(v_bar->0)->'slot'->>'id'
     or jsonb_typeof(v_view->1) <> 'null' or v_view->2->'action'->>'id' is distinct from 'fireball' or v_view->3->'action'->>'id' is distinct from 'cooked_shrimp' then
    raise exception 'VERIFY(d): an old bar of a % reads %', v_disc, v_view; end if;
  if (public.hr_hunt_preset_project(v_u, 0, v_set)->'slots') is distinct from v_view then
    raise exception 'VERIFY(d): Hunt prep reads % and the envelope %', public.hr_hunt_preset_project(v_u, 0, v_set)->'slots', v_view; end if;
  if (select a.slots from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = v_set) is distinct from v_bar then
    raise exception 'VERIFY(d): reading the bar rewrote the stored row'; end if;
  v_r := public.hr_action_set_options(0, v_set, jsonb_build_object('slots', v_bar), '000000c0-0000-4000-a000-0000169100a1');
  if coalesce(v_r->>'ok', '') <> 'true' then raise exception 'VERIFY(d): the old bar saved again answered %', v_r; end if;
  select jsonb_agg(case when jsonb_typeof(e) = 'null' then e
                        else (select jsonb_object_agg(k.key, k.value) from jsonb_each(e) k where k.key in ('id', 'action', 'conditions', 'join', 'enabled', 'ignore')) end
                   order by n)
    into v_wire from jsonb_array_elements(v_view) with ordinality x(e, n);
  v_r := public.hr_action_set_options(0, v_set, jsonb_build_object('slots', v_wire), '000000c0-0000-4000-a000-0000169100a2');
  if coalesce(v_r->>'ok', '') <> 'true' then raise exception 'VERIFY(d): the save of the shown bar answered %', v_r; end if;
  if (select a.slots->0->'action'->>'id' from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = v_set) is distinct from v_want then
    raise exception 'VERIFY(d): the saved bar is %', (select a.slots from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = v_set); end if;
  -- a slot saved with a Staff in hand: its Clear Spring carries the runes it spends. Read with another weapon it is that weapon's own recovery, with no
  -- rune's words on it, and the bar as shown is a save the server takes.
  v_bar := jsonb_build_array(public.hr_hunt_slot_check('{"action":{"type":"ability","id":"clear_spring"},"conditions":[]}'::jsonb)->'slot');
  if not coalesce(v_bar->0->'action' ?& array['own', 'onEmpty', 'store'], false) then raise exception 'VERIFY(d): CONTROL: a Clear Spring slot carries no rune supply: %', v_bar; end if;
  update public.player_action_sets set slots = v_bar where user_id = v_u and slot = 0 and preset = v_set;
  v_view := public.hr_hunt_settings_view(v_u, 0)->'slots';
  if v_view->0->'action' is distinct from jsonb_build_object('type', 'ability', 'id', v_want) then
    raise exception 'VERIFY(d): a Staff''s Clear Spring on a % reads %', v_disc, v_view->0; end if;
  v_r := public.hr_action_set_options(0, v_set, jsonb_build_object('slots', jsonb_build_array(jsonb_build_object('action', v_view->0->'action', 'conditions', v_view->0->'conditions', 'join', 'and'))),
                                      '000000c0-0000-4000-a000-0000169100a3');
  if coalesce(v_r->>'ok', '') <> 'true' then raise exception 'VERIFY(d): the save of a Staff''s bar on a % answered %', v_disc, v_r; end if;
  raise exception 'WEAPON-ABILITIES-PROBE-ROLLBACK' using errcode = 'P0001';
exception when raise_exception then
  if sqlerrm <> 'WEAPON-ABILITIES-PROBE-ROLLBACK' then raise; end if;
end $chk$;
