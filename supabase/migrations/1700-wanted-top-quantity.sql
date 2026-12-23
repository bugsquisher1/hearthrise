-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1700-wanted-top-quantity.sql — HOW MANY ARE WANTED AT THE HIGHEST PRICE
--
-- STATUS: supabase/migration-notes/1700-wanted-top-quantity.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1699-market-cut-floor.sql. Independent of it.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-240.
--
-- WHY. An item page and the Wanted read answered the highest price and ONE quantity over every price, so six wanted read as six at 29 gp when one was.
-- WHAT. Both answers gain best_qty: the units wanted at best_each itself, over every order at that price (item page: 0 when nobody wants it).
--   Still anonymous and still never the caller's own orders; qty, orders and best_each are what they were.
-- EDGE: none (the verb passes the answer on). CLIENT: src/shell/market-wanted.js bidsOf reads it as bestQty; without it, null.
-- REVERSIBLE: the lines of §1 back.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_market_item(uuid,integer,text)', '94e34de4a0b7b216253901b9136a59a3', '7d3a71922c3c976572d5d2913f537ea2'),
    ('public.hr_market_wants(uuid,integer,text[])', '35c56fdad3b461cb7741d019e2184a53', '29477b926f7456fd73538951964cbc67')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'WANTED-TOP: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_market_item(uuid,integer,text)',
       $o$'best_each', max(w.max_each))
    into v_bids$o$,
       $n$'best_each', max(w.max_each),
         'best_qty', coalesce(sum(w.qty_left) filter (where w.top), 0))   -- WANTED-TOP (1700): how many are wanted at best_each itself
    into v_bids$n$),
      ('public.hr_market_item(uuid,integer,text)',
       $o$    from public.market_wanted w
   where w.kind = 'item' and w.item_id = p_item_id and w.expires_at > now() and w.user_id <> v_uid;$o$,
       $n$    from (select x.*, x.max_each = max(x.max_each) over () as top from public.market_wanted x
           where x.kind = 'item' and x.item_id = p_item_id and x.expires_at > now() and x.user_id <> v_uid) w;$n$),
      ('public.hr_market_wants(uuid,integer,text[])',
       $o$'best_each', x.best, 'qty', x.qty,$o$,
       $n$'best_each', x.best, 'best_qty', x.best_qty, 'qty', x.qty,$n$),
      ('public.hr_market_wants(uuid,integer,text[])',
       $o$    from (select w.item_id, max(w.max_each) as best, sum(w.qty_left) as qty, count(*) as n
            from public.market_wanted w
           where w.kind = 'item' and w.item_id = any (p_items) and w.expires_at > now() and w.user_id <> v_uid
           group by w.item_id) x;$o$,
       $n$    from (select w.item_id, max(w.max_each) as best, sum(w.qty_left) as qty, count(*) as n,
                 sum(w.qty_left) filter (where w.top) as best_qty   -- WANTED-TOP (1700): how many are wanted at best_each itself
            from (select y.*, y.max_each = max(y.max_each) over (partition by y.item_id) as top from public.market_wanted y
                   where y.kind = 'item' and y.item_id = any (p_items) and y.expires_at > now() and y.user_id <> v_uid) w
           group by w.item_id) x;$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'WANTED-TOP: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'WANTED-TOP: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- One order for 1 at 29, two for 5 at 15 and the caller's own at 40: both reads say 29, one at it, six in all; a second order at 29 is counted with the first;
-- nobody's Wanted reads 0.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000170001'; v_b constant uuid := '000000c0-0000-4000-a000-000000170002';
  v jsonb; w jsonb; v_u uuid; v_item text; v_other text; r record;
begin
  begin
    update public.hr_market_config set enabled = true;
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'wanted-top probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'wanted-top: hr_create_character refused: %', v - 'envelope'; end if;
      update public.player_state set level_xp = public.hr_char_xp_for_level(60) where user_id = v_u and slot = 0;
    end loop;
    select min(m.item_id), max(m.item_id) into v_item, v_other from public.hr_market_items m where m.listable
      and not exists (select 1 from public.market_wanted x where x.item_id = m.item_id);   -- two items nobody wants: no player's row is touched
    for r in select * from (values (v_b, 1, 29), (v_b, 3, 15), (v_b, 2, 15), (v_a, 9, 40)) q(u, n, each) loop
      insert into public.market_wanted (user_id, slot, kind, item_id, qty_wanted, qty_left, max_each, held, fee, expires_at)
        values (r.u, 0, 'item', v_item, r.n, r.n, r.each, r.n * r.each, 1, now() + interval '1 day');
    end loop;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_market_item(null, 0, v_item)->'bids'; w := public.hr_market_wants(null, 0, array[v_item, v_other])->'wants';
    if (v->>'best_each')::int is distinct from 29 or (v->>'best_qty')::int is distinct from 1 or (v->>'qty')::int is distinct from 6 or (v->>'orders')::int is distinct from 3
       or w->v_item is distinct from v or w ? v_other then raise exception 'wanted-top: read % and %', v, w; end if;
    insert into public.market_wanted (user_id, slot, kind, item_id, qty_wanted, qty_left, max_each, held, fee, expires_at)
      values (v_b, 0, 'item', v_item, 4, 4, 29, 116, 1, now() + interval '1 day');
    if (public.hr_market_item(null, 0, v_item)->'bids'->>'best_qty')::int is distinct from 5 then raise exception 'wanted-top: two orders at one price are not one quantity'; end if;
    if (public.hr_market_item(null, 0, v_other)->'bids'->>'best_qty')::int is distinct from 0 then raise exception 'wanted-top: nobody''s Wanted has a quantity'; end if;
    raise exception 'WANTED-TOP-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'WANTED-TOP-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
