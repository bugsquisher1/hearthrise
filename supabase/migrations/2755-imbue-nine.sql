-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2755-imbue-nine.sql — NO IMBUEMENT HOUR IS EVER LOST: UNUSED HOURS COME BACK, THE NEXT ONE GOES ON BY ITSELF, A BOSS'S
--   PIECES ADD HOURS, AND THE HUNT REPORT COUNTS WHAT EACH ONE DID (the first nine imbuements, owner 2026-12-24; feat/imbuements-first-nine).
--
-- STATUS: supabase/migration-notes/2755-imbue-nine.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2754-imbuements-flame-temper-catalogue.generated.sql (hr_imbue_levers.ahead_hours, extend_pieces, extend_hours; hr_imbue_pieces).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §5 self-check.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- company_imbue_hours (user_id, imbue_id, ms_left): hours an account got back, one row an imbuement. No client reads or writes it; they are
--   hours, not goods: no verb sells, lists, gives or turns them into an item.
-- hr_imbue_restock(user, slot, imbue, have_ms, bag) -> { ms, hours_ms, from, took } (internal): the next hours of an imbuement for one hero.
--   The hours that came back first, all of them; if have + those stand under ahead_hours, one made one too: Master, Fine, then a plain one (from
--   the bag then Storage with `bag`, from Storage alone without). ms 0: the account has none.
-- hr_imbue_apply (RESTATED WHOLE, signature, grant, gates and their order unchanged): the hours of what it replaces go to company_imbue_hours in
--   the same transaction; the same imbuement again ADDS its hours; Fine and Master ones go on, at 25 and 30 hours.
-- hr_imbue_extend(p_slot, p_equip_slot, p_piece, p_idem) (NEW, the player's): extend_pieces of ONE boss's piece (hr_imbue_pieces), from the bag
--   then Storage, add extend_hours to the imbuement worn in that slot, when its band is one the piece works on (band_from to band_to: a boss near
--   the imbuement's own Level). In town or in training, like the apply. Refusals: bad_slot, bad_piece, bad_idem, not_open, rate_limited, no_character, hunt_open,
--   no_imbue, piece_far, insufficient_item.
-- hr_flame_temper_settle (the timer, RESTATED WHOLE) and hr_imbue_enter (NEW, AFTER INSERT ON hunt_sessions): a playing imbuement with less than
--   ahead_hours (6, the longest window a settle plays: hr-accrue HUNT_MAX_WINDOW_MS) left takes its next hours from the account, so it never runs
--   out inside a window while there is another. With none left it ends on its own instant, and the hunt's timeline says so (slot_dry). The hunt
--   goes on either way.
-- hr_imbues_view (the section `imbues`, RESTATED WHOLE): gains `hours` { imbue: ms that came back } and `made` { imbue: [fine, master] }.
-- hr_hunt_report_ok, hr_hunt_report_add: the report's key `imb` { imbue: whole number }, at most 6, added key by key.
--
-- WHY BOTH DOORS READ THE SAME. The engine reads the worn set and its hours at a window's start (hr_worn_imbues_of, unchanged) and this file moves
--   the hours only as a window is charged or a hunt begins, so no window's fight changes under it: a refill is always for a LATER window.
--
-- ── CONCURRENCY ──────────────────────────────────────────────────────────────
-- House order: hero, then the account's depot key ('hr:depot:'), then rows. The verbs wait for the depot key; a SETTLE never does: it tries the
--   key, and rows another transaction holds are skipped, so a settle is never held up and never deadlocks. A missed try is tried again next
--   window, six hours before it could matter.
--
-- ── EXPLOIT SURFACE ──────────────────────────────────────────────────────────
-- Every hour comes from one made imbuement or extend_pieces boss pieces leaving the account in the same transaction, or from a row deleted in it.
--   Two heroes cannot take one twice: the depot key and the row lock. Moving hours between heroes of ONE account by swapping is allowed and
--   makes none. Nothing crosses to another account. No price, grant to another role, or gold path is added; the client names ids alone.
--
-- COST: a settle with a worn imbuement reads its rows as before and writes one update a row (three at most); a refill is one more delete and
--   update about every 20 hunted hours a slot. A hunt's begin adds one read of hero_worn_imbue. Dark: the one hr_flag_on, as before.
-- EDGE: this file BEFORE the engine that writes `imb` (an older report check refuses an unknown key). An older engine plays on unchanged.
-- ORDER: after 2730-training-in-town.sql, whose rule all four bodies keep: a hero in training is in town, so it imbues and adds hours, its
--   training uses up none and takes none out of Storage. A hero out hunting is refused.
-- REVERSIBLE: re-apply 1078-imbue-fee-timer.sql's §1 to §3 and then 2730-training-in-town.sql, drop hr_imbue_extend, hr_imbue_restock, the trigger and hr_imbue_enter. Keep
--   company_imbue_hours: its rows are players' hours.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS, AND THE IMAGES THIS FILE RESTATES ──────────────────────
do $mig$
declare r record; v_src text;
begin
  if to_regclass('public.hr_imbue_pieces') is null or not exists (select 1 from public.hr_imbue_levers where id = 1 and ahead_hours > 0 and extend_hours > 0 and extend_pieces > 0) then
    raise exception 'PRECONDITION: 2754-imbuements-flame-temper-catalogue.generated.sql first'; end if;
  if to_regclass('public.company_stock') is null or to_regclass('public.account_bank') is null or to_regclass('public.hr_account_data_map') is null
     or to_regprocedure('public.hr_materials_take(uuid,integer,jsonb,boolean)') is null or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a table or helper this file reads is missing'; end if;
  if to_regprocedure('public.hr_hunt_away(text)') is null then raise exception 'PRECONDITION: 2730-training-in-town.sql first'; end if;
  for r in select * from (values
    ('public.hr_imbue_apply(integer,text,text,bigint,uuid)', '142beb10bc37d0e943868707360e2ec5'),
    ('public.hr_imbues_view(uuid,integer)', '80a77256884ee6bb6aaf7481a671413f'),
    ('public.hr_flame_temper_settle()', 'f710407eaa0b2bddeedb0baa895cf44e')) x(sig, pin) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(r.sig);
    if v_src is null or (md5(v_src) <> r.pin and position('IMBUE-NINE (2755-imbue-nine.sql)' in v_src) = 0) then
      raise exception 'PIN: % is neither the image this file restates (%, 1078-imbue-fee-timer.sql, then 2730-training-in-town.sql) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pin, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE HOURS THAT CAME BACK ──────────────────────────────────────────────
create table if not exists public.company_imbue_hours (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  imbue_id   text        not null check (imbue_id ~ '^[a-z0-9_]{1,64}$'),
  ms_left    bigint      not null check (ms_left > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, imbue_id)
);
alter table public.company_imbue_hours enable row level security;
revoke all on public.company_imbue_hours from public, anon, authenticated, service_role;
comment on table public.company_imbue_hours is '2755-imbue-nine.sql: the unused hours of an imbuement a hero took off, an account''s, one row an imbuement; written only by hr_imbue_apply and hr_imbue_restock. Hours, not goods: never sold or traded.';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('company_imbue_hours', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE NEXT HOURS OF AN IMBUEMENT ────────────────────────────────────────
create or replace function public.hr_imbue_restock(p_user uuid, p_slot int, p_imbue text, p_have bigint, p_bag boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v public.hr_imbue_levers%rowtype; v_item text; v_back bigint; v_ms bigint := 0; v_q int; v_n bigint; v_from text; v_take jsonb;
begin
  -- IMBUE-NINE (2755-imbue-nine.sql). The caller holds the hero. With p_bag (the player's press) the depot key is waited for; without it (a settle)
  -- it is only tried, and a row another transaction holds is skipped: the next window tries again.
  select * into v from public.hr_imbue_levers where id = 1;
  select item_id into v_item from public.hr_imbue_rules where imbue_id = p_imbue;
  if v_item is null then return jsonb_build_object('ms', 0); end if;
  if p_bag then perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));
  elsif not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0)) then return jsonb_build_object('ms', 0); end if;
  delete from public.company_imbue_hours where user_id = p_user and imbue_id = p_imbue returning ms_left into v_back;
  v_ms := coalesce(v_back, 0);
  if greatest(0, coalesce(p_have, 0)) + v_ms < v.ahead_hours::bigint * 3600000 then
    -- MASTER, THEN FINE (company_stock's quality is the rung over plain, hr_imbue_levers.qualities in order)
    select s.quality, s.qty into v_q, v_n from public.company_stock s where s.user_id = p_user and s.item_id = v_item order by s.quality desc limit 1 for update skip locked;
    if v_q is not null then
      if v_n > 1 then update public.company_stock set qty = qty - 1, updated_at = now() where user_id = p_user and item_id = v_item and quality = v_q;
      else delete from public.company_stock where user_id = p_user and item_id = v_item and quality = v_q; end if;
      v_from := v.qualities[v_q + 1];
      v_ms := v_ms + public.hr_imbue_life_ms(v_from);
    elsif p_bag then
      v_take := public.hr_materials_take(p_user, p_slot, jsonb_build_object(v_item, 1), true);
      if coalesce(v_take->>'ok', 'false') = 'true' then v_from := 'plain'; v_ms := v_ms + public.hr_imbue_life_ms('plain'); end if;
    else
      select b.qty into v_n from public.account_bank b where b.user_id = p_user and b.item_id = v_item for update skip locked;
      if v_n is not null then
        if v_n > 1 then update public.account_bank set qty = qty - 1, updated_at = now() where user_id = p_user and item_id = v_item;
        else delete from public.account_bank where user_id = p_user and item_id = v_item; end if;
        v_from := 'plain'; v_take := jsonb_build_object('from', jsonb_build_object('bag', '{}'::jsonb, 'storage', jsonb_build_object(v_item, 1)));
        v_ms := v_ms + public.hr_imbue_life_ms('plain');
      end if;
    end if;
  end if;
  return jsonb_build_object('ms', v_ms, 'hours_ms', coalesce(v_back, 0), 'from', v_from, 'took', v_take);
end $fn$;

-- ── §3 THE VERBS AND THE SECTION ─────────────────────────────────────────────
create or replace function public.hr_imbue_apply(p_slot int, p_equip_slot text, p_imbue text, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'imbue_apply';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ver bigint; i public.hr_imbue_rules%rowtype; w public.hero_worn_imbue%rowtype;
  v_il int; v_lv int; v_fee bigint; v_life bigint; v_got jsonb; v_a jsonb; v_same boolean;
  -- WORN-IMBUES (1077-worn-imbues.sql): the hero's open hunt session, as its lock returns it
  v_s public.hunt_sessions%rowtype;
begin
  -- AN IMBUEMENT ONTO THE WORN PIECE (1063-flame-temper.sql; restated by 1071-tp-im-server.sql for the band lock and the bag then Storage).
  -- IMBUE-NINE (2755-imbue-nine.sql): what it replaces gives its hours back; the same one again adds hours; the hours that came back go on first.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('imbuements') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  select * into i from public.hr_imbue_rules where imbue_id = p_imbue;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_imbue')); end if;
  if p_equip_slot is distinct from i.equip_slot then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'wrong_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 0 or p_price > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if not exists (select 1 from public.hr_items where item_id = i.item_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'imbue_owed')); end if;
  v_verb := 'imbue_apply:' || p_imbue || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- WORN-IMBUES (1077-worn-imbues.sql): IN TOWN. The settle plays a worn imbuement from its window's start and the timer takes the whole
  -- window off it, so one applied mid-hunt would fight before it was bought, and run out by another clock viewed than closed.
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s.id)); end if;
  v_il := public.hr_worn_level(v_uid, p_slot, p_equip_slot);
  if v_il is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_piece')); end if;
  v_lv := public.hr_level_of(v_uid, p_slot);
  -- THE BAND LOCK (item 3a): the imbuement's band, the catalogue's, more than wearAhead over the server's Level cannot be worn.
  if not public.hr_imbue_wearable(i.band, v_lv) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'band_locked', 'band', i.band, 'level', v_lv)); end if;
  -- IMBUE-FEE-TIMER (1078-imbue-fee-timer.sql): THE FEE AT THE BAND (21 D-19), the catalogue's band, never the worn piece's item Level nor
  -- the hero's Level. The imbuement sits on the hero's slot (D-20), so a fee read off the piece would price a cheap piece and wear a dear one.
  v_fee := public.hr_imbue_fee(i.band);
  if v_fee <> p_price then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'imbues', public.hr_imbues_view(v_uid, p_slot))); end if;
  select * into w from public.hero_worn_imbue where user_id = v_uid and slot = p_slot and equip_slot = p_equip_slot;
  v_same := coalesce(w.imbue_id = p_imbue, false);
  /* THE CHARGE, all or nothing: the hours that came back, one made one (hr_imbue_restock), then the purse. */
  begin
    v_got := public.hr_imbue_restock(v_uid, p_slot, p_imbue, 0, true);
    v_life := (v_got->>'ms')::bigint;
    if v_life <= 0 then raise exception using errcode = 'HRI71', message = 'imbue: none held'; end if;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'imbue_apply', 'imbue', p_imbue, 'item', i.item_id, 'equip_slot', p_equip_slot,
                                                                      'band', i.band, 'item_level', v_il, 'level', v_lv, 'life_ms', v_life, 'hours_ms', v_got->'hours_ms',
                                                                      'quality', v_got->'from', 'took', v_got->'took'->'from',
                                                                      'replaced', case when w.imbue_id is null then null
                                                                                       else jsonb_build_object('imbue', w.imbue_id, 'ms_kept', w.ms_left) end))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRI72', message = 'imbue: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRI73', message = 'imbue: replayed'; end if;
  exception
    when sqlstate 'HRI71' then return public.hr_note_rejection(c_verb, p_slot, coalesce(v_got->'took', '{}'::jsonb) || jsonb_build_object('ok', false, 'error', 'insufficient_item', 'item_id', i.item_id));
    when sqlstate 'HRI72' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRI73' then return jsonb_build_object('ok', true, 'replayed', true);
  end;
  -- THE HOURS OF WHAT IT REPLACES COME BACK (the depot key is held since the restock)
  if w.imbue_id is not null and not v_same then
    insert into public.company_imbue_hours as h (user_id, imbue_id, ms_left) values (v_uid, w.imbue_id, w.ms_left)
      on conflict (user_id, imbue_id) do update set ms_left = h.ms_left + excluded.ms_left, updated_at = now();
  end if;
  insert into public.hero_worn_imbue as h (user_id, slot, equip_slot, imbue_id, band, quality, ms_left)
    values (v_uid, p_slot, p_equip_slot, p_imbue, i.band, coalesce(v_got->>'from', 'plain'), v_life + case when v_same then w.ms_left else 0 end)
    on conflict (user_id, slot, equip_slot) do update
      set imbue_id = excluded.imbue_id, band = excluded.band, quality = excluded.quality, ms_left = excluded.ms_left, updated_at = now();
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_fee, 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_imbue_extend(p_slot int, p_equip_slot text, p_piece text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'imbue_extend';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ver bigint; w public.hero_worn_imbue%rowtype; v public.hr_imbue_levers%rowtype;
  v_take jsonb; v_a jsonb; v_add bigint; v_s public.hunt_sessions%rowtype;
begin
  -- IMBUE-NINE (2755-imbue-nine.sql): A BOSS'S PIECES ADD HOURS to the imbuement worn in one slot. In town, for the apply's reason.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('imbuements') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or p_equip_slot is null or not exists (select 1 from public.hr_imbue_rules where equip_slot = p_equip_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_piece is null or not exists (select 1 from public.hr_imbue_pieces where item_id = p_piece) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_verb := 'imbue_extend:' || p_equip_slot || ':' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s.id)); end if;
  select * into w from public.hero_worn_imbue where user_id = v_uid and slot = p_slot and equip_slot = p_equip_slot;
  if w.imbue_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_imbue')); end if;
  if not exists (select 1 from public.hr_imbue_pieces where item_id = p_piece and w.band between band_from and band_to) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'piece_far')); end if;
  select * into v from public.hr_imbue_levers where id = 1;
  v_add := v.extend_hours::bigint * 3600000;
  begin
    v_take := public.hr_materials_take(v_uid, p_slot, jsonb_build_object(p_piece, v.extend_pieces), true);
    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRI71', message = 'imbue: pieces short'; end if;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'imbue_extend', 'imbue', w.imbue_id, 'item', p_piece, 'n', v.extend_pieces,
                                                                      'equip_slot', p_equip_slot, 'add_ms', v_add, 'took', v_take->'from'))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRI72', message = 'imbue: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRI73', message = 'imbue: replayed'; end if;
  exception
    when sqlstate 'HRI71' then return public.hr_note_rejection(c_verb, p_slot, v_take || jsonb_build_object('ok', false));
    when sqlstate 'HRI72' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRI73' then return jsonb_build_object('ok', true, 'replayed', true);
  end;
  update public.hero_worn_imbue set ms_left = ms_left + v_add, updated_at = now() where user_id = v_uid and slot = p_slot and equip_slot = p_equip_slot;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_imbues_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_lv int;
