-- supabase/current/hr_market_pieces.sql: hr_market_pieces AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_market_pieces

CREATE OR REPLACE FUNCTION public.hr_market_pieces(p_user uuid, p_slot integer, p_piece_slot text DEFAULT NULL::text, p_rarity text DEFAULT NULL::text, p_after text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_trait text DEFAULT NULL::text, p_min_rank integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_g jsonb; v_uid uuid; v_lim int := least(50, greatest(1, coalesce(p_limit, 50)));
  v_after_ask bigint; v_after_id uuid; v_rows jsonb; v_n int; v_next text;
  v_rank int := coalesce(p_min_rank, 1);   -- MARKET-TRAIT-FILTER (1550-market-trait-filter.sql)
begin
  -- MARKET-PIECES (1271-market-pieces.sql): the open piece listings, cheapest first (then by listing id), filtered by the piece's equip slot
  -- and rarity, a page at a time. Each row is the piece as a buyer needs it and nothing of its seller: no account, hero, name or piece id.
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_pieces');
  if v_g is not null then return v_g; end if;
  if not (select enabled from public.hr_market_config) then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  v_uid := case when coalesce(nullif(current_setting('role', true), 'none'), session_user) = 'hr_engine'
                then coalesce(p_user, auth.uid()) else auth.uid() end;
  if p_piece_slot is not null and p_piece_slot !~ '^[a-z0-9_]{1,32}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'slot')); end if;
  if p_rarity is not null and p_rarity not in ('rare', 'very_rare', 'signature', 'mold', 'hearthforged') then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'rarity')); end if;
  -- MARKET-TRAIT-FILTER (1550-market-trait-filter.sql): one Trait, and the lowest rank it may have (with no Trait named: of any of its Traits).
  if p_trait is not null and p_trait !~ '^[a-z0-9_]{1,64}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'trait')); end if;
  if v_rank < 1 or v_rank > 10 then
    return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'min_rank')); end if;
  -- THE CURSOR: '<ask>_<listing id, 32 hex>', the `next` of the page before (catalogue-shaped, so the edge's reader passes it untouched).
  if p_after is not null then
    if p_after !~ '^[0-9]{1,10}_[0-9a-f]{32}$' then
      return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'after')); end if;
    v_after_ask := split_part(p_after, '_', 1)::bigint;
    v_after_id  := split_part(p_after, '_', 2)::uuid;
  end if;
  -- one row past the page tells whether a next page exists (no empty last page)
  select coalesce(jsonb_agg(jsonb_build_object(
           'listing_id', x.id, 'ask', x.ask, 'expires_at', x.expires_at, 'mine', x.user_id = v_uid,
           'piece', jsonb_build_object('base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'il', p.item_level, 'traits', p.traits,
                                       'signature', p.signature, 'ground', p.hunt_id, 'depth', p.depth)
                    -- HEARTH-MOLDS (2672-hearth-molds.sql): a mold is its recipe. A Hearthforged item's maker is not told: it is often the seller
                    || case when p.rarity = 'mold' then jsonb_build_object('mold', public.hr_mold_recipe(p.id)) else '{}'::jsonb end)
           order by x.ask, x.id) filter (where x.rn <= v_lim), '[]'::jsonb),
         count(*)::int,
         max(x.ask::text || '_' || replace(x.id::text, '-', '')) filter (where x.rn = v_lim)
    into v_rows, v_n, v_next
    from (select l.*, row_number() over (order by l.ask, l.id) as rn
            from public.market_piece_listings l
           where l.expires_at > now()
             and (p_piece_slot is null or l.piece_slot = p_piece_slot)
             and (p_rarity is null or l.rarity = p_rarity)
             -- MARKET-TRAIT-FILTER: one lookup by primary key an open listing. A scalar subquery on purpose: as one EXISTS over both tables the
             -- planner may answer it by hashing every piece ever found (S-170, finding 2; tests/market-pieces-db.mjs MP-4). Past about 10,000
             -- open pieces the Traits belong on the listing row.
             and ((p_trait is null and v_rank = 1) or (
                   select exists (select 1 from jsonb_array_elements(q.traits) e
                                   where (p_trait is null or e->>'id' = p_trait) and (e->>'rank')::int >= v_rank)
                     from public.trait_pieces q where q.id = l.piece_id))
             and (v_after_ask is null or (l.ask, l.id) > (v_after_ask, v_after_id))
           order by l.ask, l.id
           limit v_lim + 1) x
    join public.trait_pieces p on p.id = x.piece_id;
  if v_n <= v_lim then v_next := null; end if;
  return jsonb_build_object('ok', true, 'pieces', v_rows, 'next', v_next, 'rules', public.hr_market_rules(),
                            -- MARKET-TRAIT-FILTER: what was applied, so a page never passes for filtered when the edge dropped the ask
                            'by_trait', jsonb_build_object('trait', p_trait, 'min_rank', v_rank));
end $function$;
