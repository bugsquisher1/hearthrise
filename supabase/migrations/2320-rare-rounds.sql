-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2320-rare-rounds.sql — A GROUND'S OTHER RARES COME UP BEFORE ONE COMES AGAIN
--   (claude/project-thread-e2i6wr, 2026-12-24; owner: "opened 12 seals and this was the item spread?"; 13-security-list.md S-138).
--
-- STATUS: supabase/migration-notes/2320-rare-rounds.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name, after 1369-party-guide.sql, whose hr_trait_drops_of it restates (pinned). Applied as ONE transaction.
--
-- WHY: every Rare rolled its slot afresh, so a ground repeated itself: the owner's four found 12 Rares in the Coppercap Warrens, 7 one shield and
--   5 one wand. (That night the ground held two Traits. v0.3.44 gave it five, and five even dice still repeat back to back one time in five.)
-- THE RULE is the engine's (src/core/trait-roll.js unseenOf): the draw is even over the cells the account has not been given in this round. This
--   file is its memory: how many Rares an account's hunts have found on a ground, and the last twelve Traits.
-- WHAT IT DOES NOT MOVE: when a Rare drops, its pity, its rank, its base, its price. The rule treats every cell alike, so any one find is each
--   cell as often as before. Very Rares, Signatures, caches and chests take no part.
-- WHO WRITES: the settle alone, by a trigger on the row hr_trait_pieces_land inserts, in the settle's own transaction. No client reads or writes.
-- LOCKS: one row an account and a ground, after the piece's own insert. A party's members are settled in one order (hr_hunt_settle), so two
--   settles of one party cannot meet it crossed; two parties of one account write only their own ground's row, or wait on one another for one row.
-- COST: one primary key read in a read that already runs; one upsert a Rare. EDGE-ORDER: either (an engine that does not know `seen` rolls as today;
--   an engine that does, on a server without it, too).
-- REVERSIBLE: apply 1369's hr_trait_drops_of again and drop the trigger; the table is then read by nothing.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_src text;
begin
  if to_regclass('public.trait_pieces') is null or to_regclass('public.hunt_guides') is null or to_regclass('public.hr_hunt_grounds') is null
     or to_regclass('public.hr_account_data_map') is null then raise exception 'PRECONDITION: 1369-party-guide.sql and the chain under it first'; end if;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_trait_drops_of(uuid,integer)'));
  if md5(v_src) is distinct from '8cd00936296c177dc0ce7effb9806b4e' and position('RARE-ROUNDS (2320-rare-rounds.sql)' in coalesce(v_src, '')) = 0 then
    raise exception 'PIN: hr_trait_drops_of is neither 1369-party-guide.sql''s image nor this file''s (md5 %): re-derive', md5(v_src); end if;
end $mig$;

-- ── §1 THE MEMORY ────────────────────────────────────────────────────────────
create table if not exists public.rare_rounds (
  user_id uuid not null references auth.users (id) on delete cascade,
  ground  text not null check (ground ~ '^[a-z0-9_]{1,64}$'),
  n       int  not null check (n > 0),
  last    text[] not null check (cardinality(last) between 1 and 12),
  primary key (user_id, ground)
);
alter table public.rare_rounds enable row level security;
revoke all on table public.rare_rounds from public, anon, authenticated, service_role;
comment on table public.rare_rounds is '2320-rare-rounds.sql: how many Rares an account''s hunts found on a ground, and the last twelve Traits, the oldest first. Server only.';

insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('rare_rounds', 'user_id', 'fk', 'own', '{}', '{}', 'Which Rares their hunts found last on each ground. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

create or replace function public.hr_rare_round_note()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- RARE-ROUNDS (2320-rare-rounds.sql): a Rare a hunt found, counted once where it landed (the trigger's WHEN picks them)
  insert into public.rare_rounds as r (user_id, ground, n, last) values (new.user_id, new.hunt_id, 1, array[new.traits->0->>'id'])
    on conflict (user_id, ground) do update set n = r.n + 1, last = (r.last || excluded.last)[greatest(1, cardinality(r.last) - 10):];
  return null;
end $fn$;
revoke all on function public.hr_rare_round_note() from public, anon, authenticated, service_role;
drop trigger if exists hr_rare_round_found on public.trait_pieces;
create trigger hr_rare_round_found after insert on public.trait_pieces
  for each row when (new.session_id is not null and new.rarity = 'rare') execute function public.hr_rare_round_note();

-- ── §2 THE READ (1369's body and one key) ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.hr_trait_drops_of(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_l int; v_g int;
begin
  -- TRAIT-PIECES (1071-trait-pieces.sql): what the roller reads for this hero at the window's start: its pity by rarity (hero_pity, 0 for
  -- none) and its company's flame luck (21 section 1.2: after depth, before pity). null while trait_drops is off.
  -- INNER-FLAME (1074-inner-flame-luck.sql): the luck is the one its open hunt session froze when it began (hunt_flame), so every window
  -- of one hunt rolls at the same luck however the settles cut it; 0 while inner_flame is off or the hunt began dark.
  -- PARTY-GUIDE (1369-party-guide.sql): RESTATED WHOLE. Its party's Tracker, frozen the same way (hunt_guides), adds his luck to the flame's;
  -- the two never pass the flame's own ceiling (hr_guide_terms.luck_max_pm), which the settle's pity bound assumes.
  -- RARE-ROUNDS (2320-rare-rounds.sql): RESTATED WHOLE. `seen`: what the account's last Rares on this ground were, so the roller brings up its
  -- other items before one comes again.
  if not public.hr_flag_on('trait_drops') then return null; end if;
  if public.hr_flag_on('inner_flame') then
    select f.luck_pm into v_l from public.hunt_sessions s join public.hunt_flame f on f.session_id = s.id
     where s.user_id = p_user and s.slot = p_slot and s.ended_at is null order by s.hunt_from desc limit 1;
  end if;
  select g.luck_pm into v_g from public.hunt_sessions s join public.hunt_guides g on g.session_id = s.id
   where s.user_id = p_user and s.slot = p_slot and s.ended_at is null order by s.hunt_from desc limit 1;
  if coalesce(v_g, 0) > 0 then v_l := least(coalesce(v_l, 0) + v_g, greatest(coalesce(v_l, 0), (select t.luck_max_pm from public.hr_guide_terms t where t.id))); end if;
  return jsonb_build_object(
    'pity', jsonb_build_object(
      'rare', coalesce((select misses from public.hero_pity where user_id = p_user and slot = p_slot and rarity = 'rare'), 0),
      'very_rare', coalesce((select misses from public.hero_pity where user_id = p_user and slot = p_slot and rarity = 'very_rare'), 0)),
    'luck_pm', coalesce(v_l, 0),
    'seen', coalesce((select jsonb_build_object('n', r.n, 'last', to_jsonb(r.last)) from public.rare_rounds r
                       where r.user_id = p_user and r.ground = (select hg.ground_id from public.hunt_sessions s join public.hr_hunt_grounds hg on hg.hunt_id = s.hunt_id
                         where s.user_id = p_user and s.slot = p_slot and s.ended_at is null order by s.hunt_from desc limit 1)), '{"n": 0, "last": []}'::jsonb));
end $function$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) a hero with no hunt reads an empty round. (b) a hunt's Rares are counted in order, the last twelve kept; a Very Rare and a cache's piece are not.
-- (c) no one but the server reads the table; nothing leaked.
do $$
declare v_u uuid := gen_random_uuid(); v_s uuid := gen_random_uuid(); r public.rare_rounds%rowtype; v jsonb;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    update public.hr_flags set enabled = true where key = 'trait_drops';
    v := public.hr_trait_drops_of(v_u, 0);
    if v->'seen' is distinct from '{"n": 0, "last": []}'::jsonb or not (v ? 'pity') or not (v ? 'luck_pm') then raise exception 'VERIFY(a): the read answered %', v; end if;
    -- (b) as hr_trait_pieces_land writes them
    for i in 1 .. 14 loop
      insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
        values (v_u, 0, 'coppercap_shield', 'shield', 40, case when i = 14 then 'very_rare' else 'rare' end, case when i = 14 then '[{"id": "a", "rank": 1}, {"id": "b", "rank": 1}]'::jsonb else jsonb_build_array(jsonb_build_object('id', 't' || i, 'rank', 1)) end,
                'coppercap_warrens', 1, 1, v_s, v_s, i, i);
    end loop;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
      values (v_u, 0, 'coppercap_shield', 'shield', 40, 'rare', '[{"id": "cache", "rank": 1}]', 'coppercap_warrens', 1, 1, v_s, null, 15, 15);
    select * into r from public.rare_rounds where user_id = v_u;
    if r.n is distinct from 13 or r.last is distinct from array['t2','t3','t4','t5','t6','t7','t8','t9','t10','t11','t12','t13'] then
      raise exception 'VERIFY(b): 13 Rares, a Very Rare and a cache''s piece counted %', to_jsonb(r); end if;
    raise exception using errcode = 'P0001', message = 'VERIFIED';
  exception when sqlstate 'P0001' then if sqlerrm <> 'VERIFIED' then raise; end if;
  end;
  if exists (select 1 from auth.users where id = v_u) then raise exception 'VERIFY(c): a probe leaked'; end if;
  if has_table_privilege('authenticated', 'public.rare_rounds', 'select') or has_table_privilege('anon', 'public.rare_rounds', 'select')
     or has_function_privilege('authenticated', 'public.hr_rare_round_note()', 'execute')
     or has_function_privilege('authenticated', 'public.hr_trait_drops_of(uuid,integer)', 'execute') then raise exception 'VERIFY(c): the grants are wrong'; end if;
end $$;
