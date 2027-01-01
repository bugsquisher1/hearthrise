-- supabase/current/hr_chat_clean.sql: hr_chat_clean AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_chat_clean

CREATE OR REPLACE FUNCTION public.hr_chat_clean(p_body text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
  -- TEXT-COST (2121-text-cost.sql): the line keeps its first and no other, read once: all of it up to that one, then the rest without any
  v := left(v, regexp_instr(v, c_wide)) || regexp_replace(substr(v, regexp_instr(v, c_wide) + 1), c_wide, '', 'g');
  -- the emoji variant: after an emoji, or inside a keycap (a digit, FE0F, 20E3); the joiner: between two emoji
  v := regexp_replace(v, '(?<![0-9#*' || c_emoji || '])\uFE0F|(?<=[0-9#*])\uFE0F(?!\u20E3)', '', 'g');
  v := regexp_replace(v, '(?<![\uFE0F' || c_emoji || '])\u200D|\u200D(?![' || c_emoji || '])', '', 'g');
  v := regexp_replace(v, '(' || c_marks || '{2})' || c_marks || '+', '\1', 'g');
  return btrim(regexp_replace(v, '\s+', ' ', 'g'));
end $function$;
