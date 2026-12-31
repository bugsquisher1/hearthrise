// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-tutorial.js — THE COACH'S CARDS, AND THE GOAL AFTER THEM (one tutorial instead of two, 2026-12-31)
//
// First Steps (src/data/quests.js, src/shell/quest-card.js) is the tutorial. What stands here is what it doesn't say: the first screen's two cards, five warnings
// (no ammunition, Stamina low, food low, the bag nearly full) and a Mill Cellar hunt left early. Eight more rows are the ways First Steps borrows for its rings
// (a quest's `card`): go_below, talent_point, sewer_task, cook_first, into_the_thicket, plant_land, burning_tower and bless.
//
// EVERY CARD IS FINISHED BY SOMETHING THE SERVER SAYS (CLAUDE.md §6), or by its Got it, a press the shell records (`facts.read`). Until the shell can record a
// read, a card that finishes on one is passed by, never a wall.
//
// ROW SHAPE
//   { id, title, text, anchor, done, when?, ring?, hooks?, inWindow?, party?, reactive?, gotIt? }
//     anchor     the surface the card points at (TUTORIAL_ANCHORS); the shell rings the real control there
//                (src/shell/launcher.js ringPlan) and, when the anchor is a window, shows the card inside it
//     ring       what on that surface: { crop } the seed to plant, { task } Tamsin's task
//     hooks      the ring hooks the card's way needs that the client does not carry yet (lane 2 adds them); the
//                card shows without them. Token: {shot} (the ammo stack 'No Ammunition' names)
//     inWindow   the words once the card shows INSIDE its window (it no longer says "open X")
//     when      the facts the card needs to be on the hero's way (all of them); unmet = passed by
//     party      a PARTY card, met only by a hero in a party of 2+ whose Level opens its hunt
//     reactive   a card on its own fact, outside the chain: it is not capped by the guide's Level and the
//                never-backward walk ranks it beside the chain. Placed right after the first-minute cards it
//                interrupts the chain while its `when` holds; placed after the chain it waits for the chain
//     gotIt      the card finishes on its Got it press (`read`); without it a `read` card is read on sight
//     paced      it waits for its own moment on the hunt's clock (hunt_for), so a Got it on the card before never quiets it for the visit
//     text       a card with a word builder (SAY) is stated from the facts, and one that cannot be stated truly is passed by
//     done       a fact kind (FACTS), or { kind: 'any', of: [...] }
//
// FACTS (src/session/tutorial-sections.js tutorialFactsOf; a field the server has not sent is null or absent):
//   levelXp, charLevel, tradeXp { trade: xp } (the company's, the server's trade_jobs.trades), job (false none, { recipe, due } one), huntId (the open hunt),
//   visited (Set of hunts the server has seen this hero in), inParty, partyTop, slots (the bar the server SHOWS: [{ type, id, store, conditions, enabled,
//   usable, count } | null]), role, ammo, arm, store (the server's store rows), carried { item: n } (the hunt bag in a hunt, else the bag), bag { item: n },
//   stacks, bagCap, bank, bankStacks, blessings { held, of, freeUntil, prices }, danger, death { xp, saved } (the newest death_log row), towerBest (null
//   with no Tower section), supplies [{ item, source, count }] and huntMs (this hunt's analyzer), landPlanted, land { ready, empty }, home { owned, next },
//   hearth, gold, staminaMs, tally { held, paid, weight, capped }, recruits, talents { left }, and from the SHELL (pointerCardOf's second argument):
//   read (Set of read card ids), hid (Set of the cards the player hid with Got it: passed by), roster [{ slot, level, name, open, hunting }], outfit,
//   lesson (the one this trip to town had up), advised (the ground Hunts recommends), shown (which windows the Path shows).
//
// No number is restated here: floors are read from hunts.js, Tamsin's task from tally-tasks.js, Blessings from the server's section. validate() proves every name a card uses is real; the cards are
// played in tests/hunt-core/sewer.mjs.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { shootsItem } from './hunt-roles.js';
import { HUNT_INDEX } from './hunts.js';
import { HUNT_GROUNDS } from './hunt-grounds.js';
import { runRulesOf } from './tower.js';
import { STAMINA_LOW_MIN, BAG_NEAR_FULL_PM } from './hunt-sessions.js';
import { CROPS } from './gathering.js';
import { KINDS, KIT_RECIPES, TRADES, faceOf } from './trades.js';
import { tallyTask } from './tally-tasks.js';
import { ITEMS } from './items.js';
import { BASIC_INDEX } from './supply-basics.js';
import { CONSUMABLES, ownVersionOf } from './consumables.js';
import { RECRUITS } from './recruits.js';
import { DANGER_GROUNDS, SAFE_DEPTH } from './danger.js';
import { t } from './player-text.js';
import { locale, joinWords, say } from './lang.js';

/* The surfaces a card may point at: `window` the shell window (src/data/shell-windows.js) its controls live in (the
   card shows INSIDE it while it is open), `icon` its way starts at that window's icon, and what the coach rings
   (src/shell/launcher.js ringPlan). */
const anchor = (about, window, icon, tab) => Object.freeze({ about, window: window || null, icon: !!icon, tab: tab || null });
export const TUTORIAL_ANCHORS = Object.freeze({
  hunt_picker: anchor('Hunts (src/shell/windows/hunts.js), its icon, then the ground\'s line, then Enter', 'hunts', true),
  world: anchor('the world pane (src/app/world-pane.js), nothing to ring'),
  hud_vitals: anchor('the bottom bar\'s Level, HP and stamina (action-bar.js), its hooks'),
  hunt_topbar: anchor('Leave hunt (HUNT_SCREEN_SPEC §1.4 hunt-topbar.js)'),
  action_bar: anchor('the bar slot the card names (src/shell/widgets/action-bar.js), then Configure action\'s Save, shown in town too', 'configure-action'),
  farm: anchor('the Farm (src/shell/windows/farm.js), its icon, an empty plot\'s Plant, then ring.crop\'s Plant', 'farm', true),
  /* the Work window's Jobs list (the bench cut, 09-crafting 4.17): ring.job is a kit recipe id (src/data/trades.js KIT_RECIPES), ring.count the sets */
  crafting: anchor('Work (src/shell/windows/work.js), its icon, its Jobs list, then ring.job\'s Start', 'skills-trade', true),
  tally: anchor('Tamsin\'s tally (src/shell/windows/tally.js), her icon, the armor weight, then ring.task\'s Take', 'tally', true),
  inventory: anchor('the bag (src/shell/windows/inventory), its icon, then the control the card names', 'inventory', true),
  shop: anchor('the Shop (src/shell/windows/shop.js), its icon, the Sell tab, then Sell all junk', 'shop', true),
  /* Services is the Shop's third tab (Tyler 2026-10-25), the Shop's icon, its Services tab, then the next Bless */
  services: anchor('the Shop\'s Services tab (src/shell/windows/services.js), the Shop\'s icon, the Services tab, then the control', 'shop', true, 'services'),
  storage: anchor('Storage (src/shell/windows/storage.js), its icon', 'storage', true),
  market: anchor('the Weighhouse (src/shell/windows/market), its icon', 'market', true),
  honor: anchor('Leaderboards (src/shell/windows/honor.js), its icon', 'honor', true),
  /* the Places menu's Burning Tower line (src/data/shell-windows.js `tower`, group town), then Enter */
  tower: anchor('the Burning Tower (src/shell/windows/tower.js), the Places menu\'s line, then Enter', 'tower', true),
  /* the Places menu's Hearth line, then Burn all */
  hearth: anchor('the Great Hearth (src/shell/windows/hearth.js), the Places menu\'s line, then Burn all', 'hearth', true),
  settings: anchor('Settings (src/shell/windows/settings.js), its icon, then the Help tab', 'settings', true),
  /* no icon of its own since the top bar's groups (2026-11-16): its way starts at the bar's setup press, a hook */
  hunt_prep: anchor('Hunt prep (src/shell/windows/hunt-prep.js), the bar\'s setup corner, then New setup', 'hunt-prep'),
  house: anchor('the House (src/shell/windows/house.js), its icon, then Buy', 'house', true),
  characters: anchor('the character strip\'s Character list (a phone: Heroes, then its sheet\'s), then Create hero on the characters screen', 'characters'),
  /* THE TALENTS: the Character window's Talents tab, which opens their window (shown only while the server sends the `talents` section) */
  talents: anchor('the Character window\'s Talents tab (src/shell/windows/character/index.js), its icon, then the tab', 'character', true, 'talents'),
  /* ...shown inside All characters too, where the recruits arrive (recruits-pane.js), its ring on the strip's tab (newcomer audit 2026-12-05) */
  strip: anchor('the character strip (src/app/character-strip.js), another hero\'s tab', 'characters'),
});