begin
  -- THE SECTION `imbues` (1063-flame-temper.sql; restated by 1071-tp-im-server.sql; 21 section 3.6): what each slot wears and how long it
  -- has, every imbuement's fee where its slot wears a piece (null where nothing is worn), and whether this hero's Level may wear it.
  -- IMBUE-FEE-TIMER (1078-imbue-fee-timer.sql): each fee is the imbuement's band's (21 D-19), the very one hr_imbue_apply takes, so the price
  -- a player reads is the price the verb charges. It is listed where a piece is worn in the slot, since the verb answers no_piece elsewhere.
  -- IMBUE-NINE (2755-imbue-nine.sql): `hours`, the account's hours that came back, and `made`, its Fine and Master ones [fine, master].
  if not public.hr_flag_on('imbuements') then return null; end if;
  v_lv := public.hr_level_of(p_user, p_slot);
  return jsonb_build_object(
    'worn', (select coalesce(jsonb_object_agg(w.equip_slot, jsonb_build_object('imbue', w.imbue_id, 'band', w.band, 'quality', w.quality, 'ms_left', w.ms_left)), '{}'::jsonb)
               from public.hero_worn_imbue w where w.user_id = p_user and w.slot = p_slot),
    'fees', (select coalesce(jsonb_object_agg(i.imbue_id, public.hr_imbue_fee(i.band)), '{}'::jsonb)
               from public.hr_imbue_rules i where public.hr_worn_level(p_user, p_slot, i.equip_slot) is not null),
    'wearable', (select coalesce(jsonb_object_agg(i.imbue_id, public.hr_imbue_wearable(i.band, v_lv)), '{}'::jsonb) from public.hr_imbue_rules i),
    'hours', (select coalesce(jsonb_object_agg(h.imbue_id, h.ms_left), '{}'::jsonb) from public.company_imbue_hours h where h.user_id = p_user),
    'made', (select coalesce(jsonb_object_agg(m.imbue_id, jsonb_build_array(m.fine, m.master)), '{}'::jsonb) from (
               select i.imbue_id, coalesce(sum(s.qty) filter (where s.quality = 1), 0) as fine, coalesce(sum(s.qty) filter (where s.quality = 2), 0) as master
                 from public.company_stock s join public.hr_imbue_rules i on i.item_id = s.item_id where s.user_id = p_user group by i.imbue_id) m));
