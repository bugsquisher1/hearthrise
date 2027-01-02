// ════════════════════════════════════════════════════════════════════════
// src/data/the-path.js — THE PATH: WHAT OPENS EVERY SYSTEM, AND WHEN THE GAME SAYS SO (GR-79; designer ruling D-1,
// docs/design/overhaul/review/05-designer-rulings.md section 1.1, built as written by FB-5, 2026-11-21).
//
// One frozen row a line. The Places menu, the coach, What next, the end card, the return card and the Book read this table
// and nothing else, so a new system costs one row. THE PATH ANNOUNCES, NEVER TAKES AWAY: a player who knows the game may open
// anything the server allows; the Path only decides when the game says it (rule 6).
//
//   id       stable, [a-z0-9_]
//   opener   { kind: 'level', from: REF }               the Level, read from the row's own system (rule 1: never typed here)
//            { kind: 'event', event, expectLevel }      a first event on the account; expectLevel is the Level by which the
//                                                       walked first hour meets it, so the guard can count it. It gates nothing
//            { kind: 'accounts', from: REF }            a count of active accounts on the server
//   opens    window ids of src/data/shell-windows.js, or a feature id (tests/the-path.mjs PATH_FEATURES names them)
//   flag     REF: the export in the row's own system that says it is live (truthy). Missing or false: the row is off. null: always on.
//            The lane that owns the system adds the export when it lands; no later lane edits this file
//   scope    'account' (its card shows once for the account), 'hero', or 'way' (read for the hero's weapon; never counts for the guard)
//   line     the words (Places menu, What next, end card, return card)
//   card     the coach card id, or null
//
// A REF names a file of src/data and an export: { file, export, id?, path? }. `id` picks a row of an array (by `id`) or a key of an
// object, `path` walks into it. A HUNTS row that is `staged` reads as missing: a staged ground is off. resolveRef (below) is the one
// reader; tests/the-path.mjs holds every row to it.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const ref = (file, exp, id, path) => Object.freeze({ file, export: exp, ...(id === undefined ? {} : { id }), ...(path ? { path: Object.freeze(path) } : {}) });
const level = (from) => Object.freeze({ kind: 'level', from });
const event = (name, expectLevel) => Object.freeze({ kind: 'event', event: name, expectLevel });
const row = (id, opener, opens, flag, scope, line, card = null) => Object.freeze({ id, opener, opens: Object.freeze(opens), flag, scope, line, card });

/* The systems later lanes of the first build own (13-build-plan.md section 2.6). Each adds its export when it lands. */
const FB6_PARTY = ref('src/data/company.js', 'COMPANY_RULES', undefined, ['live']);
const FB6_REST = ref('src/data/company.js', 'COMPANY_RULES', undefined, ['restPlan']);
const FB7_REPORT = ref('src/data/hunt-report.js', 'HUNT_REPORT', undefined, ['live']);
/* THE DANGER SCALE ON A GROUND (lane/first-hour-rewrite; 20-v030-the-roads.md 1.2: the tier path is removed, R10): a ground's row in
   DANGER_GROUNDS is its flag, so the depth and Depth Limit rows turn on when R10 puts the Cellar and the Sewer on the scale, with no edit here. */
const ON_SCALE = (id) => ref('src/data/danger.js', 'DANGER_GROUNDS', undefined, [id]);
const FB9_MARKET = ref('src/data/market-open.js', 'MARKET_OPEN', undefined, ['live']);
const FB11_TALENTS = ref('src/data/roads.js', 'ROAD_RULES', undefined, ['live']);
const FB12_SOCIAL = ref('src/data/social-open.js', 'SOCIAL_OPEN', undefined, ['live']);
const FB13_BOSS = ref('src/data/world-boss.js', 'WORLD_BOSS', undefined, ['live']);
const FB14_ON_CALL = ref('src/data/on-call.js', 'ON_CALL_RULES', undefined, ['live']);
const HUNTS = (id) => ref('src/data/hunts.js', 'HUNTS', id, ['band', 0]);

