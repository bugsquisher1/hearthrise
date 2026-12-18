-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1340-chat-clean-invisible.sql — A CHAT LINE CARRIES NO INVISIBLE OR DIRECTION CHARACTERS AND NO TOWER OF MARKS
--   (lane/prelaunch-server, backend-architect, 2026-12-18; EA Security list S-128).
--
-- STATUS: supabase/migration-notes/1340-chat-clean-invisible.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Restates hr_chat_clean whole from 2026-10-25-chat-channels.sql (pinned
--   in §0). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE PROBLEM. hr_chat_clean took out ASCII controls only. A right-to-left override (U+202E) reversed the line it was in, zero-width
--   characters hid a word from the mask and made an empty-looking line, a letter with 200 combining marks painted over the lines above
--   it, and one U+FDFD is as wide as a sentence.
-- THE RULE, in order:
--   1 controls and every Unicode blank read as a space; 2 invisible, direction and tag characters go;
--   3 the emoji joiner (U+200D) and the emoji variant (U+FE0F) stay inside an emoji only; 4 at most two combining marks on a letter;
--   5 one very wide glyph a line (U+FDFA, FDFB, FDFD, the long dashes 2E3A and 2E3B, cuneiform), the rest go; 6 runs of space to one.
--   Precomposed and decomposed accents (one or two marks), Portuguese, Polish and every emoji but the three tag flags (England, Scotland
--   and Wales read as a black flag) are unchanged. The input is read to 4,000 characters (a body is refused past 240).
-- WHO READS IT: chat, whispers, the crier, the GM's words and reasons, and a player report's note. No caller changes. No new refusal:
--   a line that is only invisible characters is now `empty`.
-- IDEMPOTENT: a pure function; cleaning twice changes nothing. SURFACE: shrinks; owner-only. EDGE, CLIENT: none needed.
-- GUARD: tests/prelaunch-server.mjs PS-CHAT. REVERSIBLE: restate 2026-10-25-chat-channels.sql's body.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN ──
do $mig$
declare v_src text;
begin
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_chat_clean(text)');
  if v_src is null or (md5(v_src) <> '25d56bac8ac9f5183abed5a79f7e4fea' and strpos(v_src, 'CHAT-INVISIBLE (1340') = 0) then
    raise exception 'PIN: hr_chat_clean is not 2026-10-25-chat-channels.sql''s (25d56bac) or this file''s. Re-cut this file.'; end if;
end $mig$;

-- ── §1 THE CLEANER ──
create or replace function public.hr_chat_clean(p_body text)
returns text language plpgsql immutable set search_path = public, pg_catalog as $fn$
declare
  -- CHAT-INVISIBLE (1340-chat-clean-invisible.sql): what each step takes is named in the file's header.
  c_space  constant text := '[\u0001-\u001F\u007F-\u009F\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u2800\u3000]';
  c_hidden constant text := '[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u206F\u3164'
                         || '\uFE00-\uFE0E\uFEFF\uFFA0\uFFF0-\uFFFC\U0001BCA0-\U0001BCA3\U0001D173-\U0001D17A\U000E0000-\U000E0FFF]';
  c_emoji  constant text := '\u00A9\u00AE\u203C\u2049\u2122\u2139\u2190-\u2BFF\u3030\u303D\u3297\u3299\U0001F000-\U0001FAFF';
  c_marks  constant text := '[\u0300-\u036F\u0483-\u0489\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7\u0610-\u061A\u064B-\u065F\u0670'
                         || '\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u0711\u0730-\u074A\u07A6-\u07B0\u07EB-\u07F3\u0E31\u0E34-\u0E3A'
                         || '\u0E47-\u0E4E\u0EB1\u0EB4-\u0EBC\u0EC8-\u0ECE\u0F71-\u0F84\u0F8D-\u0FBC\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF'
                         || '\u302A-\u302F\u3099\u309A\uFE20-\uFE2F\u08CA-\u08E1\u08E3-\u08FF\u1CD0-\u1CD2\u1CD4-\u1CE0\u1CE2-\u1CE8'
                         || '\uA66F\uA674-\uA67D\uA8E0-\uA8F1]';
  c_wide   constant text := '[\uFDFA\uFDFB\uFDFD\u2E3A\u2E3B\U00012000-\U0001254F]';
  v text := left(coalesce(p_body, ''), 4000);
