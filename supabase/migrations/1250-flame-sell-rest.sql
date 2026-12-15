-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1250-flame-sell-rest.sql — "SELL THE REST": THE STOKE RULE'S sell_rest SELLS THE REMAINS THE FIRE DID NOT TAKE, IN THE
--   SETTLE (cloud lane claude/project-thread-sv3499, 2026-12-14; 21-flame-temper-imbue-loot.md section 1.4/1.5, 12-targets.md 9.5b "owed").
--
-- STATUS: supabase/migration-notes/1250-flame-sell-rest.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1159 (hr_flame_settle's image), 1169 (the bag_full splice) and every
--   file on its base. EDGE: none (the engine's claims are unchanged; the server nets the sale off the member's delta as it nets the burn).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §7 self-check.
--
-- ── THE GAP IT CLOSES ─────────────────────────────────────────────────────────
-- hr_flame_stoke_set stores `sell_rest` (1063's clamp) and the Hearth's plan names "Sell the rest", but no settle read it: Remains past the
-- fire's room landed in the bag every window and piled (gold-sinks note 2026-12-12; 12-targets 9.5b "owed").
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- hunt_flame gains `sold` (items) and `sold_gold`: what each hunt's settles sold (the return card's line, hr_flame_view `hunts`).
-- hr_flame_settle RESTATED WHOLE (1159's image, its lines marked 1250): after each company's walk, when its stoke rule says sell_rest, every
--   unit a hunt's walk SAW and did not burn is sold at hr_hunt_vendor_value's bid: one hr_purse_move and ONE player_ledger row a hunt and
--   window (kind hunt, intent loot_sell: hr_gold_kind files it hunt_sale; meta { reason flame_sell, items { item: { qty, unit } }, gold }).
--   A locked item, an item with no bid, and the cover's spare (1159) are never sold and land in the bag as before. hr.flame_sold
--   ({ session: { item: units } }) carries the sale to hr_flame_net and the bag_full proof in the same transaction; hr.flame_sold_gold
--   ({ account: gold }) carries the gold to the gold_out proof (S-112 C-1).
--   ONLY the read's `flame` list sells: the Remains no trade makes things from (1157). Bones, Big Bones and Grave Dust are a trade's
--   materials, never claimed by an honest engine, and the sale skips any other item a claim names (S-112 C-2); the loot plan's Sell
--   (Dispatch loot) sells those.
-- hr_flame_net RESTATED WHOLE (1074's): the member lands net of the burn AND the sale; the journal's meta.flame still names the burn only.
-- hr_hunt_settle_session SPLICED (marker FLAME-SELL-REST, after 1169's BAG-FULL-BURNED): the bag_full proof's kinds gain every kind this
--   window sold for the session (the engine counted it as a pickup, as it counts the burned); and (S-112 C-1) the gold_out proof reads the
--   purse less this settle's sale to the account (hr.flame_sold_gold), as it reads it less the window's store bill (hr.purse_pending): the
--   engine never sees the sale, so without it an honest gold_out window whose sale reached the dearest store row was refused
--   end_not_proven, re-read and forfeited at the sixth refusal.
-- hr_flame_view RESTATED WHOLE (1074's): each of `hunts` gains `sold_gold`.
-- hr_ledger_fold_model RESTATED WHOLE (1047's): hunt loot_sell folds into the hour like vendor_cover.
--
-- ── CONCURRENCY AND IDEMPOTENCY ───────────────────────────────────────────────
-- Inside hr_hunt_apply_instance under its hero locks, the purses locked before the flame row; one commit a window (the commit's own
-- intent idempotency): a replayed window answers its stored result before this runs. create or replace: a second apply writes the same bodies.
--
-- ── EXPLOIT SURFACE DELTA (pre-EA Security list: 13-security-list.md S-112, a money surface) ──
-- Gold is minted from Remains the server's own walk saw: every claim is re-proved (bad_flame, flame_when, flame_order, flame_over against
--   the member's own delta, the per-kill fuel cap through v_burnable) before the walk, and the price is the catalogue's bid. A forged claim
--   cannot sell more than the delta it is held to, and the same units never land: hr_flame_net takes them off. The rule itself is the
--   player's own (hr_flame_stoke_set, clamped). The gold equals what Dispatch loot would pay for the same stack in town.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- Off (the default): one jsonb read a company. On: a catalogue read a sold item, one purse move, one ledger row and one hunt_flame update a
--   hunt with a sale (folded into the hour by the hourly journal). tests/per-player-cost.mjs measures the default rule (off): unchanged.
--
-- REVERSIBILITY: restate 1159's settle, 1074's net and view, 1047's model; the splice's anchor is its own pre image; the columns can stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS: the bodies this file restates or splices are the images it read ──
do $pre$
begin
  if position('FLAME-SPARES-COVER (1159-flame-spares-cover.sql)' in (select prosrc from pg_proc where oid = 'public.hr_flame_settle(uuid,text,jsonb)'::regprocedure)) = 0 then
    raise exception 'flame-sell-rest §0: hr_flame_settle is not 1159''s image: re-derive this restatement'; end if;
  if position('INNER-FLAME (1074-inner-flame-luck.sql): a member with no `flame` claim lands its delta' in (select prosrc from pg_proc where oid = 'public.hr_flame_net(jsonb)'::regprocedure)) = 0 then
    raise exception 'flame-sell-rest §0: hr_flame_net is not 1074''s image'; end if;
  if position('BAG-FULL-BURNED' in (select prosrc from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure)) = 0 then
    raise exception 'flame-sell-rest §0: hr_hunt_settle_session has no BAG-FULL-BURNED splice (1169 first)'; end if;
  -- 1074's image, or this file's own on a retried apply (its `units` line gains sold_gold, so 1074's closing anchor is gone)
  if position('''units'', x.units)' in (select prosrc from pg_proc where oid = 'public.hr_flame_view(uuid,integer)'::regprocedure)) = 0
     and position('FLAME-SELL-REST (1250-flame-sell-rest.sql)' in (select prosrc from pg_proc where oid = 'public.hr_flame_view(uuid,integer)'::regprocedure)) = 0 then
    raise exception 'flame-sell-rest §0: hr_flame_view is neither 1074''s image nor this file''s'; end if;
  if position('p_intent = ''vendor_cover''' in (select prosrc from pg_proc where oid = 'public.hr_ledger_fold_model(text,text)'::regprocedure)) = 0 then
    raise exception 'flame-sell-rest §0: hr_ledger_fold_model is not 1047''s image'; end if;
  if public.hr_gold_kind('hunt', 'loot_sell', gen_random_uuid()) is distinct from 'hunt_sale' then
    raise exception 'flame-sell-rest §0: hr_gold_kind no longer files loot_sell as hunt_sale'; end if;
  if to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null or to_regprocedure('public.hr_item_locked(uuid,integer,text)') is null
     or to_regclass('public.hr_hunt_vendor_value') is null then
    raise exception 'flame-sell-rest §0: a function or table this file reads is missing'; end if;
end $pre$;

-- ── §1 THE HUNT'S SALE, KEPT FOR THE RETURN CARD ──
alter table public.hunt_flame add column if not exists sold jsonb not null default '{}'::jsonb;
alter table public.hunt_flame add column if not exists sold_gold bigint not null default 0;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.hunt_flame'::regclass and conname = 'hunt_flame_sold_shape') then
    alter table public.hunt_flame add constraint hunt_flame_sold_shape check (jsonb_typeof(sold) = 'object' and sold_gold >= 0); end if;
end $mig$;
comment on column public.hunt_flame.sold is '1250-flame-sell-rest.sql: the Remains this hunt''s settles sold under the stoke rule''s sell_rest (items to units). Written by hr_flame_settle only.';
comment on column public.hunt_flame.sold_gold is '1250-flame-sell-rest.sql: the gold those sales paid (the catalogue''s vendor bid). Written by hr_flame_settle only.';

-- ── §2 hr_flame_settle, RESTATED WHOLE (1159's image + the lines marked 1250) ──
create or replace function public.hr_flame_settle(p_instance uuid, p_hunt text, p_members jsonb)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_claims_max constant int := 4000;   -- a fuse on a window's claim list, not a balance figure (a 10-minute window of a four drops ~80)
  v_m jsonb; v_x jsonb; v_u uuid; v_seq bigint := -1; v_from bigint; v_to bigint;
  v_items jsonb; v_kills bigint; v_sum jsonb; v_ok boolean; v_k text; v_v numeric;
  v_spans jsonb; v_drops jsonb; v_tops jsonb; f public.company_flame%rowtype; v_keep int; v_w jsonb; v_sid text; v_b jsonb;
  v_out jsonb := '{}'::jsonb; v_burnable jsonb := '{}'::jsonb; v_claims jsonb := '[]'::jsonb;
  v_spare jsonb := '{}'::jsonb; v_c jsonb; v_q bigint; v_cap bigint;
  -- 1250 SELL THE REST
  v_slots jsonb := '{}'::jsonb; v_walked jsonb; v_sold_out jsonb := '{}'::jsonb; v_si jsonb; v_lines jsonb; v_it text; v_n bigint;
  v_unit bigint; v_g bigint; v_un bigint; v_purse bigint; v_got jsonb; v_paid jsonb := '{}'::jsonb; v_fuel jsonb;
begin
  -- INNER-FLAME (1074-inner-flame-luck.sql): called by hr_hunt_apply_instance under its locks, only when a member carries `flame`.
  -- FLAME-SPARES-COVER (1159-flame-spares-cover.sql): a window's sell-to-cover keeps its units of the window's loot out of the walk.
  -- FLAME-SELL-REST (1250-flame-sell-rest.sql): a company whose stoke rule says sell_rest sells the Remains its walk did not burn at the
  --   vendor's bid, one `loot_sell` journal row a hunt; hr.flame_sold names them for hr_flame_net and the bag_full proof, hr.flame_sold_gold
  --   the gold each account was paid for the gold_out proof (the engine never sees the sale).
  perform set_config('hr.flame_burned', '', true);
  perform set_config('hr.flame_sold', '', true);
  perform set_config('hr.flame_sold_gold', '', true);
  if not public.hr_flag_on('inner_flame') then perform public.hr_reject('flame_dark'); end if;
  -- (1) every claim's shape, order and span; each member's claim is a subset of its own delta's loot
  for v_m in select e.value from jsonb_array_elements(p_members) e order by (e.value->>'user')::uuid, (e.value->>'slot')::int loop
    continue when not (v_m ? 'flame');
    if jsonb_typeof(v_m->'flame') <> 'array' or jsonb_array_length(v_m->'flame') > c_claims_max then
      perform public.hr_reject('bad_flame', jsonb_build_object('session', v_m->'session')); end if;
    select floor(extract(epoch from h.settled_to) * 1000)::bigint into v_from from public.hunt_sessions h where h.id = (v_m->>'session')::uuid;
    begin v_to := floor(extract(epoch from (v_m->'hunt'->>'to')::timestamptz) * 1000)::bigint;
    exception when others then v_to := null; end;
    if v_from is null or v_to is null then perform public.hr_reject('bad_flame', jsonb_build_object('session', v_m->'session', 'why', 'span')); end if;
    v_sum := '{}'::jsonb;
    for v_x in select e.value from jsonb_array_elements(v_m->'flame') e loop
      if jsonb_typeof(v_x) <> 'array' or jsonb_array_length(v_x) <> 4
         or jsonb_typeof(v_x->0) <> 'number' or (v_x->>0) !~ '^[0-9]{1,15}$'
         or jsonb_typeof(v_x->1) <> 'number' or (v_x->>1) !~ '^[0-9]{1,9}$'
         or jsonb_typeof(v_x->2) <> 'string' or (v_x->>2) !~ '^[a-z0-9_]{1,64}$'
         or jsonb_typeof(v_x->3) <> 'number' or (v_x->>3) !~ '^[1-9][0-9]{0,8}$' then
        perform public.hr_reject('bad_flame', jsonb_build_object('session', v_m->'session', 'entry', v_x)); end if;
      if (v_x->>0)::bigint < v_from or (v_x->>0)::bigint > v_to then
        perform public.hr_reject('flame_when', jsonb_build_object('session', v_m->'session', 'at_ms', v_x->0, 'from', v_from, 'to', v_to)); end if;
      v_sum := v_sum || jsonb_build_object(v_x->>2, coalesce((v_sum->>(v_x->>2))::bigint, 0) + (v_x->>3)::bigint);
      v_claims := v_claims || jsonb_build_array(jsonb_build_array((v_x->>1)::bigint, (v_x->>0)::bigint, v_m->>'session', v_x->>2, (v_x->>3)::bigint, v_m->>'user'));
    end loop;
    v_items := case when jsonb_typeof(v_m->'delta'->'items') = 'object' then v_m->'delta'->'items' else '{}'::jsonb end;
    select e.key into v_k from jsonb_each(v_sum) e
     where e.value::numeric > coalesce(case when jsonb_typeof(v_items->e.key) = 'number' then (v_items->>e.key)::numeric end, 0) limit 1;
    if v_k is not null then
      perform public.hr_reject('flame_over', jsonb_build_object('session', v_m->'session', 'item', v_k, 'claimed', v_sum->v_k, 'delta', v_items->v_k)); end if;
    -- burnable: the member's gross of every claimed item inside the kill bound (else nothing of it burns; hr_hunt_apply_member judges it)
    v_kills := case when jsonb_typeof(v_m->'delta'->'journal'->'meta'->'kills') = 'number' then greatest(0, (v_m->'delta'->'journal'->'meta'->>'kills')::numeric::bigint) else 0 end;
    v_ok := not exists (select 1 from jsonb_each(v_sum) e
                         where coalesce((v_items->>e.key)::numeric, 0) > public.hr_flame_fuel_cap(p_hunt, e.key, v_kills));
    v_burnable := v_burnable || jsonb_build_object(v_m->>'session', v_ok);
    -- 1159 THE FIRE SPARES THE COVER: each item the window's sell-to-cover sells (hr_hunt_apply_member (5b), `hunt.cover`, units) keeps
    -- that many of the window's own loot out of the walk, so the member lands at least what its cover sells (else cover_over refused it)
    v_c := case when jsonb_typeof(v_m->'hunt'->'cover') = 'object' then v_m->'hunt'->'cover' else '{}'::jsonb end;
    if v_c <> '{}'::jsonb then
      v_spare := v_spare || jsonb_build_object(v_m->>'session', (
        select coalesce(jsonb_object_agg(e.key, greatest(0, coalesce(case when jsonb_typeof(v_items->e.key) = 'number' then (v_items->>e.key)::numeric end, 0)
                                                           - (e.value #>> '{}')::numeric)::bigint), '{}'::jsonb)
          from jsonb_each(v_c) e where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0 and v_sum ? e.key));
    end if;
  end loop;
  -- the seqs are one order across the whole settle, each used once (the engine's: hr_flame_walk walks them in it, and a drop whose instant
  -- stands before the walk's clock goes on at the clock, so the order alone decides; every instant is already inside its hero's span)
  for v_x in select e.value from jsonb_array_elements(v_claims) e order by (e.value->>0)::bigint loop
    if (v_x->>0)::bigint <= v_seq then
      perform public.hr_reject('flame_order', jsonb_build_object('seq', v_x->0, 'at_ms', v_x->1)); end if;
    v_seq := (v_x->>0)::bigint;
  end loop;
  -- (2) each company's fire, walked once over its heroes' spans and drops
  for v_u in select distinct (e.value->>'user')::uuid from jsonb_array_elements(p_members) e where e.value ? 'flame' order by 1 loop
    insert into public.company_flame (user_id) values (v_u) on conflict (user_id) do nothing;
    select * into f from public.company_flame where user_id = v_u for update;
    v_spans := '[]'::jsonb; v_tops := '{}'::jsonb;
    for v_m in select e.value from jsonb_array_elements(p_members) e
                where e.value ? 'flame' and (e.value->>'user')::uuid = v_u order by (e.value->>'slot')::int loop
      v_sid := v_m->>'session';
      select floor(extract(epoch from h.settled_to) * 1000)::bigint into v_from from public.hunt_sessions h where h.id = v_sid::uuid;
      v_to := floor(extract(epoch from (v_m->'hunt'->>'to')::timestamptz) * 1000)::bigint;
      v_spans := v_spans || jsonb_build_array(jsonb_build_array(v_sid, v_from, v_to));
      v_slots := v_slots || jsonb_build_object(v_sid, (v_m->>'slot')::int);   -- 1250: whose bag a sale is journalled on
      -- a hunt that began while the fire was dark freezes here (no luck: it rolled at none; the top as of now)
      insert into public.hunt_flame (session_id, user_id, slot, luck_pm, top)
        values (v_sid::uuid, v_u, (v_m->>'slot')::int, 0, public.hr_flame_top_of(v_u)) on conflict (session_id) do nothing;
      v_tops := v_tops || jsonb_build_object(v_sid, (select hf.top from public.hunt_flame hf where hf.session_id = v_sid::uuid));
    end loop;
    -- 1159: a session's item named in v_spare burns at most its spare, its earliest drops first; the rest stays in the bag for the cover
    v_drops := '[]'::jsonb; v_walked := '{}'::jsonb;
    for v_x in select e.value from jsonb_array_elements(v_claims) e
                where (e.value->>5)::uuid = v_u and coalesce((v_burnable->>(e.value->>2))::boolean, false) order by (e.value->>0)::bigint loop
      v_q := (v_x->>4)::bigint;
      if v_spare ? (v_x->>2) and (v_spare->(v_x->>2)) ? (v_x->>3) then
        v_cap := (v_spare->(v_x->>2)->>(v_x->>3))::bigint;
        v_q := least(v_q, v_cap);
        v_spare := jsonb_set(v_spare, array[v_x->>2, v_x->>3], to_jsonb(v_cap - v_q));
      end if;
      continue when v_q <= 0;
      v_drops := v_drops || jsonb_build_array(jsonb_build_array(v_x->1, v_x->2, v_x->3, v_q));
      -- 1250: what the walk sees of each session's items (the cover's spare already out: the cover sells those, never this sale)
      v_walked := jsonb_set(v_walked, array[v_x->>2], coalesce(v_walked->(v_x->>2), '{}'::jsonb)
                    || jsonb_build_object(v_x->>3, coalesce((v_walked->(v_x->>2)->>(v_x->>3))::bigint, 0) + v_q));
    end loop;
    select coalesce((r.keeps->>(f.stoke->>'keep'))::int, 0) into v_keep from public.hr_flame_rules r where r.id = 1;
    v_w := public.hr_flame_walk(f.height_mpts, f.flame_points, f.carry_ms, v_spans, v_drops, v_keep, v_tops);
    update public.company_flame
       set height_mpts = (v_w->>'height')::bigint, flame_points = (v_w->>'points')::bigint, carry_ms = (v_w->>'carry_ms')::bigint,
           flame_level = (v_w->>'level')::int, updated_at = now()
     where user_id = v_u;
    if (v_w->>'units')::bigint > 0 then
      -- each hunt of this company that burned, by its own session and account (tests/selfcheck-no-global-dml.mjs: declared names)
      for v_sid, v_b in select b.key, b.value from jsonb_each(v_w->'burned') b order by b.key loop
        update public.hunt_flame hf
           set burned = public.hr_jsonb_add(hf.burned, v_b),
               units = hf.units + (select coalesce(sum((x.value #>> '{}')::bigint), 0) from jsonb_each(v_b) x)
         where hf.session_id = v_sid::uuid and hf.user_id = v_u;
      end loop;
      v_out := v_out || (v_w->'burned');
    end if;
    -- 1250 SELL THE REST (21 section 1.4 "Sell the rest"; 12-targets 9.5b): the stoke rule's sell_rest sells what each hunt's walk saw and
    -- did not burn, at the catalogue's vendor bid (hr_hunt_vendor_value, as the cover sells), into the account purse (locked by
    -- hr_hunt_apply_instance before this walk). Never a locked item, never an item with no bid (both land in the bag as before), never more
    -- than the walk saw (claims re-proved above: flame_over against the member's own delta, the kill bound through v_burnable).
    if jsonb_typeof(f.stoke->'sell_rest') = 'boolean' and (f.stoke->>'sell_rest')::boolean then
      -- S-112 C-2: only what the read hands as `flame` (hr_hunt_instance_read, 1157: the fuel no trade makes things from) ever sells
      if v_fuel is null then
        v_fuel := (select coalesce(jsonb_agg(ff.item_id order by ff.item_id), '[]'::jsonb) from public.hr_flame_fuel ff
                    where not exists (select 1 from public.hr_trade_recipes r where r.inputs ? ff.item_id));
      end if;
      for v_sid, v_si in select w.key, w.value from jsonb_each(v_walked) w order by w.key loop
        v_lines := '{}'::jsonb; v_got := '{}'::jsonb; v_g := 0; v_un := 0;
        for v_it, v_n in select e.key, (e.value #>> '{}')::bigint - coalesce((v_w->'burned'->v_sid->>e.key)::bigint, 0)
                           from jsonb_each(v_si) e order by e.key loop
          continue when v_n <= 0;
          continue when not (v_fuel ? v_it);
          continue when public.hr_item_locked(v_u, (v_slots->>v_sid)::int, v_it);
          v_unit := (select vv.unit from public.hr_hunt_vendor_value vv where vv.item_id = v_it);
          continue when coalesce(v_unit, 0) <= 0;
          v_lines := v_lines || jsonb_build_object(v_it, jsonb_build_object('qty', v_n, 'unit', v_unit));
          v_got := v_got || jsonb_build_object(v_it, v_n);
          v_g := v_g + v_n * v_unit; v_un := v_un + v_n;
        end loop;
        continue when v_un = 0;
        v_purse := public.hr_purse_move(v_u, v_g, 0);
        insert into public.player_ledger (user_id, slot, kind, intent, gold, qty, meta, session_id, purse)
          values (v_u, (v_slots->>v_sid)::int, 'hunt', 'loot_sell', v_g, -v_un,
                  jsonb_build_object('reason', 'flame_sell', 'items', v_lines, 'gold', v_g), v_sid::uuid, v_purse);
        update public.hunt_flame hf
           set sold = public.hr_jsonb_add(hf.sold, v_got), sold_gold = hf.sold_gold + v_g
         where hf.session_id = v_sid::uuid and hf.user_id = v_u;
        v_sold_out := v_sold_out || jsonb_build_object(v_sid, v_got);
        v_paid := v_paid || jsonb_build_object(v_u::text, coalesce((v_paid->>(v_u::text))::bigint, 0) + v_g);
      end loop;
    end if;
  end loop;
  perform set_config('hr.flame_burned', v_out::text, true);
  perform set_config('hr.flame_sold', v_sold_out::text, true);
  perform set_config('hr.flame_sold_gold', v_paid::text, true);
end $fn$;

-- ── §3 hr_flame_net, RESTATED WHOLE (1074's image + the sale) ──
create or replace function public.hr_flame_net(p_m jsonb)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_b jsonb; v_s jsonb; v_items jsonb; v_k text; v_n bigint; v_d jsonb;
begin
  -- INNER-FLAME (1074-inner-flame-luck.sql): a member with no `flame` claim lands its delta as the edge proposed it.
  -- FLAME-SELL-REST (1250-flame-sell-rest.sql): and lands net of what hr_flame_settle sold for it (hr.flame_sold), as net of the burn.
  if p_m is null or not (p_m ? 'flame') then return p_m->'delta'; end if;
  v_b := nullif(current_setting('hr.flame_burned', true), '')::jsonb -> (p_m->>'session');
  v_s := nullif(current_setting('hr.flame_sold', true), '')::jsonb -> (p_m->>'session');
  if (v_b is null or v_b = '{}'::jsonb) and (v_s is null or v_s = '{}'::jsonb) then return p_m->'delta'; end if;
  v_d := p_m->'delta';
  v_items := v_d->'items';
  for v_k, v_n in select e.key, sum((e.value #>> '{}')::bigint)::bigint
                    from (select * from jsonb_each(coalesce(v_b, '{}'::jsonb)) union all select * from jsonb_each(coalesce(v_s, '{}'::jsonb))) e
                   group by e.key order by e.key loop
    if (v_items->>v_k)::numeric - v_n > 0 then v_items := v_items || jsonb_build_object(v_k, (v_items->>v_k)::numeric - v_n);
    else v_items := v_items - v_k; end if;
  end loop;
  v_d := jsonb_set(v_d, '{items}', v_items);
  if jsonb_typeof(v_d->'journal') = 'object' and v_b is not null and v_b <> '{}'::jsonb then
    v_d := jsonb_set(v_d, '{journal,meta}', coalesce(case when jsonb_typeof(v_d->'journal'->'meta') = 'object' then v_d->'journal'->'meta' end, '{}'::jsonb)
                                           || jsonb_build_object('flame', jsonb_build_object('burned', v_b)));
  end if;
  return v_d;
end $fn$;

-- ── §4 THE bag_full PROOF COUNTS THE SOLD KINDS; THE gold_out PROOF READS THE PURSE LESS THE SALE (splice, marker FLAME-SELL-REST) ──
do $mig$
declare v_def text; v_old text[]; v_new text[]; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure), chr(13), '');
  if strpos(v_def, 'FLAME-SELL-REST') = 0 then
    v_old := array[$a$                                  where case when jsonb_typeof(x.value) = 'number' then (x.value #>> '{}')::numeric else 0 end > 0) k)
$a$, $a$                           - coalesce(nullif(current_setting('hr.purse_pending', true), '')::bigint, 0)
$a$];
    v_new := array[$a$                                  where case when jsonb_typeof(x.value) = 'number' then (x.value #>> '{}')::numeric else 0 end > 0
                                 union
                                 -- FLAME-SELL-REST (1250-flame-sell-rest.sql): and every kind this window's settle sold for this session
                                 select y.key from jsonb_each(case when public.hr_flag_on('inner_flame')
                                                                    and jsonb_typeof(nullif(current_setting('hr.flame_sold', true), '')::jsonb -> p_session::text) = 'object'
                                                                   then nullif(current_setting('hr.flame_sold', true), '')::jsonb -> p_session::text
                                                                   else '{}'::jsonb end) y
                                  where case when jsonb_typeof(y.value) = 'number' then (y.value #>> '{}')::numeric else 0 end > 0) k)
$a$, $a$                           - coalesce(nullif(current_setting('hr.purse_pending', true), '')::bigint, 0)
                           -- FLAME-SELL-REST (1250-flame-sell-rest.sql; S-112 C-1): and less what this settle's Sell the rest paid the account
                           -- (hr.flame_sold_gold, set by hr_flame_settle before any member lands): the engine never sees the sale
                           - coalesce((nullif(current_setting('hr.flame_sold_gold', true), '')::jsonb ->> p_user::text)::bigint, 0)
$a$];
    for i in 1 .. 2 loop
      v_n := (length(v_def) - length(replace(v_def, v_old[i], ''))) / length(v_old[i]);
      if v_n <> 1 then raise exception 'hr_hunt_settle_session: FLAME-SELL-REST anchor % matched % times (need 1): the body moved; re-derive', i, v_n; end if;
      v_def := replace(v_def, v_old[i], v_new[i]);
    end loop;
    execute v_def;
  end if;
end $mig$;

-- ── §5 THE SECTION `flame`, RESTATED WHOLE (1074's + each hunt's sold_gold) ──
create or replace function public.hr_flame_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare f public.company_flame%rowtype; v_l int; v_h bigint;
begin
  -- THE SECTION `flame` (1063-flame-temper.sql; 21 section 1.5): the account's flame as the server holds it. null while dark.
  -- INNER-FLAME (1074-inner-flame-luck.sql): `hunts`, the account's eight newest hunt sessions with the luck each rolls at and the Remains
  -- its walk burned (src/session/flame-sections.js, the return card's "Flame: burned 41 Remains · Rare chance +26%").
  -- FLAME-SELL-REST (1250-flame-sell-rest.sql): and the gold its settles' "Sell the rest" paid (`sold_gold`).
  if not public.hr_flag_on('inner_flame') then return null; end if;
  select * into f from public.company_flame where user_id = p_user;
  v_l := coalesce(f.flame_level, 1); v_h := coalesce(f.height_mpts, 0);
  return jsonb_build_object('level', v_l, 'points', coalesce(f.flame_points, 0), 'height', v_h, 'room', public.hr_flame_room_mpts(v_l),
                            'luck_pm', public.hr_flame_luck_pm(v_h), 'burn_ppm', public.hr_flame_decay_ppm(v_l),
                            'stoke', coalesce(f.stoke, public.hr_flame_stoke_clamp('{"keep": "full"}'::jsonb)),
                            'fuel', (select jsonb_object_agg(item_id, band) from public.hr_flame_fuel),
                            'hunts', coalesce((select jsonb_agg(jsonb_build_object('session', x.session_id, 'slot', x.slot, 'luck_pm', x.luck_pm, 'units', x.units,
                                                                                   'sold_gold', x.sold_gold)
                                                                order by x.created_at desc, x.session_id)
                                                 from (select * from public.hunt_flame h where h.user_id = p_user order by h.created_at desc, h.session_id limit 8) x), '[]'::jsonb));
end $fn$;

-- ── §6 THE HOURLY JOURNAL'S MODEL, RESTATED WHOLE (1047's + hunt loot_sell) ──
create or replace function public.hr_ledger_fold_model(p_kind text, p_intent text)
returns jsonb language plpgsql immutable set search_path = public, pg_catalog as $$
begin
  if p_intent = 'accrue' and p_kind in ('gather', 'craft', 'combat') then
    -- supabase/functions/hr-accrue/accrue-hunt.js, accrue-gather.js, accrue-artisan.js, tick-gather.js, index.ts (crew); hr_apply (delta);
    -- `flame` the Remains a hunt row's window burned on the company fire (1074-inner-flame-luck.sql hr_flame_net), summed by item.
    return '{
      "ms": "sum", "ticks": "sum", "kills": "sum", "qty": "sum", "made": "sum", "burnt": "sum", "boost_ms": "sum",
      "km": {"*": "sum"},
      "from": "min", "to": "max", "w": "pair", "n": "first", "left": "last",
      "mon": "label", "node": "label", "recipe": "label", "skill": "label", "src": "label", "capped": "label", "prize": "label",
      "stopped": "label", "out_of": "label", "room_for": "label", "skipped_items": "label",
      "crew": {"ms": "sum", "qty": "sum", "workers": "label", "items": {"*": "sum"}},
      "flame": {"burned": {"*": "sum"}},
      "delta": {"g": "sum", "m": "sum", "lx": "sum", "i_n": "sum", "i_sum": "sum",
                "i": {"*": "sum"}, "x": {"*": "sum"}, "st": {"*": "sum"}, "k": "names",
                "bt": {"c": "sum", "g": "sum", "mg": "label", "cr": "last"}}
    }'::jsonb;
  elsif p_kind = 'hunt' and p_intent = 'supply_own' then
    -- hr_hunt_settle_session: one row a save, every unit used.
    return '{"side": "label", "source": "label", "reason": "label", "items": {"*": "sum"}}'::jsonb;
  elsif p_kind = 'hunt' and p_intent = 'supply_buy' then
    -- hr_hunt_apply_instance: one row a save, the store's bill. `price` is the catalogue's at the hour's last buy.
    return '{"side": "label", "source": "label", "reason": "label", "gold": "sum",
             "items": {"*": {"qty": "sum", "price": "last"}}}'::jsonb;
  elsif p_kind = 'hunt' and p_intent = 'vendor_cover' then
    -- hr_hunt_apply_member: one row a save that sold loot to pay the store. `unit` is the catalogue's at the hour's last sale.
    return '{"reason": "label", "gold": "sum", "items": {"*": {"qty": "sum", "unit": "last"}}}'::jsonb;
  elsif p_kind = 'hunt' and p_intent = 'loot_sell' then
    -- FLAME-SELL-REST (1250-flame-sell-rest.sql): hr_flame_settle, one row a save that sold the Remains the company fire did not take.
    return '{"reason": "label", "gold": "sum", "items": {"*": {"qty": "sum", "unit": "last"}}}'::jsonb;
  end if;
  return null;
end $$;

-- ── GRANTS: every function here is the server's own (create or replace keeps the ACL; restated for the reader) ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_flame_settle(uuid,text,jsonb)', 'public.hr_flame_net(jsonb)', 'public.hr_flame_view(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) CONTROL: a member claiming 5 Bone Chips on an Off fire without sell_rest sells nothing and lands all 5;
-- (b) Off with sell_rest: all 5 sold at the bid, one loot_sell row, the purse up by 5 x bid, hunt_flame.sold, the section, the member lands none,
--     and hr.flame_sold_gold names the account's gold for the gold_out proof (S-112 C-1; the proof itself: tests/flame-settle-db.mjs FS-8);
-- (c) Keep full on an empty fire with sell_rest: what burned plus what sold is 5, and the member lands none;
-- (d) a locked item is never sold; (e) the cover's spare is never sold (the cover sells it): a cover of 4 of 5 leaves 1 to sell, inside the
--     first claim of 2 (S-112 C-3: a sale of the whole claim instead of its spare is seen);
-- (g) SERVER PRICE ONLY: a member carrying forged prices (beside its claims, in `hunt`, in its delta) is paid the catalogue bid alone,
--     and a claim carrying a fifth (price) element is refused bad_flame before anything sells;
-- (h) QUANTITY HELD TO OWNERSHIP, THE PER-CALL CLAMP: claims past the member's own delta are refused flame_over before anything sells;
--     a delta past the kill bound (kills 0: the per-kill fuel cap is 0) walks nothing and sells nothing, the member lands all of it
--     for hr_hunt_apply_member's bound to judge;
-- (j) ONLY THE READ'S REMAINS SELL (S-112 C-2): a claim of Bones (in the fuel, a trade's material the read never hands) is kept, the
--     Bone Chips beside it sell;
-- (i) A LEDGER ROW PER SALE: every loot_sell row is hunt_sale gold on the probe's session, its gold the sum of qty x the catalogue bid
--     it names, its qty minus the units, its purse the wallet; the wallet moved by exactly the sum of those rows (no unjournalled gold);
-- (f) the sale row folds into its hour; the bag_full and gold_out splices are in; no probe row leaked; no client role reaches the functions.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000000001250';
  v jsonb; v_hunt text; v_s uuid; v_m jsonb; v_to timestamptz := now(); v_at bigint; v_burn jsonb; v_sold jsonb; v_unit bigint; v_p0 bigint; v_p1 bigint;
  v_pS bigint; v_mf jsonb; v_rows bigint; v_ok boolean;
  v_rule constant jsonb := '{"keep": "off", "own_first": true, "buy_per_day": 0, "cap_hours_pm": 0, "sell_rest": false}'::jsonb;
begin
  -- S-112 C-2: the probe sells Bone Chips, a Remains the read hands (fuel no trade makes things from); its ground also drops Bones, a
  -- trade's material the read never hands, so (j) can claim them and see them kept
  select g.hunt_id into v_hunt from (select distinct sp.hunt_id from public.hr_hunt_ground_spawns sp) g
   where public.hr_flame_fuel_cap(g.hunt_id, 'bone_chips', 1) > 0 and public.hr_flame_fuel_cap(g.hunt_id, 'bones', 1) > 0 order by 1 limit 1;
  if v_hunt is null then raise exception 'flame-sell-rest §7-harness: no ground drops both Bone Chips and Bones'; end if;
  if not exists (select 1 from public.hr_flame_fuel where item_id = 'bone_chips') or exists (select 1 from public.hr_trade_recipes r where r.inputs ? 'bone_chips')
     or not exists (select 1 from public.hr_flame_fuel where item_id = 'bones') or not exists (select 1 from public.hr_trade_recipes r where r.inputs ? 'bones') then
    raise exception 'flame-sell-rest §7-harness: Bone Chips must be fuel the read hands and Bones fuel a trade makes things from'; end if;
  v_unit := (select vv.unit from public.hr_hunt_vendor_value vv where vv.item_id = 'bone_chips');
  if coalesce(v_unit, 0) <= 0 then raise exception 'flame-sell-rest §7-harness: Bone Chips carry no vendor bid'; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'flame-sell-rest §7 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'flame-sell-rest §7-harness: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'inner_flame';
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (c_u, 0, v_hunt, v_to - interval '10 minutes', v_to - interval '10 minutes', v_to - interval '5 minutes', v_to) returning id into v_s;
    v_at := floor(extract(epoch from v_to - interval '2 minutes') * 1000)::bigint;
    v_m := jsonb_build_object('user', c_u, 'slot', 0, 'session', v_s,
             'flame', jsonb_build_array(jsonb_build_array(v_at, 1, 'bone_chips', 2), jsonb_build_array(v_at + 1000, 2, 'bone_chips', 3)),
             'delta', jsonb_build_object('items', jsonb_build_object('bone_chips', 5), 'journal', jsonb_build_object('meta', jsonb_build_object('kills', 100))),
             'hunt', jsonb_build_object('to', v_to));
    insert into public.company_flame (user_id, stoke) values (c_u, v_rule) on conflict (user_id) do update set stoke = excluded.stoke;
    v_pS := coalesce((select w.gold from public.account_wallet w where w.user_id = c_u), 0);   -- (i): the wallet before any probe sale
    -- (a) CONTROL
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(v_m));
    v_sold := nullif(current_setting('hr.flame_sold', true), '')::jsonb;
    if v_sold is distinct from '{}'::jsonb or exists (select 1 from public.player_ledger where user_id = c_u and intent = 'loot_sell') then
      raise exception 'flame-sell-rest §7(a): no sell_rest sold %', v_sold; end if;
    if nullif(current_setting('hr.flame_sold_gold', true), '')::jsonb is distinct from '{}'::jsonb then
      raise exception 'flame-sell-rest §7(a): no sale published gold %', current_setting('hr.flame_sold_gold', true); end if;
    if (public.hr_flame_net(v_m)->'items'->>'bone_chips')::int is distinct from 5 then
      raise exception 'flame-sell-rest §7(a): the member lands % (want 5 Bone Chips)', public.hr_flame_net(v_m)->'items'; end if;
    -- (b) Off + sell_rest
    update public.company_flame set stoke = v_rule || '{"sell_rest": true}'::jsonb, height_mpts = 0, flame_points = 0, carry_ms = 0 where user_id = c_u;
    v_p0 := coalesce((select w.gold from public.account_wallet w where w.user_id = c_u), 0);
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(v_m));
    v_sold := nullif(current_setting('hr.flame_sold', true), '')::jsonb -> (v_s::text);
    v_p1 := coalesce((select w.gold from public.account_wallet w where w.user_id = c_u), 0);
    if (v_sold->>'bone_chips')::int is distinct from 5 then raise exception 'flame-sell-rest §7(b): Off + sell_rest sold %', v_sold; end if;
    if (nullif(current_setting('hr.flame_sold_gold', true), '')::jsonb ->> c_u::text)::bigint is distinct from 5 * v_unit then
      raise exception 'flame-sell-rest §7(b): the gold_out proof is handed % (want the account''s % gold)', current_setting('hr.flame_sold_gold', true), 5 * v_unit; end if;
    if v_p1 - v_p0 <> 5 * v_unit then raise exception 'flame-sell-rest §7(b): the purse moved % (want %)', v_p1 - v_p0, 5 * v_unit; end if;
    if (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'loot_sell' and l.kind = 'hunt' and l.session_id = v_s and l.slot = 0
          and l.gold = 5 * v_unit and l.qty = -5 and l.meta->>'reason' = 'flame_sell' and l.purse = v_p1
          and (l.meta->'items'->'bone_chips'->>'unit')::bigint = v_unit and (l.meta->'items'->'bone_chips'->>'qty')::bigint = 5) <> 1 then
      raise exception 'flame-sell-rest §7(b): want one loot_sell row of % gold at the bid %, purse %', 5 * v_unit, v_unit, v_p1; end if;
    if (select (h.sold->>'bone_chips')::int from public.hunt_flame h where h.session_id = v_s) is distinct from 5
       or (select h.sold_gold from public.hunt_flame h where h.session_id = v_s) is distinct from 5 * v_unit then
      raise exception 'flame-sell-rest §7(b): hunt_flame keeps %', (select to_jsonb(h) from public.hunt_flame h where h.session_id = v_s); end if;
    if public.hr_flame_net(v_m)->'items' ? 'bone_chips' then raise exception 'flame-sell-rest §7(b): the member still lands %', public.hr_flame_net(v_m)->'items'; end if;
    if (public.hr_flame_view(c_u, 0)->'hunts'->0->>'sold_gold')::bigint is distinct from 5 * v_unit then
      raise exception 'flame-sell-rest §7(b): the section says %', public.hr_flame_view(c_u, 0)->'hunts'; end if;
    -- (c) Keep full on an empty fire + sell_rest
    update public.company_flame set stoke = v_rule || '{"keep": "full", "sell_rest": true}'::jsonb, height_mpts = 0, flame_points = 0, carry_ms = 0 where user_id = c_u;
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(v_m));
    v_burn := nullif(current_setting('hr.flame_burned', true), '')::jsonb -> (v_s::text);
    v_sold := nullif(current_setting('hr.flame_sold', true), '')::jsonb -> (v_s::text);
    if coalesce((v_burn->>'bone_chips')::int, 0) + coalesce((v_sold->>'bone_chips')::int, 0) <> 5 or coalesce((v_burn->>'bone_chips')::int, 0) < 1 then
      raise exception 'flame-sell-rest §7(c): burned % and sold % of 5', v_burn, v_sold; end if;
    if public.hr_flame_net(v_m)->'items' ? 'bone_chips' then raise exception 'flame-sell-rest §7(c): the member still lands %', public.hr_flame_net(v_m)->'items'; end if;
    -- (d) a locked item
    update public.company_flame set stoke = v_rule || '{"sell_rest": true}'::jsonb, height_mpts = 0, flame_points = 0, carry_ms = 0 where user_id = c_u;
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (c_u, 0, 'bone_chips', true)
      on conflict (user_id, slot, item_id) do update set locked = true;
    if not public.hr_item_locked(c_u, 0, 'bone_chips') then raise exception 'flame-sell-rest §7(d)-harness: the lock did not take'; end if;
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(v_m));
    if nullif(current_setting('hr.flame_sold', true), '')::jsonb is distinct from '{}'::jsonb then
      raise exception 'flame-sell-rest §7(d): a locked item sold %', current_setting('hr.flame_sold', true); end if;
    delete from public.player_item_rules where user_id = c_u;
    -- (e) the cover's spare: a cover of 4 leaves 1 to sell, inside the first claim of 2
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(jsonb_set(v_m, '{hunt,cover}', '{"bone_chips": 4}'::jsonb)));
    v_sold := nullif(current_setting('hr.flame_sold', true), '')::jsonb -> (v_s::text);
    if (v_sold->>'bone_chips')::int is distinct from 1 then raise exception 'flame-sell-rest §7(e): a cover of 4 of 5 sold %', v_sold; end if;
    if (public.hr_flame_net(jsonb_set(v_m, '{hunt,cover}', '{"bone_chips": 4}'::jsonb))->'items'->>'bone_chips')::int is distinct from 4 then
      raise exception 'flame-sell-rest §7(e): the member lands %, the cover sells 4', public.hr_flame_net(jsonb_set(v_m, '{hunt,cover}', '{"bone_chips": 4}'::jsonb))->'items'; end if;
    -- (g) SERVER PRICE ONLY: forged prices beside the claims, in `hunt` and in the delta are never read; the catalogue bid pays
    update public.company_flame set stoke = v_rule || '{"sell_rest": true}'::jsonb, height_mpts = 0, flame_points = 0, carry_ms = 0 where user_id = c_u;
    v_mf := v_m || '{"unit": 1000000, "price": 1000000, "gold": 1000000}'::jsonb;
    v_mf := jsonb_set(jsonb_set(v_mf, '{hunt,sell}', '{"bone_chips": 1000000}'::jsonb), '{hunt,unit}', '1000000'::jsonb);
    v_mf := jsonb_set(jsonb_set(v_mf, '{delta,gold}', '1000000'::jsonb), '{delta,journal,meta,unit}', '1000000'::jsonb);
    v_p0 := coalesce((select w.gold from public.account_wallet w where w.user_id = c_u), 0);
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(v_mf));
    v_p1 := coalesce((select w.gold from public.account_wallet w where w.user_id = c_u), 0);
    if v_p1 - v_p0 <> 5 * v_unit then
      raise exception 'flame-sell-rest §7(g): forged prices moved the purse % (want 5 x the bid %)', v_p1 - v_p0, v_unit; end if;
    if (select (l.meta->'items'->'bone_chips'->>'unit')::bigint from public.player_ledger l where l.user_id = c_u and l.intent = 'loot_sell'
         order by l.id desc limit 1) is distinct from v_unit then
      raise exception 'flame-sell-rest §7(g): the sale row names a unit other than the catalogue bid %', v_unit; end if;
    v_ok := null;
    begin
      perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(jsonb_set(v_m, '{flame,0}', jsonb_build_array(v_at, 1, 'bone_chips', 2, 1000000))));
      v_ok := false;
    exception when sqlstate 'HR000' then v_ok := (sqlerrm = 'bad_flame');
    end;
    if v_ok is not true then raise exception 'flame-sell-rest §7(g): a claim carrying a price was not refused bad_flame'; end if;
    if coalesce((select w.gold from public.account_wallet w where w.user_id = c_u), 0) <> v_p1 then
      raise exception 'flame-sell-rest §7(g): a refused claim moved the purse'; end if;
    -- (h) QUANTITY HELD TO OWNERSHIP AND THE PER-CALL CLAMP
    v_rows := (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'loot_sell');
    v_ok := null;
    begin
      perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(jsonb_set(v_m, '{flame,1,3}', '4'::jsonb)));
      v_ok := false;
    exception when sqlstate 'HR000' then v_ok := (sqlerrm = 'flame_over');
    end;
    if v_ok is not true then raise exception 'flame-sell-rest §7(h): claims of 6 on a delta of 5 were not refused flame_over'; end if;
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(jsonb_set(v_m, '{delta,journal,meta,kills}', '0'::jsonb)));
    v_sold := nullif(current_setting('hr.flame_sold', true), '')::jsonb;
    if v_sold is distinct from '{}'::jsonb then
      raise exception 'flame-sell-rest §7(h): a delta past the kill bound sold %', v_sold; end if;
    if (public.hr_flame_net(jsonb_set(v_m, '{delta,journal,meta,kills}', '0'::jsonb))->'items'->>'bone_chips')::int is distinct from 5 then
      raise exception 'flame-sell-rest §7(h): a delta past the kill bound lands % (want all 5 for the member bound)',
        public.hr_flame_net(jsonb_set(v_m, '{delta,journal,meta,kills}', '0'::jsonb))->'items'; end if;
    if (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'loot_sell') <> v_rows
       or coalesce((select w.gold from public.account_wallet w where w.user_id = c_u), 0) <> v_p1 then
      raise exception 'flame-sell-rest §7(h): a refused or unwalked settle journalled or paid a sale'; end if;
    -- (j) ONLY THE READ'S REMAINS SELL: Bones claimed beside the Bone Chips (in the delta, inside the kill bound) are kept
    update public.company_flame set stoke = v_rule || '{"sell_rest": true}'::jsonb, height_mpts = 0, flame_points = 0, carry_ms = 0 where user_id = c_u;
    v_mf := jsonb_set(jsonb_set(v_m, '{flame}', (v_m->'flame') || jsonb_build_array(jsonb_build_array(v_at + 2000, 3, 'bones', 3))),
                      '{delta,items,bones}', '3'::jsonb);
    perform public.hr_flame_settle(gen_random_uuid(), v_hunt, jsonb_build_array(v_mf));
    v_sold := nullif(current_setting('hr.flame_sold', true), '')::jsonb -> (v_s::text);
    if v_sold ? 'bones' or (v_sold->>'bone_chips')::int is distinct from 5 then
      raise exception 'flame-sell-rest §7(j): a claim of Bones beside 5 Bone Chips sold %', v_sold; end if;
    if (public.hr_flame_net(v_mf)->'items'->>'bones')::int is distinct from 3 or public.hr_flame_net(v_mf)->'items' ? 'bone_chips' then
      raise exception 'flame-sell-rest §7(j): the member lands % (want the 3 Bones, no Bone Chips)', public.hr_flame_net(v_mf)->'items'; end if;
    if (select l.meta->'items' ? 'bones' from public.player_ledger l where l.user_id = c_u and l.intent = 'loot_sell' order by l.id desc limit 1) then
      raise exception 'flame-sell-rest §7(j): the sale row names Bones'; end if;
    -- (i) A LEDGER ROW PER SALE, AND NO GOLD WITHOUT ONE
    if exists (select 1 from public.player_ledger l where l.user_id = c_u and l.intent = 'loot_sell'
                and (l.kind <> 'hunt' or l.gold_kind is distinct from 'hunt_sale' or l.session_id is distinct from v_s or l.slot <> 0 or l.gold <= 0
                     or l.gold is distinct from (select sum((e.value->>'qty')::bigint * (e.value->>'unit')::bigint) from jsonb_each(l.meta->'items') e)
                     or -l.qty is distinct from (select sum((e.value->>'qty')::bigint) from jsonb_each(l.meta->'items') e)
                     or exists (select 1 from jsonb_each(l.meta->'items') e
                                 where (e.value->>'unit')::bigint is distinct from (select vv.unit from public.hr_hunt_vendor_value vv where vv.item_id = e.key)))) then
      raise exception 'flame-sell-rest §7(i): a sale row is not its own catalogue-priced sum'; end if;
    if coalesce((select w.gold from public.account_wallet w where w.user_id = c_u), 0) - v_pS
       <> (select coalesce(sum(l.gold), 0) from public.player_ledger l where l.user_id = c_u and l.intent = 'loot_sell') then
      raise exception 'flame-sell-rest §7(i): the wallet moved % but the sale rows journal %',
        coalesce((select w.gold from public.account_wallet w where w.user_id = c_u), 0) - v_pS,
        (select coalesce(sum(l.gold), 0) from public.player_ledger l where l.user_id = c_u and l.intent = 'loot_sell'); end if;
    -- (f) the sale rows fold into their hour
    if exists (select 1 from public.player_ledger l where l.user_id = c_u and l.intent = 'loot_sell'
                and coalesce((public.hr_ledger_meta_plan(public.hr_ledger_fold_model(l.kind, l.intent), l.meta)->>'ok')::boolean, false) is not true) then
      raise exception 'flame-sell-rest §7(f): a sale row does not fold into its hour'; end if;
    raise exception using errcode = 'HR125', message = 'flame-sell-rest §7 complete - rolling back';
  exception when sqlstate 'HR125' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('hr.flame_burned', '', true);
  perform set_config('hr.flame_sold', '', true);
  perform set_config('hr.flame_sold_gold', '', true);
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.company_flame where user_id = c_u)
     or exists (select 1 from public.hunt_flame where user_id = c_u) or exists (select 1 from public.player_ledger where user_id = c_u) then
    raise exception 'flame-sell-rest §7(f): a probe row leaked'; end if;
  if position('FLAME-SELL-REST' in (select prosrc from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure)) = 0 then
    raise exception 'flame-sell-rest §7(f): the bag_full splice is missing'; end if;
  if position('current_setting(''hr.flame_sold_gold'', true)' in (select prosrc from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure)) = 0 then
    raise exception 'flame-sell-rest §7(f): the gold_out proof does not read the sale (S-112 C-1)'; end if;
  if has_function_privilege('anon', 'public.hr_flame_settle(uuid,text,jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_flame_settle(uuid,text,jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_flame_net(jsonb)', 'execute') then
    raise exception 'flame-sell-rest §7(f): a client role reaches the settle'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'flame-sell-rest: sell_rest sells what the fire left, never a locked item or the cover''s spare; off sells nothing; all green';
end $chk$;
