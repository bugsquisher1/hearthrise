#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/training-in-town-db.mjs — A HERO IN TRAINING DOES WHAT ONE IN TOWN CAN, AND GAINS NOTHING BY IT
//   (Tyler 2026-12-24: "we really gotta separate hunting and training"; supabase/migrations/2730-training-in-town.sql, hr-accrue equip.js and
//   eat.js). On the replayed chain with the shipped engine and edge.
//
//   node tests/training-in-town-db.mjs              the guard
//   node tests/training-in-town-db.mjs --arm=pay    one arm
//   node tests/training-in-town-db.mjs --mutate     every planted defect must turn its arm red (--mutant=<part of a name>)
//
//   TT-VERBS   every town verb, asked by one hero in town, at the Training Yard and out hunting: the yard's answer and what it leaves behind are the
//              town's, and a hero out hunting is still refused for the hunt, moving nothing
//   TT-PAY     an hour and more of training with gear, setup, Talents, companion, imbuement, items and Storage changed between every two settles,
//              browser closed and viewed: the XP, the fees and the end are those of the same hours left alone
//   TT-ITEM    a training item given away, stored, or moved between a settle's read and its save never pays a millisecond it does not hold, and no
//              item is made or lost
//   TT-QUIET   a start packs no supply and draws none from Storage; an imbuement's hours stand still at the yard (and run in a hunt); no saved setup is
//              written by what a training hero wears
//   TT-EDGE    the edge's own two: gear goes on and off at the yard and is refused in a hunt; a plain food at the yard is refused as at full HP, kept
//
// ci-step: db-replay-8 | Training in town - a training hero has every town verb, and its pay never moves
// ci-run: node tests/training-in-town-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/training-in-town-db.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { setGold } from './_gold.mjs';
import { moldParts } from '../src/core/hearth-mold.js';
import { TRAINING_GEAR } from '../src/data/training.js';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q, makeExec } = H;
const UID = '00000000-0000-4000-8000-00000000f541', MATE = '00000000-0000-4000-8000-00000000f542';
const HOUR = 3600000, A = Date.UTC(2026, 9, 25, 12, 0, 0), PURSE = 5000000;
const BOOSTED = 600 * TRAINING_GEAR.boostPermille / 1000;   // a minute with the training item, beside 600 XP without
const GEAR = { helmet: 'steel_helm', body: 'steel_platebody', weapon: 'steel_sword', shield: 'coppercap_shield' };
const BAG = { cooked_shrimp: 50, iron_sword: 2, bronze_platebody: 1, steel_helm: 1, oak_staff: 1, trout: 5, den_knot: 1 };
const SOLD = 'leather_boots', CARRY_BASE = 'mithril_platebody';
const REFUSED = ['hunt_open', 'hunting', 'in_hunt', 'activity_running', 'busy', 'collect_first', 'training_open'];
const idem = () => crypto.randomUUID();
const js = (x) => JSON.stringify(x);
const ts = (ms) => `to_timestamp(${ms / 1000})`;
const purse = async (db) => Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [UID]));

