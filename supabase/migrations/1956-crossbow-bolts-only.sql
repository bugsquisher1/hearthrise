-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1956-crossbow-bolts-only.sql — A CROSSBOW FIRES BOLTS ONLY: THE SERVER'S HALF, AND THE BOLTS FOR HEROES WHO NEED THEM
--   (lane/crossbow-bolts; Tyler 2026-12-23, asked whether crossbows should keep firing arrows: "no they should fire bolts only").
--
-- STATUS: supabase/migration-notes/1956-crossbow-bolts-only.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1950-1955 (the bolts' own rows; §0 refuses without them).
-- EDGE-ORDER: before. The engine that enforces the rule deploys AFTER this file: the engine it replaces already fires bolts from a
--   crossbow (Iron Bolts; the others came with 1950). Between 1931 (the new world shape) and that deploy no hunt is played at all.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHAT
--   hr_shot_arm(item) -> text      NEW, internal: the weapon's shot: 'bow' (ranged, two-handed), 'crossbow' (ranged, one hand), else null.
--                                  hunt-roles.js shotArmOf, one rule.
--   hr_hunt_ammo_use               each shot's `arm` (items.js firedBy), and the six new bolts.
--   hr_hunt_restock_items          a hunt tops up a shot only for the weapon that looses it.
--   hr_hunt_equip                  a bow never becomes a crossbow in a hunt, nor back: hunt_weapon_type {wears: bow|crossbow}. Ammo cannot change
--                                  mid-hunt, so the swap would leave the hero with nothing to fire.
-- THE HEROES (§3), once:
--   a hero who fights with a crossbow and wears arrows wears the same rung's bolts instead, and the arrows of that kind in its bag become as
--     many bolts (every paid arrow in the bag when it has no bow but the Practice Bow every hero is given: none in its bag, its hand or in Storage, no Rare one free on the account). Storage is not touched: it may feed another hero's bow.
--   in a hunt the bolts go on at once, from its last save on, and what it needs in its hunt bag with them: the engine that follows plays all the time
--     the hunt still owes, and would play it with nothing to fire. (A player's own change waits for the seed horizon so that no death already
--     shown can be dodged; nobody presses this one.) As many bolts as that bag has arrows left, the worn one among them, ONCE A HERO; those arrows come home with
--     the hunt. One already paid so, on Bronze Arrows, or down to its last arrow gets 2 free Bronze Bolts (one worn, one in the bag keeps it loaded).
--     A FULL HUNT BAG gives up a used-up line first (the arrows' own before another). With all ten in use the arrows themselves become the bolts, a
--     last arrow or the free rung goes home for a Bronze Bolt, and with no arrow line at all the store goes on selling the worn kind.
--   a saved setup of a crossbow and arrows names the bolts, or the free ones when the hero holds none of that rung.
--   every hero with Bronze Arrows, a crossbow or a setup that names one gets the 50 free Bronze Bolts a new hero starts with (worth 0 gold).
--   Bars are not touched: a slot that names an arrow is skipped by a crossbow and marked on the bar.
--
-- LOCKS: hr_hunt_lock a hero (the lock its settle, hr_apply and every hunt verb take), in (user, slot) order.
-- APPLY TWICE: right after 1955; deploy the engine at once; apply once more when no hunt is behind any longer (about 10 minutes later) and before
--   1980. The second apply catches who changed gear between, or came home from a hunt with arrows still on.
-- IDEMPOTENT: a second apply finds only heroes who put arrows back on a crossbow. In town theirs change one for one; in a hunt they are never paid twice.
-- JOURNAL: player_ledger kind 'admin', intent 'crossbow_bolts', one row an item moved.
-- EXPLOIT SURFACE DELTA: none. No client grant, no verb, no price. The one value created is a hunting hero's bolts, once a hero, never more than its hunt bag
--   held arrows; and one worn bolt an apply for a hero whose ten lines hold no arrow (the store feeds it).
-- REVERSIBLE: re-apply hr_hunt_ammo_use and hr_hunt_restock_items from 1176-hunt-restock-storage.sql and hr_hunt_equip from
--   1490-hunt-equip-pieces.sql; the bolts given stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_md5 text; v_r record;
begin
  if (select count(*) from public.hr_items where item_id in ('bronze_bolts', 'iron_bolts', 'steel_bolts', 'mithril_bolts', 'rune_bolts', 'emberhead_bolts', 'dawnpoint_bolts')) <> 7
     or (select count(*) from public.hr_hunt_supplies where item_id in ('bronze_bolts', 'iron_bolts', 'steel_bolts', 'mithril_bolts', 'rune_bolts', 'emberhead_bolts', 'dawnpoint_bolts')) <> 7 then
    raise exception 'PRECONDITION: apply 1950-1955 crossbow-bolts first (a bolt is not catalogued)'; end if;
  -- each body this file writes is the chain's before it or EXACTLY this file's own after it: a later file's change to one is never undone by a re-apply
  for v_r in select * from (values
      ('public.hr_shot_arm(text)', null, 'dc197b673146236d37eac9131efe58e1'),
      ('public.hr_hunt_ammo_use()', '940f0f0fde7e2c958cf2fb825cf47aeb', '5dc8f083cb36d4b4ec5078de07a0d533'),
      ('public.hr_hunt_restock_items(uuid,integer,jsonb)', 'd4240a5b58a7e161342ff8c80c4fdfac', '532cf9028c36a331d7984c168d0b377d'),
      ('public.hr_hunt_equip(integer,jsonb,uuid)', '982ad73c0bdf5e33270952071e4f9c03', 'a6b41e260b0053b286cc4d5e3f0f9479')) x (fn, before, after) loop
    v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = to_regprocedure(v_r.fn));
    if v_md5 is distinct from v_r.before and v_md5 is distinct from v_r.after then
      raise exception 'PIN: % is neither the chain''s image nor this file''s own: md5 % - another file moved it; re-derive this restatement', v_r.fn, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE RULE ──────────────────────────────────────────────────────────────
create or replace function public.hr_shot_arm(p_item text)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- CROSSBOW-BOLTS (1956-crossbow-bolts-only.sql): src/data/hunt-roles.js shotArmOf, one rule: a two-handed ranged weapon is a bow, a one-handed
  -- one a crossbow; anything else looses no shot of its own. hr_hunt_weapons calls a crossbow 'ranged' today and 'crossbow' once the weapon
  -- abilities join (1931-): both read the same here.
  select case when i.two_handed then 'bow' else 'crossbow' end
    from public.hr_hunt_weapons w join public.hr_items i on i.item_id = w.item_id
   where w.item_id = p_item and w.weapon_type in ('ranged', 'bow', 'crossbow')
$fn$;
revoke execute on function public.hr_shot_arm(text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.hr_hunt_ammo_use()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql; the Security review of S-81, row 4): item -> how the engine spends it, by src/data.
  --   by 'hone'   a whetstone worn in the ammo slot, worn by the hero's swing clock whatever the weapon (ammo.js honeOf: reqSkill melee and
  --               ammoPerShot over 0; member.js wear)
  --   by 'shot'   loosed one unit a shot, by a role in `roles` and no other (hunt-roles.js shootsItem; payBasic and suppliesFor take one
  --               unit a shot, none of the free rung)
  --   ppm         items.js ammoPerShot in millionths (a Coarse Whetstone 20,000: one stone every fiftieth swing; an arrow 1,000,000; the
  --               free rung, Bronze Arrows, 0: it never depletes)
  -- A rune is neither (a spell casts it, at the spell's cooldown: hr_hunt_restock_items); an item missing here is never carried by a start.
  -- The literal is src/data's: tests/hunt-restock-storage.mjs RS-DATA holds the chain's end to it, `--print` writes the block.
  -- CROSSBOW-BOLTS (1956-crossbow-bolts-only.sql): `arm` is the weapon that looses it (items.js firedBy): an arrow the bow, a bolt the crossbow.
  -- ⟦ammo-use⟧
  select '{"bronze_arrows":{"by":"shot","ppm":0,"roles":["ranger"],"arm":"bow"},"bronze_bolts":{"by":"shot","ppm":0,"roles":["ranger"],"arm":"crossbow"},"coarse_whetstone":{"by":"hone","ppm":20000},"dawn_whetstone":{"by":"hone","ppm":20000},"dawnpoint_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"bow"},"dawnpoint_bolts":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"crossbow"},"ember_whetstone":{"by":"hone","ppm":20000},"emberhead_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"bow"},"emberhead_bolts":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"crossbow"},"iron_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"bow"},"iron_bolts":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"crossbow"},"iron_whetstone":{"by":"hone","ppm":20000},"mithril_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"bow"},"mithril_bolts":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"crossbow"},"mithril_whetstone":{"by":"hone","ppm":20000},"rune_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"bow"},"rune_bolts":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"crossbow"},"rune_whetstone":{"by":"hone","ppm":20000},"steel_arrows":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"bow"},"steel_bolts":{"by":"shot","ppm":1000000,"roles":["ranger"],"arm":"crossbow"},"steel_whetstone":{"by":"hone","ppm":20000}}'::jsonb
  -- ⟦/ammo-use⟧
$function$;
revoke execute on function public.hr_hunt_ammo_use() from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.hr_hunt_restock_items(p_uid uuid, p_slot integer, p_held jsonb)
 RETURNS TABLE(item_id text, per_hour bigint)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): every own hunt supply the bar this hero runs spends from carried stock, as the engine
