-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1341-staff-names-owner.sql — A NAME CANNOT CLAIM TO BE THE OWNER, THE HELP DESK OR A SERVER NOTICE
--   (lane/prelaunch-server, backend-architect, 2026-12-18; EA Security list S-128).
--
-- STATUS: supabase/migration-notes/1341-staff-names-owner.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Restates hr_name_reserved whole from 1134-name-confusables.sql (pinned in
--   §0). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHAT IS NEW, beside 1129's and 1134's words (system was there already):
--   a WORD of the name: owner, founder, creator, helpdesk, announcement and their plurals
--   a PHRASE anywhere in it, in any spacing: customer service, help desk, community manager, server notice
--   theowner, realowner, gameowner, and any name that starts with gm (GMTYLER beside 1346's GM Tyler; Security F2, 2026-12-18)
--   both read as 1134 reads a staff word (0wner, F0under, Cust0mer 5ervice, O w n e r, TheOwner)
-- A name that only contains the letters passes: Townsend, Ownerby, Creatora, Systema (§4).
-- A name already held stays held: the rule reads a name when it is written. No code, caller, grant or row moves; owner-only as before.
-- GUARD: tests/prelaunch-server.mjs PS-NAMES, tests/social-layer.mjs SL-NAMES. REVERSIBLE: restate 1134's body (md5 f3c7a48c).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN ──
do $mig$
declare v_src text;
begin
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_name_reserved(text,boolean)');
  if v_src is null or to_regprocedure('public.hr_name_skeleton(text)') is null
     or (md5(v_src) <> 'f3c7a48ca4687e4fbd692f08bf302679' and strpos(v_src, 'STAFF-NAMES-OWNER, 1341') = 0) then
    raise exception 'PIN: hr_name_reserved is not 1134-name-confusables.sql''s (f3c7a48c) or this file''s. Re-cut this file.'; end if;
end $mig$;

-- ── §1 THE RULE (RESTATED WHOLE: 1134's body + STAFF-NAMES-OWNER) ──
create or replace function public.hr_name_reserved(p_text text, p_tag boolean default false)
returns boolean language plpgsql immutable parallel safe set search_path = public, pg_catalog as $fn$
declare
  -- CLAN-REVIEW-D (1129-clan-review-d.sql, Security D-2): the staff and system words no name another player sees may carry.
  -- NAME-CONFUSABLES (1134-name-confusables.sql; QA pass 16: "Garne Master" was a hero): the staff words, the staff names and the tags
  -- are compared by SKELETON (hr_name_skeleton over the fold: rn is m, vv is w, i is l), so a look-alike spelling reads as the word.
  -- WHOLE NAMES (2026-08-08-unique-names.sql, 2026-10-11): the name with its separators removed is one of these.
  c_whole constant text[] := array['admin', 'administrator', 'moderator', 'moderators', 'mod', 'gm', 'gamemaster', 'hearthrise', 'system',
                                   'server', 'support', 'staff', 'dev', 'developer', 'null', 'undefined', 'anonymous', 'adventurer'];
  -- STAFF WORDS: any one WORD of the name is one of these.
  c_staff constant text[] := array['admin', 'admins', 'administrator', 'administrators', 'adm', 'admn', 'moderator', 'moderators', 'mod',
                                   'mods', 'gm', 'gms', 'staff', 'support', 'system', 'sys', 'sysop', 'dev', 'devs', 'developer', 'developers',
                                   'official', 'officials', 'hearthrise', 'hr',
                                   'owner', 'owners', 'founder', 'founders', 'creator', 'creators', 'helpdesk', 'announcement', 'announcements'];
  -- STAFF PHRASES (STAFF-NAMES-OWNER, 1341-staff-names-owner.sql): two words that claim a desk or speak for the server, in any spacing.
  c_phrase constant text[] := array['customerservice', 'helpdesk', 'communitymanager', 'servernotice', 'theowner', 'realowner', 'gameowner'];
  -- TAGS: a clan's two to four letters that read as staff beyond the words above.
  c_tags constant text[] := array['STAF', 'STF', 'SUPP', 'SPRT', 'OFCL', 'OFFL', 'ADMI', 'ADMS', 'SYSO', 'HRS', 'GMZ', 'MODZ', 'DEVZ'];
  v_raw   text := coalesce(p_text, '');
  v_canon text := public.hr_canon_display_name(v_raw);
  v_split text;
  v_staff text[];
begin
  if regexp_replace(v_canon, '\s+', '', 'g') = '' then return false; end if;
  -- the staff words as they look (the list's own skeletons: hearthrise is hearthrlse, official is offlclal)
  select array_agg(public.hr_name_skeleton(w)) into v_staff from unnest(c_staff) w;
  if p_tag and (upper(btrim(v_raw)) = any (c_tags)
                or public.hr_name_skeleton(public.hr_name_fold(v_raw)) in (select public.hr_name_skeleton(lower(t)) from unnest(c_tags) t)) then
    return true; end if;
  if regexp_replace(v_canon, '\s+', '', 'g') = any (c_whole) then return true; end if;
  -- the Game Master's plate and the game's own name, anywhere, read through the fold as they look (H3arthrise, Garne Mast3r); "G M", "G.M."
  if public.hr_name_skeleton(public.hr_name_fold(v_raw)) ~ '(gamemaster|hearthrlse)' or v_canon ~ '(^| )g ?m( |$)' or v_canon ~ '^gm' then return true; end if;
  -- the staff phrases, anywhere in the name, spelled through the same skeleton (servernotice holds an rn)
  if exists (select 1 from unnest(c_phrase) p
              where strpos(public.hr_name_skeleton(public.hr_name_fold(v_raw)), public.hr_name_skeleton(p)) > 0) then return true; end if;
  -- ...and the whole name, folded, as a staff word: the word split below reads ASCII letters, so a look-alike from another script
  -- (Cyrillic "Аdmin", which the charset refuses before any name is written) is read whole here
  if public.hr_name_skeleton(public.hr_name_fold(v_raw)) = any (v_staff) then return true; end if;
  -- every WORD: split at separators, at camelCase and an acronym's end (GMBob is GM Bob), and (second pass) at digits; each folded and read
  -- as it looks. A digit never splits the first pass, so leet stays one word (M0D, 4DM1N); the second pass reads Mod1 as Mod.
  v_split := regexp_replace(regexp_replace(v_raw, '([a-z])([A-Z])', '\1 \2', 'g'), '([A-Z])([A-Z][a-z])', '\1 \2', 'g');
  return exists (
    select 1
      from (select regexp_split_to_table(v_split, '[^A-Za-z0-9@$!|+]+') as w
            union
            select regexp_split_to_table(v_split, '[^A-Za-z]+')) t
     where t.w <> '' and public.hr_name_skeleton(public.hr_name_fold(t.w)) = any (v_staff));
end $fn$;
revoke all on function public.hr_name_reserved(text, boolean) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, nothing written ──
do $chk$
declare v_n text; v jsonb;
begin
  foreach v_n in array array['Owner', 'The Owner', 'TheOwner', '0wner', 'Owner1', 'Ovvner Bob', 'O w n e r', 'Founder', 'F0under', 'Creator', 'Creat0r Bob',
                             'Customer Service', 'CustomerService', 'Cust0mer 5ervice', 'Helpdesk', 'Help Desk', 'He1p Desk', 'Community Manager',
                             'Server Notice', 'Servernotice', 'GMTYLER', 'Gmtyler', 'THEOWNER', 'Theowner', 'Realowner', 'Gameowner', 'System', 'Announcement', 'Garne Master', 'Admin'] loop
    v := public.hr_validate_display_name(v_n);
    if coalesce(v->>'reason', '') <> 'reserved' then raise exception 'staff-names-owner §4: the hero name "%" answered %', v_n, v; end if;
    if public.hr_clan_name_fault(v_n, 'PIV') is distinct from 'name_reserved' then
      raise exception 'staff-names-owner §4: the clan "%" answered %', v_n, public.hr_clan_name_fault(v_n, 'PIV'); end if;
  end loop;
  foreach v_n in array array['Townsend', 'Ownerby', 'Creatora', 'Systema', 'Founderly', 'Downer', 'Renowned', 'Kreator', 'Desmond', 'Serverin', 'Notia',
                             'Garnet', 'Bernard', 'Managus', 'Custos', 'Helena', 'Dorothea', 'Theodore', 'Landowner', 'Magma', 'Sigmund'] loop
    v := public.hr_validate_display_name(v_n);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'staff-names-owner §4: the clean hero name "%" answered %', v_n, v; end if;
    if public.hr_clan_name_fault(v_n || ' Hall', 'PIV') is not null then raise exception 'staff-names-owner §4: the clean clan "% Hall" is refused', v_n; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'staff-names-owner: owner, founder, creator, the desks and the server notice are reserved; clean names pass';
end $chk$;
