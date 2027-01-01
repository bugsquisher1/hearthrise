-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/4031-account-item-rules.sql — ONE SET OF ITEM LOCKS AND LOOT RULES FOR THE ACCOUNT
--
-- STATUS: supabase/migration-notes/4031-account-item-rules.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md, by this file's name.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. A lock and a loot rule were each hero's own, so a sword locked on one hero was sold from another's bag, and one account set the same rule four times.
--   Tyler, 2026-12-28 (step 1 of the shared bag): one set for all of one player's heroes.
-- HOW. player_item_rules keeps its row per hero and every reader keeps reading it as before (a dozen bodies, the settle's among them). What changes is the ONE
--   WRITER, hr_item_rule_put: a lock or a rule it writes is written on every hero of the account. The restock count stays the hero's own (a setup carries it).
-- THE FOUR VERBS (hr_item_lock, hr_item_lock_many, hr_loot_rule_set, hr_loot_plan_copy) take the account's rules key before the hero's lock, so two presses never
--   cross, and NO LONGER ANSWER hunt_open. 1130-lever-sweep.sql (E-2) refused them because a settle reads both, so a change could be timed against a fight already
--   shown. Tyler's heroes hunt most of the hours someone plays, so a refusal kept locks shut exactly when an item is found. HELD INSTEAD, as a build is
--   (1005-lever-horizon.sql): the press is the hero's at once for every press the player makes (a sale, a move, a gift: hr_item_locked), and an open hunt plays
--   what stood before it for every window that starts at or before its seed horizon (hr_hunt_seed_horizon, about 34 s on). Page open or closed: the horizon
--   is the server's.
-- LOCKS: the account's key, the one hero named, and rule rows; never a second hero. player_item_rules' foreign key to player_state made every row written for
--   another hero wait on that hero, against the order a party's settle and Start take theirs, and PostgreSQL then undid one side: 11 of 12 party settles in the
--   security read of 2026-12-31. The key goes to the account instead, and a trigger clears a deleted hero's rows (tests/item-rules-race.mjs plays it).
-- NEW TABLE hunt_rule_holds (session_id, item_id, until, locked, loot_rule): written by hr_item_rule_put alone, one row a hero out hunting whose rule changes; a hold no
--   window can still start under is deleted by the next press, and a deleted session's with it (a trigger, not a foreign key, which would wait on the settle).
--   RLS on, no policy, no privilege. hr_item_lock_many takes 200 items a press (was 1,000), so one press never fills the table.
-- NEW (internal) hr_item_rule_hunt(user, slot, item): the lock and the rule a settle plays. Its readers: the engine's read (sell-to-cover, the bag's room), the
--   cover's re-proof, the pickup filter, the overflow to Storage and the company fire's sale. What reads a lock once a hunt has ended reads the newest.
-- COST: one index probe an item a settle asks about; nothing is written by a settle.
-- A NEW HERO starts with the account's locks and rules (trigger on player_state).
-- THE MERGE, once, for heroes that differ today: a lock on one is a lock on all. A Deposit rule goes to all. Sell, Don't Pick Up and an open plan go to all
--   UNLESS another hero holds the item now (in its bag, worn, in its hunt bag or on its way) with no rule on it: that hero kept it, so the item goes back to Keep and nothing it holds can be sold by the merge.
--   Two rules for one item: the one that loses least (Deposit, an open plan, Sell, Don't Pick Up). Measured on production 2026-12-28, read only: 310 items with a
--   rule, 201 of them not on every hero, 32 go back to Keep.
-- WHAT A CLIENT CAN DO WITH IT: nothing it could not do with one call a hero, and a rule changed in a hunt can't reach a fight already shown. No gold, item or XP moves; no other account is read or written.
-- EDGE: none. CLIENT: this file first: the page shows one hero's newest rules on every hero, and has no Copy Loot Rules press. REVERSIBLE: re-run 2026-10-25-bag-rules.sql's
--   hr_item_rule_put, state the ten functions of §2 and §2b as the files before this one do, drop the triggers and the holds, put the
--   foreign key back. The merge itself is not undone.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE HOLDS AND THE ONE WRITER ──
create table if not exists public.hunt_rule_holds (
  session_id uuid        not null,
  item_id    text        not null,
  until      timestamptz not null,
  locked     boolean     not null,
  loot_rule  text        not null,
  primary key (session_id, item_id, until)
);
comment on table public.hunt_rule_holds is '4031-account-item-rules.sql: the lock and loot rule an open hunt session plays for an item in every window starting at or before `until` (its seed horizon when the rule was changed). Written by hr_item_rule_put; read by hr_item_rule_hunt.';
alter table public.hunt_rule_holds enable row level security;
revoke all on public.hunt_rule_holds from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hunt_rule_holds', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.')
  on conflict (tbl, col) do nothing;

create or replace function public.hr_rule_holds_gone()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): a deleted hunt session's holds go with it
begin
  delete from public.hunt_rule_holds h using gone g where h.session_id = g.id;
  return null;
end $fn$;
revoke all on function public.hr_rule_holds_gone() from public, anon, authenticated, service_role;
drop trigger if exists hr_rule_holds_gone on public.hunt_sessions;
create trigger hr_rule_holds_gone after delete on public.hunt_sessions referencing old table as gone for each statement execute function public.hr_rule_holds_gone();

-- A rule row belongs to the account, not to a hero's row (LOCKS, above): §3's trigger clears a deleted hero's
alter table public.player_item_rules drop constraint if exists player_item_rules_char_fk;
alter table public.player_item_rules drop constraint if exists player_item_rules_user_fk;
alter table public.player_item_rules add constraint player_item_rules_user_fk foreign key (user_id) references auth.users (id) on delete cascade;

create or replace function public.hr_item_rule_hunt(p_user uuid, p_slot int, p_item text, out locked boolean, out loot_rule text)
language plpgsql stable set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): as a settle plays them: the earliest hold a window starting at the open session's settled_to is under, else the rule.
#variable_conflict use_column
begin
  select h.locked, h.loot_rule into locked, loot_rule
    from public.hunt_sessions s join public.hunt_rule_holds h on h.session_id = s.id and h.item_id = p_item and h.until >= s.settled_to
   where s.user_id = p_user and s.slot = p_slot and s.ended_at is null order by h.until limit 1;
  if found then return; end if;
  select r.locked, r.loot_rule into locked, loot_rule from public.player_item_rules r where r.user_id = p_user and r.slot = p_slot and r.item_id = p_item;
  if not found then locked := false; loot_rule := 'keep'; end if;
end $fn$;
revoke all on function public.hr_item_rule_hunt(uuid, integer, text) from public, anon, authenticated, service_role;

create or replace function public.hr_item_locked_hunt(p_user uuid, p_slot int, p_item text)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): hr_item_rule_hunt's lock alone, in one statement: a settle asks it once an item of the bag and of Storage
begin
  return coalesce(
    (select h.locked from public.hunt_sessions s join public.hunt_rule_holds h on h.session_id = s.id and h.item_id = p_item and h.until >= s.settled_to
      where s.user_id = p_user and s.slot = p_slot and s.ended_at is null order by h.until limit 1),
    (select r.locked from public.player_item_rules r where r.user_id = p_user and r.slot = p_slot and r.item_id = p_item), false);
end $fn$;
revoke all on function public.hr_item_locked_hunt(uuid, integer, text) from public, anon, authenticated, service_role;

create or replace function public.hr_item_rules_key(p_user uuid)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): the account's one key for its locks and rules, held to the end of the press and taken BEFORE any
-- hero's own lock by the four verbs that write them, and by a new hero's row (§3).
begin
  perform pg_advisory_xact_lock(hashtextextended('hr:item_rules:' || p_user::text, 0));
end $fn$;
revoke all on function public.hr_item_rules_key(uuid) from public, anon, authenticated, service_role;

create or replace function public.hr_item_holds_prune(p_user uuid)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): the holds no window can start under any more go, once a press, AFTER its hero's lock: a hunt's opening
-- deletes the hero's oldest session, and its holds, under that lock (tests/item-rules-race.mjs IR-7).
begin
  delete from public.hunt_rule_holds h using public.hunt_sessions x
   where x.user_id = p_user and h.session_id = x.id and (x.ended_at is not null or h.until < x.settled_to);
end $fn$;
revoke all on function public.hr_item_holds_prune(uuid) from public, anon, authenticated, service_role;

do $mig$
declare v_src text := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = 'public.hr_item_rule_put(uuid,integer,text,boolean,text,integer)'::regprocedure);
begin
  if position('hunt_rule_holds' in v_src) = 0 and md5(v_src) is distinct from 'a1c3bbb4f3274b3787a49b0c2b620e6d' then
    raise exception 'PIN: hr_item_rule_put is not the body this file restates (md5 %); re-derive', md5(v_src); end if;
end $mig$;
create or replace function public.hr_item_rule_put(p_user uuid, p_slot int, p_item text, p_locked boolean, p_rule text, p_restock int)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): the lock and the loot rule on every hero of the account, the restock count on p_slot alone.
-- A hero out hunting plays what stood before, until its seed horizon (hunt_rule_holds); a hold never ends before an earlier one of the item.
declare v_x record;
begin
  insert into public.hunt_rule_holds (session_id, item_id, until, locked, loot_rule)
    select s.id, p_item, greatest(public.hr_hunt_seed_horizon(s.id), (select max(h.until) from public.hunt_rule_holds h where h.session_id = s.id and h.item_id = p_item)),
           coalesce(r.locked, false), coalesce(r.loot_rule, 'keep')
      from public.hunt_sessions s left join public.player_item_rules r on r.user_id = s.user_id and r.slot = s.slot and r.item_id = p_item
     where s.user_id = p_user and s.ended_at is null
       and (coalesce(r.locked, false), coalesce(r.loot_rule, 'keep')) is distinct from (coalesce(p_locked, false), coalesce(p_rule, 'keep'))
    on conflict (session_id, item_id, until) do nothing;
  if not coalesce(p_locked, false) and coalesce(p_rule, 'keep') = 'keep' and coalesce(p_restock, 0) = 0 then
    delete from public.player_item_rules where user_id = p_user and slot = p_slot and item_id = p_item;
  else
    insert into public.player_item_rules as r (user_id, slot, item_id, locked, loot_rule, restock, updated_at)
      values (p_user, p_slot, p_item, coalesce(p_locked, false), coalesce(p_rule, 'keep'), coalesce(p_restock, 0), now())
      on conflict (user_id, slot, item_id) do update
        set locked = coalesce(p_locked, r.locked), loot_rule = coalesce(p_rule, r.loot_rule), restock = excluded.restock, updated_at = now()
        where (r.locked, r.loot_rule, r.restock) is distinct from (coalesce(p_locked, r.locked), coalesce(p_rule, r.loot_rule), excluded.restock);
  end if;
  for v_x in select ps.slot, coalesce(r.restock, 0) as restock from public.player_state ps
               left join public.player_item_rules r on r.user_id = ps.user_id and r.slot = ps.slot and r.item_id = p_item
              where ps.user_id = p_user and ps.slot <> p_slot
                and (coalesce(r.locked, false), coalesce(r.loot_rule, 'keep')) is distinct from (coalesce(p_locked, false), coalesce(p_rule, 'keep'))
              order by ps.slot loop
    if not coalesce(p_locked, false) and coalesce(p_rule, 'keep') = 'keep' and v_x.restock = 0 then
      delete from public.player_item_rules where user_id = p_user and slot = v_x.slot and item_id = p_item;
    else
      insert into public.player_item_rules as r (user_id, slot, item_id, locked, loot_rule, restock, updated_at)
        values (p_user, v_x.slot, p_item, coalesce(p_locked, false), coalesce(p_rule, 'keep'), v_x.restock, now())
        on conflict (user_id, slot, item_id) do update set locked = excluded.locked, loot_rule = excluded.loot_rule, updated_at = now();
    end if;
  end loop;
end $fn$;
revoke execute on function public.hr_item_rule_put(uuid, int, text, boolean, text, int) from public, anon, authenticated, service_role;

create or replace function public.hr_item_restock_put(p_user uuid, p_slot int, p_item text, p_restock int)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): one hero's restock count of one item, and nothing written where it stands already.
begin
  if coalesce(p_restock, 0) > 0 then
    insert into public.player_item_rules as r (user_id, slot, item_id, restock) values (p_user, p_slot, p_item, p_restock)
      on conflict (user_id, slot, item_id) do update set restock = excluded.restock, updated_at = now() where r.restock <> excluded.restock;
  else
    delete from public.player_item_rules where user_id = p_user and slot = p_slot and item_id = p_item and not locked and loot_rule = 'keep';
    update public.player_item_rules set restock = 0, updated_at = now() where user_id = p_user and slot = p_slot and item_id = p_item and restock <> 0;
  end if;
end $fn$;
revoke all on function public.hr_item_restock_put(uuid, int, text, int) from public, anon, authenticated, service_role;

