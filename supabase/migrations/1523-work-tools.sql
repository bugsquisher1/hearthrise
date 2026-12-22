-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1523-work-tools.sql — A TOOL A CRAFTER MADE GOES INTO USE BEFORE ONE IS BOUGHT, DARK
--   (claude/project-thread-yumn4s, 2026-12-22; docs/design/redesign/09-crafting.md section 4.19).
--
-- STATUS: supabase/migration-notes/1523-work-tools.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1502-work-benches.sql (the switch, the wear and the start's one charge), 1520 (the ten items), 1521 (their recipes, `ships`
--   'tools') and 1522 (hr_trade_tools). It restates 1502's hr_work_town_of whole and splices marked lines into five more of its bodies, each
--   anchored on text that must be there exactly as often as counted, so an edit of 1502 stops this file instead of being dropped by it.
--   Applied as ONE transaction by the apply tool; never begin/commit here.
-- ON THE PRE-EA SECURITY LIST (S-150, docs/design/redesign/13-security-list.md): it moves an item out of Storage and lowers a gold debit.
--
-- THE SWITCH is 1502's, hr_flags 'work_benches', still off. Off: the ten recipes are refused ships_later and listed nowhere, and nothing here is
--   read. Lit:
--   (1) THE TOOLS HAVE JOBS. Woodcrafting shapes the haft, Smithing makes the nine tools. A finished tool lands in Storage like any job's goods.
--   (2) A START REPLACES A WORN TOOL FROM STORAGE FIRST, then from the Shop. Each made one taken costs no gold.
--   (3) A MADE TOOL LASTS LONGER (hr_trade_tools.life_ms, 15 work-hours to the Shop's 12). account_work_tools.life_ms is the life of the
--       tool in use; null is the Shop's, which the first tool of every trade is.
--   Only Storage is read, never a bag: a tool is the whole company's, and Storage is the one place all its heroes share. A Shop tool is still
--   never an item, so none can be bought to sell.
--
-- THE CONTRACT
-- §2 hr_work_tools_due(worn, life, shop_life, made_life, stock) -> (made, bought, worn_ms, life_ms)   internal, pure, in one step however large the
--    wear. The tools a trade is owed, and the tool in use after them.
-- §2 hr_work_town_of(user): each trade gains { made, stock, life_ms }; `tools` stays every tool due, `made` how many of them Storage gives,
--    tool_gold the price of the rest.
-- §3 A quote's `work` gains `made`. The client still sends the gold only, so a start is quote_changed when the gold moved since its screen was
--    drawn. A made tool costs none, so its accepted start answers `work` { tools, made, tool_gold, gold }: what it did replace.
-- §4 A Wanted order for one of the ten items is refused not_tradeable while the switch is off (a trigger on market_wanted): no one can fill it yet.
--
-- CONCURRENCY. The stock is read again, and taken, under the account depot key the start already holds. A bag move or a sale that beat it to the
--   stack fails the take, which rolls the whole charge back and answers quote_changed. Two heroes starting at once use one made tool once.
-- EXPLOIT SURFACE. Items out only: a taken tool is destroyed, journalled work_tool_made in the start's own transaction, and buys 15 hours of
--   wear. The client names nothing new. Lowering the debit costs a real item, and 15 hours of it, never less than one.
-- ROLLBACK: turn the switch off. To remove it, restore the six bodies from the replay to 1502 and drop
--   hr_work_tools_due, the column, and §4's trigger and function.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_work_town_of(uuid)') is null or to_regclass('public.account_work_tools') is null then
    raise exception 'PRECONDITION: apply 1502-work-benches.sql first'; end if;
  if to_regclass('public.market_wanted') is null or to_regprocedure('public.hr_reject(text,jsonb)') is null then raise exception 'PRECONDITION: apply 1457-market-wanted.sql first'; end if;
  if to_regclass('public.hr_trade_tools') is null then raise exception 'PRECONDITION: apply 1522-work-tools-catalogue.generated.sql first'; end if;
  if not exists (select 1 from public.hr_trade_kinds k where k.ships = 'tools') then
    raise exception 'PRECONDITION: apply 1521-work-tools-trade-formulas-catalogue.generated.sql first'; end if;
  if not exists (select 1 from pg_proc p where p.oid = 'public.hr_work_town_of(uuid)'::regprocedure
                  and (strpos(p.prosrc, 'WORK-TOOLS (1523') > 0 or md5(replace(p.prosrc, chr(13), '')) = '03e2d519c49c9ad64b8d0275a542bcad')) then
    raise exception 'PIN: hr_work_town_of moved since 1523 was cut from it; re-derive §2'; end if;
