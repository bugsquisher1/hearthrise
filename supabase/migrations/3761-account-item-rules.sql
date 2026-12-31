-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3761-account-item-rules.sql — ONE SET OF ITEM LOCKS AND LOOT RULES FOR THE ACCOUNT
--
-- STATUS: supabase/migration-notes/3761-account-item-rules.sql.json (STAGED until the Coordinator applies it).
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
--   hr_item_rule_put, put the spliced lines back, drop the triggers and the holds, put the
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
comment on table public.hunt_rule_holds is '3761-account-item-rules.sql: the lock and loot rule an open hunt session plays for an item in every window starting at or before `until` (its seed horizon when the rule was changed). Written by hr_item_rule_put; read by hr_item_rule_hunt.';
alter table public.hunt_rule_holds enable row level security;
revoke all on public.hunt_rule_holds from public, anon, authenticated, service_role;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hunt_rule_holds', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.')
  on conflict (tbl, col) do nothing;

create or replace function public.hr_rule_holds_gone()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): a deleted hunt session's holds go with it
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
-- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): as a settle plays them: the earliest hold a window starting at the open session's settled_to is under, else the rule.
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
-- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): hr_item_rule_hunt's lock alone, in one statement: a settle asks it once an item of the bag and of Storage
begin
  return coalesce(
    (select h.locked from public.hunt_sessions s join public.hunt_rule_holds h on h.session_id = s.id and h.item_id = p_item and h.until >= s.settled_to
      where s.user_id = p_user and s.slot = p_slot and s.ended_at is null order by h.until limit 1),
    (select r.locked from public.player_item_rules r where r.user_id = p_user and r.slot = p_slot and r.item_id = p_item), false);
end $fn$;
revoke all on function public.hr_item_locked_hunt(uuid, integer, text) from public, anon, authenticated, service_role;

create or replace function public.hr_item_rules_key(p_user uuid)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): the account's one key for its locks and rules, held to the end of the press and taken BEFORE any
-- hero's own lock by the four verbs that write them, and by a new hero's row (§3).
begin
  perform pg_advisory_xact_lock(hashtextextended('hr:item_rules:' || p_user::text, 0));
end $fn$;
revoke all on function public.hr_item_rules_key(uuid) from public, anon, authenticated, service_role;

create or replace function public.hr_item_holds_prune(p_user uuid)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
-- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): the holds no window can start under any more go, once a press, AFTER its hero's lock: a hunt's opening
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
-- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): the lock and the loot rule on every hero of the account, the restock count on p_slot alone.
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
-- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): one hero's restock count of one item, and nothing written where it stands already.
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
do $mig$
declare
  c_mark constant text := 'ACCOUNT-ITEM-RULES (3761-account-item-rules.sql)';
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
    if v_f.sig like '%lock_many%' then
      if position('c_max_items constant int := 1000;' in v_def) = 0 then raise exception 'SPLICE: % names no 1,000', v_f.sig; end if;
      v_def := replace(v_def, 'c_max_items constant int := 1000;', 'c_max_items constant int := 200;');
    end if;
    v_def := replace(v_def, c_lock, '  -- ' || c_mark || ': one press at a time for the account, taken before any hero; a hero out hunting plays it from its seed horizon' || chr(10)
      || '  perform public.hr_item_rules_key(v_uid);' || chr(10) || c_lock || '  perform public.hr_item_holds_prune(v_uid);' || chr(10));
    execute v_def;
  end loop;
end $mig$;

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
  -- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): Use writes this hero's restock counts alone, never a lock or a loot rule (the account's).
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
-- The member read's line once spliced: where not public.hr_item_locked_hunt(p_s.user_id, p_s.slot, c.item_id)), '{}'::jsonb))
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
-- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): a new hero starts with the account's locks and loot rules (any other hero's: they are all the same), and a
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
-- ACCOUNT-ITEM-RULES (3761-account-item-rules.sql): the header's merge for one account. Answers how many items changed on some hero.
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