end $fn$;

-- ── §4 THE TIMER, THE HUNT'S BEGIN AND THE REPORT ────────────────────────────
create or replace function public.hr_imbue_run(p_user uuid, p_slot int, p_session uuid, p_from timestamptz, p_ms bigint)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare w record; v_left bigint; v_got jsonb; v_ahead bigint;
begin
  -- IMBUE-NINE (2755-imbue-nine.sql): p_ms hunted milliseconds from p_from (0: a hunt begins) off every imbuement that PLAYS (hr_worn_imbues_of's rule:
  -- in its own kind's slot, with a piece worn there), and the next hours for one with less than ahead_hours left. Three rows at most.
  select l.ahead_hours::bigint * 3600000 into v_ahead from public.hr_imbue_levers l where l.id = 1;
  for w in select x.equip_slot, x.imbue_id, x.ms_left, r.item_id from public.hero_worn_imbue x
             join public.hr_imbue_rules r on r.imbue_id = x.imbue_id and r.equip_slot = x.equip_slot
             join public.player_equipment e on e.user_id = x.user_id and e.slot = x.slot and e.equip_slot = x.equip_slot
            where x.user_id = p_user and x.slot = p_slot order by x.equip_slot for update of x loop
    v_left := greatest(0, w.ms_left - p_ms);
    if v_left < v_ahead then
      v_got := public.hr_imbue_restock(p_user, p_slot, w.imbue_id, v_left, false);
      if (v_got->>'ms')::bigint > 0 then
        v_left := v_left + (v_got->>'ms')::bigint;
        -- (no item_id or qty: the bag did not move, and the ledger's quantities are the bag's)
        insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id)
          values (p_user, p_slot, 'shop', 'imbue_refill', jsonb_build_object('reason', 'imbue_refill', 'imbue', w.imbue_id, 'item', w.item_id, 'equip_slot', w.equip_slot,
                    'life_ms', v_got->'ms', 'hours_ms', v_got->'hours_ms', 'quality', v_got->'from', 'took', v_got->'took'->'from'), p_session);
      end if;
    end if;
    if v_left > 0 then
      update public.hero_worn_imbue set ms_left = v_left, updated_at = now()
       where user_id = p_user and slot = p_slot and equip_slot = w.equip_slot and ms_left <> v_left;
    else
      -- THE LAST OF IT RAN OUT inside this window: the row goes and the hunt's timeline says when
      delete from public.hero_worn_imbue where user_id = p_user and slot = p_slot and equip_slot = w.equip_slot;
      insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
        values (p_session, p_user, p_slot, 'slot_dry', p_from + w.ms_left * interval '1 millisecond', jsonb_build_object('item', w.item_id));
      -- (the Hunt Report reads `dry` from these rows, beside the supplies that ran out: hr_hunt_apply_member, 1053-hunt-report.sql)
    end if;
  end loop;
