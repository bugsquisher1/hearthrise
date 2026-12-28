// ════════════════════════════════════════════════════════════════════════
// src/session/hunt-sections.js — THE HUNT'S ENVELOPE SECTIONS, READ SAFELY.
//
// PURE. HUNT_SCREEN_SPEC §1.5: the server projects six hunt sections into a character's envelope (hunt, hunt_analyzer, hunt_settings, party,
// premium, stamina). Each one is REPLACED whole by every envelope (src/session/envelope.js E1/E2); this module only READS the record the
// CharacterSession holds and answers each section in the shape the panels draw, or null when the server did not send it or sent something
// malformed. Null always means "show nothing", never "show a default": a missing number is not invented.
//
// The shapes below are the SERVER's (lane S1: hr_hunt_section_view,
// hr_hunt_settings_view, hr_hunt_analyzer_view, hr_hunt_party_view,
// hr_stamina_view, hr_premium_view); tests/envelope-contract.mjs feeds the real
// projections through these readers, and tests/fixtures/hunt-envelope.json follows the same shapes.
// A field this reader does not know is ignored; a field it needs and cannot read makes that ROW null, not the whole section.
// ════════════════════════════════════════════════════════════════════════

import { roleForWeapon, shotArmOf } from '../data/hunt-roles.js';
import { ITEMS } from '../data/items.js';
import { playedSlot, treesOf } from './played-slot.js';
import { VITALS } from '../data/core-model.js';
import { HUNT_TUNING } from '../data/hunt-tuning.js';
import { HUNT_GROUNDS, groundOfHunt } from '../data/hunt-grounds.js';
import { sessionModeOf } from '../data/session-modes.js';
import { endReasonOf } from './world-boss-sections.js';
import { staminaStep } from '../core/action-rules.js';
import { RUNE_ON_EMPTY } from '../data/runes.js';
import { t } from '../data/player-text.js';
import { say } from '../data/lang.js';
import { presetName } from '../data/server-words.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const int = (v) => (Number.isSafeInteger(v) ? v : null);
const str = (v) => (typeof v === 'string' && v.length <= 200 ? v : null);
const bool = (v) => v === true;
const list = (v, fn, max = 64) => (Array.isArray(v) ? v.slice(0, max).map(fn).filter(Boolean) : []);
const counts = (v) => {
  const out = {};
  if (isObj(v)) for (const [k, n] of Object.entries(v)) if (num(n) !== null && k.length <= 64) out[k] = n;
  return out;
};

/** A pool never reads over its max (QA pass 4, 11: 604/591 after a death took a Level, the max fell before the HP was next written): the
    server's max is the cap, both numbers the server's. */
export const cappedAt = (v, max) => (max !== null && v > max ? max : v);

function section(cs, key) {
  const v = cs && typeof cs.read === 'function' ? cs.read(key) : undefined;
  return isObj(v) ? v : null;
}

/* The most units an instance's world can list: every pocket's pull at the ground's top density, standing and again as
   corpses (a cleared pull lies while its pocket respawns), plus the ground's seats. Capped at 64, a Sewer four at density
   12 (76 units) lost its newest spawns' kinds: the scene drew them nowhere ("no sprite for unit N (null)", Andy #65). */
const POSE_UNITS_MAX = Math.max(...Object.values(HUNT_GROUNDS).map((g) => 2 * g.pockets.reduce((n, p) => n + Math.max(p.spawns.length, ...g.densityMax), 0) + g.start.length));

/* The pose's units as unit id -> { kind, side, boss, name, hp, hpMax, alive }: the log's names, the scene's bars. Read once a pose, never written
   after: a frame asks for the hunt a dozen times, and an envelope REPLACES the pose, so its map is made when the next one lands. */
const poses = new WeakMap();
function unitsOf(pose) {
  if (!isObj(pose)) return new Map();
  const kept = poses.get(pose);
  if (kept) return kept;
  const out = new Map();
  poses.set(pose, out);
  for (const u of list(pose.units, (x) => x, POSE_UNITS_MAX)) {
    if (isObj(u) && int(u.u) !== null) out.set(u.u, { kind: str(u.kind), side: u.side === 'hero' ? 'hero' : 'monster', boss: bool(u.boss), name: u.side !== 'hero' && str(u.name) ? say(u.name) : str(u.name),
      hp: num(u.hp), hpMax: num(u.hp_max), alive: u.alive !== false });
  }
  return out;
}

/** The pending leave's server instant (ms) of a raw `hunt` section, or null (none asked, or the hunt is over). */
export function leaveAtOf(h) {
  if (!isObj(h) || bool(h.ended) || !isObj(h.session) || !str(h.session.leave_at)) return null;
  const ms = Date.parse(h.session.leave_at);
  return Number.isFinite(ms) ? ms : null;
}

/* A session's Call out series as the server wrote it: whole numbers, or null. */
export function callOf(c) {
  if (!isObj(c) || int(c.fights) === null || int(c.fight) === null || int(c.won) === null || c.fights < 1 || c.fight < 1 || c.won < 0) return null;
  return { fights: c.fights, fight: c.fight, won: c.won, paidGold: int(c.paid_gold), paidStaminaMs: int(c.paid_stamina_ms) };
}

/** The session mode row hunt `huntId` plays in: its ground's `mode` (hunt-grounds.js), else the default full hunt (session-modes.js).
    Display reads it to word what a hunt cost (a Tower death costs nothing, so no Blessing card speaks of it); the server freezes its own
    copy on the instance and no intent carries it. Pure. */
