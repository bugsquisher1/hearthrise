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
  bow: { weapon: 'practice_bow', ammo: 'bronze_arrows', boots: 'leather_boots', ...JEWELS },
});
const BAG = { cooked_trout: 140, goldenroot_tea: 60, bronze_arrows: 300, cooked_lobster: 24, wolf_pelt: 3 };
const LEVEL = 28, SKILL = { xp: 90000, level: 28, frac: 0 };
const skills = Object.fromEntries(['defense', 'magic', 'ranged', 'swords', 'axes', 'clubs', 'shielding', 'healing'].map((k) => [k, SKILL]));

/** One loadout's bar and rules, hr_hunt_settings_view's shape. */
export function setOf(e, preset, discipline, role, o = {}) {
  const bar = basicBar({ discipline, skills, carried: Object.entries(BAG).map(([id, qty]) => ({ id, qty })), level: LEVEL }) || [];
  const slots = Array.from({ length: 20 }, (_, i) => { const w = bar[i]; return w ? { action: w.action, conditions: w.conditions, join: w.join || 'and', usable: true, ...(w.action.type === 'consume' && BAG[w.action.id] ? { count: BAG[w.action.id] } : {}) } : null; });
  return Object.assign(clone(e.hunt_settings), { preset, discipline, role, stance: basicStance(discipline), target_mode: 'nearest', distance: 1, chase: true, gold_floor: 300, slots }, o);
}
const row = (preset, name, gear, discipline, wearing) => ({ preset, name, action_set: preset, gear, restock: {}, fights_as: discipline, discipline, wearing });

/** In town with Packs in use, Boss Nights and Long Shots saved beside it. */
export const kits = (o = {}) => (e) => {
  for (const k of HUNT) delete e[k];
  Object.assign(e, { gold: 90000, party_invites: [], equipment: clone(KITS.axes), inventory: clone(BAG), skills: Object.assign({}, e.skills, skills), stamina: { ms: 14400000, at: e.now, max_ms: 36000000, hunting: false }, setup_slots: { count: 5, max: 5 } });
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(LEVEL), gold: 90000, gold_v: 9 });
  e.hunt_presets = o.none ? [] : [row(0, 'Packs', clone(KITS.axes), 'dual_axe', true), row(1, 'Boss Nights', clone(KITS.shield), 'shield', false), row(2, 'Long Shots', clone(KITS.bow), 'ranged', false)];
  if (o.twin) e.hunt_presets.push(row(3, 'Wide Swings', clone({ ...KITS.axes, boots: 'leather_boots' }), 'dual_axe', false));
  e.hunt_settings = Object.assign(setOf(e, 0, 'dual_axe', 'melee_dps'), { presets: o.none ? [{ preset: 0, name: 'Setup 1' }] : e.hunt_presets.map((p) => ({ preset: p.preset, name: p.name })) });
};
/** The same hero out in its hunt. */
export const kitsInHunt = (o = {}) => inHunt(kits(o));

/** The verbs, answered and applied to `s.env` as the server does. */
export function serve(s) {
  const ROLES = { dual_axe: 'melee_dps', shield: 'tank', ranged: 'ranger' }, at = (n) => s.env.hunt_presets.find((p) => p.preset === n);
  const sets = {};
  const setFor = (n) => { const p = at(n); return sets[n] || (sets[n] = setOf(s.env, n, p.discipline, ROLES[p.discipline])); };
  s.answer = Object.assign(s.answer || {}, {
    hr_hunt_preset_read: (b) => { const r = clone(setFor(b.p_preset)); delete r.store; delete r.presets; return Object.assign({ ok: true, name: at(b.p_preset).name, in_use: false }, r); },
    hr_hunt_preset_rename: (b) => { at(b.p_preset).name = b.p_name; return { ok: true }; },
    hr_hunt_preset_delete: (b) => { s.env.hunt_presets = s.env.hunt_presets.filter((p) => p.preset !== b.p_preset); return { ok: true }; },
  });
  return s;
}