/* a verb as the signed-in player sends it, its rate counters cleared (the arms press far more often than a player) */
async function as(db, sql, params = [], uid = UID) {
  await db.query('delete from public.hr_rate_counters where user_id = any ($1::uuid[])', [[UID, MATE]]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
  try { return await one(db, sql, params); } finally { await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
const edge = async (name) => import(pathToFileURL(join(H.ROOT, 'supabase/functions/hr-accrue', name)).href);
const put = (db, slot, item, qty) => db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, $4) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [UID, slot, item, qty]);

const FITTING = 'select min(item_id) from public.hr_imbue_pieces where 40 between band_from and band_to';
/** Two Level 40 heroes of one account, dressed, with a Rare, a setup, a chest key and everything the verbs below ask for; and a friend. */
async function world(db, M) {
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'carry_over', 'trait_reroll', 'temper_steps', 'imbuements', 'inner_flame', 'hearth_molds')");
  await db.query('update public.hr_talent_config set live = true where id');
  await H.character(db, M, UID, { level: 40, inv: BAG, gold: PURSE });
  await H.character(db, M, MATE, { level: 40, inv: {}, gold: 1000 });
  const c = await as(db, 'select public.hr_create_character(1)');
  if (!c || (c.ok !== true && c.created !== true)) throw new Error('a second hero refused ' + js(c).slice(0, 200));
  await db.query("update public.player_state set active_kind = 'idle', active_id = null, level_xp = (select level_xp from public.player_state where user_id = $1 and slot = 0) where user_id = $1", [UID]);
  await setGold((sql, p) => db.query(sql, p).then((r) => r.rows), UID, 0, PURSE);
  await db.query('delete from public.player_equipment where user_id = $1 and slot = 0', [UID]);
  for (const [k, item] of Object.entries(GEAR)) await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3)', [UID, k, item]);
  const xp = await one(db, "select public.hr_skill_xp_for_level('melee', 8)");
  await db.query("update public.player_skills set xp = $2 where user_id = $1 and slot = 0 and skill_id = 'melee'", [UID, xp]);
  const piece = await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
    values ($1, 0, 'steel_platebody', 'body', 40, 'rare', '[{"id": "first_rank", "rank": 1}]', 'muster_barrows', 600, 3, gen_random_uuid(), 1, $2) returning id`, [UID, Date.now()]);
  /* a saved setup of other gear, made in town through its own verb */
  await as(db, 'select public.hr_hunt_preset_save(0, 1, $1, $2::uuid)', ['Second', idem()]);
  await db.query(`update public.player_hunt_presets set gear = gear || '{"weapon": "iron_sword", "shield": null}'::jsonb where user_id = $1 and slot = 0 and preset = 1`, [UID]);
  await db.query('update public.hr_chest_key_families set opens_per_week = 1000, held_max = greatest(held_max, 1000)');
  await db.query("update public.hr_feature_switches set scope = 'accounts', accounts = array[$1::uuid] where switch_id in ('burning_tower', 'unmarked_catacombs')", [UID]);
  await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 3) on conflict do nothing', [UID, 'steel_boots']);
  await put(db, 1, 'iron_sword', 1);
  /* an imbuement this Level 40 hero may wear: the shipped ones start at a higher Level */
  await db.query("update public.hr_imbue_rules set band = 40 where imbue_id = 'brute_edge'");
  await put(db, 0, await one(db, "select item_id from public.hr_imbue_rules where imbue_id = 'brute_edge'"), 1);
  /* one worn already, and two of a boss's pieces that add hours to it */
  await db.query("insert into public.hero_worn_imbue (user_id, slot, equip_slot, imbue_id, band, quality, ms_left) values ($1, 0, 'weapon', 'brute_edge', 40, 'plain', 7200000)", [UID]);
  await db.query(`insert into public.account_bank (user_id, item_id, qty) values ($1, (${FITTING}), 2)`, [UID]);
  /* a stack sold to the shop, and what a Carry Over asks for: a better base and its home's parts */
  await put(db, 0, SOLD, 1);
  const ver = await one(db, 'select version from public.player_state where user_id = $1 and slot = 0', [UID]);
  await db.query('set local role hr_engine');   // the edge's own role: anyone else asking for an account is forbidden_impersonation
  const sold = await one(db, 'select public.hr_apply($1::uuid, 0, $2, $3::uuid, $4::jsonb)', [UID, ver, idem(),
    js({ gold: 7, items: { [SOLD]: -1 }, journal: { kind: 'shop', intent: 'vendor_sell_many:1:0123456789abcdef', meta: { lines: { [SOLD]: [1, 7] } } } })]);
  await db.query('reset role');
  if (!sold || sold.ok !== true) throw new Error('the sale refused ' + js(sold).slice(0, 200));
  await put(db, 0, CARRY_BASE, 1);
  await db.query(`insert into public.account_bank (user_id, item_id, qty) select distinct $1::uuid, (select min(c.item_id) from public.hr_carry_parts c where c.hunt_id = n.key), 10000
    from public.trait_pieces p, public.hr_item_levels l, jsonb_each_text(public.hr_carry_need_at(p.traits, l.item_level)) n where p.id = $2::uuid and l.item_id = $3
    on conflict (user_id, item_id) do update set qty = 10000`, [UID, piece, CARRY_BASE]);
  const [key] = await q(db, "select key_id, item_id from public.hr_chest_keys where item_id is not null order by key_id = 'deepkey' desc, key_id limit 1");
  await put(db, 0, key.item_id, 1);
  for (const [slot, name] of [[0, 'Aldwen'], [1, 'Berrick']]) await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3, lower($3)) on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical', [UID, slot, name]);
  /* no Talents yet, and the setup in use is the first, so the second may be deleted */
  await db.query('update public.player_state set talent_auto = false where user_id = $1', [UID]);
  await db.query('delete from public.hero_talents where user_id = $1', [UID]);
  await db.query('update public.player_hunt_active set action_set = 0, gear_set = null where user_id = $1', [UID]);
  /* two Hearth Molds, one with its parts and one with none (tests/hearth-molds-db.mjs plants them the same way), and a part in the bag */
  const parts = moldParts(), NAMED = parts.find((p) => p.named && p.band === 1 && p.type === 'raider').item, part = (type) => parts.find((p) => p.type === type && p.band === 0 && p.item !== NAMED).item;
  const mold = async (unit, inside) => {
    const id = await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values ($1, 0, 'hearth_mold', 'mold', 60, 'mold', '[]', 'muster_barrows', 600, 3, gen_random_uuid(), $2, $3) returning id`, [UID, unit, Date.now()]);
    await db.query("insert into public.hearth_molds (piece_id, band, main, second, named, parts) values ($1, 1, 'raider', 'beast', $2, $3::jsonb)", [id, NAMED, js(inside)]);
    return id;
  };
  await put(db, 0, part('raider'), 1);
  return { piece, key, mold: { part: part('raider'), bare: await mold(2, {}), full: await mold(3, { [part('raider')]: 1150, [part('beast')]: 750, [NAMED]: 100 }) } };
}
const startYard = async (db, stop = null) => {
  const fee = Number(await one(db, `select (public.hr_training_quote($1, 0, 'melee', 'yard')->>'price')::bigint`, [UID]));
  const v = await as(db, "select public.hr_training_start(0, 'melee', 'yard', $1, $2::uuid, $3::jsonb)", [fee, idem(), stop && js(stop)]);
  if (!v || v.ok !== true) throw new Error('the yard refused ' + js(v).slice(0, 300));
  return v.session_id;
};
async function openHunt(db) {
  /* a ground this hero may hunt: the first one that lets it in */
  let said = null;
  for (const { hunt_id } of await q(db, 'select h.hunt_id from public.hr_hunts h where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = h.hunt_id) order by abs(coalesce(h.band_min, 0) - 38), h.hunt_id limit 12')) {
    said = await as(db, "select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid)", [hunt_id, idem()]);
    if (said && said.ok === true) return one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [UID]);
  }
  throw new Error('no ground let the hero hunt: ' + js(said).slice(0, 300));
}

/* ── TT-VERBS ─────────────────────────────────────────────────────────────── */
const G = async (db, sql, p) => one(db, sql, p);
/** One show bought at the server's own price: the Great Hearth's powder, or a round at the Tavern. */
const show = async (db, sink) => {
  const quote = await one(db, 'select public.hr_town_sink_quote($1::uuid, (select m.map_id from public.hr_town_maps m where m.main), $2)', [UID, sink]);
  return as(db, 'select public.hr_town_show(0, $1, $2, $3::uuid)', [quote.offers[0], quote.price, idem()]);
};
/** The world's sale bought back, by the line the shop's own list shows. */
const buyback = async (db) => as(db, 'select public.hr_store_buyback(0, $1::bigint, $2, $3::uuid)',
  [await one(db, "select e->>'sale' from jsonb_array_elements(public.hr_store_sales_of($1::uuid)) e where e->>'item' = $2", [UID, SOLD]), SOLD, idem()]);
/** The world's Rare carried onto a better plain base, at the server's own quote. */
const carry = async (db, w) => as(db, 'select public.hr_carry_over(0, $1::uuid, $2, $3::bigint, $4::uuid)',
  [w.piece, CARRY_BASE, await one(db, "select public.hr_carry_target($1::uuid, 0, p, $3)->>'fee' from public.trait_pieces p where p.id = $2::uuid", [UID, w.piece, CARRY_BASE]), idem()]);
/** The world's Rare forged in the full mold, at the server's own fee. */
const forge = async (db, w) => as(db, 'select public.hr_forge(0, $1::uuid, $2::uuid, $3::bigint, $4::uuid)',
  [w.mold.full, w.piece, await one(db, 'select public.hr_forge_fee(p.rarity, p.item_level, p.traits) from public.trait_pieces p where p.id = $1::uuid', [w.piece]), idem()]);
/** An imbuement held (the world gives one) onto the worn weapon, at the server's own fee. */
const imbue = async (db) => as(db, "select public.hr_imbue_apply(0, 'weapon', 'brute_edge', $1::bigint, $2::uuid)",
  [await one(db, "select public.hr_imbue_fee(band) from public.hr_imbue_rules where imbue_id = 'brute_edge'"), idem()]);