/** The window `card`'s controls live in (its card shows inside it while open), or null. */
export function coachWindow(card) {
  if (card && card.win !== undefined) return card.win;   // ?ui=iron: where the step stands now (src/shell/iron-steps.js)
  const a = card && TUTORIAL_ANCHORS[card.anchor];
  return a ? a.window : null;
}

/** The tab of that window `card`'s controls live on (the Shop's Services), or null. */
export function coachTab(card) {
  const a = card && TUTORIAL_ANCHORS[card.anchor];
  return a ? a.tab : null;
}

/** The window whose ICON the coach rings for `card` (its way starts there and the window is closed), or null. */
export function coachIcon(card, open) {
  const a = card && TUTORIAL_ANCHORS[card.anchor];
  return a && a.icon && !open(a.window) ? a.window : null;
}

const MORE = ['start', 'stays', 'lesson', 'ring', 'when', 'hooks', 'inWindow', 'party', 'reactive', 'gotIt', 'paced'];
const freeze = (v) => (Array.isArray(v) ? Object.freeze(v.map(freeze)) : v && typeof v === 'object' ? Object.freeze(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, freeze(x)]))) : v);
/* `next`: the card's action for the hunt summary's Next press (NEXT_ACTION below), only where its title says what happened, not what to do */
/** @type {(id: string, title: string, text: string, anchor: string, done: object, more?: object) => Readonly<Record<string, any>>} */
const step = (id, title, text, anchor, done, more) => Object.freeze({ id, title, text, anchor, done: freeze(done),
  ...Object.fromEntries(MORE.filter((k) => more && more[k] !== undefined).map((k) => [k, freeze(more[k])])),
  ...(Object.hasOwn(NEXT_ACTION, id) ? { next: NEXT_ACTION[id] } : {}) });

/** WHAT THE SUMMARY'S NEXT PRESS SAYS for `card` ("Next: Equip upgrades"): its action, a verb first. A card whose title names what happened
    ('Upgrades Found', QA pass 9) has its own action words (NEXT_ACTION); one whose title is already an action ('Sell Junk') says that. */
export const nextActionOf = (card) => (card ? card.next || card.title : null);
const CELLAR = 'mill_cellar', THICKET = 'meadowbrook_thicket';
/* THE ROAD (owner 2026-12-22): the Cellar, then the Sewer with the new party (the Rat King), then the Thicket. FIRST is the ground the Cellar hands over to. */
const FIRST = 'millrace_sewer';
/* The party's first task, on the party's first ground: the Rat King in the Sewer. */
const KING = tallyTask('sewer_rat_king');
const CELLAR_WORDS = Object.freeze({ ground: HUNT_INDEX[CELLAR].name, level: HUNT_INDEX[FIRST].band[0], next: HUNT_INDEX[FIRST].name });
/* The Level the Cellar hands a party over at: that ground's floor. */
const PARTY_LEVEL = HUNT_INDEX[FIRST].band[0];
/* The first hour's lessons are for a hero under it. */
const UNDER_FIRST = { kind: 'level_at', at: 1, below: HUNT_INDEX[FIRST].band[0] };
/* THE CELLAR'S REAL END (endsAtLevel; audit 2026-11-29 R-01): the wait says when it ends, never "safe to close" */
const CELLAR_END = (Object.values(HUNT_GROUNDS).find((g) => g.hunt === CELLAR) || {}).endsAtLevel;
/* The meals a hunt's rate is read over. */
const FOOD_LESSON_EATS = 6;
/* "Cook more before it runs out" waits for food that WILL run out (QA pass 14: it came at the first meal, 149 of 150 left): the own food this hunt
   eats lasts under FOOD_LOW_MIN at the hunt's own rate, read over at least FOOD_LESSON_EATS meals (an hour is time to cook a batch in town). */
const FOOD_LOW_MIN = 60;
/* The bag counts as nearly full at this share of its stacks (the designer's 80 of 100: hunt-sessions.js BAG_NEAR_FULL_PM, the one line). */
const BAG_NEAR_FULL = BAG_NEAR_FULL_PM / 1000;
/* A job's kit recipe row by its face (src/data/trades.js KIT_RECIPES): the lowest band's, the one a new hero works first. */
const jobFor = (item) => KIT_RECIPES.filter((r) => faceOf(r.kind, r.band) === item).sort((a, b) => a.band - b.band)[0] || null;
const IN_TOWN = { kind: 'in_town' }, HUNTING = { kind: 'hunting' };
const SEWER = FIRST;
/* the Shop's Buy tab, then the one press that outfits the party */
const OUTFIT_HOOKS = Object.freeze(['[data-hs-win="shop"] .hw-tab[data-tab="buy"][aria-selected="false"]', '[data-hs-win="shop"] [data-hs-act="outfit"]:not([disabled])']);
/* WHAT THE FIRST TWO HUNTS DON'T NEED WAITS (panel 2026-11-01: eighteen cards before the second hunt, boredom peaking at "Decide
   once"): the first ground past the Cellar is where a hero has time to read, and the second return is when a bag has something to decide about. */
const FIRST_BEHIND = { kind: 'been', hunt: FIRST };
const THICKET_OPEN = { kind: 'unlock', hunt: THICKET };
/* THE BURNING TOWER, once (the design's walk-through, origin/lane/d-burning-tower §9 steps 2-6: a hero hunts to Level 10, about 6 hours, then
   climbs; a Level 10 party holds floor 16 and the first key is Floor 40's). Only while the server sends the Tower's section. */
export const TOWER_LEVEL = 10;
/* The Remains in the bag that make the Great Hearth worth the walk: about a full fire of the first hunts' Bones */
const HEARTH_HELD = 20;
const READ = { kind: 'read' };
/* the trips home that teach food, tasks and a second ability, one each: a party that hunts all night comes home several Levels on */
const FIRST_WEEK = { kind: 'level_at', at: PARTY_LEVEL, below: 26 };
/* A CARD THAT ASKS NEVER WALLS (first-hour play 2026-10-31: a hero who only watched sat on 'Plant the Farm' at Level 5 and
   would have until 15, with Cash in and the Thicket behind it; QA's Pellow, "Order matters", the same). A card that asks for
   a press finishes on it, or on its Got it. */
const orGotIt = (fact) => ({ kind: 'any', asks: true, of: [READ, fact] });
/* THE FIRST HUNT'S BAR AND FARM LESSONS STAND ASIDE AT THE CELLAR'S END, so Cash in always gets through, and come back
   in the Sewer if they were not done: Tyler's ruling is that the bar is taught during combat, and a hero back from a
   first night away has the whole lesson still to come. */
const LESSON = { kind: 'lesson_time', hunt: FIRST };
/* The Shop's Services tab and its next Bless (the shell rings the deepest one on screen first) */
const SERVICES_TAB = '[data-hs-win="shop"] .hw-tab[data-tab="services"]';
/* ...after the hunt summary's Back in town Bless row, the shallowest doorway (ringPlan rings the deepest on screen first: the Shop's own controls
   when the Shop is open, else the summary's row while that card shows, else the Shop's icon) */