end $mig$;

-- ── §1 THE TOOL IN USE ───────────────────────────────────────────────────────
alter table public.account_work_tools add column if not exists life_ms bigint check (life_ms > 0);
comment on column public.account_work_tools.life_ms is '1523-work-tools.sql: how long the tool in use lasts, in work-ms. Null: a Shop tool.';

-- ── §2 THE TOOLS DUE (internal) ──────────────────────────────────────────────
create or replace function public.hr_work_tools_due(p_worn bigint, p_life bigint, p_shop bigint, p_made_life bigint, p_stock bigint)
returns table (made bigint, bought bigint, worn_ms bigint, life_ms bigint)
language plpgsql immutable set search_path = public, pg_catalog as $fn$
declare v_rem bigint := p_worn - p_life; v_all bigint;
begin
  -- WORK-TOOLS (1523-work-tools.sql §2): the tool in use has p_worn of work on it and lasts p_life. Work past its life is on the next tool:
  -- made ones while there is stock, then the Shop's.
  if v_rem < 0 then return query select 0::bigint, 0::bigint, p_worn, p_life; return; end if;
  v_all := v_rem / p_made_life + 1;                      -- made tools the work past it would need
  if greatest(0, p_stock) >= v_all then return query select v_all, 0::bigint, v_rem % p_made_life, p_made_life; return; end if;
  made := greatest(0, p_stock);
  v_rem := v_rem - made * p_made_life;
  return query select made, v_rem / p_shop + 1, v_rem % p_shop, p_shop;
end $fn$;

