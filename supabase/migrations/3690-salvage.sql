-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3690-salvage.sql — SALVAGE: A SPARE RARE FOR PARTS, AND A SECOND TRAIT ON THE ONE KEPT
--   (claude/project-thread-eumrgx; Tyler, 2026-12-28: "Build Salvage"; 2026-12-30: "salvage gives weapon/armor parts, sell gives gold. one or the other").
--
-- STATUS: supabase/migration-notes/3690-salvage.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3632-signature-active.sql (it splices the same view) and 2672-hearth-molds.sql. Selling is not touched.
--   No begin/commit (CLAUDE.md §2). EDGE: none. CLIENT: after this file (its page shows Salvage beside Sell, and no Break Down).
-- MONEY SURFACE (13-security-list.md S-460): Rares out for parts that nothing sells or trades; those parts and gold out for a Trait.
--
-- ── THE RULE ────────────────────────────────────────────────────────────────
-- SELL OR SALVAGE, NEVER BOTH. A free Rare or Very Rare is sold for gold (3266, unchanged: 40 a day, the store's Buy Back) or salvaged for parts, and no gold.
--   A weapon gives Weapon Parts; armor, a shield, a ring, an amulet and a cape give Armor Parts. hr_salvage_rules says how many. Salvage has no day's limit: it pays no gold.
--   A weapon is worth more parts (4 and 8, against 1 and 5) because about one Rare in eleven is a weapon and the same number is needed.
--   A Very Rare never gives `need` back, or a second Trait not liked could be salvaged and drawn again for the fee alone (Security, 2026-12-30).
--   `need` is 10 (Tyler by card, 2026-12-30): about a day's spare Rares for each second Trait.
-- THE PARTS ARE A COUNT ON THE ACCOUNT, not items: they take no room, and can't be sold, traded or given.
-- THE SECOND TRAIT. `need` parts of the Rare's own kind and hr_forge_fee's price (two rerolls, by the item's own Level and Trait, never the hero's) put a
--   second Trait on ONE Rare: two are drawn, one is chosen (hr_forge_pick, 2672, unchanged), and the Rare is a Very Rare. Never on a Very Rare: that is the Hearth Mold's.
-- NO WAY BACK. A salvaged Rare can't be bought back, or one Rare would give parts for ever.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- Both: authenticated, bucket `hunt` once a press, one idempotency key, answered with the envelope (rule 11), refusals noted and nothing written.
-- hr_piece_salvage(p_slot, p_pieces uuid[], p_idem)   ALL OR NONE, 1 to 100. Refusals in order: not_signed_in · pieces_dark · not_open · bad_slot · bad_idem ·
--     bad_pieces {max} · rate_limited · intent_mismatch · no_character · unknown_piece · then for the first Rare refused, with `piece`: piece_sealed ·
--     hr_carry_piece_refusal's (signature, piece_worn, item_locked, piece_stored, piece_escrowed, no_trait) · not_salvaged · hr_apply's own.
-- hr_salvage_raise(p_slot, p_piece, p_fee, p_idem)   THE PAID PRESS, a hero in town: hr_mold_gate's refusals · bad_quote · unknown_piece · piece_sealed ·
--     hr_carry_piece_refusal's · not_salvaged · fixed_trait · salvage_short {have, need} · quote_changed {fee} · no_other_trait · hr_apply's own.
--     The item is then held (escrow 'forge') with its two Traits, so a closed browser changes nothing.
-- THE SECTION `pieces` gains `salvage` { need, weapon { have, rare, very_rare }, armor { the same } } while the switch is on, and a Rare its `forge_fee`
--     (none for a base that always carries its Trait).
--
-- LOCK ORDER: the hero, the account's sale key, the pieces in id order, the count, the purse (hr_apply) last.
-- EXPLOIT SURFACE: the client names Rares and one of its own Rares to raise, and the fee it was shown. Kinds, parts, fee and Traits are the server's.
--   A Rare gives its parts once: its row is deleted in the transaction that counts them, and no verb brings it back. The two Traits are drawn once a payment.
-- COST: off the settle path. A press is one key, one envelope. REVERSIBLE: the switch `piece_salvage` off; a waiting offer still comes out.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_trait_pieces_view(uuid,integer)
-- splices: public.hr_mold_facts(public.trait_pieces)

-- ── §0 PRECONDITIONS ──
do $mig$
begin
  if to_regprocedure('public.hr_carry_piece_refusal(public.trait_pieces)') is null or to_regprocedure('public.hr_forge_fee(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_piece_lock_refusal(public.trait_pieces)') is null then
    raise exception 'PRECONDITION: 2950, 2672 and 2342 first'; end if;
end $mig$;

insert into public.hr_flags (key, enabled, note) values
  ('piece_salvage', true, '3690-salvage.sql: Rares are salvaged for Weapon Parts and Armor Parts, which buy a second Trait. Off: neither press answers; a Trait already paid for can still be chosen.')
on conflict (key) do nothing;

-- ── §1 THE LEVERS AND THE COUNT ──
create table if not exists public.hr_salvage_rules (
  id               boolean primary key default true check (id),
  need             int not null check (need between 1 and 1000),
  rare_weapon      int not null check (rare_weapon >= 1),
  very_rare_weapon int not null check (very_rare_weapon >= rare_weapon),
  rare_armor       int not null check (rare_armor >= 1),
  very_rare_armor  int not null check (very_rare_armor >= rare_armor),
  check (need > greatest(very_rare_weapon, very_rare_armor))
);
comment on table public.hr_salvage_rules is '3690-salvage.sql: how many parts of its kind a second Trait takes, and what a Rare and a Very Rare give: a weapon Weapon Parts, anything else Armor Parts. Server only.';
insert into public.hr_salvage_rules (id, need, rare_weapon, very_rare_weapon, rare_armor, very_rare_armor) values (true, 10, 4, 8, 1, 5) on conflict (id) do nothing;
create table if not exists public.salvage_counts (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  weapon     bigint not null default 0 check (weapon >= 0),
  armor      bigint not null default 0 check (armor >= 0),
  updated_at timestamptz not null default now()
);
comment on table public.salvage_counts is '3690-salvage.sql: each account''s Weapon Parts and Armor Parts from salvaged Rares, less what its second Traits took. Server only.';
alter table public.hr_salvage_rules enable row level security;
alter table public.salvage_counts enable row level security;
revoke all on table public.hr_salvage_rules, public.salvage_counts from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('salvage_counts', 'user_id', 'fk', 'own', '{}', '{}', 'Their Weapon Parts and Armor Parts from salvaged Rares. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- a second Trait bought with salvage names no mold
alter table public.hearth_forgings alter column mold_id drop not null;

-- ── §2 SALVAGE ──
create or replace function public.hr_piece_salvage(p_slot int, p_pieces uuid[], p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'piece_salvage'; c_max constant int := 100;
  v_uid uuid := auth.uid(); v_key text; v_r jsonb; v_u public.hr_salvage_rules%rowtype; v_ver bigint; v_n int; v_p public.trait_pieces%rowtype; v_part int;
  v_weapon int := 0; v_armor int := 0; v_list jsonb := '[]'::jsonb; v_a jsonb;
begin
  -- SALVAGE (3690-salvage.sql §2): the caller's own free Rares, all or none, for Weapon Parts and Armor Parts and no gold. Contract: that file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('piece_salvage') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_pieces is null or array_ndims(p_pieces) is distinct from 1 or cardinality(p_pieces) > c_max or array_position(p_pieces, null) is not null
     or (select count(distinct x) from unnest(p_pieces) x) <> cardinality(p_pieces) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_pieces', 'max', c_max)); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- the key holds the whole list, so one key over another list is another press; read before the hero's lock and again under it
  v_key := c_verb || ':' || md5(p_pieces::text);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_key);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true)); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_key);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true)); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform pg_advisory_xact_lock(hashtextextended('piece_sell:' || v_uid::text, 0));
  perform 1 from public.trait_pieces where user_id = v_uid and id = any (p_pieces) order by id for update;
  get diagnostics v_n = row_count;
  if v_n <> cardinality(p_pieces) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  select * into v_u from public.hr_salvage_rules where id;
  if v_u.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_open')); end if;
  -- EACH RARE judged by the server, and its parts from the server's rule
  for v_p in select * from public.trait_pieces where user_id = v_uid and id = any (p_pieces) order by id loop
    v_r := case when v_p.unopened then jsonb_build_object('ok', false, 'error', 'piece_sealed') else public.hr_carry_piece_refusal(v_p) end;
    if v_r is null and v_p.rarity not in ('rare', 'very_rare') then v_r := jsonb_build_object('ok', false, 'error', 'not_salvaged'); end if;
    if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('piece', v_p.id)); end if;
    if v_p.slot = 'weapon' then
      v_part := case v_p.rarity when 'very_rare' then v_u.very_rare_weapon else v_u.rare_weapon end; v_weapon := v_weapon + v_part;
    else
      v_part := case v_p.rarity when 'very_rare' then v_u.very_rare_armor else v_u.rare_armor end; v_armor := v_armor + v_part;
    end if;
    v_list := v_list || jsonb_build_array(jsonb_build_object('piece', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'il', v_p.item_level, 'rarity', v_p.rarity, 'traits', v_p.traits,
                'ground', v_p.hunt_id, 'depth', v_p.depth, 'parts', v_part));
  end loop;
  begin
    delete from public.trait_pieces where user_id = v_uid and id = any (p_pieces);
    insert into public.salvage_counts as c (user_id, weapon, armor) values (v_uid, v_weapon, v_armor)
      on conflict (user_id) do update set weapon = c.weapon + excluded.weapon, armor = c.armor + excluded.armor, updated_at = now() where c.user_id = v_uid;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object('journal', jsonb_build_object('kind', 'shop', 'intent', v_key,
             'meta', jsonb_build_object('reason', c_verb, 'count', cardinality(p_pieces), 'weapon', v_weapon, 'armor', v_armor, 'pieces', v_list))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRS40', message = 'piece_salvage: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRS41', message = 'piece_salvage: replayed'; end if;
  exception
    when sqlstate 'HRS40' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRS41' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a || jsonb_build_object('salvaged', jsonb_build_object('weapon', v_weapon, 'armor', v_armor));
end $fn$;

-- ── §3 THE SECOND TRAIT ──
create or replace function public.hr_salvage_raise(p_slot int, p_piece uuid, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'salvage_raise';
  v_uid uuid := auth.uid(); v_verb text := 'salvage_raise:' || p_piece; v_r jsonb; v_ver bigint; v_p public.trait_pieces%rowtype;
  v_need int; v_have bigint; v_weapon boolean; v_fee bigint; v_rank int; v_offer text[]; v_a jsonb;
begin
  -- SALVAGE (3690-salvage.sql §3): THE PAID PRESS: parts of the Rare's own kind and the fee for two Traits to choose from on one Rare. hr_forge_pick (2672) puts one on it.
  if v_uid is not null and not public.hr_flag_on('piece_salvage') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if v_uid is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_mold_gate(c_verb, v_verb, p_slot, p_idem, true);
  if v_r is not null then return v_r; end if;
  if p_fee is null or p_fee < 1 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  if v_p.unopened then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'piece_sealed')); end if;
  v_r := public.hr_carry_piece_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if v_p.rarity <> 'rare' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_salvaged')); end if;
  if exists (select 1 from public.hr_piece_fixed f where f.item_id = v_p.base) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'fixed_trait')); end if;
  v_weapon := v_p.slot = 'weapon';
  select r.need into v_need from public.hr_salvage_rules r where r.id;
  select case when v_weapon then c.weapon else c.armor end into v_have from public.salvage_counts c where c.user_id = v_uid for update;
  if v_need is null or coalesce(v_have, 0) < v_need then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'salvage_short', 'have', coalesce(v_have, 0), 'need', v_need)); end if;
  -- THE PRICE IS THE SERVER'S; FAIL CLOSED on one it cannot state
  v_fee := public.hr_forge_fee(v_p.rarity, v_p.item_level, v_p.traits);
  if v_fee is null or v_fee < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee <> p_fee then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee)); end if;
  select array_agg(d.t) into v_offer from (select x.t from unnest(public.hr_forge_pool(v_p)) x(t) order by gen_random_uuid() limit (select r.offers from public.hr_mold_rules r where r.id)) d;
  if v_offer is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_other_trait')); end if;
  v_rank := (select max((t.value->>'rank')::int) from jsonb_array_elements(v_p.traits) t);
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  begin
    update public.salvage_counts set weapon = weapon - case when v_weapon then v_need else 0 end, armor = armor - case when v_weapon then 0 else v_need end, updated_at = now() where user_id = v_uid;
    insert into public.hearth_forgings as f (piece_id, user_id, slot, mold_id, from_rarity, rank, offer, fee, at)
      values (v_p.id, v_uid, p_slot, null, v_p.rarity, v_rank, v_offer, v_fee, now())
      on conflict (piece_id) do update set user_id = excluded.user_id, slot = excluded.slot, mold_id = null, from_rarity = excluded.from_rarity,
        rank = excluded.rank, offer = excluded.offer, fee = excluded.fee, at = excluded.at;
    update public.trait_pieces set escrow = 'forge' where id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object('gold', -v_fee, 'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
             'meta', jsonb_build_object('reason', c_verb, 'piece', v_p.id, 'base', v_p.base, 'il', v_p.item_level, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                        case when v_weapon then 'weapon' else 'armor' end, -v_need, 'offer', to_jsonb(v_offer), 'rank', v_rank, 'fee', v_fee))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRS40', message = 'salvage_raise: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRS41', message = 'salvage_raise: replayed'; end if;
  exception
    when sqlstate 'HRS40' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRS41' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the parts and the fee spent, the Rare holding its two Traits
