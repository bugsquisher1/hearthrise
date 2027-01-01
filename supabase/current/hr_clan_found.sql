-- supabase/current/hr_clan_found.sql: hr_clan_found AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_clan_found

CREATE OR REPLACE FUNCTION public.hr_clan_found(p_slot integer, p_name text, p_tag text, p_policy text, p_price bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'clan_found';
  v_uid uuid := auth.uid(); v_rule public.hr_clan_rules%rowtype; v_r jsonb; v_ver bigint; v_a jsonb; v_id uuid;
  v_name text := btrim(regexp_replace(left(coalesce(p_name, ''), 200), '\s+', ' ', 'g'));
  v_tag text := upper(btrim(coalesce(p_tag, '')));
  v_policy text := lower(btrim(coalesce(p_policy, 'open')));
  v_verb text;
  v_fault text;   -- CLAN-REVIEW-D (1129-clan-review-d.sql): hr_clan_name_fault's answer
begin
  -- SOCIAL-CLANS (1041-social-clans.sql): a clan for gold (25-6), from the account's purse, journalled; every refusal before the charge.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  -- PRESS-KEY-FIRST (1121-press-key-first.sql): a decided press answers its decision (its clan with it) before any budget or check.
  v_verb := c_verb || ':' || lower(v_name);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r->>'ok' = 'true' then
    return v_r || jsonb_build_object('replayed', true, 'clan', public.hr_clan_card((select m.clan_id from public.clan_members m where m.user_id = v_uid))); end if;
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('clan_create') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 1 or p_price > 1000000000 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  select * into v_rule from public.hr_clan_rules where id;
  if v_rule.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  -- CLAN-REVIEW-D (1129-clan-review-d.sql, Security D-2): every rule of the name and the tag is hr_clan_name_fault's, the one the
  -- Clan window asks before the price (hr_clan_name_check): the shape, the charset, the blocked words and the staff words.
  v_fault := public.hr_clan_name_fault(v_name, v_tag);
  if v_fault is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_fault)); end if;
  if v_policy not in ('open', 'invite') then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_policy')); end if;
  -- THE ACCOUNT'S CLAN KEY, then THE HERO'S LOCK: one account founds one clan, and the purse moves under hr_apply's version.
  perform public.hr_clan_account_lock(v_uid);
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if exists (select 1 from public.clan_members m where m.user_id = v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'already_in_clan')); end if;
  if p_price <> v_rule.found_gold then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'price', v_rule.found_gold)); end if;
  if exists (select 1 from public.clans c where lower(c.name) = lower(v_name)) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'name_taken')); end if;
  if exists (select 1 from public.clans c where c.tag = v_tag) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'tag_taken')); end if;
  -- THE CHARGE AND THE CLAN, ALL OR NOTHING: a name or tag another account took in the same instant unwinds the charge.
  begin
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'gold', -v_rule.found_gold,
             'journal', jsonb_build_object('kind', 'clan', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'clan_found', 'name', v_name, 'tag', v_tag, 'gold', v_rule.found_gold))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false)); end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then
      return jsonb_build_object('ok', true, 'replayed', true, 'clan', public.hr_clan_card((select m.clan_id from public.clan_members m where m.user_id = v_uid)));
    end if;
    insert into public.clans (name, tag, created_by, join_policy) values (v_name, v_tag, v_uid, v_policy) returning id into v_id;
    insert into public.clan_members (clan_id, user_id, role) values (v_id, v_uid, 'leader');
    insert into public.clan_ledger (clan_id, user_id, kind, item_id, qty) values (v_id, v_uid, 'member', 'found', v_rule.found_gold);
  exception when unique_violation then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error',
      case when exists (select 1 from public.clans c where c.tag = v_tag) then 'tag_taken' else 'name_taken' end));
  end;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_rule.found_gold, 'clan', public.hr_clan_card(v_id));
end $function$;
