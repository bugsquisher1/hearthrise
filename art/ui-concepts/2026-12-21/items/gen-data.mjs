// Builds items/data.js: the example party and bag of the Item Details prototype, read from the game's own catalogues so every stat, price,
// Trait line and part is one the game really has. Run: node gen-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../../..');
const m = (p) => import(path.join(root, 'src', p));
const { ITEMS } = await m('data/items.js'), { ITEM_DESC } = await m('data/item-descriptions.js'), { TRAITS } = await m('data/traits.js');
const { SIGNATURES, SIGNATURE_DROPS } = await m('data/signatures.js'), { traitRule } = await m('render/source-names.js');
const { breakParts } = await m('core/break-down.js'), { pieceStoreBid } = await m('core/piece-value.js');
const imb = await m('core/imbue.js'), { IMBUE, IMBUE_RULES } = await m('data/imbue-rules.js'), { cacheRowsOf } = await m('core/ground-caches.js');
const { kindOf } = await m('shell/bag-model.js');

const { VITALS, ARMOUR_SLOTS, ARMOUR_WEIGHT } = await m('data/core-model.js');

const icon = (id) => {
  for (const d of ['pixel/items', 'hearthfire/armour', 'hearthfire/weapons', 'hearthfire/items', 'hearthfire/food']) if (fs.existsSync(path.join(root, 'assets/icons-bundle', d, id + '.png'))) return d + '/' + id;
  throw new Error('no picture: ' + id);
};
const FIELDS = ['defB', 'atkB', 'strB', 'rangeAtkB', 'rangeStrB', 'magicAtkB', 'magicStrB', 'critB', 'steadyPm', 'iL', 'reqLv', 'reqSkill', 'armourClass', 'weaponType', 'twoHanded', 'slot', 'heals', 'mana', 'buff', 'offhand'];
const TAB = { gear: 'gear', ammo: 'gear', food: 'food', drink: 'food', material: 'material', other: 'material', rare: 'rare' };
function it(id, o = {}) {
  const r = ITEMS[id];
  if (!r) throw new Error('not in the catalogue: ' + id);
  const out = { id, n: r.n, v: r.v, icon: icon(id), what: kindOf(id), kind: TAB[kindOf(id)] || 'material', d: ITEM_DESC[id] || '' };
  for (const f of FIELDS) if (r[f] !== undefined) out[f] = r[f];
  return Object.assign(out, o);
}
const traitId = (n) => Object.keys(TRAITS).find((k) => TRAITS[k].name === n) || (() => { throw new Error('no Trait: ' + n); })();
const RN = ['', 'I', 'II', 'III'];
const trait = (n, rank) => { const id = traitId(n); return [n + ' ' + RN[rank], traitRule(id, rank), TRAITS[id].best.seat]; };
let serial = 160;
function rare(id, names, rank, o = {}) {
  const b = it(id), ts = names.map((n) => ({ id: traitId(n), rank })), slot = b.slot, r = names.length > 1 ? 'very_rare' : 'rare';
  for (const t of ts) if (TRAITS[t.id].slot !== slot) throw new Error(TRAITS[t.id].name + ' is never on ' + slot);
  const parts = breakParts({ id: '00000000-0000-0000-0000-0000000000' + (serial++).toString(16), traits: ts }).map((x) => [x.qty, ITEMS[x.id].n, icon(x.id), ITEMS[x.id].v, x.id]);
  const others = names.length > 1 ? null : Object.values(TRAITS).filter((t) => t.slot === slot && t.name !== names[0]).slice(0, 2).map((t) => trait(t.name, rank));
  return Object.assign(b, { rarity: r, v: pieceStoreBid({ rarity: r, il: b.iL, traits: ts }), traits: names.map((n) => trait(n, rank)), parts, others }, o);
}
function signature(id) {
  const s = SIGNATURES[id], b = it(SIGNATURE_DROPS[id].base), words = s.tip;
  return Object.assign(b, { id, n: s.name, icon: icon(id), rarity: 'signature', v: pieceStoreBid({ rarity: 'signature', il: b.iL, traits: [] }), traits: [['', words, s.best.seat]], d: '' });
}
const wear = (l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, typeof v === 'string' ? it(v) : v]));
const q = (id, n, o) => it(id, Object.assign({ q: n }, o));

const imbue = (id) => { const r = IMBUE_RULES[id]; return { slot: imb.imbueSlotOf(id), pct: r.leech.pm / 10 + '%', hours: IMBUE.hours, fee: imb.applyFee(imb.imbueRecipe(id).band) }; };