export function sessionModeOfHunt(huntId) {
  const g = groundOfHunt(huntId);
  return sessionModeOf(g && g.mode);
}

/** THE HEROES THE SCREEN PLAYS (the running prediction's, src/hunt-view/live-engine.js heroUnits; one out of seeds names its own still):
    [{ unit, seat, self, role }], [] with none. */
export const livesOf = (cs) => cs?.live?.heroUnits?.() ?? [];

/**
 * WHICH UNIT A MEMBER IS, BEFORE THE FIRST SAVE TOO (QA pass 11 B, 7 of 7: HP, mana, food, cooldowns and the boss bar stood full for 28 to 97 s
 * of a hunt entered from town). A new instance has no saved world until its first save, up to the flush away (hunt-settle.js HUNT_FLUSH_MS, 90 s),
 * so the sections name no unit while the prediction already plays them all on the canvas: its own seat book names them until a save does. The
 * server's unit wins the moment it names one. Which unit is whose, never a number, and nothing is spent by it.
 */
export const unitOfSeat = (cs, unit, seat) => unit ?? livesOf(cs).find((y) => y.seat === seat)?.unit ?? null;

/** `hunt`: the session (and why it ended), the viewed hero's vitals and the instance's units (who is who). */
export function huntOf(cs) {
  const h = section(cs, 'hunt');
  if (!h || !str(h.session_id)) return null;
  const hero = isObj(h.hero) ? h.hero : {};
  return {
    sessionId: h.session_id,
    huntId: str(h.hunt_id),
    ended: bool(h.ended),
    /* the server's reason, or `event_over` where the world boss's event sent it home (world-boss-sections.js) */
    endReason: isObj(h.session) ? endReasonOf(cs, h.session_id, str(h.session.end_reason)) : null,
    /* When it ended (the away line's "ended 5 h 46 min ago"), or null */
    endedAtMs: isObj(h.session) && str(h.session.ended_at) ? Date.parse(h.session.ended_at) || null : null,
    /* LEAVE TOGETHER: who sent this hero home (the member whose own end did, hr_hunt_view `end_by`), or null. */
    endBy: isObj(h.session) && str(h.session.end_by) ? h.session.end_by.trim().slice(0, 40) || null : null,
    /* What ended that member (hr_hunt_view `end_by_why`, an END_ORDER name: stamina, left ...), or null. */
    endWhy: isObj(h.session) ? str(h.session.end_by_why) : null,
    /* THE LEADER'S HERO THAT REMOVED THIS ONE (1124-removed-by.sql, the section's `removed_by`, its name now), on a hunt that ends or ended `left`; else null. */
    removedBy: str(h.removed_by) ? h.removed_by.trim().slice(0, 40) || null : null,
    /* When the hunt's engine starts (the end of the travel, hr_hunt_travel): before it the hero walks. */
    huntFromMs: isObj(h.session) && str(h.session.hunt_from) ? Date.parse(h.session.hunt_from) || null : null,
    /* The hours a training session at the yard has paid (hunt_sessions.hours_limit; training-sections.js runLeftOf), or null. */
    hoursLimit: isObj(h.session) ? int(h.session.hours_limit) : null,
    /* A CALL OUT SERIES (hr_hunt_view `call`, 2027-04-24-boss-call-series.sql): the server's own count of fights and wins and what it charged; null on every other hunt. */
    call: callOf(isObj(h.session) ? h.session.call : null),
    units: unitsOf(h.pose),
    /* the server instant the pose's units stand at (its last commit), or null */
    poseAtMs: isObj(h.pose) ? int(h.pose.at_ms) : null,
    hero: {
      unit: int(hero.unit) ?? (bool(h.ended) ? null : livesOf(cs).find((x) => x.self)?.unit ?? null), name: str(hero.name), level: int(hero.level),
      hp: num(hero.hp), hpMax: num(hero.hp_max), mana: num(hero.mana), manaMax: num(hero.mana_max),
      shield: num(hero.shield),
      xpPct: num(hero.xp_pct), regenPm: int(hero.regen_pm),
      /* PER SECOND, the rates the engine runs while the hunt fights (src/core/hunt/pull-cycle.js
         tickHeroes; src/core/hunt/abilities.js mana): HP at VITALS.inFightRegenPermillePerS of the
         server's max HP, mana the server's per-minute figure (Inner Flame's regen_pm is in both). */
      hpPerS: num(hero.hp_max) !== null && int(hero.regen_pm) !== null
        ? (hero.hp_max * VITALS.inFightRegenPermillePerS * hero.regen_pm) / 1e6 : null,
      /* the engine's rate between fights (hunt-tuning.js oocRegenPermillePerS, same tick), twenty times the in-fight one */
      hpRestPerS: num(hero.hp_max) !== null && int(hero.regen_pm) !== null
        ? (hero.hp_max * HUNT_TUNING.oocRegenPermillePerS * hero.regen_pm) / 1e6 : null,
      manaPerS: num(hero.mana_regen) !== null ? hero.mana_regen / 60 : null,
    },
  };
}

const ACTION = /^(ability|consume|attack_with_item)$/;
const JOIN = /^(and|or)$/;

function conditionOf(c) {
  if (!isObj(c) || !str(c.metric) || !str(c.op)) return null;
  const v = c.value;
  const value = typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'boolean' ? v : str(v);
  return { metric: c.metric, op: c.op, value, subject: str(c.subject) };
}

