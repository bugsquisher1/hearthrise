-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3110-offer-names.sql — AN OFFER NAMES THE HERO IT WAS SENT TO
--
-- STATUS: supabase/migration-notes/3110-offer-names.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 2124-who-is-shown.sql and 2672-hearth-molds.sql, the last files to write these four bodies.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-420.
-- ── WHAT CHANGES ───────────────────────────────────────────────────────────
--   market_listings    + for_slot: the hero an offer was sent to, by its sender's own words (null for the open book)
--   hr_offer_send      keeps that hero on the listing and in the press's stored answer, and a press sent again answers the same name
--   hr_offer_view      `yours` names the hero kept on the listing; `for_you` names the hero that sent the offer
--   hr_market_mine     `for` names the hero kept on the listing
--   hr_market_place    the journal's line says what was listed; the press's own record keeps the rest
--   hr_account_data_map  market_listings: for_slot is left out of the sender's download
--   A friend and a clan mate read the first hero, as everywhere (hr_social_person_to, 2124).
-- LOCKS: hr_offer_send writes again two rows it already holds. COST: one read of the caller's friends a listed offer, as before.
-- EDGE: none. CLIENT: none; the answers keep their shape, so any page works before and after.
-- NOT CHANGED: prices, fees, caps, escrow, who may be sent an offer, and every refusal of a first press.
-- WAY BACK: put the old lines back (§2 holds both texts); nothing that runs needs the column gone. The slot stays out of the download.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE HERO AN OFFER IS FOR ──
set local lock_timeout = '3s';
alter table public.market_listings add column if not exists for_slot smallint;
update public.hr_account_data_map m set redact = m.redact || 'for_slot'::text where m.tbl = 'market_listings' and m.col = 'user_id' and not 'for_slot' = any (m.redact);

