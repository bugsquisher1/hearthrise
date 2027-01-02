-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/4113-tools-off.sql — TOWN JOBS NEED NO TOOL, FOR NOW: a switch, hr_flags 'work_tools', OFF
--
-- STATUS: supabase/migration-notes/4113-tools-off.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 4112, in the same sitting, before the page. EDGE: none of its bodies.
-- splices: public.hr_work_town_of(uuid)
-- splices: public.hr_work_view(uuid)
-- splices: public.hr_trade_open_of(uuid,integer,text)
-- splices: public.hr_trade_quotes_of(uuid,integer,text)
-- splices: public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)
-- splices: public.hr_work_fit_set(integer,text,text)
-- splices: public.hr_market_wanted_open_good()
--
-- WHY (the owner, 2027-01-01: tools go for now, "unless people are making better tools"). Nobody was. Live, Dec 25 to Jan 1: 818 jobs by 18
--   accounts, no crafted tool used, no fitting ever put on, and 71 worn tools replaced by 11 accounts for 423,963 gp. A basic tool gave no speed
--   and no goods, only that bill.
-- WHAT, while the switch is off. Lit, every body reads as it did before this file (the switch is one word in each):
--   1. No start replaces a tool or takes its gold, no settle wears one, and no fitting is on a start (hr_work_town_of, hr_trade_job_close).
--   2. The jobs that make tools, Tool Hafts and fittings are in no list and start for nobody (hr_trade_open_of, hr_trade_quotes_of), a workstation's
--      tier does not count them (hr_work_view), no fitting is chosen (hr_work_fit_set: not_open), no Wanted order opens for one.
--   3. The jobs' read says no tool and no fittings (hr_work_view `tool` null, `fits` empty), so an open page draws none.
--   4. The quest `skill` pays 10 Tempering Salts, not a Marking Brush. Whoever was paid the brush keeps it and is not paid again.
--   5. A standing rule for town-work blocks set between 4110 and 4112 goes: the player has no way to clear one once the block is off sale.
-- NOT TOUCHED: every tool, Haft and brush a player owns stays and can still be sold; the wear on each tool stays as it stands; workstations, their
--   tiers, pace and recipes; a job open now, a tool or Haft job included, settles with its goods.
-- EXPLOIT SURFACE: no verb, argument, grant or table. Gold out of the game drops by about 60,000 gp a day over the live companies. No goods, XP or pace
--   move: a start that had a fitting on would lose it, and none ever had.
-- LOCKS: the switch row and one quest row. TWICE: the same bytes (the splices skip a body that carries the mark, the rows are written as they stand).
-- REVERSIBLE: first `select public.hr_trade_jobs_sweep(5000)`, and best every open job landed (a job open when the switch comes back wears its tool for its
--   whole length, the hours worked without one too: about 4 tools on 48 h), then update public.hr_flags set enabled = true where key = 'work_tools'. The brush is the quest's own row.
-- ════════════════════════════════════════════════════════════════════════

insert into public.hr_flags (key, enabled, note) values
  ('work_tools', false, '4113-tools-off.sql: trade tools that wear, their jobs and their fittings. Off: no town job needs, shows or breaks a tool.')
on conflict (key) do nothing;

