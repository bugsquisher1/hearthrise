-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1129-terms-at-start.sql — A JOB AND A PLOT PAY THE TERMS THEY STARTED ON, AND ONLY INTO ROOM THERE IS
--   (lane/sec-fix-b, backend-architect, 2026-12-04; pre-EA Security review part B, .claude/coordination/security-review-2026-12-04/part-b.md:
--   B-1 MEDIUM "a job's goods and a plot's harvest are priced by the catalogue at the settle", B-2 LOW "the Storage room and the bag's stack
--   cap are not enforced on job and farm credits").
--
-- STATUS: supabase/migration-notes/1129-terms-at-start.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list
--   (an inventory credit: docs/design/redesign/13-security-list.md S-27, S-62).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1110-meal-set-makes-a-kit.sql (hr_trade_job_close, the `out` read this
--   file freezes), 1123-farm-press-tries.sql (hr_farm_harvest's per_try read), 1017-tend-the-field.sql (hr_farm_tend) and 1128, every file on
--   its base. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY (B-1) ──────────────────────────────────────────────────────────────
-- A job froze its inputs, fee, count, rung and Level at the start, but hr_trade_job_close read the set's goods (hr_trade_recipes.out) at the
-- SETTLE, and hr_farm_harvest read a try's crops (the Farming job's `out`) at the HARVEST. A catalogue re-render that raised `out` therefore
-- paid every open job and growing plot at the new rate: the reviewer's probe landed 2,920 Cooked Shrimp from 292 shrimp, and 4,380 turnips
-- from one seed. The rule this file holds: THE TERMS ARE THE DECISION'S. A job's goods a set are written when its inputs and fee are taken; a
-- plot's crops a try when its seed goes in. Nothing read at a settle can move what was bought.
-- ── WHY (B-2) ──────────────────────────────────────────────────────────────
-- A job's settle credits the face and the handed-back inputs to Storage with no room check, and a harvest, a tend's seed buy and a replant's
-- seed buy write bag stacks with no stack-cap check: Storage passed its room (101 of 100 on one Mine Copper job) and the bag its cap (100 to
-- 101 on one turnip harvest). The designer's default (Coordinator, 2026-12-04; CONFLICTS.md lane/sec-fix-b, overrulable): refuse at the
-- decision with a plain reason, nothing moved, never pass the cap.
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- trade_jobs.out int NOT NULL CHECK (1..10000): the goods one made set lands, the recipe's hr_trade_recipes.out AT THE INSERT (the start,
--   in the transaction that took the inputs and the fee). Written only by the trigger hr_trade_job_terms (BEFORE INSERT); an UPDATE that
--   moves it raises HRJ22. Every insert path (the start, a self-check, a guard's fixture) gets the catalogue's count of that instant.
-- account_farm_plots.per_try int NOT NULL CHECK (1..10000): the crops one Press try of this crop is, AT THE PLANTING (the Farming job's set
--   of the crop's produce, 1 where no job presses it: 1123's rule). Written only by the trigger hr_farm_plot_terms (BEFORE INSERT, and an
--   UPDATE that puts a DIFFERENT crop in the row, which is a new planting); a regrow keeps it (the seed's terms for its whole life); an
--   UPDATE that moves it on the same crop raises HRF22.
-- hr_trade_job_close: credits sets x j.out (never re-reads hr_trade_recipes). One splice.
-- hr_farm_harvest: per_try = the plot's (never re-reads hr_trade_recipes). A crop the hero's bag does not hold, with the bag at its cap
--   (player_state.bank_cap, counted in kinds as hr_apply counts them): refused `bag_full` {cap, item}, the crop stays ripe, nothing moves.
--   RESTATED WHOLE (§2a; its chain was 2 anchored edits deep), the spliced image byte for byte. Every door that harvests (clear, replant,
--   tend) calls this body, so each refuses the same way.
-- hr_trade_job_start: after the price check, before anything is taken, under the account DEPOT key (the house's order: the hero, then the
--   depot, then the purse): the kinds the settle could open in Storage (the face, and every input a stop hands back) that Storage neither
--   holds nor a listing keeps room for; with too few spaces left (hr_storage_room_used + new > hr_storage_room_cap) refused `storage_full`
--   {need, used, cap}, nothing taken. Two splices. A retry of 1073 keeps this body (1073's keep block, by this file's TERMS-AT-START mark).
-- hr_farm_tend: a seed the bag does not hold, with the bag at its cap, is not bought; the plots it was for are not planted, each reported
--   {i, step 'plant', error 'bag_full'}; the bill charged is never more than the plan's. Two splices.
-- hr_farm_harvest_replant: the seed it would buy (none held in the bag or Storage) is not bought into a bag at its cap: replant
--   {ok false, error 'bag_full', seed}; the harvest before it stands. One splice.
-- Both trigger functions are SECURITY DEFINER (they read the catalogue whatever the writer may read) and reach no client role.
-- REFUSAL CODES NEW to these verbs: storage_full (trade_job), bag_full (farm_harvest and every door through it, the tend's plant step, the
--   replant's second half). Both read already (src/data/refusal-words.js).
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- The frozen terms are written inside the inserting transaction (the start holds the hero lock; the plant the hero and the account farm
-- locks), so a catalogue apply either commits before the insert (the new terms, quoted fresh) or after it (the old terms, kept). The room
-- check reads Storage and the listings under the account depot key, which every Storage writer takes (bank moves, materials, the job settle),
-- so no deposit races the count inside one start. A deposit AFTER the start can still use the space an emptied input stack freed (the
-- residual, S-27's bound: at most a job's own kinds over the room, one open job a hero, and the over-room Storage then refuses every new kind
-- until it is back under). The bag checks read the hero's bag under the hero's row lock (the harvest, tend and replant all hold it).
-- Keys are untouched: a replayed press answers its stored receipt; a refusal stores none, so the same key may press again after room is made.
--
-- ── EXPLOIT SURFACE DELTA ──────────────────────────────────────────────────
-- Narrower. A re-render of the trades catalogue can no longer pay an open job or a growing plot at its new rate (B-1 closed); a job, a
-- harvest and a seed buy can no longer open a stack past the room they land in (B-2, to the residual above). No client value reaches either
-- column (no client policy on either table; both written by triggers from server catalogues). No new grant: the two trigger functions run
-- as triggers and are executable by no client role (§4 asserts it).
--
-- ── COST (100x players) ────────────────────────────────────────────────────
-- Two int columns (4 bytes a job row, ~240,000 rows kept 30 days; 4 bytes a plot, 17 an account). One primary-key catalogue read a job
-- start and a planting (the trigger), one fewer a settle and a harvest. The room check: one count over the account's Storage and listings
-- a start (at most its room in rows), the bag check one count over the hero's bag (at most its cap). No index, no ledger row.
--
-- EDGE: none. CLIENT: none needed (each refusal already reads by its code). The start answer's `job` carries `out`.
-- REVERSIBLE: restate the five bodies from §0's pre pins (1110's close, 1073's start, 1123's harvest, 1017's tend, 2027-01-24's replant),
--   drop the two triggers and their functions, drop the two columns. No row moves value on the way back.
-- WIPE: nothing new to wipe (both columns live on rows the wipe already takes).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (the replayed chain through 1128), or this file's own
-- (a second apply).
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regclass('public.trade_jobs') is null or to_regclass('public.account_farm_plots') is null or to_regclass('public.hr_trade_recipes') is null
     or to_regclass('public.market_listings') is null
     or to_regprocedure('public.hr_storage_room_used(uuid)') is null or to_regprocedure('public.hr_storage_room_cap(uuid)') is null then
    raise exception 'PRECONDITION: trade_jobs (1073), account_farm_plots, hr_trade_recipes.out (1110) or the Storage room (2027-01-12) is missing'; end if;
  for v_r in select * from (values
    ('public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', '73adfa7537ea339f9df9b6f963b2c0d2', '018330d2346576a34c74f516033e8943'),
    ('public.hr_trade_job_start(integer,text,integer,bigint,uuid)', 'b2ae4d1b9c17fe7f53d7290356463b7b', 'eca168538585b5d1709233e4e4d50c8d'),
    ('public.hr_farm_harvest(integer,integer,uuid)', '6be89bbe82955bafb6d7e83d208d6c01', 'fafbe9c94386a55812af8010ca9da778'),
    ('public.hr_farm_tend(integer,text,bigint,uuid)', 'b936c3f0d3b90bdad748309ef5d24d99', 'abe878f95b28b8c5f06d0c0df3815f01'),
    ('public.hr_farm_harvest_replant(integer,integer,uuid)', '0c3d75876b7128bda2b70a258204586c', 'be9014739a71773f3340604ae820fc56')
  ) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-derive',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE TERMS, FROZEN AT THE DECISION (B-1) ───────────────────────────────
-- trade_jobs.out. A job row already there keeps what it was settled at (its result's `out`); an open one takes the catalogue's count of
-- this apply, the terms it would have settled on a moment later.
alter table public.trade_jobs add column if not exists out int;
update public.trade_jobs t
   set out = coalesce(nullif(t.result->>'out', '')::int, (select greatest(1, r.out) from public.hr_trade_recipes r where r.recipe = t.recipe), 1)
 where t.out is null;
alter table public.trade_jobs alter column out set not null;
do $mig$ begin
  if not exists (select 1 from pg_constraint where conname = 'trade_jobs_out_range' and conrelid = 'public.trade_jobs'::regclass) then
    alter table public.trade_jobs add constraint trade_jobs_out_range check (out between 1 and 10000); end if;
end $mig$;
comment on column public.trade_jobs.out is '1129-terms-at-start.sql: the goods one made set lands, hr_trade_recipes.out at the start (hr_trade_job_terms); the settle credits sets x this, never the catalogue at the settle.';

-- account_farm_plots.per_try. A plot growing at this apply was sown when one try was ONE crop (before 1123-farm-press-tries.sql, which
-- ships in the same release and applies just before this file): its terms are 1. Under-pay only, never mint.
alter table public.account_farm_plots add column if not exists per_try int;
update public.account_farm_plots set per_try = 1 where per_try is null;
alter table public.account_farm_plots alter column per_try set not null;
do $mig$ begin
  if not exists (select 1 from pg_constraint where conname = 'account_farm_plots_per_try_range' and conrelid = 'public.account_farm_plots'::regclass) then
    alter table public.account_farm_plots add constraint account_farm_plots_per_try_range check (per_try between 1 and 10000); end if;
end $mig$;
comment on column public.account_farm_plots.per_try is '1129-terms-at-start.sql: the crops one Press try of this crop is, the Farming job''s set at the planting (hr_farm_plot_terms); a regrow keeps it; the harvest pays tries x this.';

create or replace function public.hr_trade_job_terms()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- TERMS-AT-START (1129-terms-at-start.sql; Security B-1): a job's goods a set are the catalogue's AT ITS START, in the transaction that
  -- took its inputs and its fee. Every insert path gets them here; nothing may move them after. One good a set where the catalogue names
  -- none (1110's own rule; the start refuses an unknown recipe bad_recipe first, so only a probe row meets it).
  if tg_op = 'INSERT' then
    new.out := coalesce((select greatest(1, r.out) from public.hr_trade_recipes r where r.recipe = new.recipe), 1);
  elsif new.out is distinct from old.out then
    raise exception using errcode = 'HRJ22', message = 'trade job ' || old.id || ': its goods a set are its start''s (' || old.out || '), never '
      || coalesce(new.out::text, 'null');
  end if;
  return new;
end $fn$;
revoke all on function public.hr_trade_job_terms() from public, anon, authenticated, service_role;
drop trigger if exists hr_trade_job_terms on public.trade_jobs;
create trigger hr_trade_job_terms before insert or update of out on public.trade_jobs
  for each row execute function public.hr_trade_job_terms();

create or replace function public.hr_farm_plot_terms()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- TERMS-AT-START (1129-terms-at-start.sql; Security B-1): a plot's crops a try are its crop's AT THE PLANTING (1123's rule: the Farming
  -- job's set of the produce, one crop where no job presses it). A row whose crop changes is a new planting; a regrow keeps the seed's terms.
  if tg_op = 'INSERT' or new.crop_id is distinct from old.crop_id then
    new.per_try := coalesce((select max(r.out) from public.hr_crops c join public.hr_trade_recipes r on r.trade = 'farming' and r.face = c.prod_item
                              where c.crop_id = new.crop_id), 1);
  elsif new.per_try is distinct from old.per_try then
    raise exception using errcode = 'HRF22', message = 'farm plot ' || old.plot_idx || ': its crops a try are its planting''s (' || old.per_try
      || '), never ' || coalesce(new.per_try::text, 'null');
  end if;
  return new;
end $fn$;
revoke all on function public.hr_farm_plot_terms() from public, anon, authenticated, service_role;
drop trigger if exists hr_farm_plot_terms on public.account_farm_plots;
create trigger hr_farm_plot_terms before insert or update of crop_id, per_try on public.account_farm_plots
  for each row execute function public.hr_farm_plot_terms();

-- ── §2a THE HARVEST, RESTATED WHOLE (marker TERMS-AT-START; tests/patch-chain-guard.mjs: its chain was 2 anchored edits deep) ──
-- hr_farm_harvest: the body 1079-one-town-work-cut.sql restated, 1121-press-key-first.sql and 1123-farm-press-tries.sql spliced, and this
-- file's two B-1/B-2 edits (the try priced by the plot's per_try; a crop the bag does not hold refused bag_full at the cap), as ONE
-- body, byte for byte the spliced image (md5 fafbe9c94386a55812af8010ca9da778, §0's post pin): nothing it does moves. A retry restates
-- the same text (§0 refuses any third body). Its grants and owner are kept by `create or replace`.
create or replace function public.hr_farm_harvest(p_slot integer, p_plot_idx integer, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public as $fn$
-- hr_farm_harvest restated WHOLE by 2026-12-14-shared-farm.sql (SHARED-FARM) from the
-- 2026-12-03-daily-claims-cut.sql image: the plot is the ACCOUNT's; the crop, the XP
-- and the day budget are the acting hero's; the roll is the PLANT's; an extra plot
-- (index >= the account's cap) is gone after its harvest.
-- restated WHOLE again by 2027-03-22-dead-plot-deed.sql: the Scarecrow's term leaves the
-- farmYield perk (the plot buildings are cut: nothing could ever grant one, and its
-- catalogue row is gone). The Garden and the companion terms are unchanged.
declare
  v_uid    uuid := auth.uid();
  v_plot   public.account_farm_plots%rowtype;
  v_crop   public.hr_crops%rowtype;
  v_state  public.player_state%rowtype;
  v_grown_h numeric;
  v_seed   bigint;
  v_span   int;
  v_base   bigint;
  v_bonus  bigint;
  v_qty    bigint;
  v_xp     bigint;
  v_tries  bigint;   -- FARM-PRESS-TRIES (1123-farm-press-tries.sql): the Press tries this harvest grew
  v_per_try bigint;  -- and the crops one try is (the Farming job's set of this crop)
  v_withered boolean := false;
  v_regrew   boolean := false;
  v_extra    boolean;
  v_new_count int;
  v_garden_lv int;
  v_cached jsonb;
  v_budget jsonb;
  -- ONE-TOWN-WORK-CUT (1079-one-town-work-cut.sql): THE DAY'S FUSE ON THE COMPANY'S FARMING, an account's UTC day. NOT balance: the honest
  -- most is 278,460 (17 plots of the fastest crop at its best yield, watered without a break for 24 h, one harvest left ripe from the day
  -- before: MEASURED 2026-11-28, the fuse is 3.59x it), and tests/farm-company.mjs FC-FUSE measures it again from the catalogue each run and
  -- fails outside 2x to 10x. A company level 99 is 3,600,000.
  c_day_trade_xp constant bigint := 1000000;
  v_day_xp bigint;
begin
  if v_uid is null then return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  -- IDEMPOTENCY IS PER (KEY, INTENT, SLOT), NOT PER KEY (hr_intent_replay).
  select public.hr_intent_replay(v_uid, p_slot, p_idem, 'farm_harvest') into v_cached;
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection('farm_harvest', p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2), behind the key (PRESS-KEY-FIRST, 1121-press-key-first.sql):
  -- a press already decided answers; nothing new lands while a window is unpaid. It writes nothing to the character.
  declare v_settle jsonb := public.hr_settle_first_noted('farm_harvest', auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;

  if not public.hr_rpc_gate('farm_harvest') then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited'));
  end if;

  -- THE ACTING HERO'S ROW LOCK, THEN THE ACCOUNT FARM LOCK: two heroes harvesting one
  -- plot serialise here, and the second reads the plot after the first emptied it.
  select * into v_state from public.player_state
    where user_id = v_uid and slot = p_slot for update;
  if v_state.user_id is null then return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_farm_lock(v_uid);

  select * into v_plot from public.account_farm_plots
    where user_id = v_uid and plot_idx = p_plot_idx;
  if v_plot.crop_id is null then return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'empty_plot')); end if;
  select * into v_crop from public.hr_crops where crop_id = v_plot.crop_id;
  if v_crop.crop_id is null then return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_crop')); end if;

  -- READINESS: server clock, WATERED growth model. Effective growth can never
  -- exceed 2x elapsed, so watering accelerates but cannot mint.
  v_grown_h := public.hr_farm_growth_hours(v_plot.planted_at, v_plot.waterings, now());
  if v_grown_h < v_crop.base_hours then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'not_ready',
      'ready_at', now() + make_interval(secs => (v_crop.base_hours - v_grown_h) * 3600)));
  end if;

  -- SEEDED base yield roll, tied to this PLANT (its planter, its plot, its plant
  -- instant): which hero harvests cannot re-roll it, a regrow is a fresh roll, a
  -- harvest replay is identical. NOT Math.random.
  v_span := greatest(1, v_crop.yield_max - v_crop.yield_min + 1);
  v_seed := public.hr_seed(v_uid, v_plot.planted_by,
    'farm_harvest:' || p_plot_idx::text || ':' || (extract(epoch from v_plot.planted_at))::bigint::text);
  v_base := v_crop.yield_min + ((v_seed % v_span) + v_span) % v_span;

  -- FLAT farmYield PERK from the SERVER-owned stack: Garden rung (the account's) +
  -- the acting hero's equipped companion, priced from hr_farm_yield_perk. Whole
  -- crops; under-pay only.
  select coalesce(max(level) filter (where unlock_id = 'room:garden'), 0)::int
    into v_garden_lv from public.hr_unlock_levels(v_uid, p_slot);
  v_bonus :=
      coalesce((select farm_yield from public.hr_farm_yield_perk
                 where perk_key = 'garden:' || greatest(0, v_garden_lv)::text), 0)
    + coalesce((select farm_yield from public.hr_farm_yield_perk
                 where v_state.companion_equipped is not null
                   and perk_key = 'companion:' || v_state.companion_equipped), 0);

  -- FARM-PRESS-TRIES (1123-farm-press-tries.sql; the designer's one good in, a handful out, TRADE_LEVERS.perInput): a plot grows Press
  -- TRIES. The roll and the perk count tries; a try is the crops one Press try spends, the Farming job's set of this crop (the generated
  -- hr_trade_recipes row whose face it is: 146 Turnips), one crop where no job presses it.
  v_tries := v_base + greatest(0, v_bonus);
  -- TERMS-AT-START (1129-terms-at-start.sql; Security B-1): the crops a try are the PLANTING's, frozen on the plot when its seed went in
  -- (hr_farm_plot_terms), never the catalogue at the harvest
  v_per_try := v_plot.per_try;
  v_qty := v_tries * v_per_try;
  -- ONE-TOWN-WORK-CUT (1079-one-town-work-cut.sql): Farming is the company's trade on 09's table: one raw unit of work a TRY harvested (hr_trade_levers.crop_xp,
  -- src/core/trades.js cropXp; a Pull try's own work, so the XP an hour is the crop's of old), credited to company_trade_xp. It is no
  -- hero's XP, so the day budget counts none of it.
  v_xp  := (select l.crop_xp from public.hr_trade_levers l where l.id)::bigint * v_tries;

  -- Daily economy ceiling (NULL = within budget), the acting hero's. Perk is inside the clamp.
  v_budget := public.hr_day_budget_check(v_uid, p_slot, 0, 0, v_qty, 0);
  if v_budget is not null then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'day_budget', 'detail', v_budget));
  end if;
  -- A per-day clamp on anything rankable (CLAUDE.md 1). The old Farming was a hero's XP and answered to the budget above; the company's is
  -- no hero's, so it answers here: the account's own harvest rows of this UTC day (player_ledger_farm_harvest_idx), read under the account
  -- farm lock, so two heroes' harvests count each other. Refused, the crop stays ripe on its plot.
  select coalesce(sum((l.meta ->> 'trade_xp')::bigint), 0) into v_day_xp from public.player_ledger l
   where l.user_id = v_uid and l.kind = 'farm' and l.intent = 'farm_harvest' and l.at >= public.hr_utc_day_start(now());
  if v_day_xp + v_xp > c_day_trade_xp then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'day_budget', 'detail',
      jsonb_build_object('dim', 'trade_xp', 'used', v_day_xp, 'add', v_xp, 'limit', c_day_trade_xp, 'day', public.hr_utc_day_key(now()))));
  end if;

  -- TERMS-AT-START (1129-terms-at-start.sql; Security B-2): THE BAG'S ROOM, hr_apply's own fuse. A crop the bag does not hold takes a
  -- space, and a bag at its cap has none: refused, the crop stays ripe on its plot and nothing moves.
  if not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = v_crop.prod_item)
     and (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot) >= v_state.bank_cap then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_state.bank_cap,
      'item', v_crop.prod_item));
  end if;
  insert into public.player_inventory as inv (user_id, slot, item_id, qty)
    values (v_uid, p_slot, v_crop.prod_item, v_qty)
    on conflict (user_id, slot, item_id) do update set qty = inv.qty + excluded.qty;
  -- the company's XP row last (1073's lock order: ... the purse -> company_trade_xp rows), never read-modify-write
  insert into public.company_trade_xp as x (user_id, trade_id, xp) values (v_uid, 'farming', v_xp)
    on conflict (user_id, trade_id) do update set xp = x.xp + excluded.xp;

  -- AN EXTRA PLOT (past the account's cap: the 2026-12-14 fold kept every crop) is
  -- gone after its harvest. Otherwise the FINITE-PERENNIAL rule: regrow_limit =
  -- regrows one seed buys, regrow_limit+1 total harvests, 0 = no limit.
  v_extra := p_plot_idx >= public.hr_farm_plot_cap(v_uid);
  if v_extra then
    delete from public.account_farm_plots where user_id = v_uid and plot_idx = p_plot_idx;
  elsif v_crop.regrows then
    v_new_count := v_plot.regrow_count + 1;
    if v_crop.regrow_limit > 0 and v_new_count > v_crop.regrow_limit then
      delete from public.account_farm_plots where user_id = v_uid and plot_idx = p_plot_idx;
      v_withered := true;
    else
      update public.account_farm_plots
        set planted_at = now(), waterings = '{}', regrow_count = v_new_count
        where user_id = v_uid and plot_idx = p_plot_idx;
      v_regrew := true;
    end if;
  else
    delete from public.account_farm_plots where user_id = v_uid and plot_idx = p_plot_idx;
  end if;

  -- THE LIFETIME HARVEST COUNT, the acting hero's.
  insert into public.player_progress (user_id, slot, kind, key, value, period_key, state)
    values (v_uid, p_slot, 'stat', 'ev:harvest', v_qty, '', 'active')
    on conflict (user_id, slot, kind, key, period_key)
      do update set value = public.player_progress.value + excluded.value,
                    state = 'active', updated_at = now();

  update public.player_state set version = version + 1, updated_at = now()
    where user_id = v_uid and slot = p_slot;

  insert into public.player_ledger
    (user_id, slot, kind, intent, item_id, qty, skill_id, xp, qty_in, xp_in, meta)
    values (v_uid, p_slot, 'farm', 'farm_harvest', v_crop.prod_item, v_qty, null, null,
            v_qty, null, jsonb_build_object('crop', v_plot.crop_id, 'plot', p_plot_idx, 'trade', 'farming', 'trade_xp', v_xp,
                                            'base', v_base, 'perk', v_bonus, 'tries', v_tries, 'per_try', v_per_try,
                                            'regrew', v_regrew, 'withered', v_withered,
                                            'regrow_count', v_plot.regrow_count,
                                            'planted_by', v_plot.planted_by, 'extra', v_extra,
                                            'field', 'account'));

  v_cached := jsonb_build_object('ok', true, 'plot', p_plot_idx, 'crop', v_plot.crop_id,
    'produce', v_crop.prod_item, 'qty', v_qty, 'tries', v_tries, 'base', v_base, 'perk', v_bonus, 'xp', v_xp,
    'regrew', v_regrew, 'withered', v_withered, 'planted_by', v_plot.planted_by, 'extra', v_extra,
    'regrows_left', case when v_crop.regrows and v_crop.regrow_limit > 0 and not v_extra
                         then greatest(0, v_crop.regrow_limit - (v_plot.regrow_count + 1))
                         else null end);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, 'farm_harvest', v_cached, now())
    on conflict (user_id, intent_id) do nothing;
  return v_cached;
