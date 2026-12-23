// ════════════════════════════════════════════════════════════════════════
// tests/_chest-section.mjs — THE HEARTH CHEST'S SECTION AS THE SERVER SENDS IT (hr_chest_section, 1163-chest-signatures.sql), for the page tests of
// the new chest (tests/chest-iron.mjs): every key of every family from the game's own table, the counts, Warmth and Cinders a case asks for.
// ════════════════════════════════════════════════════════════════════════
import { HEARTH_CHEST_KEYS, CHEST_OUTFITS, keyHaul, stokePm, stokeCost, warmthPm } from '../src/data/chests.js';

const DAY = 86400000, NAME = { tower: 'Tower', catacomb: 'Catacomb' };
const SIGNATURES = { bronze: [['lamplighters_robe', 'body', 'adept_body']], gold: [['lock_keepers_chain', 'necklace', 'ember_necklace'], ['lychgate_leggings', 'pants', 'ember_platelegs']] };

/** o: held { key: n }, dry { family: n }, opened { family: n }, stokes { key: n }, cinders { bag, storage, ring }, own (the weapon type worn), now (the server's clock, ISO). */
export function chestSection(o = {}) {
  const at = (map, id, d) => (map && map[id] !== undefined ? map[id] : d), dry = (f) => at(o.dry, f, 0);
  const row = (k) => { const n = at(o.stokes, k.id, 0), pm = n ? stokePm(n) : 1000; return { key: k.id, family: k.family, item: k.item, name: k.name, from: k.from, held: { bag: at(o.held, k.id, 0), storage: 0, ring: 0 }, base_pm: k.weaponPm,
    chance_ppm: Math.min(1000000, Math.floor(k.weaponPm * warmthPm(dry(k.family)) * pm / 1000)), stokes_default: n, stokes: [1, 2, 3].map((i) => ({ n: i, pm: stokePm(i), cost: stokeCost(k, i) })), inside: Object.fromEntries(Object.entries(keyHaul(k)).sort(([a], [b]) => a.length - b.length || (a < b ? -1 : 1))), ready: true, skill_plus: k.skillPlus || null,
    outfits: CHEST_OUTFITS.filter((x) => x.pm[k.id]).map((x) => ({ outfit: x.outfit, item: x.item, pm: x.pm[k.id] })), gear: k.gear, ground: k.ground, helmet_pm: k.helmetPm,
    armor: Object.entries(k.armor || {}).map(([id, item]) => ({ slot: id.split(':')[0], weight: id.split(':')[1], item })), signatures: (SIGNATURES[k.id] || []).map(([signature, slot, base]) => ({ signature, slot, base, ppm: 259000 })) }; };
  return {
    hunt: 'the_burning_tower', rules: { room_size: 5, landing_every: 10, floor_limit_ms: 180000, landing_limit_ms: 600000, floor_top: 300 },
    pays: { xp_pm: 375, coin: false, drops: false, bestiary: false, death_loss_pm: 0, blessings: false, stamina: true },
    best_floor: 87, record: 87, checkpoints: [0, 10, 20, 30, 40, 50, 60, 70, 80], run: null, last: null, party: [],
    chest: { on: true, dry: dry('tower'), opens: 12, per_call: 20, own_pm: 500, own_family: o.own === undefined ? 'sword' : o.own, warmth_pm: warmthPm(dry('tower')),
      week_ends: new Date(Date.parse(o.now || new Date().toISOString()) + 3.27 * DAY).toISOString(), cinders: Object.assign({ bag: 0, storage: 0, ring: 0 }, o.cinders),
      families: ['tower', 'catacomb'].map((family) => ({ family, name: NAME[family], max: 6, held_max: 120, opened: at(o.opened, family, 0), held: HEARTH_CHEST_KEYS.filter((k) => k.family === family).reduce((a, k) => a + at(o.held, k.id, 0), 0), dry: dry(family), warmth_pm: warmthPm(dry(family)) })),
      keys: HEARTH_CHEST_KEYS.map(row) },
  };
}