create or replace function public.hr_work_town_of(p_user uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_life bigint; v_price bigint;
begin
  -- WORK-BENCHES (1502-work-benches.sql §2): null while the switch is off, so every reader keeps the old terms.
  -- WORK-TOOLS (1523-work-tools.sql §2): made tools in Storage go into use before one is bought.
  if not public.hr_flag_on('work_benches') then return null; end if;
  select t.life_ms into v_life from public.hr_work_tool t;
  v_price := public.hr_work_tool_price(public.hr_faction_top_level(p_user));
  return (
    select jsonb_object_agg(k.trade, jsonb_build_object('tier', b.tier, 'pace', coalesce(b.pace_pm, 1000), 'worn_ms', coalesce(w.worn_ms, 0),
             'life_ms', coalesce(w.life_ms, v_life), 'stock', coalesce(s.qty, 0), 'tools', d.made + d.bought, 'made', d.made, 'tool_gold', d.bought * v_price))
      from (select distinct x.trade from public.hr_trade_kinds x where x.ships = 'v030') k
      left join public.hr_trade_tools i on i.trade = k.trade
      left join public.account_work_benches a on a.user_id = p_user and a.trade = k.trade
      left join public.hr_bench_tiers b on b.trade = k.trade and b.tier = coalesce(a.tier, 1)
      left join public.account_work_tools w on w.user_id = p_user and w.trade = k.trade
      left join public.account_bank s on s.user_id = p_user and s.item_id = i.item_id
     cross join lateral public.hr_work_tools_due(coalesce(w.worn_ms, 0), coalesce(w.life_ms, v_life), v_life, coalesce(i.life_ms, v_life), coalesce(s.qty, 0)) d);
end $fn$;

-- ── §3 THE JOB BODIES, SPLICED ───────────────────────────────────────────────
-- (function, times, the text that is there, the text that replaces it). A body already carrying the mark is this file's own and is left alone; any
-- other must hold each text exactly that often.
do $mig$
declare r record; v_def text; v_sig text; v_done boolean;
begin
  foreach v_sig in array array['public.hr_trade_open_of(uuid,integer,text)', 'public.hr_trade_quotes_of(uuid,integer,text)', 'public.hr_trade_job_quote(uuid,integer,text,integer)',
                                   'public.hr_trade_job_start(integer,text,integer,bigint,uuid)', 'public.hr_work_view(uuid)'] loop
    v_def := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
    v_done := strpos(v_def, 'WORK-TOOLS (1523') > 0;
    continue when v_done;
    for r in select * from (values
      -- the tools' recipes open with the switch
      ('hr_trade_open_of(uuid,integer,text)', 1, $o$case when k.ships is distinct from 'v030' then$o$,
       $n$case when k.ships is distinct from 'v030' and not (k.ships = 'tools' and v_w is not null) then$n$),
      ('hr_trade_open_of(uuid,integer,text)', 1, $o$  v_w := public.hr_work_town_of(p_user);
$o$, $n$  -- WORK-TOOLS (1523-work-tools.sql): lit, the tools' own recipes open too
  v_w := public.hr_work_town_of(p_user);
$n$),
      -- the bench gate fails closed: a tier the catalogue no longer holds is no tier
      ('hr_trade_open_of(uuid,integer,text)', 1, $o$when v_w is not null and (v_w->r.trade->>'tier')::int < bn.tier then$o$,
       $n$when v_w is not null and coalesce((v_w->r.trade->>'tier')::int, 0) < bn.tier then$n$),
      ('hr_trade_quotes_of(uuid,integer,text)', 1, $o$join public.hr_trade_kinds k on k.kind = r.kind and k.ships = 'v030'$o$,
       $n$join public.hr_trade_kinds k on k.kind = r.kind and (k.ships = 'v030' or (k.ships = 'tools' and v_w is not null))$n$),
      ('hr_trade_quotes_of(uuid,integer,text)', 2, $o$jsonb_build_object('tools', v_w->r.trade->'tools',$o$,
       $n$jsonb_build_object('tools', v_w->r.trade->'tools', 'made', v_w->r.trade->'made',$n$),
      ('hr_trade_quotes_of(uuid,integer,text)', 1, $o$  -- WORK-BENCHES (1502-work-benches.sql): null while dark
$o$, $n$  -- WORK-BENCHES (1502-work-benches.sql): null while dark. WORK-TOOLS (1523-work-tools.sql): `made` of the tools come from Storage
$n$),
      ('hr_trade_job_quote(uuid,integer,text,integer)', 1, $o$jsonb_build_object('tools', v_w->'tools',$o$, $n$jsonb_build_object('tools', v_w->'tools', 'made', v_w->'made',$n$),
      ('hr_trade_job_quote(uuid,integer,text,integer)', 1, $o$s pace and the tools this start replaces
$o$, $n$s pace and the tools this start replaces
  -- WORK-TOOLS (1523-work-tools.sql): `made` of them come from Storage
$n$),
      -- the start: the due read again whole, the made tools taken inside the charge, the wear moved to the tool now in use
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', 1, $o$  v_tools bigint; v_gold bigint;
$o$, $n$  v_tools bigint; v_gold bigint;
  -- WORK-TOOLS (1523-work-tools.sql): how many of them are made ones from Storage, which item, and the tool in use after
  v_made bigint; v_tool text; v_due record;
$n$),
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', 1, $o$  v_gold := coalesce((v_q #>> '{work,gold}')::bigint, v_fee);
$o$, $n$  v_gold := coalesce((v_q #>> '{work,gold}')::bigint, v_fee);
  v_made := coalesce((v_q #>> '{work,made}')::bigint, 0);
$n$),
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', 1,
       $o$  if v_q ? 'work' and (public.hr_work_town_of(v_uid) #>> array[v_q->>'trade', 'tools'])::bigint is distinct from v_tools then
$o$, $n$  if v_q ? 'work' and (select row(t.w->'tools', t.w->'made', t.w->'tool_gold') from (select public.hr_work_town_of(v_uid)->(v_q->>'trade') as w) t)
       is distinct from row(v_q #> '{work,tools}', v_q #> '{work,made}', v_q #> '{work,tool_gold}') then
$n$),
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', 1, $o$case when v_tools > 0 then 'work_tool' else 'trade_fee' end$o$,
       $n$case when v_tools > v_made then 'work_tool' else 'trade_fee' end$n$),
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', 1,
       $o$jsonb_build_object('trade', v_q->>'trade', 'tools', v_tools, 'tool_gold', v_gold - v_fee)$o$,
       $n$jsonb_build_object('trade', v_q->>'trade', 'tools', v_tools - v_made, 'made', v_made, 'tool_gold', v_gold - v_fee)$n$),
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', 1,
       $o$      update public.account_work_tools set worn_ms = worn_ms - v_tools * (select t.life_ms from public.hr_work_tool t), replaced = replaced + v_tools, updated_at = now()
       where user_id = v_uid and trade = v_q->>'trade'; end if;
$o$, $n$      select i.item_id, d.* into v_due from public.account_work_tools w join public.hr_trade_tools i on i.trade = w.trade cross join public.hr_work_tool s
       cross join lateral public.hr_work_tools_due(w.worn_ms, coalesce(w.life_ms, s.life_ms), s.life_ms, i.life_ms, v_made) d
       where w.user_id = v_uid and w.trade = v_q->>'trade';
      if v_due.made is distinct from v_made or v_due.made + v_due.bought is distinct from v_tools then raise exception using errcode = 'HRJ14', message = 'trade job: the tools due moved'; end if;
      if v_made > 0 then
        v_tool := v_due.item_id;
        /* a stack that reaches 0 is deleted (account_bank's own CHECK); one already moved out of Storage takes nothing, and the charge rolls back */
        delete from public.account_bank where user_id = v_uid and item_id = v_tool and qty = v_made;
        if not found then
          update public.account_bank set qty = qty - v_made, updated_at = now() where user_id = v_uid and item_id = v_tool and qty > v_made;
          if not found then raise exception using errcode = 'HRJ14', message = 'trade job: the made tools left Storage'; end if;
        end if;
        insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, meta)
        values (v_uid, p_slot, v_kind, 'trade_job:' || p_recipe, v_tool, -v_made, 0,
                jsonb_build_object('reason', 'work_tool_made', 'recipe', p_recipe, 'job', v_job, 'trade', v_q->>'trade', 'from', 'storage'));
      end if;
      update public.account_work_tools set worn_ms = v_due.worn_ms, life_ms = v_due.life_ms, replaced = replaced + v_tools, updated_at = now()
       where user_id = v_uid and trade = v_q->>'trade'; end if;
$n$),
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', 1, $o$    when sqlstate 'HRJ13' then
$o$, $n$    when sqlstate 'HRJ14' then
      v_q := public.hr_trade_job_quote(v_uid, p_slot, p_recipe, p_count);
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_q #> '{work,gold}', 'count', p_count))
        || jsonb_build_object('quote', public.hr_trade_quotes_of(v_uid, p_slot, p_recipe)->0->'quote');
    when sqlstate 'HRJ13' then
$n$),
      ('hr_trade_job_start(integer,text,integer,bigint,uuid)', 1, $o$  return jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_gold,
$o$, $n$  return case when v_q ? 'work' then jsonb_build_object('work', v_q->'work') else '{}'::jsonb end || jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_gold,
$n$),
      -- the screen's read
      ('hr_work_view(uuid)', 1, $o$  if v_w is null then return null; end if;
$o$, $n$  if v_w is null then return null; end if;
  -- WORK-TOOLS (1523-work-tools.sql): a made tool's life, and each trade's stock of them
$n$),
      ('hr_work_view(uuid)', 1, $o$jsonb_build_object('life_ms', t.life_ms, 'price',$o$,
       $n$jsonb_build_object('life_ms', t.life_ms, 'made_life_ms', (select max(m.life_ms) from public.hr_trade_tools m), 'price',$n$)
    ) x(sig, n, was, now_) where 'public.' || x.sig = v_sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> r.n * length(r.was) then
        raise exception 'PIN: % no longer holds "%" % time(s); re-derive §3', v_sig, left(btrim(r.was), 60), r.n; end if;
      v_def := replace(v_def, r.was, r.now_);
    end loop;
    if strpos(v_def, 'WORK-TOOLS (1523') = 0 then raise exception 'PIN: % was spliced with no mark', v_sig; end if;
    execute v_def;
  end loop;
end $mig$;

-- ── §4 NO ORDER FOR A GOOD NO ONE CAN MAKE ──────────────────────────────────
create or replace function public.hr_market_wanted_open_good()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- WORK-TOOLS (1523-work-tools.sql §4): while work_benches is off nothing makes a tool or its haft, so an order would hold gold for nothing.
  if not public.hr_flag_on('work_benches')
     and exists (select 1 from public.hr_trade_recipes r join public.hr_trade_kinds k on k.kind = r.kind where r.face = new.item_id and k.ships = 'tools') then
    perform public.hr_reject('not_tradeable'); end if;
  return new;
end $fn$;
create or replace trigger trg_market_wanted_open_good before insert on public.market_wanted
  for each row execute function public.hr_market_wanted_open_good();

-- ── §5 GRANTS: nothing new for a client ──────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_work_tools_due(bigint,bigint,bigint,bigint,bigint)', 'public.hr_work_town_of(uuid)', 'public.hr_work_view(uuid)',
                                 'public.hr_market_wanted_open_good()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ────────────
-- (a) the tools due agree with taking them one at a time, over wear, life and stock; no client role holds a new grant.
-- (b) DARK: a tool's recipe is refused and listed nowhere.
-- (c) LIT: it is listed, and a trade's worn tool is replaced by the made one in Storage: no gold, the item gone and journalled, 15 hours to wear.
-- (d) two due and one in Storage: one taken, one bought, at the price of one. A tool in a bag is not taken.
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000015230001';
  k   constant text := '000000c1-0000-4000-b000-00001523';
  v jsonb; q jsonb; r record; d record; v_shop bigint; v_life bigint; v_item text; v_tool bigint; v_g bigint; w bigint; l bigint; s bigint; m bigint; b bigint;
begin
  select t.life_ms into v_shop from public.hr_work_tool t;
  select t.life_ms, t.item_id into v_life, v_item from public.hr_trade_tools t where t.trade = 'mining';
  -- (a)
  for r in select x.w, y.l, z.s from unnest(array[0, 1, v_shop - 1, v_shop, v_life - 1, v_life, v_shop + v_life, v_shop + v_life - 1, 3 * v_life + 5, 9 * v_shop + 11]) x(w),
                                   unnest(array[v_shop, v_life]) y(l), unnest(array[0, 1, 2, 3, 50]) z(s) loop
    w := r.w; l := r.l; s := r.s; m := 0; b := 0;
    while w >= l loop
      w := w - l;
      if s > 0 then s := s - 1; m := m + 1; l := v_life; else b := b + 1; l := v_shop; end if;
    end loop;
    select * into d from public.hr_work_tools_due(r.w, r.l, v_shop, v_life, r.s);
    if (d.made, d.bought, d.worn_ms, d.life_ms) is distinct from (m, b, w, l) then
      raise exception 'VERIFY(a): % worn of %, % in Storage reads %, one at a time it is (%,%,%,%)', r.w, r.l, r.s, d, m, b, w, l; end if;
  end loop;
  if has_function_privilege('authenticated', 'public.hr_work_tools_due(bigint,bigint,bigint,bigint,bigint)', 'execute') then raise exception 'VERIFY(a): a client role holds a wrong grant'; end if;
  perform public.hr_assert_grant_hygiene(true);

  update public.hr_flags set enabled = true where key = 'trade_jobs';
  update public.hr_flags set enabled = false where key in ('work_benches', 'beta_premium');
  insert into auth.users (id) values (c_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_u, '1523 §6 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_u::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) select c_u, 0, g.hunt_id, 1, 10 from public.hr_trade_ground_bands g
    on conflict (user_id, slot, hunt_id) do update set danger_held = 10;
  insert into public.company_trade_xp (user_id, trade_id, xp) select c_u, t.trade, (select x.xp from public.hr_trade_xp x where x.level = 20) from public.hr_trade_tools t
    on conflict (user_id, trade_id) do update set xp = excluded.xp;
  insert into public.account_wallet as aw (user_id, gold) values (c_u, 1000000) on conflict (user_id) do update set gold = excluded.gold, version = aw.version + 1, updated_at = now();

  -- (b)
  q := public.hr_trade_job_quote(c_u, 0, 'tool_pick_b1', 1);
  if q->>'why' is distinct from 'ships_later' or public.hr_trade_quotes_of(c_u, 0, 'tool_pick_b1') <> '[]'::jsonb then raise exception 'VERIFY(b): dark, a tool''s recipe reads %', q; end if;

  -- (c)
  update public.hr_flags set enabled = true where key = 'work_benches';
  if jsonb_array_length(public.hr_trade_quotes_of(c_u, 0, 'tool_pick_b1')) <> 1 then raise exception 'VERIFY(c): lit, a tool''s recipe is not listed'; end if;
  insert into public.account_bank (user_id, item_id, qty) values (c_u, v_item, 1) on conflict (user_id, item_id) do update set qty = 1;
  insert into public.account_work_tools (user_id, trade, worn_ms) values (c_u, 'mining', v_shop + 7);
  select gold into v_g from public.account_wallet where user_id = c_u;
  q := public.hr_trade_job_quote(c_u, 0, 'ore_b0', 1);
  if (q #>> '{work,tools}')::int is distinct from 1 or (q #>> '{work,made}')::int is distinct from 1 or (q #>> '{work,gold}')::bigint is distinct from 0 then
    raise exception 'VERIFY(c): a made tool in Storage quotes %', q->'work'; end if;
  v := public.hr_trade_job_start(0, 'ore_b0', 1, 0, (k || '0001')::uuid);
  if coalesce(v->>'ok', 'false') <> 'true' or (select gold from public.account_wallet where user_id = c_u) <> v_g
     or exists (select 1 from public.account_bank where user_id = c_u and item_id = v_item)
     or (select (t.worn_ms, t.life_ms, t.replaced) from public.account_work_tools t where t.user_id = c_u and t.trade = 'mining') is distinct from (7::bigint, v_life, 1::bigint)
     or (select count(*) from public.player_ledger where user_id = c_u and item_id = v_item and qty = -1 and meta->>'reason' = 'work_tool_made') <> 1 then
    raise exception 'VERIFY(c): the start with a made tool answered %', v - 'envelope'; end if;
  v := public.hr_trade_job_end(0, true, (k || '0002')::uuid);

  -- (d)
  v_tool := public.hr_work_tool_price(public.hr_faction_top_level(c_u));
  update public.account_work_tools set worn_ms = v_life + v_life + 3 where user_id = c_u and trade = 'mining';
  insert into public.account_bank (user_id, item_id, qty) values (c_u, v_item, 1);
  insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, v_item, 5) on conflict (user_id, slot, item_id) do update set qty = 5;
  delete from public.hr_rate_counters where user_id = c_u;
  select gold into v_g from public.account_wallet where user_id = c_u;
  v := public.hr_trade_job_start(0, 'ore_b0', 1, v_tool, (k || '0003')::uuid);
  if coalesce(v->>'ok', 'false') <> 'true' or (select gold from public.account_wallet where user_id = c_u) <> v_g - v_tool
     or exists (select 1 from public.account_bank where user_id = c_u and item_id = v_item)
     or (select i.qty from public.player_inventory i where i.user_id = c_u and i.slot = 0 and i.item_id = v_item) is distinct from 5
     or (select (t.worn_ms, t.life_ms) from public.account_work_tools t where t.user_id = c_u and t.trade = 'mining') is distinct from (3::bigint, v_shop) then
    raise exception 'VERIFY(d): one made and one bought answered %', v - 'envelope'; end if;

  raise exception 'WORK-TOOLS-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'WORK-TOOLS-PROBE-ROLLBACK' then raise; end if;
end $chk$;
