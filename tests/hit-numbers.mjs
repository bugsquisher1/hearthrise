#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hit-numbers.mjs — THE DAMAGE TAB'S NUMBERS ARE THE FIGHT'S (src/shell/hit-numbers.js), against a minute the engine really plays
// (src/core/practice-run.js practiceFight) with the same hero, read by the server's own door (hr-accrue hunt-settle.js memberInput).
//
//   node tests/hit-numbers.mjs            the guard
//   node tests/hit-numbers.mjs --mutate   every planted defect must turn it red
//
//   HN-FIGHT  five heroes with Temper, Very Rare pieces, food, Traits, an imbuement and Talents: every blow of a basic attack and of every ability they
//             use on a plain creature lands inside the tab's least and most, and a long fight comes close to both ends
//   HN-CRIT   a hero with a chance of a critical hit: its critical hits raise its average basic attack as much as the tab's average says, within 4%
//   HN-PARTS  each of those parts moves the basic attack or an ability on its own, so none is left out, and Defense Traits or a Trait that waits on a
//             weakness, low Health or an ally moves nothing
//   HN-SHEET  with no Trait, Talent or imbuement the basic attack is the server sheet's Damage row
//   HN-VIEW   the Overview's Damage is the Damage tab's Basic Attack, with every part on and with none (13-19 against 15-22, 2026-12-25), and its card's row
//             with nothing worn is below it
//   HN-ADDS   what each thing adds (damageParts): multiplied together the parts are the total, the total is the whole hero's damage per second against the
//             same hero with none of them, a part not on adds 0, one Rare put on moves the total up, and With All Traits is never under the total
//   HN-ALL    every Trait at every rank and every weapon type's whole Talent board answers whole numbers, least never over most
//   HN-SWAP   a piece compared in Item Details (src/shell/hit-swap.js) gives the hits of the same hero with it really on, as the server would then hold
//             that hero: a tier up leaves Temper off, a tier down keeps it, a Rare brings its rarity and Trait, a Tower weapon its own; a worn piece says nothing
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
// mutant-anchors: src/shell/hit-numbers.js src/shell/hit-swap.js src/shell/windows/character/iron-overview.js
// ci-step: client-guards | The Damage tab's least and most hits are what a real fight lands
// ci-run: node tests/hit-numbers.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hit-numbers.mjs --mutate
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

const LEVEL = 51, HOUR = 3600000, EDGE = 'supabase/functions/hr-accrue';
/* the armor each hero wears, and what else a blow reads: ranks, a Very Rare weapon, a damage meal, a Trait that holds at full Health and one that waits, Might */
const HEROES = {
  shield: { worn: { weapon: 'steel_sword', shield: 'coppercap_shield', helmet: 'steel_helm', body: 'steel_platebody' }, skills: { melee: 44, defense: 50 }, traits: { boots: 'unhurt', cape: 'boss' } },
  dual_axe: { worn: { weapon: 'mithril_hatchets', helmet: 'boarhide_helmet', body: 'boarhide_body' }, skills: { melee: 52, defense: 20 }, traits: { necklace: 'fresh', gloves: 'desperate' } },
  ranged: { worn: { weapon: 'maple_bow', helmet: 'boarhide_helmet', body: 'boarhide_body', ammo: 'steel_arrows' }, skills: { ranged: 47, defense: 20 }, traits: { weapon: 'fresh', gloves: 'desperate' } },
  destruction: { worn: { weapon: 'willow_wand', shield: 'willow_spellbook', helmet: 'scholar_helmet', body: 'scholar_body' }, skills: { magic: 41, defense: 10 }, traits: { helmet: 'fresh', gloves: 'desperate' } },
  restoration: { worn: { weapon: 'willow_staff', helmet: 'scholar_helmet', body: 'scholar_body' }, skills: { magic: 55, defense: 10 }, traits: { helmet: 'fresh', gloves: 'desperate' } },
};
/* [hero, slot, the piece put on, its Trait for a Rare]: a tier up, a tier down, the plain twin of the Rare worn, a Rare, a Tower weapon with its own Trait */
const SWAPS = [['shield', 'body', 'mithril_platebody'], ['shield', 'weapon', 'iron_sword'], ['dual_axe', 'weapon', 'steel_hatchets'], ['dual_axe', 'weapon', HEROES.dual_axe.worn.weapon], ['dual_axe', 'weapon', 'raftwright_hatchets'], ['ranged', 'weapon', 'longbow', 'long_draw'], ['restoration', 'weapon', 'bonesetters_staff'], ['destruction', 'weapon', 'oak_wand']];
const PLAIN = { style: false, temper: false, rarity: false, food: false, traits: false, imbue: false, talents: false }, ALL = Object.fromEntries(Object.keys(PLAIN).map((k) => [k, true]));