const TO_BLESS = ['[data-hs-win="hunt-summary"] [data-hs-act="town"][data-step="bless"]', SERVICES_TAB, '[data-hs-win="shop"] [data-hs-act="bless"]:not([disabled])'];

/* THE NEXT PRESS'S ACTION for each card whose title says what happened, not what to do (nextActionOf; QA pass 9: "Next: Better gear found"
   beside Hunt again). Every card the press can name opens on a verb (tests/tutorial-once.mjs TO-5). */
const NEXT_ACTION = Object.freeze({
  to_the_cellar: t('coach.next_enter', { ground: HUNT_INDEX[CELLAR].name }),
  load_shot: t('coach.next_load_shot'),
  load_shot_hunt: t('coach.next_load_shot'),
  talent_point: t('coach.next_talent_point'),
  stamina_low: t('coach.next_stamina_out'),
  first_eat: t('coach.next_first_eat'),
  cook_first: t('coach.cook_first_title'),
  burning_tower: t('coach.next_enter', { ground: t('coach.tower_title') }),
  storage: t('coach.next_storage'),
  back_down: t('coach.next_enter', { ground: HUNT_INDEX[CELLAR].name }),
  recruit_town: t('coach.next_recruit_town'),
  go_below: t('coach.next_enter_party', { ground: HUNT_INDEX[KING.hunt].name }),
  sewer_task: t('coach.next_tamsins_task'),
  into_the_thicket: t('coach.next_enter', { ground: HUNT_INDEX[THICKET].name }),
});

export const HUNT_TUTORIAL = Object.freeze([
  /* THE RECRUITS, AHEAD OF EVERY STEP IN TOWN, for a hero who hunted alone before a new party started as four. A new player's come with the first screen
     (src/app/first-entry.js), and `to_the_cellar` opens it again. */
  step('recruit_town', t('coach.recruit_town_title'), t('coach.recruit_town', { count: RECRUITS.count }),
    'characters', orGotIt({ atLeast: 2, kind: 'heroes' }), { reactive: true, gotIt: true, when: [IN_TOWN, { kind: 'recruits_ready' }, { kind: 'kills', atLeast: 1 }],
      hooks: ['.char-tool.is-all', '[data-hs-act="recruit-go"]'] }),
  /* ── THE SECOND TRIP HOME: FOOD (Tyler 2026-12-25: "you can buy these shitty foods off the shop automatically OR you can cook this food and get x bonus"):
     the rat meat the first real hunt brought home, cooked in under a minute, then put on the bar ahead of the shrimp (iron-draft.js strongFirst) ── */
  step('cook_first', t('coach.cook_first_title'), t('coach.cook_first'), 'crafting',
    { kind: 'any', asks: true, of: [READ, { kind: 'trade_xp', trade: 'cooking' }, { kind: 'job_open' }] }, { gotIt: true, paced: true, lesson: 'food', inWindow: t('coach.cook_first_in'),
      when: [IN_TOWN, { kind: 'in_party' }, FIRST_WEEK, FIRST_BEHIND, { kind: 'carries', item: 'raw_rat_meat' }],
      hooks: ['[data-hs-win="skills-trade"] .wk-job[data-id="rat_roast_b0"][aria-selected="false"]', '[data-hs-win="skills-trade"]:has(.wk-job[data-id="rat_roast_b0"][aria-selected="true"]) .wk-start:not([disabled])',
        /* a phone's Work list: its category, the job, its Start */
        '[data-hs-win="skills-trade"] .hw-jobs-cat[aria-pressed="false"][data-jobs~="rat_roast_b0"]', '[data-hs-win="skills-trade"] .hw-jobs-line[data-id="rat_roast_b0"]:not(.is-picked)',
        '[data-hs-win="skills-trade"] .hw-work-row[data-id="rat_roast_b0"] [data-hs-act="work-go"]:not([disabled])'] }),
  /* ── THE THIRD: TASKS, on the ground the party already knows ── */
  step('sewer_task', 'Task: The Rat King',
    t('coach.tamsins_task_party', { label: KING.label }),
    'tally', orGotIt({ kind: 'tally_taken', task: KING.id }), { gotIt: true, paced: true, lesson: 'tasks', ring: { task: KING.id }, inWindow: t('coach.tamsins_task_party_in'),
      when: [IN_TOWN, { kind: 'in_party' }, FIRST_WEEK, FIRST_BEHIND] }),
  /* ── A. Before the first pull ───────────────────────────────────────── */
  step('to_the_cellar', t('coach.start_cellar_title'), t('coach.start_cellar'),
    'hunt_picker', { kind: 'enter', hunt: CELLAR },
    /* THE FIRST SCREEN, SHUT WITHOUT ITS PRESS, IS THIS BUTTON (src/shell/coach-start.js opens it again while the recruits wait), and with them made it starts the
       hunt (Tyler 2026-12-25: the Mill Cellar "is designed to not be a chosen hunt, it's strictly for the tutorial"): its own button.
       On a computer the first quest leads to the Hunts map in its place (src/shell/quest-card.js, Tyler 2026-12-30). */
    { start: CELLAR, inWindow: t('coach.iron_start_party_in') }),
  /* ── A BOW WITH NOTHING LOADED (first-hour play 2026-10-31: the kit's bow shot nothing for 7 minutes and no card said
     why, since the first kill's card waits for a kill that never comes). Equip loads a shot now (bag-model.js equipOps);
     these catch a hero who took it off or came by another door. First, so they stand before that wait. ── */
  step('load_shot', 'No Ammunition',
    'Load ammo from the bag onto the Action Bar.',
    'inventory', { kind: 'shot_ready' }, { when: [IN_TOWN, { kind: 'no_shot' }],
      hooks: ['[data-hs-win="inventory"] .hw-pocket[data-item="{shot}"]', '[data-hs-win="inventory"] .hw-pick[data-item="{shot}"] [data-hs-act="primary"]'] }),
  step('load_shot_hunt', 'No Ammunition',
    'Leave the hunt, then load ammo from the bag.',
    'hunt_topbar', { kind: 'shot_ready' }, { when: [HUNTING, { kind: 'no_shot' }] }),
  /* A TALENT POINT (the Roads, 17 section 13: a point from Level 2; lane/first-hour-rewrite): first among the reactive cards. It speaks in a hunt only
     past the Cellar: the first fight is watched, not left for a window. Passed by while the switch is off (no `talents` section). Got it hides it: Character's
     icon keeps the count. */
  step('talent_point', t('coach.talent_point_title'), t('coach.talent_point'),
    'talents', orGotIt({ kind: 'talents_spent' }), { reactive: true, gotIt: true, lesson: 'talents', when: [{ kind: 'level_at', at: 2 }, { kind: 'talents_left' }],
      inWindow: t('coach.talent_point_in'),
      hooks: ['[data-hs-win="character"] .hw-tab[data-tab="talents"]'] }),
  step('stamina_low', 'Low Stamina',
    t('coach.stamina_low'),
    'hud_vitals', READ, { reactive: true, gotIt: true, paced: true, when: [HUNTING, { kind: 'stamina_low' }], hooks: ['[data-coach-hook="stamina"]'] }),
  /* ...and right after the first long hunt's lessons: three of three newcomers who climbed it called it the best of their second and third days (2026-12-25) */
  step('burning_tower', t('coach.tower_title'), t('coach.tower'),
    'tower', orGotIt({ kind: 'tower_climbed' }), { reactive: true, gotIt: true,
      lesson: 'tower', when: [IN_TOWN, { kind: 'level_at', at: TOWER_LEVEL }, { kind: 'tower_open' }] }),
  step('first_eat', 'Low Food',
    'Cook more food to save gold.',
    /* no FRESH: it speaks of what is left now, true after an absence too (round 0: 21 shrimp left and nothing said) */
    'action_bar', READ, { reactive: true, gotIt: true, paced: true, when: [HUNTING, { kind: 'food_low', min: FOOD_LOW_MIN, n: FOOD_LESSON_EATS }] }),
  /* A PARTY GOES BELOW BEFORE THE WOLVES, right after it is made (Tyler 2026-11-18 "Yes, open at 5"; 02-architecture 8b.1): a four there earns about 1.6x the same
     heroes alone in the Thicket. HER TASK BEFORE THE DOOR (playtest loop 4: a four went straight down and took nothing from her board mid-hunt) */
  /* THE FIRST REAL HUNT IS ONE PRESS, AND ITS CARD STAYS UNTIL IT IS MADE (2026-12-26: a new player pressed Got It on every tip without reading, this one and the
     five after it in seven seconds, and stood in town with nothing marked for the rest of the visit): its own button starts the hunt, and it has no Got It */
  step('go_below', 'Enter The Sewer as a Party',
    t('coach.go_below'),
    'hunt_picker', { kind: 'enter', hunt: 'millrace_sewer' }, { party: true, paced: true, stays: true, start: SEWER, when: [IN_TOWN], inWindow: t('coach.go_below_in') }),
  step('storage', 'Inventory Nearly Full',
    t('coach.bag_nearly_full'),
    'inventory', { kind: 'any', of: [READ, { kind: 'stored_stack' }] }, { reactive: true, gotIt: true, paced: true, when: [{ kind: 'bag_full' }] }),
  /* PLANT YOUR LAND, IN TOWN (audit 2026-11-18 A4: two minutes into the first hunt it said "Plant a Turnip Seed in each empty plot" with no word
     on where the land is, and the Farm lives in the Places menu). Back from the first hunt, before the hero goes back down, the card names the way
     there and rings it (the Places menu, then its Farm): the turnips grow while the hero hunts. Under the Thicket's floor, or back from it if not done. */
  step('plant_land', 'Plant the Farm',
    t('coach.plant_land'),
    'farm', orGotIt({ kind: 'planted', crop: 'turnip' }), { gotIt: true, lesson: 'farm', when: [IN_TOWN, LESSON], ring: { crop: 'turnip' }, inWindow: t('coach.plant_land_in') }),
  /* PAID, AND BACK DOWN: after "Wear what you found" and the Hearth (reactive, above), and ahead of the hunt's own lessons, which wait for the hunt.
     The second trip, at the minute the designer would have quit. */
  step('back_down', t('coach.back_down_title', CELLAR_WORDS), t('coach.back_down', CELLAR_WORDS),
    'hunt_picker', { kind: 'in_hunt', hunt: CELLAR }, { when: [IN_TOWN, UNDER_FIRST, { kind: 'party_under', below: CELLAR_END || HUNT_INDEX[THICKET].band[0] }],
      start: CELLAR, inWindow: t('coach.back_down') }),
  /* Blessings first on the way back: they are one press and the next ground is where a hero can die (the panel: "Before the
     wolves" came after the wolves). */
  /* ONLY WHERE A HERO CAN DIE (past SAFE_DEPTH, Tyler 2026-12-29): a party that stops there never needs it, so the card waits for a higher Depth Limit or a death on record. */
  step('bless', t('coach.bless_title'),
    t('coach.bless'),
    'services', orGotIt({ kind: 'blessed' }), { gotIt: true, when: [IN_TOWN, { kind: 'level_at', at: HUNT_INDEX[FIRST].band[0] }, { kind: 'can_die' }, { kind: 'below_free' }],
      inWindow: 'Press Bless.', hooks: TO_BLESS }),
  step('into_the_thicket', 'Into the Thicket',
    'Open Hunts, pick ' + HUNT_INDEX[THICKET].name + ' and press Enter.',
    'hunt_picker', { kind: 'enter', hunt: THICKET },
    { inWindow: 'Press Enter on ' + HUNT_INDEX[THICKET].name + '.', /* past its first Levels the Hunts window recommends a better ground, and Next Steps names that one */
      when: [THICKET_OPEN, { kind: 'not_climbing' }, { kind: 'level_at', at: 1, below: 12 }] }),
]);