/** A Scroll of Wrongful Death handed to the hero and used: its XP is the scroll's own, once. */
const SCROLL = Object.freeze({ level: 700, melee: 500 });
/** Two of a fitting boss's pieces onto the worn imbuement (hr_imbue_extend, 2755); the world holds both. */
const extend = async (db) => as(db, "select public.hr_imbue_extend(0, 'weapon', $1, $2::uuid)", [await one(db, FITTING), idem()]);
const scroll = async (db) => {
  const id = await one(db, "insert into public.hr_death_scrolls (user_id, slot, event_id, died_at, hunt_id, xp) values ($1::uuid, 0, -1, now(), 'mill_cellar', $2::jsonb) returning id", [UID, js(SCROLL)]);
  return as(db, 'select public.hr_scroll_use(0, $1::bigint)', [id]);
};
/* what a press asks for, planted for that press alone, before what the hero holds is read */
const dispatchPlan = async (db) => { await put(db, 0, SOLD, 2); await db.query("insert into public.player_item_rules (user_id, slot, item_id, loot_rule) values ($1, 0, 'trout', 'deposit'), ($1, 0, $2, 'sell') on conflict (user_id, slot, item_id) do update set loot_rule = excluded.loot_rule", [UID, SOLD]); };
const reroll = async (db, w) => (await one(db, 'select public.hr_reroll_quote_of($1::uuid, 0, $2::uuid)', [UID, w.piece])).traits[0];
const offered = async (db, w) => { const { trait } = await reroll(db, w);
  await db.query('insert into public.trait_rerolls (piece_id, user_id, times, from_trait, offer) select p.id, $1::uuid, 1, $3, (public.hr_reroll_pool(p, $3))[1:2] from public.trait_pieces p where p.id = $2::uuid', [UID, w.piece, trait]); };
const road = async (db) => (await q(db, 'select r.weapon, r.id as road from public.hr_talent_roads r join public.hr_talent_disciplines d on d.discipline = r.weapon where d.role_key = public.hr_hunt_weapon_of($1::uuid, 0) order by r.ord limit 1', [UID]))[0];
const learned = async (db) => { const { weapon, road: id } = await road(db);
  await db.query("select public.hr_talent_put($1::uuid, 0, public.hr_talent_now($1::uuid, 0) || jsonb_build_object('weapons', jsonb_build_object($2::text, public.hr_talent_build_of($2::text, $3::jsonb))))", [UID, weapon, js({ steps: { [id]: 1 } })]); };
const planned = async (db) => { const { weapon, road: id } = await road(db);
  const r = await as(db, "select public.hr_talent_build_save(0, null, 'Probe', $1, $2::jsonb, '{}'::jsonb, $3::uuid)", [weapon, js({ steps: { [id]: 1 } }), idem()]);
  if (!r || r.ok !== true) throw new Error('the build was not saved: ' + js(r).slice(0, 160)); };
