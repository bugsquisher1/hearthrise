// ============================================================================
// supabase/functions/hr-accrue/trial-hero.js — A HERO AS IT WALKS INTO A BOSS TRIAL (src/core/arena/trial.js fights it)
//
// From one member of a server read in hr_hunt_instance_read's shape: what the hero wears down to its Traits, Temper and imbuements, its Talents,
// skills and saved Action Bar, whole and rested. Its food, drink, runes and ammo never run out, and timed bonuses are left out, so a
// score says what the hero is, not what was in its bag or what it had just drunk. A copy: nothing here goes back to the database.
//
// PURE ESM. No `?v=`.
// ============================================================================

import { ITEMS } from '../../../src/data/items.js';
import { SUPPLIES } from '../../../src/data/supplies.js';
import { FREE_RUNGS } from '../../../src/data/supply-basics.js';
import { shootsItem, shotArmOf } from '../../../src/data/hunt-roles.js';
import { TRIAL_START_MS, TRIAL_PLENTY, TRIAL_STORE } from '../../../src/core/arena/trial.js';
import { memberInput, heroOf } from './hunt-settle.js';

const HOUR_MS = 3600000;

/* every supply the bar names or the hero has loaded, in plenty */
function plentyOf(...lists) {
  const bag = {};
  const walk = (v) => {
    if (typeof v === 'string') { if (Object.prototype.hasOwnProperty.call(SUPPLIES, v)) bag[v] = { loaded: TRIAL_PLENTY }; } else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  lists.forEach(walk);
  return bag;
}

/* a bow or crossbow with nothing it can shoot takes the free arrows or bolts, as a hunt gives them: a try is never spent on an empty quiver */
function armed(m, role) {
  const worn = (m.state && m.state.equipment) || {}, arm = shotArmOf(ITEMS[worn.weapon]);
  if (!arm || shootsItem(role, ITEMS[worn.ammo], arm)) return m;
  const free = FREE_RUNGS.find((id) => shootsItem(role, ITEMS[id], arm));
  return free ? { ...m, state: { ...m.state, equipment: { ...worn, ammo: free } } } : m;
}

/** The hero of read row `m` as trialFight's `hero()` answers it, built afresh each call (a fight moves its copy); null for a hero with no weapon type. */
export function trialHeroOf(row) {
  const bare = heroIn(row);
  return bare && heroIn(armed(row, bare.hero.role));
}

function heroIn(m) {
  const s = m.session || {}, talents = m.state && m.state.talents, options = s.options || {};
  const session = { ...s, hunt_from_ms: TRIAL_START_MS, settled_to_ms: TRIAL_START_MS, next_swing_at_ms: TRIAL_START_MS, swing_index: 0, bag: plentyOf(s.bar, m.state && m.state.equipment), carry: {}, cover: {},
    gold_floor: 0, stamina_ms: null, hours_limit: null, leave_at_ms: null, change_at_ms: null, carry_at_ms: null, enabled: true, options: { ...options, stop_rules: [], risk: null, danger: null } };
  const mi = memberInput({ ...m, session, live_xp: null, live_finds: null, round_bonus: null, unit_id: null, leads: false, leave_together: false, fall_together: false,
    state: { ...m.state, buffs: [], talents: talents && { ...talents, auto: false } },
    worn_imbues: Array.isArray(m.worn_imbues) ? m.worn_imbues.map((w) => ({ ...w, msLeft: HOUR_MS })) : null }, { id: 'trial', hunt: 'trial' }, m.perks && m.perks.ok === true ? { ...m.perks, worldBossBuff: false } : null);
  Object.assign(mi, { key: 'hero', hp: Number.MAX_SAFE_INTEGER, gold: TRIAL_PLENTY, bagCap: null });
  mi.huntSession.basics = TRIAL_STORE;
  mi.hero = heroOf(mi);
  return mi.hero ? mi : null;
}
