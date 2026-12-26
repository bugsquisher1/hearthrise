// ════════════════════════════════════════════════════════════════════════
// tools/balance-program/lever-scan.mjs — EVERY LEVER THE DATA CARRIES, READ FROM src/data (balance guard line G14, lane L14).
//
// 30-plan section E, G14: "The lever list is closed: every XP, damage, drop, gold and time lever in the data is in model.mjs with a
// class". Two readers, so a lever cannot hide in a shape nobody listed:
//
//   CARRIERS  the known homes of a lever (a food's buff, a room rung, a jewel perk, a tier row, a session mode, a charm rank ...). Each
//             answers [key, row] pairs: the key is what model.mjs LEVER_KEYS classes, the row is the data row that carries it. A key with
//             no LEVER_KEYS entry and no NOT_LEVERS reason is a STRANGER.
//   SWEEP     every field in every src/data/*.js export whose NAME reads like a lever (xp, drop, gold, coin, luck, damage ... ending
//             Pm, Pct, Mult, Bonus, Boost, Permille, Rate, Factor, Scale, Fit), at its path with row tables collapsed to `*`. A path no
//             carrier claims and no SWEEP_NOT_LEVERS entry explains is a STRANGER too: the lever that arrived in a new file or field.
//
// `cut` and `dark` levers (model.mjs LEVER_CLASSES) are counted by row: the guard pins each count in tests/balance-guard.baseline.json
// and a count over its pin is red (a new XP food row), so a lever on its way out cannot grow on the way.
//
// PURE but for the module loads. `scanLevers(load)` takes the loader so --selftest can plant a row in a module's copy.
// ════════════════════════════════════════════════════════════════════════
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LEVERS, LEVER_CLASSES, LEVER_KEYS } from './model.mjs';

const rowsOf = (t) => Object.entries(t || {}).filter(([, r]) => r && typeof r === 'object');
/* A sweep path pattern: dots are literal, `*` is one segment (a key, or a row table's collapsed `*`), a (a|b) group is kept. */
const pat = (s) => new RegExp('^' + s.replace(/\./g, '\\.').replace(/\*/g, '[\\w*]+') + '$');

/* THE CARRIERS. file: the src/data module; read(m): [[key, row id]]; claims: the SWEEP paths (regex on "<export>.<path>") this carrier
   accounts for, so its lever-named fields are not strangers. */
