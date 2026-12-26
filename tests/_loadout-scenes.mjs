// tests/_loadout-scenes.mjs — a hero with three saved loadouts, as the server sends one (tests/loadouts-iron.mjs): hr_state_of's hunt_presets and
// hunt_settings, hr_hunt_preset_read's answer for one not in use, and the presets' verbs moving them as the server would.
import { basicBar, basicStance } from '../src/shell/basic-setup.js';
import { charXpForLevel } from '../src/core/xp.js';
import { inHunt } from './_social-scenes.mjs';

const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const clone = (o) => JSON.parse(JSON.stringify(o));
const JEWELS = { cape: 'traveler_cape', necklace: 'hunter_necklace', ring1: 'copper_ring' };
const PLATE = { helmet: 'iron_helm', body: 'iron_platebody', pants: 'iron_platelegs', boots: 'iron_boots' };
export const KITS = Object.freeze({
  axes: { weapon: 'iron_hatchets', ...PLATE, ...JEWELS },
  shield: { weapon: 'iron_sword', shield: 'bronze_rimmed_shield', ...PLATE, ...JEWELS },
  staff: { weapon: 'practice_staff', body: 'cloth_robe', boots: 'leather_boots', ...JEWELS },
  bow: { weapon: 'practice_bow', ammo: 'bronze_arrows', boots: 'leather_boots', ...JEWELS },
});
const BAG = { cooked_trout: 140, goldenroot_tea: 60, bronze_arrows: 300, cooked_lobster: 24, wolf_pelt: 3 };
const LEVEL = 28, SKILL = { xp: 90000, level: 28, frac: 0 };
const skills = Object.fromEntries(['defense', 'magic', 'ranged', 'swords', 'axes', 'clubs', 'shielding', 'healing'].map((k) => [k, SKILL]));

/* what a hero does not wear is in its bag, one of each, as a hero who saved these loadouts has them */
const spare = (worn) => Object.fromEntries([...new Set(Object.values(KITS).flatMap((k) => Object.values(k)))].filter((id) => id !== 'bronze_arrows' && !Object.values(worn).includes(id)).map((id) => [id, 1]));
/** Two Rares and a cape: the boots on the hero in place 2, the ring in Storage, the cape at the Market. */
export const RARES = Object.freeze({ boots: '00000000-0000-4000-8000-0000000000b1', ring1: '00000000-0000-4000-8000-0000000000b2', cape: '00000000-0000-4000-8000-0000000000b3' });
const rare = (slot, base, o) => ({ id: RARES[slot], base, slot: slot.replace(/\d$/, ''), rarity: 'rare', traits: [], signature: null, il: 20, worn: null, escrow: null, stored: false, sell: null, ...o });

/** One loadout's bar and rules, hr_hunt_settings_view's shape. */
export function setOf(e, preset, discipline, role, o = {}) {
  const bar = (basicBar({ discipline, skills, carried: Object.entries(BAG).map(([id, qty]) => ({ id, qty })), level: LEVEL }) || []).filter((w) => !w || w.action.id !== 'harrow');   // off this hero's bar: every axe hero knows it from the Mill Cellar on (2026-12-25)
  const slots = Array.from({ length: 20 }, (_, i) => { const w = bar[i]; return w ? { action: w.action, conditions: w.conditions, join: w.join || 'and', usable: true, ...(w.action.type === 'consume' && BAG[w.action.id] ? { count: BAG[w.action.id] } : {}) } : null; });
  return Object.assign(clone(e.hunt_settings), { preset, discipline, role, stance: basicStance(discipline), target_mode: 'nearest', distance: 1, chase: true, gold_floor: 300, slots }, o);
}
const row = (preset, name, gear, discipline, wearing) => ({ preset, name, action_set: preset, gear, restock: {}, fights_as: discipline, discipline, wearing });

