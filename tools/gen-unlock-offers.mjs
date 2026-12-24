#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-unlock-offers.mjs — THE UNLOCK PRICE + PREREQUISITE CATALOGUE.
//
//   node tools/gen-unlock-offers.mjs            → (re)write the generated migration
//   node tools/gen-unlock-offers.mjs --check    → exit 1 if the committed file differs
//   node tools/gen-unlock-offers.mjs --report   → print the extraction
//
// ── WHY THIS ONE IS IN SQL WHEN shop_buy's PRICE IS IN JS ───────────────
// The 2026-08-15 architecture decision is "rules → JavaScript, bookkeeping →
// a database function", and it stands. This is the bookkeeping side of it, and
// the reason is the merge rule rather than the price:
//
//   `shop_buy` proposes `gold: -N` and hr_apply re-validates the ONE invariant
//   that matters for an item purchase — the balance may not go negative. An
//   over-cheap price would be an Edge bug bounded by the ledger.
//
//   A ROOM RUNG IS A LEVEL. Its invariant is not "the balance stays positive",
//   it is "value = GREATEST(existing, granted), on the ladder, above the
//   prerequisite" — and `hr_apply` structurally cannot express it, which is why
//   'unlock' is deliberately absent from its delta allowlist. The verb needs a
//   second writer, and a second writer that ACCEPTED A PRICE would make the
//   Edge Function the author of a permanent capability's cost. So the RPC takes
//   an OFFER ID and reads the price here. The Edge cannot propose a cheaper
//   Kitchen because it cannot propose a price at all.
//
// ── WHAT IT EMITS ───────────────────────────────────────────────────────
//   public.hr_unlock_offers — one row per AUTHORED unlock-granting offer:
//     price (gold + item lines), the unlock id and RUNG it grants, and — for
//     the sellable ones — the two prerequisites the server enforces:
//       req_property_tier  the homestead tier the purchase needs
//       req_item           the dungeon blueprint it consumes, if any
//     Unsellable offers are rows too, carrying `refusal`, so a real offer this
//     build cannot sell is refused BY NAME rather than as "unknown".
//
// ── THE THREE SOURCES, AND WHY THE PREREQUISITES CANNOT LIVE IN THE EDGE ─
//   supabase/functions/hr-accrue/unlock-catalogue.js
//                             THE ELIGIBILITY PREDICATE. Imported, never
//                             restated — the Edge module and this table are one
//                             derivation read twice.
//   src/legacy.js   ROOMS     each rung's own `tier` gate (b227's ladder: L4
//                             needs a Manor, L5 a Castle or a Keep).
//   src/features/homestead.js TIERS
//                             which property tier first opens each room, and the
//                             tier ladder itself.
//   Both of the last two are CLASSIC SCRIPTS. Deno cannot import them and ESM
//   cannot either — which is exactly why src/data/shops.js and src/data/perks.js
//   exist as generated copies. The prerequisites therefore cannot be checked in
//   the Edge Function at all, and that is the better outcome: they are checked
//   in SQL against the character's own server-side property tier, under the same
//   lock as the gold debit, where the Edge cannot forget them.
//
// ⚠ NOT ONE GAME MAGNITUDE IS COPIED. No bonus, no noBurn, no rung payload.
//   A price and a prerequisite edge are bookkeeping: they say what a purchase
//   COSTS and what it REQUIRES, never what it DOES.
//
// PURE ESM, Node only. Writes one file.
// ════════════════════════════════════════════════════════════════════════

import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

import { makeDie } from './lib/slice-literal.mjs';
import { generatedTarget } from './lib/generated-target.mjs';
import { SHOP_OFFERS } from '../src/data/shops.js';
import { ITEMS } from '../src/data/items.js';
import { PROPERTY_TIERS, ROOM_RUNGS, HELD_HOME_OFFERS, HELD_HOME_ROOMS } from '../src/data/homestead-tiers.js';
import { reachableSources } from '../src/data/catalogue-coherence.js';
import {
  UNLOCK_OFFERS, UNLOCK_REFUSALS, ALL_UNLOCK_OFFER_IDS,
} from '../supabase/functions/hr-accrue/unlock-catalogue.js';
import { basename } from 'node:path';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const die = makeDie('gen-unlock-offers');

const argv = process.argv.slice(2);
const CHECK = argv.includes('--check');
const REPORT = argv.includes('--report');
/* THE OUTPUT: the newest migration this tool wrote, in apply order (tools/lib/generated-target.mjs); an
   APPLIED one is never rewritten - `--new <slug>` starts the next forward file. */
const OUT = generatedTarget(ROOT, 'gen-unlock-offers.mjs', argv, { write: !CHECK && !REPORT, die });


/* ══════════════════════════════════════════════════════════════════════════
   1 · THE PREREQUISITES, EXTRACTED FROM THE TWO CLASSIC SCRIPTS
   ══════════════════════════════════════════════════════════════════════════ */
/* The two tables moved out of the deleted client into src/data/homestead-tiers.js
   (2026-10-17, verbatim). The emitted SQL still names their old homes in its
   prose, so the committed migration stays byte-identical. */
const ROOMS = Object.fromEntries(Object.entries(ROOM_RUNGS).map(([id, levels]) => [id, { levels }]));
const TIERS = PROPERTY_TIERS;

/** The property tier at which room `id` may first be built — homestead.js
    `roomMinTier`, which is the SAME function `upgradeRoom` gates with. */
