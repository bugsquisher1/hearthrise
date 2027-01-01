// ════════════════════════════════════════════════════════════════════════
// src/shell/prep-draft.js — ONE SETUP'S DRAFT: A COPY THE BUILDER EDITS, SAVED AS ONE INTENT.
//
// PURE. The Hunt prep builder (windows/hunt-prep/builder.js) edits a COPY of one setup: its
// twenty slots in the wire shape, its stance, target, distance and chase. The Gold Reserve is
// the account's (4032-account-gold-reserve.sql), never a setup's.
// The copy is built from the server's view of that setup (the envelope's `hunt_settings` for the
// setup in use, the on-demand read for another: src/session/preset-read.js) and never from a
// client default: an option the server did not send stays null and is not sent back. Save
// sends the whole draft as ONE hr_action_set_options(slot, preset, options) with every key the
// draft holds; the screen then changes only from the re-read. Nothing here spends or gates
// anything (CLAUDE.md §6): a draft is display scratch until Save.
//
//   draftFrom(set)          the copy of a settings-shaped view
//   draftKey(draft)         one string for "is it the same" (the base the draft was built from)
//   isDirty(draft, baseKey) has the player changed it
//   rebaseDraft(m, b, s)    the server's newer view folded into the player's draft where the player changed nothing
//   optionsOf(draft)        the ONE intent's options, every key the draft holds a value for
//   dropPlan(bar, from, to) a drag's drop: onto an empty slot it moves, onto a filled one they swap
//   clearedBar()            twenty empty slots
//   stepDistance(d, by, role) the distance one tile closer or farther, inside what the role can keep
//   goldFloorFrom(raw)      a typed reserve held inside GOLD_FLOOR, or null
// ════════════════════════════════════════════════════════════════════════
import { wireSlot } from '../session/hunt-sections.js';
import { BAR_SLOTS } from '../data/hunt-hud.js';
import { HERO_DISTANCE, HUNT_STANCES, TARGET_MODES } from '../data/rule-subjects.js';
import { heldDistance, maxDistance } from '../data/hunt-roles.js';
import { GOLD_FLOOR } from '../data/hunt-sessions.js';
import { movePlan, swapPlan } from './bar-draft.js';

export const SLOTS = BAR_SLOTS.rows * BAR_SLOTS.cols;

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const known = (v) => v !== null && v !== undefined;

/** The draft of a settings-shaped view (hunt-sections.js settingsView), or null for none. */
export function draftFrom(set) {
  if (!set || !Array.isArray(set.slots)) return null;
  return {
    slots: Array.from({ length: SLOTS }, (_, i) => wireSlot(set.slots[i])),
    stance: typeof set.stance === 'string' && own(HUNT_STANCES, set.stance) ? set.stance : null,
    targetMode: typeof set.targetMode === 'string' && own(TARGET_MODES, set.targetMode) ? set.targetMode : null,
    distance: Number.isInteger(set.distance) ? set.distance : null,
    chase: typeof set.chase === 'boolean' ? set.chase : null,
  };
}

/** One string for the whole draft: the base it was built from, and the dirty test. */
export function draftKey(d) {
  return d ? JSON.stringify(d) : '';
}

/** Has the player changed the draft since it was built from `baseKey`? */
export function isDirty(d, baseKey) {
  return !!d && draftKey(d) !== baseKey;
}

const OPTION_KEYS = Object.freeze(['stance', 'targetMode', 'distance', 'chase']);
/**
 * THE BAR CHANGED UNDER AN EDIT (the full-game audit's A26: a slot changed on the HUD bar while Hunt prep held a copy, and Hunt prep kept
 * showing the old bar). `mine` the player's draft, built from `baseKey`; `theirs` the server's newer view as a draft (draftFrom). Each slot and
 * option the server changed and the player did not comes from the server; one the player changed stays the player's. null when both changed
 * the same one differently (the builder then says so and Save waits). Pure.
 */
export function rebaseDraft(mine, baseKey, theirs) {
  let base = null;
  try { base = JSON.parse(baseKey); } catch { return null; }
  if (!mine || !base || !theirs || !Array.isArray(base.slots)) return null;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /* one place: the server's when the player left it as built, the player's when the server did (or both agree), else no answer */
  const pick = (m, b, s) => (same(m, b) ? { v: s } : same(s, b) || same(m, s) ? { v: m } : null);
  const out = { slots: [] };
  for (let i = 0; i < SLOTS; i++) {
    const r = pick(mine.slots[i], base.slots[i], theirs.slots[i]);
    if (!r) return null;
    out.slots.push(r.v);
  }
  for (const k of OPTION_KEYS) {
    const r = pick(mine[k], base[k], theirs[k]);
    if (!r) return null;
    out[k] = r.v;
  }
  return out;
}

/**
 * THE ONE INTENT'S OPTIONS: the slots always, and each option the draft holds a value for, under the server's key
 * (hr_hunt_set_options: stance, target_mode, distance, chase). An option the server never sent is not sent
 * back: a null would reset it to its default, and the builder shows no default of its own.
 */
export function optionsOf(d) {
  /** @type {{ slots: any[], stance?: any, target_mode?: any, distance?: any, chase?: any }} */
  const o = { slots: d.slots.slice() };
  if (known(d.stance)) o.stance = d.stance;
  if (known(d.targetMode)) o.target_mode = d.targetMode;
  if (known(d.distance)) o.distance = d.distance;
  if (known(d.chase)) o.chase = d.chase;
  return o;
}

/** A drop of slot `from` on slot `to`: a move onto an empty slot, a swap with a filled one; null when nothing changes. */
export function dropPlan(bar, from, to) {
  if (!bar || !bar[from] || from === to) return null;
  return bar[to] ? swapPlan(bar, from, to) : movePlan(bar, from, to);
}

/** Twenty empty slots. */
export function clearedBar() {
  return Array.from({ length: SLOTS }, () => null);
}

/** The distance one step closer (-1) or farther (+1), from the one the setup's `role` fights at and held inside what that role can keep
    (hunt-roles.js); unchanged when the draft has none, or when the role has no other. */
export function stepDistance(d, by, role) {
  if (!Number.isInteger(d.distance)) return d.distance;
  const at = heldDistance(role, d.distance), to = Math.max(HERO_DISTANCE.min, Math.min(maxDistance(role), at + by));
  return to === at ? d.distance : to;
}

/** A typed gold reserve as the server takes it: rounded and held at the most it takes (QA pass 5: 150,000 silently went back to 300, so
    the field now shows the server's cap instead), its thousands grouped or not ("9,000", "9.000", "9 000"); null for no number, a minus
    among them: "-5" saved a reserve of 0 and the hunts spent the whole purse. Pure. */
export function goldFloorFrom(raw) {
  const s = String(raw === null || raw === undefined ? '' : raw).trim(), digits = /^\d{1,3}([.,\s]\d{3})+$/.test(s) ? s.replace(/\D/g, '') : s;
  if (!/^\d+(\.\d+)?$/.test(digits)) return null;
  return Math.max(GOLD_FLOOR.min, Math.min(GOLD_FLOOR.max, Math.round(Number(digits))));
}