/* A slot's action in the wire shape: its type and id, the store row it names, a rune spell's ticked runes and what it does when they run out. */
function actionOf(a) {
  return Object.assign({ type: a.type, id: a.id }, str(a.store) ? { store: a.store } : {},
    Array.isArray(a.own) ? { own: a.own.filter((id) => str(id)).slice(0, 8) } : {}, RUNE_ON_EMPTY.includes(a.onEmpty) ? { onEmpty: a.onEmpty } : {});
}

/* One bar slot: the server's action + conditions (the wire shape the editor sends back,
   src/data/condition-metrics.js), plus its display fields (usable, why, mana, count, twin). */
function slotOf(s) {
  if (!isObj(s) || !isObj(s.action) || !ACTION.test(String(s.action.type)) || !str(s.action.id)) return { empty: true };
  const conditions = list(s.conditions, conditionOf, 4);
  return {
    /* `id`: the rule's STABLE id (the server's; the hunt summary names a decision by it). */
    empty: false, id: str(s.id), item: s.action.id,
    /* `store`: the store row the PLAYER chose to back this slot (Tyler 2026-10-19), when it names one. A rune spell's supply (Tyler
       2026-11-08): `own`, the carried runes it may spend, and `onEmpty`, 'store' or 'leave' (the server projects both whole). */
    action: actionOf(s.action),
    conditions, join: JOIN.test(String(s.join)) ? s.join : 'and',
    /* ON / OFF and the monsters it IGNORES (the slot format, Tyler 2026-10-19; the server's stored values):
       a slot switched Off never fires, so it shows struck. */
    enabled: s.enabled !== false, ignore: list(s.ignore, (m) => str(m), 16),
    usable: s.usable !== false && s.enabled !== false, mana: int(s.mana), count: int(s.count),
    /* a SHOP food or drink: the hero's own version of it, which the slot spends first, as the server counts it ({ id, n }; 1670); null on every other slot */
    twin: isObj(s.own) && str(s.own.item) && int(s.own.count) !== null ? { id: s.own.item, n: s.own.count } : null,
    /* WHY THE SERVER STRUCK IT (hr_hunt_settings_view): none_left (own stock gone) | store_off | rune_level (a spell's runes are all above the hero's level) | store_level (the store rune the slot names is); null when it can fire. */
    why: str(s.why),
  };
}

/** The hero's own stock a slot spends, as the server counts it: { id, n }, its one item's or a Shop food's own version (`twin`); null when it counts none. Pure. */
export const slotStock = (s) => (!s || s.empty ? null : s.twin || (Number.isInteger(s.count) ? { id: s.action.id, n: s.count } : null));

/** A slot back in the wire shape (null = empty), for an intent that restates the bar (Off and the ignored
    monsters ride along, so an edit never drops them). */
export function wireSlot(s) {
  if (!s || s.empty) return null;
  return { action: actionOf(s.action),
    conditions: s.conditions.map((c) => Object.assign({ metric: c.metric, op: c.op, value: c.value }, c.subject ? { subject: c.subject } : {})),
    join: s.join,
    ...(s.enabled === false ? { enabled: false } : {}),
    ...(Array.isArray(s.ignore) && s.ignore.length ? { ignore: s.ignore.slice() } : {}) };
}

/**
 * THE SUPPLIES AN OPEN HUNT CARRIES, [{ id, qty }] largest first: the server's hunt bag
 * (`hunt.session.bag`, each line's `left`). Enter MOVES the supplies out of the bag into it
 * (hr_hunt_enter_for), so while a hunt runs the bag no longer holds them: every count of what
 * the hero can eat or drink reads this (Brannoc 10-22: "Food ×0" with 20 Cooked Shrimp in the
 * hunt bag). Null when no hunt is open (the bag holds them then). Replaced by each envelope. Pure.
 */
export function huntBagOf(cs) {
  const h = section(cs, 'hunt');
  if (!h || !str(h.session_id) || bool(h.ended) || !isObj(h.session) || !Array.isArray(h.session.bag)) return null;
  return h.session.bag.slice(0, 64)
    .map((l) => (isObj(l) && str(l.item) && int(l.left) !== null && l.left > 0 ? { id: l.item, qty: l.left } : null))
    .filter(Boolean)
    .sort((a, b) => b.qty - a.qty || (a.id < b.id ? -1 : 1));
}

/** `hunt_settings`: the per-hero options of the active preset, and its bar. `arm`: the worn weapon's kind (hunt-roles.js shotArmOf), whose own ammo alone it fires. */
export function settingsOf(cs) {
  const v = settingsView(section(cs, 'hunt_settings'), treesOf(cs)), eq = section(cs, 'equipment');
  if (v && isObj(eq)) v.arm = shotArmOf(ITEMS[str(eq.weapon)]);
  return v;
}

/** A settings section in the panels' shape, from the raw object the server sent (the envelope's `hunt_settings` with the hero's `trees`, or one saved
    setup read on demand: src/session/preset-read.js, the same hr_hunt_settings_view shape), or null. */