function roomMinTier(id) {
  for (let i = 0; i < TIERS.length; i++) {
    if ((TIERS[i].rooms || []).indexOf(id) >= 0) return i;
  }
  /* homestead.js returns 1 for an unknown/legacy room. Here that would be a
     GUESS about a gate, on a purchase the server is about to own, so it is a
     build failure instead. */
  return die(`room "${id}" is opened by no property tier in homestead.js TIERS — `
    + 'roomMinTier would default it to 1, which is a guess about a gate this table exists to state.');
}

/** The whole gate on `room:<id>` rung `n`: the room's own minimum tier, then
    the rung's own if it asks for more (b227 — `roomRungGate`). */
function roomRungTier(id, n) {
  const r = ROOMS[id];
  if (!r || !Array.isArray(r.levels)) die(`src/legacy.js ROOMS has no room "${id}"`);
  const rung = r.levels[n - 1];
  if (!rung) die(`ROOMS.${id} sells no rung ${n}, but src/data/shops.js prices one`);
  return Math.max(roomMinTier(id), Number(rung.tier) || 0);
}

/** The blueprint item a room rung REQUIRES and CONSUMES, or null. Derived from
    ITEMS' own `unlocks: '<room>.<rung>'`, exactly as `upgradeRoom` reads it —
    the "housing blueprints were INERT" P0 in reverse: a server that sold the
    rung without the blueprint would sell it strictly cheaper than the client. */
function blueprintFor(roomId, n) {
  const key = `${roomId}.${n}`;
  const hits = Object.keys(ITEMS).filter((k) => ITEMS[k] && ITEMS[k].unlocks === key);
  if (hits.length > 1) die(`two blueprints claim ${key}: ${hits.join(', ')}`);
  return hits[0] || null;
}

/* ── C5(b) — TWO PRICE SOURCES, PROVEN EQUAL ────────────────────────────────
   `src/data/shops.js` is generated from `src/legacy.js` ROOMS by
   tools/gen-shops.mjs; this file reads the SAME ROOMS table for the tier gate.
   That makes the rung's cost visible from BOTH sides here, once, and a price
   the server charges that is not the price the room table states is the exact
   `unifyObject` failure this whole program exists to prevent. Observed equal is
   not proven equal, so it is asserted at generation time — the only moment both
   objects are in one process. */
function assertRoomCostMatches(o, roomId) {
  const rung = ROOMS[roomId].levels[o.value - 1];
  const want = rung && rung.cost ? rung.cost : null;
  if (!want) die(`ROOMS.${roomId} rung ${o.value} has no cost, but the shop prices one`);
  const have = { gold: o.gold, ...o.items };
  const keys = [...new Set([...Object.keys(want), ...Object.keys(have)])].sort();
  const diff = keys
    .filter((k) => Number(want[k] || 0) !== Number(have[k] || 0))
    .map((k) => `${k}: legacy ROOMS says ${want[k] ?? 0}, the offer catalogue says ${have[k] ?? 0}`);
  if (diff.length) {
    die(`${o.id} — THE TWO PRICE SOURCES DISAGREE:\n    ${diff.join('\n    ')}\n`
      + '  src/data/shops.js is GENERATED from src/legacy.js ROOMS, so this can only mean one of\n'
      + '  them is stale. Re-run node tools/gen-shops.mjs and read the diff. Shipping this table\n'
      + '  would make the server charge a price the room screen does not show.');
  }
}

/* The same two-sources proof for a property tier (designer 2026-10-22): src/data/homestead-tiers.js still asked for
   `ashlar`, an item cut with Stonemason on 2026-10-14, while src/data/shops.js charged fittings, beams and keystones.
   A cost the property ladder states that the server does not charge is refused here. */
/* ONE PRICE (v0.2.30 integration): the shop row IS the price. The ladder states what a tier opens and nothing else, so a
   second copy that could drift cannot exist: a tier carrying `cost` is refused, and so is a row that grants a tier the
   ladder does not have, under another id, for no gold, or for an item that does not exist. */
const PROPERTY_SOLD = new Set();
function assertPropertyCostMatches(o) {
  const tier = TIERS[o.value];
  if (!tier || o.value < 1) die(`${o.id} grants property tier ${o.value}, which the ladder (homestead-tiers.js PROPERTY_TIERS) does not sell`);
  if (Object.prototype.hasOwnProperty.call(tier, 'cost')) {
    die(`PROPERTY_TIERS[${o.value}] (${tier.id}) states a cost: a property's price lives ONLY in src/data/shops.js (${o.id})`);
  }
  if (o.id !== 'property.' + tier.id) die(`${o.id} grants ${tier.id} (tier ${o.value}) under another id; the row is property.${tier.id}`);
  if (!(Number(o.gold) > 0)) die(`${o.id} costs no gold`);
  const ghosts = Object.keys(o.items || {}).filter((k) => !ITEMS[k]);
  if (ghosts.length) die(`${o.id} asks for items that are not in src/data/items.js: ${ghosts.join(', ')}`);
  if (PROPERTY_SOLD.has(o.value)) die(`property tier ${o.value} (${tier.id}) is sold by two rows`);
  PROPERTY_SOLD.add(o.value);
}

/** The prerequisite pair for one sellable offer. */
function prereqOf(o) {
  const ns = o.unlockId.slice(0, o.unlockId.indexOf(':'));
  if (ns === 'room') {
    const roomId = o.unlockId.slice('room:'.length);
    assertRoomCostMatches(o, roomId);
    return { tier: roomRungTier(roomId, o.value), item: blueprintFor(roomId, o.value) };
  }
  if (ns === 'property') {
    /* THE SPINE. Tier k requires tier k-1, and that is the ONLY thing standing
       between a rich player and buying Castle from a bedroll: each
       property tier is its own unlock id with a ONE-RUNG ladder, so
       hr_unlocks' rung check is vacuous here by construction. Stated as an
       edge, in a table, rather than as a special case in the RPC. */
    assertPropertyCostMatches(o);
    return { tier: o.value - 1, item: null };
  }
  return die(`no prerequisite rule for namespace "${ns}" — every sellable namespace needs one, `
    + 'or the server sells a gate it cannot see');
}