-- ── §2 THE FOUR VERBS: ONE KEY FOR THE ACCOUNT, AND IN A HUNT TOO ──
-- Stated whole, as §2b's six are: each is the text installed before this file with the lines this file's name marks changed. A body that is neither
-- that text nor this one was changed by a file this one never read, and stops the apply.
do $mig$
declare v_f record; v_md5 text;
begin
  for v_f in select * from (values
    ('public.hr_item_lock(integer,text,boolean,uuid)', '895ad7b129c26f69151b81d2439032b0', '490fda8fd2620bd9d4fd486a3ae55c26'),
    ('public.hr_item_lock_many(integer,jsonb,boolean,uuid)', '0dc94153b6e0af5b440e64bbc8345b8c', 'eab44bb1e598d288b60c6e6031179eb6'),
    ('public.hr_loot_rule_set(integer,text,text,uuid)', 'f1fd1ffda78ee05a7406578a77562f4b', 'e00e64bd8a5f1dda3ea044bd9c60b9b5'),
    ('public.hr_loot_plan_copy(integer,integer,uuid)', 'c297895491e3a72db77e0d146356902b', 'e532b70e68808d578c39b9d798967e79')) q(sig, base, own) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_f.sig::regprocedure;
    if v_md5 not in (v_f.base, v_f.own) then raise exception '4031 BASE: % is not the text this file was written from (md5 %); re-derive', v_f.sig, v_md5; end if;
  end loop;
end $mig$;

