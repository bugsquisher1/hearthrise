/* The Book prototype's content, read from the game's own data (nothing typed twice). Printed as JSON for gen-book.py.
   Run through gen-book.py, not alone. Nothing here is loaded by the game. */
const R = new URL('../../../../', import.meta.url).href;
const [wm, mf, { MONSTERS }, { ITEMS }, { HUNT_INDEX }, art, { CHRONICLE }, { CHRONICLE_TEXT }, { TROPHY_STAGES, TROPHY_STAGE_NAMES }, { GLOSSARY }] = await Promise.all(
  ['src/shell/wiki-model.js', 'src/shell/monster-facts.js', 'src/data/monsters.js', 'src/data/items.js', 'src/data/hunts.js', 'src/data/monster-art.js',
    'src/data/chronicle.js', 'src/data/text/chronicle.js', 'src/data/bestiary.js', 'src/data/glossary.js'].map((p) => import(R + p)));
let desc = {};
try { const m = await import(R + 'src/data/item-descriptions.js'); desc = Object.values(m).find((v) => v && typeof v === 'object' && v.rat_tail) || {}; } catch (e) { /* no descriptions: tooltips go without */ }
/* what an item is for, in the interface voice (one label, no sentence) */
const SLOT = { helmet: 'Helmet', cape: 'Cape', body: 'Body', belt: 'Belt', pants: 'Legs', boots: 'Boots', necklace: 'Necklace', earrings: 'Earrings', gloves: 'Gloves', ring: 'Ring', ring1: 'Ring', ring2: 'Ring', ammo: 'Ammunition', weapon: 'Main Hand', offhand: 'Off Hand', shield: 'Off Hand' };
const use = (w) => { let m;
  if ((m = w.match(/^Worn in the (\w+) slot/))) return ['slot', SLOT[m[1]] || m[1]];
  if ((m = w.match(/^Used in (Runecutting|Artificing|Smithing|Woodcrafting|\w+$)/)) && m[1] !== 'the') return ['craft', m[1]];
  if (w === 'Used in the House') return ['craft', 'House Works'];
  if (w === 'Used to carry Traits over') return ['craft', 'Trait Transfer'];
  if (w === 'Great Hearth: burn for luck') return ['burn', 'Great Hearth'];
  if (w.startsWith('Great Hearth: luck burst')) return ['burn', 'Great Hearth, Luck Burst'];
  if ((m = w.match(/^Eat to heal (\d+)/))) return ['food', 'Restores ' + m[1] + ' Health'];
  if (w === 'Sell it at the shop') return ['sell', 'Shop Sale'];
  return ['other', w]; };
const ids = Object.keys(MONSTERS).filter(mf.isMet), items = {}, creatures = {};
for (const id of ids) {
  const f = mf.monsterFactsOf(id);
  for (const d of f.drops) if (!items[d.id]) { const it = ITEMS[d.id] || {}, us = d.uses.map((u) => use(u.words));
    items[d.id] = { n: d.name, r: it.rarity || null, v: it.v || 0, lv: it.reqLv || null, slot: (us.find((u) => u[0] === 'slot') || [])[1] || null, u: us.filter((u) => u[0] !== 'slot').map((u) => u[1]), d: typeof desc[d.id] === 'string' ? desc[d.id] : null }; }
  creatures[id] = { n: f.name, f: f.family, lv: f.level, b: f.boss ? 1 : 0, hp: f.hp, mh: f.maxHit, as: f.swingMs / 1000, w: f.weak && [f.weak.weapon, f.weak.damagePct, f.weak.accuracyPct],
    el: f.elements.map((e) => [e.element, e.pct]), xp: f.xp, g: f.gold, h: f.homes.map((h) => [h.hunt, h.how]), art: art.HUNT_ART_ALIAS[id] || id,
    dr: f.drops.map((d) => [d.id, d.band, +d.chance.toPrecision(3)]).sort((a, b) => b[2] - a[2]) };
}
const grounds = wm.groundPages(null).map((g) => ({ id: g.id, n: g.name, b: g.band, rg: (HUNT_INDEX[g.id] || {}).region, t: g.theme, m: ids.filter((i) => creatures[i].h[0][0] === g.id).sort((a, b) => creatures[a].lv - creatures[b].lv || creatures[a].b - creatures[b].b),
  d: g.drops.map((d) => [d.id, d.from, +d.chance.toPrecision(3)]) }));
for (const g of grounds) for (const d of g.d) if (!items[d[0]]) { const it = ITEMS[d[0]] || {}; items[d[0]] = { n: it.n || d[0], r: it.rarity || null, v: it.v || 0, lv: it.reqLv || null, slot: SLOT[it.slot] || null, u: [], d: null }; }
const chronicle = CHRONICLE.map((p) => ({ id: p.id, n: CHRONICLE_TEXT['title_' + p.id], t: CHRONICLE_TEXT['teaser_' + p.id], p: CHRONICLE_TEXT['page_' + p.id].split('\n\n'), h: p.open.hunt || null, k: p.open.kind }));
const skills = wm.skillPages().map((s) => ({ id: s.id, n: s.name, c: s.curve.map((c) => [c.level, c.xp]) }));
/* the experienced scenario's own Level row: the live page adds the hero's Level to the table */
const own = wm.levelXpRows(64).filter((r) => r.me).map((r) => [r.level, r.next, r.total]);
const formulas = wm.formulaPages(null).map((f) => ({ id: f.id, terms: f.terms, ex: f.example, rows: f.rows && f.rows.map((r) => [r.level, r.next, r.total]), cap: f.cap }));
process.stdout.write(JSON.stringify({ creatures, items, grounds, chronicle, skills, formulas, own, stages: TROPHY_STAGES.map((s) => [TROPHY_STAGE_NAMES[s.id], s.at]), words: GLOSSARY.map((r) => r.id) }));