begin
  v := regexp_replace(v, c_space, ' ', 'g');
  v := regexp_replace(v, c_hidden, '', 'g');
  -- before the marks are counted: a glyph that goes later would join the two stacks beside it (Security F1, 2026-12-18)
  v := regexp_replace(v, '(?<=' || c_wide || '.*)' || c_wide, '', 'g');
  -- the emoji variant: after an emoji, or inside a keycap (a digit, FE0F, 20E3); the joiner: between two emoji
  v := regexp_replace(v, '(?<![0-9#*' || c_emoji || '])\uFE0F|(?<=[0-9#*])\uFE0F(?!\u20E3)', '', 'g');
  v := regexp_replace(v, '(?<![\uFE0F' || c_emoji || '])\u200D|\u200D(?![' || c_emoji || '])', '', 'g');
  v := regexp_replace(v, '(' || c_marks || '{2})' || c_marks || '+', '\1', 'g');
  return btrim(regexp_replace(v, '\s+', ' ', 'g'));
end $fn$;
revoke all on function public.hr_chat_clean(text) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, nothing written ──
do $chk$
declare r record; v text;
begin
  for r in select * from (values
    ('a direction override',  U&'ab\202Ecd\202C\2066e\2069',               'abcde'),
    ('zero-width letters',    U&'a\200Bd\200Dm\2060i\FEFFn\00AD',          'admin'),
    ('only invisible',        U&'\200B\2800\3164\200E',                    ''),
    ('a tower of marks',      'Z' || repeat(U&'\0301', 40) || 'a',         U&'Z\0301\0301a'),
    ('marks split by a joiner', U&'Z\0301\0301\200D\0301\FE0F\0301a',      U&'Z\0301\0301a'),
    ('a tower split by wide glyphs', U&'\FDFD Z' || repeat(U&'\0301\0301\FDFD', 20) || 'a', U&'\FDFD Z\0301\0301a'),
    ('a tower of Vedic marks', U&'Z' || repeat(U&'\1CD0', 40) || repeat(U&'\A8E0', 40), U&'Z\1CD0\1CD0'),
    ('a wide flood',          U&'hi \FDFD \FDFD\FDFD there',               U&'hi \FDFD there'),
    ('Portuguese',            U&'N\00E3o, cora\00E7\00E3o \00E0 m\00E3o',  U&'N\00E3o, cora\00E7\00E3o \00E0 m\00E3o'),
    ('Polish',                U&'Za\017C\00F3\0142\0107 g\0119\015Bl\0105 ja\017A\0144', U&'Za\017C\00F3\0142\0107 g\0119\015Bl\0105 ja\017A\0144'),
    ('a decomposed accent',   U&'a\0303o c\0327a\0303o',                   U&'a\0303o c\0327a\0303o'),
    ('a family and a heart',  U&'\+01F468\200D\+01F469\200D\+01F467 \2764\FE0F\200D\+01F525', U&'\+01F468\200D\+01F469\200D\+01F467 \2764\FE0F\200D\+01F525'),
    ('a keycap, a flag, a skin tone', U&'1\FE0F\20E3 \+01F1F5\+01F1F1 \+01F44D\+01F3FD', U&'1\FE0F\20E3 \+01F1F5\+01F1F1 \+01F44D\+01F3FD'),
    ('an item link',          '  buy   [[item:copper_ore]] ',              'buy [[item:copper_ore]]')
  ) t(what, body, want) loop
    v := public.hr_chat_clean(r.body);
    if v is distinct from r.want then raise exception 'chat-invisible §4: % cleaned to "%"', r.what, v; end if;
    if public.hr_chat_clean(v) is distinct from v then raise exception 'chat-invisible §4: % is not clean after one pass', r.what; end if;
  end loop;
  if public.hr_chat_body_fault(public.hr_chat_clean(U&'\200B\2060')) is distinct from 'empty' then
    raise exception 'chat-invisible §4: an invisible line is not refused empty'; end if;
  if public.hr_chat_body_fault(public.hr_chat_clean(repeat('a', 5000))) is distinct from 'too_long' then
    raise exception 'chat-invisible §4: an overlong line is not refused too_long'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'chat-invisible: invisible characters, towers of marks and wide floods go; accents and emoji stay';
end $chk$;
