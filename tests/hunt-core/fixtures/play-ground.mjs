// tests/hunt-core/fixtures/play-ground.mjs — ONE PLAY per hunt on the real engine (forest-cave.mjs --play).
// The settle the world tick runs (supabase/functions/hr-accrue/accrual.js accrueHunt) over thirty sim-minutes,
// cut into ten-minute windows the way the tick's clock would, carrying the world and each session between
// windows (the hunt-sessions-settle.mjs runCut shape). Each hunt is played once by a party IN its range and once
// by a party BELOW it (the "waste hunt", Tyler 10-18), every hero with an EMPTY bag, so each heal and drink is
// bought from the store per use: store gold out is the whole supply bill. Prints per hour and per hero: Level
// XP (kills only), combat skill XP, coin, commons (drops at 5% or more, at the vendor's bid), rares, store gold and the net.
// Today's engine spawns each pocket's `spawns` (the default pull); a deeper density is not playable yet.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const T0 = Date.UTC(2026, 9, 18, 12, 0, 0);
const IID = '00000000-0000-4000-8000-0000000c5f01';
const SECRET = '-4611686018427387904';
const SPAN = 1800000;
const COMBAT = ['melee', 'ranged', 'magic', 'defense'];

/** THE RUNNER, reusable (tests/hunt-core/drop-tables.mjs): `run(huntId, L, roles, opts)` plays one ground
    on the real settle and answers the totals, per hour and per hero, plus `items` (id -> count, the whole
    party's credit), `heroItems` and `heroXp` (per hero key: item / skill -> amount), `heroRares` (per hero key: the
    settle's rare-drop hints, item ids in order), `rareRolls` (the party's rare-roll events, item ids) and `killsBy`.
    opts: { spanMs (default thirty minutes), secret (the hunt seed), monsters (a drop-table fixture), fullSet,
    equipment (one worn set every hero wears, e.g. the start kit's; or a function (role, seat, L) -> set, one per hero),
    bag ((role, seat, L) -> the hunt bag { item: { loaded } }; default: one free Bronze Arrow for a Ranger, else empty),
    session (fields over every hero's hunt session, e.g. { goldFloor, onEmpty }; or a function (role, seat, L) -> them, one per hero),
    options ((role, seat, L) -> the hero's stored bar options, player_action_sets.options: chase, stance, distance, target_mode),
    windowMs (the settle's cut, default ten minutes: any cut walks the same swings, TICK-1, tests/hunt-core/engine-parity.mjs window-cut; a short one
    lets onWindow read HP often. Two options are this fixture's own and move with the cut: holdLevel, whose every window starts the company
    again at its first Level and skills, and a hero settled on after its hunt ended (dropEnded off). Compare cuts with neither),
    start ((role, seat, L) -> { levelXp?, skills? }: a hero's own Level XP and skill XP instead of "every combat skill at L",
    tools/balance-sim's career runs), leaveTogether (true: every hero's "Leave if anyone leaves the hunt or dies" box ticked,
    the server's default), dropEnded (true: a hero whose hunt ended is settled no more, as on the server), gold (the purse each hero starts
    with; its store bill leaves it after each window, as the database charges `hunt.buys`, so a small one runs dry at the same instant at any cut.
    Absent: 50,000 that no bill is taken from, for a hunt whose subject is not the purse), ground (a ground row played instead of the hunt's own: a what-if copy with other numbers), buffs (the server's buff rows),
    xpFrac (true: every hero carries the remainder map window to window as the server does, player_skills.xp_frac; absent: the
    pre-carry per-grant floor, max(1, floor) a grant, which over-pays small grants: a training hour of 100 ms slices reads 36,000).
    The answer's `members` is each hero's state at the end (levelXp, skills, gold, hp, ended). */
/** The trees loadPlay reads beyond src/core and src/data: a planted copy (h1.js plant) needs them too. */
export const PLAY_TREES = Object.freeze(['supabase/functions/hr-accrue']);

/** A GROUND AS A STAGE (lane/d-first-day-path, 2026-11-19), for opts.ground: `row` (a hunt-grounds.js row) with no outgrown exit
    (endsAtLevel), every other number its own, for a test whose heroes stand past that exit and whose subject is not it. The Mill Cellar's
    quiet room staged Level 10 to 30 heroes long before its hunt ended at Level 5 (tests/hunt-core/no-fight.mjs). The exit itself is
    tests/cellar-outgrown.mjs's. */
export function stageOf(row) {
  return Object.freeze(Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'endsAtLevel')));
}

