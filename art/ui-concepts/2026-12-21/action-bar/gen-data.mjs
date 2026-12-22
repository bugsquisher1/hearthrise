// Writes bar-data.js: every number the action bar prototype shows, worked out by the game's own functions.
// Usage: node gen-data.mjs [repo root with the game source]   (made with 79acaff2c8, the playable build)
// Hero health, mana and Max Hit are read off the real engine after one minute on the ground at that Level, full set worn, suggested talents.
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url)), root = (process.argv[2] || join(here, '../../../..')).replace(/\/$/, '') + '/';
const I = (p) => import(pathToFileURL(root + p).href);
const A = await I('src/data/abilities.js'), { ITEMS } = await I('src/data/items.js'), SB = await I('src/data/supply-basics.js'), RN = await I('src/data/runes.js');
const CN = await I('src/data/consumables.js'), T = await I('src/core/talents.js'), TR = await I('src/core/hunt/talent-rows.js'), CF = await I('src/shell/cast-facts.js'), BD = await I('src/shell/bar-draft.js');
const { MONSTERS } = await I('src/data/monsters.js'), P = await (await I('tests/hunt-core/fixtures/play-ground.mjs')).loadPlay(root);
const BASIC = Object.fromEntries(SB.BASIC_SUPPLIES.map((b) => [b.id, b])), RULES = CN.CONSUMABLE_RULES || {};
const C = (metric, op, value, subject) => ({ metric, op, value, ...(subject ? { subject } : {}) });
const HP = (v) => C('self_hp_pct', 'lt', v), MP = (v) => C('self_mana_pct', 'lt', v), AOE = (n) => C('enemies_in_aoe', 'gte', n);
const ab = (id, conds, o) => ({ action: { type: 'ability', id, ...(o && o.store ? { store: o.store } : {}) }, conditions: conds || A.suggestedTrigger(A.ABILITIES[id]) });
const eat = (id, c) => ({ action: { type: 'consume', id }, conditions: c }), shoot = (id) => ({ action: { type: 'attack_with_item', id }, conditions: [] });
// `start` is the bar the server gives each role (hr_hunt_role_rules, read 2026-12-22), used at Level 1 and Level 6. `adv` is a bar a player could save today: abilities in priority order, then the food, drink and ammo rules that share the same 20 places.
const SUP0 = [eat('cooked_shrimp', [HP(60)]), eat('salted_shrimp', [HP(60)]), eat('turnip_juice', [MP(30)]), eat('thin_turnip_juice', [MP(30)])];
const SUP1 = [eat('cooked_lobster', [HP(60)]), eat('salted_lobster', [HP(60)]), eat('cooked_swordfish', [HP(35)]), eat('carrot_juice', [MP(35)]), eat('thin_carrot_juice', [MP(35)])];
const HEROES = {
  aldric: { d: 'sword', role: 'melee_dps', start: [ab('power_strike', []), ab('turning_cut'), ...SUP0], full: [ab('turning_cut', [AOE(3)]), ab('flame_strike', [C('self_mana_pct', 'gte', 40)]), ab('turning_cut', [AOE(2), C('self_mana_pct', 'gte', 70)]), ab('power_strike', []), ab('rend', []), ab('parry'), ab('mend', [HP(40)]), ab('mend', [HP(70), C('self_mana_pct', 'gte', 80)]), ab('challenge'), ab('frost_slam'), ...SUP1], adv: [ab('turning_cut', [AOE(3)]), ab('flame_strike', [C('self_mana_pct', 'gte', 40)]), ab('power_strike', []), ab('parry'), ab('mend', [HP(40)]), ...SUP1], bag: { new: {}, early: {}, full: { etched_fire_rune: 214 }, adv: { etched_fire_rune: 214 } } },
  brannoc: { d: 'shield', role: 'tank', start: [ab('challenge'), ab('power_strike', []), ...SUP0], full: [ab('flame_strike', [AOE(3)]), ab('power_strike', []), ab('flame_strike', [C('self_mana_pct', 'gte', 70)]), ab('turning_cut'), ab('stagger', []), ab('challenge'), ab('frost_slam'), ab('shelter'), ab('mend', [HP(40)]), ab('parry'), ...SUP1], adv: [ab('challenge'), ab('frost_slam'), ab('flame_strike', [C('self_mana_pct', 'gte', 40)]), ab('power_strike', []), ab('shelter'), ab('mend', [HP(40)]), ...SUP1], bag: { new: {}, early: { chalked_fire_rune: 38 }, full: { etched_fire_rune: 96, etched_ice_rune: 322, etched_earth_rune: 41 }, adv: { etched_fire_rune: 96, etched_ice_rune: 322, etched_earth_rune: 41 } } },
  maela: { d: 'restoration', role: 'healer', start: [ab('greater_mend'), ab('circle_of_renewal'), ab('green_sickness', [C('ally_hp_pct', 'gte', 70, 'lowest'), C('self_mana_pct', 'gte', 40)]), ab('spring_tide'), ...SUP0], full: [ab('greater_mend', [C('ally_hp_pct', 'lt', 45, 'lowest')]), ab('spring_tide'), ab('circle_of_renewal'), ab('greater_mend', [C('ally_hp_pct', 'lt', 75, 'lowest')]), ab('mend', [HP(40)]), ab('green_sickness', [C('ally_hp_pct', 'gte', 70, 'lowest'), C('self_mana_pct', 'gte', 40)]), ab('protective_ward'), ab('green_sickness', [C('enemies_in_aoe', 'gte', 3)]), ab('arcane_barrier'), ab('frost_lance'), ...SUP1], adv: [ab('greater_mend'), ab('spring_tide'), ab('circle_of_renewal'), ab('protective_ward'), ab('green_sickness', [C('ally_hp_pct', 'gte', 70, 'lowest'), C('self_mana_pct', 'gte', 40)]), ab('mend', [HP(40)]), ...SUP1], bag: { new: {}, early: { chalked_water_rune: 84 }, full: { etched_water_rune: 611, etched_poison_rune: 130 }, adv: { etched_water_rune: 611, etched_poison_rune: 130, etched_earth_rune: 72 } } },
  tamsin: { d: 'ranged', role: 'ranger', start: [ab('hunters_mark'), ab('precision_shot'), ab('raking_shot', [AOE(3)]), ab('flame_volley', [AOE(2)]), ...SUP0, shoot('bronze_arrows')], full: [ab('flame_volley', [AOE(3)]), ab('raking_shot', [AOE(3)]), ab('precision_shot'), ab('raking_shot', [AOE(2), C('self_mana_pct', 'gte', 70)]), ab('flame_volley', [AOE(2), C('self_mana_pct', 'gte', 70)]), ab('hunters_mark'), ab('mend', [HP(40)]), ab('mend', [HP(70), C('self_mana_pct', 'gte', 80)]), ab('parry'), ab('arcane_barrier'), ...SUP1, shoot('iron_arrows'), shoot('bronze_arrows')], adv: [ab('hunters_mark'), ab('flame_volley', [AOE(3)]), ab('raking_shot', [AOE(3)]), ab('precision_shot'), ab('mend', [HP(40)]), ...SUP1, shoot('iron_arrows'), shoot('bronze_arrows')], bag: { new: {}, early: {}, full: { etched_fire_rune: 58 }, adv: { etched_fire_rune: 58 } } },
};
const SCENES = { new: { ground: 'mill_cellar', lv: 1, qty: { cooked_shrimp: 150, bronze_arrows: -1 } }, early: { ground: 'meadowbrook_thicket', lv: 6, qty: { cooked_shrimp: 131, turnip_juice: 14, bronze_arrows: -1 } }, full: { ground: 'hobbs_fell', lv: 64, qty: { cooked_lobster: 212, cooked_swordfish: 24, carrot_juice: 64, iron_arrows: 1840, bronze_arrows: -1 } }, adv: { ground: 'hobbs_fell', lv: 64, qty: { cooked_lobster: 212, cooked_swordfish: 24, carrot_juice: 64, iron_arrows: 1840, bronze_arrows: -1 } } };
// a slot can keep an ability of another weapon: it waits until that weapon is equipped
const WEAPON = { sword: 'Sword', shield: 'Shield', dual_axe: 'Dual Axes', club: 'Club', ranged: 'Bow', destruction: 'Wand', restoration: 'Staff' };
const SKILL = { melee: 'Melee', ranged: 'Ranged', magic: 'Magic', defense: 'Defense' }, num = (c) => c.value;
// Each condition in the interface's words (language guide: labels, "is below"), from the stored metric, operator and value.
const WHEN = { self_hp_pct: (c) => 'Health is ' + side(c), self_mana_pct: (c) => 'Mana is ' + side(c), ally_hp_pct: (c) => 'Lowest ally Health is ' + side(c), enemies_in_aoe: (c) => num(c) + '+ targets in range',
  allies_below: (c) => num(c) + '+ heroes below 80% Health', target_winding_up: () => 'Target is preparing an attack', party_hp_pct: (c) => 'Party Health is ' + side(c), in_fight: () => 'In combat' };