/* ── THE BAR, READ AS THE ENGINE READS IT ─────────────────────────────────
   A slot here is the facts' shape ({ type, id, store, conditions, enabled, usable, count }). */
const isFood = (s) => !!s && s.type === 'consume' && !!CONSUMABLES[s.id] && CONSUMABLES[s.id].kind === 'food';
const isStore = (s) => !!s && s.type === 'consume' && !!BASIC_INDEX[s.id];
const on = (s) => !!s && s.enabled !== false;
/* The slot's first "my HP / my mana below N%" test (what Configure action's − and + move), or null. */
const below = (s, metric) => {
  const c = s && Array.isArray(s.conditions) ? s.conditions.find((x) => x && x.metric === metric && (x.op === 'lt' || x.op === 'lte') && Number.isFinite(x.value)) : null;
  return c ? c.value : null;
};
const hpBelow = (s) => below(s, 'self_hp_pct');
/* This hunt's supplies of one kind (food or drink), as the analyzer counts them. */
const used = (f, kind, source) => (Array.isArray(f.supplies) ? f.supplies.filter((r) => CONSUMABLES[r.item] && CONSUMABLES[r.item].kind === kind
  && (!source || r.source === source) && r.count > 0) : null);
/* Can this hero loose a shot? A hero who does not shoot always can. The worn ammo, or an ammo slot's item (`loaded`: the worn
   ammo), carried or with its store row behind it. */
const shotRole = (r) => shootsItem(r, { slot: 'ammo', reqSkill: 'ranged' });
function canShoot(f) {
  if (!shotRole(f.role)) return true;
  const ids = [f.ammo, ...f.slots.filter((s) => on(s) && s.type === 'attack_with_item').map((s) => (s.id === 'loaded' ? f.ammo : s.id))];
  return ids.some((id) => !!id && shootsItem(f.role, ITEMS[id], f.arm) && (f.carried[id] > 0 || (Array.isArray(f.store) && f.store.some((r) => r && r.partner === id))));
}
const heroesOn = (f) => (Array.isArray(f.roster) ? f.roster.filter((h) => h && Number.isInteger(h.slot)) : null);
/* The hunts the server has seen this hero in: the open one and the `visited` record. */
const been = (facts) => [facts.huntId, ...(facts.visited instanceof Set ? facts.visited : [])].filter((h) => HUNT_INDEX[h]);
/* Is ground `h` PAST ground `hunt` on the road: a higher band floor, or the same floor and a higher top (the chain only moves forward,
   Cellar -> Sewer -> Thicket -> on). */