end $fn$;

-- ── §4 THE SPLICES, each old line found exactly once, a block a body ──
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_trait_pieces_view(uuid,integer)'::regprocedure), chr(13), ''); v_e jsonb; v_n int;
begin
  if position('SALVAGE (3690-salvage.sql)' in v_def) > 0 then return; end if;
  for v_e in select e.value from jsonb_array_elements(jsonb_build_array(
jsonb_build_array($o$    || case when public.hr_flag_on('hearth_molds') then jsonb_build_object('molds', true) else '{}'::jsonb end;$o$,
$n$    || case when public.hr_flag_on('hearth_molds') then jsonb_build_object('molds', true) else '{}'::jsonb end
    || case when public.hr_flag_on('piece_salvage') then (select jsonb_build_object('salvage', jsonb_build_object('need', r.need,   -- SALVAGE (3690-salvage.sql)
         'weapon', jsonb_build_object('have', coalesce(c.weapon, 0), 'rare', r.rare_weapon, 'very_rare', r.very_rare_weapon),
         'armor', jsonb_build_object('have', coalesce(c.armor, 0), 'rare', r.rare_armor, 'very_rare', r.very_rare_armor)))
         from public.hr_salvage_rules r left join public.salvage_counts c on c.user_id = p_user where r.id) else '{}'::jsonb end;$n$))) e loop
    v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
    if v_n <> 1 then raise exception 'SPLICE: hr_trait_pieces_view holds the line % times: %', v_n, left(v_e->>0, 120); end if;
    v_def := replace(v_def, v_e->>0, v_e->>1);
  end loop;
  execute v_def;
