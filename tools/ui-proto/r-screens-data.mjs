// Dumps real facts for the R-work, R-market and R-bestiary prototypes (refinement pass, Dec 20).
// node tools/ui-proto/r-screens-data.mjs > /tmp/rw/facts.json
const M = await import('../../src/shell/monster-facts.js');
const { MONSTERS } = await import('../../src/data/monsters.js');
const out = { monsters: {} };
for (const id of Object.keys(MONSTERS)) {
  let f = null; try { f = M.monsterFactsOf(id, null, null); } catch (e) { f = null; }
  const row = MONSTERS[id];
  out.monsters[id] = f ? { id, name: f.name, family: f.family, level: f.level, boss: f.boss, hp: f.hp, maxHit: f.maxHit, swingMs: f.swingMs, deals: f.deals,
    weak: f.weak, elements: f.elements, xp: f.xp, gold: f.gold, drops: f.drops.map((d) => ({ id: d.id, name: d.name, band: d.band, chance: d.chance, uses: d.uses.map((u) => u.words) })),
    homes: f.homes.map((h) => ({ name: h.name, band: h.band, how: h.how })) } : { id, name: row.name, level: row.level, family: row.family, met: false };
}
console.log(JSON.stringify(out));