async function load(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  return { OV: await imp('src/shell/windows/character/iron-overview.js'), HN: await imp('src/shell/hit-numbers.js'), HS: await imp('src/shell/hit-swap.js'), PS: await imp('src/session/piece-sections.js'), V: await imp('src/shell/item-verdicts.js'), D: await imp('src/core/hunt/danger.js'), GS: await imp('src/data/gear-steps.js'), XP: await imp('src/core/xp.js'), AB: await imp('src/data/abilities.js'), TR: await imp('src/data/traits.js'), R: await imp('src/core/roads.js'),
    PR: await imp('src/core/practice-run.js'), HG: await imp('src/core/hunt-ground.js'), I: await imp('src/data/items.js'), M: await imp('src/data/monsters.js'), SR: await imp('src/data/rule-subjects.js'),
    TT: await imp(EDGE + '/talent-test.js'), SHEET: await imp(EDGE + '/character-sheet.js'), SEED: await imp(EDGE + '/hunt-seed.js') };
}

/* HERO `d` AS THE SERVER HOLDS IT with parts `on`: `env` the envelope, `perks` hr_perks_of's answer, and the character session the window reads.
   `on.put` { slot, id, piece }: with that on instead, `piece` its Rare; `on.bag`: that Rare, not worn. */
function heroOf(L, d, on, nowMs) {
  const h = HEROES[d], xpOf = (k) => L.XP.skillXpForLevel(k, h.skills[k] || 1), skills = Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, { xp: xpOf(k), level: h.skills[k] || 1 }]));
  const traits = Object.entries(h.traits).map(([slot, key]) => ({ slot, id: Object.keys(L.TR.TRAITS).find((id) => L.TR.TRAITS[id].slot === slot && L.TR.TRAITS[id].key === key), rank: 3 }));
  const worn = { ...h.worn }, armor = { boots: 'steel_boots', gloves: 'leather_gloves', cape: 'mossback_cloak', necklace: 'bone_necklace' };
  if (on.put) worn[on.put.slot] = on.put.id;
  for (const x of traits) if (!worn[x.slot]) worn[x.slot] = Object.keys(L.I.ITEMS).find((id) => id === armor[x.slot]) || Object.keys(L.I.ITEMS).find((id) => L.I.ITEMS[id].slot === x.slot && !L.I.ITEMS[id].signature);
  const b = L.R.standingBuild(L.R.buildOn({ auto: true }, d), LEVEL), build = { road: { steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus }, hearth: b.hearth };
  const stance = on.style ? (d === 'shield' ? 'defensive' : 'offensive') : 'balanced', until = new Date(nowMs + HOUR).toISOString(), from = new Date(nowMs - 1000).toISOString();
  const env = { ok: true, state: { level_xp: L.XP.charXpForLevel(LEVEL), level: LEVEL }, skills, equipment: worn, hunt_settings: { preset: 1, role: null, discipline: d, stance },
    level: { xp: L.XP.charXpForLevel(LEVEL), level: LEVEL, into: 0, need: 1000 }, skill_levels: Object.fromEntries(Object.entries(skills).map(([k, s]) => [k, { ...s, into: 0, need: 1000 }])),
    buffs: on.food ? [{ type: 'damage', magnitude: 5, from, until, remaining_ms: HOUR }] : [],
    talents: on.talents ? { live: true, level: LEVEL, auto: false, hand: d, points: {}, weapons: { [d]: build.road }, hearth: build.hearth, favored: null, made: {}, active: null, builds: 0, reset: null } : null,
    temper_steps: { weapon: { rank: 4, cap: 5, seated: on.temper, item_level: 40, next_at: null }, body: { rank: 3, cap: 5, seated: on.temper, item_level: 40, next_at: null } },
    pieces: { sell_left: 9, pieces: Object.keys(worn).filter((s) => s !== 'ammo').map((slot, i) => ({ id: '00000000-0000-4000-8000-0000000000' + (10 + i), base: worn[slot], slot, rarity: on.rarity ? 'very_rare' : 'rare',
      traits: on.traits ? traits.filter((t) => t.slot === slot).map(({ id, rank }) => ({ id, rank })) : [], signature: null, il: 40, worn: { slot: 0, equip_slot: slot }, stored: false })) },
    imbues: on.imbue ? { worn: { weapon: { imbue: 'might_3', band: 40, quality: 'plain', ms_left: HOUR } } } : null };
  /* the server's own words for a set changed after the rest was made: hr_temper_steps_view's seat, the piece's row */
  for (const [slot, x] of Object.entries(env.temper_steps)) { x.seated_tier = Math.floor(L.D.itemLevelOf(L.I.ITEMS[h.worn[slot] || worn[slot]]) / L.GS.GEAR_STEPS.tierSteps) - (on.temper ? 0 : 1); x.seated = Math.floor(L.D.itemLevelOf(L.I.ITEMS[worn[slot]]) / L.GS.GEAR_STEPS.tierSteps) <= x.seated_tier; }
  if (on.put) env.pieces.pieces = env.pieces.pieces.filter((p) => p.slot !== on.put.slot).concat(on.put.piece ? [{ ...on.put.piece, worn: { slot: 0, equip_slot: on.put.slot } }] : []);
  if (on.bag) env.pieces.pieces.push(on.bag);
  const seated = Object.fromEntries(Object.entries(env.temper_steps).filter(([, x]) => x.seated).map(([slot, x]) => [slot, x.rank]));
  const perks = { ok: true, temperSteps: seated, wornRarity: Object.fromEntries(env.pieces.pieces.map((p) => [p.slot, p.rarity])) };
  env.character_sheet = { fresh: true, combat: L.SHEET.characterSheetOf(env, perks, nowMs) };
  const cs = { slot: 0, read: (k) => env[k], serverNow: () => nowMs };
  const member = { user: 'u', slot: 0, seat: 0, leads: true, unit_id: null, state: env, perks, session: { id: 's', instance_id: 'i', basics: {}, options: { stance }, bar: barOf(L, d, h) },
    worn_traits: on.traits ? traits.map(({ id, rank }) => ({ id, rank })) : null, worn_imbues: on.imbue ? [{ id: 'might_3', band: 40, msLeft: HOUR }] : null };
  return { cs, env, member };
}
const barOf = (L, d, h) => Object.values(L.AB.ABILITIES).filter((r) => r.active && r.disciplines.includes(d) && !(r.unlock > (h.skills[L.AB.abilitySkill(r)] || 1)))
  .map((r) => ({ id: 'a_' + r.id, enabled: r.id !== 'hunters_mark', action: { type: 'ability', id: r.id }, conditions: [] }));