const past = (h, hunt) => { const a = HUNT_INDEX[h].band, b = HUNT_INDEX[hunt].band; return a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]); };
/* Has the hero hunted `hunt`, or a ground past it? `past` alone asks only for a ground past it. */
const reached = (facts, hunt, onlyPast) => been(facts).some((h) => (!onlyPast && h === hunt) || past(h, hunt));
/* A trade's XP, the company's, as the server said it (trade_jobs.trades), or null when it sent none. */
const tradeXpIn = (facts, trade) => (facts.tradeXp ? Number(facts.tradeXp[trade]) || 0 : null);
const known = (v, fn) => (v === null || v === undefined ? null : fn(v));
/* Tamsin's tasks this hero holds or was paid for in the last day (the server's `tally` section), or null when the facts carry no rows. */
const tallyTasks = (f) => (f.tally && f.tally.tasks ? [...Object.keys(f.tally.tasks), ...(f.tally.paidTasks || [])].filter((id) => tallyTask(id)) : null);
const taskFloor = (id) => HUNT_INDEX[tallyTask(id).hunt].band[0];
const FACTS = Object.freeze({
  /* where the hero is and has been */
  lesson_time: (p, f) => f.charLevel < HUNT_INDEX[p.hunt].band[0] || reached(f, p.hunt),
  /* a shooter with nothing it can loose (the engine's own rule, core/hunt/damage.js pickShot); unknown until the worn set is sent */
  no_shot: (p, f) => (f.ammo === undefined || !Array.isArray(f.slots) || !f.carried ? null : !canShoot(f)),
  shot_ready: (p, f) => (f.ammo === undefined || !Array.isArray(f.slots) || !f.carried ? null : canShoot(f)),
  hunting: (p, f) => !!f.huntId,
  in_town: (p, f) => !f.huntId,
  in_hunt: (p, f) => f.huntId === p.hunt,
  enter: (p, f) => reached(f, p.hunt) || (p.hunt === CELLAR && f.levelXp > 0),
  /* `past: true`: only a ground past `hunt` counts */
  been: (p, f) => reached(f, p.hunt, p.past === true),
  not_climbing: (p, f) => !runRulesOf(f.huntId),   // a card that sends the hero to a ground waits for the end of a Burning Tower climb or a Catacomb wing
  /* Level and kills (Level XP comes from kills only, so > 0 means a kill landed) */
  kills: (p, f) => f.levelXp > 0,
  level_at: (p, f) => f.charLevel >= p.at && (!p.below || f.charLevel < p.below),
  /* every seat of this hero's party under Level `below` (the server's `partyTop`; friends playthrough 2026-12-13 F6: no tip to a greyed Enter). Out of a party: true */
  party_under: (p, f) => !Number.isInteger(f.partyTop) || f.partyTop < p.below,
  unlock: (p, f) => f.charLevel >= HUNT_INDEX[p.hunt].band[0],
  /* town work, judged on facts that stay (Farming and Cooking XP; the shared land) */
  /* "plant a seed in EACH empty plot" (playtest 2026-10-29 #12: one plot finished it, since a plant pays Farming XP): done
     when the shared land has no empty open plot, or the hero holds none of the card's seed (a bag the server never sent
     is not a wall), or it has farmed past one harvest's XP (it knows the field; sticky, so a later bare plot never walls
     the chain). Land not sent: as before. */
  planted: (p, f) => {
    const crop = CROPS[p.crop], xp = tradeXpIn(f, 'farming');
    if (f.land && Number.isInteger(f.land.empty) && crop) {
      return f.land.empty === 0 || (xp !== null && xp >= crop.xp) || !f.bag || !(f.bag[crop.seed] > 0);
    }
    return (xp === null && f.landPlanted == null) || xp > 0 || f.landPlanted === true;
  },
  trade_xp: (p, f) => known(tradeXpIn(f, p.trade), (xp) => xp > 0),
  /* the hero's trade job as the server's `trade_jobs` section states it (f.job: false = none, null = not sent): one runs, one is done, none */
  job_open: (p, f) => !!f.job,
  /* Tamsin */
  /* Taken: this task or one on a ground at or past its own is held or was paid (her Cellar rats are not her wolves: the wolves' card still asks). */
  tally_taken: (p, f) => {
    const tl = f.tally, mine = tallyTasks(f);
    if (!tl) return true;
    return (mine ? mine.some((id) => taskFloor(id) >= taskFloor(p.task)) : tl.held > 0 || tl.paid > 0) || (tl.weight === true && reached(f, tallyTask(p.task).hunt));
  },
  carries: (p, f) => known(f.carried, (c) => c[p.item] >= (p.n || 1)),
  /* an own food this hunt eats (p.n meals at least) runs out inside p.min minutes at the hunt's rate: what is carried over meals a ms */
  food_low: (p, f) => (!f.carried ? null : known(used(f, 'food', 'own'), (r) => f.huntMs > 0 && r.some((x) => x.count >= p.n && (f.carried[x.item] || 0) * f.huntMs < p.min * 60000 * x.count))),
  stamina_low: (p, f) => known(f.staminaMs, (ms) => ms <= STAMINA_LOW_MIN * 60000),
  bag_full: (p, f) => (f.stacks == null || !f.bagCap ? null : f.stacks >= Math.ceil(f.bagCap * BAG_NEAR_FULL)),
  stored_stack: (p, f) => known(f.bankStacks, (n) => n > 0),
  tower_open: (p, f) => f.towerBest !== null && f.towerBest !== undefined,
  tower_climbed: (p, f) => known(f.towerBest, (b) => b > 0),
  blessed: (p, f) => known(f.blessings, (b) => b.held >= b.of),
  below_free: (p, f) => known(f.blessings, (b) => Number.isInteger(b.freeUntil) && f.charLevel < b.freeUntil),
  /* the server's recruit press is ready (the `recruits` section, tutorial-sections.js recruitFact): no section reads as no press, never a guess */
  recruits_ready: (p, f) => (f.recruits === undefined ? null : !!f.recruits && f.recruits.ready === true),
  /* more than one hero (the account's roster, from the shell) */
  heroes: (p, f) => known(heroesOn(f), (h) => h.length >= p.atLeast),
  /* in a party of 2+ now (the server's seats) */
  in_party: (p, f) => f.inParty === true,
  /* THE ROADS (the `talents` section, null while the switch is off: every card on it is passed by) */
  /* a point to tell about: one left; spent: none left. A POINT THE STANDING RULE SPENT IS THE TALENT LINE'S ALONE (src/shell/talent-news.js;
     designer re-read 2026-12-11: the card and the line said the same thing), so with the rule on and none left the card is passed by */
  talents_left: (p, f) => known(f.talents, (tl) => tl.left > 0),
  talents_spent: (p, f) => known(f.talents, (tl) => tl.left === 0),
  /* where a hero can die (past SAFE_DEPTH): a Depth Limit over it in the plan or in the running hunt, or a death on record */
  can_die: (p, f) => (f.danger === undefined && f.death === undefined ? null
    : !!f.death || (!!f.danger && (f.danger.limit > SAFE_DEPTH || (!!f.danger.playing && f.danger.playing.limit > SAFE_DEPTH)))),
  /* a press the shell recorded (Got it), or a reactive card on screen long enough to read */
  read: (p, f, c) => (f.read instanceof Set ? f.read.has(c.id) : null),
});
const PARAMS = Object.freeze({ in_hunt: ['hunt'], lesson_time: ['hunt'], enter: ['hunt'], been: ['hunt'], unlock: ['hunt'], level_at: ['at'], party_under: ['below'],
  trade_xp: ['trade'], planted: ['crop'], tally_taken: ['task'], food_low: ['min', 'n'], heroes: ['atLeast'], carries: ['item'], kills: ['atLeast'] });

/* One fact as true / false / null; `any` is true once one is, null when none is and one is unknown. */
function judge(d, f, c) {
  if (d.kind === 'any') {
    const got = d.of.map((x) => judge(x, f, c));
    if (got.includes(true)) return true;
    /* `asks`: the card asks for a press, and Got it is only its way past: a client that records no read still asks */
    const said = d.asks ? got.filter((g, i) => d.of[i].kind !== 'read') : got;
    return said.includes(null) ? null : false;
  }
  return FACTS[d.kind] ? FACTS[d.kind](d, f, c) : false;
}
const mentionsRead = (d) => d.kind === 'read' || (d.kind === 'any' && d.of.some(mentionsRead));