/* ══════════════════════════════════════════════════════════════════════════
   2 · THE ROWS
   ══════════════════════════════════════════════════════════════════════════ */
const rows = [];
for (const id of [...ALL_UNLOCK_OFFER_IDS].sort()) {
  const sell = Object.prototype.hasOwnProperty.call(UNLOCK_OFFERS, id) ? UNLOCK_OFFERS[id] : null;
  if (!sell) {
    const authored = SHOP_OFFERS.find((o) => o.id === id);
    const g = (authored.grant || []).find((x) => x && x.kind === 'unlock');
    rows.push({
      offer_id: id,
      table_name: authored.table,
      name: authored.name,
      unlock_id: g ? g.id : null,
      value: g && Number.isFinite(g.amount) ? g.amount : null,
      gold: null,
      items: null,
      req_property_tier: null,
      req_item: null,
      refusal: UNLOCK_REFUSALS[id],
    });
    continue;
  }
  const pre = prereqOf(sell);
  if (pre.item && !ITEMS[pre.item]) die(`blueprint ${pre.item} is not in src/data/items.js`);
  rows.push({
    offer_id: id,
    table_name: sell.table,
    name: sell.name,
    unlock_id: sell.unlockId,
    value: sell.value,
    gold: sell.gold,
    items: sell.items,
    req_property_tier: pre.tier,
    req_item: pre.item,
    refusal: null,
  });
}
/* ONE PRICE, the other half: every tier above the Camp is bought, by exactly one row (assertPropertyCostMatches),
   or held by name until its content exists (homestead-tiers.js HELD_HOME_OFFERS). */
for (let t = 1; t < TIERS.length; t++) {
  if (!PROPERTY_SOLD.has(t) && !HELD_HOME_OFFERS.includes('property.' + TIERS[t].id)) die(`property tier ${t} (${TIERS[t].id}) has no shop row in src/data/shops.js: nothing sells it`);
}
/* A PRICE A PLAYER CAN PAY (lane c-house-pelts): no sellable row names an item with no door a player can walk through
   (catalogue-coherence.js reachableSources; "has a monster row" is not enough: the Bear Pelt had six, on monsters no
   ground spawns). Stated here and, for the row the apply really wrote, in the self-check below. */
const reachable = reachableSources();
const costedItems = new Set(rows.flatMap((r) => Object.keys(r.items || {})));
const noDoor = [...costedItems].filter((id) => !reachable.has(id)).sort();
if (noDoor.length) die(`sellable unlock offers cost items no player can reach: ${noDoor.join(', ')}. Source the item, re-cost the row, or hold it (HELD_HOME_OFFERS).`);
const heldRowIds = rows.filter((r) => HELD_HOME_OFFERS.includes(r.offer_id)).map((r) => r.offer_id);
if (heldRowIds.length !== HELD_HOME_OFFERS.length) die(`HELD_HOME_OFFERS names rows the catalogue does not have: ${HELD_HOME_OFFERS.filter((id) => !heldRowIds.includes(id)).join(', ')}`);
const allCosted = new Set(SHOP_OFFERS.filter((o) => (o.grant || []).some((g) => g && g.kind === 'unlock')).flatMap((o) => (o.cost || []).filter((c) => c.kind === 'item').map((c) => c.id)));
const deadItems = [...allCosted].filter((id) => !reachable.has(id)).sort();
/* ROOMS HELD WHOLE (homestead-tiers.js HELD_HOME_ROOMS; the Trophy Room, 2026-11-20): every rung refused by the predicate, and
   every other room keeps a rung to sell. The self-check below buys both ways through hr_unlock_buy. */
const roomIds = [...new Set(rows.filter((r) => r.table_name === 'room' && r.unlock_id).map((r) => r.unlock_id))].sort();
const heldRooms = HELD_HOME_ROOMS.map((r) => 'room:' + r);
const strayHeld = heldRooms.filter((id) => !roomIds.includes(id));
if (strayHeld.length) die(`HELD_HOME_ROOMS names rooms the catalogue does not have: ${strayHeld.join(', ')}`);
const unsold = roomIds.filter((id) => !heldRooms.includes(id) && !rows.some((r) => r.unlock_id === id && r.value === 1 && r.refusal === null));
if (unsold.length) die(`rooms that are not held sell no first rung: ${unsold.join(', ')}`);
/* THE DEED LADDER (src/data/shops.js property.*; Tyler 2026-11-20, call 26-3): every tier sellable, one each, its gold climbing. The self-check
   below buys them in order through hr_unlock_buy. */
const deedLadder = rows.filter((r) => r.table_name === 'property' && r.refusal === null).sort((a, b) => a.value - b.value);
if (deedLadder.length !== PROPERTY_TIERS.length - 1 || deedLadder.some((d, i) => d.value !== i + 1)) die(`the deed ladder is not one sellable row a tier 1..${PROPERTY_TIERS.length - 1}`);
if (deedLadder.some((d, i) => i && !(d.gold > deedLadder[i - 1].gold))) die(`the deed ladder's gold does not climb: ${deedLadder.map((d) => d.gold).join(' / ')}`);