/* A MINUTE THE ENGINE PLAYS: `d` alone on a plain creature that never falls, in a room read at the hero's own Level. The blows it landed: [{ ability, amount, dot }]. */
function fight(L, d, on, seed) {
  const at = L.PR.PRACTICE.startMs, { member } = heroOf(L, d, on, at), out = [];
  const where = L.HG.huntGroundOf('bellstone_cut'), cut = L.PR.practiceGround(where.ground, 'steady', L.M.MONSTERS), pocket = cut.pockets[cut.route[0]];
  /* (one creature: a pack is what the crowd Talents wait on) */
  const ground = { ...cut, id: 'plain_room', hall: 'plain_room', gearLevel: LEVEL, pockets: cut.pockets.map((p) => (p === pocket ? { ...p, spawns: [{ ...p.spawns[0], count: 1 }] } : p)) };
  for (const m of Object.values(L.M.MONSTERS)) Object.assign(m, { hp: 1e8, elements: {}, weaponWeak: null, weaponResist: [], def: 0, atk: 1 });   // this test's own copy of the rows
  const [mi] = L.TT.practiceLineup({ hunt: 'bellstone_cut', risk: 'steady', step: 0, level: LEVEL, members: [member] }, 0, null);
  mi.buffs = member.state.buffs;
  for (const id of Object.keys(L.I.ITEMS)) if (id.endsWith('_rune')) mi.huntSession.bag[id] = { loaded: 1000 };
  L.PR.practiceFight({ members: [mi], key: mi.key, ground, grid: where.grid, monsters: L.M.MONSTERS, items: L.I.ITEMS, seed: L.SEED.seederFor('1565', 'hits:' + seed),
    onEvents: (list) => { for (const e of list) out.push(e); } });
  return out;
}