/** Every problem with the tutorial, as strings. Empty = valid. */
export function validate(rows = HUNT_TUTORIAL) {
  const out = [];
  const seen = new Set();
  const checkFact = (bad, d, where) => {
    if (!d || typeof d !== 'object') return bad(where + ' is not a fact');
    if (d.kind === 'any') {
      if (!Array.isArray(d.of) || d.of.length < 2) bad(where + ': any needs two facts or more');
      else d.of.forEach((x) => checkFact(bad, x, where));
      return;
    }
    if (!FACTS[d.kind]) return bad(where + ' kind ' + d.kind + ' is unknown');
    for (const k of PARAMS[d.kind] || []) if (d[k] === undefined) bad(where + ' ' + d.kind + ' needs ' + k);
    if (['enter', 'been', 'unlock', 'lesson_time', 'in_hunt'].includes(d.kind) && !HUNT_INDEX[d.hunt]) bad('hunt ' + d.hunt + ' is not in hunts.js');
    if (d.kind === 'kills' && d.atLeast !== 1) bad('kills: the server only tells the first kill (Level XP > 0), so atLeast must be 1');
    if (d.kind === 'trade_xp' && !Object.prototype.hasOwnProperty.call(TRADES, d.trade)) bad('trade ' + d.trade + ' is not a trade');
    if (d.kind === 'tally_taken' && !tallyTask(d.task)) bad('task ' + d.task + ' is not one of Tamsin\'s tasks');
    if (d.kind === 'carries' && !ITEMS[d.item]) bad(d.kind + ' item ' + d.item + ' is not an item');
  };
  for (const r of rows) {
    const bad = (why) => out.push(String(r && r.id) + ': ' + why);
    if (!/^[a-z0-9_]{1,40}$/.test(String(r.id)) || seen.has(r.id)) bad('id must be unique [a-z0-9_]');
    seen.add(r.id);
    if (!r.title || !r.text) bad('a card needs a title and a text');
    if (!TUTORIAL_ANCHORS[r.anchor]) bad('anchor ' + r.anchor + ' is not a tutorial anchor');
    const g = r.ring || {};
    if (g.crop && !CROPS[g.crop]) bad('ring crop ' + g.crop + ' is not a crop');
    if (g.task && !tallyTask(g.task)) bad('ring task ' + g.task + ' is not one of Tamsin\'s tasks');
    checkFact(bad, r.done, 'done');
    for (const w of r.when || []) checkFact(bad, w, 'when');
    if (r.when && !Array.isArray(r.when)) bad('when must be a list of facts');
    if (r.hooks && !(Array.isArray(r.hooks) && r.hooks.every((h) => typeof h === 'string' && h.length > 2))) bad('hooks must be selector strings');
    if (r.gotIt && !mentionsRead(r.done)) bad('a Got it card must finish on its read');
    if (r.party && r.done.kind !== 'enter') bad('a party card is finished by entering its party hunt');
    if (r.party && r.reactive) bad('a party card is part of the chain');
  }
  return out;
}

/* ── WHICH CARD IS UP ──────────────────────────────────────────────────────
   The card is a pure function of what the SERVER has said (no step counter is stored anywhere, so a reload, a
   second device and a closed browser all show the same card), plus the reads the shell recorded. The first card
   in order that is on the hero's way, not done, and can be stated truly is the card. A step about WHERE the hero is
   (enter, ended, pull) is judged on where it has BEEN as well: going into a hunt and back out to town never moves
   the card backward (#58). A step about what the hero has DONE in town is judged on a fact that stays (Farming and
   Cooking XP, the armor weight Tamsin asks for once, a loot rule, a saved setup).
   A CARD HIDDEN WITH GOT IT HOLDS NOTHING UP (`facts.hid`, the shell's residue `coach.hid`: a card a server fact finishes, which the
   player pressed Got it on; 2026-11-18, lane/a-first-hours: "Feed the Hearth" hidden held every card after it, the farm's included,
   until the hero burned fuel). It is passed by like a done card, so the next card whose conditions hold is up; only a card the
   player has seen and dismissed is passed, never one it has not. */

/* The top of the band of the last ground `rows` enter: past it, those cards are behind the hero. */
const guideCap = (rows) => Math.max(...rows.filter((r) => r.done.kind === 'enter').map((r) => HUNT_INDEX[r.done.hunt].band[1]));
/* Is this card on this hero's way? A party card: only in a party of 2+ whose Level opens its hunt, and not while the list recommends another. A chain card: only up to
   the top of the last ground the guide enters, the Thicket (`past`, below: a hero who out-levelled it is past the first hour; "What next"
   speaks to them). A reactive card: its own facts alone. Every card: its `when`, all of it. (A card that finishes
   on a read the shell cannot record judges `done` null, which passes it by: never a wall.) */
/* only a ground FURTHER along the road passes a party's card by */
const aheadOf = (a, b) => a !== b && (!HUNT_INDEX[a] || HUNT_INDEX[a].band[0] > HUNT_INDEX[b].band[0]);
function onWay(r, f) {
  if (r.party) { if (!(f.inParty === true && f.charLevel >= HUNT_INDEX[r.done.hunt].band[0]) || (typeof f.advised === 'string' && aheadOf(f.advised, r.done.hunt))) return false; }
  return (r.when || []).every((w) => judge(w, f, { id: r.id }) === true);
}

/** Does the top bar show window `id` for these facts (`facts.shown`, path-sections.js pathShows)? No window, or no reader, is shown. */
export const windowShown = (facts, id) => !id || !facts || typeof facts.shown !== 'function' || facts.shown(id) === true;

/** The tutorial card this character is on, or null (finished, or out-levelled the chain's grounds). */
export function currentCard(facts, rows = HUNT_TUTORIAL) {
  if (facts.huntId === CELLAR) return null;   // the Mill Cellar is a fight
  const past = facts.charLevel > guideCap(rows);
  let openedIn = null;
  for (const r of rows) {
    if (r.done.kind === 'enter' && !r.party) openedIn = r.done.hunt;
    if (past && !r.reactive) continue;
    if (facts.hid instanceof Set && facts.hid.has(r.id) && !r.stays) continue;
    /* ONE LESSON A TRIP: another was up since the party came home */
    if (r.lesson && !facts.huntId && facts.lesson && facts.lesson !== r.lesson) continue;
    /* NEVER A CARD FOR A WINDOW THE TOP BAR HIDES (lane/ux-reveal, path-sections.js): passed by until the Path shows it */
    if (!windowShown(facts, coachWindow(r))) continue;
    if (!onWay(r, facts)) continue;
    if (judge(r.done, facts, { openedIn, id: r.id }) !== false) continue;
    if (stated(r, facts)) return r;
  }
  return null;
}

/* ── THE WORDS, FROM THE FACTS ────────────────────────────────────────────
   A card the bar or the server's numbers state is written here, so "slot 4" is the slot that holds the food and
   "14 gp" is the server's price. A builder answers null when the card cannot be stated truly (the slot it names is
   gone, the server has not priced it): the card is then passed by, never shown with a false word (#2 of the
   2026-10-25 walk: the old bar card came back saying "Press the Cooked Shrimp slot" with no such slot). */
const name = (id) => (ITEMS[id] && ITEMS[id].n) || (BASIC_INDEX[id] && BASIC_INDEX[id].n) || null;
const listed = (words) => joinWords(words);
const slotOf = (f, test) => (Array.isArray(f.slots) ? f.slots.findIndex((s) => on(s) && test(s)) : -1);
/* THE CARDS STATED FROM THE FACTS (Tyler 2026-11-16: a coach card is a short title and ONE line that names the press, tests/copy-lint.mjs coach-card).
   A builder fills its coach.js row from the facts (the slot, the item, the rune), rings what it names, and answers null when it cannot be stated truly. */
