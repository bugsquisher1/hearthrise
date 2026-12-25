-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2836-signature-own-price.sql — THE STORE PAYS FOR A SIGNATURE BY ITS OWN DROP HOURS (claude/project-thread-j8kh6k,
--   2026-12-25; Security's read of 2833, S-375).
--
-- STATUS: supabase/migration-notes/2836-signature-own-price.sql.json (STAGED until the Coordinator applies it).
-- ORDER: BEFORE the hr-accrue deploy that starts dropping Klappa's Klub every 10 hours, with 2830, 2831 and 2833. No begin/commit (CLAUDE.md §2).
-- WHAT. The store's bid is a quarter of a tenth of the hours a piece takes to find. Every Signature was priced at the rarity's 45 hours; Klappa's
--   Klub drops every 10 (src/data/signatures.js SIGNATURE_DROPS `hours`), so at 45 hours' price it would mint 4.5 times a Signature's gold an hour.
--   Now a Signature with drop hours of its own is priced on them: the Klub 3,284 gp at item Level 5, not 14,781. Every other piece keeps its price.
-- THE ONE PLACE: hr_signature_hours_pm(signature), null for a Signature that drops at the rarity's hours. ITS TWIN: src/core/piece-value.js
--   pieceStoreBid, which reads SIGNATURE_DROPS (tests/signature-upgrade-db.mjs SU-7 holds the two equal over every Signature and item Level).
-- READERS: hr_trait_pieces_view (the `sell` a player sees), hr_piece_sell (what it pays), and the Market's lowest price for a Signature:
--   hr_market_piece_list (the image 2672 leaves), which must take the price the screen suggests from `sell`. One line each, pinned by md5; a
--   second apply finds the mark and changes nothing. NOT CHANGED: hr_piece_store_bid itself and hr_market_piece_band, so the Market's highest
--   price stays; hr_market_piece_buy never reads the lowest; hr_market_piece_wants, since no Wanted meets a Signature (hr_market_piece_meets).
-- EXPLOIT SURFACE: none added: two internal functions granted to nobody; a price only falls. REVERSIBLE: hr_signature_hours_pm answering null.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_piece_store_bid(text,integer,integer)') is null or to_regclass('public.hr_piece_value_rules') is null then
    raise exception 'PRECONDITION: the piece price first (1655)'; end if;
end $mig$;

create or replace function public.hr_signature_hours_pm(p_signature text)
returns bigint language plpgsql immutable set search_path = public, pg_catalog as $fn$
begin
  -- SIGNATURE-PRICE (2836-signature-own-price.sql; src/data/signatures.js SIGNATURE_DROPS `hours` is its twin): milli-hours, null at the rarity's own
  return case p_signature when 'klappas_club' then 10000::bigint end;
end $fn$;

create or replace function public.hr_piece_bid(p_piece public.trait_pieces)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare r public.hr_piece_value_rules%rowtype; v_h bigint;
begin
  -- SIGNATURE-PRICE (2836-signature-own-price.sql; src/core/piece-value.js pieceStoreBid): the store's price of one piece: a Signature that drops at
  -- hours of its own on those hours (it carries no Trait, so rank 1), by hr_piece_store_bid's arithmetic; every other piece hr_piece_store_bid's own
  v_h := public.hr_signature_hours_pm(p_piece.signature);
  if v_h is null then
    return public.hr_piece_store_bid(p_piece.rarity, p_piece.item_level,
             (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(p_piece.traits) t)); end if;
  select * into r from public.hr_piece_value_rules where id;
  if r.id is null then return null; end if;
  return div(r.floor_share_pm::numeric * div(r.share_pm::numeric * v_h * 1000 * public.hr_wage(coalesce(p_piece.item_level, 1)), 1000000000), 1000)::bigint;
end $fn$;

do $mig$
declare
  c_mark constant text := 'SIGNATURE-PRICE (2836-signature-own-price.sql)';
  v_edits constant jsonb := jsonb_build_array(
    jsonb_build_object('f', 'hr_piece_sell(integer,uuid,bigint,uuid)', 'md5', 'bcb49abca98480e83f0bdd5895f55b7d', 'e', jsonb_build_array(
      jsonb_build_array($o$  v_bid := public.hr_piece_store_bid(v_p.rarity, v_p.item_level,
             (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(v_p.traits) t));$o$,
$n$  v_bid := public.hr_piece_bid(v_p);   -- SIGNATURE-PRICE (2836-signature-own-price.sql)$n$))),
    jsonb_build_object('f', 'hr_trait_pieces_view(uuid,integer)', 'md5', '955daa5abeada2c356f7de34d4a95c3d', 'e', jsonb_build_array(
      jsonb_build_array($o$      'sell', public.hr_piece_store_bid(p.rarity, p.item_level,
                (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(p.traits) t)),$o$,
$n$      /* SIGNATURE-PRICE (2836-signature-own-price.sql) */
      'sell', case when p.signature is null then public.hr_piece_store_bid(p.rarity, p.item_level,
                (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(p.traits) t)) else public.hr_piece_bid(p) end,$n$))),
    jsonb_build_object('f', 'hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', 'md5', '9b9f1fd61238036050102effc1e041a6', 'e', jsonb_build_array(
      jsonb_build_array($o$    if v_floor is null then perform public.hr_reject('not_tradeable', jsonb_build_object('why', 'no_price')); end if;$o$,
$n$    -- SIGNATURE-PRICE (2836-signature-own-price.sql): a Signature's lowest price is what the store pays for that Signature
    if v_floor is not null and v_p.signature is not null then v_floor := public.hr_piece_bid(v_p); end if;
    if v_floor is null then perform public.hr_reject('not_tradeable', jsonb_build_object('why', 'no_price')); end if;$n$))));
  v_f jsonb; v_e jsonb; v_oid oid; v_src text; v_def text; v_n int;
begin
  for v_f in select e.value from jsonb_array_elements(v_edits) e loop
    v_oid := to_regprocedure('public.' || (v_f->>'f'));
    if v_oid is null then raise exception 'PIN: % is missing', v_f->>'f'; end if;
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = v_oid);
    continue when position(c_mark in v_src) > 0;
    if md5(v_src) is distinct from v_f->>'md5' then raise exception 'PIN: % is not the image this file splices (md5 %): another file moved it; re-derive', v_f->>'f', md5(v_src); end if;
    v_def := replace(pg_get_functiondef(v_oid), chr(13), '');
    for v_e in select e.value from jsonb_array_elements(v_f->'e') e loop
      v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
      if v_n <> 1 then raise exception 'SPLICE: % holds the line % times: %', v_f->>'f', v_n, left(v_e->>0, 120); end if;
      v_def := replace(v_def, v_e->>0, v_e->>1);
    end loop;
    execute v_def;
  end loop;