-- spends it (the bar as hr_hunt_settings_view projects it: the stored slots, the role's default spells, a new hero's start bar; each rune
-- spell's supply normalized by hr_hunt_rune_supply), with per_hour: the most of it that bar can spend in an hour by the server's data
-- (null for food and drink, whose marks are the consumable lane's). Its enabled food and drink slots' own items; for each enabled rune spell
-- of the worn discipline, of its TICKED runes the hero can cast (hr_hunt_rune_spells' version level <= its level in the spell's skill), the
-- highest that the hunt (p_held: item -> qty) or Storage holds (a tie to the lower id: abilities.js runeFor), one a cast. THE SHOT (the
-- Security review of S-81, row 4): the worn ammo (the basic's) and its attack slots' ammo ('loaded': the worn) ONLY when the hero's role
-- looses it (hr_hunt_ammo_use's roles: a sword's worn arrows are no shot), a paid one a swing and each shot cast's ammo, the free rung
-- none. THE HONE: the worn whetstone, its wear a swing, whatever the weapon. A cast counts at most once a cooldown and a lane step. A store
-- row is never an own item (hr_hunt_supplies holds none); nor is a worn rune (a spell casts it, never the basic: member.js combatWorn).
declare
  c_hour   constant bigint := 3600000;
  v_view   jsonb := public.hr_hunt_settings_view(p_uid, p_slot);
  v_spells jsonb := public.hr_hunt_rune_spells();
  v_use    jsonb := public.hr_hunt_ammo_use();
  v_tick   bigint := public.hr_hunt_limit('swing_interval_ms');
  v_disc   text;
  v_role   text;
  v_arm    text;
  v_held   jsonb := case when jsonb_typeof(p_held) = 'object' then p_held else '{}'::jsonb end;
begin
  if coalesce(v_tick, 0) <= 0 then return; end if;
  v_disc := v_view->>'discipline';
  v_role := v_view->>'role';
  -- CROSSBOW-BOLTS (1956-crossbow-bolts-only.sql): the shot's own arm (hunt-roles.js shotArmOf): a crossbow looses bolts only, a bow arrows only
  v_arm := public.hr_shot_arm((select pe.item_id from public.player_equipment pe where pe.user_id = p_uid and pe.slot = p_slot and pe.equip_slot = 'weapon'));
  return query
  with s as (
    select x.e, x.n from jsonb_array_elements(case when jsonb_typeof(v_view->'slots') = 'array' then v_view->'slots' else '[]'::jsonb end)
                         with ordinality x(e, n)
     where jsonb_typeof(x.e) = 'object' and jsonb_typeof(x.e->'action') = 'object' and coalesce(x.e->>'enabled', 'true') <> 'false'),
  worn as (
    select pe.item_id as item from public.player_equipment pe where pe.user_id = p_uid and pe.slot = p_slot and pe.equip_slot = 'ammo'),
  -- the bar's casts: each enabled ability of the worn discipline once (its first slot), at most one cast a cooldown and a lane step
  casts as (
    select distinct on (ab.ability_id) s.e, ab.ability_id, ab.ammo, greatest(ab.cd_ms, l.ms)::bigint as every_ms
      from s
      join public.hr_hunt_abilities ab on ab.ability_id = s.e->'action'->>'id' and ab.active and v_disc = any (ab.disciplines)
      join public.hr_hunt_lanes l on l.lane = ab.lane and l.active
     where s.e->'action'->>'type' = 'ability'
     order by ab.ability_id, s.n),
  -- what the hero's shot can name: the worn ammo (the lane's default basic) and each attack slot's item ('loaded': the worn)
  shot as (
    select w.item from worn w
    union
    select case when s.e->'action'->>'id' = 'loaded' then (select w.item from worn w limit 1) else s.e->'action'->>'id' end
      from s where s.e->'action'->>'type' = 'attack_with_item'),
  named as (
    -- food and drink: the consumable lane's marks (hr_hunt_restock_need)
    select s.e->'action'->>'id' as item, 'consume'::text as src, null::bigint as n from s where s.e->'action'->>'type' = 'consume'
    union
    -- THE HONE (ammo.js honeOf): the swing clock wears ppm of it a swing
    select w.item, 'hone', (c_hour * (v_use->w.item->>'ppm')::bigint + v_tick * 1000000 - 1) / (v_tick * 1000000)
      from worn w where v_use->w.item->>'by' = 'hone' and (v_use->w.item->>'ppm')::bigint > 0
    union
    -- THE SHOT (hunt-roles.js shootsItem): only an item the hero's role looses; a paid one a swing and each shot cast's ammo, the free
    -- rung none (one in hand keeps it loaded)
    select x.item, 'shot', case when (v_use->x.item->>'ppm')::bigint > 0
                                then (c_hour + v_tick - 1) / v_tick
                                     + coalesce((select sum((c_hour * c.ammo + c.every_ms - 1) / c.every_ms) from casts c where c.ammo > 0), 0)::bigint
                                else 0::bigint end
      from shot x
     where v_use->x.item->>'by' = 'shot' and jsonb_typeof(v_use->x.item->'roles') = 'array' and (v_use->x.item->'roles') ? v_role
       and (v_arm is null or v_use->x.item->>'arm' is null or v_use->x.item->>'arm' = v_arm)
    union
    -- A RUNE SPELL: the rune it casts, one a cast
    select r.item, s.ability_id, (c_hour + s.every_ms - 1) / s.every_ms
      from casts s
      cross join lateral (
        select k.key as item
          from jsonb_each(v_spells->(s.e->'action'->>'id')->'runes') k
         where jsonb_typeof(s.e->'action'->'own') = 'array' and (s.e->'action'->'own') @> jsonb_build_array(k.key)
           and (k.value #>> '{}')::int <= coalesce((select public.hr_skill_level(v_spells->(s.e->'action'->>'id')->>'skill', ps.xp)
                                                      from public.player_skills ps
                                                     where ps.user_id = p_uid and ps.slot = p_slot
                                                       and ps.skill_id = v_spells->(s.e->'action'->>'id')->>'skill'), 1)
           and coalesce(case when jsonb_typeof(v_held->k.key) = 'number' then (v_held->>k.key)::bigint end, 0)
               + coalesce((select a.qty from public.account_bank a where a.user_id = p_uid and a.item_id = k.key), 0) > 0
         order by (k.value #>> '{}')::int desc, k.key limit 1) r)
  select n.item, sum(n.n)::bigint
    from named n join public.hr_hunt_supplies q on q.item_id = n.item where n.item is not null
   group by n.item;
end $function$;
revoke execute on function public.hr_hunt_restock_items(uuid, integer, jsonb) from public, anon, authenticated, service_role;

-- ── §2 THE MID-HUNT SWAP ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.hr_hunt_equip(p_slot integer, p_ops jsonb, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- HUNT-EQUIP (1175-hunt-equip.sql; Tyler 2026-12-06): a hunting hero puts on pieces from its own bag; each goes on at the seed horizon.
  -- HUNT-PIECES (1490-hunt-equip-pieces.sql; Tyler 2026-12-21): or one of the account's free Rare, Very Rare or Signature pieces, { piece: id }.
  c_verb  constant text := 'hunt_equip';
  v_uid   uuid := auth.uid();
  v_r     jsonb;
  v_s     public.hunt_sessions%rowtype;
  v_k     text;
  v_v     jsonb;
  v_item  text;
  v_ops   jsonb := '{}'::jsonb;   -- the ops that change something, each the item id it leaves in the slot (a piece: its base)
  v_pcs   jsonb := '{}'::jsonb;   -- HUNT-PIECES: { equip slot: piece id }, the ops that put on one of the account's pieces
  v_pc    public.trait_pieces%rowtype;
  v_base  jsonb;                  -- the worn set once every piece already on its way is on
  v_after jsonb;                  -- ... and this press's
  v_need  bigint;
  v_have  bigint;
  v_wk0   text; v_wk1 text; v_rk0 text; v_rk1 text;
  v_h0    int;  v_l0  int;  v_h1  int;  v_l1  int;
  v_at    timestamptz;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- THE SHAPE: { <equip slot>: <item id> | { piece: <piece id> } | null }, 1 to 14 slots, no piece twice. Nothing else is read off the request.
  if p_ops is null or jsonb_typeof(p_ops) <> 'object' or (select count(*) from jsonb_object_keys(p_ops)) not between 1 and 14
     or exists (select 1 from jsonb_each(p_ops) e
                 where e.key !~ '^[a-z0-9_]{1,32}$'
                    or not (jsonb_typeof(e.value) = 'null'
                            or (jsonb_typeof(e.value) = 'string' and (e.value #>> '{}') ~ '^[a-z0-9_]{1,64}$')
                            or (jsonb_typeof(e.value) = 'object' and jsonb_typeof(e.value->'piece') = 'string' and e.value - 'piece' = '{}'::jsonb
                                and (e.value->>'piece') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')))
     or exists (select 1 from jsonb_each(p_ops) e where jsonb_typeof(e.value) = 'object' group by e.value->>'piece' having count(*) > 1) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_ops')); end if;
  -- THE KEY: hr_intent_replay claims its lock (held to the end of this press) and answers a key already decided: a replay answers the
  -- hero's state again and moves nothing.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE CHARACTER LOCK and the caller's own open session: never another hero's, never an ended one.
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if v_s.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_hunt')); end if;
  -- THE YARD stays town-only for gear (its training gear plays a bought budget: hr_training_gear_budget).
  if exists (select 1 from public.hr_training_grounds t where t.hunt_id = v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'training_open', 'hunt', v_s.hunt_id)); end if;
  if v_s.leave_at is not null or v_s.change_at is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_leaving')); end if;

  -- THE BASE: the worn set, then every piece already on its way, in the order it goes on.
  select coalesce(jsonb_object_agg(e.equip_slot, e.item_id), '{}'::jsonb) into v_base
    from public.player_equipment e where e.user_id = v_uid and e.slot = p_slot;
  for v_k, v_item in select p.equip_slot, p.item_id from public.hunt_equip_pending p where p.session_id = v_s.id order by p.id loop
    v_base := case when v_item is null then v_base - v_k else v_base || jsonb_build_object(v_k, v_item) end;
  end loop;

  -- HUNT-PIECES: THE FREE PIECES NAMED, locked in id order (two heroes of one account pressing at once take them in one order). A piece worn
  -- or held elsewhere is not locked here: it is refused below, so this press never waits on a landing while it holds another piece.
  perform 1 from public.trait_pieces t
    where t.user_id = v_uid and t.escrow is null and t.worn_slot is null
      and t.id in (select (e.value->>'piece')::uuid from jsonb_each(p_ops) e where jsonb_typeof(e.value) = 'object')
    order by t.id for update;

  -- EACH OP, in slot order, against the server's catalogues and the hero's Level.
  for v_k, v_v in select e.key, e.value from jsonb_each(p_ops) e order by e.key loop
    if not exists (select 1 from public.hr_equip_slots where equip_slot = v_k) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_equip_slot', 'equip_slot', v_k)); end if;
    if v_k = 'ammo' then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_ammo', 'equip_slot', v_k)); end if;
    if exists (select 1 from public.hunt_equip_pending p where p.session_id = v_s.id and p.equip_slot = v_k) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'equip_pending', 'equip_slot', v_k)); end if;
    if jsonb_typeof(v_v) = 'null' then
      -- nothing comes off alone: only the off-hand, beside a two-handed weapon this press puts on
      if v_k <> 'shield' or jsonb_typeof(p_ops->'weapon') is distinct from 'string'
         or not exists (select 1 from public.hr_items i where i.item_id = p_ops->>'weapon' and i.two_handed) then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_take_off', 'equip_slot', v_k)); end if;
      if v_base ? v_k then v_ops := v_ops || jsonb_build_object(v_k, null); end if;
      continue;
    end if;
    -- HUNT-PIECES: one of the account's pieces, by hr_apply's rules (1072-piece-verbs.sql): its own, held by nothing, worn by nobody. Worn in
    -- this slot already is no change. Its base then passes every check a bag piece does.
    v_pc := null;
    if jsonb_typeof(v_v) = 'object' then
      if not public.hr_flag_on('trait_pieces') then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'pieces_dark')); end if;
      select * into v_pc from public.trait_pieces where id = (v_v->>'piece')::uuid and user_id = v_uid for update;
      if v_pc.id is null then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece', 'piece', v_v->'piece')); end if;
      if v_pc.escrow is not null then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'piece_escrowed', 'piece', v_pc.id, 'escrow', v_pc.escrow)); end if;
      if v_pc.worn_slot = p_slot and v_pc.worn_equip_slot = v_k then continue; end if;
      if v_pc.worn_slot is not null then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'piece_worn', 'piece', v_pc.id,
                                                         'worn', jsonb_build_object('slot', v_pc.worn_slot, 'equip_slot', v_pc.worn_equip_slot))); end if;
      v_item := v_pc.base;
    else
      v_item := v_v #>> '{}';
    end if;
    if not exists (select 1 from public.hr_items where item_id = v_item) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', v_item)); end if;
    if not exists (select 1 from public.hr_item_slots where item_id = v_item and equip_slot = v_k) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'wrong_slot', 'item_id', v_item, 'equip_slot', v_k)); end if;
    if public.hr_item_requirement_unmet(v_uid, p_slot, v_item) is not null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'requirement_not_met', 'item_id', v_item)
                                                       || public.hr_item_requirement_unmet(v_uid, p_slot, v_item)); end if;
    -- (a piece over its own plain base is a change: its Traits are the gain)
    if v_pc.id is not null then
      v_pcs := v_pcs || jsonb_build_object(v_k, v_pc.id);
      v_ops := v_ops || jsonb_build_object(v_k, v_item);
    -- PLAIN-OVER-RARE (1716-plain-over-rare.sql): and so is a plain unit over a worn piece of its own base (no line is on its way to this slot: refused above)
    elsif (v_base->>v_k) is distinct from v_item
          or exists (select 1 from public.trait_pieces t where t.user_id = v_uid and t.worn_slot = p_slot and t.worn_equip_slot = v_k and t.base = v_item) then
      v_ops := v_ops || jsonb_build_object(v_k, v_item); end if;
  end loop;
  if v_ops = '{}'::jsonb then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_change')); end if;
  v_after := v_base;
  for v_k, v_v in select e.key, e.value from jsonb_each(v_ops) e loop
    v_after := case when jsonb_typeof(v_v) = 'null' then v_after - v_k else v_after || jsonb_build_object(v_k, v_v) end;
  end loop;

  -- THE HUNT'S RULES (Tyler 2026-12-06), base against after.
  -- (1) THE WEAPON'S TYPE: its key (hr_hunt_weapons; none = neutral) never changes.
  v_wk0 := coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = v_base->>'weapon'), 'neutral');
  v_wk1 := coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = v_after->>'weapon'), 'neutral');
  -- CROSSBOW-BOLTS (1956-crossbow-bolts-only.sql): the ammo cannot change in a hunt, and a crossbow looses bolts only, a bow arrows only: so one
  -- never becomes the other in a hunt. `wears` says which it is.
  if public.hr_shot_arm(v_after->>'weapon') <> public.hr_shot_arm(v_base->>'weapon') then   -- both shoot, and not the same shot
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_weapon_type',
                                                     'wears', public.hr_shot_arm(v_base->>'weapon'), 'item_id', v_after->>'weapon')); end if;
  if v_wk1 is distinct from v_wk0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_weapon_type', 'wears', v_wk0,
                                                     'item_id', v_after->>'weapon')); end if;
  -- (2) THE ROLE: hr_hunt_weapon_of's rule over each pair (the weapon's key; its shield arm when the off-hand is a shield).
  v_rk0 := coalesce((select r.with_shield from public.hr_hunt_weapon_roles r
                      where r.weapon_type = v_wk0 and r.with_shield is not null
                        and exists (select 1 from public.hr_hunt_shields s where s.item_id = v_base->>'shield')), v_wk0);
  v_rk1 := coalesce((select r.with_shield from public.hr_hunt_weapon_roles r
                      where r.weapon_type = v_wk1 and r.with_shield is not null
                        and exists (select 1 from public.hr_hunt_shields s where s.item_id = v_after->>'shield')), v_wk1);
  if v_rk1 is distinct from v_rk0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_role', 'wears', v_rk0, 'would', v_rk1)); end if;
  -- (3) TWO HANDS (hr_apply's rule on the worn set): a two-handed weapon wears no off-hand.
  if exists (select 1 from public.hr_items i where i.item_id = v_after->>'weapon' and i.two_handed) and v_after ? 'shield' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'two_handed', 'equip_slot', 'shield')); end if;
  -- (4) MAX HEALTH AND MANA NEVER FALL (hr_vitals_of counts the heavy and the light pieces worn; the engine holds both raise-only in a hunt).
  select count(*) filter (where i.armour_weight = 'heavy')::int, count(*) filter (where i.armour_weight = 'light')::int into v_h0, v_l0
    from jsonb_each_text(v_base) w join public.hr_items i on i.item_id = w.value;
  select count(*) filter (where i.armour_weight = 'heavy')::int, count(*) filter (where i.armour_weight = 'light')::int into v_h1, v_l1
    from jsonb_each_text(v_after) w join public.hr_items i on i.item_id = w.value;
  if v_h1 < v_h0 or v_l1 < v_l0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_vitals',
                                                     'lost', case when v_h1 < v_h0 then 'health' else 'mana' end)); end if;

  -- THE BAG: every piece named is one unit of this hero's own bag, read under its row lock (the ownership check; never Storage).
  -- A piece is its own row, locked and proved above: nothing of it is in the bag.
  for v_item, v_need in select e.value #>> '{}', count(*) from jsonb_each(v_ops) e where jsonb_typeof(e.value) = 'string' and not v_pcs ? e.key
                         group by 1 order by 1 loop
    select qty into v_have from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item for update;
    if coalesce(v_have, 0) < v_need then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_item',
                                                       'item_id', v_item, 'have', coalesce(v_have, 0), 'need', v_need)); end if;
  end loop;

  -- THE MOVE. Each piece leaves the bag now and waits on its pending line until the seed horizon, the instant every lever pulled now counts
  -- from (hr_hunt_lever_at), rounded UP to the hunt's whole millisecond as a carry's is (1129-carry-horizon.sql). The session's carry_at
  -- takes the earliest, so the edge cuts the window there and the piece goes on at its first swing on both doors.
  v_at := public.hr_hunt_lever_at(v_uid, p_slot);
  v_at := date_trunc('milliseconds', v_at) + case when v_at > date_trunc('milliseconds', v_at) then interval '1 millisecond' else interval '0' end;
  for v_item, v_need in select e.value #>> '{}', count(*) from jsonb_each(v_ops) e where jsonb_typeof(e.value) = 'string' and not v_pcs ? e.key
                         group by 1 order by 1 loop
    -- (the stack was read under its lock above and holds at least v_need: a stack of exactly that many leaves whole)
    delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item and qty <= v_need;
    if not found then
      update public.player_inventory set qty = qty - v_need where user_id = v_uid and slot = p_slot and item_id = v_item;
    end if;
  end loop;
  insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, piece_id, lands_at, intent_id)
    select v_s.id, v_uid, p_slot, e.key, e.value #>> '{}', (v_pcs->>e.key)::uuid, v_at, p_idem from jsonb_each(v_ops) e order by e.key;
  -- a piece on its way is held: nothing sells, lists, gives, breaks, carries or wears it until it lands or comes home
  update public.trait_pieces set escrow = 'hunt_equip' where user_id = v_uid and id in (select x.value::uuid from jsonb_each_text(v_pcs) x);
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta)
    values (v_uid, p_slot, 'equip', c_verb, 0, 0, 0, 0,
            jsonb_build_object('side', 'pending', 'session', v_s.id, 'lands_at', v_at,
              'ops', (select jsonb_agg(jsonb_build_object('slot', e.key, 'item', e.value, 'was', v_base->e.key)
                                || case when v_pcs ? e.key then jsonb_build_object('put', v_pcs->e.key) else '{}'::jsonb end order by e.key) from jsonb_each(v_ops) e)));
  update public.hunt_sessions set carry_at = least(coalesce(carry_at, v_at), v_at), version = version + 1 where id = v_s.id;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, jsonb_build_object('ok', true, 'lands_at', v_at, 'ops', v_ops, 'pieces', v_pcs), now())
    on conflict (user_id, intent_id) do nothing;
  -- RULE 11: the answer IS the hero's envelope (the bag without the pieces, the `hunt_equip` section listing them).
  return public.hr_state_of(v_uid, p_slot);
