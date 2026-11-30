-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1097-charge-sheaf.sql — A STORE CHARGE SELLS A SHEAF OF 2: one whole-gold buy of a store arrow or rune row gives
--   two shots or casts, and the one not yet spent rides the hunt (lane/charge-sheaf, systems-engineer, 2026-11-30; the game designer's
--   ruling, CONFLICTS 2026-11-29 lane/lone-ranged and docs/design/redesign/12-targets.md 8.9.1; lever econ.charge-sheaf).
--
-- STATUS: supabase/migration-notes/1097-charge-sheaf.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, and after
--   1069-gear-phase-b-hunt-sessions-catalogue.generated.sql (hr_hunt_basic_supplies.sheaf) and 1062-store-step.sql (the two bodies it
--   splices, restated whole there); §0 refuses without them. Applied as ONE transaction by the apply tool; never begin/commit here. Ends
--   with its §4 self-check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): a money surface (docs/design/redesign/13-security-list.md S-42).
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- A lone bow looses a shot a swing, about 2,800 an hour, and every store charge already sits on its whole-gold floor (an arrow 1, a scored
-- rune 2) at every step, so no price dial could move the line: arrows were 0.31 to 0.32 of a lone bow's pay and its whole kit 0.48 to
-- 0.52 (supply-bands, MID, Steady). The designer ruled the store counts a use differently instead: one buy, a sheaf of shots. The price
-- stays whole gold and every floor stands (hr_store_price and its catalogue do not move), so buy-then-vendor still loses.
--
-- ── THE RULE (src/core/action-rules.js THE SHEAF is the spec; src/data/supply-basics.js CHARGE_SHEAF, sheafOf) ──────────────────
--   One buy of store row R gives R's catalogue `sheaf` uses (hr_hunt_basic_supplies.sheaf: 2 on every arrow, bolt and rune row, 1 on a
--   meal or a drink). The uses not yet spent ride the hero's session (hunt_session_tally.carry: row -> uses in hand) and are spent before
--   the next buy, free. None outlives its hunt (a new session starts with none) and none can be sold: a carried use is not an item.
--   Cut-invariant (TICK-1): the engine starts each window from the stored carry (the member read hands it) and proposes the carry it ends
--   with, so a watched hunt's 30 s windows and a closed hunt's 90 s windows buy exactly the same.
--   THE PROOF, per row, every settle (hr_charge_carry): with c0 the stored carry, P this window's buys (the bill's `buys`, unchanged) and
--   c1 the proposed carry, the window's store uses are U = c0 + sheaf x P - c1. Refused `bad_carry` unless U >= 0 (nothing carried that
--   was not bought or held), and, when it bought (P > 0), c1 < sheaf (no buy while a use was in hand: the buys are the fewest that
--   cover U). A window with no buy may hold or spend down its carry (a sheaf lowered mid-hunt spends what it holds). The stored carry is
--   this c1, proved; the bill is still P x hr_store_price at the buyer's step (1062), and the per-window uses bound reads U (a carried
--   use is a use: it counts against the swing and the lane exactly as a bought one did).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- NEW COLUMN  hunt_session_tally.carry jsonb not null default '{}' (an object), written only by hr_hunt_apply_member, in its one tally
--             write (MEMBER-WRITE-ONCE: no new row write).
-- NEW (internal, SECURITY DEFINER, no grant)  hr_charge_carry(p_c0 jsonb, p_buys jsonb, p_carry jsonb) -> jsonb: the window's store
--             uses a kind ({ heal, mana, ammo }), or raises HR000 bad_carry naming the row.
-- SPLICED (marker CHARGE-SHEAF, one anchor each)
--   hr_hunt_apply_member   (1) its locals; (2) `carry` is the member's own key, never the session half's; (3) `carry`'s shape (an object of
--                          at most 20 row ids, each a whole 1..999999999); (4) THE PROOF before the per-window uses bound, which reads
--                          the store's USES (it read the buys); (5) the tally write stores the proved carry, and runs when the carry moved
--   hr_hunt_member_read    (1) each `basics` row carries its `sheaf`; (2) `carry`, the session's stored carry
-- ERRORS: bad_carry (new, edge-only: no client verb reaches it).
--
-- ── WHAT CROSSES TO ANOTHER PLAYER (CLAUDE.md §1) ─────────────────────────────
-- Nothing. A carry is one hero's own session row, spent only by its own settle, never sold, traded or ranked.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The carry is read and written under the settle's own locks (hr_hunt_apply_instance holds the instance; hr_hunt_lock the character),
-- in the same statement order as the bill. A replayed intent returns before it (hr_apply's replay), so a carry is never proved twice. A
-- settle that raced another is refused session_moved before any member lands. A second apply finds both post images (§0) and every
-- splice's replacement in place, and moves nothing; §4 rolls its probes back. The STAGED files before it that pin either body (1046,
-- 1053-hunt-report, 1056, 1062) accept this file's images, so the staged tail's second apply is byte-identical.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No new verb, grant or client value. The edge's one new claim (a carry) is proved against the server's stored carry and catalogue and
-- can only lower the next window's bill by uses it really bought: a forged carry larger than was bought (U < 0) or a buy beside a held
-- use (c1 >= sheaf) is refused whole. The gold any window can save is at most one sheaf's rest a row (a carried use is free), and the
-- uses bound now counts carried uses too, so a window cannot spend more shots than its swings and casts allow. A carry has no value
-- outside its own hunt: never refunded, sold or moved to another session.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- One column on an existing per-session row, written in the tally's existing write (a window that only spent a carried use without an
-- analyzer, a bill or an event adds that write). One PK read of the tally and one small aggregate over the window's store rows a settle
-- (at most 20 + 20 keys against a 48-row catalogue). The member read adds one PK read and one integer a store row.
--
-- EDGE: src/data/supply-basics.js, src/core/action-rules.js and hunt/abilities.js, hr-accrue/hunt-settle.js and accrue-hunt.js ride the
--   hr-accrue bundle, so pack-edge --hash moves. Edge first: the release's one deploy lands before this file applies. The new engine reads
--   a sheaf and a carry only from this file's member read; before it, every row reads sheaf 1, nothing is carried and no `carry` key is
--   ever proposed, so it bills as today. An engine without the sheaf against this file would bill every use as a buy and its windows
--   would read twice their uses (refused too_many_uses on a bow), hence edge first.
--
-- REVERSIBLE: restate both bodies from 1062-store-step.sql's images (§0 pins them), drop hr_charge_carry and the column.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (1062-store-step.sql's, the replayed chain on
-- set/v0.2.144), or its own (a second apply).
do $mig$
declare v_r record; v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_hunt_basic_supplies' and column_name = 'sheaf') then
    raise exception 'PRECONDITION: apply 1069-gear-phase-b-hunt-sessions-catalogue.generated.sql first (hr_hunt_basic_supplies.sheaf)'; end if;
  if to_regprocedure('public.hr_store_step(uuid,uuid,integer)') is null or to_regclass('public.hunt_session_tally') is null then
    raise exception 'PRECONDITION: apply 1062-store-step.sql first'; end if;
  for v_r in select * from (values
    ('public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', 'e3d169248d2c291574fd4d3fcd148a3f', 'a4bfea7ba9912c9b9f221b533ff445eb'),
    ('public.hr_hunt_member_read(public.hunt_sessions)', '8cf75f1bce69a3273f3490e52650354c', '2ce6dea7e582e6786eaa37870569f4ed')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin',
        v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE CARRY: the uses a hero holds of its hunt's store rows ─────────────
alter table public.hunt_session_tally add column if not exists carry jsonb not null default '{}'::jsonb check (jsonb_typeof(carry) = 'object');
comment on column public.hunt_session_tally.carry is '1097-charge-sheaf.sql: THE SHEAF''s store uses in hand (row -> count), bought and not yet spent; proved and written only by hr_hunt_apply_member (hr_charge_carry). Never sold, refunded or carried to another session.';

-- ── §2 THE PROOF (internal) ──────────────────────────────────────────────────
create or replace function public.hr_charge_carry(p_c0 jsonb, p_buys jsonb, p_carry jsonb)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_use jsonb; v_bad text;
begin
  -- CHARGE-SHEAF (1097-charge-sheaf.sql; src/core/action-rules.js THE SHEAF): per store row, the window's uses are U = c0 + sheaf x P - c1
  -- (c0 the stored carry, P the window's buys, c1 the proposed carry). Refused unless U >= 0 and, when it bought, c1 < sheaf; a row of no
  -- catalogue is refused. A stored carry of a row the catalogue no longer holds is let go, as the engine lets it go (action-rules.js
  -- carryTable). Answers U summed by the row's kind: what the per-window uses bound reads.
  select coalesce(jsonb_object_agg(u.kind, u.n) filter (where u.kind is not null), '{}'::jsonb), min(u.bad)
    into v_use, v_bad
    from (select c.kind, sum(c.used) as n, min(c.bad) as bad
            from (select q.kind, x.c0 + q.sheaf * x.p - x.c1 as used,
                         case when q.basic_id is null or x.c1 > x.c0 + q.sheaf * x.p or (x.p > 0 and x.c1 >= q.sheaf) then x.id end as bad
                    from (select k.id, coalesce((p_c0->>k.id)::bigint, 0) as c0, coalesce((p_buys->>k.id)::bigint, 0) as p,
                                 coalesce((p_carry->>k.id)::bigint, 0) as c1
                            from (select jsonb_object_keys(coalesce(p_buys, '{}'::jsonb))
                                  union select jsonb_object_keys(coalesce(p_carry, '{}'::jsonb))
                                  union select o.key from jsonb_each(coalesce(p_c0, '{}'::jsonb)) o
                                         where exists (select 1 from public.hr_hunt_basic_supplies b where b.basic_id = o.key)) k(id)) x
                    left join public.hr_hunt_basic_supplies q on q.basic_id = x.id) c
           group by c.kind) u;
  if v_bad is not null then
    perform public.hr_reject('bad_carry', jsonb_build_object('item', v_bad, 'carried', p_c0->v_bad, 'bought', p_buys->v_bad, 'left', p_carry->v_bad));
  end if;
  return v_use;
end $fn$;
comment on function public.hr_charge_carry(jsonb, jsonb, jsonb) is '1097-charge-sheaf.sql: THE SHEAF proved for one member''s settle window: the store uses a kind, or HR000 bad_carry. Internal (hr_hunt_apply_member).';
do $mig$
declare v_role text;
begin
  revoke execute on function public.hr_charge_carry(jsonb, jsonb, jsonb) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function public.hr_charge_carry(jsonb, jsonb, jsonb) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §3 THE SPLICES (marker CHARGE-SHEAF; one anchor each) ────────────────────
-- Each anchor and its replacement are dollar-quoted, so the text a body holds after the splice is written here verbatim. A second apply
-- finds every replacement already in place and the anchor gone (its post pin, §0), and moves nothing.
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- (1) the member commit's locals
    (1, 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
     $a$  v_sstep int;  -- STORE-STEP (1062-store-step.sql): the step this window's store uses are priced at (hr_store_step)
  v_dmax bigint; v_pass bigint;  -- DENSITY-BOUNDS: the catalogue's ceiling on any pick; what the ground presents at once
$a$,
     $b$  v_sstep int;  -- STORE-STEP (1062-store-step.sql): the step this window's store uses are priced at (hr_store_step)
  v_c0 jsonb; v_carry jsonb; v_suse jsonb;  -- CHARGE-SHEAF (1097-charge-sheaf.sql): the stored carry, the proposed one, the store's uses a kind
  v_dmax bigint; v_pass bigint;  -- DENSITY-BOUNDS: the catalogue's ceiling on any pick; what the ground presents at once
$b$),
    -- (2) `carry` is the member's own claim (proved in (5b)), never the session half's
    (2, 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
     $a$  v_hunt := p_hunt - 'death_xp' - 'stamina' - 'buys' - 'cover' - 'unit_id' - 'tick_ms' - 'xp_event' - 'tower';
$a$,
     $b$  -- CHARGE-SHEAF (1097-charge-sheaf.sql): `carry` is this member's own (THE SHEAF, proved below), never the session half's.
  v_hunt := p_hunt - 'death_xp' - 'stamina' - 'buys' - 'cover' - 'unit_id' - 'tick_ms' - 'xp_event' - 'tower' - 'carry';
$b$),
    -- (3) its shape
    (3, 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
     $a$    perform public.hr_reject('bad_cover'); end if;
  -- (2e) THE HERO'S UNIT and the analyzer tally, shape only.
$a$,
     $b$    perform public.hr_reject('bad_cover'); end if;
  -- CHARGE-SHEAF (1097-charge-sheaf.sql): THE SHEAF's uses still in hand at the window's end, shape only (proved in (5b)); none said, none.
  v_carry := coalesce(p_hunt->'carry', '{}'::jsonb);
  if jsonb_typeof(v_carry) <> 'object' or (select count(*) from jsonb_object_keys(v_carry)) > 20
     or exists (select 1 from jsonb_each(v_carry) x
                 where x.key !~ '^[a-z0-9_]{1,64}$' or jsonb_typeof(x.value) <> 'number' or (x.value #>> '{}') !~ '^[1-9][0-9]{0,8}$') then
    perform public.hr_reject('bad_carry'); end if;
  -- (2e) THE HERO'S UNIT and the analyzer tally, shape only.
$b$),
    -- (4) THE PROOF, and the per-window uses bound reads the store's uses
    (4, 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
     $a$  if coalesce((v_bk->>'heal')::bigint, 0) + coalesce((v_bk->>'mana')::bigint, 0) + coalesce((v_ukind->>'heal')::bigint, 0)
       + coalesce((v_ukind->>'mana')::bigint, 0) > v_win / v_cons + 1
     or coalesce((v_bk->>'ammo')::bigint, 0) + coalesce((v_ukind->>'ammo')::bigint, 0)
       > v_nsw + 1 + (v_win / v_off + 1) * (v_ammo_max + 1) then
    perform public.hr_reject('too_many_uses', jsonb_build_object('bought', v_bk, 'used', v_ukind, 'window_ms', v_win));
$a$,
     $b$  -- CHARGE-SHEAF (1097-charge-sheaf.sql): THE SHEAF, PROVED (hr_charge_carry): each store row's uses this window are its stored carry,
  -- plus its sheaf a buy, less the carry proposed; nothing carried that was not bought, no buy beside a use in hand. The bound below reads
  -- those uses (a carried use is a use), the bill above stays the buys.
  v_c0 := coalesce((select t.carry from public.hunt_session_tally t where t.session_id = p_session), '{}'::jsonb);
  v_suse := public.hr_charge_carry(v_c0, v_buys, v_carry);
  if coalesce((v_suse->>'heal')::bigint, 0) + coalesce((v_suse->>'mana')::bigint, 0) + coalesce((v_ukind->>'heal')::bigint, 0)
       + coalesce((v_ukind->>'mana')::bigint, 0) > v_win / v_cons + 1
     or coalesce((v_suse->>'ammo')::bigint, 0) + coalesce((v_ukind->>'ammo')::bigint, 0)
       > v_nsw + 1 + (v_win / v_off + 1) * (v_ammo_max + 1) then
    perform public.hr_reject('too_many_uses', jsonb_build_object('bought', v_bk, 'store', v_suse, 'used', v_ukind, 'window_ms', v_win));
$b$),
    -- (5) the tally's one write runs when only the carry moved...
    (5, 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
     $a$  if (p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object') or p_hunt ? 'xp_event' or v_cost > 0 then
    update public.hunt_session_tally t
$a$,
     $b$  -- CHARGE-SHEAF (1097-charge-sheaf.sql): the proved carry rides this one write too (and runs it when only the carry moved).
  if (p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object') or p_hunt ? 'xp_event' or v_cost > 0 or v_carry is distinct from v_c0 then
    update public.hunt_session_tally t
$b$),
    -- (5b) ...and stores the proved carry beside the bill's gold
    (8, 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
     $a$           supply_gold = t.supply_gold + v_cost,
           xp_event = $a$,
     $b$           supply_gold = t.supply_gold + v_cost,
           carry = v_carry,  -- CHARGE-SHEAF (1097-charge-sheaf.sql)
           xp_event = $b$),
    -- (6) the engine's store rows carry their sheaf
    (6, 'public.hr_hunt_member_read(public.hunt_sessions)',
     $a$                          'heals', b.heals, 'mana', b.mana, 'partner', b.partner))
$a$,
     $b$                          'heals', b.heals, 'mana', b.mana, 'partner', b.partner,
                          -- CHARGE-SHEAF (1097-charge-sheaf.sql): the uses one buy of the row gives
                          'sheaf', b.sheaf))
$b$),
    -- (7) and the session's carry
    (7, 'public.hr_hunt_member_read(public.hunt_sessions)',
     $a$    'on_empty', st.v->>'on_empty',
    'target_kind', st.v->'target_kind',
$a$,
     $b$    'on_empty', st.v->>'on_empty',
    -- CHARGE-SHEAF (1097-charge-sheaf.sql): THE SHEAF's uses in hand (hunt_session_tally.carry), spent before any buy
    'carry', coalesce((select t.carry from public.hunt_session_tally t where t.session_id = p_s.id), '{}'::jsonb),
    'target_kind', st.v->'target_kind',
$b$)) t(n, fn, find, repl)
    order by n loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.find, ''))) / length(v_r.find);
    -- a second apply: the body already holds the replacement and the old text is gone
    if v_n = 0 and strpos(v_def, v_r.repl) > 0 then continue; end if;
    if v_n <> 1 then raise exception 'CHARGE-SHEAF splice %: % holds its anchor % times, want 1', v_r.n, v_r.fn, v_n; end if;
    execute replace(v_def, v_r.find, v_r.repl);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