export function settingsView(s, trees = null) {
  if (!isObj(s) || int(s.preset) === null) return null;
  return {
    preset: s.preset,
    /* The hunt role the worn set gives (the server's), and the ability DISCIPLINE its role key plays
       (hr_hunt_settings_view, hunt-roles.js ROLE_KEYS): the abilities the bar may hold follow the discipline,
       never the role (a sword alone and a club are both Melee, on their own lists). */
    role: str(s.role),
    discipline: str(s.discipline),
    arm: /** @type {string | null} */ (null),   // the worn weapon's, set by settingsOf: a saved setup's view names none
    presets: list(s.presets, (p) => (isObj(p) && int(p.preset) !== null && str(p.name) ? { preset: p.preset, name: presetName(p.name) } : null), 8),
    targetMode: str(s.target_mode), stance: str(s.stance), distance: int(s.distance),
    chase: typeof s.chase === 'boolean' ? s.chase : null,
    /* (the old eat-at / drink-at percentages are retired, Tyler 2026-10-23: a slot's own conditions decide) */
    supplySource: str(s.supply_source), onEmpty: str(s.on_empty),
    /* The gold the store never spends below (hunt_settings.gold_floor; null until hr_hunt_settings_view projects it). */
    goldFloor: int(s.gold_floor),
    /* The gathering share (INERT until gathering lands). How hard a hunt is, is no setting: the Risk, per hero (danger-sections.js). */
    gatherShare: int(s.gather_share), gatherInert: s.gather_inert === true,
    stopRules: list(s.stop_rules, (r) => (isObj(r) && Array.isArray(r.conditions) ? { conditions: list(r.conditions, conditionOf, 4), join: JOIN.test(String(r.join)) ? r.join : 'and', forMs: int(r.forMs) || 0 } : null), 3),
    grounds: list(s.grounds, (g) => str(g), 32),
    slots: Array.isArray(s.slots) ? s.slots.slice(0, 20).map((x) => playedSlot(slotOf(x), str(s.discipline), trees)) : [],
    /* The bar as the player SAVED it (hunt_settings.bar; empty for a new hero, whose shown bar is the start kit's). */
    storedBar: Array.isArray(s.bar) ? s.bar.slice(0, 20).filter(isObj) : [],
    /* THE STORE the slots may buy from, as the SERVER prices it (hr_hunt_basic_supplies via
       hr_hunt_settings_view): every number the Configure action picker shows comes from here. */
    store: list(s.store, storeRowOf, STORE_ROWS_MAX),
  };
}

/** The ability ids on the active preset's action bar, or null before the server has said (what a Signature's Requires row reads). */
export const barAbilities = (cs) => { const s = settingsOf(cs); return s ? s.slots.filter((x) => !x.empty && x.action.type === 'ability').map((x) => x.action.id) : null; };

/* One store row: { id, kind, partner, amount (HP or mana a use; 0 for ammo), price (gold a use) }. The cap is a bound on a bad answer, well over the catalogue's rows (49 with the rune ladder): a row cut here would lose its price. */
const STORE_ROWS_MAX = 256;
function storeRowOf(b) {
  if (!isObj(b) || !str(b.id) || !['heal', 'mana', 'ammo'].includes(b.kind) || !(int(b.price) > 0)) return null;
  return { id: b.id, kind: b.kind, partner: str(b.partner), amount: b.kind === 'heal' ? int(b.heals) || 0 : b.kind === 'mana' ? int(b.mana) || 0 : 0, price: b.price };
}

/* The outfit a member wears, as the party section names it ({ id, colors }: 2026-11-04-party-outfits.sql,
   the walker's shape in town), or null: the hunt draws it in its role's outfit then. */
const OUTFIT_ID = /^[a-z0-9_]{1,32}$/;
const outfitIdOf = (o) => (isObj(o) && typeof o.id === 'string' && OUTFIT_ID.test(o.id) ? o.id : null);

/**
 * THE HP A HUNT UNIT SHOWS NOW: the character's timeline at its display clock (timeline.js
 * hpAt, T6), the one number the hero's bar over its head reads, or null (no timeline, no
 * unit, nothing booked yet). Every HP readout of a hunting hero reads it so none lags the
 * bar: the envelope's `hp` is the last commit's, up to a commit window old (Andy 2026-10-21,
 * the Warrens: the hub and the party panel showed the HP of seconds before the death).
 * THE MAX IS THE SERVER'S (`serverMax`, the hunt or party section's `hp_max`, replaced by every envelope) whenever
 * it names one: a Level-up raises it mid-hunt, and the playback can still hold the old one (a prediction started
 * before the raise, one that never levels a party-mate, a window that began under it): the hub read 150/150 at
 * Level 4 while the server fought at 180 (local-world smoke, 11-06). The HP is the playback's, never above that max.
 */
export function liveHpOf(cs, unit, serverMax) {
  const r = cs?.now ? cs.timeline?.hpAt?.(unit, cs.now()) : null;
  if (!(Number.isFinite(r?.hp) && r.maxHp > 0)) return null;
  const maxHp = Number.isFinite(serverMax) && serverMax > 0 ? serverMax : r.maxHp;
  return { hp: Math.min(r.hp, maxHp), maxHp };
}

/** Is blow `ev` a skill (H5): a named ability, or a cast. Here, not in hunt-view/clip-hook.js, so the target frame reads it without the clips. */
export const isSkill = (ev) => !!ev && (ev.type === 'cast' || (typeof ev.ability === 'string' && ev.ability !== 'basic'));

/**
 * A HUNT UNIT'S HERO AS THE SCREEN PLAYS IT NOW: { mana, manaMax, shield, eating, drinking, aggro } at the instant shown, from the running
 * prediction's swings (src/hunt-view/hud-ledger.js), or null (no prediction, no such hero, nothing played yet). As liveHpOf above, for what the
 * timeline holds no event of: the envelope's is the last save's, up to a flush (90 s) old. Display only; no prediction and the envelope shows.
 */
