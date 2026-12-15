// pick.mjs (0 gens): the items-own picks (read at x3 on the slot colour; the server kept slot order for the first ids.length slots of
// every call), padded to 32x32 centred, alpha made binary -> picks/<id>.png, import-list.json, the sample and full old/new sheets.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { decodePNG, encodePNG } from '../plx.mjs'; import { execFileSync } from 'node:child_process';
const N = JSON.parse(readFileSync('items-own/note.json', 'utf8')).calls, OLD = '../../../assets/icons-bundle/pixel/items/';
const P = { // id: [group, cand, verdict, read]
  maple_crossbow: ['io-sample', 'c00', 'pass', 'pale maple stock with a straight shoulder stock; distinct from the oak one by wood and stock'],
  yew_crossbow: ['io-sample', 'c01', 'pass', 'dark red yew, recurved limbs, brass stirrup'],
  runewood_crossbow: ['io-sample', 'c02', 'pass', 'grey runewood stock with teal rune glow, heavy limbs'],
  duskwood_crossbow: ['io-sample', 'c03', 'pass', 'near-black duskwood with gold fittings, swept limbs'],
  apprentice_primer: ['io-sample', 'c04', 'pass', 'small dog-eared tan book with a string tie'],
  willow_spellbook: ['io-sample', 'c05', 'pass', 'green willow covers with leaf pages and leaf emblem'],
  maple_spellbook: ['io-sample', 'c06', 'pass', 'orange-brown maple covers with a big brass clasp strap'],
  yew_spellbook: ['io-sample', 'c07', 'pass', 'dark yew covers, red ribbon, silver corners'],
  runewood_codex: ['io-sample', 'c08', 'pass', 'thick grey runewood codex, iron corners, teal runes'],
  steel_arrowheads: ['io-sample', 'c09', 'pass', 'three long needle bodkins'],
  mithril_arrowheads: ['io-sample', 'c10', 'pass', 'pale blue flat broadheads'],
  rune_arrowheads: ['io-sample', 'c11', 'pass', 'teal barbed heads'],
  ember_arrowheads: ['io-sample', 'c12', 'pass', 'red-hot leaf heads with orange glow'],
  dawn_arrowheads: ['io-sample', 'c13', 'pass', 'pale gold crescent heads'],
  chalked_rupture_rune: ['io-sample', 'c14', 'pass', 'pale chalk tablet, red scratch glyph (fire rune keeps the flame glyph)'],
  graven_rupture_rune: ['io-sample', 'c15', 'pass', 'dark stone tablet, deep red split groove'],
  juniper_wand: ['io-wands', 'c00', 'pass', 'twisted green-brown wand with blue berries, fills the tile'],
  rowan_wand: ['io-wands', 'c01', 'pass', 'red rowan wand with a berry cluster'],
  yew_wand: ['io-wands', 'c02', 'pass', 'dark red yew wand'],
  duskwood_wand: ['io-wands', 'c03', 'pass', 'black duskwood with gold bands and a crown cap'],
  maple_wand: ['io-wands', 'c04', 'pass', 'pale lathe-turned maple, darker grip'],
  oak_wand: ['io-wands', 'c05', 'pass', 'brown oak wand with a brass tip'],
  runewood_wand: ['io-wands', 'c06', 'weak', 'grey-blue runewood rod; the rune lines are faint, reads a little like a stone stick'],
  willow_wand: ['io-wands', 'c07', 'pass', 'thin pale green willow switch with leaves'],
  apprentice_wand: ['io-wands', 'c08', 'pass', 'plain pale beech wand with a knob end'],
  ember_ring: ['io-gear', 'c00', 'pass', 'thick glowing red-orange ring'],
  cobalt_ring: ['io-gear', 'c01', 'pass', 'deep blue band with a pale blue stone'],
  wolfram_ring: ['io-gear', 'c02', 'pass', 'heavy flat dark grey band'],
  ember_earrings: ['io-gear', 'c03', 'pass', 'pair of flame drop earrings'],
  cobalt_earrings: ['io-gear', 'c04', 'pass', 'pair of blue hoops with drop stones'],
  cobalt_platelegs: ['io-gear', 'c05', 'pass', 'deep blue plate legs, frost highlights'],
  wolfram_platelegs: ['io-gear', 'c06', 'pass', 'dark grey riveted plate legs'],
  mithril_hatchets: ['io-gear', 'c07', 'pass', 'crossed pale mithril hatchets on oak'],
  kingstooth: ['io-gear', 'c08', 'pass', 'yellowed curved rat tooth blade in an iron hilt'],
  woolen_cloak: ['io-gear', 'c09', 'pass', 'plain grey-brown wool cloak with a toggle'],
  scored_rupture_rune: ['io-mats', 'c00', 'pass', 'grey tablet, red ragged tear'],
  etched_rupture_rune: ['io-mats', 'c01', 'pass', 'blue-grey slate, thin red split lines'],
  carved_rupture_rune: ['io-mats', 'c02', 'pass', 'dark granite, deep red jagged tear'],
  road_carnelian: ['io-mats', 'c03', 'pass', 'red carnelian in a broken gold signet'],
  seam_jasper: ['io-mats', 'c04', 'pass', 'banded red-brown jasper chunk with a copper streak'],
  ember_whetstone: ['io-mats', 'c05', 'pass', 'slate whetstone with glowing orange grit'],
  mosslight_clump: ['io-mats', 'c06', 'pass', 'glowing blue-green moss clump'],
  rat_kings_knot: ['io-mats', 'c07', 'pass', 'knotted ball of grey rat tails'],
  warlord_badge: ['io-mats', 'c08', 'pass', 'dented iron badge with a red crest and broken chain'],
  lamp_jelly: ['io-mats', 'c09', 'pass', 'translucent amber jelly blob'],
  void_chitin: ['io-mats', 'c10', 'pass', 'curved glossy black-violet shell plate'],
  pithwood: ['io-mats', 'c11', 'pass', 'pale spongy wood chunk'],
  queens_comb: ['io-mats', 'c12', 'pass', 'golden honeycomb dripping'],
  den_knot: ['io-mats', 'c13', 'pass', 'amber resin lump with needles and fur'],
  verdigris_cake: ['io-mats', 'c14', 'pass', 'flat copper-green verdigris cake'],
};
mkdirSync('items-own/picks', { recursive: true }); const rows = [], pairs = [];
for (const [id, [g, c, verdict, read]] of Object.entries(P)) { const im = decodePNG(readFileSync(`items-own/${g}/${c}.png`)), o = { width: 32, height: 32, data: new Uint8Array(32 * 32 * 4) }, ox = (32 - im.width) >> 1, oy = (32 - im.height) >> 1;
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const s = (y * im.width + x) * 4; if (im.data[s + 3] >= 128) { const d = ((y + oy) * 32 + x + ox) * 4; o.data.set(im.data.subarray(s, s + 3), d); o.data[d + 3] = 255; } }
  const f = `items-own/picks/${id}.png`; writeFileSync(f, encodePNG(o)); pairs.push(OLD + id + '.png', f);
  rows.push({ id, verdict, source: `art/world-src/gen-2026-12-14/${f}`, replaces: `assets/icons-bundle/pixel/items/${id}.png`, pixellab: { job: N[g].job, object: N[g].object, candidate: `${g}/${c}` }, read }); }
writeFileSync('items-own/import-list.json', JSON.stringify({ about: 'items-own, 12-14: own 32 px icons for items that shared another item\'s shape; palette hr-world-56-v2 forced; candidates, not wired', rows }, null, 1));
const sample = Object.keys(P).filter((id) => P[id][0] === 'io-sample'), fam = ['oak_crossbow', 'oak_spellbook', 'iron_arrowheads', 'chalked_fire_rune'].map((i) => OLD + i + '.png');
execFileSync('node', ['items-own/sheet.mjs', '../../review/gen-2026-12-14/items-own-sample-x3.png', '3', '20', ...fam, ...sample.map((i) => OLD + i + '.png'), ...Array(4).fill('-'), ...sample.map((i) => `items-own/picks/${i}.png`)]);
execFileSync('node', ['items-own/sheet.mjs', '../../review/gen-2026-12-14/items-own-x3.png', '3', '20', ...pairs]);
console.log(rows.length, 'picks');