/** TWO PACKS THAT COME BACK, on the Mill Cellar's map (its ground until 2026-12-25, before the tutorial's five rooms walked once): the quiet looping place a test
    stages a long hunt on when the ground itself is not its subject. No exit Level. */
export function loopCellar(row) {
  const pack = (room, ...spawns) => Object.freeze({ room, spawns: spawns.map(([monster, x, y]) => ({ monster, x, y })) });
  const { rooms, partyEndsAtLevel, ...rest } = stageOf(row);   // eslint-disable-line no-unused-vars
  return Object.freeze({ ...rest, route: [0, 1], pockets: [pack([15, 5, 21, 10], ['rat', 18, 7], ['rat', 19, 6]), pack([4, 5, 10, 10], ['rat', 7, 8], ['slime', 8, 6], ['hive_wasp', 5, 6])] });
}

/** A HERO'S MEMBER KEY, in SEAT ORDER (lane/d-audit-fixes-sim, the board's fix 8, 2026-11-19). The settle orders a party's members by
    key (hr-accrue accrual.js accrueHunt), and that order is the order heroes enter the world: the first creates it, the rest join, so it
    sets unit ids, entry tiles and who walks last. Live a key is `user:slot`, so one player's heroes (every recorded party) enter in slot
    order. This key was `role + seat` until 2026-11-19, which entered a party alphabetically by ROLE NAME (healer, mage, melee_dps,
    ranger, tank): a replayed Krell's Hold four put its Ranger last where the record had its Healer, and the Lookout, who shoots the hero
    farthest back at the pull (shooters.js aimOf), shot the Ranger 38k an hour where the server's tally had the Healer taking 47k.
    The seat comes first, zero-padded, so any party sorts in seat order. */
export const memberKey = (role, seat) => String(seat).padStart(2, '0') + ':' + role;

