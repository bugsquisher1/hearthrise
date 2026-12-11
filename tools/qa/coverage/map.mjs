// ════════════════════════════════════════════════════════════════════════
// tools/qa/coverage/map.mjs — EVERYTHING THE COVERAGE BOT MUST REACH, READ FROM THE DATA.
//
// PURE. No world, no clock. One call, coverageMap(), lists every skill, hunting ground and tier,
// crop, recipe, company job (src/data/trades.js), item (with its doors and uses on paper), bestiary
// entry and gold sink or purchase the game's data modules hold today, and whether the client has
// the job press (jobPressOf). Nothing here is typed by hand: a new ground in
// src/data/hunt-grounds.js, a recipe in recipes.js, a job in trades.js or an offer in shops.js is a
// new row in this map with no edit (the ground pack lane's next ground is picked up as it lands).
//
// What "on paper" means: src/data/catalogue-coherence.js already proves every item has a door and
// a use in the DATA. The bot proves it in PLAY; this map carries the paper verdict beside each row
// (`paper`), so the report can say "the data has a door here, and play never walked through it"
// apart from "the data itself has no open door" (UNREACHABLE's planned fates).
// ════════════════════════════════════════════════════════════════════════
import { SKILLS_DEF } from '../../../src/data/skills.js';
import { CROPS } from '../../../src/data/gathering.js';
import { ITEMS } from '../../../src/data/items.js';
import { OPEN_GROUNDS } from '../../../src/data/hunt-grounds.js';
import { HUNT_INDEX } from '../../../src/data/hunts.js';
import { tiersOf } from '../../balance-sim/tier-axis.mjs';
import { MONSTERS } from '../../../src/data/monsters.js';
import { SHOP_OFFERS } from '../../../src/data/shops.js';
import { SHOP_LISTED_OFFER_IDS } from '../../../src/data/supply-basics.js';
import { HALLMARK_OFFERS } from '../../../src/data/jewelry.js';
import { SINK_RULES } from '../../../src/data/gold-sinks.js';
import { STORAGE_CHESTS, HELD_HOME_ROOMS, HELD_HOME_OFFERS } from '../../../src/data/homestead-tiers.js';
import { BLESSING } from '../../../src/data/blessings.js';
import { TITLES } from '../../../src/data/titles.js';
import { BOSS_CALLS } from '../../../src/data/boss-calls.js';
import { TOWN_WORKS } from '../../../src/data/town-works.js';
import { TROPHY_STAGES } from '../../../src/data/bestiary.js';
import { NAMED_FUELS } from '../../../src/data/hearth.js';
import { itemSources, itemUses, reachableSources, UNREACHABLE } from '../../../src/data/catalogue-coherence.js';
import { KIT_RECIPES, IMBUE_JOBS, jobFaces, recipeLevel } from '../../../src/data/trades.js';
/* the client's own job press, read as a namespace so the job rule goes dark by itself when it leaves (jobPressOf below) */
import * as TRADE_INTENTS from '../../../src/session/trade-intents.js';

/**
 * THE CLIENT'S OWN JOB PRESS (the designer's ruling (c), 2026-11-29): the Work window's Start and Collect / Stop, startTradeJob and
 * endTradeJob of src/session/trade-intents.js (hr_trade_job_start, hr_trade_job_end). The job rule asks only while the client has them, so
 * it lights by itself when a press lands and goes dark if it leaves. The ruling looked for the verb in src/session/edge-intents.js; the
 * company's jobs are an RPC press there instead (CONFLICTS 2026-11-29, lane/bc-rulings). Answers where the press lives, or null.
 */
export function jobPressOf(intents = TRADE_INTENTS) {
  return intents && typeof intents.startTradeJob === 'function' && typeof intents.endTradeJob === 'function' ? 'src/session/trade-intents.js startTradeJob' : null;
}

/** The cap of a skill (the gather and artisan rows stop at 99; combat skills run on, Tyler 2026-10-14). */
export const capOf = (skillId) => (SKILLS_DEF[skillId] && SKILLS_DEF[skillId].cat === 'combat' ? null : 99);

/** The monsters a ground's packs and spawn list name (its bestiary entries). */
export function monstersOfGround(g) {
  const met = new Set();
  for (const p of g.pockets || []) for (const s of (p.pack || []).concat(p.spawns || [])) if (s && s.monster) met.add(s.monster);
  for (const s of (HUNT_INDEX[g.hunt] || {}).spawns || []) met.add(s.monster);
  return [...met].filter((id) => MONSTERS[id]);
}