end $mig$;

do $mig$
declare v_role text; v_sig text;
begin
  foreach v_sig in array array['public.hr_signature_hours_pm(text)', 'public.hr_piece_bid(public.trait_pieces)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4): the Klub's price, every other Signature's unmoved, every reader on the one function, no grant ──
do $$
declare v_p public.trait_pieces%rowtype; v_s text; v_il int; v_n int := 0;
begin
  v_p := null; v_p.rarity := 'signature'; v_p.slot := 'weapon'; v_p.traits := '[]'::jsonb;
  for v_s in select s.signature_id from public.hr_piece_signatures s loop
    foreach v_il in array array[0, 5, 20, 60, 160] loop
      v_p.signature := v_s; v_p.item_level := v_il;
      if v_s <> 'klappas_club' and public.hr_piece_bid(v_p) is distinct from public.hr_piece_store_bid('signature', v_il, 1) then raise exception 'VERIFY: % changed price', v_s; end if;
      if v_s = 'klappas_club' and abs(public.hr_piece_bid(v_p) * 4.5 - public.hr_piece_store_bid('signature', v_il, 1)) > 5 then raise exception 'VERIFY: the Klub is priced at %', public.hr_piece_bid(v_p); end if;
      v_n := v_n + 1;
    end loop;
  end loop;
  if v_n < 50 then raise exception 'VERIFY: only % prices read', v_n; end if;
  if (select count(*) from pg_proc p where p.oid in ('public.hr_piece_sell(integer,uuid,bigint,uuid)'::regprocedure, 'public.hr_trait_pieces_view(uuid,integer)'::regprocedure)
        and p.prosrc like '%public.hr_piece_bid(%') <> 2 then raise exception 'VERIFY: the price shown and the price paid are not one'; end if;
  if (select p.prosrc not like '%v_floor := public.hr_piece_bid(v_p)%' from pg_proc p where p.oid = 'public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)'::regprocedure) then raise exception 'VERIFY: the Market''s lowest price is not the store''s'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r), unnest(array['public.hr_signature_hours_pm(text)', 'public.hr_piece_bid(public.trait_pieces)']) f(s)
              where has_function_privilege(g.r, f.s, 'execute')) then raise exception 'VERIFY: a client role reaches the price'; end if;
  raise notice 'signature-own-price: % prices read', v_n;
end $$;
