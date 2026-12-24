#!/usr/bin/env node
// Writes boss-data.js for the Call Out and Boss Hall prototype from the game's own rules (never typed by hand).
//   node make-data.mjs [repo root]     the root whose src/ is read (default: this repo)
// A row a ground with a boss fight of its own:
//   kind call | hall, the boss (name, said mid-sentence, Level, sprite), his adds, what he does at each health line
//   call: stamina a fight, the most fights in a row, the wins needed first, drops [{ n, ic, p (chance a win), cuts, only }]
//   hall: the key, who drops it, the food its page names by Level, his prize table [{ n, ic, p (a daily roll), f (the first win's) }]
import { writeFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(process.argv[2] || join(here, '../../../..'));
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const { MONSTERS } = await imp('src/data/monsters.js'), { ITEMS } = await imp('src/data/items.js'), C = await imp('src/data/boss-calls.js'), H = await imp('src/data/boss-halls.js');
const { HUNT_GROUNDS, CALLED_GROUNDS, HALL_GROUNDS } = await imp('src/data/hunt-grounds.js'), { HUNT_INDEX } = await imp('src/data/hunts.js'), { pathFor } = await imp('src/data/item-art.js');
const { landShares } = await imp('src/data/gear-cuts.js'), { prizeSlices } = await imp('src/core/drops.js'), { RISKS, HOLDER } = await imp('src/data/danger.js');
const { statLines } = await imp('src/shell/bag-model.js'), { hallFood } = await imp('src/shell/weak-food.js'), { storeName } = await imp('src/shell/bar-draft.js'), { itemDescription } = await imp('src/data/item-descriptions.js').catch(() => ({}));
const { spellRow } = await imp('src/core/hunt/spell-rows.js').catch(() => ({})), SPELLS = await imp('src/data/monster-spells.js');
const spellName = (id) => ((spellRow && spellRow(id)) || (SPELLS.MONSTER_SPELLS || {})[id] || {}).n || id;
// a boss attack's own facts: who it hits, its element, how often it comes
const SHAPE = { cone: 'Cone in Front', group: 'Whole Party', ring: 'Around the Boss', line: 'Line in Front', ground: 'Marked Ground', target: 'One Hero' }, ELEMENT = { ember: 'Fire', poison: 'Poison' };
const attack = (id) => { const s = (spellRow && spellRow(id)) || SPELLS.MONSTER_SPELLS[id]; if (!SHAPE[s.shape]) throw new Error('no words for the shape ' + s.shape); return { n: s.n, to: SHAPE[s.shape], el: s.element ? ELEMENT[s.element] || s.element : 'Physical', cd: s.cdMs / 1000 }; };
const icon = (id) => { const px = 'assets/icons-bundle/pixel/items/' + id + '.png', p = existsSync(join(root, px)) ? px : pathFor(id); return p ? p.replace('assets/icons-bundle/', '').replace('.png', '') : ''; };
const SLOT = { weapon: 'Weapon', shield: 'Off-Hand', body: 'Body Armor', helmet: 'Helmet', pants: 'Leg Armor', boots: 'Boots' };
const about = (id) => { const it = ITEMS[id], gear = !!it.slot; return { n: it.n, ic: icon(id), rar: it.rarity || null, k: gear ? (it.offhand === 'spellbook' ? 'Spellbook' : SLOT[it.slot] || it.slot) : it.opens ? 'Key' : 'Material', lv: gear ? it.reqLv || 1 : 0,
  st: gear ? statLines(id).map((l) => [l.label, l.text]) : [], v: it.v || 0 }; };
const SPRITE = { rat_king: 'art/world/hunt/rat_king', chief_coppercap: 'art/world/warren/chief_coppercap', lord_krell: 'art/world/holdkeep/lord_krell', drain_rat: 'art/world/sewer/drain_rat', goblin_digger: 'art/world/warren/goblin_digger', hall_hask: 'art/world/muster/captain_hask', hall_grave_guard: 'art/world/holdguard/grave_guard' };
const sprite = (id) => { const p = SPRITE[id.replace(/_called$/, '')]; if (!p || !existsSync(join(root, p + '.png'))) throw new Error('no sprite for ' + id); return p; };
const fight = (ground, boss) => {
  const m = MONSTERS[boss], adds = {};
  for (const a of ground.pockets.flatMap((p) => p.adds || [])) adds[a.monster] = (adds[a.monster] || 0) + 1;
  return { name: m.name, lv: m.level, art: sprite(boss), adds: Object.entries(adds).map(([id, n]) => ({ n: MONSTERS[id].name, c: n, lv: MONSTERS[id].level, art: sprite(id) })),
    addsAt: m.phases.addsPm / 10, rageAt: m.phases.enragePm / 10, rage: Math.round(m.phases.enrageAtkPm / 10 - 100), guard: m.phases.guardPm ? Math.round(100 - m.phases.guardPm / 10) : 0,
    haste: m.phases.hasten ? { n: spellName(m.phases.hasten.spell), x: 1000 / m.phases.hasten.cdPm } : null, spells: (m.spells || []).map(attack) };
};
const out = {};
for (const c of Object.values(C.BOSS_CALLS)) {
  const g = CALLED_GROUNDS[c.hunt] || Object.values(CALLED_GROUNDS).find((x) => x.hunt === c.hunt);
  out[c.from] = { kind: 'call', said: c.boss, ...fight(g, c.monster), staminaMin: c.fight.staminaMs / 60000, limitMin: C.BOSS_CALL_RULES.limitMs / 60000, max: C.BOSS_CALL_RULES.maxFights, wins: C.BOSS_CALL_RULES.winsToCall,
    drops: MONSTERS[c.monster].drops.map((d) => ({ ...about(d.id), p: Number(d.ch.toPrecision(4)), only: d.id === c.callOnly ? 1 : 0, cuts: landShares(d.id).length > 1 ? landShares(d.id).map(([id, s]) => [ITEMS[id].n, Number((s * d.ch / 1000).toPrecision(3))]) : [] })) };
}
for (const h of Object.values(H.OPEN_BOSS_HALLS)) {
  const g = Object.values(HALL_GROUNDS).find((x) => x.hunt === h.hunt), boss = H.hallBossOf(g), rows = MONSTERS[boss].drops, every = prizeSlices(rows, false), first = prizeSlices(rows, true);
  const dropper = Object.values(MONSTERS).find((m) => (m.drops || []).some((d) => d.id === h.key));
  out[h.id] = { kind: 'hall', said: h.boss, hall: HUNT_INDEX[h.hunt].name, ...fight(g, boss), limitMin: H.BOSS_HALL_RULES.limitMs / 60000, key: { ...about(h.key), from: dropper.name }, bars: h.bars || [],
    food: Object.fromEntries([90, 100, 110].map((lv) => [lv, storeName(hallFood(h, lv))])), prizes: rows.map((d, i) => ({ ...about(d.id), p: Number(every[i].ch.toPrecision(3)), f: Number(first[i].ch.toPrecision(3)) })) };
}
out._risk = Object.fromEntries(Object.entries(RISKS).map(([k, r]) => [k, r.breakOff === false ? null : [r.fallPm / 10, Math.floor(r.fallPm * HOLDER.linePm / 10000)]]));
writeFileSync(join(here, 'boss-data.js'), '/* GENERATED by make-data.mjs from the game\'s own rules. Do not edit. */\nwindow.BOSSES=' + JSON.stringify(out) + ';\n');
console.log(Object.keys(out).join(' '));