end $function$;

-- ── §3 THE HEROES ────────────────────────────────────────────────────────────
-- One hero: what it wears and carries, moved onto bolts. Answers how it went, or null when it does not fight with a crossbow. Dropped below.
create or replace function public.hr_bolt_lines(p_session uuid)
returns bigint language sql stable set search_path = public, pg_catalog as $fn$
  -- a hunt bag's lines, the ones on their way counted
  select count(*) from (select b.item_id from public.hunt_bag b where b.session_id = p_session
                        union select p.item_id from public.hunt_bag_pending p where p.session_id = p_session) x
$fn$;
revoke execute on function public.hr_bolt_lines(uuid) from public, anon, authenticated, service_role;

create or replace function public.hr_bolt_swap(p_user uuid, p_slot int)
returns text language plpgsql set search_path = public, pg_catalog as $fn$
declare
  v_s     public.hunt_sessions%rowtype;
  v_arrow text; v_bolt text; v_bow boolean; v_left bigint; v_have bigint; v_land bigint; v_made bigint; v_how text; v_many boolean; v_full boolean;
  v_at timestamptz; v_r record; v_did text := null;
begin
  v_s := public.hr_hunt_lock(p_user, p_slot);
  if public.hr_shot_arm(coalesce(
       (select p.item_id from public.hunt_equip_pending p where p.session_id = v_s.id and p.equip_slot = 'weapon'),
       (select e.item_id from public.player_equipment e where e.user_id = p_user and e.slot = p_slot and e.equip_slot = 'weapon'))) is distinct from 'crossbow' then
    return null; end if;
  select e.item_id into v_arrow from public.player_equipment e
   where e.user_id = p_user and e.slot = p_slot and e.equip_slot = 'ammo' and e.item_id like '%\_arrows';
  v_bow := exists (select 1 from public.player_inventory v where v.user_id = p_user and v.slot = p_slot and public.hr_shot_arm(v.item_id) = 'bow'
                      and v.item_id <> 'practice_bow')   -- every hero is given one, and its free arrows are never touched below
    -- a Rare or Signature bow is no bag row (trait_pieces, the account's own), and a hero may still wear its bow while a crossbow is on the way
    or exists (select 1 from public.trait_pieces t where t.user_id = p_user and t.worn_slot is null and public.hr_shot_arm(t.base) = 'bow')
    -- a plain bow put away in Storage still fires them (the second read, 2026-12-24): this keeps arrows, and a wrong change could not be undone
    or exists (select 1 from public.account_bank b where b.user_id = p_user and b.qty > 0 and public.hr_shot_arm(b.item_id) = 'bow' and b.item_id <> 'practice_bow')
    or exists (select 1 from public.player_equipment e where e.user_id = p_user and e.slot = p_slot and e.equip_slot = 'weapon'
                and public.hr_shot_arm(e.item_id) = 'bow' and e.item_id <> 'practice_bow');
  -- arrows of that kind still on their way into the hunt bag go back to the bag first, and change with it: they would land as an eleventh line
  with d as (delete from public.hunt_bag_pending p where p.session_id = v_s.id and p.item_id = v_arrow returning p.qty),
       n as (select sum(d.qty)::bigint as qty from d having sum(d.qty) > 0),
       i as (insert into public.player_inventory as pi (user_id, slot, item_id, qty) select p_user, p_slot, v_arrow, n.qty from n
               on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty)
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
  select p_user, p_slot, 'admin', 'crossbow_bolts', v_arrow, x.sign * n.qty, jsonb_build_object(x.way, x.place, 'session', v_s.id)
    from n, (values (-1, 'from', 'carry'), (1, 'to', 'inventory')) x (sign, way, place);
  -- THE BAG: the worn kind, and every other paid kind when no bow is carried. The free rung stays: its bolts are given below.
  for v_r in with d as (delete from public.player_inventory v
                         where v.user_id = p_user and v.slot = p_slot and v.item_id like '%\_arrows' and v.item_id <> 'bronze_arrows'
                           and (v.item_id = v_arrow or not v_bow)
                           and exists (select 1 from public.hr_items i where i.item_id = replace(v.item_id, '_arrows', '_bolts'))
                        returning v.item_id, v.qty)
             select d.item_id, d.qty, replace(d.item_id, '_arrows', '_bolts') as bolt from d order by d.item_id loop
    insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_r.bolt, v_r.qty)
      on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
      values (p_user, p_slot, 'admin', 'crossbow_bolts', v_r.item_id, -v_r.qty, jsonb_build_object('from', 'inventory', 'for', v_r.bolt)),
             (p_user, p_slot, 'admin', 'crossbow_bolts', v_r.bolt, v_r.qty, jsonb_build_object('to', 'inventory', 'was', v_r.item_id));
    v_did := 'bag';
  end loop;
  if v_arrow is null then return coalesce(v_did, 'ready'); end if;
  v_bolt := replace(v_arrow, '_arrows', '_bolts');
  if v_s.id is null then
    -- IN TOWN: the worn unit, one for one
    update public.player_equipment set item_id = v_bolt where user_id = p_user and slot = p_slot and equip_slot = 'ammo';
    insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta)
      values (p_user, p_slot, 'equip', 'crossbow_bolts', 0, 0, 0, 0,
              jsonb_build_object('side', 'worn', 'ops', jsonb_build_array(jsonb_build_object('slot', 'ammo', 'item', v_bolt, 'was', v_arrow))));
    v_did := 'worn';
  elsif not exists (select 1 from public.hunt_equip_pending p where p.session_id = v_s.id and p.equip_slot = 'ammo') then
    -- IN A HUNT: on at once, from the hunt's last save, with bolts beside it in the hunt bag (the free rung too: one there keeps it loaded, abilities.js payBasic)
    select b.qty_left into v_left from public.hunt_bag b where b.session_id = v_s.id and b.item_id = v_arrow;
    select b.qty_left into v_have from public.hunt_bag b where b.session_id = v_s.id and b.item_id = v_bolt;
    v_left := coalesce(v_left, 0); v_have := coalesce(v_have, 0);
    v_many := v_arrow <> 'bronze_arrows' and v_left >= 2;
    v_full := public.hr_bolt_lines(v_s.id) >= coalesce((select value from public.hr_hunt_limits where key = 'bag_lines'), 0);
    if v_full and v_have < 2 then
      -- NO FREE LINE: an eleventh would fail the settle that lands it (hr_hunt_bag_fuse), so a used-up line goes, the arrows' own first
      delete from public.hunt_bag where session_id = v_s.id and item_id = (
        select b.item_id from public.hunt_bag b where b.session_id = v_s.id and b.qty_left = 0
           and not exists (select 1 from public.hunt_bag_pending p where p.session_id = v_s.id and p.item_id = b.item_id)
         order by b.item_id <> v_arrow, b.item_id limit 1);
      v_full := not found;
    end if;
    if v_have >= 2 then
      -- its hunt bag already holds these bolts: it wears one of them
      update public.hunt_bag set qty_left = qty_left - 1 where session_id = v_s.id and item_id = v_bolt;
      v_how := 'own'; v_made := 0; v_land := 0;
    elsif v_many and v_full then
      -- every line holds something: the arrows themselves become the bolts, one of them worn
      delete from public.hunt_bag where session_id = v_s.id and item_id = v_bolt;
      update public.hunt_bag set item_id = v_bolt, qty_left = v_left - 1 + v_have where session_id = v_s.id and item_id = v_arrow;
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
        values (p_user, p_slot, 'admin', 'crossbow_bolts', v_arrow, -v_left, jsonb_build_object('from', 'hunt', 'for', v_bolt, 'session', v_s.id));
      v_how := 'line'; v_made := v_left; v_land := 0;
    elsif v_many and not exists (select 1 from public.player_ledger l where l.user_id = p_user and l.slot = p_slot
                                    and l.intent = 'crossbow_bolts' and l.meta->>'how' = 'made') then
      -- as many bolts as it has arrows left, the worn one among them; the arrows come home. ONCE A HERO, however often this file is applied
      v_how := 'made'; v_made := v_left; v_land := v_left - 1;
    elsif not v_full or exists (select 1 from public.hunt_bag b where b.session_id = v_s.id and b.item_id = 'bronze_bolts') then
      v_bolt := 'bronze_bolts'; v_how := 'free'; v_made := 2; v_land := 1;
    elsif exists (select 1 from public.hunt_bag b where b.session_id = v_s.id and b.item_id = v_arrow) then
      -- every line holds something, the arrows' a last one or the free rung: those go home and the free bolt takes their line
      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (p_user, p_slot, v_arrow, v_left)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
        values (p_user, p_slot, 'admin', 'crossbow_bolts', v_arrow, -v_left, jsonb_build_object('from', 'hunt', 'session', v_s.id)),
               (p_user, p_slot, 'admin', 'crossbow_bolts', v_arrow, v_left, jsonb_build_object('to', 'inventory', 'session', v_s.id));
      v_bolt := 'bronze_bolts'; v_how := 'free'; v_made := 2; v_land := 0;
      update public.hunt_bag set item_id = v_bolt, qty_loaded = 1, qty_left = 1 where session_id = v_s.id and item_id = v_arrow;
    else
      -- ten lines in use and no arrow among them: the store alone feeds this shot, and sells the worn bolt's kind as it sold the arrow's
      v_how := 'store'; v_made := 1; v_land := 0;
    end if;
    -- FROM THE START OF WHAT THE HUNT STILL OWES: the engine that comes with this file plays everything since the last save, and an arrow on a crossbow
    -- fires nothing there. A hero still wearing a bow keeps it, and its arrows, until the crossbow on its way goes on.
    v_at := date_trunc('milliseconds', v_s.settled_to);
    if public.hr_shot_arm((select e.item_id from public.player_equipment e where e.user_id = p_user and e.slot = p_slot and e.equip_slot = 'weapon')) is distinct from 'crossbow' then
      v_at := greatest(v_at, (select p.lands_at from public.hunt_equip_pending p where p.session_id = v_s.id and p.equip_slot = 'weapon')); end if;
    insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, lands_at, intent_id)
      values (v_s.id, p_user, p_slot, 'ammo', v_bolt, v_at, gen_random_uuid());
    if v_land > 0 then
      insert into public.hunt_bag_pending (session_id, user_id, slot, item_id, qty, lands_at, intent_id)
        values (v_s.id, p_user, p_slot, v_bolt, v_land, v_at, gen_random_uuid());
    end if;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
      values (p_user, p_slot, 'admin', 'crossbow_bolts', v_bolt, v_made,
              jsonb_build_object('to', 'hunt', 'how', v_how, 'was', v_arrow, 'session', v_s.id, 'lands_at', v_at));
    update public.hunt_sessions set carry_at = least(coalesce(carry_at, v_at), v_at), version = version + 1 where id = v_s.id;
    -- the landing (1490, hr_hunt_carry_land) runs when settled_to is written, moved or not: what is due goes on now, before the next window is read
    update public.hunt_sessions set settled_to = settled_to where id = v_s.id;
    v_did := 'hunt';
  end if;
  update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_slot;
  return coalesce(v_did, 'ready');