export const THE_PATH = Object.freeze([
  row('start', event('start', 1), ['hunts', 'inventory', 'character', 'wiki', 'shop', 'tally', 'chat', 'honor'], null, 'account',
    'Open Hunts and pick the Mill Cellar.'),
  row('first_kill', event('first_kill', 1), ['action_bar'], null, 'account',
    'Combat is automatic. Open an Action Bar slot to change it.'),
  /* the first hunt on the scale: the HUD's "Depth 1 of 20" (20 section 3.1), its coach card hunt-tutorial.js depth */
  row('depth', level(HUNTS('mill_cellar')), ['hunts'], ON_SCALE('mill_cellar'), 'account',
    'Depth 1 of 20. Rewards per kill increase with Depth.', 'depth'),
  /* the first Talent point (a Road Point at Level 2), its coach card hunt-tutorial.js talent_point */
  row('talents', level(ref('src/data/roads.js', 'ROAD_RULES', undefined, ['opensAt'])), ['talents'], FB11_TALENTS, 'account',
    'Level 2: first Talent point, spent in the Talents window.', 'talent_point'),
  row('first_leave', event('first_leave', 4), ['end_card', 'hunt-summary', 'blessings', 'loot_plan'], null, 'account',
    'Giant Rat task complete. Collect the gear reward from Tamsin.'),
  /* the recruit press (Tyler RD-Q6 a, 2026-11-22; src/data/recruits.js, 1053-recruits.sql): the company comes in one press before the first hunt, which ends at Level 5 */
  row('first_level_5', event('first_level_5', 5), ['characters', 'hero_strip', 'party_plan', 'storage'],
    ref('src/data/recruits.js', 'RECRUITS', undefined, ['live']), 'account',
    'The Mill Cellar is clear. The Sewer is the next hunting ground.'),
  row('sewer', level(HUNTS('millrace_sewer')), ['hunts'], null, 'hero', 'Level 5: The Sewer unlocks for parties.'),
  /* the Depth Limit, met at the first party ground on the scale (20 sections 1.2 and 3.1), its coach card hunt-tutorial.js risk_pick */
  row('risk', level(HUNTS('millrace_sewer')), ['hunts'], ON_SCALE('millrace_sewer'), 'account',
    'Level 5: check the Depth Limit for The Sewer. Heroes can die only past Depth 25.', 'risk_pick'),
  row('party_ready', event('party_ready', 5), ['hunt-party'], FB6_PARTY, 'account', 'Party ready for The Sewer.'),
  row('rest_plan', event('party_hunt_10min', 6), ['skills-trade', 'rest_plan', 'farm', 'house'], FB6_REST, 'account',
    'When Stamina runs out, heroes switch to town work.'),
  row('safe_to_close', event('party_hunt_15min', 6), ['safe_to_close'], null, 'account',
    'Offline hunting continues for about {hours}h more, followed by town work. All work ends in about {back}h.'),
  row('thicket', level(HUNTS('meadowbrook_thicket')), ['hunts'], null, 'hero', 'Level 8: Meadowbrook Thicket unlocks.'),
  row('wickstead', level(HUNTS('wickstead')), ['hunts'], null, 'hero', 'Level 12: Wickstead unlocks.'),
  /* gear drops since the bench cut (09-crafting 4.13): the Graypelt Cloak is a Gray Wolf's Rare row, the Houndskin Cloak a drop too */
  row('graypelt_cloak', level(ref('src/data/slot-ladders.js', 'SLOT_ITEMS', 'graypelt_cloak', ['reqLv'])), ['hunts'], null, 'hero',
    'Level 8: Graypelt Cloak. Dropped by gray wolves in the Thicket.'),
  row('first_stamina_end', event('first_stamina_end', 10), ['return_card', 'house', 'weighhouse', 'clan_roster', 'calendar'], null, 'account',
    'All heroes returned to town.'),
  row('tower', level(ref('src/data/tower.js', 'TOWER_RULES', undefined, ['minLevel'])), ['tower'], null, 'hero', 'Level 10: The Burning Tower unlocks.'),
  row('hearth_chest', level(ref('src/data/tower.js', 'TOWER_RULES', undefined, ['minLevel'])), ['hearth_chest'], null, 'hero', 'Level 10: The Hearth Chest unlocks.'),
  row('training_yard', level(ref('src/data/training.js', 'TRAINING_RULES', undefined, ['minLevel'])), ['training'], null, 'hero', 'Level 10: The Training Yard unlocks.'),
  row('grayjaws_ruff', level(ref('src/data/items.js', 'ITEMS', 'grayjaws_ruff', ['reqLv'])), ['hunts'], null, 'hero',
    'Level 12: Grayjaw\'s Ruff. Dropped by Old Grayjaw in the Thicket.'),
  row('world_boss', level(ref('src/data/world-boss.js', 'WORLD_BOSS', undefined, ['minLevel'])), ['world_boss'], FB13_BOSS, 'hero', 'Level 13: {Boss name} unlocks.'),
  row('iron_gear', level(ref('src/data/gear-tiers.js', 'MATERIAL_TIERS', 'iron', ['level'])), ['iron_gear'], null, 'hero', 'Level 10: iron gear unlocks.'),
  row('mosslight', level(HUNTS('mosslight_glade')), ['hunts'], null, 'hero', 'Level 16: Mosslight Glade unlocks.'),
  row('talent_points', level(ref('src/data/roads.js', 'ROAD_RULES', undefined, ['pointLevels'])), ['talent_point'], FB11_TALENTS, 'hero',
    'Level {N}: Talent point.'),
  row('houndskin_cloak', level(ref('src/data/slot-ladders.js', 'SLOT_ITEMS', 'houndskin_cloak', ['reqLv'])), ['hunts'], null, 'hero',
    'Level 22: Houndskin Cloak unlocks.'),
  row('steel_gear', level(ref('src/data/gear-tiers.js', 'MATERIAL_TIERS', 'steel', ['level'])), ['steel_gear', 'shop'], null, 'hero', 'Level 30: steel gear unlocks.'),
  row('coppercap', level(HUNTS('coppercap_warrens')), ['hunts'], null, 'hero', 'Level 32: Coppercap Warrens unlocks.'),
  row('way_moves', level(ref('src/data/abilities.js', 'ABILITIES', undefined, ['*', 'unlock'])), ['way_move'], null, 'way', 'Level {N}: {Move} unlocks.'),
  row('on_call', level(ref('src/data/on-call.js', 'ON_CALL_RULES', undefined, ['opensAt'])), ['on_call'], FB14_ON_CALL, 'account', 'On call is open.'),
  row('town_crier', Object.freeze({ kind: 'accounts', from: ref('src/data/social-open.js', 'SOCIAL_OPEN', undefined, ['crierAccounts']) }),
    ['town_crier'], FB12_SOCIAL, 'account', 'The Town Crier is open.'),
  row('weapon_tags', event('weapon_tags', null), ['weapon_tags'], null, 'account', 'Each weapon says if it\'s good alone or best in a party.'),
  row('weighhouse', event('first_stamina_end', 10), ['market'], FB9_MARKET, 'account', 'The Weighhouse is open.'),
  row('hunt_report', event('first_leave', 4), ['hunt-summary'], FB7_REPORT, 'account', 'Giant Rat task complete. Collect the gear reward from Tamsin.'),
]);

