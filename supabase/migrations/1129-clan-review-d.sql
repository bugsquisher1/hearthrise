-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1129-clan-review-d.sql — NO NAME OR TAG READS AS STAFF, AN INVITE CAN BE SAID NO TO, A BAN HOLDS AGAINST AN
--   OFFICER, A CLAN'S JOURNAL IS ITS MEMBERS' (lane/sec-fix-d, backend-architect, 2026-12-04; pre-EA Security review part D,
--   .claude/coordination/security-review-2026-12-04/part-d.md, findings D-2 to D-5. D-1 is 1032-approved-cuts.sql §5b).
--
-- STATUS: supabase/migration-notes/1129-clan-review-d.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It restates 1041-social-clans.sql's
--   hr_clan_invite whole, restates hr_clan_found whole from the image 1121-press-key-first.sql left (§0 pins both images), and restates
--   2027-03-13-gm-tools.sql's hr_validate_display_name and 2026-10-11-name-moderation.sql's hr_name_guard whole.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §7 self-check.
-- EDGE: none. ON THE EA SECURITY LIST (13-security-list.md S-57): names other players see, a clan's invites, bans and journal.
--
-- ── THE FINDINGS ─────────────────────────────────────────────────────────────
-- D-2 (Medium) a clan could be founded as "Game Master" [GM], "Moderators" [MOD], "System" [SYS], "Hearthrise" [HR], "Admin" [ADM],
--   "Hearthrise Staff" [STAF] or "Support Team" [DEV]: hr_clan_found and the clans trigger checked the charset and the blocked words
--   only; the staff words lived in hr_validate_display_name alone, and there only as a WHOLE name, so "Hearthrise Staff" and "Support
--   Team" passed for a hero too. The tag reached other players' invite alerts ("[GM] Game Master invited you").
-- D-3 (Low) every hr_clan_invite renewed the standing invite and 1127's trigger pushed every renewal (12 a minute from one officer),
--   and there was no verb to say no. (The push's cooldown is 1127-clan-nudge.sql's own trigger, amended in place; the no is here.)
-- D-4 (Low) hr_clan_invite deleted the target's ban for any leader or officer, so an officer undid the leader's 720 h ban.
-- D-5 (Low) clan_ledger was readable by every role (USING true, anon too while the game is open): the founder and its price, each
--   invited account, its join and its kick, by account id.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 hr_name_reserved(p_text, p_tag default false) -> boolean   NEW, IMMUTABLE, owner-only. ONE rule for every name another player
--    sees (heroes, accounts, recruits through hr_validate_display_name; clans through hr_clan_name_fault and the table trigger):
--      a WHOLE name in the old list (separators removed: admin, administrator, moderator(s), mod, gm, game master, hearthrise, system,
--        server, support, staff, dev, developer, null, undefined, anonymous, adventurer);
--      "game master" or "hearthrise" anywhere (read through the name fold, so H3arthrise is Hearthrise), or the token "g m";
--      ANY WORD a staff word (admin(s), administrator(s), adm, admn, moderator(s), mod(s), gm(s), staff, support, system, sys, sysop,
--        dev(s), developer(s), official(s), hearthrise, hr), the words split at separators, at camelCase (GMBob is GM Bob) and at
--        digits, each read through the fold (M0D is mod, 4dm1n is admin);
--      and, for a clan TAG (p_tag), a reserved tag beyond those words: STAF, STF, SUPP, SPRT, OFCL, OFFL, ADMI, ADMS, SYSO, HRS, GMZ,
--        MODZ, DEVZ.
--    Not here: the moderator's placeholder shape Adventurer-1234 (hr_validate_display_name keeps refusing it to a player, and the
--    moderator writes it through display_names, whose trigger this rule also guards).
-- §2 hr_validate_display_name RESTATED: its reserved blocks are hr_name_reserved; the placeholder and the blocked words as before.
--    hr_name_guard RESTATED: a name that hr_name_reserved refuses raises 23514 name_reserved on any write to display_names or clans; a
--    clan's tag raises tag_blocked or tag_reserved. The clans trigger fires on name AND tag.
-- §3 hr_clan_name_fault(p_name, p_tag) -> text   NEW, owner-only: every rule of a clan's name and tag in the founding's order (bad_name,
--    name_charset, name_blocked, name_reserved, bad_tag, tag_blocked, tag_reserved), or null.
--    hr_clan_found RESTATED WHOLE (marker CLAN-REVIEW-D): its five name and tag checks are that one call; nothing else of it moves.
--    hr_clan_name_check(p_name, p_tag) -> jsonb   NEW CLIENT READ: the founding's own refusal for that name and tag (the fault, then
--    name_taken, tag_taken), so the Clan window says it BEFORE it asks for 100,000 gold. Admitted callers, 30 a minute, writes nothing
--    but its rate counter; the founding checks everything again under its locks.
-- §4 clan_invites.declined_at (NEW column, null) and a partial index on it.
--    hr_clan_invite RESTATED from 1041 (marker CLAN-REVIEW-D), two rules added:
--      D-4  a standing ban is lifted only by the leader or by the one who set it: anyone else is refused target_banned and the ban
--           stays; a lifted standing ban is journalled in clan_ledger ('member', 'unban'); an expired ban row is cleared as before;
--      D-3  an account that declined this clan's invite in the last invite_days (hr_clan_rules) is refused declined.
--    hr_clan_invite_decline(p_clan) -> jsonb   NEW CLIENT VERB: the invited account says no. Its standing invite from that clan is
--      revoked and marked declined (journalled 'member', 'decline'); the clan cannot invite it again for invite_days. Idempotent: no
--      standing invite answers ok with declined 0. Admitted callers, 12 a minute.
-- §5 clan_ledger: the "clan_ledger readable" policy (USING true, every role) is replaced by "clan_ledger readable by members" (the
--    request role, rows of the caller's own clan by profiles.clan_id, which no client writes); anon loses SELECT on it.
-- §6 GRANTS: the two new client calls are authenticated's (never anon's) and on hr_client_rpc_baseline; every helper is owner-only.
--
-- ── REFUSAL CODES (new) ──────────────────────────────────────────────────────
-- hr_clan_found, hr_clan_name_check: name_reserved, tag_reserved (and hr_clan_name_check: name_taken, tag_taken, rate_limited).
-- hr_clan_invite: target_banned, declined. hr_clan_invite_decline: no_clan, rate_limited. A direct write: 23514 name_reserved,
-- tag_blocked, tag_reserved. hr_validate_display_name keeps 'reserved' (its callers answer bad_name with that reason).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- hr_clan_invite reads the target's ban FOR UPDATE before it deletes it; a kick that bans in the same instant either waits on that
--   row or lands after the delete, and clan_join reads the ban again before it seats anyone, so a race never seats a banned account.
-- hr_clan_invite_decline updates the one standing invite (clan_invites_live_uniq holds one) in one statement; a second decline finds
--   none and answers ok with declined 0. hr_clan_name_check holds nothing: a name free at the check can be taken before the press,
--   and the founding answers name_taken then, before any charge.
-- A second apply of this file is byte-identical: create or replace, add column if not exists, the splice skipped on its post image,
--   policies dropped and made again, baseline rows deleted and inserted again.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- +2 client calls: a read (hr_clan_name_check: answers only what hr_clan_found's refusals and the clan browser already answer, at 30 a
--   minute) and a write that only shrinks what reaches the caller (hr_clan_invite_decline: the caller's own invites, never a value).
-- Names: the staff words reach no clan name, tag, hero or account name by any path. Bans: an officer can no longer lift the leader's.
-- Reads: clan_ledger leaves anon and every non-member. No gold, item, XP or price moves anywhere in this file.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- None per tick or settle. hr_name_reserved is a few regular expressions per name check (rate-gated verbs). The decline hold is one
--   probe of a partial index per invite. clan_ledger reads add one profiles primary-key probe per query. One nullable column.
--
-- REVERSIBLE: re-apply 1041-social-clans.sql's hr_clan_invite and 1121-press-key-first.sql's hr_clan_found (1041 then 1121),
--   2027-03-13-gm-tools.sql's hr_validate_display_name, 2026-10-11-name-moderation.sql's hr_name_guard and its clans trigger and
--   2026-08-08-clan-seat.sql's "clan_ledger readable" (grant select to anon); drop hr_name_reserved, hr_clan_name_fault,
--   hr_clan_name_check, hr_clan_invite_decline and their baseline rows; clan_invites.declined_at is inert without them.
-- CLIENT: src/session/clan-intents.js (foundCheck asks hr_clan_name_check before the price; decline), src/shell/windows/clan.js (the
--   check before the price; an invite's Join and Decline), src/shell/widgets/alerts.js and src/data/alerts.js (a clan invite's alert:
--   Accept and Decline), src/data/refusal-words.js and src/data/text/clan.js (the words).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against, or a body that already carries its marker.
do $mig$
declare v_r record; v_md5 text; v_src text;
begin
  if to_regclass('public.clans') is null or to_regclass('public.clan_invites') is null or to_regclass('public.clan_bans') is null
     or to_regclass('public.clan_ledger') is null or to_regclass('public.hr_clan_rules') is null or to_regclass('public.display_names') is null
     or to_regprocedure('public.hr_name_blocked(text)') is null or to_regprocedure('public.hr_name_fold(text)') is null
     or to_regprocedure('public.hr_canon_display_name(text)') is null or to_regprocedure('public.hr_clan_nudge_trg()') is null
     or to_regprocedure('public.hr_social_target(text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null then
    raise exception 'PRECONDITION: the clan tables, the name helpers or 1127-clan-nudge.sql are missing - apply the chain first'; end if;
  for v_r in select * from (values
    ('public.hr_clan_found(integer,text,text,text,bigint,uuid)', '0c983691fb79140a47d30336e116132f', 'c14a1364e9af9e4e5203bbeb834003bb'),
    ('public.hr_clan_invite(text)', 'b6572d7bc6895e7b9e939c9afae47b9a', null),
    ('public.hr_validate_display_name(text)', 'e5ac1fef987de29b793c16374dfa1234', null),
    ('public.hr_name_guard()', '5359fde3c105fcd8acd77893ce1c12eb', null)
  ) t(fn, pre, own) loop
    select md5(replace(prosrc, chr(13), '')), prosrc into v_md5, v_src from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    -- own: the one body this file restates from a pinned image (hr_clan_found, byte for byte its old spliced image); null: the marker
    if v_md5 is distinct from v_r.pre and (case when v_r.own is null then strpos(v_src, 'CLAN-REVIEW-D (1129-clan-review-d.sql') = 0
                                                else v_md5 is distinct from v_r.own end) then
      raise exception 'PIN: % is neither the image this file was written against (%) nor this file''s: md5 % - another file moved it; re-derive',
        v_r.fn, v_r.pre, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE ONE RESERVED RULE ─────────────────────────────────────────────────
create or replace function public.hr_name_reserved(p_text text, p_tag boolean default false)
returns boolean language plpgsql immutable parallel safe set search_path = public, pg_catalog as $fn$
declare
  -- CLAN-REVIEW-D (1129-clan-review-d.sql, Security D-2): the staff and system words no name another player sees may carry.
  -- WHOLE NAMES (2026-08-08-unique-names.sql, 2026-10-11): the name with its separators removed is one of these.
  c_whole constant text[] := array['admin', 'administrator', 'moderator', 'moderators', 'mod', 'gm', 'gamemaster', 'hearthrise', 'system',
                                   'server', 'support', 'staff', 'dev', 'developer', 'null', 'undefined', 'anonymous', 'adventurer'];
  -- STAFF WORDS: any one WORD of the name is one of these.
  c_staff constant text[] := array['admin', 'admins', 'administrator', 'administrators', 'adm', 'admn', 'moderator', 'moderators', 'mod',
                                   'mods', 'gm', 'gms', 'staff', 'support', 'system', 'sys', 'sysop', 'dev', 'devs', 'developer', 'developers',
                                   'official', 'officials', 'hearthrise', 'hr'];
  -- TAGS: a clan's two to four letters that read as staff beyond the words above.
  c_tags constant text[] := array['STAF', 'STF', 'SUPP', 'SPRT', 'OFCL', 'OFFL', 'ADMI', 'ADMS', 'SYSO', 'HRS', 'GMZ', 'MODZ', 'DEVZ'];
  v_raw   text := coalesce(p_text, '');
  v_canon text := public.hr_canon_display_name(v_raw);
  v_split text;
begin
  if regexp_replace(v_canon, '\s+', '', 'g') = '' then return false; end if;
  if p_tag and upper(btrim(v_raw)) = any (c_tags) then return true; end if;
  if regexp_replace(v_canon, '\s+', '', 'g') = any (c_whole) then return true; end if;
  -- the Game Master's plate and the game's own name, anywhere, read through the fold (H3arthrise, Game Mast3r); "G M", "G.M."
  if public.hr_name_fold(v_raw) ~ '(gamemaster|hearthrise)' or v_canon ~ '(^| )g ?m( |$)' then return true; end if;
  -- every WORD: split at separators, at camelCase and an acronym's end (GMBob is GM Bob), and (second pass) at digits; each folded.
  -- A digit never splits the first pass, so leet stays one word (M0D, 4DM1N); the second pass reads Mod1 as Mod.
  v_split := regexp_replace(regexp_replace(v_raw, '([a-z])([A-Z])', '\1 \2', 'g'), '([A-Z])([A-Z][a-z])', '\1 \2', 'g');
  return exists (
    select 1
      from (select regexp_split_to_table(v_split, '[^A-Za-z0-9@$!|+]+') as w
            union
            select regexp_split_to_table(v_split, '[^A-Za-z]+')) t
     where t.w <> '' and public.hr_name_fold(t.w) = any (c_staff));
end $fn$;
comment on function public.hr_name_reserved(text, boolean) is
  '1129-clan-review-d.sql (Security D-2): TRUE when a name (or, with p_tag, a clan tag) reads as staff or system: a reserved whole name, '
  'game master or hearthrise anywhere, or any word a staff word. One rule for heroes, accounts, recruits and clans. Owner-only.';

-- ── §2 THE HERO AND ACCOUNT NAME RULE, AND THE TABLE GUARD ───────────────────
-- Restated from 2027-03-13-gm-tools.sql: the two reserved blocks are hr_name_reserved; the placeholder and the blocked words as before.
create or replace function public.hr_validate_display_name(p_name text)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $function$
declare
  v_name  text;
  v_canon text;
begin
  v_name := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  if length(v_name) < 3  then return jsonb_build_object('ok', false, 'reason', 'short');   end if;
  if length(v_name) > 20 then return jsonb_build_object('ok', false, 'reason', 'long');    end if;
  -- Hyphen is LAST in the bracket expression so it is a literal, not a range.
  if v_name !~ '^[A-Za-z0-9][A-Za-z0-9 _''’.-]*[A-Za-z0-9]$' then
    return jsonb_build_object('ok', false, 'reason', 'charset');
  end if;
  v_canon := public.hr_canon_display_name(v_name);
  if length(v_canon) < 3 then return jsonb_build_object('ok', false, 'reason', 'short'); end if;
  -- CLAN-REVIEW-D (1129-clan-review-d.sql, Security D-2): the staff and system words, whole or as any word of the name, the same rule a
  -- clan's name and tag answer to. Was a whole-name list here (2026-08-08) and the GM plate (2027-03-13): "Hearthrise Staff" passed.
  if public.hr_name_reserved(v_name) then
    return jsonb_build_object('ok', false, 'reason', 'reserved');
  end if;
  -- (2026-10-11) THE PLACEHOLDER SHAPE IS THE MODERATOR'S. `Adventurer-1234` is
  -- what hr_mod_force_rename assigns; a player wearing one by choice would read
  -- as moderated, and a player keeping theirs would never leave the rename.
  if regexp_replace(v_canon, '\s+', '', 'g') ~ '^adventurer[0-9]+$' then
    return jsonb_build_object('ok', false, 'reason', 'reserved');
  end if;
  -- (2026-10-11) CONTENT. No stem, no name, no canonical in the answer.
  if public.hr_name_blocked(v_name) then
    return jsonb_build_object('ok', false, 'reason', 'blocked');
  end if;
  return jsonb_build_object('ok', true, 'name', v_name, 'canonical', v_canon);
end $function$;

-- Restated from 2026-10-11-name-moderation.sql: the reserved words, and a clan's tag, on every path that writes the row.
create or replace function public.hr_name_guard()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- display_names and clans both carry the player-visible text in `name`.
  -- CHARSET FIRST (Security #2): the display-name ASCII rule, for clans too.
  -- Outside it the fold cannot see (small caps, script g, Lisu, Armenian, RTL
  -- overrides that reverse the rendering, zero-width characters that make two
  -- identical-looking names distinct). One space between words, never two.
  if new.name is null
     or new.name !~ '^[A-Za-z0-9][A-Za-z0-9 _''’.-]*[A-Za-z0-9]$'
     or new.name ~ '  ' then
    raise exception 'name_charset' using errcode = '23514';
  end if;
  if public.hr_name_blocked(new.name) then
    raise exception 'name_blocked' using errcode = '23514';   -- never the name
  end if;
  -- CLAN-REVIEW-D (1129-clan-review-d.sql, Security D-2): no name another player sees reads as staff, whatever path wrote it (the
  -- moderator's Adventurer-1234 passes: it carries no staff word). A clan's tag answers the same words and the reserved tags.
  if public.hr_name_reserved(new.name) then
    raise exception 'name_reserved' using errcode = '23514';
  end if;
  if tg_table_name = 'clans' then
    if new.tag is not null and public.hr_name_blocked(new.tag) then
      raise exception 'tag_blocked' using errcode = '23514'; end if;
    if new.tag is not null and public.hr_name_reserved(new.tag, true) then
      raise exception 'tag_reserved' using errcode = '23514'; end if;
  end if;
  return new;
end $fn$;
drop trigger if exists hr_clans_name_guard on public.clans;
create trigger hr_clans_name_guard
  before insert or update of name, tag on public.clans
  for each row execute function public.hr_name_guard();

-- ── §3 A CLAN'S NAME AND TAG: ONE RULE, ASKED BEFORE THE PRICE ───────────────
create or replace function public.hr_clan_name_fault(p_name text, p_tag text)
returns text language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare
  v_rule public.hr_clan_rules%rowtype;
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_tag  text := upper(btrim(coalesce(p_tag, '')));
begin
  -- CLAN-REVIEW-D (1129-clan-review-d.sql): every rule of a clan's name and tag, in the founding's order, or null. hr_clan_found and
  -- hr_clan_name_check (the Clan window's check before the price) both ask it, so the two can never disagree.
  select * into v_rule from public.hr_clan_rules where id;
  if v_rule.id is null then return 'catalogue_missing'; end if;
  if length(v_name) < v_rule.name_min or length(v_name) > v_rule.name_max then return 'bad_name'; end if;
  -- the display-name ASCII rule (2026-10-11, Security #2), as clan_create
  if v_name !~ '^[A-Za-z0-9][A-Za-z0-9 _''’.-]*[A-Za-z0-9]$' then return 'name_charset'; end if;
  if public.hr_name_blocked(v_name) then return 'name_blocked'; end if;
  if public.hr_name_reserved(v_name) then return 'name_reserved'; end if;
  if length(v_tag) < v_rule.tag_min or length(v_tag) > v_rule.tag_max or v_tag !~ '^[A-Z0-9]+$' then return 'bad_tag'; end if;
  if public.hr_name_blocked(v_tag) then return 'tag_blocked'; end if;
  if public.hr_name_reserved(v_tag, true) then return 'tag_reserved'; end if;
  return null;
end $fn$;

-- THE FOUNDING asks the one rule (marker CLAN-REVIEW-D). RESTATED WHOLE (tests/patch-chain-guard.mjs: its chain was 2 anchored edits deep):
-- 1041-social-clans.sql's body with 1121-press-key-first.sql's key-first splice and this file's two (hr_clan_name_fault's answer, the
-- five name and tag checks as that one call), byte for byte the spliced image (md5 c14a1364e9af9e4e5203bbeb834003bb, §0's post pin).
-- A retry restates the same text (§0 refuses any third body). Grants and owner are kept by `create or replace`.
create or replace function public.hr_clan_found(p_slot integer, p_name text, p_tag text, p_policy text, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'clan_found';
  v_uid uuid := auth.uid(); v_rule public.hr_clan_rules%rowtype; v_r jsonb; v_ver bigint; v_a jsonb; v_id uuid;
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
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
end $fn$;

-- THE CHECK BEFORE THE PRICE (a read): the founding's own refusal for this name and tag, or ok.
create or replace function public.hr_clan_name_check(p_name text, p_tag text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid   uuid := auth.uid();
  v_name  text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_tag   text := upper(btrim(coalesce(p_tag, '')));
  v_fault text;
begin
  -- CLAN-REVIEW-D (1129-clan-review-d.sql): the Clan window asks this BEFORE it asks for the founding price (QA pass 15 B, Security D-2),
  -- so a refused name is said before "Pay 100,000 gp?". It holds nothing: hr_clan_found checks all of it again under its locks.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'clan:name_check', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_fault := public.hr_clan_name_fault(v_name, v_tag);
  if v_fault is null and exists (select 1 from public.clans c where lower(c.name) = lower(v_name)) then v_fault := 'name_taken'; end if;
  if v_fault is null and exists (select 1 from public.clans c where c.tag = v_tag) then v_fault := 'tag_taken'; end if;
  if v_fault is not null then return jsonb_build_object('ok', false, 'error', v_fault); end if;
  return jsonb_build_object('ok', true);
end $fn$;

-- ── §4 AN INVITE: A BAN HOLDS AGAINST AN OFFICER, AND THE INVITED CAN SAY NO ──
alter table public.clan_invites add column if not exists declined_at timestamptz;
comment on column public.clan_invites.declined_at is
  '1129-clan-review-d.sql (Security D-3): when the invited account said no (hr_clan_invite_decline); that clan cannot invite it again '
  'for hr_clan_rules.invite_days from then. Written only by hr_clan_invite_decline.';
create index if not exists clan_invites_declined_idx on public.clan_invites (clan_id, user_id, declined_at) where declined_at is not null;

-- Restated from 1041-social-clans.sql; two rules added (marked).
create or replace function public.hr_clan_invite(p_target text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_clan uuid; v_role text; v_t record; v_theirs uuid; v_n int; v_cap int; v_id uuid; v_exp timestamptz; v_days int;
  v_ban public.clan_bans%rowtype;
begin
  -- SOCIAL-CLANS (1041-social-clans.sql): one resolver for every social target (hr_social_target); nothing about the target crosses from the client.
  -- CLAN-REVIEW-D (1129-clan-review-d.sql): a ban is lifted only by the leader or by the one who set it (Security D-4), and an account
  -- that said no to this clan is not asked again for invite_days (D-3).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('clan_invite') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select m.clan_id, m.role into v_clan, v_role from public.clan_members m where m.user_id = v_uid;
  if v_clan is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  if v_role not in ('leader', 'officer') then return jsonb_build_object('ok', false, 'error', 'not_permitted'); end if;
  select * into v_t from public.hr_social_target(p_target);
  if v_t.target_user is null then return jsonb_build_object('ok', false, 'error', 'no_such_player'); end if;
  if v_t.target_user = v_uid then return jsonb_build_object('ok', false, 'error', 'cannot_invite_self'); end if;
  if public.hr_social_blocked(v_uid, v_t.target_user) then return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  select m.clan_id into v_theirs from public.clan_members m where m.user_id = v_t.target_user;
  if v_theirs is not null then
    return jsonb_build_object('ok', false, 'error', case when v_theirs = v_clan then 'already_member' else 'target_in_clan' end); end if;
  v_cap := ((public.hr_clan_card(v_clan))->>'member_cap')::int;
  select count(*)::int into v_n from public.clan_members where clan_id = v_clan;
  if v_n >= v_cap then return jsonb_build_object('ok', false, 'error', 'clan_full'); end if;
  v_days := coalesce((select r.invite_days from public.hr_clan_rules r where r.id), 7);
  -- CLAN-REVIEW-D (D-3): the invited account said no to this clan inside invite_days: no invite, so no renewal and no push either.
  if exists (select 1 from public.clan_invites i
              where i.clan_id = v_clan and i.user_id = v_t.target_user and i.declined_at > now() - make_interval(days => v_days)) then
    return jsonb_build_object('ok', false, 'error', 'declined'); end if;
  -- CLAN-REVIEW-D (D-4): a STANDING ban stays unless the caller leads the clan or set the ban itself (an officer never lifts the
  -- leader's); a lifted one is journalled. An expired ban row is cleared as before. The row is locked first (clan_kick upserts it).
  select * into v_ban from public.clan_bans b where b.clan_id = v_clan and b.user_id = v_t.target_user for update;
  if v_ban.user_id is not null then
    if v_ban.until > now() then
      if v_role <> 'leader' and v_ban.by_user is distinct from v_uid then
        return jsonb_build_object('ok', false, 'error', 'target_banned'); end if;
      insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (v_clan, v_t.target_user, 'member', 'unban');
    end if;
    delete from public.clan_bans where clan_id = v_clan and user_id = v_t.target_user;
  end if;
  insert into public.clan_invites (clan_id, user_id, invited_by, expires_at)
    values (v_clan, v_t.target_user, v_uid, now() + make_interval(days => v_days))
    on conflict (clan_id, user_id) where accepted_at is null and revoked_at is null
    do update set invited_by = excluded.invited_by, created_at = now(), expires_at = excluded.expires_at
    returning id, expires_at into v_id, v_exp;
  insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (v_clan, v_t.target_user, 'member', 'invite');
  return jsonb_build_object('ok', true, 'invite_id', v_id, 'person', public.hr_social_person(v_t.target_user),
                            'expires_ms', floor(extract(epoch from v_exp) * 1000)::bigint);
end $fn$;

-- THE NO: the invited account declines a clan's standing invite.
create or replace function public.hr_clan_invite_decline(p_clan uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_n int; v_days int;
begin
  -- CLAN-REVIEW-D (1129-clan-review-d.sql, Security D-3): the account's own answer to a clan's invite. The standing invite is revoked and
  -- marked declined (journalled), and hr_clan_invite refuses that clan for invite_days. Nothing else of anyone's moves.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'clan:decline', 12, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_clan is null then return jsonb_build_object('ok', false, 'error', 'no_clan'); end if;
  update public.clan_invites set revoked_at = now(), declined_at = now()
   where clan_id = p_clan and user_id = v_uid and accepted_at is null and revoked_at is null;
  get diagnostics v_n = row_count;
  v_days := coalesce((select r.invite_days from public.hr_clan_rules r where r.id), 7);
  if v_n > 0 then
    insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (p_clan, v_uid, 'member', 'decline'); end if;
  return jsonb_build_object('ok', true, 'clan_id', p_clan, 'declined', v_n,
    'until_ms', case when v_n > 0 then floor(extract(epoch from now() + make_interval(days => v_days)) * 1000)::bigint end);
end $fn$;

-- ── §5 A CLAN'S JOURNAL IS ITS MEMBERS' ──────────────────────────────────────
-- Was "clan_ledger readable" (2026-08-08-clan-seat.sql, USING true, every role): founder and price, each invited account, its join and
-- its kick, by account id, which profiles turns into a name. Now a member reads its own clan's rows; nobody else reads any.
drop policy if exists "clan_ledger readable" on public.clan_ledger;
drop policy if exists "clan_ledger readable by members" on public.clan_ledger;
create policy "clan_ledger readable by members" on public.clan_ledger
  for select to authenticated
  using (clan_id = (select p.clan_id from public.profiles p where p.id = (select auth.uid())));
revoke all on public.clan_ledger from public, anon;

-- ── §6 THE GRANTS ────────────────────────────────────────────────────────────
do $grants$
declare v_sig text; v_role text;
begin
  -- owner-only helpers (and the restated rule and guard, as their files left them)
  foreach v_sig in array array['public.hr_name_reserved(text,boolean)', 'public.hr_clan_name_fault(text,text)',
                               'public.hr_validate_display_name(text)', 'public.hr_name_guard()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  -- the client's calls: authenticated's alone
  foreach v_sig in array array['public.hr_clan_name_check(text,text)', 'public.hr_clan_invite_decline(uuid)', 'public.hr_clan_invite(text)'] loop
    execute format('revoke all on function %s from public, anon, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
    execute format('grant execute on function %s to authenticated', v_sig);
  end loop;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_clan_name_check', 'hr_clan_invite_decline');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_clan_name_check', 'p_name text, p_tag text', 'authenticated',
   'added 1129-clan-review-d (Security D-2): a READ, the founding''s own refusal for a clan name and tag (hr_clan_name_fault, then taken) asked before the price; admitted callers, 30/min; holds nothing, hr_clan_found checks again'),
  ('hr_clan_invite_decline', 'p_clan uuid', 'authenticated',
   'added 1129-clan-review-d (Security D-3): the invited account says no to a clan''s standing invite (revoked, marked declined, journalled in clan_ledger); that clan cannot invite it for invite_days; admitted callers, 12/min');
update public.hr_client_rpc_baseline set note =
  'added 1041-social-clans (FB-12): a leader or officer invites a character by name or an account by id; refused across a block; the member cap. 1129-clan-review-d: a standing ban is lifted only by the leader or its setter (target_banned), and a decline holds the clan off for invite_days (declined)'
 where grantee = 'authenticated' and proname = 'hr_clan_invite';

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
-- (a) THE GRANTS: every helper owner-only; the two new calls and the restated invite authenticated's alone, each on the baseline;
--     the detector strict
-- (b) D-2 THE NAMES: each name and tag the review founded is refused (hr_clan_found with no charge and no clan, hr_clan_name_check,
--     hr_clan_name_fault), as a hero name too, and a direct write to clans or display_names raises; every clean control passes; the
--     moderator's placeholder still passes the table and is still refused to a player
-- (c) D-3 THE NO: a declined invite is revoked, marked and journalled; the clan's next invite is refused declined; a second decline
--     changes nothing; once invite_days have passed the clan may ask again
-- (d) D-4 THE BAN: an officer's invite of an account the leader banned is refused target_banned and the ban stands; the leader's lifts
--     it (journalled 'unban'); an officer lifts a ban it set itself
-- (e) D-5 THE JOURNAL: a member reads its clan's rows; an account in no clan reads none; anon holds no SELECT on it
do $$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-00001129a001';   -- leads the clan
  c_o constant uuid := '000000c0-0000-4000-a000-00001129a002';   -- its officer
  c_x constant uuid := '000000c0-0000-4000-a000-00001129a003';   -- a member the leader bans
  c_b constant uuid := '000000c0-0000-4000-a000-00001129a004';   -- invited, says no
  c_s constant uuid := '000000c0-0000-4000-a000-00001129a005';   -- joins, is banned by the officer, then in no clan
  k   constant text := '000000c0-0000-4000-b000-00001129';
  v_u uuid[] := array['000000c0-0000-4000-a000-00001129a001', '000000c0-0000-4000-a000-00001129a002', '000000c0-0000-4000-a000-00001129a003',
                      '000000c0-0000-4000-a000-00001129a004', '000000c0-0000-4000-a000-00001129a005']::uuid[];
  -- the review's foundings (part-d.md D-2) and their kin, each refused for its name; then each reserved tag beside a clean name
  c_names constant text[] := array['Game Master', 'Hearthrise Staff', 'Moderators', 'System', 'Hearthrise', 'Support Team', 'Admin',
                                   'GMBob', 'M0d Squad', 'Dev Team', 'TheAdmin', 'Sys Op', 'Official Guild', 'G.M. Hall', 'H3arthrise Fans'];
  c_tags  constant text[] := array['GM', 'MOD', 'SYS', 'HR', 'ADM', 'STAF', 'DEV', 'GMS', 'MODS', 'ADMN', 'DEVS', 'M0D', 'SUPP'];
  c_clean constant text[] := array['Iron Vale', 'Devon', 'Hrothgar', 'Admiral Hall', 'Stafford', 'Modesty', 'Sigmund', 'Supporter',
                                   'Adventurer Joe', 'Raccoon', 'Kaya'];
  v jsonb; v_sig text; v_role text; v_txt text; v_clan uuid; v_price bigint; v_g bigint; v_n int; v_i int;
begin
  -- (a) THE GRANTS
  foreach v_sig in array array['public.hr_name_reserved(text,boolean)', 'public.hr_clan_name_fault(text,text)',
                               'public.hr_validate_display_name(text)', 'public.hr_name_guard()'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_sig, 'execute') then
        raise exception 'clan-review-d §7(a): % can run %', v_role, v_sig; end if;
    end loop;
  end loop;
  foreach v_sig in array array['public.hr_clan_name_check(text,text)', 'public.hr_clan_invite_decline(uuid)', 'public.hr_clan_invite(text)'] loop
    if not has_function_privilege('authenticated', v_sig, 'execute') or has_function_privilege('anon', v_sig, 'execute') then
      raise exception 'clan-review-d §7(a): % is not authenticated''s alone', v_sig; end if;
    if not exists (select 1 from public.hr_client_rpc_baseline b where b.grantee = 'authenticated'
                    and b.proname = (v_sig::regprocedure)::oid::regproc::text and b.identity_args = pg_get_function_identity_arguments(v_sig::regprocedure)) then
      raise exception 'clan-review-d §7(a): % has no baseline row', v_sig; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    -- the transport, as 1127's self-check plants it where realtime is absent (an invite fires the nudge trigger)
    if to_regnamespace('realtime') is null then
      create schema realtime;
      create table realtime.messages (
        id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
        returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    end if;
    for v_i in 1 .. 5 loop
      insert into auth.users (id) values (v_u[v_i]) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u[v_i], 'Probe Reviewd ' || chr(64 + v_i))
        on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[v_i], '1129 §7 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u[v_i]::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-review-d §7: hr_create_character refused: %', v; end if;
    end loop;
    perform set_config('request.jwt.claim.sub', '', true);
    select r.found_gold into v_price from public.hr_clan_rules r where r.id;
    insert into public.account_wallet as w (user_id, gold) values (c_a, v_price * 2) on conflict (user_id) do update set gold = excluded.gold;
    delete from public.hr_rate_counters where user_id = any (v_u);

    -- (b) D-2 THE NAMES
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    foreach v_txt in array c_names loop
      if public.hr_clan_name_fault(v_txt, 'ZQ') is distinct from 'name_reserved' then
        raise exception 'clan-review-d §7(b): the clan name % answered %', v_txt, public.hr_clan_name_fault(v_txt, 'ZQ'); end if;
      if coalesce(public.hr_validate_display_name(v_txt)->>'reason', '') <> 'reserved' then
        raise exception 'clan-review-d §7(b): the hero name % answered %', v_txt, public.hr_validate_display_name(v_txt); end if;
    end loop;
    foreach v_txt in array c_tags loop
      if public.hr_clan_name_fault('Iron Vale', v_txt) is distinct from 'tag_reserved' then
        raise exception 'clan-review-d §7(b): the tag % answered %', v_txt, public.hr_clan_name_fault('Iron Vale', v_txt); end if;
    end loop;
    foreach v_txt in array c_clean loop
      if public.hr_name_reserved(v_txt) or coalesce(public.hr_validate_display_name(v_txt)->>'ok', '') <> 'true' then
        raise exception 'clan-review-d §7(b): the clean name % was refused: %', v_txt, public.hr_validate_display_name(v_txt); end if;
    end loop;
    if public.hr_clan_name_fault('Iron Vale', 'IVL') is not null then raise exception 'clan-review-d §7(b): a clean clan answered a fault'; end if;
    if public.hr_name_reserved('Adventurer-1234') or coalesce(public.hr_validate_display_name('Adventurer-1234')->>'reason', '') <> 'reserved' then
      raise exception 'clan-review-d §7(b): the moderator''s placeholder rule moved'; end if;
    -- the founding itself: refused before any charge, nothing founded; the check says the same first
    select gold into v_g from public.account_wallet where user_id = c_a;
    v := public.hr_clan_found(0, 'Hearthrise Staff', 'STAF', 'open', v_price, (k || 'b001')::uuid);
    if v->>'error' is distinct from 'name_reserved' then raise exception 'clan-review-d §7(b): founding "Hearthrise Staff" answered %', v; end if;
    v := public.hr_clan_found(0, 'Zq Review Hall', 'GM', 'open', v_price, (k || 'b002')::uuid);
    if v->>'error' is distinct from 'tag_reserved' then raise exception 'clan-review-d §7(b): founding with the tag GM answered %', v; end if;
    if (select gold from public.account_wallet where user_id = c_a) <> v_g or exists (select 1 from public.clans c where c.tag in ('STAF', 'GM')) then
      raise exception 'clan-review-d §7(b): a refused founding moved gold or founded a clan'; end if;
    if public.hr_clan_name_check('Game Master', 'ZQR')->>'error' is distinct from 'name_reserved'
       or public.hr_clan_name_check('Zq Review Hall', 'MOD')->>'error' is distinct from 'tag_reserved'
       or coalesce(public.hr_clan_name_check('Zq Review Hall', 'ZQR')->>'ok', '') <> 'true' then
      raise exception 'clan-review-d §7(b): the check before the price does not answer the founding''s rule'; end if;
    -- a direct write, whatever path: the trigger
    foreach v_txt in array array['name', 'tag', 'account'] loop
      begin
        if v_txt = 'name' then insert into public.clans (name, tag, created_by) values ('Game Master', 'ZQA', c_a);
        elsif v_txt = 'tag' then insert into public.clans (name, tag, created_by) values ('Zq Direct Hall', 'MOD', c_a);
        else insert into public.display_names (canonical, user_id, name) values ('hearthrise staff', c_s, 'Hearthrise Staff'); end if;
        raise exception 'clan-review-d §7(b): a direct % write of a staff word LANDED', v_txt;
      exception when check_violation then
        if sqlerrm not in ('name_reserved', 'tag_reserved') then raise exception 'clan-review-d §7(b): the % write raised %', v_txt, sqlerrm; end if;
      end;
    end loop;

    -- THE CLAN for (c) to (e): A founds it (invite only); O is its officer, X a member
    v := public.hr_clan_found(0, 'Zq Review Hall', 'ZQR', 'invite', v_price, (k || 'b003')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-review-d §7: the clean founding refused: %', v; end if;
    v_clan := (v->'clan'->>'id')::uuid;
    if public.hr_clan_name_check('zq review hall', 'ABC')->>'error' is distinct from 'name_taken'
       or public.hr_clan_name_check('Zq Other Hall', 'ZQR')->>'error' is distinct from 'tag_taken' then
      raise exception 'clan-review-d §7(b): the check does not see a taken name or tag'; end if;
    insert into public.clan_members (clan_id, user_id, role) values (v_clan, c_o, 'officer'), (v_clan, c_x, 'member');

    -- (c) D-3 THE NO
    delete from public.hr_rate_counters where user_id = any (v_u);
    v := public.hr_clan_invite(c_b::text);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-review-d §7(c): the invite answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_clan_invite_decline(v_clan);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'declined')::int <> 1 then raise exception 'clan-review-d §7(c): the decline answered %', v; end if;
    if exists (select 1 from public.clan_invites i where i.clan_id = v_clan and i.user_id = c_b and i.revoked_at is null)
       or not exists (select 1 from public.clan_invites i where i.clan_id = v_clan and i.user_id = c_b and i.declined_at is not null)
       or (select count(*) from public.clan_ledger l where l.clan_id = v_clan and l.user_id = c_b and l.item_id = 'decline') <> 1 then
      raise exception 'clan-review-d §7(c): the decline did not revoke, mark and journal the invite'; end if;
    v := public.hr_clan_invite_decline(v_clan);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'declined')::int <> 0
       or (select count(*) from public.clan_ledger l where l.clan_id = v_clan and l.user_id = c_b and l.item_id = 'decline') <> 1 then
      raise exception 'clan-review-d §7(c): a second decline answered % or journalled again', v; end if;
    perform set_config('request.jwt.claim.sub', c_o::text, true);
    v := public.hr_clan_invite(c_b::text);
    if v->>'error' is distinct from 'declined' then raise exception 'clan-review-d §7(c): an invite after the no answered %', v; end if;
    update public.clan_invites set declined_at = now() - make_interval(days => (select r.invite_days from public.hr_clan_rules r where r.id)) - interval '1 minute'
     where clan_id = v_clan and user_id = c_b and declined_at is not null;
    v := public.hr_clan_invite(c_b::text);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-review-d §7(c): an invite after invite_days answered %', v; end if;

    -- (d) D-4 THE BAN: the leader removes X with the longest ban; the officer cannot lift it, the leader can
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = any (v_u);
    v := public.clan_kick(c_x, 720);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-review-d §7(d): the leader''s ban answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_o::text, true);
    v := public.hr_clan_invite(c_x::text);
    if v->>'error' is distinct from 'target_banned'
       or not exists (select 1 from public.clan_bans b where b.clan_id = v_clan and b.user_id = c_x and b.until > now())
       or exists (select 1 from public.clan_invites i where i.clan_id = v_clan and i.user_id = c_x and i.accepted_at is null and i.revoked_at is null) then
      raise exception 'clan-review-d §7(d): an officer''s invite of the leader''s exile answered % (part-d D-4)', v; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_clan_invite(c_x::text);
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.clan_bans b where b.clan_id = v_clan and b.user_id = c_x)
       or (select count(*) from public.clan_ledger l where l.clan_id = v_clan and l.user_id = c_x and l.item_id = 'unban') <> 1 then
      raise exception 'clan-review-d §7(d): the leader''s invite did not lift its ban, journalled: %', v; end if;
    -- the officer's own ban: S joins by invite, the officer removes S with a ban, then lifts it
    v := public.hr_clan_invite(c_s::text);
    perform set_config('request.jwt.claim.sub', c_s::text, true);
    if coalesce(public.clan_join(v_clan)->>'ok', '') <> 'true' then raise exception 'clan-review-d §7(d): S could not join by invite'; end if;
    perform set_config('request.jwt.claim.sub', c_o::text, true);
    delete from public.hr_rate_counters where user_id = any (v_u);
    if coalesce(public.clan_kick(c_s, 24)->>'ok', '') <> 'true' then raise exception 'clan-review-d §7(d): the officer could not remove S'; end if;
    v := public.hr_clan_invite(c_s::text);
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.clan_bans b where b.clan_id = v_clan and b.user_id = c_s) then
      raise exception 'clan-review-d §7(d): the officer could not lift a ban it set: %', v; end if;

    -- (e) D-5 THE JOURNAL, as the request role
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    set local role authenticated;
    select count(*)::int into v_n from public.clan_ledger l where l.clan_id = v_clan;
    reset role;
    if v_n < 3 then raise exception 'clan-review-d §7(e): a member reads % of its clan''s journal rows', v_n; end if;
    perform set_config('request.jwt.claim.sub', c_s::text, true);   -- removed above: in no clan
    set local role authenticated;
    select count(*)::int into v_n from public.clan_ledger l where l.clan_id = v_clan;
    reset role;
    if v_n <> 0 then raise exception 'clan-review-d §7(e): an account in no clan reads % of another clan''s journal rows', v_n; end if;
    if has_table_privilege('anon', 'public.clan_ledger', 'select') then raise exception 'clan-review-d §7(e): anon reads clan_ledger'; end if;

    perform set_config('request.jwt.claim.sub', '', true);
    raise exception using errcode = 'HR129', message = 'clan-review-d §7 complete - rolling back';
  exception when sqlstate 'HR129' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.clans where name like 'Zq Review%') or exists (select 1 from auth.users where id = any (v_u)) then
    raise exception 'clan-review-d §7: LEAKED a probe row'; end if;
  raise notice 'clan-review-d: no name or tag reads as staff, an invite can be declined, a ban holds against an officer, a clan''s journal is its members''';
end $$;