export const LEVER_CARRIERS = Object.freeze([
  { file: 'items.js', what: 'a meal\'s buff (ITEMS.*.buff.type)', claims: [],
    read: (m) => rowsOf(m.ITEMS).filter(([, r]) => r.buff && r.buff.type).map(([id, r]) => ['buff:' + r.buff.type, id]) },
  { file: 'perks.js', what: 'a room rung\'s perk (ROOM_PERK_KEYS)', claims: [],
    read: (m) => m.ROOM_PERK_KEYS.map((k) => ['room-perk:' + k, k]) },
  { file: 'jewelry.js', what: 'a jewel perk (JEWEL_PERKS)', claims: [],
    read: (m) => Object.keys(m.JEWEL_PERKS).map((k) => ['jewel-perk:' + k, k]) },
  { file: 'bestiary-charms.js', what: 'a charm rank\'s drop or damage multiplier (CHARM_RANKS)', claims: [],
    read: (m) => m.CHARM_RANKS.flatMap((r) => [...(r.drop > 1 ? [['charm:drop', r.id]] : []), ...(r.dmg > 1 ? [['charm:damage', r.id]] : [])]) },
  { file: 'bestiary.js', what: 'a trophy\'s or the memory\'s multiplier (MAX_TROPHY_*, MAX_MEMORY_DROP_MULT)', claims: [],
    read: (m) => [...(m.MAX_TROPHY_DROP_MULT > 1 ? [['trophy:drop', 'MAX_TROPHY_DROP_MULT']] : []), ...(m.MAX_TROPHY_DAMAGE_MULT > 1 ? [['trophy:damage', 'MAX_TROPHY_DAMAGE_MULT']] : []),
      ...(m.MAX_MEMORY_DROP_MULT > 1 ? [['memory:drop', 'MAX_MEMORY_DROP_MULT']] : [])] },
  { file: 'loot-bands.js', what: 'a band\'s studied boost (BAND_TARGETS.*.boostMax)', claims: [pat('BAND_TARGETS.*.boostMax')],
    read: (m) => rowsOf(m.BAND_TARGETS).filter(([, r]) => r.boostMax > 1).map(([b]) => ['band-boost:' + b, b]) },
  { file: 'monsters.js', what: 'a monster row\'s drop bonus (MONSTERS.*.dropBonus)', claims: [pat('MONSTERS.*.dropBonus')],
    read: (m) => rowsOf(m.MONSTERS).filter(([, r]) => Number(r.dropBonus) > 0 && Number(r.dropBonus) !== 1).map(([id]) => ['monster:dropBonus', id]) },
  { file: 'companions.js', what: 'a companion\'s bonus or proc (COMPANIONS.*.bonus, .proc)', claims: [],
    read: (m) => rowsOf(m.COMPANIONS).flatMap(([id, r]) => [...Object.keys(r.bonus || {}).map((k) => ['companion:bonus', id + '.' + k]), ...(r.proc ? [['companion:proc', id + '.' + r.proc.effect]] : [])]) },
  { file: 'session-modes.js', what: 'a session mode\'s Level XP share (SESSION_MODES.*.xpPm)', claims: [pat('SESSION_MODES.*.xpPm')],
    read: (m) => rowsOf(m.SESSION_MODES).filter(([, r]) => r.xpPm !== 1000).map(([id]) => ['session-mode:' + id, id]) },
  /* a type with a dial moves a number and answers event:<type>; a type with none (`dial: null`, the world boss's window) only opens
     something and answers event-window, which NOT_LEVERS explains. A dial-less type that gains a dial reads as event:<type>, a stranger. */
  { file: 'live-events.js', what: 'a live event type (LIVE_EVENT_TYPES)', claims: [pat('LIVE_EVENT_TYPES.*'), pat('LIVE_EVENT_TYPES.*.*')],
    read: (m) => Object.entries(m.LIVE_EVENT_TYPES).map(([k, t]) => [t && t.dial ? 'event:' + k : 'event-window', k]) },
  { file: 'abilities.js', what: 'an ability\'s skill XP multiplier (ABILITIES.*.magicXpMult)', claims: [pat('ABILITIES.*.magicXpMult')],
    read: (m) => rowsOf(m.ABILITIES).filter(([, r]) => Number.isFinite(r.magicXpMult)).map(([id]) => ['skill-xp:ability', id]) },
  { file: 'hunt-roles.js', what: 'a role\'s basic attack skill XP multiplier (HUNT_ROLES.*.basic.magicXpMult)', claims: [pat('HUNT_ROLES.*.basic.magicXpMult')],
    read: (m) => rowsOf(m.HUNT_ROLES).filter(([, r]) => r.basic && Number.isFinite(r.basic.magicXpMult)).map(([id]) => ['skill-xp:basic', id]) },
  { file: 'temper.js', what: 'Temper on steps (TEMPER_STEPS)', claims: [],
    read: (m) => [['temper-steps', 'ranks']] },
  { file: 'training.js', what: 'a training item (TRAINING_GEAR)', claims: [],
    read: (m) => Object.keys(m.TRAINING_GEAR.gold || {}).map((h) => ['training-item', h + 'h']) },
  { file: 'blessings.js', what: 'the one Blessing (BLESSING)', claims: [pat('BLESSING.cutPm')],
    read: () => [['blessing', 'the Blessing']] },
  { file: 'hunt-sessions.js', what: 'the stamina bar (STAMINA_MAX_MS)', claims: [],
    read: (m) => Object.keys(m.STAMINA_MAX_MS).map((k) => ['stamina:' + k, k]) },
  { file: 'premium.js', what: 'a Premium perk (PREMIUM_PERKS)', claims: [],
    read: (m) => Object.keys(m.PREMIUM_PERKS).map((k) => ['premium:' + k, k]) },
  { file: 'stamina-refill.js', what: 'the stamina refill (STAMINA_REFILL)', claims: [],
    read: (m) => (m.STAMINA_REFILL ? [['refill', 'STAMINA_REFILL']] : []) },
  { file: 'shops.js', what: 'a hero slot on sale (SHOP_OFFERS character_slot.N)', claims: [],
    read: (m) => { const out = []; const walk = (o) => { if (!o || typeof o !== 'object') return; if (typeof o.id === 'string' && /^character_slot\.\d+$/.test(o.id) && Array.isArray(o.cost)) out.push(['hero-slot', o.id]); for (const v of Object.values(o)) walk(v); }; walk(m.SHOP_OFFERS); return out; } },
  /* the Trait roller's faucet (src/core/trait-roll.js): a Rare every N hunted hours, depth's multiplier, the top open rank and its cap. The
     sweep sees only topRankMaxPm (it reads "MaxPm" as xp); the carrier claims the whole table, so a new field in it is this lever's */
  { file: 'drop-hours.js', what: 'the Trait roller\'s hours, depth and top rank (DROP_HOURS)', claims: [/^DROP_HOURS\./],
    read: (m) => (m.DROP_HOURS ? [['drop-hours', 'DROP_HOURS']] : []) },
  /* the company flame's luck on the Rare and Very Rare chance and its lift of the top open rank (21 section 1.2, D-4); dark behind the
     hr_flags switch inner_flame until the roller reads it */
  { file: 'world-boss.js', what: 'the world boss\'s damage mark (WORLD_BOSS_BUFF)', claims: [pat('WORLD_BOSS_BUFF.damagePm')],
    read: (m) => Object.keys(m.WORLD_BOSS_BUFF).map((k) => ['world-boss:' + k.replace(/Pm$/, ''), 'WORLD_BOSS_BUFF.' + k]) },
  { file: 'inner-flame.js', what: 'the company flame\'s luck and top rank (FLAME)', claims: [/^FLAME\./],
    read: (m) => (m.FLAME && m.FLAME.luckMaxPm > 0 ? [['flame-luck', 'FLAME']] : []) },
]);