export async function loadPlay(root) {
  const u = (p) => pathToFileURL(join(root, p)).href;
  const AC = await import(u('supabase/functions/hr-accrue/accrual.js'));
  const CAT = await import(u('supabase/functions/hr-accrue/catalogue.js'));
  const SPAWN = await import(u('src/core/hunt-spawn.js'));
  const { wornRoleKey } = await import(u('src/data/hunt-roles.js'));
  const XP = await import(u('src/core/xp.js'));
  const SB = await import(u('src/data/supply-basics.js'));
  const G = await import(u('src/data/hunt-grounds.js'));
  const { MONSTERS } = await import(u('src/data/monsters.js'));
  const { ITEMS } = await import(u('src/data/items.js'));
  /* THE SERVER'S MAP, from the one builder the edge settle calls. Until 2026-11-05 this fixture built its own grid from the client's compiled collision mask, object
     footprints the server does not have, and every kiting number it read was on another map (forest-cave sim-plays-the-server-map holds this). */
  const { gridOfMap } = await import(u('src/core/hunt-ground.js'));
  const basics = {};
  /* `sheaf`: the uses one buy gives (supply-basics.js sheafOf, the server's hr_hunt_basic_supplies.sheaf); a tree before the sheaf sells one a use */
  for (const b of SB.BASIC_SUPPLIES) basics[b.id] = { kind: b.kind, price: b.price, heals: b.heals || 0, mana: b.mana || 0, partner: b.partner, sheaf: typeof SB.sheafOf === 'function' ? SB.sheafOf(b) : 1 };
  /* THE STORE: every catalogue row; the bar's slots pick the row a use buys (Tyler 2026-10-21: a slot names ONE
     item, the game never picks).
     THE REFERENCE BAR (designer 2026-10-22, store-by-slot): an empty stored bar runs the start kit's (START_BAR:
     own Cooked Shrimp, then store Salted Shrimp under 60% HP, Thin Turnip Juice under 30% mana) at every ground,
     so a Level-32 Warrens hero ate tier-1 shrimp and every Warrens bill read near zero. A measured hero is a
     player who stocked for the ground: the start bar's three slots, the same thresholds, naming the ground's
     guide food and drink (supplies.js BAG_GUIDE_BY_HUNT: its cooked food, the store row partnered to it, its
     drink's store row). Tier-1 grounds are exactly START_BAR. opts.bar (role, seat, L) -> stored bar overrides. */
  const { BAG_GUIDE_BY_HUNT } = await import(u('src/data/supplies.js'));
  const { usualSkillPm } = await import(u('src/core/bands.js'));
  const { START_BAR } = await import(u('src/data/start-kit.js'));
  const storeOf = (kind, cooked) => (SB.BASIC_SUPPLIES.find((b) => b.kind === kind && b.partner === cooked) || {}).id;
  const refBar = (huntId) => {
    const g = BAG_GUIDE_BY_HUNT[huntId];
    if (!g) return START_BAR.map((x) => JSON.parse(JSON.stringify(x)));
    const food = g.melee.heal.id, drink = g.magic.mana.id;
    const item = { d_food: food, d_food_store: storeOf('heal', food), d_drink: storeOf('mana', drink) };
    return START_BAR.map((x) => { const y = JSON.parse(JSON.stringify(x)); if (item[y.id]) y.action.id = item[y.id]; return y; });
  };
  /* gear by level, the smiths' ladder a player at that level wears */
  const kit = (L, role) => {
    const t = L < 15 ? 0 : L < 30 ? 1 : L < 45 ? 2 : 3;
    const weapon = { tank: ['bronze_sword', 'iron_sword', 'steel_sword', 'mithril_sword'], melee_dps: ['stone_maul', 'iron_warhammer', 'steel_warhammer', 'mithril_warhammer'],
      ranger: ['shortbow', 'willow_longbow', 'maple_bow', 'maple_bow'], skirmisher: ['practice_javelin', 'iron_javelin', 'steel_javelin', 'mithril_javelin'],
      mage: ['apprentice_wand', 'oak_wand', 'willow_wand', 'maple_wand'], healer: ['apprentice_staff', 'oak_staff', 'willow_staff', 'maple_staff'] }[role][t];
    /* A Mage is wand + spellbook (since 10-19; a staff is the Healer's: hunt-roles.js roleWeaponOf). The harness's
       "mage" held a staff until 2026-10-21, so it measured a second Healer (designer pass 2026-10-21). */
    const book = role === 'mage' ? { shield: ['apprentice_primer', 'oak_spellbook', 'willow_spellbook', 'maple_spellbook'][t] } : {};
    /* THE TANK CARRIES A SHIELD (Tyler 2026-10-23: the SHIELD makes the tank; a sword alone is Melee damage): the
       Shop's Bronze-Rimmed, then the smiths' Ironbound and Coppercap (src/data/shields.js) at the Defense they need. */
    const guard = role === 'tank' || role === 'skirmisher' ? { shield: ['bronze_rimmed_shield', 'ironbound_shield', 'coppercap_shield', 'coppercap_shield'][t] } : {};
    return { weapon, ...book, ...guard, body: ['bronze_platebody', 'iron_platebody', 'steel_platebody', 'mithril_platebody'][t], helmet: ['bronze_helm', 'iron_helm', 'steel_helm', 'steel_helm'][t],
      ...(role === 'ranger' ? { ammo: 'bronze_arrows' } : {}) };
  };
  /* THE FULL SET (opts.fullSet): the weapon above plus helmet, body, legs and boots of the hero's own armour line
     (gear-tiers.js: plate for the tank, leather for the ranger, cloth for the casters) at the tier its Level wears,
     the set the hunts' equipment drops build (tests/hunt-core/drop-tables.mjs). */
  const fullKit = (L, role) => {
    const t = L < 15 ? 0 : L < 30 ? 1 : L < 45 ? 2 : 3;
    const base = kit(L, role);
    if (role === 'tank') {
      const m = ['bronze', 'iron', 'steel', 'mithril'][t];
      return { ...base, helmet: m + '_helm', body: m + '_platebody', pants: m + '_platelegs', boots: m + '_boots' };
    }
    const line = role === 'ranger' ? ['leather', 'studded', 'boarhide', 'snakeskin'] : ['apprentice', 'adept', 'scholar', 'warlock'];
    return { ...base, helmet: line[t] + '_helmet', body: line[t] + '_body', pants: line[t] + '_pants', boots: line[t] + '_boots' };
  };
  const hero = (huntId, role, i, L, roles, fullSet, worn, bar, bag, session, options, start, leaveTogether, gold, traits, signature, learned) => {
    /* A hero at Level L with every combat skill at L (the designer's fit: skill ~ Level through L25), unless
       opts.start gives its own Level XP and skill XP (a career run carries them from one run to the next). */
    const st = (start && start(role, i, L)) || {};
    const skills = st.skills ? { ...st.skills } : Object.fromEntries(COMBAT.map((k) => [k, XP.skillXpForLevel(k, L)]));
    /* opts.equipment: a worn set given whole (the start kit, start-kit.js START_EQUIPMENT), for every hero. */
    const equipment = typeof worn === 'function' ? worn(role, i, L) : worn ? { ...worn } : fullSet ? fullKit(L, role) : kit(L, role);
    const level0 = XP.charLevelFromXp(Number.isInteger(st.levelXp) ? st.levelXp : XP.charXpForLevel(L));
    /* THE HERO AS THE SETTLE BUILDS IT at Level `lv` (hunt-settle.js heroSetup): run() builds it again at each window's start Level */
    const heroAt = (lv) => SPAWN.heroSetup({ weaponType: wornRoleKey(equipment, ITEMS), options: { ...(role === 'healer' ? { role: 'healer' } : {}), ...(options ? options(role, i, L) : {}) },
        bar: typeof bar === 'function' ? bar(role, i, L) : refBar(huntId), partyRoles: roles, leaveTogether: leaveTogether === true,
        /* the Level at the window's start, as the settle hands it (hunt-settle.js): a bar that holds nothing buys its Level's store food (store-food.js) */
        level: lv,
        /* opts.learned ((role, seat) -> { weapons, hearth, favored } | null): the hero's Talents as the server hands them
           (src/core/roads.js buildOn) */
        ...(learned && learned(role, i) ? { roads: learned(role, i) } : {}),
        /* opts.traits ((role, seat) -> [{ id, rank }] | null): the Traits the hero's pieces carry, as the server would project them
           (src/core/hunt/trait-rules.js; DARK in the game: only the Lab and the tests hand them) */
        ...(traits && traits(role, i) ? { wornTraits: traits(role, i) } : {}),
        /* opts.signature ((role, seat) -> Signature id | null): the Signature the hero plays, as the server would project it
           (src/core/hunt/signature-rules.js; DARK in the game: only the Lab and the tests hand one) */
        ...(signature && signature(role, i) ? { wornSignature: signature(role, i) } : {}) });
    return {
      key: memberKey(role, i), user: role + i, slot: 0, seat: i, unitId: null, sessionId: 's-' + role + i, version: 1, huntId,
      huntSession: { id: 's-' + role + i, instanceId: IID, huntFromMs: T0, nextSwingAtMs: T0, swingIndex: 0,
        bag: typeof bag === 'function' ? bag(role, i, L) : role === 'ranger' ? { bronze_arrows: { loaded: 1 } } : {},
        staminaMs: 12 * 3600000, staminaMaxMs: 12 * 3600000, basics, goldFloor: 0, supplySource: 'mine', onEmpty: 'switch', cover: {}, ...(typeof session === 'function' ? session(role, i, L) : session || {}) },
      skills, levelXp: Number.isInteger(st.levelXp) ? st.levelXp : XP.charXpForLevel(L), xpFrac: null, hp: 1e9, gold: Number.isInteger(gold) ? gold : 50000, equipment,
      inventory: {}, deathsTodayBefore: 0, deathsLifetimeBefore: 0, hearthfindReady: false, perks: null,
      hero: heroAt(level0), heroAt, heroLevel: level0,
    };
  };
  const run = (huntId, L, roles, opts = {}) => {
    const span = opts.spanMs || SPAN, secret = opts.secret || SECRET, monsters = opts.monsters || MONSTERS;
    const ground = opts.ground || G.HUNT_GROUNDS[huntId], grid = gridOfMap(ground.map);
    /* L: one Level for every hero, or one per hero in seat order (a mixed party: [9, 19]) */
    const members = roles.map((r, i) => hero(huntId, r, i, Array.isArray(L) ? L[i] : L, roles, opts.fullSet === true, opts.equipment || null, opts.bar || null, opts.bag || null, opts.session || null, typeof opts.options === 'function' ? opts.options : null,
      typeof opts.start === 'function' ? opts.start : null, opts.leaveTogether === true, opts.gold,
      typeof opts.traits === 'function' ? opts.traits : null,
      typeof opts.signature === 'function' ? opts.signature : null, typeof opts.learned === 'function' ? opts.learned : null));
    /* opts.prizeLeft: a keyed hall's daily prize as the server's read says it (hr_hunt_instance_read `prize_left`): true for every hero, or
       (role, seat) -> whether that hero has today's still to take. Absent: nobody has (the engine rolls only on an explicit true). */
    /* opts.fallTogether: Everyone Returns at a death or a full bag (1913-party-fall-together.sql), for every hero */
    if (opts.fallTogether === true) for (const m of members) { const at = m.heroAt; m.heroAt = (lv) => ({ ...at(lv), fallTogether: true }); m.hero = { ...m.hero, fallTogether: true }; }
    if (opts.prizeLeft !== undefined) members.forEach((m, i) => { m.prizeLeft = typeof opts.prizeLeft === 'function' ? opts.prizeLeft(roles[i], i) === true : opts.prizeLeft === true; });
    /* opts.prizeFirst: whether that roll is the hero's first on the boss, ever (`prize_first`): true for everyone, or (role, seat) -> boolean */
    if (opts.prizeFirst !== undefined) members.forEach((m, i) => { m.prizeFirst = typeof opts.prizeFirst === 'function' ? opts.prizeFirst(roles[i], i) === true : opts.prizeFirst === true; });
    /* opts.liveFinds ((role, seat) -> [[from, to, pm]] | null): a hero's ground weekend windows as the server's read hands them (`live_finds`) */
    if (typeof opts.liveFinds === 'function') members.forEach((m, i) => { m.liveFinds = opts.liveFinds(roles[i], i); });
    /* opts.buffs: the server's timed buff rows for every hero, player_state.buffs as the settle reads them */
    if (typeof opts.buffs === 'function') for (const m of members) m.buffs = opts.buffs(m);
    /* THE HERO'S OVERRIDES (m.heroOver), laid over every build of it (the window loop builds it again at each window's start Level) */
    for (const m of members) m.heroOver = {};
    /* opts.density: the party's monster density pick (the settle clamps it to the ground) */
    if (Number.isInteger(opts.density)) for (const m of members) Object.assign(m.heroOver, { density: opts.density });
    /* opts.plan: the Danger scale's plan on every hero ({ risk, danger }: the stance and the step it starts at, as the server freezes it) */
    if (opts.plan) for (const m of members) Object.assign(m.heroOver, opts.plan);
    /* opts.temperSteps: every hero's seated Temper ranks by equip slot, the map hr_perks_of's `temperSteps` carries (src/core/temper-steps.js) */
    if (opts.temperSteps) for (const m of members) m.perks = { temperSteps: opts.temperSteps };
    /* opts.wornRarity: every hero's worn rarities by equip slot (hr_perks_of's `wornRarity`, src/core/gear-level.js) */
    if (opts.wornRarity) for (const m of members) m.perks = { ...(m.perks || {}), wornRarity: opts.wornRarity };
    /* opts.rooms: the account's built rooms by id (hr_perks_of's `rooms`, src/core/perks.js): the Cellar's level, for every hero */
    if (opts.rooms) for (const m of members) m.perks = { ...(m.perks || {}), rooms: opts.rooms };
    /* opts.wornImbues ((role, seat) -> [{ id, band, msLeft }] or null): a hero's worn imbuements on its hero (src/core/imbue.js wornImbuesOf) */
    if (typeof opts.wornImbues === 'function') members.forEach((m, i) => { const w = opts.wornImbues(roles[i], i); if (w) Object.assign(m.heroOver, { wornImbues: w }); });
    for (const m of members) m.hero = Object.assign({}, m.hero, m.heroOver);
    /* opts.talents ((role, seat) -> { force, footing, grit, reserve } permille, or null): a hero's Talents beside its rungs, on m.perks.talents
       (tools/balance-program/talents.mjs; read only where the engine has the seam: the matrix's scratch hook, patches/talents-hook.json) */
    if (typeof opts.talents === 'function') members.forEach((m, i) => { const t = opts.talents(roles[i], i); if (t) m.perks = { ...(m.perks || {}), talents: t }; });
    /* opts.levelXpPm: a standing Level XP bonus in permille on m.perks.levelXpPm (a clan room, the sitting's S-4; read only where the scratch hook has the seam) */
    if (Number.isFinite(opts.levelXpPm) && opts.levelXpPm > 0) for (const m of members) m.perks = { ...(m.perks || {}), levelXpPm: opts.levelXpPm };
    /* opts.xpFrac: the server's carry (player_skills.xp_frac): an empty map at the start, each window's xp_frac written back below */
    if (opts.xpFrac === true) for (const m of members) m.xpFrac = {};
    /* opts.membersOnly: the heroes as the first window would be handed them, and nothing played (fixtures/effect-lab.mjs: the same hero with one thing changed) */
    if (opts.membersOnly === true) return members;
    /* common vs rare by the hunt's own drop rows: a loot-band row (src/data/loot-bands.js) is a common in the common and
       uncommon bands; an old-model drop at 5% or more anywhere here is a common, unless it is a trophy worth 100 g or more
       (a boss's chase item: the Crown Shard, the Alpha Fang), which is upside */
    const commonRow = (d) => (d.band ? d.band === 'common' || d.band === 'uncommon' : d.ch >= 0.05 && CAT.vendorPriceOf(ITEMS, d.id) < 100);
    const common = new Set();
    for (const p of ground.pockets) for (const s of p.spawns) for (const d of monsters[s.monster].drops) if (commonRow(d)) common.add(d.id);
    let world = null, next = T0, played = 0;
    /* opts.sessionMode: the instance's frozen session mode (src/data/session-modes.js), as the server's read hands it. opts.tower { floor }: a
       Burning Tower climb from that floor; each window is handed the floor the server's run would say (the start, or the highest floor a hero
       cleared + 1: hr_hunt_instance_read `tower_floor`), and the floors each hero cleared are kept as the server keeps them. */
    let towerTop = null;
    const towerFloors = {};
    const T = { xp: 0, levelXp: 0, coin: 0, commons: 0, rares: 0, store: 0, falls: 0, kills: 0, ended: [], buys: {} };
    const items = {}, heroItems = {}, killsBy = {}, heroXp = {}, heroRares = {}, rareRolls = [];
    const WIN = Number.isInteger(opts.windowMs) && opts.windowMs > 0 ? opts.windowMs : 600000;
    for (let t = T0; t < T0 + span; t += WIN) {
      /* opts.dropEnded: an ended hero's session is no longer settled, as on the server (tests/ground-boss.mjs: a party plays on
         after its leader falls). Off by default: the grader counts a hero's deaths over an hour, so its heroes come back. */
      const playing = opts.dropEnded === true ? members.filter((m) => !m.ended) : members;
      /* EACH WINDOW'S HERO AT THE LEVEL THE WINDOW STARTS AT, as the settle builds it (hunt-settle.js heroSetup, `level`), so a window cut here
         reads what the server's would (tests/hunt-core/engine-parity.mjs window-cut) */
      for (const m of playing) {
        const lv = XP.charLevelFromXp(m.levelXp);
        if (lv !== m.heroLevel) { m.heroLevel = lv; m.hero = Object.assign({}, m.heroAt(lv), m.heroOver); }
      }
      /* the settle's engine time, measured as hunt-settle.js proposeHuntSettle measures it (accrueHunt is synchronous) */
      const ask = { instance: { id: IID, nextSwingAtMs: next, world }, window: { fromMs: t, toMs: Math.min(T0 + span, t + WIN) },
        secret, ground, grid, items: ITEMS, monsters, members: playing, ...(opts.sessionMode ? { sessionMode: opts.sessionMode } : {}),
        ...(opts.tower ? { towerFloor: towerTop === null ? opts.tower.floor : towerTop + 1 } : {}),
        /* opts.broken: the clan boss's Broken attacks, as the server's read hands them (hunt-settle.js brokenOf) */
        ...(opts.broken ? { broken: opts.broken } : {}),
        /* opts.personalLoot: the instance's frozen personal loot rule, as the server's read hands it (src/core/hunt-rewards.js payPersonal) */
        ...(opts.personalLoot === true ? { personalLoot: true } : {}),
        /* opts.signatureDrops: the Signature roll as the server's read hands it (hunt-settle.js signatureDropsOf: { found }, a test's `hours` dial
           beside it); one object over every window, so `found` holds the whole run's pieces (src/core/signature-roll.js) */
        ...(opts.signatureDrops ? { signatureDrops: opts.signatureDrops } : {}),
        /* opts.traitDrops: the Trait roll the same way (hunt-settle.js traitDropsOf: { luckPm, pity, found }, the Lab's dials beside it) */
        ...(opts.traitDrops ? { traitDrops: opts.traitDrops } : {}) };
      /* opts.beforeWindow(ask, accrue): what this window is about to be settled with, and the settle itself, so a caller can play the same instant
         again with one thing changed (fixtures/effect-lab.mjs, on a copy: it must leave `ask` as it is) */
      if (typeof opts.beforeWindow === 'function') opts.beforeWindow(ask, AC.accrueHunt);
      const t1 = performance.now();
      const out = AC.accrueHunt(ask);
      const engineMs = performance.now() - t1;
      if (!out.accrued) continue;
      /* opts.onWindow(out, members, engineMs): an observer of each settled window's events and members (party-defense.mjs),
         and its engine time (tools/qa/engine-profile.local.mjs) */
      if (typeof opts.onWindow === 'function') opts.onWindow(out, members, engineMs);
      world = out.world; next = out.settledTo; played = next - T0;
      /* a party's rare roll (hunt-rewards.js payKill: each revealed unit, two or more heroes) */
      for (const e of out.events || []) if (e && e.type === 'rare_roll') rareRolls.push(e.item);
      for (const p of out.members) {
        const m = members.find((x) => x.key === p.key), h = p.hunt;
        if (p.key === members[0].key) {
          T.kills += p.delta.journal.meta.kills;
          for (const [k, n] of Object.entries(p.delta.journal.meta.km || {})) killsBy[k] = (killsBy[k] || 0) + n;
        }
        T.falls += (p.summary.deathLog || []).length;
        T.coin += p.delta.gold || 0;
        for (const [k, v] of Object.entries(p.delta.xp || {})) {
          if (COMBAT.includes(k)) T.xp += v;
          const hx = heroXp[p.key] = heroXp[p.key] || {};
          hx[k] = (hx[k] || 0) + v;
        }
        T.levelXp += p.delta.level_xp || 0;
        for (const [id, n] of Object.entries(p.delta.items || {})) {
          T[common.has(id) ? 'commons' : 'rares'] += n * CAT.vendorPriceOf(ITEMS, id);
          items[id] = (items[id] || 0) + n;
          const hi = heroItems[p.key] = heroItems[p.key] || {};
          hi[id] = (hi[id] || 0) + n;
        }
        let spent = 0;
        for (const [id, n] of Object.entries(h.buys || {})) {
          const bill = n * ((SB.BASIC_INDEX[id] || {}).price || 0);
          T.store += bill;
          if (Number.isInteger(opts.gold)) spent += bill;
          const bk = T.buys[p.key] = T.buys[p.key] || {};
          bk[id] = (bk[id] || 0) + n;
        }
        /* the settle's rare-drop hints (accrual.js huntProposal): the reveals the database journals as rare_drop events */
        for (const rd of (h.hints && h.hints.rare_drop) || []) (heroRares[p.key] = heroRares[p.key] || []).push(rd.item);
        if (h.ended && !m.ended) T.ended.push(p.key + ' ' + h.ended.reason);
        for (const f of (h.tower && h.tower.floors) || []) { (towerFloors[p.key] = towerFloors[p.key] || []).push(f); towerTop = Math.max(towerTop ?? 0, f); }
        /* `carry`: THE SHEAF's uses in hand, the window's proposal as the server stores it (hunt_session_tally.carry; none said = none) */
        m.huntSession = Object.assign({}, m.huntSession, { swingIndex: h.swing_to, nextSwingAtMs: Date.parse(h.next_swing_at), staminaMs: h.stamina, carry: h.carry || {},
          bag: Object.fromEntries(Object.entries(m.huntSession.bag).map(([id, l]) => [id, { ...l, left: (l.left ?? l.loaded) - (h.uses[id] || 0) }])),
          /* a training item's hours, spent as the server spends them (the window's claim, journal meta.boost_ms) */
          ...(m.huntSession.trainBoostMs ? { trainBoostMs: Math.max(0, m.huntSession.trainBoostMs - (p.delta.journal.meta.boost_ms || 0)) } : {}) });
        m.unitId = h.unit_id; m.hp = p.delta.hp; m.gold += (p.delta.gold || 0) - spent;
        /* opts.holdLevel (lane/scale-early-grounds): the company stays at the Level and skills it started at, every window paid as the
           settle pays it but never carried (a Danger band's three companies are each AT a Level; a Level 1 to 15 company grows several
           Levels in a measuring day, and a Mill Cellar hero is outgrown at 5 within the hour). Off by default. NOT A PATH: inside a window
           the engine still grows them (the next kill reads the Level it paid), so the hold moves with the cut. A lone Level 3 Mage at the
           Cellar, 20 min on an untouched bar, killed 157 in 10 s windows and 152 in 10 min ones (qa16-server's "462 and 456" an hour);
           carried, every cut kills 128 and is outgrown alike (lane/settle-window-parity) */
        if (opts.holdLevel !== true) {
          for (const [k, v] of Object.entries(p.delta.xp || {})) m.skills = { ...m.skills, [k]: (m.skills[k] || 0) + v };
          if (m.xpFrac && p.delta.xp_frac) m.xpFrac = { ...m.xpFrac, ...p.delta.xp_frac };
          m.levelXp += p.delta.level_xp || 0;
        }
        if (h.ended) m.ended = h.ended;
      }
      if (members.every((m) => m.ended)) break;
    }
    /* per hero per hour (coin and loot are split between the party; the store bill is each hero's own) */
    const per = 3600000 / span / roles.length;
    const r = (n) => Math.round(n * per);
    const income = r(T.coin + T.commons), store = r(T.store);
    /* the bill lists its heroes and items by name, never by who bought first: a longer window settles a hero's first lobster in another order */
    const byName = (o) => Object.fromEntries(Object.entries(o).sort(([x], [y]) => (x < y ? -1 : 1)));
    T.buys = byName(T.buys);
    for (const k of Object.keys(T.buys)) T.buys[k] = byName(T.buys[k]);
    return { grid, spanMs: span, playedMs: played, totals: T, items, heroItems, heroXp, heroRares, rareRolls, killsBy, heroes: members.map((m) => m.key), world,
      members: members.map((m) => ({ key: m.key, levelXp: m.levelXp, skills: { ...m.skills }, gold: m.gold, hp: m.hp, ended: m.ended || null })),
      kills: Math.round(T.kills * 3600000 / span), falls: T.falls, xp: r(T.xp), levelXp: r(T.levelXp), coin: r(T.coin), commons: r(T.commons), rares: r(T.rares), store, income,
      margin: store ? Math.round((income / store - 1) * 100) + '%' : 'no store spend', net: income + r(T.rares) - store, ended: T.ended,
      ...(opts.tower ? { tower: { top: towerTop, floors: towerFloors } } : {}) };
  };
  /* kitFor(L, role, full): the worn set a measured hero at Level L wears (the ladder kit, or the full own-tier set), so a
     test can wear one hero differently and the rest as measured (drop-tables.mjs ranger-floor: the crossbow). */
  const kitFor = (L, role, full) => (full ? fullKit(L, role) : kit(L, role));
  /* refBar(huntId): the reference bar a measured hero runs (above), so a test can add its own ability lane beside the ground's food and drink. */
  /* A HERO AT ITS USUAL SKILLS (src/data/bands.js USUAL_SKILL): `start` for run(), the weapon skill and Defense a hero of its Level and hands has,
     Defense `over` levels past it. run()'s own default, every skill AT the Level, stands far over the usual Defense with no shield, and every one of
     those levels counts (owner, 2026-12-25), so a check of how hard a hero is hurt starts from here. `shield(role, seat)`: does it hold one */
  const usualStart = (over = 0, shield = (role) => role === 'tank' || role === 'skirmisher') => (role, seat, L) => {
    const held = shield(role, seat), usual = (kind) => Math.round(usualSkillPm(kind, L, held) / 1000);
    const main = role === 'ranger' || role === 'skirmisher' ? 'ranged' : role === 'mage' || role === 'healer' ? 'magic' : 'melee';
    const lv = { ...Object.fromEntries(COMBAT.map((k) => [k, 1])), [main]: usual('weapon'), defense: usual('defense') + over };
    return { skills: Object.fromEntries(Object.entries(lv).map(([k, n]) => [k, XP.skillXpForLevel(k, n)])) };
  };
  return { run, usualStart, kitFor, refBar, memberKey, MONSTERS, ITEMS, vendorPriceOf: CAT.vendorPriceOf, basics: SB.BASIC_INDEX };
}