/* THE TAB'S ROWS for hero `d` with parts `on` */
const tabOf = (L, d, on) => L.HN.hitTable(L.HN.hitHeroOf(heroOf(L, d, on, L.PR.PRACTICE.startMs).cs));
/* the hero's own hits on a creature under no mark and no status (each of those moves what the next blow lands), by ability */
function clean(L, evs) {
  const on = new Map(), by = {}, key = (e) => e.t + ':' + e.status;
  for (const e of evs) {
    if (e.type === 'mark') on.set(e.t + ':mark', 1);
    /* (a Steel Arrow's Winded lowers what the creature deals, never what it takes) */
    if (e.type === 'status_on' && e.status !== 'steel_edge') on.set(key(e), 1);
    if (e.type === 'status_off') on.delete(key(e));
    if (e.type !== 'dmg' || e.max !== undefined || e.dot || e.follow || e.crit || [...on.keys()].some((k) => k.startsWith(e.t + ':'))) continue;
    (by[e.ability] = by[e.ability] || []).push(e.amount);
  }
  return by;
}

export async function pure(base) {
  const L = await load(base), bad = [], say = (r, x) => bad.push(r + ' ' + x), all = Object.keys(HEROES);
  for (const d of all) for (const on of [PLAIN, ALL]) {
    const tab = tabOf(L, d, on), hits = {}, what = d + (on === ALL ? ' with everything' : ' plain');
    /* (more fights for a hero whose own Bleeds are nearly always on the creature: few of its blows land on a clean one) */
    for (let seed = 1; seed <= 8 || (seed <= 32 && (hits.basic || []).length < 24); seed++) for (const [k, list] of Object.entries(clean(L, fight(L, d, on, seed)))) (hits[k] = hits[k] || []).push(...list);
    for (const [k, list] of Object.entries(hits)) {
      const r = tab.find((x) => x.id === k), row = L.AB.ABILITIES[k];
      if (!r) { say('HN-FIGHT', what + ' lands ' + k + ', which the tab leaves out'); continue; }
      /* (an ability that lands harder with no ally beside its hero: this fight is one hero's) */
      const alone = row ? L.AB.alonePmOf(row, true) / 1000 : 1, lo = Math.min(...list) / alone, hi = Math.max(...list) / alone;
      /* (a heal that also strikes: the tab's row is its healing, the blow is a share of a basic attack) */
      const of = r.kind === 'heal' && row.wave ? { min: tab[0].min * row.wave.sharePm / 1000, max: tab[0].max * row.wave.sharePm / 1000 } : r;
      if (lo < of.min - 1 || hi > of.max + 1) say('HN-FIGHT', what + ': ' + k + ' landed ' + lo + ' to ' + hi + ', the tab says ' + of.min + ' to ' + of.max);
      if (k === 'basic' && (list.length < 20 || lo > r.min * 1.12 || hi < r.max * 0.88)) say('HN-FIGHT', what + ': ' + list.length + ' basic attacks came nowhere near ' + r.min + ' to ' + r.max + ': ' + lo + ' to ' + hi);
    }
    if (Object.keys(hits).length < 2) say('HN-FIGHT', what + ' used no ability');
  }
  /* CRITICAL HITS, on the two heroes whose Talents bring 10% and more */
  for (const d of ['dual_axe', 'ranged']) {
    const all_ = [1, 2, 3, 4, 5].flatMap((seed) => fight(L, d, ALL, seed)).filter((e) => e.type === 'dmg' && e.max === undefined && !e.dot && !e.follow && e.ability === 'basic'), [r] = tabOf(L, d, ALL);
    /* (against the same fight's plain hits: a Talent that waits on something, or a status on the creature, moves both alike) */
    const mean = (list) => list.reduce((n, e) => n + e.amount, 0) / list.length, crits = all_.filter((e) => e.crit).length;
    const lands = mean(all_) / mean(all_.filter((e) => !e.crit)), says = r.avg / ((r.min + r.max) / 2);
    if (crits < 10) say('HN-CRIT', 'CONTROL: ' + d + ' landed ' + crits + ' critical hits');
    if (Math.abs(lands / says - 1) > 0.04) say('HN-CRIT', d + "'s critical hits raise its average x" + lands.toFixed(3) + ', the tab says x' + says.toFixed(3));
  }
  /* THE PARTS */
  const total = (rows) => rows.reduce((n, r) => n + r.avg, 0);
  for (const d of all) for (const part of Object.keys(PLAIN)) {
    const with_ = total(tabOf(L, d, { ...PLAIN, [part]: true })), without = total(tabOf(L, d, PLAIN));
    if (part === 'style' && d === 'shield' ? !(with_ < without) : !(with_ > without)) say('HN-PARTS', d + ': ' + part + ' moves the numbers from ' + without + ' to ' + with_);
  }
  const hero = L.HN.hitHeroOf(heroOf(L, 'dual_axe', PLAIN, L.PR.PRACTICE.startMs).cs), bare = JSON.stringify(L.HN.hitTable(hero));
  const idle = (t) => t.raises === 'defense' && !t.trade || ['target_weak', 'ally_hp_pct', 'target_is_boss'].includes(t.when.metric) || (t.when.metric === 'self_hp_pct' && t.when.op === 'lt' && !t.trade);
  for (const [id, t] of Object.entries(L.TR.TRAITS)) for (const rank of [1, 2, 3]) {
    const rows = L.HN.hitTable({ ...hero, traits: [{ id, rank }] });
    if (rows.some((r) => ![r.min, r.max].every((n) => Number.isInteger(n) && n > 0) || r.min > r.max || !(r.perSec > 0))) say('HN-ALL', id + ' ' + rank + ' answers no whole numbers');
    if (idle(t) && JSON.stringify(rows) !== bare) say('HN-PARTS', id + ' counts though what it waits on is not there');
  }
  for (const d of all) {
    const { cs, env } = heroOf(L, d, { ...ALL, style: false, traits: false, talents: false, imbue: false }, L.PR.PRACTICE.startMs), r = L.HN.hitTable(L.HN.hitHeroOf(cs))[0], s = env.character_sheet.combat.damage;
    if (r.min !== s.min || r.max !== s.max) say('HN-SHEET', d + ' reads ' + r.min + ' to ' + r.max + ', the sheet ' + s.min + ' to ' + s.max);
  }
  /* WHAT EACH THING ADDS */
  for (const d of all) {
    const on = L.HN.hitHeroOf(heroOf(L, d, ALL, L.PR.PRACTICE.startMs).cs), a = L.HN.damageParts(on), of = (r, id) => r.parts.find((x) => x.id === id).pm;
    const product = a.parts.reduce((n, x) => n * (1 + x.pm / 1000), 1) * 1000 - 1000;
    if (Math.abs(product - a.totalPm) > 6) say('HN-ADDS', d + ': the parts multiply to ' + product.toFixed(0) + ', the total says ' + a.totalPm);
    const perSec = (h, bare) => L.HN.hitTable(h, 0, bare).filter((r) => r.kind === 'hit').reduce((n, r) => n + r.perSec, 0), none = { ...on, temperSteps: null, wornRarity: null, buffs: [], traits: [], imbues: [], roads: null, dealtPm: 1000, sheet: { hit: L.HN.heroUnit({ ...on, sheet: null }, true).accuracy * 100, crit: 0 } };
    /* (whole numbers here, to the thousandth there: a hit of eight rounds by six in a hundred) */
    const by = (perSec(on, false) / perSec(none, true) - 1) * 1000;
    if (Math.abs(by - a.totalPm) > a.totalPm * 0.1) say('HN-ADDS', d + ': all of it is ' + a.totalPm + ', the table goes up by ' + by.toFixed(0));
    if (!(a.allTraitsPm >= a.totalPm)) say('HN-ADDS', d + ': With All Traits ' + a.allTraitsPm + ' is under the total ' + a.totalPm);
    for (const id of ['equipment', 'upgrades', 'traits', 'talents', 'food', 'imbues']) if (!(of(a, id) > 0)) say('HN-ADDS', d + ': ' + id + ' adds ' + of(a, id));
    const b = L.HN.damageParts({ ...on, traits: [], buffs: [], wornRarity: null });
    if (of(b, 'traits') !== 0 || of(b, 'food') !== 0) say('HN-ADDS', d + ': what is not on adds ' + JSON.stringify(b.parts));
    const slot = Object.keys(on.equipment).find((k) => k !== 'ammo'), rare = L.HN.damageParts({ ...on, wornRarity: { [slot]: 'rare' } }).totalPm;
    if (!(rare > L.HN.damageParts({ ...on, wornRarity: null }).totalPm)) say('HN-ADDS', d + ': one Rare put on does not move the total');
  }
  /* THE OVERVIEW beside the tab */
  for (const d of all) for (const on of [PLAIN, ALL]) {
    const { cs } = heroOf(L, d, on, L.PR.PRACTICE.startMs), [r] = tabOf(L, d, on), cards = [], html = L.OV.combatRows(cs, { add: (k, c) => (cards.push(c), '') }, {}, ['damage']);
    const says = (html.match(/\d+–\d+/g) || []).join(), bare = cards.length === 1 && cards[0].rows.length ? /** @type {string} */ (cards[0].rows[0][1]).split('–').map(Number) : [];
    if (says !== r.min + '–' + r.max) say('HN-VIEW', d + (on === ALL ? ' with everything' : ' plain') + ': the Overview says ' + says + ', the Damage tab ' + r.min + '–' + r.max);
    if (!(bare[0] > 0 && bare[1] < r.max)) say('HN-VIEW', d + ': with nothing worn it says ' + bare.join('–'));
  }
  /* THE SWAP: what Item Details says against the hero who has it on */
  const NOW = L.PR.PRACTICE.startMs, rare = (id, slot, trait) => ({ id: '00000000-0000-4000-8000-000000000099', base: id, slot, rarity: 'very_rare', traits: trait ? [{ id: trait, rank: 2 }] : [], signature: null, il: L.D.itemLevelOf(L.I.ITEMS[id]), worn: null, stored: false });
  for (const [d, slot, id, piece] of SWAPS) for (const on of [PLAIN, ALL]) {
    const bag = piece ? rare(id, slot, piece) : null, { cs } = heroOf(L, d, { ...on, bag }, NOW), item = L.V.itemOf(bag ? L.PS.pieceById(cs, bag.id) : id), row = L.V.verdictFor(item, L.V.heroFacts(cs), slot);
    const got = L.HS.hitsAfter(row, item), a = L.HN.hitHeroOf(cs), b = L.HN.hitHeroOf(heroOf(L, d, { ...on, put: { slot, id, piece: bag } }, NOW).cs), [x] = L.HN.hitTable(b);
    const hit = Math.round((L.HN.heroUnit(b).accuracy - L.HN.heroUnit(a).accuracy) * 1000), what = d + ' with ' + id + (piece ? ' (' + piece + ')' : '') + (on === ALL ? ' and everything' : '');
    if (row.need) { say('HN-SWAP', 'CONTROL: ' + what + ' needs ' + JSON.stringify(row.need)); continue; }
    if (!L.GS.fixedTraitsOf(id).every((t) => b.traits.some((x) => x.id === t.id && x.rank === t.rank))) say('HN-SWAP', what + ' leaves out the Trait the item always carries');
    if (!got || got.basic.join() !== [x.min, x.max].join() || Math.abs(got.hitPm - hit) > 1) say('HN-SWAP', what + ' reads ' + JSON.stringify(got) + ', worn it is ' + [x.min, x.max] + ', Hit Chance by ' + hit);
    else if (Math.abs(got.basicPm - L.HN.hitChange(a, b).basicPm) > 1 || !(got.basicPm !== 0)) say('HN-SWAP', what + ' moves a hit by ' + got.basicPm + ', worn by ' + L.HN.hitChange(a, b).basicPm);
  }
  const own = heroOf(L, 'shield', ALL, NOW).cs, idleRow = L.V.verdictFor(L.V.itemOf('steel_sword', { hero: 0, slot: 'weapon' }), L.V.heroFacts(own));
  if (L.HS.hitsAfter(idleRow, L.V.itemOf('steel_sword')) !== null) say('HN-SWAP', 'the piece already worn says a change');
  if (L.HN.hitHeroOf({ slot: 0, read: () => undefined }) !== null) say('HN-ALL', 'a hero not loaded yet is no null');
  return bad;
}