const wornLevel = (db) => one(db, "select public.hr_worn_level($1::uuid, 0, 'weapon')", [UID]);
const rankQuote = async (db) => one(db, "select public.hr_temper_rank_quote('weapon', 1, $1::int)", [await wornLevel(db)]);
const kits = async (db) => put(db, 0, await one(db, 'select public.hr_temper_kit_at($1::int)', [await wornLevel(db)]), (await rankQuote(db)).kits);
const ranked = (db) => db.query("insert into public.hero_temper (user_id, slot, equip_slot, rank, seated_tier) values ($1, 0, 'weapon', 1, 0)", [UID]);
/** [verb, how it is asked]: each is pressed in a savepoint of its own. `soft`: it answers no refusal of its own, so what it leaves behind is the check. */
/* a lock or a loot rule answers out hunting too: saved at once, and held from the hunt to its seed horizon (3761-account-item-rules.sql) */
const HELD = { hunt: (r) => r && r.ok === true, plans: true };
const VERBS = [
  ['hr_bank_move_many', (db) => as(db, `select public.hr_bank_move_many(0, '[{"item": "cooked_shrimp", "dir": "deposit"}]', $1::uuid)`, [idem()])],
  ['hr_piece_store', (db, w) => as(db, 'select public.hr_piece_store(0, array[$1::uuid], true)', [w.piece])],
  ['hr_storage_chest_put', (db) => as(db, "select public.hr_storage_chest_put(0, 'starter_chest', array['steel_boots'], null)")],
  ['hr_item_give', (db) => as(db, "select public.hr_item_give(0, 1, 'iron_sword', 1, $1::uuid)", [idem()])],
  ['hr_item_give to it', (db) => as(db, "select public.hr_item_give(1, 0, 'iron_sword', 1, $1::uuid)", [idem()])],
  ['hr_item_give_many', (db) => as(db, `select public.hr_item_give_many(0, 1, '[{"item": "iron_sword", "qty": 1}]', $1::uuid)`, [idem()])],
  ['hr_store_buyback', (db) => buyback(db), { lands: true }],
  ['hr_imbue_apply', (db) => imbue(db)],
  ['hr_imbue_extend', (db) => extend(db), { lands: true }],
  ['hr_piece_wear', (db, w) => as(db, 'select public.hr_piece_wear(0, $1::uuid, null, $2::uuid)', [w.piece, idem()])],
  ['hr_chest_open', (db, w) => as(db, 'select public.hr_chest_open(0, (select min(chest_id) from public.hr_chests), $1, 1, 0, $2::uuid)', [w.key.key_id, idem()])],
  ['hr_loot_dispatch', (db) => as(db, 'select public.hr_loot_dispatch(0, $1::uuid)', [idem()]), { lands: true, plant: dispatchPlan }],
  ['hr_hunt_preset_save', (db) => as(db, "select public.hr_hunt_preset_save(0, 2, 'Third', $1::uuid)", [idem()])],
  ['hr_hunt_preset_apply', (db) => as(db, 'select public.hr_hunt_preset_apply(0, 1, $1::uuid)', [idem()]), { hunt: 'bar_only' }],
  ['hr_hero_rename', (db) => as(db, "select public.hr_hero_rename(0, 'Corvane', (public.hr_hero_rename_quote($1, 0)->>'price')::bigint, $2::uuid)", [UID, idem()])],
  ['hr_hero_rename_quote', (db) => one(db, 'select public.hr_hero_rename_quote($1, 0)', [UID]), { hunt: (r) => r.available === false && r.why === 'hunt_open' }],
  ['hr_party_join_for', async (db) => { const p = await one(db, 'select public.hr_party_open($1::uuid, 0)', [MATE]); return one(db, 'select public.hr_party_join_for($1::uuid, 0, $2::uuid)', [UID, p]); }],
  ['hr_party_join_bar', async (db) => ({ bar: await one(db, 'select public.hr_party_join_bar($1::uuid, 0, null)', [UID]) }), { hunt: (r) => r.bar === 'hunt_open' }],
  ['hr_party_invite_core', (db) => one(db, "select public.hr_party_invite_core($1::uuid, 0, $2::uuid, 0, 'probe', $3::uuid)", [UID, MATE, idem()])],
  ['hr_party_seat_own, asked', (db) => one(db, 'select public.hr_party_seat_own($1::uuid, 1, 0)', [UID]), { hunt: (r) => r.pending === true, plans: true }],
  ['hr_party_seat_own, asking', (db) => one(db, 'select public.hr_party_seat_own($1::uuid, 0, 1)', [UID]), { hunt: (r) => r.pending === true }],
  ['hr_flame_stoke_set', (db) => as(db, `select public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 0, $1::uuid)`, [idem()])],
  ['hr_hearth_burn', (db) => as(db, "select public.hr_hearth_burn(0, 'den_knot', $1::uuid)", [idem()])],
  ['hr_town_show, a powder', (db) => show(db, 'powder')],
  ['hr_town_show, a round', (db) => show(db, 'round')],
  ['hr_scroll_use', (db) => scroll(db)],
  ['hr_company_wear_apply', (db) => as(db, `select public.hr_company_wear_apply($1::uuid, array[0, 1], '[{"slot": 0, "equip_slot": "weapon", "item": "iron_sword"}]', $2::uuid)`, [UID, idem()]),
    { hunt: (r) => js(r).includes('"why":"busy"') || js(r).includes('"why": "busy"') }],
  ['hr_companion_equip', (db) => as(db, 'select public.hr_companion_equip(0, null, true)')],
  ['hr_carry_over', (db, w) => carry(db, w), { lands: true }],
  ['hr_mold_fill', (db, w) => as(db, 'select public.hr_mold_fill(0, $1::uuid, $2::jsonb, $3::uuid)', [w.mold.bare, js({ [w.mold.part]: 1 }), idem()]), { lands: true }],
  ['hr_mold_empty', (db, w) => as(db, 'select public.hr_mold_empty(0, $1::uuid, $2::uuid)', [w.mold.full, idem()]), { lands: true }],
  ['hr_forge', (db, w) => forge(db, w), { lands: true }],
  /* the two Traits offered are drawn, so what the pick leaves differs from one press to the next */
  ['hr_forge_pick', async (db, w) => { const f = await forge(db, w); if (!f || f.ok !== true) return f;
    return as(db, 'select public.hr_forge_pick(0, $1::uuid, $2, $3::uuid)', [w.piece, await one(db, 'select offer[1] from public.hearth_forgings where piece_id = $1::uuid', [w.piece]), idem()]); }, { lands: true, drawn: true }],
  ['hr_piece_break', (db, w) => as(db, 'select public.hr_piece_break(0, $1::uuid, $2::uuid)', [w.piece, idem()])],
  ['hr_trait_reroll', async (db, w) => as(db, 'select public.hr_trait_reroll(0, $1::uuid, $2::bigint, $3::uuid)', [w.piece, (await reroll(db, w)).fee, idem()]), { lands: true }],
  ['hr_reroll_pick', async (db, w) => as(db, 'select public.hr_reroll_pick(0, $1::uuid, $2, $3::uuid)', [w.piece, await one(db, 'select offer[1] from public.trait_rerolls where piece_id = $1::uuid', [w.piece]), idem()]), { lands: true, plant: offered }],
  ['hr_talent_reset', async (db) => as(db, 'select public.hr_talent_reset(0, $1::bigint, $2::uuid)', [await one(db, "select public.hr_talent_reset_quote($1::uuid, 0)->>'price'", [UID]), idem()]), { lands: true, plant: learned }],
  ['hr_talent_build_use', (db) => as(db, 'select public.hr_talent_build_use(0, 1, 0, $1::uuid)', [idem()]), { lands: true, plant: planned }],
  ['hr_talent_learn, Favored Enemy', async (db) => as(db, "select public.hr_talent_learn(0, $1, '{}'::jsonb, '{}'::jsonb, (select favored[1] from public.hr_talent_config where id), $2::uuid)",
    [await G(db, 'select d.discipline from public.hr_talent_disciplines d where d.role_key = public.hr_hunt_weapon_of($1::uuid, 0)', [UID]), idem()])],
  ['hr_temper_rank', async (db) => as(db, "select public.hr_temper_rank(0, 'weapon', $1::bigint, $2::uuid)", [(await rankQuote(db)).fee, idem()]), { lands: true, plant: kits }],
  ['hr_temper_seat', async (db) => as(db, "select public.hr_temper_seat(0, 'weapon', $1::bigint, $2::uuid)", [await one(db, "select public.hr_temper_seat_price('weapon', 1, $1::int)", [await wornLevel(db)]), idem()]), { lands: true, plant: ranked }],
  ['hr_item_lock', (db) => as(db, "select public.hr_item_lock(0, 'iron_sword', true, $1::uuid)", [idem()]), HELD],
  ['hr_item_lock_many', (db) => as(db, `select public.hr_item_lock_many(0, '["iron_sword"]'::jsonb, true, $1::uuid)`, [idem()]), HELD],
  ['hr_loot_plan_copy', (db) => as(db, 'select public.hr_loot_plan_copy(0, 1, $1::uuid)', [idem()]), HELD],
  ['hr_loot_rule_set', (db) => as(db, "select public.hr_loot_rule_set(0, 'iron_sword', 'keep', $1::uuid)", [idem()]), HELD],
  ['hr_cache_enter', (db) => as(db, "select coalesce(public.hr_cache_enter('cache_open', $1::uuid, 0, $2::uuid, 'cache_open:probe'), '{\"ok\": true}'::jsonb)", [UID, idem()])],
  ['hr_hunt_preset_delete', async (db) => { await db.query('update public.hunt_sessions set preset = 1 where user_id = $1 and ended_at is null', [UID]); return as(db, 'select public.hr_hunt_preset_delete(0, 1, $1::uuid)', [idem()]); }],
];
/* what the hero and its account hold, less what every session writes on its own (the session, the purse the fee left, clocks, versions) */
const held = (db) => one(db, `select jsonb_build_object(
  'bag', (select jsonb_object_agg(slot || ':' || item_id, qty) from public.player_inventory where user_id = $1),
  'worn', (select jsonb_object_agg(slot || ':' || equip_slot, item_id) from public.player_equipment where user_id = $1),
  'bank', (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = $1),
  'pieces', (select jsonb_agg(jsonb_build_array(id, base, worn_slot, worn_equip_slot, stored, traits) order by id) from public.trait_pieces where user_id = $1),
  'setups', (select jsonb_agg(jsonb_build_array(preset, name, gear, pieces) order by slot, preset) from public.player_hunt_presets where user_id = $1),
  'rules', (select jsonb_agg(jsonb_build_array(slot, item_id, locked, loot_rule) order by slot, item_id) from public.player_item_rules where user_id = $1),
  'party', (select jsonb_agg(jsonb_build_array(m.user_id, m.slot) order by m.user_id, m.slot) from public.hunt_party_members m where m.user_id = $1),
  'temper', (select jsonb_agg(jsonb_build_array(slot, equip_slot, rank, seated_tier) order by slot, equip_slot) from public.hero_temper where user_id = $1),
  'rerolls', (select jsonb_agg(jsonb_build_array(piece_id, times, from_trait) order by piece_id) from public.trait_rerolls where user_id = $1),
  'talents', (select jsonb_agg(jsonb_build_array(slot, weapons, hearth, active) order by slot) from public.hero_talents where user_id = $1),
  'names', (select jsonb_agg(name order by slot) from public.character_names where user_id = $1))`, [UID]);
