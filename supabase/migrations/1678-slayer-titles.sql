-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1678-slayer-titles.sql — THE BESTIARY'S SLAYER TITLES, IN THE ENVELOPE ONLY ONCE THEY ARE HELD (owner, 2026-12-22: "all 3
-- approved", the Bestiary's kill rewards; looks alone, no combat power).
--
-- STATUS: supabase/migration-notes/1678-slayer-titles.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-228, with 1677.
-- ORDER: right after 1677-slayer-titles-catalogue.generated.sql (the rows, and hr_titles.slayer).
--
-- WHAT IT DOES. 1677 adds one title a creature (99 today), each at price 0 for the kills of the Bestiary's Slayer rank. hr_titles_view put every
--   catalogue row in every envelope with a count of its kills: 99 more rows and 99 more counts a read. RESTATED, it leaves out a Slayer title
--   this hero doesn't hold, sends a held one with the kills it took (no count: it is held), and says the titles exist (`slayer: true`), so the
--   Bestiary, which has the kills already (hr_hunt_log, 1647), can offer the claim.
-- WHAT IT DOESN'T. No verb is written or restated. A claim is hr_title_buy as it stands: the row's price (0), the hero's own server-counted kills,
--   its lock, its key, one journal row, title_owned the second time. The browser's belief that a rank is reached moves nothing.
-- COST: the same one statement a section, and no kill count for a Slayer title. The join reads hr_titles whole (106 rows, one page or two).
-- EDGE: none. CLIENT: either order; an old client ignores `slayer` and draws a held title from its words.
-- REVERSIBLE: THE ROWS FIRST. Re-apply 2027-03-25-title-names-catalogue.generated.sql, then, only if wanted, the old hr_titles_view (this apply's
--   snapshot, or 2027-02-28-titles.sql). NEVER the view alone, which is all tools/rollback.local.mjs functions does: the old view sends all 106 rows
--   in every envelope.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN ──
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_titles' and column_name = 'slayer') then
    raise exception 'PRECONDITION: apply 1677-slayer-titles-catalogue.generated.sql first'; end if;
  v_md5 := md5(regexp_replace(pg_get_functiondef('public.hr_titles_view(uuid,integer)'::regprocedure), '[[:space:]]+', ' ', 'g'));
  if v_md5 is distinct from 'ae9121e3e43161eacd6904d2952f5f0f' and v_md5 is distinct from '3ad9af54683d6b92c54e716ca1f37e71' then
    raise exception 'PIN: hr_titles_view is neither its live pre-image nor this file''s image: md5 % - another file moved it', v_md5; end if;
end $mig$;

-- ── §1 THE SECTION ──
create or replace function public.hr_titles_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- SLAYER-TITLES (1678-slayer-titles.sql): a Slayer title is sent once it is held, with the kills it took; `slayer` says the catalogue has them.
  return (select jsonb_build_object(
            'worn', (select h.title_id from public.player_titles h join public.hr_titles c on c.title_id = h.title_id
                      where h.user_id = p_user and h.slot = p_slot and h.worn),
            'slayer', exists (select 1 from public.hr_titles s where s.slayer),
            'rows', coalesce(jsonb_agg(jsonb_build_object('id', t.title_id, 'words', t.words, 'price', t.price, 'kills', t.kills,
                      'have', case when t.slayer then t.kills else public.hr_title_kills(p_user, p_slot, t.monsters) end,
                      'held', h.title_id is not null, 'worn', coalesce(h.worn, false)) order by t.ord), '[]'::jsonb))
            from public.hr_titles t
            left join public.player_titles h on h.user_id = p_user and h.slot = p_slot and h.title_id = t.title_id
           where not t.slayer or h.title_id is not null);