do $mig$
declare r record; v_def text; v_sig text;
begin
  foreach v_sig in array array['public.hr_work_town_of(uuid)', 'public.hr_work_view(uuid)', 'public.hr_trade_open_of(uuid,integer,text)', 'public.hr_trade_quotes_of(uuid,integer,text)',
    'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', 'public.hr_work_fit_set(integer,text,text)', 'public.hr_market_wanted_open_good()'] loop
    if to_regprocedure(v_sig) is null then raise exception 'PRECONDITION: % is missing (1502, 1693, 1800 first)', v_sig; end if;
    v_def := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
    continue when strpos(v_def, 'TOOLS-OFF (4113') > 0;
    for r in select * from (values
    ('public.hr_work_town_of(uuid)', $o$declare v_life bigint; v_price bigint;
begin
$o$, $n$declare v_life bigint; v_price bigint; v_tools constant boolean := public.hr_flag_on('work_tools');
begin
  -- TOOLS-OFF (4113-tools-off.sql): while the switch is off no trade has a tool, so none is worn, due, in stock or fitted
$n$),
    ('public.hr_work_town_of(uuid)', $o$      left join public.hr_trade_tools i on i.trade = k.trade$o$, $n$      left join public.hr_trade_tools i on v_tools and i.trade = k.trade$n$),
    ('public.hr_work_town_of(uuid)', $o$      left join public.account_work_tools w on w.user_id = p_user$o$, $n$      left join public.account_work_tools w on v_tools and w.user_id = p_user$n$),
    ('public.hr_work_town_of(uuid)', $o$'life_ms', coalesce(w.life_ms, v_life), 'stock'$o$, $n$'life_ms', case when v_tools then coalesce(w.life_ms, v_life) end, 'stock'$n$),
    ('public.hr_work_view(uuid)', $o$  if v_w is null then return null; end if;
$o$, $n$  if v_w is null then return null; end if;
  -- TOOLS-OFF (4113-tools-off.sql): while the switch is off: `tool` null, no fittings, and no tier counts a tool's recipes
$n$),
    ('public.hr_work_view(uuid)', $o$from public.hr_work_tool t),$o$, $n$from public.hr_work_tool t where public.hr_flag_on('work_tools')),$n$),
    ('public.hr_work_view(uuid)', $o$left join public.account_bank z on z.user_id = p_user and z.item_id = f.item_id),$o$,
     $n$left join public.account_bank z on z.user_id = p_user and z.item_id = f.item_id
              where public.hr_flag_on('work_tools')),$n$),
    ('public.hr_work_view(uuid)', $o$k.ships in ('v030', 'tools')$o$, $n$(k.ships = 'v030' or (k.ships = 'tools' and (select public.hr_flag_on('work_tools'))))$n$),
    ('public.hr_trade_open_of(uuid,integer,text)', $o$  v_w := public.hr_work_town_of(p_user);
$o$, $n$  v_w := public.hr_work_town_of(p_user);
  -- TOOLS-OFF (4113-tools-off.sql): and only while work_tools is on
$n$),
    ('public.hr_trade_open_of(uuid,integer,text)', $o$(k.ships = 'tools' and v_w is not null)$o$, $n$(k.ships = 'tools' and v_w is not null and (select public.hr_flag_on('work_tools')))$n$),
    ('public.hr_trade_quotes_of(uuid,integer,text)', $o$      join public.hr_trade_kinds k on k.kind = r.kind and (k.ships = 'v030' or (k.ships = 'tools' and v_w is not null))
$o$, $n$      -- TOOLS-OFF (4113-tools-off.sql): a tool's recipes only while work_tools is on
      join public.hr_trade_kinds k on k.kind = r.kind and (k.ships = 'v030' or (k.ships = 'tools' and v_w is not null and (select public.hr_flag_on('work_tools'))))
$n$),
    ('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', $o$  if v_ms > 0 and public.hr_flag_on('work_benches') and$o$,
     $n$  -- TOOLS-OFF (4113-tools-off.sql): and none while work_tools is off
  if v_ms > 0 and public.hr_flag_on('work_benches') and public.hr_flag_on('work_tools') and$n$),
    ('public.hr_work_fit_set(integer,text,text)', $o$  if not public.hr_flag_on('work_benches') then return$o$,
     $n$  -- TOOLS-OFF (4113-tools-off.sql): and none to choose while work_tools is off
  if not public.hr_flag_on('work_benches') or not public.hr_flag_on('work_tools') then return$n$),
    ('public.hr_market_wanted_open_good()', $o$  if not public.hr_flag_on('work_benches')
$o$, $n$  -- TOOLS-OFF (4113-tools-off.sql): nor while work_tools is off
  if (not public.hr_flag_on('work_benches') or not public.hr_flag_on('work_tools'))
$n$)
    ) x(sig, was, now_) where x.sig = v_sig loop
      if length(v_def) - length(replace(v_def, r.was, '')) <> length(r.was) then raise exception 'PIN: % no longer holds "%" once; re-derive', v_sig, left(btrim(r.was), 60); end if;
      v_def := replace(v_def, r.was, r.now_);
    end loop;
    if strpos(v_def, 'TOOLS-OFF (4113') = 0 then raise exception 'PIN: % was spliced with no mark', v_sig; end if;
    execute v_def;
  end loop;