end $mig$;
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_mold_facts(public.trait_pieces)'::regprocedure), chr(13), ''); v_e jsonb; v_n int;
begin
  if position('SALVAGE (3690-salvage.sql)' in v_def) > 0 then return; end if;
  for v_e in select e.value from jsonb_array_elements(jsonb_build_array(
jsonb_build_array($o$  if p_piece.rarity not in ('rare', 'very_rare') or not public.hr_flag_on('hearth_molds') then return '{}'::jsonb; end if;$o$,
$n$  -- SALVAGE (3690-salvage.sql): a Rare's second Trait has the same price
  if p_piece.rarity not in ('rare', 'very_rare') or not (public.hr_flag_on('hearth_molds') or (p_piece.rarity = 'rare' and public.hr_flag_on('piece_salvage')))
     or exists (select 1 from public.hr_piece_fixed f where f.item_id = p_piece.base) then return '{}'::jsonb; end if;$n$))) e loop
    v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
    if v_n <> 1 then raise exception 'SPLICE: hr_mold_facts holds the line % times: %', v_n, left(v_e->>0, 120); end if;
    v_def := replace(v_def, v_e->>0, v_e->>1);
  end loop;
  execute v_def;
end $mig$;

-- ── §5 GRANTS ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_piece_salvage(integer,uuid[],uuid)', 'public.hr_salvage_raise(integer,uuid,bigint,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_piece_salvage(int, uuid[], uuid), public.hr_salvage_raise(int, uuid, bigint, uuid) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_piece_salvage', 'hr_salvage_raise');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_piece_salvage', 'p_slot integer, p_pieces uuid[], p_idem uuid', 'authenticated',
   '3690-salvage.sql: ITEMS - destroys the caller''s own free Rares, all or none, for Weapon Parts and Armor Parts (a count on the account); no gold'),
  ('hr_salvage_raise', 'p_slot integer, p_piece uuid, p_fee bigint, p_idem uuid', 'authenticated',
   '3690-salvage.sql: MONEY - burns the server''s fee and parts of the Rare''s kind, holds the caller''s own Rare and draws two Traits once; refuses quote_changed');