export const liveHeroOf = (cs, unit) => playedSince(cs, 0)?.heroes[unit] || null;

/** What the prediction has played at the instant shown: { heroes, used, bought } (hud-ledger.js playedAt; used and bought since `savedMs`), or null. */
export function playedSince(cs, savedMs) {
  const g = cs?.live?.gainsSince?.(savedMs), tl = cs?.timeline;
  return g && tl ? g.playedAt(tl.serverNowAt(cs.now()) - tl.delayMs()) : null;
}

/* A party member. `unit` is its hero in the hunt instance, null while the party is in town (it is
   listed all the same: the Party panel shows the party wherever it is). */
function memberOf(m) {
  if (!isObj(m) || int(m.seat) === null) return null;
  return {
    unit: int(m.unit), seat: m.seat, name: str(m.name) || t('link.hero'), level: int(m.level), outfit: outfitIdOf(m.outfit),
    role: roleForWeapon(str(m.weapon), str(m.role_pick)), weapon: str(m.weapon),
    hp: cappedAt(num(m.hp), num(m.hp_max)), hpMax: num(m.hp_max), mana: num(m.mana), manaMax: num(m.mana_max), staminaMs: num(m.stamina_ms),
    dealt: num(m.dealt), healed: num(m.healed), dps: num(m.dps), hps: num(m.hps),
    eating: bool(m.eating), drinking: bool(m.drinking), aggro: bool(m.aggro),
  };
}
export const MOST_SEATS = 64;   // heroes a party's lists are read for: an arena film seats every life of a deathmatch (src/hunt-view/arena-film.js)
/** `party`: own membership plus instance-scoped peers. A solo hunt is a party of one. */
export function partyOf(cs) {
  const p = section(cs, 'party');
  if (!p) return null;
  const members = list(p.members, memberOf, MOST_SEATS);
  if (!members.length) return null;
  return { leader: int(p.leader), self: int(p.self), leaderSeat: int(p.leader_seat), selfSeat: int(p.self_seat), open: p.open !== false, members };
}

/** THIS character's own member of `party` (a partyOf read), by its SEAT, or null. Never by unit: a seat in town has no unit,
    so `self` and every town seat's `unit` are null together and a unit match is the party's first seat in town (QA9 #1: the
    hero you play drawn in another hero's outfit). */
export function selfMemberOf(party) {
  if (!party || party.selfSeat === null) return null;
  return party.members.find((m) => m.seat === party.selfSeat) || null;
}

/** `premium`: is THIS character premium right now, as the server says. Fails safe to false. */
export function isPremium(cs) {
  const p = section(cs, 'premium');
  return !!p && p.active === true;
}

/** `premium` (hr_premium_view { active, until }) as a screen says it: { active, untilMs } where untilMs is the server's end instant, or null
    when it has none (the beta switch makes every hero Premium with no end, and its `until` is the hero's own column, usually null or past).
    null with no section. Display only: every gate reads the server (CLAUDE.md section 6). */
export function premiumOf(cs) {
  const p = section(cs, 'premium');
  if (!p || typeof p !== 'object') return null;
  const at = typeof p.until === 'string' ? Date.parse(p.until) : NaN;
  const active = p.active === true;
  const now = serverNowOf(cs);
  /* active with an end already past (the beta switch over a lapsed column) has no end the player can read */
  const untilMs = !Number.isFinite(at) || (active && Number.isFinite(now) && at <= now) ? null : at;
  return { active, untilMs };
}

/**
 * `stamina` (hr_stamina_view { ms, at, max_ms, hunting }): the pool at `at` and the cap, ms. A HERO IN TOWN RESTS and one in a hunt SPENDS, on
 * screen or not (QA pass 10; review 2026-12-28: the party panel held 4h 6m for a hero the server had at 2h 24m), so `shownMs` is the same read
 * at the server's clock now, by the engine's own step (staminaStep, the rule hr_stamina_of reads by). Screens SAY shownMs; a gate, a price or
 * an intent reads msLeft, the server's own word, and each envelope replaces both (CLAUDE.md §6).
 */
export function staminaOf(cs) {
  const s = section(cs, 'stamina');
  if (!s || num(s.ms) === null) return null;
  const at = typeof s.at === 'string' ? Date.parse(s.at) : NaN;
  const now = typeof cs.serverNow === 'function' ? cs.serverNow() : NaN;
  const moves = typeof s.hunting === 'boolean' && Number.isFinite(at) && Number.isFinite(now) && now > at && num(s.max_ms) !== null;
  return { msLeft: s.ms, shownMs: moves ? staminaStep(s.ms, now - at, s.hunting, s.max_ms) : s.ms, capMs: num(s.max_ms),
    atMs: Number.isFinite(at) ? at : null, hunting: bool(s.hunting) };
}

/* A per-skill XP object summed (the analyzer's totals), or the number itself; null when neither. */
const total = (v) => {
  if (num(v) !== null) return v;
  if (!isObj(v)) return null;
  let tt = 0;
  for (const n of Object.values(v)) if (num(n) !== null) tt += n;
  return tt;
};
/* { item: count } as rows, largest first (ties by id). */
const rowsOf = (o, fn) => Object.entries(counts(o)).filter(([k]) => str(k)).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, 100).map(fn);

