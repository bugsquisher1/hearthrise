// tests/hunt-core/ranger-bar.mjs — FREMULON'S BAR, BROWSER CLOSED (Andy 2026-10-23: "the ranger abilities are not
// firing"). Run by run-all.mjs.
//
//   fremulon-hour   live v0.2.35, 43 min watched: a Level 46 Ranger (Shortbow, NO ammo worn) with an L41 sword
//                   tank in Mosslight Glade. His bar: Hunter's Mark, Flame Volley (store Fire Rune), Precision
//                   Shot, then attack slots Copper Whetstone, Barbed Arrows, Bronze Arrows, Iron Bolts, three Melee
//                   spells and three foods. The server's tally: 4,334 damage, all `basic`; 1,012 Copper Whetstones
//                   spent (a bow loosed them, one a shot, from slot 6); his 2,600 Bronze Arrows never touched.
//                   One hour of that exact setup on the real settle (play-ground.mjs: the hr-accrue accrueHunt the
//                   world tick runs, ten-minute windows, nobody watching): no whetstone is ever shot, his arrows are,
//                   and Precision Shot, Hunter's Mark and Flame Volley all cast on their lane. The bench cut (09-crafting
//                   4.17) took the Copper Whetstone and the Barbed Arrows out of the game: the setup plays their kept
//                   peers, the Coarse Whetstone (the start kit's) and Iron Arrows (the next arrow rung), same slots.
//   client-words   the bar and Configure action say why such a slot never fires (the engine's rule, in words).
//   shot-spell-words the bar and the engine agree on a shot spell (Andy #62, v0.2.34:
//                   Precision Shot and Flame Volley read ready and never fired): eleven Ranger setups on the real settle,
//                   the engine casts it in every one, on the weapon's free shot when nothing else can fire (2027-01-01), and
//                   the bar (action-facts.js reasonOf) strikes none; then every arrow and bolt rung on a bow and on a crossbow,
//                   the wrong one never spent.
//   under-skill     a slot's ammo the hero's skill can't use yet (Mithril Arrows at its Ranged gate; a hero three under it was on them):
//                   carried, it is not shot; from the store, it is not bought; a shot spell passes it over; the next
//                   slot flies, the wait is said (rule_wait level), and at the level the same bar fires it, nothing pressed.
//
// The viewed half (the browser's engine predicts the same casts and shots, every commit matching):
// tests/hunt-live.mjs LV-RANGER, LV-SHOT-SKILL.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeReport, ROOT, plant } from './fixtures/h1.js';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { casesDone } from '../_mutant-batch.mjs';
import { NO_FREE_SHOT } from '../_no-free-shot.mjs';

const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);