end $fn$;

-- ── §2 THE SPLICES (marker TERMS-AT-START; one anchor each) ──────────────────
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- B-1: the settle credits the job's own terms
    (1, 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)',
     $a$  /* A SET'S GOODS (MEAL-SET-KIT): the recipe's own count, 1 where the catalogue names none */
  v_out := greatest(1, coalesce((select r.out from public.hr_trade_recipes r where r.recipe = j.recipe), 1));
$a$,
     $b$  /* A SET'S GOODS (MEAL-SET-KIT), AS THE START FROZE THEM (TERMS-AT-START, 1129-terms-at-start.sql; Security B-1): the job's own `out`,
     written when its inputs and fee were taken (hr_trade_job_terms), never the catalogue at the settle */
  v_out := j.out;
$b$),
    -- B-2: the start decides the Storage room its settle will need
    (4, 'public.hr_trade_job_start(integer,text,integer,bigint,uuid)',
     $a$  v_fee bigint; v_n bigint;
$a$,
     $b$  v_fee bigint; v_n bigint;
  v_room bigint;   -- TERMS-AT-START (1129-terms-at-start.sql): the Storage spaces the settle could open
$b$),
    (5, 'public.hr_trade_job_start(integer,text,integer,bigint,uuid)',
     $a$  v_kind := case when v_q->>'stage' = 'gather' then 'gather' else 'craft' end;
$a$,
     $b$  /* TERMS-AT-START (1129-terms-at-start.sql; Security B-2): THE ROOM THE SETTLE WILL NEED, decided here, before anything is taken. The
     settle credits the face's Plain goods and every returned or unattempted set's inputs to the account's Storage; a kind Storage does not
     hold, and no listing keeps room for, takes a space there. Under the account DEPOT key (the house's order: the hero, the depot, the
     purse), so no deposit races the count. */
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  select count(*) into v_room
    from (select v_q->>'face' as item union select ik from jsonb_object_keys(coalesce(v_q->'inputs', '{}'::jsonb)) ik) w
   where not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = w.item)
     and not exists (select 1 from public.market_listings ml where ml.user_id = v_uid and ml.item_id = w.item);
  if v_room > 0 and public.hr_storage_room_used(v_uid) + v_room > public.hr_storage_room_cap(v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'storage_full', 'need', v_room,
             'used', public.hr_storage_room_used(v_uid), 'cap', public.hr_storage_room_cap(v_uid))); end if;
  v_kind := case when v_q->>'stage' = 'gather' then 'gather' else 'craft' end;