do $chk$
declare
  v_fn   text;
  v_md5  text;
  v_got  jsonb;
  v_arrow text;
  v_meal  text;
  v_s    int;
  v_case record;
begin
  -- (a) the grants: no client role runs the proof or either spliced body
  foreach v_fn in array array['public.hr_charge_carry(jsonb,jsonb,jsonb)', 'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)',
                              'public.hr_hunt_member_read(public.hunt_sessions)'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute') then
      raise exception 'VERIFY(a): a client role executes %', v_fn; end if;
  end loop;
  -- (b) every splice landed: each body is its post pin
  for v_fn, v_md5 in select * from (values
    ('public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', 'a4bfea7ba9912c9b9f221b533ff445eb'),
    ('public.hr_hunt_member_read(public.hunt_sessions)', '2ce6dea7e582e6786eaa37870569f4ed')) t(f, m) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = v_fn::regprocedure) is distinct from v_md5 then
      raise exception 'VERIFY(b): % did not land on its post pin %', v_fn, v_md5; end if;
  end loop;
  -- (c) the catalogue: only a charge sells a sheaf (any sheaf the lever sets, 1 included); the proof below runs on its deepest charge row
  if exists (select 1 from public.hr_hunt_basic_supplies where kind <> 'ammo' and sheaf <> 1) then
    raise exception 'VERIFY(c): a meal or a drink sells a sheaf'; end if;
  select basic_id, sheaf into v_arrow, v_s from public.hr_hunt_basic_supplies where kind = 'ammo' order by sheaf desc, basic_id limit 1;
  select basic_id into v_meal from public.hr_hunt_basic_supplies where kind = 'heal' order by basic_id limit 1;
  if v_arrow is null or v_meal is null then raise exception 'VERIFY(c): the catalogue holds no charge or no meal to probe'; end if;
  -- (d) THE PROOF on probes (any sheaf S >= 1): honest windows answer the uses a kind; each forgery is refused bad_carry
  for v_case in select * from (values
    -- the stored carry, the window's buys, the carry proposed, the uses it answers (null: refused)
    (1, '{}'::jsonb, jsonb_build_object(v_arrow, 1), jsonb_build_object(v_arrow, v_s - 1), jsonb_build_object('ammo', 1)),  -- a buy, a shot, the rest carried
    (2, '{}'::jsonb, jsonb_build_object(v_arrow, 2), '{}'::jsonb, jsonb_build_object('ammo', 2 * v_s)),                    -- two buys, every use spent
    (3, jsonb_build_object(v_arrow, v_s - 1), '{}'::jsonb, '{}'::jsonb, jsonb_build_object('ammo', v_s - 1)),               -- the carry spent, no buy
    (4, jsonb_build_object(v_arrow, v_s - 1), '{}'::jsonb, jsonb_build_object(v_arrow, v_s - 1), jsonb_build_object('ammo', 0)),  -- held, unspent
    (5, jsonb_build_object(v_arrow, v_s - 1), jsonb_build_object(v_arrow, 1), '{}'::jsonb, jsonb_build_object('ammo', 2 * v_s - 1)),  -- the carry first, then a buy
    (6, '{}'::jsonb, jsonb_build_object(v_meal, 3), '{}'::jsonb, jsonb_build_object('heal', 3)),                           -- a meal: a buy a use
    (7, jsonb_build_object(v_arrow, v_s + 3), '{}'::jsonb, jsonb_build_object(v_arrow, 2), jsonb_build_object('ammo', v_s + 1)),  -- a carry past the sheaf (a lever lowered) spends down
    (8, '{}'::jsonb, '{}'::jsonb, jsonb_build_object(v_arrow, 1), null::jsonb),                                            -- carried, never bought
    (9, jsonb_build_object(v_arrow, v_s - 1), jsonb_build_object(v_arrow, 1), jsonb_build_object(v_arrow, v_s), null::jsonb),  -- a buy beside a use in hand
    (10, '{}'::jsonb, jsonb_build_object(v_arrow, 1), jsonb_build_object(v_arrow, v_s), null::jsonb),                      -- more carried than a buy gives
    (11, '{}'::jsonb, jsonb_build_object(v_meal, 1), jsonb_build_object(v_meal, 1), null::jsonb),                          -- a meal carried
    (12, '{}'::jsonb, '{}'::jsonb, '{"no_such_row": 1}'::jsonb, null::jsonb)                                               -- a row of no catalogue
  ) t(n, c0, buys, c1, want) loop
    begin
      v_got := public.hr_charge_carry(v_case.c0, v_case.buys, v_case.c1);
      if v_case.want is null then raise exception 'VERIFY(d) case %: not refused (answered %)', v_case.n, v_got; end if;
      if v_got is distinct from v_case.want then raise exception 'VERIFY(d) case %: answers %, want %', v_case.n, v_got, v_case.want; end if;
    exception when sqlstate 'HR000' then
      if sqlerrm <> 'bad_carry' or v_case.want is not null then
        raise exception 'VERIFY(d) case %: refused % (want %)', v_case.n, sqlerrm, coalesce(v_case.want::text, 'bad_carry'); end if;
    end;
  end loop;
  raise exception 'CHARGE-SHEAF-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'CHARGE-SHEAF-PROBE-ROLLBACK' then raise; end if;
end $chk$;