/* an answer without what differs from one press to the next: ids, instants, the envelope */
const plain = (r) => js({ ok: r && r.ok, error: r && r.error, why: r && r.why, pending: r && r.pending, bar: r && r.bar, bar_only: r && r.bar_only, available: r && r.available, slots: r && r.slots });
async function verbsArm(db, M) {
  const bad = [];
  const w = await world(db, M);
  await db.query('savepoint world');
  const seen = {}, good = [];
  for (const where of ['town', 'yard', 'hunt']) {
    if (where === 'yard') await startYard(db);
    if (where === 'hunt') await openHunt(db);
    const world0 = js(await held(db));
    for (const [name, press, o = {}] of VERBS) {
      await db.query('savepoint one_press');
      let r, after, before = world0, paid;
      try {
        if (o.plant) { await o.plant(db, w); before = js(await held(db)); }
        const had = await purse(db);
        r = await press(db, w); after = js(await held(db)); paid = had - await purse(db);
      }
      catch (e) { r = { threw: String(e.message).slice(0, 160) }; }
      await db.query('rollback to savepoint one_press');
      (seen[name] ||= {})[where] = { r, paid, moved: after === undefined ? 'threw' : after === before ? 'nothing' : after };
    }
    await db.query('rollback to savepoint world');
  }
  for (const [name, , o = {}] of VERBS) {
    const { town, yard, hunt } = seen[name];
    if (process.argv.includes('--say')) console.log(`  ${name}: town ${plain(town.r).slice(0, 110)} | yard ${plain(yard.r).slice(0, 90)} | hunt ${plain(hunt.r).slice(0, 90)}`);
    for (const [at, x] of Object.entries(seen[name])) if (x.r && x.r.threw) bad.push(`TT-VERBS ${name}, ${at}: THREW ${x.r.threw}`);
    if (town.r && REFUSED.includes(town.r.error)) bad.push(`TT-VERBS ${name}: CONTROL: in town it answered ${plain(town.r)}`);
    if (plain(yard.r) !== plain(town.r)) bad.push(`TT-VERBS ${name}: at the yard ${js(yard.r).slice(0, 160)}, in town ${plain(town.r).slice(0, 160)}`);
    if (!o.drawn && yard.moved !== town.moved) bad.push(`TT-VERBS ${name}: the yard left the hero other than town did`);
    if (yard.paid !== town.paid) bad.push(`TT-VERBS ${name}: the yard's press cost ${yard.paid} gold, the town's ${town.paid}`);
    if (hunt.paid) bad.push(`TT-VERBS ${name}: out hunting it cost ${hunt.paid} gold`);
    if (town.r && town.r.ok === true) good.push(name);
    if (o.lands && !(town.r.ok === true && yard.r.ok === true && yard.moved !== 'nothing')) bad.push(`TT-VERBS ${name}: it must succeed in town and at the yard: ${plain(town.r).slice(0, 160)} | ${plain(yard.r).slice(0, 160)}`);
    const out = typeof o.hunt === 'function' ? o.hunt(hunt.r) : o.hunt === 'bar_only' ? hunt.r && (hunt.r.bar_only === true || REFUSED.includes(hunt.r.error) || hunt.r.error === 'setup_needs_weapon') : hunt.r && REFUSED.includes(hunt.r.error);
    if (!out) bad.push(`TT-VERBS ${name}: out hunting it answered ${js(hunt.r).slice(0, 200)}`);
    if (hunt.moved !== 'nothing' && !o.plans) bad.push(`TT-VERBS ${name}: out hunting it moved something`);
  }
  /* the arm says something only while most of these really land in town */
  if (good.length < 18) bad.push(`HARNESS: only ${good.length} verbs land in town: ${good.join(', ')}`);
  return bad;
}

