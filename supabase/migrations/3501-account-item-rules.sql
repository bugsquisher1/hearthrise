-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3501-account-item-rules.sql — ONE SET OF ITEM LOCKS AND LOOT RULES FOR THE ACCOUNT
--
-- STATUS: supabase/migration-notes/3501-account-item-rules.sql.json (STAGED until the Coordinator applies it).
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
-- NEW TABLE hunt_rule_holds (session_id, item_id, until, locked, loot_rule): written by hr_item_rule_put alone, one row a hero out hunting whose rule changes; a hold no
--   window can still start under is deleted by the next press. RLS on, no policy, no privilege.
-- NEW (internal) hr_item_rule_hunt(user, slot, item): the lock and the rule a settle plays. Its readers: the engine's read (sell-to-cover, the bag's room), the
--   cover's re-proof, the pickup filter, the overflow to Storage and the company fire's sale. What reads a lock once a hunt has ended reads the newest.
-- COST: one index probe an item a settle asks about; nothing is written by a settle.
-- A NEW HERO starts with the account's locks and rules (trigger on player_state).
-- THE MERGE, once, for heroes that differ today: a lock on one is a lock on all. A Deposit rule goes to all. Sell, Don't Pick Up and an open plan go to all
--   UNLESS another hero holds the item now with no rule on it: that hero kept it, so the item goes back to Keep and nothing it holds can be sold by the merge.
--   Two rules for one item: the one that loses least (Deposit, an open plan, Sell, Don't Pick Up). Measured on production 2026-12-28, read only: 310 items with a
--   rule, 201 of them not on every hero, 32 go back to Keep.
-- WHAT A CLIENT CAN DO WITH IT: nothing it could not do with one call a hero, and a rule changed in a hunt can't reach a fight already shown. No gold, item or XP moves; no other account is read or written.
-- EDGE: none. CLIENT: this file first: the page shows one hero's newest rules on every hero, and has no Copy Loot Rules press. REVERSIBLE: re-run 2026-10-25-bag-rules.sql's
--   hr_item_rule_put, put the spliced lines back, drop the trigger and the holds. The merge itself is not undone.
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
comment on table public.hunt_rule_holds is '3501-account-item-rules.sql: the lock and loot rule an open hunt session plays for an item in every window starting at or before `until` (its seed horizon when the rule was changed). Written by hr_item_rule_put; read by hr_item_rule_hunt.';
alter table public.hunt_rule_holds enable row level security;
revoke all on public.hunt_rule_holds from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hunt_rule_holds', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.')
  on conflict (tbl, col) do nothing;

create or replace function public.hr_item_rule_hunt(p_user uuid, p_slot int, p_item text, out locked boolean, out loot_rule text)
language plpgsql stable set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (3501-account-item-rules.sql): as a settle plays them: the earliest hold a window starting at the open session's settled_to is under, else the rule.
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
begin return (select x.locked from public.hr_item_rule_hunt(p_user, p_slot, p_item) x); end $fn$;
revoke all on function public.hr_item_locked_hunt(uuid, integer, text) from public, anon, authenticated, service_role;

