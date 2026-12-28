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
--   cross, and answer hunt_open { slot } while ANY hero of the account is out hunting: a settle reads both (1130-lever-sweep.sql, E-2), and a rule set through a
--   hero in town must not reach one mid-hunt. hr_flame_stoke_set keeps the same rule. A hero training is in town.
-- A NEW HERO starts with the account's locks and rules (trigger on player_state).
-- THE MERGE, once, for heroes that differ today: a lock on one is a lock on all. A Deposit rule goes to all. Sell, Don't Pick Up and an open plan go to all
--   UNLESS another hero holds the item now with no rule on it: that hero kept it, so the item goes back to Keep and nothing it holds can be sold by the merge.
--   Two rules for one item: the one that loses least (Deposit, an open plan, Sell, Don't Pick Up). Measured on production 2026-12-28, read only: 310 items with a
--   rule, 201 of them not on every hero, 32 go back to Keep.
-- WHAT A CLIENT CAN DO WITH IT: nothing it could not do with one call a hero. No gold, item or XP moves; no other account is read or written.
-- EDGE: none. CLIENT: this file first: the page shows one hero's newest rules on every hero, and has no Copy Loot Rules press. REVERSIBLE: re-run 2026-10-25-bag-rules.sql's
--   hr_item_rule_put, put the two spliced lines back, drop the trigger. The merge itself is not undone.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE ONE WRITER ──
create or replace function public.hr_item_rule_put(p_user uuid, p_slot int, p_item text, p_locked boolean, p_rule text, p_restock int)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (3501-account-item-rules.sql): the lock and the loot rule on every hero of the account, the restock count on p_slot alone.
-- Both null (a setup's restock on a hero with no row): the restock count is all that is written.
declare v_x record;
begin
  if p_locked is null and p_rule is null and coalesce(p_restock, 0) = 0 then return; end if;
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

-- ── §2 IN TOWN, ALL OF THEM ──
create or replace function public.hr_account_hunt_refusal(p_verb text, p_user uuid, p_slot int)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (3501-account-item-rules.sql): hr_hunt_open_refusal for the acting hero, then the same answer for any other hero of the account out hunting.
declare v_r jsonb := public.hr_hunt_open_refusal(p_verb, p_user, p_slot); v_s record;
begin
  if v_r is not null then return v_r; end if;
  select s.slot, s.hunt_id into v_s from public.hunt_sessions s
   where s.user_id = p_user and s.slot <> p_slot and s.ended_at is null and public.hr_hunt_away(s.hunt_id) order by s.slot limit 1;
  if v_s.slot is null then return null; end if;
  return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id, 'slot', v_s.slot));
end $fn$;
revoke all on function public.hr_account_hunt_refusal(text, uuid, integer) from public, anon, authenticated, service_role;

do $mig$
declare
  c_mark constant text := 'ACCOUNT-ITEM-RULES (3501-account-item-rules.sql)';
  c_lock constant text := '  perform public.hr_hunt_lock(v_uid, p_slot);' || chr(10);
  v_f record; v_src text; v_def text; v_e text[]; v_n int;
begin
  for v_f in select * from (values
    ('public.hr_item_lock(integer,text,boolean,uuid)', 'item_lock', '895ad7b129c26f69151b81d2439032b0'),
    ('public.hr_item_lock_many(integer,jsonb,boolean,uuid)', 'item_lock_many', '0dc94153b6e0af5b440e64bbc8345b8c'),
    ('public.hr_loot_rule_set(integer,text,text,uuid)', 'loot_rule_set', 'f1fd1ffda78ee05a7406578a77562f4b'),
    ('public.hr_loot_plan_copy(integer,integer,uuid)', 'loot_plan_copy', 'c297895491e3a72db77e0d146356902b')) q(sig, verb, pre) loop
    v_src := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = v_f.sig::regprocedure);
    continue when position(c_mark in v_src) > 0;
    if md5(v_src) is distinct from v_f.pre then raise exception 'PIN: % is not the body this file splices (md5 %); re-derive', v_f.sig, md5(v_src); end if;
    v_def := replace(pg_get_functiondef(v_f.sig::regprocedure), chr(13), '');
    foreach v_e slice 1 in array array[
      array[c_lock, '  -- ' || c_mark || ': one press at a time for the account, taken before any hero' || chr(10)
        || '  perform pg_advisory_xact_lock(hashtextextended(''hr:item_rules:'' || v_uid::text, 0));' || chr(10) || c_lock],
      array['public.hr_hunt_open_refusal(''' || v_f.verb || ''', v_uid, p_slot)', 'public.hr_account_hunt_refusal(''' || v_f.verb || ''', v_uid, p_slot)']] loop
      v_n := (length(v_def) - length(replace(v_def, v_e[1], ''))) / length(v_e[1]);
      if v_n <> 1 then raise exception 'SPLICE: % holds the line % times: %', v_f.sig, v_n, v_e[1]; end if;
      v_def := replace(v_def, v_e[1], v_e[2]);
    end loop;
    execute v_def;
  end loop;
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
     or has_function_privilege('authenticated', 'public.hr_item_rules_merge(uuid)', 'execute') or has_function_privilege('authenticated', 'public.hr_account_hunt_refusal(text,uuid,integer)', 'execute') then
    raise exception 'ACCOUNT-ITEM-RULES §5: a helper is open to clients'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $check$;
