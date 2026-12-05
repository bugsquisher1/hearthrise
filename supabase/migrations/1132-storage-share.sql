-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1132-storage-share.sql — STORAGE IS THE ACCOUNT'S: ONE PRESS SPLITS IT AMONG THE HEROES IT STARTS, BY EACH HERO'S
--   OWN BAR AND USE, NEVER BY START ORDER (lane/qa16-server, backend-architect, 2026-12-04; QA pass 16 player A, item 1, P2).
--
-- STATUS: supabase/migration-notes/1132-storage-share.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1127-storage-first.sql, whose hr_hunt_storage_draw and
--   hr_carry_on_plan_of it restates whole (PINNED in §0), and after 1024-carry-on.sql, whose read hr_carry_on_plan it restates whole.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG (QA pass 16 player A, build c81f6b9891, 2 of 2) ──────────────────
-- Ysolde (the healer) pressed 146 Turnip Juice into Storage. At the party start the leader Brannoc (a club) was entered first and took all
-- 146; Ysolde read "Out of Turnip Juice" and bought 4,387 Thin Turnip Juice from the store (27,822 gp in 11 h; Brannoc spent 954). Carry
-- on gave all 150 of Pellam's Cooked Shrimp to Brannoc the same way. ROOT CAUSE: 1127 draws at each start door in turn: a party start
-- enters its seats in seat order and each door took its hero's whole worth from what the doors before it left; Carry on's card topped
-- each hero up in slot order (its last hunt's lines to their loaded count, which since 1107 is the whole stack the bag held, then the
-- bar's worth). Storage is the account's: whoever started first took it.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- THE RULE: one press splits the account's Storage among the heroes IT starts, by what each one's own bar and use wants, never by start
--   order. A hero's WANT of an item (hr_hunt_draw_wants): for each own food and own drink its bar names (1127's hr_hunt_draw_items, the
--   first of each kind), the hunt's worth (1127's hr_hunt_draw_target: its own uses an hour on its newest hunt of 10 min or more, else
--   the kit hour, times the hours this hunt can run) over what its hunt already carries, never a line past 100,000. A hero whose bar
--   names no such item wants none of it, so the healer's drink goes only to heroes whose bar drinks it. Carry on also wants each ammo
--   line of the last hunt topped up to its loaded count (1024's rule); FOOD AND DRINK ARE NEVER TOPPED UP BY THE LAST HUNT'S LINE ANY
--   MORE (that line is the whole stack the bag held, not a need): they go by the bar alone.
-- THE SPLIT (hr_hunt_draw_split): per item, every hero's want when Storage covers them all; else Storage split in proportion to the
--   wants (each floor(S x want / total), the units left over one each by the largest remainder, then the larger want, then the lower
--   slot), so the split never exceeds Storage or a want, and the same wants split the same whatever order the heroes start in.
-- THE PRESSES:
--   CARRY ON  hr_carry_on_plan_of computes the split over the heroes it sends (state go) and the card's `storage` lines are each hero's
--             share; `short` is of the last hunt's spend less the bag and that share. The press (hr_carry_on, unchanged) withdraws exactly
--             those lines, and the plan marks the press's split on the transaction so the doors draw nothing past it.
--   A START   at the door (hr_hunt_storage_draw, restated): the press is this hero, plus, when its party's hunt is starting in this
--             transaction (no seat of the party hunting from an earlier one), the account's other seats of that party that are free (no
--             open session, no open trade job): a party start (hr_hunt_party_start enters its seats in seat order) and Enter's pending walk.
--             The FIRST door of the press computes the split for every hero of it and keeps it on the transaction; each door then draws
--             exactly its own share (later doors read the kept split, never Storage's leftover), so seat order cannot change a share.
--             A hero alone (Enter, Hunt again, joining a hunt already running) is a press of one: its worth, as in 1127.
-- THE TRANSACTION'S SPLIT: the setting hr.depot_share, transaction-local (set_config(..., true)): { account: { slot: { item: qty } } },
--   a hero's entry present = this transaction's press already decided its draw (Carry on's go heroes: empty, the press withdrew it);
--   consumed by that hero's door. Storage promised to a hero of the split that has not drawn yet is held back from any later split.
--   The read hr_carry_on_plan (RESTATED WHOLE) clears the account's entry after its plan, so a card read decides nothing.
-- THE CLOCK (lane/set-reds-1206a, GitHub run 47459296289): "starting in this transaction" compares entered_at with now() CUT to the
--   millisecond, as hunt_sessions stores it (hr_hunt_clock_ms). On the raw now() PostgreSQL 17's microseconds put this transaction's own
--   seats before now(): the party read as already hunting and the first seat drew all 146 (green on PGlite, whose now() is whole ms).
-- KNOWN EDGES: (0) a start whose transaction began in the same millisecond as the commit of the party's earlier start reads that start
--   as its own: its door splits with the party's free own seats (their shares lapse at commit), never past Storage or a want.
--   (1) a party leader who presses plain Enter while its own seated heroes stay in town gets its share of a short Storage, the
--   rest held for them (they are the party; a join later draws what is left). (2) A Carry on that switches a hero's Setup (step 4) draws
--   the card's lines, made from the bar in use at the plan; the door adds nothing for the new bar (the store tops its lines up).
-- REFUSAL CODES NEW: none.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Unchanged from 1127: the door draws only under the account's Storage key TRIED (hr_hunt_enter_for, not restated); Carry on holds the
--   key from before its plan. The split is read and drawn under that key, so no other Storage write lands between the plan and the
--   draws. The transaction's split is set_config(..., true): it never outlives the transaction, and a subtransaction rolled back (a
--   party start whose seat is not ready, a Carry on hero refused at its door) rolls its entries back with its draws. Idempotent: the
--   doors' own keys and receipts, as before; a replayed press answers its receipt and draws nothing.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None new: no client verb, argument, grant, table or column. Every helper is revoked from every client role and the engine (§4).
--   The split moves only the account's OWN Storage into its OWN heroes' bags, journalled one bank_withdraw row a hero line, under
--   hr_bank_move_stack's fuses. The setting is written only by these server functions; a client reaches no SQL that sets it, and even a
--   forged value could only move the account's own Storage into its own hero's bag (what Withdraw does by hand). ON THE EA SECURITY
--   LIST (13-security-list.md S-68): it moves items, the account's own, so the review reads it beside 1127.
--
-- ── COST (100x: 2,000 accounts x 4 heroes) ───────────────────────────────────
-- Off the settle path: starts only. A press of n heroes computes n wants (1127's reads, once a hero, where 1127 did them once a door)
--   and one split (a read of the account's Storage rows for at most two items a hero); the ledger rows are 1127's (one a hero line
--   drawn), never more. No row per tick. The setting is a few hundred bytes for the transaction's life.
--
-- EDGE: none. CLIENT: none (the card already shows each hero's `storage` lines; they are now its share).
-- GUARDS: tests/storage-first.mjs SF2-SPLIT, SF2-PARTY (the QA repro: a party start, both seat orders), SF2-BAR (a bar that names no
--   drink takes none), SF2-CARRY (the card and the press), SF2-BOTH (the party's drawn bags, the hunt viewed and closed); the 1127 arms
--   restated to the share; tests/carry-on.mjs CO-CLOSED (four heroes share by use) and CO-APPLY; and this file's §4.
-- REVERSIBLE: restate hr_hunt_storage_draw and hr_carry_on_plan_of from 1127-storage-first.sql (md5 1b43ca40 and 5dc6fb3a) and
--   hr_carry_on_plan from 1024-carry-on.sql (b0b9bc10), then drop hr_hunt_draw_wants and hr_hunt_draw_split. Drawn goods stay where
--   they lie (a bag or a hunt bag, journalled). No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- Each restated body is the chain end this file was written against or this file's own (a second apply, read by its marker).
do $mig$
declare v_src text;
begin
  if to_regprocedure('public.hr_hunt_draw_items(jsonb)') is null or to_regprocedure('public.hr_hunt_draw_target(uuid,integer,text,bigint)') is null
     or to_regprocedure('public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)') is null
     or to_regprocedure('public.hr_stamina_of(uuid,integer,timestamp with time zone)') is null then
    raise exception 'PRECONDITION: apply 1127-storage-first.sql first (its draw helpers)'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)');
  if v_src is null or (md5(v_src) <> '1b43ca40f7602c2f41af196d80bb1424' and strpos(v_src, 'STORAGE-SHARE (1132') = 0) then
    raise exception 'PIN: hr_hunt_storage_draw is not 1127-storage-first.sql''s (1b43ca40) or this file''s. Re-cut this file.'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_carry_on_plan_of(uuid,integer[])');
  if v_src is null or (md5(v_src) <> '5dc6fb3ad7c41b8494245496cef32707' and strpos(v_src, 'STORAGE-SHARE (1132') = 0) then
    raise exception 'PIN: hr_carry_on_plan_of is not 1127-storage-first.sql''s (5dc6fb3a) or this file''s. Re-cut this file.'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_carry_on_plan(integer[])');
  if v_src is null or (md5(v_src) <> 'b0b9bc1066392d36f02f8ae71669ced7' and strpos(v_src, 'STORAGE-SHARE (1132') = 0) then
    raise exception 'PIN: hr_carry_on_plan is not 1024-carry-on.sql''s (b0b9bc10) or this file''s. Re-cut this file.'; end if;
  -- the door still draws through hr_hunt_storage_draw under the TRIED Storage key, and Carry on still takes that key before its plan
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure;
  if strpos(v_src, 'pg_try_advisory_xact_lock(hashtextextended(''hr:depot:'' || v_uid::text, 0))') = 0
     or strpos(v_src, 'p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->''bag'';') = 0 then
    raise exception 'PIN: hr_hunt_enter_for no longer draws through hr_hunt_storage_draw under the tried Storage key'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_carry_on(integer[],bigint,uuid)'::regprocedure;
  if strpos(v_src, 'perform pg_advisory_xact_lock(hashtextextended(''hr:depot:'' || v_uid::text, 0));') = 0
     or strpos(v_src, 'v_plan := public.hr_carry_on_plan_of(v_uid, p_slots);') = 0
     or strpos(v_src, 'jsonb_array_elements(coalesce(v_h->''storage'', ''[]''::jsonb))') = 0
     or strpos(v_src, 'perform pg_advisory_xact_lock(hashtextextended(''hr:depot:'' || v_uid::text, 0));')
        > strpos(v_src, 'v_plan := public.hr_carry_on_plan_of(v_uid, p_slots);') then
    raise exception 'PIN: hr_carry_on no longer takes the Storage key before its plan and withdraws the plan''s storage lines'; end if;
end $mig$;

-- ── §1 WHAT A HERO'S BAR WANTS (internal) ────────────────────────────────────
create or replace function public.hr_hunt_draw_wants(p_uid uuid, p_slot int, p_ms bigint, p_held jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
-- STORAGE-SHARE (1132-storage-share.sql): for each own food and own drink this hero's bar names (hr_hunt_draw_items, the first of each
-- kind), the hunt's worth for p_ms (hr_hunt_draw_target) over what the hunt already carries of it (p_held: item -> qty, the server's own
-- rows), never a line past 100,000. Answers { item: want } with every want above 0; a bar that names no such item wants nothing.
declare
  v_out  jsonb := '{}'::jsonb;
  v_item text;
  v_held bigint;
  v_want bigint;
begin
  if p_uid is null or p_slot is null or coalesce(p_ms, 0) <= 0 then return v_out; end if;
  foreach v_item in array public.hr_hunt_draw_items(public.hr_hunt_settings_view(p_uid, p_slot)->'slots') loop
    v_held := case when jsonb_typeof(p_held->v_item) = 'number' then least(greatest(floor((p_held->>v_item)::numeric), 0), 100000)::bigint else 0 end;
    v_want := least(greatest(public.hr_hunt_draw_target(p_uid, p_slot, v_item, p_ms) - v_held, 0), 100000 - v_held);
    if v_want > 0 then v_out := v_out || jsonb_build_object(v_item, v_want); end if;
  end loop;
  return v_out;
end $fn$;

-- ── §2 THE SPLIT (internal) ──────────────────────────────────────────────────
create or replace function public.hr_hunt_draw_split(p_uid uuid, p_wants jsonb, p_held_back jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
-- STORAGE-SHARE (1132-storage-share.sql): ONE press's share of the account's Storage. p_wants { slot: { item: want } }; p_held_back
-- { item: qty } Storage already promised to heroes of this transaction that have not drawn it. Per item S = Storage less that: every
-- want when they fit in S; else floor(S x want / total) each, the units left over one each by the largest remainder, then the larger
-- want, then the lower slot. Answers { slot: { item: share } } for EVERY slot of p_wants (an empty map: it takes nothing). Never past S
-- or a want; the same wants split the same whatever order the heroes start in.
begin
  return (
    with w as (
      select s.key as slot, i.key as item, floor((i.value #>> '{}')::numeric) as want
        from jsonb_each(case when jsonb_typeof(p_wants) = 'object' then p_wants else '{}'::jsonb end) s
        cross join lateral jsonb_each(case when jsonb_typeof(s.value) = 'object' then s.value else '{}'::jsonb end) i
       where s.key ~ '^[0-9]$' and jsonb_typeof(i.value) = 'number' and (i.value #>> '{}')::numeric >= 1),
    t as (
      select w.slot, w.item, w.want,
             greatest(0, coalesce((select b.qty from public.account_bank b where b.user_id = p_uid and b.item_id = w.item), 0)
                         - case when jsonb_typeof(p_held_back->w.item) = 'number' then floor((p_held_back->>w.item)::numeric) else 0 end) as stock,
             sum(w.want) over (partition by w.item) as total
        from w),
    b as (
      select t.*, case when t.total <= t.stock then t.want else floor(t.stock * t.want / t.total) end as base,
                  case when t.total <= t.stock then 0 else mod(t.stock * t.want, t.total) end as rem
        from t),
    r as (
      select b.*, least(b.stock, b.total) - sum(b.base) over (partition by b.item) as spare,
                  row_number() over (partition by b.item order by b.rem desc, b.want desc, b.slot::int) as rk
        from b),
    s as (
      select r.slot, r.item, (r.base + case when r.rem > 0 and r.rk <= r.spare then 1 else 0 end)::bigint as share from r)
    select coalesce(jsonb_object_agg(k.slot, coalesce((select jsonb_object_agg(s.item, s.share) from s where s.slot = k.slot and s.share > 0),
                                                      '{}'::jsonb)), '{}'::jsonb)
      from (select x.key as slot from jsonb_each(case when jsonb_typeof(p_wants) = 'object' then p_wants else '{}'::jsonb end) x
             where x.key ~ '^[0-9]$') k);
end $fn$;

-- ── §3 THE DOOR'S DRAW (internal; the caller holds the hero's lock and the Storage key, and has opened the session) ──
create or replace function public.hr_hunt_storage_draw(p_uid uuid, p_slot int, p_bag jsonb, p_hours int)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- STORAGE-FIRST (1127-storage-first.sql): Storage -> bag, added to the line the hunt packs (hr_bank_move_stack: the account's row
-- locked, the bag's stack fuse, one bank_withdraw row), never a new line past bag_lines. Answers { bag: the bag to pack, drawn: [{item, qty}] }.
-- STORAGE-SHARE (1132-storage-share.sql): the draw is this hero's SHARE of its press's split, never Storage's leftover. A share this
-- transaction's press already decided (hr.depot_share: Carry on's card, an earlier door of the same party start) is drawn as it stands;
-- else this door is the press's first and splits Storage (hr_hunt_draw_split) among this hero and, when its party's hunt starts in this
-- transaction, the account's other free seats of that party, each by its own bar's want (hr_hunt_draw_wants), and keeps their shares.
declare
  v_lines  int := coalesce(public.hr_hunt_limit('bag_lines'), 0);
  v_bag    jsonb := case when jsonb_typeof(p_bag) = 'array' then p_bag else '[]'::jsonb end;
  v_drawn  jsonb := '[]'::jsonb;
  v_g      jsonb;                              -- the transaction's split: { account: { slot: { item: qty } } }
  v_acct   jsonb;                              -- this account's part of it
  v_mine   jsonb;                              -- this hero's share
  v_wants  jsonb;
  v_back   jsonb;
  v_party  uuid;
  v_m      record;
  v_e      record;
  v_ms     bigint;
  v_cap    int;
  v_line   bigint;
  v_i      int;
  v_take   bigint;
begin
  begin
    v_g := nullif(current_setting('hr.depot_share', true), '')::jsonb;
  exception when others then v_g := null;
  end;
  if jsonb_typeof(v_g) is distinct from 'object' then v_g := '{}'::jsonb; end if;
  v_acct := case when jsonb_typeof(v_g->(p_uid::text)) = 'object' then v_g->(p_uid::text) else '{}'::jsonb end;
  if v_acct ? p_slot::text then
    v_mine := v_acct->(p_slot::text);
  else
    -- THE PRESS'S FIRST DOOR: this hero's want over what its bag line carries...
    v_ms := coalesce(public.hr_stamina_of(p_uid, p_slot, now()), 0);
    if p_hours is not null then v_ms := least(v_ms, p_hours::bigint * 3600000); end if;
    v_wants := jsonb_build_object(p_slot::text, public.hr_hunt_draw_wants(p_uid, p_slot, v_ms,
      coalesce((select jsonb_object_agg(l->>'item', l->'qty') from jsonb_array_elements(v_bag) l
                 where jsonb_typeof(l) = 'object' and jsonb_typeof(l->'qty') = 'number'), '{}'::jsonb)));
    -- ...and, when its party's hunt starts in this transaction, each free own seat of the party by its saved bag and its last hours.
    -- ON THE HUNT'S CLOCK: hunt_sessions keeps whole milliseconds (hr_hunt_clock_ms cuts entered_at as it is written) while now() carries
    -- microseconds on PostgreSQL 17, so a seat this transaction entered reads entered_at = now() cut, which is BEFORE now(): the earlier
    -- seats are told apart from this transaction's on the same cut clock, never on the raw one.
    v_party := public.hr_hunt_party_of(p_uid, p_slot);
    if v_party is not null and not exists (select 1 from public.hunt_sessions h
                                            where h.instance_id = v_party and h.ended_at is null
                                              and h.entered_at < date_trunc('milliseconds', now())) then
      for v_m in select m.slot,
                        (select x.hours_limit from public.hunt_sessions x where x.user_id = p_uid and x.slot = m.slot
                          order by x.entered_at desc, x.id limit 1) as hours
                   from public.hunt_party_members m
                  where m.party_id = v_party and m.user_id = p_uid and m.slot <> p_slot and not (v_acct ? m.slot::text)
                    and not exists (select 1 from public.hunt_sessions h where h.user_id = p_uid and h.slot = m.slot and h.ended_at is null)
                    and not exists (select 1 from public.trade_jobs j where j.user_id = p_uid and j.slot = m.slot and j.settled_at is null)
                  order by m.slot loop
        v_ms := coalesce(public.hr_stamina_of(p_uid, v_m.slot, now()), 0);
        if v_m.hours is not null then v_ms := least(v_ms, v_m.hours::bigint * 3600000); end if;
        v_wants := v_wants || jsonb_build_object(v_m.slot::text, public.hr_hunt_draw_wants(p_uid, v_m.slot, v_ms,
          coalesce((select jsonb_object_agg(pi.item_id, least(pi.qty::bigint, 100000)) from public.player_inventory pi
                     where pi.user_id = p_uid and pi.slot = v_m.slot and pi.qty > 0), '{}'::jsonb)));
      end loop;
    end if;
    -- Storage another hero of this transaction's split is still to draw stays its own.
    select coalesce(jsonb_object_agg(x.item, x.n), '{}'::jsonb) into v_back
      from (select i.key as item, sum(floor((i.value #>> '{}')::numeric)) as n
              from jsonb_each(v_acct) s cross join lateral jsonb_each(case when jsonb_typeof(s.value) = 'object' then s.value else '{}'::jsonb end) i
             where jsonb_typeof(i.value) = 'number' group by i.key) x;
    v_acct := v_acct || public.hr_hunt_draw_split(p_uid, v_wants, v_back);
    v_mine := v_acct->(p_slot::text);
  end if;
  -- this hero's entry is spent by this door; the rest of the press's split stays for its other heroes' doors
  perform set_config('hr.depot_share', (v_g || jsonb_build_object(p_uid::text, v_acct - p_slot::text))::text, true);
  if jsonb_typeof(v_mine) is distinct from 'object' or v_mine = '{}'::jsonb then
    return jsonb_build_object('bag', v_bag, 'drawn', v_drawn);
  end if;
  select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  for v_e in select x.key as item, floor((x.value #>> '{}')::numeric)::bigint as qty from jsonb_each(v_mine) x
              where jsonb_typeof(x.value) = 'number' order by x.key loop
    v_line := null; v_i := null;
    select (x.e->>'qty')::bigint, (x.n - 1)::int into v_line, v_i
      from jsonb_array_elements(v_bag) with ordinality x(e, n) where x.e->>'item' = v_e.item limit 1;
    v_take := least(v_e.qty, coalesce((select b.qty from public.account_bank b where b.user_id = p_uid and b.item_id = v_e.item), 0),
                    greatest(0, 100000 - coalesce(v_line, 0)));
    continue when v_take <= 0;
    continue when v_line is null and jsonb_array_length(v_bag) >= v_lines;   -- the hunt bag has no line left for it
    continue when public.hr_bank_move_stack(p_uid, p_slot, v_e.item, v_take, 'withdraw', coalesce(v_cap, 0)) is not null;   -- no bag room
    v_bag := case when v_line is null then v_bag || jsonb_build_array(jsonb_build_object('item', v_e.item, 'qty', v_take))
                  else jsonb_set(v_bag, array[v_i::text, 'qty'], to_jsonb(v_line + v_take)) end;
    v_drawn := v_drawn || jsonb_build_array(jsonb_build_object('item', v_e.item, 'qty', v_take));
  end loop;
  return jsonb_build_object('bag', v_bag, 'drawn', v_drawn);
end $fn$;

-- ── §4a THE CARRY ON CARD: ONE SPLIT FOR THE PRESS (RESTATED WHOLE: 1127-storage-first.sql's body + STORAGE-SHARE) ──
create or replace function public.hr_carry_on_plan_of(p_uid uuid, p_slots integer[])
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- COMPANY-START (1051-company-start.sql): a hero with no last hunt goes to its plan's ground; a plan newer than the last hunt wins; the
-- Setup is the ground's pointer (else the first); a pending seat is named (`joins`).
-- CARRY-ON-COMPANY-HOME (1120-carry-on-company-home.sql): a hero whose own Leave brought its party home goes back with the party.
-- STORAGE-FIRST (1127-storage-first.sql): each hero's `storage` also carries the hunt's worth of its bar's own food and drink.
-- STORAGE-SHARE (1132-storage-share.sql): ONE SPLIT FOR THE PRESS. Each going hero WANTS its last hunt's ammo lines topped up to their
-- loaded count and its bar's own food and drink to the hunt's worth (hr_hunt_draw_wants; food and drink never by the last hunt's line);
-- Storage is split among the going heroes by those wants (hr_hunt_draw_split), never in slot order. The press withdraws exactly each
-- hero's `storage` lines, and this plan marks them on the transaction (hr.depot_share) so the doors draw nothing past them.
declare
  v_st      record;
  v_s       public.hunt_sessions%rowtype;
  v_t       public.hunt_sessions%rowtype;
  v_p       public.hunt_parties%rowtype;
  v_party   uuid;
  v_hunt    text;
  v_planned boolean;
  v_preset  int;
  v_hours   int;
  v_why     text;
  v_detail  jsonb;
  v_r       jsonb;
  v_b       record;
  v_take    bigint;
  v_stacks  int;
  v_back    jsonb;                             -- what the last hunt's close handed back, per item
  v_need    bigint;                            -- what the last hunt spent of a line
  v_tiers   int[];
  v_tier    int;
  v_lv      int;
  v_price   bigint;
  v_bless   jsonb;
  v_bgold   bigint;
  v_purse   bigint := public.hr_purse_of(p_uid);
  v_gold    bigint := 0;
  v_go      int := 0;
  v_heroes  jsonb := '[]'::jsonb;
  v_ms      bigint;                            -- the time this hunt can run
  v_w       jsonb;                             -- STORAGE-SHARE: this hero's wants, item -> qty, in its card's order (v_order)
  v_bw      jsonb;
  v_order   text[];
  v_lines   jsonb;                             -- the last hunt's lines: [{item, need, held}] (for `short`)
  v_wants   jsonb := '{}'::jsonb;              -- slot -> { item: want }, the going heroes'
  v_orders  jsonb := '{}'::jsonb;              -- slot -> [item] the card's line order
  v_lasts   jsonb := '{}'::jsonb;              -- slot -> the last hunt's lines
  v_split   jsonb;
  v_item    text;
  v_held    bigint;
  v_g       jsonb;
begin
  if p_uid is null then return jsonb_build_object('heroes', v_heroes, 'go', 0, 'gold', 0); end if;
  for v_st in select ps.slot, ps.active_kind, ps.bank_cap, ps.after_choice, hp.hunt_id as plan_hunt, hp.updated_at as plan_at, hp.party_with
                from public.player_state ps
                left join public.hero_plans hp on hp.user_id = ps.user_id and hp.slot = ps.slot
               where ps.user_id = p_uid and (p_slots is null or ps.slot = any (p_slots))
               order by ps.slot loop
    v_why := null; v_detail := null; v_bless := null; v_bgold := 0; v_s := null; v_t := null;
    select * into v_s from public.hunt_sessions h where h.user_id = p_uid and h.slot = v_st.slot
     order by h.entered_at desc, h.id limit 1;
    if v_s.id is not null and v_s.ended_at is null then
      v_heroes := v_heroes || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('slot', v_st.slot, 'name', public.hr_character_name(p_uid, v_st.slot),
        'state', 'busy', 'hunt', v_s.hunt_id,
        'why', case when exists (select 1 from public.hr_training_grounds g where g.hunt_id = v_s.hunt_id) then 'training' else 'hunting' end,
        'joins', case when v_st.party_with is not null then public.hr_character_name(p_uid, v_st.party_with) end)));
      continue;
    end if;
    -- A YARD SESSION THE HUNT'S OWN PLAN OPENED (hr_hunt_after_start) points back at that hunt: the hunt is what carries on.
    if v_s.id is not null and exists (select 1 from public.hr_training_grounds g where g.hunt_id = v_s.hunt_id) then
      select * into v_t from public.hunt_sessions h
       where h.user_id = p_uid and h.slot = v_st.slot and h.after_done->>'session' = v_s.id::text
       order by h.entered_at desc, h.id limit 1;
      if v_t.id is not null then v_s := v_t; end if;
    end if;
    -- THE PLAN'S GROUND: the newest decision wins: a plan set after the last hunt (or for a hero that never hunted), else what it did last.
    v_planned := v_st.plan_hunt is not null and (v_s.id is null or v_st.plan_at > v_s.entered_at);
    v_hunt := case when v_planned then v_st.plan_hunt else v_s.hunt_id end;
    -- THE PLAYER'S OWN STOP STANDS: on the whole-account press a hero the player took out by hand stays out (its own Hunt again remains),
    -- unless its plan was set since, or ITS LEAVE BROUGHT ITS PARTY HOME (hr_carry_on_home_with): that was the company's end, and the press
    -- that sends the others back sends it too (QA pass 13: three went out and the leader stood in town).
    if p_slots is null and not v_planned and v_s.id is not null and v_s.end_reason in ('left', 'changed')
       and not public.hr_carry_on_home_with(p_uid, v_st.slot, v_s.id) then
      v_heroes := v_heroes || jsonb_build_array(jsonb_build_object('slot', v_st.slot, 'name', public.hr_character_name(p_uid, v_st.slot),
        'state', 'parked', 'hunt', v_s.hunt_id, 'why', v_s.end_reason));
      continue;
    end if;
    -- THE PARTY: the one it sits in, or the one its pending seat joins (the partner's): a member goes where its party goes; a party with no
    -- ground yet goes where its leader's plan or last hunt went (a recruit seated beside a hunter goes with it).
    v_p := null;
    v_party := coalesce(case when v_st.party_with is not null then public.hr_hunt_party_of(p_uid, v_st.party_with) end,
                        public.hr_hunt_party_of(p_uid, v_st.slot));
    if v_party is not null then
      select * into v_p from public.hunt_parties where id = v_party;
      v_hunt := coalesce(v_p.hunt_id, public.hr_hero_ground_of(v_p.leader_user, v_p.leader_slot), v_hunt,
                         case when v_st.party_with is not null then public.hr_hero_ground_of(p_uid, v_st.party_with) end);
    end if;
    continue when v_hunt is null;   -- never hunted, no plan and no party with a ground: nothing to start
    if v_party is not null then
      -- PARTY-LEADER-STARTS (2027-02-20): only the leader starts a party's hunt; this press is the leader's when the leader is the
      -- caller's own hero. Another account's party is only joined while it hunts.
      if v_p.leader_user <> p_uid
         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then
        v_why := 'party_leader';
        v_detail := jsonb_build_object('leader', public.hr_character_name(v_p.leader_user, v_p.leader_slot));
      end if;
    end if;
    -- THE SETUP: the ground's pointer while that Setup exists, else the first (CH11-3: "A ground with no pointer uses the hero's first Setup").
    v_preset := coalesce(public.hr_ground_setup_of(p_uid, v_st.slot, v_hunt), 0);
    v_hours := case when v_s.id is not null and v_s.hunt_id = v_hunt then v_s.hours_limit end;
    -- THE DOOR'S OWN PREDICATE (every refusal hr_hunt_enter_for answers, in its order), the bag aside: its lines are built below.
    if v_why is null then
      v_r := public.hr_hunt_enter_check(p_uid, v_st.slot, v_hunt, '[]'::jsonb, v_preset, v_hours);
      if v_r is not null then v_why := coalesce(v_r->>'error', 'refused'); v_detail := nullif(v_r - 'ok' - 'error', '{}'::jsonb); end if;
    end if;
    -- BLESSINGS: the tiers the last hunt's death used (the death popup's own ledger row, hr_death_log_view) the hero lacks now, each at
    -- the server's price at its Level now; the purse must pay them all.
    if v_why is null and v_s.id is not null and v_s.end_reason = 'died' then
      select array_agg(distinct x.t order by x.t) into v_tiers
        from (select (jsonb_array_elements_text(l.meta->'tiers'))::int as t
                from public.hunt_session_events e
                join public.player_ledger l on l.session_id = e.session_id and l.user_id = p_uid and l.slot = v_st.slot
                 and l.intent = 'blessing_used' and l.at >= e.at and l.at < e.at + interval '2 days'
               where e.session_id = v_s.id and e.type = 'death') x
       where not exists (select 1 from public.player_blessings pb where pb.user_id = p_uid and pb.slot = v_st.slot and pb.tier = x.t);
      if coalesce(cardinality(v_tiers), 0) > 0 then
        v_lv := greatest(1, coalesce(public.hr_level_of(p_uid, v_st.slot), 1));
        v_bless := '[]'::jsonb;
        foreach v_tier in array v_tiers loop
          v_price := public.hr_blessing_price(v_tier, v_lv);
          v_bless := v_bless || jsonb_build_array(jsonb_build_object('tier', v_tier, 'price', v_price));
          v_bgold := v_bgold + coalesce(v_price, 0);
        end loop;
        if v_bgold > v_purse then
          v_why := 'insufficient_gold'; v_detail := jsonb_build_object('need', v_bgold, 'have', v_purse);
        end if;
      end if;
    end if;
    -- WHAT THIS HERO WANTS FROM STORAGE (STORAGE-SHARE): Storage is split below among every going hero by these wants, never in slot order.
    -- (1) each AMMO line of the last hunt topped up to its loaded count (Tyler 10-16; 27-retention.md "26 home"); a new bag stack needs
    --     room. Food and drink are never topped up by the last hunt's line (since 1107 that line is the whole stack the bag held): the bar.
    -- SHORT IS OF WHAT THE LAST HUNT SPENT (QA pass 14: Brannoc held 22,829 Cooked Shrimp and read "Short: 780", the 780 his last hunt ate
    -- out of the whole stack Enter carried): its loaded count less what the close handed back (the hunt_return journal of its bag side),
    -- read inside that hunt's own window (its rows are journalled at or after its entry), never a lifetime scan of the ledger.
    if v_why is null then
      v_w := '{}'::jsonb; v_order := '{}'::text[]; v_lines := '[]'::jsonb;
      select count(*) into v_stacks from public.player_inventory i where i.user_id = p_uid and i.slot = v_st.slot;
      select coalesce(jsonb_object_agg(x.item_id, x.n), '{}'::jsonb) into v_back
        from (select l.item_id, -sum(l.qty) as n from public.player_ledger l
               where l.session_id = v_s.id and l.intent = 'hunt_return' and l.qty < 0 and l.at >= v_s.entered_at
               group by l.item_id) x;
      for v_b in select b.item_id, b.qty_loaded, coalesce(pi.qty, 0)::bigint as held, coalesce(ab.qty, 0)::bigint as stored,
                        coalesce(q.kind in ('heal', 'mana'), false) as meal
                   from public.hunt_bag b
                   left join public.player_inventory pi on pi.user_id = p_uid and pi.slot = v_st.slot and pi.item_id = b.item_id
                   left join public.account_bank ab on ab.user_id = p_uid and ab.item_id = b.item_id
                   left join public.hr_hunt_supplies q on q.item_id = b.item_id
                  where b.session_id = v_s.id and b.qty_loaded > 0
                  order by b.essential desc, b.item_id loop
        v_need := greatest(v_b.qty_loaded - coalesce((v_back->>v_b.item_id)::bigint, 0), 0);
        v_lines := v_lines || jsonb_build_array(jsonb_build_object('item', v_b.item_id, 'need', v_need, 'held', v_b.held));
        continue when v_b.meal or v_b.stored <= 0;
        v_take := greatest(v_b.qty_loaded - v_b.held, 0);
        if v_take > 0 and v_b.held = 0 then
          if v_stacks >= coalesce(v_st.bank_cap, 0) then v_take := 0; else v_stacks := v_stacks + 1; end if;
        end if;
        if v_take > 0 then v_w := v_w || jsonb_build_object(v_b.item_id, v_take); v_order := v_order || v_b.item_id; end if;
      end loop;
      -- (2) THE BAR'S OWN FOOD AND DRINK, each to the hunt's worth (hr_hunt_draw_wants, the door's own rule) over what the bag holds; a new
      --     stack needs room (an item Storage holds none of asks for none).
      v_ms := coalesce(public.hr_stamina_of(p_uid, v_st.slot, now()), 0);
      if v_hours is not null then v_ms := least(v_ms, v_hours::bigint * 3600000); end if;
      v_bw := public.hr_hunt_draw_wants(p_uid, v_st.slot, v_ms,
        coalesce((select jsonb_object_agg(pi.item_id, least(pi.qty::bigint, 100000)) from public.player_inventory pi
                   where pi.user_id = p_uid and pi.slot = v_st.slot and pi.qty > 0), '{}'::jsonb));
      for v_item in select x.key from jsonb_each(v_bw) x order by x.key loop
        continue when not exists (select 1 from public.account_bank ab where ab.user_id = p_uid and ab.item_id = v_item and ab.qty > 0);
        select coalesce(max(pi.qty), 0) into v_held from public.player_inventory pi
         where pi.user_id = p_uid and pi.slot = v_st.slot and pi.item_id = v_item;
        if v_held = 0 then
          continue when v_stacks >= coalesce(v_st.bank_cap, 0);
          v_stacks := v_stacks + 1;
        end if;
        v_w := v_w || jsonb_build_object(v_item, v_bw->v_item); v_order := v_order || v_item;
      end loop;
      v_wants := v_wants || jsonb_build_object(v_st.slot::text, v_w);
      v_orders := v_orders || jsonb_build_object(v_st.slot::text, to_jsonb(v_order));
      v_lasts := v_lasts || jsonb_build_object(v_st.slot::text, v_lines);
      v_purse := v_purse - v_bgold;
      v_gold := v_gold + v_bgold;
      v_go := v_go + 1;
    end if;
    v_heroes := v_heroes || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'slot', v_st.slot, 'name', public.hr_character_name(p_uid, v_st.slot),
      'state', case when v_why is null then 'go' else 'no' end, 'why', v_why, 'detail', v_detail,
      'hunt', v_hunt, 'session', v_s.id, 'ended', v_s.end_reason, 'planned', case when v_planned then true end,
      'party', v_party is not null, 'preset', v_preset, 'hours', v_hours,
      'joins', case when v_st.party_with is not null then public.hr_character_name(p_uid, v_st.party_with) end,
      'bless', v_bless, 'bless_gold', case when v_bless is not null then v_bgold end,
      'loot', case when v_why is null then exists (select 1 from public.player_inventory i
                                                     join public.player_item_rules r on r.user_id = i.user_id and r.slot = i.slot and r.item_id = i.item_id
                                                    where i.user_id = p_uid and i.slot = v_st.slot and i.qty > 0 and not r.locked
                                                      and r.loot_rule in ('deposit', 'sell')) end,
      'job', case when v_st.active_kind in ('gather', 'artisan', 'training') then v_st.active_kind end,
      'after', v_st.after_choice)));
  end loop;
  -- THE SPLIT, once for the press: each going hero's `storage` lines are its share, in its own order; `short` is what its last hunt spent
  -- less the bag and that share.
  v_split := public.hr_hunt_draw_split(p_uid, v_wants, '{}'::jsonb);
  select coalesce(jsonb_agg(case when h.e->>'state' = 'go' then h.e || jsonb_build_object(
           'storage', coalesce((select jsonb_agg(jsonb_build_object('item', o.item, 'qty', (v_split->(h.e->>'slot')->>o.item)::bigint) order by o.n)
                                  from jsonb_array_elements_text(coalesce(v_orders->(h.e->>'slot'), '[]'::jsonb)) with ordinality o(item, n)
                                 where coalesce((v_split->(h.e->>'slot')->>o.item)::bigint, 0) > 0), '[]'::jsonb),
           'short', coalesce((select jsonb_agg(jsonb_build_object('item', l->>'item',
                                                 'qty', (l->>'need')::bigint - (l->>'held')::bigint - coalesce((v_split->(h.e->>'slot')->>(l->>'item'))::bigint, 0))
                                               order by n)
                                from jsonb_array_elements(coalesce(v_lasts->(h.e->>'slot'), '[]'::jsonb)) with ordinality x(l, n)
                               where (l->>'need')::bigint - (l->>'held')::bigint - coalesce((v_split->(h.e->>'slot')->>(l->>'item'))::bigint, 0) > 0),
                             '[]'::jsonb))
           else h.e end order by h.n), '[]'::jsonb) into v_heroes
    from jsonb_array_elements(v_heroes) with ordinality h(e, n);
  -- THE PRESS'S SPLIT IS THE TRANSACTION'S: the press (hr_carry_on) withdraws each going hero's lines itself, so each door finds its share
  -- decided (an empty entry) and draws nothing past it. The read (hr_carry_on_plan) clears it.
  begin
    v_g := nullif(current_setting('hr.depot_share', true), '')::jsonb;
  exception when others then v_g := null;
  end;
  if jsonb_typeof(v_g) is distinct from 'object' then v_g := '{}'::jsonb; end if;
  perform set_config('hr.depot_share', (v_g || jsonb_build_object(p_uid::text,
    coalesce((select jsonb_object_agg(k.key, '{}'::jsonb) from jsonb_each(v_wants) k), '{}'::jsonb)))::text, true);
  return jsonb_build_object('heroes', v_heroes, 'go', v_go, 'gold', v_gold,
    'wear_upgrades', coalesce((select c.wear_upgrades from public.company_plans c where c.user_id = p_uid), true));
end $fn$;

-- ── §4b THE CARD'S READ DECIDES NOTHING (RESTATED WHOLE: 1024-carry-on.sql's body + STORAGE-SHARE) ──
create or replace function public.hr_carry_on_plan(p_slots int[])
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- STORAGE-SHARE (1132-storage-share.sql): the plan marks its split on the transaction for the press's doors; a read clears that mark.
declare v_uid uuid := auth.uid(); v_r jsonb; v_g jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_carry_on_scope_ok(p_slots) then
    return public.hr_note_rejection('carry_on_plan', null, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := jsonb_build_object('ok', true) || public.hr_carry_on_plan_of(v_uid, p_slots);
  begin
    v_g := nullif(current_setting('hr.depot_share', true), '')::jsonb;
  exception when others then v_g := null;
  end;
  if jsonb_typeof(v_g) = 'object' then perform set_config('hr.depot_share', (v_g - v_uid::text)::text, true); end if;
  return v_r;
end $fn$;

do $mig$
declare v_f text; v_r text;
begin
  foreach v_f in array array['public.hr_hunt_draw_wants(uuid,integer,bigint,jsonb)', 'public.hr_hunt_draw_split(uuid,jsonb,jsonb)',
                             'public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)', 'public.hr_carry_on_plan_of(uuid,integer[])'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_f);
    foreach v_r in array array['hr_engine'] loop
      if exists (select 1 from pg_roles where rolname = v_r) then execute format('revoke all on function %s from %I', v_f, v_r); end if;
    end loop;
  end loop;
  -- the card's read keeps its grant (create or replace keeps it): authenticated only
  revoke execute on function public.hr_carry_on_plan(int[]) from public, anon, service_role;
  grant  execute on function public.hr_carry_on_plan(int[]) to authenticated;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: every restated body carries this file's marker; the helpers run for no client role and no engine; the read stays the
--     authenticated's alone; hygiene STRICT green
-- (b) THE SPLIT: wants that fit take each its want; a short Storage splits in proportion (largest remainder), never past Storage or a
--     want; the same wants split the same; a slot that wants nothing gets an empty share; Storage held back for another hero is not split
-- (c) ★ THE QA REPRO, a party start: Brannoc (slot 0, leader) drank 100 an hour, Ysolde (slot 1) 300 an hour, 146 Turnip Juice in
--     Storage: the party's Start gives Ysolde three quarters and Brannoc one (not all 146 to the first seat), Storage ends at 0, one
--     bank_withdraw row a hero
-- (d) CARRY ON: the same two, Storage short again: the card's lines are the split, the press withdraws exactly them, the hunts carry them
do $chk$
declare
  c_a  constant uuid := '000000d7-0000-4000-a000-0000001132a1';
  k    constant text := '000000d7-0000-4000-b000-0000';
  v jsonb; v_hunt text; v_n int; v_s uuid; v_f text; v_r text; v_plan jsonb; v_bags jsonb; v_ms bigint; v_want jsonb; v_split jsonb;
begin
  -- (a)
  foreach v_f in array array['public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)', 'public.hr_carry_on_plan_of(uuid,integer[])',
                             'public.hr_carry_on_plan(integer[])', 'public.hr_hunt_draw_wants(uuid,integer,bigint,jsonb)',
                             'public.hr_hunt_draw_split(uuid,jsonb,jsonb)'] loop
    if strpos((select replace(prosrc, chr(13), '') from pg_proc where oid = v_f::regprocedure), 'STORAGE-SHARE (1132') = 0 then
      raise exception 'storage-share §4(a): % is not this file''s body', v_f; end if;
  end loop;
  foreach v_f in array array['public.hr_hunt_draw_wants(uuid,integer,bigint,jsonb)', 'public.hr_hunt_draw_split(uuid,jsonb,jsonb)',
                             'public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)', 'public.hr_carry_on_plan_of(uuid,integer[])'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_f, 'execute') then
        raise exception 'storage-share §4(a): % is executable by %', v_f, v_r; end if;
    end loop;
  end loop;
  if has_function_privilege('anon', 'public.hr_carry_on_plan(integer[])', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_carry_on_plan(integer[])', 'execute') then
    raise exception 'storage-share §4(a): the card''s read is not the authenticated''s alone'; end if;
  perform public.hr_assert_grant_hygiene(true);
  begin
    update public.hr_hunt_config set enabled = true where id;
    v_hunt := 'mill_cellar';
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'storage-share §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);

    -- (b) THE SPLIT, on Storage the probe sets
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'turnip_juice', 146, now()), (c_a, 'cooked_shrimp', 1000, now());
    -- 146 x 100 / 400 = 36.5 and 146 x 300 / 400 = 109.5: the one unit left goes to the larger want
    v := public.hr_hunt_draw_split(c_a, '{"0": {"turnip_juice": 100, "cooked_shrimp": 40}, "1": {"turnip_juice": 300}, "2": {}}'::jsonb, '{}'::jsonb);
    if v is distinct from '{"0": {"turnip_juice": 36, "cooked_shrimp": 40}, "1": {"turnip_juice": 110}, "2": {}}'::jsonb then
      raise exception 'storage-share §4(b): 146 juice for wants 100 and 300 split %', v; end if;
    if public.hr_hunt_draw_split(c_a, '{"1": {"turnip_juice": 300}, "0": {"turnip_juice": 100}}'::jsonb, '{}'::jsonb)
       is distinct from '{"0": {"turnip_juice": 36}, "1": {"turnip_juice": 110}}'::jsonb then
      raise exception 'storage-share §4(b): the same wants split another way'; end if;
    -- 146 x 70 / 210 = 48.67 (rem 140), 146 x 70 / 210 again, 146 x 70 / 210 again: two units left, the two lowest slots take them
    if public.hr_hunt_draw_split(c_a, '{"2": {"turnip_juice": 70}, "0": {"turnip_juice": 70}, "1": {"turnip_juice": 70}}'::jsonb, '{}'::jsonb)
       is distinct from '{"0": {"turnip_juice": 49}, "1": {"turnip_juice": 49}, "2": {"turnip_juice": 48}}'::jsonb then
      raise exception 'storage-share §4(b): three equal wants split %',
        public.hr_hunt_draw_split(c_a, '{"2": {"turnip_juice": 70}, "0": {"turnip_juice": 70}, "1": {"turnip_juice": 70}}'::jsonb, '{}'::jsonb); end if;
    if public.hr_hunt_draw_split(c_a, '{"0": {"turnip_juice": 50}, "1": {"turnip_juice": 96}}'::jsonb, '{}'::jsonb)
       is distinct from '{"0": {"turnip_juice": 50}, "1": {"turnip_juice": 96}}'::jsonb then
      raise exception 'storage-share §4(b): wants that fit were not each taken whole'; end if;
    if public.hr_hunt_draw_split(c_a, '{"0": {"turnip_juice": 1}, "1": {"turnip_juice": 1}, "2": {"turnip_juice": 1}}'::jsonb, '{"turnip_juice": 145}'::jsonb)
       is distinct from '{"0": {"turnip_juice": 1}, "1": {}, "2": {}}'::jsonb then
      raise exception 'storage-share §4(b): one unit not held back went %',
        public.hr_hunt_draw_split(c_a, '{"0": {"turnip_juice": 1}, "1": {"turnip_juice": 1}, "2": {"turnip_juice": 1}}'::jsonb, '{"turnip_juice": 145}'::jsonb); end if;
    delete from public.account_bank where user_id = c_a;

    -- (c) THE QA REPRO through the real verbs: two heroes, each with a last hunt of an hour on the store's juice, one party
    for v_n in 0..1 loop
      v := public.hr_create_character(v_n);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'storage-share §4-harness: hero % refused: %', v_n, v; end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    delete from public.player_inventory where user_id = c_a and item_id = 'turnip_juice';
    for v_n in 0..1 loop
      delete from public.hr_rate_counters where user_id = c_a;
      v := public.hr_hunt_enter(v_n, v_hunt, '[]'::jsonb, 0, null, (k || '0000d13' || v_n)::uuid);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'storage-share §4-harness: hero %''s enter: %', v_n, v; end if;
      select id into v_s from public.hunt_sessions where user_id = c_a and slot = v_n and ended_at is null;
      perform public.hr_hunt_close(v_s, 'stamina', now(), true);
      update public.hunt_session_tally set paid_ms = 3600000, supplies = '{}'::jsonb,
             bought = jsonb_build_object('thin_turnip_juice', case when v_n = 0 then 100 else 300 end) where session_id = v_s;
    end loop;
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a and ended_at is not null;
    v_ms := least(coalesce(public.hr_stamina_of(c_a, 0, now()), 0), coalesce(public.hr_stamina_of(c_a, 1, now()), 0));
    if v_ms < 3600000 then raise exception 'storage-share §4-harness: the heroes hold % ms of stamina, want an hour or more', v_ms; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_invite_own(0, 1, (k || '0000d140')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'storage-share §4-harness: the own invite: %', v; end if;
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'turnip_juice', 146, now());
    -- each hero's want, by its own use: Ysolde three times Brannoc's; their split of 146 (the rule (b) proved)
    v_want := jsonb_build_object('0', public.hr_hunt_draw_wants(c_a, 0, public.hr_stamina_of(c_a, 0, now()), '{}'::jsonb),
                                 '1', public.hr_hunt_draw_wants(c_a, 1, public.hr_stamina_of(c_a, 1, now()), '{}'::jsonb));
    if not (coalesce((v_want->'1'->>'turnip_juice')::bigint, 0) between 3 * coalesce((v_want->'0'->>'turnip_juice')::bigint, 0) - 2
                                                                      and 3 * coalesce((v_want->'0'->>'turnip_juice')::bigint, 0) + 2)
       or coalesce((v_want->'0'->>'turnip_juice')::bigint, 0) < 146 then
      raise exception 'storage-share §4-harness: the wants read %, want Ysolde''s three times Brannoc''s and each over 146', v_want; end if;
    v_split := public.hr_hunt_draw_split(c_a, v_want, '{}'::jsonb);
    if (v_split->'0'->>'turnip_juice')::bigint + (v_split->'1'->>'turnip_juice')::bigint <> 146
       or not ((v_split->'1'->>'turnip_juice')::bigint between 108 and 111) then
      raise exception 'storage-share §4(c): 146 for wants % split %', v_want, v_split; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_start(0, v_hunt, (k || '0000d141')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'storage-share §4(c): the party start answered %', v; end if;
    select coalesce(jsonb_object_agg(h.slot::text, b.qty_loaded), '{}'::jsonb) into v_bags from public.hunt_bag b
      join public.hunt_sessions h on h.id = b.session_id where h.user_id = c_a and h.ended_at is null and b.item_id = 'turnip_juice';
    if v_bags is distinct from jsonb_build_object('0', v_split->'0'->'turnip_juice', '1', v_split->'1'->'turnip_juice')
       or exists (select 1 from public.account_bank where user_id = c_a and item_id = 'turnip_juice') then
      raise exception 'storage-share §4(c): the party start carried % (want the split %: not all 146 to the first seat), Storage holds %', v_bags, v_split,
        (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a); end if;
    if (select count(*) from public.player_ledger where user_id = c_a and intent = 'bank_withdraw' and item_id = 'turnip_juice') <> 2 then
      raise exception 'storage-share §4(c): the draws were not journalled one a hero'; end if;

    -- (d) CARRY ON: home again, 146 in Storage: the card says the split, the press withdraws exactly it
    perform public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    update public.hunt_sessions set entered_at = entered_at - interval '2 hours' where user_id = c_a and ended_at is not null;
    -- the newest hunt of 10 min or more is still each one's hour on the store's juice (the party's own lasted no time)
    delete from public.player_inventory where user_id = c_a and item_id = 'turnip_juice';
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'turnip_juice', 146, now())
      on conflict (user_id, item_id) do update set qty = excluded.qty;
    delete from public.hr_rate_counters where user_id = c_a;
    v_plan := public.hr_carry_on_plan_of(c_a, array[0, 1]);
    if (select jsonb_agg(h->'storage' order by (h->>'slot')::int) from jsonb_array_elements(v_plan->'heroes') h)
       is distinct from jsonb_build_array(jsonb_build_array(jsonb_build_object('item', 'turnip_juice', 'qty', v_split->'0'->'turnip_juice')),
                                          jsonb_build_array(jsonb_build_object('item', 'turnip_juice', 'qty', v_split->'1'->'turnip_juice'))) then
      raise exception 'storage-share §4(d): the card reads % (want the split %)', v_plan->'heroes', v_split; end if;
    v := public.hr_carry_on(array[0, 1], (v_plan->>'gold')::bigint, (k || '0000d142')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'went')::int <> 2 then raise exception 'storage-share §4(d): the press answered %', v - 'envelopes'; end if;
    select coalesce(jsonb_object_agg(h.slot::text, b.qty_loaded), '{}'::jsonb) into v_bags from public.hunt_bag b
      join public.hunt_sessions h on h.id = b.session_id where h.user_id = c_a and h.ended_at is null and b.item_id = 'turnip_juice';
    if v_bags is distinct from jsonb_build_object('0', v_split->'0'->'turnip_juice', '1', v_split->'1'->'turnip_juice')
       or exists (select 1 from public.account_bank where user_id = c_a and item_id = 'turnip_juice') then
      raise exception 'storage-share §4(d): the press''s hunts carry %, Storage holds %', v_bags,
        (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a); end if;

    raise exception using errcode = 'HRQ09', message = 'storage-share §4 complete - rolling back';
  exception when sqlstate 'HRQ09' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('hr.depot_share', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception 'storage-share §4: LEAKED a probe row'; end if;
  raise notice 'storage-share: one press splits Storage among the heroes it starts, by each one''s bar and use; all green';
end $chk$;
