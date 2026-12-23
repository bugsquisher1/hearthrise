#!/usr/bin/env node
// Writes hunts-data.js for the refined Hunts prototype from the game's own rules (never typed by hand).
//   node make-data.mjs [repo root]     the root whose src/ is read (default: this repo)
// A row a hunting ground on the chart:
//   packs, size [min, max], boss, respawn   what stands on its route, and the engine's respawn on the Danger scale
//   cr     its creatures, most common first: [id, name, Level, common | uncommon | rare | boss, its sprite sheet]
//   pull   creatures in a pack by Depth, for 1 to 4 heroes
//   drop   [permille of a row's own chance at Depth 1 to 20] for 1 to 4 heroes (danger.js dangerDial dropPm), with the engine's cap
//   mat, gear   [id, name, icon, chance a kill of ANY creature here at a dial of 1, [carriers], [share of the chance a sword, a sword and shield, a healer and a bow land]]
//   named  items on a Rare or Trophy row: [id, name, icon, chance a kill of ITS creature, creature, trophy, shares]
//   seal   the ground's own Rare roll: { p: chance a kill at Depth 1 for the whole party, pm: [permille by Depth], share: {heroes: [by Depth]},
//          slots: [[Trait slot, [[Trait, rule words]]]], ranks: [[rank, opens at Depth]], hours }
//   sig    Signatures that roll here: [name, slot, icon, creature, chance a kill of it for the whole party, rule words]
import { writeFileSync, existsSync, readdirSync, statSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(process.argv[2] || join(here, '../../../..'));
const imp = (p) => import(pathToFileURL(join(root, p)).href);
const F = await imp('src/shell/hunt-ground-facts.js'), D = await imp('src/data/danger.js'), E = await imp('src/core/hunt/danger.js'), B = await imp('src/core/bands.js');
/* the language guide's sentence for each Trait, where it has one */
const WORDS = Object.fromEntries([...readFileSync(join(root, 'HEARTHRISE-LANGUAGE-GUIDE.md'), 'utf8').matchAll(/^\| ([^|]+?) \| ([^|]*\{x\}[^|]*?) \|$/gm)].map((m) => [m[1], m[2].replace(/\{x\}/g, '{pct}')]));
const R = await imp('src/core/drop-rate.js'), S = await imp('src/core/signature-roll.js'), { SIGNATURES } = await imp('src/data/signatures.js'), { TRAITS } = await imp('src/data/traits.js');
const { GEAR_STEPS } = await imp('src/data/gear-steps.js'), { DROP_HOURS, chanceOf } = await imp('src/data/drop-hours.js'), { ITEMS } = await imp('src/data/items.js'), { MONSTERS } = await imp('src/data/monsters.js');
const { HUNT_GROUNDS } = await imp('src/data/hunt-grounds.js'), { HUNT_INDEX } = await imp('src/data/hunts.js'), { HUNT_CHART } = await imp('src/data/hunt-chart.js'), { pathFor } = await imp('src/data/item-art.js');
const PCT = GEAR_STEPS.shownPct;
const { lootShareOf } = await imp('src/core/prize-fit.js');
/* the four ways to fight in the sample party: what share of a gear row's chance each one lands (its own way's whole, another weight's plain armor a quarter, else none) */
const kit = (weapon, line, shield) => lootShareOf({ weapon, helmet: line[0], body: line[1], pants: line[2], boots: line[3], ...(shield ? { shield } : {}) });
const PLATE = ['bronze_helm', 'bronze_platebody', 'bronze_platelegs', 'bronze_boots'], LEATHER = ['leather_helmet', 'leather_body', 'leather_pants', 'leather_boots'], CLOTH = ['apprentice_helmet', 'apprentice_body', 'apprentice_pants', 'apprentice_boots'];
const shieldId = Object.keys(ITEMS).find((k) => ITEMS[k].slot === 'shield' && ITEMS[k].offhand !== 'spellbook' && ITEMS[k].armourClass !== 'cloth');
const WAYS = [kit('bronze_sword', PLATE), kit('bronze_sword', PLATE, shieldId), kit('apprentice_staff', CLOTH), kit('shortbow', LEATHER)];
const ways = (id) => WAYS.map((f) => f({ id }));
/* every creature's drawn sheet (art/world), its shortest path */
const SHEET = {};
(function walk(d) { for (const f of readdirSync(join(root, d))) { const p = d + '/' + f; if (statSync(join(root, p)).isDirectory()) { if (f !== 'heroes') walk(p); } else if (f.endsWith('.json')) { const id = f.slice(0, -5), q = p.slice(0, -5);
  if (existsSync(join(root, q + '.png')) && (!SHEET[id] || q.length < SHEET[id].length) && readFileSync(join(root, p), 'utf8').includes('"anchor_px"')) SHEET[id] = q; } } })('art/world');
const sig = (x) => Number(x.toPrecision(4));
const icon = (id) => { const px = 'assets/icons-bundle/pixel/items/' + id + '.png', p = existsSync(join(root, px)) ? px : pathFor(id); return p ? p.replace('assets/icons-bundle/', '').replace('.png', '') : ''; };
const out = {};
/* the chart has no pins for the Morrow Hills yet; the map prototype places its two open grounds */
const CHART = [...HUNT_CHART, { region: 'morrow_hills', pins: [{ hunt: 'charwood' }, { hunt: 'cobalt_delvings' }] }];
for (const c of CHART) for (const pin of c.pins) {
  const id = pin.hunt, h = HUNT_INDEX[id], g = HUNT_GROUNDS[id], row = D.DANGER_GROUNDS[id];
  if (!h || h.staged === true || !row) continue;
  const open = D.openStepOf(row), steps = Array.from({ length: D.DEPTHS }, () => []);
  for (let s = open; s <= row.topStep; s++) steps[B.depthAt(id, s) - 1].push(s);
  const at = steps.map((l, i) => (i === 0 ? open : i === D.DEPTHS - 1 ? row.topStep : l[l.length >> 1]));
  const res = F.residentsOf(id), packs = g.route.map((i) => g.pockets[i].spawns), small = packs.filter((p) => !p.some((s) => (MONSTERS[s.monster] || {}).boss));
  const cells = R.rollableCells(g, GEAR_STEPS.traitSlots, TRAITS), homes = S.homesOn(id), share = {}, drop = {}, pull = {};
  for (const n of [1, 2, 3, 4]) { drop[n] = at.map((s) => Math.round(E.dangerDial(g, s, n).dropPm)); pull[n] = at.map((s) => E.dangerDial(g, s, n).pull[0]); share[n] = at.map((s) => sig(E.wholePullPay(g, s, n))); }
  const line = (x) => [x.id, x.name, icon(x.id), sig(x.chance)];
  /* the most Depths a death on Bold can cost here: danger.js CLIMB.deathSteps, never under the ground's first step */
  let fall = 0; for (let s = open; s <= row.topStep; s++) fall = Math.max(fall, B.depthAt(id, s) - B.depthAt(id, Math.max(open, s - D.CLIMB.deathSteps)));
  out[id] = {
    name: h.name, region: c.region, band: h.band, about: h.theme || '',
    fall, packs: packs.length, size: [Math.min(...small.map((p) => p.length)), Math.max(...small.map((p) => p.length))], boss: small.length < packs.length, respawn: D.DANGER.respawnMs / 1000, written: g.respawnMs / 1000,
    cr: res.map((m) => [m.id, m.name, m.level, m.boss ? 'boss' : m.band, SHEET[m.id] || '']), drop, pull,
    mat: F.materialsOf(id).map((x) => [...line(x), x.carriers]), gear: F.gearOf(id).map((x) => [...line(x), x.carriers, ways(x.id)]),
    named: F.raresOf(id).map((x) => [...line(x), x.carrier.name, x.trophy ? 1 : 0, ways(x.id)]),
    seal: { p: sig(chanceOf(DROP_HOURS.rarity.rare.everyHours, R.killsHeadHour(g))), hours: DROP_HOURS.rarity.rare.everyHours, pm: at.map((s) => Math.round(R.depthRarePm(id, s))), share,
      slots: Object.entries(cells).map(([s, ids]) => [s, ids.map((t) => [TRAITS[t].name, WORDS[TRAITS[t].name] || TRAITS[t].tip])]),
      ranks: GEAR_STEPS.rankDepths.slice(0, row.maxRank).map((d, i) => [i + 1, d]), top: DROP_HOURS.topRankPm / 10 },
    sig: Object.entries(homes).flatMap(([m, l]) => l.map((x) => [SIGNATURES[x.id].name, x.slot, icon(x.base), (MONSTERS[m] || {}).name, sig(S.killChance(g, m)), WORDS[SIGNATURES[x.id].name] || SIGNATURES[x.id].tip])),
  };
}
out._pct = PCT;
writeFileSync(join(here, 'hunts-data.js'), '/* GENERATED by make-data.mjs from the game\'s own rules. Do not edit. */\nwindow.HUNTS=' + JSON.stringify(out) + ';\n');
console.log(Object.keys(out).length - 1 + ' grounds');
