-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1825-tell-lamplighters-wand.sql — THE PLAYER IS TOLD THAT THE WAND IS BACK
--
-- STATUS: supabase/migration-notes/1825-tell-lamplighters-wand.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-268.
-- ORDER: after 1824-return-lamplighters-wand.sql is applied and its wand is seen in Storage. On its own otherwise.
--
-- WHO SAID SO: the owner, 2026-12-23: "let him know", and then, shown these words and asked whether they may go from the hero Tyler, "Send it from Tyler".
-- WHAT IT DOES: one private message from the owner's hero Tyler to the account 1824 gave the wand to, sent by the game's own verb for it (hr_whisper_send), so
--   its rules, its push and its place in both players' Chat are a typed message's. Nothing else is written.
-- WHY FROM A HERO: the game has no notice for one player. The Game Master's word goes to everyone, and that account can whisper to nobody (2027-03-13-gm-tools.sql).
-- NOT BEFORE THE WAND: without 1824's journal row there is nobody to tell, and the file does nothing (the replay, a copy). While that row stands and the
--   message is refused (the player takes no whispers, is blocked, or there is no hero Tyler), the file fails and says why: then the owner tells the player.
-- ONCE: the message carries one fixed key, and the verb answers a key it has seen with the line it made (1122-whisper-key.sql).
-- WHEN IT IS READ: a player reads the last day's private messages at sign-in; from 1797-private-messages-kept.sql on, 30 days' while unanswered.
-- UNDO: none. A message sent is sent.
-- ════════════════════════════════════════════════════════════════════════
do $tell$
declare
  c_key constant uuid := '18250000-0000-4000-a000-000000655844';
  c_body constant text := 'On December 20, a bug in Sell Spare Gear sold your Lamplighter''s Wand for 57 gp. The wand is back in your Storage, and the 57 gp is yours to keep. Sorry about that!';
  v_to uuid; v_from uuid; v_slot integer; v_sub text := current_setting('request.jwt.claim.sub', true); v_all text := current_setting('request.jwt.claims', true); v jsonb;
begin
  select l.user_id into v_to from public.player_ledger l where l.intent = 'item_return:655844:lamplighters_wand' and l.kind = 'admin';
  if v_to is null then raise notice 'item_return: no wand was returned here, nobody to tell'; return; end if;
  select n.user_id, n.slot into v_from, v_slot from public.character_names n where n.name = 'Tyler';
  if v_from is null then raise exception 'item_return: no hero Tyler, the message was not sent'; end if;

  perform set_config('request.jwt.claim.sub', v_from::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', v_from, 'role', 'authenticated')::text, true);
  v := public.hr_whisper_send(v_slot, v_to::text, c_body, c_key);
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_all, ''), true);
  if v->>'ok' is distinct from 'true' then raise exception 'item_return: the message was refused (%), not sent', v->>'error'; end if;
  if (select count(*) from public.chat_whispers w where w.from_id = v_from and w.to_id = v_to and w.body = c_body) <> 1 then
    raise exception 'item_return: the message is not there once, nothing kept'; end if;
  raise notice 'item_return: % told', case when v ? 'replayed' then 'already' else 'the player is' end;
end $tell$;
