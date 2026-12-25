// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/chest-model.js — THE HEARTH CHEST AS THE NEW WINDOW READS IT: the kinds of key, the one picked, how many chests, the
// boost, what they come to and why Open is off.
//
// PURE over the character's envelope (the `tower` section's `chest`) and the tab's scratch. Every chance and Cinder sum is src/core/chest-odds.js's, from
// the server's own rows; nothing here is sent. THE BOOST SHOWN IS THE ONE THE SERVER KEEPS for that key (hr_chest_stoke_default), and Open names it, so a
// press never spends another. A BOOST THE CINDERS DO NOT COVER ON EVERY CHEST HOLDS OPEN OFF: the server of today would quietly lower it mid-press.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/catacomb.js';
import '../../../data/text/late/hearthchest.js';
import '../../../data/text/late/tower.js';
import { towerOf, familyRow } from '../../../session/tower-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { equipmentOf, nameOf } from '../../../session/item-sections.js';
import { CINDERS, HEARTH_CHEST_KEYS, TOWER_KEY_FAMILY, warmthPm } from '../../../data/chests.js';
import { ARMOUR_WEIGHT } from '../../../data/core-model.js';
import { ITEMS } from '../../../data/items.js';
import { boostRow, chancePpm, sureBoost, cindersOf, mostPaid, lowerBoost, sharesOf } from '../../../core/chest-odds.js';
import { hasText, t } from '../../../render/player-text.js';
import { dec } from '../../../data/lang.js';
import { shortTime, whole, listWords } from '../../../render/format.js';
import { itemName, itemNameFor } from '../../widgets/bits.js';
import { busyWords } from '../../training-words.js';
import { keyFamilyWord } from '../../tower-words.js';
import { useAllCount } from '../tower-chest.js';

const METALS = Object.freeze(['bronze', 'silver', 'gold', 'platinum']);
/* the weapon types as they hang on the rack: hands, then thrown, then ranged, then magic */
const TYPES = Object.freeze(['sword', 'warhammer', 'hatchets', 'scythe', 'javelin', 'bow', 'crossbow', 'wand', 'grimoire', 'staff']);
const LEANS = Object.freeze({ waterlogged: 'flooded', bone: 'bone' });
const catalogueAt = (k) => { const i = HEARTH_CHEST_KEYS.findIndex((x) => x.id === k.key); return i < 0 ? HEARTH_CHEST_KEYS.length : i; };

/** 748000 -> "74.8%": one decimal, never 100% for less than a sure thing, never 0% for a chance there is. */
export function pct(ppm) {
  if (ppm >= 1000000) return '100%';
  return ppm > 0 && ppm < 1000 ? t('hearthchest.under') : dec(Math.min(99.9, Math.round(ppm / 1000) / 10)) + '%';
}
/** A multiplier in permille: 2750 -> "2.75". */
export const mult = (pm) => dec(Math.round(pm / 10) / 100);
/** What a chest always holds as [item, count] pairs, the Cinders first (the server's rows come in no order of their own). */
export const contentsOf = (items) => Object.entries(items).sort(([a], [b]) => Number(b === CINDERS) - Number(a === CINDERS));
/** A chance's metal (its art's, its plate's word): the last word of its key's id. */
export const metalOf = (k) => METALS.find((m) => k.key.endsWith(m)) || METALS[0];
/** "3 Bronze Keys", "1 Bronze Key". */
export const keysWords = (k, n) => t('hearthchest.n_keys', { n: whole(n), keys: itemNameFor(k.item, n) });
/** A length: "3d 6h", "6h 20m". */
export function spanWords(ms) {
  const h = Math.floor(Math.max(0, ms) / 3600000);
  return h >= 24 ? t('hearthchest.days', { d: Math.floor(h / 24), h: h % 24 }) : shortTime(Math.max(60000, ms));
}

/** The kind of key a row belongs to: the Tower's, or its wing's (each wing's keys find their own armor). */
export const groupOf = (k) => (k.family === TOWER_KEY_FAMILY ? 'tower' : LEANS[k.key.slice(0, k.key.lastIndexOf('_'))] || k.family || k.key);
/** Every kind the server lists, each with its keys, in the catalogue's order: [{ id, name, keys }]. */
export function groupsOf(tw) {
  const out = new Map();
  for (const k of [...tw.chest.keys].sort((a, b) => catalogueAt(a) - catalogueAt(b))) {
    const id = groupOf(k);
    if (!out.has(id)) out.set(id, { id, name: hasText('hearthchest.keys_' + id) ? t('hearthchest.keys_' + id) : keyFamilyWord(familyRow(tw, k)), keys: [] });
    out.get(id).keys.push(k);
  }
  return [...out.values()];
}