CREATE OR REPLACE FUNCTION public.hr_item_lock(p_slot integer, p_item text, p_locked boolean, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_row public.player_item_rules%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('item_lock', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('item_lock', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' or p_locked is null then
    return public.hr_note_rejection('item_lock', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_verb := 'item_lock:' || p_item || ':' || case when p_locked then 'on' else 'off' end;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('item_lock', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.hr_items where item_id = p_item) then
    return public.hr_note_rejection('item_lock', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item', p_item)); end if;
  -- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): one press at a time for the account, taken before any hero; a hero out hunting plays it from its seed horizon
  perform public.hr_item_rules_key(v_uid);
  perform public.hr_hunt_lock(v_uid, p_slot);
  perform public.hr_item_holds_prune(v_uid);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('item_lock', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_row from public.player_item_rules where user_id = v_uid and slot = p_slot and item_id = p_item for update;
  perform public.hr_item_rule_put(v_uid, p_slot, p_item, p_locked, v_row.loot_rule, v_row.restock);
  v_r := jsonb_build_object('ok', true, 'bag_rules', public.hr_bag_rules_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_item_lock_many(p_slot integer, p_items jsonb, p_locked boolean, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_max_items constant int := 200;
  c_verb      constant text := 'item_lock_many';
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_verb text;
  v_item text;
  v_row  public.player_item_rules%rowtype;
  v_n    int := 0;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_locked is null or p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;
  if jsonb_array_length(p_items) > c_max_items then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'too_many_items', 'max', c_max_items)); end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ '^[a-z0-9_]{1,64}$')
     or (select count(distinct e #>> '{}') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;
  v_verb := c_verb || ':' || case when p_locked then 'on' else 'off' end || ':' || left(md5(p_items::text), 16);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select e.v #>> '{}' into v_item
    from jsonb_array_elements(p_items) with ordinality as e(v, i)
   where not exists (select 1 from public.hr_items where item_id = e.v #>> '{}')
   order by e.i limit 1;
  if v_item is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', v_item)); end if;
  -- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): one press at a time for the account, taken before any hero; a hero out hunting plays it from its seed horizon
  perform public.hr_item_rules_key(v_uid);
  perform public.hr_hunt_lock(v_uid, p_slot);
  perform public.hr_item_holds_prune(v_uid);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  for v_item in select e.v #>> '{}' from jsonb_array_elements(p_items) with ordinality as e(v, i) order by e.i loop
    select * into v_row from public.player_item_rules where user_id = v_uid and slot = p_slot and item_id = v_item for update;
    perform public.hr_item_rule_put(v_uid, p_slot, v_item, p_locked, v_row.loot_rule, v_row.restock);
    v_n := v_n + 1;
  end loop;
  v_r := jsonb_build_object('ok', true, 'count', v_n, 'bag_rules', public.hr_bag_rules_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_loot_rule_set(p_slot integer, p_item text, p_rule text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- Restated by 2027-01-23-loot-dispatch.sql: the item's loot plan (keep | deposit | sell, run by
-- hr_loot_dispatch in town) or the pickup filter (ignore). The plan's refusals by item are
-- hr_loot_plan_refusal's (start_kit, item_not_sellable, not_a_cache), the one answer Dispatch asks too.
-- 1438-ground-caches.sql: a cache may hold an open plan, run by hr_cache_open_many.
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_why text; v_row public.player_item_rules%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' or p_rule is null or p_rule not in ('keep', 'deposit', 'sell', 'ignore', 'open_gear', 'open_parts', 'open_coin') then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_verb := 'loot_rule_set:' || p_item || ':' || p_rule;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('loot_rule_set', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.hr_items where item_id = p_item) then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item', p_item)); end if;
  v_why := public.hr_loot_plan_refusal(p_item, p_rule);
  if v_why is not null then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', v_why, 'item', p_item)); end if;
  -- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): one press at a time for the account, taken before any hero; a hero out hunting plays it from its seed horizon
  perform public.hr_item_rules_key(v_uid);
  perform public.hr_hunt_lock(v_uid, p_slot);
  perform public.hr_item_holds_prune(v_uid);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('loot_rule_set', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_row from public.player_item_rules where user_id = v_uid and slot = p_slot and item_id = p_item for update;
  perform public.hr_item_rule_put(v_uid, p_slot, p_item, v_row.locked, p_rule, v_row.restock);
  v_r := jsonb_build_object('ok', true, 'bag_rules', public.hr_bag_rules_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_loot_plan_copy(p_slot integer, p_from integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'loot_plan_copy';
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_row  record;
  v_changed int := 0;
  v_skipped int := 0;
begin
  -- LOOT-PLAN-COPY (2027-04-24-loot-plan-copy.sql): hero p_slot's loot plan becomes hero p_from's, both the caller's own.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or p_from is null or p_from < 0 or p_from > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_from = p_slot then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb || ':' || p_from);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): one press at a time for the account, taken before any hero; a hero out hunting plays it from its seed horizon
  perform public.hr_item_rules_key(v_uid);
  perform public.hr_hunt_lock(v_uid, p_slot);
  perform public.hr_item_holds_prune(v_uid);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE SOURCE IS THIS ACCOUNT'S OR NOBODY'S: read under auth.uid() only, so another account's hero in that slot is no source.
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_from) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_source')); end if;
  for v_row in
    select item_id, coalesce(s.loot_rule, 'keep') as want, coalesce(d.loot_rule, 'keep') as have, d.locked, d.restock
      from (select r.item_id, r.loot_rule from public.player_item_rules r
             where r.user_id = v_uid and r.slot = p_from and r.loot_rule <> 'keep') s
      full join (select r.item_id, r.loot_rule, r.locked, r.restock from public.player_item_rules r
                  where r.user_id = v_uid and r.slot = p_slot) d using (item_id)
     order by item_id
  loop
    if v_row.want = v_row.have then continue; end if;
    if public.hr_loot_plan_refusal(v_row.item_id, v_row.want) is not null then v_skipped := v_skipped + 1; continue; end if;
    perform public.hr_item_rule_put(v_uid, p_slot, v_row.item_id, v_row.locked, v_row.want, v_row.restock);
    v_changed := v_changed + 1;
  end loop;
  v_r := jsonb_build_object('ok', true, 'from', p_from, 'changed', v_changed, 'skipped', v_skipped,
    'bag_rules', public.hr_bag_rules_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb || ':' || p_from, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

-- A setup put on writes its own hero's restock counts and nothing else: the locks and rules are the account's, never a setup's to say again. Restated
-- whole (its chain of splices was five deep); only the two restock loops differ from 2730-training-in-town.sql's.
do $mig$
declare v_src text := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = 'public.hr_hunt_preset_apply(integer,integer,uuid)'::regprocedure);
begin
  if position('hr_item_restock_put(' in v_src) = 0 and md5(v_src) is distinct from 'a200269b786d8560e41d6106542abf53' then
    raise exception 'PIN: hr_hunt_preset_apply is not the body this file restates (md5 %); re-derive', md5(v_src); end if;
end $mig$;
create or replace function public.hr_hunt_preset_apply(p_slot integer, p_preset integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $fn$
declare
  -- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): Use writes this hero's restock counts alone, never a lock or a loot rule (the account's).
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): GEAR FOLLOWS THE SETUP. Use switches the setup in use
  -- FIRST, then makes the worn set exactly the setup's gear (every catalogued slot: the named item, or nothing), all
  -- or nothing.
  -- SETUP-SWAP (2027-05-04-setup-swap-mid-hunt.sql; Tyler 2026-11-17 "Bar only, keep gear"): WITH A HUNT OPEN, Use switches the BAR
  -- only (the session's set: slots, conditions, fight options) and the setup in use, for a setup that fights as the worn set's
  -- discipline, on a hunt settled to within c_slack_ms; the worn gear stays on and stays its owner's (player_hunt_active.gear_set).
  -- SETUP-PIECES (1074-setup-pieces.sql): in town a slot the setup saved a Trait piece for asks for THAT piece (hr_apply's op {piece}),
  -- never a plain copy of its base; a saved piece no longer the account's refuses the switch by slot (piece_gone) before anything moves.
  -- SETUP-KEEPS (1794-setup-keeps-gear.sql): the setup's saved gear is what its last Save or hunt left (hr_setup_gear_write), so in town
  -- Use of the setup in use puts that gear back on; the setup being left takes the worn set first, under that writer's rule.
  -- SETUP-RINGS (1813-setup-ring-hands.sql): a ring fits either hand, so a setup's two rings go on whichever way leaves more of them where they
  -- are. A setup saved with the worn pair the other way round is no change, and a shared ring stays on.
  c_slack_ms constant bigint := 20000;
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_p public.player_hunt_presets%rowtype;
  v_s public.hunt_sessions%rowtype; v_st public.player_state%rowtype;
  v_delta jsonb := '{}'::jsonb; v_miss record; v_a jsonb; v_k text; v_row record;
  v_needs text; v_wears text; v_gone record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_preset is null or p_preset < 0 or p_preset > 7 then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'bad_preset')); end if;
  v_verb := 'hunt_preset_apply:' || p_preset;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hunt_preset_apply', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_p from public.player_hunt_presets where user_id = v_uid and slot = p_slot and preset = p_preset;
  if not found then return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_preset')); end if;
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    -- THE BAR ONLY, MID-HUNT. A pending Leave or ground change keeps its bar (hr_hunt_set_preset's rule).
    if v_s.leave_at is not null or v_s.change_at is not null then
      return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'hunt_leaving', 'session', v_s.id)); end if;
    if v_p.action_set <> 0 and not exists (select 1 from public.player_action_sets a
                                            where a.user_id = v_uid and a.slot = p_slot and a.preset = v_p.action_set) then
      return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_action_set', 'action_set', v_p.action_set)); end if;
    -- ONLY A SETUP THAT FIGHTS AS THE WORN SET: the same ability list (discipline); any other changes in town, where its gear goes on.
    v_needs := public.hr_setup_fights_as(v_uid, p_slot, v_p.gear);
    v_wears := public.hr_hunt_weapon_of(v_uid, p_slot);
    if (select r.discipline from public.hr_hunt_weapon_roles r where r.weapon_type = v_needs)
       is distinct from (select r.discipline from public.hr_hunt_weapon_roles r where r.weapon_type = v_wears) then
      return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'setup_needs_weapon',
        'needs', v_needs, 'wears', v_wears, 'session', v_s.id)); end if;
    -- SETTLED FIRST: the new bar plays from the hunt's settled point, never over a long unsettled past.
    if public.hr_hunt_gap_ms(v_s) > c_slack_ms then
      return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'settle_first',
        'unsettled_ms', public.hr_hunt_gap_ms(v_s))); end if;
    if v_s.preset is distinct from v_p.action_set then
      update public.hunt_sessions set preset = v_p.action_set, version = version + 1 where id = v_s.id;
    end if;
    -- THE SETUP IN USE, AND THE GEAR'S OWNER: whoever owned the worn gear keeps it (no row: set 0 did); switching back to it clears it.
    insert into public.player_hunt_active as a (user_id, slot, action_set, gear_set, updated_at)
      values (v_uid, p_slot, v_p.action_set, nullif(0, v_p.action_set), now())
      on conflict (user_id, slot) do update
        set gear_set = nullif(coalesce(a.gear_set, a.action_set), excluded.action_set), action_set = excluded.action_set, updated_at = now();
    v_r := jsonb_build_object('ok', true, 'bar_only', true, 'worn', '{}'::jsonb, 'action_set', v_p.action_set,
                              'session', public.hr_hunt_view(v_s.id));
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
    return v_r;
  end if;
  if v_st.active_kind <> 'idle' and v_s.id is null then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'activity_running', 'active_kind', v_st.active_kind)); end if;
  if v_p.action_set <> 0 and not exists (select 1 from public.player_action_sets a
                                          where a.user_id = v_uid and a.slot = p_slot and a.preset = v_p.action_set) then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_action_set', 'action_set', v_p.action_set)); end if;
  -- A SAVED PIECE THAT IS GONE (sold to the store: the row is deleted) is refused BY SLOT before anything moves: the setup never wears a
  -- plain copy of its base in its place.
  select s.equip_slot, v_p.gear->>s.equip_slot as item into v_gone
    from public.hr_equip_slots s
   where jsonb_typeof(v_p.pieces->s.equip_slot) = 'string'
     and not exists (select 1 from public.trait_pieces tp where tp.id = (v_p.pieces->>s.equip_slot)::uuid and tp.user_id = v_uid)
   order by s.equip_slot limit 1;
  if v_gone.equip_slot is not null then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'piece_gone',
      'equip_slot', v_gone.equip_slot, 'item', v_gone.item)); end if;
  -- THE RINGS (SETUP-RINGS): the saved pair as it is, or the other way round when that leaves more hands as they are; the saved row is untouched.
  select w.gear, w.pieces into v_p.gear, v_p.pieces
    from (values (0, v_p.gear, v_p.pieces),
                 (1, v_p.gear   || jsonb_build_object('ring1', v_p.gear->'ring2',   'ring2', v_p.gear->'ring1'),
                     v_p.pieces || jsonb_build_object('ring1', v_p.pieces->'ring2', 'ring2', v_p.pieces->'ring1'))) w(turned, gear, pieces)
   order by (select count(*) from unnest(array['ring1', 'ring2']) h(hand)
              left join public.player_equipment e on e.user_id = v_uid and e.slot = p_slot and e.equip_slot = h.hand
             where case when jsonb_typeof(w.pieces->h.hand) = 'string'
                        then exists (select 1 from public.trait_pieces tp where tp.user_id = v_uid and tp.worn_slot = p_slot
                                       and tp.worn_equip_slot = h.hand and tp.base = e.item_id and tp.id::text = w.pieces->>h.hand)
                        else (w.gear->>h.hand) is not distinct from e.item_id end) desc, w.turned
   limit 1;
  -- THE GEAR: every catalogued equip slot whose worn unit is not the setup's: its saved piece ({piece}, no op while that piece is worn there
  -- on its base), else its item (JSON null = take it off).
  select coalesce(jsonb_object_agg(x.equip_slot, x.want), '{}'::jsonb) into v_delta
    from (select s.equip_slot,
                 case when jsonb_typeof(v_p.pieces->s.equip_slot) = 'string' then jsonb_build_object('piece', v_p.pieces->>s.equip_slot)
                      when jsonb_typeof(v_p.gear->s.equip_slot) = 'string' then v_p.gear->s.equip_slot else 'null'::jsonb end as want,
                 e.item_id as worn,
                 (select tp.id::text from public.trait_pieces tp
                   where tp.user_id = v_uid and tp.worn_slot = p_slot and tp.worn_equip_slot = s.equip_slot and tp.base = e.item_id) as worn_piece
            from public.hr_equip_slots s
            left join public.player_equipment e on e.user_id = v_uid and e.slot = p_slot and e.equip_slot = s.equip_slot) x
   where case when jsonb_typeof(x.want) = 'object' then x.worn_piece is distinct from (x.want->>'piece')
              else (x.want #>> '{}') is distinct from x.worn end;
  -- A missing item is refused BY NAME before anything moves (hr_apply re-proves it). A piece needs no bag stack.
  select n.item, n.need, coalesce(pi.qty, 0) as have into v_miss
    from (select d.value #>> '{}' as item, count(*) as need from jsonb_each(v_delta) d
           where jsonb_typeof(d.value) = 'string' group by 1) n
    left join public.player_inventory pi on pi.user_id = v_uid and pi.slot = p_slot and pi.item_id = n.item
   where coalesce(pi.qty, 0) < n.need order by n.item limit 1;
  if v_miss.item is not null then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'missing_item',
      'item', v_miss.item, 'have', v_miss.have, 'need', v_miss.need)); end if;
  -- THE SWITCH, THEN THE GEAR, AS ONE: the setup being left takes its upgrades (SETUP-KEEPS), this one is in use and its own gear's owner
  -- again (gear_set null); a refused equip (a piece worn by another hero, listed, or the switch dark) rolls all of it back.
  begin
    if p_preset <> public.hr_hunt_gear_set(v_uid, p_slot) then perform public.hr_setup_gear_write(v_uid, p_slot); end if;
    insert into public.player_hunt_active as a (user_id, slot, action_set, gear_set, updated_at) values (v_uid, p_slot, v_p.action_set, null, now())
      on conflict (user_id, slot) do update set action_set = excluded.action_set, gear_set = null, updated_at = now();
    if v_delta <> '{}'::jsonb then
      v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem,
               jsonb_build_object('equip', v_delta, 'journal', jsonb_build_object('kind', 'equip', 'intent', v_verb)));
      if coalesce(v_a->>'ok', 'false') <> 'true' then
        raise exception using errcode = 'HR895', message = 'setup_gear_refused'; end if;
    end if;
  exception when sqlstate 'HR895' then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, v_a || jsonb_build_object('ok', false));
  end;
  -- THE RESTOCK TARGETS (only items a supply offer still sells).
  for v_row in select r.item_id from public.player_item_rules r
                where r.user_id = v_uid and r.slot = p_slot and r.restock > 0 and not (v_p.restock ? r.item_id) order by r.item_id loop
    perform public.hr_item_restock_put(v_uid, p_slot, v_row.item_id, 0);
  end loop;
  for v_k in select x.key from jsonb_each(v_p.restock) x
              where jsonb_typeof(x.value) = 'number' and (x.value #>> '{}')::numeric between 1 and 1000
                and exists (select 1 from public.hr_shop_supply_offers o where o.item_id = x.key and o.kind <> 'tool') order by x.key loop
    perform public.hr_item_restock_put(v_uid, p_slot, v_k, (v_p.restock->>v_k)::numeric::int);
  end loop;
  v_r := jsonb_build_object('ok', true, 'worn', v_delta, 'action_set', v_p.action_set,
                            'bag_rules', public.hr_bag_rules_view(v_uid, p_slot));
  if v_delta = '{}'::jsonb then
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  end if;
  return v_r;
end $fn$;

-- ── §2b WHAT A SETTLE READS ──
-- Stated whole. The one change in each of the first five: hr_item_locked_hunt in place of hr_item_locked (a press in a hunt waits for its seed horizon);
-- in hr_hunt_loot_rules, the rule through hr_item_rule_hunt in place of the join on player_item_rules.
do $mig$
declare v_f record; v_md5 text;
begin
  for v_f in select * from (values
    ('public.hr_hunt_member_read(public.hunt_sessions)', '4f23c90b606941823cab12cfba6eab7f', 'be263ef49802744aaf420454b21e1b3c'),
    ('public.hr_hunt_room_of(uuid,uuid,jsonb)', '6b5ccf27a1d10e0378917248fc88f406', 'f9131c2180ad2b592d6acbc3e53f94d3'),
    ('public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', '2a2427cf5bc77633060f2cfaea86c4fe', 'e3fddb06cdb0d9b64ae5ebb5dff487a3'),
    ('public.hr_hunt_loot_home(uuid,integer,uuid)', 'b8ade68ceb297150c5ea04aebbe6964e', '7d3c5408a50fdf11fad20c8afc4b020e'),
    ('public.hr_flame_settle(uuid,text,jsonb)', 'ddd9c3482da3318fe575d6302fddee51', 'd9b79cbf7ead7f042411646648fce624'),
    ('public.hr_hunt_loot_rules(uuid,integer,uuid,uuid,jsonb,timestamp with time zone)', '00a39317b7b8d4a93b9f39748dad2064', '323916114674fbb123b99543930ca2f8')) q(sig, base, own) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_f.sig::regprocedure;
    if v_md5 not in (v_f.base, v_f.own) then raise exception '4031 BASE: % is not the text this file was written from (md5 %); re-derive', v_f.sig, v_md5; end if;
  end loop;
end $mig$;

CREATE OR REPLACE FUNCTION public.hr_hunt_member_read(p_s hunt_sessions)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- LEVER-HORIZON (1005-lever-horizon.sql): the preset, options, bar, supply setting and First target are the WINDOW'S setup
  -- (hr_hunt_setup_of: a lever pulled inside the seed horizon plays from the first window past it); target_kind is the instance
  -- read's to overlay and drop.
  select jsonb_build_object(
    'id', p_s.id, 'hunt', p_s.hunt_id, 'preset', (st.v->>'preset')::int, 'version', p_s.version,
    -- CALL-SERIES (2027-04-24-boss-call-series.sql): in a called room the engine's hunt starts with the FIGHT in progress (its limit and
    -- its quiet clock are a fight's); the series is the server's and the engine never counts one.
    'hunt_from_ms', ceil(extract(epoch from coalesce(p_s.fight_from, p_s.hunt_from)) * 1000)::bigint,
    'settled_to_ms', ceil(extract(epoch from p_s.settled_to) * 1000)::bigint,
    'next_swing_at_ms', ceil(extract(epoch from p_s.next_swing_at) * 1000)::bigint,
    'swing_index', p_s.swing_index,
    'hours_limit', p_s.hours_limit,
    -- TRAINING-LIMITS (1709-training-limits.sql): the trained skill's level this session ends at (src/core/hunt/training.js trainingReads), or null
    'stop_level', p_s.stop_level,
    'leave_at_ms', case when p_s.leave_at is null then null else ceil(extract(epoch from p_s.leave_at) * 1000)::bigint end,
    'change_at_ms', case when p_s.change_at is null then null else ceil(extract(epoch from p_s.change_at) * 1000)::bigint end,
    'change_to', p_s.change_to,
    -- CARRY-HORIZON (1129-carry-horizon.sql): the instant the session's next mid-hunt carry lands (hunt_sessions.carry_at, the earliest
    -- hunt_bag_pending line); the edge cuts a window there (hunt-settle.js carryStopMs), so it joins at its first swing on both doors.
    'carry_at_ms', case when p_s.carry_at is null then null else ceil(extract(epoch from p_s.carry_at) * 1000)::bigint end,
    'bag', coalesce((select jsonb_object_agg(b.item_id, jsonb_build_object(
                       'loaded', b.qty_loaded, 'left', b.qty_left, 'essential', b.essential))
                     from public.hunt_bag b where b.session_id = p_s.id), '{}'::jsonb),
    'enabled', coalesce((select c.enabled from public.hr_hunt_config c where c.id), false),
    -- THE STAMINA POOL AT THE WINDOW START and the cap it rests to (premium).
    'stamina_ms', public.hr_stamina_of(p_s.user_id, p_s.slot, p_s.settled_to),
    'stamina_max_ms', public.hr_stamina_cap(p_s.user_id, p_s.slot, p_s.settled_to),
    -- TRAINING-GEAR (2027-04-23-training-gear.sql): on a training ground, the item time this window may play (hr_training_gear_budget of
    -- its trained skill); null on any other ground.
    'train_boost_ms', (select public.hr_training_gear_budget(p_s.user_id, p_s.slot, t.skill) from public.hr_training_grounds t where t.hunt_id = p_s.hunt_id),
    -- THE STORE (catalogue). STORE-BY-SLOT (2026-11-04): a bar slot names the ONE item a
    -- use spends (Tyler 2026-10-21); no hunt tier picks one.
    -- STORE-STEP (1062-store-step.sql): each row at the price a use costs THIS hero this window (hr_store_price at hr_store_step,
    -- taken once: the scalar sub-select is an init plan), the price hr_hunt_apply_member charges.
    'basics', coalesce((select jsonb_object_agg(b.basic_id, jsonb_build_object('kind', b.kind,
                          'price', pr.v->b.basic_id,
                          'heals', b.heals, 'mana', b.mana, 'partner', b.partner,
                          -- CHARGE-SHEAF (1097-charge-sheaf.sql): the uses one buy of the row gives
                          'sheaf', b.sheaf))
                          from public.hr_hunt_basic_supplies b
                          -- 1628-settle-leaf-functions.sql: the whole list at that step, once
                          cross join (select public.hr_store_prices(public.hr_store_step(p_s.instance_id, p_s.user_id, p_s.slot)) as v offset 0) pr), '{}'::jsonb),
    -- THE HERO'S SETTINGS (options) and BAR, its supply setting and floor: the window's (LEVER-HORIZON).
    'options', st.v->'options',
    'bar', st.v->'bar',
    'gold_floor', (st.v->>'gold_floor')::bigint,
    'supply_source', st.v->>'supply_source',
    'on_empty', st.v->>'on_empty',
    -- CHARGE-SHEAF (1097-charge-sheaf.sql): THE SHEAF's uses in hand (hunt_session_tally.carry), spent before any buy
    'carry', coalesce((select t.carry from public.hunt_session_tally t where t.session_id = p_s.id), '{}'::jsonb),
    'target_kind', st.v->'target_kind',
    -- WHAT SELL-TO-COVER MAY SELL: this session's own loot of the cover items, still in the bag.
    'cover', coalesce((select jsonb_object_agg(c.item_id, jsonb_build_object('unit', c.unit,
                 'avail', greatest(0, least(
                   coalesce((select pi.qty from public.player_inventory pi
                              where pi.user_id = p_s.user_id and pi.slot = p_s.slot and pi.item_id = c.item_id), 0),
                   coalesce((t.loot->>c.item_id)::numeric, 0)::bigint - coalesce((t.covered->>c.item_id)::bigint, 0)))))
                 from public.hr_hunt_cover_items c
                 left join public.hunt_session_tally t on t.session_id = p_s.id
                -- NEVER A LOCKED ITEM (hook: hr_item_locked, 2026-10-25-bag-rules.sql).
                where not public.hr_item_locked_hunt(p_s.user_id, p_s.slot, c.item_id)), '{}'::jsonb))
    from (select public.hr_hunt_setup_of(p_s) as v offset 0) st

  ) as hr_q(v) limit 1);
