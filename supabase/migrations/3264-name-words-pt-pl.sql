-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3264-name-words-pt-pl.sql — A HERO, ACCOUNT OR CLAN NAME IS NO PORTUGUESE OR POLISH SWEAR WORD
--
-- STATUS: supabase/migration-notes/3264-name-words-pt-pl.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. (99, the 50-party audit, 2026-12-27) hr_name_blocklist (2026-10-11-name-moderation.sql) holds English words alone, and the game is offered in Portuguese
--   and Polish. The chat's own filter has both (src/data/clean-words.js).
-- THE RULE. Rows only. `substring` for a word no plain word holds; `exact` with kind `slur` for one that hides in a plain word (puta in disputa and computador,
--   viado in desviado, porra in porrada): that pair is matched one word of the name at a time (hr_name_blocked), so "Filho da Puta" is refused and Disputa is not.
--   putaria is one of them: it hides in disputaria and computaria.
-- WHERE IT IS ASKED: names (hr_name_blocked), and every surface that reads the same list: chat lines are starred and the leaderboards' names are held to it.
-- NOT RENAMED: a name already taken stands (hr_name_blocked is asked when a name is chosen).
-- SECURITY: no verb, body, grant or table.
-- REVERSIBLE: delete these stems.
-- ════════════════════════════════════════════════════════════════════════

insert into public.hr_name_blocklist (stem, kind, match) values
  -- Portuguese
  ('caralho','obscene','substring'), ('buceta','obscene','substring'), ('boceta','obscene','substring'), ('punhet','obscene','substring'),
  ('arrombad','obscene','substring'), ('cuzao','obscene','substring'), ('fodase','obscene','substring'), ('viadinho','slur','substring'),
  ('filhodaputa','obscene','substring'), ('xoxota','obscene','substring'), ('xereca','obscene','substring'),
  ('estupr','obscene','substring'),
  ('puta','slur','exact'), ('putaria','slur','exact'), ('puto','slur','exact'), ('porra','slur','exact'), ('merda','slur','exact'), ('foder','slur','exact'), ('viado','slur','exact'),
  ('bicha','slur','exact'), ('piroca','slur','exact'), ('vadia','slur','exact'), ('fdp','slur','exact'),
  -- Polish
  ('kurwa','obscene','substring'), ('kurwy','obscene','substring'), ('skurw','obscene','substring'), ('chuj','obscene','substring'), ('pizd','obscene','substring'),
  ('pierdol','obscene','substring'), ('pierdal','obscene','substring'), ('jebac','obscene','substring'), ('jeban','obscene','substring'), ('pojeb','obscene','substring'),
  ('zjeb','obscene','substring'), ('dziwk','obscene','substring'), ('czarnuch','slur','substring'),
  ('huj','slur','exact'), ('cipa','slur','exact'), ('cipka','slur','exact'), ('ciota','slur','exact'), ('cwel','slur','exact'), ('kutas','slur','exact'),
  ('gowno','slur','exact'), ('dupa','slur','exact')
on conflict (stem) do update set kind = excluded.kind, match = excluded.match;

-- ── §4 SELF-CHECK ── (played: tests/name-moderation.mjs C1)
do $check$
declare v_s text;
begin
  foreach v_s in array array['Kurwa', 'KurwaMac', 'k u r w a', 'Chuj', 'Pizda', 'Jebac', 'Pierdole', 'Spierdalaj', 'Skurwysyn', 'Cipa', 'Caralho', 'C4ralho', 'Puta', 'Putas',
                             'Filho da Puta', 'FilhoDaPuta', 'Buceta', 'Viado', 'Porra', 'Putaria', 'Foda-se'] loop
    if not public.hr_name_blocked(v_s) then raise exception 'NAME-WORDS §4: % passes', v_s; end if;
  end loop;
  foreach v_s in array array['Reputacao', 'Disputa', 'Disputaria', 'Computaria', 'Computador', 'Deputado', 'Desviado', 'Porrada', 'Aldric', 'Dupahar', 'Ciotat', 'Bichano', 'Pizarro', 'Vadim', 'Maciek', 'Kazimierz',
                             'Wojciech', 'Joao', 'Kurt', 'Cipriano', 'Putin', 'Merdania', 'Raccoon', 'Scunthorpe'] loop
    if public.hr_name_blocked(v_s) then raise exception 'NAME-WORDS §4: the plain name % is refused', v_s; end if;
  end loop;
end $check$;