/* ── DEMOLITION REGEN (2026-10-14): THIS FILE NOW LANDS AT THE CHAIN END ─────
   so a family a LATER migration re-seeded under this generator's own `source`
   must not be touched: 2026-09-05-companion-unlock-catalogue-reseed.sql made
   the four shop companions sellable in place, and refilling them here would
   put them back behind `namespace_unsupported`. The companion table is HELD
   (its engine leaves with lane C2), so its rows are left exactly as they are:
   not deleted, not re-inserted, not counted. */
const FOREIGN_TABLES = Object.freeze(['companion']);
{
  const own = rows.filter((r) => !FOREIGN_TABLES.includes(r.table_name));
  rows.length = 0; rows.push(...own);
}
const foreignSql = FOREIGN_TABLES.map((t) => `'${t}'`).join(', ');

const sellableRows = rows.filter((r) => r.refusal === null);
if (!sellableRows.length) die('no sellable unlock offer survived the predicate — the verb would ship inert');
/* THE BENCH ROOMS ARE HELD (the bench cut, 09-crafting.md 4.17; the review of lane/bench-cut-assembled, 2026-11-28). The Kitchen was the
   rung `noBurn` lived on and the reason this verb was built (§9(3) of 2026-08-16-artisan-progress-model.sql); with Cooking, Smithing,
   Runecrafting and Crafting gone, the Kitchen, Forge, Library and Workshop speed nothing, so none of their rungs may sell
   (tests/catalogue-coherence.mjs C20: every key a sold rung pays has a live reader). Refused here and in the self-check below. */
const BENCH_ROOMS = ['room:kitchen', 'room:forge', 'room:library', 'room:workshop'];
const benchSold = sellableRows.filter((r) => BENCH_ROOMS.includes(r.unlock_id)).map((r) => r.offer_id);
if (benchSold.length) die(`a bench room's rung is sellable after the bench cut (its perk speeds a bench that is gone): ${benchSold.join(', ')}`);

/* ══════════════════════════════════════════════════════════════════════════
   3 · EMIT
   ══════════════════════════════════════════════════════════════════════════ */