/** The tag a not-reachable-on-paper item carries (catalogue-coherence's UNREACHABLE fate), or null. */
function paperFate(id) {
  for (const [fate, ids] of Object.entries(UNREACHABLE || {})) if (Array.isArray(ids) ? ids.includes(id) : ids && ids[id]) return fate;
  return null;
}

/**
 * The whole map. Every list is sorted by the order a player meets it (band floor, required level), so a report reads
 * as a route. @returns {{skills, nodes, recipes, grounds, monsters, items, sinks, counts}}
 */
export function coverageMap() {
  const sources = itemSources(), uses = itemUses(), reach = reachableSources();

  const skills = Object.entries(SKILLS_DEF).map(([id, s]) => ({ id, name: s.name, cat: s.cat, cap: capOf(id) }));

  const nodes = [];
  for (const [id, c] of Object.entries(CROPS)) nodes.push({ kind: 'crop', skill: 'farming', id, name: c.name, req: c.req || 1, prod: c.prod, seed: c.seed, hours: c.hours });

  /* NO ARTISAN ROW IS LEFT (the bench cut, 09-crafting 4.17; the Great Hearth's fuel runs with the old Inner Flame skill, 2026-12-05):
     town work is the company's jobs below. The list stays, empty, the report's shape (report.mjs reads any recipe a map carries) */
  const recipes = [];

  /* THE COMPANY'S JOBS (09-crafting 4.17: town work is a company's jobs): every job of src/data/trades.js, a kit recipe or an imbuement,
     with its trade, band, the trade Level that opens it (recipeLevel), what it makes and what a set takes. Whether a hero may start one is
     the server's quote (the Work window's read), never this list */
  const rowOf = new Map([...KIT_RECIPES, ...IMBUE_JOBS].map((r) => [r.id, r]));
  const jobs = jobFaces().map((f) => { const r = rowOf.get(f.id) || {}; return { id: f.id, name: r.name || f.id, trade: f.trade, band: f.band,
    req: r.kind ? recipeLevel(r.kind, f.band) : 1, output: f.output, inputs: f.inputs.filter(Boolean) }; })
    .sort((a, b) => a.req - b.req || (a.id < b.id ? -1 : 1));

  const grounds = Object.entries(OPEN_GROUNDS).map(([id, g]) => {
    const h = HUNT_INDEX[g.hunt] || {};
    return { id, hunt: g.hunt, name: h.name || id, band: (h.band || [1, 1]).slice(), groupFit: g.groupFit || 'both',
      party: (g.pockets || []).some((p) => p.forParty), tiers: tiersOf(id), monsters: monstersOfGround(g) };
  }).sort((a, b) => a.band[0] - b.band[0] || (a.id < b.id ? -1 : 1));

  const monsters = [...new Set(grounds.flatMap((g) => g.monsters))].map((id) => ({ id, name: MONSTERS[id].name || id, boss: MONSTERS[id].boss === true,
    grounds: grounds.filter((g) => g.monsters.includes(id)).map((g) => g.id) }));

  const items = Object.keys(ITEMS).sort().map((id) => ({ id, name: ITEMS[id].n || id, type: ITEMS[id].type || null,
    sources: sources.get(id) || [], uses: uses.get(id) || [], paper: reach.get(id) || null, fate: reach.has(id) ? null : paperFate(id) }));

  /* EVERY WAY GOLD LEAVES BY CHOICE, each with the verb that buys it. A row's `verb` is what hands.mjs sends. A House row carries its
     ladder (`ladder`, `rung`: the room's unlock id, or 'property' for the house tiers, and the grant's amount), so the build rule asks for a rung only once the one under it is bought
     (the server refuses a skipped rung `rung_skipped`). A room held whole (homestead-tiers.js HELD_HOME_ROOMS, HELD_HOME_OFFERS) sells no
     rung and the House lists it nowhere, so it is no way gold leaves: not a sink here (run 48822780971 asked the Shrine, the Trophy Room,
     the Forge and the Kitchen and was refused `offer_unsupported`, held, as the server is built to) */
  const sinks = [];
  const heldUnlocks = new Set(HELD_HOME_ROOMS.map((r) => 'room:' + r));
  for (const o of SHOP_OFFERS) {
    if (!o || !o.id) continue;
    const ladder = (o.grant || []).find((g) => g && g.kind === 'unlock') || null;
    if (HELD_HOME_OFFERS.includes(o.id) || (ladder && heldUnlocks.has(ladder.id))) continue;
    const gold = (o.cost || []).filter((c) => c.kind === 'currency' && c.id === 'gold').reduce((s, c) => s + c.amount, 0);
    const items = (o.cost || []).filter((c) => c.kind === 'item').map((c) => ({ id: c.id, qty: c.amount }));
    const verb = o.table === 'supply' || o.table === 'seed' || o.table === 'equip' ? 'shop_buy' : o.table === 'character_slot' ? 'hr_buy_hero_slot' : 'unlock_buy';
    const grants = (o.grant || []).filter((g) => g && g.kind === 'item').map((g) => g.id);
    sinks.push({ id: o.id, table: o.table, name: o.name || o.id, gold, items, grants, verb, listed: o.table === 'supply' ? SHOP_LISTED_OFFER_IDS.has(o.id) : null,
      ...(ladder && (o.table === 'room' || o.table === 'property') ? { ladder: o.table === 'property' ? 'property' : ladder.id, rung: Number(ladder.amount) || 1 } : {}) });
  }
  for (const o of HALLMARK_OFFERS) sinks.push({ id: 'hallmark.' + o.from, table: 'hallmark', name: 'Hallmark ' + o.from, gold: o.gold || 0, items: [{ id: o.from, qty: 1 }, { id: o.gem, qty: 1 }], verb: 'hr_hallmark' });
  for (const c of STORAGE_CHESTS) {
    const cost = c.cost || {};
    sinks.push({ id: 'chest.' + c.id, table: 'storage_chest', name: c.name || c.id, gold: cost.gold || 0, verb: 'hr_storage_chest_build',
      items: Object.entries(cost).filter(([k]) => k !== 'gold').map(([id, qty]) => ({ id, qty })) });
  }
  /* the ONE Blessing (lane/level-costs, 2026-11-22), priced by the server at the hero's Level */
  if (BLESSING) sinks.push({ id: 'blessing.1', table: 'blessing', name: 'Blessing', gold: null, items: [], verb: 'hr_blessing_buy' });
  for (const [id, t] of Object.entries(TITLES)) sinks.push({ id: 'title.' + id, table: 'title', name: t.name, gold: t.price, items: [], verb: 'hr_title_buy', kills: t.kills, monsters: t.monsters });
  for (const [id, b] of Object.entries(BOSS_CALLS)) sinks.push({ id: 'boss_call.' + id, table: 'boss_call', name: 'Call out ' + b.boss, gold: b.fight.fee, items: [], verb: 'hr_boss_call', from: b.from });
  for (const id of Object.keys(TOWN_WORKS)) sinks.push({ id: 'town_works.' + id, table: 'town_works', name: TOWN_WORKS[id].name, gold: TOWN_WORKS[id].minGift, items: [], verb: 'hr_town_works_give' });
  for (const [kind, r] of Object.entries(SINK_RULES)) sinks.push({ id: 'sink.' + kind, table: 'sink', name: kind, gold: (r.prices || [r.priceBase || 0])[0], items: [], verb: 'hr_' + kind });
  sinks.push({ id: 'time_block.hunt', table: 'stamina', name: 'Hunting block', gold: null, items: [], verb: 'hr_time_buy' });
  /* a stage is reached by kills alone: no verb, no fee (the fee and hr_bestiary_activate went with its ladder, 2026-12-15-account-gold.sql) */
  for (const s of TROPHY_STAGES) sinks.push({ id: 'bestiary.' + s.id, table: 'bestiary', name: 'Bestiary stage ' + s.stage + ' (' + s.at + ' kills)', gold: null, items: [], verb: null, kills: s.at });
  for (const id of Object.keys(NAMED_FUELS)) sinks.push({ id: 'hearth.' + id, table: 'hearth', name: 'Burn ' + id, gold: 0, items: [{ id, qty: 1 }], verb: 'hr_hearth_burn' });

  const map = { skills, nodes, recipes, jobs, grounds, monsters, items, sinks };
  map.counts = Object.fromEntries(Object.entries(map).map(([k, v]) => [k, v.length]));
  /* lookups the brain reads (not part of the report's JSON) */
  Object.defineProperty(map, 'jobPress', { value: jobPressOf() });
  Object.defineProperty(map, 'itemIndex', { value: new Map(items.map((i) => [i.id, i])) });
  Object.defineProperty(map, 'cropOfSeed', { value: new Map(nodes.filter((n) => n.kind === 'crop').map((n) => [n.seed, n])) });
  return map;
}