/* ── TT-PAY ───────────────────────────────────────────────────────────────── */
async function moveClock(db, sid, fromMs, at) {
  await db.query(`update public.hunt_sessions set entered_at = ${ts(fromMs)} - interval '1 minute', hunt_from = ${ts(fromMs)}, settled_to = ${ts(at)}, next_swing_at = ${ts(at)} where id = $1`, [sid]);
  await db.query(`update public.hunt_instances set settled_to = ${ts(at)}, next_swing_at = ${ts(at)} where id = (select instance_id from public.hunt_sessions where id = $1)`, [sid]);
}
const CUTS = [7350, 13000, 4990, 1040, 29000];
/** The session settled to `to`, through the closed or the viewed door, `between(n)` run after every settle. */
async function settle(db, M, door, sid, to, between) {
  const exec = makeExec(db);
  for (let n = 0; n < 600; n++) {
    const s = (await q(db, 'select settled_to, ended_at from public.hunt_sessions where id = $1', [sid]))[0], at = new Date(s.settled_to).getTime();
    if (s.ended_at || at >= to) return n;
    if (door === 'closed') {
      await db.query('delete from public.hunt_tick_lease');
      const r = (await M.TK.runTick({ exec, atMs: Math.min(to, at + 60000), body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: 60000, hunts: [{ user_id: UID, slot: 0, session_id: sid }] } })).body;
      if (!r.hunts || r.hunts.settled < 1) throw new Error('the tick settled nothing: ' + js(r.hunts || r).slice(0, 300));
    } else {
      const v = await M.HS.settleHunt({ exec, user: UID, slot: 0, mode: 'settle', bucket: null, project: true, live: true, atMs: Math.min(to, at + CUTS[n % CUTS.length]), minWindowMs: 0 });
      if (v.outcome !== 'paid') throw new Error('the viewed settle: ' + js({ o: v.outcome, r: v.reason, d: v.body && v.body.detail }).slice(0, 400));
    }
    if (between) await between(n);
  }
  throw new Error('harness: the session never reached its hour');
}
/* one change after every settle, in turn; each must land. `own`: the gold the buys cost and the XP the scroll holds, theirs and not the training's */
const change = (db, w, own) => {
  const need = async (what, p) => { const r = await p; if (!r || r.ok !== true) throw new Error(`${what} between settles answered ${js(r).slice(0, 220)}`); };
  const wear = (gear) => as(db, 'select public.hr_company_wear_apply($1::uuid, array[0], $2::jsonb, $3::uuid)', [UID, js(Object.entries(gear).map(([k, item]) => ({ slot: 0, equip_slot: k, item }))), idem()])
    .then((r) => (r.heroes && r.heroes[0] && r.heroes[0].wore ? r : { ...r, ok: false, envelopes: null }));
  const steps = [
    () => need('a weapon swap', wear({ weapon: 'iron_sword' })), () => need('a Rare', as(db, 'select public.hr_piece_wear(0, $1::uuid, null, $2::uuid)', [w.piece, idem()])),
    () => need('a move to Storage', as(db, `select public.hr_bank_move_many(0, '[{"item": "cooked_shrimp", "dir": "deposit"}]', $1::uuid)`, [idem()])),
    () => need('a weapon swap back', wear({ weapon: 'steel_sword', helmet: 'steel_helm' })),
    () => need('a move from Storage', as(db, `select public.hr_bank_move_many(0, '[{"item": "cooked_shrimp", "dir": "withdraw"}]', $1::uuid)`, [idem()])),
    () => need('the saved setup', as(db, 'select public.hr_hunt_preset_apply(0, 1, $1::uuid)', [idem()])),
    () => need('no companion', as(db, 'select public.hr_companion_equip(0, null, true)')),
    () => need('a gift', as(db, "select public.hr_item_give(0, 1, 'bronze_platebody', 1, $1::uuid)", [idem()])),
    () => need('the gift back', as(db, "select public.hr_item_give(1, 0, 'bronze_platebody', 1, $1::uuid)", [idem()])),
  ];
  /* once each, first: a show has a day's cap and a queue, a scroll is used up, an imbuement costs its fee and a Talent is learned */
  const buy = (what, press) => async () => { const g = await purse(db); await need(what, press()); own.gold += g - await purse(db); };
  const once = [
    buy('a powder on the Great Hearth', () => show(db, 'powder')), buy('a round at the Tavern', () => show(db, 'round')),
    async () => { await need('the scroll', scroll(db)); own.xp += SCROLL.melee; own.level += SCROLL.level; },
    buy('an imbuement', () => imbue(db)),
    buy('a Talent', async () => as(db, "select public.hr_talent_learn(0, $1, '{}'::jsonb, '{}'::jsonb, (select favored[1] from public.hr_talent_config where id), $2::uuid)",
      [await one(db, 'select d.discipline from public.hr_talent_disciplines d where d.role_key = public.hr_hunt_weapon_of($1::uuid, 0)', [UID]), idem()])),
  ];
  const run = (n) => (n < once.length ? once[n]() : steps[(n - once.length) % steps.length]());
  return Object.assign(run, { count: once.length + steps.length });
};
const MINUTES = 16;   // one closed settle a minute, so every change above gets its turn
async function payArm(db, M) {
  const bad = [];
  for (const door of ['closed', 'viewed']) {
    const got = {};
    for (const busy of [false, true]) {
      got[busy] = await H.inTx(db, async () => {
        const w = await world(db, M);
        const sid = await startYard(db, { hours: 2 });
        await moveClock(db, sid, A - HOUR + 8 * 60000, A);
        const g0 = await purse(db), xp0 = Number(await one(db, "select xp from public.player_skills where user_id = $1 and slot = 0 and skill_id = 'melee'", [UID]));
        const levelXp = async () => Number(await one(db, 'select level_xp from public.player_state where user_id = $1 and slot = 0', [UID])), lv0 = await levelXp();
        const own = { gold: 0, xp: 0, level: 0 }, act = busy ? change(db, w, own) : null;
        const n = await settle(db, M, door, sid, A + MINUTES * 60000, act);
        if (busy && n < act.count) bad.push(`HARNESS: ${door}: only ${n} settles, so not every change was made`);
        if (busy && !(own.gold > 0 && own.xp > 0)) bad.push(`HARNESS: ${door}: no buy or no scroll landed: ${js(own)}`);
        const s = (await q(db, 'select settled_to, ended_at, end_reason, hours_limit from public.hunt_sessions where id = $1', [sid]))[0];
        return { n, said: js({ xp: Number(await one(db, "select xp from public.player_skills where user_id = $1 and slot = 0 and skill_id = 'melee'", [UID])) - xp0 - own.xp, level: await levelXp() - lv0 - own.level, paid: g0 - await purse(db) - own.gold,
          to: new Date(s.settled_to).getTime() - A, end: s.end_reason, hours: s.hours_limit,
          other: await one(db, "select jsonb_object_agg(skill_id, xp) from public.player_skills where user_id = $1 and slot = 0 and skill_id <> 'melee'", [UID]) }) };
      });
    }
    if (got[true].said !== got[false].said) bad.push(`TT-PAY ${door}: with changes ${got[true].said}, left alone ${got[false].said}`);
    if (JSON.parse(got[false].said).xp !== MINUTES * 600) bad.push(`TT-PAY ${door}: ${MINUTES} minutes left alone paid ${got[false].said}`);
  }
  return bad;
}

/* ── TT-ITEM ──────────────────────────────────────────────────────────────── */
async function itemArm(db, M) {
  const bad = [];
  await db.query("update public.hr_feature_switches set scope = 'all' where switch_id = 'training_gear'").catch(() => {});
  const [g] = await q(db, "select item_id, hours_ms from public.hr_training_gear where skill = 'melee' order by hours_ms limit 1");
  const units = (extra = '') => one(db, `select (select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and item_id = $2) + (select coalesce(sum(qty), 0) from public.account_bank where user_id = $1 and item_id = $2)${extra}`, [UID, g.item_id]).then(Number);
  const bank = () => one(db, "select coalesce((select banked_ms from public.player_training_gear where user_id = $1 and slot = 0 and skill = 'melee'), 0)", [UID]).then(Number);
  const boosted = async (sid) => Number(await one(db, "select coalesce(sum((l.meta->>'boost_ms')::bigint), 0) from public.player_ledger l where l.session_id = $1 and l.meta ? 'boost_ms'", [sid]));
  const xpNow = async () => Number(await one(db, "select xp from public.player_skills where user_id = $1 and slot = 0 and skill_id = 'melee'", [UID]));
  const scene = async (n) => {
    await world(db, M);
    await put(db, 0, g.item_id, n);
    if (Number(await one(db, "select public.hr_training_gear_budget($1::uuid, 0, 'melee')", [UID])) !== n * Number(g.hours_ms)) throw new Error('the training item is switched off');
    const sid = await startYard(db);
    await moveClock(db, sid, A - 60000, A);
    return sid;
  };
  const step = (sid, exec, to) => M.HS.settleHunt({ exec, user: UID, slot: 0, mode: 'settle', bucket: null, project: true, live: true, atMs: to, minWindowMs: 0 });
  const MOVES = [
    ['given away', () => as(db, 'select public.hr_item_give(0, 1, $1, 1, $2::uuid)', [g.item_id, idem()])],
    ['stored', () => as(db, 'select public.hr_bank_move_many(0, $1::jsonb, $2::uuid)', [js([{ item: g.item_id, dir: 'deposit' }]), idem()])],
  ];
  for (const [how, move] of MOVES) {
    /* CONTROL: held, it pays its extra; gone before the settle reads, the plain rate, and the unit is whole somewhere */
    await H.inTx(db, async () => {
      const sid = await scene(1), x0 = await xpNow();
      const r = await move();
      if (!r || r.ok !== true) bad.push(`TT-ITEM ${how}: the move answered ${js(r).slice(0, 200)}`);
      await step(sid, makeExec(db), A + 60000);
      if (await xpNow() - x0 !== 600) bad.push(`TT-ITEM ${how} before a settle: the minute paid ${await xpNow() - x0} XP, not 600`);
      if (await units() !== 1 || await bank() !== 0) bad.push(`TT-ITEM ${how}: ${await units()} units and ${await bank()} ms banked, from one`);
    });
    /* THE RACE: the item leaves after the settle read its time and before the save. The save is refused or replayed at the plain rate, never paid */
    await H.inTx(db, async () => {
      const sid = await scene(1), x0 = await xpNow(), plainExec = makeExec(db);
      let raced = 0;
      const exec = async (sql, params) => {
        if (!raced && /hr_hunt_apply/.test(sql)) { raced++; const r = await move(); if (!r || r.ok !== true) bad.push(`TT-ITEM ${how} in the gap answered ${js(r).slice(0, 200)}`); }
        return plainExec(sql, params);
      };
      const v = await step(sid, exec, A + 60000);
      if (!raced) bad.push(`HARNESS: ${how}: the settle never reached its save`);
      const paid = await xpNow() - x0;
      if (paid !== 0 && paid !== 600) bad.push(`TT-ITEM ${how} between the read and the save: ${paid} XP (${v.outcome} ${v.reason || ''})`);
      if (await units() !== 1 || await bank() !== 0) bad.push(`TT-ITEM ${how} in the gap: ${await units()} units and ${await bank()} ms banked, from one`);
      await step(sid, plainExec, A + 120000);
      if (await xpNow() - x0 !== 1200) bad.push(`TT-ITEM ${how} in the gap: two minutes came to ${await xpNow() - x0} XP, not 1200`);
    });
  }
  await H.inTx(db, async () => {
    const sid = await scene(2), x0 = await xpNow();
    await step(sid, makeExec(db), A + 60000);
    if (await xpNow() - x0 !== BOOSTED) bad.push(`TT-ITEM CONTROL: a held item's minute paid ${await xpNow() - x0} XP, not ${BOOSTED}`);
    const r = await MOVES[0][1]();
    if (!r || r.ok !== true || await units() !== 1) bad.push(`TT-ITEM the second item given away: ${js(r).slice(0, 160)}, ${await units()} units left`);
    if (await bank() !== Number(g.hours_ms) - 60000 || await boosted(sid) !== 60000) bad.push(`TT-ITEM the opened item's bank holds ${await bank()} ms, ${await boosted(sid)} ms played`);
  });
  return bad;
}