/** Every piece a find can be, with its share of finds (0..1): [{ id, item, own, share }] of the weapon types, or of the armor's slots and weights. */
export function piecesOf(cs, tw, k) {
  if (k.gear !== 'armor') {
    const row = HEARTH_CHEST_KEYS.find((x) => x.id === k.key), has = row ? TYPES.filter((f) => Object.hasOwn(row.weapons, f)) : [];
    return sharesOf(has, tw.chest.ownFamily, tw.chest.ownPm || 0).map((s) => Object.assign(s, { item: row.weapons[s.id], family: s.id }));
  }
  const worn = equipmentOf(cs) || {}, helmets = (k.helmetPm || 0) / 1000;
  return ['helmet', 'boots'].flatMap((slot) => {
    const kinds = ['heavy', 'medium', 'light'].map((w) => k.armor.find((a) => a.slot === slot && a.weight === w)).filter(Boolean), it = ITEMS[worn[slot]];
    return sharesOf(kinds.map((a) => a.weight), (it && ARMOUR_WEIGHT[it.armourClass]) || null, tw.chest.ownPm || 0)
      .map((s, i) => ({ id: slot + ':' + s.id, item: kinds[i].item, slot, weight: s.id, own: s.own, share: s.share * (slot === 'helmet' ? helmets : 1 - helmets) }));
  });
}

/** Everything the tab shows, or null with no chest from the server. `sc.key` is the key picked, `sc.icN` how many chests; `heroes`: the account's open ones. */
export function readOf(cs, sc, heroes = []) {
  const tw = towerOf(cs);
  if (!tw || !tw.chest || !tw.chest.keys.length) return null;
  const c = tw.chest, groups = groupsOf(tw), all = groups.flatMap((g) => g.keys);
  /* a key picked stays picked when it runs out, Open off: a press never opens a key the player did not choose */
  const k = all.find((x) => x.key === sc.key) || all.find((x) => x.heldAll > 0) || all[0];
  const group = groups.find((g) => g.keys.includes(k)), fam = familyRow(tw, k);
  const dry = fam && fam.dry !== null ? fam.dry : c.dry || 0, boost = boostRow(k, k.stokesDefault || 0), armor = k.gear === 'armor';
  /* what a boost is paid from, the server's own count: the bag and Storage */
  const cinders = c.cinders ? c.cinders.bag + c.cinders.storage : 0;
  const most = useAllCount(tw, k), n = Math.max(1, Math.min(sc.icN || 1, most)), sum = cindersOf(k, boost, n);
  const m = { why: null, cs, heroes, tw, c, groups, group, k, fam, dry, boost, armor, cinders, most, n, sum, metal: metalOf(k), sure: sureBoost(k, dry), kind: armor ? 'armor' : 'weapon',
    /* the saved boost's chance is the server's own; every other is the same sum on its rows */
    ppm: k.chancePpm !== null ? k.chancePpm : chancePpm(k, dry, boost), warmPm: warmthPm(dry), stepPm: warmthPm(1) - warmthPm(0),
    left: fam ? Math.max(0, fam.maxWeek - fam.openedWeek) : null, resetsIn: c.weekEnds === null ? null : c.weekEnds - (cs.serverNow ? cs.serverNow() : Date.now()) };
  m.why = whyOff(m);
  return m;
}
const itemMany = (id) => itemNameFor(id, 2) || itemName(id);

/* Who of the account's other heroes holds the key this one lacks (town review T120: "No Bronze Keys owned" while three heroes held one each), in one line, or none */
function holders(m) {
  const names = m.heroes.filter((o) => o !== m.cs && ((towerOf(o) || {}).chest ? towerOf(o).chest.keys : []).some((x) => x.key === m.k.key && x.heldAll > 0)).map(nameOf).filter(Boolean);
  return names.length ? [t('summary.rp_held', { name: listWords(names, 4) }) + '.'] : [];
}

/** Why Open is off: { id, words, fewer, lower } (`fewer` chests the Cinders cover, 0 for none; `lower` the boost they cover for this many), or null. */
function whyOff(m) {
  const h = huntOf(m.cs), short = m.sum.upfront - m.cinders;
  if (h && !h.ended) return { id: 'out', words: busyWords(m.cs, t('hearthchest.off_hunting', { name: nameOf(m.cs) || t('away.your_hero') })) };
  if (m.k.heldAll < 1) return { id: 'none', words: [t('hearthchest.off_none', { keys: itemMany(m.k.item) }), ...holders(m)].join(' ') };
  if (!m.k.ready) return { id: 'soon', words: t(m.armor ? 'catacomb.not_ready' : 'tower.not_ready') };
  if (m.left === 0) return { id: 'week', words: m.resetsIn === null ? t('tower.off_week', { max: m.fam.maxWeek }) : t('hearthchest.off_week', { time: spanWords(m.resetsIn) }) };
  if (m.most < 1) return { id: 'wait', words: t('tower.not_ready') };
  if (short > 0) return { id: 'short', words: t('hearthchest.off_short', { n: whole(short) }), fewer: mostPaid(m.k, m.boost, m.cinders, m.n), lower: lowerBoost(m.k, m.boost, m.cinders, m.n) };
  return null;
}