const q = (s) => (s === null || s === undefined ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
const num = (n) => (n === null || n === undefined ? 'null' : String(n));
const jsonb = (o) => (o === null ? 'null' : `${q(JSON.stringify(o))}::jsonb`);

const DIGEST = createHash('sha256').update(JSON.stringify(rows)).digest('hex');

const byTable = {};
for (const r of sellableRows) (byTable[r.table_name] = byTable[r.table_name] || []).push(r);
const tableSummary = Object.keys(byTable).sort().map((t) => `${t}=${byTable[t].length}`).join(' · ');

const byRefusal = {};
for (const r of rows) {
  if (r.refusal === null) continue;
  const head = r.refusal.split(':')[0];
  byRefusal[head] = (byRefusal[head] || 0) + 1;
}
const refusalSummary = Object.keys(byRefusal).sort().map((k) => `${k}=${byRefusal[k]}`).join(' · ');

const valueLines = rows.map((r) =>
  `  (${q(r.offer_id)}, ${q(r.table_name)}, ${q(r.name)}, ${q(r.unlock_id)}, ${num(r.value)}, `
  + `${num(r.gold)}, ${jsonb(r.items)}, ${num(r.req_property_tier)}, ${q(r.req_item)}, ${q(r.refusal)}, `
  + `'gen-unlock-offers')`)
  .join(',\n');

const file = guardLists(`-- ════════════════════════════════════════════════════════════════════════
-- Hearthrise — THE UNLOCK OFFER CATALOGUE  (GENERATED — DO NOT EDIT BY HAND)
--
--   Generated by tools/gen-unlock-offers.mjs from
--   supabase/functions/hr-accrue/unlock-catalogue.js (the eligibility
--   predicate, IMPORTED not restated), src/data/{shops,items}.js,
--   src/legacy.js ROOMS and src/features/homestead.js TIERS. Any hand edit
--   here is reverted by the next generation and FAILS
--   \`node tools/gen-unlock-offers.mjs --check\`, a preflight in tests/run-smoke.mjs.
--
--   offer digest: ${DIGEST}
--   ${rows.length} authored unlock offers · ${sellableRows.length} sellable (${tableSummary}) · refused: ${refusalSummary}
--
-- ── WHAT THIS TABLE IS ──────────────────────────────────────────────────
-- THE PRICE AND THE PREREQUISITE OF A PERMANENT UNLOCK, so that
-- \`hr_unlock_buy\` can take an OFFER ID and nothing else. There is no game
-- magnitude here — no bonus, no noBurn, no rung payload: what a rung DOES
-- lives in src/data/perks.js and is read by src/core/perks.js on both sides.
-- What it COSTS and what it REQUIRES is bookkeeping, and bookkeeping is the
-- half the 2026-08-15 architecture decision puts in the database.
--
-- ── WHY THE PRICE IS HERE AND shop_buy's IS IN JS ───────────────────────
-- A room rung is a LEVEL. Its invariant is \`value = GREATEST(existing,
-- granted)\`, on the ladder, above the prerequisite — which \`hr_apply\` cannot
-- express, which is why 'unlock' is absent from its delta allowlist. A second
-- writer that also ACCEPTED A PRICE would make the Edge Function the author of
-- a permanent capability's cost. It does not: it names the offer.
--
-- ── THE TWO PREREQUISITES, AND WHERE THEY COME FROM ─────────────────────
--   req_property_tier  src/legacy.js ROOMS (each rung's own \`tier\`) combined
--                      with src/features/homestead.js TIERS (which tier first
--                      opens the room) — i.e. exactly \`roomRungGate\`. For a
--                      property tier it is k-1: THE SPINE. Each property tier
--                      is its own unlock id with a one-rung ladder, so
--                      hr_unlocks' rung check is vacuous for it and this column
--                      is the only thing between a rich player and buying the
--                      Castle from a bedroll.
--   req_item           the dungeon BLUEPRINT a rung requires and consumes,
--                      from ITEMS' own \`unlocks: '<room>.<rung>'\`. Without it
--                      the server would sell rungs 2-3 strictly cheaper than
--                      the client charges for them.
--   Both are enforced by hr_unlock_buy in SQL, against the character's own
--   server-side state, under the same lock as the gold debit.
--
-- ── REFUSED OFFERS ARE ROWS TOO ─────────────────────────────────────────
-- \`refusal\` is non-null for a real offer this build cannot sell, so the answer
-- is \`offer_unsupported\` WITH THE REASON rather than "unknown offer". A player
-- told "no such offer" about a gem-priced cosmetic files a bug against the
-- wrong system.
--
-- CONSUMED BY: 2026-08-16-unlock-buy.sql — hr_unlock_buy reads price, grant,
-- rung and both prerequisites out of it and FAILS CLOSED if it is absent or
-- empty.
--
-- ⚠ THE REFILL IS SCOPED BY \`source\`, AND THAT IS A LIVE-INCIDENT FIX ────
-- This file used to refill with a bare \`delete from public.hr_unlock_offers\`.
-- 2026-08-19-gold-spend-slices-2-3.sql adds 48 MORE offers to the same table
-- (worker_hire · plot:farm_land · bank), and its header warned in prose that
-- "RE-APPLYING EITHER 2026-08-16 CATALOGUE ALONE WIPES THESE ROWS". It then
-- happened in production: a regen of this file deleted all three gold-ladder
-- families and every one of those purchases became \`unknown_offer\`.
-- A prose warning is not an interlock. Every row now carries the tool that
-- OWNS it, and each generator deletes only its own — so re-running either file,
-- alone or in any order, can no longer touch the other's rows.
--
-- SAFE TO RE-RUN, and safe to re-run ALONE.
-- ════════════════════════════════════════════════════════════════════════

create table if not exists public.hr_unlock_offers (
  offer_id          text primary key,
  table_name        text not null,
  name              text not null,
  -- The unlock this offer grants, and the RUNG it grants — never an amount to
  -- add. NULL only on a refused row whose grant shape is why it was refused.
  unlock_id         text,
  value             int,
  -- Price. NULL on a refused row: a price this build will not charge must not
  -- sit in the table looking chargeable.
  gold              bigint,
  items             jsonb,
  -- Prerequisites. NULL on a refused row; 0 means "no gate", which is a real
  -- answer and not an absent one.
  req_property_tier int,
  req_item          text,
  -- NULL iff sellable. A sellable row must carry a price and a prerequisite;
  -- a refused row must carry neither. Stated as a CHECK so a half-filled row
  -- cannot exist at all.
  refusal           text,
  check ((refusal is null) = (gold is not null)),
  check ((refusal is null) = (req_property_tier is not null)),
  check ((refusal is null) = (items is not null)),
  check (refusal is not null or (value is not null and unlock_id is not null and value > 0)),
  check (gold is null or gold > 0),
  check (req_property_tier is null or req_property_tier >= 0)
);

-- World-readable, like every other hr_* catalogue: it holds no player data and
-- it is the same price the shop screen renders.
alter table public.hr_unlock_offers enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies
                  where schemaname='public' and tablename='hr_unlock_offers'
                    and policyname='hr_unlock_offers readable') then
    create policy "hr_unlock_offers readable" on public.hr_unlock_offers for select using (true);
  end if;
end $$;
-- IMPORTANT: "revoke all", NOT "revoke insert, update, delete" (Security C1,
-- 2026-08-16). Supabase's default ACL on public also grants TRUNCATE,
-- REFERENCES and TRIGGER, and a three-verb revoke leaves all three behind — on
-- a CATALOGUE, where TRUNCATE would empty the table every unlock decision is
-- read from, and TRUNCATE bypasses row-level security entirely so the
-- read-only policy above is not a backstop for it. PUBLIC is included because
-- a grant to PUBLIC is held by every role that exists.
revoke all on public.hr_unlock_offers from public, anon, authenticated, service_role;

-- ── ROW OWNERSHIP ────────────────────────────────────────────────────────
-- Which tool wrote a row, so a refill can be scoped to its own. Added
-- additively; the DEFAULT names this generator because every row that predates
-- the column was written by it — with ONE exception, which the same block
-- rescues by name-free derivation (any pre-existing row this generation does
-- not emit belongs to somebody else).
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'hr_unlock_offers'
                and column_name = 'source') then
    return;   -- already owned; the rescue below is strictly one-time
  end if;
  alter table public.hr_unlock_offers
    add column source text not null default 'gen-unlock-offers';
  update public.hr_unlock_offers set source = 'foreign:pre-source'
   where offer_id <> all (array[${rows.map((r) => `'${r.offer_id.replace(/'/g, "''")}'`).join(', ')}]);
  raise notice 'hr_unlock_offers.source added; % pre-existing foreign row(s) preserved',
    (select count(*) from public.hr_unlock_offers where source = 'foreign:pre-source');
end $$;

-- Refilled inside the migration's transaction, SCOPED TO THIS GENERATOR'S OWN
-- ROWS. A family another migration owns is untouched — see the header.
delete from public.hr_unlock_offers where source = 'gen-unlock-offers'
   and table_name <> all (array[${foreignSql}]::text[]);