/* KEYS a carrier answers that are not a lever, each with its reason. */
export const NOT_LEVERS = Object.freeze({
  'room-perk:trophyMounts': 'how many trophies the room hangs: display, no power, gold or time',
  'premium:analyzer': 'the hunt analyzer: a screen, no power',
  'premium:outfits': 'outfits: cosmetic',
  'event-window': 'a live event type with no dial (live-events.js `dial: null`, the world boss\'s window): it opens something on its window and moves no number; what the boss pays is his own',
});

/* SWEEP PATHS that read like a lever and are not one, each with its reason (file -> [regex on "<export>.<path>", why]). */
export const SWEEP_NOT_LEVERS = Object.freeze({
  'world-boss.js': [[/^WORLD_BOSS\.resizeMaxPm$/, 'how far one window moves the next one\'s health pool: no fight, purse or clock reads it, and the sweep reads "MaxPm" as xp']],
  'balance-sheet.js': [[/^TIER_PULL_OVERRIDES\./, 'a ground\'s own tier dials: the ground\'s fit, read by the tier row the carrier counts (GROUND_TIERS)'],
    [/^STAT_FORMULA\./, 'the monster stat formula: what a ground is written to, not a player lever']],
  'core-model.js': [[/^(ARMOUR_MITIGATION|COMBAT_XP)\./, 'engine constants: the shape of a rule, the same for every hero']],
  'catalogue-coherence.js': [[/^(ITEMS|MONSTERS)\./, 'a re-export of items.js and monsters.js, read there']],
  'gm-events.js': [[/^SAID\.xp_bonus$/, 'the sentences an event is announced with, keyed by its kind: words, no number (the size is the server\'s, classed as event:xp_bonus)']],
  'supplies.js': [[/^SUPPLIES\./, 'the supply view of items.js rows, read there']],
  /* "dominanceMaxPm" reads as xp to the sweep (Ma-xP-m): it is a Trait guard, the share of cells a Trait may be best on, checked by
     tests/gear-steps.mjs GS-3 and registered as lever gear.trait-budget; no fight, purse or clock reads it */
  'gear-steps.js': [[/^GEAR_STEPS\.dominanceMaxPm$/, 'a Trait guard (GS-3, lever gear.trait-budget), not XP: the sweep reads "MaxPm" as xp']],
  /* the Danger scale's coin level (lane/econ-levers): one global dial on the scale's own pay, registered as lever danger.coin-level and read
     only by src/core/hunt/danger.js dangerDial beside the depth ratio, which the classed carriers of a ground's or a tier's coin never reach */
  /* a ground's own coin level (2026-12-24): solved from played hunts by one rule, lever danger.ground-rates, read only by danger.js coinLevelOf */
  'ground-rates.js': [[/^GROUND_RATES\.\*\.(coinPm|xpPm)$/, 'a ground\'s own pay, solved by one rule (tools/lib/ground-rates.mjs RATE_RULE, whose dials are the levers) and never typed']],
  'danger.js': [[/^DANGER_GROUNDS\.\*\.xpPm$/, 'which way a ground leans, joined from ground-rates.js'], [/^RISKS\.bold\.findPm$/, 'Bold\'s Rare bonus (lever danger.stances), read by hunt-rewards.js riskFinds on every hero of the party alike'],
    [/^PAY\.coinPm$/, 'the scale\'s coin level (lever danger.coin-level, levers.mjs), read by danger.js dangerDial, not a ground or tier coin dial'],
    [/^DANGER_GROUNDS\.\*\.coinPm$/, 'a scale ground\'s own coin level in PAY.coinPm\'s place (lever danger.ground-rates), solved by tools/ground-rates.mjs, read by danger.js coinLevelOf'],
    [/^DANGER_GROUNDS\.\*\.(boss|rest)XpPm$/, 'which kill of a ground pays its Level XP, an hour the same (lever danger.boss-pay, levers.mjs; tests/hunt-core/danger.mjs bosspay), read by danger.js killWeight'],
    [/^LATE\.xpPm$/, 'what the later Levels keep of a kill\'s Level XP, never over 1 (lever danger.late-xp, levers.mjs; tests/hunt-core/danger.mjs late), read by danger.js lateXpOf'],
    [/^GEAR_STEPS\.dominanceMaxPm$/, 'gear-steps.js GEAR_STEPS re-exported by danger.js (lane/r9), the same Trait guard as in gear-steps.js']],
  /* a boss kind is its base role (the elite) times its encounter's row: the boss side of the monster stat formula, as STAT_FORMULA above is
     the monster side. What a boss pays is what it is written to, not a lever a player stacks (levers.mjs registers it as mon.boss-kinds) */
  /* which cut a landed plain piece is (docs/design/redesign/30-gear-cuts.md): the share of a row that lands Reinforced, Fitted, True or Heavy.
     No more drops (the row's own die picks it, tests/gear-cuts.mjs GC-2), no more gold (a cut sells as its base, GC-3) and no more power (a
     cut trades two numbers of its base's budget, tests/gear-stats.mjs GSF-12) */
  'gear-profiles.js': [[/^GEAR_CUTS\.\*\.dropPm$/, 'which cut a landed plain piece is: no drop, gold or stat budget moves (GC-2, GC-3, GSF-12)'],
    /* Fine adds no drop: it is a share of the plain row's own die. What it adds is FINE.levels item Levels and a half more at the shop, which
       the Lab read as under 1% of a hunt's income (lane/hunt-drops: Sewer, Wickstead, Glade, a four, 3 seeds x 4 h) */
    [/^FINE\.dropPm$/, 'which share of plain drops lands Fine: a split of the row\'s own die, no more drops (GC-2)']],
  /* the party guide's share (lane/trait-reroll): bought with gold for one hunt, registered as lever guide.price; its luck stays under the
     flame's ceiling (FLAME.luckMaxPm) and its Level XP is read by the server's own bound */
  'group-sinks.js': [[/^GUIDES\.(tracker|drillmaster)\.(luckPm|xpPm)$/, 'what one share of a party guide gives its next hunt (lever guide.price, levers.mjs)']],
  /* a ground's sealed cache (lane/hunt-drops-3, 1438): its pace, fee, coin offer and sealed sale in hours of the ground's wage, registered as lever
     cache.price and read by the generated catalogue (1437) the server's verbs price from, never by a hunted cell's carriers */
  'ground-caches.js': [[/^CACHE\.(everyHours|feeHoursPm|coinHoursPm|saleHoursPm)$/, 'a cache\'s pace, fee, coin offer and sealed sale in wage hours (lever cache.price, levers.mjs), priced by the server from 1437']],
  /* a tool fitting's trade XP (09-crafting 4.22): a Work job's skill XP alone, registered as lever econ.work-fits, read by src/core/trades.js and
     the server's own splice of the job bodies; no hunt, Level or purse reads it */
  'trades.js': [[/^WORK_FITS\.(quick|precise|keen)\.xpPm$/, 'the trade XP a tool fitting gives a Work job (lever econ.work-fits, levers.mjs): no hunt or Level XP']],
  'bosses.js': [[/^BOSS_KINDS\.\*\.xpPpm$/,'a boss kind\'s stat row over its role (lever mon.boss-kinds, levers.mjs): the boss stat formula, what a boss is written to, like STAT_FORMULA']],
});