/* LEVEL XP AND TRAINING XP ARE NEVER ADDED TOGETHER (Tyler 2026-10-22: "divvy up level exp vs training
   exp"). The server's xp / raw_xp maps carry the Level under `level` and each combat skill under its id;
   the Level's is one figure, the skills' are the training rows (premium's Training tab). */
const levelOf = (m) => (isObj(m) ? (num(m.level) ?? 0) : null);
const trainingOf = (m) => (isObj(m) ? Object.entries(m).filter(([k]) => k !== 'level') : []);
/* A next-level eta in ms from the server's `eta_h` (hours) on a level or skill read; 0 (maxed) or absent reads null. */
const etaMs = (r) => { const h = isObj(r) ? num(r.eta_h) : null; return h !== null && h > 0 ? Math.round(h * 3600000) : null; };

/* The prices a character's envelope states: the store's a use (`hunt_settings.store`), the shop's bid (`shop.bids`). */
/** { bid(id) (the shop's, the analyzer's loot prices), store(id) (a use's), each null when not sent }: the HUD prediction
    prices store buys by them (src/shell/hud-predict.js). */
export function pricesOf(cs) {
  const shop = section(cs, 'shop');
  const bids = shop && isObj(shop.bids) ? shop.bids : {};
  const set = section(cs, 'hunt_settings');
  const store = new Map(set ? list(set.store, storeRowOf, STORE_ROWS_MAX).map((b) => [b.id, b.price]) : []);
  return { bid: (id) => int(bids[id]), store: (id) => (store.has(id) ? store.get(id) : null) };
}

/* One analyzer view (hr_hunt_analyzer: kills, xp {level|skill: n}, raw_xp {level|skill: n}, coins, loot_value,
   gold (= coins + loot_value, gold_basis 'vendor_value'), waste, balance (= gold - waste),
   per_hour { xp: Level, raw_xp: Level, training_xp: the skills, gold, waste, balance }, skills { skill: { per_hour } }
   (the hero's, premium), supplies { own: {item: n}, store: {item: n}, store_gold }, loot {item: n},
   taken / dealt { total, byMonster | byAbility, byElement }). */
function viewOf(v, price) {
  if (!isObj(v)) return null;
  const ph = isObj(v.per_hour) ? v.per_hour : {};
  const sup = isObj(v.supplies) ? v.supplies : {};
  const tk = isObj(v.taken) ? v.taken : {};
  const dl = isObj(v.dealt) ? v.dealt : {};
  const sk = isObj(v.skills) ? v.skills : {};
  const train = trainingOf(v.xp).filter(([k, n]) => str(k) && num(n) !== null && n > 0);
  return {
    /* GOLD IS COIN RECEIVED, never loot at its shop price (Brannoc 10-22: 5,386 gp shown, 2,443 gp credited). The
       server's `gold` is coins + loot value; the loot's unsold value is its own line, and balance keeps the server's
       definition (coins + loot value - store supplies), labelled so. */
    kills: num(v.kills), levelXp: levelOf(v.xp), rawLevelXp: levelOf(v.raw_xp), gold: num(v.coins), lootValue: num(v.loot_value),
    /* the Level XP a live event added: the session's (analyzerFrom sets the hero's), 0 for a view that has none */
    eventXp: 0,
    waste: num(v.waste), balance: num(v.balance),
    /* A RUNNING CLIMB'S FIRST FLOORS (2960-climb-gold-live.sql): the gold they paid and that an hour, beside `coins`, never in it. The server sends them
       only while the climb runs; the live figures add them (../shell/hud-predict.js climbed), the end report adds its own. */
    climbGold: num(v.first_gold), climbGoldH: num(v.first_gold_h),
    trainingXp: isObj(v.xp) ? total(Object.fromEntries(train)) : null,
    /* Each combat skill trained this session, most first: its XP and (the hero's, rated) its XP an hour and the
       time to its next level (the server's eta_h, hours; 0 = maxed and absent = unrated or the party's: null). */
    training: train.sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, 16)
      .map(([skill, n]) => ({ skill, xp: n, perHour: isObj(sk[skill]) ? num(sk[skill].per_hour) : null, nextMs: etaMs(sk[skill]) })),
    /* `rated`: the server sent rates. It sends none (per_hour null) until the session has
       ANALYZER_RATE_AFTER_MS of wall time (2026-11-06-hunt-analyzer-min-window.sql). */
    rated: isObj(v.per_hour),
    perHour: { levelXp: num(ph.xp), rawLevelXp: num(ph.raw_xp), trainingXp: num(ph.training_xp), goldAndLoot: num(ph.gold), waste: num(ph.waste), balance: num(ph.balance) },
    /* A loot line's gold: its count at the shop's bid, the price the total is made of. No price sent (the shop bids only on what the bag
       holds): null, the row's dash. */
    ...suppliesOf(sup, price),
    loot: rowsOf(v.loot, ([item, n]) => ({ item, count: n, value: price.bid(item) === null ? null : price.bid(item) * n })),
    takenByMonster: counts(tk.byMonster), takenByElement: counts(tk.byElement),
    dealtByAbility: counts(dl.byAbility), dealtByElement: counts(dl.byElement),
  };
}

/* SUPPLIES USED, IN WHAT WAS PAID (QA pass 10 F10: 1,544 gp on the lines beside a Supplies cost of 1,270; a store price rises with the hero, and the
   lines were the counts at today's). The server counts each item and the gold of them all (`store_gold`): a line says its gold when the counts at
   the store's prices come to exactly what was paid, or when it is the only line; else the lines say none and `storePaid` is the whole, one row. */