end $fn$;
revoke execute on function public.hr_titles_view(uuid, int) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (executed, rolled back with the apply on a failure; every probe row is rolled back) ──
do $chk$
declare v jsonb; v_nobody constant uuid := '00000000-0000-4000-8000-000000001678'; v_slayer int; v_plain int;
begin
  select count(*) filter (where slayer), count(*) filter (where not slayer) into v_slayer, v_plain from public.hr_titles;
  if v_slayer = 0 or v_plain = 0 then raise exception 'slayer-titles §4: the catalogue holds % Slayer titles and % others', v_slayer, v_plain; end if;
  if exists (select 1 from public.hr_titles where slayer and (price <> 0 or cardinality(monsters) <> 1 or title_id <> 'slayer_' || monsters[1] or kills < 100)) then
    raise exception 'slayer-titles §4: a Slayer title is not one creature''s, at no price, for its rank''s kills'; end if;
  v := public.hr_titles_view(v_nobody, 0);
  if (v->>'slayer') is distinct from 'true' then raise exception 'slayer-titles §4: the section does not say the titles exist: %', v; end if;
  if jsonb_array_length(v->'rows') <> v_plain then raise exception 'slayer-titles §4: a hero holding nothing is sent % rows, not %', jsonb_array_length(v->'rows'), v_plain; end if;
  if exists (select 1 from jsonb_array_elements(v->'rows') r where r->>'id' like 'slayer\_%') then raise exception 'slayer-titles §4: a Slayer title nobody holds is sent'; end if;
  if has_function_privilege('authenticated', 'public.hr_titles_view(uuid,integer)', 'execute') or has_function_privilege('anon', 'public.hr_titles_view(uuid,integer)', 'execute') then
    raise exception 'slayer-titles §4: a client role may call hr_titles_view'; end if;
end $chk$;

-- ...and a title earned, claimed and worn by a probe hero, sent to that hero alone (Security S-228, 2026-12-23)
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000167801'; v_o constant uuid := '000000c0-0000-4000-a000-000000167802';
  v_t public.hr_titles%rowtype; v jsonb; v_r jsonb; v_plain int;
begin
  select * into v_t from public.hr_titles where slayer order by ord limit 1;
  select count(*) into v_plain from public.hr_titles where not slayer;
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'slayer-titles §4 probe'), (v_o, 'slayer-titles §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    v := public.hr_create_character(0); if coalesce(v->>'ok', '') <> 'true' then raise exception 'slayer-titles §4: the other hero was refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0); if coalesce(v->>'ok', '') <> 'true' then raise exception 'slayer-titles §4: the probe hero was refused: %', v; end if;
    -- one kill short: refused, and not sent
    insert into public.player_progress (user_id, slot, kind, key, period_key, value, updated_at)
      values (v_u, 0, 'stat', 'ev:kill_monster:' || v_t.monsters[1], '', v_t.kills - 1, now());
    v := public.hr_title_buy(0, v_t.title_id, 0, gen_random_uuid());
    if v->>'error' is distinct from 'title_kills' then raise exception 'slayer-titles §4: one kill short answered %', v; end if;
    -- earned: claimed, sent once with its own kills, held and not worn; then worn; the other hero is sent none
    update public.player_progress set value = v_t.kills + 5 where user_id = v_u and slot = 0 and kind = 'stat' and key = 'ev:kill_monster:' || v_t.monsters[1] and period_key = '';
    v := public.hr_title_buy(0, v_t.title_id, 0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'slayer-titles §4: the claim answered %', v; end if;
    v := public.hr_title_wear(0, v_t.title_id, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'slayer-titles §4: wearing it answered %', v; end if;
    v := public.hr_state_of(v_u, 0)->'titles';
    select r into v_r from jsonb_array_elements(v->'rows') r where r->>'id' = v_t.title_id;
    if jsonb_array_length(v->'rows') <> v_plain + 1 or v->>'worn' is distinct from v_t.title_id
       or v_r is distinct from jsonb_build_object('id', v_t.title_id, 'words', v_t.words, 'price', 0, 'kills', v_t.kills, 'have', v_t.kills, 'held', true, 'worn', true) then
      raise exception 'slayer-titles §4: a held Slayer title reads % in %', v_r, v; end if;
    v := public.hr_titles_view(v_u, 1);   -- the same account's next slot
    if jsonb_array_length(v->'rows') <> v_plain or v->'worn' is distinct from 'null'::jsonb then raise exception 'slayer-titles §4: the account''s other hero is sent %', v; end if;
    v := public.hr_state_of(v_o, 0)->'titles';
    if jsonb_array_length(v->'rows') <> v_plain or v->'worn' is distinct from 'null'::jsonb then raise exception 'slayer-titles §4: another account''s hero is sent %', v; end if;
    raise exception using errcode = 'HR978', message = 'slayer-titles §4 complete - rolling back';
  exception when sqlstate 'HR978' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) or exists (select 1 from public.player_titles where user_id in (v_u, v_o)) then raise exception 'slayer-titles §4: LEAKED a probe row'; end if;
end $chk$;