insert into public.hr_unlock_offers
  (offer_id, table_name, name, unlock_id, value, gold, items, req_property_tier, req_item, refusal, source)
values
${valueLines};

-- ── SELF-CHECK ───────────────────────────────────────────────────────────
do $$
declare v_n int; v_bad text;
begin
  -- Scoped to THIS generator's rows: another migration's families live in the
  -- same table and are none of this count's business.
  select count(*) into v_n from public.hr_unlock_offers where source = 'gen-unlock-offers'
     and table_name <> all (array[${foreignSql}]::text[]);
  if v_n <> ${rows.length} then
    raise exception 'hr_unlock_offers holds % gen-unlock-offers rows, expected ${rows.length} — the insert was partial', v_n;
  end if;
  select count(*) into v_n from public.hr_unlock_offers
   where source = 'gen-unlock-offers' and refusal is null
     and table_name <> all (array[${foreignSql}]::text[]);
  if v_n <> ${sellableRows.length} then
    raise exception 'hr_unlock_offers holds % sellable gen-unlock-offers rows, expected ${sellableRows.length}', v_n;
  end if;
  -- ⚠ THE INTERLOCK. A refill that deleted a family this file does not own is
  --   the production incident this scoping exists to prevent, and an assertion
  --   is the only thing that notices if the scoping is ever "simplified" away.
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'hr_unlock_offers'
                and column_name = 'source' and column_default is null) then
    raise exception 'hr_unlock_offers.source lost its default — a row inserted without an owner '
                    'would be deleted by the next refill of whichever tool guessed first';
  end if;

  -- ⚠ THE CROSS-CATALOGUE JOIN. This table says what a purchase costs;
  --   hr_unlocks says how the row it writes MERGES. A sellable offer whose
  --   unlock id is not in hr_unlocks, or is not stored as a level, would be
  --   sold and then refused by the storage guard — a player charged for a
  --   bad_delta. Checked here rather than trusted, because the two files are
  --   generated by two tools from two sources.
  if to_regclass('public.hr_unlocks') is null then
    raise exception 'hr_unlocks is absent — apply 2026-08-16-unlocks.generated.sql first. This '
                    'table prices grants whose MERGE RULE lives there; without it every sellable '
                    'row is unverifiable.';
  end if;
  select string_agg(o.offer_id, ', ') into v_bad
    from public.hr_unlock_offers o
    left join public.hr_unlocks u on u.unlock_id = o.unlock_id
   where o.refusal is null
     and (u.unlock_id is null or u.progress_kind is null
          or not (o.value = any (coalesce(u.rungs, array[]::int[])))
          or (u.max_value is not null and o.value > u.max_value));
  if v_bad is not null then
    raise exception 'sellable offers whose grant is not a rung the unlock catalogue knows: %', v_bad;
  end if;

  -- Every item this table names, sellable or refused, and every blueprint it
  -- can consume, must be an item the apply engine's catalogue knows (Security
  -- R2, 2026-10-15: no row may name an item missing from hr_items).
  if to_regclass('public.hr_items') is not null then
    select string_agg(x.offer_id, ', ') into v_bad from (
      select o.offer_id, k as item_id
        from public.hr_unlock_offers o, jsonb_object_keys(coalesce(o.items,'{}'::jsonb)) k
      union all
      select o.offer_id, o.req_item from public.hr_unlock_offers o where o.req_item is not null) x
     where not exists (select 1 from public.hr_items i where i.item_id = x.item_id);
    if v_bad is not null then
      raise exception 'unlock offers costing items that are not in hr_items: %', v_bad;
    end if;
  end if;

  -- A PRICE A PLAYER CAN PAY (lane c-house-pelts). The rows held until their content exists are refused,
  -- and no sellable row costs an item the catalogue's generator found no door to.
  select string_agg(o.offer_id, ', ') into v_bad from public.hr_unlock_offers o
   where o.offer_id = any (array[${heldRowIds.map(q).join(', ')}]::text[]) and o.refusal is null;
  if v_bad is not null then
    raise exception 'held house rows are sellable: %', v_bad;
  end if;
  select string_agg(o.offer_id, ', ') into v_bad from public.hr_unlock_offers o
   where o.source = 'gen-unlock-offers' and o.refusal is null
     and coalesce(o.items, '{}'::jsonb) ?| array[${deadItems.map(q).join(', ')}]::text[];
  if v_bad is not null then
    raise exception 'sellable house rows cost an item no player can reach: %', v_bad;
  end if;

  -- A BENCH AT HOME IS A LONG GOAL (lane/b-bench-prices, Tyler 2026-11-01: "make building workbenches in your house WAY more
  -- expensive"). The first rung of a room that frees its skill from the public bench's tax is a week's money, and no rung
  -- of any room costs less gold than the one below it.
  select string_agg(o.offer_id, ', ') into v_bad from public.hr_unlock_offers o
   where o.offer_id in ('room.kitchen.1', 'room.forge.1', 'room.workshop.1', 'room.library.1') and o.gold < 40000;
  if v_bad is not null then
    raise exception 'a bench room''s first rung is under 40,000 gold: %', v_bad;
  end if;
  select string_agg(a.offer_id, ', ') into v_bad from public.hr_unlock_offers a
    join public.hr_unlock_offers b on b.unlock_id = a.unlock_id and b.value = a.value + 1
   where a.table_name = 'room' and b.table_name = 'room' and b.gold < a.gold;
  if v_bad is not null then
    raise exception 'a room''s next rung costs less gold than: %', v_bad;
  end if;

  -- THE BENCH ROOMS SELL NOTHING (the bench cut, 09-crafting.md 4.17). The Kitchen was the rung noBurn lived on; with the bench gone
  -- the Kitchen, Forge, Library and Workshop speed nothing, so a sellable rung of one is gold for a perk no body reads.
  select string_agg(o.offer_id, ', ') into v_bad from public.hr_unlock_offers o
   where o.refusal is null and o.unlock_id in (${BENCH_ROOMS.map(q).join(', ')});
  if v_bad is not null then
    raise exception 'a bench room''s rung is sellable after the bench cut: %', v_bad;
  end if;

  raise notice 'hr_unlock_offers OK — % rows, % sellable (${tableSummary})', ${rows.length}, ${sellableRows.length};
end $$;

-- ── ROOMS HELD WHOLE, AS THE PURCHASE SEES THEM (src/data/homestead-tiers.js HELD_HOME_ROOMS) ──
-- A room held until it is rebuilt (the Trophy Room, 2026-11-20: it sold a wall that hangs nothing) sells no rung, and
-- every other room still sells. Proved by EXECUTING hr_unlock_buy as a probe account that owns the home tier, the gold
-- and the materials (and any blueprint) for every room's first rung: each held rung is refused offer_unsupported with a
-- held: reason, and every other room's first rung is bought. The probe is rolled back whole (a sentinel exception), so no
-- row of it outlives this block, which a second apply proves byte-identical.
do $$
declare
  c_u    uuid := gen_random_uuid();
  c_held text[] := array[${heldRooms.map(q).join(', ')}]::text[];
  v      jsonb;
  v_r    record;
  v_tier int;
  v_n    int := 0;
begin
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'gen-unlock-offers held-room probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'held rooms probe: hr_create_character refused: %', v; end if;
    select coalesce(max(o.req_property_tier), 0) into v_tier from public.hr_unlock_offers o
     where o.table_name = 'room' and o.value = 1 and o.refusal is null;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key)
      select c_u, 0, u.progress_kind, u.unlock_id, o.value, '' from public.hr_unlock_offers o
        join public.hr_unlocks u on u.unlock_id = o.unlock_id
       where o.table_name = 'property' and o.refusal is null and o.value = v_tier;
    if public.hr_account_property_tier(c_u) <> v_tier then raise exception 'held rooms probe: the home is tier %, want %', public.hr_account_property_tier(c_u), v_tier; end if;
    insert into public.account_wallet as w (user_id, gold)
      select c_u, sum(o.gold)::bigint from public.hr_unlock_offers o where o.table_name = 'room' and o.value = 1 and o.refusal is null
    on conflict (user_id) do update set gold = excluded.gold;
    insert into public.player_inventory (user_id, slot, item_id, qty)
      select c_u, 0, x.k, sum(x.n) from (
        select e.item_k as k, e.item_n::bigint as n from public.hr_unlock_offers o, jsonb_each_text(o.items) e(item_k, item_n)
         where o.table_name = 'room' and o.value = 1 and o.refusal is null
        union all
        select o.req_item, 1 from public.hr_unlock_offers o
         where o.table_name = 'room' and o.value = 1 and o.refusal is null and o.req_item is not null) x
      group by x.k
    on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    -- every held rung, forged: refused by name before any lock
    for v_r in select o.offer_id from public.hr_unlock_offers o where o.unlock_id = any (c_held) order by o.offer_id loop
      v := public.hr_unlock_buy(null, 0, (select version from public.player_state where user_id = c_u and slot = 0), gen_random_uuid(), v_r.offer_id);
      if coalesce(v->>'error', '') <> 'offer_unsupported' or coalesce(v->'detail'->>'reason', '') not like 'held:%' then
        raise exception 'a held room''s rung % answered %, want offer_unsupported (held:)', v_r.offer_id, v;
      end if;
      v_n := v_n + 1;
    end loop;
    if v_n <> (select count(*) from public.hr_unlock_offers o where o.unlock_id = any (c_held)) or cardinality(c_held) > 0 and v_n = 0 then
      raise exception 'held rooms probe: % held rungs tried', v_n;
    end if;
    -- every other room's first rung: bought
    v_n := 0;
    for v_r in select o.offer_id from public.hr_unlock_offers o
                where o.table_name = 'room' and o.value = 1 and o.refusal is null order by o.offer_id loop
      v := public.hr_unlock_buy(null, 0, (select version from public.player_state where user_id = c_u and slot = 0), gen_random_uuid(), v_r.offer_id);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'a room that is not held refused its first rung %: %', v_r.offer_id, v; end if;
      v_n := v_n + 1;
    end loop;
    if v_n <> ${roomIds.length - heldRooms.length} then raise exception 'held rooms probe: % rooms sold their first rung, want ${roomIds.length - heldRooms.length}', v_n; end if;
    raise exception using errcode = 'HRH01', message = 'held rooms probe: rolled back';
  exception when sqlstate 'HRH01' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u) then
    raise exception 'held rooms probe: LEAKED a probe row';
  end if;
  raise notice 'held rooms OK: % held, ${roomIds.length - heldRooms.length} other rooms sell their first rung', cardinality(c_held);