function suppliesOf(sup, price) {
  const paid = num(sup.store_gold);
  const bought = rowsOf(sup.store, ([item, n]) => ({ item, count: n, at: price.store(item) === null ? null : price.store(item) * n }));
  const exact = paid !== null && bought.every((b) => b.at !== null) && bought.reduce((s, b) => s + b.at, 0) === paid;
  return {
    supplies: rowsOf(sup.own, ([item, n]) => ({ item, source: 'own', count: n, gold: 0 }))
      .concat(bought.map((b) => ({ item: b.item, source: 'store', count: b.count, gold: exact ? b.at : bought.length === 1 ? paid : null }))),
    storePaid: !exact && bought.length > 1 ? paid : null,
  };
}

/* One mode's personal best ({ xp_h, balance_h }, whole numbers an hour; `supply_h`, its supplies an hour; `deep`, the deepest Danger step: 1643), or null. */
const bestOf = (b) => (isObj(b) && int(b.xp_h) !== null && int(b.balance_h) !== null ? { xpH: b.xp_h, balanceH: b.balance_h, supplyH: int(b.supply_h), deep: int(b.deep) } : null);

/**
 * `hunt_bests` (hr_hunt_bests_view): THIS hero's best XP per hour and best balance per hour on each
 * ground, solo and party apart, from its finished hunts of at least `min_ms` (each figure its own best).
 * `latest`: the newest ended hunt, while it is the one that beat an older best (1532): { session, hunt, xpH, prev }, else null.
 * { minMs, grounds: { [hunt]: { solo: {xpH, balanceH}|null, party: ...|null } }, latest }, or null (nothing sent).
 */
export function huntBestsOf(cs) {
  const b = section(cs, 'hunt_bests');
  if (!b || int(b.min_ms) === null || b.min_ms <= 0) return null;
  const grounds = {};
  if (isObj(b.grounds)) {
    for (const [hunt, m] of Object.entries(b.grounds).slice(0, 256)) {
      if (str(hunt) && isObj(m)) grounds[hunt] = { solo: bestOf(m.solo), party: bestOf(m.party) };
    }
  }
  const l = b.latest;
  return { minMs: b.min_ms, grounds,
    latest: isObj(l) && str(l.session) && str(l.hunt) && int(l.xp_h) !== null && int(l.prev) !== null ? { session: l.session, hunt: l.hunt, xpH: l.xp_h, prev: l.prev } : null };
}

/**
 * WHERE THE SERVER HAS SEEN THIS HERO HUNT (#58): every ground it holds a personal best on (`hunt_bests`), and its latest session's,
 * ended too (the `hunt` section keeps it until the next hunt). Never "where it is now" alone. A Set of hunt ids, empty when the
 * server said nothing. The tutorial's `visited` and the Chronicle's pages read this one answer.
 */
export function groundsSeenOf(cs) {
  const seen = new Set(Object.keys((huntBestsOf(cs) || {}).grounds || {}));
  const h = huntOf(cs);
  if (h && h.huntId) seen.add(h.huntId);
  return seen;
}

/**
 * `hunt_target_kind` (hr_hunt_target_kind_view, 2027-04-22-target-kind.sql): THIS hero's First target on each ground, the
 * monster kind it takes before the Target order (remembered per ground, read afresh by every settle). { picks: { [hunt]:
 * monster id } }, no key = none; null = the server sent no section, and the bar shows no choice.
 */
export function huntTargetKindOf(cs) {
  const s = section(cs, 'hunt_target_kind');
  if (!isObj(s) || !isObj(s.picks)) return null;
  const picks = {};
  for (const [hunt, kind] of Object.entries(s.picks).slice(0, 256)) if (str(hunt) && str(kind)) picks[hunt] = kind;
  return { picks };
}

/* THE PARTY'S VIEW. The server's figure sums its members' sessions, and every hero present is credited every kill
   (hunt-rewards.js payKill), so its `kills` counts each monster once per hero (blind playtest 2026-10-31: 1,710 for 855
   kills; the sum is right for XP and gold, which each hero really earns). A monster dies once: the server's `room_kills`, the most any one hero counted. `ms`: the party's own time. */
function partyViewOf(v, hero, price) {
  const party = viewOf(v, price);
  return party ? Object.assign(party, { kills: num(v.room_kills) ?? hero.kills, ms: num(v.hunt_ms) }) : null;
}

/** `hunt_analyzer`: the server's session stats, hero and party. Null for a free character or no hunt. */
/** The gold this hero keeps, the server's floor (hunt_settings.gold_floor, hr_hunt_settings_view: the floor it keeps, hr_hunt_limits
    gold_floor_default when unset, 2027-01-25-town-defaults.sql): a store use never takes the purse below it, and a hunt that cannot
    pay past it ends `gold_out`. Null when the server has not said. The bar's field and the end cards read it here. */
export function goldFloorOf(cs) {
  const raw = section(cs, 'hunt_settings');
  if (!raw) return null;
  const v = raw.gold_floor;
  return Number.isSafeInteger(v) && v >= 0 ? v : null;
}

export function analyzerOf(cs) {
  const a = section(cs, 'hunt_analyzer');
  return analyzerFrom(cs, a);
}
/** What the party's kills dropped this hunt, every hero's share, as the server counts it ({ item: n }, one record until the next save), or null. */
export const lootCountsOf = (cs) => (partyFind(cs) || {}).loot || null;
/** ...and the gold those kills paid, or null. */
export const coinsCountOf = (cs) => num((partyFind(cs) || {}).coins);
const partyFind = (cs) => { const a = section(cs, 'hunt_analyzer'); return (a && [a.party, a.hero].find((v) => isObj(v) && isObj(v.loot))) || null; };