-- ── §2 THE SPLICES ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  for f in select * from (values
    ('public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', '398d51535888a6622fc5119a5e0fbe93', '92b8da984830629489a8f167c698aa4f'),
    ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', '3f5add08bd103f5cca903efd010c6bf5', '1dde98184bb1cbf57815a4fa6306ffcb'),
    ('public.hr_offer_view(integer)', '1080b2a334cc4956b4cf1b7231109c6f', '6c7f7a20f67ee0946f044ac95f679fa4'),
    ('public.hr_market_mine(uuid,integer)', '6deae52bad2df9a243bec6925e0390e0', '11321dcfd5a1900146c128af223c176d')) q(sig, pre, post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post;   -- a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'OFFER-NAMES: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)', $o$      (v_uid, v_slot, 'trade', v_intent, p_item_id,$o$,
       $n$      (v_uid, v_slot, 'trade', split_part(v_intent, ':for:', 1) /* OFFER-NAMES (3110-offer-names.sql): what was listed */, p_item_id,$n$),
      -- the press and its answer
      ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', $o$  v_said jsonb;   -- PRESS-KEY-FIRST$o$,
       $n$  v_hero int; v_name text;   -- OFFER-NAMES (3110-offer-names.sql): the hero this target names, and its name
  v_said jsonb;   -- PRESS-KEY-FIRST$n$),
      ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', $o$    if not v_read or v_for = v_was then
      if v_said->>'ok' = 'true' then$o$, $n$    if not v_read or v_for = v_was or not v_said ? 'to' then
      -- OFFER-NAMES (3110-offer-names.sql): the same press, so the same name, or an id where the first was one; another is another press. An answer from before
      -- names were kept is one answer whatever is typed, and names nobody.
      if v_read and v_said ? 'to' then
        select n.hero_slot, public.hr_social_person_to(v_uid, v_was, n.hero_slot, n.named_only)->>'name' into v_hero, v_name from public.hr_social_named(v_uid, v_to) n;
        if (v_to ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') is distinct from (v_said ? 'by_id')
           or (v_said->>'to' is distinct from v_name and v_to !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then
          return jsonb_build_object('ok', false, 'error', 'intent_mismatch'); end if;
      end if;
      if v_said->>'ok' = 'true' then$n$),
      ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', $o$               || v_said || jsonb_build_object('replayed', true,
                    -- WHO-IS-SHOWN (2124-who-is-shown.sql): with no read token, the account the key was decided for, whatever was typed
                    'to', (select public.hr_social_person_to(v_uid, v_was, n.hero_slot, n.named_only)->>'name' from public.hr_social_named(v_uid, case when v_read then v_to else v_was::text end) n)); end if;
      return v_said || jsonb_build_object('replayed', true);$o$, $n$               || (v_said - 'by_id') || jsonb_build_object('replayed', true,
                    'to', coalesce(v_said->>'to', v_name, 'Adventurer')); end if;
      return (v_said - 'to' - 'by_id') || jsonb_build_object('replayed', true);$n$),
      ('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)', $o$  if coalesce(v_out->>'ok', 'false') = 'true' then
    -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, by the server's name for it, never the text that was typed.
    return public.hr_state_of(v_uid, v_slot) || v_out || jsonb_build_object('to',
      (select public.hr_social_person_to(v_uid, v_for, n.hero_slot, n.named_only)->>'name' from public.hr_social_named(v_uid, v_to) n));
  end if;
  return v_out;$o$, $n$  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, by the server's name for it, never the text that was typed.
  select n.hero_slot, public.hr_social_person_to(v_uid, v_for, n.hero_slot, n.named_only)->>'name' into v_hero, v_name from public.hr_social_named(v_uid, v_to) n;
  -- OFFER-NAMES (3110-offer-names.sql): kept on the listing and with the press's answer
  if coalesce(v_out->>'replayed', 'false') = 'true' then
    if v_out ? 'to' and ((v_to ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') is distinct from (v_out ? 'by_id')
       or (v_out->>'to' is distinct from v_name and v_to !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')) then
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch'); end if;
    v_name := coalesce(v_out->>'to', v_name);
  else
    update public.market_listings l set for_slot = coalesce(v_hero, (select min(ps.slot) from public.player_state ps where ps.user_id = v_for and not ps.presence_quiet)) where l.id = (v_out->'listed'->>'listing_id')::uuid and l.user_id = v_uid;
    update public.player_intents i set result = i.result || jsonb_build_object('to', v_name)
      || case when v_to ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then '{"by_id":true}'::jsonb else '{}'::jsonb end
     where i.user_id = v_uid and i.intent_id = p_idem and i.slot = v_slot and i.intent = v_head || v_for::text and i.result is not null;
  end if;
  if coalesce(v_out->>'ok', 'false') = 'true' then
    return public.hr_state_of(v_uid, v_slot) || (v_out - 'by_id') || jsonb_build_object('to', v_name);
  end if;
  return v_out - 'to' - 'by_id';$n$),
      -- the lists
      ('public.hr_offer_view(integer)', $o$'from', public.hr_social_name(l.user_id),$o$,
       $n$'from', public.hr_social_person_to(v_uid, l.user_id, l.slot, true)->>'name',   -- OFFER-NAMES (3110-offer-names.sql): the hero that sent it
                  $n$),
      ('public.hr_offer_view(integer)', $o$public.hr_social_person_to(v_uid, l.reserved_for, null, false)$o$, $n$case when l.for_slot is null then '{"name":"Adventurer"}'::jsonb else public.hr_social_person_to(v_uid, l.reserved_for, l.for_slot, true) end$n$),
      ('public.hr_market_mine(uuid,integer)', $o$public.hr_social_person_to(v_uid, l.reserved_for, null, false)$o$, $n$case when l.for_slot is null then '{"name":"Adventurer"}'::jsonb else public.hr_social_person_to(v_uid, l.reserved_for, l.for_slot, true) end$n$)
      ) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'OFFER-NAMES: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from f.post then raise exception 'OFFER-NAMES: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- A seller with two heroes, and two players with two each, the second alone hidden. (a) an offer to the hidden hero answers, lists and is found under its name and no other;
-- (b) the same press again answers the same, with the read budget spent too, and under another name, of that player or of the third, it is another press that changes nothing kept; (c) the journal says what was
-- listed and no account; (d) an offer to the hero that shows names that hero; (e) the player reads the hero that sent it; (f) an offer from before this file names nobody; (g) the download leaves the slot out;
-- (h) a press first sent by id answers an id alone.
do $chk$
declare
  v_u constant uuid[] := array['000000c0-0000-4000-a000-000000311001', '000000c0-0000-4000-a000-000000311002', '000000c0-0000-4000-a000-000000311003']::uuid[];
  v jsonb; v_all text := ''; v_item text; v_ask bigint; v_key uuid := gen_random_uuid(); v_id uuid; i int; v_name text; v_key2 uuid;
begin
  begin
    for i in 1..3 loop
      insert into auth.users (id) values (v_u[i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[i], 'offer-names probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u[i]::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'offer-names: hr_create_character refused: %', v - 'envelope'; end if;
      insert into public.player_state (user_id, slot) values (v_u[i], 1);
    end loop;
    insert into public.character_names (user_id, slot, name, canonical)
      select v_u[x.i], x.s, x.n, public.hr_canon_display_name(x.n) from (values (1, 0, 'Zqseller One'), (1, 1, 'Zqseller Two'), (2, 0, 'Zqshown Hero'), (2, 1, 'Zqquiet Hero'), (3, 0, 'Zqthird Shown'), (3, 1, 'Zqthird Quiet')) x(i, s, n)
      on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical;
    update public.player_state set presence_quiet = true where user_id in (v_u[2], v_u[3]) and slot = 1;
    update public.hr_market_config set enabled = true, min_level = 1;
    select m.item_id, m.floor_each into v_item, v_ask from public.hr_market_items m where m.listable order by m.floor_each, m.item_id limit 1;
    insert into public.account_bank (user_id, item_id, qty) values (v_u[1], v_item, 50) on conflict (user_id, item_id) do update set qty = 50;
    insert into public.account_wallet (user_id, gold) values (v_u[1], 100000) on conflict (user_id) do update set gold = 100000;
    perform set_config('request.jwt.claim.sub', v_u[1]::text, true);
    -- (a)
    v := public.hr_offer_send(1, v_key, v_item, 2, v_ask, 'zqquiet hero');
    if coalesce(v->>'ok', '') <> 'true' or v->>'to' is distinct from 'Zqquiet Hero' then raise exception 'offer-names §3(a): the offer read %', v - 'state'; end if;
    v_id := (v->'listed'->>'listing_id')::uuid;
    v_all := v_all || (v->>'to') || (public.hr_offer_view(0)->'yours')::text || (public.hr_market_mine(null, 0)->'listings')::text;
    if public.hr_offer_view(0)->'yours'->0->>'to' is distinct from 'Zqquiet Hero' or public.hr_market_mine(null, 0)->'listings'->0->>'for' is distinct from 'Zqquiet Hero' then
      raise exception 'offer-names §3(a): the lists read %', v_all; end if;
    -- (b)
    v := public.hr_offer_send(1, v_key, v_item, 2, v_ask, 'Zqquiet Hero');
    if v->>'replayed' is distinct from 'true' or v->>'to' is distinct from 'Zqquiet Hero' or v->'listed'->>'listing_id' is distinct from v_id::text then raise exception 'offer-names §3(b): sent again it read %', v - 'state'; end if;
    foreach v_name in array array['Zqshown Hero', 'Zqthird Shown', 'Zqthird Quiet', v_u[2]::text, v_u[3]::text] loop
      v := public.hr_offer_send(1, v_key, v_item, 2, v_ask, v_name);
      if v is distinct from '{"ok": false, "error": "intent_mismatch"}'::jsonb then raise exception 'offer-names §3(b): % read %', v_name, v; end if;
      v := public.hr_offer_send(1, v_key, v_item, 2, v_ask, 'Zqquiet Hero');
      if v->>'replayed' is distinct from 'true' or v->>'to' is distinct from 'Zqquiet Hero' or v ? 'by_id' then raise exception 'offer-names §3(b): after % it read %', v_name, v - 'state'; end if;
    end loop;
    insert into public.hr_rate_counters (user_id, bucket, window_start, n) values (v_u[1], 'market_read', now(), 100000)
      on conflict (user_id, bucket) do update set window_start = now(), n = 100000;
    v := public.hr_offer_send(1, v_key, v_item, 2, v_ask, 'Zqshown Hero');
    if v->>'replayed' is distinct from 'true' or v->>'to' is distinct from 'Zqquiet Hero' then raise exception 'offer-names §3(b): with the budget spent it read %', v; end if;
    v_all := v_all || v::text;
    delete from public.hr_rate_counters where user_id = v_u[1];
    -- (c)
    if (select count(*) from public.player_ledger l where l.user_id = v_u[1] and l.meta->>'listing' = v_id::text
          and l.intent = 'market_list:storage:' || v_item || ':2:' || v_ask) <> 1 or exists (select 1 from public.player_ledger l where l.user_id = v_u[1] and position(v_u[2]::text in to_jsonb(l)::text) > 0) then
      raise exception 'offer-names §3(c): the journal does not say what was listed, or says for whom'; end if;
    if position(v_u[2]::text in v_all) > 0 or position('Zqshown Hero' in v_all) > 0 then raise exception 'offer-names §3: an answer says the account or its other hero: %', left(v_all, 600); end if;
    -- (d)
    v := public.hr_offer_send(1, gen_random_uuid(), v_item, 3, v_ask, 'Zqshown Hero');
    if v->>'to' is distinct from 'Zqshown Hero' or (select l.for_slot from public.market_listings l where l.id = (v->'listed'->>'listing_id')::uuid) is distinct from 0::smallint then
      raise exception 'offer-names §3(d): the offer read %', v - 'state'; end if;
    -- (h) a press first sent by id answers an id, and no name
    v_key2 := gen_random_uuid(); v := public.hr_offer_send(1, v_key2, v_item, 4, v_ask, v_u[2]::text);
    if v->>'to' is distinct from 'Zqshown Hero' or v ? 'by_id' then raise exception 'offer-names §3(h): by id it read %', v - 'state'; end if;
    v := public.hr_offer_send(1, v_key2, v_item, 4, v_ask, v_u[2]::text);
    if v->>'replayed' is distinct from 'true' or v->>'to' is distinct from 'Zqshown Hero' or v ? 'by_id' then raise exception 'offer-names §3(h): by id again it read %', v - 'state'; end if;
    foreach v_name in array array['Zqshown Hero', 'Zqquiet Hero', 'Zqthird Shown', 'Zqthird Quiet', v_u[3]::text] loop
      v := public.hr_offer_send(1, v_key2, v_item, 4, v_ask, v_name);
      if v is distinct from '{"ok": false, "error": "intent_mismatch"}'::jsonb then raise exception 'offer-names §3(h): % read %', v_name, v; end if;
    end loop;
    -- (f) as a listing and a press from before this file
    update public.market_listings l set for_slot = null where l.id = v_id;
    update public.player_intents i set result = i.result - 'to' where i.user_id = v_u[1] and i.intent_id = v_key;
    if (select o->>'to' from jsonb_array_elements(public.hr_offer_view(0)->'yours') o where o->>'id' = v_id::text) is distinct from 'Adventurer' then raise exception 'offer-names §3(f): a listing from before names a hero'; end if;
    if public.hr_offer_send(1, v_key, v_item, 2, v_ask, 'Zqshown Hero') - 'state' is distinct from public.hr_offer_send(1, v_key, v_item, 2, v_ask, 'Zqquiet Hero') - 'state'
       or public.hr_offer_send(1, v_key, v_item, 2, v_ask, 'Zqseller One')->>'to' is distinct from 'Adventurer' then raise exception 'offer-names §3(f): a press from before reads by the name typed'; end if;
    -- (e)
    perform set_config('request.jwt.claim.sub', v_u[2]::text, true);
    v := public.hr_offer_view(0);
    if jsonb_array_length(v->'for_you') <> 3 or v->'for_you'->0->>'from' is distinct from 'Zqseller Two' or position(v_u[1]::text in v::text) > 0 then raise exception 'offer-names §3(e): the player reads %', v->'for_you'; end if;
    -- (g)
    if not exists (select 1 from public.hr_account_data_map m where m.tbl = 'market_listings' and m.col = 'user_id' and m.redact @> array['for_slot']) then raise exception 'offer-names §3(g): the download holds the slot'; end if;
    raise exception 'OFFER-NAMES-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'OFFER-NAMES-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