/* Modules a node scan cannot load, each with its reason. */
export const SCAN_SKIP = Object.freeze({
  'glyphs.js': 'browser-only glyph art (reads window); carries no number a fight, a purse or a clock reads',
  'glyphs-extra.js': 'browser-only glyph art (reads window); carries no number a fight, a purse or a clock reads',
});

const KEY_WORD = /(xp|drop|loot|gold|coin|luck|find|dmg|damage|stamina|rare)/i;
const KEY_TAIL = /(pm|pct|mult|mul|bonus|boost|permille|percent|rate|factor|scale|fit)$/i;
/* a row table: an array, or an object of 4+ entries whose values are all objects; its keys are collapsed to `*` */
const isTable = (o) => Array.isArray(o) || (Object.keys(o).length >= 4 && Object.values(o).every((v) => v && typeof v === 'object'));

/** Every lever-named field in one module's exports: Set of "<export>.<path>". */
export function sweepModule(mod) {
  const out = new Set();
  const seen = new Set();
  const walk = (o, path, depth) => {
    if (!o || typeof o !== 'object' || seen.has(o) || depth > 8) return;
    seen.add(o);
    const table = isTable(o);
    for (const [k, v] of Object.entries(o)) {
      const p = path + '.' + (table ? '*' : k);
      if (KEY_WORD.test(k) && KEY_TAIL.test(k) && (typeof v === 'number' || (v && typeof v === 'object'))) out.add(p);
      walk(v, p, depth + 1);
    }
  };
  for (const [name, v] of Object.entries(mod)) walk(v, name, 0);
  return out;
}

