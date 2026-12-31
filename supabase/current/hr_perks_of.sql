-- supabase/current/hr_perks_of.sql: hr_perks_of AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_perks_of

CREATE OR REPLACE FUNCTION public.hr_perks_of(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- restated WHOLE by 1071-tp-im-server.sql (lane/tp-server-1, 2026-11-26): the old Tempering rungs' read and the `temper` key (with its
-- `sources` line) leave the answer; the rungs themselves are gone (D-15) and no engine file reads the key since lane/tp-im-steps. Before
-- that: restated WHOLE by 2027-03-22-dead-plot-deed.sql from the 2027-02-27-tempering.sql image (the `plots` key left), renown retired by
-- 2027-03-31-watched-settle-cost.sql, `temperSteps` spliced in by 1063-flame-temper.sql. Every other key is unchanged.
declare
  v_rooms jsonb;
  v_tier  int;
  v_recipes jsonb;
  v_comp_id text;
  v_comp_xp bigint;
  v_boss boolean;
begin
  if p_user is null or p_slot is null then
    return jsonb_build_object('ok', false, 'error', 'bad_args');
  end if;

  -- A character that does not exist gets a refusal, not an empty stack. The
  -- two are different facts and the engine treats them differently: `ok:false`
  -- means "do not price a perk stack for this row at all", while an empty
  -- stack means "priced, and this player has bought nothing".
  if not exists (
    select 1 from public.player_state ps
     where ps.user_id = p_user and ps.slot = p_slot
  ) then
    return jsonb_build_object('ok', false, 'error', 'no_character');
  end if;

  select
    coalesce(jsonb_object_agg(substring(u.unlock_id from 6), u.level)
               filter (where u.unlock_id like 'room:%'), '{}'::jsonb),
    coalesce(max(u.level) filter (where u.unlock_id like 'property:%'), 0)
    into v_rooms, v_tier
    from public.hr_unlock_levels(p_user, p_slot) u;

  -- ── THE ARTISAN GATE ──────────────────────────────────────────────────
  -- Recipe scrolls are kind='flag' rows (see hr_unlocks) rather than levels,
  -- because the ACCRUAL ENGINE has to be able to grant one it rolled itself and
  -- 'flag' is in hr_apply's progress allowlist while 'unlock' is deliberately
  -- not. The JOIN to the catalogue is what makes a mis-filed row invisible as
  -- well as refused: hr_unlock_guard rejects a recipe row stored under the wrong
  -- kind, and this read would not see it either.
  --
  -- The wire shape is the CLIENT'S OWN — { "<scroll_id>": true } — so
  -- src/core/artisan.js gateOk consumes the server's answer and G.unlockedRecipes
  -- with the same expression. An absent row is an absent key is a LOCKED recipe:
  -- the fail-closed default is the shape's default, not a branch somebody wrote.
  select coalesce(jsonb_object_agg(substring(pp.key from 8), true), '{}'::jsonb)
    into v_recipes
    from public.player_progress pp
    join public.hr_unlocks u
      on u.unlock_id = pp.key
     and u.namespace = 'recipe'
     and u.progress_kind = pp.kind
   where pp.user_id = p_user
     and pp.slot    = p_slot
     and pp.period_key = ''
     and pp.value  > 0;

  -- THE RENOWN CHANNEL IS RETIRED (WATCHED-SETTLE-COST, 2027-03-31-watched-settle-cost.sql). This read scored the hero's
  -- renown on every settle (the kill counters, the collection, every skill, the purse) to price renownAllXp, which the
  -- engine has not read since 2026-10-14 (src/core/perks.js normalisePerkState). The key stays below as a named zero.

  -- ── THE EQUIPPED COMPANION (layer-1 passive bonus) ────────────────────
  -- The id is SERVER-OWNED (player_state.companion_equipped, written only by
  -- hr_companion_equip after an ownership check). The xp is a server aggregate
  -- row keyed 'companion_xp:<id>' under kind='stat' — the SAME channel the
  -- bestiary/collection aggregates use, and already in hr_apply's progress
  -- allowlist, so the XP-accrual follow-up writes it with NO schema change (the
  -- 'companion_xp:' prefix is disjoint from 'ev:%', no collision). Read
  -- self-configuringly: no writer yet → 0 → level 1 → base magnitude, the same
  -- self-configuring switch as hr_unlock_levels. src/core/companion-perk.js
  -- prices {id,xp} from the COMPANIONS catalogue, so no pet data is in SQL.
  -- WORLD-BOSS (1562-world-boss.sql): and whether the account's Mossback's Mark runs (src/core/perks.js worldBossBuff prices it).
  -- A mark claimed mid-hunt waits for the hero's next Enter (lever horizon, tests/lever-horizon-sweep.mjs): a hunt plays the mark it entered with.
  select ps.companion_equipped, exists (select 1 from public.hr_world_boss_accounts b where b.user_id = p_user and b.buff_until > now()
           and b.buff_from <= coalesce((select h.entered_at from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null), now()))
    into v_comp_id, v_boss
    from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  select coalesce(sum(pp.value), 0) into v_comp_xp
    from public.player_progress pp
   where pp.user_id = p_user and pp.slot = p_slot
     and pp.kind = 'stat' and pp.period_key = ''
     and v_comp_id is not null and pp.key = 'companion_xp:' || v_comp_id;

  return jsonb_build_object(
    'ok', true,
    'rooms', coalesce(v_rooms, '{}'::jsonb),
    -- The property TIER, not the property id: 'property:castle' grants 5 and
    -- the capstone fires at >= CASTLE_TIER. `max` because a player who bought
    -- the Manor and then the Castle holds both rows.
    'propertyTier', coalesce(v_tier, 0),
    -- ⚠ THE JS FIELD NAME, camelCase, deliberately: this envelope is consumed
    --   by the accrual engine untranslated, and a mapping layer is where a field
    --   gets silently dropped and reads as "the player has unlocked nothing".
    'unlockedRecipes', coalesce(v_recipes, '{}'::jsonb),
    -- Named zeroes, not omissions. An absent key and a key that is honestly
    -- zero are indistinguishable to the reader, and one of them is a bug.
    'renownAllXp', 0,
    -- TEMPER ON STEPS (1063-flame-temper.sql): the seated ranks by slot, {} while its switch is off (src/core/temper-steps.js).
    'temperSteps', public.hr_temper_steps_of(p_user, p_slot),
    -- GEAR-RARITY (1926-gear-by-rarity.sql): the rarity of each worn piece by slot, {} while its switch is off (src/core/gear-level.js).
    'wornRarity', public.hr_worn_rarity_of(p_user, p_slot),
    'clanPerks', '{}'::jsonb,
    'castle', null,
    -- ⚠ THE COMPANION CHANNEL — bookkeeping only ({id, xp}); the magnitudes are
    --   src/core/companion-perk.js's, off the COMPANIONS catalogue. null when
    --   nothing is equipped, so "no companion" and "an equipped one paying its
    --   base" are distinct wire shapes.
    'companion', case when v_comp_id is null then null
                      else jsonb_build_object('id', v_comp_id, 'xp', coalesce(v_comp_xp, 0)) end,
    -- ⚠ THE HONESTY FIELD. Which channels this answer actually covers. The
    --   Edge Function forwards it into the away card (`away.perkChannel`), so
    --   "the night was priced at zero perks because nothing is unlocked" can
    --   be told apart from "because the channel is not wired" — from the
    --   outside, without reading the source. Every historical away bug in this
    --   codebase was a reward that silently vanished.
    'sources', jsonb_build_object(
      'rooms',      'hr_unlock_levels',
      'property',   'hr_unlock_levels',
      'recipes',    'player_progress:flag:recipe:*',
      'renown',     'retired:the_engine_reads_no_renown',
      'temperSteps', 'hero_temper:seated (switch temper_steps)',
      'wornRarity', 'trait_pieces:worn (switch trait_pieces)',
      'clan',       'derivable:contributes_zero',
      'castle',     'blocked:perk_table_client_side',
      'companions', 'derived:player_state.companion_equipped')
  ) || case when v_boss then jsonb_build_object('worldBossBuff', true) else '{}'::jsonb end;
end $function$;