export async function play(root, only) {
  const { run } = await loadPlay(root);
  const PLAN = [
    ['mill_cellar', [['in range, combat ~4 (it ends at 5: hunt-grounds.js endsAtLevel)', 4, ['tank']], ['fresh kit level (combat 3)', 1, ['tank']]]],
    ['meadowbrook_thicket', [['in range, combat ~10', 10, ['tank']], ['below range (combat ~3)', 2, ['tank']]]],
    ['millrace_sewer', [['in range, a party of four at ~20', 20, ['tank', 'ranger', 'mage', 'healer']], ['the floor, a party of four at ~5', 5, ['tank', 'ranger', 'mage', 'healer']]]],
    ['coppercap_warrens', [['in range, a party of four at ~40', 40, ['tank', 'ranger', 'mage', 'healer']], ['below range, a party of four at ~27', 27, ['tank', 'ranger', 'mage', 'healer']]]],
  ];
  console.log('  per hero per hour | kills/h (party) | deaths (30 min) | Level XP | skill XP | coin + commons (vendor bid) vs store gold = margin | rares | net');
  for (const [huntId, runs] of PLAN) {
    if (only && !only.includes(huntId)) continue;
    for (const [what, L, roles] of runs) {
      const x = run(huntId, L, roles);
      console.log('  ' + huntId.padEnd(20) + what.padEnd(38) + ' kills/h ' + String(x.kills).padStart(4) + ' | deaths ' + x.falls + ' | Level XP ' + x.levelXp + ' | skill XP ' + x.xp
        + ' | in ' + x.income + ' (coin ' + x.coin + ' + commons ' + x.commons + ') vs store ' + x.store + ' = ' + x.margin + ' | rares ' + x.rares + ' | net ' + x.net
        + (x.ended.length ? ' | ended: ' + x.ended.join(', ') : ''));
    }
  }
}
