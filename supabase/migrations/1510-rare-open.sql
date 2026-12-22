-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1510-rare-open.sql — A RARE IS OPENED BY HAND, OR BY AUTO OPEN (owner, 2026-12-22: "default it by letting them
--   open them, and they stack up in a single square, or they can opt to auto open").
--
-- STATUS: supabase/migration-notes/1510-rare-open.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-143 (it writes on the piece table).
-- ORDER: after 1267-piece-give.sql, whose hr_trait_pieces_view it restates, and 1490-hunt-equip-pieces.sql.
--
-- THE RULE
--   `unopened` is a fact about what the player has SEEN, never a hold. The piece is the account's own from the kill, exactly as before:
--   what drops, how often, and what it is are untouched, and it takes no bag slot, so a full bag never stops an opening or loses a Rare.
--   A piece a HUNT finds (session_id set) lands unopened when the account's Auto Open is off. The settle is the one writer, so a watched
--   hunt and one with the browser closed land the same. A piece from a cache or a chest was opened by that press and lands opened.
--   ANY USE OPENS IT: worn, held for the Market or for a hunting hero, given, carried over or rerolled. So a client that does not know
--   the flag (today's UI, a phone) never holds a Rare it cannot use. The new UI offers those verbs only after the opening.
--
-- THE CHOICE (company_plans.rares_auto_open): null = never chosen, and pieces land opened, as today. The new UI writes false the first
--   time it opens on an account, so nobody collects unopened Rares before a screen exists that opens them.
--
-- THE CONTRACT
--   hr_piece_open(p_slot int, p_piece uuid) -> the hero's envelope. authenticated. Opens one of the account's pieces, or every one when
--     p_piece is null. Allowed in town and in a hunt. Refusals: not_signed_in | pieces_dark | bad_slot | rate_limited | no_character |
--     unknown_piece. Pressing twice opens once: an opened piece answers ok and changes nothing, so it needs no key.
--   hr_piece_auto_open(p_slot int, p_on boolean) -> the hero's envelope. authenticated. Writes the choice; on also opens what waits.
--     Refusals: the same, and bad_value.
--   The section `pieces`: a piece + `unopened` (only when true), the section + `auto_open`.
-- WHAT IT DOES NOT HIDE: the envelope still names an unopened piece's item to its own account, so an older client keeps working. A player
--   who reads the network tab spoils their own surprise and gains nothing.
--
-- NO JOURNAL: no gold, item, owner or worn slot moves.
-- LOCKS: the hero (hr_hunt_lock), then the pieces in id order, as hr_hunt_equip takes them.
-- COST: one primary key read a piece landed (a Rare every 15 hunted hours a hero). Nothing on any other settle.
-- EDGE: none. CLIENT: src/session/rare-open.js, after this file.
-- REVERSIBLE: restate hr_trait_pieces_view from 1267-piece-give.sql, drop the two verbs with their baseline rows, the two triggers, their
--   function and the two columns. Every piece is then simply opened.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_src text; v_md5 text;
begin
  if to_regclass('public.trait_pieces') is null or to_regclass('public.company_plans') is null or to_regclass('public.trait_piece_seats') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_rpc_gate(text)') is null
     or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null or to_regprocedure('public.hr_state_of(uuid,integer)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: apply 1051-company-start.sql and 1267-piece-give.sql (and the chain under them) first'; end if;
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_trait_pieces_view(uuid,integer)'));
  v_md5 := md5(v_src);
  if v_md5 is distinct from '372513cefeb22fbd71696f465d46d1d6' and position('RARE-OPEN (1510-rare-open.sql)' in coalesce(v_src, '')) = 0 then
    raise exception 'PIN: hr_trait_pieces_view is neither 1267-piece-give.sql''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE FACT AND THE CHOICE ───────────────────────────────────────────────
alter table public.trait_pieces add column if not exists unopened boolean not null default false;
comment on column public.trait_pieces.unopened is '1510-rare-open.sql: found by a hunt and not opened by its account yet. What the player has seen, never a hold: any use opens it.';
alter table public.company_plans add column if not exists rares_auto_open boolean;
comment on column public.company_plans.rares_auto_open is '1510-rare-open.sql: Auto Open. null = never chosen (pieces land opened). Written by hr_piece_auto_open.';
create index if not exists trait_pieces_unopened on public.trait_pieces (user_id) where unopened;

create or replace function public.hr_piece_unopened()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- RARE-OPEN (1510-rare-open.sql): a hunt's find lands unopened while its account's Auto Open is off (the triggers' WHEN picks the rest).
  if tg_op = 'INSERT' then
    new.unopened := exists (select 1 from public.company_plans c where c.user_id = new.user_id and c.rares_auto_open is false);
  else
    new.unopened := false;   -- worn, held, given, carried over or rerolled: used, so opened
  end if;
  return new;
end $fn$;
drop trigger if exists hr_piece_unopened_found on public.trait_pieces;
create trigger hr_piece_unopened_found before insert on public.trait_pieces
  for each row when (new.session_id is not null) execute function public.hr_piece_unopened();
drop trigger if exists hr_piece_unopened_used on public.trait_pieces;
create trigger hr_piece_unopened_used before update on public.trait_pieces
  for each row when (old.unopened and new.unopened and (new.worn_slot is not null or new.escrow is not null or new.user_id is distinct from old.user_id
                     or new.base is distinct from old.base or new.traits is distinct from old.traits)) execute function public.hr_piece_unopened();

-- ── §2 THE SECTION `pieces`, RESTATED WHOLE (1267's image; this file's lines: RARE-OPEN) ──
create or replace function public.hr_trait_pieces_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_left int; v_give_left int; v_give jsonb; v_given jsonb;
begin
  -- THE SECTION `pieces` (1071-trait-pieces.sql): the account's Trait and Signature pieces as the server holds them, newest first. Each
  -- names its session (the return card's line: what that hunt found), where it was found and who wears it. null while trait_pieces is off.
  -- PIECE-VERBS (1072-piece-verbs.sql): RESTATED WHOLE. Each piece also carries `sell`, what the store pays for it now (hr_piece_store_bid,
  -- null where it buys none: the Sell press sends exactly this back), and the section `sell_left`, the sales the account has left today.
  -- PIECE-GIVE (1267-piece-give.sql): RESTATED WHOLE. Each piece also carries `give` { until_ms, to: [{ user, slot, name }] } while it
  -- can be given now (free, a live seat of another account's hero, the piece still the base and item Level it dropped with, no piece of the
  -- same kill on that hero; one hero an account, its
  -- lowest seated slot), else null, and `given` { by, at_ms } on a piece this account received; the section `give_left`, the gives left
  -- today. Friendship is the verb's to check and the client's friend list's to show (friend_links stays off the envelope: rule 11).
  -- RARE-OPEN (1510-rare-open.sql): RESTATED WHOLE. A piece the account has not opened yet carries `unopened` true (absent otherwise), and
  -- the section `auto_open`: true, false, or null while the account has never chosen.
  if not public.hr_flag_on('trait_pieces') then return null; end if;
  if exists (select 1 from public.trait_pieces p where p.user_id = p_user) then
    v_left := greatest(0, coalesce((select r.sell_day from public.hr_piece_value_rules r where r.id), 0)
      - (select count(*) from public.player_ledger l
          where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%')::int);
    v_give_left := greatest(0, (select r.day_max from public.hr_piece_give_rules() r)
      - (select count(*) from public.trait_piece_gifts g where g.from_user = p_user and g.at >= public.hr_utc_day_start(now()))::int);
    -- WHO EACH PIECE CAN GO TO NOW: the account's live seats (trait_piece_seats_by_finder), no twin on the hero
    select jsonb_object_agg(t.piece_id::text, t.give) into v_give from (
      select x.piece_id, jsonb_build_object(
               'until_ms', floor(extract(epoch from min(x.until_at)) * 1000)::bigint,
               'to', jsonb_agg(jsonb_build_object('user', x.to_user, 'slot', x.to_slot, 'name', public.hr_character_name(x.to_user, x.to_slot))
                               order by x.to_slot, x.to_user)) as give
        from (select distinct on (s.piece_id, s.to_user) s.piece_id, s.to_user, s.to_slot, s.until_at
                from public.trait_piece_seats s
                join public.trait_pieces p on p.id = s.piece_id and p.user_id = p_user and p.base = s.base and p.item_level = s.item_level
               where s.user_id = p_user and s.until_at > now() and p.worn_slot is null and p.escrow is null
                 and not exists (select 1 from public.trait_pieces q
                                  where q.instance_id = p.instance_id and q.user_id = s.to_user and q.found_slot = s.to_slot
                                    and q.at_ms = p.at_ms and q.kill_unit = p.kill_unit)
               order by s.piece_id, s.to_user, s.to_slot) x
       group by x.piece_id) t;
    -- WHO GAVE THIS ACCOUNT A PIECE IT STILL HOLDS (trait_piece_gifts_by_receiver)
    select jsonb_object_agg(g.piece_id::text, jsonb_build_object('by', public.hr_character_name(g.from_user, g.from_slot),
             'at_ms', floor(extract(epoch from g.at) * 1000)::bigint)) into v_given
      from public.trait_piece_gifts g join public.trait_pieces p on p.id = g.piece_id and p.user_id = p_user
     where g.to_user = p_user;
  end if;
  return jsonb_build_object('pieces', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'traits', p.traits, 'signature', p.signature, 'il', p.item_level,
      'ground', p.hunt_id, 'depth', p.depth, 'found_by', p.found_slot, 'session', p.session_id, 'at_ms', p.at_ms,
      'worn', case when p.worn_slot is null then null else jsonb_build_object('slot', p.worn_slot, 'equip_slot', p.worn_equip_slot) end,
      'escrow', p.escrow,
      'sell', public.hr_piece_store_bid(p.rarity, p.item_level,
                (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(p.traits) t)),
      'give', v_give -> (p.id::text),
      'given', v_given -> (p.id::text)) || case when p.unopened then jsonb_build_object('unopened', true) else '{}'::jsonb end order by p.at_ms desc, p.id)
    from public.trait_pieces p where p.user_id = p_user), '[]'::jsonb),
    'sell_left', coalesce(v_left, 0),
    'give_left', coalesce(v_give_left, 0),
    'auto_open', (select c.rares_auto_open from public.company_plans c where c.user_id = p_user));
end $fn$;

-- ── §3 THE TWO VERBS ─────────────────────────────────────────────────────────
create or replace function public.hr_piece_open(p_slot int, p_piece uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'piece_open'; v_uid uuid := auth.uid(); v_n int;
begin
  -- RARE-OPEN (1510-rare-open.sql): one of the caller's own pieces, or every one (p_piece null). Nothing moves but what has been seen.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if p_piece is not null and not exists (select 1 from public.trait_pieces where id = p_piece and user_id = v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  perform 1 from public.trait_pieces where user_id = v_uid and unopened and (p_piece is null or id = p_piece) order by id for update;
  update public.trait_pieces set unopened = false where user_id = v_uid and unopened and (p_piece is null or id = p_piece);
  get diagnostics v_n = row_count;
  if v_n > 0 then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot; end if;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11
end $fn$;

create or replace function public.hr_piece_auto_open(p_slot int, p_on boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'piece_auto_open'; v_uid uuid := auth.uid();
begin
  -- RARE-OPEN (1510-rare-open.sql): the account's Auto Open. Off changes only what drops next; on also opens what waits.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_on is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_value')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  insert into public.company_plans as c (user_id, rares_auto_open, updated_at) values (v_uid, p_on, now())
    on conflict (user_id) do update set rares_auto_open = excluded.rares_auto_open, updated_at = now();
  if p_on then
    perform 1 from public.trait_pieces where user_id = v_uid and unopened order by id for update;
    update public.trait_pieces set unopened = false where user_id = v_uid and unopened;
  end if;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11
end $fn$;

-- ── §4 GRANTS ────────────────────────────────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_piece_unopened()', 'public.hr_trait_pieces_view(uuid,integer)', 'public.hr_piece_open(integer,uuid)',
      'public.hr_piece_auto_open(integer,boolean)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_piece_open(int, uuid) to authenticated;
grant execute on function public.hr_piece_auto_open(int, boolean) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_piece_open', 'hr_piece_auto_open');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_piece_open', 'p_slot integer, p_piece uuid', 'authenticated', 'added 1510-rare-open.sql: marks the caller''s own unopened Rare (or all of them) as opened; no gold, item or owner moves'),
  ('hr_piece_auto_open', 'p_slot integer, p_on boolean', 'authenticated', 'added 1510-rare-open.sql: the account''s Auto Open choice; on opens what waits; no gold, item or owner moves');

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) never chosen, a hunt's find lands opened; (b) off, it lands unopened, a cache's does not, and the section says both; (c) one press
-- opens one, again changes nothing, another account's is unknown_piece, all opens the rest; (d) every use opens: worn, held, given,
-- carried, rerolled; (e) on opens what waits and the next find lands opened; (f) grants, and nothing leaked.
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000001510001';
  v_o constant uuid := '000000c0-0000-4000-a000-000001510002';
  v_ses constant uuid := '000000c0-0000-4000-a000-000001510010';
  v_flag boolean; v jsonb; v_p uuid; v_q uuid; v_t text; v_t2 text; v_hunt text; v_base text; v_base2 text; v_ver bigint; v_n int; i int;
  ins constant text := 'insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms) '
    || 'values ($1, 0, $2, ''body'', 60, ''rare'', jsonb_build_array(jsonb_build_object(''id'', $3, ''rank'', 1)), $4, 0, 1, gen_random_uuid(), $5, 1, 1000) returning id';
begin
  select enabled into v_flag from public.hr_flags where key = 'trait_pieces';
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'rare-open §5 probe'), (v_o, 'rare-open §5 probe') on conflict (user_id) do nothing;
    foreach v_q in array array[v_u, v_o] loop
      perform set_config('request.jwt.claim.sub', v_q::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' and coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: hr_create_character refused: %', v; end if;
    end loop;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    select t.trait_id, t.source into v_t, v_hunt from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1;
    select max(t.trait_id) into v_t2 from public.hr_piece_traits t where t.slot = 'body';
    select min(b.item_id), max(b.item_id) into v_base, v_base2 from public.hr_item_slots b where b.equip_slot = 'body';
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    -- (a)
    execute ins into v_p using v_u, v_base, v_t, v_hunt, v_ses;
    if (select unopened from public.trait_pieces where id = v_p) or public.hr_trait_pieces_view(v_u, 0)->'auto_open' <> 'null'::jsonb then
      raise exception 'VERIFY(a): an account that never chose got an unopened Rare'; end if;
    -- (b)
    v := public.hr_piece_auto_open(0, false);
    if coalesce(v->>'ok', '') <> 'true' or v->'pieces'->'auto_open' <> 'false'::jsonb then raise exception 'VERIFY(b): the choice answered %', v->>'error'; end if;
    execute ins into v_q using v_u, v_base, v_t, v_hunt, null::uuid;
    execute ins into v_p using v_u, v_base, v_t, v_hunt, v_ses;
    execute ins into v_q using v_u, v_base, v_t, v_hunt, v_ses;
    if (select count(*) from jsonb_array_elements(public.hr_trait_pieces_view(v_u, 0)->'pieces') p where p->'unopened' = 'true'::jsonb) <> 2
       or (select count(*) from jsonb_array_elements(public.hr_trait_pieces_view(v_u, 0)->'pieces') p where p ? 'unopened') <> 2 then
      raise exception 'VERIFY(b): the section reads %', public.hr_trait_pieces_view(v_u, 0)->'pieces'; end if;
    -- (c)
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    if public.hr_piece_open(0, v_p)->>'error' is distinct from 'unknown_piece' then raise exception 'VERIFY(c): another account''s Rare was opened'; end if;
    v := public.hr_piece_open(0, null);
    if (select count(*) from public.trait_pieces where user_id = v_u and unopened) <> 2 then raise exception 'VERIFY(c): opening all reached another account'; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_piece_open(0, v_p);
    select version into v_ver from public.player_state where user_id = v_u and slot = 0;
    if coalesce(v->>'ok', '') <> 'true' or (select unopened from public.trait_pieces where id = v_p) or not (select unopened from public.trait_pieces where id = v_q) then
      raise exception 'VERIFY(c): one press opened otherwise: %', v->>'error'; end if;
    v := public.hr_piece_open(0, v_p);
    if coalesce(v->>'ok', '') <> 'true' or (select version from public.player_state where user_id = v_u and slot = 0) <> v_ver then
      raise exception 'VERIFY(c): a second press changed something'; end if;
    v := public.hr_piece_open(0, null);
    if exists (select 1 from public.trait_pieces where user_id = v_u and unopened) then raise exception 'VERIFY(c): opening all left one'; end if;
    -- (d)
    for i in 1 .. 5 loop
      execute ins into v_p using v_u, v_base, v_t, v_hunt, v_ses;
      if not (select unopened from public.trait_pieces where id = v_p) then raise exception 'VERIFY(d): the probe landed opened'; end if;
      if i = 1 then update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = v_p;
      elsif i = 2 then update public.trait_pieces set escrow = 'market' where id = v_p;
      elsif i = 3 then update public.trait_pieces set user_id = v_o where id = v_p;
      elsif i = 4 then update public.trait_pieces set base = v_base2 where id = v_p;
      else update public.trait_pieces set traits = jsonb_build_array(jsonb_build_object('id', v_t2, 'rank', 2)) where id = v_p; end if;
      if (select unopened from public.trait_pieces where id = v_p) then raise exception 'VERIFY(d): use % left it unopened', i; end if;
    end loop;
    -- (e)
    execute ins into v_p using v_u, v_base, v_t, v_hunt, v_ses;
    v := public.hr_piece_auto_open(0, true);
    execute ins into v_q using v_u, v_base, v_t, v_hunt, v_ses;
    select count(*) into v_n from public.trait_pieces where user_id = v_u and unopened;
    if coalesce(v->>'ok', '') <> 'true' or v->'pieces'->'auto_open' <> 'true'::jsonb or v_n <> 0 then raise exception 'VERIFY(e): Auto Open left % unopened', v_n; end if;
    if public.hr_piece_auto_open(0, null)->>'error' is distinct from 'bad_value' then raise exception 'VERIFY(e): no value was taken'; end if;
    update public.hr_flags set enabled = false where key = 'trait_pieces';
    if public.hr_piece_open(0, null)->>'error' is distinct from 'pieces_dark' or public.hr_piece_auto_open(0, false)->>'error' is distinct from 'pieces_dark' then
      raise exception 'VERIFY(e): a dark verb answered'; end if;
    raise exception using errcode = 'HR510', message = 'rare-open §5 complete - rolling back';
  exception when sqlstate 'HR510' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (f)
  if exists (select 1 from auth.users where id in (v_u, v_o)) or exists (select 1 from public.trait_pieces where user_id in (v_u, v_o))
     or (select enabled from public.hr_flags where key = 'trait_pieces') is distinct from v_flag then raise exception 'VERIFY(f): a probe leaked'; end if;
  if has_function_privilege('anon', 'public.hr_piece_open(integer,uuid)', 'execute') or has_function_privilege('anon', 'public.hr_piece_auto_open(integer,boolean)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_piece_unopened()', 'execute') or has_table_privilege('authenticated', 'public.trait_pieces', 'update')
     or not has_function_privilege('authenticated', 'public.hr_piece_open(integer,uuid)', 'execute') then
    raise exception 'VERIFY(f): the grants read wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'rare-open: hunts land unopened Rares only for an account that opens by hand, any use opens one, Auto Open opens all; all green';
end $$;