/** The same reading of one analyzer answer `a` (the section's shape: hr_hunt_analyzer_of), here an earlier session's that the server
    sent on request (src/session/past-hunt.js, the hunt a yard took over). Null when it is not one. */
export function analyzerFrom(cs, a) {
  if (!isObj(a)) return null;
  const price = pricesOf(cs);
  const hero = viewOf(a.hero, price);
  if (!hero) return null;
  /* The next Level (Level is not a skill): the server's `hero.level.eta_h` (hours). Never a skill's eta, which the server
     floors at 0 once the skill is maxed; a 0 or absent eta is unknown and reads null (the widget shows the dash). */
  const next = etaMs(a.hero.level);
  const sess = isObj(a.session) ? a.session : {};
  const settled = str(sess.settled_to) ? Date.parse(sess.settled_to) : NaN;
  /* THE LEVEL XP A LIVE EVENT ADDED (hr_hunt_view's tally `xp_event`, 2027-03-22-live-events.sql): this hero's own, already inside its
     Level XP; the server sends it only when it is more than 0. The party's view has none (each account's dial is its own). */
  const party = partyViewOf(a.party, hero, price);
  hero.eventXp = isObj(sess.tally) ? (int(sess.tally.xp_event) ?? 0) : 0;
  return { sessionMs: num(a.hunt_ms), settledMs: Number.isFinite(settled) ? settled : null, nextLevelMs: next,
    ended: typeof sess.ended_at === 'string', hero, party, session: sessionFacts(sess) };
}

/* WHICH SESSION AN ANALYZER IS OF, as the server's `session` block says it (the basic block: id, hunt, entered_at, ended_at, end_reason; the
   premium one is the whole hr_hunt_view, so its preset, hours limit and tier too): what an earlier hunt's card is built from (summary-
   recorder.js recordPast, post-140 audit C4). Each field the server's or null. */
const WORD = /^[a-z0-9_]{1,64}$/;
const word = (v) => (typeof v === 'string' && WORD.test(v) ? v : null);
const when = (v) => { const at = str(v) ? Date.parse(v) : NaN; return Number.isFinite(at) ? at : null; };
function sessionFacts(s) {
  return { id: str(s.id), hunt: word(s.hunt) || word(s.hunt_id), enteredMs: when(s.entered_at), endedMs: when(s.ended_at), reason: word(s.end_reason),
    preset: int(s.preset), hoursLimit: int(s.hours_limit), tier: word(s.tier),
    /* the Risk and Danger step it stood at as it ended (1057-danger-falls.sql, the basic block's session), null off the scale */
    riskEnd: word(s.risk_end), dangerEnd: int(s.danger_end),
    /* the session's hunt report (1053-hunt-report.sql): the basic block's `report`, the premium one's whole view's tally; raw, typed by
       report-sections.js reportFrom */
    report: isObj(s.report) ? s.report : isObj(s.tally) && isObj(s.tally.report) ? s.tally.report : null };
}

/** A character's server clock now (ms), or null before it has one or for a reader without one. */
export const serverNowOf = (cs) => (cs && typeof cs.serverNow === 'function' ? cs.serverNow() : null);

/** The server clock by its latest answer, unsmoothed (timeline.js T3b), else serverNowOf: the away stamp's time, so a stamp's time and its
    numbers are one answer's even after a clock jump (play gate 0e9ad42 F5: "Away 23 h 38 min" over 11 kills, the eased offset a day behind). */
export const serverClockOf = (cs) => (cs && typeof cs.serverClock === 'function' ? cs.serverClock() : serverNowOf(cs));

/**
 * THE SERVER'S WATCHED MARK (the `watched` section, 1060-watched-stamp.sql): the numbers the server marked at the last viewed ask
 * before this return, in the shape of the page's own last-seen stamp (src/shell/away-recap.js awayStampOf): { s, at, xp, lv?, h?,
 * gold?, sp?, kills?, k?, sx?, sl? }, every one the server's. Null when the hero is being watched or never was, or the section is
 * malformed. Display only: the away card's baseline, never spent.
 */
export function watchedOf(cs) {
  const w = section(cs, 'watched');
  if (!w || !str(w.s) || int(w.at) === null || int(w.xp) === null || w.xp < 0) return null;
  /** @type {{s: string, at: number, xp: number, lv?: number, h?: string, k?: string, sx?: number, sl?: number} & Record<string, number|string>} */
  const out = { s: w.s, at: w.at, xp: w.xp };
  if (int(w.lv) !== null && w.lv >= 1) out.lv = w.lv;
  if (word(w.h)) out.h = w.h;
  for (const k of ['gold', 'sp', 'kills']) if (int(w[k]) !== null && w[k] >= 0) out[k] = w[k];
  if (word(w.k) && int(w.sx) !== null && int(w.sl) !== null) Object.assign(out, { k: w.k, sx: w.sx, sl: w.sl });
  return out;
}

export { sessionClockMs } from './hunt-clock.js';
/** Is `cs` hunting the Mill Cellar, the first ground? The screen keeps to the fight and the action bar there (src/shell/shell.js). Display only. */
export const inCellar = (cs) => { const h = cs ? huntOf(cs) : null; return !!h && !h.ended && h.huntId === 'mill_cellar'; };