const data = {
  worn: {
    aldric: wear({ helmet: 'steel_helm', body: 'mithril_platebody', belt: 'steel_belt', pants: 'mithril_platelegs', boots: 'steel_boots', gloves: 'mithril_gauntlets', necklace: 'spidersilk_choker', ring1: 'seam_jasper_band', weapon: 'mithril_sword', ammo: q('mithril_whetstone', 214) }),
    brannoc: wear({ helmet: 'mithril_helm', body: 'steel_platebody', belt: 'mithril_belt', pants: 'steel_platelegs', boots: 'steel_boots', gloves: 'mithril_gauntlets', cape: 'warband_bulwark', necklace: 'spidersilk_choker', earrings: 'spidereye_studs', ring1: 'seam_jasper_band', weapon: 'steel_sword', shield: 'coppercap_shield', ammo: q('mithril_whetstone', 180) }),
    maela: wear({ helmet: 'warlock_helmet', body: 'warlock_body', belt: 'scholar_belt', pants: 'scholar_pants', boots: 'warlock_boots', gloves: 'scholar_gloves', cape: 'warband_bulwark', necklace: 'warlords_torc', earrings: 'spidereye_studs', ring1: 'seam_jasper_band', weapon: 'maple_staff', ammo: q('carved_fire_rune', 960) }),
    tamsin: wear({ helmet: 'boarhide_helmet', body: 'snakeskin_body', belt: 'snakeskin_belt', pants: 'boarhide_pants', boots: 'snakeskin_boots', gloves: rare('snakeskin_gloves', ['Slate Hand'], 2), cape: 'warband_bulwark', necklace: 'spidersilk_choker', earrings: 'spidereye_studs', weapon: 'willow_longbow', ammo: q('mithril_arrows', 1840) }),
  },
  bag: [
    it('mithril_helm'), rare('mithril_platelegs', ['Goaded'], 2), rare('mithril_platebody', ['First Rank', 'Tarred Through'], 2), signature('cairn_belt'), rare('warlock_belt', ['Long Rite'], 2), rare('snakeskin_gloves', ['Seam Sense'], 2),
    it('mithril_boots'), it('mithril_helm_reinforced'), it('mithril_sword_true'), it('mithril_warhammer'), it('maple_bow'), it('snakeskin_helmet'), it('warlock_pants'), it('ruby_signet'), it('wraithglass_drops'), it('mithril_faced_shield'), it('steel_platebody'), it('rune_sword'),
    q('mithril_whetstone', 60), q('mithril_arrows', 1200), q('carved_fire_rune', 400),
    q('cooked_shark', 212), q('cooked_lobster', 96), q('goldenroot_tea', 64), q('shark', 18),
    q('camp_boar_tusk', 31), q('pitch_knot', 42), q('mithril_bar', 24), q('coal', 180), q('silk_thread', 15), q('big_bones', 88), q('mithril_temper_salts', 6), q('imbue_life_leech', 2, { imbue: imbue('life_leech') }), q('den_knot', 1),
    q('ruby', 4), q('cache_muster_barrows', 3, { open: cacheRowsOf('muster_barrows', (i) => (ITEMS[i] || {}).v || 0).fee }), q('sweeps_coat_bundle', 1),
  ],
  seals: [rare('mithril_boots', ['Hue and Cry'], 2), rare('mithril_faced_shield', ['Barred Door'], 2), rare('snakeskin_body', ['Covering Shot', 'Short Drop'], 2)],
  vitals: { hp: [VITALS.hpBase, VITALS.hpPerLevel, VITALS.heavyHpPermille], mana: [VITALS.manaBase, VITALS.manaPerLevel, VITALS.lightManaPermille], slots: ARMOUR_SLOTS, weight: ARMOUR_WEIGHT },
};
fs.writeFileSync(path.join(here, 'data.js'), '/* Made by gen-data.mjs from the game\u2019s own catalogues. Do not edit. */\nconst ITEM_DATA=' + JSON.stringify(data) + ';\n');
console.log(data.bag.filter((x) => x.imbue || x.open).map((x) => [x.n, x.imbue, x.open]));
for (const x of data.bag.concat(data.seals)) console.log(x.what, x.kind, x.n, x.rarity || '', x.v, (x.traits || []).map((t) => t.join(' | ')).join(' ; '), x.parts ? x.parts.map((p) => p[0] + ' ' + p[1]).join(',') : '');