const side = (c) => (c.op === 'lt' || c.op === 'lte' ? 'below ' : '') + num(c) + '%' + (c.op === 'gte' || c.op === 'gt' ? ' or higher' : '');
const wordsOf = (c) => (WHEN[c.metric] ? WHEN[c.metric](c) : (console.log('NO WORDS', JSON.stringify(c)), BD.conditionTip(c)));
const icon = (id) => (BASIC[id] ? 'pixel/supplies/' : 'pixel/items/') + id;
const nm = (id) => (BASIC[id] ? BASIC[id].n : ITEMS[id].n);
const out = { made: 'gen-data.mjs', scenes: {} };
for (const [sk, sc] of Object.entries(SCENES)) {
  const keys = Object.keys(HEROES), plans = (r) => T.spendSuggested({}, HEROES[keys.find((k) => HEROES[k].role === r)].d, 'party', sc.lv);
  const run = P.run(sc.ground, sc.lv, keys.map((k) => HEROES[k].role), { spanMs: 60000, fullSet: true, roads: plans });
  const units = JSON.parse(run.world).u.filter((u) => u[1] === 'hero');
  const S = out.scenes[sk] = { ground: sc.ground, lv: sc.lv, heroes: {} };
  for (const k of keys) {
    const H = HEROES[k], u = units.find((x) => x[2] === H.role), maxHp = u[6], maxHit = u[32], maxMana = u[39], nodes = plans(H.role);
    const stub = {}; TR.syncTalents(stub, { talents: nodes, discipline: H.d }, sc.lv);
    const ctx = { bag: Object.entries(H.bag[sk]).map(([id, qty]) => ({ id, qty })), store: SB.BASIC_SUPPLIES, skills: Object.fromEntries(Object.keys(SKILL).map((s) => [s, { level: sc.lv }])), set: { onEmpty: 'switch' } };
    const bar = [], sup = [], pool = [];
    // the weapon's other abilities follow the bar: ready to add, or still locked by a skill level
    const own = H[sk] || H.start, on = new Set(own.map((w) => w.action.id));
    const more = Object.values(A.ABILITIES).filter((a) => a.active !== false && a.disciplines.includes(H.d) && !on.has(a.id)).map((a) => ab(a.id));
    [...own, ...more].forEach((w, at) => {
      const id = w.action.id, when = w.conditions.map(wordsOf);
      if (w.action.type !== 'ability') {
        const b = BASIC[id], it = ITEMS[id] || {}, cn = CN.CONSUMABLES[id] || {}, kind = w.action.type === 'consume' ? (cn.kind || (b && b.kind === 'mana' ? 'drink' : 'food')) : 'ammo';
        sup.push({ at, id, n: nm(id), icon: icon(id), kind, when, whenRaw: w.conditions, amt: kind === 'ammo' ? null : (b ? b.heals || b.mana : it.heals || cn.mana || cn.restores || cn.manaRestore || cn.heals || cn.amount || null), price: b ? b.price : null, q: b ? null : sc.qty[id] }); return; }
      const r0 = A.ABILITIES[id], row = TR.rowFor(stub, id), c = CF.castOf(w.action, ctx), v = A.versionOf(row, c.version), pm = Math.floor((v.outPm * (c.rune && c.rune.source === 'store' ? 750 : 1000)) / 1000);
      const amt = A.castAmount(row, maxHit, maxHp, 1000), at2 = (n) => Math.max(1, Math.round((n * pm) / 1000)), spread = (n) => [Math.max(1, Math.round(n * 0.8)), Math.max(1, Math.round(n * 1.2))];
      const land = !amt ? null : amt.hit ? { hit: spread(at2((amt.hit[0] + amt.hit[1]) / 2)) } : amt.heal ? { heal: spread(at2(amt.heal)) } : { shield: spread(at2(amt.shield)) };
      const skill = A.abilitySkill(r0), lock = r0.unlock > sc.lv ? SKILL[skill] + ' ' + r0.unlock : null;
      const rank = ['r1', 'r2', 'r3', 'r4', 'r5'].filter((x) => nodes[id + '.' + x]).length + (nodes[id + '.open'] || 0);
      (at < own.length ? bar : pool).push({ at, id, n: r0.n, lane: r0.lane, cd: row.cdMs / 1000, mana: v.mana, land, rank, lock, need: r0.unlock ? [SKILL[skill], r0.unlock] : null, weapon: r0.disciplines.includes(H.d) ? null : WEAPON[r0.disciplines[0]], party: r0.party === true, when, whenRaw: w.conditions, target: r0.target, area: row.maxHits || null, element: r0.element || null, status: r0.status || null, statusS: row.statusMs ? row.statusMs / 1000 : null, takenPm: r0.markPm || r0.takenPm || null,
        rune: c.rune ? { n: c.rune.name, src: c.rune.source, have: c.rune.have, price: c.rune.price, icon: c.rune.id ? icon(c.rune.id) : null } : null, ammo: r0.ammo || 0 });
    });
    S.heroes[k] = { hp: maxHp, mp: maxMana, maxHit, bar, sup, pool };
  }
}
out.mob = Object.fromEntries(['camp_boar', 'ogre_bucker', 'ogre_hurler', 'pitch_pine', 'foreman_hobb', 'gray_wolf', 'gray_whelp'].filter((m) => MONSTERS[m]).map((m) => [m, [MONSTERS[m].n || MONSTERS[m].name, MONSTERS[m].level || MONSTERS[m].lv, MONSTERS[m].hp]]));
out.cd = { offense: A.ABILITY_RULES.laneMs?.offense, all: A.ABILITY_RULES };
writeFileSync(join(here, 'bar-data.js'), '/* Written by gen-data.mjs from the game source. Do not edit by hand. */\nconst BD=' + JSON.stringify(out) + ';\n');
for (const s in out.scenes) for (const k in out.scenes[s].heroes) { const h = out.scenes[s].heroes[k]; console.log(s, k, h.hp, h.mp, h.maxHit); for (const b of h.bar) console.log('  ', b.n, b.lane, b.cd, b.mana, JSON.stringify(b.land), 'R' + b.rank, b.lock, b.when.join(' & '), JSON.stringify(b.rune)); for (const b of h.sup) console.log('   -', b.n, b.kind, b.amt, b.price, b.q, b.when.join('&')); }
console.log(JSON.stringify(out.mob), JSON.stringify(out.cd));