$b$),
    -- B-2: a tend buys no seed into a full bag
    (6, 'public.hr_farm_tend(integer,text,bigint,uuid)',
     $a$  v_failed    jsonb := '[]'::jsonb;
$a$,
     $b$  v_failed    jsonb := '[]'::jsonb;
  v_drop      jsonb;                    -- TERMS-AT-START (1129-terms-at-start.sql): plantings a full bag cannot take the seeds of
$b$),
    (7, 'public.hr_farm_tend(integer,text,bigint,uuid)',
     $a$    continue when v_buy <= 0;
$a$,
     $b$    continue when v_buy <= 0;
    -- TERMS-AT-START (1129-terms-at-start.sql; Security B-2): bought seeds land in the bag, so a seed it does not hold needs a space. A bag
    -- at its cap buys none: the plantings those seeds were for (the last ones of that seed) stay empty, each said once as a plant refused
    -- bag_full, and the bill is never more than the plan's.
    if not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = r.seed)
       and (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot)
           >= (select s.bank_cap from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then
      select coalesce(jsonb_agg(d.p), '[]'::jsonb) into v_drop
        from (select p from jsonb_array_elements(v_sow) p join public.hr_crops c on c.crop_id = p ->> 'crop'
               where c.seed_item = r.seed order by (p ->> 'i')::int desc limit v_buy) d;
      select coalesce(jsonb_agg(p order by (p ->> 'i')::int), '[]'::jsonb) into v_sow
        from jsonb_array_elements(v_sow) p where not (v_drop @> jsonb_build_array(p));
      select v_failed || coalesce(jsonb_agg(jsonb_build_object('i', (p ->> 'i')::int, 'step', 'plant', 'error', 'bag_full') order by (p ->> 'i')::int), '[]'::jsonb),
             v_skip || coalesce(array_agg((p ->> 'i')::int), '{}'::int[])
        into v_failed, v_skip from jsonb_array_elements(v_drop) p;
      continue;
    end if;
$b$),
    -- B-2: a replant buys no seed into a full bag
    (8, 'public.hr_farm_harvest_replant(integer,integer,uuid)',
     $a$        v_rep := jsonb_build_object('ok', false, 'error', 'no_seed_for_sale', 'seed', v_seed);
      else
$a$,
     $b$        v_rep := jsonb_build_object('ok', false, 'error', 'no_seed_for_sale', 'seed', v_seed);
      -- TERMS-AT-START (1129-terms-at-start.sql; Security B-2): the bought seed lands in the bag; neither the bag nor Storage holds one here,
      -- so it needs a space, and a bag at its cap buys none
      elsif (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot)
            >= (select s.bank_cap from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then
        v_rep := jsonb_build_object('ok', false, 'error', 'bag_full', 'seed', v_seed);
      else
$b$)
  ) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement (one whose anchor is gone, or one that keeps its anchor's text)
    if (v_n = 0 or strpos(v_r.repl, v_r.find) > 0) and strpos(v_def, v_r.repl) > 0 then continue; end if;
    if v_n <> 1 then raise exception 'TERMS-AT-START splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE PINS AND THE GRANTS: each body landed on its post pin; the trigger functions reach no client role; the verbs' grants unmoved;
--     both columns NOT NULL with their range; both triggers installed.
-- (b) ★ B-1, A JOB: a Cook Shrimp job of two sets starts at the catalogue's 146 a set; the catalogue's `out` moves x10 under the open job
--     (a re-render applied); the settle lands made sets x 146, the result says out 146, and moving the job's own `out` is refused HRJ22.
-- (c) ★ B-1, A PLOT: a turnip sown by hr_farm_plant at 146 a try; the catalogue moves x10 under the growing plot; the harvest pays tries x
--     146, the journal's per_try 146; moving the plot's per_try on the same crop is refused HRF22, a new crop in the row takes its own.
-- (d) ★ B-2, THE BAG: a bag at its cap without turnips; a ripe turnip plot's harvest is refused bag_full, the plot still there, the bag at
--     its cap; one stack freed, the harvest lands.
-- (e) ★ B-2, STORAGE: Storage filled to its room with kinds no job touches; a Catch Shrimp start (its face not held) is refused
--     storage_full and moves nothing; one space freed, the same press starts.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000c5e01129';
  k   constant text := '000000c0-0000-4000-b000-0000c5e0';
  v jsonb; v_job public.trade_jobs%rowtype; v_roll jsonb; v_ms bigint; v_fee bigint; v_g bigint; v_bank bigint; v_snap text; v_cap int;
  v_n int; v_ok boolean;
begin
  -- (a)
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)'::regprocedure) is distinct from '018330d2346576a34c74f516033e8943'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_trade_job_start(integer,text,integer,bigint,uuid)'::regprocedure) is distinct from 'eca168538585b5d1709233e4e4d50c8d'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_farm_harvest(integer,integer,uuid)'::regprocedure) is distinct from 'fafbe9c94386a55812af8010ca9da778'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_farm_tend(integer,text,bigint,uuid)'::regprocedure) is distinct from 'abe878f95b28b8c5f06d0c0df3815f01'
     or (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_farm_harvest_replant(integer,integer,uuid)'::regprocedure) is distinct from 'be9014739a71773f3340604ae820fc56' then
    raise exception 'terms-at-start §4(a): a body did not land on its post pin'; end if;
  foreach v_snap in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_snap, 'public.hr_trade_job_terms()', 'execute') or has_function_privilege(v_snap, 'public.hr_farm_plot_terms()', 'execute')
       or has_function_privilege(v_snap, 'public.hr_trade_job_close(uuid,integer,timestamp with time zone,boolean)', 'execute') then
      raise exception 'terms-at-start §4(a): % reaches a trigger or the settle', v_snap; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_trade_job_start(integer,text,integer,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_farm_harvest(integer,integer,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_farm_tend(integer,text,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_farm_harvest_replant(integer,integer,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_trade_job_start(integer,text,integer,bigint,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_farm_harvest(integer,integer,uuid)', 'execute') then
    raise exception 'terms-at-start §4(a): a verb''s grants moved'; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public'
               and ((table_name = 'trade_jobs' and column_name = 'out') or (table_name = 'account_farm_plots' and column_name = 'per_try'))
               and is_nullable <> 'NO')
     or (select count(*) from information_schema.columns where table_schema = 'public'
          and ((table_name = 'trade_jobs' and column_name = 'out') or (table_name = 'account_farm_plots' and column_name = 'per_try'))) <> 2
     or (select count(*) from pg_trigger where not tgisinternal and tgname in ('hr_trade_job_terms', 'hr_farm_plot_terms')) <> 2 then
    raise exception 'terms-at-start §4(a): a column or a trigger is not as written'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Terms') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'terms-at-start §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'terms-at-start §4-harness: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    delete from public.player_inventory where user_id = c_u and slot = 0 and item_id in ('shrimp', 'cooked_shrimp', 'turnip', 'turnip_seed');
    delete from public.account_bank where user_id = c_u and item_id in ('shrimp', 'cooked_shrimp', 'turnip', 'turnip_seed');
    insert into public.account_wallet as w (user_id, gold) values (c_u, 100000000)
      on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();

    -- (b) B-1, A JOB
    insert into public.account_bank (user_id, item_id, qty)
      values (c_u, 'shrimp', 2 * (select (inputs->>'shrimp')::bigint from public.hr_trade_recipes where recipe = 'meal_b0'));
    v_fee := public.hr_trade_job_fee('meal', 0, 2);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_start(0, 'meal_b0', 2, v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'terms-at-start §4(b)-harness: two Cook Shrimp sets answered %', v - 'envelope'; end if;
    select * into v_job from public.trade_jobs where user_id = c_u and slot = 0 and settled_at is null;
    if v_job.out is distinct from 146 or (v->'job'->>'out')::int is distinct from 146 then
      raise exception 'terms-at-start §4(b): the job froze % goods a set (answer %), not the catalogue''s 146', v_job.out, v->'job'->'out'; end if;
    update public.hr_trade_recipes set out = out * 10 where recipe = 'meal_b0';   -- a re-render applied under the open job
    v_ms := floor(extract(epoch from (v_job.ends_at - v_job.started_at)) * 1000)::bigint;
    update public.trade_jobs set started_at = started_at - v_ms * interval '1 millisecond' - interval '1 minute',
                                 ends_at = ends_at - v_ms * interval '1 millisecond' - interval '1 minute' where id = v_job.id;
    select * into v_job from public.trade_jobs where id = v_job.id;
    v_roll := public.hr_trade_roll(v_job.kind, v_job.rung, v_job.level, false, 0, 1000, v_job.count, v_ms, v_job.seed);
    v := public.hr_trade_job_close(c_u, 0, now(), false);
    v_bank := coalesce((select qty from public.account_bank where user_id = c_u and item_id = 'cooked_shrimp'), 0);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'out')::int <> 146 or (v->>'plain')::bigint <> (v_roll->>'plain')::bigint * 146
       or v_bank <> (v_roll->>'plain')::bigint * 146 or (v_roll->>'plain')::bigint < 1 then
      raise exception 'terms-at-start §4(b): under a moved catalogue the settle answered % with % Cooked Shrimp in Storage (roll %)', v, v_bank, v_roll; end if;
    v_ok := false;
    begin
      update public.trade_jobs set out = 1460 where id = v_job.id;
    exception when sqlstate 'HRJ22' then v_ok := true;
    end;
    if not v_ok then raise exception 'terms-at-start §4(b): a job''s goods a set moved after its start'; end if;
    update public.hr_trade_recipes set out = out / 10 where recipe = 'meal_b0';

    -- (c) B-1, A PLOT
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, 'turnip_seed', 1);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_farm_plant(0, 0, 'turnip', (k || '1129')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'terms-at-start §4(c)-harness: the planting answered %', v; end if;
    if (select per_try from public.account_farm_plots where user_id = c_u and plot_idx = 0) is distinct from 146 then
      raise exception 'terms-at-start §4(c): a turnip planting froze % crops a try, not 146', (select per_try from public.account_farm_plots where user_id = c_u and plot_idx = 0); end if;
    update public.hr_trade_recipes set out = out * 10 where trade = 'farming' and face = 'turnip';   -- a re-render applied under the growing plot
    update public.account_farm_plots set planted_at = now() - interval '2000 hours' where user_id = c_u and plot_idx = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_farm_harvest(0, 0, (k || '1130')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'qty')::bigint <> (v->>'tries')::bigint * 146 or (v->>'tries')::bigint < 1
       or (select (meta->>'per_try')::int from public.player_ledger where user_id = c_u and intent = 'farm_harvest' order by at desc limit 1) is distinct from 146 then
      raise exception 'terms-at-start §4(c): under a moved catalogue the harvest answered % (want tries x 146)', v; end if;
    update public.hr_trade_recipes set out = out / 10 where trade = 'farming' and face = 'turnip';
    insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by)
      values (c_u, 1, 'turnip', now(), '{}', 0, 0);
    v_ok := false;
    begin
      update public.account_farm_plots set per_try = 1460 where user_id = c_u and plot_idx = 1;
    exception when sqlstate 'HRF22' then v_ok := true;
    end;
    update public.account_farm_plots set crop_id = 'wheat' where user_id = c_u and plot_idx = 1;
    if not v_ok or (select per_try from public.account_farm_plots where user_id = c_u and plot_idx = 1) is distinct from 1 then
      raise exception 'terms-at-start §4(c): a plot''s terms moved on its crop (%), or a new crop kept the old (%)', v_ok,
        (select per_try from public.account_farm_plots where user_id = c_u and plot_idx = 1); end if;
    delete from public.account_farm_plots where user_id = c_u and plot_idx = 1;

    -- (d) B-2, THE BAG: at its cap, without turnips
    select bank_cap into v_cap from public.player_state where user_id = c_u and slot = 0;
    delete from public.player_inventory where user_id = c_u and slot = 0 and item_id = 'turnip';
    insert into public.player_inventory (user_id, slot, item_id, qty)
      select c_u, 0, i.item_id, 1 from public.hr_items i
       where i.item_id <> 'turnip' and not exists (select 1 from public.player_inventory p where p.user_id = c_u and p.slot = 0 and p.item_id = i.item_id)
       order by i.item_id limit greatest(0, v_cap - (select count(*) from public.player_inventory where user_id = c_u and slot = 0));
    if (select count(*) from public.player_inventory where user_id = c_u and slot = 0) <> v_cap then
      raise exception 'terms-at-start §4(d)-harness: the bag holds % of %', (select count(*) from public.player_inventory where user_id = c_u and slot = 0), v_cap; end if;
    insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, waterings, regrow_count, planted_by)
      values (c_u, 0, 'turnip', now() - interval '2000 hours', '{}', 0, 0);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_farm_harvest(0, 0, (k || '1131')::uuid);
    if v->>'error' is distinct from 'bag_full' or (v->>'cap')::int <> v_cap
       or not exists (select 1 from public.account_farm_plots where user_id = c_u and plot_idx = 0)
       or (select count(*) from public.player_inventory where user_id = c_u and slot = 0) <> v_cap then
      raise exception 'terms-at-start §4(d): a bag at its cap answered % to a crop it does not hold', v; end if;
    delete from public.player_inventory where user_id = c_u and slot = 0
       and item_id = (select p.item_id from public.player_inventory p where p.user_id = c_u and p.slot = 0 order by p.item_id limit 1);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_farm_harvest(0, 0, (k || '1132')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.player_inventory where user_id = c_u and slot = 0) <> v_cap then
      raise exception 'terms-at-start §4(d): one space free, the harvest answered %', v; end if;

    -- (e) B-2, STORAGE: filled to its room with kinds no job touches
    delete from public.account_bank where user_id = c_u and item_id = 'shrimp';
    insert into public.account_bank (user_id, item_id, qty)
      select c_u, i.item_id, 1 from public.hr_items i
       where i.item_id not in (select face from public.hr_trade_recipes)
         and i.item_id not in (select e.key from public.hr_trade_recipes r, jsonb_object_keys(r.inputs) e(key))
         and not exists (select 1 from public.account_bank b where b.user_id = c_u and b.item_id = i.item_id)
       order by i.item_id limit greatest(0, public.hr_storage_room_cap(c_u) - public.hr_storage_room_used(c_u));
    if public.hr_storage_room_used(c_u) <> public.hr_storage_room_cap(c_u) then
      raise exception 'terms-at-start §4(e)-harness: Storage holds % of %', public.hr_storage_room_used(c_u), public.hr_storage_room_cap(c_u); end if;
    update public.player_state set work_day = null, work_ms = 0 where user_id = c_u and slot = 0;
    v_fee := public.hr_trade_job_fee('fish', 0, 1);
    v_snap := (select jsonb_build_array((select gold from public.account_wallet where user_id = c_u),
                 (select count(*) from public.account_bank where user_id = c_u), (select count(*) from public.trade_jobs where user_id = c_u))::text);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_start(0, 'fish_b0', 1, v_fee, gen_random_uuid());
    if v->>'error' is distinct from 'storage_full' or (v->>'need')::int <> 1
       or v_snap <> (select jsonb_build_array((select gold from public.account_wallet where user_id = c_u),
                       (select count(*) from public.account_bank where user_id = c_u), (select count(*) from public.trade_jobs where user_id = c_u))::text) then
      raise exception 'terms-at-start §4(e): a full Storage answered % to a job whose face it does not hold (or something moved)', v - 'envelope'; end if;
    delete from public.account_bank where user_id = c_u
       and item_id = (select b.item_id from public.account_bank b where b.user_id = c_u order by b.item_id limit 1);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_trade_job_start(0, 'fish_b0', 1, v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then
      raise exception 'terms-at-start §4(e): one space free, the start answered %', v - 'envelope'; end if;

    raise exception using errcode = 'HR129', message = 'terms-at-start §4 complete - rolling back';
  exception when sqlstate 'HR129' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.account_farm_plots where user_id = c_u) or exists (select 1 from public.trade_jobs where user_id = c_u) then
    raise exception 'terms-at-start §4: a probe row outlived the check'; end if;
  raise notice 'terms-at-start: a job and a plot pay their start''s terms; a start, a harvest and a seed buy refuse past the room; all green';
end $chk$;