end $fn$;
revoke execute on function public.hr_bolt_swap(uuid, int) from public, anon, authenticated, service_role;

-- The free bolts and the saved setups, for every hero (null) or one account (the self-check's).
create or replace function public.hr_bolt_gifts(p_user uuid)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_gift int; v_set int;
begin
  with g as (
    insert into public.player_inventory (user_id, slot, item_id, qty)
    select s.user_id, s.slot, 'bronze_bolts', 50 from public.player_state s
     where (p_user is null or s.user_id = p_user)
       and (exists (select 1 from public.player_inventory v where v.user_id = s.user_id and v.slot = s.slot
                                                             and (v.item_id = 'bronze_arrows' or public.hr_shot_arm(v.item_id) = 'crossbow'))
            or exists (select 1 from public.player_equipment e where e.user_id = s.user_id and e.slot = s.slot
                                                             and (e.item_id = 'bronze_arrows' or e.item_id like '%\_bolts' or public.hr_shot_arm(e.item_id) = 'crossbow'))
            or exists (select 1 from public.player_hunt_presets p where p.user_id = s.user_id and p.slot = s.slot
                                                             and public.hr_shot_arm(p.gear->>'weapon') = 'crossbow'))
       and not exists (select 1 from public.player_equipment e where e.user_id = s.user_id and e.slot = s.slot and e.item_id = 'bronze_bolts'
                          and exists (select 1 from public.player_ledger l where l.user_id = s.user_id and l.slot = s.slot
                                         and l.intent = 'crossbow_bolts' and l.meta->>'why' = 'free'))
    on conflict (user_id, slot, item_id) do nothing
    returning user_id, slot)
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
  select g.user_id, g.slot, 'admin', 'crossbow_bolts', 'bronze_bolts', 50, jsonb_build_object('to', 'inventory', 'why', 'free') from g;
  get diagnostics v_gift = row_count;
  update public.player_hunt_presets p
     set gear = jsonb_set(p.gear, '{ammo}', to_jsonb(case
           when exists (select 1 from public.player_inventory v where v.user_id = p.user_id and v.slot = p.slot and v.item_id = replace(p.gear->>'ammo', '_arrows', '_bolts'))
             or exists (select 1 from public.player_equipment e where e.user_id = p.user_id and e.slot = p.slot and e.item_id = replace(p.gear->>'ammo', '_arrows', '_bolts'))
             or exists (select 1 from public.hunt_equip_pending h where h.user_id = p.user_id and h.slot = p.slot and h.item_id = replace(p.gear->>'ammo', '_arrows', '_bolts'))
           then replace(p.gear->>'ammo', '_arrows', '_bolts') else 'bronze_bolts' end))
   where (p_user is null or p.user_id = p_user)
     and p.gear->>'ammo' like '%\_arrows' and public.hr_shot_arm(p.gear->>'weapon') = 'crossbow';
  get diagnostics v_set = row_count;
  return jsonb_build_object('gifts', v_gift, 'setups', v_set);
end $fn$;
revoke execute on function public.hr_bolt_gifts(uuid) from public, anon, authenticated, service_role;

do $$
declare v_r record; v_d text; v_n jsonb := '{}'::jsonb;
begin
  for v_r in select e.user_id, e.slot from public.player_equipment e
              where e.equip_slot = 'weapon' and public.hr_shot_arm(e.item_id) = 'crossbow'
             union
             select p.user_id, p.slot from public.hunt_equip_pending p
              where p.equip_slot = 'weapon' and public.hr_shot_arm(p.item_id) = 'crossbow'
             order by 1, 2 loop
    v_d := coalesce(public.hr_bolt_swap(v_r.user_id, v_r.slot), 'none');
    v_n := v_n || jsonb_build_object(v_d, coalesce((v_n->>v_d)::int, 0) + 1);
  end loop;
  raise notice 'crossbow-bolts-only §3: crossbow heroes by what moved: %; %', v_n, public.hr_bolt_gifts(null);
end $$;

-- ── §4 SELF-CHECK ────────────────────────────────────────────────────────────
do $chk$
declare
  c_u constant uuid := '00000000-0000-4000-8000-00000c0c1956';
  v jsonb;
begin
  if public.hr_shot_arm('practice_bow') is distinct from 'bow' or public.hr_shot_arm('practice_crossbow') is distinct from 'crossbow'
     or public.hr_shot_arm('practice_sword') is not null or public.hr_shot_arm(null) is not null then
    raise exception 'crossbow-bolts-only §4(a): hr_shot_arm does not tell a bow from a crossbow'; end if;
  if exists (select 1 from jsonb_each(public.hr_hunt_ammo_use()) u where u.value->>'by' = 'shot'
              and u.value->>'arm' is distinct from case when u.key like '%\_bolts' then 'crossbow' else 'bow' end) then
    raise exception 'crossbow-bolts-only §4(a): a shot names the wrong arm: %', public.hr_hunt_ammo_use(); end if;
  -- (b) no hero in town still wears arrows on a crossbow
  if exists (select 1 from public.player_equipment w join public.player_equipment a using (user_id, slot)
              where w.equip_slot = 'weapon' and public.hr_shot_arm(w.item_id) = 'crossbow' and a.equip_slot = 'ammo' and a.item_id like '%\_arrows'
                and not exists (select 1 from public.hunt_sessions s where s.user_id = w.user_id and s.slot = w.slot and s.ended_at is null)) then
    raise exception 'crossbow-bolts-only §4(b): a crossbow in town still wears arrows'; end if;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.player_state (user_id, slot, version) values (c_u, 0, 1), (c_u, 1, 1), (c_u, 2, 1) on conflict (user_id, slot) do nothing;
    delete from public.player_inventory where user_id = c_u; delete from public.player_equipment where user_id = c_u;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values
      (c_u, 0, 'weapon', 'oak_crossbow'), (c_u, 0, 'ammo', 'iron_arrows'), (c_u, 1, 'weapon', 'longbow'), (c_u, 1, 'ammo', 'iron_arrows');
    insert into public.player_inventory (user_id, slot, item_id, qty) values
      (c_u, 0, 'iron_arrows', 40), (c_u, 0, 'iron_bolts', 2), (c_u, 0, 'steel_arrows', 5), (c_u, 0, 'longbow', 1), (c_u, 1, 'iron_arrows', 40), (c_u, 1, 'bronze_arrows', 9);
    insert into public.player_hunt_presets (user_id, slot, preset, name, action_set, gear) values
      (c_u, 0, 0, 'a', 0, '{"weapon": "oak_crossbow", "ammo": "iron_arrows"}'), (c_u, 0, 1, 'b', 0, '{"weapon": "oak_crossbow", "ammo": "rune_arrows"}'),
      (c_u, 0, 2, 'c', 0, '{"weapon": "longbow", "ammo": "iron_arrows"}')
      on conflict (user_id, slot, preset) do update set gear = excluded.gear;
    if public.hr_bolt_swap(c_u, 0) is distinct from 'worn' or public.hr_bolt_swap(c_u, 1) is not null then
      raise exception 'crossbow-bolts-only §4(c): the swap took the wrong hero'; end if;
    v := public.hr_bolt_gifts(c_u);
    if (select item_id from public.player_equipment where user_id = c_u and slot = 0 and equip_slot = 'ammo') is distinct from 'iron_bolts'
       or (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = c_u and slot = 0)
          is distinct from '{"iron_bolts": 42, "steel_arrows": 5, "longbow": 1, "bronze_bolts": 50}'::jsonb then
      raise exception 'crossbow-bolts-only §4(c): a crossbow with Iron Arrows was not moved onto bolts one for one: %',
        (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = c_u and slot = 0); end if;
    if (select item_id from public.player_equipment where user_id = c_u and slot = 1 and equip_slot = 'ammo') is distinct from 'iron_arrows'
       or (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = c_u and slot = 1)
          is distinct from '{"iron_arrows": 40, "bronze_arrows": 9, "bronze_bolts": 50}'::jsonb then
      raise exception 'crossbow-bolts-only §4(c) CONTROL: a bow lost its arrows'; end if;
    if exists (select 1 from public.player_inventory where user_id = c_u and slot = 2) then
      raise exception 'crossbow-bolts-only §4(c) CONTROL: a hero with no ranged weapon or ammo was given bolts'; end if;
    if (select jsonb_agg(gear->>'ammo' order by preset) from public.player_hunt_presets where user_id = c_u and slot = 0)
       is distinct from '["iron_bolts", "bronze_bolts", "iron_arrows"]'::jsonb then
      raise exception 'crossbow-bolts-only §4(d): the saved setups read %', (select jsonb_agg(gear->>'ammo' order by preset) from public.player_hunt_presets where user_id = c_u and slot = 0); end if;
    if public.hr_bolt_swap(c_u, 0) is distinct from 'ready' or public.hr_bolt_gifts(c_u) is distinct from '{"gifts": 0, "setups": 0}'::jsonb then
      raise exception 'crossbow-bolts-only §4(e): a second pass moved something'; end if;
    if exists (select 1 from public.hr_hunt_restock_items(c_u, 1, '{}'::jsonb) i where i.item_id = 'iron_bolts')
       or not exists (select 1 from public.hr_hunt_restock_items(c_u, 0, '{}'::jsonb) i where i.item_id = 'iron_bolts') then
      raise exception 'crossbow-bolts-only §4(f): the restock does not read the worn weapon''s own shot'; end if;
    update public.player_equipment set item_id = 'iron_arrows' where user_id = c_u and slot = 0 and equip_slot = 'ammo';
    if exists (select 1 from public.hr_hunt_restock_items(c_u, 0, '{}'::jsonb) i where i.item_id = 'iron_arrows') then
      raise exception 'crossbow-bolts-only §4(f): a crossbow is topped up with arrows'; end if;
    raise exception using errcode = 'HR956', message = 'crossbow-bolts-only §4 complete - rolling back';
  exception when sqlstate 'HR956' then null;
  end;
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.player_ledger where user_id = c_u)
     or exists (select 1 from auth.users where id = c_u) then raise exception 'crossbow-bolts-only §4: LEAKED a probe row'; end if;
  raise notice 'crossbow-bolts-only: a crossbow is stocked with bolts only, and its heroes have them; zero leak';
end $chk$;

drop function if exists public.hr_bolt_gifts(uuid);
drop function if exists public.hr_bolt_swap(uuid, int);
drop function if exists public.hr_bolt_lines(uuid);
