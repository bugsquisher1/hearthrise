-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1572-clan-basics.sql — A CLAN HOLDS 30, AN ABSENT LEADER CAN BE REPLACED, AN INVITE-ONLY CLAN CAN BE ASKED
--   (claude/project-thread-pu04um, 2026-12-22; the clan plan's first step; owner: "Yes").
--
-- STATUS: supabase/migration-notes/1572-clan-basics.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-180 (requests and the member limit), S-181 (the leadership claim).
-- ORDER: after 1571-clan-basics-social-catalogue.generated.sql (the five rules it reads). It restates 1041-social-clans.sql's hr_clan_card,
--   hr_clan_browser and hr_clan_roster and 2026-08-11-clan-member-cap.sql's hr_clan_member_cap_guard, each pinned in §0.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §7 self-check.
-- EDGE: none. CLIENT: rides the same release, either order safe: an older client ignores the new keys and the new inbox words; a newer one
--   before this apply reads no request list and no claim, and its new presses answer a refusal.
--
-- ── THE GAPS ─────────────────────────────────────────────────────────────────
-- The member limit was the castle tier's (10 at tier 1) and nothing can raise a tier. Leadership moved only when the leader left or deleted the
-- account. An invite-only clan could not be asked: a player had to find an officer some other way.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 clan_requests (NEW): one row an account and clan, reused, so asking again never grows the table. state pending | accepted | declined |
--    withdrawn. No client role reads or writes it. A walled Game Master account can't ask (hr_gm_wall_guard).
--    THE MEMBER LIMIT is hr_clan_rules.member_cap for every clan. hr_clan_card says it and hr_clan_member_cap_guard holds it, on every path that
--    seats a member. The castle's tier no longer has a say. No rule row: 10, the old floor, never unlimited.
-- §2 REQUESTS
--    hr_clan_request(p_clan)            the account asks an invite-only clan. Refused: already_in_clan, no_clan, banned, clan_open (join it),
--                                       has_invite (accept it), clan_full, request_declined (inside invite_days of the no), too_many_requests
--                                       (request_max waiting). Asking again while one waits answers ok and moves nothing.
--    hr_clan_request_withdraw(p_clan)   the account takes it back. Idempotent.
--    hr_clan_request_answer(p_user, p_accept)   a leader or an officer. Yes seats the account as a member, under the limit and the one-clan rule;
--                                       no holds that account's next request for invite_days. no_request: withdrawn, expired, answered already, or
--                                       the account joined a clan since.
--    A request is consent to be seated, so it ends the moment the account is in ANY clan, by any path (hr_clan_requests_clear, a trigger on
--    clan_members), and after request_days.
-- §3 THE ABSENT LEADER
--    hr_clan_claim()                    an officer after claim_officer_days without the leader, any member after claim_member_days who has been in
--                                       the clan claim_officer_days. The leader's last time online is social_presence.seen_at, stamped only by
--                                       their own open client; opening the game once resets it. The old leader stays, as an officer. Refused:
--                                       not_member, already_leader, leader_active, too_new.
--    hr_clan_claim_state(p_user)        the one rule: the roster shows it and the claim decides by it.
--    A clan whose leader is gone altogether (an account removed outside the purge) can be claimed at once by an officer, or by a member of
--    claim_officer_days.
--    THE CLAN HEARS OF IT: a line in the clan's chat from the server, "<new> claimed leadership of the clan. <old> was away for <n> days."
-- §4 READS. hr_clan_card: member_cap from the rule. hr_clan_browser: `request` pending | declined on a clan the caller asked. hr_clan_roster: in no
--    clan, `requests` (the cards of the clans asked); in one, `leadership` { away_days, can_claim, ... } once the leader has been away
--    claim_officer_days, and `requests` for a leader or an officer (name, Level; none from an account the reader blocked, or that blocked it).
-- §5 PUSHES on the 1127 channel: { t:'clan', kind:'request' } to each leader and officer online, once per ask and at most every 10 minutes from
--    one account to one clan; { kind:'accepted' } to the account let in.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- +4 client verbs, each on hr_client_rpc_baseline, admitted callers only and rate-gated. None takes a value: the caller is auth.uid(), the clan or
--   account an id, the clock and every limit the server's. No gold, item, XP or price moves.
-- A CLAIM CAN'T BE FORCED: nothing a member sends moves the leader's stamp. Nor by joining: a member waits claim_officer_days first.
-- WHAT A LEADER WHO HIDES GIVES AWAY: that they have been away 14 days or more, in whole days, to their own clan. Nothing sooner.
-- WHAT A DECLINE GIVES AWAY: it is said on the clan's row, since the next press would say so anyway.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The three request verbs hold the ASKING account's clan key (hr_clan_account_lock, hr_clan_found's own), so an ask, its withdrawal, two officers'
--   answers and a founding by one account queue. A join by clan_join in the same instant meets clan_members_one_clan_uniq: the loser is refused.
-- hr_clan_claim holds the clan's join key (hr_clan_member_cap_guard's), then the leader's row, then the caller's: the order hr_clan_rank takes the
--   rows. The rule is read after both locks, so of two claims the second finds a leader who is not away, and a leader who hands on or leaves in
--   the same instant is read as they then stand. Lock order everywhere: account key, clan key, rows.
-- A second apply is byte-identical.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- Nothing per tick or settle. A roster read adds two primary-key probes and, for a leader or officer, one indexed read of at most 50 requests.
-- A clan line reaches 29 inboxes at most, from 9.
--
-- REVERSIBLE: re-apply the four restated bodies from the files §0 names; drop the four verbs, their helpers, trigger, baseline and data map rows, and
--   clan_requests. A clan over 10 members keeps them and seats no more.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_clan_rules' and column_name = 'claim_member_days') then
    raise exception 'PRECONDITION: apply 1571-clan-basics-social-catalogue.generated.sql first (the rules this file reads)'; end if;
  if to_regprocedure('public.hr_clan_nudge(uuid,uuid,jsonb)') is null or to_regprocedure('public.hr_clan_account_lock(uuid)') is null
     or to_regprocedure('public.hr_clan_may_admit(uuid,uuid)') is null or to_regprocedure('public.hr_gm_wall_guard()') is null
     or to_regclass('public.hr_account_data_map') is null then
    raise exception 'PRECONDITION: the clan helpers, the Game Master wall or the data map are missing'; end if;
  for r in select * from (values
    ('public.hr_clan_card(uuid)', 'fb41d56ddf7c6128c13c3b9e547e3bc9'),
    ('public.hr_clan_browser(text,integer)', 'fc0a84f05c2243b24c0659def7b0dac9'),
    ('public.hr_clan_roster()', '4d8597b20f85466a5c80d4f1bf2876a0'),
    ('public.hr_clan_member_cap_guard()', 'daf7dffa21507e5636e3bc9ffb61e4f1')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    -- Live has held the cap guard as c28aa416… since before v0.3.36: 2026-08-11's body, line for line, with its comments and blank lines gone (read 2026-12-22).
    if r.sig = 'public.hr_clan_member_cap_guard()' and md5(v_src) = 'c28aa4163552ab147369abd4a90f0420' then continue; end if;
    if md5(v_src) is distinct from r.pre and position('CLAN-BASICS (1572-clan-basics.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE REQUESTS' TABLE, AND THE MEMBER LIMIT ─────────────────────────────
create table if not exists public.clan_requests (
  clan_id    uuid        not null references public.clans (id) on delete cascade,
  user_id    uuid        not null references auth.users (id) on delete cascade,
  state      text        not null default 'pending' check (state in ('pending', 'accepted', 'declined', 'withdrawn')),
  asked_at   timestamptz not null default now(),
  expires_at timestamptz not null,
  decided_at timestamptz,
  decided_by uuid,
  primary key (clan_id, user_id)
);
create index if not exists clan_requests_user_idx on public.clan_requests (user_id) where state = 'pending';
create index if not exists clan_requests_clan_idx on public.clan_requests (clan_id, asked_at) where state = 'pending';
comment on table public.clan_requests is '1572-clan-basics.sql: an account''s request to join a clan, one row a clan and account, reused. Written only by hr_clan_request, its _withdraw and _answer, and hr_clan_requests_clear.';
alter table public.clan_requests enable row level security;
revoke all on public.clan_requests from public, anon, authenticated, service_role;
create or replace trigger hr_gm_wall before insert on public.clan_requests for each row execute function public.hr_gm_wall_guard('user_id');

insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('clan_requests', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_requests', 'user_id', 'fk', 'own', '{}', '{decided_by}', 'Theirs. Goes with the account by its foreign key.'),
  ('clan_requests', 'decided_by', 'clear', 'no', '{}', '{}', 'A request they answered in a clan. The request stays, naming nobody.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- in a clan, an account asks no other: every path that seats a member passes here
create or replace function public.hr_clan_requests_clear()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  update public.clan_requests set state = 'withdrawn', decided_at = now() where user_id = new.user_id and state = 'pending';
  return null;
end $fn$;
drop trigger if exists hr_clan_requests_clear on public.clan_members;
create trigger hr_clan_requests_clear after insert on public.clan_members for each row execute function public.hr_clan_requests_clear();

create or replace function public.hr_clan_cap()
returns int language sql stable security definer set search_path = public, pg_catalog as $fn$
  select coalesce((select r.member_cap from public.hr_clan_rules r where r.id), 10)
$fn$;

create or replace function public.hr_clan_member_cap_guard()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_cap int; v_now int;
begin
  -- CLAN-BASICS (1572-clan-basics.sql): the limit is hr_clan_rules.member_cap for every clan, never the castle's tier.
  -- Serialise concurrent joins to the same clan: without this two simultaneous joins both see cap-1.
  perform pg_advisory_xact_lock(hashtext('hr_clan_join:' || new.clan_id::text));
  v_cap := public.hr_clan_cap();
  select count(*) into v_now from public.clan_members where clan_id = new.clan_id;
  if v_now >= v_cap then
    raise exception 'clan_full' using errcode = 'HR409', detail = format('clan %s holds %s of %s seats', new.clan_id, v_now, v_cap);
  end if;
  return new;
end $fn$;

create or replace function public.hr_clan_card(p_clan uuid)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- CLAN-BASICS (1572-clan-basics.sql): member_cap is the rule's.
  select jsonb_build_object('id', c.id, 'name', c.name, 'tag', c.tag, 'join_policy', c.join_policy,
           'members', (select count(*)::int from public.clan_members m where m.clan_id = c.id),
           'member_cap', public.hr_clan_cap(),
           'leader', (select public.hr_social_name(m.user_id) from public.clan_members m where m.clan_id = c.id and m.role = 'leader' limit 1),
           'founded_ms', floor(extract(epoch from c.created_at) * 1000)::bigint)
    from public.clans c where c.id = p_clan
$fn$;

-- ── §2 REQUESTS TO JOIN ──────────────────────────────────────────────────────
-- Where this account's request to this clan stands: pending, declined (while the no holds), or null.
create or replace function public.hr_clan_request_state(p_clan uuid, p_user uuid)
returns text language sql stable security definer set search_path = public, pg_catalog as $fn$
  select case when q.state = 'pending' and q.expires_at > now() then 'pending'
              when q.state = 'declined' and q.decided_at > now() - make_interval(days => coalesce((select r.invite_days from public.hr_clan_rules r where r.id), 7)) then 'declined' end
    from public.clan_requests q where q.clan_id = p_clan and q.user_id = p_user
$fn$;

create or replace function public.hr_clan_request(p_clan uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_c public.clans%rowtype; v_rule public.hr_clan_rules%rowtype; v_was timestamptz; v_state text; v_exp timestamptz; v_u uuid;
begin
  -- CLAN-BASICS (1572-clan-basics.sql): the account asks an invite-only clan. Nothing but the clan's id crosses from the client.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'clan:request', 12, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into v_rule from public.hr_clan_rules where id;
  if v_rule.id is null then return jsonb_build_object('ok', false, 'error', 'catalogue_missing'); end if;
  perform public.hr_clan_account_lock(v_uid);
  if exists (select 1 from public.clan_members m where m.user_id = v_uid) then return jsonb_build_object('ok', false, 'error', 'already_in_clan'); end if;
  select * into v_c from public.clans where id = p_clan;
  if v_c.id is null then return jsonb_build_object('ok', false, 'error', 'no_clan'); end if;
  if exists (select 1 from public.clan_bans b where b.clan_id = p_clan and b.user_id = v_uid and b.until > now()) then
    return jsonb_build_object('ok', false, 'error', 'banned'); end if;
  if v_c.join_policy = 'open' then return jsonb_build_object('ok', false, 'error', 'clan_open'); end if;
  if exists (select 1 from public.clan_invites i where i.clan_id = p_clan and i.user_id = v_uid and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()) then
    return jsonb_build_object('ok', false, 'error', 'has_invite'); end if;
  v_state := public.hr_clan_request_state(p_clan, v_uid);
  if v_state = 'pending' then
    return jsonb_build_object('ok', true, 'clan_id', p_clan, 'request', 'pending', 'already', true); end if;
  if v_state = 'declined' then return jsonb_build_object('ok', false, 'error', 'request_declined'); end if;
  if (select count(*) from public.clan_members m where m.clan_id = p_clan) >= v_rule.member_cap then
    return jsonb_build_object('ok', false, 'error', 'clan_full'); end if;
  if (select count(*) from public.clan_requests q where q.user_id = v_uid and q.state = 'pending' and q.expires_at > now()) >= v_rule.request_max then
    return jsonb_build_object('ok', false, 'error', 'too_many_requests', 'max', v_rule.request_max); end if;
  select q.asked_at into v_was from public.clan_requests q where q.clan_id = p_clan and q.user_id = v_uid;
  insert into public.clan_requests (clan_id, user_id, expires_at) values (p_clan, v_uid, now() + make_interval(days => v_rule.request_days))
    on conflict (clan_id, user_id) do update set state = 'pending', asked_at = now(), expires_at = excluded.expires_at, decided_at = null, decided_by = null
    returning expires_at into v_exp;
  -- the leader and the officers online hear it once; asked, withdrawn and asked again inside 10 minutes says nothing more
  if v_was is null or v_was <= now() - interval '10 minutes' then
    for v_u in select m.user_id from public.clan_members m where m.clan_id = p_clan and m.role in ('leader', 'officer') order by 1 loop
      perform public.hr_clan_nudge(v_u, v_uid, jsonb_build_object('kind', 'request', 'clan', v_c.name, 'tag', v_c.tag, 'clan_id', p_clan, 'by', public.hr_social_name(v_uid)));
    end loop;
  end if;
  return jsonb_build_object('ok', true, 'clan_id', p_clan, 'request', 'pending', 'expires_ms', floor(extract(epoch from v_exp) * 1000)::bigint);
end $fn$;

create or replace function public.hr_clan_request_withdraw(p_clan uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_n int;
begin
  -- CLAN-BASICS (1572-clan-basics.sql): the account takes its own request back.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'clan:request', 12, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_clan_account_lock(v_uid);
  update public.clan_requests set state = 'withdrawn', decided_at = now() where clan_id = p_clan and user_id = v_uid and state = 'pending';
  get diagnostics v_n = row_count;
  return jsonb_build_object('ok', true, 'clan_id', p_clan, 'withdrawn', v_n);
end $fn$;

create or replace function public.hr_clan_request_answer(p_user uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_clan uuid; v_c public.clans%rowtype;
begin
  -- CLAN-BASICS (1572-clan-basics.sql): a leader or an officer answers. The request is the account's consent: with none standing, nobody is seated.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'clan:answer', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_user is null or p_accept is null then return jsonb_build_object('ok', false, 'error', 'no_request'); end if;
  perform public.hr_clan_account_lock(p_user);
  select m.clan_id into v_clan from public.clan_members m where m.user_id = v_uid;
  if v_clan is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  if public.hr_clan_may_admit(v_clan, v_uid) is null then return jsonb_build_object('ok', false, 'error', 'not_permitted'); end if;
  if public.hr_clan_request_state(v_clan, p_user) is distinct from 'pending' then return jsonb_build_object('ok', false, 'error', 'no_request'); end if;
  if not p_accept then
    update public.clan_requests set state = 'declined', decided_at = now(), decided_by = v_uid where clan_id = v_clan and user_id = p_user;
    insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (v_clan, p_user, 'member', 'request_decline');
    return jsonb_build_object('ok', true, 'user_id', p_user, 'request', 'declined');
  end if;
  if exists (select 1 from public.clan_bans b where b.clan_id = v_clan and b.user_id = p_user and b.until > now()) then
    return jsonb_build_object('ok', false, 'error', 'target_banned'); end if;
  begin
    update public.clan_requests set state = 'accepted', decided_at = now(), decided_by = v_uid where clan_id = v_clan and user_id = p_user;
    insert into public.clan_members (clan_id, user_id, role) values (v_clan, p_user, 'member');
  exception
    when sqlstate 'HR409' then return jsonb_build_object('ok', false, 'error', 'clan_full');
    when unique_violation then return jsonb_build_object('ok', false, 'error', 'target_in_clan');
  end;
  update public.clan_invites set accepted_at = now() where clan_id = v_clan and user_id = p_user and accepted_at is null and revoked_at is null;
  insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (v_clan, p_user, 'member', 'join_request');
  select * into v_c from public.clans where id = v_clan;
  perform public.hr_clan_nudge(p_user, v_uid, jsonb_build_object('kind', 'accepted', 'clan', v_c.name, 'tag', v_c.tag, 'clan_id', v_clan, 'by', public.hr_social_name(v_uid)));
  return jsonb_build_object('ok', true, 'user_id', p_user, 'request', 'accepted', 'clan', public.hr_clan_card(v_clan));
end $fn$;

-- ── §3 THE ABSENT LEADER ─────────────────────────────────────────────────────
-- Whether p_user may take the leadership, and why not. Null: in no clan, or already its leader.
create or replace function public.hr_clan_claim_state(p_user uuid)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select jsonb_build_object('leader', l.user_id, 'away_days', x.away, 'officer_days', r.claim_officer_days, 'member_days', r.claim_member_days,
           'error', case when l.user_id is not null and x.away < case me.role when 'officer' then r.claim_officer_days else r.claim_member_days end then 'leader_active'
                         when me.role <> 'officer' and me.joined_at > now() - make_interval(days => r.claim_officer_days) then 'too_new' end)
    from public.clan_members me
    join public.hr_clan_rules r on r.id
    left join public.clan_members l on l.clan_id = me.clan_id and l.role = 'leader'
    left join public.social_presence sp on sp.user_id = l.user_id
   -- the leader's own open client is the only thing that stamps seen_at; one never seen counts from the day they joined
   cross join lateral (select floor(extract(epoch from now() - coalesce(sp.seen_at, l.joined_at)) / 86400)::int as away) x
   where me.user_id = p_user and me.role <> 'leader'
$fn$;

-- THE CLAN HEARS IT (hr_town_notice's way: no session while the row is written, so the name trigger stamps nobody as the sender).
-- A clan's chat may hold a line with no sender, as System does (2027-03-04-town-works.sql). No client role inserts a chat row, so only the
-- server's own notice can be one.
alter table public.chat_messages drop constraint if exists chat_messages_sender_or_system;
alter table public.chat_messages add constraint chat_messages_sender_or_system check (from_id is not null or channel = 'system' or channel like 'clan:%');

create or replace function public.hr_clan_notice(p_clan uuid, p_from text, p_body text)
returns void language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_sub text := current_setting('request.jwt.claim.sub', true); v_claims text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
  insert into public.chat_messages (id, channel, from_id, from_name, body) values (gen_random_uuid(), 'clan:' || p_clan::text, null, p_from, p_body);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
end $fn$;

create or replace function public.hr_clan_claim()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_clan uuid; v_me public.clan_members%rowtype; v_s jsonb; v_old uuid;
begin
  -- CLAN-BASICS (1572-clan-basics.sql): leadership passes from a leader who stopped playing. Every fact is the server's; the call carries nothing.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'clan:rank', 12, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select m.clan_id into v_clan from public.clan_members m where m.user_id = v_uid;
  if v_clan is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  -- one claim at a time in a clan, then the leader's row, then the caller's (hr_clan_rank's order); the rule is read after them
  perform pg_advisory_xact_lock(hashtext('hr_clan_join:' || v_clan::text));
  perform 1 from public.clan_members m where m.clan_id = v_clan and m.role = 'leader' for update;
  select * into v_me from public.clan_members m where m.clan_id = v_clan and m.user_id = v_uid for update;
  if v_me.user_id is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  if v_me.role = 'leader' then return jsonb_build_object('ok', false, 'error', 'already_leader'); end if;
  v_s := public.hr_clan_claim_state(v_uid);
  if v_s is null then return jsonb_build_object('ok', false, 'error', 'catalogue_missing'); end if;
  if v_s->>'error' is not null then return jsonb_build_object('ok', false, 'error', v_s->>'error'); end if;
  v_old := (v_s->>'leader')::uuid;
  if v_old is not null then
    update public.clan_members set role = 'officer' where clan_id = v_clan and user_id = v_old;
    insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (v_clan, v_old, 'role', 'officer');
  end if;
  update public.clan_members set role = 'leader' where clan_id = v_clan and user_id = v_uid;
  insert into public.clan_ledger (clan_id, user_id, kind, item_id, qty) values (v_clan, v_uid, 'role', 'leader_claim', (v_s->>'away_days')::int);
  perform public.hr_clan_notice(v_clan, public.hr_social_name(v_uid), 'claimed leadership of the clan.'
    || case when v_old is null then '' else ' ' || public.hr_social_name(v_old) || ' was away for ' || (v_s->>'away_days') || ' days.' end);
  return jsonb_build_object('ok', true, 'clan_id', v_clan, 'role', 'leader');
end $fn$;

-- ── §4 THE READS, restated from 1041-social-clans.sql ────────────────────────
create or replace function public.hr_clan_browser(p_query text default null, p_limit int default 25)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_max int; v_lim int; v_q text; v_mine uuid; v_rows jsonb;
begin
  -- CLAN-BASICS (1572-clan-basics.sql): `request`, where the caller's own request to that clan stands.
  -- SOCIAL-CLANS (1041-social-clans.sql): the clan browser with search (25-3). Counts and names only.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'rpc:hr_clan_browser', 60, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_max := coalesce((select r.browser_max from public.hr_clan_rules r where r.id), 50);
  v_lim := least(greatest(coalesce(p_limit, 25), 1), v_max);
  v_q := nullif(left(btrim(regexp_replace(coalesce(p_query, ''), '\s+', ' ', 'g')), 24), '');
  v_q := case when v_q is null then null else replace(replace(replace(v_q, '\', '\\'), '%', '\%'), '_', '\_') end;
  select m.clan_id into v_mine from public.clan_members m where m.user_id = v_uid;
  select coalesce(jsonb_agg(public.hr_clan_card(x.id) || jsonb_build_object('mine', x.id = v_mine, 'invited', x.invited, 'request', public.hr_clan_request_state(x.id, v_uid)) order by x.rn), '[]'::jsonb)
    into v_rows
    from (select c.id,
                 exists (select 1 from public.clan_invites i where i.clan_id = c.id and i.user_id = v_uid and i.accepted_at is null
                           and i.revoked_at is null and i.expires_at > now()) as invited,
                 row_number() over (order by (select count(*) from public.clan_members m where m.clan_id = c.id) desc, c.created_at, c.id) as rn
            from public.clans c
           where v_q is null or c.name ilike '%' || v_q || '%' or c.tag ilike v_q || '%') x
   where x.rn <= v_lim;
  return jsonb_build_object('ok', true, 'clans', v_rows, 'mine', v_mine);
end $fn$;

create or replace function public.hr_clan_roster()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_online constant interval := interval '75 seconds';
  v_uid uuid := auth.uid(); v_me public.clan_members%rowtype; v_s jsonb;
begin
  -- CLAN-BASICS (1572-clan-basics.sql): `requests` (the clans asked, or who asks this one, for a leader or an officer) and `leadership`.
  -- SOCIAL-CLANS (1041-social-clans.sql): names, ranks and Levels the server holds; online and what each does only when not quiet.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'clan:read', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into v_me from public.clan_members where user_id = v_uid;
  if v_me.user_id is null then
    return jsonb_build_object('ok', true, 'clan', null, 'price', (select r.found_gold from public.hr_clan_rules r where r.id),
      'invites', coalesce((select jsonb_agg(public.hr_clan_card(i.clan_id) || jsonb_build_object('invited_by', public.hr_social_name(i.invited_by),
                                                                                                  'expires_ms', floor(extract(epoch from i.expires_at) * 1000)::bigint)
                                            order by i.created_at desc)
                             from public.clan_invites i
                            where i.user_id = v_uid and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
                              and not public.hr_social_blocked(v_uid, i.invited_by)), '[]'::jsonb),
      'requests', coalesce((select jsonb_agg(public.hr_clan_card(q.clan_id) || jsonb_build_object('expires_ms', floor(extract(epoch from q.expires_at) * 1000)::bigint)
                                             order by q.asked_at desc)
                              from public.clan_requests q where q.user_id = v_uid and q.state = 'pending' and q.expires_at > now()), '[]'::jsonb));
  end if;
  -- the leader's absence is said only once it is long enough for an officer to claim (a leader who hides gives away nothing sooner)
  v_s := public.hr_clan_claim_state(v_uid);
  if v_s->'leader' <> 'null'::jsonb and (v_s->>'away_days')::int < (v_s->>'officer_days')::int then v_s := null; end if;
  return jsonb_build_object('ok', true, 'clan', public.hr_clan_card(v_me.clan_id), 'me', v_uid, 'role', v_me.role,
    'members', coalesce((
      select jsonb_agg(public.hr_social_person(m.user_id)
               || jsonb_build_object('role', m.role, 'joined_ms', floor(extract(epoch from m.joined_at) * 1000)::bigint,
                                     'level', (select max(public.hr_level_of(ps.user_id, ps.slot)) from public.player_state ps where ps.user_id = m.user_id))
               || case when q.quiet then jsonb_build_object('online', false, 'doing', null)
                       else jsonb_build_object('online', coalesce(sp.seen_at > now() - c_online, false), 'doing', public.hr_social_doing(m.user_id)) end
             order by case m.role when 'leader' then 0 when 'officer' then 1 else 2 end, m.joined_at, m.user_id)
        from public.clan_members m
        left join public.social_presence sp on sp.user_id = m.user_id
        cross join lateral (select coalesce((select ps.presence_quiet from public.player_state ps
                                              where ps.user_id = m.user_id and ps.slot = public.hr_social_slot(m.user_id)), false) as quiet) q
       where m.clan_id = v_me.clan_id), '[]'::jsonb),
    'invited', case when v_me.role in ('leader', 'officer') then coalesce((
      select jsonb_agg(public.hr_social_person(i.user_id) || jsonb_build_object('expires_ms', floor(extract(epoch from i.expires_at) * 1000)::bigint)
                       order by i.created_at desc)
        from public.clan_invites i
       where i.clan_id = v_me.clan_id and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()), '[]'::jsonb) end)
    || case when v_me.role in ('leader', 'officer') then jsonb_build_object('requests', coalesce((
         select jsonb_agg(public.hr_social_person(x.user_id) || jsonb_build_object('asked_ms', floor(extract(epoch from x.asked_at) * 1000)::bigint,
                            'level', (select max(public.hr_level_of(ps.user_id, ps.slot)) from public.player_state ps where ps.user_id = x.user_id))
                          order by x.asked_at, x.user_id)
           from (select q.user_id, q.asked_at from public.clan_requests q
                  where q.clan_id = v_me.clan_id and q.state = 'pending' and q.expires_at > now() and not public.hr_social_blocked(v_uid, q.user_id)
                  order by q.asked_at, q.user_id limit 50) x), '[]'::jsonb)) else '{}'::jsonb end
    || case when v_s is null then '{}'::jsonb else jsonb_build_object('leadership', jsonb_build_object('away_days', v_s->'away_days', 'can_claim', v_s->>'error' is null,
         'wait', v_s->'error', 'officer_days', v_s->'officer_days', 'member_days', v_s->'member_days')) end;
end $fn$;

-- ── §6 THE GRANTS ────────────────────────────────────────────────────────────
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_clan_cap()', 'public.hr_clan_card(uuid)', 'public.hr_clan_member_cap_guard()', 'public.hr_clan_requests_clear()',
                               'public.hr_clan_request_state(uuid,uuid)', 'public.hr_clan_claim_state(uuid)', 'public.hr_clan_notice(uuid,text,text)',
                               'public.hr_clan_request(uuid)', 'public.hr_clan_request_withdraw(uuid)', 'public.hr_clan_request_answer(uuid,boolean)', 'public.hr_clan_claim()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  foreach v_sig in array array['public.hr_clan_request(uuid)', 'public.hr_clan_request_withdraw(uuid)', 'public.hr_clan_request_answer(uuid,boolean)', 'public.hr_clan_claim()'] loop
    execute format('grant execute on function %s to authenticated', v_sig);
  end loop;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_clan_request', 'hr_clan_request_withdraw', 'hr_clan_request_answer', 'hr_clan_claim');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_clan_request', 'p_clan uuid', 'authenticated', 'added 1572-clan-basics: ask an invite-only clan to join; bans, the member limit, a declined request''s hold and three waiting at most; 12/min'),
  ('hr_clan_request_withdraw', 'p_clan uuid', 'authenticated', 'added 1572-clan-basics: take the account''s own request back; 12/min'),
  ('hr_clan_request_answer', 'p_user uuid, p_accept boolean', 'authenticated', 'added 1572-clan-basics: a leader or officer seats or declines an account whose request stands; the member limit and one clan an account; 30/min'),
  ('hr_clan_claim', '', 'authenticated', 'added 1572-clan-basics: take leadership from a leader away 14 days (an officer) or 28 (a member of 14 days); the server''s stamps alone; journalled; 12/min');

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ─────────────────────────────
--   k0 the grants, exact; no role reaches clan_requests   k1 the limit is the rule's, at a castle tier 1 clan
--   k2 a request: asked once, seen by the leader, answered yes, seated   k3 a no holds; a member's answer is refused; three waiting at most
--   k4 a seat anywhere ends the account's other requests, and an old one seats nobody
--   k5 the claim: refused while the leader is seen, an officer at 14 days, a member at 28, a newcomer never; the leader stays as an officer
do $$
declare
  c_l constant uuid := '000000c0-0000-4000-a000-000015720001'; c_o constant uuid := '000000c0-0000-4000-a000-000015720002';
  c_m constant uuid := '000000c0-0000-4000-a000-000015720003'; c_x constant uuid := '000000c0-0000-4000-a000-000015720004';
  v_u uuid[]; v_txt text; v jsonb; v_clan uuid; v_other uuid[]; v_id uuid; v_i int; v_cap int; v_err text;
begin
  foreach v_txt in array array['public.hr_clan_request(uuid)', 'public.hr_clan_request_withdraw(uuid)', 'public.hr_clan_request_answer(uuid,boolean)', 'public.hr_clan_claim()'] loop
    if not has_function_privilege('authenticated', v_txt, 'execute') or has_function_privilege('anon', v_txt, 'execute') then
      raise exception 'clan-basics k0: % is not exactly authenticated''s', v_txt; end if;
  end loop;
  foreach v_txt in array array['public.hr_clan_claim_state(uuid)', 'public.hr_clan_notice(uuid,text,text)', 'public.hr_clan_request_state(uuid,uuid)', 'public.hr_clan_cap()'] loop
    if has_function_privilege('authenticated', v_txt, 'execute') or has_function_privilege('anon', v_txt, 'execute') then
      raise exception 'clan-basics k0: a client runs %', v_txt; end if;
  end loop;
  foreach v_txt in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_txt, 'public.clan_requests', 'select,insert,update,delete') then raise exception 'clan-basics k0: % reaches clan_requests', v_txt; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    v_u := array[c_l, c_o, c_m, c_x];
    for v_i in 1 .. 4 loop
      insert into auth.users (id) values (v_u[v_i]) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u[v_i], 'Probe Basic ' || chr(64 + v_i)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[v_i], '1572 §7 probe') on conflict (user_id) do nothing;
    end loop;
    insert into public.clans (name, tag, created_by, join_policy) values ('Zq Basics Hall', 'ZQB', c_l, 'invite') returning id into v_clan;
    insert into public.clan_members (clan_id, user_id, role, joined_at) values (v_clan, c_l, 'leader', now() - interval '90 days'), (v_clan, c_o, 'officer', now() - interval '60 days');

    -- k1
    v_cap := (select r.member_cap from public.hr_clan_rules r where r.id);
    if (public.hr_clan_card(v_clan)->>'member_cap')::int <> v_cap then raise exception 'clan-basics k1: the card says %', public.hr_clan_card(v_clan)->>'member_cap'; end if;
    insert into public.clans (name, tag, created_by) values ('Zq Full Hall', 'ZQF', c_l) returning id into v_id;
    for v_i in 1 .. v_cap loop
      insert into auth.users (id) values (('000000c0-0000-4000-a000-00001572f' || lpad(v_i::text, 3, '0'))::uuid);
      insert into public.clan_members (clan_id, user_id) values (v_id, ('000000c0-0000-4000-a000-00001572f' || lpad(v_i::text, 3, '0'))::uuid);
    end loop;
    v_err := null;
    begin insert into public.clan_members (clan_id, user_id) values (v_id, c_x); exception when sqlstate 'HR409' then v_err := sqlerrm; end;
    if v_err is distinct from 'clan_full' then raise exception 'clan-basics k1: member % was seated', v_cap + 1; end if;

    -- k2
    perform set_config('request.jwt.claim.sub', c_m::text, true);
    v := public.hr_clan_request(v_clan);
    if v->>'request' is distinct from 'pending' then raise exception 'clan-basics k2: the ask answered %', v; end if;
    if public.hr_clan_request(v_clan)->>'already' is distinct from 'true' then raise exception 'clan-basics k2: a second ask was not the first'; end if;
    if public.hr_clan_request_answer(c_m, true)->>'error' is distinct from 'not_member' then raise exception 'clan-basics k2: the asker answered itself'; end if;
    perform set_config('request.jwt.claim.sub', c_l::text, true);
    if (public.hr_clan_roster()->'requests'->0->>'id')::uuid is distinct from c_m then raise exception 'clan-basics k2: the leader reads %', public.hr_clan_roster()->'requests'; end if;
    v := public.hr_clan_request_answer(c_m, true);
    if v->>'ok' is distinct from 'true' or (select m.role from public.clan_members m where m.clan_id = v_clan and m.user_id = c_m) is distinct from 'member' then
      raise exception 'clan-basics k2: the yes answered %', v; end if;
    if public.hr_clan_roster()->'requests' is distinct from '[]'::jsonb then raise exception 'clan-basics k2: an answered request still stands'; end if;

    -- k3
    perform set_config('request.jwt.claim.sub', c_x::text, true);
    perform public.hr_clan_request(v_clan);
    perform set_config('request.jwt.claim.sub', c_m::text, true);
    if public.hr_clan_request_answer(c_x, true)->>'error' is distinct from 'not_permitted' then raise exception 'clan-basics k3: a member let someone in'; end if;
    perform set_config('request.jwt.claim.sub', c_o::text, true);
    if public.hr_clan_request_answer(c_x, false)->>'request' is distinct from 'declined' then raise exception 'clan-basics k3: an officer''s no was refused'; end if;
    perform set_config('request.jwt.claim.sub', c_x::text, true);
    if public.hr_clan_request(v_clan)->>'error' is distinct from 'request_declined' then raise exception 'clan-basics k3: a no did not hold'; end if;
    for v_i in 1 .. (select r.request_max from public.hr_clan_rules r where r.id) + 1 loop
      insert into public.clans (name, tag, created_by, join_policy) values ('Zq Ask ' || v_i, 'ZQ' || v_i, c_l, 'invite') returning id into v_id;
      v_other := v_other || v_id;
      v := public.hr_clan_request(v_id);
    end loop;
    if v->>'error' is distinct from 'too_many_requests' then raise exception 'clan-basics k3: one ask too many answered %', v; end if;

    -- k4
    update public.clans set join_policy = 'open' where id = v_other[2];
    if public.clan_join(v_other[2])->>'ok' is distinct from 'true' then raise exception 'clan-basics k4: could not join an open clan'; end if;
    if exists (select 1 from public.clan_requests q where q.user_id = c_x and q.state = 'pending') then raise exception 'clan-basics k4: a member still asks elsewhere'; end if;
    delete from public.clan_members where user_id = c_x;
    insert into public.clan_members (clan_id, user_id, role) values (v_other[1], c_x, 'member');

    -- k5
    insert into public.social_presence (user_id, slot, seen_at) values (c_l, 0, now() - interval '13 days 23 hours') on conflict (user_id) do update set seen_at = excluded.seen_at;
    perform set_config('request.jwt.claim.sub', c_o::text, true);
    if public.hr_clan_claim()->>'error' is distinct from 'leader_active' then raise exception 'clan-basics k5: an officer claimed before 14 days'; end if;
    if public.hr_clan_roster() ? 'leadership' then raise exception 'clan-basics k5: the clan is told of a leader away 13 days'; end if;
    update public.social_presence set seen_at = now() - interval '27 days' where user_id = c_l;
    perform set_config('request.jwt.claim.sub', c_m::text, true);
    if public.hr_clan_claim()->>'error' is distinct from 'leader_active' then raise exception 'clan-basics k5: a member claimed before 28 days'; end if;
    if (public.hr_clan_roster()->'leadership'->>'away_days')::int is distinct from 27 or (public.hr_clan_roster()->'leadership'->>'can_claim')::boolean then
      raise exception 'clan-basics k5: a member reads %', public.hr_clan_roster()->'leadership'; end if;
    update public.social_presence set seen_at = now() - interval '29 days' where user_id = c_l;
    if public.hr_clan_claim()->>'error' is distinct from 'too_new' then raise exception 'clan-basics k5: an account that just joined took the clan'; end if;
    perform set_config('request.jwt.claim.sub', c_o::text, true);
    v := public.hr_clan_claim();
    if v->>'role' is distinct from 'leader' then raise exception 'clan-basics k5: the officer''s claim answered %', v; end if;
    if (select string_agg(m.role, ',' order by m.user_id) from public.clan_members m where m.clan_id = v_clan) is distinct from 'officer,leader,member' then
      raise exception 'clan-basics k5: the ranks after the claim read %', (select string_agg(m.role, ',' order by m.user_id) from public.clan_members m where m.clan_id = v_clan); end if;
    if (select count(*) from public.chat_messages c where c.channel = 'clan:' || v_clan and c.from_id is null and c.body like 'claimed leadership of the clan. % was away for 29 days.') <> 1 then
      raise exception 'clan-basics k5: the clan was not told once'; end if;
    if auth.uid() is distinct from c_o then raise exception 'clan-basics k5: the notice left the session changed'; end if;
    perform set_config('request.jwt.claim.sub', c_m::text, true);
    update public.clan_members set joined_at = now() - interval '30 days' where user_id = c_m;
    insert into public.social_presence (user_id, slot, seen_at) values (c_o, 0, now()) on conflict (user_id) do update set seen_at = excluded.seen_at;
    if public.hr_clan_claim()->>'error' is distinct from 'leader_active' then raise exception 'clan-basics k5: a second claim took it from a leader who is here'; end if;
    update public.social_presence set seen_at = now() - interval '28 days' where user_id = c_o;
    if public.hr_clan_claim()->>'ok' is distinct from 'true' then raise exception 'clan-basics k5: a member at 28 days was refused'; end if;

    raise exception 'hr1572-selfcheck-ok';
  exception when others then
    if sqlerrm <> 'hr1572-selfcheck-ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = any (array[c_l, c_o, c_m, c_x])) then raise exception 'clan-basics: a probe row leaked'; end if;
end $$;