end $fn$;

create or replace function public.hr_flame_temper_settle()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_ms bigint;
begin
  -- 1063-flame-temper.sql: a hero's settled window moved forward by v_ms hunted milliseconds. Only hunted time moves an imbuement's clock.
  -- INNER-FLAME (1074-inner-flame-luck.sql): the fire left this trigger for the settle's walk (hr_flame_settle), on the window's own clock.
  -- IMBUE-FEE-TIMER (1078-imbue-fee-timer.sql): ONLY WHILE WORN (21 D-20). An imbuement on a bare slot keeps its hours. Gear never changes in a hunt
  -- (equip and hr_piece_wear answer hunt_open), so the rows that run are fixed for the hunt and every cut of its windows charges the same.
  -- IMBUE-NINE (2755-imbue-nine.sql): hr_imbue_run charges the window and takes the next hours.
  v_ms := floor(extract(epoch from (new.settled_to - old.settled_to)) * 1000)::bigint;
  if v_ms <= 0 then return null; end if;
  -- IN-TOWN (2730-training-in-town.sql): training is no hunted time (its pay reads no imbuement), so an imbuement put on or taken off there neither runs nor saves an hour
  if not public.hr_hunt_away(new.hunt_id) then return null; end if;
  if public.hr_flag_on('imbuements') then perform public.hr_imbue_run(new.user_id, new.slot, new.id, old.settled_to, v_ms); end if;
  return null;
end $fn$;

create or replace function public.hr_imbue_enter()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- IMBUE-NINE (2755-imbue-nine.sql): a hunt begins: an imbuement short of a whole window takes its next hours before the first one plays.
  -- Training is no hunt (hr_hunt_away, 2730-training-in-town.sql): it plays no imbuement, so its start takes nothing out of Storage.
  if not public.hr_hunt_away(new.hunt_id) then return null; end if;
  if public.hr_flag_on('imbuements') then perform public.hr_imbue_run(new.user_id, new.slot, new.id, new.settled_to, 0); end if;
  return null;
end $fn$;
drop trigger if exists hr_imbue_enter on public.hunt_sessions;
create trigger hr_imbue_enter after insert on public.hunt_sessions for each row execute function public.hr_imbue_enter();