/** In town with Packs in use, Boss Nights and Long Shots saved beside it. */
export const kits = (o = {}) => (e) => {
  for (const k of HUNT) delete e[k];
  Object.assign(e, { gold: 90000, party_invites: [], equipment: clone(KITS.axes), inventory: { ...clone(BAG), ...spare(KITS.axes) }, skills: Object.assign({}, e.skills, skills), stamina: { ms: 14400000, at: e.now, max_ms: 36000000, hunting: false }, setup_slots: { count: 5, max: 5 } });
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(LEVEL), gold: 90000, gold_v: 9 });
  e.hunt_presets = o.none ? [] : [row(0, 'Packs', clone(KITS.axes), 'dual_axe', true), row(1, 'Boss Nights', clone(KITS.shield), 'shield', false), row(2, 'Long Shots', clone(KITS.bow), 'ranged', false)];
  if (o.twin) e.hunt_presets.push(row(3, 'Wide Swings', clone({ ...KITS.axes, boots: 'leather_boots' }), 'dual_axe', false));
  /* Boss Nights' sword is in Storage and its shield is gone; Long Shots holds the three Rares. `o.rares`: all three at hand, as this client last heard */
  if (o.away) { delete e.inventory.iron_sword; delete e.inventory.bronze_rimmed_shield; e.bank = { iron_sword: 1 }; }
  if (o.away || o.rares) {
    e.hero_slots = [0, 2];
    e.hunt_presets[2].pieces = { ...RARES };
    e.pieces = { sell_left: 5, give_left: 0, pieces: [rare('boots', 'leather_boots', { worn: o.away ? { slot: 2, equip_slot: 'boots' } : null }), rare('ring1', 'copper_ring', { stored: true }), rare('cape', 'traveler_cape', { escrow: o.away ? 'market' : null })] };
  }
  /* a Rare ring found after every loadout was saved with the plain one */
  if (o.rare) e.pieces = { sell_left: 20, give_left: 3, pieces: [{ id: 'aaaaaaaa-0000-4000-8000-0000000001c1', base: JEWELS.ring1, slot: 'ring', rarity: 'rare', traits: [{ id: 'file_breaker', rank: 1 }], il: 10, worn: { slot: 0, equip_slot: 'ring1' }, escrow: null, sell: 100 }] };
  if (o.healer) e.hunt_presets.push(row(3, 'Vespers', clone(KITS.staff), 'restoration', false));
  if (o.long) { e.name = 'Wolframbartholomewed'; if (o.long === 'bare') { e.equipment = { weapon: 'practice_bow' }; Object.assign(e.inventory, spare(e.equipment)); delete e.inventory.bronze_arrows; } }   // a name of twenty letters, and a bow with nothing to shoot
  e.hunt_settings = Object.assign(setOf(e, 0, o.long === 'bare' ? 'ranged' : 'dual_axe', o.long === 'bare' ? 'ranger' : 'melee_dps'), { presets: o.none ? [{ preset: 0, name: 'Setup 1' }] : e.hunt_presets.map((p) => ({ preset: p.preset, name: p.name })) });
};
/** The same hero out in its hunt. */
export const kitsInHunt = (o = {}) => (e) => {
  inHunt(kits(o))(e);
  e.hunt.session = { bag: [{ item: 'cooked_trout', left: 60, loaded: 80, essential: false }, { item: 'goldenroot_tea', left: 20, loaded: 30, essential: false },
    { item: 'cooked_shrimp', left: 143, loaded: 200, essential: false }] };   // none of the shrimp is left in the bag
};

/** The verbs, answered and applied to `s.env` as the server does. */
export function serve(s) {
  const ROLES = { dual_axe: 'melee_dps', shield: 'tank', ranged: 'ranger', restoration: 'healer' }, at = (n) => s.env.hunt_presets.find((p) => p.preset === n);
  const sets = {};
  const setFor = (n) => { const p = at(n); return sets[n] || (sets[n] = setOf(s.env, n, p.discipline, ROLES[p.discipline])); };
  const list = () => { s.env.hunt_settings.presets = s.env.hunt_presets.map((p) => ({ preset: p.preset, name: p.name })); return { ok: true }; };
  s.answer = Object.assign(s.answer || {}, {
    /* a save keeps the worn gear and the bar in use on that number, a new one or one written over */
    hr_hunt_preset_save: (b) => {
      const e = s.env, d = e.hunt_settings.discipline, r = row(b.p_preset, b.p_name, clone(e.equipment), d, b.p_preset === e.hunt_settings.preset), i = e.hunt_presets.findIndex((p) => p.preset === b.p_preset);
      if (i < 0) e.hunt_presets.push(r); else e.hunt_presets[i] = r;
      return list();
    },
    /* a use puts the gear on in town; in a hunt the bar alone changes */
    hr_hunt_preset_apply: (b) => {
      const e = s.env, r = at(b.p_preset), hunting = !!e.hunt, { store } = e.hunt_settings;
      if (!hunting) {
        const bag = e.inventory, was = e.equipment, one = (id, n) => { bag[id] = (bag[id] || 0) + n; if (bag[id] <= 0) delete bag[id]; };
        for (const k of new Set([...Object.keys(was), ...Object.keys(r.gear)])) if (was[k] !== r.gear[k]) { if (was[k]) one(was[k], 1); if (r.gear[k]) one(r.gear[k], -1); }
        e.equipment = clone(r.gear);
      }
      for (const p of e.hunt_presets) p.wearing = p === r && !hunting;
      e.hunt_settings = Object.assign(clone(setFor(b.p_preset)), { store });
      return list();
    },
    hr_action_set_options: (b) => {
      const e = s.env, { slots, ...rules } = b.p_opts;   // one row: the settings project it for the one in use, the read answers it for any
      for (const now of [b.p_preset === e.hunt_settings.preset ? e.hunt_settings : null, at(b.p_preset) ? setFor(b.p_preset) : null]) {
        if (now) Object.assign(now, rules, { slots: Array.from({ length: 20 }, (_, i) => (slots[i] ? { usable: true, count: BAG[slots[i].action.id], ...slots[i] } : { empty: true })) });
      }
      return { ok: true };
    },
    hr_hunt_restock: () => ({ ok: true }),
    hr_hunt_preset_read: (b) => { const r = clone(setFor(b.p_preset)); delete r.store; delete r.presets; return Object.assign({ ok: true, name: at(b.p_preset).name, in_use: false }, r); },
    hr_hunt_preset_rename: (b) => { at(b.p_preset).name = b.p_name; return list(); },
    hr_hunt_preset_delete: (b) => { s.env.hunt_presets = s.env.hunt_presets.filter((p) => p.preset !== b.p_preset); return list(); },
  });
  return s;
}