create or replace function public.hr_item_rule_put(p_user uuid, p_slot int, p_item text, p_locked boolean, p_rule text, p_restock int)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (3501-account-item-rules.sql): the lock and the loot rule on every hero of the account, the restock count on p_slot alone.
-- Both null (a setup's restock on a hero with no row): the restock count is all that is written.
-- A hero out hunting plays what stood before, until its seed horizon (hunt_rule_holds); a hold never ends before an earlier one of the item.
declare v_x record;
begin
  if p_locked is null and p_rule is null and coalesce(p_restock, 0) = 0 then return; end if;
  if p_locked is not null or p_rule is not null then
    delete from public.hunt_rule_holds h using public.hunt_sessions x
     where x.user_id = p_user and h.session_id = x.id and (x.ended_at is not null or h.until < x.settled_to);
    insert into public.hunt_rule_holds (session_id, item_id, until, locked, loot_rule)
      select s.id, p_item, greatest(public.hr_hunt_seed_horizon(s.id), (select max(h.until) from public.hunt_rule_holds h where h.session_id = s.id and h.item_id = p_item)),
             coalesce(r.locked, false), coalesce(r.loot_rule, 'keep')
        from public.hunt_sessions s left join public.player_item_rules r on r.user_id = s.user_id and r.slot = s.slot and r.item_id = p_item
       where s.user_id = p_user and s.ended_at is null
         and (coalesce(r.locked, false), coalesce(r.loot_rule, 'keep')) is distinct from (coalesce(p_locked, false), coalesce(p_rule, 'keep'))
      on conflict (session_id, item_id, until) do nothing;
  end if;
  if not coalesce(p_locked, false) and coalesce(p_rule, 'keep') = 'keep' and coalesce(p_restock, 0) = 0 then
    delete from public.player_item_rules where user_id = p_user and slot = p_slot and item_id = p_item;
  else
    insert into public.player_item_rules as r (user_id, slot, item_id, locked, loot_rule, restock, updated_at)
      values (p_user, p_slot, p_item, coalesce(p_locked, false), coalesce(p_rule, 'keep'), coalesce(p_restock, 0), now())
      on conflict (user_id, slot, item_id) do update
        set locked = coalesce(p_locked, r.locked), loot_rule = coalesce(p_rule, r.loot_rule), restock = excluded.restock, updated_at = now();
  end if;
  if p_locked is null and p_rule is null then return; end if;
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

-- ── §2 THE FOUR VERBS: ONE KEY FOR THE ACCOUNT, AND IN A HUNT TOO ──
do $mig$
declare
  c_mark constant text := 'ACCOUNT-ITEM-RULES (3501-account-item-rules.sql)';
  c_lock constant text := '  perform public.hr_hunt_lock(v_uid, p_slot);' || chr(10);
  c_shut constant text := '  -- LEVER-SWEEP \(1130[^\n]*\n  v_r := public\.hr_hunt_open_refusal\(''[a-z_]+'', v_uid, p_slot\);\n  if v_r is not null then return v_r; end if;\n';
  v_f record; v_src text; v_def text;
begin
  for v_f in select * from (values
    ('public.hr_item_lock(integer,text,boolean,uuid)', '895ad7b129c26f69151b81d2439032b0'),
    ('public.hr_item_lock_many(integer,jsonb,boolean,uuid)', '0dc94153b6e0af5b440e64bbc8345b8c'),
    ('public.hr_loot_rule_set(integer,text,text,uuid)', 'f1fd1ffda78ee05a7406578a77562f4b'),
    ('public.hr_loot_plan_copy(integer,integer,uuid)', 'c297895491e3a72db77e0d146356902b')) q(sig, pre) loop
    v_src := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = v_f.sig::regprocedure);
    continue when position(c_mark in v_src) > 0;
    if md5(v_src) is distinct from v_f.pre then raise exception 'PIN: % is not the body this file splices (md5 %); re-derive', v_f.sig, md5(v_src); end if;
    v_def := replace(pg_get_functiondef(v_f.sig::regprocedure), chr(13), '');
    if (length(v_def) - length(replace(v_def, c_lock, ''))) / length(c_lock) <> 1 or (select count(*) from regexp_matches(v_def, c_shut, 'g')) <> 1 then
      raise exception 'SPLICE: % does not hold each line once', v_f.sig; end if;
    v_def := regexp_replace(v_def, c_shut, '');
    v_def := replace(v_def, c_lock, '  -- ' || c_mark || ': one press at a time for the account, taken before any hero; a hero out hunting plays it from its seed horizon' || chr(10)
      || '  perform pg_advisory_xact_lock(hashtextextended(''hr:item_rules:'' || v_uid::text, 0));' || chr(10) || c_lock);
    execute v_def;
  end loop;
end $mig$;

-- ── §2b WHAT A SETTLE READS ──
do $mig$
declare
  c_mark constant text := 'hr_item_locked_hunt(';
  v_f record; v_src text; v_def text;
begin
  for v_f in select * from (values
    ('public.hr_hunt_member_read(public.hunt_sessions)', '4f23c90b606941823cab12cfba6eab7f'),
    ('public.hr_hunt_room_of(uuid,uuid,jsonb)', '6b5ccf27a1d10e0378917248fc88f406'),
    ('public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)', '2a2427cf5bc77633060f2cfaea86c4fe'),
    ('public.hr_hunt_loot_home(uuid,integer,uuid)', 'b8ade68ceb297150c5ea04aebbe6964e'),
    ('public.hr_flame_settle(uuid,text,jsonb)', 'ddd9c3482da3318fe575d6302fddee51')) q(sig, pre) loop
    v_src := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = v_f.sig::regprocedure);
    continue when position(c_mark in v_src) > 0;
    if md5(v_src) is distinct from v_f.pre then raise exception 'PIN: % is not the body this file splices (md5 %); re-derive', v_f.sig, md5(v_src); end if;
    v_def := replace(pg_get_functiondef(v_f.sig::regprocedure), chr(13), '');
    if (select count(*) from regexp_matches(v_def, 'public\.hr_item_locked\(', 'g')) <> 1 then raise exception 'SPLICE: % does not ask for a lock once', v_f.sig; end if;
    v_def := replace(v_def, 'public.hr_item_locked(', 'public.hr_item_locked_hunt(');
    execute v_def;
  end loop;