-- ── §6 THE SELF-CHECK (CLAUDE.md §4), on a throwaway account, rolled back ──
--   (a) an armor and a weapon salvaged: gone, their parts each on its own count, no gold, no sale of the day's and no buyback; again: nothing
--   (b) a locked one, the switch off: each refuses and nothing moves
--   (c) short of armor parts refused, whatever the weapon parts; then paid once, held with two Traits, and a Very Rare once one is chosen
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000003440001';
  v jsonb; v_ids uuid[] := '{}'; v_x uuid; v_t text; v_hunt text; v_base text; v_slot text; v_p0 bigint; v_key uuid := gen_random_uuid(); v_fee bigint; v_row public.trait_pieces%rowtype; v_left text;
begin
  begin
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'salvage §6 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'salvage §6: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key in ('trait_pieces', 'piece_salvage');
    foreach v_slot in array array['body', 'weapon', 'body'] loop
      select t.trait_id, t.source into v_t, v_hunt from public.hr_piece_traits t where t.slot = v_slot order by t.trait_id limit 1;
      select min(b.item_id) into v_base from public.hr_item_slots b where b.equip_slot = v_slot and not exists (select 1 from public.hr_piece_fixed f where f.item_id = b.item_id);
      insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
        values (v_u, 0, v_base, v_slot, 60, 'rare', jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 1)), v_hunt, 0, 1, gen_random_uuid(), 1, 1000) returning id into v_x;
      v_ids := v_ids || v_x;
    end loop;
    v_p0 := public.hr_purse_of(v_u); v_left := public.hr_trait_pieces_view(v_u, 0)->>'sell_left';
    -- (b)
    update public.trait_pieces set locked = true where id = v_ids[2];
    if public.hr_piece_salvage(0, v_ids[1:2], v_key)->>'error' is distinct from 'item_locked' then raise exception 'salvage §6(b): a locked Rare'; end if;
    update public.trait_pieces set locked = false where id = v_ids[2];
    update public.hr_flags set enabled = false where key = 'piece_salvage';
    if public.hr_piece_salvage(0, v_ids[1:2], v_key)->>'error' is distinct from 'not_open' then raise exception 'salvage §6(b): off, it answered'; end if;
    update public.hr_flags set enabled = true where key = 'piece_salvage';
    if (select count(*) from public.trait_pieces where user_id = v_u) <> 3 or exists (select 1 from public.salvage_counts where user_id = v_u) then
      raise exception 'salvage §6(b): a refused press moved something'; end if;
    -- (a)
    v := public.hr_piece_salvage(0, v_ids[1:2], v_key);
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.trait_pieces where user_id = v_u) <> 1 or public.hr_purse_of(v_u) <> v_p0
       or not exists (select 1 from public.salvage_counts c, public.hr_salvage_rules r where c.user_id = v_u and c.weapon = r.rare_weapon and c.armor = r.rare_armor)
       or v->'pieces'->'salvage'->'armor'->>'have' is distinct from (select r.rare_armor::text from public.hr_salvage_rules r)
       or v->'pieces'->>'sell_left' is distinct from v_left or jsonb_array_length(public.hr_store_sales_of(v_u)) <> 0 then
      raise exception 'salvage §6(a): it answered %', left(v::text, 300); end if;
    v := public.hr_piece_salvage(0, v_ids[1:2], v_key);
    if v->>'replayed' is distinct from 'true' or (select c.weapon + c.armor from public.salvage_counts c where c.user_id = v_u) <> (select r.rare_weapon + r.rare_armor from public.hr_salvage_rules r) then
      raise exception 'salvage §6(a): the same press again answered %', left(v::text, 200); end if;
    -- (c)
    select * into v_row from public.trait_pieces where id = v_ids[3];
    v_fee := public.hr_forge_fee(v_row.rarity, v_row.item_level, v_row.traits);
    update public.salvage_counts c set weapon = 1000, armor = (select r.need - 1 from public.hr_salvage_rules r where r.id) where c.user_id = v_u;
    if public.hr_salvage_raise(0, v_ids[3], v_fee, gen_random_uuid())->>'error' is distinct from 'salvage_short' then raise exception 'salvage §6(c): weapon parts bought an armor''s Trait'; end if;
    update public.salvage_counts c set armor = c.armor + 1 where c.user_id = v_u;
    perform public.hr_purse_move(v_u, v_fee, 0);
    v_p0 := public.hr_purse_of(v_u);
    if public.hr_salvage_raise(0, v_ids[3], v_fee - 1, gen_random_uuid())->>'error' is distinct from 'quote_changed' then raise exception 'salvage §6(c): another price was taken'; end if;
    v := public.hr_salvage_raise(0, v_ids[3], v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or public.hr_purse_of(v_u) <> v_p0 - v_fee or not exists (select 1 from public.salvage_counts c where c.user_id = v_u and c.armor = 0 and c.weapon = 1000)
       or (select cardinality(f.offer) from public.hearth_forgings f where f.piece_id = v_ids[3]) <> 2 then raise exception 'salvage §6(c): the raise answered %', left(v::text, 300); end if;
    select f.offer[1] into v_t from public.hearth_forgings f where f.piece_id = v_ids[3];
    v := public.hr_forge_pick(0, v_ids[3], v_t, gen_random_uuid());
    select * into v_row from public.trait_pieces where id = v_ids[3];
    if coalesce(v->>'ok', '') <> 'true' or v_row.rarity <> 'very_rare' or v_row.escrow is not null or v_row.traits->1->>'id' is distinct from v_t then
      raise exception 'salvage §6(c): the Rare reads % after %', to_jsonb(v_row), left(v::text, 200); end if;
    raise exception using errcode = 'HR944', message = 'salvage §6 complete - rolling back';
  exception when sqlstate 'HR944' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = v_u) or exists (select 1 from public.salvage_counts where user_id = v_u) then raise exception 'salvage §6: a probe row leaked'; end if;
  if exists (select 1 from public.hr_account_unmapped()) then raise exception 'salvage §6: a uuid column no account deletion knows'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'salvage: parts by kind and no gold for Rares, a second Trait once; all green';
end $chk$;