/* SHOW EVERY WINDOW (02-architecture.md 8b.2 item 2): the player's switch, kept for every hero (src/session/player-switch.js). On, the top
   bar lists every window at once and the Path hides nothing (src/session/path-sections.js). Off by default: a new hero sees what is useful. */
export const SHOW_EVERY_WINDOW = Object.freeze({
  field: 'showEveryWindow',
  defaultOn: false,
  label: 'Show every window',
});

/* SEVERAL WINDOWS (Tyler 2026-12-20: "opening windows is cluttering, allow only certain windows open at once"): the player's switch, kept for
   every hero (src/session/player-switch.js). Off by default: one window at a time, a `beside` pair at most (src/shell/window-manager.js). On, the
   dock keeps up to three side by side, as a wide screen has room for. */
export const STACK_WINDOWS = Object.freeze({
  field: 'stackWindows',
  defaultOn: false,
  label: 'Keep several windows open',
});

/**
 * The value a REF names in `mods` ({ [file]: module namespace }), or undefined when its file, export, row or field is missing.
 * '*' in a path reads every row of an object or array and answers the list of their values (a way's moves). Pure.
 */
export function resolveRef(r, mods) {
  if (!r) return undefined;
  const m = mods && mods[r.file];
  if (!m || !(r.export in m)) return undefined;
  let v = m[r.export];
  if (r.id !== undefined) {
    v = Array.isArray(v) ? v.find((x) => x && x.id === r.id) : v && typeof v === 'object' ? v[r.id] : undefined;
    if (v && v.staged) return undefined;
  }
  for (const k of r.path || []) {
    if (v === undefined || v === null) return undefined;
    if (k === '*') { v = Object.values(v); continue; }
    v = Array.isArray(v) && typeof k === 'string' ? v.map((x) => (x ? x[k] : undefined)) : v[k];
  }
  return v;
}

/** The Levels a row opens at (a list: a rule may open at many), or [] when its source is not there. Pure. */
export function levelsOf(rowOf, mods) {
  const o = rowOf.opener;
  if (o.kind === 'event') return Number.isInteger(o.expectLevel) ? [o.expectLevel] : [];
  if (o.kind !== 'level') return [];
  const v = resolveRef(o.from, mods);
  const list = Array.isArray(v) ? v : [v];
  return list.filter((x) => Number.isInteger(x) && x > 0);
}

/* THE MARKET'S DOOR (hr_market_config's default: the window says the live Level, and tests/hunt-core/sewer.mjs pins both numbers to their migrations). It opens on
   either route the server takes (hr_market_eligible, 2027-03-03-market-bench-gate.sql): the Level, or a making skill at its own. An unsent bench opens nothing. */
export const WEIGHHOUSE_LEVEL = 5;
export const WEIGHHOUSE_BENCH = 30;
export const marketOpenFor = (level, bench) => (Number.isInteger(level) && level >= WEIGHHOUSE_LEVEL) || (Number.isInteger(bench) && bench >= WEIGHHOUSE_BENCH);