end $mig$;

do $mig$
declare
  c_sig constant text := 'public.hr_hunt_loot_rules(uuid,integer,uuid,uuid,jsonb,timestamp with time zone)';
  c_was constant text := '      join public.player_item_rules r on r.user_id = p_user and r.slot = p_slot and r.item_id = e.key' || chr(10);
  v_src text; v_def text;
begin
  v_src := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = c_sig::regprocedure);
  if position('hr_item_rule_hunt(' in v_src) > 0 then return; end if;
  if md5(v_src) is distinct from '00a39317b7b8d4a93b9f39748dad2064' then raise exception 'PIN: hr_hunt_loot_rules is not the body this file splices (md5 %); re-derive', md5(v_src); end if;
  v_def := replace(pg_get_functiondef('public.hr_hunt_loot_rules(uuid,integer,uuid,uuid,jsonb,timestamp with time zone)'::regprocedure), chr(13), '');
  if (length(v_def) - length(replace(v_def, c_was, ''))) / length(c_was) <> 1 then raise exception 'SPLICE: hr_hunt_loot_rules does not join the rules once'; end if;
  v_def := replace(v_def, c_was, '      cross join lateral public.hr_item_rule_hunt(p_user, p_slot, e.key) r' || chr(10));
  execute v_def;
end $mig$;

-- ── §3 A NEW HERO ──
create or replace function public.hr_item_rules_inherit()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (3501-account-item-rules.sql): a new hero starts with the account's locks and loot rules (any other hero's: they are all the same)
begin
  insert into public.player_item_rules (user_id, slot, item_id, locked, loot_rule)
    select new.user_id, new.slot, r.item_id, r.locked, r.loot_rule from public.player_item_rules r
     where r.user_id = new.user_id and r.slot = (select min(ps.slot) from public.player_state ps where ps.user_id = new.user_id and ps.slot <> new.slot)
       and (r.locked or r.loot_rule <> 'keep')
    on conflict (user_id, slot, item_id) do nothing;
  return null;
end $fn$;
revoke all on function public.hr_item_rules_inherit() from public, anon, authenticated, service_role;
drop trigger if exists hr_item_rules_inherit on public.player_state;
create trigger hr_item_rules_inherit after insert on public.player_state for each row execute function public.hr_item_rules_inherit();

-- ── §4 THE MERGE ── (a second apply finds every hero alike and writes nothing)
create or replace function public.hr_item_rules_merge(p_user uuid)
returns int language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (3501-account-item-rules.sql): the header's merge for one account. Answers how many items changed on some hero.
declare v_x record; v_n int := 0;
begin
  for v_x in
    select r.item_id, bool_or(r.locked) as locked, min(r.slot) as at,
           case when min(array_position(array['deposit', 'open_gear', 'open_parts', 'open_coin', 'sell', 'ignore'], r.loot_rule)) is null then 'keep'
                when bool_or(r.loot_rule = 'deposit') then 'deposit'
                when exists (select 1 from public.player_inventory i where i.user_id = p_user and i.item_id = r.item_id and i.qty > 0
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
     or has_function_privilege('authenticated', 'public.hr_item_locked_hunt(uuid,integer,text)', 'execute') or has_table_privilege('authenticated', 'public.hunt_rule_holds', 'select') then
    raise exception 'ACCOUNT-ITEM-RULES §5: a helper is open to clients'; end if;
  if exists (select 1 from pg_proc p where p.oid in ('public.hr_hunt_member_read(public.hunt_sessions)'::regprocedure, 'public.hr_hunt_room_of(uuid,uuid,jsonb)'::regprocedure,
               'public.hr_hunt_apply_member(uuid,uuid,integer,uuid,uuid,jsonb,jsonb,jsonb)'::regprocedure, 'public.hr_hunt_loot_home(uuid,integer,uuid)'::regprocedure,
               'public.hr_flame_settle(uuid,text,jsonb)'::regprocedure, 'public.hr_hunt_loot_rules(uuid,integer,uuid,uuid,jsonb,timestamp with time zone)'::regprocedure)
               and (p.prosrc ~ 'public\.hr_item_locked\(|player_item_rules' or p.prosrc !~ 'hr_item_(locked|rule)_hunt\(')) then
    raise exception 'ACCOUNT-ITEM-RULES §5: a settle reads a rule past its hold'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $check$;