end $$;

-- ── THE DEED LADDER, AS THE PURCHASE SEES IT (src/data/shops.js property.*; Tyler 2026-11-20, balance call 26-3) ──
-- ${deedLadder.map((d) => d.gold.toLocaleString('en-US')).join(' / ')} gold. Proved by EXECUTING hr_unlock_buy as a probe account with every deed's
-- gold and materials: a deed above the next one is refused (the spine), each is then bought in order for exactly its gold, and the
-- account ends at the top tier. Rolled back whole (a sentinel exception); a second apply proves it byte-identical.
do $$
declare
  c_u    uuid := gen_random_uuid();
  c_want text := ${q(deedLadder.map((d) => `${d.value}:${d.gold}`).join(','))};
  v      jsonb;
  v_r    record;
  v_g0   bigint;
  v_got  text := '';
begin
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'gen-unlock-offers deed ladder probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'deed ladder probe: hr_create_character refused: %', v; end if;
    insert into public.account_wallet as w (user_id, gold)
      select c_u, sum(o.gold)::bigint from public.hr_unlock_offers o where o.table_name = 'property' and o.refusal is null
    on conflict (user_id) do update set gold = excluded.gold;
    insert into public.player_inventory (user_id, slot, item_id, qty)
      select c_u, 0, e.item_k, sum(e.item_n::bigint) from public.hr_unlock_offers o, jsonb_each_text(o.items) e(item_k, item_n)
       where o.table_name = 'property' and o.refusal is null
       group by e.item_k
    on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    -- the spine: the second deed is refused while the first is not owned, and nothing is charged
    v_g0 := public.hr_purse_of(c_u);
    v := public.hr_unlock_buy(null, 0, (select version from public.player_state where user_id = c_u and slot = 0), gen_random_uuid(),
           (select o.offer_id from public.hr_unlock_offers o where o.table_name = 'property' and o.refusal is null order by o.value offset 1 limit 1));
    if coalesce(v->>'ok', '') = 'true' or public.hr_purse_of(c_u) <> v_g0 then
      raise exception 'deed ladder probe: a deed past the next one answered % and the purse moved % -> %', v, v_g0, public.hr_purse_of(c_u); end if;
    -- each deed in order, for exactly its gold
    for v_r in select o.offer_id, o.value, o.gold from public.hr_unlock_offers o where o.table_name = 'property' and o.refusal is null order by o.value loop
      v_g0 := public.hr_purse_of(c_u);
      v := public.hr_unlock_buy(null, 0, (select version from public.player_state where user_id = c_u and slot = 0), gen_random_uuid(), v_r.offer_id);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'deed ladder probe: % refused: %', v_r.offer_id, v; end if;
      v_got := v_got || case when v_got = '' then '' else ',' end || v_r.value || ':' || (v_g0 - public.hr_purse_of(c_u));
    end loop;
    if v_got is distinct from c_want then
      raise exception 'deed ladder probe: the deeds sold as % (tier:gold), the data says %', v_got, c_want; end if;
    if public.hr_account_property_tier(c_u) <> ${deedLadder.length ? deedLadder[deedLadder.length - 1].value : 0} then
      raise exception 'deed ladder probe: the account ends at tier %', public.hr_account_property_tier(c_u); end if;
    raise exception using errcode = 'HRH02', message = 'deed ladder probe: rolled back';
  exception when sqlstate 'HRH02' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u) then
    raise exception 'deed ladder probe: LEAKED a probe row';
  end if;
  raise notice 'deed ladder OK: % (tier:gold), each in order', c_want;
