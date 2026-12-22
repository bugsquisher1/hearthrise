-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1648-first-rename-free.sql — A HERO'S FIRST RENAME IS FREE (owner, 2026-12-22, to a player who asked for it:
--   "I thought it already was. and I agree. adding it").
--
-- STATUS: supabase/migration-notes/1648-first-rename-free.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-214.
-- ORDER: after 1325-mod-force-rename-heroes.sql (the quote) and 1346-gm-own-name.sql (the verb), whose bodies it restates, pinned below.
--
-- THE GAP. Only the name chosen when a hero is made was free (2026-12-04-hero-rename.sql, "first choice is free"). The first change of it cost
--   20,000 gp and 500 a Level, and a recruited hero, whose name nobody chose, paid the same.
-- THE RULE. Each hero has ONE free rename. Every later one costs what it did. One a day and never in a hunt, free or paid.
--   character_names.free_rename_at    NEW: when this hero's free rename was spent; null while it is still there. A column, not a count of the
--                                     journal: player_ledger is pruned at 90 days, which would hand the free one back. The row goes with its
--                                     hero (foreign key), so a hero made again in the slot has its own.
--   hr_hero_rename_quote(user, slot)  RESTATED: + free, full_price; price is 0 while the free one is there. Same reads as before.
--   hr_hero_rename(...)               RESTATED: takes a quoted price of 0, journals it (gold 0, meta.free) so the day's limit counts it, and
--                                     spends the free rename in the same subtransaction as the name. A hero on a Game Master's placeholder
--                                     also quotes 0 and is refused here as before (bad_quote): its door is hr_character_name_set, which
--                                     does not spend the free rename.
-- HEROES THAT ALREADY PAID (§1): their first rename is behind them, so theirs is spent, read from the journal since the hero was made.
--   Every other hero of today has one.
-- COST: none (the quote reads the name row once, as it did). EDGE: none.
-- CLIENT ORDER: apply with the client that shows it. An older client refuses to send a price of 0, so its free rename waits for a reload.
-- REVERSIBLE: re-apply the quote from 1325 and the verb from 1346; the column may stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PINS: each body is the image this file was written over, or this file's own ──
do $pre$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_hero_rename_quote(uuid,integer)', '6c23e749caea68a97f5e2cb43eda399d'),
    ('public.hr_hero_rename(integer,text,bigint,uuid)', 'ec1478028d0afc429722f75c245ec8ce')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('FREE-RENAME (1648-first-rename-free.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $pre$;

-- ── §1 THE COLUMN, and the heroes whose first rename is behind them ──
alter table public.character_names add column if not exists free_rename_at timestamptz;
comment on column public.character_names.free_rename_at is
  '1648-first-rename-free.sql. When this hero''s one free rename was spent (hr_hero_rename); null while it is still there.';
update public.character_names n set free_rename_at = l.first_at
  from (select l.user_id, l.slot, min(l.at) as first_at
          from public.player_ledger l join public.player_state ps on ps.user_id = l.user_id and ps.slot = l.slot
         where l.kind = 'shop' and l.intent like 'hero\_rename:%' and l.at >= ps.created_at
         group by l.user_id, l.slot) l
 where n.user_id = l.user_id and n.slot = l.slot and n.free_rename_at is null;

-- ── §2 THE QUOTE: from 1325-mod-force-rename-heroes.sql ──
create or replace function public.hr_hero_rename_quote(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare r public.hr_hero_rename_rule%rowtype; v_lv int; v_n int; v_hunt boolean; v_name public.character_names%rowtype; v_full bigint; v_free boolean;
begin
  select * into r from public.hr_hero_rename_rule where id;
  if not found or not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  v_n := (select count(*) from public.player_ledger l
           where l.user_id = p_user and l.slot = p_slot and l.kind = 'shop' and l.intent like 'hero\_rename:%'
             and l.at >= public.hr_utc_day_start(now()))::int;
  -- MODERATED (1325-mod-force-rename-heroes.sql): a Game Master took this name back; the next one is free (hr_character_name_set).
  select * into v_name from public.character_names n where n.user_id = p_user and n.slot = p_slot;
  if v_name.user_id is not null and public.hr_name_moderated(v_name.name) then
    return jsonb_build_object('moderated', true, 'price', 0, 'level', v_lv, 'per_day', r.per_day, 'today', v_n, 'available', true, 'why', null);
  end if;
  v_hunt := exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null);
  -- FREE-RENAME (1648-first-rename-free.sql): a named hero that never changed its name quotes 0; full_price is what the next one costs.
  v_full := r.base + r.per_level * v_lv;
  v_free := v_name.user_id is not null and v_name.free_rename_at is null;
  return jsonb_build_object('price', case when v_free then 0 else v_full end, 'full_price', v_full, 'free', v_free, 'level', v_lv, 'per_day', r.per_day, 'today', v_n,
    'available', not v_hunt and v_n < r.per_day,
    'why', case when v_hunt then 'hunt_open' when v_n >= r.per_day then 'renamed_today' end);
end $$;

-- ── §3 THE VERB: from 1346-gm-own-name.sql ──
create or replace function public.hr_hero_rename(p_slot int, p_name text, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_verb constant text := 'hero_rename';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ok jsonb; v_name text; v_canon text;
  v_ver bigint; v_old public.character_names%rowtype; v_q jsonb; v_a jsonb; v_price bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 0 or p_price > 1000000000 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- THE NAME RULES OF CREATION: length, characters, reserved words, the moderation blocklist.
  v_ok := public.hr_hero_name_check(v_uid, p_name);   -- GM-OWN-NAME (1346)
  if coalesce(v_ok->>'ok', '') <> 'true' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_name', 'reason', v_ok->>'reason')); end if;
  v_name := v_ok->>'name'; v_canon := v_ok->>'canonical';
  v_verb := 'hero_rename:' || v_canon;
  -- IDEMPOTENCY per (key, intent, slot): a replay answers the first call's result and charges nothing.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE HERO'S LOCK (its advisory key, its row, its open session): the quote below reads the hunt and
  -- the day's renames under it.
  perform public.hr_hunt_lock(v_uid, p_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_old from public.character_names where user_id = v_uid and slot = p_slot;
  if v_old.user_id is null then
    -- The first name is free (hr_create_hero, hr_character_name_set): nothing to change, nothing to charge.
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_named')); end if;
  if v_old.name = v_name then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'same_name')); end if;
  if public.hr_name_held_by_other(v_uid, p_slot, v_canon) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'name_taken')); end if;
  v_q := public.hr_hero_rename_quote(v_uid, p_slot);
  if v_q is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  -- A NAME A GAME MASTER TOOK BACK quotes 0 too (1325), and its door is hr_character_name_set, which also frees the account's flag.
  if (v_q->>'moderated')::boolean then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- NOT IN A HUNT (hunt_open), NOT TWICE A DAY (renamed_today): the quote's one rule, read under the lock.
  if not (v_q->>'available')::boolean then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'rename', v_q)); end if;
  v_price := (v_q->>'price')::bigint;
  if v_price <> p_price then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'rename', v_q)); end if;
  -- THE PAYMENT AND THE NAME, ALL OR NOTHING: a name lost to another hero's concurrent claim (the
  -- unique canonical index) unwinds the charge, its ledger row and the intent claim.
  begin
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'gold', -v_price,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'hero_rename', 'from', v_old.name, 'to', v_name,
                                                                      'level', (v_q->>'level')::int, 'gold', v_price,
                                                                      'free', coalesce((v_q->>'free')::boolean, false)))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false)); end if;
    -- The old canonical is released by this same update (the unique index holds one row per canonical).
    -- FREE-RENAME (1648-first-rename-free.sql): this hero's one free rename is spent by the first change of name.
    update public.character_names set name = v_name, canonical = v_canon, updated_at = now(),
           free_rename_at = coalesce(free_rename_at, now())
     where user_id = v_uid and slot = p_slot;
  exception when unique_violation then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'name_taken'));
  end;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'name', v_name, 'from', v_old.name, 'gold', -v_price,
                            'rename', public.hr_hero_rename_quote(v_uid, p_slot));