const SAY = Object.freeze({
  load_shot: (f) => {
    /* the bag's first stack the weapon can loose: the card names and rings it (none: the Hunts page's Ammo line says the rest) */
    const id = f.carried ? Object.keys(f.carried).find((x) => f.carried[x] > 0 && shootsItem(f.role, ITEMS[x], f.arm)) : null;
    if (!id) return null;
    return { text: t('coach.load_shot', { shot: name(id) }), textIn: t('coach.load_shot_in', { shot: name(id) }), shot: id };
  },
  recruit_town: (f) => (f.recruits && f.recruits.ready === true ? { text: t('coach.recruit_town', { count: f.recruits.count }), textIn: t('coach.recruit_town_in') } : null),
  bless: (f) => {
    const b = f.blessings;
    if (!b || !Number.isInteger(b.freeUntil) || !(b.best > 0)) return null;
    /* the ONE Blessing (lane/level-costs, 2026-11-22): one press, no count to name */
    return { text: t('coach.bless') };
  },
  first_eat: (f) => {
    const ate = used(f, 'food', 'own');
    const item = ate && ate.length ? ate[0].item : null;
    let i = item ? slotOf(f, (s) => s.type === 'consume' && s.id === item) : -1;
    if (i < 0 && item) i = slotOf(f, (s) => s.type === 'consume' && ownVersionOf(s.id) === item);   // a store food's slot that ate the hero's own version
    if (i < 0 || hpBelow(f.slots[i]) === null) return null;
    /* the Shop's food on the bar is bought by itself when the hero's own runs out (the recruits' starting rules) */
    return { text: t(f.slots.some((s) => on(s) && isFood(s) && isStore(s)) ? 'coach.first_eat' : 'coach.first_eat_none', { item: name(item) }), barSlot: i };
  },
});
/* The card as stated from the facts ({ text, textIn?, barSlot?, shot? }), or null when it cannot be stated truly. */
const stated = (card, facts) => (SAY[card.id] ? SAY[card.id](facts) : { text: card.text });

/**
 * The card as the player reads it: its words stated from the facts (SAY), `barSlot` (the 0-based bar slot its ring is on, or null), `textIn` (its words inside
 * its window) and `hooks` (its ring hooks, the token written). `facts`: the tutorial facts. Pure; null for no card, or one that cannot be stated truly.
 */
export function cardFor(card, facts) {
  if (!card) return null;
  const said = stated(card, facts || {});
  if (!said) return null;
  return Object.freeze({ ...card, text: said.text, barSlot: Number.isInteger(said.barSlot) ? said.barSlot : null, textIn: said.textIn || card.inWindow || null,
    hooks: Object.freeze((card.hooks || []).map((h) => h.replace('{shot}', said.shot || ''))) });
}

/* ── AFTER THE GUIDE: NEXT STEPS ──────────────────────────────────────────
   Once currentCard is null the pointer shows ONE goal (nextGoal below), read from the same server facts: a press the player can make now, with the way to it rung. */


/** The playable hunts (a ground row, not `staged`: built but not open is never a goal), lowest band floor first. */
const groundHunts = () => Array.from(new Set(Object.values(HUNT_GROUNDS).map((g) => g.hunt)))
  .filter((h) => HUNT_INDEX[h] && HUNT_INDEX[h].staged !== true).sort((a, b) => HUNT_INDEX[a].band[0] - HUNT_INDEX[b].band[0]);

/* "5 Turnip plots", one phrase per ready crop in crop order (gathering.js CROPS), the crop name as the noun's
   modifier so no crop name is ever pluralised by guesswork ("Potatos"). A crop this build does not know reads "crop". */
function readyWords(ready) {
  const order = Object.keys(CROPS);
  const rank = (c) => (order.includes(c) ? order.indexOf(c) : order.length);
  const crops = Object.keys(ready).filter((c) => Number.isInteger(ready[c]) && ready[c] > 0)
    .sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
  return {
    words: crops.map((c) => say({ one: '{count} {crop} plot', other: '{count} {crop} plots' }, { count: ready[c], crop: CROPS[c] ? CROPS[c].name : say('crop') })),
    plots: crops.reduce((n, c) => n + ready[c], 0),
    ids: crops.flatMap((c) => [c, String(ready[c])]),
  };
}

const gp = (n) => n.toLocaleString(locale()) + ' gp';
/* THE RECRUITS (Tyler RD-Q6 a, 1053-recruits.sql): once the server's recruit press is ready, the rest of the company is the best thing on the
   line, doubling what the account earns for no gold. An empty slot alone says nothing: a hero is never made there by hand. */
function freeHeroLine(f) {
  const r = f.recruits;
  return r && r.ready === true && Number.isInteger(r.count) && r.count > 0 ? t('coach.goal_recruits', { count: r.count }) : null;
}
/* The house's next deed the purse and the bag cover (a material still short is no press yet). */
function deedLine(f) {
  const purse = Number.isSafeInteger(f.gold) ? f.gold : null, deed = f.home && f.home.next;
  if (purse === null || !deed || !Array.isArray(deed.items) || purse < deed.gold || deed.items.some((x) => !(f.bag && f.bag[x.id] >= x.qty))) return null;
  /* the first deed is the House itself (QA blind 12-11 read "Buy the House in the House") */
  return t(deed.name === say('House') ? 'coach.goal_house' : 'coach.goal_deed', { deed: deed.name });
}
/* ...and the material a deed the purse covers still waits on: the job that brings it, with the count short (blind newcomers, 2026-12-25: they never learned where a material
   comes from). One no job makes says nothing. */
function materialLine(f) {
  const deed = f.home && f.home.next;
  if (!deed || !Array.isArray(deed.items) || !f.bag || !Number.isSafeInteger(f.gold) || f.gold < deed.gold) return null;
  const need = deed.items.map((x) => ({ id: x.id, n: x.qty - (f.bag[x.id] || 0) - ((f.bank && f.bank[x.id]) || 0) })).find((x) => x.n > 0), job = need && jobFor(need.id);
  return job && name(need.id) ? { text: t('coach.goal_material', { n: need.n, item: name(need.id), deed: deed.name }), way: { hooks: ['[data-hs-act="wtrade"][data-trade="' + KINDS[job.kind].trade + '"][aria-selected="false"]', '[data-hs-act="wjob"][data-id="' + job.id + '"]:not([aria-selected="true"])', '.wk-start:not([disabled])'].map((q) => '[data-hs-win="skills-trade"] ' + q) } } : null;
}
/* THE HALL'S NEXT WORK (newcomer audit v0.3.10, 2026-12-13: 300,000 to 700,000 gold by day two, and nothing named what it buys): open and covered by the purse, at the
   server's quote (its hall_works section: `works`, hall-works-sections.js hallWorksOf); with no section, nothing. The House deed that opens the works is deedLine's. */
function workLine(f) {
  const n = f.works && f.works.open ? f.works.next : null;
  return n && Number.isSafeInteger(n.price) && Number.isSafeInteger(f.gold) && f.gold >= n.price ? t('coach.goal_work', { gold: gp(n.price) }) : null;
}
/* OUT OF STAMINA WITH GOLD IN HAND: a bought hunting block (time-blocks.js: 2 h, two a day), named at the moment it can be used, at the server's quote. Priced in hours of
   the hero's wage (src/core/wage.js), the day's first costs about twice what its hours earn, so it is named only to a hero whose purse holds it. Nearly out: under half an hour. */
const TOP_UP_UNDER_MS = 1800000;
function topUpLine(f) {
  const q = f.refill;
  if (!q || q.available !== true || !Number.isSafeInteger(q.price) || !Number.isSafeInteger(q.blockMs) || !Number.isFinite(f.staminaMs) || f.staminaMs >= TOP_UP_UNDER_MS) return null;
  if (!Number.isSafeInteger(f.gold) || f.gold < q.price) return null;
  return t('coach.goal_top_up', { hours: Math.round(q.blockMs / 3600000), gold: gp(q.price) });
}


/* BETTER GEAR: THE GROUND WHOSE GEAR BEATS WHAT DROPS WHERE THE ADVICE SENDS THEM (12-targets 22.6; the list's tag and the coach's line are this one answer). The
   advice says where a company earns most NOW, and that can be a ground it has outgrown, so the pull up the road is the gear: of the open grounds whose gear is
   better (DANGER_GROUNDS gearLevel over the advised ground's), the best its Level may enter, the highest floor on a tie; none, the nearest ahead, at most
   `mostUnder` Levels up (QA pass 13: a Level 5 was sent to Mosslight Glade, 11 over it). From the Sewer's Level on: the first hour keeps its lessons. Words only. Pure.
   `rows`: [{ hunt, band }]. `advised`: the recommended hunt, or null (nothing recommended: nothing to beat, no step). */
