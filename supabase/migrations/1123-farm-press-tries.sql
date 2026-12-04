-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1123-farm-press-tries.sql — A PLOT GROWS PRESS TRIES, AND FARMING IS PAID A TRY
--   (lane/farm-removed, backend-architect, 2026-12-04; the game designer's ONE GOOD IN, A HANDFUL OUT AT MOST, CONFLICTS 2026-12-03
--   lane/job-input-ratio, its open row "-> BACKEND: the farm plot").
--
-- STATUS: supabase/migration-notes/1123-farm-press-tries.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list:
--   it moves how many goods a harvest mints (an item faucet) and the company Farming XP it pays.
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- One Turnip presses into one Turnip Juice now (src/data/trades.js TRADE_LEVERS.perInput, meal 1): a Press Turnip Juice try spends 146
-- Turnips for 146 juices, and a Pull Turnips try lands 146. A plot still grew 2 to 4 Turnips, 2 to 4 juices: farming fell out of the loop.
-- The designer's target: a plot grows Press TRIES (a try's worth of crops, a turnip plot 292 to 584). Scaling the crop count alone would
-- have paid Farming 146 times over (hr_farm_harvest paid hr_trade_levers.crop_xp a crop), and tripped the day's fuse.
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- hr_farm_harvest(p_slot, p_plot_idx, p_idem) -> jsonb   UNCHANGED signature, grants, key, locks, gates, refusals and lock order.
--   The roll (hr_crops yield_min..yield_max, the PLANT's seed) and the farmYield perk (the Garden rung, the companion) count TRIES.
--   per_try = the Farming gather job's set of this crop: hr_trade_recipes.out of the one `farming` row whose face is the crop's produce
--             (src/core/trades.js jobRecipes: Turnip 146, Carrot 83, Tomato 47, Pumpkin 36, Goldenroot 27, Emberfruit 22), which
--             catalogue-coherence C21 and tests/trade-jobs.mjs TJ-KIT hold equal to what its Press try spends; 1 for a crop no job
--             presses (wheat, potato, moonbloom). Read from the generated catalogue, never typed here.
--   qty      = tries x per_try goods, to the acting hero's bag (as before).
--   xp       = tries x hr_trade_levers.crop_xp: ONE RAW UNIT OF WORK A TRY (252 s, a Pull try's own work), so Farming's XP an hour is
--             exactly what it was (one crop was one raw unit; one try is one raw unit) and the day's fuse (1,000,000) is untouched.
--   The journal row (kind 'farm', intent 'farm_harvest') carries `tries` and `per_try` beside `trade_xp`; the answer carries `tries`.
--   The item day budget (hr_day_budget_check qty) counts goods, as before: a 17-plot account's honest day is ~150,000 of its 70,000,000.
--   Every other farm door (hr_farm_harvest_clear, hr_farm_harvest_replant, hr_farm_tend) calls this body, so each moves with it.
-- ERRORS: unchanged (not_signed_in, intent_mismatch, settle_first, rate_limited, no_character, empty_plot, unknown_crop, not_ready,
--   day_budget).
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- Nothing moves: the key is read first (1121), then the hero's row lock, then the account farm lock, then the plot. The per_try read is a
-- catalogue row no client writes. A replay answers its stored receipt.
--
-- ── EXPLOIT SURFACE ────────────────────────────────────────────────────────
-- No client value reaches the count: the tries are the server's seeded roll and the server-owned perks; per_try is the generated catalogue.
-- No grant, table or column. The goods a day grow 22x to 146x on a pressed crop (that is the ruling: the plot is a press's worth); the
-- XP a day does not move.
--
-- EDGE: none (no engine change). CLIENT: none needed (the harvest line reads the answer's qty and xp).
-- ORDER: 1123 in its name, after 1121-press-key-first.sql, whose post image §0 pins. A second apply of the staged tail: 1079 restates its
--   own body and 1121 splices it again before this file's splice runs again (1017's and 1079's pins accept this file's image).
-- COST (100x players): one read of a ~130-row catalogue a harvest (no index needed at that size). No row, table or index.
-- REVERSIBLE: restate hr_farm_harvest from §0's pre image (1121's post).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (1121's post), or its own (a second apply).
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hr_trade_recipes') is null or to_regclass('public.hr_trade_levers') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_trade_recipes' and column_name = 'out') then
    raise exception 'PRECONDITION: the trades catalogue with each set''s goods (hr_trade_recipes.out, 1110-meal-set-makes-a-kit.sql) is missing'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_farm_harvest(integer,integer,uuid)');
  if v_md5 is null then raise exception 'PIN: hr_farm_harvest is missing'; end if;
  -- (fafbe9c9: 1129-terms-at-start.sql's splice of this file's own, a retry after it, 1079 keeping it: §1 moves nothing, §4 reads the same answers)
  if v_md5 is distinct from 'a11abe237a9f1899b39ef0a8f3077fe6' and v_md5 is distinct from '6be89bbe82955bafb6d7e83d208d6c01'
     and v_md5 is distinct from 'fafbe9c94386a55812af8010ca9da778' then
    raise exception 'PIN: hr_farm_harvest is neither 1121-press-key-first.sql''s image (a11abe23...) nor this file''s own: md5 % - another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE SPLICES (marker FARM-PRESS-TRIES; one anchor each) ────────────────
do $mig$
declare v_r record; v_def text; v_n int;
begin
  -- a retry after 1129-terms-at-start.sql (fafbe9c9): the harvest holds these splices with the plot's own per_try in place of splice 2's
  -- catalogue read; nothing to splice
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_farm_harvest(integer,integer,uuid)'::regprocedure)
     = 'fafbe9c94386a55812af8010ca9da778' then return; end if;
  for v_r in select * from (values
    (1, $a$  v_qty    bigint;
  v_xp     bigint;
$a$,
     $b$  v_qty    bigint;
  v_xp     bigint;
  v_tries  bigint;   -- FARM-PRESS-TRIES (1123-farm-press-tries.sql): the Press tries this harvest grew
  v_per_try bigint;  -- and the crops one try is (the Farming job's set of this crop)
$b$),
    (2, $a$  v_qty := v_base + greatest(0, v_bonus);
  -- ONE-TOWN-WORK-CUT (1079-one-town-work-cut.sql): Farming is the company's trade on 09's table: one raw unit of work a crop harvested (hr_trade_levers.crop_xp,
  -- src/core/trades.js cropXp), credited to company_trade_xp. It is no hero's XP, so the day budget counts none of it.
  v_xp  := (select l.crop_xp from public.hr_trade_levers l where l.id)::bigint * v_qty;
$a$,
     $b$  -- FARM-PRESS-TRIES (1123-farm-press-tries.sql; the designer's one good in, a handful out, TRADE_LEVERS.perInput): a plot grows Press
  -- TRIES. The roll and the perk count tries; a try is the crops one Press try spends, the Farming job's set of this crop (the generated
  -- hr_trade_recipes row whose face it is: 146 Turnips), one crop where no job presses it.
  v_tries := v_base + greatest(0, v_bonus);
  v_per_try := coalesce((select max(r.out) from public.hr_trade_recipes r where r.trade = 'farming' and r.face = v_crop.prod_item), 1);
  v_qty := v_tries * v_per_try;
  -- ONE-TOWN-WORK-CUT (1079-one-town-work-cut.sql): Farming is the company's trade on 09's table: one raw unit of work a TRY harvested (hr_trade_levers.crop_xp,
  -- src/core/trades.js cropXp; a Pull try's own work, so the XP an hour is the crop's of old), credited to company_trade_xp. It is no
  -- hero's XP, so the day budget counts none of it.
  v_xp  := (select l.crop_xp from public.hr_trade_levers l where l.id)::bigint * v_tries;
$b$),
    (3, $a$                                            'base', v_base, 'perk', v_bonus,
                                            'regrew', v_regrew, 'withered', v_withered,
$a$,
     $b$                                            'base', v_base, 'perk', v_bonus, 'tries', v_tries, 'per_try', v_per_try,
                                            'regrew', v_regrew, 'withered', v_withered,
$b$),
    (4, $a$    'produce', v_crop.prod_item, 'qty', v_qty, 'base', v_base, 'perk', v_bonus, 'xp', v_xp,
$a$,
     $b$    'produce', v_crop.prod_item, 'qty', v_qty, 'tries', v_tries, 'base', v_base, 'perk', v_bonus, 'xp', v_xp,
$b$)
  ) t(n, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef('public.hr_farm_harvest(integer,integer,uuid)'::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement (one whose anchor is gone, or one that keeps its anchor's text)
    if (v_n = 0 or strpos(v_r.repl, v_r.find) > 0) and strpos(v_def, v_r.repl) > 0 then continue; end if;
    if v_n <> 1 then raise exception 'FARM-PRESS-TRIES splice %: hr_farm_harvest holds its anchor % times, want 1', v_r.n, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE GRANT AND THE PIN: authenticated runs the harvest, anon does not; the body is this file's post image
-- (b) THE CATALOGUE: every crop's try is its Farming job's set, and a Press of that crop spends exactly one try; a crop no job presses is one
-- (c) A PRESSED CROP: a ripe Turnip plot pays tries x 146 Turnips and tries x crop_xp company Farming, the tries inside the roll and perk;
--     the bag, the store and the journal agree to the unit; the same key answers the same receipt and moves nothing
-- (d) A CROP NO JOB PRESSES (wheat): one crop a try, the XP the same rule
-- (The day's fuse on company Farming is untouched: a harvest pays what a harvest of crops paid; tests/farm-company.mjs FC-FUSE measures it.)
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000f1c51123';
  k   constant text := '000000c0-0000-4000-b000-0000f1c5';
  v jsonb; v2 jsonb; v_n int; v_cx bigint; v_x0 bigint; v_b0 bigint; v_led jsonb; v_lo int; v_hi int; v_perk bigint;
begin
  -- (a)
  if not has_function_privilege('authenticated', 'public.hr_farm_harvest(integer,integer,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_farm_harvest(integer,integer,uuid)', 'execute') then
    raise exception 'farm-press-tries §4(a): hr_farm_harvest is not authenticated''s alone'; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_farm_harvest(integer,integer,uuid)'::regprocedure)
     not in ('6be89bbe82955bafb6d7e83d208d6c01', 'fafbe9c94386a55812af8010ca9da778') then   -- (or 1129-terms-at-start.sql's, a retry after it)
    raise exception 'farm-press-tries §4(a): hr_farm_harvest did not land on its post pin'; end if;

  -- (b)
  select count(*) into v_n from public.hr_crops c
   where (select count(*) from public.hr_trade_recipes r where r.trade = 'farming' and r.face = c.prod_item) > 1;
  if v_n > 0 then raise exception 'farm-press-tries §4(b): % crop(s) are made by more than one Farming job', v_n; end if;
  select count(*) into v_n from public.hr_trade_recipes r
   where r.trade = 'farming' and exists (select 1 from public.hr_trade_recipes p where p.inputs ? r.face and (p.inputs ->> r.face)::bigint <> r.out);
  if v_n > 0 then raise exception 'farm-press-tries §4(b): % Farming job(s) land a set that is not what its press spends', v_n; end if;
  if (select r.out from public.hr_trade_recipes r where r.trade = 'farming' and r.face = 'turnip') is distinct from 146 then
    raise exception 'farm-press-tries §4(b): a Turnip try is % crops, not the 146 one Press Turnip Juice try spends',
      (select r.out from public.hr_trade_recipes r where r.trade = 'farming' and r.face = 'turnip'); end if;
  if exists (select 1 from public.hr_trade_recipes r where r.trade = 'farming' and r.face = 'wheat') then
    raise exception 'farm-press-tries §4(b)-harness: wheat has a Farming job; (d) needs a crop no job presses'; end if;

  select l.crop_xp into v_cx from public.hr_trade_levers l where l.id;
  if v_cx is null or v_cx <= 0 then raise exception 'farm-press-tries §4-harness: hr_trade_levers.crop_xp is %', v_cx; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Tries') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'farm-press-tries §4') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'farm-press-tries §4-harness: hr_create_character refused: %', v; end if;
    delete from public.hr_rate_counters where user_id = c_u;

    -- (c) A PRESSED CROP
    select yield_min, yield_max into v_lo, v_hi from public.hr_crops where crop_id = 'turnip';
    v_perk := coalesce((select max(farm_yield) from public.hr_farm_yield_perk), 0) * 2;
    insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by)
      values (c_u, 0, 'turnip', now() - interval '2000 hours', '{}', 0, 0)
      on conflict (user_id, plot_idx) do update set crop_id = excluded.crop_id, planted_at = excluded.planted_at, waterings = '{}', regrow_count = 0;
    v_x0 := coalesce((select xp from public.company_trade_xp where user_id = c_u and trade_id = 'farming'), 0);
    v_b0 := coalesce((select qty from public.player_inventory where user_id = c_u and slot = 0 and item_id = 'turnip'), 0);
    v := public.hr_farm_harvest(0, 0, (k || '1123')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'farm-press-tries §4(c)-harness: the harvest answered %', v; end if;
    if (v->>'tries')::bigint < v_lo or (v->>'tries')::bigint > v_hi + v_perk
       or (v->>'tries')::bigint <> (v->>'base')::bigint + (v->>'perk')::bigint
       or (v->>'qty')::bigint <> (v->>'tries')::bigint * 146
       or (v->>'xp')::bigint <> (v->>'tries')::bigint * v_cx then
      raise exception 'farm-press-tries §4(c): a Turnip harvest answered % (want tries in %..% plus perk, 146 crops a try, % XP a try)', v, v_lo, v_hi, v_cx; end if;
    if coalesce((select xp from public.company_trade_xp where user_id = c_u and trade_id = 'farming'), 0) - v_x0 <> (v->>'xp')::bigint
       or coalesce((select qty from public.player_inventory where user_id = c_u and slot = 0 and item_id = 'turnip'), 0) - v_b0 <> (v->>'qty')::bigint then
      raise exception 'farm-press-tries §4(c): the store or the bag moved other than the answer %', v; end if;
    select l.meta || jsonb_build_object('qty', l.qty, 'qty_in', l.qty_in) into v_led from public.player_ledger l
     where l.user_id = c_u and l.intent = 'farm_harvest' order by l.at desc limit 1;
    if v_led is null or (v_led->>'tries')::bigint <> (v->>'tries')::bigint or (v_led->>'per_try')::bigint <> 146
       or (v_led->>'trade_xp')::bigint <> (v->>'xp')::bigint or (v_led->>'qty')::bigint <> (v->>'qty')::bigint
       or (v_led->>'qty_in')::bigint <> (v->>'qty')::bigint then
      raise exception 'farm-press-tries §4(c): the journal reads % for the answer %', v_led, v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v2 := public.hr_farm_harvest(0, 0, (k || '1123')::uuid);
    if v2 is distinct from v or coalesce((select xp from public.company_trade_xp where user_id = c_u and trade_id = 'farming'), 0) - v_x0 <> (v->>'xp')::bigint then
      raise exception 'farm-press-tries §4(c): the same key answered % (first %) or paid again', v2, v; end if;

    -- (d) A CROP NO JOB PRESSES
    insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by)
      values (c_u, 0, 'wheat', now() - interval '2000 hours', '{}', 0, 0)
      on conflict (user_id, plot_idx) do update set crop_id = excluded.crop_id, planted_at = excluded.planted_at, waterings = '{}', regrow_count = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_farm_harvest(0, 0, (k || '1124')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'qty')::bigint <> (v->>'tries')::bigint or (v->>'xp')::bigint <> (v->>'tries')::bigint * v_cx then
      raise exception 'farm-press-tries §4(d): a wheat harvest answered % (one crop a try)', v; end if;

    raise exception using errcode = 'HR123', message = 'farm-press-tries §4 complete - rolling back';
  exception when sqlstate 'HR123' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.account_farm_plots where user_id = c_u)
     or exists (select 1 from public.player_ledger where user_id = c_u) or exists (select 1 from public.company_trade_xp where user_id = c_u) then
    raise exception 'farm-press-tries §4: a probe row outlived the check'; end if;
end $chk$;