-- The two report bodies are RESTATED WHOLE (as 1929-depth-limit.sql left them, with this file's key `imb`), never patched: tests/patch-chain-guard.mjs.
do $mig$
declare r record; v_def text; v_md5 text;
begin
  for r in select * from (values ('public.hr_hunt_report_ok(jsonb)', '9d27197e4959916a1da116086f7adab9'), ('public.hr_hunt_report_add(jsonb,jsonb)', '6b1c6da54e45e6c635e09c857ffc0de5')) x(sig, pin) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    if strpos(v_def, 'IMBUE-NINE (2755-imbue-nine.sql)') > 0 then continue; end if;
    v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
    if v_md5 <> r.pin then raise exception 'PIN: % is neither the image this file was cut from nor its own: md5 % - another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

CREATE OR REPLACE FUNCTION public.hr_hunt_report_ok(p jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_k text; v_v jsonb; v_e jsonb; v_smax int; v_fmax int; v_max int; v_cap int; v_key text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  -- DANGER-FALLS (1057-danger-falls.sql): the scale's bounds, read only when the report carries its keys (a tier hunt's never does); the
  -- deepest step proved first, so each fall is read against it
  if p ? 'deep' or p ? 'falls' or p ? 'held' or p ? 'died' then
    select r.step_max into v_smax from public.hr_danger_rules r where r.id;
    select max(s.fall_pm) into v_fmax from public.hr_danger_stances s;
    v_max := public.hr_hunt_limit('report_falls_max');
    if v_smax is null or v_fmax is null or v_max is null then return false; end if;
    if not p ? 'deep' or jsonb_typeof(p->'deep') <> 'number' or (p->>'deep') !~ '^[0-9]{1,4}$' then return false; end if;
    if (p->>'deep')::int > v_smax then return false; end if;
  end if;
  for v_k, v_v in select key, value from jsonb_each(p) loop
    case v_k
      when 'low' then
        -- (each type is proved by its own statement before anything reads inside it: an OR's order is the planner's, never ours)
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) <> 4
           or jsonb_typeof(v_v->'pm') is distinct from 'number' or (v_v->>'pm') !~ '^[0-9]{1,4}$'
           or jsonb_typeof(v_v->'by') is distinct from 'string' or (v_v->>'by') !~ '^[a-z0-9_]{1,64}$'
           or jsonb_typeof(v_v->'blow') is distinct from 'string' or (v_v->>'blow') !~ '^[a-z0-9_]{1,64}$'
           or jsonb_typeof(v_v->'at') is distinct from 'number' or (v_v->>'at') !~ '^[0-9]{1,15}$' then return false; end if;
        -- (a whole number by now: the cast cannot raise)
        if (v_v->>'pm')::int > 1000 then return false; end if;
      when 'close' then
        if jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[0-9]{1,9}$' then return false; end if;
      when 'fired' then
        -- { rule id (conditions.js RULE_ID): uses }, at most 32 rules
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > 32
           or exists (select 1 from jsonb_each(v_v) f where f.key !~ '^[a-z0-9_]{1,24}$' or jsonb_typeof(f.value) <> 'number'
                        or (f.value #>> '{}') !~ '^[0-9]{1,9}$') then return false; end if;
      when 'waits' then
        -- { rule id: { why (events.js rule_wait): n } }, at most 32 rules and 8 reasons a rule
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > 32
           or exists (select 1 from jsonb_each(v_v) w where w.key !~ '^[a-z0-9_]{1,24}$' or jsonb_typeof(w.value) <> 'object') then return false; end if;
        if exists (select 1 from jsonb_each(v_v) w where (select count(*) from jsonb_object_keys(w.value)) > 8
                      or exists (select 1 from jsonb_each(w.value) x where x.key !~ '^[a-z_]{1,16}$' or jsonb_typeof(x.value) <> 'number'
                                   or (x.value #>> '{}') !~ '^[0-9]{1,9}$')) then return false; end if;
      when 'bar' then
        if jsonb_typeof(v_v) <> 'array' then return false; end if;
        if jsonb_array_length(v_v) > 16 then return false; end if;
        for v_e in select value from jsonb_array_elements(v_v) loop
          if jsonb_typeof(v_e) <> 'array' then return false; end if;
          if jsonb_array_length(v_e) <> 3
             or jsonb_typeof(v_e->0) <> 'string' or (v_e->>0) !~ '^[a-z0-9_]{1,24}$'
             or jsonb_typeof(v_e->1) <> 'string' or (v_e->>1) !~ '^[a-z0-9_]{1,64}$'
             or jsonb_typeof(v_e->2) <> 'number' or (v_e->>2) !~ '^[0-9]{1,3}$' then return false; end if;
        end loop;
      when 'gear' then
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) <> 3
           or exists (select 1 from jsonb_each(v_v) g where g.key not in ('w', 'a', 'n') or jsonb_typeof(g.value) <> 'number'
                        or (g.value #>> '{}') !~ '^[0-9]{1,4}$') then return false; end if;
      when 'imb' then
        -- IMBUE-NINE (2755-imbue-nine.sql): what each worn imbuement did { imbue id: whole number }, at most 6
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > 6
           or exists (select 1 from jsonb_each(v_v) h where h.key !~ '^[a-z0-9_]{1,64}$'
                        or jsonb_typeof(h.value) <> 'number' or (h.value #>> '{}') !~ '^[0-9]{1,12}$') then return false; end if;
      when 'deep' then
        null;  -- DANGER-FALLS: proved above
      when 'held' then
        -- DEPTH-LIMIT (1929-depth-limit.sql): the deepest step held, at or under the deepest reached
        if jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[0-9]{1,4}$' then return false; end if;
        if (v_v #>> '{}')::int > (p->>'deep')::int then return false; end if;
      when 'died' then
        -- DEPTH-LIMIT: the last death, { at, from }, at or under the deepest reached
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) <> 2
           or jsonb_typeof(v_v->'at') is distinct from 'number' or (v_v->>'at') !~ '^[0-9]{1,14}$'
           or jsonb_typeof(v_v->'from') is distinct from 'number' or (v_v->>'from') !~ '^[0-9]{1,4}$' then return false; end if;
        if (v_v->>'from')::int > (p->>'deep')::int then return false; end if;
      when 'heal', 'took' then
        -- THE LEDGER (19-power-ledger L7, folded in while staged): the company's healing by source { id: n } (at most 16) and damage taken by
        -- seat { one digit: n } (at most 10), whole numbers of at most 12 digits
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        -- (the cap and the key pattern set first: a SQL CASE inside an IF would end the condition at its own THEN)
        v_cap := 10; v_key := '^[0-9]$';
        if v_k = 'heal' then v_cap := 16; v_key := '^[a-z0-9_]{1,64}$'; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > v_cap
           or exists (select 1 from jsonb_each(v_v) h where h.key !~ v_key
                        or jsonb_typeof(h.value) <> 'number' or (h.value #>> '{}') !~ '^[0-9]{1,12}$') then return false; end if;
      when 'sup' then
        -- THE LEDGER: the hero's store bill and time by step bucket { step: [gold, ms] } (at most 32, each a step of the scale)
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > 32
           or exists (select 1 from jsonb_each(v_v) u where u.key !~ '^[0-9]{1,4}$' or jsonb_typeof(u.value) <> 'array') then return false; end if;
        if exists (select 1 from jsonb_each(v_v) u where jsonb_array_length(u.value) <> 2
                     or jsonb_typeof(u.value->0) is distinct from 'number' or (u.value->>0) !~ '^[0-9]{1,12}$'
                     or jsonb_typeof(u.value->1) is distinct from 'number' or (u.value->>1) !~ '^[0-9]{1,12}$') then return false; end if;
        -- (keys are whole numbers by now: the cast cannot raise)
        if exists (select 1 from jsonb_object_keys(v_v) k where k::int > coalesce((select r.step_max from public.hr_danger_rules r where r.id), -1)) then
          return false; end if;
      when 'falls' then
        -- DANGER-FALLS (1057-danger-falls.sql): [{ at, from, to, hero?, pm, monster }], 1..report_falls_max of them
        if jsonb_typeof(v_v) <> 'array' then return false; end if;
        if jsonb_array_length(v_v) < 1 or jsonb_array_length(v_v) > v_max then return false; end if;
        for v_e in select value from jsonb_array_elements(v_v) loop
          if jsonb_typeof(v_e) <> 'object' then return false; end if;
          if exists (select 1 from jsonb_object_keys(v_e) k where k not in ('at', 'from', 'to', 'hero', 'pm', 'monster'))
             or jsonb_typeof(v_e->'at') is distinct from 'number' or (v_e->>'at') !~ '^[0-9]{1,15}$'
             or jsonb_typeof(v_e->'from') is distinct from 'number' or (v_e->>'from') !~ '^[0-9]{1,4}$'
             or jsonb_typeof(v_e->'to') is distinct from 'number' or (v_e->>'to') !~ '^[0-9]{1,4}$'
             or jsonb_typeof(v_e->'pm') is distinct from 'number' or (v_e->>'pm') !~ '^[0-9]{1,4}$'
             or (v_e ? 'hero' and (jsonb_typeof(v_e->'hero') is distinct from 'number' or (v_e->>'hero') !~ '^[0-9]$'))
             or jsonb_typeof(v_e->'monster') is distinct from 'string' or (v_e->>'monster') !~ '^[a-z0-9_]{1,64}$' then return false; end if;
          -- (whole numbers by now) a fall never climbs, never starts past the deepest step, and reads under a stance's trigger (0: a death)
          if (v_e->>'to')::int > (v_e->>'from')::int or (v_e->>'from')::int > (p->>'deep')::int or (v_e->>'pm')::int >= v_fmax then
            return false; end if;
        end loop;
      else return false;
    end case;
  end loop;
  return true;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_report_add(p_a jsonb, p_b jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  a jsonb := case when jsonb_typeof(p_a) = 'object' then p_a else '{}'::jsonb end;
  b jsonb := case when jsonb_typeof(p_b) = 'object' then p_b else '{}'::jsonb end;
  v_low jsonb; v_fired jsonb; v_waits jsonb; v_dry jsonb; v_inner jsonb; v_k text; v_av jsonb; v_bv jsonb;
  v_falls jsonb; v_max int; v_heal jsonb; v_took jsonb; v_sup jsonb;
begin
  v_low := case when jsonb_typeof(b->'low') is distinct from 'object' then a->'low'
                when jsonb_typeof(a->'low') is distinct from 'object' then b->'low'
                when (b->'low'->>'pm')::int < (a->'low'->>'pm')::int
                  or ((b->'low'->>'pm')::int = (a->'low'->>'pm')::int and (b->'low'->>'at')::bigint < (a->'low'->>'at')::bigint) then b->'low'
                else a->'low' end;
  select jsonb_object_agg(k, v) into v_fired from (
    select k, sum(n) as v from (
      select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->'fired') = 'object' then a->'fired' else '{}'::jsonb end)
      union all
      select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->'fired') = 'object' then b->'fired' else '{}'::jsonb end)) u
    group by k order by min(o), k limit 48) f;
  for v_k, v_av, v_bv in
    select k, (array_agg(v) filter (where o = 0))[1], (array_agg(v) filter (where o = 1))[1]
      from (select key as k, value as v, 0 as o from jsonb_each(case when jsonb_typeof(a->'waits') = 'object' then a->'waits' else '{}'::jsonb end)
            union all
            select key, value, 1 from jsonb_each(case when jsonb_typeof(b->'waits') = 'object' then b->'waits' else '{}'::jsonb end)) u
     group by k order by min(o), k limit 48
  loop
    select jsonb_object_agg(why, v) into v_inner from (
      select why, sum(n) as v from (
        select key as why, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(v_av) = 'object' then v_av else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(v_bv) = 'object' then v_bv else '{}'::jsonb end)) r
      group by why order by min(o), why limit 8) s;
    v_waits := coalesce(v_waits, '{}'::jsonb) || jsonb_build_object(v_k, coalesce(v_inner, '{}'::jsonb));
  end loop;
  select jsonb_object_agg(k, v) into v_dry from (
    select k, min(at) as v from (
      select key as k, (value #>> '{}')::bigint as at, 0 as o from jsonb_each(case when jsonb_typeof(a->'dry') = 'object' then a->'dry' else '{}'::jsonb end)
      union all
      select key, (value #>> '{}')::bigint, 1 from jsonb_each(case when jsonb_typeof(b->'dry') = 'object' then b->'dry' else '{}'::jsonb end)) u
    group by k order by min(o), k limit 32) d;
  -- DANGER-FALLS (1057-danger-falls.sql): the falls of both, read only when a side has any (a settle off the scale reads nothing more)
  if jsonb_typeof(a->'falls') = 'array' or jsonb_typeof(b->'falls') = 'array' then
    v_max := greatest(0, coalesce(public.hr_hunt_limit('report_falls_max'), 0));
    select jsonb_agg(k.e order by k.at) into v_falls from (
      select d.e, d.at from (
        select distinct on (u.at) u.e, u.at from (
          select value as e, (value->>'at')::bigint as at, 0 as o
            from jsonb_array_elements(case when jsonb_typeof(a->'falls') = 'array' then a->'falls' else '[]'::jsonb end)
          union all
          select value, (value->>'at')::bigint, 1
            from jsonb_array_elements(case when jsonb_typeof(b->'falls') = 'array' then b->'falls' else '[]'::jsonb end)) u
        order by u.at, u.o) d
      order by d.at desc limit v_max) k;
  end if;
  -- THE LEDGER (19-power-ledger L7, folded in while staged): `heal` and `took` added key by key (old keys first, then new by name, up to
  -- 16 and 10), `sup` each bucket's [gold, ms] added (up to 32); read only when a side has the key
  if jsonb_typeof(a->'heal') = 'object' or jsonb_typeof(b->'heal') = 'object' then
    select jsonb_object_agg(k, v) into v_heal from (
      select k, sum(n) as v from (
        select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->'heal') = 'object' then a->'heal' else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->'heal') = 'object' then b->'heal' else '{}'::jsonb end)) u
      group by k order by min(o), k limit 16) f;
  end if;
  if jsonb_typeof(a->'took') = 'object' or jsonb_typeof(b->'took') = 'object' then
    select jsonb_object_agg(k, v) into v_took from (
      select k, sum(n) as v from (
        select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->'took') = 'object' then a->'took' else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->'took') = 'object' then b->'took' else '{}'::jsonb end)) u
      group by k order by min(o), k limit 10) f;
  end if;
  if jsonb_typeof(a->'sup') = 'object' or jsonb_typeof(b->'sup') = 'object' then
    select jsonb_object_agg(k, jsonb_build_array(g, ms)) into v_sup from (
      select k, sum(g) as g, sum(ms) as ms from (
        select key as k, (value->>0)::numeric as g, (value->>1)::numeric as ms, 0 as o
          from jsonb_each(case when jsonb_typeof(a->'sup') = 'object' then a->'sup' else '{}'::jsonb end)
        union all
        select key, (value->>0)::numeric, (value->>1)::numeric, 1
          from jsonb_each(case when jsonb_typeof(b->'sup') = 'object' then b->'sup' else '{}'::jsonb end)) u
      group by k order by min(o), k limit 32) f;
  end if;
  return jsonb_strip_nulls(jsonb_build_object(
    'low', v_low,
    'close', nullif(coalesce((a->>'close')::bigint, 0) + coalesce((b->>'close')::bigint, 0), 0),
    'fired', v_fired, 'waits', v_waits,
    'bar', coalesce(b->'bar', a->'bar'), 'gear', coalesce(b->'gear', a->'gear'),
    'dry', v_dry,
    'deep', greatest((a->>'deep')::bigint, (b->>'deep')::bigint), 'falls', v_falls,
    -- DEPTH-LIMIT (1929-depth-limit.sql): the deepest step held, and the later of the two deaths (the first of one instant)
    'held', greatest((a->>'held')::bigint, (b->>'held')::bigint),
    'died', case when coalesce((b->'died'->>'at')::bigint, -1) > coalesce((a->'died'->>'at')::bigint, -1) then b->'died' else a->'died' end,
    'heal', v_heal, 'took', v_took, 'sup', v_sup,
    -- IMBUE-NINE (2755-imbue-nine.sql): each imbuement's count added, old keys first, up to 6
    'imb', case when jsonb_typeof(a->'imb') = 'object' or jsonb_typeof(b->'imb') = 'object' then (select jsonb_object_agg(k, v) from (
      select k, sum(n) as v from (
        select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->'imb') = 'object' then a->'imb' else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->'imb') = 'object' then b->'imb' else '{}'::jsonb end)) u
      group by k order by min(o), k limit 6) f) end));