/* The live rows (production read, Coordinator 2026-10-23 ~19:35 UTC), as the server stored them. */
const atk = (id) => ({ action: { type: 'attack_with_item', id }, conditions: [], join: 'and' });
const ab = (id, store) => ({ action: { type: 'ability', id, ...(store ? { store } : {}) }, conditions: [], join: 'and' });
const eat = (id, below) => ({ action: { type: 'consume', id }, conditions: [{ op: 'lt', value: below, metric: 'self_hp_pct' }], join: 'and' });
const FREMULON = Object.freeze({
  equipment: { belt: 'bronze_belt', weapon: 'shortbow', cape: 'traveler_cape', ring1: 'copper_ring', gloves: 'leather_gloves', earrings: 'copper_studs',
    necklace: 'hunter_necklace', boots: 'boarhide_boots', body: 'leather_body', pants: 'studded_pants', helmet: 'leather_helmet', ring2: 'copper_ring' },
  bag: { bronze_arrows: { loaded: 2600 }, cooked_shrimp: { loaded: 25 }, coarse_whetstone: { loaded: 2350 }, steel_whetstone: { loaded: 1340 } },
  bar: [ab('hunters_mark'), ab('flame_volley', 'plain_fire_rune'), ab('precision_shot'), null, null, atk('coarse_whetstone'), atk('iron_arrows'),
    atk('bronze_arrows'), null, atk('iron_bolts'), null, null, ab('turning_cut'), ab('power_strike'), ab('flame_strike', 'plain_fire_rune'),
    eat('salted_shark', 30), eat('salted_swordfish', 40), eat('salted_lobster', 50), null, null],
  options: { chase: true, stance: 'offensive', distance: 3, target_mode: 'follow' },
});
const HANK = Object.freeze({ equipment: { weapon: 'steel_sword', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' },
  bag: { cooked_shrimp: { loaded: 200 } }, bar: [ab('challenge'), ab('power_strike'), eat('salted_shrimp', 60)] });

/** One hour of Fremulon + Hank on `P` (a play runner): what the Ranger cast, shot, spent and dealt. */
function fremulonHour(P) {
  const casts = {}, shots = {}, dmg = {}, uses = {}, buys = {};
  let unit = null;
  const x = P.run('mosslight_glade', [46, 41], ['ranger', 'tank'], {
    spanMs: 3600000,
    equipment: (role) => JSON.parse(JSON.stringify((role === 'ranger' ? FREMULON : HANK).equipment)),
    bag: (role) => JSON.parse(JSON.stringify((role === 'ranger' ? FREMULON : HANK).bag)),
    bar: (role) => JSON.parse(JSON.stringify((role === 'ranger' ? FREMULON : HANK).bar)),
    options: (role) => (role === 'ranger' ? { ...FREMULON.options } : {}),
    onWindow: (out) => {
      const r = out.members.find((p) => p.key === P.memberKey('ranger', 0));
      if (!r) return;
      if (Number.isInteger(r.hunt.unit_id)) unit = r.hunt.unit_id;
      for (const e of out.events || []) {
        if (e.u !== unit) continue;
        if (e.type === 'cast') casts[e.ability] = (casts[e.ability] || 0) + 1;
        if (e.type === 'shot') shots[e.item] = (shots[e.item] || 0) + 1;
        if (e.type === 'dmg') dmg[e.ability] = (dmg[e.ability] || 0) + e.amount;
      }
      for (const [id, n] of Object.entries(r.hunt.uses || {})) uses[id] = (uses[id] || 0) + n;
      for (const [id, n] of Object.entries(r.hunt.buys || {})) buys[id] = (buys[id] || 0) + n;
    },
  });
  return { x, casts, shots, dmg, uses, buys };
}

const ARROW = (id) => /_(arrows|bolts)$/.test(id);
function judge(r, quiet) {
  const shot = (pred) => Object.entries(r.shots).filter(([id]) => pred(id)).reduce((n, [, k]) => n + k, 0);
  const stones = Object.keys(r.uses).concat(Object.keys(r.shots)).filter((id) => /whetstone/.test(id));
  if (!quiet) {
    console.log('  fremulon-hour: Mosslight Glade, L46 Ranger + L41 sword tank, 1 h, browser closed: casts ' + JSON.stringify(r.casts)
      + '; shots ' + JSON.stringify(r.shots) + '; damage ' + JSON.stringify(r.dmg) + '; own spent ' + JSON.stringify(r.uses)
      + '; store ' + JSON.stringify(r.buys) + '; kills/h ' + r.x.kills + ', falls ' + r.x.falls);
  }
  if (r.x.falls || r.x.ended.length) return 'CONTROL: the hour did not run whole (' + r.x.ended.join(', ') + ', falls ' + r.x.falls + ')';
  if (!(r.x.kills >= 300)) return 'CONTROL: ' + r.x.kills + ' kills/h (no fight to measure)';
  if (stones.length) return 'a bow spent or shot a whetstone: own ' + JSON.stringify(r.uses) + ', shots ' + JSON.stringify(r.shots);
  if (shot(ARROW) < 300) return 'the Ranger shot ' + shot(ARROW) + ' arrows in an hour (want 300+)';
  for (const [id, min] of [['hunters_mark', 60], ['precision_shot', 60], ['flame_volley', 20]]) {
    if (!((r.casts[id] || 0) >= min)) return id + ' cast ' + (r.casts[id] || 0) + ' times in an hour (want ' + min + '+): ' + JSON.stringify(r.casts);
  }
  return (r.dmg.precision_shot || 0) > 0 ? null : 'Precision Shot dealt nothing: ' + JSON.stringify(r.dmg);
}

/* A SLOT'S AMMO THE HERO CAN'T USE YET, BROWSER CLOSED (supplies keep their skill, Tyler 2026-10-24; designer 2026-11-03: the slot
   stays, the engine passes it over, the bar says why). Ten minutes on the real settle, every setup alone in the Glade above its band. */
function underSkillRun(P, L, bar, bag, start) {
  const shots = [], uses = {}, buys = {}, casts = {}, waits = [];
  let unit = null;
  const x = P.run('mosslight_glade', L, ['ranger'], {
    spanMs: 720000, windowMs: 60000, start,
    equipment: () => ({ weapon: 'willow_longbow', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' }),
    bag: () => JSON.parse(JSON.stringify(bag)), bar: () => JSON.parse(JSON.stringify(bar)),
    onWindow: (out) => {
      const r = out.members[0];
      if (Number.isInteger(r.hunt.unit_id)) unit = r.hunt.unit_id;
      for (const e of out.events || []) {
        if (e.u !== unit) continue;
        if (e.type === 'shot') shots.push(e.item);
        if (e.type === 'cast') casts[e.ability] = (casts[e.ability] || 0) + 1;
        if (e.type === 'rule_wait' && e.why === 'level') waits.push(e.rule_label);
      }
      for (const [id, n] of Object.entries(r.hunt.uses || {})) uses[id] = (uses[id] || 0) + n;
      for (const [id, n] of Object.entries(r.hunt.buys || {})) buys[id] = (buys[id] || 0) + n;
    },
  });
  return { x, shots, uses, buys, casts, waits };
}
const countOf = (list, id) => list.filter((x) => x === id).length;
/* `bare`: the same engine without a bow's free arrows (_no-free-shot.mjs), where the wait and the no_fight end can be seen. */
async function underSkill(root, bare) {
  const P = await loadPlay(root), B = await loadPlay(bare);
  const XP = await import(pathToFileURL(join(root, 'src/core/xp.js')).href + V);
  /* Mithril's gate read off the row (core-model.js SUPPLY_GATES, Ranged 39 since the designer's ruling 29 section 7 item 10), and a hero three under it */
  const { ITEMS } = await import(pathToFileURL(join(root, 'src/data/items.js')).href + V);
  const G = ITEMS.mithril_arrows.reqLv, U = G - 3;
  const BAR = [ab('precision_shot'), atk('mithril_arrows'), atk('bronze_arrows')];
  const BAG = { mithril_arrows: { loaded: 2000 }, bronze_arrows: { loaded: 1 } };
  /* carried, under the skill: not one spent, the next slot flies, the shot spell looses it */
  const low = underSkillRun(P, U, BAR, BAG);
  if (!(low.shots.length >= 20)) return 'CONTROL: a Ranged ' + U + ' hero shot ' + low.shots.length + ' time(s) in 12 min';
  if (countOf(low.shots, 'mithril_arrows') || low.uses.mithril_arrows) return 'Ranged ' + U + ' shot Mithril Arrows (Ranged ' + G + '): shots ' + countOf(low.shots, 'mithril_arrows') + ', spent ' + low.uses.mithril_arrows;
  if (!countOf(low.shots, 'bronze_arrows')) return 'Ranged ' + U + ' did not fall through to the next slot: ' + JSON.stringify([...new Set(low.shots)]);
  if (!(low.casts.precision_shot > 0)) return 'Precision Shot never cast on the slot behind Mithril: ' + JSON.stringify(low.casts);
  /* the control: at the level the same bar and bag fire it */
  const at = underSkillRun(P, G, BAR, BAG);
  if (!(at.uses.mithril_arrows > 0) || !countOf(at.shots, 'mithril_arrows')) return 'CONTROL: Ranged ' + G + ' shot no Mithril Arrows: ' + JSON.stringify(at.uses);
  /* the store: nothing bought under the skill, the wait is said, and with nothing else to shoot the hunt ends no_fight (a slot with a test stands ahead of the worn row, conditions.js attackOrder) */
  /* (the hero stands twelve minutes under the Glade's blows and must outlast the no-fight clock: since the to-hit ratio, 2026-11-20, a Level
     alone no longer turns those blows aside, so this one carries a Defense the Glade's aims mostly miss) */
  const sturdy = () => ({ skills: Object.fromEntries(['melee', 'ranged', 'magic', 'defense', 'inner_flame'].map((k) => [k, XP.skillXpForLevel(k, k === 'defense' ? 150 : U)])) });
  const only = [{ ...atk('mithril_arrows'), conditions: [{ metric: 'self_hp_pct', op: 'lte', value: 100 }] }];
  const free = underSkillRun(P, U, only, {}, sturdy);
  if (free.buys.plain_mithril_arrows || free.shots.length || !(free.x.kills > 20)) return 'Ranged ' + U + ' with only Mithril on its bar: bought ' + JSON.stringify(free.buys) + ', shot it ' + free.shots.length + ' time(s), ' + free.x.kills + ' kills on its free arrows';
  const store = underSkillRun(B, U, only, {}, sturdy);
  if (store.buys.plain_mithril_arrows) return 'Ranged ' + U + ' bought ' + store.buys.plain_mithril_arrows + ' store Mithril Arrows';
  if (store.shots.length) return 'Ranged ' + U + ' with only Mithril on its bar shot ' + store.shots.length + ' time(s)';
  if (!store.waits.includes('mithril_arrows')) return 'the wait was not said (rule_wait level): ' + JSON.stringify(store.waits);
  if (!store.x.ended.some((e) => /no_fight/.test(e))) return 'a hero with nothing it can shoot ended ' + JSON.stringify(store.x.ended) + ', want no_fight';
  const bought = underSkillRun(P, G, [atk('mithril_arrows')], {});
  if (!bought.buys.plain_mithril_arrows) return 'CONTROL: Ranged ' + G + ' bought no store Mithril Arrows: ' + JSON.stringify(bought.buys);
  /* the slot wakes at the level mid-hunt: the same bar, nothing pressed */
  const near = underSkillRun(P, U, BAR, BAG, () => ({ skills: Object.fromEntries(['melee', 'ranged', 'magic', 'defense', 'inner_flame'].map((k) => [k, k === 'ranged' ? XP.skillXpForLevel('ranged', G) - 200 : XP.skillXpForLevel(k, U)])) }));
  const first = near.shots.indexOf('mithril_arrows');
  if (!(first > 0) || near.shots[0] !== 'bronze_arrows') return 'the slot did not wake at Ranged ' + G + ' mid-hunt: first Mithril shot at ' + first + ', shots ' + JSON.stringify([...new Set(near.shots)]);
  console.log('  under-skill: 12 min alone in the Glade: Ranged ' + U + ' shots ' + low.shots.length + ' [' + [...new Set(low.shots)].join(', ') + '], Precision Shot ' + low.casts.precision_shot + ', Mithril spent 0; Ranged ' + G + ' Mithril spent ' + at.uses.mithril_arrows
    + '; store at ' + U + ' bought 0, ended ' + store.x.ended.join(', ') + '; store at ' + G + ' bought ' + bought.buys.plain_mithril_arrows + '; wakes at Ranged ' + G + ' after ' + first + ' shots');
  return null;
}

/* THE SCREEN SAYS WHY (Andy 2026-10-23: a whetstone attack slot looked ready on the bar). The bar's struck
   reason (action-facts.js reasonOf) and Configure action (weaponWarning, the Ammo run) read the engine's own rule
   (hunt-roles.js shootsItem): a Ranger's whetstone slot and a rune slot are struck in words (no weapon shoots
   either: a rune fuels spells only, Tyler 2026-10-23), his arrows read ready; the Ammo run offers neither, and
   every arrow and bolt in it reads ready for a Ranger. */
const V = sourceQuery(ROOT);
async function clientWords(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  const F = await imp('src/shell/action-facts.js'), T = await imp('src/shell/action-table.js'), B = await imp('src/shell/bar-assign.js');
  /* The bag's "Put on the bar" (bar-assign.js barKind, the same attackItem the server's hr_hunt_action_ids pins): Andy a41,
     a whetstone is not ammo for the bar; a rune neither; arrows and bolts are. */
  const kinds = ['coarse_whetstone', 'steel_whetstone', 'chalked_fire_rune', 'iron_arrows', 'iron_bolts'].map((id) => B.barKind(id));
  if (JSON.stringify(kinds) !== JSON.stringify([null, null, null, 'ammo', 'ammo'])) return 'the bag puts on the bar (whetstones, rune, arrows, bolts): ' + JSON.stringify(kinds);
  const set = { role: 'ranger', supplySource: 'mine', onEmpty: 'switch', store: [] };
  const slot = (id) => ({ action: { type: 'attack_with_item', id }, conditions: [], join: 'and', usable: true, count: 5 });
  const stone = F.reasonOf(slot('coarse_whetstone'), set, [{ id: 'coarse_whetstone', qty: 5 }], null);
  if (!stone || !stone.strike || stone.text !== 'This is a whetstone, so it never fires.') return 'a bow\'s Coarse Whetstone slot reads ' + JSON.stringify(stone);
  const rune = F.reasonOf(slot('chalked_fire_rune'), set, [{ id: 'chalked_fire_rune', qty: 5 }], null);
  if (!rune || !rune.strike || rune.text !== 'This is a rune, so it never fires.') return 'a bow\'s Chalked Fire Rune slot reads ' + JSON.stringify(rune);
  const arrows = F.reasonOf(slot('iron_arrows'), set, [{ id: 'iron_arrows', qty: 5 }], null);
  if (arrows) return 'a bow\'s Iron Arrows slot (5 carried) reads ' + JSON.stringify(arrows);
  if (!F.weaponWarning({ type: 'attack_with_item', id: 'coarse_whetstone' }, null, 'ranger')) return 'Configure action says nothing about a whetstone attack slot';
  /* A SHOT UNDER ITS SKILL (the bag reads the server's skills section): struck with both numbers, a word in Configure action, kept on a
     bar, quiet at the level, and never a guess before the server has said (SAY WHY, Tyler 2026-10-25). */
  const at = (n) => ({ ranged: { xp: 1, level: n } });
  /* Mithril's gate read off the row (core-model.js SUPPLY_GATES), and a hero three under it */
  const G = (await imp('src/data/items.js')).ITEMS.mithril_arrows.reqLv, U = G - 3;
  const held = [{ id: 'mithril_arrows', qty: 5 }];
  const under = F.reasonOf(slot('mithril_arrows'), set, held, null, null, at(U));
  if (!under || !under.strike || under.code !== 'skill' || under.text !== 'Requires Ranged ' + G + ', now ' + U + '. Your next ammo fires until then.') return 'Mithril Arrows at Ranged ' + U + ' read ' + JSON.stringify(under);
  if (F.reasonOf(slot('mithril_arrows'), set, held, null, null, at(G))) return 'Mithril Arrows at Ranged ' + G + ' read ' + JSON.stringify(F.reasonOf(slot('mithril_arrows'), set, held, null, null, at(G)));
  if (F.reasonOf(slot('mithril_arrows'), set, held, null, null, null)) return 'with no skills from the server yet, Mithril Arrows read ' + JSON.stringify(F.reasonOf(slot('mithril_arrows'), set, held, null, null, null));
  if (F.weaponWarning({ type: 'attack_with_item', id: 'mithril_arrows' }, null, 'ranger', at(U)) !== under.text) return 'Configure action on Mithril Arrows at Ranged ' + U + ' reads ' + JSON.stringify(F.weaponWarning({ type: 'attack_with_item', id: 'mithril_arrows' }, null, 'ranger', at(U)));
  if (F.weaponWarning({ type: 'attack_with_item', id: 'mithril_arrows' }, null, 'ranger', at(G))) return 'Configure action warns at Ranged ' + G;
  const ammoRun = (skills) => T.tableOf('ammo', { role: 'ranger', bag: [], store: [], skills }).runs.find((r) => r.kind === 'ammo').rows.find((r) => r.action.id === 'mithril_arrows');
  if (!ammoRun(at(U)).locked || ammoRun(at(U)).lockWhy !== 'Requires Ranged ' + G + ', now ' + U) return 'the Ammo run at Ranged ' + U + ' reads ' + JSON.stringify(ammoRun(at(U)));
  if (ammoRun(at(G)).locked || ammoRun(null).locked) return 'the Ammo run locks Mithril Arrows at Ranged ' + G + ' or before the server has said: ' + JSON.stringify([ammoRun(at(G)).locked, ammoRun(null).locked]);
  const run = T.tableOf('ammo', { role: 'ranger', bag: [], store: [] }).runs.find((r) => r.kind === 'ammo');
  const row = (id) => (run && run.rows.find((r) => r.action.id === id)) || null;
  const stones = (run ? run.rows : []).filter((r) => /whetstone|_rune$/.test(r.action.id)).map((r) => r.action.id);
  if (stones.length) return 'the Ammo run offers a whetstone or a rune as a shot: ' + stones.join(', ');
  return row('iron_arrows') && !row('iron_arrows').locked && row('iron_bolts') && !row('iron_bolts').locked ? null
    : 'the Ammo run for a bow: Iron Arrows ' + JSON.stringify(row('iron_arrows')) + ', Iron Bolts ' + JSON.stringify(row('iron_bolts'));
}

/* THE BAR AND THE ENGINE AGREE ON A SHOT SPELL (Andy #62). Each setup plays five minutes of the Sewer
   with a tank on the real settle (nobody watching) and asks the bar's reason for Precision Shot as the action bar does
   (the worn ammo passed: action-bar.js). Since 2027-01-01 a bow or crossbow always has its free shot, so every setup casts
   and none is struck, whatever is worn, slotted or carried. */
async function shotSpellWords(root) {
  const P = await loadPlay(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  const F = await imp('src/shell/action-facts.js'), SB = await imp('src/data/supply-basics.js'), HR = await imp('src/data/hunt-roles.js');
  const store = SB.BASIC_SUPPLIES.map((b) => ({ id: b.id, kind: b.kind, partner: b.partner, price: b.price }));
  const off = { supplySource: 'mine', onEmpty: 'end' };
  const CASES = [
    ['no arrows anywhere', null, {}, [], {}],
    ['Bronze worn and carried', 'bronze_arrows', { bronze_arrows: { loaded: 50 } }, [], {}],
    ['Bronze worn, none carried', 'bronze_arrows', {}, [], {}],
    ['Iron worn, none carried, store on', 'iron_arrows', {}, [], {}],
    ['Iron worn, none carried, store off', 'iron_arrows', {}, [], off],
    ['a Iron slot, none carried, store on', null, {}, [atk('iron_arrows')], {}],
    ['a Iron slot, none carried, store off', null, {}, [atk('iron_arrows')], off],
    ['a whetstone slot, carried', null, { coarse_whetstone: { loaded: 50 } }, [atk('coarse_whetstone')], {}],
    ['Iron Arrows carried, neither worn nor on the bar', null, { iron_arrows: { loaded: 50 } }, [], {}],
    ['an Iron Bolts slot on a bow, carried', null, { iron_bolts: { loaded: 50 } }, [atk('iron_bolts')], {}],
    ['a Mithril slot, carried, under its Ranged', null, { mithril_arrows: { loaded: 50 } }, [atk('mithril_arrows')], {}],
  ].map((c) => [...c, null, 'precision_shot', 20]);
  /* A BOW LOOSES ARROWS, A CROSSBOW BOLTS (shotArmOf, 2026-12-23): every rung of both on each weapon, with that weapon's own free shot. Both
     cast it all hunt; the wrong one is never spent (the free shot flies). Level 125 is over every rung's gate. */
  const RUNGS = ['bronze', 'iron', 'steel', 'mithril', 'rune', 'emberhead', 'dawnpoint'];
  const PAIRS = new Map();
  for (const [weapon, move, right] of [['longbow', 'precision_shot', 'arrows'], ['oak_crossbow', 'siege_bolt', 'bolts']]) {
    for (const kind of ['arrows', 'bolts']) for (const rung of RUNGS) {
      const id = rung + '_' + kind, label = weapon + ' with a ' + id + ' slot';
      PAIRS.set(label, kind === right);
      CASES.push([label, null, { [id]: { loaded: 200 } }, [atk(id)], off, weapon, move, 125]);
    }
  }
  const bad = [];
  let cast = 0;
  for (const [label, ammo, bag, extra, sess, weapon, move, level] of CASES) {
    let n = 0, unit = null, arm = null, spent = 0;
    P.run('millrace_sewer', level, ['ranger', 'tank'], {
      spanMs: weapon ? 60000 : 300000, session: { ...sess },
      equipment: (role, seat, L) => {
        const k = P.kitFor(L, role);
        if (role === 'ranger') { delete k.ammo; if (ammo) k.ammo = ammo; if (weapon) { k.weapon = weapon; delete k.shield; } arm = HR.shotArmOf(P.ITEMS[k.weapon]); }
        return k;
      },
      bag: (role) => (role === 'ranger' ? JSON.parse(JSON.stringify(bag)) : {}),
      bar: (role) => (role === 'ranger' ? [ab(move), ...extra] : []),
      onWindow: (out) => {
        const r = out.members.find((p) => p.key === P.memberKey('ranger', 0));
        unit = r.hunt.unit_id ?? unit;
        spent += Object.values(r.hunt.uses || {}).reduce((a, k) => a + k, 0);
        for (const e of out.events || []) if (e.u === unit && e.type === 'cast' && e.ability === move) n++;
      },
    });
    const set = { role: 'ranger', arm, discipline: arm === 'crossbow' ? 'crossbow' : 'ranged', supplySource: sess.supplySource || 'mine', onEmpty: sess.onEmpty || 'switch', store,
      slots: [ab(move), ...extra].map((x) => ({ empty: false, enabled: true, usable: true, ...x })) };
    const why = F.reasonOf(set.slots[0], set, Object.entries(bag).map(([id, l]) => ({ id, qty: l.loaded })), null, ammo, { ranged: { xp: 0, level } });
    const off2 = !!why && why.strike;
    if (n > 0) cast++;
    if (!n || off2) bad.push(label + ': the engine cast ' + move + ' ' + n + ' times, the bar reads ' + JSON.stringify(why));
    if (PAIRS.has(label) && n < 3) bad.push(label + ': ' + move + ' cast ' + n + ' times in a minute (want 3+)');
    if (PAIRS.has(label) && !/bronze/.test(label) && (spent > 0) !== PAIRS.get(label)) bad.push(label + ': spent ' + spent + ' of the stack, want ' + (PAIRS.get(label) ? 'some' : 'none'));
  }
  if (!bad.length && cast !== CASES.length) return 'CONTROL: ' + cast + ' of ' + CASES.length + ' setups cast';
  return bad.length ? bad.join(' | ') : null;
}

const R = makeReport('hunt-core/ranger-bar');
let why = null;
try { why = judge(fremulonHour(await loadPlay(ROOT)), false); } catch (e) { why = 'threw ' + (e && e.stack || e); }
R.ok(!why, 'fremulon-hour: ' + why);
let words = null;
try { words = await clientWords(ROOT); } catch (e) { words = 'threw ' + (e && e.stack || e); }
R.ok(!words, 'client-words: ' + words);
let shots = null;
try { shots = await shotSpellWords(ROOT); } catch (e) { shots = 'threw ' + (e && e.stack || e); }
R.ok(!shots, 'shot-spell-words: ' + shots);
let locked = null;
const BARE = plant([NO_FREE_SHOT], PLAY_TREES);
try { locked = await underSkill(ROOT, BARE.root); } catch (e) { locked = 'threw ' + (e && e.stack || e); } finally { BARE.done(); }
R.ok(!locked, 'under-skill: ' + locked);
casesDone(R);
const SKILL_MUTANTS = [
  { name: 'the engine shoots ammo under its skill', edits: [['src/core/hunt/abilities.js', "function shotLocked(h, id) {\n", "function shotLocked(h, id) {\n  if (h) return false;\n"]] },
  { name: 'the store sells ammo under its skill', edits: [['src/core/hunt/abilities.js', "shotLocked(h, id) ? { why: 'level' } : resolveLine(h && h.hs, id, undefined);", 'resolveLine(h && h.hs, id, undefined);']] },
  { name: 'a shot under its skill reads as out of stock', edits: [['src/core/hunt/damage.js', "(l.why === 'gold_short' || l.why === 'level' ? l.why : 'no_stock')", "(l.why === 'gold_short' ? l.why : 'no_stock')"]] },
];
for (const mu of SKILL_MUTANTS) {
  const p = plant(mu.edits, PLAY_TREES), b = plant([NO_FREE_SHOT, ...mu.edits], PLAY_TREES);
  try {
    let w = null;
    try { w = await underSkill(p.root, b.root); } catch (e) { w = 'threw ' + e.message; }
    R.ok(!!w && !w.startsWith('CONTROL') && !w.startsWith('threw'), 'mutant "' + mu.name + '" was NOT caught by under-skill (' + w + ')');
  } finally { p.done(); }
}
const SHOT_MUTANTS = [
  { name: 'the bar strikes a shot spell with no shot carried (the words before 2027-01-01)', edits: [['src/shell/action-facts.js', "    if (sl.usable === false && sl.why === 'rune_level') {", "    if (r.ammo > 0 && !(bag || []).length) return { code: 'ammo', text: '', strike: true };\n    if (sl.usable === false && sl.why === 'rune_level') {"]] },
  { name: 'the engine has no free shot for a shot spell', edits: [NO_FREE_SHOT] },
  { name: 'a bow looses bolts', edits: [['src/data/hunt-roles.js', ' && (!arm || !item.firedBy || item.firedBy === arm)', '']] },
];
for (const mu of SHOT_MUTANTS) {
  const p = plant(mu.edits, ['src', ...PLAY_TREES]);
  try {
    let w = null;
    try { w = await shotSpellWords(p.root); } catch (e) { w = 'threw ' + e.message; }
    R.ok(!!w && !w.startsWith('CONTROL') && !w.startsWith('threw'), 'mutant "' + mu.name + '" was NOT caught by shot-spell-words (' + w + ')');
  } finally { p.done(); }
}
const CLIENT_MUTANTS = [
  { name: 'the bar shows a bow\'s whetstone slot as ready',
    edits: [['src/shell/action-facts.js', "  if (shot) return { code: shootsItem(set && set.role, ITEMS[a.id], set && set.arm) ? 'skill' : 'weapon', text: shot, glyph: 'uiLock', strike: true };\n", '']] },
  { name: 'the bag puts a whetstone on the bar (Andy a41)',
    edits: [['src/shell/bar-assign.js', "  if (k === 'ammo' && !attackItem(id)) return null;", "  if (k === 'ammo' && /_rune$/.test(id)) return null;"]] },
  { name: 'the bar shows a shot under its skill as ready',
    edits: [['src/shell/action-facts.js', "if (shootsItem(role, it, arm)) { const need = shortOf(a.id, skills, null); return need ? t('bar.shot_waits', { need: need.text }) : ''; }", "if (shootsItem(role, it, arm)) return '';"]] },
  { name: 'the Ammo run does not lock a shot under its skill',
    edits: [['src/shell/action-table.js', '(!shootsItem(c.role, ITEMS[id], c.set && c.set.arm) || !!short)', '!shootsItem(c.role, ITEMS[id], c.set && c.set.arm)']] },
  { name: 'Configure action offers whetstones as shots',
    edits: [['src/shell/action-table.js', "r.kind === 'ammo' && roles.some((k) => shootsItem(k, ITEMS[r.id]))", "r.kind === 'ammo'"]] },
];
for (const mu of CLIENT_MUTANTS) {
  const p = plant(mu.edits, ['src']);
  try {
    let w = null;
    try { w = await clientWords(p.root); } catch (e) { w = 'threw ' + e.message; }
    R.ok(!!w && !w.startsWith('threw'), 'mutant "' + mu.name + '" was NOT caught by client-words (' + w + ')');
  } finally { p.done(); }
}

/* The rule's own proof: the live bug, planted back, turns it red. (Its other half, a shot ability that reads only the worn ammo, now casts
   on the free shot: abilities.mjs shot-ability-looses-the-bar-arrows counts the arrow it must spend and catches it.) */
const MUTANTS = [
  { name: 'a bow shoots the whetstone an attack slot names (1,012 spent live)',
    edits: [['src/core/hunt/damage.js', '    if (!shootsItem(u.role, itemRow(h, id), h.arm)) return null;\n', ''], ['src/core/hunt/conditions.js', 'SHOOTERS.some((r) => shootsItem(r, ITEMS[id]))', "!!ITEMS[id] && ITEMS[id].reqSkill !== 'magic'"]] },
];
for (const mu of MUTANTS) {
  const p = plant(mu.edits, PLAY_TREES);
  try {
    let w = null;
    try { w = judge(fremulonHour(await loadPlay(p.root)), true); } catch (e) { w = 'threw ' + e.message; }
    R.ok(!!w && !w.startsWith('CONTROL') && !w.startsWith('threw'), 'mutant "' + mu.name + '" was NOT caught by fremulon-hour (' + w + ')');
  } finally { p.done(); }
}
if (!R.fails.length) console.log('  4 cases, ' + (MUTANTS.length + CLIENT_MUTANTS.length + SHOT_MUTANTS.length + SKILL_MUTANTS.length) + ' mutants caught');
R.finish();