/** The default loader: the module as Node imports it. */
export const loadData = (root) => (file) => import(pathToFileURL(join(root, 'src', 'data', file)).href);

/**
 * The scan. Answers { levers: Map(key -> [rows]), classOf(key), strangers: [{ key|path, file, why }], byLever: Map(lever id -> rows),
 * pinned: { lever id: row count } for every cut or dark lever, skipped: [[file, why]] }.
 */
export async function scanLevers(root, load = loadData(root)) {
  const levers = new Map(), strangers = [];
  const add = (key, row) => { if (!levers.has(key)) levers.set(key, []); levers.get(key).push(row); };
  const leverRow = new Map(LEVERS.map((l) => [l.id, l]));
  /* the model itself must be whole: every LEVER_KEYS target is a LEVERS row whose class LEVER_CLASSES knows */
  for (const [key, id] of Object.entries(LEVER_KEYS)) {
    const l = leverRow.get(id);
    if (!l) strangers.push({ key, file: 'model.mjs', why: 'LEVER_KEYS names no LEVERS row ' + id });
    else if (!LEVER_CLASSES.includes(l.cls)) strangers.push({ key, file: 'model.mjs', why: 'LEVERS ' + id + ' has no known class (' + l.cls + ')' });
  }
  const claims = {};
  for (const c of LEVER_CARRIERS) {
    const m = await load(c.file);
    let pairs;
    try { pairs = c.read(m); } catch (e) { strangers.push({ key: c.file, file: c.file, why: 'the carrier could not read it (' + e.message + '): the data moved, update LEVER_CARRIERS' }); continue; }
    for (const [key, row] of pairs) add(key, c.file + ':' + row);
    (claims[c.file] = claims[c.file] || []).push(...c.claims);
  }
  for (const key of levers.keys()) {
    if (Object.prototype.hasOwnProperty.call(NOT_LEVERS, key)) continue;
    if (!Object.prototype.hasOwnProperty.call(LEVER_KEYS, key)) strangers.push({ key, file: levers.get(key)[0].split(':')[0], why: 'a lever with no class: add it to model.mjs LEVER_KEYS (and LEVERS)' });
  }
  /* THE SWEEP */
  const skipped = [];
  const files = readdirSync(join(root, 'src', 'data')).filter((f) => f.endsWith('.js')).sort();
  for (const f of files) {
    if (Object.prototype.hasOwnProperty.call(SCAN_SKIP, f)) { skipped.push([f, SCAN_SKIP[f]]); continue; }
    let m;
    try { m = await load(f); } catch (e) { strangers.push({ path: f, file: f, why: 'the scan cannot load it (' + e.message.split('\n')[0] + '): fix it or name it in SCAN_SKIP with a reason' }); continue; }
    for (const p of sweepModule(m)) {
      const claimed = (claims[f] || []).some((re) => re.test(p)) || (SWEEP_NOT_LEVERS[f] || []).some(([re]) => re.test(p));
      if (!claimed) strangers.push({ path: p, file: f, why: 'a lever-named field no carrier reads: add a carrier (and its LEVER_KEYS row), or a SWEEP_NOT_LEVERS reason' });
    }
  }
  const byLever = new Map();
  for (const [key, rows] of levers) {
    const id = LEVER_KEYS[key];
    if (!id) continue;
    if (!byLever.has(id)) byLever.set(id, []);
    byLever.get(id).push(...rows);
  }
  const pinned = {};
  for (const [id, rows] of byLever) { const l = leverRow.get(id); if (l && (l.cls === 'cut' || l.cls === 'dark')) pinned[id] = rows.length; }
  return { levers, strangers, byLever, pinned, skipped, classOf: (key) => (leverRow.get(LEVER_KEYS[key]) || {}).cls || null };
}