end $function$;

-- the player's two verbs, and nobody's else
do $mig$
declare v_role text; v_f text;
begin
  foreach v_f in array array['hr_imbue_restock(uuid, integer, text, bigint, boolean)', 'hr_imbue_run(uuid, integer, uuid, timestamptz, bigint)', 'hr_imbue_enter()',
                             'hr_flame_temper_settle()', 'hr_imbues_view(uuid, integer)', 'hr_imbue_apply(integer, text, text, bigint, uuid)', 'hr_imbue_extend(integer, text, text, uuid)'] loop
    execute 'revoke all on function public.' || v_f || ' from public, anon, authenticated, service_role';
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.%s from %I', v_f, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_imbue_apply(integer, text, text, bigint, uuid) to authenticated;
grant execute on function public.hr_imbue_extend(integer, text, text, uuid) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_imbue_extend', 'p_slot integer, p_equip_slot text, p_piece text, p_idem uuid', 'authenticated',
   'added 2755-imbue-nine.sql (feat/imbuements-first-nine): an ITEM SINK - so many of one boss''s piece (the catalogue''s) add the catalogue''s hours to the imbuement worn in a slot, in town; the client names ids alone; once a key')
on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the internals are nobody's, the two verbs the signed-in client's. (b) an apply takes one; the same again adds its hours; another gives the
-- hours back, and going back takes them and no made one. (c) a Master one goes first, for its 30 hours. (d) a hunt that begins with an hour left
-- takes the next from Storage, a window charges its own length and the last one's end is told. (e) a boss's pieces add hours, once a key, and one
-- piece is not enough. (f) in a hunt both verbs refuse. (g) the report's key.
-- (h) a hero in training: its start takes nothing out of Storage, an hour of it uses up nothing, and both verbs work.
do $mig$
declare v_u uuid := gen_random_uuid(); v jsonb; v_idem uuid := gen_random_uuid(); v_h bigint := 3600000; v_sid uuid; v_hunt text; v_ms bigint; v_t timestamptz; v_piece text;
begin
  if has_function_privilege('authenticated', 'public.hr_imbue_restock(uuid,integer,text,bigint,boolean)', 'execute') or has_function_privilege('authenticated', 'public.hr_imbue_run(uuid,integer,uuid,timestamptz,bigint)', 'execute')
     or has_function_privilege('anon', 'public.hr_imbue_extend(integer,text,text,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_imbue_extend(integer,text,text,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_imbue_apply(integer,text,text,bigint,uuid)', 'execute')
     or has_table_privilege('authenticated', 'public.company_imbue_hours', 'select') or has_table_privilege('anon', 'public.company_imbue_hours', 'select') then
    raise exception 'imbue-nine §5(a): a grant is wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if not public.hr_hunt_report_ok('{"imb": {"undead_slayer_3": 18420, "life_leech_2": 0}}') or public.hr_hunt_report_ok('{"imb": {"a": -1}}') or public.hr_hunt_report_ok('{"imb": {"a": 1.5}}')
     or public.hr_hunt_report_ok('{"imb": {"a": 1, "b": 1, "c": 1, "d": 1, "e": 1, "f": 1, "g": 1}}') or public.hr_hunt_report_ok('{"imb": [1]}')
     or public.hr_hunt_report_add('{"imb": {"a": 1, "b": 2}}', '{"imb": {"b": 3, "c": 4}}')->'imb' <> '{"a": 1, "b": 5, "c": 4}' or public.hr_hunt_report_add('{"close": 1}', '{}') ? 'imb' then
    raise exception 'imbue-nine §5(g): the report''s key'; end if;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'imbue-nine §5 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'imbue-nine §5: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'imbuements';
    update public.hr_imbue_rules set band = 1 where imbue_id in ('might_1', 'human_slayer_1');   -- (a new hero may wear them; rolled back)
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (v_u, 0, 'weapon', 'bronze_sword')
      on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
    insert into public.account_bank (user_id, item_id, qty) values (v_u, 'imbue_might_1', 3), (v_u, 'imbue_human_slayer_1', 1);
    -- (b)
    v := public.hr_imbue_apply(0, 'weapon', 'might_1', public.hr_imbue_fee(1), v_idem);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'imbue-nine §5(b): the apply answered %', left(v::text, 300); end if;
    perform public.hr_imbue_apply(0, 'weapon', 'might_1', public.hr_imbue_fee(1), v_idem);
    select ms_left into v_ms from public.hero_worn_imbue where user_id = v_u;
    if v_ms <> 20 * v_h or (select qty from public.account_bank where user_id = v_u and item_id = 'imbue_might_1') <> 2 then raise exception 'imbue-nine §5(b): one apply and its replay left % ms', v_ms; end if;
    perform public.hr_imbue_apply(0, 'weapon', 'might_1', public.hr_imbue_fee(1), gen_random_uuid());
    select ms_left into v_ms from public.hero_worn_imbue where user_id = v_u;
    if v_ms <> 40 * v_h then raise exception 'imbue-nine §5(b): the same one again left % ms, want 40 hours', v_ms; end if;
    perform public.hr_imbue_apply(0, 'weapon', 'human_slayer_1', public.hr_imbue_fee(1), gen_random_uuid());
    if (select ms_left from public.company_imbue_hours where user_id = v_u and imbue_id = 'might_1') is distinct from 40 * v_h then raise exception 'imbue-nine §5(b): the replaced one''s hours did not come back'; end if;
    v := public.hr_imbues_view(v_u, 0);
    if v->'hours' <> jsonb_build_object('might_1', 40 * v_h) or v->'made' <> '{}' then raise exception 'imbue-nine §5(b): the section reads %', left(v::text, 300); end if;
    perform public.hr_imbue_apply(0, 'weapon', 'might_1', public.hr_imbue_fee(1), gen_random_uuid());
    if (select ms_left from public.hero_worn_imbue where user_id = v_u) <> 40 * v_h or (select qty from public.account_bank where user_id = v_u and item_id = 'imbue_might_1') <> 1
       or exists (select 1 from public.company_imbue_hours where user_id = v_u and imbue_id = 'might_1') then raise exception 'imbue-nine §5(b): going back did not take the hours alone'; end if;
    -- (c)
    insert into public.company_stock (user_id, item_id, quality, qty) values (v_u, 'imbue_might_1', 2, 1), (v_u, 'imbue_might_1', 1, 1);
    if public.hr_imbues_view(v_u, 0)->'made' <> '{"might_1": [1, 1]}' then raise exception 'imbue-nine §5(c): the section''s made ones'; end if;
    perform public.hr_imbue_apply(0, 'weapon', 'might_1', public.hr_imbue_fee(1), gen_random_uuid());
    if (select ms_left from public.hero_worn_imbue where user_id = v_u) <> 70 * v_h or exists (select 1 from public.company_stock where user_id = v_u and quality = 2) then
      raise exception 'imbue-nine §5(c): a Master one did not go on first for 30 hours'; end if;
    delete from public.company_stock where user_id = v_u;
    -- (e)
    select item_id into v_piece from public.hr_imbue_pieces where band_from = 1 order by 1 limit 1;
    insert into public.account_bank (user_id, item_id, qty) values (v_u, v_piece, 3), (v_u, (select max(item_id) from public.hr_imbue_pieces where band_from > 1), 2);
    v_idem := gen_random_uuid();
    v := public.hr_imbue_extend(0, 'weapon', v_piece, v_idem);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'imbue-nine §5(e): the pieces answered %', left(v::text, 300); end if;
    perform public.hr_imbue_extend(0, 'weapon', v_piece, v_idem);
    if (select ms_left from public.hero_worn_imbue where user_id = v_u) <> 80 * v_h or (select qty from public.account_bank where user_id = v_u and item_id = v_piece) <> 1 then
      raise exception 'imbue-nine §5(e): two pieces and a replay did not add ten hours once'; end if;
    if public.hr_imbue_extend(0, 'weapon', v_piece, gen_random_uuid())->>'error' is distinct from 'insufficient_item' or public.hr_imbue_extend(0, 'body', v_piece, gen_random_uuid())->>'error' is distinct from 'no_imbue'
       or public.hr_imbue_extend(0, 'weapon', 'iron_bar', gen_random_uuid())->>'error' is distinct from 'bad_piece'
       or public.hr_imbue_extend(0, 'weapon', (select max(item_id) from public.hr_imbue_pieces where band_from > 1), gen_random_uuid())->>'error' is distinct from 'piece_far' then raise exception 'imbue-nine §5(e): a refusal is wrong'; end if;
    -- (h) one hour left, one in Storage, and the hero trains
    update public.hero_worn_imbue set ms_left = v_h where user_id = v_u;
    delete from public.hr_rate_counters where user_id = v_u;
    v_sid := public.hr_hunt_new_session(v_u, 0, (select g.hunt_id from public.hr_training_grounds g order by 1 limit 1), null, 0, null);
    update public.hunt_sessions set settled_to = settled_to + interval '1 hour' where id = v_sid;
    if (select ms_left from public.hero_worn_imbue where user_id = v_u) <> v_h or (select qty from public.account_bank where user_id = v_u and item_id = 'imbue_might_1') is distinct from 1
       or exists (select 1 from public.player_ledger where user_id = v_u and intent = 'imbue_refill') then raise exception 'imbue-nine §5(h): training moved an imbuement''s hours or Storage'; end if;
    update public.account_bank set qty = qty + 2 where user_id = v_u and item_id = v_piece;
    v := public.hr_imbue_extend(0, 'weapon', v_piece, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select ms_left from public.hero_worn_imbue where user_id = v_u) <> 11 * v_h then raise exception 'imbue-nine §5(h): a hero in training could not add hours: %', left(v::text, 300); end if;
    v := public.hr_imbue_apply(0, 'weapon', 'might_1', public.hr_imbue_fee(1), gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select ms_left from public.hero_worn_imbue where user_id = v_u) <> 31 * v_h then raise exception 'imbue-nine §5(h): a hero in training could not imbue: %', left(v::text, 300); end if;
    insert into public.account_bank (user_id, item_id, qty) values (v_u, 'imbue_might_1', 1);
    perform public.hr_hunt_close(v_sid, 'left', now(), true);
    -- (d) one hour left, one in Storage: the hunt's begin takes it
    update public.hero_worn_imbue set ms_left = v_h where user_id = v_u;
    select h.hunt_id into v_hunt from public.hr_danger_grounds h order by h.ref_step, h.hunt_id limit 1;
    v_sid := public.hr_hunt_new_session(v_u, 0, v_hunt, null, 0, null);
    select ms_left into v_ms from public.hero_worn_imbue where user_id = v_u;
    if v_ms <> 21 * v_h or exists (select 1 from public.account_bank where user_id = v_u and item_id = 'imbue_might_1')
       or (select count(*) from public.player_ledger where user_id = v_u and intent = 'imbue_refill') <> 1 then raise exception 'imbue-nine §5(d): the hunt''s begin left % ms', v_ms; end if;
    -- (f)
    if public.hr_imbue_apply(0, 'weapon', 'might_1', public.hr_imbue_fee(1), gen_random_uuid())->>'error' is distinct from 'hunt_open'
       or public.hr_imbue_extend(0, 'weapon', v_piece, gen_random_uuid())->>'error' is distinct from 'hunt_open' then raise exception 'imbue-nine §5(f): a verb worked in a hunt'; end if;
    -- (d) windows of 6, 6 and 6 hours leave 3; the next runs it out three hours in, and says so
    select settled_to into v_t from public.hunt_sessions where id = v_sid;
    for i in 1 .. 3 loop update public.hunt_sessions set settled_to = settled_to + interval '6 hours' where id = v_sid; end loop;
    if (select ms_left from public.hero_worn_imbue where user_id = v_u) <> 3 * v_h then raise exception 'imbue-nine §5(d): 18 hunted hours did not leave 3'; end if;
    update public.hunt_sessions set settled_to = settled_to + interval '6 hours' where id = v_sid;
    if exists (select 1 from public.hero_worn_imbue where user_id = v_u) or not exists (select 1 from public.hunt_session_events e where e.session_id = v_sid and e.type = 'slot_dry'
         and e.at = v_t + interval '21 hours' and e.data = '{"item": "imbue_might_1"}') then raise exception 'imbue-nine §5(d): the last one''s end was not told on its instant'; end if;
    raise exception using errcode = 'HRIOK', message = 'rolled back';
  exception when sqlstate 'HRIOK' then null; end;
  raise notice 'imbue-nine: hours come back, the next one goes on by itself, a boss''s pieces add hours; all green';
end $mig$;
