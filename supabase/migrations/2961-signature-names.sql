-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2961-signature-names.sql — A SIGNATURE WON FROM THE CLAN BOSS IS NAMED AS ITSELF IN THE CLAN'S CHAT
--
-- STATUS: supabase/migration-notes/2961-signature-names.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 2785 (hr_clan_boss_resolve, the body it splices).
--        After 2868 and 2870 too, whose seven new Signatures it names: the Bellowsmouth Wand, and the Chain Scythe's, the Javelin's and the Grimoire's six
--        (they had files of their own, 2993 and 3092, until those lists moved before this one; its §3 refuses a Signature that drops with no name).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-387.
--
-- ── WHY ─────────────────────────────────────────────────────────────────────
-- The clan's line named every piece by its base item, so Bannerman's Pavise was announced as a Coppercap Shield. The server held no Signature's name.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
--   hr_signature_names     one row a Signature: its name, src/data/signatures.js's own (tests/clan-boss-db.mjs CB-NAMES holds the two equal). A later
--                          Signature whose drop is staged before this file is named here (2868's Bellowsmouth Wand); one after it adds its row in its own migration; until it does, the line names its base item, as before.
--   hr_clan_boss_resolve   the line of a won Signature says that name. Rare and Very Rare pieces keep their item's.
-- EXPLOIT SURFACE: none added. A catalogue of public names, RLS on, no policy, no grant to any client role. Who wins what does not change.
-- LOCKS, EDGE, CLIENT: none.
-- REVERSIBLE: put the old line back (§2 holds both), drop the table.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE NAMES ──
do $mig$
begin
  if to_regprocedure('public.hr_clan_boss_resolve(uuid)') is null then raise exception 'PRECONDITION: 2785 first (the Clan Boss)'; end if;
end $mig$;
create table if not exists public.hr_signature_names (
  signature_id text primary key check (signature_id ~ '^[a-z0-9_]{1,64}$'),
  name         text not null check (char_length(name) between 1 and 60)
);
alter table public.hr_signature_names enable row level security;
revoke all on public.hr_signature_names from public, anon, authenticated, service_role;
comment on table public.hr_signature_names is '2961-signature-names.sql: each Signature''s name (src/data/signatures.js), for the lines the server writes. No client reads it.';
insert into public.hr_signature_names (signature_id, name) values
  ('bannermans_pavise', 'Bannerman''s Pavise'),
  ('bargemans_pole', 'Bargeman''s Pole'),
  ('barrow_knights_blade', 'Barrow Knight''s Blade'),
  ('bellowsmouth_wand', 'Bellowsmouth Wand'),
  ('brewers_apron', 'Brewer''s Apron'),
  ('brood_bracers', 'Brood Bracers'),
  ('bulls_tooth', 'Bull''s Tooth'),
  ('burnmasters_tally', 'Burnmaster''s Tally'),
  ('cairn_belt', 'Cairn Belt'),
  ('catacomb_shroud', 'Catacomb Shroud'),
  ('charred_sabre', 'Charred Saber'),
  ('coal_runners_bow', 'Coal Runner''s Bow'),
  ('convoy_bell', 'Convoy Bell'),
  ('drovers_hat', 'Drover''s Hat'),
  ('drowned_signet', 'Drowned Signet'),
  ('ferry_pennies', 'Ferry Pennies'),
  ('fledgling_claw', 'Fledgling Claw'),
  ('fleshers_strop', 'Flesher''s Strop'),
  ('floodwater_hatchets', 'Floodwater Hatchets'),
  ('gatekeepers_answer', 'The Gatekeeper''s Answer'),
  ('gatekeepers_plate', 'Gatekeeper''s Plate'),
  ('grave_guards_mail', 'Grave Guard''s Mail'),
  ('grave_lantern', 'Grave Lantern'),
  ('greened_bracers', 'Greened Bracers'),
  ('hags_long_list', 'The Hag''s Long List'),
  ('hall_fire_wand', 'Hall Fire Wand'),
  ('hearth_masons_cloak', 'Hearth Mason''s Cloak'),
  ('hobbs_come_along', 'Hobb''s Come-Along'),
  ('klappas_club', 'Klappa''s Klub'),
  ('kobold_idol', 'Kobold Idol'),
  ('lamplighters_robe', 'Lamplighter''s Robe'),
  ('lead_rein', 'Lead Rein'),
  ('ledgehide_breeches', 'Ledgehide Breeches'),
  ('ledger_ring', 'Ledger Ring'),
  ('lock_keepers_chain', 'Lock-Keeper''s Chain'),
  ('lurchers_collar', 'Ash Wolf''s Fang'),
  ('lychgate_leggings', 'Lychgate Leggings'),
  ('next_of_kin', 'Next of Kin'),
  ('night_carters_boots', 'Night Carter''s Boots'),
  ('old_splinter', 'The Old Splinter'),
  ('ossuary_helm', 'Ossuary Helm'),
  ('pikemans_gauntlets', 'Pikeman''s Gauntlets'),
  ('provosts_longbow', 'Provost''s Longbow'),
  ('pyre_priests_hood', 'Pyre Priest''s Hood'),
  ('quarry_chain', 'Quarry Chain'),
  ('riverstone_earrings', 'Riverstone Earrings'),
  ('sallows_wreath', 'Sallow''s Wreath'),
  ('sergeants_sash', 'Sergeant''s Cape'),
  ('slake_waders', 'Slake Waders'),
  ('sowers_regret', 'Sower''s Regret'),
  ('stable_trolls_maul', 'Stable Troll''s Maul'),
  ('stokers_ring', 'Stoker''s Ring'),
  ('teamsters_mitts', 'Teamster''s Mitts'),
  ('the_cellar_key', 'The Cellar Key'),
  ('the_cold_candle', 'The Cold Candle'),
  ('the_wood_book', 'The Wood Book'),
  ('throwers_ring', 'Thrower''s Ring'),
  ('troll_pickers_hooks', 'Troll Picker''s Hooks'),
  ('vault_leech_ring', 'Vault Leech Ring'),
  ('wyvern_barb_crossbow', 'Wyvern Barb Crossbow')
  on conflict (signature_id) do update set name = excluded.name;

-- ── §2 THE LINE, one splice, md5 pinned before and after ──
do $mig$
declare
  c_was constant text := $o$'won ' || coalesce((select i.name from public.hr_items i where i.item_id = s.base), 'a piece')$o$;
  c_now constant text := $n$'won ' || coalesce((select g.name from public.hr_signature_names g where g.signature_id = s.signature_id), (select i.name from public.hr_items i where i.item_id = s.base), 'a piece')$n$;
  v_def text; v_md5 text;
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = 'public.hr_clan_boss_resolve(uuid)'::regprocedure;
  if v_md5 = '02119eb24bedcd7323137649e6eace64' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from '6ba144b05088c485f2c9bcf3068e511f' then raise exception 'SIGNATURE-NAMES: hr_clan_boss_resolve is not the body this file edits (md5 %); re-derive', v_md5; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) <> length(c_was) then raise exception 'SIGNATURE-NAMES: hr_clan_boss_resolve does not hold its line exactly once'; end if;
  execute replace(v_def, c_was, c_now);
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_clan_boss_resolve(uuid)'::regprocedure;
  if v_md5 is distinct from '02119eb24bedcd7323137649e6eace64' then raise exception 'SIGNATURE-NAMES: hr_clan_boss_resolve came out as %, not the body reviewed', v_md5; end if;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED ──
-- Every Signature the Clan Boss can lay out has a name that is not its base item's, unless that item is the Signature's own (Klappa's Klub); no client role reads the table or executes the resolve.
do $chk$
declare v_role text; v_n int; v_id text;
begin
  select count(*), min(d.signature_id) into v_n, v_id from public.hr_signature_drops d
    left join public.hr_signature_names g on g.signature_id = d.signature_id
   where g.name is null or exists (select 1 from public.hr_items i where i.item_id = d.base and i.item_id <> d.signature_id and i.name = g.name);
  if v_n > 0 then raise exception 'signature-names §3: % Signature(s) without a name of their own, % first', v_n, v_id; end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_signature_names', 'select') or has_table_privilege(v_role, 'public.hr_signature_names', 'insert')
       or has_function_privilege(v_role, 'public.hr_clan_boss_resolve(uuid)', 'execute') then raise exception 'signature-names §3: % reaches the names or the resolve', v_role; end if;
  end loop;
end $chk$;