const STEP_UP = Object.freeze({ fromLevel: HUNT_INDEX[FIRST].band[0], mostUnder: 5 });
const gearOf = (hunt) => (DANGER_GROUNDS[hunt] ? DANGER_GROUNDS[hunt].gearLevel : 0);
export function gearStep(rows, level, advised) {
  if (!advised || !Number.isInteger(level) || level < STEP_UP.fromLevel) return null;
  const up = (rows || []).filter((r) => gearOf(r.hunt) > gearOf(advised) && r.band[0] - level <= STEP_UP.mostUnder);
  const by = (f) => (x, y) => f(x, y) || (x.hunt < y.hunt ? -1 : 1);
  return up.filter((r) => r.band[0] <= level).sort(by((x, y) => gearOf(y.hunt) - gearOf(x.hunt) || y.band[0] - x.band[0]))[0]
    || up.sort(by((x, y) => x.band[0] - y.band[0]))[0] || null;
}
/* The goals a Got It never ends for good: what is wrong or waiting on this hero now. */
const OWN_GOAL = new Set(['armour', 'recruits', 'outfit']);
/**
 * NEXT STEPS ARE PRESSES (owner 2026-12-23, on "Next gear at Level 8: Graypelt Cloak (Meadowbrook Thicket)": "this is a bad next step"): every goal here is one thing
 * the player can do now, from where the hero stands, and carries the surface its press is on (`anchor`, `hooks`, `ring`: a card's own, so the coach rings the way). What only
 * time or a later Level brings (the next gear, the next ground, a skill's unlock, a price still far off) is never a step, and with nothing to press there is no card.
 * The first goal is the card's words, the rest wait behind its More. The order: what is wrong now (no armor), the free heroes, the gold the purse can place, stamina it can buy,
 * Tamsin's task, the ground to hunt, then the Hearth, the Tower, the field (a harvest decides nothing, so it never leads: QA pass 16 B), and last a hall work.
 * `facts`: { charLevel, defenseXp (the server's, or null), land (the account's field, { planted, ready: { crop: ready plots } }, or null), gold, home, bag, visited (a Set
 * of the grounds this hero has hunted), staminaMs, refill (the server's next stamina quote), tally ({ held }), recruits ({ ready, count }), huntId, busy (the hero trains or works), advised (the hunt the
 * Hunts window recommends), hearth, towerBest, works (hallWorksOf), read (the account's Got It presses) }, each null until the server has said. Answers { id, title, text, readKey (what a Got It records), also, anchor, ... }; the id names every goal, so it changes
 * whenever one comes or goes (a number changing inside a goal follows in place: launcher-coach.js sameCardWords). Null: nothing to press.
 */
export function nextGoal(facts) {
  if (!facts || !Number.isInteger(facts.charLevel)) return null;
  const goals = [], shown = (id) => windowShown(facts, id), town = !facts.huntId && facts.busy !== true;
  /* SAID ONCE (two players, 2026-12-23: "I've clicked Got It on there like 12 times per character"): a goal this account pressed Got It on (`read`, its key) is left
     out for good, but for OWN_GOAL's, which only their own fact ends. */
  const add = (id, anchor, text, way, key = 'goal_' + id) => { if (OWN_GOAL.has(id) || !facts.read?.has(key)) goals.push({ id, key, text, way: { anchor, ...way } }); };
  /* Defense at 0 XP means no armour worn (Tyler 2026-10-18: it trains only in armour); the Shop's gloves and belts are the cheapest. Never over a training session (a Defense one trains with none on). */
  if (facts.defenseXp === 0 && facts.busy !== true) add('armour', 'shop', t('coach.goal_armor'));
  const free = freeHeroLine(facts);
  if (free) add('recruits', 'characters', free);
  if (town && facts.outfit && facts.outfit.pieces >= 2 && shown('shop')) add('outfit', 'shop', t('coach.goal_outfit', { count: facts.outfit.pieces, gold: gp(facts.outfit.total) }), { hooks: OUTFIT_HOOKS });
  /* IDLE GOLD SPEAKS EARLY (newcomer audit v0.3.10): what the purse can build now */
  const work = shown('house') ? workLine(facts) : null, deed = shown('house') ? deedLine(facts) : null;
  if (deed) add('deed_' + facts.home.next.gold, 'house', deed);
  else if (town && shown('house')) { const need = materialLine(facts); if (need) add('material_' + facts.home.next.gold, 'crafting', need.text, need.way); }
  const topUp = topUpLine(facts);
  if (topUp) add('top_up', 'hud_vitals', topUp, { hooks: ['[data-coach-hook="stamina"]'] });
  /* A TASK TO TAKE: nothing held, in town (every Take is off mid-hunt, QA pass 11 F8), and not once today's pays are spent (playtest loop 3) */
  if (town && facts.tally && facts.tally.held === 0 && facts.tally.capped !== true) add('tally', 'tally', t('coach.goal_tally'), { textIn: t('coach.goal_tally_in') });
  /* THE HUNT: in town, the unwalked ground whose gear is better once this hero is its Level, else the one the Hunts window recommends */
  if (town) {
    const step = gearStep(groundHunts().map((hunt) => ({ hunt, band: HUNT_INDEX[hunt].band })), facts.charLevel, facts.advised);
    const better = step && step.band[0] <= facts.charLevel && !(facts.visited instanceof Set && facts.visited.has(step.hunt)), to = better ? step.hunt : facts.advised;
    if (typeof to === 'string' && Object.hasOwn(HUNT_INDEX, to)) {
      add('hunt_' + to, 'hunt_picker', t(better ? 'coach.goal_step_up' : 'coach.goal_hunt', { ground: HUNT_INDEX[to].name }), { ring: { hunt: to }, textIn: t('coach.goal_hunt_in', { ground: HUNT_INDEX[to].name }) });
    }
  }
  /* LUCK AT 0 WITH THE FUEL IN THE BAG (playtest loop 5) */
  if (town && facts.hearth && facts.hearth.height === 0 && facts.hearth.held >= HEARTH_HELD && shown('hearth')) add('hearth', 'hearth', t('coach.goal_hearth'));
  /* THE TOWER, UNTIL ITS FIRST FLOOR (the server's best, while it offers the Tower): a party past its Level has a climb waiting every week */
  if (town && facts.towerBest === 0 && facts.charLevel >= TOWER_LEVEL && shown('tower')) add('tower', 'tower', t('coach.goal_tower'));
  /* The land is the ACCOUNT's (2026-12-14-shared-farm), so the line reads the field, never this hero's Farming XP: ready crops ask for the harvest, empty land for a seed, a field that only grows says nothing. */
  const land = shown('farm') ? facts.land : null, ready = land && land.ready ? readyWords(land.ready) : null;
  if (ready && ready.words.length) add(['harvest', ...ready.ids].join('_'), 'farm', t('coach.goal_harvest', { crops: listed(ready.words) }), null, 'goal_harvest_' + ready.ids[0]);
  if (land && land.planted === 0) add('plant', 'farm', t('coach.goal_plant'));
  /* A LOOK COMES LAST (2026-12-23: "why does the game want me to spend my gold on a house cosmetic so badly?"): a hall work gives no power, and one Got It ends them all */
  if (work) add('work', 'house', work, { hooks: ['[data-hs-win="house"] .ti-door[data-id="works"]:not([aria-pressed="true"])', '[data-hs-win="house"] [data-hs-act="works-ask"]:not([disabled])'] });
  return goals.length ? { id: ['goal', ...goals.map((g) => g.id)].join('_'), title: t('coach.what_next'), text: goals[0].text, readKey: goals[0].key, ...goals[0].way, also: goals.slice(1).map((g) => g.text) } : null;
}