end
$function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_room_of(p_session uuid, p_user uuid, p_state jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_slot int; v_loot jsonb; v_free int; v_home jsonb; v_out int;
  v_bag jsonb := coalesce(p_state->'inventory', '{}'::jsonb); v_cap int := (p_state->'state'->>'bank_cap')::int;
begin
  -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): THE ROOM A HUNT'S LOOT HAS, for the engine alone (src/core/member.js counts the inventory for its room and
  -- reads it for nothing else): `state.bank_cap` is the bag's size and Storage's free spaces. A kind Storage holds has a place there already, so it
  -- takes no space: one the bag doesn't hold stands in `inventory` as 1 with a space of its own, and one this hunt picked up that hr_hunt_loot_home
  -- may send home gives its space back. A kind the player locked, or a supply the hunt carries, stays in the bag and is counted there.
  -- A bag 80 kinds short of full (the supplies, at most 20, come home to it too) can't fill in one window (a ground drops at most 42) and is not read further.
  if v_cap is null or (select count(*) from jsonb_object_keys(v_bag)) + 80 <= v_cap then return p_state; end if;
  select h.slot, t.loot into v_slot, v_loot from public.hunt_sessions h left join public.hunt_session_tally t on t.session_id = h.id where h.id = p_session;
  v_free := greatest(0, public.hr_storage_room_cap(p_user) - public.hr_storage_room_used(p_user));
  select coalesce(jsonb_object_agg(k.item_id, 1) filter (where not v_bag ? k.item_id), '{}'::jsonb),
         count(*) filter (where not v_bag ? k.item_id or coalesce((v_loot->>k.item_id)::numeric, 0) >= (v_bag->>k.item_id)::numeric)
    into v_home, v_out
    from (select a.item_id from public.account_bank a where a.user_id = p_user
          union select l.item_id from public.market_listings l where l.user_id = p_user) k
   where not exists (select 1 from public.hunt_bag b where b.session_id = p_session and b.item_id = k.item_id and b.qty_left > 0)
     and not public.hr_item_locked_hunt(p_user, v_slot, k.item_id);
  if v_free + v_out = 0 then return p_state; end if;
  return p_state || jsonb_build_object('state', (p_state->'state') || jsonb_build_object('bank_cap', v_cap + v_free + v_out), 'inventory', v_home || v_bag);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_apply_member(p_instance uuid, p_user uuid, p_slot integer, p_session uuid, p_intent uuid, p_delta jsonb, p_hunt jsonb, p_analyzer jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- The combat skills a death costs (src/data/skills.js COMBAT_SKILLS: the catalogue's `combat` rows, so a renamed or new
  -- combat skill is priced with no body edit; 2027-01-31-inner-flame.sql); the Level is priced as `level`.
  c_xp_skills constant text[] := array(select k.skill_id from public.hr_skills k where k.cat = 'combat' order by k.skill_id);
  c_day_ms    constant bigint := 86400000;
  v_s     public.hunt_sessions%rowtype;
  v_ver   bigint;
  v_a     jsonb;
  v_h     jsonb;
  v_hunt  jsonb;
  v_to    timestamptz;
  v_dx    jsonb; v_nd int; v_el jsonb; v_k text; v_v jsonb;
  v_lost  jsonb := '{}'::jsonb; v_rate int;
  v_xp0   jsonb := '{}'::jsonb; v_ev0 bigint := 0;
  v_n bigint; v_cur bigint; v_lv0 int; v_fin int; v_fi int; v_r record;
  v_stam  jsonb; v_cap bigint; v_sat timestamptz; v_s0 bigint; v_e bigint;
  v_win bigint; v_paid bigint; v_nsw bigint; v_tick bigint;
  v_lx0 bigint; v_vit jsonb; v_mana bigint; v_def bigint;
  v_lfrom int; v_lto int;  -- DEATH-SHARE (2027-03-25-death-share.sql): the hero's Level before and after the death's debit
  v_buys jsonb; v_cost bigint := 0; v_units bigint := 0; v_items jsonb := '{}'::jsonb;
  v_price bigint; v_kind text; v_bk jsonb := '{}'::jsonb; v_day jsonb := '{}'::jsonb; v_ukind jsonb := '{}'::jsonb;
  v_cons int; v_off int; v_ammo_max int;
  v_gold_now bigint; v_cover jsonb; v_cgold bigint := 0; v_cunits bigint := 0; v_citems jsonb := '{}'::jsonb;
  v_unit bigint; v_avail bigint; v_supply jsonb; v_floor bigint;
  v_kills bigint; v_ground public.hr_hunt_grounds%rowtype; v_kmax bigint;
  v_dz jsonb;  -- DANGER-SCALE (1056-danger-scale.sql): the scale's bound inputs, null off it
  v_sstep int;  -- STORE-STEP (1062-store-step.sql): the step this window's store uses are priced at (hr_store_step)
  v_c0 jsonb; v_carry jsonb; v_suse jsonb;  -- CHARGE-SHEAF (1097-charge-sheaf.sql): the stored carry, the proposed one, the store's uses a kind
  v_dmax bigint; v_pass bigint;  -- DENSITY-BOUNDS: the catalogue's ceiling on any pick; what the ground presents at once
  v_vb_gold bigint; v_vb_xp bigint; v_vb_h bigint; v_vb_item text; v_magic bigint;
  v_unit_id int;
  v_bless jsonb;  -- the blessing hook's answer (hr_blessing_take, 2026-10-25-blessings.sql)
  v_loot  jsonb;  -- the loot filter's answer (hr_hunt_loot_rules, 2026-10-25-bag-rules.sql)
  -- BENCH-RESUME (2027-04-24-bench-resume.sql): step (7)'s five locals went with it to hr_hunt_resume.
  v_train boolean;  -- TRAINING (2027-04-16-combat-training.sql): this session trains on a training ground (hr_training_grounds)
  v_call  boolean;  -- CALL-SERIES (2027-04-24-boss-call-series.sql): this session fights in a called room (hr_boss_calls)
  v_mode  public.hr_session_modes%rowtype;  -- SESSION-MODES (2027-04-23-session-modes.sql): the instance's mode, frozen at its start
  v_tw    jsonb;  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): this window's climb (hr_tower_check), or null off the Tower