end $$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
-- (a) a hero that never renamed quotes 0 and the full price; a made-up price is refused; (b) the free one lands, takes no gold, writes one journal
-- row and is spent; (c) a replay changes nothing, a second the same day is refused; (d) the next day it costs the full price, and 0 is refused.
do $chk$
declare c_u constant uuid := gen_random_uuid(); c_k constant uuid := gen_random_uuid(); v jsonb; q jsonb; v_n text[] := '{}'; v_try text; v_full bigint; v_gold bigint;
begin
  while cardinality(v_n) < 3 loop
    v_try := 'Zr' || translate(substr(md5(gen_random_uuid()::text), 1, 8), '0123456789', 'ghijklmnop');
    if coalesce(public.hr_validate_display_name(v_try)->>'ok', '') = 'true' and not v_try = any (v_n)
       and not public.hr_name_held_by_other('00000000-0000-0000-0000-000000000000'::uuid, -1, public.hr_canon_display_name(v_try)) then v_n := v_n || v_try; end if;
  end loop;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_u) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'first-rename-free §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_hero(0, v_n[1], '{"head":2,"body":3,"legs":0,"feet":1}'::jsonb, gen_random_uuid(), 'club');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'first-rename-free §4: the probe hero answered %', v; end if;
    select base + per_level * greatest(1, public.hr_level_of(c_u, 0)) into v_full from public.hr_hero_rename_rule;
    select gold into v_gold from public.account_wallet where user_id = c_u;
    q := public.hr_state_of(c_u, 0)->'rename';
    if (q->>'price')::bigint is distinct from 0 or (q->>'full_price')::bigint is distinct from v_full or q->>'free' is distinct from 'true'
       or q->>'available' is distinct from 'true' then raise exception 'first-rename-free §4(a): the quote reads %', q; end if;
    v := public.hr_hero_rename(0, v_n[2], v_full, gen_random_uuid());
    if v->>'error' is distinct from 'quote_changed' then raise exception 'first-rename-free §4(a): the full price on a free rename answered %', v; end if;
    v := public.hr_hero_rename(0, v_n[2], 0, c_k);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_character_name(c_u, 0) <> v_n[2]
       or (select gold from public.account_wallet where user_id = c_u) <> v_gold
       or (select count(*) from public.player_ledger where user_id = c_u and intent like 'hero\_rename:%' and (meta->>'free')::boolean) <> 1
       or v->'rename'->>'free' is distinct from 'false' then raise exception 'first-rename-free §4(b): the free rename answered %', v; end if;
    perform public.hr_hero_rename(0, v_n[2], 0, c_k);
    if (select count(*) from public.player_ledger where user_id = c_u and intent like 'hero\_rename:%') <> 1 then
      raise exception 'first-rename-free §4(c): a replay wrote again'; end if;
    v := public.hr_hero_rename(0, v_n[3], v_full, gen_random_uuid());
    if v->>'error' is distinct from 'renamed_today' then raise exception 'first-rename-free §4(c): a second rename today answered %', v; end if;
    update public.hr_hero_rename_rule set per_day = 9 where id;   -- the next day, as far as the limit goes; rolled back with the probe
    v := public.hr_hero_rename(0, v_n[3], 0, gen_random_uuid());
    if v->>'error' is distinct from 'quote_changed' or public.hr_character_name(c_u, 0) <> v_n[2] then
      raise exception 'first-rename-free §4(d): a second free rename answered %', v; end if;
    raise exception 'probe_done' using errcode = 'HR001';
  exception when sqlstate 'HR001' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'first-rename-free: one free rename a hero, spent once, the next at the full price';
end $chk$;