end $$;
`, basename(OUT));

// ── OUTPUT MODE ──────────────────────────────────────────────────────────
if (REPORT) {
  console.log(`gen-unlock-offers: ${rows.length} authored, ${sellableRows.length} sellable, `
    + `digest ${DIGEST.slice(0, 12)}…`);
  for (const r of sellableRows) {
    console.log(`  ${r.offer_id.padEnd(22)} ${r.unlock_id}=${r.value}  ${String(r.gold).padStart(7)}g `
      + `${JSON.stringify(r.items)} tier>=${r.req_property_tier}${r.req_item ? ` +${r.req_item}` : ''}`);
  }
  const refused = rows.filter((r) => r.refusal);
  console.log(`  refused (${refused.length}):`);
  for (const r of refused) console.log(`    ${r.offer_id.padEnd(24)} ${r.refusal}`);
} else if (CHECK) {
  const existing = await readFile(OUT, 'utf8').catch(() => null);
  if (existing === null) {
    console.error(`unlock-offer drift: ${OUT} is missing. Run: node tools/gen-unlock-offers.mjs`);
    process.exit(1);
  }
  const norm = (s) => s.replace(/\r\n/g, '\n');
  if (norm(existing) !== norm(file)) {
    const was = /offer digest: ([0-9a-f]{64})/.exec(existing);
    const committed = was ? was[1] : '(none)';
    if (committed === DIGEST) {
      console.error('unlock-offer drift: the generated migration was EDITED BY HAND.');
      console.error('  The extraction is unchanged (same digest) but the committed file is not.');
    } else {
      console.error('unlock-offer drift: a price, a gate or the eligibility predicate moved.');
      console.error(`  committed digest ${committed}`);
      console.error(`  extracted digest ${DIGEST}`);
      console.error('  ⚠ hr_unlock_buy CHARGES OUT OF THIS TABLE. Until it is regenerated and');
      console.error('    re-applied, the server charges the OLD price for the NEW shop row.');
    }
    console.error('  Run: node tools/gen-unlock-offers.mjs   (then read the diff)');
    process.exit(1);
  }
  console.log(`unlock offers in sync (${rows.length} authored, ${sellableRows.length} sellable, `
    + `digest ${DIGEST.slice(0, 12)}…)`);
} else {
  await writeFile(OUT, file, 'utf8');
  console.log(`wrote ${OUT}`);
  console.log(`  ${rows.length} authored · ${sellableRows.length} sellable · ${tableSummary}`);
  console.log(`  digest ${DIGEST}`);
}