/* ── TT-QUIET ─────────────────────────────────────────────────────────────── */
async function quietArm(db, M) {
  const bad = [];
  const w = await world(db, M);
  await db.query("insert into public.account_bank (user_id, item_id, qty) values ($1, 'cooked_shrimp', 400) on conflict (user_id, item_id) do update set qty = 400", [UID]);
  await db.query('update public.player_hunt_active set action_set = 1, gear_set = null where user_id = $1 and slot = 0', [UID]);
  /* the setup in use holds no gear yet, so whatever weapon the hero wears it is this setup's to follow (hr_setup_gear_write) */
  await db.query("update public.player_hunt_presets set gear = '{}'::jsonb, pieces = '{}'::jsonb where user_id = $1 and slot = 0 and preset = 1", [UID]);
  const stock = () => one(db, `select jsonb_build_array((select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = $1 and slot = 0), (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = $1))`, [UID]).then(js);
  const setups = () => one(db, 'select jsonb_agg(jsonb_build_array(preset, gear, pieces) order by preset) from public.player_hunt_presets where user_id = $1 and slot = 0', [UID]).then(js);
  await db.query("insert into public.hero_worn_imbue (user_id, slot, equip_slot, imbue_id, band, quality, ms_left) values ($1, 0, 'weapon', 'brute_edge', 1, 'plain', 7200000) on conflict (user_id, slot, equip_slot) do update set ms_left = 7200000", [UID]);
  const left = () => one(db, "select ms_left from public.hero_worn_imbue where user_id = $1 and slot = 0 and equip_slot = 'weapon'", [UID]).then(Number);
  /* the next one waits in Storage, and two hours is short of a whole window: a hunt's start takes it (2755), a training start does not */
  await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, (select item_id from public.hr_imbue_rules where imbue_id = \'brute_edge\'), 1) on conflict (user_id, item_id) do update set qty = 1', [UID]);
  await db.query('savepoint quiet');
  const s0 = await stock(), p0 = await setups();
  const sid = await startYard(db);
  if (await stock() !== s0 || Number(await one(db, 'select count(*) from public.hunt_bag where session_id = $1', [sid])) !== 0) bad.push('TT-QUIET a training start moved the hero\'s supplies: ' + (await stock()).slice(0, 200));
  await moveClock(db, sid, A - 60000, A);
  await M.HS.settleHunt({ exec: makeExec(db), user: UID, slot: 0, mode: 'settle', bucket: null, project: true, live: true, atMs: A + 60000, minWindowMs: 0 });
  if (await left() !== 7200000) bad.push(`TT-QUIET a minute at the yard took ${7200000 - await left()} ms off the imbuement`);
  const r = await as(db, 'select public.hr_piece_wear(0, $1::uuid, null, $2::uuid)', [w.piece, idem()]);
  if (!r || r.ok === false) bad.push('TT-QUIET the Rare would not go on: ' + js(r).slice(0, 160));
  await db.query("select public.hr_hunt_close($1::uuid, 'left', now(), true)", [sid]);
  if (await setups() !== p0) bad.push('TT-QUIET what a training hero wore was written into a saved setup');
  const hp = (await q(db, "select hp, (public.hr_vitals_of($1::uuid, 0)->>'max_hp')::int as top from public.player_state where user_id = $1 and slot = 0", [UID]))[0];
  if (hp.hp !== hp.top) bad.push(`TT-QUIET the hero came back at ${hp.hp} of ${hp.top} HP`);
  await db.query('rollback to savepoint quiet');
  /* CONTROL: in a hunt the imbuement runs and the setup in use follows */
  const hid = await openHunt(db);
  if (await setups() === p0) bad.push('TT-QUIET CONTROL: the setup in use did not follow a hero who went hunting');
  await db.query('update public.hunt_sessions set settled_to = hunt_from where id = $1', [hid]);
  await db.query("update public.hunt_sessions set settled_to = hunt_from + interval '1 minute' where id = $1", [hid]);
  const life = Number(await one(db, "select public.hr_imbue_life_ms('plain')"));
  if (await left() !== 7140000 + life) bad.push(`TT-QUIET CONTROL: a hunt's start and a hunted minute left the imbuement ${await left()} ms, want the next one's ${life} on top of 7140000`);
  return bad;
}