const F = 'src/shell/hit-numbers.js';
const MUTANTS = [
  ['HN-CRIT the average leaves critical hits out', F, '(critChancePm(u) / 1000) * (COMBAT_BALANCE.critMult - 1)', '0'],
  ['HN-FIGHT a spell or ranged Trait is left out of a basic attack', F, '.roles[0],   //', '.roles[9],   //'],
  ['HN-FIGHT gear counts once', F, ", gearLevel: hero.level }", ' }'],
  ['HN-VIEW the Overview says the server row, Talents and Traits left out', 'src/shell/windows/character/iron-overview.js', 'dealt(hero ? basicHit(hero) : c.damage)', 'dealt(c.damage)'],
  ['HN-VIEW nothing worn still counts the gear', F, 'equipment = bare ? {} : worn', 'equipment = worn'],
  ['HN-ADDS the parts are each measured alone', F, 'const was = last; last = rate(on);', 'const was = none; last = rate(on);'],
  ['HN-ADDS the food is never put back', F, "(h) => ({ buffs: h.buffs })", '(h) => ({})'],
  ['HN-ADDS With All Traits asks for a fight', F, "metric: 'self_hp_pct', op: 'gte', value: 0", "metric: 'in_fight', op: 'eq', value: true"],
  ['HN-SWAP Temper rides up a tier', F, 'stays ? x.seated :', 'true ? x.seated :'],
  ['HN-SWAP the old piece leaves its rarity behind', F, '&& !(swap && swap.slot === k)', ''],
  ['HN-SWAP a Rare is read as its plain base', 'src/shell/hit-swap.js', 'piece: item.piece ? pieceById(cs, item.piece) : null', 'piece: null'],
  ['HN-SWAP a Tower weapon has no Trait', F, '.concat(Object.values(equipment).flatMap(fixedTraitsOf))', ''],
  ['HN-SWAP the Hit Chance stands still', F, 'now.sheet.hit + (b.accuracy - a.accuracy) * 100', 'now.sheet.hit'],
  ['HN-FIGHT the Fighting Style is left out', F, 'mult: (pm * style) / 1000', 'mult: pm'],
  ['HN-FIGHT a rune tier too many', F, 'versionOf(r, tier || 1)', 'versionOf(r, 5)'],
  ['HN-FIGHT the Talents of another weapon type', F, 'buildOf(tl, disciplineOf(wornRoleKey(equipment, ITEMS)))', 'buildOf(tl, null)'],
  ['HN-PARTS the Talents are left out', F, 'if (roads) syncRoads(', 'if (false) syncRoads('],
  ['HN-PARTS the Traits are left out', F, 'syncTraits(u, {', 'if (false) syncTraits(u, {'],
  ['HN-PARTS an imbuement is left out', F, 'if (imbues) Object.assign', 'if (false) u.imbues'],
  ['HN-PARTS the food is left out', F, "const bonus = (key) => buffBonusFor(hero.buffs || [], key, { away: true })", 'const bonus = (key) => 0'],
  ['HN-SHEET ranks not seated count', F, 'temperSteps: hero.temperSteps || null', 'temperSteps: null'],
  ['HN-SHEET the rarity is left out', F, 'wornRarity: hero.wornRarity || null', 'wornRarity: null'],
];

runPureGuard({ guard: 'tests/hit-numbers.mjs', green: 'the least and most hits on the Damage tab are what a real fight lands, with Talents, Traits, food and upgrades', pure, mutants: MUTANTS,
  mutate: process.argv.includes('--mutate'), copy: [EDGE] }).then((code) => process.exit(code));