end $mig$;

-- the quest's reward (src/data/quests.js; tests/quests.mjs Q-1 holds the two together)
update public.hr_quest_pays set item_id = 'temper_salts', qty = 10 where quest_id = 'skill' and item_id = 'marking_brush';

-- a rule set after 4110 and before 4112 (security read, 2027-01-02)
delete from public.hero_time_rules where kind = 'work';

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ───────────────
-- A made-up company with a tool far past its life and a fitting picked: off, its next start owes no tool, no gold and no fitting, no tool job is on its
-- list and no tier counts one; lit, the same rows owe a tool again, so nothing was taken from it.
do $chk$
declare c_u constant uuid := '00000000-0000-4000-a000-000000004113'; v jsonb; v_w jsonb; v_n int; v_was boolean;
begin
  if exists (select 1 from public.hero_time_rules where kind = 'work') then raise exception 'VERIFY(a): a standing town-work purchase is still there'; end if;
  if (select string_agg(p.item_id || ':' || p.qty, ',') from public.hr_quest_pays p where p.quest_id = 'skill') is distinct from 'temper_salts:10' then
    raise exception 'VERIFY(b): the quest skill does not pay 10 Tempering Salts'; end if;
  select f.enabled into v_was from public.hr_flags f where f.key = 'work_tools';
  if v_was is null then raise exception 'VERIFY(c): the switch is missing'; end if;
  if not public.hr_flag_on('work_benches') then raise notice '4113-tools-off: workstations are dark here, the probe has nothing to read'; return; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict do nothing;
    insert into public.account_work_tools (user_id, trade, worn_ms, fit) values (c_u, 'mining', 1000000000, 'keen');
    insert into public.account_bank (user_id, item_id, qty) values (c_u, 'marking_brush', 5);
    update public.hr_flags set enabled = false where key = 'work_tools';
    v_w := public.hr_work_town_of(c_u)->'mining'; v := public.hr_work_view(c_u);
    if (v_w->>'tools')::int <> 0 or (v_w->>'tool_gold')::bigint <> 0 or v_w->'fit' <> 'null'::jsonb or v_w->'life_ms' <> 'null'::jsonb or (v_w->>'xp')::int <> 1000 then
      raise exception 'VERIFY(d): off, a start still owes a tool or has a fitting: %', v_w; end if;
    if v->'tool' <> 'null'::jsonb or v->'fits' <> '[]'::jsonb then raise exception 'VERIFY(e): off, the jobs'' read still has a tool or a fitting: %', v->'tool'; end if;
    update public.hr_flags set enabled = true where key = 'work_tools';
    v_w := public.hr_work_town_of(c_u)->'mining'; v := public.hr_work_view(c_u);
    if (v_w->>'tools')::int < 1 or (v_w->>'tool_gold')::bigint < 1 or v_w #>> '{fit,id}' is distinct from 'keen' or v->'tool' = 'null'::jsonb or jsonb_array_length(v->'fits') <> 3 then
      raise exception 'VERIFY(f): lit, the tools do not come back as they were: %', v_w; end if;
    raise exception using errcode = 'HRV13', message = 'probe done';
  exception when sqlstate 'HRV13' then null; end;
  if (select f.enabled from public.hr_flags f where f.key = 'work_tools') is distinct from v_was or exists (select 1 from auth.users where id = c_u) then
    raise exception 'VERIFY(g): the probe stayed'; end if;
  raise notice '4113-tools-off: no start owes a tool, no list makes one, the rows stand; all green';
end $chk$;