/* ── TT-EDGE ──────────────────────────────────────────────────────────────── */
async function edgeArm(db, M) {
  const bad = [];
  await world(db, M);
  const { runEquip } = await edge('equip.js'), { runEat } = await edge('eat.js');
  const exec = makeExec(db), worn = () => one(db, "select item_id from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'weapon'", [UID]);
  const fish = () => one(db, "select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'trout'", [UID]).then(Number);
  const calm = () => db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await db.query('savepoint edge');
  const sid = await startYard(db);
  await calm();
  let r = await runEquip({ exec, user: UID, slot: 0, intentId: idem(), equip: { weapon: 'iron_sword' } });
  if (r.status !== 200 || await worn() !== 'iron_sword') bad.push(`TT-EDGE gear at the yard answered ${r.status} ${js(r.body).slice(0, 200)}`);
  if (await one(db, 'select ended_at from public.hunt_sessions where id = $1', [sid])) bad.push('TT-EDGE changing gear ended the training');
  await calm();
  await db.query('update public.player_state set hp = 5 where user_id = $1 and slot = 0', [UID]);
  const had = await fish();
  r = await runEat({ exec, user: UID, slot: 0, intentId: idem(), item: 'trout' });
  if (r.body.error !== 'already_full' || await fish() !== had) bad.push(`TT-EDGE a plain food at the yard answered ${r.status} ${js(r.body).slice(0, 160)} and left ${await fish()} of ${had}`);
  await db.query('rollback to savepoint edge');
  await openHunt(db);
  await calm();
  const was = await worn();
  r = await runEquip({ exec, user: UID, slot: 0, intentId: idem(), equip: { weapon: 'iron_sword' } });
  if (r.body.error !== 'hunt_open' || await worn() !== was) bad.push(`TT-EDGE gear in a hunt answered ${r.status} ${js(r.body).slice(0, 200)}`);
  await calm();
  r = await runEat({ exec, user: UID, slot: 0, intentId: idem(), item: 'cooked_shrimp' });
  if (r.body.error !== 'hunt_open') bad.push(`TT-EDGE eating in a hunt answered ${r.status} ${js(r.body).slice(0, 200)}`);
  return bad;
}

const ARMS = { verbs: verbsArm, pay: payArm, item: itemArm, quiet: quietArm, edge: edgeArm };
/* ── the proof ────────────────────────────────────────────────────────────── */
const MUTANTS = [
  { name: 'every session is a hunt again', fn: 'public.hr_hunt_away(text)', find: 'and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = p_hunt)', repl: '', arm: 'verbs', want: /TT-VERBS hr_bank_move_many: at the yard/ },
  { name: 'a hunt is no hunt', fn: 'public.hr_hunt_away(text)', find: 'select p_hunt is not null and', repl: 'select false and', arm: 'verbs', want: /TT-VERBS hr_talent_reset: out hunting/ },
  { name: 'the company dresses a hunting hero', fn: 'public.hr_company_wear_apply(uuid,integer[],jsonb,uuid)', find: 'or (v_s.id is not null and not public.hr_hunt_away(v_s.hunt_id))', repl: 'or v_s.id is not null', arm: 'verbs', want: /TT-VERBS hr_company_wear_apply: out hunting/ },
  { name: 'the item time is not proved again', fn: 'public.hr_training_window(uuid,integer,text,timestamp with time zone,timestamp with time zone,jsonb)', find: 'if v_claim > public.hr_training_gear_budget(p_user, p_slot, v_t.skill) then', repl: 'if false then', and: ['if not public.hr_training_gear_spend(p_user, p_slot, v_t.skill, v_claim) then', 'if false then'], arm: 'item', want: /TT-ITEM (given away|stored) between the read and the save/ },
  { name: 'a start packs the bag', fn: 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)', find: 'if p_bag is null or not public.hr_hunt_away(p_hunt) then', repl: 'if p_bag is null then', arm: 'quiet', want: /TT-QUIET a training start moved/ },
  { name: 'an imbuement runs at the yard', fn: 'public.hr_flame_temper_settle()', find: 'if not public.hr_hunt_away(new.hunt_id) then return null; end if;', repl: '', arm: 'quiet', want: /TT-QUIET a minute at the yard/ },
  { name: 'a training start takes the next imbuement out of Storage', fn: 'public.hr_imbue_enter()', find: 'if not public.hr_hunt_away(new.hunt_id) then return null; end if;', repl: '', arm: 'quiet', want: /TT-QUIET a training start moved/ },
  { name: 'a training hero cannot imbue', fn: 'public.hr_imbue_apply(integer,text,text,bigint,uuid)', find: 'if public.hr_hunt_away(v_s.hunt_id) then', repl: 'if v_s.id is not null then', arm: 'verbs', want: /TT-VERBS hr_imbue_apply: at the yard/ },
  { name: 'a training hero cannot add hours', fn: 'public.hr_imbue_extend(integer,text,text,uuid)', find: 'if public.hr_hunt_away(v_s.hunt_id) then', repl: 'if v_s.id is not null then', arm: 'verbs', want: /TT-VERBS hr_imbue_extend: at the yard/ },
  { name: 'a hunting hero may add hours', fn: 'public.hr_imbue_extend(integer,text,text,uuid)', find: 'if public.hr_hunt_away(v_s.hunt_id) then', repl: 'if false then', arm: 'verbs', want: /TT-VERBS hr_imbue_extend: out hunting/ },
  { name: 'a setup follows a training hero', fn: 'public.hr_setup_gear_follow()', find: 'if not public.hr_hunt_away(new.hunt_id) then return null; end if;', repl: '', arm: 'quiet', want: /TT-QUIET what a training hero wore/ },
];

async function boot() {
  const b = await bootReplay();
  await H.pinDice(b.db);
  await b.db.query('update public.hr_hunt_config set enabled = true where id');
  await b.db.query('update public.hr_tick_config set enabled = true where id');
  return { db: b.db, M: await H.loadEdge(H.ROOT) };
}
async function runArm(db, M, name) {
  try { return ['pay', 'item'].includes(name) ? await ARMS[name](db, M) : await H.inTx(db, () => ARMS[name](db, M)); }
  catch (e) { return ['TT-' + name.toUpperCase() + ' THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; }
}
async function main() {
  let b;
  try { b = await boot(); } catch (e) { console.error('training-in-town-db: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  const { db, M } = b;
  if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    let escaped = 0;
    for (const m of list) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('');
      let body = def;
      for (const [find, repl] of [[m.find, m.repl], ...(m.and ? [m.and] : [])]) {
        if (body.split(find).length !== 2) { console.error(`HARNESS: ${m.fn} has no single ${js(find.slice(0, 70))}`); process.exit(2); }
        body = body.replace(find, () => repl);
      }
      await db.exec(body);
      let got;
      try { got = await runArm(db, M, m.arm); } finally { await db.exec(def); }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got.find((x) => m.want.test(x)) || got[0] || 'every check held').slice(0, 170)}`);
    }
    console.log(escaped ? `training-in-town-db --mutate: ${escaped} ESCAPED` : `training-in-town-db --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  const bad = [];
  for (const name of Object.keys(ARMS)) {
    if (only && name !== only) continue;
    const got = await runArm(db, M, name);
    console.log((got.length ? '✗ ' : '✓ ') + name);
    bad.push(...got);
  }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? `training-in-town-db: ${bad.length} FAILED` : `training-in-town-db: green (${VERBS.length} town verbs answer a training hero as in town, a hunting one is refused, and the pay never moved)`);
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