begin
  if p_user is null or p_slot is null or p_session is null or p_intent is null
     or p_delta is null or jsonb_typeof(p_delta) <> 'object' or p_hunt is null or jsonb_typeof(p_hunt) <> 'object' then
    perform public.hr_reject('bad_arguments'); end if;
  -- (1) THE CHARACTER LOCK (hr_apply's key) and the session — of THIS instance.
  v_s := public.hr_hunt_lock(p_user, p_slot);
  if v_s.id is null or v_s.id <> p_session or v_s.instance_id <> p_instance then
    perform public.hr_reject('no_hunt', jsonb_build_object('session', p_session)); end if;
  -- (2a) THE STORED INDEX (a key that already landed falls through: hr_apply replays it).
  if jsonb_typeof(p_hunt->'swing_from') is distinct from 'number' or (p_hunt->>'swing_from') !~ '^[0-9]{1,15}$' then
    perform public.hr_reject('bad_swing'); end if;
  if (p_hunt->>'swing_from')::bigint <> v_s.swing_index
     and not exists (select 1 from public.player_intents i where i.user_id = p_user and i.intent_id = p_intent) then
    perform public.hr_reject('session_moved', jsonb_build_object('swing_index', v_s.swing_index)); end if;
  select version into v_ver from public.player_state where user_id = p_user and slot = p_slot;
  if v_ver is null then perform public.hr_reject('no_character'); end if;
  -- STORE-STEP (1062-store-step.sql): THE STEP THIS WINDOW'S STORE USES ARE PRICED AT, taken once and before any credit (hr_apply
  -- moves the Level below): on the Danger scale the depth the stored world stood at as the window opened (hr_hunt_apply_instance
  -- writes the new world only after every member has landed), off it the hero's Level. The member read priced the engine's store at
  -- the same step, so the bill below is the one the engine spent from the purse.
  v_sstep := public.hr_store_step(p_instance, p_user, p_slot);
  begin v_to := (p_hunt->>'to')::timestamptz;
  exception when others then perform public.hr_reject('bad_window'); end;
  if v_to is null then perform public.hr_reject('bad_window'); end if;

  -- (2b) THE PRICE OF THE DEATH, shape only: at most one death a settle (it ends the hunt),
  --      priced as `level` and the combat skills.
  v_dx := p_hunt->'death_xp';
  -- LIVE-EVENTS (2027-03-22-live-events.sql): `xp_event` is this member's own (kept on the tally below), never the session half's.
  -- TOWER-CLIMB: `tower` is this member's own (its cleared floors, re-proved below), never the session half's.
  -- CHARGE-SHEAF (1097-charge-sheaf.sql): `carry` is this member's own (THE SHEAF, proved below), never the session half's.
  v_hunt := p_hunt - 'death_xp' - 'stamina' - 'buys' - 'cover' - 'unit_id' - 'tick_ms' - 'xp_event' - 'tower' - 'carry';
  v_nd := case when jsonb_typeof(p_delta->'deaths') = 'array' then jsonb_array_length(p_delta->'deaths') else 0 end;
  if v_dx is null and v_nd = 0 then v_dx := '[]'::jsonb; end if;
  if v_dx is null or jsonb_typeof(v_dx) <> 'array' or jsonb_array_length(v_dx) <> v_nd or v_nd > 1 then
    perform public.hr_reject('bad_death_xp'); end if;
  for v_el in select value from jsonb_array_elements(v_dx) loop
    if jsonb_typeof(v_el) <> 'object' then perform public.hr_reject('bad_death_xp'); end if;
    for v_k, v_v in select key, value from jsonb_each(v_el) loop
      if (v_k <> 'level' and v_k <> all (c_xp_skills)) or jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[0-9]{1,12}$' then
        perform public.hr_reject('bad_death_xp'); end if;
      if (v_v #>> '{}')::bigint > 0 then
        v_lost := v_lost || jsonb_build_object(v_k, coalesce((v_lost->>v_k)::bigint, 0) + (v_v #>> '{}')::bigint);
      end if;
    end loop;
  end loop;
  if v_lost <> '{}'::jsonb then
    -- DEATH-SHARE: one formula, a share of the TOTAL Level XP (no alternative base row).
    v_rate := public.hr_hunt_limit('death_xp_permille');
    if v_rate is null then perform public.hr_reject('catalogue_missing'); end if;
  end if;
  -- (2c) THE STAMINA POOL, shape only; the start value is the DATABASE's.
  v_stam := p_hunt->'stamina';
  -- TRAINING (2027-04-16-combat-training.sql): a training session spends no stamina and proposes none (a JSON null, src/core/combat-sim.js);
  -- the pool is never written here, so it rests while the hero trains (hr_stamina_of from its last stamp).
  v_train := exists (select 1 from public.hr_training_grounds t where t.hunt_id = v_s.hunt_id);
  -- CALL-SERIES (2027-04-24-boss-call-series.sql): a called room's TIME spends no stamina (each fight is charged as it starts: hr_boss_call,
  -- hr_boss_call_step), so its window's pool is the server's alone: whatever the engine proposes (null; a number from an engine that
  -- predates this file) is ignored. Unlike training the pool does NOT rest in the room: it is stamped unchanged below.
  v_call := exists (select 1 from public.hr_boss_calls c where c.hunt_id = v_s.hunt_id);
  if v_train then
    if v_stam is null or jsonb_typeof(v_stam) <> 'null' then perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'training')); end if;
  elsif v_call then
    if v_stam is not null and jsonb_typeof(v_stam) not in ('null', 'number') then perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'call')); end if;
  elsif v_stam is null or jsonb_typeof(v_stam) <> 'number' or (v_stam #>> '{}') !~ '^[0-9]{1,12}$' then
    perform public.hr_reject('bad_stamina'); end if;
  -- The cap over the window: premium_until only ever rises, so it is the
  -- larger of the caps at its two ends.
  v_cap := greatest(public.hr_stamina_cap(p_user, p_slot, v_s.settled_to), public.hr_stamina_cap(p_user, p_slot, v_to));
  if v_cap is null then perform public.hr_reject('catalogue_missing'); end if;
  select stamina_at, level_xp into v_sat, v_lx0 from public.player_state where user_id = p_user and slot = p_slot;
  if v_sat is not null and v_sat > v_s.settled_to then perform public.hr_reject('stamina_ahead'); end if;
  v_s0 := public.hr_stamina_of(p_user, p_slot, v_s.settled_to);
  -- (2d) THE STORE, shape only (re-priced and debited below).
  v_buys := coalesce(p_hunt->'buys', '{}'::jsonb);
  if jsonb_typeof(v_buys) <> 'object' or (select count(*) from jsonb_object_keys(v_buys)) > 20
     or exists (select 1 from jsonb_each(v_buys) x
                 where x.key !~ '^[a-z0-9_]{1,64}$' or jsonb_typeof(x.value) <> 'number' or (x.value #>> '{}') !~ '^[0-9]{1,9}$') then
    perform public.hr_reject('bad_buys'); end if;
  v_cover := coalesce(p_hunt->'cover', '{}'::jsonb);
  if jsonb_typeof(v_cover) <> 'object' or (select count(*) from jsonb_object_keys(v_cover)) > 64
     or exists (select 1 from jsonb_each(v_cover) x
                 where x.key !~ '^[a-z0-9_]{1,64}$' or jsonb_typeof(x.value) <> 'number' or (x.value #>> '{}') !~ '^[0-9]{1,9}$') then
    perform public.hr_reject('bad_cover'); end if;
  -- CHARGE-SHEAF (1097-charge-sheaf.sql): THE SHEAF's uses still in hand at the window's end, shape only (proved in (5b)); none said, none.
  v_carry := coalesce(p_hunt->'carry', '{}'::jsonb);
  if jsonb_typeof(v_carry) <> 'object' or (select count(*) from jsonb_object_keys(v_carry)) > 20
     or exists (select 1 from jsonb_each(v_carry) x
                 where x.key !~ '^[a-z0-9_]{1,64}$' or jsonb_typeof(x.value) <> 'number' or (x.value #>> '{}') !~ '^[1-9][0-9]{0,8}$') then
    perform public.hr_reject('bad_carry'); end if;
  -- (2e) THE HERO'S UNIT and the analyzer tally, shape only.
  if p_hunt ? 'unit_id' and jsonb_typeof(p_hunt->'unit_id') <> 'null'
     and (jsonb_typeof(p_hunt->'unit_id') <> 'number' or (p_hunt->>'unit_id') !~ '^[0-9]{1,6}$') then
    perform public.hr_reject('bad_unit'); end if;
  v_unit_id := case when jsonb_typeof(p_hunt->'unit_id') = 'number' then (p_hunt->>'unit_id')::int end;
  if p_analyzer is not null and jsonb_typeof(p_analyzer) <> 'null'
     and (jsonb_typeof(p_analyzer) <> 'object'
          or exists (select 1 from jsonb_object_keys(p_analyzer) k where k not in ('dealt', 'taken', 'healed', 'fight', 'report'))
          -- HUNT-REPORT (1053-hunt-report.sql): the report's counters, shape only; the database adds `dry` from its own rows
          or (p_analyzer ? 'report' and not public.hr_hunt_report_ok(p_analyzer->'report'))
          or (p_analyzer ? 'fight' and not public.hr_boss_fight_ok(p_analyzer->'fight', v_s.hunt_id)) -- CALL-OUT: one room's record
          or not public.hr_hunt_tally_ok(coalesce(p_analyzer->'dealt', '{}'::jsonb), array['byAbility', 'byElement'])
          or not public.hr_hunt_tally_ok(coalesce(p_analyzer->'taken', '{}'::jsonb), array['byMonster', 'byElement'])
          or not public.hr_hunt_tally_ok(coalesce(p_analyzer->'healed', '{}'::jsonb), array['bySource'])) then
    perform public.hr_reject('bad_analyzer'); end if;
  select * into v_ground from public.hr_hunt_grounds g where g.hunt_id = v_s.hunt_id;
  if not found then perform public.hr_reject('no_ground', jsonb_build_object('hunt', v_s.hunt_id)); end if;
  -- SESSION-MODES (2027-04-23-session-modes.sql): THE INSTANCE'S MODE, frozen by the server when it started (hunt_instances.session_mode,
  -- hr_hunt_mode_freeze, from its own ground catalogue), never an intent's or the edge's. Its row bounds the death (6) and its Blessings.
  select m.* into v_mode from public.hunt_instances i join public.hr_session_modes m on m.mode_id = i.session_mode where i.id = p_instance;
  if not found then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'session_mode')); end if;
  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): WHAT THE MODE PAYS (its coin, drops and Bestiary; the engine's one door is src/core/hunt-rewards.js):
  -- a window that pays what its mode does not is refused whole, before hr_apply writes a thing (hr_mode_pays names the first thing it pays).
  v_k := public.hr_mode_pays(v_mode.mode_id, p_delta);
  if v_k is not null then perform public.hr_reject('mode_pays', jsonb_build_object('mode', v_mode.mode_id, 'what', v_k)); end if;
  v_k := null;
  -- TOWER-CLIMB: THE CLIMB'S FLOORS, re-proved against the run's own record before anything is written (hr_tower_check: the floors one after
  -- another from the run's next floor, no faster than the stair; the most one kill of the floors it stood on). Null off the Tower.
  v_tw := public.hr_tower_check(p_session, p_hunt, v_s.settled_to, v_to);
  -- DENSITY-BOUNDS (2026-11-16-hunt-density-bounds.sql): what the ground can present at once is its as-built
  -- rows plus every pocket's pull at the density the SERVER froze for this instance when it opened
  -- (hunt_instances.density, hr_hunt_density_freeze; the engine plays exactly it, hr_hunt_instance_read).
  -- An instance opened before the freeze existed reads the catalogue's ceiling (density_max). Never a
  -- client or edge number, never today's action-set row.
  v_dmax := coalesce((select i.density from public.hunt_instances i where i.id = p_instance)::bigint,
                     public.hr_hunt_limit('density_max'));
  if v_dmax is null or v_dmax < 0 then perform public.hr_reject('catalogue_missing', jsonb_build_object('limit', 'density_max')); end if;
  v_pass := v_ground.spawns::bigint + v_ground.pockets::bigint * v_dmax;
  -- DANGER-SCALE (1056-danger-scale.sql): a hunt on the scale presents its step's pull (at most a full box a pocket), and a cleared pack
  -- stands again after the scale's short wait; null off the scale, and nothing moves.
  v_dz := public.hr_danger_of(p_instance);
  if v_dz is not null then
    v_pass := v_ground.spawns::bigint + v_ground.pockets::bigint * greatest(v_dmax, (v_dz->>'pull_max')::bigint);
    v_ground.respawn_ms := least(v_ground.respawn_ms, (v_dz->>'respawn_ms')::int);
  end if;
  select coalesce(jsonb_object_agg(skill_id, xp), '{}'::jsonb) into v_xp0
    from public.player_skills where user_id = p_user and slot = p_slot and skill_id = any (c_xp_skills);
  select coalesce(max(id), 0) into v_ev0 from public.hunt_session_events where session_id = p_session;

  -- CALL-OUT (2027-03-12-boss-call.sql): A CALLED ROOM PAYS NOTHING, by any route: refused whole, before hr_apply writes a thing.
  if exists (select 1 from public.hr_boss_calls c where c.hunt_id = v_s.hunt_id and public.hr_boss_call_pays(p_delta, c.monster_id) is not null) then
    perform public.hr_reject('called_pays', jsonb_build_object('hunt', v_s.hunt_id)); end if;
  -- TRAINING (2027-04-16-combat-training.sql): A TRAINING WINDOW PAYS ITS SKILL AND NOTHING ELSE, refused whole before hr_apply writes a thing
  -- (hr_training_window: an allowlist, the trained skill's key only, no Level XP, no coin, no item, no kill, no death, a time bound).
  if v_train then perform public.hr_training_window(p_user, p_slot, v_s.hunt_id, v_s.settled_to, v_to, p_delta); end if;

  -- BOSS-DAILY (2027-04-25-boss-daily.sql): A KEYED HALL'S BOSS PAYS HIS DROPS ONCE A DAY PER HERO. The window's claim (its journal's
  -- `prize`, said only when the engine made this hero's roll) stamps today's row or finds it taken (hr_boss_prize_take): a prize row passes
  -- only on a fresh stamp, one piece at most, beside the boss's journalled kill; otherwise it is taken off the delta here, before hr_apply
  -- writes a thing. Any other hunt costs this one comparison (a hall's room is its ground's id and _hall) and one key test of its journal.
  if right(v_s.hunt_id, 5) = '_hall' or coalesce(p_delta #> '{journal,meta}', '{}'::jsonb) ? 'prize' then
    p_delta := public.hr_boss_prize_take(p_user, p_slot, p_session, p_intent, v_s.hunt_id, p_delta);
  end if;

  -- SEC-C3 (1129-carry-horizon.sql; Security review 2026-12-04 part C, C-3): THE BOUNDS THAT READ THE HERO read it BEFORE this window's
  -- credit: the Danger scale's Level XP ceiling (hr_danger_bound, the hero's Level and the two under it, off player_state.level_xp: still
  -- v_lx0 here) and the magic bound's max mana (hr_vitals_of). Read after hr_apply, a forged Level XP credit lifted its own ceiling.
  v_win := floor(extract(epoch from (v_to - v_s.settled_to)) * 1000)::bigint;
  if v_dz is not null then
    v_dz := public.hr_danger_bound(p_instance, p_user, p_slot, v_win);
  end if;
  v_vit := public.hr_vitals_of(p_user, p_slot);
  -- (3) THE VALUE HALF: hr_apply, every row it writes stamped with the session.
  perform set_config('hr.hunt_session', p_session::text, true);
  v_a := public.hr_apply(p_user, p_slot, v_ver, p_intent, p_delta);
  perform set_config('hr.hunt_session', '', true);
  if coalesce(v_a->>'ok', 'false') <> 'true' then
    perform public.hr_reject(coalesce(v_a->>'error', 'apply_failed'), v_a);
  end if;
  if coalesce(v_a->>'replayed', 'false') = 'true' then
    return jsonb_build_object('ok', true, 'replayed', true);
  end if;

  -- (4) THE KILL BOUND: the kills THIS settle's stamped rows journal, held to
  --     what the ground presents at once (v_pass) times the respawns the window's time admits.
  v_win := floor(extract(epoch from (v_to - v_s.settled_to)) * 1000)::bigint;
  select coalesce(sum(case when jsonb_typeof(l.meta->'kills') = 'number' then (l.meta->>'kills')::numeric else 0 end), 0)::bigint
    into v_kills
    from public.player_ledger l
   where l.session_id = p_session and l.kind <> 'hunt'
     and l.id > coalesce((select t.ledger_hwm from public.hunt_session_tally t where t.session_id = p_session), 0)
     and l.at >= now() - interval '25 hours';
  v_kmax := v_pass * (greatest(v_win, 0) / v_ground.respawn_ms + 2);
  if v_kills > v_kmax then
    perform public.hr_reject('kills_over', jsonb_build_object('kills', v_kills, 'max', v_kmax, 'window_ms', v_win, 'pass', v_pass));
  end if;
  -- (4c) THE VALUE BOUND, against the ground's own monsters.
  v_vb_h := public.hr_hunt_limit('value_headroom');
  select coalesce(max(b.gold_max), 0), coalesce(max(b.xp_max), 0) into v_vb_gold, v_vb_xp
    from public.hr_hunt_kill_bounds b
   where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id);
  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): a climb's kills are bounded by the floors it stood on (hr_tower_floors, through hr_tower_check),
  -- and EVERY mode's XP by its share of a kill (hr_session_modes.xp_pm; a hunt's 1000 moves nothing).
  if v_tw is not null then v_vb_xp := greatest(v_vb_xp, (v_tw->>'xp_max')::bigint); end if;
  if v_mode.xp_pm <> 1000 then v_vb_xp := ceil(v_vb_xp * v_mode.xp_pm / 1000.0)::bigint; end if;
  -- THE MAGIC BOUND reads the hero's OWN max mana (hr_vitals_of): a full pool, then its regen at the
  -- Inner Flame rate plus the most a drink every lane restores, every minute; x the largest ability
  -- multiplier (hr_hunt_abilities) on top of the per-mana rate.
  -- SEC-C3: v_vit was read before the credit (above).
  v_mana := (v_vit->>'max_mana')::bigint;
  v_magic := ceil((v_mana + (greatest(v_win, 0) / 60000 + 1)
                   * (ceil(v_mana * public.hr_hunt_limit('mana_regen_pct_min') * (v_vit->>'regen_pm')::int / 100000.0)
                      + public.hr_hunt_limit('drink_mana_per_min_max')))
                  * public.hr_hunt_limit('magic_xp_permille') / 1000.0
                  * greatest(1000, coalesce(public.hr_hunt_limit('magic_xp_mult_max'), 1000)) / 1000.0)::bigint;
  -- THE DEFENSE BOUND: every swing interval of the window, every foe the ground can engage at once
  -- (what it presents at once, at most a full box twice over or the density ceiling), at the highest level it spawns, the block multiple.
  v_def := ceil((greatest(v_win, 0) / public.hr_hunt_limit('swing_interval_ms') + 1)
                * least(v_pass, greatest(v_dmax, 16))
                * greatest(coalesce((select max(public.hr_monster_level(sp.monster_id)) from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id), 0),
                           -- TOWER-CLIMB: a climb's monsters stand at the floor's Level
                           coalesce((v_tw->>'level')::bigint, 0))
                * public.hr_hunt_limit('defense_xp_level_permille') / 1000.0 * public.hr_hunt_limit('block_mult'))::bigint;
  -- DANGER-SCALE (1056-danger-scale.sql): the stored world's stance and step re-proved (hr_danger_bound raises on one it cannot accept),
  -- and what one kill on the scale may pay: XP at the step's health, Level XP at the hero's own Level share, coin at the depth ratio.
  -- Each only widens the tier bound; a world that plays the tier keeps it.
  -- SEC-C3: v_dz is hr_danger_bound's answer, read before the credit (above); null off the scale and on a tier hunt.
  if v_dz is not null then
    v_vb_gold := greatest(v_vb_gold, ceil(v_vb_gold * (v_dz->>'coin_pm')::numeric / 1000.0)::bigint);
    v_vb_xp := greatest(v_vb_xp, ceil(v_vb_xp * (v_dz->>'hp_pm')::numeric / 1000.0)::bigint, (v_dz->>'level_xp_max')::bigint);
  end if;
  if jsonb_typeof(p_delta->'gold') = 'number' and (p_delta->>'gold')::numeric > v_kills * v_vb_gold * v_vb_h then
    perform public.hr_reject('value_over', jsonb_build_object('what', 'gold', 'gold', p_delta->'gold', 'kills', v_kills,
      'max', v_kills * v_vb_gold * v_vb_h)); end if;
  if jsonb_typeof(p_delta->'xp') = 'object'
     and (select coalesce(sum(greatest(0, (e.value #>> '{}')::numeric)), 0) from jsonb_each(p_delta->'xp') e
           where jsonb_typeof(e.value) = 'number') > ((v_kills + v_pass) * v_vb_xp + v_magic + v_def) * v_vb_h then
    perform public.hr_reject('value_over', jsonb_build_object('what', 'xp', 'kills', v_kills, 'pass', v_pass,
      'max', ((v_kills + v_pass) * v_vb_xp + v_magic + v_def) * v_vb_h)); end if;
  -- THE LEVEL XP BOUND (kills only): the journalled kills x the most one kill of the ground pays.
  -- LIVE-EVENTS: the Level XP bound grows by this account's own live dial over this window's span, and by nothing else.
  if jsonb_typeof(p_delta->'level_xp') = 'number' and (p_delta->>'level_xp')::numeric
       > v_kills * v_vb_xp * v_vb_h * public.hr_live_xp_max_pm(p_user, v_s.hunt_id, v_s.settled_to, v_to) / 1000.0 then
    perform public.hr_reject('value_over', jsonb_build_object('what', 'level_xp', 'level_xp', p_delta->'level_xp', 'kills', v_kills,
      'max', v_kills * v_vb_xp * v_vb_h)); end if;
  -- CALL-SERIES: a called room journals no kill, so its items are held by its own bound instead (hr_boss_call_pays above: only the window
  -- his kill fell in, only his table, at most its count), never by kills x the ground's spawns.
  -- GEAR-CUTS (1249-gear-cuts-family-bound.sql; S-110): a plain piece's row lands as its base OR one of its cuts (hr_item_cuts), one unit a
  -- row a kill, and the kill bounds name the base alone: every positive unit of a family (the base and each cut, summed) is held to the
  -- kills x the BASE id's per-kill count, so a forged window cannot land a row's count once per cut.
  if jsonb_typeof(p_delta->'items') = 'object' and not v_call then
    select g.fam into v_vb_item from (
      select coalesce(c.base_id, e.key) as fam, sum((e.value #>> '{}')::numeric) as qty
        from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
       where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0
       group by 1) g
     where g.qty > v_kills * coalesce((
             select max(coalesce((b.drops->>g.fam)::numeric, 0)) from public.hr_hunt_kill_bounds b
              where b.monster_id in (select sp.monster_id from public.hr_hunt_ground_spawns sp where sp.hunt_id = v_s.hunt_id)), 0)
     order by 1
     limit 1;
    if v_vb_item is not null then
      perform public.hr_reject('value_over', jsonb_build_object('what', 'item', 'item', left(v_vb_item, 64),
        'qty', (select sum((e.value #>> '{}')::numeric) from jsonb_each(p_delta->'items') e left join public.hr_item_cuts c on c.cut_id = e.key
                 where coalesce(c.base_id, e.key) = v_vb_item and jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric > 0),
        'kills', v_kills)); end if;
  end if;

  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): THE CLIMB, WRITTEN (hr_tower_write: each floor a room of the run's kills, then the run's top (the
  -- chest's key mint) and the hero's best), after every bound above held and before the session half can end the session.
  if v_tw is not null then perform public.hr_tower_write(p_user, p_slot, p_session, v_tw, v_kills, v_to); end if;

  -- (5a) THE STAMINA POOL, RE-PROVED AND WRITTEN (before the session half,
  --      whose `stamina` end proof reads this row). Every swing of a hunt drains
  --      (there is no knockout to rest in): P = swings x interval, the window is
  --      P to the millisecond, and E = max(0, S0 − P) exactly; an empty pool walks
  --      no swing.
  if jsonb_typeof(p_hunt->'paid_ms') is distinct from 'number'
     or jsonb_typeof(p_hunt->'swing_to') is distinct from 'number'
     or (p_hunt->>'paid_ms')::numeric not between 0 and 1e12
     or (p_hunt->>'swing_to')::numeric not between 0 and 1e15 then
    perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'shape')); end if;
  v_e    := (v_stam #>> '{}')::bigint;
  v_paid := (p_hunt->>'paid_ms')::numeric::bigint;
  v_nsw  := (p_hunt->>'swing_to')::numeric::bigint - v_s.swing_index;
  if v_win < 0 or v_nsw < 0 or v_paid > v_win or v_paid < v_win - 1 then
    perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'window', 'window_ms', v_win, 'paid_ms', v_paid)); end if;
  v_tick := public.hr_hunt_limit('swing_interval_ms');
  if v_tick is null or v_tick <= 0 or v_paid <> v_nsw * v_tick then
    perform public.hr_reject('bad_clock', jsonb_build_object('paid_ms', v_paid, 'swings', v_nsw, 'interval_ms', v_tick)); end if;
  -- TRAINING (2027-04-16-combat-training.sql): a training window drains nothing and stamps nothing (the clock above is still re-proved).
  -- CALL-SERIES: a called room's window drains nothing and RESTS nothing: the pool as it stood at the window's start, stamped at its end.
  if v_call then
    v_e := v_s0;
    update public.player_state set stamina_ms = v_e, stamina_at = v_to where user_id = p_user and slot = p_slot;
  elsif not v_train then
    if v_e <> greatest(0, v_s0 - v_paid) then
      perform public.hr_reject('bad_stamina', jsonb_build_object('why', 'bound', 'from_ms', v_s0, 'ms', v_e, 'paid_ms', v_paid)); end if;
    if v_s0 <= 0 and v_nsw > 0 then perform public.hr_reject('end_missing', jsonb_build_object('reason', 'stamina')); end if;
    update public.player_state set stamina_ms = v_e, stamina_at = v_to where user_id = p_user and slot = p_slot;
  end if;

  -- (5b) THE STORE: sell-to-cover first, then every store use, priced by the
  --      catalogue, under the hero's own setting, capped, debited, journalled.
  -- LEVER-HORIZON (1005-lever-horizon.sql): the WINDOW'S setup (hr_hunt_setup_of: held past a lever inside the seed horizon), the
  -- one the engine played; its supply keys are hr_hunt_supply_of's.
  v_supply := public.hr_hunt_setup_of(v_s);
  v_floor := (v_supply->>'gold_floor')::bigint;
  if v_cover <> '{}'::jsonb then
    for v_k, v_v in select key, value from jsonb_each(v_cover) order by key loop
      v_n := (v_v #>> '{}')::bigint;
      continue when v_n = 0;
      select c.unit into v_unit from public.hr_hunt_cover_items c where c.item_id = v_k;
      if v_unit is null then perform public.hr_reject('not_coverable', jsonb_build_object('item', v_k)); end if;
      -- NOTHING SELLS A LOCKED ITEM (hook: hr_item_locked; hr_hunt_member_read never offers one).
      if public.hr_item_locked_hunt(p_user, p_slot, v_k) then perform public.hr_reject('item_locked', jsonb_build_object('item', v_k)); end if;
      select least(
               coalesce((select pi.qty from public.player_inventory pi where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_k), 0),
               coalesce((select (t.loot->>v_k)::numeric from public.hunt_session_tally t where t.session_id = p_session), 0)::bigint
               + greatest(0, coalesce(case when jsonb_typeof(p_delta->'items'->v_k) = 'number' then (p_delta->'items'->>v_k)::numeric end, 0))::bigint
               - coalesce((select (t.covered->>v_k)::bigint from public.hunt_session_tally t where t.session_id = p_session), 0))
        into v_avail;
      if v_n > coalesce(v_avail, 0) then
        perform public.hr_reject('cover_over', jsonb_build_object('item', v_k, 'units', v_n, 'avail', v_avail)); end if;
      delete from public.player_inventory where user_id = p_user and slot = p_slot and item_id = v_k and qty = v_n;
      update public.player_inventory set qty = qty - v_n where user_id = p_user and slot = p_slot and item_id = v_k;
      v_citems := v_citems || jsonb_build_object(v_k, jsonb_build_object('qty', v_n, 'unit', v_unit));
      v_cgold := v_cgold + v_n * v_unit;
      v_cunits := v_cunits + v_n;
      v_unit := null; v_avail := null;
    end loop;
    if v_cgold > 0 then
      -- THE ACCOUNT PURSE (2026-12-15-account-gold.sql), locked by hr_hunt_apply_instance.
      v_gold_now := public.hr_purse_move(p_user, v_cgold, 0);
      insert into public.player_ledger (user_id, slot, kind, intent, gold, qty, meta, session_id, purse)
        values (p_user, p_slot, 'hunt', 'vendor_cover', v_cgold, -v_cunits,
                jsonb_build_object('reason', 'vendor_cover', 'items', v_citems, 'gold', v_cgold), p_session, v_gold_now);
      update public.hunt_session_tally t
         set covered = public.hr_jsonb_add(t.covered, (select coalesce(jsonb_object_agg(i.key, (i.value->>'qty')::bigint), '{}'::jsonb)
                                                          from jsonb_each(v_citems) i)),
             cover_gold = t.cover_gold + v_cgold
       where t.session_id = p_session;
      insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
        values (p_session, p_user, p_slot, 'cover', v_to, jsonb_build_object('n', v_cunits, 'gold', v_cgold));
    end if;
    -- Loot is sold only to pay the store: a window that sold and bought nothing is refused.
    if v_buys = '{}'::jsonb then perform public.hr_reject('cover_unspent'); end if;
  end if;
  -- THE LOOT FILTER (hook: hr_hunt_loot_rules): sell / ignore on pickup, online or not, after cover.
  v_loot := public.hr_hunt_loot_rules(p_user, p_slot, p_session, p_intent, p_delta->'items', v_to);
  perform set_config('hr.hunt_session', '', true);
  v_cons := (select l.ms from public.hr_hunt_lanes l where l.lane = 'consumable' and l.active);
  v_off  := (select l.ms from public.hr_hunt_lanes l where l.lane = 'offense' and l.active);
  v_ammo_max := public.hr_hunt_limit('ability_ammo_max');
  if v_cons is null or v_off is null or v_ammo_max is null then perform public.hr_reject('catalogue_missing'); end if;
  -- Own uses per kind (the bag lines the session half will debit).
  select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into v_ukind from (
    select q.kind as k, sum((u.value #>> '{}')::bigint) as n
      from jsonb_each(case when jsonb_typeof(p_hunt->'uses') = 'object' then p_hunt->'uses' else '{}'::jsonb end) u
      join public.hr_hunt_supplies q on q.item_id = u.key
     where jsonb_typeof(u.value) = 'number' group by q.kind) a;
  if v_buys <> '{}'::jsonb then
    for v_k, v_v in select key, value from jsonb_each(v_buys) order by key loop
      v_n := (v_v #>> '{}')::bigint;
      continue when v_n = 0;
      -- STORE-STEP (1062-store-step.sql): a use costs the row's price at the buyer's store step, never the row's list price.
      select public.hr_store_price(q.basic_id, v_sstep), q.kind into v_price, v_kind from public.hr_hunt_basic_supplies q where q.basic_id = v_k;
      if v_price is null then perform public.hr_reject('not_for_sale', jsonb_build_object('item', v_k)); end if;
      -- THE STORE IS USED ONLY ON THE HERO'S OWN SETTING (spec §3.4 #5-7).
      if not (v_supply->>'supply_source' = 'store' or v_supply->>'on_empty' = 'switch') then
        perform public.hr_reject('store_off', jsonb_build_object('item', v_k)); end if;
      v_bk := v_bk || jsonb_build_object(v_kind, coalesce((v_bk->>v_kind)::bigint, 0) + v_n);
      v_items := v_items || jsonb_build_object(v_k, jsonb_build_object('qty', v_n, 'price', v_price));
      v_cost := v_cost + v_n * v_price;
      v_units := v_units + v_n;
      v_price := null; v_kind := null;
    end loop;
    select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into v_day from (
      select q.kind as k, sum((x.value->>'qty')::bigint) as n
        from public.player_ledger l, jsonb_each(case when jsonb_typeof(l.meta->'items') = 'object' then l.meta->'items' else '{}'::jsonb end) x
        join public.hr_hunt_basic_supplies q on q.basic_id = x.key
       where l.user_id = p_user and l.slot = p_slot and l.kind = 'hunt' and l.intent = 'supply_buy'
         and l.at >= public.hr_utc_day_start(now()) group by q.kind) a;
    -- PER UTC DAY: the food-and-drink lane's buys, and the shots, over 24 h.
    if coalesce((v_bk->>'heal')::bigint, 0) + coalesce((v_day->>'heal')::bigint, 0)
         + coalesce((v_bk->>'mana')::bigint, 0) + coalesce((v_day->>'mana')::bigint, 0) > c_day_ms / v_cons + 1
       or coalesce((v_bk->>'ammo')::bigint, 0) + coalesce((v_day->>'ammo')::bigint, 0)
            > c_day_ms / v_tick + 1 + (c_day_ms / v_off + 1) * (v_ammo_max + 1) then
      perform public.hr_reject('too_many_buys', jsonb_build_object('why', 'day', 'bought', v_bk, 'today', v_day)); end if;
    -- THE STORE BILL IS PAID FROM THE ACCOUNT PURSE AFTER EVERY MEMBER'S CREDITS
    -- (2026-12-15-account-gold.sql). This member's bill rides back to hr_hunt_apply_instance
    -- (`_purse`, stripped there): once every member of the instance has applied, it debits
    -- each bill under the account's row lock (never below 0), journals its supply_buy row
    -- and holds each account to the lowest floor of its heroes that bought. Heroes of one
    -- account in one instance spend the ONE purse in time order (the engine shares it), so
    -- only that whole-window order can be re-proved; any member-by-member order could dip.
    -- MEMBER-WRITE-ONCE (2027-04-08-member-write-once.sql): the bill's tally increments (bought, supply_gold) are written
    -- with the analyzer's, in the one tally write after the session half (THE ANALYZER TALLY below). Nothing reads them between.
  end if;
  -- PER WINDOW, OWN + STORE TOGETHER: food and drink share ONE lane (consumable,
  -- consumables.js laneMs); a shot or a rune is at most one a swing (the ranged
  -- basic) plus every ability cast's on the offense lane.
  -- CHARGE-SHEAF (1097-charge-sheaf.sql): THE SHEAF, PROVED (hr_charge_carry): each store row's uses this window are its stored carry,
  -- plus its sheaf a buy, less the carry proposed; nothing carried that was not bought, no buy beside a use in hand. The bound below reads
  -- those uses (a carried use is a use), the bill above stays the buys.
  v_c0 := coalesce((select t.carry from public.hunt_session_tally t where t.session_id = p_session), '{}'::jsonb);
  v_suse := public.hr_charge_carry(v_c0, v_buys, v_carry);
  if coalesce((v_suse->>'heal')::bigint, 0) + coalesce((v_suse->>'mana')::bigint, 0) + coalesce((v_ukind->>'heal')::bigint, 0)
       + coalesce((v_ukind->>'mana')::bigint, 0) > v_win / v_cons + 1
     or coalesce((v_suse->>'ammo')::bigint, 0) + coalesce((v_ukind->>'ammo')::bigint, 0)
       > v_nsw + 1 + (v_win / v_off + 1) * (v_ammo_max + 1) then
    perform public.hr_reject('too_many_uses', jsonb_build_object('bought', v_bk, 'store', v_suse, 'used', v_ukind, 'window_ms', v_win));
  end if;

  -- (5) THE SESSION HALF (2026-10-23-hunt-supply-ledger.sql).
  -- The session half's gold_out proof reads the purse less this window's own bill (paid later).
  perform set_config('hr.purse_pending', v_cost::text, true);
  v_h := public.hr_hunt_settle_session(p_user, p_slot, p_session, v_hunt);
  perform set_config('hr.purse_pending', '', true);
  if coalesce(v_h->>'ok', 'true') = 'false' then perform public.hr_reject(coalesce(v_h->>'error', 'hunt_settle_refused'), v_h); end if;
  -- TRAINING (2027-04-16-combat-training.sql): THE YARD'S NEXT HOUR, at its first instant (the edge cuts a yard window there, src/core/hunt/training.js
  -- trainingStopMs): paid from the account purse out of what this window's own store bill and the hero's floor leave, or the session ends gold_out
  -- right there (hr_training_hour). Its end, if any, rides the answer, so the resume below and the edge read it as any end.
  if v_train then v_h := public.hr_training_hour(p_user, p_slot, p_session, v_to, v_cost, v_floor, v_h); end if;
  -- CALL-SERIES (2027-04-24-boss-call-series.sql): THE ROOM'S WIN AND ITS NEXT FIGHT (hr_boss_call_step): the win is proved from this window's
  -- own kill and counted; a held end is charged its next fight or closed, as the room's plan says. Its end, if any, rides the answer.
  if v_call then v_h := public.hr_boss_call_step(p_user, p_slot, p_session, p_delta, v_h); end if;
  -- LIVE-EVENTS: THE EVENT'S PART of this window's Level XP, apart on the tally (a best leaves it out). Never more than the window's Level XP,
  --   nor more than the account's own dial could add to it (a floor a kill, so the window's kills on top), and none with no event live.
  if p_hunt ? 'xp_event' then
    if jsonb_typeof(p_hunt->'xp_event') is distinct from 'number' or (p_hunt->>'xp_event') !~ '^[0-9]{1,15}$'
       or (p_hunt->>'xp_event')::numeric > coalesce(case when jsonb_typeof(p_delta->'level_xp') = 'number' then (p_delta->>'level_xp')::numeric end, 0)
       or (p_hunt->>'xp_event')::numeric > (select case when q.m = 1000 then 0
              else coalesce(case when jsonb_typeof(p_delta->'level_xp') = 'number' then (p_delta->>'level_xp')::numeric end, 0) * (q.m - 1000) / q.m + v_kills end
            from (select public.hr_live_xp_max_pm(p_user, v_s.hunt_id, v_s.settled_to, v_to) as m) q) then
      perform public.hr_reject('bad_xp_event', jsonb_build_object('xp_event', p_hunt->'xp_event', 'level_xp', p_delta->'level_xp')); end if;
  end if;
  -- STAMINA LOW: once per hunt, when the pool this window left is at or under the limits row.
  if not v_train and v_e <= coalesce(public.hr_hunt_limit('stamina_low_min'), 0)::bigint * 60000
     and not exists (select 1 from public.hunt_session_events e where e.session_id = p_session and e.type = 'stamina_low') then
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (p_session, p_user, p_slot, 'stamina_low', v_to, jsonb_build_object('n', v_e / 60000));
  end if;

  -- BLESSINGS (hook: hr_blessing_take): the death keeps only the unprotected share of its
  -- loss (Level and skills); the tiers it used (held since before the window began) are used up.
  -- SESSION-MODES: a mode whose death uses no Blessing (one that costs nothing: the Burning Tower) never calls the hook; they stay held.
  if v_nd > 0 and v_mode.blessings then
    v_bless := public.hr_blessing_take(p_user, p_slot, p_session, v_dx, v_s.settled_to);
    if v_bless is not null then v_dx := v_bless->'dx'; v_lost := v_bless->'lost'; end if;
  end if;
  -- (6) THE PRICE OF THE DEATH, RE-CHECKED AND DEBITED (Tyler 2026-11-09, CORE_MODEL.md §6):
  --     DEATH-SHARE: every bound is hr_death_xp_max, the one rule: the LEVEL loses at most
  --     death_xp_permille of its TOTAL XP, and that may take a Level (never below 0 XP, Level 1);
  --     each combat skill loses at most the permille of its progress into its level, never a level.
  --     Bounds are read on the CURRENT values, which only grew since the death.
  --     SESSION-MODES: each bound is that rule at the instance mode's share (hr_death_xp_mode_max): the rule itself in a hunt, and 0 in
  --     a mode whose death costs nothing, so there any death XP at all is refused (the engine proposes none: two locks).
  if v_lost <> '{}'::jsonb then
    for v_k, v_n in select key, (value #>> '{}')::bigint from jsonb_each(v_lost) order by key loop
      if v_k = 'level' then
        select level_xp into v_cur from public.player_state where user_id = p_user and slot = p_slot for update;
        if v_n > public.hr_death_xp_mode_max('level', v_cur, v_mode.death_loss_pm) then
          perform public.hr_reject('death_xp_over', jsonb_build_object('skill', 'level', 'level', public.hr_char_level(v_cur))); end if;
        update public.player_state set level_xp = level_xp - v_n where user_id = p_user and slot = p_slot;
        continue;
      end if;
      select xp into v_cur from public.player_skills where user_id = p_user and slot = p_slot and skill_id = v_k for update;
      if v_cur is null then perform public.hr_reject('bad_death_xp', jsonb_build_object('skill', v_k)); end if;
      if v_n > public.hr_death_xp_mode_max(v_k, v_cur, v_mode.death_loss_pm) then
        perform public.hr_reject('death_xp_over', jsonb_build_object('skill', v_k, 'level', public.hr_skill_level(v_k, v_cur))); end if;
      update public.player_skills set xp = xp - v_n where user_id = p_user and slot = p_slot and skill_id = v_k;
    end loop;
    insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id)
      values (p_user, p_slot, 'hunt', 'death_xp',
              jsonb_build_object('reason', 'death_xp', 'xp', v_lost, 'deaths', v_nd, 'permille', v_rate), p_session);
    for v_r in select e.id, e.data->>'skill' as sk, (e.data->>'level')::int as lv
                 from public.hunt_session_events e
                where e.session_id = p_session and e.id > v_ev0 and e.type = 'level_up' and v_lost ? (e.data->>'skill') loop
      if v_r.sk = 'level' then
        v_fin := public.hr_char_level((select level_xp from public.player_state where user_id = p_user and slot = p_slot));
        v_lv0 := public.hr_char_level(coalesce(v_lx0, 0));
      else
        v_fin := public.hr_skill_level(v_r.sk, (select xp from public.player_skills where user_id = p_user and slot = p_slot and skill_id = v_r.sk));
        v_lv0 := public.hr_skill_level(v_r.sk, coalesce((v_xp0->>v_r.sk)::bigint, 0));
      end if;
      if v_r.lv > v_fin then
        if v_fin > v_lv0 then update public.hunt_session_events set data = data || jsonb_build_object('level', v_fin) where id = v_r.id;
        else delete from public.hunt_session_events where id = v_r.id; end if;
      end if;
    end loop;
  end if;
  -- DEATH-SHARE: the death names the Level it took the hero from and to (equal when it took none), off the debited Level XP.
  if v_nd > 0 then
    select level_xp into v_cur from public.player_state where user_id = p_user and slot = p_slot;
    v_lto := public.hr_char_level(v_cur);
    v_lfrom := public.hr_char_level(v_cur + coalesce((v_lost->>'level')::bigint, 0));
  end if;
  v_fi := 0;
  for v_r in select e.id from public.hunt_session_events e
              where e.session_id = p_session and e.id > v_ev0 and e.type = 'death' order by e.id loop
    v_el := coalesce(v_dx->v_fi, '{}'::jsonb);
    update public.hunt_session_events
       set data = data || jsonb_build_object('xp_lost', v_el, 'xp', (select coalesce(sum((x.value #>> '{}')::bigint), 0) from jsonb_each(v_el) x),
                                             'level_from', v_lfrom, 'level_to', v_lto)
     where id = v_r.id;
    v_fi := v_fi + 1;
  end loop;

  -- (7) AN AUTOMATIC END RESUMES WHAT THE CHARACTER WAS DOING (after the walk home), by the job's kind.
  --     BENCH-RESUME (2027-04-24-bench-resume.sql): the step is hr_hunt_resume, whole, so a new kind of job never restates this body.
  perform public.hr_hunt_resume(p_user, p_slot, p_session, v_h->>'ended', v_ev0);
  -- THE ANALYZER TALLY (display) and THE HERO'S UNIT (null once it has left).
  -- LIVE-EVENTS: the tally's one update also keeps the event's part (bounded above), analyzer or not.
  -- MEMBER-WRITE-ONCE: the store bill (v_cost > 0) rides this one write; each column keeps its own condition.
  -- CHARGE-SHEAF (1097-charge-sheaf.sql): the proved carry rides this one write too (and runs it when only the carry moved).
  if (p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object') or p_hunt ? 'xp_event' or v_cost > 0 or v_carry is distinct from v_c0 then
    update public.hunt_session_tally t
       set bought = case when v_cost > 0 then public.hr_jsonb_add(t.bought, (select coalesce(jsonb_object_agg(i.key, (i.value->>'qty')::bigint), '{}'::jsonb)
                                                                                from jsonb_each(v_items) i)) else t.bought end,
           supply_gold = t.supply_gold + v_cost,
           carry = v_carry,  -- CHARGE-SHEAF (1097-charge-sheaf.sql)
           xp_event = t.xp_event + coalesce((p_hunt->>'xp_event')::bigint, 0),
           dealt = case when p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object' or p_hunt ? 'xp_event'
                        then public.hr_hunt_tally_add(t.dealt, coalesce(p_analyzer->'dealt', '{}'::jsonb)) else t.dealt end,
           taken = case when p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object' or p_hunt ? 'xp_event'
                        then public.hr_hunt_tally_add(t.taken, coalesce(p_analyzer->'taken', '{}'::jsonb)) else t.taken end,
           healed = case when p_analyzer is not null and jsonb_typeof(p_analyzer) = 'object' or p_hunt ? 'xp_event'
                         then public.hr_hunt_tally_add(t.healed, coalesce(p_analyzer->'healed', '{}'::jsonb)) else t.healed end,
           -- HUNT-REPORT (1053-hunt-report.sql): the report's counters and each own stack this window ran dry (its slot_dry rows,
           -- the server's own instants), folded in this same write: the lowest health, counts added, the bar and gear as last played
           report = public.hr_hunt_report_add(t.report,
             coalesce(case when jsonb_typeof(p_analyzer->'report') = 'object' then p_analyzer->'report' end, '{}'::jsonb)
             || coalesce((select jsonb_build_object('dry', jsonb_object_agg(x.item, x.at))
                            from (select e.data->>'item' as item, min(floor(extract(epoch from e.at) * 1000))::bigint as at
                                    from public.hunt_session_events e
                                   where e.session_id = p_session and e.id > v_ev0 and e.type = 'slot_dry' and e.data->>'item' ~ '^[a-z0-9_]{1,64}$'
                                   group by 1) x
                          having count(*) > 0), '{}'::jsonb)),
           fight = case when p_analyzer ? 'fight' then jsonb_build_object('boss_pm', p_analyzer->'fight'->'boss_pm',
             'fired', public.hr_jsonb_add(coalesce(t.fight->'fired', '{}'::jsonb), coalesce(p_analyzer->'fight'->'fired', '{}'::jsonb))) else t.fight end
     where t.session_id = p_session;
  end if;
  -- MEMBER-WRITE-ONCE: written only when it moves (the session half already took this row's version forward).
  update public.hunt_sessions set unit_id = case when ended_at is null then v_unit_id end
   where id = p_session and unit_id is distinct from (case when ended_at is null then v_unit_id end);
  -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): what this window left over the bag's size goes to Storage, last: after the sale to cover a charge,
  -- the pickup filter and the tally, which all read the bag. An ended hunt asks once more, its supplies having come home.
  if v_a ? 'bag_near' or v_h->>'ended' is not null then perform public.hr_hunt_loot_home(p_user, p_slot, p_session); end if;
  -- The debited (blessed) loss of the death travels back with the answer.
  return coalesce(v_h, '{}'::jsonb) || case when v_nd > 0 then jsonb_build_object('death_xp', v_dx) else '{}'::jsonb end
    -- THE BILL hr_hunt_apply_instance pays (and strips before any answer leaves it).
    || case when v_cost > 0 then jsonb_build_object('_purse', jsonb_build_object('cost', v_cost, 'units', v_units,
                                   'items', v_items, 'floor', v_floor)) else '{}'::jsonb end;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_loot_home(p_user uuid, p_slot integer, p_session uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_over int; v_room int; v_r record; v_moved jsonb := '{}'::jsonb; v_n bigint := 0;
begin
  -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): THE BAG'S OVERFLOW GOES HOME. The caller is a settle that holds the hero (hr_hunt_lock). The bag is
  -- counted as the engine counts it: its kinds, and the supplies the hunt still carries, which come home to it (src/core/member.js roomLeft).
  select (select count(*) from (select i.item_id from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                union
                                select b.item_id from public.hunt_bag b where b.session_id = p_session and b.qty_left > 0) k) - s.bank_cap
    into v_over from public.player_state s where s.user_id = p_user and s.slot = p_slot;
  if coalesce(v_over, 0) <= 0 then return null; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0)) then return null; end if;   -- busy: the next settle's
  v_room := public.hr_storage_room_cap(p_user) - public.hr_storage_room_used(p_user);
  -- Only what this hunt picked up. The kinds Storage has a place for go first, so its room lasts longest, and what the hunt may sell to pay for
  -- supplies goes last.
  for v_r in
    select i.item_id, i.qty,
           exists (select 1 from public.account_bank a where a.user_id = p_user and a.item_id = i.item_id)
             or exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = i.item_id) as held
      from public.hunt_session_tally t
      join public.player_inventory i on i.user_id = p_user and i.slot = p_slot
     where t.session_id = p_session and i.qty > 0 and coalesce((t.loot->>i.item_id)::numeric, 0) >= i.qty
       and not exists (select 1 from public.hunt_bag b where b.session_id = p_session and b.item_id = i.item_id and b.qty_left > 0)
       and not public.hr_item_locked_hunt(p_user, p_slot, i.item_id)
     order by 3 desc, exists (select 1 from public.hr_hunt_cover_items c where c.item_id = i.item_id), i.item_id collate "C"
  loop
    exit when v_over <= 0;
    if not v_r.held then
      continue when v_room <= 0;
      v_room := v_room - 1;
    end if;
    delete from public.player_inventory where user_id = p_user and slot = p_slot and item_id = v_r.item_id;
    v_moved := v_moved || jsonb_build_object(v_r.item_id, v_r.qty);
    v_n := v_n + v_r.qty;
    v_over := v_over - 1;
  end loop;
  if v_n = 0 then return null; end if;
  perform public.hr_storage_put(p_user, v_moved);
  -- a move, not a gain: the day's item limit counted these when they landed in the bag, so qty_in stays empty
  insert into public.player_ledger (user_id, slot, kind, intent, qty, meta)
    values (p_user, p_slot, 'bank', 'hunt_to_storage', -v_n,
            jsonb_build_object('dir', 'deposit', 'depot', 'account', 'items', v_moved, 'session', p_session));
  update public.hunt_session_tally t set stored = public.hr_jsonb_add(t.stored, v_moved) where t.session_id = p_session;
  return v_moved;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_flame_settle(p_instance uuid, p_hunt text, p_members jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
          continue when public.hr_item_locked_hunt(v_u, (v_slots->>v_sid)::int, v_it);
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
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_loot_rules(p_user uuid, p_slot integer, p_session uuid, p_intent uuid, p_items jsonb, p_at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- Restated by 2027-01-23-loot-dispatch.sql (Tyler 2026-10-25): NOTHING SELLS AT PICKUP. A
-- `sell` or `deposit` plan waits in the bag for Dispatch loot (hr_loot_dispatch, in town);
-- only the pickup filter `ignore` ("Don't pick up") acts here, as before: at most
-- min(picked up, held) units leave the bag through ONE hr_apply, a locked item never.
declare
  v_r record; v_have bigint; v_q bigint;
  v_left jsonb := '{}'::jsonb; v_litems jsonb := '{}'::jsonb;
  v_b jsonb;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'object' or p_intent is null then return null; end if;
  for v_r in
    select e.key as item, (e.value #>> '{}')::numeric::bigint as n
      from jsonb_each(p_items) e
      cross join lateral public.hr_item_rule_hunt(p_user, p_slot, e.key) r
     where jsonb_typeof(e.value) = 'number' and (e.value #>> '{}')::numeric >= 1
       and r.loot_rule = 'ignore' and not r.locked
     order by e.key
  loop
    select qty into v_have from public.player_inventory where user_id = p_user and slot = p_slot and item_id = v_r.item;
    v_q := least(v_r.n, coalesce(v_have, 0));
    continue when v_q <= 0;
    v_left := v_left || jsonb_build_object(v_r.item, v_q);
    v_litems := v_litems || jsonb_build_object(v_r.item, -v_q);
  end loop;
  if v_litems <> '{}'::jsonb then
    v_b := public.hr_apply(p_user, p_slot, (select version from public.player_state where user_id = p_user and slot = p_slot),
             md5(p_intent::text || ':loot_ignore')::uuid,
             jsonb_build_object('items', v_litems,
               'journal', jsonb_build_object('kind', 'admin', 'intent', 'loot_ignore',
                 'meta', jsonb_build_object('reason', 'loot_ignore', 'items', v_left, 'session', p_session, 'at', p_at))));
  end if;
  return jsonb_build_object('left', case when coalesce(v_b->>'ok', '') = 'true' then v_left else '{}'::jsonb end,
                            'refused', v_b->>'error');
end $function$;

-- ── §3 A NEW HERO ──
create or replace function public.hr_item_rules_inherit()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): a new hero starts with the account's locks and loot rules (any other hero's: they are all the same), and a
-- deleted hero's rows go with it (no foreign key does it any more). A row a press wrote as its hero was deleted is cleared as the next hero takes the slot.
begin
  if tg_op = 'DELETE' then
    delete from public.player_item_rules where user_id = old.user_id and slot = old.slot;
    return null;
  end if;
  perform public.hr_item_rules_key(new.user_id);   -- a press under way ends first, or this hero would miss it
  delete from public.player_item_rules where user_id = new.user_id and slot = new.slot;
  insert into public.player_item_rules (user_id, slot, item_id, locked, loot_rule)
    select new.user_id, new.slot, r.item_id, r.locked, r.loot_rule from public.player_item_rules r
     where r.user_id = new.user_id and r.slot = (select min(ps.slot) from public.player_state ps where ps.user_id = new.user_id and ps.slot <> new.slot)
       and (r.locked or r.loot_rule <> 'keep')
    on conflict (user_id, slot, item_id) do nothing;
  return null;
end $fn$;
revoke all on function public.hr_item_rules_inherit() from public, anon, authenticated, service_role;
drop trigger if exists hr_item_rules_inherit on public.player_state;
create trigger hr_item_rules_inherit after insert or delete on public.player_state for each row execute function public.hr_item_rules_inherit();

-- ── §4 THE MERGE ── (a second apply finds every hero alike and writes nothing)
create or replace function public.hr_item_rules_merge(p_user uuid)
returns int language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (4031-account-item-rules.sql): the header's merge for one account. Answers how many items changed on some hero.
declare v_x record; v_n int := 0;
begin
  for v_x in
    select r.item_id, bool_or(r.locked) as locked, min(r.slot) as at,
           case when min(array_position(array['deposit', 'open_gear', 'open_parts', 'open_coin', 'sell', 'ignore'], r.loot_rule)) is null then 'keep'
                when bool_or(r.loot_rule = 'deposit') then 'deposit'
                when exists (select 1 from (select v.slot, v.item_id from public.player_inventory v where v.user_id = p_user and v.qty > 0
                       union all select q.slot, q.item_id from public.player_equipment q where q.user_id = p_user
                       union all select s.slot, b.item_id from public.hunt_sessions s join public.hunt_bag b on b.session_id = s.id and b.qty_left > 0 where s.user_id = p_user and s.ended_at is null
                       union all select b.slot, b.item_id from public.hunt_bag_pending b where b.user_id = p_user
                       union all select e.slot, e.item_id from public.hunt_equip_pending e where e.user_id = p_user) i where i.item_id = r.item_id
                       and not exists (select 1 from public.player_item_rules o where o.user_id = p_user and o.slot = i.slot and o.item_id = r.item_id and o.loot_rule <> 'keep')) then 'keep'
                else (array['deposit', 'open_gear', 'open_parts', 'open_coin', 'sell', 'ignore'])[min(array_position(array['deposit', 'open_gear', 'open_parts', 'open_coin', 'sell', 'ignore'], r.loot_rule))] end as rule
      from public.player_item_rules r where r.user_id = p_user
     group by r.item_id
    having count(distinct (r.locked, r.loot_rule)) > 1 or (count(*) < (select count(*) from public.player_state ps where ps.user_id = p_user) and bool_or(r.locked or r.loot_rule <> 'keep'))
     order by r.item_id loop
    perform public.hr_item_rule_put(p_user, v_x.at, v_x.item_id, v_x.locked, v_x.rule,
      (select r.restock from public.player_item_rules r where r.user_id = p_user and r.slot = v_x.at and r.item_id = v_x.item_id));
    v_n := v_n + 1;
  end loop;
  return v_n;
end $fn$;
revoke all on function public.hr_item_rules_merge(uuid) from public, anon, authenticated, service_role;
do $mig$
declare v_u uuid; v_n int := 0;
begin
  for v_u in select distinct user_id from public.player_item_rules order by 1 loop v_n := v_n + public.hr_item_rules_merge(v_u); end loop;
  raise notice 'account-item-rules: % items made the same on every hero', v_n;
end $mig$;

-- ── §5 SELF-CHECK (CLAUDE.md §4) ── (played: tests/account-item-rules.mjs)
do $check$
begin
  if exists (select 1 from public.player_state ps join public.player_item_rules r on r.user_id = ps.user_id and (r.locked or r.loot_rule <> 'keep')
              where not exists (select 1 from public.player_item_rules o where o.user_id = ps.user_id and o.slot = ps.slot and o.item_id = r.item_id
                                  and o.locked = r.locked and o.loot_rule = r.loot_rule)) then
    raise exception 'ACCOUNT-ITEM-RULES §5: two heroes of one account differ'; end if;
  if has_function_privilege('authenticated', 'public.hr_item_rule_put(uuid,integer,text,boolean,text,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_item_rules_merge(uuid)', 'execute') or has_function_privilege('authenticated', 'public.hr_item_rule_hunt(uuid,integer,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_item_locked_hunt(uuid,integer,text)', 'execute') or has_function_privilege('authenticated', 'public.hr_item_rules_key(uuid)', 'execute') or has_function_privilege('authenticated', 'public.hr_item_holds_prune(uuid)', 'execute') or has_function_privilege('authenticated', 'public.hr_rule_holds_gone()', 'execute') or has_function_privilege('authenticated', 'public.hr_item_restock_put(uuid,integer,text,integer)', 'execute') or has_table_privilege('authenticated', 'public.hunt_rule_holds', 'select') then
    raise exception 'ACCOUNT-ITEM-RULES §5: a helper is open to clients'; end if;
  if exists (select 1 from pg_constraint c where c.contype = 'f' and c.conrelid in ('public.player_item_rules'::regclass, 'public.hunt_rule_holds'::regclass)
              and c.confrelid in ('public.player_state'::regclass, 'public.hunt_sessions'::regclass)) then
    raise exception 'ACCOUNT-ITEM-RULES §5: a rule row waits on a hero or a hunt'; end if;
  if exists (select 1 from pg_proc p where p.oid in ('public.hr_hunt_member_read(public.hunt_sessions)'::regprocedure, 'public.hr_hunt_room_of(uuid,uuid,jsonb)'::regprocedure,
               'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)'::regprocedure, 'public.hr_hunt_loot_home(uuid,integer,uuid)'::regprocedure,
               'public.hr_flame_settle(uuid,text,jsonb)'::regprocedure, 'public.hr_hunt_loot_rules(uuid,integer,uuid,uuid,jsonb,timestamp with time zone)'::regprocedure)
               and (p.prosrc ~ 'public\.hr_item_locked\(|player_item_rules' or p.prosrc !~ 'hr_item_(locked|rule)_hunt\(')) then
    raise exception 'ACCOUNT-ITEM-RULES §5: a settle reads a rule past its hold'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $check$;
