-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1699-market-cut-floor.sql — THE MARKET'S CUT NEVER PASSES ITS RATE
--
-- STATUS: supabase/migration-notes/1699-market-cut-floor.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1550-market-trait-filter.sql (it edits the Market bodies as that file leaves them).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-240.
--
-- WHY. The cut was rounded UP on every sale: 4% of a 12 gp sale took 1 gp, which is 8%, beside a screen that says 4%.
-- WHAT. cut = floor(gross x house_tax_bp / 10000) in every place that charges it (a purchase of goods or of a Rare, a Wanted filled either way) and
--   in the estimates that size a fill. Under 25 gp a sale pays no cut; a whole multiple of 25 gp pays what it did; every other sale pays 1 gp less.
--   What a buyer pays, the listing fee (1%, rounded up, at least 1 gp), the day's caps and the rates do not change.
-- SPLITTING. One sale split into n saves less than n gp, and each part is its own write in the market bucket (60 a minute an account), so the most a pair
--   of accounts can keep is under 60 gp a minute, on parts worth under 25 gp each. Splitting into more LISTINGS costs at least 1 gp a listing: never a gain.
-- WHAT IT REVERSES. Security condition 12 (the Designer, 2026-08-15) rounded the cut up because a sale split into 1 gp pieces then paid no tax at all
--   (sixty 1 gp purchases paid 0). That is true again, and is bounded: the line above is its whole worth. Rounding up charged every honest small sale instead.
-- CAPS. The estimates still hold: a sale of gross g nets g - floor(g x r) = ceil(g x (1 - r)), and the seller's room is a whole number, so g x (1 - r)
--   within it means the net is too.
-- EDGE: none. CLIENT: src/shell/market-model.js rounds the same way; apply this file first (else a screen promises 1 gp more than is paid).
-- REVERSIBLE: the eight lines back to ceil.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)', '543e98c805a4243078c7f9bc4991d42f', 'f89ec7b0c296b9fccb4f3801045e057e'),
    ('public.hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)', '78f71b2b16db1606dd4ccfd4f124228e', 'c43c480b91091b10a3b98139b7bf7a8d'),
    ('public.hr_market_piece_fill(uuid,integer,uuid,integer,uuid,bigint,uuid,uuid,text)', '00b2b672104f1cbdc3092cf6f544ac8e', '861bff7087843371f9c20eaef7d036f0'),
    ('public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', '9b9f1fd61238036050102effc1e041a6', 'd1844376c4797a326aff78611cb4e1d9'),
    ('public.hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)', '747d31585b1f8e72a77fc99d3d259bae', 'ab2469cfdb258c7189fdaf518f327393'),
    ('public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)', '8ea296eaa01d5453cb8cddb2ce0ad7ec', '53155a9607afea63b4e3b49378882b08'),
    ('public.hr_market_wanted_settle(uuid,integer,jsonb,uuid,text)', '2be7012cb4bb18610bbdbfb86d6866e4', '4899210c5fe4a0cf9af5ac27b90668aa'),
    ('public.hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)', 'a2964639501faa5bd4d8a9301e5ac469', '88f68b941e6b768e339ef807bb0bc803')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'MARKET-CUT-FLOOR: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
       $o$ceil(v_gross_n * v_cfg.house_tax_bp::numeric / 10000)::bigint$o$,
       $n$floor(v_gross_n * v_cfg.house_tax_bp::numeric / 10000)::bigint$n$),
      ('public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
       $o$the cut rounds UP (the sink).$o$,
       $n$the cut rounds DOWN: never over its rate (1699).$n$),
      ('public.hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)',
       $o$ceil(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint$o$,
       $n$floor(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint$n$),
      ('public.hr_market_piece_fill(uuid,integer,uuid,integer,uuid,bigint,uuid,uuid,text)',
       $o$ceil(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint$o$,
       $n$floor(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint$n$),
      ('public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)',
       $o$ceil(v_w.max_each::numeric * v_cfg.house_tax_bp / 10000)$o$,
       $n$floor(v_w.max_each::numeric * v_cfg.house_tax_bp / 10000)$n$),
      ('public.hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)',
       $o$ceil(v_l.ask::numeric * v_cfg.house_tax_bp / 10000)$o$,
       $n$floor(v_l.ask::numeric * v_cfg.house_tax_bp / 10000)$n$),
      ('public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)',
       $o$ceil(v_q::numeric * v_l.ask_each * v_cfg.house_tax_bp / 10000)$o$,
       $n$floor(v_q::numeric * v_l.ask_each * v_cfg.house_tax_bp / 10000)$n$),
      ('public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)',
       $o$ceil(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint$o$,
       $n$floor(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint$n$),
      ('public.hr_market_wanted_settle(uuid,integer,jsonb,uuid,text)',
       $o$ceil(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint$o$,
       $n$floor(v_gross::numeric * v_cfg.house_tax_bp::numeric / 10000)::bigint$n$),
      ('public.hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)',
       $o$ceil(v_q::numeric * v_w.max_each * v_cfg.house_tax_bp / 10000)$o$,
       $n$floor(v_q::numeric * v_w.max_each * v_cfg.house_tax_bp / 10000)$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'MARKET-CUT-FLOOR: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'MARKET-CUT-FLOOR: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- (a) no Market body rounds the cut up any more; (b) a real 12-gold sale pays no cut and a 26-gold sale pays 1, the seller gets the rest and the buyer pays the
-- price; (c) the verbs are still a player's and the parts still nobody's.
do $chk$
declare
  v_s constant uuid := '000000c0-0000-4000-a000-000000169901'; v_b constant uuid := '000000c0-0000-4000-a000-000000169902';
  v jsonb; v_u uuid; v_n int; v_item text; v_ask bigint; v_l uuid; v_gross bigint; v_sale public.market_sales%rowtype; v_was_s bigint; v_was_b bigint; v_bp int;
begin
  select count(*) into v_n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~ 'ceil\([^;]*house_tax_bp';
  if v_n > 0 then raise exception 'cut-floor §2(a): % bodies still round the cut up', v_n; end if;
  begin
    update public.hr_market_config set enabled = true;
    select house_tax_bp into v_bp from public.hr_market_config;
    foreach v_u in array array[v_s, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'cut-floor probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'cut-floor: hr_create_character refused: %', v - 'envelope'; end if;
      update public.player_state set level_xp = public.hr_char_xp_for_level(60) where user_id = v_u and slot = 0;
      perform public.hr_purse_move(v_u, 100000, 0);
    end loop;
    select m.item_id into v_item from public.hr_market_items m where m.listable and m.floor_each <= 12 and m.ceiling_each >= 26 order by m.item_id limit 1;
    if v_item is null then raise exception 'cut-floor: no good may be listed at 12 gold'; end if;
    foreach v_ask in array array[12, 26]::bigint[] loop
      insert into public.market_listings (user_id, slot, item_id, qty, qty_listed, ask_each, fee, source, expires_at)
        values (v_s, 0, v_item, 1, 1, v_ask, 1, 'storage', now() + interval '1 day') returning id into v_l;
      v_was_s := public.hr_purse_of(v_s); v_was_b := public.hr_purse_of(v_b);
      perform set_config('request.jwt.claim.sub', v_b::text, true);
      v := public.hr_market_buy(null, 0, null, gen_random_uuid(), v_l, 1, v_ask, 'storage');
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'cut-floor §2(b): the buy at % refused: %', v_ask, v - 'state'; end if;
      select * into v_sale from public.market_sales where listing_id = v_l;
      if v_sale.tax <> v_ask * v_bp / 10000 or v_sale.gold_net <> v_ask - v_sale.tax
         or public.hr_purse_of(v_s) - v_was_s <> v_sale.gold_net or v_was_b - public.hr_purse_of(v_b) <> v_ask then
        raise exception 'cut-floor §2(b): a sale at % gold cut % and paid %', v_ask, v_sale.tax, v_sale.gold_net; end if;
    end loop;
    raise exception 'CUT-FLOOR-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'CUT-FLOOR-PROBE-ROLLBACK' then raise; end if;
  end;
  if has_function_privilege('anon', 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_market_wanted_settle(uuid,integer,jsonb,uuid,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_market_piece_fill(uuid,integer,uuid,integer,uuid,bigint,uuid,uuid,text)', 'execute') then
    raise exception 'cut-floor §2(c): a grant moved'; end if;
end $chk$;
